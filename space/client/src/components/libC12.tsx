// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 12 dari 38; perilaku identik, hanya struktur berkas.
import { MALAM_COLORS, SEMENTARA_BADGE_CLASS, SIANG_COLORS } from "../viewModels/libC01";
import type { Dash, Day } from "../viewModels/libC01";
import { completenessDimTitle, displayMalamStatus, displaySiangStatus } from "./libC11";
import type { LifeEventMarkers } from "./libC10";

// Step 0.6b (AG11): titik kelengkapan per tanggal untuk baris di bawah
// sumbu grafik Tren — tepat satu entri per hari (tidak ada tanggal
// dibuang), label tanggal LENGKAP, warna dari status dasar + flag
// berjalan (aturan tampil yang sama dengan Rincian Harian: LENGKAP/PENUH
// hijau, STANDAR teal, PARSIAL amber, KOSONG merah, BERJALAN biru).
// Salinan klien dari helper murni server yang dibuktikan tes AG11.
export function trendDots(days: Day[], todayStr: string): { date: string; label: string; malamColor: string; siangColor: string }[] {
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
export function ChartTickWithCompleteness(props: {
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

export const nf = new Intl.NumberFormat("id-ID");

// Gelombang 1: format desimal Indonesia untuk angka FINAL pipeline (UI
// tidak menghitung ulang). null = "belum cukup data" (SPEC aturan 2:
// null tidak pernah ditampilkan sebagai 0).
export function fmtDes1Id(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function fmtDesId(v: number | null | undefined, maxFrac = 2): string {
  if (v == null || !Number.isFinite(v)) return "belum cukup data";
  return v.toLocaleString("id-ID", { maximumFractionDigits: maxFrac });
}

export function fmtDesTanda(v: number | null | undefined, maxFrac = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const s = Math.abs(v).toLocaleString("id-ID", { maximumFractionDigits: maxFrac });
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

// Step 0.5c (label tahun): tahun acuan label tanggal = tahun asOf snapshot
// yang sedang tampil. fmtDateShort menyertakan tahun HANYA bila tahun
// tanggalnya berbeda dari tahun acuan itu; label tahun yang sama tidak
// berubah. Acuan dipasang Dashboard/Diagnostik dari snapshotAsOf tersimpan
// (fallback: tanggal terbit snapshot) setiap data termuat.
export let snapshotRefYear: number | null = null;

export function setSnapshotRefYear(isoDateOrNull: string | null | undefined): void {
  if (!isoDateOrNull) return;
  const y = Number(isoDateOrNull.slice(0, 4));
  if (Number.isFinite(y) && y > 0) snapshotRefYear = y;
}

export function fmtDateShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const year = Number(iso.slice(0, 4));
  const includeYear = snapshotRefYear != null && Number.isFinite(year) && year !== snapshotRefYear;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", ...(includeYear ? { year: "numeric" as const } : {}), timeZone: "Asia/Jakarta" }).format(d);
}

export function fmtDateFull(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

export function fmtDateWithYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

// Penataan UI/UX: SATU gaya judul seksi untuk semua tab (Title Case,
// tanpa kapital penuh, satu tingkat heading untuk seksi setara).
export const SECTION_TITLE_CLASS = "text-xl font-semibold text-[var(--text)]";

export function SectionHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      {sub ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{sub}</p> : null}
    </div>
  );
}

export function fmtDayTick(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

export function sleepHours(sec: number | null): number {
  return sec == null ? 0 : Math.round((sec / 3600) * 10) / 10;
}

export function fmtHours(sec: number | null): string {
  if (sec == null) return "—";
  // Step 0.6b (T8g): menit yang terbulatkan menjadi 60 harus menaikkan jam
  // (carry) — sisa 3.570+ detik tidak boleh menghasilkan "60 mnt".
  let h = Math.floor(sec / 3600);
  let m = Math.round((sec % 3600) / 60);
  if (m === 60) { h += 1; m = 0; }
  return h > 0 ? `${h} jam ${m} mnt` : `${m} mnt`;
}

export function fmtDur(sec: number | null): string {
  if (sec == null) return "—";
  const totalSec = Math.round(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}j ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function fmtKm(m: number | null): string {
  if (m == null) return "—";
  return `${(m / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`;
}

export function actLabel(type: string): string {
  if (type === "running") return "Lari";
  if (type === "trail_running") return "Trail Run";
  if (type === "tennis_v2") return "Tenis";
  if (type === "lap_swimming") return "Renang";
  return type;
}

export function actWhen(startLocal: string): string {
  const datePart = startLocal.slice(0, 10);
  const timePart = startLocal.slice(11, 16);
  return `${fmtDateShort(datePart)} · ${timePart} WIB`;
}

export function effectLabel(raw: string | null): string | null {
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

export function StatTile({ label, value, unit, sub, color }: { label: string; value: string; unit?: string; sub?: string; color: string }) {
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

export function ChartCard({ title, unit, children, footer }: { title: string; unit: string; children: React.ReactNode; footer?: string }) {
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

export const tooltipStyle = {
  backgroundColor: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--text)",
  fontSize: 12,
} as const;

export type Glance = NonNullable<Dash["atAGlance"]>;

export type Detail = Dash["activityDetails"][string];

export function fmtClock(iso: string | null | undefined): string {
  if (!iso || iso.length < 16) return "—";
  return iso.slice(11, 16);
}

export function fmtKmh(mps: number | null | undefined): string {
  if (mps == null) return "—";
  return `${(mps * 3.6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km/jam`;
}

export function paceFromSpeed(mps: number | null | undefined): string | null {
  if (mps == null || mps < 0.3) return null;
  const secPerKm = 1000 / mps;
  let mm = Math.floor(secPerKm / 60);
  let ss = Math.round(secPerKm % 60);
  if (ss === 60) { mm += 1; ss = 0; }
  return `${mm}:${String(ss).padStart(2, "0")} /km`;
}

export function fmtPaceTick(v: number): string {
  const totalSec = Math.round(v * 60);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}

// Step 0.6b (T8c): inisial hari DUA huruf tak ambigu (Senin & Sabtu &
// Minggu tidak lagi sama-sama "S"): Sn, Sl, Rb, Km, Jm, Sb, Mg.
export const DAY_INITIALS_2 = ["Mg", "Sn", "Sl", "Rb", "Km", "Jm", "Sb"];

export function dayInitial(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return DAY_INITIALS_2[d.getDay()] ?? "—";
}

export function splitLabel(raw: string | null | undefined): string {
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

export function Ring({ pct, size = 108, stroke = 10, color, children }: { pct: number | null; size?: number; stroke?: number; color: string; children: React.ReactNode }) {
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

export function GlanceCard({ icon, title, sub, badge, className, children }: { icon: React.ReactNode; title: string; sub?: string; badge?: string; className?: string; children: React.ReactNode }) {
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
