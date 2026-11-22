"use client"

import { useState } from "react"
import { AlertTriangle, BarChart3, BrainCircuit, Eye, EyeOff, LockKeyhole, Mail, Zap } from "lucide-react"
import { createClient } from "@/lib/supabase"

export default function LoginPage() {
  const [email,    setEmail]    = useState("")
  const [password, setPassword] = useState("")
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  async function handleLogin() {
    if (!email || !password) {
      setError("Email dan password wajib diisi.")
      return
    }

    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) {
      if (
        error.message.includes("Invalid login credentials") ||
        error.message.includes("invalid_credentials")
      ) {
        setError("Email atau password salah. Periksa kembali.")
      } else if (error.message.includes("Email not confirmed")) {
        setError("Email belum dikonfirmasi. Hubungi administrator.")
      } else if (error.message.includes("too many requests")) {
        setError("Terlalu banyak percobaan. Tunggu beberapa menit.")
      } else {
        setError("Login gagal: " + error.message)
      }
      setLoading(false)
    } else {
      window.location.href = "/dashboard"
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-900">

      {/* ── Kiri — Branding ───────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-3/5 flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 px-16 text-white">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600">
          <BrainCircuit size={20} className="text-white" strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl font-bold text-center mb-3">
          SPK Prioritas Kredit
        </h1>
        <p className="text-blue-300 text-center text-sm leading-relaxed max-w-md mb-12">
          Sistem Pendukung Keputusan Penentuan Prioritas Pemberian Kredit
        </p>
        <div className="space-y-4 w-full max-w-sm">
          {[
            { icon: BrainCircuit, text: "Klasifikasi SVM dengan akurasi tinggi" },
            { icon: BarChart3, text: "Perankingan TOPSIS multi-kriteria" },
            { icon: Zap, text: "Analisis kredit cepat dan objektif" },
          ].map((item) => (
            <div key={item.text} className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-3">
              <item.icon size={18} className="text-blue-300" strokeWidth={1.5} />
              <span className="text-sm text-blue-100">{item.text}</span>
            </div>
          ))}
        </div>
        <p className="mt-16 text-xs text-slate-500">
          Universitas Pakuan · 2026
        </p>
      </div>

      {/* ── Kanan — Form ──────────────────────────────────────── */}
      <div className="w-full lg:w-2/5 flex items-center justify-center bg-white px-8">
        <div className="w-full max-w-sm space-y-6">

          {/* Header */}
          <div className="lg:hidden text-center mb-2">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600">
              <BrainCircuit size={20} className="text-white" strokeWidth={1.5} />
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Selamat Datang
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Masuk untuk mengakses dashboard
            </p>
          </div>

          {/* Alert error */}
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-300 rounded-lg p-3 text-sm text-red-700">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Input Email */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" strokeWidth={1.5} />
                <input
                  type="email"
                  placeholder="admin@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full border border-gray-300 rounded-lg pl-9 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
                />
              </div>
            </div>

            {/* Input Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <LockKeyhole size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" strokeWidth={1.5} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full border border-gray-300 rounded-lg pl-9 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                >
                  {showPassword ? <EyeOff size={18} strokeWidth={1.5} /> : <Eye size={18} strokeWidth={1.5} />}
                </button>
              </div>
            </div>
          </div>

          {/* Tombol Login */}
          <button
            type="button"
            onClick={handleLogin}
            disabled={loading || !email || !password}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-blue-300 disabled:to-blue-300 text-white font-semibold py-3 rounded-lg transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10"
                    stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Memuat...
              </>
            ) : (
              "Masuk ke Dashboard"
            )}
          </button>

          <p className="text-xs text-center text-gray-400">
            Sistem khusus admin · Tidak ada registrasi
          </p>

        </div>
      </div>

    </div>
  )
}