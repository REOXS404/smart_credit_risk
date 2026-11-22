export interface InputNasabah {
  id_nasabah?: string;
  nama?: string;
  AMT_INCOME_TOTAL: number;
  AMT_CREDIT: number;
  AMT_ANNUITY: number;
  AMT_GOODS_PRICE: number;
  DAYS_BIRTH: number;
  DAYS_EMPLOYED: number;
  CNT_CHILDREN: number;
  EXT_SOURCE_2?: number | null;
  EXT_SOURCE_3?: number | null;
  fitur_tambahan?: Record<string, number>;
}

export interface HasilPrediksi {
  id_nasabah: string | null;
  prediksi_svm: number;
  probabilitas_lancar: number;
  probabilitas_macet: number;
  status_kredit: "LAYAK" | "BERISIKO";
  rekomendasi: string;
  data_topsis: {
    AMT_INCOME_TOTAL: number;
    AMT_CREDIT: number;
  };
}

export interface ResponBatch {
  total_nasabah: number;
  total_layak: number;
  total_berisiko: number;
  hasil: HasilPrediksi[];
}

export interface InfoModel {
  versi: string;
  mata_uang: string;
  n_fitur: number;
  statistik: {
    akurasi: number;
    recall_macet: number;
    roc_auc: number;
    n_data: number;
  };
}

export interface AlternatifTopsis {
  id: string;
  probabilitas_lancar: number;
  amt_income_total: number;
  rasio_kredit: number;
  lama_bekerja: number;
  gagal_bayar: number;
}

export interface HasilTopsis {
  id: string;
  skor_ci: number;
  peringkat: number;
}