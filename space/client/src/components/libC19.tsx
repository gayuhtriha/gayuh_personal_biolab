// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 19 dari 38; perilaku identik, hanya struktur berkas.
import type { Dash, Day } from "../viewModels/libC01";
import { bahasaAwamTeks } from "../viewModels/libC02";
import type { AnalisisAktivitas } from "../viewModels/libC05";
import { analisisAktivitasView } from "../viewModels/libC06";
import { SECTION_TITLE_CLASS, fmtDateShort } from "./libC12";
import type { Detail, Glance } from "./libC12";
import { monthlyTrendsView } from "../viewModels/libC08";
import type { MonthlyAggLike } from "../viewModels/libC08";

// Step 0.6b (T6): fallback At a Glance TIDAK lagi menghitung apa pun
// dengan definisi sendiri — jalur ini hanya menampilkan FIELD LANGSUNG
// dari baris hari tersimpan. Tidak ada rata-rata 7 hari hitungan lokal
// (avg7dResting null → '—'), tidak ada weekTotal irisan bergulir
// (weekTotal null → '—'); total intensitas per hari adalah field
// intensityTotal baris itu sendiri. Breakdown stres & tahap tidur hanya
// dibuat pipeline → null di jalur fallback (batang/legenda disembunyikan).
export function buildGlanceFallback(days: Day[], today: Day): Glance {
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

export type Layers = NonNullable<Dash["layers"]>;

export function MonthlyTrends({ layers, months: monthsIn }: { layers: Layers; months: MonthlyAggLike[] }) {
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

export function RecordsStrip({ layers }: { layers: Layers }) {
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

export function RouteMap({ route }: { route: NonNullable<Detail["route"]> }) {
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

export function DetailStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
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
export function AnalisisPascaOlahragaSection({ entry }: { entry: AnalisisAktivitas | null | undefined }) {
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
