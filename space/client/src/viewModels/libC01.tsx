// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 1 dari 38; perilaku identik, hanya struktur berkas.
import { api } from "../api";
import type { ApiResponse } from "../api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import { fmtTanggalSingkatId } from "./libC06";

export const FIELDS = actionFields<typeof Actions>();

export type Dash = ApiResponse<typeof api, "getDashboard">;

export type Day = Dash["days"][number];

export type Act = Dash["activities"][number];

export type DiagData = ApiResponse<typeof api, "getDiagnostics">;

export type DiagTest = NonNullable<DiagData["spaceRun"]>["results"][number];

// U-B4/U-B5 (D124-G): status sinkron langsung dari pipeline (getSyncStatus).
export type SyncLive = ApiResponse<typeof api, "getSyncStatus">;

// Step 0.5 v2.3: kelengkapan harian DUA DIMENSI (malam & siang) — status
// DIHITUNG pipeline dan tiba lewat getDashboard/getDiagnostics; klien hanya
// menggambar titik & kartu apa adanya. completeness null (snapshot lama
// atau berbentuk v1) → titik tidak digambar.
export type Completeness = NonNullable<Day["completeness"]>;

export type CompletenessSummary = NonNullable<DiagData["completenessSummary"]>;

export type MalamStatus = Completeness["malam"]["status"];

export type SiangStatus = Completeness["siang"]["status"];

export const MALAM_COLORS: Record<MalamStatus, string> = {
  LENGKAP: "var(--lime)",
  PARSIAL: "var(--amber)",
  KOSONG: "var(--rose)",
  BERJALAN: "var(--sky)",
};

export const MALAM_LABELS: Record<MalamStatus, string> = {
  LENGKAP: "Lengkap",
  PARSIAL: "Parsial",
  KOSONG: "Kosong",
  BERJALAN: "Berjalan",
};

export const SIANG_COLORS: Record<SiangStatus, string> = {
  PENUH: "var(--lime)",
  STANDAR: "#14b8a6",
  PARSIAL: "var(--amber)",
  KOSONG: "var(--rose)",
  BERJALAN: "var(--sky)",
};

export const SIANG_LABELS: Record<SiangStatus, string> = {
  PENUH: "Penuh",
  STANDAR: "Standar",
  PARSIAL: "Parsial",
  KOSONG: "Kosong",
  BERJALAN: "Berjalan",
};

// Step 0.6a (D5 v2): label Garmin dibaca dari blok config terpusat yang
// diterbitkan pipeline (dash.config) — helper MURNI yang sama persis
// dengan server (stressCategory/hrvStatusLabel/sleepPhaseLabels di
// actions.ts). FALLBACK di bawah ini adalah SATU-SATUNYA tempat rentang/
// label standar boleh muncul di klien selain tes: dipakai hanya bila
// snapshot belum membawa blok config.
export type DashConfig = NonNullable<Dash["config"]>;

export type SettingsRequest = Dash["settingsRequest"];

export type StressRange = { min: number; max: number; label: string };

export const FALLBACK_STRESS_RANGES: StressRange[] = [
  { min: 0, max: 25, label: "Rest" },
  { min: 26, max: 50, label: "Low" },
  { min: 51, max: 75, label: "Medium" },
  { min: 76, max: 100, label: "High" },
];

export const FALLBACK_HRV_LABELS = ["Balanced", "Unbalanced", "Low", "Poor"];

export function stressRangesOf(config: DashConfig | null | undefined): StressRange[] {
  return config?.label.stres?.length ? config.label.stres : FALLBACK_STRESS_RANGES;
}

export function stressCategory(value: number | null | undefined, ranges: StressRange[] | null | undefined): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const rs = ranges && ranges.length ? ranges : FALLBACK_STRESS_RANGES;
  const hit = rs.find((r) => value >= r.min && value <= r.max);
  return hit ? hit.label : null;
}

export const HRV_ID_TO_INDEX: Record<string, number> = {
  "seimbang": 0,
  "tidak seimbang": 1,
  "rendah": 2,
  "buruk": 3,
};

export function hrvStatusLabel(raw: string | null | undefined, labels: string[] | null | undefined): string | null {
  if (!raw) return null;
  const list = labels && labels.length >= 4 ? labels : FALLBACK_HRV_LABELS;
  const norm = raw.trim().toLowerCase();
  const idIdx = HRV_ID_TO_INDEX[norm];
  if (idIdx != null) return list[idIdx] ?? raw;
  const enIdx = list.findIndex((l) => l.toLowerCase() === norm);
  if (enIdx >= 0) return list[enIdx] ?? raw;
  return raw;
}

// ---------- Step 0.6b: helper MURNI tampilan (salinan identik server;
// dibuktikan tes AG01–AG12 di Diagnostik). Tidak ada angka analitik yang
// dihitung di sini — hanya format/filter nilai dari pipeline. ----------
// AG01: seri HR untuk plot numerik sumbu waktu WIB — seri dikembalikan apa
// adanya; titik jeda hr null PERTAHANKAN agar garis putus; m yang hilang
// (snapshot lama) diturunkan dari field t titik itu sendiri.
export type HrSeriesPoint = { t: string; m?: number | null; hr: number | null };

export function hrChartData(series: HrSeriesPoint[] | null | undefined): { t: string; m: number; hr: number | null }[] {
  return (series ?? []).map((p) => ({
    t: p.t,
    m: p.m != null ? p.m : (Number(p.t.slice(11, 13)) || 0) * 60 + (Number(p.t.slice(14, 16)) || 0),
    hr: p.hr,
  }));
}

export function fmtMenitKeJam(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
}

export function hrTooltipLabel(point: { t: string } | null | undefined): string {
  if (!point || point.t.length < 16) return "Pukul —";
  return `Pukul ${point.t.slice(11, 16)}`;
}

// Step 0.7 (AG01 diperluas): lebar kartu Detak Jantung dalam kolom grid
// (konstanta bersama dengan server; class kartu memakai md:col-span-2
// sesuai nilai ini) + daftar tick sumbu X 00:00–24:00 WIB per 3 jam.
export const HR_CARD_SPAN = 2;

export function hrAxisTicks(): { m: number; label: string }[] {
  return [0, 180, 360, 540, 720, 900, 1080, 1260, 1440].map((m) => ({
    m,
    label: m === 1440 ? "24:00" : fmtMenitKeJam(m),
  }));
}

export const HR_TICKS = hrAxisTicks();

// Step 0.8 (hotfix AG01): props sumbu X grafik HR — interval 0 +
// minTickGap 0 menonaktifkan penyembunyian tick otomatis Recharts
// (label 21:00 sebelumnya hilang), margin kanan grafik 12 memberi ruang
// label "24:00". Salinan identik konstanta server; dibuktikan AG01.
export const HR_AXIS_PROPS = { interval: 0, minTickGap: 0, chartMarginRight: 12 } as const;

// Step 0.8: judul kartu Body Battery PERSIS "Body Battery" + kelas pil
// badge "sementara" At a Glance (shrink-0 + whitespace-nowrap agar tidak
// terpotong). Salinan identik konstanta server; dibuktikan AG16.
export const BODY_BATTERY_CARD_TITLE = "Body Battery";

export const SEMENTARA_BADGE_CLASS = "ml-auto shrink-0 whitespace-nowrap rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]";

// Step 0.8 (D32): baris "Normal untukmu" dari blok baselines pipeline —
// salinan identik helper murni server (dibuktikan tes AG17). Tidak ada
// statistik dihitung di sini; hanya format angka Indonesia dari nilai
// pipeline, atau null bila tidak ada yang boleh tampil.
export type Baselines = NonNullable<Dash["baselines"]>;

export type BaselineMetric = Baselines["metrik"][string];

export type BaselineDayEntry = Baselines["harian"][string][string];

export function fmtBaselineNum(v: number): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

// Step v1.0: teks posisi polos Rincian Harian digantikan pil semantik
// (rincianPillView + <RincianPill />) — helper baselineDayPosisi lama
// pensiun bersama teks cyan-nya.
// ---------- Step 0.9 (D35): pembacaan semantik At a Glance ----------
// Salinan identik helper MURNI server (dibuktikan tes AG18–AG20).
// Semua nilai semantik (labelMakna, nadaWarna, posisiPersen, rentangTeks,
// selisihTarget) DIHITUNG PIPELINE dari polaritas config — di sini hanya
// pemetaan nada → warna dan penyusunan view-model. Snapshot v1–v3 (field
// semantik absen) → mode "kosong": tidak ada tambahan tampilan.
export type NadaWarna = "positif" | "netral" | "perhatian";

export const NADA_PILL_CLASS: Record<NadaWarna, string> = {
  positif: "bg-emerald-100 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-700",
  netral: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600",
  perhatian: "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700",
};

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

// ---------- Hotfix v1.0.1 (A3): Rincian Harian kompak ----------
// View-model MURNI sel Rincian Harian (salinan identik di klien;
// dibuktikan tes AG26): sel metrik = nilai + SATU titik color-coded
// (w-2 h-2 rounded-full) dari nadaWarna, labelMakna lengkap dibawa
// sebagai `title` (ditampilkan di baris info saat sel diketuk);
// labelMakna null → fallback anggun ke teks `posisi` lama; entri
// absen/tak aktif → kosong.
export const RINCIAN_DOT_CLASS = "w-2 h-2 rounded-full";

export type RincianDotView =
  | { mode: "titik"; dotClass: string; dotColor: string; title: string }
  | { mode: "posisi"; text: string }
  | { mode: "kosong" };

export function rincianDotView(e: BaselineDayEntry | null | undefined): RincianDotView {
  if (!e || e.status !== "aktif") return { mode: "kosong" };
  if (e.labelMakna) {
    return { mode: "titik", dotClass: RINCIAN_DOT_CLASS, dotColor: nadaDotColor(e.nadaWarna), title: e.labelMakna };
  }
  if (e.posisi) return { mode: "posisi", text: e.posisi };
  return { mode: "kosong" };
}

// Sel Tanggal sticky 2 baris (salinan identik; dibuktikan AG26): baris 1
// tanggal singkat tebal, baris 2 teks titik "● M ● S" (titik berwarna
// digambar komponen dari status malam/siang), badge mini sementara
// HANYA bila hari itu SEMENTARA.
export const RINCIAN_SEMENTARA_BADGE_CLASS = "text-[9px] px-1.5 py-0.5 rounded-full";

export type RincianDateCellView = {
  line1: string;
  dotsText: string;
  sementaraBadge: { text: string; className: string } | null;
};

export function rincianDateCellView(input: { date: string; sementara: boolean }): RincianDateCellView {
  return {
    line1: fmtTanggalSingkatId(input.date),
    dotsText: "● M ● S",
    sementaraBadge: input.sementara
      ? { text: "sementara", className: RINCIAN_SEMENTARA_BADGE_CLASS }
      : null,
  };
}

export function fmtDurasiJamMenit(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const totalMenit = Math.round(sec / 60);
  const h = Math.floor(totalMenit / 60);
  const m = totalMenit % 60;
  return h > 0 ? `${h}j ${m}m` : `${m}m`;
}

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

// ---------- Step 0.9b: dua kartu inline baru (payload v5) ----------
// Salinan identik helper MURNI server (dibuktikan tes AG21/AG22/AG23).
// Semua angka & teks (koordinat, kuadran, level, kurasan, resep,
// insight) DIHITUNG PIPELINE — di sini hanya pemetaan ke data render.
// Blok absen (snapshot v1–v4) → view null → kartu tidak dirender.
// CATATAN (D38): ambientStrain TIDAK membawa stressAvg — seri stres
// intraday tidak tersedia dari Garmin API; intensitas sel murni dari
// deltaBB + drainPerHour Body Battery intraday.
// Gelombang 1 (F01–F05): blok fiturGelombang1 pipeline (wave1_features.py).
// Semua angka FINAL dari pipeline — klien TIDAK menghitung z/SD/saldo/
// rata-rata apa pun; null = tidak tersedia (bukan 0). Blok absen (snapshot
// sebelum Gelombang 1) → kartu F01–F05 tidak dirender.
export type FiturGelombang1 = NonNullable<Dash["fiturGelombang1"]>;

export type F01Deviasi = NonNullable<FiturGelombang1["f01DeviasiMultiSinyal"]>;

export type F02Keteraturan = NonNullable<FiturGelombang1["f02KeteraturanTidur"]>;

export type F03Hutang = NonNullable<FiturGelombang1["f03HutangTidurPeluruhan"]>;

export type F05Panel = NonNullable<FiturGelombang1["f05PanelMingguan"]>;
