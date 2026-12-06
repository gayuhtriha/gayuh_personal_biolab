// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 24 dari 27; perilaku identik, hanya struktur berkas.
import { type Ctx } from "@hatch/space-sdk";






import type { CompletenessSummary, FollowupState, SnapshotConfig } from "./libS01";
import type { ActIn, DayIn, DetailIn, GlanceIn, LayersIn, SnapshotInsights } from "./libS02";
import type { Baselines, KeyInfo, OlahragaInfo, SyncGate, SyncLogEntry } from "./libS03";

import type { FiturGelombang1, LifeEvents, PhysicalStrain } from "./libS04";

import type { AnalisisPascaOlahraga, HrMalam, KartuHarian, KerataanMinggu, KonteksChat, PenghubungKejadian, PetaPanasDetakJam, PitaHrv, PolaWawasan, WawasanAtAGlance } from "./libS05";

import type { BebanLatihan, BriefMalam, Kesiapan, KonteksHidup, PelatihTidur } from "./libS06";

import type { Healthspan, KecerdasanLari, RadarAnomali, RencanaAdaptif, StresResiliensi } from "./libS07";

import type { AmbientStrain, HealthRecords, SportsSummary } from "./libS10";

import type { AiGuardrails, MonthlyAggregate } from "./libS11";
import { normalizeGateStatus } from "./libS19";
import type { PipelineTestsIn, PrunedRows } from "./libS19";
import type { DiagnosticsPayload, PluginBlock } from "./libS20";
import { finishRunRecord, readDiagnostics, writeDiagnostics } from "./libS21";
import { upsertSnapshot } from "./libS23";

// ---------- Step 0.4b: persistensi snapshot bersama ----------
// Satu-satunya logika menyimpan snapshot ke semua tabel Space — dipakai
// saveSnapshotByRef (jalur referensi terverifikasi hash; action saveSnapshot
// lama dihapus permanen pada penutup Step 0.4b / D11):
// field tingkat atas syncGate/syncLog/keyInfo menimpa yang tertanam di
// payload tes, run ditandai selesai, flag failedAfterRetry dibersihkan, dan
// hasil gerbang tersimpan diperbarui.
export interface SnapshotSaveArgs {
  generatedForDate: string;
  rangeStart: string;
  rangeEnd: string;
  ownerFullName: string;
  measurementSystem?: string | null;
  garminTimeZone?: string | null;
  days: DayIn[];
  activities: ActIn[];
  atAGlance?: GlanceIn | null;
  activityDetails?: Record<string, DetailIn> | null;
  layers?: LayersIn | null;
  pipelineTests?: PipelineTestsIn | null;
  syncGate?: SyncGate | null;
  syncLog?: SyncLogEntry[];
  keyInfo?: KeyInfo | null;
  // Step 0.5: ringkasan kelengkapan tingkat snapshot. undefined = snapshot
  // tidak membawa field ini (snapshot lama) → ringkasan tersimpan tidak
  // diubah; null/nilai = timpa dengan yang baru.
  completenessSummary?: CompletenessSummary | null;
  // Step 0.5b: asOf tingkat atas snapshot.json (jam tunggal run, D19).
  // undefined = snapshot tidak membawa field ini → asOf tersimpan tidak
  // diubah; null/nilai = timpa.
  asOf?: string | null;
  // Step 0.6a: blok config terpusat & keputusan followup tingkat atas
  // snapshot.json. undefined = snapshot tidak membawa blok ini (snapshot
  // lama) → simpanan tidak diubah; null/nilai = timpa. Bila config ada,
  // cermin settings kesegaran ikut ditimpa dari config.kesegaran (config
  // adalah sumber kebenaran, settings menjadi cermin — butir C).
  config?: SnapshotConfig | null;
  followup?: FollowupState | null;
  // Step 0.6b: blok insights (dihitung pipeline) + versi skema kontrak
  // snapshot (D27). undefined/null = payload tidak membawa nilainya →
  // simpanan sebelumnya dipertahankan (pola singleton yang sama).
  insights?: SnapshotInsights | null;
  schemaVersion?: number | null;
  // Step 0.7: kamus endpoints syncLog + info tipe tak dikenal tingkat
  // snapshot. undefined = payload tidak membawa field ini (v1) →
  // simpanan tidak diubah; null/nilai = timpa.
  syncLogEndpoints?: string[] | null;
  olahragaInfo?: OlahragaInfo | null;
  // Step 0.8 (D32): blok baselines tingkat snapshot (payload v3).
  // undefined = payload tidak membawa blok ini (v1/v2) → simpanan tidak
  // diubah; null/nilai = timpa.
  baselines?: Baselines | null;
  // Step 0.9 (D36): blok lifeEvents tingkat snapshot (payload v4).
  // undefined = payload tidak membawa blok ini (v1–v3) → simpanan tidak
  // diubah; null/nilai = timpa.
  lifeEvents?: LifeEvents | null;
  // Step 0.9b: dua blok tingkat snapshot v5 (physicalStrainNeuralRecovery
  // + ambientStrain). undefined = payload tidak membawa blok ini
  // (v1–v4) → simpanan tidak diubah; null/nilai = timpa.
  physicalStrain?: PhysicalStrain | null;
  ambientStrain?: AmbientStrain | null;
  // Step v1.0: blok sportsSummary7d tingkat snapshot (payload v6).
  // undefined = payload tidak membawa blok ini (v1–v5) → simpanan tidak
  // diubah; null/nilai = timpa.
  sportsSummary?: SportsSummary | null;
  // Step 0.10: tiga blok tingkat snapshot v7 (healthRecords,
  // monthlyAggregates, aiGuardrails). undefined = payload tidak membawa
  // blok ini (v1–v6) → simpanan tidak diubah; null/nilai = timpa.
  healthRecords?: HealthRecords | null;
  monthlyAggregates?: MonthlyAggregate[] | null;
  aiGuardrails?: AiGuardrails | null;
  // Patch v0.10.2: indeks harian padat tingkat snapshot (string tabel).
  // undefined = payload tidak membawa field ini → simpanan tidak
  // diubah; null/string = timpa.
  dailyHistoryCompact?: string | null;
  // Gelombang 1 (F01–F05): blok fiturGelombang1 tingkat snapshot.
  // undefined = payload tidak membawa blok ini → simpanan tidak diubah;
  // null/nilai = timpa.
  fiturGelombang1?: FiturGelombang1 | null;
  // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance tingkat snapshot.
  // undefined = payload tidak membawa blok ini → simpanan tidak diubah;
  // null/nilai = timpa.
  wawasanAtAGlance?: WawasanAtAGlance | null;
  // Gelombang 5: blok konteksChat + penghubungKejadian tingkat
  // snapshot. undefined = payload tidak membawa blok ini → simpanan
  // tidak diubah; null/nilai = timpa.
  konteksChat?: KonteksChat | null;
  penghubungKejadian?: PenghubungKejadian | null;
  // Tahap 2 W08 (D138-G): blok polaWawasan tingkat snapshot.
  // undefined = payload tidak membawa blok ini → simpanan tidak
  // diubah; null/nilai = timpa.
  polaWawasan?: PolaWawasan | null;
  // SI-13 (D141-G): blok pitaHrv tingkat snapshot. undefined =
  // payload tidak membawa blok ini → simpanan tidak diubah;
  // null/nilai = timpa.
  pitaHrv?: PitaHrv | null;
  // Bundel D142-G: blok hrMalam (SI-26) + kerataanMinggu (SI-27)
  // tingkat snapshot. undefined = payload tidak membawa blok ini →
  // simpanan tidak diubah; null/nilai = timpa.
  hrMalam?: HrMalam | null;
  kerataanMinggu?: KerataanMinggu | null;
  // D189-G Bagian 3b: blok petaPanasDetakJam tingkat snapshot (v10).
  // undefined = payload tidak membawa blok ini (v9 & sebelumnya) ->
  // simpanan tidak diubah; null/nilai = timpa.
  petaPanasDetakJam?: PetaPanasDetakJam | null;
  // Gelombang agen ke-10 (D92-G): blok analisisPascaOlahraga tingkat
  // snapshot. undefined = payload tidak membawa blok ini → simpanan
  // tidak diubah; null/nilai = timpa.
  analisisPascaOlahraga?: AnalisisPascaOlahraga | null;
  // Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
  // tingkat snapshot. undefined = payload tidak membawa blok ini →
  // simpanan tidak diubah; null/nilai = timpa.
  kartuHarian?: KartuHarian | null;
  // Program Blueprint v2.0 (2026-12-02): sepuluh blok blueprint
  // tingkat snapshot. undefined = payload tidak membawa blok ini →
  // simpanan tidak diubah; null/nilai = timpa.
  kesiapan?: Kesiapan | null;
  bebanLatihan?: BebanLatihan | null;
  pelatihTidur?: PelatihTidur | null;
  briefMalam?: BriefMalam | null;
  konteksHidup?: KonteksHidup | null;
  kecerdasanLari?: KecerdasanLari | null;
  stresResiliensi?: StresResiliensi | null;
  radarAnomali?: RadarAnomali | null;
  healthspan?: Healthspan | null;
  rencanaAdaptif?: RencanaAdaptif | null;
  // WP-9 (D179-G): tujuh blok plugin FP-01..FP-07 tingkat
  // snapshot. undefined = payload tidak membawa blok ini →
  // simpanan tidak diubah; null/nilai = timpa.
  keteraturanSirkadian?: PluginBlock | null;
  kecerdasanIntermiten?: PluginBlock | null;
  efisiensiTermalAqi?: PluginBlock | null;
  simulatorKeputusan?: PluginBlock | null;
  eksperimenMandiri?: PluginBlock | null;
  detektorOverreaching?: PluginBlock | null;
  trajektoriKlinisMcu?: PluginBlock | null;
  runId?: string;
}

export async function persistSnapshotPayload(ctx: Ctx, args: SnapshotSaveArgs): Promise<{ days: number; activities: number; prunedRows: PrunedRows }> {
  let pipelineTests = args.pipelineTests ?? null;
  if (pipelineTests && (args.syncGate || args.syncLog || args.keyInfo)) {
    pipelineTests = {
      ...pipelineTests,
      ...(args.syncGate ? { syncGate: args.syncGate } : {}),
      ...(args.syncLog ? { syncLog: args.syncLog } : {}),
      ...(args.keyInfo ? { keyInfo: args.keyInfo } : {}),
    };
  }
  // Perbaikan R08: upsertSnapshot kini juga memangkas baris basi dan
  // memverifikasi himpunan kunci (lihat komentar di fungsinya). Bila
  // verifikasi jendela gagal ia melempar WindowVerificationError SEBELUM
  // langkah apa pun di bawah ini berjalan — run tidak ditandai selesai,
  // flag & gerbang tersimpan tidak berubah, data lama utuh.
  const persisted = await upsertSnapshot(ctx, {
    generatedForDate: args.generatedForDate, rangeStart: args.rangeStart, rangeEnd: args.rangeEnd,
    ownerFullName: args.ownerFullName, measurementSystem: args.measurementSystem ?? null, garminTimeZone: args.garminTimeZone ?? null,
    schemaVersion: args.schemaVersion ?? null,
  }, args.days, args.activities, args.atAGlance ?? null, args.activityDetails ?? null, args.layers ?? null, pipelineTests, args.insights ?? null);
  if (args.runId) {
    await finishRunRecord(ctx, args.runId, "selesai", `Snapshot ${args.generatedForDate} tersimpan (${args.days.length} hari, ${args.activities.length} aktivitas).`);
  }
  // Step 0.4: snapshot tersimpan = sinkron berhasil → flag
  // failedAfterRetry bersih, dan hasil gerbang tersimpan menjadi gerbang
  // yang BARU terbit ini (kartu blokir G01 lama tertutup).
  const patch: Partial<DiagnosticsPayload> = {};
  const diagNow = await readDiagnostics(ctx);
  if (diagNow.failedAfterRetry) patch.failedAfterRetry = null;
  // Step 0.5: simpan ringkasan kelengkapan snapshot ini. Sumber utama field
  // tingkat atas snapshot; payload tes pipeline membawa salinan yang sama
  // dan dipakai sebagai cadangan bila field tingkat atas tidak ada.
  const summaryIn = args.completenessSummary !== undefined
    ? args.completenessSummary
    : (pipelineTests?.completenessSummary ?? undefined);
  if (summaryIn !== undefined) patch.completenessSummary = summaryIn;
  // Step 0.5b: asOf snapshot ini menjadi asOf tersimpan (konteks AI +
  // Diagnostik membaca dari sini).
  if (args.asOf !== undefined) patch.snapshotAsOf = args.asOf;
  // Step 0.6a: blok config & followup snapshot ini menjadi simpanan
  // (dashboard, Pengaturan, konteks AI, dan keputusan susulan membaca dari
  // sini). Setiap penyimpanan snapshot juga menimpa CERMIN settings
  // kesegaran dari config.kesegaran.
  if (args.config !== undefined) patch.snapshotConfig = args.config;
  if (args.followup !== undefined) patch.snapshotFollowup = args.followup;
  // Step 0.7: kamus endpoints + info olahraga snapshot ini menjadi
  // simpanan (decoding Diagnostik & baris INFO membaca dari sini).
  if (args.syncLogEndpoints !== undefined) patch.syncLogEndpoints = args.syncLogEndpoints;
  if (args.olahragaInfo !== undefined) patch.olahragaInfo = args.olahragaInfo;
  // Step 0.8 (D32): blok baselines snapshot ini menjadi simpanan
  // (kartu "Normal untukmu", Rincian Harian, dan konteks AI membaca
  // dari sini).
  if (args.baselines !== undefined) patch.baselines = args.baselines;
  // Step 0.9 (D36): blok lifeEvents snapshot ini menjadi simpanan (tab
  // Jurnal, penanda Rincian Harian/Tren, dan konteks AI membaca dari
  // sini).
  if (args.lifeEvents !== undefined) patch.lifeEvents = args.lifeEvents;
  // Step 0.9b: dua blok v5 snapshot ini menjadi simpanan (kartu Physical
  // Strain & Ambient Strain di At a Glance + konteks AI membaca dari
  // sini).
  if (args.physicalStrain !== undefined) patch.physicalStrain = args.physicalStrain;
  if (args.ambientStrain !== undefined) patch.ambientStrain = args.ambientStrain;
  // Step v1.0: blok sportsSummary7d snapshot ini menjadi simpanan (kartu
  // Aktivitas Olahraga di At a Glance membaca dari sini).
  if (args.sportsSummary !== undefined) patch.sportsSummary = args.sportsSummary;
  // Step 0.10: tiga blok v7 snapshot ini menjadi simpanan (panel Catatan
  // Medis, konteks AI 2-lapis, dan pagar statistik membaca dari sini).
  if (args.healthRecords !== undefined) patch.healthRecords = args.healthRecords;
  if (args.monthlyAggregates !== undefined) patch.monthlyAggregates = args.monthlyAggregates;
  if (args.aiGuardrails !== undefined) patch.aiGuardrails = args.aiGuardrails;
  // Patch v0.10.2: indeks harian padat snapshot ini menjadi simpanan
  // (konteks chat v2 + detektor kausalitas membaca dari sini).
  if (args.dailyHistoryCompact !== undefined) patch.dailyHistoryCompact = args.dailyHistoryCompact;
  // Gelombang 1 (F01–F05): blok fiturGelombang1 snapshot ini menjadi
  // simpanan (kartu Deviasi/Keteraturan & Hutang/Mingguan + label F04
  // membaca dari sini).
  if (args.fiturGelombang1 !== undefined) patch.fiturGelombang1 = args.fiturGelombang1;
  // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance snapshot ini
  // menjadi simpanan (strip "Wawasan Hari Ini" di dashboard membaca
  // dari sini).
  if (args.wawasanAtAGlance !== undefined) patch.wawasanAtAGlance = args.wawasanAtAGlance;
  // Gelombang 5: blok konteksChat + penghubungKejadian snapshot ini
  // menjadi simpanan (baris keadaan Diagnostik membaca dari sini).
  if (args.konteksChat !== undefined) patch.konteksChat = args.konteksChat;
  if (args.penghubungKejadian !== undefined) patch.penghubungKejadian = args.penghubungKejadian;
  // Tahap 2 W08 (D138-G): blok polaWawasan snapshot ini menjadi
  // simpanan (kartu pola terbukti di Dashboard membaca dari sini).
  if (args.polaWawasan !== undefined) patch.polaWawasan = args.polaWawasan;
  // SI-13 (D141-G): blok pitaHrv snapshot ini menjadi simpanan
  // (kartu Pita HRV di Dashboard membaca dari sini).
  if (args.pitaHrv !== undefined) patch.pitaHrv = args.pitaHrv;
  // Bundel D142-G: blok hrMalam + kerataanMinggu snapshot ini
  // menjadi simpanan (kartu Dashboard membaca dari sini).
  if (args.hrMalam !== undefined) patch.hrMalam = args.hrMalam;
  if (args.kerataanMinggu !== undefined) patch.kerataanMinggu = args.kerataanMinggu;
  // D189-G Bagian 3b: blok petaPanasDetakJam snapshot ini menjadi
  // simpanan (kartu Peta Panas Ritme Hari di Dashboard membaca dari sini).
  if (args.petaPanasDetakJam !== undefined) patch.petaPanasDetakJam = args.petaPanasDetakJam;
  // Gelombang agen ke-10 (D92-G): blok analisisPascaOlahraga snapshot
  // ini menjadi simpanan (halaman detail aktivitas + baris keadaan
  // Diagnostik membaca dari sini).
  if (args.analisisPascaOlahraga !== undefined) patch.analisisPascaOlahraga = args.analisisPascaOlahraga;
  // Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
  // snapshot ini menjadi simpanan (kartu "Hari ini sebaiknya
  // bagaimana" di Dashboard membaca dari sini).
  if (args.kartuHarian !== undefined) patch.kartuHarian = args.kartuHarian;
  // Program Blueprint v2.0 (2026-12-02): sepuluh blok blueprint
  // snapshot ini menjadi simpanan (kartu-kartu blueprint di Dashboard,
  // Tren, dan detail aktivitas membaca dari sini).
  if (args.kesiapan !== undefined) patch.kesiapan = args.kesiapan;
  if (args.bebanLatihan !== undefined) patch.bebanLatihan = args.bebanLatihan;
  if (args.pelatihTidur !== undefined) patch.pelatihTidur = args.pelatihTidur;
  if (args.briefMalam !== undefined) patch.briefMalam = args.briefMalam;
  if (args.konteksHidup !== undefined) patch.konteksHidup = args.konteksHidup;
  if (args.kecerdasanLari !== undefined) patch.kecerdasanLari = args.kecerdasanLari;
  if (args.stresResiliensi !== undefined) patch.stresResiliensi = args.stresResiliensi;
  if (args.radarAnomali !== undefined) patch.radarAnomali = args.radarAnomali;
  if (args.healthspan !== undefined) patch.healthspan = args.healthspan;
  if (args.rencanaAdaptif !== undefined) patch.rencanaAdaptif = args.rencanaAdaptif;
  // WP-9 (D179-G): tujuh blok plugin snapshot ini menjadi
  // simpanan (kartu plugin di Dashboard & baris Widget membaca
  // dari sini lewat getDashboard).
  if (args.keteraturanSirkadian !== undefined) patch.keteraturanSirkadian = args.keteraturanSirkadian;
  if (args.kecerdasanIntermiten !== undefined) patch.kecerdasanIntermiten = args.kecerdasanIntermiten;
  if (args.efisiensiTermalAqi !== undefined) patch.efisiensiTermalAqi = args.efisiensiTermalAqi;
  if (args.simulatorKeputusan !== undefined) patch.simulatorKeputusan = args.simulatorKeputusan;
  if (args.eksperimenMandiri !== undefined) patch.eksperimenMandiri = args.eksperimenMandiri;
  if (args.detektorOverreaching !== undefined) patch.detektorOverreaching = args.detektorOverreaching;
  if (args.trajektoriKlinisMcu !== undefined) patch.trajektoriKlinisMcu = args.trajektoriKlinisMcu;
  if (args.config) {
    patch.settings = {
      greenHours: args.config.kesegaran.hijauJam,
      yellowHours: args.config.kesegaran.kuningJam,
      durationWarnMinutes: args.config.kesegaran.durasiWarnMenit,
    };
  }
  if (args.syncGate) {
    // Snapshot hanya terbit bila gerbang lulus / lulus dengan peringatan —
    // jadi jalur terbit selalu membersihkan keadaan blokir persisten (D22:
    // blocked bertahan hanya sampai ada run yang lulus).
    patch.lastGate = {
      status: normalizeGateStatus(args.syncGate.status),
      blokirGagal: [],
      peringatan: args.syncGate.peringatan ?? [],
      missingRecords: null,
      syncId: args.syncGate.syncId ?? null,
      trigger: args.syncGate.trigger ?? null,
      at: new Date().toISOString(),
      acceptedDrop: false,
      blocked: null,
      // Jam selesai gerbang dari pipeline ikut disimpan (perbaikan
      // 2026-12-03) agar gerbang efektif untuk tampilan membawa jam
      // selesai yang sebenarnya, bukan stempel simpan.
      ranAt: args.syncGate.ranAt ?? null,
    };
  }
  if (Object.keys(patch).length) await writeDiagnostics(ctx, patch);
  return { days: args.days.length, activities: args.activities.length, prunedRows: persisted.prunedRows };
}



export function fmtH(sec: number | null | undefined): string {
  if (sec == null) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h > 0 ? `${h}j ${m}m (${(sec / 3600).toFixed(1)} jam)` : `${m} mnt`;
}

// (fmtKmServer dihapus pada Patch v0.10.1: hanya dipakai baris prosa
// konteks askAi lama; konteks ramping membawa jarakKm numerik.)
export function avg(nums: (number | null | undefined)[]): number | null {
  const vals = nums.filter((n): n is number => n != null);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function round1(n: number | null): string {
  return n == null ? "—" : (Math.round(n * 10) / 10).toLocaleString("id-ID");
}

// ---------- Layer 3: deteksi pemicu query historis spesifik ----------
// Prinsip 3 layer: data mentah harian di luar 14 hari TIDAK dimuat default.
// Pertanyaan bertanggal/bulan spesifik di luar Layer 1 memicu query ke
// database historis penuh (history.db via query_history.py) lewat agen.
export const MONTHS_ID: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
  juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, sep: 9, okt: 10, nov: 11, des: 12,
};

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}
export { snapshotFileShape } from "./leaf";
