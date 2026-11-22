"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import ModalAnalisis from "./ModalAnalisis"

export default function TambahNasabahButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
      >
        <Plus size={16} strokeWidth={1.5} />
        Analisis Baru
      </button>
      <ModalAnalisis isOpen={open} onClose={() => setOpen(false)} />
    </>
  )
}
