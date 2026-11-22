/**
 * src/app/api/predict/route.ts
 *
 * Proxy endpoint: Next.js → FastAPI /predict
 * Dipakai oleh FormKredit.tsx saat input manual maupun upload CSV.
 *
 * Alasan pakai proxy (bukan panggil FastAPI langsung dari browser):
 * - FASTAPI_URL hanya diekspos di server (tidak ada NEXT_PUBLIC_)
 * - Menghindari CORS error di browser
 * - Bisa tambah auth/logging di sini jika perlu
 */

import { NextRequest, NextResponse } from "next/server"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

export async function POST(request: NextRequest) {
  // 1. Pastikan env var terkonfigurasi
  if (!process.env.FASTAPI_URL) {
    console.warn(
      "[api/predict] FASTAPI_URL tidak di-set di .env.local — " +
        "menggunakan fallback http://localhost:8000"
    )
  }

  // 2. Baca body dari request Next.js
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Request body bukan JSON yang valid." },
      { status: 400 }
    )
  }

  // 3. Forward ke FastAPI
  try {
    const res = await fetch(`${FASTAPI_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    const data = await res.json()

    if (!res.ok) {
      // Teruskan detail error FastAPI (termasuk 422 Unprocessable Entity)
      console.error(`[api/predict] FastAPI error ${res.status}:`, data)
      return NextResponse.json(data, { status: res.status })
    }

    return NextResponse.json(data)
  } catch (err) {
    // FastAPI tidak bisa dijangkau (server mati / URL salah)
    const pesan =
      err instanceof Error ? err.message : "Tidak diketahui"

    console.error("[api/predict] Tidak bisa terhubung ke FastAPI:", pesan)

    return NextResponse.json(
      {
        error: "Tidak bisa terhubung ke server model SVM.",
        detail:
          `Pastikan FastAPI berjalan di ${FASTAPI_URL}. ` +
          `Jalankan: uvicorn main:app --reload --port 8000`,
        cause: pesan,
      },
      { status: 503 }
    )
  }
}