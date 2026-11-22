"use client"

import { useEffect, useState } from "react"
import { Download, FileDown, FileSpreadsheet, FileText, Filter } from "lucide-react"
import { formatRupiah, hitungTopsis } from "@/lib/api"
import { createClient } from "@/lib/supabase"
import type { AlternatifTopsis, HasilTopsis } from "@/types"

type FilterLaporan = "semua" | "layak" | "berisiko"

interface NasabahRecord {
  id: number
  kode_nasabah: string | null
  nama: string | null
  amt_income_total: number | string | null
  amt_credit: number | string | null
  days_employed: number | null
}

interface AnalisisRecord {
  id: number
  probabilitas_lancar: number | string | null
  probabilitas_macet: number | string | null
  status_kredit: string | null
  tanggal_analisis: string | null
  nasabah: NasabahRecord | NasabahRecord[] | null
}

interface BarisLaporan {
  analisis: AnalisisRecord
  nasabah: NasabahRecord | null
  peringkat: number | null
  skor_ci: number | null
}

function angka(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function nasabahDari(record: AnalisisRecord): NasabahRecord | null {
  return Array.isArray(record.nasabah) ? record.nasabah[0] ?? null : record.nasabah
}

function tanggal(value: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date)
}

function escapeCsv(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

export default function LaporanPage() {
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterLaporan>("semua")
  const [data, setData] = useState<AnalisisRecord[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadData() {
      setLoading(true)
      setError(null)
      try {
        const supabase = createClient()
        const { data: responseData, error: responseError } = await supabase
          .from("hasil_analisis")
          .select("id, probabilitas_lancar, probabilitas_macet, status_kredit, tanggal_analisis, nasabah (id, kode_nasabah, nama, amt_income_total, amt_credit, days_employed)")
          .order("tanggal_analisis", { ascending: false })

        if (responseError) throw responseError
        if (active) setData((responseData ?? []) as unknown as AnalisisRecord[])
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Gagal memuat data laporan.")
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadData()
    return () => {
      active = false
    }
  }, [])

  const filteredData = data.filter((record) => {
    if (filter === "layak") return record.status_kredit === "LAYAK"
    if (filter === "berisiko") return record.status_kredit === "BERISIKO"
    return true
  })

  const layakUntukRanking = filter === "berisiko"
    ? []
    : filteredData.flatMap((analisis) => {
      const nasabah = nasabahDari(analisis)
      if (!nasabah || analisis.status_kredit !== "LAYAK") return []
      const pendapatan = angka(nasabah.amt_income_total)
      const alternatif: AlternatifTopsis = {
        id: String(analisis.id),
        probabilitas_lancar: angka(analisis.probabilitas_lancar),
        amt_income_total: pendapatan,
        rasio_kredit: pendapatan > 0 ? angka(nasabah.amt_credit) / pendapatan : 0,
        lama_bekerja: Math.abs(angka(nasabah.days_employed)) / 365,
        gagal_bayar: 0,
      }
      return [{ analisis, nasabah, alternatif }]
    })

  const hasilTopsis: HasilTopsis[] = hitungTopsis(layakUntukRanking.map((item) => item.alternatif))
  const peringkatById = new Map(hasilTopsis.map((hasil) => [hasil.id, hasil]))
  const barisLaporan: BarisLaporan[] = filteredData.map((analisis) => {
    const hasil = peringkatById.get(String(analisis.id))
    return {
      analisis,
      nasabah: nasabahDari(analisis),
      peringkat: hasil?.peringkat ?? null,
      skor_ci: hasil?.skor_ci ?? null,
    }
  })

  function exportCSV() {
    const headers = [
      "Peringkat", "ID Nasabah", "Nama", "Status", "P. Lancar", "P. Macet",
      "Skor TOPSIS", "Pendapatan (IDR)", "Kredit (IDR)", "Tanggal Analisis",
    ]
    const rows = barisLaporan.map(({ analisis, nasabah, peringkat, skor_ci }) => [
      peringkat ?? "",
      nasabah?.kode_nasabah ?? nasabah?.id ?? "",
      nasabah?.nama ?? "",
      analisis.status_kredit ?? "Belum dianalisis",
      `${(angka(analisis.probabilitas_lancar) * 100).toFixed(1)}%`,
      `${(angka(analisis.probabilitas_macet) * 100).toFixed(1)}%`,
      skor_ci === null ? "" : skor_ci.toFixed(4),
      nasabah ? formatRupiah(angka(nasabah.amt_income_total)) : "",
      nasabah ? formatRupiah(angka(nasabah.amt_credit)) : "",
      tanggal(analisis.tanggal_analisis),
    ])
    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n")
    const blob = new Blob([`\uFEFF${csvContent}`], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `laporan-kredit-${Date.now()}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const filterItems: { value: FilterLaporan; label: string }[] = [
    { value: "semua", label: "Semua Data" },
    { value: "layak", label: "Hanya Layak" },
    { value: "berisiko", label: "Hanya Berisiko" },
  ]

  return (
    <>
      <header className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <FileText size={18} className="text-gray-400" strokeWidth={1.5} />
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Laporan</h1>
          <p className="mt-0.5 text-sm text-gray-400">Pratinjau dan ekspor hasil analisis kredit</p>
        </div>
      </header>

      <main className="p-4 sm:p-8">
        <div className="grid gap-6 xl:grid-cols-3">
          <section className="h-fit rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileDown size={18} className="text-gray-400" strokeWidth={1.5} />
              <h2 className="font-semibold text-gray-900">Export Data</h2>
            </div>

            <div className="mt-6">
              <div className="mb-2 flex items-center gap-2">
                <Filter size={18} className="text-gray-400" strokeWidth={1.5} />
                <p className="text-sm text-gray-600">Filter Data</p>
              </div>
              <div className="grid gap-2">
                {filterItems.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={filter === item.value}
                    onClick={() => setFilter(item.value)}
                    className={`rounded-lg px-3 py-2 text-left text-sm transition-colors ${filter === item.value ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={exportCSV}
              disabled={loading}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-green-300"
            >
              <FileSpreadsheet size={18} strokeWidth={1.5} />
              Export CSV
              <Download size={18} strokeWidth={1.5} />
            </button>

            <div className="mt-4 rounded-xl bg-gray-50 p-4 text-xs text-gray-500">
              File CSV dapat dibuka dengan Microsoft Excel atau Google Sheets.
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm xl:col-span-2">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2 className="text-sm font-semibold text-gray-700">Preview Data</h2>
                <p className="mt-0.5 text-xs text-gray-400">Maksimal 10 baris teratas</p>
              </div>
              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">{filteredData.length} data</span>
            </div>

            {error ? (
              <div role="alert" className="m-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
            ) : loading ? (
              <div className="px-6 py-12 text-center text-sm text-gray-400">Memuat data laporan...</div>
            ) : barisLaporan.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-gray-400">Tidak ada data untuk filter ini.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">ID Nasabah</th>
                      <th className="px-4 py-3 font-medium">Nama</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">P. Lancar</th>
                      <th className="px-4 py-3 text-right font-medium">P. Macet</th>
                      <th className="px-4 py-3 text-right font-medium">Skor TOPSIS</th>
                      <th className="px-4 py-3 text-right font-medium">Pendapatan</th>
                      <th className="px-4 py-3 font-medium">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {barisLaporan.slice(0, 10).map(({ analisis, nasabah, skor_ci }) => (
                      <tr key={analisis.id} className="transition-colors hover:bg-gray-50">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-600">{nasabah?.kode_nasabah ?? nasabah?.id ?? "-"}</td>
                        <td className="px-4 py-3 font-medium text-gray-900">{nasabah?.nama ?? "-"}</td>
                        <td className="px-4 py-3 text-xs text-gray-600">{analisis.status_kredit ?? "Belum dianalisis"}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-green-700">{(angka(analisis.probabilitas_lancar) * 100).toFixed(1)}%</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-red-600">{(angka(analisis.probabilitas_macet) * 100).toFixed(1)}%</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-blue-600">{skor_ci === null ? "-" : skor_ci.toFixed(4)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-gray-600">{nasabah ? formatRupiah(angka(nasabah.amt_income_total)) : "-"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{tanggal(analisis.tanggal_analisis)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <footer className="border-t bg-gray-50 px-6 py-3 text-xs text-gray-400">
              Menampilkan {Math.min(10, filteredData.length)} dari {filteredData.length} data
            </footer>
          </section>
        </div>
      </main>
    </>
  )
}