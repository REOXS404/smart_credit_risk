"use client"

import { useEffect } from "react"
import FormKredit from "./FormKredit"
import type { HasilPrediksi } from "@/types"

interface ModalAnalisisProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (hasil: HasilPrediksi) => void
}

export default function ModalAnalisis({ isOpen, onClose, onSuccess }: ModalAnalisisProps) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }

    if (isOpen) document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [isOpen, onClose])

  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden"
    else document.body.style.overflow = ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal analisis"
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Analisis nasabah baru"
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <FormKredit onClose={onClose} onSuccess={onSuccess} />
      </div>
    </div>
  )
}