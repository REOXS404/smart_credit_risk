import type {
  AlternatifTopsis,
  HasilPrediksi,
  HasilTopsis,
  InfoModel,
  InputNasabah,
  ResponBatch,
} from "@/types";

const BOBOT_TOPSIS = [0.25, 0.2, 0.2, 0.2, 0.15];
const JENIS_TOPSIS = ["benefit", "benefit", "cost", "benefit", "cost"] as const;

async function requestApi<T>(url: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const message = typeof payload === "object" && payload !== null && "error" in payload
        ? String(payload.error)
        : "Permintaan API gagal.";
      throw new Error(message);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error("Tidak dapat terhubung ke layanan.");
  }
}

export function prediksiNasabah(data: InputNasabah): Promise<HasilPrediksi> {
  return requestApi<HasilPrediksi>("/api/predict", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function prediksiNasabahBatch(nasabah: InputNasabah[]): Promise<ResponBatch> {
  return requestApi<ResponBatch>("/api/predict-batch", {
    method: "POST",
    body: JSON.stringify({ nasabah }),
  });
}

export function ambilInfoModel(): Promise<InfoModel> {
  return requestApi<InfoModel>("/api/model-info");
}

export function tanggalKeDAYSBIRTH(tanggal: Date): number {
  const hariIni = new Date();
  const tanggalUTC = Date.UTC(tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate());
  const hariIniUTC = Date.UTC(hariIni.getFullYear(), hariIni.getMonth(), hariIni.getDate());
  return -Math.floor((hariIniUTC - tanggalUTC) / 86_400_000);
}

export function tahunKeDAYSEMPLOYED(tahun: number): number {
  return -Math.round(tahun * 365.25);
}

export function formatRupiah(angka: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);
}

export function hitungTopsis(alternatif: AlternatifTopsis[]): HasilTopsis[] {
  if (alternatif.length === 0) return [];
  const matriks = alternatif.map((item) => [
    item.probabilitas_lancar,
    item.amt_income_total,
    item.rasio_kredit,
    item.lama_bekerja,
    item.gagal_bayar,
  ]);
  const penyebut = BOBOT_TOPSIS.map((_, kolom) =>
    Math.sqrt(matriks.reduce((total, baris) => total + baris[kolom] ** 2, 0)),
  );
  const terbobot = matriks.map((baris) =>
    baris.map((nilai, kolom) => (penyebut[kolom] === 0 ? 0 : nilai / penyebut[kolom]) * BOBOT_TOPSIS[kolom]),
  );
  const idealPositif = BOBOT_TOPSIS.map((_, kolom) => {
    const nilai = terbobot.map((baris) => baris[kolom]);
    return JENIS_TOPSIS[kolom] === "benefit" ? Math.max(...nilai) : Math.min(...nilai);
  });
  const idealNegatif = BOBOT_TOPSIS.map((_, kolom) => {
    const nilai = terbobot.map((baris) => baris[kolom]);
    return JENIS_TOPSIS[kolom] === "benefit" ? Math.min(...nilai) : Math.max(...nilai);
  });
  return alternatif
    .map((item, index) => {
      const jarakPositif = Math.sqrt(terbobot[index].reduce((total, nilai, kolom) => total + (nilai - idealPositif[kolom]) ** 2, 0));
      const jarakNegatif = Math.sqrt(terbobot[index].reduce((total, nilai, kolom) => total + (nilai - idealNegatif[kolom]) ** 2, 0));
      const penyebutCi = jarakPositif + jarakNegatif;
      return { id: item.id, skor_ci: penyebutCi === 0 ? 0 : jarakNegatif / penyebutCi, peringkat: 0 };
    })
    .sort((a, b) => b.skor_ci - a.skor_ci)
    .map((hasil, index) => ({ ...hasil, peringkat: index + 1 }));
}