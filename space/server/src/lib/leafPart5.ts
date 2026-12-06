// Lapisan bentuk zod & konstanta skema (WP-5) — potongan 5 dari 5;
// urutan monolit asal dipertahankan agar evaluasi modul bebas siklus.
import { z } from "@hatch/space-sdk";
import { activityDetailShape, activityInput, completenessSummaryLenient, dayInput, followupLenient, glanceShape, layersShape, numNO, snapshotConfigLenient, strNO } from "./leafPart1";
import { baselinesLenient, fiturGelombang1Lenient, keyInfoShape, konteksChatLenient, lifeEventsLenient, olahragaInfoLenient, penghubungKejadianLenient, physicalStrainLenient, snapshotInsightsLenient, syncGateShape, syncLogEntryShape, wawasanAtAGlanceLenient } from "./leafPart2";
import { analisisPascaOlahragaLenient, bebanLatihanLenient, briefMalamLenient, healthspanLenient, hrMalamLenient, kartuHarianLenient, kecerdasanLariLenient, kerataanMingguLenient, kesiapanLenient, konteksHidupLenient, pelatihTidurLenient, petaPanasDetakJamLenient, pitaHrvLenient, polaWawasanLenient, radarAnomaliLenient, rencanaAdaptifLenient, stresResiliensiLenient } from "./leafPart3";
import { aiGuardrailsLenient, ambientStrainLenient, healthRecordsLenient, monthlyAggregatesLenient, pipelineTestsRampingShape, pipelineTestsShape, sportsSummaryLenient } from "./leafPart4";

// WP-9 (D179-G): blok plugin FeaturePlugin (FP-01..FP-07)
// diteruskan sebagai objek mentah — bentuknya milik kontrak
// pipeline; Space tidak memvalidasi isi per-plugin, hanya
// memastikan nilainya objek (bukan array/skalar). Nilai bukan
// objek → null (dianggap snapshot tanpa blok plugin).
export const pluginBlockLenient = z.unknown().transform(
  (v): Record<string, unknown> | null =>
    v != null && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : null,
);

export const snapshotFileShape = z.object({
  generatedForDate: z.string(),
  rangeStart: z.string(),
  rangeEnd: z.string(),
  ownerFullName: z.string(),
  measurementSystem: z.string().nullable().optional(),
  garminTimeZone: z.string().nullable().optional(),
  days: z.array(dayInput),
  activities: z.array(activityInput),
  atAGlance: glanceShape.nullable().optional(),
  activityDetails: z.record(z.string(), activityDetailShape).nullable().optional(),
  layers: layersShape.nullable().optional(),
  // Bentuk penuh pra-D143-G ATAU bentuk ramping pasca-SI-29 (hanya
  // syncLog) — lihat pipelineTestsRampingShape; jalur persist
  // menormalkannya lewat pipelineTestsPenuhDariSnapshot.
  pipelineTests: z.union([pipelineTestsShape, pipelineTestsRampingShape]).nullable().optional(),
  syncGate: syncGateShape.nullable().optional(),
  syncLog: z.array(syncLogEntryShape).optional(),
  keyInfo: keyInfoShape.nullable().optional(),
  completenessSummary: completenessSummaryLenient.optional(),
  // Step 0.5b: jam tunggal run yang menerbitkan snapshot ini (D19).
  asOf: z.string().nullable().optional(),
  // Step 0.6a: blok config terpusat & keputusan followup susulan pagi
  // (lenient: snapshot lama tanpa blok ini → undefined/null, UI memakai
  // fallback yang sudah ada).
  config: snapshotConfigLenient.optional(),
  followup: followupLenient.optional(),
  // Step 0.6b (D27): versi skema kontrak + blok insights dari pipeline.
  // schemaVersion number diterima apa adanya; insights lenient (blok
  // rusak → null, dianggap snapshot lama tanpa blok ini).
  schemaVersion: z.number().nullable().optional(),
  insights: snapshotInsightsLenient.optional(),
  // Step 0.7 (payload v2): kamus endpoints syncLog + info tipe aktivitas
  // tak dikenal. Keduanya opsional — snapshot v1 tanpa keduanya tetap sah.
  syncLogEndpoints: z.array(z.string()).nullable().optional(),
  olahragaInfo: olahragaInfoLenient.optional(),
  // Step 0.8 (payload v3): blok baselines "Normal untukmu" (D32) +
  // insights.averagesN (D33, di dalam snapshotInsightsLenient).
  // schemaVersion di atas diterima apa adanya sebagai number — v1, v2,
  // dan v3 semuanya sah; blok baselines lenient (absen/rusak → null,
  // dianggap snapshot lama tanpa blok ini).
  baselines: baselinesLenient.optional(),
  // Step 0.9 (payload v4): blok lifeEvents (D36) + field semantik baru
  // di dalam baselines (sudah tercakup baselinesLenient di atas).
  // schemaVersion 4 diterima oleh field number yang sama — v1, v2, v3,
  // DAN v4 semuanya sah; blok lifeEvents lenient (absen/rusak → null,
  // dianggap snapshot lama tanpa blok ini).
  lifeEvents: lifeEventsLenient.optional(),
  // Step 0.9b (payload v5): blok physicalStrainNeuralRecovery +
  // ambientStrain. schemaVersion 5 diterima oleh field number yang sama
  // — v1 s.d. v5 semuanya sah; kedua blok lenient (absen/rusak → null,
  // dianggap snapshot lama tanpa blok ini → kartu disembunyikan).
  physicalStrainNeuralRecovery: physicalStrainLenient.optional(),
  ambientStrain: ambientStrainLenient.optional(),
  // Step v1.0 (payload v6): blok sportsSummary7d + bentuk BARU
  // ambientStrain (status eksplisit) + field skala baselines.
  // schemaVersion 6 diterima oleh field number yang sama — v1 s.d. v6
  // semuanya sah; blok baru lenient (absen/rusak → null → kartu terkait
  // disembunyikan, snapshot lama tetap tersimpan normal).
  sportsSummary7d: sportsSummaryLenient.optional(),
  // Step 0.10 (payload v7): blok healthRecords + monthlyAggregates
  // (tingkat atas) + aiGuardrails, dan sel ambientStrain kini membawa
  // deltaHR (sudah di ambientCellShape). schemaVersion 7 diterima oleh
  // field number yang sama — v1 s.d. v7 semuanya sah; ketiga blok
  // lenient (absen/rusak → null, snapshot lama tetap tersimpan normal).
  healthRecords: healthRecordsLenient.optional(),
  monthlyAggregates: monthlyAggregatesLenient.optional(),
  aiGuardrails: aiGuardrailsLenient.optional(),
  // Patch v0.10.2: indeks harian padat (string tabel pipe-delimited,
  // header persis TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|
  // EVENT). Opsional — snapshot v7 awal tanpa field ini tetap sah dan
  // tersimpan normal; konteks chat bekerja tanpa tabel.
  dailyHistoryCompact: z.string().nullable().optional(),
  // Gelombang 1 (F01–F05): blok fiturGelombang1 (aditif-opsional;
  // snapshot lama tanpa blok ini tetap sah).
  fiturGelombang1: fiturGelombang1Lenient.optional(),
  // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance (aditif-opsional;
  // snapshot lama tanpa blok ini tetap sah).
  wawasanAtAGlance: wawasanAtAGlanceLenient.optional(),
  // Gelombang 5: blok konteksChat + penghubungKejadian (aditif-opsional;
  // snapshot lama tanpa kedua blok ini tetap sah).
  konteksChat: konteksChatLenient.optional(),
  penghubungKejadian: penghubungKejadianLenient.optional(),
  // Tahap 2 W08 (D138-G): blok polaWawasan (aditif-opsional;
  // snapshot lama tanpa blok ini tetap sah).
  polaWawasan: polaWawasanLenient.optional(),
  // SI-13 (D141-G): blok pitaHrv (aditif-opsional; snapshot lama
  // tanpa blok ini tetap sah).
  pitaHrv: pitaHrvLenient.optional(),
  // Bundel D142-G: blok hrMalam (SI-26) + kerataanMinggu (SI-27)
  // (aditif-opsional; snapshot lama tanpa keduanya tetap sah) dan
  // info eksternalisasi seri aktivitas SI-30 (snapshot lama tanpa
  // info ini tetap sah; detail lama membawa seri tertanam).
  hrMalam: hrMalamLenient.optional(),
  kerataanMinggu: kerataanMingguLenient.optional(),
  seriAktivitasInfo: z.object({
    folder: strNO, jumlahBerkas: numNO, totalByteSeri: numNO, kontrak: strNO,
  }).nullable().optional(),
  // Gelombang agen ke-10 (D92-G): blok analisisPascaOlahraga
  // (aditif-opsional; snapshot lama tanpa blok ini tetap sah).
  analisisPascaOlahraga: analisisPascaOlahragaLenient.optional(),
  // Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
  // (aditif-opsional; snapshot lama tanpa blok ini tetap sah).
  kartuHarian: kartuHarianLenient.optional(),
  // Program Blueprint v2.0 (2026-12-02): sepuluh blok blueprint
  // (aditif-opsional; snapshot lama tanpa blok-blok ini tetap sah).
  kesiapan: kesiapanLenient.optional(),
  bebanLatihan: bebanLatihanLenient.optional(),
  pelatihTidur: pelatihTidurLenient.optional(),
  briefMalam: briefMalamLenient.optional(),
  konteksHidup: konteksHidupLenient.optional(),
  kecerdasanLari: kecerdasanLariLenient.optional(),
  stresResiliensi: stresResiliensiLenient.optional(),
  radarAnomali: radarAnomaliLenient.optional(),
  healthspan: healthspanLenient.optional(),
  rencanaAdaptif: rencanaAdaptifLenient.optional(),
  // WP-9 (D179-G): tujuh blok plugin FP-01..FP-07 (aditif-
  // opsional; snapshot lama — termasuk #71 — tanpa blok-blok
  // ini tetap sah; blok absen dirender klien sebagai keadaan
  // "belum tersedia" yang jujur).
  keteraturanSirkadian: pluginBlockLenient.optional(),
  kecerdasanIntermiten: pluginBlockLenient.optional(),
  efisiensiTermalAqi: pluginBlockLenient.optional(),
  simulatorKeputusan: pluginBlockLenient.optional(),
  eksperimenMandiri: pluginBlockLenient.optional(),
  detektorOverreaching: pluginBlockLenient.optional(),
  trajektoriKlinisMcu: pluginBlockLenient.optional(),
  // D184-G Bagian 1: blok identitas perangkat (aditif-opsional;
  // snapshot lama tanpa blok ini tetap sah; nama/firmware null
  // jujur bila belum tersedia, status 'menunggu_sinkron_perangkat').
  perangkat: z.object({
    nama: strNO, device_id: strNO, firmware: strNO, status: strNO,
  }).nullable().optional(),
  // D189-G Bagian 3b (skema v10, 62 kunci): blok petaPanasDetakJam —
  // WAJIB hadir pada snapshot v10 (kewajiban itu ditegakkan kontrak
  // pipeline schema_contract + AG87 + probe hidup, seperti blok wajib
  // lain). Di bentuk muat ini polanya sama dengan blok lain: lenient
  // aditif-opsional — snapshot v9 & lebih lama TANPA blok ini tetap
  // sah dan tersimpan normal (blok terbaca undefined -> simpanan lama
  // tidak ditimpa; kartu peta panas menampilkan keadaan kosong yang
  // jujur), dan blok v10 yang rusak terbaca null, bukan menggagalkan
  // seluruh snapshot. schemaVersion tetap diterima sebagai number:
  // v10 diterima lewat field yang sama (10 sah; bukan pin di sini).
  petaPanasDetakJam: petaPanasDetakJamLenient.optional(),
});
