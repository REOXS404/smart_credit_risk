"use client"

import { useState } from "react"
import { CheckCircle, Plus, Search } from "lucide-react"
import ModalAnalisis from "@/components/ModalAnalisis"
import type { HasilPrediksi } from "@/types"

export default function AnalisisPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [lastHasil, setLastHasil] = useState<HasilPrediksi | null>(null)

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <Search size={18} className="text-gray-400" strokeWidth={1.5} />
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Analisis Kredit</h1>
            <p className="mt-0.5 text-sm text-gray-400">Klasifikasi kelayakan kredit menggunakan SVM</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          <Plus size={16} strokeWidth={1.5} />
          Analisis Nasabah Baru
        </button>
      </header>

      <main className="p-4 sm:p-8">
        {lastHasil ? (
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2">
              <CheckCircle size={18} className="text-green-500" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold text-gray-800">Hasil Analisis Terakhir</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className={`rounded-xl border p-5 ${lastHasil.status_kredit === "LAYAK" ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
                <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${lastHasil.status_kredit === "LAYAK" ? "border-green-200 bg-white text-green-700" : "border-red-200 bg-white text-red-700"}`}>
                  {lastHasil.status_kredit}
                </span>
                <p className="mt-3 text-lg font-semibold text-gray-900">{lastHasil.id_nasabah ?? "Nasabah"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-green-50 p-4">
                  <p className="text-xs text-gray-500">P. Lancar</p>
                  <p className="mt-1 text-2xl font-bold text-green-600">{(lastHasil.probabilitas_lancar * 100).toFixed(1)}%</p>
                </div>
                <div className="rounded-xl bg-red-50 p-4">
                  <p className="text-xs text-gray-500">P. Macet</p>
                  <p className="mt-1 text-2xl font-bold text-red-500">{(lastHasil.probabilitas_macet * 100).toFixed(1)}%</p>
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-gray-50 p-4">
              <p className="text-xs text-gray-400">Rekomendasi</p>
              <p className="mt-1 text-sm text-gray-700">{lastHasil.rekomendasi}</p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Analisis Lagi
            </button>
          </section>
        ) : (
          <section className="rounded-2xl border border-gray-100 bg-white px-6 py-24 text-center shadow-sm">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50">
              <Search size={32} className="text-blue-400" strokeWidth={1.5} />
            </div>
            <h2 className="mb-2 text-base font-semibold text-gray-700">Mulai Analisis Kredit</h2>
            <p className="mx-auto mb-6 max-w-xs text-sm text-gray-400">
              Klik tombol di atas untuk menganalisis kelayakan kredit nasabah baru
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              <Plus size={16} strokeWidth={1.5} />
              Analisis Nasabah Baru
            </button>
          </section>
        )}
      </main>

      <ModalAnalisis
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={(hasil) => {
          setLastHasil(hasil)
          setModalOpen(false)
        }}
      />
    </div>
  )
}