// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 20 dari 27; perilaku identik, hanya struktur berkas.







import type { CompletenessSummary, FollowupState, SettingsRequest, SnapshotConfig } from "./libS01";
import type { Baselines, OlahragaInfo } from "./libS03";
import type { FiturGelombang1, LifeEvents, PhysicalStrain } from "./libS04";
import type { AnalisisPascaOlahraga, HrMalam, KartuHarian, KerataanMinggu, KonteksChat, PenghubungKejadian, PetaPanasDetakJam, PitaHrv, PolaWawasan, WawasanAtAGlance } from "./libS05";
import type { AnswerTiming, BebanLatihan, BriefMalam, Kesiapan, KonteksHidup, PelatihTidur } from "./libS06";
import type { Healthspan, KecerdasanLari, RadarAnomali, RencanaAdaptif, StresResiliensi } from "./libS07";
import type { AmbientStrain, HealthRecords, SportsSummary } from "./libS10";

import type { AiGuardrails, HealthRecordRequest, MonthlyAggregate } from "./libS11";
import type { LifeEventRequest } from "./libS17";
import { DEFAULT_FRESHNESS_SETTINGS } from "./libS19";
import type { BlockedRunTests, ClientErrorEntry, FailedAfterRetry, FreshnessSettings, LiveProbe, PipelineTestsIn, RunRecord, SaveRecord, SpaceRun, StoredGate } from "./libS19";

// WP-9 (D179-G): bentuk blok plugin FeaturePlugin (FP-01..FP-07)
// sebagaimana diterbitkan pipeline ke snapshot. Klien TIDAK
// menghitung apa pun dari blok ini — hanya menampilkan field
// apa adanya (R-DEV-01). `data` tetap Record longgar karena
// bentuknya per-plugin; viewModels/pluginsView mengekstrak
// field yang ditampilkan secara defensif.
export interface PluginBlock {
  moduleId?: string | null;
  formulaVersion?: string | null;
  status?: string | null;
  attentionLevel?: string | null;
  ringkasan1Baris?: string | null;
  terkumpul?: number | null;
  syaratMinimum?: number | null;
  data?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface DiagnosticsPayload {
  pipelineTests: PipelineTestsIn | null;
  spaceRun: SpaceRun | null;
  clientErrors: ClientErrorEntry[];
  runs: RunRecord[];
  // Pengaturan user: tanggal kedaluwarsa key Garmin (YYYY-MM-DD). Bila diisi,
  // nilai ini yang ditampilkan & diuji K02 Space, dan agen menyelaraskannya
  // ke config.json pipeline. Key-nya sendiri TIDAK pernah disimpan di sini.
  keyExpiryOverride: string | null;
  // Step 0.4: ambang kesegaran & durasi (pengaturan), flag gagal-setelah-retry,
  // dan hasil gerbang terakhir (untuk kartu jalan keluar G01 di Diagnostik).
  settings: FreshnessSettings;
  failedAfterRetry: FailedAfterRetry | null;
  lastGate: StoredGate | null;
  // Step 0.4b: catatan percobaan simpan snapshot (maks 20 terakhir).
  saveRecords: SaveRecord[];
  // Step 0.5 v2.3: ringkasan kelengkapan dua dimensi dari snapshot
  // terakhir (dihitung pipeline); null selama snapshot belum membawa data
  // kelengkapan v2.3 (snapshot v1 gagal parse bentuk baru → null).
  completenessSummary: CompletenessSummary | null;
  // Hotfix insiden S01: hasil tes pipeline dari run sinkron terakhir yang
  // DIBLOKIR gerbang (dari sync_status.json via saveBlockedRunTests); null
  // selama belum ada run diblokir yang tercatat sejak fitur ini aktif.
  blockedRunTests: BlockedRunTests | null;
  // Step 0.5b (D19/D22): asOf snapshot terakhir yang tersimpan — jam tunggal
  // run yang menerbitkan snapshot itu (field "asOf" tingkat atas
  // snapshot.json, ditulis sync.py). Dipakai konteks AI (umur data) dan
  // baris asOf di "Salin hasil" Diagnostik. Null selama snapshot yang
  // tersimpan belum membawa asOf (snapshot sebelum Step 0.5b).
  snapshotAsOf: string | null;
  // Step 0.6a: blok config terpusat & keputusan followup dari snapshot
  // terakhir (diterbitkan pipeline; Space hanya menyimpan & menampilkan).
  // Null selama snapshot yang tersimpan belum membawa blok ini.
  snapshotConfig: SnapshotConfig | null;
  snapshotFollowup: FollowupState | null;
  // Step 0.7: kamus endpoints syncLog (payload v2) + info tipe aktivitas
  // tak dikenal dari snapshot terakhir. Null selama snapshot tersimpan
  // belum membawanya (v1) — decoding v1 tidak membutuhkan kamus.
  syncLogEndpoints: string[] | null;
  olahragaInfo: OlahragaInfo | null;
  // Step 0.8 (D32): blok baselines "Normal untukmu" dari snapshot
  // terakhir (payload v3). Null selama snapshot tersimpan belum
  // membawanya (v1/v2) — UI & konteks AI tidak menampilkan apa pun.
  baselines: Baselines | null;
  // Step 0.9 (D36): blok lifeEvents dari snapshot terakhir (payload v4)
  // + daftar permintaan Jurnal yang dicatat tab Jurnal (pola agen —
  // dieksekusi agen lewat CLI life_events.py pada sinkron berikutnya).
  // Null/kosong selama snapshot belum membawa blok ini (v1–v3).
  lifeEvents: LifeEvents | null;
  lifeEventRequests: LifeEventRequest[];
  // Step 0.9b: dua blok snapshot v5 — lintasan strain/pemulihan 7 hari
  // (physicalStrainNeuralRecovery) dan peta kurasan non-fisik
  // (ambientStrain), dihitung pipeline. Null selama snapshot tersimpan
  // belum membawanya (v1–v4) — kedua kartu At a Glance disembunyikan.
  physicalStrain: PhysicalStrain | null;
  ambientStrain: AmbientStrain | null;
  // Step v1.0: blok sportsSummary7d snapshot v6 — ringkasan olahraga 7
  // hari dari pipeline. Null selama snapshot tersimpan belum membawanya
  // (v1–v5) — kartu Aktivitas Olahraga disembunyikan.
  sportsSummary: SportsSummary | null;
  // Step 0.10 (payload v7): tiga blok baru — healthRecords (rekam medis
  // MCU/lab terbit), monthlyAggregates (agregat bulanan ringan tingkat
  // atas untuk konteks AI Lapis 1), aiGuardrails (pagar statistik AI).
  // Null selama snapshot tersimpan belum membawanya (v1–v6) — panel
  // Catatan Medis menampilkan keadaan kosong yang jujur dan konteks AI
  // memakai larangan mengarang angka lab.
  healthRecords: HealthRecords | null;
  monthlyAggregates: MonthlyAggregate[] | null;
  aiGuardrails: AiGuardrails | null;
  // Patch v0.10.2: indeks harian padat tingkat atas snapshot
  // (dailyHistoryCompact — string tabel pipe-delimited hingga 365 hari,
  // diterbitkan pipeline). Null selama snapshot tersimpan belum
  // membawanya (keadaan produksi saat ini) — konteks chat & detektor
  // kausalitas bekerja anggun tanpa tabel.
  dailyHistoryCompact: string | null;
  // Gelombang 1 (F01–F05): blok fiturGelombang1 dari snapshot terakhir
  // (dihitung pipeline wave1_features.py). Null selama snapshot tersimpan
  // belum membawanya — kartu F01–F05 disembunyikan anggun.
  fiturGelombang1: FiturGelombang1 | null;
  // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance dari snapshot
  // terakhir (dihitung pipeline insight_engine.py). Null selama snapshot
  // tersimpan belum membawanya — strip "Wawasan Hari Ini" tidak
  // dirender dan grid metrik tampil terbuka.
  wawasanAtAGlance: WawasanAtAGlance | null;
  // Gelombang 5 (D85-G..D88-G): meta konteks chat (konteksChat), blok
  // penghubungKejadian, berkas chat_context.json tersimpan UTUH
  // (chatContext — bahan konteks askAi), asOf berkas konteks
  // (chatContextAsOf — dibandingkan dengan snapshotAsOf di
  // Diagnostik), dan catatan waktu jawab v1 (answerTimings, maks 50
  // terakhir; HANYA metadata waktu/ukuran — tanpa isi percakapan).
  konteksChat: KonteksChat | null;
  penghubungKejadian: PenghubungKejadian | null;
  // Tahap 2 W08 (D138-G): blok polaWawasan dari snapshot terakhir —
  // kartu pola terbukti di Dashboard membaca dari sini. Null selama
  // snapshot tersimpan belum membawanya (snapshot #62 & sebelumnya)
  // → kartu tidak dirender sama sekali.
  polaWawasan: PolaWawasan | null;
  // SI-13 (D141-G): blok pitaHrv dari snapshot terakhir — kartu
  // Pita HRV di Dashboard membaca dari sini. Null selama snapshot
  // tersimpan belum membawanya → kartu tidak dirender sama sekali.
  pitaHrv: PitaHrv | null;
  // Bundel D142-G: blok hrMalam (SI-26) + kerataanMinggu (SI-27) dari
  // snapshot terakhir — kartu Dashboard membaca dari sini. Null
  // selama snapshot tersimpan belum membawanya → kartu tidak
  // dirender sama sekali.
  hrMalam: HrMalam | null;
  kerataanMinggu: KerataanMinggu | null;
  // D189-G Bagian 3b: blok petaPanasDetakJam dari snapshot terakhir
  // (skema v10) — kartu Peta Panas Ritme Hari di Dashboard membaca
  // dari sini. Null selama snapshot tersimpan belum membawanya
  // (v9 & sebelumnya) -> kartu menampilkan keadaan kosong jujur.
  petaPanasDetakJam: PetaPanasDetakJam | null;
  // SI-29: sumber hasil tes pipeline yang sedang tersimpan —
  // "pendamping" (tests_payload.json) atau "snapshot" (blok
  // pipelineTests snapshot; fallback jujur). Null sebelum ada
  // simpanan tes apa pun.
  pipelineTestsSumber: "pendamping" | "snapshot" | null;
  // Gelombang agen ke-10 (D89-G..D92-G): blok analisisPascaOlahraga
  // dari snapshot terakhir — halaman detail aktivitas membaca
  // perAktivitas dari sini; Diagnostik membaca ringkasan/penanda/
  // peristiwanya. Null selama snapshot tersimpan belum membawanya.
  analisisPascaOlahraga: AnalisisPascaOlahraga | null;
  // Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian dari
  // snapshot terakhir — kartu "Hari ini sebaiknya bagaimana" di
  // Dashboard membaca dari sini. Null selama snapshot tersimpan belum
  // membawanya → kartu tidak dirender.
  kartuHarian: KartuHarian | null;
  // Program Blueprint v2.0 (2026-12-02): SEPULUH blok blueprint dari
  // snapshot terakhir (kesiapan, bebanLatihan, pelatihTidur,
  // briefMalam, konteksHidup, kecerdasanLari, stresResiliensi,
  // radarAnomali, healthspan, rencanaAdaptif). Null selama snapshot
  // tersimpan belum membawanya → kartu terkait tidak dirender.
  kesiapan: Kesiapan | null;
  bebanLatihan: BebanLatihan | null;
  pelatihTidur: PelatihTidur | null;
  briefMalam: BriefMalam | null;
  konteksHidup: KonteksHidup | null;
  kecerdasanLari: KecerdasanLari | null;
  stresResiliensi: StresResiliensi | null;
  radarAnomali: RadarAnomali | null;
  healthspan: Healthspan | null;
  rencanaAdaptif: RencanaAdaptif | null;
  chatContext: Record<string, unknown> | null;
  // WP-9 (D179-G): TUJUH blok plugin FP-01..FP-07 dari snapshot
  // terakhir (kontrak FeaturePlugin pipeline: moduleId/status/
  // attentionLevel/ringkasan1Baris/data, atau bentuk kalibrasi
  // {status: "kalibrasi_data", terkumpul, syaratMinimum,
  // data: null}). Null selama snapshot tersimpan belum
  // membawanya (snapshot #71 & sebelumnya) → kartu plugin
  // dirender sebagai keadaan "belum tersedia" yang jujur oleh
  // viewModels/pluginsView di klien, BUKAN disembunyikan.
  keteraturanSirkadian: PluginBlock | null;
  kecerdasanIntermiten: PluginBlock | null;
  efisiensiTermalAqi: PluginBlock | null;
  simulatorKeputusan: PluginBlock | null;
  eksperimenMandiri: PluginBlock | null;
  detektorOverreaching: PluginBlock | null;
  trajektoriKlinisMcu: PluginBlock | null;
  // WP-2: kontrak bersama terakhir yang dibaca dari pipeline
  // (shared_contracts.json) — bukti versi aturan bersama.
  sharedContracts: Record<string, unknown> | null;
  chatContextAsOf: string | null;
  answerTimings: AnswerTiming[];
  // Step 0.10: daftar permintaan rekam medis dari panel Catatan Medis
  // (pola agen — dieksekusi agen lewat CLI health_records.py pada
  // sinkron berikutnya; WAJIB konfirmasi eksplisit, lihat
  // prepareHealthRecordRequest).
  healthRecordRequests: HealthRecordRequest[];
  // D186-G: hasil Cek Kesehatan Runtime Space (Hidup) terakhir —
  // ditulis action runLiveRuntimeProbe sesudah eksekusi segar (ranAt
  // nyata). Null selama probe belum pernah dipicu. Field ini TIDAK
  // menimpa spaceRun (arsip suite AG tetap apa adanya).
  liveProbe: LiveProbe | null;
  // Step 0.6a: permintaan pengaturan terakhir dari halaman Pengaturan /
  // formulir kesegaran Diagnostik (pola agen — dieksekusi agen lewat
  // config_store.py pada refresh berikutnya, D26).
  settingsRequest: SettingsRequest | null;
}

export const EMPTY_DIAGNOSTICS: DiagnosticsPayload = {
  pipelineTests: null,
  spaceRun: null,
  clientErrors: [],
  runs: [],
  keyExpiryOverride: null,
  settings: DEFAULT_FRESHNESS_SETTINGS,
  failedAfterRetry: null,
  lastGate: null,
  saveRecords: [],
  completenessSummary: null,
  blockedRunTests: null,
  snapshotAsOf: null,
  snapshotConfig: null,
  snapshotFollowup: null,
  settingsRequest: null,
  syncLogEndpoints: null,
  olahragaInfo: null,
  baselines: null,
  lifeEvents: null,
  lifeEventRequests: [],
  physicalStrain: null,
  ambientStrain: null,
  sportsSummary: null,
  healthRecords: null,
  monthlyAggregates: null,
  aiGuardrails: null,
  dailyHistoryCompact: null,
  fiturGelombang1: null,
  wawasanAtAGlance: null,
  konteksChat: null,
  penghubungKejadian: null,
  polaWawasan: null,
  pitaHrv: null,
  hrMalam: null,
  kerataanMinggu: null,
  petaPanasDetakJam: null,
  pipelineTestsSumber: null,
  analisisPascaOlahraga: null,
  kartuHarian: null,
  kesiapan: null,
  bebanLatihan: null,
  pelatihTidur: null,
  briefMalam: null,
  konteksHidup: null,
  kecerdasanLari: null,
  stresResiliensi: null,
  radarAnomali: null,
  healthspan: null,
  rencanaAdaptif: null,
  chatContext: null,
  keteraturanSirkadian: null,
  kecerdasanIntermiten: null,
  efisiensiTermalAqi: null,
  simulatorKeputusan: null,
  eksperimenMandiri: null,
  detektorOverreaching: null,
  trajektoriKlinisMcu: null,
  sharedContracts: null,
  liveProbe: null,
  chatContextAsOf: null,
  answerTimings: [],
  healthRecordRequests: [],
};

export const RUN_STALE_MS = 10 * 60 * 1000; // batas run tanpa kabar: 10 menit

// ---------- Step 0.4: sweep 10 menit + coba ulang otomatis (keputusan murni) ----------
// planSweep adalah FUNGSI KEPUTUSAN MURNI yang dipakai produksi (applySweep)
// DAN diuji tes F07 dengan run simulasi — satu logika, bukan salinan.
// Aturan: run "berjalan" yang mulai > 10 menit lalu ditandai gagal
// (sweepFailed). Bila run itu run sinkron (refresh/resync), BUKAN retry, dan
// belum punya retry, tepat SATU run retry dibuat (retryOf → run asal; run
// asal dicatat retriedBy). Bila yang basi adalah retry itu sendiri, id-nya
// dikembalikan di failedRetryIds agar pemanggil menyetel flag failedAfterRetry.
//
// ---------- Perbaikan pengawas 2026-12-03 (keputusan user: "Perbaiki
// pengawasnya, coba ulang tetap ada") ----------
// Insiden 3 Des 2026: user menekan Perbarui 07.22.29; agen baru menjemput
// tugasnya ±7m44s kemudian dan sync.py berjalan 07.30–07.37 sampai SUKSES
// (hasil #60 terbit), tetapi batas 10 menit sweep dihitung dari pembuatan
// record run — total 15m23s — sehingga pengawas menandai run itu gagal
// pukul 07.38.03, ±5 menit SEBELUM hasilnya sempat dimuat, dan fencing D24
// lalu menolak simpan hasil sahnya. Akarnya: pengawas menilai dari umur
// record, bukan dari keadaan pipeline. Perbaikannya: applySweep membaca
// sync_status.json LANGSUNG dan meneruskannya sebagai `bukti` —
//   (1) pipeline TERBUKTI sedang berjalan untuk run ini (status "berjalan"
//       yang mulai sesudah run dibuat) → run TIDAK digagalkan walau record
//       run sudah > 10 menit; bukti berjalan basi > 30 menit sejak pipeline
//       mulai tidak lagi melindungi (pipeline dianggap mati tanpa menulis
//       status akhir);
//   (2) pipeline SELESAI SUKSES tetapi run tidak pernah menutup/memuatnya
//       → run ditandai gagal secara jujur pada jam selesai pipeline, dan
//       tepat satu coba-ulang dibuat sebagai run MUAT-HASIL (loadSyncId):
//       agennya memuat snapshot yang sudah terbit lewat saveSnapshotByRef
//       TANPA menjalankan sync.py dari nol;
//   (3) pipeline SELESAI dengan gerbang BLOKIR tetapi run tidak menutup →
//       ditandai gagal + gateBlocked, TANPA coba ulang (keadaan blokir
//       menunggu keputusan, sejalan D22).
//   (4) Perluasan penyelamat run TERTUTUP (keputusan user 2026-12-03
//       13.44 WIB, rekomendasi Diagnostics Supervisor MSG-GBG-20261203-044,
//       satu ronde dengan tombol muat hasil AG82): run yang SUDAH DITUTUP
//       "selesai" tetapi terbitan pipelinenya lebih baru daripada snapshot
//       tersimpan — keadaan persis insiden #63: run asal ditutup "selesai"
//       13.18.08 SEBELUM snapshot #63 disimpan, percobaan simpan sesudahnya
//       ditolak fencing D24, dan aturan (1)–(3) tidak menjangkaunya karena
//       tidak ada run "berjalan" — diperlakukan sama: lahir tepat SATU
//       coba-ulang MUAT-HASIL ber-loadSyncId (memuat snapshot terbit lewat
//       saveSnapshotByRef dengan runId-nya sendiri). Run asal TIDAK diubah
//       statusnya (ia memang selesai) — hanya ditautkan retriedBy. Syarat
//       ketat: bukti sukses teratribusi ke run itu (pipeline mulai di
//       jendela hidup run itu), gate BUKAN blokir, nomor bukti > nomor
//       tersimpan (parameter storedSyncId), belum ada run ber-loadSyncId
//       untuk nomor itu (tidak ada coba-ulang kedua), dan tidak ada run
//       sinkron yang sedang berjalan (single-flight). Run yang ditutup
//       GAGAL / terblokir gerbang TIDAK ikut — hanya "selesai" + terbitan
//       sukses yang lebih baru dari simpanan.
// Bukti hanya melindungi run sinkron berjalan TERBARU (satu berkas status
// membuktikan satu sinkron). Tanpa bukti yang teratribusi, aturan lama
// berlaku PERSIS. Fencing D24 TIDAK dilonggarkan oleh perbaikan ini.
export interface SweepBuktiPipeline {
  status: string | null;
  gate: string | null;
  syncId: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  // Pemicu sinkron pada berkas status (opsional: hanya diisi applySweep
  // dari berkas nyata; fixture tes planSweep boleh mengosongkannya) —
  // diteruskan ke run muat-hasil otomatis agar atribusinya mengikuti
  // sinkron yang hasilnya dimuat.
  trigger?: string | null;
}

export const PIPELINE_BERJALAN_MAKS_MS = 30 * 60 * 1000; // bukti "pipeline berjalan" berlaku maks 30 menit sejak pipeline mulai

export interface SweepPlan {
  runs: RunRecord[];
  retries: RunRecord[];
  failedRetryIds: string[];
  changed: boolean;
}

export function planSweep(runs: RunRecord[], nowMs: number, newId: () => string, bukti?: SweepBuktiPipeline | null, storedSyncId?: number | null): SweepPlan {
  const out: RunRecord[] = [];
  const retries: RunRecord[] = [];
  const failedRetryIds: string[] = [];
  let changed = false;
  const hasRetry = (id: string) =>
    runs.some((r) => r.retryOf === id) || retries.some((r) => r.retryOf === id);
  // Bukti pipeline hanya untuk run sinkron berjalan terbaru (daftar run
  // tersimpan terbaru-di-depan, dan retry baru ditaruh di depan).
  const idRunSinkronTerbaru = runs.find(
    (r) => (r.kind === "refresh" || r.kind === "resync") && r.status === "berjalan",
  )?.id ?? null;
  const buktiMulai = bukti ? Date.parse(bukti.startedAt ?? "") : NaN;
  const buktiSelesai = bukti ? Date.parse(bukti.finishedAt ?? "") : NaN;
  for (const r of runs) {
    if (r.status !== "berjalan") {
      out.push(r);
      continue;
    }
    const started = Date.parse(r.startedAt);
    if (!Number.isFinite(started) || nowMs - started <= RUN_STALE_MS) {
      out.push(r);
      continue;
    }
    const isSyncRun = r.kind === "refresh" || r.kind === "resync";
    // Teratribusi: sinkron pada berkas status mulai sesudah run ini dibuat
    // (toleransi 5 detik beda jam tulis) dan run ini yang terbaru.
    const teratribusi = isSyncRun && bukti != null && r.id === idRunSinkronTerbaru
      && Number.isFinite(buktiMulai) && buktiMulai >= started - 5000;
    const buktiRun: SweepBuktiPipeline | null = teratribusi && bukti ? bukti : null;
    if (buktiRun && buktiRun.status === "berjalan" && nowMs - buktiMulai <= PIPELINE_BERJALAN_MAKS_MS) {
      // (1) Pipeline terbukti sedang bekerja untuk run ini — run tidak
      // senyap; jangan digagalkan hanya karena record-nya sudah tua.
      out.push(r);
      continue;
    }
    changed = true;
    if (buktiRun && buktiRun.status === "sukses" && Number.isFinite(buktiSelesai) && buktiRun.syncId != null) {
      // (2) Hasil sudah terbit tetapi belum termuat → gagal jujur + satu
      // coba-ulang MUAT-HASIL (loadSyncId), bukan sinkron ulang dari nol.
      const syncIdBukti = buktiRun.syncId;
      const failed: RunRecord = {
        ...r,
        status: "gagal",
        finishedAt: new Date(buktiSelesai).toISOString(),
        sweepFailed: true,
        message: `Pipeline sebenarnya menyelesaikan sinkron #${syncIdBukti} dengan sukses, tetapi run ini tidak pernah menutupnya sehingga hasilnya belum termuat di aplikasi — run ditandai gagal oleh pengawas.`,
      };
      if (r.retryOf) {
        failedRetryIds.push(r.id);
      } else if (r.gateBlocked === true) {
        // Aturan lama: run gerbang-blokir tidak di-retry otomatis (D22).
      } else if (!r.retriedBy && !hasRetry(r.id)) {
        const retry: RunRecord = {
          id: newId(),
          kind: r.kind,
          label: `${r.label} (coba ulang otomatis — muat hasil)`,
          status: "berjalan",
          startedAt: new Date(nowMs).toISOString(),
          finishedAt: null,
          message: `Coba ulang otomatis satu kali: memuat hasil sinkron #${syncIdBukti} yang sudah terbit (run asal ${r.id} ditandai gagal oleh pengawas sebelum hasilnya termuat) — sync.py tidak dijalankan ulang.`,
          trigger: r.trigger ?? "manual",
          retryOf: r.id,
          retriedBy: null,
          days: r.days ?? null,
          followupDate: r.followupDate ?? null,
          loadSyncId: syncIdBukti,
        };
        retries.push(retry);
        failed.retriedBy = retry.id;
        failed.message = `${failed.message} Hasilnya dimuat lewat satu run coba-ulang otomatis (lihat daftar run).`;
      }
      out.push(failed);
      continue;
    }
    if (buktiRun && buktiRun.status === "gagal" && Number.isFinite(buktiSelesai) && buktiRun.gate === "blokir") {
      // (3) Pipeline selesai terblokir tetapi run tidak menutup: tandai
      // gagal + gateBlocked, tanpa coba ulang (menunggu keputusan, D22).
      out.push({
        ...r,
        status: "gagal",
        finishedAt: new Date(buktiSelesai).toISOString(),
        sweepFailed: true,
        gateBlocked: true,
        message: "Pipeline menyelesaikan sinkron ini dengan gerbang BLOKIR, tetapi run tidak pernah menutupnya — ditandai gagal oleh pengawas. Sinkron yang terblokir tidak diulang otomatis; selesaikan penyebab blokirnya lalu Perbarui manual.",
      });
      continue;
    }
    const failed: RunRecord = {
      ...r,
      status: "gagal",
      finishedAt: new Date(started + RUN_STALE_MS).toISOString(),
      sweepFailed: true,
      message: "Run tidak berkabar selama lebih dari 10 menit dan ditandai gagal otomatis — tidak ada hasil baru yang tersimpan dari run ini.",
    };
    if (isSyncRun) {
      if (r.retryOf) {
        // Retry-nya sendiri yang gagal → badge kesegaran harus merah "gagal".
        failedRetryIds.push(r.id);
      } else if (r.gateBlocked === true) {
        // Step 0.5b (D22): run yang selesai dengan gerbang BLOKIR TIDAK
        // di-retry otomatis — blokir adalah keadaan yang menunggu keputusan
        // user/pipeline, bukan run hilang. Retry hanya untuk run senyap.
      } else if (!r.retriedBy && !hasRetry(r.id)) {
        const retry: RunRecord = {
          id: newId(),
          kind: r.kind,
          label: `${r.label} (coba ulang otomatis)`,
          status: "berjalan",
          startedAt: new Date(nowMs).toISOString(),
          finishedAt: null,
          message: `Coba ulang otomatis satu kali: run asal ${r.id} ditandai gagal oleh sweep 10 menit.`,
          trigger: r.trigger ?? "manual",
          retryOf: r.id,
          retriedBy: null,
          days: r.days ?? null,
          followupDate: r.followupDate ?? null,
        };
        retries.push(retry);
        failed.retriedBy = retry.id;
        failed.message = `${failed.message} Run ini diulang otomatis satu kali (lihat run coba-ulang di daftar).`;
      }
    } else {
      failed.message = `${failed.message} Coba jalankan lagi.`;
    }
    out.push(failed);
  }
  // (4) Penyelamat run TERTUTUP "selesai" (lihat kepala fungsi): terbitan
  // pipeline lebih baru dari snapshot tersimpan tetapi run asalnya sudah
  // ditutup sebelum memuatnya → tepat satu coba-ulang MUAT-HASIL.
  if (
    bukti != null && storedSyncId != null
    && bukti.status === "sukses" && bukti.gate !== "blokir"
    && bukti.syncId != null && bukti.syncId > storedSyncId
    && Number.isFinite(buktiMulai) && Number.isFinite(buktiSelesai)
    && !out.some((r) => r.status === "berjalan" && (r.kind === "refresh" || r.kind === "resync"))
    && !retries.some((r) => r.loadSyncId === bukti.syncId)
    && !runs.some((r) => r.loadSyncId === bukti.syncId)
  ) {
    const idxAsal = out.findIndex((r) =>
      (r.kind === "refresh" || r.kind === "resync") && r.status === "selesai" && r.loadSyncId == null);
    if (idxAsal >= 0) {
      const asal = out[idxAsal]!;
      const mulaiAsal = Date.parse(asal.startedAt);
      const selesaiAsal = Date.parse(asal.finishedAt ?? "");
      // Teratribusi: pipeline pada berkas status mulai di dalam jendela
      // hidup run tertutup ini (sesudah run dibuat, toleransi jam tulis
      // 5 detik; sampai 5 menit sesudah run ditutup — di luar itu bukti
      // adalah episode lain, bukan milik run ini).
      const teratribusiTertutup = Number.isFinite(mulaiAsal) && Number.isFinite(selesaiAsal)
        && buktiMulai >= mulaiAsal - 5000 && buktiMulai <= selesaiAsal + 5 * 60 * 1000;
      if (teratribusiTertutup && !asal.retriedBy && !hasRetry(asal.id)) {
        const syncIdBukti = bukti.syncId;
        const retry: RunRecord = {
          id: newId(),
          kind: asal.kind,
          label: `${asal.label} (coba ulang otomatis — muat hasil)`,
          status: "berjalan",
          startedAt: new Date(nowMs).toISOString(),
          finishedAt: null,
          message: `Coba ulang otomatis satu kali: run asal ${asal.id} sudah ditutup "selesai" sebelum hasil sinkron #${syncIdBukti} termuat (snapshot tersimpan masih sinkron #${storedSyncId}) — run ini hanya memuat hasil yang sudah terbit itu lewat saveSnapshotByRef, tanpa menjalankan sync.py ulang.`,
          trigger: asal.trigger ?? "manual",
          retryOf: asal.id,
          retriedBy: null,
          days: asal.days ?? null,
          followupDate: asal.followupDate ?? null,
          loadSyncId: syncIdBukti,
        };
        retries.push(retry);
        out[idxAsal] = { ...asal, retriedBy: retry.id };
        changed = true;
      }
    }
  }
  return { runs: [...retries, ...out].slice(0, 20), retries, failedRetryIds, changed };
}

// ---------- Muat hasil tertunda: keputusan murni (keputusan user
// 2026-12-03 13.30 WIB) ----------
// Insiden sinkron #63 (3 Des 2026): user menekan Perbarui 13.09.45,
// sync.py berjalan 13.09.52–13.18.10 sampai SUKSES (gerbang peringatan)
// dan snapshot #63 TERBIT (305.306 byte), tetapi run Space-nya ditutup
// "selesai" pukul 13.18.08 — SEBELUM hasil itu disimpan; percobaan
// saveSnapshotByRef sesudahnya (13.18.23) ditolak fencing D24 ("run
// tidak aktif") dan tercatat di saveRecords. Akibatnya hasil #63 tidak
// pernah termuat dan TIDAK ada mekanisme pemulihnya: sweep hanya
// menindak run yang masih berstatus "berjalan" (run ini sudah
// "selesai"), sedangkan panel laporan sinkron hanya MENAMPILKAN keadaan
// "belum termuat" tanpa jalan keluar selain sinkron ulang dari nol.
// Keputusan user: hasil sinkron yang sudah terbit harus termuat
// OTOMATIS, dan panel laporan sinkron di depan membawa tombol "Muat
// hasil" untuk memuatnya manual. Fungsi MURNI ini memutuskan kapan run
// MUAT-HASIL (loadSyncId — agennya hanya memanggil saveSnapshotByRef;
// sync.py TIDAK dijalankan ulang) dibuat:
//   - status pipeline harus "sukses" dan sudah selesai; gate "blokir"
//     atau status "gagal" → TIDAK PERNAH (snapshot tidak terbit pada
//     jalur blokir, jadi tidak ada hasil yang bisa dimuat);
//   - nomor sinkron live harus lebih baru dari nomor yang tersimpan;
//   - tidak ada run sinkron yang sedang berjalan (single-flight — run
//     yang berjalan akan memuat hasil lewat jalurnya sendiri);
//   - mode "otomatis" (dari applySweep di jalur baca): ada masa
//     tenggang sejak pipeline selesai (memberi kesempatan agen run asal
//     menyimpan dengan urutan yang benar) DAN tepat SATU percobaan
//     otomatis per nomor sinkron — run ber-loadSyncId untuk nomor itu,
//     apa pun status akhirnya, menutup percobaan otomatis berikutnya
//     agar tidak berputar; kegagalan sesudahnya dipulihkan tombol;
//   - mode "manual" (tombol di panel): tanpa tenggang dan boleh
//     mengulang sesudah percobaan sebelumnya gagal — keputusan
//     eksplisit user di panel itu sendiri.
// Run muat-hasil BUKAN pemicu sinkron: ia tidak menjalankan sync.py,
// tidak mengambil data Garmin, dan tidak mengubah data pipeline — ia
// hanya memuat berkas yang sudah terbit. Flag
// PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA (D131-G) mengatur pemicu SINKRON
// saat dibuka, bukan pemuatan hasil, jadi tidak menahan jalur ini —
// memuat hasil yang sudah terbit otomatis memang yang diminta user.
export const MUAT_HASIL_TENGGANG_MS = 2 * 60 * 1000; // tenggang muat otomatis: 2 menit sesudah pipeline selesai

export interface MuatHasilKeputusan { buat: boolean; syncId: number | null; alasan: string; }
