import { Users } from "lucide-react"
import { redirect } from "next/navigation"
import TambahNasabahButton from "@/components/TambahNasabahButton"
import TabelNasabah from "@/components/TabelNasabah"
import { createServerSideClient } from "@/lib/supabase-server"

interface AnalisisSummary {
  status_kredit: string | null
  probabilitas_macet: number | string | null
  tanggal_analisis: string | null
}

interface NasabahRecord {
  id: number
  kode_nasabah: string | null
  nama: string | null
  amt_income_total: number | string | null
  amt_credit: number | string | null
  cnt_children: number | null
  created_at: string | null
  hasil_analisis: AnalisisSummary[] | null
}

export default async function NasabahPage() {
  const supabase = await createServerSideClient()
  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) redirect("/login")

  const { data: nasabahData, error } = await supabase
    .from("nasabah")
    .select(`
      id, kode_nasabah, nama, amt_income_total,
      amt_credit, cnt_children, created_at,
      hasil_analisis (
        status_kredit, probabilitas_macet,
        tanggal_analisis
      )
    `)
    .order("created_at", { ascending: false })

  const nasabah = (nasabahData ?? []) as unknown as NasabahRecord[]

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <Users size={18} className="text-gray-400" strokeWidth={1.5} />
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Data Nasabah</h1>
            <p className="mt-0.5 text-sm text-gray-400">Daftar nasabah dan status analisis kredit</p>
          </div>
        </div>
        <TambahNasabahButton />
      </header>

      <main className="p-4 sm:p-8">
        {error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Gagal memuat data nasabah: {error.message}
          </div>
        ) : (
          <TabelNasabah nasabah={nasabah} />
        )}
      </main>
    </>
  )
}