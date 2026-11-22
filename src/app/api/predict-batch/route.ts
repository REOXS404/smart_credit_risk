import { NextRequest, NextResponse } from "next/server"

const FASTAPI_URL = process.env.FASTAPI_URL || "http://localhost:8000"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Forward ke FastAPI /predict
    const res = await fetch(`${FASTAPI_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })

    // Ambil response body (bisa berhasil atau error)
    const data = await res.json()

    if (!res.ok) {
      // Teruskan error dari FastAPI (termasuk 422 dengan detail validasi)
      return NextResponse.json(data, { status: res.status })
    }

    return NextResponse.json(data)

  } catch (error) {
    console.error("[/api/predict] Error:", error)

    // Cek apakah FastAPI tidak bisa dihubungi
    if (error instanceof TypeError && error.message.includes("fetch")) {
      return NextResponse.json(
        { detail: "FastAPI tidak dapat dihubungi. Pastikan server Python sudah berjalan di port 8000." },
        { status: 503 }
      )
    }

    return NextResponse.json(
      { detail: `Internal server error: ${error instanceof Error ? error.message : String(error)}` },
      { status: 500 }
    )
  }
}