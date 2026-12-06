// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 4 dari 27; perilaku identik, hanya struktur berkas.
import { lifeEventsShape } from "./leaf";
import { strainDayShape } from "./leaf";
import { physicalStrainShape } from "./leaf";
import { fiturGelombang1Shape } from "./leaf";
import { z } from "@hatch/space-sdk";






import { hrvStatusLabel } from "./libS01";
import { NADA_PILL_CLASS } from "./libS03";
import type { BaselineDayEntry, BaselineMetric, NadaWarna } from "./libS03";
import { fmtTanggalSingkatId } from "./libS11";

export const NADA_DOT_COLOR: Record<NadaWarna, string> = {
  positif: "#10b981",
  netral: "#64748b",
  perhatian: "#f59e0b",
};

export function nadaPillClass(nada: NadaWarna | null | undefined): string {
  return nada ? NADA_PILL_CLASS[nada] : NADA_PILL_CLASS.netral;
}

export function nadaDotColor(nada: NadaWarna | null | undefined): string {
  return nada ? NADA_DOT_COLOR[nada] : NADA_DOT_COLOR.netral;
}

export type SemanticView =
  | { mode: "semantik"; labelMakna: string; pillClass: string; dotPct: number; dotColor: string; rentangTeks: string | null }
  | { mode: "kalibrasi" }
  | { mode: "kosong" };

// View-model pil + bullet gauge satu metrik: "semantik" hanya bila status
// aktif DAN labelMakna pipeline ada; "kalibrasi" menampilkan teks
// kalibrasi (tanpa pil/gauge); selain itu "kosong" (tidak tampil).
// dotPct = posisiPersen pipeline apa adanya, dipatok 0–100 untuk skala
// visual gauge.
export function semanticView(m: BaselineMetric | null | undefined): SemanticView {
  if (!m) return { mode: "kosong" };
  if (m.status === "kalibrasi") return { mode: "kalibrasi" };
  if (m.status !== "aktif" || !m.labelMakna) return { mode: "kosong" };
  const pct = m.posisiPersen != null && Number.isFinite(m.posisiPersen)
    ? Math.max(0, Math.min(100, m.posisiPersen))
    : 50;
  return {
    mode: "semantik",
    labelMakna: m.labelMakna,
    pillClass: nadaPillClass(m.nadaWarna),
    dotPct: pct,
    dotColor: nadaDotColor(m.nadaWarna),
    rentangTeks: m.rentangTeks ?? null,
  };
}

// ---------- Step v1.0: <BaselineRangeBar /> — batang rentang baseline ----------
// View-model MURNI batang rentang gaya Garmin (salinan identik di klien;
// dibuktikan tes AG18). SEMUA posisi (pita kebiasaan, garis median, titik
// nilai hari ini) dibaca dari field skala pipeline v6 — Space TIDAK
// menghitung statistik/skala apa pun. Mode:
// - "bar": status aktif DAN field skala lengkap → gambar batang.
// - "kalibrasi": status kalibrasi → teks kalibrasi, batang SEMBUNYI.
// - "kosong": snapshot v1–v5 (field skala absen) atau metrik tak aktif →
//   tidak tampil apa pun (anggun).
export type BaselineRangeBarView =
  | {
      mode: "bar";
      scaleMinTeks: string;
      scaleMaxTeks: string;
      bandStartPct: number;
      bandEndPct: number;
      medianPct: number;
      dotPct: number;
      dotColor: string;
      labelMakna: string | null;
      pillClass: string | null;
    }
  | { mode: "kalibrasi" }
  | { mode: "kosong" };

export function baselineRangeBarView(m: BaselineMetric | null | undefined): BaselineRangeBarView {
  if (!m) return { mode: "kosong" };
  if (m.status === "kalibrasi") return { mode: "kalibrasi" };
  if (m.status !== "aktif") return { mode: "kosong" };
  const { bandStartPct, bandEndPct, medianPct, posisiPersen, scaleMinTeks, scaleMaxTeks } = m;
  if (
    bandStartPct == null || bandEndPct == null || medianPct == null || posisiPersen == null
    || scaleMinTeks == null || scaleMaxTeks == null
    || !Number.isFinite(bandStartPct) || !Number.isFinite(bandEndPct)
    || !Number.isFinite(medianPct) || !Number.isFinite(posisiPersen)
  ) {
    return { mode: "kosong" };
  }
  const clampPct = (v: number) => Math.max(0, Math.min(100, v));
  return {
    mode: "bar",
    scaleMinTeks,
    scaleMaxTeks,
    bandStartPct: clampPct(bandStartPct),
    bandEndPct: clampPct(bandEndPct),
    medianPct: clampPct(medianPct),
    // posisiPersen v6 sudah posisi skala lebar terjepit 3–97 dari
    // pipeline; Space hanya menjepit tampilan 0–100 untuk keamanan.
    dotPct: clampPct(posisiPersen),
    dotColor: nadaDotColor(m.nadaWarna),
    labelMakna: m.labelMakna ?? null,
    pillClass: m.labelMakna ? nadaPillClass(m.nadaWarna) : null,
  };
}

// ---------- Step 0.10 (A3): sel Rincian Harian — titik color-coded + tanggal 2 baris ----------
// View-model MURNI sel metrik Rincian Harian (salinan identik di klien;
// dibuktikan tes AG26): pil teks panjang v1.0 DIGANTI satu titik status
// color-coded (w-2 h-2 rounded-full) dari nadaWarna — positif emerald,
// netral slate, perhatian amber (pemetaan nadaDotColor yang sama).
// labelMakna lengkap hidup di atribut `title` dan di baris info saat
// sel diketuk; labelMakna null → fallback anggun ke teks `posisi` lama;
// entri absen/tak aktif → kosong.
export type RincianDotView =
  | { mode: "titik"; dotClass: string; dotColor: string; labelMakna: string; title: string }
  | { mode: "posisi"; text: string; title: string }
  | { mode: "kosong" };

export const RINCIAN_DOT_CLASS = "w-2 h-2 rounded-full";

export function rincianDotView(e: BaselineDayEntry | null | undefined): RincianDotView {
  if (!e || e.status !== "aktif") return { mode: "kosong" };
  if (e.labelMakna) {
    return { mode: "titik", dotClass: RINCIAN_DOT_CLASS, dotColor: nadaDotColor(e.nadaWarna), labelMakna: e.labelMakna, title: e.labelMakna };
  }
  if (e.posisi) return { mode: "posisi", text: e.posisi, title: e.posisi };
  return { mode: "kosong" };
}

// View-model MURNI sel Tanggal sticky Rincian Harian (A3): kompak 2
// baris — baris 1 tanggal tebal singkat ("30 Nov"); baris 2 titik
// kelengkapan "● M ● S" (warna per status dari CompletenessDot klien)
// diikuti badge mini `sementara` HANYA bila hari itu SEMENTARA.
export const RINCIAN_SEMENTARA_BADGE_CLASS = "text-[9px] px-1.5 py-0.5 rounded-full";

export interface RincianDateCellVM {
  line1: string;
  dotsText: string;
  sementaraBadge: { text: "sementara"; className: string } | null;
}

export function rincianDateCellView(input: { date: string; sementara: boolean }): RincianDateCellVM {
  return {
    line1: fmtTanggalSingkatId(input.date),
    dotsText: "● M ● S",
    sementaraBadge: input.sementara ? { text: "sementara", className: RINCIAN_SEMENTARA_BADGE_CLASS } : null,
  };
}

// Format durasi jam-menit untuk angka utama kartu Tidur (mis. 15960 detik
// → "4j 26m"). Murni format — durasinya sendiri dari payload.
export function fmtDurasiJamMenit(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const totalMenit = Math.round(sec / 60);
  const h = Math.floor(totalMenit / 60);
  const m = totalMenit % 60;
  return h > 0 ? `${h}j ${m}m` : `${m}m`;
}

// View-model kartu Tidur (tes AG19): angka UTAMA adalah durasi tidur
// format jam-menit; skor Garmin turun menjadi keterangan sekunder; teks
// selisih target dari pipeline tampil apa adanya bila ada.
export function sleepCardView(
  input: { durationSeconds?: number | null; score?: number | null } | null | undefined,
  metrikTidur: BaselineMetric | null | undefined,
): { durasiTeks: string; skorTeks: string | null; selisihTeks: string | null; semantik: SemanticView } {
  return {
    durasiTeks: fmtDurasiJamMenit(input?.durationSeconds ?? null),
    skorTeks: input?.score != null ? `Skor tidur Garmin ${input.score}` : null,
    selisihTeks: metrikTidur?.selisihTarget?.teks ?? null,
    semantik: semanticView(metrikTidur),
  };
}

// View-model kartu HRV (tes AG20): DUA baris yang TIDAK pernah tercampur
// — (a) "Semalam (dibanding kebiasaan 28 hari)": nilai semalam + pembacaan semantik
// baseline pribadi; (b) "Tren 7 hari Garmin": status + rentang baseline +
// rata-rata mingguan dari payload Garmin (atAGlance.hrvStatus / baris
// hari). Label kedua baris adalah konstanta di view-model ini agar tes
// dapat menegaskan pemisahannya.
export const HRV_ROW_LABELS = { semalam: "Semalam (dibanding kebiasaan 28 hari)", tren7: "Tren 7 hari Garmin" } as const;

export function hrvCardView(
  glanceHrv: { status?: string | null; lastNightAvg?: number | null; weeklyAvg?: number | null; baselineLow?: number | null; baselineHigh?: number | null } | null | undefined,
  metrikHrv: BaselineMetric | null | undefined,
  hrvLabels: string[] | null | undefined,
): {
  semalamLabel: string;
  semalamNilai: number | null;
  semantik: SemanticView;
  trenLabel: string;
  trenStatus: string | null;
  trenRentangTeks: string | null;
  trenWeeklyAvg: number | null;
} {
  const low = glanceHrv?.baselineLow ?? null;
  const high = glanceHrv?.baselineHigh ?? null;
  return {
    semalamLabel: HRV_ROW_LABELS.semalam,
    semalamNilai: glanceHrv?.lastNightAvg ?? null,
    semantik: semanticView(metrikHrv),
    trenLabel: HRV_ROW_LABELS.tren7,
    trenStatus: hrvStatusLabel(glanceHrv?.status, hrvLabels),
    trenRentangTeks: low != null && high != null ? `${low}–${high} ms` : null,
    trenWeeklyAvg: glanceHrv?.weeklyAvg ?? null,
  };
}





export type LifeEvents = z.infer<typeof lifeEventsShape>;









export type PhysicalStrain = z.infer<typeof physicalStrainShape>;

export type StrainDay = z.infer<typeof strainDayShape>;











export type FiturGelombang1 = z.infer<typeof fiturGelombang1Shape>;


export { lifeEventShape } from "./leaf";
export { lifeEventsShape } from "./leaf";
export { strainDayShape } from "./leaf";
export { strainTodayShape } from "./leaf";
export { physicalStrainShape } from "./leaf";
export { gelombang1SinyalShape } from "./leaf";
export { gelombang1TrenSdShape } from "./leaf";
export { gelombang1SdTidurShape } from "./leaf";
export { fiturGelombang1Shape } from "./leaf";
export { wawasanItemShape } from "./leaf";
export { fiturGelombang1Lenient } from "./leaf";
export { lifeEventsLenient } from "./leaf";
export { physicalStrainLenient } from "./leaf";
