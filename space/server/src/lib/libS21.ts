// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 21 dari 27; perilaku identik, hanya struktur berkas.
import { wawasanAtAGlanceLenient } from "./leaf";
import { stresResiliensiLenient } from "./leaf";
import { sportsSummaryLenient } from "./leaf";
import { snapshotConfigLenient } from "./leaf";
import { rencanaAdaptifLenient } from "./leaf";
import { radarAnomaliLenient } from "./leaf";
import { polaWawasanLenient } from "./leaf";
import { pitaHrvLenient } from "./leaf";
import { petaPanasDetakJamLenient } from "./leaf";
import { physicalStrainLenient } from "./leaf";
import { penghubungKejadianLenient } from "./leaf";
import { pelatihTidurLenient } from "./leaf";
import { olahragaInfoLenient } from "./leaf";
import { monthlyAggregatesLenient } from "./leaf";
import { lifeEventsLenient } from "./leaf";
import { konteksHidupLenient } from "./leaf";
import { konteksChatLenient } from "./leaf";
import { kesiapanLenient } from "./leaf";
import { kerataanMingguLenient } from "./leaf";
import { kecerdasanLariLenient } from "./leaf";
import { kartuHarianLenient } from "./leaf";
import { hrMalamLenient } from "./leaf";
import { healthspanLenient } from "./leaf";
import { healthRecordsLenient } from "./leaf";
import { followupLenient } from "./leaf";
import { fiturGelombang1Lenient } from "./leaf";
import { completenessSummaryLenient } from "./leaf";
import { briefMalamLenient } from "./leaf";
import { bebanLatihanLenient } from "./leaf";
import { baselinesLenient } from "./leaf";
import { analisisPascaOlahragaLenient } from "./leaf";
import { ambientStrainLenient } from "./leaf";
import { aiGuardrailsLenient } from "./leaf";
import { z, type Ctx } from "@hatch/space-sdk";


import * as schema from "../schema";



import { settingsRequestShape } from "./libS01";
import { runRecordShape } from "./libS03";


import { answerTimingShape } from "./libS06";


import { healthRecordRequestShape } from "./libS11";
import { lifeEventRequestShape, syncRunBerjalanView } from "./libS17";
import { DEFAULT_FRESHNESS_SETTINGS, blockedRunTestsShape, blockedStateShape, clientErrorShape, failedAfterRetryShape, freshnessSettingsShape, liveProbeShape, pipelineTestsShape, saveRecordShape, spaceRunShape, storedGateShape } from "./libS19";
import type { BlockedState, RunRecord, SaveRecord } from "./libS19";
import { EMPTY_DIAGNOSTICS, MUAT_HASIL_TENGGANG_MS, RUN_STALE_MS } from "./libS20";
import type { DiagnosticsPayload, MuatHasilKeputusan, PluginBlock } from "./libS20";

// WP-9 (D179-G): blok plugin disimpan & dibaca sebagai objek
// mentah (sama seperti chatContext) — pipeline pemilik bentuk.
function blokPluginMentah(v: unknown): PluginBlock | null {
  return v != null && typeof v === "object" && !Array.isArray(v) ? (v as PluginBlock) : null;
}


export function keputusanMuatHasil(input: {
  live: { status: string | null; gate: string | null; syncId: number | null; finishedAt: string | null } | null;
  storedSyncId: number | null;
  runs: readonly RunRecord[];
  mode: "otomatis" | "manual";
  nowMs: number;
}): MuatHasilKeputusan {
  const live = input.live;
  if (!live || live.syncId == null) return { buat: false, syncId: null, alasan: "status pipeline tidak terbaca" };
  const syncId = live.syncId;
  if (live.status === "gagal" || live.gate === "blokir") {
    return { buat: false, syncId, alasan: "sinkron terakhir terblokir di gerbang — tidak ada snapshot baru yang terbit untuk dimuat" };
  }
  if (live.status !== "sukses" || !live.finishedAt) {
    return { buat: false, syncId, alasan: "sinkron belum selesai di pipeline" };
  }
  if (input.storedSyncId != null && syncId <= input.storedSyncId) {
    return { buat: false, syncId, alasan: "hasil sinkron ini sudah termuat di aplikasi" };
  }
  if (syncRunBerjalanView(input.runs).run != null) {
    return { buat: false, syncId, alasan: "ada run sinkron yang sedang berjalan" };
  }
  if (input.mode === "otomatis") {
    const selesaiMs = Date.parse(live.finishedAt);
    if (!Number.isFinite(selesaiMs) || input.nowMs - selesaiMs < MUAT_HASIL_TENGGANG_MS) {
      return { buat: false, syncId, alasan: "masih dalam masa tenggang sesudah sinkron selesai" };
    }
    if (input.runs.some((r) => r.loadSyncId === syncId)) {
      return { buat: false, syncId, alasan: "muat hasil otomatis untuk sinkron ini sudah pernah dibuat" };
    }
  }
  return { buat: true, syncId, alasan: "hasil sinkron sudah terbit tetapi belum termuat" };
}

// Single-flight sinkron (tes F03 memakai fungsi yang sama): run sinkron yang
// sedang berjalan & belum basi adalah run aktif — pemanggil kedua memakai
// run yang sama, tidak membuat run/tugas agen kedua.
export function planSyncStart(runs: RunRecord[], nowMs: number): RunRecord | null {
  return (
    runs.find(
      (r) =>
        (r.kind === "refresh" || r.kind === "resync") &&
        r.status === "berjalan" &&
        Number.isFinite(Date.parse(r.startedAt)) &&
        nowMs - Date.parse(r.startedAt) <= RUN_STALE_MS,
    ) ?? null
  );
}

// Single-flight SESUDAH sweep (perbaikan pengawas 2026-12-03): startSyncRun
// selalu menjalankan applySweep lebih dulu, jadi run sinkron yang MASIH
// berstatus "berjalan" sesudah sweep adalah run yang benar-benar aktif —
// segar (< 10 menit) ATAU dilindungi bukti pipeline yang sedang bekerja
// (kasus insiden 07.22: record run berumur 15 menit tetapi sync.py sah
// sedang berjalan). planSyncStart polos akan melewatkan run kedua itu
// (umurnya > 10 menit) dan membuat run paralel; fungsi ini memakainya
// kembali. Run basi tanpa bukti sudah digagalkan sweep sebelum titik ini,
// jadi tidak ada run senyap yang ikut terpakai ulang.
export function planSyncStartSesudahSweep(runs: RunRecord[], nowMs: number): RunRecord | null {
  return (
    planSyncStart(runs, nowMs) ??
    runs.find((r) => (r.kind === "refresh" || r.kind === "resync") && r.status === "berjalan") ??
    null
  );
}

export async function readDiagnostics(ctx: Ctx): Promise<DiagnosticsPayload> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.diagnostics).limit(1);
  const row = rows[0];
  if (!row) return { ...EMPTY_DIAGNOSTICS };
  try {
    const parsed = JSON.parse(row.payload) as { pipelineTests?: unknown; spaceRun?: unknown; liveProbe?: unknown; clientErrors?: unknown; runs?: unknown; keyExpiryOverride?: unknown; settings?: unknown; failedAfterRetry?: unknown; lastGate?: unknown; saveRecords?: unknown; completenessSummary?: unknown; blockedRunTests?: unknown; snapshotAsOf?: unknown; snapshotConfig?: unknown; snapshotFollowup?: unknown; settingsRequest?: unknown; syncLogEndpoints?: unknown; olahragaInfo?: unknown; baselines?: unknown; lifeEvents?: unknown; lifeEventRequests?: unknown; physicalStrain?: unknown; ambientStrain?: unknown; sportsSummary?: unknown; healthRecords?: unknown; monthlyAggregates?: unknown; aiGuardrails?: unknown; healthRecordRequests?: unknown; dailyHistoryCompact?: unknown; fiturGelombang1?: unknown; wawasanAtAGlance?: unknown; konteksChat?: unknown; penghubungKejadian?: unknown; polaWawasan?: unknown; pitaHrv?: unknown; hrMalam?: unknown; kerataanMinggu?: unknown; petaPanasDetakJam?: unknown; pipelineTestsSumber?: unknown; analisisPascaOlahraga?: unknown; kartuHarian?: unknown; kesiapan?: unknown; bebanLatihan?: unknown; pelatihTidur?: unknown; briefMalam?: unknown; konteksHidup?: unknown; kecerdasanLari?: unknown; stresResiliensi?: unknown; radarAnomali?: unknown; healthspan?: unknown; rencanaAdaptif?: unknown; chatContext?: unknown; chatContextAsOf?: unknown; answerTimings?: unknown; sharedContracts?: unknown; keteraturanSirkadian?: unknown; kecerdasanIntermiten?: unknown; efisiensiTermalAqi?: unknown; simulatorKeputusan?: unknown; eksperimenMandiri?: unknown; detektorOverreaching?: unknown; trajektoriKlinisMcu?: unknown };
    const pt = pipelineTestsShape.safeParse(parsed.pipelineTests);
    const sr = spaceRunShape.safeParse(parsed.spaceRun);
    const lp = liveProbeShape.safeParse(parsed.liveProbe);
    const ce = z.array(clientErrorShape).safeParse(parsed.clientErrors);
    const rn = z.array(runRecordShape).safeParse(parsed.runs);
    const st = freshnessSettingsShape.safeParse(parsed.settings);
    const far = failedAfterRetryShape.safeParse(parsed.failedAfterRetry);
    const lg = storedGateShape.safeParse(parsed.lastGate);
    const sv = z.array(saveRecordShape).safeParse(parsed.saveRecords);
    const cs = completenessSummaryLenient.safeParse(parsed.completenessSummary);
    const brt = blockedRunTestsShape.safeParse(parsed.blockedRunTests);
    const scfg = snapshotConfigLenient.safeParse(parsed.snapshotConfig);
    const sfu = followupLenient.safeParse(parsed.snapshotFollowup);
    const sreq = settingsRequestShape.safeParse(parsed.settingsRequest);
    const sle = z.array(z.string()).safeParse(parsed.syncLogEndpoints);
    const oi = olahragaInfoLenient.safeParse(parsed.olahragaInfo);
    const bl = baselinesLenient.safeParse(parsed.baselines);
    const lev = lifeEventsLenient.safeParse(parsed.lifeEvents);
    const lreq = z.array(lifeEventRequestShape).safeParse(parsed.lifeEventRequests);
    const psn = physicalStrainLenient.safeParse(parsed.physicalStrain);
    const amb = ambientStrainLenient.safeParse(parsed.ambientStrain);
    const sps = sportsSummaryLenient.safeParse(parsed.sportsSummary);
    const hrec = healthRecordsLenient.safeParse(parsed.healthRecords);
    const magg = monthlyAggregatesLenient.safeParse(parsed.monthlyAggregates);
    const grd = aiGuardrailsLenient.safeParse(parsed.aiGuardrails);
    const hrreq = z.array(healthRecordRequestShape).safeParse(parsed.healthRecordRequests);
    const fg1 = fiturGelombang1Lenient.safeParse(parsed.fiturGelombang1);
    const wag = wawasanAtAGlanceLenient.safeParse(parsed.wawasanAtAGlance);
    const kct = konteksChatLenient.safeParse(parsed.konteksChat);
    const phk = penghubungKejadianLenient.safeParse(parsed.penghubungKejadian);
    const pw = polaWawasanLenient.safeParse(parsed.polaWawasan);
    const phv = pitaHrvLenient.safeParse(parsed.pitaHrv);
    const hrm = hrMalamLenient.safeParse(parsed.hrMalam);
    const krt = kerataanMingguLenient.safeParse(parsed.kerataanMinggu);
    const ppd = petaPanasDetakJamLenient.safeParse(parsed.petaPanasDetakJam);
    const apo = analisisPascaOlahragaLenient.safeParse(parsed.analisisPascaOlahraga);
    const khr = kartuHarianLenient.safeParse(parsed.kartuHarian);
    const bprKes = kesiapanLenient.safeParse(parsed.kesiapan);
    const bprBeb = bebanLatihanLenient.safeParse(parsed.bebanLatihan);
    const bprPel = pelatihTidurLenient.safeParse(parsed.pelatihTidur);
    const bprBri = briefMalamLenient.safeParse(parsed.briefMalam);
    const bprKon = konteksHidupLenient.safeParse(parsed.konteksHidup);
    const bprLar = kecerdasanLariLenient.safeParse(parsed.kecerdasanLari);
    const bprStr = stresResiliensiLenient.safeParse(parsed.stresResiliensi);
    const bprRad = radarAnomaliLenient.safeParse(parsed.radarAnomali);
    const bprHea = healthspanLenient.safeParse(parsed.healthspan);
    const bprRen = rencanaAdaptifLenient.safeParse(parsed.rencanaAdaptif);
    const atim = z.array(answerTimingShape).safeParse(parsed.answerTimings);
    return {
      pipelineTests: pt.success ? pt.data : null,
      spaceRun: sr.success ? sr.data : null,
      liveProbe: lp.success ? lp.data : null,
      clientErrors: ce.success ? ce.data : [],
      runs: rn.success ? rn.data : [],
      keyExpiryOverride: typeof parsed.keyExpiryOverride === "string" ? parsed.keyExpiryOverride : null,
      settings: st.success ? st.data : { ...DEFAULT_FRESHNESS_SETTINGS },
      failedAfterRetry: far.success ? far.data : null,
      lastGate: lg.success ? lg.data : null,
      saveRecords: sv.success ? sv.data : [],
      completenessSummary: cs.success ? cs.data : null,
      blockedRunTests: brt.success ? brt.data : null,
      snapshotAsOf: typeof parsed.snapshotAsOf === "string" ? parsed.snapshotAsOf : null,
      snapshotConfig: scfg.success ? scfg.data : null,
      snapshotFollowup: sfu.success ? sfu.data : null,
      settingsRequest: sreq.success ? sreq.data : null,
      syncLogEndpoints: sle.success ? sle.data : null,
      olahragaInfo: oi.success ? oi.data : null,
      baselines: bl.success ? bl.data : null,
      lifeEvents: lev.success ? lev.data : null,
      lifeEventRequests: lreq.success ? lreq.data : [],
      physicalStrain: psn.success ? psn.data : null,
      ambientStrain: amb.success ? amb.data : null,
      sportsSummary: sps.success ? sps.data : null,
      healthRecords: hrec.success ? hrec.data : null,
      monthlyAggregates: magg.success ? magg.data : null,
      aiGuardrails: grd.success ? grd.data : null,
      dailyHistoryCompact: typeof parsed.dailyHistoryCompact === "string" ? parsed.dailyHistoryCompact : null,
      fiturGelombang1: fg1.success ? fg1.data : null,
      wawasanAtAGlance: wag.success ? wag.data : null,
      konteksChat: kct.success ? kct.data : null,
      penghubungKejadian: phk.success ? phk.data : null,
      polaWawasan: pw.success ? pw.data : null,
      pitaHrv: phv.success ? phv.data : null,
      hrMalam: hrm.success ? hrm.data : null,
      kerataanMinggu: krt.success ? krt.data : null,
      petaPanasDetakJam: ppd.success ? ppd.data : null,
      pipelineTestsSumber: parsed.pipelineTestsSumber === "pendamping" || parsed.pipelineTestsSumber === "snapshot" ? parsed.pipelineTestsSumber : null,
      analisisPascaOlahraga: apo.success ? apo.data : null,
      kartuHarian: khr.success ? khr.data : null,
      kesiapan: bprKes.success ? bprKes.data : null,
      bebanLatihan: bprBeb.success ? bprBeb.data : null,
      pelatihTidur: bprPel.success ? bprPel.data : null,
      briefMalam: bprBri.success ? bprBri.data : null,
      konteksHidup: bprKon.success ? bprKon.data : null,
      kecerdasanLari: bprLar.success ? bprLar.data : null,
      stresResiliensi: bprStr.success ? bprStr.data : null,
      radarAnomali: bprRad.success ? bprRad.data : null,
      healthspan: bprHea.success ? bprHea.data : null,
      rencanaAdaptif: bprRen.success ? bprRen.data : null,
      // WP-9 (D179-G): tujuh blok plugin diteruskan apa adanya
      // (objek mentah kontrak FeaturePlugin; bentuk divalidasi
      // pipeline, klien mengekstrak secara defensif).
      keteraturanSirkadian: blokPluginMentah(parsed.keteraturanSirkadian),
      kecerdasanIntermiten: blokPluginMentah(parsed.kecerdasanIntermiten),
      efisiensiTermalAqi: blokPluginMentah(parsed.efisiensiTermalAqi),
      simulatorKeputusan: blokPluginMentah(parsed.simulatorKeputusan),
      eksperimenMandiri: blokPluginMentah(parsed.eksperimenMandiri),
      detektorOverreaching: blokPluginMentah(parsed.detektorOverreaching),
      trajektoriKlinisMcu: blokPluginMentah(parsed.trajektoriKlinisMcu),
      chatContext: parsed.chatContext != null && typeof parsed.chatContext === "object" && !Array.isArray(parsed.chatContext) ? (parsed.chatContext as Record<string, unknown>) : null,
      sharedContracts: parsed.sharedContracts != null && typeof parsed.sharedContracts === "object" && !Array.isArray(parsed.sharedContracts) ? (parsed.sharedContracts as Record<string, unknown>) : null,
      chatContextAsOf: typeof parsed.chatContextAsOf === "string" ? parsed.chatContextAsOf : null,
      answerTimings: atim.success ? atim.data : [],
      healthRecordRequests: hrreq.success ? hrreq.data : [],
    };
  } catch {
    return { ...EMPTY_DIAGNOSTICS };
  }
}

export async function writeDiagnostics(ctx: Ctx, patch: Partial<DiagnosticsPayload>): Promise<DiagnosticsPayload> {
  const db = ctx.db<typeof schema>();
  const current = await readDiagnostics(ctx);
  const next: DiagnosticsPayload = {
    pipelineTests: patch.pipelineTests !== undefined ? patch.pipelineTests : current.pipelineTests,
    spaceRun: patch.spaceRun !== undefined ? patch.spaceRun : current.spaceRun,
    liveProbe: patch.liveProbe !== undefined ? patch.liveProbe : current.liveProbe,
    clientErrors: patch.clientErrors !== undefined ? patch.clientErrors : current.clientErrors,
    runs: patch.runs !== undefined ? patch.runs : current.runs,
    keyExpiryOverride: patch.keyExpiryOverride !== undefined ? patch.keyExpiryOverride : current.keyExpiryOverride,
    settings: patch.settings !== undefined ? patch.settings : current.settings,
    failedAfterRetry: patch.failedAfterRetry !== undefined ? patch.failedAfterRetry : current.failedAfterRetry,
    lastGate: patch.lastGate !== undefined ? patch.lastGate : current.lastGate,
    saveRecords: patch.saveRecords !== undefined ? patch.saveRecords : current.saveRecords,
    completenessSummary: patch.completenessSummary !== undefined ? patch.completenessSummary : current.completenessSummary,
    blockedRunTests: patch.blockedRunTests !== undefined ? patch.blockedRunTests : current.blockedRunTests,
    snapshotAsOf: patch.snapshotAsOf !== undefined ? patch.snapshotAsOf : current.snapshotAsOf,
    snapshotConfig: patch.snapshotConfig !== undefined ? patch.snapshotConfig : current.snapshotConfig,
    snapshotFollowup: patch.snapshotFollowup !== undefined ? patch.snapshotFollowup : current.snapshotFollowup,
    settingsRequest: patch.settingsRequest !== undefined ? patch.settingsRequest : current.settingsRequest,
    syncLogEndpoints: patch.syncLogEndpoints !== undefined ? patch.syncLogEndpoints : current.syncLogEndpoints,
    olahragaInfo: patch.olahragaInfo !== undefined ? patch.olahragaInfo : current.olahragaInfo,
    baselines: patch.baselines !== undefined ? patch.baselines : current.baselines,
    lifeEvents: patch.lifeEvents !== undefined ? patch.lifeEvents : current.lifeEvents,
    lifeEventRequests: patch.lifeEventRequests !== undefined ? patch.lifeEventRequests : current.lifeEventRequests,
    physicalStrain: patch.physicalStrain !== undefined ? patch.physicalStrain : current.physicalStrain,
    ambientStrain: patch.ambientStrain !== undefined ? patch.ambientStrain : current.ambientStrain,
    sportsSummary: patch.sportsSummary !== undefined ? patch.sportsSummary : current.sportsSummary,
    healthRecords: patch.healthRecords !== undefined ? patch.healthRecords : current.healthRecords,
    monthlyAggregates: patch.monthlyAggregates !== undefined ? patch.monthlyAggregates : current.monthlyAggregates,
    aiGuardrails: patch.aiGuardrails !== undefined ? patch.aiGuardrails : current.aiGuardrails,
    dailyHistoryCompact: patch.dailyHistoryCompact !== undefined ? patch.dailyHistoryCompact : current.dailyHistoryCompact,
    fiturGelombang1: patch.fiturGelombang1 !== undefined ? patch.fiturGelombang1 : current.fiturGelombang1,
    wawasanAtAGlance: patch.wawasanAtAGlance !== undefined ? patch.wawasanAtAGlance : current.wawasanAtAGlance,
    konteksChat: patch.konteksChat !== undefined ? patch.konteksChat : current.konteksChat,
    penghubungKejadian: patch.penghubungKejadian !== undefined ? patch.penghubungKejadian : current.penghubungKejadian,
    polaWawasan: patch.polaWawasan !== undefined ? patch.polaWawasan : current.polaWawasan,
    pitaHrv: patch.pitaHrv !== undefined ? patch.pitaHrv : current.pitaHrv,
    hrMalam: patch.hrMalam !== undefined ? patch.hrMalam : current.hrMalam,
    kerataanMinggu: patch.kerataanMinggu !== undefined ? patch.kerataanMinggu : current.kerataanMinggu,
    petaPanasDetakJam: patch.petaPanasDetakJam !== undefined ? patch.petaPanasDetakJam : current.petaPanasDetakJam,
    pipelineTestsSumber: patch.pipelineTestsSumber !== undefined ? patch.pipelineTestsSumber : current.pipelineTestsSumber,
    analisisPascaOlahraga: patch.analisisPascaOlahraga !== undefined ? patch.analisisPascaOlahraga : current.analisisPascaOlahraga,
    kartuHarian: patch.kartuHarian !== undefined ? patch.kartuHarian : current.kartuHarian,
    kesiapan: patch.kesiapan !== undefined ? patch.kesiapan : current.kesiapan,
    bebanLatihan: patch.bebanLatihan !== undefined ? patch.bebanLatihan : current.bebanLatihan,
    pelatihTidur: patch.pelatihTidur !== undefined ? patch.pelatihTidur : current.pelatihTidur,
    briefMalam: patch.briefMalam !== undefined ? patch.briefMalam : current.briefMalam,
    konteksHidup: patch.konteksHidup !== undefined ? patch.konteksHidup : current.konteksHidup,
    kecerdasanLari: patch.kecerdasanLari !== undefined ? patch.kecerdasanLari : current.kecerdasanLari,
    stresResiliensi: patch.stresResiliensi !== undefined ? patch.stresResiliensi : current.stresResiliensi,
    radarAnomali: patch.radarAnomali !== undefined ? patch.radarAnomali : current.radarAnomali,
    healthspan: patch.healthspan !== undefined ? patch.healthspan : current.healthspan,
    rencanaAdaptif: patch.rencanaAdaptif !== undefined ? patch.rencanaAdaptif : current.rencanaAdaptif,
    keteraturanSirkadian: patch.keteraturanSirkadian !== undefined ? patch.keteraturanSirkadian : current.keteraturanSirkadian,
    kecerdasanIntermiten: patch.kecerdasanIntermiten !== undefined ? patch.kecerdasanIntermiten : current.kecerdasanIntermiten,
    efisiensiTermalAqi: patch.efisiensiTermalAqi !== undefined ? patch.efisiensiTermalAqi : current.efisiensiTermalAqi,
    simulatorKeputusan: patch.simulatorKeputusan !== undefined ? patch.simulatorKeputusan : current.simulatorKeputusan,
    eksperimenMandiri: patch.eksperimenMandiri !== undefined ? patch.eksperimenMandiri : current.eksperimenMandiri,
    detektorOverreaching: patch.detektorOverreaching !== undefined ? patch.detektorOverreaching : current.detektorOverreaching,
    trajektoriKlinisMcu: patch.trajektoriKlinisMcu !== undefined ? patch.trajektoriKlinisMcu : current.trajektoriKlinisMcu,
    chatContext: patch.chatContext !== undefined ? patch.chatContext : current.chatContext,
    sharedContracts: patch.sharedContracts !== undefined ? patch.sharedContracts : current.sharedContracts,
    chatContextAsOf: patch.chatContextAsOf !== undefined ? patch.chatContextAsOf : current.chatContextAsOf,
    answerTimings: patch.answerTimings !== undefined ? patch.answerTimings : current.answerTimings,
    healthRecordRequests: patch.healthRecordRequests !== undefined ? patch.healthRecordRequests : current.healthRecordRequests,
  };
  const val = { id: 1, payload: JSON.stringify(next), updatedAt: new Date() };
  await db.insert(schema.diagnostics).values(val).onConflictDoUpdate({ target: schema.diagnostics.id, set: val });
  return next;
}

// ---------- Step 0.4b: verifikasi hash & catatan simpan ----------
// verifyPayloadHash adalah FUNGSI VERIFIKASI YANG SAMA yang dipakai action
// saveSnapshotByRef untuk menerima/menolak simpanan DAN yang dijalankan tes
// P02 atas payload simulasi — satu logika penegakan kelas BLOKIR, bukan
// salinan: hash diterima Space harus sama persis dengan hash dari pipeline.
// SHA-256 heksadesimal lewat Web Crypto (crypto.subtle) — kode action tidak
// boleh mengimpor modul host Node/Bun; hash atas byte berkas snapshot untuk
// jalur simpan dihitung fungsi privileged, helper ini hanya untuk string
// kecil (tes P02).
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function verifyPayloadHash(expectedSha256: string, receivedSha256: string | null): { ok: boolean; reason: string | null } {
  if (!receivedSha256) return { ok: false, reason: "hash payload tidak tersedia" };
  return receivedSha256 === expectedSha256
    ? { ok: true, reason: null }
    : { ok: false, reason: "hash tidak cocok" };
}

// ---------- Penutup Step 0.4b (D11): ekspektasi simpan dibaca sendiri ----------
// saveSnapshotByRef TIDAK lagi menerima hash/ukuran dari pemanggil: action
// membaca syncId acuan, snapshotSha256, dan snapshotBytes LANGSUNG dari
// sync_status.json (lewat pembaca privileged yang sama), lalu memverifikasi
// (1) syncId pemanggil == syncId acuan, (2) hash byte snapshot.json ==
// snapshotSha256 acuan, (3) ukuran byte == snapshotBytes acuan.
// parseSyncStatusExpectation + verifySaveByRefRequest adalah FUNGSI YANG
// SAMA yang dipakai action saveSnapshotByRef DAN tes P04 (dengan syncId
// yang sengaja disalahkan) — satu logika penegakan kelas BLOKIR.
export interface SyncStatusExpectation {
  syncId: number | null;
  snapshotSha256: string | null;
  snapshotBytes: number | null;
  // Step 0.5b: field baru sync_status.json — gerbang tiga nilai, keadaan
  // blokir persisten (D22), daftar ID tes PERINGATAN yang WARN/FAIL, dan
  // asOf (jam tunggal run, D19). Berkas lama tanpa field ini terbaca
  // null/[] agar jalur D11 tetap berjalan.
  gate: string | null;
  blocked: BlockedState | null;
  peringatan: string[];
  asOf: string | null;
}

export function parseSyncStatusExpectation(content: string): SyncStatusExpectation | null {
  try {
    const raw = JSON.parse(content) as Record<string, unknown>;
    const blockedParsed = blockedStateShape.safeParse(raw.blocked);
    return {
      syncId: typeof raw.syncId === "number" ? raw.syncId : null,
      snapshotSha256: typeof raw.snapshotSha256 === "string" ? raw.snapshotSha256 : null,
      snapshotBytes: typeof raw.snapshotBytes === "number" ? raw.snapshotBytes : null,
      gate: typeof raw.gate === "string" ? raw.gate : null,
      blocked: blockedParsed.success ? blockedParsed.data : null,
      peringatan: Array.isArray(raw.peringatan) ? raw.peringatan.filter((p): p is string => typeof p === "string") : [],
      asOf: typeof raw.asOf === "string" ? raw.asOf : null,
    };
  } catch {
    return null;
  }
}

// ---------- U-B4/U-B5 (D124-G): status sinkron LANGSUNG dari pipeline ----------
// parseSyncStatusLive membaca sync_status.json menjadi bentuk datar
// untuk action getSyncStatus (indikator berjalan U-B4 + ringkasan
// selesai menetap U-B5). Lenient: field hilang/rusak → null per field,
// bukan menggagalkan seluruh status. Alasan tingkat atas (untuk
// keadaan gagal/terblokir) = error, atau alasan blokir persisten,
// atau entri blokirGagal pertama — kegagalan tidak pernah diam.
export interface SyncStatusLiveParsed {
  tersedia: boolean;
  status: string | null;
  gate: string | null;
  syncId: number | null;
  trigger: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  countsNew: number | null;
  countsChanged: number | null;
  countsSame: number | null;
  error: string | null;
  alasan: string | null;
  peringatanCount: number;
}

export function parseSyncStatusLive(content: string): SyncStatusLiveParsed | null {
  try {
    const raw = JSON.parse(content) as Record<string, unknown>;
    const countsRaw = raw.counts != null && typeof raw.counts === "object" ? (raw.counts as Record<string, unknown>) : null;
    const blockedParsed = blockedStateShape.safeParse(raw.blocked);
    const blokirGagal = Array.isArray(raw.blokirGagal) ? raw.blokirGagal.filter((b): b is string => typeof b === "string") : [];
    const error = typeof raw.error === "string" && raw.error.length > 0 ? raw.error : null;
    return {
      tersedia: true,
      status: typeof raw.status === "string" ? raw.status : null,
      gate: typeof raw.gate === "string" ? raw.gate : null,
      syncId: typeof raw.syncId === "number" ? raw.syncId : null,
      trigger: typeof raw.trigger === "string" ? raw.trigger : null,
      startedAt: typeof raw.startedAt === "string" ? raw.startedAt : null,
      finishedAt: typeof raw.finishedAt === "string" ? raw.finishedAt : null,
      durationMs: typeof raw.durationMs === "number" ? raw.durationMs : null,
      countsNew: countsRaw && typeof countsRaw.new === "number" ? countsRaw.new : null,
      countsChanged: countsRaw && typeof countsRaw.changed === "number" ? countsRaw.changed : null,
      countsSame: countsRaw && typeof countsRaw.same === "number" ? countsRaw.same : null,
      error,
      alasan: error ?? (blockedParsed.success ? blockedParsed.data.reason : null) ?? blokirGagal[0] ?? null,
      peringatanCount: Array.isArray(raw.peringatan) ? raw.peringatan.filter((p): p is string => typeof p === "string").length : 0,
    };
  } catch {
    return null;
  }
}



export const SYNC_STATUS_KOSONG: SyncStatusLiveParsed = {
  tersedia: false, status: null, gate: null, syncId: null, trigger: null,
  startedAt: null, finishedAt: null, durationMs: null,
  countsNew: null, countsChanged: null, countsSame: null,
  error: null, alasan: null, peringatanCount: 0,
};

// Respons action muatHasilSinkron (tombol "Muat hasil" di laporan
// sinkron depan): keadaan eksplisit agar panel bisa memberi umpan balik
// yang jujur tanpa menebak — dimulai / sedang-berjalan / sudah-termut /
// tidak-ada / terblokir.
export const muatHasilResponse = z.object({
  ok: z.boolean(),
  keadaan: z.enum(["dimulai", "sedang-berjalan", "sudah-termut", "tidak-ada", "terblokir"]),
  syncId: z.number().nullable(),
  runId: z.string().nullable(),
  message: z.string(),
});

// ---------- Step 0.5b: fencing simpan (D24.3) ----------
// Bila saveSnapshotByRef dipanggil DENGAN runId, run itu harus masih aktif:
// ada di registry, berstatus "berjalan", dan TIDAK ditandai gagal oleh
// sweep. Run basi yang sudah digagalkan sweep tidak boleh menimpa snapshot
// yang lebih baru. checkRunFencing adalah KEPUTUSAN FENCING YANG SAMA yang
// menegakkan penolakan di action saveSnapshotByRef DAN yang dibuktikan tes
// W07b — satu logika, bukan salinan. Tanpa runId, fencing tidak berlaku
// (perilaku D11 lama).
export const FENCING_REASON = "run tidak aktif atau sudah ditandai gagal (fencing D24)";

export function checkRunFencing(runs: RunRecord[], runId: string): { ok: boolean; reason: string | null } {
  const run = runs.find((r) => r.id === runId);
  if (!run || run.status !== "berjalan" || run.sweepFailed === true) {
    return { ok: false, reason: FENCING_REASON };
  }
  return { ok: true, reason: null };
}

export function verifySaveByRefRequest(
  callerSyncId: number,
  exp: SyncStatusExpectation,
  fileSha256: string | null,
  fileBytes: number,
): { ok: boolean; reason: string | null } {
  if (exp.syncId == null || callerSyncId !== exp.syncId) {
    return { ok: false, reason: "syncId tidak cocok dengan sync_status.json" };
  }
  if (!exp.snapshotSha256) return { ok: false, reason: "sync_status.json tidak memuat snapshotSha256" };
  const hashVerdict = verifyPayloadHash(exp.snapshotSha256, fileSha256);
  if (!hashVerdict.ok) return hashVerdict;
  if (exp.snapshotBytes == null || fileBytes !== exp.snapshotBytes) {
    return { ok: false, reason: "ukuran tidak cocok" };
  }
  return { ok: true, reason: null };
}

// Mencatat satu percobaan simpan (berhasil atau ditolak) ke saveRecords
// Diagnostik; hanya 20 terakhir yang disimpan.
export async function recordSaveAttempt(ctx: Ctx, rec: Omit<SaveRecord, "at">): Promise<SaveRecord> {
  const diag = await readDiagnostics(ctx);
  const entry: SaveRecord = { at: new Date().toISOString(), ...rec };
  await writeDiagnostics(ctx, { saveRecords: [entry, ...diag.saveRecords].slice(0, 20) });
  return entry;
}

export async function startRun(ctx: Ctx, kind: RunRecord["kind"], label: string): Promise<RunRecord> {
  const diag = await readDiagnostics(ctx);
  const record: RunRecord = {
    id: `run-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    kind,
    label,
    status: "berjalan",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    message: null,
  };
  await writeDiagnostics(ctx, { runs: [record, ...diag.runs].slice(0, 20) });
  return record;
}

export async function finishRunRecord(ctx: Ctx, runId: string, status: "selesai" | "gagal", message: string | null, gateBlocked?: boolean): Promise<boolean> {
  const diag = await readDiagnostics(ctx);
  let found = false;
  const runs = diag.runs.map((r) => {
    if (r.id !== runId) return r;
    found = true;
    if (r.status !== "berjalan") return r;
    // Step 0.5b (D22): run yang berakhir dengan gerbang blokir ditandai
    // gateBlocked agar sweep tidak membuat retry otomatis untuknya.
    return { ...r, status, finishedAt: new Date().toISOString(), message, ...(gateBlocked ? { gateBlocked: true } : {}) };
  });
  if (found) {
    await writeDiagnostics(ctx, { runs });
    // Step 0.4 poin 4: retry yang berakhir gagal menyetel flag persisten
    // failedAfterRetry (badge merah); keberhasilan run sinkron membersihkannya.
    const run = runs.find((r) => r.id === runId);
    if (run && (run.kind === "refresh" || run.kind === "resync")) {
      if (status === "gagal" && run.retryOf) {
        await writeDiagnostics(ctx, { failedAfterRetry: { at: new Date().toISOString(), runId } });
      } else if (status === "selesai" && diag.failedAfterRetry) {
        await writeDiagnostics(ctx, { failedAfterRetry: null });
      }
    }
  }
  return found;
}

export function todayJakarta(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function newRunId(): string {
  return `run-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}
export { syncStatusLiveShape } from "./leaf";
