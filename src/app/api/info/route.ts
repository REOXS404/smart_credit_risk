/**
 * src/app/api/info/route.ts
 *
 * Proxy endpoint: Next.js → FastAPI /info
 * Dipakai untuk:
 * - Mengecek apakah FastAPI hidup
 * - Menampilkan info model (versi, akurasi, jumlah fitur) di dashboard
 *
 * GET /api/info → { versi, n_fitur, statistik, threshold_berisiko, ... }
 */

import { NextResponse } from "next/server"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

export async function GET() {
  try {
    const res = await fetch(`${FASTAPI_URL}/info`, {
      // Cache selama 1 jam — info model jarang berubah
      next: { revalidate: 3600 },
    })

    if (!res.ok) {
      return NextResponse.json(
        { error: `FastAPI merespons dengan status ${res.status}` },
        { status: res.status }
      )
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    const pesan = err instanceof Error ? err.message : "Tidak diketahui"

    return NextResponse.json(
      {
        error: "FastAPI tidak bisa dijangkau.",
        detail:
          `Pastikan server berjalan di ${FASTAPI_URL}. ` +
          "Jalankan: uvicorn main:app --reload --port 8000",
        cause: pesan,
        fastapi_url: FASTAPI_URL,
      },
      { status: 503 }
    )
  }
}