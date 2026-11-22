# ARCHITECTURE — Arsitektur Sistem SPK Prioritas Kredit

---

## Gambaran Umum

```
Browser (Admin)
      │
      │  HTTPS
      ▼
┌─────────────────────┐
│   Next.js App       │  Port 3000
│   (Presentation)    │
│                     │
│  Pages & Components │
│  API Routes (proxy) │
│  TOPSIS (JS)        │
└────────┬────────────┘
         │
         │  HTTP REST (JSON)
         │  hanya dari server-side (API routes)
         ▼
┌─────────────────────┐
│   FastAPI           │  Port 8000
│   (Application)     │
│                     │
│  /predict           │
│  /predict/batch     │──── load ────▶ svm_model.pkl
│  /info              │
└────────┬────────────┘
         │
         │  SQL (Prisma)
         ▼
┌─────────────────────┐
│   PostgreSQL        │  Port 5432
│   (Data)            │
│                     │
│  users              │
│  nasabah            │
│  hasil_analisis     │
└─────────────────────┘
```

---

## Tech Stack

| Layer        | Teknologi              | Versi   | Keterangan                          |
|-------------|------------------------|---------|-------------------------------------|
| Frontend     | Next.js                | 15      | App Router, TypeScript              |
| Styling      | Tailwind CSS           | 3       |                                     |
| ORM          | Prisma                 | 5       | Type-safe database client           |
| Database     | PostgreSQL             | 16      |                                     |
| Auth         | JWT + bcrypt           | —       | httpOnly cookie                     |
| API Server   | FastAPI                | 0.115   | Python REST API                     |
| ML Model     | scikit-learn SVM       | 1.5     | Kernel RBF, disimpan sebagai .pkl   |
| TOPSIS       | Vanilla TypeScript     | —       | Dihitung di browser, tanpa library  |

---

## Alur Data

### 1. Admin Login
```
Admin input email + password
      │
      ▼
Next.js API Route /api/auth
      │ verifikasi hash bcrypt
      ▼
PostgreSQL tabel users
      │ jika cocok
      ▼
JWT token disimpan di httpOnly cookie
      │
      ▼
Redirect ke /dashboard
```

### 2. Input & Analisis Nasabah
```
Admin isi form data nasabah
      │
      ▼
Validasi di client (Zod/TypeScript)
      │
      ▼
Next.js API Route /api/predict
      │ kirim sebagai JSON
      ▼
FastAPI POST /predict
      │ load svm_model.pkl
      │ imputasi + scaling
      │ predict_proba(X)
      ▼
Return { prob_lancar, prob_macet, status }
      │
      ▼
Simpan hasil ke PostgreSQL (tabel hasil_analisis)
      │
      ▼
Tampilkan hasil ke Admin
```

### 3. Kalkulasi & Tampil Ranking TOPSIS
```
Ambil semua nasabah LAYAK dari database
      │
      ▼
Susun matriks keputusan (5 kriteria)
      │ di browser — lib/topsis.ts
      ▼
Normalisasi vektor → Bobot → A+ / A- → D+ / D-
      │
      ▼
Hitung Closeness Coefficient (Ci)
      │
      ▼
Urutkan dari Ci tertinggi ke terendah
      │
      ▼
Tampilkan tabel ranking di /prioritas
```

---

## Database Schema

### Tabel `users`
```sql
id           SERIAL PRIMARY KEY
nama         VARCHAR(100)
email        VARCHAR(100) UNIQUE NOT NULL
password     TEXT NOT NULL          -- bcrypt hash
role         VARCHAR(20) DEFAULT 'admin'
created_at   TIMESTAMP DEFAULT NOW()
```

### Tabel `nasabah`
```sql
id                  SERIAL PRIMARY KEY
kode_nasabah        VARCHAR(20) UNIQUE   -- NSB-00001
nama                VARCHAR(100)
amt_income_total    DECIMAL(15,2)        -- Rupiah (IDR)
amt_credit          DECIMAL(15,2)        -- Rupiah (IDR)
amt_annuity         DECIMAL(15,2)        -- Rupiah (IDR)
amt_goods_price     DECIMAL(15,2)        -- Rupiah (IDR)
days_birth          INTEGER              -- negatif
days_employed       INTEGER              -- negatif
ext_source_2        DECIMAL(5,4)         -- 0.0000–1.0000
ext_source_3        DECIMAL(5,4)         -- 0.0000–1.0000
cnt_children        INTEGER DEFAULT 0
created_by          INTEGER REFERENCES users(id)
created_at          TIMESTAMP DEFAULT NOW()
```

### Tabel `hasil_analisis`
```sql
id                   SERIAL PRIMARY KEY
nasabah_id           INTEGER REFERENCES nasabah(id) ON DELETE CASCADE
prediksi_svm         INTEGER        -- 0=Lancar, 1=Macet
probabilitas_lancar  DECIMAL(6,4)
probabilitas_macet   DECIMAL(6,4)
status_kredit        VARCHAR(10)    -- LAYAK | BERISIKO
skor_topsis          DECIMAL(8,6)   -- nilai Ci dari TOPSIS
peringkat            INTEGER
analyst_id           INTEGER REFERENCES users(id)
tanggal_analisis     TIMESTAMP DEFAULT NOW()
```

---

## API Endpoints

### Next.js API Routes (dipanggil dari browser)
```
POST /api/auth/login        → autentikasi admin
POST /api/auth/logout       → hapus cookie
GET  /api/auth/me           → cek sesi aktif
POST /api/predict           → proxy ke FastAPI /predict
POST /api/predict-batch     → proxy ke FastAPI /predict/batch
GET  /api/nasabah           → ambil daftar nasabah dari DB
POST /api/nasabah           → simpan nasabah baru ke DB
GET  /api/nasabah/[id]      → detail satu nasabah
DELETE /api/nasabah/[id]    → hapus nasabah
GET  /api/hasil             → ambil semua hasil analisis
```

### FastAPI Endpoints (dipanggil dari Next.js API routes saja)
```
GET  /          → health check
GET  /info      → info model (versi, akurasi, jumlah fitur)
POST /predict   → prediksi 1 nasabah → return probabilitas
POST /predict/batch → prediksi banyak nasabah → return array probabilitas
```

---

## Struktur File Proyek

```
📁 root/
├── 📁 nextjs-app/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/login/page.tsx
│   │   │   ├── (dashboard)/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── dashboard/page.tsx
│   │   │   │   ├── nasabah/page.tsx
│   │   │   │   ├── nasabah/tambah/page.tsx
│   │   │   │   ├── nasabah/[id]/page.tsx
│   │   │   │   ├── analisis/page.tsx
│   │   │   │   ├── prioritas/page.tsx
│   │   │   │   └── laporan/page.tsx
│   │   │   └── api/
│   │   │       ├── auth/route.ts
│   │   │       ├── predict/route.ts
│   │   │       └── predict-batch/route.ts
│   │   ├── components/
│   │   ├── lib/
│   │   │   ├── api.ts          ← fetch helper
│   │   │   ├── topsis.ts       ← kalkulasi TOPSIS
│   │   │   ├── auth.ts         ← JWT helper
│   │   │   └── utils.ts        ← format Rupiah, konversi hari
│   │   ├── types/index.ts
│   │   └── hooks/useAuth.ts
│   ├── prisma/schema.prisma
│   ├── .env.local
│   └── package.json
│
└── 📁 fastapi-backend/
    ├── main.py
    ├── svm_model.pkl
    └── requirements.txt
```

---

## Environment Variables

```bash
# nextjs-app/.env.local
FASTAPI_URL=http://localhost:8000
DATABASE_URL=postgresql://user:pass@localhost:5432/spk_kredit
JWT_SECRET=random_string_panjang_minimal_32_karakter
JWT_EXPIRES_IN=7d
```

---

## Keputusan Arsitektur

| Keputusan                         | Alasan                                                      |
|-----------------------------------|-------------------------------------------------------------|
| TOPSIS di JavaScript (browser)    | Operasi matematika murni, lebih cepat, tidak bebani server  |
| FastAPI terpisah dari Next.js     | Model Python tidak bisa jalan di Node.js environment        |
| Next.js sebagai proxy ke FastAPI  | URL FastAPI tidak terekspos ke browser, lebih aman          |
| JWT di httpOnly cookie            | Lebih aman dari localStorage (tidak bisa diakses JavaScript)|
| Prisma sebagai ORM                | Type-safe, auto-generate types dari schema                  |
| Nilai IDR langsung di model       | Model dilatih dengan skala IDR — tidak perlu konversi di API|
