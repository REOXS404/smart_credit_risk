"use client";

import { useEffect, useState } from "react";
import { ambilInfoModel, hitungTopsis } from "@/lib/api";
import ModalAnalisis from "@/components/ModalAnalisis";
import type { HasilTopsis, InfoModel } from "@/types";

interface DashboardClientProps { email: string; }

export default function DashboardClient({ email }: DashboardClientProps) {
  const [info, setInfo] = useState<InfoModel | null>(null);
  const [modelError, setModelError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [ranking] = useState<HasilTopsis[]>(() => hitungTopsis([]));

  useEffect(() => {
    ambilInfoModel().then(setInfo).catch((error: unknown) => setModelError(error instanceof Error ? error.message : "Info model gagal dimuat."));
  }, []);

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-emerald-950/10 pb-8">
          <div><p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">Ruang kerja analis</p><h1 className="mt-2 text-4xl font-bold tracking-tight">Dashboard SPK Prioritas Kredit</h1><p className="mt-2 text-sm text-emerald-950/60">{email}</p></div>
          <button onClick={() => setModalOpen(true)} className="rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white hover:bg-emerald-700">Analisis baru</button>
        </header>
        <section className="grid gap-4 py-8 sm:grid-cols-3">
          {["Total nasabah", "Layak", "Berisiko"].map((label) => <div key={label} className="rounded-2xl border border-emerald-950/10 bg-white p-5"><p className="text-sm text-emerald-950/60">{label}</p><p className="mt-3 text-3xl font-bold">0</p></div>)}
        </section>
        <section className="mb-8 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-2xl bg-[#dbece2] p-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Model SVM</p>{modelError ? <p className="mt-5 text-sm text-red-700">{modelError}</p> : info ? <div className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><span className="text-emerald-950/60">Akurasi</span><strong className="mt-1 block text-2xl">{(info.statistik.akurasi * 100).toFixed(1)}%</strong></div><div><span className="text-emerald-950/60">Recall macet</span><strong className="mt-1 block text-2xl">{(info.statistik.recall_macet * 100).toFixed(1)}%</strong></div><div><span className="text-emerald-950/60">ROC-AUC</span><strong className="mt-1 block text-lg">{info.statistik.roc_auc.toFixed(3)}</strong></div><div><span className="text-emerald-950/60">Versi</span><strong className="mt-1 block text-lg">{info.versi}</strong></div></div> : <p className="mt-5 text-sm text-emerald-950/60">Memuat informasi model...</p>}</div>
          <div className="rounded-2xl bg-white p-6 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">Prioritas TOPSIS</p><h2 className="mt-2 text-2xl font-bold">Top 10 nasabah layak</h2></div><span className="text-sm text-emerald-950/50">{ranking.length} hasil</span></div>{ranking.length === 0 ? <p className="mt-8 text-sm text-emerald-950/55">Belum ada hasil analisis layak untuk diranking.</p> : <ol className="mt-5 space-y-2">{ranking.slice(0, 10).map((item) => <li key={item.id} className="flex justify-between rounded-xl bg-emerald-50 p-3"><span>#{item.peringkat} {item.id}</span><strong>{item.skor_ci.toFixed(4)}</strong></li>)}</ol>}</div>
        </section>
        <ModalAnalisis isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      </div>
    </main>
  );
}