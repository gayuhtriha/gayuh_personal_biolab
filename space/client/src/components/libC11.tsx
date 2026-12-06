// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 11 dari 38; perilaku identik, hanya struktur berkas.
import { AlertTriangle, Bike, CircleDot, Dumbbell, Footprints, MapPin, Waves } from "lucide-react";
import { MALAM_COLORS, MALAM_LABELS, SIANG_COLORS, SIANG_LABELS, rincianDotView, stressCategory } from "../viewModels/libC01";
import type { BaselineDayEntry, Completeness, Day, MalamStatus, SiangStatus, StressRange } from "../viewModels/libC01";
import { ACTIVITY_FIELD_LABELS, fmtDurasiKartu } from "./libC10";
import type { ActivityCardField, ActivityCardInput } from "./libC10";
import { nf } from "./libC12";

export function fmtPaceDariDetikPerKm(secPerKm: number): string {
  let mm = Math.floor(secPerKm / 60);
  let ss = Math.round(secPerKm % 60);
  if (ss === 60) { mm += 1; ss = 0; }
  return `${mm}:${String(ss).padStart(2, "0")} /km`;
}

export function activityFieldValue(key: string, a: ActivityCardInput): string | null {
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

// Step v1.0 (zero-emoji): ikon kategori aktivitas garis tipis Lucide —
// dipetakan dari kategori baku pipeline (fallback tipe Garmin).
export function activityCategoryIcon(a: { type?: string | null; kategori?: string | null }): React.ReactNode {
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
export function hrZoneWidthsOf(hrZones: unknown): [number, number, number, number, number] | null {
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
export function RincianDot({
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
export function hrOutlierBadge(
  activity: { hrOutlier?: boolean | null; hrOutlierPeak?: number | null } | null | undefined,
  batas: number | null | undefined,
): string | null {
  if (!activity || activity.hrOutlier !== true) return null;
  const b = batas != null && Number.isFinite(batas) ? batas : 200;
  return `HR maks tidak wajar (> ${b} bpm)`;
}

// Chip lencana outlier HR bersama (amber) untuk kartu & halaman detail.
export function HrOutlierChip({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber)] px-2 py-0.5 text-xs font-semibold text-black" role="note" aria-label={text}>
      <AlertTriangle size={11} strokeWidth={1.5} aria-hidden /> {text}
    </span>
  );
}

// AG02: kunci kartu At a Glance yang dirender — Training Readiness TIDAK
// ada (tidak tersedia dari Garmin Personal API); tepat 7 kartu.
export const GLANCE_CARD_KEYS = ["heartRate", "intensityMinutes", "calories", "stress", "bodyBattery", "sleep", "hrvStatus"] as const;

export function glanceCardKeys(_glance: unknown): string[] {
  return [...GLANCE_CARD_KEYS];
}

// AG03/T3: pemetaan warna zona stres di SATU tempat (Rest = emerald,
// Low = lime, Medium = amber, High = red).
export const STRESS_ZONE_COLORS: Record<string, string> = {
  Rest: "#10b981",
  Low: "#84cc16",
  Medium: "#f59e0b",
  High: "#ef4444",
};

export function stressZoneColor(label: string | null | undefined): string {
  return (label != null ? STRESS_ZONE_COLORS[label] : undefined) ?? "var(--amber)";
}

export const STRESS_QUALIFIER_LABELS: Record<string, string> = {
  BALANCED: "Balanced",
  LOW: "Low",
  POOR: "Poor",
  UNBALANCED: "Unbalanced",
};

// AG03/T3: selama stressAvg valid, label & warna dari stressCategory
// (config) — stressQualifier mentah ("UNKNOWN" saat hari berjalan) TIDAK
// PERNAH ditampilkan; kualifier hanya dipakai bila avg null.
export function stressCardDisplay(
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
export function activitiesToday<T extends { startLocal: string }>(activities: T[], todayDate: string): T[] {
  return activities.filter((a) => a.startLocal.slice(0, 10) === todayDate);
}

// AG10: teks target langkah — di bawah target TIDAK memuat "terlampaui";
// steps null → "—".
export function stepsGoalText(steps: number | null | undefined, goal: number | null | undefined): string {
  if (steps == null) return "—";
  if (goal == null || goal <= 0) return `${nf.format(steps)} langkah`;
  const pct = Math.round((steps / goal) * 100);
  if (steps >= goal) return `Target tercapai — ${pct}% dari target, terlampaui ${nf.format(steps - goal)} langkah`;
  return `${pct}% dari target · kurang ${nf.format(goal - steps)} langkah lagi`;
}

export function fmtPctId(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${v.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

// Jam desimal dari pipeline (mis. 9.46) → format Indonesia "9,5".
export function fmtJamId(v: number | null | undefined): string {
  if (v == null) return "—";
  return v.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

export const PENANDA_LABELS: Record<string, string> = {
  tidur_pendek: "Tidur pendek",
  pola_menyimpang: "Pola pemakaian menyimpang",
  proksi_selisih: "Proksi pembanding berselisih",
};

export function penandaLabel(jenis: string): string {
  return PENANDA_LABELS[jenis] ?? jenis.replace(/_/g, " ");
}

// Ambang kelengkapan dari config.json pipeline (kunci tetap v2.3); nilai
// ditampilkan apa adanya dari payload — cakupan berupa pecahan (0,9 = 90%).
export const THRESHOLD_KEYS: { key: string; label: string }[] = [
  { key: "siang_penuh_cakupan", label: "Siang PENUH — cakupan bangun ≥" },
  { key: "siang_standar_jam", label: "Siang STANDAR — jam pakai ≥" },
  { key: "siang_parsial_jam", label: "Siang PARSIAL — jam pakai ≥" },
  { key: "konfirmasi_tidur_jam", label: "Penanda tidur pendek — tidur <" },
  { key: "deviasi_pola_jam", label: "Penanda deviasi pola — menyimpang >" },
  { key: "toleransi_proksi_menit", label: "Toleransi selisih proksi" },
  { key: "jendela_profil_hari", label: "Jendela profil pemakaian" },
];

export function fmtThresholdValue(key: string, v: number | null | undefined): string {
  if (v == null) return "—";
  if (key === "siang_penuh_cakupan") return fmtPctId(v * 100);
  if (key === "jendela_profil_hari") return `${nf.format(v)} hari`;
  if (key === "toleransi_proksi_menit") return `${nf.format(v)} mnt`;
  return `${fmtJamId(v)} jam`;
}

export const CONFIRMATION_ANSWER_OPTIONS = [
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
export function todayJakartaClient(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function displayMalamStatus(c: Completeness, date: string, todayStr: string): MalamStatus {
  if (c.berjalan === true && date === todayStr) return "BERJALAN";
  if (c.malam.status === "BERJALAN") {
    // Baris kontrak lama: BERJALAN hanya sah untuk tanggal hari ini.
    return date === todayStr && c.berjalan !== false ? "BERJALAN" : "PARSIAL";
  }
  return c.malam.status;
}

export function displaySiangStatus(c: Completeness, date: string, todayStr: string): SiangStatus {
  if (c.berjalan === true && date === todayStr) return "BERJALAN";
  if (c.siang.status === "BERJALAN") {
    return date === todayStr && c.berjalan !== false ? "BERJALAN" : "PARSIAL";
  }
  return c.siang.status;
}

// Penjaga yang sama untuk status mentah di ringkasan Diagnostik (antrean
// konfirmasi tidak membawa flag berjalan): "BERJALAN" hanya tampil untuk
// tanggal hari ini klien; tanggal lampau tidak pernah tampil BERJALAN.
export function displayRawStatus(status: string, date: string, todayStr: string): string {
  if (status === "BERJALAN" && date !== todayStr) return "PARSIAL";
  return status;
}

// Tooltip satu titik: dimensi + status SAAT TAMPIL + alasan dimensi itu +
// penanda hari + penanda finalitas SEMENTARA + jam terpakai (semua angka
// format Indonesia, semua dari pipeline).
export function completenessDimTitle(c: Completeness, dim: "malam" | "siang", date: string, todayStr: string): string {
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

export function CompletenessDot({ c, dim, date, todayStr, size = 9 }: { c: Completeness | null | undefined; dim: "malam" | "siang"; date: string; todayStr: string; size?: number }) {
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

export function CompletenessLegend({ days }: { days: Day[] }) {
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
