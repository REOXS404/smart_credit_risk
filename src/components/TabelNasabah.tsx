"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { AlertCircle, CheckCircle2, ChevronRight, Loader2, Trash2, Users, X } from "lucide-react"
import { formatRupiah } from "@/lib/api"
import { createClient } from "@/lib/supabase"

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

function waktu(value: string | null): number {
  if (!value) return 0
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

function tanggal(value: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date)
}

export default function TabelNasabah({ nasabah: initialNasabah }: { nasabah: NasabahRecord[] }) {
  const [nasabah, setNasabah] = useState(initialNasabah)
  const [selectedNasabah, setSelectedNasabah] = useState<NasabahRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedNasabah || isDeleting) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedNasabah(null)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedNasabah, isDeleting])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  async function handleDelete() {
    if (!selectedNasabah || isDeleting) return

    setIsDeleting(true)
    setDeleteError(null)

    try {
      const supabase = createClient()
      const { error: analisisError } = await supabase
        .from("hasil_analisis")
        .delete()
        .eq("nasabah_id", selectedNasabah.id)

      if (analisisError) throw analisisError

      const { error: nasabahError } = await supabase
        .from("nasabah")
        .delete()
        .eq("id", selectedNasabah.id)

      if (nasabahError) throw nasabahError

      setNasabah((current) => current.filter((record) => record.id !== selectedNasabah.id))
      setSelectedNasabah(null)
      setToast("Data berhasil dihapus")
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus data nasabah.",
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      {nasabah.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
          <Users size={40} className="text-gray-300" strokeWidth={1.5} />
          <h2 className="mt-4 text-sm font-medium text-gray-700">Belum ada data nasabah</h2>
          <p className="mt-1 text-sm text-gray-400">Mulai dengan menganalisis nasabah baru.</p>
          <Link href="/analisis" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700">
            Analisis Nasabah
            <ChevronRight size={18} strokeWidth={1.5} />
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-medium">No</th>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Nama</th>
                  <th className="px-4 py-3 text-right font-medium">Pendapatan</th>
                  <th className="px-4 py-3 text-right font-medium">Kredit</th>
                  <th className="px-4 py-3 text-center font-medium">Anak</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Tanggal</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {nasabah.map((record, index) => {
                  const hasilTerbaru = [...(record.hasil_analisis ?? [])]
                    .sort((a, b) => waktu(b.tanggal_analisis) - waktu(a.tanggal_analisis))[0] ?? null
                  const status = hasilTerbaru?.status_kredit?.toUpperCase()

                  return (
                    <tr key={record.id} className="transition-colors hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-400">{index + 1}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-600">{record.kode_nasabah ?? record.id}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{record.nama ?? "-"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(Number(record.amt_income_total ?? 0))}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(Number(record.amt_credit ?? 0))}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{record.cnt_children ?? 0}</td>
                      <td className="px-4 py-3">
                        {status === "LAYAK" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                            Layak
                          </span>
                        ) : status === "BERISIKO" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                            Berisiko
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Belum dianalisis</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-500">{tanggal(hasilTerbaru?.tanggal_analisis ?? record.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link href={`/nasabah/${record.id}`} className="inline-flex items-center gap-1 text-xs text-blue-600 transition-colors hover:text-blue-800">
                            Detail
                            <ChevronRight size={18} strokeWidth={1.5} />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Hapus data ${record.nama ?? "nasabah"}`}
                            onClick={() => {
                              setDeleteError(null)
                              setSelectedNasabah(record)
                            }}
                            className="rounded-md p-1.5 text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 size={15} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedNasabah && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) setSelectedNasabah(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="hapus-nasabah-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="hapus-nasabah-title" className="text-lg font-semibold text-gray-900">Hapus data nasabah?</h2>
                <p className="mt-2 text-sm text-gray-600">
                  Data nasabah <span className="font-semibold text-gray-900">{selectedNasabah.nama ?? "-"}</span> dan seluruh hasil analisisnya akan dihapus. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog"
                disabled={isDeleting}
                onClick={() => setSelectedNasabah(null)}
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
            {deleteError && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                Gagal menghapus data: {deleteError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setSelectedNasabah(null)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                className="inline-flex min-w-24 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting && <Loader2 size={16} className="animate-spin" />}
                {isDeleting ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-xl bg-green-700 px-4 py-3 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </>
  )
}
