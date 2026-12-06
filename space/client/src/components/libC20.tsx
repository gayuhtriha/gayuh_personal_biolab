// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 20 dari 38; perilaku identik, hanya struktur berkas.
import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
// WP-5 lanjutan (batas muat malas): grafik seri aktivitas memakai pustaka
// grafik (Recharts) — dimuat malas agar Recharts keluar dari bundel awal
// (berkas ini juga memuat helper murni yang dipakai sinkron panel chat).
const ActivitySeriesCharts = lazy(() => import("./ActivitySeriesCharts").then((m) => ({ default: m.ActivitySeriesCharts })));
import { api } from "../api";
import type { Act, Dash } from "../viewModels/libC01";
import type { KecerdasanLari } from "../viewModels/libC02";
import { seriAktivitasView, seriGrafikData } from "../viewModels/libC04";
import type { SeriPoint } from "../viewModels/libC04";
import type { AnalisisAktivitas } from "../viewModels/libC05";
import { KEMBALI_LENGKET_CLASS } from "../viewModels/libC07";
import { detailShowsElevation } from "./libC10";
import { HrOutlierChip, activityCategoryIcon, hrOutlierBadge } from "./libC11";
import { actLabel, effectLabel, fmtDateFull, fmtDur, fmtKm, fmtKmh, nf, paceFromSpeed, splitLabel } from "./libC12";
import type { Detail } from "./libC12";
import { AnalisisPascaOlahragaSection, DetailStat, RouteMap } from "./libC19";
import { KecerdasanLariSection } from "./libC16";

export function ActivityDetailView({ act, detail, onBack, hrOutlierBatas, analisis, kecerdasanLari }: { act: Act; detail: Detail | undefined; onBack: () => void; hrOutlierBatas?: number | null; analisis?: AnalisisAktivitas | null; kecerdasanLari?: KecerdasanLari | null }) {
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
        <Suspense
          fallback={(
            <section aria-label="Grafik aktivitas" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
              <div className="flex h-36 w-full items-center justify-center" role="status" aria-label="Memuat grafik aktivitas">
                <p className="text-xs text-[var(--dim)]">Memuat grafik…</p>
              </div>
            </section>
          )}
        >
          <ActivitySeriesCharts seriesData={seriesData} showElev={showElev} hasElev={hasElev} />
        </Suspense>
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

export const SUGGESTED_QUESTIONS = [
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
export const SUGGESTED_GROUPS = [
  { label: "Tidur", questions: ["Bagaimana kualitas tidur saya minggu ini?"] },
  { label: "Latihan", questions: ["Apakah kondisi saya cukup baik untuk lari hari ini?", "Bandingkan lari terakhir saya dengan lari sebelumnya"] },
  { label: "Tren", questions: ["Bagaimana tren tidur saya dibanding bulan lalu?"] },
  { label: "Rekor", questions: ["Apa tidur terburuk saya tahun ini?"] },
] as const;

export function renderRichText(text: string) {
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
export interface ChatSupportData {
  dailyHistoryCompact: string | null;
  monthlyAggregates: Dash["monthlyAggregates"];
  baselines: Dash["baselines"];
  lifeEvents: Dash["lifeEvents"];
  ambientStrain: Dash["ambientStrain"];
  snapshotAsOf: string | null;
}

export const DAILY_HISTORY_HEADER = "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT";

export interface CompactDayRow {
  date: string;
  hrv: number | null;
  rhr: number | null;
  tidurJam: number | null;
  skorTidur: number | null;
  stres: number | null;
  olahraga: string;
  event: string;
}

export function parseCompactNum(cell: string | undefined): number | null {
  if (cell == null) return null;
  const t = cell.trim().replace(",", ".");
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseDailyHistoryCompact(table: string | null | undefined): CompactDayRow[] {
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

export type EvidenceMetric = "hrv" | "rhr" | "tidur" | "skorTidur" | "stres";

export const EVIDENCE_METRIC_LABEL: Record<EvidenceMetric, string> = {
  hrv: "Variasi detak jantung (HRV)", rhr: "Detak jantung istirahat", tidur: "Durasi Tidur", skorTidur: "Skor Tidur", stres: "Stres",
};

export const EVIDENCE_METRIC_BASELINE_KEY: Record<EvidenceMetric, string | null> = {
  hrv: "hrv", rhr: "rhr", tidur: "tidur", skorTidur: null, stres: "stres",
};

export function compactMetricValue(row: CompactDayRow, metric: EvidenceMetric): number | null {
  switch (metric) {
    case "hrv": return row.hrv;
    case "rhr": return row.rhr;
    case "tidur": return row.tidurJam;
    case "skorTidur": return row.skorTidur;
    case "stres": return row.stres;
  }
}

export interface EvidenceMonthlyLike {
  month: string;
  hrvMinDate?: string | null; hrvMaxDate?: string | null;
  rhrMinDate?: string | null; rhrMaxDate?: string | null;
  sleepMinDate?: string | null; sleepMaxDate?: string | null;
  stressMinDate?: string | null; stressMaxDate?: string | null;
  sleepScoreMinDate?: string | null; sleepScoreMaxDate?: string | null;
}

export function monthlyExtremeDate(entry: EvidenceMonthlyLike, metric: EvidenceMetric, kind: "min" | "max"): string | null {
  switch (metric) {
    case "hrv": return (kind === "min" ? entry.hrvMinDate : entry.hrvMaxDate) ?? null;
    case "rhr": return (kind === "min" ? entry.rhrMinDate : entry.rhrMaxDate) ?? null;
    case "tidur": return (kind === "min" ? entry.sleepMinDate : entry.sleepMaxDate) ?? null;
    case "stres": return (kind === "min" ? entry.stressMinDate : entry.stressMaxDate) ?? null;
    case "skorTidur": return (kind === "min" ? entry.sleepScoreMinDate : entry.sleepScoreMaxDate) ?? null;
  }
}

export interface MatchedEvidenceTimelineEntry {
  label: "H-2" | "H-1" | "Hari-H";
  tanggal: string;
  tidurJam: number | null;
  skorTidur: number | null;
  olahraga: string;
  stres: number | null;
  hrv: number | null;
  rhr: number | null;
}

export interface MatchedEvidence {
  targetDate: string;
  metricSummary: { metric: EvidenceMetric; label: string; value: number | null; baselineRange: string | null };
  detectedDrivers: string[];
  timeline3d: MatchedEvidenceTimelineEntry[];
  windowDates: string[];
}

export const EVIDENCE_MONTHS_ID: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
  juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
};
