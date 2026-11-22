# RULES — Konvensi & Aturan Pengembangan

Aturan ini berlaku untuk seluruh codebase proyek SPK Prioritas Kredit.
Konsisten dengan aturan ini memudahkan debugging dan kolaborasi.

---

## Stack

| Layer    | Teknologi                      |
|----------|-------------------------------|
| Frontend | Next.js 15 (App Router)        |
| Styling  | Tailwind CSS                   |
| Backend  | FastAPI (Python)               |
| Database | PostgreSQL + Prisma ORM        |
| Auth     | JWT (httpOnly cookie)          |
| ML Model | SVM scikit-learn (.pkl)        |

---

## Struktur Folder Next.js

```
src/
├── app/
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx          ← layout dengan sidebar + auth guard
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── nasabah/
│   │   │   ├── page.tsx
│   │   │   ├── tambah/
│   │   │   │   └── page.tsx
│   │   │   └── [id]/
│   │   │       └── page.tsx
│   │   ├── analisis/
│   │   │   └── page.tsx
│   │   ├── prioritas/
│   │   │   └── page.tsx
│   │   └── laporan/
│   │       └── page.tsx
│   └── api/
│       ├── auth/
│       │   └── route.ts
│       ├── predict/
│       │   └── route.ts        ← proxy ke FastAPI /predict
│       └── predict-batch/
│           └── route.ts        ← proxy ke FastAPI /predict/batch
├── components/
│   ├── ui/                     ← komponen reusable (Button, Input, Table)
│   ├── forms/                  ← form-form spesifik
│   └── layouts/                ← Sidebar, Navbar, dll
├── lib/
│   ├── api.ts                  ← fetch helper ke API routes
│   ├── topsis.ts               ← kalkulasi TOPSIS (pure JavaScript)
│   ├── auth.ts                 ← helper JWT
│   └── utils.ts                ← helper umum (format Rupiah, hari ke tahun, dll)
├── types/
│   └── index.ts                ← semua TypeScript type & interface
└── hooks/
    └── useAuth.ts              ← custom hook untuk cek sesi
```

---

## Penamaan

### File & Folder
```
page.tsx          ← huruf kecil semua, pakai kebab-case
FormKredit.tsx    ← komponen pakai PascalCase
api.ts            ← utility pakai camelCase
topsis.ts         ← utility pakai camelCase
```

### Variabel & Fungsi
```ts
// Variabel — camelCase
const probLancar = 0.87
const idNasabah = "NSB-001"

// Fungsi — camelCase, awalan kata kerja
function hitungTopsis() {}
function formatRupiah() {}
function ambilNasabah() {}

// Tipe & Interface — PascalCase
interface InputNasabah {}
type HasilPrediksi = {}

// Konstanta — SCREAMING_SNAKE_CASE
const FASTAPI_URL = process.env.FASTAPI_URL
const BOBOT_TOPSIS = [0.25, 0.20, 0.20, 0.20, 0.15]
```

### Komponen React
```tsx
// Satu komponen per file
// Nama file = nama komponen
// Export default

// FormNasabah.tsx
export default function FormNasabah() {
  return <form>...</form>
}
```

---

## TypeScript

- **Selalu** pakai TypeScript — tidak boleh ada file `.js` di `src/`
- **Tidak boleh** pakai `any` kecuali terpaksa, harus diberi komentar alasannya
- Semua type & interface didefinisikan di `src/types/index.ts`
- API response selalu diberi type yang jelas

```ts
// ✅ Benar
interface HasilPrediksi {
  id_nasabah:           string | null
  prediksi_svm:         number
  probabilitas_lancar:  number
  probabilitas_macet:   number
  status_kredit:        "LAYAK" | "BERISIKO"
  rekomendasi:          string
}

// ❌ Hindari
const hasil: any = await res.json()
```

---

## Fetch & API

- Semua panggilan ke FastAPI melalui Next.js API Routes — tidak pernah dari komponen langsung
- URL FastAPI disimpan di `.env.local` sebagai `FASTAPI_URL`
- Semua fetch dibungkus try/catch

```ts
// lib/api.ts
export async function prediksiNasabah(data: InputNasabah): Promise<HasilPrediksi> {
  const res = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.detail || "Prediksi gagal")
  }
  return res.json()
}
```

---

## Konversi Data

Konversi dilakukan di `lib/utils.ts` — tidak boleh di dalam komponen langsung.

```ts
// Tanggal lahir → DAYS_BIRTH
export function tanggalKeDAYSBIRTH(tanggal: Date): number {
  const ms = new Date().getTime() - tanggal.getTime()
  return -Math.floor(ms / (1000 * 60 * 60 * 24))
}

// Lama kerja (tahun) → DAYS_EMPLOYED
export function tahunKeDAYSEMPLOYED(tahun: number): number {
  return -Math.round(tahun * 365)
}

// Format angka ke Rupiah
export function formatRupiah(angka: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(angka)
}
```

---

## TOPSIS

Kalkulasi TOPSIS ada **hanya** di `lib/topsis.ts`.
Tidak boleh ada logika TOPSIS di dalam komponen atau page.

```ts
// lib/topsis.ts
export function hitungTopsis(input: InputTopsis[]): HasilTopsis[]
```

---

## Environment Variables

```bash
# .env.local — JANGAN di-commit ke git

# URL FastAPI
FASTAPI_URL=http://localhost:8000

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/spk_kredit

# JWT
JWT_SECRET=ganti_dengan_string_random_panjang
JWT_EXPIRES_IN=7d
```

---

## Git

### Branch
```
main          ← production, tidak boleh push langsung
dev           ← development utama
feat/nama     ← fitur baru
fix/nama      ← bug fix
```

### Commit message
```
feat: tambah halaman prioritas TOPSIS
fix: perbaiki konversi DAYS_BIRTH di form
refactor: pindahkan logika TOPSIS ke lib/topsis.ts
style: update warna badge status kredit
docs: update README setup FastAPI
```

---

## Yang TIDAK Boleh

```
❌ Hardcode URL FastAPI di komponen
❌ Panggil FastAPI langsung dari browser (harus lewat API route)
❌ Simpan JWT di localStorage (harus httpOnly cookie)
❌ Logika TOPSIS di dalam komponen
❌ Konversi data (hari, Rupiah) di dalam komponen
❌ Commit file .env ke git
❌ Pakai tipe `any` tanpa komentar
❌ Push langsung ke branch main
```
