"use client"

import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase"
import { Upload, FileText, X, CheckCircle, AlertCircle, Loader2, Download, ChevronRight } from "lucide-react"

// ─── Types ───────────────────────────────────────────────────────────────────
interface HasilPrediksi {
  id_nasabah: string
  prediksi_svm: number
  probabilitas_lancar: number
  probabilitas_macet: number
  status_kredit: "LAYAK" | "BERISIKO"
  rekomendasi: string
}

interface CsvRow {
  nama: string
  cnt_children: string
  amt_income_total: string
  amt_credit: string
  amt_annuity: string
  amt_goods_price: string
  usia: string
  lama_bekerja: string
  ext_source_2: string
  ext_source_3: string
  [key: string]: string
}

interface HasilCsv {
  baris: number
  nama: string
  status: "berhasil" | "gagal"
  hasil?: HasilPrediksi
  error?: string
}

interface FormState {
  nama: string
  pendapatan: string
  jumlah_kredit: string
  angsuran: string
  harga_barang: string
  tanggal_lahir: string
  lama_bekerja: string
  jumlah_anak: string
  ext_source_2: string
  ext_source_3: string
}

const FORM_KOSONG: FormState = {
  nama: "",
  pendapatan: "",
  jumlah_kredit: "",
  angsuran: "",
  harga_barang: "",
  tanggal_lahir: "",
  lama_bekerja: "",
  jumlah_anak: "0",
  ext_source_2: "",
  ext_source_3: "",
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function generateKode(): string {
  return `NSB-${Date.now().toString().slice(-6)}`
}

function formatRupiah(n: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n)
}

function tanggalKeDAYSBIRTH(tgl: Date): number {
  const today = new Date()
  const diffMs = today.getTime() - tgl.getTime()
  return -Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function tahunKeDAYSEMPLOYED(tahun: number): number {
  return -Math.round(tahun * 365)
}

// ─── Validasi baris CSV sebelum dikirim ke API ────────────────────────────────
interface ValidasiResult {
  ok: boolean
  error?: string
  payload?: Record<string, unknown>
}

function validasiDanBuildPayload(row: CsvRow, idx: number): ValidasiResult {
  const nama = row.nama?.trim() || `Nasabah-${idx + 1}`

  // Parse numerik — semua field wajib harus ada dan valid
  const incTotal = parseFloat(row.amt_income_total)
  const credit   = parseFloat(row.amt_credit)
  const annuity  = parseFloat(row.amt_annuity)
  const goods    = parseFloat(row.amt_goods_price)
  const usia     = parseFloat(row.usia)
  const lamaKerja = parseFloat(row.lama_bekerja)
  const cntChild  = parseInt(row.cnt_children) || 0
  const ext2      = row.ext_source_2?.trim() ? parseFloat(row.ext_source_2) : null
  const ext3      = row.ext_source_3?.trim() ? parseFloat(row.ext_source_3) : null

  // Validasi field wajib
  if (isNaN(incTotal) || incTotal <= 0) {
    return { ok: false, error: `amt_income_total tidak valid ("${row.amt_income_total}") — harus > 0` }
  }
  if (isNaN(credit) || credit <= 0) {
    return { ok: false, error: `amt_credit tidak valid ("${row.amt_credit}") — harus > 0` }
  }
  if (isNaN(annuity) || annuity <= 0) {
    return { ok: false, error: `amt_annuity tidak valid ("${row.amt_annuity}") — harus > 0` }
  }
  if (isNaN(goods) || goods <= 0) {
    return { ok: false, error: `amt_goods_price tidak valid ("${row.amt_goods_price}") — harus > 0` }
  }
  if (isNaN(usia) || usia <= 0) {
    return { ok: false, error: `usia tidak valid ("${row.usia}") — harus > 0` }
  }
  if (isNaN(lamaKerja) || lamaKerja < 0) {
    return { ok: false, error: `lama_bekerja tidak valid ("${row.lama_bekerja}") — harus >= 0` }
  }

  // Validasi EXT_SOURCE: harus antara 0.0–1.0
  if (ext2 !== null && (isNaN(ext2) || ext2 < 0 || ext2 > 1)) {
    return { ok: false, error: `ext_source_2 tidak valid ("${row.ext_source_2}") — harus antara 0.0–1.0` }
  }
  if (ext3 !== null && (isNaN(ext3) || ext3 < 0 || ext3 > 1)) {
    return { ok: false, error: `ext_source_3 tidak valid ("${row.ext_source_3}") — harus antara 0.0–1.0` }
  }

  // DAYS_BIRTH wajib negatif (FastAPI: lt=0)
  const daysBirth = tanggalKeDAYSBIRTH(
    new Date(Date.now() - usia * 365.25 * 24 * 3600 * 1000)
  )
  if (daysBirth >= 0) {
    return { ok: false, error: `usia menghasilkan DAYS_BIRTH tidak valid (${daysBirth}) — pastikan usia > 0` }
  }

  const daysEmployed = tahunKeDAYSEMPLOYED(lamaKerja)

  return {
    ok: true,
    payload: {
      id_nasabah:       nama,
      AMT_INCOME_TOTAL: incTotal,
      AMT_CREDIT:       credit,
      AMT_ANNUITY:      annuity,
      AMT_GOODS_PRICE:  goods,
      DAYS_BIRTH:       daysBirth,
      DAYS_EMPLOYED:    daysEmployed,
      CNT_CHILDREN:     cntChild,
      ...(ext2 !== null ? { EXT_SOURCE_2: ext2 } : {}),
      ...(ext3 !== null ? { EXT_SOURCE_3: ext3 } : {}),
    },
  }
}

// ─── Parsing CSV ──────────────────────────────────────────────────────────────
function parseCsv(text: string): CsvRow[] {
  // Normalisasi line endings
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")
  if (lines.length < 2) return []

  const header = lines[0].split(",").map(h => h.trim().toLowerCase())
  const rows: CsvRow[] = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const cols = line.split(",")
    const row: CsvRow = {} as CsvRow
    header.forEach((h, j) => {
      row[h] = (cols[j] ?? "").trim()
    })
    rows.push(row)
  }

  return rows
}

// ─── Simpan ke Supabase ───────────────────────────────────────────────────────
async function simpanKeSupabase(
  hasil: HasilPrediksi,
  row: CsvRow,
  daysBirth: number,
  daysEmployed: number
) {
  const supabase = createClient()
  const kode = generateKode()

  const { data: nasabahBaru, error: errNasabah } = await supabase
    .from("nasabah")
    .insert({
      kode_nasabah:     kode,
      nama:             row.nama?.trim() || kode,
      amt_income_total: parseFloat(row.amt_income_total),
      amt_credit:       parseFloat(row.amt_credit),
      amt_annuity:      parseFloat(row.amt_annuity),
      amt_goods_price:  parseFloat(row.amt_goods_price),
      days_birth:       daysBirth,
      days_employed:    daysEmployed,
      cnt_children:     parseInt(row.cnt_children) || 0,
      ext_source_2:     row.ext_source_2?.trim() ? parseFloat(row.ext_source_2) : null,
      ext_source_3:     row.ext_source_3?.trim() ? parseFloat(row.ext_source_3) : null,
    })
    .select("id")
    .single()

  if (errNasabah) throw new Error(`Gagal simpan nasabah: ${errNasabah.message}`)

  const { error: errHasil } = await supabase
    .from("hasil_analisis")
    .insert({
      nasabah_id:          nasabahBaru.id,
      prediksi_svm:        hasil.prediksi_svm,
      probabilitas_lancar: hasil.probabilitas_lancar,
      probabilitas_macet:  hasil.probabilitas_macet,
      status_kredit:       hasil.status_kredit,
      skor_topsis:         null,
      peringkat:           null,
    })

  if (errHasil) throw new Error(`Gagal simpan hasil: ${errHasil.message}`)
}

// ═══════════════════════════════════════════════════════════════════════════════
// KOMPONEN UTAMA
// ═══════════════════════════════════════════════════════════════════════════════
export default function FormKredit({ onClose, onSuccess }: { onClose?: () => void; onSuccess?: () => void }) {
  const [tab, setTab] = useState<"manual" | "csv">("manual")

  // ── State tab manual ──
  const [form,       setForm]       = useState<FormState>(FORM_KOSONG)
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [hasil,      setHasil]      = useState<HasilPrediksi | null>(null)
  const [saveSts,    setSaveSts]    = useState<{ loading: boolean; ok: boolean; err: string | null }>({
    loading: false, ok: false, err: null
  })

  // ── State tab CSV ──
  const fileRef       = useRef<HTMLInputElement>(null)
  const [csvRows,     setCsvRows]     = useState<CsvRow[]>([])
  const [csvFileName, setCsvFileName] = useState<string>("")
  const [processing,  setProcessing]  = useState(false)
  const [progressIdx, setProgressIdx] = useState(0)
  const [hasilCsv,    setHasilCsv]    = useState<HasilCsv[]>([])
  const [isDragOver,  setIsDragOver]  = useState(false)

  // ── Handler manual ────────────────────────────────────────────────────────
  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function handleReset() {
    setForm(FORM_KOSONG)
    setHasil(null)
    setError(null)
    setSaveSts({ loading: false, ok: false, err: null })
  }

  async function handleSubmitManual(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setHasil(null)
    setSaveSts({ loading: false, ok: false, err: null })

    try {
      if (!form.tanggal_lahir) throw new Error("Tanggal lahir wajib diisi")
      if (!form.lama_bekerja)  throw new Error("Lama bekerja wajib diisi")

      const daysBirth    = tanggalKeDAYSBIRTH(new Date(form.tanggal_lahir))
      const daysEmployed = tahunKeDAYSEMPLOYED(parseFloat(form.lama_bekerja))
      const incTotal     = parseFloat(form.pendapatan)
      const credit       = parseFloat(form.jumlah_kredit)
      const annuity      = parseFloat(form.angsuran)
      const goods        = parseFloat(form.harga_barang)

      if (daysBirth >= 0)       throw new Error("Tanggal lahir tidak valid (harus di masa lalu)")
      if (incTotal <= 0 || isNaN(incTotal)) throw new Error("Pendapatan harus > 0")
      if (credit   <= 0 || isNaN(credit))   throw new Error("Jumlah kredit harus > 0")
      if (annuity  <= 0 || isNaN(annuity))  throw new Error("Angsuran harus > 0")
      if (goods    <= 0 || isNaN(goods))    throw new Error("Harga barang harus > 0")

      const ext2 = form.ext_source_2 ? parseFloat(form.ext_source_2) : null
      const ext3 = form.ext_source_3 ? parseFloat(form.ext_source_3) : null

      const payload: Record<string, unknown> = {
        id_nasabah:       form.nama || generateKode(),
        AMT_INCOME_TOTAL: incTotal,
        AMT_CREDIT:       credit,
        AMT_ANNUITY:      annuity,
        AMT_GOODS_PRICE:  goods,
        DAYS_BIRTH:       daysBirth,
        DAYS_EMPLOYED:    daysEmployed,
        CNT_CHILDREN:     parseInt(form.jumlah_anak) || 0,
        ...(ext2 !== null ? { EXT_SOURCE_2: ext2 } : {}),
        ...(ext3 !== null ? { EXT_SOURCE_3: ext3 } : {}),
      }

      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(`HTTP ${res.status}: ${errBody.detail || res.statusText}`)
      }

      const hasilPrediksi: HasilPrediksi = await res.json()
      setHasil(hasilPrediksi)

      // Simpan ke Supabase
      setSaveSts({ loading: true, ok: false, err: null })
      const supabase = createClient()
      const kode = generateKode()
      const { data: nb, error: enbErr } = await supabase
        .from("nasabah")
        .insert({
          kode_nasabah:     kode,
          nama:             form.nama || kode,
          amt_income_total: incTotal,
          amt_credit:       credit,
          amt_annuity:      annuity,
          amt_goods_price:  goods,
          days_birth:       daysBirth,
          days_employed:    daysEmployed,
          cnt_children:     parseInt(form.jumlah_anak) || 0,
          ext_source_2:     ext2,
          ext_source_3:     ext3,
        })
        .select("id")
        .single()

      if (enbErr) throw new Error(`Simpan nasabah gagal: ${enbErr.message}`)

      const { error: haErr } = await supabase.from("hasil_analisis").insert({
        nasabah_id:          nb.id,
        prediksi_svm:        hasilPrediksi.prediksi_svm,
        probabilitas_lancar: hasilPrediksi.probabilitas_lancar,
        probabilitas_macet:  hasilPrediksi.probabilitas_macet,
        status_kredit:       hasilPrediksi.status_kredit,
        skor_topsis:         null,
        peringkat:           null,
      })

      if (haErr) throw new Error(`Simpan hasil gagal: ${haErr.message}`)
      setSaveSts({ loading: false, ok: true, err: null })
      onSuccess?.()

    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan"
      setError(msg)
      setSaveSts({ loading: false, ok: false, err: null })
    } finally {
      setLoading(false)
    }
  }

  // ── Handler CSV ───────────────────────────────────────────────────────────
  function loadFile(file: File) {
    if (!file.name.endsWith(".csv")) {
      alert("Hanya file .csv yang diterima")
      return
    }
    setCsvFileName(file.name)
    setHasilCsv([])
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const rows = parseCsv(text)
      setCsvRows(rows)
    }
    reader.readAsText(file, "UTF-8")
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) loadFile(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) loadFile(file)
  }

  async function prosesCSV() {
    if (!csvRows.length || processing) return
    setProcessing(true)
    setProgressIdx(0)
    setHasilCsv([])

    const hasilArr: HasilCsv[] = []

    for (let i = 0; i < csvRows.length; i++) {
      const row = csvRows[i]
      setProgressIdx(i + 1)

      // Validasi dan build payload (dengan type conversion + constraint check)
      const validasi = validasiDanBuildPayload(row, i)

      if (!validasi.ok) {
        hasilArr.push({
          baris: i + 2,
          nama:  row.nama?.trim() || `Baris ${i + 2}`,
          status: "gagal",
          error:  validasi.error,
        })
        setHasilCsv([...hasilArr])
        continue
      }

      try {
        const res = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validasi.payload),
        })

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}))
          // Coba tampilkan detail validasi dari FastAPI
          let pesanError = `HTTP ${res.status}`
          if (errBody?.detail) {
            if (Array.isArray(errBody.detail)) {
              pesanError += ": " + errBody.detail.map((d: { loc?: string[]; msg?: string }) =>
                `${d.loc?.join(".")}: ${d.msg}`).join("; ")
            } else {
              pesanError += ": " + String(errBody.detail)
            }
          }
          throw new Error(pesanError)
        }

        const hasilPrediksi: HasilPrediksi = await res.json()

        // Simpan ke Supabase
        const payload = validasi.payload as Record<string, unknown>
        await simpanKeSupabase(
          hasilPrediksi,
          row,
          payload.DAYS_BIRTH as number,
          payload.DAYS_EMPLOYED as number
        )

        hasilArr.push({
          baris:  i + 2,
          nama:   row.nama?.trim() || `Baris ${i + 2}`,
          status: "berhasil",
          hasil:  hasilPrediksi,
        })
      } catch (err) {
        hasilArr.push({
          baris:  i + 2,
          nama:   row.nama?.trim() || `Baris ${i + 2}`,
          status: "gagal",
          error:  err instanceof Error ? err.message : "Error tidak diketahui",
        })
      }

      setHasilCsv([...hasilArr])
    }

    setProcessing(false)
    if (hasilArr.some(h => h.status === "berhasil")) {
      onSuccess?.()
    }
  }

  function downloadTemplate() {
    const header = "nama,cnt_children,amt_income_total,amt_credit,amt_annuity,amt_goods_price,usia,lama_bekerja,ext_source_2,ext_source_3"
    const contoh = [
      "Budi Santoso,0,6500000,13000000,812500,11250000,35,5,0.685,0.723",
      "Siti Rahayu,1,4500000,9000000,562500,7800000,42,8,0.512,0.634",
      "Agus Wijaya,2,3200000,6400000,400000,5500000,38,3,0.421,0.389",
    ]
    const csv = [header, ...contoh].join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "template_nasabah.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const berhasil = hasilCsv.filter(h => h.status === "berhasil").length
  const gagal    = hasilCsv.filter(h => h.status === "gagal").length
  const selesai  = !processing && hasilCsv.length > 0

  // ═════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═════════════════════════════════════════════════════════════════════════════
  return (
    <div className="flex flex-col h-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Analisis Kelayakan Kredit</h2>
          <p className="text-xs text-gray-500 mt-0.5">SVM + TOPSIS — Sistem Pendukung Keputusan</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* ── Tab Switcher ── */}
      <div className="flex border-b border-gray-200 px-6">
        {(["manual", "csv"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t === "manual" ? "Input Manual" : "Upload CSV"}
          </button>
        ))}
      </div>

      {/* ── Konten ── */}
      <div className="flex-1 overflow-y-auto">

        {/* ════ TAB MANUAL ════ */}
        {tab === "manual" && (
          <form onSubmit={handleSubmitManual} className="p-6 space-y-5">

            {error && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Identitas */}
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Identitas Nasabah</p>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Nasabah <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text" name="nama" value={form.nama} onChange={handleChange}
                    placeholder="Nama lengkap" required
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tanggal Lahir <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date" name="tanggal_lahir" value={form.tanggal_lahir} onChange={handleChange}
                      required max={new Date().toISOString().split("T")[0]}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Lama Bekerja (tahun) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number" name="lama_bekerja" value={form.lama_bekerja} onChange={handleChange}
                      placeholder="Contoh: 5" min="0" step="0.5" required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Jumlah Anak</label>
                  <input
                    type="number" name="jumlah_anak" value={form.jumlah_anak} onChange={handleChange}
                    min="0" max="20"
                    className="w-32 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </section>

            {/* Data Keuangan */}
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Data Keuangan (Rupiah)</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { name: "pendapatan",    label: "Pendapatan Total/tahun" },
                  { name: "jumlah_kredit", label: "Jumlah Kredit" },
                  { name: "angsuran",      label: "Angsuran/bulan" },
                  { name: "harga_barang",  label: "Harga Barang" },
                ].map(f => (
                  <div key={f.name}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {f.label} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name={f.name}
                      value={form[f.name as keyof FormState]}
                      onChange={handleChange}
                      placeholder="Rp" min="1" required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {form[f.name as keyof FormState] && !isNaN(parseFloat(form[f.name as keyof FormState])) && (
                      <p className="text-xs text-gray-400 mt-1">
                        {formatRupiah(parseFloat(form[f.name as keyof FormState]))}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Skor Eksternal */}
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Skor Kredit Eksternal</p>
              <p className="text-xs text-gray-400 mb-3">Opsional — nilai 0.0 hingga 1.0</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Skor Eksternal 2</label>
                  <input
                    type="number" name="ext_source_2" value={form.ext_source_2} onChange={handleChange}
                    placeholder="0.000–1.000" min="0" max="1" step="0.001"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Skor Eksternal 3</label>
                  <input
                    type="number" name="ext_source_3" value={form.ext_source_3} onChange={handleChange}
                    placeholder="0.000–1.000" min="0" max="1" step="0.001"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </section>

            {/* Tombol */}
            <div className="flex gap-3 pt-1">
              <button
                type="submit" disabled={loading}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
              >
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Menganalisis...</> : "Analisis Kelayakan"}
              </button>
              <button
                type="button" onClick={handleReset}
                className="px-5 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-600 rounded-lg transition-colors text-sm"
              >
                Reset
              </button>
            </div>

            {/* Hasil prediksi */}
            {hasil && (
              <div className={`rounded-xl border-2 p-4 ${
                hasil.status_kredit === "LAYAK"
                  ? "bg-green-50 border-green-300"
                  : "bg-red-50 border-red-300"
              }`}>
                <div className="flex items-center gap-3 mb-3">
                  {hasil.status_kredit === "LAYAK"
                    ? <CheckCircle className="w-7 h-7 text-green-600" />
                    : <AlertCircle className="w-7 h-7 text-red-600" />
                  }
                  <div>
                    <p className="font-bold text-gray-900">
                      {hasil.status_kredit === "LAYAK" ? "LAYAK MENDAPAT KREDIT" : "BERISIKO — PERLU REVIEW"}
                    </p>
                    <p className="text-xs text-gray-500">{form.nama}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="bg-white rounded-lg p-2 text-center">
                    <p className="text-xs text-gray-500 mb-0.5">Prob. Lancar</p>
                    <p className="text-xl font-bold text-green-600">
                      {(hasil.probabilitas_lancar * 100).toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-white rounded-lg p-2 text-center">
                    <p className="text-xs text-gray-500 mb-0.5">Prob. Macet</p>
                    <p className="text-xl font-bold text-red-600">
                      {(hasil.probabilitas_macet * 100).toFixed(1)}%
                    </p>
                  </div>
                </div>
                <p className="text-xs text-gray-600 bg-white rounded-lg p-2">{hasil.rekomendasi}</p>
                {saveSts.loading && <p className="text-xs text-gray-400 text-center mt-2">Menyimpan...</p>}
                {saveSts.ok     && <p className="text-xs text-green-600 text-center mt-2 font-medium">Data berhasil disimpan</p>}
                {saveSts.err    && <p className="text-xs text-red-500 text-center mt-2">{saveSts.err}</p>}
              </div>
            )}
          </form>
        )}

        {/* ════ TAB CSV ════ */}
        {tab === "csv" && (
          <div className="p-6 space-y-5">

            {/* Petunjuk format */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-blue-700 mb-1">Format kolom CSV (wajib):</p>
              <p className="text-xs text-blue-600 font-mono leading-relaxed">
                nama, cnt_children, amt_income_total, amt_credit, amt_annuity,<br/>
                amt_goods_price, usia, lama_bekerja, ext_source_2, ext_source_3
              </p>
              <p className="text-xs text-blue-500 mt-2">
                Nilai dalam <strong>Rupiah (IDR)</strong>. Usia dalam <strong>tahun</strong>. ext_source antara <strong>0.0–1.0</strong>.
              </p>
            </div>

            {/* Drop zone */}
            <div
              onDragOver={e => { e.preventDefault(); setIsDragOver(true) }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                isDragOver ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-gray-400"
              }`}
              onClick={() => fileRef.current?.click()}
            >
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              {csvFileName ? (
                <div>
                  <p className="text-sm font-medium text-gray-700 flex items-center justify-center gap-1">
                    <FileText className="w-4 h-4 text-blue-500" />
                    {csvFileName}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">{csvRows.length} baris data ditemukan</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-gray-600">Klik atau drag CSV ke sini</p>
                  <p className="text-xs text-gray-400 mt-1">Format .csv, maks 500 baris</p>
                </div>
              )}
            </div>

            {/* Tombol aksi */}
            <div className="flex gap-3">
              <button
                onClick={prosesCSV}
                disabled={!csvRows.length || processing}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
              >
                {processing
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Memproses {progressIdx}/{csvRows.length}...</>
                  : <><ChevronRight className="w-4 h-4" /> Proses CSV ({csvRows.length} baris)</>
                }
              </button>
              <button
                onClick={downloadTemplate}
                className="px-4 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-600 rounded-lg transition-colors flex items-center gap-1.5 text-sm"
              >
                <Download className="w-4 h-4" />
                Template
              </button>
            </div>

            {/* Progress bar */}
            {processing && (
              <div>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Memproses baris {progressIdx} dari {csvRows.length}</span>
                  <span>{Math.round((progressIdx / csvRows.length) * 100)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(progressIdx / csvRows.length) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Ringkasan hasil */}
            {selesai && (
              <div className="flex gap-3">
                <div className="flex-1 bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-green-600">{berhasil}</p>
                  <p className="text-xs text-green-700 font-medium">Berhasil</p>
                </div>
                <div className="flex-1 bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-red-600">{gagal}</p>
                  <p className="text-xs text-red-700 font-medium">Gagal</p>
                </div>
              </div>
            )}

            {/* Detail per baris */}
            {hasilCsv.length > 0 && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {hasilCsv.map(h => (
                  <div
                    key={h.baris}
                    className={`rounded-lg p-3 text-sm ${
                      h.status === "berhasil"
                        ? "bg-green-50 border border-green-200"
                        : "bg-red-50 border border-red-200"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {h.status === "berhasil"
                        ? <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                        : <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      }
                      <div className="min-w-0">
                        <p className="font-medium text-gray-800 truncate">
                          Baris {h.baris}: {h.nama}
                        </p>
                        {h.status === "berhasil" && h.hasil && (
                          <p className={`text-xs mt-0.5 ${
                            h.hasil.status_kredit === "LAYAK" ? "text-green-700" : "text-red-600"
                          }`}>
                            {h.hasil.status_kredit} — Lancar {(h.hasil.probabilitas_lancar * 100).toFixed(1)}%
                          </p>
                        )}
                        {h.status === "gagal" && (
                          <p className="text-xs text-red-600 mt-0.5 break-words">{h.error}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  )
}