import { useEffect, useRef, useState, type ClipboardEvent as ReactClipboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
Area,
AreaChart,
Bar,
CartesianGrid,
ComposedChart,
Line,
ReferenceArea,
ReferenceLine,
ResponsiveContainer,
Tooltip,
XAxis,
YAxis,
} from "recharts";
import {
Activity,
AlertTriangle,
BatteryCharging,
Bike,
BookOpen,
Brain,
Check,
ChevronDown,
CircleDot,
ClipboardPaste,
CloudSun,
Coffee,
Download,
Dumbbell,
Eye,
EyeOff,
FileCheck2,
FileText,
Flame,
Footprints,
Gauge,
Heart,
HeartPulse,
Laptop,
LayoutGrid,
MapPin,
Moon, Plane,
NotebookPen,
Pencil,
Pill,
Play,
Radar,
RefreshCw,
Repeat,
Search,
Send,
SlidersHorizontal,
Smile,
Sparkles,
Stethoscope,
Sun,
Thermometer,
Trash2,
Users,
Utensils,
Waves,
X,
Zap
} from "lucide-react";
import { api, type ApiRequest, type ApiResponse } from "./api";
import { GRAPH_DATA, MULTIAGEN_DATA, RESEARCH_DATA, ROADMAP_DATA } from "./graphData";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

type Dash = ApiResponse<typeof api, "getDashboard">;
type Day = Dash["days"][number];
type Act = Dash["activities"][number];
type DiagData = ApiResponse<typeof api, "getDiagnostics">;
type DiagTest = NonNullable<DiagData["spaceRun"]>["results"][number];
// U-B4/U-B5 (D124-G): status sinkron langsung dari pipeline (getSyncStatus).
export type SyncLive = ApiResponse<typeof api, "getSyncStatus">;

// Step 0.5 v2.3: kelengkapan harian DUA DIMENSI (malam & siang) — status
// DIHITUNG pipeline dan tiba lewat getDashboard/getDiagnostics; klien hanya
// menggambar titik & kartu apa adanya. completeness null (snapshot lama
// atau berbentuk v1) → titik tidak digambar.
type Completeness = NonNullable<Day["completeness"]>;
type CompletenessSummary = NonNullable<DiagData["completenessSummary"]>;
type MalamStatus = Completeness["malam"]["status"];
type SiangStatus = Completeness["siang"]["status"];

const MALAM_COLORS: Record<MalamStatus, string> = {
  LENGKAP: "var(--lime)",
  PARSIAL: "var(--amber)",
  KOSONG: "var(--rose)",
  BERJALAN: "var(--sky)",
};
const MALAM_LABELS: Record<MalamStatus, string> = {
  LENGKAP: "Lengkap",
  PARSIAL: "Parsial",
  KOSONG: "Kosong",
  BERJALAN: "Berjalan",
};
const SIANG_COLORS: Record<SiangStatus, string> = {
  PENUH: "var(--lime)",
  STANDAR: "#14b8a6",
  PARSIAL: "var(--amber)",
  KOSONG: "var(--rose)",
  BERJALAN: "var(--sky)",
};
const SIANG_LABELS: Record<SiangStatus, string> = {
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
type DashConfig = NonNullable<Dash["config"]>;
type SettingsRequest = Dash["settingsRequest"];
type StressRange = { min: number; max: number; label: string };
const FALLBACK_STRESS_RANGES: StressRange[] = [
  { min: 0, max: 25, label: "Rest" },
  { min: 26, max: 50, label: "Low" },
  { min: 51, max: 75, label: "Medium" },
  { min: 76, max: 100, label: "High" },
];
const FALLBACK_HRV_LABELS = ["Balanced", "Unbalanced", "Low", "Poor"];
// (FALLBACK_SLEEP_PHASE_LABELS klien dihapus pada Gelombang 2 bersama
// sleepPhaseLabels; salinan server tetap dipakai konteks AI.)

function stressRangesOf(config: DashConfig | null | undefined): StressRange[] {
  return config?.label.stres?.length ? config.label.stres : FALLBACK_STRESS_RANGES;
}
function stressCategory(value: number | null | undefined, ranges: StressRange[] | null | undefined): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const rs = ranges && ranges.length ? ranges : FALLBACK_STRESS_RANGES;
  const hit = rs.find((r) => value >= r.min && value <= r.max);
  return hit ? hit.label : null;
}
const HRV_ID_TO_INDEX: Record<string, number> = {
  "seimbang": 0,
  "tidak seimbang": 1,
  "rendah": 2,
  "buruk": 3,
};
function hrvStatusLabel(raw: string | null | undefined, labels: string[] | null | undefined): string | null {
  if (!raw) return null;
  const list = labels && labels.length >= 4 ? labels : FALLBACK_HRV_LABELS;
  const norm = raw.trim().toLowerCase();
  const idIdx = HRV_ID_TO_INDEX[norm];
  if (idIdx != null) return list[idIdx] ?? raw;
  const enIdx = list.findIndex((l) => l.toLowerCase() === norm);
  if (enIdx >= 0) return list[enIdx] ?? raw;
  return raw;
}
// (sleepPhaseLabels dihapus pada Gelombang 2 bersama R1: satu-satunya
// pemakainya — StatTile "Tidur — Fase" dan batang fase di kartu harian —
// dihapus; fase tidur tetap tampil lengkap di kartu Skor Tidur.)

// ---------- Step 0.6b: helper MURNI tampilan (salinan identik server;
// dibuktikan tes AG01–AG12 di Diagnostik). Tidak ada angka analitik yang
// dihitung di sini — hanya format/filter nilai dari pipeline. ----------
// AG01: seri HR untuk plot numerik sumbu waktu WIB — seri dikembalikan apa
// adanya; titik jeda hr null PERTAHANKAN agar garis putus; m yang hilang
// (snapshot lama) diturunkan dari field t titik itu sendiri.
type HrSeriesPoint = { t: string; m?: number | null; hr: number | null };
function hrChartData(series: HrSeriesPoint[] | null | undefined): { t: string; m: number; hr: number | null }[] {
  return (series ?? []).map((p) => ({
    t: p.t,
    m: p.m != null ? p.m : (Number(p.t.slice(11, 13)) || 0) * 60 + (Number(p.t.slice(14, 16)) || 0),
    hr: p.hr,
  }));
}
function fmtMenitKeJam(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
}
function hrTooltipLabel(point: { t: string } | null | undefined): string {
  if (!point || point.t.length < 16) return "Pukul —";
  return `Pukul ${point.t.slice(11, 16)}`;
}
// Step 0.7 (AG01 diperluas): lebar kartu Detak Jantung dalam kolom grid
// (konstanta bersama dengan server; class kartu memakai md:col-span-2
// sesuai nilai ini) + daftar tick sumbu X 00:00–24:00 WIB per 3 jam.
const HR_CARD_SPAN = 2;
function hrAxisTicks(): { m: number; label: string }[] {
  return [0, 180, 360, 540, 720, 900, 1080, 1260, 1440].map((m) => ({
    m,
    label: m === 1440 ? "24:00" : fmtMenitKeJam(m),
  }));
}
const HR_TICKS = hrAxisTicks();
// Step 0.8 (hotfix AG01): props sumbu X grafik HR — interval 0 +
// minTickGap 0 menonaktifkan penyembunyian tick otomatis Recharts
// (label 21:00 sebelumnya hilang), margin kanan grafik 12 memberi ruang
// label "24:00". Salinan identik konstanta server; dibuktikan AG01.
const HR_AXIS_PROPS = { interval: 0, minTickGap: 0, chartMarginRight: 12 } as const;
// Step 0.8: judul kartu Body Battery PERSIS "Body Battery" + kelas pil
// badge "sementara" At a Glance (shrink-0 + whitespace-nowrap agar tidak
// terpotong). Salinan identik konstanta server; dibuktikan AG16.
const BODY_BATTERY_CARD_TITLE = "Body Battery";
const SEMENTARA_BADGE_CLASS = "ml-auto shrink-0 whitespace-nowrap rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]";
// Step 0.8 (D32): baris "Normal untukmu" dari blok baselines pipeline —
// salinan identik helper murni server (dibuktikan tes AG17). Tidak ada
// statistik dihitung di sini; hanya format angka Indonesia dari nilai
// pipeline, atau null bila tidak ada yang boleh tampil.
type Baselines = NonNullable<Dash["baselines"]>;
type BaselineMetric = Baselines["metrik"][string];
type BaselineDayEntry = Baselines["harian"][string][string];
function fmtBaselineNum(v: number): string {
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
type NadaWarna = "positif" | "netral" | "perhatian";
const NADA_PILL_CLASS: Record<NadaWarna, string> = {
  positif: "bg-emerald-100 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-700",
  netral: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600",
  perhatian: "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700",
};
const NADA_DOT_COLOR: Record<NadaWarna, string> = {
  positif: "#10b981",
  netral: "#64748b",
  perhatian: "#f59e0b",
};
function nadaPillClass(nada: NadaWarna | null | undefined): string {
  return nada ? NADA_PILL_CLASS[nada] : NADA_PILL_CLASS.netral;
}
function nadaDotColor(nada: NadaWarna | null | undefined): string {
  return nada ? NADA_DOT_COLOR[nada] : NADA_DOT_COLOR.netral;
}
type SemanticView =
  | { mode: "semantik"; labelMakna: string; pillClass: string; dotPct: number; dotColor: string; rentangTeks: string | null }
  | { mode: "kalibrasi" }
  | { mode: "kosong" };
function semanticView(m: BaselineMetric | null | undefined): SemanticView {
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
type BaselineRangeBarView =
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

function baselineRangeBarView(m: BaselineMetric | null | undefined): BaselineRangeBarView {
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
const RINCIAN_DOT_CLASS = "w-2 h-2 rounded-full";
type RincianDotView =
  | { mode: "titik"; dotClass: string; dotColor: string; title: string }
  | { mode: "posisi"; text: string }
  | { mode: "kosong" };

function rincianDotView(e: BaselineDayEntry | null | undefined): RincianDotView {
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
const RINCIAN_SEMENTARA_BADGE_CLASS = "text-[9px] px-1.5 py-0.5 rounded-full";
type RincianDateCellView = {
  line1: string;
  dotsText: string;
  sementaraBadge: { text: string; className: string } | null;
};

function rincianDateCellView(input: { date: string; sementara: boolean }): RincianDateCellView {
  return {
    line1: fmtTanggalSingkatId(input.date),
    dotsText: "● M ● S",
    sementaraBadge: input.sementara
      ? { text: "sementara", className: RINCIAN_SEMENTARA_BADGE_CLASS }
      : null,
  };
}

function fmtDurasiJamMenit(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const totalMenit = Math.round(sec / 60);
  const h = Math.floor(totalMenit / 60);
  const m = totalMenit % 60;
  return h > 0 ? `${h}j ${m}m` : `${m}m`;
}
function sleepCardView(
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
const HRV_ROW_LABELS = { semalam: "Semalam (dibanding kebiasaan 28 hari)", tren7: "Tren 7 hari Garmin" } as const;
function hrvCardView(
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
type FiturGelombang1 = NonNullable<Dash["fiturGelombang1"]>;
type F01Deviasi = NonNullable<FiturGelombang1["f01DeviasiMultiSinyal"]>;
type F02Keteraturan = NonNullable<FiturGelombang1["f02KeteraturanTidur"]>;
type F03Hutang = NonNullable<FiturGelombang1["f03HutangTidurPeluruhan"]>;
type F05Panel = NonNullable<FiturGelombang1["f05PanelMingguan"]>;
// Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance pipeline
// (insight_engine.py) — wawasan berbahasa makna untuk strip "Wawasan
// Hari Ini". Urutan, tingkat, dan tampil adalah keputusan pipeline;
// klien TIDAK menghitung tingkat dan TIDAK mengurutkan ulang.
type WawasanAtAGlance = NonNullable<Dash["wawasanAtAGlance"]>;
type WawasanItem = WawasanAtAGlance["item"][number];
// Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
// pipeline (kartu_harian.py) — kartu "Hari ini sebaiknya bagaimana".
// Klien TIDAK menghitung ulang: teks, label sumber, dan angka kunci
// dirender apa adanya dari blok.
type KartuHarian = NonNullable<Dash["kartuHarian"]>;
type KartuHarianBaris = NonNullable<KartuHarian["pagi"]>[number];
// Tahap 2 W08 (D138-G, 2026-12-03): blok polaWawasan pipeline
// (pola_wawasan.py) — kartu pola terbukti di Dashboard lapisan 2.
// Klien TIDAK menghitung ulang: label, kalimat, dan semua angka
// dirender dari blok; pola ditahan tidak membawa klaim (hanya
// hitungannya). Blok absen → kartu tidak dirender sama sekali.
type PolaWawasan = NonNullable<Dash["polaWawasan"]>;
type PolaWawasanPola = PolaWawasan["pola"][number];
// SI-13 (D141-G, 2026-12-03): blok pitaHrv pipeline (pita_hrv.py) —
// kartu Pita HRV di Dashboard lapisan 2. Klien TIDAK menghitung
// ulang: semua angka & posisi dirender dari blok; statusData
// "belum cukup" → kartu tampil jujur tanpa angka; blok absen →
// kartu tidak dirender sama sekali.
type PitaHrv = NonNullable<Dash["pitaHrv"]>;
// Bundel D142-G: blok hrMalam (SI-26) + kerataanMinggu (SI-27) —
// kartu Dashboard membaca dari sini; blok absen → kartu tidak
// dirender sama sekali.
type HrMalam = NonNullable<Dash["hrMalam"]>;
type KerataanMinggu = NonNullable<Dash["kerataanMinggu"]>;
// Program Blueprint v2.0 (2026-12-02): SEPULUH blok blueprint
// pipeline (SPEC_UI_BLUEPRINT_V2.md) — kesiapan, bebanLatihan,
// pelatihTidur, briefMalam, konteksHidup, kecerdasanLari,
// stresResiliensi, radarAnomali, healthspan, rencanaAdaptif. Klien
// TIDAK menghitung ulang: semua angka & teks dari blok, view-model
// murni hanya memilih field, memformat Indonesia, dan menerjemahkan
// kode blok ke kata awam SPEC (salinan identik di server; AG56–AG65).
type Kesiapan = NonNullable<Dash["kesiapan"]>;
type KesiapanKomponen = NonNullable<NonNullable<Kesiapan["komponen"]>["hrv"]>;
type BebanLatihan = NonNullable<Dash["bebanLatihan"]>;
type PelatihTidur = NonNullable<Dash["pelatihTidur"]>;
type BriefMalam = NonNullable<Dash["briefMalam"]>;
type KonteksHidup = NonNullable<Dash["konteksHidup"]>;
type KecerdasanLari = NonNullable<Dash["kecerdasanLari"]>;
export type KecerdasanLariSesi = NonNullable<KecerdasanLari["sesiLari"]>[number];
type StresResiliensi = NonNullable<Dash["stresResiliensi"]>;
type Healthspan = NonNullable<Dash["healthspan"]>;
type RencanaAdaptif = NonNullable<Dash["rencanaAdaptif"]>;
type RadarAnomali = NonNullable<Dash["radarAnomali"]>;

// ---------- Bahasa awam (mandat user 2026-12-02) ----------
// Parafrase TAMPILAN atas teks bebas pipeline: angka & makna TIDAK
// berubah, hanya istilahnya diganti padanan yang mudah dipahami
// ("saldo model peluruhan" → hutang tidur yang menumpuk dan berkurang
// perlahan; "(z 1,29)" dibuang karena kalimatnya sudah menyatakan
// posisinya; "SD" → sebaran; "median 28 hari" → kebiasaan 28 hari
// terakhir; "ACWR" → perbandingan beban latihan; "Resting HR" →
// detak jantung istirahat — termasuk label Rekor "Resting HR
// terendah/tertinggi" → "Detak jantung istirahat terendah/tertinggi").
// Label kuadran Physical Strain yang TERKUNCI (Primed, Mechanical
// Fatigue, Neural Drag, Redline) TIDAK diganti namanya; bila muncul
// di teks bebas, disisipi padanan awam dalam kurung tepat di
// sebelahnya. Salinan identik di server; perilaku atas teks wawasan
// dibuktikan tes AG39. Teks TERKUNCI (label F01, label verbatim F04,
// label skenario) TIDAK melewati fungsi ini.
function bahasaAwamTeks(teks: string | null | undefined): string | null {
  if (teks == null) return null;
  let t = teks;
  const ganti: [string, string][] = [
    ["Keteraturan dihitung sebagai simpangan baku jam tidur dari malam yang tercatat; data jam mulai/bangun tidur hanya tersedia untuk sebagian malam (lihat nValid). Ini proksi keteraturan, bukan indeks SRI.",
      "Keteraturan ini dihitung dari seberapa jauh jam tidurmu meleset dari jam biasanya, berdasarkan malam yang tercatat; jam mulai dan bangun tidur hanya tercatat untuk sebagian malam. Ini perkiraan keteraturan, bukan skor resmi."],
    ["Saldo model peluruhan saat ini", "Hutang tidur yang menumpuk dan berkurang perlahan saat ini"],
    ["saldo model menjadi", "hutang itu menjadi"],
    ["Saldo model menjadi", "Hutang itu menjadi"],
    ["saldo model", "hutang tidur yang menumpuk"],
    ["Saldo model", "Hutang tidur yang menumpuk"],
    ["model peluruhan", "hitungan hutang tidur yang berkurang perlahan"],
    ["Hutang meluruh perlahan (paruh waktu sesuai config)", "Hutang ini berkurang perlahan"],
    ["surplus tidur", "kelebihan tidur"],
    ["tidak melunasi seluruhnya", "tidak melunasinya sekaligus"],
    ["(prinsip 3 lapis), ", ""],
    ["skor prediksi", "ramalan"],
    ["deviasi dari kebiasaan personal Anda", "perbedaan dari kebiasaanmu"],
    ["menunjukkan deviasi", "menunjukkan perbedaan"],
    ["simpangan baku", "sebaran"],
    ["kebiasaan kronismu", "kebiasaan 4 minggu terakhirmu"],
    ["kebiasaan kronis", "kebiasaan 4 minggu terakhir"],
    ["beban akut", "beban minggu ini"],
    ["pemulihan sarafmu", "pemulihan tubuhmu"],
    ["pemulihan saraf", "pemulihan tubuh"],
    ["Resting HR", "Detak jantung istirahat"],
    ["ACWR", "perbandingan beban latihan"],
    ["Mechanical Fatigue", "Mechanical Fatigue (otot lelah karena beban berat, pemulihan masih baik)"],
    ["Neural Drag", "Neural Drag (pemulihan tertinggal meski beban ringan)"],
    ["Redline", "Redline (beban berat dan pemulihan rendah — perlu istirahat)"],
    ["Primed", "Primed (tubuh segar, siap beraktivitas)"],
    ["nValid", "jumlah malam yang tercatat"],
  ];
  for (const [dari, ke] of ganti) t = t.split(dari).join(ke);
  // "(z 1,29)" / "(z +5,16)": posisi relatifnya sudah dinyatakan
  // kalimat di sekitarnya ("di atas rentang normal personalmu").
  t = t.replace(/\s*\(\s*z\s*[+-]?[\d.,]+\s*\)/gi, "");
  // "SD 36,5 menit" → "sebaran 36,5 menit"; "median 28 hari" →
  // "kebiasaan 28 hari terakhir"; "dari 14 malam tercatat" →
  // "dari 14 malam yang tercatat".
  t = t.replace(/\bSD\s+(?=[\d])/g, "sebaran ");
  t = t.replace(/dibanding median 28 hari personalmu/g, "dibanding kebiasaan 28 hari terakhirmu");
  t = t.replace(/median 28 hari personalmu/g, "kebiasaan 28 hari terakhirmu");
  t = t.replace(/median 28 hari/g, "kebiasaan 28 hari terakhir");
  t = t.replace(/dari (\d+) malam tercatat/g, "dari $1 malam yang tercatat");
  t = t.replace(/dari (\d+) hari tercatat/g, "dari $1 hari yang tercatat");
  // Penataan UI/UX: tanggal mentah "2026-12-01" di teks bebas tampil
  // sebagai "1 Des 2026" (format tampilan saja; angka tidak berubah).
  t = t.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (m) => fmtDateWithYear(m));
  return t;
}
function fmtAngkaAwam(v: number): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
function angkaKunciNum(ak: Record<string, unknown>, key: string): number | null {
  const v = ak[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
// Dasar data awam: field `dasar` pipeline adalah jalur blok teknis
// (mis. "fiturGelombang1.f05PanelMingguan.stres") — TIDAK pernah
// ditampilkan mentah; dipetakan ke kalimat sumber yang mudah
// dipahami. Pemetaan hanya membaca nama blok pada field yang ada.
function wawasanDasarAwam(dasar: string | null | undefined): string | null {
  if (!dasar) return null;
  if (dasar.includes("f02KeteraturanTidur")) return "Berdasarkan jam tidur dan bangunmu yang tercatat selama 28 hari terakhir";
  if (dasar.includes("f03HutangTidurPeluruhan") && dasar.includes("tidurJam")) return "Berdasarkan hutang tidurmu yang menumpuk dan rata-rata tidur 7 hari terakhir";
  if (dasar.includes("f03HutangTidurPeluruhan")) return "Berdasarkan hutang tidurmu yang menumpuk dari malam ke malam";
  if (dasar.includes("f05PanelMingguan.stres")) return "Berdasarkan rata-rata beban tubuh 7 hari terakhir dibanding 7 hari sebelumnya";
  if (dasar.includes("f05PanelMingguan")) return "Berdasarkan rata-rata datamu 7 hari terakhir";
  if (dasar.includes("hrv")) return "Berdasarkan kebiasaan variasi detak jantungmu selama 28 hari terakhir";
  if (dasar.includes("f01Deviasi")) return "Berdasarkan kebiasaan harianmu selama 28 hari terakhir";
  return "Berdasarkan data Garminmu yang tercatat";
}
// Sorotan kartu wawasan (mandat ramping 2026-12-02): angka kunci
// sebagai elemen visual menonjol + SATU baris ringkas pendek yang
// UTUH (dibangun dari angkaKunci — tidak pernah memotong ringkasan
// di tengah kalimat/angka). Semua angka dari angkaKunci pipeline.
interface WawasanSorotan { nilai: string | null; label: string | null; tambahan: string | null; ringkas: string }
function wawasanSorotan(item: WawasanItem): WawasanSorotan {
  const ak = item.angkaKunci ?? {};
  const jam = (v: number) => `${fmtAngkaAwam(v)} jam`;
  if (item.kategori === "tidur") {
    const rata = angkaKunciNum(ak, "rataTidur7HariJam");
    const keb = angkaKunciNum(ak, "kebutuhanJam");
    const kurang = angkaKunciNum(ak, "kurangPerMalamJam");
    const n = angkaKunciNum(ak, "n");
    return {
      nilai: rata != null ? jam(rata) : null,
      label: "rata-rata tidur per malam minggu ini",
      tambahan: keb != null ? `Kebutuhanmu ${jam(keb)} per malam` : null,
      ringkas: kurang != null
        ? `Kurang ${jam(kurang)} per malam dari kebutuhanmu${n != null ? ` — dari ${fmtAngkaAwam(n)} malam yang tercatat` : ""}.`
        : "Tidurmu minggu ini dibanding kebutuhan tidurmu.",
    };
  }
  if (item.kategori === "skenario") {
    const saldo = angkaKunciNum(ak, "saldoSekarangJam");
    const a = angkaKunciNum(ak, "skenarioKebutuhanJam");
    const b = angkaKunciNum(ak, "skenarioPolaTerakhirJam");
    const asumA = angkaKunciNum(ak, "asumsiKebutuhanJam");
    return {
      nilai: saldo != null ? jam(saldo) : null,
      label: "hutang tidurmu saat ini",
      tambahan: a != null && b != null
        ? `${jam(a)} bila tidur ${jam(asumA ?? 8)} tiap malam · ${jam(b)} bila pola sekarang berlanjut`
        : null,
      ringkas: "Dua kemungkinan hutang tidurmu 7 hari ke depan, tergantung pola tidurmu.",
    };
  }
  if (item.kategori === "pemulihan") {
    const hrv = angkaKunciNum(ak, "hrvMs");
    const bb = angkaKunciNum(ak, "bodyBatteryTerakhir");
    const tidur = angkaKunciNum(ak, "tidurSemalamJam");
    const rentang = Array.isArray(ak["rentangNormal"]) ? ak["rentangNormal"] : null;
    const r0 = rentang && typeof rentang[0] === "number" ? rentang[0] : null;
    const r1 = rentang && typeof rentang[1] === "number" ? rentang[1] : null;
    return {
      nilai: hrv != null ? `${fmtAngkaAwam(hrv)} ms` : null,
      label: "variasi detak jantung (HRV) semalam",
      tambahan: bb != null && tidur != null ? `Baterai tubuh terakhir ${fmtAngkaAwam(bb)} · tidur semalam ${jam(tidur)}` : null,
      ringkas: r0 != null && r1 != null
        ? `Di atas kebiasaanmu (${fmtAngkaAwam(r0)}–${fmtAngkaAwam(r1)} ms), tapi baterai dan tidurmu tertinggal.`
        : "Pemulihan semalam dibanding kebiasaanmu, dibaca bersama baterai dan tidurmu.",
    };
  }
  if (item.kategori === "stres") {
    const r7 = angkaKunciNum(ak, "rataRata7Hari");
    const r7s = angkaKunciNum(ak, "rataRata7HariSebelumnya");
    const sel = angkaKunciNum(ak, "selisih");
    return {
      nilai: r7 != null ? fmtAngkaAwam(r7) : null,
      label: "rata-rata beban tubuh minggu ini",
      tambahan: r7s != null ? `Minggu sebelumnya ${fmtAngkaAwam(r7s)}` : null,
      ringkas: sel != null && r7s != null
        ? sel > 0
          ? `Naik ${fmtAngkaAwam(sel)} dibanding minggu sebelumnya.`
          : sel < 0
            ? `Turun ${fmtAngkaAwam(Math.abs(sel))} dibanding minggu sebelumnya.`
            : `Sama seperti minggu sebelumnya.`
        : "Beban tubuh minggu ini dibanding minggu sebelumnya.",
    };
  }
  if (item.kategori === "keteraturan") {
    const sd = angkaKunciNum(ak, "sdTitikTengahMenit");
    const tren = angkaKunciNum(ak, "trenSdMenit");
    const n = angkaKunciNum(ak, "nValid");
    return {
      nilai: sd != null ? `${fmtAngkaAwam(sd)} menit` : null,
      label: "sebaran jam tengah tidurmu dari jam biasanya",
      tambahan: n != null ? `Dari ${fmtAngkaAwam(n)} malam yang tercatat` : null,
      ringkas: tren != null
        ? tren < 0
          ? `Sebarannya menyempit ${fmtAngkaAwam(Math.abs(tren))} menit — jadwalmu makin teratur.`
          : tren > 0
            ? `Sebarannya melebar ${fmtAngkaAwam(tren)} menit dibanding sebelumnya.`
            : "Sebarannya sama seperti sebelumnya."
        : "Seberapa teratur jam tidurmu dibanding sebelumnya.",
    };
  }
  if (item.kategori === "deviasi") {
    const jb = angkaKunciNum(ak, "jumlahSinyalBuruk");
    const js = angkaKunciNum(ak, "jumlahSinyal");
    return {
      nilai: null, label: null, tambahan: null,
      ringkas: jb != null && js != null
        ? `${fmtAngkaAwam(jb)} dari ${fmtAngkaAwam(js)} tanda tubuh menyimpang dari kebiasaanmu hari ini.`
        : "Tanda tubuhmu dibanding kebiasaanmu hari ini.",
    };
  }
  // Kategori lain: kalimat pertama ringkasan (sudah bahasa awam)
  // hanya bila UTUH dan pendek — tidak pernah dipotong paksa.
  const bersih = bahasaAwamTeks(item.ringkasan) ?? item.ringkasan;
  const kalimatPertama = bersih.split(". ")[0] ?? bersih;
  const utuh = kalimatPertama.endsWith(".") ? kalimatPertama : `${kalimatPertama}.`;
  return { nilai: null, label: null, tambahan: null, ringkas: utuh.length <= 95 ? utuh : "" };
}

// ---------- Gelombang 2: model strip "Wawasan Hari Ini" ----------
// Fungsi MURNI pemetaan item pipeline → data render kartu; salinan
// identik di server, dibuktikan tes AG39. Tingkat TIDAK dihitung di
// sini — teks chip & warna hanya memetakan nilai tingkat FINAL dari
// pipeline ke satu bahasa warna tingkat (SPEC_UI_GELOMBANG2 Bagian
// 1.3): baik = teks lime, perhatian = teks amber + aksen kiri amber,
// prioritas = teks rose + aksen kiri rose + judul ditebalkan. Warna
// tidak pernah menjadi satu-satunya pembawa makna (teks chip selalu
// tampil sebagai kata). Tampilan ramping (mandat user 2026-12-02):
// ringkasan & saran tampil dalam bahasa awam (bahasaAwamTeks) dan
// kartu membawa ringkasPendek + sorotan angka kunci; detail penuh
// (ringkasan utuh, saran, dasar awam) dibuka lewat expander kartu.
interface WawasanCardVM {
  id: string;
  judul: string;
  ringkasan: string;
  saran: string | null;
  chipText: string;
  chipClass: string;
  aksenVar: string | null;
  labelChip: string | null;
  bingkaiPutus: boolean;
  judulTebal: boolean;
  ringkasPendek: string;
  sorotanNilai: string | null;
  sorotanLabel: string | null;
  sorotanTambahan: string | null;
  dasarAwam: string | null;
  konteksRentang: string | null;
}
function wawasanKonteksRentang(item: WawasanItem): string | null {
  if (item.kategori !== "skenario") return null;
  const r = (item.angkaKunci as Record<string, unknown>)["rentangHutangJam"];
  if (!r || typeof r !== "object") return null;
  const bawah = (r as Record<string, unknown>)["bawahJam"];
  const atas = (r as Record<string, unknown>)["atasJam"];
  if (typeof bawah !== "number" || typeof atas !== "number") return null;
  return `sebagai gambaran, perkiraan hutang saat ini berkisar ${Math.round(bawah)}–${Math.round(atas)} jam`;
}
function wawasanCardView(item: WawasanItem): WawasanCardVM {
  const meta = item.tingkat === "prioritas"
    ? { chipText: "Prioritas", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]", aksenVar: "var(--rose)" as string | null }
    : item.tingkat === "perhatian"
      ? { chipText: "Perlu perhatian", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--amber)] ring-1 ring-[var(--border)]", aksenVar: "var(--amber)" as string | null }
      : item.tingkat === "sedang dipantau"
        ? { chipText: "Sedang dipantau", chipClass: "bg-amber-100 font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-900", aksenVar: null as string | null }
        : { chipText: "Baik", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--lime)] ring-1 ring-[var(--border)]", aksenVar: null as string | null };
  const sorotan = wawasanSorotan(item);
  return {
    id: item.id,
    judul: item.judul,
    ringkasan: bahasaAwamTeks(item.ringkasan) ?? item.ringkasan,
    saran: bahasaAwamTeks(item.saran ?? null),
    chipText: meta.chipText,
    chipClass: meta.chipClass,
    aksenVar: meta.aksenVar,
    labelChip: item.kategori === "skenario" ? (item.label ?? null) : null,
    bingkaiPutus: item.kategori === "skenario",
    judulTebal: item.tingkat === "prioritas",
    ringkasPendek: sorotan.ringkas,
    sorotanNilai: sorotan.nilai,
    sorotanLabel: sorotan.label,
    sorotanTambahan: sorotan.tambahan,
    dasarAwam: wawasanDasarAwam(item.dasar),
    konteksRentang: wawasanKonteksRentang(item),
  };
}
// Item yang dirender strip: HANYA tampil=true, urutan PERSIS urutan
// pipeline (tidak diurutkan ulang, item tampil=false tidak pernah
// dipromosikan). Blok null/kosong → daftar kosong → strip tidak
// dirender sama sekali.
// PENGHAPUSAN TAMPILAN (keputusan user 2026-12-02 23:03): item
// kategori "skenario" — kartu saldo/proyeksi hutang tidur 7 hari KE
// DEPAN — TIDAK PERNAH dirender lagi walau tampil=true dari pipeline.
// Ini penyaringan tampilan saja: blok & itemnya tetap tersimpan apa
// adanya, dan kartu rentang hutang tidur HISTORIS (F03, Gelombang 4)
// serta baris Pelatih Tidur TIDAK ikut disaring. Dikunci tes AG66.
function wawasanStripView(block: WawasanAtAGlance | null | undefined): WawasanCardVM[] {
  if (!block) return [];
  return block.item.filter((it) => it.tampil && it.kategori !== "skenario").map(wawasanCardView);
}

// ---------- Gelombang Cuaca + Kartu Harian (2026-12-02): kartu harian ----------
// Salinan identik view-model di server (actions.ts — di sana
// dibuktikan tes AG51–AG54). Aturan keras: jumlah baris pagi yang
// dirender == jumlah blok.pagi dan TIDAK PERNAH > 3 (maksPagi blok,
// plafon keras 3); pagiKosong=true → nol baris pagi + alasanPagiKosong
// apa adanya; label sumber diteruskan kata per kata dari blok (hanya
// dua nilai sah: "dari datamu" / "berlaku umum dari literatur");
// konteksCuaca dibaca statusnya dari blok — "konteks-literatur" teks
// cuaca hanya di expander, "pola-personal" teks pola menjadi baris
// berlabel "dari datamu".
const KARTU_LABEL_DARI_DATAMU = "dari datamu";
export const KARTU_LABEL_LITERATUR = "berlaku umum dari literatur";
interface KartuSorotanVM { nilai: string; label: string }
interface KartuBarisVM {
  id: string;
  teks: string;
  labelSumber: string;
  sorotan: KartuSorotanVM[];
  alasan: string | null;
}
interface KartuHarianVM {
  tampil: boolean;
  judul: string | null;
  pagiKosong: boolean;
  alasanPagiKosong: string | null;
  pagi: KartuBarisVM[];
  sore: {
    teks: string;
    labelSumber: string | null;
    targetTidurJam: string | null;
    jamKopiTerakhir: string | null;
    alasan: string | null;
  } | null;
  ditekanTeks: string[];
  cuaca: {
    status: string | null;
    teks: string | null;
    labelSumber: string | null;
    atribusi: string | null;
    polaBaris: KartuBarisVM[];
    polaSebagaiBaris: boolean;
  } | null;
  catatan: string | null;
}
function kartuSorotan(ak: Record<string, unknown> | null | undefined): KartuSorotanVM[] {
  const out: KartuSorotanVM[] = [];
  if (!ak) return out;
  const tidur = angkaKunciNum(ak, "tidurSemalamJam");
  if (tidur != null) out.push({ nilai: fmtAngkaAwam(tidur), label: "jam tidur semalam" });
  const beban = angkaKunciNum(ak, "bebanKemarin");
  if (beban != null) out.push({ nilai: fmtAngkaAwam(beban), label: "beban sesi kemarin" });
  return out;
}
function kartuEntriTeks(e: Record<string, unknown>): string | null {
  for (const k of ["teks", "kutipan", "alasan", "alasanSatuKalimat", "label", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}
function kartuHarianView(block: KartuHarian | null | undefined): KartuHarianVM {
  const kosong: KartuHarianVM = {
    tampil: false, judul: null, pagiKosong: false, alasanPagiKosong: null,
    pagi: [], sore: null, ditekanTeks: [], cuaca: null, catatan: null,
  };
  if (!block) return kosong;
  const pagiKosong = block.pagiKosong === true;
  const plafon = Math.max(0, Math.min(3, block.maksPagi ?? 3));
  const pagi: KartuBarisVM[] = pagiKosong
    ? []
    : (block.pagi ?? []).slice(0, plafon).map((b: KartuHarianBaris) => ({
        id: b.id,
        teks: b.teks,
        labelSumber: b.labelSumber,
        sorotan: kartuSorotan(b.angkaKunci),
        alasan: b.alasanSatuKalimat ?? null,
      }));
  const soreBlok = block.sore ?? null;
  const sore = soreBlok && soreBlok.tersedia !== false && soreBlok.teks
    ? {
        teks: soreBlok.teks,
        labelSumber: soreBlok.labelSumber ?? null,
        targetTidurJam: soreBlok.targetTidurJam ?? null,
        jamKopiTerakhir: soreBlok.jamKopiTerakhir ?? null,
        alasan: soreBlok.alasanSatuKalimat ?? null,
      }
    : null;
  const ditekanTeks = (block.ditekanFrekuensi ?? [])
    .map((e) => kartuEntriTeks(e))
    .filter((s): s is string => s != null);
  const cuacaBlok = block.konteksCuaca ?? null;
  let cuaca: KartuHarianVM["cuaca"] = null;
  if (cuacaBlok) {
    const polaPersonal = cuacaBlok.status === "pola-personal";
    const polaBaris: KartuBarisVM[] = polaPersonal
      ? (cuacaBlok.pola ?? [])
          .map((e, i): KartuBarisVM | null => {
            const teks = kartuEntriTeks(e);
            return teks ? { id: `cuaca-pola-${i}`, teks, labelSumber: KARTU_LABEL_DARI_DATAMU, sorotan: [] as KartuSorotanVM[], alasan: null } : null;
          })
          .filter((b): b is KartuBarisVM => b != null)
      : [];
    cuaca = {
      status: cuacaBlok.status ?? null,
      teks: cuacaBlok.teks ?? null,
      labelSumber: cuacaBlok.labelSumber ?? null,
      atribusi: cuacaBlok.atribusi ?? null,
      polaBaris,
      polaSebagaiBaris: polaPersonal,
    };
  }
  return {
    tampil: true,
    judul: block.judul ?? null,
    pagiKosong,
    alasanPagiKosong: pagiKosong ? (block.alasanPagiKosong ?? null) : null,
    pagi,
    sore,
    ditekanTeks,
    cuaca,
    catatan: block.catatan ?? null,
  };
}

// ---------- Program Blueprint v2.0: view-model (salinan identik server; AG56–AG65) ----------
function labelKeyakinanAwam(kode: string | null | undefined): string | null {
  if (!kode) return null;
  if (kode === "pola") return "Pola yang cukup kuat";
  if (kode === "indikasi_awal") return "Indikasi awal — data masih sedikit";
  if (kode === "data_belum_cukup") return "Data belum cukup";
  return kode;
}
function teksDariRecord(e: Record<string, unknown> | null | undefined): string | null {
  if (!e) return null;
  for (const k of ["teks", "saran", "label", "alasan", "judul", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}
// ---------- Tahap 2 W08 (D138-G): view-model kartu Pola Wawasan ----------
// Kartu ramping Dashboard lapisan 2 (salinan identik di server;
// dibuktikan tes AG74). Jangkar kartu adalah pola W08 sesuai
// keputusan user: judul + satu baris ringkas yang ditetapkan user +
// angka kunci (kekuatan W08) menonjol; rincian (rentang keyakinan,
// pFdr, daftar pola terbit lain, hitungan pola ditahan, catatan
// kejujuran) di expander. SEMUA angka dari blok — view-model hanya
// memformat Indonesia (rho dua desimal bertanda −/+, pFdr tiga
// desimal) dan memilih field. Blok absen ATAU W08 tidak lagi terbit
// di blok → tampil=false → kartu TIDAK dirender sama sekali (tanpa
// angka/tombol palsu), pola preseden kartu Laporan PDF.
const POLA_WAWASAN_JUDUL_W08 = "Stres puncak & tidur malam sesudahnya";
const POLA_WAWASAN_RINGKAS_W08_NEG = "Di hari-hari stresmu memuncak, tidur malam sesudahnya cenderung lebih pendek — pola ini berulang di datamu sendiri.";
const POLA_WAWASAN_LABEL_SUMBER = "terbukti di datamu sendiri";
const POLA_WAWASAN_CATATAN_KEJUJURAN = "Pola-pola ini adalah pola yang berulang di datamu sendiri — bukan bukti sebab-akibat dan bukan penilaian medis. Khusus untuk hubungan stres puncak & tidur ini, satu uji lain dengan cara berbeda (membandingkan hari-hari stres tinggi dengan hari-hari stres rendah) belum lolos gerbang bukti; bacalah pola ini sebagai petunjuk yang cukup kuat untuk diperhatikan, bukan kepastian.";

function fmtRhoTanda(v: number): string {
  const abs = Math.abs(v).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v < 0) return `−${abs}`;
  if (v > 0) return `+${abs}`;
  return abs;
}
function fmtPFdrTeks(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  if (v < 0.0005) return "di bawah 0,001";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}
function fmtRentangKepercayaan(sk95: number[] | null | undefined): string | null {
  const lo = sk95?.[0];
  const hi = sk95?.[1];
  if (lo == null || hi == null || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  return `[${fmtRhoTanda(lo)} s.d. ${fmtRhoTanda(hi)}]`;
}

interface PolaWawasanPolaVM {
  id: string;
  labelTampil: string;
  kalimat: string | null;
  kekuatanTeks: string | null;
  rentangTeks: string | null;
  pasanganTeks: string | null;
  pFdrTeks: string | null;
  asal: string | null;
}
interface PolaWawasanVM {
  tampil: boolean;
  judul: string;
  ringkas: string | null;
  angkaKunciTeks: string | null;
  angkaKunciSub: string | null;
  labelSumber: string;
  w08: PolaWawasanPolaVM | null;
  polaLain: PolaWawasanPolaVM[];
  hitunganTeks: string | null;
  catatanKejujuran: string;
}

function polaWawasanPolaVM(p: PolaWawasanPola): PolaWawasanPolaVM {
  return {
    id: p.id,
    labelTampil: (p.label ?? p.id).replace(/\s*->\s*/g, " → "),
    kalimat: p.kalimat ?? null,
    kekuatanTeks: p.kekuatan != null && Number.isFinite(p.kekuatan) ? fmtRhoTanda(p.kekuatan) : null,
    rentangTeks: fmtRentangKepercayaan(p.sk95),
    pasanganTeks: p.jumlahPasangan != null ? `dari ${p.jumlahPasangan} pasangan hari` : null,
    pFdrTeks: fmtPFdrTeks(p.pFdr),
    asal: p.asal ?? null,
  };
}

function polaWawasanView(block: PolaWawasan | null | undefined): PolaWawasanVM {
  const kosong: PolaWawasanVM = {
    tampil: false, judul: POLA_WAWASAN_JUDUL_W08, ringkas: null,
    angkaKunciTeks: null, angkaKunciSub: null,
    labelSumber: POLA_WAWASAN_LABEL_SUMBER,
    w08: null, polaLain: [], hitunganTeks: null,
    catatanKejujuran: POLA_WAWASAN_CATATAN_KEJUJURAN,
  };
  if (!block) return kosong;
  const w08Mentah = (block.pola ?? []).find((p) => p.id === "W08");
  if (!w08Mentah || w08Mentah.kekuatan == null || !Number.isFinite(w08Mentah.kekuatan)) return kosong;
  const w08 = polaWawasanPolaVM(w08Mentah);
  const polaLain = (block.pola ?? []).filter((p) => p.id !== "W08").map(polaWawasanPolaVM);
  // Baris ringkas yang ditetapkan user berlaku untuk arah W08 saat
  // ini (kekuatan negatif: stres puncak ↑ → tidur sesudahnya lebih
  // pendek). Bila suatu hari tanda kekuatan berbalik, kalimat blok
  // (yang arahnya diturunkan pipeline dari tanda rho) yang dipakai —
  // baris ringkas tidak pernah menyatakan arah yang berlawanan data.
  const ringkas = w08Mentah.kekuatan < 0 ? POLA_WAWASAN_RINGKAS_W08_NEG : (w08Mentah.kalimat ?? POLA_WAWASAN_RINGKAS_W08_NEG);
  const hitunganTeks = block.jumlahDiuji != null && block.jumlahTerbit != null && block.jumlahDitahan != null
    ? `Dari ${block.jumlahDiuji} pola yang diuji pada datamu, ${block.jumlahTerbit} lolos gerbang bukti dan tampil di kartu ini; ${block.jumlahDitahan} lainnya belum lolos — klaimnya tidak ditampilkan.`
    : null;
  return {
    tampil: true,
    judul: POLA_WAWASAN_JUDUL_W08,
    ringkas,
    angkaKunciTeks: w08.kekuatanTeks,
    angkaKunciSub: w08Mentah.jumlahPasangan != null ? `dari ${w08Mentah.jumlahPasangan} malam` : null,
    labelSumber: POLA_WAWASAN_LABEL_SUMBER,
    w08,
    polaLain,
    hitunganTeks,
    catatanKejujuran: POLA_WAWASAN_CATATAN_KEJUJURAN,
  };
}

// ---------- SI-13 (D141-G): view-model kartu Pita HRV ----------
// Salinan identik server (dibuktikan tes AG75): kartu ramping —
// judul + satu baris ringkas (posisi saat ini) + angka kunci
// menonjol (nilai gulir 7 malam vs pita pribadi); rincian di
// expander. statusData "belum cukup" → kartu tampil jujur TANPA
// angka; blok absen → tampil=false → kartu TIDAK dirender.
const PITA_HRV_JUDUL = "Pita HRV pribadimu";
const PITA_HRV_CATATAN_KEJUJURAN = "Nilai HRV satu malam tidak ditafsirkan sendirian — yang dibaca adalah rata-rata 7 malam terhadap pita ini. Pita ini memakai konvensi literatur untuk memantau diri sendiri (cara Plews/Buchheit), bukan diagnosis medis. Kartu ini hanya untuk membaca kecenderunganmu; ia tidak mengubah skor Kesiapanmu.";
const LONJAKAN_LABEL_PERSIS = "jauh lebih panjang dari biasanya bulan ini";
function fmtLn3Id(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return v.toLocaleString("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}
interface PitaHrvVM {
  tampil: boolean;
  belumCukup: boolean;
  judul: string;
  posisiTeks: string | null;
  ringkas: string | null;
  gulirTeks: string | null;
  gulirSub: string | null;
  pitaTeks: string | null;
  lnTeks: string | null;
  cvTeks: string | null;
  labelBlok: string | null;
  alasan: string | null;
  catatanBlok: string | null;
  jendelaTeks: string | null;
  baselineTeks: string | null;
  catatanKejujuran: string;
}
function pitaHrvView(block: PitaHrv | null | undefined): PitaHrvVM {
  const kosong: PitaHrvVM = {
    tampil: false, belumCukup: false, judul: PITA_HRV_JUDUL,
    posisiTeks: null, ringkas: null, gulirTeks: null, gulirSub: null,
    pitaTeks: null, lnTeks: null, cvTeks: null, labelBlok: null,
    alasan: null, catatanBlok: null, jendelaTeks: null, baselineTeks: null,
    catatanKejujuran: PITA_HRV_CATATAN_KEJUJURAN,
  };
  if (!block) return kosong;
  if (block.statusData === "belum cukup") {
    return {
      ...kosong,
      tampil: true,
      belumCukup: true,
      ringkas: "Data HRV belum cukup untuk membentuk pita pribadimu.",
      alasan: block.alasan ?? null,
      catatanBlok: block.catatan ?? null,
      jendelaTeks: block.jendelaGulir?.malamValid != null && block.jendelaGulir?.malamMinimum != null
        ? `Baru ${Math.round(block.jendelaGulir.malamValid)} dari ${Math.round(block.jendelaGulir.malamMinimum)} malam minimum pada jendela 7 hari terakhir yang tercatat.`
        : null,
      baselineTeks: block.baseline?.malamValid != null && block.baseline?.malamMinimum != null
        ? `Baru ${Math.round(block.baseline.malamValid)} dari ${Math.round(block.baseline.malamMinimum)} malam minimum pada jendela kebiasaan yang tercatat.`
        : null,
    };
  }
  if (block.statusData !== "cukup") return kosong;
  if (block.rmssdGulirMs == null || block.pitaBawahMs == null || block.pitaAtasMs == null || !block.posisi) return kosong;
  const posisi = block.posisi;
  return {
    tampil: true,
    belumCukup: false,
    judul: PITA_HRV_JUDUL,
    posisiTeks: posisi,
    ringkas: `Rata-rata HRV 7 malam terakhir ${posisi}.`,
    gulirTeks: `${fmtDes1Id(block.rmssdGulirMs)} ms`,
    gulirSub: "rata-rata 7 malam terakhir",
    pitaTeks: `${fmtDes1Id(block.pitaBawahMs)}–${fmtDes1Id(block.pitaAtasMs)} ms`,
    lnTeks: fmtLn3Id(block.lnRmssd7Hari),
    cvTeks: block.cv7HariPersen != null ? `${fmtDes1Id(block.cv7HariPersen)}%` : null,
    labelBlok: block.label ?? null,
    alasan: null,
    catatanBlok: block.catatan ?? null,
    jendelaTeks: block.jendelaGulir?.malamValid != null ? `dari ${Math.round(block.jendelaGulir.malamValid)} malam yang tercatat dalam 7 hari terakhir` : null,
    baselineTeks: block.baseline?.malamValid != null && block.baseline?.hari != null ? `pita dibentuk dari ${Math.round(block.baseline.malamValid)} malam dalam ${Math.round(block.baseline.hari)} hari kebiasaan sebelumnya` : null,
    catatanKejujuran: PITA_HRV_CATATAN_KEJUJURAN,
  };
}

// ---------- Bundel D142-G: view-model tahap Space (SI-16/19/26/27/15/29/30) ----------
// Salinan identik di server; dibuktikan AG77–AG81. Semua angka & teks
// FINAL dari blok pipeline — view-model hanya memilih field &
// memformat Indonesia.
type DetailSeri = Detail;
interface HutangTidurVM {
  tampil: boolean;
  mode: "terukur" | "warisan" | null;
  angkaDepanTeks: string | null;
  angkaDepanLabel: string | null;
  teksTerukur: string | null;
  rincian: { tanggal: string; tanggalLabel: string; durasiTeks: string; defisitTeks: string }[];
  pitaLabel: string | null;
  pitaRentangTeks: string | null;
  pitaModelTeks: string | null;
  pitaCatatan: string | null;
  labelKejujuran: string | null;
  jembatan: string | null;
  hutangTeksWarisan: string | null;
  rentangWarisanTeks: string | null;
  hutangModelWarisanTeks: string | null;
}
function hutangTidurView(f03: F03Hutang | null | undefined): HutangTidurVM {
  const kosong: HutangTidurVM = {
    tampil: false, mode: null, angkaDepanTeks: null, angkaDepanLabel: null,
    teksTerukur: null, rincian: [], pitaLabel: null, pitaRentangTeks: null,
    pitaModelTeks: null, pitaCatatan: null, labelKejujuran: null, jembatan: null,
    hutangTeksWarisan: null, rentangWarisanTeks: null, hutangModelWarisanTeks: null,
  };
  if (!f03) return kosong;
  const rentang = f03.rentangHutangJam;
  const warisan: HutangTidurVM = {
    ...kosong,
    tampil: true,
    mode: "warisan",
    hutangTeksWarisan: f03.hutangTeks ?? null,
    rentangWarisanTeks: rentang && rentang.bawahJam != null && rentang.atasJam != null
      ? `${Math.round(rentang.bawahJam)}–${Math.round(rentang.atasJam)} jam`
      : (f03.hutangJam != null ? `${fmtDesId(f03.hutangJam)} jam` : "belum cukup data"),
    hutangModelWarisanTeks: f03.hutangJam != null ? `${fmtDes1Id(f03.hutangJam)} jam` : null,
  };
  if (f03.defisit7MalamTerukurJam == null) return warisan;
  const pita = f03.pitaModelKualitatif ?? null;
  const pitaRentang = pita?.rentangJam ?? null;
  return {
    ...warisan,
    mode: "terukur",
    angkaDepanTeks: `${fmtAcwrId(f03.defisit7MalamTerukurJam)} jam`,
    angkaDepanLabel: "kurang tidur terukur dalam 7 malam terakhir",
    teksTerukur: f03.defisit7MalamTeks ?? null,
    rincian: (f03.defisit7MalamRincian ?? []).map((r) => ({
      tanggal: r.tanggal,
      tanggalLabel: fmtTanggalId(r.tanggal),
      durasiTeks: r.durasiJam != null ? `${fmtAcwrId(r.durasiJam)} jam` : "—",
      defisitTeks: r.defisitJam != null ? `${fmtAcwrId(r.defisitJam)} jam` : "—",
    })),
    pitaLabel: pita?.label ?? null,
    pitaRentangTeks: pitaRentang && pitaRentang.bawahJam != null && pitaRentang.atasJam != null
      ? `${Math.round(pitaRentang.bawahJam)}–${Math.round(pitaRentang.atasJam)} jam`
      : null,
    pitaModelTeks: pita?.hutangModelJam != null ? `${fmtDes1Id(pita.hutangModelJam)} jam` : null,
    pitaCatatan: pita?.catatan ?? null,
    labelKejujuran: f03.labelKejujuran ?? null,
    jembatan: f03.jembatanModelHutang ?? null,
  };
}

interface SocialJetlagVM {
  tampil: boolean;
  selisihTeks: string | null;
  arahTeks: string | null;
  kerjaTeks: string | null;
  bebasTeks: string | null;
  nTeks: string | null;
  catatan: string | null;
}
function socialJetlagView(f02: F02Keteraturan | null | undefined): SocialJetlagVM {
  const kosong: SocialJetlagVM = {
    tampil: false, selisihTeks: null, arahTeks: null,
    kerjaTeks: null, bebasTeks: null, nTeks: null, catatan: null,
  };
  const sj = f02?.socialJetlag ?? null;
  if (!sj) return kosong;
  if (sj.selisihMenit == null) {
    return { ...kosong, catatan: sj.catatan ?? null };
  }
  return {
    tampil: true,
    selisihTeks: `${fmtDes1Id(sj.selisihMenit)} menit`,
    arahTeks: sj.arah ?? null,
    kerjaTeks: sj.titikTengahHariKerja ?? null,
    bebasTeks: sj.titikTengahHariBebas ?? null,
    nTeks: sj.nHariKerja != null && sj.nHariBebas != null
      ? `dari ${Math.round(sj.nHariKerja)} malam hari kerja dan ${Math.round(sj.nHariBebas)} malam hari bebas`
      : null,
    catatan: sj.catatan ?? null,
  };
}

const HR_MALAM_JUDUL = "Detak jantung malam";
interface HrMalamVM {
  tampil: boolean;
  judul: string;
  cukup: boolean;
  medianTeks: string | null;
  minimumTeks: string | null;
  ringkas: string | null;
  baselineTeks: string | null;
  statusTeks: string | null;
  alasan: string | null;
  cakupanTeks: string | null;
  labelBlok: string | null;
  catatan: string | null;
  metode: string | null;
}
function hrMalamView(block: HrMalam | null | undefined): HrMalamVM {
  const kosong: HrMalamVM = {
    tampil: false, judul: HR_MALAM_JUDUL, cukup: false,
    medianTeks: null, minimumTeks: null, ringkas: null,
    baselineTeks: null, statusTeks: null, alasan: null,
    cakupanTeks: null, labelBlok: null, catatan: null, metode: null,
  };
  if (!block) return kosong;
  const malam = block.malamTarget ?? null;
  const medianTeks = malam?.medianBpm != null ? `${fmtDes1Id(malam.medianBpm)} bpm` : null;
  const minimumTeks = malam?.minimumBergulirBpm != null ? `${fmtDes1Id(malam.minimumBergulirBpm)} bpm` : null;
  const cakupanTeks = malam?.nTitik != null && malam?.cakupanPersen != null
    ? `dari ${Math.round(malam.nTitik)} titik detak selama tidur · mencakup ${fmtDes1Id(malam.cakupanPersen)}% jendela tidur`
    : null;
  if (block.statusData === "cukup") {
    if (medianTeks == null || block.baseline?.medianBpm == null) return kosong;
    return {
      ...kosong,
      tampil: true,
      cukup: true,
      medianTeks,
      minimumTeks,
      ringkas: block.label ?? (block.posisi ? `Detak median malam ini ${block.posisi}.` : null),
      baselineTeks: `kebiasaanmu ${fmtDes1Id(block.baseline.medianBpm)} bpm`,
      cakupanTeks,
      labelBlok: block.label ?? null,
      catatan: block.catatan ?? null,
      metode: block.metode ?? null,
    };
  }
  const base = block.baseline ?? null;
  const statusTeks = base?.malamValid != null && base?.malamMinimum != null
    ? `Pembanding kebiasaanmu belum cukup: baru ${Math.round(base.malamValid)} dari ${Math.round(base.malamMinimum)} malam minimum tercatat pada jendela ${Math.round(base.hari ?? 28)} hari — nilai malammu tetap tampil, perbandingannya menyusul sesudah malam valid berikutnya terkumpul.`
    : "Pembanding kebiasaanmu belum cukup malam tercatat.";
  return {
    ...kosong,
    tampil: true,
    cukup: false,
    medianTeks,
    minimumTeks,
    ringkas: medianTeks != null
      ? "Nilai detak malammu semalam sudah terukur; pembanding kebiasaanmu masih dikumpulkan."
      : "Detak malam semalam belum cukup terukur untuk dinilai.",
    statusTeks,
    alasan: block.alasan ?? null,
    cakupanTeks,
    catatan: block.catatan ?? null,
    metode: block.metode ?? null,
  };
}

const KERATAAN_JUDUL = "Kerataan minggu latihan";
interface KerataanMingguVM {
  tampil: boolean;
  judul: string;
  cukup: boolean;
  kerataanTeks: string | null;
  persentilTeks: string | null;
  ringkas: string | null;
  bebanTeks: string | null;
  alasan: string | null;
  labelBlok: string | null;
  catatan: string | null;
  metode: string | null;
}
function kerataanMingguView(block: KerataanMinggu | null | undefined): KerataanMingguVM {
  const kosong: KerataanMingguVM = {
    tampil: false, judul: KERATAAN_JUDUL, cukup: false,
    kerataanTeks: null, persentilTeks: null, ringkas: null,
    bebanTeks: null, alasan: null, labelBlok: null,
    catatan: null, metode: null,
  };
  if (!block) return kosong;
  if (block.statusData !== "cukup" || block.kerataan == null) {
    return {
      ...kosong,
      tampil: true,
      alasan: block.alasan ?? "Data beban minggu ini belum cukup untuk dinilai kerataannya.",
      catatan: block.catatan ?? null,
      metode: block.metode ?? null,
    };
  }
  return {
    ...kosong,
    tampil: true,
    cukup: true,
    kerataanTeks: fmtAcwrId(block.kerataan),
    persentilTeks: block.persentilPribadi != null && block.nMingguRiwayat != null
      ? `persentil ${fmtDesId(block.persentilPribadi, 1)} dari ${Math.round(block.nMingguRiwayat)} minggu riwayatmu`
      : null,
    ringkas: block.label ?? null,
    bebanTeks: block.rataRataTrimpHarian != null && block.sdTrimpHarian != null
      ? `beban harian rata-rata ${fmtDes1Id(block.rataRataTrimpHarian)}, menyebar ±${fmtDes1Id(block.sdTrimpHarian)} dari hari ke hari`
      : null,
    labelBlok: block.label ?? null,
    catatan: block.catatan ?? null,
    metode: block.metode ?? null,
  };
}

interface SeriAktivitasVM {
  mode: "inline" | "rujukan" | "tidakAda";
  nTitik: number | null;
  berkas: string | null;
  sha256: string | null;
}
function seriAktivitasView(detail: DetailSeri | null | undefined): SeriAktivitasVM {
  if (detail?.series && detail.series.length > 0) {
    return { mode: "inline", nTitik: detail.series.length, berkas: null, sha256: null };
  }
  const ref = detail?.seriesRef ?? null;
  if (ref && ref.berkas) {
    return { mode: "rujukan", nTitik: ref.nTitik ?? null, berkas: ref.berkas, sha256: ref.sha256 ?? null };
  }
  return { mode: "tidakAda", nTitik: null, berkas: null, sha256: null };
}
type SeriPoint = NonNullable<Detail["series"]>[number];
function seriGrafikData(series: SeriPoint[] | null | undefined): { km: number; hr: number | null; pace: number | null; elev: number | null }[] {
  return (series ?? [])
    .filter((p) => p.dist != null)
    .map((p) => ({
      km: Math.round(((p.dist ?? 0) / 1000) * 100) / 100,
      hr: p.hr ?? null,
      pace: p.speed != null && p.speed > 0.3 ? Math.round(((1000 / p.speed) / 60) * 100) / 100 : null,
      elev: p.elev ?? null,
    }));
}

const KESIAPAN_ZONA_KATA: Record<string, string> = {
  Hijau: "Siap beraktivitas",
  Kuning: "Sedang — atur beban",
  Merah: "Pulih dulu",
};
const KESIAPAN_KOMPONEN_META: { kunci: "hrv" | "rhr" | "respirasi" | "tidur" | "beban"; label: string; penjelasan: string }[] = [
  { kunci: "hrv", label: "Daya tahan malam (HRV)", penjelasan: "Variasi detak jantung saat tidur semalam dibanding kebiasaanmu — tanda utama seberapa pulih tubuhmu." },
  { kunci: "rhr", label: "Detak istirahat", penjelasan: "Detak jantung saat istirahat semalam dibanding kebiasaanmu — makin tinggi dari biasanya, makin besar beban tubuh." },
  { kunci: "tidur", label: "Tidur", penjelasan: "Lama tidur semalam dibanding kebutuhan tidurmu, dikurangi pengaruh hutang tidur 7 hari." },
  { kunci: "beban", label: "Beban latihan", penjelasan: "Seberapa seimbang beban latihanmu belakangan ini dibanding kebiasaanmu." },
  { kunci: "respirasi", label: "Napas", penjelasan: "Kecepatan napas saat tidur semalam dibanding kebiasaanmu." },
];
const KESIAPAN_KOMPONEN_LABEL: Record<string, string> = {
  hrv: "Daya tahan malam (HRV)", rhr: "Detak istirahat", respirasi: "Napas", tidur: "Tidur", beban: "Beban latihan",
};
interface KesiapanKomponenVM {
  kunci: string; label: string; penjelasan: string;
  skorTeks: string | null; bobotPersen: number | null; detailTeks: string | null;
}
interface KesiapanVM {
  tampil: boolean; aktif: boolean;
  skor: number | null; zonaKata: string | null; zonaKelas: "hijau" | "kuning" | "merah" | null;
  alasan: string | null; arahAktivitas: string | null;
  komponen: KesiapanKomponenVM[];
  batasAktif: boolean; batasTeks: string | null;
  // SI-19(c): label sebab zona persis blok (null pada blok lama).
  labelSebabZona: string | null;
  keyakinanTeks: string | null; catatan: string | null;
  belumCukupTeks: string | null; komponenHilangTeks: string | null;
}
function kesiapanKomponenDetail(kunci: string, k: KesiapanKomponen): string | null {
  const potongan: string[] = [];
  if (kunci === "tidur") {
    if (k.aktualJam != null) potongan.push(`tidur ${fmtDes1Id(k.aktualJam)} jam`);
    if (k.kebutuhanJam != null) potongan.push(`kebutuhan ${fmtDes1Id(k.kebutuhanJam)} jam`);
    if (k.utang7HariJam != null) potongan.push(`hutang 7 hari ${fmtDes1Id(k.utang7HariJam)} jam`);
  } else if (kunci === "beban") {
    if (k.acwr != null) potongan.push(`perbandingan beban latihan ${fmtDes1Id(k.acwr)}`);
  } else {
    if (k.nilai != null) potongan.push(`semalam ${fmtAngkaAwam(k.nilai)}`);
    if (k.baseline != null) potongan.push(`biasanya ${fmtAngkaAwam(k.baseline)}`);
    if (k.n != null) potongan.push(`dari ${Math.round(k.n)} malam yang tercatat`);
  }
  return potongan.length ? potongan.join(" · ") : null;
}
function kesiapanView(block: Kesiapan | null | undefined): KesiapanVM {
  const kosong: KesiapanVM = {
    tampil: false, aktif: false, skor: null, zonaKata: null, zonaKelas: null,
    alasan: null, arahAktivitas: null, komponen: [], batasAktif: false,
    batasTeks: null, labelSebabZona: null, keyakinanTeks: null, catatan: null,
    belumCukupTeks: null, komponenHilangTeks: null,
  };
  if (!block) return kosong;
  const aktif = block.status === "aktif" && block.skor != null;
  const zonaKelas = block.zona === "Hijau" ? "hijau" : block.zona === "Kuning" ? "kuning" : block.zona === "Merah" ? "merah" : null;
  const komponen: KesiapanKomponenVM[] = [];
  if (block.komponen) {
    for (const meta of KESIAPAN_KOMPONEN_META) {
      const k = block.komponen[meta.kunci];
      if (!k) continue;
      const bobot = block.bobotDipakai?.[meta.kunci];
      komponen.push({
        kunci: meta.kunci,
        label: meta.label,
        penjelasan: meta.penjelasan,
        skorTeks: k.skor != null ? fmtAngkaAwam(Math.round(k.skor)) : null,
        bobotPersen: bobot != null ? Math.round(bobot * 100) : null,
        detailTeks: kesiapanKomponenDetail(meta.kunci, k),
      });
    }
  }
  const hilang = (block.komponenHilang ?? []).map((k) => KESIAPAN_KOMPONEN_LABEL[k] ?? k);
  return {
    tampil: true,
    aktif,
    skor: aktif ? Math.round(block.skor as number) : null,
    zonaKata: aktif && block.zona ? (KESIAPAN_ZONA_KATA[block.zona] ?? block.zona) : null,
    zonaKelas: aktif ? zonaKelas : null,
    alasan: block.alasan ?? null,
    arahAktivitas: block.arahAktivitas ?? null,
    komponen,
    batasAktif: block.batasMaks?.aktif === true,
    batasTeks: block.batasMaks?.aktif === true && block.batasMaks?.alasan
      ? `Skor ditahan rendah (maksimal 33) karena ${block.batasMaks.alasan}.`
      : null,
    labelSebabZona: aktif && block.labelSebabZona ? block.labelSebabZona : null,
    keyakinanTeks: labelKeyakinanAwam(block.labelKeyakinan),
    catatan: block.catatan ?? null,
    belumCukupTeks: !aktif ? (block.catatan ?? null) : null,
    komponenHilangTeks: !aktif && hilang.length ? `Yang belum cukup data: ${hilang.join(", ")}.` : null,
  };
}
interface BebanLatihanVM {
  tampil: boolean;
  trimpHariIniTeks: string | null;
  tsbTeks: string | null; formKata: string | null;
  atlTeks: string | null; ctlTeks: string | null;
  acwrTeks: string | null; acwrMetode: string | null; acwrLabel: string | null;
  seri: { tanggal: string; label: string; trimp: number }[];
  fokus: { rendahTeks: string | null; tinggiTeks: string | null; anaerobikTeks: string | null; metode: string | null } | null;
  sesiTanpaHRJumlah: number; sesiTanpaHRIds: number[];
  catatan: string | null;
}
function bebanLatihanView(block: BebanLatihan | null | undefined): BebanLatihanVM {
  const kosong: BebanLatihanVM = {
    tampil: false, trimpHariIniTeks: null, tsbTeks: null, formKata: null,
    atlTeks: null, ctlTeks: null, acwrTeks: null, acwrMetode: null, acwrLabel: null,
    seri: [], fokus: null, sesiTanpaHRJumlah: 0, sesiTanpaHRIds: [], catatan: null,
  };
  if (!block) return kosong;
  const tsb = block.tsb ?? null;
  const formKata = tsb == null ? null : tsb > 0 ? "Segar" : tsb < 0 ? "Lelah menumpuk" : "Seimbang";
  const fokusBlok = block.fokusBeban4Minggu ?? null;
  return {
    tampil: true,
    trimpHariIniTeks: block.trimpHariIni != null ? fmtAngkaAwam(block.trimpHariIni) : null,
    tsbTeks: tsb != null ? fmtAngkaAwam(tsb) : null,
    formKata,
    atlTeks: block.atl != null ? fmtAngkaAwam(block.atl) : null,
    ctlTeks: block.ctl != null ? fmtAngkaAwam(block.ctl) : null,
    acwrTeks: block.acwr != null ? fmtDes1Id(block.acwr) : null,
    acwrMetode: block.acwrMetode ?? null,
    acwrLabel: block.acwrLabel ?? null,
    seri: (block.seri28Hari ?? [])
      .filter((s): s is { tanggal: string; trimp: number } => s.tanggal != null && s.trimp != null)
      .map((s) => ({ tanggal: s.tanggal, label: fmtTanggalId(s.tanggal), trimp: s.trimp })),
    fokus: fokusBlok ? {
      rendahTeks: fokusBlok.aerobikRendahMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.aerobikRendahMenit))} menit` : null,
      tinggiTeks: fokusBlok.aerobikTinggiMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.aerobikTinggiMenit))} menit` : null,
      anaerobikTeks: fokusBlok.anaerobikMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.anaerobikMenit))} menit` : null,
      metode: fokusBlok.metode ?? null,
    } : null,
    sesiTanpaHRJumlah: (block.sesiTanpaHR ?? []).length,
    sesiTanpaHRIds: block.sesiTanpaHR ?? [],
    catatan: block.catatan ?? null,
  };
}
interface PelatihTidurVM {
  tampil: boolean;
  targetJam: string | null;
  kebutuhanTeks: string | null;
  rincian: { label: string; nilai: string }[];
  utangLabel: string | null; utangJamTeks: string | null;
  jalurBertahapJam: string | null; jamBangun: string | null;
  konsistensi: { skorTeks: string | null; mulaiTeks: string | null; bangunTeks: string | null; nMalam: number | null } | null;
  nadir: { jam: string | null; bpmTeks: string | null } | null;
  midpoint: { jam: string | null; simpanganTeks: string | null } | null;
  recharge: { poinPerJamTeks: string | null; chargedTeks: string | null; durasiTeks: string | null } | null;
  keyakinanTeks: string | null;
  catatan: string | null;
}
function pelatihTidurView(block: PelatihTidur | null | undefined): PelatihTidurVM {
  const kosong: PelatihTidurVM = {
    tampil: false, targetJam: null, kebutuhanTeks: null, rincian: [],
    utangLabel: null, utangJamTeks: null, jalurBertahapJam: null, jamBangun: null,
    konsistensi: null, nadir: null, midpoint: null, recharge: null,
    keyakinanTeks: null, catatan: null,
  };
  if (!block) return kosong;
  const keb = block.kebutuhanMalamIni ?? null;
  const rincian: { label: string; nilai: string }[] = [];
  if (keb) {
    if (keb.dasarJam != null) rincian.push({ label: "Kebutuhan dasar", nilai: `${fmtAngkaAwam(keb.dasarJam)} jam` });
    if (keb.penyesuaianBebanMenit != null) rincian.push({ label: "Penyesuaian beban latihan", nilai: `+${fmtAngkaAwam(Math.round(keb.penyesuaianBebanMenit))} menit` });
    if (keb.pelunasanUtangMenit != null) rincian.push({ label: "Pelunasan utang tidur", nilai: `+${fmtAngkaAwam(Math.round(keb.pelunasanUtangMenit))} menit` });
    if (keb.totalJam != null) rincian.push({ label: "Total kebutuhan malam ini", nilai: `${fmtAngkaAwam(keb.totalJam)} jam` });
  }
  const kon = block.konsistensi ?? null;
  const nad = block.hrNadir ?? null;
  const mid = block.midpoint ?? null;
  const rec = block.rechargeRate ?? null;
  return {
    tampil: true,
    targetJam: block.jamTidurTarget ?? null,
    kebutuhanTeks: keb?.totalJam != null ? `${fmtAngkaAwam(keb.totalJam)} jam` : null,
    rincian,
    utangLabel: block.utang7Hari?.label ?? null,
    utangJamTeks: block.utang7Hari?.jam != null ? `${fmtDes1Id(block.utang7Hari.jam)} jam` : null,
    jalurBertahapJam: block.jamTidurBertahap ?? null,
    jamBangun: block.jamBangunRencana ?? null,
    konsistensi: kon ? {
      skorTeks: kon.skor != null ? fmtAngkaAwam(Math.round(kon.skor)) : null,
      mulaiTeks: kon.sdMulaiMenit != null ? `jam mulai tidur rata-rata meleset ${fmtAngkaAwam(Math.round(kon.sdMulaiMenit))} menit` : null,
      bangunTeks: kon.sdBangunMenit != null ? `jam bangun rata-rata meleset ${fmtAngkaAwam(Math.round(kon.sdBangunMenit))} menit` : null,
      nMalam: kon.nMalam != null ? Math.round(kon.nMalam) : null,
    } : null,
    nadir: nad ? { jam: nad.jam ?? null, bpmTeks: nad.bpm != null ? `${Math.round(nad.bpm)} kali per menit` : null } : null,
    midpoint: mid ? {
      jam: mid.jam ?? null,
      simpanganTeks: mid.simpanganMenit != null ? `rata-rata meleset ${fmtAngkaAwam(Math.round(mid.simpanganMenit))} menit dari biasanya` : null,
    } : null,
    recharge: rec ? {
      poinPerJamTeks: rec.poinPerJam != null ? `${fmtDes1Id(rec.poinPerJam)} poin per jam` : null,
      chargedTeks: rec.chargedPoin != null ? `${fmtAngkaAwam(Math.round(rec.chargedPoin))} poin terisi` : null,
      durasiTeks: rec.durasiTidurJam != null ? `dari ${fmtDes1Id(rec.durasiTidurJam)} jam tidur` : null,
    } : null,
    keyakinanTeks: labelKeyakinanAwam(block.labelKeyakinan),
    catatan: block.catatan ?? null,
  };
}
interface BriefMalamVM {
  tampil: boolean; judul: string | null;
  baris: { teks: string; sumber: string | null }[];
  targetTidur: { jam: string; sumber: string | null; bertahapJam: string | null } | null;
  persiapan: { teks: string; sumber: string | null; tanggalTeks: string | null } | null;
  catatanBahasa: string | null;
}
function briefMalamView(block: BriefMalam | null | undefined): BriefMalamVM {
  const kosong: BriefMalamVM = { tampil: false, judul: null, baris: [], targetTidur: null, persiapan: null, catatanBahasa: null };
  if (!block) return kosong;
  const baris = (block.baris ?? [])
    .filter((b): b is { teks: string; sumber: string | null } => b.teks != null)
    .map((b) => ({ teks: b.teks, sumber: b.sumber ?? null }));
  const tt = block.targetTidur ?? null;
  const pb = block.persiapanBesok ?? null;
  return {
    tampil: true,
    judul: block.judul ?? "Brief malam",
    baris,
    targetTidur: tt?.jam ? { jam: tt.jam, sumber: tt.sumber ?? null, bertahapJam: tt.jamTidurBertahap ?? null } : null,
    persiapan: pb?.teks ? { teks: pb.teks, sumber: pb.sumber ?? null, tanggalTeks: pb.tanggal ? fmtTanggalId(pb.tanggal) : null } : null,
    catatanBahasa: block.catatanBahasa ?? null,
  };
}
interface KonteksHidupVM {
  tampil: boolean;
  saranTag: string[];
  kandidatTeks: string | null;
  sinyal: string[];
  catatan: string | null;
}
function konteksHidupView(block: KonteksHidup | null | undefined): KonteksHidupVM {
  const kosong: KonteksHidupVM = { tampil: false, saranTag: [], kandidatTeks: null, sinyal: [], catatan: null };
  if (!block) return kosong;
  const saranTag = block.pemicuException?.aktif === true ? (block.pemicuException.saranTag ?? []) : [];
  const kandidatTeks = teksDariRecord(block.kandidatPulih);
  return {
    tampil: saranTag.length > 0 || kandidatTeks != null,
    saranTag,
    kandidatTeks,
    sinyal: block.pemicuException?.aktif === true ? (block.pemicuException.sinyal ?? []) : [],
    catatan: block.catatan ?? null,
  };
}
const RADAR_SINYAL_LABEL: Record<string, string> = {
  detakIstirahatNaik: "Detak istirahat naik dari kebiasaanmu",
  hrvTurun: "Daya pulih semalam (HRV) turun dari kebiasaanmu",
  napasNaik: "Napas lebih cepat dari kebiasaanmu",
  spo2Rendah: "Kadar oksigen darah semalam lebih rendah dari biasanya",
  nadirBergeserLarut: "Titik terendah detak malam bergeser lebih larut",
};
interface RadarVM {
  tampil: boolean;
  statusKata: string | null; statusKelas: "tenang" | "pantau" | "waspada" | null;
  jumlahSinyal: number | null;
  sinyalAktif: { kunci: string; label: string }[];
  konteksCatatan: string | null;
  catatan: string | null;
  catatanSidikJari: string | null;
  riwayatTotal: number | null;
}
function radarAnomaliView(block: RadarAnomali | null | undefined): RadarVM {
  const kosong: RadarVM = {
    tampil: false, statusKata: null, statusKelas: null, jumlahSinyal: null,
    sinyalAktif: [], konteksCatatan: null, catatan: null, catatanSidikJari: null, riwayatTotal: null,
  };
  if (!block) return kosong;
  const sinyalAktif = Object.entries(block.sinyal ?? {})
    .filter(([, v]) => v === true)
    .map(([kunci]) => ({ kunci, label: RADAR_SINYAL_LABEL[kunci] ?? kunci }));
  const statusKelas = block.status === "tenang" ? "tenang" : block.status === "pantau" ? "pantau" : block.status === "waspada" ? "waspada" : null;
  return {
    tampil: true,
    statusKata: block.statusLabel ?? null,
    statusKelas,
    jumlahSinyal: block.jumlahSinyalAktif ?? null,
    sinyalAktif,
    konteksCatatan: block.konteks?.catatan ?? null,
    catatan: block.catatan ?? null,
    catatanSidikJari: block.catatanSidikJari ?? null,
    riwayatTotal: block.riwayat28Hari?.totalPeringatan ?? null,
  };
}
interface KecerdasanLariSesiVM {
  tampil: boolean;
  efTeks: string | null;
  jarakTeks: string | null;
  decouplingKata: string | null; decouplingLabel: string | null; decouplingPersenTeks: string | null;
  cadencePeringatan: string | null;
  sumberSeri: boolean;
  lonjakanTerdeteksi: boolean;
  lonjakanLabel: string | null;
  lonjakanRasioTeks: string | null;
  lonjakanDasarTeks: string | null;
  jumlahLonjakan: number | null;
  jumlahSesi: number | null;
  ringkasanLonjakanTeks: string | null;
}
function kecerdasanLariSesiView(block: KecerdasanLari | null | undefined, activityId: number | null | undefined): KecerdasanLariSesiVM {
  const kosong: KecerdasanLariSesiVM = {
    tampil: false, efTeks: null, jarakTeks: null, decouplingKata: null,
    decouplingLabel: null, decouplingPersenTeks: null, cadencePeringatan: null, sumberSeri: false,
    lonjakanTerdeteksi: false, lonjakanLabel: null, lonjakanRasioTeks: null, lonjakanDasarTeks: null,
    jumlahLonjakan: null, jumlahSesi: null, ringkasanLonjakanTeks: null,
  };
  if (!block || activityId == null) return kosong;
  const sesi = (block.sesiLari ?? []).find((s) => s.activityId === activityId);
  if (!sesi) return kosong;
  const persen = sesi.decouplingPersen ?? null;
  const decouplingKata = persen == null ? null : persen <= 5 ? "Kecepatan terjaga sampai akhir" : "Melambat di paruh kedua";
  const cl = sesi.cadenceLock ?? null;
  const cadencePeringatan = cl?.kemungkinan === true
    ? (cl.label ?? "Sebagian bacaan detak sesi ini mungkin keliru mengikuti irama langkah (cadence lock), jadi detak bisa terlihat lebih tinggi dari sebenarnya.")
    : null;
  const lj = sesi.lonjakanSesi ?? null;
  const lonjakanTerdeteksi = lj?.terdeteksi === true;
  const lonjakanLabel = lonjakanTerdeteksi ? (lj?.label ?? LONJAKAN_LABEL_PERSIS) : null;
  const jumlahLonjakan = block.jumlahLonjakanSesi != null && Number.isFinite(block.jumlahLonjakanSesi) ? Math.round(block.jumlahLonjakanSesi) : null;
  const jumlahSesi = block.jumlahSesi != null && Number.isFinite(block.jumlahSesi) ? Math.round(block.jumlahSesi) : null;
  const ringkasanLonjakanTeks = jumlahLonjakan != null && jumlahLonjakan > 0
    ? jumlahSesi != null
      ? `${jumlahLonjakan} dari ${jumlahSesi} sesi lari tertandai ${LONJAKAN_LABEL_PERSIS}.`
      : `${jumlahLonjakan} sesi lari tertandai ${LONJAKAN_LABEL_PERSIS}.`
    : null;
  return {
    tampil: true,
    efTeks: sesi.ef != null ? sesi.ef.toLocaleString("id-ID", { maximumFractionDigits: 4 }) : null,
    jarakTeks: sesi.jarakM != null ? `${fmtDes1Id(sesi.jarakM / 1000)} km` : null,
    decouplingKata,
    decouplingLabel: sesi.decouplingLabel ?? null,
    decouplingPersenTeks: persen != null ? `${fmtDes1Id(persen)}%` : null,
    cadencePeringatan,
    sumberSeri: sesi.sumberSeri === true,
    lonjakanTerdeteksi,
    lonjakanLabel,
    lonjakanRasioTeks: lonjakanTerdeteksi && lj?.rasioDariTerpanjang != null ? `${fmtDes1Id(lj.rasioDariTerpanjang)}× dari lari terpanjangmu 30 hari sebelumnya` : null,
    lonjakanDasarTeks: lonjakanTerdeteksi && lj?.terpanjang30HariM != null ? `${fmtDes1Id(lj.terpanjang30HariM / 1000)} km` : null,
    jumlahLonjakan,
    jumlahSesi,
    ringkasanLonjakanTeks,
  };
}
function lonjakanSesiUntukAktivitas(block: KecerdasanLari | null | undefined, activityId: number | null | undefined): { terdeteksi: boolean; label: string | null } {
  if (!block || activityId == null) return { terdeteksi: false, label: null };
  const sesi = (block.sesiLari ?? []).find((s) => s.activityId === activityId);
  const lj = sesi?.lonjakanSesi ?? null;
  if (lj?.terdeteksi !== true) return { terdeteksi: false, label: null };
  return { terdeteksi: true, label: lj.label ?? LONJAKAN_LABEL_PERSIS };
}
// Kartu prediksi Riegel 10K DIHAPUS dari tampilan (keputusan user
// 2026-12-02 23:03): view-model riegelView & komponen kartunya tidak
// ada lagi di klien maupun server. Blok data kecerdasanLari — termasuk
// field prediksiRiegel10km — tetap diterbitkan pipeline & tersimpan
// apa adanya (penghapusan tampilan saja); bagian Kecerdasan Lari per
// sesi di detail aktivitas TIDAK ikut dihapus. Dikunci tes AG66.
interface StresResiliensiVM {
  tampil: boolean;
  kelasHari: string | null; alasanHari: string | null;
  hitungan: { label: string; jumlah: number }[];
  lag: { lagLabel: string; metrikLabel: string; arahTeks: string; spearmanTeks: string | null; keyakinanTeks: string | null }[];
  catatanLag: string | null;
  resiliensi: { rentangTeks: string; label: string | null; stresTinggi: number | null; pemulihan: number | null }[];
  catatanResiliensi: string | null;
  decay: { statusTeks: string; alasan: string | null } | null;
}
function stresResiliensiView(block: StresResiliensi | null | undefined): StresResiliensiVM {
  const kosong: StresResiliensiVM = {
    tampil: false, kelasHari: null, alasanHari: null, hitungan: [], lag: [],
    catatanLag: null, resiliensi: [], catatanResiliensi: null, decay: null,
  };
  if (!block) return kosong;
  const hitunganLabel: [string, string][] = [
    ["fisik", "Hari fisik (latihan berat)"], ["kerja/mental", "Hari kerja/mental (stres tinggi)"],
    ["campuran", "Hari campuran"], ["ringan", "Hari ringan"],
  ];
  const hitungan = hitunganLabel
    .map(([k, label]) => ({ label, jumlah: block.hitungan14Hari?.[k] ?? null }))
    .filter((h): h is { label: string; jumlah: number } => h.jumlah != null);
  const lag = (block.tabelLag ?? [])
    .filter((r) => r.metrikLabel != null)
    .map((r) => ({
      lagLabel: r.lagHari === 1 ? "Esok harinya (H+1)" : r.lagHari === 2 ? "Dua hari sesudahnya (H+2)" : `H+${r.lagHari ?? "—"}`,
      metrikLabel: r.metrikLabel as string,
      arahTeks: r.spearman == null ? "belum terhitung" : r.spearman > 0 ? "cenderung naik sesudah hari berat" : r.spearman < 0 ? "cenderung turun sesudah hari berat" : "hampir tidak berubah",
      spearmanTeks: r.spearman != null ? fmtAngkaAwam(r.spearman) : null,
      keyakinanTeks: r.labelGuardrailAwam ?? labelKeyakinanAwam(r.labelGuardrail),
    }));
  const resiliensi = (block.resiliensi4Minggu ?? []).map((w) => ({
    rentangTeks: w.dari && w.sampai ? `${fmtTanggalId(w.dari)} – ${fmtTanggalId(w.sampai)}` : "—",
    label: w.label ?? null,
    stresTinggi: w.hariStresTinggi ?? null,
    pemulihan: w.hariPemulihan ?? null,
  }));
  const decayBlok = block.stressDecayTime ?? null;
  return {
    tampil: true,
    kelasHari: block.kelasHariTarget ?? null,
    alasanHari: block.alasanHariTarget ?? null,
    hitungan,
    lag,
    catatanLag: block.catatanLag ?? null,
    resiliensi,
    catatanResiliensi: block.catatanResiliensi ?? null,
    decay: decayBlok?.status ? { statusTeks: decayBlok.status, alasan: decayBlok.alasan ?? null } : null,
  };
}
interface PetaPengaruhTidurVM {
  tampil: boolean; judul: string | null;
  bins: { label: string; nTeks: string; rhrTeks: string | null; hrvTeks: string | null; keyakinanTeks: string | null }[];
  ambangTeks: string | null;
  tahun: { status: string; alasan: string | null } | null;
  catatanBin: string | null; catatan: string | null;
}
function petaPengaruhTidurView(block: Healthspan | null | undefined): PetaPengaruhTidurVM {
  const kosong: PetaPengaruhTidurVM = {
    tampil: false, judul: null, bins: [], ambangTeks: null, tahun: null, catatanBin: null, catatan: null,
  };
  const peta = block?.petaTebingTidur ?? null;
  if (!block || !peta) return kosong;
  const bins = (peta.bins ?? [])
    .filter((b) => b.label != null)
    .map((b) => ({
      label: b.label as string,
      nTeks: b.n != null ? `dari ${Math.round(b.n)} malam` : "—",
      rhrTeks: b.medianRhrEsok != null ? `${fmtAngkaAwam(b.medianRhrEsok)} kali per menit` : null,
      hrvTeks: b.medianHrvMalamBerikutnya != null ? `${fmtAngkaAwam(b.medianHrvMalamBerikutnya)} ms` : null,
      keyakinanTeks: b.labelKeyakinanTeks ?? labelKeyakinanAwam(b.labelKeyakinan),
    }));
  const amb = peta.ambangTebing ?? null;
  const ambangTeks = amb && (amb.labelBin?.length ?? 0) >= 2 && amb.selisihMedianHrvMs != null
    ? `Perubahan paling terasa antara tidur ${amb.labelBin?.[0]} dan ${amb.labelBin?.[1]}: nilai tengah daya pulih malam berikutnya ${amb.arah === "turun" ? "turun" : "naik"} ${fmtDes1Id(amb.selisihMedianHrvMs)} ms.`
    : null;
  return {
    tampil: true,
    judul: block.judul ?? "Peta pengaruh tidur",
    bins,
    ambangTeks,
    tahun: block.tahunKeTahun?.status ? { status: block.tahunKeTahun.status, alasan: block.tahunKeTahun.alasan ?? null } : null,
    catatanBin: peta.catatanBin ?? null,
    catatan: block.catatan ?? null,
  };
}
interface RencanaAdaptifVM {
  tampil: boolean;
  hari: { namaHari: string; tanggalTeks: string; fokus: string; kategori: "Olahraga utama" | "Ringan" | "Istirahat"; alasan: string | null }[];
  aturan: string[];
  catatan: string | null; catatanBahasa: string | null;
}
function rencanaAdaptifView(block: RencanaAdaptif | null | undefined): RencanaAdaptifVM {
  const kosong: RencanaAdaptifVM = { tampil: false, hari: [], aturan: [], catatan: null, catatanBahasa: null };
  if (!block) return kosong;
  const hari = (block.hari ?? [])
    .filter((h) => h.fokus != null && h.namaHari != null)
    .map((h) => ({
      namaHari: h.namaHari as string,
      tanggalTeks: h.tanggal ? fmtTanggalId(h.tanggal) : "",
      fokus: h.fokus as string,
      kategori: (h.batasIntensitas === "istirahat" ? "Istirahat" : (h.fokus as string).startsWith("Olahraga utama") ? "Olahraga utama" : "Ringan") as "Olahraga utama" | "Ringan" | "Istirahat",
      alasan: h.alasan ?? null,
    }));
  return {
    tampil: hari.length > 0,
    hari,
    aturan: block.aturanAktif ?? [],
    catatan: block.catatan ?? null,
    catatanBahasa: block.catatanBahasa ?? null,
  };
}
// Salinan identik konstanta server (actions.ts) — label periode jujur
// dari isi PDF pipeline; dibuktikan tes AG65/AG68 di server.
// Penyegaran mesin laporan v2 (D129-G, 2026-12-03): label format PERSIS
// sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter) dan
// berkas set contoh TERBARU pipeline bertanggal 3 Des 2026 (data sampai
// 2 Des 2026; ukuran 13.796 / 22.968 / 8.378 byte; 3 / 5 / 2 halaman).
const LAPORAN_PDF_INFO = {
  format: ["Laporan 7 Hari", "Laporan Sebulan", "Ringkasan Dokter"],
  contohTanggalTeks: "3 Des 2026",
  unduhanDidukung: true,
  berkas: [
    { id: "mingguan", label: "Laporan 7 Hari", namaBerkas: "Laporan_Mingguan_2026-12-03.pdf", periodeTeks: "Pekan 26 Nov – 2 Des 2026", ukuranBytes: 13796, halaman: 3 },
    { id: "bulanan", label: "Laporan Sebulan", namaBerkas: "Laporan_Bulanan_2026-12-03.pdf", periodeTeks: "Periode 30 hari · 3 Nov – 2 Des 2026", ukuranBytes: 22968, halaman: 5 },
    { id: "dokter", label: "Ringkasan Dokter", namaBerkas: "Doctor_Brief_2026-12-03.pdf", periodeTeks: "1 Okt – 2 Des 2026 · 63 hari tercatat", ukuranBytes: 8378, halaman: 2 },
  ],
  catatan: "Laporan dibuat pipeline (report_engine.py) dari basis data kesehatanmu; berkas di sini adalah terbitan terakhir pipeline dan diperbarui saat diminta pada siklus sinkron.",
} as const;

// ---------- Gelombang agen ke-10 (D89-G..D92-G): Analisis sesudah olahraga ----------
// Salinan identik view-model di server (actions.ts — di sana dibuktikan
// tes AG43/AG44/AG45; fmtDesimal1Id server = fmtDes1Id di sini, perilaku
// sama). Narasi, alasanStatus, dan kutipan pola diteruskan APA ADANYA
// dari blok pipeline; fakta null tidak pernah dirender sebagai angka.
// SATU pengecualian tampilan (overhaul 2026-12-02, usulan 5a dokumen
// DESAIN_GLASS_OLED): tanggal mentah ISO di dalam KUTIPAN POLA tampil
// dalam format lokal "24 Nov 2026" lewat formatTanggalDalamTeks —
// berlaku pada daftar kutipan pola DAN pada narasi, karena narasi
// data nyata menyematkan kalimat kutipan pola yang sama di dalamnya
// (terbukti pada tangkapan probe detail aktivitas 10 Nov: "contoh
// tanggal: 2026-11-24, …"). Tanggal & makna sama, hanya cara
// menulisnya; selain tanggal, narasi tetap kata per kata.
const BULAN_SINGKAT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function formatTanggalDalamTeks(teks: string): string {
  return teks.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_m, y: string, mo: string, d: string) => `${Number(d)} ${BULAN_SINGKAT_ID[Number(mo) - 1] ?? ""} ${y}`);
}
type AnalisisBlok = NonNullable<Dash["analisisPascaOlahraga"]>;
type AnalisisAktivitas = AnalisisBlok["perAktivitas"][string];
const ANALISIS_BELUM_CUKUP_TEKS = "Data aktivitas ini belum cukup untuk dianalisis.";
const ANALISIS_MECHANISME_TEKS = "Analisis ini dihitung dari data yang tercatat dan diperbarui setiap kali sinkron manual dijalankan.";
interface AnalisisBarisVM { label: string; value: string }
interface AnalisisAktivitasVM {
  tampil: boolean;
  status: string | null;
  belumCukup: boolean;
  kalimatBelumCukup: string | null;
  narasi: string | null;
  alasanStatus: string[];
  intensitasLabel: string | null;
  intensitasKonteks: string | null;
  perbandinganTeks: string | null;
  malamTeks: string | null;
  ringkasanBaris: AnalisisBarisVM[];
  perbandinganBaris: AnalisisBarisVM[];
  rekorTeks: string[];
  zonaBaris: { label: string; persenTeks: string }[];
  zonaCatatan: string | null;
  esokBaris: AnalisisBarisVM[];
  pola: { id: string; kutipan: string }[];
  mekanismeTeks: string;
}
function analisisAktivitasView(entry: AnalisisAktivitas | null | undefined): AnalisisAktivitasVM {
  const kosong: AnalisisAktivitasVM = {
    tampil: false, status: null, belumCukup: false, kalimatBelumCukup: null,
    narasi: null, alasanStatus: [], intensitasLabel: null, intensitasKonteks: null,
    perbandinganTeks: null, malamTeks: null, ringkasanBaris: [], perbandinganBaris: [],
    rekorTeks: [], zonaBaris: [], zonaCatatan: null, esokBaris: [], pola: [],
    mekanismeTeks: ANALISIS_MECHANISME_TEKS,
  };
  if (!entry) return kosong;
  const status = entry.status ?? null;
  const alasanStatus = (entry.alasanStatus ?? []).filter((s) => typeof s === "string" && s.length > 0);
  if (status === "belumCukup") {
    return {
      ...kosong, tampil: true, status, belumCukup: true,
      kalimatBelumCukup: ANALISIS_BELUM_CUKUP_TEKS, alasanStatus,
    };
  }
  const fakta = entry.fakta ?? null;
  const intensitas = fakta?.intensitas ?? null;
  const pakaiSejenis = intensitas?.labelSejenis != null;
  const intensitasLabel = intensitas ? (pakaiSejenis ? intensitas.labelSejenis : intensitas.labelSemua) ?? null : null;
  const intensitasKonteks = pakaiSejenis && entry.kategoriLabel
    ? `dibanding ${entry.kategoriLabel} sebelumnya`
    : null;
  const pb = fakta?.perbandinganSejenis ?? null;
  let perbandinganTeks: string | null = null;
  if (pb?.pertamaSejenis) {
    perbandinganTeks = "Aktivitas sejenis pertama yang tercatat";
  } else if (pb && pb.jumlahSebelumnya != null && pb.nilaiTengahDurasiMenit != null) {
    perbandinganTeks = `${Math.round(pb.jumlahSebelumnya)} aktivitas sejenis sebelumnya · durasi biasanya sekitar ${Math.round(pb.nilaiTengahDurasiMenit)} menit`;
  } else if (pb && pb.jumlahSebelumnya != null) {
    perbandinganTeks = `${Math.round(pb.jumlahSebelumnya)} aktivitas sejenis sebelumnya`;
  }
  const malam = fakta?.malamBerikut ?? null;
  let malamTeks: string | null = null;
  if (malam) {
    const potongan: string[] = [];
    if (malam.tidurJam != null) potongan.push(`tidur ${fmtDes1Id(malam.tidurJam)} jam`);
    if (malam.hrv != null) potongan.push(`HRV ${Math.round(malam.hrv)}`);
    if (potongan.length) malamTeks = `Malam sesudahnya: ${potongan.join(" · ")}`;
  }
  const rk = fakta?.ringkasan ?? null;
  const ringkasanBaris: AnalisisBarisVM[] = [];
  if (rk) {
    if (rk.durasiMenit != null) ringkasanBaris.push({ label: "Durasi", value: `${Math.round(rk.durasiMenit)} menit` });
    if (rk.jarakKm != null) ringkasanBaris.push({ label: "Jarak", value: `${fmtDes1Id(rk.jarakKm)} km` });
    if (rk.detakRata != null) ringkasanBaris.push({ label: "Detak rata-rata", value: `${Math.round(rk.detakRata)} kali per menit` });
    if (rk.detakMaks != null) ringkasanBaris.push({ label: "Detak maksimum", value: `${Math.round(rk.detakMaks)} kali per menit` });
    if (rk.kalori != null) ringkasanBaris.push({ label: "Kalori", value: `${Math.round(rk.kalori).toLocaleString("id-ID")} kkal` });
    if (rk.beban != null) ringkasanBaris.push({ label: "Beban aktivitas", value: fmtDes1Id(rk.beban) });
  }
  const perbandinganBaris: AnalisisBarisVM[] = [];
  const rekorTeks: string[] = [];
  if (pb) {
    if (pb.nilaiTengahDurasiMenit != null) perbandinganBaris.push({ label: "Durasi biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDurasiMenit)} menit` });
    if (pb.nilaiTengahBeban != null) perbandinganBaris.push({ label: "Beban biasanya (sejenis)", value: fmtDes1Id(pb.nilaiTengahBeban) });
    if (pb.nilaiTengahDetakRata != null) perbandinganBaris.push({ label: "Detak rata-rata biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDetakRata)} kali per menit` });
    if (pb.selisihDurasiPersen != null) perbandinganBaris.push({ label: "Selisih durasi dari biasanya", value: `${pb.selisihDurasiPersen > 0 ? "+" : ""}${fmtDes1Id(pb.selisihDurasiPersen)}%` });
    if (pb.rekorDurasi) rekorTeks.push("Durasi terlama untuk jenis ini sejauh ini");
    if (pb.rekorBeban) rekorTeks.push("Beban terberat untuk jenis ini sejauh ini");
    if (pb.pertamaSejenis) rekorTeks.push("Aktivitas sejenis pertama yang tercatat");
  }
  const zona = fakta?.zonaDetak ?? null;
  const zonaBaris = zona
    ? zona.zona.filter((z) => z.persen != null).map((z) => ({ label: z.label ?? "", persenTeks: `${fmtDes1Id(z.persen)}%` }))
    : [];
  const zonaCatatan = zonaBaris.length
    ? "Persentase zona adalah bagian dari catatan detak selama aktivitas, bukan menit pasti."
    : null;
  const esok = fakta?.esokHari ?? null;
  const esokBaris: AnalisisBarisVM[] = [];
  if (esok) {
    if (esok.detakIstirahat != null) esokBaris.push({ label: "Detak jantung istirahat", value: `${Math.round(esok.detakIstirahat)} kali per menit` });
    if (esok.bbTertinggi != null) esokBaris.push({ label: "Body Battery tertinggi", value: `${Math.round(esok.bbTertinggi)}` });
  }
  return {
    tampil: true,
    status,
    belumCukup: false,
    kalimatBelumCukup: null,
    narasi: entry.narasi != null ? formatTanggalDalamTeks(entry.narasi) : null,
    alasanStatus,
    intensitasLabel,
    intensitasKonteks,
    perbandinganTeks,
    malamTeks,
    ringkasanBaris,
    perbandinganBaris,
    rekorTeks,
    zonaBaris,
    zonaCatatan,
    esokBaris,
    pola: (entry.polaRujukan ?? []).map((p) => ({ id: p.id, kutipan: formatTanggalDalamTeks(p.kutipan) })),
    mekanismeTeks: ANALISIS_MECHANISME_TEKS,
  };
}
interface AnalisisKeadaanInput {
  jumlahAktivitas: number;
  lengkap: number;
  sebagian: number;
  belumCukup: number;
  hariTerpindaiSampai: string | null;
  jumlahPeristiwa: number | null;
  catatanKejujuran: string | null;
}
interface AnalisisKeadaanVM {
  ringkasanTeks: string;
  pindaiTeks: string | null;
  peristiwaTeks: string | null;
  catatanKejujuran: string | null;
}
function analisisKeadaanView(keadaan: AnalisisKeadaanInput | null | undefined): AnalisisKeadaanVM | null {
  if (!keadaan) return null;
  const bagian: string[] = [];
  if (keadaan.lengkap > 0) bagian.push(`${keadaan.lengkap} lengkap`);
  if (keadaan.sebagian > 0) bagian.push(`${keadaan.sebagian} sebagian`);
  if (keadaan.belumCukup > 0) bagian.push(`${keadaan.belumCukup} belum cukup data`);
  const ringkasanTeks = `${keadaan.jumlahAktivitas} aktivitas sudah dianalisis${bagian.length ? `: ${bagian.join(", ")}` : ""}`;
  const pindaiTeks = keadaan.hariTerpindaiSampai ? `Data terpindai sampai ${fmtTanggalId(keadaan.hariTerpindaiSampai)}` : null;
  const peristiwaTeks = keadaan.jumlahPeristiwa != null ? `${keadaan.jumlahPeristiwa} peristiwa terindeks` : null;
  return {
    ringkasanTeks,
    pindaiTeks,
    peristiwaTeks,
    catatanKejujuran: keadaan.catatanKejujuran ?? null,
  };
}
type PhysicalStrain = NonNullable<Dash["physicalStrainNeuralRecovery"]>;
type StrainDay = PhysicalStrain["days"][number];
type AmbientStrain = NonNullable<Dash["ambientStrain"]>;
type AmbientCell = AmbientStrain["cells"][number];
type AmbientStatus = AmbientCell["status"];
type SportsSummary = NonNullable<Dash["sportsSummary7d"]>;
const MONTH_SHORT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function fmtTanggalId(date: string): string {
  const [y = "", m = "1", d = "1"] = date.split("-");
  const mi = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${MONTH_SHORT_ID[mi] ?? ""} ${y}`;
}
function fmtTanggalSingkatId(date: string): string {
  const [, m = "1", d = "1"] = date.split("-");
  const mi = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${MONTH_SHORT_ID[mi] ?? ""}`;
}
function fmtAcwrId(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const STRAIN_QUADRANTS = [
  { id: "PRIMED", label: "Primed", bg: "rgba(52,211,153,0.10)", color: "#34D399" },
  { id: "MECHANICAL_FATIGUE", label: "Mechanical Fatigue", bg: "rgba(56,189,248,0.10)", color: "#38BDF8" },
  { id: "NEURAL_DRAG", label: "Neural Drag", bg: "rgba(129,140,248,0.12)", color: "#818CF8" },
  { id: "REDLINE", label: "Redline", bg: "rgba(251,113,133,0.10)", color: "#FB7185" },
] as const;
type StrainQuadrant = (typeof STRAIN_QUADRANTS)[number];
// Padanan awam label kuadran (mandat user 2026-12-02): nama label
// TERKUNCI (dibuktikan AG21) TIDAK diganti — legenda di kartu
// menjelaskan artinya dalam bahasa sehari-hari, dan bahasaAwamTeks
// menyisipkan padanan yang sama dalam kurung bila labelnya muncul
// di teks bebas pipeline (mis. kalimat wawasan olahraga).
const STRAIN_QUADRANT_GLOSS: Record<string, string> = {
  PRIMED: "tubuh segar, siap beraktivitas",
  MECHANICAL_FATIGUE: "otot lelah karena beban berat, pemulihan masih baik",
  NEURAL_DRAG: "pemulihan tertinggal meski beban ringan",
  REDLINE: "beban berat dan pemulihan rendah — perlu istirahat",
};
function strainQuadrantColor(quadrant: string | null | undefined, quadrantLabel: string | null | undefined): string {
  const q = STRAIN_QUADRANTS.find((s) => s.id === quadrant) ?? STRAIN_QUADRANTS.find((s) => s.label === quadrantLabel);
  return q ? q.color : "#94a3b8";
}
const STRAIN_R_HIST = 3;
const STRAIN_R_TODAY = 4.5;
const STRAIN_LABEL_DY_ABOVE = -4;
const STRAIN_LABEL_DY_BELOW = 6.5;
interface StrainPointVM {
  date: string;
  cx: number;
  cy: number;
  r: number;
  opacity: number;
  isToday: boolean;
  color: string;
  label: string;
  labelBelow: boolean;
  labelDy: number;
}
interface StrainCardVM {
  quadrants: readonly StrainQuadrant[];
  points: StrainPointVM[];
  polyline: string;
  metaLeft: string | null;
  metaRight: string | null;
  aiPrescription: string | null;
  // Gelombang 4 butir 3: keterangan cakupan label beban + hari parsial
  // kronis untuk expander.
  cakupanTeks: string | null;
  hariParsialKronis: number | null;
}
const STRAIN_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function strainTglSingkat(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const bln = STRAIN_BULAN_SINGKAT[Number(iso.slice(5, 7)) - 1] ?? "";
  return `${Number(iso.slice(8, 10))} ${bln}`;
}
function strainCakupanTeks(block: PhysicalStrain): string | null {
  const c = block.cakupanLabel;
  if (!c?.dari || !c?.sampai) return null;
  const dari = strainTglSingkat(c.dari);
  const sampai = strainTglSingkat(c.sampai);
  if (!dari || !sampai) return null;
  // Rentang dalam bulan yang sama: "17 Nov–1 Des" hanya bila bulan
  // berbeda; bulan sama -> "17–30 Nov". Contoh terbit: 17 Nov–1 Des.
  const sampaiTeks = c.dari.slice(0, 7) === c.sampai.slice(0, 7)
    ? String(Number(c.sampai.slice(8, 10)))
    : sampai;
  return `Label beban dihitung dari data ${dari.split(" ")[0]}${c.dari.slice(0, 7) === c.sampai.slice(0, 7) ? "" : ` ${dari.split(" ")[1]}`}–${sampaiTeks}${c.dari.slice(0, 7) === c.sampai.slice(0, 7) ? ` ${sampai.split(" ")[1]}` : ""} (${c.nHariValid ?? "—"} hari)`;
}
// Aturan anti-tabrakan label: label di BAWAH titik bila y > 0,78 atau
// titik dekat salah satu label sudut kuadran (zona sudut 0,28), selain
// itu di atas titik. Label membawa halo warna dasar kartu (di komponen).
function strainLabelBelow(x: number, y: number): boolean {
  if (y > 0.78) return true;
  const nearX = x <= 0.28 || x >= 0.72;
  const nearY = y <= 0.28 || y >= 0.72;
  return nearX && nearY;
}
function strainCardView(block: PhysicalStrain | null | undefined): StrainCardVM | null {
  if (!block) return null;
  const today = block.today ?? null;
  // HANYA hari valid yang diplot (1..7 titik) — hari invalid (valid =
  // false) tidak pernah digambar, dan tidak ada titik (0,0) rekaan.
  const validDays = (block.days ?? []).filter(
    (d): d is StrainDay & { x: number; y: number } => d.valid === true && d.x != null && d.y != null && Number.isFinite(d.x) && Number.isFinite(d.y),
  );
  let plotted: (StrainDay & { x: number; y: number })[] = validDays;
  if (today && today.x != null && today.y != null && !validDays.some((d) => d.date === today.date)) {
    plotted = [...validDays, { date: today.date, x: today.x, y: today.y, quadrant: today.quadrant, quadrantLabel: today.quadrantLabel, valid: true }];
  }
  const historical = plotted.filter((d) => d.date !== today?.date);
  const points: StrainPointVM[] = plotted.map((d) => {
    const isToday = today != null && d.date === today.date;
    const hi = historical.indexOf(d);
    const opacity = isToday
      ? 1
      : historical.length <= 1
        ? 0.75
        : 0.3 + (0.45 * hi) / (historical.length - 1);
    const below = strainLabelBelow(d.x, d.y);
    return {
      date: d.date,
      cx: d.x * 100,
      cy: (1 - d.y) * 100,
      r: isToday ? STRAIN_R_TODAY : STRAIN_R_HIST,
      opacity,
      isToday,
      color: strainQuadrantColor(d.quadrant, d.quadrantLabel),
      label: isToday ? fmtTanggalSingkatId(d.date) : String(Number(d.date.slice(8, 10))),
      labelBelow: below,
      labelDy: below ? STRAIN_LABEL_DY_BELOW : STRAIN_LABEL_DY_ABOVE,
    };
  });
  return {
    quadrants: STRAIN_QUADRANTS,
    points,
    polyline: points.map((p) => `${p.cx},${p.cy}`).join(" "),
    metaLeft: today ? `${fmtTanggalId(today.date)} (Today)` : null,
    metaRight: today
      // R3 Gelombang 2 (keputusan user 2026-12-02): segmen "Sleep Debt
      // {x}h" DIHAPUS dari metadata strain — baris hanya menyisakan
      // kuadran + Beban latihan (bahasa awam untuk ACWR, mandat user
      // 2026-12-02). Satu-satunya angka hutang tidur di dashboard
      // adalah saldo peluruhan F03 di kartu "Tidur — Keteraturan &
      // Hutang". Field sleepDebtHours tetap ada di payload, tidak
      // ditampilkan di sini.
      // Gelombang 4 butir 3: acwr null -> tampilkan acwrLabel
      // ("belum cukup data") sebagai teks — BUKAN angka 1,0 dan
      // BUKAN zona "seimbang" (kontrak AG21 hanya berlaku saat
      // acwr ada).
      ? (today.acwr ?? block.acwr) != null
        ? `${today.quadrantLabel ?? "—"} • Beban latihan ${fmtAcwrId(today.acwr ?? block.acwr)}`
        : `${today.quadrantLabel ?? "—"} • ${block.acwrLabel ?? "belum cukup data"}`
      : null,
    aiPrescription: block.aiPrescription ?? null,
    cakupanTeks: strainCakupanTeks(block),
    hariParsialKronis: block.info?.hariParsialKronis ?? null,
  };
}

// Beban di luar olahraga (Gelombang 3, SPEC_UI_GELOMBANG3): kartu
// ramping dari blok ambientStrain cara-baru-1. UI TIDAK menghitung
// ulang apa pun — semua angka & teks berasal dari blok pipeline.
// Warna selalu berarti DIBANDING KEBIASAAN SENDIRI pada bagian hari
// yang sama; waktu tak teramati = tidak diketahui (abu-abu jujur,
// tanpa warna beban). Blok malam BUKAN baris grid dan TANPA warna
// beban. Salinan identik di klien; dibuktikan tes AG22.
const AMBIENT_STATUS_META: Record<AmbientStatus, { label: string; color: string }> = {
  ringan: { label: "Ringan", color: "#65a30d" },
  sedang: { label: "Sedang", color: "#d97706" },
  berat: { label: "Berat", color: "#e11d48" },
  tidak_diketahui: { label: "Tidak diketahui", color: "#64748b" },
  kemungkinan_tidak_dipakai: { label: "Kemungkinan tidak dipakai", color: "#64748b" },
  excluded: { label: "Hari latihan", color: "#64748b" },
  future: { label: "Belum terjadi", color: "#64748b" },
};
function ambientStatusMeta(status: AmbientStatus): { label: string; color: string } {
  return AMBIENT_STATUS_META[status] ?? AMBIENT_STATUS_META.tidak_diketahui;
}
function ambientCellKey(c: { date: string; block: string }): string {
  return `${c.date}|${c.block}`;
}
function ambientCellOf(block: AmbientStrain | null | undefined, weekday: number, blockId: string): AmbientCell | null {
  return block?.cells.find((c) => c.weekday === weekday && c.block === blockId) ?? null;
}
// Seleksi sel bawaan (D130-G, brief perbaikan Space audit total
// 2026-12-03): mengikuti jangkar pipeline PERSIS — dilarang logika
// seleksi lokal (sel terberat / sel berwarna pertama / sel hari ini).
// (1) defaultCell.date hadir (kontrak baru): sel pada date+block itu
// persis. (2) defaultCell tanpa date (snapshot lama): padankan
// {weekday, block} HANYA di dalam minggu blok ini, utamakan tanggal
// dinilai (ringkasanTarget.date) bila weekday-nya cocok. (3)
// defaultCell null: sel pertama pada ringkasanTarget.date. Sisa
// jalan terakhir (blok tanpa jangkar sama sekali) mempertahankan
// perilaku lama: sel non-future pertama.
function ambientDefaultCell(block: AmbientStrain | null | undefined): AmbientCell | null {
  if (!block) return null;
  const dc = block.defaultCell;
  const ringDate = block.ringkasanTarget?.date ?? null;
  if (dc) {
    if (dc.date) {
      const cell = block.cells.find((c) => c.date === dc.date && c.block === dc.block) ?? null;
      if (cell) return cell;
    } else {
      const kandidat = block.cells.filter((c) => c.weekday === dc.weekday && c.block === dc.block);
      const cell = (ringDate ? kandidat.find((c) => c.date === ringDate) : undefined) ?? ambientCellOf(block, dc.weekday, dc.block);
      if (cell && cell.status !== "future") return cell;
    }
  } else if (ringDate) {
    const cell = block.cells.find((c) => c.date === ringDate) ?? null;
    if (cell) return cell;
  }
  return block.cells.find((c) => c.status !== "future") ?? null;
}
// Format durasi Indonesia dari menit: 182 -> "3 jam 2 menit";
// 45 -> "45 menit"; 120 -> "2 jam".
function fmtDurasiMenitPanjangId(menit: number | null | undefined): string {
  if (menit == null || !Number.isFinite(menit)) return "—";
  const m = Math.round(menit);
  const j = Math.floor(m / 60);
  const sisa = m % 60;
  if (j > 0 && sisa > 0) return `${j} jam ${sisa} menit`;
  if (j > 0) return `${j} jam`;
  return `${sisa} menit`;
}
// Total menit satu bagian hari dari rentangnya ("06:00–11:00" -> 300).
// Dipakai HANYA untuk baris cakupan detail sel ("dari {total} menit
// bagian ini") — total dihitung dari rentang blok terbit, bukan dari
// data mentah.
function ambientBlockTotalMenit(range: string | null | undefined): number | null {
  if (!range) return null;
  const m = range.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const a = Number(m[1]) * 60 + Number(m[2]);
  const b = Number(m[3]) * 60 + Number(m[4]);
  return b > a ? b - a : null;
}
interface AmbientCellVM {
  key: string;
  date: string;
  weekday: number;
  weekdayLabel: string;
  block: string;
  blockLabel: string;
  range: string;
  status: AmbientStatus;
  statusLabel: string;
  statusColor: string;
  putusPutus: boolean;
  interactive: boolean;
  cell: AmbientCell;
}
interface AmbientDetailVM {
  judul: string;
  statusLabel: string | null;
  bebanTeks: string | null;
  cakupanTeks: string | null;
  dugaanTeks: string | null;
  pesanKhusus: string | null;
  // D127-G: catatan "belum terbit" sel hari berjalan (null bila
  // field absen/kosong — hari lampau tidak berubah tampilannya).
  catatanTerbit: string | null;
}
interface AmbientCardVM {
  judul: string;
  target: string | null;
  // D130-G: tanggal judul kartu = ringkasanTarget.date (tanggal
  // yang DINILAI), bukan tanggal run/target; fallback target blok
  // untuk snapshot tanpa ringkasan.
  tanggalJudul: string | null;
  statusLabel: string | null;
  status: string | null;
  statusColor: string | null;
  bebanTeks: string | null;
  teksCakupan: string | null;
  // D127-G: catatan "belum terbit" ringkasan hari berjalan (null
  // bila field absen/kosong).
  catatanTerbit: string | null;
  // D130-G: catatan pergeseran tanggal dinilai, kata per kata dari
  // pipeline (null bila field absen/kosong — tanpa parafrase).
  catatanTarget: string | null;
  dugaanTeks: string | null;
  kalibrasiCatatan: string | null;
  // D130-G: kepala kolom memuat tanggal per kolom (tanggalAngka =
  // angka tanggal, mis. "2") + penanda kolom tanggal dinilai.
  columns: { date: string; weekdayLabel: string; tanggalAngka: string; dinilai: boolean }[];
  rows: { blockId: string; blockLabel: string; range: string; cells: AmbientCellVM[] }[];
  cellsInOrder: AmbientCellVM[];
  defaultKey: string | null;
  malamJudul: string;
  malamTeks: string | null;
  malamDugaanTeks: string | null;
  aiInsight: string | null;
}
function ambientCellVM(cell: AmbientCell): AmbientCellVM {
  const meta = ambientStatusMeta(cell.status);
  return {
    key: ambientCellKey(cell),
    date: cell.date,
    weekday: cell.weekday,
    weekdayLabel: cell.weekdayLabel,
    block: cell.block,
    blockLabel: cell.blockLabel,
    range: cell.range,
    status: cell.status,
    statusLabel: cell.statusLabel ?? meta.label,
    statusColor: meta.color,
    putusPutus: cell.status === "kemungkinan_tidak_dipakai",
    interactive: cell.status !== "future",
    cell,
  };
}
// Detail sel terpilih (SPEC Gelombang 3 Bagian 3): statusLabel + beban
// 1 desimal format Indonesia + baris cakupan dari menit-menitnya +
// baris dugaan bila ada. Sel tidak_diketahui & kemungkinan_tidak_dipakai
// menampilkan teks persis tanpa angka beban.
function ambientCellDetail(cell: AmbientCell | null | undefined): AmbientDetailVM | null {
  if (!cell) return null;
  // D130-G: judul rincian menyebut TANGGAL LENGKAP sel terpilih
  // (mis. "Sel, 1 Des 2026 • Siang (11:00–14:00)") — bukan hanya
  // nama hari — supaya hari milik angka yang dibaca tidak ambigu.
  const judul = `${cell.weekdayLabel}, ${fmtTanggalId(cell.date)} • ${cell.blockLabel} (${cell.range})`;
  // D127-G: catatan terbit hanya diteruskan bila ada & tidak kosong.
  const catatanTerbit = cell.catatanTerbit && cell.catatanTerbit.trim() ? cell.catatanTerbit : null;
  if (cell.status === "tidak_diketahui") {
    return { judul, statusLabel: null, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: "Belum cukup teramati untuk dinilai.", catatanTerbit };
  }
  if (cell.status === "kemungkinan_tidak_dipakai") {
    return { judul, statusLabel: null, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: "Kemungkinan jam tidak dipakai pada bagian ini.", catatanTerbit };
  }
  if (cell.status === "future" || cell.status === "excluded") {
    return { judul, statusLabel: cell.statusLabel ?? ambientStatusMeta(cell.status).label, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: null, catatanTerbit };
  }
  const total = ambientBlockTotalMenit(cell.range);
  const cakupanTeks = cell.menitTeramati != null
    ? `Teramati ${Math.round(cell.menitTeramati)} menit dari ${total ?? "—"} menit bagian ini; ${cell.menitTidakDiketahui != null ? Math.round(cell.menitTidakDiketahui) : "—"} menit tidak diketahui.`
    : null;
  const dugaanTeks = (cell.menitDugaanAktivitas ?? 0) > 0
    ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(cell.menitDugaanAktivitas)} — tidak ikut dinilai sebagai beban biasa.`
    : null;
  return {
    judul,
    statusLabel: cell.statusLabel ?? ambientStatusMeta(cell.status).label,
    bebanTeks: cell.beban != null ? fmtDes1Id(cell.beban) : null,
    cakupanTeks,
    dugaanTeks,
    pesanKhusus: null,
    catatanTerbit,
  };
}
function ambientCardView(block: AmbientStrain | null | undefined): AmbientCardVM | null {
  if (!block) return null;
  const blockDefs = block.blocks.length
    ? block.blocks
    : [
        { id: "pagi", label: "Pagi", range: "06:00–11:00" },
        { id: "siang", label: "Siang", range: "11:00–14:00" },
        { id: "sore", label: "Sore", range: "14:00–17:30" },
      ];
  const firstBlockId = blockDefs[0]?.id ?? "pagi";
  const ring = block.ringkasanTarget ?? null;
  const tanggalDinilai = ring?.date ?? null;
  const columns = block.cells
    .filter((c) => c.block === firstBlockId)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((c) => ({
      date: c.date,
      weekdayLabel: c.weekdayLabel,
      tanggalAngka: String(Number(c.date.slice(8, 10))),
      dinilai: tanggalDinilai != null && c.date === tanggalDinilai,
    }));
  const rows = blockDefs.map((b) => ({
    blockId: b.id,
    blockLabel: b.label,
    range: b.range,
    cells: columns
      .map((col) => block.cells.find((c) => c.date === col.date && c.block === b.id) ?? null)
      .filter((c): c is AmbientCell => c != null)
      .map(ambientCellVM),
  }));
  const def = ambientDefaultCell(block);
  const malam = block.malam ?? null;
  return {
    judul: "Beban di luar olahraga",
    target: block.target ?? null,
    tanggalJudul: tanggalDinilai ?? block.target ?? null,
    statusLabel: ring?.statusLabel ?? null,
    status: ring?.status ?? null,
    statusColor: ring?.status ? ambientStatusMeta(ring.status as AmbientStatus).color : null,
    bebanTeks: ring?.beban != null ? fmtDes1Id(ring.beban) : null,
    teksCakupan: ring?.teksCakupan ?? null,
    catatanTerbit: ring?.catatanTerbit && ring.catatanTerbit.trim() ? ring.catatanTerbit : null,
    catatanTarget: ring?.catatanTarget && ring.catatanTarget.trim() ? ring.catatanTarget : null,
    dugaanTeks: (ring?.menitDugaanAktivitas ?? 0) > 0
      ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(ring?.menitDugaanAktivitas)} — tidak ikut dinilai sebagai beban biasa.`
      : null,
    kalibrasiCatatan: block.kalibrasi?.catatan ?? null,
    columns,
    rows,
    cellsInOrder: rows.flatMap((r) => r.cells),
    defaultKey: def ? ambientCellKey(def) : null,
    malamJudul: "Malam (17:30–22:30) — pola pakai",
    malamTeks: malam?.teks ?? null,
    malamDugaanTeks: (malam?.menitDugaanAktivitas ?? 0) > 0
      ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(malam?.menitDugaanAktivitas)} pada malam ini.`
      : null,
    aiInsight: block.aiInsight ?? null,
  };
}
// ---------- Step v1.0: view-model kartu Aktivitas Olahraga 7 hari ----------
// Salinan identik di klien; dibuktikan tes AG24. View-model hanya
// memformat angka pipeline (durasi jam/menit, jarak koma desimal
// Indonesia) dan menyusun teks chip per cabang — urutan sesi = urutan
// payload (terbaru di atas, dari pipeline). Kartu TERLIPAT secara
// default dengan footer AI INSIGHT selalu terlihat.
function fmtDurasiMenitId(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || !Number.isFinite(totalMinutes)) return "—";
  const m = Math.round(totalMinutes);
  const h = Math.floor(m / 60);
  const sisa = m % 60;
  if (h > 0) return sisa > 0 ? `${h}j ${sisa}m` : `${h}j`;
  return `${sisa} mnt`;
}
function fmtKmDesimalId(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return "—";
  return `${km.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`;
}
// Hotfix v1.0.1 (A5): chip ringkasan dibangun dari DAFTAR AKTIVITAS —
// nama aktivitas ASLI Garmin + hari singkat ("Banyumas Running • Jum",
// "Tennis • Sel"), BUKAN chip kategori generik bySport. Bila sesi > 4,
// tampil SPORTS_MAX_CHIPS aktivitas TERBARU + 1 chip ringkasan
// "+N lainnya" (summary=true); panel ekspansi tetap memuat semua sesi.
interface SportsChipVM { sportKey: string; text: string; summary: boolean }
const SPORTS_MAX_CHIPS = 4;
// Hari singkat dari dateLabel aktivitas ("Jum, 28 Nov" → "Jum").
function sportsDayShort(dateLabel: string | null | undefined): string | null {
  if (!dateLabel) return null;
  const head = dateLabel.split(",")[0]?.trim() ?? "";
  return head.length ? head : null;
}
interface SportsActivityVM {
  id: number | string;
  sportKey: string;
  title: string | null;
  dateLabel: string | null;
  timeRange: string | null;
  durationTeks: string;
  distanceKm: number | null;
  distanceTeks: string | null;
  avgPace: string | null;
  avgHr: number | null;
  maxHr: number | null;
  // Lebar mini-bar zona HR (persen apa adanya dari pipeline); null bila
  // hrZonesPct null → bar disembunyikan.
  zoneWidths: [number, number, number, number, number] | null;
}
interface SportsSummaryCardVM {
  totalSessions: number | null;
  totalDurationTeks: string;
  totalDistanceTeks: string;
  chips: SportsChipVM[];
  activities: SportsActivityVM[];
  aiInsight: string | null;
  collapsedByDefault: true;
}
function sportsSummaryCardView(block: SportsSummary | null | undefined): SportsSummaryCardVM | null {
  if (!block) return null;
  const acts = block.activities ?? [];
  const chipOf = (a: (typeof acts)[number]): SportsChipVM => {
    const day = sportsDayShort(a.dateLabel);
    const title = (a.title ?? "").trim() || "Aktivitas";
    return { sportKey: a.sportKey, text: day ? `${title} • ${day}` : title, summary: false };
  };
  const chips: SportsChipVM[] = acts.length > SPORTS_MAX_CHIPS
    ? [...acts.slice(0, SPORTS_MAX_CHIPS).map(chipOf), { sportKey: "lainnya", text: `+${acts.length - SPORTS_MAX_CHIPS} lainnya`, summary: true }]
    : acts.map(chipOf);
  const activities: SportsActivityVM[] = (block.activities ?? []).map((a) => {
    const z = a.hrZonesPct;
    const zoneWidths: SportsActivityVM["zoneWidths"] = z
      ? [z.z1 ?? 0, z.z2 ?? 0, z.z3 ?? 0, z.z4 ?? 0, z.z5 ?? 0]
      : null;
    return {
      id: a.id,
      sportKey: a.sportKey,
      title: a.title ?? null,
      dateLabel: a.dateLabel ?? null,
      timeRange: a.timeRange ?? null,
      durationTeks: fmtDurasiMenitId(a.durationMinutes),
      distanceKm: a.distanceKm ?? null,
      distanceTeks: a.distanceKm != null ? fmtKmDesimalId(a.distanceKm) : null,
      avgPace: a.avgPace ?? null,
      avgHr: a.avgHr ?? null,
      maxHr: a.maxHr ?? null,
      zoneWidths,
    };
  });
  return {
    totalSessions: block.totalSessions ?? null,
    totalDurationTeks: fmtDurasiMenitId(block.totalDurationMinutes),
    totalDistanceTeks: fmtKmDesimalId(block.totalDistanceKm),
    chips,
    activities,
    aiInsight: block.aiInsight ?? null,
    collapsedByDefault: true,
  };
}

// ---------- Step v1.0: model cangkang aplikasi (dock, status sync, Diagnostik) ----------
// Konstanta + fungsi MURNI yang dipakai klien untuk dock navigasi 5
// item, baris status sync ringkas, dan menu Diagnostik bersih; salinan
// identik di klien, dibuktikan tes AG25. Tidak ada emoji di label mana
// pun — ikon dirujuk dengan NAMA komponen Lucide.
const NAV_DOCK_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "LayoutGrid" },
  { id: "tren", label: "Tren & Aktivitas", icon: "Activity" },
  { id: "chat", label: "Tanya AI", icon: "Sparkles" },
  { id: "jurnal", label: "Jurnal", icon: "BookOpen" },
  { id: "lainnya", label: "Lainnya", icon: "SlidersHorizontal" },
] as const;
const NAV_DOCK_CLASS = "sticky top-2 z-30 grid grid-cols-5 gap-1 rounded-2xl bg-[#020617]/90 border border-white/20 p-1 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px] md:max-w-2xl";
const NAV_ACTIVE_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";
const NAV_ACTIVE_ICON_CLASS = "text-[#0f172a]";

// ---------- Overhaul Glassmorphism + Dark Mode (OLED) — perintah user
// 2026-12-02; dokumen resmi garmin_base_graph/docs/DESAIN_GLASS_OLED.md
// ----------
// Token tema (bukti kontras ≥4,5:1 dihitung dari nilai-nilai ini —
// jangan diganti di luar token). Salinan identik di server; dikunci
// tes AG55. Kelas dock di atas memakai token kaca pekat yang sama
// (bg-[#020617]/90 = isi rgba(2,6,23,0.90), border-white/20 =
// rgba(255,255,255,0.20), backdrop-blur-[20px]); tab aktif memakai
// isian aksen #22C55E dengan teks gelap #0F172A (teks putih di atas
// aksen hanya 2,28:1 — GAGAL).
// REVISI "KACA TERLIHAT" (perintah user 2026-12-02 11:50, contoh rasa
// visual uupm.cc): ronde sebelumnya membuktikan kaca 0,82 di atas
// hitam polos LULUS kontras tetapi efek kacanya TIDAK TERLIHAT (kartu
// terbaca blok gelap pekat — tidak ada cahaya di belakang kaca untuk
// diburamkan/ditembus). Revisi ini: (1) latar halaman membawa pendar
// gradien kalem (token gradien* di bawah; kelas .latar-glow di
// theme.css); (2) isi kartu turun ke 0,55 + garis tepi 0,26 + kilau
// tepi atas pada bayangan, supaya tembus cahaya & blur sungguh
// terasa; (3) kontras DIBUKTIKAN ULANG dengan skrip sampel geometri
// gradien (grid 200×200, portrait HP + desktop).
// REVISI "GRADIEN LEBIH KAYA" (perintah user 2026-12-02 12:03: "Buat
// warna gradient lebih banyak, warnanya tetap harmonis dan elegan
// seperti contoh"): pendar diperbanyak dari 4 menjadi 8 lapis —
// keluarga dingin biru 0,42 → indigo 0,22 (BARU) → ungu violet 0,13
// (BARU) → langit 0,16 → teal 0,10 (BARU) → hijau 0,12, diseimbangkan
// aksen hangat amber 0,34 di kanan bawah + mawar 0,08 (BARU) sangat
// redup di kiri bawah. Sampel geometri ulang atas 8 lapis: titik
// latar paling terang hanya lum 0,019 (#132548, tumpang tindih
// biru+indigo+langit) sehingga semua teks tetap ≥4,5:1 — terburuk
// kartu 0,55: utama 15,95 · sekunder 6,51 · prioritas 6,20; teks
// langsung di atas gradien: sekunder 5,90 · prioritas 5,62. Elemen lengket (dock,
// Kembali, komposer chat) tetap kaca PEKAT 0,90 sesuai aturan elemen
// lengket dokumen desain Bagian 3.5 — di belakangnya bisa ada isi
// terang bergerak (peta rute, gelembung aksen), jadi set latar ujinya
// tetap memuat terang terburuk #9CA3AF (sekunder pekat 7,03:1).
export const TEMA_GLASS_OLED = {
  latarDasar: "#000000",
  kartuIsi: "rgba(15, 23, 42, 0.55)",
  kartuBlurPx: 16,
  kartuBorder: "rgba(255, 255, 255, 0.26)",
  kartuBayangan: "inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 32px rgba(0, 0, 0, 0.45)",
  kartuRadiusPx: 16,
  pekatIsi: "rgba(2, 6, 23, 0.90)",
  pekatBlurPx: 20,
  gradienBiru: "rgba(37, 99, 235, 0.42)",
  gradienIndigo: "rgba(99, 102, 241, 0.22)",
  gradienLangit: "rgba(56, 189, 248, 0.16)",
  gradienUngu: "rgba(139, 92, 246, 0.13)",
  gradienHijau: "rgba(34, 197, 94, 0.12)",
  gradienTeal: "rgba(45, 212, 191, 0.10)",
  gradienMawar: "rgba(244, 114, 182, 0.08)",
  gradienAmber: "rgba(217, 119, 6, 0.34)",
  teksUtama: "#F8FAFC",
  teksSekunder: "#94A3B8",
  aksen: "#22C55E",
  teksDiAksen: "#0F172A",
  statusBaik: "#A3E635",
  statusPerhatian: "#FBBF24",
  statusPrioritas: "#FB7185",
  seriUtama: "#38BDF8",
  seriKedua: "#A78BFA",
  seriPembanding: "#FBBF24",
} as const;
// Kontrol "Kembali" lengket di halaman detail aktivitas (usulan 5b
// dokumen desain): kaca pekat + sasaran sentuh ≥44px, selalu terjangkau
// tanpa menggulir ke atas; isi halaman mengalir di bawahnya dengan
// jarak penyeimbang dari susunan lengket itu sendiri.
const KEMBALI_LENGKET_CLASS = "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-[#020617]/90 px-4 py-2 text-sm font-semibold text-[#f8fafc] shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px]";
// Label saklar Tren utuh (usulan 5c dokumen desain): nilai internal
// tetap "7H"/"14H" (kontrak model Tren AG25/AG48 tidak berubah); yang
// tampil ke user adalah label utuh satu baris (whitespace-nowrap).
const TREN_RANGE_LABELS: Record<"7H" | "14H", string> = { "7H": "7 hari", "14H": "14 hari" };
const TREN_SAKLAR_AKTIF_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";
// Kepadatan Data-Dense Dashboard (arahan tambahan user 2026-12-02 11:38,
// dari skill UI/UX Pro Max --domain style "data-dense dashboard"):
// direkonsiliasi dengan pagar proyek — kepadatan dicapai lewat jarak &
// susunan panel (gap grid 8px, padding kartu 12px, skala jarak
// 8/12/16/24/32px, grid ringkasan melebar ke 3–4 kolom desktop), BUKAN
// dengan mengecilkan kontrol (sasaran sentuh tetap ≥44px, jarak antar
// kontrol ≥8px) atau teks (isi ≥14px, label kecil pendukung ≥12px).
// Salinan identik di server; dikunci tes AG55.
export const KEPADATAN_DATA_DENSE = {
  gapGridPx: 8,
  paddingKartuPx: 12,
  skalaJarakPx: [8, 12, 16, 24, 32],
  lantaiLabelPx: 12,
  lantaiTeksIsiPx: 14,
  sasaranSentuhPx: 44,
} as const;
// Audit UX keterbacaan 2026-12-02 23:03 (perbaikan presentasi murni,
// salinan identik di server; dikunci tes AG66):
// (1) tombol "Lihat detail" kartu Wawasan menempel di dasar kartu
//     (mt-auto + jarak atas lewat pt-3) supaya sejajar antar kartu
//     satu baris grid walau tinggi isi berbeda-beda;
// (2) susunan cincin langkah + ringkasan pada kartu Ringkasan Hari
//     Ini BERTUMPUK vertikal di layar HP (flex-col) dan baru
//     berdampingan mulai sm — di 390px kolom teks sempit ±200px
//     membuat baris aktivitas & angka berdesakan; bertumpuk memberi
//     teks lebar penuh. Angka, label, & isi tidak berubah.
const WAWASAN_TOMBOL_DETAIL_CLASS = "mt-auto inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-1 pt-3 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";
const RINGKASAN_HARI_INI_LAYOUT_CLASS = "mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5";
// Hitung kontras WCAG 2.1 dari token (port dari kontras_glass_oled.py):
// warna efektif kaca = campuran isi kaca di atas latar menurut
// kepekatannya (alpha-compositing), lalu rasio kontras teks di atasnya.
function temaParseWarna(w: string): { r: number; g: number; b: number; a: number } {
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(w);
  if (rgba) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] != null ? Number(rgba[4]) : 1 };
  const hex = w.replace("#", "");
  return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a: 1 };
}
function temaCampurDiAtas(isi: string, latarHex: string): { r: number; g: number; b: number } {
  const f = temaParseWarna(isi);
  const b = temaParseWarna(latarHex);
  return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a) };
}
function temaLuminansi(c: { r: number; g: number; b: number }): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}
function temaRasioKontras(teksHex: string, latarRgb: { r: number; g: number; b: number }): number {
  const lt = temaLuminansi(temaParseWarna(teksHex));
  const lb = temaLuminansi(latarRgb);
  return (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
}
// Latar nyata di belakang KACA KARTU (revisi "kaca terlihat" +
// "gradien lebih kaya"): hitam OLED + titik-titik puncak pendar
// gradien .latar-glow (8 lapis) hasil sampel geometri skrip — titik
// paling terang #132548 lum 0,019 (tumpang tindih biru+indigo+langit
// kanan atas), puncak biru #0C214F, puncak indigo #172046, puncak
// langit #122540, sudut amber #381F02, puncak ungu #120C20, puncak
// hijau #071717, puncak teal #071719, puncak mawar #14090F. Kartu
// mengalir di dalam halaman sehingga di belakangnya hanya ada latar
// berpendar ini — bukan isi terang.
const TEMA_LATAR_UJI = ["#000000", "#132548", "#0C214F", "#172046", "#122540", "#381F02", "#120C20", "#071717", "#071719", "#14090F"] as const;
// Latar di belakang elemen KACA PEKAT lengket: set gradien yang sama
// DITAMBAH isi gelap & terang terburuk #9CA3AF, karena di belakang
// elemen lengket bergulir isi aplikasi yang bisa terang (peta rute,
// gelembung chat aksen) — warisan set uji dokumen desain Bagian 4.
export const TEMA_LATAR_UJI_PEKAT = [...TEMA_LATAR_UJI, "#111827", "#9CA3AF"] as const;
export function temaKontrasTerburuk(teksHex: string, isiKaca: string, latarUji: readonly string[] = TEMA_LATAR_UJI): number {
  return Math.min(...latarUji.map((latar) => temaRasioKontras(teksHex, temaCampurDiAtas(isiKaca, latar))));
}

// ---------- Sapuan penjelasan jargon (mandat user 2026-12-02 09:17) ----------
// Glosarium terpusat "Arti istilah": setiap istilah teknis yang tampil
// ke user ditemani penjelasan bahasa awam 1–2 kalimat, dikelompokkan
// per tema. Nama istilah yang TERKUNCI tes (label skenario, label F04
// kata-per-kata, judul F01) TIDAK diganti di sini — glosarium hanya
// menambah penjelasan di samping nama aslinya. Salinan identik di
// klien & server; dibuktikan tes AG50.
interface GlosariumIstilah {
  kata: string;
  arti: string;
}
interface GlosariumKelompok {
  tema: string;
  istilah: GlosariumIstilah[];
}
const GLOSARIUM: GlosariumKelompok[] = [
  {
    tema: "Tubuh & pemulihan",
    istilah: [
      { kata: "Body Battery", arti: "Perkiraan cadangan energi tubuhmu menurut Garmin, dari 0 (habis) sampai 100 (penuh). Angkanya naik saat kamu tidur dan beristirahat, lalu turun saat beraktivitas dan saat tubuh tegang." },
      { kata: "HRV (variasi detak jantung)", arti: "Selisih waktu yang sangat kecil di antara detak jantung yang berurutan, diukur dalam milidetik (ms) terutama saat tidur. HRV yang stabil atau lebih tinggi dari kebiasaanmu umumnya tanda tubuhmu pulih dengan baik." },
      { kata: "Detak jantung istirahat", arti: "Detak jantungmu saat tubuh benar-benar beristirahat, biasanya terukur saat tidur atau tepat setelah bangun. Angka yang stabil atau menurun perlahan dari waktu ke waktu umumnya tanda kebugaran jantung membaik." },
      { kata: "Skor tidur", arti: "Nilai 0 sampai 100 dari Garmin untuk kualitas tidur semalam, dihitung dari lama tidur dan tahap-tahapnya. Makin tinggi makin baik — ini penilaian Garmin, bukan vonis medis." },
      { kata: "Stres (skor Garmin)", arti: "Perkiraan ketegangan tubuh dari 0 sampai 100 yang dihitung Garmin dari pola detak jantungmu sepanjang hari. Skor ini mengukur beban tubuh, bukan perasaan — hari yang sibuk secara fisik pun bisa terbaca tinggi." },
      { kata: "Respirasi (napas)", arti: "Jumlah napasmu per menit, dicatat terpisah untuk saat tidur dan saat bangun. Perubahan yang besar dari kebiasaanmu bisa menjadi tanda tubuh sedang kurang fit." },
      { kata: "SpO2 (kadar oksigen darah)", arti: "Perkiraan persen oksigen yang dibawa darahmu, terukur saat tidur. Nilai yang jauh di bawah kebiasaanmu beberapa malam berturut-turut layak diperhatikan." },
      { kata: "Skor kesiapan", arti: "Nilai 0 sampai 100 yang merangkum seberapa siap tubuhmu beraktivitas hari ini, dihitung terbuka dari daya pulih semalam, detak istirahat, tidur, beban latihan, dan napas — semuanya dibanding kebiasaanmu sendiri. Ini hitungan pribadi aplikasi ini, bukan skor Garmin dan bukan penilaian medis." },
      { kata: "Radar kondisi tubuh", arti: "Pemantau harian yang menandai bila beberapa tanda tubuhmu — detak istirahat, daya pulih, napas, oksigen darah, dan titik terendah detak malam — bergeser bersama dari kebiasaanmu. Statusnya Tenang, Pantau, atau Waspada; ini penanda untuk memperhatikan, bukan diagnosis." },
    ],
  },
  {
    tema: "Tidur & kebiasaanmu",
    istilah: [
      { kata: "Hutang tidur", arti: "Perkiraan tidur yang kurang dan menumpuk dari malam-malam sebelumnya, yang berkurang perlahan setiap kamu tidur cukup. Ini hitungan perkiraan dari data tidurmu, jadi tampil juga sebagai rentang — bukan angka pasti." },
      { kata: "Kebiasaanmu (rentang normal)", arti: "Rentang angka yang biasa kamu alami, dihitung dari datamu sendiri selama 28 hari terakhir. Kata 'di atas kebiasaanmu' atau 'di bawah kebiasaanmu' selalu membandingkan dengan rentang ini, bukan dengan angka orang lain." },
      { kata: "Kalibrasi", arti: "Masa awal pengumpulan data sebelum aplikasi berani membandingkan angkamu dengan kebiasaanmu sendiri. Selama kalibrasi, kartu menulis 'masih mengumpulkan data' dan belum memberi penilaian." },
      { kata: "Deviasi", arti: "Seberapa jauh angka hari ini menyimpang dari kebiasaanmu sendiri. Kartu 'Deviasi dari kebiasaan Anda' merangkum beberapa tanda tubuh sekaligus untuk menunjukkan sisi apa yang hari ini tidak biasa." },
      { kata: "Penanda", arti: "Tanda kecil pada data yang menunjukkan ada hal yang perlu dilihat lebih dekat — misalnya data belum lengkap atau sebuah nilai menyimpang dari kebiasaanmu. Penanda adalah alasan untuk memeriksa, bukan kesimpulan." },
      { kata: "Penanda deviasi", arti: "Penanda yang menyala bila beberapa tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik beberapa hari berturut-turut. Bila tidak menyala, artinya tidak ada penyimpangan berarti yang terpantau hari ini." },
      { kata: "Suhu luar", arti: "Suhu udara di luar rumah pada malam hari, diambil dari data cuaca untuk wilayahmu dan dipakai sebagai perkiraan kasar keadaan malam itu. Ini suhu di luar rumah dari data cuaca — bukan suhu kamarmu yang terukur langsung." },
      { kata: "Jam kopi terakhir", arti: "Jam paling lambat yang disarankan untuk minum kopi terakhir pada hari itu, dihitung mundur dari target jam tidurmu. Lewat dari jam itu, kafein masih bisa memangkas tidurmu lebih dari satu jam walau kamu tidak merasa terganggu." },
      { kata: "Titik terendah detak malam", arti: "Jam saat detak jantungmu mencapai titik paling rendah selama tidur semalam. Bila titik ini bergeser jauh lebih larut dari biasanya beberapa malam berturut-turut, itu salah satu tanda tubuh yang dipantau radar kondisi tubuh." },
      { kata: "Titik tengah tidur", arti: "Jam yang berada tepat di tengah antara kamu mulai tidur dan bangun. Titik tengah yang stabil dari malam ke malam menandakan jadwal tidur yang teratur." },
      { kata: "Laju isi ulang", arti: "Seberapa cepat Body Battery-mu terisi selama tidur, dalam poin per jam tidur. Tidur yang memulihkan biasanya mengisi lebih cepat daripada tidur yang gelisah." },
      { kata: "Kandidat pulih", arti: "Saran otomatis untuk menandai catatan sakit atau cedera di Jurnalmu sebagai sudah pulih, muncul bila tanda tubuhmu dua hari berturut-turut sudah kembali seperti biasanya. Saran ini tidak menutup catatan apa pun tanpa keputusanmu." },
      { kata: "Pemicu luar biasa", arti: "Hari yang angkanya jauh menyimpang dari kebiasaanmu tanpa sebab yang jelas dari data — misalnya daya pulih anjlok padahal tidak ada olahraga berat. Hanya pada hari seperti ini aplikasi menanyakan konteks hidupmu, menggantikan isian harian." },
    ],
  },
  {
    tema: "Aktivitas & beban",
    istilah: [
      { kata: "Zona detak", arti: "Pembagian tingkat usaha jantung selama olahraga menjadi 5 tingkat: Zona 1 paling ringan (seperti pemanasan) sampai Zona 5 paling berat (usaha maksimal). Persentase zona menunjukkan seberapa lama detakmu berada di tiap tingkat selama aktivitas itu." },
      { kata: "Beban aktivitas", arti: "Skor seberapa berat satu sesi olahraga bagi tubuhmu, dihitung dari lamanya sesi dan detak jantung selama sesi itu. Makin besar angkanya, makin berat sesi tersebut." },
      { kata: "Beban latihan", arti: "Perbandingan beban latihanmu 7 hari terakhir terhadap 28 hari terakhir. Nilai sekitar 1,0 berarti seimbang; jauh di atas itu berarti ada lonjakan yang membuat tubuh rawan kelelahan." },
      { kata: "Beban di luar olahraga", arti: "Perkiraan beban tubuh dari kegiatan di luar sesi olahraga yang tercatat — misalnya pekerjaan fisik, banyak naik-turun tangga, atau hari yang sangat aktif. Diperkirakan dari pola detak dan baterai tubuhmu di luar jam olahraga." },
      { kata: "TRIMP", arti: "Ukuran beban latihan yang dihitung dari detak jantung selama sesi: makin lama dan makin tinggi detaknya, makin besar nilainya. Ukuran ini memungkinkan beban lari, tenis, dan olahraga lain dibandingkan dalam satu angka yang sama." },
      { kata: "Beban 7 hari", arti: "Rata-rata beban latihanmu selama 7 hari terakhir — gambaran kelelahan yang sedang menumpuk saat ini. Di rumus asalnya disebut ATL; di aplikasi ini tampil dengan nama awamnya." },
      { kata: "Kebugaran dasar", arti: "Rata-rata beban latihanmu selama 42 hari terakhir — gambaran kebugaran dasar yang sudah terbangun pelan-pelan. Di rumus asalnya disebut CTL; di aplikasi ini tampil dengan nama awamnya." },
      { kata: "Form (kesegaran)", arti: "Selisih kebugaran dasar 42 hari dikurangi beban 7 hari: positif berarti kamu segar, negatif berarti lelah sedang menumpuk. Kata yang tampil mengikuti tandanya — Segar, Seimbang, atau Lelah menumpuk." },
      { kata: "EF (efisiensi lari)", arti: "Seberapa banyak kecepatan yang kamu dapat untuk setiap detak jantung saat lari. EF yang naik perlahan pada rute dan alat yang sama biasanya tanda kebugaran lari membaik." },
      { kata: "Penurunan irama paruh kedua", arti: "Seberapa banyak irama lari menurun di paruh kedua sesi dibanding paruh pertama, untuk detak yang sama. Penurunan kecil berarti kecepatanmu terjaga sampai akhir; penurunan besar berarti kamu melambat di paruh kedua." },
      { kata: "Perkiraan Riegel", arti: "Perkiraan waktu tempuh lomba dari hasil larimu yang tercatat, memakai rumus Riegel yang umum dipakai pelari. Ini perkiraan rumus dari satu sesi — bukan janji hasil dan belum memperhitungkan cuaca atau rute lomba." },
      { kata: "Rencana adaptif", arti: "Susunan 7 hari ke depan yang disesuaikan dari pola hari olahragamu sendiri dan kesiapan hari ini: hari olahraga utama, hari ringan, dan hari istirahat. Rencana ini tampil untuk kamu buat manual di Garmin Connect." },
      { kata: "Outlier (nilai menyimpang jauh)", arti: "Satu bacaan yang jauh berbeda dari bacaan lain di sekitarnya, misalnya detak sesaat yang melonjak tidak wajar. Bacaan seperti ini ditandai supaya tidak ikut menggeser penilaian hari itu." },
    ],
  },
  {
    tema: "Cara membaca angka",
    istilah: [
      { kata: "Nilai tengah", arti: "Nilai yang berada tepat di tengah bila semua angka diurutkan dari yang terkecil ke terbesar (disebut juga median). Dipakai untuk ringkasan bulanan karena tidak mudah digeser oleh satu hari yang ekstrem." },
      { kata: "Rentang", arti: "Sebaran dari nilai terendah sampai tertinggi, misalnya hutang tidur yang 'berkisar 36–109 jam'. Rentang menunjukkan ketidakpastian hitungan: nilai sebenarnya berada di antara kedua ujungnya." },
      { kata: "Rata-rata", arti: "Hasil membagi jumlah semua nilai dengan banyaknya nilai itu. Berbeda dari nilai tengah, rata-rata bisa bergeser banyak karena satu hari yang sangat ekstrem." },
      { kata: "Kelengkapan data", arti: "Seberapa lengkap data satu hari tercatat, misalnya berapa jam jam tangan terpakai dan apakah data malam serta siang sudah final. Hari yang datanya belum lengkap ditandai 'sementara' dan angkanya masih bisa berubah." },
      { kata: "Peta pengaruh tidur", arti: "Tabel yang mengelompokkan malam-malammu menurut lama tidur, lalu menunjukkan detak istirahat dan daya pulih esok harinya untuk tiap kelompok. Dari tabel ini terlihat kelompok tidur mana yang paling berhubungan dengan pagi yang segar bagimu." },
    ],
  },
  {
    tema: "Data & sistem aplikasi",
    istilah: [
      { kata: "Sinkron", arti: "Proses mengambil data terbaru dari Garmin dan menyimpannya ke aplikasi ini. Pada salinan ini sinkron berjalan manual — data hanya berubah setelah sinkron dijalankan, tidak otomatis." },
      { kata: "Snapshot", arti: "Salinan data pada satu waktu tertentu yang dipakai aplikasi untuk tampil. Semua angka yang kamu lihat berasal dari snapshot terakhir yang lolos pemeriksaan." },
      { kata: "Gerbang", arti: "Pemeriksaan otomatis yang harus dilewati setiap hasil sinkron sebelum datanya boleh tampil. Bila gerbang gagal, data baru ditahan dan aplikasi tetap menampilkan data lama yang sudah terbukti baik." },
      { kata: "Diagnostik", arti: "Halaman pemeriksaan kesehatan sistem: kumpulan tes otomatis yang memastikan angka di aplikasi cocok dengan data sumbernya. Diagnostik di sini soal kesehatan aplikasinya, bukan kesehatan tubuhmu." },
      { kata: "Lapisan 3", arti: "Data riwayat jangka panjangmu — seluruh catatan sejak awal — yang dibuka hanya untuk pertanyaan tertentu seperti rekor sepanjang data atau perbandingan antarbulan. Pertanyaan harian biasa dijawab dari 14 hari terakhir dan ringkasan bulanan." },
      { kata: "Satuan baca mesin (token)", arti: "Satuan ukuran banyaknya teks yang dibaca mesin AI, kira-kira sebanding dengan potongan kata. Bahan bacaan chat dibatasi sekian token supaya jawaban AI tetap cepat dan fokus pada datamu." },
    ],
  },
];
interface GlosariumView {
  kelompok: GlosariumKelompok[];
  jumlahIstilah: number;
  kataSemua: string[];
}
function glosariumView(): GlosariumView {
  const kataSemua = GLOSARIUM.flatMap((k) => k.istilah.map((i) => i.kata));
  return { kelompok: GLOSARIUM, jumlahIstilah: kataSemua.length, kataSemua };
}

// ---------- Hotfix v1.0.1: branding, urutan dashboard, model Tren ----------
// Salinan identik di klien; dibuktikan tes AG25.
const ARTIFACT_TITLE = "Gayuh BioLab";
const APP_HEADER_TITLE = "Gayuh Tri Personal Health Space";
const APP_HEADER_PILL_TEXT = "Garmin API";
const APP_HEADER_PILL_CLASS = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30";
// Urutan bagian dashboard (A2) ditegakkan susunan JSX di App dan
// dibuktikan model DASHBOARD_SECTION_ORDER di server (tes AG25).
// Grafik Tren (A4): HANYA 7H & 14H (28H dihapus), default 14H; judul
// dinamis; garis rata-rata = rata-rata nilai non-null jendela terpilih.
const TREN_RANGE_OPTIONS = ["7H", "14H"] as const;
type TrenRange = (typeof TREN_RANGE_OPTIONS)[number];
const TREN_DEFAULT_RANGE: TrenRange = "14H";
function trenSectionTitle(range: TrenRange): string {
  return range === "7H" ? "TREN 7 HARI" : "TREN 14 HARI";
}
function trenWindow<T>(days: T[], range: TrenRange): T[] {
  return range === "7H" ? days.slice(-7) : days.slice(-14);
}
function trenAverage(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

// ---------- Paket perbaikan 2026-12-02: statistik jendela Tren ----------
// Bug 2: footer statistik di bawah grafik Tren dulu teks pipeline tetap
// 14 hari, jadi mengganti saklar 7H/14H hanya mengubah grafik. Kini
// SELURUH statistik bagian Tren dihitung dari irisan hari yang sama
// dengan grafik (trenWindow) lewat view-model murni ini — grafik,
// garis rata-rata, dan semua angka footer berubah bersama. Salinan
// identik di server; dibuktikan tes AG48.
interface TrenStatsDayLike {
  steps?: number | null;
  sleepSeconds?: number | null;
  sleepScore?: number | null;
  hrvLastNightAvg?: number | null;
  restingHeartRate?: number | null;
  stressAvg?: number | null;
  bodyBatteryMax?: number | null;
}
interface TrenStatsVM {
  jendelaHari: number;
  rataLangkah: number | null;
  totalLangkah: number | null;
  rataTidurJam: number | null;
  rataSkorTidur: number | null;
  rataHrv: number | null;
  rataRhr: number | null;
  rataStres: number | null;
  rataBbMaks: number | null;
  footerLangkah: string;
  footerTidur: string;
  footerHrv: string;
  footerRhr: string;
  footerStres: string;
  footerBb: string;
}
function trenFmt1(v: number): string {
  return v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
function trenFmt0(v: number): string {
  return Math.round(v).toLocaleString("id-ID");
}
function trenStatsView(days: TrenStatsDayLike[]): TrenStatsVM {
  const n = (vals: (number | null | undefined)[]) => vals.filter((v) => v != null && Number.isFinite(v)).length;
  const langkahVals = days.map((d) => d.steps);
  const tidurJamVals = days.map((d) => (d.sleepSeconds != null ? d.sleepSeconds / 3600 : null));
  const skorVals = days.map((d) => d.sleepScore);
  const hrvVals = days.map((d) => d.hrvLastNightAvg);
  const rhrVals = days.map((d) => d.restingHeartRate);
  const stresVals = days.map((d) => d.stressAvg);
  const bbVals = days.map((d) => d.bodyBatteryMax);
  const rataLangkah = trenAverage(langkahVals);
  const totalLangkah = rataLangkah != null ? Math.round(rataLangkah * n(langkahVals)) : null;
  const rataTidurJam = trenAverage(tidurJamVals);
  const rataSkorTidur = trenAverage(skorVals);
  const rataHrv = trenAverage(hrvVals);
  const rataRhr = trenAverage(rhrVals);
  const rataStres = trenAverage(stresVals);
  const rataBbMaks = trenAverage(bbVals);
  const j = days.length;
  return {
    jendelaHari: j,
    rataLangkah, totalLangkah, rataTidurJam, rataSkorTidur, rataHrv, rataRhr, rataStres, rataBbMaks,
    footerLangkah: rataLangkah != null && totalLangkah != null
      ? `Rata-rata ${trenFmt0(rataLangkah)} langkah per hari dari ${n(langkahVals)} hari dengan data · total ${trenFmt0(totalLangkah)} dalam ${j} hari`
      : "—",
    footerTidur: rataTidurJam != null
      ? `Rata-rata tidur ${trenFmt1(rataTidurJam)} jam dari ${n(tidurJamVals)} hari dengan data${rataSkorTidur != null ? ` · skor ${trenFmt1(rataSkorTidur)}` : ""}`
      : "—",
    footerHrv: rataHrv != null ? `Rata-rata HRV ${trenFmt1(rataHrv)} ms dari ${n(hrvVals)} hari dengan data` : "—",
    footerRhr: rataRhr != null ? `Detak jantung istirahat rata-rata ${trenFmt1(rataRhr)} bpm dari ${n(rhrVals)} hari dengan data` : "—",
    footerStres: rataStres != null ? `Rata-rata stres ${trenFmt1(rataStres)} dari ${n(stresVals)} hari dengan data` : "—",
    footerBb: rataBbMaks != null ? `Body Battery tertinggi rata-rata ${trenFmt1(rataBbMaks)} dari ${n(bbVals)} hari dengan data` : "—",
  };
}

// ---------- Paket perbaikan 2026-12-02: kartu Tren Bulanan kanonis ----------
// Bug 1: perender lama membaca field rata-rata lama (avg*) yang tidak
// ada di blok kanonis monthlyAggregates, sehingga semua baris tampil
// "—" kecuali Langkah. View-model ini membaca field nilai tengah
// kanonis PERSIS (rhrMedian/hrvMedian/sleepMedian/sleepScoreMedian/
// stepsMedian/stressMedian) dan daysValid untuk judul; blok kanonis
// TIDAK punya Body Battery maks sehingga baris itu TIDAK ada di sini.
// Salinan identik di server; dibuktikan tes AG47.
interface MonthlyAggLike {
  month: string;
  daysValid?: number | null;
  daysWithData?: number | null;
  rhrMedian?: number | null;
  hrvMedian?: number | null;
  sleepMedian?: number | null;
  sleepScoreMedian?: number | null;
  stepsMedian?: number | null;
  stressMedian?: number | null;
}
interface MonthlyTrendsVM {
  bulan: { month: string; labelBulan: string; hariTercatat: number | null; judul: string }[];
  baris: { label: string; unit: string; nilai: (string | null)[]; deltaTeks: string | null; deltaArah: "naik" | "turun" | "stabil" | null; lowerBetter: boolean }[];
  perubahanTeks: string | null;
}
function monthlyLabelBulan(ym: string): string {
  const d = new Date(`${ym}-01T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}
function monthlyTrendsView(monthsIn: MonthlyAggLike[]): MonthlyTrendsVM {
  const months = [...monthsIn].sort((a, b) => a.month.localeCompare(b.month));
  const defs: { label: string; unit: string; get: (m: MonthlyAggLike) => number | null | undefined; format: (v: number) => string; lowerBetter: boolean }[] = [
    { label: "Detak jantung istirahat", unit: "bpm", get: (m) => m.rhrMedian, format: trenFmt1, lowerBetter: true },
    { label: "Variasi detak jantung (HRV)", unit: "ms", get: (m) => m.hrvMedian, format: trenFmt1, lowerBetter: false },
    { label: "Durasi Tidur", unit: "jam", get: (m) => m.sleepMedian, format: trenFmt1, lowerBetter: false },
    { label: "Skor Tidur", unit: "", get: (m) => m.sleepScoreMedian, format: trenFmt1, lowerBetter: false },
    { label: "Langkah / hari", unit: "", get: (m) => m.stepsMedian, format: trenFmt0, lowerBetter: false },
    { label: "Stres", unit: "", get: (m) => m.stressMedian, format: trenFmt1, lowerBetter: true },
  ];
  const bulan = months.map((m) => {
    const hari = m.daysValid ?? m.daysWithData ?? null;
    const labelBulan = monthlyLabelBulan(m.month);
    return { month: m.month, labelBulan, hariTercatat: hari, judul: `${labelBulan} · ${hari ?? "—"} hari tercatat` };
  });
  const first = months[0];
  const last = months[months.length - 1];
  const baris = defs.map((def) => {
    const nilai = months.map((m) => {
      const v = def.get(m);
      return v != null && Number.isFinite(v) ? def.format(v) : null;
    });
    let deltaTeks: string | null = null;
    let deltaArah: "naik" | "turun" | "stabil" | null = null;
    if (first && last && months.length > 1) {
      const fv = def.get(first);
      const lv = def.get(last);
      if (fv != null && lv != null) {
        const d = lv - fv;
        deltaArah = d === 0 ? "stabil" : d > 0 ? "naik" : "turun";
        deltaTeks = d === 0 ? "stabil" : `${deltaArah} ${def.format(Math.abs(d))}`;
      }
    }
    return { label: def.label, unit: def.unit, nilai, deltaTeks, deltaArah, lowerBetter: def.lowerBetter };
  });
  const perubahanTeks = first && last && months.length > 1
    ? `Perubahan ${monthlyLabelBulan(first.month)} → ${monthlyLabelBulan(last.month)}: ${baris.map((b) => `${b.label} ${b.deltaTeks ?? "stabil"}`).join(" · ")}`
    : null;
  return { bulan, baris, perubahanTeks };
}
// Blok kanonis yang sama terbit di dua tempat (blok utama
// monthlyAggregates & layers.monthlyAggregates — isinya identik).
// Salinan tersimpan lama dari blok utama kehilangan sleepScoreMedian
// (terbuang skema simpan lama); fungsi ini memakai blok utama sebagai
// dasar dan mengisi field yang kosong dari salinan layers bulan yang
// sama, agar render membaca blok kanonis secara utuh.
function gabungMonthlyKanonis(atas: MonthlyAggLike[], lapis: MonthlyAggLike[]): MonthlyAggLike[] {
  const sumber = atas.length ? atas : lapis;
  return sumber.map((m) => {
    const l = lapis.find((x) => x.month === m.month);
    if (!l) return m;
    return {
      month: m.month,
      daysValid: m.daysValid ?? l.daysValid ?? null,
      daysWithData: m.daysWithData ?? l.daysWithData ?? null,
      rhrMedian: m.rhrMedian ?? l.rhrMedian ?? null,
      hrvMedian: m.hrvMedian ?? l.hrvMedian ?? null,
      sleepMedian: m.sleepMedian ?? l.sleepMedian ?? null,
      sleepScoreMedian: m.sleepScoreMedian ?? l.sleepScoreMedian ?? null,
      stepsMedian: m.stepsMedian ?? l.stepsMedian ?? null,
      stressMedian: m.stressMedian ?? l.stressMedian ?? null,
    };
  });
}

// ---------- Step 0.10: rekam medis (panel Catatan Medis) ----------
// Salinan identik di klien; dibuktikan tes AG27. Judul panel & label
// tombol konfirmasi WAJIB persis brief; chip flag berwarna per semantik;
// TIDAK ada emoji di label mana pun.
const HEALTH_RECORD_PANEL_TITLE = "Catatan Medis";
const HEALTH_RECORD_CONFIRM_LABEL = "Konfirmasi & Simpan ke Rekam Medis";
function healthRecordFlagMeta(flag: string | null | undefined): { label: string; chipClass: string } {
  switch (flag) {
    case "tinggi":
      return { label: "Tinggi", chipClass: "bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/40" };
    case "rendah":
      return { label: "Rendah", chipClass: "bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/40" };
    case "perhatian":
      return { label: "Perhatian", chipClass: "bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/40" };
    case "normal":
      return { label: "Normal", chipClass: "bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/40" };
    default:
      return { label: flag && flag.length ? flag : "—", chipClass: "bg-slate-500/15 text-slate-500 ring-1 ring-slate-500/40" };
  }
}

type SyncDot = "emerald" | "amber" | "rose";
const SYNC_DOT_CLASS: Record<SyncDot, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
};
interface SyncStatusRowVM {
  dot: SyncDot;
  dotClass: string;
  text: string;
  collapsedByDefault: true;
}
// ---------- Paket status sinkron 2026-12-02: SATU SUMBER STATUS ----------
// Header dan baris gerbang Diagnostik membaca catatan gerbang tersimpan
// yang SAMA (syncGate: syncId, trigger, waktu selesai run) dan memakai
// pemformat yang SAMA persis (fmtSyncGateWaktu, Asia/Jakarta, awam).
// Salinan identik di server; dibuktikan tes AG46.
// Atribusi pemicu (keputusan user 2026-12-03, lanjutan temuan inspeksi
// run susulan 01.21 WIB): asal run SELALU ditampilkan dengan kata awam
// dari field trigger catatan run — tidak lagi diklaim "manual" untuk
// semua run. syncTriggerLabel adalah pemetaan TUNGGAL trigger → kata
// awam, dipakai syncGateStatusView & syncHeaderStatusView (header +
// Diagnostik) dan daftar run Diagnostik. Salinan identik di server;
// dibuktikan tes AG71.
function syncTriggerLabel(trigger: string | null | undefined): string {
  if (trigger === "manual") return "manual — tombol Perbarui";
  if (trigger === "otomatis-susulan") return "otomatis — susulan pagi saat dibuka";
  if (trigger === "dibuka") return "otomatis — data basi saat dibuka";
  if (trigger === "otomatis") return "otomatis — terjadwal";
  return trigger ?? "belum tercatat";
}
// Pemicu yang berjalan OTOMATIS (bukan tindakan pengguna di tombol).
function syncTriggerOtomatis(trigger: string | null | undefined): boolean {
  return trigger === "dibuka" || trigger === "otomatis-susulan" || trigger === "otomatis";
}
interface SyncGateLike {
  status?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  ranAt?: string | null;
  finishedAt?: string | null;
  startedAt?: string | null;
}
// "Rabu 2 Desember 2026, 09.02 WIB" — hari panjang + tanggal + bulan
// panjang + tahun + jam Asia/Jakarta (pemisah jam "." sesuai id-ID).
function fmtSyncGateWaktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}, ${get("hour")}.${get("minute")} WIB`;
}
interface SyncGateStatusVM {
  ada: boolean;
  syncId: number | null;
  trigger: string | null;
  pemicuTeks: string;
  statusKata: "LULUS" | "LULUS DENGAN PERINGATAN" | "GAGAL" | null;
  waktuIso: string | null;
  waktuTeks: string | null;
  headerText: string;
  diagText: string;
  gagal: boolean;
}
function syncGateStatusView(gate: SyncGateLike | null | undefined): SyncGateStatusVM {
  const waktuIso = gate?.finishedAt ?? gate?.ranAt ?? gate?.startedAt ?? null;
  if (!gate || (!gate.status && gate.syncId == null && !waktuIso)) {
    return {
      ada: false, syncId: null, trigger: null, pemicuTeks: syncTriggerLabel(null), statusKata: null,
      waktuIso: null, waktuTeks: null,
      headerText: "Sinkron manual terakhir: belum tercatat",
      diagText: "Gerbang sinkron terakhir: belum tercatat",
      gagal: false,
    };
  }
  const statusKata: SyncGateStatusVM["statusKata"] = gate.status === "blokir"
    ? "GAGAL"
    : gate.status === "lulus_dengan_peringatan" || gate.status === "peringatan"
      ? "LULUS DENGAN PERINGATAN"
      : "LULUS";
  const waktuTeks = waktuIso ? fmtSyncGateWaktu(waktuIso) : null;
  // Atribusi jujur: kata awam asal run dari field trigger catatan
  // gerbang. Run manual mempertahankan teks header persis yang lama;
  // run otomatis TIDAK lagi dilabeli manual — header menyebutnya
  // "Sinkron terakhir" + kata pemicunya.
  const pemicuTeks = syncTriggerLabel(gate.trigger ?? null);
  const otomatis = syncTriggerOtomatis(gate.trigger ?? null);
  return {
    ada: true,
    syncId: gate.syncId ?? null,
    trigger: gate.trigger ?? null,
    pemicuTeks,
    statusKata,
    waktuIso,
    waktuTeks,
    headerText: otomatis
      ? `Sinkron terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata} · ${pemicuTeks}`
      : `Sinkron manual terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    diagText: `Gerbang sinkron terakhir: sinkron #${gate.syncId ?? "—"} · pemicu ${pemicuTeks} · ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    gagal: statusKata === "GAGAL",
  };
}
// Model baris status sync ringkas: bila catatan gerbang tersimpan ada,
// teks & titik berasal dari gerbang itu (lulus → emerald, lulus dengan
// peringatan → amber, gagal → rose); tanpa gerbang, jatuh ke teks lama
// dari waktu snapshot. TERLIPAT secara default.
function syncStatusRowModel(input: {
  level: "hijau" | "kuning" | "merah" | "gagal";
  lastSyncAt: string | null;
  anyRunBerjalan: boolean;
  gate?: SyncGateLike | null;
}): SyncStatusRowVM {
  const gateView = syncGateStatusView(input.gate ?? null);
  if (gateView.ada) {
    const dot: SyncDot = input.anyRunBerjalan || gateView.statusKata === "LULUS DENGAN PERINGATAN"
      ? "amber"
      : gateView.gagal
        ? "rose"
        : "emerald";
    return { dot, dotClass: SYNC_DOT_CLASS[dot], text: gateView.headerText, collapsedByDefault: true };
  }
  const dot: SyncDot = input.level === "gagal" || input.level === "merah"
    ? "rose"
    : input.anyRunBerjalan || input.level === "kuning"
      ? "amber"
      : "emerald";
  return {
    dot,
    dotClass: SYNC_DOT_CLASS[dot],
    text: input.lastSyncAt ? `Sinkron manual terakhir: ${fmtSyncGateWaktu(input.lastSyncAt)}` : "Sinkron manual terakhir: belum tercatat",
    collapsedByDefault: true,
  };
}

// ---------- U-B4 + U-B5 (D124-G, persetujuan user 2026-12-02 23:26) ----------
// Indikator sinkron LANGSUNG dari status pipeline (sync_status.json —
// dibaca action getSyncStatus lewat jalur privileged yang sama) +
// ringkasan selesai yang MENETAP di header. syncHeaderStatusView adalah
// SATU view-model untuk header DAN Diagnostik (perluasan kunci AG46 —
// bukan cabang baru): selama run berjalan (status pipeline "berjalan"
// ATAU run Space berjalan) header menampilkan "Sedang sinkron…" + jam
// mulai + durasi berjalan dan tombol Perbarui nonaktif berlabel sama;
// sesudah run berakhir header menampilkan hasil akhir BERNAMA yang
// menetap sampai sinkron berikutnya — BERHASIL (emerald) / LULUS
// DENGAN PERINGATAN (amber) / GAGAL — TERBLOKIR (rose, + alasan
// tingkat atas dari status) — lengkap dengan jam selesai dan angka
// ringkas (hari baru/berubah) dari status. Bila berkas status tidak
// terbaca, jatuh PERSIS ke tampilan gerbang tersimpan lama
// (syncGateStatusView) — tidak ada perilaku yang hilang. Salinan
// identik di server; dibuktikan tes AG67.
interface SyncLiveLike {
  tersedia?: boolean;
  status?: string | null;
  gate?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  durationMs?: number | null;
  countsNew?: number | null;
  countsChanged?: number | null;
  alasan?: string | null;
}
// "22.19 WIB" — jam saja Asia/Jakarta untuk teks berjalan yang ringkas.
function fmtJamSaja(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("hour")}.${get("minute")} WIB`;
}
// Durasi ringkas awam: 882292 → "14 mnt 42 dtk"; 45000 → "45 dtk".
function fmtDurasiRingkas(ms: number): string {
  const totalDtk = Math.max(0, Math.round(ms / 1000));
  const jam = Math.floor(totalDtk / 3600);
  const mnt = Math.floor((totalDtk % 3600) / 60);
  const dtk = totalDtk % 60;
  if (jam > 0) return `${jam} j ${mnt} mnt`;
  if (mnt > 0) return `${mnt} mnt ${dtk} dtk`;
  return `${dtk} dtk`;
}
interface SyncHeaderVM {
  keadaan: "berjalan" | "selesai" | "tersimpan" | "kosong";
  dot: SyncDot;
  dotClass: string;
  berdenyut: boolean;
  headerText: string;
  diagText: string;
  // Kata awam asal run yang berjalan/terakhir (dari field trigger
  // catatan run/status, lewat syncTriggerLabel); null bila belum ada
  // catatan apa pun. Sumber tunggal atribusi untuk header & Diagnostik.
  pemicuTeks: string | null;
  hasilKata: "BERHASIL" | "LULUS DENGAN PERINGATAN" | "GAGAL — TERBLOKIR" | null;
  gagal: boolean;
  peringatan: boolean;
  tombolNonaktif: boolean;
  tombolLabel: string;
  countsTeks: string | null;
  durasiTeks: string | null;
  alasan: string | null;
  belumTermuat: boolean;
  syncIdLive: number | null;
  selesaiTeks: string | null;
  mulaiTeks: string | null;
  berjalanTeks: string | null;
}
// Turunan keadaan berjalan TUNGGAL (perbaikan hantu status
// 2026-12-03, diagnosis inspeksi 09.25): dari daftar run Diagnostik,
// keadaan berjalan diturunkan HANYA dari run refresh/resync yang
// statusnya sungguh "berjalan" — run itulah satu-satunya sumber jam
// mulai & pemicu untuk syncHeaderStatusView. Run terbaru yang sudah
// selesai TIDAK pernah menyumbang jam mulai walau penanda berjalan
// dari sumber lain (kesegaran dashboard / status pipeline) menyala:
// campuran itulah yang dulu merender "Sedang sinkron… mulai 07.38 ·
// sudah 106 menit" dari run coba-ulang yang sudah Selesai. Spanduk,
// panel rincian, dan tombol Perbarui membaca turunan yang sama dari
// potret data yang sama. Salinan identik di server; dibuktikan tes AG73.
interface SyncRunBerjalanVM {
  runBerjalan: boolean;
  runStartedAt: string | null;
  runTrigger: string | null;
}
function syncRunBerjalanView<T extends { kind?: string | null; status: string; startedAt?: string | null; trigger?: string | null }>(runs: readonly T[] | null | undefined): SyncRunBerjalanVM & { run: T | null } {
  const run = (runs ?? []).find((r) => (r.kind == null || r.kind === "refresh" || r.kind === "resync") && r.status === "berjalan") ?? null;
  return { run, runBerjalan: run != null, runStartedAt: run?.startedAt ?? null, runTrigger: run?.trigger ?? null };
}
function syncHeaderStatusView(input: {
  live: SyncLiveLike | null | undefined;
  storedGate: SyncGateLike | null | undefined;
  runBerjalan: boolean;
  // WAJIB startedAt run yang sungguh berstatus berjalan itu sendiri
  // (dari syncRunBerjalanView atas data Diagnostik) — BUKAN startedAt
  // run terbaru tanpa syarat. Null bila run berjalannya belum terbaca.
  runStartedAt?: string | null;
  // Trigger run Space yang sedang berjalan (dari catatan run itu
  // sendiri) — atribusi keadaan berjalan memprioritaskan ini di atas
  // trigger status pipeline lama bila status belum berstatus berjalan.
  runTrigger?: string | null;
  nowMs: number;
}): SyncHeaderVM {
  const live = input.live && input.live.tersedia !== false && (input.live.status != null || input.live.syncId != null)
    ? input.live
    : null;
  const dasar: SyncHeaderVM = {
    keadaan: "kosong", dot: "emerald", dotClass: SYNC_DOT_CLASS.emerald, berdenyut: false,
    headerText: "", diagText: "", pemicuTeks: null, hasilKata: null, gagal: false, peringatan: false,
    tombolNonaktif: false, tombolLabel: "Perbarui", countsTeks: null, durasiTeks: null,
    alasan: null, belumTermuat: false, syncIdLive: null, selesaiTeks: null, mulaiTeks: null, berjalanTeks: null,
  };
  // --- Keadaan berjalan (U-B4) ---
  if ((live && live.status === "berjalan") || input.runBerjalan) {
    // Perbaikan hantu status 2026-12-03: jam mulai keadaan berjalan
    // HANYA dari run yang sungguhan berjalan — live.startedAt hanya
    // bila live.status === "berjalan", atau runStartedAt yang oleh
    // pemanggil dijamin milik run berjalan (syncRunBerjalanView).
    // startedAt status pipeline / run yang sudah SELESAI tidak pernah
    // dipinjam: tanpa sumber berjalan yang terbaca, tampil
    // "Sedang sinkron…" tanpa jam mulai/durasi sampai run-nya terbaca.
    const mulaiIso = (live && live.status === "berjalan" ? live.startedAt : null) ?? (input.runBerjalan ? input.runStartedAt ?? null : null);
    const mulaiMs = mulaiIso ? Date.parse(mulaiIso) : NaN;
    const menitBerjalan = Number.isFinite(mulaiMs) ? Math.max(0, Math.floor((input.nowMs - mulaiMs) / 60000)) : null;
    const mulaiTeks = mulaiIso ? fmtJamSaja(mulaiIso) : null;
    const berjalanTeks = menitBerjalan == null ? null : menitBerjalan < 1 ? "baru mulai" : `sudah ${menitBerjalan} menit`;
    const triggerBerjalan = (live && live.status === "berjalan" ? live.trigger ?? null : null) ?? input.runTrigger ?? null;
    const pemicuTeks = triggerBerjalan ? syncTriggerLabel(triggerBerjalan) : null;
    // Perbaikan pengawas 2026-12-03: bila status pipeline menunjukkan
    // sinkron yang sudah SELESAI SUKSES dan lebih baru dari simpanan,
    // keadaan "hasil belum termuat" ditampilkan TERBUKA juga selama ada
    // run berjalan (mis. coba-ulang sedang memuat hasil itu) — dulu
    // tertutup teks "Sedang sinkron…" sehingga user mengira datanya
    // hilang (insiden 07.38, sinkron #60).
    const storedIdBerjalan = input.storedGate?.syncId ?? null;
    const belumTermuat = live != null && live.status === "sukses" && live.finishedAt != null
      && live.syncId != null && (storedIdBerjalan == null || live.syncId > storedIdBerjalan);
    return {
      ...dasar,
      keadaan: "berjalan",
      dot: "amber",
      dotClass: SYNC_DOT_CLASS.amber,
      berdenyut: true,
      headerText: `Sedang sinkron…${mulaiTeks ? ` mulai ${mulaiTeks}` : ""}${berjalanTeks ? ` · ${berjalanTeks}` : ""}${belumTermuat ? ` · hasil sinkron #${live?.syncId ?? "—"} belum termuat di aplikasi` : ""}`,
      diagText: `Sinkron sedang berjalan${mulaiIso ? ` — mulai ${fmtSyncGateWaktu(mulaiIso)}` : ""}${berjalanTeks ? ` · ${berjalanTeks}` : ""}${pemicuTeks ? ` · pemicu ${pemicuTeks}` : ""} · hasil sebelumnya tetap tampil selama sinkron berjalan${belumTermuat ? ` · hasil sinkron #${live?.syncId ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi (snapshot tersimpan masih sinkron #${storedIdBerjalan ?? "—"})` : ""}`,
      pemicuTeks,
      tombolNonaktif: true,
      tombolLabel: "Sedang sinkron…",
      mulaiTeks,
      berjalanTeks,
      belumTermuat,
      syncIdLive: live?.syncId ?? null,
    };
  }
  // --- Keadaan selesai dari status pipeline (U-B5) ---
  if (live && (live.status === "sukses" || live.status === "gagal") && live.finishedAt) {
    const gagal = live.status === "gagal" || live.gate === "blokir";
    const peringatan = !gagal && live.gate === "peringatan";
    const hasilKata: SyncHeaderVM["hasilKata"] = gagal ? "GAGAL — TERBLOKIR" : peringatan ? "LULUS DENGAN PERINGATAN" : "BERHASIL";
    const dot: SyncDot = gagal ? "rose" : peringatan ? "amber" : "emerald";
    const selesaiTeks = fmtSyncGateWaktu(live.finishedAt);
    const countsTeks = live.countsNew != null && live.countsChanged != null
      ? `${live.countsNew} hari baru, ${live.countsChanged} berubah`
      : null;
    const storedId = input.storedGate?.syncId ?? null;
    const belumTermuat = live.syncId != null && (storedId == null || live.syncId > storedId);
    const alasan = gagal ? (live.alasan ?? null) : null;
    // Atribusi jujur (2026-12-03): asal run dari field trigger status —
    // run manual mempertahankan teks persis lama; run otomatis disebut
    // apa adanya, tidak lagi diklaim manual.
    const pemicuTeks = syncTriggerLabel(live.trigger ?? null);
    const otomatis = syncTriggerOtomatis(live.trigger ?? null);
    return {
      ...dasar,
      keadaan: "selesai",
      dot,
      dotClass: SYNC_DOT_CLASS[dot],
      headerText: otomatis
        ? `Sinkron terakhir: ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""} · ${pemicuTeks}${belumTermuat ? " · belum termuat di aplikasi" : ""}`
        : `Sinkron manual terakhir: ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""}${belumTermuat ? " · belum termuat di aplikasi" : ""}`,
      diagText: `Gerbang sinkron terakhir: sinkron #${live.syncId ?? "—"} · pemicu ${pemicuTeks} · ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""}${alasan ? ` — ${alasan}` : ""}${belumTermuat ? " · hasil ini belum termuat di aplikasi (snapshot tersimpan masih sinkron sebelumnya)" : ""}`,
      pemicuTeks,
      hasilKata,
      gagal,
      peringatan,
      countsTeks,
      durasiTeks: live.durationMs != null ? fmtDurasiRingkas(live.durationMs) : null,
      alasan,
      belumTermuat,
      syncIdLive: live.syncId ?? null,
      selesaiTeks,
    };
  }
  // --- Jatuh ke gerbang tersimpan (perilaku lama, persis) ---
  const gateView = syncGateStatusView(input.storedGate ?? null);
  if (!gateView.ada) return { ...dasar, headerText: gateView.headerText, diagText: gateView.diagText };
  const dot: SyncDot = gateView.gagal ? "rose" : gateView.statusKata === "LULUS DENGAN PERINGATAN" ? "amber" : "emerald";
  return {
    ...dasar,
    keadaan: "tersimpan",
    dot,
    dotClass: SYNC_DOT_CLASS[dot],
    headerText: gateView.headerText,
    diagText: gateView.diagText,
    pemicuTeks: gateView.pemicuTeks,
    hasilKata: gateView.statusKata === "LULUS" ? "BERHASIL" : gateView.statusKata === "LULUS DENGAN PERINGATAN" ? "LULUS DENGAN PERINGATAN" : gateView.statusKata === "GAGAL" ? "GAGAL — TERBLOKIR" : null,
    gagal: gateView.gagal,
    peringatan: gateView.statusKata === "LULUS DENGAN PERINGATAN",
    selesaiTeks: gateView.waktuTeks,
  };
}

// Tombol "Muat hasil" di panel laporan sinkron depan (keputusan user
// 2026-12-03 13.30 WIB: "harusnya proses otomatis termuat ya, atau
// berikan tombol muat hasil di dalam laporan sync di depan"). Tampil
// HANYA pada keadaan tertahan yang bisa dipulihkan dari panel itu
// sendiri: sinkron sudah SELESAI di pipeline dengan hasil sukses (bukan
// gagal/blokir — pada jalur blokir tidak ada snapshot baru yang terbit),
// hasilnya belum termuat, dan keadaannya "selesai" (pada keadaan
// "berjalan" ada run lain yang sedang bekerja/memuat, jadi tombol tidak
// ditawarkan). Salinan identik di klien; dibuktikan tes AG82.
interface MuatHasilTombolVM { tampil: boolean; syncId: number | null; label: string | null; }
function muatHasilTombolView(vm: SyncHeaderVM): MuatHasilTombolVM {
  const tampil = vm.keadaan === "selesai" && vm.belumTermuat && !vm.gagal && vm.syncIdLive != null;
  return {
    tampil,
    syncId: tampil ? vm.syncIdLive : null,
    label: tampil ? `Muat hasil sinkron #${vm.syncIdLive}` : null,
  };
}

// Kategori akordeon Diagnostik (terlipat semua secara default).
const DIAG_ACCORDIONS = [
  { id: "graph", title: "Graph Engineering — Peta Pipeline", openByDefault: true },
  { id: "antarmuka", title: "Antarmuka Space", openByDefault: false },
  { id: "pipeline", title: "Pipeline & Mesin Analisis", openByDefault: false },
  { id: "keamanan", title: "Keamanan Sandbox & Kontrak Skema", openByDefault: false },
  { id: "gerbang", title: "Gerbang Sinkronisasi Terakhir", openByDefault: false },
] as const;
interface DiagnosticsViewVM {
  bannerText: string;
  pass: number;
  warn: number;
  fail: number;
  skip: number;
  // "Perlu Perhatian" — HANYA item WARN/FAIL, tidak pernah PASS/SKIP.
  perluPerhatian: { id: string; name: string; status: string }[];
  accordions: readonly { id: string; title: string; openByDefault: boolean }[];
}
function diagnosticsViewModel(
  results: { id: string; name: string; status: string }[],
): DiagnosticsViewVM {
  const pass = results.filter((r) => r.status === "PASS").length;
  const warn = results.filter((r) => r.status === "WARN").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  const skip = results.filter((r) => r.status === "SKIP").length;
  return {
    bannerText: `${fail === 0 ? "Sistem Sehat" : "Sistem Perlu Perhatian"} · ${pass} PASS · ${warn} WARN · ${fail} FAIL`,
    pass,
    warn,
    fail,
    skip,
    perluPerhatian: results
      .filter((r) => r.status === "WARN" || r.status === "FAIL")
      .map((r) => ({ id: r.id, name: r.name, status: r.status })),
    accordions: DIAG_ACCORDIONS,
  };
}
// Pil status semantik di samping angka utama kartu (kosong bila
// view-model bukan mode semantik).
function SemanticPill({ metric }: { metric: BaselineMetric | null | undefined }) {
  const v = semanticView(metric);
  if (v.mode !== "semantik") return null;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-2xs font-semibold ring-1 ${v.pillClass}`}>
      {v.labelMakna}
    </span>
  );
}
// Step v1.0: <BaselineRangeBar /> — batang rentang baseline gaya Garmin
// (kembar batang Baseline HRV 7 hari): lintasan dari scaleMinTeks ke
// scaleMaxTeks, pita kebiasaan 28h di antara bandStartPct–bandEndPct,
// garis median di medianPct, titik nilai hari ini di posisiPersen (skala
// lebar pipeline v6). SEMUA posisi dari field pipeline — tanpa statistik
// klien. Mode kalibrasi → teks kalibrasi saja; mode kosong (snapshot
// v1–v5 tanpa field skala) → tidak render apa pun.
function BaselineRangeBar({ metric }: { metric: BaselineMetric | null | undefined }) {
  const v = baselineRangeBarView(metric);
  if (v.mode === "kalibrasi") {
    return <p className="mt-1.5 text-xs font-medium text-[var(--accent)]">Kebiasaanmu: masih mengumpulkan data — belum cukup untuk dibandingkan</p>;
  }
  if (v.mode !== "bar") return null;
  return (
    <div className="mt-2">
      <div
        className="relative h-2 w-full rounded-full bg-[var(--border)]"
        role="img"
        aria-label={`Rentang kebiasaanmu: skala ${v.scaleMinTeks} sampai ${v.scaleMaxTeks}, kebiasaan 28 hari di ${Math.round(v.bandStartPct)}–${Math.round(v.bandEndPct)}%, nilai hari ini di ${Math.round(v.dotPct)}%`}
      >
        <span
          className="absolute top-0 h-full rounded-full bg-[var(--accent)] opacity-35"
          style={{ left: `${v.bandStartPct}%`, width: `${Math.max(0, v.bandEndPct - v.bandStartPct)}%` }}
          aria-hidden
        />
        <span
          className="absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded bg-[var(--text)] opacity-70"
          style={{ left: `${v.medianPct}%` }}
          aria-hidden
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)]"
          style={{ left: `${v.dotPct}%`, backgroundColor: v.dotColor }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-micro text-[var(--dim)] tabular-nums">
        <span>{v.scaleMinTeks}</span>
        <span>Kebiasaan 28h</span>
        <span>{v.scaleMaxTeks}</span>
      </div>
    </div>
  );
}
// ---------- Step 0.9 (D36): Jurnal life_events (pola agen) ----------
// Salinan identik helper server (dibuktikan tes J01/J02). Preset sumber
// kebenarannya config.lifeEvents.preset; FALLBACK (isi persis config
// produksi v5) hanya selama blok config belum tersimpan.
type LifeEvents = Dash["lifeEvents"];
type LifeEvent = NonNullable<LifeEvents>["events"][number];
type LifeEventRequest = Dash["lifeEventRequests"][number];
type LifeEventPreset = { id: string; label: string; kecualikanDefault: boolean; skalaMin?: number | null; skalaMaks?: number | null };
// SI-72 (D167-G): FALLBACK kini isi persis config v9 (13 preset,
// termasuk peristiwa_emosi, obat_suplemen, lingkungan, sosial) —
// salinan identik server, dibuktikan tes AG88.
const FALLBACK_LIFE_EVENT_PRESETS: LifeEventPreset[] = [
  { id: "sakit", label: "Sakit", kecualikanDefault: true },
  { id: "perjalanan", label: "Perjalanan", kecualikanDefault: false },
  { id: "tenis_malam", label: "Tenis malam", kecualikanDefault: false },
  { id: "kafein_sore", label: "Kafein sore", kecualikanDefault: false },
  { id: "makan_larut", label: "Makan larut", kecualikanDefault: false },
  { id: "kerja_larut", label: "Kerja larut", kecualikanDefault: false },
  { id: "tidur_siang", label: "Tidur siang", kecualikanDefault: false },
  { id: "perasaan_pagi", label: "Perasaan pagi", kecualikanDefault: false, skalaMin: 1, skalaMaks: 5 },
  { id: "peristiwa_emosi", label: "Peristiwa emosi", kecualikanDefault: false },
  { id: "obat_suplemen", label: "Obat/suplemen", kecualikanDefault: false },
  { id: "lingkungan", label: "Lingkungan", kecualikanDefault: false },
  { id: "sosial", label: "Kegiatan sosial", kecualikanDefault: false },
  { id: "catatan_bebas", label: "Catatan bebas", kecualikanDefault: false },
];

// ---------- SI-72 (D167-G): helper Logger Konteks (salinan server) ----------
// Taksonomi kelas -> preset (peta yang sama dengan pipeline
// logger_konteks.py & validasi server) + helper jendela koreksi,
// format tanggal/durasi, dan model Card Penjelas & Card Memori —
// semuanya salinan identik fungsi server, dibuktikan tes AG88–AG90.
const LOGGER_KELAS_KE_PRESET: Record<string, readonly string[]> = {
  gejala_badan: ["sakit"],
  perjalanan: ["perjalanan"],
  beban_kerja: ["kerja_larut"],
  peristiwa_emosi: ["peristiwa_emosi"],
  konsumsi: ["kafein_sore", "makan_larut"],
  obat_suplemen: ["obat_suplemen"],
  lingkungan: ["lingkungan"],
  sosial: ["sosial"],
  perilaku_tidur: ["tidur_siang", "tenis_malam"],
  lainnya: ["catatan_bebas"],
  perasaan_pagi: ["perasaan_pagi"],
};
function loggerKelasUntukPreset(tipe: string | null | undefined): string | null {
  if (!tipe) return null;
  for (const [kelas, presets] of Object.entries(LOGGER_KELAS_KE_PRESET)) {
    if (presets.includes(tipe)) return kelas;
  }
  return null;
}
const JAM_HHMM_RE_CLIENT = /^([01]\d|2[0-3]):[0-5]\d$/;
function hitungDurasiMenitLogger(jamMulai: string | null | undefined, jamSelesai: string | null | undefined): number | null {
  if (!jamMulai || !jamSelesai || !JAM_HHMM_RE_CLIENT.test(jamMulai) || !JAM_HHMM_RE_CLIENT.test(jamSelesai)) return null;
  const a = Number(jamMulai.slice(0, 2)) * 60 + Number(jamMulai.slice(3, 5));
  let b = Number(jamSelesai.slice(0, 2)) * 60 + Number(jamSelesai.slice(3, 5));
  if (b <= a) b += 24 * 60;
  return b - a;
}
const LOGGER_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function fmtTanggalLogger(tanggal: string | null | undefined): string {
  if (!tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return tanggal ?? "—";
  const [, m = "01", d = "01"] = tanggal.split("-");
  return `${Number(d)} ${LOGGER_BULAN_SINGKAT[Number(m) - 1] ?? ""} ${tanggal.slice(0, 4)}`;
}
function fmtDurasiMenitLogger(menit: number | null | undefined): string | null {
  if (menit == null || !Number.isFinite(menit) || menit <= 0) return null;
  const j = Math.floor(menit / 60);
  const s = menit % 60;
  if (j === 0) return `${s} menit`;
  return s === 0 ? `${j} jam` : `${j} jam ${s} menit`;
}
function loggerDiJendelaBebas(dibuatPada: string | null | undefined, snapshotAsOf: string | null | undefined, nowMs: number): boolean {
  if (!dibuatPada) return false;
  const dibuatMs = Date.parse(dibuatPada);
  if (!Number.isFinite(dibuatMs)) return false;
  if (nowMs - dibuatMs >= 48 * 3600 * 1000) return false;
  if (snapshotAsOf) {
    const asOfMs = Date.parse(snapshotAsOf);
    if (Number.isFinite(asOfMs) && dibuatMs <= asOfMs) return false;
  }
  return true;
}
const LOGGER_PENJELAS_JENDELA_FRASE = "Kamu bisa mengubah atau menghapus catatan dalam 2 hari pertama, atau sebelum catatan itu ikut terbaca pada sinkron berikutnya. Sesudah itu tetap bisa diubah atau dihapus, tetapi perubahannya berlaku mulai sinkron berikutnya.";
interface LoggerPenjelasVM {
  judul: string;
  ringkas: string;
  poinKunci: string[];
  rincian: string[];
}
function loggerPenjelasView(): LoggerPenjelasVM {
  return {
    judul: "Chat ini juga mencatat aktivitas & konteksmu",
    ringkas: "Bercerita saja dengan bahasa sehari-hari — AI menyaring ceritamu menjadi catatan konteks yang rapi.",
    poinKunci: [
      "Gejala & obat selalu ditanya dulu sebelum disimpan",
      "AI hanya penterjemah — pengaruh catatan ke datamu diputuskan hitungan kode, bukan kata AI",
      "Tersimpan aman di mesin ini sebagai konteks terverifikasi",
    ],
    rincian: [
      "Cara kerja: kamu bercerita konteks harimu (misalnya \"hari ini radang tenggorokan\" atau \"tadi perjalanan darat dari jam 5 sampai jam 11\"), AI menyaring dan menggolongkannya — perjalanan, gejala badan, kerja larut, dan sebagainya — lalu menyusunnya menjadi catatan terstruktur: tanggal, jam bila kamu menyebutnya, dan durasi yang dihitung kode dari jam itu.",
      "Khusus catatan gejala badan dan obat/suplemen, AI selalu menampilkan usulannya dan menunggu jawaban \"ya\" darimu sebelum menyimpan — karena satu catatan gejala yang salah golongan bisa mengubah cara datamu dibaca. Catatan lain tersimpan langsung, tetapi selalu dengan struk satu baris supaya kamu bisa langsung melihat bila ada yang salah golong dan memperbaikinya dengan satu kata.",
      LOGGER_PENJELAS_JENDELA_FRASE,
      "Privasi: catatan tersimpan di mesin ini. Teks cerita aslimu tidak tampil di laporan PDF dan tidak ikut dibaca sebagai bahan jawaban chat — yang dipakai untuk menjawab pertanyaan riwayat hanyalah tanggal dan label catatannya.",
    ],
  };
}
interface LoggerMemoriEntriVM {
  id: number | string;
  tanggal: string;
  tanggalTeks: string;
  label: string;
  tipe: string;
  nilaiAngka: number | null;
  jamTeks: string | null;
  durasiTeks: string | null;
  statusTeks: string;
  diLuarJendela: boolean;
  penandaJendela: string | null;
}
interface LoggerMemoriVM {
  kosong: boolean;
  pesanKosong: string;
  caraMulai: string;
  entri: LoggerMemoriEntriVM[];
  menunggu: { id: string; teks: string; statusTeks: string }[];
}
const LOGGER_MEMORI_PENANDA_JENDELA = "sudah terbaca sinkron — perubahan berlaku sinkron berikutnya";
function loggerMemoriView(
  le: LifeEvents | null | undefined,
  requests: readonly LifeEventRequest[],
  snapshotAsOf: string | null | undefined,
  nowMs: number,
): LoggerMemoriVM {
  const semua = (le?.events ?? []).filter((e) =>
    e.statusKonfirmasi == null || e.statusKonfirmasi === "terkonfirmasi" || e.statusKonfirmasi === "terima_langsung");
  const urut = [...semua].sort((a, b) => (a.tanggal === b.tanggal
    ? (Number(b.id) || 0) - (Number(a.id) || 0)
    : (a.tanggal < b.tanggal ? 1 : -1)));
  const entri: LoggerMemoriEntriVM[] = urut.slice(0, 8).map((e) => {
    const durasi = e.durasiMenit ?? hitungDurasiMenitLogger(e.jamMulai ?? null, e.jamSelesai ?? null);
    const diLuar = !loggerDiJendelaBebas(e.dibuatPada ?? null, snapshotAsOf ?? null, nowMs);
    return {
      id: e.id,
      tanggal: e.tanggal,
      tanggalTeks: fmtTanggalLogger(e.tanggal),
      label: e.label,
      tipe: e.tipe,
      nilaiAngka: e.nilaiAngka ?? null,
      jamTeks: e.jamMulai && e.jamSelesai ? `${e.jamMulai.replace(":", ".")}–${e.jamSelesai.replace(":", ".")}` : null,
      durasiTeks: durasi != null ? fmtDurasiMenitLogger(durasi) : null,
      statusTeks: e.statusKonfirmasi === "terkonfirmasi" ? "terkonfirmasi" : e.statusKonfirmasi === "terima_langsung" ? "terima langsung" : "tercatat",
      diLuarJendela: diLuar,
      penandaJendela: diLuar ? LOGGER_MEMORI_PENANDA_JENDELA : null,
    };
  });
  const menunggu = requests.filter((r) => r.status === "menunggu").map((r) => ({
    id: r.id,
    teks: r.kind === "tolak"
      ? `Penolakan usulan ${r.label ?? r.tipe ?? "konteks"} · ${fmtTanggalLogger(r.tanggal)}`
      : r.kind === "edit"
        ? `Koreksi catatan (id ${r.targetId ?? "—"})`
        : r.kind === "hapus"
          ? `Hapus catatan (id ${r.targetId ?? r.eventId ?? "—"})`
          : `${r.label ?? r.tipe ?? "Catatan"} · ${fmtTanggalLogger(r.tanggal)}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}`,
    statusTeks: "menunggu dieksekusi",
  }));
  return {
    kosong: entri.length === 0,
    pesanKosong: "Belum ada catatan konteks",
    caraMulai: "Mulai dengan bercerita konteks harimu di chat ini, atau ketuk label cepat di tab Jurnal.",
    entri,
    menunggu,
  };
}
function lifeEventPresetsOf(config: DashConfig | null | undefined): LifeEventPreset[] {
  const p = config?.lifeEvents?.preset;
  return p && p.length ? p : FALLBACK_LIFE_EVENT_PRESETS;
}
interface LifeEventMarkers {
  adaEvent: boolean;
  labels: string[];
  title: string | null;
  dikecualikan: boolean;
}
function lifeEventMarkers(date: string, le: LifeEvents | null | undefined): LifeEventMarkers {
  if (!le) return { adaEvent: false, labels: [], title: null, dikecualikan: false };
  const labels = le.events.filter((e) => e.tanggal === date).map((e) => e.label);
  return {
    adaEvent: labels.length > 0,
    labels,
    title: labels.length ? labels.join(", ") : null,
    dikecualikan: le.tanggalDikecualikan.includes(date),
  };
}
// Penanda kecil Jurnal untuk satu tanggal (Rincian Harian): titik aksen
// berjudul label event + cincin merah "dikecualikan dari baseline".
// Kosong bila tanggal itu tanpa catatan & tidak dikecualikan.
function LifeEventMarker({ markers }: { markers: LifeEventMarkers }) {
  if (!markers.adaEvent && !markers.dikecualikan) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {markers.adaEvent ? (
        <span
          className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]"
          role="img"
          title={`Catatan jurnal: ${markers.title ?? ""}`}
          aria-label={`Ada catatan jurnal: ${markers.title ?? ""}`}
        />
      ) : null}
      {markers.dikecualikan ? (
        <span
          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-micro font-semibold text-[var(--rose)] ring-1 ring-[var(--rose)]"
          role="img"
          title="Tanggal ini dikecualikan dari perhitungan baseline"
          aria-label="Tanggal dikecualikan dari baseline"
        >
          ⊘
        </span>
      ) : null}
    </span>
  );
}
// Step 0.8 (D34): gerbang elevasi halaman DETAIL — statistik & grafik
// elevasi hanya tampil bila daftar tampilan aktivitas memuat "elevasi"
// (salinan identik helper server; dibuktikan AG13).
function detailShowsElevation(
  input: { tampilan?: string[] | null } | null | undefined,
): boolean {
  return Array.isArray(input?.tampilan) && input.tampilan.includes("elevasi");
}
// Step 0.7: kartu aktivitas adaptif per kategori (salinan identik helper
// server; dibuktikan tes AG13/AG14). Field tampil = perpotongan tampilan
// payload dengan nilai yang TERSEDIA; field tanpa nilai disembunyikan.
interface ActivityCardInput {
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
interface ActivityCardField {
  key: string;
  label: string;
  value: string;
}
const ACTIVITY_FIELD_LABELS: Record<string, string> = {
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
function fmtDurasiKartu(sec: number): string {
  const totalSec = Math.round(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}j ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
function fmtPaceDariDetikPerKm(secPerKm: number): string {
  let mm = Math.floor(secPerKm / 60);
  let ss = Math.round(secPerKm % 60);
  if (ss === 60) { mm += 1; ss = 0; }
  return `${mm}:${String(ss).padStart(2, "0")} /km`;
}
function activityFieldValue(key: string, a: ActivityCardInput): string | null {
  switch (key) {
    case "jarak":
      return a.distanceMeters != null
        ? `${(a.distanceMeters / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
        : null;
    case "pace": {
      if (typeof a.pace === "string" && a.pace.trim()) return a.pace;
      if (typeof a.pace === "number" && Number.isFinite(a.pace) && a.pace > 0) return fmtPaceDariDetikPerKm(a.pace);
      if (a.distanceMeters != null && a.distanceMeters >= 100 && a.durationSeconds != null && a.durationSeconds > 0) {
        return fmtPaceDariDetikPerKm(a.durationSeconds / (a.distanceMeters / 1000));
      }
      return null;
    }
    case "kecepatan": {
      const mps = a.avgSpeedMps != null
        ? a.avgSpeedMps
        : a.distanceMeters != null && a.durationSeconds != null && a.durationSeconds > 0
          ? a.distanceMeters / a.durationSeconds
          : null;
      return mps != null && mps > 0
        ? `${(mps * 3.6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km/jam`
        : null;
    }
    case "durasi":
      return a.durationSeconds != null ? fmtDurasiKartu(a.durationSeconds) : null;
    case "hrRata":
      return a.avgHeartRate != null ? `${Math.round(a.avgHeartRate)} bpm` : null;
    case "hrMaks":
      return a.maxHeartRate != null ? `${Math.round(a.maxHeartRate)} bpm` : null;
    case "elevasi": {
      const e = a.elevationGainMeters ?? a.elevationGain;
      return e != null ? `${Math.round(e)} m` : null;
    }
    case "kadens":
      return a.avgCadenceSpm != null ? `${Math.round(a.avgCadenceSpm)} spm` : null;
    case "power":
      return a.avgPower != null ? `${Math.round(a.avgPower)} W` : null;
    case "zonaHR": {
      const z = a.hrZones;
      if (Array.isArray(z) && z.length > 0) {
        const parts = z.map((p) => {
          if (typeof p === "number") return `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
          if (p != null && typeof p === "object") {
            const o = p as Record<string, unknown>;
            const v = typeof o.pct === "number" ? o.pct : typeof o.percent === "number" ? o.percent : null;
            return v != null ? `${v.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : null;
          }
          return null;
        }).filter((s): s is string => s != null);
        return parts.length ? parts.join(" · ") : "tersedia";
      }
      if (z != null && typeof z === "object" && Object.keys(z as Record<string, unknown>).length > 0) return "tersedia";
      return null;
    }
    case "kalori":
      return a.calories != null ? `${nf.format(Math.round(a.calories))} kkal` : null;
    case "jamMulai":
      return a.startLocal != null && a.startLocal.length >= 16 ? a.startLocal.slice(11, 16) : null;
    case "jamSelesai": {
      if (a.startLocal == null || a.startLocal.length < 16 || a.durationSeconds == null) return null;
      const hh = Number(a.startLocal.slice(11, 13));
      const mm = Number(a.startLocal.slice(14, 16));
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
      const total = (hh * 60 + mm + Math.round(a.durationSeconds / 60)) % 1440;
      return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    }
    default:
      return null;
  }
}
function activityCardFields(activity: ActivityCardInput | null | undefined): ActivityCardField[] {
  if (!activity) return [];
  const wanted = Array.isArray(activity.tampilan) && activity.tampilan.length > 0
    ? activity.tampilan
    : ["jarak", "durasi", "hrRata", "hrMaks"];
  const out: ActivityCardField[] = [];
  for (const key of wanted) {
    const label = ACTIVITY_FIELD_LABELS[key];
    if (!label) continue;
    const value = activityFieldValue(key, activity);
    if (value == null) continue;
    out.push({ key, label, value });
  }
  return out;
}
// Step v1.0 (zero-emoji): ikon kategori aktivitas garis tipis Lucide —
// dipetakan dari kategori baku pipeline (fallback tipe Garmin).
function activityCategoryIcon(a: { type?: string | null; kategori?: string | null }): React.ReactNode {
  const props = { size: 16, strokeWidth: 1.5 } as const;
  const k = a.kategori ?? "";
  const t = a.type ?? "";
  if (k === "raket_padel" || t.includes("tennis")) return <CircleDot {...props} />;
  if (k === "renang" || t.includes("swim")) return <Waves {...props} />;
  if (k === "bersepeda" || t.includes("cycling") || t.includes("bike")) return <Bike {...props} />;
  if (k === "kekuatan" || t.includes("strength")) return <Dumbbell {...props} />;
  if (k === "lainnya") return <MapPin {...props} />;
  return <Footprints {...props} />;
}
// Step v1.0: lebar zona HR Z1–Z5 dari field hrZones detail tersimpan
// (bentuk tak dikenal → parser toleran: larik angka / larik {pct} /
// objek {z1..z5}; selain itu null → mini-bar disembunyikan anggun).
function hrZoneWidthsOf(hrZones: unknown): [number, number, number, number, number] | null {
  const num = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (v != null && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.pct === "number") return o.pct;
      if (typeof o.percent === "number") return o.percent;
    }
    return null;
  };
  if (Array.isArray(hrZones)) {
    if (hrZones.length < 5) return null;
    const vals = hrZones.slice(0, 5).map(num);
    return vals.every((v) => v != null) ? (vals as [number, number, number, number, number]) : null;
  }
  if (hrZones != null && typeof hrZones === "object") {
    const o = hrZones as Record<string, unknown>;
    const vals = ["z1", "z2", "z3", "z4", "z5"].map((k) => num(o[k]));
    return vals.every((v) => v != null) ? (vals as [number, number, number, number, number]) : null;
  }
  return null;
}
// Hotfix v1.0.1 (A3): indikator satu sel Rincian Harian — SATU titik
// color-coded dari nadaWarna (rincianDotView) dengan labelMakna lengkap
// di atribut title; mengetuk titik memanggil onInfo untuk menampilkan
// label di baris info ringan di atas tabel. Fallback teks posisi lama.
function RincianDot({
  entry,
  onInfo,
}: {
  entry: BaselineDayEntry | null | undefined;
  onInfo?: (text: string) => void;
}) {
  const v = rincianDotView(entry);
  if (v.mode === "titik") {
    return (
      <button
        type="button"
        aria-label={v.title}
        title={v.title}
        onClick={() => onInfo?.(v.title)}
        className="ml-1.5 inline-flex min-h-0 items-center justify-center rounded-full p-0.5 align-middle"
      >
        <span className={`${v.dotClass} shrink-0`} style={{ backgroundColor: v.dotColor }} aria-hidden />
      </button>
    );
  }
  if (v.mode === "posisi") {
    return <span className="block text-micro font-medium text-[var(--accent)]">{v.text}</span>;
  }
  return null;
}
// Lencana outlier HR (AG14): teks hanya bila flag pipeline persis true.
function hrOutlierBadge(
  activity: { hrOutlier?: boolean | null; hrOutlierPeak?: number | null } | null | undefined,
  batas: number | null | undefined,
): string | null {
  if (!activity || activity.hrOutlier !== true) return null;
  const b = batas != null && Number.isFinite(batas) ? batas : 200;
  return `HR maks tidak wajar (> ${b} bpm)`;
}
// Chip lencana outlier HR bersama (amber) untuk kartu & halaman detail.
function HrOutlierChip({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber)] px-2 py-0.5 text-xs font-semibold text-black" role="note" aria-label={text}>
      <AlertTriangle size={11} strokeWidth={1.5} aria-hidden /> {text}
    </span>
  );
}
// AG02: kunci kartu At a Glance yang dirender — Training Readiness TIDAK
// ada (tidak tersedia dari Garmin Personal API); tepat 7 kartu.
const GLANCE_CARD_KEYS = ["heartRate", "intensityMinutes", "calories", "stress", "bodyBattery", "sleep", "hrvStatus"] as const;
function glanceCardKeys(_glance: unknown): string[] {
  return [...GLANCE_CARD_KEYS];
}
// AG03/T3: pemetaan warna zona stres di SATU tempat (Rest = emerald,
// Low = lime, Medium = amber, High = red).
const STRESS_ZONE_COLORS: Record<string, string> = {
  Rest: "#10b981",
  Low: "#84cc16",
  Medium: "#f59e0b",
  High: "#ef4444",
};
function stressZoneColor(label: string | null | undefined): string {
  return (label != null ? STRESS_ZONE_COLORS[label] : undefined) ?? "var(--amber)";
}
const STRESS_QUALIFIER_LABELS: Record<string, string> = {
  BALANCED: "Balanced",
  LOW: "Low",
  POOR: "Poor",
  UNBALANCED: "Unbalanced",
};
// AG03/T3: selama stressAvg valid, label & warna dari stressCategory
// (config) — stressQualifier mentah ("UNKNOWN" saat hari berjalan) TIDAK
// PERNAH ditampilkan; kualifier hanya dipakai bila avg null.
function stressCardDisplay(
  avg: number | null | undefined,
  qualifier: string | null | undefined,
  ranges: StressRange[] | null | undefined,
): { label: string; color: string } {
  if (avg != null && Number.isFinite(avg)) {
    const label = stressCategory(avg, ranges);
    return { label: label ?? "—", color: stressZoneColor(label) };
  }
  const mapped = STRESS_QUALIFIER_LABELS[qualifier?.trim().toUpperCase() ?? ""];
  return { label: mapped ?? "—", color: stressZoneColor(mapped ?? null) };
}
// AG09: filter KETAT tanggal mulai lokal aktivitas == tanggal hari
// berjalan snapshot; semua aktivitas hari itu lolos.
function activitiesToday<T extends { startLocal: string }>(activities: T[], todayDate: string): T[] {
  return activities.filter((a) => a.startLocal.slice(0, 10) === todayDate);
}
// AG10: teks target langkah — di bawah target TIDAK memuat "terlampaui";
// steps null → "—".
function stepsGoalText(steps: number | null | undefined, goal: number | null | undefined): string {
  if (steps == null) return "—";
  if (goal == null || goal <= 0) return `${nf.format(steps)} langkah`;
  const pct = Math.round((steps / goal) * 100);
  if (steps >= goal) return `Target tercapai — ${pct}% dari target, terlampaui ${nf.format(steps - goal)} langkah`;
  return `${pct}% dari target · kurang ${nf.format(goal - steps)} langkah lagi`;
}
// Paket status sinkron 2026-12-02: deteksi "sinkron tertinggal"
// berbasis jadwal DIHAPUS dari klien — salinan ini tanpa jadwal
// otomatis, jadi tidak ada spanduk basi; status cukup dibaca dari
// catatan gerbang tersimpan (syncGateStatusView). Logika umur data
// tetap hidup di server untuk konteks internal (tes AG12).

function fmtPctId(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${v.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

// Jam desimal dari pipeline (mis. 9.46) → format Indonesia "9,5".
function fmtJamId(v: number | null | undefined): string {
  if (v == null) return "—";
  return v.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

const PENANDA_LABELS: Record<string, string> = {
  tidur_pendek: "Tidur pendek",
  pola_menyimpang: "Pola pemakaian menyimpang",
  proksi_selisih: "Proksi pembanding berselisih",
};
function penandaLabel(jenis: string): string {
  return PENANDA_LABELS[jenis] ?? jenis.replace(/_/g, " ");
}

// Ambang kelengkapan dari config.json pipeline (kunci tetap v2.3); nilai
// ditampilkan apa adanya dari payload — cakupan berupa pecahan (0,9 = 90%).
const THRESHOLD_KEYS: { key: string; label: string }[] = [
  { key: "siang_penuh_cakupan", label: "Siang PENUH — cakupan bangun ≥" },
  { key: "siang_standar_jam", label: "Siang STANDAR — jam pakai ≥" },
  { key: "siang_parsial_jam", label: "Siang PARSIAL — jam pakai ≥" },
  { key: "konfirmasi_tidur_jam", label: "Penanda tidur pendek — tidur <" },
  { key: "deviasi_pola_jam", label: "Penanda deviasi pola — menyimpang >" },
  { key: "toleransi_proksi_menit", label: "Toleransi selisih proksi" },
  { key: "jendela_profil_hari", label: "Jendela profil pemakaian" },
];
function fmtThresholdValue(key: string, v: number | null | undefined): string {
  if (v == null) return "—";
  if (key === "siang_penuh_cakupan") return fmtPctId(v * 100);
  if (key === "jendela_profil_hari") return `${nf.format(v)} hari`;
  if (key === "toleransi_proksi_menit") return `${nf.format(v)} mnt`;
  return `${fmtJamId(v)} jam`;
}

const CONFIRMATION_ANSWER_OPTIONS = [
  "benar tidur pendek",
  "jam dilepas tengah malam",
  "jam dicas",
  "acara malam",
  "sakit di rumah",
] as const;

// Step 0.5c (B3/D21): status BERJALAN dihitung SAAT TAMPIL. Pipeline kini
// mengirim status DASAR (malam/siang tidak pernah lagi "BERJALAN") + flag
// `berjalan` (true hanya untuk tanggal asOf snapshot). Status tampil
// "Berjalan" HANYA bila flag true DAN tanggal baris == tanggal hari ini
// menurut jam klien di Asia/Jakarta; selain itu status dasar yang tampil —
// snapshot berumur yang dibuka keesokan hari tidak menampilkan tanggal
// kemarin sebagai BERJALAN. Aturan ini sama persis dengan fungsi murni
// displayCompletenessStatuses di server yang dibuktikan tes W27.
function todayJakartaClient(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function displayMalamStatus(c: Completeness, date: string, todayStr: string): MalamStatus {
  if (c.berjalan === true && date === todayStr) return "BERJALAN";
  if (c.malam.status === "BERJALAN") {
    // Baris kontrak lama: BERJALAN hanya sah untuk tanggal hari ini.
    return date === todayStr && c.berjalan !== false ? "BERJALAN" : "PARSIAL";
  }
  return c.malam.status;
}
function displaySiangStatus(c: Completeness, date: string, todayStr: string): SiangStatus {
  if (c.berjalan === true && date === todayStr) return "BERJALAN";
  if (c.siang.status === "BERJALAN") {
    return date === todayStr && c.berjalan !== false ? "BERJALAN" : "PARSIAL";
  }
  return c.siang.status;
}

// Penjaga yang sama untuk status mentah di ringkasan Diagnostik (antrean
// konfirmasi tidak membawa flag berjalan): "BERJALAN" hanya tampil untuk
// tanggal hari ini klien; tanggal lampau tidak pernah tampil BERJALAN.
function displayRawStatus(status: string, date: string, todayStr: string): string {
  if (status === "BERJALAN" && date !== todayStr) return "PARSIAL";
  return status;
}

// Tooltip satu titik: dimensi + status SAAT TAMPIL + alasan dimensi itu +
// penanda hari + penanda finalitas SEMENTARA + jam terpakai (semua angka
// format Indonesia, semua dari pipeline).
function completenessDimTitle(c: Completeness, dim: "malam" | "siang", date: string, todayStr: string): string {
  const d = dim === "malam" ? c.malam : c.siang;
  const shown = dim === "malam" ? displayMalamStatus(c, date, todayStr) : displaySiangStatus(c, date, todayStr);
  const label = dim === "malam" ? MALAM_LABELS[shown as MalamStatus] : SIANG_LABELS[shown as SiangStatus];
  const parts = [`${dim === "malam" ? "Malam" : "Siang"}: ${label}`];
  if (d.reasons.length) parts.push(d.reasons.join("; "));
  if (c.penanda.length) parts.push(`Penanda (tanda pada data yang perlu diperhatikan): ${c.penanda.map((p) => `${penandaLabel(p.jenis)} — ${p.detail}`).join("; ")}`);
  if (c.finality === "SEMENTARA") parts.push("data belum lengkap (masih bisa berubah)");
  if (c.jamPakaiBangun != null && c.jamBangun != null) {
    parts.push(`jam terpakai ${fmtJamId(c.jamPakaiBangun)} dari ${fmtJamId(c.jamBangun)} jam bangun (${fmtPctId(c.cakupanBangunPct)})`);
  }
  return parts.join(" · ");
}

function CompletenessDot({ c, dim, date, todayStr, size = 9 }: { c: Completeness | null | undefined; dim: "malam" | "siang"; date: string; todayStr: string; size?: number }) {
  if (!c) return null;
  const color = dim === "malam" ? MALAM_COLORS[displayMalamStatus(c, date, todayStr)] : SIANG_COLORS[displaySiangStatus(c, date, todayStr)];
  const title = completenessDimTitle(c, dim, date, todayStr);
  return (
    <span
      role="img"
      aria-label={title}
      title={title}
      className="inline-block shrink-0 rounded-full align-middle"
      style={{ width: size, height: size, backgroundColor: color }}
    />
  );
}

function CompletenessLegend({ days }: { days: Day[] }) {
  if (!days.some((d) => d.completeness)) return null;
  return (
    <div className="mt-2 space-y-1.5 text-2xs leading-relaxed text-[var(--dim)]" aria-label="Legenda kelengkapan data">
      <p>
        <span className="font-semibold text-[var(--text)]">Cara membaca titik di bawah tanggal:</span>{" "}
        titik kiri adalah data malam, titik kanan data siang.{" "}
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-[var(--lime)]" aria-hidden /> Data malam lengkap / data siang penuh</span>{" "}
        berarti catatan hari itu tercatat utuh;{" "}
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-[var(--amber)]" aria-hidden /> Data siang sebagian</span>{" "}
        berarti jam tidak dipakai sepanjang hari;{" "}
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-[var(--rose)]" aria-hidden /> kosong</span>{" "}
        berarti tidak ada catatan. Tahan titiknya untuk alasan lengkapnya.
      </p>
    </div>
  );
}

// Step 0.6b (AG11): titik kelengkapan per tanggal untuk baris di bawah
// sumbu grafik Tren — tepat satu entri per hari (tidak ada tanggal
// dibuang), label tanggal LENGKAP, warna dari status dasar + flag
// berjalan (aturan tampil yang sama dengan Rincian Harian: LENGKAP/PENUH
// hijau, STANDAR teal, PARSIAL amber, KOSONG merah, BERJALAN biru).
// Salinan klien dari helper murni server yang dibuktikan tes AG11.
function trendDots(days: Day[], todayStr: string): { date: string; label: string; malamColor: string; siangColor: string }[] {
  return days.map((d) => {
    const c = d.completeness;
    if (!c) return { date: d.date, label: fmtDateFull(d.date), malamColor: "var(--rose)", siangColor: "var(--rose)" };
    return {
      date: d.date,
      label: fmtDateFull(d.date),
      malamColor: MALAM_COLORS[displayMalamStatus(c, d.date, todayStr)],
      siangColor: SIANG_COLORS[displaySiangStatus(c, d.date, todayStr)],
    };
  });
}

// Tick sumbu-X grafik harian: angka tanggal (miring, ukuran kecil agar
// ke-14 tanggal tampil penuh dengan interval=0) + DUA titik kelengkapan
// kecil di bawahnya dari trendDots (kiri = malam, kanan = siang; judul
// titik berisi dimensi, status, alasan, dan penanda dari pipeline).
function ChartTickWithCompleteness(props: {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  completenessByTick?: Map<string, Day | null>;
  dotsByTick?: Map<string, { malamColor: string; siangColor: string }>;
  lifeMarkersByTick?: Map<string, LifeEventMarkers>;
  todayStr?: string;
}) {
  const { x = 0, y = 0, payload, completenessByTick, dotsByTick, lifeMarkersByTick, todayStr = "" } = props;
  const day = completenessByTick?.get(String(payload?.value ?? "")) ?? null;
  const c = day?.completeness ?? null;
  const dot = dotsByTick?.get(String(payload?.value ?? ""));
  // Step 0.9 (D36): penanda Jurnal di bawah titik kelengkapan — titik
  // aksen = ada catatan (judulnya label event), cincin merah = tanggal
  // dikecualikan dari baseline. Dihitung helper murni lifeEventMarkers.
  const life = lifeMarkersByTick?.get(String(payload?.value ?? ""));
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={10} textAnchor="end" fontSize={10} fill="var(--dim)" transform="rotate(-35)">{payload?.value}</text>
      {c && day && dot ? (
        <>
          <circle cx={-4.5} cy={24} r={3} fill={dot.malamColor}>
            <title>{completenessDimTitle(c, "malam", day.date, todayStr)}</title>
          </circle>
          <circle cx={4.5} cy={24} r={3} fill={dot.siangColor}>
            <title>{completenessDimTitle(c, "siang", day.date, todayStr)}</title>
          </circle>
        </>
      ) : null}
      {life?.adaEvent ? (
        <circle cx={life.dikecualikan ? -4.5 : 0} cy={35} r={2.5} fill="var(--accent)">
          <title>{`Catatan jurnal: ${life.title ?? ""}`}</title>
        </circle>
      ) : null}
      {life?.dikecualikan ? (
        <circle cx={life.adaEvent ? 4.5 : 0} cy={35} r={3} fill="none" stroke="var(--rose)" strokeWidth={1.2}>
          <title>Tanggal dikecualikan dari baseline</title>
        </circle>
      ) : null}
    </g>
  );
}

const nf = new Intl.NumberFormat("id-ID");

// Gelombang 1: format desimal Indonesia untuk angka FINAL pipeline (UI
// tidak menghitung ulang). null = "belum cukup data" (SPEC aturan 2:
// null tidak pernah ditampilkan sebagai 0).
function fmtDes1Id(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
function fmtDesId(v: number | null | undefined, maxFrac = 2): string {
  if (v == null || !Number.isFinite(v)) return "belum cukup data";
  return v.toLocaleString("id-ID", { maximumFractionDigits: maxFrac });
}
function fmtDesTanda(v: number | null | undefined, maxFrac = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const s = Math.abs(v).toLocaleString("id-ID", { maximumFractionDigits: maxFrac });
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

// Step 0.5c (label tahun): tahun acuan label tanggal = tahun asOf snapshot
// yang sedang tampil. fmtDateShort menyertakan tahun HANYA bila tahun
// tanggalnya berbeda dari tahun acuan itu; label tahun yang sama tidak
// berubah. Acuan dipasang Dashboard/Diagnostik dari snapshotAsOf tersimpan
// (fallback: tanggal terbit snapshot) setiap data termuat.
let snapshotRefYear: number | null = null;
function setSnapshotRefYear(isoDateOrNull: string | null | undefined): void {
  if (!isoDateOrNull) return;
  const y = Number(isoDateOrNull.slice(0, 4));
  if (Number.isFinite(y) && y > 0) snapshotRefYear = y;
}

function fmtDateShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const year = Number(iso.slice(0, 4));
  const includeYear = snapshotRefYear != null && Number.isFinite(year) && year !== snapshotRefYear;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", ...(includeYear ? { year: "numeric" as const } : {}), timeZone: "Asia/Jakarta" }).format(d);
}
function fmtDateFull(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}
function fmtDateWithYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}
// Penataan UI/UX: SATU gaya judul seksi untuk semua tab (Title Case,
// tanpa kapital penuh, satu tingkat heading untuk seksi setara).
const SECTION_TITLE_CLASS = "text-xl font-semibold text-[var(--text)]";
function SectionHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      {sub ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{sub}</p> : null}
    </div>
  );
}
function fmtDayTick(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}
function sleepHours(sec: number | null): number {
  return sec == null ? 0 : Math.round((sec / 3600) * 10) / 10;
}
function fmtHours(sec: number | null): string {
  if (sec == null) return "—";
  // Step 0.6b (T8g): menit yang terbulatkan menjadi 60 harus menaikkan jam
  // (carry) — sisa 3.570+ detik tidak boleh menghasilkan "60 mnt".
  let h = Math.floor(sec / 3600);
  let m = Math.round((sec % 3600) / 60);
  if (m === 60) { h += 1; m = 0; }
  return h > 0 ? `${h} jam ${m} mnt` : `${m} mnt`;
}
function fmtDur(sec: number | null): string {
  if (sec == null) return "—";
  const totalSec = Math.round(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}j ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
function fmtKm(m: number | null): string {
  if (m == null) return "—";
  return `${(m / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`;
}
function actLabel(type: string): string {
  if (type === "running") return "Lari";
  if (type === "trail_running") return "Trail Run";
  if (type === "tennis_v2") return "Tenis";
  if (type === "lap_swimming") return "Renang";
  return type;
}
function actWhen(startLocal: string): string {
  const datePart = startLocal.slice(0, 10);
  const timePart = startLocal.slice(11, 16);
  return `${fmtDateShort(datePart)} · ${timePart} WIB`;
}
function effectLabel(raw: string | null): string | null {
  if (!raw) return null;
  const map: Record<string, string> = {
    AEROBIC_BASE: "Basis Aerobik",
    TEMPO: "Tempo",
    SPEED: "Kecepatan",
    THRESHOLD: "Ambang",
    RECOVERY: "Pemulihan",
  };
  return map[raw] ?? raw;
}

function StatTile({ label, value, unit, sub, color }: { label: string; value: string; unit?: string; sub?: string; color: string }) {
  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3.5 ring-1 ring-[var(--border)]">
      <p className="text-2xs font-semibold uppercase tracking-wider" style={{ color }}>{label}</p>
      <p className="font-display mt-1 text-3xl font-semibold leading-none text-[var(--text)]">
        {value}
        {unit ? <span className="ml-1 text-base font-medium text-[var(--dim)]">{unit}</span> : null}
      </p>
      {sub ? <p className="mt-1.5 text-xs text-[var(--dim)]">{sub}</p> : null}
    </div>
  );
}

function ChartCard({ title, unit, children, footer }: { title: string; unit: string; children: React.ReactNode; footer?: string }) {
  return (
    <section className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text)]">{title}</h3>
        <span className="text-xs text-[var(--dim)]">{unit}</span>
      </div>
      <div className="h-36 w-full">{children}</div>
      {footer ? <p className="mt-2 text-xs text-[var(--dim)]">{footer}</p> : null}
    </section>
  );
}

const tooltipStyle = {
  backgroundColor: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--text)",
  fontSize: 12,
} as const;

type Glance = NonNullable<Dash["atAGlance"]>;
type Detail = Dash["activityDetails"][string];

function fmtClock(iso: string | null | undefined): string {
  if (!iso || iso.length < 16) return "—";
  return iso.slice(11, 16);
}
function fmtKmh(mps: number | null | undefined): string {
  if (mps == null) return "—";
  return `${(mps * 3.6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km/jam`;
}
function paceFromSpeed(mps: number | null | undefined): string | null {
  if (mps == null || mps < 0.3) return null;
  const secPerKm = 1000 / mps;
  let mm = Math.floor(secPerKm / 60);
  let ss = Math.round(secPerKm % 60);
  if (ss === 60) { mm += 1; ss = 0; }
  return `${mm}:${String(ss).padStart(2, "0")} /km`;
}
function fmtPaceTick(v: number): string {
  const totalSec = Math.round(v * 60);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}
// Step 0.6b (T8c): inisial hari DUA huruf tak ambigu (Senin & Sabtu &
// Minggu tidak lagi sama-sama "S"): Sn, Sl, Rb, Km, Jm, Sb, Mg.
const DAY_INITIALS_2 = ["Mg", "Sn", "Sl", "Rb", "Km", "Jm", "Sb"];
function dayInitial(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return DAY_INITIALS_2[d.getDay()] ?? "—";
}
function splitLabel(raw: string | null | undefined): string {
  const map: Record<string, string> = {
    RWD_RUN: "Lari",
    RWD_WALK: "Jalan",
    RWD_STAND: "Berdiri",
    INTERVAL_ACTIVE: "Interval Aktif",
    INTERVAL_REST: "Interval Istirahat",
    INTERVAL_RECOVERY: "Pemulihan",
    LAP: "Lap",
  };
  return raw ? (map[raw] ?? raw) : "Split";
}

function Ring({ pct, size = 108, stroke = 10, color, children }: { pct: number | null; size?: number; stroke?: number; color: string; children: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * p) / 100} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function GlanceCard({ icon, title, sub, badge, className, children }: { icon: React.ReactNode; title: string; sub?: string; badge?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)] ${className ?? ""}`} aria-label={`At a Glance — ${title}`}>
      <h3 className="flex items-start justify-between gap-2 text-compact font-semibold text-[var(--text)]">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--accent)]">{icon}</span> {title}
          {sub ? <span className="font-normal text-[var(--dim)]">· {sub}</span> : null}
        </span>
        {badge ? (
          <span className={SEMENTARA_BADGE_CLASS}>{badge}</span>
        ) : null}
      </h3>
      <div className="mt-2 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

// Step 0.9b: kartu inline 1-lapis Physical Strain and Neural Recovery —
// kanvas kuadran SVG 2×2 dengan lintasan 7 hari. TANPA modal, TANPA
// klik-tembus, TANPA tombol CTA: seluruh isi (header, bar metadata,
// kanvas, AI PRESCRIPTION) tampil langsung di kartu.
function PhysicalStrainNeuralRecoveryCard({ block }: { block: PhysicalStrain }) {
  const view = strainCardView(block);
  if (!view) return null;
  const [qTl, qTr, qBl, qBr] = view.quadrants;
  const cornerLabel = (q: StrainQuadrant | undefined, x: number, yTop: number, anchor: "start" | "end") => {
    if (!q) return null;
    const words = q.label.split(" ");
    const first = words.length > 1 ? words.slice(0, -1).join(" ") : q.label;
    const second = words.length > 1 ? words[words.length - 1] : null;
    return (
      <text x={x} y={yTop} textAnchor={anchor} fontSize={4.6} fontWeight={600} fill={q.color} aria-hidden>
        <tspan x={x} dy={0}>{first}</tspan>
        {second ? <tspan x={x} dy={5.2}>{second}</tspan> : null}
      </text>
    );
  };
  return (
    <section className="col-span-1 flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)] sm:col-span-2" aria-label="At a Glance — Physical Strain and Neural Recovery">
      <h3 className="flex flex-wrap items-center gap-2 text-compact font-semibold text-[var(--text)]">
        Physical Strain and Neural Recovery
        <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-micro font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">Lintasan 7 hari</span>
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Seberapa berat beban fisikmu dibanding pemulihan tubuhmu, hari demi hari. Beban latihan membandingkan 7 hari terakhir dengan 4 minggu sebelumnya — di bawah 1 berarti lebih ringan dari biasanya.
      </p>
      {view.metaLeft || view.metaRight ? (
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
          <span className="text-[var(--dim)]">{view.metaLeft}</span>
          <span className="font-medium text-[var(--text)]">{view.metaRight}</span>
        </div>
      ) : null}
      {view.cakupanTeks ? (
        <p className="mt-1 text-2xs text-[var(--dim)]">{view.cakupanTeks}</p>
      ) : null}
      {view.hariParsialKronis ? (
        <p className="mt-1 text-2xs text-[var(--dim)]">{view.hariParsialKronis}</p>
      ) : null}
      <div className="mt-2 flex items-stretch gap-1.5">
        <div className="flex items-center" aria-hidden>
          <span className="text-micro font-medium whitespace-nowrap text-[var(--dim)]" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
            Pemulihan tubuh (Rendah ↓ • Tinggi ↑)
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <svg viewBox="0 0 100 100" className="h-[220px] w-full sm:h-[240px]" role="img" aria-label={`Kanvas kuadran lintasan 7 hari${view.metaRight ? `: ${view.metaRight}` : ""}`}>
            <rect x={0} y={0} width={49} height={49} rx={3} fill={qTl?.bg} />
            <rect x={51} y={0} width={49} height={49} rx={3} fill={qTr?.bg} />
            <rect x={0} y={51} width={49} height={49} rx={3} fill={qBl?.bg} />
            <rect x={51} y={51} width={49} height={49} rx={3} fill={qBr?.bg} />
            {cornerLabel(qTl, 3, 8, "start")}
            {cornerLabel(qTr, 97, 8, "end")}
            {cornerLabel(qBl, 3, 88.5, "start")}
            {cornerLabel(qBr, 97, 88.5, "end")}
            {view.points.length > 1 ? (
              <polyline points={view.polyline} fill="none" stroke="var(--dim)" strokeWidth={0.7} strokeDasharray="3 3" opacity={0.75} />
            ) : null}
            {view.points.map((p) => (
              <g key={p.date}>
                {p.isToday ? (
                  <circle cx={p.cx} cy={p.cy} r={7} fill="none" stroke={p.color} strokeWidth={1} opacity={0.55} aria-hidden />
                ) : null}
                <circle cx={p.cx} cy={p.cy} r={p.r} fill={p.color} opacity={p.opacity} stroke="var(--surface)" strokeWidth={0.6} />
                <text
                  x={p.cx}
                  y={p.cy + p.labelDy}
                  textAnchor="middle"
                  fontSize={p.isToday ? 5 : 4.2}
                  fontWeight={p.isToday ? 600 : 400}
                  fill="var(--text)"
                  opacity={p.isToday ? 1 : 0.65}
                  className="tabular-nums"
                  style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 2.2, strokeLinejoin: "round" }}
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
          <p className="mt-1 text-center text-micro font-medium text-[var(--dim)]">Beban fisik (Rendah → Tinggi)</p>
        </div>
      </div>
      <p className="mt-2.5 text-2xs leading-relaxed text-[var(--dim)]">
        <span className="font-semibold text-[var(--text)]">Arti status di peta: </span>
        {view.quadrants.map((q, i) => (
          <span key={q.id}>
            {i > 0 ? " · " : ""}
            <span className="font-semibold" style={{ color: q.color }}>{q.label}</span>{" "}
            {STRAIN_QUADRANT_GLOSS[q.id] ?? ""}
          </span>
        ))}
      </p>
      {view.aiPrescription ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5">
          <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Saran untukmu</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiPrescription) ?? view.aiPrescription}</p>
        </div>
      ) : null}
    </section>
  );
}

// Warna latar sel peta beban (Gelombang 3): ringan hijau, sedang
// kuning, berat merah; tidak_diketahui & kemungkinan_tidak_dipakai
// abu-abu netral (yang kedua bertepi putus-putus dari gaya sel);
// excluded abu bergaris pola lama hari latihan; future transparan.
const AMBIENT_CELL_BG: Record<AmbientStatus, string> = {
  ringan: "rgba(101,163,13,0.55)",
  sedang: "rgba(217,119,6,0.55)",
  berat: "rgba(225,29,72,0.55)",
  tidak_diketahui: "rgba(100,116,139,0.35)",
  kemungkinan_tidak_dipakai: "rgba(100,116,139,0.25)",
  excluded: "rgba(100,116,139,0.5)",
  future: "transparent",
};
// ---------- Gelombang 3: kartu "Beban di luar olahraga" ----------
// Menggantikan TOTAL kartu Ambient Strain cara lama (SPEC_UI_
// GELOMBANG3): judul persis "Beban di luar olahraga", mode ringkas
// memakai ringkasanTarget pipeline apa adanya (statusLabel menonjol,
// teksCakupan persis, baris dugaan hanya bila > 0, catatan kalibrasi
// kecil persis); grid 7 hari x 3 blok + blok Malam pola pakai HANYA di
// dalam expander. UI tidak menghitung ulang apa pun; angka penurunan
// baterai tidak pernah tampil di kartu ini.
function BebanLuarOlahragaCard({ block }: { block: AmbientStrain }) {
  const [open, setOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const view = ambientCardView(block);
  if (!view) return null;
  const activeKey = selectedKey ?? view.defaultKey;
  const activeVM = view.cellsInOrder.find((c) => c.key === activeKey) ?? view.cellsInOrder.find((c) => c.key === view.defaultKey) ?? null;
  const detail = ambientCellDetail(activeVM?.cell ?? null);
  return (
    <section className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label="Beban di luar olahraga">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-compact font-semibold text-[var(--text)]">{view.judul}</h3>
        {/* D130-G: chip tanggal = tanggal yang DINILAI
            (ringkasanTarget.date), bukan tanggal run/target. */}
        {view.tanggalJudul ? <span className="shrink-0 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">{fmtTanggalId(view.tanggalJudul)}</span> : null}
      </div>
      {view.statusLabel ? (
        <p className="mt-2 font-display text-2xl leading-tight font-semibold" style={{ color: view.statusColor ?? "var(--text)" }}>{view.statusLabel}</p>
      ) : null}
      {view.bebanTeks ? (
        <p className="mt-0.5 text-sm text-[var(--dim)]">Nilai beban <strong className="font-semibold text-[var(--text)]">{view.bebanTeks}</strong> — dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama</p>
      ) : null}
      {view.teksCakupan ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{view.teksCakupan}</p>
      ) : null}
      {/* D130-G: catatan pergeseran tanggal dinilai — kata per kata
          dari pipeline, teks kecil sekunder di bawah ringkasan. */}
      {view.catatanTarget ? (
        <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{view.catatanTarget}</p>
      ) : null}
      {view.catatanTerbit ? (
        <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{view.catatanTerbit}</p>
      ) : null}
      {view.dugaanTeks ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--amber)]">{view.dugaanTeks}</p>
      ) : null}
      {view.kalibrasiCatatan ? (
        <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{view.kalibrasiCatatan}</p>
      ) : null}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`Beban di luar olahraga — ${open ? "tutup" : "buka"} rincian mingguan`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="mt-3 flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="text-sm font-semibold text-[var(--text)]">Lihat rincian mingguan</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </div>
      {open ? (
        <div className="mt-3">
          {detail ? (
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs" aria-live="polite">
              <span className="font-semibold text-[var(--text)]">{detail.judul}</span>
              {detail.statusLabel ? <span className="font-semibold" style={{ color: activeVM?.statusColor ?? "var(--dim)" }}>{detail.statusLabel}</span> : null}
            </div>
          ) : null}
          <div className="space-y-1" role="group" aria-label="Peta beban mingguan 7 hari kali 3 bagian hari">
            <div className="grid items-end gap-1" style={{ gridTemplateColumns: "2.4rem repeat(7, minmax(0, 1fr))" }}>
              <span aria-hidden />
              {view.columns.map((c) => (
                // D130-G: kepala kolom = label hari + angka tanggal;
                // kolom tanggal dinilai berpenanda aksen sama kuatnya
                // dengan penanda sel terpilih (garis bawah aksen +
                // warna aksen + bobot semibold).
                <span
                  key={c.date}
                  className={`flex flex-col items-center text-center text-2xs leading-tight font-semibold ${c.dinilai ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
                  style={c.dinilai ? { boxShadow: "inset 0 -2px 0 var(--accent)" } : undefined}
                  aria-label={c.dinilai ? `${c.weekdayLabel} tanggal ${c.tanggalAngka} — tanggal yang dinilai` : undefined}
                >
                  <span>{c.weekdayLabel}</span>
                  <span className="tabular-nums">{c.tanggalAngka}</span>
                </span>
              ))}
            </div>
            {view.rows.map((row) => (
              <div key={row.blockId} className="grid items-center gap-1" style={{ gridTemplateColumns: "2.4rem repeat(7, minmax(0, 1fr))" }}>
                <span className="text-2xs font-semibold text-[var(--dim)]">{row.blockLabel}</span>
                {row.cells.map((vm) => {
                  const isActive = vm.key === activeKey;
                  const cellStyle: React.CSSProperties = {
                    backgroundColor: AMBIENT_CELL_BG[vm.status],
                    opacity: vm.status === "future" ? 0.45 : 1,
                    border: vm.putusPutus ? "1.5px dashed var(--dim)" : vm.status === "future" ? "1px solid var(--border)" : undefined,
                    backgroundImage: vm.status === "excluded"
                      ? "repeating-linear-gradient(45deg, rgba(255,255,255,0.16) 0 4px, transparent 4px 9px)"
                      : undefined,
                    boxShadow: isActive ? `0 0 0 2px var(--surface), 0 0 0 4px ${vm.statusColor}` : undefined,
                  };
                  const label = `${vm.cell.weekdayLabel} ${vm.cell.blockLabel} (${vm.cell.range}): ${vm.statusLabel}`;
                  return vm.interactive ? (
                    <button
                      key={vm.key}
                      type="button"
                      onClick={() => setSelectedKey(vm.key)}
                      aria-pressed={isActive}
                      aria-label={label}
                      className="h-9 min-h-9 rounded-md transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      style={cellStyle}
                    />
                  ) : (
                    <div key={vm.key} className="h-9 rounded-md" style={cellStyle} aria-hidden />
                  );
                })}
              </div>
            ))}
          </div>
          {detail ? (
            <div className="mt-2.5 text-xs leading-relaxed text-[var(--text)]">
              {detail.pesanKhusus ? (
                <p className="font-medium">{detail.pesanKhusus}</p>
              ) : (
                <>
                  {detail.bebanTeks ? <p>Nilai beban <strong>{detail.bebanTeks}</strong></p> : null}
                  {detail.cakupanTeks ? <p className="mt-0.5 text-[var(--dim)]">{detail.cakupanTeks}</p> : null}
                </>
              )}
              {detail.dugaanTeks ? <p className="mt-0.5 text-[var(--amber)]">{detail.dugaanTeks}</p> : null}
              {detail.catatanTerbit ? <p className="mt-0.5 text-[var(--dim)]">{detail.catatanTerbit}</p> : null}
            </div>
          ) : null}
          {view.malamTeks ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-compact font-semibold text-[var(--text)]">{view.malamJudul}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{view.malamTeks}</p>
              {view.malamDugaanTeks ? (
                <p className="mt-1 text-xs leading-relaxed text-[var(--amber)]">{view.malamDugaanTeks}</p>
              ) : null}
            </div>
          ) : null}
          {view.aiInsight ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Penjelasan untukmu</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiInsight) ?? view.aiInsight}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

// Step v1.0: kartu inline expandable Aktivitas Olahraga (7 hari
// terakhir) — lebar penuh di dasar grid At a Glance. Terlipat secara
// default; footer AI INSIGHT selalu tampil; panel sesi terbuka DI DALAM
// kartu di atas footer. Tanpa emoji (ikon garis tipis Lucide).
const SPORT_ZONE_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#fb923c", "#fb7185"];
function sportIcon(sportKey: string | null | undefined): React.ReactNode {
  const props = { size: 16, strokeWidth: 1.5 } as const;
  switch (sportKey) {
    case "lari": return <Footprints {...props} />;
    case "raket_padel": return <CircleDot {...props} />;
    case "bersepeda": return <Bike {...props} />;
    case "renang": return <Waves {...props} />;
    case "kekuatan": return <Dumbbell {...props} />;
    default: return <Activity {...props} />;
  }
}
function SportsSummary7dCard({ block }: { block: SportsSummary }) {
  const [open, setOpen] = useState(false);
  const view = sportsSummaryCardView(block);
  if (!view) return null;
  return (
    <section className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label="Aktivitas Olahraga 7 hari terakhir">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`Aktivitas Olahraga 7 hari terakhir — ${open ? "tutup" : "buka"} daftar sesi`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-compact font-semibold text-[var(--text)]">
            <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--accent)]"><Activity size={16} strokeWidth={1.5} /></span>
            Aktivitas Olahraga
            <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-micro font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">7 Hari Terakhir</span>
          </h3>
          <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </div>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm tabular-nums">
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalSessions}</strong> <span className="text-xs text-[var(--dim)]">sesi</span></span>
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalDurationTeks}</strong> <span className="text-xs text-[var(--dim)]">total durasi</span></span>
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalDistanceTeks}</strong> <span className="text-xs text-[var(--dim)]">total jarak</span></span>
        </div>
        {view.chips.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {view.chips.map((c, i) => (
              <span key={`${c.sportKey}-${i}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-medium text-[var(--text)] ring-1 ring-[var(--border)]">
                {c.summary ? null : <span aria-hidden className="inline-flex h-[18px] w-[18px] items-center justify-center text-[var(--accent)]">{sportIcon(c.sportKey)}</span>}
                {c.text}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {open ? (
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {view.activities.map((a) => (
            <article key={a.id} className="rounded-lg bg-[var(--surface2)] p-3 ring-1 ring-[var(--border)]">
              <div className="flex items-start justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--accent)]">{sportIcon(a.sportKey)}</span>
                  <span className="truncate">{a.title}</span>
                </p>
                <span className="shrink-0 text-2xs text-[var(--dim)] tabular-nums">{a.dateLabel}</span>
              </div>
              <p className="mt-0.5 text-2xs text-[var(--dim)] tabular-nums">{a.timeRange} · {a.durationTeks}</p>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--text)] tabular-nums">
                {a.distanceTeks ? <span>Jarak <strong>{a.distanceTeks}</strong></span> : null}
                {a.avgPace ? <span>Pace <strong>{a.avgPace}</strong></span> : null}
                {a.avgHr != null ? <span>Detak rata-rata <strong>{a.avgHr}</strong></span> : null}
                {a.maxHr != null ? <span>Detak maks <strong>{a.maxHr}</strong></span> : null}
              </div>
              {a.zoneWidths ? (
                <div className="mt-2">
                  <div className="flex h-2 w-full overflow-hidden rounded-full" role="img" aria-label={`Pembagian zona detak jantung (zona 1 paling ringan, zona 5 paling berat): ${a.zoneWidths.map((w, i) => `Zona ${i + 1} ${Math.round(w)}%`).join(", ")}`}>
                    {a.zoneWidths.map((w, i) => (
                      <div key={i} style={{ width: `${w}%`, backgroundColor: SPORT_ZONE_COLORS[i] ?? "#94a3b8" }} />
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-micro font-medium text-[var(--dim)]">
                    <span>Zona 1</span><span>Zona 2</span><span>Zona 3</span><span>Zona 4</span><span>Zona 5</span>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
      {view.aiInsight ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5">
          <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Penjelasan untukmu</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiInsight) ?? view.aiInsight}</p>
        </div>
      ) : null}
    </section>
  );
}

// ---------- Gelombang 2: strip "Wawasan Hari Ini" ----------
// Elemen pertama dashboard (SPEC_UI_GELOMBANG2 Bagian 1.2) dengan
// tampilan RAMPING (mandat user 2026-12-02): chip tingkat (selalu
// KATA) + judul makna + angka kunci sebagai sorotan visual besar +
// SATU baris ringkas pendek. Detail lengkap (ringkasan utuh bahasa
// awam, saran, dasar data awam) masuk expander "Lihat detail" per
// kartu, tertutup secara default — pola yang sama seperti expander
// "Angka Rinci Hari Ini". (Kartu skenario hutang 7 hari ke depan
// tidak lagi dirender sejak keputusan user 2026-12-02 23:03 — lihat
// penyaringan di wawasanStripView; pemetaan label verbatimnya di
// view-model dipertahankan apa adanya.) UI tidak mengarang kartu
// pengganti: blok kosong → komponen ini tidak dirender.
// Audit UX keterbacaan 2026-12-02 23:03 (perbaikan presentasi murni):
// tombol "Lihat detail" kini MENEMPEL DI DASAR kartu (kelas bersama
// WAWASAN_TOMBOL_DETAIL_CLASS, mt-auto) supaya baris tombol sejajar
// antar kartu dalam satu baris grid walau isi kartu beda tinggi —
// sebelumnya tombol melayang mengikuti panjang isi masing-masing.
function WawasanCard({ vm, utama }: { vm: WawasanCardVM; utama?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      aria-label={vm.judul}
      className={`flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)] ${utama ? "lg:col-span-2" : ""}`}
      style={{
        ...(vm.bingkaiPutus ? { border: "1px dashed var(--border)" } : {}),
        ...(vm.aksenVar ? { borderLeft: `3px solid ${vm.aksenVar}` } : {}),
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-2xs ${vm.chipClass}`}>{vm.chipText}</span>
        {vm.labelChip ? (
          <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{vm.labelChip}</span>
        ) : null}
      </div>
      <h3 className={`mt-2 text-base leading-snug text-[var(--text)] font-semibold`}>{vm.judul}</h3>
      {vm.sorotanNilai ? (
        <p className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{vm.sorotanNilai}</span>
          {vm.sorotanLabel ? <span className="text-xs leading-snug text-[var(--dim)]">{vm.sorotanLabel}</span> : null}
        </p>
      ) : null}
      {vm.sorotanTambahan ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{vm.sorotanTambahan}</p>
      ) : null}
      {vm.ringkasPendek ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ringkasPendek}</p>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Lihat"} detail wawasan: ${vm.judul}`}
        onClick={() => setOpen((v) => !v)}
        className={WAWASAN_TOMBOL_DETAIL_CLASS}
      >
        {open ? "Tutup detail" : "Lihat detail"}
        <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">{vm.ringkasan}</p>
          {vm.konteksRentang ? (
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.konteksRentang.charAt(0).toUpperCase() + vm.konteksRentang.slice(1)}.</p>
          ) : null}
          {vm.saran ? (
            <p className="text-sm leading-relaxed text-[var(--text)]">
              <span className="mr-1.5 text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Saran</span>
              {vm.saran}
            </p>
          ) : null}
          {vm.dasarAwam ? (
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.dasarAwam}</p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function WawasanStrip({ block }: { block: WawasanAtAGlance | null | undefined }) {
  const items = wawasanStripView(block);
  if (items.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Wawasan hari ini">
      {items.map((vm, i) => (
        <WawasanCard key={vm.id} vm={vm} utama={i === 0} />
      ))}
    </div>
  );
}

// ---------- Gelombang Cuaca + Kartu Harian: kartu "Hari ini sebaiknya bagaimana" ----------
// Tepat di bawah strip Wawasan Hari Ini (SPEC_UI_GELOMBANG_CUACA).
// Render MURNI dari blok kartuHarian lewat kartuHarianView: judul dari
// blok, baris pagi (maks 3) dengan teks + label sumber persis blok +
// sorotan angka kunci, item sore sebagai sub-bagian terpisah berlabel
// "Sore ini", dan expander "Mengapa saya melihat ini?" berisi alasan
// per baris, konteks cuaca (hanya di expander untuk status
// konteks-literatur, dengan atribusi blok), dan catatan blok. Blok
// absen → kartu tidak dirender sama sekali; pagiKosong → alasan blok
// apa adanya dan nol baris pagi.
function KartuLabelSumber({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{label}</span>
  );
}

function KartuHarianBarisItem({ baris }: { baris: KartuBarisVM }) {
  return (
    <li className="border-b border-[var(--border)] py-3 first:pt-2 last:border-0 last:pb-0">
      {baris.sorotan.length > 0 ? (
        <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          {baris.sorotan.map((s) => (
            <span key={s.label} className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{s.nilai}</span>
              <span className="text-xs text-[var(--dim)]">{s.label}</span>
            </span>
          ))}
        </p>
      ) : null}
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{baris.teks}</p>
      <p className="mt-1.5"><KartuLabelSumber label={baris.labelSumber} /></p>
    </li>
  );
}

function KartuHarianCard({ block }: { block: KartuHarian | null | undefined }) {
  const vm = kartuHarianView(block);
  const [open, setOpen] = useState(false);
  if (!vm.tampil || !vm.judul) return null;
  const alasanBaris = vm.pagi.filter((b) => b.alasan);
  const adaExpander = alasanBaris.length > 0 || vm.sore?.alasan || vm.ditekanTeks.length > 0 || vm.cuaca?.teks || vm.catatan;
  return (
    <section aria-label={vm.judul} className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Sun size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">{vm.judul}</h3>
      </div>
      {vm.pagiKosong ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{vm.alasanPagiKosong}</p>
      ) : (
        <ul>
          {vm.pagi.map((b) => (
            <KartuHarianBarisItem key={b.id} baris={b} />
          ))}
          {(vm.cuaca?.polaBaris ?? []).map((b) => (
            <KartuHarianBarisItem key={b.id} baris={b} />
          ))}
        </ul>
      )}
      {vm.sore ? (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">
            <Moon size={13} strokeWidth={1.5} aria-hidden /> Sore ini
          </p>
          {(vm.sore.targetTidurJam || vm.sore.jamKopiTerakhir) ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {vm.sore.targetTidurJam ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.sore.targetTidurJam}</span>
                  <span className="text-xs text-[var(--dim)]">target tidur malam ini</span>
                </span>
              ) : null}
              {vm.sore.jamKopiTerakhir ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.sore.jamKopiTerakhir}</span>
                  <span className="text-xs text-[var(--dim)]">kopi terakhir hari ini</span>
                </span>
              ) : null}
            </p>
          ) : null}
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.sore.teks}</p>
          {vm.sore.labelSumber ? (
            <p className="mt-1.5"><KartuLabelSumber label={vm.sore.labelSumber} /></p>
          ) : null}
        </div>
      ) : null}
      {adaExpander ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Tutup" : "Buka"} penjelasan: Mengapa saya melihat ini?`}
            onClick={() => setOpen((v) => !v)}
            className="mt-3 inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-1 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Mengapa saya melihat ini?
            <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open ? (
            <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">
              {alasanBaris.length > 0 ? (
                <ul className="space-y-1.5">
                  {alasanBaris.map((b) => (
                    <li key={b.id} className="text-xs leading-relaxed text-[var(--dim)]">{b.alasan}</li>
                  ))}
                </ul>
              ) : null}
              {vm.sore?.alasan ? (
                <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.sore.alasan}</p>
              ) : null}
              {vm.ditekanTeks.length > 0 ? (
                <ul className="space-y-1.5">
                  {vm.ditekanTeks.map((s, i) => (
                    <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{s}</li>
                  ))}
                </ul>
              ) : null}
              {vm.cuaca?.teks ? (
                <div>
                  <p className="text-sm leading-relaxed text-[var(--dim)]">{vm.cuaca.teks}</p>
                  {vm.cuaca.labelSumber ? (
                    <p className="mt-1.5"><KartuLabelSumber label={vm.cuaca.labelSumber} /></p>
                  ) : null}
                  {vm.cuaca.atribusi ? (
                    <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{vm.cuaca.atribusi}</p>
                  ) : null}
                </div>
              ) : null}
              {vm.catatan ? (
                <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

// ---------- Program Blueprint v2.0: komponen kartu ----------
// Semua kartu render MURNI dari view-model blok (salinan identik
// server): angka & teks dari blok pipeline, kartu ramping (judul +
// angka kunci + satu baris, rincian di expander), kontrol baru
// berukuran sentuh ≥44px, warna status selalu disertai kata.
const BLUEPRINT_CARD_CLASS = "mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]";
function BlueprintExpander({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Buka"} rincian: ${label}`}
        onClick={() => setOpen((v) => !v)}
        className="mt-2 inline-flex min-h-[44px] items-center gap-1 self-start rounded-lg px-1 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {label}
        <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">{children}</div> : null}
    </>
  );
}
function BlueprintCardHead({ icon, title, chip }: { icon: React.ReactNode; title: string; chip?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[var(--accent)]" aria-hidden>{icon}</span>
      <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
      {chip}
    </div>
  );
}

// Baris halus Konteks Hidup (M6): hanya tampil bila blok membawa
// saran tag pemicu atau kandidat pulih; selain itu tidak dirender.
// SI-39 (D167-G): peta label saran Konteks Hidup -> preset logger.
// Label saran pipeline adalah label bebas; hanya yang memetakan
// persis ke satu preset yang menjadi pintasan ketuk (perilaku
// identik dengan baris ketuk-cepat Jurnal: sumber ketuk_satu,
// terkonfirmasi). Label lain tetap teks biasa.
const SARAN_TAG_KE_PRESET: Record<string, string> = {
  "Kurang fit": "sakit",
  "Kerjaan padat": "kerja_larut",
  "Makan kemalaman": "makan_larut",
  "Begadang": "catatan_bebas",
};

function KonteksHidupBaris({ block }: { block: KonteksHidup | null | undefined }) {
  const queryClient = useQueryClient();
  const vm = konteksHidupView(block);
  const [strukTag, setStrukTag] = useState<string | null>(null);
  const ketukTag = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      const p = lifeEventPresetsOf(null).find((x) => x.id === payload.tipe);
      setStrukTag(`Tercatat: ${p?.label ?? payload.tipe} · ${fmtTanggalLogger(payload.tanggal)} — menunggu dieksekusi agen pada sinkron berikutnya.`);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
  });
  if (!vm.tampil) return null;
  const tanggalBlok = block?.tanggal ?? null;
  return (
    <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]" role="note" aria-label="Konteks hidup">
      {vm.kandidatTeks ? (
        <p className="text-sm leading-relaxed text-[var(--text)]">{vm.kandidatTeks}</p>
      ) : null}
      {vm.saranTag.length > 0 ? (
        <p className="text-sm leading-relaxed text-[var(--text)]">
          Hari ini beberapa angkamu jauh dari kebiasaanmu. Mungkin ada sebabnya — ketuk untuk mencatatnya:{" "}
          <span className="mt-1 flex flex-wrap gap-1.5">
            {vm.saranTag.map((tg) => {
              const presetId = SARAN_TAG_KE_PRESET[tg];
              const preset = presetId ? lifeEventPresetsOf(null).find((x) => x.id === presetId) : null;
              return preset && tanggalBlok ? (
                <button
                  key={tg}
                  type="button"
                  aria-label={`Catat konteks ${preset.label} untuk ${fmtTanggalLogger(tanggalBlok)}`}
                  disabled={ketukTag.isPending}
                  onClick={() => ketukTag.mutate({
                    kind: "tambah",
                    tanggal: tanggalBlok,
                    tipe: preset.id,
                    label: preset.label,
                    ...(loggerKelasUntukPreset(preset.id) ? { kelas: loggerKelasUntukPreset(preset.id) as string } : {}),
                    sumber: "ketuk_satu",
                    statusKonfirmasi: "terkonfirmasi",
                    asalPemicu: "ketuk_satu",
                    confirmed: true,
                    kecualikanBaseline: preset.kecualikanDefault,
                  })}
                  className="inline-flex min-h-[32px] items-center rounded-full bg-[var(--surface2)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--accent)] disabled:opacity-50"
                >
                  {tg}
                </button>
              ) : (
                <span key={tg} className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{tg}</span>
              );
            })}
          </span>
        </p>
      ) : null}
      {strukTag ? <p className="mt-1.5 text-xs font-medium text-[var(--accent)]" role="status">{strukTag}</p> : null}
      {vm.sinyal.length > 0 ? (
        <ul className="mt-1.5 space-y-0.5">
          {vm.sinyal.map((s, i) => (
            <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(s) ?? s}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// Kartu Kesiapan Hari Ini (M1) — Dashboard lapisan 1.
function KesiapanCard({ block }: { block: Kesiapan | null | undefined }) {
  const vm = kesiapanView(block);
  if (!vm.tampil) return null;
  const zonaWarna = vm.zonaKelas === "hijau" ? "var(--lime)" : vm.zonaKelas === "kuning" ? "var(--amber)" : vm.zonaKelas === "merah" ? "var(--rose)" : "var(--dim)";
  return (
    <section aria-label="Kesiapan Hari Ini" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Gauge size={16} strokeWidth={1.5} />} title="Kesiapan Hari Ini" />
      {vm.aktif ? (
        <>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="font-display text-5xl font-semibold leading-none text-[var(--text)]">{vm.skor}</span>
            <span className="text-sm text-[var(--dim)]">dari 100</span>
            {vm.zonaKata ? (
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-[#0f172a]" style={{ backgroundColor: zonaWarna }}>{vm.zonaKata}</span>
            ) : null}
          </p>
          {vm.alasan ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{bahasaAwamTeks(vm.alasan) ?? vm.alasan}</p> : null}
          {vm.labelSebabZona ? (
            <p className="mt-2">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: "rgba(251, 113, 133, 0.16)", color: "var(--rose)" }}>{vm.labelSebabZona}</span>
            </p>
          ) : null}
          {vm.arahAktivitas ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.arahAktivitas}</p> : null}
          <BlueprintExpander label="Rincian skor">
            <ul className="space-y-2.5">
              {vm.komponen.map((k) => (
                <li key={k.kunci}>
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text)]">{k.label}</span>
                    <span className="text-sm text-[var(--dim)]">
                      skor <strong className="text-[var(--text)]">{k.skorTeks ?? "—"}</strong>
                      {k.bobotPersen != null ? <> · bobot {k.bobotPersen}%</> : null}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{k.penjelasan}</p>
                  {k.detailTeks ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{k.detailTeks}</p> : null}
                </li>
              ))}
            </ul>
            {vm.batasTeks ? <p className="text-xs font-medium leading-relaxed text-[var(--amber)]">{vm.batasTeks}</p> : null}
            {vm.keyakinanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Keyakinan: {vm.keyakinanTeks}</p> : null}
            {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.belumCukupTeks ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.belumCukupTeks}</p> : null}
          {vm.komponenHilangTeks ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.komponenHilangTeks}</p> : null}
        </>
      )}
    </section>
  );
}

// Kartu Radar Kondisi Tubuh (M8) — catatan "bukan diagnosis" dari
// blok SELALU tampil di badan kartu, bukan hanya di expander.
function RadarKondisiCard({ block }: { block: RadarAnomali | null | undefined }) {
  const vm = radarAnomaliView(block);
  if (!vm.tampil) return null;
  const warna = vm.statusKelas === "tenang" ? "var(--lime)" : vm.statusKelas === "pantau" ? "var(--amber)" : vm.statusKelas === "waspada" ? "var(--rose)" : "var(--dim)";
  return (
    <section aria-label="Radar Kondisi Tubuh" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead
        icon={<Radar size={16} strokeWidth={1.5} />}
        title="Radar Kondisi Tubuh"
        chip={vm.statusKata ? (
          <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-[#0f172a]" style={{ backgroundColor: warna }}>{vm.statusKata}</span>
        ) : undefined}
      />
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
        {vm.jumlahSinyal != null && vm.jumlahSinyal > 0 ? `${vm.jumlahSinyal} tanda tubuh bergeser dari kebiasaanmu hari ini.` : "Tidak ada tanda tubuh yang bergeser berarti hari ini."}
      </p>
      {vm.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      {(vm.sinyalAktif.length > 0 || vm.konteksCatatan || vm.catatanSidikJari) ? (
        <BlueprintExpander label="Tanda yang terpantau">
          {vm.sinyalAktif.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--text)]">
              {vm.sinyalAktif.map((s) => <li key={s.kunci}>{s.label}</li>)}
            </ul>
          ) : null}
          {vm.konteksCatatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.konteksCatatan}</p> : null}
          {vm.riwayatTotal != null ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dalam 28 hari terakhir radar mencatat {vm.riwayatTotal} hari dengan tanda bergeser.</p> : null}
          {vm.catatanSidikJari ? <p className="text-xs leading-relaxed text-[var(--dim)]">Sidik jari pra-sakit: {vm.catatanSidikJari}.</p> : null}
        </BlueprintExpander>
      ) : null}
    </section>
  );
}

// Kartu Brief Malam (M10) — baris blok apa adanya + label sumber.
function BriefMalamCard({ block }: { block: BriefMalam | null | undefined }) {
  const vm = briefMalamView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul ?? "Brief malam"} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<FileText size={16} strokeWidth={1.5} />} title={vm.judul ?? "Brief malam"} />
      <ul>
        {vm.baris.map((b, i) => (
          <li key={i} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
            <p className="text-sm leading-relaxed text-[var(--text)]">{b.teks}</p>
            {b.sumber ? <p className="mt-1.5"><KartuLabelSumber label={b.sumber} /></p> : null}
          </li>
        ))}
      </ul>
      {vm.targetTidur ? (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-[var(--text)]">
          <span>Target tidur malam ini</span>
          <span className="font-display text-2xl font-semibold leading-none">{vm.targetTidur.jam}</span>
          {vm.targetTidur.bertahapJam ? <span className="text-xs text-[var(--dim)]">lewat jalur bertahap: {vm.targetTidur.bertahapJam}</span> : null}
          {vm.targetTidur.sumber ? <KartuLabelSumber label={vm.targetTidur.sumber} /> : null}
        </p>
      ) : null}
      {vm.persiapan ? (
        <div className="mt-2 border-t border-[var(--border)] pt-2.5">
          <p className="text-sm leading-relaxed text-[var(--text)]">{vm.persiapan.teks}</p>
          {vm.persiapan.sumber ? <p className="mt-1.5"><KartuLabelSumber label={vm.persiapan.sumber} /></p> : null}
        </div>
      ) : null}
      {vm.catatanBahasa ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBahasa}</p> : null}
    </section>
  );
}

// Kartu Beban Latihan (M2, TRIMP) — Dashboard lapisan 2.
function BebanLatihanCard({ block }: { block: BebanLatihan | null | undefined }) {
  const vm = bebanLatihanView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Beban Latihan" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Activity size={16} strokeWidth={1.5} />} title="Beban Latihan" />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.trimpHariIniTeks ?? "—"}</span>
          <span className="text-xs text-[var(--dim)]">beban hari ini (TRIMP)</span>
        </span>
        {vm.formKata ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.formKata}</span>
            <span className="text-xs text-[var(--dim)]">Form {vm.tsbTeks ?? ""}</span>
          </span>
        ) : null}
      </p>
      <BlueprintExpander label="Rincian beban">
        {vm.seri.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Beban harian 28 hari terakhir (TRIMP)</p>
            <div className="mt-1.5 h-40 w-full" role="img" aria-label="Grafik beban latihan harian 28 hari terakhir dalam TRIMP">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={vm.seri} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [fmtAngkaAwam(Number(v ?? 0)), "TRIMP"]} />
                  <Area type="monotone" dataKey="trimp" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.22} strokeWidth={2} name="TRIMP" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : null}
        <dl className="space-y-1.5 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Beban 7 hari (kelelahan yang menumpuk)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.atlTeks ?? "—"}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Kebugaran dasar 42 hari</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.ctlTeks ?? "—"}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Form (kesegaran)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.formKata ?? "—"}{vm.tsbTeks ? ` (${vm.tsbTeks})` : ""}</dd>
          </div>
        </dl>
        {vm.acwrTeks ? (
          <div className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
            <p className="text-sm text-[var(--text)]">
              Perbandingan beban versi TRIMP: <strong>{vm.acwrTeks}</strong>{vm.acwrLabel ? <> — {vm.acwrLabel}</> : null}
            </p>
            {vm.acwrMetode ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Metode: {vm.acwrMetode}. Ini berbeda dari angka &quot;Beban latihan&quot; di kartu Physical Strain yang memakai metode lama (beban sesi) — keduanya ditampilkan dengan label metodenya masing-masing.</p> : null}
          </div>
        ) : null}
        {vm.fokus ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Fokus beban 4 minggu terakhir</p>
            <ul className="mt-1 space-y-0.5 text-sm text-[var(--text)]">
              {vm.fokus.rendahTeks ? <li>Aerobik ringan: {vm.fokus.rendahTeks}</li> : null}
              {vm.fokus.tinggiTeks ? <li>Aerobik kuat: {vm.fokus.tinggiTeks}</li> : null}
              {vm.fokus.anaerobikTeks ? <li>Sangat berat (anaerobik): {vm.fokus.anaerobikTeks}</li> : null}
            </ul>
            {vm.fokus.metode ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.fokus.metode}</p> : null}
          </div>
        ) : null}
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          {vm.sesiTanpaHRJumlah === 0
            ? "Semua sesi pada 28 hari terakhir punya data detak jantung."
            : `${vm.sesiTanpaHRJumlah} sesi tanpa data detak jantung pada 28 hari terakhir — beban sesi itu ditandai "HR tidak tersedia", bukan nol.`}
        </p>
        {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      </BlueprintExpander>
    </section>
  );
}

// Kartu Pelatih Tidur (M3) — Dashboard lapisan 2.
function PelatihTidurCard({ block }: { block: PelatihTidur | null | undefined }) {
  const vm = pelatihTidurView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Pelatih Tidur" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title="Pelatih Tidur" />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {vm.targetJam ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.targetJam}</span>
            <span className="text-xs text-[var(--dim)]">target mulai tidur malam ini</span>
          </span>
        ) : null}
        {vm.kebutuhanTeks ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.kebutuhanTeks}</span>
            <span className="text-xs text-[var(--dim)]">kebutuhan tidur malam ini</span>
          </span>
        ) : null}
      </p>
      <BlueprintExpander label="Rincian pelatih tidur">
        {vm.rincian.length > 0 ? (
          <dl className="space-y-1.5 text-sm">
            {vm.rincian.map((r) => (
              <div key={r.label} className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">{r.label}</dt>
                <dd className="font-semibold text-[var(--text)]">{r.nilai}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {vm.utangJamTeks ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Utang tidur 7 hari: <strong>{vm.utangJamTeks}</strong>
            {vm.utangLabel ? <span className="text-[var(--dim)]"> ({vm.utangLabel.replace(/^utang 7 hari /, "")})</span> : null}
            <span className="block text-xs text-[var(--dim)]">Angka ini bahan hitung pelatih tidur — kartu hutang tidur utama tetap menampilkan rentangnya sendiri.</span>
          </p>
        ) : null}
        {vm.jalurBertahapJam ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Jalur bertahap: majukan jam tidur 15 menit tiap pekan menuju target — jam tidur bertahapmu saat ini <strong>{vm.jalurBertahapJam}</strong>{vm.jamBangun ? <>, bangun rencana {vm.jamBangun}</> : null}.
          </p>
        ) : null}
        {vm.konsistensi ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Keteraturan tidur{vm.konsistensi.skorTeks ? <> skor <strong>{vm.konsistensi.skorTeks}</strong></> : null}
            {vm.konsistensi.nMalam ? <> dari {vm.konsistensi.nMalam} malam</> : null}
            {vm.konsistensi.mulaiTeks ? <>; {vm.konsistensi.mulaiTeks}</> : null}
            {vm.konsistensi.bangunTeks ? <>; {vm.konsistensi.bangunTeks}</> : null}.
          </p>
        ) : null}
        <dl className="space-y-1.5 text-sm">
          {vm.nadir ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Titik terendah detak malam</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.nadir.jam ?? "—"}{vm.nadir.bpmTeks ? ` · ${vm.nadir.bpmTeks}` : ""}</dd>
            </div>
          ) : null}
          {vm.midpoint ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Titik tengah tidur</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.midpoint.jam ?? "—"}</dd>
            </div>
          ) : null}
          {vm.recharge ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Laju isi ulang Body Battery</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.recharge.poinPerJamTeks ?? "—"}</dd>
            </div>
          ) : null}
        </dl>
        {vm.midpoint?.simpanganTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Titik tengah tidur {vm.midpoint.simpanganTeks}.</p> : null}
        {vm.recharge ? <p className="text-xs leading-relaxed text-[var(--dim)]">Laju isi ulang semalam: {vm.recharge.chargedTeks ?? "—"}{vm.recharge.durasiTeks ? ` ${vm.recharge.durasiTeks}` : ""}.</p> : null}
        {vm.keyakinanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Keyakinan: {vm.keyakinanTeks}</p> : null}
        {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      </BlueprintExpander>
    </section>
  );
}

// Kartu Pola Wawasan (keluarga W) — Dashboard lapisan 2 (Tahap 2
// D138-G, keputusan user 2026-12-03 09:56). Render MURNI dari blok
// polaWawasan lewat polaWawasanView: judul W08 + satu baris ringkas +
// angka kunci menonjol + label sumber; rincian di expander (rincian
// W08, daftar pola terbit lain, hitungan pola ditahan, catatan
// kejujuran). Blok absen → kartu tidak dirender sama sekali.
function PolaWawasanCard({ block }: { block: PolaWawasan | null | undefined }) {
  const vm = polaWawasanView(block);
  if (!vm.tampil || !vm.w08) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Repeat size={16} strokeWidth={1.5} />} title={vm.judul} />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.angkaKunciTeks ?? "—"}</span>
          <span className="text-xs text-[var(--dim)]">kekuatan hubungan{vm.angkaKunciSub ? ` · ${vm.angkaKunciSub}` : ""}</span>
        </span>
      </p>
      {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
      <p className="mt-1.5"><KartuLabelSumber label={vm.labelSumber} /></p>
      <BlueprintExpander label="Rincian pola">
        <div>
          <p className="text-xs font-semibold text-[var(--dim)]">Rincian pola utama</p>
          <dl className="mt-1.5 space-y-1.5 text-sm">
            {vm.w08.rentangTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Rentang keyakinan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.rentangTeks}</dd>
              </div>
            ) : null}
            {vm.w08.pFdrTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Nilai p terkoreksi</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.pFdrTeks}</dd>
              </div>
            ) : null}
            {vm.w08.pasanganTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Dasar hitungan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.pasanganTeks}</dd>
              </div>
            ) : null}
            {vm.w08.asal ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Asal temuan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.asal}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">
            Rentang keyakinan yang tidak menyentuh nol dan nilai p terkoreksi di bawah 0,05 adalah syarat pola dinyatakan lolos gerbang bukti. Nilai p adalah peluang pola seperti ini muncul hanya karena kebetulan.
          </p>
        </div>
        {vm.polaLain.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Pola terbukti lainnya di datamu</p>
            <ul>
              {vm.polaLain.map((p) => (
                <li key={p.id} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
                  <p className="text-sm font-semibold text-[var(--text)]">{p.labelTampil}</p>
                  {p.kalimat ? <p className="mt-0.5 text-sm leading-relaxed text-[var(--text)]">{p.kalimat}</p> : null}
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    {[p.kekuatanTeks, p.rentangTeks ? `rentang ${p.rentangTeks}` : null, p.pasanganTeks, p.pFdrTeks ? `nilai p ${p.pFdrTeks}` : null].filter(Boolean).join(" · ")}
                  </p>
                  {p.asal ? <p className="mt-0.5 text-2xs text-[var(--dim)]">{p.asal}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {vm.hitunganTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.hitunganTeks}</p> : null}
        <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanKejujuran}</p>
      </BlueprintExpander>
    </section>
  );
}

// Kartu Pita HRV (SI-13, D141-G) di Dashboard lapisan 2, sesudah
// kartu Pola Wawasan. Render MURNI dari pitaHrvView: judul + satu
// baris ringkas (posisi saat ini) + angka kunci menonjol (nilai
// gulir 7 malam vs pita pribadi); rincian cara membaca + CV +
// catatan kejujuran di expander. statusData "belum cukup" →
// keadaan jujur tanpa angka; blok absen → kartu tidak dirender.
function PitaHrvCard({ block }: { block: PitaHrv | null | undefined }) {
  const vm = pitaHrvView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<HeartPulse size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.belumCukup ? (
        <>
          {vm.ringkas ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.alasan ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{vm.alasan}</p> : null}
          {vm.jendelaTeks ? <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{vm.jendelaTeks}</p> : null}
          {vm.baselineTeks ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.baselineTeks}</p> : null}
        </>
      ) : (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.gulirTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">{vm.gulirSub ?? "rata-rata 7 malam terakhir"}</span>
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.pitaTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">pita normalmu</span>
            </span>
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca pita ini">
            <p className="text-sm leading-relaxed text-[var(--text)]">
              Pita ini adalah rentang HRV yang biasa untukmu: dibentuk dari kebiasaan 28 hari sebelumnya{vm.baselineTeks ? ` (${vm.baselineTeks})` : ""}. Yang dibandingkan bukan HRV satu malam, melainkan rata-rata 7 malam terakhir{vm.jendelaTeks ? ` — ${vm.jendelaTeks}` : ""}. Selama rata-rata itu berada di dalam pita, keadaanmu masih dalam kebiasaanmu sendiri; di bawah pita berarti rata-rata 7 malammu lebih rendah dari biasanya, di atas pita berarti lebih tinggi dari biasanya.
            </p>
            <dl className="space-y-1.5 text-sm">
              {vm.lnTeks ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[var(--dim)]">Rata-rata 7 malam (skala log)</dt>
                  <dd className="font-semibold text-[var(--text)]">{vm.lnTeks}</dd>
                </div>
              ) : null}
              {vm.cvTeks ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[var(--dim)]">Naik-turun 7 hari terakhir (CV)</dt>
                  <dd className="font-semibold text-[var(--text)]">{vm.cvTeks}</dd>
                </div>
              ) : null}
            </dl>
            {vm.cvTeks ? (
              <p className="text-2xs leading-relaxed text-[var(--dim)]">
                CV menunjukkan seberapa besar HRV-mu berayun dari malam ke malam dalam 7 hari terakhir: angka kecil berarti stabil, angka besar berarti naik-turunnya lebar. Angka ini hanya gambaran — tidak ada vonis baik atau buruk darinya.
              </p>
            ) : null}
            {vm.labelBlok ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.labelBlok}</p> : null}
            {vm.catatanBlok ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanBlok}</p> : null}
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanKejujuran}</p>
          </BlueprintExpander>
        </>
      )}
    </section>
  );
}

// Kartu Detak Jantung Malam (SI-26, bundel D142-G) — Dashboard lapis
// 2. Ramping: nilai malam terakhir menonjol; statusData "belum cukup"
// tampil jujur di badan kartu sementara nilai malam tetap terlihat.
function HrMalamCard({ block }: { block: HrMalam | null | undefined }) {
  const vm = hrMalamView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.cukup ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.medianTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">detak tengah malam terakhir</span>
            </span>
            {vm.minimumTeks ? (
              <span className="flex items-baseline gap-1.5">
                <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.minimumTeks}</span>
                <span className="text-xs text-[var(--dim)]">terendah semalam</span>
              </span>
            ) : null}
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.baselineTeks ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Pembanding: {vm.baselineTeks}.</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca angka ini">
            {vm.cakupanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dihitung {vm.cakupanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.medianTeks || vm.minimumTeks ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {vm.medianTeks ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.medianTeks}</span>
                  <span className="text-xs text-[var(--dim)]">detak tengah malam terakhir</span>
                </span>
              ) : null}
              {vm.minimumTeks ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.minimumTeks}</span>
                  <span className="text-xs text-[var(--dim)]">terendah semalam</span>
                </span>
              ) : null}
            </p>
          ) : null}
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.statusTeks ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.statusTeks}</p> : null}
          <BlueprintExpander label="Kenapa pembandingnya belum ada">
            {vm.alasan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.alasan}.</p> : null}
            {vm.cakupanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Nilai malam terakhir dihitung {vm.cakupanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      )}
    </section>
  );
}

// Kartu Kerataan Minggu Latihan (SI-27, bundel D142-G) — Dashboard
// lapis 2. Ditafsir HANYA terhadap riwayat pribadi; tidak ada ambang
// umum/literatur yang ditampilkan di kartu ini.
function KerataanMingguCard({ block }: { block: KerataanMinggu | null | undefined }) {
  const vm = kerataanMingguView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Activity size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.cukup ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.kerataanTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">kerataan minggu ini</span>
            </span>
            {vm.persentilTeks ? <span className="text-xs text-[var(--dim)]">{vm.persentilTeks}</span> : null}
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca angka ini">
            <p className="text-sm leading-relaxed text-[var(--text)]">
              Angka kerataan membandingkan sebaran beban harianmu minggu ini dengan beban rata-ratanya: mendekati 0 berarti bebanmu menyebar — ada hari berat dan hari ringan; semakin besar berarti bebanmu makin merata dari hari ke hari. Penilaiannya hanya terhadap minggumu sendiri, bukan terhadap patokan umum.
            </p>
            {vm.bebanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Minggu ini: {vm.bebanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.alasan ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.alasan}</p> : null}
          {vm.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
        </>
      )}
    </section>
  );
}

// Bagian Kecerdasan Lari (M4) di halaman detail aktivitas lari.
function KecerdasanLariSection({ block, activityId }: { block: KecerdasanLari | null | undefined; activityId: number | null | undefined }) {
  const vm = kecerdasanLariSesiView(block, activityId);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Kecerdasan Lari" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <BlueprintCardHead icon={<Footprints size={16} strokeWidth={1.5} />} title="Kecerdasan Lari" />
      <dl className="mt-2 space-y-1.5 text-sm">
        {vm.efTeks ? (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Efisiensi lari (EF)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.efTeks}</dd>
          </div>
        ) : null}
        {vm.decouplingKata || vm.decouplingLabel ? (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Daya tahan paruh kedua</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.decouplingKata ?? vm.decouplingLabel}</dd>
          </div>
        ) : null}
      </dl>
      {vm.decouplingKata && vm.decouplingLabel ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Penilaian pelatih: {vm.decouplingLabel}{vm.decouplingPersenTeks ? <> (penurunan irama {vm.decouplingPersenTeks})</> : null}.</p>
      ) : null}
      {!vm.sumberSeri ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Seri detak sesi ini tidak tersedia, jadi daya tahan paruh kedua belum bisa dinilai untuk sesi ini.</p>
      ) : null}
      {vm.lonjakanTerdeteksi && vm.lonjakanLabel ? (
        <div className="mt-2">
          <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--amber)] ring-1 ring-[var(--border)]">{vm.lonjakanLabel}</span>
          {vm.lonjakanRasioTeks ? (
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              Jarak sesi ini {vm.lonjakanRasioTeks}{vm.lonjakanDasarTeks ? ` (${vm.lonjakanDasarTeks})` : ""}. Penanda ini hanya menggambarkan jaraknya — bukan ramalan cedera.
            </p>
          ) : null}
        </div>
      ) : null}
      {vm.ringkasanLonjakanTeks ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{vm.ringkasanLonjakanTeks}</p>
      ) : null}
      {vm.cadencePeringatan ? (
        <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium leading-relaxed text-[var(--amber)] ring-1 ring-[var(--border)]" role="note">{vm.cadencePeringatan}</p>
      ) : null}
    </section>
  );
}

// Expander Stres & Ketahanan (M7) di dalam kartu stres.
function StresKetahananExpander({ block }: { block: StresResiliensi | null | undefined }) {
  const vm = stresResiliensiView(block);
  if (!vm.tampil) return null;
  return (
    <div className="mt-3 border-t border-[var(--border)] pt-1">
      <BlueprintExpander label="Stres & Ketahanan">
        {vm.kelasHari ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Hari ini termasuk <strong>{vm.kelasHari === "kerja/mental" ? "hari kerja/mental" : vm.kelasHari === "fisik" ? "hari fisik" : vm.kelasHari === "campuran" ? "hari campuran" : "hari ringan"}</strong>
            {vm.alasanHari ? <> — {vm.alasanHari}</> : null}.
          </p>
        ) : null}
        {vm.hitungan.length > 0 ? (
          <p className="text-xs leading-relaxed text-[var(--dim)]">14 hari terakhir: {vm.hitungan.map((h) => `${h.label} ${h.jumlah}`).join(" · ")}.</p>
        ) : null}
        {vm.lag.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Sesudah hari berat, biasanya:</p>
            <ul className="mt-1 space-y-1.5">
              {vm.lag.map((l, i) => (
                <li key={i} className="text-sm leading-relaxed text-[var(--text)]">
                  <span className="font-semibold">{l.lagLabel}:</span> {l.metrikLabel} {l.arahTeks}
                  {l.keyakinanTeks ? <span className="text-[var(--dim)]"> · {l.keyakinanTeks}</span> : null}
                </li>
              ))}
            </ul>
            {vm.catatanLag ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanLag}</p> : null}
          </div>
        ) : null}
        {vm.resiliensi.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Ketahanan 4 pekan terakhir:</p>
            <ul className="mt-1 space-y-1">
              {vm.resiliensi.map((w, i) => (
                <li key={i} className="text-sm leading-relaxed text-[var(--text)]">
                  {w.rentangTeks}: {w.label ?? `${w.stresTinggi ?? 0} hari stres tinggi · ${w.pemulihan ?? 0} hari pemulihan`}
                </li>
              ))}
            </ul>
            {vm.catatanResiliensi ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanResiliensi}</p> : null}
          </div>
        ) : null}
        {vm.decay ? (
          <p className="text-xs leading-relaxed text-[var(--dim)]">Waktu pulih stres {vm.decay.statusTeks}{vm.decay.alasan ? <> — {vm.decay.alasan}</> : null}</p>
        ) : null}
      </BlueprintExpander>
    </div>
  );
}

// Kartu Peta Pengaruh Tidur (M9) di Tren.
function PetaPengaruhTidurCard({ block }: { block: Healthspan | null | undefined }) {
  const vm = petaPengaruhTidurView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Peta Pengaruh Tidur" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title="Peta Pengaruh Tidur" />
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[430px] text-left text-sm">
          <thead>
            <tr className="text-xs text-[var(--dim)]">
              <th scope="col" className="py-1 pr-2 font-semibold">Lama tidur</th>
              <th scope="col" className="py-1 pr-2 font-semibold">Detak istirahat esok</th>
              <th scope="col" className="py-1 pr-2 font-semibold">Daya pulih esok (HRV)</th>
              <th scope="col" className="py-1 font-semibold">Keyakinan</th>
            </tr>
          </thead>
          <tbody>
            {vm.bins.map((b) => (
              <tr key={b.label} className="border-t border-[var(--border)]">
                <td className="py-1.5 pr-2 font-semibold text-[var(--text)]">{b.label}<span className="block text-2xs font-normal text-[var(--dim)]">{b.nTeks}</span></td>
                <td className="py-1.5 pr-2 text-[var(--text)]">{b.rhrTeks ?? "—"}</td>
                <td className="py-1.5 pr-2 text-[var(--text)]">{b.hrvTeks ?? "—"}</td>
                <td className="py-1.5 text-[var(--dim)]">{b.keyakinanTeks ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {vm.ambangTeks ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ambangTeks}</p> : null}
      {vm.tahun ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">Perbandingan tahun-ke-tahun: {vm.tahun.status}{vm.tahun.alasan ? <> — {vm.tahun.alasan}</> : null}.</p>
      ) : null}
      {vm.catatanBin ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBin}</p> : null}
      {vm.catatan ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
    </section>
  );
}

// Kartu Rencana Pekan Ini (M11) di Tren.
function RencanaPekanIniCard({ block }: { block: RencanaAdaptif | null | undefined }) {
  const vm = rencanaAdaptifView(block);
  if (!vm.tampil) return null;
  const chipWarna = (k: string) => k === "Olahraga utama" ? "var(--accent)" : k === "Istirahat" ? "var(--dim)" : "var(--cyan)";
  return (
    <section aria-label="Rencana Pekan Ini" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<ClipboardPaste size={16} strokeWidth={1.5} />} title="Rencana Pekan Ini" />
      <ul>
        {vm.hari.map((h) => (
          <li key={`${h.namaHari}-${h.tanggalTeks}`} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[var(--text)]">{h.namaHari}</span>
              <span className="text-xs text-[var(--dim)]">{h.tanggalTeks}</span>
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold text-[#0f172a]" style={{ backgroundColor: chipWarna(h.kategori) }}>{h.kategori}</span>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-[var(--text)]">{h.fokus}</p>
            {h.alasan ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{h.alasan}</p> : null}
          </li>
        ))}
      </ul>
      {vm.catatan ? <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--dim)]">{vm.catatan}.</p> : null}
      {vm.catatanBahasa ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBahasa}</p> : null}
    </section>
  );
}

// Kartu Laporan PDF (M13) di Dashboard — dengan tombol unduh SUNGGUHAN
// (perintah user 2026-12-03 00:22, menggantikan kartu info ketersediaan
// lama di Diagnostik yang tanpa unduhan): action getLaporanPdfUnduhan
// membaca ketiga berkas PDF pipeline nyata lewat privileged daftar
// putih, menyimpannya sebagai blob Space, dan mengembalikan URL
// unduhnya. Selama URL belum tiba / berkas belum bisa disiapkan, baris
// tampil TANPA tautan (tidak ada tombol unduh palsu); label periode
// jujur dari isi PDF, terbitan terakhir 3 Des 2026 (mesin laporan v2,
// D129-G; data sampai 2 Des 2026).
function LaporanPdfCard() {
  const unduhan = useQuery({ queryKey: ["laporanPdfUnduhan"], queryFn: () => api.getLaporanPdfUnduhan({}) });
  const data = unduhan.data;
  return (
    <section aria-label="Laporan PDF" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<FileText size={16} strokeWidth={1.5} />} title="Laporan PDF" />
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Tiga laporan PDF dari data jam Garminmu — terbitan terakhir {LAPORAN_PDF_INFO.contohTanggalTeks}, siap diunduh.
      </p>
      <ul className="mt-1">
        {LAPORAN_PDF_INFO.berkas.map((b) => {
          const row = data?.berkas.find((r) => r.id === b.id);
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-1.5 last:border-0">
              <div className="min-w-0">
                <p className="text-sm font-medium leading-snug text-[var(--text)]">{b.label}</p>
                <p className="text-xs leading-snug text-[var(--dim)]">{b.periodeTeks}</p>
              </div>
              {row?.urlUnduh ? (
                <a
                  href={row.urlUnduh}
                  download={b.namaBerkas}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Unduh ${b.label}, ${b.periodeTeks}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]"
                >
                  <Download size={16} strokeWidth={1.5} aria-hidden /> Unduh
                </a>
              ) : (
                <span className="inline-flex min-h-[44px] shrink-0 items-center text-xs text-[var(--dim)]">
                  {unduhan.isPending ? "Menyiapkan…" : "Belum tersedia"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{LAPORAN_PDF_INFO.catatan}</p>
    </section>
  );
}

// ---------- Gelombang 1 (F01): kartu Penanda Deviasi Multi-Sinyal ----------
// Judul PERSIS label dari snapshot ("Deviasi dari kebiasaan Anda") —
// TERKUNCI, tidak diubah (mandat bahasa awam 2026-12-02 mengecualikan
// label ini). Isi kartu berbahasa awam: "median 28 hari" → kebiasaan
// 28 hari terakhir; nilai z TIDAK ditampilkan sebagai angka — diganti
// kata jarak dari kebiasaan (jauh/menyimpang/masih dekat, dari nilai
// mutlak z pipeline yang sama); "kalibrasi" → masih mengumpulkan
// data. Semua angka final dari pipeline.
function DeviasiMultiSinyalCard({ f01 }: { f01: F01Deviasi }) {
  const sinyalList = Object.values(f01.sinyal);
  const fmtSinyal = (v: number | null | undefined, satuan: string): string => {
    if (v == null || !Number.isFinite(v)) return "belum cukup data";
    return satuan === "langkah" ? nf.format(Math.round(v)) : fmtDesId(v);
  };
  const labelSinyal = (label: string): string =>
    label.startsWith("HRV") ? label.replace("HRV", "Variasi detak jantung (HRV)") : label;
  const jarakKebiasaan = (z: number | null | undefined): string => {
    if (z == null || !Number.isFinite(z)) return "belum bisa dibandingkan";
    const a = Math.abs(z);
    return a >= 2 ? "jauh dari kebiasaanmu" : a >= 1 ? "menyimpang dari kebiasaanmu" : "masih dekat kebiasaanmu";
  };
  return (
    <section aria-label={f01.label} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Activity size={16} strokeWidth={1.5} /></span>
        <h2 className="text-base font-semibold text-[var(--text)]">{f01.label}</h2>
        {f01.tanggal ? <span className="text-xs text-[var(--dim)]">{fmtDateShort(f01.tanggal)}</span> : null}
        {f01.aktif ? (
          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-2xs font-semibold text-[var(--amber)] ring-1 ring-amber-500/40">Penanda aktif</span>
        ) : null}
      </div>
      <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">Kartu ini membandingkan beberapa tanda tubuhmu dengan kebiasaanmu sendiri selama 28 hari terakhir; penanda menyala bila beberapa tanda menyimpang ke arah yang kurang baik beberapa hari berturut-turut.</p>
      {f01.aktif ? (
        <>
          <p className="mt-2 text-sm text-[var(--text)]">
            {f01.jumlahSinyalBuruk ?? "—"} tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik, selama {f01.hariBerurutan ?? "—"} hari berturut-turut.
          </p>
          <ul className="mt-2">
            {sinyalList.map((s) => (
              <li key={s.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                <span className="text-sm text-[var(--text)]">{labelSinyal(s.label)}</span>
                <span className="text-sm text-[var(--dim)]">
                  <strong className="text-[var(--text)]">{fmtSinyal(s.nilai, s.satuan)} {s.satuan}</strong>
                  {" "}· biasanya {fmtSinyal(s.median28, s.satuan)} {s.satuan}
                  {s.kalibrasi ? <span> · masih mengumpulkan data</span> : <span> · {jarakKebiasaan(s.z)}</span>}
                  {s.menyimpangBuruk ? <span className="font-semibold text-[var(--rose)]"> · perlu diperhatikan</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {f01.catatan ? <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f01.catatan) ?? f01.catatan}</p> : null}
        </>
      ) : (
        <p className="mt-1.5 text-sm text-[var(--dim)]">
          Tidak ada penanda aktif — {f01.jumlahSinyalBuruk ?? 0} dari {sinyalList.length} tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik hari ini.
        </p>
      )}
      {f01.riwayat7Hari.length > 0 ? (
        <div
          className="mt-3 flex items-end gap-2.5"
          role="img"
          aria-label={`Riwayat penanda 7 hari: ${f01.riwayat7Hari.map((r) => `${fmtDateShort(r.tanggal)} ${r.aktif ? "penanda aktif" : `${r.jumlahSinyalBuruk ?? 0} sinyal buruk`}`).join(", ")}`}
        >
          {f01.riwayat7Hari.map((r) => (
            <div key={r.tanggal} className="flex flex-col items-center gap-1">
              <span className={`h-2.5 w-2.5 rounded-full ${r.aktif ? "bg-[var(--amber)]" : (r.jumlahSinyalBuruk ?? 0) > 0 ? "bg-[var(--amber)] opacity-40" : "bg-[var(--border)]"}`} aria-hidden />
              <span className="text-micro text-[var(--dim)]">{fmtDayTick(r.tanggal)}</span>
            </div>
          ))}
          <span className="ml-1 pb-0.5 text-micro text-[var(--dim)]">7 hari terakhir</span>
        </div>
      ) : null}
    </section>
  );
}

// ---------- Gelombang 1 (F05): Panel Mingguan 4 Sinyal Malam ----------
// Rata-rata 7 hari per tanda malam + jumlah hari/malam yang tercatat
// (selalu tampil, berbahasa awam: "dari 7 malam yang tercatat", bukan
// "n 7" — mandat user 2026-12-02) + perubahan stres 7 hari vs 7 hari
// sebelumnya. Angka final pipeline; panel konteks tren mingguan.
function PanelMingguanCard({ f05 }: { f05: F05Panel }) {
  const rows: { label: string; v: { rataRata?: number | null; n?: number | null } | null | undefined; unit: string; satuanN: string }[] = [
    { label: "Tidur", v: f05.tidurJam, unit: "jam", satuanN: "malam" },
    { label: "Detak jantung istirahat", v: f05.rhrBpm, unit: "bpm", satuanN: "hari" },
    { label: "Variasi detak jantung (HRV)", v: f05.hrvMs, unit: "ms", satuanN: "malam" },
    { label: "Napas saat tidur", v: f05.respirasiTidur, unit: "/mnt", satuanN: "malam" },
  ];
  const st = f05.stres;
  return (
    <section aria-label="Rata-rata Minggu Ini" className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><HeartPulse size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">Rata-rata Minggu Ini</h3>
      </div>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Tidur, detak jantung, dan pemulihanmu — rata-rata {f05.jendelaHari ?? 7} hari{f05.tanggalAkhir ? ` s/d ${fmtDateShort(f05.tanggalAkhir)}` : ""}
      </p>
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
            <span className="text-sm text-[var(--text)]">{r.label}</span>
            <span className="text-sm text-[var(--dim)]">
              <strong className="text-[var(--text)]">{fmtDesId(r.v?.rataRata)}</strong> {r.v?.rataRata != null ? r.unit : ""}
              <span> · dari {r.v?.n ?? "—"} {r.satuanN} yang tercatat</span>
            </span>
          </li>
        ))}
        {st ? (
          <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5">
            <span className="text-sm text-[var(--text)]">Beban tubuh (stres Garmin)</span>
            <span className="text-sm text-[var(--dim)]">
              <strong className="text-[var(--text)]">{fmtDesId(st.rataRata7Hari)}</strong> dari {st.n ?? "—"} hari yang tercatat
              {" "}· sebelumnya {fmtDesId(st.rataRata7HariSebelumnya)} dari {st.nSebelumnya ?? "—"} hari
              {" "}· berubah <strong className="text-[var(--text)]">{fmtDesTanda(st.selisih)}</strong>
            </span>
          </li>
        ) : null}
      </ul>
      {f05.catatan ? <p className="mt-auto pt-3 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f05.catatan) ?? f05.catatan}</p> : null}
    </section>
  );
}

// ---------- Gelombang 1 (F02 + F03): Tidur — Keteraturan & Hutang ----------
// Bahasa awam (mandat user 2026-12-02): F02 "SD/simpangan baku" →
// seberapa jauh jam tidur meleset dari jam biasanya (menit yang sama);
// "nValid" → jumlah malam yang tercatat (WAJIB tetap tampil); tren
// 7 vs 7 hari → kata arah (makin teratur / makin tidak teratur dari
// tanda selisih yang sama). F03 "saldo peluruhan/paruh waktu" →
// hutang tidur yang menumpuk dan berkurang perlahan; angka hutang
// SELALU bersama kekurangan semalam + catatan konteks pipeline
// (dibahasakan awam) + mini-riwayat 7 hari. Angka final pipeline.
function TidurKeteraturanHutangCard({ f02, f03 }: { f02: F02Keteraturan | null; f03: F03Hutang | null }) {
  // Bundel D142-G: SI-15 social jetlag (di area F02) + SI-16
  // penyajian hutang (angka depan TERUKUR bila blok F03 membawa
  // defisit 7 malam terukur; blok lama → tampilan warisan persis).
  const sj = socialJetlagView(f02);
  const hutang = hutangTidurView(f03);
  const sdRows: { label: string; v: F02Keteraturan["jamMulaiTidur"] }[] = f02 ? [
    { label: "Jam mulai tidur", v: f02.jamMulaiTidur },
    { label: "Jam bangun", v: f02.jamBangun },
    { label: "Jam tengah tidur", v: f02.titikTengahTidur },
  ] : [];
  const trenKata = (selisih: number | null | undefined): string =>
    selisih != null && selisih < 0 ? "makin teratur" : selisih != null && selisih > 0 ? "makin tidak teratur" : "tetap";
  return (
    <section aria-label="Tidur — Keteraturan & Hutang" className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Moon size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">Tidur — Keteraturan &amp; Hutang</h3>
      </div>
      {/* Gelombang 2 (R2): label jendela — beda makna dari tidur
          semalam terbaca eksplisit setelah reduksi R1. */}
      <p className="mt-0.5 text-xs text-[var(--dim)]">Gambaran {f02?.jendelaHari ?? 28} hari terakhir — bukan hanya tidur semalam{f02?.malamTercatatDari && f02?.malamTercatatSampai ? <> · jam tidur tercatat {fmtTanggalId(f02.malamTercatatDari)}–{fmtTanggalId(f02.malamTercatatSampai)}</> : null}</p>
      {f02 ? (
        <div className="mt-2">
          <p className="text-xs font-semibold text-[var(--dim)]">
            Seberapa teratur jam tidurmu — dari {f02.nValid ?? "—"} malam yang tercatat dalam {f02.jendelaHari ?? 28} hari terakhir
          </p>
          <ul className="mt-1.5">
            {sdRows.map((r) => (
              <li key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                <span className="text-sm text-[var(--text)]">{r.label}</span>
                <span className="text-sm text-[var(--dim)]">
                  {r.v?.sdMenit == null ? (
                    <strong className="text-[var(--text)]">belum cukup data</strong>
                  ) : (
                    <>rata-rata meleset <strong className="text-[var(--text)]">{fmtDesId(r.v.sdMenit, 1)} menit</strong> dari jam biasanya</>
                  )}
                  {r.v?.trenSd7Vs7Menit?.selisihMenit != null ? <span> · 7 hari terakhir {trenKata(r.v.trenSd7Vs7Menit.selisihMenit)} ({fmtDesTanda(r.v.trenSd7Vs7Menit.selisihMenit, 1)} menit)</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {f02.catatan ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f02.catatan) ?? f02.catatan}</p> : null}
          {sj.tampil ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-sm leading-relaxed text-[var(--text)]">
                Geser jam tidur hari bebas vs hari kerja: <strong>{sj.selisihTeks}</strong>
                {sj.arahTeks ? <span className="text-[var(--dim)]"> — {sj.arahTeks}</span> : null}
              </p>
              <BlueprintExpander label="Titik tengah tidur hari kerja vs hari bebas">
                <dl className="space-y-1.5 text-sm">
                  {sj.kerjaTeks ? (
                    <div className="flex flex-wrap justify-between gap-2">
                      <dt className="text-[var(--dim)]">Titik tengah tidur hari kerja</dt>
                      <dd className="font-semibold text-[var(--text)]">{sj.kerjaTeks}</dd>
                    </div>
                  ) : null}
                  {sj.bebasTeks ? (
                    <div className="flex flex-wrap justify-between gap-2">
                      <dt className="text-[var(--dim)]">Titik tengah tidur hari bebas</dt>
                      <dd className="font-semibold text-[var(--text)]">{sj.bebasTeks}</dd>
                    </div>
                  ) : null}
                </dl>
                {sj.nTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dihitung {sj.nTeks} dalam jendela yang sama.</p> : null}
                <p className="text-xs leading-relaxed text-[var(--dim)]">Selisih ini memisahkan dua hal yang saran paginya berbeda: kurang lama tidur, atau jam tidurnya yang bergeser antara hari kerja dan hari bebas.</p>
                {sj.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{sj.catatan}</p> : null}
              </BlueprintExpander>
            </div>
          ) : null}
        </div>
      ) : null}
      {f03 ? (
        <div className={f02 ? "mt-4 border-t border-[var(--border)] pt-3" : "mt-2"}>
          <p className="text-xs font-semibold text-[var(--dim)]">Hutang tidur yang menumpuk</p>
          {hutang.mode === "terukur" ? (
            <>
              {/* SI-16 (D142-G): angka depan = defisit 7 malam TERUKUR
                  dari catatan tidur (bukan model); rentang model turun
                  ke expander sebagai skenario asumsi berlabel. Tanpa
                  tanggal lunas apa pun. */}
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{hutang.angkaDepanTeks}</span>
                <span className="text-xs text-[var(--dim)]">{hutang.angkaDepanLabel}</span>
              </p>
              {hutang.teksTerukur ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{hutang.teksTerukur}</p> : null}
              {hutang.labelKejujuran ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{hutang.labelKejujuran}</p> : null}
              <BlueprintExpander label="Rincian malam & perkiraan model">
                {hutang.rincian.length > 0 ? (
                  <ul>
                    {hutang.rincian.map((r) => (
                      <li key={r.tanggal} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                        <span className="text-sm text-[var(--text)]">{r.tanggalLabel}</span>
                        <span className="text-sm text-[var(--dim)]">tidur <strong className="text-[var(--text)]">{r.durasiTeks}</strong> · kurang <strong className="text-[var(--text)]">{r.defisitTeks}</strong></span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {hutang.pitaRentangTeks ? (
                  <div>
                    <p className="text-sm leading-relaxed text-[var(--text)]">
                      Perkiraan model: <strong>{hutang.pitaRentangTeks}</strong>
                      {hutang.pitaModelTeks ? <span className="text-[var(--dim)]"> (nilai tengah model {hutang.pitaModelTeks})</span> : null}
                    </p>
                    {hutang.pitaLabel ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{hutang.pitaLabel}</p> : null}
                    {hutang.pitaCatatan ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{hutang.pitaCatatan}</p> : null}
                  </div>
                ) : null}
                {hutang.jembatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{hutang.jembatan}</p> : null}
                {f03.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f03.catatan) ?? f03.catatan}</p> : null}
              </BlueprintExpander>
            </>
          ) : (
            <>
              {/* Blok lama tanpa defisit terukur: tampilan warisan
                  persis seperti sebelumnya (Gelombang 4 C1). */}
              <p className="mt-1 font-display text-3xl font-semibold leading-none text-[var(--text)]">
                {f03.rentangHutangJam && f03.rentangHutangJam.bawahJam != null && f03.rentangHutangJam.atasJam != null ? `${Math.round(f03.rentangHutangJam.bawahJam)}–${Math.round(f03.rentangHutangJam.atasJam)} jam` : f03.hutangJam == null ? "belum cukup data" : `${fmtDesId(f03.hutangJam)} jam`}
              </p>
              {f03.hutangTeks ? (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{f03.hutangTeks}</p>
              ) : (
                <p className="mt-1.5 text-sm text-[var(--dim)]">
                  Semalam kamu kurang <strong className="text-[var(--text)]">{fmtDesId(f03.defisitSemalamJam)} jam</strong>
                  {" "}dari kebutuhan {fmtDesId(f03.kebutuhanTidurJam, 1)} jam · hutang ini berkurang perlahan bila kamu tidur cukup — kira-kira separuhnya hilang dalam {fmtDesId(f03.paruhWaktuHari, 0)} hari tidur cukup
                </p>
              )}
              {f03.hutangJam != null ? (
                <p className="mt-1.5 text-2xs text-[var(--dim)]">Nilai model yang dipakai aplikasi: {fmtDesId(f03.hutangJam, 1)} jam</p>
              ) : null}
              {f03.riwayat7Hari.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1" aria-label="Riwayat hutang tidur 7 hari">
                  {f03.riwayat7Hari.map((r) => (
                    <span key={r.tanggal} className="text-2xs text-[var(--dim)]">
                      {fmtDateShort(r.tanggal)} <strong className="text-[var(--text)]">{fmtDesId(r.hutangJam)} jam</strong>
                    </span>
                  ))}
                </div>
              ) : null}
              {f03.catatan ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f03.catatan) ?? f03.catatan}</p> : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

// Step 0.6b: panel At a Glance hasil perombakan T1–T8 — tepat 7 kartu
// (glanceCardKeys; Training Readiness DIHAPUS, AG02), grafik HR sumbu
// waktu WIB (AG01), kartu Stres dari config (AG03), tahap tidur dari
// pctWindow pipeline (T4), label Indonesia & glif '—' seragam (T8).
// `sementara` (T7): chip pada kartu berbasis hari ini/semalam bila tanggal
// acuannya berstatus berjalan atau finality SEMENTARA.
function AtAGlance({ glance, config, sementara, baselines, respirasiTidur, physicalStrain, fiturGelombang1, wawasan, f01, kartuHarian, kesiapan, briefMalam, konteksHidup, radarAnomali, stresResiliensi }: { glance: Glance; config: DashConfig | null; sementara?: boolean; baselines?: Baselines | null; respirasiTidur?: number | null; physicalStrain?: PhysicalStrain | null; fiturGelombang1?: FiturGelombang1 | null; wawasan?: WawasanAtAGlance | null; f01?: F01Deviasi | null; kartuHarian?: KartuHarian | null; kesiapan?: Kesiapan | null; briefMalam?: BriefMalam | null; konteksHidup?: KonteksHidup | null; radarAnomali?: RadarAnomali | null; stresResiliensi?: StresResiliensi | null }) {
  // Gelombang 2 (SPEC_UI_GELOMBANG2 Bagian 1.5): grid metrik terlipat
  // ke dalam expander "Angka Rinci Hari Ini" HANYA bila strip wawasan
  // tampil; tanpa blok wawasan, grid tampil terbuka sebagai tampilan
  // utama (pola sembunyi anggun yang sama seperti kartu v5).
  const [rincianOpen, setRincianOpen] = useState(false);
  const hasStrip = wawasanStripView(wawasan).length > 0;
  const cardKeys = glanceCardKeys(glance);
  const chip = sementara ? "sementara" : undefined;
  const hr = glance.heartRate;
  // AG01: plot numerik dataKey 'm' — titik jeda hr null dipertahankan.
  const hrData = hrChartData(hr?.seriesToday);
  const im = glance.intensityMinutes;
  const imPct = im?.weekTotal != null && im?.goal ? (im.weekTotal / im.goal) * 100 : null;
  const cal = glance.calories;
  // T8f: total null → batang 0% (kosong), bukan 100% Resting.
  const calActivePct = cal?.total != null && cal.total > 0 && cal?.active != null ? (cal.active / cal.total) * 100 : 0;
  const st = glance.stress;
  // AG03/T3: label status + warna cincin dari stressAvg lewat config.
  const stressDisp = stressCardDisplay(st?.avg, st?.qualifier, stressRangesOf(config));
  const breakdown = st?.breakdown ?? null;
  const bb = glance.bodyBattery;
  // Gelombang 1 (F04): transparansi Body Battery & stres — komponen
  // mentah + label VERBATIM dari blok pipeline (SPEC aturan 3).
  const f04 = fiturGelombang1?.f04TransparansiBodyBattery ?? null;
  const sl = glance.sleepScore;
  // Step 0.9 (AG19): view-model kartu Tidur — durasi jam-menit adalah
  // angka utama, skor Garmin keterangan sekunder, selisihTarget dari
  // pipeline. Dihitung helper murni yang sama dengan tes.
  const sleepView = sleepCardView(
    { durationSeconds: sl?.durationSeconds ?? null, score: sl?.score ?? null },
    baselines?.metrik.tidur,
  );
  const stages = sl?.stages ?? null;
  const sleepTotal = (sl?.deepSeconds ?? 0) + (sl?.lightSeconds ?? 0) + (sl?.remSeconds ?? 0) + (sl?.awakeSeconds ?? 0);
  const hv = glance.hrvStatus;
  // Step 0.9 (AG20): view-model dua baris HRV — baris semalam (baseline
  // pribadi) dan baris tren 7 hari Garmin tidak pernah tercampur.
  const hrvView = hrvCardView(hv, baselines?.metrik.hrv, config?.label.hrv);
  const baseLow = hv?.baselineLow ?? null;
  const baseHigh = hv?.baselineHigh ?? null;
  const hrvScaleMin = baseLow != null ? Math.max(0, baseLow - 18) : 0;
  const hrvScaleMax = baseHigh != null ? baseHigh + 18 : 120;
  const hrvPos = (v: number | null | undefined) => (v == null ? 0 : Math.max(0, Math.min(100, ((v - hrvScaleMin) / (hrvScaleMax - hrvScaleMin)) * 100)));
  const stageColors: Record<string, string> = { deep: "#0369a1", light: "#38bdf8", rem: "#818cf8", awake: "#fbbf24" };
  const breakdownColors: Record<string, string> = { lainnya: "#94a3b8" };

  return (
    <section aria-label="At a Glance" className="mt-4">
      {/* Gelombang 2 (SPEC Bagian 1.1): judul bagian menjadi bahasa
          wawasan; aria-label "At a Glance" dipertahankan agar rujukan
          struktur yang ada (AG02/AG25) tidak pecah. Urutan di dalam
          bagian: strip wawasan → kartu F01 → expander Angka Rinci. */}
      <h2 className={SECTION_TITLE_CLASS}>Wawasan Hari Ini</h2>
      <p className="mt-1 text-xs text-[var(--dim)]">Yang paling penting dari data terakhirmu, dalam bahasa sederhana.</p>
      <WawasanStrip block={wawasan} />
      {/* Gelombang Cuaca + Kartu Harian: kartu harian tepat di bawah
          strip Wawasan Hari Ini (SPEC_UI_GELOMBANG_CUACA). */}
      <KartuHarianCard block={kartuHarian} />
      {/* Program Blueprint v2.0 (SPEC_UI_BLUEPRINT_V2): lapisan 1 —
          baris Konteks Hidup (hanya bila ada saran), Kesiapan Hari
          Ini, Radar Kondisi Tubuh, Brief Malam. Blok absen → tidak
          dirender. */}
      <KonteksHidupBaris block={konteksHidup} />
      <KesiapanCard block={kesiapan} />
      <RadarKondisiCard block={radarAnomali} />
      <BriefMalamCard block={briefMalam} />
      {f01 ? <DeviasiMultiSinyalCard f01={f01} /> : null}
      {hasStrip ? (
        <div
          role="button"
          tabIndex={0}
          aria-expanded={rincianOpen}
          aria-label={`Angka Rinci Hari Ini — ${rincianOpen ? "tutup" : "buka"} angka metrik rinci hari ini`}
          onClick={() => setRincianOpen((v) => !v)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRincianOpen((v) => !v); } }}
          className="mt-3 flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:px-5"
        >
          <h3 className="text-base font-semibold text-[var(--text)]">Angka Rinci Hari Ini</h3>
          <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${rincianOpen ? "rotate-180" : ""}`} aria-hidden />
        </div>
      ) : null}
      {!hasStrip || rincianOpen ? (
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cardKeys.includes("heartRate") ? (
        <GlanceCard icon={<Heart size={16} strokeWidth={1.5} />} title="Detak Jantung" badge={chip} className={HR_CARD_SPAN === 2 ? "col-span-1 sm:col-span-2" : ""}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">
              {hr?.resting ?? "—"} <span className="text-base font-medium text-[var(--dim)]">bpm</span>
            </span>
            <SemanticPill metric={baselines?.metrik.rhr} />
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">Istirahat hari ini</p>
          <BaselineRangeBar metric={baselines?.metrik.rhr} />
          <p className="mt-1 text-sm text-[var(--text)]">
            Rata-rata 7 hari (istirahat) <strong>{hr?.avg7dResting ?? "—"} bpm</strong>
          </p>
          <p className="text-xs text-[var(--dim)]">Rentang harian (ringkasan Garmin): {hr?.min ?? "—"}–{hr?.max ?? "—"} bpm</p>
          {hrData.length > 1 ? (
            <div className="mt-auto pt-2">
              <div className="h-20 w-full" role="img" aria-label="Grafik detak jantung sepanjang hari ini, skala waktu WIB">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hrData} margin={{ top: 2, right: HR_AXIS_PROPS.chartMarginRight, bottom: 0, left: -22 }}>
                    <XAxis type="number" dataKey="m" domain={[0, 1440]} ticks={HR_TICKS.map((tk) => tk.m)} interval={HR_AXIS_PROPS.interval} minTickGap={HR_AXIS_PROPS.minTickGap} tickFormatter={(v: unknown) => HR_TICKS.find((tk) => tk.m === Number(v))?.label ?? fmtMenitKeJam(Number(v))} tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v: unknown) => [`${String(v ?? "—")} bpm`, "Detak jantung"]}
                      labelFormatter={(_l: unknown, p: unknown) => {
                        const arr = p as { payload?: { t: string } }[] | undefined;
                        return hrTooltipLabel(arr?.[0]?.payload ?? null);
                      }}
                    />
                    <Area type="monotone" dataKey="hr" stroke="var(--rose)" fill="var(--rose)" fillOpacity={0.18} strokeWidth={1.8} dot={false} connectNulls={false} name="Detak jantung" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-micro leading-snug text-[var(--dim)]">Grafik: sampel detak jantung per ±6 menit (skala waktu WIB)</p>
            </div>
          ) : null}
        </GlanceCard>
        ) : null}

        {cardKeys.includes("intensityMinutes") ? (
        <GlanceCard icon={<Zap size={16} strokeWidth={1.5} />} title="Menit Intensitas" badge={chip}>
          <div className="flex items-center gap-3">
            <Ring pct={imPct} size={92} stroke={9} color="var(--lime)">
              <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{im?.weekTotal ?? "—"}</span>
            </Ring>
            <div>
              <p className="text-sm text-[var(--text)]">dari target <strong>{im?.goal ?? "—"}</strong></p>
              <p className="text-xs text-[var(--dim)]">menit minggu ini</p>
              {im?.weekStart ? <p className="mt-1 text-xs text-[var(--dim)]">Mulai {fmtDateShort(im.weekStart)}</p> : null}
            </div>
          </div>
          {im?.days && im.days.length > 0 ? (
            <div className="mt-auto grid grid-cols-7 gap-1 pt-3 text-center" aria-label="Menit intensitas per hari minggu ini">
              {im.days.map((d) => (
                <div key={d.date}>
                  <p className="text-2xs font-semibold text-[var(--dim)]">{dayInitial(d.date)}</p>
                  <p className="flex justify-center text-sm leading-tight" aria-hidden>{d.total != null && d.total > 0 ? <Check size={14} strokeWidth={1.5} className="text-[var(--lime)]" /> : "—"}</p>
                  <p className="text-2xs font-medium text-[var(--text)]">{d.total ?? "—"}</p>
                </div>
              ))}
            </div>
          ) : null}
        </GlanceCard>
        ) : null}

        {cardKeys.includes("calories") ? (
        <GlanceCard icon={<Flame size={16} strokeWidth={1.5} />} title="Kalori Terbakar" badge={chip}>
          <p className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{cal?.total != null ? nf.format(Math.round(cal.total)) : "—"}</p>
          <p className="mt-1 text-xs text-[var(--dim)]">kkal terbakar hari ini</p>
          <div className="mt-auto pt-3">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--border)]" role="img" aria-label={`Aktif ${cal?.active ?? "—"} kkal, istirahat ${cal?.resting ?? "—"} kkal`}>
              {cal?.total != null ? (
                <>
                  <div style={{ width: `${calActivePct}%`, backgroundColor: "#e11d48" }} />
                  <div style={{ width: `${100 - calActivePct}%`, backgroundColor: "#0369a1" }} />
                </>
              ) : null}
            </div>
            <div className="mt-2 flex items-baseline justify-between text-sm">
              <span className="text-[var(--text)]"><strong>{cal?.active != null ? nf.format(Math.round(cal.active)) : "—"}</strong> <span className="text-xs text-[var(--dim)]">Aktif</span></span>
              <span className="text-[var(--text)]"><strong>{cal?.resting != null ? nf.format(Math.round(cal.resting)) : "—"}</strong> <span className="text-xs text-[var(--dim)]">Istirahat</span></span>
            </div>
          </div>
        </GlanceCard>
        ) : null}

        {cardKeys.includes("stress") ? (
        <GlanceCard icon={<Waves size={16} strokeWidth={1.5} />} title="Stres" badge={chip}>
          <div className="flex items-center gap-3">
            <Ring pct={st?.avg ?? null} size={92} stroke={9} color={stressDisp.color}>
              <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{st?.avg ?? "—"}</span>
            </Ring>
            <div>
              <p className="text-sm font-medium text-[var(--text)]">{stressDisp.label}</p>
              <p className="text-xs text-[var(--dim)]">Rata-rata hari ini · puncak {st?.max ?? "—"} / 100</p>
              <p className="mt-1.5">
                <SemanticPill metric={baselines?.metrik.stres} />
              </p>
            </div>
          </div>
          <BaselineRangeBar metric={baselines?.metrik.stres} />
          {breakdown && breakdown.length > 0 ? (
            <div className="mt-auto pt-3">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full" role="img" aria-label="Distribusi level stres hari ini">
                {breakdown.filter((s) => s.pct > 0).map((s) => (
                  <div key={s.key} style={{ width: `${s.pct}%`, backgroundColor: breakdownColors[s.key] ?? stressZoneColor(s.label) }} />
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-2xs text-[var(--dim)]">
                {breakdown.map((s) => (
                  <span key={s.key}><span style={{ color: breakdownColors[s.key] ?? stressZoneColor(s.label) }}>■</span> {s.label} {fmtPctId(s.pct)}</span>
                ))}
              </div>
            </div>
          ) : null}
          {/* Gelombang 1 (F04): label stres VERBATIM dari snapshot. */}
          {f04?.stres?.label ? (
            <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{f04.stres.label}</p>
          ) : null}
          {/* Blueprint v2.0 (M7): expander Stres & Ketahanan dari blok
              stresResiliensi — hanya tampil bila blok ada. */}
          <StresKetahananExpander block={stresResiliensi} />
        </GlanceCard>
        ) : null}

        {cardKeys.includes("bodyBattery") ? (
        <GlanceCard icon={<BatteryCharging size={16} strokeWidth={1.5} />} title={BODY_BATTERY_CARD_TITLE} badge={chip}>
          <div className="flex items-baseline gap-4">
            <p className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{bb?.current ?? "—"}</p>
            <div className="text-sm">
              <p className="font-semibold text-[var(--lime)]">{bb?.charged != null ? `+${bb.charged}` : "—"} <span className="font-normal text-[var(--dim)]">Terisi</span></p>
              <p className="font-semibold text-[var(--rose)]">{bb?.drained != null ? `−${bb.drained}` : "—"} <span className="font-normal text-[var(--dim)]">Terkuras</span></p>
            </div>
          </div>
          {bb?.duringSleep != null ? (
            <p className="mt-1.5 text-sm text-[var(--text)]">Selama tidur: <strong>{bb.duringSleep}</strong></p>
          ) : null}
          <div className="mt-auto pt-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--border)]" role="img" aria-label={`Body Battery saat ini ${bb?.current ?? "—"} dari 100`}>
              <div style={{ width: `${bb?.current ?? 0}%`, backgroundColor: "var(--lime)" }} className="h-full" />
            </div>
            <p className="mt-1.5 text-xs text-[var(--dim)]">
              Tertinggi {bb?.highest ?? "—"} · terendah {bb?.lowest ?? "—"}{bb?.atWake != null ? ` · saat bangun ${bb.atWake}` : ""}
            </p>
            <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">Perkiraan cadangan energi tubuhmu: naik saat tidur dan istirahat, turun saat beraktivitas dan stres.</p>
          </div>
          {/* Gelombang 1 (F04): komponen mentah + label VERBATIM dari
              snapshot — tanpa hitungan baru (SPEC aturan 1 & 3). */}
          {f04?.bodyBattery ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              {f04.bodyBattery.komponenMentah ? (
                <p className="text-2xs leading-relaxed text-[var(--dim)]">
                  Angka di baliknya{f04.tanggal ? ` ${fmtDateShort(f04.tanggal)}` : ""}:{" "}
                  Variasi detak jantung (HRV) <strong className="text-[var(--text)]">{fmtDesId(f04.bodyBattery.komponenMentah.hrvMs)} ms</strong>
                  {" "}· Detak jantung istirahat <strong className="text-[var(--text)]">{fmtDesId(f04.bodyBattery.komponenMentah.rhrBpm, 0)} bpm</strong>
                  {" "}· Stres <strong className="text-[var(--text)]">{fmtDesId(f04.bodyBattery.komponenMentah.stresRataRata, 0)}</strong>
                  {" "}· Tidur <strong className="text-[var(--text)]">{fmtDesId(f04.bodyBattery.komponenMentah.tidurJam)} jam</strong>
                  {" "}· Langkah <strong className="text-[var(--text)]">{f04.bodyBattery.komponenMentah.langkah != null ? nf.format(Math.round(f04.bodyBattery.komponenMentah.langkah)) : "belum cukup data"}</strong>
                </p>
              ) : null}
              {f04.bodyBattery.label ? (
                <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{f04.bodyBattery.label}</p>
              ) : null}
            </div>
          ) : null}
        </GlanceCard>
        ) : null}

        {cardKeys.includes("sleep") ? (
        <GlanceCard icon={<Moon size={16} strokeWidth={1.5} />} title="Skor Tidur" badge={chip}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{sleepView.durasiTeks}</span>
            <SemanticPill metric={baselines?.metrik.tidur} />
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Durasi tidur semalam{sleepView.skorTeks ? <> · <span className="font-medium text-[var(--text)]">{sleepView.skorTeks}</span></> : null}
          </p>
          {sleepView.selisihTeks ? (
            <p className="mt-0.5 text-xs font-medium text-[var(--text)]">{sleepView.selisihTeks}</p>
          ) : null}
          <p className="mt-0.5 text-xs text-[var(--dim)]">
            {fmtClock(sl?.startLocal)} – {fmtClock(sl?.endLocal)} WIB{sl?.avgSpO2 != null ? ` · Kadar oksigen darah (SpO2) rata-rata ${Math.round(sl.avgSpO2)}%` : ""}
          </p>
          <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">Skor tidur adalah nilai 0–100 dari Garmin untuk kualitas tidur semalam — makin tinggi, makin nyenyak.</p>
          <BaselineRangeBar metric={baselines?.metrik.tidur} />
          {respirasiTidur != null ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
                Respirasi tidur
                <strong className="text-sm text-[var(--text)]">{fmtBaselineNum(respirasiTidur)} /mnt</strong>
                <SemanticPill metric={baselines?.metrik.respirasi} />
              </p>
              <BaselineRangeBar metric={baselines?.metrik.respirasi} />
            </div>
          ) : null}
          {stages && stages.length > 0 ? (
            <div className="mt-auto pt-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full" role="img" aria-label={`Tahap tidur terhadap jendela tidur: ${stages.map((s) => `${s.label} ${fmtHours(s.seconds ?? null)} (${fmtPctId(s.pctWindow)})`).join(", ")}`}>
                {stages.filter((s) => s.pctWindow > 0).map((s) => (
                  <div key={s.key} style={{ width: `${s.pctWindow}%`, backgroundColor: stageColors[s.key] ?? "#94a3b8" }} />
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-2xs text-[var(--dim)]">
                {stages.map((s) => (
                  <span key={s.key}><span style={{ color: stageColors[s.key] ?? "#94a3b8" }}>■</span> {s.label} {fmtHours(s.seconds ?? null)} · {fmtPctId(s.pctWindow)}</span>
                ))}
              </div>
              <p className="mt-1 text-micro text-[var(--dim)]">Jendela tidur termasuk waktu terjaga</p>
            </div>
          ) : sleepTotal > 0 ? (
            <div className="mt-auto pt-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full" role="img" aria-label="Rincian fase tidur semalam">
                {[
                  { v: sl?.deepSeconds ?? 0, c: "#0369a1" },
                  { v: sl?.lightSeconds ?? 0, c: "#38bdf8" },
                  { v: sl?.remSeconds ?? 0, c: "#818cf8" },
                  { v: sl?.awakeSeconds ?? 0, c: "#fbbf24" },
                ].filter((s) => s.v > 0).map((s, i) => (
                  <div key={i} style={{ width: `${(s.v / sleepTotal) * 100}%`, backgroundColor: s.c }} />
                ))}
              </div>
              <p className="mt-1 text-micro text-[var(--dim)]">Jendela tidur termasuk waktu terjaga</p>
            </div>
          ) : null}
        </GlanceCard>
        ) : null}

        {cardKeys.includes("hrvStatus") ? (
        <GlanceCard icon={<HeartPulse size={16} strokeWidth={1.5} />} title="Variasi Detak Jantung (HRV)" badge={chip}>
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">{hrvView.semalamLabel}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">
                {hrvView.semalamNilai ?? "—"} <span className="text-base font-medium text-[var(--dim)]">ms</span>
              </span>
              <SemanticPill metric={baselines?.metrik.hrv} />
            </p>
            <BaselineRangeBar metric={baselines?.metrik.hrv} />
            <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">Selisih waktu kecil antar detak jantung saat tidur — stabil atau lebih tinggi dari kebiasaanmu umumnya tanda pemulihan baik.</p>
          </div>
          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-semibold text-[var(--dim)]">{hrvView.trenLabel}</p>
            <p className="mt-1 flex items-center gap-2 text-base font-semibold text-[var(--text)]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hv?.status === "BALANCED" ? "var(--lime)" : "var(--amber)" }} aria-hidden />
              {hrvView.trenStatus ?? "—"}
            </p>
            <p className="mt-0.5 text-xs text-[var(--dim)]">
              {hv?.rentangLabel ?? "Rentang dari Garmin"} {hrvView.trenRentangTeks ?? "—"} · rata-rata 7 hari {hrvView.trenWeeklyAvg ?? "—"} ms
            </p>
          {baseLow != null && baseHigh != null ? (
            <div className="mt-3" role="img" aria-label={`Rentang kebiasaan variasi detak jantung ${baseLow} sampai ${baseHigh} ms, rata-rata mingguan ${hv?.weeklyAvg ?? "—"} ms`}>
              <div className="relative h-2.5 w-full rounded-full bg-[var(--border)]">
                <div className="absolute top-0 h-full rounded-full bg-[var(--lime)]" style={{ left: `${hrvPos(baseLow)}%`, width: `${Math.max(4, hrvPos(baseHigh) - hrvPos(baseLow))}%` }} />
                {hv?.weeklyAvg != null ? (
                  <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-[var(--accent)]" style={{ left: `${hrvPos(hv.weeklyAvg)}%` }} />
                ) : null}
              </div>
              <div className="mt-1 flex justify-between text-2xs text-[var(--dim)]">
                <span>{baselines?.sumberRentang ?? "Rentang personal dari kebiasaanmu"} {baseLow} ms</span>
                <span>{baseHigh} ms</span>
              </div>
            </div>
          ) : null}
          </div>
        </GlanceCard>
        ) : null}

        {/* Step 0.9b: dua kartu inline 1-lapis payload v5 — dirender
            hanya bila snapshot tersimpan membawa bloknya (v1–v4: kedua
            kartu sembunyi anggun). Bukan bagian glanceCardKeys (AG02
            tetap tepat 7 kartu glance). */}
        {physicalStrain ? <PhysicalStrainNeuralRecoveryCard block={physicalStrain} /> : null}
        {/* Gelombang 2 (R9): kartu Aktivitas Olahraga 7 hari TIDAK
            lagi di grid ini — dipindah ke atas bagian Aktivitas
            Terakhir sebagai ringkasan agregatnya. */}
      </div>
      ) : null}
    </section>
  );
}

// Step 0.6b (T6): fallback At a Glance TIDAK lagi menghitung apa pun
// dengan definisi sendiri — jalur ini hanya menampilkan FIELD LANGSUNG
// dari baris hari tersimpan. Tidak ada rata-rata 7 hari hitungan lokal
// (avg7dResting null → '—'), tidak ada weekTotal irisan bergulir
// (weekTotal null → '—'); total intensitas per hari adalah field
// intensityTotal baris itu sendiri. Breakdown stres & tahap tidur hanya
// dibuat pipeline → null di jalur fallback (batang/legenda disembunyikan).
function buildGlanceFallback(days: Day[], today: Day): Glance {
  const weekDays = days.slice(-7).map((d) => ({
    date: d.date,
    total: d.intensityTotal,
    moderate: d.intensityModerate,
    vigorous: d.intensityVigorous,
  }));
  return {
    date: today.date,
    heartRate: {
      resting: today.restingHeartRate,
      avg7dResting: null,
      min: today.minHeartRate,
      max: today.maxHeartRate,
      seriesToday: [],
    },
    intensityMinutes: { weekTotal: null, goal: null, weekStart: null, days: weekDays },
    calories: { total: today.caloriesTotal, active: today.caloriesActive, resting: today.caloriesResting },
    stress: {
      avg: today.stressAvg, max: today.stressMax, qualifier: today.stressQualifier,
      restProportion: today.stressRestProportion, lowProportion: today.stressLowProportion,
      mediumProportion: today.stressMediumProportion, highProportion: today.stressHighProportion,
      breakdown: null,
    },
    bodyBattery: { current: today.bodyBatteryLatest, highest: today.bodyBatteryMax, lowest: today.bodyBatteryMin, charged: today.bodyBatteryCharged, drained: today.bodyBatteryDrained, atWake: null, duringSleep: null },
    sleepScore: {
      score: today.sleepScore, durationSeconds: today.sleepSeconds, deepSeconds: today.sleepDeepSeconds,
      lightSeconds: today.sleepLightSeconds, remSeconds: today.sleepRemSeconds, awakeSeconds: today.sleepAwakeSeconds,
      startLocal: today.sleepStartLocal, endLocal: today.sleepEndLocal, avgSpO2: today.sleepAvgSpO2,
      stages: null, windowSeconds: null,
    },
    hrvStatus: { status: today.hrvStatus, lastNightAvg: today.hrvLastNightAvg, weeklyAvg: today.hrvWeeklyAvg, baselineLow: today.hrvBaselineLow, baselineHigh: today.hrvBaselineHigh },
    steps: { total: today.steps, goal: today.stepGoal, distanceMeters: today.distanceMeters },
  };
}

type Layers = NonNullable<Dash["layers"]>;

function MonthlyTrends({ layers, months: monthsIn }: { layers: Layers; months: MonthlyAggLike[] }) {
  // Paket perbaikan 2026-12-02 (Bug 1): render dari view-model kanonis
  // monthlyTrendsView atas blok monthlyAggregates kanonis (field nilai
  // tengah + daysValid). Blok kanonis tidak punya Body Battery maks —
  // baris itu tidak dirender sama sekali.
  const vm = monthlyTrendsView(monthsIn);
  const hr = layers.historyRange;
  if (vm.bulan.length === 0) return null;
  return (
    <section aria-label="Tren bulanan" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={SECTION_TITLE_CLASS}>Tren Bulanan</h2>
        <span className="text-xs text-[var(--dim)]">Nilai tengah per bulan</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Agregat dari database historis lengkap sejak {fmtDateShort(hr.firstDate)} — {hr.totalDays} hari data &amp; {hr.totalActivities} aktivitas tercatat s/d {fmtDateShort(hr.lastDate)}. Tren dinilai dari nilai tengah bulanan ini, bukan hanya dari 14 hari terakhir. Nilai tengah = nilai di tengah urutan data bulan itu, jadi tidak mudah digeser satu hari ekstrem.
      </p>
      {/* Penataan UI/UX: di bawah 640px tabel menjadi kartu per bulan
          (tidak ada kolom terpotong); tabel penuh tampil mulai sm. */}
      <div className="mt-3 space-y-2.5 sm:hidden">
        {vm.bulan.map((b, bi) => (
          <div key={b.month} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
            <p className="text-sm font-semibold text-[var(--text)]">{b.labelBulan} <span className="text-xs font-normal text-[var(--dim)]">· {b.hariTercatat ?? "—"} hari tercatat</span></p>
            <ul className="mt-1.5 space-y-1">
              {vm.baris.map((r) => (
                <li key={r.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-[var(--dim)]">{r.label}{r.unit ? ` (${r.unit})` : ""}</span>
                  <strong className="font-semibold text-[var(--text)]">{r.nilai[bi] ?? "—"}</strong>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {vm.perubahanTeks ? (
          <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.perubahanTeks}</p>
        ) : null}
      </div>
      <div className="mt-3 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[430px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--dim)]">
              <th scope="col" className="py-2 pr-3 font-semibold">Metrik</th>
              {vm.bulan.map((b) => (
                <th key={b.month} scope="col" className="py-2 pr-3 font-semibold">{b.labelBulan}<span className="block font-normal">{b.hariTercatat ?? "—"} hari tercatat</span></th>
              ))}
              {vm.bulan.length > 1 ? <th scope="col" className="py-2 font-semibold">Perubahan</th> : null}
            </tr>
          </thead>
          <tbody>
            {vm.baris.map((r) => {
              const improved = r.deltaArah === "naik" || r.deltaArah === "turun" ? (r.lowerBetter ? r.deltaArah === "turun" : r.deltaArah === "naik") : null;
              return (
                <tr key={r.label} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2 pr-3 font-medium text-[var(--text)]">{r.label}{r.unit ? <span className="text-xs font-normal text-[var(--dim)]"> ({r.unit})</span> : null}</td>
                  {r.nilai.map((v, vi) => (
                    <td key={vm.bulan[vi]?.month ?? vi} className="py-2 pr-3 text-[var(--dim)]">{v ?? "—"}</td>
                  ))}
                  {vm.bulan.length > 1 ? (
                    <td className="py-2">
                      {r.deltaArah == null || r.deltaArah === "stabil" ? (
                        <span className="text-[var(--dim)]">→ stabil</span>
                      ) : (
                        <span className="font-semibold" style={{ color: improved ? "var(--lime)" : "var(--rose)" }}>
                          {r.deltaArah === "naik" ? "▲" : "▼"} {r.deltaTeks?.replace(/^(naik|turun) /, "")}
                        </span>
                      )}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RecordsStrip({ layers }: { layers: Layers }) {
  const hr = layers.historyRange;
  if (layers.allTimeRecords.length === 0) return null;
  return (
    <section aria-label="Rekor sepanjang data" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={SECTION_TITLE_CLASS}>Rekor Sepanjang Data</h2>
        <span className="text-xs text-[var(--dim)]">sejak {fmtDateShort(hr.firstDate)}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Hasil pencarian di seluruh database historis ({hr.totalDays} hari), dihitung ulang setiap refresh — bukan hanya dari 14 hari terakhir.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {layers.allTimeRecords.map((r) => (
          <li key={r.label} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5">
            {/* Label rekor adalah string pipeline; yang ditampilkan
                melewati parafrase tampilan bahasaAwamTeks (mandat user
                2026-12-02): "Resting HR terendah/tertinggi" tampil
                "Detak jantung istirahat terendah/tertinggi". Nilai,
                satuan, dan tanggal apa adanya dari pipeline. */}
            <p className="text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">{bahasaAwamTeks(r.label) ?? r.label}</p>
            <p className="mt-0.5 text-base font-semibold leading-tight text-[var(--text)]">
              {r.value.toLocaleString("id-ID")} <span className="text-xs font-medium text-[var(--dim)]">{r.unit}</span>
            </p>
            <p className="text-2xs text-[var(--dim)]">{fmtDateShort(r.date)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RouteMap({ route }: { route: NonNullable<Detail["route"]> }) {
  const W = 400;
  const pad = 16;
  const lonRange = route.maxLon - route.minLon || 0.001;
  const latRange = route.maxLat - route.minLat || 0.001;
  const cosLat = Math.cos(((route.minLat + route.maxLat) / 2) * (Math.PI / 180)) || 1;
  const H = Math.max(150, Math.min(360, Math.round((W * latRange) / (lonRange * cosLat))));
  const px = (lon: number) => pad + ((lon - route.minLon) / lonRange) * (W - 2 * pad);
  const py = (lat: number) => pad + (1 - (lat - route.minLat) / latRange) * (H - 2 * pad);
  const pts = route.points.map(([lat, lon]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join(" ");
  const first = route.points[0];
  const last = route.points[route.points.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-[var(--surface2)] ring-1 ring-[var(--border)]" role="img" aria-label="Peta rute aktivitas dari data GPS Garmin">
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {first ? <circle cx={px(first[1])} cy={py(first[0])} r="5" fill="var(--lime)" stroke="var(--surface)" strokeWidth="2" /> : null}
      {last ? <circle cx={px(last[1])} cy={py(last[0])} r="5" fill="var(--rose)" stroke="var(--surface)" strokeWidth="2" /> : null}
    </svg>
  );
}

function DetailStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-[var(--surface2)] px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--dim)]">{label}</p>
      <p className="mt-0.5 text-base font-semibold leading-tight text-[var(--text)]">{value}</p>
      {sub ? <p className="text-xs text-[var(--dim)]">{sub}</p> : null}
    </div>
  );
}

// Gelombang agen ke-10 (D92-G; SPEC Bagian 9): bagian "Analisis
// sesudah olahraga" di bawah rincian aktivitas. Membaca entri blok
// analisisPascaOlahraga untuk id aktivitas ini; TANPA entri → bagian
// tidak tampil sama sekali. Narasi, alasanStatus, dan kutipan pola
// dirender apa adanya dari blok; status sebagian menampilkan
// alasannya secara terlihat; fakta null tidak dirender.
function AnalisisPascaOlahragaSection({ entry }: { entry: AnalisisAktivitas | null | undefined }) {
  const vm = analisisAktivitasView(entry);
  if (!vm.tampil) return null;
  const adaRincian = vm.ringkasanBaris.length > 0 || vm.perbandinganBaris.length > 0
    || vm.rekorTeks.length > 0 || vm.zonaBaris.length > 0 || vm.esokBaris.length > 0 || vm.pola.length > 0;
  return (
    <section aria-label="Analisis sesudah olahraga" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <h3 className="text-sm font-semibold text-[var(--text)]">Analisis sesudah olahraga</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.mekanismeTeks}</p>
      {vm.belumCukup ? (
        <>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text)]">{vm.kalimatBelumCukup}</p>
          {vm.alasanStatus.map((a) => (
            <p key={a} className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{a}</p>
          ))}
        </>
      ) : (
        <>
          {vm.narasi ? <p className="mt-3 text-sm leading-relaxed text-[var(--text)]">{vm.narasi}</p> : null}
          {vm.alasanStatus.map((a) => (
            <p key={a} role="note" className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)]">{a}</p>
          ))}
          {vm.intensitasLabel || vm.perbandinganTeks || vm.malamTeks ? (
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-[var(--text)]">
              {vm.intensitasLabel ? (
                <li>
                  Intensitas: <span className="font-semibold">{vm.intensitasLabel}</span>
                  {vm.intensitasKonteks ? <span className="text-[var(--dim)]"> ({vm.intensitasKonteks})</span> : null}
                </li>
              ) : null}
              {vm.perbandinganTeks ? <li>{vm.perbandinganTeks}</li> : null}
              {vm.malamTeks ? <li>{vm.malamTeks}</li> : null}
            </ul>
          ) : null}
          {adaRincian ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-[var(--accent)]">Lihat rincian analisis</summary>
              <div className="mt-3 space-y-4">
                {vm.ringkasanBaris.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Ringkasan aktivitas</p>
                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {vm.ringkasanBaris.map((b) => <DetailStat key={b.label} label={b.label} value={b.value} />)}
                    </div>
                  </div>
                ) : null}
                {vm.perbandinganBaris.length > 0 || vm.rekorTeks.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Dibanding olahraga sejenis sebelumnya</p>
                    {vm.perbandinganBaris.length > 0 ? (
                      <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {vm.perbandinganBaris.map((b) => <DetailStat key={b.label} label={b.label} value={b.value} />)}
                      </div>
                    ) : null}
                    {vm.rekorTeks.map((r) => (
                      <p key={r} className="mt-2 text-sm font-medium text-[var(--text)]">{r}</p>
                    ))}
                  </div>
                ) : null}
                {vm.zonaBaris.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Zona detak selama aktivitas</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Zona 1 paling ringan sampai Zona 5 paling berat; persentase menunjukkan lama detakmu berada di tiap tingkat usaha itu.</p>
                    <ul className="mt-2 space-y-1 text-sm text-[var(--text)]">
                      {vm.zonaBaris.map((z) => (
                        <li key={z.label} className="flex items-baseline justify-between gap-3">
                          <span className="capitalize">{z.label}</span>
                          <span className="font-semibold">{z.persenTeks}</span>
                        </li>
                      ))}
                    </ul>
                    {vm.zonaCatatan ? <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{vm.zonaCatatan}</p> : null}
                  </div>
                ) : null}
                {vm.esokBaris.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Keesokan harinya</p>
                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {vm.esokBaris.map((b) => <DetailStat key={b.label} label={b.label} value={b.value} />)}
                    </div>
                  </div>
                ) : null}
                {vm.pola.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Pola dari data antarhari</p>
                    <div className="mt-2 space-y-2">
                      {vm.pola.map((p) => (
                        <p key={p.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)]">{p.kutipan}</p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}
        </>
      )}
    </section>
  );
}

function ActivityDetailView({ act, detail, onBack, hrOutlierBatas, analisis, kecerdasanLari }: { act: Act; detail: Detail | undefined; onBack: () => void; hrOutlierBatas?: number | null; analisis?: AnalisisAktivitas | null; kecerdasanLari?: KecerdasanLari | null }) {
  const isRun = act.type === "running" || act.type === "trail_running";
  const d = detail;
  // Step 0.8 (D34): elevasi digerbang daftar tampilan aktivitas (detail
  // lebih dulu, lalu entri daftar) — kategori non-rute (raket, strength,
  // renang) tidak menampilkan statistik maupun grafik elevasi sama sekali.
  const showElev = detailShowsElevation({ tampilan: detail?.tampilan ?? act.tampilan });
  // SI-30 (D142-G): seri grafik datang inline (blok lama) ATAU dari
  // berkas per-aktivitas seri_aktivitas/<id>.json lewat seriesRef —
  // dimuat saat detail dibuka; berkas gagal → keadaan jujur "seri
  // tidak tersedia", bukan grafik palsu.
  const seriVM = seriAktivitasView(d);
  const seriQuery = useQuery({
    queryKey: ["activitySeries", String(act.id)],
    queryFn: () => api.getActivitySeries({ activityId: String(act.id), expectedSha256: seriVM.sha256 ?? undefined }),
    enabled: seriVM.mode === "rujukan",
  });
  const seriSumber: SeriPoint[] | null = seriVM.mode === "inline"
    ? (d?.series ?? null)
    : seriVM.mode === "rujukan" && seriQuery.data?.ok === true
      ? seriQuery.data.series
      : null;
  const seriesData = seriGrafikData(seriSumber);
  const hasElev = seriesData.some((p) => p.elev != null);
  const seriMemuat = seriVM.mode === "rujukan" && seriQuery.isPending;
  const seriGagal = seriVM.mode === "rujukan" && !seriQuery.isPending && seriQuery.data?.ok !== true;
  const splits = d?.splits ?? [];
  const runMetrics: { label: string; value: string }[] = [];
  if (d) {
    if (d.avgCadenceSpm != null) runMetrics.push({ label: "Cadence Rata-rata", value: `${Math.round(d.avgCadenceSpm)} spm` });
    if (d.maxCadenceSpm != null) runMetrics.push({ label: "Cadence Maks", value: `${Math.round(d.maxCadenceSpm)} spm` });
    if (d.avgPower != null) runMetrics.push({ label: "Power Rata-rata", value: `${Math.round(d.avgPower)} W` });
    if (d.maxPower != null) runMetrics.push({ label: "Power Maks", value: `${Math.round(d.maxPower)} W` });
    if (d.normalizedPower != null) runMetrics.push({ label: "Normalized Power", value: `${Math.round(d.normalizedPower)} W` });
    if (d.groundContactTimeMs != null) runMetrics.push({ label: "Ground Contact Time", value: `${Math.round(d.groundContactTimeMs)} ms` });
    if (d.strideLengthCm != null) runMetrics.push({ label: "Stride Length", value: `${Math.round(d.strideLengthCm)} cm` });
    if (d.verticalOscillationCm != null) runMetrics.push({ label: "Vertical Oscillation", value: `${d.verticalOscillationCm.toLocaleString("id-ID", { maximumFractionDigits: 1 })} cm` });
    if (d.verticalRatio != null) runMetrics.push({ label: "Vertical Ratio", value: `${d.verticalRatio.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` });
  }

  return (
    <div className="mt-4">
      {/* Overhaul 2026-12-02 (usulan 5b DESAIN_GLASS_OLED): kontrol
          Kembali LENGKET kaca pekat — selalu terjangkau di halaman
          detail yang panjang tanpa menggulir ke atas. Lengket di
          dalam aliran halaman (ruangnya sendiri menjadi jarak
          penyeimbang di awal), dan saat menempel ia melayang di atas
          guliran dengan isi kaca pekat + blur 20px agar tetap terbaca
          dan tidak menyatu dengan isi di belakangnya. Perilaku
          kembali tidak berubah (onBack yang sama). */}
      <div className="sticky top-2 z-30 pb-1">
        <button
          type="button"
          aria-label="Kembali ke dashboard"
          onClick={onBack}
          className={KEMBALI_LENGKET_CLASS}
        >
          ← Kembali ke Dashboard
        </button>
      </div>

      <section aria-label={`Detail aktivitas ${act.name}`} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
        <p className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--accent)] ring-1 ring-[var(--border)]" aria-hidden>{activityCategoryIcon(act)}</p>
        <h2 className="font-display mt-1 text-3xl font-semibold uppercase tracking-wide text-[var(--text)]">{act.name}</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          {actLabel(act.type)} · {fmtDateFull(act.startLocal.slice(0, 10))} · mulai {act.startLocal.slice(11, 16)} WIB{act.location ? ` · ${act.location}` : ""}
        </p>
        {(detail?.kategoriLabel ?? act.kategoriLabel) ? (
          <p className="mt-1 text-xs font-medium text-[var(--dim)]">Kategori: {detail?.kategoriLabel ?? act.kategoriLabel}</p>
        ) : null}
        {(() => {
          // Step 0.7: lencana outlier HR di halaman detail — flag dari
          // payload detail bila ada, selain itu dari entri daftar.
          const badge = hrOutlierBadge({ hrOutlier: detail?.hrOutlier ?? act.hrOutlier }, hrOutlierBatas ?? 200);
          return badge ? <p className="mt-2"><HrOutlierChip text={badge} /></p> : null;
        })()}

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          <DetailStat label="Jarak" value={fmtKm(d?.distanceMeters ?? act.distanceMeters)} />
          <DetailStat label="Durasi Total" value={fmtDur(d?.elapsedDurationSeconds ?? d?.durationSeconds ?? act.durationSeconds)} />
          <DetailStat label="Durasi Bergerak" value={fmtDur(d?.movingDurationSeconds ?? null)} />
          {isRun ? (
            <DetailStat label="Pace Rata-rata" value={paceFromSpeed(d?.avgMovingSpeedMps ?? d?.avgSpeedMps ?? act.avgSpeedMps) ?? "—"} sub={`Kecepatan maks ${fmtKmh(d?.maxSpeedMps)}`} />
          ) : (
            <DetailStat label="Kecepatan Rata-rata" value={fmtKmh(d?.avgSpeedMps ?? act.avgSpeedMps)} sub={`Maks ${fmtKmh(d?.maxSpeedMps)}`} />
          )}
          <DetailStat label="HR Rata-rata" value={`${d?.avgHeartRate != null ? Math.round(d.avgHeartRate) : (act.avgHeartRate != null ? Math.round(act.avgHeartRate) : "—")} bpm`} />
          <DetailStat label="HR Maks / Min" value={`${d?.maxHeartRate != null ? Math.round(d.maxHeartRate) : "—"} / ${d?.minHeartRate != null ? Math.round(d.minHeartRate) : "—"} bpm`} />
          <DetailStat label="Kalori" value={`${nf.format(Math.round(d?.calories ?? act.calories ?? 0))} kkal`} sub={d?.bmrCalories != null ? `BMR ${nf.format(Math.round(d.bmrCalories))} kkal` : undefined} />
          {showElev ? (
            <DetailStat label="Elevasi Gain / Loss" value={`${d?.elevationGain != null ? Math.round(d.elevationGain) : "—"} / ${d?.elevationLoss != null ? Math.round(d.elevationLoss) : "—"} m`} sub={d?.minElevation != null && d?.maxElevation != null ? `Rentang ${Math.round(d.minElevation)}–${Math.round(d.maxElevation)} m` : undefined} />
          ) : null}
          {act.steps != null ? <DetailStat label="Langkah" value={nf.format(act.steps)} /> : null}
          {effectLabel(act.trainingEffectLabel) ? <DetailStat label="Training Effect" value={effectLabel(act.trainingEffectLabel) ?? ""} sub={`Aerobik ${act.aerobicTrainingEffect != null ? act.aerobicTrainingEffect.toLocaleString("id-ID", { maximumFractionDigits: 1 }) : "—"}${d?.anaerobicTrainingEffect != null ? ` · Anaerobik ${d.anaerobicTrainingEffect.toLocaleString("id-ID", { maximumFractionDigits: 1 })}` : ""}`} /> : null}
        </div>

        {!d ? (
          <p className="mt-4 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--dim)]">
            Detail lengkap aktivitas ini belum tersedia di data tersimpan. Tekan tombol Perbarui di dashboard untuk menarik data terbaru dari Garmin.
          </p>
        ) : null}
      </section>

      {d && runMetrics.length > 0 ? (
        <section aria-label="Metrik lari dan latihan" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text)]">{isRun ? "Metrik Lari" : "Metrik Latihan"}</h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {runMetrics.map((m) => (
              <DetailStat key={m.label} label={m.label} value={m.value} />
            ))}
            {d.trainingEffect != null ? <DetailStat label="Training Effect Aerobik" value={d.trainingEffect.toLocaleString("id-ID", { maximumFractionDigits: 1 })} /> : null}
            {d.anaerobicTrainingEffect != null ? <DetailStat label="Training Effect Anaerobik" value={d.anaerobicTrainingEffect.toLocaleString("id-ID", { maximumFractionDigits: 1 })} /> : null}
          </div>
        </section>
      ) : null}

      {d ? (
        <section aria-label="Rute GPS" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text)]">Rute</h3>
          {d.route && d.route.points.length > 1 ? (
            <>
              <div className="mt-3"><RouteMap route={d.route} /></div>
              <p className="mt-2 text-xs text-[var(--dim)]"><span className="text-[var(--lime)]">●</span> Start &nbsp;<span className="text-[var(--rose)]">●</span> Finish · garis rute dari data GPS Garmin</p>
            </>
          ) : (
            <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--dim)]">Aktivitas ini tidak memiliki data GPS/rute.</p>
          )}
        </section>
      ) : null}

      {d && seriMemuat ? (
        <section aria-label="Grafik aktivitas" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text)]">Grafik aktivitas</h3>
          <p className="mt-2 text-sm text-[var(--dim)]">Memuat seri grafik aktivitas ini…</p>
        </section>
      ) : null}

      {d && seriGagal ? (
        <section aria-label="Grafik aktivitas" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text)]">Grafik aktivitas</h3>
          <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--dim)]">
            Seri grafik tidak tersedia untuk aktivitas ini{seriQuery.data?.reason ? ` — ${seriQuery.data.reason}` : ""}. Angka ringkasan di atas tetap dari data tersimpan.
          </p>
        </section>
      ) : null}

      {d && seriesData.length > 1 ? (
        <section aria-label="Grafik aktivitas" className={`mt-4 grid grid-cols-1 gap-3 ${showElev ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
          <ChartCard title="Detak Jantung" unit="bpm vs jarak (km)">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${String(v ?? "—")} bpm`, "HR"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
                <Area type="monotone" dataKey="hr" stroke="var(--rose)" fill="var(--rose)" fillOpacity={0.18} strokeWidth={2} name="HR" connectNulls />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Pace" unit="mnt/km vs jarak (km)" footer="Semakin rendah semakin cepat.">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} reversed domain={["auto", "auto"]} tickFormatter={(v: unknown) => fmtPaceTick(Number(v))} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [v == null ? "—" : `${fmtPaceTick(Number(v))} /km`, "Pace"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
                <Area type="monotone" dataKey="pace" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.18} strokeWidth={2} name="Pace" connectNulls />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
          {showElev ? (
          <ChartCard title="Elevasi" unit="m vs jarak (km)" footer={hasElev ? undefined : "Tidak ada data elevasi untuk aktivitas ini."}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${v == null ? "—" : Math.round(Number(v))} m`, "Elevasi"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
                <Area type="monotone" dataKey="elev" stroke="var(--lime)" fill="var(--lime)" fillOpacity={0.2} strokeWidth={2} name="Elevasi" connectNulls />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
          ) : null}
        </section>
      ) : null}

      {d && splits.length > 0 ? (
        <section aria-label="Splits aktivitas" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text)]">Splits</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs text-[var(--dim)]">
                  <th scope="col" className="py-2 pr-3 font-semibold">Tipe</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Jarak</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Durasi</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Pace / Kecepatan</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">HR Rata-rata</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">HR Maks</th>
                  <th scope="col" className="py-2 font-semibold">Kalori</th>
                </tr>
              </thead>
              <tbody>
                {splits.map((s, i) => (
                  <tr key={i} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 pr-3 font-medium text-[var(--text)]">{splitLabel(s.splitType)}{s.noOfSplits != null && s.noOfSplits > 1 ? ` ×${s.noOfSplits}` : ""}</td>
                    <td className="py-2 pr-3 text-[var(--dim)]">{fmtKm(s.distanceMeters ?? null)}</td>
                    <td className="py-2 pr-3 text-[var(--dim)]">{fmtDur(s.durationSeconds ?? null)}</td>
                    <td className="py-2 pr-3 text-[var(--dim)]">{paceFromSpeed(s.avgSpeedMps) ?? fmtKmh(s.avgSpeedMps)}</td>
                    <td className="py-2 pr-3 text-[var(--dim)]">{s.avgHeartRate != null ? Math.round(s.avgHeartRate) : "—"} bpm</td>
                    <td className="py-2 pr-3 text-[var(--dim)]">{s.maxHeartRate != null ? Math.round(s.maxHeartRate) : "—"} bpm</td>
                    <td className="py-2 text-[var(--dim)]">{s.calories != null ? nf.format(Math.round(s.calories)) : "—"} kkal</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <AnalisisPascaOlahragaSection entry={analisis ?? null} />
      {/* Blueprint v2.0 (M4): Kecerdasan Lari — hanya tampil bila
          aktivitas ini punya entri sesi lari di blok kecerdasanLari. */}
      <KecerdasanLariSection block={kecerdasanLari ?? null} activityId={act.id} />

      <p className="mt-4 text-center text-xs text-[var(--dim)]">Sumber: Garmin Connect Personal API · detail aktivitas #{act.id}</p>
    </div>
  );
}

const SUGGESTED_QUESTIONS = [
  "Bagaimana kualitas tidur saya minggu ini?",
  "Kenapa HRV saya turun pada 25 Nov?",
  "Apakah kondisi saya cukup baik untuk lari hari ini?",
  "Bandingkan lari terakhir saya dengan lari sebelumnya",
  "Apa insight terpenting dari data 14 hari saya?",
  "Apa tidur terburuk saya tahun ini?",
  "Bagaimana tren tidur saya dibanding bulan lalu?",
  "Bagaimana data saya pada 5 Oktober 2026?",
] as const;

// Penataan UI/UX chat: contoh pertanyaan diringkas jadi 5 dan
// dikelompokkan per topik (Tidur, Latihan, Tren, Rekor) — pertanyaan
// persis dari SUGGESTED_QUESTIONS, tidak ada pertanyaan baru.
const SUGGESTED_GROUPS = [
  { label: "Tidur", questions: ["Bagaimana kualitas tidur saya minggu ini?"] },
  { label: "Latihan", questions: ["Apakah kondisi saya cukup baik untuk lari hari ini?", "Bandingkan lari terakhir saya dengan lari sebelumnya"] },
  { label: "Tren", questions: ["Bagaimana tren tidur saya dibanding bulan lalu?"] },
  { label: "Rekor", questions: ["Apa tidur terburuk saya tahun ini?"] },
] as const;

function renderRichText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, li) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={li} className="h-2" />;
    const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("• ");
    const content = isBullet ? trimmed.slice(2) : line;
    const parts = content.split(/(\*\*[^*]+\*\*)/g);
    const nodes = parts.map((part, pi) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={pi} className="font-semibold text-[var(--text)]">{part.slice(2, -2)}</strong>;
      }
      return <span key={pi}>{part}</span>;
    });
    if (isBullet) {
      return (
        <p key={li} className="flex gap-1.5 leading-relaxed">
          <span className="mt-0.5 shrink-0 text-[var(--accent)]">•</span>
          <span>{nodes}</span>
        </p>
      );
    }
    return <p key={li} className="leading-relaxed">{nodes}</p>;
  });
}

// ---------- Patch v0.10.2: detektor kausalitas klien, kartu bukti, cache sesi, Direct Gemini ----------
// Salinan identik fungsi murni di server (actions.ts — di sana dibuktikan
// tes AG33–AG37): detektor berjalan SINKRON di peramban saat tombol
// kirim ditekan (kartu bukti tampil seketika, tanpa round-trip server),
// cache jawaban memakai sessionStorage, dan kunci Gemini HANYA hidup
// di localStorage peramban ini.
interface ChatSupportData {
  dailyHistoryCompact: string | null;
  monthlyAggregates: Dash["monthlyAggregates"];
  baselines: Dash["baselines"];
  lifeEvents: Dash["lifeEvents"];
  ambientStrain: Dash["ambientStrain"];
  snapshotAsOf: string | null;
}

const DAILY_HISTORY_HEADER = "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT";
interface CompactDayRow {
  date: string;
  hrv: number | null;
  rhr: number | null;
  tidurJam: number | null;
  skorTidur: number | null;
  stres: number | null;
  olahraga: string;
  event: string;
}
function parseCompactNum(cell: string | undefined): number | null {
  if (cell == null) return null;
  const t = cell.trim().replace(",", ".");
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
function parseDailyHistoryCompact(table: string | null | undefined): CompactDayRow[] {
  if (!table) return [];
  const rows: CompactDayRow[] = [];
  for (const rawLine of table.split("\n")) {
    const line = rawLine.trim();
    if (!line || line === DAILY_HISTORY_HEADER) continue;
    const cells = line.split("|");
    const date = (cells[0] ?? "").trim();
    if (cells.length < 8 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    rows.push({
      date,
      hrv: parseCompactNum(cells[1]),
      rhr: parseCompactNum(cells[2]),
      tidurJam: parseCompactNum(cells[3]),
      skorTidur: parseCompactNum(cells[4]),
      stres: parseCompactNum(cells[5]),
      olahraga: (cells[6] ?? "").trim(),
      event: (cells[7] ?? "").trim(),
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

type EvidenceMetric = "hrv" | "rhr" | "tidur" | "skorTidur" | "stres";
const EVIDENCE_METRIC_LABEL: Record<EvidenceMetric, string> = {
  hrv: "Variasi detak jantung (HRV)", rhr: "Detak jantung istirahat", tidur: "Durasi Tidur", skorTidur: "Skor Tidur", stres: "Stres",
};
const EVIDENCE_METRIC_BASELINE_KEY: Record<EvidenceMetric, string | null> = {
  hrv: "hrv", rhr: "rhr", tidur: "tidur", skorTidur: null, stres: "stres",
};
function compactMetricValue(row: CompactDayRow, metric: EvidenceMetric): number | null {
  switch (metric) {
    case "hrv": return row.hrv;
    case "rhr": return row.rhr;
    case "tidur": return row.tidurJam;
    case "skorTidur": return row.skorTidur;
    case "stres": return row.stres;
  }
}
interface EvidenceMonthlyLike {
  month: string;
  hrvMinDate?: string | null; hrvMaxDate?: string | null;
  rhrMinDate?: string | null; rhrMaxDate?: string | null;
  sleepMinDate?: string | null; sleepMaxDate?: string | null;
  stressMinDate?: string | null; stressMaxDate?: string | null;
  sleepScoreMinDate?: string | null; sleepScoreMaxDate?: string | null;
}
function monthlyExtremeDate(entry: EvidenceMonthlyLike, metric: EvidenceMetric, kind: "min" | "max"): string | null {
  switch (metric) {
    case "hrv": return (kind === "min" ? entry.hrvMinDate : entry.hrvMaxDate) ?? null;
    case "rhr": return (kind === "min" ? entry.rhrMinDate : entry.rhrMaxDate) ?? null;
    case "tidur": return (kind === "min" ? entry.sleepMinDate : entry.sleepMaxDate) ?? null;
    case "stres": return (kind === "min" ? entry.stressMinDate : entry.stressMaxDate) ?? null;
    case "skorTidur": return (kind === "min" ? entry.sleepScoreMinDate : entry.sleepScoreMaxDate) ?? null;
  }
}
interface MatchedEvidenceTimelineEntry {
  label: "H-2" | "H-1" | "Hari-H";
  tanggal: string;
  tidurJam: number | null;
  skorTidur: number | null;
  olahraga: string;
  stres: number | null;
  hrv: number | null;
  rhr: number | null;
}
interface MatchedEvidence {
  targetDate: string;
  metricSummary: { metric: EvidenceMetric; label: string; value: number | null; baselineRange: string | null };
  detectedDrivers: string[];
  timeline3d: MatchedEvidenceTimelineEntry[];
  windowDates: string[];
}
const EVIDENCE_MONTHS_ID: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
  juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
};
function evPad2(n: number): string {
  return String(n).padStart(2, "0");
}
function shiftDateStr(dateStr: string, deltaDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(ms)) return dateStr;
  return new Date(ms + deltaDays * 86400000).toISOString().slice(0, 10);
}
function maxSessionMinutes(olahraga: string): number | null {
  let max: number | null = null;
  for (const m of olahraga.matchAll(/(\d+)\s*m\b/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && (max == null || n > max)) max = n;
  }
  return max;
}
interface EvidenceInputLike {
  dailyHistoryCompact?: string | null;
  monthlyAggregates?: readonly EvidenceMonthlyLike[] | null;
  baselines?: { metrik: Record<string, { baseline?: number | null; rentangNormal?: readonly number[] | null; rentangTeks?: string | null; satuan?: string | null }> } | null;
  lifeEvents?: { events: readonly { tanggal: string }[] } | null;
  ambientStrain?: { cells: readonly { date: string; status: string }[] } | null;
}
function extractQueryEvidence(userPrompt: string, snapshot: EvidenceInputLike): MatchedEvidence | null {
  const q = userPrompt.toLowerCase();
  let metricDetected: EvidenceMetric | null = null;
  if (q.includes("skor tidur") || q.includes("sleep score")) metricDetected = "skorTidur";
  else if (q.includes("hrv")) metricDetected = "hrv";
  else if (q.includes("rhr") || q.includes("resting heart") || q.includes("detak jantung istirahat")) metricDetected = "rhr";
  else if (q.includes("tidur") || q.includes("sleep")) metricDetected = "tidur";
  else if (q.includes("stres") || q.includes("stress")) metricDetected = "stres";
  if (!metricDetected) return null;
  const metric: EvidenceMetric = metricDetected;

  const rows = parseDailyHistoryCompact(snapshot.dailyHistoryCompact);
  if (!rows.length) return null;
  const rowByDate = new Map(rows.map((r) => [r.date, r]));

  let monthPrefix: string | null = null;
  let monthNum: number | null = null;
  for (const [name, num] of Object.entries(EVIDENCE_MONTHS_ID)) {
    if (new RegExp(`\\b${name}\\b`).test(q)) { monthNum = num; break; }
  }
  if (monthNum != null) {
    const yearMatch = q.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      monthPrefix = `${yearMatch[1]}-${evPad2(monthNum)}`;
    } else {
      const candidates = rows.filter((r) => Number(r.date.slice(5, 7)) === monthNum);
      if (candidates.length) monthPrefix = (candidates[candidates.length - 1]?.date ?? "").slice(0, 7);
    }
  }
  if (monthNum != null && !monthPrefix) return null;
  const scopeRows = monthPrefix ? rows.filter((r) => r.date.startsWith(monthPrefix)) : rows;

  let targetDate: string | null = null;
  const iso = q.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) targetDate = `${iso[1]}-${iso[2]}-${iso[3]}`;
  if (!targetDate) {
    const dm = q.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b(?:\s+(20\d{2}))?/);
    if (dm) {
      const mon = EVIDENCE_MONTHS_ID[dm[2] ?? ""];
      const day = Number(dm[1]);
      if (mon && day >= 1 && day <= 31) {
        const year = dm[3] ?? (monthPrefix ? monthPrefix.slice(0, 4) : (rows[rows.length - 1]?.date ?? "2026").slice(0, 4));
        targetDate = `${year}-${evPad2(mon)}-${evPad2(day)}`;
      }
    }
  }
  if (!targetDate) {
    const nums = [...q.matchAll(/\b(\d+(?:[.,]\d+)?)\b/g)]
      .map((m) => Number((m[1] ?? "").replace(",", ".")))
      .filter((n) => Number.isFinite(n) && n < 1900);
    for (const n of nums) {
      const hit = scopeRows.find((r) => compactMetricValue(r, metric) === n);
      if (hit) { targetDate = hit.date; break; }
    }
  }
  if (!targetDate) {
    const wantsMin = /terendah|terburuk|paling rendah|anjlok|minim/.test(q);
    const wantsMax = /tertinggi|terbaik|paling tinggi|maksim/.test(q);
    if (wantsMin || wantsMax) {
      const kind = wantsMin ? "min" : "max";
      if (monthPrefix) {
        const entry = (snapshot.monthlyAggregates ?? []).find((m) => m.month === monthPrefix);
        const d = entry ? monthlyExtremeDate(entry, metric, kind) : null;
        if (d && rowByDate.has(d)) targetDate = d;
      }
      if (!targetDate) {
        let best: CompactDayRow | null = null;
        let bestVal: number | null = null;
        for (const r of scopeRows) {
          const v = compactMetricValue(r, metric);
          if (v == null) continue;
          if (bestVal == null || (kind === "min" ? v < bestVal : v > bestVal)) { best = r; bestVal = v; }
        }
        if (best) targetDate = best.date;
      }
    }
  }
  if (!targetDate) return null;
  const targetRow = rowByDate.get(targetDate);
  if (!targetRow) return null;

  const windowDates: string[] = [];
  for (let d = -3; d <= 1; d++) {
    const ds = shiftDateStr(targetDate, d);
    if (rowByDate.has(ds)) windowDates.push(ds);
  }
  const dayAt = (delta: number): CompactDayRow | null => rowByDate.get(shiftDateStr(targetDate, delta)) ?? null;
  const h2 = dayAt(-2);
  const h1 = dayAt(-1);
  const h0 = targetRow;
  const window3: (CompactDayRow | null)[] = [h2, h1, h0];

  const drivers: string[] = [];
  const baselines = snapshot.baselines ?? null;
  if (window3.some((r) => r && ((r.tidurJam != null && r.tidurJam < 6.0) || (r.skorTidur != null && r.skorTidur < 60)))) {
    drivers.push("Defisit Tidur");
  }
  const highDrainDates = new Set((snapshot.ambientStrain?.cells ?? []).filter((c) => c.status === "berat").map((c) => c.date));
  if (window3.some((r) => r && ((maxSessionMinutes(r.olahraga) ?? 0) > 75 || highDrainDates.has(r.date)))) {
    drivers.push("Beban Latihan Tinggi");
  }
  const stressUpper = baselines?.metrik?.stres?.rentangNormal?.[1] ?? null;
  if (window3.some((r) => r && r.stres != null && ((stressUpper != null && r.stres > stressUpper) || r.stres > 40))) {
    drivers.push("Lonjakan Stres");
  }
  const rhrBaseline = baselines?.metrik?.rhr?.baseline ?? null;
  if (h0.rhr != null && rhrBaseline != null && h0.rhr >= rhrBaseline + 4) {
    drivers.push("Elevasi RHR");
  }
  const window3Dates = new Set([shiftDateStr(targetDate, -2), shiftDateStr(targetDate, -1), targetDate]);
  if ((snapshot.lifeEvents?.events ?? []).some((e) => window3Dates.has(e.tanggal))) {
    drivers.push("Catatan Jurnal / Sakit");
  }

  const baselineKey = EVIDENCE_METRIC_BASELINE_KEY[metric];
  const bm = baselineKey ? baselines?.metrik?.[baselineKey] : null;
  const baselineRange = bm?.rentangTeks
    ?? (bm?.rentangNormal && bm.rentangNormal.length >= 2
      ? `${bm.rentangNormal[0]}–${bm.rentangNormal[1]}${bm.satuan ? ` ${bm.satuan}` : ""}`
      : null);

  const timeline3d: MatchedEvidenceTimelineEntry[] = ([["H-2", h2], ["H-1", h1], ["Hari-H", h0]] as const).map(([label, r], i) => ({
    label,
    tanggal: r?.date ?? shiftDateStr(targetDate, i - 2),
    tidurJam: r?.tidurJam ?? null,
    skorTidur: r?.skorTidur ?? null,
    olahraga: r?.olahraga ?? "-",
    stres: r?.stres ?? null,
    hrv: r?.hrv ?? null,
    rhr: r?.rhr ?? null,
  }));

  return {
    targetDate,
    metricSummary: {
      metric,
      label: EVIDENCE_METRIC_LABEL[metric],
      value: compactMetricValue(targetRow, metric),
      baselineRange,
    },
    detectedDrivers: drivers,
    timeline3d,
    windowDates,
  };
}

// View-model kartu bukti instan (identik server; judul & label persis).
const EVIDENCE_CARD_TITLE = "Konteks & Sinyal Kausalitas Terdeteksi";
const EVIDENCE_NO_DRIVERS_LABEL = "Tidak ada pemicu ekstrem H-2..H";
function fmtEvidenceNum(v: number | null, digits = 0): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
interface EvidenceCardVM {
  title: string;
  icon: "Activity";
  anchorText: string;
  drivers: string[];
  noDriversLabel: string;
  columns: { label: string; tanggal: string; tidur: string; olahraga: string; stres: string; hrv: string }[];
}
function evidenceCardModel(ev: MatchedEvidence): EvidenceCardVM {
  const ms = ev.metricSummary;
  const unit = ms.metric === "hrv" ? " ms" : ms.metric === "rhr" ? " bpm" : ms.metric === "tidur" ? " jam" : "";
  const valueText = ms.value == null ? "—" : `${fmtEvidenceNum(ms.value, ms.metric === "tidur" ? 1 : 0)}${unit}`;
  return {
    title: EVIDENCE_CARD_TITLE,
    icon: "Activity",
    anchorText: `${ev.targetDate} · ${ms.label} ${valueText}${ms.baselineRange ? ` · rentang normal ${ms.baselineRange}` : ""}`,
    drivers: ev.detectedDrivers,
    noDriversLabel: EVIDENCE_NO_DRIVERS_LABEL,
    columns: ev.timeline3d.map((e) => ({
      label: e.label,
      tanggal: e.tanggal,
      tidur: e.tidurJam == null ? "—" : `${fmtEvidenceNum(e.tidurJam, 1)} j`,
      olahraga: e.olahraga,
      stres: fmtEvidenceNum(e.stres),
      hrv: fmtEvidenceNum(e.hrv),
    })),
  };
}

function EvidenceCard({ evidence }: { evidence: MatchedEvidence }) {
  const card = evidenceCardModel(evidence);
  return (
    <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface)] px-3.5 py-3 ring-1 ring-[var(--accent)]" role="status" aria-label={card.title}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
        <Activity size={14} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> {card.title}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
        <span className="font-semibold text-[var(--text)]">Jangkar Data:</span> {card.anchorText}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-2xs font-semibold text-[var(--text)]">Pil Pemicu Awal:</span>
        {card.drivers.length ? card.drivers.map((d) => (
          <span key={d} className="rounded-full bg-amber-500/15 px-2 py-0.5 text-2xs font-semibold text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">{d}</span>
        )) : (
          <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{card.noDriversLabel}</span>
        )}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-label="Mini linimasa 3 hari">
        {card.columns.map((c) => (
          <div key={c.label} className="rounded-lg bg-[var(--surface2)] px-2 py-1.5 ring-1 ring-[var(--border)]">
            <p className="text-micro font-semibold text-[var(--accent)]">{c.label} · {c.tanggal.slice(5)}</p>
            <p className="mt-0.5 text-2xs leading-snug text-[var(--dim)]">
              Tidur {c.tidur}<br />{c.olahraga}<br />Stres {c.stres} · HRV {c.hrv}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Kunci Gemini: HANYA localStorage peramban ini (identik server).
const GEMINI_API_KEY_STORAGE_KEY = "biolab.geminiApiKey";

// ---------- Patch v0.10.2b: pengaturan Direct Gemini multi-model ----------
// Model, base URL, saklar pencarian web, dan level berpikir jalur kilat
// disimpan HANYA di localStorage peramban ini (identik server) — tidak
// pernah dikirim ke action Space, snapshot, atau payload tersimpan.
const GEMINI_MODEL_STORAGE_KEY = "biolab.geminiModel";
const GEMINI_CUSTOM_MODEL_STORAGE_KEY = "biolab.geminiCustomModel";
const GEMINI_BASE_URL_STORAGE_KEY = "biolab.geminiBaseUrl";
const GEMINI_WEB_SEARCH_STORAGE_KEY = "biolab.enableDirectWebSearch";
const GEMINI_THINKING_LEVEL_STORAGE_KEY = "biolab.geminiThinkingLevel";

const GEMINI_MODEL_PRESETS: readonly { id: string; label: string }[] = [
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Default — Cepat, Cerdas & Free Tier)" },
  { id: "gemini-4-neon", label: "Gemini 4 Neon (Frontier Cepat & Analisis Kompleks)" },
  { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Flagship Deep Reasoning)" },
  { id: "gemini-4-argon", label: "Gemini 4 Argon (Efficient Frontier)" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Agentic & Free Tier)" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra-Cepat & Free Tier)" },
];
const GEMINI_CUSTOM_MODEL_VALUE = "custom";
const GEMINI_DEFAULT_MODEL_ID = "gemini-4-hydrogen";
const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

type GeminiThinkingLevel = "low" | "medium" | "high";
const GEMINI_DEFAULT_THINKING_LEVEL: GeminiThinkingLevel = "medium";
const GEMINI3_THINKING_BUDGETS: Record<GeminiThinkingLevel, number> = { low: 512, medium: 2048, high: 8192 };

interface GeminiDirectSettings {
  selection: string;
  customModelId: string;
  modelId: string;
  baseUrl: string;
  webSearch: boolean;
  thinkingLevel: GeminiThinkingLevel;
}

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
function readGeminiApiKey(storage: KeyValueStorage): string | null {
  try {
    const t = storage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim();
    return t ? t : null;
  } catch {
    return null;
  }
}
function saveGeminiApiKey(storage: KeyValueStorage, key: string): void {
  const t = key.trim();
  if (!t) {
    storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    return;
  }
  storage.setItem(GEMINI_API_KEY_STORAGE_KEY, t);
}
function removeGeminiApiKey(storage: KeyValueStorage): void {
  storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
}

function resolveGeminiModelId(selection: string, customModelId: string): string {
  if (selection === GEMINI_CUSTOM_MODEL_VALUE) {
    const t = customModelId.trim();
    return t ? t : GEMINI_DEFAULT_MODEL_ID;
  }
  return GEMINI_MODEL_PRESETS.some((p) => p.id === selection) ? selection : GEMINI_DEFAULT_MODEL_ID;
}
function readGeminiDirectSettings(storage: KeyValueStorage): GeminiDirectSettings {
  let selection = GEMINI_DEFAULT_MODEL_ID;
  let customModelId = "";
  let baseUrl = GEMINI_DEFAULT_BASE_URL;
  let webSearch = true;
  let thinkingLevel: GeminiThinkingLevel = GEMINI_DEFAULT_THINKING_LEVEL;
  try {
    const sel = storage.getItem(GEMINI_MODEL_STORAGE_KEY)?.trim();
    if (sel) selection = sel;
    customModelId = storage.getItem(GEMINI_CUSTOM_MODEL_STORAGE_KEY) ?? "";
    const bu = storage.getItem(GEMINI_BASE_URL_STORAGE_KEY)?.trim();
    if (bu) baseUrl = bu.replace(/\/+$/, "");
    const ws = storage.getItem(GEMINI_WEB_SEARCH_STORAGE_KEY);
    if (ws != null) webSearch = ws !== "false";
    const tl = storage.getItem(GEMINI_THINKING_LEVEL_STORAGE_KEY);
    if (tl === "low" || tl === "medium" || tl === "high") thinkingLevel = tl;
  } catch {
    // storage tidak tersedia → semua nilai bawaan.
  }
  return { selection, customModelId, modelId: resolveGeminiModelId(selection, customModelId), baseUrl, webSearch, thinkingLevel };
}
function saveGeminiModelSelection(storage: KeyValueStorage, selection: string, customModelId: string): void {
  storage.setItem(GEMINI_MODEL_STORAGE_KEY, selection);
  storage.setItem(GEMINI_CUSTOM_MODEL_STORAGE_KEY, customModelId);
}
function saveGeminiBaseUrl(storage: KeyValueStorage, baseUrl: string): void {
  const t = baseUrl.trim();
  if (!t) {
    storage.removeItem(GEMINI_BASE_URL_STORAGE_KEY);
    return;
  }
  storage.setItem(GEMINI_BASE_URL_STORAGE_KEY, t);
}
function saveGeminiWebSearch(storage: KeyValueStorage, enabled: boolean): void {
  storage.setItem(GEMINI_WEB_SEARCH_STORAGE_KEY, enabled ? "true" : "false");
}
function saveGeminiThinkingLevel(storage: KeyValueStorage, level: GeminiThinkingLevel): void {
  storage.setItem(GEMINI_THINKING_LEVEL_STORAGE_KEY, level);
}
function buildGeminiDirectUrl(baseUrl: string, modelId: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${modelId}:streamGenerateContent?alt=sse`;
}
// Pengetatan keamanan (temuan audit 2026-12-02): jalur Direct mengirim
// kunci API pengguna + bundel konteks kesehatan pribadi. Kunci &
// konteks itu HANYA boleh pergi ke host Google resmi — base URL teks
// bebas dari Pengaturan tidak pernah dipercaya begitu saja. Bila host
// bukan generativelanguage.googleapis.com, jalur Direct TIDAK mengirim
// apa pun ke sana (sendDirect berhenti sebelum fetch dan jatuh ke
// jalur bawaan dengan pemberitahuan, seperti kegagalan direct lain).
const GEMINI_DIRECT_ALLOWED_HOST = "generativelanguage.googleapis.com";
function geminiDirectHostAllowed(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname === GEMINI_DIRECT_ALLOWED_HOST;
  } catch {
    return false;
  }
}
type GeminiThinkingConfig = { thinkingLevel: GeminiThinkingLevel } | { thinkingBudget: number };
// Pemetaan saklar berpikir per seri model: gemini-4 → thinkingLevel;
// gemini-3 → thinkingBudget 512/2048/8192; model lain → tanpa
// thinkingConfig sama sekali.
function geminiThinkingConfigFor(modelId: string, level: GeminiThinkingLevel): GeminiThinkingConfig | null {
  if (modelId.startsWith("gemini-4")) return { thinkingLevel: level };
  if (modelId.startsWith("gemini-3")) return { thinkingBudget: GEMINI3_THINKING_BUDGETS[level] };
  return null;
}
// Model kontrol segmen Low|Med|High (identik server; ikon Lucide Brain
// w-3 h-3, strokeWidth 1.75, tanpa emoji).
interface ThinkingLevelControlVM {
  icon: "Brain";
  iconClass: "w-3 h-3";
  strokeWidth: 1.75;
  ariaLabel: string;
  options: { value: GeminiThinkingLevel; label: string; active: boolean }[];
}
function thinkingLevelControlModel(level: GeminiThinkingLevel): ThinkingLevelControlVM {
  return {
    icon: "Brain",
    iconClass: "w-3 h-3",
    strokeWidth: 1.75,
    ariaLabel: "Level berpikir Direct Gemini",
    options: [
      { value: "low", label: "Low", active: level === "low" },
      { value: "medium", label: "Med", active: level === "medium" },
      { value: "high", label: "High", active: level === "high" },
    ],
  };
}
// Menyalakan Unhinged menurunkan level berpikir ke "low"; mematikannya
// TIDAK mengubah level (perubahan manual sesudahnya tetap berlaku).
function thinkingLevelOnUnhingedToggle(current: GeminiThinkingLevel, turningOn: boolean): GeminiThinkingLevel {
  return turningOn ? "low" : current;
}

// ---------- Penanda jalur & catatan asal jawaban (v0.10.2c) ----------
// Nilai origin jawaban (identik server): "bawaan" (jalur AI bawaan
// Space) atau "direct:<modelId>" (Direct Gemini dari peramban ini;
// modelId nama model PUBLIK, bukan kredensial). Pesan lama pra-fitur
// origin null → tanpa catatan asal (tidak ditebak).
const CHAT_ORIGIN_BAWAAN = "bawaan";
function chatOriginForDirect(modelId: string): string {
  const m = modelId.trim();
  return m ? `direct:${m}` : "direct";
}
function answerOriginLabel(origin: string | null | undefined): string | null {
  if (!origin) return null;
  if (origin === CHAT_ORIGIN_BAWAAN) return "via jalur bawaan";
  if (origin === "direct") return "via Direct Gemini";
  if (origin.startsWith("direct:")) {
    const m = origin.slice("direct:".length).trim();
    return m ? `via Direct Gemini • ${m}` : "via Direct Gemini";
  }
  return null;
}
// View-model penanda jalur PERSISTEN (identik server): dirender di bar
// kontrol Tanya AI dan sebagai lencana status di seksi Jalur Chat
// Kilat tab Pengaturan. Tanpa emoji.
interface ChatRouteBadgeVM {
  route: "direct" | "bawaan";
  label: string;
  detail: string;
  dotClass: string;
}
function chatRouteBadgeModel(input: { hasKey: boolean; modelId: string; thinkingLevel: GeminiThinkingLevel }): ChatRouteBadgeVM {
  const levelLabel = input.thinkingLevel === "low" ? "Low" : input.thinkingLevel === "high" ? "High" : "Med";
  if (input.hasKey) {
    return { route: "direct", label: "Direct Gemini aktif", detail: `${input.modelId} • ${levelLabel}`, dotClass: "bg-emerald-500" };
  }
  return { route: "bawaan", label: "Jalur bawaan", detail: "Direct Gemini belum diatur", dotClass: "bg-slate-400" };
}
// Pemberitahuan halus saat jalur Direct Gemini gagal dan pertanyaan
// dialihkan ke jalur bawaan (teks PERSIS, identik server).
const CHAT_FALLBACK_NOTICE = "Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan.";

// Cache jawaban sesi (sessionStorage; identik server).
const CHAT_CACHE_STORAGE_KEY = "biolab.chatCache.v1";
const CHAT_CACHE_MAX_ENTRIES = 20;
const CHAT_HISTORY_LIMIT = 20;
// v0.10.2c: entri cache juga membawa `origin` agar gema cache sesi
// tetap menampilkan catatan asal jawaban (entri lama tanpa field ini
// dibaca sebagai "bawaan").
interface ChatCacheEntry { key: string; question: string; mode: "Default" | "Unhinged"; answer: string; at: number; origin?: string }
function chatCacheKey(question: string, mode: string, asOf: string | null, modelId: string, thinkingLevel: string): string {
  const raw = `${mode}|${asOf ?? ""}|${modelId}|${thinkingLevel}|${question.trim()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
function readChatCache(storage: KeyValueStorage): ChatCacheEntry[] {
  try {
    const raw = storage.getItem(CHAT_CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is ChatCacheEntry => !!e && typeof e === "object"
      && typeof (e as ChatCacheEntry).key === "string" && typeof (e as ChatCacheEntry).answer === "string");
  } catch {
    return [];
  }
}
// (Varian pengambil teks-saja getCachedChatAnswer hidup di server
// untuk tes AG36–AG38; klien memakai getCachedChatEntry agar catatan
// asal jawaban ikut terbaca.)
function getCachedChatEntry(storage: KeyValueStorage, question: string, mode: "Default" | "Unhinged", asOf: string | null, modelId: string, thinkingLevel: string): { answer: string; origin: string } | null {
  const key = chatCacheKey(question, mode, asOf, modelId, thinkingLevel);
  const entry = readChatCache(storage).find((e) => e.key === key);
  if (!entry) return null;
  return { answer: entry.answer, origin: entry.origin ?? CHAT_ORIGIN_BAWAAN };
}
function putCachedChatAnswer(storage: KeyValueStorage, input: { question: string; mode: "Default" | "Unhinged"; asOf: string | null; modelId: string; thinkingLevel: string; answer: string; at: number; origin?: string }): void {
  const key = chatCacheKey(input.question, input.mode, input.asOf, input.modelId, input.thinkingLevel);
  const entries = readChatCache(storage).filter((e) => e.key !== key);
  entries.push({ key, question: input.question, mode: input.mode, answer: input.answer, at: input.at, origin: input.origin ?? CHAT_ORIGIN_BAWAAN });
  while (entries.length > CHAT_CACHE_MAX_ENTRIES) entries.shift();
  try {
    storage.setItem(CHAT_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // sessionStorage penuh/tidak tersedia — cache dilewati diam-diam.
  }
}

// Pembangun permintaan Direct Gemini + parser SSE (identik server).
interface GeminiChatTurn { role: "user" | "assistant"; content: string }
interface DirectGeminiRequestBody {
  systemInstruction: { parts: { text: string }[] };
  contents: { role: "user" | "model"; parts: { text: string }[] }[];
  tools?: { google_search: Record<string, unknown> }[];
  generationConfig: { temperature: number; thinkingConfig?: GeminiThinkingConfig };
}
interface DirectGeminiRequest {
  url: string;
  headers: Record<string, string>;
  body: DirectGeminiRequestBody;
}
function buildDirectGeminiRequest(input: {
  apiKey: string;
  systemInstruction: string;
  contextText: string;
  history: readonly GeminiChatTurn[];
  question: string;
  isUnhinged: boolean;
  settings: Pick<GeminiDirectSettings, "modelId" | "baseUrl" | "webSearch" | "thinkingLevel">;
}): DirectGeminiRequest {
  const contents: DirectGeminiRequest["body"]["contents"] = input.history.slice(-CHAT_HISTORY_LIMIT).map((h) => ({
    role: h.role === "assistant" ? "model" as const : "user" as const,
    parts: [{ text: h.content }],
  }));
  contents.push({
    role: "user",
    parts: [{ text: `${input.contextText}\n\nPERTANYAAN TERBARU PENGGUNA:\n${input.question}` }],
  });
  const thinkingConfig = geminiThinkingConfigFor(input.settings.modelId, input.settings.thinkingLevel);
  const body: DirectGeminiRequestBody = {
    systemInstruction: { parts: [{ text: input.systemInstruction }] },
    contents,
    generationConfig: {
      temperature: input.isUnhinged ? 0.92 : 0.5,
      ...(thinkingConfig ? { thinkingConfig } : {}),
    },
  };
  // Tools pencarian Google HANYA disertakan bila saklar pencarian web
  // direct menyala (Patch v0.10.2b).
  if (input.settings.webSearch) body.tools = [{ google_search: {} }];
  return {
    url: buildGeminiDirectUrl(input.settings.baseUrl, input.settings.modelId),
    headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
    body,
  };
}

// Tangga kompatibilitas HTTP 400 (Patch v0.10.2b, identik server):
// varian permintaan direct berurutan — (1) utuh, (2) tanpa
// thinkingConfig, (3) tanpa thinkingConfig DAN tanpa tools. Varian yang
// identik dengan pendahulunya dilewati.
function directGeminiRetryVariants(request: DirectGeminiRequest): DirectGeminiRequest[] {
  const variants: DirectGeminiRequest[] = [request];
  const noThinking: DirectGeminiRequest = {
    ...request,
    body: { ...request.body, generationConfig: { temperature: request.body.generationConfig.temperature } },
  };
  if (JSON.stringify(noThinking.body) !== JSON.stringify(request.body)) variants.push(noThinking);
  const bare: DirectGeminiRequest = {
    ...noThinking,
    body: {
      systemInstruction: noThinking.body.systemInstruction,
      contents: noThinking.body.contents,
      generationConfig: noThinking.body.generationConfig,
    },
  };
  const last = variants[variants.length - 1];
  if (last && JSON.stringify(bare.body) !== JSON.stringify(last.body)) variants.push(bare);
  return variants;
}
function extractGeminiTextFromJsonLine(jsonText: string): string {
  try {
    const parsed = JSON.parse(jsonText) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parts = parsed.candidates?.[0]?.content?.parts ?? [];
    return parts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("");
  } catch {
    return "";
  }
}
interface GeminiSseParser { push: (chunk: string) => string; flush: () => string }
function createGeminiSseParser(): GeminiSseParser {
  let buffer = "";
  const drain = (final: boolean): string => {
    const lines = buffer.split("\n");
    buffer = final ? "" : (lines.pop() ?? "");
    let out = "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      out += extractGeminiTextFromJsonLine(data);
    }
    return out;
  };
  return {
    push: (chunk: string) => { buffer += chunk; return drain(false); },
    flush: () => drain(true),
  };
}

// Patch v0.10.2b: kontrol segmen level berpikir Direct Gemini
// (Low | Med | High) — SATU komponen bersama untuk bar kontrol Tanya AI
// (di samping pil Unhinged) dan seksi Direct Gemini di Pengaturan;
// state-nya persisten di localStorage lewat pemanggil. Ikon Lucide
// Brain w-3 h-3 strokeWidth 1.75; tanpa emoji (model: thinkingLevelControlModel).
function ThinkingLevelControl({ level, onChange }: { level: GeminiThinkingLevel; onChange: (level: GeminiThinkingLevel) => void }) {
  const model = thinkingLevelControlModel(level);
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={model.ariaLabel}>
      <Brain className={model.iconClass} strokeWidth={model.strokeWidth} aria-hidden />
      <div className="inline-flex overflow-hidden rounded-full border border-[var(--border)]">
        {model.options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.active}
            aria-label={`Level berpikir ${o.label}${o.active ? " (aktif)" : ""}`}
            onClick={() => onChange(o.value)}
            className={`px-2.5 py-1.5 text-2xs font-semibold transition-colors ${o.active ? "bg-[var(--accent)] text-[#0f172a]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- SI-72 (D167-G): Card Penjelas Logger (tab chat AI) ----------
// Kartu ramping mandat tampilan user: judul + satu baris ringkas +
// poin kunci menonjol; rincian (cara kerja, aturan jendela koreksi,
// privasi) di expander. Isi dari model loggerPenjelasView (salinan
// identik server, dibuktikan AG89).
function LoggerPenjelasCard() {
  const vm = loggerPenjelasView();
  return (
    <section aria-label="Penjelasan pencatat konteks chat" className="mb-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
        <NotebookPen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> {vm.judul}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.ringkas}</p>
      <ul className="mt-2.5 space-y-1.5">
        {vm.poinKunci.map((p) => (
          <li key={p} className="flex items-start gap-2 text-sm font-medium text-[var(--text)]">
            <Check size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden /> {p}
          </li>
        ))}
      </ul>
      <BlueprintExpander label="Cara kerja & aturan koreksi">
        {vm.rincian.map((r) => (
          <p key={r.slice(0, 24)} className="text-sm leading-relaxed text-[var(--dim)]">{r}</p>
        ))}
      </BlueprintExpander>
    </section>
  );
}

// ---------- SI-72 (D167-G): Card Memori Logger (tab chat AI) ----------
// Ingatan singkat konteks yang SUDAH tercatat & terverifikasi dari
// field TERSTRUKTUR blok lifeEvents — teks asli (catatan) TIDAK
// ditampilkan di kartu ini. Ubah & Hapus per baris membuat permintaan
// koreksi lewat markLifeEventRequest (jalur yang sama dengan chat);
// permintaan yang belum dieksekusi agen tampil berstatus jujur
// "menunggu dieksekusi".
function LoggerMemoriCard({ lifeEvents, requests, snapshotAsOf }: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null }) {
  const queryClient = useQueryClient();
  const vm = loggerMemoriView(lifeEvents, requests, snapshotAsOf, Date.now());
  const [editId, setEditId] = useState<number | string | null>(null);
  const [hapusId, setHapusId] = useState<number | string | null>(null);
  const [drafLabel, setDrafLabel] = useState("");
  const [drafTanggal, setDrafTanggal] = useState("");
  const [drafJamMulai, setDrafJamMulai] = useState("");
  const [drafJamSelesai, setDrafJamSelesai] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      setNotice(payload.kind === "hapus"
        ? "Permintaan hapus dicatat — akan diterapkan agen pada sinkron berikutnya."
        : "Koreksi dicatat untuk catatan yang sama — akan diterapkan agen pada sinkron berikutnya.");
      setFormError(null);
      setEditId(null);
      setHapusId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });

  const bukaUbah = (e: LoggerMemoriEntriVM) => {
    const asli = (lifeEvents?.events ?? []).find((x) => String(x.id) === String(e.id));
    setEditId(e.id);
    setHapusId(null);
    setFormError(null);
    setDrafLabel(asli?.label ?? e.label);
    setDrafTanggal(asli?.tanggal ?? e.tanggal);
    setDrafJamMulai(asli?.jamMulai ?? "");
    setDrafJamSelesai(asli?.jamSelesai ?? "");
  };
  const simpanUbah = (e: LoggerMemoriEntriVM) => {
    setFormError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(drafTanggal)) {
      setFormError("Tanggal tidak valid.");
      return;
    }
    if ((drafJamMulai && !JAM_HHMM_RE_CLIENT.test(drafJamMulai)) || (drafJamSelesai && !JAM_HHMM_RE_CLIENT.test(drafJamSelesai))) {
      setFormError("Jam harus berformat HH:MM (mis. 05:30).");
      return;
    }
    fileRequest.mutate({
      kind: "edit",
      targetId: e.id,
      ...(drafLabel.trim() ? { label: drafLabel.trim() } : {}),
      tanggal: drafTanggal,
      ...(drafJamMulai ? { jamMulai: drafJamMulai } : {}),
      ...(drafJamSelesai ? { jamSelesai: drafJamSelesai } : {}),
    });
  };
  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";

  return (
    <section aria-label="Memori pencatat konteks" className="mb-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
        <BookOpen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Catatan konteks yang sudah tercatat
      </h3>
      {notice ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}
      {formError ? <p className="mt-2 text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}
      {vm.kosong ? (
        <div className="mt-2">
          <p className="text-sm font-medium text-[var(--text)]">{vm.pesanKosong}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{vm.caraMulai}</p>
        </div>
      ) : (
        <ul className="mt-2.5 space-y-1.5">
          {vm.entri.map((e) => (
            <li key={String(e.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--text)]">
                <strong>{e.label}</strong>
                <span className="text-[var(--dim)]">{e.tanggalTeks}</span>
                {e.jamTeks ? <span className="text-[var(--dim)]">{e.jamTeks}{e.durasiTeks ? ` · ${e.durasiTeks}` : ""}</span> : null}
                {e.nilaiAngka != null ? <span className="text-[var(--dim)]">nilai {e.nilaiAngka}</span> : null}
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-micro font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]">{e.statusTeks}</span>
              </p>
              {e.penandaJendela ? (
                <p className="mt-0.5 text-xs font-medium text-[var(--amber)]">{e.penandaJendela}</p>
              ) : null}
              {editId === e.id ? (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="text-xs font-medium text-[var(--text)]">
                    Label
                    <input {...FIELDS.markLifeEventRequest.label} type="text" aria-label={`Label baru untuk catatan ${e.label}`} value={drafLabel} onChange={(ev) => setDrafLabel(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Tanggal
                    <input type="date" aria-label={`Tanggal baru untuk catatan ${e.label}`} value={drafTanggal} onChange={(ev) => setDrafTanggal(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Jam mulai
                    <input {...FIELDS.markLifeEventRequest.jamMulai} type="text" inputMode="numeric" placeholder="HH:MM" aria-label={`Jam mulai baru untuk catatan ${e.label}`} value={drafJamMulai} onChange={(ev) => setDrafJamMulai(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Jam selesai
                    <input {...FIELDS.markLifeEventRequest.jamSelesai} type="text" inputMode="numeric" placeholder="HH:MM" aria-label={`Jam selesai baru untuk catatan ${e.label}`} value={drafJamSelesai} onChange={(ev) => setDrafJamSelesai(ev.target.value)} className={inputCls} />
                  </label>
                  <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                    <button
                      type="button"
                      aria-label={`Simpan koreksi catatan ${e.label}`}
                      disabled={fileRequest.isPending}
                      onClick={() => simpanUbah(e)}
                      className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
                    >
                      {fileRequest.isPending ? "Mencatat…" : "Simpan koreksi"}
                    </button>
                    <button
                      type="button"
                      aria-label="Batalkan pengubahan catatan"
                      disabled={fileRequest.isPending}
                      onClick={() => setEditId(null)}
                      className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-label={`Ubah catatan ${e.label} tanggal ${e.tanggalTeks}`}
                    onClick={() => bukaUbah(e)}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
                  >
                    <Pencil size={12} strokeWidth={1.5} aria-hidden /> Ubah
                  </button>
                  {hapusId === e.id ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Ya, minta hapus catatan ${e.label} tanggal ${e.tanggalTeks}`}
                        disabled={fileRequest.isPending}
                        onClick={() => fileRequest.mutate({ kind: "hapus", targetId: e.id })}
                        className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Ya, minta hapus
                      </button>
                      <button
                        type="button"
                        aria-label="Batalkan permintaan hapus catatan"
                        disabled={fileRequest.isPending}
                        onClick={() => setHapusId(null)}
                        className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Minta hapus catatan ${e.label} tanggal ${e.tanggalTeks}`}
                      onClick={() => { setHapusId(e.id); setEditId(null); }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                    >
                      <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Hapus
                    </button>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {vm.menunggu.length > 0 ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5" aria-label="Permintaan logger yang menunggu dieksekusi">
          <p className="text-xs font-semibold text-[var(--text)]">Baru kamu catat</p>
          <ul className="mt-1.5 space-y-1.5">
            {vm.menunggu.map((m) => (
              <li key={m.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                {m.teks}
                <span className="block text-xs font-medium text-[var(--amber)]">{m.statusTeks}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function ChatPanel({ variant = "panel", contextPill, onCatatLab, support, loggerData }: { variant?: "panel" | "page"; contextPill?: string | null; onCatatLab?: () => void; support?: ChatSupportData | null; loggerData?: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null } | null } = {}) {
  const queryClient = useQueryClient();
  const history = useQuery({ queryKey: ["chatHistory"], queryFn: () => api.getChatHistory({}) });
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  // Patch v0.10.1: mode Unhinged — state UI per sesi chat saja (TIDAK
  // disimpan ke snapshot/DB); diteruskan ke askAi sebagai argumen
  // `unhinged`. Model pil (kelas OFF/ON + label status) adalah salinan
  // identik konstanta server unhingedPillModel; dibuktikan tes AG32.
  const [unhinged, setUnhinged] = useState(false);
  // Penataan UI/UX: kontrol teknis chat (mode santai, kedalaman
  // berpikir, jalur jawaban) tersembunyi di "Pengaturan lanjutan".
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Patch v0.10.2b: pengaturan Direct Gemini (model, base URL, pencarian
  // web, level berpikir) — state bersama yang persisten di localStorage
  // peramban ini; kontrol segmen Low|Med|High di bar kontrol memakai
  // state yang sama dengan seksi Direct Gemini di Pengaturan.
  const [geminiSettings, setGeminiSettings] = useState<GeminiDirectSettings>(() => readGeminiDirectSettings(window.localStorage));
  const changeThinkingLevel = (level: GeminiThinkingLevel) => {
    saveGeminiThinkingLevel(window.localStorage, level);
    setGeminiSettings((s) => ({ ...s, thinkingLevel: level }));
  };
  const toggleUnhinged = () => {
    const next = !unhinged;
    setUnhinged(next);
    // Menyalakan Unhinged menurunkan level berpikir ke "low";
    // mematikannya tidak mengubah level.
    const nl = thinkingLevelOnUnhingedToggle(geminiSettings.thinkingLevel, next);
    if (nl !== geminiSettings.thinkingLevel) changeThinkingLevel(nl);
  };
  const [pendingId, setPendingId] = useState<string | null>(null);
  // v0.10.2c: penanda jalur — apakah kunci Direct Gemini tersimpan di
  // peramban ini (NILAI kunci tidak pernah masuk state; hanya
  // keberadaannya) + pemberitahuan halus saat jalur direct gagal dan
  // pertanyaan dialihkan ke jalur bawaan.
  const [directKeyPresent, setDirectKeyPresent] = useState<boolean>(() => readGeminiApiKey(window.localStorage) != null);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  // Patch v0.10.2: bukti kausalitas instan (dihitung SINKRON di klien
  // saat tombol kirim ditekan — kartu tampil sebelum AI menjawab),
  // status streaming jalur Direct Gemini, dan pasangan Q&A yang
  // dipulihkan dari cache sesi (tanpa memanggil model).
  const [activeEvidence, setActiveEvidence] = useState<MatchedEvidence | null>(null);
  const [streamState, setStreamState] = useState<{ question: string; text: string; originLabel: string } | null>(null);
  const [cachedPair, setCachedPair] = useState<{ question: string; answer: string; origin: string } | null>(null);
  const pendingCacheRef = useRef<{ question: string; mode: "Default" | "Unhinged"; asOf: string | null; modelId: string; thinkingLevel: string } | null>(null);
  const answeredRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = history.data?.messages ?? [];

  const ask = useMutation({
    mutationFn: async (q: string) => await api.askAi({ question: q, history: messages.slice(-CHAT_HISTORY_LIMIT).map((m) => ({ role: m.role, content: m.content })), unhinged }),
    onSuccess: (data) => {
      setInput("");
      setInputError(null);
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
      if (data.pendingHistoryQuery) setPendingId(data.pendingHistoryQuery.requestId);
      // Patch v0.10.2: simpan jawaban sukses ke cache sesi (jawaban
      // placeholder Layer-3 TIDAK di-cache — jawabannya belum final).
      const pc = pendingCacheRef.current;
      if (pc && !data.pendingHistoryQuery && data.answer) {
        putCachedChatAnswer(window.sessionStorage, { question: pc.question, mode: pc.mode, asOf: pc.asOf, modelId: pc.modelId, thinkingLevel: pc.thinkingLevel, answer: data.answer, at: Date.now(), origin: CHAT_ORIGIN_BAWAAN });
      }
      pendingCacheRef.current = null;
    },
    onError: () => {
      pendingCacheRef.current = null;
      setInputError("Gagal mengirim pertanyaan. Coba lagi sebentar.");
    },
  });

  const busy = ask.isPending || streamState != null;

  // Layer 3: tunggu hasil query historis, lalu minta jawaban final dari hasil itu
  const historyPoll = useQuery({
    queryKey: ["historyResult", pendingId],
    queryFn: () => api.getHistoryResult({ requestId: pendingId ?? "" }),
    enabled: pendingId != null,
    refetchInterval: pendingId ? 3000 : false,
  });
  const answerHist = useMutation({
    mutationFn: async (rid: string) => await api.answerFromHistory({ requestId: rid }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
      setPendingId(null);
    },
    onError: () => {
      setPendingId(null);
    },
  });
  useEffect(() => {
    if (pendingId && historyPoll.data?.status === "done" && answeredRef.current !== pendingId) {
      answeredRef.current = pendingId;
      answerHist.mutate(pendingId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId, historyPoll.data?.status]);
  useEffect(() => {
    if (!pendingId) return;
    const t = setTimeout(() => setPendingId(null), 240000);
    return () => clearTimeout(t);
  }, [pendingId]);

  const clear = useMutation({
    mutationFn: async () => await api.clearChat({}),
    onSuccess: () => {
      setActiveEvidence(null);
      setCachedPair(null);
      setRouteNotice(null);
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
    },
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, ask.isPending, streamState?.text, cachedPair]);

  // Patch v0.10.2 — jalur Direct Gemini: kunci dibaca dari localStorage
  // peramban ini; konteks + instruksi sistem disiapkan server TANPA
  // kunci (getGeminiChatBundle); stream SSE dibaca bertahap ke bubble
  // jawaban; kegagalan APA PUN jatuh ke jalur askAi bawaan — sejak
  // v0.10.2c dengan pemberitahuan halus (CHAT_FALLBACK_NOTICE), bukan
  // lagi senyap.
  const sendDirect = async (text: string, apiKey: string, settings: GeminiDirectSettings) => {
    // v0.10.2c: label asal untuk bubble streaming + catatan tersimpan;
    // `directFailed` membedakan kegagalan jalur direct (→ pemberitahuan
    // halus) dari pengalihan Layer 3 yang memang dirancang ke jalur
    // bawaan (tanpa pemberitahuan kegagalan).
    const originLabel = answerOriginLabel(chatOriginForDirect(settings.modelId)) ?? "via Direct Gemini";
    let directFailed = true;
    setStreamState({ question: text, text: "", originLabel });
    try {
      // Pengetatan keamanan: kunci & konteks kesehatan TIDAK pernah
      // dikirim ke host selain Google resmi — base URL kustom non-Google
      // menghentikan jalur Direct sebelum fetch apa pun (jatuh ke
      // jalur bawaan + pemberitahuan, seperti kegagalan direct lain).
      if (!geminiDirectHostAllowed(settings.baseUrl)) {
        throw new Error("base URL Direct bukan host Google resmi — pengiriman dibatalkan");
      }
      const bundle = await api.getGeminiChatBundle({ question: text, unhinged });
      if (bundle.needsHistoryQuery) {
        directFailed = false;
        throw new Error("pertanyaan riwayat panjang — jalur bawaan");
      }
      const req = buildDirectGeminiRequest({
        apiKey,
        systemInstruction: bundle.systemInstruction,
        contextText: bundle.contextText,
        history: messages.slice(-CHAT_HISTORY_LIMIT).map((m) => ({ role: m.role, content: m.content })),
        question: text,
        isUnhinged: unhinged,
        settings,
      });
      // Patch v0.10.2b: tangga kompatibilitas HTTP 400 — 400 pada satu
      // varian mencoba varian berikutnya (tanpa thinkingConfig, lalu
      // juga tanpa tools); keberhasilan varian mana pun mengalir &
      // tersimpan persis seperti keberhasilan percobaan pertama.
      const variants = directGeminiRetryVariants(req);
      let full = "";
      let streamed = false;
      for (let i = 0; i < variants.length; i++) {
        const variant = variants[i];
        if (!variant) continue;
        const res = await fetch(variant.url, { method: "POST", headers: variant.headers, body: JSON.stringify(variant.body) });
        if (res.status === 400 && i < variants.length - 1) continue;
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const parser = createGeminiSseParser();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const piece = parser.push(decoder.decode(value, { stream: true }));
          if (piece) {
            full += piece;
            setStreamState({ question: text, text: full, originLabel });
          }
        }
        const tail = parser.flush();
        if (tail) {
          full += tail;
          setStreamState({ question: text, text: full, originLabel });
        }
        streamed = true;
        break;
      }
      if (!streamed) throw new Error("tangga kompatibilitas HTTP 400 habis");
      const answer = full.trim();
      if (!answer) throw new Error("respons kosong");
      // SI-72 (D167-G): jalur Direct Gemini TIDAK memproses logger —
      // protokol Logger Konteks hanya berjalan lewat askAi yang
      // terkelola server (bundel Direct tidak memuat protokolnya),
      // supaya teks persepsi tidak pernah keluar ke API eksternal.
      await api.saveDirectChatExchange({ question: text, answer, modelId: settings.modelId });
      const pc = pendingCacheRef.current;
      if (pc) putCachedChatAnswer(window.sessionStorage, { question: pc.question, mode: pc.mode, asOf: pc.asOf, modelId: pc.modelId, thinkingLevel: pc.thinkingLevel, answer, at: Date.now(), origin: chatOriginForDirect(settings.modelId) });
      pendingCacheRef.current = null;
      setStreamState(null);
      setInput("");
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
    } catch {
      setStreamState(null);
      // v0.10.2c: fallback TIDAK lagi senyap — pengguna diberi tahu
      // halus bahwa jawaban berikut datang lewat jalur bawaan (jawaban
      // tersimpannya sendiri ber-origin "bawaan").
      if (directFailed) setRouteNotice(CHAT_FALLBACK_NOTICE);
      ask.mutate(text);
    }
  };

  const send = (q?: string) => {
    const text = (q ?? input).trim();
    if (!text) {
      setInputError("Tulis pertanyaan dulu ya, atau pilih contoh pertanyaan di atas.");
      return;
    }
    if (text.length > 1000) {
      setInputError("Pertanyaan terlalu panjang (maks 1000 karakter).");
      return;
    }
    setInputError(null);
    setRouteNotice(null);
    // Patch v0.10.2: deteksi kausalitas deterministik SINKRON — kartu
    // bukti dirender seketika, sebelum jalur AI mana pun berjalan.
    const mode: "Default" | "Unhinged" = unhinged ? "Unhinged" : "Default";
    const asOf = support?.snapshotAsOf ?? null;
    setActiveEvidence(support ? extractQueryEvidence(text, support) : null);
    setCachedPair(null);
    // Patch v0.10.2b: pengaturan direct dibaca segar dari localStorage
    // (Pengaturan bisa saja mengubahnya di tab lain) dan menyelaraskan
    // state kontrol berpikir; kunci cache sesi memuat model + level
    // berpikir agar pergantian keduanya tidak menyajikan jawaban basi.
    const settingsNow = readGeminiDirectSettings(window.localStorage);
    if (settingsNow.thinkingLevel !== geminiSettings.thinkingLevel || settingsNow.modelId !== geminiSettings.modelId) {
      setGeminiSettings(settingsNow);
    }
    const cachedEntry = getCachedChatEntry(window.sessionStorage, text, mode, asOf, settingsNow.modelId, settingsNow.thinkingLevel);
    if (cachedEntry) {
      setCachedPair({ question: text, answer: cachedEntry.answer, origin: cachedEntry.origin });
      setInput("");
      return;
    }
    pendingCacheRef.current = { question: text, mode, asOf, modelId: settingsNow.modelId, thinkingLevel: settingsNow.thinkingLevel };
    const apiKey = readGeminiApiKey(window.localStorage);
    // v0.10.2c: segarkan penanda jalur dari keadaan localStorage
    // TERKINI (kunci bisa saja baru disimpan/dihapus di Pengaturan).
    setDirectKeyPresent(apiKey != null);
    if (apiKey) {
      void sendDirect(text, apiKey, settingsNow);
      return;
    }
    ask.mutate(text);
  };

  // v0.10.2c: penanda jalur persisten bar kontrol — model & level
  // berpikir mengikuti state pengaturan direct terkini; keberadaan
  // kunci disegarkan setiap kali pertanyaan dikirim.
  const routeBadge = chatRouteBadgeModel({ hasKey: directKeyPresent, modelId: geminiSettings.modelId, thinkingLevel: geminiSettings.thinkingLevel });

  return (
    <div className={variant === "page" ? "mx-auto w-full max-w-3xl" : undefined}>
      {variant === "page" && contextPill ? (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]" role="status">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
          {contextPill}
        </p>
      ) : null}
      {variant === "page" && loggerData ? (
        <>
          <LoggerPenjelasCard />
          <LoggerMemoriCard lifeEvents={loggerData.lifeEvents} requests={loggerData.requests} snapshotAsOf={loggerData.snapshotAsOf} />
        </>
      ) : null}
    <section aria-label="Tanya AI tentang data saya" className="flex h-full flex-col overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-[var(--text)]"><Sparkles size={18} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Tanya AI tentang data saya</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Jawaban dari data Garmin asli kamu dengan 3 layer: 14 hari terakhir untuk harian, agregat bulanan untuk tren, dan database historis lengkap (sejak Okt 2026) untuk pertanyaan tanggal/rekor spesifik. Bukan diagnosis medis.</p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            aria-label="Hapus riwayat chat dan mulai percakapan baru"
            disabled={clear.isPending || busy}
            onClick={() => clear.mutate()}
            className="shrink-0 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {clear.isPending ? "Menghapus…" : "Mulai baru"}
          </button>
        ) : null}
      </div>

      {/* Suggested questions — selalu terlihat saat kosong, jadi chip kecil saat sudah ada chat */}
      {messages.length === 0 ? (
        <div className="border-b border-[var(--border)] bg-[var(--surface2)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text)]">Coba tanyakan:</p>
          <div className="mt-2 space-y-2">
            {SUGGESTED_GROUPS.map((g) => (
              <div key={g.label} className="flex flex-wrap items-center gap-1.5">
                <span className="w-14 shrink-0 text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">{g.label}</span>
                {g.questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-label={`Tanya: ${q}`}
                    disabled={busy}
                    onClick={() => send(q)}
                    className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {/* Step 0.10 (B8): chip pintas ke panel Catatan Medis tab
                Jurnal — hanya mengarahkan, TIDAK menyimpan dari chat. */}
            {onCatatLab ? (
              <button
                type="button"
                aria-label="Catat hasil lab — buka panel Catatan Medis di tab Jurnal"
                onClick={onCatatLab}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent)]"
              >
                <Stethoscope size={13} strokeWidth={1.5} aria-hidden /> Catat hasil lab
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div ref={scrollRef} className="min-h-[220px] flex-1 overflow-y-auto px-3 py-3 lg:max-h-[560px]" aria-live="polite" aria-label="Riwayat percakapan">
        {history.isPending ? (
          <p className="py-8 text-center text-sm text-[var(--dim)]">Memuat percakapan…</p>
        ) : messages.length === 0 ? (
          <div className="py-6 text-center">
            <p className="flex justify-center" aria-hidden><span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--accent)] ring-1 ring-[var(--border)]"><Sparkles size={18} strokeWidth={1.5} /></span></p>
            <p className="mt-2 text-sm font-medium text-[var(--text)]">Halo! Saya bisa menjelaskan pola dari data Garmin kamu.</p>
            <p className="mx-auto mt-1 max-w-[260px] text-xs leading-relaxed text-[var(--dim)]">Tanya soal tidur, kenapa HRV turun, kesiapan lari hari ini, atau bandingkan aktivitasmu — saya jawab pakai angka &amp; tanggal konkret dari datamu.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((m) => {
              // v0.10.2c: catatan asal jawaban di bawah tiap jawaban
              // assistant (dari kolom origin tersimpan; pesan lama
              // tanpa origin → label null → tanpa catatan, tidak
              // ditebak).
              const originLabel = m.role === "assistant" ? answerOriginLabel(m.origin) : null;
              return (
              <li key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[86%] rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-sm text-[#0f172a]"
                      : "max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                  }
                >
                  {m.role === "assistant" ? (
                    <>
                      <p className="mb-1 text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Jawaban</p>
                      <div className="space-y-1">{renderRichText(m.content)}</div>
                      {/* Gelombang 5: SATU baris sumber terlipat dari
                          jejak pemeriksa angka (metadata tersimpan,
                          bukan teks pesan) + ringkasan pemeriksaan. */}
                      {m.jejakBaris ? (
                        <details className="mt-2 border-t border-[var(--border)] pt-1.5">
                          <summary className="cursor-pointer text-2xs font-semibold text-[var(--accent)]">Bukti &amp; sumber angka</summary>
                          <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{m.jejakBaris}</p>
                          {m.cekRingkasan ? (
                            <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">
                              Diperiksa: {m.cekRingkasan.cocok} angka cocok, {m.cekRingkasan.dikoreksi} dikoreksi
                              {m.cekRingkasan.diblokir > 0 ? `, ${m.cekRingkasan.diblokir} ditahan` : ""}
                              {m.cekRingkasan.takTertelusur > 0 ? `, ${m.cekRingkasan.takTertelusur} tidak dapat dipastikan` : ""}
                            </p>
                          ) : null}
                        </details>
                      ) : null}
                    </>
                  ) : (
                    <p className="leading-relaxed">{m.content}</p>
                  )}
                  <p className={`mt-1.5 text-xs ${m.role === "user" ? "text-[#0f172a]/70" : "text-[var(--dim)]"}`}>
                    {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(m.createdAt))}
                    {originLabel ? <span> · {originLabel}</span> : null}
                  </p>
                </div>
              </li>
              );
            })}
            {cachedPair ? (
              <>
                <li className="flex justify-end">
                  <div className="max-w-[86%] rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-sm text-[#0f172a]">
                    <p className="leading-relaxed">{cachedPair.question}</p>
                  </div>
                </li>
                <li className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]">
                    <div className="space-y-1">{renderRichText(cachedPair.answer)}</div>
                    <p className="mt-1.5 text-micro text-[var(--dim)]">{answerOriginLabel(cachedPair.origin) ? `${answerOriginLabel(cachedPair.origin)} · ` : ""}tersimpan di sesi ini</p>
                  </div>
                </li>
              </>
            ) : null}
            {/* Patch v0.10.2: kartu bukti & kausalitas instan — tampil
                sinkron saat kirim ditekan, tepat di atas indikator
                proses AI / bubble streaming. */}
            {activeEvidence && (busy || cachedPair) ? (
              <li className="flex justify-start">
                <EvidenceCard evidence={activeEvidence} />
              </li>
            ) : null}
            {streamState ? (
              <li className="flex justify-start">
                <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]">
                  {streamState.text ? (
                    <div className="space-y-1">{renderRichText(streamState.text)}</div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[var(--dim)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" /> Menghubungi Gemini langsung…</span>
                  )}
                  {/* v0.10.2c: asal jalur terlihat sejak jawaban mulai mengalir */}
                  <p className="mt-1.5 text-micro text-[var(--dim)]">{streamState.originLabel}</p>
                </div>
              </li>
            ) : ask.isPending ? (
              <li className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" /> AI sedang menganalisis data Garmin kamu…</span>
                </div>
              </li>
            ) : null}
          </ul>
        )}
      </div>

      {messages.length > 0 ? (
        <div className="border-t border-[var(--border)] px-3 py-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Pertanyaan lanjutan">
            {SUGGESTED_QUESTIONS.slice(0, 3).map((q) => (
              <button
                key={q}
                type="button"
                aria-label={`Tanya lanjutan: ${q}`}
                disabled={busy}
                onClick={() => send(q)}
                className="shrink-0 rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
            {onCatatLab ? (
              <button
                type="button"
                aria-label="Catat hasil lab — buka panel Catatan Medis di tab Jurnal"
                onClick={onCatatLab}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent)]"
              >
                <Stethoscope size={12} strokeWidth={1.5} aria-hidden /> Catat hasil lab
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="sticky bottom-0 border-t border-white/20 bg-[#020617]/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[20px]">
        <button
          type="button"
          aria-expanded={showAdvanced}
          aria-label={`${showAdvanced ? "Tutup" : "Buka"} pengaturan lanjutan chat`}
          onClick={() => setShowAdvanced((v) => !v)}
          className="mb-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-1 text-xs font-semibold text-[var(--dim)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Pengaturan lanjutan
          <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${showAdvanced ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {showAdvanced ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="w-full text-2xs leading-relaxed text-[var(--dim)]">Mode santai, kedalaman berpikir, dan jalur jawaban — tidak perlu diubah untuk pemakaian biasa.</span>
        {/* Patch v0.10.1: pil toggle Unhinged (ikon Lucide Zap, zero
            emoji; kelas OFF/ON & label status persis model server
            unhingedPillModel — dibuktikan tes AG32). */}
          <button
            type="button"
            aria-pressed={unhinged}
            aria-label={unhinged ? "Matikan mode Unhinged" : "Aktifkan mode Unhinged — persona fun, eksplorasi eksternal bebas, tanpa batasan sampel non-medis"}
            onClick={toggleUnhinged}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${unhinged ? "bg-amber-500/15 text-amber-300 border-amber-500/40" : "bg-slate-800/70 text-slate-400 border-slate-700/60"}`}
          >
            <Zap className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden /> Unhinged
          </button>
          {/* Patch v0.10.2b: saklar berpikir Low|Med|High tepat di
              samping pil Unhinged (state bersama dengan Pengaturan). */}
          <ThinkingLevelControl level={geminiSettings.thinkingLevel} onChange={changeThinkingLevel} />
          {/* v0.10.2c: penanda jalur PERSISTEN — jalur jawaban aktif
              selalu terlihat di bar kontrol, bukan hanya terkubur di
              Pengaturan. */}
          <span
            role="status"
            aria-label={`Jalur jawaban Tanya AI: ${routeBadge.label}, ${routeBadge.detail}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${routeBadge.dotClass}`} aria-hidden />
            <span className="font-semibold text-[var(--text)]">{routeBadge.label}</span>
            <span aria-hidden>·</span>
            <span>{routeBadge.detail}</span>
          </span>
          {unhinged ? (
            <span role="status" className="text-2xs font-medium text-amber-600 dark:text-amber-300">Mode Unhinged aktif — fun, bebas eksternal & tanpa batas</span>
          ) : null}
        </div>
        ) : null}
        {routeNotice ? (
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--amber)]" role="status">
            <AlertTriangle size={13} strokeWidth={1.5} className="shrink-0" aria-hidden /> {routeNotice}
          </p>
        ) : null}
        {pendingId ? (
          <p className="mb-2 flex items-center gap-2 text-xs text-[var(--dim)]" role="status">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
            <Search size={14} strokeWidth={1.5} className="shrink-0" aria-hidden /> Sedang mencari di database historis lengkap (Layer 3)… jawaban dengan angka &amp; tanggal aslinya akan muncul di chat begitu selesai.
          </p>
        ) : null}
        {inputError ? <p className="mb-2 text-xs text-[var(--rose)]" role="alert">{inputError}</p> : null}
        {ask.error && !inputError ? <p className="mb-2 text-xs text-[var(--rose)]" role="alert">Terjadi gangguan saat menghubungi AI. Data kamu tetap aman — coba lagi ya.</p> : null}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">Tulis pertanyaan tentang data Garmin kamu</label>
          <textarea
            {...FIELDS.askAi.question}
            id="chat-input"
            value={input}
            onChange={(e) => { setInput(e.target.value); if (inputError) setInputError(null); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Tanya tentang tidur, HRV, lari…"
            rows={2}
            disabled={busy}
            className="min-h-[44px] min-w-0 flex-1 resize-none rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)] placeholder:text-[var(--dim)] disabled:opacity-60"
          />
          <button
            type="button"
            aria-label="Kirim pertanyaan ke AI"
            disabled={busy || !input.trim()}
            onClick={() => send()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {busy ? <RefreshCw size={16} strokeWidth={1.5} className="animate-spin" aria-hidden /> : <Send size={16} strokeWidth={1.5} aria-hidden />}
            <span className="ml-1.5">Kirim</span>
          </button>
        </div>
        <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">AI menjelaskan pola data &amp; memberi saran umum gaya hidup/latihan. Jika ada keluhan kesehatan, konsultasikan ke tenaga medis. Enter untuk kirim · Shift+Enter baris baru · {input.length}/1000</p>
      </div>
    </section>
    </div>
  );
}

type Freshness = NonNullable<Dash["freshness"]>;
type SyncRunLite = { status: string; label: string; startedAt: string; message?: string | null; trigger?: string | null } | null;

// Step v1.0: baris status sync ringkas — SATU baris interaktif
// (role="button", aria-expanded) menggantikan dua blok status lama
// (badge kesegaran + paragraf status run). Terlipat secara default
// (syncStatusRowModel); panel rincian memuat status run terakhir,
// jenis aksi sync.py, waktu mulai, dan ringkasan snapshot tersimpan.
function SyncStatusRow({ freshness, latestRun, meta, gate, vm }: { freshness: Freshness; latestRun: SyncRunLite; meta: Dash["meta"]; gate: Dash["syncGate"]; vm: SyncHeaderVM }) {
  const [open, setOpen] = useState(false);
  // Tombol "Muat hasil" (keputusan user 2026-12-03 13.30 WIB): jalur
  // manual memuat hasil sinkron yang sudah terbit tetapi tertahan —
  // action muatHasilSinkron membuat run muat-hasil (agen hanya memanggil
  // saveSnapshotByRef, tanpa sinkron ulang). Sesudah dimulai, query
  // disegarkan agar baris status beralih ke keadaan berjalan dan polling
  // run aktif yang sudah ada mengambil alih sampai hasil termuat.
  const queryClient = useQueryClient();
  const [muatPesan, setMuatPesan] = useState<string | null>(null);
  const [muatGagal, setMuatGagal] = useState<string | null>(null);
  const muatHasil = useMutation({
    mutationFn: async () => await api.muatHasilSinkron({}),
    onSuccess: (res) => {
      setMuatGagal(null);
      setMuatPesan(res.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
    },
    onError: () => {
      setMuatPesan(null);
      setMuatGagal("Muat hasil gagal dimulai. Coba lagi sebentar lagi — data yang tampil tidak berubah.");
    },
  });
  const tombolMuat = muatHasilTombolView(vm);
  // U-B4/U-B5 (D124-G) + perbaikan hantu status 2026-12-03: baris
  // status memakai view-model (vm) yang DIHITUNG SEKALI di App dari
  // satu potret data yang sama dengan tombol Perbarui — spanduk,
  // panel rincian di bawah, dan tombol tidak bisa lagi berselisih.
  // vm sendiri dibangun dari turunan berjalan tunggal
  // (syncRunBerjalanView atas data Diagnostik): jam mulai hanya dari
  // run yang sungguh berjalan, tidak lagi mencampur penanda berjalan
  // kesegaran dashboard dengan jam mulai run terbaru tanpa syarat.
  // Hanya keadaan kosong total (tanpa status langsung & tanpa
  // gerbang tersimpan) yang jatuh ke model lama berbasis waktu snapshot.
  const legacy = syncStatusRowModel({ level: freshness.level, lastSyncAt: freshness.lastSyncAt, anyRunBerjalan: vm.keadaan === "berjalan", gate });
  const model: SyncStatusRowVM = vm.keadaan === "kosong"
    ? legacy
    : { dot: vm.dot, dotClass: vm.dotClass, text: vm.headerText, collapsedByDefault: true };
  const gateView = syncGateStatusView(gate);
  return (
    <div className="mt-2">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`${model.text}. ${open ? "Sembunyikan" : "Tampilkan"} rincian sinkronisasi`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${model.dotClass} ${vm.berdenyut ? "animate-pulse" : ""}`} aria-hidden />
        <span className="text-xs font-semibold text-[var(--text)] tabular-nums">{model.text}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </div>
      {open ? (
        <div className="mt-2 max-w-xl rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs ring-1 ring-[var(--border)]">
          <dl className="space-y-1.5">
            {gateView.ada ? (
              <>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Sinkron terakhir</dt>
                  {/* Jam selesai: dari catatan gerbang tersimpan; bila
                      catatan lama belum membawa jam selesai gerbang
                      (ranAt belum disimpan untuk sinkron itu), jam
                      selesai status pipeline dipakai HANYA bila nomor
                      sinkronnya sama persis — bukan tebakan. */}
                  <dd className="text-[var(--text)] tabular-nums">#{gateView.syncId ?? "—"} · selesai {gateView.waktuTeks ?? (gateView.syncId != null && vm.syncIdLive === gateView.syncId ? vm.selesaiTeks : null) ?? "—"}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pemicu</dt>
                  <dd className="text-[var(--text)]">{gateView.pemicuTeks}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Hasil gerbang</dt>
                  <dd className="text-[var(--text)]">{gateView.statusKata}</dd>
                </div>
              </>
            ) : null}
            {vm.keadaan === "berjalan" ? (
              <>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Sinkron berjalan</dt>
                  <dd className="text-[var(--text)]">{vm.mulaiTeks ? `Mulai ${vm.mulaiTeks}` : "Sedang berjalan"}{vm.berjalanTeks ? ` · ${vm.berjalanTeks}` : ""} — data yang tampil masih hasil sinkron sebelumnya</dd>
                </div>
                {vm.pemicuTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pemicu berjalan</dt>
                    <dd className="text-[var(--text)]">{vm.pemicuTeks}</dd>
                  </div>
                ) : null}
                {vm.belumTermuat ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status muatan</dt>
                    <dd className="text-[var(--text)]">Sinkron #{vm.syncIdLive ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi — data yang tampil masih snapshot sinkron #{gateView.syncId ?? "—"}; run yang berjalan sedang memuatnya.</dd>
                  </div>
                ) : null}
              </>
            ) : null}
            {vm.keadaan === "selesai" ? (
              <>
                {vm.countsTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Hasil sinkron</dt>
                    <dd className="text-[var(--text)] tabular-nums">{vm.countsTeks}</dd>
                  </div>
                ) : null}
                {vm.durasiTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Durasi sinkron</dt>
                    <dd className="text-[var(--text)] tabular-nums">{vm.durasiTeks}</dd>
                  </div>
                ) : null}
                {vm.alasan ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Alasan gagal</dt>
                    <dd className="text-[var(--rose)]">{vm.alasan}</dd>
                  </div>
                ) : null}
                {vm.belumTermuat ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status muatan</dt>
                    <dd className="text-[var(--text)]">Sinkron #{vm.syncIdLive ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi — data yang tampil masih snapshot sinkron #{gateView.syncId ?? "—"}.</dd>
                  </div>
                ) : null}
              </>
            ) : null}
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status run</dt>
              <dd className="text-[var(--text)]">{latestRun ? `${latestRun.status === "berjalan" ? "Berjalan" : latestRun.status === "selesai" ? "Selesai" : "Gagal"} — ${latestRun.label}` : "Belum ada run tercatat"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Jenis aksi</dt>
              <dd className="text-[var(--text)]">sync.py (pipeline garmin_base_graph)</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Waktu mulai</dt>
              <dd className="text-[var(--text)] tabular-nums">{latestRun ? fmtDateTimeId(latestRun.startedAt) : "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Snapshot tersimpan</dt>
              <dd className="text-[var(--text)] tabular-nums">{meta ? `Data per ${fmtDateShort(meta.generatedForDate)} · ${fmtDateShort(meta.rangeStart)} – ${fmtDateShort(meta.rangeEnd)}` : "Belum ada snapshot"}</dd>
            </div>
            {freshness.ageHours != null ? (
              <div className="flex gap-2">
                <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Umur data</dt>
                <dd className="text-[var(--text)] tabular-nums">{freshness.ageHours < 1 ? "< 1 jam" : `${Math.floor(freshness.ageHours)} jam`} lalu</dd>
              </div>
            ) : null}
            {latestRun?.message ? (
              <div className="flex gap-2">
                <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pesan run</dt>
                <dd className="text-[var(--text)]">{latestRun.message}</dd>
              </div>
            ) : null}
          </dl>
          {tombolMuat.tampil ? (
            <div className="mt-3 border-t border-[var(--border)] pt-3">
              <button
                type="button"
                aria-label={`Muat hasil sinkron ${tombolMuat.syncId ?? ""} yang sudah terbit ke aplikasi`}
                disabled={muatHasil.isPending}
                onClick={() => muatHasil.mutate()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
              >
                <Download size={16} strokeWidth={1.5} aria-hidden />
                {muatHasil.isPending ? "Meminta muat hasil…" : tombolMuat.label}
              </button>
              <p className="mt-1.5 leading-relaxed text-[var(--dim)]">Memuat snapshot yang sudah terbit ke aplikasi — tanpa menjalankan sinkron ulang dari awal.</p>
              {muatPesan ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-[var(--text)]" role="status">{muatPesan}</p> : null}
              {muatGagal ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-[var(--rose)]" role="alert">{muatGagal}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function fmtDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" }).format(d)} WIB`;
}

function statusBadgeClass(status: string): string {
  if (status === "PASS") return "bg-[var(--lime)] text-black";
  if (status === "WARN") return "bg-[var(--amber)] text-black";
  if (status === "SKIP") return "bg-[var(--dim)] text-black";
  return "bg-[var(--rose)] text-black";
}

function checkMark(level: string | undefined, ok: boolean): { kind: "ok" | "warn" | "skip" | "fail"; className: string } {
  const lvl = level ?? (ok ? "ok" : "fail");
  if (lvl === "ok") return { kind: "ok", className: "text-[var(--lime)]" };
  if (lvl === "warn") return { kind: "warn", className: "text-[var(--amber)]" };
  if (lvl === "skip") return { kind: "skip", className: "text-[var(--dim)]" };
  return { kind: "fail", className: "text-[var(--rose)]" };
}

// Step v1.0 (zero-emoji): penanda hasil pemeriksaan sebagai ikon garis
// tipis Lucide (menggantikan glif teks lama).
function CheckMarkIcon({ level, ok }: { level: string | undefined; ok: boolean }) {
  const mark = checkMark(level, ok);
  return (
    <span aria-hidden="true" className={`mt-0.5 inline-flex shrink-0 ${mark.className}`}>
      {mark.kind === "ok" ? <Check size={13} strokeWidth={1.5} />
        : mark.kind === "warn" ? <AlertTriangle size={13} strokeWidth={1.5} />
        : mark.kind === "skip" ? <span className="px-0.5 text-xs font-semibold leading-none">–</span>
        : <X size={13} strokeWidth={1.5} />}
    </span>
  );
}

function TestResultCard({ r }: { r: DiagTest }) {
  const [open, setOpen] = useState(false);
  const checks = r.checks ?? [];
  // Kelas tes D9 (Step 0.3): PERINGATAN yang tidak PASS ditandai merah —
  // snapshot tetap terbit; BLOKIR yang gagal menahan snapshot di pipeline.
  const kelasWarn = r.kelas === "peringatan" && r.status !== "PASS";
  return (
    <div className={`rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ${kelasWarn ? "ring-2 ring-[var(--rose)]" : "ring-[var(--border)]"}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(r.status)}`}>{r.status}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug text-[var(--text)]">{r.id} — {r.name}</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">{r.category} · {r.durationMs} ms</p>
          {r.kelas === "peringatan" ? (
            <p className={`mt-1 text-2xs font-semibold ${kelasWarn ? "text-[var(--rose)]" : "text-[var(--dim)]"}`}>
              Kelas PERINGATAN (D9) — selisih dari Fakta Acuan; snapshot tetap terbit dan selisihnya ditandai merah di sini.
            </p>
          ) : null}
          {r.kelas === "blokir" ? (
            <p className="mt-1 text-2xs font-semibold text-[var(--dim)]">
              Kelas BLOKIR (D9) — bila gagal, sync.py keluar dengan exit code ≠ 0 dan snapshot lama tetap dipakai.
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-3 space-y-1.5 text-xs leading-relaxed">
        <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Diharapkan: </span>{r.expected}</p>
        <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Aktual: </span>{r.actual}</p>
      </div>
      {checks.length > 0 ? (
        <div className="mt-2">
          <button
            type="button"
            aria-label={`Lihat rincian pemeriksaan tes ${r.id}`}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="text-xs font-semibold text-[var(--accent)]"
          >
            {open ? "Sembunyikan rincian" : `Rincian pemeriksaan (${checks.length})`}
          </button>
          {open ? (
            <ul className="mt-2 space-y-1.5 border-t border-[var(--border)] pt-2">
              {checks.map((c, i) => {
                return (
                  <li key={`${r.id}-check-${i}`} className="flex items-start gap-2 text-xs leading-relaxed">
                    <CheckMarkIcon level={c.level} ok={c.ok} />
                    <span className="text-[var(--text)]"><span className="font-medium">{c.label}:</span> diharapkan {c.expected} · aktual {c.actual}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type DiagRun = DiagData["runs"][number];

function runStatusChip(r: DiagRun) {
  if (r.status === "berjalan") return <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">BERJALAN</span>;
  if (r.status === "selesai") return <span className="rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-xs font-semibold text-black">SELESAI</span>;
  return <span className="rounded-full bg-[var(--rose)] px-2.5 py-0.5 text-xs font-semibold text-black">GAGAL</span>;
}

function triggerLabel(raw: string | null | undefined): string {
  // Kata awam yang sama dengan status header (syncTriggerLabel, sumber
  // tunggal atribusi) — daftar run & log sinkron Diagnostik menyebut
  // asal run persis seperti header.
  if (raw == null) return "—";
  return syncTriggerLabel(raw);
}

function fmtDurationMs(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} detik`;
  return `${Math.floor(s / 60)} mnt ${s % 60} dtk`;
}

// Step v1.0: akordeon kategori Diagnostik — TERLIPAT secara default
// (DIAG_ACCORDIONS.openByDefault false; dibuktikan AG25). Semua kartu
// diagnostik lama tetap dapat dijangkau di dalam akordeon ini.
function DiagAccordion({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const acc = DIAG_ACCORDIONS.find((a) => a.id === id);
  const [open, setOpen] = useState<boolean>(acc?.openByDefault ?? false);
  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Buka"} kategori diagnostik ${title}`}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="font-display text-base font-semibold uppercase tracking-wide text-[var(--text)]">{title}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? <div className="border-t border-[var(--border)] px-4 pb-4">{children}</div> : null}
    </div>
  );
}

// ---------- Graph Engineering (salinan Graph, 2026-12-02) ----------
// Panel Graph di Diagnostik: menggambar graph RESMI pipeline salinan ini
// dari GRAPH_DATA (konversi persis graph/graph.yaml di garmin_base_graph).
// Space hanya MENAMPILKAN graph; graph berubah hanya lewat keputusan user.
const GRAPH_STAGES: { title: string; note: string; nodeIds: string[] }[] = [
  { title: "Pemicu & Orkestrasi", note: "Cron belum aktif untuk salinan ini — run dimulai manual dari Space. Router bukan mata rantai data.", nodeIds: ["cron-trigger", "sync-orchestrator"] },
  { title: "Tarik & Simpan", note: "Data mentah Garmin masuk raw store, lalu dinormalisasi ke history.db — satu-satunya sumber kebenaran (A1).", nodeIds: ["garmin-fetch", "raw-store", "history-writer"] },
  { title: "Hitung — Fan-Out dari history.db", note: "Tujuh executor independen; semuanya hanya membaca history.db dan tidak saling membaca. Fan-out ini logis/dokumenter: runtime Python tetap serial.", nodeIds: ["calc-completeness", "calc-baselines", "calc-strain-recovery", "calc-ambient-strain", "calc-sports-summary", "calc-health-life", "followup-decider"] },
  { title: "Rakit — Fan-In", note: "Snapshot kandidat hanya dirakit bila semua blok hitung selesai; blok yang gagal tidak dirapikan masuk.", nodeIds: ["snapshot-synthesizer"] },
  { title: "Gerbang Terbit", note: "Dua anchor deterministik menilai kandidat; gate memutuskan TERBIT atau karantina ke blocked/ — snapshot baik terakhir tidak pernah tertimpa kandidat gagal.", nodeIds: ["tool-schema-contract", "tool-pipeline-tests", "deploy-gate"] },
  { title: "Space & Tanya AI", note: "Space hanya membaca snapshot TERBIT. Pertanyaan AI dirutekan deterministik 3 lapis sebelum model dipanggil; query Lapis 3 selalu lewat router, bukan model.", nodeIds: ["space-server", "ai-router-3layer", "tool-query-history", "ai-chat", "tool-ai-guardrails"] },
  { title: "Pengawasan Antar-Run", note: "Human Gate memegang keputusan yang mengikat; Outer Loop mengawasi graph itu sendiri di luar run.", nodeIds: ["human-gate", "outer-loop-supervisor"] },
];
const GRAPH_ROLE_CLASS: Record<string, string> = {
  ROUTER: "bg-[var(--sky)] text-black",
  EXECUTOR: "bg-[var(--accent)] text-[#0f172a]",
  ANCHOR: "bg-[var(--amber)] text-black",
  VERIFIER: "bg-[var(--rose)] text-black",
  SYNTHESIZER: "bg-[var(--cyan)] text-black",
  HUMAN_GATE: "bg-[var(--lime)] text-black",
  SUPERVISOR: "bg-[var(--dim)] text-black",
  OUTER_LOOP: "bg-[var(--dim)] text-black",
};
const GRAPH_NODE_BY_ID = new Map(GRAPH_DATA.nodes.map((n) => [n.id, n]));

function GraphPanel() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? GRAPH_NODE_BY_ID.get(selectedId) ?? null : null;
  const edgeGroups = new Map<string, typeof GRAPH_DATA.edges>();
  for (const e of GRAPH_DATA.edges) {
    const arr = edgeGroups.get(e.jenis) ?? [];
    arr.push(e);
    edgeGroups.set(e.jenis, arr);
  }
  const edgeLabel = (e: (typeof GRAPH_DATA.edges)[number]) => `${Array.isArray(e.dari) ? e.dari.join(" + ") : e.dari} → ${e.ke}`;
  return (
    <div aria-label="Graph Engineering pipeline salinan ini">
      <div className="flex flex-wrap items-center gap-2" role="status" aria-label="Ringkasan graph pipeline">
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">Graph v{GRAPH_DATA.versi} · {GRAPH_DATA.tanggal}</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.nodes.length} node</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.edges.length} edge</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.anchors.length} anchor beku</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.tanpaEdge.length} keputusan tanpa-edge</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{MULTIAGEN_DATA.agen.length} agen multi-agen</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{RESEARCH_DATA.papers.length} paper terverifikasi</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{ROADMAP_DATA.fitur.length} fitur roadmap</span>
        <span className="rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-semibold text-black">Cron salinan: belum aktif — sinkron manual</span>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.tujuan}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.mode}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.riwayatVersi}</p>
      <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]" role="status">
        Sistem multi-agen SELESAI dibangun tim agen di garmin_base_graph (2026-12-02): {MULTIAGEN_DATA.agen.length} agen terdaftar di {MULTIAGEN_DATA.registriAgen} dengan dokumen per agen di folder agents/, sistem lengkapnya di {MULTIAGEN_DATA.dokumenSistem}, dan graph naik ke v{GRAPH_DATA.versi} — node, edge, dan 10 anchor tidak berubah dari v1.0. {MULTIAGEN_DATA.batasJujur}
      </p>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Alur Run Sinkron</h3>
      <ol className="mt-2 space-y-3">
        {GRAPH_STAGES.map((stage, si) => (
          <li key={stage.title} className="rounded-lg bg-[var(--surface2)] px-3 py-3 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]"><span className="text-[var(--accent)]">{si + 1}.</span> {stage.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{stage.note}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stage.nodeIds.map((id) => {
                const n = GRAPH_NODE_BY_ID.get(id);
                if (!n) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Lihat detail node graph ${id}`}
                    aria-pressed={selectedId === id}
                    onClick={() => setSelectedId(selectedId === id ? null : id)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 py-1 text-2xs font-semibold ring-1 ${selectedId === id ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"}`}
                  >
                    <span className={`rounded-full px-1.5 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[n.peran] ?? "bg-[var(--dim)] text-black"}`}>{n.peran}</span>
                    {id}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      {selected ? (
        <div className="mt-3 rounded-lg bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--accent)]" aria-label={`Detail node graph ${selected.id}`}>
          <p className="text-sm font-semibold text-[var(--text)]">{selected.id} <span className={`ml-1 rounded-full px-2 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[selected.peran] ?? "bg-[var(--dim)] text-black"}`}>{selected.peran}{selected.peran_tambahan ? ` + ${selected.peran_tambahan.join(" + ")}` : ""}</span></p>
          <p className="mt-1 text-xs text-[var(--dim)]">{selected.jenis}</p>
          <dl className="mt-2 space-y-1.5 text-xs leading-relaxed">
            <div><dt className="font-semibold text-[var(--dim)]">Tugas</dt><dd className="text-[var(--text)]">{selected.tugas}</dd></div>
            {selected.input ? <div><dt className="font-semibold text-[var(--dim)]">Input</dt><dd className="text-[var(--text)]">{selected.input}</dd></div> : null}
            {selected.output ? <div><dt className="font-semibold text-[var(--dim)]">Output</dt><dd className="text-[var(--text)]">{selected.output}</dd></div> : null}
            {selected.wilayah_kerja ? <div><dt className="font-semibold text-[var(--dim)]">Wilayah kerja</dt><dd className="text-[var(--text)]">{selected.wilayah_kerja}</dd></div> : null}
            {selected.catatan ? <div><dt className="font-semibold text-[var(--dim)]">Catatan</dt><dd className="text-[var(--text)]">{selected.catatan}</dd></div> : null}
          </dl>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--dim)]">Ketuk chip node untuk melihat tugas, input, output, dan wilayah kerjanya.</p>
      )}

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Direktori Node Graph per Peran</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Setiap node graph adalah aktor sistem dengan peran, jenis, dan tugas yang tetap — diambil persis dari graph.yaml. Pemilik agennya ada di bagian Sistem Multi-Agen di bawah. Ketuk nama node untuk detail penuhnya di alur run di atas.</p>
      <div className="mt-2 space-y-3">
        {[...new Set(GRAPH_DATA.nodes.map((n) => n.peran))].map((peran) => (
          <div key={peran}>
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <span className={`rounded-full px-2 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[peran] ?? "bg-[var(--dim)] text-black"}`}>{peran}</span>
              <span className="text-[var(--dim)]">{GRAPH_DATA.nodes.filter((n) => n.peran === peran).length} agen</span>
            </p>
            <ul className="mt-1.5 divide-y divide-[var(--border)]">
              {GRAPH_DATA.nodes.filter((n) => n.peran === peran).map((n) => (
                <li key={n.id} className="py-2">
                  <button
                    type="button"
                    aria-label={`Lihat detail agen graph ${n.id}`}
                    onClick={() => setSelectedId(selectedId === n.id ? null : n.id)}
                    className="min-h-[36px] text-left text-xs font-semibold text-[var(--accent)]"
                  >
                    {n.id}
                  </button>
                  <span className="text-xs text-[var(--dim)]"> — {n.jenis}</span>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{n.tugas}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Sistem Multi-Agen — {MULTIAGEN_DATA.agen.length} Agen (Graph v{MULTIAGEN_DATA.versiLayer})</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{MULTIAGEN_DATA.cakupanNode} Daftar ini diambil dari {MULTIAGEN_DATA.registriAgen} dan {MULTIAGEN_DATA.dokumenSistem} di garmin_base_graph — setiap agen punya dokumen lengkap: peran graph, mandat, wilayah & isolasi, rules keras, protokol komunikasi, dan batas wewenang. Ketuk chip node untuk melihat detail node itu di alur run.</p>
      <ul className="mt-2 space-y-3">
        {MULTIAGEN_DATA.agen.map((a) => (
          <li key={a.id} className="rounded-lg bg-[var(--surface2)] px-3 py-3 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]">{a.nama} <span className="ml-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-micro font-semibold text-[#0f172a]">{a.peranGraph}</span></p>
            <p className="mt-1 text-xs text-[var(--dim)]">{a.jenis}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]"><span className="font-semibold">Wilayah kerja:</span> <span className="text-[var(--text)]">{a.wilayahKerja}</span></p>
            {a.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{a.catatan}</p> : null}
            {a.nodeGraph.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {a.nodeGraph.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Lihat detail node graph ${id} milik agen ${a.nama}`}
                    aria-pressed={selectedId === id}
                    onClick={() => setSelectedId(selectedId === id ? null : id)}
                    className={`inline-flex min-h-[36px] items-center rounded-full px-2.5 py-1 text-2xs font-semibold ring-1 ${selectedId === id ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"}`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-2xs font-semibold text-[var(--dim)]">Tanpa node produksi — sengaja, di luar pipeline</p>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Protokol Komunikasi Antar Agen</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Amplop pesan: <span className="font-semibold text-[var(--text)]">{MULTIAGEN_DATA.comms.amplop}</span>. Maks {MULTIAGEN_DATA.comms.maksHop} hop; matriks routing 9x9 dan aturan lengkapnya di {MULTIAGEN_DATA.dokumenSistem}.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {MULTIAGEN_DATA.comms.jenisPesan.map((j) => (
          <span key={j} className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{j}</span>
        ))}
      </div>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {MULTIAGEN_DATA.comms.aturan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Tiga Pipeline sebagai Graph</h3>
      <ol className="mt-2 space-y-2">
        {MULTIAGEN_DATA.pipelines.map((p, i) => (
          <li key={p.nama} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]"><span className="text-[var(--accent)]">{i + 1}.</span> {p.nama}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{p.alur}</p>
          </li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Riset Paper — {RESEARCH_DATA.papers.length} Terverifikasi</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{RESEARCH_DATA.ringkasan}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="status" aria-label="Ringkasan kelayakan paper">
        <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.bisaSekarang} BISA SEKARANG</span>
        <span className="rounded-full bg-[var(--sky)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.butuhDataBaru} BUTUH DATA BARU</span>
        <span className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.tidakBisaJujur} TIDAK BISA JUJUR</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{RESEARCH_DATA.tidakTerverifikasi} sitasi tidak terverifikasi — dilarang jadi dasar fitur</span>
      </div>
      <div className="mt-3 space-y-3">
        {[...new Set(RESEARCH_DATA.papers.map((p) => p.topik))].map((topik) => (
          <div key={topik}>
            <p className="text-xs font-semibold text-[var(--accent)]">Topik {topik}</p>
            <ul className="mt-1 divide-y divide-[var(--border)]">
              {RESEARCH_DATA.papers.filter((p) => p.topik === topik).map((p) => (
                <li key={p.id} className="py-2">
                  <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-micro font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{p.id}</span><span className="font-semibold">{p.judul}</span> <span className="text-[var(--dim)]">— {p.penulisTahun}</span></p>
                  <p className="mt-0.5 text-xs leading-relaxed"><span className={`font-semibold ${p.kelayakan.startsWith("BISA") ? "text-[var(--lime)]" : p.kelayakan.startsWith("BUTUH") ? "text-[var(--sky)]" : "text-[var(--rose)]"}`}>{p.kelayakan}</span></p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">Dokumen lengkap: {RESEARCH_DATA.dokumen} — termasuk daftar {RESEARCH_DATA.tidakTerverifikasi} sitasi yang tidak terverifikasi di sumber primer dan tidak boleh dipakai sebagai dasar fitur, angka, atau klaim apa pun.</p>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Roadmap Fitur — {ROADMAP_DATA.fitur.length} Fitur dari Riset</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Semua cara hitung deterministik oleh kode, angka dari field nyata; setiap fitur menyebut paper dasarnya, agen pemilik, dan verifiernya. Belum ada fitur roadmap yang dibangun — ini rencana berdasar paper, bukan implementasi. Dokumen lengkap: {ROADMAP_DATA.dokumen}.</p>
      <div className="mt-3 space-y-4">
        {(["SIAP DIBANGUN", "PERLU KEPUTUSAN USER", "PERLU DATA TAMBAHAN", "DITOLAK-JUJUR"] as const).map((status) => (
          <div key={status}>
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold text-black ${status === "SIAP DIBANGUN" ? "bg-[var(--lime)]" : status === "PERLU KEPUTUSAN USER" ? "bg-[var(--amber)]" : status === "PERLU DATA TAMBAHAN" ? "bg-[var(--sky)]" : "bg-[var(--rose)]"}`}>{status}</span>
              <span className="text-[var(--dim)]">{ROADMAP_DATA.fitur.filter((f) => f.status === status).length} fitur</span>
            </p>
            <ul className="mt-1.5 divide-y divide-[var(--border)]">
              {ROADMAP_DATA.fitur.filter((f) => f.status === status).map((f) => (
                <li key={f.id} className="py-2.5">
                  <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-micro font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{f.id}</span><span className="font-semibold">{f.nama}</span>{f.effort ? <span className="text-[var(--dim)]"> · effort {f.effort}</span> : null}<span className="text-[var(--dim)]"> · dasar: {f.paper}</span></p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{f.ringkasan}</p>
                  {f.pemilik ? <p className="mt-1 text-xs text-[var(--dim)]"><span className="font-semibold">Pemilik:</span> {f.pemilik}{f.verifier ? <> · <span className="font-semibold">Verifier:</span> {f.verifier}</> : null}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs font-semibold text-[var(--text)]">Urutan eksekusi yang disarankan (bila disetujui)</p>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        {ROADMAP_DATA.urutanEksekusi.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Perlu Keputusan User</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Keputusan berikut hanya bisa diambil Human Gate (user) — agen tidak boleh memutuskannya sendiri. Sampaikan pilihanmu lewat chat; tidak ada tombol persetujuan di panel ini.</p>
      <ol className="mt-2 list-decimal space-y-2 pl-5">
        {ROADMAP_DATA.perluKeputusan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--text)]">{t}</li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Anchor Beku — Tidak Boleh Diubah Agen</h3>
      <ul className="mt-2 divide-y divide-[var(--border)]">
        {GRAPH_DATA.anchors.map((a) => (
          <li key={a.id} className="py-2.5">
            <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--amber)] px-1.5 py-0.5 text-xs font-semibold text-black">{a.id}</span><span className="font-semibold">{a.nama}</span></p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{a.isi}</p>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Edge — {GRAPH_DATA.edges.length} Aliran Terverifikasi</h3>
      <div className="mt-2 space-y-3">
        {[...edgeGroups.entries()].map(([jenis, edges]) => (
          <div key={jenis}>
            <p className="text-xs font-semibold text-[var(--accent)]">{jenis} · {edges.length}</p>
            <ul className="mt-1 space-y-1">
              {edges.map((e, i) => (
                <li key={`${jenis}-${i}`} className="text-xs leading-relaxed text-[var(--text)]">
                  <span className="font-semibold">{edgeLabel(e)}</span>
                  <span className="text-[var(--dim)]"> — {e.mengangkut}{e.maks_putaran != null ? ` (maks ${e.maks_putaran} putaran)` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Keputusan Tanpa-Edge</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {GRAPH_DATA.tanpaEdge.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Temuan Kesesuaian Graph</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {GRAPH_DATA.temuan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Asal Salinan</h3>
      <dl className="mt-2 space-y-1.5 text-xs leading-relaxed">
        <div><dt className="font-semibold text-[var(--dim)]">Space asal</dt><dd className="text-[var(--text)]">{GRAPH_DATA.sumberSalinan.space_asal}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Pipeline asal</dt><dd className="text-[var(--text)]">{GRAPH_DATA.sumberSalinan.pipeline_asal}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Cadangan</dt><dd className="break-all text-[var(--text)]">{GRAPH_DATA.sumberSalinan.cadangan}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Bundel ZIP</dt><dd className="break-all text-[var(--text)]">{GRAPH_DATA.sumberSalinan.bundel_zip}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Sumber kebenaran graph</dt><dd className="text-[var(--text)]">garmin_base_graph/graph/graph.yaml (v1.1) — laporan: garmin_base_graph/docs/LAPORAN_GRAPH_ENGINEERING.md & LAPORAN_MULTIAGEN_DAN_RISET.md; sistem multi-agen: garmin_base_graph/docs/SISTEM_MULTIAGEN.md + agents.json; riset: garmin_base_graph/docs/research/PAPER_RESEARCH_2026.md; roadmap: garmin_base_graph/docs/FEATURE_ROADMAP.md</dd></div>
      </dl>
    </div>
  );
}

function DiagnosticsPanel() {
  const queryClient = useQueryClient();
  const diag = useQuery({ queryKey: ["diagnostics"], queryFn: () => api.getDiagnostics({}) });
  // U-B4/U-B5 (D124-G): status sinkron langsung pipeline — query key
  // yang sama dengan header ("syncStatus"), view-model yang sama
  // (syncHeaderStatusView): satu sumber status, tanpa cabang.
  const syncLiveDiag = useQuery({ queryKey: ["syncStatus"], queryFn: () => api.getSyncStatus({}) });
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [resyncDays, setResyncDays] = useState("3");
  const [keyDate, setKeyDate] = useState("");
  // Pengaturan kesegaran & durasi (Step 0.4): string kosong = pakai nilai
  // tersimpan dari server sampai user mengetik.
  const [greenH, setGreenH] = useState("");
  const [yellowH, setYellowH] = useState("");
  const [durWarn, setDurWarn] = useState("");
  const [confirmAccept, setConfirmAccept] = useState(false);
  // Step 0.5 v2.3: konfirmasi dua langkah untuk pembatalan jawaban
  // konfirmasi kelengkapan (per tanggal) dan rollback kalibrasi.
  const [undoConfirmDate, setUndoConfirmDate] = useState<string | null>(null);
  const [rollbackConfirm, setRollbackConfirm] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  // Selama ada run yang berjalan, muat ulang Diagnostik tiap 15 detik agar
  // status run (berjalan → selesai/gagal) terlihat tanpa muat ulang manual.
  const anyRunActive = (diag.data?.runs ?? []).some((r) => r.status === "berjalan");
  useEffect(() => {
    if (!anyRunActive) return;
    const iv = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    }, 15000);
    return () => clearInterval(iv);
  }, [anyRunActive, queryClient]);

  const stopPoll = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  };

  const runAll = useMutation({
    mutationFn: async () => await api.runSpaceTests({ includeRunnerSelfTest: false }),
    onSuccess: () => {
      setNotice("Tes Space selesai dijalankan. Hasil tes pipeline di bawah adalah dari run terakhirnya.");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Tes Space gagal dijalankan: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const selfTest = useMutation({
    mutationFn: async () => await api.runSpaceTests({ includeRunnerSelfTest: true }),
    onSuccess: () => {
      setNotice("Uji runner selesai: tes X01 memang SENGAJA gagal — bila X01 tampil FAIL, runner terbukti bisa menampilkan FAIL.");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Uji runner gagal dijalankan: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const rerunPipeline = useMutation({
    mutationFn: async () => await api.rerunPipelineTests({}),
    onSuccess: (data) => {
      setNotice(data.message);
      if (!data.started) return;
      const before = queryClient.getQueryData<DiagData>(["diagnostics"])?.pipelineTests?.ranAt ?? null;
      stopPoll();
      let ticks = 0;
      pollRef.current = setInterval(() => {
        ticks += 1;
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        const cur = queryClient.getQueryData<DiagData>(["diagnostics"])?.pipelineTests?.ranAt ?? null;
        if ((cur && cur !== before) || ticks >= 40) stopPoll();
      }, 15000);
    },
    onError: (e) => setNotice(`Tes pipeline gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  const resync = useMutation({
    mutationFn: async (days: number) => await api.resyncRecentDays({ days }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Sinkron ulang gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const saveKeyDate = useMutation({
    mutationFn: async (date: string) => await api.setKeyExpiryDate({ date }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Tanggal kedaluwarsa key gagal disimpan: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const saveSettings = useMutation({
    mutationFn: async (s: { greenHours: number; yellowHours: number; durationWarnMinutes: number }) => await api.saveFreshnessSettings(s),
    onSuccess: () => {
      // Step 0.6a: saveFreshnessSettings kini mencatat PERMINTAAN perubahan
      // kesegaran yang menunggu (pola agen) — ambang aktif tidak berubah
      // sampai agen menerapkannya lewat config terpusat pada refresh
      // berikutnya dan snapshot baru terbit.
      setNotice("Permintaan perubahan kesegaran dicatat (status: menunggu). Agen akan menerapkannya lewat config terpusat pada refresh berikutnya; ambang yang aktif tetap yang sekarang sampai snapshot baru terbit.");
      setGreenH("");
      setYellowH("");
      setDurWarn("");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => setNotice(`Permintaan gagal dicatat: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const acceptDrop = useMutation({
    mutationFn: async () => await api.acceptRecordDrop({}),
    onSuccess: (data) => {
      setNotice(data.message);
      setConfirmAccept(false);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Penerimaan penurunan gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  // Step 0.5 v2.3: aksi kelengkapan berbasis run agen (jawaban konfirmasi,
  // pembatalannya, dan keputusan kalibrasi) — semua mengubah data lewat
  // completeness.py di pipeline; Diagnostik menyegarkan diri lewat polling
  // run yang sudah ada.
  const answerConfirmation = useMutation({
    mutationFn: async (v: { date: string; penanda: string; jawaban: "benar tidur pendek" | "jam dilepas tengah malam" | "jam dicas" | "acara malam" | "sakit di rumah" }) => await api.answerConfirmation(v),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Jawaban konfirmasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const undoConfirmation = useMutation({
    mutationFn: async (date: string) => await api.undoConfirmation({ date }),
    onSuccess: (data) => {
      setNotice(data.message);
      setUndoConfirmDate(null);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Pembatalan konfirmasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const applyCalibration = useMutation({
    mutationFn: async (id: number) => await api.applyCalibration({ id }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Persetujuan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const rejectCalibration = useMutation({
    mutationFn: async (id: number) => await api.rejectCalibration({ id }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Penolakan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const rollbackCalibration = useMutation({
    mutationFn: async () => await api.rollbackCalibration({}),
    onSuccess: (data) => {
      setNotice(data.message);
      setRollbackConfirm(false);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Pembatalan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  const pipeline = diag.data?.pipelineTests ?? null;
  const spaceRun = diag.data?.spaceRun ?? null;
  const clientErrors = diag.data?.clientErrors ?? [];
  const runs = diag.data?.runs ?? [];
  const keyInfo = diag.data?.keyInfo ?? { expiryDate: null, daysRemaining: null };
  const syncGate = diag.data?.syncGate ?? null;
  // U-B4/U-B5: view-model status langsung untuk banner gerbang &
  // "Salin hasil" — dihitung dari sumber yang sama dengan header.
  // Turunan berjalan tunggal yang sama dengan header (syncRunBerjalanView).
  const berjalanDiag = syncRunBerjalanView(runs);
  const liveViewDiag = syncHeaderStatusView({
    live: syncLiveDiag.data ?? null,
    storedGate: syncGate,
    runBerjalan: berjalanDiag.runBerjalan,
    runStartedAt: berjalanDiag.runStartedAt,
    runTrigger: berjalanDiag.runTrigger,
    nowMs: Date.now(),
  });
  const liveGateAktif = liveViewDiag.keadaan === "berjalan" || liveViewDiag.keadaan === "selesai";
  const syncLog = diag.data?.syncLog ?? [];
  // Step 0.4b: catatan percobaan simpan snapshot lewat jalur referensi.
  const saveRecords = diag.data?.saveRecords ?? [];
  // Step 0.5: ringkasan kelengkapan harian dari snapshot terakhir (pipeline).
  const completenessSummary: CompletenessSummary | null = diag.data?.completenessSummary ?? null;
  // Step 0.4: pengaturan ambang, flag retry-gagal, dan gerbang terakhir.
  const settings = diag.data?.settings ?? { greenHours: 6, yellowHours: 24, durationWarnMinutes: 8 };
  // Step 0.6a: blok config terpusat tersimpan & status permintaan
  // pengaturan terakhir (pola agen) — untuk kartu kesegaran & Salin hasil.
  const storedConfig = diag.data?.config ?? null;
  const settingsRequest = diag.data?.settingsRequest ?? null;
  // Step 0.9 (D36): permintaan Jurnal yang menunggu dieksekusi agen —
  // daftarnya tampil di sini (dan di tab Jurnal).
  const lifeEventRequests = diag.data?.lifeEventRequests ?? [];
  const pendingJurnal = lifeEventRequests.filter((r) => r.status === "menunggu");
  // Step 0.10: permintaan rekam medis yang menunggu dieksekusi agen —
  // daftarnya tampil di sini (dan di panel Catatan Medis tab Jurnal).
  const healthRecordRequests = diag.data?.healthRecordRequests ?? [];
  const pendingMedis = healthRecordRequests.filter((r) => r.status === "menunggu");
  const failedAfterRetry = diag.data?.failedAfterRetry ?? null;
  const lastGate = diag.data?.lastGate ?? null;
  // Step 0.5b: asOf snapshot terakhir yang tersimpan (D19) — tampil di
  // "Salin hasil".
  const snapshotAsOf = diag.data?.snapshotAsOf ?? null;
  // Gelombang 5: keadaan bahan chat AI (baca-saja) — ukuran konteks
  // padat, pola penghubung, kecocokan asOf konteks vs snapshot, dan
  // nilai tengah waktu jawab dari catatan waktu tersimpan.
  const konteksChatDiag = diag.data?.konteksChat ?? null;
  const penghubungRingkasan = diag.data?.penghubungRingkasan ?? null;
  // Gelombang agen ke-10 (D92-G): baris keadaan analisis pasca-olahraga
  // baca-saja dari blok tersimpan (teks awam via analisisKeadaanView).
  const analisisKeadaanVM = analisisKeadaanView(diag.data?.analisisKeadaan ?? null);
  const chatContextAsOf = diag.data?.chatContextAsOf ?? null;
  const konteksAsOfCocok = diag.data?.konteksAsOfCocok ?? null;
  const waktuJawab = diag.data?.waktuJawab ?? null;
  // Step 0.6b (D27): versi skema kontrak snapshot tersimpan — baris
  // "Skema snapshot: v{n}" di "Salin hasil" bila tersedia.
  const snapshotSchemaVersion = diag.data?.schemaVersion ?? null;
  // Tahun acuan label tanggal (Step 0.5c): tahun asOf snapshot tersimpan.
  setSnapshotRefYear(snapshotAsOf);
  // Step 0.5b (D22): label status gerbang TIGA nilai + baris blokir
  // persisten — dipakai banner Diagnostik (selalu baris pertama) dan
  // "Salin hasil" (baris status gerbang selalu mendahului ringkasan tes,
  // jadi ringkasan tidak pernah terbaca "0 FAIL" tanpa konteks blokir).
  const gateStatusLabel = lastGate == null
    ? null
    : lastGate.status === "blokir" || lastGate.blocked != null
      ? "BLOKIR"
      : lastGate.status === "lulus_dengan_peringatan" || lastGate.status === "peringatan"
        ? "LULUS DENGAN PERINGATAN"
        : "LULUS";
  const blockedLine = lastGate?.blocked
    ? `Sinkron DIBLOKIR sejak ${fmtDateTimeId(lastGate.blocked.since)} · ${lastGate.blocked.testId} · ${lastGate.blocked.reason}${lastGate.blocked.consecutive > 1 ? ` · ${lastGate.blocked.consecutive}× berturut-turut` : ""}`
    : null;
  // Hotfix insiden S01: hasil tes pipeline dari run sinkron terakhir yang
  // diblokir gerbang (tersimpan lewat saveBlockedRunTests dari
  // sync_status.json); null selama belum ada run diblokir tercatat.
  const blockedRunTests = diag.data?.blockedRunTests ?? null;
  // Kartu jalan keluar G01: gerbang terakhir diblokir G01, ada daftar record
  // hilang, dan penurunan belum diterima.
  const g01Missing = lastGate && !lastGate.acceptedDrop
    && (lastGate.blokirGagal ?? []).some((b) => b.includes("G01"))
    && lastGate.missingRecords
    && (lastGate.missingRecords.dates.length > 0 || lastGate.missingRecords.activityIds.length > 0)
    ? lastGate.missingRecords
    : null;
  const durWarnMs = settings.durationWarnMinutes * 60000;
  const runDurationMs = (r: DiagRun): number | null => {
    if (!r.finishedAt) return null;
    const d = Date.parse(r.finishedAt) - Date.parse(r.startedAt);
    return Number.isFinite(d) && d >= 0 ? d : null;
  };
  const keyWarn = keyInfo.daysRemaining != null && keyInfo.daysRemaining <= 14;
  // Banner BLOKIR hanya bila sinkron TERAKHIR yang diblokir (daftar log
  // terurut terbaru dulu) — sinkron sukses sesudahnya menutup banner.
  const latestBlocked = syncLog[0] && syncLog[0].status === "gagal" && syncLog[0].gate === "blokir" ? syncLog[0] : null;
  const clientErrors24h = clientErrors.filter((e) => {
    const ts = Date.parse(e.at);
    return Number.isFinite(ts) && Date.now() - ts <= 24 * 3600 * 1000;
  });
  // X01 (uji runner) ditampilkan terpisah dan TIDAK masuk hitungan ringkasan.
  const x01 = (spaceRun?.results ?? []).find((r) => r.id === "X01") ?? null;
  const allResults: DiagTest[] = [...(pipeline?.results ?? []), ...(spaceRun?.results ?? [])].filter((r) => r.id !== "X01");
  const counts = {
    pass: allResults.filter((r) => r.status === "PASS").length,
    warn: allResults.filter((r) => r.status === "WARN").length,
    fail: allResults.filter((r) => r.status === "FAIL").length,
    skip: allResults.filter((r) => r.status === "SKIP").length,
  };
  const lastRunAt = [pipeline?.ranAt, spaceRun?.ranAt].filter((x): x is string => !!x).sort().pop() ?? null;

  const buildReport = (): string => {
    const lines: string[] = [];
    lines.push("HASIL TES DIAGNOSTIK — Gayuh Garmin Health Base");
    lines.push(`Disalin: ${fmtDateTimeId(new Date().toISOString())}`);
    // Step 0.5b: status gerbang tiga nilai + blokir + asOf selalu di atas
    // ringkasan tes — ringkasan tidak pernah berdiri sendiri tanpa status
    // blokirnya.
    lines.push(`Status gerbang terakhir: ${lastGate ? `${gateStatusLabel} (sync ${lastGate.syncId ? `#${lastGate.syncId}` : "—"}, ${fmtDateTimeId(lastGate.at)})` : "belum ada"}`);
    if (blockedLine) lines.push(blockedLine);
    lines.push(`asOf snapshot terakhir: ${snapshotAsOf ? fmtDateTimeId(snapshotAsOf) : "belum tercatat (snapshot sebelum Step 0.5b)"}`);
    if (snapshotSchemaVersion != null) lines.push(`Skema snapshot: v${snapshotSchemaVersion}`);
    lines.push(`Ringkasan: ${counts.pass} PASS · ${counts.warn} WARN · ${counts.fail} FAIL · ${counts.skip} SKIP`);
    lines.push(`Uji runner: ${x01 ? `X01 ${x01.status} (sengaja gagal — tidak dihitung dalam ringkasan)` : "belum dijalankan"}`);
    lines.push(`Error klien 24 jam terakhir: ${clientErrors24h.length} (tersimpan ${clientErrors.length} error terakhir, maks 50)`);
    lines.push(completenessSummary
      ? `Kelengkapan data (aturan ${completenessSummary.ruleVersion}): MALAM LENGKAP ${completenessSummary.countsMalam.LENGKAP} · PARSIAL ${completenessSummary.countsMalam.PARSIAL} · KOSONG ${completenessSummary.countsMalam.KOSONG} · BERJALAN ${completenessSummary.countsMalam.BERJALAN} — SIANG PENUH ${completenessSummary.countsSiang.PENUH} · STANDAR ${completenessSummary.countsSiang.STANDAR} · PARSIAL ${completenessSummary.countsSiang.PARSIAL} · KOSONG ${completenessSummary.countsSiang.KOSONG} · BERJALAN ${completenessSummary.countsSiang.BERJALAN} (total ${completenessSummary.totalDays} hari) · perlu konfirmasi ${completenessSummary.confirmationQueue.length} hari`
      : "Kelengkapan data: belum ada — menunggu snapshot dengan data kelengkapan v2.3");
    lines.push("");
    lines.push("== SINKRON & KEAMANAN KEY (Step 0.3) ==");
    lines.push(syncGateStatusView(syncGate).diagText);
    if (syncLiveDiag.data?.tersedia) lines.push(`Status sinkron langsung (sync_status.json): ${liveViewDiag.diagText}`);
    for (const p of syncGate?.peringatan ?? []) lines.push(`  PERINGATAN (snapshot tetap terbit): ${p}`);
    for (const b of syncGate?.blokirGagal ?? []) lines.push(`  BLOKIR: ${b}`);
    lines.push(`Key Garmin: kedaluwarsa ${keyInfo.expiryDate ?? "belum diatur"} · sisa ${keyInfo.daysRemaining != null ? `${keyInfo.daysRemaining} hari` : "tidak diketahui"}${keyWarn ? " · PERINGATAN: ≤ 14 hari" : ""} (key tersimpan di penyimpanan kredensial Muse, tidak pernah tampil di UI)`);
    lines.push("");
    lines.push("== KESEGARAN & STATUS SINKRON (Step 0.4) ==");
    lines.push(`Pengaturan: badge hijau ≤ ${settings.greenHours} jam · kuning ≤ ${settings.yellowHours} jam · merah di atasnya · WARN durasi > ${settings.durationWarnMinutes} menit`);
    lines.push(storedConfig
      ? `Config terpusat (Step 0.6a): versi ${storedConfig.version} · sumber ${storedConfig.source} · diperbarui ${fmtDateTimeId(storedConfig.updatedAt)} — ambang di atas dibaca dari config.kesegaran`
      : "Config terpusat (Step 0.6a): belum tersimpan — snapshot terakhir belum membawa blok config; ambang dari cermin settings Space");
    lines.push(`Permintaan pengaturan terakhir: ${settingsRequest ? `${settingsRequest.kind === "reset" ? "reset default" : "perubahan"} · status ${settingsRequest.status} · dibuat ${fmtDateTimeId(settingsRequest.createdAt)}${settingsRequest.message ? ` · ${settingsRequest.message}` : ""}` : "tidak ada"}`);
    lines.push(`Permintaan Jurnal (Step 0.9): ${lifeEventRequests.length ? `${pendingJurnal.length} menunggu dari ${lifeEventRequests.length} tercatat` : "tidak ada"}`);
    lines.push(`Permintaan Rekam Medis (Step 0.10): ${healthRecordRequests.length ? `${pendingMedis.length} menunggu dari ${healthRecordRequests.length} tercatat` : "tidak ada"}`);
    for (const r of pendingJurnal) {
      lines.push(`  - [MENUNGGU] ${r.kind === "hapus" ? `hapus event #${r.eventId ?? "—"}` : `${r.label ?? r.tipe ?? "catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`} · dicatat ${fmtDateTimeId(r.createdAt)}`);
    }
    lines.push(`Flag gagal-setelah-coba-ulang: ${failedAfterRetry ? `AKTIF sejak ${fmtDateTimeId(failedAfterRetry.at)} (run ${failedAfterRetry.runId}) — badge merah` : "tidak aktif"}`);
    lines.push(`Gerbang terakhir tersimpan: ${lastGate ? `${gateStatusLabel} pada ${fmtDateTimeId(lastGate.at)}${lastGate.blokirGagal.length ? ` · blokir: ${lastGate.blokirGagal.join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}${lastGate.acceptedDrop ? " · penurunan SUDAH diterima" : ""}` : "belum ada"}`);
    if (g01Missing) {
      lines.push(`Record hilang (G01) belum diterima: tanggal ${g01Missing.dates.join(", ") || "—"} · aktivitas ${g01Missing.activityIds.join(", ") || "—"}`);
    }
    lines.push("Status run dari Space:");
    if (!runs.length) lines.push("  (belum ada run tercatat)");
    for (const r of runs.slice(0, 10)) {
      const rd = runDurationMs(r);
      lines.push(`  - [${r.status.toUpperCase()}] ${r.label} · mulai ${fmtDateTimeId(r.startedAt)}${r.finishedAt ? ` · selesai ${fmtDateTimeId(r.finishedAt)}` : ""} · durasi ${rd != null ? fmtDurationMs(rd) : "—"}${rd != null && rd > durWarnMs ? ` · WARN durasi > ${settings.durationWarnMinutes} menit` : ""}${r.trigger ? ` · pemicu ${r.trigger}` : ""}${r.retryOf ? ` · coba ulang dari ${r.retryOf}` : ""}${r.retriedBy ? ` · diulang otomatis (${r.retriedBy})` : ""}${r.sweepFailed ? " · digagalkan sweep" : ""}${r.message ? ` · ${r.message}` : ""}`);
    }
    lines.push(`Log sinkron (history.db, ${syncLog.length} entri terakhir):`);
    if (!syncLog.length) lines.push("  (belum ada log sinkron)");
    for (const e of syncLog) {
      lines.push(`  - #${e.id} ${e.status}${e.gate ? `/${e.gate}` : ""} · ${triggerLabel(e.trigger_source)} · ${e.started_at ? fmtDateTimeId(e.started_at) : "—"} · durasi ${fmtDurationMs(e.duration_ms)}${e.duration_ms != null && e.duration_ms > durWarnMs ? ` · WARN durasi > ${settings.durationWarnMinutes} menit` : ""} · baru ${e.new_records ?? "—"} / berubah ${e.changed_records ?? "—"} / sama ${e.same_records ?? "—"} · ${(e.endpoints ?? []).length} endpoint${e.error ? ` · ERROR: ${e.error}` : ""}`);
    }
    lines.push("");
    lines.push("== PENYIMPANAN SNAPSHOT (Step 0.4b — jalur referensi terverifikasi hash) ==");
    if (!saveRecords.length) lines.push("  (belum ada catatan simpan sejak jalur baru aktif)");
    for (const s of saveRecords) {
      lines.push(`  - ${fmtDateTimeId(s.at)} · sync ${s.syncId ?? "—"} · ${(s.payloadBytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB (${s.payloadBytes} byte) · durasi simpan ${fmtDurationMs(s.saveDurationMs)} · ${s.rejected ? `DITOLAK — ${s.reason ?? ""} (snapshot lama tetap)` : s.verified ? "Terverifikasi (hash diterima = hash pipeline)" : "Tersimpan"}${s.prunedRows ? ` · baris basi terpangkas: harian ${s.prunedRows.daily_health} · aktivitas ${s.prunedRows.activities} · detail ${s.prunedRows.activity_details}` : ""}${s.expectedSha256 ? ` · hash pipeline ${s.expectedSha256.slice(0, 12)}…` : ""}${s.receivedSha256 ? ` · hash diterima ${s.receivedSha256.slice(0, 12)}…` : ""}`);
    }
    lines.push("");
    const section = (title: string, ranAt: string | null, results: DiagTest[]) => {
      lines.push(`== ${title} ==`);
      lines.push(`Terakhir dijalankan: ${ranAt ? fmtDateTimeId(ranAt) : "belum pernah"}`);
      if (!results.length) lines.push("(belum ada hasil)");
      for (const r of results) {
        lines.push(`[${r.id}] ${r.status} — ${r.name} (${r.category}, ${r.durationMs} ms)`);
        lines.push(`  Diharapkan: ${r.expected}`);
        lines.push(`  Aktual: ${r.actual}`);
        for (const c of r.checks ?? []) {
          const tag = c.level === "skip" ? "SKIP" : c.level === "warn" ? "WARN" : c.ok ? "OK" : "GAGAL";
          lines.push(`  - ${tag} ${c.label}: diharapkan ${c.expected} · aktual ${c.actual}`);
        }
      }
      lines.push("");
    };
    section("TES SPACE (konsistensi Space vs history.db)", spaceRun?.ranAt ?? null, (spaceRun?.results ?? []).filter((r) => r.id !== "X01"));
    section("TES PIPELINE (history.db vs Fakta Acuan, tests_pipeline.py)", pipeline?.ranAt ?? null, pipeline?.results ?? []);
    if (blockedRunTests) {
      const brPass = blockedRunTests.results.filter((r) => r.status === "PASS").length;
      const brNonPass = blockedRunTests.results.filter((r) => r.status !== "PASS").map((r) => r.id);
      lines.push(`Run diblokir terakhir: sync #${blockedRunTests.syncId} (${fmtDateTimeId(blockedRunTests.at)}) — ${brPass}/${blockedRunTests.results.length} tes lulus pada run itu; yang gagal: ${brNonPass.length ? brNonPass.join(", ") : "-"}.`);
      lines.push("");
    }
    if (x01) {
      lines.push("== UJI RUNNER ==");
      lines.push(`[X01] ${x01.status} — ${x01.name} (${x01.category}, ${x01.durationMs} ms)`);
      lines.push(`  Diharapkan: ${x01.expected}`);
      lines.push(`  Aktual: ${x01.actual}`);
      lines.push("");
    }
    lines.push("== ERROR KLIEN (peramban) ==");
    if (!clientErrors.length) lines.push("Tidak ada error klien tercatat.");
    for (const e of clientErrors) {
      lines.push(`- ${fmtDateTimeId(e.at)} [${e.source}] ${e.message}`);
    }
    return lines.join("\n");
  };

  const copyResults = async () => {
    const text = buildReport();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
      } catch {
        setCopied(false);
      }
      document.body.removeChild(ta);
    }
    setTimeout(() => setCopied(false), 2500);
  };

  // Banner gerbang terakhir — SELALU baris pertama Diagnostik (hotfix
  // insiden S01, diperluas Step 0.5b): status TIGA nilai dari lastGate
  // tersimpan; bila blocked ada, since/testId/reason/consecutive ikut
  // tampil di baris yang sama. Warna: BLOKIR merah, LULUS DENGAN
  // PERINGATAN amber, LULUS hijau.
  // Paket status sinkron 2026-12-02: baris gerbang Diagnostik membaca
  // catatan gerbang tersimpan yang SAMA dengan header (syncGate) lewat
  // syncGateStatusView — nomor sinkron & jam tampil identik. lastGate
  // hanya menyumbang rincian blokir persisten bila ada.
  const gateViewDiag = syncGateStatusView(syncGate);
  // U-B4/U-B5 (perluasan AG46): bila status langsung pipeline aktif
  // (berjalan/selesai), banner gerbang memakai diagText dari
  // view-model yang sama dengan header — termasuk keadaan berjalan
  // dan hasil akhir yang belum termuat; selain itu perilaku lama
  // dari catatan gerbang tersimpan berlaku persis.
  const gateBlocked = liveGateAktif ? liveViewDiag.gagal : gateViewDiag.ada ? gateViewDiag.gagal : gateStatusLabel === "BLOKIR";
  const gateWarn = liveGateAktif ? liveViewDiag.peringatan : gateViewDiag.ada ? gateViewDiag.statusKata === "LULUS DENGAN PERINGATAN" : gateStatusLabel === "LULUS DENGAN PERINGATAN";
  const gateBannerText = liveGateAktif
    ? `${liveViewDiag.diagText}${blockedLine ? ` · ${blockedLine}` : ""}`
    : gateViewDiag.ada
      ? `${gateViewDiag.diagText}${(syncGate?.blokirGagal ?? []).length ? ` — ${(syncGate?.blokirGagal ?? []).join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}`
      : lastGate == null
        ? null
        : `Gerbang terakhir: ${gateStatusLabel}${lastGate.syncId ? ` — sync #${lastGate.syncId}` : ""}, ${fmtDateTimeId(lastGate.at)}${lastGate.blokirGagal.length ? ` — ${lastGate.blokirGagal.join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}`;

  return (
    <section aria-label="Diagnostik dan tes regresi" className="mt-4">
      {/* Step v1.0: banner ringkasan 1 baris + sorotan Perlu Perhatian
          (diagnosticsViewModel — hanya WARN/FAIL; dibuktikan AG25). */}
      {(() => {
        const vm = diagnosticsViewModel(allResults.map((r) => ({ id: r.id, name: r.name, status: r.status })));
        return (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]" role="status" aria-label="Ringkasan kesehatan sistem diagnostik">
              <p className="text-sm font-semibold text-[var(--text)]">{vm.bannerText}</p>
              <span className="text-xs text-[var(--dim)]">{lastRunAt ? `Uji terakhir: ${fmtDateTimeId(lastRunAt)}` : "Belum ada tes yang dijalankan"}</span>
              <button
                type="button"
                aria-label="Jalankan semua tes Space dari banner ringkasan"
                disabled={runAll.isPending}
                onClick={() => runAll.mutate()}
                className="ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
              >
                <Play size={13} strokeWidth={1.5} aria-hidden />
                {runAll.isPending ? "Menjalankan tes…" : "Jalankan Semua Tes"}
              </button>
            </div>
            {vm.perluPerhatian.length > 0 ? (
              <div className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--amber)]" aria-label="Item diagnostik yang perlu perhatian">
                <p className="text-xs font-semibold tracking-wider text-[var(--amber)] uppercase">Perlu Perhatian</p>
                <ul className="mt-2 space-y-1.5">
                  {vm.perluPerhatian.map((p) => (
                    <li key={p.id} className="flex items-start gap-2.5 text-xs leading-relaxed">
                      <span className={`mt-0 shrink-0 rounded-full px-2 py-0.5 text-micro font-semibold ${statusBadgeClass(p.status)}`}>{p.status}</span>
                      <span className="text-[var(--text)]"><span className="font-semibold">{p.id}</span> — {p.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        );
      })()}

      {gateBannerText ? (
        <div className={`mb-4 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ${gateBlocked ? "ring-2 ring-[var(--rose)]" : gateWarn ? "ring-2 ring-[var(--amber)]" : "ring-1 ring-[var(--lime)]"}`} role={gateBlocked ? "alert" : "status"} aria-label="Status gerbang sinkron terakhir">
          <p className={`text-sm font-semibold leading-snug ${gateBlocked ? "text-[var(--rose)]" : gateWarn ? "text-[var(--amber)]" : "text-[var(--lime)]"}`}>{gateBannerText}</p>
          <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">Gerbang = pemeriksaan otomatis: data sinkron baru hanya tampil bila lolos; bila gagal, data lama yang sudah terbukti baik tetap tampil.</p>
        </div>
      ) : null}

      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
        <h2 className={SECTION_TITLE_CLASS}>Diagnostik</h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Dua lapis tes dengan peran berbeda: tes pipeline membandingkan history.db (sumber kebenaran) dengan Fakta Acuan beku per 27 Nov 2026 lewat fungsi pipeline yang sama; tes Space memeriksa konsistensi Space terhadap history.db untuk rentang dan tanggal yang sama. Tes yang tanggal acuannya sudah di luar jendela 14 hari berstatus SKIP (abu-abu), bukan WARN.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Gerbang adalah pemeriksaan otomatis yang harus dilewati data baru sebelum boleh tampil; snapshot adalah salinan data pada satu waktu yang sedang ditampilkan aplikasi. Arti istilah lain ada di tab Lainnya, bagian Arti istilah.
        </p>
        {/* Gelombang 5 (D7 + A): keadaan bahan chat AI — baca-saja,
            teks awam; asOf konteks di samping asOf snapshot, tidak
            cocok = peringatan terbaca. */}
        <div className="mt-4 rounded-lg bg-[var(--surface2)] px-3.5 py-3 ring-1 ring-[var(--border)]" aria-label="Keadaan bahan chat AI">
          <p className="text-xs font-semibold text-[var(--text)]">Bahan chat AI</p>
          <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--dim)]">
            {konteksChatDiag ? (
              <li>Bahan chat: {konteksChatDiag.perkiraanToken != null ? nf.format(konteksChatDiag.perkiraanToken) : "—"} dari anggaran {konteksChatDiag.anggaranToken != null ? nf.format(konteksChatDiag.anggaranToken) : "—"} satuan baca mesin (token)</li>
            ) : (
              <li>Bahan chat: berkas konteks padat belum tersimpan — chat memakai konteks cadangan dari snapshot</li>
            )}
            {penghubungRingkasan ? (
              <li>Pola antarhari yang terbukti: {penghubungRingkasan.terbit} terbit, {penghubungRingkasan.ditahan} ditahan</li>
            ) : null}
            <li>
              Data snapshot per {snapshotAsOf ? fmtDateTimeId(snapshotAsOf) : "—"} · bahan chat per {chatContextAsOf ? fmtDateTimeId(chatContextAsOf) : "belum tersimpan"}
            </li>
            {konteksAsOfCocok === false ? (
              <li className="font-semibold text-[var(--amber)]" role="alert">Peringatan: waktu bahan chat tidak sama dengan waktu snapshot — jalankan Perbarui agar keduanya segar bersama.</li>
            ) : null}
            {waktuJawab && waktuJawab.jumlah > 0 ? (
              <li>
                Waktu jawab pertanyaan terakhir-terakhir (nilai tengah): total {waktuJawab.medianTotalMs != null ? `${nf.format(Math.round(waktuJawab.medianTotalMs / 100) / 10)} detik` : "—"}
                {waktuJawab.medianModelMs != null ? <> · menunggu model {nf.format(Math.round(waktuJawab.medianModelMs / 100) / 10)} detik</> : null}
                {" "}dari {waktuJawab.jumlah} pertanyaan terakhir
              </li>
            ) : null}
          </ul>
        </div>
        {/* Gelombang agen ke-10 (D92-G): keadaan analisis pasca-olahraga
            — baca-saja, teks awam; catatan kejujuran blok peristiwa
            dirender apa adanya dari pipeline. */}
        {analisisKeadaanVM ? (
          <div className="mt-4 rounded-lg bg-[var(--surface2)] px-3.5 py-3 ring-1 ring-[var(--border)]" aria-label="Keadaan analisis sesudah olahraga">
            <p className="text-xs font-semibold text-[var(--text)]">Analisis sesudah olahraga</p>
            <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--dim)]">
              <li>{analisisKeadaanVM.ringkasanTeks}</li>
              {analisisKeadaanVM.pindaiTeks ? <li>{analisisKeadaanVM.pindaiTeks}</li> : null}
              {analisisKeadaanVM.peristiwaTeks ? <li>{analisisKeadaanVM.peristiwaTeks}</li> : null}
              {analisisKeadaanVM.catatanKejujuran ? <li>{analisisKeadaanVM.catatanKejujuran}</li> : null}
            </ul>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-2" role="status" aria-label="Ringkasan hasil tes">
          <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-semibold text-black">{counts.pass} PASS</span>
          <span className="rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-semibold text-black">{counts.warn} WARN</span>
          <span className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-black">{counts.fail} FAIL</span>
          <span className="rounded-full bg-[var(--dim)] px-3 py-1 text-xs font-semibold text-black">{counts.skip} SKIP</span>
          {x01 ? (
            <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">
              Uji runner: X01 {x01.status}{x01.status === "FAIL" ? " (sesuai harapan)" : ""}
            </span>
          ) : null}
          <span className="text-xs text-[var(--dim)]">{lastRunAt ? `Terakhir dijalankan: ${fmtDateTimeId(lastRunAt)}` : "Belum ada tes yang dijalankan"}</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            aria-label="Jalankan semua tes Space dan tampilkan hasil tes pipeline terakhir"
            disabled={runAll.isPending}
            onClick={() => runAll.mutate()}
            className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {runAll.isPending ? "Menjalankan tes…" : <span className="inline-flex items-center gap-1.5"><Play size={14} strokeWidth={1.5} aria-hidden /> Jalankan semua tes</span>}
          </button>
          <button
            type="button"
            aria-label="Jalankan ulang tes pipeline saja tanpa menarik data baru"
            disabled={rerunPipeline.isPending}
            onClick={() => rerunPipeline.mutate()}
            className="rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {rerunPipeline.isPending ? "Meminta…" : "Jalankan ulang tes pipeline"}
          </button>
          <button
            type="button"
            aria-label="Uji runner dengan satu tes yang sengaja gagal"
            disabled={selfTest.isPending}
            onClick={() => selfTest.mutate()}
            className="rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {selfTest.isPending ? "Menjalankan…" : "Uji runner (tes sengaja FAIL)"}
          </button>
          <button
            type="button"
            aria-label="Salin semua hasil tes sebagai teks"
            onClick={() => void copyResults()}
            className="rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {copied ? <span className="inline-flex items-center gap-1.5"><Check size={14} strokeWidth={1.5} aria-hidden /> Tersalin</span> : "Salin hasil"}
          </button>
        </div>
        {notice ? (
          <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs leading-relaxed text-[var(--text)]" role="status">{notice}</p>
        ) : null}
        {diag.isPending ? <p className="mt-3 text-xs text-[var(--dim)]">Memuat hasil tes tersimpan…</p> : null}
        {diag.error ? <p className="mt-3 text-xs text-[var(--rose)]" role="alert">Hasil tes tersimpan belum bisa dimuat. Coba jalankan tes lagi.</p> : null}
      </div>

      {/* Kartu Laporan PDF kini di Dashboard dengan unduhan sungguhan
          (perintah user 2026-12-03) — info ketersediaan lama di sini
          digantikan kartu itu. */}

      <DiagAccordion id="graph" title="Graph Engineering — Peta Pipeline">
        <div className="pt-4">
          <GraphPanel />
        </div>
      </DiagAccordion>

      <DiagAccordion id="gerbang" title="Gerbang Sinkronisasi Terakhir">
      <div className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Hasil tes run yang diblokir gerbang">
        {blockedRunTests ? (
          <>
            <p className="text-sm font-semibold leading-snug text-[var(--text)]">Hasil tes run diblokir — sync #{blockedRunTests.syncId}, {fmtDateTimeId(blockedRunTests.at)}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
              Run ini diblokir gerbang sehingga snapshotnya tidak terbit; hasil tes pipeline-nya disimpan dari sync_status.json. {blockedRunTests.results.filter((r) => r.status === "PASS").length} dari {blockedRunTests.results.length} tes PASS pada run itu.
            </p>
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {blockedRunTests.results.map((r, i) => (
                <li key={`blocked-${r.id}-${i}`} className={`py-2 ${r.status !== "PASS" ? "rounded-lg bg-[var(--surface2)] px-3 ring-1 ring-[var(--rose)]" : ""}`}>
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(r.status)}`}>{r.status}</span>
                    <div className="min-w-0">
                      <p className="text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">{r.id}</span> — {r.name}</p>
                      {r.status !== "PASS" ? (
                        <div className="mt-1 space-y-1 text-xs leading-relaxed">
                          <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Diharapkan: </span>{r.expected}</p>
                          <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Aktual: </span>{r.actual}</p>
                          {(r.checks ?? []).map((c, ci) => {
                            return (
                              <p key={`blocked-${r.id}-check-${ci}`} className="flex items-start gap-2 text-[var(--text)]">
                                <CheckMarkIcon level={c.level} ok={c.ok} />
                                <span><span className="font-medium">{c.label}:</span> diharapkan {c.expected} · aktual {c.actual}</span>
                              </p>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold leading-snug text-[var(--text)]">Run diblokir</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Belum ada run diblokir yang tercatat sejak fitur ini aktif. Run #20 (29 Nov 06:30) diblokir sebelum fitur ini ada; rincian tesnya tidak tersimpan, hanya alasan S01 di log sinkron.</p>
          </>
        )}
      </div>

      {syncGate?.status === "lulus_dengan_peringatan" || (syncGate?.peringatan ?? []).length > 0 ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert">
          <p className="text-sm font-semibold text-[var(--rose)]">Sinkron terakhir lulus dengan PERINGATAN (kelas PERINGATAN, D9)</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Snapshot baru tetap diterbitkan. Selisih dari Fakta Acuan berikut ditandai merah — periksa tes pipeline terkait:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--text)]">
            {(syncGate?.peringatan ?? []).map((p, i) => <li key={`peringatan-${i}`}>{p}</li>)}
          </ul>
        </div>
      ) : null}
      {latestBlocked ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert">
          <p className="text-sm font-semibold text-[var(--rose)]">Sinkron #{latestBlocked.id} DIBLOKIR (kelas BLOKIR, D9) — snapshot lama tetap dipakai</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{latestBlocked.error ?? "Gerbang integritas/keamanan gagal."} Sinkron dihentikan dengan exit code ≠ 0; tidak ada snapshot baru yang disimpan dari run itu.</p>
        </div>
      ) : null}

      {g01Missing ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert" aria-label="Record hilang yang diblokir gerbang G01">
          <p className="text-sm font-semibold text-[var(--rose)]">Record hilang (G01)</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">
            Gerbang G01 memblokir sinkron terakhir karena record berikut ada di sinkron sukses terakhir tetapi tidak ada lagi di history.db sekarang. Snapshot lama tetap dipakai sampai kamu memutuskan: perbaiki datanya (sinkron ulang), atau terima penurunan ini sebagai keadaan yang benar.
          </p>
          {g01Missing.dates.length ? (
            <p className="mt-2 text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">Tanggal hilang ({g01Missing.dates.length}):</span> {g01Missing.dates.join(", ")}</p>
          ) : null}
          {g01Missing.activityIds.length ? (
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">ID aktivitas hilang ({g01Missing.activityIds.length}):</span> {g01Missing.activityIds.join(", ")}</p>
          ) : null}
          {!confirmAccept ? (
            <button
              type="button"
              aria-label="Terima penurunan record G01 dan perbarui baseline"
              disabled={acceptDrop.isPending}
              onClick={() => setConfirmAccept(true)}
              className="mt-3 rounded-full bg-[var(--rose)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Terima penurunan
            </button>
          ) : (
            <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
              <p className="text-xs leading-relaxed text-[var(--text)]">
                <strong>Konfirmasi:</strong> baseline G01 akan diperbarui ke keadaan history.db sekarang (record di atas dianggap memang hilang) dan kejadiannya dicatat di CHANGELOG pipeline. Data yang hilang <strong>tidak</strong> dipulihkan oleh tindakan ini.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label="Ya, terima penurunan dan perbarui baseline G01"
                  disabled={acceptDrop.isPending}
                  onClick={() => acceptDrop.mutate()}
                  className="rounded-full bg-[var(--rose)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {acceptDrop.isPending ? "Meminta…" : "Ya, terima penurunan"}
                </button>
                <button
                  type="button"
                  aria-label="Batalkan penerimaan penurunan"
                  disabled={acceptDrop.isPending}
                  onClick={() => setConfirmAccept(false)}
                  className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Status run</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Setiap run dari tombol Perbarui, Jalankan ulang tes pipeline, Sinkron ulang, dan penyelarasan key tercatat di sini dan selalu berakhir selesai atau gagal dengan pesan — run tanpa kabar lebih dari 10 menit ditandai gagal otomatis. Run sinkron yang digagalkan sweep diulang otomatis tepat satu kali (tercatat dua arah); durasi di atas ambang pengaturan diberi lencana WARN.
      </p>
      {runs.length ? (
        <ul className="mt-3 space-y-2">
          {runs.slice(0, 10).map((r) => {
            const rd = runDurationMs(r);
            return (
            <li key={r.id} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                {runStatusChip(r)}
                <p className="text-xs font-semibold text-[var(--text)]">{r.label}</p>
                {rd != null && rd > durWarnMs ? (
                  <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">WARN · durasi &gt; {settings.durationWarnMinutes} menit</span>
                ) : null}
              </div>
              <p className="mt-1 text-2xs text-[var(--dim)]">
                Mulai {fmtDateTimeId(r.startedAt)}{r.finishedAt ? ` · berakhir ${fmtDateTimeId(r.finishedAt)}` : " · masih berjalan…"}
                {rd != null ? ` · durasi ${fmtDurationMs(rd)}` : ""}
                {r.trigger ? ` · pemicu ${triggerLabel(r.trigger)}` : ""}
                {r.retryOf ? " · coba ulang otomatis dari run sebelumnya" : ""}
                {r.retriedBy ? " · diulang otomatis satu kali" : ""}
                {r.sweepFailed ? " · digagalkan sweep 10 menit" : ""}
              </p>
              {r.message ? <p className={`mt-1 text-xs leading-relaxed ${r.status === "gagal" ? "text-[var(--rose)]" : "text-[var(--text)]"}`}>{r.message}</p> : null}
            </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Belum ada run tercatat dari Space.</p>
      )}

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Log sinkron</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {syncLog.length ? `${syncLog.length} sinkron terakhir dari history.db (log ditulis sync.py: waktu mulai/selesai, durasi, pemicu, endpoint, jumlah record baru/berubah/sama, dan error).` : "Belum ada log sinkron tersimpan — log ditulis sync.py pada setiap sinkron dan tiba di sini bersama payload tes pipeline."}
      </p>
      {syncLog.length ? (
        <ul className="mt-3 space-y-2">
          {syncLog.map((e) => (
            <li key={`sync-log-${e.id}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-black ${e.status === "sukses" ? "bg-[var(--lime)]" : e.status === "berjalan" ? "bg-[var(--amber)]" : "bg-[var(--rose)]"}`}>{e.status.toUpperCase()}</span>
                <p className="text-xs font-semibold text-[var(--text)]">Sinkron #{e.id} · {triggerLabel(e.trigger_source)}{e.gate ? ` · gerbang: ${e.gate}` : ""}</p>
                {e.duration_ms != null && e.duration_ms > durWarnMs ? (
                  <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">WARN · durasi &gt; {settings.durationWarnMinutes} menit</span>
                ) : null}
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                {e.started_at ? fmtDateTimeId(e.started_at) : "—"}{e.finished_at ? ` → ${fmtDateTimeId(e.finished_at)}` : ""} · durasi {fmtDurationMs(e.duration_ms)} · record baru {e.new_records ?? "—"} · berubah {e.changed_records ?? "—"} · sama {e.same_records ?? "—"} · {(e.endpoints ?? []).length} endpoint
              </p>
              {(e.endpoints ?? []).length ? (
                <p className="mt-1 break-all text-2xs leading-relaxed text-[var(--dim)]">{(e.endpoints ?? []).join(" · ")}</p>
              ) : null}
              {e.error ? <p className="mt-1 text-xs leading-relaxed text-[var(--rose)]" role="alert">{e.error}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      </DiagAccordion>

      <DiagAccordion id="antarmuka" title="Antarmuka Space">
      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Tes Space</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {spaceRun ? `Dijalankan ${fmtDateTimeId(spaceRun.ranAt)} · total ${spaceRun.durationMs} ms · memeriksa database Space lewat query yang sama dengan dashboard.` : "Belum pernah dijalankan — tekan \"Jalankan semua tes\"."}
      </p>
      <div className="mt-3 space-y-3">
        {(spaceRun?.results ?? []).map((r) => <TestResultCard key={`space-${r.id}`} r={r} />)}
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Error klien (peramban)</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Error JavaScript dari skrip aplikasi ini dicatat otomatis (window.onerror &amp; unhandledrejection) dan disimpan 50 terakhir; error dari ekstensi peramban disaring dan tidak dicatat. {clientErrors24h.length} error dalam 24 jam terakhir — tes R06 mensyaratkan 0.
      </p>
      {clientErrors.length ? (
        <ul className="mt-3 space-y-2">
          {clientErrors.map((e, i) => (
            <li key={`client-error-${i}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <p className="text-xs font-semibold text-[var(--rose)]">{e.message}</p>
              <p className="mt-0.5 text-2xs text-[var(--dim)]">{fmtDateTimeId(e.at)} · {e.source}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Tidak ada error klien tercatat.</p>
      )}
      </DiagAccordion>

      <DiagAccordion id="pipeline" title="Pipeline & Mesin Analisis">
      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Tes Pipeline</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {pipeline ? `Dijalankan ${fmtDateTimeId(pipeline.ranAt)} oleh ${pipeline.runner} terhadap history.db · acuan per ${pipeline.referenceDate} · total ${pipeline.durationMs} ms. Berjalan otomatis di akhir setiap refresh.` : "Belum ada hasil tes pipeline tersimpan — tekan \"Jalankan ulang tes pipeline\" atau Perbarui data."}
      </p>
      {pipeline && diag.data?.pipelineTestsSumber === "pendamping" ? (
        <p className="mt-0.5 text-xs text-[var(--dim)]">Hasil tes ini dibaca dari berkas pendamping tests_payload.json yang diterbitkan pipeline bersama snapshot.</p>
      ) : pipeline && diag.data?.pipelineTestsSumber === "snapshot" ? (
        <p className="mt-0.5 text-xs text-[var(--dim)]">Hasil tes ini dibaca dari blok snapshot (berkas pendamping tests_payload.json belum termuat).</p>
      ) : null}
      <div className="mt-3 space-y-3">
        {(pipeline?.results ?? []).map((r) => <TestResultCard key={`pipe-${r.id}`} r={r} />)}
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Kelengkapan Data</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Status kelengkapan menilai apakah data hari itu TEREKAM, bukan apakah nilainya bagus — tidur pendek yang terekam penuh tetap LENGKAP. Dua dimensi: MALAM (tidur &amp; metrik malam terekam) dan SIANG (jam terpakai saat bangun). Dihitung pipeline di history.db dan diterbitkan lewat snapshot; Space hanya menampilkan.
      </p>
      {completenessSummary ? (
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
          <p className="text-xs text-[var(--dim)]">
            Versi aturan <strong className="text-[var(--text)]">{completenessSummary.ruleVersion}</strong> · ambang aktif dari pengaturan pipeline (config.json):
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-2xs leading-relaxed text-[var(--dim)]">
            {THRESHOLD_KEYS.map(({ key, label }) => (
              <li key={key}>{label} <strong className="text-[var(--text)]">{fmtThresholdValue(key, (completenessSummary.thresholds as Record<string, number>)[key])}</strong></li>
            ))}
          </ul>
          <div className="mt-3 space-y-2" role="status" aria-label="Jumlah hari per status kelengkapan malam dan siang">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-12 shrink-0 text-xs font-semibold text-[var(--text)]">Malam</span>
              {(Object.keys(MALAM_COLORS) as MalamStatus[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: MALAM_COLORS[s] }} aria-hidden />
                  {s} {nf.format(completenessSummary.countsMalam[s])}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-12 shrink-0 text-xs font-semibold text-[var(--text)]">Siang</span>
              {(Object.keys(SIANG_COLORS) as SiangStatus[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: SIANG_COLORS[s] }} aria-hidden />
                  {s} {nf.format(completenessSummary.countsSiang[s])}
                </span>
              ))}
            </div>
            <p className="text-xs text-[var(--dim)]">Total {nf.format(completenessSummary.totalDays)} hari</p>
            {completenessSummary.finality ? (
              <p className="text-xs text-[var(--dim)]">
                Finalitas (D21), dari ringkasan pipeline apa adanya: <strong className="text-[var(--text)]">{nf.format(completenessSummary.finality.jumlahFinal)} hari FINAL</strong> · <strong className="text-[var(--text)]">{nf.format(completenessSummary.finality.jumlahSementara)} hari SEMENTARA</strong>{completenessSummary.finality.terlacak ? "" : " (finalitas belum terlacak)"}
              </p>
            ) : null}
          </div>

          <p className="mt-4 text-xs font-semibold text-[var(--text)]">Hari PARSIAL / KOSONG ({completenessSummary.partialDays.length}) per dimensi beserta alasannya</p>
          {completenessSummary.partialDays.length ? (
            <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {completenessSummary.partialDays.map((p) => (
                <li key={`${p.date}-${p.dimensi}`} className="flex flex-wrap items-baseline gap-x-2 text-xs leading-relaxed">
                  <span className="font-semibold whitespace-nowrap text-[var(--text)]">{fmtDateShort(p.date)}</span>
                  <span
                    className="font-semibold whitespace-nowrap"
                    style={{ color: p.status === "KOSONG" ? "var(--rose)" : "var(--amber)" }}
                  >
                    {p.dimensi === "malam" ? "Malam" : "Siang"} {p.status}
                  </span>
                  <span className="text-[var(--dim)]">{p.reasons.join("; ") || "—"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada hari PARSIAL atau KOSONG pada rentang data ini.</p>
          )}

          <p className="mt-5 text-xs font-semibold text-[var(--text)]">Perlu konfirmasi ({completenessSummary.confirmationQueue.length} hari)</p>
          <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
            Kasus ambigu diberi penanda oleh pipeline; statusnya tidak berubah otomatis. Jawabanmu tersimpan di pipeline (history.db) dan boleh mengubah status hari itu — status asli tetap tersimpan di sana dan jawaban bisa dibatalkan. Tampilan status di sini diperbarui setelah run jawaban selesai; titik di dashboard menyusul pada sinkron berikutnya.
            {completenessSummary.confirmationStats28d ? (
              <> Penanda 28 hari terakhir yang kamu nilai: <strong className="text-[var(--text)]">{nf.format(completenessSummary.confirmationStats28d.tepat)} tepat</strong> · <strong className="text-[var(--text)]">{nf.format(completenessSummary.confirmationStats28d.tidakTepat)} tidak tepat</strong> · {nf.format(completenessSummary.confirmationStats28d.tanpaNilai)} tanpa nilai.</>
            ) : null}
          </p>
          {completenessSummary.confirmationQueue.length ? (
            <ul className="mt-2 max-h-96 space-y-3 overflow-y-auto pr-1">
              {completenessSummary.confirmationQueue.map((q) => (
                <li key={q.date} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
                  <p className="text-xs text-[var(--text)]">
                    <span className="font-semibold">{fmtDateShort(q.date)}</span>
                    <span className="text-[var(--dim)]"> · Malam {displayRawStatus(q.statusMalam, q.date, todayJakartaClient())} · Siang {displayRawStatus(q.statusSiang, q.date, todayJakartaClient())}</span>
                  </p>
                  {q.penanda.map((p) => (
                    <div key={`${q.date}-${p.jenis}`} className="mt-2">
                      <p className="text-xs leading-relaxed text-[var(--text)]">
                        <span className="font-semibold">{penandaLabel(p.jenis)}:</span>{" "}
                        <span className="text-[var(--dim)]">{p.detail}</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {CONFIRMATION_ANSWER_OPTIONS.map((jawaban) => (
                          <button
                            key={jawaban}
                            type="button"
                            aria-label={`Jawab konfirmasi ${penandaLabel(p.jenis)} tanggal ${fmtDateShort(q.date)}: ${jawaban}`}
                            disabled={answerConfirmation.isPending}
                            onClick={() => answerConfirmation.mutate({ date: q.date, penanda: p.jenis, jawaban })}
                            className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-2xs font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
                          >
                            {jawaban}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada hari yang menunggu konfirmasi.</p>
          )}

          {(completenessSummary.answeredConfirmations ?? []).length ? (
            <>
              <p className="mt-5 text-xs font-semibold text-[var(--text)]">Jawaban tersimpan ({(completenessSummary.answeredConfirmations ?? []).length})</p>
              <ul className="mt-2 space-y-1.5">
                {(completenessSummary.answeredConfirmations ?? []).map((a, i) => (
                  <li key={`${a.date}-${a.penanda}-${i}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed">
                    <span className="font-semibold whitespace-nowrap text-[var(--text)]">{fmtDateShort(a.date)}</span>
                    <span className="text-[var(--dim)]">{penandaLabel(a.penanda)} → <span className="font-medium text-[var(--text)]">“{a.jawaban}”</span> · {fmtDateTimeId(a.createdAt)}</span>
                    {undoConfirmDate === a.date ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-medium text-[var(--rose)]">Batalkan jawaban ini?</span>
                        <button
                          type="button"
                          aria-label={`Ya, batalkan jawaban konfirmasi tanggal ${fmtDateShort(a.date)}`}
                          disabled={undoConfirmation.isPending}
                          onClick={() => undoConfirmation.mutate(a.date)}
                          className="rounded-full bg-[var(--rose)] px-2.5 py-1 text-2xs font-semibold text-white disabled:opacity-50"
                        >
                          Ya, batalkan
                        </button>
                        <button
                          type="button"
                          aria-label="Urungkan pembatalan jawaban"
                          onClick={() => setUndoConfirmDate(null)}
                          className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
                        >
                          Urungkan
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Batalkan jawaban konfirmasi tanggal ${fmtDateShort(a.date)}`}
                        onClick={() => setUndoConfirmDate(a.date)}
                        className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                      >
                        Batalkan
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          <p className="mt-5 text-xs font-semibold text-[var(--text)]">Kalibrasi ambang</p>
          {completenessSummary.calibration.pending ? (
            <div className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
              <p className="text-xs font-semibold text-[var(--text)]">
                Usulan kalibrasi #{completenessSummary.calibration.pending.id} ({completenessSummary.calibration.pending.jenis.replace(/_/g, " ")}) — menunggu persetujuanmu
              </p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[340px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--dim)]">
                      <th scope="col" className="py-1 pr-2 font-semibold">Ambang</th>
                      <th scope="col" className="py-1 pr-2 font-semibold">Sekarang</th>
                      <th scope="col" className="py-1 font-semibold">Usulan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {THRESHOLD_KEYS.map(({ key, label }) => {
                      const lama = completenessSummary.calibration.pending?.thresholdsLama[key];
                      const kandidat = completenessSummary.calibration.pending?.thresholdsKandidat[key];
                      const berubah = lama != null && kandidat != null && lama !== kandidat;
                      return (
                        <tr key={key} className="border-b border-[var(--border)] last:border-0">
                          <td className="py-1 pr-2 text-[var(--dim)]">{label}</td>
                          <td className="py-1 pr-2 text-[var(--text)]">{fmtThresholdValue(key, lama)}</td>
                          <td className={`py-1 ${berubah ? "font-semibold text-[var(--amber)]" : "text-[var(--text)]"}`}>{fmtThresholdValue(key, kandidat)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">
                Angka pendukung dari histogram {completenessSummary.calibration.pending.dataPendukung.nHari != null ? `${nf.format(completenessSummary.calibration.pending.dataPendukung.nHari)} hari` : "—"}:
                {completenessSummary.calibration.pending.dataPendukung.celahStandar ? (
                  <> celah alami untuk batas STANDAR selebar {fmtJamId(completenessSummary.calibration.pending.dataPendukung.celahStandar.celahJam)} jam di {fmtJamId(completenessSummary.calibration.pending.dataPendukung.celahStandar.batas)} jam ({nf.format(completenessSummary.calibration.pending.dataPendukung.celahStandar.diBawah ?? 0)} hari di bawah celah, {nf.format(completenessSummary.calibration.pending.dataPendukung.celahStandar.diAtas ?? 0)} hari di atasnya).</>
                ) : null}
                {completenessSummary.calibration.pending.dataPendukung.celahParsial ? (
                  <> Celah untuk batas PARSIAL selebar {fmtJamId(completenessSummary.calibration.pending.dataPendukung.celahParsial.celahJam)} jam di {fmtJamId(completenessSummary.calibration.pending.dataPendukung.celahParsial.batas)} jam.</>
                ) : completenessSummary.calibration.pending.dataPendukung.celahParsialCatatan ? (
                  <> {completenessSummary.calibration.pending.dataPendukung.celahParsialCatatan}</>
                ) : null}
                {completenessSummary.calibration.pending.dataPendukung.catatan ? <> {completenessSummary.calibration.pending.dataPendukung.catatan}</> : null}
                {completenessSummary.calibration.pending.alasan ? <> Alasan: {completenessSummary.calibration.pending.alasan}</> : null}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-label={`Setujui usulan kalibrasi nomor ${completenessSummary.calibration.pending.id}`}
                  disabled={applyCalibration.isPending || rejectCalibration.isPending}
                  onClick={() => applyCalibration.mutate(completenessSummary.calibration.pending?.id ?? 0)}
                  className="rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
                >
                  Setujui usulan
                </button>
                <button
                  type="button"
                  aria-label={`Tolak usulan kalibrasi nomor ${completenessSummary.calibration.pending.id}`}
                  disabled={applyCalibration.isPending || rejectCalibration.isPending}
                  onClick={() => rejectCalibration.mutate(completenessSummary.calibration.pending?.id ?? 0)}
                  className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada usulan kalibrasi yang menunggu persetujuan.</p>
          )}
          {completenessSummary.calibration.shadow ? (
            <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]" role="status">
              Kalibrasi #{completenessSummary.calibration.shadow.id} sedang berjalan secara <strong>shadow</strong> (status: {completenessSummary.calibration.shadow.status.replace(/_/g, " ")}) — status resmi tetap memakai ambang lama{completenessSummary.calibration.shadow.shadowSelesai ? `; masa shadow selesai ${fmtDateShort(completenessSummary.calibration.shadow.shadowSelesai.slice(0, 10))}` : ""}.
            </p>
          ) : null}
          {completenessSummary.calibration.notice || completenessSummary.calibration.lastApplied ? (
            <div className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]" role="status">
              <p className="text-xs leading-relaxed text-[var(--text)]">
                {completenessSummary.calibration.notice ?? `Kalibrasi #${completenessSummary.calibration.lastApplied?.id} diterapkan otomatis.`}
              </p>
              {rollbackConfirm ? (
                <span className="mt-2 inline-flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-[var(--rose)]">Kembalikan ke ambang sebelumnya?</span>
                  <button
                    type="button"
                    aria-label="Ya, batalkan kalibrasi yang diterapkan"
                    disabled={rollbackCalibration.isPending}
                    onClick={() => rollbackCalibration.mutate()}
                    className="rounded-full bg-[var(--rose)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Ya, batalkan
                  </button>
                  <button
                    type="button"
                    aria-label="Urungkan pembatalan kalibrasi"
                    onClick={() => setRollbackConfirm(false)}
                    className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
                  >
                    Urungkan
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  aria-label="Batalkan kalibrasi yang diterapkan otomatis"
                  onClick={() => setRollbackConfirm(true)}
                  className="mt-2 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                >
                  Batalkan
                </button>
              )}
            </div>
          ) : null}

          <p className="mt-5 text-xs font-semibold text-[var(--text)]">Histogram jam pakai saat bangun (bucket 2 jam)</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-2xs text-[var(--dim)]" aria-label="Legenda histogram jam pakai">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded" style={{ backgroundColor: "var(--accent)" }} aria-hidden />
              Hari kerja
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded" style={{ backgroundColor: "var(--amber)" }} aria-hidden />
              Akhir pekan
            </span>
          </div>
          {(() => {
            const kerja = completenessSummary.histogram.kerja;
            const pekan = completenessSummary.histogram.pekan;
            const maxBucket = Math.max(1, ...kerja, ...pekan);
            return (
              <div
                className="mt-2 space-y-1.5"
                role="img"
                aria-label={`Histogram jam pakai: ${kerja.map((b, i) => `bucket ${i * 2}–${i * 2 + 2} jam berisi ${b} hari kerja dan ${pekan[i] ?? 0} hari akhir pekan`).join(", ")}`}
              >
                {kerja.map((b, i) => (
                  <div key={`bucket-${i}`} className="flex items-start gap-2 text-2xs">
                    <span className="w-14 shrink-0 pt-0.5 text-right text-[var(--dim)]">{i * 2}–{i * 2 + 2} j</span>
                    <div className="flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <div className="h-3 flex-1 overflow-hidden rounded bg-[var(--surface2)]">
                          <div className="h-full rounded" style={{ width: `${(b / maxBucket) * 100}%`, backgroundColor: "var(--accent)" }} />
                        </div>
                        <span className="w-8 shrink-0 font-semibold text-[var(--text)]">{nf.format(b)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-3 flex-1 overflow-hidden rounded bg-[var(--surface2)]">
                          <div className="h-full rounded" style={{ width: `${((pekan[i] ?? 0) / maxBucket) * 100}%`, backgroundColor: "var(--amber)" }} />
                        </div>
                        <span className="w-8 shrink-0 font-semibold text-[var(--text)]">{nf.format(pekan[i] ?? 0)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
          <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">
            Profil pemakaian (dari {nf.format(completenessSummary.profile.jendelaHari)} hari terakhir): biasanya jam dipakai pada hari kerja{" "}
            <strong className="text-[var(--text)]">{fmtJamId(completenessSummary.profile.medianKerja)} jam</strong> ({nf.format(completenessSummary.profile.nKerja)} hari) · akhir pekan{" "}
            <strong className="text-[var(--text)]">{fmtJamId(completenessSummary.profile.medianPekan)} jam</strong> ({nf.format(completenessSummary.profile.nPekan)} hari).
          </p>
        </div>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Belum ada data kelengkapan dua dimensi tersimpan — menunggu snapshot dengan data kelengkapan v2.3 dari pipeline. Snapshot lama (termasuk yang berbentuk v1 satu status) tetap tampil normal; titik kelengkapan di dashboard disembunyikan sampai data ini tiba.</p>
      )}

      {/* Step 0.7: baris INFO tipe aktivitas tak dikenal — hanya tampil
          bila olahragaInfo.unknownTypes tersimpan tidak kosong. */}
      {(diag.data?.olahragaInfo?.unknownTypes ?? []).length > 0 ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]" aria-label="Info tipe aktivitas belum dikenal">
          <ul className="space-y-1.5">
            {(diag.data?.olahragaInfo?.unknownTypes ?? []).map((u) => (
              <li key={`unknown-type-${u.type}`} className="text-xs leading-relaxed text-[var(--text)]">
                <span className="mr-2 rounded-full bg-[var(--sky)] px-2 py-0.5 text-xs font-semibold text-black">INFO</span>
                Tipe aktivitas belum dikenal (masuk kategori Lainnya): {u.type} ×{u.count}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      </DiagAccordion>

      <DiagAccordion id="keamanan" title="Keamanan Sandbox & Kontrak Skema">
      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Pengaturan kesegaran &amp; durasi</h3>
      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          Ambang warna badge &quot;Sinkron terakhir&quot; di header dan ambang peringatan durasi kini <strong className="text-[var(--text)]">dikelola di halaman Pengaturan lewat config terpusat</strong> (satu-satunya sumber kebenaran, Step 0.6a) — nilai aktif di bawah ini dibaca dari config.kesegaran bila config tersimpan. Formulir ini mencatat <strong className="text-[var(--text)]">permintaan perubahan</strong> yang menunggu: agen menerapkannya lewat config terpusat pada refresh berikutnya, lalu snapshot baru menerbitkan ambang barunya. Badge: hijau ≤ ambang hijau, kuning sampai ambang kuning, merah di atasnya. Entri log sinkron &amp; run yang durasinya melewati ambang durasi diberi lencana WARN.
        </p>
        {settingsRequest ? (
          <p className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status">
            Permintaan pengaturan terakhir: <strong>{settingsRequest.kind === "reset" ? "Kembalikan default" : "Perubahan nilai"}</strong> · status{" "}
            <strong>{settingsRequest.status === "menunggu" ? "menunggu dieksekusi agen" : settingsRequest.status}</strong>
            {settingsRequest.message ? ` · ${settingsRequest.message}` : ""}
          </p>
        ) : null}
        {lifeEventRequests.length > 0 ? (
          <div className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status" aria-label="Permintaan Jurnal yang tercatat">
            <p>
              Permintaan Jurnal (Step 0.9): <strong>{pendingJurnal.length} menunggu</strong> dari {lifeEventRequests.length} tercatat — dieksekusi agen lewat CLI life_events.py pada sinkron berikutnya.
            </p>
            {pendingJurnal.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingJurnal.map((r) => (
                  <li key={r.id}>
                    {r.kind === "hapus" ? `Hapus event #${r.eventId ?? "—"}` : `${r.label ?? r.tipe ?? "Catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {healthRecordRequests.length > 0 ? (
          <div className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status" aria-label="Permintaan rekam medis yang tercatat">
            <p>
              Permintaan Rekam Medis (Step 0.10): <strong>{pendingMedis.length} menunggu</strong> dari {healthRecordRequests.length} tercatat — dieksekusi agen lewat CLI health_records.py pada sinkron berikutnya.
            </p>
            {pendingMedis.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingMedis.map((r) => (
                  <li key={r.id}>
                    {r.type === "hapus" ? `Hapus rekaman #${r.recordId ?? "—"}` : `Tambah ${r.records.length} baris: ${r.records.map((x) => x.parameter).join(", ")}`}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-[var(--text)]">
            Hijau ≤ (jam)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={72}
              aria-label="Ambang hijau badge kesegaran dalam jam"
              value={greenH || String(settings.greenHours)}
              onChange={(e) => setGreenH(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text)]">
            Kuning ≤ (jam)
            <input
              type="number"
              inputMode="numeric"
              min={2}
              max={336}
              aria-label="Ambang kuning badge kesegaran dalam jam"
              value={yellowH || String(settings.yellowHours)}
              onChange={(e) => setYellowH(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text)]">
            WARN durasi &gt; (menit)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              aria-label="Ambang peringatan durasi sinkron dalam menit"
              value={durWarn || String(settings.durationWarnMinutes)}
              onChange={(e) => setDurWarn(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Simpan pengaturan kesegaran dan durasi"
            disabled={saveSettings.isPending}
            onClick={() => {
              const g = Math.round(Number(greenH || settings.greenHours));
              const y = Math.round(Number(yellowH || settings.yellowHours));
              const d = Math.round(Number(durWarn || settings.durationWarnMinutes));
              if (!Number.isFinite(g) || !Number.isFinite(y) || !Number.isFinite(d)) {
                setNotice("Pengaturan tidak valid: isi ketiga ambang dengan angka.");
                return;
              }
              if (y <= g) {
                setNotice("Pengaturan tidak valid: ambang kuning harus lebih besar dari ambang hijau.");
                return;
              }
              saveSettings.mutate({ greenHours: g, yellowHours: y, durationWarnMinutes: d });
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {saveSettings.isPending ? "Mencatat…" : "Catat permintaan perubahan"}
          </button>
        </div>
        {failedAfterRetry ? (
          <p className="mt-3 text-xs font-semibold text-[var(--rose)]" role="alert">
            Coba ulang otomatis terakhir juga gagal ({fmtDateTimeId(failedAfterRetry.at)}) — badge kesegaran merah sampai ada refresh yang berhasil.
          </p>
        ) : null}
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Kunci API &amp; sinkron ulang</h3>
      <div className={`mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ${keyWarn ? "ring-2 ring-[var(--amber)]" : "ring-[var(--border)]"}`}>
        <p className="text-sm font-semibold text-[var(--text)]">
          Key Garmin kedaluwarsa: {keyInfo.expiryDate ? fmtDateFull(keyInfo.expiryDate) : "belum diatur"}
          {keyInfo.daysRemaining != null ? <span className={keyWarn ? "text-[var(--amber)]" : "text-[var(--dim)]"}> · sisa {nf.format(keyInfo.daysRemaining)} hari</span> : null}
        </p>
        {keyWarn ? (
          <p className="mt-1 text-xs font-semibold text-[var(--amber)]" role="alert">
            {keyInfo.daysRemaining != null && keyInfo.daysRemaining < 0
              ? "Key SUDAH kedaluwarsa — sinkron akan gagal dengan HTTP 401. Buat key baru di Garmin Connect lalu sampaikan ke Muse agar disimpan di penyimpanan kredensial."
              : "Key kedaluwarsa dalam ≤ 14 hari — segera buat key baru di Garmin Connect dan sampaikan ke Muse sebelum sinkron mulai gagal."}
          </p>
        ) : null}
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Key tersimpan di penyimpanan kredensial Muse (tidak dipindah, tidak pernah tampil di UI/log/data mentah). Token akses 24 jam diminta baru di setiap sinkron; error 401/403/429/5xx ditangani pipeline dengan pesan Bahasa Indonesia dan retry terbatas.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-[var(--text)]">
            Tanggal kedaluwarsa key
            <input
              {...FIELDS.setKeyExpiryDate.date}
              type="date"
              aria-label="Tanggal kedaluwarsa key Garmin"
              value={keyDate || keyInfo.expiryDate || ""}
              onChange={(e) => setKeyDate(e.target.value)}
              className="mt-1 block rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Simpan tanggal kedaluwarsa key dan selaraskan ke pipeline"
            disabled={saveKeyDate.isPending || !(keyDate || keyInfo.expiryDate)}
            onClick={() => {
              const d = keyDate || keyInfo.expiryDate;
              if (d) saveKeyDate.mutate(d);
            }}
            className="rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {saveKeyDate.isPending ? "Menyimpan…" : "Simpan tanggal"}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-3">
          <label className="text-xs font-medium text-[var(--text)]">
            Sinkron ulang N hari terakhir
            <input
              {...FIELDS.resyncRecentDays.days}
              type="number"
              inputMode="numeric"
              aria-label="Jumlah hari untuk sinkron ulang"
              value={resyncDays}
              onChange={(e) => setResyncDays(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Sinkron ulang N hari terakhir untuk menangkap data yang diperbarui Garmin belakangan"
            disabled={resync.isPending}
            onClick={() => {
              const n = Math.min(31, Math.max(1, Math.round(Number(resyncDays) || 3)));
              setResyncDays(String(n));
              resync.mutate(n);
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {resync.isPending ? "Meminta…" : "Sinkron ulang"}
          </button>
          <p className="text-2xs leading-relaxed text-[var(--dim)]">Menangkap data yang diperbarui Garmin belakangan (mis. tidur atau variasi detak jantung yang dikoreksi). Data yang sama tidak akan tersimpan ganda; versi lama tetap tersimpan sebagai riwayat.</p>
        </div>
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Penyimpanan snapshot</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Jalur simpan aman (Step 0.4b): agen hanya mengirim referensi kecil (nomor sync, hash SHA-256, ukuran byte) dari sync_status.json — Space membaca sendiri berkas snapshot.json dan menyimpan HANYA bila hash yang dihitung ulang di sisi Space cocok persis dengan hash pipeline. Isi payload tidak lagi melewati output model. Setiap percobaan tercatat di sini (20 terakhir); simpanan yang ditolak tidak mengubah snapshot lama sama sekali.
      </p>
      {saveRecords.length ? (
        <ul className="mt-3 space-y-2">
          {saveRecords.map((s, i) => (
            <li key={`save-record-${i}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-black ${s.rejected ? "bg-[var(--rose)]" : "bg-[var(--lime)]"}`}>{s.rejected ? "DITOLAK" : "TERVERIFIKASI"}</span>
                <p className="text-xs font-semibold text-[var(--text)]">Sync {s.syncId ?? "—"} · {(s.payloadBytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB · durasi simpan {fmtDurationMs(s.saveDurationMs)}</p>
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                {fmtDateTimeId(s.at)} · {s.payloadBytes.toLocaleString("id-ID")} byte
                {s.expectedSha256 ? ` · hash pipeline ${s.expectedSha256.slice(0, 16)}…` : ""}
                {s.receivedSha256 ? ` · hash diterima ${s.receivedSha256.slice(0, 16)}…` : ""}
              </p>
              {s.prunedRows ? (
                <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                  Baris basi terpangkas (di luar jendela snapshot): harian {s.prunedRows.daily_health} · aktivitas {s.prunedRows.activities} · detail aktivitas {s.prunedRows.activity_details}
                </p>
              ) : null}
              {s.rejected && s.reason ? <p className="mt-1 text-xs leading-relaxed text-[var(--rose)]" role="alert">Alasan penolakan: {s.reason} — snapshot lama tetap dipakai.</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Belum ada catatan simpan sejak jalur baru aktif — catatan pertama muncul pada refresh berikutnya.</p>
      )}
      </DiagAccordion>
    </section>
  );
}

// ---------- Step 0.6a: halaman Pengaturan (config terpusat, pola agen) ----------
// Nilai yang tampil adalah blok config dari snapshot terakhir (diterbitkan
// pipeline dari config.json — satu-satunya sumber kebenaran, D5 v2/D26).
// Tombol Simpan TIDAK menulis config langsung: ia mencatat permintaan yang
// menunggu (saveSettings) lalu memicu refresh — agen mengeksekusi
// permintaan itu lewat config_store.py (gerbang expected_version) sebelum
// menjalankan sync.py, dan snapshot baru menerbitkan nilai barunya.
type SaveSettingsPayload = ApiRequest<typeof api, "saveSettings">;
type SettingsChangesInput = SaveSettingsPayload["changes"];

function parseIdNumber(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
function fmtIdNumber(v: number | null | undefined): string {
  if (v == null) return "";
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

// ---------- Patch v0.10.2: Jalur Chat Kilat (Direct Gemini API) ----------
// Kunci API Gemini milik pengguna disimpan HANYA di localStorage
// peramban ini — tidak pernah dikirim ke action Space mana pun, tidak
// disimpan di database/snapshot/workspace, dan tidak dicatat log.
// Alur pengaturan server (config terpusat) tetap bebas kunci.
function GeminiKeySection() {
  const [savedKey, setSavedKey] = useState<string | null>(() => readGeminiApiKey(window.localStorage));
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  // Perbaikan bug "tidak bisa paste": kolom type="password" di dalam
  // webview/iframe aplikasi sering tidak memunculkan menu Tempel saat
  // tekan-lama dan sebagian keyboard menolak paste ke kolom password.
  // Karena itu kolom ini bisa ditampilkan sebagai teks biasa (toggle
  // mata), punya handler onPaste eksplisit, dan tombol "Tempel" yang
  // membaca clipboard langsung.
  const [showKey, setShowKey] = useState(false);
  const keyInputRef = useRef<HTMLInputElement | null>(null);
  const handleKeyPaste = (e: ReactClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData?.getData("text") ?? "";
    if (!text) return;
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? start;
    setDraft(draft.slice(0, start) + text + draft.slice(end));
  };
  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setNote("Clipboard kosong — salin dulu kunci API Gemini dari Google AI Studio, lalu tekan Tempel lagi.");
        return;
      }
      setDraft(text.trim());
      setNote("Kunci ditempel dari clipboard. Tekan \"Simpan kunci\" untuk menyimpannya di peramban ini.");
      keyInputRef.current?.focus();
    } catch {
      setShowKey(true);
      setNote("Peramban menolak membaca clipboard secara langsung. Kolom kunci sudah ditampilkan sebagai teks biasa — tekan lama kolomnya, lalu pilih Tempel.");
      keyInputRef.current?.focus();
    }
  };
  // Patch v0.10.2b: pengaturan model/base URL/pencarian web/level
  // berpikir — semuanya localStorage peramban ini saja, aturan keamanan
  // yang sama persis dengan kunci (tidak pernah ke server/snapshot).
  const [settings, setSettings] = useState<GeminiDirectSettings>(() => readGeminiDirectSettings(window.localStorage));
  const [customDraft, setCustomDraft] = useState<string>(() => readGeminiDirectSettings(window.localStorage).customModelId);
  const [baseUrlDraft, setBaseUrlDraft] = useState<string>(() => window.localStorage.getItem(GEMINI_BASE_URL_STORAGE_KEY) ?? "");
  const refreshSettings = () => setSettings(readGeminiDirectSettings(window.localStorage));
  const saveKey = () => {
    const t = draft.trim();
    if (!t) {
      setNote("Tempel kunci API Gemini dulu — atau biarkan kosong untuk tetap memakai jalur AI bawaan.");
      return;
    }
    saveGeminiApiKey(window.localStorage, t);
    setSavedKey(readGeminiApiKey(window.localStorage));
    setDraft("");
    setNote("Kunci tersimpan di peramban ini. Tanya AI sekarang memakai jalur kilat langsung ke Google Gemini.");
  };
  const removeKey = () => {
    removeGeminiApiKey(window.localStorage);
    setSavedKey(null);
    setNote("Kunci dihapus dari peramban ini. Tanya AI kembali ke jalur AI bawaan.");
  };
  const changeModelSelection = (selection: string) => {
    saveGeminiModelSelection(window.localStorage, selection, customDraft);
    refreshSettings();
  };
  const changeCustomModel = (value: string) => {
    setCustomDraft(value);
    saveGeminiModelSelection(window.localStorage, settings.selection, value);
    refreshSettings();
  };
  const changeBaseUrl = (value: string) => {
    setBaseUrlDraft(value);
    saveGeminiBaseUrl(window.localStorage, value);
    refreshSettings();
  };
  const changeWebSearch = (enabled: boolean) => {
    saveGeminiWebSearch(window.localStorage, enabled);
    refreshSettings();
  };
  const changeThinking = (level: GeminiThinkingLevel) => {
    saveGeminiThinkingLevel(window.localStorage, level);
    refreshSettings();
  };
  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
        <Zap size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Jalur Chat Kilat (Direct Gemini API)
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Opsional: dengan kunci API Gemini milikmu sendiri, Tanya AI mengirim konteks data ringkas yang sama <strong className="text-[var(--text)]">langsung dari peramban ini ke Google Gemini</strong> (streaming kata demi kata + pencarian Google adaptif bila aktif) — tanpa perantara server Space. Kunci hanya disimpan di localStorage peramban ini dan tidak pernah meninggalkan peramban kecuali ke Google; kunci tidak pernah dikirim ke action Space, database, snapshot, atau log. Bila jalur langsung gagal (jaringan/kuota), chat otomatis kembali ke jalur AI bawaan — Tanya AI memberi tahu pengalihan itu dan menandai jawabannya &ldquo;via jalur bawaan&rdquo;, sedangkan jawaban jalur kilat bertanda &ldquo;via Direct Gemini&rdquo;.
      </p>
      {/* v0.10.2c: lencana status jalur yang jelas (model yang sama
          dengan penanda persisten di bar kontrol Tanya AI). */}
      {(() => {
        const badge = chatRouteBadgeModel({ hasKey: savedKey != null, modelId: settings.modelId, thinkingLevel: settings.thinkingLevel });
        return (
          <p className="mt-3" role="status" aria-label={`Status jalur chat: ${badge.label}, ${badge.detail}`}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-medium text-[var(--text)] ring-1 ring-[var(--border)]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${badge.dotClass}`} aria-hidden />
              <strong>{badge.label}</strong>
              <span aria-hidden>·</span>
              <span className="text-[var(--dim)]">{badge.detail}</span>
            </span>
          </p>
        );
      })()}
      <label className="mt-3 block text-xs font-medium text-[var(--text)]">
        Kunci API Gemini
        <span className="mt-1 flex gap-2">
          <input
            ref={keyInputRef}
            type={showKey ? "text" : "password"}
            autoComplete="off"
            aria-label="Kunci API Gemini pribadi — disimpan hanya di peramban ini"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={handleKeyPaste}
            placeholder={savedKey ? "Tempel kunci baru untuk mengganti" : "Tempel kunci API Gemini"}
            className="block min-h-[44px] min-w-0 flex-1 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
          <button
            type="button"
            aria-label="Tempel kunci API Gemini dari clipboard"
            onClick={pasteFromClipboard}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            <ClipboardPaste size={16} strokeWidth={1.5} aria-hidden /> Tempel
          </button>
          <button
            type="button"
            aria-label={showKey ? "Sembunyikan kunci API Gemini yang sedang diketik" : "Tampilkan kunci API Gemini yang sedang diketik"}
            aria-pressed={showKey}
            onClick={() => setShowKey((v) => !v)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {showKey ? <EyeOff size={16} strokeWidth={1.5} aria-hidden /> : <Eye size={16} strokeWidth={1.5} aria-hidden />}
          </button>
        </span>
      </label>
      <p className="mt-1 text-2xs text-[var(--dim)]">Salin kunci dari Google AI Studio, lalu tekan tombol Tempel — atau tekan lama kolomnya dan pilih Tempel. Ikon mata menampilkan kunci sebagai teks biasa bila menu Tempel tidak muncul.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label="Simpan kunci API Gemini di peramban ini"
          onClick={saveKey}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#0f172a]"
        >
          Simpan kunci
        </button>
        {savedKey ? (
          <button
            type="button"
            aria-label="Hapus kunci API Gemini dari peramban ini"
            onClick={removeKey}
            className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            Hapus kunci
          </button>
        ) : null}
      </div>
      {note ? <p className="mt-2 text-xs text-[var(--dim)]" role="status">{note}</p> : null}

      {/* Patch v0.10.2b: model, base URL, pencarian web & level berpikir
          jalur kilat — semua tersimpan hanya di localStorage peramban
          ini, sama seperti kunci di atas. */}
      <div className="mt-4 border-t border-[var(--border)] pt-4">
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          Pengaturan model di bawah juga tersimpan <strong className="text-[var(--text)]">hanya di localStorage peramban ini</strong> — tidak pernah dikirim ke action Space, database, atau snapshot.
        </p>
        <label className="mt-3 block text-xs font-medium text-[var(--text)]">
          Model Gemini
          <select
            aria-label="Model Gemini untuk jalur chat kilat"
            value={settings.selection}
            onChange={(e) => changeModelSelection(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {GEMINI_MODEL_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
            <option value={GEMINI_CUSTOM_MODEL_VALUE}>Custom (Model ID lain)</option>
          </select>
        </label>
        {settings.selection === GEMINI_CUSTOM_MODEL_VALUE ? (
          <label className="mt-3 block text-xs font-medium text-[var(--text)]">
            Model ID custom
            <input
              type="text"
              autoComplete="off"
              aria-label="Model ID Gemini custom untuk jalur chat kilat"
              value={customDraft}
              onChange={(e) => changeCustomModel(e.target.value)}
              placeholder="cth. gemini-4-hydrogen"
              className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
        ) : null}
        <label className="mt-3 block text-xs font-medium text-[var(--text)]">
          Base URL API (opsional)
          <input
            type="text"
            autoComplete="off"
            aria-label="Base URL API Gemini untuk jalur chat kilat"
            value={baseUrlDraft}
            onChange={(e) => changeBaseUrl(e.target.value)}
            placeholder={GEMINI_DEFAULT_BASE_URL}
            className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
        </label>
        <p className="mt-1 text-xs text-[var(--dim)]">Kosongkan untuk memakai base URL bawaan Google. URL permintaan: {buildGeminiDirectUrl(settings.baseUrl, settings.modelId)}</p>
        {!geminiDirectHostAllowed(settings.baseUrl) ? (
          <p className="mt-1 text-xs font-medium text-[var(--amber)]" role="note">Base URL ini bukan alamat Google resmi, jadi jalur chat kilat tidak akan mengirim kunci API dan data kesehatanmu ke sana — pertanyaan akan dijawab lewat jalur bawaan.</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
            <input
              type="checkbox"
              aria-label="Aktifkan pencarian web Google pada jalur chat kilat"
              checked={settings.webSearch}
              onChange={(e) => changeWebSearch(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
            Pencarian web Google (tools google_search)
          </label>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text)]">
            Level berpikir
            <ThinkingLevelControl level={settings.thinkingLevel} onChange={changeThinking} />
          </span>
        </div>
      </div>
    </div>
  );
}

function SettingsPanel({ config, settingsRequest, baselines }: { config: DashConfig | null; settingsRequest: SettingsRequest; baselines?: Baselines | null }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hrMaks, setHrMaks] = useState("");
  const [tidurJam, setTidurJam] = useState("");
  const [cakupanPct, setCakupanPct] = useState("");
  const [standarJam, setStandarJam] = useState("");
  const [parsialJam, setParsialJam] = useState("");
  const [konfirmasiJam, setKonfirmasiJam] = useState("");
  const [deviasiJam, setDeviasiJam] = useState("");
  const [toleransiMenit, setToleransiMenit] = useState("");
  const [hijauJam, setHijauJam] = useState("");
  const [kuningJam, setKuningJam] = useState("");
  const [durWarnMenit, setDurWarnMenit] = useState("");
  const [keyDate, setKeyDate] = useState("");
  // Step v1.0: potret nilai awal formulir (dari config versi yang sama)
  // untuk menentukan tombol Simpan Perubahan hanya tampil saat berubah.
  const [initial, setInitial] = useState<Record<string, string> | null>(null);

  // Isi formulir dari config setiap kali VERSI config berubah (muatan
  // pertama, atau snapshot baru sesudah permintaan diterapkan).
  const configVersion = config?.version ?? null;
  useEffect(() => {
    if (!config) return;
    setHrMaks(config.pribadi.hrMaks != null ? String(config.pribadi.hrMaks) : "");
    setTidurJam(fmtIdNumber(config.pribadi.kebutuhanTidurJam));
    setCakupanPct(fmtIdNumber(Math.round(config.kelengkapan.siang_penuh_cakupan * 1000) / 10));
    setStandarJam(fmtIdNumber(config.kelengkapan.siang_standar_jam));
    setParsialJam(fmtIdNumber(config.kelengkapan.siang_parsial_jam));
    setKonfirmasiJam(fmtIdNumber(config.kelengkapan.konfirmasi_tidur_jam));
    setDeviasiJam(fmtIdNumber(config.kelengkapan.deviasi_pola_jam));
    setToleransiMenit(fmtIdNumber(config.kelengkapan.toleransi_proksi_menit));
    setHijauJam(String(config.kesegaran.hijauJam));
    setKuningJam(String(config.kesegaran.kuningJam));
    setDurWarnMenit(String(config.kesegaran.durasiWarnMenit));
    setKeyDate(config.keyExpiryDate);
    setInitial({
      hrMaks: config.pribadi.hrMaks != null ? String(config.pribadi.hrMaks) : "",
      tidurJam: fmtIdNumber(config.pribadi.kebutuhanTidurJam),
      cakupanPct: fmtIdNumber(Math.round(config.kelengkapan.siang_penuh_cakupan * 1000) / 10),
      standarJam: fmtIdNumber(config.kelengkapan.siang_standar_jam),
      parsialJam: fmtIdNumber(config.kelengkapan.siang_parsial_jam),
      konfirmasiJam: fmtIdNumber(config.kelengkapan.konfirmasi_tidur_jam),
      deviasiJam: fmtIdNumber(config.kelengkapan.deviasi_pola_jam),
      toleransiMenit: fmtIdNumber(config.kelengkapan.toleransi_proksi_menit),
      hijauJam: String(config.kesegaran.hijauJam),
      kuningJam: String(config.kesegaran.kuningJam),
      durWarnMenit: String(config.kesegaran.durasiWarnMenit),
      keyDate: config.keyExpiryDate,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configVersion]);

  const refresh = useMutation({
    mutationFn: async () => await api.refreshFromGarmin({}),
    onSuccess: (data) => {
      // Cabang spawned: segarkan Diagnostik + status sinkron seketika
      // (perbaikan hantu status 2026-12-03, butir 3 — sama seperti
      // tombol Perbarui di header).
      if (data.taskId) {
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
      }
    },
    onError: () => setNotice("Permintaan tersimpan, tetapi sinkron tidak bisa dimulai sekarang — permintaan akan dieksekusi agen pada sinkron manual berikutnya."),
  });
  const afterSaved = (pesan: string) => {
    setNotice(pesan);
    setFormError(null);
    setConfirmReset(false);
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    refresh.mutate();
  };
  const save = useMutation({
    mutationFn: async (payload: SaveSettingsPayload) => await api.saveSettings(payload),
    onSuccess: () => afterSaved("Permintaan pengaturan tersimpan (status: menunggu). Sinkron dimulai — agen menerapkannya lewat config terpusat sebelum menarik data, lalu snapshot baru menerbitkan nilai barunya di halaman ini."),
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal disimpan — coba lagi sebentar lagi."),
  });
  const reset = useMutation({
    mutationFn: async () => await api.resetSettings({}),
    onSuccess: () => afterSaved("Permintaan kembalikan default tersimpan (status: menunggu). Sinkron dimulai — agen menjalankannya lewat config terpusat (reset aman, kalibrasi dipertahankan), lalu snapshot baru menerbitkan nilai defaultnya."),
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan reset gagal disimpan — coba lagi sebentar lagi."),
  });

  const pending = settingsRequest?.status === "menunggu";
  const currentValues: Record<string, string> = { hrMaks, tidurJam, cakupanPct, standarJam, parsialJam, konfirmasiJam, deviasiJam, toleransiMenit, hijauJam, kuningJam, durWarnMenit, keyDate };
  const dirty = initial != null && Object.keys(currentValues).some((k) => currentValues[k] !== initial[k]);

  const submit = () => {
    if (!config) return;
    setFormError(null);
    let err: string | null = null;
    const reqNum = (raw: string, label: string, min: number, max: number): number => {
      const n = parseIdNumber(raw);
      if (n == null || n < min || n > max) {
        err = `${label} harus berupa angka antara ${fmtIdNumber(min)} dan ${fmtIdNumber(max)}.`;
        return NaN;
      }
      return n;
    };
    const changes: SettingsChangesInput = {};
    // Pribadi
    const hrParsed = hrMaks.trim() === "" ? null : parseIdNumber(hrMaks);
    if (hrMaks.trim() !== "" && (hrParsed == null || hrParsed < 30 || hrParsed > 250)) {
      setFormError("HR maks pribadi harus berupa angka 30–250, atau kosongkan untuk memakai acuan otomatis dari aktivitas lari.");
      return;
    }
    if (hrParsed !== config.pribadi.hrMaks) (changes.pribadi ??= {}).hrMaks = hrParsed;
    const tidur = reqNum(tidurJam, "Kebutuhan tidur dasar", 3, 16);
    if (err) { setFormError(err); return; }
    if (tidur !== config.pribadi.kebutuhanTidurJam) (changes.pribadi ??= {}).kebutuhanTidurJam = tidur;
    // Kelengkapan
    const cakPct = reqNum(cakupanPct, "Cakupan PENUH", 50, 100);
    if (err) { setFormError(err); return; }
    const cakVal = Math.round((cakPct / 100) * 1000) / 1000;
    if (Math.abs(cakVal - config.kelengkapan.siang_penuh_cakupan) > 1e-9) (changes.kelengkapan ??= {}).siang_penuh_cakupan = cakVal;
    const standar = reqNum(standarJam, "Ambang standar", 0, 24);
    const parsial = reqNum(parsialJam, "Ambang parsial", 0, 24);
    const konfirmasi = reqNum(konfirmasiJam, "Konfirmasi tidur", 0, 24);
    const deviasi = reqNum(deviasiJam, "Deviasi pola", 0, 24);
    const toleransi = reqNum(toleransiMenit, "Toleransi proksi", 0, 600);
    if (err) { setFormError(err); return; }
    if (standar !== config.kelengkapan.siang_standar_jam) (changes.kelengkapan ??= {}).siang_standar_jam = standar;
    if (parsial !== config.kelengkapan.siang_parsial_jam) (changes.kelengkapan ??= {}).siang_parsial_jam = parsial;
    if (konfirmasi !== config.kelengkapan.konfirmasi_tidur_jam) (changes.kelengkapan ??= {}).konfirmasi_tidur_jam = konfirmasi;
    if (deviasi !== config.kelengkapan.deviasi_pola_jam) (changes.kelengkapan ??= {}).deviasi_pola_jam = deviasi;
    if (toleransi !== config.kelengkapan.toleransi_proksi_menit) (changes.kelengkapan ??= {}).toleransi_proksi_menit = toleransi;
    // Kesegaran
    const hijau = Math.round(reqNum(hijauJam, "Ambang hijau", 1, 72));
    const kuning = Math.round(reqNum(kuningJam, "Ambang kuning", 2, 336));
    const durWarn = Math.round(reqNum(durWarnMenit, "WARN durasi", 1, 120));
    if (err) { setFormError(err); return; }
    if (kuning <= hijau) { setFormError("Ambang kuning harus lebih besar dari ambang hijau."); return; }
    if (hijau !== config.kesegaran.hijauJam) (changes.kesegaran ??= {}).hijauJam = hijau;
    if (kuning !== config.kesegaran.kuningJam) (changes.kesegaran ??= {}).kuningJam = kuning;
    if (durWarn !== config.kesegaran.durasiWarnMenit) (changes.kesegaran ??= {}).durasiWarnMenit = durWarn;
    // Tanggal kedaluwarsa key
    if (keyDate !== config.keyExpiryDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(keyDate)) { setFormError("Tanggal kedaluwarsa key tidak valid."); return; }
      changes.keyExpiryDate = keyDate;
    }
    if (Object.keys(changes).length === 0) {
      setFormError("Belum ada nilai yang berubah dari config saat ini — ubah minimal satu nilai dulu.");
      return;
    }
    save.mutate({ changes, expectedVersion: config.version });
  };

  const inputCls = "mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-right text-sm text-[var(--text)] tabular-nums ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";

  return (
    <section aria-label="Pengaturan config terpusat" className="mx-auto mt-4 w-full max-w-2xl">
      <h2 className={SECTION_TITLE_CLASS}>Pengaturan</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Semua ambang &amp; label Garmin dibaca dari satu config terpusat milik pipeline. Menyimpan di sini mencatat <strong className="text-[var(--text)]">permintaan perubahan</strong> — agen menerapkannya lewat jalur config berversi pada sinkron berikutnya, lalu snapshot baru menerbitkan nilai barunya. Angka desimal boleh ditulis dengan koma (mis. 7,5).
      </p>

      {settingsRequest ? (
        <div className={`mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ${settingsRequest.status === "ditolak" ? "ring-[var(--rose)]" : "ring-[var(--border)]"}`} role="status" aria-label="Status permintaan pengaturan terakhir">
          <p className="text-sm text-[var(--text)]">
            Permintaan terakhir ({settingsRequest.kind === "reset" ? "kembalikan default" : "perubahan nilai"}, dibuat {fmtDateTimeId(settingsRequest.createdAt)}):{" "}
            <strong>{settingsRequest.status === "menunggu" ? "menunggu dieksekusi agen pada refresh berikutnya" : settingsRequest.status}</strong>
          </p>
          {settingsRequest.message ? (
            <p className={`mt-1 text-xs leading-relaxed ${settingsRequest.status === "ditolak" ? "font-medium text-[var(--rose)]" : "text-[var(--dim)]"}`}>{settingsRequest.message}</p>
          ) : null}
          {pending ? (
            <p className="mt-1 text-xs text-[var(--dim)]">Tombol Simpan nonaktif selama permintaan ini menunggu — satu permintaan pada satu waktu agar gerbang versi config tidak saling menabrak.</p>
          ) : null}
        </div>
      ) : null}

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}

      {!config ? (
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <p className="text-sm font-semibold text-[var(--text)]">Blok config belum tersedia</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Snapshot terakhir belum membawa blok config dari pipeline, jadi belum ada nilai yang bisa ditampilkan atau diubah di sini. Label &amp; ambang sementara memakai fallback standar Garmin. Halaman ini terisi otomatis setelah sinkron pertama yang menerbitkan blok config.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Kalibrasi Fisiologis</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Acuan pribadi dan ambang kelengkapan data yang dikalibrasi dari riwayatmu sendiri.</p>
            <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Pribadi</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                HR maks pribadi (bpm)
                <input type="text" inputMode="numeric" aria-label="HR maks pribadi dalam bpm, boleh kosong" value={hrMaks} onChange={(e) => setHrMaks(e.target.value)} disabled={pending} className={inputCls} placeholder="kosong = acuan otomatis" />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Kosongkan untuk memakai acuan otomatis (HR maks aktivitas lari tertinggi 180 hari terakhir).</span>
              </label>
              <label className={labelCls}>
                Kebutuhan tidur dasar (jam)
                <input type="text" inputMode="decimal" aria-label="Kebutuhan tidur dasar dalam jam" value={tidurJam} onChange={(e) => setTidurJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Ambang kelengkapan data</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                Siang PENUH — cakupan bangun ≥ (%)
                <input type="text" inputMode="decimal" aria-label="Cakupan siang PENUH dalam persen" value={cakupanPct} onChange={(e) => setCakupanPct(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Siang STANDAR — jam pakai ≥ (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang standar jam pakai siang dalam jam" value={standarJam} onChange={(e) => setStandarJam(e.target.value)} disabled={pending} className={inputCls} />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Nilai aktif saat ini adalah hasil kalibrasi — mengubahnya berarti menimpa ambang kalibrasi itu.</span>
              </label>
              <label className={labelCls}>
                Siang PARSIAL — jam pakai ≥ (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang parsial jam pakai siang dalam jam" value={parsialJam} onChange={(e) => setParsialJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Penanda tidur pendek — tidur &lt; (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang konfirmasi tidur pendek dalam jam" value={konfirmasiJam} onChange={(e) => setKonfirmasiJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Penanda deviasi pola — menyimpang &gt; (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang deviasi pola pemakaian dalam jam" value={deviasiJam} onChange={(e) => setDeviasiJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Toleransi selisih proksi (menit)
                <input type="text" inputMode="decimal" aria-label="Toleransi selisih proksi dalam menit" value={toleransiMenit} onChange={(e) => setToleransiMenit(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          </div>
          </div>

          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Mesin Baseline &amp; Analisis</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Ambang kesegaran badge dan mesin baseline pribadi 28 hari yang menilai setiap metrik terhadap kebiasaanmu.</p>
            <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Ambang kesegaran &amp; durasi</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className={labelCls}>
                Badge hijau ≤ (jam)
                <input type="text" inputMode="numeric" aria-label="Ambang hijau badge kesegaran dalam jam" value={hijauJam} onChange={(e) => setHijauJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Badge kuning ≤ (jam)
                <input type="text" inputMode="numeric" aria-label="Ambang kuning badge kesegaran dalam jam" value={kuningJam} onChange={(e) => setKuningJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                WARN durasi &gt; (menit)
                <input type="text" inputMode="numeric" aria-label="Ambang peringatan durasi sinkron dalam menit" value={durWarnMenit} onChange={(e) => setDurWarnMenit(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Mesin baseline pribadi (baca-saja)</h4>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Kebiasaan 28 hari terakhirmu dihitung otomatis setiap kali data diperbarui, dari pengaturan utama; hasilnya tampil di kartu-kartu utama sebagai rentang kebiasaanmu. Status tiap ukuran dari data terakhir yang tersimpan:</p>
            {baselines ? (
              <ul className="mt-2 space-y-1 text-xs">
                {Object.entries(baselines.metrik).map(([key, m]) => (
                  <li key={key} className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="font-medium text-[var(--text)]">{{ hrv: "Variasi detak jantung (HRV)", rhr: "Detak jantung istirahat", tidur: "Durasi Tidur", stres: "Stres Harian", respirasi: "Napas saat Tidur" }[key] ?? key}</span>
                    <span className="text-[var(--dim)]">{m.status === "aktif" ? `aktif · dari ${m.n ?? "—"} hari yang tercatat` : m.status === "kalibrasi" ? "masih mengumpulkan data — belum cukup" : "tidak tersedia"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[var(--dim)]">Blok baselines belum terbit di snapshot tersimpan.</p>
            )}
          </div>
          </div>

          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Status Konfigurasi &amp; Sistem</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Versi config terpusat, kedaluwarsa key Garmin, dan sinkron susulan pagi.</p>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Versi config</dt>
                <dd className="font-semibold text-[var(--text)] tabular-nums">{config.version}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Sumber perubahan</dt>
                <dd className="font-medium text-[var(--text)]">{config.source}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Diperbarui</dt>
                <dd className="font-medium text-[var(--text)] tabular-nums">{fmtDateTimeId(config.updatedAt)}</dd>
              </div>
              {config.reason ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--dim)]">Alasan</dt>
                  <dd className="text-right font-medium text-[var(--text)]">{config.reason}</dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                Tanggal kedaluwarsa key Garmin
                <input type="date" aria-label="Tanggal kedaluwarsa key Garmin" value={keyDate} onChange={(e) => setKeyDate(e.target.value)} disabled={pending} className={inputCls} />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Hanya tanggalnya — key-nya sendiri tidak pernah disimpan atau tampil di sini.</span>
              </label>
              <div className="text-xs leading-relaxed text-[var(--dim)]">
                <p className="font-medium text-[var(--text)]">Sinkron susulan pagi (baca-saja)</p>
                <p className="mt-1">Batas jam pagi: <strong className="text-[var(--text)]">{config.susulan.batasJamPagi} WIB</strong></p>
                <p>Interval antarpercobaan: <strong className="text-[var(--text)]">{config.susulan.intervalMenit} menit</strong></p>
                <p>Maks percobaan per hari: <strong className="text-[var(--text)]">{config.susulan.maksPercobaan}×</strong></p>
              </div>
            </div>
          </div>

          {formError ? <p className="text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}

          <div className="flex flex-wrap items-center gap-2">
            {dirty ? (
              <button
                type="button"
                aria-label="Simpan perubahan pengaturan sebagai permintaan ke config terpusat"
                disabled={pending || save.isPending}
                onClick={submit}
                className="min-h-[44px] rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {save.isPending ? "Menyimpan…" : "Simpan Perubahan"}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Kembalikan pengaturan ke nilai default"
              disabled={pending || reset.isPending}
              onClick={() => setConfirmReset(true)}
              className="rounded-full bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              Kembalikan default
            </button>
          </div>

          {confirmReset ? (
            <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--amber)]" role="alertdialog" aria-label="Konfirmasi kembalikan default">
              <p className="text-sm font-semibold text-[var(--text)]">Kembalikan semua nilai ke default?</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                Reset ini <strong className="text-[var(--text)]">aman</strong>: ambang kelengkapan hasil kalibrasi aktif <strong className="text-[var(--text)]">dipertahankan</strong> (termasuk standar {fmtIdNumber(config.kelengkapan.siang_standar_jam)} jam) dan tanggal kedaluwarsa key tidak berubah. Nilai lain — pribadi, kesegaran, dan kamus label — kembali ke default Garmin. Reset dijalankan agen lewat config terpusat pada sinkron berikutnya, bukan seketika.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label="Ya, kembalikan ke default lewat config terpusat"
                  disabled={reset.isPending}
                  onClick={() => reset.mutate()}
                  className="rounded-full bg-[var(--amber)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {reset.isPending ? "Mencatat…" : "Ya, kembalikan default"}
                </button>
                <button
                  type="button"
                  aria-label="Batalkan kembalikan default"
                  disabled={reset.isPending}
                  onClick={() => setConfirmReset(false)}
                  className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <GeminiKeySection />
    </section>
  );
}

// ---------- Step 0.9 (D36): tab Jurnal life_events ----------
// Daftar event tersimpan (dari blok lifeEvents snapshot — ditulis
// pipeline) + formulir permintaan BARU / HAPUS dengan pola agen yang
// sama seperti Pengaturan: formulir TIDAK menulis data langsung,
// melainkan mencatat permintaan lewat markLifeEventRequest; agen
// menerapkannya lewat CLI life_events.py pada sinkron berikutnya.
// Step v1.0 (zero-emoji): ikon preset Jurnal garis tipis Lucide per id
// preset config (Thermometer Sakit, Plane Perjalanan, CircleDot Tenis
// malam, Coffee Kafein sore, Utensils Makan larut, Laptop Kerja larut,
// Sun Tidur siang, Smile Perasaan pagi, FileText Catatan bebas).
function lifeEventPresetIcon(id: string): React.ReactNode {
  const props = { size: 14, strokeWidth: 1.75 } as const;
  switch (id) {
    case "sakit": return <Thermometer {...props} />;
    case "perjalanan": return <Plane {...props} />;
    case "tenis_malam": return <CircleDot {...props} />;
    case "kafein_sore": return <Coffee {...props} />;
    case "makan_larut": return <Utensils {...props} />;
    case "kerja_larut": return <Laptop {...props} />;
    case "tidur_siang": return <Sun {...props} />;
    case "perasaan_pagi": return <Smile {...props} />;
    case "peristiwa_emosi": return <Heart {...props} />;
    case "obat_suplemen": return <Pill {...props} />;
    case "lingkungan": return <CloudSun {...props} />;
    case "sosial": return <Users {...props} />;
    default: return <FileText {...props} />;
  }
}

// ---------- Step 0.10 (B8): panel Catatan Medis ----------
// Rekam medis MCU/lab dari blok snapshot `healthRecords` + alur
// permintaan aman dengan KONFIRMASI WAJIB (pola D36): Space tidak
// menulis langsung — draf (manual atau tempel teks lab) selalu mampir
// di kartu pratinjau yang dapat disunting, dan hanya terkirim lewat
// markHealthRecordRequest setelah tombol "Konfirmasi & Simpan ke Rekam
// Medis" ditekan. Server menolak payload tanpa confirmed === true.
type HealthRecordsData = Dash["healthRecords"];
type HealthRecordRow = NonNullable<HealthRecordsData>["records"][number];
type HealthRecordRequestRow = Dash["healthRecordRequests"][number];
interface MedDraftRow {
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
const emptyMedDraft = (): MedDraftRow => ({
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

function MedicalRecordsPanel({ healthRecords, requests }: { healthRecords: HealthRecordsData; requests: Dash["healthRecordRequests"] }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [manual, setManual] = useState<MedDraftRow>(() => emptyMedDraft());
  const [pasteText, setPasteText] = useState("");
  const [draft, setDraft] = useState<MedDraftRow[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
  };
  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markHealthRecordRequest">) => await api.markHealthRecordRequest(payload),
    onSuccess: (_res, payload) => {
      setNotice(payload.type === "hapus"
        ? "Permintaan hapus dicatat — akan diterapkan agen pada sinkron berikutnya."
        : "Permintaan rekam medis dicatat — akan diterapkan agen pada sinkron berikutnya, lalu catatan terbit di sini setelah snapshot baru tersimpan.");
      setFormError(null);
      setDraft([]);
      setConfirmDeleteId(null);
      invalidate();
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });
  const draftFromText = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "draftLabRecords">) => await api.draftLabRecords(payload),
    onSuccess: (res) => {
      if (res.records.length === 0) {
        setFormError("Tidak ada baris parameter yang terbaca dari teks itu. Coba format 'Parameter: nilai satuan (rujukan min - maks)' per baris.");
        return;
      }
      setFormError(null);
      setDraft(res.records.map((r) => ({
        tanggal: r.tanggal,
        kategori: r.kategori ?? "Hasil Lab",
        parameter: r.parameter,
        nilaiAngka: r.nilaiAngka != null ? String(r.nilaiAngka) : "",
        nilaiTeks: r.nilaiTeks ?? "",
        satuan: r.satuan ?? "",
        rujukanMin: r.rujukanMin != null ? String(r.rujukanMin) : "",
        rujukanMaks: r.rujukanMaks != null ? String(r.rujukanMaks) : "",
        catatan: r.catatan ?? "",
      })));
      setNotice(`Draf ${res.records.length} baris terbaca dari teks — periksa & sunting di kartu pratinjau, lalu tekan "${HEALTH_RECORD_CONFIRM_LABEL}". Draf belum tersimpan.`);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Draf gagal dibuat — coba lagi sebentar lagi."),
  });

  const setDraftCell = (idx: number, key: keyof MedDraftRow, value: string) => {
    setDraft((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));
  };
  const addManualToDraft = () => {
    setFormError(null);
    if (!manual.parameter.trim()) {
      setFormError("Parameter wajib diisi pada formulir manual.");
      return;
    }
    if (!manual.nilaiAngka.trim() && !manual.nilaiTeks.trim()) {
      setFormError("Isi nilai angka atau nilai teks pada formulir manual.");
      return;
    }
    setDraft((prev) => [...prev, { ...manual, parameter: manual.parameter.trim() }]);
    setManual((m) => ({ ...emptyMedDraft(), tanggal: m.tanggal, kategori: m.kategori }));
    setNotice("Baris ditambahkan ke draf — periksa di kartu pratinjau di bawah, lalu konfirmasi untuk menyimpan.");
  };
  const confirmDraft = () => {
    setFormError(null);
    const records: ApiRequest<typeof api, "markHealthRecordRequest">["records"] = [];
    for (const [i, r] of draft.entries()) {
      const nilaiAngka = r.nilaiAngka.trim() ? parseIdNumber(r.nilaiAngka) : null;
      if (!r.parameter.trim()) {
        setFormError(`Baris draf ${i + 1}: parameter wajib diisi.`);
        return;
      }
      if (r.nilaiAngka.trim() && nilaiAngka == null) {
        setFormError(`Baris draf ${i + 1} (${r.parameter.trim()}): nilai angka tidak terbaca — gunakan format Indonesia, mis. 5,7.`);
        return;
      }
      if (nilaiAngka == null && !r.nilaiTeks.trim()) {
        setFormError(`Baris draf ${i + 1} (${r.parameter.trim()}): isi nilai angka atau nilai teks.`);
        return;
      }
      const rujukanMin = r.rujukanMin.trim() ? parseIdNumber(r.rujukanMin) : null;
      const rujukanMaks = r.rujukanMaks.trim() ? parseIdNumber(r.rujukanMaks) : null;
      records.push({
        tanggal: r.tanggal,
        kategori: r.kategori.trim() || "Hasil Lab",
        parameter: r.parameter.trim(),
        ...(nilaiAngka != null ? { nilaiAngka } : {}),
        ...(r.nilaiTeks.trim() ? { nilaiTeks: r.nilaiTeks.trim() } : {}),
        ...(r.satuan.trim() ? { satuan: r.satuan.trim() } : {}),
        ...(rujukanMin != null ? { rujukanMin } : {}),
        ...(rujukanMaks != null ? { rujukanMaks } : {}),
        ...(r.catatan.trim() ? { catatan: r.catatan.trim() } : {}),
      });
    }
    if (records.length === 0) {
      setFormError("Draf kosong — tambahkan baris lewat formulir manual atau tempel teks lab dulu.");
      return;
    }
    fileRequest.mutate({ type: "tambah", confirmed: true, records });
  };

  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";
  const records = healthRecords?.records ?? [];
  const ringkasan = healthRecords?.ringkasanLuarRujukan ?? [];
  const pending = requests.filter((r) => r.status === "menunggu");
  const riwayat = requests.filter((r) => r.status !== "menunggu").slice(0, 5);
  const requestLine = (r: HealthRecordRequestRow): string =>
    r.type === "hapus"
      ? `Hapus rekaman #${r.recordId ?? "—"}`
      : `Tambah ${r.records.length} baris: ${r.records.map((x) => x.parameter).join(", ")}`;

  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Panel catatan medis">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
        <Stethoscope size={16} strokeWidth={1.5} className="text-[var(--accent)]" aria-hidden />
        {HEALTH_RECORD_PANEL_TITLE}
        <FileCheck2 size={16} strokeWidth={1.5} className="text-[var(--dim)]" aria-hidden />
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Hasil MCU &amp; laboratorium tersimpan dari snapshot. Menambah atau menghapus di sini mencatat <strong className="text-[var(--text)]">permintaan terkonfirmasi</strong>: agen menerapkannya ke data pipeline pada sinkron berikutnya. Tidak ada yang tersimpan tanpa pratinjau &amp; konfirmasi eksplisit.
      </p>

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}
      {formError ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}

      {ringkasan.length > 0 ? (
        <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--amber)]">
          <p className="text-xs font-semibold text-[var(--text)]">Di luar rentang rujukan</p>
          <ul className="mt-1 space-y-0.5 text-xs text-[var(--dim)]">
            {ringkasan.map((r, i) => (
              <li key={i}>
                {r.parameter} · {fmtDateShort(r.tanggal)} · <strong className="text-[var(--text)]">{r.nilaiAngka != null ? r.nilaiAngka.toLocaleString("id-ID") : "—"}{r.satuan ? ` ${r.satuan}` : ""}</strong> · {healthRecordFlagMeta(r.flag).label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Rekam medis tersimpan</h4>
      {!healthRecords ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          Blok rekam medis belum terbit di snapshot tersimpan — catatan mulai tampil setelah sinkron pertama yang menerbitkan snapshot v7. Permintaan terkonfirmasi yang kamu catat lewat formulir di bawah tetap tersimpan dan akan diterapkan agen.
        </p>
      ) : records.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--dim)]">Belum ada rekam medis tersimpan. Tambahkan hasil MCU/lab lewat formulir manual atau tempel teks hasil lab di bawah.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {records.map((r: HealthRecordRow) => {
            const meta = healthRecordFlagMeta(r.flag);
            return (
              <li key={String(r.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text)]">
                  <strong>{r.parameter}</strong>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold ${meta.chipClass}`}>
                    {r.nilaiAngka != null ? r.nilaiAngka.toLocaleString("id-ID") : (r.nilaiTeks ?? "—")}{r.satuan ? ` ${r.satuan}` : ""} · {meta.label}
                  </span>
                  <span className="text-xs text-[var(--dim)]">{fmtDateShort(r.tanggal)} · {r.kategori}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-[var(--dim)]">
                  <span>
                    Rujukan: {r.rujukanMin != null || r.rujukanMaks != null
                      ? `${r.rujukanMin != null ? r.rujukanMin.toLocaleString("id-ID") : "—"} – ${r.rujukanMaks != null ? r.rujukanMaks.toLocaleString("id-ID") : "—"}${r.satuan ? ` ${r.satuan}` : ""}`
                      : "—"}
                  </span>
                  <span>· sumber: {r.sumber ?? "—"}</span>
                  {r.catatan ? <span>· {r.catatan}</span> : null}
                  {confirmDeleteId === r.id ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Ya, minta hapus rekaman ${r.parameter} tanggal ${fmtDateShort(r.tanggal)}`}
                        disabled={fileRequest.isPending}
                        onClick={() => fileRequest.mutate({ type: "hapus", confirmed: true, recordId: r.id })}
                        className="rounded-full bg-[var(--rose)] px-3 py-1 font-semibold text-white disabled:opacity-50"
                      >
                        Ya, minta hapus
                      </button>
                      <button
                        type="button"
                        aria-label="Batalkan permintaan hapus rekaman medis"
                        disabled={fileRequest.isPending}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Minta hapus rekaman ${r.parameter} tanggal ${fmtDateShort(r.tanggal)}`}
                      onClick={() => setConfirmDeleteId(r.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                    >
                      <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Minta hapus
                    </button>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {requests.length > 0 ? (
        <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]" aria-label="Permintaan rekam medis yang dicatat">
          <p className="text-xs font-semibold text-[var(--text)]">Permintaan rekam medis tercatat</p>
          {pending.length > 0 ? (
            <ul className="mt-1.5 space-y-1.5">
              {pending.map((r) => (
                <li key={r.id} className="rounded-lg bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                  {requestLine(r)}
                  <span className="block text-xs font-medium text-[var(--amber)]">Permintaan dicatat — akan diterapkan agen</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-[var(--dim)]">Tidak ada permintaan yang menunggu.</p>
          )}
          {riwayat.length > 0 ? (
            <ul className="mt-1.5 space-y-1 text-xs text-[var(--dim)]">
              {riwayat.map((r) => (
                <li key={r.id}>
                  {requestLine(r)} — <strong className={r.status === "ditolak" ? "text-[var(--rose)]" : "text-[var(--text)]"}>{r.status}</strong>
                  {r.message ? ` · ${r.message}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Entri manual</h4>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Tanggal pemeriksaan
          <input type="date" aria-label="Tanggal pemeriksaan rekam medis" value={manual.tanggal} onChange={(e) => setManual({ ...manual, tanggal: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Kategori
          <input type="text" aria-label="Kategori rekam medis" value={manual.kategori} onChange={(e) => setManual({ ...manual, kategori: e.target.value })} className={inputCls} maxLength={60} />
        </label>
        <label className={labelCls}>
          Parameter
          <input {...FIELDS.markHealthRecordRequest.records.parameter} type="text" aria-label="Parameter rekam medis" placeholder="mis. Kolesterol Total" value={manual.parameter} onChange={(e) => setManual({ ...manual, parameter: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Satuan
          <input {...FIELDS.markHealthRecordRequest.records.satuan} type="text" aria-label="Satuan rekam medis" placeholder="mis. mg/dL" value={manual.satuan} onChange={(e) => setManual({ ...manual, satuan: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Nilai angka
          <input {...FIELDS.markHealthRecordRequest.records.nilaiAngka} type="text" inputMode="decimal" aria-label="Nilai angka rekam medis" placeholder="mis. 210 atau 5,7" value={manual.nilaiAngka} onChange={(e) => setManual({ ...manual, nilaiAngka: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Nilai teks (bila bukan angka)
          <input {...FIELDS.markHealthRecordRequest.records.nilaiTeks} type="text" aria-label="Nilai teks rekam medis" placeholder="mis. Negatif" value={manual.nilaiTeks} onChange={(e) => setManual({ ...manual, nilaiTeks: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Rujukan minimum
          <input {...FIELDS.markHealthRecordRequest.records.rujukanMin} type="text" inputMode="decimal" aria-label="Rujukan minimum rekam medis" value={manual.rujukanMin} onChange={(e) => setManual({ ...manual, rujukanMin: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Rujukan maksimum
          <input {...FIELDS.markHealthRecordRequest.records.rujukanMaks} type="text" inputMode="decimal" aria-label="Rujukan maksimum rekam medis" value={manual.rujukanMaks} onChange={(e) => setManual({ ...manual, rujukanMaks: e.target.value })} className={inputCls} />
        </label>
        <label className={`${labelCls} sm:col-span-2`}>
          Catatan (opsional)
          <input {...FIELDS.markHealthRecordRequest.records.catatan} type="text" aria-label="Catatan rekam medis" value={manual.catatan} onChange={(e) => setManual({ ...manual, catatan: e.target.value })} className={inputCls} />
        </label>
      </div>
      <button
        type="button"
        aria-label="Tambah baris formulir manual ke draf rekam medis"
        onClick={addManualToDraft}
        className="mt-3 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
      >
        Tambah ke draf
      </button>

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Tempel teks hasil lab</h4>
      <label className={labelCls}>
        Teks hasil lab (satu parameter per baris)
        <textarea
          {...FIELDS.draftLabRecords.text}
          aria-label="Tempel teks hasil lab untuk dibuatkan draf"
          placeholder={"Kolesterol Total: 210 mg/dL (< 200)\nGula Darah Puasa: 95 mg/dL (70 - 110)\nHbA1c: 5,7 %"}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          rows={5}
          className={inputCls}
        />
      </label>
      <button
        type="button"
        aria-label="Buat draf terstruktur dari teks hasil lab yang ditempel"
        disabled={draftFromText.isPending || !pasteText.trim()}
        onClick={() => draftFromText.mutate({ text: pasteText })}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
      >
        <FileCheck2 size={14} strokeWidth={1.5} aria-hidden />
        {draftFromText.isPending ? "Membaca teks…" : "Buat draf dari teks"}
      </button>

      {draft.length > 0 ? (
        <div className="mt-4 rounded-lg bg-[var(--surface2)] p-3 ring-1 ring-[var(--accent)]" aria-label="Pratinjau draf rekam medis yang dapat disunting">
          <p className="text-sm font-semibold text-[var(--text)]">Pratinjau draf — periksa &amp; sunting sebelum menyimpan</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">Draf ini BELUM tersimpan. Baris hanya dicatat sebagai permintaan setelah kamu menekan tombol konfirmasi di bawah.</p>
          <div className="mt-3 space-y-3">
            {draft.map((r, i) => (
              <div key={i} className="rounded-lg bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--dim)]">Baris {i + 1}</p>
                  <button
                    type="button"
                    aria-label={`Hapus baris draf ${i + 1} (${r.parameter || "tanpa parameter"})`}
                    onClick={() => setDraft((prev) => prev.filter((_, j) => j !== i))}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                  >
                    <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Hapus baris
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className={labelCls}>
                    Tanggal
                    <input type="date" aria-label={`Tanggal baris draf ${i + 1}`} value={r.tanggal} onChange={(e) => setDraftCell(i, "tanggal", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Kategori
                    <input type="text" aria-label={`Kategori baris draf ${i + 1}`} value={r.kategori} onChange={(e) => setDraftCell(i, "kategori", e.target.value)} className={inputCls} maxLength={60} />
                  </label>
                  <label className={labelCls}>
                    Parameter
                    <input type="text" aria-label={`Parameter baris draf ${i + 1}`} value={r.parameter} onChange={(e) => setDraftCell(i, "parameter", e.target.value)} className={inputCls} maxLength={120} />
                  </label>
                  <label className={labelCls}>
                    Nilai angka
                    <input type="text" inputMode="decimal" aria-label={`Nilai angka baris draf ${i + 1}`} value={r.nilaiAngka} onChange={(e) => setDraftCell(i, "nilaiAngka", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Nilai teks
                    <input type="text" aria-label={`Nilai teks baris draf ${i + 1}`} value={r.nilaiTeks} onChange={(e) => setDraftCell(i, "nilaiTeks", e.target.value)} className={inputCls} maxLength={200} />
                  </label>
                  <label className={labelCls}>
                    Satuan
                    <input type="text" aria-label={`Satuan baris draf ${i + 1}`} value={r.satuan} onChange={(e) => setDraftCell(i, "satuan", e.target.value)} className={inputCls} maxLength={40} />
                  </label>
                  <label className={labelCls}>
                    Rujukan min
                    <input type="text" inputMode="decimal" aria-label={`Rujukan minimum baris draf ${i + 1}`} value={r.rujukanMin} onChange={(e) => setDraftCell(i, "rujukanMin", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Rujukan maks
                    <input type="text" inputMode="decimal" aria-label={`Rujukan maksimum baris draf ${i + 1}`} value={r.rujukanMaks} onChange={(e) => setDraftCell(i, "rujukanMaks", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Catatan
                    <input type="text" aria-label={`Catatan baris draf ${i + 1}`} value={r.catatan} onChange={(e) => setDraftCell(i, "catatan", e.target.value)} className={inputCls} maxLength={500} />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            aria-label="Konfirmasi dan simpan draf ke rekam medis sebagai permintaan"
            disabled={fileRequest.isPending}
            onClick={confirmDraft}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            <FileCheck2 size={16} strokeWidth={1.5} aria-hidden />
            {fileRequest.isPending ? "Mencatat…" : HEALTH_RECORD_CONFIRM_LABEL}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function JournalPanel({ lifeEvents, requests, config, healthRecords, healthRequests }: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; config: DashConfig | null; healthRecords: HealthRecordsData; healthRequests: Dash["healthRecordRequests"] }) {
  const queryClient = useQueryClient();
  const presets = lifeEventPresetsOf(config);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState(() => todayJakartaClient());
  const [tipe, setTipe] = useState(() => presets[0]?.id ?? "catatan_bebas");
  const [nilai, setNilai] = useState("");
  const [catatan, setCatatan] = useState("");
  const [kecualikan, setKecualikan] = useState(() => presets[0]?.kecualikanDefault ?? false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);
  // SI-39 (D167-G): label satu-ketuk — preset yang menunggu nilai
  // skala (perasaan_pagi) + struk hasil ketukan terakhir.
  const [quickScaleId, setQuickScaleId] = useState<string | null>(null);
  const [strukCepat, setStrukCepat] = useState<string | null>(null);

  const selectedPreset = presets.find((p) => p.id === tipe) ?? null;
  const berskala = selectedPreset != null && selectedPreset.skalaMin != null && selectedPreset.skalaMaks != null;

  const onTipeChange = (id: string) => {
    setTipe(id);
    const p = presets.find((x) => x.id === id);
    // Kotak centang mengikuti default preset tipe yang baru dipilih
    // (sakit → tercentang); user tetap bisa mengubahnya sebelum kirim.
    setKecualikan(p?.kecualikanDefault ?? false);
    setNilai("");
  };

  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: () => {
      setNotice("Permintaan dicatat — akan diterapkan agen pada sinkron berikutnya. Jurnal terbit di sini setelah snapshot baru tersimpan.");
      setFormError(null);
      setCatatan("");
      setNilai("");
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });

  const submit = () => {
    setFormError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      setFormError("Tanggal jurnal tidak valid.");
      return;
    }
    let nilaiAngka: number | undefined;
    if (berskala && selectedPreset) {
      const n = parseIdNumber(nilai);
      if (n == null || n < (selectedPreset.skalaMin ?? 1) || n > (selectedPreset.skalaMaks ?? 5)) {
        setFormError(`Nilai ${selectedPreset.label} wajib diisi antara ${selectedPreset.skalaMin} dan ${selectedPreset.skalaMaks}.`);
        return;
      }
      nilaiAngka = n;
    }
    fileRequest.mutate({
      kind: "tambah",
      tanggal,
      tipe,
      ...(nilaiAngka != null ? { nilaiAngka } : {}),
      ...(catatan.trim() ? { catatan: catatan.trim() } : {}),
      kecualikanBaseline: kecualikan,
    });
  };

  // SI-39: ketukan adalah konfirmasi eksplisit user — permintaan
  // tambah dicatat langsung dengan sumber ketuk_satu, status
  // terkonfirmasi, asal ketuk_satu, tanpa dialog tambahan.
  const quickTap = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      const p = presets.find((x) => x.id === payload.tipe);
      setStrukCepat(`Tercatat: ${p?.label ?? payload.tipe} · ${fmtTanggalLogger(payload.tanggal)}${payload.nilaiAngka != null ? ` · nilai ${payload.nilaiAngka}` : ""} — menunggu dieksekusi agen pada sinkron berikutnya.`);
      setFormError(null);
      setQuickScaleId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Label gagal dicatat — coba lagi sebentar lagi."),
  });
  const ketukPreset = (p: LifeEventPreset, nilaiAngka?: number) => {
    if (p.skalaMin != null && p.skalaMaks != null && nilaiAngka == null) {
      setQuickScaleId(p.id);
      return;
    }
    quickTap.mutate({
      kind: "tambah",
      tanggal: todayJakartaClient(),
      tipe: p.id,
      label: p.label,
      ...(loggerKelasUntukPreset(p.id) ? { kelas: loggerKelasUntukPreset(p.id) as string } : {}),
      sumber: "ketuk_satu",
      statusKonfirmasi: "terkonfirmasi",
      asalPemicu: "ketuk_satu",
      confirmed: true,
      ...(nilaiAngka != null ? { nilaiAngka } : {}),
      kecualikanBaseline: p.kecualikanDefault,
    });
  };

  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";

  // Kelompokkan event per tanggal, terbaru di atas.
  const byDate = new Map<string, LifeEvent[]>();
  for (const e of lifeEvents?.events ?? []) {
    const arr = byDate.get(e.tanggal) ?? [];
    arr.push(e);
    byDate.set(e.tanggal, arr);
  }
  const dateGroups = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const pending = requests.filter((r) => r.status === "menunggu");
  const riwayat = requests.filter((r) => r.status !== "menunggu").slice(0, 5);

  const requestLine = (r: LifeEventRequest): string =>
    r.kind === "hapus"
      ? `Hapus catatan #${r.targetId ?? r.eventId ?? "—"}`
      : r.kind === "edit"
        ? `Koreksi catatan #${r.targetId ?? "—"}${r.label ? ` → ${r.label}` : ""}${r.tanggal ? ` · ${r.tanggal}` : ""}`
        : r.kind === "tolak"
          ? `Tolak usulan ${r.label ?? r.tipe ?? "konteks"} · ${r.tanggal ?? "—"} — tidak ada yang tersimpan`
          : `${r.label ?? r.tipe ?? "Catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`;

  return (
    <section aria-label="Jurnal kejadian hidup" className="mx-auto mt-4 w-full max-w-3xl">
      <h2 className={SECTION_TITLE_CLASS}>Jurnal</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Catatan konteks harian yang tidak dimiliki Garmin — sakit, perjalanan, kafein sore, perasaan pagi, dan lainnya. Menyimpan di sini mencatat <strong className="text-[var(--text)]">permintaan</strong>: agen menerapkannya ke data pipeline pada sinkron berikutnya, lalu catatan terbit di bawah dan tanggalnya yang dikecualikan berhenti ikut membentuk baseline pribadi.
      </p>

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Catat cepat — satu ketuk untuk hari ini</h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Ketuk labelnya dan catatan hari ini langsung tercatat sebagai terkonfirmasi — tanpa isian. Untuk tanggal lain atau keterangan tambahan, pakai formulir di bawah.</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Label konteks satu ketuk untuk hari ini">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Catat cepat ${p.label} untuk hari ini`}
              disabled={quickTap.isPending}
              onClick={() => ketukPreset(p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              <span aria-hidden className="inline-flex text-[var(--accent)]">{lifeEventPresetIcon(p.id)}</span>
              {p.label}
            </button>
          ))}
        </div>
        {quickScaleId ? (() => {
          const p = presets.find((x) => x.id === quickScaleId);
          if (!p) return null;
          return (
            <div className="mt-2.5">
              <p className="text-xs font-medium text-[var(--text)]">Nilai {p.label.toLowerCase()} pagi ini ({p.skalaMin}–{p.skalaMaks}) — ketuk untuk langsung mencatat:</p>
              <div className="mt-1.5 inline-flex rounded-full bg-[var(--surface2)] p-1 ring-1 ring-[var(--border)]" role="group" aria-label={`Nilai cepat ${p.label} skala ${p.skalaMin} sampai ${p.skalaMaks}`}>
                {Array.from({ length: (p.skalaMaks ?? 5) - (p.skalaMin ?? 1) + 1 }, (_, i) => (p.skalaMin ?? 1) + i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Catat cepat ${p.label} nilai ${n} untuk hari ini`}
                    disabled={quickTap.isPending}
                    onClick={() => ketukPreset(p, n)}
                    className="min-h-[36px] min-w-[40px] rounded-full px-3 text-sm font-semibold tabular-nums text-[var(--dim)] disabled:opacity-50"
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Batalkan pencatatan cepat berskala" onClick={() => setQuickScaleId(null)} className="ml-2 rounded-full px-2 py-1 text-xs font-semibold text-[var(--dim)]">Batal</button>
            </div>
          );
        })() : null}
        {strukCepat ? <p className="mt-2.5 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium text-[var(--text)]" role="status">{strukCepat}</p> : null}
      </div>

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Tambah catatan</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={labelCls}>
            Tanggal
            <input type="date" aria-label="Tanggal kejadian jurnal" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={inputCls} />
          </label>
          <div className="sm:col-span-2">
            <p className={labelCls} id="jurnal-preset-label">Jenis catatan</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-labelledby="jurnal-preset-label">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={tipe === p.id}
                  aria-label={`Pilih jenis catatan ${p.label}`}
                  onClick={() => onTipeChange(p.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${tipe === p.id ? "bg-[#22c55e] text-[#0f172a] shadow-sm ring-[#22c55e]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)] hover:ring-[var(--accent)]"}`}
                >
                  <span aria-hidden className={`inline-flex ${tipe === p.id ? "text-[#0f172a]" : "text-[var(--accent)]"}`}>{lifeEventPresetIcon(p.id)}</span>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {berskala && selectedPreset ? (
            <div>
              <p className={labelCls}>Nilai {selectedPreset.label.toLowerCase()} ({selectedPreset.skalaMin}–{selectedPreset.skalaMaks})</p>
              <div className="mt-1.5 inline-flex rounded-full bg-[var(--surface2)] p-1 ring-1 ring-[var(--border)]" role="group" aria-label={`Nilai ${selectedPreset.label} skala ${selectedPreset.skalaMin} sampai ${selectedPreset.skalaMaks}`}>
                {Array.from({ length: (selectedPreset.skalaMaks ?? 5) - (selectedPreset.skalaMin ?? 1) + 1 }, (_, i) => (selectedPreset.skalaMin ?? 1) + i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={nilai === String(n)}
                    aria-label={`Nilai ${selectedPreset.label} ${n}`}
                    onClick={() => setNilai(String(n))}
                    className={`min-h-[36px] min-w-[40px] rounded-full px-3 text-sm font-semibold tabular-nums transition ${nilai === String(n) ? "bg-[#22c55e] text-[#0f172a] shadow-sm" : "text-[var(--dim)] hover:text-[var(--text)]"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <label className={labelCls}>
            Catatan (opsional)
            <input
              {...FIELDS.markLifeEventRequest.catatan}
              type="text"
              aria-label="Catatan bebas untuk kejadian ini"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className={inputCls}
              placeholder="mis. flu ringan, badan pegal"
            />
          </label>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={kecualikan}
          aria-label="Kecualikan dari baseline 28h"
          onClick={() => setKecualikan((v) => !v)}
          className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-left"
        >
          <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${kecualikan ? "bg-emerald-500" : "bg-[var(--border)]"}`} aria-hidden>
            <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${kecualikan ? "translate-x-5" : "translate-x-0"}`} />
          </span>
          <span className="text-sm text-[var(--text)]">
            Kecualikan dari baseline 28h
            <span className="block text-xs text-[var(--dim)]">Otomatis aktif untuk Sakit (default mengikuti jenis catatan); tanggal ini berhenti ikut membentuk baseline pribadi.</span>
          </span>
        </button>
        {formError ? <p className="mt-2 text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}
        <div className="mt-3">
          <button
            type="button"
            aria-label="Catat permintaan jurnal baru untuk diterapkan agen"
            disabled={fileRequest.isPending}
            onClick={submit}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {fileRequest.isPending ? "Mencatat…" : "Catat permintaan"}
          </button>
        </div>
      </div>

      {requests.length > 0 ? (
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Permintaan jurnal yang dicatat">
          <h3 className="text-sm font-semibold text-[var(--text)]">Permintaan tercatat</h3>
          {pending.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {pending.map((r) => (
                <li key={r.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                  {requestLine(r)}
                  <span className="block text-xs font-medium text-[var(--amber)]">Permintaan dicatat — akan diterapkan agen</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada permintaan yang menunggu.</p>
          )}
          {riwayat.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-[var(--dim)]">
              {riwayat.map((r) => (
                <li key={r.id}>
                  {requestLine(r)} — <strong className={r.status === "ditolak" ? "text-[var(--rose)]" : "text-[var(--text)]"}>{r.status}</strong>
                  {r.message ? ` · ${r.message}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Linimasa catatan (30 hari terakhir)</h3>
        {!lifeEvents ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            Blok jurnal belum terbit di snapshot tersimpan — catatan mulai tampil setelah sinkron pertama yang menerbitkan snapshot v4. Permintaan yang kamu catat lewat formulir di atas tetap tersimpan dan akan diterapkan agen.
          </p>
        ) : dateGroups.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">Belum ada catatan jurnal pada 30 hari terakhir.</p>
        ) : (
          <div className="relative mt-3 ml-1.5 space-y-4 border-l border-[var(--border)] pl-4">
            {dateGroups.map(([date, evs]) => (
              <div key={date} className="relative">
                <span className="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]" aria-hidden />
                <p className="text-xs font-semibold text-[var(--dim)]">{fmtDateFull(date)}</p>
                <ul className="mt-1.5 space-y-1.5">
                  {evs.map((e) => (
                    <li key={String(e.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text)]">
                        <strong>{e.label}</strong>
                        {e.nilaiAngka != null ? <span className="text-[var(--dim)]">nilai {e.nilaiAngka}</span> : null}
                        {e.kecualikanBaseline ? (
                          <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-micro font-semibold text-[var(--rose)] ring-1 ring-[var(--rose)]">dikecualikan dari baseline</span>
                        ) : null}
                      </p>
                      {e.catatan ? <p className="mt-0.5 text-sm text-[var(--dim)]">{e.catatan}</p> : null}
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-2xs text-[var(--dim)]">
                        <span>sumber: {e.sumber ?? "—"}</span>
                        {confirmDeleteId === e.id ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Ya, minta hapus catatan ${e.label} tanggal ${fmtDateShort(e.tanggal)}`}
                              disabled={fileRequest.isPending}
                              onClick={() => fileRequest.mutate({ kind: "hapus", eventId: e.id })}
                              className="rounded-full bg-[var(--rose)] px-3 py-1 font-semibold text-white disabled:opacity-50"
                            >
                              Ya, minta hapus
                            </button>
                            <button
                              type="button"
                              aria-label="Batalkan permintaan hapus catatan"
                              disabled={fileRequest.isPending}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Minta hapus catatan ${e.label} tanggal ${fmtDateShort(e.tanggal)}`}
                            onClick={() => setConfirmDeleteId(e.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                          >
                            <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Minta hapus
                          </button>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {lifeEvents && lifeEvents.tanggalDikecualikan.length > 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
            Tanggal dikecualikan dari baseline: {lifeEvents.tanggalDikecualikan.map((d) => fmtDateShort(d)).join(", ")}.
          </p>
        ) : null}
      </div>

      {/* Step 0.10 (B8): panel Catatan Medis di dalam tab Jurnal.
          Penataan UI/UX: blok MCU & Lab dipisah tegas dari catatan
          harian dengan judul bagiannya sendiri; alur tempel →
          pratinjau draf → konfirmasi di dalam panel TIDAK berubah. */}
      <div className="mt-4 border-t border-[var(--border)] pt-5">
        <SectionHeading title="MCU & Lab" sub="Hasil pemeriksaanmu tersimpan di sini, terpisah dari catatan harian di atas. Menambah hasil tetap lewat tempel teks, periksa pratinjau drafnya, lalu konfirmasi." />
      </div>
      <MedicalRecordsPanel healthRecords={healthRecords} requests={healthRequests} />
    </section>
  );
}

export function App() {
  const queryClient = useQueryClient();
  // Judul dokumen mengikuti nama artefak (A1: "Gayuh BioLab").
  useEffect(() => {
    document.title = ARTIFACT_TITLE;
  }, []);
  const [activeTab, setActiveTab] = useState<"dashboard" | "tren" | "chat" | "diagnostics" | "pengaturan" | "jurnal" | "lainnya">("dashboard");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Step v1.0: pemilih rentang Tren (7H/14H/28H) + filter kategori Aktivitas.
  const [trenRange, setTrenRange] = useState<TrenRange>(TREN_DEFAULT_RANGE);
  // Gelombang 2 (R8): grid rata-rata 14 hari terlipat secara default.
  const [rata14Open, setRata14Open] = useState(false);
  // Baris info ringan Rincian Harian: labelMakna yang diketuk pada sel
  // metrik ditampilkan di sini (A3).
  const [rincianInfo, setRincianInfo] = useState<string | null>(null);
  const [actFilter, setActFilter] = useState<"semua" | "lari" | "tenis" | "lainnya">("semua");

  // Penangkap error klien (Step 0.2, disaring Step 0.3): error JavaScript di
  // peramban dicatat ke tabel diagnostics lewat reportClientError (server
  // menyimpan 50 terakhir). HANYA error dari skrip aplikasi ini yang dicatat:
  // error dari ekstensi peramban (chrome-extension://, moz-extension://, …)
  // dan dari skrip origin lain disaring keluar, begitu juga "Script error."
  // buram tanpa nama berkas (lintas-origin, bukan skrip aplikasi ini).
  // Tes R06 mensyaratkan 0 error dalam 24 jam terakhir. Kegagalan pencatatan
  // sendiri diabaikan diam-diam agar tidak memicu error berantai.
  useEffect(() => {
    let lastMessage = "";
    let lastAt = 0;
    const report = (message: string, source: string) => {
      const now = Date.now();
      if (message === lastMessage && now - lastAt < 5000) return;
      lastMessage = message;
      lastAt = now;
      void api.reportClientError({ message: message.slice(0, 1000), source }).catch(() => undefined);
    };
    const EXTENSION_PREFIXES = ["chrome-extension://", "moz-extension://", "safari-extension://", "safari-web-extension://", "extension://"];
    const onError = (e: ErrorEvent) => {
      const filename = e.filename ?? "";
      if (filename && EXTENSION_PREFIXES.some((p) => filename.startsWith(p))) return;
      if (filename && !filename.startsWith(window.location.origin) && !filename.startsWith("blob:")) return;
      if (!filename && (!e.message || e.message === "Script error.")) return;
      report(e.message || "Error JavaScript tidak dikenal", filename ? `window.onerror · ${filename}:${e.lineno ?? 0}` : "window.onerror");
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason: unknown = e.reason;
      report(reason instanceof Error ? reason.message : String(reason), "unhandledrejection");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    if (selectedId != null) window.scrollTo({ top: 0 });
  }, [selectedId]);
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}) });
  const refreshPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (refreshPollRef.current) clearInterval(refreshPollRef.current);
  }, []);
  // Status run sinkron (Step 0.3): ditampilkan di samping tombol Perbarui dan
  // di Diagnostik. Selama run berjalan, dashboard ikut dimuat ulang berkala
  // sampai run berakhir selesai/gagal (maks ±10 menit, sweep server).
  const diagStatus = useQuery({ queryKey: ["diagnostics"], queryFn: () => api.getDiagnostics({}) });
  const latestSyncRun = (diagStatus.data?.runs ?? []).find((r) => r.kind === "refresh" || r.kind === "resync") ?? null;
  // Turunan keadaan berjalan TUNGGAL dari potret Diagnostik yang sama
  // (perbaikan hantu status 2026-12-03): hanya run refresh/resync
  // berstatus "berjalan" yang dihitung — dipakai polling, view-model
  // header, baris status, dan tombol Perbarui bersama-sama.
  const syncBerjalan = syncRunBerjalanView(diagStatus.data?.runs ?? []);
  const syncRunActive = syncBerjalan.runBerjalan;
  // U-B4 (D124-G): status sinkron LANGSUNG dari pipeline (sync_status.json
  // lewat action getSyncStatus) — sumber yang sama untuk header &
  // Diagnostik (query key "syncStatus" dipakai bersama). Polling 12
  // detik HANYA selama ada sinkron berjalan (status pipeline "berjalan"
  // atau run Space berjalan); berhenti sendiri begitu tidak ada yang
  // berjalan.
  const syncLive = useQuery({ queryKey: ["syncStatus"], queryFn: () => api.getSyncStatus({}) });
  const liveBerjalan = syncLive.data?.status === "berjalan";
  useEffect(() => {
    if (!syncRunActive && !liveBerjalan) return;
    const iv = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
    }, 12000);
    return () => clearInterval(iv);
  }, [syncRunActive, liveBerjalan, queryClient]);
  // U-B5: begitu status pipeline berubah dari "berjalan" ke selesai,
  // muat ulang dashboard & Diagnostik sekali agar ringkasan akhir yang
  // menetap dan snapshot tersimpan tampil tanpa muat ulang manual.
  const prevLiveStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const s = syncLive.data?.status ?? null;
    if (prevLiveStatusRef.current === "berjalan" && s !== null && s !== "berjalan") {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    }
    if (s !== null) prevLiveStatusRef.current = s;
  }, [syncLive.data?.status, queryClient]);

  const refresh = useMutation({
    mutationFn: async () => await api.refreshFromGarmin({}),
    onSuccess: (data) => {
      // Perbaikan hantu status 2026-12-03 (butir 3): pada cabang
      // spawned (run baru sungguhan lahir — taskId terisi), segarkan
      // Diagnostik + status sinkron SEKETIKA agar run terbaru yang
      // terbaca menyatu dengan run baru tanpa menunggu siklus polling
      // — jendela campuran penanda segar + catatan basi itulah yang
      // dulu menampilkan jam mulai run lama yang sudah selesai.
      if (data.taskId) {
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
      }
      // Data tiba asinkron via saveSnapshotByRef (agen refresh butuh beberapa menit).
      // Poll dashboard sampai generatedForDate benar-benar berubah dari yang
      // tampil saat tombol ditekan, maks ~10 menit — supaya tampilan berganti
      // dinamis tanpa perlu muat ulang manual.
      const beforeDate = dash.data?.meta?.generatedForDate ?? null;
      if (refreshPollRef.current) clearInterval(refreshPollRef.current);
      let ticks = 0;
      refreshPollRef.current = setInterval(() => {
        ticks += 1;
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        const current = queryClient.getQueryData<Dash>(["dashboard"])?.meta?.generatedForDate ?? null;
        if ((beforeDate && current && current !== beforeDate) || ticks >= 40) {
          if (refreshPollRef.current) clearInterval(refreshPollRef.current);
          refreshPollRef.current = null;
        }
      }, 15000);
    },
  });

  if (dash.isPending) {
    // Step v1.0: skeleton proporsional (tanpa geser tata letak) selama
    // muatan awal — bentuknya meniru header, dock, dan grid At a Glance.
    return (
      <div className="latar-glow min-h-screen">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto w-full max-w-[1360px] px-3.5 pt-4 sm:px-6 lg:px-8" aria-label="Memuat data Garmin">
          <div className="animate-pulse" aria-hidden>
            <div className="h-4 w-48 max-w-full rounded bg-[var(--surface)]" />
            <div className="mt-2 h-3 w-72 max-w-full rounded bg-[var(--surface)]" />
            <div className="mt-4 h-11 w-full max-w-2xl rounded-2xl bg-[var(--surface)]" />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="h-44 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)] sm:col-span-2" />
              <div className="h-44 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)] sm:col-span-2" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
            </div>
            <div className="mt-4 h-56 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
          </div>
          <p className="sr-only" role="status">Memuat data Garmin…</p>
        </main>
      </div>
    );
  }

  if (dash.error || !dash.data) {
    return (
      <div className="latar-glow min-h-screen">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="font-semibold text-[var(--text)]">Data belum bisa dimuat</p>
          <p className="mt-2 text-sm text-[var(--dim)]">Coba muat ulang sebentar lagi.</p>
          <button
            type="button"
            aria-label="Muat ulang data"
            onClick={() => void dash.refetch()}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#0f172a]"
          >
            Muat Ulang
          </button>
        </main>
      </div>
    );
  }

  const data = dash.data;
  // Tahun acuan label tanggal (Step 0.5c): tahun asOf snapshot ini.
  setSnapshotRefYear(data.snapshotAsOf ?? data.meta?.generatedForDate ?? null);
  const days = data.days;
  const today: Day | undefined = days[days.length - 1];
  const acts = data.activities;
  // Step 0.6b (AG09): aktivitas kartu Hari Ini = filter KETAT tanggal
  // mulai lokal == tanggal hari berjalan snapshot (generatedForDate);
  // SEMUA aktivitas hari itu tampil, bukan hanya satu yang terakhir.
  const todayActs = activitiesToday(acts, data.meta?.generatedForDate ?? "");
  // Step v1.0: filter kategori Aktivitas — Lari = kategori lari_jalan,
  // Tenis = raket_padel, Lainnya = semua kategori lain (termasuk null).
  const filteredActs = acts.filter((a) => {
    if (actFilter === "semua") return true;
    if (actFilter === "lari") return a.kategori === "lari_jalan";
    if (actFilter === "tenis") return a.kategori === "raket_padel";
    return a.kategori !== "lari_jalan" && a.kategori !== "raket_padel";
  });
  const ins = data.insights;
  const glance: Glance | null = data.atAGlance ?? (today ? buildGlanceFallback(days, today) : null);
  const selectedAct: Act | undefined = selectedId != null ? acts.find((a) => a.id === selectedId) : undefined;

  const chartDays = days.map((d) => ({
    ...d,
    tick: fmtDayTick(d.date),
    sleepH: sleepHours(d.sleepSeconds),
  }));
  // Titik kelengkapan per tanggal grafik, dicari dari label tick (angka
  // tanggal unik di dalam jendela 14 hari). Peta kini membawa BARIS HARI
  // utuh (tanggal + completeness) karena status BERJALAN dihitung saat
  // tampil dari tanggal baris vs hari ini klien (Step 0.5c B3).
  const completenessByTick = new Map(chartDays.map((d) => [d.tick, d as Day]));
  // Step 0.6b (AG11): baris titik kelengkapan grafik Tren dibangun helper
  // trendDots — tepat 14 entri, satu per tanggal, warna status M/S.
  const dotsByTick = new Map(trendDots(days, todayJakartaClient()).map((dot, i) => [chartDays[i]?.tick ?? dot.date, dot]));
  // Step 0.9 (D36): penanda Jurnal per label tick grafik Tren — dihitung
  // helper murni lifeEventMarkers dari blok lifeEvents tersimpan (null
  // pada snapshot lama → semua tanggal tanpa penanda).
  const lifeMarkersByTick = new Map(chartDays.map((d) => [d.tick, lifeEventMarkers(d.date, data.lifeEvents)]));
  // Tren (A4): irisan hari sesuai pemilih rentang 7H/14H (helper murni
  // trenWindow); label tooltip memuat label event Jurnal pada tanggal
  // bertanda; pita arsiran "Kebiasaan 28h" HRV dari rentangNormal
  // baseline pipeline; garis rata-rata per grafik = trenAverage jendela.
  const trenDays = trenWindow(chartDays, trenRange);
  // Garis rata-rata A4: satu nilai per grafik dari jendela terpilih.
  const avgSteps = trenAverage(trenDays.map((d) => d.steps));
  const avgSleepH = trenAverage(trenDays.map((d) => d.sleepH));
  const avgHrv = trenAverage(trenDays.map((d) => d.hrvLastNightAvg));
  const avgRhr = trenAverage(trenDays.map((d) => d.restingHeartRate));
  const avgStress = trenAverage(trenDays.map((d) => d.stressAvg));
  // Paket perbaikan 2026-12-02 (Bug 2): statistik footer di bawah grafik
  // dihitung dari irisan jendela yang SAMA (trenStatsView atas trenDays)
  // — saklar 7H/14H menggerakkan grafik + semua angka bersama.
  const trenStats = trenStatsView(trenDays);
  const avgBb = trenStats.rataBbMaks;
  const trenLabel = (l: unknown) => {
    const mk = lifeMarkersByTick.get(String(l));
    return mk?.adaEvent ? `Tanggal ${String(l)} · Jurnal: ${mk.labels.join(", ")}` : `Tanggal ${String(l)}`;
  };
  const hrvRentang = data.baselines?.metrik.hrv?.rentangNormal;
  const hrvBand = hrvRentang && hrvRentang.length >= 2 && hrvRentang[0] != null && hrvRentang[1] != null
    ? { min: Math.min(hrvRentang[0], hrvRentang[1]), max: Math.max(hrvRentang[0], hrvRentang[1]) }
    : null;
  // "Hari ini" menurut jam klien di Asia/Jakarta — acuan render BERJALAN
  // saat tampil & penanda SEMENTARA; dihitung sekali per render.
  const todayStrClient = todayJakartaClient();
  // Step 0.6a: blok config terpusat dari snapshot (label & ambang D5 v2);
  // null selama snapshot belum membawanya → helper memakai fallback.
  const dashConfig = data.config;
  // U-B4/U-B5 (D124-G): view-model status sinkron header dari status
  // pipeline langsung + gerbang tersimpan + run Space — fungsi yang
  // sama dipakai baris status dan Diagnostik (syncHeaderStatusView).
  const headerSyncVM = syncHeaderStatusView({
    live: syncLive.data ?? null,
    storedGate: data.syncGate,
    runBerjalan: syncBerjalan.runBerjalan,
    runStartedAt: syncBerjalan.runStartedAt,
    runTrigger: syncBerjalan.runTrigger,
    nowMs: Date.now(),
  });

  const stepRawPct = today?.steps != null && today?.stepGoal ? Math.round((today.steps / today.stepGoal) * 100) : 0;
  const stepPct = Math.min(100, stepRawPct);
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="latar-glow min-h-screen pb-10">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-[1360px] px-3.5 pt-4 tabular-nums sm:px-6 lg:px-8">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* Hotfix v1.0.1 (A1): judul aplikasi + pil kapsul Garmin API
                di sebelahnya; flex-wrap agar tidak pernah terpotong di
                HP/tablet/PC. */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-sm font-semibold text-[var(--text)]">{APP_HEADER_TITLE}</p>
              <span className={APP_HEADER_PILL_CLASS}>{APP_HEADER_PILL_TEXT}</span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--dim)]">
              {data.meta ? `Data per ${fmtDateShort(data.meta.generatedForDate)} · ${fmtDateShort(data.meta.rangeStart)} – ${fmtDateShort(data.meta.rangeEnd)} · Asia/Jakarta` : "Belum ada data"}
            </p>
          </div>

        </div>
        <div className="flex flex-wrap items-start gap-2">
          <SyncStatusRow freshness={data.freshness} latestRun={latestSyncRun} meta={data.meta} gate={data.syncGate} vm={headerSyncVM} />
          <button
            type="button"
            aria-label="Perbarui data dari Garmin"
            disabled={refresh.isPending || headerSyncVM.tombolNonaktif}
            onClick={() => refresh.mutate()}
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-1.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            <RefreshCw size={16} strokeWidth={1.5} className={refresh.isPending || headerSyncVM.keadaan === "berjalan" ? "animate-spin" : ""} aria-hidden />
            {refresh.isPending ? "Meminta sync…" : headerSyncVM.tombolLabel}
          </button>
        </div>
        {/* Paket status sinkron 2026-12-02: keterangan jujur tombol
            Perbarui — tombol ini mencatat permintaan; agen yang
            menjalankan sinkron manual Garmin lalu memuat hasilnya. */}
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
          Perbarui meminta agen menjalankan sinkron manual Garmin dan memuat hasilnya ke aplikasi ini.
        </p>
        {/* Paket status sinkron 2026-12-02: spanduk "sinkron tertinggal"
            berbasis jadwal DIHAPUS — salinan ini tanpa jadwal otomatis;
            selama gerbang terakhir lulus / lulus dengan peringatan tidak
            ada spanduk peringatan, cukup baris status di atas. */}
        {/* Banner blokir persisten (Step 0.5b, D22): tampil di semua
            tampilan header selama lastGate.blocked tidak null — data
            yang tampil adalah snapshot terakhir yang lulus gerbang. */}
        {data.lastGate?.blocked ? (
          <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--rose)]" role="alert" aria-label="Sinkron manual terakhir gagal di gerbang">
            <p className="text-sm font-semibold leading-snug text-[var(--rose)]">
              Sinkron manual terakhir gagal di gerbang — diblokir sejak {fmtDateTimeId(data.lastGate.blocked.since)} · {data.lastGate.blocked.testId} · {data.lastGate.blocked.reason}
              {data.lastGate.blocked.consecutive > 1 ? ` · ${data.lastGate.blocked.consecutive}× berturut-turut` : ""}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Data di bawah adalah snapshot terakhir yang lulus gerbang. Sinkron ditahan sampai blokir teratasi; tombol Perbarui tetap bisa dicoba.</p>
          </div>
        ) : null}
        {refresh.data ? (
          <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{refresh.data.message}</p>
        ) : null}
        {refresh.error ? (
          <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--rose)]" role="alert">Pembaruan gagal dimulai. Data terakhir tetap ditampilkan.</p>
        ) : null}


        {/* Step v1.0: dock navigasi aplikasi 5 item (semua viewport) —
            segmented gelap elegan, ikon Lucide garis tipis, tab aktif
            TANPA kapsul cyan (NAV_ACTIVE_CLASS, dibuktikan AG25). */}
        {!selectedAct ? (
        <nav className={`mt-4 ${NAV_DOCK_CLASS}`} role="tablist" aria-label="Navigasi utama">
          {NAV_DOCK_ITEMS.map((item) => {
            const active = item.id === "lainnya"
              ? activeTab === "lainnya" || activeTab === "diagnostics" || activeTab === "pengaturan"
              : activeTab === item.id;
            const Icon = item.icon === "LayoutGrid" ? LayoutGrid
              : item.icon === "Activity" ? Activity
              : item.icon === "Sparkles" ? Sparkles
              : item.icon === "BookOpen" ? BookOpen
              : SlidersHorizontal;
            const ariaLabel = item.id === "dashboard" ? "Lihat dashboard Garmin"
              : item.id === "tren" ? "Buka tab Tren dan Aktivitas"
              : item.id === "chat" ? "Buka chat AI tentang data saya"
              : item.id === "jurnal" ? "Buka tab Jurnal kejadian hidup"
              : "Buka tab Lainnya: Rekor, Pengaturan, dan Diagnostik";
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={ariaLabel}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-micro font-semibold leading-tight transition sm:flex-row sm:gap-1.5 sm:text-compact ${active ? NAV_ACTIVE_CLASS : "text-[#94a3b8] hover:bg-white/10 hover:text-[#f8fafc]"}`}
              >
                <span className={`inline-flex ${active ? NAV_ACTIVE_ICON_CLASS : ""}`} aria-hidden>
                  <Icon size={18} strokeWidth={1.5} />
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>
        ) : null}

        {selectedAct ? (
          <ActivityDetailView
            act={selectedAct}
            detail={selectedId != null ? data.activityDetails[String(selectedId)] : undefined}
            onBack={() => setSelectedId(null)}
            hrOutlierBatas={dashConfig?.pribadi.hrOutlierBatas ?? 200}
            analisis={selectedId != null ? data.analisisPascaOlahraga?.perAktivitas[String(selectedId)] ?? null : null}
            kecerdasanLari={data.kecerdasanLari}
          />
        ) : activeTab === "diagnostics" ? (
          <DiagnosticsPanel />
        ) : activeTab === "pengaturan" ? (
          <SettingsPanel config={data.config} settingsRequest={data.settingsRequest} baselines={data.baselines} />
        ) : activeTab === "jurnal" ? (
          <JournalPanel lifeEvents={data.lifeEvents} requests={data.lifeEventRequests} config={data.config} healthRecords={data.healthRecords} healthRequests={data.healthRecordRequests} />
        ) : activeTab === "lainnya" ? (
          <section aria-label="Lainnya" className="mx-auto mt-4 w-full max-w-3xl">
            <SectionHeading title="Lainnya" sub="Rekor sepanjang data, pengaturan, pemeriksaan sistem, dan arti istilah — semua dari satu tempat." />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                aria-label="Lihat Rekor sepanjang data di bawah"
                onClick={() => document.getElementById("rekor-sepanjang-data")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <p className="text-sm font-semibold text-[var(--text)]">Rekor</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Nilai terbaik &amp; terendah dari seluruh data yang tercatat — ada di bawah halaman ini.</p>
              </button>
              <button
                type="button"
                aria-label="Buka tab Pengaturan config terpusat"
                onClick={() => setActiveTab("pengaturan")}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <p className="text-sm font-semibold text-[var(--text)]">Pengaturan</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Kebutuhan tidur, ambang data, dan jalur chat — diatur dari satu config.</p>
              </button>
              <button
                type="button"
                aria-label="Buka tab Diagnostik dan tes regresi"
                onClick={() => setActiveTab("diagnostics")}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <p className="text-sm font-semibold text-[var(--text)]">Diagnostik</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Hasil tes sistem, status sinkron, dan peta pipeline.</p>
              </button>
              <button
                type="button"
                aria-label="Lihat Arti istilah di bawah"
                onClick={() => document.getElementById("arti-istilah")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <p className="text-sm font-semibold text-[var(--text)]">Arti istilah</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Penjelasan bahasa sehari-hari untuk istilah di aplikasi ini — ada di bawah halaman ini.</p>
              </button>
            </div>
            {data.layers ? (
              <div id="rekor-sepanjang-data">
                <RecordsStrip layers={data.layers} />
              </div>
            ) : null}
            {/* Sapuan penjelasan jargon (mandat user 2026-12-02 09:17):
                glosarium terpusat — dirender dari model glosariumView
                (salinan identik klien/server, dibuktikan AG50). */}
            <section id="arti-istilah" aria-label="Arti istilah" className="mt-4 scroll-mt-24">
              <SectionHeading title="Arti istilah" sub="Penjelasan singkat bahasa sehari-hari untuk istilah yang muncul di aplikasi ini, dikelompokkan per tema. Nama istilahnya tetap seperti yang dipakai Garmin dan sistem — yang ditambah hanya artinya." />
              <div className="mt-3 space-y-4">
                {glosariumView().kelompok.map((k) => (
                  <div key={k.tema} className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
                    <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">{k.tema}</h3>
                    <dl className="mt-1 divide-y divide-[var(--border)]">
                      {k.istilah.map((i) => (
                        <div key={i.kata} className="py-2.5 first:pt-2 last:pb-0">
                          <dt className="text-sm font-semibold text-[var(--text)]">{i.kata}</dt>
                          <dd className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{i.arti}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
          </section>
        ) : activeTab === "chat" ? (
          <div className="mt-4">
            <ChatPanel
              variant="page"
              contextPill={data.meta ? `Konteks data aktif · snapshot ${fmtDateShort(data.meta.generatedForDate)} (salinan data tersimpan) · 14 hari terakhir + agregat bulanan + database historis (Lapisan 3)` : "Konteks data aktif · data Garmin tersimpan"}
              onCatatLab={() => setActiveTab("jurnal")}
              support={{ dailyHistoryCompact: data.dailyHistoryCompact, monthlyAggregates: data.monthlyAggregates, baselines: data.baselines, lifeEvents: data.lifeEvents, ambientStrain: data.ambientStrain, snapshotAsOf: data.snapshotAsOf }}
              loggerData={{ lifeEvents: data.lifeEvents, requests: data.lifeEventRequests, snapshotAsOf: data.snapshotAsOf }}
            />
          </div>
        ) : !data.hasData || !today ? (
          <div className="mt-4 block rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center ring-1 ring-[var(--border)]">
            <p className="font-semibold text-[var(--text)]">Belum ada data Garmin</p>
            <p className="mt-2 text-sm text-[var(--dim)]">Tekan Perbarui untuk menarik data terbaru dari Garmin Connect.</p>
          </div>
        ) : (
          <>
          {glance && activeTab === "dashboard" ? (
            <div className="block">
              <AtAGlance
                glance={glance}
                config={dashConfig}
                baselines={data.baselines}
                respirasiTidur={today.respirasiTidur ?? data.baselines?.metrik.respirasi?.nilai ?? null}
                sementara={today.completeness != null && (today.completeness.berjalan === true || today.completeness.finality === "SEMENTARA")}
                physicalStrain={data.physicalStrainNeuralRecovery}
                fiturGelombang1={data.fiturGelombang1}
                wawasan={data.wawasanAtAGlance}
                f01={data.fiturGelombang1?.f01DeviasiMultiSinyal ?? null}
                kartuHarian={data.kartuHarian}
                kesiapan={data.kesiapan}
                briefMalam={data.briefMalam}
                konteksHidup={data.konteksHidup}
                radarAnomali={data.radarAnomali}
                stresResiliensi={data.stresResiliensi}
              />
            </div>
          ) : null}
          <div className="block">
            {activeTab === "dashboard" ? (<>
            {/* HARI INI / DATA TERAKHIR — judul dari aturan todayCardInfo server (Step 0.4, F1/D3):
                "Hari ini" hanya bila tanggal baris terakhir = hari ini (Asia/Jakarta) */}
            <section aria-label={data.todayCard.title} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={SECTION_TITLE_CLASS}>{data.todayCard.title}</h2>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-[var(--dim)]">{fmtDateFull(today.date)}</p>
                  {data.todayCard.partialLabel ? (
                    <p className="mt-0.5 inline-block rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{data.todayCard.partialLabel}</p>
                  ) : null}
                </div>
              </div>
              {data.todayCard.note ? (
                <p className="mt-1.5 text-xs font-medium text-[var(--amber)]" role="note">{data.todayCard.note}</p>
              ) : null}
              {today.completeness && today.completeness.jamPakaiBangun != null && today.completeness.jamBangun != null ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--dim)]">
                  <span className="inline-flex items-center gap-1">
                    <CompletenessDot c={today.completeness} dim="malam" date={today.date} todayStr={todayStrClient} size={8} />
                    <span className="font-semibold text-[var(--text)]">Data malam</span> {MALAM_LABELS[displayMalamStatus(today.completeness, today.date, todayStrClient)]}
                  </span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <CompletenessDot c={today.completeness} dim="siang" date={today.date} todayStr={todayStrClient} size={8} />
                    <span className="font-semibold text-[var(--text)]">Data siang</span> {SIANG_LABELS[displaySiangStatus(today.completeness, today.date, todayStrClient)]}
                  </span>
                  {today.completeness.finality === "SEMENTARA" ? (
                    <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">sementara</span>
                  ) : null}
                  <span aria-hidden>·</span>
                  <span>
                    jam terpakai <strong className="text-[var(--text)]">{fmtJamId(today.completeness.jamPakaiBangun)}</strong> dari{" "}
                    <strong className="text-[var(--text)]">{fmtJamId(today.completeness.jamBangun)}</strong> jam bangun ({fmtPctId(today.completeness.cakupanBangunPct)})
                  </span>
                </p>
              ) : null}

              {data.ambientStrain?.ringkasanTarget ? (
                <button
                  type="button"
                  aria-label="Buka tab Tren dan Aktivitas untuk kartu Beban di luar olahraga"
                  onClick={() => setActiveTab("tren")}
                  className="mt-3 flex w-full flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg bg-[var(--surface2)] px-3 py-2 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <span className="text-xs font-semibold text-[var(--text)]">Beban di luar olahraga:</span>
                  <span className="text-xs font-semibold" style={{ color: ambientStatusMeta(data.ambientStrain.ringkasanTarget.status as AmbientStatus).color }}>{data.ambientStrain.ringkasanTarget.statusLabel}</span>
                  {data.ambientStrain.ringkasanTarget.beban != null ? (
                    <span className="text-xs text-[var(--dim)]">· nilai beban {fmtDes1Id(data.ambientStrain.ringkasanTarget.beban)}</span>
                  ) : null}
                  <span className="w-full text-2xs font-normal leading-relaxed text-[var(--dim)]">Perkiraan beban tubuh dari kegiatan di luar sesi olahraga yang tercatat — ketuk untuk kartu rinciannya.</span>
                </button>
              ) : null}
              {/* Audit UX 2026-12-02 23:03: di HP susunan bertumpuk
                  (RINGKASAN_HARI_INI_LAYOUT_CLASS) — cincin di atas,
                  ringkasan & aktivitas lebar penuh di bawahnya;
                  berdampingan lagi mulai sm. Isi tidak berubah. */}
              <div className={RINGKASAN_HARI_INI_LAYOUT_CLASS}>
                <div className="relative h-[128px] w-[128px] shrink-0 self-center sm:self-auto" role="img" aria-label={`Langkah ${today.steps != null ? nf.format(today.steps) : "—"} dari target ${today.stepGoal != null ? nf.format(today.stepGoal) : "—"}: ${stepsGoalText(today.steps, today.stepGoal)}`}>
                  <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                    <circle cx="64" cy="64" r={ringR} fill="none" stroke="var(--border)" strokeWidth="10" />
                    <circle
                      cx="64" cy="64" r={ringR} fill="none" stroke="var(--cyan)" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={ringC} strokeDashoffset={ringC - (ringC * stepPct) / 100}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{today.steps != null ? nf.format(today.steps) : "—"}</span>
                    <span className="mt-1 text-2xs font-medium text-[var(--dim)]">langkah</span>
                  </div>
                </div>
                <div className="w-full min-w-0 flex-1">
                  <p className="text-sm text-[var(--text)]">
                    Target {today.stepGoal != null ? nf.format(today.stepGoal) : "—"} langkah — <strong>{stepsGoalText(today.steps, today.stepGoal)}</strong>
                  </p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    Jarak {fmtKm(today.distanceMeters)} · {nf.format(today.caloriesTotal ?? 0)} kkal total · {today.floorsAscended ?? 0} lantai
                  </p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    Intensitas: {today.intensityModerate ?? 0} mnt sedang + {today.intensityVigorous ?? 0} mnt kuat
                  </p>
                  {todayActs.length > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      {todayActs.map((a) => {
                        // Step 0.7: kartu adaptif per kategori — field
                        // yang tampil HANYA dari activityCardFields atas
                        // entri (digabung detail tersimpan untuk power/
                        // kadens/zona bila ada); raket/strength tidak
                        // pernah menampilkan jarak/pace/kecepatan.
                        const det = data.activityDetails[String(a.id)];
                        const merged: ActivityCardInput = {
                          ...a,
                          avgPower: det?.avgPower ?? a.avgPower,
                          avgCadenceSpm: det?.avgCadenceSpm ?? a.avgCadenceSpm,
                          pace: det?.pace,
                          hrZones: det?.hrZones,
                        };
                        const fields = activityCardFields(merged);
                        const badge = hrOutlierBadge({ hrOutlier: det?.hrOutlier ?? a.hrOutlier }, dashConfig?.pribadi.hrOutlierBatas ?? 200);
                        return (
                        <button
                          key={a.id}
                          type="button"
                          aria-label={`Lihat detail aktivitas hari ini ${a.name}, ${a.kategoriLabel ?? actLabel(a.type)}, ${actWhen(a.startLocal)}`}
                          onClick={() => setSelectedId(a.id)}
                          className="block w-full cursor-pointer rounded-lg bg-[var(--surface2)] px-3 py-2 text-left text-sm text-[var(--text)] ring-1 ring-transparent transition hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <span className="block">
                            <span className="inline-flex h-[18px] w-[18px] items-center justify-center align-middle text-[var(--accent)]" aria-hidden>{activityCategoryIcon(a)}</span> <strong>{a.name}</strong>
                            {a.kategoriLabel ? <span className="ml-1.5 text-2xs font-medium text-[var(--dim)]">{a.kategoriLabel}</span> : null}
                          </span>
                          {fields.length > 0 ? (
                            <span className="mt-0.5 block text-compact text-[var(--dim)]">
                              {fields.map((f) => `${f.label} ${f.value}`).join(" · ")}
                            </span>
                          ) : null}
                          {badge ? <span className="mt-1.5 block"><HrOutlierChip text={badge} /></span> : null}
                        </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--dim)]">Belum ada aktivitas tercatat pada tanggal ini.</p>
                  )}
                </div>
              </div>

              {/* Gelombang 2 (R1 + R5): grid 6 StatTile kartu harian
                  DIHAPUS — Detak Jantung Istirahat, HRV, Stres, dan
                  Body Battery sudah menjadi kartu utama grid glance
                  (di expander Angka Rinci) dengan konteks baseline
                  lebih kaya; durasi/skor/fase tidur sudah lengkap di
                  kartu Skor Tidur. Kartu harian menyisakan cincin
                  langkah, jarak/kalori/intensitas, kelengkapan data,
                  dan daftar aktivitas hari itu. */}
            </section>

            {/* Blueprint v2.0 lapisan 2: Beban Latihan (TRIMP) +
                Pelatih Tidur di Dashboard, sesudah Ringkasan Hari Ini. */}
            <BebanLatihanCard block={data.bebanLatihan} />
            <PelatihTidurCard block={data.pelatihTidur} />

            {/* Tahap 2 W08 (D138-G): kartu Pola Wawasan (keluarga W)
                di lapisan 2 yang sama — blok polaWawasan absen
                (snapshot #62 & sebelumnya) → kartu tidak tampil sama
                sekali, tanpa data/angka palsu. */}
            <PolaWawasanCard block={data.polaWawasan} />

            {/* SI-13 (D141-G): kartu Pita HRV di lapisan 2 yang sama,
                sesudah kartu pola — blok pitaHrv absen (snapshot
                sebelum blok pertama) → kartu tidak tampil sama
                sekali, tanpa data/angka palsu. */}
            <PitaHrvCard block={data.pitaHrv} />
            <HrMalamCard block={data.hrMalam} />
            <KerataanMingguCard block={data.kerataanMinggu} />

            {/* Laporan PDF (M13) dengan unduhan sungguhan — perintah
                user 2026-12-03: kartu terpisah di Dashboard, menggantikan
                info ketersediaan lama di Diagnostik. */}
            <LaporanPdfCard />

            {activeTab === "dashboard" ? (
            <section aria-label="Grafik utama langkah" className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className={SECTION_TITLE_CLASS}>Langkah {trenRange === "7H" ? "7 hari" : "14 hari"} terakhir</h2>
                <button
                  type="button"
                  aria-label="Buka tab Tren dan Aktivitas untuk semua grafik tren"
                  onClick={() => setActiveTab("tren")}
                  className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]"
                >
                  Lihat semua tren &amp; aktivitas
                </button>
              </div>
              <div className="mt-3">
                <ChartCard title="Langkah per Hari" unit="langkah" footer={trenStats.footerLangkah}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -14 }}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [nf.format(Number(v ?? 0)), "Langkah"]} labelFormatter={trenLabel} />
                      {avgSteps != null ? <ReferenceLine y={avgSteps} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                      <Area type="monotone" dataKey="steps" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.22} strokeWidth={2} name="Langkah" />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            </section>
            ) : null}
            </>) : null}
            {activeTab === "tren" ? (<>
            {/* INSIGHT — Step 0.6b: SELURUH angka & teks dari blok
                `insights` pipeline (dihitung Python dari config.json).
                Space tidak menghitung angka insight apa pun lagi; blok
                belum ada (snapshot lama) → placeholder netral '—'. */}
            <section aria-label="Insight 14 hari" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
              <h2 className={SECTION_TITLE_CLASS}>Insight &amp; Tren 14 Hari</h2>
              {ins ? (
                <>
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    Periode {fmtDateShort(ins.periodStart)} – {fmtDateShort(ins.periodEnd)} · {ins.days} hari
                  </p>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text)]">
                    {ins.texts.map((tx, i) => (
                      <li key={i}>{bahasaAwamTeks(tx) ?? tx}</li>
                    ))}
                  </ul>
                  {/* Gelombang 2 (R8): grid rata-rata 14 hari dilipat ke
                      expander — narasi teks di atas tetap terbuka sebagai
                      isi utama; rata-rata yang sama muncul lagi di F05
                      (7 hari) dan Tren Bulanan. */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={rata14Open}
                    aria-label={`Rata-rata 14 hari — ${rata14Open ? "tutup" : "buka"} grid rata-rata periode ini`}
                    onClick={() => setRata14Open((v) => !v)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRata14Open((v) => !v); } }}
                    className="mt-4 flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <span className="text-sm font-semibold text-[var(--text)]">Rata-rata 14 hari</span>
                    <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${rata14Open ? "rotate-180" : ""}`} aria-hidden />
                  </div>
                  {rata14Open ? (
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <StatTile label="Langkah rata-rata" value={ins.averages.steps != null ? nf.format(Math.round(ins.averages.steps)) : "—"} sub={`dari ${ins.counts.daysWithSteps} hari dengan data langkah`} color="var(--cyan)" />
                    <StatTile label="Tidur rata-rata" value={ins.averages.sleepHours != null ? ins.averages.sleepHours.toLocaleString("id-ID") : "—"} unit="jam" sub={`Skor rata-rata ${ins.averages.sleepScore != null ? Math.round(ins.averages.sleepScore) : "—"} · malam pendek ${ins.counts.shortNights} malam`} color="var(--sky)" />
                    <StatTile label="HRV rata-rata" value={ins.averages.hrvMs != null ? String(Math.round(ins.averages.hrvMs)) : "—"} unit="ms" sub={`Detak jantung istirahat ${ins.averages.restingHr != null ? Math.round(ins.averages.restingHr) : "—"} bpm`} color="var(--accent)" />
                    <StatTile label="Stres rata-rata" value={ins.stress.avg != null ? ins.stress.avg.toLocaleString("id-ID") : "—"} unit="/ 100" sub={`Kategori ${ins.stress.label ?? "—"} · ${ins.stress.zoneDays.map((z) => `${z.label} ${z.count} hari`).join(" · ") || "—"}`} color="var(--amber)" />
                    <StatTile label="Body Battery maks rata-rata" value={ins.averages.bodyBatteryMax != null ? String(Math.round(ins.averages.bodyBatteryMax)) : "—"} sub="Rata-rata puncak harian periode ini" color="var(--lime)" />
                    <StatTile
                      label="Ekstrem periode"
                      value={ins.extremes.stepsBest ? nf.format(ins.extremes.stepsBest.value) : "—"}
                      sub={`Langkah terbaik ${ins.extremes.stepsBest ? `${fmtDateShort(ins.extremes.stepsBest.date)} · terendah ${ins.extremes.stepsWorst ? nf.format(ins.extremes.stepsWorst.value) : "—"} (${ins.extremes.stepsWorst ? fmtDateShort(ins.extremes.stepsWorst.date) : "—"})` : "—"} · Tidur terpanjang ${ins.extremes.sleepLongest ? `${ins.extremes.sleepLongest.hours.toLocaleString("id-ID")} jam (${fmtDateShort(ins.extremes.sleepLongest.date)})` : "—"} · terpendek ${ins.extremes.sleepShortest ? `${ins.extremes.sleepShortest.hours.toLocaleString("id-ID")} jam (${fmtDateShort(ins.extremes.sleepShortest.date)})` : "—"}`}
                      color="var(--rose)"
                    />
                  </div>
                  ) : null}
                </>
              ) : (
                <p className="mt-3 text-sm text-[var(--dim)]">—</p>
              )}
            </section>

            {/* GRAFIK TREN (A2: tepat di bawah Insight, di atas Tren
                Bulanan) — A4: hanya 7H/14H, judul dinamis, garis
                rata-rata putus-putus per grafik. */}
            <h2 className={`${SECTION_TITLE_CLASS} mt-4`} aria-label={trenSectionTitle(trenRange)}>Tren {trenRange === "7H" ? "7 hari" : "14 hari"}</h2>
            <p className="mt-1 text-xs text-[var(--dim)]">
              Menampilkan {trenDays.length} hari terakhir{trenDays[0] && trenDays[trenDays.length - 1] ? ` (${fmtDateShort(trenDays[0].date)} – ${fmtDateShort(trenDays[trenDays.length - 1]?.date ?? trenDays[0].date)})` : ""} — grafik dan semua angka ringkasan di bawahnya mengikuti pilihan {trenRange === "7H" ? "7 hari" : "14 hari"} ini.
            </p>
            <CompletenessLegend days={days} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full bg-[var(--surface)] p-1 ring-1 ring-[var(--border)]" role="group" aria-label="Rentang waktu tren">
                {TREN_RANGE_OPTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={trenRange === r}
                    aria-label={`Tampilkan tren ${r === "7H" ? "7 hari" : "14 hari"}`}
                    onClick={() => setTrenRange(r)}
                    className={`min-h-[44px] whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition ${trenRange === r ? TREN_SAKLAR_AKTIF_CLASS : "text-[var(--dim)] hover:text-[var(--text)]"}`}
                  >
                    {TREN_RANGE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ChartCard title="Langkah per Hari" unit="langkah" footer={trenStats.footerLangkah}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -14 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [nf.format(Number(v ?? 0)), "Langkah"]} labelFormatter={trenLabel} />
                    {avgSteps != null ? <ReferenceLine y={avgSteps} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Area type="monotone" dataKey="steps" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.22} strokeWidth={2} name="Langkah" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Tidur & Skor" unit="jam · skor 0–100" footer={trenStats.footerTidur}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="h" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="s" orientation="right" hide domain={[0, 100]} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown, name: unknown) => [name === "Skor" ? String(v ?? "—") : `${Number(v ?? 0).toLocaleString("id-ID")} jam`, String(name)]} labelFormatter={trenLabel} />
                    {avgSleepH != null ? <ReferenceLine yAxisId="h" y={avgSleepH} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Bar yAxisId="h" dataKey="sleepH" fill="#38bdf8" radius={[4, 4, 0, 0]} name="Durasi" />
                    <Line yAxisId="s" type="monotone" dataKey="sleepScore" stroke="var(--amber)" strokeWidth={2} strokeDasharray="2 4" dot={false} name="Skor" />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="HRV Malam Hari" unit="ms" footer={trenStats.footerHrv}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                    <defs>
                      <pattern id="hrvHabitHatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                        <rect width="6" height="6" fill="var(--accent)" opacity="0.05" />
                        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--accent)" strokeWidth="1.4" opacity="0.35" />
                      </pattern>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis domain={[30, 110]} tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    {hrvBand ? (
                      <ReferenceArea y1={hrvBand.min} y2={hrvBand.max} fill="url(#hrvHabitHatch)" stroke="var(--accent)" strokeOpacity={0.3} strokeDasharray="3 3" ifOverflow="extendDomain" />
                    ) : null}
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${String(v ?? "—")} ms`, "HRV"]} labelFormatter={trenLabel} />
                    {avgHrv != null ? <ReferenceLine y={avgHrv} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Area type="monotone" dataKey="hrvLastNightAvg" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.2} strokeWidth={2} name="HRV" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Detak Jantung Istirahat" unit="bpm" footer={trenStats.footerRhr}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis domain={[40, 60]} tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${String(v ?? "—")} bpm`, "Detak jantung istirahat"]} labelFormatter={trenLabel} />
                    {avgRhr != null ? <ReferenceLine y={avgRhr} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Area type="monotone" dataKey="restingHeartRate" stroke="var(--rose)" fill="var(--rose)" fillOpacity={0.18} strokeWidth={2} name="Detak jantung istirahat" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Stres Rata-rata" unit="0–100" footer={trenStats.footerStres}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 40]} tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [String(v ?? "—"), "Stres"]} labelFormatter={trenLabel} />
                    {avgStress != null ? <ReferenceLine y={avgStress} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Area type="monotone" dataKey="stressAvg" stroke="var(--amber)" fill="var(--amber)" fillOpacity={0.2} strokeWidth={2} name="Stres" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Body Battery Tertinggi" unit="0–100" footer={trenStats.footerBb}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [String(v ?? "—"), "Body Battery"]} labelFormatter={trenLabel} />
                    {avgBb != null ? <ReferenceLine y={avgBb} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
                    <Area type="monotone" dataKey="bodyBatteryMax" stroke="var(--lime)" fill="var(--lime)" fillOpacity={0.22} strokeWidth={2} name="Body Battery" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* Gelombang 1 (F05 + F02/F03): panel mingguan & kartu tidur
                di area tren — semua angka final dari blok pipeline. */}
            {data.fiturGelombang1?.f05PanelMingguan || data.fiturGelombang1?.f02KeteraturanTidur || data.fiturGelombang1?.f03HutangTidurPeluruhan ? (
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {data.fiturGelombang1.f05PanelMingguan ? (
                  <PanelMingguanCard f05={data.fiturGelombang1.f05PanelMingguan} />
                ) : null}
                {data.fiturGelombang1.f02KeteraturanTidur || data.fiturGelombang1.f03HutangTidurPeluruhan ? (
                  <TidurKeteraturanHutangCard
                    f02={data.fiturGelombang1.f02KeteraturanTidur ?? null}
                    f03={data.fiturGelombang1.f03HutangTidurPeluruhan ?? null}
                  />
                ) : null}
              </div>
            ) : null}

            {/* Gelombang 3: kartu "Beban di luar olahraga" menggantikan
                posisi kartu strain lama — blok ambientStrain cara-baru-1. */}
            {data.ambientStrain ? (
              <div className="mt-3">
                <BebanLuarOlahragaCard block={data.ambientStrain} />
              </div>
            ) : null}

            {/* Blueprint v2.0 di Tren: Peta Pengaruh Tidur (M9),
                Rencana Pekan Ini (M11). Blok absen → kartu tidak
                dirender. Kartu prediksi Riegel 10K (M4) DIHAPUS dari
                tampilan atas keputusan user 2026-12-02 23:03 — data
                bloknya tetap diterbitkan pipeline (AG66). */}
            <PetaPengaruhTidurCard block={data.healthspan} />
            <RencanaPekanIniCard block={data.rencanaAdaptif} />

            {/* LAYER 2 — TREN BULANAN + REKOR */}
            {data.layers ? <MonthlyTrends layers={data.layers} months={gabungMonthlyKanonis(data.monthlyAggregates ?? [], data.layers.monthlyAggregates)} /> : null}

            {/* RINCIAN HARIAN — tabel per tanggal; titik kelengkapan di kolom
                tanggal (status dihitung pipeline, Space hanya menampilkan) */}
            <section aria-label="Rincian harian 14 hari" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Rincian Harian</h3>
                <span className="text-xs text-[var(--dim)]">14 hari terakhir · terbaru di atas</span>
              </div>
              {/* Baris info ringan (A3): labelMakna dari titik yang diketuk. */}
              {rincianInfo ? (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)] ring-1 ring-[var(--border)]" role="status">
                  <span>{rincianInfo}</span>
                  <button type="button" aria-label="Tutup info rincian" onClick={() => setRincianInfo(null)} className="inline-flex min-h-0 items-center justify-center rounded-full p-1 text-[var(--dim)] hover:text-[var(--text)]">
                    <X size={13} strokeWidth={1.5} aria-hidden />
                  </button>
                </div>
              ) : null}
              {/* Penataan UI/UX: kartu per hari di bawah 640px — tidak
                  ada kolom terpotong; tabel penuh tampil mulai sm. */}
              <div className="mt-3 space-y-2 sm:hidden">
                {[...days].reverse().map((d) => (
                  <div key={d.date} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                      {fmtDateShort(d.date)}
                      <LifeEventMarker markers={lifeEventMarkers(d.date, data.lifeEvents)} />
                      {d.completeness?.finality === "SEMENTARA" ? (
                        <span className="rounded-full bg-[var(--surface)] px-1.5 py-0.5 text-micro font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">sementara</span>
                      ) : null}
                    </p>
                    {d.completeness ? (
                      <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">
                        Data malam {MALAM_LABELS[displayMalamStatus(d.completeness, d.date, todayStrClient)].toLowerCase()} · Data siang {SIANG_LABELS[displaySiangStatus(d.completeness, d.date, todayStrClient)].toLowerCase()}
                      </p>
                    ) : null}
                    <ul className="mt-1.5 space-y-1">
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Langkah</span><strong className="font-semibold text-[var(--text)]">{d.steps != null ? nf.format(d.steps) : "—"}</strong></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Tidur</span><span className="text-[var(--text)]">{fmtHours(d.sleepSeconds)}<RincianDot entry={data.baselines?.harian[d.date]?.tidur} onInfo={setRincianInfo} /></span></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Skor tidur</span><strong className="font-semibold text-[var(--text)]">{d.sleepScore ?? "—"}</strong></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Variasi detak jantung (HRV)</span><span className="text-[var(--text)]">{d.hrvLastNightAvg ?? "—"} ms<RincianDot entry={data.baselines?.harian[d.date]?.hrv} onInfo={setRincianInfo} /></span></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Detak jantung istirahat</span><span className="text-[var(--text)]">{d.restingHeartRate ?? "—"} bpm<RincianDot entry={data.baselines?.harian[d.date]?.rhr} onInfo={setRincianInfo} /></span></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Stres</span><span className="text-[var(--text)]">{d.stressAvg ?? "—"}<RincianDot entry={data.baselines?.harian[d.date]?.stres} onInfo={setRincianInfo} /></span></li>
                      <li className="flex items-baseline justify-between gap-3 text-sm"><span className="text-[var(--dim)]">Body Battery tertinggi</span><strong className="font-semibold text-[var(--text)]">{d.bodyBatteryMax ?? "—"}</strong></li>
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mt-3 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-xs text-[var(--dim)]">
                      <th scope="col" className="sticky left-0 z-10 border-r border-[var(--border)] bg-[var(--surface)] py-2 pr-3 font-semibold">Tanggal</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Langkah</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Tidur</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Skor</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">HRV (ms)</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Detak istirahat</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Stres</th>
                      <th scope="col" className="py-2 font-semibold">Body Battery maks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...days].reverse().map((d) => (
                      <tr key={d.date} className="border-b border-[var(--border)] last:border-0">
                        <td className="sticky left-0 z-10 border-r border-[var(--border)] bg-[var(--surface)] py-2 pr-3 whitespace-nowrap text-[var(--text)]">
                          {/* A3: sel Tanggal 2 baris — baris 1 tanggal tebal;
                              baris 2 titik kelengkapan "● M ● S" + badge
                              mini sementara hanya saat SEMENTARA. */}
                          {(() => {
                            const dc = rincianDateCellView({ date: d.date, sementara: d.completeness?.finality === "SEMENTARA" });
                            return (
                              <span className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="font-semibold">{dc.line1}</span>
                                  <LifeEventMarker markers={lifeEventMarkers(d.date, data.lifeEvents)} />
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                  {d.completeness ? (
                                    <span className="inline-flex items-center gap-1.5 text-micro font-semibold text-[var(--dim)]" aria-label={dc.dotsText}>
                                      <span className="inline-flex items-center gap-0.5"><CompletenessDot c={d.completeness} dim="malam" date={d.date} todayStr={todayStrClient} size={8} />Malam</span>
                                      <span className="inline-flex items-center gap-0.5"><CompletenessDot c={d.completeness} dim="siang" date={d.date} todayStr={todayStrClient} size={8} />Siang</span>
                                    </span>
                                  ) : null}
                                  {dc.sementaraBadge ? (
                                    <span className={`${dc.sementaraBadge.className} bg-[var(--surface2)] font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]`}>{dc.sementaraBadge.text}</span>
                                  ) : null}
                                </span>
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-2 pr-3 text-[var(--dim)]">{d.steps != null ? nf.format(d.steps) : "—"}</td>
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--dim)]">
                          {fmtHours(d.sleepSeconds)}
                          <RincianDot entry={data.baselines?.harian[d.date]?.tidur} onInfo={setRincianInfo} />
                        </td>
                        <td className="py-2 pr-3 text-[var(--dim)]">{d.sleepScore ?? "—"}</td>
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--dim)]">
                          {d.hrvLastNightAvg ?? "—"}
                          <RincianDot entry={data.baselines?.harian[d.date]?.hrv} onInfo={setRincianInfo} />
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--dim)]">
                          {d.restingHeartRate ?? "—"}
                          <RincianDot entry={data.baselines?.harian[d.date]?.rhr} onInfo={setRincianInfo} />
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--dim)]">
                          {d.stressAvg ?? "—"}
                          <RincianDot entry={data.baselines?.harian[d.date]?.stres} onInfo={setRincianInfo} />
                        </td>
                        <td className="py-2 text-[var(--dim)]">{d.bodyBatteryMax ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Gelombang 2 (R9): ringkasan olahraga 7 hari pindah ke
                sini — tepat di atas daftar Aktivitas Terakhir sebagai
                ringkasan agregatnya; isi & perilaku lipat tidak berubah. */}
            {data.sportsSummary7d ? (
              <div className="mt-4">
                <SportsSummary7dCard block={data.sportsSummary7d} />
              </div>
            ) : null}

            {/* ACTIVITIES */}
            <section aria-label="Aktivitas terakhir" className="mt-4">
              <h2 className={SECTION_TITLE_CLASS}>Aktivitas Terakhir</h2>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter kategori aktivitas">
                {([
                  { id: "semua", label: "Semua" },
                  { id: "lari", label: "Lari" },
                  { id: "tenis", label: "Tenis" },
                  { id: "lainnya", label: "Lainnya" },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={actFilter === f.id}
                    aria-label={`Filter aktivitas: ${f.label}`}
                    onClick={() => setActFilter(f.id)}
                    className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold ring-1 transition ${actFilter === f.id ? "bg-[#22c55e] text-[#0f172a] shadow-sm ring-[#22c55e]" : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)] hover:text-[var(--text)]"}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {filteredActs.length === 0 ? (
                <p className="mt-3 rounded-lg bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">Tidak ada aktivitas pada kategori ini.</p>
              ) : null}
              <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredActs.map((a) => {
                  // Step 0.7: kartu aktivitas utama adaptif per kategori
                  // — field metrik HANYA dari activityCardFields (entri
                  // digabung detail tersimpan untuk power/kadens/zona
                  // bila ada). Tidak ada jarak/pace/kecepatan dari jalur
                  // lain untuk kategori yang tidak memuatnya.
                  const det = data.activityDetails[String(a.id)];
                  const merged: ActivityCardInput = {
                    ...a,
                    avgPower: det?.avgPower ?? a.avgPower,
                    avgCadenceSpm: det?.avgCadenceSpm ?? a.avgCadenceSpm,
                    pace: det?.pace,
                    hrZones: det?.hrZones,
                  };
                  const fields = activityCardFields(merged);
                  const badge = hrOutlierBadge({ hrOutlier: det?.hrOutlier ?? a.hrOutlier }, dashConfig?.pribadi.hrOutlierBatas ?? 200);
                  return (
                  <li key={a.id}>
                    <button
                      type="button"
                      aria-label={`Lihat detail aktivitas ${a.name}, ${a.kategoriLabel ?? actLabel(a.type)}, ${actWhen(a.startLocal)}`}
                      onClick={() => setSelectedId(a.id)}
                      className="block w-full cursor-pointer rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left ring-1 ring-[var(--border)] transition hover:ring-2 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text)]">
                            <span className="inline-flex h-[18px] w-[18px] items-center justify-center align-middle text-[var(--accent)]" aria-hidden>{activityCategoryIcon(a)}</span> {a.name}
                            {a.kategoriLabel ? <span className="ml-1.5 align-middle text-2xs font-medium text-[var(--dim)]">{a.kategoriLabel}</span> : null}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--dim)]">
                            {actLabel(a.type)} · {actWhen(a.startLocal)}{a.location ? ` · ${a.location}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-base font-semibold text-[var(--accent)]" aria-hidden>›</span>
                      </div>
                      {fields.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
                          {fields.map((f) => (
                            <span key={f.key}>{f.label} <strong className="font-semibold text-[var(--text)]">{f.value}</strong></span>
                          ))}
                        </div>
                      ) : null}
                      {(() => {
                        const zw = hrZoneWidthsOf(det?.hrZones);
                        return zw ? (
                          <div className="mt-2.5">
                            <div className="flex h-2 w-full overflow-hidden rounded-full" role="img" aria-label={`Pembagian zona detak jantung (zona 1 paling ringan, zona 5 paling berat): ${zw.map((w, i) => `Zona ${i + 1} ${Math.round(w)}%`).join(", ")}`}>
                              {zw.map((w, i) => (
                                <div key={i} style={{ width: `${w}%`, backgroundColor: SPORT_ZONE_COLORS[i] ?? "#94a3b8" }} />
                              ))}
                            </div>
                            <div className="mt-1 flex justify-between text-micro font-medium text-[var(--dim)]">
                              <span>Zona 1</span><span>Zona 2</span><span>Zona 3</span><span>Zona 4</span><span>Zona 5</span>
                            </div>
                          </div>
                        ) : null;
                      })()}
                      {badge ? <p className="mt-2"><HrOutlierChip text={badge} /></p> : null}
                      {(() => {
                        const lj = lonjakanSesiUntukAktivitas(data.kecerdasanLari, a.id);
                        return lj.terdeteksi && lj.label ? (
                          <p className="mt-2">
                            <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--amber)] ring-1 ring-[var(--border)]">{lj.label}</span>
                          </p>
                        ) : null;
                      })()}
                      <p className="mt-2 text-xs font-medium text-[var(--accent)]">Ketuk untuk lihat detail aktivitas →</p>
                    </button>
                  </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-center text-xs text-[var(--dim)]">
                Sumber: Garmin Connect Personal API · diperbarui lewat sinkron manual
              </p>
            </section>
            </>) : null}
          </div>
          </>
        )}
      </main>
    </div>
  );
}
