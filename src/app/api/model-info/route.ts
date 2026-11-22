import { NextResponse } from "next/server";

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000";

export const revalidate = 3600;

export async function GET() {
  try {
    const response = await fetch(`${FASTAPI_URL}/info`, { next: { revalidate: 3600 } });
    const payload: unknown = await response.json();
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      { error: "FastAPI tidak tersedia. Informasi model belum dapat dimuat." },
      { status: 503 },
    );
  }
}