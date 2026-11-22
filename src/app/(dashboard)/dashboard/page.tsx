import { redirect } from "next/navigation";
import { Activity, AlertTriangle, BarChart3, ChevronRight, ClipboardList, Database, ShieldCheck, Trophy, Wifi, WifiOff } from "lucide-react";
import TambahNasabahButton from "@/components/TambahNasabahButton";
import { formatRupiah, hitungTopsis } from "@/lib/api";
import { createServerSideClient } from "@/lib/supabase-server";
import type { AlternatifTopsis, HasilTopsis, InfoModel } from "@/types";

interface NasabahRecord {
  id: number;
  kode_nasabah: string | null;
  nama: string | null;
  amt_income_total: number | string | null;
  amt_credit: number | string | null;
  days_employed: number | null;
}

interface AnalisisRecord {
  id: number;
  probabilitas_lancar: number | string | null;
  probabilitas_macet: number | string | null;
  status_kredit: string | null;
  skor_topsis: number | string | null;
  tanggal_analisis: string | null;
  nasabah: NasabahRecord | NasabahRecord[] | null;
}

interface RankingRecord extends HasilTopsis {
  analisis: AnalisisRecord;
  nasabah: NasabahRecord;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseInfoModel(value: unknown): InfoModel | null {
  if (!isRecord(value) || !isRecord(value.statistik)) return null;
  const statistik = value.statistik;
  if (
    typeof value.versi !== "string" ||
    typeof value.mata_uang !== "string" ||
    typeof value.n_fitur !== "number" ||
    typeof statistik.akurasi !== "number" ||
    typeof statistik.recall_macet !== "number" ||
    typeof statistik.roc_auc !== "number" ||
    typeof statistik.n_data !== "number"
  ) return null;
  return value as unknown as InfoModel;
}

async function ambilInfoModel(): Promise<InfoModel | null> {
  const fastApiUrl = process.env.FASTAPI_URL ?? "http://localhost:8000";
  try {
    const response = await fetch(`${fastApiUrl}/info`, {
      next: { revalidate: 3600 },
    });
    if (!response.ok) return null;
    return parseInfoModel(await response.json());
  } catch {
    return null;
  }
}

function angka(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function ambilNasabah(record: AnalisisRecord): NasabahRecord | null {
  return Array.isArray(record.nasabah) ? record.nasabah[0] ?? null : record.nasabah;
}

function persen(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function tanggal(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}

export default async function DashboardPage() {
  const supabase = await createServerSideClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/login");

  const [{ data, error }, info] = await Promise.all([
    supabase
      .from("hasil_analisis")
      .select("id, probabilitas_lancar, probabilitas_macet, status_kredit, skor_topsis, tanggal_analisis, nasabah (id, kode_nasabah, nama, amt_income_total, amt_credit, days_employed)")
      .order("tanggal_analisis", { ascending: false }),
    ambilInfoModel(),
  ]);

  const records = (data ?? []) as unknown as AnalisisRecord[];
  const layak = records.filter((record) => record.status_kredit === "LAYAK");
  const berisiko = records.filter((record) => record.status_kredit === "BERISIKO");
  const nasabahLayak = layak.flatMap((analisis) => {
    const nasabah = ambilNasabah(analisis);
    return nasabah ? [{ analisis, nasabah }] : [];
  });

  const alternatif: AlternatifTopsis[] = nasabahLayak.map(({ analisis, nasabah }) => {
    const pendapatan = angka(nasabah.amt_income_total);
    return {
      id: String(analisis.id),
      probabilitas_lancar: angka(analisis.probabilitas_lancar),
      amt_income_total: pendapatan,
      rasio_kredit: pendapatan > 0 ? angka(nasabah.amt_credit) / pendapatan : 0,
      lama_bekerja: Math.abs(angka(nasabah.days_employed)) / 365,
      gagal_bayar: 0,
    };
  });
  const ranking: RankingRecord[] = alternatif.length >= 2
    ? hitungTopsis(alternatif).flatMap((hasil) => {
      const matching = nasabahLayak.find(({ analisis }) => String(analisis.id) === hasil.id);
      return matching ? [{ ...hasil, ...matching }] : [];
    })
    : [];

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 bg-white px-4 py-5 sm:px-8">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
          <p className="mt-0.5 text-sm text-gray-400">Selamat datang kembali</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {info ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs text-green-600">
              <Wifi size={18} strokeWidth={1.5} />
              Model aktif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-100 px-3 py-1 text-xs text-gray-400">
              <WifiOff size={18} strokeWidth={1.5} />
              Model offline
            </span>
          )}
          <span className="text-gray-500">
            {new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
        <section aria-label="Statistik nasabah" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-xl bg-blue-50 p-2.5"><Database size={20} className="text-blue-600" strokeWidth={1.5} /></div>
            </div>
            <p className="mb-1 text-3xl font-bold text-gray-900">{records.length.toLocaleString("id-ID")}</p>
            <p className="text-sm text-gray-500">Total Nasabah</p>
            <p className="mt-1 text-xs text-gray-400">Semua data tersimpan</p>
          </article>
          <article className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-xl bg-green-50 p-2.5"><ShieldCheck size={20} className="text-green-600" strokeWidth={1.5} /></div>
            </div>
            <p className="mb-1 text-3xl font-bold text-gray-900">{layak.length.toLocaleString("id-ID")}</p>
            <p className="text-sm text-gray-500">Nasabah Layak</p>
            <p className="mt-1 text-xs text-gray-400">{records.length ? ((layak.length / records.length) * 100).toFixed(1) : "0.0"}% dari total</p>
          </article>
          <article className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-xl bg-red-50 p-2.5"><AlertTriangle size={20} className="text-red-500" strokeWidth={1.5} /></div>
            </div>
            <p className="mb-1 text-3xl font-bold text-gray-900">{berisiko.length.toLocaleString("id-ID")}</p>
            <p className="text-sm text-gray-500">Nasabah Berisiko</p>
            <p className="mt-1 text-xs text-gray-400">{records.length ? ((berisiko.length / records.length) * 100).toFixed(1) : "0.0"}% dari total</p>
          </article>
          <article className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between">
              <div className="rounded-xl bg-purple-50 p-2.5"><Activity size={20} className="text-purple-600" strokeWidth={1.5} /></div>
            </div>
            <p className="mb-1 text-3xl font-bold text-gray-900">{info ? persen(info.statistik.akurasi) : "—"}</p>
            <p className="text-sm text-gray-500">Akurasi SVM</p>
            <p className="mt-1 text-xs text-gray-400">{info ? `ROC-AUC: ${info.statistik.roc_auc.toFixed(4)}` : "Model offline"}</p>
          </article>
        </section>

        <section aria-labelledby="model-title" className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-2">
            <BarChart3 size={18} className="text-gray-400" strokeWidth={1.5} />
            <h2 id="model-title" className="text-sm font-semibold text-gray-700">Performa Model SVM</h2>
            {info && <span className="ml-auto rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-400">v{info.versi}</span>}
          </div>
          {info ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-gray-500">Akurasi</span><span className="font-mono font-medium text-gray-800">{(info.statistik.akurasi * 100).toFixed(2)}%</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${info.statistik.akurasi * 100}%` }} /></div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-gray-500">Recall Macet</span><span className="font-mono font-medium text-gray-800">{(info.statistik.recall_macet * 100).toFixed(2)}%</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${info.statistik.recall_macet * 100}%` }} /></div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-gray-500">ROC-AUC</span><span className="font-mono font-medium text-gray-800">{info.statistik.roc_auc.toFixed(4)}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-purple-500 transition-all" style={{ width: `${info.statistik.roc_auc * 100}%` }} /></div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-gray-500">Fitur</span><span className="font-mono font-medium text-gray-800">{info.n_fitur.toLocaleString("id-ID")}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full w-full rounded-full bg-gray-400 transition-all" /></div>
              </div>
            </div>
          ) : (
            <div role="status" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
              <WifiOff size={18} strokeWidth={1.5} />
              <span>FastAPI offline — jalankan server model untuk melihat statistik</span>
            </div>
          )}
        </section>

        <section aria-labelledby="ranking-title" className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b px-6 py-4">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-gray-400" strokeWidth={1.5} />
              <div>
                <h2 id="ranking-title" className="text-sm font-semibold text-gray-700">Perankingan Prioritas Kredit</h2>
                <p className="text-xs text-gray-400">Metode TOPSIS · 5 kriteria</p>
              </div>
            </div>
            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs text-blue-600">{layak.length} nasabah layak</span>
          </div>

          {error ? (
            <div role="alert" className="mx-6 mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Data analisis gagal dimuat: {error.message}</div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100">
                <ClipboardList size={20} className="text-gray-400" strokeWidth={1.5} />
              </div>
              <p className="mb-1 text-sm font-medium text-gray-600">Belum ada data analisis</p>
              <p className="mb-5 text-xs text-gray-400">Mulai dengan menambahkan nasabah baru</p>
              <a href="/analisis" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700">
                Analisis Nasabah
                <ChevronRight size={18} strokeWidth={1.5} />
              </a>
            </div>
          ) : layak.length < 2 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-medium text-gray-700">Butuh minimal 2 nasabah berstatus Layak untuk ranking TOPSIS</p>
              <p className="mt-1 text-sm text-gray-400">Saat ini: {layak.length} nasabah Layak</p>
            </div>
          ) : ranking.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-gray-500">Tidak ada data nasabah lengkap yang dapat diranking.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">No</th>
                    <th className="px-4 py-3 font-semibold">ID Nasabah</th>
                    <th className="px-4 py-3 font-semibold">Nama</th>
                    <th className="px-4 py-3 text-right font-semibold">P.Lancar</th>
                    <th className="px-4 py-3 text-right font-semibold">P.Macet</th>
                    <th className="px-4 py-3 text-right font-semibold">Pendapatan</th>
                    <th className="px-4 py-3 text-right font-semibold">Jumlah Kredit</th>
                    <th className="px-4 py-3 font-semibold">Skor TOPSIS</th>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {ranking.map(({ analisis, nasabah, peringkat, skor_ci }) => {
                    const rankClass = peringkat === 1
                      ? "bg-amber-100 text-amber-700"
                      : peringkat === 2
                        ? "bg-gray-200 text-gray-600"
                        : "bg-orange-100 text-orange-700"
                    return (
                      <tr key={analisis.id} className={`transition-colors ${peringkat === 1 ? "bg-amber-50/40" : "hover:bg-gray-50/80"}`}>
                        <td className="whitespace-nowrap px-4 py-3">
                          {peringkat <= 3 ? (
                            <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${rankClass}`}>{peringkat}</span>
                          ) : (
                            <span className="px-2 text-sm text-gray-400">{peringkat}</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-600">{nasabah.kode_nasabah ?? nasabah.id}</td>
                        <td className="px-4 py-3 font-medium text-gray-900">{nasabah.nama ?? "-"}</td>
                        <td className="px-4 py-3 text-right"><span className="inline-block rounded bg-green-50 px-2 py-0.5 font-mono text-xs text-green-700">{(angka(analisis.probabilitas_lancar) * 100).toFixed(1)}%</span></td>
                        <td className="px-4 py-3 text-right"><span className="inline-block rounded bg-red-50 px-2 py-0.5 font-mono text-xs text-red-600">{(angka(analisis.probabilitas_macet) * 100).toFixed(1)}%</span></td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(angka(nasabah.amt_income_total))}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-gray-700">{formatRupiah(angka(nasabah.amt_credit))}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${skor_ci * 100}%` }} /></div>
                            <span className="font-mono text-xs text-blue-600">{skor_ci.toFixed(4)}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-500">{tanggal(analisis.tanggal_analisis)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t bg-gray-50 px-6 py-3 text-xs text-gray-400">
            <span>C1 Skor Eksternal · w=0.25</span>
            <span>C2 Pendapatan · w=0.20</span>
            <span>C3 Rasio Kredit · w=0.20 (Cost)</span>
            <span>C4 Lama Kerja · w=0.20</span>
            <span>C5 Gagal Bayar · w=0.15 (Cost)</span>
          </footer>
        </section>

        <section id="analisis-baru" aria-label="Analisis nasabah" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Analisis nasabah baru</h2>
            <p className="mt-1 text-sm text-gray-500">Mulai klasifikasi kelayakan kredit menggunakan SVM.</p>
          </div>
          <TambahNasabahButton />
        </section>
      </div>
    </main>
  );
}