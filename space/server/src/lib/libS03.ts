// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 3 dari 27; perilaku identik, hanya struktur berkas.
import { syncGateShape } from "./leaf";
import { syncLogEntryShape } from "./leaf";
import { olahragaInfoShape } from "./leaf";
import { nadaWarnaShape } from "./leaf";
import { baselineMetricShape } from "./leaf";
import { baselineDayShape } from "./leaf";
import { baselinesShape } from "./leaf";
import { keyInfoShape } from "./leaf";
import { z } from "@hatch/space-sdk";






import { stressCategory } from "./libS01";
import type { StressRange } from "./libS01";
import { ACTIVITY_FIELD_LABELS, fmtDurasiKartu, fmtPaceDariDetikPerKm } from "./libS02";
import type { ActivityCardField, ActivityCardInput } from "./libS02";



import { displayCompletenessStatuses } from "./libS23";


export function activityFieldValue(key: string, a: ActivityCardInput): string | null {
  switch (key) {
    case "jarak":
      return a.distanceMeters != null
        ? `${(a.distanceMeters / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
        : null;
    case "pace": {
      // Field `pace` entri dipakai lebih dulu bila ada; selain itu pace
      // diturunkan dari durasi/jarak (menit per km).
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
      // HANYA bila data zona benar-benar ada pada entri/detail; selain
      // itu lewati diam-diam (payload saat ini tidak membawa zona HR).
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
      return a.calories != null ? `${nfId.format(Math.round(a.calories))} kkal` : null;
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

export function activityCardFields(activity: ActivityCardInput | null | undefined): ActivityCardField[] {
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

// Lencana outlier HR (AG14): teks hanya bila flag pipeline hrOutlier
// persis true; batas berasal dari argumen pemanggil (config
// pribadi.hrOutlierBatas, fallback 200 di pemanggil/helper ini).
export function hrOutlierBadge(
  activity: { hrOutlier?: boolean | null; hrOutlierPeak?: number | null } | null | undefined,
  batas: number | null | undefined,
): string | null {
  if (!activity || activity.hrOutlier !== true) return null;
  const b = batas != null && Number.isFinite(batas) ? batas : 200;
  return `HR maks tidak wajar (> ${b} bpm)`;
}

// Step 0.8 (D34): gerbang elevasi halaman DETAIL aktivitas — statistik
// gain/loss, rentang elevasi, dan grafik elevasi HANYA tampil bila
// daftar `tampilan` aktivitas (dari pipeline/config kategori) memuat
// "elevasi". Kategori non-rute (raket_padel, strength_workout, renang)
// tidak memuatnya → fluktuasi barometrik 1–3 m tidak pernah tampil
// sebagai elevasi. Entri tanpa daftar tampilan (pra-0.7) → tidak tampil.
// Fungsi murni yang sama dipakai klien & dibuktikan tes AG13.
export function detailShowsElevation(
  input: { tampilan?: string[] | null } | null | undefined,
): boolean {
  return Array.isArray(input?.tampilan) && input.tampilan.includes("elevasi");
}

// AG02: kunci kartu At a Glance yang dirender — Training Readiness TIDAK
// ada (metrik tidak tersedia dari Garmin Personal API); tepat 7 kartu.
export const GLANCE_CARD_KEYS = ["heartRate", "intensityMinutes", "calories", "stress", "bodyBattery", "sleep", "hrvStatus"] as const;

export function glanceCardKeys(_glance: unknown): string[] {
  return [...GLANCE_CARD_KEYS];
}

// AG03/T3: pemetaan warna zona stres di SATU tempat (label config → warna
// cincin & legenda). Rest = emerald, Low = lime, Medium = amber, High = red.
export const STRESS_ZONE_COLORS: Record<string, string> = {
  Rest: "#10b981",
  Low: "#84cc16",
  Medium: "#f59e0b",
  High: "#ef4444",
};

export function stressZoneColor(label: string | null | undefined): string {
  return (label != null ? STRESS_ZONE_COLORS[label] : undefined) ?? "var(--amber)";
}

// AG03/T3: label + warna kartu Stres. Selama stressAvg valid, label & warna
// WAJIB dari stressCategory(config) — stressQualifier mentah (termasuk
// "UNKNOWN" dari API saat hari berjalan) TIDAK PERNAH ditampilkan. Kualifier
// hanya dipakai bila stressAvg null, dipetakan ke label yang dikenal;
// selain itu "—".
export const STRESS_QUALIFIER_LABELS: Record<string, string> = {
  BALANCED: "Balanced",
  LOW: "Low",
  POOR: "Poor",
  UNBALANCED: "Unbalanced",
};

export function stressCardDisplay(
  avg: number | null | undefined,
  qualifier: string | null | undefined,
  ranges: StressRange[] | null | undefined,
): { label: string; color: string } {
  if (avg != null && Number.isFinite(avg)) {
    const label = stressCategory(avg, ranges);
    return { label: label ?? "—", color: stressZoneColor(label) };
  }
  const q = qualifier?.trim().toUpperCase() ?? "";
  const mapped = STRESS_QUALIFIER_LABELS[q];
  return { label: mapped ?? "—", color: stressZoneColor(mapped ?? null) };
}

// AG03/T3: legenda breakdown dirender APA ADANYA dari payload (pct
// pipeline, tanpa normalisasi lokal); total hanya untuk pembuktian tes.
export function stressBreakdownLegend(
  breakdown: { key: string; label: string; pct: number }[] | null | undefined,
): { segments: { key: string; label: string; pct: number }[]; total: number } {
  const segments = (breakdown ?? []).map((s) => ({ key: s.key, label: s.label, pct: s.pct }));
  return { segments, total: segments.reduce((sum, s) => sum + s.pct, 0) };
}

// AG09: aktivitas pada tanggal hari berjalan snapshot — filter KETAT
// tanggal mulai lokal == todayDate; SEMUA aktivitas hari itu lolos.
export function activitiesToday<T extends { startLocal: string }>(activities: T[], todayDate: string): T[] {
  return activities.filter((a) => a.startLocal.slice(0, 10) === todayDate);
}

// AG10: teks samping cincin langkah. Di bawah target TIDAK PERNAH memuat
// kata "terlampaui"; steps null → "—" (bukan 0).
export function stepsGoalText(steps: number | null | undefined, goal: number | null | undefined): string {
  if (steps == null) return "—";
  if (goal == null || goal <= 0) return `${nfId.format(steps)} langkah`;
  const pct = Math.round((steps / goal) * 100);
  if (steps >= goal) return `Target tercapai — ${pct}% dari target, terlampaui ${nfId.format(steps - goal)} langkah`;
  return `${pct}% dari target · kurang ${nfId.format(goal - steps)} langkah lagi`;
}

export const nfId = new Intl.NumberFormat("id-ID");

// AG11: titik kelengkapan per tanggal untuk baris di bawah sumbu grafik
// Tren — tepat satu entri per hari masukan (tidak ada tanggal dibuang),
// label tanggal LENGKAP, warna dari status dasar + flag berjalan:
// LENGKAP/PENUH/STANDAR = emerald, PARSIAL = amber, KOSONG = red,
// berjalan (tampil BERJALAN) = biru. Konsisten dengan Rincian Harian.
export type TrendDotDay = {
  date: string;
  completeness: {
    malam: { status: string };
    siang: { status: string };
    berjalan?: boolean | null;
  } | null;
};

export function trendDotColor(status: string): string {
  if (status === "BERJALAN") return "biru";
  if (status === "LENGKAP" || status === "PENUH" || status === "STANDAR") return "emerald";
  if (status === "PARSIAL") return "amber";
  return "red";
}

export function trendDots(days: TrendDotDay[], todayStr: string): { date: string; label: string; malamStatus: string; siangStatus: string; malamColor: string; siangColor: string }[] {
  return days.map((d) => {
    const shown = d.completeness
      ? displayCompletenessStatuses(
        { date: d.date, malam: d.completeness.malam.status, siang: d.completeness.siang.status, berjalan: d.completeness.berjalan ?? false },
        todayStr,
      )
      : null;
    const malamStatus = shown?.malam ?? "KOSONG";
    const siangStatus = shown?.siang ?? "KOSONG";
    return {
      date: d.date,
      label: new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${d.date}T00:00:00`)),
      malamStatus,
      siangStatus,
      malamColor: trendDotColor(malamStatus),
      siangColor: trendDotColor(siangStatus),
    };
  });
}

// AG12: deteksi run basi. stale bila (R1) umur sinkron sukses terakhir >
// config.kesegaran.kuningJam jam, ATAU belum pernah ada sinkron sukses.
// Paket status sinkron 2026-12-02: aturan R2 berbasis jadwal (sinkron
// pagi terjadwal terlewat) DIHAPUS — salinan ini TANPA jadwal otomatis
// (keputusan user), jadi tidak ada lagi bunyi "tertinggal" dan tidak ada
// kata jadwal pada status/spanduk mana pun. Fungsi ini kini hanya
// penanda umur data untuk konteks internal; spanduk basi di header
// sudah tidak dirender.
export function decideStaleRun(
  nowIso: string,
  lastSuccessIso: string | null | undefined,
  config: { kesegaran: { kuningJam: number } } | null | undefined,
): { stale: boolean; alasan: string } {
  if (!lastSuccessIso) return { stale: true, alasan: "R1: belum pernah ada sinkron yang berhasil" };
  const kuningJam = config?.kesegaran.kuningJam ?? 24;
  const ageHours = (Date.parse(nowIso) - Date.parse(lastSuccessIso)) / 3600000;
  if (Number.isFinite(ageHours) && ageHours > kuningJam) {
    return { stale: true, alasan: `R1: sinkron sukses terakhir ${Math.floor(ageHours)} jam lalu, melewati ambang kuning ${kuningJam} jam` };
  }
  return { stale: false, alasan: "" };
}

















export type KeyInfo = z.infer<typeof keyInfoShape>;

export type SyncGate = z.infer<typeof syncGateShape>;

export type SyncLogEntry = z.infer<typeof syncLogEntryShape>;



export type OlahragaInfo = z.infer<typeof olahragaInfoShape>;













export type Baselines = z.infer<typeof baselinesShape>;

export type BaselineMetric = z.infer<typeof baselineMetricShape>;

export type BaselineDayEntry = z.infer<typeof baselineDayShape>;



// ---------- Step 0.9 (D35): pembacaan semantik At a Glance ----------
// Helper MURNI tampilan (salinan identik di klien; dibuktikan tes
// AG18–AG20). SEMUA nilai semantik (labelMakna, nadaWarna, posisiPersen,
// rentangTeks, selisihTarget) DIHITUNG PIPELINE dari polaritas config —
// helper di sini hanya memetakan nada → kelas warna pil / warna titik dan
// menyusun view-model kartu; tidak ada statistik atau polaritas yang
// dihitung di Space. Snapshot v1–v3 (field semantik absen) → mode
// "kosong": kartu tidak menampilkan apa pun tambahan (anggun).
export type NadaWarna = z.infer<typeof nadaWarnaShape>;

export const NADA_PILL_CLASS: Record<NadaWarna, string> = {
  positif: "bg-emerald-100 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-700",
  netral: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600",
  perhatian: "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700",
};
export { testResultShape } from "./leaf";
export { testCheckShape } from "./leaf";
export { checkValueShape } from "./leaf";
export { keyInfoShape } from "./leaf";
export { syncGateShape } from "./leaf";
export { syncLogEntryShape } from "./leaf";
export { syncTriggerShape } from "./leaf";
export { runRecordShape } from "./leaf";
export { olahragaInfoShape } from "./leaf";
export { nadaWarnaShape } from "./leaf";
export { selisihTargetShape } from "./leaf";
export { baselineMetricShape } from "./leaf";
export { baselineDayShape } from "./leaf";
export { baselinesShape } from "./leaf";
export { baselinesLenient } from "./leaf";
export { olahragaInfoLenient } from "./leaf";
