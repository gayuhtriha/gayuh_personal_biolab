// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 18 dari 38; perilaku identik, hanya struktur berkas.
import { Suspense, lazy, useState } from "react";
// WP-5 lanjutan (batas muat malas): grafik detak jantung hari ini memakai
// pustaka grafik (Recharts) — dimuat malas agar Recharts keluar dari
// bundel awal.
const HrTodayChart = lazy(() => import("./HrTodayChart").then((m) => ({ default: m.HrTodayChart })));
import { BatteryCharging, Check, ChevronDown, Flame, Heart, HeartPulse, Moon, Waves, Zap } from "lucide-react";
import { BODY_BATTERY_CARD_TITLE, HR_CARD_SPAN, fmtBaselineNum, hrChartData, hrvCardView, sleepCardView, stressRangesOf } from "../viewModels/libC01";
import { wawasanStripView } from "../viewModels/libC02";
import type { KartuHarian, Kesiapan, KonteksHidup, RadarAnomali, StresResiliensi, WawasanAtAGlance } from "../viewModels/libC02";
import type { PhysicalStrain } from "../viewModels/libC06";
import { BaselineRangeBar, SemanticPill } from "./libC10";
import { fmtPctId, glanceCardKeys, stressCardDisplay, stressZoneColor } from "./libC11";
import { GlanceCard, Ring, SECTION_TITLE_CLASS, dayInitial, fmtClock, fmtDateShort, fmtDesId, fmtHours, nf } from "./libC12";
import type { Glance } from "./libC12";
import { PhysicalStrainNeuralRecoveryCard } from "./libC13";
import { KartuHarianCard, KonteksHidupBaris, WawasanStrip } from "./libC14";
import { KesiapanCard, RadarKondisiCard } from "./libC15";
import { StresKetahananExpander } from "./libC16";
import { DeviasiMultiSinyalCard, KotakSinyalAktif } from "./libC17";
import type { Baselines, DashConfig, F01Deviasi, FiturGelombang1 } from "../viewModels/libC01";

export function AtAGlance({ glance, config, sementara, baselines, respirasiTidur, physicalStrain, fiturGelombang1, wawasan, f01, kartuHarian, kesiapan, konteksHidup, radarAnomali, stresResiliensi }: { glance: Glance; config: DashConfig | null; sementara?: boolean; baselines?: Baselines | null; respirasiTidur?: number | null; physicalStrain?: PhysicalStrain | null; fiturGelombang1?: FiturGelombang1 | null; wawasan?: WawasanAtAGlance | null; f01?: F01Deviasi | null; kartuHarian?: KartuHarian | null; kesiapan?: Kesiapan | null; konteksHidup?: KonteksHidup | null; radarAnomali?: RadarAnomali | null; stresResiliensi?: StresResiliensi | null }) {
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
      <KotakSinyalAktif items={[
        radarAnomali ? <RadarKondisiCard key="radar" block={radarAnomali} /> : null,
        f01 ? <DeviasiMultiSinyalCard key="deviasi" f01={f01} /> : null,
      ]} />
      {/* D189-G (perbaikan audit penempatan): laci Brief Malam TIDAK
          lagi dirender di sini — kartu Peta Panas Ritme Hari wajib
          tampil di atas SETIAP laci kartu, jadi lacinya pindah ke
          deretan laci lapisan 2 di DashboardContentA, tepat sesudah
          kartu Peta Panas (isi & judul laci tidak berubah). */}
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
              <Suspense
                fallback={(
                  <div className="flex h-20 w-full items-center justify-center" role="status" aria-label="Memuat grafik detak jantung">
                    <p className="text-xs text-[var(--dim)]">Memuat grafik…</p>
                  </div>
                )}
              >
                <HrTodayChart hrData={hrData} />
              </Suspense>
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
