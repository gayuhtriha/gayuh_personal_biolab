// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 27 dari 27; perilaku identik, hanya struktur berkas.
import { z, type Ctx } from "@hatch/space-sdk";
import { asc } from "drizzle-orm";

import * as schema from "../schema";



import { followupShape, parseStoredCompleteness, settingsRequestShape, snapshotConfigShape } from "./libS01";
import { activityDetailShape, activityOut, dayOut, glanceShape, layersShape, snapshotInsightsShape } from "./libS02";
import type { LayersIn } from "./libS02";
import { baselinesShape, olahragaInfoShape, syncGateShape } from "./libS03";
import { fiturGelombang1Shape, lifeEventsShape, physicalStrainShape } from "./libS04";
import { analisisPascaOlahragaShape, hrMalamShape, kartuHarianShape, kerataanMingguShape, petaPanasDetakJamShape, pitaHrvShape, polaWawasanShape, wawasanAtAGlanceShape } from "./libS05";
import { bebanLatihanShape, briefMalamShape, kesiapanShape, konteksHidupShape, pelatihTidurShape } from "./libS06";
import { healthspanShape, kecerdasanLariShape, radarAnomaliShape, rencanaAdaptifShape, stresResiliensiShape } from "./libS07";
import { ambientStrainShape, healthRecordsShape, sportsSummaryShape } from "./libS10";
import { aiGuardrailsShape, healthRecordRequestShape, monthlyAggregatesShape } from "./libS11";
import { extractQueryEvidence } from "./libS13";
import type { AiChatContext } from "./libS13";
import { buildAiChatContext, buildAiSystemInstruction } from "./libS14";

import { lifeEventRequestShape } from "./libS17";
import { AI_LOGGER_PROTOCOL } from "./libS18";
import { storedGateShape } from "./libS19";
import { finishRunRecord, readDiagnostics, startRun, todayJakarta } from "./libS21";
import { buildAiConfigContext, buildAiFreshnessContext, buildAiSementaraContext } from "./libS23";
import { CEK_BULAN_SINGKAT, cekTanggalDariAsof, detectHistoryParams } from "./libS25";

// Rekonstruksi baris sumber dari jejakJson tersimpan (jejak memuat
// blok, tanggal, asOf, dan hitungan cek) — dipakai getChatHistory
// agar baris sumber jawaban lama tampil sama bentuknya dengan
// jawaban baru. Satu baris saja (memadukan penanda sumber Lapisan 3
// lewat field lapis3 jejak — tidak ganda).
export function jejakBarisDariJson(jejakJson: string | null | undefined): { baris: string | null; ringkasan: { diperiksa: number; cocok: number; dikoreksi: number; diblokir: number; takTertelusur: number } | null } {
  if (!jejakJson) return { baris: null, ringkasan: null };
  try {
    const j = JSON.parse(jejakJson) as {
      asOf?: string | null; blok?: string[]; lapis3?: { fungsi?: string } | null;
      cek?: { n?: number; cocok?: number; melenceng?: number; takTertelusur?: number };
    };
    const cek = j.cek ?? {};
    const diperiksa = cek.n ?? 0;
    const cocok = cek.cocok ?? 0;
    const melenceng = cek.melenceng ?? 0;
    const takTertelusur = cek.takTertelusur ?? 0;
    const tglAsof = cekTanggalDariAsof(j.asOf ?? null);
    let stempel = String(j.asOf ?? "");
    if (tglAsof) {
      stempel = `${tglAsof.getUTCDate()} ${CEK_BULAN_SINGKAT[tglAsof.getUTCMonth() + 1] ?? ""} ${tglAsof.getUTCFullYear()}`;
      const jam = typeof j.asOf === "string" && j.asOf.length >= 16 ? j.asOf.slice(11, 16).replace(":", ".") : "";
      if (jam) stempel += ` pukul ${jam} WIB`;
    }
    const potongan = [`${cocok} cocok`];
    if (melenceng) potongan.push(`${melenceng} dikoreksi/diblokir ke data`);
    if (takTertelusur) potongan.push(`${takTertelusur} tidak dapat dipastikan dari data`);
    const lapis3Teks = j.lapis3 ? `Lapis 3 dipakai (${j.lapis3.fungsi ?? ""})` : "tanpa Lapis 3";
    const baris = `Sumber: blok ${(j.blok ?? []).join(" + ") || "-"} (snapshot ${stempel}) · ${diperiksa} angka diperiksa: ${potongan.join(", ")} · ${lapis3Teks} · pagar: aiGuardrails versi snapshot.`;
    return {
      baris,
      ringkasan: { diperiksa, cocok, dikoreksi: melenceng, diblokir: 0, takTertelusur },
    };
  } catch {
    return { baris: null, ringkasan: null };
  }
}

export const dashboardResponse = z.object({
  hasData: z.boolean(),
  meta: z.object({
    generatedForDate: z.string(),
    rangeStart: z.string(),
    rangeEnd: z.string(),
    ownerFullName: z.string(),
    updatedAt: z.string(),
  }).nullable(),
  days: z.array(dayOut),
  activities: z.array(activityOut),
  // Step 0.6b: blok insights DARI PIPELINE (tersimpan sebagai singleton
  // dari snapshot.json) — rata-rata/ekstrem/footer/teks dihitung Python;
  // null selama snapshot tersimpan belum membawa blok ini. Space tidak
  // lagi menghitung angka insight apa pun.
  insights: snapshotInsightsShape.nullable(),
  // Step 0.6b (D27): versi skema kontrak snapshot yang tersimpan.
  schemaVersion: z.number().nullable(),
  atAGlance: glanceShape.nullable(),
  activityDetails: z.record(z.string(), activityDetailShape),
  layers: layersShape.nullable(),
  // Step 0.4: kesegaran terhitung di server dari syncGate/syncLog tersimpan +
  // pengaturan ambang — header di semua tab menggambar badge dari sini.
  freshness: z.object({
    lastSyncAt: z.string().nullable(),
    ageHours: z.number().nullable(),
    level: z.enum(["hijau", "kuning", "merah", "gagal"]),
    thresholds: z.object({ greenHours: z.number(), yellowHours: z.number() }),
    anyRunBerjalan: z.boolean(),
    failedAfterRetry: z.boolean(),
  }),
  // Step 0.4: aturan judul kartu hari ini (todayCardInfo) — klien menampilkan
  // title/note/partialLabel ini apa adanya.
  todayCard: z.object({
    lastDate: z.string().nullable(),
    isToday: z.boolean(),
    title: z.string(),
    note: z.string().nullable(),
    partialLabel: z.string().nullable(),
  }),
  // Step 0.5b (D22): keadaan gerbang terakhir tersimpan (status tiga nilai +
  // objek blokir persisten) untuk banner "Sinkron diblokir" di header, dan
  // asOf snapshot terakhir (D19).
  lastGate: storedGateShape.nullable(),
  // Paket status sinkron 2026-12-02: catatan gerbang tersimpan yang
  // sama dengan yang dibaca Diagnostik — SATU sumber status sinkron
  // untuk header & Diagnostik (syncGateStatusView).
  syncGate: syncGateShape.nullable(),
  snapshotAsOf: z.string().nullable(),
  // Step 0.6a: blok config terpusat tersimpan (label & ambang dari pipeline;
  // null selama snapshot belum membawanya) untuk kartu label, halaman
  // Pengaturan, dan ambang kesegaran; blok followup untuk keputusan
  // susulan pagi; dan status permintaan pengaturan terakhir.
  config: snapshotConfigShape.nullable(),
  followup: followupShape.nullable(),
  settingsRequest: settingsRequestShape.nullable(),
  // Step 0.7: kamus endpoints syncLog tersimpan (payload v2; null pada
  // v1) + info tipe aktivitas tak dikenal untuk baris INFO Diagnostik.
  syncLogEndpoints: z.array(z.string()).nullable(),
  olahragaInfo: olahragaInfoShape.nullable(),
  // Step 0.8 (D32): blok baselines "Normal untukmu" tersimpan (payload
  // v3; null pada snapshot v1/v2) untuk kartu At a Glance & Rincian
  // Harian — semua angka dari pipeline, Space hanya menampilkan.
  baselines: baselinesShape.nullable(),
  // Step 0.9 (D36): blok lifeEvents tersimpan (payload v4; null pada
  // snapshot v1–v3) untuk tab Jurnal + penanda Rincian Harian/Tren, dan
  // daftar permintaan Jurnal (pola agen) untuk status "dicatat —
  // akan diterapkan agen" + daftar menunggu di Jurnal & Diagnostik.
  lifeEvents: lifeEventsShape.nullable(),
  lifeEventRequests: z.array(lifeEventRequestShape),
  // Step 0.9b: dua blok snapshot v5 tersimpan (payload diagnostics yang
  // sama) untuk kartu inline Physical Strain and Neural Recovery +
  // Ambient Strain di grid At a Glance; null pada snapshot v1–v4 →
  // kedua kartu disembunyikan anggun.
  physicalStrainNeuralRecovery: physicalStrainShape.nullable(),
  ambientStrain: ambientStrainShape.nullable(),
  // Step v1.0: blok sportsSummary7d tersimpan (payload v6; null pada
  // snapshot v1–v5 → kartu Aktivitas Olahraga disembunyikan anggun).
  sportsSummary7d: sportsSummaryShape.nullable(),
  // Step 0.10 (payload v7): blok healthRecords tersimpan (null pada
  // snapshot v1–v6 → panel Catatan Medis menampilkan keadaan kosong),
  // monthlyAggregates tingkat atas (agregat bulanan ringan; BERBEDA dari
  // layers.monthlyAggregates), aiGuardrails tersimpan, dan daftar
  // permintaan rekam medis (pola agen, untuk lencana menunggu di panel).
  healthRecords: healthRecordsShape.nullable(),
  monthlyAggregates: monthlyAggregatesShape.nullable(),
  aiGuardrails: aiGuardrailsShape.nullable(),
  healthRecordRequests: z.array(healthRecordRequestShape),
  // Patch v0.10.2: indeks harian padat tersimpan (null selama snapshot
  // belum membawanya) untuk detektor kausalitas sisi klien di Tanya AI.
  dailyHistoryCompact: z.string().nullable(),
  // Gelombang 1 (F01–F05): blok fiturGelombang1 tersimpan (null selama
  // snapshot belum membawanya → kartu F01–F05 disembunyikan anggun).
  fiturGelombang1: fiturGelombang1Shape.nullable(),
  // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance tersimpan (null
  // selama snapshot belum membawanya → strip wawasan tidak dirender).
  wawasanAtAGlance: wawasanAtAGlanceShape.nullable(),
  // Gelombang agen ke-10 (D92-G): blok analisisPascaOlahraga tersimpan
  // (null selama snapshot belum membawanya → bagian "Analisis sesudah
  // olahraga" di halaman detail aktivitas tidak tampil sama sekali).
  analisisPascaOlahraga: analisisPascaOlahragaShape.nullable(),
  // Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
  // tersimpan (null selama snapshot belum membawanya → kartu "Hari
  // ini sebaiknya bagaimana" tidak dirender).
  kartuHarian: kartuHarianShape.nullable(),
  // Tahap 2 W08 (D138-G, 2026-12-03): blok polaWawasan tersimpan
  // (null selama snapshot belum membawanya — snapshot #62 &
  // sebelumnya → kartu pola terbukti di Dashboard tidak dirender
  // sama sekali).
  polaWawasan: polaWawasanShape.nullable(),
  pitaHrv: pitaHrvShape.nullable(),
  hrMalam: hrMalamShape.nullable(),
  kerataanMinggu: kerataanMingguShape.nullable(),
  // D189-G Bagian 3c: blok petaPanasDetakJam tersimpan (skema v10;
  // null selama snapshot belum membawanya — v9 & sebelumnya -> kartu
  // Peta Panas Ritme Hari menampilkan keadaan kosong yang jujur).
  petaPanasDetakJam: petaPanasDetakJamShape.nullable(),
  // Program Blueprint v2.0 (2026-12-02): sepuluh blok blueprint
  // tersimpan (null selama snapshot belum membawanya → kartu
  // blueprint tidak dirender).
  kesiapan: kesiapanShape.nullable(),
  bebanLatihan: bebanLatihanShape.nullable(),
  pelatihTidur: pelatihTidurShape.nullable(),
  briefMalam: briefMalamShape.nullable(),
  konteksHidup: konteksHidupShape.nullable(),
  kecerdasanLari: kecerdasanLariShape.nullable(),
  stresResiliensi: stresResiliensiShape.nullable(),
  radarAnomali: radarAnomaliShape.nullable(),
  healthspan: healthspanShape.nullable(),
  rencanaAdaptif: rencanaAdaptifShape.nullable(),
  // WP-9 (D179-G): tujuh blok plugin FP-01..FP-07 tersimpan
  // sebagai objek mentah kontrak FeaturePlugin (null selama
  // snapshot belum membawanya → keadaan belum tersedia jujur
  // di klien, bukan kartu hilang).
  keteraturanSirkadian: z.record(z.string(), z.unknown()).nullable(),
  kecerdasanIntermiten: z.record(z.string(), z.unknown()).nullable(),
  efisiensiTermalAqi: z.record(z.string(), z.unknown()).nullable(),
  simulatorKeputusan: z.record(z.string(), z.unknown()).nullable(),
  eksperimenMandiri: z.record(z.string(), z.unknown()).nullable(),
  detektorOverreaching: z.record(z.string(), z.unknown()).nullable(),
  trajektoriKlinisMcu: z.record(z.string(), z.unknown()).nullable(),
});

// ---------- Step 0.5 v2.3: run agen untuk perintah completeness.py ----------
// Pola yang sama dengan acceptRecordDrop/setKeyExpiryDate: action membuat
// record run, agen menjalankan SATU perintah completeness.py di
// ~/workspace/garmin_base_graph (perintah itu sendiri yang mengubah history.db —
// Space tidak pernah menghitung atau mengubah status), lalu agen menjalankan
// ulang tes pipeline dan menyimpan hasilnya by-reference
// (savePipelineTestsByRef) agar Diagnostik segar. Titik dashboard diperbarui
// pada sinkron berikutnya lewat jalur simpan D11 yang biasa.
export const CONFIRMATION_ANSWERS: ["benar tidur pendek", "jam dilepas tengah malam", "jam dicas", "acara malam", "sakit di rumah"] = [
  "benar tidur pendek",
  "jam dilepas tengah malam",
  "jam dicas",
  "acara malam",
  "sakit di rumah",
];

export async function startCompletenessRun(
  ctx: Ctx,
  opts: { label: string; command: string; doneNote: string },
): Promise<{ started: boolean; taskId: string | null; runId: string; message: string }> {
  const run = await startRun(ctx, "kelengkapan", opts.label);
  const res = await ctx.agent.spawnTask(
    [
      `Jalankan satu perintah kelengkapan data (Step 0.5 v2.3) untuk Space gayuh-biolab-graph: ${opts.label}. Perintah completeness.py SENDIRI yang mengubah history.db dan menghitung ulang status — jangan mengedit history.db, config.json, atau berkas pipeline lain dengan cara apa pun, dan jangan pernah meminta, menampilkan, atau menyimpan API key/token di mana pun.`,
      "Langkah persis:",
      `1. Jalankan dari folder ~/workspace/garmin_base_graph: ${opts.command} — baca exit code dan ringkasan yang dicetak perintah itu.`,
      "2. Hanya bila exit code 0: jalankan python3 ~/workspace/garmin_base_graph/tests_pipeline.py --write-snapshot untuk menulis payload pipelineTests baru (termasuk completenessDigest dan completenessSummary terbaru) ke ~/workspace/garmin_base_graph/snapshot.json. DILARANG menjalankan sync.py, backfill_history.py, atau build_snapshot.py, dan dilarang memanggil saveSnapshotByRef — tidak ada snapshot data baru pada tugas ini.",
      `3. Panggil action savePipelineTestsByRef milik Space ini dengan runId persis "${run.id}" — action itu membaca SENDIRI snapshot.json dan mengambil objek pipelineTests dari berkasnya; jangan menyalin isi payload apa pun (jalur referensi Step 0.4b). Action itu juga yang menandai run ini selesai.`,
      `Bila langkah 1 atau 2 gagal (exit code bukan 0 atau error), JANGAN panggil savePipelineTestsByRef; panggil action finishRun dengan runId persis "${run.id}", status "gagal", dan message berisi alasan kegagalannya dalam Bahasa Indonesia. Run ini tidak boleh berakhir tanpa kabar.`,
    ].join("\n"),
    { expectsAction: "savePipelineTestsByRef", dedupeKey: `garmin-kelengkapan-${run.id}` },
  );
  if (!res.ok) {
    await finishRunRecord(ctx, run.id, "gagal", "Agen kelengkapan tidak bisa dimulai saat ini. Tidak ada perubahan yang dibuat.");
    return { started: false, taskId: null, runId: run.id, message: "Perintah kelengkapan tidak bisa dimulai saat ini. Tidak ada perubahan yang dibuat." };
  }
  return { started: true, taskId: res.taskId, runId: run.id, message: opts.doneNote };
}

// ---------- Patch v0.10.2: perakitan konteks chat bersama ----------
// Satu jalur perakitan untuk askAi (jalur bawaan) DAN getGeminiChatBundle
// (jalur Direct Gemini): memuat Layer 1 + blok diagnostics tersimpan,
// menghitung routing Layer 3 (tanpa mengeksekusinya), membangun konteks
// v2 (buildAiChatContext dengan matchedEvidence + dailyHistoryCompact)
// dan instruksi sistem per mode. Fungsi ini HANYA membaca — tidak
// menulis pesan chat, tidak memulai query historis.
export type DailyHealthRow = typeof schema.dailyHealth.$inferSelect;

export type SnapshotMetaRow = typeof schema.snapshotMeta.$inferSelect;

export interface AiChatAssembly {
  meta: SnapshotMetaRow | null;
  days: DailyHealthRow[];
  historyParams: string | null;
  layersFirstDate: string | null;
  freshnessLines: string;
  sementaraCtx: string | null;
  configCtx: string;
  slimContext: AiChatContext;
  systemInstruction: string;
  snapshotAsOf: string | null;
  periodText: string;
  // Gelombang 5 (D85-G): bahan konteks dari berkas chat_context.json
  // tersimpan. chatContextText != null berarti jalur konteks padat
  // aktif (sumberKonteks "chat_context"); null berarti cadangan cara
  // lama dari snapshot ("snapshot-cadangan").
  chatContextText: string | null;
  sumberKonteks: "chat_context" | "snapshot-cadangan";
  konteksByte: number;
  konteksTokenPerkiraan: number;
  chatContext: Record<string, unknown> | null;
}

// Prompt pengguna jalur konteks padat Gelombang 5: bahan model HANYA
// berkas konteks chat tersimpan (aturan SPEC Bagian 1) — blok
// snapshot lain (pipelineTests, activityDetails) TIDAK ikut.
export function buildChatContextUserPrompt(input: {
  ownerFullName: string | null;
  freshnessLines: string;
  sementaraCtx: string | null;
  konteksTeks: string;
  historyText: string;
  question: string;
}): string {
  return `PEMILIK: ${input.ownerFullName ?? "Gayuh Tri"}
${input.freshnessLines}${input.sementaraCtx ? `\n${input.sementaraCtx}` : ""}

BAHAN KONTEKS CHAT (JSON dari berkas konteks chat pipeline — SATU-SATUNYA sumber angka tentang pengguna untuk jawabanmu):
${input.konteksTeks}

RIWAYAT PERCAKAPAN SEBELUMNYA:
${input.historyText}

PERTANYAAN TERBARU PENGGUNA:
${input.question}

Jawab pertanyaan terbaru tersebut sekarang, berdasarkan bahan di atas.`;
}

export async function assembleAiChat(ctx: Ctx, question: string, isUnhinged: boolean, opts?: { sertakanProtokolLogger?: boolean }): Promise<AiChatAssembly> {
  const db = ctx.db<typeof schema>();
  const [metaRows, dayRows, layerRows] = await Promise.all([
    db.select().from(schema.snapshotMeta).limit(1),
    db.select().from(schema.dailyHealth).orderBy(asc(schema.dailyHealth.date)),
    db.select().from(schema.layers).limit(1),
  ]);
  let layersParsed: LayersIn | null = null;
  const lRow = layerRows[0];
  if (lRow) {
    try {
      layersParsed = layersShape.parse(JSON.parse(lRow.payload));
    } catch {
      layersParsed = null;
    }
  }
  const meta = metaRows[0] ?? null;
  const historyParams = detectHistoryParams(
    question,
    meta?.rangeStart ?? null,
    meta?.rangeEnd ?? null,
    (layersParsed?.monthlyAggregates ?? []).map((m) => m.month),
  );
  const today = dayRows[dayRows.length - 1] ?? null;
  const diag = await readDiagnostics(ctx);
  const freshnessCtx = buildAiFreshnessContext({
    snapshotDate: meta?.generatedForDate ?? today?.date ?? null,
    asOf: diag.snapshotAsOf,
    gateStatus: diag.lastGate?.status ?? null,
    blocked: diag.lastGate?.blocked ?? null,
    todayStr: todayJakarta(),
    nowMs: Date.now(),
  });
  const sementaraCtx = buildAiSementaraContext(
    dayRows.map((r) => ({
      date: r.date,
      finality: parseStoredCompleteness(r.completeness)?.finality ?? null,
    })),
  );
  const configCtx = buildAiConfigContext(diag.snapshotConfig);
  // WP-2 (D171-G): konteks RESMI = chat_context.json terbitan
  // pipeline (diag.chatContext). Bila tersimpan, buildAiChatContext
  // TIDAK dipanggil sama sekali — server tidak merakit konteks
  // ganda; slimContext menjadi placeholder kosong dan
  // matchedEvidence diambil langsung dari extractQueryEvidence
  // (pencarian bukti, bukan agregat fisiologis).
  const cc = diag.chatContext;
  const evidenceLangsung = cc ? extractQueryEvidence(question, {
    monthlyAggregates: diag.monthlyAggregates,
    dailyHistoryCompact: diag.dailyHistoryCompact,
  }) : null;
  const slimContext: AiChatContext = cc ? {
    ...(evidenceLangsung ? { matchedEvidence: evidenceLangsung } : {}),
    asOf: diag.snapshotAsOf,
    generatedForDate: meta?.generatedForDate ?? null,
    hariIni: null,
    ringkasan7Hari: null,
    strainRecovery: null,
    sportsSummary7d: null,
    monthlyAggregates: null,
    healthRecords: null,
    lifeEvents: null,
    dailyHistoryCompact: null,
  } : buildAiChatContext({
    asOf: diag.snapshotAsOf,
    generatedForDate: meta?.generatedForDate ?? null,
    days: dayRows.map((d) => ({
      date: d.date,
      steps: d.steps,
      stepGoal: d.stepGoal,
      distanceMeters: d.distanceMeters,
      caloriesTotal: d.caloriesTotal,
      restingHeartRate: d.restingHeartRate,
      sleepSeconds: d.sleepSeconds,
      sleepScore: d.sleepScore,
      hrvLastNightAvg: d.hrvLastNightAvg,
      hrvWeeklyAvg: d.hrvWeeklyAvg,
      stressAvg: d.stressAvg,
      bodyBatteryMax: d.bodyBatteryMax,
      bodyBatteryMin: d.bodyBatteryMin,
      bodyBatteryLatest: d.bodyBatteryLatest,
      respirasiTidur: d.respirasiTidur,
      respirasiBangun: d.respirasiBangun,
    })),
    physicalStrainNeuralRecovery: diag.physicalStrain,
    sportsSummary7d: diag.sportsSummary,
    monthlyAggregates: diag.monthlyAggregates,
    healthRecords: diag.healthRecords,
    lifeEvents: diag.lifeEvents,
    aiGuardrails: diag.aiGuardrails,
    dailyHistoryCompact: diag.dailyHistoryCompact,
    baselines: diag.baselines,
    ambientStrain: diag.ambientStrain,
  }, isUnhinged, question);
  const systemInstruction = buildAiSystemInstruction({
    question,
    guardrails: diag.aiGuardrails,
    healthRecords: diag.healthRecords,
    isUnhinged,
    matchedEvidence: slimContext.matchedEvidence ?? null,
  });
  // Gelombang 5 (D85-G): jalur konteks padat — bila berkas konteks
  // chat tersimpan ada, bahan model HANYA dari berkas itu; instruksi
  // sistem = aturanPakai berkas konteks + persona/mode aiGuardrails
  // (buildAiSystemInstruction yang sama) + aturan petaSitasi.aturan.
  // Blok rekor layers.allTimeRecords ikut konteks (SPEC Gelombang 4
  // butir 4) lewat kunci rekor berkas konteks; cadangan snapshot
  // menambahkan blok rekor tersimpan bila berkas konteks absen.
  let chatContextText: string | null = null;
  let sumberKonteks: "chat_context" | "snapshot-cadangan" = "snapshot-cadangan";
  let konteksByte = 0;
  let konteksTokenPerkiraan = 0;
  let finalSystemInstruction = systemInstruction;
  if (cc) {
    const ccOut: Record<string, unknown> = { ...cc };
    // WP-2: label tegas pemisah konteks resmi vs antrean lokal.
    ccOut.sumberKonteksResmi = "KONTEKS RESMI PIPELINE — berkas chat_context.json terbitan pipeline; seluruh angka resmi jawaban berasal dari berkas ini.";
    const antreanJurnal = (diag.lifeEventRequests ?? []).filter((r) => r.status === "menunggu").map((r) => ({ id: r.id, aksi: r.kind, tanggal: r.tanggal, tipe: r.tipe, label: r.label, kelas: r.kelas ?? null, dibuatPada: r.createdAt }));
    const antreanMedis = (diag.healthRecordRequests ?? []).filter((r) => r.status === "menunggu").map((r) => ({ id: r.id, aksi: r.type, jumlahRekaman: r.records.length, recordId: r.recordId, dibuatPada: r.createdAt }));
    if (antreanJurnal.length || antreanMedis.length) {
      ccOut.antreanLokalBelumTersinkron = {
        label: "TAMBAHAN ANTREAN LOKAL SPACE — BELUM TERSINKRON KE PIPELINE: item berikut baru tercatat lokal di Space, belum masuk history.db dan belum menjadi bagian konteks resmi pipeline di atas; jangan perlakukan sebagai data terverifikasi pipeline.",
        jurnal: antreanJurnal,
        rekamMedis: antreanMedis,
      };
    }
    if (ccOut.rekor == null && layersParsed?.allTimeRecords?.length) {
      ccOut.rekor = layersParsed.allTimeRecords;
    }
    chatContextText = JSON.stringify(ccOut);
    sumberKonteks = "chat_context";
    konteksByte = new TextEncoder().encode(chatContextText).length;
    konteksTokenPerkiraan = typeof cc.perkiraanToken === "number"
      ? cc.perkiraanToken
      : (diag.konteksChat?.perkiraanToken ?? Math.round(konteksByte / 2.7));
    const aturanPakai = typeof cc.aturanPakai === "string" ? cc.aturanPakai : null;
    const petaSitasi = cc.petaSitasi != null && typeof cc.petaSitasi === "object" ? (cc.petaSitasi as Record<string, unknown>) : null;
    const aturanSitasi = typeof petaSitasi?.aturan === "string" ? petaSitasi.aturan : null;
    finalSystemInstruction = [aturanPakai, systemInstruction, aturanSitasi].filter((x): x is string => !!x).join("\n");
  } else {
    konteksByte = new TextEncoder().encode(JSON.stringify(slimContext)).length;
    konteksTokenPerkiraan = Math.round(konteksByte / 2.7);
  }
  // SI-72 (D167-G): protokol Logger Konteks menutup instruksi sistem
  // HANYA pada jalur askAi yang terkelola server (konteks padat maupun
  // cadangan) — model berperan penyaring & penterjemah konteks;
  // validasi, pencatatan permintaan, dan struk tetap pekerjaan kode
  // Space (askAi). Jalur Direct Gemini (getGeminiChatBundle) TIDAK
  // menerima protokol ini: teks persepsi logger tidak pernah keluar
  // ke API eksternal (vonis riset SI-72: ekstraksi lewat API eksternal
  // ditolak untuk jalur logger).
  if (opts?.sertakanProtokolLogger !== false) {
    finalSystemInstruction = `${finalSystemInstruction}\n${AI_LOGGER_PROTOCOL}`;
  }
  return {
    meta,
    days: dayRows,
    historyParams,
    layersFirstDate: layersParsed?.historyRange.firstDate ?? null,
    freshnessLines: freshnessCtx.lines,
    sementaraCtx,
    configCtx,
    slimContext,
    systemInstruction: finalSystemInstruction,
    snapshotAsOf: diag.snapshotAsOf,
    periodText: `${meta ? `${meta.rangeStart} s/d ${meta.rangeEnd}` : "14 hari terakhir"} (snapshot per ${meta?.generatedForDate ?? today?.date ?? "—"}, zona Asia/Jakarta)`,
    chatContextText,
    sumberKonteks,
    konteksByte,
    konteksTokenPerkiraan,
    chatContext: cc,
  };
}
