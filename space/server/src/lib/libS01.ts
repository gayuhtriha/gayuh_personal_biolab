// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 1 dari 27; perilaku identik, hanya struktur berkas.
import { dayCompletenessShape } from "./leaf";
import { stressRangeShape } from "./leaf";
import { snapshotConfigShape } from "./leaf";
import { followupShape } from "./leaf";
import { settingsChangesShape } from "./leaf";
import { settingsRequestShape } from "./leaf";
import { completenessSummaryShape } from "./leaf";
import { z } from "@hatch/space-sdk";




















export type StressRange = z.infer<typeof stressRangeShape>;



export type SnapshotConfig = z.infer<typeof snapshotConfigShape>;



export type FollowupState = z.infer<typeof followupShape>;





// FALLBACK STANDAR GARMIN — satu-satunya tempat rentang/label standar boleh
// muncul di kode Space selain tes (Step 0.6a butir B): dipakai HANYA bila
// blok config belum tersimpan (snapshot lama). Begitu config tiba lewat
// snapshot, semua label & ambang dibaca dari config itu.
export const FALLBACK_STRESS_RANGES: StressRange[] = [
  { min: 0, max: 25, label: "Rest" },
  { min: 26, max: 50, label: "Low" },
  { min: 51, max: 75, label: "Medium" },
  { min: 76, max: 100, label: "High" },
];

export const FALLBACK_HRV_LABELS = ["Balanced", "Unbalanced", "Low", "Poor"];

export const FALLBACK_SLEEP_PHASE_LABELS = ["Deep", "Light", "REM", "Awake"];

// Helper label MURNI (aturan yang sama persis diterapkan klien): kategori
// stres dari rentang config yang memuat nilai (batas inklusif); nilai di
// luar semua rentang / kosong → null. Inilah satu-satunya pemetaan
// angka→label stres di Space (D5 v2) — dibuktikan tes T02/T03.
export function stressCategory(value: number | null | undefined, ranges: StressRange[] | null | undefined): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const rs = ranges && ranges.length ? ranges : FALLBACK_STRESS_RANGES;
  const hit = rs.find((r) => value >= r.min && value <= r.max);
  return hit ? hit.label : null;
}

// Label status HRV sebagai istilah Garmin bahasa Inggris dari
// config.label.hrv: nilai tersimpan berbahasa Indonesia dipetakan menurut
// urutan daftar (Seimbang→0, Tidak Seimbang→1, Rendah→2, Buruk→3); nilai
// yang sudah Inggris (termasuk kode huruf besar "BALANCED") dinormalkan ke
// label config pada posisi yang sama; nilai lain dibiarkan apa adanya.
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



export type SettingsChanges = z.infer<typeof settingsChangesShape>;



export type SettingsRequest = z.infer<typeof settingsRequestShape>;

// Meratakan perubahan bersarang menjadi daftar "jalur.titik=nilai" untuk
// --set CLI config_store.py (angka dalam format titik desimal mesin, null
// → "null" JSON, string → literal string JSON berpetik). Petik JSON pada
// string WAJIB (D188-G, menutup F-2): _parse_value di config_store.py
// menafsir nilai lewat json.loads, sehingga firmware "29.52" tanpa petik
// sampai sebagai angka desimal dan ditolak validator (exit 3), dan
// "29.50" tanpa petik akan kehilangan nol akhirnya ("29.5"). Dengan
// petik, json.loads mengembalikan string persis seperti yang diketik.
// FUNGSI MURNI — dibuktikan tes T04 + tests/d188bagian1.test.tsx.
export function flattenSettingsChanges(changes: SettingsChanges | null): string[] {
  if (!changes) return [];
  const out: string[] = [];
  const walk = (prefix: string, obj: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      const path = prefix ? `${prefix}.${k}` : k;
      if (v !== null && typeof v === "object") walk(path, v as Record<string, unknown>);
      else out.push(`${path}=${v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : String(v)}`);
    }
  };
  walk("", changes as Record<string, unknown>);
  return out.sort();
}

// Persiapan eksekusi permintaan pengaturan — FUNGSI MURNI yang dipakai
// saveSettings/resetSettings/saveFreshnessSettings saat menyimpan
// permintaan DAN dibuktikan tes T04 dengan fixture: menghasilkan daftar
// --set + expectedVersion, dan mendeteksi versi dasar yang basi terhadap
// versi config saat ini. Reset aman TIDAK PERNAH membawa perubahan
// kelengkapan (ambang kalibrasi aktif dipertahankan pipeline lewat
// reset-defaults tanpa --force).
export interface SettingsCliPlan {
  setArgs: string[];
  expectedVersion: number | null;
  stale: boolean;
  preservesCalibration: boolean;
}

export function prepareSettingsCliPlan(
  req: { kind: "set" | "reset"; changes: SettingsChanges | null; expectedVersion: number | null },
  currentConfigVersion: number | null,
): SettingsCliPlan {
  return {
    setArgs: req.kind === "set" ? flattenSettingsChanges(req.changes) : [],
    expectedVersion: req.expectedVersion,
    stale: currentConfigVersion != null && req.expectedVersion != null && currentConfigVersion !== req.expectedVersion,
    preservesCalibration: req.kind === "reset",
  };
}







export type DayCompleteness = z.infer<typeof dayCompletenessShape>;

export type CompletenessSummary = z.infer<typeof completenessSummaryShape>;









// Baris daily_health menyimpan completeness sebagai JSON teks; parse yang
// gagal (baris rusak ATAU baris lama berbentuk v1 satu-status) diperlakukan
// sama seperti snapshot lama tanpa data kelengkapan: null.
export function parseStoredCompleteness(raw: string | null | undefined): DayCompleteness | null {
  if (!raw) return null;
  try {
    const p = dayCompletenessShape.safeParse(JSON.parse(raw));
    return p.success ? p.data : null;
  } catch {
    return null;
  }
}




export { malamStatusShape } from "./leaf";
export { siangStatusShape } from "./leaf";
export { penandaShape } from "./leaf";
export { dayCompletenessShape } from "./leaf";
export { completenessThresholdsShape } from "./leaf";
export { stressRangeShape } from "./leaf";
export { snapshotConfigShape } from "./leaf";
export { followupShape } from "./leaf";
export { settingsChangesShape } from "./leaf";
export { settingsRequestShape } from "./leaf";
export { calibrationGapShape } from "./leaf";
export { calibrationRecordShape } from "./leaf";
export { completenessSummaryShape } from "./leaf";
export { completenessDigestShape } from "./leaf";
export { activityInput } from "./leaf";
export { completenessDigestLenient } from "./leaf";
export { completenessSummaryLenient } from "./leaf";
export { dayInput } from "./leaf";
export { followupLenient } from "./leaf";
export { snapshotConfigLenient } from "./leaf";
export { dayCompletenessLenient } from "./leaf";
