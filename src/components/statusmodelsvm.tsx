"use client"

/**
 * components/StatusModelSVM.tsx
 *
 * Komponen kecil yang menampilkan status koneksi ke FastAPI + info model.
 * Taruh di sidebar dashboard atau header halaman nasabah.
 *
 * Cara pakai:
 *   import StatusModelSVM from "@/components/StatusModelSVM"
 *   <StatusModelSVM />
 */

import { useEffect, useState } from "react"
import { CheckCircle, XCircle, AlertCircle, RefreshCw } from "lucide-react"

type InfoModel = {
  versi?: string
  n_fitur?: number
  threshold_berisiko?: number
  statistik?: {
    akurasi?: number
    recall_macet?: number
    roc_auc?: number
    n_data?: number
  }
}

type StatusKoneksi = "loading" | "connected" | "error"

export default function StatusModelSVM() {
  const [status, setStatus]     = useState<StatusKoneksi>("loading")
  const [info, setInfo]         = useState<InfoModel | null>(null)
  const [errorMsg, setErrorMsg] = useState<string>("")
  const [checking, setChecking] = useState(false)

  async function cekKoneksi() {
    setChecking(true)
    setStatus("loading")
    setErrorMsg("")

    try {
      const res = await fetch("/api/info")
      const data = await res.json()

      if (!res.ok) {
        setStatus("error")
        setErrorMsg(data.detail || data.error || `Error ${res.status}`)
      } else {
        setStatus("connected")
        setInfo(data)
      }
    } catch (err) {
      setStatus("error")
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Tidak bisa terhubung ke API"
      )
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    cekKoneksi()
  }, [])

  const pct = (val?: number) =>
    val != null ? `${(val * 100).toFixed(1)}%` : "-"

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 text-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="font-semibold text-gray-700 dark:text-gray-200">
          Status Model SVM
        </span>

        <button
          onClick={cekKoneksi}
          disabled={checking}
          title="Cek ulang koneksi"
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-40 transition-colors"
        >
          <RefreshCw
            size={15}
            className={checking ? "animate-spin" : ""}
          />
        </button>
      </div>

      {/* Status badge */}
      {status === "loading" && (
        <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <RefreshCw size={15} className="animate-spin" />
          <span>Memeriksa koneksi...</span>
        </div>
      )}

      {status === "connected" && info && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-green-600 dark:text-green-400 font-medium">
            <CheckCircle size={16} />
            <span>Terhubung — Model v{info.versi ?? "?"}</span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-gray-600 dark:text-gray-300 mt-1 pl-1">
            <span className="text-gray-400 dark:text-gray-500">Fitur</span>
            <span>{info.n_fitur ?? "-"} fitur</span>

            <span className="text-gray-400 dark:text-gray-500">Akurasi</span>
            <span>{pct(info.statistik?.akurasi)}</span>

            <span className="text-gray-400 dark:text-gray-500">Recall Macet</span>
            <span>{pct(info.statistik?.recall_macet)}</span>

            <span className="text-gray-400 dark:text-gray-500">ROC-AUC</span>
            <span>{info.statistik?.roc_auc?.toFixed(4) ?? "-"}</span>

            <span className="text-gray-400 dark:text-gray-500">Threshold</span>
            <span>p ≥ {info.threshold_berisiko ?? 0.35}</span>

            <span className="text-gray-400 dark:text-gray-500">Data latih</span>
            <span>{info.statistik?.n_data?.toLocaleString("id-ID") ?? "-"} baris</span>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-red-500 dark:text-red-400 font-medium">
            <XCircle size={16} />
            <span>FastAPI tidak terhubung</span>
          </div>

          <div className="flex items-start gap-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg p-2 text-xs">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-medium mb-0.5">Cara memperbaiki:</p>
              <p>Jalankan FastAPI di terminal:</p>
              <code className="block mt-1 font-mono bg-amber-100 dark:bg-amber-900/40 rounded px-1 py-0.5 text-[11px]">
                uvicorn main:app --reload --port 8000
              </code>
              {errorMsg && (
                <p className="mt-1 text-red-500 dark:text-red-400 break-all">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}