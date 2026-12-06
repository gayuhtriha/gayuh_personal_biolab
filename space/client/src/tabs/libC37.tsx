// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 37 dari 38; perilaku identik, hanya struktur berkas.
// WP-5 lanjutan (batas muat malas): grafik Langkah per Hari di Dashboard
// memakai pustaka grafik (Recharts) — dimuat malas lewat LangkahTrenChart
// agar Recharts keluar dari bundel awal.
import { MALAM_LABELS, SIANG_LABELS } from "../viewModels/libC01";
import { ambientStatusMeta } from "../viewModels/libC06";
import type { AmbientStatus } from "../viewModels/libC06";
import { RINGKASAN_HARI_INI_LAYOUT_CLASS, glosariumView } from "../viewModels/libC08";
import type { ActivityCardInput } from "../components/libC10";
import { CompletenessDot, HrOutlierChip, activityCardFields, activityCategoryIcon, displayMalamStatus, displaySiangStatus, fmtJamId, fmtPctId, hrOutlierBadge, stepsGoalText } from "../components/libC11";
import { ChartCard, SECTION_TITLE_CLASS, SectionHeading, actLabel, actWhen, fmtDateFull, fmtDateShort, fmtDes1Id, fmtKm, nf } from "../components/libC12";
import { BebanLatihanCard, BriefMalamCard, PelatihTidurCard, PolaWawasanCard } from "../components/libC15";
import { HrMalamCard, KerataanMingguCard, LaporanPdfCard, PitaHrvCard } from "../components/libC16";
import { KotakSinyalAktif, LaciKartuKalibrasi, LaciKartuTenang } from "../components/libC17";
import { KartuPetaPanasDetak } from "../components/KartuPetaPanasDetak";
import { KartuPlugin } from "../components/PluginCards";
import { bagiKartuPlugin, semuaKartuPlugin } from "../viewModels/pluginsView";
import { HR_MALAM_JUDUL, PITA_HRV_JUDUL } from "../viewModels/libC03";
import { KERATAAN_JUDUL } from "../viewModels/libC04";
import { AtAGlance } from "../components/libC18";
import { RecordsStrip } from "../components/libC19";
import { ActivityDetailView } from "../components/libC20";
import type { AppShell } from "./libC36";
import { Suspense, lazy } from "react";
// WP-5 (D174-G): tab Tren & Aktivitas (grafik Recharts besar) dimuat malas —
// hanya diunduh saat tabnya benar-benar dirender, bukan di bundel awal.
const DashboardContentB = lazy(() => import("./libC38").then((m) => ({ default: m.DashboardContentB })));
const LangkahTrenChart = lazy(() => import("../components/LangkahTrenChart").then((m) => ({ default: m.LangkahTrenChart })));
// Penutupan WP-5 (D180-G): empat panel tab sekunder dimuat malas penuh —
// Chat, Diagnostik, Pengaturan, dan Jurnal hanya diunduh saat tabnya
// benar-benar dibuka, sehingga keluar dari bundel awal. Tab Dashboard
// (tab awal) tetap dimuat sinkron.
const ChatPanel = lazy(() => import("./libC25").then((m) => ({ default: m.ChatPanel })));
const DiagnosticsPanel = lazy(() => import("./libC31").then((m) => ({ default: m.DiagnosticsPanel })));
const SettingsPanel = lazy(() => import("../components/libC33").then((m) => ({ default: m.SettingsPanel })));
const JournalPanel = lazy(() => import("./libC36").then((m) => ({ default: m.JournalPanel })));
// Penanda muat kecil untuk panel malas di atas — konsisten dengan
// fallback grafik yang sudah ada ("Memuat grafik…").
const PANEL_FALLBACK = (
  <div className="mt-4 flex items-center justify-center rounded-[var(--radius)] bg-[var(--surface)] p-6 ring-1 ring-[var(--border)]" role="status" aria-label="Memuat panel">
    <p className="text-xs text-[var(--dim)]">Memuat…</p>
  </div>
);

export function AppTabsSwitch({ s }: { s: AppShell }) {
  const { activeTab, setActiveTab, selectedId, setSelectedId, data, today, selectedAct, dashConfig } = s;
  return (<>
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
          <Suspense fallback={PANEL_FALLBACK}><DiagnosticsPanel /></Suspense>
        ) : activeTab === "pengaturan" ? (
          <Suspense fallback={PANEL_FALLBACK}><SettingsPanel config={data.config} settingsRequest={data.settingsRequest} baselines={data.baselines} /></Suspense>
        ) : activeTab === "jurnal" ? (
          <Suspense fallback={PANEL_FALLBACK}><JournalPanel lifeEvents={data.lifeEvents} requests={data.lifeEventRequests} config={data.config} healthRecords={data.healthRecords} healthRequests={data.healthRecordRequests} /></Suspense>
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
            <Suspense fallback={PANEL_FALLBACK}>
              <ChatPanel
                variant="page"
                contextPill={data.meta ? `Konteks data aktif · snapshot ${fmtDateShort(data.meta.generatedForDate)} (salinan data tersimpan) · 14 hari terakhir + agregat bulanan + database historis (Lapisan 3)` : "Konteks data aktif · data Garmin tersimpan"}
                onCatatLab={() => setActiveTab("jurnal")}
                support={{ dailyHistoryCompact: data.dailyHistoryCompact, monthlyAggregates: data.monthlyAggregates, baselines: data.baselines, lifeEvents: data.lifeEvents, ambientStrain: data.ambientStrain, snapshotAsOf: data.snapshotAsOf }}
                loggerData={{ lifeEvents: data.lifeEvents, requests: data.lifeEventRequests, snapshotAsOf: data.snapshotAsOf }}
              />
            </Suspense>
          </div>
        ) : !data.hasData || !today ? (
          <div className="mt-4 block rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center ring-1 ring-[var(--border)]">
            <p className="font-semibold text-[var(--text)]">Belum ada data Garmin</p>
            <p className="mt-2 text-sm text-[var(--dim)]">Tekan Perbarui untuk menarik data terbaru dari Garmin Connect.</p>
          </div>
        ) : (
          <>
            <DashboardContentA s={s} />
            <Suspense fallback={null}><DashboardContentB s={s} /></Suspense>
          </>
        )}
  </>);
}

export function DashboardContentA({ s }: { s: AppShell }) {
  const { activeTab, setActiveTab, setSelectedId, trenRange, data, today, todayActs, glance, completenessByTick, dotsByTick, lifeMarkersByTick, trenDays, avgSteps, trenStats, trenLabel, todayStrClient, dashConfig, stepPct, ringR, ringC } = s;
  // WP-9 (D179-G): tujuh kartu plugin FP-01..FP-07 dari blok
  // snapshot tersimpan — perhatian tinggi/pantau ke Kotak
  // Sinyal Aktif; tenang/kalibrasi/belum terbit ke Laci.
  const pluginBagi = bagiKartuPlugin(semuaKartuPlugin(data));
  return (<>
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
                konteksHidup={data.konteksHidup}
                radarAnomali={data.radarAnomali}
                stresResiliensi={data.stresResiliensi}
              />
            </div>
          ) : null}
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
                      {todayActs.map((a: any) => {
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

            {/* D189-G Bagian 3c: kartu Peta Panas Ritme Hari — TAMPIL
                TERBUKA PERMANEN di permukaan utama, tepat di bawah
                blok ringkasan/sinyal utama (Ringkasan Hari Ini) dan
                DI ATAS deretan laci lipat di bawah ini. Kartu ini
                TIDAK masuk laci mana pun dan judul laci tidak
                menyebutnya. Blok absen (snapshot v9) -> kartu
                menampilkan keadaan kosong yang jujur. */}
            <KartuPetaPanasDetak block={data.petaPanasDetakJam} />

            {/* D189-G (perbaikan audit penempatan): laci Brief Malam
                pindah ke sini dari AtAGlance — kartu Peta Panas kini
                mendahului SETIAP laci kartu di halaman; laci ini
                menjadi laci pertama deretan lapisan 2. Isi kartu &
                judul laci ("Brief malam" dari blok) tidak berubah. */}
            <LaciKartuTenang items={[
              data.briefMalam ? <BriefMalamCard key="brief" block={data.briefMalam} /> : null,
            ]} nama={[
              data.briefMalam ? (data.briefMalam.judul ?? "Brief malam") : null,
            ]} />

            {/* Blueprint v2.0 lapisan 2: Beban Latihan (TRIMP) +
                Pelatih Tidur di Dashboard, sesudah Ringkasan Hari Ini. */}
            <LaciKartuTenang items={[
              data.bebanLatihan ? <BebanLatihanCard key="beban" block={data.bebanLatihan} /> : null,
              data.pelatihTidur ? <PelatihTidurCard key="pelatih" block={data.pelatihTidur} /> : null,
            ]} nama={[
              data.bebanLatihan ? "Beban Latihan" : null,
              data.pelatihTidur ? "Pelatih Tidur" : null,
            ]} />

            {/* Tahap 2 W08 (D138-G): kartu Pola Wawasan (keluarga W)
                di lapisan 2 yang sama — blok polaWawasan absen
                (snapshot #62 & sebelumnya) → kartu tidak tampil sama
                sekali, tanpa data/angka palsu. */}
            <KotakSinyalAktif items={[
              data.polaWawasan ? <PolaWawasanCard key="pola" block={data.polaWawasan} /> : null,
            ]} />

            {/* WP-9 (D179-G) + D184-G Bagian 4(b): kartu plugin
                FP-01..FP-07 — sinyal aktif masuk Kotak Sinyal Aktif;
                yang tenang ke laci Kondisi Normal, yang masih
                kalibrasi/belum terbit ke laci Tahap Kalibrasi; judul
                kedua laci dinamis mengikuti nama kartu di dalamnya. */}
            <KotakSinyalAktif items={pluginBagi.aktif.map((m) => <KartuPlugin key={m.kode} model={m} />)} />
            <LaciKartuTenang items={pluginBagi.tenangAktif.map((m) => <KartuPlugin key={m.kode} model={m} />)} nama={pluginBagi.tenangAktif.map((m) => m.judul)} />
            <LaciKartuKalibrasi items={pluginBagi.kalibrasi.map((m) => <KartuPlugin key={m.kode} model={m} />)} nama={pluginBagi.kalibrasi.map((m) => m.judul)} />

            {/* SI-13 (D141-G): kartu Pita HRV di lapisan 2 yang sama,
                sesudah kartu pola — blok pitaHrv absen (snapshot
                sebelum blok pertama) → kartu tidak tampil sama
                sekali, tanpa data/angka palsu. */}
            <LaciKartuTenang items={[
              data.pitaHrv ? <PitaHrvCard key="pita" block={data.pitaHrv} /> : null,
              data.hrMalam ? <HrMalamCard key="hrmalam" block={data.hrMalam} /> : null,
              data.kerataanMinggu ? <KerataanMingguCard key="kerataan" block={data.kerataanMinggu} /> : null,
            ]} nama={[
              data.pitaHrv ? PITA_HRV_JUDUL : null,
              data.hrMalam ? HR_MALAM_JUDUL : null,
              data.kerataanMinggu ? KERATAAN_JUDUL : null,
            ]} />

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
                <Suspense
                  fallback={(
                    <ChartCard title="Langkah per Hari" unit="langkah" footer={trenStats.footerLangkah}>
                      <div className="flex h-full w-full items-center justify-center" role="status" aria-label="Memuat grafik langkah per hari">
                        <p className="text-xs text-[var(--dim)]">Memuat grafik…</p>
                      </div>
                    </ChartCard>
                  )}
                >
                  <LangkahTrenChart trenDays={trenDays} avgSteps={avgSteps} completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStrClient={todayStrClient} trenLabel={trenLabel} footer={trenStats.footerLangkah} />
                </Suspense>
              </div>
            </section>
            ) : null}

            {/* D184-G Bagian 4(a): Laporan PDF di permukaan utama,
                paling bawah Dashboard — di luar & sesudah semua laci. */}
            <LaporanPdfCard key="laporan" />
            </>) : null}
  </>);
}
