// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 38 dari 38; perilaku identik, hanya struktur berkas.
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
import { ChevronDown, X } from "lucide-react";
import { MALAM_LABELS, SIANG_LABELS, rincianDateCellView } from "../viewModels/libC01";
import { bahasaAwamTeks } from "../viewModels/libC02";
import { lonjakanSesiUntukAktivitas } from "../viewModels/libC05";
import { TREN_RANGE_LABELS, TREN_SAKLAR_AKTIF_CLASS } from "../viewModels/libC07";
import { TREN_RANGE_OPTIONS, gabungMonthlyKanonis, trenSectionTitle } from "../viewModels/libC08";
import { LifeEventMarker, lifeEventMarkers } from "../components/libC10";
import type { ActivityCardInput } from "../components/libC10";
import { CompletenessDot, CompletenessLegend, HrOutlierChip, RincianDot, activityCardFields, activityCategoryIcon, displayMalamStatus, displaySiangStatus, hrOutlierBadge, hrZoneWidthsOf } from "../components/libC11";
import { ChartCard, ChartTickWithCompleteness, SECTION_TITLE_CLASS, StatTile, actLabel, actWhen, fmtDateShort, fmtHours, nf, tooltipStyle } from "../components/libC12";
import { BebanLuarOlahragaCard, SPORT_ZONE_COLORS, SportsSummary7dCard } from "../components/libC13";
import { PetaPengaruhTidurCard, RencanaPekanIniCard } from "../components/libC16";
import { PanelMingguanCard, TidurKeteraturanHutangCard } from "../components/libC17";
import { MonthlyTrends } from "../components/libC19";
import type { AppShell } from "./libC36";

export function DashboardContentB({ s }: { s: AppShell }) {
  const { activeTab, setSelectedId, trenRange, setTrenRange, rata14Open, setRata14Open, rincianInfo, setRincianInfo, actFilter, setActFilter, data, days, filteredActs, ins, completenessByTick, dotsByTick, lifeMarkersByTick, trenDays, avgSteps, avgSleepH, avgHrv, avgRhr, avgStress, trenStats, avgBb, trenLabel, hrvBand, todayStrClient, dashConfig } = s;
  return (<>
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
                    {ins.texts.map((tx: any, i: any) => (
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
                    onClick={() => setRata14Open((v: any) => !v)}
                    onKeyDown={(e: any) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRata14Open((v: any) => !v); } }}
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
                    <StatTile label="Stres rata-rata" value={ins.stress.avg != null ? ins.stress.avg.toLocaleString("id-ID") : "—"} unit="/ 100" sub={`Kategori ${ins.stress.label ?? "—"} · ${ins.stress.zoneDays.map((z: any) => `${z.label} ${z.count} hari`).join(" · ") || "—"}`} color="var(--amber)" />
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
                    className={`min-h-[44px] rounded-full px-3.5 text-xs font-semibold ring-1 transition ${actFilter === f.id ? "bg-[#22c55e] text-[#0f172a] shadow-sm ring-[#22c55e]" : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)] hover:text-[var(--text)]"}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {filteredActs.length === 0 ? (
                <p className="mt-3 rounded-lg bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">Tidak ada aktivitas pada kategori ini.</p>
              ) : null}
              <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredActs.map((a: any) => {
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
  </>);
}
