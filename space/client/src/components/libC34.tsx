// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 34 dari 38; perilaku identik, hanya struktur berkas.
import type { Dash } from "../viewModels/libC01";
import { todayJakartaClient } from "./libC11";

// ---------- Step 0.10 (B8): panel Catatan Medis ----------
// Rekam medis MCU/lab dari blok snapshot `healthRecords` + alur
// permintaan aman dengan KONFIRMASI WAJIB (pola D36): Space tidak
// menulis langsung — draf (manual atau tempel teks lab) selalu mampir
// di kartu pratinjau yang dapat disunting, dan hanya terkirim lewat
// markHealthRecordRequest setelah tombol "Konfirmasi & Simpan ke Rekam
// Medis" ditekan. Server menolak payload tanpa confirmed === true.
export type HealthRecordsData = Dash["healthRecords"];

export type HealthRecordRow = NonNullable<HealthRecordsData>["records"][number];

export type HealthRecordRequestRow = Dash["healthRecordRequests"][number];

export interface MedDraftRow {
  tanggal: string;
  kategori: string;
  parameter: string;
  nilaiAngka: string;
  nilaiTeks: string;
  satuan: string;
  rujukanMin: string;
  rujukanMaks: string;
  catatan: string;
}

export const emptyMedDraft = (): MedDraftRow => ({
  tanggal: todayJakartaClient(),
  kategori: "Hasil Lab",
  parameter: "",
  nilaiAngka: "",
  nilaiTeks: "",
  satuan: "",
  rujukanMin: "",
  rujukanMaks: "",
  catatan: "",
});
