# PRD — Sistem Pendukung Keputusan Prioritas Pemberian Kredit

## Overview

Sistem berbasis web untuk membantu analis kredit menentukan urutan prioritas
pemberian kredit kepada debitur menggunakan integrasi metode
**Support Vector Machine (SVM)** dan **TOPSIS**.

| Info       | Detail                             |
|------------|------------------------------------|
| Nama       | SPK Prioritas Kredit               |
| Versi      | 1.0.0                              |
| Stack      | Next.js 15 + FastAPI + PostgreSQL  |
| Konteks    | Skripsi — Universitas Pakuan 2026  |

---

## Tujuan

1. Mengklasifikasikan debitur sebagai **Layak** atau **Berisiko** menggunakan SVM
2. Meranking debitur layak berdasarkan skor TOPSIS dari 5 kriteria keuangan
3. Membantu analis mengalokasikan kredit secara efisien dan objektif

---

## Pengguna

Sistem hanya memiliki satu peran: **Admin (Analis Kredit)**

Tidak ada fitur registrasi — akun dibuat langsung di database oleh developer.

---

## Fitur

### F-01 · Autentikasi
- Login menggunakan email dan password
- Sesi menggunakan JWT token yang disimpan di httpOnly cookie
- Semua route protected — redirect ke `/login` jika belum login
- Logout menghapus cookie sesi

### F-02 · Dashboard
- Total nasabah tersimpan
- Jumlah nasabah Layak dan Berisiko
- Statistik performa model (akurasi, recall, ROC-AUC)
- Tabel 5 nasabah dengan skor TOPSIS tertinggi

### F-03 · Manajemen Nasabah
- Tambah nasabah baru via form input
- Lihat daftar semua nasabah (tabel dengan pencarian & filter)
- Lihat detail satu nasabah + riwayat hasil analisis
- Hapus data nasabah

### F-04 · Analisis SVM
- Kirim data nasabah ke FastAPI endpoint `/predict`
- Tampilkan status Layak/Berisiko + probabilitas Lancar dan Macet
- Simpan hasil ke database
- Tampilkan teks rekomendasi

### F-05 · Perankingan TOPSIS
- Hitung skor TOPSIS di browser (JavaScript) — tidak perlu ke server
- Tampilkan tabel ranking debitur Layak dari skor tertinggi ke terendah
- 5 kriteria:

| Kode | Kriteria                    | Jenis   | Bobot |
|------|----------------------------|---------|-------|
| C1   | Skor Kredit Eksternal       | Benefit | 0,25  |
| C2   | Total Pendapatan (IDR)      | Benefit | 0,20  |
| C3   | Rasio Kredit / Pendapatan   | Cost    | 0,20  |
| C4   | Lama Bekerja (tahun)        | Benefit | 0,20  |
| C5   | Jumlah Gagal Bayar Sosial   | Cost    | 0,15  |

### F-06 · Laporan
- Ekspor tabel ranking ke CSV atau PDF

---

## Rute Halaman

| Halaman         | Rute               | Fitur terkait |
|----------------|--------------------|--------------|
| Login           | `/login`           | F-01         |
| Dashboard       | `/dashboard`       | F-02         |
| Daftar Nasabah  | `/nasabah`         | F-03         |
| Tambah Nasabah  | `/nasabah/tambah`  | F-03         |
| Detail Nasabah  | `/nasabah/[id]`    | F-03, F-04   |
| Analisis        | `/analisis`        | F-04         |
| Ranking TOPSIS  | `/prioritas`       | F-05         |
| Laporan         | `/laporan`         | F-06         |

---

## Form Input Nasabah

| Field              | Tipe   | Keterangan                               |
|--------------------|--------|------------------------------------------|
| Nama Nasabah       | string | Nama lengkap                             |
| Pendapatan         | number | AMT_INCOME_TOTAL — Rupiah                |
| Jumlah Kredit      | number | AMT_CREDIT — Rupiah                      |
| Angsuran/bulan     | number | AMT_ANNUITY — Rupiah                     |
| Harga Barang       | number | AMT_GOODS_PRICE — Rupiah                 |
| Tanggal Lahir      | date   | Dikonversi ke DAYS_BIRTH (hari negatif)  |
| Lama Bekerja       | number | Tahun — dikonversi ke DAYS_EMPLOYED      |
| Jumlah Anak        | number | CNT_CHILDREN                             |
| Skor Eksternal 2   | number | EXT_SOURCE_2 (0.0–1.0), opsional         |
| Skor Eksternal 3   | number | EXT_SOURCE_3 (0.0–1.0), opsional         |

---

## Non-Functional Requirements

| Kategori  | Requirement                                       |
|-----------|---------------------------------------------------|
| Performa  | Prediksi SVM < 3 detik untuk 1 nasabah            |
| Performa  | Kalkulasi TOPSIS < 500ms untuk 500 nasabah        |
| Keamanan  | Semua route dilindungi JWT middleware             |
| Keamanan  | Password di-hash menggunakan bcrypt               |
| Browser   | Chrome, Firefox, Edge versi terbaru               |
| UI        | Responsive — desktop dan tablet                   |

---

## Out of Scope (v1.0)

- Registrasi pengguna baru
- Notifikasi email
- Integrasi sistem perbankan eksternal
- Mobile app
- Role management (multi-peran)
