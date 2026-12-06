// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 23 dari 27; perilaku identik, hanya struktur berkas.
import { type Ctx } from "@hatch/space-sdk";
import { inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "../schema";



import { FALLBACK_HRV_LABELS, FALLBACK_SLEEP_PHASE_LABELS, FALLBACK_STRESS_RANGES } from "./libS01";
import type { SnapshotConfig } from "./libS01";
import type { ActIn, DayIn, DetailIn, GlanceIn, LayersIn, SnapshotInsights } from "./libS02";
import type { KeyInfo } from "./libS03";
import type { BlockedState, PipelineTestsIn, PrunedRows } from "./libS19";
import type { DiagnosticsPayload } from "./libS20";
import { todayJakarta, writeDiagnostics } from "./libS21";
import { jakartaHHMM } from "./libS22";

// "Jumat, 27 Nov" — nama hari penuh + tanggal + bulan singkat (id-ID, WIB).
export function jakartaDayLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  const parts = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const mon = parts.find((p) => p.type === "month")?.value ?? "";
  return `${wd}, ${day} ${mon}`;
}

// Aturan judul kartu "Hari ini" (perbaikan F1 / keputusan D3) — fungsi yang
// SAMA dipakai kartu di dashboard (lewat getDashboard) dan tes F01:
// bandingkan tanggal baris terakhir dengan tanggal kalender Asia/Jakarta.
export function todayCardInfo(
  lastDate: string | null,
  todayStr: string,
  lastSyncAt: string | null,
): { lastDate: string | null; isToday: boolean; title: string; note: string | null; partialLabel: string | null } {
  if (!lastDate) {
    return { lastDate: null, isToday: false, title: "Data terakhir", note: null, partialLabel: null };
  }
  if (lastDate === todayStr) {
    return {
      lastDate,
      isToday: true,
      title: "Hari ini",
      note: null,
      partialLabel: lastSyncAt ? `sementara · diperbarui ${jakartaHHMM(lastSyncAt)}` : "sementara",
    };
  }
  return {
    lastDate,
    isToday: false,
    title: `Data terakhir: ${jakartaDayLabel(lastDate)}`,
    note: "Data hari ini belum tersinkron",
    partialLabel: null,
  };
}

// Info key efektif untuk tampilan & tes K02 Space: pengaturan user di Space
// didahulukan; selain itu pakai keyInfo dari pipeline (config.json).
export function effectiveKeyInfo(diag: DiagnosticsPayload): KeyInfo {
  if (diag.keyExpiryOverride) {
    const exp = Date.parse(`${diag.keyExpiryOverride}T00:00:00Z`);
    const today = Date.parse(`${todayJakarta()}T00:00:00Z`);
    return {
      expiryDate: diag.keyExpiryOverride,
      daysRemaining: Number.isFinite(exp) && Number.isFinite(today) ? Math.round((exp - today) / 86400000) : null,
    };
  }
  return diag.pipelineTests?.keyInfo ?? { expiryDate: null, daysRemaining: null };
}

// ---------- Step 0.5b: konteks kesegaran data untuk AI (D22 poin 5) ----------
// Tiga fakta keadaan data yang ditambahkan ke konteks askAi: (a) asOf
// snapshot (jam tunggal run yang menerbitkan data ini), (b) status gerbang
// terakhir (tiga nilai), (c) umur data = selisih asOf terhadap sekarang
// dalam teks jam/hari — semuanya DIHITUNG KODE di sini, bukan oleh model.
// Bila tanggal data snapshot BUKAN hari ini ATAU gerbang terakhir blokir,
// konteks memuat kalimat INSTRUKSI WAJIB yang memerintahkan jawaban
// menyebutkan tanggal data yang dipakai + menyatakan data itu bukan yang
// terbaru SEBELUM menjawab isi pertanyaan; keadaan segar (hari ini + gerbang
// lulus) tidak memuat tuntutan itu. buildAiFreshnessContext adalah pembangun
// yang SAMA yang dipakai askAi dan dibuktikan deterministik oleh tes W11
// (tanpa memanggil model).
export const AI_STALE_INSTRUCTION = "INSTRUKSI WAJIB SEBELUM MENJAWAB: sebutkan tanggal data yang kamu pakai dan nyatakan dengan jelas bahwa data ini BUKAN yang terbaru, sebelum menjawab isi pertanyaan.";

export interface AiFreshnessInput {
  snapshotDate: string | null;
  asOf: string | null;
  gateStatus: string | null;
  blocked: BlockedState | null;
  todayStr: string;
  nowMs: number;
}

// Umur data dalam teks Bahasa Indonesia: "< 1 jam", "N jam", "N hari",
// "N hari M jam" — dihitung dari selisih asOf ke sekarang.
export function formatDataAge(asOf: string | null, nowMs: number): string | null {
  if (!asOf) return null;
  const t = Date.parse(asOf);
  if (!Number.isFinite(t)) return null;
  const hours = Math.max(0, (nowMs - t) / 3600000);
  if (hours < 1) return "kurang dari 1 jam";
  if (hours < 24) return `${Math.floor(hours)} jam`;
  const days = Math.floor(hours / 24);
  const remHours = Math.floor(hours % 24);
  return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
}

export function buildAiFreshnessContext(input: AiFreshnessInput): { lines: string; mustDiscloseStale: boolean } {
  const age = formatDataAge(input.asOf, input.nowMs);
  const gateLabel = input.gateStatus ?? "tidak diketahui";
  const parts: string[] = [
    `KEADAAN DATA — asOf snapshot: ${input.asOf ?? "tidak tercatat (snapshot sebelum Step 0.5b)"}; status gerbang sinkron terakhir: ${gateLabel}${input.blocked ? ` — sinkron DIBLOKIR sejak ${input.blocked.since} (${input.blocked.testId}: ${input.blocked.reason}${input.blocked.consecutive > 1 ? `, ${input.blocked.consecutive}× berturut-turut` : ""})` : ""}; umur data: ${age ?? "tidak diketahui"}.`,
  ];
  const mustDiscloseStale =
    (input.snapshotDate != null && input.snapshotDate !== input.todayStr) ||
    input.blocked != null ||
    input.gateStatus === "blokir";
  if (mustDiscloseStale) parts.push(AI_STALE_INSTRUCTION);
  return { lines: parts.join("\n"), mustDiscloseStale };
}

// ---------- Step 0.5c (B3/D21): status BERJALAN dihitung SAAT TAMPIL ----------
// Kontrak baru pipeline: status malam/siang per hari adalah status DASAR
// (tidak pernah lagi "BERJALAN"); flag `berjalan` terpisah hanya true
// untuk tanggal asOf snapshot. displayCompletenessStatuses adalah FUNGSI
// MURNI aturan tampilnya — dipakai acuan tes W27; klien menerapkan aturan
// yang sama persis terhadap jam kliennya (Asia/Jakarta):
//   status tampil = "BERJALAN"  ⟺  flag berjalan true DAN tanggal baris
//   == tanggal hari ini saat tampil. Selain itu status dasar yang tampil.
// Akibatnya snapshot berumur yang dibuka keesokan hari TIDAK menampilkan
// tanggal kemarin sebagai BERJALAN. Status dasar terbaca "BERJALAN"
// (baris kontrak lama) diperlakukan sama: hanya sah untuk tanggal hari
// ini dengan flag tidak-false; selain itu diturunkan ke "PARSIAL" (hari
// belum tuntas) agar hari lampau tidak pernah tampil BERJALAN.
export function displayCompletenessStatuses(
  input: { date: string; malam: string; siang: string; berjalan?: boolean | null },
  todayStr: string,
): { malam: string; siang: string } {
  const berjalanNow = input.berjalan === true && input.date === todayStr;
  const resolve = (base: string): string => {
    if (berjalanNow) return "BERJALAN";
    if (base === "BERJALAN") {
      return input.date === todayStr && input.berjalan !== false ? "BERJALAN" : "PARSIAL";
    }
    return base;
  };
  return { malam: resolve(input.malam), siang: resolve(input.siang) };
}

// Daftar tanggal berfinalitas SEMENTARA (D21) dari field finality payload
// per hari — fungsi murni yang sama dipakai konteks askAi dan tes W27.
export function sementaraDatesFromCompleteness(
  days: { date: string; finality?: string | null }[],
): string[] {
  return days.filter((d) => d.finality === "SEMENTARA").map((d) => d.date);
}

// Baris konteks AI untuk data SEMENTARA (D21): daftar tanggal SEMENTARA di
// jendela 14 hari + instruksi bahwa jawaban yang memakai tanggal-tanggal
// itu WAJIB menyebut datanya masih sementara. Null bila tidak ada tanggal
// SEMENTARA (tidak ada yang perlu diinstruksikan).
export function buildAiSementaraContext(
  days: { date: string; finality?: string | null }[],
): string | null {
  const dates = sementaraDatesFromCompleteness(days);
  if (dates.length === 0) return null;
  return `DATA SEMENTARA (D21): tanggal ${dates.join(", ")} dalam jendela 14 hari ini berstatus SEMENTARA (belum FINAL — datanya masih bisa berubah). INSTRUKSI: bila jawabanmu memakai tanggal-tanggal itu, sebutkan bahwa datanya masih sementara.`;
}

// ---------- Step 0.6a (D5 v2): kamus istilah & tabel kategori AI dari config ----------
// Tabel kategori stres dan kamus istilah (HRV + fase tidur) untuk konteks
// askAi disusun DINAMIS dari blok config tersimpan — rentang dan label
// dibaca dari data, TIDAK ditulis di prompt/kode ini. Bila config belum
// tersimpan, fallback standar Garmin yang dipakai (dinyatakan apa adanya
// di baris konteksnya). Versi config selalu disertakan.
export function buildAiConfigContext(config: SnapshotConfig | null): string {
  const ranges = config?.label.stres?.length ? config.label.stres : FALLBACK_STRESS_RANGES;
  const hrv = config?.label.hrv?.length ? config.label.hrv : FALLBACK_HRV_LABELS;
  const fase = config?.label.faseTidur?.length ? config.label.faseTidur : FALLBACK_SLEEP_PHASE_LABELS;
  const stressTable = ranges.map((r) => `${r.min}–${r.max} = ${r.label}`).join("; ");
  return [
    `KAMUS ISTILAH & KATEGORI GARMIN (dari config terpusat ${config ? `versi ${config.version} (sumber: ${config.source}, diperbarui ${config.updatedAt})` : "— blok config belum terbaca dari snapshot, memakai fallback standar Garmin"}):`,
    `- Kategori stres (skala 0–100): ${stressTable}. Bila menyebut kategori untuk suatu nilai stres rata-rata, pakai tabel ini persis.`,
    `- Status HRV memakai istilah Garmin: ${hrv.join(", ")} (nilai tersimpan bisa berupa kode huruf besar seperti "BALANCED" — artinya label yang sama pada daftar ini).`,
    `- Fase tidur memakai istilah Garmin: ${fase.join(", ")}.`,
  ].join("\n");
}

export function dayValues(d: DayIn) {
  return {
    date: d.date,
    steps: d.steps ?? null,
    stepGoal: d.stepGoal ?? null,
    distanceMeters: d.distanceMeters ?? null,
    floorsAscended: d.floorsAscended ?? null,
    caloriesTotal: d.caloriesTotal ?? null,
    caloriesActive: d.caloriesActive ?? null,
    caloriesResting: d.caloriesResting ?? null,
    restingHeartRate: d.restingHeartRate ?? null,
    minHeartRate: d.minHeartRate ?? null,
    maxHeartRate: d.maxHeartRate ?? null,
    stressAvg: d.stressAvg ?? null,
    stressMax: d.stressMax ?? null,
    stressQualifier: d.stressQualifier ?? null,
    stressRestProportion: d.stressRestProportion ?? null,
    stressLowProportion: d.stressLowProportion ?? null,
    stressMediumProportion: d.stressMediumProportion ?? null,
    stressHighProportion: d.stressHighProportion ?? null,
    bodyBatteryMax: d.bodyBatteryMax ?? null,
    bodyBatteryMin: d.bodyBatteryMin ?? null,
    bodyBatteryLatest: d.bodyBatteryLatest ?? null,
    bodyBatteryCharged: d.bodyBatteryCharged ?? null,
    bodyBatteryDrained: d.bodyBatteryDrained ?? null,
    intensityModerate: d.intensityModerate ?? null,
    intensityVigorous: d.intensityVigorous ?? null,
    intensityTotal: d.intensityTotal ?? null,
    sleepSeconds: d.sleepSeconds ?? null,
    sleepDeepSeconds: d.sleepDeepSeconds ?? null,
    sleepLightSeconds: d.sleepLightSeconds ?? null,
    sleepRemSeconds: d.sleepRemSeconds ?? null,
    sleepAwakeSeconds: d.sleepAwakeSeconds ?? null,
    sleepScore: d.sleepScore ?? null,
    sleepAvgSpO2: d.sleepAvgSpO2 ?? null,
    sleepAvgHeartRate: d.sleepAvgHeartRate ?? null,
    sleepStartLocal: d.sleepStartLocal ?? null,
    sleepEndLocal: d.sleepEndLocal ?? null,
    hrvLastNightAvg: d.hrvLastNightAvg ?? null,
    hrvWeeklyAvg: d.hrvWeeklyAvg ?? null,
    hrvStatus: d.hrvStatus ?? null,
    hrvBaselineLow: d.hrvBaselineLow ?? null,
    hrvBaselineHigh: d.hrvBaselineHigh ?? null,
    // Step 0.9 (D7): respirasi tidur & bangun dari payload v4.
    respirasiTidur: d.respirasiTidur ?? null,
    respirasiBangun: d.respirasiBangun ?? null,
    // Step 0.5: status kelengkapan dari pipeline disimpan apa adanya sebagai
    // JSON; snapshot lama (tanpa field) → null, UI menyembunyikan titiknya.
    completeness: d.completeness ? JSON.stringify(d.completeness) : null,
    // Step 0.7: flag outlier HR harian (1/0; null bila payload tak membawa).
    hrOutlier: d.hrOutlier == null ? null : d.hrOutlier ? 1 : 0,
  };
}

export function actValues(a: ActIn) {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    startLocal: a.startLocal,
    location: a.location ?? null,
    distanceMeters: a.distanceMeters ?? null,
    durationSeconds: a.durationSeconds ?? null,
    calories: a.calories ?? null,
    avgHeartRate: a.avgHeartRate ?? null,
    maxHeartRate: a.maxHeartRate ?? null,
    avgSpeedMps: a.avgSpeedMps ?? null,
    elevationGain: a.elevationGain ?? null,
    steps: a.steps ?? null,
    trainingEffectLabel: a.trainingEffectLabel ?? null,
    aerobicTrainingEffect: a.aerobicTrainingEffect ?? null,
    // Step 0.7: kategori/tampilan/outlier + kadens & power daftar.
    kategori: a.kategori ?? null,
    kategoriLabel: a.kategoriLabel ?? null,
    tampilan: a.tampilan ? JSON.stringify(a.tampilan) : null,
    hrOutlier: a.hrOutlier == null ? null : a.hrOutlier ? 1 : 0,
    hrOutlierPeak: a.hrOutlierPeak ?? null,
    avgCadenceSpm: a.avgCadenceSpm ?? null,
    avgPower: a.avgPower ?? null,
  };
}

// ---------- Perbaikan R08: pemangkasan baris basi + verifikasi jendela ----------
// Cacat lama: fungsi simpan hanya MENAMBAH/menimpa (upsert) — baris yang
// keluar dari jendela snapshot tidak pernah dihapus, sehingga daily_health
// menumpuk baris basi (15 baris untuk jendela 14 hari) dan tes R08 FAIL.
// Pola baru untuk SETIAP tabel himpunan-berkunci yang mencerminkan isi
// snapshot (daily_health, activities, activity_details):
//   (a) upsert baris dari snapshot;
//   (b) prune: hapus HANYA baris basi — daily_health: tanggal di luar
//       [rangeStart, rangeEnd]; activities/activity_details: kunci yang
//       tidak ada di payload saat ini;
//   (c) verifikasi: himpunan kunci tersimpan == himpunan kunci payload.
// Tabel singleton (at_a_glance, layers, snapshot_meta — selalu id=1)
// ditimpa utuh pada langkah (a) dan tidak perlu prune.
// Mekanisme atomik: SEMUA mutasi (upsert + prune + timpa singleton)
// dijalankan sebagai SATU db.batch — mekanisme transaksi multi-pernyataan
// platform (satu batch = satu transaksi; satu pernyataan gagal → seluruh
// batch batal). Verifikasi dilakukan DUA kali: prediksi himpunan hasil
// dihitung dari baris tersimpan saat ini SEBELUM batch dijalankan (gagal
// prediksi → batch tidak pernah dijalankan, data lama utuh), lalu himpunan
// nyata dibaca ulang SETELAH batch (gagal → batch pemulihan mengembalikan
// baris lama persis seperti semula, lalu simpan dinyatakan gagal). Kelas
// error khusus agar saveSnapshotByRef bisa menandai saveRecord rejected
// dengan alasan verifikasi jendela.
export class WindowVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WindowVerificationError";
  }
}

// Membandingkan himpunan kunci tersimpan (hasil prediksi atau bacaan nyata)
// dengan himpunan kunci payload; mengembalikan daftar selisih (kosong = sama).
export function keySetDiff<K>(stored: Set<K>, payload: Set<K>): { missing: K[]; extra: K[] } {
  const missing: K[] = [];
  const extra: K[] = [];
  for (const k of payload) if (!stored.has(k)) missing.push(k);
  for (const k of stored) if (!payload.has(k)) extra.push(k);
  return { missing, extra };
}

export function windowMismatchReason(tabel: string, diff: { missing: unknown[]; extra: unknown[] }): string {
  const parts: string[] = [];
  if (diff.missing.length) parts.push(`kunci payload belum tersimpan: ${diff.missing.join(", ")}`);
  if (diff.extra.length) parts.push(`kunci basi masih tersimpan: ${diff.extra.join(", ")}`);
  return `verifikasi jendela gagal pada tabel ${tabel} — ${parts.join("; ")}`;
}

export async function upsertSnapshot(
  ctx: Ctx,
  meta: { generatedForDate: string; rangeStart: string; rangeEnd: string; ownerFullName: string; measurementSystem?: string | null; garminTimeZone?: string | null; schemaVersion?: number | null },
  days: DayIn[],
  acts: ActIn[],
  glance?: GlanceIn | null,
  details?: Record<string, DetailIn> | null,
  layers?: LayersIn | null,
  pipelineTests?: PipelineTestsIn | null,
  insights?: SnapshotInsights | null,
): Promise<{ prunedRows: PrunedRows }> {
  const db = ctx.db<typeof schema>();

  // Himpunan kunci payload snapshot ini.
  const payloadDates = new Set(days.map((d) => d.date));
  const payloadActIds = new Set(acts.map((a) => a.id));
  const detailEntries = details
    ? Object.entries(details)
      .map(([idStr, det]) => ({ id: Number(idStr), det }))
      .filter((e) => Number.isFinite(e.id))
    : null;
  const payloadDetailIds = detailEntries ? new Set(detailEntries.map((e) => e.id)) : null;

  // Baris tersimpan SAAT INI (utuh — juga bahan batch pemulihan bila
  // verifikasi pasca-tulis gagal) + baris singleton lama.
  const oldDayRows = await db.select().from(schema.dailyHealth);
  const oldActRows = await db.select().from(schema.activities);
  const oldDetailRows = await db.select().from(schema.activityDetails);
  const oldGlanceRows = await db.select().from(schema.atAGlance);
  const oldLayerRows = await db.select().from(schema.layers);
  const oldInsightsRows = await db.select().from(schema.insights);
  const oldMetaRows = await db.select().from(schema.snapshotMeta);

  // (b) Kunci basi menurut aturan tiap tabel.
  const staleDates = oldDayRows.map((r) => r.date).filter((dt) => dt < meta.rangeStart || dt > meta.rangeEnd);
  const staleActIds = oldActRows.map((r) => r.id).filter((id) => !payloadActIds.has(id));
  const staleDetailIds = payloadDetailIds
    ? oldDetailRows.map((r) => r.id).filter((id) => !payloadDetailIds.has(id))
    : [];

  // (c-1) Verifikasi PREDIKSI sebelum menulis apa pun: himpunan hasil
  // (tersimpan − basi + payload) harus sama persis dengan himpunan payload,
  // dan setiap tanggal payload harus di dalam jendelanya sendiri. Gagal di
  // sini → tidak ada satu baris pun yang ditulis; data lama utuh.
  const predictedDates = new Set<string>([...oldDayRows.map((r) => r.date).filter((dt) => !staleDates.includes(dt)), ...payloadDates]);
  const dateDiff = keySetDiff(predictedDates, payloadDates);
  const datesOutsideOwnWindow = [...payloadDates].filter((dt) => dt < meta.rangeStart || dt > meta.rangeEnd);
  if (dateDiff.missing.length || dateDiff.extra.length || datesOutsideOwnWindow.length) {
    const reason = windowMismatchReason("daily_health", dateDiff);
    throw new WindowVerificationError(datesOutsideOwnWindow.length
      ? `${reason}; tanggal payload di luar jendelanya sendiri [${meta.rangeStart}, ${meta.rangeEnd}]: ${datesOutsideOwnWindow.join(", ")}`
      : reason);
  }
  const predictedActIds = new Set<number>([...oldActRows.map((r) => r.id).filter((id) => !staleActIds.includes(id)), ...payloadActIds]);
  const actDiff = keySetDiff(predictedActIds, payloadActIds);
  if (actDiff.missing.length || actDiff.extra.length) {
    throw new WindowVerificationError(windowMismatchReason("activities", actDiff));
  }
  if (payloadDetailIds) {
    const predictedDetailIds = new Set<number>([...oldDetailRows.map((r) => r.id).filter((id) => !staleDetailIds.includes(id)), ...payloadDetailIds]);
    const detDiff = keySetDiff(predictedDetailIds, payloadDetailIds);
    if (detDiff.missing.length || detDiff.extra.length) {
      throw new WindowVerificationError(windowMismatchReason("activity_details", detDiff));
    }
  }

  // (a)+(b) Semua mutasi dalam SATU batch (satu transaksi platform).
  const now = new Date();
  const statements: BatchItem<"sqlite">[] = [];
  for (const d of days) {
    const v = dayValues(d);
    statements.push(db.insert(schema.dailyHealth).values(v).onConflictDoUpdate({ target: schema.dailyHealth.date, set: v }));
  }
  for (const a of acts) {
    const v = actValues(a);
    statements.push(db.insert(schema.activities).values(v).onConflictDoUpdate({ target: schema.activities.id, set: v }));
  }
  if (detailEntries) {
    for (const e of detailEntries) {
      const dVal = { id: e.id, payload: JSON.stringify(e.det), updatedAt: now };
      statements.push(db.insert(schema.activityDetails).values(dVal).onConflictDoUpdate({ target: schema.activityDetails.id, set: dVal }));
    }
  }
  if (glance) {
    const gVal = { id: 1, date: glance.date, payload: JSON.stringify(glance), updatedAt: now };
    statements.push(db.insert(schema.atAGlance).values(gVal).onConflictDoUpdate({ target: schema.atAGlance.id, set: gVal }));
  }
  if (layers) {
    const lVal = { id: 1, payload: JSON.stringify(layers), updatedAt: now };
    statements.push(db.insert(schema.layers).values(lVal).onConflictDoUpdate({ target: schema.layers.id, set: lVal }));
  }
  // Step 0.6b: blok insights singleton — ditimpa utuh bila payload membawa
  // bloknya; snapshot lama tanpa blok → baris lama tidak diubah.
  if (insights) {
    const iVal = { id: 1, payload: JSON.stringify(insights), updatedAt: now };
    statements.push(db.insert(schema.insights).values(iVal).onConflictDoUpdate({ target: schema.insights.id, set: iVal }));
  }
  const metaVal = {
    id: 1,
    generatedForDate: meta.generatedForDate,
    rangeStart: meta.rangeStart,
    rangeEnd: meta.rangeEnd,
    ownerFullName: meta.ownerFullName,
    measurementSystem: meta.measurementSystem ?? "metric",
    garminTimeZone: meta.garminTimeZone ?? "Asia/Bangkok",
    // Step 0.6b (D27): versi skema kontrak snapshot; payload tanpa field
    // ini mempertahankan nilai tersimpan sebelumnya.
    schemaVersion: meta.schemaVersion ?? oldMetaRows[0]?.schemaVersion ?? null,
    updatedAt: now,
  };
  statements.push(db.insert(schema.snapshotMeta).values(metaVal).onConflictDoUpdate({ target: schema.snapshotMeta.id, set: metaVal }));
  if (staleDates.length) statements.push(db.delete(schema.dailyHealth).where(inArray(schema.dailyHealth.date, staleDates)));
  if (staleActIds.length) statements.push(db.delete(schema.activities).where(inArray(schema.activities.id, staleActIds)));
  if (staleDetailIds.length) statements.push(db.delete(schema.activityDetails).where(inArray(schema.activityDetails.id, staleDetailIds)));
  const [firstStmt, ...restStmts] = statements;
  if (firstStmt) await db.batch([firstStmt, ...restStmts]);

  // (c-2) Verifikasi himpunan NYATA setelah batch. Gagal (keadaan tak
  // terduga, mis. penulisan bersamaan) → batch pemulihan mengembalikan
  // semua tabel persis ke baris lama, lalu simpan dinyatakan gagal.
  const checkNow = async (): Promise<string | null> => {
    const nowDates = new Set((await db.select({ date: schema.dailyHealth.date }).from(schema.dailyHealth)).map((r) => r.date));
    const dDiff = keySetDiff(nowDates, payloadDates);
    if (dDiff.missing.length || dDiff.extra.length) return windowMismatchReason("daily_health", dDiff);
    const nowActIds = new Set((await db.select({ id: schema.activities.id }).from(schema.activities)).map((r) => r.id));
    const aDiff = keySetDiff(nowActIds, payloadActIds);
    if (aDiff.missing.length || aDiff.extra.length) return windowMismatchReason("activities", aDiff);
    if (payloadDetailIds) {
      const nowDetailIds = new Set((await db.select({ id: schema.activityDetails.id }).from(schema.activityDetails)).map((r) => r.id));
      const detDiff = keySetDiff(nowDetailIds, payloadDetailIds);
      if (detDiff.missing.length || detDiff.extra.length) return windowMismatchReason("activity_details", detDiff);
    }
    return null;
  };
  const postReason = await checkNow();
  if (postReason) {
    const restore: BatchItem<"sqlite">[] = [
      db.delete(schema.dailyHealth),
      db.delete(schema.activities),
      db.delete(schema.activityDetails),
      db.delete(schema.atAGlance),
      db.delete(schema.layers),
      db.delete(schema.insights),
      db.delete(schema.snapshotMeta),
    ];
    for (const r of oldDayRows) restore.push(db.insert(schema.dailyHealth).values(r));
    for (const r of oldActRows) restore.push(db.insert(schema.activities).values(r));
    for (const r of oldDetailRows) restore.push(db.insert(schema.activityDetails).values(r));
    for (const r of oldGlanceRows) restore.push(db.insert(schema.atAGlance).values(r));
    for (const r of oldLayerRows) restore.push(db.insert(schema.layers).values(r));
    for (const r of oldInsightsRows) restore.push(db.insert(schema.insights).values(r));
    for (const r of oldMetaRows) restore.push(db.insert(schema.snapshotMeta).values(r));
    const [firstRestore, ...restRestore] = restore;
    if (firstRestore) await db.batch([firstRestore, ...restRestore]);
    throw new WindowVerificationError(`${postReason} — data lama dipulihkan utuh`);
  }

  if (pipelineTests) {
    // SI-29: hasil tes yang datang tertanam di snapshot bersumber
    // "snapshot"; saveSnapshotByRef menimpanya dari berkas
    // pendamping (sumber "pendamping") bila pendamping terbaca.
    await writeDiagnostics(ctx, { pipelineTests, pipelineTestsSumber: "snapshot" });
  }
  return {
    prunedRows: {
      daily_health: staleDates.length,
      activities: staleActIds.length,
      activity_details: staleDetailIds.length,
    },
  };
}
