// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 2 dari 27; perilaku identik, hanya struktur berkas.
import { dayInput } from "./leaf";
import { glanceShape } from "./leaf";
import { activityDetailShape } from "./leaf";
import { layersShape } from "./leaf";
import { snapshotInsightsShape } from "./leaf";
import { z } from "@hatch/space-sdk";






import { activityInput, dayCompletenessShape } from "./libS01";

import type { BaselineDayEntry, BaselineMetric, Baselines } from "./libS03";


export const dayOut = z.object({
  date: z.string(),
  steps: z.number().nullable(),
  stepGoal: z.number().nullable(),
  distanceMeters: z.number().nullable(),
  floorsAscended: z.number().nullable(),
  caloriesTotal: z.number().nullable(),
  caloriesActive: z.number().nullable(),
  caloriesResting: z.number().nullable(),
  restingHeartRate: z.number().nullable(),
  minHeartRate: z.number().nullable(),
  maxHeartRate: z.number().nullable(),
  stressAvg: z.number().nullable(),
  stressMax: z.number().nullable(),
  stressQualifier: z.string().nullable(),
  stressRestProportion: z.number().nullable(),
  stressLowProportion: z.number().nullable(),
  stressMediumProportion: z.number().nullable(),
  stressHighProportion: z.number().nullable(),
  bodyBatteryMax: z.number().nullable(),
  bodyBatteryMin: z.number().nullable(),
  bodyBatteryLatest: z.number().nullable(),
  bodyBatteryCharged: z.number().nullable(),
  bodyBatteryDrained: z.number().nullable(),
  intensityModerate: z.number().nullable(),
  intensityVigorous: z.number().nullable(),
  intensityTotal: z.number().nullable(),
  sleepSeconds: z.number().nullable(),
  sleepDeepSeconds: z.number().nullable(),
  sleepLightSeconds: z.number().nullable(),
  sleepRemSeconds: z.number().nullable(),
  sleepAwakeSeconds: z.number().nullable(),
  sleepScore: z.number().nullable(),
  sleepAvgSpO2: z.number().nullable(),
  sleepAvgHeartRate: z.number().nullable(),
  sleepStartLocal: z.string().nullable(),
  sleepEndLocal: z.string().nullable(),
  hrvLastNightAvg: z.number().nullable(),
  hrvWeeklyAvg: z.number().nullable(),
  hrvStatus: z.string().nullable(),
  hrvBaselineLow: z.number().nullable(),
  hrvBaselineHigh: z.number().nullable(),
  // Step 0.9 (D7): respirasi tidur & bangun (null pra-v4).
  respirasiTidur: z.number().nullable(),
  respirasiBangun: z.number().nullable(),
  completeness: dayCompletenessShape.nullable(),
  // Step 0.7: flag outlier HR harian (null = snapshot lama).
  hrOutlier: z.boolean().nullable(),
});

export const activityOut = z.object({
  id: z.number(),
  name: z.string(),
  type: z.string(),
  startLocal: z.string(),
  location: z.string().nullable(),
  distanceMeters: z.number().nullable(),
  durationSeconds: z.number().nullable(),
  calories: z.number().nullable(),
  avgHeartRate: z.number().nullable(),
  maxHeartRate: z.number().nullable(),
  avgSpeedMps: z.number().nullable(),
  elevationGain: z.number().nullable(),
  steps: z.number().nullable(),
  trainingEffectLabel: z.string().nullable(),
  aerobicTrainingEffect: z.number().nullable(),
  // Step 0.7: kategori + tampilan + outlier HR + kadens/power daftar.
  kategori: z.string().nullable(),
  kategoriLabel: z.string().nullable(),
  tampilan: z.array(z.string()).nullable(),
  hrOutlier: z.boolean().nullable(),
  hrOutlierPeak: z.number().nullable(),
  avgCadenceSpm: z.number().nullable(),
  avgPower: z.number().nullable(),
});





















export type LayersIn = z.infer<typeof layersShape>;

export type DayIn = z.infer<typeof dayInput>;

export type ActIn = z.infer<typeof activityInput>;

export type GlanceIn = z.infer<typeof glanceShape>;

export type DetailIn = z.infer<typeof activityDetailShape>;







export type SnapshotInsights = z.infer<typeof snapshotInsightsShape>;



// AG01: seri HR untuk plot numerik — dikembalikan apa adanya (titik jeda
// hr null PERTAHANKAN agar garis putus); m yang hilang (snapshot lama)
// diturunkan dari field t titik itu sendiri.
export type HrSeriesPoint = { t: string; m?: number | null; hr: number | null };

export function hrChartData(series: HrSeriesPoint[] | null | undefined): { t: string; m: number; hr: number | null }[] {
  return (series ?? []).map((p) => ({
    t: p.t,
    m: p.m != null ? p.m : minutesFromIso(p.t),
    hr: p.hr,
  }));
}

export function minutesFromIso(iso: string): number {
  const hh = Number(iso.slice(11, 13));
  const mm = Number(iso.slice(14, 16));
  return (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0);
}

// AG01: menit sejak 00:00 → "HH:00" untuk tick sumbu (domain [0, 1440]).
export function fmtMenitKeJam(m: number): string {
  const hh = Math.floor(m / 60);
  const mm = Math.floor(m % 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

// AG01: label tooltip dari field t TITIK ITU SENDIRI (bukan indeks seri).
export function hrTooltipLabel(point: { t: string } | null | undefined): string {
  if (!point || point.t.length < 16) return "Pukul —";
  return `Pukul ${point.t.slice(11, 16)}`;
}

// Step 0.7 (AG01 diperluas): lebar kartu Detak Jantung At a Glance dalam
// kolom grid — konstanta bersama yang dirujuk class kartu di klien
// (md:col-span-2) agar tes dapat menegaskan nilainya: 7 kartu mengisi
// penuh grid 2 baris × 4 kolom tanpa kotak kosong.
export const HR_CARD_SPAN = 2;

// Step 0.7 (AG01 diperluas): daftar tick sumbu X grafik HR — skala 24 jam
// WIB utuh 00:00–24:00, satu tick per 3 jam, label terakhir "24:00".
// Domain sumbu tetap [0, 1440]; klien memakai daftar yang sama.
export function hrAxisTicks(): { m: number; label: string }[] {
  return [0, 180, 360, 540, 720, 900, 1080, 1260, 1440].map((m) => ({
    m,
    label: m === 1440 ? "24:00" : fmtMenitKeJam(m),
  }));
}

// Step 0.8 (hotfix AG01): props sumbu X grafik HR yang dipakai klien —
// interval 0 + minTickGap 0 menonaktifkan penyembunyian tick otomatis
// Recharts (label 21:00 / tick 1260 sebelumnya hilang), dan margin kanan
// grafik 12 memberi ruang label terakhir "24:00". Konstanta bersama agar
// tes AG01 dapat menegaskan semantiknya persis.
export const HR_AXIS_PROPS = { interval: 0, minTickGap: 0, chartMarginRight: 12 } as const;

export function hrAxisProps(): { interval: number; minTickGap: number; chartMarginRight: number } {
  return { ...HR_AXIS_PROPS };
}

// Step 0.8: judul kartu Body Battery PERSIS "Body Battery" (tanpa sufiks
// "· Baterai tubuh") + kelas pil badge "sementara" panel At a Glance —
// shrink-0 + whitespace-nowrap agar badge tidak pernah terdorong keluar
// batas kanan kartu atau terpotong. Konstanta bersama klien & tes AG16.
export const BODY_BATTERY_CARD_TITLE = "Body Battery";

export const SEMENTARA_BADGE_CLASS = "ml-auto shrink-0 whitespace-nowrap rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]";

// ---------- Step 0.8 (D32): baris "Normal untukmu" dari blok baselines ----------
// Helper MURNI tampilan (salinan identik di klien; dibuktikan tes AG17).
// TIDAK ada statistik dihitung di sini — baseline/SD/rentang/z-score/
// posisi semuanya nilai pipeline; helper hanya memformatnya (angka
// Indonesia) atau mengembalikan null bila tidak ada yang boleh tampil.
export function fmtBaselineNum(v: number): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function baselineNormalLine(m: BaselineMetric | null | undefined): string | null {
  if (!m) return null;
  if (m.status === "kalibrasi") return "Kebiasaanmu: masih mengumpulkan data — belum cukup untuk dibandingkan";
  if (m.status !== "aktif") return null;
  const r = m.rentangNormal;
  if (!r || r.length < 2 || r[0] == null || r[1] == null) return null;
  const base = `Normal untukmu: ${fmtBaselineNum(r[0])}–${fmtBaselineNum(r[1])}${m.satuan ? ` ${m.satuan}` : ""}`;
  return m.posisi ? `${base} · ${m.posisi}` : base;
}

// Indikator posisi satu tanggal dari baselines.harian: label posisi
// HANYA bila entri hari itu berstatus "aktif" dan memuat posisi; selain
// itu null (baris lama / hari kalibrasi tampil apa adanya tanpa penanda).
export function baselineDayPosisi(
  day: Record<string, BaselineDayEntry> | null | undefined,
  metric: string,
): string | null {
  const e = day?.[metric];
  if (!e || e.status !== "aktif" || !e.posisi) return null;
  return e.posisi;
}

// Pembangun konteks AI untuk baseline pribadi (D32): per metrik —
// baseline, SD robust, rentang normal, nilai tanggal target, z-score,
// posisi/status — plus kalimat arahan agar model merujuk normal PRIBADI
// ini, bukan rata-rata populasi. Null bila blok baselines belum
// tersimpan (snapshot v1/v2) agar konteks lama tidak berubah.
export const BASELINE_METRIC_LABELS: Record<string, string> = {
  hrv: "HRV malam",
  rhr: "Resting HR",
  tidur: "Durasi tidur",
  stres: "Stres harian",
  respirasi: "Respirasi",
};

export function buildAiBaselinesContext(baselines: Baselines | null): string | null {
  if (!baselines) return null;
  const lines: string[] = [
    `BASELINE PRIBADI "NORMAL UNTUKMU" (target ${baselines.target}; dihitung pipeline dari config — median & SD robust atas hari lengkap 28 hari terakhir): angka-angka ini adalah rentang normal PRIBADI pengguna. Bila menilai nilai terbaru suatu metrik, rujuk rentang normal, posisi, dan z-score pribadi ini — JANGAN memakai rata-rata populasi umum sebagai pembanding.`,
  ];
  for (const [key, m] of Object.entries(baselines.metrik)) {
    const label = BASELINE_METRIC_LABELS[key] ?? key;
    if (m.status === "kalibrasi") {
      lines.push(`- ${label}: status kalibrasi — data valid belum cukup (n=${m.n ?? "—"}), belum ada rentang normal/z-score; jangan menyimpulkan penyimpangan untuk metrik ini.`);
    } else if (m.status !== "aktif") {
      lines.push(`- ${label}: status ${m.status} — metrik belum tersedia untuk baseline.`);
    } else {
      const r = m.rentangNormal;
      const rentang = r && r.length >= 2 && r[0] != null && r[1] != null
        ? `${fmtBaselineNum(r[0])}–${fmtBaselineNum(r[1])}${m.satuan ? ` ${m.satuan}` : ""}`
        : "—";
      lines.push(`- ${label}: baseline ${m.baseline != null ? fmtBaselineNum(m.baseline) : "—"}${m.satuan ? ` ${m.satuan}` : ""}, SD robust ${m.sdRobust != null ? fmtBaselineNum(m.sdRobust) : "—"}, rentang normal ${rentang}, nilai ${baselines.target} ${m.nilai != null ? fmtBaselineNum(m.nilai) : "—"}, z-score ${m.zScore != null ? fmtBaselineNum(m.zScore) : "—"}, posisi: ${m.posisi ?? "—"} (status aktif, n=${m.n ?? "—"} hari).`);
    }
  }
  return lines.join("\n");
}

// ---------- Step 0.7: kartu aktivitas adaptif per kategori + outlier HR ----------
// Helper MURNI bersama (salinan identik di klien; dibuktikan tes
// AG13/AG14). activityCardFields mengembalikan daftar field yang TAMPIL:
// perpotongan daftar `tampilan` dari payload (ditentukan pipeline dari
// config kategori) dengan nilai yang BENAR-BENAR TERSEDIA pada entri —
// field tanpa nilai disembunyikan, tidak pernah dirender 0/'—'. Entri
// pra-0.7 tanpa tampilan jatuh kembali ke tampilan lama (jarak + durasi +
// HR rata-rata/maks bila ada).
export interface ActivityCardInput {
  type?: string | null;
  kategori?: string | null;
  kategoriLabel?: string | null;
  tampilan?: string[] | null;
  startLocal?: string | null;
  distanceMeters?: number | null;
  durationSeconds?: number | null;
  avgHeartRate?: number | null;
  maxHeartRate?: number | null;
  calories?: number | null;
  elevationGain?: number | null;
  elevationGainMeters?: number | null;
  avgCadenceSpm?: number | null;
  avgPower?: number | null;
  avgSpeedMps?: number | null;
  pace?: unknown;
  hrZones?: unknown;
}

export interface ActivityCardField {
  key: string;
  label: string;
  value: string;
}

export const ACTIVITY_FIELD_LABELS: Record<string, string> = {
  jarak: "Jarak",
  pace: "Pace",
  kecepatan: "Kecepatan",
  durasi: "Durasi",
  hrRata: "HR rata-rata",
  hrMaks: "HR maks",
  elevasi: "Elevasi",
  kadens: "Kadens",
  power: "Power",
  zonaHR: "Zona HR",
  kalori: "Kalori",
  jamMulai: "Mulai",
  jamSelesai: "Selesai",
};

export function fmtDurasiKartu(sec: number): string {
  const totalSec = Math.round(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}j ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function fmtPaceDariDetikPerKm(secPerKm: number): string {
  let mm = Math.floor(secPerKm / 60);
  let ss = Math.round(secPerKm % 60);
  if (ss === 60) { mm += 1; ss = 0; }
  return `${mm}:${String(ss).padStart(2, "0")} /km`;
}
export { numNO } from "./leaf";
export { strNO } from "./leaf";
export { glanceShape } from "./leaf";
export { splitShape } from "./leaf";
export { seriesPointShape } from "./leaf";
export { routeShape } from "./leaf";
export { activityDetailShape } from "./leaf";
export { monthlyAggregateShape } from "./leaf";
export { allTimeRecordShape } from "./leaf";
export { layersShape } from "./leaf";
export { insightsExtremeValueShape } from "./leaf";
export { insightsExtremeHoursShape } from "./leaf";
export { snapshotInsightsShape } from "./leaf";
export { snapshotInsightsLenient } from "./leaf";
