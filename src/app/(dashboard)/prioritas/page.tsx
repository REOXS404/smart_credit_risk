import { Info, Trophy } from "lucide-react"
import { redirect } from "next/navigation"
import { formatRupiah, hitungTopsis } from "@/lib/api"
import { createServerSideClient } from "@/lib/supabase-server"
import type { AlternatifTopsis, HasilTopsis } from "@/types"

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

interface RankingRecord extends HasilTopsis {
  analisis: AnalisisRecord
  nasabah: NasabahRecord
  rasio_kredit: number
  lama_kerja: number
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

export default async function PrioritasPage() {
  const supabase = await createServerSideClient()
  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) redirect("/login")

  const { data, error } = await supabase
    .from("hasil_analisis")
    .select("id, probabilitas_lancar, probabilitas_macet, status_kredit, tanggal_analisis, nasabah (id, kode_nasabah, nama, amt_income_total, amt_credit, days_employed)")
    .order("tanggal_analisis", { ascending: false })

  const records = (data ?? []) as unknown as AnalisisRecord[]
  const layak = records.filter((record) => record.status_kredit === "LAYAK")
  const nasabahLayak = layak.flatMap((analisis) => {
    const nasabah = nasabahDari(analisis)
    return nasabah ? [{ analisis, nasabah }] : []
  })
  const alternatif: AlternatifTopsis[] = nasabahLayak.map(({ analisis, nasabah }) => {
    const pendapatan = angka(nasabah.amt_income_total)
    return {
      id: String(analisis.id),
      probabilitas_lancar: angka(analisis.probabilitas_lancar),
      amt_income_total: pendapatan,
      rasio_kredit: pendapatan > 0 ? angka(nasabah.amt_credit) / pendapatan : 0,
      lama_bekerja: Math.abs(angka(nasabah.days_employed)) / 365,
      gagal_bayar: 0,
    }
  })
  const ranking: RankingRecord[] = hitungTopsis(alternatif).flatMap((hasil) => {
    const matching = nasabahLayak.find(({ analisis }) => String(analisis.id) === hasil.id)
    if (!matching) return []
    const pendapatan = angka(matching.nasabah.amt_income_total)
    return [{
      ...hasil,
      ...matching,
      rasio_kredit: pendapatan > 0 ? angka(matching.nasabah.amt_credit) / pendapatan : 0,
      lama_kerja: Math.abs(angka(matching.nasabah.days_employed)) / 365,
    }]
  })

  const kriteria = [
    { kode: "C1", nama: "Skor Kredit Eksternal", jenis: "Benefit", bobot: "0.25" },
    { kode: "C2", nama: "Total Pendapatan", jenis: "Benefit", bobot: "0.20" },
    { kode: "C3", nama: "Rasio Kredit", jenis: "Cost", bobot: "0.20" },
    { kode: "C4", nama: "Lama Bekerja", jenis: "Benefit", bobot: "0.20" },
    { kode: "C5", nama: "Gagal Bayar Sosial", jenis: "Cost", bobot: "0.15" },
  ]

  return (
    <>
      <header className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <Trophy size={18} className="text-gray-400" strokeWidth={1.5} />
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Prioritas Kredit</h1>
          <p className="mt-0.5 text-sm text-gray-400">Perankingan TOPSIS berdasarkan 5 kriteria</p>
        </div>
      </header>

      <main className="space-y-6 p-4 sm:p-8">
        <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <div className="mb-4 flex items-center gap-2">
            <Info size={18} className="text-blue-500" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-blue-800">Kriteria TOPSIS</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {kriteria.map((item) => (
              <div key={item.kode} className="rounded-xl border border-blue-100 bg-white/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-700">{item.kode}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${item.jenis === "Benefit" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{item.jenis}</span>
                </div>
                <p className="mt-2 text-xs font-medium text-gray-700">{item.nama}</p>
                <p className="mt-1 font-mono text-xs text-gray-400">Bobot {item.bobot}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-700">Ranking Nasabah Layak</h2>
              <p className="mt-0.5 text-xs text-gray-400">Menampilkan seluruh nasabah dengan status layak</p>
            </div>
            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs text-blue-600">{ranking.length} nasabah</span>
          </div>

          {error ? (
            <div role="alert" className="m-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Gagal memuat ranking: {error.message}</div>
          ) : ranking.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-gray-600">Belum ada nasabah layak untuk diranking</p>
              <p className="mt-1 text-xs text-gray-400">Hasil TOPSIS akan muncul setelah analisis nasabah tersedia.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1380px] border-collapse text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No</th>
                    <th className="px-4 py-3 font-medium">ID Nasabah</th>
                    <th className="px-4 py-3 font-medium">Nama</th>
                    <th className="px-4 py-3 text-right font-medium">P. Lancar</th>
                    <th className="px-4 py-3 text-right font-medium">P. Macet</th>
                    <th className="px-4 py-3 text-right font-medium">Pendapatan</th>
                    <th className="px-4 py-3 text-right font-medium">Jumlah Kredit</th>
                    <th className="px-4 py-3 text-right font-medium">Rasio Kredit</th>
                    <th className="px-4 py-3 text-right font-medium">Lama Kerja (thn)</th>
                    <th className="px-4 py-3 font-medium">Skor TOPSIS</th>
                    <th className="px-4 py-3 font-medium">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ranking.map(({ analisis, nasabah, peringkat, skor_ci, rasio_kredit, lama_kerja }) => (
                    <tr key={analisis.id} className={`transition-colors hover:bg-gray-50 ${peringkat === 1 ? "bg-amber-50/40" : ""}`}>
                      <td className="px-4 py-3 font-medium text-gray-500">{peringkat}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-600">{nasabah.kode_nasabah ?? nasabah.id}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{nasabah.nama ?? "-"}</td>
                      <td className="px-4 py-3 text-right"><span className="rounded bg-green-50 px-2 py-0.5 font-mono text-xs text-green-700">{(angka(analisis.probabilitas_lancar) * 100).toFixed(1)}%</span></td>
                      <td className="px-4 py-3 text-right"><span className="rounded bg-red-50 px-2 py-0.5 font-mono text-xs text-red-600">{(angka(analisis.probabilitas_macet) * 100).toFixed(1)}%</span></td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(angka(nasabah.amt_income_total))}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(angka(nasabah.amt_credit))}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">{rasio_kredit.toFixed(4)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">{lama_kerja.toFixed(1)}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${skor_ci * 100}%` }} /></div>
                          <span className="font-mono text-xs text-blue-600">{skor_ci.toFixed(4)}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-500">{tanggal(analisis.tanggal_analisis)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  )
}