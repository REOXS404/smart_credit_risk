"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, type ReactNode } from "react"
import { BrainCircuit, FileText, LayoutDashboard, LogOut, Menu, Search, Trophy, Users, X } from "lucide-react"
import { createClient } from "@/lib/supabase"

const menuItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Analisis", href: "/analisis", icon: Search },
  { label: "Nasabah", href: "/nasabah", icon: Users },
  { label: "Prioritas", href: "/prioritas", icon: Trophy },
  { label: "Laporan", href: "/laporan", icon: FileText },
]

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  async function handleLogout() {
    await createClient().auth.signOut()
    window.location.href = "/login"
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Tutup menu navigasi"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 transition-colors lg:hidden"
        />
      )}

      <aside className={`${mobileMenuOpen ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-60 flex-col bg-slate-900 px-4 py-5 text-white lg:flex`}>
        <div className="mb-6 flex items-center justify-between border-b border-slate-800 px-2 pb-5">
          <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2.5 transition-colors hover:text-blue-200">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
              <BrainCircuit size={18} className="text-white" strokeWidth={1.5} />
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">SPK Kredit</span>
              <span className="block text-xs text-slate-500">Admin Panel</span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg px-2 py-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="space-y-1">
          {menuItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`))
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}
              >
                <Icon size={18} strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-slate-400 transition-colors hover:bg-slate-800/50 hover:text-red-400"
          >
            <LogOut size={18} strokeWidth={1.5} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:ml-60">
        <header className="flex h-14 items-center border-b border-gray-200 bg-white px-4 lg:hidden">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg px-3 py-2 text-slate-700 transition-colors hover:bg-gray-100"
          >
            <Menu size={20} strokeWidth={1.5} />
          </button>
          <span className="ml-3 text-sm font-semibold text-slate-900">SPK Kredit</span>
        </header>
        {children}
      </div>
    </div>
  )
}