import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CircleDollarSign,
  CreditCard,
  FileQuestion,
  Lightbulb,
  Medal,
  Users,
} from "lucide-react"
import { createServerSideClient } from "@/lib/supabase-server"

interface NasabahRecord {
  id: number
  kode_nasabah: string | null
  nama: string | null
  created_at: string | null
  amt_income_total: number | string | null
  amt_credit: number | string | null
  amt_annuity: number | string | null
  amt_goods_price: number | string | null
  days_birth: number | null
  days_employed: number | null
  cnt_children: number | null
  ext_source_2: number | string | null
  ext_source_3: number | string | null
}

interface HasilAnalisis {
  id: number
  status_kredit: string | null
  probabilitas_lancar: number | string | null
  probabilitas_macet: number | string | null
  skor_topsis: number | string | null
  peringkat: number | null
  tanggal_analisis: string | null
}

function angka(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function formatRupiah(value: number | string | null): string {
  const amount = angka(value)
  if (amount === null) return "-"
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatTanggal(value: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(date)
}

function formatPersentase(value: number | string | null): string {
  const probability = angka(value)
  return probability === null ? "-" : `${(probability * 100).toFixed(1)}%`
}

function BarProbabilitas({
  label,
  value,
  color,
}: {
  label: string
  value: number | string | null
  color: "green" | "red"
}) {
  const probability = angka(value)
  const percentage = probability === null ? 0 : Math.min(100, Math.max(0, probability * 100))
  const colorClass = color === "green" ? "bg-green-500" : "bg-red-500"

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <span className="text-gray-600">{label}</span>
        <span className={`font-semibold ${color === "green" ? "text-green-700" : "text-red-700"}`}>
          {formatPersentase(value)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="h-2.5 overflow-hidden rounded-full bg-gray-100"
      >
        <div className={`h-full rounded-full transition-all ${colorClass}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  )
}

function DetailItem({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: string
  icon?: typeof CircleDollarSign
}) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
        {Icon && <Icon size={15} className="text-gray-400" strokeWidth={1.75} />}
        {label}
      </div>
      <p className="mt-2 text-sm font-semibold text-gray-900">{value}</p>
    </div>
  )
}

function NasabahTidakDitemukan() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <FileQuestion size={40} className="text-gray-300" strokeWidth={1.5} />
      <h1 className="mt-4 text-xl font-semibold text-gray-900">Data tidak ditemukan</h1>
      <p className="mt-2 max-w-md text-sm text-gray-500">
        Data nasabah tidak tersedia atau ID yang dimasukkan tidak valid.
      </p>
      <Link
        href="/nasabah"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
      >
        <ArrowLeft size={16} />
        Kembali ke Data Nasabah
      </Link>
    </main>
  )
}

export default async function DetailNasabahPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const nasabahId = Number(id)

  const supabase = await createServerSideClient()
  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) redirect("/login")

  if (!Number.isSafeInteger(nasabahId) || nasabahId <= 0) {
    return <NasabahTidakDitemukan />
  }

  const { data: nasabahData, error: nasabahError } = await supabase
    .from("nasabah")
    .select(`
      id, kode_nasabah, nama, created_at,
      amt_income_total, amt_credit, amt_annuity, amt_goods_price,
      days_birth, days_employed, cnt_children, ext_source_2, ext_source_3
    `)
    .eq("id", nasabahId)
    .maybeSingle()

  if (nasabahError) {
    return (
      <main className="p-4 sm:p-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Gagal memuat data nasabah: {nasabahError.message}
        </div>
      </main>
    )
  }
  if (!nasabahData) return <NasabahTidakDitemukan />

  const nasabah = nasabahData as unknown as NasabahRecord
  const { data: analisisData, error: analisisError } = await supabase
    .from("hasil_analisis")
    .select("id, status_kredit, probabilitas_lancar, probabilitas_macet, skor_topsis, peringkat, tanggal_analisis")
    .eq("nasabah_id", nasabahId)
    .order("tanggal_analisis", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (analisisError) {
    return (
      <main className="p-4 sm:p-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Gagal memuat hasil analisis: {analisisError.message}
        </div>
      </main>
    )
  }

  const hasil = analisisData as HasilAnalisis | null
  const layak = hasil?.status_kredit === "LAYAK"
  const birthDays = angka(nasabah.days_birth)
  const employedDays = angka(nasabah.days_employed)
  const usia = birthDays === null ? "-" : `${Math.abs(Math.floor(birthDays / 365))} tahun`
  const lamaBekerja = employedDays === null ? "-" : `${Math.abs(Math.floor(employedDays / 365))} tahun`
  const source2 = angka(nasabah.ext_source_2)
  const source3 = angka(nasabah.ext_source_3)

  return (
    <>
      <header className="border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <Link
          href="/nasabah"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-blue-700"
        >
          <ArrowLeft size={17} />
          Kembali ke Data Nasabah
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">{nasabah.kode_nasabah ?? `ID ${nasabah.id}`}</p>
            <h1 className="mt-1 text-2xl font-semibold text-gray-900">{nasabah.nama ?? "Nasabah"}</h1>
          </div>
          {hasil && (
            <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-semibold ${
              layak
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}>
              {hasil.status_kredit ?? "Belum dianalisis"}
            </span>
          )}
        </div>
      </header>

      <main className="space-y-6 p-4 sm:p-8">
        <section aria-labelledby="data-nasabah-heading">
          <div className="mb-3 flex items-center gap-2">
            <Users size={18} className="text-gray-400" />
            <h2 id="data-nasabah-heading" className="text-base font-semibold text-gray-900">Data Nasabah</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailItem label="Nama" value={nasabah.nama ?? "-"} />
            <DetailItem label="Kode Nasabah" value={nasabah.kode_nasabah ?? "-"} />
            <DetailItem label="Tanggal Input" value={formatTanggal(nasabah.created_at)} icon={CalendarDays} />
            <DetailItem label="Pendapatan" value={formatRupiah(nasabah.amt_income_total)} icon={CircleDollarSign} />
            <DetailItem label="Jumlah Kredit" value={formatRupiah(nasabah.amt_credit)} icon={CreditCard} />
            <DetailItem label="Angsuran" value={formatRupiah(nasabah.amt_annuity)} icon={CircleDollarSign} />
            <DetailItem label="Harga Barang" value={formatRupiah(nasabah.amt_goods_price)} icon={CircleDollarSign} />
            <DetailItem label="Usia" value={usia} icon={CalendarDays} />
            <DetailItem label="Lama Bekerja" value={lamaBekerja} icon={BriefcaseBusiness} />
            <DetailItem label="Jumlah Anak" value={nasabah.cnt_children === null ? "-" : String(nasabah.cnt_children)} icon={Users} />
            {source2 !== null && <DetailItem label="EXT_SOURCE_2" value={source2.toFixed(4)} />}
            {source3 !== null && <DetailItem label="EXT_SOURCE_3" value={source3.toFixed(4)} />}
          </div>
        </section>

        <section aria-labelledby="hasil-analisis-heading">
          <div className="mb-3 flex items-center gap-2">
            <Medal size={18} className="text-gray-400" />
            <h2 id="hasil-analisis-heading" className="text-base font-semibold text-gray-900">Hasil Analisis SVM</h2>
          </div>
          {hasil ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className={`rounded-2xl border p-5 ${
                layak ? "border-green-200 bg-green-50/70" : "border-red-200 bg-red-50/70"
              }`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-gray-800">Probabilitas Prediksi</h3>
                  <span className={`rounded-full border bg-white px-3 py-1 text-xs font-semibold ${
                    layak ? "border-green-200 text-green-700" : "border-red-200 text-red-700"
                  }`}>
                    {hasil.status_kredit ?? "Tidak diketahui"}
                  </span>
                </div>
                <div className="mt-5 space-y-5">
                  <BarProbabilitas label="Probabilitas Lancar" value={hasil.probabilitas_lancar} color="green" />
                  <BarProbabilitas label="Probabilitas Macet" value={hasil.probabilitas_macet} color="red" />
                </div>
                <p className="mt-5 text-xs text-gray-500">
                  Tanggal analisis: {formatTanggal(hasil.tanggal_analisis)}
                </p>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-gray-800">Hasil TOPSIS</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {angka(hasil.skor_topsis) !== null && (
                      <DetailItem label="Skor TOPSIS" value={angka(hasil.skor_topsis)!.toFixed(6)} />
                    )}
                    {hasil.peringkat !== null && (
                      <DetailItem label="Peringkat" value={`#${hasil.peringkat}`} />
                    )}
                    {angka(hasil.skor_topsis) === null && hasil.peringkat === null && (
                      <p className="col-span-2 text-sm text-gray-500">Skor dan peringkat TOPSIS belum tersedia.</p>
                    )}
                  </div>
                </div>
                <div className={`rounded-2xl border p-5 ${
                  layak ? "border-blue-100 bg-blue-50" : "border-amber-200 bg-amber-50"
                }`}>
                  <div className="flex items-center gap-2">
                    <Lightbulb size={18} className={layak ? "text-blue-600" : "text-amber-600"} />
                    <h3 className="text-sm font-semibold text-gray-800">Rekomendasi Sistem</h3>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-gray-700">
                    {layak
                      ? "Hasil klasifikasi SVM menunjukkan nasabah layak mendapat kredit. Pertimbangkan pengajuan dengan tetap mengikuti kebijakan dan verifikasi kredit yang berlaku."
                      : "Hasil klasifikasi SVM menunjukkan nasabah berisiko. Tinjau kembali pengajuan dan lakukan pemeriksaan tambahan sebelum mengambil keputusan kredit."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-gray-100 bg-white p-6 text-sm text-gray-500 shadow-sm">
              Belum ada hasil analisis untuk nasabah ini.
            </div>
          )}
        </section>

        <Link
          href="/dashboard/nasabah"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
          Kembali ke Data Nasabah
        </Link>
      </main>
    </>
  )
}
