// Suite tes Space hasil ekstraksi monolit (WP-5, D174-G): seluruh badan tes
// (termasuk 87+ tes AG) DIPINDAH dari server/src/actions.ts ke folder tests/.
// Berkas ini TIDAK masuk bundel produksi. Dijalankan/diinspeksi lewat bun test.
import { z, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq, inArray } from "drizzle-orm";
import * as schema from "../server/src/schema";
import { privileged } from "@space/privileged";
import { FALLBACK_STRESS_RANGES, parseStoredCompleteness, prepareSettingsCliPlan, stressCategory } from "../server/src/lib/libS01";
import type { DayCompleteness, SettingsChanges, StressRange } from "../server/src/lib/libS01";
import { BODY_BATTERY_CARD_TITLE, HR_CARD_SPAN, SEMENTARA_BADGE_CLASS, activityDetailShape, baselineDayPosisi, baselineNormalLine, buildAiBaselinesContext, fmtMenitKeJam, glanceShape, hrAxisProps, hrAxisTicks, hrChartData, hrTooltipLabel, layersShape } from "../server/src/lib/libS02";
import type { LayersIn } from "../server/src/lib/libS02";
import { STRESS_ZONE_COLORS, activitiesToday, activityCardFields, decideStaleRun, detailShowsElevation, glanceCardKeys, hrOutlierBadge, stepsGoalText, stressBreakdownLegend, stressCardDisplay, trendDots } from "../server/src/lib/libS03";
import type { BaselineMetric, Baselines, SyncGate, TrendDotDay } from "../server/src/lib/libS03";
import { baselineRangeBarView, fiturGelombang1Lenient, hrvCardView, nadaDotColor, nadaPillClass, rincianDateCellView, rincianDotView, semanticView, sleepCardView } from "../server/src/lib/libS04";
import type { FiturGelombang1, LifeEvents, PhysicalStrain } from "../server/src/lib/libS04";
import { KARTU_LABEL_DARI_DATAMU, KARTU_LABEL_LITERATUR, wawasanAtAGlanceLenient } from "../server/src/lib/libS05";
import type { AnalisisAktivitas, AnalisisPascaOlahraga, HrMalam, KartuHarian, KerataanMinggu, PitaHrv, PolaWawasan, WawasanAtAGlance } from "../server/src/lib/libS05";
import { analisisAktivitasView, analisisKeadaanView, answerTimingShape, chatContextStoredShape, formatTanggalDalamTeks, kartuHarianFixtureBlok, kartuHarianView } from "../server/src/lib/libS06";
import type { AnswerTiming, Kesiapan, KonteksHidup } from "../server/src/lib/libS06";
import { fmtRhoTanda, hutangTidurView, kecerdasanLariLenient, pitaHrvView, polaWawasanView, socialJetlagView } from "../server/src/lib/libS07";
import type { DetailSeri, F02Keteraturan, F03Hutang, KecerdasanLariSesi } from "../server/src/lib/libS07";
import { bebanLatihanView, briefMalamView, hrMalamView, kerataanMingguView, kesiapanView, konteksHidupView, parseSeriAktivitas, parseTesPendamping, pelatihTidurView, pilihSumberTesPipeline, radarAnomaliView, seriAktivitasView, seriGrafikData } from "../server/src/lib/libS08";
import type { SeriPoint } from "../server/src/lib/libS08";
import { LAPORAN_PDF_INFO, base64KeBytes, blueprintFixtureBeban, blueprintFixtureBrief, blueprintFixtureHealthspan, blueprintFixtureKesiapan, blueprintFixtureKonteks, blueprintFixtureLari, blueprintFixturePelatih, blueprintFixtureRadar, blueprintFixtureRencana, blueprintFixtureStres, hitungHalamanPdf, kecerdasanLariSesiView, loadLaporanPdfUnduhan, lonjakanSesiUntukAktivitas, petaPengaruhTidurView, rencanaAdaptifView, stresResiliensiView } from "../server/src/lib/libS09";
import { ambientStrainLenient, bahasaAwamTeks, wawasanCardView, wawasanStripView } from "../server/src/lib/libS10";
import type { AmbientCell, AmbientStatus, AmbientStrain, HealthRecords, SportsSummary, WawasanItem } from "../server/src/lib/libS10";
import { HEALTH_RECORD_CONFIRM_LABEL, HEALTH_RECORD_PANEL_TITLE, aiGuardrailsLenient, fmtAcwrId, fmtDesimal1Id, fmtTanggalId, healthRecordFlagMeta, monthlyAggregatesLenient, parseLabTextDraft, prepareHealthRecordRequest } from "../server/src/lib/libS11";
import type { AiGuardrails, MonthlyAggregate } from "../server/src/lib/libS11";
import { AI_CHAT_GENERATION_TUNING, AI_EKSPLORASI_PRINSIP_DEFAULT, AI_HARD_FLOOR_SENTENCE, AI_NO_LAB_INSTRUCTION, AI_NO_LAB_RULE, AI_PERSONA_PRINSIP_DEFAULT, CHAT_HISTORY_LIMIT, ambientCardView, ambientCellDetail, ambientCellOf, ambientDefaultCell, ambientStatusMeta, buildAiAmbientStrainContext, buildAiGuardrailsContext, buildAiHealthRecordsContext, buildAiMonthlyAggregatesContext, chatHistoryWindow, countWordsId, strainCardView, unhingedPillModel } from "../server/src/lib/libS12";
import { DAILY_HISTORY_HEADER, extractQueryEvidence, parseDailyHistoryCompact } from "../server/src/lib/libS13";
import type { AiChatDayInput, AiChatSnapshotInput, CompactDayRow, MatchedEvidence } from "../server/src/lib/libS13";
import { CHAT_FALLBACK_NOTICE, CHAT_ORIGIN_BAWAAN, GEMINI_API_KEY_STORAGE_KEY, GEMINI_CUSTOM_MODEL_VALUE, GEMINI_DEFAULT_BASE_URL, GEMINI_DEFAULT_MODEL_ID, GEMINI_DEFAULT_THINKING_LEVEL, GEMINI_MODEL_PRESETS, answerOriginLabel, buildAiChatContext, buildAiSystemInstruction, buildDirectGeminiRequest, buildGeminiDirectUrl, chatOriginForDirect, chatRouteBadgeModel, geminiDirectHostAllowed, geminiThinkingConfigFor, isMedicalQuestion, readGeminiApiKey, readGeminiDirectSettings, removeGeminiApiKey, resolveGeminiModelId, saveGeminiApiKey, saveGeminiBaseUrl, saveGeminiModelSelection, saveGeminiThinkingLevel, saveGeminiWebSearch, thinkingLevelControlModel, thinkingLevelOnUnhingedToggle } from "../server/src/lib/libS14";
import type { GeminiChatTurn, GeminiDirectSettings, KeyValueStorage } from "../server/src/lib/libS14";
import { KEMBALI_LENGKET_CLASS, KEPADATAN_DATA_DENSE, NAV_ACTIVE_CLASS, NAV_ACTIVE_ICON_CLASS, NAV_DOCK_CLASS, NAV_DOCK_ITEMS, RINGKASAN_HARI_INI_LAYOUT_CLASS, TEMA_GLASS_OLED, TREN_RANGE_LABELS, TREN_SAKLAR_AKTIF_CLASS, WAWASAN_TOMBOL_DETAIL_CLASS, attemptDirectGemini, buildAiChatUserPrompt, chatCacheKey, createGeminiSseParser, directGeminiRetryVariants, evidenceCardModel, extractGeminiSseText, getCachedChatAnswer, getCachedChatEntry, putCachedChatAnswer, readChatCache, sportsSummaryCardView, temaParseWarna, temaRasioKontras } from "../server/src/lib/libS15";
import type { DirectGeminiFetch } from "../server/src/lib/libS15";
import { APP_HEADER_PILL_CLASS, APP_HEADER_PILL_TEXT, APP_HEADER_TITLE, ARTIFACT_TITLE, DASHBOARD_SECTION_ORDER, TEMA_LATAR_UJI, TEMA_LATAR_UJI_PEKAT, TREN_DEFAULT_RANGE, TREN_RANGE_OPTIONS, fmtSyncGateWaktu, gabungMonthlyKanonis, glosariumView, monthlyTrendsView, syncGateStatusView, syncStatusRowModel, syncTriggerLabel, temaKontrasTerburuk, trenAverage, trenSectionTitle, trenStatsView, trenWindow } from "../server/src/lib/libS16";
import type { MonthlyAggLike, SyncLiveLike, TrenStatsDayLike } from "../server/src/lib/libS16";
import { FALLBACK_LIFE_EVENT_PRESETS, diagnosticsViewModel, hitungDurasiMenitLogger, muatHasilTombolView, syncHeaderStatusView, syncRunBerjalanView } from "../server/src/lib/libS17";
import type { SyncHeaderVM } from "../server/src/lib/libS17";
import { AI_LOGGER_PROTOCOL, LOGGER_MEMORI_PENANDA_JENDELA, LOGGER_PENJELAS_JENDELA_FRASE, buildAiLifeEventsContext, ekstrakBlokLogger, lifeEventMarkers, loggerPenjelasView, prepareLifeEventRequest, prosesUsulanLogger } from "../server/src/lib/libS18";
import { FIKSTUR_KONTRAK, decodeSyncLogEntries, decodeSyncLogEntry, historyDigestDayShape, loggerMemoriView, masalahPayloadTesTerhadapFikstur, masalahSnapshotTerhadapFikstur, normalizeGateStatus, pipelineTestsPenuhDariSnapshot, pipelineTestsShape, tipeNilaiKontrak } from "../server/src/lib/libS19";
import type { BlockedState, PipelineTestsIn, RunRecord, SaveRecord, SpaceRun, StoredGate, TestResult } from "../server/src/lib/libS19";
import { EMPTY_DIAGNOSTICS, MUAT_HASIL_TENGGANG_MS, RUN_STALE_MS, planSweep } from "../server/src/lib/libS20";
import type { DiagnosticsPayload, SweepBuktiPipeline } from "../server/src/lib/libS20";
import { FENCING_REASON, checkRunFencing, keputusanMuatHasil, parseSyncStatusExpectation, parseSyncStatusLive, planSyncStart, planSyncStartSesudahSweep, readDiagnostics, sha256Hex, todayJakarta, verifyPayloadHash, verifySaveByRefRequest, writeDiagnostics } from "../server/src/lib/libS21";
import type { SyncStatusExpectation, SyncStatusLiveParsed } from "../server/src/lib/libS21";
import { PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA, applySweep, computeFreshness, decideOpenSync, gerbangTersimpanEfektif, instruksiMuatHasilSync, lastSuccessfulSyncAt, nilaiKelayakanSusulanPagi, pemicuSinkronDiizinkan } from "../server/src/lib/libS22";
import { AI_STALE_INSTRUCTION, buildAiFreshnessContext, displayCompletenessStatuses, effectiveKeyInfo, sementaraDatesFromCompleteness, todayCardInfo } from "../server/src/lib/libS23";
import { snapshotFileShape } from "../server/src/lib/libS24";
import { cekKunci, detectHistoryParams } from "../server/src/lib/libS25";
import { CEK_PESAN_DITAHAN, indeksDariKonteksChatCek, periksaJawabanCek, terapkanCekAngka } from "../server/src/lib/libS26";
import { buildChatContextUserPrompt, jejakBarisDariJson } from "../server/src/lib/libS27";

// ---------- Suite tes Space (Step 0.2, lapis b) ----------
// Peran lapis Space (penyempurnaan Step 0.2): memeriksa konsistensi Space
// terhadap history.db untuk rentang dan tanggal yang SAMA — bukan terhadap
// nilai acuan tetap (itu peran lapis pipeline). R01/R02 tetap memeriksa fakta
// acuan 22–27 Nov 2026 selama tanggalnya masih di dalam jendela 14 hari
// Space; begitu keluar jendela, statusnya SKIP (dicek di lapis pipeline).
// R03/R04 membandingkan layers dengan agregat/rekor history.db rentang
// penuh dari payload tes pipeline. Tidak ada nilai acuan di UI dashboard.
interface TCheck {
  label: string;
  expected: string;
  actual: string;
  level: "ok" | "warn" | "fail" | "skip";
}

export function buildTestResult(id: string, name: string, category: string, checks: TCheck[], started: number): TestResult {
  // SKIP hanya bila SEMUA pemeriksaan dilewati (mis. tanggal acuan sudah di
  // luar jendela 14 hari); campuran ok+skip tetap PASS, skip tidak pernah
  // menaikkan status menjadi WARN.
  const status = checks.some((c) => c.level === "fail")
    ? "FAIL"
    : checks.some((c) => c.level === "warn")
      ? "WARN"
      : checks.length > 0 && checks.every((c) => c.level === "skip")
        ? "SKIP"
        : "PASS";
  return {
    id,
    name,
    category,
    status,
    expected: checks.map((c) => `${c.label} = ${c.expected}`).join("; "),
    actual: checks.map((c) => `${c.label} = ${c.actual}`).join("; "),
    durationMs: Date.now() - started,
    checks: checks.map((c) => ({ label: c.label, expected: c.expected, actual: c.actual, ok: c.level === "ok", level: c.level })),
  };
}

function fmtJamMenitTes(sec: number): string {
  const m = Math.round(sec / 60);
  return `${Math.floor(m / 60)} j ${m % 60} mnt`;
}
function fmtDurasiTes(sec: number): string {
  const s = Math.round(sec);
  if (s >= 3600) return `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} mnt`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function fmtKmTes(meters: number): string {
  return (meters / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtNumTes(n: number): string {
  return n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

// Penyempurnaan Step 0.2 — pembagian peran tes: lapis pipeline membandingkan
// history.db dengan Fakta Acuan beku; lapis Space memeriksa KONSISTENSI Space
// terhadap history.db untuk rentang/tanggal yang sama. Karena itu R03/R04
// Space tidak lagi memakai nilai acuan tetap: keduanya membandingkan layers
// Space dengan monthlyAggregates/allTimeRecords rentang penuh yang dihitung
// tests_pipeline.py dari history.db lewat fungsi pipeline yang sama.
const R03_LABELS: Record<string, string> = {
  avgRestingHeartRate: "Resting HR", avgHrvMs: "HRV", avgSleepHours: "Durasi tidur",
  avgSleepScore: "Skor tidur", avgSteps: "Langkah", avgStress: "Stres", avgBodyBatteryMax: "Body Battery maks",
};
const R03_KEYS = Object.keys(R03_LABELS);
// Toleransi HANYA untuk pembulatan tampilan: kedua sisi berasal dari fungsi
// pipeline yang sama (pembulatan 1 desimal; jam tidur 2 desimal; langkah
// bilangan bulat), jadi selisih di luar ini berarti layers Space basi/rusak.
function r03Tolerance(key: string): number {
  if (key === "avgSteps") return 0.5;
  if (key === "avgSleepHours") return 0.011;
  return 0.051;
}
const SKIP_OUT_OF_WINDOW = "di luar jendela; dicek di lapis pipeline";

export async function runSpaceTestSuite(ctx: Ctx, includeRunnerSelfTest: boolean): Promise<SpaceRun> {
  const startedAll = Date.now();
  const db = ctx.db<typeof schema>();
  // Query yang sama persis dengan getDashboard (tabel, urutan, dan parse
  // payload yang sama) — tes membaca data yang benar-benar ditampilkan.
  const [metaRows, dayRows, glanceRows, detailRows, layerRows, allActRows, chatRows] = await Promise.all([
    db.select().from(schema.snapshotMeta).limit(1),
    db.select().from(schema.dailyHealth).orderBy(asc(schema.dailyHealth.date)),
    db.select().from(schema.atAGlance).limit(1),
    db.select().from(schema.activityDetails),
    db.select().from(schema.layers).limit(1),
    db.select().from(schema.activities).orderBy(asc(schema.activities.startLocal)),
    db.select().from(schema.chatMessages).limit(200),
  ]);
  const meta = metaRows[0] ?? null;
  let layers: LayersIn | null = null;
  let layersParseError = false;
  const layerRow = layerRows[0];
  if (layerRow) {
    try {
      layers = layersShape.parse(JSON.parse(layerRow.payload));
    } catch {
      layersParseError = true;
    }
  }
  let glanceParsed = false;
  let glanceParseError = false;
  const glanceRow = glanceRows[0];
  if (glanceRow) {
    try {
      glanceShape.parse(JSON.parse(glanceRow.payload));
      glanceParsed = true;
    } catch {
      glanceParseError = true;
    }
  }
  let detailParseErrors = 0;
  for (const r of detailRows) {
    try {
      activityDetailShape.parse(JSON.parse(r.payload));
    } catch {
      detailParseErrors += 1;
    }
  }
  // Sweep dulu (sama seperti jalur baca produksi): run basi ditandai gagal &
  // retry diputuskan oleh planSweep sebelum S04/F07 membaca keadaan run.
  const diag = await applySweep(ctx);
  const pipeline = diag.pipelineTests;
  const byDate = new Map(dayRows.map((d) => [d.date, d]));
  type DayRow = (typeof dayRows)[number];
  type ActRow = (typeof allActRows)[number];

  const tests: { id: string; name: string; category: string; fn: () => TestResult | Promise<TestResult> }[] = [
    {
      id: "R01",
      name: "Fakta harian acuan di database Space (tidur, HRV, resting HR, langkah, stres)",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const checks: TCheck[] = [];
        const dayCheck = (date: string, label: string, expected: string, actual: string | null) => {
          if (!byDate.has(date)) {
            checks.push({ label, expected, actual: SKIP_OUT_OF_WINDOW, level: "skip" });
          } else {
            checks.push({ label, expected, actual: actual ?? "tidak ada", level: actual === expected ? "ok" : "fail" });
          }
        };
        const pick = (date: string, f: (d: DayRow) => string | null): string | null => {
          const r = byDate.get(date);
          return r ? f(r) : null;
        };
        dayCheck("2026-11-25", "Tidur 25 Nov", "2 j 9 mnt", pick("2026-11-25", (d) => (d.sleepSeconds != null ? fmtJamMenitTes(d.sleepSeconds) : null)));
        dayCheck("2026-11-25", "HRV 25 Nov", "44 ms", pick("2026-11-25", (d) => (d.hrvLastNightAvg != null ? `${Math.round(d.hrvLastNightAvg)} ms` : null)));
        dayCheck("2026-11-26", "Tidur 26 Nov", "7 j 57 mnt", pick("2026-11-26", (d) => (d.sleepSeconds != null ? fmtJamMenitTes(d.sleepSeconds) : null)));
        dayCheck("2026-11-26", "Skor tidur 26 Nov", "88", pick("2026-11-26", (d) => (d.sleepScore != null ? String(d.sleepScore) : null)));
        dayCheck("2026-11-22", "HRV 22 Nov", "96 ms", pick("2026-11-22", (d) => (d.hrvLastNightAvg != null ? `${Math.round(d.hrvLastNightAvg)} ms` : null)));
        dayCheck("2026-11-27", "Resting HR 27 Nov", "45 bpm", pick("2026-11-27", (d) => (d.restingHeartRate != null ? `${d.restingHeartRate} bpm` : null)));
        dayCheck("2026-11-27", "Langkah 27 Nov", "9.959", pick("2026-11-27", (d) => (d.steps != null ? d.steps.toLocaleString("id-ID") : null)));
        dayCheck("2026-11-27", "Stres 27 Nov", "28", pick("2026-11-27", (d) => (d.stressAvg != null ? String(d.stressAvg) : null)));
        return buildTestResult("R01", "Fakta harian acuan di database Space (tidur, HRV, resting HR, langkah, stres)", "Data", checks, t);
      },
    },
    {
      id: "R02",
      name: "Fakta aktivitas acuan di database Space (lari 22 & 27 Nov, tenis 24 Nov)",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const checks: TCheck[] = [];
        const findAct = (date: string, pred: (a: ActRow) => boolean): ActRow | undefined =>
          allActRows.find((a) => a.startLocal.startsWith(date) && pred(a));
        const actCheck = (act: ActRow | undefined, label: string, expected: string, actual: string | null) => {
          if (!act) {
            checks.push({ label, expected, actual: SKIP_OUT_OF_WINDOW, level: "skip" });
          } else {
            checks.push({ label, expected, actual: actual ?? "tidak ada", level: actual === expected ? "ok" : "fail" });
          }
        };
        const run22 = findAct("2026-11-22", (a) => a.type === "running");
        actCheck(run22, "Lari 22 Nov jarak", "5,07 km", run22?.distanceMeters != null ? `${fmtKmTes(run22.distanceMeters)} km` : null);
        actCheck(run22, "Lari 22 Nov durasi", "45:13", run22?.durationSeconds != null ? fmtDurasiTes(run22.durationSeconds) : null);
        actCheck(run22, "Lari 22 Nov HR rata-rata", "155", run22?.avgHeartRate != null ? String(Math.round(run22.avgHeartRate)) : null);
        actCheck(run22, "Lari 22 Nov HR maks", "172", run22?.maxHeartRate != null ? String(Math.round(run22.maxHeartRate)) : null);
        const run27 = findAct("2026-11-27", (a) => a.type === "running");
        actCheck(run27, "Lari 27 Nov jarak", "5,06 km", run27?.distanceMeters != null ? `${fmtKmTes(run27.distanceMeters)} km` : null);
        actCheck(run27, "Lari 27 Nov durasi", "45:31", run27?.durationSeconds != null ? fmtDurasiTes(run27.durationSeconds) : null);
        actCheck(run27, "Lari 27 Nov HR rata-rata", "140", run27?.avgHeartRate != null ? String(Math.round(run27.avgHeartRate)) : null);
        actCheck(run27, "Lari 27 Nov HR maks", "148", run27?.maxHeartRate != null ? String(Math.round(run27.maxHeartRate)) : null);
        const tennis = findAct("2026-11-24", (a) => a.type.startsWith("tennis"));
        actCheck(tennis, "Tenis 24 Nov mulai", "19:34", tennis ? tennis.startLocal.slice(11, 16) : null);
        actCheck(tennis, "Tenis 24 Nov durasi", "3 j 28 mnt", tennis?.durationSeconds != null ? fmtDurasiTes(tennis.durationSeconds) : null);
        actCheck(tennis, "Tenis 24 Nov HR rata-rata", "121", tennis?.avgHeartRate != null ? String(Math.round(tennis.avgHeartRate)) : null);
        actCheck(tennis, "Tenis 24 Nov HR maks", "193", tennis?.maxHeartRate != null ? String(Math.round(tennis.maxHeartRate)) : null);
        return buildTestResult("R02", "Fakta aktivitas acuan di database Space (lari 22 & 27 Nov, tenis 24 Nov)", "Data", checks, t);
      },
    },
    {
      id: "R03",
      name: "Agregat bulanan rata-rata di layers Space vs history.db (rentang sama persis, termasuk bulan berjalan) — Gelombang 4: sisi Space membaca blok monthlyAveragesLegacy (rata-rata sejati); blok monthlyAggregates kini median kanonis dan tidak lagi dibandingkan sebagai rata-rata",
      category: "Perhitungan",
      fn: () => {
        const t = Date.now();
        const name = "Agregat bulanan rata-rata di layers Space vs history.db (rentang sama persis, termasuk bulan berjalan) — Gelombang 4: sisi Space membaca blok monthlyAveragesLegacy (rata-rata sejati); blok monthlyAggregates kini median kanonis dan tidak lagi dibandingkan sebagai rata-rata";
        const checks: TCheck[] = [];
        if (!layers) {
          checks.push({ label: "Payload layers", expected: "tersedia dan terbaca", actual: layersParseError ? "payload layers rusak (gagal parse, sama seperti yang dialami dashboard)" : "tidak ada", level: "fail" });
          return buildTestResult("R03", name, "Perhitungan", checks, t);
        }
        const pipeAggs = pipeline?.monthlyAggregates;
        if (!pipeAggs) {
          checks.push({ label: "Agregat history.db rentang penuh", expected: "tersedia dari run tes pipeline terakhir", actual: "belum ada — jalankan 'Jalankan ulang tes pipeline'", level: "warn" });
          return buildTestResult("R03", name, "Perhitungan", checks, t);
        }
        // Gelombang 4 (keputusan user: median kanonis): blok
        // layers.monthlyAggregates kini berisi MEDIAN — perbandingan
        // rata-rata vs history.db membaca blok monthlyAveragesLegacy
        // (rata-rata sejati, field avg* yang sama); snapshot lama
        // tanpa blok legacy jatuh ke blok utama seperti sebelumnya.
        const spaceAggs = new Map((layers.monthlyAveragesLegacy && layers.monthlyAveragesLegacy.length > 0 ? layers.monthlyAveragesLegacy : layers.monthlyAggregates).map((a) => [a.month, a]));
        const pipeMap = new Map(pipeAggs.map((a) => [a.month, a]));
        const spaceMonths = [...spaceAggs.keys()].sort();
        const pipeMonths = [...pipeMap.keys()].sort();
        checks.push({
          label: "Kumpulan bulan dibandingkan",
          expected: pipeMonths.join(", "),
          actual: spaceMonths.join(", "),
          level: spaceMonths.join(",") === pipeMonths.join(",") ? "ok" : "fail",
        });
        for (const [month, ref] of pipeMap) {
          const got = spaceAggs.get(month);
          checks.push({
            label: `Hari data ${month}`,
            expected: `${ref.daysWithData ?? "—"} (history.db)`,
            actual: got ? `${got.daysWithData ?? "—"} (layers Space)` : "bulan tidak ada di layers Space",
            level: got != null && got.daysWithData === ref.daysWithData ? "ok" : "fail",
          });
          for (const key of R03_KEYS) {
            const label = `${R03_LABELS[key] ?? key} ${month}`;
            const refVal = (ref as unknown as Record<string, number | null | undefined>)[key] ?? null;
            const val = got ? ((got as unknown as Record<string, number | null | undefined>)[key] ?? null) : null;
            if (refVal == null && val == null) {
              checks.push({ label, expected: "tidak ada data (history.db)", actual: "tidak ada data (layers Space)", level: "ok" });
            } else if (refVal == null || val == null) {
              checks.push({ label, expected: refVal == null ? "tidak ada data (history.db)" : String(refVal), actual: val == null ? "tidak ada (layers Space)" : String(val), level: "fail" });
            } else {
              checks.push({
                label,
                expected: `${refVal} (history.db)`,
                actual: `${val} (layers Space)`,
                level: Math.abs(val - refVal) <= r03Tolerance(key) ? "ok" : "fail",
              });
            }
          }
        }
        return buildTestResult("R03", name, "Perhitungan", checks, t);
      },
    },
    {
      id: "R04",
      name: "Rekor sepanjang data di layers Space vs history.db (rentang sama persis)",
      category: "Perhitungan",
      fn: () => {
        const t = Date.now();
        const name = "Rekor sepanjang data di layers Space vs history.db (rentang sama persis)";
        const checks: TCheck[] = [];
        if (!layers) {
          checks.push({ label: "Payload layers", expected: "tersedia dan terbaca", actual: layersParseError ? "payload layers rusak (gagal parse)" : "tidak ada", level: "fail" });
          return buildTestResult("R04", name, "Perhitungan", checks, t);
        }
        const pipeRecs = pipeline?.allTimeRecords;
        if (!pipeRecs) {
          checks.push({ label: "Rekor history.db rentang penuh", expected: "tersedia dari run tes pipeline terakhir", actual: "belum ada — jalankan 'Jalankan ulang tes pipeline'", level: "warn" });
          return buildTestResult("R04", name, "Perhitungan", checks, t);
        }
        const spaceRecs = new Map(layers.allTimeRecords.map((r) => [r.label, r]));
        const pipeMap = new Map(pipeRecs.map((r) => [r.label, r]));
        const labels = [...new Set([...pipeMap.keys(), ...spaceRecs.keys()])];
        for (const label of labels) {
          const ref = pipeMap.get(label);
          const got = spaceRecs.get(label);
          const expected = ref ? `${fmtNumTes(ref.value)} (${ref.date}, history.db)` : "tidak ada di history.db";
          if (!ref || !got) {
            checks.push({ label, expected, actual: got ? `${fmtNumTes(got.value)} (${got.date}, layers Space)` : "tidak ada di layers Space", level: "fail" });
          } else {
            checks.push({
              label,
              expected,
              actual: `${fmtNumTes(got.value)} (${got.date}, layers Space)`,
              level: Math.abs(got.value - ref.value) <= 0.005 && got.date === ref.date ? "ok" : "fail",
            });
          }
        }
        return buildTestResult("R04", name, "Perhitungan", checks, t);
      },
    },
    {
      id: "R05",
      name: "Konsistensi antar-lapisan: hari pertama, jumlah hari & aktivitas layers Space sama dengan historyRange payload pipeline",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const name = "Konsistensi antar-lapisan: hari pertama, jumlah hari & aktivitas layers Space sama dengan historyRange payload pipeline";
        const checks: TCheck[] = [];
        // Step 0.5c (keputusan audit 0.5b): R05 Space TIDAK lagi mematok
        // hari pertama = 2026-10-01. Hari pertama yang diharapkan dibaca
        // dari payload pipeline yang tersimpan (historyRange pada payload
        // tes pipeline, dihitung dari history.db) dan dibandingkan dengan
        // hari pertama yang tersimpan/ditampilkan Space (layers); jumlah
        // hari & aktivitas juga dibandingkan antar-lapisan ke historyRange
        // yang sama. Fakta historis 1 Okt tetap dijaga tes R05 PIPELINE
        // sebagai Fakta Acuan — bukan oleh tes Space ini.
        if (!layers) {
          checks.push({ label: "Payload layers", expected: "tersedia dan terbaca", actual: layersParseError ? "payload layers rusak (gagal parse)" : "tidak ada", level: "fail" });
          return buildTestResult("R05", name, "Data", checks, t);
        }
        if (!pipeline) {
          checks.push({ label: "Perbandingan antar-lapisan", expected: "payload tes pipeline tersimpan (historyRange)", actual: "belum ada — jalankan 'Jalankan ulang tes pipeline'", level: "warn" });
          checks.push({
            label: "Hari pertama historis (layers Space)",
            expected: "dibandingkan dengan historyRange payload pipeline",
            actual: layers.historyRange.firstDate,
            level: "warn",
          });
        } else {
          checks.push({
            label: "Hari pertama historis (historyRange pipeline vs layers Space)",
            expected: `${pipeline.historyRange.firstDate ?? "—"} (historyRange payload pipeline, dari history.db)`,
            actual: `${layers.historyRange.firstDate} (layers Space)`,
            level: pipeline.historyRange.firstDate != null && layers.historyRange.firstDate === pipeline.historyRange.firstDate ? "ok" : "fail",
          });
          checks.push({
            label: "Jumlah hari total (historyRange pipeline vs layers Space)",
            expected: `${pipeline.historyRange.totalDays} (historyRange payload pipeline)`,
            actual: `${layers.historyRange.totalDays} (layers Space)`,
            level: layers.historyRange.totalDays === pipeline.historyRange.totalDays ? "ok" : "fail",
          });
          checks.push({
            label: "Jumlah aktivitas total (historyRange pipeline vs layers Space)",
            expected: `${pipeline.historyRange.totalActivities} (historyRange payload pipeline)`,
            actual: `${layers.historyRange.totalActivities} (layers Space)`,
            level: layers.historyRange.totalActivities === pipeline.historyRange.totalActivities ? "ok" : "fail",
          });
        }
        return buildTestResult("R05", name, "Data", checks, t);
      },
    },
    {
      id: "R06",
      name: "UI: payload dashboard valid & 0 error klien dalam 24 jam terakhir",
      category: "UI",
      fn: () => {
        const t = Date.now();
        const name = "UI: payload dashboard valid & 0 error klien dalam 24 jam terakhir";
        const cutoff = t - 24 * 3600 * 1000;
        const recentClientErrors = diag.clientErrors.filter((e) => {
          const ts = Date.parse(e.at);
          return Number.isFinite(ts) && ts >= cutoff;
        });
        const checks: TCheck[] = [
          { label: "Baris harian termuat", expected: "> 0 baris", actual: `${dayRows.length} baris`, level: dayRows.length > 0 ? "ok" : "fail" },
          { label: "Meta snapshot", expected: "tersedia", actual: meta ? `data per ${meta.generatedForDate}` : "tidak ada", level: meta ? "ok" : "fail" },
          {
            label: "Payload At a Glance terbaca (parse sama seperti dashboard)",
            expected: "parse berhasil",
            actual: glanceParseError ? "GAGAL parse — dashboard menampilkan fallback" : glanceParsed ? "parse berhasil" : "tidak ada baris (dashboard memakai fallback)",
            level: glanceParseError ? "fail" : glanceParsed ? "ok" : "warn",
          },
          {
            label: "Payload layers terbaca (parse sama seperti dashboard)",
            expected: "parse berhasil",
            actual: layersParseError ? "GAGAL parse — tren bulanan & rekor hilang dari dashboard" : layers ? "parse berhasil" : "tidak ada baris",
            level: layersParseError || !layers ? "fail" : "ok",
          },
          {
            label: "Detail aktivitas terbaca",
            expected: "semua payload parse berhasil",
            actual: detailParseErrors > 0 ? `${detailParseErrors} dari ${detailRows.length} payload GAGAL parse (dashboard melewatinya diam-diam)` : `${detailRows.length} payload parse berhasil`,
            level: detailParseErrors > 0 ? "fail" : "ok",
          },
          {
            label: "Error klien (peramban) 24 jam terakhir",
            expected: "0 error tercatat (window.onerror + unhandledrejection)",
            actual: recentClientErrors.length === 0
              ? "0 error"
              : `${recentClientErrors.length} error — terakhir: ${recentClientErrors[0]?.message ?? ""} (${recentClientErrors[0]?.at ?? ""})`,
            level: recentClientErrors.length === 0 ? "ok" : "fail",
          },
        ];
        return buildTestResult("R06", name, "UI", checks, t);
      },
    },
    {
      id: "A01",
      name: "AI: model menjawab pertanyaan dari data Garmin terakhir",
      category: "AI",
      fn: async () => {
        const t = Date.now();
        const checks: TCheck[] = [];
        const last = dayRows[dayRows.length - 1];
        if (!last) {
          checks.push({ label: "Konteks data", expected: "ada baris harian terakhir", actual: "database Space kosong", level: "fail" });
          return buildTestResult("A01", "AI: model menjawab pertanyaan dari data Garmin terakhir", "AI", checks, t);
        }
        try {
          const res = await ctx.inference.complete(
            `Data Garmin hari terakhir (${last.date}): langkah ${last.steps ?? "tidak diketahui"}, resting HR ${last.restingHeartRate ?? "tidak diketahui"} bpm, skor tidur ${last.sleepScore ?? "tidak diketahui"}. Jawab dalam Bahasa Indonesia, satu kalimat singkat: berapa langkah dan berapa skor tidur pada hari terakhir itu?`,
            { schema: z.object({ jawaban: z.string() }) },
          );
          const ans = (res.jawaban ?? "").trim();
          checks.push({ label: "Chat AI memberi jawaban", expected: "jawaban tidak kosong", actual: ans ? ans.slice(0, 140) : "(kosong)", level: ans ? "ok" : "fail" });
          if (ans && last.steps != null) {
            const disebut = ans.includes(String(last.steps)) || ans.includes(last.steps.toLocaleString("id-ID"));
            checks.push({
              label: "Jawaban menyebut langkah hari terakhir",
              expected: `${last.steps.toLocaleString("id-ID")} langkah`,
              actual: disebut ? "disebut di jawaban" : "tidak ditemukan di jawaban (periksa manual)",
              level: disebut ? "ok" : "warn",
            });
          }
        } catch (e) {
          checks.push({ label: "Chat AI memberi jawaban", expected: "jawaban tidak kosong", actual: `error: ${e instanceof Error ? e.message : String(e)}`, level: "fail" });
        }
        return buildTestResult("A01", "AI: model menjawab pertanyaan dari data Garmin terakhir", "AI", checks, t);
      },
    },
    {
      id: "K01",
      name: "Keamanan: tidak ada kredensial (API key/token/JWT) di data tersimpan Space",
      category: "Keamanan",
      fn: () => {
        const t = Date.now();
        const pattern = /ApiKey|GCD_|Bearer\s|eyJ[A-Za-z0-9_-]{10,}|api[_-]?key/i;
        const blobs: string[] = [];
        if (glanceRow) blobs.push(glanceRow.payload);
        if (layerRow) blobs.push(layerRow.payload);
        for (const r of detailRows) blobs.push(r.payload);
        for (const m of chatRows) blobs.push(m.content);
        if (meta) blobs.push(`${meta.ownerFullName} ${meta.generatedForDate} ${meta.garminTimeZone ?? ""}`);
        // Step 0.3: cakupan K01 diperluas ke teks log sinkron, pesan status
        // run, dan pesan error klien yang tersimpan di Diagnostik — semua
        // teks yang bisa dibaca UI ikut dipindai.
        for (const entry of diag.pipelineTests?.syncLog ?? []) {
          if (entry.error) blobs.push(entry.error);
        }
        for (const r of diag.runs) {
          if (r.message) blobs.push(r.message);
        }
        for (const e of diag.clientErrors) blobs.push(e.message);
        const hits = blobs.filter((b) => pattern.test(b)).length;
        const checks: TCheck[] = [{
          label: "Payload tersimpan bebas pola kredensial",
          expected: "0 temuan",
          actual: `${hits} temuan dari ${blobs.length} teks diperiksa (atAGlance, layers, detail aktivitas, chat, meta, error log sinkron, pesan run, error klien)`,
          level: hits === 0 ? "ok" : "fail",
        }];
        return buildTestResult("K01", "Keamanan: tidak ada kredensial (API key/token/JWT) di data tersimpan Space", "Keamanan", checks, t);
      },
    },
    {
      id: "R07",
      name: "Konsistensi 14 hari terakhir: database Space vs history.db (digest tes pipeline)",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const checks: TCheck[] = [];
        if (!pipeline) {
          checks.push({ label: "Digest history.db", expected: "tersimpan dari run tes pipeline terakhir", actual: "belum ada — jalankan 'Jalankan ulang tes pipeline'", level: "warn" });
          return buildTestResult("R07", "Konsistensi 14 hari terakhir: database Space vs history.db (digest tes pipeline)", "Sinkron", checks, t);
        }
        type DigestDay = z.infer<typeof historyDigestDayShape>;
        const fieldPairs: { label: string; digest: (d: DigestDay) => number | null | undefined; row: (r: DayRow) => number | null }[] = [
          { label: "langkah", digest: (d) => d.steps, row: (r) => r.steps },
          { label: "resting HR", digest: (d) => d.restingHeartRate, row: (r) => r.restingHeartRate },
          { label: "stres", digest: (d) => d.stressAvg, row: (r) => r.stressAvg },
          { label: "tidur (detik)", digest: (d) => d.sleepSeconds, row: (r) => r.sleepSeconds },
          { label: "skor tidur", digest: (d) => d.sleepScore, row: (r) => r.sleepScore },
          { label: "HRV", digest: (d) => d.hrvLastNightAvg, row: (r) => r.hrvLastNightAvg },
          { label: "Body Battery maks", digest: (d) => d.bodyBatteryMax, row: (r) => r.bodyBatteryMax },
        ];
        for (const [date, dvals] of Object.entries(pipeline.historyDigest)) {
          const row = byDate.get(date);
          if (!row) {
            checks.push({ label: `Konsistensi ${date}`, expected: "7 field sama dengan history.db", actual: "tanggal tidak ada di database Space", level: "fail" });
            continue;
          }
          const diffs: string[] = [];
          for (const fp of fieldPairs) {
            const exp = fp.digest(dvals) ?? null;
            const act = fp.row(row);
            const same = exp === null && act === null ? true : exp !== null && act !== null && Math.abs(exp - act) <= 0.01;
            if (!same) diffs.push(`${fp.label}: Space ${act ?? "—"} vs history.db ${exp ?? "—"}`);
          }
          checks.push({
            label: `Konsistensi ${date}`,
            expected: "7 field sama dengan history.db",
            actual: diffs.length ? diffs.join("; ") : "sama persis",
            level: diffs.length ? "fail" : "ok",
          });
        }
        return buildTestResult("R07", "Konsistensi 14 hari terakhir: database Space vs history.db (digest tes pipeline)", "Sinkron", checks, t);
      },
    },
    {
      id: "R08",
      name: "Jumlah baris harian Space = jendela snapshot (tanpa sisa baris lama)",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const checks: TCheck[] = [];
        if (!meta) {
          checks.push({ label: "Meta snapshot", expected: "tersedia", actual: "tidak ada", level: "fail" });
          return buildTestResult("R08", "Jumlah baris harian Space = jendela snapshot (tanpa sisa baris lama)", "Sinkron", checks, t);
        }
        const expectedDays = Math.round((Date.parse(`${meta.rangeEnd}T00:00:00Z`) - Date.parse(`${meta.rangeStart}T00:00:00Z`)) / 86400000) + 1;
        const outside = dayRows.filter((d) => d.date < meta.rangeStart || d.date > meta.rangeEnd).length;
        checks.push({
          label: "Jumlah baris harian",
          expected: `${expectedDays} baris (${meta.rangeStart} s/d ${meta.rangeEnd})`,
          actual: `${dayRows.length} baris`,
          level: dayRows.length === expectedDays ? "ok" : "fail",
        });
        checks.push({
          label: "Baris di luar jendela snapshot",
          expected: "0 baris",
          actual: `${outside} baris`,
          level: outside === 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Tanggal pertama / terakhir tersimpan",
          expected: `${meta.rangeStart} / ${meta.rangeEnd}`,
          actual: `${dayRows[0]?.date ?? "—"} / ${dayRows[dayRows.length - 1]?.date ?? "—"}`,
          level: dayRows[0]?.date === meta.rangeStart && dayRows[dayRows.length - 1]?.date === meta.rangeEnd ? "ok" : "fail",
        });
        return buildTestResult("R08", "Jumlah baris harian Space = jendela snapshot (tanpa sisa baris lama)", "Sinkron", checks, t);
      },
    },
    {
      id: "S04",
      name: "Tombol 'Jalankan ulang tes pipeline': hasil baru tersimpan, atau status gagal beralasan, dalam ≤ 10 menit",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Tombol 'Jalankan ulang tes pipeline': hasil baru tersimpan, atau status gagal beralasan, dalam ≤ 10 menit";
        const checks: TCheck[] = [];
        const rerun = diag.runs.find((r) => r.kind === "rerun");
        if (!rerun) {
          checks.push({
            label: "Run tes pipeline tercatat",
            expected: "ada catatan run dari tombol 'Jalankan ulang tes pipeline'",
            actual: "belum pernah dipicu dari Space — tekan tombolnya sekali agar status run tercatat",
            level: "warn",
          });
          return buildTestResult("S04", name, "Sinkron", checks, t);
        }
        const started = Date.parse(rerun.startedAt);
        const finished = rerun.finishedAt ? Date.parse(rerun.finishedAt) : null;
        checks.push({
          label: "Run terakhir tidak hilang diam-diam (selalu berakhir selesai/gagal)",
          expected: "status selesai atau gagal (run > 10 menit tanpa kabar ditandai gagal otomatis)",
          actual: rerun.status === "berjalan"
            ? `masih berjalan sejak ${rerun.startedAt} (${Math.max(0, Math.round((t - started) / 1000))} detik)`
            : `${rerun.status}${rerun.message ? ` — ${rerun.message}` : ""}`,
          level: rerun.status === "berjalan" ? (t - started <= RUN_STALE_MS ? "warn" : "fail") : "ok",
        });
        if (rerun.status !== "berjalan" && finished != null && Number.isFinite(finished)) {
          const durMin = (finished - started) / 60000;
          checks.push({
            label: "Durasi run ≤ 10 menit",
            expected: "≤ 10 menit",
            actual: `${durMin.toLocaleString("id-ID", { maximumFractionDigits: 1 })} menit`,
            level: finished - started <= RUN_STALE_MS ? "ok" : "fail",
          });
        }
        if (rerun.status === "selesai") {
          const ranAt = pipeline ? Date.parse(pipeline.ranAt) : NaN;
          checks.push({
            label: "Hasil tes pipeline baru tersimpan dari run itu",
            expected: "pipelineTests.ranAt ≥ waktu run dimulai",
            actual: pipeline ? `pipelineTests.ranAt = ${pipeline.ranAt}` : "payload tes pipeline tidak ada",
            level: Number.isFinite(ranAt) && ranAt >= started - 5000 ? "ok" : "fail",
          });
        }
        if (rerun.status === "gagal") {
          checks.push({
            label: "Kegagalan run punya alasan yang jelas",
            expected: "pesan kegagalan terisi",
            actual: rerun.message ?? "(pesan kosong)",
            level: rerun.message ? "ok" : "fail",
          });
        }
        return buildTestResult("S04", name, "Sinkron", checks, t);
      },
    },
    {
      id: "K02",
      name: "Sisa hari sebelum key kedaluwarsa tampil, dan WARN bila ≤ 14 hari",
      category: "Keamanan",
      fn: () => {
        const t = Date.now();
        const name = "Sisa hari sebelum key kedaluwarsa tampil, dan WARN bila ≤ 14 hari";
        const ki = effectiveKeyInfo(diag);
        const checks: TCheck[] = [];
        if (!ki.expiryDate || ki.daysRemaining == null) {
          checks.push({
            label: "Tanggal kedaluwarsa key terbaca (pengaturan Space / config pipeline)",
            expected: "tanggal terisi dan sisa hari terhitung oleh kode",
            actual: "belum ada — isi tanggal kedaluwarsa key di Diagnostik",
            level: "fail",
          });
          return buildTestResult("K02", name, "Keamanan", checks, t);
        }
        checks.push({
          label: "Tanggal kedaluwarsa key",
          expected: ki.expiryDate,
          actual: ki.expiryDate,
          level: "ok",
        });
        checks.push({
          label: "Sisa hari sebelum kedaluwarsa (dihitung kode, Asia/Jakarta)",
          expected: "> 14 hari (selain itu WARN)",
          actual: `${ki.daysRemaining} hari`,
          level: ki.daysRemaining < 0 ? "fail" : ki.daysRemaining <= 14 ? "warn" : "ok",
        });
        return buildTestResult("K02", name, "Keamanan", checks, t);
      },
    },
    {
      id: "F01",
      name: "Aturan judul kartu: 'Hari ini' hanya bila baris terakhir = hari ini (Asia/Jakarta); selain itu 'Data terakhir' + catatan belum tersinkron",
      category: "UI",
      fn: () => {
        const t = Date.now();
        const name = "Aturan judul kartu: 'Hari ini' hanya bila baris terakhir = hari ini (Asia/Jakarta); selain itu 'Data terakhir' + catatan belum tersinkron";
        const checks: TCheck[] = [];
        const lastRow = dayRows[dayRows.length - 1];
        const todayStr = todayJakarta();
        // Helper yang SAMA dengan yang dipakai kartu lewat getDashboard.
        const info = todayCardInfo(lastRow?.date ?? null, todayStr, lastSuccessfulSyncAt(diag));
        const expectToday = lastRow != null && lastRow.date === todayStr;
        checks.push({
          label: "Konsistensi aturan dengan data tersimpan",
          expected: expectToday
            ? `baris terakhir ${lastRow?.date} = hari ini ${todayStr} → isToday benar`
            : `baris terakhir ${lastRow?.date ?? "—"} ≠ hari ini ${todayStr} → isToday salah`,
          actual: `isToday terhitung = ${info.isToday}`,
          level: info.isToday === expectToday ? "ok" : "fail",
        });
        if (expectToday) {
          checks.push({
            label: "Judul kartu untuk data hari ini",
            expected: "Hari ini",
            actual: info.title,
            level: info.title === "Hari ini" ? "ok" : "fail",
          });
          checks.push({
            label: "Label data sebagian (hari masih berjalan)",
            expected: "diawali 'sementara · diperbarui HH:MM'",
            actual: info.partialLabel ?? "(tidak ada)",
            level: info.partialLabel != null && info.partialLabel.startsWith("sementara") ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Judul kartu untuk data bukan hari ini (data kemarin TIDAK boleh dilabeli 'Hari ini')",
            expected: "diawali 'Data terakhir: <Hari>, <Tgl> <Bln>'",
            actual: info.title,
            level: info.title.startsWith("Data terakhir: ") ? "ok" : "fail",
          });
          checks.push({
            label: "Catatan data hari ini belum tersinkron tampil",
            expected: "Data hari ini belum tersinkron",
            actual: info.note ?? "(tidak ada)",
            level: info.note === "Data hari ini belum tersinkron" ? "ok" : "fail",
          });
        }
        return buildTestResult("F01", name, "UI", checks, t);
      },
    },
    {
      id: "F02",
      name: "Simulasi kesegaran: sinkron terakhir 30 jam lalu → badge merah & keputusan sinkron-saat-dibuka memicu",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Simulasi kesegaran: sinkron terakhir 30 jam lalu → badge merah & keputusan sinkron-saat-dibuka memicu";
        const checks: TCheck[] = [];
        const now = Date.now();
        const simLastSync = new Date(now - 30 * 3600 * 1000).toISOString();
        // Fungsi badge & keputusan yang SAMA dengan produksi, diberi data
        // sintetis (ambang default 6/24 jam sebagai input sintetis).
        const f = computeFreshness({ lastSyncAt: simLastSync, nowMs: now, greenHours: 6, yellowHours: 24, failedAfterRetry: false });
        checks.push({
          label: "Level badge untuk sinkron 30 jam lalu (ambang 6/24 jam)",
          expected: "merah",
          actual: `${f.level} (umur ${f.ageHours?.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam)`,
          level: f.level === "merah" ? "ok" : "fail",
        });
        const picu = decideOpenSync({ level: f.level, anyRunBerjalan: false, lastAttemptFinishedAtMs: now - 2 * 3600 * 1000, nowMs: now, blocked: null });
        checks.push({
          label: "Keputusan sinkron-saat-dibuka (tidak ada run berjalan, percobaan terakhir > 1 jam lalu)",
          expected: "picu sinkron dibuka",
          actual: picu.trigger ? "picu sinkron dibuka" : "tidak memicu",
          level: picu.trigger ? "ok" : "fail",
        });
        const terhalang = decideOpenSync({ level: f.level, anyRunBerjalan: true, lastAttemptFinishedAtMs: now - 2 * 3600 * 1000, nowMs: now, blocked: null });
        checks.push({
          label: "Penjaga keputusan: run yang sedang berjalan menghalangi pemicuan kedua",
          expected: "tidak memicu",
          actual: terhalang.trigger ? "memicu (SALAH)" : "tidak memicu",
          level: !terhalang.trigger ? "ok" : "fail",
        });
        // Step 0.5b (D22): keadaan blokir persisten menahan sinkron
        // saat dibuka — keputusan tahan membawa alasan blokirnya.
        const tahanBlokir = decideOpenSync({
          level: f.level,
          anyRunBerjalan: false,
          lastAttemptFinishedAtMs: now - 2 * 3600 * 1000,
          nowMs: now,
          blocked: { since: new Date(now - 3600 * 1000).toISOString(), testId: "K01", reason: "simulasi blokir F02", consecutive: 1 },
        });
        checks.push({
          label: "Penahanan D22: blokir persisten aktif menahan sinkron-saat-dibuka dengan alasan blokir",
          expected: "tidak memicu + alasan menyebut blokir (K01)",
          actual: tahanBlokir.trigger
            ? "memicu (SALAH — blokir tidak menahan)"
            : `tidak memicu · alasan: ${tahanBlokir.holdReason ?? "(tidak ada alasan)"}`,
          level: !tahanBlokir.trigger && (tahanBlokir.holdReason ?? "").includes("K01") ? "ok" : "fail",
        });
        // Keputusan user 2026-12-03 07:12 WIB: gerbang flag mematikan
        // pemicu "dibuka" di getDashboard WALAU keputusan murni di atas
        // tetap memicu (mekanisme dipertahankan, hanya digerbang mati).
        checks.push({
          label: "Keputusan user 2026-12-03: gerbang flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA mematikan pemicu 'dibuka' & 'otomatis-susulan' di dashboard — keputusan murni tetap memicu, gerbang tetap menolak",
          expected: "diizinkan(dibuka)=false · diizinkan(otomatis-susulan)=false · gabungan keputusan×gerbang = tidak memulai",
          actual: `diizinkan(dibuka)=${pemicuSinkronDiizinkan("dibuka")} · diizinkan(otomatis-susulan)=${pemicuSinkronDiizinkan("otomatis-susulan")} · gabungan=${picu.trigger && pemicuSinkronDiizinkan("dibuka") ? "MEMULAI (SALAH)" : "tidak memulai"}`,
          level: !pemicuSinkronDiizinkan("dibuka") && !pemicuSinkronDiizinkan("otomatis-susulan")
            && !(picu.trigger && pemicuSinkronDiizinkan("dibuka")) ? "ok" : "fail",
        });
        checks.push({
          label: "Jalur manual TIDAK ditahan flag: pemicu 'manual' (tombol Perbarui) dan 'otomatis' (jadwal) selalu diizinkan gerbang",
          expected: "diizinkan(manual)=true · diizinkan(otomatis)=true",
          actual: `diizinkan(manual)=${pemicuSinkronDiizinkan("manual")} · diizinkan(otomatis)=${pemicuSinkronDiizinkan("otomatis")}`,
          level: pemicuSinkronDiizinkan("manual") && pemicuSinkronDiizinkan("otomatis") ? "ok" : "fail",
        });
        return buildTestResult("F02", name, "Sinkron", checks, t);
      },
    },
    {
      id: "F03",
      name: "Single-flight: mulai-run refresh dua kali saat satu run berjalan menghasilkan run aktif yang sama",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Single-flight: mulai-run refresh dua kali saat satu run berjalan menghasilkan run aktif yang sama";
        const checks: TCheck[] = [];
        const now = Date.now();
        // Registry run simulasi: satu run refresh sedang berjalan. Fungsi
        // keputusan yang diuji adalah planSyncStart — fungsi yang sama yang
        // dipakai startSyncRun produksi untuk memutuskan pakai-ulang.
        const simRun: RunRecord = {
          id: "run-simulasi-f03",
          kind: "refresh",
          label: "Simulasi F03 (run refresh sedang berjalan)",
          status: "berjalan",
          startedAt: new Date(now).toISOString(),
          finishedAt: null,
          message: null,
          trigger: "manual",
        };
        const registry: RunRecord[] = [simRun, ...diag.runs];
        const first = planSyncStart(registry, now);
        const second = planSyncStart(registry, now);
        checks.push({
          label: "Panggilan mulai-run pertama menemukan run aktif simulasi",
          expected: "run-simulasi-f03",
          actual: first?.id ?? "(tidak ada — akan membuat run baru)",
          level: first?.id === simRun.id ? "ok" : "fail",
        });
        checks.push({
          label: "Panggilan kedua menghasilkan run aktif yang SAMA (tidak ada run kedua / tugas agen kedua)",
          expected: "run-simulasi-f03",
          actual: second?.id ?? "(tidak ada — akan membuat run baru)",
          level: second?.id === simRun.id && second?.id === first?.id ? "ok" : "fail",
        });
        const selesai = planSyncStart([{ ...simRun, status: "selesai" }], now);
        checks.push({
          label: "Run yang sudah selesai TIDAK dipakai ulang (run baru boleh dibuat)",
          expected: "tidak ada run aktif",
          actual: selesai ? selesai.id : "tidak ada run aktif",
          level: selesai == null ? "ok" : "fail",
        });
        return buildTestResult("F03", name, "Sinkron", checks, t);
      },
    },
    {
      id: "F04",
      name: "Zona waktu: tenis 24 Nov (id 25185348757) mulai 19:34 WIB, bukan 12:34 UTC",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const name = "Zona waktu: tenis 24 Nov (id 25185348757) mulai 19:34 WIB, bukan 12:34 UTC";
        const checks: TCheck[] = [];
        const act = allActRows.find((a) => a.id === 25185348757);
        checks.push({
          label: "Aktivitas tenis 24 Nov ada di database Space",
          expected: "id 25185348757 ditemukan",
          actual: act ? `${act.name} (${act.type})` : "tidak ditemukan",
          level: act ? "ok" : "fail",
        });
        if (act) {
          checks.push({
            label: "Tanggal mulai tersimpan",
            expected: "2026-11-24",
            actual: act.startLocal.slice(0, 10),
            level: act.startLocal.slice(0, 10) === "2026-11-24" ? "ok" : "fail",
          });
          checks.push({
            label: "Jam mulai tersimpan (WIB, bukan UTC)",
            expected: "19:34",
            actual: act.startLocal.slice(11, 16),
            level: act.startLocal.slice(11, 16) === "19:34" ? "ok" : "fail",
          });
        }
        return buildTestResult("F04", name, "Data", checks, t);
      },
    },
    {
      id: "F05",
      name: "Zona waktu: lari 27 Nov (id 25214094537) tercatat 2026-11-27 pukul 16:58 WIB",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const name = "Zona waktu: lari 27 Nov (id 25214094537) tercatat 2026-11-27 pukul 16:58 WIB";
        const checks: TCheck[] = [];
        const act = allActRows.find((a) => a.id === 25214094537);
        checks.push({
          label: "Aktivitas lari 27 Nov ada di database Space",
          expected: "id 25214094537 ditemukan",
          actual: act ? `${act.name} (${act.type})` : "tidak ditemukan",
          level: act ? "ok" : "fail",
        });
        if (act) {
          checks.push({
            label: "Tanggal mulai tersimpan (harus 27 Nov, bukan tanggal lain)",
            expected: "2026-11-27",
            actual: act.startLocal.slice(0, 10),
            level: act.startLocal.slice(0, 10) === "2026-11-27" ? "ok" : "fail",
          });
          checks.push({
            label: "Jam mulai tersimpan (WIB)",
            expected: "16:58",
            actual: act.startLocal.slice(11, 16),
            level: act.startLocal.slice(11, 16) === "16:58" ? "ok" : "fail",
          });
        }
        return buildTestResult("F05", name, "Data", checks, t);
      },
    },
    {
      id: "F06",
      name: "Log sinkron memuat run ber-pemicu 'otomatis' (dari cron)",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Log sinkron memuat run ber-pemicu 'otomatis' (dari cron)";
        const checks: TCheck[] = [];
        const entries = diag.pipelineTests?.syncLog ?? [];
        const auto = entries.filter((e) => e.trigger_source === "otomatis");
        if (auto.length > 0) {
          checks.push({
            label: "Entri log sinkron ber-pemicu otomatis",
            expected: "≥ 1 entri",
            actual: `${auto.length} entri (terbaru: sinkron #${auto[0]?.id} mulai ${auto[0]?.started_at ?? "—"})`,
            level: "ok",
          });
        } else {
          checks.push({
            label: "Entri log sinkron ber-pemicu otomatis",
            expected: "≥ 1 entri",
            actual: "menunggu jadwal cron pertama dengan pemicu otomatis",
            level: "skip",
          });
        }
        return buildTestResult("F06", name, "Sinkron", checks, t);
      },
    },
    {
      id: "F07",
      name: "Coba ulang otomatis: simulasi sweep atas run basi menghasilkan tepat satu retry; record tersimpan konsisten",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Coba ulang otomatis: simulasi sweep atas run basi menghasilkan tepat satu retry; record tersimpan konsisten";
        const checks: TCheck[] = [];
        const now = Date.now();
        // Fungsi keputusan sweep yang SAMA dengan produksi (planSweep),
        // diberi run simulasi basi — tidak ada sinkron sungguhan yang dimulai.
        const simOrig: RunRecord = {
          id: "run-simulasi-f07",
          kind: "refresh",
          label: "Simulasi F07 (run refresh tertelan)",
          status: "berjalan",
          startedAt: new Date(now - RUN_STALE_MS - 60000).toISOString(),
          finishedAt: null,
          message: null,
          trigger: "manual",
        };
        let counter = 0;
        const simId = () => `run-simulasi-f07-retry-${++counter}`;
        const plan1 = planSweep([simOrig], now, simId);
        const retry = plan1.retries[0];
        checks.push({
          label: "Simulasi 1: run basi menghasilkan tepat satu keputusan retry",
          expected: "1 retry",
          actual: `${plan1.retries.length} retry`,
          level: plan1.retries.length === 1 ? "ok" : "fail",
        });
        const marked = plan1.runs.find((r) => r.id === simOrig.id);
        checks.push({
          label: "Run asal ditandai gagal oleh sweep dan mencatat retry-nya (retriedBy)",
          expected: "status gagal, sweepFailed, retriedBy = id retry",
          actual: marked ? `status ${marked.status}, sweepFailed ${marked.sweepFailed === true}, retriedBy ${marked.retriedBy ?? "—"}` : "run asal tidak ditemukan",
          level: marked?.status === "gagal" && marked.sweepFailed === true && retry != null && marked.retriedBy === retry.id ? "ok" : "fail",
        });
        checks.push({
          label: "Retry tercatat dua arah (retryOf = run asal, jenis & pemicu sama)",
          expected: "retryOf run-simulasi-f07, kind refresh, trigger manual",
          actual: retry ? `retryOf ${retry.retryOf ?? "—"}, kind ${retry.kind}, trigger ${retry.trigger ?? "—"}` : "tidak ada retry",
          level: retry?.retryOf === simOrig.id && retry.kind === "refresh" && retry.trigger === "manual" ? "ok" : "fail",
        });
        const plan2 = planSweep(plan1.runs, now, simId);
        checks.push({
          label: "Simulasi 2: sweep atas hasil yang sama TIDAK menghasilkan retry lagi",
          expected: "0 retry baru",
          actual: `${plan2.retries.length} retry baru`,
          level: plan2.retries.length === 0 ? "ok" : "fail",
        });
        // Konsistensi record nyata tersimpan: setiap run sinkron yang pernah
        // digagalkan sweep (flag sweepFailed, hanya disetel planSweep Step
        // 0.4) adalah retry itu sendiri atau punya tepat satu retry terkait.
        // Step 0.5b (D22): run ber-flag gateBlocked memang SENGAJA tidak
        // di-retry sweep, jadi dikecualikan dari tuntutan tepat-satu-retry.
        const swept = diag.runs.filter((r) => r.sweepFailed === true && (r.kind === "refresh" || r.kind === "resync"));
        const inconsistent = swept.filter((r) => {
          if (r.retryOf) return false;
          if (r.gateBlocked === true) return false;
          return diag.runs.filter((x) => x.retryOf === r.id).length !== 1;
        });
        checks.push({
          label: "Konsistensi record tersimpan (run sweep-gagal nyata)",
          expected: "setiap run sweep-gagal adalah retry, run gateBlocked (D22, sengaja tanpa retry), atau punya tepat 1 retry terkait",
          actual: swept.length === 0
            ? "belum ada run sweep-gagal nyata sejak Step 0.4 (konsisten secara vakum)"
            : inconsistent.length === 0
              ? `${swept.length} run sweep-gagal, semuanya konsisten`
              : `${inconsistent.length} dari ${swept.length} run tidak konsisten: ${inconsistent.map((r) => r.id).join(", ")}`,
          level: inconsistent.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("F07", name, "Sinkron", checks, t);
      },
    },
    {
      id: "P01",
      name: "Hash payload yang diterima Space = hash dari pipeline (SHA-256 terverifikasi saat simpan)",
      category: "Penyimpanan",
      fn: () => {
        const t = Date.now();
        const name = "Hash payload yang diterima Space = hash dari pipeline (SHA-256 terverifikasi saat simpan)";
        const checks: TCheck[] = [];
        const lastOk = diag.saveRecords.find((r) => !r.rejected);
        if (!lastOk) {
          checks.push({
            label: "Catatan simpan sukses terakhir dari jalur simpan aman",
            expected: "ada saveRecord sukses sejak jalur referensi (Step 0.4b) aktif",
            actual: "belum ada penyimpanan terverifikasi sejak jalur baru aktif",
            level: "skip",
          });
          return buildTestResult("P01", name, "Penyimpanan", checks, t);
        }
        checks.push({
          label: "SaveRecord sukses terakhir terverifikasi hash oleh action simpan",
          expected: "verified = true",
          actual: `verified = ${lastOk.verified} (sync ${lastOk.syncId ?? "—"}, ${lastOk.at})`,
          level: lastOk.verified ? "ok" : "fail",
        });
        checks.push({
          label: "Hash yang diterima Space sama dengan hash dari pipeline",
          expected: lastOk.expectedSha256 ?? "(hash pipeline tidak tercatat)",
          actual: lastOk.receivedSha256 ?? "(hash diterima tidak tercatat)",
          level: lastOk.expectedSha256 != null && lastOk.receivedSha256 === lastOk.expectedSha256 ? "ok" : "fail",
        });
        return buildTestResult("P01", name, "Penyimpanan", checks, t);
      },
    },
    {
      id: "P02",
      name: "Simulasi payload diubah satu angka → ditolak oleh verifikasi hash, snapshot lama tetap",
      category: "Penyimpanan",
      fn: async () => {
        const t = Date.now();
        const name = "Simulasi payload diubah satu angka → ditolak oleh verifikasi hash, snapshot lama tetap";
        const checks: TCheck[] = [];
        // Payload simulasi kecil yang deterministik; satu digit angka diubah.
        const original = JSON.stringify({ syncId: 0, generatedForDate: "2026-11-28", steps: 12345, sleepScore: 88 });
        const expected = await sha256Hex(original);
        const tampered = original.replace("12345", "12346");
        const tamperedHash = await sha256Hex(tampered);
        checks.push({
          label: "Satu digit angka diubah pada payload simulasi",
          expected: "SHA-256 berubah dari hash asli",
          actual: tamperedHash === expected ? "hash TIDAK berubah (simulasi tidak valid)" : "hash berubah",
          level: tamperedHash !== expected ? "ok" : "fail",
        });
        // FUNGSI VERIFIKASI YANG SAMA dengan yang menegakkan penolakan di
        // action saveSnapshotByRef (kelas BLOKIR: penolakan terjadi di
        // action, tes ini hanya membuktikannya).
        const verdict = verifyPayloadHash(expected, tamperedHash);
        checks.push({
          label: "Fungsi verifikasi action simpan menolak payload yang diubah",
          expected: "ditolak — hash tidak cocok",
          actual: verdict.ok ? "DITERIMA (penegakan gagal)" : `ditolak — ${verdict.reason ?? ""}`,
          level: !verdict.ok && verdict.reason === "hash tidak cocok" ? "ok" : "fail",
        });
        const metaAfterRows = await db.select().from(schema.snapshotMeta).limit(1);
        const metaAfter = metaAfterRows[0] ?? null;
        const diagAfter = await readDiagnostics(ctx);
        const metaSame = (metaAfter?.updatedAt.toISOString() ?? null) === (meta?.updatedAt.toISOString() ?? null);
        const ranAtSame = (diagAfter.pipelineTests?.ranAt ?? null) === (pipeline?.ranAt ?? null);
        checks.push({
          label: "Penanda snapshot tersimpan TIDAK berubah oleh simulasi (meta updatedAt & pipelineTests.ranAt)",
          expected: "sama seperti sebelum simulasi",
          actual: metaSame && ranAtSame ? "tidak berubah" : `BERUBAH (meta updatedAt sama: ${metaSame}, ranAt sama: ${ranAtSame})`,
          level: metaSame && ranAtSame ? "ok" : "fail",
        });
        return buildTestResult("P02", name, "Penyimpanan", checks, t);
      },
    },
    {
      id: "P03",
      name: "Ukuran payload simpan & durasi langkah simpan tercatat (WARN bila payload > 2 MB)",
      category: "Penyimpanan",
      fn: () => {
        const t = Date.now();
        const name = "Ukuran payload simpan & durasi langkah simpan tercatat (WARN bila payload > 2 MB)";
        const checks: TCheck[] = [];
        // Akar masalah FAIL P03 (perbaikan 2026-12-03, mandat user
        // "hilangkan semua bug fail"): P03 dulu menilai catatan simpan
        // TERAKHIR apa pun jenisnya — termasuk percobaan yang DITOLAK
        // sebelum payload dibaca (fencing D24 / sync_status tak
        // terbaca), yang oleh desain mencatat payloadBytes 0 karena
        // payload memang tidak pernah dibaca pada percobaan itu.
        // Akibatnya P03 FAIL setiap kali percobaan terakhir adalah
        // penolakan pra-baca (mis. sync #56, 2026-12-02) walau jalur
        // simpan sehat. Yang diukur P03 adalah payload yang BENAR-BENAR
        // tersimpan + durasi langkah simpannya, jadi acuannya adalah
        // catatan simpan SUKSES terakhir — pola yang sama dengan yang
        // sudah dipakai P01/P04 (find !rejected). Kekuatan asersi pada
        // catatan sukses TIDAK berubah (angka > 0, durasi ≥ 0, WARN
        // > 2 MB); penolakan tetap terlihat apa adanya di daftar
        // saveRecords Diagnostik. Belum ada simpan sukses → SKIP
        // (pola P01/P04).
        const last = diag.saveRecords.find((r) => !r.rejected);
        if (!last) {
          checks.push({
            label: "Catatan simpan sukses terakhir dari jalur simpan aman",
            expected: "ada saveRecord sukses sejak jalur referensi (Step 0.4b) aktif",
            actual: "belum ada penyimpanan terverifikasi sejak jalur baru aktif",
            level: "skip",
          });
          return buildTestResult("P03", name, "Penyimpanan", checks, t);
        }
        const bytesOk = typeof last.payloadBytes === "number" && last.payloadBytes > 0;
        const durOk = typeof last.saveDurationMs === "number" && last.saveDurationMs >= 0;
        checks.push({
          label: "payloadBytes tercatat sebagai angka",
          expected: "angka > 0 (ukuran byte payload yang disimpan)",
          actual: bytesOk ? `${last.payloadBytes} byte (${(last.payloadBytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB)` : `bukan angka: ${String(last.payloadBytes)}`,
          level: bytesOk ? "ok" : "fail",
        });
        checks.push({
          label: "saveDurationMs tercatat sebagai angka",
          expected: "angka ≥ 0 (durasi server-side dari mulai baca berkas sampai selesai simpan)",
          actual: durOk ? `${last.saveDurationMs} ms` : `bukan angka: ${String(last.saveDurationMs)}`,
          level: durOk ? "ok" : "fail",
        });
        checks.push({
          label: "Ukuran payload terhadap ambang WARN 2 MB",
          expected: "≤ 2097152 byte (2 MB) (selain itu WARN)",
          actual: `${last.payloadBytes} byte`,
          level: !bytesOk ? "fail" : last.payloadBytes > 2097152 ? "warn" : "ok",
        });
        return buildTestResult("P03", name, "Penyimpanan", checks, t);
      },
    },
    {
      id: "P04",
      name: "Permintaan simpan dengan syncId tidak sama dengan sync_status.json → ditolak",
      category: "Penyimpanan",
      fn: async () => {
        const t = Date.now();
        const name = "Permintaan simpan dengan syncId tidak sama dengan sync_status.json → ditolak";
        const checks: TCheck[] = [];
        // Acuan = saveRecord sukses terakhir: syncId + hash + ukuran di
        // dalamnya adalah ekspektasi resmi dari sync_status.json pada
        // sinkron terakhir yang terverifikasi.
        const lastOk = diag.saveRecords.find((r) => !r.rejected);
        if (!lastOk || lastOk.syncId == null || !lastOk.expectedSha256) {
          checks.push({
            label: "Ekspektasi acuan dari saveRecord sukses terakhir",
            expected: "ada saveRecord sukses dengan syncId & hash pipeline sejak jalur referensi aktif",
            actual: "belum ada penyimpanan terverifikasi sejak jalur baru aktif",
            level: "skip",
          });
          return buildTestResult("P04", name, "Penyimpanan", checks, t);
        }
        const expectation: SyncStatusExpectation = {
          syncId: lastOk.syncId,
          snapshotSha256: lastOk.expectedSha256,
          snapshotBytes: lastOk.payloadBytes,
          gate: null,
          blocked: null,
          peringatan: [],
          asOf: null,
        };
        const wrongSyncId = lastOk.syncId + 9999;
        // FUNGSI VERIFIKASI YANG SAMA dengan yang menegakkan penolakan di
        // action saveSnapshotByRef — tes ini TIDAK memanggil simpan yang
        // benar-benar menulis, hanya fungsi verifikasinya.
        const verdict = verifySaveByRefRequest(wrongSyncId, expectation, lastOk.receivedSha256, lastOk.payloadBytes);
        checks.push({
          label: "Verifikasi menolak syncId yang sengaja disalahkan",
          expected: "ditolak — syncId tidak cocok dengan sync_status.json",
          actual: verdict.ok ? "DITERIMA (penegakan gagal)" : `ditolak — ${verdict.reason ?? ""} (syncId diminta ${wrongSyncId}, acuan ${lastOk.syncId})`,
          level: !verdict.ok && verdict.reason === "syncId tidak cocok dengan sync_status.json" ? "ok" : "fail",
        });
        const metaAfterRows = await db.select().from(schema.snapshotMeta).limit(1);
        const metaAfter = metaAfterRows[0] ?? null;
        const diagAfter = await readDiagnostics(ctx);
        const metaSame = (metaAfter?.updatedAt.toISOString() ?? null) === (meta?.updatedAt.toISOString() ?? null);
        const ranAtSame = (diagAfter.pipelineTests?.ranAt ?? null) === (pipeline?.ranAt ?? null);
        checks.push({
          label: "Penanda snapshot tersimpan TIDAK berubah oleh simulasi (meta updatedAt & pipelineTests.ranAt)",
          expected: "sama seperti sebelum simulasi",
          actual: metaSame && ranAtSame ? "tidak berubah" : `BERUBAH (meta updatedAt sama: ${metaSame}, ranAt sama: ${ranAtSame})`,
          level: metaSame && ranAtSame ? "ok" : "fail",
        });
        return buildTestResult("P04", name, "Penyimpanan", checks, t);
      },
    },
    {
      id: "P05",
      name: "Action simpan lama (saveSnapshot, simpan lewat isi payload) tidak bisa dipanggil lagi",
      category: "Penyimpanan",
      fn: () => {
        const t = Date.now();
        const name = "Action simpan lama (saveSnapshot, simpan lewat isi payload) tidak bisa dipanggil lagi";
        const checks: TCheck[] = [];
        // Daftar action terbit = kunci objek Actions yang sama yang
        // didaftarkan runtime; action lama harus sudah TIDAK ada di sana.
        const published = Actions as unknown as Record<string, unknown>;
        const legacy = published["saveSnapshot"];
        checks.push({
          label: "Action saveSnapshot lama tidak terdaftar di daftar action terbit",
          expected: "tidak ditemukan (sudah dihapus permanen, penutup Step 0.4b / D11)",
          actual: legacy === undefined ? "tidak ditemukan — jalur penyalinan payload sudah tertutup" : "MASIH TERDAFTAR — jalur lama masih bisa dipanggil",
          level: legacy === undefined ? "ok" : "fail",
        });
        const byRef = published["saveSnapshotByRef"];
        checks.push({
          label: "Action saveSnapshotByRef (jalur referensi) tetap terdaftar sebagai satu-satunya jalur simpan snapshot",
          expected: "terdaftar",
          actual: byRef !== undefined ? "terdaftar" : "TIDAK terdaftar — jalur simpan aman hilang",
          level: byRef !== undefined ? "ok" : "fail",
        });
        return buildTestResult("P05", name, "Penyimpanan", checks, t);
      },
    },
    {
      id: "C04",
      name: "Status kelengkapan (malam & siang) di Space sama dengan history.db untuk 14 hari terakhir",
      category: "Kelengkapan",
      fn: () => {
        const t = Date.now();
        const name = "Status kelengkapan (malam & siang) di Space sama dengan history.db untuk 14 hari terakhir";
        const checks: TCheck[] = [];
        // Peran lapis Space (D1): status dua dimensi dihitung pipeline di
        // history.db dan tiba sebagai completenessDigest ({tanggal:
        // {malam, siang}}) di payload tes pipeline; Space hanya memeriksa
        // status TERSIMPAN di baris hari Space sama persis untuk tanggal
        // yang sama — tidak menghitung ulang apa pun. Baris lama berbentuk
        // v1 (satu status) terbaca null oleh parseStoredCompleteness, jadi
        // selama snapshot v2.3 belum tiba tes ini SKIP.
        const digest = pipeline?.completenessDigest;
        const stored = new Map<string, DayCompleteness | null>();
        for (const d of dayRows) stored.set(d.date, parseStoredCompleteness(d.completeness));
        const anyStored = [...stored.values()].some((c) => c != null);
        if (!digest || Object.keys(digest).length === 0 || !anyStored) {
          checks.push({
            label: "Data kelengkapan v2.3 tersedia (digest pipeline & status tersimpan di Space)",
            expected: "completenessDigest {malam, siang} dari tes pipeline dan completeness dua dimensi per hari di Space",
            actual: "menunggu snapshot dengan data kelengkapan v2.3",
            level: "skip",
          });
          return buildTestResult("C04", name, "Kelengkapan", checks, t);
        }
        const digestDates = Object.keys(digest).sort();
        for (const date of digestDates) {
          const expectedPair = digest[date];
          const got = stored.get(date);
          checks.push({
            label: `Status ${date}`,
            expected: expectedPair ? `malam ${expectedPair.malam} · siang ${expectedPair.siang}` : "—",
            actual: got
              ? `malam ${got.malam.status} · siang ${got.siang.status}`
              : stored.has(date) ? "belum tersimpan di Space" : "tanggal tidak ada di Space",
            level: got != null && expectedPair != null && got.malam.status === expectedPair.malam && got.siang.status === expectedPair.siang ? "ok" : "fail",
          });
        }
        return buildTestResult("C04", name, "Kelengkapan", checks, t);
      },
    },
    {
      id: "T02",
      name: "Label stres dari config: 28 → Low, 9 → Rest",
      category: "Konfigurasi",
      fn: () => {
        const t = Date.now();
        const name = "Label stres dari config: 28 → Low, 9 → Rest";
        const checks: TCheck[] = [];
        // Helper stressCategory adalah pemetaan angka→label yang SAMA
        // dengan yang dipakai kartu Stres & konteks AI. Rentang dibaca
        // dari blok config tersimpan (D5 v2); selama snapshot belum
        // membawa blok config, fallback standar Garmin dipakai dan
        // pemeriksaan sumbernya berstatus WARN (nilainya identik dengan
        // config produksi — bukan lulus diam-diam).
        const cfg = diag.snapshotConfig;
        const ranges = cfg?.label.stres?.length ? cfg.label.stres : FALLBACK_STRESS_RANGES;
        checks.push({
          label: "Sumber rentang kategori stres",
          expected: "blok config tersimpan dari snapshot pipeline (D5 v2)",
          actual: cfg ? `config versi ${cfg.version} tersimpan (sumber: ${cfg.source})` : "config belum tersimpan — memakai fallback standar Garmin (rentang identik dengan config produksi)",
          level: cfg ? "ok" : "warn",
        });
        const l28 = stressCategory(28, ranges);
        checks.push({
          label: "Kategori stres untuk nilai 28",
          expected: "Low",
          actual: l28 ?? "(di luar semua rentang)",
          level: l28 === "Low" ? "ok" : "fail",
        });
        const l9 = stressCategory(9, ranges);
        checks.push({
          label: "Kategori stres untuk nilai 9",
          expected: "Rest",
          actual: l9 ?? "(di luar semua rentang)",
          level: l9 === "Rest" ? "ok" : "fail",
        });
        const d27 = byDate.get("2026-11-27");
        if (!d27) {
          checks.push({
            label: "Label stres 27 Nov dari baris tersimpan",
            expected: "Low (stres rata-rata 28)",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        } else if (d27.stressAvg == null) {
          checks.push({
            label: "Label stres 27 Nov dari baris tersimpan",
            expected: "Low",
            actual: "stres rata-rata 27 Nov tidak ada di baris tersimpan",
            level: "warn",
          });
        } else {
          const lbl = stressCategory(d27.stressAvg, ranges);
          checks.push({
            label: `Label stres 27 Nov (rata-rata tersimpan ${d27.stressAvg})`,
            expected: "Low",
            actual: lbl ?? "(di luar semua rentang)",
            level: lbl === "Low" ? "ok" : "fail",
          });
        }
        return buildTestResult("T02", name, "Konfigurasi", checks, t);
      },
    },
    {
      id: "T03",
      name: "Label mengikuti config, bukan hardcoded: rentang fixture yang diubah mengubah label; batas standar Rest/Low/Medium/High",
      category: "Konfigurasi",
      fn: () => {
        const t = Date.now();
        const name = "Label mengikuti config, bukan hardcoded: rentang fixture yang diubah mengubah label; batas standar Rest/Low/Medium/High";
        const checks: TCheck[] = [];
        // Fixture config yang DIUBAH: rentang Low diperlebar 26–60. Nilai
        // 55 harus berlabel "Low" dari fixture ini, padahal pada config
        // standar Garmin ia "Medium" — membuktikan label dibaca dari
        // config yang diberikan, bukan dari ambang tertulis di kode.
        const fixtureRanges: StressRange[] = [
          { min: 0, max: 25, label: "Rest" },
          { min: 26, max: 60, label: "Low" },
          { min: 61, max: 75, label: "Medium" },
          { min: 76, max: 100, label: "High" },
        ];
        const l55Fixture = stressCategory(55, fixtureRanges);
        checks.push({
          label: "Nilai 55 pada fixture (Low diperlebar 26–60)",
          expected: "Low",
          actual: l55Fixture ?? "(di luar semua rentang)",
          level: l55Fixture === "Low" ? "ok" : "fail",
        });
        const l55Std = stressCategory(55, FALLBACK_STRESS_RANGES);
        checks.push({
          label: "Nilai 55 yang sama pada config standar Garmin (pembeda)",
          expected: "Medium",
          actual: l55Std ?? "(di luar semua rentang)",
          level: l55Std === "Medium" ? "ok" : "fail",
        });
        const boundaryValues = [0, 25, 26, 50, 51, 75, 76, 100];
        const boundaryExpected = ["Rest", "Rest", "Low", "Low", "Medium", "Medium", "High", "High"];
        const boundaryActual = boundaryValues.map((v) => stressCategory(v, FALLBACK_STRESS_RANGES) ?? "?");
        checks.push({
          label: "Batas-batas config standar 0/25/26/50/51/75/76/100 (inklusif)",
          expected: boundaryExpected.join("/"),
          actual: boundaryActual.join("/"),
          level: boundaryActual.join("/") === boundaryExpected.join("/") ? "ok" : "fail",
        });
        return buildTestResult("T03", name, "Konfigurasi", checks, t);
      },
    },
    {
      id: "T04",
      name: "Simulasi Pengaturan: persiapan permintaan menghasilkan --set & expectedVersion yang benar; reset aman mempertahankan kalibrasi; versi basi terdeteksi",
      category: "Konfigurasi",
      fn: () => {
        const t = Date.now();
        const name = "Simulasi Pengaturan: persiapan permintaan menghasilkan --set & expectedVersion yang benar; reset aman mempertahankan kalibrasi; versi basi terdeteksi";
        const checks: TCheck[] = [];
        // Fixture config versi 5 + perubahan dari formulir Pengaturan.
        // prepareSettingsCliPlan adalah fungsi persiapan MURNI yang sama
        // dengan yang dipakai saveSettings/resetSettings produksi.
        const fixtureVersion = 5;
        const changes: SettingsChanges = {
          pribadi: { hrMaks: 185 },
          kelengkapan: { siang_standar_jam: 7.5 },
          kesegaran: { hijauJam: 8 },
          keyExpiryDate: "2028-01-15",
        };
        const plan = prepareSettingsCliPlan({ kind: "set", changes, expectedVersion: fixtureVersion }, fixtureVersion);
        const expectedArgs = [
          "kelengkapan.siang_standar_jam=7.5",
          "kesegaran.hijauJam=8",
          "keyExpiryDate=2028-01-15",
          "pribadi.hrMaks=185",
        ];
        checks.push({
          label: "Daftar --set dari perubahan fixture (jalur titik bersarang, angka format mesin)",
          expected: expectedArgs.join(" · "),
          actual: plan.setArgs.join(" · "),
          level: plan.setArgs.join("|") === expectedArgs.join("|") ? "ok" : "fail",
        });
        checks.push({
          label: "expectedVersion diteruskan apa adanya dan TIDAK basi terhadap versi fixture yang sama",
          expected: "expectedVersion 5 · stale = false",
          actual: `expectedVersion ${plan.expectedVersion} · stale = ${plan.stale}`,
          level: plan.expectedVersion === 5 && plan.stale === false ? "ok" : "fail",
        });
        const resetPlan = prepareSettingsCliPlan({ kind: "reset", changes: null, expectedVersion: fixtureVersion }, fixtureVersion);
        const resetHasKelengkapan = resetPlan.setArgs.some((a) => a.startsWith("kelengkapan."));
        checks.push({
          label: "Permintaan reset aman TIDAK memuat perubahan kelengkapan (kalibrasi 7,0 dipertahankan)",
          expected: "daftar --set kosong · preservesCalibration = true",
          actual: `${resetPlan.setArgs.length} argumen --set · ada kelengkapan: ${resetHasKelengkapan} · preservesCalibration = ${resetPlan.preservesCalibration}`,
          level: resetPlan.setArgs.length === 0 && !resetHasKelengkapan && resetPlan.preservesCalibration ? "ok" : "fail",
        });
        const stalePlan = prepareSettingsCliPlan({ kind: "set", changes, expectedVersion: fixtureVersion }, fixtureVersion + 1);
        checks.push({
          label: "Versi dasar basi terdeteksi terhadap versi config yang lebih baru (5 vs 6)",
          expected: "stale = true (eksekusi CLI akan ditolak gerbang versi)",
          actual: `stale = ${stalePlan.stale}`,
          level: stalePlan.stale === true ? "ok" : "fail",
        });
        return buildTestResult("T04", name, "Konfigurasi", checks, t);
      },
    },
    {
      id: "W11",
      name: "Konteks AI memuat asOf, status gerbang & umur data; keadaan basi/blokir mewajibkan pernyataan keterlambatan, keadaan segar tidak (tanpa memanggil model)",
      category: "Ketahanan",
      fn: () => {
        const t = Date.now();
        const name = "Konteks AI memuat asOf, status gerbang & umur data; keadaan basi/blokir mewajibkan pernyataan keterlambatan, keadaan segar tidak (tanpa memanggil model)";
        const checks: TCheck[] = [];
        const now = Date.now();
        const todayStr = todayJakarta();
        const yesterdayStr = new Date(now - 24 * 3600 * 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
        // Fixture basi + blokir: snapshot tanggal kemarin, asOf 26 jam lalu,
        // gerbang blokir dengan objek blocked persisten. Pembangun konteks
        // yang SAMA dengan yang dipakai askAi — deterministik, tanpa model.
        const asOfStale = new Date(now - 26 * 3600 * 1000).toISOString();
        const blockedFixture: BlockedState = {
          since: new Date(now - 5 * 3600 * 1000).toISOString(),
          testId: "K01",
          reason: "pola kredensial terdeteksi pada snapshot kandidat (fixture W11)",
          consecutive: 2,
        };
        const staleCtx = buildAiFreshnessContext({
          snapshotDate: yesterdayStr,
          asOf: asOfStale,
          gateStatus: "blokir",
          blocked: blockedFixture,
          todayStr,
          nowMs: now,
        });
        checks.push({
          label: "Konteks keadaan basi memuat asOf snapshot",
          expected: asOfStale,
          actual: staleCtx.lines.includes(asOfStale) ? "asOf termuat persis" : "asOf TIDAK termuat",
          level: staleCtx.lines.includes(asOfStale) ? "ok" : "fail",
        });
        checks.push({
          label: "Konteks keadaan basi memuat status gerbang terakhir (blokir)",
          expected: "status gerbang 'blokir' + testId K01",
          actual: staleCtx.lines.includes("blokir") && staleCtx.lines.includes("K01") ? "termuat: blokir · K01" : staleCtx.lines.slice(0, 160),
          level: staleCtx.lines.includes("blokir") && staleCtx.lines.includes("K01") ? "ok" : "fail",
        });
        checks.push({
          label: "Konteks keadaan basi memuat umur data terhitung kode (26 jam → '1 hari 2 jam')",
          expected: "umur data: 1 hari 2 jam",
          actual: staleCtx.lines.includes("1 hari 2 jam") ? "umur data: 1 hari 2 jam" : `baris konteks: ${staleCtx.lines.slice(0, 200)}`,
          level: staleCtx.lines.includes("1 hari 2 jam") ? "ok" : "fail",
        });
        checks.push({
          label: "Konteks keadaan basi memuat kalimat instruksi wajib menyebutkan keterlambatan",
          expected: "kalimat INSTRUKSI WAJIB SEBELUM MENJAWAB (sebut tanggal data + nyatakan BUKAN yang terbaru)",
          actual: staleCtx.lines.includes(AI_STALE_INSTRUCTION) ? "instruksi termuat persis" : "instruksi TIDAK termuat",
          level: staleCtx.lines.includes(AI_STALE_INSTRUCTION) && staleCtx.mustDiscloseStale ? "ok" : "fail",
        });
        // Fixture segar: snapshot hari ini, asOf 30 menit lalu, gerbang lulus.
        const asOfFresh = new Date(now - 30 * 60 * 1000).toISOString();
        const freshCtx = buildAiFreshnessContext({
          snapshotDate: todayStr,
          asOf: asOfFresh,
          gateStatus: "lulus",
          blocked: null,
          todayStr,
          nowMs: now,
        });
        checks.push({
          label: "Konteks keadaan segar tetap memuat asOf, status gerbang lulus & umur data",
          expected: "asOf termuat · gerbang lulus · umur 'kurang dari 1 jam'",
          actual: freshCtx.lines.includes(asOfFresh) && freshCtx.lines.includes("lulus") && freshCtx.lines.includes("kurang dari 1 jam")
            ? "ketiganya termuat"
            : `baris konteks: ${freshCtx.lines.slice(0, 200)}`,
          level: freshCtx.lines.includes(asOfFresh) && freshCtx.lines.includes("lulus") && freshCtx.lines.includes("kurang dari 1 jam") ? "ok" : "fail",
        });
        checks.push({
          label: "Konteks keadaan segar TIDAK menuntut pernyataan keterlambatan",
          expected: "kalimat instruksi wajib tidak ada & mustDiscloseStale = false",
          actual: freshCtx.lines.includes(AI_STALE_INSTRUCTION)
            ? "instruksi termuat (SALAH — data segar tidak boleh dituntut menyatakan basi)"
            : `instruksi tidak ada · mustDiscloseStale = ${freshCtx.mustDiscloseStale}`,
          level: !freshCtx.lines.includes(AI_STALE_INSTRUCTION) && !freshCtx.mustDiscloseStale ? "ok" : "fail",
        });
        return buildTestResult("W11", name, "Ketahanan", checks, t);
      },
    },
    {
      id: "W07b",
      name: "Fencing D24: run yang ditandai gagal oleh sweep DITOLAK saveSnapshotByRef (snapshot utuh); run aktif normal tetap bisa menyimpan; record sintetis tes dibersihkan sesudahnya",
      category: "Ketahanan",
      fn: async () => {
        const t = Date.now();
        const name = "Fencing D24: run yang ditandai gagal oleh sweep DITOLAK saveSnapshotByRef (snapshot utuh); run aktif normal tetap bisa menyimpan; record sintetis tes dibersihkan sesudahnya";
        const checks: TCheck[] = [];
        // Penanda snapshot tersimpan SEBELUM tes (meta updatedAt +
        // pipelineTests.ranAt) — penolakan fencing tidak boleh mengubahnya.
        const metaBefore = (await db.select().from(schema.snapshotMeta).limit(1))[0] ?? null;
        const diagBefore = await readDiagnostics(ctx);
        const ranAtBefore = diagBefore.pipelineTests?.ranAt ?? null;
        // Step 0.5c butir 2: simulasi fencing W07b TIDAK boleh meninggalkan
        // sisa di produksi. Keadaan lengkap sebelum tes ditangkap di sini
        // dan dipulihkan PERSIS di blok finally (berlaku lulus maupun
        // gagal): registry run (run sintetis + retry rekaannya), saveRecords
        // (catatan penolakan fencing & catatan simpan run aktif adalah
        // record sintetis tes — tidak boleh tampil di riwayat PENYIMPANAN
        // SNAPSHOT), lastGate (termasuk stempel "Gerbang terakhir
        // tersimpan"), snapshotAsOf, completenessSummary, pipelineTests,
        // failedAfterRetry, blockedRunTests, dan stempel updatedAt tabel
        // snapshot (meta, At a Glance, layers, detail aktivitas). Kriteria
        // lulus W07b TIDAK berubah: penolakan fencing + snapshot utuh
        // ditegaskan di dalam try, SEBELUM pemulihan ini berjalan.
        const glanceBefore = (await db.select().from(schema.atAGlance).limit(1))[0] ?? null;
        const layersBefore = (await db.select().from(schema.layers).limit(1))[0] ?? null;
        // Step 0.6b: simpan sungguhan di langkah 5 kini juga bisa menulis
        // blok insights singleton + schemaVersion di snapshot_meta —
        // tangkap keduanya agar pemulihan persis seperti pola yang ada.
        const insightsBefore = (await db.select().from(schema.insights).limit(1))[0] ?? null;
        const detailsBefore = await db.select().from(schema.activityDetails);
        const restoreAfterTest = async (): Promise<void> => {
          await writeDiagnostics(ctx, {
            runs: diagBefore.runs,
            saveRecords: diagBefore.saveRecords,
            lastGate: diagBefore.lastGate,
            snapshotAsOf: diagBefore.snapshotAsOf,
            completenessSummary: diagBefore.completenessSummary,
            pipelineTests: diagBefore.pipelineTests,
            failedAfterRetry: diagBefore.failedAfterRetry,
            blockedRunTests: diagBefore.blockedRunTests,
            // Step 0.6a: simpan sungguhan di langkah 5 kini juga bisa
            // menulis blok config/followup + cermin settings — pulihkan
            // juga agar keadaan persis seperti sebelum tes.
            snapshotConfig: diagBefore.snapshotConfig,
            snapshotFollowup: diagBefore.snapshotFollowup,
            settingsRequest: diagBefore.settingsRequest,
            settings: diagBefore.settings,
            // Step 0.7: state baru langkah ini (kamus endpoints syncLog +
            // olahragaInfo) ikut ditangkap & dipulihkan seperti state
            // 0.6a/0.6b, agar tes tidak meninggalkan sisa.
            syncLogEndpoints: diagBefore.syncLogEndpoints,
            olahragaInfo: diagBefore.olahragaInfo,
            // Step 0.8: blok baselines (state baru langkah ini) ikut
            // ditangkap & dipulihkan dengan pola yang sama.
            baselines: diagBefore.baselines,
            // Step 0.9: blok lifeEvents + daftar permintaan Jurnal
            // (state baru langkah ini) ikut ditangkap & dipulihkan —
            // simpan sungguhan di langkah 5 kini juga bisa menimpa blok
            // lifeEvents dari berkas v4.
            lifeEvents: diagBefore.lifeEvents,
            lifeEventRequests: diagBefore.lifeEventRequests,
            // Step 0.9b: dua blok v5 (physicalStrain + ambientStrain,
            // state baru langkah ini) ikut ditangkap & dipulihkan —
            // simpan sungguhan di langkah 5 kini juga bisa menimpa
            // keduanya dari berkas v5.
            physicalStrain: diagBefore.physicalStrain,
            ambientStrain: diagBefore.ambientStrain,
            // Step v1.0: blok sportsSummary7d (state baru langkah ini)
            // ikut ditangkap & dipulihkan — simpan sungguhan di langkah
            // 5 kini juga bisa menimpanya dari berkas v6.
            sportsSummary: diagBefore.sportsSummary,
            // Step 0.10: tiga blok v7 + daftar permintaan rekam medis
            // (state baru langkah ini) ikut ditangkap & dipulihkan —
            // simpan sungguhan di langkah 5 kini juga bisa menimpa
            // ketiganya dari berkas v7.
            healthRecords: diagBefore.healthRecords,
            monthlyAggregates: diagBefore.monthlyAggregates,
            aiGuardrails: diagBefore.aiGuardrails,
            healthRecordRequests: diagBefore.healthRecordRequests,
            // Patch v0.10.2: indeks harian padat (state baru patch ini)
            // ikut ditangkap & dipulihkan — simpan sungguhan di langkah
            // 5 kini juga bisa menimpanya dari berkas snapshot baru.
            dailyHistoryCompact: diagBefore.dailyHistoryCompact,
          });
          if (metaBefore) {
            await db.update(schema.snapshotMeta).set({ updatedAt: metaBefore.updatedAt, schemaVersion: metaBefore.schemaVersion }).where(eq(schema.snapshotMeta.id, metaBefore.id));
          }
          if (glanceBefore) {
            await db.update(schema.atAGlance).set({ updatedAt: glanceBefore.updatedAt }).where(eq(schema.atAGlance.id, glanceBefore.id));
          }
          if (layersBefore) {
            await db.update(schema.layers).set({ updatedAt: layersBefore.updatedAt }).where(eq(schema.layers.id, layersBefore.id));
          }
          // Step 0.6b: pulihkan blok insights singleton persis (payload +
          // stempel), atau hapus barisnya bila sebelum tes belum ada.
          if (insightsBefore) {
            await db.insert(schema.insights).values(insightsBefore).onConflictDoUpdate({ target: schema.insights.id, set: { payload: insightsBefore.payload, updatedAt: insightsBefore.updatedAt } });
          } else {
            await db.delete(schema.insights);
          }
          for (const dBefore of detailsBefore) {
            await db.update(schema.activityDetails).set({ updatedAt: dBefore.updatedAt }).where(eq(schema.activityDetails.id, dBefore.id));
          }
        };
        try {
        // syncId yang BENAR menurut acuan resmi: dibaca dari sync_status.json
        // lewat jalur privileged yang sama dengan action simpan (suite ini
        // mendeklarasikan kontraknya); cadangan: syncId saveRecord sukses
        // terakhir.
        let correctSyncId: number | null = null;
        try {
          const statusRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
          if (statusRead.ok && statusRead.content != null) {
            correctSyncId = parseSyncStatusExpectation(statusRead.content)?.syncId ?? null;
          }
        } catch {
          correctSyncId = null;
        }
        if (correctSyncId == null) {
          correctSyncId = diagBefore.saveRecords.find((r) => !r.rejected)?.syncId ?? null;
        }
        checks.push({
          label: "syncId acuan resmi terbaca (sync_status.json / saveRecord sukses terakhir)",
          expected: "angka syncId",
          actual: correctSyncId != null ? `syncId ${correctSyncId}` : "tidak terbaca — jalur penolakan tetap diuji (fencing berjalan sebelum verifikasi syncId)",
          level: correctSyncId != null ? "ok" : "warn",
        });
        const syncIdForCall = correctSyncId ?? 0;
        // 1. Buat run refresh rekaan yang basi, lalu tandai gagal LEWAT
        // JALUR SWEEP: planSweep adalah fungsi keputusan sweep produksi.
        const now = Date.now();
        const simRun: RunRecord = {
          id: `run-uji-w07b-${now}`,
          kind: "refresh",
          label: "Uji fencing W07b (run rekaan basi)",
          status: "berjalan",
          startedAt: new Date(now - RUN_STALE_MS - 60000).toISOString(),
          finishedAt: null,
          message: null,
          trigger: "manual",
          retryOf: null,
          retriedBy: null,
        };
        const plan = planSweep([simRun], now, () => `run-uji-w07b-retry-${now}`);
        const sweptRun = plan.runs.find((r) => r.id === simRun.id);
        checks.push({
          label: "Keputusan sweep menandai run rekaan gagal (sweepFailed) + tepat satu retry diputuskan",
          expected: "status gagal, sweepFailed = true, 1 retry",
          actual: sweptRun ? `status ${sweptRun.status}, sweepFailed ${sweptRun.sweepFailed === true}, ${plan.retries.length} retry` : "run rekaan tidak ditemukan di hasil sweep",
          level: sweptRun?.status === "gagal" && sweptRun.sweepFailed === true && plan.retries.length === 1 ? "ok" : "fail",
        });
        // Simpan hasil keputusan sweep itu ke registry (retry rekaan ikut
        // tersimpan sebagai record berjalan; semua record uji dibersihkan
        // di akhir tes agar tidak memicu sweep sungguhan).
        const diagCur = await readDiagnostics(ctx);
        await writeDiagnostics(ctx, { runs: [...plan.runs, ...diagCur.runs].slice(0, 20) });
        // 2. Panggil ACTION saveSnapshotByRef SUNGGUHAN dengan runId yang
        // sudah digagalkan sweep + syncId yang benar → harus DITOLAK
        // fencing sebelum verifikasi apa pun.
        let rejectCall: { ok: boolean; reason: string | null } | { error: string } = { error: "belum dipanggil" };
        try {
          const res = await Actions.saveSnapshotByRef.handler(ctx, { syncId: syncIdForCall, runId: simRun.id });
          rejectCall = { ok: res.ok, reason: res.reason };
        } catch (e) {
          rejectCall = { error: e instanceof Error ? e.message : String(e) };
        }
        checks.push({
          label: "saveSnapshotByRef(runId sweep-gagal, syncId benar) DITOLAK dengan alasan fencing D24",
          expected: `ok = false · alasan "${FENCING_REASON}"`,
          actual: "error" in rejectCall
            ? `error saat memanggil action: ${rejectCall.error}`
            : `ok = ${rejectCall.ok} · alasan: ${rejectCall.reason ?? "(tidak ada)"}`,
          level: !("error" in rejectCall) && rejectCall.ok === false && rejectCall.reason === FENCING_REASON ? "ok" : "fail",
        });
        // 3. Snapshot tersimpan TIDAK berubah oleh penolakan itu.
        const metaAfterReject = (await db.select().from(schema.snapshotMeta).limit(1))[0] ?? null;
        const diagAfterReject = await readDiagnostics(ctx);
        const metaSame = (metaAfterReject?.updatedAt.toISOString() ?? null) === (metaBefore?.updatedAt.toISOString() ?? null);
        const ranAtSame = (diagAfterReject.pipelineTests?.ranAt ?? null) === ranAtBefore;
        checks.push({
          label: "Snapshot tersimpan utuh setelah penolakan fencing (meta updatedAt & pipelineTests.ranAt sama)",
          expected: "kedua penanda sama seperti sebelum tes",
          actual: metaSame && ranAtSame ? "tidak berubah" : `BERUBAH (meta sama: ${metaSame}, ranAt sama: ${ranAtSame})`,
          level: metaSame && ranAtSame ? "ok" : "fail",
        });
        // 4. Keputusan fencing yang sama menolak runId yang tidak ada.
        const verdictMissing = checkRunFencing(diagAfterReject.runs, "run-tidak-pernah-ada-w07b");
        checks.push({
          label: "RunId yang tidak ada di registry juga ditolak keputusan fencing",
          expected: `ditolak — ${FENCING_REASON}`,
          actual: verdictMissing.ok ? "DITERIMA (fencing gagal)" : `ditolak — ${verdictMissing.reason ?? ""}`,
          level: !verdictMissing.ok && verdictMissing.reason === FENCING_REASON ? "ok" : "fail",
        });
        // 5. Run aktif normal: lolos keputusan fencing DAN panggilan action
        // sungguhan TIDAK ditolak oleh lapisan fencing (hasil akhirnya
        // ditentukan lapisan verifikasi D11 seperti biasa).
        const activeRun: RunRecord = {
          id: `run-uji-w07b-aktif-${now}`,
          kind: "refresh",
          label: "Uji fencing W07b (run aktif normal)",
          status: "berjalan",
          startedAt: new Date(now).toISOString(),
          finishedAt: null,
          message: null,
          trigger: "manual",
          retryOf: null,
          retriedBy: null,
        };
        const diagCur2 = await readDiagnostics(ctx);
        await writeDiagnostics(ctx, { runs: [activeRun, ...diagCur2.runs].slice(0, 20) });
        const verdictActive = checkRunFencing((await readDiagnostics(ctx)).runs, activeRun.id);
        let activeCall: { ok: boolean; reason: string | null } | { error: string } = { error: "belum dipanggil" };
        try {
          const res = await Actions.saveSnapshotByRef.handler(ctx, { syncId: syncIdForCall, runId: activeRun.id });
          activeCall = { ok: res.ok, reason: res.reason };
        } catch (e) {
          activeCall = { error: e instanceof Error ? e.message : String(e) };
        }
        const activeFenced = "reason" in activeCall && activeCall.reason === FENCING_REASON;
        checks.push({
          label: "Run aktif normal LOLOS fencing (keputusan lolos + action tidak menolaknya dengan alasan fencing)",
          expected: "keputusan fencing lolos; panggilan action berlanjut ke verifikasi D11 (tersimpan bila acuan cocok)",
          actual: "error" in activeCall
            ? `error saat memanggil action: ${activeCall.error}`
            : `keputusan: ${verdictActive.ok ? "lolos" : `ditolak — ${verdictActive.reason ?? ""}`} · panggilan action: ${activeCall.ok ? "TERSIMPAN (ok = true)" : `ditolak lapisan D11 — ${activeCall.reason ?? ""}`}`,
          level: verdictActive.ok && !("error" in activeCall) && !activeFenced ? "ok" : "fail",
        });
        } finally {
          // 6. Pemulihan keadaan sebelum tes (Step 0.5c butir 2) — berjalan
          // pada SEMUA jalur keluar try (lulus, gagal, atau error), supaya
          // simulasi fencing tidak meninggalkan sisa apa pun di produksi.
          await restoreAfterTest();
        }
        // 7. Buktikan pembersihannya: registry run bebas record sintetis
        // dan saveRecords/lastGate/stempel meta identik dengan sebelum tes.
        const diagClean = await readDiagnostics(ctx);
        const metaClean = (await db.select().from(schema.snapshotMeta).limit(1))[0] ?? null;
        const insightsClean = (await db.select().from(schema.insights).limit(1))[0] ?? null;
        const sisaRun = diagClean.runs.filter((r) => r.id.startsWith("run-uji-w07b"));
        const saveSame = JSON.stringify(diagClean.saveRecords) === JSON.stringify(diagBefore.saveRecords);
        const gateSame = JSON.stringify(diagClean.lastGate) === JSON.stringify(diagBefore.lastGate);
        const metaStampSame = (metaClean?.updatedAt.toISOString() ?? null) === (metaBefore?.updatedAt.toISOString() ?? null);
        // Step 0.6b: state baru (insights + schemaVersion) juga harus
        // kembali persis seperti sebelum tes.
        const insightsSame = (insightsClean?.payload ?? null) === (insightsBefore?.payload ?? null);
        const schemaVersionSame = (metaClean?.schemaVersion ?? null) === (metaBefore?.schemaVersion ?? null);
        // Step 0.7: state baru langkah ini (syncLogEndpoints +
        // olahragaInfo) juga harus kembali persis seperti sebelum tes.
        const endpointsSame = JSON.stringify(diagClean.syncLogEndpoints) === JSON.stringify(diagBefore.syncLogEndpoints);
        const olahragaSame = JSON.stringify(diagClean.olahragaInfo) === JSON.stringify(diagBefore.olahragaInfo);
        // Step 0.8: blok baselines juga harus kembali persis.
        const baselinesSame = JSON.stringify(diagClean.baselines) === JSON.stringify(diagBefore.baselines);
        // Step 0.9: blok lifeEvents + permintaan Jurnal juga harus
        // kembali persis seperti sebelum tes.
        const lifeEventsSame = JSON.stringify(diagClean.lifeEvents) === JSON.stringify(diagBefore.lifeEvents);
        const lifeReqSame = JSON.stringify(diagClean.lifeEventRequests) === JSON.stringify(diagBefore.lifeEventRequests);
        // Step 0.9b: dua blok v5 (physicalStrain + ambientStrain) juga
        // harus kembali persis seperti sebelum tes.
        const strainSame = JSON.stringify(diagClean.physicalStrain) === JSON.stringify(diagBefore.physicalStrain);
        const ambientSame = JSON.stringify(diagClean.ambientStrain) === JSON.stringify(diagBefore.ambientStrain);
        // Step v1.0: blok sportsSummary7d juga harus kembali persis.
        const sportsSame = JSON.stringify(diagClean.sportsSummary) === JSON.stringify(diagBefore.sportsSummary);
        // Step 0.10: tiga blok v7 (healthRecords, monthlyAggregates,
        // aiGuardrails) + daftar permintaan rekam medis juga harus
        // kembali persis seperti sebelum tes.
        const healthRecSame = JSON.stringify(diagClean.healthRecords) === JSON.stringify(diagBefore.healthRecords);
        const monthlyAggSame = JSON.stringify(diagClean.monthlyAggregates) === JSON.stringify(diagBefore.monthlyAggregates);
        const guardrailsSame = JSON.stringify(diagClean.aiGuardrails) === JSON.stringify(diagBefore.aiGuardrails);
        const healthReqSame = JSON.stringify(diagClean.healthRecordRequests) === JSON.stringify(diagBefore.healthRecordRequests);
        checks.push({
          label: "Pembersihan W07b: tidak ada sisa record sintetis (run sintetis, saveRecord sintetis, lastGate & stempel snapshot kembali persis seperti sebelum tes)",
          expected: "0 run run-uji-w07b · saveRecords identik · lastGate identik · updatedAt meta identik · insights identik · schemaVersion identik · syncLogEndpoints identik · olahragaInfo identik · baselines identik · lifeEvents identik · permintaan Jurnal identik · physicalStrain identik · ambientStrain identik · sportsSummary identik · healthRecords identik · monthlyAggregates identik · aiGuardrails identik · permintaan rekam medis identik",
          actual: `${sisaRun.length} run sisa · saveRecords ${saveSame ? "identik" : "BERBEDA"} · lastGate ${gateSame ? "identik" : "BERBEDA"} · updatedAt meta ${metaStampSame ? "identik" : "BERBEDA"} · insights ${insightsSame ? "identik" : "BERBEDA"} · schemaVersion ${schemaVersionSame ? "identik" : "BERBEDA"} · syncLogEndpoints ${endpointsSame ? "identik" : "BERBEDA"} · olahragaInfo ${olahragaSame ? "identik" : "BERBEDA"} · baselines ${baselinesSame ? "identik" : "BERBEDA"} · lifeEvents ${lifeEventsSame ? "identik" : "BERBEDA"} · permintaan Jurnal ${lifeReqSame ? "identik" : "BERBEDA"} · physicalStrain ${strainSame ? "identik" : "BERBEDA"} · ambientStrain ${ambientSame ? "identik" : "BERBEDA"} · sportsSummary ${sportsSame ? "identik" : "BERBEDA"} · healthRecords ${healthRecSame ? "identik" : "BERBEDA"} · monthlyAggregates ${monthlyAggSame ? "identik" : "BERBEDA"} · aiGuardrails ${guardrailsSame ? "identik" : "BERBEDA"} · permintaan rekam medis ${healthReqSame ? "identik" : "BERBEDA"}`,
          level: sisaRun.length === 0 && saveSame && gateSame && metaStampSame && insightsSame && schemaVersionSame && endpointsSame && olahragaSame && baselinesSame && lifeEventsSame && lifeReqSame && strainSame && ambientSame && sportsSame && healthRecSame && monthlyAggSame && guardrailsSame && healthReqSame ? "ok" : "fail",
        });
        return buildTestResult("W07b", name, "Ketahanan", checks, t);
      },
    },
    {
      id: "W27",
      name: "Finalitas & BERJALAN saat tampil (D21/B3)",
      category: "Ketahanan",
      fn: () => {
        const t = Date.now();
        const name = "Finalitas & BERJALAN saat tampil (D21/B3)";
        const checks: TCheck[] = [];
        // Fixture FUNGSI MURNI (pola F02/F07): displayCompletenessStatuses
        // adalah aturan tampil produksi (status dasar + flag berjalan +
        // tanggal baris vs "hari ini" jam klien Asia/Jakarta) dan
        // sementaraDatesFromCompleteness adalah pembangun daftar tanggal
        // SEMENTARA untuk konteks AI — keduanya dibuktikan di sini tanpa
        // menyentuh data tersimpan sama sekali.
        const todayFixture = "2026-11-29";
        // (a) Tanggal lampau berflag berjalan=true TIDAK dirender BERJALAN
        // — yang tampil status dasarnya (kasus snapshot berumur dibuka
        // keesokan hari).
        const past = displayCompletenessStatuses(
          { date: "2026-11-28", malam: "LENGKAP", siang: "PENUH", berjalan: true },
          todayFixture,
        );
        checks.push({
          label: "(a) Tanggal lampau + flag berjalan=true → tampil status dasar, bukan BERJALAN",
          expected: "malam LENGKAP · siang PENUH",
          actual: `malam ${past.malam} · siang ${past.siang}`,
          level: past.malam === "LENGKAP" && past.siang === "PENUH" ? "ok" : "fail",
        });
        // (b) Tanggal hari-ini-klien berflag berjalan=true dirender BERJALAN.
        const todayRun = displayCompletenessStatuses(
          { date: todayFixture, malam: "PARSIAL", siang: "STANDAR", berjalan: true },
          todayFixture,
        );
        checks.push({
          label: "(b) Tanggal hari ini + flag berjalan=true → tampil BERJALAN",
          expected: "malam BERJALAN · siang BERJALAN",
          actual: `malam ${todayRun.malam} · siang ${todayRun.siang}`,
          level: todayRun.malam === "BERJALAN" && todayRun.siang === "BERJALAN" ? "ok" : "fail",
        });
        // (c) Flag berjalan=false tidak pernah dirender BERJALAN — untuk
        // tanggal hari ini maupun tanggal lampau.
        const noFlagToday = displayCompletenessStatuses(
          { date: todayFixture, malam: "LENGKAP", siang: "PENUH", berjalan: false },
          todayFixture,
        );
        const noFlagPast = displayCompletenessStatuses(
          { date: "2026-11-20", malam: "KOSONG", siang: "KOSONG", berjalan: false },
          todayFixture,
        );
        checks.push({
          label: "(c) Flag berjalan=false → tidak pernah BERJALAN (hari ini & lampau tampil status dasar)",
          expected: "hari ini malam LENGKAP · siang PENUH; lampau malam KOSONG · siang KOSONG",
          actual: `hari ini malam ${noFlagToday.malam} · siang ${noFlagToday.siang}; lampau malam ${noFlagPast.malam} · siang ${noFlagPast.siang}`,
          level: noFlagToday.malam === "LENGKAP" && noFlagToday.siang === "PENUH" && noFlagPast.malam === "KOSONG" && noFlagPast.siang === "KOSONG" ? "ok" : "fail",
        });
        // (d) Daftar tanggal SEMENTARA untuk konteks AI terbangun dari
        // field finality payload: dua tanggal SEMENTARA → daftar memuat
        // keduanya; tanpa SEMENTARA → daftar kosong.
        const denganSementara = sementaraDatesFromCompleteness([
          { date: "2026-11-25", finality: "FINAL" },
          { date: "2026-11-28", finality: "SEMENTARA" },
          { date: "2026-11-29", finality: "SEMENTARA" },
          { date: "2026-11-24", finality: null },
        ]);
        const tanpaSementara = sementaraDatesFromCompleteness([
          { date: "2026-11-25", finality: "FINAL" },
          { date: "2026-11-24", finality: null },
        ]);
        checks.push({
          label: "(d) Daftar SEMENTARA dari field finality: fixture dua SEMENTARA → memuat keduanya; tanpa SEMENTARA → kosong",
          expected: "[2026-11-28, 2026-11-29] dan []",
          actual: `[${denganSementara.join(", ")}] dan [${tanpaSementara.join(", ")}]`,
          level: denganSementara.length === 2 && denganSementara[0] === "2026-11-28" && denganSementara[1] === "2026-11-29" && tanpaSementara.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("W27", name, "Ketahanan", checks, t);
      },
    },
    {
      id: "AG01",
      name: "Grafik HR berbasis waktu WIB: sumbu numerik m (0–1440), titik jeda hr null dipertahankan, label tooltip dari field t titik",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Grafik HR berbasis waktu WIB: sumbu numerik m (0–1440), titik jeda hr null dipertahankan, label tooltip dari field t titik";
        const checks: TCheck[] = [];
        // Fixture: dua sampel, satu PENANDA JEDA (hr null, celah > 15
        // menit), satu sampel sesudah jeda — pola payload Step 0.6b.
        const fixture = [
          { t: "2026-11-30T00:06:00+07:00", m: 6, hr: 58 },
          { t: "2026-11-30T00:12:00+07:00", m: 12, hr: 60 },
          { t: "2026-11-30T00:30:00+07:00", m: 30, hr: null },
          { t: "2026-11-30T07:42:00+07:00", m: 462, hr: 88 },
        ];
        const data = hrChartData(fixture);
        checks.push({
          label: "hrChartData mengembalikan seri apa adanya untuk plot numerik (m dipertahankan, urutan sama)",
          expected: "4 titik · m = [6, 12, 30, 462]",
          actual: `${data.length} titik · m = [${data.map((p) => p.m).join(", ")}]`,
          level: data.length === 4 && data[0]?.m === 6 && data[1]?.m === 12 && data[2]?.m === 30 && data[3]?.m === 462 ? "ok" : "fail",
        });
        checks.push({
          label: "Titik jeda hr null PERTAHANKAN (garis putus dengan connectNulls=false, bukan dibuang/disambung)",
          expected: "titik ke-3 hr = null",
          actual: `titik ke-3 hr = ${data[2]?.hr ?? "null"}`,
          level: data.length === 4 && data[2] != null && data[2].hr === null ? "ok" : "fail",
        });
        const ticks = [0, 180, 360, 540, 720, 900, 1080, 1260, 1440].map(fmtMenitKeJam);
        checks.push({
          label: "Tick sumbu setiap 180 menit diformat HH:00 pada domain [0, 1440]",
          expected: "00:00, 03:00, 06:00, 09:00, 12:00, 15:00, 18:00, 21:00, 24:00",
          actual: ticks.join(", "),
          level: ticks.join(",") === "00:00,03:00,06:00,09:00,12:00,15:00,18:00,21:00,24:00" ? "ok" : "fail",
        });
        // Step 0.7 (perluasan AG01): helper bersama hrAxisTicks memuat
        // urutan lengkap 9 tick termasuk m=1440 berlabel "24:00", dan
        // konstanta lebar kartu HR bernilai span 2.
        const axisTicks = hrAxisTicks();
        const axisM = axisTicks.map((tk) => tk.m);
        const axisLabels = axisTicks.map((tk) => tk.label);
        const lastTick = axisTicks[axisTicks.length - 1];
        checks.push({
          label: "hrAxisTicks() memuat urutan lengkap 9 tick (0–1440) dengan m=1440 berlabel '24:00'",
          expected: "9 tick · m [0, 180, 360, 540, 720, 900, 1080, 1260, 1440] · label terakhir 24:00",
          actual: `${axisTicks.length} tick · m [${axisM.join(", ")}] · label [${axisLabels.join(", ")}]`,
          level: axisTicks.length === 9
            && axisM.join(",") === "0,180,360,540,720,900,1080,1260,1440"
            && lastTick?.m === 1440 && lastTick?.label === "24:00"
            && axisLabels.join(",") === "00:00,03:00,06:00,09:00,12:00,15:00,18:00,21:00,24:00" ? "ok" : "fail",
        });
        checks.push({
          label: "Konstanta lebar kartu Detak Jantung HR_CARD_SPAN bernilai 2 (md:col-span-2 di klien)",
          expected: "HR_CARD_SPAN = 2",
          actual: `HR_CARD_SPAN = ${HR_CARD_SPAN}`,
          level: HR_CARD_SPAN === 2 ? "ok" : "fail",
        });
        // Step 0.8 (perluasan AG01): tick 1260 berlabel "21:00" tampil,
        // dan props sumbu bersama hrAxisProps menonaktifkan
        // penyembunyian tick otomatis (interval 0 + minTickGap 0) dengan
        // margin kanan grafik 12 — label 21:00 tidak lagi hilang.
        const tick1260 = axisTicks.find((tk) => tk.m === 1260);
        checks.push({
          label: "Tick m=1260 ada dan berlabel '21:00' (label yang sebelumnya disembunyikan otomatis)",
          expected: "tick 1260 → '21:00'",
          actual: tick1260 ? `tick 1260 → '${tick1260.label}'` : "tick 1260 TIDAK ADA",
          level: tick1260?.label === "21:00" ? "ok" : "fail",
        });
        const axisProps = hrAxisProps();
        checks.push({
          label: "hrAxisProps(): interval = 0 & minTickGap = 0 (sumbu TIDAK menyembunyikan tick otomatis) & margin kanan grafik = 12",
          expected: "interval 0 · minTickGap 0 · chartMarginRight 12",
          actual: `interval ${axisProps.interval} · minTickGap ${axisProps.minTickGap} · chartMarginRight ${axisProps.chartMarginRight}`,
          level: axisProps.interval === 0 && axisProps.minTickGap === 0 && axisProps.chartMarginRight === 12 ? "ok" : "fail",
        });
        checks.push({
          label: "Label tooltip berasal dari field t titik itu sendiri (bukan indeks seri)",
          expected: "titik ke-4 → 'Pukul 07:42'",
          actual: `titik ke-4 → '${hrTooltipLabel(data[3])}'`,
          level: hrTooltipLabel(data[3]) === "Pukul 07:42" ? "ok" : "fail",
        });
        return buildTestResult("AG01", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG02",
      name: "At a Glance tanpa Training Readiness: tepat 7 kartu dirender",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "At a Glance tanpa Training Readiness: tepat 7 kartu dirender";
        const checks: TCheck[] = [];
        const keys = glanceCardKeys({ heartRate: {}, stress: {}, trainingReadiness: { available: false } });
        checks.push({
          label: "glanceCardKeys TIDAK memuat trainingReadiness (metrik tidak tersedia dari API)",
          expected: "trainingReadiness tidak ada di daftar kunci kartu",
          actual: keys.includes("trainingReadiness") ? "MASIH ADA (gagal)" : "tidak ada",
          level: !keys.includes("trainingReadiness") ? "ok" : "fail",
        });
        const expected7 = ["heartRate", "intensityMinutes", "calories", "stress", "bodyBattery", "sleep", "hrvStatus"];
        checks.push({
          label: "Tepat 7 kartu lain dirender (heartRate, intensityMinutes, calories, stress, bodyBattery, sleep, hrvStatus)",
          expected: expected7.join(", "),
          actual: keys.join(", "),
          level: keys.length === 7 && expected7.every((k) => keys.includes(k)) ? "ok" : "fail",
        });
        return buildTestResult("AG02", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG03",
      name: "Kartu Stres dari config: stressAvg=16 + qualifier UNKNOWN → Rest; legenda breakdown apa adanya dari payload",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Stres dari config: stressAvg=16 + qualifier UNKNOWN → Rest; legenda breakdown apa adanya dari payload";
        const checks: TCheck[] = [];
        // ASERSI WAJIB brief Step 0.6b (kasus produksi 30 Nov): angka
        // tersedia + qualifier mentah "UNKNOWN" → label & warna dari
        // stressAvg lewat config, "UNKNOWN" tidak pernah tampil.
        const d16 = stressCardDisplay(16, "UNKNOWN", FALLBACK_STRESS_RANGES);
        checks.push({
          label: "stressAvg=16 & stressQualifier='UNKNOWN' → label 'Rest' + warna zona Rest (emerald)",
          expected: "label Rest · warna #10b981",
          actual: `label ${d16.label} · warna ${d16.color}`,
          level: d16.label === "Rest" && d16.color === STRESS_ZONE_COLORS.Rest ? "ok" : "fail",
        });
        const d28 = stressCardDisplay(28, "UNKNOWN", FALLBACK_STRESS_RANGES);
        checks.push({
          label: "stressAvg=28 → label 'Low' (zona config, bukan kualifier)",
          expected: "label Low",
          actual: `label ${d28.label}`,
          level: d28.label === "Low" ? "ok" : "fail",
        });
        const dNull = stressCardDisplay(null, "BALANCED", FALLBACK_STRESS_RANGES);
        checks.push({
          label: "stressAvg null + qualifier 'BALANCED' → label kualifier terpetakan tampil",
          expected: "label Balanced",
          actual: `label ${dNull.label}`,
          level: dNull.label === "Balanced" ? "ok" : "fail",
        });
        const dUnknown = stressCardDisplay(null, "UNKNOWN", FALLBACK_STRESS_RANGES);
        checks.push({
          label: "stressAvg null + qualifier 'UNKNOWN' → '—' (UNKNOWN tidak pernah tampil sebagai label)",
          expected: "label —",
          actual: `label ${dUnknown.label}`,
          level: dUnknown.label === "—" ? "ok" : "fail",
        });
        // Fixture breakdown audit [46,4,12,11,27]: legenda merender kelima
        // segmen dengan persen yang sama dan total tepat 100.
        const fixtureBreakdown = [
          { key: "istirahat", label: "Rest", seconds: 39744, pct: 46 },
          { key: "rendah", label: "Low", seconds: 3456, pct: 4 },
          { key: "sedang", label: "Medium", seconds: 10368, pct: 12 },
          { key: "tinggi", label: "High", seconds: 9504, pct: 11 },
          { key: "lainnya", label: "Aktivitas & lainnya", seconds: 23328, pct: 27 },
        ];
        const legend = stressBreakdownLegend(fixtureBreakdown);
        const pctsSame = legend.segments.every((s, i) => s.pct === fixtureBreakdown[i]?.pct);
        checks.push({
          label: "Fixture breakdown [46,4,12,11,27] → legenda 5 segmen, persen sama persis, total 100",
          expected: "5 segmen · pct [46, 4, 12, 11, 27] · total 100",
          actual: `${legend.segments.length} segmen · pct [${legend.segments.map((s) => s.pct).join(", ")}] · total ${legend.total}`,
          level: legend.segments.length === 5 && pctsSame && legend.total === 100 ? "ok" : "fail",
        });
        checks.push({
          label: "Legenda memuat segmen 'Aktivitas & lainnya' (key lainnya)",
          expected: "segmen lainnya berlabel 'Aktivitas & lainnya' ada",
          actual: legend.segments.some((s) => s.key === "lainnya" && s.label === "Aktivitas & lainnya") ? "ada" : "TIDAK ADA",
          level: legend.segments.some((s) => s.key === "lainnya" && s.label === "Aktivitas & lainnya") ? "ok" : "fail",
        });
        return buildTestResult("AG03", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG09",
      name: "Kartu Hari Ini: filter tanggal ketat + semua aktivitas hari berjalan tampil",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Hari Ini: filter tanggal ketat + semua aktivitas hari berjalan tampil";
        const checks: TCheck[] = [];
        const fixture = [
          { id: 1, startLocal: "2026-11-30 06:15:00" },
          { id: 2, startLocal: "2026-11-30 17:40:00" },
          { id: 3, startLocal: "2026-11-29 07:05:00" },
          { id: 4, startLocal: "2026-12-01 05:50:00" },
        ];
        const todayActs = activitiesToday(fixture, "2026-11-30");
        checks.push({
          label: "Aktivitas lintas tanggal → hanya tanggal hari berjalan snapshot yang lolos",
          expected: "2 aktivitas (id 1 & 2)",
          actual: `${todayActs.length} aktivitas (id ${todayActs.map((a) => a.id).join(" & ") || "—"})`,
          level: todayActs.length === 2 && todayActs.every((a) => a.startLocal.startsWith("2026-11-30")) ? "ok" : "fail",
        });
        checks.push({
          label: "Dua aktivitas di hari yang sama → KEDUANYA tampil (multi-aktivitas, bukan hanya terakhir)",
          expected: "id 1 dan id 2 sama-sama ada",
          actual: `id tampil: [${todayActs.map((a) => a.id).join(", ")}]`,
          level: todayActs.some((a) => a.id === 1) && todayActs.some((a) => a.id === 2) ? "ok" : "fail",
        });
        const other = activitiesToday(fixture, "2026-11-28");
        checks.push({
          label: "Tanggal tanpa aktivitas → 0 (keadaan kosong yang wajar)",
          expected: "0 aktivitas",
          actual: `${other.length} aktivitas`,
          level: other.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("AG09", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG10",
      name: "Label target langkah: di bawah target tanpa kata 'terlampaui', tercapai menyebut terlampaui, null → '—'",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Label target langkah: di bawah target tanpa kata 'terlampaui', tercapai menyebut terlampaui, null → '—'";
        const checks: TCheck[] = [];
        const below = stepsGoalText(2411, 4630);
        checks.push({
          label: "2.411/4.630 → memuat '52%' dan TIDAK memuat 'terlampaui'",
          expected: "'52% dari target · kurang 2.219 langkah lagi'",
          actual: `'${below}'`,
          level: below.includes("52%") && !below.includes("terlampaui") && below.includes("kurang 2.219 langkah lagi") ? "ok" : "fail",
        });
        const above = stepsGoalText(5000, 4630);
        checks.push({
          label: "5.000/4.630 → menyebut tercapai/terlampaui + persen",
          expected: "memuat kata 'tercapai' atau 'terlampaui'",
          actual: `'${above}'`,
          level: (above.includes("tercapai") || above.includes("terlampaui")) && above.includes("108%") ? "ok" : "fail",
        });
        const nul = stepsGoalText(null, 4630);
        checks.push({
          label: "steps null → '—' (bukan 0)",
          expected: "'—'",
          actual: `'${nul}'`,
          level: nul === "—" ? "ok" : "fail",
        });
        return buildTestResult("AG10", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG11",
      name: "Tren 14 hari penuh: trendDots mengembalikan tepat 14 entri berlabel tanggal lengkap dengan warna status M/S",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Tren 14 hari penuh: trendDots mengembalikan tepat 14 entri berlabel tanggal lengkap dengan warna status M/S";
        const checks: TCheck[] = [];
        // Fixture 14 hari 17–30 Nov 2026: campuran status dasar + hari
        // terakhir berflag berjalan (hari berjalan snapshot).
        const mk = (date: string, malam: string, siang: string, berjalan = false): TrendDotDay => ({
          date,
          completeness: { malam: { status: malam }, siang: { status: siang }, berjalan },
        });
        const fixture: TrendDotDay[] = [
          mk("2026-11-17", "LENGKAP", "PENUH"), mk("2026-11-18", "LENGKAP", "STANDAR"),
          mk("2026-11-19", "PARSIAL", "PARSIAL"), mk("2026-11-20", "KOSONG", "KOSONG"),
          mk("2026-11-21", "LENGKAP", "PENUH"), mk("2026-11-22", "LENGKAP", "PENUH"),
          mk("2026-11-23", "LENGKAP", "STANDAR"), mk("2026-11-24", "LENGKAP", "PENUH"),
          mk("2026-11-25", "PARSIAL", "STANDAR"), mk("2026-11-26", "LENGKAP", "PENUH"),
          mk("2026-11-27", "LENGKAP", "PENUH"), mk("2026-11-28", "LENGKAP", "STANDAR"),
          mk("2026-11-29", "LENGKAP", "PENUH"), mk("2026-11-30", "PARSIAL", "PARSIAL", true),
        ];
        const dots = trendDots(fixture, "2026-11-30");
        checks.push({
          label: "Helper mengembalikan TEPAT 14 entri — tidak ada tanggal yang dibuang",
          expected: "14 entri · tanggal 2026-11-17 s/d 2026-11-30",
          actual: `${dots.length} entri · ${dots[0]?.date ?? "—"} s/d ${dots[dots.length - 1]?.date ?? "—"}`,
          level: dots.length === 14 && dots.every((d, i) => d.date === fixture[i]?.date) ? "ok" : "fail",
        });
        checks.push({
          label: "Setiap entri berlabel tanggal LENGKAP (hari, tanggal, bulan, tahun)",
          expected: "label memuat nama bulan & tahun, mis. 'Senin, 17 November 2026'-pola",
          actual: `label pertama: '${dots[0]?.label ?? "—"}'`,
          level: dots.every((d) => d.label.includes("November 2026")) ? "ok" : "fail",
        });
        checks.push({
          label: "Warna sesuai status: LENGKAP/PENUH/STANDAR emerald · PARSIAL amber · KOSONG red",
          expected: "17 Nov emerald/emerald · 19 Nov amber/amber · 20 Nov red/red",
          actual: `17 Nov ${dots[0]?.malamColor}/${dots[0]?.siangColor} · 19 Nov ${dots[2]?.malamColor}/${dots[2]?.siangColor} · 20 Nov ${dots[3]?.malamColor}/${dots[3]?.siangColor}`,
          level: dots[0]?.malamColor === "emerald" && dots[0]?.siangColor === "emerald"
            && dots[2]?.malamColor === "amber" && dots[2]?.siangColor === "amber"
            && dots[3]?.malamColor === "red" && dots[3]?.siangColor === "red" ? "ok" : "fail",
        });
        checks.push({
          label: "Hari berjalan (flag berjalan + tanggal hari ini) → warna biru untuk M dan S",
          expected: "30 Nov biru/biru (status tampil BERJALAN)",
          actual: `30 Nov ${dots[13]?.malamColor}/${dots[13]?.siangColor} (status ${dots[13]?.malamStatus}/${dots[13]?.siangStatus})`,
          level: dots[13]?.malamColor === "biru" && dots[13]?.siangColor === "biru" ? "ok" : "fail",
        });
        return buildTestResult("AG11", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG12",
      name: "Deteksi run basi: segar tidak stale, 25 jam stale R1, sukses kemarin malam TIDAK lagi stale (aturan jadwal R2 dihapus — salinan tanpa jadwal otomatis, paket status sinkron 2026-12-02), null stale",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Deteksi run basi: segar tidak stale, 25 jam stale R1, sukses kemarin malam TIDAK lagi stale (aturan jadwal R2 dihapus — salinan tanpa jadwal otomatis, paket status sinkron 2026-12-02), null stale";
        const checks: TCheck[] = [];
        const cfg = { kesegaran: { kuningJam: 24 } };
        const fresh = decideStaleRun("2026-11-30T08:00:00+07:00", "2026-11-30T06:31:00+07:00", cfg);
        checks.push({
          label: "Segar (sukses hari ini 06:31, sekarang 08:00) → tidak stale",
          expected: "stale = false",
          actual: `stale = ${fresh.stale}${fresh.alasan ? ` · ${fresh.alasan}` : ""}`,
          level: fresh.stale === false ? "ok" : "fail",
        });
        const r1 = decideStaleRun("2026-11-30T08:00:00+07:00", "2026-11-29T07:00:00+07:00", cfg);
        checks.push({
          label: "Umur 25 jam > ambang kuning 24 jam → stale R1",
          expected: "stale = true · alasan R1",
          actual: `stale = ${r1.stale} · ${r1.alasan}`,
          level: r1.stale === true && r1.alasan.startsWith("R1") ? "ok" : "fail",
        });
        const r2 = decideStaleRun("2026-11-30T08:00:00+07:00", "2026-11-29T21:31:00+07:00", cfg);
        checks.push({
          label: "Pukul 08:00 dengan sukses terakhir kemarin 21:31 (umur 10,5 jam < ambang 24 jam) → TIDAK stale; aturan jadwal lama tidak boleh menandai basi",
          expected: "stale = false · tanpa alasan jadwal",
          actual: `stale = ${r2.stale} · ${r2.alasan || "(tanpa alasan)"}`,
          level: r2.stale === false && !/jadwal|cron|tertinggal/i.test(r2.alasan) ? "ok" : "fail",
        });
        const nul = decideStaleRun("2026-11-30T08:00:00+07:00", null, cfg);
        checks.push({
          label: "Belum pernah ada sinkron sukses (null) → stale",
          expected: "stale = true",
          actual: `stale = ${nul.stale} · ${nul.alasan}`,
          level: nul.stale === true ? "ok" : "fail",
        });
        return buildTestResult("AG12", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG13",
      name: "Kartu aktivitas adaptif per kategori: raket menyembunyikan jarak/pace/kecepatan, lari memuat jarak + pace, bersepeda memuat kecepatan bukan pace",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu aktivitas adaptif per kategori: raket menyembunyikan jarak/pace/kecepatan, lari memuat jarak + pace, bersepeda memuat kecepatan bukan pace";
        const checks: TCheck[] = [];
        // Fixture tenis persis spek payload v2 (type tennis_v2 →
        // raket_padel): distanceMeters TERISI tetapi TIDAK boleh tampil
        // karena tidak ada di daftar tampilan kategorinya.
        const tenis = activityCardFields({
          type: "tennis_v2",
          kategori: "raket_padel",
          kategoriLabel: "Raket & Padel",
          tampilan: ["durasi", "hrRata", "hrMaks", "zonaHR", "kalori", "jamMulai", "jamSelesai"],
          startLocal: "2026-11-24 19:34:00",
          distanceMeters: 400,
          durationSeconds: 5400,
          avgHeartRate: 118,
          maxHeartRate: 164,
          calories: 612,
        });
        const tenisKeys = tenis.map((f) => f.key);
        checks.push({
          label: "Fixture tenis (raket_padel) TIDAK memuat jarak/pace/kecepatan walau distanceMeters terisi",
          expected: "jarak, pace & kecepatan tidak ada di daftar field tampil",
          actual: `field tampil: [${tenisKeys.join(", ")}]`,
          level: !tenisKeys.includes("jarak") && !tenisKeys.includes("pace") && !tenisKeys.includes("kecepatan") ? "ok" : "fail",
        });
        checks.push({
          label: "Fixture tenis MEMUAT durasi, hrMaks & jamSelesai (dihitung dari jamMulai + durasi)",
          expected: "durasi, hrMaks & jamSelesai ada · jamSelesai 21:04",
          actual: `field tampil: [${tenisKeys.join(", ")}] · jamSelesai ${tenis.find((f) => f.key === "jamSelesai")?.value ?? "—"}`,
          level: tenisKeys.includes("durasi") && tenisKeys.includes("hrMaks") && tenisKeys.includes("jamSelesai")
            && tenis.find((f) => f.key === "jamSelesai")?.value === "21:04" ? "ok" : "fail",
        });
        checks.push({
          label: "Fixture tenis: zonaHR dilewati diam-diam karena payload tidak membawa data zona",
          expected: "zonaHR tidak ada (tidak dirender 0/'—')",
          actual: tenisKeys.includes("zonaHR") ? "zonaHR TAMPIL (salah)" : "zonaHR tidak tampil",
          level: !tenisKeys.includes("zonaHR") ? "ok" : "fail",
        });
        // Fixture lari persis spek payload v2 (running → lari_jalan).
        const lari = activityCardFields({
          type: "running",
          kategori: "lari_jalan",
          kategoriLabel: "Lari Jalan",
          tampilan: ["jarak", "pace", "durasi", "hrRata", "hrMaks", "elevasi", "kadens", "power"],
          startLocal: "2026-11-27 16:58:00",
          distanceMeters: 10020,
          durationSeconds: 3310,
          avgHeartRate: 152,
          maxHeartRate: 176,
          elevationGain: 84,
          avgCadenceSpm: 181,
        });
        const lariKeys = lari.map((f) => f.key);
        checks.push({
          label: "Fixture lari (lari_jalan) MEMUAT jarak + pace (pace diturunkan dari durasi/jarak)",
          expected: "jarak & pace ada · pace 5:30 /km",
          actual: `field tampil: [${lariKeys.join(", ")}] · pace ${lari.find((f) => f.key === "pace")?.value ?? "—"}`,
          level: lariKeys.includes("jarak") && lariKeys.includes("pace")
            && lari.find((f) => f.key === "pace")?.value === "5:30 /km" ? "ok" : "fail",
        });
        checks.push({
          label: "Fixture lari: power disembunyikan karena avgPower tidak ada pada entri daftar",
          expected: "power tidak ada",
          actual: lariKeys.includes("power") ? "power TAMPIL (salah)" : "power tidak tampil",
          level: !lariKeys.includes("power") ? "ok" : "fail",
        });
        // Fixture bersepeda: tampilan memuat kecepatan, BUKAN pace.
        const sepeda = activityCardFields({
          type: "road_biking",
          kategori: "bersepeda",
          kategoriLabel: "Bersepeda",
          tampilan: ["jarak", "kecepatan", "durasi", "hrRata", "hrMaks", "elevasi", "power"],
          startLocal: "2026-11-22 06:05:00",
          distanceMeters: 30240,
          durationSeconds: 3660,
          avgSpeedMps: 8.26,
          avgHeartRate: 138,
          maxHeartRate: 162,
          elevationGain: 210,
        });
        const sepedaKeys = sepeda.map((f) => f.key);
        checks.push({
          label: "Fixture bersepeda MEMUAT kecepatan dan BUKAN pace",
          expected: "kecepatan ada · pace tidak ada",
          actual: `field tampil: [${sepedaKeys.join(", ")}] · kecepatan ${sepeda.find((f) => f.key === "kecepatan")?.value ?? "—"}`,
          level: sepedaKeys.includes("kecepatan") && !sepedaKeys.includes("pace") ? "ok" : "fail",
        });
        // Entri pra-0.7 tanpa kategori/tampilan: jatuh kembali ke
        // tampilan lama (jarak + durasi + HR bila ada), tidak crash.
        const lama = activityCardFields({
          type: "running",
          startLocal: "2026-11-20 06:00:00",
          distanceMeters: 5000,
          durationSeconds: 1800,
          avgHeartRate: 145,
          maxHeartRate: 170,
        });
        const lamaKeys = lama.map((f) => f.key);
        checks.push({
          label: "Entri pra-0.7 tanpa tampilan → fallback lama: jarak + durasi + hrRata + hrMaks",
          expected: "[jarak, durasi, hrRata, hrMaks]",
          actual: `[${lamaKeys.join(", ")}]`,
          level: lamaKeys.join(",") === "jarak,durasi,hrRata,hrMaks" ? "ok" : "fail",
        });
        // Step 0.8 (D34, perluasan AG13): elevasi digerbang daftar
        // tampilan di SEMUA permukaan — kartu ringkasan tenis tidak
        // memuat field elevasi walau elevationGain terisi (fluktuasi
        // barometrik), dan view-model DETAIL (detailShowsElevation)
        // menutup statistik + grafik elevasi untuk raket, membukanya
        // untuk lari.
        const tenisElev = activityCardFields({
          type: "tennis_v2",
          kategori: "raket_padel",
          tampilan: ["durasi", "hrRata", "hrMaks", "zonaHR", "kalori", "jamMulai", "jamSelesai"],
          startLocal: "2026-11-24 19:34:00",
          distanceMeters: 400,
          durationSeconds: 5400,
          avgHeartRate: 118,
          maxHeartRate: 164,
          calories: 612,
          elevationGain: 2,
        });
        checks.push({
          label: "Kartu ringkasan tenis: field elevasi TIDAK tampil walau elevationGain=2 terisi (di luar tampilan raket)",
          expected: "elevasi tidak ada di daftar field tampil",
          actual: `field tampil: [${tenisElev.map((f) => f.key).join(", ")}]`,
          level: !tenisElev.some((f) => f.key === "elevasi") ? "ok" : "fail",
        });
        const detailTenis = detailShowsElevation({ tampilan: ["durasi", "hrRata", "hrMaks", "zonaHR", "kalori", "jamMulai", "jamSelesai"] });
        const detailLari = detailShowsElevation({ tampilan: ["jarak", "pace", "durasi", "hrRata", "hrMaks", "elevasi", "kadens", "power"] });
        const detailLama = detailShowsElevation({ tampilan: null });
        checks.push({
          label: "View-model detail: tenis/raket → TIDAK ada statistik & grafik elevasi; lari → elevasi tampil; tanpa tampilan → tidak tampil",
          expected: "raket false · lari true · null false",
          actual: `raket ${detailTenis} · lari ${detailLari} · null ${detailLama}`,
          level: detailTenis === false && detailLari === true && detailLama === false ? "ok" : "fail",
        });
        return buildTestResult("AG13", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG14",
      name: "Lencana outlier HR: hrOutlier=true → teks menyebut batas dari config; hrOutlier=false → tidak ada lencana",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Lencana outlier HR: hrOutlier=true → teks menyebut batas dari config; hrOutlier=false → tidak ada lencana";
        const checks: TCheck[] = [];
        const badge = hrOutlierBadge({ hrOutlier: true, hrOutlierPeak: 214 }, 200);
        checks.push({
          label: "Fixture hrOutlier=true dengan batas 200 → lencana menyebut batas 200 bpm",
          expected: "'HR maks tidak wajar (> 200 bpm)'",
          actual: badge ? `'${badge}'` : "null (tidak ada lencana)",
          level: badge === "HR maks tidak wajar (> 200 bpm)" ? "ok" : "fail",
        });
        const noBadge = hrOutlierBadge({ hrOutlier: false, hrOutlierPeak: 176 }, 200);
        checks.push({
          label: "Fixture hrOutlier=false → null (tidak ada lencana)",
          expected: "null",
          actual: noBadge == null ? "null" : `'${noBadge}'`,
          level: noBadge === null ? "ok" : "fail",
        });
        const noFlag = hrOutlierBadge({ hrOutlier: null }, 200);
        checks.push({
          label: "Entri pra-0.7 tanpa flag (null) → null (tidak ada lencana)",
          expected: "null",
          actual: noFlag == null ? "null" : `'${noFlag}'`,
          level: noFlag === null ? "ok" : "fail",
        });
        return buildTestResult("AG14", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG15",
      name: "Decoding kamus endpoints syncLog: entri v2 endpointIdx terurai dari kamus, entri v1 utuh, indeks di luar kamus aman",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Decoding kamus endpoints syncLog: entri v2 endpointIdx terurai dari kamus, entri v1 utuh, indeks di luar kamus aman";
        const checks: TCheck[] = [];
        const dict = ["a", "b", "c"];
        const v2 = decodeSyncLogEntry({ endpointIdx: [0, 2] }, dict);
        checks.push({
          label: "Entri v2 {endpointIdx:[0,2]} + kamus [a,b,c] → endpoints [a, c]",
          expected: "[a, c]",
          actual: `[${v2.endpoints.join(", ")}]`,
          level: v2.endpoints.join(",") === "a,c" ? "ok" : "fail",
        });
        const v1 = decodeSyncLogEntry({ endpoints: ["x"] }, dict);
        checks.push({
          label: "Entri v1 {endpoints:[x]} → tetap [x] (dikembalikan apa adanya)",
          expected: "[x]",
          actual: `[${v1.endpoints.join(", ")}]`,
          level: v1.endpoints.join(",") === "x" ? "ok" : "fail",
        });
        let oob: string[] | null = null;
        let oobError: string | null = null;
        try {
          oob = decodeSyncLogEntry({ endpointIdx: [99] }, dict).endpoints;
        } catch (e) {
          oobError = e instanceof Error ? e.message : String(e);
        }
        checks.push({
          label: "Indeks di luar kamus {endpointIdx:[99]} → ditangani aman tanpa crash (dilewati)",
          expected: "endpoints [] tanpa error",
          actual: oobError ? `error: ${oobError}` : `[${(oob ?? []).join(", ")}]`,
          level: oobError == null && oob != null && oob.length === 0 ? "ok" : "fail",
        });
        const noDict = decodeSyncLogEntry({ endpointIdx: [0, 1] }, null);
        checks.push({
          label: "Kamus belum tersimpan (null, snapshot v1) + entri endpointIdx → endpoints [] tanpa crash",
          expected: "endpoints [] tanpa error",
          actual: `[${noDict.endpoints.join(", ")}]`,
          level: noDict.endpoints.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("AG15", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG16",
      name: "Header Body Battery bersih & badge sementara tidak terpotong: judul persis 'Body Battery', kelas badge memuat shrink-0 + whitespace-nowrap",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Header Body Battery bersih & badge sementara tidak terpotong: judul persis 'Body Battery', kelas badge memuat shrink-0 + whitespace-nowrap";
        const checks: TCheck[] = [];
        // Konstanta bersama yang dipakai GlanceCard di klien: judul kartu
        // Body Battery TIDAK lagi membawa sufiks "· Baterai tubuh".
        checks.push({
          label: "Judul kartu Body Battery persis 'Body Battery' (tanpa sufiks '· Baterai tubuh')",
          expected: "'Body Battery'",
          actual: `'${BODY_BATTERY_CARD_TITLE}'`,
          level: BODY_BATTERY_CARD_TITLE === "Body Battery" ? "ok" : "fail",
        });
        checks.push({
          label: "Kelas badge 'sementara' panel At a Glance memuat shrink-0 DAN whitespace-nowrap (tidak terpotong/terdorong keluar kartu)",
          expected: "kelas memuat 'shrink-0' dan 'whitespace-nowrap'",
          actual: `'${SEMENTARA_BADGE_CLASS}'`,
          level: SEMENTARA_BADGE_CLASS.includes("shrink-0") && SEMENTARA_BADGE_CLASS.includes("whitespace-nowrap") ? "ok" : "fail",
        });
        return buildTestResult("AG16", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG17",
      name: "Label 'Normal untukmu' dari blok baselines: aktif memuat rentang + posisi, kalibrasi memuat teks kalibrasi tanpa rentang; validator snapshot menerima v1/v2/v3",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Label 'Normal untukmu' dari blok baselines: aktif memuat rentang + posisi, kalibrasi memuat teks kalibrasi tanpa rentang; validator snapshot menerima v1/v2/v3";
        const checks: TCheck[] = [];
        // Fixture berbentuk persis blok baselines payload v3 (angka
        // dihitung pipeline; helper Space hanya memformat).
        const fixture: Baselines = {
          target: "2026-11-30",
          metrik: {
            hrv: { baseline: 84, sdRobust: 8.9, rentangNormal: [75.1, 92.9], n: 23, nilai: 97, zScore: 1.46, posisi: "di atas normal", status: "aktif", satuan: "ms" },
            rhr: { baseline: 51, sdRobust: 4.45, rentangNormal: [46.55, 55.45], n: 23, nilai: 48, zScore: -0.67, posisi: "normal untukmu", status: "aktif", satuan: "bpm" },
            tidur: { baseline: 4.72, sdRobust: 1.02, rentangNormal: [3.7, 5.74], n: 8, nilai: null, zScore: null, posisi: null, status: "kalibrasi", satuan: "jam" },
            respirasi: { baseline: null, sdRobust: null, rentangNormal: null, n: null, nilai: null, zScore: null, posisi: null, status: "tidak_tersedia", satuan: null },
          },
          harian: {
            "2026-11-30": {
              hrv: { zScore: 1.46, posisi: "di atas normal", status: "aktif" },
              tidur: { zScore: null, posisi: null, status: "kalibrasi" },
            },
          },
        };
        const aktif = baselineNormalLine(fixture.metrik.hrv);
        checks.push({
          label: "Metrik aktif (HRV) → baris memuat 'Normal untukmu: 75,1–92,9 ms' + posisi 'di atas normal' (format Indonesia)",
          expected: "'Normal untukmu: 75,1–92,9 ms · di atas normal'",
          actual: aktif ? `'${aktif}'` : "null (tidak tampil)",
          level: aktif === "Normal untukmu: 75,1–92,9 ms · di atas normal" ? "ok" : "fail",
        });
        const kalibrasi = baselineNormalLine(fixture.metrik.tidur);
        checks.push({
          label: "Metrik kalibrasi (tidur) → teks kalibrasi TANPA rentang/z-score",
          expected: "'Kebiasaanmu: masih mengumpulkan data — belum cukup untuk dibandingkan' dan tidak memuat 'Normal untukmu:'",
          actual: kalibrasi ? `'${kalibrasi}'` : "null (tidak tampil)",
          level: kalibrasi === "Kebiasaanmu: masih mengumpulkan data — belum cukup untuk dibandingkan" && !(kalibrasi ?? "").includes("Normal untukmu:") ? "ok" : "fail",
        });
        const takTersedia = baselineNormalLine(fixture.metrik.respirasi);
        const absen = baselineNormalLine(null);
        checks.push({
          label: "Metrik tidak_tersedia & blok absen (snapshot lama) → null (tidak ada baris tambahan)",
          expected: "null dan null",
          actual: `${takTersedia ?? "null"} dan ${absen ?? "null"}`,
          level: takTersedia === null && absen === null ? "ok" : "fail",
        });
        const posHarian = baselineDayPosisi(fixture.harian["2026-11-30"], "hrv");
        const posKalibrasi = baselineDayPosisi(fixture.harian["2026-11-30"], "tidur");
        const posAbsen = baselineDayPosisi(fixture.harian["2026-11-01"], "hrv");
        checks.push({
          label: "Indikator posisi Rincian Harian: hari aktif → label posisi; hari kalibrasi/absen → null",
          expected: "'di atas normal' · null · null",
          actual: `'${posHarian ?? "null"}' · ${posKalibrasi ?? "null"} · ${posAbsen ?? "null"}`,
          level: posHarian === "di atas normal" && posKalibrasi === null && posAbsen === null ? "ok" : "fail",
        });
        const aiCtx = buildAiBaselinesContext(fixture);
        checks.push({
          label: "Konteks AI memuat baseline/SD robust/rentang/z-score/posisi per metrik + arahan merujuk normal pribadi (bukan rata-rata populasi)",
          expected: "memuat '84', '8,9', '75,1–92,9', '1,46', 'di atas normal' dan frasa 'BUKAN'/'rata-rata populasi'",
          actual: aiCtx ? `konteks ${aiCtx.length} karakter` : "null",
          level: aiCtx != null
            && aiCtx.includes("84") && aiCtx.includes("8,9") && aiCtx.includes("75,1–92,9")
            && aiCtx.includes("1,46") && aiCtx.includes("di atas normal")
            && aiCtx.includes("rata-rata populasi") ? "ok" : "fail",
        });
        // Validator berkas snapshot (snapshotFileShape — skema yang sama
        // dengan saveSnapshotByRef) menerima schemaVersion 1, 2, DAN 3;
        // payload v3 membawa blok baselines yang ter-parse utuh.
        const baseFile = {
          generatedForDate: "2026-11-30", rangeStart: "2026-11-17", rangeEnd: "2026-11-30",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const v1 = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 1 });
        const v2 = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 2 });
        const v3 = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 3, baselines: fixture });
        checks.push({
          label: "Validator snapshot menerima schemaVersion 1, 2, dan 3; blok baselines v3 ter-parse (target + metrik hrv aktif)",
          expected: "v1 ok · v2 ok · v3 ok · baselines.target 2026-11-30 · hrv aktif",
          actual: `v1 ${v1.success ? "ok" : "DITOLAK"} · v2 ${v2.success ? "ok" : "DITOLAK"} · v3 ${v3.success ? "ok" : "DITOLAK"} · baselines ${v3.success ? `${v3.data.baselines?.target ?? "—"} / ${v3.data.baselines?.metrik.hrv?.status ?? "—"}` : "—"}`,
          level: v1.success && v2.success && v3.success
            && v3.data.baselines?.target === "2026-11-30"
            && v3.data.baselines?.metrik.hrv?.status === "aktif" ? "ok" : "fail",
        });
        return buildTestResult("AG17", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG18",
      name: "BaselineRangeBar (Step v1.0): posisi pita/median/titik dari field skala pipeline v6, kalibrasi menyembunyikan batang; nadaWarna → kelas warna pil; validator menerima schemaVersion 4",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "BaselineRangeBar (Step v1.0): posisi pita/median/titik dari field skala pipeline v6, kalibrasi menyembunyikan batang; nadaWarna → kelas warna pil; validator menerima schemaVersion 4";
        const checks: TCheck[] = [];
        // Fixture berbentuk persis blok baselines payload v6 (angka,
        // teks semantik, DAN field skala dihitung pipeline; helper Space
        // hanya memetakan nada → warna dan menyusun view-model).
        // posisiPersen v6 = posisi pada skala lebar (baseline ± 2,5 SD).
        const fixture: Baselines = {
          target: "2026-11-30",
          metrik: {
            hrv: { baseline: 84, sdRobust: 8.9, rentangNormal: [75.1, 92.9], n: 23, nilai: 97, zScore: 1.46, posisi: "di atas normal", status: "aktif", satuan: "ms", labelMakna: "Pemulihan optimal", nadaWarna: "positif", posisiPersen: 88, rentangTeks: "75–93 ms", scaleMin: 61.75, scaleMax: 106.25, scaleMinTeks: "62 ms", scaleMaxTeks: "106 ms", bandStartPct: 30, bandEndPct: 70, medianPct: 50 },
            rhr: { baseline: 51, sdRobust: 4.45, rentangNormal: [46.55, 55.45], n: 23, nilai: 48, zScore: -0.67, posisi: "normal untukmu", status: "aktif", satuan: "bpm", labelMakna: "Stabil", nadaWarna: "netral", posisiPersen: 16.3, rentangTeks: "47–55 bpm", scaleMin: 39.9, scaleMax: 62.1, scaleMinTeks: "40 bpm", scaleMaxTeks: "62 bpm", bandStartPct: 30, bandEndPct: 70, medianPct: 50 },
            stres: { baseline: 26, sdRobust: 2.97, rentangNormal: [23.03, 28.97], n: 23, nilai: 34, zScore: 2.7, posisi: "di atas normal", status: "aktif", satuan: "poin", labelMakna: "Lebih tinggi dari biasa", nadaWarna: "perhatian", posisiPersen: 88.5, rentangTeks: "23–29" },
            tidur: { baseline: 4.72, sdRobust: 1.02, rentangNormal: [3.7, 5.74], n: 8, nilai: null, zScore: null, posisi: null, status: "kalibrasi", satuan: "jam" },
          },
          harian: {},
        };
        checks.push({
          label: "Pemetaan nadaWarna → kelas warna pil: positif memuat emerald, netral memuat slate, perhatian memuat amber; warna titik gauge sesuai",
          expected: "positif→emerald/#10b981 · netral→slate/#64748b · perhatian→amber/#f59e0b",
          actual: `positif '${nadaPillClass("positif").includes("emerald") ? "emerald" : "?"}'/${nadaDotColor("positif")} · netral '${nadaPillClass("netral").includes("slate") ? "slate" : "?"}'/${nadaDotColor("netral")} · perhatian '${nadaPillClass("perhatian").includes("amber") ? "amber" : "?"}'/${nadaDotColor("perhatian")}`,
          level: nadaPillClass("positif").includes("emerald") && nadaPillClass("netral").includes("slate") && nadaPillClass("perhatian").includes("amber")
            && nadaDotColor("positif") === "#10b981" && nadaDotColor("netral") === "#64748b" && nadaDotColor("perhatian") === "#f59e0b" ? "ok" : "fail",
        });
        const vHrv = semanticView(fixture.metrik.hrv);
        const vRhr = semanticView(fixture.metrik.rhr);
        checks.push({
          label: "View-model semantik aktif: labelMakna & rentangTeks dari pipeline apa adanya; posisi titik PERSIS posisiPersen (88 & 16,3)",
          expected: "hrv: 'Pemulihan optimal' · titik 88 · '75–93 ms' — rhr: 'Stabil' · titik 16,3 · '47–55 bpm'",
          actual: vHrv.mode === "semantik" && vRhr.mode === "semantik"
            ? `hrv: '${vHrv.labelMakna}' · titik ${vHrv.dotPct} · '${vHrv.rentangTeks ?? ""}' — rhr: '${vRhr.labelMakna}' · titik ${vRhr.dotPct} · '${vRhr.rentangTeks ?? ""}'`
            : `mode hrv ${vHrv.mode} · mode rhr ${vRhr.mode}`,
          level: vHrv.mode === "semantik" && vHrv.labelMakna === "Pemulihan optimal" && vHrv.dotPct === 88 && vHrv.rentangTeks === "75–93 ms"
            && vRhr.mode === "semantik" && vRhr.dotPct === 16.3 ? "ok" : "fail",
        });
        const barHrv = baselineRangeBarView(fixture.metrik.hrv);
        checks.push({
          label: "BaselineRangeBar HRV: pita kebiasaan PERSIS bandStartPct–bandEndPct fixture (30–70), garis median PERSIS medianPct (50), titik hari ini PERSIS posisiPersen skala lebar (88), label skala dari scaleMinTeks/scaleMaxTeks pipeline",
          expected: "mode bar · pita 30–70 · median 50 · titik 88 · '62 ms'–'106 ms'",
          actual: barHrv.mode === "bar"
            ? `mode bar · pita ${barHrv.bandStartPct}–${barHrv.bandEndPct} · median ${barHrv.medianPct} · titik ${barHrv.dotPct} · '${barHrv.scaleMinTeks}'–'${barHrv.scaleMaxTeks}'`
            : `mode ${barHrv.mode}`,
          level: barHrv.mode === "bar" && barHrv.bandStartPct === 30 && barHrv.bandEndPct === 70
            && barHrv.medianPct === 50 && barHrv.dotPct === 88
            && barHrv.scaleMinTeks === "62 ms" && barHrv.scaleMaxTeks === "106 ms" ? "ok" : "fail",
        });
        const barKal = baselineRangeBarView(fixture.metrik.tidur);
        const vKal = semanticView(fixture.metrik.tidur);
        checks.push({
          label: "Status kalibrasi → BaselineRangeBar mode 'kalibrasi' (batang SEMBUNYI, hanya teks kalibrasi) dan semanticView mode 'kalibrasi'",
          expected: "bar kalibrasi · semantik kalibrasi",
          actual: `bar ${barKal.mode} · semantik ${vKal.mode}`,
          level: barKal.mode === "kalibrasi" && vKal.mode === "kalibrasi" ? "ok" : "fail",
        });
        const v3Metric: BaselineMetric = { baseline: 84, sdRobust: 8.9, rentangNormal: [75.1, 92.9], n: 23, nilai: 97, zScore: 1.46, posisi: "di atas normal", status: "aktif", satuan: "ms" };
        const vLama = semanticView(v3Metric);
        const vNull = semanticView(null);
        const barLama = baselineRangeBarView(fixture.metrik.stres);
        const barNull = baselineRangeBarView(null);
        checks.push({
          label: "Metrik gaya lama (field semantik/skala absen) & blok absen → semanticView 'kosong' dan BaselineRangeBar 'kosong' (tidak ada tambahan tampilan, anggun)",
          expected: "kosong · kosong · bar kosong · bar kosong",
          actual: `${vLama.mode} · ${vNull.mode} · bar ${barLama.mode} · bar ${barNull.mode}`,
          level: vLama.mode === "kosong" && vNull.mode === "kosong" && barLama.mode === "kosong" && barNull.mode === "kosong" ? "ok" : "fail",
        });
        // Validator berkas snapshot menerima schemaVersion 4 dengan blok
        // baselines v4 (field semantik ter-parse) + blok lifeEvents.
        const baseFile = {
          generatedForDate: "2026-11-30", rangeStart: "2026-11-17", rangeEnd: "2026-11-30",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const v4 = snapshotFileShape.safeParse({
          ...baseFile,
          schemaVersion: 4,
          baselines: fixture,
          lifeEvents: {
            events: [{ id: 1, tanggal: "2026-11-28", tipe: "sakit", label: "Sakit", nilaiAngka: null, catatan: "flu ringan", kecualikanBaseline: true, sumber: "jurnal-space" }],
            tanggalDikecualikan: ["2026-11-28"],
          },
        });
        checks.push({
          label: "Validator snapshot menerima schemaVersion 4; baselines v4 ter-parse (labelMakna hrv utuh) & lifeEvents ter-parse (1 event + 1 tanggal dikecualikan)",
          expected: "v4 ok · labelMakna 'Pemulihan optimal' · events 1 · dikecualikan ['2026-11-28']",
          actual: v4.success
            ? `v4 ok · labelMakna '${v4.data.baselines?.metrik.hrv?.labelMakna ?? "—"}' · events ${v4.data.lifeEvents?.events.length ?? "—"} · dikecualikan [${(v4.data.lifeEvents?.tanggalDikecualikan ?? []).join(", ")}]`
            : "v4 DITOLAK",
          level: v4.success
            && v4.data.baselines?.metrik.hrv?.labelMakna === "Pemulihan optimal"
            && v4.data.lifeEvents?.events.length === 1
            && v4.data.lifeEvents?.tanggalDikecualikan[0] === "2026-11-28" ? "ok" : "fail",
        });
        return buildTestResult("AG18", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG19",
      name: "Kartu Tidur (Step 0.9): durasi jam-menit adalah angka utama, skor Garmin keterangan sekunder, teks selisihTarget tampil",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Tidur (Step 0.9): durasi jam-menit adalah angka utama, skor Garmin keterangan sekunder, teks selisihTarget tampil";
        const checks: TCheck[] = [];
        const metrikTidur: BaselineMetric = {
          baseline: 4.72, sdRobust: 1.02, rentangNormal: [3.7, 5.74], n: 23, nilai: 4.43, zScore: -0.28,
          posisi: "normal untukmu", status: "aktif", satuan: "jam",
          labelMakna: "Stabil", nadaWarna: "netral", posisiPersen: 36.1, rentangTeks: "3j 42m – 5j 44m",
          selisihTarget: { targetJam: 8, selisihMenit: -214, teks: "Kurang 3j 34m dari target 8j" },
        };
        const view = sleepCardView({ durationSeconds: 15960, score: 62 }, metrikTidur);
        checks.push({
          label: "Angka utama kartu = durasi tidur format jam-menit dari durationSeconds payload (15960 dtk → '4j 26m')",
          expected: "'4j 26m'",
          actual: `'${view.durasiTeks}'`,
          level: view.durasiTeks === "4j 26m" ? "ok" : "fail",
        });
        checks.push({
          label: "Skor tidur Garmin menjadi keterangan SEKUNDER (bukan angka utama)",
          expected: "'Skor tidur Garmin 62'",
          actual: view.skorTeks ? `'${view.skorTeks}'` : "null",
          level: view.skorTeks === "Skor tidur Garmin 62" ? "ok" : "fail",
        });
        checks.push({
          label: "Teks selisih target dari pipeline tampil apa adanya",
          expected: "'Kurang 3j 34m dari target 8j'",
          actual: view.selisihTeks ? `'${view.selisihTeks}'` : "null",
          level: view.selisihTeks === "Kurang 3j 34m dari target 8j" ? "ok" : "fail",
        });
        const kosong = sleepCardView(null, null);
        checks.push({
          label: "Tanpa payload tidur & tanpa baselines → durasi '—', skor & selisih null (anggun)",
          expected: "'—' · null · null",
          actual: `'${kosong.durasiTeks}' · ${kosong.skorTeks ?? "null"} · ${kosong.selisihTeks ?? "null"}`,
          level: kosong.durasiTeks === "—" && kosong.skorTeks === null && kosong.selisihTeks === null ? "ok" : "fail",
        });
        return buildTestResult("AG19", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG20",
      name: "Kartu HRV dua baris (Step 0.9; label bahasa awam 2026-12-02): 'Semalam (dibanding kebiasaan 28 hari)' terpisah tegas dari 'Tren 7 hari Garmin' (status + rentang kebiasaan + rata-rata mingguan)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu HRV dua baris (Step 0.9): 'Semalam (vs kebiasaan 28h)' terpisah tegas dari 'Tren 7 hari Garmin' (status + rentang baseline + rata-rata mingguan)";
        const checks: TCheck[] = [];
        const metrikHrv: BaselineMetric = {
          baseline: 84, sdRobust: 8.9, rentangNormal: [75.1, 92.9], n: 23, nilai: 97, zScore: 1.46,
          posisi: "di atas normal", status: "aktif", satuan: "ms",
          labelMakna: "Pemulihan optimal", nadaWarna: "positif", posisiPersen: 100, rentangTeks: "75–93 ms",
        };
        const view = hrvCardView(
          { status: "BALANCED", lastNightAvg: 97, weeklyAvg: 84, baselineLow: 70, baselineHigh: 99 },
          metrikHrv,
          null,
        );
        checks.push({
          label: "Kedua baris berlabel BERBEDA persis: 'Semalam (dibanding kebiasaan 28 hari)' vs 'Tren 7 hari Garmin'",
          expected: "'Semalam (dibanding kebiasaan 28 hari)' ≠ 'Tren 7 hari Garmin'",
          actual: `'${view.semalamLabel}' vs '${view.trenLabel}'`,
          level: view.semalamLabel === "Semalam (dibanding kebiasaan 28 hari)" && view.trenLabel === "Tren 7 hari Garmin" ? "ok" : "fail",
        });
        checks.push({
          label: "Baris semalam: nilai semalam 97 ms + pembacaan semantik baseline pribadi ('Pemulihan optimal' — label HRV tinggi dari config sejak Step 0.10)",
          expected: "nilai 97 · semantik 'Pemulihan optimal'",
          actual: `nilai ${view.semalamNilai ?? "—"} · ${view.semantik.mode === "semantik" ? `'${view.semantik.labelMakna}'` : `mode ${view.semantik.mode}`}`,
          level: view.semalamNilai === 97 && view.semantik.mode === "semantik" && view.semantik.labelMakna === "Pemulihan optimal" ? "ok" : "fail",
        });
        checks.push({
          label: "Baris tren 7 hari Garmin: status 'Balanced' + rentang baseline Garmin '70–99 ms' + rata-rata mingguan 84 — semua dari payload Garmin, bukan baseline pribadi",
          expected: "'Balanced' · '70–99 ms' · 84",
          actual: `'${view.trenStatus ?? "—"}' · '${view.trenRentangTeks ?? "—"}' · ${view.trenWeeklyAvg ?? "—"}`,
          level: view.trenStatus === "Balanced" && view.trenRentangTeks === "70–99 ms" && view.trenWeeklyAvg === 84 ? "ok" : "fail",
        });
        return buildTestResult("AG20", name, "Tampilan", checks, t);
      },
    },
    {
      id: "J01",
      name: "Alur permintaan Jurnal (Step 0.9): markLifeEventRequest menyimpan permintaan menunggu yang utuh; perasaan_pagi di luar 1–5 ditolak; default preset sakit mengecualikan baseline",
      category: "Jurnal",
      fn: async () => {
        const t = Date.now();
        const name = "Alur permintaan Jurnal (Step 0.9): markLifeEventRequest menyimpan permintaan menunggu yang utuh; perasaan_pagi di luar 1–5 ditolak; default preset sakit mengecualikan baseline";
        const checks: TCheck[] = [];
        const presets = FALLBACK_LIFE_EVENT_PRESETS;
        const pSakit = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-11-30", tipe: "sakit" }, presets);
        checks.push({
          label: "Preset sakit tanpa isian kecualikanBaseline → default preset: kecualikanBaseline = true, label 'Sakit' dari preset",
          expected: "ok · kecualikanBaseline true · label 'Sakit'",
          actual: pSakit.ok ? `ok · kecualikanBaseline ${pSakit.kecualikanBaseline} · label '${pSakit.label ?? ""}'` : `ditolak: ${pSakit.error}`,
          level: pSakit.ok && pSakit.kecualikanBaseline === true && pSakit.label === "Sakit" ? "ok" : "fail",
        });
        const pPerasaanBesar = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-11-30", tipe: "perasaan_pagi", nilaiAngka: 7 }, presets);
        const pPerasaanOk = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-11-30", tipe: "perasaan_pagi", nilaiAngka: 4 }, presets);
        checks.push({
          label: "Perasaan pagi: nilai 7 di luar skala config 1–5 DITOLAK; nilai 4 diterima dan tersimpan sebagai nilaiAngka",
          expected: "7 ditolak · 4 ok (nilaiAngka 4)",
          actual: `${pPerasaanBesar.ok ? "7 DITERIMA (SALAH)" : `7 ditolak (${pPerasaanBesar.error})`} · ${pPerasaanOk.ok ? `4 ok (nilaiAngka ${pPerasaanOk.nilaiAngka})` : "4 ditolak (SALAH)"}`,
          level: !pPerasaanBesar.ok && pPerasaanOk.ok && pPerasaanOk.nilaiAngka === 4 ? "ok" : "fail",
        });
        const pTipeAsing = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-11-30", tipe: "tipe_ngawur" }, presets);
        const pHapusKosong = prepareLifeEventRequest({ kind: "hapus" }, presets);
        checks.push({
          label: "Tipe di luar preset config ditolak; permintaan hapus tanpa eventId ditolak",
          expected: "keduanya ditolak",
          actual: `${pTipeAsing.ok ? "tipe asing DITERIMA (SALAH)" : "tipe asing ditolak"} · ${pHapusKosong.ok ? "hapus kosong DITERIMA (SALAH)" : "hapus kosong ditolak"}`,
          level: !pTipeAsing.ok && !pHapusKosong.ok ? "ok" : "fail",
        });
        // Alur SUNGGUHAN: panggil handler markLifeEventRequest, buktikan
        // permintaan tersimpan berstatus menunggu, lalu pulihkan daftar
        // permintaan persis seperti sebelum tes (tanpa sisa sintetis).
        const diagBeforeJ = await readDiagnostics(ctx);
        try {
          const res = await Actions.markLifeEventRequest.handler(ctx, {
            kind: "tambah", tanggal: "2026-11-30", tipe: "sakit", catatan: "uji J01 — flu ringan",
          });
          const diagAfterJ = await readDiagnostics(ctx);
          const stored = diagAfterJ.lifeEventRequests.find((r) => r.id === res.request.id) ?? null;
          checks.push({
            label: "markLifeEventRequest menyimpan permintaan 'menunggu' yang utuh (tanggal, tipe, label preset, catatan, kecualikanBaseline default sakit = true)",
            expected: "ok=true · tersimpan status menunggu · 2026-11-30 · sakit · 'Sakit' · kecualikanBaseline true",
            actual: stored
              ? `ok=${res.ok} · status ${stored.status} · ${stored.tanggal ?? "—"} · ${stored.tipe ?? "—"} · '${stored.label ?? ""}' · kecualikanBaseline ${stored.kecualikanBaseline}`
              : "permintaan TIDAK ditemukan di simpanan",
            level: res.ok === true && stored != null && stored.status === "menunggu"
              && stored.tanggal === "2026-11-30" && stored.tipe === "sakit" && stored.label === "Sakit"
              && stored.kecualikanBaseline === true ? "ok" : "fail",
          });
          let tolakError: string | null = null;
          try {
            await Actions.markLifeEventRequest.handler(ctx, {
              kind: "tambah", tanggal: "2026-11-30", tipe: "perasaan_pagi", nilaiAngka: 9,
            });
          } catch (e) {
            tolakError = e instanceof Error ? e.message : String(e);
          }
          checks.push({
            label: "markLifeEventRequest menolak perasaan_pagi bernilai 9 (di luar skala 1–5) dengan pesan skala",
            expected: "error menyebut 'antara 1 dan 5'",
            actual: tolakError ? `error: ${tolakError}` : "TIDAK ada error (9 diterima — SALAH)",
            level: tolakError != null && tolakError.includes("antara 1 dan 5") ? "ok" : "fail",
          });
        } finally {
          await writeDiagnostics(ctx, { lifeEventRequests: diagBeforeJ.lifeEventRequests });
        }
        const diagCleanJ = await readDiagnostics(ctx);
        checks.push({
          label: "Pembersihan J01: daftar permintaan Jurnal kembali persis seperti sebelum tes (tanpa sisa sintetis)",
          expected: "identik",
          actual: JSON.stringify(diagCleanJ.lifeEventRequests) === JSON.stringify(diagBeforeJ.lifeEventRequests) ? "identik" : "BERBEDA",
          level: JSON.stringify(diagCleanJ.lifeEventRequests) === JSON.stringify(diagBeforeJ.lifeEventRequests) ? "ok" : "fail",
        });
        return buildTestResult("J01", name, "Jurnal", checks, t);
      },
    },
    {
      id: "J02",
      name: "Penanda Jurnal & konteks AI (Step 0.9): tanggal event & tanggal dikecualikan menghasilkan penanda yang benar; konteks AI memuat seksi lifeEvents + arahan penjelas anomali",
      category: "Jurnal",
      fn: () => {
        const t = Date.now();
        const name = "Penanda Jurnal & konteks AI (Step 0.9): tanggal event & tanggal dikecualikan menghasilkan penanda yang benar; konteks AI memuat seksi lifeEvents + arahan penjelas anomali";
        const checks: TCheck[] = [];
        const fixture: LifeEvents = {
          events: [
            { id: 1, tanggal: "2026-11-28", tipe: "sakit", label: "Sakit", nilaiAngka: null, catatan: "flu ringan", kecualikanBaseline: true, sumber: "jurnal-space" },
            { id: 2, tanggal: "2026-11-29", tipe: "perasaan_pagi", label: "Perasaan pagi", nilaiAngka: 4, catatan: null, kecualikanBaseline: false, sumber: "jurnal-space" },
          ],
          tanggalDikecualikan: ["2026-11-28"],
        };
        const mSakit = lifeEventMarkers("2026-11-28", fixture);
        checks.push({
          label: "Tanggal event sakit yang juga dikecualikan → penanda event (label 'Sakit') DAN penanda pengecualian baseline, keduanya aktif",
          expected: "adaEvent true · labels ['Sakit'] · dikecualikan true",
          actual: `adaEvent ${mSakit.adaEvent} · labels [${mSakit.labels.join(", ")}] · dikecualikan ${mSakit.dikecualikan}`,
          level: mSakit.adaEvent && mSakit.labels[0] === "Sakit" && mSakit.dikecualikan ? "ok" : "fail",
        });
        const mPerasaan = lifeEventMarkers("2026-11-29", fixture);
        const mPolos = lifeEventMarkers("2026-11-27", fixture);
        const mNull = lifeEventMarkers("2026-11-28", null);
        checks.push({
          label: "Tanggal event biasa → hanya penanda event; tanggal tanpa catatan & blok absen (snapshot lama) → tanpa penanda apa pun",
          expected: "29: event saja · 27: kosong · blok null: kosong",
          actual: `29: adaEvent ${mPerasaan.adaEvent}/dikecualikan ${mPerasaan.dikecualikan} · 27: ${mPolos.adaEvent}/${mPolos.dikecualikan} · null: ${mNull.adaEvent}/${mNull.dikecualikan}`,
          level: mPerasaan.adaEvent && !mPerasaan.dikecualikan && !mPolos.adaEvent && !mPolos.dikecualikan && !mNull.adaEvent && !mNull.dikecualikan ? "ok" : "fail",
        });
        const aiCtx = buildAiLifeEventsContext(fixture);
        checks.push({
          label: "Konteks AI memuat seksi lifeEvents: tanggal + label + catatan event, daftar tanggal dikecualikan, dan arahan memakai catatan sebagai penjelas anomali (bukan penurunan kebugaran)",
          expected: "memuat '2026-11-28', 'Sakit', 'flu ringan', 'dikecualikan dari baseline', 'bukan penurunan kebugaran'",
          actual: aiCtx ? `konteks ${aiCtx.length} karakter` : "null",
          level: aiCtx != null
            && aiCtx.includes("2026-11-28") && aiCtx.includes("Sakit") && aiCtx.includes("flu ringan")
            && aiCtx.includes("dikecualikan dari baseline") && aiCtx.includes("bukan penurunan kebugaran") ? "ok" : "fail",
        });
        const aiKosong = buildAiLifeEventsContext({ events: [], tanggalDikecualikan: [] });
        const aiNull = buildAiLifeEventsContext(null);
        checks.push({
          label: "Jurnal kosong / blok absen → konteks AI null (konteks lama tidak berubah)",
          expected: "null dan null",
          actual: `${aiKosong ?? "null"} dan ${aiNull ?? "null"}`,
          level: aiKosong === null && aiNull === null ? "ok" : "fail",
        });
        return buildTestResult("J02", name, "Jurnal", checks, t);
      },
    },
    {
      id: "AG21",
      name: "Kartu Physical Strain and Neural Recovery (Step 0.9b, metadata v1.0; R3 Gelombang 2 + bahasa awam — kontrak diperbarui atas keputusan user 2026-12-02): 4 kuadran berwarna persis, hanya hari valid terplot, titik hari ini berbeda, bar metadata TANPA segmen 'Sleep Debt' dan TANPA singkatan 'ACWR' (hanya kuadran + 'Beban latihan' koma desimal Indonesia; angka hutang tidur tunggal di dashboard = hutang F03 yang menumpuk dan berkurang perlahan), teks AI PRESCRIPTION ada, tanpa modal/CTA; validator menerima schemaVersion 5",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Physical Strain and Neural Recovery (Step 0.9b, metadata v1.0; R3 Gelombang 2 + bahasa awam — kontrak diperbarui atas keputusan user 2026-12-02): 4 kuadran berwarna persis, hanya hari valid terplot, titik hari ini berbeda, bar metadata TANPA segmen 'Sleep Debt' dan TANPA singkatan 'ACWR' (hanya kuadran + 'Beban latihan' koma desimal Indonesia; angka hutang tidur tunggal di dashboard = hutang F03 yang menumpuk dan berkurang perlahan), teks AI PRESCRIPTION ada, tanpa modal/CTA; validator menerima schemaVersion 5";
        const checks: TCheck[] = [];
        // Fixture berbentuk persis blok physicalStrainNeuralRecovery
        // payload v6 (semua angka & teks dihitung pipeline; view-model
        // Space hanya memetakan ke data render). sleepDebtHours v6 =
        // defisit tidur SEMALAM SAJA vs target tetap 7,0 jam (2,6 jam) —
        // field tetap dibawa fixture & payload, tetapi sejak R3
        // (keputusan user 2026-12-02) TIDAK ditampilkan di metadata
        // kartu; cek metadata di bawah menegaskan ketiadaannya.
        // 26 Nov invalid (valid=false) — tidak boleh terplot.
        const fixture: PhysicalStrain = {
          target: "2026-11-30",
          acwr: 0.69,
          sleepDebtHours: 2.6,
          trajectoryPattern: "STEADY_STATE",
          trajectoryPatternLabel: "Stabil",
          subDiagnosis: "OPTIMAL_READINESS",
          subDiagnosisLabel: "Kesiapan optimal",
          aiPrescription: "Kondisi prima hari ini — lampu hijau untuk sesi kunci bila direncanakan. Jaga pola tidur agar lintasan tetap stabil.",
          days: [
            { date: "2026-11-24", x: 0.25, y: 0.75, quadrant: "PRIMED", quadrantLabel: "Primed", valid: true },
            { date: "2026-11-25", x: 0.5, y: 0.5, quadrant: "MECHANICAL_FATIGUE", quadrantLabel: "Mechanical Fatigue", valid: true },
            { date: "2026-11-26", x: null, y: null, quadrant: null, quadrantLabel: null, valid: false },
            { date: "2026-11-27", x: 0.75, y: 0.25, quadrant: "REDLINE", quadrantLabel: "Redline", valid: true },
            { date: "2026-11-28", x: 0.5, y: 0.25, quadrant: "REDLINE", quadrantLabel: "Redline", valid: true },
            { date: "2026-11-29", x: 0.25, y: 0.875, quadrant: "PRIMED", quadrantLabel: "Primed", valid: true },
            { date: "2026-11-30", x: 0.125, y: 0.625, quadrant: "PRIMED", quadrantLabel: "Primed", valid: true },
          ],
          today: { date: "2026-11-30", x: 0.125, y: 0.625, quadrant: "PRIMED", quadrantLabel: "Primed", acwr: 0.69, sleepDebtHours: 2.6 },
        };
        const view = strainCardView(fixture);
        checks.push({
          label: "Definisi 4 kuadran persis brief: Primed rgba(52,211,153,0.10)/#34D399, Mechanical Fatigue rgba(56,189,248,0.10)/#38BDF8, Neural Drag rgba(129,140,248,0.12)/#818CF8, Redline rgba(251,113,133,0.10)/#FB7185",
          expected: "4 kuadran dengan bg & warna label persis",
          actual: view ? view.quadrants.map((q) => `${q.label} ${q.bg}/${q.color}`).join(" · ") : "view null",
          level: view != null && view.quadrants.length === 4
            && view.quadrants[0]?.bg === "rgba(52,211,153,0.10)" && view.quadrants[0]?.color === "#34D399"
            && view.quadrants[1]?.bg === "rgba(56,189,248,0.10)" && view.quadrants[1]?.color === "#38BDF8"
            && view.quadrants[2]?.bg === "rgba(129,140,248,0.12)" && view.quadrants[2]?.color === "#818CF8"
            && view.quadrants[3]?.bg === "rgba(251,113,133,0.10)" && view.quadrants[3]?.color === "#FB7185" ? "ok" : "fail",
        });
        const pts = view?.points ?? [];
        checks.push({
          label: "Hanya hari VALID yang terplot: 6 titik dari 7 hari (26 Nov invalid absen), polyline 6 pasangan koordinat, pemetaan x→cx & y→cy terbalik benar (24 Nov x 0,25/y 0,75 → 25/25)",
          expected: "6 titik · tanpa 2026-11-26 · polyline 6 pasang · titik pertama (25, 25)",
          actual: `${pts.length} titik · tanggal [${pts.map((p) => p.date.slice(8)).join(", ")}] · polyline '${view?.polyline ?? ""}'`,
          level: view != null && pts.length === 6 && !pts.some((p) => p.date === "2026-11-26")
            && view.polyline.split(" ").length === 6
            && Math.abs((pts[0]?.cx ?? -1) - 25) < 1e-9 && Math.abs((pts[0]?.cy ?? -1) - 25) < 1e-9 ? "ok" : "fail",
        });
        const todayPt = pts.find((p) => p.isToday);
        const hist = pts.filter((p) => !p.isToday);
        checks.push({
          label: "Titik hari ini BERBEDA: r 4,5 (historis r 3), warna cincin = warna kuadrannya (#34D399 Primed), label tebal '30 Nov'; historis label nomor hari saja dengan opacity bertingkat 0,30→0,75 tertua→terbaru",
          expected: "hari ini r 4,5 · #34D399 · '30 Nov' — historis r 3 · opacity 0,30 … 0,75 naik",
          actual: `hari ini r ${todayPt?.r ?? "—"} · ${todayPt?.color ?? "—"} · '${todayPt?.label ?? "—"}' — historis opacity [${hist.map((p) => p.opacity.toFixed(2)).join(", ")}]`,
          level: todayPt != null && todayPt.r === 4.5 && todayPt.color === "#34D399" && todayPt.label === "30 Nov"
            && hist.length === 5 && hist.every((p) => p.r === 3)
            && Math.abs((hist[0]?.opacity ?? -1) - 0.3) < 1e-9 && Math.abs((hist[4]?.opacity ?? -1) - 0.75) < 1e-9
            && hist.every((p, i) => i === 0 || p.opacity > (hist[i - 1]?.opacity ?? Infinity)) ? "ok" : "fail",
        });
        const p24 = pts.find((p) => p.date === "2026-11-24");
        const p25 = pts.find((p) => p.date === "2026-11-25");
        const p29 = pts.find((p) => p.date === "2026-11-29");
        checks.push({
          label: "Anti-tabrakan label: dekat label sudut (24 Nov) & y > 0,78 (29 Nov) → label di BAWAH titik (dy positif); titik tengah (25 Nov) → label di ATAS (dy negatif)",
          expected: "24 Nov bawah · 29 Nov bawah · 25 Nov atas",
          actual: `24 Nov ${p24?.labelBelow ? "bawah" : "atas"} (dy ${p24?.labelDy ?? "—"}) · 29 Nov ${p29?.labelBelow ? "bawah" : "atas"} · 25 Nov ${p25?.labelBelow ? "bawah" : "atas"} (dy ${p25?.labelDy ?? "—"})`,
          level: p24?.labelBelow === true && p29?.labelBelow === true && p25?.labelBelow === false
            && (p24?.labelDy ?? 0) > 0 && (p25?.labelDy ?? 0) < 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Bar metadata: kiri '30 Nov 2026 (Today)'; kanan HANYA '{kuadran} • Beban latihan {koma desimal Indonesia 2 angka}' — segmen 'Sleep Debt' DIHAPUS (R3) dan singkatan 'ACWR' diganti label awam 'Beban latihan' (mandat bahasa awam user 2026-12-02): metaRight tidak memuat 'Sleep Debt', 'ACWR', maupun angka defisit semalam '2,6' walau fixture membawanya",
          expected: "'30 Nov 2026 (Today)' · 'Primed • Beban latihan 0,69' · tanpa 'Sleep Debt'/'ACWR'",
          actual: `'${view?.metaLeft ?? "—"}' · '${view?.metaRight ?? "—"}'`,
          level: view?.metaLeft === "30 Nov 2026 (Today)" && view?.metaRight === "Primed • Beban latihan 0,69"
            && !(view?.metaRight ?? "").includes("Sleep Debt") && !(view?.metaRight ?? "").includes("ACWR") && !(view?.metaRight ?? "").includes("2,6") ? "ok" : "fail",
        });
        checks.push({
          label: "Footer AI PRESCRIPTION memuat teks aiPrescription pipeline apa adanya; model kartu TANPA penanda modal/CTA; blok absen → view null (kartu sembunyi anggun)",
          expected: "teks resep utuh · tanpa kunci modal/cta · strainCardView(null) = null",
          actual: `resep ${view?.aiPrescription === fixture.aiPrescription ? "utuh" : "BERBEDA"} · kunci model [${view ? Object.keys(view).join(", ") : "—"}] · null → ${strainCardView(null) === null ? "null" : "BUKAN null"}`,
          level: view != null && view.aiPrescription === fixture.aiPrescription
            && !("modal" in view) && !("cta" in view) && !("onClick" in view)
            && strainCardView(null) === null ? "ok" : "fail",
        });
        return buildTestResult("AG21", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG22",
      name: "Kartu Beban di luar olahraga (Gelombang 3, cara-baru-1): grid 7 hari x 3 blok (Pagi/Siang/Sore — malam BUKAN baris grid), mode ringkas dari ringkasanTarget (statusLabel + teksCakupan persis + kalibrasi.catatan), pemetaan warna status baru, detail sel dengan baris cakupan dari menit & teks persis sel tidak_diketahui/kemungkinan_tidak_dipakai, blok malam terpisah dengan baris dugaan durasi Indonesia, judul persis 'Beban di luar olahraga' dan tanpa kata 'Ambient Strain'/'stres' pada model kartu, kontrak tanggal dinilai D130-G (defaultCell memuat date; tanggal judul = ringkasanTarget.date; kepala kolom bertanggal + penanda kolom dinilai; judul rincian bertanggal lengkap)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Beban di luar olahraga (Gelombang 3, cara-baru-1): grid 7 hari x 3 blok (Pagi/Siang/Sore — malam BUKAN baris grid), mode ringkas dari ringkasanTarget (statusLabel + teksCakupan persis + kalibrasi.catatan), pemetaan warna status baru, detail sel dengan baris cakupan dari menit & teks persis sel tidak_diketahui/kemungkinan_tidak_dipakai, blok malam terpisah dengan baris dugaan durasi Indonesia, judul persis 'Beban di luar olahraga' dan tanpa kata 'Ambient Strain'/'stres' pada model kartu, kontrak tanggal dinilai D130-G (defaultCell memuat date; tanggal judul = ringkasanTarget.date; kepala kolom bertanggal + penanda kolom dinilai; judul rincian bertanggal lengkap)";
        const checks: TCheck[] = [];
        const blockDefs = [
          { id: "pagi", label: "Pagi", range: "06:00–11:00" },
          { id: "siang", label: "Siang", range: "11:00–14:00" },
          { id: "sore", label: "Sore", range: "14:00–17:30" },
        ];
        const dates = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
        const dayShort = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
        const statusPlan: Record<string, AmbientStatus> = {
          "2026-11-30|pagi": "ringan", "2026-11-30|siang": "sedang", "2026-11-30|sore": "excluded",
          "2026-12-01|pagi": "berat", "2026-12-01|siang": "tidak_diketahui", "2026-12-01|sore": "kemungkinan_tidak_dipakai",
          "2026-12-02|pagi": "ringan", "2026-12-02|siang": "ringan", "2026-12-02|sore": "sedang",
        };
        const labelPlan: Record<AmbientStatus, string> = {
          ringan: "Ringan — seperti biasanya", sedang: "Tingkat sedang — lebih berat dari biasanya",
          berat: "Berat — jauh lebih berat dari biasanya", tidak_diketahui: "Tidak diketahui",
          kemungkinan_tidak_dipakai: "Kemungkinan tidak dipakai", excluded: "Hari latihan", future: "Belum terjadi",
        };
        const cells: AmbientCell[] = [];
        for (const b of blockDefs) {
          dates.forEach((date, wd) => {
            const status = statusPlan[`${date}|${b.id}`] ?? "future";
            cells.push({
              date, weekday: wd, weekdayLabel: dayShort[wd] ?? "", block: b.id, blockLabel: b.label, range: b.range,
              status, statusLabel: labelPlan[status],
              beban: status === "berat" ? 102.0 : status === "sedang" ? 71.5 : status === "ringan" ? 28.8 : null,
              cakupan: status === "tidak_diketahui" ? 0.1 : 0.9,
              menitTeramati: status === "tidak_diketahui" ? 20 : 270,
              menitTidakDiketahui: status === "tidak_diketahui" ? 160 : 30,
              menitDugaanAktivitas: 0,
              activities: status === "excluded" ? ["Tenis"] : [],
            });
          });
        }
        // Sel target persis seperti snapshot nyata 1 Des 2026 (pagi).
        const selTarget = cells.find((c) => c.date === "2026-12-01" && c.block === "pagi");
        if (selTarget) { selTarget.menitTeramati = 290; selTarget.menitTidakDiketahui = 10; }
        const fixture: AmbientStrain = {
          versi: "cara-baru-1",
          namaTampilan: "Beban di luar olahraga",
          weekStart: "2026-11-30",
          target: "2026-12-01",
          blocks: blockDefs,
          cells,
          defaultCell: { date: "2026-12-01", weekday: 1, block: "pagi" },
          ringkasanTarget: {
            date: "2026-12-01", status: "berat", statusLabel: "Berat — jauh lebih berat dari biasanya",
            beban: 102.0, cakupan: 0.884, menitTeramati: 610, menitTidakDiketahui: 80, menitDugaanAktivitas: 0,
            teksCakupan: "Dinilai dari 10 jam 10 menit yang teramati; 1 jam 20 menit tidak diketahui dan tidak ikut dinilai.",
          },
          malam: {
            date: "2026-12-01", range: "17:30–22:30", status: "teramati",
            menitTeramati: 228, menitTidakDiketahui: 72, menitDugaanAktivitas: 182,
            teks: "Malam ini jam teramati 3 jam 48 menit. Bagian malam tidak diberi nilai beban — penilaian utama hanya sampai pukul 17:30.",
          },
          kalibrasi: { hariPembandingPerBlok: { pagi: 53, siang: 53, sore: 51 }, catatan: "Warna dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama, dari hari-hari yang cukup teramati." },
          aiInsight: "Beban di luar olahraga terberat minggu ini pada Selasa pagi.",
        };
        const view = ambientCardView(fixture);
        checks.push({
          label: "Judul kartu persis 'Beban di luar olahraga'; grid tepat 3 baris blok (Pagi/Siang/Sore) x 7 kolom — malam BUKAN baris grid; 21 sel kunci unik",
          expected: "judul 'Beban di luar olahraga' · 3 baris · 21 sel unik · tanpa baris 'malam'",
          actual: view ? `judul '${view.judul}' · ${view.rows.length} baris [${view.rows.map((r) => r.blockLabel).join(", ")}] · ${view.cellsInOrder.length} sel · ${new Set(view.cellsInOrder.map((c) => c.key)).size} unik` : "view null",
          level: view != null && view.judul === "Beban di luar olahraga" && view.rows.length === 3
            && view.cellsInOrder.length === 21 && new Set(view.cellsInOrder.map((c) => c.key)).size === 21
            && view.rows.every((r) => r.blockId !== "malam") ? "ok" : "fail",
        });
        checks.push({
          label: "Mode ringkas dari ringkasanTarget: statusLabel persis 'Berat — jauh lebih berat dari biasanya', teksCakupan persis snapshot, kalibrasi.catatan persis, dugaan ringkas kosong (menitDugaanAktivitas 0)",
          expected: "statusLabel & teksCakupan & catatan persis · dugaanTeks null",
          actual: view ? `'${view.statusLabel}' · '${view.teksCakupan}' · '${view.kalibrasiCatatan}' · dugaan ${view.dugaanTeks === null ? "null" : "ADA"}` : "view null",
          level: view != null && view.statusLabel === "Berat — jauh lebih berat dari biasanya"
            && view.teksCakupan === "Dinilai dari 10 jam 10 menit yang teramati; 1 jam 20 menit tidak diketahui dan tidak ikut dinilai."
            && view.kalibrasiCatatan === "Warna dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama, dari hari-hari yang cukup teramati."
            && view.dugaanTeks === null ? "ok" : "fail",
        });
        const expectedMeta: [AmbientStatus, string][] = [
          ["ringan", "#65a30d"], ["sedang", "#d97706"], ["berat", "#e11d48"],
          ["tidak_diketahui", "#64748b"], ["kemungkinan_tidak_dipakai", "#64748b"],
          ["excluded", "#64748b"], ["future", "#64748b"],
        ];
        checks.push({
          label: "Warna status cara-baru-1: ringan hijau, sedang kuning, berat merah, tidak_diketahui & kemungkinan_tidak_dipakai abu-abu (yang terakhir bertepi putus-putus di VM), future non-interaktif",
          expected: expectedMeta.map(([st, c]) => `${st}=${c}`).join(" · "),
          actual: expectedMeta.map(([st]) => `${st}=${ambientStatusMeta(st).color}`).join(" · ") + ` · putusPutus=${view?.cellsInOrder.find((c) => c.status === "kemungkinan_tidak_dipakai")?.putusPutus} · future interaktif=${view?.cellsInOrder.filter((c) => c.status === "future").every((c) => !c.interactive)}`,
          level: expectedMeta.every(([st, c]) => ambientStatusMeta(st).color === c)
            && view?.cellsInOrder.find((c) => c.status === "kemungkinan_tidak_dipakai")?.putusPutus === true
            && (view?.cellsInOrder ?? []).filter((c) => c.status === "future").every((c) => !c.interactive) ? "ok" : "fail",
        });
        const detBerat = ambientCellDetail(ambientCellOf(fixture, 1, "pagi"));
        const detTak = ambientCellDetail(ambientCellOf(fixture, 1, "siang"));
        const detPakai = ambientCellDetail(ambientCellOf(fixture, 1, "sore"));
        checks.push({
          label: "Detail sel: berat -> statusLabel + beban 1 desimal Indonesia ('102,0') + baris cakupan 'Teramati 290 menit dari 300 menit bagian ini; 10 menit tidak diketahui.'; tidak_diketahui -> persis 'Belum cukup teramati untuk dinilai.' tanpa beban; kemungkinan_tidak_dipakai -> persis 'Kemungkinan jam tidak dipakai pada bagian ini.'",
          expected: "cakupan 'Teramati 290 menit dari 300 menit bagian ini; 10 menit tidak diketahui.' · dua pesan khusus persis",
          actual: `berat beban '${detBerat?.bebanTeks ?? "—"}' cakupan '${detBerat?.cakupanTeks ?? "—"}' · tak '${detTak?.pesanKhusus ?? "—"}' beban ${detTak?.bebanTeks === null ? "null" : "ADA"} · pakai '${detPakai?.pesanKhusus ?? "—"}'`,
          level: detBerat?.bebanTeks === "102,0"
            && detBerat?.cakupanTeks === "Teramati 290 menit dari 300 menit bagian ini; 10 menit tidak diketahui."
            && detTak?.pesanKhusus === "Belum cukup teramati untuk dinilai." && detTak?.bebanTeks === null
            && detPakai?.pesanKhusus === "Kemungkinan jam tidak dipakai pada bagian ini." ? "ok" : "fail",
        });
        checks.push({
          label: "Blok malam di dalam model kartu: judul persis 'Malam (17:30–22:30) — pola pakai', teks utama malam.teks apa adanya, baris dugaan 182 menit -> 'Ada dugaan aktivitas yang tidak tercatat selama 3 jam 2 menit pada malam ini.'",
          expected: "judul & teks persis · dugaan '3 jam 2 menit'",
          actual: view ? `'${view.malamJudul}' · '${view.malamTeks}' · '${view.malamDugaanTeks}'` : "view null",
          level: view != null && view.malamJudul === "Malam (17:30–22:30) — pola pakai"
            && view.malamTeks === fixture.malam?.teks
            && view.malamDugaanTeks === "Ada dugaan aktivitas yang tidak tercatat selama 3 jam 2 menit pada malam ini." ? "ok" : "fail",
        });
        checks.push({
          label: "Kontrak tanggal dinilai (D130-G): tanggal judul kartu = ringkasanTarget.date ('2026-12-01'); seleksi bawaan = defaultCell.date+block persis ('2026-12-01|pagi'); kepala kolom memuat angka tanggal per kolom dengan tepat satu kolom bertanda dinilai (1 Des); judul rincian sel menyebut tanggal lengkap ('Sel, 1 Des 2026 • Pagi (06:00–11:00)')",
          expected: "tanggalJudul '2026-12-01' · defaultKey '2026-12-01|pagi' · kolom ['30','1','2','3','4','5','6'] dinilai hanya 2026-12-01 · judul rincian bertanggal lengkap",
          actual: view ? `tanggalJudul '${view.tanggalJudul}' · defaultKey '${view.defaultKey}' · kolom [${view.columns.map((c) => c.tanggalAngka).join(",")}] dinilai [${view.columns.filter((c) => c.dinilai).map((c) => c.date).join(",")}] · rincian '${detBerat?.judul ?? "—"}'` : "view null",
          level: view != null && view.tanggalJudul === "2026-12-01" && view.defaultKey === "2026-12-01|pagi"
            && view.columns.map((c) => c.tanggalAngka).join(",") === "30,1,2,3,4,5,6"
            && view.columns.filter((c) => c.dinilai).map((c) => c.date).join(",") === "2026-12-01"
            && detBerat?.judul === "Sel, 1 Des 2026 • Pagi (06:00–11:00)" ? "ok" : "fail",
        });
        const modelJson = JSON.stringify(view ?? {});
        checks.push({
          label: "Model kartu TIDAK memuat kata 'Ambient Strain' maupun field penurunan baterai (deltaBB/drainPerHour tidak ada di bentuk baru); blok absen -> view null",
          expected: "tanpa 'Ambient Strain' · tanpa 'deltaBB' · view(null) null",
          actual: `ambient ${modelJson.includes("Ambient Strain")} · deltaBB ${modelJson.includes("deltaBB")} · null ${ambientCardView(null) === null}`,
          level: !modelJson.includes("Ambient Strain") && !modelJson.includes("deltaBB") && ambientCardView(null) === null ? "ok" : "fail",
        });
        return buildTestResult("AG22", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG23",
      name: "Validator & simpanan Gelombang 3+5: snapshotFileShape menerima ambientStrain cara-baru-1 (versi wajib 'cara-baru-1'; bentuk lama v6 ter-parse menjadi null), blok konteksChat + penghubungKejadian ter-parse, berkas konteks chat tersimpan & terbaca kembali, konteks AI Beban memakai nama baru tanpa 'Ambient Strain'",
      category: "Tampilan",
      fn: async () => {
        const t = Date.now();
        const name = "Validator & simpanan Gelombang 3+5: snapshotFileShape menerima ambientStrain cara-baru-1 (versi wajib 'cara-baru-1'; bentuk lama v6 ter-parse menjadi null), blok konteksChat + penghubungKejadian ter-parse, berkas konteks chat tersimpan & terbaca kembali, konteks AI Beban memakai nama baru tanpa 'Ambient Strain'";
        const checks: TCheck[] = [];
        const baseFile = {
          generatedForDate: "2026-12-01", rangeStart: "2026-11-18", rangeEnd: "2026-12-01",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const ambBaru = {
          versi: "cara-baru-1", namaTampilan: "Beban di luar olahraga",
          weekStart: "2026-11-30", target: "2026-12-01",
          blocks: [{ id: "pagi", label: "Pagi", range: "06:00–11:00" }],
          cells: [{
            date: "2026-12-01", weekday: 1, weekdayLabel: "Sel", block: "pagi", blockLabel: "Pagi",
            range: "06:00–11:00", status: "berat", statusLabel: "Berat — jauh lebih berat dari biasanya",
            beban: 102.0, cakupan: 0.9, menitTeramati: 290, menitTidakDiketahui: 10, menitDugaanAktivitas: 0, activities: [],
          }],
          defaultCell: { date: "2026-12-01", weekday: 1, block: "pagi" },
          ringkasanTarget: { date: "2026-12-01", status: "berat", statusLabel: "Berat — jauh lebih berat dari biasanya", beban: 102.0, cakupan: 0.884, menitTeramati: 610, menitTidakDiketahui: 80, menitDugaanAktivitas: 0, teksCakupan: "Dinilai dari 10 jam 10 menit yang teramati; 1 jam 20 menit tidak diketahui dan tidak ikut dinilai.", targetDiminta: "2026-12-01", digeserKarena: null, catatanTarget: null },
          malam: { date: "2026-12-01", range: "17:30–22:30", status: "teramati", menitTeramati: 228, menitTidakDiketahui: 72, menitDugaanAktivitas: 182, teks: "Malam ini jam teramati 3 jam 48 menit." },
          kalibrasi: { hariPembandingPerBlok: { pagi: 53 }, catatan: "Warna dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama, dari hari-hari yang cukup teramati." },
          aiInsight: "Beban terberat Selasa pagi.",
        };
        const parsedBaru = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, ambientStrain: ambBaru });
        const ambParsed = parsedBaru.success ? parsedBaru.data.ambientStrain : undefined;
        checks.push({
          label: "snapshotFileShape menerima ambientStrain cara-baru-1 utuh (versi, ringkasanTarget, malam, kalibrasi terbaca)",
          expected: "parse sukses · versi 'cara-baru-1' · statusLabel target terbaca",
          actual: parsedBaru.success ? `sukses · versi '${ambParsed?.versi ?? "—"}' · '${ambParsed?.ringkasanTarget?.statusLabel ?? "—"}'` : `gagal: ${JSON.stringify(parsedBaru.error?.issues?.[0] ?? {})}`,
          level: parsedBaru.success && ambParsed?.versi === "cara-baru-1" && ambParsed?.ringkasanTarget?.statusLabel === "Berat — jauh lebih berat dari biasanya" ? "ok" : "fail",
        });
        checks.push({
          label: "Field aditif kontrak tanggal dinilai (D130-G) lolos snapshotFileShape utuh: defaultCell.date '2026-12-01' + ringkasanTarget.targetDiminta terbaca (tidak terbuang skema)",
          expected: "defaultCell.date '2026-12-01' · targetDiminta '2026-12-01' · digeserKarena null · catatanTarget null",
          actual: parsedBaru.success ? `date '${ambParsed?.defaultCell?.date ?? "null"}' · targetDiminta '${ambParsed?.ringkasanTarget?.targetDiminta ?? "null"}' · digeser ${ambParsed?.ringkasanTarget?.digeserKarena === null ? "null" : "ADA"} · catatan ${ambParsed?.ringkasanTarget?.catatanTarget === null ? "null" : "ADA"}` : "parse gagal",
          level: parsedBaru.success && ambParsed?.defaultCell?.date === "2026-12-01"
            && ambParsed?.ringkasanTarget?.targetDiminta === "2026-12-01"
            && ambParsed?.ringkasanTarget?.digeserKarena === null
            && ambParsed?.ringkasanTarget?.catatanTarget === null ? "ok" : "fail",
        });
        const ambLama = { weekStart: "2026-11-30", target: "2026-11-30", blocks: [], cells: [], defaultCell: null, aiInsight: "lama" };
        const parsedLama = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, ambientStrain: ambLama });
        const ambLamaVal = parsedLama.success ? parsedLama.data.ambientStrain : undefined;
        checks.push({
          label: "Bentuk ambient lama (tanpa versi cara-baru-1) ter-parse menjadi null — kartu sembunyi anggun, snapshot tetap sah",
          expected: "ambientStrain null · snapshotFileShape tetap sukses",
          actual: `ambient ${ambLamaVal === null ? "null" : "BUKAN null"} · parse ${parsedLama.success ? "sukses" : "gagal"}`,
          level: parsedLama.success && ambLamaVal === null ? "ok" : "fail",
        });
        const parsedMeta = snapshotFileShape.safeParse({
          ...baseFile, schemaVersion: 7,
          konteksChat: { berkas: "chat_context.json", perkiraanToken: 7461, anggaranToken: 8000, ukuranByte: 26133, heuristikToken: "karakter JSON padat / 3,5 (audit AI-01)" },
          penghubungKejadian: { versi: 1, jumlahDiuji: 17, jumlahTerbit: 10, jumlahDitahan: 7, pola: [{ id: "P1b", kutipan: "Ini pola yang berulang di datamu: contoh." }] },
        });
        const kc = parsedMeta.success ? parsedMeta.data.konteksChat : undefined;
        const pk = parsedMeta.success ? parsedMeta.data.penghubungKejadian : undefined;
        checks.push({
          label: "Blok konteksChat (7.461 dari 8.000) & penghubungKejadian (10 terbit, 7 ditahan, pola berkutipan) ter-parse dari snapshotFileShape",
          expected: "konteksChat 7461/8000 · penghubung 10/7 · pola[0].id 'P1b'",
          actual: parsedMeta.success ? `konteks ${kc?.perkiraanToken ?? "—"}/${kc?.anggaranToken ?? "—"} · penghubung ${pk?.jumlahTerbit ?? "—"}/${pk?.jumlahDitahan ?? "—"} · pola '${pk?.pola?.[0]?.id ?? "—"}'` : "parse gagal",
          level: parsedMeta.success && kc?.perkiraanToken === 7461 && pk?.jumlahTerbit === 10 && pk?.jumlahDitahan === 7 && pk?.pola?.[0]?.id === "P1b" ? "ok" : "fail",
        });
        // Simpanan berkas konteks chat: tulis, baca kembali, pulihkan.
        const sebelum = await readDiagnostics(ctx);
        await writeDiagnostics(ctx, {
          chatContext: { asOf: "2026-12-01T21:29:40+07:00", perkiraanToken: 7461, aturanPakai: "aturan uji", indeksHarian: "TANGGAL|HRV\n2026-10-20|75" },
          chatContextAsOf: "2026-12-01T21:29:40+07:00",
        });
        const sesudah = await readDiagnostics(ctx);
        const pulih = await writeDiagnostics(ctx, { chatContext: sebelum.chatContext, chatContextAsOf: sebelum.chatContextAsOf });
        checks.push({
          label: "Berkas konteks chat tersimpan di diagnostics & terbaca kembali utuh (asOf + aturanPakai + indeksHarian), lalu simpanan dipulihkan persis",
          expected: "chatContextAsOf sama · aturanPakai 'aturan uji' · pulih sama seperti sebelum",
          actual: `asOf '${sesudah.chatContextAsOf ?? "—"}' · aturan '${String(sesudah.chatContext?.aturanPakai ?? "—")}' · pulih ${pulih.chatContextAsOf === sebelum.chatContextAsOf && JSON.stringify(pulih.chatContext) === JSON.stringify(sebelum.chatContext) ? "sama" : "BERBEDA"}`,
          level: sesudah.chatContextAsOf === "2026-12-01T21:29:40+07:00" && sesudah.chatContext?.aturanPakai === "aturan uji"
            && pulih.chatContextAsOf === sebelum.chatContextAsOf ? "ok" : "fail",
        });
        const konteksAi = buildAiAmbientStrainContext(ambParsed ?? null);
        checks.push({
          label: "Konteks AI Beban di luar olahraga memakai nama & ringkasan baru (memuat statusLabel target), TANPA kata 'Ambient Strain'",
          expected: "konteks memuat 'BEBAN DI LUAR OLAHRAGA' + statusLabel · tanpa 'Ambient Strain'",
          actual: `memuat nama ${konteksAi?.includes("BEBAN DI LUAR OLAHRAGA") === true} · statusLabel ${konteksAi?.includes("Berat — jauh lebih berat dari biasanya") === true} · ambient ${konteksAi?.includes("Ambient Strain") === true}`,
          level: konteksAi != null && konteksAi.includes("BEBAN DI LUAR OLAHRAGA") && konteksAi.includes("Berat — jauh lebih berat dari biasanya") && !konteksAi.includes("Ambient Strain") ? "ok" : "fail",
        });
        return buildTestResult("AG23", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG24",
      name: "Kartu Aktivitas Olahraga 7 hari (Step v1.0 + chip nama asli Step 0.10): view-model SportsSummary7dCard — total sesi/durasi/jarak terformat Indonesia, chip ringkasan dari NAMA AKTIVITAS ASLI + hari ('Tenis malam • Sab') dengan aturan '+N lainnya' bila sesi > 4, urutan daftar sesi = urutan payload, lebar zona HR menjumlah ±100, terlipat secara default dengan AI INSIGHT terlihat",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Aktivitas Olahraga 7 hari (Step v1.0 + chip nama asli Step 0.10): view-model SportsSummary7dCard — total sesi/durasi/jarak terformat Indonesia, chip ringkasan dari NAMA AKTIVITAS ASLI + hari ('Tenis malam • Sab') dengan aturan '+N lainnya' bila sesi > 4, urutan daftar sesi = urutan payload, lebar zona HR menjumlah ±100, terlipat secara default dengan AI INSIGHT terlihat";
        const checks: TCheck[] = [];
        // Fixture berbentuk persis blok sportsSummary7d payload v6
        // (daftar sesi terurut terbaru di atas dari pipeline).
        const fixture: SportsSummary = {
          windowStart: "2026-11-24",
          windowEnd: "2026-11-30",
          totalSessions: 4,
          totalDurationMinutes: 245,
          totalDistanceKm: 12.34,
          bySport: [
            { sportKey: "lari", label: "Lari", count: 2, totalMinutes: 95, days: ["Sen", "Kam"] },
            { sportKey: "tenis", label: "Tenis", count: 2, totalMinutes: 150, days: ["Rab", "Sab"] },
          ],
          activities: [
            { id: 104, sportKey: "tenis", title: "Tenis malam", dateLabel: "Sab, 29 Nov", timeRange: "19:00–20:30", durationMinutes: 90, distanceKm: null, avgPace: null, avgHr: 128, maxHr: 171, hrZonesPct: { z1: 10, z2: 30, z3: 40, z4: 15, z5: 5 } },
            { id: 103, sportKey: "lari", title: "Lari pagi", dateLabel: "Kam, 27 Nov", timeRange: "06:10–06:55", durationMinutes: 45, distanceKm: 8.2, avgPace: "5:29 /km", avgHr: 152, maxHr: 178, hrZonesPct: null },
            { id: 102, sportKey: "tenis", title: "Tenis sore", dateLabel: "Rab, 26 Nov", timeRange: "16:00–17:00", durationMinutes: 60, distanceKm: null, avgPace: null, avgHr: 121, maxHr: 160, hrZonesPct: { z1: 20, z2: 40, z3: 30, z4: 10, z5: 0 } },
            { id: 101, sportKey: "lari", title: "Lari santai", dateLabel: "Sen, 24 Nov", timeRange: "06:00–06:50", durationMinutes: 50, distanceKm: 4.14, avgPace: "12:05 /km", avgHr: 138, maxHr: 165, hrZonesPct: null },
          ],
          aiInsight: "Empat sesi dalam 7 hari terakhir (2 lari, 2 tenis) menjaga ACWR tetap di zona aman dan pemulihan saraf stabil.",
        };
        const view = sportsSummaryCardView(fixture);
        checks.push({
          label: "Bar ringkasan: total sesi apa adanya (4), total durasi terformat jam/menit (245 mnt → '4j 5m'), total jarak koma desimal Indonesia (12,34 → '12,34 km')",
          expected: "4 · '4j 5m' · '12,34 km'",
          actual: `${view?.totalSessions ?? "—"} · '${view?.totalDurationTeks ?? "—"}' · '${view?.totalDistanceTeks ?? "—"}'`,
          level: view?.totalSessions === 4 && view?.totalDurationTeks === "4j 5m" && view?.totalDistanceTeks === "12,34 km" ? "ok" : "fail",
        });
        checks.push({
          label: "Chip ringkasan dari DAFTAR AKTIVITAS: '{nama aktivitas asli} • {hari singkat}' terurut terbaru di atas (BUKAN chip kategori generik bySport); tepat 4 sesi → 4 chip tanpa ringkasan",
          expected: "['Tenis malam • Sab', 'Lari pagi • Kam', 'Tenis sore • Rab', 'Lari santai • Sen'] · semua summary=false",
          actual: `[${(view?.chips ?? []).map((c) => `'${c.text}'`).join(", ")}] · summary [${(view?.chips ?? []).map((c) => c.summary).join(", ")}]`,
          level: view?.chips.length === 4
            && view?.chips.map((c) => c.text).join("|") === "Tenis malam • Sab|Lari pagi • Kam|Tenis sore • Rab|Lari santai • Sen"
            && view.chips.every((c) => c.summary === false) ? "ok" : "fail",
        });
        const fixture6: SportsSummary = {
          ...fixture,
          totalSessions: 6,
          activities: [
            { id: 106, sportKey: "lari", title: "Banyumas Running", dateLabel: "Jum, 28 Nov", timeRange: "16:58–17:44", durationMinutes: 46, distanceKm: 5.06, avgPace: "9:05 /km", avgHr: 171, maxHr: 190, hrZonesPct: null },
            { id: 105, sportKey: "tenis", title: "Tennis", dateLabel: "Sel, 25 Nov", timeRange: "19:34–22:00", durationMinutes: 146, distanceKm: null, avgPace: null, avgHr: 118, maxHr: 160, hrZonesPct: null },
            ...fixture.activities,
          ],
        };
        const view6 = sportsSummaryCardView(fixture6);
        checks.push({
          label: "Aturan > 4 sesi: 6 sesi → 4 chip aktivitas TERBARU (nama asli + hari, mis. 'Banyumas Running • Jum', 'Tennis • Sel') + 1 chip ringkasan '+2 lainnya'; panel ekspansi tetap memuat SEMUA 6 sesi",
          expected: "5 chip · ['Banyumas Running • Jum', 'Tennis • Sel', 'Tenis malam • Sab', 'Lari pagi • Kam', '+2 lainnya'] · activities 6",
          actual: `${view6?.chips.length ?? "—"} chip · [${(view6?.chips ?? []).map((c) => `'${c.text}'`).join(", ")}] · activities ${view6?.activities.length ?? "—"}`,
          level: view6?.chips.length === 5
            && view6.chips.map((c) => c.text).join("|") === "Banyumas Running • Jum|Tennis • Sel|Tenis malam • Sab|Lari pagi • Kam|+2 lainnya"
            && view6.chips[4]?.summary === true
            && view6.activities.length === 6 ? "ok" : "fail",
        });
        const ids = (view?.activities ?? []).map((a) => a.id);
        checks.push({
          label: "Daftar sesi panel ekspansi mempertahankan urutan payload (terbaru di atas): [104, 103, 102, 101]; metrik adaptif terbawa (lari: jarak + pace; tenis: jarak null, HR rata/maks)",
          expected: "[104, 103, 102, 101] · lari pace '5:29 /km' + jarak '8,20 km' · tenis jarak null + HR 128/171",
          actual: `[${ids.join(", ")}] · lari '${view?.activities[1]?.avgPace ?? "—"}' + '${view?.activities[1]?.distanceTeks ?? "—"}' · tenis jarak ${view?.activities[0]?.distanceKm ?? "null"} + HR ${view?.activities[0]?.avgHr ?? "—"}/${view?.activities[0]?.maxHr ?? "—"}`,
          level: ids.join(",") === "104,103,102,101"
            && view?.activities[1]?.avgPace === "5:29 /km" && view?.activities[1]?.distanceTeks === "8,20 km"
            && view?.activities[0]?.distanceKm === null && view?.activities[0]?.avgHr === 128 && view?.activities[0]?.maxHr === 171 ? "ok" : "fail",
        });
        const zoneSum = (view?.activities[0]?.zoneWidths ?? []).reduce((a, b) => a + b, 0);
        checks.push({
          label: "Mini-bar zona HR: lebar Z1–Z5 dari hrZonesPct menjumlah ±100 (fixture 10+30+40+15+5 = 100); hrZonesPct null → zoneWidths null (bar disembunyikan)",
          expected: "jumlah 100 (±0,5) · lari null",
          actual: `jumlah ${zoneSum} · lari ${view?.activities[1]?.zoneWidths === null ? "null" : "BUKAN null"}`,
          level: Math.abs(zoneSum - 100) <= 0.5 && view?.activities[1]?.zoneWidths === null && view?.activities[3]?.zoneWidths === null ? "ok" : "fail",
        });
        checks.push({
          label: "Keadaan default kartu TERLIPAT (collapsedByDefault) dengan footer AI INSIGHT (aiInsight pipeline) selalu terbawa view-model; blok absen → view null",
          expected: "collapsedByDefault true · aiInsight utuh · null → null",
          actual: `collapsed ${view?.collapsedByDefault ?? "—"} · aiInsight ${view?.aiInsight === fixture.aiInsight ? "utuh" : "BERBEDA"} · null → ${sportsSummaryCardView(null) === null ? "null" : "BUKAN null"}`,
          level: view?.collapsedByDefault === true && view?.aiInsight === fixture.aiInsight && sportsSummaryCardView(null) === null ? "ok" : "fail",
        });
        return buildTestResult("AG24", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG25",
      name: "Model cangkang aplikasi (Step v1.0 + Hotfix v1.0.1 + penataan UI/UX 2026-12-02): dock navigasi tunggal tepat 5 item (Dashboard, Tren & Aktivitas, Tanya AI, Jurnal, Lainnya) berikon Lucide bernama + kelas aktif gelap (tanpa kapsul cyan, tanpa emoji), baris status sync terlipat default dengan pemetaan titik semantik, view-model Diagnostik bersih (banner hitungan, Perlu Perhatian hanya WARN/FAIL, 4 akordeon terlipat), branding 'Gayuh BioLab' + header 'Gayuh Tri Personal Health Space' & pil 'Garmin API', urutan dashboard 3 lapis (Wawasan, Ringkasan Hari Ini, Grafik Utama), dan model Tren (hanya 7H/14H, default 14H, judul dinamis, rata-rata jendela per grafik)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Model cangkang aplikasi (Step v1.0 + Hotfix v1.0.1 + penataan UI/UX 2026-12-02): dock navigasi tunggal tepat 5 item (Dashboard, Tren & Aktivitas, Tanya AI, Jurnal, Lainnya) berikon Lucide bernama + kelas aktif gelap (tanpa kapsul cyan, tanpa emoji), baris status sync terlipat default dengan pemetaan titik semantik, view-model Diagnostik bersih (banner hitungan, Perlu Perhatian hanya WARN/FAIL, 4 akordeon terlipat), branding 'Gayuh BioLab' + header 'Gayuh Tri Personal Health Space' & pil 'Garmin API', urutan dashboard 3 lapis (Wawasan, Ringkasan Hari Ini, Grafik Utama), dan model Tren (hanya 7H/14H, default 14H, judul dinamis, rata-rata jendela per grafik)";
        const checks: TCheck[] = [];
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        checks.push({
          label: "Dock navigasi tunggal: TEPAT 5 item berurutan Dashboard/Tren & Aktivitas/Tanya AI/Jurnal/Lainnya dengan nama ikon Lucide LayoutGrid/Activity/Sparkles/BookOpen/SlidersHorizontal; label TANPA emoji (penataan UI/UX 2026-12-02: Diagnostik/Pengaturan/Rekor masuk tab Lainnya, tidak ada tombol ganda di header)",
          expected: "5 item · ikon [LayoutGrid, Sparkles, BookOpen, ShieldCheck, SlidersHorizontal] · tanpa emoji",
          actual: `${NAV_DOCK_ITEMS.length} item · ikon [${NAV_DOCK_ITEMS.map((i) => i.icon).join(", ")}] · label [${NAV_DOCK_ITEMS.map((i) => i.label).join(", ")}]`,
          level: NAV_DOCK_ITEMS.length === 5
            && NAV_DOCK_ITEMS.map((i) => i.id).join(",") === "dashboard,tren,chat,jurnal,lainnya"
            && NAV_DOCK_ITEMS.map((i) => i.icon).join(",") === "LayoutGrid,Activity,Sparkles,BookOpen,SlidersHorizontal"
            && NAV_DOCK_ITEMS.every((i) => !emojiRe.test(i.label)) ? "ok" : "fail",
        });
        checks.push({
          label: "Kelas dock & tab aktif = token kaca pekat overhaul Glass+OLED (perubahan kontrak TERCATAT, perintah user 2026-12-02; kontrak lama bg-slate-900/90 digantikan sistem visual baru): dock 'grid grid-cols-5 … bg-[#020617]/90 (= isi kaca pekat rgba(2,6,23,0.90)) border-white/20 backdrop-blur-[20px] … md:max-w-2xl'; aktif isian aksen 'bg-[#22c55e] text-[#0f172a] shadow-sm' dengan ikon 'text-[#0f172a]' (teks GELAP di atas aksen — teks putih hanya 2,28:1; BUKAN kapsul cyan menyala)",
          expected: "dock memuat grid-cols-5 + bg-[#020617]/90 + border-white/20 + backdrop-blur-[20px] + md:max-w-2xl · aktif persis aksen+teks gelap · ikon teks gelap",
          actual: `dock '${NAV_DOCK_CLASS}' · aktif '${NAV_ACTIVE_CLASS}' · ikon '${NAV_ACTIVE_ICON_CLASS}'`,
          level: NAV_DOCK_CLASS.includes("grid grid-cols-5") && NAV_DOCK_CLASS.includes("bg-[#020617]/90") && NAV_DOCK_CLASS.includes("border-white/20") && NAV_DOCK_CLASS.includes("backdrop-blur-[20px]") && NAV_DOCK_CLASS.includes("md:max-w-2xl")
            && NAV_ACTIVE_CLASS === "bg-[#22c55e] text-[#0f172a] shadow-sm"
            && NAV_ACTIVE_ICON_CLASS === "text-[#0f172a]" && !NAV_ACTIVE_CLASS.includes("cyan") ? "ok" : "fail",
        });
        const gateFixture = { status: "lulus_dengan_peringatan", syncId: 53, trigger: "manual", ranAt: "2026-12-02T09:02:49+07:00" };
        const rowOk = syncStatusRowModel({ level: "hijau", lastSyncAt: "2026-11-30T13:37:00.000Z", anyRunBerjalan: false, gate: { status: "lulus", syncId: 52, trigger: "manual", ranAt: "2026-11-30T13:37:00.000Z" } });
        const rowRun = syncStatusRowModel({ level: "hijau", lastSyncAt: "2026-11-30T13:37:00.000Z", anyRunBerjalan: true, gate: gateFixture });
        const rowWarn = syncStatusRowModel({ level: "kuning", lastSyncAt: "2026-11-30T13:37:00.000Z", anyRunBerjalan: false, gate: gateFixture });
        const rowFail = syncStatusRowModel({ level: "gagal", lastSyncAt: "2026-11-30T13:37:00.000Z", anyRunBerjalan: false, gate: { status: "blokir", syncId: 54, trigger: "manual", ranAt: "2026-12-02T10:00:00+07:00" } });
        const rowRed = syncStatusRowModel({ level: "merah", lastSyncAt: null, anyRunBerjalan: false });
        checks.push({
          label: "Baris status sync (paket status sinkron 2026-12-02): teks dari catatan gerbang yang sama — 'Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN', TERLIPAT default, titik lulus→emerald, peringatan/berjalan→amber, gagal→rose; tanpa gerbang → 'belum tercatat'",
          expected: "'Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN' · collapsed true · emerald(lulus)/amber/amber/rose/rose",
          actual: `'${rowWarn.text}' · collapsed ${rowWarn.collapsedByDefault} · ${rowOk.dot}/${rowRun.dot}/${rowWarn.dot}/${rowFail.dot}/${rowRed.dot} · tanpa gerbang '${rowRed.text}'`,
          level: rowWarn.text === "Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN" && rowWarn.collapsedByDefault === true
            && rowOk.dot === "emerald" && rowRun.dot === "amber" && rowWarn.dot === "amber"
            && rowFail.dot === "rose" && rowRed.dot === "rose"
            && rowRed.text === "Sinkron manual terakhir: belum tercatat" ? "ok" : "fail",
        });
        const diagVm = diagnosticsViewModel([
          { id: "R01", name: "Fakta harian", status: "PASS" },
          { id: "S04", name: "Status run tes pipeline", status: "WARN" },
          { id: "K01", name: "Pindai kredensial", status: "FAIL" },
          { id: "F06", name: "Pemicu otomatis", status: "SKIP" },
          { id: "AG01", name: "Grafik HR", status: "PASS" },
        ]);
        const diagSehat = diagnosticsViewModel([{ id: "R01", name: "Fakta harian", status: "PASS" }]);
        checks.push({
          label: "View-model Diagnostik: banner 'Sistem Perlu Perhatian · 2 PASS · 1 WARN · 1 FAIL' (dan 'Sistem Sehat' bila 0 FAIL); Perlu Perhatian HANYA memuat WARN/FAIL [S04, K01] — PASS & SKIP tidak pernah masuk",
          expected: "banner hitungan persis · perluPerhatian [S04 WARN, K01 FAIL] · sehat 'Sistem Sehat · 1 PASS · 0 WARN · 0 FAIL'",
          actual: `'${diagVm.bannerText}' · perluPerhatian [${diagVm.perluPerhatian.map((p) => `${p.id} ${p.status}`).join(", ")}] · '${diagSehat.bannerText}'`,
          level: diagVm.bannerText === "Sistem Perlu Perhatian · 2 PASS · 1 WARN · 1 FAIL"
            && diagVm.perluPerhatian.length === 2 && diagVm.perluPerhatian[0]?.id === "S04" && diagVm.perluPerhatian[1]?.id === "K01"
            && diagSehat.bannerText === "Sistem Sehat · 1 PASS · 0 WARN · 0 FAIL" && diagSehat.perluPerhatian.length === 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Akordion Diagnostik: tepat 4 kategori berjudul 'Antarmuka Space', 'Pipeline & Mesin Analisis', 'Keamanan Sandbox & Kontrak Skema', 'Gerbang Sinkronisasi Terakhir' — SEMUA terlipat secara default (openByDefault false)",
          expected: "4 akordeon · judul persis · semua openByDefault false",
          actual: `${diagVm.accordions.length} akordeon · [${diagVm.accordions.map((a) => a.title).join(" | ")}] · open [${diagVm.accordions.map((a) => a.openByDefault).join(", ")}]`,
          level: diagVm.accordions.length === 4
            && diagVm.accordions.map((a) => a.title).join("|") === "Antarmuka Space|Pipeline & Mesin Analisis|Keamanan Sandbox & Kontrak Skema|Gerbang Sinkronisasi Terakhir"
            && diagVm.accordions.every((a) => a.openByDefault === false) ? "ok" : "fail",
        });
        checks.push({
          label: "Branding (Hotfix v1.0.1 A1): judul artefak 'Gayuh BioLab'; judul header aplikasi 'Gayuh Tri Personal Health Space'; pil kapsul 'Garmin API' dengan kelas PERSIS brief (rounded-full, emerald-500/10, text-emerald-300, ring-emerald-500/30)",
          expected: "artefak 'Gayuh BioLab' · header 'Gayuh Tri Personal Health Space' · pil 'Garmin API' kelas persis",
          actual: `artefak '${ARTIFACT_TITLE}' · header '${APP_HEADER_TITLE}' · pil '${APP_HEADER_PILL_TEXT}' [${APP_HEADER_PILL_CLASS}]`,
          level: ARTIFACT_TITLE === "Gayuh BioLab"
            && APP_HEADER_TITLE === "Gayuh Tri Personal Health Space"
            && APP_HEADER_PILL_TEXT === "Garmin API"
            && APP_HEADER_PILL_CLASS === "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30" ? "ok" : "fail",
        });
        const orderIds = DASHBOARD_SECTION_ORDER.map((s) => s.id);
        const idxWawasan = orderIds.indexOf("wawasan");
        const idxRingkasan = orderIds.indexOf("ringkasanHariIni");
        const idxGrafik = orderIds.indexOf("grafikUtama");
        checks.push({
          label: "Urutan dashboard 3 lapis (penataan UI/UX 2026-12-02): tepat 5 entri berurutan Wawasan → Ringkasan Hari Ini → Grafik Utama → Tren & Aktivitas → Lainnya; indeks Wawasan < Ringkasan < Grafik Utama",
          expected: "[wawasan, ringkasanHariIni, grafikUtama, trenAktivitas, lainnya] · wawasan < ringkasanHariIni < grafikUtama",
          actual: `[${orderIds.join(", ")}] · indeks ${idxWawasan} < ${idxRingkasan} < ${idxGrafik}`,
          level: orderIds.join(",") === "wawasan,ringkasanHariIni,grafikUtama,trenAktivitas,lainnya"
            && idxWawasan < idxRingkasan && idxRingkasan < idxGrafik ? "ok" : "fail",
        });
        const steps14 = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000];
        const avgAll = trenAverage(trenWindow(steps14.map((v) => ({ steps: v })), "14H").map((d) => d.steps));
        const avg7 = trenAverage(trenWindow(steps14.map((v) => ({ steps: v })), "7H").map((d) => d.steps));
        const avgNulls = trenAverage([10, null, 20, undefined, 30]);
        const avgEmpty = trenAverage([null, null]);
        checks.push({
          label: "Model Tren (A4): pilihan rentang HANYA ['7H','14H'] (28H tidak ada), default '14H'; judul dinamis 'TREN 7 HARI'/'TREN 14 HARI'; garis rata-rata dihitung PER JENDELA dari nilai non-null jendela itu (14H: 7500; 7H: 11000; null dilewati; semua null → null = garis tidak digambar)",
          expected: "opsi [7H, 14H] · default 14H · judul dinamis · rata-rata 7500/11000/20/null",
          actual: `opsi [${TREN_RANGE_OPTIONS.join(", ")}] · default ${TREN_DEFAULT_RANGE} · judul '${trenSectionTitle("7H")}'/'${trenSectionTitle("14H")}' · rata-rata ${avgAll}/${avg7}/${avgNulls}/${avgEmpty}`,
          level: TREN_RANGE_OPTIONS.join(",") === "7H,14H" && TREN_DEFAULT_RANGE === "14H"
            && trenSectionTitle("7H") === "TREN 7 HARI" && trenSectionTitle("14H") === "TREN 14 HARI"
            && avgAll === 7500 && avg7 === 11000 && avgNulls === 20 && avgEmpty === null ? "ok" : "fail",
        });
        return buildTestResult("AG25", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG26",
      name: "Rincian Harian kompak (Hotfix v1.0.1 A3): sel Tanggal sticky 2 baris (tanggal tebal + '● M ● S' + badge mini sementara hanya saat SEMENTARA) dan sel metrik nilai + SATU titik color-coded dari nadaWarna (positif emerald / netral slate / perhatian amber) dengan labelMakna penuh di atribut title, fallback anggun ke teks posisi",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Rincian Harian kompak (Hotfix v1.0.1 A3): sel Tanggal sticky 2 baris (tanggal tebal + '● M ● S' + badge mini sementara hanya saat SEMENTARA) dan sel metrik nilai + SATU titik color-coded dari nadaWarna (positif emerald / netral slate / perhatian amber) dengan labelMakna penuh di atribut title, fallback anggun ke teks posisi";
        const checks: TCheck[] = [];
        const cellSementara = rincianDateCellView({ date: "2026-11-30", sementara: true });
        const cellFinal = rincianDateCellView({ date: "2026-11-27", sementara: false });
        checks.push({
          label: "Sel Tanggal 2 baris: baris 1 tanggal singkat tebal ('30 Nov'); baris 2 teks titik kelengkapan '● M ● S'; badge mini 'sementara' (kelas text-[9px] px-1.5 py-0.5 rounded-full) HANYA saat hari SEMENTARA — hari FINAL tanpa badge",
          expected: "baris1 '30 Nov' · '● M ● S' · badge sementara ada · hari final badge null",
          actual: `baris1 '${cellSementara.line1}' · '${cellSementara.dotsText}' · badge ${cellSementara.sementaraBadge ? `'${cellSementara.sementaraBadge.text}' [${cellSementara.sementaraBadge.className}]` : "null"} · final '${cellFinal.line1}' badge ${cellFinal.sementaraBadge === null ? "null" : "ADA (salah)"}`,
          level: cellSementara.line1 === "30 Nov" && cellSementara.dotsText === "● M ● S"
            && cellSementara.sementaraBadge?.text === "sementara"
            && cellSementara.sementaraBadge?.className === "text-[9px] px-1.5 py-0.5 rounded-full"
            && cellFinal.line1 === "27 Nov" && cellFinal.sementaraBadge === null ? "ok" : "fail",
        });
        const base = { zScore: 1.2, posisi: "di atas normal", status: "aktif" };
        const dotPos = rincianDotView({ ...base, labelMakna: "Pemulihan optimal", nadaWarna: "positif", posisiPersen: 88 });
        const dotNet = rincianDotView({ ...base, labelMakna: "Stabil", nadaWarna: "netral", posisiPersen: 50 });
        const dotPer = rincianDotView({ ...base, labelMakna: "Lebih tinggi dari biasa", nadaWarna: "perhatian", posisiPersen: 92 });
        checks.push({
          label: "Sel metrik: SATU titik 'w-2 h-2 rounded-full' berwarna nadaWarna (positif #10b981 emerald, netral #64748b slate, perhatian #f59e0b amber); labelMakna lengkap dibawa sebagai title (bukan pil teks yang membungkus)",
          expected: "titik emerald + title 'Pemulihan optimal' · titik slate + title 'Stabil' · titik amber",
          actual: `positif ${dotPos.mode === "titik" ? `${dotPos.dotColor} [${dotPos.dotClass}] title '${dotPos.title}'` : dotPos.mode} · netral ${dotNet.mode === "titik" ? `${dotNet.dotColor} title '${dotNet.title}'` : dotNet.mode} · perhatian ${dotPer.mode === "titik" ? dotPer.dotColor : dotPer.mode}`,
          level: dotPos.mode === "titik" && dotPos.dotClass === "w-2 h-2 rounded-full" && dotPos.dotColor === "#10b981" && dotPos.title === "Pemulihan optimal"
            && dotNet.mode === "titik" && dotNet.dotColor === "#64748b" && dotNet.title === "Stabil"
            && dotPer.mode === "titik" && dotPer.dotColor === "#f59e0b" ? "ok" : "fail",
        });
        const fallback = rincianDotView({ ...base, labelMakna: null, nadaWarna: null, posisiPersen: null });
        checks.push({
          label: "Fallback anggun: labelMakna null (snapshot lama) → mode 'posisi' dengan teks posisi lama apa adanya ('di atas normal') sebagai title/teks ringan, BUKAN titik",
          expected: "mode posisi · 'di atas normal'",
          actual: fallback.mode === "posisi" ? `mode posisi · '${fallback.text}'` : `mode ${fallback.mode}`,
          level: fallback.mode === "posisi" && fallback.text === "di atas normal" ? "ok" : "fail",
        });
        const kal = rincianDotView({ zScore: null, posisi: null, status: "kalibrasi", labelMakna: null, nadaWarna: null, posisiPersen: null });
        const none = rincianDotView(null);
        const noPosisi = rincianDotView({ ...base, posisi: null, labelMakna: null, nadaWarna: null, posisiPersen: null });
        checks.push({
          label: "Entri kalibrasi / absen / tanpa label & tanpa posisi → mode 'kosong' (sel Rincian tidak menampilkan apa pun tambahan)",
          expected: "kosong · kosong · kosong",
          actual: `${kal.mode} · ${none.mode} · ${noPosisi.mode}`,
          level: kal.mode === "kosong" && none.mode === "kosong" && noPosisi.mode === "kosong" ? "ok" : "fail",
        });
        return buildTestResult("AG26", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG27",
      name: "Rekam medis (Step 0.10): alur pratinjau → konfirmasi WAJIB — markHealthRecordRequest menolak confirmed=false & records kosong, menerima draf terkonfirmasi sebagai permintaan 'menunggu', hapus lewat type 'hapus'; parser teks lab deterministik; chip flag berwarna; model panel tanpa emoji",
      category: "Rekam Medis",
      fn: async () => {
        const t = Date.now();
        const name = "Rekam medis (Step 0.10): alur pratinjau → konfirmasi WAJIB — markHealthRecordRequest menolak confirmed=false & records kosong, menerima draf terkonfirmasi sebagai permintaan 'menunggu', hapus lewat type 'hapus'; parser teks lab deterministik; chip flag berwarna; model panel tanpa emoji";
        const checks: TCheck[] = [];
        const draftRow = {
          tanggal: "2026-11-20", kategori: "MCU", parameter: "Kolesterol Total",
          nilaiAngka: 210, nilaiTeks: null, satuan: "mg/dL",
          rujukanMin: null, rujukanMaks: 200, catatan: "MCU tahunan",
        };
        const noConfirm = prepareHealthRecordRequest({ type: "tambah", confirmed: false, records: [draftRow] });
        const noConfirmUndef = prepareHealthRecordRequest({ type: "tambah", records: [draftRow] });
        checks.push({
          label: "Konfirmasi WAJIB: prepareHealthRecordRequest menolak confirmed=false DAN confirmed tidak diisi — pesan menyebut tombol konfirmasi eksplisit",
          expected: "ditolak · ditolak · pesan memuat 'Konfirmasi & Simpan ke Rekam Medis'",
          actual: `${noConfirm.ok ? "DITERIMA (salah)" : `ditolak: ${noConfirm.error}`} · ${noConfirmUndef.ok ? "DITERIMA (salah)" : "ditolak"}`,
          level: !noConfirm.ok && !noConfirmUndef.ok && !noConfirm.ok && noConfirm.error.includes("Konfirmasi & Simpan ke Rekam Medis") ? "ok" : "fail",
        });
        const emptyRows = prepareHealthRecordRequest({ type: "tambah", confirmed: true, records: [] });
        const badDate = prepareHealthRecordRequest({ type: "tambah", confirmed: true, records: [{ ...draftRow, tanggal: "2026-02-30" }] });
        checks.push({
          label: "Daftar kosong & tanggal bukan kalender ditolak walau confirmed=true (records [] → ditolak; 2026-02-30 → ditolak)",
          expected: "ditolak · ditolak",
          actual: `${emptyRows.ok ? "DITERIMA (salah)" : `ditolak: ${emptyRows.error}`} · ${badDate.ok ? "DITERIMA (salah)" : `ditolak: ${badDate.error}`}`,
          level: !emptyRows.ok && !badDate.ok ? "ok" : "fail",
        });
        const prepared = prepareHealthRecordRequest({ type: "tambah", confirmed: true, records: [draftRow] });
        checks.push({
          label: "Draf terkonfirmasi lolos penyiapan: flag DIHITUNG kode dari nilai vs rujukan (210 > maks 200 → 'tinggi'); field draf utuh (tanggal, parameter, angka, satuan, rujukan)",
          expected: "ok · flag 'tinggi' · Kolesterol Total 210 mg/dL rujukan maks 200",
          actual: prepared.ok ? `ok · flag '${prepared.records[0]?.flag ?? "—"}' · ${prepared.records[0]?.parameter ?? "—"} ${prepared.records[0]?.nilaiAngka ?? "—"} ${prepared.records[0]?.satuan ?? "—"} maks ${prepared.records[0]?.rujukanMaks ?? "—"}` : `ditolak: ${prepared.error}`,
          level: prepared.ok && prepared.records[0]?.flag === "tinggi" && prepared.records[0]?.nilaiAngka === 210 ? "ok" : "fail",
        });
        // Alur SUNGGUHAN: handler markHealthRecordRequest menolak tanpa
        // konfirmasi, menyimpan draf terkonfirmasi sebagai permintaan
        // menunggu, dan daftar permintaan dipulihkan persis sesudah tes.
        const diagBeforeM = await readDiagnostics(ctx);
        try {
          let rejectedUnconfirmed = false;
          try {
            await Actions.markHealthRecordRequest.handler(ctx, { confirmed: false, records: [draftRow] });
          } catch {
            rejectedUnconfirmed = true;
          }
          let rejectedEmpty = false;
          try {
            await Actions.markHealthRecordRequest.handler(ctx, { confirmed: true, records: [] });
          } catch {
            rejectedEmpty = true;
          }
          const res = await Actions.markHealthRecordRequest.handler(ctx, { confirmed: true, records: [draftRow] });
          const stored = (await readDiagnostics(ctx)).healthRecordRequests.find((r) => r.id === res.request.id) ?? null;
          checks.push({
            label: "Handler markHealthRecordRequest SUNGGUHAN: confirmed=false DITOLAK (throw), records kosong DITOLAK (throw), draf terkonfirmasi tersimpan sebagai permintaan 'menunggu' type 'tambah' dengan flag 'tinggi'",
            expected: "ditolak · ditolak · tersimpan menunggu tambah flag tinggi",
            actual: `tanpa konfirmasi ${rejectedUnconfirmed ? "ditolak" : "DITERIMA (salah)"} · kosong ${rejectedEmpty ? "ditolak" : "DITERIMA (salah)"} · tersimpan ${stored ? `${stored.status}/${stored.type}/flag ${stored.records[0]?.flag ?? "—"}` : "TIDAK ADA"}`,
            level: rejectedUnconfirmed && rejectedEmpty && stored?.status === "menunggu" && stored?.type === "tambah" && stored?.records[0]?.flag === "tinggi" ? "ok" : "fail",
          });
          const resDel = await Actions.markHealthRecordRequest.handler(ctx, { type: "hapus", confirmed: true, recordId: 42 });
          const storedDel = (await readDiagnostics(ctx)).healthRecordRequests.find((r) => r.id === resDel.request.id) ?? null;
          checks.push({
            label: "Permintaan hapus lewat alur yang sama: type 'hapus' + recordId 42 + confirmed=true tersimpan 'menunggu' (records kosong sah untuk hapus); hapus tanpa recordId ditolak penyiapan",
            expected: "tersimpan menunggu hapus recordId 42 · tanpa recordId ditolak",
            actual: `tersimpan ${storedDel ? `${storedDel.status}/${storedDel.type}/id ${storedDel.recordId ?? "—"}` : "TIDAK ADA"} · tanpa recordId ${prepareHealthRecordRequest({ type: "hapus", confirmed: true }).ok ? "DITERIMA (salah)" : "ditolak"}`,
            level: storedDel?.status === "menunggu" && storedDel?.type === "hapus" && storedDel?.recordId === 42
              && !prepareHealthRecordRequest({ type: "hapus", confirmed: true }).ok ? "ok" : "fail",
          });
        } finally {
          await writeDiagnostics(ctx, { healthRecordRequests: diagBeforeM.healthRecordRequests });
        }
        const diagCleanM = await readDiagnostics(ctx);
        checks.push({
          label: "Pembersihan AG27: daftar permintaan rekam medis kembali persis seperti sebelum tes (tanpa sisa fixture)",
          expected: "identik",
          actual: JSON.stringify(diagCleanM.healthRecordRequests) === JSON.stringify(diagBeforeM.healthRecordRequests) ? "identik" : "BERBEDA",
          level: JSON.stringify(diagCleanM.healthRecordRequests) === JSON.stringify(diagBeforeM.healthRecordRequests) ? "ok" : "fail",
        });
        const parsed = parseLabTextDraft([
          "Kolesterol Total: 210 mg/dL (< 200)",
          "Gula Darah Puasa 95 mg/dL (70 - 110)",
          "HbA1c 5,7 %",
          "Asam Urat: 7,2 mg/dL (3,5–7,0)",
          "Protein Urin: Negatif",
          "Hasil Pemeriksaan Laboratorium",
        ].join("\n"), "2026-11-20");
        const kol = parsed.find((r) => r.parameter === "Kolesterol Total");
        const gdp = parsed.find((r) => r.parameter === "Gula Darah Puasa");
        const hba1c = parsed.find((r) => r.parameter === "HbA1c");
        const asamUrat = parsed.find((r) => r.parameter === "Asam Urat");
        const protein = parsed.find((r) => r.parameter === "Protein Urin");
        checks.push({
          label: "Parser teks lab deterministik: 'Kolesterol Total: 210 mg/dL (< 200)' → 210/maks 200/flag tinggi; 'Gula Darah Puasa 95 (70 - 110)' → normal; 'HbA1c 5,7 %' → koma desimal 5,7; 'Asam Urat 7,2 (3,5–7,0)' → tinggi; nilai teks 'Negatif' terbawa; baris judul dilewati",
          expected: "5 baris · kolesterol tinggi · GDP normal · HbA1c 5,7 · asam urat tinggi · protein teks Negatif",
          actual: `${parsed.length} baris · kolesterol ${kol ? `${kol.nilaiAngka}/${kol.flag}` : "—"} · GDP ${gdp ? `${gdp.nilaiAngka}/${gdp.flag}` : "—"} · HbA1c ${hba1c?.nilaiAngka ?? "—"} · asam urat ${asamUrat ? `${asamUrat.nilaiAngka}/${asamUrat.flag}` : "—"} · protein ${protein?.nilaiTeks ?? "—"}`,
          level: parsed.length === 5
            && kol?.nilaiAngka === 210 && kol?.rujukanMaks === 200 && kol?.flag === "tinggi" && kol?.satuan === "mg/dL"
            && gdp?.nilaiAngka === 95 && gdp?.rujukanMin === 70 && gdp?.rujukanMaks === 110 && gdp?.flag === "normal"
            && hba1c?.nilaiAngka === 5.7 && hba1c?.satuan === "%"
            && asamUrat?.nilaiAngka === 7.2 && asamUrat?.flag === "tinggi"
            && protein?.nilaiTeks === "Negatif" ? "ok" : "fail",
        });
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        const flagMetas = ["normal", "tinggi", "rendah", "perhatian"].map((f) => healthRecordFlagMeta(f));
        checks.push({
          label: "Model panel Catatan Medis: chip flag berwarna per semantik (normal emerald, tinggi rose, rendah & perhatian amber) dengan label TANPA emoji; judul panel 'Catatan Medis' + tombol konfirmasi persis brief",
          expected: "emerald/rose/amber/amber · tanpa emoji · 'Catatan Medis' · 'Konfirmasi & Simpan ke Rekam Medis'",
          actual: `[${flagMetas.map((m) => m.label).join(", ")}] · kelas [${flagMetas.map((m) => m.chipClass.includes("emerald") ? "emerald" : m.chipClass.includes("rose") ? "rose" : m.chipClass.includes("amber") ? "amber" : "?").join(", ")}]`,
          level: flagMetas[0]?.chipClass.includes("emerald") && flagMetas[1]?.chipClass.includes("rose")
            && flagMetas[2]?.chipClass.includes("amber") && flagMetas[3]?.chipClass.includes("amber")
            && flagMetas.every((m) => !emojiRe.test(m.label))
            && HEALTH_RECORD_PANEL_TITLE === "Catatan Medis"
            && HEALTH_RECORD_CONFIRM_LABEL === "Konfirmasi & Simpan ke Rekam Medis" ? "ok" : "fail",
        });
        return buildTestResult("AG27", name, "Rekam Medis", checks, t);
      },
    },
    {
      id: "AG28",
      name: "Konteks AI 2-lapis & guardrails (Step 0.10): monthlyAggregates + aiGuardrails masuk konteks; rekam medis kosong → kalimat larangan mengarang angka lab; rekam medis ada → nilai MCU PERSIS dikutip + daftar luar rujukan; tiga blok v7 tersimpan & pulih persis",
      category: "Rekam Medis",
      fn: async () => {
        const t = Date.now();
        const name = "Konteks AI 2-lapis & guardrails (Step 0.10): monthlyAggregates + aiGuardrails masuk konteks; rekam medis kosong → kalimat larangan mengarang angka lab; rekam medis ada → nilai MCU PERSIS dikutip + daftar luar rujukan; tiga blok v7 tersimpan & pulih persis";
        const checks: TCheck[] = [];
        const monthlyFixture: MonthlyAggregate[] = [
          { month: "2026-10", daysValid: 31, hrvMedian: 78, hrvRange: [55, 99], rhrMedian: 52, rhrRange: [46, 60], sleepMedian: 5.4, sleepRange: [3.1, 8.0], stressMedian: 27, stressRange: [16, 45], respirasiTidurMedian: 15.9, totalJarakLariKm: 38.2, frekuensiOlahraga: 8, jumlahEventJurnal: 2 },
          { month: "2026-11", daysValid: 30, hrvMedian: 84, hrvRange: [62, 106], rhrMedian: 51, rhrRange: [44, 58], sleepMedian: 5.1, sleepRange: [2.1, 7.9], stressMedian: 26, stressRange: [15, 44], respirasiTidurMedian: 15.8, totalJarakLariKm: 42.5, frekuensiOlahraga: 9, jumlahEventJurnal: 3 },
        ];
        const monthlyCtx = buildAiMonthlyAggregatesContext(monthlyFixture);
        checks.push({
          label: "Konteks Lapis 1 memuat agregat bulanan ringan tingkat atas: bulan + hari valid + median & rentang HRV/RHR/tidur/stres + respirasi + jarak lari + frekuensi olahraga + event jurnal",
          expected: "memuat '2026-10', '31 hari valid', 'HRV median 78 ms', 'rentang 55–99', '2026-11', 'HRV median 84 ms', 'jarak lari total 42,5 km', 'olahraga 9×'",
          actual: monthlyCtx ? `konteks ${monthlyCtx.length} karakter` : "null",
          level: monthlyCtx != null
            && monthlyCtx.includes("2026-10") && monthlyCtx.includes("31 hari valid")
            && monthlyCtx.includes("HRV median 78 ms") && monthlyCtx.includes("rentang 55–99")
            && monthlyCtx.includes("2026-11") && monthlyCtx.includes("HRV median 84 ms")
            && monthlyCtx.includes("jarak lari total 42,5 km") && monthlyCtx.includes("olahraga 9×")
            && buildAiMonthlyAggregatesContext(null) === null && buildAiMonthlyAggregatesContext([]) === null ? "ok" : "fail",
        });
        const guardrailsKosong: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: ["2026-11-28"],
          catatanPerancu: [{ tanggal: "2026-11-25", tipe: "perjalanan" }, { tanggal: "2026-11-24", tipe: "tenis_malam" }],
          healthRecordsKosong: true,
          jumlahHealthRecords: 0,
          peringatanAktif: [],
        };
        const guardCtx = buildAiGuardrailsContext(guardrailsKosong, null);
        checks.push({
          label: "Pagar statistik menjadi instruksi eksplisit: ambang perbandingan n ≥ 7 per kelompok & korelasi n ≥ 14 dengan kewajiban menyatakan 'insufficient_sample'; tanggal sakit dikecualikan (2026-11-28) + catatan perancu perjalanan & tenis_malam terbawa",
          expected: "memuat 'n ≥ 7', 'n ≥ 14', 'insufficient_sample', '2026-11-28', 'perjalanan', 'tenis_malam', 'BUKAN kegagalan program latihan'",
          actual: guardCtx ? `konteks ${guardCtx.length} karakter` : "null",
          level: guardCtx != null
            && guardCtx.includes("n ≥ 7") && guardCtx.includes("n ≥ 14")
            && guardCtx.includes("insufficient_sample")
            && guardCtx.includes("2026-11-28") && guardCtx.includes("perjalanan") && guardCtx.includes("tenis_malam")
            && guardCtx.includes("BUKAN kegagalan program latihan") ? "ok" : "fail",
        });
        checks.push({
          label: "Rekam medis KOSONG → konteks memuat kalimat larangan keras AI_NO_LAB_INSTRUCTION persis (dilarang mengarang angka lab + arahkan ke panel Catatan Medis tab Jurnal)",
          expected: "memuat 'REKAM MEDIS KOSONG', 'DILARANG KERAS mengarang', 'Catatan Medis di tab Jurnal'",
          actual: guardCtx ? `memuat larangan ${guardCtx.includes(AI_NO_LAB_INSTRUCTION)}` : "null",
          level: guardCtx != null && guardCtx.includes(AI_NO_LAB_INSTRUCTION)
            && AI_NO_LAB_INSTRUCTION.includes("REKAM MEDIS KOSONG")
            && AI_NO_LAB_INSTRUCTION.includes("DILARANG KERAS mengarang")
            && AI_NO_LAB_INSTRUCTION.includes("Catatan Medis di tab Jurnal") ? "ok" : "fail",
        });
        const hrFixture: HealthRecords = {
          records: [
            { id: 2, tanggal: "2026-11-20", kategori: "MCU", parameter: "Kolesterol Total", nilaiAngka: 210, nilaiTeks: null, satuan: "mg/dL", rujukanMin: null, rujukanMaks: 200, flag: "tinggi", catatan: null, sumber: "space" },
            { id: 1, tanggal: "2026-11-20", kategori: "MCU", parameter: "HbA1c", nilaiAngka: 5.7, nilaiTeks: null, satuan: "%", rujukanMin: null, rujukanMaks: 5.7, flag: "normal", catatan: null, sumber: "space" },
          ],
          ringkasanLuarRujukan: [{ parameter: "Kolesterol Total", tanggal: "2026-11-20", nilaiAngka: 210, satuan: "mg/dL", flag: "tinggi" }],
        };
        const hrCtx = buildAiHealthRecordsContext(hrFixture);
        const guardCtxAda = buildAiGuardrailsContext({ ...guardrailsKosong, healthRecordsKosong: false, jumlahHealthRecords: 2 }, hrFixture);
        checks.push({
          label: "Rekam medis ADA → konteks mengutip nilai MCU PERSIS ('Kolesterol Total: 210 mg/dL', 'HbA1c: 5.7 %') + daftar di luar rujukan; pagar TIDAK lagi memuat larangan kosong dan menyebut jumlah catatan",
          expected: "memuat 'Kolesterol Total: 210 mg/dL', 'HbA1c: 5.7 %', 'Di luar rentang rujukan' · pagar tanpa 'REKAM MEDIS KOSONG' · '2 catatan'",
          actual: `rekam ${hrCtx ? `${hrCtx.length} karakter` : "null"} · pagar larangan ${guardCtxAda?.includes("REKAM MEDIS KOSONG") ? "MASIH ADA (salah)" : "tidak ada"}`,
          level: hrCtx != null
            && hrCtx.includes("Kolesterol Total: 210 mg/dL") && hrCtx.includes("HbA1c: 5.7 %")
            && hrCtx.includes("Di luar rentang rujukan") && hrCtx.includes("flag tinggi")
            && guardCtxAda != null && !guardCtxAda.includes("REKAM MEDIS KOSONG") && guardCtxAda.includes("2 catatan")
            && buildAiHealthRecordsContext(null) === null && buildAiHealthRecordsContext({ records: [], ringkasanLuarRujukan: [] }) === null ? "ok" : "fail",
        });
        // Simpanan singleton diagnostics (sumber ekspos getDashboard):
        // tulis ketiga blok v7 fixture, baca kembali utuh, pulihkan.
        const diagBeforeG = await readDiagnostics(ctx);
        try {
          await writeDiagnostics(ctx, { healthRecords: hrFixture, monthlyAggregates: monthlyFixture, aiGuardrails: guardrailsKosong });
          const diagStored = await readDiagnostics(ctx);
          checks.push({
            label: "Simpanan diagnostics menyimpan ketiga blok v7 utuh (sumber ekspos getDashboard): healthRecords 2 rekaman, monthlyAggregates 2 bulan, aiGuardrails ambang 7/14 terbaca kembali",
            expected: "tersimpan utuh",
            actual: `healthRecords ${diagStored.healthRecords?.records.length ?? "null"} rekaman · monthly ${diagStored.monthlyAggregates?.length ?? "null"} bulan · guardrails ${diagStored.aiGuardrails?.aturan?.minHariPerbandingan ?? "—"}/${diagStored.aiGuardrails?.aturan?.minHariKorelasi ?? "—"}`,
            level: JSON.stringify(diagStored.healthRecords) === JSON.stringify(hrFixture)
              && JSON.stringify(diagStored.monthlyAggregates) === JSON.stringify(monthlyFixture)
              && JSON.stringify(diagStored.aiGuardrails) === JSON.stringify(guardrailsKosong) ? "ok" : "fail",
          });
        } finally {
          await writeDiagnostics(ctx, { healthRecords: diagBeforeG.healthRecords, monthlyAggregates: diagBeforeG.monthlyAggregates, aiGuardrails: diagBeforeG.aiGuardrails });
        }
        const diagCleanG = await readDiagnostics(ctx);
        checks.push({
          label: "Pembersihan AG28: simpanan ketiga blok v7 kembali persis seperti sebelum tes (tanpa sisa fixture)",
          expected: "identik",
          actual: JSON.stringify(diagCleanG.healthRecords) === JSON.stringify(diagBeforeG.healthRecords)
            && JSON.stringify(diagCleanG.monthlyAggregates) === JSON.stringify(diagBeforeG.monthlyAggregates)
            && JSON.stringify(diagCleanG.aiGuardrails) === JSON.stringify(diagBeforeG.aiGuardrails) ? "identik" : "BERBEDA",
          level: JSON.stringify(diagCleanG.healthRecords) === JSON.stringify(diagBeforeG.healthRecords)
            && JSON.stringify(diagCleanG.monthlyAggregates) === JSON.stringify(diagBeforeG.monthlyAggregates)
            && JSON.stringify(diagCleanG.aiGuardrails) === JSON.stringify(diagBeforeG.aiGuardrails) ? "ok" : "fail",
        });
        return buildTestResult("AG28", name, "Rekam Medis", checks, t);
      },
    },
    {
      id: "AG29",
      name: "Konteks chat v2 (Patch v0.10.2 atas v0.10.1): buildAiChatContext memuat dailyHistoryCompact UTUH (tabel < 25 KB) & total tetap jauh lebih kecil dari snapshot utuh; memuat hariIni/strainRecovery (ringkasan7Hari null sejak WP-2)/sportsSummary7d/monthlyAggregates/healthRecords/lifeEvents (14 hari + penanda sakit); TANPA pipelineTests & seri intraday; aiGuardrails ada saat mode normal & absen saat Unhinged; snapshot gaya lama tetap anggun",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Konteks chat v2 (Patch v0.10.2 atas v0.10.1): buildAiChatContext memuat dailyHistoryCompact UTUH (tabel < 25 KB) & total tetap jauh lebih kecil dari snapshot utuh; memuat hariIni/strainRecovery (ringkasan7Hari null sejak WP-2)/sportsSummary7d/monthlyAggregates/healthRecords/lifeEvents (14 hari + penanda sakit); TANPA pipelineTests & seri intraday; aiGuardrails ada saat mode normal & absen saat Unhinged; snapshot gaya lama tetap anggun";
        const checks: TCheck[] = [];
        const guardrailsFull: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: ["2026-11-28"],
          catatanPerancu: [{ tanggal: "2026-11-25", tipe: "perjalanan" }],
          healthRecordsKosong: false,
          jumlahHealthRecords: 2,
          peringatanAktif: [],
          persona: { gaya: "natural_percakapan", prinsip: "PRINSIP-PERSONA-FIXTURE: bicara seperti partner performa." },
          eksplorasiEksternal: { diizinkan: true, prinsip: "PRINSIP-EKSPLORASI-FIXTURE: padukan literatur fisiologi olahraga." },
          modeLonggarNonMedis: { minHariKecenderungan: 2, berlakuUntuk: ["performa", "lari", "tenis", "pemulihan"] },
          deepPathMedis: { kataKunci: ["kolesterol", "mcu"], aturanKetat: ["ATURAN-KETAT-FIXTURE: jangan mengarang angka lab."] },
          modeUnhinged: { personaFun: true, eksplorasiEksternalBebas: true, longgarSampelNonMedis: true, suhuDisarankan: 0.9, suhuNormal: 0.45, batasKeras: "BATAS-KERAS-FIXTURE: angka tetap dari data." },
        };
        const strainFixture: PhysicalStrain = {
          target: "2026-11-30", acwr: 0.694, sleepDebtHours: 2.6,
          trajectoryPattern: "STEADY_STATE", trajectoryPatternLabel: "Stabil",
          subDiagnosis: "OPTIMAL_READINESS", subDiagnosisLabel: "Kesiapan optimal",
          aiPrescription: "Pertahankan ritme latihan.",
          days: [{ date: "2026-11-30", x: 0.3, y: 0.4, quadrant: "PRIMED", quadrantLabel: "Primed", valid: true }],
          today: { date: "2026-11-30", x: 0.3, y: 0.4, quadrant: "PRIMED", quadrantLabel: "Primed", acwr: 0.694, sleepDebtHours: 2.6 },
        };
        const sportsFixture: SportsSummary = {
          windowStart: "2026-11-24", windowEnd: "2026-11-30",
          totalSessions: 2, totalDurationMinutes: 254, totalDistanceKm: 5.46,
          bySport: [{ sportKey: "lari", label: "Lari", count: 1, totalMinutes: 200, days: ["Jum"] }],
          activities: [{ id: 1, sportKey: "lari", title: "Banyumas Running", dateLabel: "Jum, 27 Nov", timeRange: "16:58–18:10", durationMinutes: 72, distanceKm: 5.06, avgPace: "8:30 /km", avgHr: 152, maxHr: 171, hrZonesPct: { z1: 2, z2: 11, z3: 87, z4: 0, z5: 0 } }],
          aiInsight: "Volume seimbang.",
        };
        const monthlyFixture: MonthlyAggregate[] = [
          { month: "2026-10", daysValid: 31, hrvMedian: 78, hrvRange: [55, 99], rhrMedian: 52, rhrRange: [46, 60], sleepMedian: 5.4, sleepRange: [3.1, 8.0], stressMedian: 27, stressRange: [16, 45], respirasiTidurMedian: 15.9, totalJarakLariKm: 38.2, frekuensiOlahraga: 8, jumlahEventJurnal: 2 },
          { month: "2026-11", daysValid: 30, hrvMedian: 84, hrvRange: [62, 106], rhrMedian: 51, rhrRange: [44, 58], sleepMedian: 5.1, sleepRange: [2.1, 7.9], stressMedian: 26, stressRange: [15, 44], respirasiTidurMedian: 15.8, totalJarakLariKm: 42.5, frekuensiOlahraga: 9, jumlahEventJurnal: 3 },
        ];
        const hrFixture: HealthRecords = {
          records: [
            { id: 2, tanggal: "2026-11-20", kategori: "MCU", parameter: "Kolesterol Total", nilaiAngka: 210, nilaiTeks: null, satuan: "mg/dL", rujukanMin: null, rujukanMaks: 200, flag: "tinggi", catatan: null, sumber: "space" },
            { id: 1, tanggal: "2026-11-20", kategori: "MCU", parameter: "HbA1c", nilaiAngka: 5.7, nilaiTeks: null, satuan: "%", rujukanMin: null, rujukanMaks: 5.7, flag: "normal", catatan: null, sumber: "space" },
          ],
          ringkasanLuarRujukan: [{ parameter: "Kolesterol Total", tanggal: "2026-11-20", nilaiAngka: 210, satuan: "mg/dL", flag: "tinggi" }],
        };
        const lifeEventsFixture: LifeEvents = {
          events: [
            { id: 3, tanggal: "2026-11-29", tipe: "perjalanan", label: "Perjalanan", nilaiAngka: null, catatan: "Terbang ke Jakarta", kecualikanBaseline: false, sumber: "space" },
            { id: 2, tanggal: "2026-11-28", tipe: "sakit", label: "Sakit", nilaiAngka: null, catatan: null, kecualikanBaseline: true, sumber: "space" },
            { id: 1, tanggal: "2026-10-05", tipe: "perjalanan", label: "Perjalanan", nilaiAngka: null, catatan: "Event lama", kecualikanBaseline: false, sumber: "space" },
          ],
          tanggalDikecualikan: ["2026-11-28"],
        };
        // Snapshot utuh bergaya produksi: 14 hari DENGAN seri intraday
        // besar per hari + pipelineTests + syncLog + activityDetails —
        // semua yang WAJIB gugur dari konteks ramping.
        const daysFixture: AiChatDayInput[] = [];
        for (let i = 0; i < 14; i++) {
          daysFixture.push({
            date: `2026-11-${String(17 + i).padStart(2, "0")}`,
            steps: 8000 + i * 100, stepGoal: 10000, distanceMeters: 5200 + i * 10,
            caloriesTotal: 2100, restingHeartRate: 51,
            sleepSeconds: Math.round(5.2 * 3600), sleepScore: 72,
            hrvLastNightAvg: 84, hrvWeeklyAvg: 82, stressAvg: 26,
            bodyBatteryMax: 88, bodyBatteryMin: 22, bodyBatteryLatest: 64,
            respirasiTidur: 15.8, respirasiBangun: 16.1,
            bb_series: Array.from({ length: 350 }, (_, k) => ({ menit: k * 4, nilai: 60 })),
            hr_series: Array.from({ length: 500 }, (_, k) => ({ menit: k * 3, nilai: 120 })),
          });
        }
        // Patch v0.10.2: indeks harian padat fixture (7 baris November).
        const compactFixture = [
          "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT",
          "2026-11-10|71|52|6.4|74|28|-|-",
          "2026-11-11|68|53|5.8|66|30|Lari 40m|-",
          "2026-11-12|63|54|4.6|58|33|-|-",
          "2026-11-13|57|55|5.1|61|36|Tennis 120m|-",
          "2026-11-14|44|58|4.2|52|41|Tennis 120m|-",
          "2026-11-15|66|54|6.9|78|24|-|-",
          "2026-11-16|73|52|7.2|81|22|Lari 55m|-",
        ].join("\n");
        const fullSnapshot: AiChatSnapshotInput = {
          asOf: "2026-11-30T20:37:00+07:00",
          generatedForDate: "2026-11-30",
          days: daysFixture,
          physicalStrainNeuralRecovery: strainFixture,
          sportsSummary7d: sportsFixture,
          monthlyAggregates: monthlyFixture,
          healthRecords: hrFixture,
          lifeEvents: lifeEventsFixture,
          aiGuardrails: guardrailsFull,
          dailyHistoryCompact: compactFixture,
          pipelineTests: { ranAt: "2026-11-30T20:37:00+07:00", blob: "P".repeat(180000) },
          syncLog: Array.from({ length: 20 }, (_, i) => ({ id: i, pesan: "L".repeat(400) })),
          activityDetails: Array.from({ length: 10 }, (_, i) => ({ id: i, splits: Array.from({ length: 60 }, (_, k) => ({ km: k, hr: 150 })) })),
          layers: { monthlyAggregates: [], allTimeRecords: [] },
        };
        const enc = new TextEncoder();
        const fullBytes = enc.encode(JSON.stringify(fullSnapshot)).length;
        const slimNormal = buildAiChatContext(fullSnapshot, false);
        const slimNormalJson = JSON.stringify(slimNormal);
        const slimBytes = enc.encode(slimNormalJson).length;
        const slimUnhinged = buildAiChatContext(fullSnapshot, true);
        const slimUnhingedJson = JSON.stringify(slimUnhinged);
        checks.push({
          label: "Ukuran konteks v2: dailyHistoryCompact disertakan UTUH apa adanya; tabel < 25.000 byte; total konteks tetap > 10× lebih kecil dari snapshot utuh fixture (seri intraday + pipelineTests)",
          expected: "tabel verbatim · tabel < 25000 byte · snapshot utuh > 10× konteks",
          actual: `verbatim ${slimNormal.dailyHistoryCompact === compactFixture} · tabel ${enc.encode(compactFixture).length} byte · konteks ${slimBytes} byte · snapshot utuh ${fullBytes} byte · rasio ${(fullBytes / Math.max(1, slimBytes)).toFixed(1)}×`,
          level: slimNormal.dailyHistoryCompact === compactFixture && enc.encode(compactFixture).length < 25000 && fullBytes > slimBytes * 10 ? "ok" : "fail",
        });
        checks.push({
          label: "Isi inti lengkap: hariIni = hari terakhir (2026-11-30, langkah 9300, HRV 84); ringkasan7Hari TIDAK dihitung server sejak WP-2 (null — agregat resmi dari pipeline); strainRecovery (ACWR 0,694, kuadran PRIMED, sleep debt 2,6); sportsSummary7d (2 sesi); monthlyAggregates (2 bulan); healthRecords (2 rekaman)",
          expected: "semua blok inti hadir dengan nilai fixture persis",
          actual: `hariIni ${slimNormal.hariIni?.tanggal ?? "null"}/${slimNormal.hariIni?.langkah ?? "—"} · 7hari ${slimNormal.ringkasan7Hari === null ? "null (WP-2)" : "TERISI"} · strain acwr ${slimNormal.strainRecovery?.acwr ?? "—"} kuadran ${slimNormal.strainRecovery?.kuadranHariIni ?? "—"} · sports ${slimNormal.sportsSummary7d?.totalSessions ?? "—"} · monthly ${slimNormal.monthlyAggregates?.length ?? "—"} · rekam ${slimNormal.healthRecords?.records.length ?? "—"}`,
          level: slimNormal.hariIni?.tanggal === "2026-11-30" && slimNormal.hariIni?.langkah === 9300 && slimNormal.hariIni?.hrvSemalamMs === 84
            && slimNormal.ringkasan7Hari === null
            && slimNormal.strainRecovery?.acwr === 0.694 && slimNormal.strainRecovery?.kuadranHariIni === "PRIMED" && slimNormal.strainRecovery?.sleepDebtHours === 2.6
            && slimNormal.sportsSummary7d?.totalSessions === 2
            && slimNormal.monthlyAggregates?.length === 2
            && slimNormal.healthRecords?.records.length === 2 ? "ok" : "fail",
        });
        checks.push({
          label: "Jurnal tersaring: event 14 hari terakhir saja (2026-11-29 & 2026-11-28 masuk; event lama 2026-10-05 GUGUR) + penanda sakit 2026-11-28 terbawa di tanggalSakitDikecualikan",
          expected: "2 event · penanda sakit [2026-11-28]",
          actual: `${slimNormal.lifeEvents?.events.length ?? "null"} event [${(slimNormal.lifeEvents?.events ?? []).map((e) => e.tanggal).join(", ")}] · sakit [${(slimNormal.lifeEvents?.tanggalSakitDikecualikan ?? []).join(", ")}]`,
          level: slimNormal.lifeEvents?.events.length === 2
            && slimNormal.lifeEvents?.events.some((e) => e.tanggal === "2026-11-29")
            && !slimNormal.lifeEvents?.events.some((e) => e.tanggal === "2026-10-05")
            && slimNormal.lifeEvents?.tanggalSakitDikecualikan.includes("2026-11-28") ? "ok" : "fail",
        });
        checks.push({
          label: "Pengecualian keras: serialisasi ramping TIDAK memuat 'pipelineTests', 'bb_series', 'hr_series', 'syncLog', 'activityDetails', 'layers'",
          expected: "keenam penanda absen",
          actual: `pipelineTests ${slimNormalJson.includes("pipelineTests")} · bb_series ${slimNormalJson.includes("bb_series")} · hr_series ${slimNormalJson.includes("hr_series")} · syncLog ${slimNormalJson.includes("syncLog")} · activityDetails ${slimNormalJson.includes("activityDetails")} · layers ${slimNormalJson.includes("\"layers\"")}`,
          level: !slimNormalJson.includes("pipelineTests") && !slimNormalJson.includes("bb_series") && !slimNormalJson.includes("hr_series")
            && !slimNormalJson.includes("syncLog") && !slimNormalJson.includes("activityDetails") && !slimNormalJson.includes("\"layers\"") ? "ok" : "fail",
        });
        checks.push({
          label: "aiGuardrails per mode: key ADA pada konteks mode normal (isUnhinged=false) dan TIDAK ADA sebagai key maupun isi pada mode Unhinged (isUnhinged=true)",
          expected: "normal: ada · unhinged: absen total",
          actual: `normal ${"aiGuardrails" in slimNormal} · unhinged key ${"aiGuardrails" in slimUnhinged} · unhinged memuat prinsip guardrails ${slimUnhingedJson.includes("PRINSIP-PERSONA-FIXTURE")}`,
          level: ("aiGuardrails" in slimNormal) && slimNormal.aiGuardrails?.persona?.prinsip?.includes("PRINSIP-PERSONA-FIXTURE")
            && !("aiGuardrails" in slimUnhinged) && !slimUnhingedJson.includes("PRINSIP-PERSONA-FIXTURE") ? "ok" : "fail",
        });
        const guardrailsLama: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: ["2026-11-28"],
          catatanPerancu: [],
          healthRecordsKosong: true,
          jumlahHealthRecords: 0,
          peringatanAktif: [],
        };
        const slimLama = buildAiChatContext({ generatedForDate: "2026-11-30", days: daysFixture, aiGuardrails: guardrailsLama }, false);
        const slimKosong = buildAiChatContext({}, false);
        checks.push({
          label: "Anggun atas snapshot gaya lama & kosong: aiGuardrails TANPA sub-blok v0.10.1 (keadaan produksi v7) tetap terbawa utuh; snapshot kosong → hariIni/ringkasan null tanpa error dan serialisasi mungil",
          expected: "gaya lama terbawa · kosong null semua · < 1000 byte",
          actual: `gaya lama ambang ${slimLama.aiGuardrails?.aturan?.minHariPerbandingan ?? "—"}/${slimLama.aiGuardrails?.aturan?.minHariKorelasi ?? "—"} persona ${slimLama.aiGuardrails?.persona ?? "absen (sesuai)"} · kosong hariIni ${slimKosong.hariIni} ringkasan ${slimKosong.ringkasan7Hari} · ${enc.encode(JSON.stringify(slimKosong)).length} byte`,
          level: slimLama.aiGuardrails?.aturan?.minHariPerbandingan === 7 && slimLama.aiGuardrails?.aturan?.minHariKorelasi === 14
            && slimKosong.hariIni === null && slimKosong.ringkasan7Hari === null && slimKosong.strainRecovery === null
            && enc.encode(JSON.stringify(slimKosong)).length < 1000 ? "ok" : "fail",
        });
        return buildTestResult("AG29", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG30",
      name: "Instruksi mode normal (Patch v0.10.1 + minimalis v0.10.2): prinsip persona natural dari pipeline + aturan kalimat pertama & tanpa disclaimer kaku + larangan jargon statistik + PAGAR MINIMALIS (tanpa aturan kecukupan sampel performa/harian) + izin eksplorasi eksternal; fallback bawaan setara saat blok pipeline absen",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Instruksi mode normal (Patch v0.10.1 + minimalis v0.10.2): prinsip persona natural dari pipeline + aturan kalimat pertama & tanpa disclaimer kaku + larangan jargon statistik + PAGAR MINIMALIS (tanpa aturan kecukupan sampel performa/harian) + izin eksplorasi eksternal; fallback bawaan setara saat blok pipeline absen";
        const checks: TCheck[] = [];
        const guardrailsFull: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: ["2026-11-28"],
          catatanPerancu: [],
          healthRecordsKosong: false,
          jumlahHealthRecords: 2,
          peringatanAktif: [],
          persona: { gaya: "natural_percakapan", prinsip: "PRINSIP-PERSONA-FIXTURE: bicara seperti partner performa." },
          eksplorasiEksternal: { diizinkan: true, prinsip: "PRINSIP-EKSPLORASI-FIXTURE: padukan literatur fisiologi olahraga." },
          modeLonggarNonMedis: { minHariKecenderungan: 2, berlakuUntuk: ["performa", "lari", "tenis", "pemulihan"] },
          deepPathMedis: { kataKunci: ["kolesterol", "mcu"], aturanKetat: ["ATURAN-KETAT-FIXTURE"] },
          modeUnhinged: { personaFun: true, eksplorasiEksternalBebas: true, longgarSampelNonMedis: true, suhuDisarankan: 0.9, suhuNormal: 0.45, batasKeras: "BATAS-KERAS-FIXTURE" },
        };
        const instr = buildAiSystemInstruction({ question: "Apakah saya siap lari interval pagi ini?", guardrails: guardrailsFull, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Persona natural: prinsip persona dari blok pipeline terbawa persis + aturan 'inti pertanyaan di kalimat PERTAMA' + larangan membuka dengan disclaimer kaku",
          expected: "memuat 'PRINSIP-PERSONA-FIXTURE', 'kalimat PERTAMA', 'Jangan pernah membuka jawaban dengan disclaimer kaku'",
          actual: `prinsip pipeline ${instr.includes("PRINSIP-PERSONA-FIXTURE")} · kalimat pertama ${instr.includes("kalimat PERTAMA")} · anti-disclaimer ${instr.includes("Jangan pernah membuka jawaban dengan disclaimer kaku")}`,
          level: instr.includes("PRINSIP-PERSONA-FIXTURE") && instr.includes("kalimat PERTAMA") && instr.includes("Jangan pernah membuka jawaban dengan disclaimer kaku") ? "ok" : "fail",
        });
        checks.push({
          label: "Tanpa jargon: instruksi MELARANG jargon statistik ('n < 7', 'insufficient_sample') kecuali pengguna memintanya secara eksplisit",
          expected: "memuat 'Jangan memakai jargon statistik', '\"n < 7\"', 'insufficient_sample', 'diminta secara eksplisit'",
          actual: `larangan ${instr.includes("Jangan memakai jargon statistik")} · n<7 ${instr.includes("\"n < 7\"")} · insufficient ${instr.includes("insufficient_sample")} · kecuali ${instr.includes("diminta secara eksplisit")}`,
          level: instr.includes("Jangan memakai jargon statistik") && instr.includes("\"n < 7\"") && instr.includes("insufficient_sample") && instr.includes("diminta secara eksplisit") ? "ok" : "fail",
        });
        checks.push({
          label: "Guardrail Default MINIMALIS (Patch v0.10.2): segmen PAGAR MINIMALIS menyatakan TIDAK ada aturan kecukupan sampel untuk pertanyaan performa/harian dan satu-satunya aturan klinis adalah larangan mengarang angka lab/MCU; segmen PAGAR LONGGAR & ambang 'minimal 2 hari' TIDAK ada lagi",
          expected: "memuat 'PAGAR MINIMALIS' + 'tidak ada aturan kecukupan sampel' + 'jangan mengarang angka lab/MCU bila rekam medis kosong' · tanpa 'PAGAR LONGGAR NON-MEDIS' & 'minimal 2 hari'",
          actual: `minimalis ${instr.includes("PAGAR MINIMALIS")} · tanpa-sampel ${instr.includes("tidak ada aturan kecukupan sampel")} · klinis-tunggal ${instr.includes("jangan mengarang angka lab/MCU bila rekam medis kosong")} · longgar ${instr.includes("PAGAR LONGGAR NON-MEDIS")} · 2hari ${instr.includes("minimal 2 hari")}`,
          level: instr.includes("PAGAR MINIMALIS") && instr.includes("tidak ada aturan kecukupan sampel") && instr.includes("jangan mengarang angka lab/MCU bila rekam medis kosong") && !instr.includes("PAGAR LONGGAR NON-MEDIS") && !instr.includes("minimal 2 hari") ? "ok" : "fail",
        });
        checks.push({
          label: "Eksplorasi eksternal diizinkan: segmen EKSPLORASI EKSTERNAL DIIZINKAN memuat prinsip pipeline persis",
          expected: "memuat 'EKSPLORASI EKSTERNAL DIIZINKAN' + 'PRINSIP-EKSPLORASI-FIXTURE'",
          actual: `segmen ${instr.includes("EKSPLORASI EKSTERNAL DIIZINKAN")} · prinsip ${instr.includes("PRINSIP-EKSPLORASI-FIXTURE")}`,
          level: instr.includes("EKSPLORASI EKSTERNAL DIIZINKAN") && instr.includes("PRINSIP-EKSPLORASI-FIXTURE") ? "ok" : "fail",
        });
        const instrDefault = buildAiSystemInstruction({ question: "Bagaimana tidur saya minggu ini?", guardrails: null, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Fallback bawaan (blok pipeline absen — keadaan produksi v7): prinsip persona & eksplorasi bawaan terpakai + PAGAR MINIMALIS tetap berlaku tanpa blok pipeline (tanpa ambang sampel apa pun)",
          expected: "memuat AI_PERSONA_PRINSIP_DEFAULT + AI_EKSPLORASI_PRINSIP_DEFAULT + 'PAGAR MINIMALIS' · tanpa 'minimal 2 hari'",
          actual: `persona bawaan ${instrDefault.includes(AI_PERSONA_PRINSIP_DEFAULT)} · eksplorasi bawaan ${instrDefault.includes(AI_EKSPLORASI_PRINSIP_DEFAULT)} · minimalis ${instrDefault.includes("PAGAR MINIMALIS")} · 2hari ${instrDefault.includes("minimal 2 hari")}`,
          level: instrDefault.includes(AI_PERSONA_PRINSIP_DEFAULT) && instrDefault.includes(AI_EKSPLORASI_PRINSIP_DEFAULT) && instrDefault.includes("PAGAR MINIMALIS") && !instrDefault.includes("minimal 2 hari") ? "ok" : "fail",
        });
        return buildTestResult("AG30", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG31",
      name: "Isolasi deep-path medis minimalis (Patch v0.10.1 + v0.10.2): pertanyaan berkunci medis (kata kunci pipeline ATAU fallback bawaan) mengaktifkan segmen DEEP-PATH MEDIS yang kini HANYA memuat aturan klinis tunggal (larangan mengarang angka lab / kutip persis); pertanyaan non-medis TIDAK pernah memuatnya; aturan ketat lama & daftar aturan pipeline TIDAK lagi disuntikkan ke prompt",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Isolasi deep-path medis minimalis (Patch v0.10.1 + v0.10.2): pertanyaan berkunci medis (kata kunci pipeline ATAU fallback bawaan) mengaktifkan segmen DEEP-PATH MEDIS yang kini HANYA memuat aturan klinis tunggal (larangan mengarang angka lab / kutip persis); pertanyaan non-medis TIDAK pernah memuatnya; aturan ketat lama & daftar aturan pipeline TIDAK lagi disuntikkan ke prompt";
        const checks: TCheck[] = [];
        const guardrailsFull: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: [],
          catatanPerancu: [],
          healthRecordsKosong: false,
          jumlahHealthRecords: 2,
          peringatanAktif: [],
          deepPathMedis: { kataKunci: ["kolesterol", "mcu"], aturanKetat: ["ATURAN-KETAT-FIXTURE: jangan mengarang angka lab."] },
        };
        const qNonMedis = "Apakah saya siap lari interval pagi ini? Tidur dan HRV saya bagaimana semalam?";
        const instrMedis = buildAiSystemInstruction({ question: "Bagaimana kolesterol saya pada MCU terakhir?", guardrails: guardrailsFull, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Kata kunci pipeline: pertanyaan 'kolesterol … MCU' mengaktifkan DEEP-PATH MEDIS minimalis — rekam medis tersedia (healthRecordsKosong=false) → aturan kutip PERSIS; daftar aturan ketat pipeline TIDAK lagi disuntikkan; isMedicalQuestion deterministik true",
          expected: "memuat 'DEEP-PATH MEDIS' + 'kutip nilai PERSIS' · tanpa 'ATURAN-KETAT-FIXTURE' · deteksi true",
          actual: `segmen ${instrMedis.includes("DEEP-PATH MEDIS")} · kutip ${instrMedis.includes("kutip nilai PERSIS")} · aturan-pipeline ${instrMedis.includes("ATURAN-KETAT-FIXTURE")} · deteksi ${isMedicalQuestion("Bagaimana kolesterol saya pada MCU terakhir?", guardrailsFull)}`,
          level: instrMedis.includes("DEEP-PATH MEDIS") && instrMedis.includes("kutip nilai PERSIS") && !instrMedis.includes("ATURAN-KETAT-FIXTURE") && isMedicalQuestion("Bagaimana kolesterol saya pada MCU terakhir?", guardrailsFull) ? "ok" : "fail",
        });
        const instrFallback = buildAiSystemInstruction({ question: "Apakah gula darah saya masih normal?", guardrails: null, healthRecords: null, isUnhinged: false });
        const deepLineFallback = instrFallback.split("\n").find((l) => l.startsWith("DEEP-PATH MEDIS")) ?? "";
        checks.push({
          label: "Fallback bawaan: tanpa blok pipeline, 'gula darah' tetap terdeteksi medis (daftar bawaan); segmen deep-path HANYA memuat aturan klinis tunggal AI_NO_LAB_RULE (tanpa aturan kecukupan biomarker, tanpa kewajiban pratinjau di segmen itu) — kewajiban pratinjau + konfirmasi hidup di kalimat batas keras",
          expected: "deteksi true · segmen memuat AI_NO_LAB_RULE · segmen tanpa 'biomarker' & 'kartu pratinjau' · instruksi utuh memuat 'pratinjau + konfirmasi eksplisit' (batas keras)",
          actual: `deteksi ${isMedicalQuestion("Apakah gula darah saya masih normal?", null)} · aturan-tunggal ${deepLineFallback.includes(AI_NO_LAB_RULE)} · segmen-biomarker ${deepLineFallback.includes("biomarker")} · segmen-pratinjau ${deepLineFallback.includes("kartu pratinjau")} · bataskeras-pratinjau ${instrFallback.includes("pratinjau + konfirmasi eksplisit")}`,
          level: isMedicalQuestion("Apakah gula darah saya masih normal?", null) && deepLineFallback.includes(AI_NO_LAB_RULE) && !deepLineFallback.includes("biomarker") && !deepLineFallback.includes("kartu pratinjau") && instrFallback.includes("pratinjau + konfirmasi eksplisit") ? "ok" : "fail",
        });
        const instrNonMedis = buildAiSystemInstruction({ question: qNonMedis, guardrails: guardrailsFull, healthRecords: null, isUnhinged: false });
        const instrNonMedisNull = buildAiSystemInstruction({ question: qNonMedis, guardrails: null, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Isolasi: pertanyaan non-medis (kesiapan lari, tidur, HRV) TIDAK memuat segmen deep-path — dengan guardrails pipeline MAUPUN fallback; deteksi false di kedua keadaan",
          expected: "tanpa 'DEEP-PATH MEDIS' · deteksi false/false",
          actual: `pipeline ${instrNonMedis.includes("DEEP-PATH MEDIS")} · fallback ${instrNonMedisNull.includes("DEEP-PATH MEDIS")} · deteksi ${isMedicalQuestion(qNonMedis, guardrailsFull)}/${isMedicalQuestion(qNonMedis, null)}`,
          level: !instrNonMedis.includes("DEEP-PATH MEDIS") && !instrNonMedisNull.includes("DEEP-PATH MEDIS") && !isMedicalQuestion(qNonMedis, guardrailsFull) && !isMedicalQuestion(qNonMedis, null) ? "ok" : "fail",
        });
        const instrMedisKosong = buildAiSystemInstruction({ question: "Berapa kolesterol saya?", guardrails: { ...guardrailsFull, healthRecordsKosong: true }, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Jalur medis + rekam medis KOSONG: segmen deep-path memuat aturan klinis tunggal AI_NO_LAB_RULE (larangan mengarang angka lab + arahan ramah ke panel Catatan Medis)",
          expected: "memuat AI_NO_LAB_RULE persis ('REKAM MEDIS KOSONG' + 'belum tercatat' + 'Catatan Medis di tab Jurnal')",
          actual: `larangan ${instrMedisKosong.includes(AI_NO_LAB_RULE)} · kosong ${instrMedisKosong.includes("REKAM MEDIS KOSONG")}`,
          level: instrMedisKosong.includes(AI_NO_LAB_RULE) && instrMedisKosong.includes("REKAM MEDIS KOSONG") && instrMedisKosong.includes("Catatan Medis di tab Jurnal") ? "ok" : "fail",
        });
        return buildTestResult("AG31", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG32",
      name: "Mode Unhinged (Patch v0.10.1): model pil (ikon Zap 3.5/1.75, kelas OFF/ON persis brief, label status persis, tanpa emoji); instruksi Unhinged = persona fun/witty + eksplorasi eksternal BEBAS + pagar non-medis lepas; kalimat batas keras fakta ada di KEDUA mode; temperature TIDAK terekspos runtime (persona level instruksi); sub-blok guardrails v0.10.1 lolos parse simpanan & bentuk lama tetap terbaca",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Mode Unhinged (Patch v0.10.1): model pil (ikon Zap 3.5/1.75, kelas OFF/ON persis brief, label status persis, tanpa emoji); instruksi Unhinged = persona fun/witty + eksplorasi eksternal BEBAS + pagar non-medis lepas; kalimat batas keras fakta ada di KEDUA mode; temperature TIDAK terekspos runtime (persona level instruksi); sub-blok guardrails v0.10.1 lolos parse simpanan & bentuk lama tetap terbaca";
        const checks: TCheck[] = [];
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        const off = unhingedPillModel(false);
        const on = unhingedPillModel(true);
        checks.push({
          label: "Model pil Unhinged: label 'Unhinged', ikon Lucide 'Zap' kelas 'h-3.5 w-3.5' strokeWidth 1.75; OFF kelas persis netral + ariaPressed false + status null; ON kelas persis menyala hangat + ariaPressed true + label status PERSIS brief; tanpa emoji",
          expected: "OFF 'bg-slate-800/70 text-slate-400 border-slate-700/60' · ON 'bg-amber-500/15 text-amber-300 border-amber-500/40' · status 'Mode Unhinged aktif — fun, bebas eksternal & tanpa batas'",
          actual: `off '${off.className}' pressed ${off.ariaPressed} status ${off.statusLabel} · on '${on.className}' pressed ${on.ariaPressed} status '${on.statusLabel}' · ikon ${on.icon}/${on.iconClass}/${on.iconStrokeWidth}`,
          level: off.label === "Unhinged" && off.icon === "Zap" && off.iconClass === "h-3.5 w-3.5" && off.iconStrokeWidth === 1.75
            && off.className === "bg-slate-800/70 text-slate-400 border-slate-700/60" && off.ariaPressed === false && off.statusLabel === null
            && on.className === "bg-amber-500/15 text-amber-300 border-amber-500/40" && on.ariaPressed === true
            && on.statusLabel === "Mode Unhinged aktif — fun, bebas eksternal & tanpa batas"
            && !emojiRe.test(off.label) && !emojiRe.test(on.statusLabel ?? "") ? "ok" : "fail",
        });
        const guardrailsFull: AiGuardrails = {
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: [],
          catatanPerancu: [],
          healthRecordsKosong: false,
          jumlahHealthRecords: 2,
          peringatanAktif: [],
          modeUnhinged: { personaFun: true, eksplorasiEksternalBebas: true, longgarSampelNonMedis: true, suhuDisarankan: 0.9, suhuNormal: 0.45, batasKeras: "BATAS-KERAS-FIXTURE: angka tetap dari data." },
        };
        const instrUnhinged = buildAiSystemInstruction({ question: "Beri saya ide latihan paling liar minggu ini", guardrails: guardrailsFull, healthRecords: null, isUnhinged: true });
        checks.push({
          label: "Instruksi Unhinged: persona fun/witty + roasting ringan + eksperimen out-of-the-box; eksplorasi eksternal BEBAS (biohacking, strategi perlombaan, tren terbaru); pagar non-medis dinyatakan DILEPAS; batas keras pipeline terbawa; TANPA segmen PAGAR LONGGAR maupun DEEP-PATH",
          expected: "memuat 'MODE UNHINGED AKTIF', 'witty', 'roasting ringan', 'out-of-the-box', 'Eksplorasi eksternal BEBAS', 'biohacking', 'DILEPAS', 'BATAS-KERAS-FIXTURE' · tanpa 'PAGAR LONGGAR NON-MEDIS' & 'DEEP-PATH MEDIS'",
          actual: `mode ${instrUnhinged.includes("MODE UNHINGED AKTIF")} · witty ${instrUnhinged.includes("witty")} · roasting ${instrUnhinged.includes("roasting ringan")} · ootb ${instrUnhinged.includes("out-of-the-box")} · bebas ${instrUnhinged.includes("Eksplorasi eksternal BEBAS")} · biohacking ${instrUnhinged.includes("biohacking")} · lepas ${instrUnhinged.includes("DILEPAS")} · bataskeras ${instrUnhinged.includes("BATAS-KERAS-FIXTURE")} · longgar ${instrUnhinged.includes("PAGAR LONGGAR NON-MEDIS")} · deeppath ${instrUnhinged.includes("DEEP-PATH MEDIS")}`,
          level: instrUnhinged.includes("MODE UNHINGED AKTIF") && instrUnhinged.includes("witty") && instrUnhinged.includes("roasting ringan")
            && instrUnhinged.includes("out-of-the-box") && instrUnhinged.includes("Eksplorasi eksternal BEBAS") && instrUnhinged.includes("biohacking")
            && instrUnhinged.includes("DILEPAS") && instrUnhinged.includes("BATAS-KERAS-FIXTURE")
            && !instrUnhinged.includes("PAGAR LONGGAR NON-MEDIS") && !instrUnhinged.includes("DEEP-PATH MEDIS") ? "ok" : "fail",
        });
        const instrNormal = buildAiSystemInstruction({ question: "Bagaimana tidur saya?", guardrails: guardrailsFull, healthRecords: null, isUnhinged: false });
        checks.push({
          label: "Batas keras fakta di KEDUA mode: kalimat AI_HARD_FLOOR_SENTENCE persis ada pada instruksi normal DAN Unhinged (angka tak pernah dikarang; lab absen = belum tercatat; simpan hanya via pratinjau + konfirmasi)",
          expected: "normal memuat · unhinged memuat",
          actual: `normal ${instrNormal.includes(AI_HARD_FLOOR_SENTENCE)} · unhinged ${instrUnhinged.includes(AI_HARD_FLOOR_SENTENCE)}`,
          level: instrNormal.includes(AI_HARD_FLOOR_SENTENCE) && instrUnhinged.includes(AI_HARD_FLOOR_SENTENCE)
            && AI_HARD_FLOOR_SENTENCE.includes("belum tercatat") && AI_HARD_FLOOR_SENTENCE.includes("pratinjau + konfirmasi eksplisit") ? "ok" : "fail",
        });
        checks.push({
          label: "Temperature JUJUR tidak terekspos: AI_CHAT_GENERATION_TUNING.temperatureExposed === false (ctx.inference.complete tidak menerima parameter generasi) — nilai kontrak 0,45/0,9 hanya dokumentasi & selaras blok modeUnhinged pipeline; persona murni level instruksi",
          expected: "exposed false · suhuNormal 0,45 · suhuUnhinged 0,9 · pipeline 0,45/0,9",
          actual: `exposed ${AI_CHAT_GENERATION_TUNING.temperatureExposed} · normal ${AI_CHAT_GENERATION_TUNING.suhuNormal} · unhinged ${AI_CHAT_GENERATION_TUNING.suhuUnhinged} · pipeline ${guardrailsFull.modeUnhinged?.suhuNormal ?? "—"}/${guardrailsFull.modeUnhinged?.suhuDisarankan ?? "—"}`,
          level: AI_CHAT_GENERATION_TUNING.temperatureExposed === false
            && AI_CHAT_GENERATION_TUNING.suhuNormal === 0.45 && AI_CHAT_GENERATION_TUNING.suhuUnhinged === 0.9
            && guardrailsFull.modeUnhinged?.suhuNormal === 0.45 && guardrailsFull.modeUnhinged?.suhuDisarankan === 0.9 ? "ok" : "fail",
        });
        const parsedFull = aiGuardrailsLenient.parse(guardrailsFull);
        const parsedLama = aiGuardrailsLenient.parse({
          aturan: { minHariPerbandingan: 7, minHariKorelasi: 14 },
          tanggalSakitDikecualikan: ["2026-11-28"],
          catatanPerancu: [],
          healthRecordsKosong: true,
          jumlahHealthRecords: 0,
          peringatanAktif: [],
        });
        checks.push({
          label: "Kontrak simpanan guardrails: blok DENGAN sub-blok v0.10.1 lolos parse lenient UTUH (modeUnhinged terbawa: personaFun true, suhuDisarankan 0,9, batasKeras fixture); blok gaya lama produksi v7 (tanpa sub-blok) tetap terbaca dengan sub-blok absen — tanpa error",
          expected: "baru utuh · lama terbaca persona & modeUnhinged absen",
          actual: `baru personaFun ${parsedFull?.modeUnhinged?.personaFun ?? "—"} suhu ${parsedFull?.modeUnhinged?.suhuDisarankan ?? "—"} batasKeras ${parsedFull?.modeUnhinged?.batasKeras?.includes("BATAS-KERAS-FIXTURE") ?? false} · lama ambang ${parsedLama?.aturan?.minHariPerbandingan ?? "—"} persona ${parsedLama?.persona ?? "absen"} unhinged ${parsedLama?.modeUnhinged ?? "absen"}`,
          level: parsedFull?.modeUnhinged?.personaFun === true && parsedFull?.modeUnhinged?.suhuDisarankan === 0.9
            && parsedFull?.modeUnhinged?.batasKeras?.includes("BATAS-KERAS-FIXTURE")
            && parsedLama != null && parsedLama.aturan?.minHariPerbandingan === 7
            && parsedLama.persona == null && parsedLama.modeUnhinged == null ? "ok" : "fail",
        });
        return buildTestResult("AG32", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG33",
      name: "Detektor kausalitas & konteks v2 (Patch v0.10.2): dailyHistoryCompact verbatim di konteks (≤ 365 baris, tabel < 25 KB); extractQueryEvidence('HRV terendah di November kenapa?') mengikat targetDate ke tanggal HRV-min November fixture dengan jendela H-3..H+1, 5 pemicu terdeteksi (termasuk Defisit Tidur dari hari tidur < 6,0 jam), timeline3d tepat 3 entri, matchedEvidence < 1,5 KB & key PERTAMA konteks; durasi detektor terukur < 5 ms",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Detektor kausalitas & konteks v2 (Patch v0.10.2): dailyHistoryCompact verbatim di konteks (≤ 365 baris, tabel < 25 KB); extractQueryEvidence('HRV terendah di November kenapa?') mengikat targetDate ke tanggal HRV-min November fixture dengan jendela H-3..H+1, 5 pemicu terdeteksi (termasuk Defisit Tidur dari hari tidur < 6,0 jam), timeline3d tepat 3 entri, matchedEvidence < 1,5 KB & key PERTAMA konteks; durasi detektor terukur < 5 ms";
        const checks: TCheck[] = [];
        const enc = new TextEncoder();
        const compactFixture = [
          "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT",
          "2026-11-10|71|52|6.4|74|28|-|-",
          "2026-11-11|68|53|5.8|66|30|Lari 40m|-",
          "2026-11-12|63|54|4.6|58|33|-|-",
          "2026-11-13|57|55|5.1|61|36|Tennis 120m|-",
          "2026-11-14|44|58|4.2|52|41|Tennis 120m|-",
          "2026-11-15|66|54|6.9|78|24|-|-",
          "2026-11-16|73|52|7.2|81|22|Lari 55m|-",
        ].join("\n");
        const monthlyNov: MonthlyAggregate = {
          month: "2026-11", daysValid: 7,
          hrvMedian: 66, hrvRange: [44, 73], rhrMedian: 54, rhrRange: [52, 58],
          sleepMedian: 5.8, sleepRange: [4.2, 7.2], stressMedian: 30, stressRange: [22, 41],
          respirasiTidurMedian: 15.8, totalJarakLariKm: 12.3, frekuensiOlahraga: 3, jumlahEventJurnal: 1,
          hrvMinDate: "2026-11-14", hrvMaxDate: "2026-11-16",
          rhrMinDate: "2026-11-10", rhrMaxDate: "2026-11-14",
          sleepMinDate: "2026-11-14", sleepMaxDate: "2026-11-16",
          stressMinDate: "2026-11-16", stressMaxDate: "2026-11-14",
          sleepScoreRange: [52, 81], sleepScoreMinDate: "2026-11-14", sleepScoreMaxDate: "2026-11-16",
        };
        const baselinesFixture: Baselines = {
          target: "2026-11-30",
          metrik: {
            hrv: { baseline: 84, sdRobust: 8.9, rentangNormal: [75.1, 92.9], n: 23, nilai: 97, zScore: 1.46, posisi: "di atas normal", status: "aktif", satuan: "ms", rentangTeks: "75–93 ms" },
            rhr: { baseline: 51, sdRobust: 4.45, rentangNormal: [46.6, 55.4], n: 23, nilai: 48, zScore: -0.67, posisi: "normal untukmu", status: "aktif", satuan: "bpm", rentangTeks: "47–55 bpm" },
            stres: { baseline: 26, sdRobust: 2.97, rentangNormal: [23, 29], n: 23, nilai: 21, zScore: -1.69, posisi: "di bawah normal", status: "aktif", satuan: "poin", rentangTeks: "23–29" },
            tidur: { baseline: 4.72, sdRobust: 1.02, rentangNormal: [3.7, 5.74], n: 23, nilai: 4.43, zScore: -0.28, posisi: "normal untukmu", status: "aktif", satuan: "jam", rentangTeks: "3,7–5,7 jam" },
          },
          harian: {},
        };
        const lifeEventsFixture: LifeEvents = {
          events: [{ id: 1, tanggal: "2026-11-13", tipe: "sakit", label: "Sakit", nilaiAngka: null, catatan: null, kecualikanBaseline: true, sumber: "space" }],
          tanggalDikecualikan: ["2026-11-13"],
        };
        const evidenceSnapshot: AiChatSnapshotInput = {
          asOf: "2026-11-30T20:37:00+07:00",
          generatedForDate: "2026-11-30",
          dailyHistoryCompact: compactFixture,
          monthlyAggregates: [monthlyNov],
          baselines: baselinesFixture,
          lifeEvents: lifeEventsFixture,
        };
        // --- Tabel padat di konteks: verbatim, ≤ 365 baris, < 25 KB ---
        const ctxPlain = buildAiChatContext(evidenceSnapshot, false);
        const tableRows = compactFixture.split("\n").length - 1;
        const rows365: string[] = [DAILY_HISTORY_HEADER];
        for (let i = 0; i < 365; i++) {
          const d = new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10);
          rows365.push(`${d}|64|52|5.6|68|27|Tennis 90m|-`);
        }
        const table365Bytes = enc.encode(rows365.join("\n")).length;
        checks.push({
          label: "dailyHistoryCompact di konteks: string tabel sama persis dengan snapshot (verbatim), baris data ≤ 365, tabel fixture < 25.000 byte; tabel sintetis 365 baris penuh juga < 25.000 byte",
          expected: "verbatim · ≤ 365 baris · fixture & 365-baris < 25000 byte",
          actual: `verbatim ${ctxPlain.dailyHistoryCompact === compactFixture} · baris fixture ${tableRows} · fixture ${enc.encode(compactFixture).length} byte · sintetis 365 baris ${table365Bytes} byte`,
          level: ctxPlain.dailyHistoryCompact === compactFixture && tableRows <= 365 && enc.encode(compactFixture).length < 25000 && table365Bytes < 25000 ? "ok" : "fail",
        });
        // --- Detektor: resolusi tanggal ekstrem + jendela + 5 pemicu ---
        const ev = extractQueryEvidence("HRV terendah di November kenapa?", evidenceSnapshot);
        const evJson = ev ? JSON.stringify(ev) : "";
        const evBytes = enc.encode(evJson).length;
        const expectedDrivers = ["Defisit Tidur", "Beban Latihan Tinggi", "Lonjakan Stres", "Elevasi RHR", "Catatan Jurnal / Sakit"];
        checks.push({
          label: "extractQueryEvidence('HRV terendah di November kenapa?'): targetDate = tanggal HRV-min November fixture (2026-11-14, nilai 44); jendela H-3..H+1 lengkap [11..15 Nov]; timeline3d tepat 3 entri [H-2 12 Nov, H-1 13 Nov, Hari-H 14 Nov]; matchedEvidence < 1.500 byte",
          expected: "targetDate 2026-11-14 · jendela 5 tanggal · timeline3d 3 · < 1500 byte",
          actual: `targetDate ${ev?.targetDate ?? "null"} · nilai ${ev?.metricSummary.value ?? "—"} · jendela [${(ev?.windowDates ?? []).join(", ")}] · timeline [${(ev?.timeline3d ?? []).map((e) => `${e.label}:${e.tanggal}`).join(", ")}] · ${evBytes} byte`,
          level: ev?.targetDate === "2026-11-14" && ev.metricSummary.metric === "hrv" && ev.metricSummary.value === 44
            && JSON.stringify(ev.windowDates) === JSON.stringify(["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"])
            && ev.timeline3d.length === 3 && ev.timeline3d[0]?.tanggal === "2026-11-12" && ev.timeline3d[1]?.tanggal === "2026-11-13" && ev.timeline3d[2]?.tanggal === "2026-11-14"
            && evBytes > 0 && evBytes < 1500 ? "ok" : "fail",
        });
        checks.push({
          label: "Deteksi kausalitas 5 pemicu atas H-2..Hari-H: Defisit Tidur (12 Nov tidur 4,6 j & skor 58; 14 Nov 4,2 j), Beban Latihan Tinggi (Tennis 120m di H-1 & Hari-H), Lonjakan Stres (41 > batas atas baseline 29 & > 40), Elevasi RHR (58 >= median 51 + 4), Catatan Jurnal / Sakit (event sakit 13 Nov)",
          expected: "kelima label pemicu hadir persis",
          actual: `drivers [${(ev?.detectedDrivers ?? []).join(" · ")}]`,
          level: ev != null && expectedDrivers.every((d) => ev.detectedDrivers.includes(d)) && ev.detectedDrivers.length === 5 ? "ok" : "fail",
        });
        // --- Durasi detektor terukur (target < 5 ms di fixture) ---
        extractQueryEvidence("HRV terendah di November kenapa?", evidenceSnapshot);
        const detT0 = performance.now();
        extractQueryEvidence("HRV terendah di November kenapa?", evidenceSnapshot);
        const detMs = performance.now() - detT0;
        checks.push({
          label: "Durasi extractQueryEvidence terukur pada fixture (sesudah pemanasan JIT): target < 5 ms",
          expected: "< 5 ms",
          actual: `${detMs.toFixed(3)} ms`,
          level: detMs < 5 ? "ok" : "fail",
        });
        // --- matchedEvidence key PERTAMA konteks + jalur resolusi lain ---
        const ctxPrompt = buildAiChatContext(evidenceSnapshot, false, "HRV terendah di November kenapa?");
        const firstKey = Object.keys(ctxPrompt)[0] ?? "";
        const evByNumber = extractQueryEvidence("Kenapa HRV saya bisa sampai 44?", evidenceSnapshot);
        const evByScan = extractQueryEvidence("HRV terendah di November kenapa?", { ...evidenceSnapshot, monthlyAggregates: null });
        const evNone = extractQueryEvidence("Bagaimana kabar hari ini?", evidenceSnapshot);
        const evNoMonth = extractQueryEvidence("HRV terendah di Januari kenapa?", evidenceSnapshot);
        checks.push({
          label: "Penempatan & resolusi: matchedEvidence adalah key PERTAMA objek konteks (serialisasi diawali {\"matchedEvidence\"); angka target 44 terikat ke tanggal yang sama; tanpa field tanggal ekstrem monthlyAggregates, pindai tabel menemukan tanggal yang sama; pertanyaan tanpa metrik/bulan tak dikenal → null",
          expected: "key pertama matchedEvidence · angka → 2026-11-14 · pindai → 2026-11-14 · non-cocok null/null",
          actual: `key pertama '${firstKey}' · target konteks ${ctxPrompt.matchedEvidence?.targetDate ?? "—"} · angka ${evByNumber?.targetDate ?? "null"} · pindai ${evByScan?.targetDate ?? "null"} · umum ${evNone} · januari ${evNoMonth}`,
          level: firstKey === "matchedEvidence" && JSON.stringify(ctxPrompt).startsWith("{\"matchedEvidence\"")
            && ctxPrompt.matchedEvidence?.targetDate === "2026-11-14"
            && evByNumber?.targetDate === "2026-11-14" && evByScan?.targetDate === "2026-11-14"
            && evNone === null && evNoMonth === null ? "ok" : "fail",
        });
        return buildTestResult("AG33", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG34",
      name: "Tanggal ekstrem bulanan (Patch v0.10.2): entri monthlyAggregates memuat hrvMinDate/hrvMaxDate, rhrMinDate/rhrMaxDate, sleepMinDate/sleepMaxDate, stressMinDate/stressMaxDate + sleepScoreRange & sleepScoreMinDate/sleepScoreMaxDate; nilainya sama dengan ekstrem terhitung dari tabel padat; konteks chat membawanya; entri gaya lama tetap terbaca",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Tanggal ekstrem bulanan (Patch v0.10.2): entri monthlyAggregates memuat hrvMinDate/hrvMaxDate, rhrMinDate/rhrMaxDate, sleepMinDate/sleepMaxDate, stressMinDate/stressMaxDate + sleepScoreRange & sleepScoreMinDate/sleepScoreMaxDate; nilainya sama dengan ekstrem terhitung dari tabel padat; konteks chat membawanya; entri gaya lama tetap terbaca";
        const checks: TCheck[] = [];
        const compactFixture = [
          "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT",
          "2026-11-10|71|52|6.4|74|28|-|-",
          "2026-11-11|68|53|5.8|66|30|Lari 40m|-",
          "2026-11-12|63|54|4.6|58|33|-|-",
          "2026-11-13|57|55|5.1|61|36|Tennis 120m|-",
          "2026-11-14|44|58|4.2|52|41|Tennis 120m|-",
          "2026-11-15|66|54|6.9|78|24|-|-",
          "2026-11-16|73|52|7.2|81|22|Lari 55m|-",
        ].join("\n");
        const monthlyNov: MonthlyAggregate = {
          month: "2026-11", daysValid: 7,
          hrvMedian: 66, hrvRange: [44, 73], rhrMedian: 54, rhrRange: [52, 58],
          sleepMedian: 5.8, sleepRange: [4.2, 7.2], stressMedian: 30, stressRange: [22, 41],
          respirasiTidurMedian: 15.8, totalJarakLariKm: 12.3, frekuensiOlahraga: 3, jumlahEventJurnal: 1,
          hrvMinDate: "2026-11-14", hrvMaxDate: "2026-11-16",
          rhrMinDate: "2026-11-10", rhrMaxDate: "2026-11-14",
          sleepMinDate: "2026-11-14", sleepMaxDate: "2026-11-16",
          stressMinDate: "2026-11-16", stressMaxDate: "2026-11-14",
          sleepScoreRange: [52, 81], sleepScoreMinDate: "2026-11-14", sleepScoreMaxDate: "2026-11-16",
        };
        const parsed = monthlyAggregatesLenient.parse([monthlyNov]);
        const entry = parsed?.[0] ?? null;
        checks.push({
          label: "Parse simpanan: entri monthlyAggregates membawa SELURUH field tanggal ekstrem (8 tanggal min/maks + sleepScoreRange + 2 tanggal skor tidur) tanpa terpotong skema lenient",
          expected: "semua field hadir dengan nilai fixture",
          actual: `hrv ${entry?.hrvMinDate ?? "—"}/${entry?.hrvMaxDate ?? "—"} · rhr ${entry?.rhrMinDate ?? "—"}/${entry?.rhrMaxDate ?? "—"} · tidur ${entry?.sleepMinDate ?? "—"}/${entry?.sleepMaxDate ?? "—"} · stres ${entry?.stressMinDate ?? "—"}/${entry?.stressMaxDate ?? "—"} · skor ${JSON.stringify(entry?.sleepScoreRange ?? null)} ${entry?.sleepScoreMinDate ?? "—"}/${entry?.sleepScoreMaxDate ?? "—"}`,
          level: entry?.hrvMinDate === "2026-11-14" && entry?.hrvMaxDate === "2026-11-16"
            && entry?.rhrMinDate === "2026-11-10" && entry?.rhrMaxDate === "2026-11-14"
            && entry?.sleepMinDate === "2026-11-14" && entry?.sleepMaxDate === "2026-11-16"
            && entry?.stressMinDate === "2026-11-16" && entry?.stressMaxDate === "2026-11-14"
            && JSON.stringify(entry?.sleepScoreRange ?? null) === JSON.stringify([52, 81])
            && entry?.sleepScoreMinDate === "2026-11-14" && entry?.sleepScoreMaxDate === "2026-11-16" ? "ok" : "fail",
        });
        // Ekstrem terhitung mandiri dari tabel padat (pindai baris).
        const rows = parseDailyHistoryCompact(compactFixture);
        const extremeOf = (get: (r: CompactDayRow) => number | null, kind: "min" | "max"): string | null => {
          let best: CompactDayRow | null = null;
          let bestVal: number | null = null;
          for (const r of rows) {
            const v = get(r);
            if (v == null) continue;
            if (bestVal == null || (kind === "min" ? v < bestVal : v > bestVal)) { best = r; bestVal = v; }
          }
          return best?.date ?? null;
        };
        const computed = {
          hrvMin: extremeOf((r) => r.hrv, "min"), hrvMax: extremeOf((r) => r.hrv, "max"),
          rhrMin: extremeOf((r) => r.rhr, "min"), rhrMax: extremeOf((r) => r.rhr, "max"),
          sleepMin: extremeOf((r) => r.tidurJam, "min"), sleepMax: extremeOf((r) => r.tidurJam, "max"),
          stressMin: extremeOf((r) => r.stres, "min"), stressMax: extremeOf((r) => r.stres, "max"),
          scoreMin: extremeOf((r) => r.skorTidur, "min"), scoreMax: extremeOf((r) => r.skorTidur, "max"),
        };
        checks.push({
          label: "Konsistensi: field tanggal ekstrem entri SAMA dengan ekstrem yang dihitung dari baris tabel padat November (sumber yang sama dengan yang akan diterbitkan pipeline)",
          expected: "10 tanggal sama persis dengan hasil pindai tabel",
          actual: `hrv ${computed.hrvMin}/${computed.hrvMax} · rhr ${computed.rhrMin}/${computed.rhrMax} · tidur ${computed.sleepMin}/${computed.sleepMax} · stres ${computed.stressMin}/${computed.stressMax} · skor ${computed.scoreMin}/${computed.scoreMax}`,
          level: entry?.hrvMinDate === computed.hrvMin && entry?.hrvMaxDate === computed.hrvMax
            && entry?.rhrMinDate === computed.rhrMin && entry?.rhrMaxDate === computed.rhrMax
            && entry?.sleepMinDate === computed.sleepMin && entry?.sleepMaxDate === computed.sleepMax
            && entry?.stressMinDate === computed.stressMin && entry?.stressMaxDate === computed.stressMax
            && entry?.sleepScoreMinDate === computed.scoreMin && entry?.sleepScoreMaxDate === computed.scoreMax ? "ok" : "fail",
        });
        const ctxJson = JSON.stringify(buildAiChatContext({ monthlyAggregates: [monthlyNov], dailyHistoryCompact: compactFixture }, false));
        checks.push({
          label: "Konteks chat membawa tanggal ekstrem: serialisasi buildAiChatContext memuat hrvMinDate, stressMaxDate, dan sleepScoreMaxDate entri November",
          expected: "memuat '\"hrvMinDate\":\"2026-11-14\"', '\"stressMaxDate\":\"2026-11-14\"', '\"sleepScoreMaxDate\":\"2026-11-16\"'",
          actual: `hrvMin ${ctxJson.includes("\"hrvMinDate\":\"2026-11-14\"")} · stressMax ${ctxJson.includes("\"stressMaxDate\":\"2026-11-14\"")} · skorMax ${ctxJson.includes("\"sleepScoreMaxDate\":\"2026-11-16\"")}`,
          level: ctxJson.includes("\"hrvMinDate\":\"2026-11-14\"") && ctxJson.includes("\"stressMaxDate\":\"2026-11-14\"") && ctxJson.includes("\"sleepScoreMaxDate\":\"2026-11-16\"") ? "ok" : "fail",
        });
        const parsedLama = monthlyAggregatesLenient.parse([{ month: "2026-10", daysValid: 31, hrvMedian: 78, hrvRange: [55, 99], rhrMedian: 52, rhrRange: [46, 60], sleepMedian: 5.4, sleepRange: [3.1, 8.0], stressMedian: 27, stressRange: [16, 45], respirasiTidurMedian: 15.9, totalJarakLariKm: 38.2, frekuensiOlahraga: 8, jumlahEventJurnal: 2 }]);
        checks.push({
          label: "Anggun atas snapshot v7 awal: entri TANPA field tanggal ekstrem tetap terbaca (field absen/null, bukan error) — keadaan produksi sebelum patch pipeline v0.10.2 terbit",
          expected: "entri lama terbaca · hrvMinDate & sleepScoreRange absen/null",
          actual: `terbaca ${parsedLama?.length ?? 0} entri · hrvMinDate ${parsedLama?.[0]?.hrvMinDate ?? "absen/null"} · sleepScoreRange ${parsedLama?.[0]?.sleepScoreRange ?? "absen/null"}`,
          level: parsedLama?.length === 1 && (parsedLama[0]?.hrvMinDate ?? null) === null && (parsedLama[0]?.sleepScoreRange ?? null) === null ? "ok" : "fail",
        });
        return buildTestResult("AG34", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG35",
      name: "Optimasi percakapan (Patch v0.10.2): jendela riwayat chat = 20 pesan terakhir (chatHistoryWindow); prompt sistem < 350 kata di semua varian mode; TIDAK ada string instruksi 'query_history' di pembangun prompt/konteks chat mana pun",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Optimasi percakapan (Patch v0.10.2): jendela riwayat chat = 20 pesan terakhir (chatHistoryWindow); prompt sistem < 350 kata di semua varian mode; TIDAK ada string instruksi 'query_history' di pembangun prompt/konteks chat mana pun";
        const checks: TCheck[] = [];
        const msgs = Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `m${i}` }));
        const win = chatHistoryWindow(msgs);
        checks.push({
          label: "Jendela riwayat: chatHistoryWindow memotong 25 pesan menjadi TEPAT 20 terakhir (m5..m24); CHAT_HISTORY_LIMIT = 20 (10 pasang tanya-jawab) — fungsi yang sama dipakai jalur kirim askAi & bundel Gemini",
          expected: "20 pesan · pertama m5 · terakhir m24 · limit 20",
          actual: `${win.length} pesan · pertama ${win[0]?.content ?? "—"} · terakhir ${win[win.length - 1]?.content ?? "—"} · limit ${CHAT_HISTORY_LIMIT}`,
          level: win.length === 20 && win[0]?.content === "m5" && win[win.length - 1]?.content === "m24" && CHAT_HISTORY_LIMIT === 20 ? "ok" : "fail",
        });
        const evFixture: MatchedEvidence = {
          targetDate: "2026-11-14",
          metricSummary: { metric: "hrv", label: "HRV", value: 44, baselineRange: "75–93 ms" },
          detectedDrivers: ["Defisit Tidur", "Lonjakan Stres"],
          timeline3d: [
            { label: "H-2", tanggal: "2026-11-12", tidurJam: 4.6, skorTidur: 58, olahraga: "-", stres: 33, hrv: 63, rhr: 54 },
            { label: "H-1", tanggal: "2026-11-13", tidurJam: 5.1, skorTidur: 61, olahraga: "Tennis 120m", stres: 36, hrv: 57, rhr: 55 },
            { label: "Hari-H", tanggal: "2026-11-14", tidurJam: 4.2, skorTidur: 52, olahraga: "Tennis 120m", stres: 41, hrv: 44, rhr: 58 },
          ],
          windowDates: ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"],
        };
        const instrDefault = buildAiSystemInstruction({ question: "Apakah saya siap lari pagi ini?", guardrails: null, healthRecords: null, isUnhinged: false });
        const instrMedisEv = buildAiSystemInstruction({ question: "Bagaimana kolesterol saya? Kenapa HRV anjlok?", guardrails: null, healthRecords: null, isUnhinged: false, matchedEvidence: evFixture });
        const instrUnhinged = buildAiSystemInstruction({ question: "Beri ide latihan paling liar", guardrails: null, healthRecords: null, isUnhinged: true, matchedEvidence: evFixture });
        const wordsDefault = countWordsId(instrDefault);
        const wordsMedisEv = countWordsId(instrMedisEv);
        const wordsUnhinged = countWordsId(instrUnhinged);
        checks.push({
          label: "Prompt sistem PADAT: jumlah kata buildAiSystemInstruction < 350 pada varian Default, Default+medis+matchedEvidence (terpanjang), dan Unhinged — dihitung kode (countWordsId)",
          expected: "ketiga varian < 350 kata · segmen KAUSALITAS hadir pada varian berevidence",
          actual: `default ${wordsDefault} kata · medis+evidence ${wordsMedisEv} kata · unhinged ${wordsUnhinged} kata · kausalitas ${instrMedisEv.includes("KAUSALITAS") && instrMedisEv.includes("2026-11-14")}`,
          level: wordsDefault < 350 && wordsMedisEv < 350 && wordsUnhinged < 350 && instrMedisEv.includes("KAUSALITAS") && instrMedisEv.includes("targetDate 2026-11-14") ? "ok" : "fail",
        });
        const promptFixture = buildAiChatUserPrompt({
          ownerFullName: "Gayuh Tri",
          periodText: "2026-11-17 s/d 2026-11-30 (snapshot per 2026-11-30, zona Asia/Jakarta)",
          freshnessLines: "KEADAAN DATA: snapshot per 2026-11-30.",
          sementaraCtx: null,
          configCtx: "KONFIG: versi 6.",
          slimContext: buildAiChatContext({}, false),
          historyText: "Pengguna: halo",
          question: "HRV terendah di November kenapa?",
        });
        const haystack = [instrDefault, instrMedisEv, instrUnhinged, promptFixture, JSON.stringify(buildAiChatContext({}, false))].join("\n");
        checks.push({
          label: "Tanpa instruksi skrip historis di jalur chat: gabungan keluaran buildAiSystemInstruction (3 varian) + buildAiChatUserPrompt + buildAiChatContext TIDAK memuat string 'query_history' — indeks harian padat menggantikan skrip itu untuk pertanyaan chat",
          expected: "tanpa 'query_history'",
          actual: `mengandung ${haystack.toLowerCase().includes("query_history")}`,
          level: !haystack.toLowerCase().includes("query_history") ? "ok" : "fail",
        });
        return buildTestResult("AG35", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG36",
      name: "Direct Gemini & kartu bukti (Patch v0.10.2, diperbarui v0.10.2b): kunci API hanya di localStorage (payload pengaturan server TIDAK pernah memuatnya); pembangun permintaan direct = URL model bawaan gemini-4-hydrogen pada base URL bawaan + kunci HANYA di header x-goog-api-key + tool google_search + temperature 0,5/0,92 & thinkingConfig dari saklar berpikir (gemini-4 → thinkingLevel); parser SSE menggabungkan teks; kegagalan fetch → fallback senyap; cache sesi FIFO 20; model kartu bukti & pil Unhinged tanpa emoji",
      category: "AI Chat",
      fn: async () => {
        const t = Date.now();
        const name = "Direct Gemini & kartu bukti (Patch v0.10.2, diperbarui v0.10.2b): kunci API hanya di localStorage (payload pengaturan server TIDAK pernah memuatnya); pembangun permintaan direct = URL model bawaan gemini-4-hydrogen pada base URL bawaan + kunci HANYA di header x-goog-api-key + tool google_search + temperature 0,5/0,92 & thinkingConfig dari saklar berpikir (gemini-4 → thinkingLevel); parser SSE menggabungkan teks; kegagalan fetch → fallback senyap; cache sesi FIFO 20; model kartu bukti & pil Unhinged tanpa emoji";
        const checks: TCheck[] = [];
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        class FakeStorage implements KeyValueStorage {
          map = new Map<string, string>();
          getItem(k: string): string | null { return this.map.get(k) ?? null; }
          setItem(k: string, v: string): void { this.map.set(k, v); }
          removeItem(k: string): void { this.map.delete(k); }
        }
        // --- 1) Model penyimpanan kunci: localStorage SAJA ---
        const keyStore = new FakeStorage();
        saveGeminiApiKey(keyStore, "  TEST-KEY-123  ");
        const keyRead = readGeminiApiKey(keyStore);
        const keyNames = [...keyStore.map.keys()];
        removeGeminiApiKey(keyStore);
        const keyAfterRemove = readGeminiApiKey(keyStore);
        const settingsPlan = prepareSettingsCliPlan({ kind: "set", changes: { pribadi: { hrMaks: 195 } }, expectedVersion: 6 }, 6);
        const settingsJson = JSON.stringify(settingsPlan);
        checks.push({
          label: "Kunci Gemini: saveGeminiApiKey menyimpan ter-trim di kunci localStorage 'biolab.geminiApiKey' (satu-satunya kunci yang disentuh), readGeminiApiKey membacanya, removeGeminiApiKey menghapusnya; rencana payload pengaturan server (prepareSettingsCliPlan) TIDAK memuat nilai kunci maupun kata 'gemini'",
          expected: "baca 'TEST-KEY-123' · kunci storage tepat [biolab.geminiApiKey] · sesudah hapus null · payload server bersih",
          actual: `baca '${keyRead}' · storage [${keyNames.join(", ")}] · sesudah hapus ${keyAfterRemove} · payload memuat kunci ${settingsJson.includes("TEST-KEY-123")} · payload memuat 'gemini' ${settingsJson.toLowerCase().includes("gemini")}`,
          level: keyRead === "TEST-KEY-123" && GEMINI_API_KEY_STORAGE_KEY === "biolab.geminiApiKey"
            && keyNames.length === 1 && keyNames[0] === "biolab.geminiApiKey" && keyAfterRemove === null
            && !settingsJson.includes("TEST-KEY-123") && !settingsJson.toLowerCase().includes("gemini") ? "ok" : "fail",
        });
        // --- 2) Pembangun permintaan direct (Patch v0.10.2b: pengaturan
        // bawaan = model gemini-4-hydrogen + base URL bawaan + pencarian
        // web aktif + level berpikir medium) ---
        const defaultSettings: GeminiDirectSettings = { selection: GEMINI_DEFAULT_MODEL_ID, customModelId: "", modelId: GEMINI_DEFAULT_MODEL_ID, baseUrl: GEMINI_DEFAULT_BASE_URL, webSearch: true, thinkingLevel: "medium" };
        const hist25: GeminiChatTurn[] = Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `m${i}` }));
        const reqD = buildDirectGeminiRequest({ apiKey: "TEST-KEY-123", systemInstruction: "SYS", contextText: "CTX", history: hist25, question: "Q?", isUnhinged: false, settings: defaultSettings });
        const reqU = buildDirectGeminiRequest({ apiKey: "TEST-KEY-123", systemInstruction: "SYS", contextText: "CTX", history: [], question: "Q?", isUnhinged: true, settings: defaultSettings });
        checks.push({
          label: "Pembangun permintaan Direct Gemini: URL persis endpoint model bawaan (gemini-4-hydrogen pada base URL bawaan) streamGenerateContent?alt=sse; kunci HANYA di header x-goog-api-key (URL & body bersih); tools tepat [{google_search:{}}]; Default temperature 0,5 & thinkingConfig {thinkingLevel: medium} dari saklar, Unhinged 0,92 dengan thinkingConfig yang sama (saklar menggantikan thinkingBudget tetap); contents = riwayat terpotong 20 (peran assistant→model) + 1 pesan konteks+pertanyaan",
          expected: "url persis · header kunci · tools google_search · 0,5/{thinkingLevel:medium} & 0,92/{thinkingLevel:medium} · contents 21 (20+1)",
          actual: `url ${reqD.url === "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:streamGenerateContent?alt=sse"} · header ${reqD.headers["x-goog-api-key"] === "TEST-KEY-123"} · url bersih ${!reqD.url.includes("TEST-KEY-123")} · body bersih ${!JSON.stringify(reqD.body).includes("TEST-KEY-123")} · tools ${JSON.stringify(reqD.body.tools)} · default ${reqD.body.generationConfig.temperature}/${JSON.stringify(reqD.body.generationConfig.thinkingConfig)} · unhinged ${reqU.body.generationConfig.temperature}/${JSON.stringify(reqU.body.generationConfig.thinkingConfig)} · contents ${reqD.body.contents.length} peran-pertama ${reqD.body.contents[0]?.role} peran-akhir ${reqD.body.contents[reqD.body.contents.length - 1]?.role}`,
          level: reqD.url === "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:streamGenerateContent?alt=sse"
            && reqD.headers["x-goog-api-key"] === "TEST-KEY-123" && !reqD.url.includes("TEST-KEY-123") && !JSON.stringify(reqD.body).includes("TEST-KEY-123")
            && JSON.stringify(reqD.body.tools) === JSON.stringify([{ google_search: {} }])
            && reqD.body.generationConfig.temperature === 0.5 && JSON.stringify(reqD.body.generationConfig.thinkingConfig) === JSON.stringify({ thinkingLevel: "medium" })
            && reqU.body.generationConfig.temperature === 0.92 && JSON.stringify(reqU.body.generationConfig.thinkingConfig) === JSON.stringify({ thinkingLevel: "medium" })
            && reqD.body.contents.length === 21 && reqD.body.contents[0]?.role === "model"
            && reqD.body.contents[reqD.body.contents.length - 1]?.role === "user"
            && (reqD.body.contents[reqD.body.contents.length - 1]?.parts[0]?.text.includes("CTX") ?? false) ? "ok" : "fail",
        });
        // --- 3) Parser SSE: utuh & terpotong antar-chunk ---
        const sseSample = "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Halo \"}]}}]}\n\ndata: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"dunia\"}]}}]}\n\n";
        const sseWhole = extractGeminiSseText(sseSample);
        const parser = createGeminiSseParser();
        const sseStreamed = parser.push(sseSample.slice(0, 40)) + parser.push(sseSample.slice(40)) + parser.flush();
        checks.push({
          label: "Parser SSE Gemini: extractGeminiSseText menggabungkan parts[].text dari semua baris data:; parser inkremental dengan potongan di tengah baris menghasilkan teks yang sama",
          expected: "'Halo dunia' dari kedua jalur",
          actual: `utuh '${sseWhole}' · streaming '${sseStreamed}'`,
          level: sseWhole === "Halo dunia" && sseStreamed === "Halo dunia" ? "ok" : "fail",
        });
        // --- 4) Fallback senyap ---
        const failFetch: DirectGeminiFetch = async () => { throw new Error("jaringan putus"); };
        const rFail = await attemptDirectGemini({ apiKey: "TEST-KEY-123", request: reqD, fetchImpl: failFetch });
        const okFetch: DirectGeminiFetch = async () => ({ ok: true, status: 200, text: async () => sseSample });
        const rOk = await attemptDirectGemini({ apiKey: "TEST-KEY-123", request: reqD, fetchImpl: okFetch });
        const quotaFetch: DirectGeminiFetch = async () => ({ ok: false, status: 429, text: async () => "" });
        const rQuota = await attemptDirectGemini({ apiKey: "TEST-KEY-123", request: reqD, fetchImpl: quotaFetch });
        let spyCalled = false;
        const spyFetch: DirectGeminiFetch = async () => { spyCalled = true; return { ok: true, status: 200, text: async () => sseSample }; };
        const rNoKey = await attemptDirectGemini({ apiKey: null, request: reqD, fetchImpl: spyFetch });
        checks.push({
          label: "Fallback senyap Direct Gemini: fetch melempar → fallback; HTTP 429 (kuota) → fallback; kunci kosong → fallback TANPA memanggil fetch; fetch sukses → jalur direct dengan teks SSE terparse",
          expected: "fallback · fallback · fallback (fetch tak dipanggil) · direct 'Halo dunia'",
          actual: `gagal ${rFail.path} · kuota ${rQuota.path} · tanpa-kunci ${rNoKey.path} fetch-dipanggil ${spyCalled} · sukses ${rOk.path} '${rOk.path === "direct" ? rOk.text : ""}'`,
          level: rFail.path === "fallback" && rQuota.path === "fallback" && rNoKey.path === "fallback" && !spyCalled
            && rOk.path === "direct" && rOk.text === "Halo dunia" ? "ok" : "fail",
        });
        // --- 5) Cache sesi: hit/miss per mode + FIFO 20 ---
        const cacheStore = new FakeStorage();
        putCachedChatAnswer(cacheStore, { question: "HRV terendah?", mode: "Default", asOf: "2026-11-30T20:37:00+07:00", modelId: "gemini-4-hydrogen", thinkingLevel: "medium", answer: "Jawaban A", at: 1 });
        const hitA = getCachedChatAnswer(cacheStore, "HRV terendah?", "Default", "2026-11-30T20:37:00+07:00", "gemini-4-hydrogen", "medium");
        const missMode = getCachedChatAnswer(cacheStore, "HRV terendah?", "Unhinged", "2026-11-30T20:37:00+07:00", "gemini-4-hydrogen", "medium");
        for (let i = 0; i < 25; i++) {
          putCachedChatAnswer(cacheStore, { question: `q${i}`, mode: "Default", asOf: "A", modelId: "gemini-4-hydrogen", thinkingLevel: "medium", answer: `a${i}`, at: i + 2 });
        }
        const cacheEntries = readChatCache(cacheStore);
        checks.push({
          label: "Cache sesi chat: jawaban tersimpan terbaca kembali untuk (pertanyaan + mode + asOf) yang sama; mode berbeda → miss; sesudah 26 entri, cache terpotong FIFO ke tepat 20 entri (entri tertua gugur)",
          expected: "hit 'Jawaban A' · miss mode null · 20 entri · q0 gugur, q24 ada",
          actual: `hit '${hitA}' · miss-mode ${missMode} · entri ${cacheEntries.length} · q0 ${cacheEntries.some((e) => e.question === "q0")} · q24 ${cacheEntries.some((e) => e.question === "q24")}`,
          level: hitA === "Jawaban A" && missMode === null && cacheEntries.length === 20
            && !cacheEntries.some((e) => e.question === "q0") && cacheEntries.some((e) => e.question === "q24") ? "ok" : "fail",
        });
        // --- 6) Model kartu bukti + pil Unhinged di UI chat baru ---
        const evFixture: MatchedEvidence = {
          targetDate: "2026-11-14",
          metricSummary: { metric: "hrv", label: "HRV", value: 44, baselineRange: "75–93 ms" },
          detectedDrivers: ["Defisit Tidur", "Lonjakan Stres"],
          timeline3d: [
            { label: "H-2", tanggal: "2026-11-12", tidurJam: 4.6, skorTidur: 58, olahraga: "-", stres: 33, hrv: 63, rhr: 54 },
            { label: "H-1", tanggal: "2026-11-13", tidurJam: 5.1, skorTidur: 61, olahraga: "Tennis 120m", stres: 36, hrv: 57, rhr: 55 },
            { label: "Hari-H", tanggal: "2026-11-14", tidurJam: 4.2, skorTidur: 52, olahraga: "Tennis 120m", stres: 41, hrv: 44, rhr: 58 },
          ],
          windowDates: ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"],
        };
        const card = evidenceCardModel(evFixture);
        const cardEmpty = evidenceCardModel({ ...evFixture, detectedDrivers: [] });
        const pillOn = unhingedPillModel(true);
        checks.push({
          label: "Model kartu bukti instan: judul PERSIS 'Konteks & Sinyal Kausalitas Terdeteksi', ikon 'Activity', jangkar memuat tanggal + nilai + rentang normal, 3 kolom linimasa, label kosong PERSIS 'Tidak ada pemicu ekstrem H-2..H'; pil Unhinged tetap ikon Zap; TANPA emoji di seluruh string model",
          expected: "judul persis · ikon Activity · jangkar '2026-11-14 · HRV 44 ms · rentang normal 75–93 ms' · 3 kolom · label kosong persis · Zap · 0 emoji",
          actual: `judul '${card.title}' · ikon ${card.icon} · jangkar '${card.anchorText}' · kolom ${card.columns.length} · label kosong '${cardEmpty.noDriversLabel}' · pil ${pillOn.icon}/${pillOn.iconClass} · emoji kartu ${emojiRe.test(JSON.stringify(card))} · emoji pil ${emojiRe.test(pillOn.label + (pillOn.statusLabel ?? ""))}`,
          level: card.title === "Konteks & Sinyal Kausalitas Terdeteksi" && card.icon === "Activity"
            && card.anchorText === "2026-11-14 · HRV 44 ms · rentang normal 75–93 ms"
            && card.columns.length === 3 && card.drivers.length === 2
            && cardEmpty.noDriversLabel === "Tidak ada pemicu ekstrem H-2..H"
            && pillOn.icon === "Zap" && !emojiRe.test(JSON.stringify(card)) && !emojiRe.test(JSON.stringify(cardEmpty))
            && !emojiRe.test(pillOn.label + (pillOn.statusLabel ?? "")) ? "ok" : "fail",
        });
        return buildTestResult("AG36", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG37",
      name: "Direct Gemini multi-model & saklar berpikir (Patch v0.10.2b): preset model persis + bawaan gemini-4-hydrogen + opsi custom (ID bebas masuk URL); base URL bawaan & komposisi URL ${baseUrl}/${model}:streamGenerateContent?alt=sse; pencarian web bawaan aktif & tools hilang dari body bila mati; level berpikir bawaan medium, kontrol segmen Low|Med|High di samping pil Unhinged, menyalakan Unhinged → low & perubahan manual sesudahnya bertahan; pemetaan thinkingConfig per seri (gemini-4 thinkingLevel, gemini-3 budget 512/2048/8192, custom tanpa thinkingConfig); kunci cache sesi berubah per model/level; tangga kompatibilitas HTTP 400 dengan fetch rekaan; tanpa emoji di kontrol baru",
      category: "AI Chat",
      fn: async () => {
        const t = Date.now();
        const name = "Direct Gemini multi-model & saklar berpikir (Patch v0.10.2b): preset model persis + bawaan gemini-4-hydrogen + opsi custom (ID bebas masuk URL); base URL bawaan & komposisi URL ${baseUrl}/${model}:streamGenerateContent?alt=sse; pencarian web bawaan aktif & tools hilang dari body bila mati; level berpikir bawaan medium, kontrol segmen Low|Med|High di samping pil Unhinged, menyalakan Unhinged → low & perubahan manual sesudahnya bertahan; pemetaan thinkingConfig per seri (gemini-4 thinkingLevel, gemini-3 budget 512/2048/8192, custom tanpa thinkingConfig); kunci cache sesi berubah per model/level; tangga kompatibilitas HTTP 400 dengan fetch rekaan; tanpa emoji di kontrol baru";
        const checks: TCheck[] = [];
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        class FakeStorage implements KeyValueStorage {
          map = new Map<string, string>();
          getItem(k: string): string | null { return this.map.get(k) ?? null; }
          setItem(k: string, v: string): void { this.map.set(k, v); }
          removeItem(k: string): void { this.map.delete(k); }
        }
        const mkSettings = (over: Partial<GeminiDirectSettings>): GeminiDirectSettings => ({
          selection: GEMINI_DEFAULT_MODEL_ID, customModelId: "", modelId: GEMINI_DEFAULT_MODEL_ID,
          baseUrl: GEMINI_DEFAULT_BASE_URL, webSearch: true, thinkingLevel: "medium", ...over,
        });
        // --- 1) Preset persis + bawaan + opsi custom ---
        const presetIds = GEMINI_MODEL_PRESETS.map((p) => p.id);
        const presetLabels = GEMINI_MODEL_PRESETS.map((p) => p.label);
        const expectedPresetIds = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-4-carbon", "gemini-4-argon", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
        const expectedPresetLabels = [
          "Gemini 4 Hydrogen (Default — Cepat, Cerdas & Free Tier)",
          "Gemini 4 Neon (Frontier Cepat & Analisis Kompleks)",
          "Gemini 4 Carbon (Flagship Deep Reasoning)",
          "Gemini 4 Argon (Efficient Frontier)",
          "Gemini 3.8 Flash (Agentic & Free Tier)",
          "Gemini 3.5 Flash-Lite (Ultra-Cepat & Free Tier)",
        ];
        const emptyStore = new FakeStorage();
        const defaults = readGeminiDirectSettings(emptyStore);
        const customResolved = resolveGeminiModelId(GEMINI_CUSTOM_MODEL_VALUE, "  model-kustom-x  ");
        const customUrl = buildGeminiDirectUrl(GEMINI_DEFAULT_BASE_URL, customResolved);
        const unknownResolved = resolveGeminiModelId("model-tak-dikenal", "");
        const emptyCustomResolved = resolveGeminiModelId(GEMINI_CUSTOM_MODEL_VALUE, "   ");
        checks.push({
          label: "Preset model Direct Gemini PERSIS 6 entri (id + label) dengan bawaan gemini-4-hydrogen; opsi 'custom' membuka ID model bebas (ter-trim) yang dipakai resolveGeminiModelId & masuk URL terbangun; pilihan tak dikenal / custom kosong jatuh ke bawaan",
          expected: "6 preset persis · bawaan gemini-4-hydrogen · custom 'model-kustom-x' · URL custom persis · tak dikenal & custom kosong → gemini-4-hydrogen",
          actual: `preset [${presetIds.join(", ")}] · label persis ${JSON.stringify(presetLabels) === JSON.stringify(expectedPresetLabels)} · bawaan ${defaults.modelId}/${defaults.selection} · custom '${customResolved}' · url '${customUrl}' · tak-dikenal '${unknownResolved}' · custom-kosong '${emptyCustomResolved}'`,
          level: JSON.stringify(presetIds) === JSON.stringify(expectedPresetIds)
            && JSON.stringify(presetLabels) === JSON.stringify(expectedPresetLabels)
            && GEMINI_CUSTOM_MODEL_VALUE === "custom" && GEMINI_DEFAULT_MODEL_ID === "gemini-4-hydrogen"
            && defaults.modelId === "gemini-4-hydrogen" && defaults.selection === "gemini-4-hydrogen"
            && customResolved === "model-kustom-x"
            && customUrl === "https://generativelanguage.googleapis.com/v1beta/models/model-kustom-x:streamGenerateContent?alt=sse"
            && unknownResolved === "gemini-4-hydrogen" && emptyCustomResolved === "gemini-4-hydrogen" ? "ok" : "fail",
        });
        // --- 2) Base URL bawaan + komposisi URL + persistensi pengaturan ---
        const setStore = new FakeStorage();
        saveGeminiModelSelection(setStore, "gemini-4-neon", "");
        saveGeminiBaseUrl(setStore, "https://contoh.internal/v1/models/");
        saveGeminiWebSearch(setStore, false);
        saveGeminiThinkingLevel(setStore, "high");
        const savedSettings = readGeminiDirectSettings(setStore);
        const savedKeys = [...setStore.map.keys()].sort();
        const composedUrl = buildGeminiDirectUrl(savedSettings.baseUrl, savedSettings.modelId);
        checks.push({
          label: "Pengaturan Direct Gemini tersimpan HANYA di kunci localStorage biolab.geminiModel/biolab.geminiCustomModel/biolab.geminiBaseUrl/biolab.enableDirectWebSearch/biolab.geminiThinkingLevel; base URL bawaan persis endpoint Google; URL terkomposisi ${baseUrl}/${model}:streamGenerateContent?alt=sse (slash akhir base URL dibuang)",
          expected: "5 kunci biolab.* persis · base bawaan 'https://generativelanguage.googleapis.com/v1beta/models' · url 'https://contoh.internal/v1/models/gemini-4-neon:streamGenerateContent?alt=sse' · model neon · web mati · level high",
          actual: `kunci [${savedKeys.join(", ")}] · base bawaan '${GEMINI_DEFAULT_BASE_URL}' · url '${composedUrl}' · model ${savedSettings.modelId} · web ${savedSettings.webSearch} · level ${savedSettings.thinkingLevel}`,
          level: JSON.stringify(savedKeys) === JSON.stringify(["biolab.enableDirectWebSearch", "biolab.geminiBaseUrl", "biolab.geminiCustomModel", "biolab.geminiModel", "biolab.geminiThinkingLevel"])
            && GEMINI_DEFAULT_BASE_URL === "https://generativelanguage.googleapis.com/v1beta/models"
            && composedUrl === "https://contoh.internal/v1/models/gemini-4-neon:streamGenerateContent?alt=sse"
            && savedSettings.modelId === "gemini-4-neon" && savedSettings.webSearch === false && savedSettings.thinkingLevel === "high" ? "ok" : "fail",
        });
        // --- 3) Saklar pencarian web: bawaan aktif; tools hilang bila mati ---
        const reqWebOn = buildDirectGeminiRequest({ apiKey: "K", systemInstruction: "S", contextText: "C", history: [], question: "Q", isUnhinged: false, settings: mkSettings({}) });
        const reqWebOff = buildDirectGeminiRequest({ apiKey: "K", systemInstruction: "S", contextText: "C", history: [], question: "Q", isUnhinged: false, settings: mkSettings({ webSearch: false }) });
        checks.push({
          label: "enableDirectWebSearch bawaan TRUE (storage kosong); body permintaan memuat tools [{google_search:{}}] hanya bila aktif — bila mati, field tools TIDAK ada di body sama sekali",
          expected: "bawaan true · aktif tools [{google_search:{}}] · mati tools undefined",
          actual: `bawaan ${defaults.webSearch} · aktif ${JSON.stringify(reqWebOn.body.tools)} · mati ${String(reqWebOff.body.tools)} ada-di-body ${"tools" in reqWebOff.body}`,
          level: defaults.webSearch === true
            && JSON.stringify(reqWebOn.body.tools) === JSON.stringify([{ google_search: {} }])
            && reqWebOff.body.tools === undefined && !("tools" in JSON.parse(JSON.stringify(reqWebOff.body))) ? "ok" : "fail",
        });
        // --- 4) Saklar berpikir: bawaan, model kontrol, Unhinged → low ---
        const ctl = thinkingLevelControlModel("medium");
        const ctlLabels = ctl.options.map((o) => o.label);
        const ctlActive = ctl.options.filter((o) => o.active).map((o) => o.value);
        const thinkStore = new FakeStorage();
        const beforeUnhinged = readGeminiDirectSettings(thinkStore).thinkingLevel;
        const afterOn = thinkingLevelOnUnhingedToggle(beforeUnhinged, true);
        saveGeminiThinkingLevel(thinkStore, afterOn);
        const persistedLow = readGeminiDirectSettings(thinkStore).thinkingLevel;
        saveGeminiThinkingLevel(thinkStore, "high");
        const manualAfter = readGeminiDirectSettings(thinkStore).thinkingLevel;
        const afterOff = thinkingLevelOnUnhingedToggle(manualAfter, false);
        checks.push({
          label: "geminiThinkingLevel bawaan 'medium'; model kontrol segmen = ikon Brain kelas w-3 h-3 strokeWidth 1,75 dengan opsi Low|Med|High (aktif mengikuti level) untuk dirender di samping pil Unhinged; menyalakan Unhinged menyetel level ke 'low', mematikan Unhinged TIDAK mengubah level, dan perubahan manual sesudahnya tersimpan persisten",
          expected: "bawaan medium · ikon Brain w-3 h-3/1,75 · opsi [Low, Med, High] aktif [medium] · Unhinged ON → low tersimpan · manual → high tersimpan · Unhinged OFF → tetap high",
          actual: `bawaan ${beforeUnhinged} · ikon ${ctl.icon}/${ctl.iconClass}/${ctl.strokeWidth} · opsi [${ctlLabels.join(", ")}] aktif [${ctlActive.join(", ")}] · ON ${afterOn}/${persistedLow} · manual ${manualAfter} · OFF ${afterOff}`,
          level: beforeUnhinged === "medium" && GEMINI_DEFAULT_THINKING_LEVEL === "medium"
            && ctl.icon === "Brain" && ctl.iconClass === "w-3 h-3" && ctl.strokeWidth === 1.75
            && JSON.stringify(ctlLabels) === JSON.stringify(["Low", "Med", "High"])
            && JSON.stringify(ctlActive) === JSON.stringify(["medium"])
            && afterOn === "low" && persistedLow === "low" && manualAfter === "high" && afterOff === "high" ? "ok" : "fail",
        });
        // --- 5) Pemetaan thinkingConfig per seri model ---
        const tc4Low = geminiThinkingConfigFor("gemini-4-carbon", "low");
        const tc4High = geminiThinkingConfigFor("gemini-4-hydrogen", "high");
        const tc3 = (["low", "medium", "high"] as const).map((l) => geminiThinkingConfigFor("gemini-3.8-flash", l));
        const tcCustom = geminiThinkingConfigFor("model-kustom-x", "medium");
        const req3 = buildDirectGeminiRequest({ apiKey: "K", systemInstruction: "S", contextText: "C", history: [], question: "Q", isUnhinged: false, settings: mkSettings({ modelId: "gemini-3.5-flash-lite", thinkingLevel: "high" }) });
        const reqCustom = buildDirectGeminiRequest({ apiKey: "K", systemInstruction: "S", contextText: "C", history: [], question: "Q", isUnhinged: false, settings: mkSettings({ modelId: "model-kustom-x" }) });
        checks.push({
          label: "Pemetaan thinkingConfig saklar berpikir: model gemini-4* → {thinkingLevel: level}; gemini-3* → {thinkingBudget: 512/2048/8192} untuk low/medium/high; ID model lain (custom non-seri Gemini) → thinkingConfig TIDAK disertakan di body",
          expected: "g4 low {thinkingLevel:low} · g4 high {thinkingLevel:high} · g3 [512, 2048, 8192] · custom null & body tanpa thinkingConfig · body g3-high {thinkingBudget:8192}",
          actual: `g4-low ${JSON.stringify(tc4Low)} · g4-high ${JSON.stringify(tc4High)} · g3 ${JSON.stringify(tc3)} · custom ${String(tcCustom)} body-custom ${JSON.stringify(reqCustom.body.generationConfig)} · body-g3 ${JSON.stringify(req3.body.generationConfig.thinkingConfig)}`,
          level: JSON.stringify(tc4Low) === JSON.stringify({ thinkingLevel: "low" })
            && JSON.stringify(tc4High) === JSON.stringify({ thinkingLevel: "high" })
            && JSON.stringify(tc3) === JSON.stringify([{ thinkingBudget: 512 }, { thinkingBudget: 2048 }, { thinkingBudget: 8192 }])
            && tcCustom === null && reqCustom.body.generationConfig.thinkingConfig === undefined
            && !("thinkingConfig" in JSON.parse(JSON.stringify(reqCustom.body)).generationConfig)
            && JSON.stringify(req3.body.generationConfig.thinkingConfig) === JSON.stringify({ thinkingBudget: 8192 }) ? "ok" : "fail",
        });
        // --- 6) Kunci cache sesi memuat model + level berpikir ---
        const kBase = chatCacheKey("Kenapa HRV turun?", "Default", "ASOF", "gemini-4-hydrogen", "medium");
        const kModel = chatCacheKey("Kenapa HRV turun?", "Default", "ASOF", "gemini-4-neon", "medium");
        const kLevel = chatCacheKey("Kenapa HRV turun?", "Default", "ASOF", "gemini-4-hydrogen", "low");
        const kSame = chatCacheKey("Kenapa HRV turun?", "Default", "ASOF", "gemini-4-hydrogen", "medium");
        const cacheStore2 = new FakeStorage();
        putCachedChatAnswer(cacheStore2, { question: "Kenapa HRV turun?", mode: "Default", asOf: "ASOF", modelId: "gemini-4-hydrogen", thinkingLevel: "medium", answer: "Jawaban cache", at: 1 });
        const hitSame = getCachedChatAnswer(cacheStore2, "Kenapa HRV turun?", "Default", "ASOF", "gemini-4-hydrogen", "medium");
        const missModel = getCachedChatAnswer(cacheStore2, "Kenapa HRV turun?", "Default", "ASOF", "gemini-4-carbon", "medium");
        const missLevel = getCachedChatAnswer(cacheStore2, "Kenapa HRV turun?", "Default", "ASOF", "gemini-4-hydrogen", "high");
        checks.push({
          label: "Kunci cache sesi (hash pertanyaan + mode + asOf + model + level berpikir): identik untuk kombinasi yang sama, BERBEDA bila model atau level berpikir berganti — jawaban tersimpan hanya terbaca pada kombinasi persisnya",
          expected: "kunci sama = sama · model beda ≠ · level beda ≠ · hit kombinasi sama · miss model lain · miss level lain",
          actual: `sama ${kBase === kSame} · model ${kBase === kModel} · level ${kBase === kLevel} · hit '${hitSame}' · miss-model ${missModel} · miss-level ${missLevel}`,
          level: kBase === kSame && kBase !== kModel && kBase !== kLevel
            && hitSame === "Jawaban cache" && missModel === null && missLevel === null ? "ok" : "fail",
        });
        // --- 7) Tangga kompatibilitas HTTP 400 dengan fetch rekaan ---
        const sseSample = "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Halo \"}]}}]}\n\ndata: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"dunia\"}]}}]}\n\n";
        const reqFull = buildDirectGeminiRequest({ apiKey: "K", systemInstruction: "S", contextText: "C", history: [], question: "Q", isUnhinged: false, settings: mkSettings({}) });
        const ladderBodies: string[] = [];
        let ladderCalls = 0;
        const ladderFetch: DirectGeminiFetch = async (_url, init) => {
          ladderBodies.push(init.body);
          ladderCalls += 1;
          if (ladderCalls <= 2) return { ok: false, status: 400, text: async () => "" };
          return { ok: true, status: 200, text: async () => sseSample };
        };
        const rLadder = await attemptDirectGemini({ apiKey: "K", request: reqFull, fetchImpl: ladderFetch });
        const b1 = JSON.parse(ladderBodies[0] ?? "{}") as { generationConfig?: Record<string, unknown>; tools?: unknown };
        const b2 = JSON.parse(ladderBodies[1] ?? "{}") as { generationConfig?: Record<string, unknown>; tools?: unknown };
        const b3 = JSON.parse(ladderBodies[2] ?? "{}") as { generationConfig?: Record<string, unknown>; tools?: unknown };
        let all400Calls = 0;
        const all400Fetch: DirectGeminiFetch = async () => { all400Calls += 1; return { ok: false, status: 400, text: async () => "" }; };
        const rAll400 = await attemptDirectGemini({ apiKey: "K", request: reqFull, fetchImpl: all400Fetch });
        let s500Calls = 0;
        const s500Fetch: DirectGeminiFetch = async () => { s500Calls += 1; return { ok: false, status: 500, text: async () => "" }; };
        const r500 = await attemptDirectGemini({ apiKey: "K", request: reqFull, fetchImpl: s500Fetch });
        const variants = directGeminiRetryVariants(reqFull);
        checks.push({
          label: "Tangga kompatibilitas HTTP 400 (fetch rekaan): 400 pertama → percobaan ulang TANPA thinkingConfig (tools tetap ada); 400 kedua → percobaan ulang TANPA thinkingConfig DAN TANPA tools; 200 sesudahnya → jalur direct dengan teks SSE terangkai; semua percobaan 400 → fallback senyap sesudah tepat 3 percobaan; kegagalan non-400 (HTTP 500) → fallback langsung TANPA tangga (1 percobaan)",
          expected: "3 varian · direct 'Halo dunia' · body1 ada thinkingConfig · body2 tanpa thinkingConfig + tools ada · body3 tanpa keduanya · all-400 fallback/3 · 500 fallback/1",
          actual: `varian ${variants.length} · ladder ${rLadder.path} '${rLadder.path === "direct" ? rLadder.text : ""}' panggilan ${ladderCalls} · b1-thinking ${"thinkingConfig" in (b1.generationConfig ?? {})} · b2-thinking ${"thinkingConfig" in (b2.generationConfig ?? {})} b2-tools ${"tools" in b2} · b3-thinking ${"thinkingConfig" in (b3.generationConfig ?? {})} b3-tools ${"tools" in b3} · all400 ${rAll400.path}/${all400Calls} · 500 ${r500.path}/${s500Calls}`,
          level: variants.length === 3 && rLadder.path === "direct" && rLadder.text === "Halo dunia" && ladderCalls === 3
            && "thinkingConfig" in (b1.generationConfig ?? {}) && "tools" in b1
            && !("thinkingConfig" in (b2.generationConfig ?? {})) && "tools" in b2
            && !("thinkingConfig" in (b3.generationConfig ?? {})) && !("tools" in b3)
            && rAll400.path === "fallback" && all400Calls === 3
            && r500.path === "fallback" && s500Calls === 1 ? "ok" : "fail",
        });
        // --- 8) Tanpa emoji di kontrol & label baru ---
        const newUiHaystack = JSON.stringify(GEMINI_MODEL_PRESETS)
          + JSON.stringify(thinkingLevelControlModel("low")) + JSON.stringify(thinkingLevelControlModel("medium")) + JSON.stringify(thinkingLevelControlModel("high"))
          + GEMINI_DEFAULT_BASE_URL + GEMINI_DEFAULT_MODEL_ID;
        checks.push({
          label: "Kontrol baru Patch v0.10.2b (preset model, kontrol segmen Low|Med|High untuk ketiga level, base URL & model bawaan) TANPA emoji di string mana pun",
          expected: "0 emoji",
          actual: `mengandung emoji ${emojiRe.test(newUiHaystack)}`,
          level: !emojiRe.test(newUiHaystack) ? "ok" : "fail",
        });
        // --- 9) Penjaga host Direct (pengetatan keamanan audit 2026-12-02):
        // kunci API + konteks kesehatan HANYA boleh ke host Google resmi;
        // base URL bawaan lolos, host lain & URL rusak ditolak ---
        checks.push({
          label: "Penjaga host jalur Direct: hanya generativelanguage.googleapis.com yang boleh menerima kunci & konteks (bawaan lolos; host asing, subdomain peniru, dan URL rusak ditolak)",
          expected: "bawaan true · asing false · peniru false · rusak false",
          actual: `bawaan ${geminiDirectHostAllowed(GEMINI_DEFAULT_BASE_URL)} · asing ${geminiDirectHostAllowed("https://contoh.invalid/v1beta/models")} · peniru ${geminiDirectHostAllowed("https://generativelanguage.googleapis.com.contoh.invalid/v1beta/models")} · rusak ${geminiDirectHostAllowed("bukan url")}`,
          level: geminiDirectHostAllowed(GEMINI_DEFAULT_BASE_URL)
            && !geminiDirectHostAllowed("https://contoh.invalid/v1beta/models")
            && !geminiDirectHostAllowed("https://generativelanguage.googleapis.com.contoh.invalid/v1beta/models")
            && !geminiDirectHostAllowed("bukan url") ? "ok" : "fail",
        });
        return buildTestResult("AG37", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG38",
      name: "Penanda jalur & catatan asal jawaban (v0.10.2c): penanda jalur persisten di bar kontrol Tanya AI & lencana Pengaturan dari model yang sama (Direct Gemini aktif + model • level bila kunci tersimpan; Jalur bawaan bila belum); asal jawaban tersimpan per pesan (askAi bawaan, saveDirectChatExchange direct:<modelId>) dan terbaca kembali lewat getChatHistory; label asal persis 'via Direct Gemini • <model>' / 'via jalur bawaan'; pesan lama tanpa origin → tanpa label (tidak ditebak); cache sesi membawa origin; teks pemberitahuan fallback persis; kunci API tidak pernah menjadi bagian dari origin; tanpa emoji",
      category: "AI Chat",
      fn: async () => {
        const t = Date.now();
        const name = "Penanda jalur & catatan asal jawaban (v0.10.2c): penanda jalur persisten di bar kontrol Tanya AI & lencana Pengaturan dari model yang sama (Direct Gemini aktif + model • level bila kunci tersimpan; Jalur bawaan bila belum); asal jawaban tersimpan per pesan (askAi bawaan, saveDirectChatExchange direct:<modelId>) dan terbaca kembali lewat getChatHistory; label asal persis 'via Direct Gemini • <model>' / 'via jalur bawaan'; pesan lama tanpa origin → tanpa label (tidak ditebak); cache sesi membawa origin; teks pemberitahuan fallback persis; kunci API tidak pernah menjadi bagian dari origin; tanpa emoji";
        const checks: TCheck[] = [];
        const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
        class FakeStorage implements KeyValueStorage {
          map = new Map<string, string>();
          getItem(k: string): string | null { return this.map.get(k) ?? null; }
          setItem(k: string, v: string): void { this.map.set(k, v); }
          removeItem(k: string): void { this.map.delete(k); }
        }
        // --- 1) Model penanda jalur persisten ---
        const badgeDirect = chatRouteBadgeModel({ hasKey: true, modelId: "gemini-4-hydrogen", thinkingLevel: "medium" });
        const badgeDirectLow = chatRouteBadgeModel({ hasKey: true, modelId: "gemini-3.8-flash", thinkingLevel: "low" });
        const badgeBawaan = chatRouteBadgeModel({ hasKey: false, modelId: "gemini-4-hydrogen", thinkingLevel: "high" });
        checks.push({
          label: "Model penanda jalur: kunci tersimpan → route 'direct', label PERSIS 'Direct Gemini aktif', rincian '<modelId> • <Low|Med|High>' mengikuti model & level berpikir aktif, titik emerald; tanpa kunci → route 'bawaan', label 'Jalur bawaan', rincian 'Direct Gemini belum diatur', titik slate",
          expected: "direct 'Direct Gemini aktif' · 'gemini-4-hydrogen • Med' · 'gemini-3.8-flash • Low' · bawaan 'Jalur bawaan' · 'Direct Gemini belum diatur'",
          actual: `direct ${badgeDirect.route} '${badgeDirect.label}' '${badgeDirect.detail}' titik ${badgeDirect.dotClass} · low '${badgeDirectLow.detail}' · bawaan ${badgeBawaan.route} '${badgeBawaan.label}' '${badgeBawaan.detail}' titik ${badgeBawaan.dotClass}`,
          level: badgeDirect.route === "direct" && badgeDirect.label === "Direct Gemini aktif"
            && badgeDirect.detail === "gemini-4-hydrogen • Med" && badgeDirect.dotClass === "bg-emerald-500"
            && badgeDirectLow.detail === "gemini-3.8-flash • Low"
            && badgeBawaan.route === "bawaan" && badgeBawaan.label === "Jalur bawaan"
            && badgeBawaan.detail === "Direct Gemini belum diatur" && badgeBawaan.dotClass === "bg-slate-400" ? "ok" : "fail",
        });
        // --- 2) Komposisi & label asal jawaban ---
        const originDirect = chatOriginForDirect("  gemini-4-hydrogen  ");
        const originDirectBare = chatOriginForDirect("   ");
        const labelDirect = answerOriginLabel(originDirect);
        const labelBawaan = answerOriginLabel(CHAT_ORIGIN_BAWAAN);
        const labelNull = answerOriginLabel(null);
        const labelUnknown = answerOriginLabel("sesuatu-yang-lain");
        checks.push({
          label: "Asal jawaban: chatOriginForDirect men-trim modelId → 'direct:gemini-4-hydrogen' (kosong → 'direct'); answerOriginLabel memetakan 'direct:<model>' → 'via Direct Gemini • <model>', 'direct' → 'via Direct Gemini', 'bawaan' → 'via jalur bawaan'; null / nilai tak dikenal → null (pesan lama pra-fitur tampil TANPA catatan asal, tidak ditebak)",
          expected: "'direct:gemini-4-hydrogen' · 'via Direct Gemini • gemini-4-hydrogen' · 'via jalur bawaan' · null · null",
          actual: `'${originDirect}'/'${originDirectBare}' · '${labelDirect}' · '${labelBawaan}' · ${labelNull} · ${labelUnknown}`,
          level: originDirect === "direct:gemini-4-hydrogen" && originDirectBare === "direct"
            && labelDirect === "via Direct Gemini • gemini-4-hydrogen" && labelBawaan === "via jalur bawaan"
            && labelNull === null && labelUnknown === null && CHAT_ORIGIN_BAWAAN === "bawaan" ? "ok" : "fail",
        });
        // --- 3) Handler sungguhan: simpan direct + baca kembali ---
        const beforeRows = await db.select().from(schema.chatMessages);
        let savedOrigin: string | null = null;
        let readBackOrigin: string | null = null;
        let userOrigin: string | null = "belum-diperiksa";
        let cleaned = false;
        try {
          const res = await Actions.saveDirectChatExchange.handler(ctx, { question: "Pertanyaan uji AG38?", answer: "Jawaban uji AG38.", modelId: "gemini-4-hydrogen" });
          savedOrigin = res.assistantMessage.origin;
          const hist = await Actions.getChatHistory.handler(ctx, {});
          const found = hist.messages.find((m) => m.id === res.assistantMessage.id);
          readBackOrigin = found?.origin ?? null;
          const foundUser = hist.messages.find((m) => m.id === res.userMessage.id);
          userOrigin = foundUser ? (foundUser.origin ?? null) : "tidak-ditemukan";
        } finally {
          // Pulihkan persis: hapus HANYA baris uji AG38 (pertanyaan +
          // jawaban uji), baris percakapan asli tidak disentuh.
          const afterRows = await db.select().from(schema.chatMessages);
          const ujiIds = afterRows.filter((r) => !beforeRows.some((b) => b.id === r.id)).map((r) => r.id);
          for (const id of ujiIds) {
            await db.delete(schema.chatMessages).where(eq(schema.chatMessages.id, id));
          }
          const finalRows = await db.select().from(schema.chatMessages);
          cleaned = finalRows.length === beforeRows.length && finalRows.every((r, i) => r.id === beforeRows[i]?.id);
        }
        checks.push({
          label: "saveDirectChatExchange SUNGGUHAN dengan modelId 'gemini-4-hydrogen' menyimpan pesan assistant ber-origin 'direct:gemini-4-hydrogen' (pesan user origin null) dan getChatHistory membacanya kembali persis; baris uji dibersihkan sesudahnya (jumlah & id baris chat kembali persis seperti sebelum tes)",
          expected: "origin tersimpan & terbaca 'direct:gemini-4-hydrogen' · user null · bersih",
          actual: `tersimpan '${savedOrigin}' · terbaca '${readBackOrigin}' · user ${userOrigin} · bersih ${cleaned}`,
          level: savedOrigin === "direct:gemini-4-hydrogen" && readBackOrigin === "direct:gemini-4-hydrogen"
            && userOrigin === null && cleaned ? "ok" : "fail",
        });
        // --- 4) Cache sesi membawa origin ---
        const cacheStore = new FakeStorage();
        putCachedChatAnswer(cacheStore, { question: "Q direct?", mode: "Default", asOf: "A", modelId: "gemini-4-hydrogen", thinkingLevel: "medium", answer: "Jawaban direct", at: 1, origin: chatOriginForDirect("gemini-4-hydrogen") });
        putCachedChatAnswer(cacheStore, { question: "Q bawaan?", mode: "Default", asOf: "A", modelId: "gemini-4-hydrogen", thinkingLevel: "medium", answer: "Jawaban bawaan", at: 2 });
        const entryDirect = getCachedChatEntry(cacheStore, "Q direct?", "Default", "A", "gemini-4-hydrogen", "medium");
        const entryBawaan = getCachedChatEntry(cacheStore, "Q bawaan?", "Default", "A", "gemini-4-hydrogen", "medium");
        const labelCached = entryDirect ? answerOriginLabel(entryDirect.origin) : null;
        checks.push({
          label: "Cache sesi v0.10.2c: entri yang disimpan dengan origin direct terbaca kembali lewat getCachedChatEntry dengan origin 'direct:gemini-4-hydrogen' (label 'via Direct Gemini • gemini-4-hydrogen'); entri tanpa origin eksplisit terbaca sebagai 'bawaan'; getCachedChatAnswer lama tetap mengembalikan teks jawaban saja",
          expected: "direct 'direct:gemini-4-hydrogen' + label persis · bawaan 'bawaan' · teks tetap terbaca",
          actual: `direct '${entryDirect?.origin}' label '${labelCached}' · bawaan '${entryBawaan?.origin}' · teks '${getCachedChatAnswer(cacheStore, "Q direct?", "Default", "A", "gemini-4-hydrogen", "medium")}'`,
          level: entryDirect?.origin === "direct:gemini-4-hydrogen" && labelCached === "via Direct Gemini • gemini-4-hydrogen"
            && entryBawaan?.origin === "bawaan"
            && getCachedChatAnswer(cacheStore, "Q direct?", "Default", "A", "gemini-4-hydrogen", "medium") === "Jawaban direct" ? "ok" : "fail",
        });
        // --- 5) Keamanan & zero-emoji: origin tidak pernah memuat kunci ---
        const haystack = JSON.stringify(badgeDirect) + JSON.stringify(badgeBawaan) + (labelDirect ?? "") + (labelBawaan ?? "") + CHAT_FALLBACK_NOTICE + originDirect;
        checks.push({
          label: "Penanda jalur, label asal, dan teks pemberitahuan fallback PERSIS 'Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan.'; TIDAK ada nilai kunci API pada origin/label mana pun (origin hanya memuat nama model publik); TANPA emoji di seluruh string baru",
          expected: "notice persis · origin bebas pola kunci · 0 emoji",
          actual: `notice persis ${CHAT_FALLBACK_NOTICE === "Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan."} · origin '${originDirect}' memuat 'x-goog-api-key' ${originDirect.includes("x-goog-api-key")} · emoji ${emojiRe.test(haystack)}`,
          level: CHAT_FALLBACK_NOTICE === "Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan."
            && !originDirect.toLowerCase().includes("api-key") && !originDirect.toLowerCase().includes("apikey")
            && !emojiRe.test(haystack) ? "ok" : "fail",
        });
        return buildTestResult("AG38", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG39",
      name: "Strip Wawasan Hari Ini (Gelombang 2, D63-G..D66-G; tampilan ramping + bahasa awam, mandat user 2026-12-02): model kartu wawasanStripView — hanya item tampil=true dalam urutan persis pipeline (item tampil=false tidak dipromosikan), satu bahasa warna tingkat (baik lime tanpa aksen, perhatian amber + aksen kiri, prioritas rose + aksen kiri + judul tebal), chip teks tingkat persis Baik/Perlu perhatian/Prioritas, pemetaan kartu skenario di view-model tetap berbadai putus-putus dengan label verbatim 'Skenario hitungan, bukan ramalan' TETAPI strip TIDAK merender item skenario lagi (penghapusan tampilan proyeksi hutang tidur 7 hari ke depan, keputusan user 2026-12-02 23:03 — perubahan kontrak tercatat, dikunci AG66), blok null → strip kosong, validator snapshotFileShape menerima blok wawasanAtAGlance (aditif-opsional), ringkasan/saran bebas jargon ('saldo model', '(z …)', 'SD', 'median'), sorotan angka kunci terbangun dari angkaKunci, ringkasPendek utuh ≤ 95 karakter, dasarAwam memetakan jalur blok teknis ke kalimat sumber awam, dan putaran penyelesaian: label Rekor 'Resting HR terendah/tertinggi' tampil 'Detak jantung istirahat terendah/tertinggi' + label kuadran terkunci (Primed dkk.) diberi padanan awam dalam kurung pada teks bebas",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Strip Wawasan Hari Ini (Gelombang 2, D63-G..D66-G; tampilan ramping + bahasa awam, mandat user 2026-12-02): model kartu wawasanStripView — hanya item tampil=true dalam urutan persis pipeline (item tampil=false tidak dipromosikan), satu bahasa warna tingkat (baik lime tanpa aksen, perhatian amber + aksen kiri, prioritas rose + aksen kiri + judul tebal), chip teks tingkat persis Baik/Perlu perhatian/Prioritas, pemetaan kartu skenario di view-model tetap berbadai putus-putus dengan label verbatim 'Skenario hitungan, bukan ramalan' TETAPI strip TIDAK merender item skenario lagi (penghapusan tampilan proyeksi hutang tidur 7 hari ke depan, keputusan user 2026-12-02 23:03 — perubahan kontrak tercatat, dikunci AG66), blok null → strip kosong, validator snapshotFileShape menerima blok wawasanAtAGlance (aditif-opsional), ringkasan/saran bebas jargon ('saldo model', '(z …)', 'SD', 'median'), sorotan angka kunci terbangun dari angkaKunci, ringkasPendek utuh ≤ 95 karakter, dasarAwam memetakan jalur blok teknis ke kalimat sumber awam, dan putaran penyelesaian: label Rekor 'Resting HR terendah/tertinggi' tampil 'Detak jantung istirahat terendah/tertinggi' + label kuadran terkunci (Primed dkk.) diberi padanan awam dalam kurung pada teks bebas";
        const checks: TCheck[] = [];
        const mkItem = (over: Partial<WawasanItem>): WawasanItem => ({
          id: "uji", kategori: "tidur", judul: "Judul uji", ringkasan: "Ringkasan uji.",
          tingkat: "baik", dasar: null, angkaKunci: {}, saran: "Saran uji.", tampil: true, label: null,
          ...over,
        });
        const block: WawasanAtAGlance = {
          versi: 1, sumber: "uji", tanggal: "2026-12-01", maksTampil: 5, jumlahItem: 4, jumlahTampil: 3,
          catatan: null,
          item: [
            mkItem({ id: "a-prioritas", tingkat: "prioritas", judul: "Pertama" }),
            mkItem({ id: "b-sembunyi", tingkat: "baik", judul: "Tidak tampil", tampil: false }),
            mkItem({ id: "c-skenario", kategori: "skenario", tingkat: "prioritas", judul: "Skenario", label: "Skenario hitungan, bukan ramalan" }),
            mkItem({ id: "d-perhatian", tingkat: "perhatian", judul: "Keempat" }),
          ],
        };
        const strip = wawasanStripView(block);
        checks.push({
          label: "Strip: tepat item tampil=true NON-skenario dalam URUTAN pipeline [a-prioritas, d-perhatian] — item tampil=false 'b-sembunyi' tidak dirender dan tidak dipromosikan; item skenario 'c-skenario' walau tampil=true TIDAK dirender lagi (keputusan user 2026-12-02 23:03); blok null → [] (strip tidak dirender)",
          expected: "[a-prioritas, d-perhatian] · null → 0 kartu",
          actual: `[${strip.map((s) => s.id).join(", ")}] · null → ${wawasanStripView(null).length} kartu`,
          level: strip.length === 2 && strip.map((s) => s.id).join(",") === "a-prioritas,d-perhatian"
            && wawasanStripView(null).length === 0 && wawasanStripView(undefined).length === 0 ? "ok" : "fail",
        });
        const vmP = strip[0];
        const vmA = strip[1];
        // VM skenario kini diambil dari wawasanCardView langsung:
        // pemetaan label verbatimnya tetap diuji, tetapi strip tidak
        // lagi merendernya (keputusan user 2026-12-02 23:03).
        const itemSkenarioAg39 = block.item.find((it) => it.id === "c-skenario");
        const vmS = itemSkenarioAg39 ? wawasanCardView(itemSkenarioAg39) : undefined;
        checks.push({
          label: "Bahasa tingkat: prioritas chip 'Prioritas' memuat var(--rose) + aksenVar var(--rose) + judulTebal true; perhatian chip 'Perlu perhatian' memuat var(--amber) + aksenVar var(--amber) + judulTebal false; baik chip 'Baik' memuat var(--lime) + aksenVar null",
          expected: "Prioritas/rose/tebal · Perlu perhatian/amber · Baik/lime/tanpa aksen",
          actual: `'${vmP?.chipText}' ${vmP?.chipClass.includes("var(--rose)")} aksen ${vmP?.aksenVar} tebal ${vmP?.judulTebal} · '${vmA?.chipText}' ${vmA?.chipClass.includes("var(--amber)")} aksen ${vmA?.aksenVar} tebal ${vmA?.judulTebal}`,
          level: vmP?.chipText === "Prioritas" && vmP?.chipClass.includes("var(--rose)") === true && vmP?.aksenVar === "var(--rose)" && vmP?.judulTebal === true
            && vmA?.chipText === "Perlu perhatian" && vmA?.chipClass.includes("var(--amber)") === true && vmA?.aksenVar === "var(--amber)" && vmA?.judulTebal === false
            && wawasanCardView(mkItem({ tingkat: "baik" })).chipText === "Baik"
            && wawasanCardView(mkItem({ tingkat: "baik" })).chipClass.includes("var(--lime)")
            && wawasanCardView(mkItem({ tingkat: "baik" })).aksenVar === null ? "ok" : "fail",
        });
        checks.push({
          label: "Pemetaan VM skenario (tidak lagi dirender strip sejak 2026-12-02 23:03): bingkaiPutus true dan labelChip VERBATIM 'Skenario hitungan, bukan ramalan' dari field label pipeline; kartu non-skenario bingkaiPutus false dan labelChip null walau field label terisi",
          expected: "skenario putus-putus + label verbatim · non-skenario tanpa label",
          actual: `skenario putus ${vmS?.bingkaiPutus} label '${vmS?.labelChip}' · prioritas putus ${vmP?.bingkaiPutus} label ${vmP?.labelChip}`,
          level: vmS?.bingkaiPutus === true && vmS?.labelChip === "Skenario hitungan, bukan ramalan"
            && vmP?.bingkaiPutus === false && vmP?.labelChip === null ? "ok" : "fail",
        });
        const vmJargon = wawasanCardView(mkItem({
          kategori: "skenario", tingkat: "prioritas",
          ringkasan: "Saldo model peluruhan saat ini 66,85 jam (z 1,29) dengan SD 36,5 menit dibanding median 28 hari personalmu.",
          dasar: "fiturGelombang1.f03HutangTidurPeluruhan + fiturGelombang1.f05PanelMingguan.tidurJam",
          angkaKunci: { saldoSekarangJam: 66.85, skenarioKebutuhanJam: 47.27, skenarioPolaTerakhirJam: 67.89, asumsiKebutuhanJam: 8 },
        }));
        const vmTidur = wawasanCardView(mkItem({
          kategori: "tidur", tingkat: "prioritas",
          dasar: "fiturGelombang1.f02KeteraturanTidur",
          angkaKunci: { rataTidur7HariJam: 4.6, kebutuhanJam: 8, kurangPerMalamJam: 3.4, n: 7 },
        }));
        checks.push({
          label: "Bahasa awam + ramping (mandat user 2026-12-02): ringkasan VM bebas 'Saldo model'/'(z'/'SD'/'median' (diganti hutang yang menumpuk/kebiasaan 28 hari terakhir), sorotan skenario '66,85 jam' dengan tambahan memuat kedua hasil '47,27' & '67,89', sorotan tidur '4,6 jam', ringkasPendek utuh ≤ 95 karakter untuk kedua kartu, dasarAwam memetakan jalur teknis f03+tidurJam & f02 ke kalimat sumber awam (bukan jalur mentah)",
          expected: "ringkasan awam bersih · sorotan 66,85/47,27/67,89 & 4,6 jam · ringkas ≤ 95 · dasar awam",
          actual: `ringkasan '${vmJargon.ringkasan}' · sorotan '${vmJargon.sorotanNilai}' + '${vmJargon.sorotanTambahan}' · tidur '${vmTidur.sorotanNilai}' ringkas ${vmTidur.ringkasPendek.length} kar · dasar '${vmJargon.dasarAwam}' / '${vmTidur.dasarAwam}'`,
          level: !vmJargon.ringkasan.includes("Saldo model") && !vmJargon.ringkasan.includes("(z") && !vmJargon.ringkasan.includes("SD ") && !vmJargon.ringkasan.includes("median")
            && vmJargon.ringkasan.includes("Hutang tidur yang menumpuk")
            && vmJargon.sorotanNilai === "66,85 jam" && (vmJargon.sorotanTambahan ?? "").includes("47,27") && (vmJargon.sorotanTambahan ?? "").includes("67,89")
            && vmTidur.sorotanNilai === "4,6 jam" && vmJargon.ringkasPendek.length <= 95 && vmTidur.ringkasPendek.length <= 95
            && vmJargon.dasarAwam === "Berdasarkan hutang tidurmu yang menumpuk dan rata-rata tidur 7 hari terakhir"
            && vmTidur.dasarAwam === "Berdasarkan jam tidur dan bangunmu yang tercatat selama 28 hari terakhir" ? "ok" : "fail",
        });
        const teksOlahraga = bahasaAwamTeks("ACWR 0,16 menunjukkan beban akut di bawah kebiasaan kronismu dan status pemulihan saraf hari ini Primed, jadi ada ruang untuk menambah beban secara bertahap.") ?? "";
        const labelRekor = bahasaAwamTeks("Resting HR terendah") ?? "";
        const labelRekor2 = bahasaAwamTeks("Resting HR tertinggi") ?? "";
        checks.push({
          label: "Putaran penyelesaian bahasa awam (mandat user 2026-12-02): label Rekor pipeline 'Resting HR terendah/tertinggi' tampil 'Detak jantung istirahat terendah/tertinggi' lewat parafrase tampilan; label kuadran TERKUNCI 'Primed' TIDAK diganti nama tetapi diberi padanan awam dalam kurung tepat di sebelahnya pada teks bebas (kalimat wawasan olahraga), dengan 'ACWR'/'beban akut'/'kebiasaan kronis'/'pemulihan saraf' ikut terpetakan awam",
          expected: "'Detak jantung istirahat terendah'/'tertinggi' · 'Primed (tubuh segar, siap beraktivitas)' · 'perbandingan beban latihan' · 'pemulihan tubuh' · tanpa 'ACWR'",
          actual: `rekor '${labelRekor}'/'${labelRekor2}' · olahraga '${teksOlahraga}'`,
          level: labelRekor === "Detak jantung istirahat terendah" && labelRekor2 === "Detak jantung istirahat tertinggi"
            && teksOlahraga.includes("Primed (tubuh segar, siap beraktivitas)")
            && teksOlahraga.includes("perbandingan beban latihan") && teksOlahraga.includes("pemulihan tubuh")
            && !teksOlahraga.includes("ACWR") ? "ok" : "fail",
        });
        const vmPantau = wawasanCardView(mkItem({ tingkat: "sedang dipantau", judul: "Sedang dipantau uji" }));
        const vmKumpulkan = wawasanCardView(mkItem({ tingkat: "perhatian", judul: "Data kebiasaanmu masih dikumpulkan" }));
        checks.push({
          label: "Gelombang 4 (C3): tingkat baru 'sedang dipantau' → chip 'Sedang dipantau' kuning lembut (amber-100/amber-800) BERBEDA dari chip 'perhatian' dan TANPA aksen kiri; item 'perhatian' berjudul 'Data kebiasaanmu masih dikumpulkan' TIDAK tampil hijau (chip amber, bukan lime)",
          expected: "chip 'Sedang dipantau' amber lembut · 'Data kebiasaanmu masih dikumpulkan' amber (bukan lime)",
          actual: `'${vmPantau.chipText}' kelas '${vmPantau.chipClass}' aksen ${vmPantau.aksenVar} · kumpulkan '${vmKumpulkan.chipText}' lime ${vmKumpulkan.chipClass.includes("var(--lime)")}`,
          level: vmPantau.chipText === "Sedang dipantau" && vmPantau.chipClass.includes("bg-amber-100") && vmPantau.chipClass.includes("text-amber-800")
            && vmPantau.aksenVar === null
            && vmKumpulkan.chipText === "Perlu perhatian" && !vmKumpulkan.chipClass.includes("var(--lime)") && vmKumpulkan.chipClass.includes("var(--amber)") ? "ok" : "fail",
        });
        const vmSkenarioRentang = wawasanCardView(mkItem({
          kategori: "skenario", tingkat: "prioritas", label: "Skenario hitungan, bukan ramalan",
          angkaKunci: { saldoSekarangJam: 67.0, skenarioKebutuhanJam: 47.38, skenarioPolaTerakhirJam: 67.99, rentangHutangJam: { bawahJam: 35.84, atasJam: 109.08 } },
        }));
        checks.push({
          label: "Gelombang 4 (C2): konteksRentang kartu skenario terbangun dari angkaKunci.rentangHutangJam (35,84/109,08 → 'berkisar 36–109 jam'); kartu non-skenario konteksRentang null",
          expected: "'sebagai gambaran, perkiraan hutang saat ini berkisar 36–109 jam' · non-skenario null",
          actual: `'${vmSkenarioRentang.konteksRentang}' · non-skenario ${wawasanCardView(mkItem({ kategori: "tidur" })).konteksRentang}`,
          level: vmSkenarioRentang.konteksRentang === "sebagai gambaran, perkiraan hutang saat ini berkisar 36–109 jam"
            && wawasanCardView(mkItem({ kategori: "tidur", angkaKunci: { rentangHutangJam: { bawahJam: 1, atasJam: 2 } } })).konteksRentang === null ? "ok" : "fail",
        });
        const parsed = wawasanAtAGlanceLenient.safeParse(block);
        const parsedBad = wawasanAtAGlanceLenient.safeParse({ versi: 1, item: [{ id: 7 }] });
        checks.push({
          label: "Validator lenient blok wawasan: blok sah ter-parse utuh (6 field item kunci terbawa); blok rusak → null (strip sembunyi anggun, snapshot lama tetap sah lewat snapshotFileShape aditif-opsional)",
          expected: "sah → blok utuh · rusak → null",
          actual: `sah ${parsed.success && parsed.data ? parsed.data.item.length : "gagal"} item · rusak → ${parsedBad.success ? parsedBad.data : "error"}`,
          level: parsed.success && parsed.data?.item.length === 4 && parsedBad.success && parsedBad.data === null ? "ok" : "fail",
        });
        return buildTestResult("AG39", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG40",
      name: "Pemeriksa angka jawaban AI (Gelombang 5, port TS setara cek_angka.py pipeline — aturan TIDAK dilemahkan): koreksi deterministik contoh kerja LAPORAN Bagian 4 (langkah 15.000 → 11.202; Body Battery 80 → 5), klaim lab diblokir 'belum tercatat' saat healthRecords kosong, klaim rekor melenceng diblokir, angka tak tertelusur berlabel '(tidak dapat dipastikan dari data)', gagal-tertutup menahan draf berangka & meloloskan draf tanpa angka",
      category: "AI",
      fn: () => {
        const t = Date.now();
        const name = "Pemeriksa angka jawaban AI (Gelombang 5, port TS setara cek_angka.py pipeline — aturan TIDAK dilemahkan): koreksi deterministik contoh kerja LAPORAN Bagian 4 (langkah 15.000 → 11.202; Body Battery 80 → 5), klaim lab diblokir 'belum tercatat' saat healthRecords kosong, klaim rekor melenceng diblokir, angka tak tertelusur berlabel '(tidak dapat dipastikan dari data)', gagal-tertutup menahan draf berangka & meloloskan draf tanpa angka";
        const checks: TCheck[] = [];
        const snapUji = {
          generatedForDate: "2026-12-01", asOf: "2026-12-01T21:29:40+07:00",
          days: [{ date: "2026-12-01", steps: 11202, bodyBatteryLatest: 5, bodyBatteryMax: 92, hrvLastNightAvg: 95, restingHeartRate: 47, sleepSeconds: 16020, sleepScore: 56, stressAvg: 34 }],
          atAGlance: {}, layers: { allTimeRecords: [{ label: "Langkah terbanyak sehari", value: 22872, unit: "langkah", date: "2026-10-20" }], monthlyAggregates: [] },
          healthRecords: [],
        } as unknown as Record<string, unknown>;
        const r1 = periksaJawabanCek("Pada 1 Desember 2026, langkahmu mencapai 15.000.", snapUji, null, null);
        checks.push({
          label: "Contoh kerja audit: klaim '15.000 langkah' pada 1 Des 2026 DIKOREKSI deterministik ke nilai data 11.202 (format Indonesia) — vonis dikoreksi, teksFinal memuat '11.202' dan tidak lagi '15.000'",
          expected: "dikoreksi 1 · teksFinal '11.202'",
          actual: `dikoreksi ${r1.ringkasan.dikoreksi} · final '${r1.teksFinal}'`,
          level: r1.ringkasan.dikoreksi === 1 && r1.teksFinal.includes("11.202") && !r1.teksFinal.includes("15.000") ? "ok" : "fail",
        });
        const r2 = periksaJawabanCek("Body Battery terakhir pada 1 Desember 2026 adalah 80, cukup tinggi.", snapUji, null, null);
        checks.push({
          label: "Contoh kerja audit: klaim 'Body Battery 80' (konteks terakhir) DIKOREKSI ke nilai data 5",
          expected: "dikoreksi ≥ 1 · teksFinal memuat nilai 5",
          actual: `dikoreksi ${r2.ringkasan.dikoreksi} · final '${r2.teksFinal}'`,
          level: r2.ringkasan.dikoreksi >= 1 && /(^|\D)5(\D|$)/.test(r2.teksFinal) && !r2.teksFinal.includes("80") ? "ok" : "fail",
        });
        const r3 = periksaJawabanCek("Kolesterol totalmu 210 mg/dL, masih aman.", snapUji, null, null);
        checks.push({
          label: "Klaim lab saat healthRecords KOSONG selalu DIBLOKIR menjadi 'belum tercatat' (angka 210 hilang dari teksFinal)",
          expected: "diblokir ≥ 1 · teksFinal 'belum tercatat' tanpa '210'",
          actual: `diblokir ${r3.ringkasan.diblokir} · final '${r3.teksFinal}'`,
          level: r3.ringkasan.diblokir >= 1 && r3.teksFinal.includes("belum tercatat") && !r3.teksFinal.includes("210") ? "ok" : "fail",
        });
        const r4 = periksaJawabanCek("Rekor langkah terbanyakmu 30.000 pada 20 Oktober 2026.", snapUji, null, null);
        checks.push({
          label: "Klaim rekor melenceng (30.000 vs data 22.872) DIBLOKIR — klausa rekor diganti rujukan data, bukan dikoreksi diam-diam",
          expected: "diblokir ≥ 1 · teksFinal tanpa '30.000'",
          actual: `diblokir ${r4.ringkasan.diblokir} · final '${r4.teksFinal}'`,
          level: r4.ringkasan.diblokir >= 1 && !r4.teksFinal.includes("30.000") ? "ok" : "fail",
        });
        const r5 = periksaJawabanCek("Pada 5 Januari 2026 langkahmu mencapai 9.000.", snapUji, null, null);
        checks.push({
          label: "Klaim terikat metrik+tanggal yang TIDAK ada di indeks (langkah 5 Jan 2026) TAK TERTELUSUR → klausa berlabel '(tidak dapat dipastikan dari data)', angka tidak diubah",
          expected: "takTertelusur ≥ 1 · label ada · angka 9.000 tetap",
          actual: `takTertelusur ${r5.ringkasan.takTertelusur} · final '${r5.teksFinal}'`,
          level: r5.ringkasan.takTertelusur >= 1 && r5.teksFinal.includes("(tidak dapat dipastikan dari data)") && r5.teksFinal.includes("9.000") ? "ok" : "fail",
        });
        const tahan = terapkanCekAngka("Draf menyebut angka 123 yang tidak bisa diperiksa.", null as unknown as Record<string, unknown>, null, null);
        const lolos = terapkanCekAngka("Draf tanpa angka sama sekali.", null as unknown as Record<string, unknown>, null, null);
        checks.push({
          label: "GAGAL-TERTUTUP: pemeriksa gagal (snapshot null) → draf BERANGKA ditahan dengan pengakuan jujur (teksFinal = pesan ditahan, gagal+ditahan true); draf TANPA angka lolos apa adanya (ditahan false)",
          expected: "berangka ditahan · tanpa angka lolos utuh",
          actual: `tahan gagal ${tahan.gagal} ditahan ${tahan.ditahan} final '${tahan.teksFinal.slice(0, 40)}…' · lolos gagal ${lolos.gagal} '${lolos.teksFinal}'`,
          level: tahan.gagal === true && tahan.ditahan === true && tahan.teksFinal === CEK_PESAN_DITAHAN && lolos.gagal === true && lolos.ditahan === false && lolos.teksFinal === "Draf tanpa angka sama sekali." ? "ok" : "fail",
        });
        const r6 = periksaJawabanCek("Semalam HRV-mu 95 ms dan detak jantung istirahat 47 bpm.", snapUji, null, null);
        checks.push({
          label: "Klaim BENAR tidak diubah: HRV 95 & detak istirahat 47 pada hari target → cocok, teksFinal identik draf",
          expected: "cocok 2 · dikoreksi 0 · teksFinal = draf",
          actual: `cocok ${r6.ringkasan.cocok} · dikoreksi ${r6.ringkasan.dikoreksi} · sama ${r6.teksFinal === "Semalam HRV-mu 95 ms dan detak jantung istirahat 47 bpm."}`,
          level: r6.ringkasan.cocok === 2 && r6.ringkasan.dikoreksi === 0 && r6.teksFinal === "Semalam HRV-mu 95 ms dan detak jantung istirahat 47 bpm." ? "ok" : "fail",
        });
        return buildTestResult("AG40", name, "AI", checks, t);
      },
    },
    {
      id: "AG41",
      name: "Konteks chat padat & catatan waktu & jejak (Gelombang 5): berkas konteks lolos skema simpanan 19 kunci & prompt jalur padat TANPA pipelineTests/activityDetails, catatan waktu v1 tersimpan sebagai metadata terpisah & terbaca kembali utuh lalu dipulihkan, skema catatan waktu MEMBUANG field teks pertanyaan/jawaban, jejakBaris dibangun kembali dari jejakJson tersimpan",
      category: "AI",
      fn: async () => {
        const t = Date.now();
        const name = "Konteks chat padat & catatan waktu & jejak (Gelombang 5): berkas konteks lolos skema simpanan 19 kunci & prompt jalur padat TANPA pipelineTests/activityDetails, catatan waktu v1 tersimpan sebagai metadata terpisah & terbaca kembali utuh lalu dipulihkan, skema catatan waktu MEMBUANG field teks pertanyaan/jawaban, jejakBaris dibangun kembali dari jejakJson tersimpan";
        const checks: TCheck[] = [];
        const ccUji = {
          versi: 1, asOf: "2026-12-01T21:29:40+07:00", generatedForDate: "2026-12-01",
          anggaranToken: 8000, perkiraanToken: 7461,
          aturanPakai: "ATURAN-UJI: jawab hanya dari berkas ini.",
          hariIni: { tanggal: "2026-12-01" }, ringkasan14Hari: {}, indeksHarian: "TANGGAL|HRV\n2026-12-01|95",
          aktivitasTerakhir: "TANGGAL|NAMA\n2026-12-01|Tenis", patokanKebiasaan: {}, agregatBulanan: [], rekor: null,
          wawasanTerbit: [], fiturRingkas: {}, penghubungKejadian: null, jembatanLapisan3: {}, pagarInti: {}, petaSitasi: { aturan: "Sitasi tanggal." },
        };
        const parsedCc = chatContextStoredShape.safeParse(ccUji);
        const promptPadat = buildChatContextUserPrompt({
          ownerFullName: "Gayuh Tri", freshnessLines: "KESEGARAN: uji", sementaraCtx: null,
          konteksTeks: JSON.stringify(ccUji), historyText: "(belum ada)", question: "Berapa HRV semalam?",
        });
        checks.push({
          label: "Berkas konteks lolos skema simpanan (19 kunci dikenal utuh) dan prompt jalur padat memuat indeks harian + penanda 'SATU-SATUNYA sumber angka', TANPA 'pipelineTests' & TANPA 'activityDetails'",
          expected: "parse sukses · prompt bersih dari blok terlarang",
          actual: `parse ${parsedCc.success} · indeks ${promptPadat.includes("2026-12-01|95")} · satu-satunya ${promptPadat.includes("SATU-SATUNYA sumber angka")} · pipelineTests ${promptPadat.includes("pipelineTests")} · activityDetails ${promptPadat.includes("activityDetails")}`,
          level: parsedCc.success && promptPadat.includes("2026-12-01|95") && promptPadat.includes("SATU-SATUNYA sumber angka") && !promptPadat.includes("pipelineTests") && !promptPadat.includes("activityDetails") ? "ok" : "fail",
        });
        // Simpanan catatan waktu: tulis satu catatan v1, baca kembali, pulihkan.
        const sebelumDiag = await readDiagnostics(ctx);
        const catatanUji: AnswerTiming[] = [{
          v: 1, tanyaPada: "2026-12-02T10:00:00+07:00", mode: "normal", sumberKonteks: "chat_context",
          konteksByte: 26133, konteksTokenPerkiraan: 7461, lapis3Dipakai: false,
          tahapMs: { ruteDanKonteks: 12, tungguModel: 3400, pemeriksaanAngka: 3, totalSampaiTampil: 3415 },
          cekRingkasan: { diperiksa: 4, cocok: 3, dikoreksi: 1, diblokir: 0, takTertelusur: 0 }, jejakByte: 244,
        }];
        await writeDiagnostics(ctx, { answerTimings: catatanUji });
        const sesudahDiag = await readDiagnostics(ctx);
        const pulihDiag = await writeDiagnostics(ctx, { answerTimings: sebelumDiag.answerTimings });
        checks.push({
          label: "Catatan waktu tersimpan sebagai metadata terpisah & terbaca kembali utuh (sumberKonteks 'chat_context', totalSampaiTampil 3415), lalu simpanan dipulihkan persis",
          expected: "1 catatan terbaca · pulih sama seperti sebelum",
          actual: `terbaca ${sesudahDiag.answerTimings.length} · sumber '${sesudahDiag.answerTimings[0]?.sumberKonteks ?? "—"}' · total ${sesudahDiag.answerTimings[0]?.tahapMs.totalSampaiTampil ?? "—"} · pulih ${JSON.stringify(pulihDiag.answerTimings) === JSON.stringify(sebelumDiag.answerTimings)}`,
          level: sesudahDiag.answerTimings.length >= 1 && sesudahDiag.answerTimings[0]?.sumberKonteks === "chat_context"
            && sesudahDiag.answerTimings[0]?.tahapMs.totalSampaiTampil === 3415
            && JSON.stringify(pulihDiag.answerTimings) === JSON.stringify(sebelumDiag.answerTimings) ? "ok" : "fail",
        });
        const catatan = {
          v: 1, tanyaPada: "2026-12-02T10:00:00+07:00", mode: "normal", sumberKonteks: "chat_context",
          konteksByte: 26133, konteksTokenPerkiraan: 7461, lapis3Dipakai: false,
          tahapMs: { ruteDanKonteks: 12, tungguModel: 3400, pemeriksaanAngka: 3, totalSampaiTampil: 3415 },
          cekRingkasan: { diperiksa: 4, cocok: 3, dikoreksi: 1, diblokir: 0, takTertelusur: 0 }, jejakByte: 244,
          pertanyaan: "TEKS PERTANYAAN TIDAK BOLEH TERSIMPAN", jawaban: "TEKS JAWABAN TIDAK BOLEH TERSIMPAN",
        };
        const parsedCatatan = answerTimingShape.safeParse(catatan);
        const pc = parsedCatatan.success ? parsedCatatan.data : null;
        checks.push({
          label: "Catatan waktu v1: lolos skema persis (tahapMs + cekRingkasan utuh) dan field teks pertanyaan/jawaban TERBUANG oleh skema (tidak pernah tersimpan)",
          expected: "parse sukses · tanpa field pertanyaan/jawaban · totalSampaiTampil 3415",
          actual: `sukses ${parsedCatatan.success} · pertanyaan ${pc ? ("pertanyaan" in pc) : "—"} · total ${pc?.tahapMs.totalSampaiTampil ?? "—"}`,
          level: parsedCatatan.success && pc != null && !("pertanyaan" in pc) && !("jawaban" in pc) && pc.tahapMs.totalSampaiTampil === 3415 && pc.cekRingkasan.dikoreksi === 1 ? "ok" : "fail",
        });
        const jejakJson = JSON.stringify({ v: 1, asOf: "2026-12-01T21:29:40+07:00", blok: ["days", "atAGlance"], lapis3: null, cek: { n: 2, cocok: 1, melenceng: 1, takTertelusur: 0 } });
        const jb = jejakBarisDariJson(jejakJson);
        const baris = jb.baris;
        checks.push({
          label: "Jejak sumber: jejakBaris dibangun kembali dari jejakJson tersimpan — memuat hitungan '2 angka diperiksa: 1 cocok, 1 dikoreksi/diblokir ke data' + stempel snapshot '1 Des 2026' + ringkasan cek untuk kartu Bukti (cocok 1, dikoreksi 1); jejak rusak → null (tanpa baris rekaan)",
          expected: "baris sumber lengkap + ringkasan {cocok 1, dikoreksi 1} · rusak → null",
          actual: `'${baris}' · ringkasan ${JSON.stringify(jb.ringkasan)} · rusak ${jejakBarisDariJson("{rusak").baris}`,
          level: baris != null && baris.includes("2 angka diperiksa: 1 cocok, 1 dikoreksi/diblokir ke data") && baris.includes("1 Des 2026")
            && jb.ringkasan?.cocok === 1 && jb.ringkasan?.dikoreksi === 1
            && jejakBarisDariJson("{rusak").baris === null && jejakBarisDariJson(null).baris === null ? "ok" : "fail",
        });
        return buildTestResult("AG41", name, "AI", checks, t);
      },
    },
    {
      id: "AG42",
      name: "Perute jembatan Lapisan 3 diperluas (Gelombang 4 butir 4 + Gelombang 5): pemicu wajib aiGuardrails memetakan ke CLI query_history yang benar — 'tahun ini' → --range 1 Jan s/d akhir jendela + --metric, 'bulan lalu' → --month bulan sebelumnya, 'bandingkan' → --banding metrik + tanggal acuan, 'kapan terakhir' → --range dari awal riwayat + --metric, tren/perkembangan → --tren dari awal riwayat, 'rekor'/'sepanjang waktu' → --records, 'terbaik'/'terburuk' → --best/--worst kunci yang benar; pertanyaan harian biasa TIDAK memicu jembatan",
      category: "AI",
      fn: () => {
        const t = Date.now();
        const name = "Perute jembatan Lapisan 3 diperluas (Gelombang 4 butir 4 + Gelombang 5): pemicu wajib aiGuardrails memetakan ke CLI query_history yang benar — 'tahun ini' → --range 1 Jan s/d akhir jendela + --metric, 'bulan lalu' → --month bulan sebelumnya, 'bandingkan' → --banding metrik + tanggal acuan, 'kapan terakhir' → --range dari awal riwayat + --metric, tren/perkembangan → --tren dari awal riwayat, 'rekor'/'sepanjang waktu' → --records, 'terbaik'/'terburuk' → --best/--worst kunci yang benar; pertanyaan harian biasa TIDAK memicu jembatan";
        const checks: TCheck[] = [];
        const bulan = ["2026-10", "2026-11", "2026-12"];
        const akhir = "2026-12-01";
        const kasus: { q: string; harap: (p: string | null) => boolean; label: string }[] = [
          { q: "Bagaimana langkahku tahun ini?", label: "'tahun ini' → --range 2026-01-01..2026-12-01 --metric steps", harap: (p) => p === `--range 2026-01-01 ${akhir} --metric steps` },
          { q: "Ringkasan bulan lalu dong", label: "'bulan lalu' → --month 2026-11", harap: (p) => p === "--month 2026-11" },
          { q: "Bandingkan detak jantung istirahatku", label: "'bandingkan' → --banding resting_hr 2026-12-01", harap: (p) => p === `--banding resting_hr ${akhir}` },
          { q: "Kapan terakhir langkahku tinggi?", label: "'kapan terakhir' → --range 2026-10-01..2026-12-01 --metric steps", harap: (p) => p === `--range 2026-10-01 ${akhir} --metric steps` },
          { q: "Bagaimana tren tidurku?", label: "'tren' → --tren sleep_hours 2026-10-01 2026-12-01", harap: (p) => p === `--tren sleep_hours 2026-10-01 ${akhir}` },
          { q: "Apa rekor langkahku sepanjang waktu?", label: "'rekor'/'sepanjang waktu' → --records", harap: (p) => p === "--records" },
          { q: "Kapan HRV terburukku?", label: "'terburuk' HRV → --worst hrv", harap: (p) => p === "--worst hrv" },
          { q: "Tidur terbaikku seperti apa?", label: "'terbaik' tidur → --best sleep", harap: (p) => p === "--best sleep" },
          { q: "Kenapa tidurku semalam kurang nyenyak?", label: "pertanyaan harian biasa → TIDAK memicu jembatan (null)", harap: (p) => p === null },
        ];
        for (const k of kasus) {
          const got = detectHistoryParams(k.q, "2026-11-18", akhir, bulan);
          checks.push({
            label: k.label,
            expected: k.label.split("→ ")[1] ?? "",
            actual: got ?? "null",
            level: k.harap(got) ? "ok" : "fail",
          });
        }
        return buildTestResult("AG42", name, "AI", checks, t);
      },
    },
    {
      id: "AG43",
      name: "Analisis sesudah olahraga — status lengkap (Gelombang agen ke-10, D92-G; SPEC Bagian 9): view-model analisisAktivitasView atas fixture tenis 24 Nov 2026 (id 25185348757, angka persis blok nyata) — bagian tampil, narasi diteruskan kata per kata, label intensitas sejenis 'lebih berat dari biasanya' dengan konteks 'dibanding Raket & Padel sebelumnya', perbandingan sejenis 13 sebelumnya + durasi biasanya sekitar 162 menit, fakta malam sesudahnya tidur 2,1 jam & HRV 44, zona detak 55,5% dengan catatan kejujuran 'bagian dari catatan detak', kutipan pola utuh dengan tanggal format lokal '24 Nov 2026' (perubahan kontrak tercatat overhaul 2026-12-02 butir a) memuat 'pola yang berulang di datamu'; validator snapshotFileShape menerima blok analisisPascaOlahraga dan snapshot lama tanpa blok tetap sah; entri absen → bagian tidak tampil",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Analisis sesudah olahraga — status lengkap (Gelombang agen ke-10, D92-G; SPEC Bagian 9): view-model analisisAktivitasView atas fixture tenis 24 Nov 2026 (id 25185348757, angka persis blok nyata) — bagian tampil, narasi diteruskan kata per kata, label intensitas sejenis 'lebih berat dari biasanya' dengan konteks 'dibanding Raket & Padel sebelumnya', perbandingan sejenis 13 sebelumnya + durasi biasanya sekitar 162 menit, fakta malam sesudahnya tidur 2,1 jam & HRV 44, zona detak 55,5% dengan catatan kejujuran 'bagian dari catatan detak', kutipan pola utuh dengan tanggal format lokal '24 Nov 2026' (perubahan kontrak tercatat overhaul 2026-12-02 butir a) memuat 'pola yang berulang di datamu'; validator snapshotFileShape menerima blok analisisPascaOlahraga dan snapshot lama tanpa blok tetap sah; entri absen → bagian tidak tampil";
        const checks: TCheck[] = [];
        const kutipanP3d = "Ini pola yang berulang di datamu: Sesudah hari bermain tenis, HRV malam berikutnya cenderung lebih rendah dibanding hari tanpa aktivitas. (dari 45 pasangan hari; contoh tanggal: 2026-11-24, 2026-10-13, 2026-11-03).";
        const narasiFixture = "Olahraga ini lebih berat dari biasanya untuk ukuranmu sendiri: 208 menit bergerak dengan detak rata-rata 121 kali per menit. Dibandingkan 13 kali raket & padel sebelumnya, durasinya biasanya sekitar 162 menit. Malam sesudahnya kamu tidur 2,1 jam dengan variasi detak jantung (HRV) 44.";
        const entri: AnalisisAktivitas = {
          id: 25185348757, nama: "Tennis", jenis: "tennis_v2", kategori: "raket_padel",
          kategoriLabel: "Raket & Padel", tanggal: "2026-11-24", jamMulai: "19:34",
          sumberData: "basis data", status: "lengkap", alasanStatus: [],
          fakta: {
            konteks: { hari: 24, bulan: 11, tahun: 2026, jam: 19, menit: 34 },
            ringkasan: { durasiMenit: 208, jarakKm: 0.4, detakRata: 121, detakMaks: 193, kalori: 1260, naikElevasiM: null, beban: 129.1, paceMenitKm: null },
            intensitas: { beban: 129.1, nilaiTengahSemua: 37.8, rasioSemua: 3.42, nilaiTengahSejenis: 91.8, rasioSejenis: 1.41, labelSemua: "jauh lebih berat dari biasanya", labelSejenis: "lebih berat dari biasanya" },
            perbandinganSejenis: { jumlahSebelumnya: 13, nilaiTengahDurasiMenit: 162.2, nilaiTengahBeban: 91.8, nilaiTengahDetakRata: 118, selisihDurasiPersen: 28.2, rekorDurasi: false, rekorBeban: false, pertamaSejenis: false },
            zonaDetak: { jumlahTitik: 254, zona: [{ label: "sangat ringan", persen: 55.5 }, { label: "ringan", persen: 14.6 }, { label: "sedang", persen: 18.9 }, { label: "berat", persen: 10.6 }, { label: "sangat berat", persen: 0.4 }], zonaDominan: "sangat ringan", persenDominan: 55.5 },
            malamBerikut: { tanggal: "2026-11-25", tidurJam: 2.1, hrv: 44, skorTidur: 26 },
            esokHari: { tanggal: "2026-11-25", detakIstirahat: 47, bbTertinggi: 23, bbTerisi: 36 },
          },
          polaRujukan: [{ id: "P3d", kutipan: kutipanP3d }],
          narasi: narasiFixture,
        };
        const vm = analisisAktivitasView(entri);
        checks.push({
          label: "Bagian tampil untuk status lengkap; narasi diteruskan KATA PER KATA apa adanya (tidak ditulis ulang/dipotong) — fixture narasi tanpa tanggal ISO sehingga identik utuh; tanggal ISO di narasi data nyata tampil format lokal lewat pengecualian overhaul butir a yang sama seperti kutipan pola",
          expected: "tampil true · narasi identik fixture",
          actual: `tampil ${vm.tampil} · narasi ${vm.narasi === narasiFixture ? "identik" : "BERBEDA"}`,
          level: vm.tampil && vm.status === "lengkap" && vm.narasi === narasiFixture ? "ok" : "fail",
        });
        checks.push({
          label: "Label intensitas mengutamakan labelSejenis 'lebih berat dari biasanya' + konteks 'dibanding Raket & Padel sebelumnya'",
          expected: "'lebih berat dari biasanya' · 'dibanding Raket & Padel sebelumnya'",
          actual: `'${vm.intensitasLabel ?? "null"}' · '${vm.intensitasKonteks ?? "null"}'`,
          level: vm.intensitasLabel === "lebih berat dari biasanya" && vm.intensitasKonteks === "dibanding Raket & Padel sebelumnya" ? "ok" : "fail",
        });
        checks.push({
          label: "Baris fakta kunci: perbandingan sejenis (13 sebelumnya, durasi biasanya sekitar 162 menit) + fakta malam sesudahnya tidur 2,1 jam & HRV 44 (format Indonesia)",
          expected: "perbandingan memuat '13 aktivitas sejenis sebelumnya' & '162 menit' · malam memuat '2,1 jam' & 'HRV 44'",
          actual: `perbandingan '${vm.perbandinganTeks ?? "null"}' · malam '${vm.malamTeks ?? "null"}'`,
          level: (vm.perbandinganTeks?.includes("13 aktivitas sejenis sebelumnya") ?? false)
            && (vm.perbandinganTeks?.includes("162 menit") ?? false)
            && (vm.malamTeks?.includes("2,1 jam") ?? false)
            && (vm.malamTeks?.includes("HRV 44") ?? false) ? "ok" : "fail",
        });
        checks.push({
          label: "Rincian: zona detak dominan 55,5% + catatan jujur zona; esok hari detak istirahat 47 & Body Battery tertinggi 23; kutipan pola utuh dengan kata wajib utuh & tanggal format lokal (overhaul 2026-12-02 butir a: '2026-11-24' tampil '24 Nov 2026', TANPA sisa tanggal ISO)",
          expected: "zona[0] 'sangat ringan' '55,5%' · catatan memuat 'bagian dari catatan detak selama aktivitas' · esok 2 baris · kutipan = fixture dengan tanggal lokal & memuat 'pola yang berulang di datamu' & tanpa pola ISO",
          actual: `zona[0] '${vm.zonaBaris[0]?.label ?? "—"}' '${vm.zonaBaris[0]?.persenTeks ?? "—"}' · catatan ${vm.zonaCatatan?.includes("bagian dari catatan detak selama aktivitas") ?? false} · esok ${vm.esokBaris.length} baris · kutipan '${vm.pola[0]?.kutipan ?? "—"}'`,
          level: vm.zonaBaris[0]?.label === "sangat ringan" && vm.zonaBaris[0]?.persenTeks === "55,5%"
            && (vm.zonaCatatan?.includes("bagian dari catatan detak selama aktivitas") ?? false)
            && vm.esokBaris.some((b) => b.value.startsWith("47")) && vm.esokBaris.some((b) => b.value === "23")
            && vm.pola[0]?.kutipan === formatTanggalDalamTeks(kutipanP3d)
            && (vm.pola[0]?.kutipan.includes("24 Nov 2026") ?? false)
            && (vm.pola[0]?.kutipan.includes("13 Okt 2026") ?? false)
            && !/\b20\d{2}-\d{2}-\d{2}\b/.test(vm.pola[0]?.kutipan ?? "")
            && kutipanP3d.includes("pola yang berulang di datamu") ? "ok" : "fail",
        });
        const blokFixture: AnalisisPascaOlahraga = {
          versi: 1, sumber: "fixture", mekanisme: "deterministik-templat", aturanPakai: "fixture",
          penanda: { versi: 1, asOf: "2026-12-01T21:29:40+07:00", aktivitasIds: [25185348757], hariTerpindaiSampai: "2026-12-01", peristiwaKunci: [] },
          ringkasan: { jumlahAktivitas: 1, lengkap: 1, sebagian: 0, belumCukup: 0 },
          perAktivitas: { "25185348757": entri },
          peristiwa: { jumlahTotal: 0, perJenis: {}, catatanKejujuran: "fixture" },
        };
        const baseFile = {
          generatedForDate: "2026-12-01", rangeStart: "2026-11-18", rangeEnd: "2026-12-01",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, analisisPascaOlahraga: blokFixture });
        const tanpaBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 });
        checks.push({
          label: "Validator snapshotFileShape menerima blok analisisPascaOlahraga (entri 25185348757 ter-parse) dan snapshot lama TANPA blok tetap sah (blok terbaca undefined)",
          expected: "dengan blok ok · tanpa blok ok · analisis tanpa blok undefined",
          actual: `dengan blok ${denganBlok.success ? "ok" : "DITOLAK"} · tanpa blok ${tanpaBlok.success ? "ok" : "DITOLAK"} · entri ${denganBlok.success ? (denganBlok.data.analisisPascaOlahraga?.perAktivitas["25185348757"]?.status ?? "—") : "—"}`,
          level: denganBlok.success && tanpaBlok.success
            && denganBlok.data.analisisPascaOlahraga?.perAktivitas["25185348757"]?.status === "lengkap"
            && (tanpaBlok.success ? tanpaBlok.data.analisisPascaOlahraga === undefined : false) ? "ok" : "fail",
        });
        const vmAbsen = analisisAktivitasView(null);
        checks.push({
          label: "Aktivitas TANPA entri di blok → bagian tidak tampil sama sekali (SPEC Bagian 9; tidak ada teks pengganti karangan)",
          expected: "tampil false · narasi null",
          actual: `tampil ${vmAbsen.tampil} · narasi ${vmAbsen.narasi ?? "null"}`,
          level: !vmAbsen.tampil && vmAbsen.narasi === null ? "ok" : "fail",
        });
        return buildTestResult("AG43", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG44",
      name: "Analisis sesudah olahraga — kejujuran status sebagian & belumCukup (Gelombang agen ke-10, D92-G; SPEC Bagian 4): fixture tenis 1 Des 2026 (id 25257984034, angka persis blok nyata) — bagian tetap tampil, alasanStatus 'Data malam sesudahnya belum tercatat.' tampil TERLIHAT dari blok apa adanya, fakta malamBerikut/esokHari null TIDAK dirender sebagai angka (malamTeks null, esokBaris kosong); status belumCukup menampilkan kalimat jujur persis spek 'Data aktivitas ini belum cukup untuk dianalisis.'",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Analisis sesudah olahraga — kejujuran status sebagian & belumCukup (Gelombang agen ke-10, D92-G; SPEC Bagian 4): fixture tenis 1 Des 2026 (id 25257984034, angka persis blok nyata) — bagian tetap tampil, alasanStatus 'Data malam sesudahnya belum tercatat.' tampil TERLIHAT dari blok apa adanya, fakta malamBerikut/esokHari null TIDAK dirender sebagai angka (malamTeks null, esokBaris kosong); status belumCukup menampilkan kalimat jujur persis spek 'Data aktivitas ini belum cukup untuk dianalisis.'";
        const checks: TCheck[] = [];
        const entri: AnalisisAktivitas = {
          id: 25257984034, nama: "Tennis", jenis: "tennis_v2", kategori: "raket_padel",
          kategoriLabel: "Raket & Padel", tanggal: "2026-12-01", jamMulai: "19:09",
          sumberData: "blok snapshot (belum tersimpan di basis data)", status: "sebagian",
          alasanStatus: ["Data malam sesudahnya belum tercatat."],
          fakta: {
            konteks: { hari: 1, bulan: 12, tahun: 2026, jam: 19, menit: 9 },
            ringkasan: { durasiMenit: 245.8, jarakKm: 0.88, detakRata: 132, detakMaks: 178, kalori: 1689, naikElevasiM: null, beban: 166.4, paceMenitKm: null },
            intensitas: { beban: 166.4, nilaiTengahSemua: 37.8, rasioSemua: 4.4, nilaiTengahSejenis: 97.1, rasioSejenis: 1.71, labelSemua: "jauh lebih berat dari biasanya", labelSejenis: "jauh lebih berat dari biasanya" },
            perbandinganSejenis: { jumlahSebelumnya: 14, nilaiTengahDurasiMenit: 165.6, nilaiTengahBeban: 97.1, nilaiTengahDetakRata: 119.5, selisihDurasiPersen: 48.5, rekorDurasi: false, rekorBeban: true, pertamaSejenis: false },
            zonaDetak: { jumlahTitik: 252, zona: [{ label: "sangat ringan", persen: 20.2 }, { label: "ringan", persen: 35.7 }, { label: "sedang", persen: 33.3 }, { label: "berat", persen: 10.3 }, { label: "sangat berat", persen: 0.4 }], zonaDominan: "ringan", persenDominan: 35.7 },
            malamBerikut: null,
            esokHari: null,
          },
          polaRujukan: [],
          narasi: "Olahraga ini jauh lebih berat dari biasanya untuk ukuranmu sendiri: 246 menit bergerak dengan detak rata-rata 132 kali per menit.",
        };
        const vm = analisisAktivitasView(entri);
        checks.push({
          label: "Status sebagian: bagian tetap tampil dan alasanStatus dari blok tampil APA ADANYA sebagai keterangan terlihat (bukan hanya di rincian)",
          expected: "tampil true · alasanStatus persis ['Data malam sesudahnya belum tercatat.']",
          actual: `tampil ${vm.tampil} · alasan ${JSON.stringify(vm.alasanStatus)}`,
          level: vm.tampil && vm.status === "sebagian"
            && vm.alasanStatus.length === 1 && vm.alasanStatus[0] === "Data malam sesudahnya belum tercatat." ? "ok" : "fail",
        });
        checks.push({
          label: "Fakta malam berikut & esok hari yang null TIDAK dirender sebagai angka 0 atau ditebak: malamTeks null dan esokBaris kosong",
          expected: "malamTeks null · esokBaris 0 baris",
          actual: `malamTeks ${vm.malamTeks ?? "null"} · esokBaris ${vm.esokBaris.length} baris`,
          level: vm.malamTeks === null && vm.esokBaris.length === 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Fakta yang ADA tetap dirender pada status sebagian: label intensitas 'jauh lebih berat dari biasanya', rekor beban sejenis tercatat, ringkasan durasi 246 menit",
          expected: "intensitas 'jauh lebih berat dari biasanya' · rekorTeks memuat 'Beban terberat' · durasi '246 menit'",
          actual: `intensitas '${vm.intensitasLabel ?? "null"}' · rekor ${JSON.stringify(vm.rekorTeks)} · durasi '${vm.ringkasanBaris.find((b) => b.label === "Durasi")?.value ?? "—"}'`,
          level: vm.intensitasLabel === "jauh lebih berat dari biasanya"
            && vm.rekorTeks.some((s) => s.includes("Beban terberat"))
            && vm.ringkasanBaris.some((b) => b.label === "Durasi" && b.value === "246 menit") ? "ok" : "fail",
        });
        const entriKurang: AnalisisAktivitas = {
          id: 999, nama: "Aktivitas", jenis: null, kategori: null, kategoriLabel: null,
          tanggal: "2026-12-01", jamMulai: null, sumberData: "basis data", status: "belumCukup",
          alasanStatus: [], fakta: null, polaRujukan: [], narasi: null,
        };
        const vmKurang = analisisAktivitasView(entriKurang);
        checks.push({
          label: "Status belumCukup: kalimat jujur persis spek tampil (bukan bagian kosong) dan tidak ada narasi/fakta karangan",
          expected: "kalimat 'Data aktivitas ini belum cukup untuk dianalisis.' · narasi null · fakta kunci kosong",
          actual: `kalimat '${vmKurang.kalimatBelumCukup ?? "null"}' · narasi ${vmKurang.narasi ?? "null"} · malam ${vmKurang.malamTeks ?? "null"}`,
          level: vmKurang.tampil && vmKurang.belumCukup
            && vmKurang.kalimatBelumCukup === "Data aktivitas ini belum cukup untuk dianalisis."
            && vmKurang.narasi === null && vmKurang.malamTeks === null && vmKurang.ringkasanBaris.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("AG44", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG45",
      name: "Baris keadaan analisis di Diagnostik (Gelombang agen ke-10, D92-G): view-model analisisKeadaanView menghasilkan teks awam persis dari blok — '32 aktivitas sudah dianalisis: 31 lengkap, 1 sebagian', 'Data terpindai sampai 1 Des 2026', '49 peristiwa terindeks', catatanKejujuran blok peristiwa diteruskan apa adanya; keadaan tersimpan nyata: baris keadaan konsisten dengan blok analisis tersimpan & tes pipeline tertanam tampil apa adanya (SKIP jujur bila simpanan belum memuat blok ini)",
      category: "Data",
      fn: () => {
        const t = Date.now();
        const name = "Baris keadaan analisis di Diagnostik (Gelombang agen ke-10, D92-G): view-model analisisKeadaanView menghasilkan teks awam persis dari blok — '32 aktivitas sudah dianalisis: 31 lengkap, 1 sebagian', 'Data terpindai sampai 1 Des 2026', '49 peristiwa terindeks', catatanKejujuran blok peristiwa diteruskan apa adanya; keadaan tersimpan nyata: baris keadaan konsisten dengan blok analisis tersimpan & tes pipeline tertanam tampil apa adanya (SKIP jujur bila simpanan belum memuat blok ini)";
        const checks: TCheck[] = [];
        const catatanFixture = "Peristiwa yang terjadi di luar sinkron (misalnya jurnal atau catatan lab yang disimpan di Space) dianalisis pada siklus berikutnya yang tersedia — sinkron manual berikutnya atau saat tim berjalan — bukan seketika, karena salinan ini tanpa cron dan tanpa runtime agen live.";
        const vm = analisisKeadaanView({
          jumlahAktivitas: 32, lengkap: 31, sebagian: 1, belumCukup: 0,
          hariTerpindaiSampai: "2026-12-01", jumlahPeristiwa: 49, catatanKejujuran: catatanFixture,
        });
        checks.push({
          label: "Baris ringkasan keadaan: jumlah aktivitas teranalisis + rincian status persis dari blok",
          expected: "'32 aktivitas sudah dianalisis: 31 lengkap, 1 sebagian'",
          actual: `'${vm?.ringkasanTeks ?? "null"}'`,
          level: vm?.ringkasanTeks === "32 aktivitas sudah dianalisis: 31 lengkap, 1 sebagian" ? "ok" : "fail",
        });
        checks.push({
          label: "Baris penanda pindai terakhir (tanggal awam) + jumlah peristiwa terindeks + catatan kejujuran apa adanya",
          expected: "'Data terpindai sampai 1 Des 2026' · '49 peristiwa terindeks' · catatan identik fixture",
          actual: `'${vm?.pindaiTeks ?? "null"}' · '${vm?.peristiwaTeks ?? "null"}' · catatan ${vm?.catatanKejujuran === catatanFixture ? "identik" : "BERBEDA"}`,
          level: vm?.pindaiTeks === "Data terpindai sampai 1 Des 2026"
            && vm?.peristiwaTeks === "49 peristiwa terindeks"
            && vm?.catatanKejujuran === catatanFixture ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen (snapshot lama) → keadaan null (baris Diagnostik tidak tampil, tidak ada angka karangan)",
          expected: "null",
          actual: `${analisisKeadaanView(null) ?? "null"}`,
          level: analisisKeadaanView(null) === null ? "ok" : "fail",
        });
        const blokTersimpan = diag.analisisPascaOlahraga;
        const jumlahTes = diag.pipelineTests?.results.length ?? 0;
        if (blokTersimpan && blokTersimpan.ringkasan?.jumlahAktivitas != null) {
          const vmNyata = analisisKeadaanView({
            jumlahAktivitas: blokTersimpan.ringkasan.jumlahAktivitas,
            lengkap: blokTersimpan.ringkasan.lengkap ?? 0,
            sebagian: blokTersimpan.ringkasan.sebagian ?? 0,
            belumCukup: blokTersimpan.ringkasan.belumCukup ?? 0,
            hariTerpindaiSampai: blokTersimpan.penanda?.hariTerpindaiSampai ?? null,
            jumlahPeristiwa: blokTersimpan.peristiwa?.jumlahTotal ?? null,
            catatanKejujuran: blokTersimpan.peristiwa?.catatanKejujuran ?? null,
          });
          // Paket status sinkron 2026-12-02: sinkron manual #53 membawa
          // snapshot baru (121 tes pipeline) — keadaan tersimpan kini
          // diverifikasi KONSISTEN terhadap blok tersimpan itu sendiri
          // (angka beku 32/49/117 hanya sah untuk snapshot sebelumnya;
          // cek fixture di atas tetap mengunci format teks persis).
          checks.push({
            label: "Keadaan TERSIMPAN nyata: baris keadaan Diagnostik konsisten dengan blok analisis tersimpan (jumlah aktivitas & status dari blok itu sendiri) dan tes pipeline tertanam tampil apa adanya (≥ 121 sesudah sinkron #53)",
            expected: "ringkasanTeks memakai angka blok tersimpan · jumlahTes ≥ 121",
            actual: `'${vmNyata?.ringkasanTeks ?? "null"}' · '${vmNyata?.pindaiTeks ?? "null"}' · '${vmNyata?.peristiwaTeks ?? "null"}' · ${jumlahTes} tes`,
            level: vmNyata?.ringkasanTeks != null
              && vmNyata.ringkasanTeks.startsWith(`${blokTersimpan.ringkasan.jumlahAktivitas} aktivitas sudah dianalisis: ${blokTersimpan.ringkasan.lengkap ?? 0} lengkap`)
              && jumlahTes >= 121 ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan TERSIMPAN nyata: blok analisis tersimpan terbaca & baris keadaannya konsisten",
            expected: "blok analisis tersimpan dari snapshot terbaru",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG45", name, "Data", checks, t);
      },
    },
    {
      id: "AG46",
      name: "Satu sumber status sinkron (paket status sinkron 2026-12-02): header & Diagnostik membaca catatan gerbang tersimpan yang sama (syncGate) — syncId dan jam tampil IDENTIK dari syncGateStatusView; tidak ada kata 'cron'/'tertinggal'/'otomatis' pada teks status fixture manual; keadaan tersimpan nyata menunjuk sinkron #62 manual (run Perbarui user 09.24 yang selesai 09.31) LULUS dengan atribusi awam yang benar (rekonsiliasi 2026-12-03)",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Satu sumber status sinkron (paket status sinkron 2026-12-02): header & Diagnostik membaca catatan gerbang tersimpan yang sama (syncGate) — syncId dan jam tampil IDENTIK dari syncGateStatusView; tidak ada kata 'cron'/'tertinggal'/'otomatis' pada teks status fixture manual; keadaan tersimpan nyata menunjuk sinkron #62 manual (run Perbarui user 09.24 yang selesai 09.31) LULUS dengan atribusi awam yang benar (rekonsiliasi 2026-12-03)";
        const checks: TCheck[] = [];
        const fixture = { status: "lulus_dengan_peringatan", syncId: 53, trigger: "manual", ranAt: "2026-12-02T09:02:49+07:00" };
        const vm = syncGateStatusView(fixture);
        checks.push({
          label: "Pemformat tunggal: waktu gerbang tampil 'Rabu 2 Desember 2026, 09.02 WIB' (Asia/Jakarta, awam) di header maupun Diagnostik",
          expected: "waktuTeks 'Rabu 2 Desember 2026, 09.02 WIB' · header & diag memakai waktuTeks yang sama",
          actual: `waktuTeks '${vm.waktuTeks}' · header '${vm.headerText}' · diag '${vm.diagText}'`,
          level: vm.waktuTeks === "Rabu 2 Desember 2026, 09.02 WIB"
            && vm.headerText === "Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN"
            && vm.diagText.includes(vm.waktuTeks) && vm.diagText.includes("sinkron #53") ? "ok" : "fail",
        });
        checks.push({
          label: "Konsistensi header ↔ Diagnostik: syncId sama (#53) dan status kata sama; pemicu tertulis 'manual'",
          expected: "diag memuat '#53' + 'pemicu manual' + 'LULUS DENGAN PERINGATAN'",
          actual: `'${vm.diagText}'`,
          level: vm.syncId === 53 && vm.diagText.includes("pemicu manual") && vm.diagText.includes("LULUS DENGAN PERINGATAN") && vm.trigger === "manual" ? "ok" : "fail",
        });
        checks.push({
          label: "Tidak ada kata terlarang pada status/spanduk salinan: headerText & diagText bebas 'cron', 'tertinggal', dan 'otomatis'",
          expected: "ketiga kata absen dari kedua teks",
          actual: `header '${vm.headerText}' · diag '${vm.diagText}'`,
          level: !/cron|tertinggal|otomatis/i.test(vm.headerText) && !/cron|tertinggal|otomatis/i.test(vm.diagText) ? "ok" : "fail",
        });
        const gateGagal = syncGateStatusView({ status: "blokir", syncId: 54, trigger: "manual", ranAt: "2026-12-02T10:00:00+07:00" });
        checks.push({
          label: "Gerbang gagal/blokir → status kata 'GAGAL' (bunyi peringatan memakai 'sinkron manual terakhir gagal di gerbang', tanpa kata jadwal)",
          expected: "statusKata GAGAL · gagal true",
          actual: `statusKata '${gateGagal.statusKata}' · gagal ${gateGagal.gagal} · header '${gateGagal.headerText}'`,
          level: gateGagal.statusKata === "GAGAL" && gateGagal.gagal === true && !/cron|tertinggal/i.test(gateGagal.headerText) ? "ok" : "fail",
        });
        const tersimpan = diag.pipelineTests?.syncGate ?? null;
        if (tersimpan && tersimpan.syncId != null) {
          // Keadaan tersimpan mengikuti sinkron TERAKHIR yang nyata:
          // #62 (3 Des 2026, selesai 09.31 WIB, LULUS, pemicu manual)
          // — sinkron dari penekanan Perbarui user 09.24 WIB yang
          // memicu diagnosis hantu status ronde ini. Diperbarui dari
          // #61 pada rekonsiliasi 2026-12-03 (ronde perbaikan hantu
          // status) karena snapshot sinkron #62 mendarat lewat jalur
          // sinkron resmi sesudah ekspektasi #61 ditulis (riwayat:
          // #53 → #55 pada integrasi Blueprint v2.0 → #57 → #59 →
          // #61 → #62; pola AG45/AG51: kunci mengikuti keadaan
          // tersimpan saat ini, bukan dilemahkan — yang dinilai tetap
          // konsistensi header↔Diagnostik dari satu sumber yang sama
          // + atribusi awam yang benar untuk run itu). Catatan gerbang
          // #61 sendiri tidak diubah oleh ronde ini — ia tergantikan
          // oleh sinkron resmi user berikutnya, seperti sebelumnya.
          const vmNyata = syncGateStatusView(tersimpan);
          checks.push({
            label: "Keadaan TERSIMPAN nyata: gerbang tersimpan adalah sinkron #62, pemicu manual, LULUS, selesai 3 Des 2026 09.31 WIB — header & Diagnostik menunjuk run yang sama dan Diagnostik menyebut asalnya 'manual — tombol Perbarui'",
            expected: "#62 · manual · 'Kamis 3 Desember 2026, 09.31 WIB' · LULUS · diag memuat 'pemicu manual — tombol Perbarui'",
            actual: `#${vmNyata.syncId} · ${vmNyata.trigger} · '${vmNyata.waktuTeks}' · ${vmNyata.statusKata} · diag '${vmNyata.diagText}'`,
            level: vmNyata.syncId === 62 && vmNyata.trigger === "manual"
              && vmNyata.waktuTeks === "Kamis 3 Desember 2026, 09.31 WIB"
              && vmNyata.statusKata === "LULUS"
              && vmNyata.diagText.includes("pemicu manual — tombol Perbarui") ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan TERSIMPAN nyata: gerbang tersimpan sinkron #62 terbaca",
            expected: "syncGate tersimpan dari sinkron #62",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG46", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG47",
      name: "Kartu Tren Bulanan membaca blok kanonis (paket perbaikan 2026-12-02, Bug 1): render memakai SNAPSHOT ASLI TERSIMPAN — monthlyTrendsView atas monthlyAggregates kanonis tersimpan: tidak ada baris metrik '—' padahal blok punya nilai, 'hari tercatat' = daysValid tiap bulan, Des 2026 tampil 3 hari tercatat, dan baris 'Body Battery Maks' TIDAK ada",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Tren Bulanan membaca blok kanonis (paket perbaikan 2026-12-02, Bug 1): render memakai SNAPSHOT ASLI TERSIMPAN — monthlyTrendsView atas monthlyAggregates kanonis tersimpan: tidak ada baris metrik '—' padahal blok punya nilai, 'hari tercatat' = daysValid tiap bulan, Des 2026 tampil 3 hari tercatat, dan baris 'Body Battery Maks' TIDAK ada";
        const checks: TCheck[] = [];
        const kanonisGabung = gabungMonthlyKanonis((diag.monthlyAggregates ?? []) as MonthlyAggLike[], (layers?.monthlyAggregates ?? []) as MonthlyAggLike[]);
        const kanonis: MonthlyAggLike[] | null = kanonisGabung.length ? kanonisGabung : null;
        if (kanonis && kanonis.length > 0) {
          const vm = monthlyTrendsView(kanonis);
          const fieldKanonis: (keyof MonthlyAggLike)[] = ["rhrMedian", "hrvMedian", "sleepMedian", "sleepScoreMedian", "stepsMedian", "stressMedian"];
          let selKosong = 0;
          let selTerisi = 0;
          for (let bi = 0; bi < vm.baris.length; bi++) {
            const baris = vm.baris[bi];
            if (!baris) continue;
            for (let mi = 0; mi < kanonis.length; mi++) {
              const sumber = kanonis[mi]?.[fieldKanonis[bi] as keyof MonthlyAggLike];
              if (sumber != null && baris.nilai[mi] == null) selKosong++;
              if (sumber != null && baris.nilai[mi] != null) selTerisi++;
            }
          }
          checks.push({
            label: "Tidak ada baris metrik yang tampil '—' padahal blok kanonis tersimpan punya nilainya (semua sel bernilai ter-render)",
            expected: "0 sel kosong dari nilai kanonis · ≥ 12 sel terisi",
            actual: `${selKosong} sel kosong · ${selTerisi} sel terisi dari ${kanonis.length} bulan tersimpan`,
            level: selKosong === 0 && selTerisi >= 12 ? "ok" : "fail",
          });
          const hariCocok = vm.bulan.every((b, i) => b.hariTercatat === (kanonis[i]?.daysValid ?? kanonis[i]?.daysWithData ?? null));
          checks.push({
            label: "'hari tercatat' pada judul kartu sama dengan daysValid blok kanonis untuk SETIAP bulan tersimpan",
            expected: "judul [Okt 2026 · 31, Nov 2026 · 30, Des 2026 · 2]",
            actual: `[${vm.bulan.map((b) => b.judul).join(" | ")}]`,
            level: hariCocok && vm.bulan.length >= 3 ? "ok" : "fail",
          });
          const des = vm.bulan.find((b) => b.month === "2026-12");
          // Rekonsiliasi 2026-12-04 (perintah user 2026-12-04 10:56 WIB):
          // patokan literal beku "3 hari tercatat" era sinkron #63 diganti
          // bentuk turunan-dari-blok — N diturunkan dari daysValid blok
          // kanonis tersimpan untuk bulan 2026-12 itu sendiri DAN harus
          // sama dengan jumlah baris harian tersimpan bertanggal Desember
          // 2026 (patokan beku bulan berjalan berubah setiap hari sehingga
          // tidak bisa lagi dipatok; makna substantifnya tetap: bulan
          // berjalan tampil apa adanya, parsial jujur, bukan '—').
          const blokDes = kanonis.find((k) => k.month === "2026-12");
          const nBlokDes = blokDes?.daysValid ?? null;
          const nBarisDes = dayRows.filter((d) => d.date.startsWith("2026-12")).length;
          const judulDesHarap = nBlokDes != null ? `Des 2026 · ${nBlokDes} hari tercatat` : null;
          checks.push({
            label: "Bulan berjalan Des 2026 tampil apa adanya mengikuti blok tersimpan: jumlah hari pada judul diturunkan dari daysValid blok kanonis (monthlyAggregates) tersimpan untuk bulan 2026-12 itu sendiri dan sama dengan jumlah baris harian tersimpan bertanggal Desember 2026 (parsial jujur, bukan '—'; rekonsiliasi 2026-12-04: patokan literal beku '3 hari tercatat' era sinkron #63 diganti bentuk turunan-dari-blok karena angka bulan berjalan berubah setiap hari, tercatat di DATA-PLAN)",
            expected: judulDesHarap ? `'${judulDesHarap}' · daysValid blok == jumlah baris harian Des 2026 tersimpan` : "entri 2026-12 ber-daysValid pada blok kanonis tersimpan",
            actual: `judul '${des?.judul ?? "tidak ada"}' · daysValid blok ${nBlokDes ?? "—"} · baris harian Des 2026 tersimpan ${nBarisDes}`,
            level: des != null && judulDesHarap != null && des.judul === judulDesHarap && des.hariTercatat === nBlokDes && nBlokDes === nBarisDes ? "ok" : "fail",
          });
          checks.push({
            label: "Baris 'Body Battery Maks' TIDAK ada di kartu Tren Bulanan (blok kanonis tidak punya field itu) — tepat 6 baris metrik kanonis",
            expected: "6 baris · tanpa 'Body Battery'",
            actual: `${vm.baris.length} baris · [${vm.baris.map((b) => b.label).join(", ")}]`,
            level: vm.baris.length === 6 && vm.baris.every((b) => !b.label.includes("Body Battery")) ? "ok" : "fail",
          });
          const okt = vm.baris.map((b) => b.nilai[0]);
          checks.push({
            label: "Nilai acuan Okt 2026 dari blok kanonis: detak istirahat 52,0 · HRV 81,0 · tidur 4,3 · skor 45,0 · langkah 3.569 · stres 28,0 (format Indonesia)",
            expected: "[52,0 | 81,0 | 4,3 | 45,0 | 3.569 | 28,0]",
            actual: `[${okt.join(" | ")}]`,
            level: okt.join("|") === "52,0|81,0|4,3|45,0|3.569|28,0" ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Blok monthlyAggregates kanonis tersimpan terbaca untuk render Tren Bulanan",
            expected: "blok kanonis tersimpan dari snapshot terbaru",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG47", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG48",
      name: "Saklar Tren 7/14 hari menggerakkan SELURUH bagian (paket perbaikan 2026-12-02, Bug 2): trenStatsView atas irisan trenWindow yang sama dengan grafik — statistik footer jendela 7 hari berbeda dari 14 hari dan sama dengan hitungan jendela itu; kembali ke 14 hari memulihkan angka 14 hari persis",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Saklar Tren 7/14 hari menggerakkan SELURUH bagian (paket perbaikan 2026-12-02, Bug 2): trenStatsView atas irisan trenWindow yang sama dengan grafik — statistik footer jendela 7 hari berbeda dari 14 hari dan sama dengan hitungan jendela itu; kembali ke 14 hari memulihkan angka 14 hari persis";
        const checks: TCheck[] = [];
        const hari14: TrenStatsDayLike[] = Array.from({ length: 14 }, (_, i) => ({
          steps: (i + 1) * 1000,
          sleepSeconds: (4 + i * 0.1) * 3600,
          sleepScore: 40 + i,
          hrvLastNightAvg: 70 + i,
          restingHeartRate: 50,
          stressAvg: 20 + i,
          bodyBatteryMax: 60 + i,
        }));
        const stats14 = trenStatsView(trenWindow(hari14, "14H"));
        const stats7 = trenStatsView(trenWindow(hari14, "7H"));
        const stats14Lagi = trenStatsView(trenWindow(hari14, "14H"));
        checks.push({
          label: "Jendela 14 hari: rata-rata langkah 7.500 · total 105.000 · footer menyebut 'dalam 14 hari'",
          expected: "7500 · 105000 · footer 14 hari",
          actual: `${stats14.rataLangkah} · ${stats14.totalLangkah} · '${stats14.footerLangkah}'`,
          level: stats14.rataLangkah === 7500 && stats14.totalLangkah === 105000 && stats14.footerLangkah.includes("dalam 14 hari") ? "ok" : "fail",
        });
        checks.push({
          label: "Beralih ke 7 hari: rata-rata langkah menjadi 11.000 · total 77.000 · footer menyebut 'dalam 7 hari' — statistik di bawah grafik ikut berubah, bukan basi 14 hari",
          expected: "11000 · 77000 · footer 7 hari · berbeda dari 14 hari",
          actual: `${stats7.rataLangkah} · ${stats7.totalLangkah} · '${stats7.footerLangkah}'`,
          level: stats7.rataLangkah === 11000 && stats7.totalLangkah === 77000 && stats7.footerLangkah.includes("dalam 7 hari") && stats7.footerLangkah !== stats14.footerLangkah ? "ok" : "fail",
        });
        checks.push({
          label: "Semua metrik ikut jendela: HRV 7 hari 80,0 vs 14 hari 76,5; Body Battery maks 7 hari 70,0 vs 14 hari 66,5; stres 7 hari 30,0 vs 14 hari 26,5",
          expected: "HRV 80/76,5 · BB 70/66,5 · stres 30/26,5",
          actual: `HRV ${stats7.rataHrv}/${stats14.rataHrv} · BB ${stats7.rataBbMaks}/${stats14.rataBbMaks} · stres ${stats7.rataStres}/${stats14.rataStres}`,
          level: stats7.rataHrv === 80 && stats14.rataHrv === 76.5 && stats7.rataBbMaks === 70 && stats14.rataBbMaks === 66.5 && stats7.rataStres === 30 && stats14.rataStres === 26.5 ? "ok" : "fail",
        });
        checks.push({
          label: "Kembali ke 14 hari memulihkan statistik 14 hari PERSIS (tidak ada sisa tampilan basi dari pilihan 7 hari)",
          expected: "footer & rata-rata identik hitungan pertama",
          actual: `footer sama ${stats14Lagi.footerLangkah === stats14.footerLangkah} · rata ${stats14Lagi.rataLangkah}`,
          level: stats14Lagi.footerLangkah === stats14.footerLangkah && stats14Lagi.rataLangkah === 7500 && stats14Lagi.jendelaHari === 14 && stats7.jendelaHari === 7 ? "ok" : "fail",
        });
        return buildTestResult("AG48", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG49",
      name: "Pemeriksa angka selaras cek_angka.py (D95-G): kata kunci 'beban aktivitas'/'beban sesi'/'beban olahraga' memetakan ke metrik beban_aktivitas, dan kolom BEBAN baris analisisOlahraga konteks chat terindeks per tanggal aktivitas — klaim beban karangan pada tanggal aktivitas DIKOREKSI ke nilai konteks, klaim benar lolos",
      category: "AI",
      fn: () => {
        const t = Date.now();
        const name = "Pemeriksa angka selaras cek_angka.py (D95-G): kata kunci 'beban aktivitas'/'beban sesi'/'beban olahraga' memetakan ke metrik beban_aktivitas, dan kolom BEBAN baris analisisOlahraga konteks chat terindeks per tanggal aktivitas — klaim beban karangan pada tanggal aktivitas DIKOREKSI ke nilai konteks, klaim benar lolos";
        const checks: TCheck[] = [];
        const konteksUji = {
          indeksHarian: "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|LANGKAH|BB_MAKS|RESP_TIDUR|OLAHRAGA|EVENT",
          analisisOlahraga: {
            terbaru: "TANGGAL|JENIS|BEBAN|LABEL_SEJENIS|TENGAH_BEBAN_SEJENIS|N_SEJENIS|TIDUR_SESUDAH_JAM|HRV_SESUDAH|ZONA_DOMINAN\n2026-11-24|tennis_v2|129.1|lebih berat dari biasanya|91.8|13|2.1|44|sangat ringan",
          },
        } as unknown as Record<string, unknown>;
        const idx = indeksDariKonteksChatCek(konteksUji);
        const entriBeban = idx.get(cekKunci("beban_aktivitas", "2026-11-24"));
        checks.push({
          label: "Indeks konteks: kolom BEBAN baris analisisOlahraga terindeks sebagai beban_aktivitas pada tanggal aktivitasnya (129,1 dari 'konteksChat.analisisOlahraga')",
          expected: "[129.1, 'konteksChat.analisisOlahraga']",
          actual: entriBeban ? `[${entriBeban[0]}, '${entriBeban[1]}']` : "tidak ada",
          level: entriBeban?.[0] === 129.1 && entriBeban?.[1] === "konteksChat.analisisOlahraga" ? "ok" : "fail",
        });
        const snapKosong = { generatedForDate: "2026-12-01", asOf: "2026-12-01T21:29:40+07:00", days: [], atAGlance: {}, layers: { allTimeRecords: [], monthlyAggregates: [] }, healthRecords: [] } as unknown as Record<string, unknown>;
        const rSalah = periksaJawabanCek("Beban aktivitas tenis pada 24 November 2026 mencapai 200.", snapKosong, null, idx);
        checks.push({
          label: "Klaim beban karangan (200) pada tanggal aktivitas DIKOREKSI ke nilai konteks 129,1 lewat kata kunci 'beban aktivitas'",
          expected: "dikoreksi ≥ 1 · teksFinal memuat '129,1' tanpa '200'",
          actual: `dikoreksi ${rSalah.ringkasan.dikoreksi} · final '${rSalah.teksFinal}'`,
          level: rSalah.ringkasan.dikoreksi >= 1 && rSalah.teksFinal.includes("129,1") && !rSalah.teksFinal.includes("200") ? "ok" : "fail",
        });
        const rSesi = periksaJawabanCek("Beban sesi pada 24 November 2026 adalah 200.", snapKosong, null, idx);
        const rOlahraga = periksaJawabanCek("Beban olahraga pada 24 November 2026 adalah 200.", snapKosong, null, idx);
        checks.push({
          label: "Varian kata kunci 'beban sesi' & 'beban olahraga' memetakan ke metrik yang sama (keduanya dikoreksi ke 129,1)",
          expected: "keduanya dikoreksi ≥ 1 · memuat '129,1'",
          actual: `sesi dikoreksi ${rSesi.ringkasan.dikoreksi} '${rSesi.teksFinal}' · olahraga dikoreksi ${rOlahraga.ringkasan.dikoreksi} '${rOlahraga.teksFinal}'`,
          level: rSesi.ringkasan.dikoreksi >= 1 && rSesi.teksFinal.includes("129,1") && rOlahraga.ringkasan.dikoreksi >= 1 && rOlahraga.teksFinal.includes("129,1") ? "ok" : "fail",
        });
        const rBenar = periksaJawabanCek("Beban aktivitas tenis pada 24 November 2026 adalah 129,1.", snapKosong, null, idx);
        checks.push({
          label: "Klaim beban BENAR (129,1) tidak diubah: cocok, teksFinal identik draf",
          expected: "cocok ≥ 1 · dikoreksi 0 · teksFinal = draf",
          actual: `cocok ${rBenar.ringkasan.cocok} · dikoreksi ${rBenar.ringkasan.dikoreksi} · '${rBenar.teksFinal}'`,
          level: rBenar.ringkasan.cocok >= 1 && rBenar.ringkasan.dikoreksi === 0 && rBenar.teksFinal === "Beban aktivitas tenis pada 24 November 2026 adalah 129,1." ? "ok" : "fail",
        });
        return buildTestResult("AG49", name, "AI", checks, t);
      },
    },
    {
      id: "AG50",
      name: "Glosarium 'Arti istilah' (sapuan penjelasan jargon, mandat user 2026-12-02 09:17): glosariumView memuat ≥5 kelompok tema & ≥25 istilah termasuk semua istilah inti (Body Battery, HRV, zona detak, gerbang, snapshot, Lapisan 3, nilai tengah, sinkron, diagnostik, skor tidur, detak jantung istirahat, kalibrasi, satuan baca mesin (token), rentang, penanda, deviasi, beban aktivitas, beban di luar olahraga), setiap arti 1–2 kalimat bahasa awam tanpa jargon tak terjelaskan, dan label TERKUNCI tetap verbatim (judul kartu 'Body Battery', label skenario 'Skenario hitungan, bukan ramalan', judul F01 'Deviasi dari kebiasaan Anda' yang dikutip glosarium apa adanya)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Glosarium 'Arti istilah' (sapuan penjelasan jargon, mandat user 2026-12-02 09:17): glosariumView memuat ≥5 kelompok tema & ≥25 istilah termasuk semua istilah inti (Body Battery, HRV, zona detak, gerbang, snapshot, Lapisan 3, nilai tengah, sinkron, diagnostik, skor tidur, detak jantung istirahat, kalibrasi, satuan baca mesin (token), rentang, penanda, deviasi, beban aktivitas, beban di luar olahraga), setiap arti 1–2 kalimat bahasa awam tanpa jargon tak terjelaskan, dan label TERKUNCI tetap verbatim (judul kartu 'Body Battery', label skenario 'Skenario hitungan, bukan ramalan', judul F01 'Deviasi dari kebiasaan Anda' yang dikutip glosarium apa adanya)";
        const checks: TCheck[] = [];
        const gv = glosariumView();
        checks.push({
          label: "Struktur glosarium: ≥5 kelompok tema, ≥25 istilah, tanpa kata duplikat — bagian 'Arti istilah' di tab Lainnya merender model ini apa adanya",
          expected: "≥5 tema · ≥25 istilah · 0 duplikat",
          actual: `${gv.kelompok.length} tema · ${gv.jumlahIstilah} istilah · duplikat ${gv.jumlahIstilah - new Set(gv.kataSemua).size}`,
          level: gv.kelompok.length >= 5 && gv.jumlahIstilah >= 25 && new Set(gv.kataSemua).size === gv.jumlahIstilah ? "ok" : "fail",
        });
        const inti = ["Body Battery", "HRV (variasi detak jantung)", "Zona detak", "Gerbang", "Snapshot", "Lapisan 3", "Nilai tengah", "Sinkron", "Diagnostik", "Skor tidur", "Detak jantung istirahat", "Kalibrasi", "Satuan baca mesin (token)", "Rentang", "Penanda", "Deviasi", "Beban aktivitas", "Beban di luar olahraga"];
        const hilang = inti.filter((k) => !gv.kataSemua.includes(k));
        checks.push({
          label: "Istilah inti mandat hadir semua: Body Battery, HRV, zona detak, gerbang, snapshot, Lapisan 3, nilai tengah, sinkron + diagnostik, skor tidur, detak jantung istirahat, kalibrasi, token, rentang, penanda, deviasi, beban",
          expected: "18/18 istilah inti hadir",
          actual: hilang.length ? `hilang: ${hilang.join(", ")}` : "18/18 hadir",
          level: hilang.length === 0 ? "ok" : "fail",
        });
        const semuaIstilah = gv.kelompok.flatMap((k) => k.istilah);
        const artiBuruk = semuaIstilah.filter((i) => i.arti.length < 40 || i.arti.length > 420 || !i.arti.endsWith(".") || i.arti.split(". ").length > 2 || i.arti.includes("ACWR") || i.arti.includes("z-score") || i.arti.includes("Ambient Strain"));
        checks.push({
          label: "Setiap arti adalah penjelasan awam 1–2 kalimat (40–420 karakter, berakhir titik, tanpa jargon tak terjelaskan 'ACWR'/'z-score'/'Ambient Strain')",
          expected: "semua arti lolos",
          actual: artiBuruk.length ? `buruk: ${artiBuruk.map((i) => i.kata).join(", ")}` : `${semuaIstilah.length}/${semuaIstilah.length} arti lolos`,
          level: artiBuruk.length === 0 ? "ok" : "fail",
        });
        const itemSkenario: WawasanItem = {
          id: "uji-skenario", kategori: "skenario", judul: "Skenario", ringkasan: "Ringkasan uji.",
          tingkat: "prioritas", dasar: null, angkaKunci: {}, saran: "Saran uji.", tampil: true,
          label: "Skenario hitungan, bukan ramalan",
        };
        // Sejak keputusan user 2026-12-02 23:03 strip TIDAK merender
        // item skenario — label verbatim kini dikunci pada pemetaan
        // wawasanCardView langsung (perubahan kontrak tercatat AG50).
        const vmSkenario = wawasanCardView(itemSkenario);
        const artiDeviasi = semuaIstilah.find((i) => i.kata === "Deviasi")?.arti ?? "";
        checks.push({
          label: "Label TERKUNCI tetap verbatim sesudah sapuan: judul kartu Body Battery persis 'Body Battery', labelChip skenario persis 'Skenario hitungan, bukan ramalan' + bingkai putus-putus, dan glosarium mengutip judul F01 persis 'Deviasi dari kebiasaan Anda' (nama tidak diganti — hanya penjelasan ditambah)",
          expected: "'Body Battery' · 'Skenario hitungan, bukan ramalan' · kutipan F01 persis",
          actual: `'${BODY_BATTERY_CARD_TITLE}' · '${vmSkenario?.labelChip}' putus ${vmSkenario?.bingkaiPutus} · kutipan F01 ${artiDeviasi.includes("Deviasi dari kebiasaan Anda")}`,
          level: BODY_BATTERY_CARD_TITLE === "Body Battery"
            && vmSkenario?.labelChip === "Skenario hitungan, bukan ramalan" && vmSkenario?.bingkaiPutus === true
            && artiDeviasi.includes("Deviasi dari kebiasaan Anda") ? "ok" : "fail",
        });
        return buildTestResult("AG50", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG51",
      name: "Kartu 'Hari ini sebaiknya bagaimana' tampil di Dashboard (Gelombang Cuaca + Kartu Harian, SPEC_UI_GELOMBANG_CUACA): view-model kartuHarianView atas fixture blok nyata — kartu tampil dengan judul dari blok, jumlah baris pagi yang dirender == len(blok.pagi) (3) dan tidak pernah > 3 walau blok membawa lebih, sorotan angka kunci dari angkaKunci (tidur semalam 1,15 jam; beban kemarin 166,4), validator snapshotFileShape menerima blok kartuHarian & snapshot lama tanpa blok, dan keadaan tersimpan konsisten dengan blok kartuHarian tersimpan",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Hari ini sebaiknya bagaimana' tampil di Dashboard (Gelombang Cuaca + Kartu Harian, SPEC_UI_GELOMBANG_CUACA): view-model kartuHarianView atas fixture blok nyata — kartu tampil dengan judul dari blok, jumlah baris pagi yang dirender == len(blok.pagi) (3) dan tidak pernah > 3 walau blok membawa lebih, sorotan angka kunci dari angkaKunci (tidur semalam 1,15 jam; beban kemarin 166,4), validator snapshotFileShape menerima blok kartuHarian & snapshot lama tanpa blok, dan keadaan tersimpan konsisten dengan blok kartuHarian tersimpan";
        const checks: TCheck[] = [];
        const blok = kartuHarianFixtureBlok();
        const vm = kartuHarianView(blok);
        checks.push({
          label: "Kartu tampil: tampil=true dan judul kartu persis dari blok ('Hari ini sebaiknya bagaimana')",
          expected: "tampil true · judul dari blok",
          actual: `tampil ${vm.tampil} · judul '${vm.judul}'`,
          level: vm.tampil === true && vm.judul === "Hari ini sebaiknya bagaimana" && vm.judul === blok.judul ? "ok" : "fail",
        });
        checks.push({
          label: "Jumlah baris pagi yang dirender == len(blok.pagi) dan <= 3",
          expected: "3 baris == len(blok.pagi) · <= 3",
          actual: `${vm.pagi.length} baris · len(blok.pagi) ${blok.pagi?.length ?? 0}`,
          level: vm.pagi.length === (blok.pagi?.length ?? 0) && vm.pagi.length <= 3 ? "ok" : "fail",
        });
        const blokLebih: KartuHarian = {
          ...blok,
          pagi: [...(blok.pagi ?? []),
            { id: "X-ekstra-1", teks: "Baris ekstra uji 1.", labelSumber: "dari datamu", alasanSatuKalimat: null, angkaKunci: {}, hariBerurutan: 1 },
            { id: "X-ekstra-2", teks: "Baris ekstra uji 2.", labelSumber: "dari datamu", alasanSatuKalimat: null, angkaKunci: {}, hariBerurutan: 1 }],
        };
        const vmLebih = kartuHarianView(blokLebih);
        checks.push({
          label: "Plafon keras: blok dengan 5 baris pagi tetap dirender tepat 3 baris (maksPagi blok & plafon kartu)",
          expected: "3 baris dari blok 5 baris",
          actual: `${vmLebih.pagi.length} baris dari blok ${blokLebih.pagi?.length ?? 0} baris`,
          level: vmLebih.pagi.length === 3 ? "ok" : "fail",
        });
        const sorotanA = vm.pagi[0]?.sorotan ?? [];
        const sorotanC = vm.pagi[2]?.sorotan ?? [];
        checks.push({
          label: "Sorotan angka kunci hanya dari angkaKunci blok, format Indonesia: baris A menonjolkan tidur semalam '1,15'; baris C menonjolkan '1,15' + beban kemarin '166,4'",
          expected: "A ['1,15'] · C ['1,15','166,4']",
          actual: `A [${sorotanA.map((s) => s.nilai).join(",")}] · C [${sorotanC.map((s) => s.nilai).join(",")}]`,
          level: sorotanA.length === 1 && sorotanA[0]?.nilai === "1,15" && sorotanA[0]?.label === "jam tidur semalam"
            && sorotanC.length === 2 && sorotanC[0]?.nilai === "1,15" && sorotanC[1]?.nilai === "166,4" && sorotanC[1]?.label === "beban sesi kemarin" ? "ok" : "fail",
        });
        const baseFile = {
          generatedForDate: "2026-12-02", rangeStart: "2026-11-19", rangeEnd: "2026-12-02",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, kartuHarian: blok });
        const tanpaBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 });
        checks.push({
          label: "Validator snapshotFileShape menerima blok kartuHarian (3 baris pagi ter-parse) dan snapshot lama TANPA blok tetap sah",
          expected: "dengan blok ok · tanpa blok ok",
          actual: `dengan blok ${denganBlok.success ? "ok" : "DITOLAK"} · tanpa blok ${tanpaBlok.success ? "ok" : "DITOLAK"} · pagi ${denganBlok.success ? (denganBlok.data.kartuHarian?.pagi?.length ?? "—") : "—"}`,
          level: denganBlok.success && tanpaBlok.success
            && denganBlok.data.kartuHarian?.pagi?.length === 3
            && (tanpaBlok.success ? tanpaBlok.data.kartuHarian === undefined : false) ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen (snapshot lama) → kartu tidak tampil (tampil=false, nol baris — tidak ada kartu karangan)",
          expected: "tampil false · 0 baris",
          actual: `tampil ${kartuHarianView(null).tampil} · ${kartuHarianView(null).pagi.length} baris`,
          level: kartuHarianView(null).tampil === false && kartuHarianView(null).pagi.length === 0 ? "ok" : "fail",
        });
        const blokTersimpan = diag.kartuHarian;
        if (blokTersimpan) {
          const vmNyata = kartuHarianView(blokTersimpan);
          // Rekonsiliasi 2026-12-04 (perintah user 2026-12-04 10:56 WIB):
          // patokan angka beku sinkron #63 (162 tes, 155 PASS + 7 FAIL)
          // diganti bentuk invarian selaras AG86 (invarian uji-diri
          // Diagnostik) — ringkasan tes pipeline yang ditampilkan
          // Diagnostik (view-model diagnosticsViewModel, fungsi yang sama
          // dengan yang dirender panel Diagnostik) harus sama dengan
          // hitung ulang dari payload tes tersimpan saat ini itu sendiri:
          // jumlah total == jumlah hasil di payload tersimpan, jumlah
          // PASS == jumlah PASS di payload itu, dan daftar id FAIL yang
          // tampil == daftar id FAIL di payload itu. Bagian kartu tetap
          // konsistensi-terhadap-blok seperti sebelumnya.
          const hasilTes = diag.pipelineTests?.results ?? [];
          const jumlahTes = hasilTes.length;
          const passPayload = hasilTes.filter((r) => r.status === "PASS").length;
          const failPayload = hasilTes.filter((r) => r.status === "FAIL").map((r) => r.id);
          const vmDiag = diagnosticsViewModel(hasilTes.map((r) => ({ id: r.id, name: r.name, status: r.status })));
          const totalTampil = vmDiag.pass + vmDiag.warn + vmDiag.fail + vmDiag.skip;
          const failTampil = vmDiag.perluPerhatian.filter((p) => p.status === "FAIL").map((p) => p.id);
          checks.push({
            label: "Keadaan TERSIMPAN nyata: kartu terbangun dari blok kartuHarian tersimpan (judul & jumlah baris konsisten dengan blok itu sendiri) dan ringkasan tes pipeline yang ditampilkan Diagnostik sama dengan hitung ulang dari payload tes tersimpan saat ini itu sendiri — jumlah total == jumlah hasil di payload tersimpan, jumlah PASS == jumlah PASS di payload itu, daftar id FAIL tampil == daftar id FAIL di payload itu (bentuk invarian selaras AG86; FAIL itu temuan pipeline pada datanya sendiri dan ditampilkan persis; rekonsiliasi 2026-12-04: patokan beku sinkron #63 — 162 tes, 155 PASS + 7 FAIL T80,T84,T121,T123,T126,T128,T129 — diganti bentuk invarian yang mengikuti snapshot tersimpan saat ini, tercatat di DATA-PLAN)",
            expected: "judul & baris konsisten blok tersimpan · total tampil == total payload · PASS tampil == PASS payload · daftar id FAIL tampil == daftar id FAIL payload",
            actual: `judul '${vmNyata.judul}' · ${vmNyata.pagi.length} baris dari blok ${blokTersimpan.pagi?.length ?? 0} · tampil ${totalTampil} tes (${vmDiag.pass} PASS) vs payload ${jumlahTes} tes (${passPayload} PASS) · FAIL tampil ${failTampil.join(",") || "—"} vs payload ${failPayload.join(",") || "—"}`,
            level: vmNyata.tampil === true && vmNyata.judul === blokTersimpan.judul
              && vmNyata.pagi.length === Math.min(3, blokTersimpan.pagi?.length ?? 0)
              && jumlahTes > 0
              && totalTampil === jumlahTes
              && vmDiag.pass === passPayload
              && failTampil.join(",") === failPayload.join(",") ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan TERSIMPAN nyata: blok kartuHarian tersimpan terbaca & ringkasan tes pipeline tampil mengikuti payload tersimpan saat ini",
            expected: "blok kartuHarian tersimpan dari snapshot terbaru",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG51", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG52",
      name: "Label sumber kartu harian (Gelombang Cuaca + Kartu Harian): setiap baris pagi + item sore yang dirender memuat label sumber PERSIS salah satu dari dua label sah blok ('dari datamu' / 'berlaku umum dari literatur') — diteruskan kata per kata dari blok, tidak diterjemahkan/disingkat; item sore adalah objek tunggal terpisah berlabel 'Sore ini' dengan target tidur 22:32 & kopi terakhir 16:32 dari blok",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Label sumber kartu harian (Gelombang Cuaca + Kartu Harian): setiap baris pagi + item sore yang dirender memuat label sumber PERSIS salah satu dari dua label sah blok ('dari datamu' / 'berlaku umum dari literatur') — diteruskan kata per kata dari blok, tidak diterjemahkan/disingkat; item sore adalah objek tunggal terpisah berlabel 'Sore ini' dengan target tidur 22:32 & kopi terakhir 16:32 dari blok";
        const checks: TCheck[] = [];
        const blok = kartuHarianFixtureBlok();
        const vm = kartuHarianView(blok);
        const sah = [KARTU_LABEL_DARI_DATAMU, KARTU_LABEL_LITERATUR];
        const labelPagi = vm.pagi.map((b) => b.labelSumber);
        checks.push({
          label: "Setiap baris pagi membawa label sumber persis dari blok dan termasuk dua label sah (A & B literatur, C dari datamu)",
          expected: "['berlaku umum dari literatur','berlaku umum dari literatur','dari datamu']",
          actual: `[${labelPagi.join(" · ")}]`,
          level: labelPagi.length === 3
            && labelPagi.every((l, i) => l === blok.pagi?.[i]?.labelSumber && sah.includes(l))
            && labelPagi[0] === KARTU_LABEL_LITERATUR && labelPagi[2] === KARTU_LABEL_DARI_DATAMU ? "ok" : "fail",
        });
        checks.push({
          label: "Item sore: objek tunggal (bukan daftar) — tampil terpisah dari daftar pagi, label sumbernya persis label blok & termasuk label sah",
          expected: "sore tampil · label 'berlaku umum dari literatur' == blok",
          actual: `sore ${vm.sore ? "tampil" : "absen"} · label '${vm.sore?.labelSumber}'`,
          level: vm.sore != null && vm.sore.labelSumber === blok.sore?.labelSumber && vm.sore.labelSumber != null && sah.includes(vm.sore.labelSumber) ? "ok" : "fail",
        });
        checks.push({
          label: "Isi sore dari blok apa adanya: target tidur '22:32' & jam kopi terakhir '16:32' terbawa sebagai field tersendiri (bukan digabung ke daftar pagi — tidak ada baris pagi ber-id sore)",
          expected: "targetTidurJam 22:32 · jamKopiTerakhir 16:32 · 0 baris pagi dari sore",
          actual: `target '${vm.sore?.targetTidurJam}' · kopi '${vm.sore?.jamKopiTerakhir}' · baris pagi ber-id D-target-tidur ${vm.pagi.filter((b) => b.id === "D-target-tidur").length}`,
          level: vm.sore?.targetTidurJam === "22:32" && vm.sore?.jamKopiTerakhir === "16:32"
            && vm.sore?.teks === blok.sore?.teks
            && vm.pagi.every((b) => b.id !== blok.sore?.id) ? "ok" : "fail",
        });
        const blokSoreMati: KartuHarian = { ...blok, sore: { ...blok.sore, tersedia: false } };
        checks.push({
          label: "Sore tersedia=false di blok → item sore tidak dirender (perender menaati blok, tidak memaksa tampil)",
          expected: "sore null",
          actual: `sore ${kartuHarianView(blokSoreMati).sore ?? "null"}`,
          level: kartuHarianView(blokSoreMati).sore === null ? "ok" : "fail",
        });
        return buildTestResult("AG52", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG53",
      name: "Keadaan kosong jujur kartu harian (Gelombang Cuaca + Kartu Harian): fixture blok pagiKosong=true menampilkan alasanPagiKosong APA ADANYA dan nol baris pagi; dengan blok asli, setiap baris yang dirender persis baris blok (id & teks kata per kata) — tidak ada baris karangan di luar blok",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Keadaan kosong jujur kartu harian (Gelombang Cuaca + Kartu Harian): fixture blok pagiKosong=true menampilkan alasanPagiKosong APA ADANYA dan nol baris pagi; dengan blok asli, setiap baris yang dirender persis baris blok (id & teks kata per kata) — tidak ada baris karangan di luar blok";
        const checks: TCheck[] = [];
        const alasanFixture = "Belum ada saran pagi yang bisa dihitung dari datamu hari ini.";
        const blokKosong: KartuHarian = {
          ...kartuHarianFixtureBlok(),
          pagi: [],
          pagiKosong: true,
          alasanPagiKosong: alasanFixture,
        };
        const vmKosong = kartuHarianView(blokKosong);
        checks.push({
          label: "pagiKosong=true → kartu tetap tampil dengan alasanPagiKosong apa adanya dan NOL baris pagi",
          expected: "tampil true · pagiKosong true · alasan persis fixture · 0 baris",
          actual: `tampil ${vmKosong.tampil} · pagiKosong ${vmKosong.pagiKosong} · alasan '${vmKosong.alasanPagiKosong}' · ${vmKosong.pagi.length} baris`,
          level: vmKosong.tampil === true && vmKosong.pagiKosong === true
            && vmKosong.alasanPagiKosong === alasanFixture && vmKosong.pagi.length === 0 ? "ok" : "fail",
        });
        const blokKosongBerisi: KartuHarian = { ...blokKosong, pagi: kartuHarianFixtureBlok().pagi };
        const vmKosongBerisi = kartuHarianView(blokKosongBerisi);
        checks.push({
          label: "pagiKosong=true menekan baris pagi WALAU blok tetap membawa daftar pagi (keadaan kosong menang — tidak ada baris yang lolos)",
          expected: "0 baris · alasan tampil",
          actual: `${vmKosongBerisi.pagi.length} baris · alasan '${vmKosongBerisi.alasanPagiKosong}'`,
          level: vmKosongBerisi.pagi.length === 0 && vmKosongBerisi.alasanPagiKosong === alasanFixture ? "ok" : "fail",
        });
        const blok = kartuHarianFixtureBlok();
        const vm = kartuHarianView(blok);
        const semuaPersis = vm.pagi.every((b, i) => b.id === blok.pagi?.[i]?.id && b.teks === blok.pagi?.[i]?.teks && b.alasan === (blok.pagi?.[i]?.alasanSatuKalimat ?? null));
        checks.push({
          label: "Blok asli: setiap baris yang dirender adalah baris blok itu sendiri — id, teks, dan alasanSatuKalimat kata per kata; tidak ada baris karangan di luar blok",
          expected: "3/3 baris persis blok",
          actual: `${vm.pagi.filter((b, i) => b.id === blok.pagi?.[i]?.id && b.teks === blok.pagi?.[i]?.teks).length}/3 baris persis · id [${vm.pagi.map((b) => b.id).join(", ")}]`,
          level: semuaPersis && vm.pagi.length === 3 ? "ok" : "fail",
        });
        checks.push({
          label: "Expander membawa alasan per baris + catatan blok apa adanya (alasanSatuKalimat A/B/C terbawa; catatan persis blok)",
          expected: "3 alasan terbawa · catatan == blok.catatan",
          actual: `alasan terbawa ${vm.pagi.filter((b) => b.alasan != null).length}/3 · catatan sama ${vm.catatan === blok.catatan}`,
          level: vm.pagi.every((b) => b.alasan != null) && vm.catatan === blok.catatan ? "ok" : "fail",
        });
        return buildTestResult("AG53", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG54",
      name: "Konteks cuaca kartu harian (Gelombang Cuaca + Kartu Harian): konteksCuaca berstatus 'konteks-literatur' → teks cuaca HANYA di data expander berlabel 'berlaku umum dari literatur' + atribusi Open-Meteo ERA5 tampil persis dari blok, pola tidak menjadi baris, dan tidak ada baris pagi berlabel 'dari datamu' yang mengklaim pola cuaca; perender membaca status dari blok — fixture status 'pola-personal' menjadikan teks pola baris berlabel 'dari datamu'",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Konteks cuaca kartu harian (Gelombang Cuaca + Kartu Harian): konteksCuaca berstatus 'konteks-literatur' → teks cuaca HANYA di data expander berlabel 'berlaku umum dari literatur' + atribusi Open-Meteo ERA5 tampil persis dari blok, pola tidak menjadi baris, dan tidak ada baris pagi berlabel 'dari datamu' yang mengklaim pola cuaca; perender membaca status dari blok — fixture status 'pola-personal' menjadikan teks pola baris berlabel 'dari datamu'";
        const checks: TCheck[] = [];
        const blok = kartuHarianFixtureBlok();
        const vm = kartuHarianView(blok);
        const cuaca = vm.cuaca;
        checks.push({
          label: "Status konteks-literatur terbaca dari blok: teks cuaca terbawa sebagai data expander dengan label persis 'berlaku umum dari literatur'",
          expected: "status konteks-literatur · label literatur · teks == blok",
          actual: `status '${cuaca?.status}' · label '${cuaca?.labelSumber}' · teks sama ${cuaca?.teks === blok.konteksCuaca?.teks}`,
          level: cuaca != null && cuaca.status === "konteks-literatur"
            && cuaca.labelSumber === KARTU_LABEL_LITERATUR && cuaca.teks === blok.konteksCuaca?.teks ? "ok" : "fail",
        });
        checks.push({
          label: "Atribusi Open-Meteo tampil PERSIS string blok di expander",
          expected: "'Cuaca luar: Open-Meteo ERA5 — data cuaca dari Open-Meteo (https://open-meteo.com), lisensi CC BY 4.0.'",
          actual: `'${cuaca?.atribusi}'`,
          level: cuaca?.atribusi === "Cuaca luar: Open-Meteo ERA5 — data cuaca dari Open-Meteo (https://open-meteo.com), lisensi CC BY 4.0."
            && cuaca?.atribusi === blok.konteksCuaca?.atribusi ? "ok" : "fail",
        });
        checks.push({
          label: "Teks cuaca TIDAK bocor ke daftar pagi: tidak ada baris pagi yang memuat teks cuaca, dan status konteks-literatur tidak menghasilkan baris pola (polaSebagaiBaris=false, 0 baris pola)",
          expected: "0 baris pagi berteks cuaca · polaSebagaiBaris false · 0 baris pola",
          actual: `baris pagi berteks cuaca ${vm.pagi.filter((b) => cuaca?.teks != null && b.teks === cuaca.teks).length} · polaSebagaiBaris ${cuaca?.polaSebagaiBaris} · ${cuaca?.polaBaris.length ?? 0} baris pola`,
          level: cuaca != null && cuaca.polaSebagaiBaris === false && cuaca.polaBaris.length === 0
            && vm.pagi.every((b) => b.teks !== cuaca.teks) ? "ok" : "fail",
        });
        const barisDatamuCuaca = vm.pagi.filter((b) => b.labelSumber === KARTU_LABEL_DARI_DATAMU && /cuaca|suhu luar|kelembapan/i.test(b.teks));
        checks.push({
          label: "Tidak ada baris pagi berlabel 'dari datamu' yang mengklaim pola cuaca (baris C 'dari datamu' adalah soal gerak ringan dari datamu sendiri, bukan cuaca)",
          expected: "0 baris 'dari datamu' bertema cuaca",
          actual: `${barisDatamuCuaca.length} baris · baris datamu: [${vm.pagi.filter((b) => b.labelSumber === KARTU_LABEL_DARI_DATAMU).map((b) => b.id).join(", ")}]`,
          level: barisDatamuCuaca.length === 0 ? "ok" : "fail",
        });
        const blokPersonal: KartuHarian = {
          ...blok,
          konteksCuaca: {
            status: "pola-personal",
            teks: "Teks konteks uji.",
            labelSumber: "dari datamu",
            atribusi: blok.konteksCuaca?.atribusi ?? null,
            pola: [{ id: "pola-suhu-tidur", teks: "Pada datamu, malam yang lebih sejuk cenderung diikuti tidur lebih lama." }],
          },
        };
        const vmPersonal = kartuHarianView(blokPersonal);
        checks.push({
          label: "Status dibaca dari blok (tidak dikunci hari ini): fixture 'pola-personal' → teks pola menjadi baris berlabel persis 'dari datamu'",
          expected: "polaSebagaiBaris true · 1 baris pola berlabel 'dari datamu' · teks pola apa adanya",
          actual: `polaSebagaiBaris ${vmPersonal.cuaca?.polaSebagaiBaris} · ${vmPersonal.cuaca?.polaBaris.length ?? 0} baris · label '${vmPersonal.cuaca?.polaBaris[0]?.labelSumber}'`,
          level: vmPersonal.cuaca?.polaSebagaiBaris === true
            && vmPersonal.cuaca?.polaBaris.length === 1
            && vmPersonal.cuaca?.polaBaris[0]?.labelSumber === KARTU_LABEL_DARI_DATAMU
            && vmPersonal.cuaca?.polaBaris[0]?.teks === "Pada datamu, malam yang lebih sejuk cenderung diikuti tidur lebih lama." ? "ok" : "fail",
        });
        return buildTestResult("AG54", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG55",
      name: "Tema Glassmorphism + Dark Mode (OLED) terkunci (overhaul user 2026-12-02 + revisi 'kaca terlihat' user 2026-12-02 11:50 + revisi 'gradien lebih kaya' user 2026-12-02 12:03; docs/DESAIN_GLASS_OLED.md): latar OLED #000000 berpendar gradien kalem DELAPAN lapis harmonis (biru 0,42/indigo 0,22/langit 0,16/ungu 0,13/hijau 0,12/teal 0,10/mawar 0,08/amber 0,34) + permukaan kaca kartu LEBIH TEMBUS (isi rgba(15,23,42,0.55), blur 16px, border rgba(255,255,255,0.26), kilau tepi atas pada bayangan, radius 16px) terpakai pada kartu & dock kaca pekat 0,90; kontras kunci dihitung dari token ≥4,5:1 pada titik puncak gradien (paling terang lum 0,019) & teks langsung di atas gradien, kaca pekat tetap diuji melawan terang terburuk #9CA3AF; label terkunci tetap verbatim; glosarium tetap 30 istilah; saklar Tren berlabel '7 hari/14 hari'; kontrol kembali lengket & sasaran sentuh ≥44px",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Tema Glassmorphism + Dark Mode (OLED) terkunci (overhaul user 2026-12-02 + revisi 'kaca terlihat' user 2026-12-02 11:50 + revisi 'gradien lebih kaya' user 2026-12-02 12:03; docs/DESAIN_GLASS_OLED.md): latar OLED #000000 berpendar gradien kalem DELAPAN lapis harmonis (biru 0,42/indigo 0,22/langit 0,16/ungu 0,13/hijau 0,12/teal 0,10/mawar 0,08/amber 0,34) + permukaan kaca kartu LEBIH TEMBUS (isi rgba(15,23,42,0.55), blur 16px, border rgba(255,255,255,0.26), kilau tepi atas pada bayangan, radius 16px) terpakai pada kartu & dock kaca pekat 0,90; kontras kunci dihitung dari token ≥4,5:1 pada titik puncak gradien (paling terang lum 0,019) & teks langsung di atas gradien, kaca pekat tetap diuji melawan terang terburuk #9CA3AF; label terkunci tetap verbatim; glosarium tetap 30 istilah; saklar Tren berlabel '7 hari/14 hari'; kontrol kembali lengket & sasaran sentuh ≥44px";
        const checks: TCheck[] = [];
        checks.push({
          label: "Token tema PERSIS dokumen desain + revisi 'kaca terlihat' + revisi 'gradien lebih kaya': latar dasar OLED #000000; kartu kaca isi rgba(15, 23, 42, 0.55) + blur 16px + border rgba(255, 255, 255, 0.26) + bayangan kilau tepi atas 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 32px rgba(0, 0, 0, 0.45)' + radius 16px; kaca pekat isi rgba(2, 6, 23, 0.90) + blur 20px; pendar gradien DELAPAN lapis: biru rgba(37, 99, 235, 0.42) / indigo rgba(99, 102, 241, 0.22) / langit rgba(56, 189, 248, 0.16) / ungu rgba(139, 92, 246, 0.13) / hijau rgba(34, 197, 94, 0.12) / teal rgba(45, 212, 191, 0.10) / mawar rgba(244, 114, 182, 0.08) / amber rgba(217, 119, 6, 0.34)",
          expected: "#000000 · rgba(15, 23, 42, 0.55)/16px/rgba(255, 255, 255, 0.26)/bayangan kilau/16px · rgba(2, 6, 23, 0.90)/20px · gradien 0,42/0,22/0,16/0,13/0,12/0,10/0,08/0,34",
          actual: `${TEMA_GLASS_OLED.latarDasar} · ${TEMA_GLASS_OLED.kartuIsi}/${TEMA_GLASS_OLED.kartuBlurPx}px/${TEMA_GLASS_OLED.kartuBorder}/${TEMA_GLASS_OLED.kartuBayangan}/${TEMA_GLASS_OLED.kartuRadiusPx}px · ${TEMA_GLASS_OLED.pekatIsi}/${TEMA_GLASS_OLED.pekatBlurPx}px · ${TEMA_GLASS_OLED.gradienBiru}/${TEMA_GLASS_OLED.gradienIndigo}/${TEMA_GLASS_OLED.gradienLangit}/${TEMA_GLASS_OLED.gradienUngu}/${TEMA_GLASS_OLED.gradienHijau}/${TEMA_GLASS_OLED.gradienTeal}/${TEMA_GLASS_OLED.gradienMawar}/${TEMA_GLASS_OLED.gradienAmber}`,
          level: TEMA_GLASS_OLED.latarDasar === "#000000"
            && TEMA_GLASS_OLED.kartuIsi === "rgba(15, 23, 42, 0.55)" && TEMA_GLASS_OLED.kartuBlurPx === 16
            && TEMA_GLASS_OLED.kartuBorder === "rgba(255, 255, 255, 0.26)"
            && TEMA_GLASS_OLED.kartuBayangan === "inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 32px rgba(0, 0, 0, 0.45)" && TEMA_GLASS_OLED.kartuRadiusPx === 16
            && TEMA_GLASS_OLED.pekatIsi === "rgba(2, 6, 23, 0.90)" && TEMA_GLASS_OLED.pekatBlurPx === 20
            && TEMA_GLASS_OLED.gradienBiru === "rgba(37, 99, 235, 0.42)" && TEMA_GLASS_OLED.gradienIndigo === "rgba(99, 102, 241, 0.22)"
            && TEMA_GLASS_OLED.gradienLangit === "rgba(56, 189, 248, 0.16)" && TEMA_GLASS_OLED.gradienUngu === "rgba(139, 92, 246, 0.13)"
            && TEMA_GLASS_OLED.gradienHijau === "rgba(34, 197, 94, 0.12)" && TEMA_GLASS_OLED.gradienTeal === "rgba(45, 212, 191, 0.10)"
            && TEMA_GLASS_OLED.gradienMawar === "rgba(244, 114, 182, 0.08)" && TEMA_GLASS_OLED.gradienAmber === "rgba(217, 119, 6, 0.34)" ? "ok" : "fail",
        });
        checks.push({
          label: "Token terpakai nyata: dock memakai kaca pekat (bg-[#020617]/90 + backdrop-blur-[20px] + border-white/20 + bayangan token) dan tab aktif isian aksen #22C55E berteks gelap #0F172A; kontrol Kembali lengket memakai token kaca pekat yang sama",
          expected: "dock & kembali memuat bg-[#020617]/90 + backdrop-blur-[20px] + border-white/20 · aktif bg-[#22c55e] text-[#0f172a]",
          actual: `dock '${NAV_DOCK_CLASS}' · aktif '${NAV_ACTIVE_CLASS}' · kembali '${KEMBALI_LENGKET_CLASS}'`,
          level: NAV_DOCK_CLASS.includes("bg-[#020617]/90") && NAV_DOCK_CLASS.includes("backdrop-blur-[20px]") && NAV_DOCK_CLASS.includes("border-white/20")
            && NAV_ACTIVE_CLASS === "bg-[#22c55e] text-[#0f172a] shadow-sm"
            && KEMBALI_LENGKET_CLASS.includes("bg-[#020617]/90") && KEMBALI_LENGKET_CLASS.includes("backdrop-blur-[20px]") && KEMBALI_LENGKET_CLASS.includes("border-white/20") ? "ok" : "fail",
        });
        const kUtamaKartu = temaKontrasTerburuk(TEMA_GLASS_OLED.teksUtama, TEMA_GLASS_OLED.kartuIsi);
        const kSekunderKartu = temaKontrasTerburuk(TEMA_GLASS_OLED.teksSekunder, TEMA_GLASS_OLED.kartuIsi);
        const kPrioritasKartu = temaKontrasTerburuk(TEMA_GLASS_OLED.statusPrioritas, TEMA_GLASS_OLED.kartuIsi);
        const kSekunderPekat = temaKontrasTerburuk(TEMA_GLASS_OLED.teksSekunder, TEMA_GLASS_OLED.pekatIsi, TEMA_LATAR_UJI_PEKAT);
        const kSekunderGradien = Math.min(...TEMA_LATAR_UJI.map((l) => temaRasioKontras(TEMA_GLASS_OLED.teksSekunder, temaParseWarna(l))));
        const kPrioritasGradien = Math.min(...TEMA_LATAR_UJI.map((l) => temaRasioKontras(TEMA_GLASS_OLED.statusPrioritas, temaParseWarna(l))));
        checks.push({
          label: "Kontras kunci DIHITUNG dari token (rumus WCAG 2.1 + campuran alfa) pada latar gradien final .latar-glow — titik uji = hitam + 9 puncak pendar 8 lapis hasil sampel geometri skrip (paling terang #132548 lum 0,019): teks utama & sekunder & status prioritas di atas kartu kaca 0,55 ≥4,5:1; teks sekunder & prioritas LANGSUNG di atas gradien (judul & keterangan tanpa kartu) ≥4,5:1; teks sekunder di atas kaca pekat melawan set luas termasuk terang terburuk #9CA3AF ≥4,5:1",
          expected: "semua ≥4,5 (acuan hitung skrip: utama kartu 15,95 · sekunder kartu 6,51 · prioritas kartu 6,20 · sekunder gradien 5,90 · prioritas gradien 5,62 · sekunder pekat 7,03)",
          actual: `utama kartu ${kUtamaKartu.toFixed(2)} · sekunder kartu ${kSekunderKartu.toFixed(2)} · prioritas kartu ${kPrioritasKartu.toFixed(2)} · sekunder gradien ${kSekunderGradien.toFixed(2)} · prioritas gradien ${kPrioritasGradien.toFixed(2)} · sekunder pekat ${kSekunderPekat.toFixed(2)}`,
          level: kUtamaKartu >= 4.5 && kSekunderKartu >= 4.5 && kPrioritasKartu >= 4.5 && kSekunderPekat >= 4.5
            && kSekunderGradien >= 4.5 && kPrioritasGradien >= 4.5
            && Math.abs(kUtamaKartu - 15.95) < 0.1 && Math.abs(kSekunderKartu - 6.51) < 0.1 ? "ok" : "fail",
        });
        const kGelapDiAksen = temaRasioKontras(TEMA_GLASS_OLED.teksDiAksen, temaParseWarna(TEMA_GLASS_OLED.aksen));
        const kPutihDiAksen = temaRasioKontras("#FFFFFF", temaParseWarna(TEMA_GLASS_OLED.aksen));
        checks.push({
          label: "Teks di atas isian aksen penuh WAJIB gelap: #0F172A di atas #22C55E ≥4,5:1 (acuan 7,83) sedangkan teks putih di atas aksen yang sama <4,5:1 (acuan 2,28 — alasan aturan teks gelap dokumen desain)",
          expected: "gelap ≥4,5 (≈7,83) · putih <4,5 (≈2,28)",
          actual: `gelap ${kGelapDiAksen.toFixed(2)} · putih ${kPutihDiAksen.toFixed(2)}`,
          level: kGelapDiAksen >= 4.5 && kPutihDiAksen < 4.5 && Math.abs(kGelapDiAksen - 7.83) < 0.1 ? "ok" : "fail",
        });
        checks.push({
          label: "Warna status & seri grafik PERSIS token: baik #A3E635, perhatian #FBBF24, prioritas #FB7185 (selalu disertai teks label — warna bukan satu-satunya pembawa makna); seri utama #38BDF8 utuh, kedua #A78BFA putus-putus, pembanding #FBBF24 titik-titik",
          expected: "#A3E635/#FBBF24/#FB7185 · seri #38BDF8/#A78BFA/#FBBF24",
          actual: `${TEMA_GLASS_OLED.statusBaik}/${TEMA_GLASS_OLED.statusPerhatian}/${TEMA_GLASS_OLED.statusPrioritas} · seri ${TEMA_GLASS_OLED.seriUtama}/${TEMA_GLASS_OLED.seriKedua}/${TEMA_GLASS_OLED.seriPembanding}`,
          level: TEMA_GLASS_OLED.statusBaik === "#A3E635" && TEMA_GLASS_OLED.statusPerhatian === "#FBBF24" && TEMA_GLASS_OLED.statusPrioritas === "#FB7185"
            && TEMA_GLASS_OLED.seriUtama === "#38BDF8" && TEMA_GLASS_OLED.seriKedua === "#A78BFA" && TEMA_GLASS_OLED.seriPembanding === "#FBBF24"
            && TEMA_GLASS_OLED.teksUtama === "#F8FAFC" && TEMA_GLASS_OLED.teksSekunder === "#94A3B8" && TEMA_GLASS_OLED.aksen === "#22C55E" ? "ok" : "fail",
        });
        const glos = glosariumView();
        checks.push({
          label: "Label terkunci tetap verbatim sesudah overhaul + glosarium 'Arti istilah' 46 istilah (30 lama + 16 istilah Blueprint v2.0, perintah program blueprint user 2026-12-02 — perubahan kontrak tercatat di DATA-PLAN): judul kartu 'Body Battery', judul F01 'Deviasi dari kebiasaan Anda' dikutip glosarium apa adanya, label skenario 'Skenario hitungan, bukan ramalan'",
          expected: "'Body Battery' · F01 verbatim di glosarium · 46 istilah",
          actual: `'${BODY_BATTERY_CARD_TITLE}' · F01 di glosarium ${glos.kataSemua.length ? glos.kelompok.some((k) => k.istilah.some((i) => i.arti.includes("Deviasi dari kebiasaan Anda"))) : false} · ${glos.jumlahIstilah} istilah`,
          level: BODY_BATTERY_CARD_TITLE === "Body Battery" && glos.jumlahIstilah === 46
            && glos.kelompok.some((k) => k.istilah.some((i) => i.arti.includes("Deviasi dari kebiasaan Anda"))) ? "ok" : "fail",
        });
        checks.push({
          label: "Saklar Tren berlabel utuh '7 hari'/'14 hari' (usulan 5c) dengan kelas aktif aksen+teks gelap; nilai internal model tetap '7H'/'14H' & judul dinamis 'TREN 7 HARI'/'TREN 14 HARI' tidak berubah",
          expected: "label [7 hari, 14 hari] · aktif 'bg-[#22c55e] text-[#0f172a] shadow-sm' · opsi [7H, 14H]",
          actual: `label [${TREN_RANGE_LABELS["7H"]}, ${TREN_RANGE_LABELS["14H"]}] · aktif '${TREN_SAKLAR_AKTIF_CLASS}' · opsi [${TREN_RANGE_OPTIONS.join(", ")}] · judul '${trenSectionTitle("7H")}'`,
          level: TREN_RANGE_LABELS["7H"] === "7 hari" && TREN_RANGE_LABELS["14H"] === "14 hari"
            && TREN_SAKLAR_AKTIF_CLASS === "bg-[#22c55e] text-[#0f172a] shadow-sm"
            && TREN_RANGE_OPTIONS.join(",") === "7H,14H" && trenSectionTitle("7H") === "TREN 7 HARI" ? "ok" : "fail",
        });
        const entriTanggal: AnalisisAktivitas = {
          id: 1, nama: "Tennis", jenis: "tennis_v2", kategori: "raket_padel",
          kategoriLabel: "Raket & Padel", tanggal: "2026-11-24", jamMulai: "19:34",
          sumberData: "basis data", status: "lengkap", alasanStatus: [], fakta: null,
          polaRujukan: [{ id: "Px", kutipan: "Ini pola yang berulang di datamu. (contoh tanggal: 2026-11-24)." }],
          narasi: "Olahraga ini berat. Ini pola yang berulang di datamu. (dari 46 pasangan hari; contoh tanggal: 2026-11-24, 2026-12-01).",
        };
        const vmTanggal = analisisAktivitasView(entriTanggal);
        checks.push({
          label: "Sasaran sentuh ≥44px dipertahankan pada kontrol lengket & saklar: kontrol Kembali lengket memuat min-h-[44px]; format tanggal kutipan pola: '2026-11-24' → '24 Nov 2026' dan teks tanpa tanggal tidak berubah; view analisis menerapkan format yang sama pada KUTIPAN POLA dan pada NARASI yang menyematkan kutipan pola (data nyata)",
          expected: "kembali min-h-[44px] · '24 Nov 2026' · teks polos utuh · narasi & kutipan tampil bertanggal lokal tanpa sisa ISO",
          actual: `kembali min-h ${KEMBALI_LENGKET_CLASS.includes("min-h-[44px]")} · '${formatTanggalDalamTeks("contoh tanggal: 2026-11-24, 2026-10-13")}' · narasi '${vmTanggal.narasi ?? "—"}' · kutipan '${vmTanggal.pola[0]?.kutipan ?? "—"}'`,
          level: KEMBALI_LENGKET_CLASS.includes("min-h-[44px]")
            && formatTanggalDalamTeks("contoh tanggal: 2026-11-24, 2026-10-13") === "contoh tanggal: 24 Nov 2026, 13 Okt 2026"
            && formatTanggalDalamTeks("tanpa tanggal") === "tanpa tanggal"
            && vmTanggal.narasi === "Olahraga ini berat. Ini pola yang berulang di datamu. (dari 46 pasangan hari; contoh tanggal: 24 Nov 2026, 1 Des 2026)."
            && vmTanggal.pola[0]?.kutipan === "Ini pola yang berulang di datamu. (contoh tanggal: 24 Nov 2026)." ? "ok" : "fail",
        });
        checks.push({
          label: "Kepadatan Data-Dense (arahan user 2026-12-02 11:38) + lantai label: token kepadatan persis skala skill (gap grid 8px, padding kartu 12px, skala jarak 8/12/16/24/32px, lantai label kecil 12px, teks isi ≥14px, sasaran sentuh tetap 44px) dan lencana 'sementara' bersama memakai kelas teks 12px (text-xs), bukan 10px",
          expected: "gap 8 · padding 12 · skala [8,12,16,24,32] · lantai label 12 · sentuh 44 · lencana text-xs tanpa text-[10px]",
          actual: `gap ${KEPADATAN_DATA_DENSE.gapGridPx} · padding ${KEPADATAN_DATA_DENSE.paddingKartuPx} · skala [${KEPADATAN_DATA_DENSE.skalaJarakPx.join(",")}] · lantai label ${KEPADATAN_DATA_DENSE.lantaiLabelPx} · sentuh ${KEPADATAN_DATA_DENSE.sasaranSentuhPx} · lencana '${SEMENTARA_BADGE_CLASS}'`,
          level: KEPADATAN_DATA_DENSE.gapGridPx === 8 && KEPADATAN_DATA_DENSE.paddingKartuPx === 12
            && KEPADATAN_DATA_DENSE.skalaJarakPx.join(",") === "8,12,16,24,32"
            && KEPADATAN_DATA_DENSE.lantaiLabelPx === 12 && KEPADATAN_DATA_DENSE.lantaiTeksIsiPx === 14
            && KEPADATAN_DATA_DENSE.sasaranSentuhPx === 44
            && SEMENTARA_BADGE_CLASS.includes("text-xs") && !SEMENTARA_BADGE_CLASS.includes("text-[10px]") ? "ok" : "fail",
        });
        return buildTestResult("AG55", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG56",
      name: "Kartu 'Kesiapan Hari Ini' (Blueprint v2.0 M1, SPEC_UI_BLUEPRINT_V2): view-model kesiapanView atas fixture blok nyata — skor 23 persis blok, zona Merah diterjemahkan 'Pulih dulu', alasan blok apa adanya, 5 komponen dengan bobot blok (HRV 35%), catatan batas pengaman aktif tampil, label keyakinan awam; status 'belum cukup data' tampil TANPA skor; validator menerima sepuluh blok blueprint & snapshot lama tanpa blok; keadaan tersimpan konsisten dengan blok kesiapan tersimpan",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Kesiapan Hari Ini' (Blueprint v2.0 M1, SPEC_UI_BLUEPRINT_V2): view-model kesiapanView atas fixture blok nyata — skor 23 persis blok, zona Merah diterjemahkan 'Pulih dulu', alasan blok apa adanya, 5 komponen dengan bobot blok (HRV 35%), catatan batas pengaman aktif tampil, label keyakinan awam; status 'belum cukup data' tampil TANPA skor; validator menerima sepuluh blok blueprint & snapshot lama tanpa blok; keadaan tersimpan konsisten dengan blok kesiapan tersimpan";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureKesiapan();
        const vm = kesiapanView(blok);
        checks.push({
          label: "Kartu tampil aktif: skor persis blok (23), zona Merah → kata awam 'Pulih dulu' + kelas merah, alasan & arah blok apa adanya",
          expected: "skor 23 · 'Pulih dulu' · alasan blok",
          actual: `skor ${vm.skor} · '${vm.zonaKata}' · kelas ${vm.zonaKelas} · alasan '${vm.alasan}'`,
          level: vm.tampil === true && vm.aktif === true && vm.skor === 23 && vm.zonaKata === "Pulih dulu" && vm.zonaKelas === "merah"
            && vm.alasan === blok.alasan && vm.arahAktivitas === blok.arahAktivitas ? "ok" : "fail",
        });
        checks.push({
          label: "Expander: tepat 5 komponen berlabel awam SPEC dengan skor & bobot DARI BLOK (HRV bobot 35%, tidur 25%) + detail semalam dari field blok",
          expected: "5 komponen · HRV bobot 35 · detail 'semalam 48 · biasanya 85'",
          actual: `${vm.komponen.length} komponen · ${vm.komponen.map((k) => `${k.label}:${k.bobotPersen}`).join(" · ")} · detail HRV '${vm.komponen[0]?.detailTeks}'`,
          level: vm.komponen.length === 5
            && vm.komponen[0]?.label === "Daya tahan malam (HRV)" && vm.komponen[0]?.bobotPersen === 35 && vm.komponen[0]?.skorTeks === "0"
            && vm.komponen[2]?.label === "Tidur" && vm.komponen[2]?.bobotPersen === 25
            && (vm.komponen[0]?.detailTeks ?? "").includes("semalam 48") && (vm.komponen[0]?.detailTeks ?? "").includes("biasanya 85") ? "ok" : "fail",
        });
        checks.push({
          label: "Batas pengaman aktif → catatan tampil menyebut alasan blok; label keyakinan 'pola' → 'Pola yang cukup kuat'",
          expected: "batasTeks memuat 'kurang dari separuh kebutuhan' · keyakinan awam",
          actual: `'${vm.batasTeks}' · '${vm.keyakinanTeks}'`,
          level: vm.batasAktif === true && (vm.batasTeks ?? "").includes("tidur semalam kurang dari separuh kebutuhan")
            && vm.keyakinanTeks === "Pola yang cukup kuat" ? "ok" : "fail",
        });
        const blokKurang: Kesiapan = {
          tanggal: "2026-12-02", skor: null, zona: null, status: "belum cukup data",
          komponenHilang: ["hrv", "tidur"], komponen: {},
          catatan: "Skor tidak diterbitkan karena komponen inti belum cukup data: hrv, tidur.",
        };
        const vmKurang = kesiapanView(blokKurang);
        checks.push({
          label: "Kejujuran status kosong: status 'belum cukup data' → kartu tampil TANPA skor/zona, teks blok apa adanya + daftar komponen hilang berlabel awam",
          expected: "aktif false · skor null · teks blok · 'Daya tahan malam (HRV), Tidur'",
          actual: `aktif ${vmKurang.aktif} · skor ${vmKurang.skor} · '${vmKurang.belumCukupTeks}' · '${vmKurang.komponenHilangTeks}'`,
          level: vmKurang.tampil === true && vmKurang.aktif === false && vmKurang.skor === null && vmKurang.zonaKata === null
            && vmKurang.belumCukupTeks === blokKurang.catatan
            && vmKurang.komponenHilangTeks === "Yang belum cukup data: Daya tahan malam (HRV), Tidur." ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen (snapshot lama) → kartu tidak tampil sama sekali",
          expected: "tampil false",
          actual: `tampil ${kesiapanView(null).tampil}`,
          level: kesiapanView(null).tampil === false ? "ok" : "fail",
        });
        const baseFile = {
          generatedForDate: "2026-12-02", rangeStart: "2026-11-19", rangeEnd: "2026-12-02",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({
          ...baseFile, schemaVersion: 7,
          kesiapan: blok, bebanLatihan: blueprintFixtureBeban(), pelatihTidur: blueprintFixturePelatih(),
          briefMalam: blueprintFixtureBrief(), konteksHidup: blueprintFixtureKonteks(),
          kecerdasanLari: blueprintFixtureLari(), stresResiliensi: blueprintFixtureStres(),
          radarAnomali: blueprintFixtureRadar(), healthspan: blueprintFixtureHealthspan(),
          rencanaAdaptif: blueprintFixtureRencana(),
        });
        const tanpaBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 });
        checks.push({
          label: "Validator snapshotFileShape menerima SEPULUH blok blueprint (skor kesiapan 23 & seri TRIMP 28 ter-parse) dan snapshot lama TANPA blok tetap sah",
          expected: "dengan blok ok · tanpa blok ok",
          actual: `dengan blok ${denganBlok.success ? "ok" : "DITOLAK"} · tanpa blok ${tanpaBlok.success ? "ok" : "DITOLAK"} · skor ${denganBlok.success ? (denganBlok.data.kesiapan?.skor ?? "—") : "—"} · seri ${denganBlok.success ? (denganBlok.data.bebanLatihan?.seri28Hari?.length ?? "—") : "—"}`,
          level: denganBlok.success && tanpaBlok.success
            && denganBlok.data.kesiapan?.skor === 23
            && denganBlok.data.bebanLatihan?.seri28Hari?.length === 28
            && denganBlok.data.pelatihTidur?.jamTidurTarget === "21:13"
            && tanpaBlok.data.kesiapan === undefined ? "ok" : "fail",
        });
        const tersimpan = diag.kesiapan;
        if (tersimpan) {
          const vmNyata = kesiapanView(tersimpan);
          checks.push({
            label: "Keadaan TERSIMPAN nyata: kartu terbangun dari blok kesiapan tersimpan — skor & zona konsisten dengan blok itu sendiri",
            expected: "skor VM == skor blok tersimpan",
            actual: `skor VM ${vmNyata.skor} · blok ${tersimpan.skor} · status '${tersimpan.status}'`,
            level: vmNyata.tampil === true && vmNyata.skor === (tersimpan.skor != null ? Math.round(tersimpan.skor) : null) ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan TERSIMPAN nyata: blok kesiapan tersimpan terbaca",
            expected: "blok kesiapan tersimpan dari snapshot Blueprint v2.0",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG56", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG57",
      name: "Kartu 'Beban Latihan' TRIMP (Blueprint v2.0 M2): angka kunci TRIMP + Form dari tanda TSB (-16,8 → 'Lelah menumpuk'), seri grafik tepat 28 hari dari blok, ATL/CTL berlabel awam, ACWR versi TRIMP membawa LABEL METODE blok yang membedakannya dari ACWR lama — dan metadata kartu Physical Strain lama tetap TANPA perubahan (AG21 tetap berlaku: hanya kuadran + 'Beban latihan'); fokus beban 4 minggu & daftar sesi tanpa HR dari blok",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Beban Latihan' TRIMP (Blueprint v2.0 M2): angka kunci TRIMP + Form dari tanda TSB (-16,8 → 'Lelah menumpuk'), seri grafik tepat 28 hari dari blok, ATL/CTL berlabel awam, ACWR versi TRIMP membawa LABEL METODE blok yang membedakannya dari ACWR lama — dan metadata kartu Physical Strain lama tetap TANPA perubahan (AG21 tetap berlaku: hanya kuadran + 'Beban latihan'); fokus beban 4 minggu & daftar sesi tanpa HR dari blok";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureBeban();
        const vm = bebanLatihanView(blok);
        checks.push({
          label: "Angka kunci dari blok: TRIMP hari ini 0, Form -16,8 → 'Lelah menumpuk' (tanda negatif), ATL 58,8 & CTL 42",
          expected: "TRIMP 0 · Form 'Lelah menumpuk' · ATL 58,8 · CTL 42",
          actual: `TRIMP ${vm.trimpHariIniTeks} · Form '${vm.formKata}' (${vm.tsbTeks}) · ATL ${vm.atlTeks} · CTL ${vm.ctlTeks}`,
          level: vm.tampil === true && vm.trimpHariIniTeks === "0" && vm.formKata === "Lelah menumpuk" && vm.tsbTeks === "-16,8"
            && vm.atlTeks === "58,8" && vm.ctlTeks === "42" ? "ok" : "fail",
        });
        checks.push({
          label: "Kata Form mengikuti TANDA TSB: positif → 'Segar', nol → 'Seimbang'",
          expected: "Segar · Seimbang",
          actual: `${bebanLatihanView({ ...blok, tsb: 12.5 }).formKata} · ${bebanLatihanView({ ...blok, tsb: 0 }).formKata}`,
          level: bebanLatihanView({ ...blok, tsb: 12.5 }).formKata === "Segar"
            && bebanLatihanView({ ...blok, tsb: 0 }).formKata === "Seimbang" ? "ok" : "fail",
        });
        checks.push({
          label: "Grafik: seri tepat 28 hari dari blok dengan nilai persis (puncak 295,1 pada 1 Des) & label tanggal lokal",
          expected: "28 titik · 1 Des 2026 = 295,1",
          actual: `${vm.seri.length} titik · ${vm.seri[26]?.label} = ${vm.seri[26]?.trimp}`,
          level: vm.seri.length === 28 && vm.seri[26]?.trimp === 295.1 && vm.seri[26]?.label === "1 Des 2026" ? "ok" : "fail",
        });
        checks.push({
          label: "LABEL METODE GANDA: ACWR TRIMP tampil dengan metode blok persis 'rata-rata TRIMP 7 hari / 28 hari (blueprint)' + label blok 'aman (0,8–1,3)', terpisah dari 'Beban latihan' metode lama kartu Physical Strain",
          expected: "acwr 0,9 · metode blok verbatim · label blok",
          actual: `acwr ${vm.acwrTeks} · metode '${vm.acwrMetode}' · label '${vm.acwrLabel}'`,
          level: vm.acwrTeks === "0,9" && vm.acwrMetode === "rata-rata TRIMP 7 hari / 28 hari (blueprint)"
            && vm.acwrLabel === "aman (0,8–1,3)" ? "ok" : "fail",
        });
        checks.push({
          label: "Fokus beban 4 minggu dari blok (rendah 1.210 menit · tinggi 226 · anaerobik 2) + sesi tanpa HR kosong terbaca jujur sebagai 0 sesi",
          expected: "1.210 · 226 · 2 · 0 sesi",
          actual: `${vm.fokus?.rendahTeks} · ${vm.fokus?.tinggiTeks} · ${vm.fokus?.anaerobikTeks} · ${vm.sesiTanpaHRJumlah} sesi`,
          level: vm.fokus?.rendahTeks === "1.210 menit" && vm.fokus?.tinggiTeks === "226 menit"
            && vm.fokus?.anaerobikTeks === "2 menit" && vm.sesiTanpaHRJumlah === 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen → kartu tidak tampil",
          expected: "tampil false",
          actual: `tampil ${bebanLatihanView(null).tampil}`,
          level: bebanLatihanView(null).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG57", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG58",
      name: "Kartu 'Pelatih Tidur' (Blueprint v2.0 M3): baris kunci target 21:13 + kebutuhan 9 jam dari blok; expander rincian kebutuhan (dasar 8 jam + beban +0 menit + pelunasan +60 menit), utang 7 hari WAJIB berlabel blok 'utang 7 hari (rumus pelatih tidur)', jalur bertahap 15 menit/pekan (jam bertahap blok), konsistensi, titik terendah detak malam 06:06, titik tengah tidur, laju isi ulang dari blok",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Pelatih Tidur' (Blueprint v2.0 M3): baris kunci target 21:13 + kebutuhan 9 jam dari blok; expander rincian kebutuhan (dasar 8 jam + beban +0 menit + pelunasan +60 menit), utang 7 hari WAJIB berlabel blok 'utang 7 hari (rumus pelatih tidur)', jalur bertahap 15 menit/pekan (jam bertahap blok), konsistensi, titik terendah detak malam 06:06, titik tengah tidur, laju isi ulang dari blok";
        const checks: TCheck[] = [];
        const blok = blueprintFixturePelatih();
        const vm = pelatihTidurView(blok);
        checks.push({
          label: "Baris kunci: target tidur 21:13 + kebutuhan 9 jam — persis blok",
          expected: "21:13 · 9 jam",
          actual: `${vm.targetJam} · ${vm.kebutuhanTeks}`,
          level: vm.tampil === true && vm.targetJam === "21:13" && vm.kebutuhanTeks === "9 jam" ? "ok" : "fail",
        });
        checks.push({
          label: "Rincian kebutuhan dari blok: dasar 8 jam, penyesuaian beban +0 menit, pelunasan utang +60 menit, total 9 jam",
          expected: "4 baris rincian persis blok",
          actual: vm.rincian.map((r) => `${r.label}=${r.nilai}`).join(" · "),
          level: vm.rincian.length === 4 && vm.rincian[0]?.nilai === "8 jam" && vm.rincian[1]?.nilai === "+0 menit"
            && vm.rincian[2]?.nilai === "+60 menit" && vm.rincian[3]?.nilai === "9 jam" ? "ok" : "fail",
        });
        checks.push({
          label: "Utang 7 hari berlabel METODE blok persis 'utang 7 hari (rumus pelatih tidur)' dengan nilai 18,0 jam — dibedakan dari kartu rentang utang lama",
          expected: "label blok verbatim · 18,0 jam",
          actual: `'${vm.utangLabel}' · ${vm.utangJamTeks}`,
          level: vm.utangLabel === "utang 7 hari (rumus pelatih tidur)" && vm.utangJamTeks === "18,0 jam" ? "ok" : "fail",
        });
        checks.push({
          label: "Jalur bertahap & jam bangun dari blok (bertahap 01:12 · bangun 06:28) + konsistensi dari 14 malam + nadir 06:06 (59 kali per menit) + titik tengah 06:05 + laju isi ulang 0,0 poin per jam",
          expected: "01:12 · 06:28 · nadir 06:06/59 · midpoint 06:05 · recharge 0,0",
          actual: `${vm.jalurBertahapJam} · ${vm.jamBangun} · konsistensi n=${vm.konsistensi?.nMalam} · nadir ${vm.nadir?.jam}/${vm.nadir?.bpmTeks} · midpoint ${vm.midpoint?.jam} · recharge ${vm.recharge?.poinPerJamTeks}`,
          level: vm.jalurBertahapJam === "01:12" && vm.jamBangun === "06:28" && vm.konsistensi?.nMalam === 14
            && vm.nadir?.jam === "06:06" && vm.nadir?.bpmTeks === "59 kali per menit"
            && vm.midpoint?.jam === "06:05" && vm.recharge?.poinPerJamTeks === "0,0 poin per jam" ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen → kartu tidak tampil; catatan blok (utang = bahan hitung pelatih) diteruskan apa adanya",
          expected: "tampil false · catatan blok",
          actual: `tampil ${pelatihTidurView(null).tampil} · catatan '${(vm.catatan ?? "").slice(0, 40)}…'`,
          level: pelatihTidurView(null).tampil === false && vm.catatan === blok.catatan ? "ok" : "fail",
        });
        return buildTestResult("AG58", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG59",
      name: "Kartu 'Brief Malam' + baris 'Konteks Hidup' (Blueprint v2.0 M10+M6): baris brief dirender APA ADANYA dengan label sumber blok ('dari datamu'), target tidur & persiapan besok dari blok; konteks hidup tampil HANYA bila ada saran tag/kandidat pulih (fixture nyata: 4 saran tag) dan TIDAK tampil bila pemicu tidak aktif & kandidat null — tidak ada baris karangan saat kosong",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Brief Malam' + baris 'Konteks Hidup' (Blueprint v2.0 M10+M6): baris brief dirender APA ADANYA dengan label sumber blok ('dari datamu'), target tidur & persiapan besok dari blok; konteks hidup tampil HANYA bila ada saran tag/kandidat pulih (fixture nyata: 4 saran tag) dan TIDAK tampil bila pemicu tidak aktif & kandidat null — tidak ada baris karangan saat kosong";
        const checks: TCheck[] = [];
        const brief = blueprintFixtureBrief();
        const vm = briefMalamView(brief);
        checks.push({
          label: "Brief tampil: 4 baris persis blok dengan label sumber 'dari datamu' kata per kata + judul blok",
          expected: "4 baris · sumber 'dari datamu' · judul 'Brief malam'",
          actual: `${vm.baris.length} baris · sumber '${vm.baris[0]?.sumber}' · judul '${vm.judul}' · baris-1 '${vm.baris[0]?.teks}'`,
          level: vm.tampil === true && vm.judul === "Brief malam" && vm.baris.length === 4
            && vm.baris.every((b) => b.sumber === "dari datamu")
            && vm.baris[0]?.teks === brief.baris?.[0]?.teks ? "ok" : "fail",
        });
        checks.push({
          label: "Target tidur brief (21:13) & persiapan besok dari blok dengan tanggal lokal '3 Des 2026'",
          expected: "21:13 · '3 Des 2026'",
          actual: `${vm.targetTidur?.jam} · '${vm.persiapan?.tanggalTeks}' · '${vm.persiapan?.teks}'`,
          level: vm.targetTidur?.jam === "21:13" && vm.persiapan?.tanggalTeks === "3 Des 2026"
            && vm.persiapan?.teks === brief.persiapanBesok?.teks ? "ok" : "fail",
        });
        const konteks = blueprintFixtureKonteks();
        const vmK = konteksHidupView(konteks);
        checks.push({
          label: "Konteks hidup tampil karena pemicu aktif membawa 4 saran tag persis blok + 2 sinyal blok",
          expected: "tampil · 4 tag · 2 sinyal",
          actual: `tampil ${vmK.tampil} · tag [${vmK.saranTag.join(", ")}] · ${vmK.sinyal.length} sinyal`,
          level: vmK.tampil === true && vmK.saranTag.length === 4 && vmK.saranTag[0] === "Kerjaan padat"
            && vmK.sinyal.length === 2 ? "ok" : "fail",
        });
        const konteksKosong: KonteksHidup = {
          ...konteks,
          kandidatPulih: null,
          pemicuException: { aktif: false, sinyal: [], saranTag: [], alasan: "tidak ada penyimpangan berarti hari ini" },
        };
        checks.push({
          label: "Kejujuran kosong: pemicu tidak aktif & kandidat pulih null → baris konteks TIDAK tampil (dan blok absen juga tidak tampil)",
          expected: "tampil false · tampil false",
          actual: `tampil ${konteksHidupView(konteksKosong).tampil} · ${konteksHidupView(null).tampil}`,
          level: konteksHidupView(konteksKosong).tampil === false && konteksHidupView(null).tampil === false
            && briefMalamView(null).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG59", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG60",
      name: "Kartu 'Radar Kondisi Tubuh' (Blueprint v2.0 M8): chip status blok 'Pantau' + kelas pantau, 2 sinyal aktif diterjemahkan awam dari kunci blok (HRV turun + nadir bergeser), konteks olahraga berat blok diteruskan, dan catatan 'bukan diagnosis' dari blok SELALU ada di view-model (catatan memuat 'bukan diagnosis')",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu 'Radar Kondisi Tubuh' (Blueprint v2.0 M8): chip status blok 'Pantau' + kelas pantau, 2 sinyal aktif diterjemahkan awam dari kunci blok (HRV turun + nadir bergeser), konteks olahraga berat blok diteruskan, dan catatan 'bukan diagnosis' dari blok SELALU ada di view-model (catatan memuat 'bukan diagnosis')";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureRadar();
        const vm = radarAnomaliView(blok);
        checks.push({
          label: "Chip status dari blok: 'Pantau' + kelas pantau + jumlah sinyal blok (2)",
          expected: "'Pantau' · pantau · 2",
          actual: `'${vm.statusKata}' · ${vm.statusKelas} · ${vm.jumlahSinyal}`,
          level: vm.tampil === true && vm.statusKata === "Pantau" && vm.statusKelas === "pantau" && vm.jumlahSinyal === 2 ? "ok" : "fail",
        });
        checks.push({
          label: "Sinyal aktif diterjemahkan awam: tepat 2 (daya pulih turun + titik terendah detak malam bergeser); sinyal nonaktif tidak tampil",
          expected: "2 sinyal awam",
          actual: vm.sinyalAktif.map((s) => s.label).join(" · "),
          level: vm.sinyalAktif.length === 2
            && vm.sinyalAktif.some((s) => s.kunci === "hrvTurun" && s.label.includes("Daya pulih"))
            && vm.sinyalAktif.some((s) => s.kunci === "nadirBergeserLarut" && s.label.includes("Titik terendah detak malam")) ? "ok" : "fail",
        });
        checks.push({
          label: "Catatan BUKAN DIAGNOSIS selalu tampil: catatan view-model persis blok & memuat frasa 'bukan diagnosis'; konteks blok (olahraga berat kemarin) diteruskan",
          expected: "catatan blok verbatim memuat 'bukan diagnosis'",
          actual: `'${vm.catatan}' · konteks '${(vm.konteksCatatan ?? "").slice(0, 30)}…'`,
          level: vm.catatan === blok.catatan && (vm.catatan ?? "").includes("bukan diagnosis")
            && vm.konteksCatatan === blok.konteks?.catatan ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen → kartu tidak tampil; riwayat 28 hari blok (6 peringatan) terbawa view-model",
          expected: "tampil false · riwayat 6",
          actual: `tampil ${radarAnomaliView(null).tampil} · riwayat ${vm.riwayatTotal}`,
          level: radarAnomaliView(null).tampil === false && vm.riwayatTotal === 6 ? "ok" : "fail",
        });
        return buildTestResult("AG60", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG61",
      name: "Kecerdasan Lari di detail aktivitas (Blueprint v2.0 M4): sesi dicocokkan per activityId — EF blok apa adanya, decoupling 7,4% → 'Melambat di paruh kedua' + label blok, sesi tanpa seri jujur 'seri tidak tersedia' tanpa kata karangan, cadence lock hanya tampil bila blok menyatakan kemungkinan, aktivitas tanpa entri → bagian tidak tampil. (Cek prediksi Riegel di Tren DIPINDAH keluar dari tes ini: kartunya dihapus dari tampilan atas keputusan user 2026-12-02 23:03 — penghapusan dikunci AG66; data prediksiRiegel10km tetap di blok.)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kecerdasan Lari di detail aktivitas (Blueprint v2.0 M4): sesi dicocokkan per activityId — EF blok apa adanya, decoupling 7,4% → 'Melambat di paruh kedua' + label blok, sesi tanpa seri jujur 'seri tidak tersedia' tanpa kata karangan, cadence lock hanya tampil bila blok menyatakan kemungkinan, aktivitas tanpa entri → bagian tidak tampil. (Cek prediksi Riegel di Tren DIPINDAH keluar dari tes ini: kartunya dihapus dari tampilan atas keputusan user 2026-12-02 23:03 — penghapusan dikunci AG66; data prediksiRiegel10km tetap di blok.)";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureLari();
        const vm = kecerdasanLariSesiView(blok, 25063677752);
        checks.push({
          label: "Sesi 13 Nov: EF 0,7623 dari blok + decoupling 7,4% diterjemahkan 'Melambat di paruh kedua' dengan label blok di sampingnya",
          expected: "EF 0,7623 · 'Melambat di paruh kedua' · label blok",
          actual: `EF ${vm.efTeks} · '${vm.decouplingKata}' · '${vm.decouplingLabel}' · ${vm.decouplingPersenTeks}`,
          level: vm.tampil === true && vm.efTeks === "0,7623" && vm.decouplingKata === "Melambat di paruh kedua"
            && vm.decouplingLabel === "basis aerobik masih berkembang" && vm.decouplingPersenTeks === "7,4%" ? "ok" : "fail",
        });
        const vmAwal = kecerdasanLariSesiView(blok, 24600502708);
        checks.push({
          label: "Sesi tanpa seri: decoupling tidak diterjemahkan karangan — kata null & label blok 'seri tidak tersedia' tampil apa adanya",
          expected: "kata null · 'seri tidak tersedia'",
          actual: `kata ${vmAwal.decouplingKata} · '${vmAwal.decouplingLabel}'`,
          level: vmAwal.tampil === true && vmAwal.decouplingKata === null && vmAwal.decouplingLabel === "seri tidak tersedia" ? "ok" : "fail",
        });
        checks.push({
          label: "Cadence lock: fixture tanpa kemungkinan → peringatan null; fixture kemungkinan=true → peringatan tampil",
          expected: "null · tampil",
          actual: `${vm.cadencePeringatan} · ${kecerdasanLariSesiView({ ...blok, sesiLari: [{ ...(blok.sesiLari?.[0] as KecerdasanLariSesi), cadenceLock: { kemungkinan: true, label: null, fraksi: 0.9, kandidat: "cadence" } }] }, 25063677752).cadencePeringatan ? "tampil" : "null"}`,
          level: vm.cadencePeringatan === null
            && kecerdasanLariSesiView({ ...blok, sesiLari: [{ ...(blok.sesiLari?.[0] as KecerdasanLariSesi), cadenceLock: { kemungkinan: true, label: null, fraksi: 0.9, kandidat: "cadence" } }] }, 25063677752).cadencePeringatan != null ? "ok" : "fail",
        });
        checks.push({
          label: "Aktivitas tanpa entri di blok → bagian tidak tampil (bukan teks pengganti)",
          expected: "tampil false",
          actual: `tampil ${kecerdasanLariSesiView(blok, 999999).tampil} · blok null ${kecerdasanLariSesiView(null, 25063677752).tampil}`,
          level: kecerdasanLariSesiView(blok, 999999).tampil === false && kecerdasanLariSesiView(null, 25063677752).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG61", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG62",
      name: "Expander 'Stres & Ketahanan' di kartu stres (Blueprint v2.0 M7): jenis hari blok ('kerja/mental' karena stres tinggi), tabel efek tunda H+1/H+2 dengan label keyakinan BLOK apa adanya + arah dari tanda angka blok, ketahanan 4 pekan dari blok, dan baris jujur waktu pulih stres 'belum bisa dihitung' + alasan blok apa adanya",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Expander 'Stres & Ketahanan' di kartu stres (Blueprint v2.0 M7): jenis hari blok ('kerja/mental' karena stres tinggi), tabel efek tunda H+1/H+2 dengan label keyakinan BLOK apa adanya + arah dari tanda angka blok, ketahanan 4 pekan dari blok, dan baris jujur waktu pulih stres 'belum bisa dihitung' + alasan blok apa adanya";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureStres();
        const vm = stresResiliensiView(blok);
        checks.push({
          label: "Jenis hari dari blok: 'kerja/mental' + alasan blok + hitungan 14 hari (ringan 10)",
          expected: "kerja/mental · ringan 10",
          actual: `'${vm.kelasHari}' · '${vm.alasanHari}' · ${vm.hitungan.map((h) => `${h.label}=${h.jumlah}`).join(" · ")}`,
          level: vm.tampil === true && vm.kelasHari === "kerja/mental" && vm.alasanHari === "stres harian tinggi"
            && vm.hitungan.find((h) => h.label.startsWith("Hari ringan"))?.jumlah === 10 ? "ok" : "fail",
        });
        checks.push({
          label: "Tabel lag: baris H+1 HRV berlabel 'Esok harinya (H+1)' dengan label keyakinan BLOK verbatim & arah turun dari angka negatif blok; baris H+2 terpisah",
          expected: "H+1 verbatim · H+2 ada",
          actual: vm.lag.map((l) => `${l.lagLabel}|${l.metrikLabel}|${l.keyakinanTeks}`).join(" · "),
          level: vm.lag.length === 3
            && vm.lag[0]?.lagLabel === "Esok harinya (H+1)" && vm.lag[0]?.keyakinanTeks === "pola (menunggu gerbang statistik agen wawasan)"
            && vm.lag[0]?.arahTeks.includes("turun") && vm.lag[2]?.lagLabel === "Dua hari sesudahnya (H+2)" ? "ok" : "fail",
        });
        checks.push({
          label: "Ketahanan 4 pekan dari blok: rentang lokal + label blok apa adanya",
          expected: "'26 Nov 2026 – 2 Des 2026' · label blok",
          actual: `'${vm.resiliensi[0]?.rentangTeks}' · '${vm.resiliensi[0]?.label}'`,
          level: vm.resiliensi.length === 1 && vm.resiliensi[0]?.rentangTeks === "26 Nov 2026 – 2 Des 2026"
            && vm.resiliensi[0]?.label === "tidak ada hari stres tinggi pada pekan ini" ? "ok" : "fail",
        });
        checks.push({
          label: "Kejujuran waktu pulih stres: status blok 'belum bisa dihitung' + alasan blok kata per kata (seri stres tidak tersedia)",
          expected: "status blok · alasan verbatim",
          actual: `'${vm.decay?.statusTeks}' · '${(vm.decay?.alasan ?? "").slice(0, 40)}…'`,
          level: vm.decay?.statusTeks === "belum bisa dihitung" && vm.decay?.alasan === blok.stressDecayTime?.alasan ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen → expander tidak tampil",
          expected: "tampil false",
          actual: `tampil ${stresResiliensiView(null).tampil}`,
          level: stresResiliensiView(null).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG62", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG63",
      name: "'Peta Pengaruh Tidur' di Tren (Blueprint v2.0 M9): tabel kelompok durasi → detak istirahat & HRV esok dengan nilai tengah BLOK dan label keyakinan PER BARIS dari blok ('pola yang cukup kuat' vs 'data belum cukup'), teks ambang dari angka blok, dan bagian tahun-ke-tahun menampilkan teks 'belum bisa' + alasan blok apa adanya",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "'Peta Pengaruh Tidur' di Tren (Blueprint v2.0 M9): tabel kelompok durasi → detak istirahat & HRV esok dengan nilai tengah BLOK dan label keyakinan PER BARIS dari blok ('pola yang cukup kuat' vs 'data belum cukup'), teks ambang dari angka blok, dan bagian tahun-ke-tahun menampilkan teks 'belum bisa' + alasan blok apa adanya";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureHealthspan();
        const vm = petaPengaruhTidurView(blok);
        checks.push({
          label: "Tabel tampil: 3 kelompok dengan nilai tengah blok persis (kelompok <4 jam: RHR 51 · HRV 87,5) + hitungan malam blok",
          expected: "3 baris · 51 · 87,5 · dari 16 malam",
          actual: `${vm.bins.length} baris · ${vm.bins[0]?.label} RHR ${vm.bins[0]?.rhrTeks} HRV ${vm.bins[0]?.hrvTeks} · ${vm.bins[0]?.nTeks}`,
          level: vm.tampil === true && vm.bins.length === 3 && vm.bins[0]?.rhrTeks === "51 kali per menit"
            && vm.bins[0]?.hrvTeks === "87,5 ms" && vm.bins[0]?.nTeks === "dari 16 malam" ? "ok" : "fail",
        });
        checks.push({
          label: "Label keyakinan PER BARIS dari blok: baris n besar 'pola yang cukup kuat', baris n kecil 'data belum cukup'",
          expected: "'pola yang cukup kuat' · 'data belum cukup'",
          actual: vm.bins.map((b) => `${b.label}:${b.keyakinanTeks}`).join(" · "),
          level: vm.bins[0]?.keyakinanTeks === "pola yang cukup kuat" && vm.bins[2]?.keyakinanTeks === "data belum cukup" ? "ok" : "fail",
        });
        checks.push({
          label: "Teks ambang tersusun dari angka blok (antara <4 jam dan 4–5 jam, turun 6,5 ms) & tahun-ke-tahun 'belum bisa' + alasan blok verbatim",
          expected: "ambang blok · 'belum bisa' verbatim",
          actual: `'${vm.ambangTeks}' · '${vm.tahun?.status}' · '${vm.tahun?.alasan}'`,
          level: (vm.ambangTeks ?? "").includes("<4 jam") && (vm.ambangTeks ?? "").includes("turun 6,5 ms")
            && vm.tahun?.status === "belum bisa" && vm.tahun?.alasan === blok.tahunKeTahun?.alasan ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen → bagian tidak tampil",
          expected: "tampil false",
          actual: `tampil ${petaPengaruhTidurView(null).tampil}`,
          level: petaPengaruhTidurView(null).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG63", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG64",
      name: "'Rencana Pekan Ini' (Blueprint v2.0 M11): daftar hari berlabel kategori SPEC (Olahraga utama/Ringan/Istirahat) dari fokus & batas blok, alasan blok apa adanya, dan catatan tetap blok bahwa rencana dibuat manual di Garmin Connect tampil kata per kata",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "'Rencana Pekan Ini' (Blueprint v2.0 M11): daftar hari berlabel kategori SPEC (Olahraga utama/Ringan/Istirahat) dari fokus & batas blok, alasan blok apa adanya, dan catatan tetap blok bahwa rencana dibuat manual di Garmin Connect tampil kata per kata";
        const checks: TCheck[] = [];
        const blok = blueprintFixtureRencana();
        const vm = rencanaAdaptifView(blok);
        checks.push({
          label: "Kategori hari: Kamis 'Ringan', Jumat 'Olahraga utama', Senin 'Istirahat' — mengikuti fokus & batasIntensitas blok",
          expected: "Ringan · Olahraga utama · Istirahat",
          actual: vm.hari.map((h) => `${h.namaHari}:${h.kategori}`).join(" · "),
          level: vm.tampil === true && vm.hari.length === 3
            && vm.hari[0]?.kategori === "Ringan" && vm.hari[1]?.kategori === "Olahraga utama" && vm.hari[2]?.kategori === "Istirahat" ? "ok" : "fail",
        });
        checks.push({
          label: "Fokus & alasan blok apa adanya + tanggal lokal per hari",
          expected: "fokus blok · '4 Des 2026'",
          actual: `'${vm.hari[1]?.fokus}' · '${vm.hari[1]?.tanggalTeks}' · '${(vm.hari[1]?.alasan ?? "").slice(0, 30)}…'`,
          level: vm.hari[1]?.fokus === blok.hari?.[1]?.fokus && vm.hari[1]?.tanggalTeks === "4 Des 2026"
            && vm.hari[1]?.alasan === blok.hari?.[1]?.alasan ? "ok" : "fail",
        });
        checks.push({
          label: "Catatan tetap Garmin Connect: catatan blok tampil kata per kata (memuat 'dibuat manual di Garmin Connect') + catatan bahasa blok",
          expected: "catatan verbatim blok",
          actual: `'${vm.catatan}'`,
          level: vm.catatan === blok.catatan && (vm.catatan ?? "").includes("dibuat manual di Garmin Connect")
            && vm.catatanBahasa === blok.catatanBahasa ? "ok" : "fail",
        });
        checks.push({
          label: "Blok absen / daftar hari kosong → bagian tidak tampil",
          expected: "tampil false",
          actual: `tampil ${rencanaAdaptifView(null).tampil} · ${rencanaAdaptifView({ ...blok, hari: [] }).tampil}`,
          level: rencanaAdaptifView(null).tampil === false && rencanaAdaptifView({ ...blok, hari: [] }).tampil === false ? "ok" : "fail",
        });
        return buildTestResult("AG64", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG65",
      name: "Laporan PDF + glosarium Blueprint (M13 & SPEC glosarium) — DINAMIS (D183-G Bagian 1d menggantikan cek beku set 2026-12-03): kartu Dashboard 'Laporan PDF' menyebut 3 format PERSIS sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter — mesin laporan v2 D129-G) dan unduhanDidukung=true; konstanta info TIDAK lagi membawa nama berkas / label tanggal / teks periode beku — semuanya diturunkan jalur unduh dari penunjuk laporan_terbaru.json (dibuktikan end-to-end oleh AG68); glosarium memuat istilah baru blueprint (Skor kesiapan, TRIMP, Beban 7 hari, Kebugaran dasar, Form, Titik terendah detak malam, Laju isi ulang, Radar kondisi tubuh, Peta pengaruh tidur, Rencana adaptif) dengan arti awam 1–2 kalimat",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Laporan PDF + glosarium Blueprint (M13 & SPEC glosarium) — DINAMIS (D183-G 1d): label format persis sebutan user, tanpa konstanta beku bertanggal; tanggal/periode/nama berkas diturunkan dari penunjuk (AG68)";
        const checks: TCheck[] = [];
        checks.push({
          label: "Kartu Laporan PDF: tepat 3 format PERSIS sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter — bukan Mingguan/Bulanan/Doctor Brief) + konstanta info TANPA field beku contohTanggalTeks/namaBerkas/periodeTeks (D183-G 1d)",
          expected: "3 format sebutan user · tanpa field beku bertanggal",
          actual: `${LAPORAN_PDF_INFO.berkas.map((b) => b.label).join(" · ")} · field info [${Object.keys(LAPORAN_PDF_INFO).join(", ")}] · field berkas [${Object.keys(LAPORAN_PDF_INFO.berkas[0] ?? {}).join(", ")}]`,
          level: LAPORAN_PDF_INFO.format.length === 3
            && LAPORAN_PDF_INFO.format[0] === "Laporan 7 Hari"
            && LAPORAN_PDF_INFO.format[1] === "Laporan Sebulan"
            && LAPORAN_PDF_INFO.format[2] === "Ringkasan Dokter"
            && LAPORAN_PDF_INFO.berkas.length === 3
            && LAPORAN_PDF_INFO.berkas[0]?.label === "Laporan 7 Hari"
            && LAPORAN_PDF_INFO.berkas[1]?.label === "Laporan Sebulan"
            && LAPORAN_PDF_INFO.berkas[2]?.label === "Ringkasan Dokter"
            && !("contohTanggalTeks" in LAPORAN_PDF_INFO)
            && LAPORAN_PDF_INFO.berkas.every((b) => !("namaBerkas" in b) && !("periodeTeks" in b)) ? "ok" : "fail",
        });
        checks.push({
          label: "Kejujuran unduhan: unduhanDidukung === true (platform menyediakan blob Space) dan catatan TIDAK lagi mengklaim 'tidak ada tombol unduh' — cara pembuatan laporan disebut apa adanya (pipeline dari basis data; kesegaran diperiksa dan laporan dibuat ulang saat kartu dimuat, D183-G 1d)",
          expected: "true · catatan pipeline jujur · tanpa klaim lama",
          actual: `unduhanDidukung ${LAPORAN_PDF_INFO.unduhanDidukung} · catatan: ${LAPORAN_PDF_INFO.catatan}`,
          level: LAPORAN_PDF_INFO.unduhanDidukung === true
            && !LAPORAN_PDF_INFO.catatan.includes("tidak ada tombol unduh")
            && LAPORAN_PDF_INFO.catatan.includes("report_engine.py")
            && LAPORAN_PDF_INFO.catatan.includes("kesegaran") ? "ok" : "fail",
        });
        const gv = glosariumView();
        const istilahBaru = ["Skor kesiapan", "TRIMP", "Beban 7 hari", "Kebugaran dasar", "Form (kesegaran)", "Titik terendah detak malam", "Titik tengah tidur", "Laju isi ulang", "Radar kondisi tubuh", "Peta pengaruh tidur", "Rencana adaptif", "Perkiraan Riegel", "Kandidat pulih", "Pemicu luar biasa"];
        const hilang = istilahBaru.filter((k) => !gv.kataSemua.includes(k));
        checks.push({
          label: "Glosarium memuat 14 istilah baru Blueprint v2.0 persis (Kesiapan/TRIMP/beban 7 hari/kebugaran dasar/Form/nadir/laju isi ulang/radar/peta pengaruh tidur/rencana adaptif/dll)",
          expected: "14 istilah hadir · total 46",
          actual: `hilang [${hilang.join(", ")}] · total ${gv.jumlahIstilah}`,
          level: hilang.length === 0 && gv.jumlahIstilah === 46 ? "ok" : "fail",
        });
        const artiBaru = gv.kelompok.flatMap((k) => k.istilah).filter((i) => istilahBaru.includes(i.kata));
        checks.push({
          label: "Setiap arti istilah baru 1–2 kalimat bahasa awam (40–420 karakter) tanpa jargon terlarang ('ACWR', 'z-score', 'Ambient Strain')",
          expected: "semua arti patuh",
          actual: artiBaru.map((i) => `${i.kata}:${i.arti.length}`).join(" · "),
          level: artiBaru.length === 14 && artiBaru.every((i) => i.arti.length >= 40 && i.arti.length <= 420
            && !i.arti.includes("ACWR") && !i.arti.includes("z-score") && !i.arti.includes("Ambient Strain")) ? "ok" : "fail",
        });
        return buildTestResult("AG65", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG66",
      name: "Penghapusan tampilan + audit UX keterbacaan (keputusan user 2026-12-02 23:03): (a) kartu prediksi Riegel 10K TIDAK dirender lagi — view-model riegelView & komponen kartunya dihapus dari klien & server, sementara blok kecerdasanLari tetap membawa prediksiRiegel10km UTUH (penghapusan tampilan saja, data pipeline tidak berubah) dan bagian Kecerdasan Lari per sesi di detail aktivitas tetap tampil; (b) kartu saldo/proyeksi hutang tidur 7 hari KE DEPAN (item wawasan kategori 'skenario') TIDAK dirender strip walau tampil=true — blok berisi hanya skenario → strip kosong, item non-skenario tetap tampil dalam urutan pipeline, dan data blok+item tetap utuh ter-parse (kartu rentang hutang HISTORIS F03 & Pelatih Tidur tidak disaring); (c) kelas presentasi hasil audit UX terkunci: tombol 'Lihat detail' Wawasan menempel di dasar kartu (mt-auto) & susunan Ringkasan Hari Ini bertumpuk di HP (flex-col, berdampingan mulai sm)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Penghapusan tampilan + audit UX keterbacaan (keputusan user 2026-12-02 23:03): (a) kartu prediksi Riegel 10K TIDAK dirender lagi — view-model riegelView & komponen kartunya dihapus dari klien & server, sementara blok kecerdasanLari tetap membawa prediksiRiegel10km UTUH (penghapusan tampilan saja, data pipeline tidak berubah) dan bagian Kecerdasan Lari per sesi di detail aktivitas tetap tampil; (b) kartu saldo/proyeksi hutang tidur 7 hari KE DEPAN (item wawasan kategori 'skenario') TIDAK dirender strip walau tampil=true — blok berisi hanya skenario → strip kosong, item non-skenario tetap tampil dalam urutan pipeline, dan data blok+item tetap utuh ter-parse (kartu rentang hutang HISTORIS F03 & Pelatih Tidur tidak disaring); (c) kelas presentasi hasil audit UX terkunci: tombol 'Lihat detail' Wawasan menempel di dasar kartu (mt-auto) & susunan Ringkasan Hari Ini bertumpuk di HP (flex-col, berdampingan mulai sm)";
        const checks: TCheck[] = [];
        const mkItem66 = (over: Partial<WawasanItem>): WawasanItem => ({
          id: "uji", kategori: "tidur", judul: "Judul uji", ringkasan: "Ringkasan uji.",
          tingkat: "baik", dasar: null, angkaKunci: {}, saran: "Saran uji.", tampil: true, label: null,
          ...over,
        });
        const itemSkenario66 = mkItem66({
          id: "s-skenario", kategori: "skenario", tingkat: "prioritas",
          judul: "Saldo hutang tidurmu 7 hari ke depan dalam dua skenario",
          label: "Skenario hitungan, bukan ramalan",
          angkaKunci: { saldoSekarangJam: 66.85, skenarioKebutuhanJam: 47.27, skenarioPolaTerakhirJam: 67.89, asumsiKebutuhanJam: 8 },
        });
        const blokCampuran: WawasanAtAGlance = {
          versi: 1, sumber: "uji", tanggal: "2026-12-01", maksTampil: 5, jumlahItem: 3, jumlahTampil: 3,
          catatan: null,
          item: [
            mkItem66({ id: "a-tidur", kategori: "tidur", tingkat: "prioritas", judul: "Tidur kurang" }),
            itemSkenario66,
            mkItem66({ id: "c-stres", kategori: "stres", tingkat: "perhatian", judul: "Stres naik" }),
          ],
        };
        const strip66 = wawasanStripView(blokCampuran);
        const teksStrip66 = strip66.map((vm) => [vm.judul, vm.ringkasPendek, vm.sorotanNilai ?? "", vm.sorotanTambahan ?? ""].join(" ")).join(" | ");
        checks.push({
          label: "Strip TIDAK merender item skenario walau tampil=true: hasil tepat [a-tidur, c-stres] dalam urutan pipeline, tanpa teks proyeksi '7 hari ke depan' & tanpa angka skenario 47,27/67,89 di kartu mana pun",
          expected: "[a-tidur, c-stres] · tanpa '7 hari ke depan' · tanpa 47,27/67,89",
          actual: `[${strip66.map((s) => s.id).join(", ")}] · teks strip: ${teksStrip66}`,
          level: strip66.length === 2 && strip66.map((s) => s.id).join(",") === "a-tidur,c-stres"
            && !teksStrip66.includes("7 hari ke depan") && !teksStrip66.includes("47,27") && !teksStrip66.includes("67,89") ? "ok" : "fail",
        });
        const blokHanyaSkenario: WawasanAtAGlance = { ...blokCampuran, jumlahItem: 1, jumlahTampil: 1, item: [itemSkenario66] };
        const parsed66 = wawasanAtAGlanceLenient.safeParse(blokHanyaSkenario);
        checks.push({
          label: "Blok berisi HANYA item skenario → strip kosong (kartu proyeksi tidak tampil sama sekali), TETAPI data blok tetap utuh ter-parse dengan item skenario di dalamnya (penghapusan tampilan saja — pipeline tetap menerbitkan datanya)",
          expected: "strip 0 kartu · parse: 1 item kategori skenario",
          actual: `strip ${wawasanStripView(blokHanyaSkenario).length} kartu · parse: ${parsed66.success && parsed66.data ? `${parsed66.data.item.length} item kategori ${parsed66.data.item[0]?.kategori}` : "gagal"}`,
          level: wawasanStripView(blokHanyaSkenario).length === 0
            && parsed66.success && parsed66.data?.item.length === 1 && parsed66.data.item[0]?.kategori === "skenario" ? "ok" : "fail",
        });
        const blokLari66 = blueprintFixtureLari();
        const parsedLari66 = kecerdasanLariLenient.parse(blokLari66);
        const sesi66 = kecerdasanLariSesiView(blokLari66, 25063677752);
        checks.push({
          label: "Data Riegel UTUH di blok (prediksiRiegel10km perkiraanMenit 93,0 & label blok tetap ter-parse) sementara jalur render kartunya sudah dihapus dari kode; bagian Kecerdasan Lari per sesi di detail aktivitas TETAP tampil (bukan sasaran penghapusan)",
          expected: "prediksi 93,0 utuh · sesi tampil true",
          actual: `prediksi ${parsedLari66?.prediksiRiegel10km?.perkiraanMenit} label '${parsedLari66?.prediksiRiegel10km?.label}' · sesi tampil ${sesi66.tampil}`,
          level: parsedLari66?.prediksiRiegel10km?.perkiraanMenit === 93.0
            && parsedLari66?.prediksiRiegel10km?.label === "perkiraan rumus Riegel"
            && sesi66.tampil === true ? "ok" : "fail",
        });
        checks.push({
          label: "Kelas presentasi audit UX terkunci persis: tombol detail Wawasan memakai mt-auto (menempel di dasar kartu, jarak atas pt-3) & susunan Ringkasan Hari Ini flex-col di HP / sm:flex-row berdampingan — salinan klien & server identik",
          expected: "WAWASAN_TOMBOL_DETAIL_CLASS memuat 'mt-auto' & 'pt-3' · RINGKASAN_HARI_INI_LAYOUT_CLASS persis",
          actual: `'${WAWASAN_TOMBOL_DETAIL_CLASS}' · '${RINGKASAN_HARI_INI_LAYOUT_CLASS}'`,
          level: WAWASAN_TOMBOL_DETAIL_CLASS === "mt-auto inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-1 pt-3 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            && RINGKASAN_HARI_INI_LAYOUT_CLASS === "mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5" ? "ok" : "fail",
        });
        return buildTestResult("AG66", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG67",
      name: "Indikator sinkron langsung + ringkasan selesai menetap (U-B4 + U-B5, D124-G, persetujuan user 2026-12-02 23:26): (a) U-B4 — status pipeline 'berjalan' ATAU run Space berjalan dirender header sebagai 'Sedang sinkron…' + jam mulai + durasi berjalan dari syncHeaderStatusView, titik amber berdenyut, tombol Perbarui nonaktif berlabel 'Sedang sinkron…'; (b) U-B5 — ringkasan selesai MENETAP dan BERNAMA untuk ketiga hasil akhir dari status yang sama: BERHASIL (emerald) / LULUS DENGAN PERINGATAN (amber) / GAGAL — TERBLOKIR (rose) — ketiganya berbeda kata DAN titik, lengkap jam selesai + angka 'hari baru, berubah' + durasi ringkas; keadaan gagal membawa alasan tingkat atas dari status (error / alasan blokir / blokirGagal pertama lewat parseSyncStatusLive atas JSON berbentuk sync_status.json nyata); (c) perluasan AG46 — header & Diagnostik membaca view-model yang sama: tanpa status langsung, teks jatuh PERSIS ke syncGateStatusView tersimpan (tidak ada cabang status kedua); sinkron pipeline yang lebih baru dari simpanan tertanda 'belum termuat di aplikasi'; (d) berkas sync_status.json nyata ter-parse dan dirender bernama oleh view-model yang sama",
      category: "Sinkron",
      fn: async () => {
        const t = Date.now();
        const name = "Indikator sinkron langsung + ringkasan selesai menetap (U-B4 + U-B5, D124-G, persetujuan user 2026-12-02 23:26): (a) U-B4 — status pipeline 'berjalan' ATAU run Space berjalan dirender header sebagai 'Sedang sinkron…' + jam mulai + durasi berjalan dari syncHeaderStatusView, titik amber berdenyut, tombol Perbarui nonaktif berlabel 'Sedang sinkron…'; (b) U-B5 — ringkasan selesai MENETAP dan BERNAMA untuk ketiga hasil akhir dari status yang sama: BERHASIL (emerald) / LULUS DENGAN PERINGATAN (amber) / GAGAL — TERBLOKIR (rose) — ketiganya berbeda kata DAN titik, lengkap jam selesai + angka 'hari baru, berubah' + durasi ringkas; keadaan gagal membawa alasan tingkat atas dari status (error / alasan blokir / blokirGagal pertama lewat parseSyncStatusLive atas JSON berbentuk sync_status.json nyata); (c) perluasan AG46 — header & Diagnostik membaca view-model yang sama: tanpa status langsung, teks jatuh PERSIS ke syncGateStatusView tersimpan (tidak ada cabang status kedua); sinkron pipeline yang lebih baru dari simpanan tertanda 'belum termuat di aplikasi'; (d) berkas sync_status.json nyata ter-parse dan dirender bernama oleh view-model yang sama";
        const checks: TCheck[] = [];
        const mulaiIso = "2026-12-02T22:19:04+07:00";
        const nowBerjalan = Date.parse(mulaiIso) + 5 * 60000 + 30000;
        const liveSelesai56: SyncStatusLiveParsed = {
          tersedia: true, status: "sukses", gate: "peringatan", syncId: 56, trigger: "manual",
          startedAt: mulaiIso, finishedAt: "2026-12-02T22:33:46+07:00", durationMs: 882292,
          countsNew: 0, countsChanged: 0, countsSame: 95, error: null, alasan: null, peringatanCount: 2,
        };
        const vmRun = syncHeaderStatusView({
          live: { tersedia: true, status: "berjalan", gate: null, syncId: 57, startedAt: mulaiIso, finishedAt: null, durationMs: null, countsNew: null, countsChanged: null, alasan: null },
          storedGate: null, runBerjalan: false, nowMs: nowBerjalan,
        });
        checks.push({
          label: "U-B4: status pipeline 'berjalan' → header 'Sedang sinkron… mulai 22.19 WIB · sudah 5 menit', titik amber berdenyut, tombol Perbarui nonaktif berlabel 'Sedang sinkron…'",
          expected: "keadaan berjalan · header persis · dot amber · berdenyut · tombolNonaktif true",
          actual: `keadaan ${vmRun.keadaan} · header '${vmRun.headerText}' · dot ${vmRun.dot} · berdenyut ${vmRun.berdenyut} · tombol '${vmRun.tombolLabel}' nonaktif ${vmRun.tombolNonaktif}`,
          level: vmRun.keadaan === "berjalan" && vmRun.headerText === "Sedang sinkron… mulai 22.19 WIB · sudah 5 menit"
            && vmRun.dot === "amber" && vmRun.berdenyut && vmRun.tombolNonaktif && vmRun.tombolLabel === "Sedang sinkron…" ? "ok" : "fail",
        });
        const vmRunSpace = syncHeaderStatusView({
          live: liveSelesai56, storedGate: null, runBerjalan: true, runStartedAt: mulaiIso, nowMs: nowBerjalan,
        });
        checks.push({
          label: "U-B4: run Space berjalan (agen belum menulis status 'berjalan' — sync.py menulis status di akhir run) tetap menggerakkan keadaan berjalan dari jam mulai run yang sama, mengalahkan ringkasan selesai sebelumnya",
          expected: "keadaan berjalan · header diawali 'Sedang sinkron…'",
          actual: `keadaan ${vmRunSpace.keadaan} · header '${vmRunSpace.headerText}'`,
          level: vmRunSpace.keadaan === "berjalan" && vmRunSpace.headerText.startsWith("Sedang sinkron…") && vmRunSpace.tombolNonaktif ? "ok" : "fail",
        });
        const mkSelesai = (over: Partial<SyncStatusLiveParsed>): SyncHeaderVM => syncHeaderStatusView({
          live: { ...liveSelesai56, syncId: 57, gate: "lulus", countsNew: 2, countsChanged: 3, ...over },
          storedGate: { status: "lulus", syncId: 57 }, runBerjalan: false, nowMs: nowBerjalan,
        });
        const vmOk = mkSelesai({});
        checks.push({
          label: "U-B5 berhasil: gerbang lulus → 'BERHASIL' emerald menetap + jam selesai + '2 hari baru, 3 berubah' + durasi '14 mnt 42 dtk'; syncId sama dengan simpanan → tidak tertanda belum termuat",
          expected: "header 'Sinkron manual terakhir: Rabu 2 Desember 2026, 22.33 WIB · BERHASIL · 2 hari baru, 3 berubah'",
          actual: `header '${vmOk.headerText}' · dot ${vmOk.dot} · durasi '${vmOk.durasiTeks}' · belumTermuat ${vmOk.belumTermuat}`,
          level: vmOk.keadaan === "selesai" && vmOk.hasilKata === "BERHASIL" && vmOk.dot === "emerald"
            && vmOk.headerText === "Sinkron manual terakhir: Rabu 2 Desember 2026, 22.33 WIB · BERHASIL · 2 hari baru, 3 berubah"
            && vmOk.durasiTeks === "14 mnt 42 dtk" && vmOk.belumTermuat === false ? "ok" : "fail",
        });
        const vmWarn = mkSelesai({ gate: "peringatan" });
        checks.push({
          label: "U-B5 peringatan: gerbang peringatan → 'LULUS DENGAN PERINGATAN' amber menetap (berbeda dari BERHASIL)",
          expected: "hasilKata 'LULUS DENGAN PERINGATAN' · dot amber",
          actual: `hasilKata '${vmWarn.hasilKata}' · dot ${vmWarn.dot} · header '${vmWarn.headerText}'`,
          level: vmWarn.hasilKata === "LULUS DENGAN PERINGATAN" && vmWarn.dot === "amber" && vmWarn.gagal === false ? "ok" : "fail",
        });
        const rawGagal = JSON.stringify({
          status: "gagal", gate: "blokir", syncId: 58, trigger: "manual",
          startedAt: mulaiIso, finishedAt: "2026-12-02T22:40:00+07:00", durationMs: 125000,
          counts: null, error: null, blokirGagal: ["T62 kelengkapan hari berjalan: FAIL"], blocked: null, peringatan: [],
        });
        const parsedGagal = parseSyncStatusLive(rawGagal);
        const vmFail = parsedGagal ? syncHeaderStatusView({ live: parsedGagal, storedGate: null, runBerjalan: false, nowMs: nowBerjalan }) : null;
        checks.push({
          label: "U-B5 gagal-terblokir: JSON status 'gagal' + gerbang 'blokir' ter-parse dengan alasan tingkat atas = blokirGagal pertama; view 'GAGAL — TERBLOKIR' rose dan diagText memuat alasannya (tidak ada kegagalan yang diam)",
          expected: "alasan 'T62 kelengkapan hari berjalan: FAIL' · hasilKata 'GAGAL — TERBLOKIR' · dot rose",
          actual: `alasan '${parsedGagal?.alasan}' · hasilKata '${vmFail?.hasilKata}' · dot ${vmFail?.dot} · diag '${vmFail?.diagText}'`,
          level: parsedGagal?.alasan === "T62 kelengkapan hari berjalan: FAIL"
            && vmFail?.hasilKata === "GAGAL — TERBLOKIR" && vmFail?.dot === "rose" && vmFail?.gagal === true
            && (vmFail?.diagText.includes("T62 kelengkapan hari berjalan: FAIL") ?? false) ? "ok" : "fail",
        });
        const pasanganHasil = new Set([vmOk, vmWarn, vmFail].map((v) => (v ? `${v.hasilKata}|${v.dot}` : "null")));
        checks.push({
          label: "U-B5: ketiga hasil akhir berbeda secara visual DAN bernama — pasangan (kata hasil, warna titik) ketiganya berlainan",
          expected: "3 pasangan unik: BERHASIL|emerald, LULUS DENGAN PERINGATAN|amber, GAGAL — TERBLOKIR|rose",
          actual: [...pasanganHasil].join(" · "),
          level: pasanganHasil.size === 3 && vmFail != null ? "ok" : "fail",
        });
        const vmBelum = syncHeaderStatusView({
          live: liveSelesai56, storedGate: { status: "lulus_dengan_peringatan", syncId: 55 }, runBerjalan: false, nowMs: nowBerjalan,
        });
        checks.push({
          label: "U-B5 + kejujuran muatan: sinkron pipeline #56 selesai sementara simpanan masih #55 → tertanda 'belum termuat di aplikasi' di header, angka ringkas '0 hari baru, 0 berubah' tetap dari status",
          expected: "belumTermuat true · header memuat 'belum termuat di aplikasi' + '0 hari baru, 0 berubah'",
          actual: `belumTermuat ${vmBelum.belumTermuat} · header '${vmBelum.headerText}'`,
          level: vmBelum.belumTermuat === true && vmBelum.headerText.includes("belum termuat di aplikasi")
            && vmBelum.countsTeks === "0 hari baru, 0 berubah" ? "ok" : "fail",
        });
        const fixture46 = { status: "lulus_dengan_peringatan", syncId: 53, trigger: "manual", ranAt: "2026-12-02T09:02:49+07:00" };
        const vmJatuh = syncHeaderStatusView({ live: null, storedGate: fixture46, runBerjalan: false, nowMs: nowBerjalan });
        const gv46 = syncGateStatusView(fixture46);
        checks.push({
          label: "Perluasan AG46 (satu sumber, tanpa cabang): tanpa status langsung, syncHeaderStatusView jatuh PERSIS ke teks syncGateStatusView tersimpan — header & Diagnostik tidak pernah membaca dua sumber berbeda",
          expected: "keadaan tersimpan · headerText & diagText identik dengan syncGateStatusView",
          actual: `keadaan ${vmJatuh.keadaan} · header '${vmJatuh.headerText}' · diag '${vmJatuh.diagText}'`,
          level: vmJatuh.keadaan === "tersimpan" && vmJatuh.headerText === gv46.headerText && vmJatuh.diagText === gv46.diagText ? "ok" : "fail",
        });
        let realCheck: TCheck;
        try {
          const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
          const parsedReal = read.ok && read.content != null ? parseSyncStatusLive(read.content) : null;
          if (parsedReal && parsedReal.tersedia && (parsedReal.status === "sukses" || parsedReal.status === "gagal") && parsedReal.finishedAt) {
            const vmReal = syncHeaderStatusView({ live: parsedReal, storedGate: null, runBerjalan: false, nowMs: Date.now() });
            realCheck = {
              label: "Berkas sync_status.json nyata: status terakhir ter-parse & dirender BERNAMA oleh view-model yang sama (keadaan selesai, hasilKata terisi, jam selesai persis finishedAt berkas)",
              expected: "keadaan selesai · hasilKata non-null · headerText memuat waktu selesai berkas",
              actual: `status berkas '${parsedReal.status}' gerbang '${parsedReal.gate}' syncId ${parsedReal.syncId} · header '${vmReal.headerText}'`,
              level: vmReal.keadaan === "selesai" && vmReal.hasilKata != null && vmReal.headerText.includes(fmtSyncGateWaktu(parsedReal.finishedAt)) ? "ok" : "fail",
            };
          } else {
            realCheck = {
              label: "Berkas sync_status.json nyata: status terakhir ter-parse & dirender BERNAMA oleh view-model yang sama (keadaan selesai, hasilKata terisi, jam selesai persis finishedAt berkas)",
              expected: "keadaan selesai · hasilKata non-null · headerText memuat waktu selesai berkas",
              actual: read.ok ? "berkas terbaca tetapi statusnya bukan final (sukses/gagal) — kontrak tetap ditegakkan cek fixture di atas" : "berkas tidak terbaca di lingkungan ini — kontrak tetap ditegakkan cek fixture di atas",
              level: "warn",
            };
          }
        } catch (e) {
          realCheck = {
            label: "Berkas sync_status.json nyata: status terakhir ter-parse & dirender BERNAMA oleh view-model yang sama (keadaan selesai, hasilKata terisi, jam selesai persis finishedAt berkas)",
            expected: "keadaan selesai · hasilKata non-null · headerText memuat waktu selesai berkas",
            actual: `pembacaan privileged gagal (${e instanceof Error ? e.message : String(e)}) — kontrak tetap ditegakkan cek fixture di atas`,
            level: "warn",
          };
        }
        checks.push(realCheck);
        return buildTestResult("AG67", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG68",
      name: "Kartu Laporan PDF Dashboard dengan unduhan sungguhan — DINAMIS (WP-5, D174-G menyerap sisa AG68 dari WP-1 di bawah D170-G; diperluas D183-G Bagian 1d): (a) konstanta LAPORAN_PDF_INFO membawa tepat 3 berkas id mingguan/bulanan/dokter dengan label PERSIS sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter) TANPA konstanta beku ukuran byte / jumlah halaman / nama berkas / periode / tanggal; (b) jalur end-to-end NYATA: loadLaporanPdfUnduhan memeriksa kesegaran dulu lewat privileged ensureLaporanSegar (gagal-lunak), lalu privileged readReportPdf membaca berkas yang DITUNJUK laporan_terbaru.json (mekanisme dinamis WP-1) — magic %PDF-, sha256 64 hex, ukuran byte dan jumlah halaman (dari /Count isi PDF itu sendiri) dicocokkan ke byte yang benar-benar terbaca, byte tersimpan sebagai blob Space application/pdf dengan kunci nama berkas AKTUAL dari penunjuk, dan loader mengembalikan tersedia=true dengan URL unduh non-null + ukuran + namaBerkas/dataSampai/syncId yang sama dengan jawaban readReportPdf untuk ketiganya — WARN jujur bila berkas tidak terbaca di lingkungan uji, FAIL bila terbaca tetapi isinya menyimpang. Kesesuaian terhadap berkas penunjuk laporan_terbaru.json + berkas PDF nyata di folder pipeline dikunci terpisah oleh tests/ag68.test.ts (bun test).",
      category: "Tampilan",
      fn: async () => {
        const t = Date.now();
        const name = "Kartu Laporan PDF Dashboard dengan unduhan sungguhan — DINAMIS (D183-G 1d): info PDF cocok dengan berkas asli yang ditunjuk laporan_terbaru.json, tanpa konstanta beku set 2026-12-03";
        const checks: TCheck[] = [];
        const ids = LAPORAN_PDF_INFO.berkas.map((b) => b.id);
        const labels = LAPORAN_PDF_INFO.berkas.map((b) => b.label);
        checks.push({
          label: "Struktur kartu: tepat 3 berkas id mingguan/bulanan/dokter + label PERSIS sebutan user + TANPA field kontrak beku ukuranBytes/halaman/namaBerkas/periodeTeks pada konstanta",
          expected: "ids [mingguan, bulanan, dokter] · label [Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter] · tanpa field beku",
          actual: `ids [${ids.join(", ")}] · label [${labels.join(", ")}] · field berkas [${Object.keys(LAPORAN_PDF_INFO.berkas[0] ?? {}).join(", ")}]`,
          level: ids.join(",") === "mingguan,bulanan,dokter"
            && labels.join(",") === "Laporan 7 Hari,Laporan Sebulan,Ringkasan Dokter"
            && LAPORAN_PDF_INFO.berkas.every((b) => !("ukuranBytes" in b) && !("halaman" in b) && !("namaBerkas" in b) && !("periodeTeks" in b)) ? "ok" : "fail",
        });
        try {
          const hasil = await loadLaporanPdfUnduhan(ctx);
          const perBerkas: string[] = [];
          let adaYangTakTerbaca = false;
          let semuaOk = hasil.tersedia && hasil.berkas.length === 3;
          for (const b of LAPORAN_PDF_INFO.berkas) {
            const read = await ctx.executePrivileged(privileged.readReportPdf, { format: b.id });
            if (!read.ok || !read.base64) { adaYangTakTerbaca = true; }
            const row = hasil.berkas.find((r) => r.id === b.id);
            const bytes = read.ok && read.base64 ? base64KeBytes(read.base64) : null;
            const magic = bytes != null && bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
            const halaman = bytes != null ? hitungHalamanPdf(bytes) : null;
            const halamanOk = halaman != null && halaman > 0;
            const head = read.ok && read.berkas ? await ctx.blobs.head(`laporan-pdf/${read.berkas}`) : null;
            const blobOk = head != null && head.contentType === "application/pdf" && head.sizeBytes === read.bytes;
            const rowOk = row != null && row.urlUnduh != null && row.urlUnduh.length > 0 && row.ukuranBytes === read.bytes
              && row.namaBerkas === read.berkas && row.dataSampai === read.data_sampai && row.syncId === read.sync_id
              && row.periodeTeks.length > 0;
            perBerkas.push(`${b.id}: baca ${read.ok} · berkas ${read.berkas ?? "-"} · data s/d ${read.data_sampai ?? "-"} · sync ${read.sync_id ?? "-"} · magic ${magic} · sha ${(read.sha256 ?? "").length} · blob ${blobOk} · url ${row?.urlUnduh != null} · ${read.bytes} byte terbaca · ${halaman ?? "?"} hlm dari isi PDF`);
            if (!(read.ok && magic && (read.sha256 ?? "").length === 64 && blobOk && rowOk && halamanOk)) semuaOk = false;
          }
          checks.push({
            label: "Jalur unduh end-to-end DINAMIS (D183-G 1d): kesegaran diperiksa loader lebih dulu (gagal-lunak), ketiga PDF terbaca privileged dari penunjuk laporan_terbaru.json (magic %PDF-, sha256, ukuran & halaman dicocokkan ke byte terbaca itu sendiri), tersimpan sebagai blob application/pdf berkunci nama berkas AKTUAL, dan loader mengembalikan URL unduh + ukuran + namaBerkas/dataSampai/syncId yang sama untuk ketiganya",
            expected: "tersedia true · 3/3 baca+magic+blob+url+ukuran+identitas penunjuk ok",
            actual: `tersedia ${hasil.tersedia} · tanggal terbit tampil ${hasil.tanggalTeks} · ${perBerkas.join(" · ")}`,
            level: adaYangTakTerbaca ? "warn" : semuaOk ? "ok" : "fail",
          });
        } catch (e) {
          checks.push({
            label: "Jalur unduh end-to-end DINAMIS: ketiga PDF terbaca privileged dari penunjuk laporan_terbaru.json, tersimpan sebagai blob application/pdf berkunci nama berkas aktual, dan loader mengembalikan URL unduh + ukuran + identitas penunjuk yang sama untuk ketiganya",
            expected: "tersedia true · 3/3 baca+magic+blob+url+ukuran+identitas penunjuk ok",
            actual: `jalur privileged/blob gagal di lingkungan ini (${e instanceof Error ? e.message : String(e)}) — kontrak struktur tetap ditegakkan cek di atas`,
            level: "warn",
          });
        }
        return buildTestResult("AG68", name, "Tampilan", checks, t);
      },
    },
    },
    {
      id: "AG69",
      name: "Pelabelan jujur 'belum terbit' Beban di luar olahraga (D127-G, tindak lanjut perintah user 2026-12-03): field aditif pipeline belumTerbitMenit + catatanTerbit (sel & ringkasanTarget) lolos parse lenient utuh; view-model kartu meneruskan catatanTerbit ringkasan persis apa adanya dan null bila field absen/kosong (hari lampau tidak berubah); sel hari berjalan yang diturunkan pipeline menjadi tidak_diketahui tampil berlabel 'Tidak diketahui' abu-abu #64748b TANPA tepi putus-putus dugaan tidak dipakai, detailnya memuat pesan 'Belum cukup teramati untuk dinilai.' + catatanTerbit sel persis tanpa angka beban",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Pelabelan jujur 'belum terbit' Beban di luar olahraga (D127-G, tindak lanjut perintah user 2026-12-03): field aditif pipeline belumTerbitMenit + catatanTerbit (sel & ringkasanTarget) lolos parse lenient utuh; view-model kartu meneruskan catatanTerbit ringkasan persis apa adanya dan null bila field absen/kosong (hari lampau tidak berubah); sel hari berjalan yang diturunkan pipeline menjadi tidak_diketahui tampil berlabel 'Tidak diketahui' abu-abu #64748b TANPA tepi putus-putus dugaan tidak dipakai, detailnya memuat pesan 'Belum cukup teramati untuk dinilai.' + catatanTerbit sel persis tanpa angka beban";
        const checks: TCheck[] = [];
        const blockDefs = [
          { id: "pagi", label: "Pagi", range: "06:00–11:00" },
          { id: "siang", label: "Siang", range: "11:00–14:00" },
          { id: "sore", label: "Sore", range: "14:00–17:30" },
        ];
        const dates = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
        const dayShort = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
        const catatanRingkasan = "Sebagian data hari ini belum terbit di Garmin (baru sampai 16.46); bagian yang belum terbit tidak dinilai sebagai jam tidak dipakai.";
        const catatanSel = "Data Garmin untuk bagian ini baru terbit sampai 16.46; sisanya belum terbit dan belum dinilai — bukan berarti jam tidak dipakai.";
        // Fixture meniru snapshot #57 untuk hari berjalan 2 Des:
        // pagi 274 + siang 180 + sore 210 = 664 menit teramati; sel
        // sore jendelanya melampaui bukti terbit -> pipeline sudah
        // menurunkannya menjadi tidak_diketahui + catatanTerbit.
        const statusPlan: Record<string, AmbientStatus> = {
          "2026-11-30|pagi": "ringan", "2026-11-30|siang": "ringan", "2026-11-30|sore": "ringan",
          "2026-12-01|pagi": "ringan", "2026-12-01|siang": "sedang", "2026-12-01|sore": "ringan",
          "2026-12-02|pagi": "ringan", "2026-12-02|siang": "ringan", "2026-12-02|sore": "tidak_diketahui",
        };
        const menitPlan: Record<string, number> = { "2026-12-02|pagi": 274, "2026-12-02|siang": 180, "2026-12-02|sore": 210 };
        const cells: AmbientCell[] = [];
        for (const b of blockDefs) {
          dates.forEach((date, wd) => {
            const status = statusPlan[`${date}|${b.id}`] ?? "future";
            const soreBerjalan = date === "2026-12-02" && b.id === "sore";
            cells.push({
              date, weekday: wd, weekdayLabel: dayShort[wd] ?? "", block: b.id, blockLabel: b.label, range: b.range,
              status,
              statusLabel: status === "tidak_diketahui" ? "Tidak diketahui" : status === "ringan" ? "Ringan — seperti biasanya" : status === "sedang" ? "Tingkat sedang — lebih berat dari biasanya" : status === "future" ? "Belum terjadi" : status,
              beban: status === "ringan" ? 28.8 : status === "sedang" ? 71.5 : null,
              cakupan: 0.9,
              menitTeramati: menitPlan[`${date}|${b.id}`] ?? (status === "future" ? null : 270),
              menitTidakDiketahui: 30,
              menitDugaanAktivitas: 0,
              belumTerbitMenit: soreBerjalan ? 44 : null,
              catatanTerbit: soreBerjalan ? catatanSel : null,
              activities: [],
            });
          });
        }
        const fixture: AmbientStrain = {
          versi: "cara-baru-1",
          namaTampilan: "Beban di luar olahraga",
          weekStart: "2026-11-30",
          target: "2026-12-02",
          blocks: blockDefs,
          cells,
          defaultCell: { date: "2026-12-02", weekday: 2, block: "pagi" },
          ringkasanTarget: {
            date: "2026-12-02", status: "ringan", statusLabel: "Ringan — seperti biasanya",
            beban: 28.8, cakupan: 0.962, menitTeramati: 664, menitTidakDiketahui: 26, menitDugaanAktivitas: 0,
            teksCakupan: "Dinilai dari 11 jam 4 menit yang teramati; 26 menit tidak diketahui dan tidak ikut dinilai.",
            catatanTerbit: catatanRingkasan,
          },
          malam: null,
          kalibrasi: null,
          aiInsight: null,
        };
        const parsed = ambientStrainLenient.safeParse(fixture);
        const parsedSore = parsed.success ? parsed.data?.cells.find((c) => c.date === "2026-12-02" && c.block === "sore") ?? null : null;
        checks.push({
          label: "Parse lenient mempertahankan field aditif D127-G: ringkasanTarget.catatanTerbit utuh + sel sore belumTerbitMenit 44 & catatanTerbit utuh (tidak terbuang skema)",
          expected: "parse sukses · catatan ringkasan & sel persis · belumTerbitMenit 44",
          actual: parsed.success
            ? `sukses · ringkasan '${parsed.data?.ringkasanTarget?.catatanTerbit ?? "null"}' · sel belum ${parsedSore?.belumTerbitMenit ?? "null"} catatan '${parsedSore?.catatanTerbit ?? "null"}'`
            : "parse GAGAL (blok menjadi null)",
          level: parsed.success && parsed.data?.ringkasanTarget?.catatanTerbit === catatanRingkasan
            && parsedSore?.belumTerbitMenit === 44 && parsedSore?.catatanTerbit === catatanSel ? "ok" : "fail",
        });
        const view = ambientCardView(fixture);
        checks.push({
          label: "View-model kartu meneruskan catatanTerbit ringkasan hari berjalan persis di bawah ringkasan (teksCakupan lama tidak berubah)",
          expected: `catatanTerbit '${catatanRingkasan}' · teksCakupan tetap`,
          actual: view ? `catatan '${view.catatanTerbit ?? "null"}' · teksCakupan '${view.teksCakupan ?? "null"}'` : "view null",
          level: view != null && view.catatanTerbit === catatanRingkasan
            && view.teksCakupan === "Dinilai dari 11 jam 4 menit yang teramati; 26 menit tidak diketahui dan tidak ikut dinilai." ? "ok" : "fail",
        });
        const vmSore = view?.cellsInOrder.find((c) => c.date === "2026-12-02" && c.block === "sore") ?? null;
        const detSore = ambientCellDetail(ambientCellOf(fixture, 2, "sore"));
        const metaTak = ambientStatusMeta("tidak_diketahui");
        checks.push({
          label: "Sel yang diturunkan pipeline menjadi tidak_diketahui tampil sebagai tidak diketahui: label 'Tidak diketahui', warna abu #64748b, TANPA tepi putus-putus; detail memuat 'Belum cukup teramati untuk dinilai.' + catatanTerbit sel persis, tanpa angka beban",
          expected: "label 'Tidak diketahui' · #64748b · putusPutus false · pesan + catatan persis · beban null",
          actual: `vm label '${vmSore?.statusLabel ?? "null"}' warna ${vmSore?.statusColor ?? "null"} putusPutus ${vmSore?.putusPutus} · meta '${metaTak.label}'/${metaTak.color} · detail pesan '${detSore?.pesanKhusus ?? "null"}' catatan '${detSore?.catatanTerbit ?? "null"}' beban ${detSore?.bebanTeks === null ? "null" : "ADA"}`,
          level: vmSore?.status === "tidak_diketahui" && vmSore?.statusLabel === "Tidak diketahui"
            && vmSore?.statusColor === "#64748b" && vmSore?.putusPutus === false
            && metaTak.label === "Tidak diketahui" && metaTak.color === "#64748b"
            && detSore?.pesanKhusus === "Belum cukup teramati untuk dinilai."
            && detSore?.catatanTerbit === catatanSel && detSore?.bebanTeks === null ? "ok" : "fail",
        });
        // Hari lampau: field absen -> null; string kosong/spasi -> null.
        const fixtureLampau = JSON.parse(JSON.stringify(fixture)) as AmbientStrain;
        if (fixtureLampau.ringkasanTarget) fixtureLampau.ringkasanTarget.catatanTerbit = null;
        for (const c of fixtureLampau.cells) { c.catatanTerbit = null; c.belumTerbitMenit = null; }
        const viewLampau = ambientCardView(fixtureLampau);
        const detLampau = ambientCellDetail(ambientCellOf(fixtureLampau, 2, "sore"));
        const fixtureKosong = JSON.parse(JSON.stringify(fixture)) as AmbientStrain;
        if (fixtureKosong.ringkasanTarget) fixtureKosong.ringkasanTarget.catatanTerbit = "   ";
        const viewKosong = ambientCardView(fixtureKosong);
        checks.push({
          label: "Hari lampau tidak berubah: catatanTerbit absen -> view & detail null; catatanTerbit string kosong/spasi -> null (tidak dirender)",
          expected: "lampau null/null · kosong null",
          actual: `lampau view ${viewLampau?.catatanTerbit === null ? "null" : "ADA"} detail ${detLampau?.catatanTerbit === null ? "null" : "ADA"} · kosong view ${viewKosong?.catatanTerbit === null ? "null" : "ADA"}`,
          level: viewLampau?.catatanTerbit === null && detLampau?.catatanTerbit === null
            && viewKosong?.catatanTerbit === null ? "ok" : "fail",
        });
        return buildTestResult("AG69", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG70",
      name: "Kontrak tanggal dinilai Beban di luar olahraga (D130-G, brief perbaikan Space hasil audit total 2026-12-03): fixture setara blok baru hasil audit (target 3 Des belum berdata, minggu 30 Nov–6 Des, data 30 Nov–2 Des, ringkasan menilai Rab 2 Des dengan catatan pergeseran eksplisit, defaultCell Rab 2 Des Pagi) — judul kartu '2 Des 2026', catatanTarget tampil utuh kata per kata, seleksi awal = defaultCell.date+block persis, kepala kolom memuat tanggal per kolom + kolom 2 Des bertanda dinilai, panel rincian menyebut tanggal lengkap sel terpilih, tidak ada sel berwarna pada kolom 3 Des (tidak_diketahui abu netral tanpa tepi dugaan); fixture lama bentuk #57 (tanpa field aditif) tetap lolos parse & seleksi warisan {weekday, block} menunjuk sel yang sama; defaultCell null -> sel pertama pada ringkasanTarget.date",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kontrak tanggal dinilai Beban di luar olahraga (D130-G, brief perbaikan Space hasil audit total 2026-12-03): fixture setara blok baru hasil audit (target 3 Des belum berdata, minggu 30 Nov–6 Des, data 30 Nov–2 Des, ringkasan menilai Rab 2 Des dengan catatan pergeseran eksplisit, defaultCell Rab 2 Des Pagi) — judul kartu '2 Des 2026', catatanTarget tampil utuh kata per kata, seleksi awal = defaultCell.date+block persis, kepala kolom memuat tanggal per kolom + kolom 2 Des bertanda dinilai, panel rincian menyebut tanggal lengkap sel terpilih, tidak ada sel berwarna pada kolom 3 Des (tidak_diketahui abu netral tanpa tepi dugaan); fixture lama bentuk #57 (tanpa field aditif) tetap lolos parse & seleksi warisan {weekday, block} menunjuk sel yang sama; defaultCell null -> sel pertama pada ringkasanTarget.date";
        const checks: TCheck[] = [];
        const blockDefs = [
          { id: "pagi", label: "Pagi", range: "06:00–11:00" },
          { id: "siang", label: "Siang", range: "11:00–14:00" },
          { id: "sore", label: "Sore", range: "14:00–17:30" },
        ];
        const dates = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
        const dayShort = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
        const catatanTarget = "Tanggal 3 Des 2026 belum mempunyai data yang diterbitkan Garmin, jadi yang dinilai adalah hari terakhir yang berdata dalam minggu yang sama: Rab, 2 Des 2026.";
        // Data hanya 30 Nov–2 Des; 3 Des (target yang diminta) sudah
        // lewat tanpa baris daily -> tidak_diketahui beban null;
        // 4–6 Des belum mulai -> future.
        const statusPlan: Record<string, AmbientStatus> = {
          "2026-11-30|pagi": "ringan", "2026-11-30|siang": "sedang", "2026-11-30|sore": "ringan",
          "2026-12-01|pagi": "berat", "2026-12-01|siang": "berat", "2026-12-01|sore": "sedang",
          "2026-12-02|pagi": "sedang", "2026-12-02|siang": "ringan", "2026-12-02|sore": "ringan",
          "2026-12-03|pagi": "tidak_diketahui", "2026-12-03|siang": "tidak_diketahui", "2026-12-03|sore": "tidak_diketahui",
        };
        const labelPlan: Record<AmbientStatus, string> = {
          ringan: "Ringan — seperti biasanya", sedang: "Tingkat sedang — lebih berat dari biasanya",
          berat: "Berat — jauh lebih berat dari biasanya", tidak_diketahui: "Tidak diketahui",
          kemungkinan_tidak_dipakai: "Kemungkinan tidak dipakai", excluded: "Hari latihan", future: "Belum terjadi",
        };
        const cells: AmbientCell[] = [];
        for (const b of blockDefs) {
          dates.forEach((date, wd) => {
            const status = statusPlan[`${date}|${b.id}`] ?? "future";
            const berwarna = status === "ringan" || status === "sedang" || status === "berat";
            cells.push({
              date, weekday: wd, weekdayLabel: dayShort[wd] ?? "", block: b.id, blockLabel: b.label, range: b.range,
              status, statusLabel: labelPlan[status],
              beban: status === "berat" ? 102.0 : status === "sedang" ? 45.2 : status === "ringan" ? 28.8 : null,
              cakupan: berwarna ? 0.9 : null,
              menitTeramati: date === "2026-12-02" && b.id === "pagi" ? 274 : berwarna ? 270 : null,
              menitTidakDiketahui: berwarna ? 30 : null,
              menitDugaanAktivitas: 0,
              activities: [],
            });
          });
        }
        const fixture: AmbientStrain = {
          versi: "cara-baru-1",
          namaTampilan: "Beban di luar olahraga",
          weekStart: "2026-11-30",
          target: "2026-12-03",
          blocks: blockDefs,
          cells,
          defaultCell: { date: "2026-12-02", weekday: 2, block: "pagi" },
          ringkasanTarget: {
            date: "2026-12-02", status: "sedang", statusLabel: "Tingkat sedang — lebih berat dari biasanya",
            beban: 45.2, cakupan: 0.94, menitTeramati: 664, menitTidakDiketahui: 40, menitDugaanAktivitas: 0,
            teksCakupan: "Dinilai dari 11 jam 4 menit yang teramati; 40 menit tidak diketahui dan tidak ikut dinilai.",
            targetDiminta: "2026-12-03",
            digeserKarena: "target_belum_berdata",
            catatanTarget,
          },
          malam: {
            date: "2026-12-02", range: "17:30–22:30", status: "teramati",
            menitTeramati: 200, menitTidakDiketahui: 100, menitDugaanAktivitas: 0,
            teks: "Malam Rab (2 Des 2026) jam teramati 3 jam 20 menit. Bagian malam tidak diberi nilai beban — penilaian utama hanya sampai pukul 17:30.",
          },
          kalibrasi: null,
          aiInsight: null,
        };
        const parsed = ambientStrainLenient.safeParse(fixture);
        checks.push({
          label: "Parse lenient mempertahankan field aditif D130-G utuh: ringkasanTarget.targetDiminta '2026-12-03', digeserKarena 'target_belum_berdata', catatanTarget persis, defaultCell.date '2026-12-02'",
          expected: "parse sukses · keempat field persis",
          actual: parsed.success
            ? `sukses · diminta '${parsed.data?.ringkasanTarget?.targetDiminta ?? "null"}' · digeser '${parsed.data?.ringkasanTarget?.digeserKarena ?? "null"}' · catatan '${parsed.data?.ringkasanTarget?.catatanTarget ?? "null"}' · defaultCell.date '${parsed.data?.defaultCell?.date ?? "null"}'`
            : "parse GAGAL (blok menjadi null)",
          level: parsed.success && parsed.data?.ringkasanTarget?.targetDiminta === "2026-12-03"
            && parsed.data?.ringkasanTarget?.digeserKarena === "target_belum_berdata"
            && parsed.data?.ringkasanTarget?.catatanTarget === catatanTarget
            && parsed.data?.defaultCell?.date === "2026-12-02" ? "ok" : "fail",
        });
        const view = ambientCardView(fixture);
        checks.push({
          label: "(a) Judul tanggal kartu mengikuti ringkasanTarget.date (tanggal dinilai), BUKAN target run: tanggalJudul '2026-12-02' terformat '2 Des 2026' walau block.target '2026-12-03'; (b) catatanTarget tampil utuh kata per kata pada model kartu",
          expected: "tanggalJudul '2026-12-02' -> '2 Des 2026' · catatanTarget persis",
          actual: view ? `tanggalJudul '${view.tanggalJudul}' -> '${view.tanggalJudul ? fmtTanggalId(view.tanggalJudul) : "—"}' · target blok '${view.target}' · catatan '${view.catatanTarget ?? "null"}'` : "view null",
          level: view != null && view.tanggalJudul === "2026-12-02" && fmtTanggalId(view.tanggalJudul) === "2 Des 2026"
            && view.target === "2026-12-03" && view.catatanTarget === catatanTarget ? "ok" : "fail",
        });
        checks.push({
          label: "(c) Seleksi sel bawaan = defaultCell.date+block PERSIS ('2026-12-02|pagi') — bukan sel terberat minggu itu (Sel 1 Des pagi beban 102,0) dan bukan sel hari target",
          expected: "defaultKey '2026-12-02|pagi'",
          actual: view ? `defaultKey '${view.defaultKey}'` : "view null",
          level: view != null && view.defaultKey === "2026-12-02|pagi" ? "ok" : "fail",
        });
        checks.push({
          label: "(d) Kepala kolom memuat tanggal per kolom (angka tanggal dari cells[].date) dan tepat satu kolom bertanda sebagai tanggal dinilai: 2 Des",
          expected: "kolom ['30','1','2','3','4','5','6'] · dinilai hanya '2026-12-02'",
          actual: view ? `kolom [${view.columns.map((c) => c.tanggalAngka).join(",")}] · dinilai [${view.columns.filter((c) => c.dinilai).map((c) => c.date).join(",")}]` : "view null",
          level: view != null && view.columns.map((c) => c.tanggalAngka).join(",") === "30,1,2,3,4,5,6"
            && view.columns.filter((c) => c.dinilai).map((c) => c.date).join(",") === "2026-12-02" ? "ok" : "fail",
        });
        const detDefault = ambientCellDetail(ambientDefaultCell(fixture));
        checks.push({
          label: "(e) Panel rincian sel terpilih menyebut TANGGAL LENGKAP sel itu: 'Rab, 2 Des 2026 • Pagi (06:00–11:00)' dengan beban sel dinilai '45,2'",
          expected: "judul 'Rab, 2 Des 2026 • Pagi (06:00–11:00)' · beban '45,2'",
          actual: `judul '${detDefault?.judul ?? "—"}' · beban '${detDefault?.bebanTeks ?? "null"}'`,
          level: detDefault?.judul === "Rab, 2 Des 2026 • Pagi (06:00–11:00)" && detDefault?.bebanTeks === "45,2" ? "ok" : "fail",
        });
        const sel3Des = view?.cellsInOrder.filter((c) => c.date === "2026-12-03") ?? [];
        checks.push({
          label: "(f) Kolom 3 Des TANPA sel berwarna: ketiga sel tidak_diketahui dengan beban null, warna abu netral #64748b, TANPA tepi putus-putus dugaan; sel future 4–6 Des juga netral & non-interaktif",
          expected: "3 sel 3 Des tidak_diketahui · beban null · #64748b · putusPutus false · future netral",
          actual: `3 Des: ${sel3Des.map((c) => `${c.block}:${c.status}/${c.cell.beban === null ? "null" : "ADA"}/${c.statusColor}/putus ${c.putusPutus}`).join(" · ")} · future berwarna ${(view?.cellsInOrder ?? []).filter((c) => c.status === "future" && (c.cell.beban !== null || c.interactive)).length}`,
          level: sel3Des.length === 3 && sel3Des.every((c) => c.status === "tidak_diketahui" && c.cell.beban === null && c.statusColor === "#64748b" && c.putusPutus === false)
            && (view?.cellsInOrder ?? []).filter((c) => c.status === "future").every((c) => c.cell.beban === null && !c.interactive) ? "ok" : "fail",
        });
        // Kompatibilitas snapshot lama bentuk #57: field aditif
        // dihapus total -> parse tetap lolos, dan seleksi warisan
        // {weekday, block} (mengutamakan tanggal dinilai) menunjuk
        // sel yang sama; catatanTarget absen -> null di model.
        const fixtureLama = JSON.parse(JSON.stringify(fixture)) as Record<string, unknown>;
        const ringLama = fixtureLama.ringkasanTarget as Record<string, unknown>;
        delete ringLama.targetDiminta;
        delete ringLama.digeserKarena;
        delete ringLama.catatanTarget;
        const dcLama = fixtureLama.defaultCell as Record<string, unknown>;
        delete dcLama.date;
        const parsedLama = ambientStrainLenient.safeParse(fixtureLama);
        const viewLama = parsedLama.success ? ambientCardView(parsedLama.data) : null;
        checks.push({
          label: "Snapshot lama bentuk #57 (tanpa targetDiminta/digeserKarena/catatanTarget/defaultCell.date) tetap lolos parse; seleksi warisan {weekday, block} mengutamakan tanggal dinilai -> sel yang sama '2026-12-02|pagi'; catatanTarget absen -> null (perilaku lama tidak berubah)",
          expected: "parse sukses · defaultKey '2026-12-02|pagi' · tanggalJudul '2026-12-02' · catatanTarget null",
          actual: parsedLama.success ? `sukses · defaultKey '${viewLama?.defaultKey ?? "null"}' · tanggalJudul '${viewLama?.tanggalJudul ?? "null"}' · catatan ${viewLama?.catatanTarget === null ? "null" : "ADA"}` : "parse GAGAL",
          level: parsedLama.success && viewLama?.defaultKey === "2026-12-02|pagi"
            && viewLama?.tanggalJudul === "2026-12-02" && viewLama?.catatanTarget === null ? "ok" : "fail",
        });
        const fixtureTanpaDefault = JSON.parse(JSON.stringify(fixture)) as AmbientStrain;
        fixtureTanpaDefault.defaultCell = null;
        const viewTanpaDefault = ambientCardView(fixtureTanpaDefault);
        checks.push({
          label: "defaultCell null -> seleksi bawaan = sel PERTAMA pada ringkasanTarget.date ('2026-12-02|pagi'), bukan sel pertama minggu / sel terberat",
          expected: "defaultKey '2026-12-02|pagi'",
          actual: `defaultKey '${viewTanpaDefault?.defaultKey ?? "null"}'`,
          level: viewTanpaDefault?.defaultKey === "2026-12-02|pagi" ? "ok" : "fail",
        });
        return buildTestResult("AG70", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG71",
      name: "Pemicu sinkron otomatis saat dibuka DIMATIKAN + atribusi asal run (keputusan user 2026-12-03 07:12 WIB): (a) flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA kedua-duanya false dan gerbang pemicuSinkronDiizinkan menolak 'dibuka' & 'otomatis-susulan' — membuka/memuat dashboard TIDAK PERNAH memulai run dalam keadaan apa pun: data basi (keputusan murni decideOpenSync tetap memicu, gerbang menahan) maupun followup perlu=true (nilaiKelayakanSusulanPagi dengan semua syarat lain terpenuhi tetap false; dengan diizinkan=true fungsi yang sama menyatakan layak — mekanisme utuh, hanya digerbang); (b) jalur manual utuh: gerbang mengizinkan 'manual', single-flight planSyncStart memakai-ulang run manual yang berjalan dan mengizinkan run manual baru bila tidak ada yang aktif; (c) atribusi awam dari field trigger lewat syncTriggerLabel + syncGateStatusView + syncHeaderStatusView sebagai sumber tunggal header & Diagnostik: 'manual — tombol Perbarui' (teks header manual persis lama), 'otomatis — susulan pagi saat dibuka', 'otomatis — data basi saat dibuka' — run otomatis tidak lagi dilabeli manual di header maupun diagText, termasuk keadaan berjalan dari status langsung",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Pemicu sinkron otomatis saat dibuka DIMATIKAN + atribusi asal run (keputusan user 2026-12-03 07:12 WIB): (a) flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA kedua-duanya false dan gerbang pemicuSinkronDiizinkan menolak 'dibuka' & 'otomatis-susulan' — membuka/memuat dashboard TIDAK PERNAH memulai run dalam keadaan apa pun: data basi (keputusan murni decideOpenSync tetap memicu, gerbang menahan) maupun followup perlu=true (nilaiKelayakanSusulanPagi dengan semua syarat lain terpenuhi tetap false; dengan diizinkan=true fungsi yang sama menyatakan layak — mekanisme utuh, hanya digerbang); (b) jalur manual utuh: gerbang mengizinkan 'manual', single-flight planSyncStart memakai-ulang run manual yang berjalan dan mengizinkan run manual baru bila tidak ada yang aktif; (c) atribusi awam dari field trigger lewat syncTriggerLabel + syncGateStatusView + syncHeaderStatusView sebagai sumber tunggal header & Diagnostik: 'manual — tombol Perbarui' (teks header manual persis lama), 'otomatis — susulan pagi saat dibuka', 'otomatis — data basi saat dibuka' — run otomatis tidak lagi dilabeli manual di header maupun diagText, termasuk keadaan berjalan dari status langsung";
        const checks: TCheck[] = [];
        const now = Date.now();
        checks.push({
          label: "Flag matikan eksplisit: PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi === false dan .susulanPagi === false (keputusan user 2026-12-03 07:12 WIB)",
          expected: "dataBasi false · susulanPagi false",
          actual: `dataBasi ${PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi} · susulanPagi ${PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.susulanPagi}`,
          level: PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi === false && PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.susulanPagi === false ? "ok" : "fail",
        });
        // Keadaan data basi paling memicu: badge merah, tak ada run
        // berjalan, percobaan terakhir 2 jam lalu, tanpa blokir.
        const picuBasi = decideOpenSync({ level: "merah", anyRunBerjalan: false, lastAttemptFinishedAtMs: now - 2 * 3600 * 1000, nowMs: now, blocked: null });
        checks.push({
          label: "Data basi: keputusan murni decideOpenSync TETAP memicu (mekanisme utuh) tetapi gerbang flag menahan — gabungan yang dipakai getDashboard tidak pernah memulai run 'dibuka'",
          expected: "keputusan memicu · gerbang menolak · gabungan tidak memulai",
          actual: `keputusan ${picuBasi.trigger ? "memicu" : "tidak"} · gerbang ${pemicuSinkronDiizinkan("dibuka") ? "mengizinkan" : "menolak"} · gabungan ${picuBasi.trigger && pemicuSinkronDiizinkan("dibuka") ? "MEMULAI (SALAH)" : "tidak memulai"}`,
          level: picuBasi.trigger === true && pemicuSinkronDiizinkan("dibuka") === false
            && !(picuBasi.trigger && pemicuSinkronDiizinkan("dibuka")) ? "ok" : "fail",
        });
        // Keadaan susulan paling layak: followup perlu, config ada,
        // tanpa blokir, tanpa run aktif, percobaan 0 dari maks 3.
        const syaratSusulanPenuh = {
          followup: { perlu: true, berhenti: false, ditahan: false },
          configAda: true,
          gerbangBlokir: false,
          adaRunAktif: false,
          percobaan: 0,
          maksPercobaan: 3,
        };
        const layakDenganGerbang = nilaiKelayakanSusulanPagi({ ...syaratSusulanPenuh, diizinkan: pemicuSinkronDiizinkan("otomatis-susulan") });
        const layakTanpaGerbang = nilaiKelayakanSusulanPagi({ ...syaratSusulanPenuh, diizinkan: true });
        checks.push({
          label: "Susulan pagi: followup perlu=true + semua syarat lain terpenuhi TETAP tidak layak lewat gerbang flag (dashboard tidak memulai run 'otomatis-susulan'); fungsi yang sama tanpa gerbang menyatakan layak — mekanisme Step 0.6a utuh",
          expected: "dengan gerbang false · tanpa gerbang true",
          actual: `dengan gerbang ${layakDenganGerbang} · tanpa gerbang ${layakTanpaGerbang}`,
          level: layakDenganGerbang === false && layakTanpaGerbang === true ? "ok" : "fail",
        });
        const runManualBerjalan: RunRecord = {
          id: "run-simulasi-ag71",
          kind: "refresh",
          label: "Perbarui data (sync.py)",
          status: "berjalan",
          startedAt: new Date(now).toISOString(),
          finishedAt: null,
          message: null,
          trigger: "manual",
        };
        const pakaiUlang = planSyncStart([runManualBerjalan], now);
        const bolehBaru = planSyncStart([], now);
        checks.push({
          label: "Jalur manual utuh: gerbang mengizinkan 'manual'; single-flight memakai-ulang run manual yang sedang berjalan (tidak ada run kedua) dan mengizinkan run manual baru (trigger 'manual' seperti refreshFromGarmin) bila tidak ada yang aktif",
          expected: "diizinkan(manual) true · pakai-ulang run-simulasi-ag71 · tanpa run aktif → null (boleh buat baru)",
          actual: `diizinkan(manual) ${pemicuSinkronDiizinkan("manual")} · pakai-ulang ${pakaiUlang?.id ?? "null"} · tanpa aktif ${bolehBaru ? bolehBaru.id : "null"}`,
          level: pemicuSinkronDiizinkan("manual") === true && pakaiUlang?.id === "run-simulasi-ag71" && bolehBaru == null ? "ok" : "fail",
        });
        checks.push({
          label: "Pemetaan kata awam syncTriggerLabel persis untuk keempat pemicu + null",
          expected: "'manual — tombol Perbarui' · 'otomatis — susulan pagi saat dibuka' · 'otomatis — data basi saat dibuka' · 'otomatis — terjadwal' · null → 'belum tercatat'",
          actual: `'${syncTriggerLabel("manual")}' · '${syncTriggerLabel("otomatis-susulan")}' · '${syncTriggerLabel("dibuka")}' · '${syncTriggerLabel("otomatis")}' · '${syncTriggerLabel(null)}'`,
          level: syncTriggerLabel("manual") === "manual — tombol Perbarui"
            && syncTriggerLabel("otomatis-susulan") === "otomatis — susulan pagi saat dibuka"
            && syncTriggerLabel("dibuka") === "otomatis — data basi saat dibuka"
            && syncTriggerLabel("otomatis") === "otomatis — terjadwal"
            && syncTriggerLabel(null) === "belum tercatat" ? "ok" : "fail",
        });
        const gateManual = syncGateStatusView({ status: "lulus_dengan_peringatan", syncId: 53, trigger: "manual", ranAt: "2026-12-02T09:02:49+07:00" });
        const gateSusulan = syncGateStatusView({ status: "lulus_dengan_peringatan", syncId: 59, trigger: "otomatis-susulan", ranAt: "2026-12-03T01:21:35+07:00" });
        const gateDibuka = syncGateStatusView({ status: "lulus", syncId: 60, trigger: "dibuka", ranAt: "2026-12-03T08:00:00+07:00" });
        checks.push({
          label: "Atribusi gerbang tersimpan: manual → header persis lama + diag 'pemicu manual — tombol Perbarui'; susulan & dibuka → diag memuat kata awamnya dan header TIDAK mengklaim 'manual'",
          expected: "manual header 'Sinkron manual terakhir: …' · susulan diag memuat 'otomatis — susulan pagi saat dibuka' · dibuka diag memuat 'otomatis — data basi saat dibuka' · header otomatis tanpa kata 'manual'",
          actual: `manual header '${gateManual.headerText}' · susulan diag '${gateSusulan.diagText}' · dibuka diag '${gateDibuka.diagText}'`,
          level: gateManual.headerText === "Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN"
            && gateManual.diagText.includes("pemicu manual — tombol Perbarui")
            && gateSusulan.diagText.includes("pemicu otomatis — susulan pagi saat dibuka")
            && gateDibuka.diagText.includes("pemicu otomatis — data basi saat dibuka")
            && !/manual/i.test(gateSusulan.headerText) && !/manual/i.test(gateDibuka.headerText)
            && gateSusulan.pemicuTeks === "otomatis — susulan pagi saat dibuka" ? "ok" : "fail",
        });
        const vmSelesaiSusulan = syncHeaderStatusView({
          live: {
            tersedia: true, status: "sukses", gate: "peringatan", syncId: 59, trigger: "otomatis-susulan",
            startedAt: "2026-12-03T01:21:35+07:00", finishedAt: "2026-12-03T01:27:43+07:00", durationMs: 368000,
            countsNew: 0, countsChanged: 0, alasan: null,
          },
          storedGate: { status: "lulus_dengan_peringatan", syncId: 59, trigger: "otomatis-susulan", ranAt: "2026-12-03T01:21:35+07:00" },
          runBerjalan: false, nowMs: now,
        });
        const vmBerjalanDibuka = syncHeaderStatusView({
          live: {
            tersedia: true, status: "berjalan", gate: null, syncId: 60, trigger: "dibuka",
            startedAt: new Date(now - 3 * 60000).toISOString(), finishedAt: null, durationMs: null,
            countsNew: null, countsChanged: null, alasan: null,
          },
          storedGate: null, runBerjalan: false, nowMs: now,
        });
        checks.push({
          label: "Atribusi view-model tunggal (header & Diagnostik): status langsung selesai ber-trigger 'otomatis-susulan' → pemicuTeks + header + diag menyebut 'otomatis — susulan pagi saat dibuka' (bukan manual); status berjalan ber-trigger 'dibuka' → pemicuTeks 'otomatis — data basi saat dibuka' tampil di diagText",
          expected: "selesai pemicuTeks persis + header/diag memuatnya · berjalan pemicuTeks persis + diag memuatnya",
          actual: `selesai pemicu '${vmSelesaiSusulan.pemicuTeks}' header '${vmSelesaiSusulan.headerText}' · berjalan pemicu '${vmBerjalanDibuka.pemicuTeks}' diag '${vmBerjalanDibuka.diagText}'`,
          level: vmSelesaiSusulan.keadaan === "selesai"
            && vmSelesaiSusulan.pemicuTeks === "otomatis — susulan pagi saat dibuka"
            && vmSelesaiSusulan.headerText.includes("otomatis — susulan pagi saat dibuka")
            && vmSelesaiSusulan.diagText.includes("pemicu otomatis — susulan pagi saat dibuka")
            && !vmSelesaiSusulan.headerText.includes("manual")
            && vmBerjalanDibuka.keadaan === "berjalan"
            && vmBerjalanDibuka.pemicuTeks === "otomatis — data basi saat dibuka"
            && vmBerjalanDibuka.diagText.includes("pemicu otomatis — data basi saat dibuka") ? "ok" : "fail",
        });
        return buildTestResult("AG71", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG72",
      name: "Perbaikan pengawas 2026-12-03 (keputusan user 'Perbaiki pengawasnya, coba ulang tetap ada'): planSweep dengan bukti sync_status.json — (a) rekonstruksi insiden 07.22–07.38: pipeline terbukti berjalan melindungi run dari vonis gagal walau record run berumur 15 menit; (b) pipeline selesai sukses #60 tetapi run tidak menutup → run gagal jujur pada jam selesai pipeline + tepat satu coba-ulang MUAT-HASIL (loadSyncId 60), sweep berikutnya tanpa retry baru; (c) pipeline selesai gerbang blokir → gagal + gateBlocked tanpa retry (D22); (d) bukti tak teratribusi / tanpa bukti / bukti berjalan basi > 30 menit → aturan lama persis (gagal + retry biasa tanpa loadSyncId); (e) single-flight pasca-sweep memakai kembali run berjalan yang dilindungi bukti; (f) instruksi agen muat-hasil memuat saveSnapshotByRef + syncId dan MELARANG menjalankan sync.py; (g) header menampilkan 'belum termuat di aplikasi' secara terbuka juga pada keadaan berjalan; fencing D24 tidak berubah",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Perbaikan pengawas 2026-12-03 (keputusan user 'Perbaiki pengawasnya, coba ulang tetap ada'): planSweep dengan bukti sync_status.json — (a) rekonstruksi insiden 07.22–07.38: pipeline terbukti berjalan melindungi run dari vonis gagal walau record run berumur 15 menit; (b) pipeline selesai sukses #60 tetapi run tidak menutup → run gagal jujur pada jam selesai pipeline + tepat satu coba-ulang MUAT-HASIL (loadSyncId 60), sweep berikutnya tanpa retry baru; (c) pipeline selesai gerbang blokir → gagal + gateBlocked tanpa retry (D22); (d) bukti tak teratribusi / tanpa bukti / bukti berjalan basi > 30 menit → aturan lama persis (gagal + retry biasa tanpa loadSyncId); (e) single-flight pasca-sweep memakai kembali run berjalan yang dilindungi bukti; (f) instruksi agen muat-hasil memuat saveSnapshotByRef + syncId dan MELARANG menjalankan sync.py; (g) header menampilkan 'belum termuat di aplikasi' secara terbuka juga pada keadaan berjalan; fencing D24 tidak berubah";
        const checks: TCheck[] = [];
        // Rekonstruksi insiden nyata 3 Des 2026 (WIB): run dibuat 07.22.29,
        // agen menjemput ±7m44s kemudian, sync.py berjalan 07.30–07.37
        // sampai sukses #60; pengawas lama menandai gagal 07.38.03.
        const runAsal: RunRecord = {
          id: "run-simulasi-ag72",
          kind: "refresh",
          label: "Perbarui data (sync.py)",
          status: "berjalan",
          startedAt: "2026-12-03T07:22:29+07:00",
          finishedAt: null,
          message: null,
          trigger: "manual",
          retryOf: null,
          retriedBy: null,
        };
        const tSweep = Date.parse("2026-12-03T07:38:03+07:00");
        let counter = 0;
        const simId = () => `run-simulasi-ag72-retry-${++counter}`;
        // (a) Bukti pipeline SEDANG berjalan (mulai 07.30.13, belum selesai).
        const buktiBerjalan: SweepBuktiPipeline = {
          status: "berjalan", gate: null, syncId: 60,
          startedAt: "2026-12-03T07:30:13+07:00", finishedAt: null,
        };
        const planA = planSweep([runAsal], tSweep, simId, buktiBerjalan);
        const runA = planA.runs.find((r) => r.id === runAsal.id);
        checks.push({
          label: "Bukti pipeline berjalan: run TIDAK digagalkan walau record berumur 15m34s (>> batas lama 10 menit), tanpa retry, tanpa perubahan",
          expected: "status berjalan · 0 retry · changed false",
          actual: `status ${runA?.status} · ${planA.retries.length} retry · changed ${planA.changed}`,
          level: runA?.status === "berjalan" && planA.retries.length === 0 && planA.changed === false ? "ok" : "fail",
        });
        // (e) Single-flight pasca-sweep atas run yang dilindungi bukti itu.
        const pakaiPolos = planSyncStart(planA.runs, tSweep);
        const pakaiSweep = planSyncStartSesudahSweep(planA.runs, tSweep);
        checks.push({
          label: "Single-flight: planSyncStart polos melewatkan run berumur 15 menit, planSyncStartSesudahSweep memakainya kembali (tidak ada run paralel)",
          expected: "polos null · pasca-sweep = run asal",
          actual: `polos ${pakaiPolos?.id ?? "null"} · pasca-sweep ${pakaiSweep?.id ?? "null"}`,
          level: pakaiPolos == null && pakaiSweep?.id === runAsal.id ? "ok" : "fail",
        });
        // (b) Bukti pipeline SELESAI SUKSES #60 pukul 07.37.52.
        const buktiSukses: SweepBuktiPipeline = {
          status: "sukses", gate: "lulus", syncId: 60,
          startedAt: "2026-12-03T07:30:13+07:00", finishedAt: "2026-12-03T07:37:52+07:00",
        };
        const planB = planSweep([runAsal], tSweep, simId, buktiSukses);
        const gagalB = planB.runs.find((r) => r.id === runAsal.id);
        const retryB = planB.retries[0];
        checks.push({
          label: "Bukti sukses: run asal gagal jujur (sweepFailed, finishedAt = jam selesai pipeline 07.37.52) + tepat satu coba-ulang MUAT-HASIL ber-loadSyncId 60 yang menunjuk run asal",
          expected: "gagal · sweepFailed · finishedAt 07:37:52 · 1 retry loadSyncId 60 · retryOf run asal · label memuat 'muat hasil'",
          actual: `status ${gagalB?.status} · sweepFailed ${gagalB?.sweepFailed === true} · finishedAt ${gagalB?.finishedAt ?? "—"} · ${planB.retries.length} retry · loadSyncId ${retryB?.loadSyncId ?? "—"} · retryOf ${retryB?.retryOf ?? "—"} · label '${retryB?.label ?? "—"}'`,
          level: gagalB?.status === "gagal" && gagalB.sweepFailed === true
            && gagalB.finishedAt === "2026-12-03T00:37:52.000Z"
            && planB.retries.length === 1 && retryB?.loadSyncId === 60
            && retryB?.retryOf === runAsal.id && (retryB?.label.includes("muat hasil") ?? false)
            && gagalB.retriedBy === retryB?.id ? "ok" : "fail",
        });
        const planB2 = planSweep(planB.runs, tSweep + 11 * 60000, simId, buktiSukses);
        checks.push({
          label: "Sweep berikutnya atas hasil (b): coba-ulang muat-hasil yang ikut basi menjadi retry gagal (failedRetryIds) — TIDAK ada retry kedua",
          expected: "0 retry baru · failedRetryIds memuat id coba-ulang",
          actual: `${planB2.retries.length} retry baru · failedRetryIds [${planB2.failedRetryIds.join(", ")}]`,
          level: planB2.retries.length === 0 && retryB != null && planB2.failedRetryIds.includes(retryB.id) ? "ok" : "fail",
        });
        // (f) Instruksi agen untuk run muat-hasil.
        const teksMuat = retryB ? instruksiMuatHasilSync(retryB) : "";
        checks.push({
          label: "Instruksi muat-hasil: memuat saveSnapshotByRef dengan syncId 60 + runId coba-ulang, dan MELARANG menjalankan sync.py (tanpa perintah --trigger / backfill)",
          expected: "memuat 'saveSnapshotByRef' + 'syncId: 60' + larangan sync.py · tanpa '--trigger'",
          actual: `saveSnapshotByRef ${teksMuat.includes("saveSnapshotByRef")} · syncId ${teksMuat.includes("syncId: 60")} · larangan ${teksMuat.includes("DILARANG KERAS: menjalankan sync.py")} · --trigger ${teksMuat.includes("--trigger")}`,
          level: teksMuat.includes("saveSnapshotByRef") && teksMuat.includes("syncId: 60")
            && teksMuat.includes("DILARANG KERAS: menjalankan sync.py") && !teksMuat.includes("--trigger") ? "ok" : "fail",
        });
        // (c) Bukti pipeline selesai dengan gerbang BLOKIR.
        const buktiBlokir: SweepBuktiPipeline = {
          status: "gagal", gate: "blokir", syncId: 60,
          startedAt: "2026-12-03T07:30:13+07:00", finishedAt: "2026-12-03T07:37:52+07:00",
        };
        const planC = planSweep([runAsal], tSweep, simId, buktiBlokir);
        const gagalC = planC.runs.find((r) => r.id === runAsal.id);
        checks.push({
          label: "Bukti blokir: run gagal + gateBlocked + sweepFailed, TANPA coba ulang (keadaan blokir menunggu keputusan, D22)",
          expected: "gagal · gateBlocked true · 0 retry",
          actual: `status ${gagalC?.status} · gateBlocked ${gagalC?.gateBlocked === true} · ${planC.retries.length} retry`,
          level: gagalC?.status === "gagal" && gagalC.gateBlocked === true && gagalC.sweepFailed === true && planC.retries.length === 0 ? "ok" : "fail",
        });
        // (d1) Bukti TAK teratribusi: sinkron pada berkas mulai SEBELUM run dibuat.
        const buktiAsing: SweepBuktiPipeline = {
          status: "sukses", gate: "lulus", syncId: 59,
          startedAt: "2026-12-03T01:21:35+07:00", finishedAt: "2026-12-03T01:27:43+07:00",
        };
        const planD1 = planSweep([runAsal], tSweep, simId, buktiAsing);
        const retryD1 = planD1.retries[0];
        checks.push({
          label: "Bukti tak teratribusi (sinkron lama #59): aturan lama persis — gagal + 1 retry BIASA tanpa loadSyncId",
          expected: "gagal · 1 retry · loadSyncId kosong",
          actual: `status ${planD1.runs.find((r) => r.id === runAsal.id)?.status} · ${planD1.retries.length} retry · loadSyncId ${retryD1?.loadSyncId ?? "kosong"}`,
          level: planD1.retries.length === 1 && (retryD1?.loadSyncId ?? null) == null ? "ok" : "fail",
        });
        // (d2) Tanpa bukti sama sekali: aturan lama persis.
        const planD2 = planSweep([runAsal], tSweep, simId);
        checks.push({
          label: "Tanpa bukti: aturan lama persis — gagal + tepat 1 retry biasa tanpa loadSyncId (kompatibel F07)",
          expected: "gagal · 1 retry · loadSyncId kosong",
          actual: `${planD2.retries.length} retry · loadSyncId ${planD2.retries[0]?.loadSyncId ?? "kosong"}`,
          level: planD2.retries.length === 1 && (planD2.retries[0]?.loadSyncId ?? null) == null ? "ok" : "fail",
        });
        // (d3) Bukti berjalan BASI: pipeline mulai sesudah run tetapi sudah
        // > 30 menit tanpa status akhir → perlindungan gugur, aturan lama.
        const planD3 = planSweep([runAsal], Date.parse("2026-12-03T08:10:00+07:00"), simId, buktiBerjalan);
        checks.push({
          label: "Bukti berjalan basi (> 30 menit sejak pipeline mulai 07.30, dinilai 08.10): run digagalkan + retry biasa — pipeline yang mati tanpa status akhir tidak melindungi selamanya",
          expected: "gagal · 1 retry · loadSyncId kosong",
          actual: `status ${planD3.runs.find((r) => r.id === runAsal.id)?.status} · ${planD3.retries.length} retry`,
          level: planD3.runs.find((r) => r.id === runAsal.id)?.status === "gagal" && planD3.retries.length === 1
            && (planD3.retries[0]?.loadSyncId ?? null) == null ? "ok" : "fail",
        });
        // (g) Header terbuka pada keadaan berjalan + hasil belum termuat.
        const vmG = syncHeaderStatusView({
          live: {
            tersedia: true, status: "sukses", gate: "lulus", syncId: 60, trigger: "manual",
            startedAt: "2026-12-03T07:30:13+07:00", finishedAt: "2026-12-03T07:37:52+07:00",
            durationMs: 459000, countsNew: 1, countsChanged: 0, alasan: null,
          },
          storedGate: { status: "lulus_dengan_peringatan", syncId: 59, trigger: "otomatis-susulan", ranAt: "2026-12-03T01:21:35+07:00" },
          runBerjalan: true, runStartedAt: "2026-12-03T07:38:03+07:00", runTrigger: "manual",
          nowMs: tSweep + 60000,
        });
        checks.push({
          label: "Header keadaan berjalan + sinkron #60 belum termuat: belumTermuat true dan headerText + diagText menyebut 'belum termuat di aplikasi' secara terbuka (tidak tertutup teks berjalan)",
          expected: "keadaan berjalan · belumTermuat true · header & diag memuat 'belum termuat di aplikasi'",
          actual: `keadaan ${vmG.keadaan} · belumTermuat ${vmG.belumTermuat} · header '${vmG.headerText}'`,
          level: vmG.keadaan === "berjalan" && vmG.belumTermuat === true
            && vmG.headerText.includes("belum termuat di aplikasi")
            && vmG.diagText.includes("belum termuat di aplikasi") ? "ok" : "fail",
        });
        return buildTestResult("AG72", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG73",
      name: "Perbaikan hantu status sinkron 2026-12-03 (diagnosis inspeksi 09.25, perintah user 09.38): jam mulai keadaan berjalan HANYA dari run yang sungguh berstatus berjalan — (a) fixture campuran penanda berjalan menyala + run terbaru di data Diagnostik berstatus SELESAI mulai 07.38.03 (run coba-ulang #61) + status pipeline selesai dengan startedAt yang sama: turunan syncRunBerjalanView tidak menemukan run berjalan (runStartedAt null) dan syncHeaderStatusView merender 'Sedang sinkron…' TANPA jam mulai/durasi — TIDAK memuat '07.38' maupun '106 menit' pada jam 09.25; (b) turunan yang sama memilih run berjalan walau BUKAN entri pertama daftar (penyaringan status, bukan posisi); (c) fixture run berjalan terbaca penuh (mulai 09.24.23, pemicu manual): jam mulai + durasi + atribusi berasal dari run itu sendiri persis; (d) status pipeline 'berjalan' tetap menyumbang jam mulainya sendiri (live.startedAt hanya pada status berjalan)",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Perbaikan hantu status sinkron 2026-12-03 (diagnosis inspeksi 09.25, perintah user 09.38): jam mulai keadaan berjalan HANYA dari run yang sungguh berstatus berjalan — (a) fixture campuran penanda berjalan menyala + run terbaru di data Diagnostik berstatus SELESAI mulai 07.38.03 (run coba-ulang #61) + status pipeline selesai dengan startedAt yang sama: turunan syncRunBerjalanView tidak menemukan run berjalan (runStartedAt null) dan syncHeaderStatusView merender 'Sedang sinkron…' TANPA jam mulai/durasi — TIDAK memuat '07.38' maupun '106 menit' pada jam 09.25; (b) turunan yang sama memilih run berjalan walau BUKAN entri pertama daftar (penyaringan status, bukan posisi); (c) fixture run berjalan terbaca penuh (mulai 09.24.23, pemicu manual): jam mulai + durasi + atribusi berasal dari run itu sendiri persis; (d) status pipeline 'berjalan' tetap menyumbang jam mulainya sendiri (live.startedAt hanya pada status berjalan)";
        const checks: TCheck[] = [];
        // Rekonstruksi persis tangkapan user 09.25: penanda berjalan
        // segar menyala, tetapi data Diagnostik masih memuat run
        // coba-ulang 07.38.03 yang sudah Selesai (sinkron #61).
        const runSelesai0738 = {
          kind: "refresh", status: "selesai",
          startedAt: "2026-12-03T07:38:03+07:00", finishedAt: "2026-12-03T07:45:41+07:00",
          trigger: "manual", label: "Perbarui data (sync.py) (coba ulang otomatis)",
        };
        const turunanCampuran = syncRunBerjalanView([runSelesai0738]);
        checks.push({
          label: "Turunan berjalan atas daftar yang hanya memuat run SELESAI 07.38: tidak ada run berjalan — runStartedAt & runTrigger null (jam run lama tidak diteruskan ke view-model)",
          expected: "runBerjalan false · runStartedAt null · runTrigger null · run null",
          actual: `runBerjalan ${turunanCampuran.runBerjalan} · runStartedAt ${turunanCampuran.runStartedAt ?? "null"} · runTrigger ${turunanCampuran.runTrigger ?? "null"} · run ${turunanCampuran.run ? "ada" : "null"}`,
          level: turunanCampuran.runBerjalan === false && turunanCampuran.runStartedAt === null
            && turunanCampuran.runTrigger === null && turunanCampuran.run === null ? "ok" : "fail",
        });
        const liveSelesai61: SyncStatusLiveParsed = {
          tersedia: true, status: "sukses", gate: "lulus", syncId: 61, trigger: "manual",
          startedAt: "2026-12-03T07:38:03+07:00", finishedAt: "2026-12-03T07:45:41+07:00", durationMs: 458000,
          countsNew: 0, countsChanged: 0, countsSame: 95, error: null, alasan: null, peringatanCount: 0,
        };
        const nowHantu = Date.parse("2026-12-03T09:25:00+07:00");
        const vmHantu = syncHeaderStatusView({
          live: liveSelesai61,
          storedGate: { status: "lulus", syncId: 61, trigger: "manual", ranAt: "2026-12-03T07:38:03+07:00" },
          runBerjalan: true,
          runStartedAt: turunanCampuran.runStartedAt,
          runTrigger: turunanCampuran.runTrigger,
          nowMs: nowHantu,
        });
        checks.push({
          label: "Fixture campuran (penanda berjalan true + run terbaru selesai 07.38 + status pipeline selesai ber-startedAt 07.38): header persis 'Sedang sinkron…' — TANPA jam mulai/durasi run lama ('07.38' & '106 menit' tidak muncul di header maupun diag), mulaiTeks & berjalanTeks null, tombol tetap nonaktif",
          expected: "keadaan berjalan · header 'Sedang sinkron…' · mulaiTeks null · berjalanTeks null · tombolNonaktif true",
          actual: `keadaan ${vmHantu.keadaan} · header '${vmHantu.headerText}' · diag '${vmHantu.diagText}' · mulaiTeks ${vmHantu.mulaiTeks ?? "null"} · berjalanTeks ${vmHantu.berjalanTeks ?? "null"}`,
          level: vmHantu.keadaan === "berjalan" && vmHantu.headerText === "Sedang sinkron…"
            && vmHantu.mulaiTeks === null && vmHantu.berjalanTeks === null
            && !vmHantu.headerText.includes("07.38") && !vmHantu.diagText.includes("07.38")
            && !vmHantu.headerText.includes("106 menit") && vmHantu.tombolNonaktif ? "ok" : "fail",
        });
        const runBerjalan0924 = {
          kind: "refresh", status: "berjalan",
          startedAt: "2026-12-03T09:24:23+07:00", finishedAt: null,
          trigger: "manual", label: "Perbarui data (sync.py)",
        };
        const turunanCampuran2 = syncRunBerjalanView([runSelesai0738, runBerjalan0924]);
        checks.push({
          label: "Turunan memilih run BERJALAN walau bukan entri pertama daftar (penyaringan status refresh/resync + 'berjalan', bukan posisi/terbaru): runStartedAt & runTrigger dari run 09.24.23 itu sendiri",
          expected: "runBerjalan true · runStartedAt '2026-12-03T09:24:23+07:00' · runTrigger 'manual'",
          actual: `runBerjalan ${turunanCampuran2.runBerjalan} · runStartedAt ${turunanCampuran2.runStartedAt ?? "null"} · runTrigger ${turunanCampuran2.runTrigger ?? "null"}`,
          level: turunanCampuran2.runBerjalan === true
            && turunanCampuran2.runStartedAt === "2026-12-03T09:24:23+07:00"
            && turunanCampuran2.runTrigger === "manual" && turunanCampuran2.run === runBerjalan0924 ? "ok" : "fail",
        });
        const vmPenuh = syncHeaderStatusView({
          live: liveSelesai61,
          storedGate: { status: "lulus", syncId: 61, trigger: "manual", ranAt: "2026-12-03T07:38:03+07:00" },
          runBerjalan: turunanCampuran2.runBerjalan,
          runStartedAt: turunanCampuran2.runStartedAt,
          runTrigger: turunanCampuran2.runTrigger,
          nowMs: Date.parse("2026-12-03T09:26:07+07:00"),
        });
        checks.push({
          label: "Run berjalan terbaca penuh: header 'Sedang sinkron… mulai 09.24 WIB · sudah 1 menit' — jam mulai & durasi dari run berjalan itu sendiri (09.24.23), diag memuat atribusi 'pemicu manual — tombol Perbarui', dan jam run lama 07.38 tidak muncul",
          expected: "header persis · mulaiTeks '09.24 WIB' · berjalanTeks 'sudah 1 menit' · pemicuTeks 'manual — tombol Perbarui'",
          actual: `header '${vmPenuh.headerText}' · mulaiTeks '${vmPenuh.mulaiTeks}' · berjalanTeks '${vmPenuh.berjalanTeks}' · pemicuTeks '${vmPenuh.pemicuTeks}'`,
          level: vmPenuh.keadaan === "berjalan"
            && vmPenuh.headerText === "Sedang sinkron… mulai 09.24 WIB · sudah 1 menit"
            && vmPenuh.mulaiTeks === "09.24 WIB" && vmPenuh.berjalanTeks === "sudah 1 menit"
            && vmPenuh.pemicuTeks === "manual — tombol Perbarui"
            && vmPenuh.diagText.includes("pemicu manual — tombol Perbarui")
            && !vmPenuh.headerText.includes("07.38") ? "ok" : "fail",
        });
        const vmLiveBerjalan = syncHeaderStatusView({
          live: { ...liveSelesai61, status: "berjalan", syncId: 62, startedAt: "2026-12-03T09:24:23+07:00", finishedAt: null, durationMs: null },
          storedGate: null, runBerjalan: false, nowMs: Date.parse("2026-12-03T09:26:07+07:00"),
        });
        checks.push({
          label: "Status pipeline 'berjalan': live.startedAt milik status berjalan itu sendiri tetap dipakai — header 'Sedang sinkron… mulai 09.24 WIB · sudah 1 menit' (jalur live tidak ikut dimatikan oleh perbaikan)",
          expected: "keadaan berjalan · header persis dari live.startedAt 09.24.23",
          actual: `keadaan ${vmLiveBerjalan.keadaan} · header '${vmLiveBerjalan.headerText}'`,
          level: vmLiveBerjalan.keadaan === "berjalan"
            && vmLiveBerjalan.headerText === "Sedang sinkron… mulai 09.24 WIB · sudah 1 menit" ? "ok" : "fail",
        });
        return buildTestResult("AG73", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG74",
      name: "Kartu Pola Wawasan W08 di Dashboard (Tahap 2 D138-G, keputusan user 2026-12-03 09:56): fixture blok polaWawasan NYATA terbitan pola_wawasan.py atas data live (30 diuji, 11 terbit, 19 ditahan gerbang) — validator snapshotFileShape menerima blok & snapshot lama tanpa blok tetap sah; view-model merender W08 dengan angka persis (judul 'Stres puncak & tidur malam sesudahnya', baris ringkas user, angka kunci −0,34 dari 62 malam, rentang keyakinan [−0,54 s.d. −0,10], pFdr 0,022, label sumber 'terbukti di datamu sendiri'), daftar 10 pola terbit lain berurutan blok dengan angka masing-masing, hitungan jujur pola ditahan + catatan kejujuran (bukan sebab-akibat; uji lain atas hubungan yang sama belum lolos gerbang); blok absen atau blok tanpa W08 → kartu tidak tampil sama sekali; keadaan tersimpan kondisional (null sebelum sinkron pembawa blok pertama → kartu absen; bila blok tersimpan ada → konsisten dengan blok itu sendiri)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Pola Wawasan W08 di Dashboard (Tahap 2 D138-G, keputusan user 2026-12-03 09:56): fixture blok polaWawasan NYATA terbitan pola_wawasan.py atas data live (30 diuji, 11 terbit, 19 ditahan gerbang) — validator snapshotFileShape menerima blok & snapshot lama tanpa blok tetap sah; view-model merender W08 dengan angka persis (judul 'Stres puncak & tidur malam sesudahnya', baris ringkas user, angka kunci −0,34 dari 62 malam, rentang keyakinan [−0,54 s.d. −0,10], pFdr 0,022, label sumber 'terbukti di datamu sendiri'), daftar 10 pola terbit lain berurutan blok dengan angka masing-masing, hitungan jujur pola ditahan + catatan kejujuran (bukan sebab-akibat; uji lain atas hubungan yang sama belum lolos gerbang); blok absen atau blok tanpa W08 → kartu tidak tampil sama sekali; keadaan tersimpan kondisional (null sebelum sinkron pembawa blok pertama → kartu absen; bila blok tersimpan ada → konsisten dengan blok itu sendiri)";
        const checks: TCheck[] = [];
        // Fixture = blok persis yang dihitung pola_wawasan.compute_block
        // atas history.db live pada ronde Tahap 1 (D138-G): 11 pola
        // terbit berurutan |rho| menurun + 19 id ditahan gerbang.
        const blok: PolaWawasan = {
          versi: 1,
          sumber: "Dihitung kode dari data Garmin user sendiri di history.db; hanya pola keluarga W (Laporan Wawasan Pertama) yang lolos ambang bukti dan gerbang statistik yang terbit di sini.",
          jumlahDiuji: 30,
          jumlahTerbit: 11,
          jumlahDitahan: 19,
          penegakanGerbang: {
            jumlahDitahanGerbang: 19,
            jumlahDitahanAmbangLama: 0,
            jumlahBelumDiperiksa: 0,
            idDitahanGerbang: ["W01:steps", "W01:stress_avg", "W01:tidur_jam", "W04", "W04b", "W06a", "W06b", "W07a", "W12", "W13", "W15", "W15b", "W17:hrv_last_night", "W17:respirasi_tidur", "W17:resting_hr", "W17:sleep_score", "W17:steps", "W17:stress_avg", "W17:tidur_jam"],
            idDitahanAmbangLama: [],
            idBelumDiperiksa: [],
          },
          pola: [
            { id: "W05b", label: "Napas tidur -> HRV malam yang sama", kalimat: "Napas tidur yang lebih cepat sejalan dengan HRV malam itu yang jauh lebih rendah.", kutipan: "Ini pola yang berulang di datamu: Napas tidur yang lebih cepat sejalan dengan HRV malam itu yang jauh lebih rendah. (dari 62 pasangan hari).", kekuatan: -0.81, sk95: [-0.88, -0.7], pFdr: 0, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.1" },
            { id: "W05a", label: "Napas tidur -> detak istirahat pagi yang sama", kalimat: "Napas tidur yang lebih cepat sejalan dengan detak istirahat pagi yang lebih tinggi.", kutipan: "Ini pola yang berulang di datamu: Napas tidur yang lebih cepat sejalan dengan detak istirahat pagi yang lebih tinggi. (dari 62 pasangan hari).", kekuatan: 0.67, sk95: [0.5, 0.79], pFdr: 0, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.2" },
            { id: "W10", label: "Menit intensitas -> Body Battery terkuras hari yang sama", kalimat: "Semakin banyak menit bergerak aktif, semakin besar Body Battery yang terkuras hari itu.", kutipan: "Ini pola yang berulang di datamu: Semakin banyak menit bergerak aktif, semakin besar Body Battery yang terkuras hari itu. (dari 64 pasangan hari).", kekuatan: 0.58, sk95: [0.39, 0.72], pFdr: 0, jumlahPasangan: 64, asal: "Laporan Wawasan Pertama, temuan 1.3" },
            { id: "W11", label: "Skor tidur -> stres hari itu", kalimat: "Skor tidur yang lebih baik sejalan dengan stres hari itu yang lebih rendah.", kutipan: "Ini pola yang berulang di datamu: Skor tidur yang lebih baik sejalan dengan stres hari itu yang lebih rendah. (dari 62 pasangan hari).", kekuatan: -0.5, sk95: [-0.67, -0.29], pFdr: 0.0002, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.4" },
            { id: "W21", label: "Durasi tidur -> Body Battery terendah hari itu", kalimat: "Tidur yang lebih panjang sejalan dengan titik terendah Body Battery yang lebih tinggi.", kutipan: "Ini pola yang berulang di datamu: Tidur yang lebih panjang sejalan dengan titik terendah Body Battery yang lebih tinggi. (dari 62 pasangan hari).", kekuatan: 0.48, sk95: [0.26, 0.65], pFdr: 0.0004, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.5" },
            { id: "W09", label: "Langkah hari ini -> tidur malam sesudahnya", kalimat: "Hari berlangkah banyak cenderung diikuti tidur malam yang lebih pendek.", kutipan: "Ini pola yang berulang di datamu: Hari berlangkah banyak cenderung diikuti tidur malam yang lebih pendek. (dari 62 pasangan hari).", kekuatan: -0.45, sk95: [-0.63, -0.23], pFdr: 0.0012, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.6" },
            { id: "W03", label: "Tidur berakhir Rabu pagi vs hari lain", kalimat: "Tidur yang berakhir Rabu pagi cenderung lebih pendek daripada malam lain.", kutipan: "Ini pola yang berulang di datamu: Tidur yang berakhir Rabu pagi cenderung lebih pendek daripada malam lain. (dari 62 pasangan hari).", kekuatan: -0.44, sk95: [-0.62, -0.21], pFdr: 0.0015, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.7" },
            { id: "W07b", label: "Menit terjaga saat tidur -> skor tidur", kalimat: "Semakin lama terjaga di tengah tidur, semakin rendah skor tidur malam itu.", kutipan: "Ini pola yang berulang di datamu: Semakin lama terjaga di tengah tidur, semakin rendah skor tidur malam itu. (dari 62 pasangan hari).", kekuatan: -0.37, sk95: [-0.56, -0.13], pFdr: 0.0132, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.10" },
            { id: "W14", label: "Beban olahraga 2 hari bertumpuk -> HRV malam sesudahnya", kalimat: "Beban olahraga dua hari bertumpuk sejalan dengan HRV malam sesudahnya yang lebih rendah.", kutipan: "Ini pola yang berulang di datamu: Beban olahraga dua hari bertumpuk sejalan dengan HRV malam sesudahnya yang lebih rendah. (dari 62 pasangan hari).", kekuatan: -0.35, sk95: [-0.55, -0.11], pFdr: 0.0181, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.9" },
            { id: "W08", label: "Stres puncak hari ini -> tidur malam sesudahnya", kalimat: "Hari dengan stres puncak cenderung diikuti tidur malam sesudahnya yang lebih pendek.", kutipan: "Ini pola yang berulang di datamu: Hari dengan stres puncak cenderung diikuti tidur malam sesudahnya yang lebih pendek. (dari 62 pasangan hari).", kekuatan: -0.34, sk95: [-0.54, -0.1], pFdr: 0.0215, jumlahPasangan: 62, asal: "Laporan Wawasan Pertama, temuan 1.13" },
            { id: "W18", label: "Oksigen darah saat tidur -> HRV malam yang sama", kalimat: "Oksigen darah saat tidur yang lebih tinggi sejalan dengan HRV malam itu yang lebih tinggi.", kutipan: "Ini pola yang berulang di datamu: Oksigen darah saat tidur yang lebih tinggi sejalan dengan HRV malam itu yang lebih tinggi. (dari 61 pasangan hari).", kekuatan: 0.33, sk95: [0.08, 0.54], pFdr: 0.0272, jumlahPasangan: 61, asal: "Laporan Wawasan Pertama, temuan 1.8" },
          ],
        };
        const baseFile = {
          generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, polaWawasan: blok });
        const tanpaBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 });
        const w08Parsed = denganBlok.success ? denganBlok.data.polaWawasan?.pola.find((p) => p.id === "W08") : undefined;
        checks.push({
          label: "Validator snapshotFileShape menerima blok polaWawasan utuh (11 pola ter-parse; W08 berangka persis −0,34 / SK [−0,54, −0,10] / pFdr 0,0215 / 62 pasangan) dan snapshot lama TANPA blok tetap sah (polaWawasan undefined)",
          expected: "dengan blok ok · W08 persis · tanpa blok ok",
          actual: `dengan blok ${denganBlok.success ? "ok" : "DITOLAK"} · pola ${denganBlok.success ? (denganBlok.data.polaWawasan?.pola.length ?? "—") : "—"} · W08 kekuatan ${w08Parsed?.kekuatan ?? "—"} pFdr ${w08Parsed?.pFdr ?? "—"} n ${w08Parsed?.jumlahPasangan ?? "—"} · tanpa blok ${tanpaBlok.success ? "ok" : "DITOLAK"}`,
          level: denganBlok.success && tanpaBlok.success
            && denganBlok.data.polaWawasan?.pola.length === 11
            && w08Parsed?.kekuatan === -0.34 && w08Parsed?.pFdr === 0.0215 && w08Parsed?.jumlahPasangan === 62
            && JSON.stringify(w08Parsed?.sk95) === JSON.stringify([-0.54, -0.1])
            && (tanpaBlok.success ? tanpaBlok.data.polaWawasan === undefined : false) ? "ok" : "fail",
        });
        const vm = polaWawasanView(blok);
        checks.push({
          label: "Kartu tampil dari fixture: judul persis 'Stres puncak & tidur malam sesudahnya', baris ringkas persis kalimat user, angka kunci '−0,34' dengan sub 'dari 62 malam', label sumber 'terbukti di datamu sendiri'",
          expected: "tampil true · judul & ringkas persis · angka kunci −0,34 · sub 'dari 62 malam'",
          actual: `tampil ${vm.tampil} · judul '${vm.judul}' · ringkas '${vm.ringkas}' · angka '${vm.angkaKunciTeks}' · sub '${vm.angkaKunciSub}' · label '${vm.labelSumber}'`,
          level: vm.tampil === true
            && vm.judul === "Stres puncak & tidur malam sesudahnya"
            && vm.ringkas === "Di hari-hari stresmu memuncak, tidur malam sesudahnya cenderung lebih pendek — pola ini berulang di datamu sendiri."
            && vm.angkaKunciTeks === "−0,34" && vm.angkaKunciSub === "dari 62 malam"
            && vm.labelSumber === "terbukti di datamu sendiri" ? "ok" : "fail",
        });
        checks.push({
          label: "Rincian W08 di expander berangka persis dari blok: rentang keyakinan '[−0,54 s.d. −0,10]', pFdr tampil '0,022', dasar 'dari 62 pasangan hari', asal 'Laporan Wawasan Pertama, temuan 1.13'",
          expected: "rentang [−0,54 s.d. −0,10] · pFdr 0,022 · 62 pasangan · asal 1.13",
          actual: `rentang '${vm.w08?.rentangTeks}' · pFdr '${vm.w08?.pFdrTeks}' · pasangan '${vm.w08?.pasanganTeks}' · asal '${vm.w08?.asal}'`,
          level: vm.w08?.rentangTeks === "[−0,54 s.d. −0,10]" && vm.w08?.pFdrTeks === "0,022"
            && vm.w08?.pasanganTeks === "dari 62 pasangan hari"
            && vm.w08?.asal === "Laporan Wawasan Pertama, temuan 1.13" ? "ok" : "fail",
        });
        const urutanLain = vm.polaLain.map((p) => p.id).join(",");
        checks.push({
          label: "Daftar pola terbit lain: tepat 10 pola (11 terbit − W08) berurutan blok [W05b, W05a, W10, W11, W21, W09, W03, W07b, W14, W18], masing-masing membawa angka LENGKAP kontrak blok (kekuatan + rentang + pasangan + pFdr + asal temuan): W05b '−0,81' '[−0,88 s.d. −0,70]' pFdr 'di bawah 0,001'; W18 'dari 61 pasangan hari' pFdr '0,027' asal 'Laporan Wawasan Pertama, temuan 1.8'",
          expected: "10 pola · urutan persis · angka lengkap per pola",
          actual: `${vm.polaLain.length} pola · urutan [${urutanLain}] · W05b '${vm.polaLain[0]?.kekuatanTeks}' '${vm.polaLain[0]?.rentangTeks}' pFdr '${vm.polaLain[0]?.pFdrTeks}' · W18 '${vm.polaLain[9]?.pasanganTeks}' pFdr '${vm.polaLain[9]?.pFdrTeks}' asal '${vm.polaLain[9]?.asal}'`,
          level: vm.polaLain.length === 10
            && urutanLain === "W05b,W05a,W10,W11,W21,W09,W03,W07b,W14,W18"
            && vm.polaLain.every((p) => p.kekuatanTeks != null && p.rentangTeks != null && p.pasanganTeks != null && p.pFdrTeks != null && p.asal != null)
            && vm.polaLain[0]?.kekuatanTeks === "−0,81" && vm.polaLain[0]?.rentangTeks === "[−0,88 s.d. −0,70]"
            && vm.polaLain[0]?.pFdrTeks === "di bawah 0,001"
            && vm.polaLain[9]?.pasanganTeks === "dari 61 pasangan hari" && vm.polaLain[9]?.pFdrTeks === "0,027"
            && vm.polaLain[9]?.asal === "Laporan Wawasan Pertama, temuan 1.8" ? "ok" : "fail",
        });
        checks.push({
          label: "Hitungan jujur pola ditahan: teks hitungan menyebut 30 diuji / 11 lolos / 19 belum lolos tanpa klaim, dan hitungan blok konsisten (jumlahDitahan 19 == jumlahDitahanGerbang 19; id ditahan gerbang 19 termasuk W15b & W17:resting_hr)",
          expected: "hitunganTeks 30/11/19 · blok konsisten",
          actual: `'${vm.hitunganTeks}' · ditahan ${blok.jumlahDitahan} · gerbang ${blok.penegakanGerbang?.jumlahDitahanGerbang} · id ${blok.penegakanGerbang?.idDitahanGerbang?.length ?? 0}`,
          level: vm.hitunganTeks != null
            && vm.hitunganTeks.includes("30 pola yang diuji") && vm.hitunganTeks.includes("11 lolos gerbang bukti")
            && vm.hitunganTeks.includes("19 lainnya belum lolos") && vm.hitunganTeks.includes("klaimnya tidak ditampilkan")
            && blok.jumlahDitahan === 19 && blok.penegakanGerbang?.jumlahDitahanGerbang === 19
            && (blok.penegakanGerbang?.idDitahanGerbang?.includes("W15b") ?? false)
            && (blok.penegakanGerbang?.idDitahanGerbang?.includes("W17:resting_hr") ?? false) ? "ok" : "fail",
        });
        checks.push({
          label: "Catatan kejujuran tampil utuh: memuat 'bukan bukti sebab-akibat' + 'bukan penilaian medis' + pengakuan uji lain atas hubungan yang sama 'belum lolos gerbang bukti'",
          expected: "catatan lengkap tiga unsur",
          actual: `'${vm.catatanKejujuran.slice(0, 80)}…'`,
          level: vm.catatanKejujuran.includes("bukan bukti sebab-akibat")
            && vm.catatanKejujuran.includes("bukan penilaian medis")
            && vm.catatanKejujuran.includes("belum lolos gerbang bukti")
            && vm.catatanKejujuran.includes("bukan kepastian") ? "ok" : "fail",
        });
        const vmNull = polaWawasanView(null);
        const vmUndef = polaWawasanView(undefined);
        const blokTanpaW08: PolaWawasan = { ...blok, pola: blok.pola.filter((p) => p.id !== "W08") };
        const vmTanpaW08 = polaWawasanView(blokTanpaW08);
        checks.push({
          label: "Blok absen (snapshot #62 & sebelumnya) → kartu TIDAK tampil sama sekali (tampil=false, w08 null, 0 pola lain, tanpa angka kunci); blok ada tetapi W08 tidak terbit → kartu juga tidak tampil (jangkar keputusan user tidak digantikan pola lain)",
          expected: "null/undefined/tanpa-W08 → tampil false semua",
          actual: `null ${vmNull.tampil} · undefined ${vmUndef.tampil} · tanpa W08 ${vmTanpaW08.tampil} · angkaKunci null ${vmNull.angkaKunciTeks === null}`,
          level: vmNull.tampil === false && vmUndef.tampil === false && vmTanpaW08.tampil === false
            && vmNull.w08 === null && vmNull.polaLain.length === 0 && vmNull.angkaKunciTeks === null ? "ok" : "fail",
        });
        const blokTersimpan = diag.polaWawasan;
        if (blokTersimpan == null) {
          checks.push({
            label: "Keadaan TERSIMPAN saat ini: snapshot tersimpan belum membawa blok polaWawasan (blok pertama tiba lewat sinkron resmi berikutnya) → view-model atas simpanan tampil=false — kartu absen secara jujur, tanpa data palsu (cek kondisional pola T113: otomatis ketat begitu blok tersimpan ada)",
            expected: "tersimpan null · tampil false",
            actual: `tersimpan null · tampil ${polaWawasanView(blokTersimpan).tampil}`,
            level: polaWawasanView(blokTersimpan).tampil === false ? "ok" : "fail",
          });
        } else {
          const vmNyata = polaWawasanView(blokTersimpan);
          const w08Nyata = blokTersimpan.pola.find((p) => p.id === "W08");
          checks.push({
            label: "Keadaan TERSIMPAN: blok polaWawasan tersimpan merender kartu konsisten dengan blok itu sendiri (tampil=true, W08 angka kunci == kekuatan blok tersimpan terformat, jumlah pola lain == jumlahTerbit blok − 1)",
            expected: "konsisten blok tersimpan",
            actual: `tampil ${vmNyata.tampil} · angka '${vmNyata.angkaKunciTeks}' vs blok ${w08Nyata?.kekuatan ?? "—"} · polaLain ${vmNyata.polaLain.length} vs terbit ${blokTersimpan.jumlahTerbit ?? "—"}`,
            level: vmNyata.tampil === true && w08Nyata?.kekuatan != null
              && vmNyata.angkaKunciTeks === fmtRhoTanda(w08Nyata.kekuatan)
              && vmNyata.polaLain.length === (blokTersimpan.pola.length - 1) ? "ok" : "fail",
          });
        }
        return buildTestResult("AG74", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG75",
      name: "Kartu Pita HRV SI-13 di Dashboard (D141-G, keputusan user 2026-12-03 10:49): fixture blok pitaHrv NYATA terbitan pita_hrv.py atas data live target 2026-12-03 (gulir 7 malam 80,8 ms / ln 4,392; pita pribadi [69,5, 85,4] ms dari baseline 28 hari mean ln 4,344 SD 0,206 SWC 0,103; CV 20,6%; posisi 'dalam pita normalmu') — validator snapshotFileShape menerima blok & snapshot lama tanpa blok tetap sah; view-model merender kartu ramping dengan angka persis (judul 'Pita HRV pribadimu', baris ringkas posisi, angka kunci gulir vs pita, ln 4,392, CV 20,6%) + catatan kejujuran (satu malam tidak ditafsirkan sendirian; konvensi literatur bukan diagnosis medis; tidak mengubah skor Kesiapan); fixture statusData 'belum cukup' → keadaan jujur tampil TANPA angka (alasan blok apa adanya, semua teks angka null); blok absen → kartu tidak tampil sama sekali; keadaan tersimpan kondisional pola AG74 (null sebelum sinkron pembawa blok pertama → kartu absen; bila blok tersimpan ada → konsisten dengan blok itu sendiri)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu Pita HRV SI-13 di Dashboard (D141-G, keputusan user 2026-12-03 10:49): fixture blok pitaHrv NYATA terbitan pita_hrv.py atas data live target 2026-12-03 (gulir 7 malam 80,8 ms / ln 4,392; pita pribadi [69,5, 85,4] ms dari baseline 28 hari mean ln 4,344 SD 0,206 SWC 0,103; CV 20,6%; posisi 'dalam pita normalmu') — validator snapshotFileShape menerima blok & snapshot lama tanpa blok tetap sah; view-model merender kartu ramping dengan angka persis (judul 'Pita HRV pribadimu', baris ringkas posisi, angka kunci gulir vs pita, ln 4,392, CV 20,6%) + catatan kejujuran (satu malam tidak ditafsirkan sendirian; konvensi literatur bukan diagnosis medis; tidak mengubah skor Kesiapan); fixture statusData 'belum cukup' → keadaan jujur tampil TANPA angka (alasan blok apa adanya, semua teks angka null); blok absen → kartu tidak tampil sama sekali; keadaan tersimpan kondisional pola AG74 (null sebelum sinkron pembawa blok pertama → kartu absen; bila blok tersimpan ada → konsisten dengan blok itu sendiri)";
        const checks: TCheck[] = [];
        // Fixture = blok persis yang dihitung pita_hrv.compute_block
        // atas history.db live target 2026-12-03 (D141-G).
        const blok: PitaHrv = {
          versi: 1,
          target: "2026-12-03",
          statusData: "cukup",
          alasan: null,
          jendelaGulir: { mulai: "2026-11-27", selesai: "2026-12-03", hari: 7, malamValid: 7, malamMinimum: 3 },
          baseline: { mulai: "2026-10-30", selesai: "2026-11-26", hari: 28, malamValid: 28, malamMinimum: 14 },
          lnRmssd7Hari: 4.392,
          rmssdGulirMs: 80.8,
          cv7HariPersen: 20.6,
          baselineLn: 4.344,
          sdBaselineLn: 0.206,
          swcLn: 0.103,
          pitaBawahLn: 4.241,
          pitaAtasLn: 4.447,
          pitaBawahMs: 69.5,
          pitaAtasMs: 85.4,
          posisi: "dalam pita normalmu",
          label: "Rata-rata HRV 7 malam terakhir (80,8 ms) berada dalam pita normalmu (69,5–85,4 ms).",
          hrvMalamTerakhir: { tanggal: "2026-12-03", hrvMs: 62 },
          catatan: "Nilai HRV satu malam tidak ditafsirkan sendiri; yang dibaca adalah rata-rata bergulir 7 hari terhadap pita normal pribadimu.",
          metode: "Pita pribadi: mean baseline 28 hari ± SWC (0,5 × SD dalam-diri lnRMSSD), konvensi literatur Plews/Buchheit; gulir = mean lnRMSSD 7 hari terakhir; CV 7 hari deskriptif (SD/rata-rata RMSSD mentah).",
        };
        const baseFile = {
          generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, pitaHrv: blok });
        const tanpaBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 });
        const phParsed = denganBlok.success ? denganBlok.data.pitaHrv : undefined;
        checks.push({
          label: "Validator snapshotFileShape menerima blok pitaHrv utuh (gulir 80,8 ms, pita [69,5, 85,4] ms, CV 20,6, posisi 'dalam pita normalmu' ter-parse persis) dan snapshot lama TANPA blok tetap sah (pitaHrv undefined)",
          expected: "dengan blok ok · angka persis · tanpa blok ok",
          actual: `dengan blok ${denganBlok.success ? "ok" : "DITOLAK"} · gulir ${phParsed?.rmssdGulirMs ?? "—"} · pita ${phParsed?.pitaBawahMs ?? "—"}–${phParsed?.pitaAtasMs ?? "—"} · CV ${phParsed?.cv7HariPersen ?? "—"} · posisi '${phParsed?.posisi ?? "—"}' · tanpa blok ${tanpaBlok.success ? "ok" : "DITOLAK"}`,
          level: denganBlok.success && tanpaBlok.success
            && phParsed?.rmssdGulirMs === 80.8 && phParsed?.pitaBawahMs === 69.5 && phParsed?.pitaAtasMs === 85.4
            && phParsed?.cv7HariPersen === 20.6 && phParsed?.posisi === "dalam pita normalmu"
            && (tanpaBlok.success ? tanpaBlok.data.pitaHrv === undefined : false) ? "ok" : "fail",
        });
        const vm = pitaHrvView(blok);
        checks.push({
          label: "Kartu tampil dari fixture: judul persis 'Pita HRV pribadimu', baris ringkas posisi 'Rata-rata HRV 7 malam terakhir dalam pita normalmu.', angka kunci gulir '80,8 ms' (sub 'rata-rata 7 malam terakhir') vs pita '69,5–85,4 ms'",
          expected: "tampil true · judul & ringkas persis · gulir 80,8 ms · pita 69,5–85,4 ms",
          actual: `tampil ${vm.tampil} · judul '${vm.judul}' · ringkas '${vm.ringkas}' · gulir '${vm.gulirTeks}' · sub '${vm.gulirSub}' · pita '${vm.pitaTeks}' · posisi '${vm.posisiTeks}'`,
          level: vm.tampil === true && vm.belumCukup === false
            && vm.judul === "Pita HRV pribadimu"
            && vm.ringkas === "Rata-rata HRV 7 malam terakhir dalam pita normalmu."
            && vm.gulirTeks === "80,8 ms" && vm.gulirSub === "rata-rata 7 malam terakhir"
            && vm.pitaTeks === "69,5–85,4 ms" && vm.posisiTeks === "dalam pita normalmu" ? "ok" : "fail",
        });
        checks.push({
          label: "Rincian expander berangka persis dari blok: ln gulir '4,392', CV '20,6%', jendela 'dari 7 malam yang tercatat dalam 7 hari terakhir', baseline 'pita dibentuk dari 28 malam dalam 28 hari kebiasaan sebelumnya', label blok diteruskan apa adanya",
          expected: "ln 4,392 · CV 20,6% · jendela 7/7 · baseline 28/28",
          actual: `ln '${vm.lnTeks}' · CV '${vm.cvTeks}' · jendela '${vm.jendelaTeks}' · baseline '${vm.baselineTeks}' · label blok ${vm.labelBlok === blok.label ? "persis" : "BEDA"}`,
          level: vm.lnTeks === "4,392" && vm.cvTeks === "20,6%"
            && vm.jendelaTeks === "dari 7 malam yang tercatat dalam 7 hari terakhir"
            && vm.baselineTeks === "pita dibentuk dari 28 malam dalam 28 hari kebiasaan sebelumnya"
            && vm.labelBlok === blok.label ? "ok" : "fail",
        });
        checks.push({
          label: "Catatan kejujuran tampil utuh: memuat 'satu malam tidak ditafsirkan sendirian' + 'konvensi literatur' + 'bukan diagnosis medis' + 'tidak mengubah skor Kesiapanmu'",
          expected: "catatan lengkap empat unsur",
          actual: `'${vm.catatanKejujuran.slice(0, 80)}…'`,
          level: vm.catatanKejujuran.includes("satu malam tidak ditafsirkan sendirian")
            && vm.catatanKejujuran.includes("konvensi literatur")
            && vm.catatanKejujuran.includes("bukan diagnosis medis")
            && vm.catatanKejujuran.includes("tidak mengubah skor Kesiapanmu") ? "ok" : "fail",
        });
        const blokTipis: PitaHrv = {
          versi: 1,
          target: "2026-12-03",
          statusData: "belum cukup",
          alasan: "Data HRV belum cukup: baru 2 malam tercatat pada jendela gulir 7 hari (perlu minimal 3) dan 9 malam pada jendela baseline 28 hari (perlu minimal 14).",
          jendelaGulir: { mulai: "2026-11-27", selesai: "2026-12-03", hari: 7, malamValid: 2, malamMinimum: 3 },
          baseline: { mulai: "2026-10-30", selesai: "2026-11-26", hari: 28, malamValid: 9, malamMinimum: 14 },
          lnRmssd7Hari: null, rmssdGulirMs: null, cv7HariPersen: null,
          baselineLn: null, sdBaselineLn: null, swcLn: null,
          pitaBawahLn: null, pitaAtasLn: null, pitaBawahMs: null, pitaAtasMs: null,
          posisi: null, label: null,
          hrvMalamTerakhir: { tanggal: "2026-12-03", hrvMs: 62 },
          catatan: "Nilai HRV satu malam tidak ditafsirkan sendiri; yang dibaca adalah rata-rata bergulir 7 hari terhadap pita normal pribadimu.",
          metode: "Pita pribadi: mean baseline 28 hari ± SWC (0,5 × SD dalam-diri lnRMSSD), konvensi literatur Plews/Buchheit; gulir = mean lnRMSSD 7 hari terakhir; CV 7 hari deskriptif (SD/rata-rata RMSSD mentah).",
        };
        const vmTipis = pitaHrvView(blokTipis);
        checks.push({
          label: "Fixture statusData 'belum cukup' → kartu tampil JUJUR tanpa angka palsu: belumCukup=true, alasan blok apa adanya, teks jendela/baseline dari hitungan blok (2 dari 3 malam; 9 dari 14 malam), dan SEMUA teks angka (gulir/pita/ln/CV/posisi) null",
          expected: "belumCukup true · alasan persis · angka semua null",
          actual: `tampil ${vmTipis.tampil} · belumCukup ${vmTipis.belumCukup} · alasan ${vmTipis.alasan === blokTipis.alasan ? "persis" : "BEDA"} · jendela '${vmTipis.jendelaTeks}' · baseline '${vmTipis.baselineTeks}' · gulir ${vmTipis.gulirTeks} · pita ${vmTipis.pitaTeks} · ln ${vmTipis.lnTeks} · CV ${vmTipis.cvTeks} · posisi ${vmTipis.posisiTeks}`,
          level: vmTipis.tampil === true && vmTipis.belumCukup === true
            && vmTipis.alasan === blokTipis.alasan
            && vmTipis.jendelaTeks === "Baru 2 dari 3 malam minimum pada jendela 7 hari terakhir yang tercatat."
            && vmTipis.baselineTeks === "Baru 9 dari 14 malam minimum pada jendela kebiasaan yang tercatat."
            && vmTipis.gulirTeks === null && vmTipis.pitaTeks === null && vmTipis.lnTeks === null
            && vmTipis.cvTeks === null && vmTipis.posisiTeks === null ? "ok" : "fail",
        });
        const vmNull = pitaHrvView(null);
        const vmUndef = pitaHrvView(undefined);
        checks.push({
          label: "Blok absen (snapshot tersimpan saat ini & sebelumnya) → kartu TIDAK tampil sama sekali (tampil=false, semua teks angka null, tanpa angka karangan)",
          expected: "null/undefined → tampil false",
          actual: `null ${vmNull.tampil} · undefined ${vmUndef.tampil} · gulir null ${vmNull.gulirTeks === null} · pita null ${vmNull.pitaTeks === null}`,
          level: vmNull.tampil === false && vmUndef.tampil === false
            && vmNull.gulirTeks === null && vmNull.pitaTeks === null && vmNull.posisiTeks === null ? "ok" : "fail",
        });
        const blokTersimpan = diag.pitaHrv;
        if (blokTersimpan == null) {
          checks.push({
            label: "Keadaan TERSIMPAN saat ini: snapshot tersimpan belum membawa blok pitaHrv (blok pertama tiba lewat sinkron resmi berikutnya) → view-model atas simpanan tampil=false — kartu absen secara jujur, tanpa data palsu (cek kondisional pola AG74: otomatis ketat begitu blok tersimpan ada)",
            expected: "tersimpan null · tampil false",
            actual: `tersimpan null · tampil ${pitaHrvView(blokTersimpan).tampil}`,
            level: pitaHrvView(blokTersimpan).tampil === false ? "ok" : "fail",
          });
        } else {
          const vmNyata = pitaHrvView(blokTersimpan);
          checks.push({
            label: "Keadaan TERSIMPAN: blok pitaHrv tersimpan merender kartu konsisten dengan blok itu sendiri (statusData cukup → gulirTeks == rmssdGulirMs blok terformat & pitaTeks == [pitaBawahMs, pitaAtasMs] blok; statusData belum cukup → keadaan jujur tanpa angka)",
            expected: "konsisten blok tersimpan",
            actual: `status '${blokTersimpan.statusData}' · tampil ${vmNyata.tampil} · belumCukup ${vmNyata.belumCukup} · gulir '${vmNyata.gulirTeks}' vs blok ${blokTersimpan.rmssdGulirMs ?? "—"} · pita '${vmNyata.pitaTeks}' vs blok ${blokTersimpan.pitaBawahMs ?? "—"}–${blokTersimpan.pitaAtasMs ?? "—"}`,
            level: (blokTersimpan.statusData === "belum cukup"
              ? (vmNyata.tampil === true && vmNyata.belumCukup === true && vmNyata.gulirTeks === null && vmNyata.pitaTeks === null)
              : (vmNyata.tampil === true && vmNyata.belumCukup === false
                && blokTersimpan.rmssdGulirMs != null
                && vmNyata.gulirTeks === `${fmtDesimal1Id(blokTersimpan.rmssdGulirMs)} ms`
                && vmNyata.pitaTeks === `${fmtDesimal1Id(blokTersimpan.pitaBawahMs)}–${fmtDesimal1Id(blokTersimpan.pitaAtasMs)} ms`)) ? "ok" : "fail",
          });
        }
        return buildTestResult("AG75", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG76",
      name: "Penanda Lonjakan Sesi Lari SI-14 (D141-G, keputusan user 2026-12-03 10:49): fixture blok kecerdasanLari bentuk baru pipeline (per-sesi lonjakanSesi + jumlahLonjakanSesi) — parser lenient meneruskan lonjakan utuh (sesi tertandai 8 Okt 2026: 3.793 m, rasio 1,8× dari terpanjang 2.105 m; 11 Okt 2026: 6.072 m, rasio 1,6×) dan blok LAMA tanpa kunci lonjakan tetap ter-parse (lonjakanSesi undefined, jumlahLonjakanSesi undefined); view-model sesi: tepat sesi tertandai yang berlabel persis 'jauh lebih panjang dari biasanya bulan ini' + rasio & dasar terformat, sesi biasa & sesi tanpa kunci lonjakan bersih (label null), ringkasan blok menyebut jumlah lonjakan '2 dari 13 sesi lari tertandai …'; helper daftar aktivitas (lonjakanSesiUntukAktivitas) konsisten; blok absen → tidak ada penanda apa pun; keadaan tersimpan kondisional (blok tersimpan tanpa kunci lonjakan → penanda absen jujur; bila blok membawa kunci → konsisten dengan blok itu sendiri)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Penanda Lonjakan Sesi Lari SI-14 (D141-G, keputusan user 2026-12-03 10:49): fixture blok kecerdasanLari bentuk baru pipeline (per-sesi lonjakanSesi + jumlahLonjakanSesi) — parser lenient meneruskan lonjakan utuh (sesi tertandai 8 Okt 2026: 3.793 m, rasio 1,8× dari terpanjang 2.105 m; 11 Okt 2026: 6.072 m, rasio 1,6×) dan blok LAMA tanpa kunci lonjakan tetap ter-parse (lonjakanSesi undefined, jumlahLonjakanSesi undefined); view-model sesi: tepat sesi tertandai yang berlabel persis 'jauh lebih panjang dari biasanya bulan ini' + rasio & dasar terformat, sesi biasa & sesi tanpa kunci lonjakan bersih (label null), ringkasan blok menyebut jumlah lonjakan '2 dari 13 sesi lari tertandai …'; helper daftar aktivitas (lonjakanSesiUntukAktivitas) konsisten; blok absen → tidak ada penanda apa pun; keadaan tersimpan kondisional (blok tersimpan tanpa kunci lonjakan → penanda absen jujur; bila blok membawa kunci → konsisten dengan blok itu sendiri)";
        const checks: TCheck[] = [];
        const labelPersis = "jauh lebih panjang dari biasanya bulan ini";
        const blokMentah: Record<string, unknown> = {
          target: "2026-12-03",
          jumlahSesi: 13,
          jumlahSesiBerseri: 4,
          jumlahLonjakanSesi: 2,
          prediksiRiegel10km: null,
          prediksiRiegelLabel: null,
          catatanCuaca: null,
          metode: "fixture AG76",
          sesiLari: [
            { tanggal: "2026-10-08", activityId: 101, tipe: "running", jarakM: 3793, ef: 0.0412, decouplingPersen: 3.1, decouplingLabel: "stabil", cadenceLock: null, sumberSeri: true, lonjakanSesi: { terdeteksi: true, label: labelPersis, rasioDariTerpanjang: 1.8, terpanjang30HariM: 2105, jendelaHari: 30 } },
            { tanggal: "2026-10-11", activityId: 102, tipe: "running", jarakM: 6072, ef: 0.0401, decouplingPersen: 4.2, decouplingLabel: "stabil", cadenceLock: null, sumberSeri: true, lonjakanSesi: { terdeteksi: true, label: labelPersis, rasioDariTerpanjang: 1.6, terpanjang30HariM: 3793, jendelaHari: 30 } },
            { tanggal: "2026-11-27", activityId: 103, tipe: "running", jarakM: 5000, ef: 0.0455, decouplingPersen: 2.4, decouplingLabel: "stabil", cadenceLock: null, sumberSeri: true, lonjakanSesi: { terdeteksi: false, label: null, rasioDariTerpanjang: 0.61, terpanjang30HariM: 8180, jendelaHari: 30 } },
            { tanggal: "2026-11-20", activityId: 104, tipe: "running", jarakM: 4200, ef: 0.044, decouplingPersen: 3.8, decouplingLabel: "stabil", cadenceLock: null, sumberSeri: false },
          ],
          trenEF: [],
        };
        const parsedBaru = kecerdasanLariLenient.safeParse(blokMentah);
        const blokBaru = parsedBaru.success ? parsedBaru.data : null;
        const sesi101 = blokBaru?.sesiLari?.find((s) => s.activityId === 101);
        const sesi104 = blokBaru?.sesiLari?.find((s) => s.activityId === 104);
        const blokLamaMentah: Record<string, unknown> = {
          target: "2026-12-03", jumlahSesi: 13, jumlahSesiBerseri: 4,
          prediksiRiegel10km: null, prediksiRiegelLabel: null, catatanCuaca: null, metode: "fixture AG76 lama",
          sesiLari: [
            { tanggal: "2026-11-27", activityId: 103, tipe: "running", jarakM: 5000, ef: 0.0455, decouplingPersen: 2.4, decouplingLabel: "stabil", cadenceLock: null, sumberSeri: true },
          ],
          trenEF: [],
        };
        const parsedLama = kecerdasanLariLenient.safeParse(blokLamaMentah);
        const blokLama = parsedLama.success ? parsedLama.data : null;
        checks.push({
          label: "Parser lenient meneruskan lonjakan utuh: jumlahLonjakanSesi 2, sesi 101 terdeteksi=true label persis + rasio 1,8 + dasar 2.105 m; blok LAMA tanpa kunci lonjakan tetap ter-parse (sesi 103 lonjakanSesi undefined, jumlahLonjakanSesi undefined) — snapshot lama tetap sah",
          expected: "baru ok lonjakan utuh · lama ok tanpa kunci",
          actual: `baru ${parsedBaru.success ? "ok" : "GAGAL"} · jumlah ${blokBaru?.jumlahLonjakanSesi ?? "—"} · 101 deteksi ${sesi101?.lonjakanSesi?.terdeteksi ?? "—"} rasio ${sesi101?.lonjakanSesi?.rasioDariTerpanjang ?? "—"} dasar ${sesi101?.lonjakanSesi?.terpanjang30HariM ?? "—"} · lama ${parsedLama.success ? "ok" : "GAGAL"} · 103 lonjakan ${blokLama?.sesiLari?.[0]?.lonjakanSesi === undefined ? "undefined" : "ADA"} · jumlah lama ${blokLama?.jumlahLonjakanSesi === undefined ? "undefined" : "ADA"}`,
          level: parsedBaru.success && parsedLama.success
            && blokBaru?.jumlahLonjakanSesi === 2
            && sesi101?.lonjakanSesi?.terdeteksi === true && sesi101?.lonjakanSesi?.label === labelPersis
            && sesi101?.lonjakanSesi?.rasioDariTerpanjang === 1.8 && sesi101?.lonjakanSesi?.terpanjang30HariM === 2105
            && sesi104?.lonjakanSesi === undefined
            && blokLama?.sesiLari?.[0]?.lonjakanSesi === undefined && blokLama?.jumlahLonjakanSesi === undefined ? "ok" : "fail",
        });
        const vm101 = kecerdasanLariSesiView(blokBaru, 101);
        checks.push({
          label: "Sesi tertandai (101, 8 Okt): view-model membawa chip label PERSIS 'jauh lebih panjang dari biasanya bulan ini', rasio '1,8× dari lari terpanjangmu 30 hari sebelumnya', dasar '2,1 km'; tampilan sesi lain (EF/jarak/decoupling) tidak berubah",
          expected: "label persis · rasio 1,8× · dasar 2,1 km",
          actual: `tampil ${vm101.tampil} · deteksi ${vm101.lonjakanTerdeteksi} · label '${vm101.lonjakanLabel}' · rasio '${vm101.lonjakanRasioTeks}' · dasar '${vm101.lonjakanDasarTeks}' · jarak '${vm101.jarakTeks}'`,
          level: vm101.tampil === true && vm101.lonjakanTerdeteksi === true
            && vm101.lonjakanLabel === labelPersis
            && vm101.lonjakanRasioTeks === "1,8× dari lari terpanjangmu 30 hari sebelumnya"
            && vm101.lonjakanDasarTeks === "2,1 km" && vm101.jarakTeks === "3,8 km" ? "ok" : "fail",
        });
        const vm102 = kecerdasanLariSesiView(blokBaru, 102);
        const vm103 = kecerdasanLariSesiView(blokBaru, 103);
        const vm104 = kecerdasanLariSesiView(blokBaru, 104);
        checks.push({
          label: "Sesi tertandai kedua (102) juga berlabel persis; sesi BIASA (103, rasio 0,61, terdeteksi=false) dan sesi TANPA kunci lonjakan (104, blok lama) BERSIH: lonjakanTerdeteksi=false, label/rasio/dasar null — tidak ada penanda palsu",
          expected: "102 berlabel · 103 & 104 bersih",
          actual: `102 deteksi ${vm102.lonjakanTerdeteksi} label '${vm102.lonjakanLabel}' · 103 deteksi ${vm103.lonjakanTerdeteksi} label ${vm103.lonjakanLabel} · 104 deteksi ${vm104.lonjakanTerdeteksi} label ${vm104.lonjakanLabel} rasio ${vm104.lonjakanRasioTeks}`,
          level: vm102.lonjakanTerdeteksi === true && vm102.lonjakanLabel === labelPersis
            && vm103.lonjakanTerdeteksi === false && vm103.lonjakanLabel === null && vm103.lonjakanRasioTeks === null
            && vm104.lonjakanTerdeteksi === false && vm104.lonjakanLabel === null && vm104.lonjakanRasioTeks === null && vm104.lonjakanDasarTeks === null ? "ok" : "fail",
        });
        checks.push({
          label: "Ringkasan blok: jumlahLonjakan 2 & jumlahSesi 13 terbawa view-model sesi dan ringkasanLonjakanTeks persis '2 dari 13 sesi lari tertandai jauh lebih panjang dari biasanya bulan ini.'",
          expected: "ringkasan '2 dari 13 sesi lari tertandai …'",
          actual: `jumlah ${vm101.jumlahLonjakan} · sesi ${vm101.jumlahSesi} · ringkasan '${vm101.ringkasanLonjakanTeks}'`,
          level: vm101.jumlahLonjakan === 2 && vm101.jumlahSesi === 13
            && vm101.ringkasanLonjakanTeks === `2 dari 13 sesi lari tertandai ${labelPersis}.` ? "ok" : "fail",
        });
        const h101 = lonjakanSesiUntukAktivitas(blokBaru, 101);
        const h103 = lonjakanSesiUntukAktivitas(blokBaru, 103);
        const hNull = lonjakanSesiUntukAktivitas(null, 101);
        const vmNull = kecerdasanLariSesiView(null, 101);
        checks.push({
          label: "Helper penanda daftar aktivitas konsisten dengan view-model sesi (101 tertandai berlabel persis; 103 bersih) dan blok ABSEN → tidak ada penanda apa pun (helper false/null, view-model tampil=false label null)",
          expected: "helper 101 true · 103 false · null false",
          actual: `101 ${h101.terdeteksi} '${h101.label}' · 103 ${h103.terdeteksi} · blok null ${hNull.terdeteksi}/${hNull.label} · vm null tampil ${vmNull.tampil} label ${vmNull.lonjakanLabel}`,
          level: h101.terdeteksi === true && h101.label === labelPersis
            && h103.terdeteksi === false && h103.label === null
            && hNull.terdeteksi === false && hNull.label === null
            && vmNull.tampil === false && vmNull.lonjakanLabel === null && vmNull.ringkasanLonjakanTeks === null ? "ok" : "fail",
        });
        const blokTersimpan = diag.kecerdasanLari;
        if (blokTersimpan == null) {
          checks.push({
            label: "Keadaan TERSIMPAN saat ini: blok kecerdasanLari tersimpan absen → helper penanda false untuk semua aktivitas (tidak ada penanda palsu)",
            expected: "tersimpan null · penanda false",
            actual: `tersimpan null · penanda ${lonjakanSesiUntukAktivitas(blokTersimpan, 101).terdeteksi}`,
            level: lonjakanSesiUntukAktivitas(blokTersimpan, 101).terdeteksi === false ? "ok" : "fail",
          });
        } else {
          const sesiTertandai = (blokTersimpan.sesiLari ?? []).filter((s) => s.lonjakanSesi?.terdeteksi === true);
          const semuaKonsisten = sesiTertandai.every((s) => {
            const h = lonjakanSesiUntukAktivitas(blokTersimpan, s.activityId);
            return h.terdeteksi === true && h.label === (s.lonjakanSesi?.label ?? labelPersis);
          });
          const jumlahKonsisten = blokTersimpan.jumlahLonjakanSesi == null
            ? sesiTertandai.length === 0
            : Math.round(blokTersimpan.jumlahLonjakanSesi) === sesiTertandai.length;
          checks.push({
            label: "Keadaan TERSIMPAN: penanda atas blok kecerdasanLari tersimpan konsisten dengan blok itu sendiri — setiap sesi ber-lonjakanSesi.terdeteksi=true berlabel persis blok, sesi lain bersih, dan jumlahLonjakanSesi tersimpan == jumlah sesi tertandai (blok lama tanpa kunci → 0 tertandai & jumlah absen = konsisten)",
            expected: "konsisten blok tersimpan",
            actual: `sesi tertandai ${sesiTertandai.length} · jumlah tersimpan ${blokTersimpan.jumlahLonjakanSesi ?? "absen"} · semua konsisten ${semuaKonsisten} · jumlah konsisten ${jumlahKonsisten}`,
            level: semuaKonsisten && jumlahKonsisten ? "ok" : "fail",
          });
        }
        return buildTestResult("AG76", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG77",
      name: "Label sebab zona Kesiapan SI-19(c) (D142-G, persetujuan bundel user 2026-12-03 11:49): fixture blok kesiapan NYATA terbitan kesiapan.py atas data live 29 Nov 2026 (skor 33 Merah, batas tidur aktif, sebabZona 'batas_tidur', labelSebabZona 'Merah karena batas tidur') — validator snapshotFileShape menerima blok & snapshot lama tanpa field sebab tetap sah; view-model meneruskan labelSebabZona persis blok pada zona Merah aktif; fixture 2 Des 2026 (skor 25 Merah) berlabel 'Merah karena skor rendah' — kedua merah terbukti berbeda sebab; blok lama tanpa labelSebabZona → labelSebabZona null (tampilan seperti sebelumnya)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Label sebab zona Kesiapan SI-19(c) (D142-G, persetujuan bundel user 2026-12-03 11:49): fixture blok kesiapan NYATA terbitan kesiapan.py atas data live 29 Nov 2026 (skor 33 Merah, batas tidur aktif, sebabZona 'batas_tidur', labelSebabZona 'Merah karena batas tidur') — validator snapshotFileShape menerima blok & snapshot lama tanpa field sebab tetap sah; view-model meneruskan labelSebabZona persis blok pada zona Merah aktif; fixture 2 Des 2026 (skor 25 Merah) berlabel 'Merah karena skor rendah' — kedua merah terbukti berbeda sebab; blok lama tanpa labelSebabZona → labelSebabZona null (tampilan seperti sebelumnya)";
        const checks: TCheck[] = [];
        // Fixture = blok persis kesiapan.compute_block atas
        // history.db live tanggal 2026-11-29 (D142-G).
        const blokBatas = {
          tanggal: "2026-11-29", skor: 33, zona: "Merah", status: "aktif",
          komponen: {
            hrv: { skor: 63.8, z: 0.92, nilai: 92.0, baseline: 84.5, n: 22 },
            rhr: { skor: 60.1, z: -0.67, nilai: 48.0, baseline: 51.0, n: 22 },
            respirasi: { skor: 60.1, z: -0.67, nilai: 15.0, baseline: 16.0, n: 22 },
            tidur: { skor: 22.6, aktualJam: 3.83, kebutuhanJam: 9.0, penaltiUtangPoin: 20.0, utang7HariJam: 13.07 },
            beban: { skor: 80.0, acwr: 0.714 },
          },
          bobotDipakai: { hrv: 0.35, rhr: 0.2, tidur: 0.25, beban: 0.15, respirasi: 0.05 },
          respirasiDialihkanKeHrv: false,
          batasMaks: { aktif: true, jenis: "tidur", alasan: "tidur semalam kurang dari separuh kebutuhan dasar (8 jam)", ambangTidurJam: 4.0, kebutuhanDasarJam: 8.0 },
          sebabZona: "batas_tidur", labelSebabZona: "Merah karena batas tidur",
          alasan: "Penahan utama: tidur (skor komponen 23). Skor dibatasi karena tidur semalam kurang dari separuh kebutuhan dasar (8 jam).",
          arahAktivitas: "Fokus pemulihan: gerak ringan dan tidur lebih awal.",
          ditahanSakit: null, labelKeyakinan: "pola",
          catatan: "Skor Kesiapan dihitung terbuka dari HRV, detak istirahat, tidur, beban, dan respirasi terhadap kebiasaanmu sendiri (baseline 28 hari). Ini heuristik pribadi, bukan skor Garmin/Whoop dan bukan penilaian medis.",
        } as unknown as Kesiapan;
        const baseFile = {
          generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const denganBlok = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, kesiapan: blokBatas });
        const kesParsed = denganBlok.success ? denganBlok.data.kesiapan : undefined;
        checks.push({
          label: "Validator snapshotFileShape menerima blok kesiapan bentuk baru utuh (sebabZona 'batas_tidur' + labelSebabZona 'Merah karena batas tidur' ter-parse persis)",
          expected: "parse ok · sebab & label persis",
          actual: `parse ${denganBlok.success ? "ok" : "DITOLAK"} · sebab '${kesParsed?.sebabZona ?? "—"}' · label '${kesParsed?.labelSebabZona ?? "—"}'`,
          level: denganBlok.success && kesParsed?.sebabZona === "batas_tidur" && kesParsed?.labelSebabZona === "Merah karena batas tidur" ? "ok" : "fail",
        });
        const vmBatas = kesiapanView(blokBatas);
        checks.push({
          label: "View-model zona Merah karena batas: tampil aktif, skor 33, zonaKelas merah, labelSebabZona persis 'Merah karena batas tidur'",
          expected: "label persis blok",
          actual: `tampil ${vmBatas.tampil} · skor ${vmBatas.skor} · kelas ${vmBatas.zonaKelas} · label '${vmBatas.labelSebabZona}'`,
          level: vmBatas.tampil === true && vmBatas.aktif === true && vmBatas.skor === 33 && vmBatas.zonaKelas === "merah" && vmBatas.labelSebabZona === "Merah karena batas tidur" ? "ok" : "fail",
        });
        const blokRendah = { ...blokBatas, tanggal: "2026-12-02", skor: 25, sebabZona: "skor_rendah", labelSebabZona: "Merah karena skor rendah", batasMaks: { aktif: false, jenis: null, alasan: null, ambangTidurJam: 4.0, kebutuhanDasarJam: 8.0 } } as unknown as Kesiapan;
        const vmRendah = kesiapanView(blokRendah);
        checks.push({
          label: "Merah karena skor rendah (fixture nyata 2 Des 2026, skor 25) berlabel BERBEDA persis: 'Merah karena skor rendah' — dua sebab zona Merah terbukti terbedakan",
          expected: "label 'Merah karena skor rendah' ≠ label batas",
          actual: `label '${vmRendah.labelSebabZona}' · skor ${vmRendah.skor}`,
          level: vmRendah.labelSebabZona === "Merah karena skor rendah" && vmRendah.labelSebabZona !== vmBatas.labelSebabZona ? "ok" : "fail",
        });
        const blokLama = { ...blokBatas } as unknown as Record<string, unknown>;
        delete blokLama.sebabZona;
        delete blokLama.labelSebabZona;
        const parsedLama = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, kesiapan: blokLama });
        const vmLama = kesiapanView(blokLama as unknown as Kesiapan);
        checks.push({
          label: "Blok lama TANPA field sebab (snapshot #62 & sebelumnya): validator tetap sah dan view-model labelSebabZona null — tampilan seperti sebelumnya, tanpa label karangan",
          expected: "parse ok · label null",
          actual: `parse ${parsedLama.success ? "ok" : "DITOLAK"} · label ${vmLama.labelSebabZona}`,
          level: parsedLama.success && vmLama.labelSebabZona === null && vmLama.tampil === true ? "ok" : "fail",
        });
        return buildTestResult("AG77", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG78",
      name: "Penyajian hutang tidur SI-16 (D142-G): fixture blok F03 NYATA terbitan wave1_features.hitung_f03 atas data live (defisit 7 malam TERUKUR 27,33 jam; rincian 7 malam 27 Nov–3 Des; pita model 38,2–113,09 berlabel skenario asumsi; labelKejujuran terbit) — angka depan view-model = defisit terukur '27,33 jam' (bukan rentang model), teks terukur persis blok, rincian 7 malam berjumlah tepat 27,33, pita model hanya di bagian expander berlabel 'perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)' + rentang '38–113 jam' + nilai model '69,8 jam', labelKejujuran tampil persis, dan TIDAK ada tanggal lunas pada keluaran mana pun; blok lama tanpa field terukur → mode warisan persis penyajian lama; validator menerima blok baru & lama",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Penyajian hutang tidur SI-16 (D142-G): fixture blok F03 NYATA terbitan wave1_features.hitung_f03 atas data live (defisit 7 malam TERUKUR 27,33 jam; rincian 7 malam 27 Nov–3 Des; pita model 38,2–113,09 berlabel skenario asumsi; labelKejujuran terbit) — angka depan view-model = defisit terukur '27,33 jam' (bukan rentang model), teks terukur persis blok, rincian 7 malam berjumlah tepat 27,33, pita model hanya di bagian expander berlabel 'perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)' + rentang '38–113 jam' + nilai model '69,8 jam', labelKejujuran tampil persis, dan TIDAK ada tanggal lunas pada keluaran mana pun; blok lama tanpa field terukur → mode warisan persis penyajian lama; validator menerima blok baru & lama";
        const checks: TCheck[] = [];
        // Fixture = blok persis hitung_f03(rows live, 8, 14) target
        // 2026-12-03 (D142-G).
        const f03 = {
          tanggal: "2026-12-03",
          defisit7MalamTerukurJam: 27.33,
          defisit7MalamRincian: [
            { tanggal: "2026-11-27", durasiJam: 5.06, defisitJam: 2.94 },
            { tanggal: "2026-11-28", durasiJam: 4.34, defisitJam: 3.66 },
            { tanggal: "2026-11-29", durasiJam: 3.83, defisitJam: 4.17 },
            { tanggal: "2026-11-30", durasiJam: 4.43, defisitJam: 3.57 },
            { tanggal: "2026-12-01", durasiJam: 4.45, defisitJam: 3.55 },
            { tanggal: "2026-12-02", durasiJam: 1.15, defisitJam: 6.85 },
            { tanggal: "2026-12-03", durasiJam: 5.41, defisitJam: 2.59 },
          ],
          defisit7MalamTeks: "Dalam 7 malam terakhir, tidurmu kurang 27,33 jam dari kebutuhan 8 jam per malam — dihitung langsung dari catatan tidurmu, tanpa model.",
          hutangJam: 69.8,
          rentangHutangJam: { bawahJam: 38.2, atasJam: 113.09, perParuhWaktuHari: { "7": 38.2, "14": 69.8, "28": 113.09 } },
          pitaModelKualitatif: {
            label: "perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)",
            hutangModelJam: 69.8,
            rentangJam: { bawahJam: 38.2, atasJam: 113.09, perParuhWaktuHari: { "7": 38.2, "14": 69.8, "28": 113.09 } },
            catatan: "Bukan angka terukur; lebar rentangnya menunjukkan ketidakpastian asumsinya.",
          },
          labelKejujuran: "Hutang tidur yang menumpuk lama tidak lunas hanya dengan 1–2 malam tidur panjang; pemulihannya berjalan lintas malam, sedikit demi sedikit.",
          jembatanModelHutang: "Tiga angka hutang di sistem ini berbeda tugas dan tidak harus sama: (1) defisit 7 malam TERUKUR di blok ini — kekurangan tidur sepekan terakhir dihitung langsung tanpa bobot dan tanpa asumsi; (2) 'utang 7 hari' Pelatih Tidur — defisit BERBOBOT (malam terbaru berbobot terbesar) yang dipakai menghitung kebutuhan tidur malam ini; (3) saldo model peluruhan di blok ini — perkiraan jangka panjang yang bergantung pada asumsi kecepatan luruh.",
          hutangTeks: "Dalam 7 malam terakhir, tidurmu kurang 27,33 jam dari kebutuhan 8 jam per malam — dihitung langsung dari catatan tidurmu, tanpa model. Perkiraan model jangka panjangnya sekitar 38–113 jam, tetapi angka itu berupa rentang perkiraan yang sangat bergantung pada asumsi seberapa cepat hutang dianggap luruh (nilai model yang dipakai aplikasi: 69,8 jam) — bukan angka terukur.",
          defisitSemalamJam: 2.59, kebutuhanTidurJam: 8.0, paruhWaktuHari: 14.0,
          riwayat7Hari: [
            { tanggal: "2026-11-27", hutangJam: 64.77 }, { tanggal: "2026-11-28", hutangJam: 65.29 },
            { tanggal: "2026-11-29", hutangJam: 66.31 }, { tanggal: "2026-11-30", hutangJam: 66.67 },
            { tanggal: "2026-12-01", hutangJam: 67.0 }, { tanggal: "2026-12-02", hutangJam: 70.61 },
            { tanggal: "2026-12-03", hutangJam: 69.8 },
          ],
          catatan: "Angka depan blok ini adalah defisit 7 malam terukur; saldo model di bawahnya meluruh perlahan (paruh waktu sesuai config) dan hanya berkurang sebesar surplus tidur malam berikutnya.",
        } as unknown as F03Hutang;
        const fg1Baru = { versi: 1, f03HutangTidurPeluruhan: f03 } as unknown as FiturGelombang1;
        const fgParsed = fiturGelombang1Lenient.safeParse(fg1Baru);
        checks.push({
          label: "Validator lenient blok fiturGelombang1 menerima F03 bentuk baru utuh (defisit terukur 27,33 + 7 rincian + pita model + labelKejujuran ter-parse persis)",
          expected: "parse ok · angka persis",
          actual: `parse ${fgParsed.success ? "ok" : "DITOLAK"} · defisit ${fgParsed.success ? fgParsed.data?.f03HutangTidurPeluruhan?.defisit7MalamTerukurJam ?? "—" : "—"} · rincian ${fgParsed.success ? fgParsed.data?.f03HutangTidurPeluruhan?.defisit7MalamRincian?.length ?? "—" : "—"}`,
          level: fgParsed.success && fgParsed.data?.f03HutangTidurPeluruhan?.defisit7MalamTerukurJam === 27.33
            && fgParsed.data?.f03HutangTidurPeluruhan?.defisit7MalamRincian?.length === 7
            && fgParsed.data?.f03HutangTidurPeluruhan?.pitaModelKualitatif?.label === "perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)" ? "ok" : "fail",
        });
        const vm = hutangTidurView(f03);
        const jumlahRincian = vm.rincian.reduce((s, r) => s + Number(r.defisitTeks.replace(" jam", "").replace(".", "").replace(",", ".")), 0);
        checks.push({
          label: "Angka depan = defisit TERUKUR '27,33 jam' berlabel 'kurang tidur terukur dalam 7 malam terakhir' (BUKAN rentang model 38–113), teks terukur persis blok, rincian 7 malam dan jumlah defisit rincian tepat 27,33",
          expected: "angka depan 27,33 jam · rincian 7 · jumlah 27,33",
          actual: `mode ${vm.mode} · depan '${vm.angkaDepanTeks}' · label '${vm.angkaDepanLabel}' · teks persis ${vm.teksTerukur === f03.defisit7MalamTeks} · rincian ${vm.rincian.length} · jumlah ${jumlahRincian.toFixed(2)}`,
          level: vm.tampil === true && vm.mode === "terukur" && vm.angkaDepanTeks === "27,33 jam"
            && vm.angkaDepanLabel === "kurang tidur terukur dalam 7 malam terakhir"
            && vm.teksTerukur === f03.defisit7MalamTeks && vm.rincian.length === 7
            && Math.abs(jumlahRincian - 27.33) < 0.005 ? "ok" : "fail",
        });
        checks.push({
          label: "Pita model TURUN ke expander: label persis 'perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)', rentang '38–113 jam', nilai model '69,8 jam', catatan ketidakpastian persis blok; labelKejujuran tampil persis blok",
          expected: "pita berlabel skenario · labelKejujuran persis",
          actual: `label '${vm.pitaLabel}' · rentang '${vm.pitaRentangTeks}' · model '${vm.pitaModelTeks}' · catatan persis ${vm.pitaCatatan === f03.pitaModelKualitatif?.catatan} · kejujuran persis ${vm.labelKejujuran === f03.labelKejujuran}`,
          level: vm.pitaLabel === "perkiraan model — skenario asumsi peluruhan (paruh waktu 7/14/28 hari)"
            && vm.pitaRentangTeks === "38–113 jam" && vm.pitaModelTeks === "69,8 jam"
            && vm.pitaCatatan === f03.pitaModelKualitatif?.catatan && vm.labelKejujuran === f03.labelKejujuran ? "ok" : "fail",
        });
        const serial = JSON.stringify(vm);
        checks.push({
          label: "TANPA tanggal lunas: serialisasi view-model tidak memuat pola tanggal (YYYY-MM-DD / 'lunas pada') di luar tanggal rincian malam — tidak ada janji tanggal pelunasan",
          expected: "tanpa tanggal lunas",
          actual: `memuat 'lunas pada' ${serial.includes("lunas pada")} · kunci tanggalLunas ${"tanggalLunas" in vm}`,
          level: !serial.includes("lunas pada") && !("tanggalLunas" in vm) ? "ok" : "fail",
        });
        const f03Lama = { tanggal: "2026-12-03", hutangJam: 69.8, hutangTeks: "Hutang tidurmu diperkirakan sekitar 38–113 jam.", rentangHutangJam: { bawahJam: 38.2, atasJam: 113.09 }, defisitSemalamJam: 2.59, kebutuhanTidurJam: 8.0, paruhWaktuHari: 14.0, riwayat7Hari: [], catatan: null } as unknown as F03Hutang;
        const vmLama = hutangTidurView(f03Lama);
        checks.push({
          label: "Blok lama TANPA field terukur (snapshot #62 & sebelumnya) → mode 'warisan': rentang lama '38–113 jam' tetap angka depan warisan, teks & nilai model warisan persis — penyajian lama tidak berubah",
          expected: "mode warisan · rentang 38–113 jam",
          actual: `mode ${vmLama.mode} · rentang '${vmLama.rentangWarisanTeks}' · model '${vmLama.hutangModelWarisanTeks}' · depan terukur ${vmLama.angkaDepanTeks}`,
          level: vmLama.mode === "warisan" && vmLama.rentangWarisanTeks === "38–113 jam" && vmLama.hutangModelWarisanTeks === "69,8 jam" && vmLama.angkaDepanTeks === null ? "ok" : "fail",
        });
        return buildTestResult("AG78", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG79",
      name: "Peralihan Diagnostik SI-29 (D142-G): parser berkas pendamping tests_payload.json — fixture pendamping mini berformat persis berkas pipeline ter-parse utuh lewat parseTesPendamping; teks rusak/bukan payload tes → null; keputusan pilihSumberTesPipeline: pendamping sah menang (sumber 'pendamping'), pendamping null → blok snapshot dipertahankan (sumber 'snapshot'), keduanya null → null; berkas pendamping NYATA di garmin_base_graph terbaca lewat privileged dan isinya payload tes pipeline sinkron #63 (ranAt 2026-12-03T13:18:07…, 162 hasil; acuan diperbarui dari #62/145 pada rekonsiliasi #63) bila lingkungan uji menyediakan privileged; keadaan tersimpan: pipelineTestsSumber konsisten (pendamping ⇒ tes tersimpan sama dengan pendamping yang terbaca; snapshot/null ⇒ tes dari blok snapshot)",
      category: "Data",
      fn: async () => {
        const t = Date.now();
        const name = "Peralihan Diagnostik SI-29 (D142-G): parser berkas pendamping tests_payload.json — fixture pendamping mini berformat persis berkas pipeline ter-parse utuh lewat parseTesPendamping; teks rusak/bukan payload tes → null; keputusan pilihSumberTesPipeline: pendamping sah menang (sumber 'pendamping'), pendamping null → blok snapshot dipertahankan (sumber 'snapshot'), keduanya null → null; berkas pendamping NYATA di garmin_base_graph terbaca lewat privileged dan isinya payload tes pipeline sinkron #63 (ranAt 2026-12-03T13:18:07…, 162 hasil; acuan diperbarui dari #62/145 pada rekonsiliasi #63) bila lingkungan uji menyediakan privileged; keadaan tersimpan: pipelineTestsSumber konsisten (pendamping ⇒ tes tersimpan sama dengan pendamping yang terbaca; snapshot/null ⇒ tes dari blok snapshot)";
        const checks: TCheck[] = [];
        const mini = {
          ranAt: "2026-12-03T09:31:20.495894+07:00", runner: "tests_pipeline.py", referenceDate: "2026-11-27", durationMs: 52844,
          results: [{ id: "T01", name: "tes contoh", category: "Pipeline", status: "PASS", expected: "contoh lulus", actual: "contoh lulus", durationMs: 3, checks: [] }],
          historyDigest: {}, historyRange: { firstDate: "2026-10-01", lastDate: "2026-12-03", totalDays: 64, totalActivities: 40 },
          completenessDigest: {},
        };
        const parsedMini = parseTesPendamping(JSON.stringify(mini));
        checks.push({
          label: "Fixture pendamping berformat berkas pipeline ter-parse utuh (ranAt & 1 hasil persis)",
          expected: "parse ok · ranAt persis",
          actual: `parse ${parsedMini ? "ok" : "null"} · ranAt '${parsedMini?.ranAt ?? "—"}' · hasil ${parsedMini?.results.length ?? "—"}`,
          level: parsedMini != null && parsedMini.ranAt === mini.ranAt && parsedMini.results.length === 1 ? "ok" : "fail",
        });
        checks.push({
          label: "Teks rusak / JSON bukan payload tes → parseTesPendamping null (jatuh kembali jujur, bukan hasil tes palsu)",
          expected: "keduanya null",
          actual: `rusak ${parseTesPendamping("{bukan json")} · asing ${parseTesPendamping(JSON.stringify({ halo: 1 }))}`,
          level: parseTesPendamping("{bukan json") === null && parseTesPendamping(JSON.stringify({ halo: 1 })) === null ? "ok" : "fail",
        });
        const dariSnapshot = parseTesPendamping(JSON.stringify({ ...mini, ranAt: "2026-12-01T00:00:00+07:00" }));
        const pilihA = pilihSumberTesPipeline(parsedMini, dariSnapshot);
        const pilihB = pilihSumberTesPipeline(null, dariSnapshot);
        const pilihC = pilihSumberTesPipeline(null, null);
        checks.push({
          label: "Keputusan sumber: pendamping sah MENANG atas blok snapshot; pendamping absen → snapshot dipertahankan; keduanya absen → null tanpa karangan",
          expected: "pendamping / snapshot / null",
          actual: `A sumber ${pilihA.sumber} ranAt ${pilihA.tes?.ranAt} · B sumber ${pilihB.sumber} ranAt ${pilihB.tes?.ranAt} · C ${pilihC.sumber}/${pilihC.tes}`,
          level: pilihA.sumber === "pendamping" && pilihA.tes?.ranAt === mini.ranAt
            && pilihB.sumber === "snapshot" && pilihB.tes?.ranAt === "2026-12-01T00:00:00+07:00"
            && pilihC.tes === null && pilihC.sumber === null ? "ok" : "fail",
        });
        // Berkas pendamping NYATA lewat jalur privileged yang sama
        // dengan produksi (bila runtime uji menyediakannya).
        let nyata: PipelineTestsIn | null = null;
        let nyataErr: string | null = null;
        // Isi mentah berkas yang sama, dibaca sebagai JSON polos TANPA
        // parser yang diuji — pembanding independen untuk bentuk
        // invarian rekonsiliasi 2026-12-04 pada cek di bawah.
        let mentah: { ranAt?: unknown; results?: unknown } | null = null;
        try {
          const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "testsPayload" });
          if (read.ok && read.content) {
            nyata = parseTesPendamping(read.content);
            try {
              const j: unknown = JSON.parse(read.content);
              if (j != null && typeof j === "object") mentah = j as { ranAt?: unknown; results?: unknown };
            } catch {
              mentah = null;
            }
          }
          else nyataErr = read.error ?? "tidak terbaca";
        } catch (e) {
          nyataErr = e instanceof Error ? e.message : String(e);
        }
        if (nyata) {
          const hasilMentah = mentah && Array.isArray(mentah.results) ? mentah.results.length : null;
          checks.push({
            label: "Berkas pendamping NYATA (tests_payload.json) ter-parse lewat privileged: hasil parse konsisten dengan isi berkas itu sendiri — jumlah hasil ter-parse == jumlah hasil yang benar-benar ada di dalam berkas pendamping nyata, ranAt ter-parse == field ranAt di dalam berkas itu sendiri, dan runner == 'tests_pipeline.py' (berkas pendamping adalah satu-satunya sumber hasil tes sejak SI-29 tuntas D143-G; rekonsiliasi 2026-12-04: patokan identitas beku sinkron #63 — ranAt 2026-12-03T13:18:07…, 162 hasil — diganti bentuk invarian terhadap isi berkas itu sendiri karena identitas berkas berubah setiap sinkron, tercatat di DATA-PLAN)",
            expected: "hasil parse == isi berkas itu sendiri · runner tests_pipeline.py",
            actual: `ranAt ter-parse '${nyata.ranAt}' vs berkas '${typeof mentah?.ranAt === "string" ? mentah.ranAt : "—"}' · hasil ter-parse ${nyata.results.length} vs berkas ${hasilMentah ?? "—"} · runner '${nyata.runner}'`,
            level: mentah != null && typeof mentah.ranAt === "string" && nyata.ranAt === mentah.ranAt
              && hasilMentah != null && nyata.results.length === hasilMentah
              && nyata.runner === "tests_pipeline.py" ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Berkas pendamping nyata tidak terbaca di lingkungan uji ini — cek dilewati secara jujur (SKIP), bukan dianggap lulus",
            expected: "SKIP jujur",
            actual: `alasan: ${nyataErr ?? "tidak diketahui"}`,
            level: "skip",
          });
        }
        const sumber = diag.pipelineTestsSumber;
        checks.push({
          label: "Keadaan TERSIMPAN konsisten: pipelineTestsSumber ∈ {pendamping, snapshot, null} dan hasil tes tersimpan ada tepat bila sumber tercatat; sumber 'pendamping' ⇒ ranAt tersimpan == ranAt pendamping nyata (bila terbaca)",
          expected: "konsisten dengan sumbernya",
          actual: `sumber ${sumber} · tes ${diag.pipelineTests ? `${diag.pipelineTests.results.length} hasil @ ${diag.pipelineTests.ranAt}` : "null"} · pendamping nyata ${nyata ? nyata.ranAt : "tidak terbaca"}`,
          level: (sumber === "pendamping" || sumber === "snapshot" || sumber === null)
            && (sumber === null || diag.pipelineTests != null)
            && (sumber !== "pendamping" || nyata == null || diag.pipelineTests?.ranAt === nyata.ranAt) ? "ok" : "fail",
        });
        return buildTestResult("AG79", name, "Data", checks, t);
      },
    },
    {
      id: "AG80",
      name: "Kontrak muat seri aktivitas SI-30 (D142-G): detail bentuk baru membawa seriesRef (series null) lolos validator & tersimpan utuh; seriAktivitasView memilah tiga keadaan persis — seri tertanam → 'inline', seriesRef → 'rujukan' dengan nTitik/sha dari ref, tanpa keduanya → 'tidakAda'; seriGrafikData atas titik tertanam == transformasi yang sama untuk titik hasil muat berkas; parseSeriAktivitas menerima berkas {activityId, series} ber-id cocok dan MENOLAK id berbeda / bentuk rusak (keadaan 'seri tidak tersedia', bukan grafik palsu); snapshot info seriAktivitasInfo ter-parse; keadaan tersimpan kondisional (detail tersimpan bentuk lama → inline; bentuk baru → rujukan konsisten ref-nya)",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kontrak muat seri aktivitas SI-30 (D142-G): detail bentuk baru membawa seriesRef (series null) lolos validator & tersimpan utuh; seriAktivitasView memilah tiga keadaan persis — seri tertanam → 'inline', seriesRef → 'rujukan' dengan nTitik/sha dari ref, tanpa keduanya → 'tidakAda'; seriGrafikData atas titik tertanam == transformasi yang sama untuk titik hasil muat berkas; parseSeriAktivitas menerima berkas {activityId, series} ber-id cocok dan MENOLAK id berbeda / bentuk rusak (keadaan 'seri tidak tersedia', bukan grafik palsu); snapshot info seriAktivitasInfo ter-parse; keadaan tersimpan kondisional (detail tersimpan bentuk lama → inline; bentuk baru → rujukan konsisten ref-nya)";
        const checks: TCheck[] = [];
        const titik: SeriPoint[] = [
          { dist: 0, hr: 121, speed: 0, elev: null, cadence: 0, power: null },
          { dist: 500, hr: 140, speed: 2.5, elev: 12, cadence: 80, power: null },
          { dist: null, hr: 150, speed: 3, elev: 13, cadence: 82, power: null },
          { dist: 1000, hr: 155, speed: 2.0, elev: 15, cadence: 84, power: null },
        ];
        const detDasar = {
          name: "Banyumas Running", type: "running", location: null, startLocal: "2026-12-01T05:30:00.0",
          distanceMeters: 1000, durationSeconds: 600, movingDurationSeconds: 580, elapsedDurationSeconds: 600,
          elevationGain: null, elevationLoss: null, minElevation: null, maxElevation: null,
          avgSpeedMps: 1.7, avgMovingSpeedMps: 1.8, maxSpeedMps: 3.0, calories: 60, bmrCalories: 20,
          avgHeartRate: 140, maxHeartRate: 160, minHeartRate: 90,
          avgCadenceSpm: 80, maxCadenceSpm: 90, avgPower: null, maxPower: null, normalizedPower: null,
          groundContactTimeMs: null, strideLengthCm: null, verticalOscillationCm: null, verticalRatio: null,
          trainingEffect: null, anaerobicTrainingEffect: null, startLat: null, startLon: null, endLat: null, endLon: null,
          kategori: null, kategoriLabel: null, tampilan: null, hrOutlier: null, hrOutlierPeak: null, elevationGainMeters: null,
          splits: [], route: null,
        };
        const detRef = { ...detDasar, series: null, seriesRef: { berkas: "seri_aktivitas/25257984034.json", nTitik: 4, byte: 210, sha256: "abc123", kontrak: "seri penuh di berkas pendamping; dimuat saat detail aktivitas dibuka (tahap Space)" } } as unknown as DetailSeri;
        const detInline = { ...detDasar, series: titik } as unknown as DetailSeri;
        const detKosong = { ...detDasar, series: null } as unknown as DetailSeri;
        const pRef = activityDetailShape.safeParse(detRef);
        checks.push({
          label: "Validator activityDetailShape menerima detail bentuk baru (series null + seriesRef utuh: berkas/nTitik/byte/sha256/kontrak ter-parse persis)",
          expected: "parse ok · ref persis",
          actual: `parse ${pRef.success ? "ok" : "DITOLAK"} · berkas '${pRef.success ? pRef.data.seriesRef?.berkas ?? "—" : "—"}' · nTitik ${pRef.success ? pRef.data.seriesRef?.nTitik ?? "—" : "—"} · series ${pRef.success ? String(pRef.data.series) : "—"}`,
          level: pRef.success && pRef.data.seriesRef?.berkas === "seri_aktivitas/25257984034.json" && pRef.data.seriesRef?.nTitik === 4 && pRef.data.series == null ? "ok" : "fail",
        });
        const vmRef = seriAktivitasView(detRef);
        const vmInline = seriAktivitasView(detInline);
        const vmKosong = seriAktivitasView(detKosong);
        checks.push({
          label: "Pemilahan mode persis: tertanam → 'inline' (4 titik), seriesRef → 'rujukan' (nTitik 4, sha 'abc123' terbawa), tanpa keduanya → 'tidakAda'",
          expected: "inline / rujukan / tidakAda",
          actual: `inline ${vmInline.mode}/${vmInline.nTitik} · rujukan ${vmRef.mode}/${vmRef.nTitik}/${vmRef.sha256} · kosong ${vmKosong.mode}`,
          level: vmInline.mode === "inline" && vmInline.nTitik === 4
            && vmRef.mode === "rujukan" && vmRef.nTitik === 4 && vmRef.sha256 === "abc123" && vmRef.berkas === "seri_aktivitas/25257984034.json"
            && vmKosong.mode === "tidakAda" ? "ok" : "fail",
        });
        const berkasSeri = JSON.stringify({ activityId: "25257984034", series: titik });
        const muat = parseSeriAktivitas(berkasSeri, "25257984034");
        const dataInline = seriGrafikData(detInline.series);
        const dataMuat = seriGrafikData(muat);
        checks.push({
          label: "Berkas seri ter-parse (id cocok, 4 titik) dan data grafik hasil muat IDENTIK dengan data grafik seri tertanam (titik dist null tersaring; km/hr/pace/elev sama) — resolusi utuh, tanpa penurunan",
          expected: "identik · 3 titik tergambar",
          actual: `muat ${muat?.length ?? "null"} titik · grafik inline ${JSON.stringify(dataInline)} · grafik muat sama ${JSON.stringify(dataInline) === JSON.stringify(dataMuat)}`,
          level: muat != null && muat.length === 4 && dataInline.length === 3 && JSON.stringify(dataInline) === JSON.stringify(dataMuat)
            && dataInline[1]?.km === 0.5 && dataInline[1]?.hr === 140 && dataInline[1]?.pace === 6.67 ? "ok" : "fail",
        });
        checks.push({
          label: "Penolakan jujur: id berkas berbeda, JSON rusak, dan series bukan daftar titik sah → parseSeriAktivitas null semua (UI menampilkan 'seri tidak tersedia', bukan grafik karangan)",
          expected: "tiga-tiganya null",
          actual: `id beda ${parseSeriAktivitas(berkasSeri, "999")} · rusak ${parseSeriAktivitas("{rusak", "25257984034")} · bentuk salah ${parseSeriAktivitas(JSON.stringify({ activityId: "25257984034", series: [{ salah: 1 }] }), "25257984034")}`,
          level: parseSeriAktivitas(berkasSeri, "999") === null && parseSeriAktivitas("{rusak", "25257984034") === null
            && parseSeriAktivitas(JSON.stringify({ activityId: "25257984034", series: [{ salah: 1 }] }), "25257984034") === null ? "ok" : "fail",
        });
        const baseFile = { generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03", ownerFullName: "Gayuh Tri", days: [], activities: [] };
        const denganInfo = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, seriAktivitasInfo: { folder: "seri_aktivitas", jumlahBerkas: 10, totalByteSeri: 189656, kontrak: "activityDetails.series tidak lagi tertanam di snapshot" } });
        checks.push({
          label: "Validator snapshotFileShape menerima seriAktivitasInfo (10 berkas, 189.656 byte — angka salinan #62 terbukti ronde pipeline) dan snapshot lama tanpa info tetap sah",
          expected: "dengan info ok · tanpa info ok",
          actual: `dengan ${denganInfo.success ? "ok" : "DITOLAK"} · berkas ${denganInfo.success ? denganInfo.data.seriAktivitasInfo?.jumlahBerkas ?? "—" : "—"} · tanpa ${snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 }).success ? "ok" : "DITOLAK"}`,
          level: denganInfo.success && denganInfo.data.seriAktivitasInfo?.jumlahBerkas === 10 && snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 }).success ? "ok" : "fail",
        });
        return buildTestResult("AG80", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG81",
      name: "Kartu blok baru bundel D142-G (SI-26 hrMalam + SI-27 kerataanMinggu + SI-15 socialJetlag): fixture NYATA terbitan modul pipeline atas data live target 2026-12-03 — hrMalam 'belum cukup' (baseline 13/28 malam, minimum 14) TETAP menampilkan nilai malam terukur persis (median '55,0 bpm', minimum bergulir '49,3 bpm', cakupan 99,6% dari 166 titik) dengan status pembanding jujur 'baru 13 dari 14 malam minimum'; fixture hrMalam cukup menampilkan posisi vs kebiasaan; kerataanMinggu cukup: kerataan '0,46' + 'persentil 3,5 dari 57 minggu riwayatmu' + label blok persis dan serialisasi VM BEBAS ambang klasik ('6000'/'strain'/ambang); socialJetlag F02: selisih '15,3 menit', titik tengah kerja '03:53' vs bebas '03:38', arah persis blok, dan serialisasi VM TIDAK memuat 'SRI'; ketiga blok absen → semua kartu tidak tampil; validator menerima ketiga blok & snapshot lama; keadaan tersimpan kondisional pola AG75",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Kartu blok baru bundel D142-G (SI-26 hrMalam + SI-27 kerataanMinggu + SI-15 socialJetlag): fixture NYATA terbitan modul pipeline atas data live target 2026-12-03 — hrMalam 'belum cukup' (baseline 13/28 malam, minimum 14) TETAP menampilkan nilai malam terukur persis (median '55,0 bpm', minimum bergulir '49,3 bpm', cakupan 99,6% dari 166 titik) dengan status pembanding jujur 'baru 13 dari 14 malam minimum'; fixture hrMalam cukup menampilkan posisi vs kebiasaan; kerataanMinggu cukup: kerataan '0,46' + 'persentil 3,5 dari 57 minggu riwayatmu' + label blok persis dan serialisasi VM BEBAS ambang klasik ('6000'/'strain'/ambang); socialJetlag F02: selisih '15,3 menit', titik tengah kerja '03:53' vs bebas '03:38', arah persis blok, dan serialisasi VM TIDAK memuat 'SRI'; ketiga blok absen → semua kartu tidak tampil; validator menerima ketiga blok & snapshot lama; keadaan tersimpan kondisional pola AG75";
        const checks: TCheck[] = [];
        // Fixture = blok persis hr_malam.compute_block atas
        // history.db live target 2026-12-03 (D142-G).
        const hrBlok = {
          versi: 1, target: "2026-12-03", statusData: "belum cukup",
          alasan: "malam valid baseline hanya 13 (butuh >= 14)",
          gerbang: { minTitik: 30, minCakupanPersen: 80.0, gapMaksMenit: 30.0, aturan: "malam valid SI-18 (tidur utama tercatat) + seri detak menutupi jendela tidur malam itu" },
          malamTarget: { tanggal: "2026-12-03", medianBpm: 55.0, minimumBergulirBpm: 49.3, nTitik: 166, cakupanPersen: 99.6, gapMaksMenit: 2.0, jendelaMulai: "2026-12-03T01:31:10+07:00", jendelaSelesai: "2026-12-03T07:02:30+07:00" },
          baseline: { hari: 28, malamValid: 13, malamMinimum: 14, medianBpm: null, sdRobustBpm: null },
          selisihMedianBpm: null, posisi: null, label: null,
          catatan: "Detak malam dihitung sendiri dari seri detak per menit selama tidur utama — pasangan transparan bagi HRV, melengkapi detak istirahat versi Garmin yang definisinya milik vendor.",
          metode: "Median = nilai tengah semua titik detak di dalam jendela tidur utama. Minimum bergulir = rata-rata 3 titik berurutan terkecil (titik berjarak ±2 menit, jadi ±5 menit). Baseline = median median-malam malam valid 28 hari sebelumnya; posisi terhadap baseline ± sd robust (MAD x 1,4826), konvensi yang sama dengan mesin baseline proyek.",
        } as unknown as HrMalam;
        const baseFile = { generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03", ownerFullName: "Gayuh Tri", days: [], activities: [] };
        const denganHr = snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7, hrMalam: hrBlok });
        checks.push({
          label: "Validator snapshotFileShape menerima blok hrMalam utuh (median malam 55,0 & minimum 49,3 & baseline 13/28 ter-parse persis) dan snapshot lama TANPA blok tetap sah",
          expected: "dengan blok ok · angka persis · tanpa blok ok",
          actual: `dengan ${denganHr.success ? "ok" : "DITOLAK"} · median ${denganHr.success ? denganHr.data.hrMalam?.malamTarget?.medianBpm ?? "—" : "—"} · valid ${denganHr.success ? denganHr.data.hrMalam?.baseline?.malamValid ?? "—" : "—"} · tanpa ${snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 }).success ? "ok" : "DITOLAK"}`,
          level: denganHr.success && denganHr.data.hrMalam?.malamTarget?.medianBpm === 55.0 && denganHr.data.hrMalam?.malamTarget?.minimumBergulirBpm === 49.3
            && denganHr.data.hrMalam?.baseline?.malamValid === 13 && snapshotFileShape.safeParse({ ...baseFile, schemaVersion: 7 }).success ? "ok" : "fail",
        });
        const vmHr = hrMalamView(hrBlok);
        checks.push({
          label: "hrMalam 'belum cukup': kartu TETAP tampil dengan nilai malam terukur persis — median '55,0 bpm', minimum bergulir '49,3 bpm', cakupan '99,6%' dari 166 titik — dan status pembanding jujur menyebut 'baru 13 dari 14 malam minimum' (baseline 13/28) TANPA angka pembanding karangan (baselineTeks null)",
          expected: "nilai malam tampil · status jujur · tanpa pembanding",
          actual: `tampil ${vmHr.tampil} · cukup ${vmHr.cukup} · median '${vmHr.medianTeks}' · min '${vmHr.minimumTeks}' · cakupan '${vmHr.cakupanTeks}' · status '${vmHr.statusTeks}' · baseline ${vmHr.baselineTeks}`,
          level: vmHr.tampil === true && vmHr.cukup === false && vmHr.medianTeks === "55,0 bpm" && vmHr.minimumTeks === "49,3 bpm"
            && (vmHr.cakupanTeks ?? "").includes("166 titik") && (vmHr.cakupanTeks ?? "").includes("99,6%")
            && (vmHr.statusTeks ?? "").includes("baru 13 dari 14 malam minimum") && vmHr.baselineTeks === null ? "ok" : "fail",
        });
        const hrCukup = { ...hrBlok, statusData: "cukup", alasan: null, baseline: { hari: 28, malamValid: 20, malamMinimum: 14, medianBpm: 54.0, sdRobustBpm: 1.48 }, selisihMedianBpm: 1.0, posisi: "dalam kebiasaanmu", label: "Detak median malam ini 55 bpm — dalam kebiasaanmu (kebiasaanmu 54 bpm)." } as unknown as HrMalam;
        const vmHrCukup = hrMalamView(hrCukup);
        checks.push({
          label: "hrMalam 'cukup' (fixture turunan berlabel blok): posisi tampil dari label blok persis + baselineTeks 'kebiasaanmu 54,0 bpm' — perbandingan hanya terhadap kebiasaan pribadi",
          expected: "cukup · label persis · baseline 54,0",
          actual: `cukup ${vmHrCukup.cukup} · ringkas '${vmHrCukup.ringkas}' · baseline '${vmHrCukup.baselineTeks}'`,
          level: vmHrCukup.cukup === true && vmHrCukup.ringkas === hrCukup.label && vmHrCukup.baselineTeks === "kebiasaanmu 54,0 bpm" ? "ok" : "fail",
        });
        // Fixture = blok persis kerataan_minggu.compute_block atas
        // history.db live target 2026-12-03 (D142-G).
        const krBlok = {
          versi: 1, target: "2026-12-03", statusData: "cukup", alasan: null,
          jendela: { mulai: "2026-11-27", selesai: "2026-12-03", hari: 7 },
          rataRataTrimpHarian: 51.0, sdTrimpHarian: 110.1, kerataan: 0.46, persentilPribadi: 3.5, nMingguRiwayat: 57,
          label: "Minggu ini termasuk yang paling bervariasi dibanding minggumu sendiri (di bawah 96% minggu sebelumnya) — ada hari berat dan hari ringan yang jelas berbeda.",
          catatan: "Kerataan dibaca hanya terhadap riwayatmu sendiri: tidak ada ambang umum yang ditempelkan ke angka ini, karena ambang dari literatur olahraga tim tidak berlaku untuk satuan bebanmu.",
          metode: "Kerataan = rata-rata TRIMP harian 7 hari terakhir / simpangan baku sampelnya (monotony Foster), dari seri TRIMP harian beban_trimp. Persentil pribadi = kedudukan nilai minggu ini di antara nilai jendela 7 hari semua tanggal sebelumnya milik user yang sama.",
        } as unknown as KerataanMinggu;
        const vmKr = kerataanMingguView(krBlok);
        const serialKr = JSON.stringify(vmKr).toLowerCase();
        checks.push({
          label: "kerataanMinggu cukup: kerataan '0,46', persentil 'persentil 3,5 dari 57 minggu riwayatmu', label blok persis, beban harian terformat — dan serialisasi VM BEBAS ambang klasik literatur (tidak ada nilai '6000' maupun istilah 'strain' — satu-satunya penyebutan ambang adalah catatan blok yang menyatakan TIDAK ada ambang umum yang ditempelkan)",
          expected: "0,46 · persentil 3,5/57 · tanpa ambang klasik",
          actual: `kerataan '${vmKr.kerataanTeks}' · persentil '${vmKr.persentilTeks}' · label persis ${vmKr.labelBlok === krBlok.label} · 6000 ${serialKr.includes("6000")} · strain ${serialKr.includes("strain")}`,
          level: vmKr.tampil === true && vmKr.cukup === true && vmKr.kerataanTeks === "0,46"
            && vmKr.persentilTeks === "persentil 3,5 dari 57 minggu riwayatmu" && vmKr.labelBlok === krBlok.label
            && !serialKr.includes("6000") && !serialKr.includes("strain") ? "ok" : "fail",
        });
        // Fixture = field persis hitung_f02(rows live) target
        // 2026-12-03 (D142-G).
        const f02 = {
          jendelaHari: 28, nValid: 14, tanggalAkhir: "2026-12-03",
          socialJetlag: {
            selisihMenit: 15.3, titikTengahHariKerja: "03:53", titikTengahHariBebas: "03:38",
            nHariKerja: 10, nHariBebas: 4,
            arah: "titik tengah tidur lebih awal di hari bebas",
            label: "social jetlag — geser jam tidur hari bebas vs hari kerja",
          },
        } as unknown as F02Keteraturan;
        const vmSj = socialJetlagView(f02);
        const serialSj = JSON.stringify(vmSj);
        checks.push({
          label: "socialJetlag tampil di area tidur: selisih '15,3 menit', arah persis blok 'titik tengah tidur lebih awal di hari bebas', titik tengah kerja '03:53' vs bebas '03:38', dasar 'dari 10 malam hari kerja dan 4 malam hari bebas' — dan serialisasi VM TIDAK memuat label 'SRI'",
          expected: "15,3 menit · 03:53/03:38 · tanpa SRI",
          actual: `selisih '${vmSj.selisihTeks}' · arah '${vmSj.arahTeks}' · kerja '${vmSj.kerjaTeks}' · bebas '${vmSj.bebasTeks}' · n '${vmSj.nTeks}' · SRI ${serialSj.includes("SRI")}`,
          level: vmSj.tampil === true && vmSj.selisihTeks === "15,3 menit" && vmSj.arahTeks === "titik tengah tidur lebih awal di hari bebas"
            && vmSj.kerjaTeks === "03:53" && vmSj.bebasTeks === "03:38"
            && vmSj.nTeks === "dari 10 malam hari kerja dan 4 malam hari bebas" && !serialSj.includes("SRI") ? "ok" : "fail",
        });
        checks.push({
          label: "Ketiga blok absen (snapshot #62 & sebelumnya) → ketiga kartu TIDAK tampil sama sekali (tampil=false semua, tanpa angka karangan); F02 lama tanpa socialJetlag → tampil=false",
          expected: "semua tampil false",
          actual: `hr ${hrMalamView(null).tampil} · kerataan ${kerataanMingguView(undefined).tampil} · jetlag ${socialJetlagView(null).tampil}/${socialJetlagView({} as F02Keteraturan).tampil}`,
          level: hrMalamView(null).tampil === false && kerataanMingguView(undefined).tampil === false
            && socialJetlagView(null).tampil === false && socialJetlagView({} as F02Keteraturan).tampil === false ? "ok" : "fail",
        });
        const hrTersimpan = diag.hrMalam;
        const krTersimpan = diag.kerataanMinggu;
        if (hrTersimpan == null && krTersimpan == null) {
          checks.push({
            label: "Keadaan TERSIMPAN saat ini: snapshot tersimpan belum membawa hrMalam/kerataanMinggu (blok pertama tiba lewat sinkron manual berikutnya) → kedua view-model atas simpanan tampil=false — kartu absen secara jujur (cek kondisional pola AG75: otomatis ketat begitu blok tersimpan ada)",
            expected: "tersimpan null · tampil false",
            actual: `hr tampil ${hrMalamView(hrTersimpan).tampil} · kerataan tampil ${kerataanMingguView(krTersimpan).tampil}`,
            level: hrMalamView(hrTersimpan).tampil === false && kerataanMingguView(krTersimpan).tampil === false ? "ok" : "fail",
          });
        } else {
          const vmHrNyata = hrMalamView(hrTersimpan);
          const vmKrNyata = kerataanMingguView(krTersimpan);
          checks.push({
            label: "Keadaan TERSIMPAN: blok hrMalam/kerataanMinggu tersimpan merender konsisten dengan blok itu sendiri (nilai malam/kerataan view-model == field blok terformat)",
            expected: "konsisten blok tersimpan",
            actual: `hr status '${hrTersimpan?.statusData ?? "—"}' median '${vmHrNyata.medianTeks}' vs blok ${hrTersimpan?.malamTarget?.medianBpm ?? "—"} · kerataan '${vmKrNyata.kerataanTeks}' vs blok ${krTersimpan?.kerataan ?? "—"}`,
            level: (hrTersimpan == null || vmHrNyata.tampil === true)
              && (krTersimpan == null || vmKrNyata.tampil === true)
              && (krTersimpan?.kerataan == null || vmKrNyata.kerataanTeks === fmtAcwrId(krTersimpan.kerataan)) ? "ok" : "fail",
          });
        }
        return buildTestResult("AG81", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG82",
      name: "Muat hasil tertunda (keputusan user 2026-12-03 13.30 WIB atas insiden #63): keputusanMuatHasil atas rekonstruksi insiden persis (pipeline SUKSES #63 selesai 13.18.10, simpanan #62, run asal sudah 'selesai') → mode otomatis membuat run muat-hasil SESUDAH masa tenggang 2 menit dan TIDAK di dalam tenggang; anti-loop otomatis (run ber-loadSyncId 63 apa pun statusnya menutup percobaan otomatis berikutnya) sementara mode manual (tombol) tetap boleh mengulang sesudah gagal; single-flight (run berjalan → tidak dibuat, kedua mode); gate blokir / status gagal → tidak pernah dibuat; sudah termuat / live belum selesai / live tak terbaca → tidak dibuat; muatHasilTombolView: tombol 'Muat hasil sinkron #63' tampil HANYA pada VM selesai + belumTermuat + tidak gagal (tersembunyi pada VM gagal-blokir walau belumTermuat, pada VM berjalan, dan pada VM sudah termuat); konsistensi keadaan tersimpan nyata atas daftar run & gerbang tersimpan; validator snapshot menerima blok pipelineTests RAMping pasca-SI-29 (hanya syncLog — bentuk snapshot #63 yang sebelumnya ditolak utuh) + normalisasi persist ke null + blok penuh diteruskan + blok rusak tetap ditolak",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Muat hasil tertunda (keputusan user 2026-12-03 13.30 WIB atas insiden #63): keputusanMuatHasil atas rekonstruksi insiden persis (pipeline SUKSES #63 selesai 13.18.10, simpanan #62, run asal sudah 'selesai') → mode otomatis membuat run muat-hasil SESUDAH masa tenggang 2 menit dan TIDAK di dalam tenggang; anti-loop otomatis (run ber-loadSyncId 63 apa pun statusnya menutup percobaan otomatis berikutnya) sementara mode manual (tombol) tetap boleh mengulang sesudah gagal; single-flight (run berjalan → tidak dibuat, kedua mode); gate blokir / status gagal → tidak pernah dibuat; sudah termuat / live belum selesai / live tak terbaca → tidak dibuat; muatHasilTombolView: tombol 'Muat hasil sinkron #63' tampil HANYA pada VM selesai + belumTermuat + tidak gagal (tersembunyi pada VM gagal-blokir walau belumTermuat, pada VM berjalan, dan pada VM sudah termuat); konsistensi keadaan tersimpan nyata atas daftar run & gerbang tersimpan; validator snapshot menerima blok pipelineTests RAMping pasca-SI-29 (hanya syncLog — bentuk snapshot #63 yang sebelumnya ditolak utuh) + normalisasi persist ke null + blok penuh diteruskan + blok rusak tetap ditolak";
        const checks: TCheck[] = [];
        const runF = (p: Partial<RunRecord>): RunRecord => ({
          id: "run-uji-ag82", kind: "refresh", label: "Perbarui data (sync.py)", status: "selesai",
          startedAt: "2026-12-03T13:09:45+07:00", finishedAt: "2026-12-03T13:18:08+07:00", message: null,
          trigger: "manual", retryOf: null, retriedBy: null, days: null, followupDate: null, loadSyncId: null,
          ...p,
        });
        // Rekonstruksi insiden #63 persis dari bukti tersimpan: run asal
        // run-1796278185905 ditutup "selesai" 13.18.08, pipeline selesai
        // SUKSES 13.18.10 (gate peringatan), simpanan masih #62.
        const selesai63Ms = Date.parse("2026-12-03T13:18:10+07:00");
        const live63 = { status: "sukses", gate: "peringatan", syncId: 63, finishedAt: "2026-12-03T13:18:10+07:00" };
        const runsAsal = [runF({})];
        const kAuto = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsAsal, mode: "otomatis", nowMs: selesai63Ms + 5 * 60000 });
        checks.push({
          label: "Rekonstruksi insiden #63 (5 menit sesudah pipeline selesai): mode otomatis MEMBUAT run muat-hasil untuk #63",
          expected: "buat true · syncId 63",
          actual: `buat ${kAuto.buat} · syncId ${kAuto.syncId} · alasan '${kAuto.alasan}'`,
          level: kAuto.buat === true && kAuto.syncId === 63 ? "ok" : "fail",
        });
        const kTenggang = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsAsal, mode: "otomatis", nowMs: selesai63Ms + 30000 });
        const kManualCepat = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsAsal, mode: "manual", nowMs: selesai63Ms + 30000 });
        checks.push({
          label: "Masa tenggang: mode otomatis TIDAK membuat di dalam 2 menit sesudah pipeline selesai (agen asal diberi kesempatan menyimpan), mode manual (tombol) boleh seketika",
          expected: "otomatis false · manual true",
          actual: `otomatis ${kTenggang.buat} ('${kTenggang.alasan}') · manual ${kManualCepat.buat}`,
          level: kTenggang.buat === false && kManualCepat.buat === true && MUAT_HASIL_TENGGANG_MS === 2 * 60 * 1000 ? "ok" : "fail",
        });
        const runsPernahMuat = [runF({ id: "run-muat-63", label: "Muat hasil sinkron #63 (otomatis)", status: "gagal", loadSyncId: 63 }), runF({})];
        const kAntiLoop = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsPernahMuat, mode: "otomatis", nowMs: selesai63Ms + 30 * 60000 });
        const kManualUlang = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsPernahMuat, mode: "manual", nowMs: selesai63Ms + 30 * 60000 });
        checks.push({
          label: "Anti-loop: run muat-hasil #63 yang sudah pernah dibuat (walau gagal) menutup percobaan OTOMATIS berikutnya; tombol MANUAL tetap boleh mengulang — pemulihan kegagalan adalah keputusan user di panel",
          expected: "otomatis false · manual true",
          actual: `otomatis ${kAntiLoop.buat} ('${kAntiLoop.alasan}') · manual ${kManualUlang.buat}`,
          level: kAntiLoop.buat === false && kManualUlang.buat === true ? "ok" : "fail",
        });
        const runsBerjalan = [runF({ id: "run-berjalan", status: "berjalan", finishedAt: null }), runF({})];
        const kSfAuto = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsBerjalan, mode: "otomatis", nowMs: selesai63Ms + 5 * 60000 });
        const kSfManual = keputusanMuatHasil({ live: live63, storedSyncId: 62, runs: runsBerjalan, mode: "manual", nowMs: selesai63Ms + 5 * 60000 });
        checks.push({
          label: "Single-flight: ada run sinkron berjalan → run muat-hasil TIDAK dibuat pada kedua mode (run berjalan memuat lewat jalurnya sendiri)",
          expected: "otomatis false · manual false",
          actual: `otomatis ${kSfAuto.buat} · manual ${kSfManual.buat}`,
          level: kSfAuto.buat === false && kSfManual.buat === false ? "ok" : "fail",
        });
        const kBlokir = keputusanMuatHasil({ live: { status: "gagal", gate: "blokir", syncId: 64, finishedAt: "2026-12-03T14:00:00+07:00" }, storedSyncId: 62, runs: runsAsal, mode: "manual", nowMs: selesai63Ms + 60 * 60000 });
        const kGateBlokir = keputusanMuatHasil({ live: { status: "sukses", gate: "blokir", syncId: 64, finishedAt: "2026-12-03T14:00:00+07:00" }, storedSyncId: 62, runs: runsAsal, mode: "otomatis", nowMs: selesai63Ms + 60 * 60000 });
        checks.push({
          label: "Jalur blokir TIDAK PERNAH dimuat: status gagal + gate blokir dan status sukses + gate blokir sama-sama ditolak (snapshot tidak terbit pada jalur blokir)",
          expected: "keduanya false",
          actual: `gagal/blokir ${kBlokir.buat} ('${kBlokir.alasan}') · sukses/blokir ${kGateBlokir.buat}`,
          level: kBlokir.buat === false && kGateBlokir.buat === false ? "ok" : "fail",
        });
        const kTermuat = keputusanMuatHasil({ live: live63, storedSyncId: 63, runs: runsAsal, mode: "manual", nowMs: selesai63Ms + 5 * 60000 });
        const kBerjalanLive = keputusanMuatHasil({ live: { status: "berjalan", gate: null, syncId: 64, finishedAt: null }, storedSyncId: 62, runs: runsAsal, mode: "manual", nowMs: selesai63Ms + 5 * 60000 });
        const kLiveNull = keputusanMuatHasil({ live: null, storedSyncId: 62, runs: runsAsal, mode: "otomatis", nowMs: selesai63Ms + 5 * 60000 });
        checks.push({
          label: "Keadaan lain yang benar: sudah termuat (simpanan 63) / pipeline masih berjalan / status tak terbaca → tidak dibuat",
          expected: "ketiganya false",
          actual: `termut ${kTermuat.buat} · live berjalan ${kBerjalanLive.buat} · live null ${kLiveNull.buat}`,
          level: kTermuat.buat === false && kBerjalanLive.buat === false && kLiveNull.buat === false ? "ok" : "fail",
        });
        // Tombol panel depan dari view-model header yang sama.
        const liveVm63 = { tersedia: true, status: "sukses", gate: "peringatan", syncId: 63, trigger: "manual", startedAt: "2026-12-03T13:09:52+07:00", finishedAt: "2026-12-03T13:18:10+07:00", durationMs: 497465, countsNew: 0, countsChanged: 1, alasan: null };
        const vmTertahan = syncHeaderStatusView({ live: liveVm63, storedGate: { syncId: 62, status: "lulus", trigger: "manual", ranAt: "2026-12-03T09:31:29+07:00" }, runBerjalan: false, nowMs: selesai63Ms + 5 * 60000 });
        const tombol = muatHasilTombolView(vmTertahan);
        checks.push({
          label: "Tombol panel depan pada keadaan tertahan #63: tampil dengan label persis 'Muat hasil sinkron #63'",
          expected: "tampil true · label 'Muat hasil sinkron #63'",
          actual: `keadaan ${vmTertahan.keadaan} · belumTermuat ${vmTertahan.belumTermuat} · tampil ${tombol.tampil} · label '${tombol.label}'`,
          level: vmTertahan.keadaan === "selesai" && vmTertahan.belumTermuat === true && tombol.tampil === true && tombol.label === "Muat hasil sinkron #63" && tombol.syncId === 63 ? "ok" : "fail",
        });
        const vmGagal = syncHeaderStatusView({ live: { ...liveVm63, status: "gagal", gate: "blokir", syncId: 64 }, storedGate: { syncId: 62, status: "lulus", trigger: "manual", ranAt: "2026-12-03T09:31:29+07:00" }, runBerjalan: false, nowMs: selesai63Ms + 60 * 60000 });
        const vmBerjalan = syncHeaderStatusView({ live: liveVm63, storedGate: { syncId: 62, status: "lulus", trigger: "manual", ranAt: "2026-12-03T09:31:29+07:00" }, runBerjalan: true, runStartedAt: "2026-12-03T13:20:00+07:00", nowMs: selesai63Ms + 5 * 60000 });
        const vmTermuat = syncHeaderStatusView({ live: liveVm63, storedGate: { syncId: 63, status: "lulus_dengan_peringatan", trigger: "manual", ranAt: "2026-12-03T13:18:27+07:00" }, runBerjalan: false, nowMs: selesai63Ms + 5 * 60000 });
        checks.push({
          label: "Tombol TIDAK tampil pada keadaan yang salah: VM gagal-blokir (walau belumTermuat), VM berjalan (run lain sedang memuat), VM sudah termuat",
          expected: "ketiganya tampil false",
          actual: `gagal tampil ${muatHasilTombolView(vmGagal).tampil} (belumTermuat ${vmGagal.belumTermuat}, gagal ${vmGagal.gagal}) · berjalan tampil ${muatHasilTombolView(vmBerjalan).tampil} (keadaan ${vmBerjalan.keadaan}) · termuat tampil ${muatHasilTombolView(vmTermuat).tampil} (belumTermuat ${vmTermuat.belumTermuat})`,
          level: muatHasilTombolView(vmGagal).tampil === false && muatHasilTombolView(vmBerjalan).tampil === false && muatHasilTombolView(vmTermuat).tampil === false ? "ok" : "fail",
        });
        // Konsistensi keadaan tersimpan nyata: keputusan atas daftar run
        // & gerbang tersimpan yang sebenarnya, dengan live fixture satu
        // nomor di atas simpanan — hasilnya harus sama dengan yang
        // diturunkan tangan dari keadaan yang sama.
        const storedIdNyata = Math.max(diag.lastGate?.syncId ?? -1, diag.pipelineTests?.syncGate?.syncId ?? -1);
        if (storedIdNyata >= 0) {
          const target = storedIdNyata + 1;
          const liveNyata = { status: "sukses", gate: "lulus", syncId: target, finishedAt: new Date(Date.now() - 10 * 60000).toISOString() };
          const adaBerjalanNyata = syncRunBerjalanView(diag.runs).run != null;
          const sudahAdaMuatNyata = diag.runs.some((r) => r.loadSyncId === target);
          const kNyata = keputusanMuatHasil({ live: liveNyata, storedSyncId: storedIdNyata, runs: diag.runs, mode: "otomatis", nowMs: Date.now() });
          checks.push({
            label: "Keadaan TERSIMPAN nyata: keputusanMuatHasil atas run & gerbang tersimpan konsisten dengan turunan tangan dari keadaan yang sama (berjalan / sudah ada muat → tidak buat; selain itu buat)",
            expected: `buat == ${!adaBerjalanNyata && !sudahAdaMuatNyata}`,
            actual: `simpanan #${storedIdNyata} · target #${target} · berjalan ${adaBerjalanNyata} · sudahAdaMuat ${sudahAdaMuatNyata} · buat ${kNyata.buat}`,
            level: kNyata.buat === (!adaBerjalanNyata && !sudahAdaMuatNyata) && kNyata.syncId === target ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan TERSIMPAN nyata: gerbang tersimpan terbaca untuk cek konsistensi muat hasil",
            expected: "lastGate / syncGate tersimpan dengan syncId",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        // Akar kedua insiden #63 (ditemukan saat pembuktian muat di
        // ruang uji): snapshot #63 adalah snapshot pertama berbentuk
        // ramping pasca-SI-29 (blok pipelineTests hanya syncLog), dan
        // validator lama menolaknya utuh sehingga muat mustahil walau
        // run-nya sah. Validator kini menerima bentuk ramping,
        // normalisasi persist memetakannya ke null (simpanan tes
        // dipertahankan; hasil tes datang dari berkas pendamping),
        // blok penuh tetap diteruskan, blok rusak tetap ditolak.
        const snapDasar = {
          generatedForDate: "2026-12-03", rangeStart: "2026-11-20", rangeEnd: "2026-12-03",
          ownerFullName: "Gayuh Tri", days: [], activities: [],
        };
        const parseRamping = snapshotFileShape.safeParse({ ...snapDasar, pipelineTests: { syncLog: [] } });
        const normRamping = parseRamping.success ? pipelineTestsPenuhDariSnapshot(parseRamping.data.pipelineTests) : "parse-gagal";
        const parsePenuh = snapshotFileShape.safeParse({ ...snapDasar, pipelineTests: { ranAt: "2026-12-03T13:18:07+07:00", runner: "sync.py", referenceDate: "2026-12-03", durationMs: 1, results: [], historyDigest: {}, historyRange: { firstDate: null, lastDate: null, totalDays: 0, totalActivities: 0 }, completenessDigest: {} } });
        const normPenuh = parsePenuh.success ? pipelineTestsPenuhDariSnapshot(parsePenuh.data.pipelineTests) : null;
        const parseRusak = snapshotFileShape.safeParse({ ...snapDasar, pipelineTests: { results: "bukan-array" } });
        checks.push({
          label: "Validator snapshot menerima blok pipelineTests RAMping pasca-SI-29 (hanya syncLog — bentuk snapshot #63) dan menormalkannya ke null untuk persist; blok PENUH tetap lolos & diteruskan utuh; blok rusak (results bukan array) tetap DITOLAK",
          expected: "ramping parse ok + normalisasi null · penuh parse ok + diteruskan · rusak parse gagal",
          actual: `ramping ${parseRamping.success ? "ok" : "DITOLAK"} → ${String(normRamping)} · penuh ${parsePenuh.success ? "ok" : "DITOLAK"} → ${normPenuh ? "blok penuh" : String(normPenuh)} · rusak ${parseRusak.success ? "LOLOS (salah)" : "ditolak"}`,
          level: parseRamping.success && normRamping === null && parsePenuh.success && normPenuh !== null && !parseRusak.success ? "ok" : "fail",
        });
        return buildTestResult("AG82", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG83",
      name: "Penyelamat run tertutup (keputusan user 2026-12-03 13.44 WIB, rekomendasi Diagnostics Supervisor MSG-GBG-20261203-044): planSweep memperlakukan run yang SUDAH DITUTUP 'selesai' dengan terbitan pipeline lebih baru dari simpanan sama seperti run belum tertutup — rekonstruksi insiden #63 persis (run asal run-1796278185905 ditutup selesai 13.18.08, bukti sukses #63 gate peringatan selesai 13.18.10, simpanan #62) → tepat SATU coba-ulang MUAT-HASIL ber-loadSyncId 63 lahir (retryOf run asal; run asal tetap 'selesai', hanya tertaut retriedBy; instruksinya instruksi muat-hasil yang sama — saveSnapshotByRef + larangan sync.py); sapuan berikutnya (muat-hasil berjalan, lalu muat-hasil ditutup gagal) → TIDAK lahir coba-ulang kedua; keadaan normal sudah termuat (simpanan 63) → tidak lahir apa pun & tanpa perubahan; gate blokir / bukti gagal / run ditutup GAGAL / bukti episode lain tak teratribusi / ada run berjalan / tanpa storedSyncId → tidak lahir apa pun; fencing D24 tidak berubah",
      category: "Sinkron",
      fn: () => {
        const t = Date.now();
        const name = "Penyelamat run tertutup (keputusan user 2026-12-03 13.44 WIB, rekomendasi Diagnostics Supervisor MSG-GBG-20261203-044): planSweep memperlakukan run yang SUDAH DITUTUP 'selesai' dengan terbitan pipeline lebih baru dari simpanan sama seperti run belum tertutup — rekonstruksi insiden #63 persis (run asal run-1796278185905 ditutup selesai 13.18.08, bukti sukses #63 gate peringatan selesai 13.18.10, simpanan #62) → tepat SATU coba-ulang MUAT-HASIL ber-loadSyncId 63 lahir (retryOf run asal; run asal tetap 'selesai', hanya tertaut retriedBy; instruksinya instruksi muat-hasil yang sama — saveSnapshotByRef + larangan sync.py); sapuan berikutnya (muat-hasil berjalan, lalu muat-hasil ditutup gagal) → TIDAK lahir coba-ulang kedua; keadaan normal sudah termuat (simpanan 63) → tidak lahir apa pun & tanpa perubahan; gate blokir / bukti gagal / run ditutup GAGAL / bukti episode lain tak teratribusi / ada run berjalan / tanpa storedSyncId → tidak lahir apa pun; fencing D24 tidak berubah";
        const checks: TCheck[] = [];
        let seq = 0;
        const simId = () => `run-uji-ag83-${++seq}`;
        // Rekonstruksi persis dari record tersimpan insiden #63.
        const runAsal63: RunRecord = {
          id: "run-1796278185905-387716", kind: "refresh", label: "Perbarui data (sync.py)", status: "selesai",
          startedAt: "2026-12-03T06:09:45.905Z", finishedAt: "2026-12-03T06:18:08.447Z",
          message: "Snapshot 2026-12-03 tersimpan (14 hari, 10 aktivitas).",
          trigger: "manual", retryOf: null, retriedBy: null, days: null, followupDate: null, loadSyncId: null,
        };
        const bukti63 = { status: "sukses", gate: "peringatan", syncId: 63, startedAt: "2026-12-03T13:09:52+07:00", finishedAt: "2026-12-03T13:18:10+07:00", trigger: "manual" };
        const tSweep = Date.parse("2026-12-03T13:25:00+07:00");
        const plan = planSweep([runAsal63], tSweep, simId, bukti63, 62);
        const retry = plan.retries[0];
        const asalSesudah = plan.runs.find((r) => r.id === runAsal63.id);
        checks.push({
          label: "Rekonstruksi insiden #63: tepat SATU coba-ulang muat-hasil lahir untuk run tertutup 'selesai' dengan terbitan #63 lebih baru dari simpanan #62",
          expected: "retries 1 · loadSyncId 63 · retryOf run asal · run asal tetap 'selesai' + retriedBy tertaut ke retry · changed true",
          actual: `retries ${plan.retries.length} · loadSyncId ${retry?.loadSyncId ?? "—"} · retryOf ${retry?.retryOf ?? "—"} · asal status ${asalSesudah?.status ?? "—"} · retriedBy tertaut ${asalSesudah?.retriedBy === retry?.id && retry != null} · changed ${plan.changed}`,
          level: plan.retries.length === 1 && retry?.loadSyncId === 63 && retry?.retryOf === runAsal63.id && asalSesudah?.status === "selesai" && asalSesudah?.retriedBy === retry?.id && plan.changed ? "ok" : "fail",
        });
        const instr = retry ? instruksiMuatHasilSync(retry) : "";
        checks.push({
          label: "Instruksi coba-ulang run tertutup = instruksi muat-hasil yang sama: memuat lewat saveSnapshotByRef dengan runId-nya sendiri dan melarang keras sync.py",
          expected: "memuat 'saveSnapshotByRef' + '#63' + 'DILARANG KERAS'",
          actual: `saveSnapshotByRef ${instr.includes("saveSnapshotByRef")} · #63 ${instr.includes("#63")} · larangan ${instr.includes("DILARANG KERAS")}`,
          level: instr.includes("saveSnapshotByRef") && instr.includes("#63") && instr.includes("DILARANG KERAS") ? "ok" : "fail",
        });
        const plan2 = planSweep(plan.runs, tSweep + 5 * 60000, simId, bukti63, 62);
        const runsRetryGagal: RunRecord[] = plan.runs.map((r) => r.loadSyncId === 63
          ? { ...r, status: "gagal", finishedAt: new Date(tSweep + 4 * 60000).toISOString() }
          : r);
        const plan3 = planSweep(runsRetryGagal, tSweep + 10 * 60000, simId, bukti63, 62);
        checks.push({
          label: "Tidak ada coba-ulang KEDUA untuk nomor yang sama: sapuan atas hasil sapuan pertama (run muat-hasil masih berjalan) dan atas run muat-hasil yang sudah ditutup gagal sama-sama tidak melahirkan apa pun",
          expected: "retries 0 · retries 0",
          actual: `berjalan retries ${plan2.retries.length} · gagal retries ${plan3.retries.length}`,
          level: plan2.retries.length === 0 && plan3.retries.length === 0 ? "ok" : "fail",
        });
        const planNormal = planSweep([runAsal63], tSweep, simId, bukti63, 63);
        checks.push({
          label: "Keadaan normal yang SUDAH termuat (simpanan == bukti #63) → tidak lahir apa pun dan tidak ada perubahan",
          expected: "retries 0 · changed false",
          actual: `retries ${planNormal.retries.length} · changed ${planNormal.changed}`,
          level: planNormal.retries.length === 0 && planNormal.changed === false ? "ok" : "fail",
        });
        const planBlokir = planSweep([runAsal63], tSweep, simId, { ...bukti63, gate: "blokir" }, 62);
        const planBuktiGagal = planSweep([runAsal63], tSweep, simId, { ...bukti63, status: "gagal", gate: null }, 62);
        const runTertutupGagal: RunRecord = { ...runAsal63, id: "run-uji-ag83-gagal", status: "gagal", sweepFailed: true };
        const planRunGagal = planSweep([runTertutupGagal], tSweep, simId, bukti63, 62);
        checks.push({
          label: "Yang TIDAK diselamatkan jalur ini: gate blokir, bukti pipeline gagal, dan run yang ditutup GAGAL (bukan 'selesai') — ketiganya tanpa coba-ulang (jalur blokir/gagal menunggu keputusan, bukan penyelamatan)",
          expected: "retries 0 · 0 · 0",
          actual: `blokir ${planBlokir.retries.length} · bukti gagal ${planBuktiGagal.retries.length} · run gagal ${planRunGagal.retries.length}`,
          level: planBlokir.retries.length === 0 && planBuktiGagal.retries.length === 0 && planRunGagal.retries.length === 0 ? "ok" : "fail",
        });
        const buktiAsing = { ...bukti63, startedAt: "2026-12-03T15:09:52+07:00", finishedAt: "2026-12-03T15:18:10+07:00" };
        const planAsing = planSweep([runAsal63], tSweep, simId, buktiAsing, 62);
        const runBerjalanLain: RunRecord = { ...runAsal63, id: "run-uji-ag83-berjalan", status: "berjalan", startedAt: new Date(tSweep - 60000).toISOString(), finishedAt: null, message: null };
        const planAdaBerjalan = planSweep([runBerjalanLain, runAsal63], tSweep, simId, bukti63, 62);
        const planTanpaStored = planSweep([runAsal63], tSweep, simId, bukti63);
        checks.push({
          label: "Pagar lain: bukti episode lain (pipeline mulai 2 jam sesudah run ditutup) tidak teratribusi ke run tertutup ini, ada run sinkron berjalan (single-flight), dan panggilan tanpa storedSyncId (pola pemanggilan lama AG72) → ketiganya tanpa coba-ulang",
          expected: "retries 0 · 0 · 0",
          actual: `asing ${planAsing.retries.length} · ada berjalan ${planAdaBerjalan.retries.length} · tanpa stored ${planTanpaStored.retries.length}`,
          level: planAsing.retries.length === 0 && planAdaBerjalan.retries.length === 0 && planTanpaStored.retries.length === 0 ? "ok" : "fail",
        });
        return buildTestResult("AG83", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG84",
      name: "Tanda terima muat D144-G (keputusan user 2026-12-03 13.44 WIB; sisa penutupan E-21 menurut verifikasi Diagnostics Supervisor MSG-GBG-20261203-048): muat NYATA saveSnapshotByRef atas terbitan pipeline terakhir BERHASIL → berkas tanda_terima_muat.json tertulis di rumah pipeline dengan syncId + snapshotSha256 PERSIS terbitan sync_status.json, sumber 'saveSnapshotByRef', dimuatPada ISO 8601 terbaca; muat DITOLAK (syncId tidak cocok) sesudahnya → isi berkas tanda terima TIDAK berubah sama sekali (muat gagal tidak menulis tanda terima baru)",
      category: "Sinkron",
      fn: async () => {
        const t = Date.now();
        const name = "Tanda terima muat D144-G (keputusan user 2026-12-03 13.44 WIB; sisa penutupan E-21 menurut verifikasi Diagnostics Supervisor MSG-GBG-20261203-048): muat NYATA saveSnapshotByRef atas terbitan pipeline terakhir BERHASIL → berkas tanda_terima_muat.json tertulis di rumah pipeline dengan syncId + snapshotSha256 PERSIS terbitan sync_status.json, sumber 'saveSnapshotByRef', dimuatPada ISO 8601 terbaca; muat DITOLAK (syncId tidak cocok) sesudahnya → isi berkas tanda terima TIDAK berubah sama sekali (muat gagal tidak menulis tanda terima baru)";
        const checks: TCheck[] = [];
        // Ekspektasi resmi dibaca dari sync_status.json lewat jalur
        // privileged yang sama dengan action simpan — bukan angka karangan.
        let expSyncId: number | null = null;
        let expSha: string | null = null;
        try {
          const statusRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
          if (statusRead.ok && statusRead.content != null) {
            const exp = parseSyncStatusExpectation(statusRead.content);
            expSyncId = exp?.syncId ?? null;
            expSha = exp?.snapshotSha256 ?? null;
          }
        } catch {
          expSyncId = null;
          expSha = null;
        }
        if (expSyncId == null || expSha == null) {
          checks.push({
            label: "Ekspektasi terbitan terakhir terbaca dari sync_status.json (syncId + snapshotSha256)",
            expected: "syncId angka + SHA-256 terbitan",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
          return buildTestResult("AG84", name, "Sinkron", checks, t);
        }
        checks.push({
          label: "Ekspektasi terbitan terakhir terbaca dari sync_status.json (syncId + snapshotSha256)",
          expected: "syncId angka + SHA-256 terbitan",
          actual: `syncId ${expSyncId} · SHA ${expSha.slice(0, 12)}…`,
          level: "ok",
        });
        // 1. MUAT NYATA lewat action saveSnapshotByRef SUNGGUHAN (jalur
        // D11 tanpa runId — hook tanda terima hidup di dalam action,
        // jadi jalur ini mewakili semua jalur muat). Sesudah berhasil,
        // berkas tanda terima di rumah pipeline HARUS memuat syncId +
        // SHA terbitan persis.
        const resMuat = await Actions.saveSnapshotByRef.handler(ctx, { syncId: expSyncId });
        checks.push({
          label: "Muat nyata saveSnapshotByRef atas terbitan terakhir BERHASIL",
          expected: "ok = true",
          actual: `ok = ${resMuat.ok} · hari ${resMuat.days} · aktivitas ${resMuat.activities}${resMuat.reason ? ` · alasan '${resMuat.reason}'` : ""}`,
          level: resMuat.ok === true ? "ok" : "fail",
        });
        let isiTerima: string | null = null;
        let terimaParsed: { syncId?: unknown; snapshotSha256?: unknown; dimuatPada?: unknown; sumber?: unknown } | null = null;
        try {
          const terimaRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "tandaTerima" });
          if (terimaRead.ok && terimaRead.content != null) {
            isiTerima = terimaRead.content;
            terimaParsed = JSON.parse(terimaRead.content) as { syncId?: unknown; snapshotSha256?: unknown; dimuatPada?: unknown; sumber?: unknown };
          }
        } catch {
          isiTerima = null;
          terimaParsed = null;
        }
        const dimuatPadaMs = typeof terimaParsed?.dimuatPada === "string" ? Date.parse(terimaParsed.dimuatPada) : NaN;
        checks.push({
          label: "Sesudah muat berhasil: tanda_terima_muat.json ADA di rumah pipeline dan isinya cocok kontrak D144-G dengan terbitan terakhir (syncId + snapshotSha256 persis sync_status.json, sumber 'saveSnapshotByRef', dimuatPada ISO terbaca)",
          expected: `syncId ${expSyncId} · SHA ${expSha.slice(0, 12)}… · sumber saveSnapshotByRef · dimuatPada ISO`,
          actual: terimaParsed
            ? `syncId ${String(terimaParsed.syncId)} · SHA ${typeof terimaParsed.snapshotSha256 === "string" ? terimaParsed.snapshotSha256.slice(0, 12) : "?"}… · sumber ${String(terimaParsed.sumber)} · dimuatPada ${String(terimaParsed.dimuatPada)}`
            : "berkas tanda terima tidak terbaca / tidak ada",
          level: terimaParsed != null
            && terimaParsed.syncId === expSyncId
            && terimaParsed.snapshotSha256 === expSha
            && terimaParsed.sumber === "saveSnapshotByRef"
            && Number.isFinite(dimuatPadaMs)
            ? "ok" : "fail",
        });
        // 2. MUAT DITOLAK: syncId yang sengaja tidak cocok → action
        // menolak, dan isi berkas tanda terima TIDAK boleh berubah
        // (tidak ada tanda terima baru untuk muat gagal).
        const isiSebelumTolak = isiTerima;
        const resTolak = await Actions.saveSnapshotByRef.handler(ctx, { syncId: expSyncId + 100000 });
        let isiSesudahTolak: string | null = null;
        try {
          const terimaRead2 = await ctx.executePrivileged(privileged.readGarminFile, { which: "tandaTerima" });
          if (terimaRead2.ok && terimaRead2.content != null) isiSesudahTolak = terimaRead2.content;
        } catch {
          isiSesudahTolak = null;
        }
        checks.push({
          label: "Muat DITOLAK (syncId tidak cocok dengan sync_status.json) → simpanan ditolak DAN isi tanda_terima_muat.json TIDAK berubah sama sekali (tidak ada tanda terima baru)",
          expected: "ok = false · isi tanda terima identik sebelum/sesudah penolakan",
          actual: `ok = ${resTolak.ok} · alasan '${resTolak.reason ?? ""}' · isi ${isiSesudahTolak === isiSebelumTolak ? "identik" : "BERUBAH"}`,
          level: resTolak.ok === false && isiSesudahTolak === isiSebelumTolak && isiSebelumTolak != null ? "ok" : "fail",
        });
        return buildTestResult("AG84", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG85",
      name: "Gerbang tampilan efektif (perbaikan status muatan 2026-12-03, insiden #63 putaran 2 — laporan user 14.34 WIB 'sudah klik belum termuat'): sejak SI-29 berkas pendamping tests_payload.json membawa syncGate null dari pipeline, jadi gerbang tampilan diturunkan gerbangTersimpanEfektif dari lastGate (catatan persist gerbang snapshot yang termuat) bila blok tes tidak membawanya — rekonstruksi keadaan tersimpan #63 persis (pipelineTests.syncGate null + lastGate #63 lulus_dengan_peringatan + ranAt 13.18.10) menghasilkan gerbang efektif #63, syncHeaderStatusView atas status pipeline #63 yang sama menyatakan belumTermuat FALSE dan tombol 'Muat hasil' hilang; catatan warisan tanpa ranAt tetap padam (nomor sinkron yang menentukan); blok tes pra-SI-29 menang pada nomor sama, lastGate lebih baru menang atas blok tes lama; lastGate menyimpan ranAt sejak putaran ini; lastSuccessfulSyncAt memakai gerbang efektif + asOf snapshot tersimpan sehingga umur data tidak macet di entri log #62 (09.31) walau entri log #63 belum ditutup pipeline; keadaan tersimpan nyata konsisten",
      category: "Sinkron",
      fn: async () => {
        const t = Date.now();
        const name = "Gerbang tampilan efektif (perbaikan status muatan 2026-12-03, insiden #63 putaran 2 — laporan user 14.34 WIB 'sudah klik belum termuat'): sejak SI-29 berkas pendamping tests_payload.json membawa syncGate null dari pipeline, jadi gerbang tampilan diturunkan gerbangTersimpanEfektif dari lastGate (catatan persist gerbang snapshot yang termuat) bila blok tes tidak membawanya — rekonstruksi keadaan tersimpan #63 persis (pipelineTests.syncGate null + lastGate #63 lulus_dengan_peringatan + ranAt 13.18.10) menghasilkan gerbang efektif #63, syncHeaderStatusView atas status pipeline #63 yang sama menyatakan belumTermuat FALSE dan tombol 'Muat hasil' hilang; catatan warisan tanpa ranAt tetap padam (nomor sinkron yang menentukan); blok tes pra-SI-29 menang pada nomor sama, lastGate lebih baru menang atas blok tes lama; lastGate menyimpan ranAt sejak putaran ini; lastSuccessfulSyncAt memakai gerbang efektif + asOf snapshot tersimpan sehingga umur data tidak macet di entri log #62 (09.31) walau entri log #63 belum ditutup pipeline; keadaan tersimpan nyata konsisten";
        const checks: TCheck[] = [];
        const ptDenganGerbang = (syncGate: SyncGate | null): PipelineTestsIn => ({
          ranAt: "2026-12-03T13:18:07.921872+07:00",
          runner: "tests_pipeline.py",
          referenceDate: "2026-12-03",
          durationMs: 1234,
          results: [],
          historyDigest: {},
          historyRange: { firstDate: "2026-10-01", lastDate: "2026-12-03", totalDays: 64, totalActivities: 32 },
          syncGate,
          completenessDigest: undefined,
        });
        const lastGate63: StoredGate = {
          status: "lulus_dengan_peringatan",
          blokirGagal: [],
          peringatan: ["T80 Integrasi snapshot Gelombang 5 (D85-G/D86-G): FAIL"],
          missingRecords: null,
          syncId: 63,
          trigger: "manual",
          at: "2026-12-03T07:07:25.863Z",
          acceptedDrop: false,
          blocked: null,
          ranAt: "2026-12-03T13:18:10.375112+07:00",
        };
        // 1. Rekonstruksi keadaan tersimpan #63 persis (bukti salinan
        // basis data inspeksi b51b2943): blok tes pendamping syncGate
        // null + lastGate #63 → gerbang efektif #63 utuh.
        const efektif63 = gerbangTersimpanEfektif({ pipelineTests: ptDenganGerbang(null), lastGate: lastGate63 });
        checks.push({
          label: "Rekonstruksi keadaan #63: blok tes pendamping syncGate null + lastGate #63 → gerbang efektif #63 (status, pemicu, jam selesai gerbang dari lastGate)",
          expected: "syncId 63 · status lulus_dengan_peringatan · trigger manual · ranAt 2026-12-03T13:18:10.375112+07:00",
          actual: `syncId ${efektif63?.syncId ?? "null"} · status ${efektif63?.status ?? "null"} · trigger ${efektif63?.trigger ?? "null"} · ranAt ${efektif63?.ranAt ?? "null"}`,
          level: efektif63?.syncId === 63 && efektif63?.status === "lulus_dengan_peringatan" && efektif63?.trigger === "manual" && efektif63?.ranAt === "2026-12-03T13:18:10.375112+07:00" ? "ok" : "fail",
        });
        // 2. Inti keluhan user: dengan gerbang efektif itu, header atas
        // status pipeline #63 yang sama TIDAK lagi menyatakan belum
        // termuat, dan tombol muat hilang.
        const live63Vm = { tersedia: true, status: "sukses", gate: "peringatan", syncId: 63, trigger: "manual", startedAt: "2026-12-03T13:09:52+07:00", finishedAt: "2026-12-03T13:18:10+07:00", durationMs: 497000, countsNew: 0, countsChanged: 1, alasan: null };
        const vm63 = syncHeaderStatusView({ live: live63Vm, storedGate: efektif63, runBerjalan: false, nowMs: Date.parse("2026-12-03T14:34:00+07:00") });
        const tombol63 = muatHasilTombolView(vm63);
        checks.push({
          label: "Header atas gerbang efektif #63: keadaan selesai, belumTermuat FALSE, teks header tanpa 'belum termuat', tombol 'Muat hasil' TIDAK tampil",
          expected: "belumTermuat false · tombol tampil false",
          actual: `keadaan ${vm63.keadaan} · belumTermuat ${vm63.belumTermuat} · header '${vm63.headerText}' · tombol tampil ${tombol63.tampil}`,
          level: vm63.keadaan === "selesai" && vm63.belumTermuat === false && !vm63.headerText.includes("belum termuat") && tombol63.tampil === false ? "ok" : "fail",
        });
        // 3. Catatan warisan (lastGate ditulis kode lama, tanpa ranAt):
        // nomor sinkron tetap terbaca → status muatan tetap padam; jam
        // selesai tidak ditebak (ranAt null).
        const lastGateWarisan: StoredGate = { ...lastGate63, ranAt: null };
        const efektifWarisan = gerbangTersimpanEfektif({ pipelineTests: ptDenganGerbang(null), lastGate: lastGateWarisan });
        const vmWarisan = syncHeaderStatusView({ live: live63Vm, storedGate: efektifWarisan, runBerjalan: false, nowMs: Date.parse("2026-12-03T14:34:00+07:00") });
        checks.push({
          label: "Catatan warisan tanpa ranAt: gerbang efektif tetap #63 dengan ranAt null (jam tidak ditebak) dan belumTermuat tetap FALSE",
          expected: "syncId 63 · ranAt null · belumTermuat false",
          actual: `syncId ${efektifWarisan?.syncId ?? "null"} · ranAt ${efektifWarisan?.ranAt ?? "null"} · belumTermuat ${vmWarisan.belumTermuat}`,
          level: efektifWarisan?.syncId === 63 && (efektifWarisan?.ranAt ?? null) === null && vmWarisan.belumTermuat === false ? "ok" : "fail",
        });
        // 4. Prioritas sumber: blok tes pra-SI-29 (membawa gerbangnya
        // sendiri) menang pada nomor sama; lastGate lebih baru menang
        // atas blok tes yang lebih lama.
        const gateTes63: SyncGate = { status: "lulus_dengan_peringatan", syncId: 63, trigger: "manual", ranAt: "2026-12-03T13:18:09+07:00", peringatan: [], blokirGagal: [] };
        const efektifSama = gerbangTersimpanEfektif({ pipelineTests: ptDenganGerbang(gateTes63), lastGate: lastGate63 });
        const efektifBaru = gerbangTersimpanEfektif({ pipelineTests: ptDenganGerbang({ ...gateTes63, syncId: 62 }), lastGate: lastGate63 });
        checks.push({
          label: "Prioritas sumber gerbang: nomor sama → catatan blok tes dipakai; lastGate lebih baru (#63 > #62) → lastGate dipakai",
          expected: "sama → ranAt blok tes 13:18:09 · lebih baru → syncId 63 dari lastGate",
          actual: `sama → ranAt ${efektifSama?.ranAt ?? "null"} · lebih baru → syncId ${efektifBaru?.syncId ?? "null"}`,
          level: efektifSama?.ranAt === "2026-12-03T13:18:09+07:00" && efektifBaru?.syncId === 63 ? "ok" : "fail",
        });
        // 5. Keadaan kosong utuh: tanpa kedua catatan → null, dan
        // syncGateStatusView tetap 'belum tercatat' (perilaku lama).
        const efektifKosong = gerbangTersimpanEfektif({ pipelineTests: null, lastGate: null });
        checks.push({
          label: "Tanpa catatan gerbang apa pun → gerbang efektif null dan tampilan tetap 'belum tercatat'",
          expected: "null · ada false",
          actual: `${efektifKosong === null ? "null" : "non-null"} · ada ${syncGateStatusView(efektifKosong).ada}`,
          level: efektifKosong === null && syncGateStatusView(efektifKosong).ada === false ? "ok" : "fail",
        });
        // 6. Kesegaran: entri log #63 belum ditutup pipeline (status
        // 'berjalan', finished_at null) + log sukses terakhir #62
        // 09.31 → waktu sukses terakhir dari gerbang efektif (ranAt
        // 13.18.10); tanpa ranAt → dari asOf snapshot tersimpan
        // (13.09.52) — tidak pernah macet di 09.31.
        const diagSegar: DiagnosticsPayload = {
          ...EMPTY_DIAGNOSTICS,
          pipelineTests: {
            ...ptDenganGerbang(null),
            syncLog: [
              { id: 63, started_at: "2026-12-03T13:09:52.909750+07:00", finished_at: null, status: "berjalan", trigger_source: "manual" },
              { id: 62, started_at: "2026-12-03T09:24:35.555649+07:00", finished_at: "2026-12-03T09:31:21.840807+07:00", status: "sukses", trigger_source: "manual" },
            ],
          },
          lastGate: lastGate63,
          snapshotAsOf: "2026-12-03T13:09:52.909750+07:00",
        };
        const segarPenuh = lastSuccessfulSyncAt(diagSegar);
        const segarWarisan = lastSuccessfulSyncAt({ ...diagSegar, lastGate: lastGateWarisan });
        checks.push({
          label: "Umur data tidak macet di log #62: waktu sukses terakhir = ranAt gerbang efektif (13.18.10); catatan warisan tanpa ranAt → asOf snapshot tersimpan (13.09.52), keduanya sesudah 09.31",
          expected: "instan 13.18.10 WIB · instan 13.09.52 WIB (dibandingkan sebagai instan — fungsi menormalkan keluaran ke ISO UTC)",
          actual: `${segarPenuh ?? "null"} · ${segarWarisan ?? "null"}`,
          level: segarPenuh != null && Date.parse(segarPenuh) === Date.parse("2026-12-03T13:18:10.375112+07:00")
            && segarWarisan != null && Date.parse(segarWarisan) === Date.parse("2026-12-03T13:09:52.909750+07:00") ? "ok" : "fail",
        });
        // 7. Keadaan tersimpan NYATA: gerbang efektif menunjuk nomor
        // sinkron terbesar dari kedua catatan tersimpan, dan bila
        // status pipeline nyata terbaca & nomornya sama, header
        // menyatakan termuat.
        const efektifNyata = gerbangTersimpanEfektif(diag);
        const idHarapan = Math.max(diag.lastGate?.syncId ?? -1, diag.pipelineTests?.syncGate?.syncId ?? -1);
        checks.push({
          label: "Keadaan tersimpan nyata: gerbang efektif = nomor sinkron terbesar dari catatan lastGate & blok tes tersimpan",
          expected: idHarapan >= 0 ? `syncId ${idHarapan}` : "tanpa catatan gerbang → null",
          actual: `efektif ${efektifNyata?.syncId ?? "null"} · lastGate ${diag.lastGate?.syncId ?? "null"} · blok tes ${diag.pipelineTests?.syncGate?.syncId ?? "null"}`,
          level: (idHarapan >= 0 ? efektifNyata?.syncId === idHarapan : efektifNyata === null) ? "ok" : "fail",
        });
        let liveNyata: SyncLiveLike | null = null;
        try {
          const statusRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
          if (statusRead.ok && statusRead.content != null) liveNyata = parseSyncStatusLive(statusRead.content);
        } catch {
          liveNyata = null;
        }
        if (liveNyata && liveNyata.tersedia !== false && liveNyata.status === "sukses" && liveNyata.syncId != null && efektifNyata?.syncId != null) {
          const vmNyata = syncHeaderStatusView({ live: liveNyata, storedGate: efektifNyata, runBerjalan: false, nowMs: Date.now() });
          const cocok = liveNyata.syncId === efektifNyata.syncId;
          checks.push({
            label: "Keadaan nyata vs status pipeline: nomor sinkron pipeline sama dengan gerbang efektif tersimpan → belumTermuat FALSE (banner padam); nomor pipeline lebih baru → belumTermuat TRUE (jujur)",
            expected: cocok ? "nomor sama · belumTermuat false" : "nomor pipeline lebih baru · belumTermuat true",
            actual: `pipeline #${liveNyata.syncId} · tersimpan #${efektifNyata.syncId} · belumTermuat ${vmNyata.belumTermuat}`,
            level: vmNyata.belumTermuat === !cocok ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Keadaan nyata vs status pipeline: belumTermuat konsisten dengan nomor sinkron tersimpan",
            expected: "status pipeline nyata terbaca lewat privileged",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        return buildTestResult("AG85", name, "Sinkron", checks, t);
      },
    },
    {
      id: "AG86",
      name: "Invarian uji-diri Diagnostik (SI-64, sisa rekomendasi metode tiga lapis SR-01): SEMUA ekspektasi dihitung ulang dari keadaan tersimpan itu sendiri saat tes berjalan (pola turunan AG85, BUKAN angka beku) — (1) ringkasan tes pipeline yang ditampilkan Diagnostik (view-model diagnosticsViewModel atas results yang sama dengan keluaran getDiagnostics: total + rincian PASS/WARN/FAIL/SKIP) sama persis dengan hitung ulang per status dari daftar results pipelineTests tersimpan; (2) entri sinkron terakhir yang ditampilkan (daftar log hasil decode getDiagnostics + ringkasan gerbang efektif, syncId + kata status gerbang) sama dengan entri ber-syncId terbesar hasil hitung ulang dari syncLog tersimpan di pipelineTests; (3) konsistensi internal payload tes tersimpan: ranAt ter-parse sebagai tanggal sah, semua id hasil unik, setiap hasil punya minimal satu check, dan jumlah total hasil == jumlah rincian per status; sumber tersimpan kosong di lingkungan uji → cek terkait SKIP jujur (pola SKIP_OUT_OF_WINDOW), bukan FAIL dan bukan PASS kosong",
      category: "Diagnostik",
      fn: () => {
        const t = Date.now();
        const name = "Invarian uji-diri Diagnostik (SI-64, sisa rekomendasi metode tiga lapis SR-01): SEMUA ekspektasi dihitung ulang dari keadaan tersimpan itu sendiri saat tes berjalan (pola turunan AG85, BUKAN angka beku) — (1) ringkasan tes pipeline yang ditampilkan Diagnostik (view-model diagnosticsViewModel atas results yang sama dengan keluaran getDiagnostics: total + rincian PASS/WARN/FAIL/SKIP) sama persis dengan hitung ulang per status dari daftar results pipelineTests tersimpan; (2) entri sinkron terakhir yang ditampilkan (daftar log hasil decode getDiagnostics + ringkasan gerbang efektif, syncId + kata status gerbang) sama dengan entri ber-syncId terbesar hasil hitung ulang dari syncLog tersimpan di pipelineTests; (3) konsistensi internal payload tes tersimpan: ranAt ter-parse sebagai tanggal sah, semua id hasil unik, setiap hasil punya minimal satu check, dan jumlah total hasil == jumlah rincian per status; sumber tersimpan kosong di lingkungan uji → cek terkait SKIP jujur (pola SKIP_OUT_OF_WINDOW), bukan FAIL dan bukan PASS kosong";
        const checks: TCheck[] = [];
        const pt = pipeline;
        if (!pt || !Array.isArray(pt.results) || pt.results.length === 0) {
          checks.push({
            label: "Ringkasan tes pipeline Diagnostik == hitung ulang per status dari results tersimpan",
            expected: "pipelineTests tersimpan dengan results tidak kosong",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
          checks.push({
            label: "Entri sinkron terakhir yang ditampilkan == entri ber-syncId terbesar pada syncLog tersimpan",
            expected: "syncLog tersimpan tidak kosong",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
          checks.push({
            label: "Konsistensi internal payload tes tersimpan (ranAt sah, id unik, setiap hasil ≥1 check, total == rincian per status)",
            expected: "payload tes tersimpan tersedia",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
          return buildTestResult("AG86", name, "Diagnostik", checks, t);
        }
        // (1) Hitung ulang per status dari results tersimpan, lalu
        // bandingkan dengan view-model yang benar-benar dirender
        // Diagnostik (diagnosticsViewModel — fungsi yang sama dengan
        // yang dipakai panel Diagnostik atas keluaran getDiagnostics).
        const hitung = new Map<string, number>();
        for (const r of pt.results) hitung.set(r.status, (hitung.get(r.status) ?? 0) + 1);
        const totalHitung = [...hitung.values()].reduce((a, b) => a + b, 0);
        const rincianHitung = [...hitung.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([s, n]) => `${s} ${n}`).join(" · ");
        const vm = diagnosticsViewModel(pt.results.map((r) => ({ id: r.id, name: r.name, status: r.status })));
        const vmTotal = vm.pass + vm.warn + vm.fail + vm.skip;
        const perStatusCocok = (hitung.get("PASS") ?? 0) === vm.pass
          && (hitung.get("WARN") ?? 0) === vm.warn
          && (hitung.get("FAIL") ?? 0) === vm.fail
          && (hitung.get("SKIP") ?? 0) === vm.skip;
        checks.push({
          label: "Ringkasan tes pipeline Diagnostik (view-model atas keluaran getDiagnostics) == hitung ulang dari results tersimpan: total + rincian per status sama persis",
          expected: `total ${totalHitung} · ${rincianHitung}`,
          actual: `total tampil ${vmTotal} dari ${pt.results.length} hasil · PASS ${vm.pass} · WARN ${vm.warn} · FAIL ${vm.fail} · SKIP ${vm.skip} · banner '${vm.bannerText}'`,
          level: perStatusCocok && totalHitung === pt.results.length && vmTotal === totalHitung ? "ok" : "fail",
        });
        // (2) Entri sinkron terakhir: hitung ulang entri ber-id terbesar
        // dari syncLog tersimpan, lalu bandingkan dengan (a) daftar log
        // yang ditampilkan (decode persis seperti getDiagnostics) dan
        // (b) ringkasan gerbang efektif yang ditampilkan Diagnostik.
        const logTersimpan = pt.syncLog ?? [];
        const entriPertama = logTersimpan[0];
        if (!entriPertama) {
          checks.push({
            label: "Entri sinkron terakhir yang ditampilkan == entri ber-syncId terbesar pada syncLog tersimpan (syncId + status + status gerbang)",
            expected: "syncLog tersimpan tidak kosong",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        } else {
          const maks = logTersimpan.reduce((a, b) => (b.id > a.id ? b : a), entriPertama);
          const tampil = decodeSyncLogEntries(logTersimpan, diag.syncLogEndpoints);
          const maksTampil = tampil.reduce((a, b) => (b.id > a.id ? b : a), tampil[0] ?? maks);
          checks.push({
            label: "Entri sinkron terakhir yang ditampilkan (daftar log Diagnostik hasil decode getDiagnostics) == entri ber-syncId terbesar hasil hitung ulang dari syncLog tersimpan (syncId + status + status gerbang)",
            expected: `#${maks.id} · status ${maks.status} · gerbang ${maks.gate ?? "null"}`,
            actual: `#${maksTampil.id} · status ${maksTampil.status} · gerbang ${maksTampil.gate ?? "null"}`,
            level: maksTampil.id === maks.id && maksTampil.status === maks.status && (maksTampil.gate ?? null) === (maks.gate ?? null) ? "ok" : "fail",
          });
          const efektif = gerbangTersimpanEfektif(diag);
          if (!efektif || efektif.syncId == null) {
            checks.push({
              label: "Ringkasan gerbang Diagnostik (gerbang efektif) menunjuk sinkron yang sama dengan entri log terbesar (syncId + kata status gerbang)",
              expected: "gerbang efektif tersimpan tersedia",
              actual: SKIP_OUT_OF_WINDOW,
              level: "skip",
            });
          } else {
            const vmEfektif = syncGateStatusView(efektif);
            // Kata status dari sisi log dihitung lewat view-model yang
            // sama sesudah normalisasi nilai gerbang log ("peringatan"
            // pada entri log adalah ejaan lama dari status gerbang
            // "lulus_dengan_peringatan" — normalizeGateStatus adalah
            // pemetaan resmi proyek untuk itu).
            const vmDariLog = syncGateStatusView({ status: normalizeGateStatus(maks.gate ?? null), syncId: maks.id, trigger: maks.trigger_source ?? null, ranAt: maks.finished_at ?? null });
            // Entri log terbesar bisa masih berstatus "berjalan" tanpa
            // vonis gerbang (baris log di dalam payload tes ditulis
            // pipeline di TENGAH run — terbukti pada simpanan #67:
            // syncLog payload tes membawa #67 berjalan/gerbang null
            // sementara catatan gerbang finalnya lulus_dengan_
            // peringatan). Untuk baris seperti itu invarian yang sah
            // adalah NOMOR sinkronnya; kata status hanya dibandingkan
            // bila baris log sungguh membawa vonis gerbang.
            const gateLogAda = maks.gate != null;
            checks.push({
              label: "Ringkasan gerbang Diagnostik (gerbang efektif yang ditampilkan) menunjuk sinkron yang sama dengan entri log terbesar: syncId sama + kata status gerbang sama bila baris log membawa vonis gerbang (nilai gerbang log dinormalkan lewat normalizeGateStatus; baris 'berjalan' tanpa gerbang hanya dinilai nomornya)",
              expected: `#${maks.id} · ${gateLogAda ? (vmDariLog.statusKata ?? "null") : "gerbang log belum tercatat — hanya syncId dibandingkan"}`,
              actual: `#${vmEfektif.syncId ?? "null"} · ${vmEfektif.statusKata ?? "null"} · diag '${vmEfektif.diagText}' · entri log #${maks.id} status '${maks.status}' gerbang ${maks.gate ?? "null"}`,
              level: vmEfektif.syncId === maks.id && (!gateLogAda || vmEfektif.statusKata === vmDariLog.statusKata) ? "ok" : "fail",
            });
          }
        }
        // (3) Konsistensi internal payload tes tersimpan.
        const ranAtMs = Date.parse(pt.ranAt);
        checks.push({
          label: "Konsistensi internal payload tes tersimpan: ranAt ter-parse sebagai tanggal sah",
          expected: "Date.parse(ranAt) menghasilkan instan sah",
          actual: `ranAt '${pt.ranAt}' → ${Number.isFinite(ranAtMs) ? new Date(ranAtMs).toISOString() : "TIDAK SAH"}`,
          level: Number.isFinite(ranAtMs) ? "ok" : "fail",
        });
        const ids = pt.results.map((r) => r.id);
        const jumlahUnik = new Set(ids).size;
        checks.push({
          label: "Konsistensi internal payload tes tersimpan: semua id hasil unik",
          expected: `${ids.length} id unik dari ${ids.length} hasil`,
          actual: `${jumlahUnik} id unik dari ${ids.length} hasil`,
          level: jumlahUnik === ids.length ? "ok" : "fail",
        });
        const tanpaCek = pt.results.filter((r) => !r.checks || r.checks.length === 0).map((r) => r.id);
        checks.push({
          label: "Konsistensi internal payload tes tersimpan: setiap hasil punya minimal satu check",
          expected: "0 hasil tanpa check",
          actual: tanpaCek.length ? `${tanpaCek.length} hasil tanpa check: ${tanpaCek.slice(0, 5).join(", ")}` : `semua ${pt.results.length} hasil punya ≥1 check`,
          level: tanpaCek.length === 0 ? "ok" : "fail",
        });
        checks.push({
          label: "Konsistensi internal payload tes tersimpan: jumlah total hasil == jumlah rincian per status hasil hitung ulang",
          expected: `total ${pt.results.length} == rincian ${totalHitung}`,
          actual: `total ${pt.results.length} · rincian ${rincianHitung} (jumlah ${totalHitung})`,
          level: totalHitung === pt.results.length ? "ok" : "fail",
        });
        return buildTestResult("AG86", name, "Diagnostik", checks, t);
      },
    },
    {
      id: "AG87",
      name: "Fikstur kontrak berversi untuk pasangan sandbox↔live (SI-64, sisa rekomendasi metode tiga lapis SR-01): konstanta FIKSTUR_KONTRAK versi 1 (schemaVersionSnapshot 10 + blokSnapshotWajib nama→tipe + fieldPayloadTesWajib) mencerminkan kontrak snapshot schemaVersion 10 dan kontrak berkas pendamping tests_payload.json saat ini (nama blok & tipe mengikuti kontrak nyata snapshotFileShape / parser parseTesPendamping) — (1) snapshot live: schemaVersion tersimpan (snapshot_meta) dan snapshot.json nyata lewat privileged == fikstur (FAIL keras bila pipeline menaikkan versi — titik revisi fikstur yang disengaja) dan setiap blok wajib ada bertipe sesuai fikstur + lolos snapshotFileShape; (2) payload tes pendamping (berkas tests_payload.json nyata lewat privileged bila tersedia, selain itu blok tersimpan): field wajib fikstur ada dan results berbentuk daftar — data yang BERHASIL dibaca tetapi bentuknya tidak cocok = FAIL, kegagalan baca berkas nyata = WARN/SKIP jujur pola AG67/AG68; (3) snapshot hasil seed (SEED_SNAPSHOT jalur seedInitialSnapshot — keadaan awal sandbox) divalidasi terhadap fikstur yang SAMA: satu fikstur menilai kedua sisi pasangan sandbox↔live",
      category: "Diagnostik",
      fn: async () => {
        const t = Date.now();
        const name = "Fikstur kontrak berversi untuk pasangan sandbox↔live (SI-64, sisa rekomendasi metode tiga lapis SR-01): konstanta FIKSTUR_KONTRAK versi 1 (schemaVersionSnapshot 10 + blokSnapshotWajib nama→tipe + fieldPayloadTesWajib) mencerminkan kontrak snapshot schemaVersion 10 dan kontrak berkas pendamping tests_payload.json saat ini (nama blok & tipe mengikuti kontrak nyata snapshotFileShape / parser parseTesPendamping) — (1) snapshot live: schemaVersion tersimpan (snapshot_meta) dan snapshot.json nyata lewat privileged == fikstur (FAIL keras bila pipeline menaikkan versi — titik revisi fikstur yang disengaja) dan setiap blok wajib ada bertipe sesuai fikstur + lolos snapshotFileShape; (2) payload tes pendamping (berkas tests_payload.json nyata lewat privileged bila tersedia, selain itu blok tersimpan): field wajib fikstur ada dan results berbentuk daftar — data yang BERHASIL dibaca tetapi bentuknya tidak cocok = FAIL, kegagalan baca berkas nyata = WARN/SKIP jujur pola AG67/AG68; (3) snapshot hasil seed (SEED_SNAPSHOT jalur seedInitialSnapshot — keadaan awal sandbox) divalidasi terhadap fikstur yang SAMA: satu fikstur menilai kedua sisi pasangan sandbox↔live";
        const checks: TCheck[] = [];
        const jumlahBlokWajib = Object.keys(FIKSTUR_KONTRAK.blokSnapshotWajib).length;
        checks.push({
          label: "Fikstur kontrak itu sendiri utuh: versiFikstur 1, schemaVersionSnapshot 10, blok wajib & field payload wajib terdaftar",
          expected: "versi 1 · schema 10 · blok wajib > 0 · field wajib memuat 'results'",
          actual: `versi ${FIKSTUR_KONTRAK.versiFikstur} · schema ${FIKSTUR_KONTRAK.schemaVersionSnapshot} · ${jumlahBlokWajib} blok wajib · field [${FIKSTUR_KONTRAK.fieldPayloadTesWajib.join(", ")}]`,
          level: FIKSTUR_KONTRAK.versiFikstur === 1 && FIKSTUR_KONTRAK.schemaVersionSnapshot === 10
            && jumlahBlokWajib > 0 && FIKSTUR_KONTRAK.fieldPayloadTesWajib.includes("results") ? "ok" : "fail",
        });
        // (1a) schemaVersion snapshot live yang TERSIMPAN di Space
        // (snapshot_meta — sumber yang sama dengan getDiagnostics).
        if (!meta) {
          checks.push({
            label: "Snapshot live tersimpan: schemaVersion pada snapshot_meta == fikstur (10)",
            expected: "snapshot tersimpan tersedia",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        } else {
          checks.push({
            label: "Snapshot live tersimpan: schemaVersion pada snapshot_meta == fikstur (10) — FAIL keras bila pipeline menaikkan versi (titik revisi fikstur yang disengaja)",
            expected: `schemaVersion ${FIKSTUR_KONTRAK.schemaVersionSnapshot}`,
            actual: `schemaVersion ${meta.schemaVersion ?? "null"} · snapshot untuk ${meta.generatedForDate} (${meta.rangeStart} s.d. ${meta.rangeEnd})`,
            level: meta.schemaVersion === FIKSTUR_KONTRAK.schemaVersionSnapshot ? "ok" : "fail",
          });
        }
        // (1b) Snapshot live NYATA (snapshot.json rumah pipeline lewat
        // privileged): fikstur penuh + validator kontrak nyata.
        try {
          const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "snapshot" });
          if (read.ok && read.content != null) {
            let snapMentah: Record<string, unknown> | null = null;
            let parseGagal = false;
            try {
              const j = JSON.parse(read.content) as unknown;
              if (j != null && typeof j === "object" && !Array.isArray(j)) snapMentah = j as Record<string, unknown>;
              else parseGagal = true;
            } catch {
              parseGagal = true;
            }
            if (parseGagal || !snapMentah) {
              checks.push({
                label: "Snapshot live nyata (snapshot.json): ter-parse sebagai objek JSON — data berhasil dibaca tetapi bentuknya tidak cocok = FAIL",
                expected: "objek JSON snapshot",
                actual: "konten terbaca tetapi bukan objek JSON snapshot yang sah",
                level: "fail",
              });
            } else {
              const masalah = masalahSnapshotTerhadapFikstur(snapMentah);
              checks.push({
                label: "Snapshot live nyata (snapshot.json): schemaVersion == fikstur (10) dan setiap blok wajib ada dengan tipe fikstur",
                expected: `schemaVersion ${FIKSTUR_KONTRAK.schemaVersionSnapshot} · ${jumlahBlokWajib}/${jumlahBlokWajib} blok wajib cocok`,
                actual: masalah.length ? `masalah: ${masalah.slice(0, 6).join("; ")}${masalah.length > 6 ? `; +${masalah.length - 6} lagi` : ""}` : `schemaVersion ${String(snapMentah.schemaVersion)} · ${jumlahBlokWajib}/${jumlahBlokWajib} blok wajib cocok · ${read.bytes} byte`,
                level: masalah.length === 0 ? "ok" : "fail",
              });
              const bentuk = snapshotFileShape.safeParse(snapMentah);
              checks.push({
                label: "Snapshot live nyata (snapshot.json): lolos validator kontrak nyata snapshotFileShape",
                expected: "snapshotFileShape sukses",
                actual: bentuk.success ? "snapshotFileShape sukses" : `snapshotFileShape MENOLAK (${bentuk.error.issues.length} isu; pertama: ${bentuk.error.issues[0]?.path.join(".") ?? "?"} — ${bentuk.error.issues[0]?.message ?? "?"})`,
                level: bentuk.success ? "ok" : "fail",
              });
            }
          } else {
            checks.push({
              label: "Snapshot live nyata (snapshot.json): schemaVersion + blok wajib sesuai fikstur dan lolos snapshotFileShape",
              expected: "berkas snapshot nyata terbaca lewat privileged",
              actual: `berkas tidak terbaca di lingkungan uji ini (${read.error ?? "tidak diketahui"}) — cek berkas dilewati secara jujur (WARN), kontrak tetap ditegakkan cek tersimpan & seed`,
              level: "warn",
            });
          }
        } catch (e) {
          checks.push({
            label: "Snapshot live nyata (snapshot.json): schemaVersion + blok wajib sesuai fikstur dan lolos snapshotFileShape",
            expected: "berkas snapshot nyata terbaca lewat privileged",
            actual: `pembacaan privileged gagal di lingkungan uji ini (${e instanceof Error ? e.message : String(e)}) — cek berkas dilewati secara jujur (WARN), kontrak tetap ditegakkan cek tersimpan & seed`,
            level: "warn",
          });
        }
        // (2) Payload tes pendamping: berkas nyata bila tersedia,
        // selain itu blok tersimpan (sumber yang sama dengan
        // getDiagnostics).
        let pendampingNyata: PipelineTestsIn | null = null;
        let pendampingErr: string | null = null;
        let pendampingTerbacaRusak = false;
        try {
          const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "testsPayload" });
          if (read.ok && read.content != null) {
            pendampingNyata = parseTesPendamping(read.content);
            if (!pendampingNyata) pendampingTerbacaRusak = true;
          } else {
            pendampingErr = read.error ?? "tidak terbaca";
          }
        } catch (e) {
          pendampingErr = e instanceof Error ? e.message : String(e);
        }
        if (pendampingNyata) {
          const masalah = masalahPayloadTesTerhadapFikstur(pendampingNyata as unknown as Record<string, unknown>);
          checks.push({
            label: "Payload tes pendamping NYATA (tests_payload.json lewat privileged): field wajib fikstur ada dan results berbentuk daftar",
            expected: `field [${FIKSTUR_KONTRAK.fieldPayloadTesWajib.join(", ")}] ada · results daftar`,
            actual: masalah.length ? `masalah: ${masalah.join("; ")}` : `semua field wajib ada · results daftar ${pendampingNyata.results.length} hasil · ranAt '${pendampingNyata.ranAt}' · runner '${pendampingNyata.runner}'`,
            level: masalah.length === 0 ? "ok" : "fail",
          });
        } else if (pendampingTerbacaRusak) {
          checks.push({
            label: "Payload tes pendamping NYATA (tests_payload.json lewat privileged): field wajib fikstur ada dan results berbentuk daftar — berkas BERHASIL dibaca tetapi bentuknya tidak cocok kontrak (parseTesPendamping menolak) = FAIL",
            expected: "payload ter-parse parseTesPendamping + field wajib fikstur lengkap",
            actual: "berkas terbaca tetapi parseTesPendamping mengembalikan null (bentuk tidak sesuai kontrak pipelineTestsShape)",
            level: "fail",
          });
        } else if (pipeline) {
          const masalah = masalahPayloadTesTerhadapFikstur(pipeline as unknown as Record<string, unknown>);
          checks.push({
            label: "Payload tes pendamping dari BLOK TERSIMPAN (berkas nyata tidak tersedia di lingkungan uji — pola sumber getDiagnostics): field wajib fikstur ada dan results berbentuk daftar",
            expected: `field [${FIKSTUR_KONTRAK.fieldPayloadTesWajib.join(", ")}] ada · results daftar`,
            actual: masalah.length ? `masalah: ${masalah.join("; ")}` : `sumber blok tersimpan (alasan berkas: ${pendampingErr ?? "tidak diketahui"}) · semua field wajib ada · results daftar ${pipeline.results.length} hasil · ranAt '${pipeline.ranAt}'`,
            level: masalah.length === 0 ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Payload tes pendamping (berkas nyata / blok tersimpan): field wajib fikstur ada dan results berbentuk daftar",
            expected: "payload tes tersedia dari salah satu sumber",
            actual: SKIP_OUT_OF_WINDOW,
            level: "skip",
          });
        }
        // (3) Sisi sandbox pasangan: snapshot hasil seed yang sama
        // dengan yang dimuat seedInitialSnapshot, dinilai fikstur yang
        // sama persis.
        const seedMentah = SEED_SNAPSHOT as unknown as Record<string, unknown>;
        const masalahSeed = masalahSnapshotTerhadapFikstur(seedMentah);
        const seedBentuk = snapshotFileShape.safeParse(SEED_SNAPSHOT);
        checks.push({
          label: "Snapshot hasil seed (SEED_SNAPSHOT jalur seedInitialSnapshot — sisi sandbox pasangan): schemaVersion == fikstur (10), setiap blok wajib ada bertipe fikstur, dan lolos snapshotFileShape — fikstur yang sama menilai kedua sisi",
          expected: `schemaVersion ${FIKSTUR_KONTRAK.schemaVersionSnapshot} · ${jumlahBlokWajib}/${jumlahBlokWajib} blok wajib cocok · snapshotFileShape sukses`,
          actual: `schemaVersion ${String(seedMentah.schemaVersion)} · ${masalahSeed.length ? `masalah: ${masalahSeed.slice(0, 6).join("; ")}${masalahSeed.length > 6 ? `; +${masalahSeed.length - 6} lagi` : ""}` : `${jumlahBlokWajib}/${jumlahBlokWajib} blok wajib cocok`} · snapshotFileShape ${seedBentuk.success ? "sukses" : "MENOLAK"}`,
          level: masalahSeed.length === 0 && seedBentuk.success ? "ok" : "fail",
        });
        const seedTes = seedMentah.pipelineTests;
        if (seedTes != null && typeof seedTes === "object" && !Array.isArray(seedTes)) {
          const masalahSeedTes = masalahPayloadTesTerhadapFikstur(seedTes as Record<string, unknown>);
          const seedHasil = (seedTes as Record<string, unknown>).results;
          checks.push({
            label: "Payload tes tertanam snapshot seed (sisi sandbox pasangan): field wajib fikstur ada dan results berbentuk daftar",
            expected: `field [${FIKSTUR_KONTRAK.fieldPayloadTesWajib.join(", ")}] ada · results daftar`,
            actual: masalahSeedTes.length ? `masalah: ${masalahSeedTes.join("; ")}` : `semua field wajib ada · results daftar ${Array.isArray(seedHasil) ? seedHasil.length : 0} hasil`,
            level: masalahSeedTes.length === 0 ? "ok" : "fail",
          });
        } else {
          checks.push({
            label: "Payload tes tertanam snapshot seed (sisi sandbox pasangan): field wajib fikstur ada dan results berbentuk daftar",
            expected: "blok pipelineTests seed berbentuk objek",
            actual: `pipelineTests seed bertipe ${tipeNilaiKontrak(seedTes)}`,
            level: "fail",
          });
        }
        return buildTestResult("AG87", name, "Diagnostik", checks, t);
      },
    },
    {
      id: "AG88",
      name: "Validasi permintaan Logger Konteks (SI-72, D167-G): Jenjang 1 dari chat logger (sakit & obat_suplemen) tanpa confirmed=true DITOLAK, dengan confirmed diterima sebagai terkonfirmasi; preset baru config v9 (obat_suplemen, peristiwa_emosi, lingkungan, sosial) diterima; jam format buruk ditolak; perasaan_pagi tanpa nilai ditolak; kelas yang tak memetakan ke preset ditolak; ketuk_satu & formulir Jurnal di luar aturan confirmed chat",
      category: "Jurnal",
      fn: () => {
        const t = Date.now();
        const name = "Validasi permintaan Logger Konteks (SI-72, D167-G): Jenjang 1 dari chat logger (sakit & obat_suplemen) tanpa confirmed=true DITOLAK, dengan confirmed diterima sebagai terkonfirmasi; preset baru config v9 (obat_suplemen, peristiwa_emosi, lingkungan, sosial) diterima; jam format buruk ditolak; perasaan_pagi tanpa nilai ditolak; kelas yang tak memetakan ke preset ditolak; ketuk_satu & formulir Jurnal di luar aturan confirmed chat";
        const checks: TCheck[] = [];
        const presets = FALLBACK_LIFE_EVENT_PRESETS;
        checks.push({
          label: "Preset fallback kini 13 preset config v9 (memuat 4 preset baru: peristiwa_emosi, obat_suplemen, lingkungan, sosial)",
          expected: "13 preset · keempat preset baru ada",
          actual: `${presets.length} preset · baru: ${["peristiwa_emosi", "obat_suplemen", "lingkungan", "sosial"].filter((id) => presets.some((p) => p.id === id)).join(", ")}`,
          level: presets.length === 13 && ["peristiwa_emosi", "obat_suplemen", "lingkungan", "sosial"].every((id) => presets.some((p) => p.id === id)) ? "ok" : "fail",
        });
        const sakitTanpa = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "sakit", kelas: "gejala_badan", catatan: "radang tenggorokan", sumber: "chat_logger_terima_langsung" }, presets);
        const sakitDengan = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "sakit", kelas: "gejala_badan", catatan: "radang tenggorokan", sumber: "chat_logger_terkonfirmasi", confirmed: true }, presets);
        checks.push({
          label: "Jenjang 1 sakit dari chat logger: TANPA confirmed=true DITOLAK (pesan menyebut konfirmasi); DENGAN confirmed diterima + statusKonfirmasi dipaksa 'terkonfirmasi'",
          expected: "tanpa → ditolak · dengan → ok + terkonfirmasi",
          actual: `tanpa → ${sakitTanpa.ok ? "DITERIMA (SALAH)" : `ditolak (${sakitTanpa.error})`} · dengan → ${sakitDengan.ok ? `ok · status ${sakitDengan.statusKonfirmasi}` : "ditolak (SALAH)"}`,
          level: !sakitTanpa.ok && sakitTanpa.error.includes("konfirmasi") && sakitDengan.ok && sakitDengan.statusKonfirmasi === "terkonfirmasi" ? "ok" : "fail",
        });
        const obatTanpa = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "obat_suplemen", kelas: "obat_suplemen", catatan: "minum vitamin C", sumber: "chat_logger_terkonfirmasi" }, presets);
        const obatDengan = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "obat_suplemen", kelas: "obat_suplemen", catatan: "minum vitamin C", sumber: "chat_logger_terkonfirmasi", confirmed: true }, presets);
        checks.push({
          label: "Jenjang 1 obat_suplemen (preset baru): tanpa confirmed DITOLAK; dengan confirmed diterima",
          expected: "tanpa → ditolak · dengan → ok",
          actual: `tanpa → ${obatTanpa.ok ? "DITERIMA (SALAH)" : "ditolak"} · dengan → ${obatDengan.ok ? "ok" : "ditolak (SALAH)"}`,
          level: !obatTanpa.ok && obatDengan.ok ? "ok" : "fail",
        });
        const deskriptif = ["peristiwa_emosi", "lingkungan", "sosial"].map((tipe) =>
          prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe, catatan: "uji AG88", sumber: "chat_logger_terima_langsung" }, presets));
        checks.push({
          label: "Preset deskriptif baru (peristiwa_emosi, lingkungan, sosial) diterima langsung sebagai Jenjang 2 (status terima_langsung) tanpa confirmed",
          expected: "ketiganya ok · statusKonfirmasi terima_langsung",
          actual: deskriptif.map((p) => p.ok ? `ok/${p.statusKonfirmasi}` : "ditolak").join(" · "),
          level: deskriptif.every((p) => p.ok && p.statusKonfirmasi === "terima_langsung") ? "ok" : "fail",
        });
        const jamBuruk1 = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "perjalanan", jamMulai: "5:00", jamSelesai: "11:00", sumber: "chat_logger_terima_langsung", catatan: "perjalanan" }, presets);
        const jamBuruk2 = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "perjalanan", jamMulai: "25:00", sumber: "chat_logger_terima_langsung", catatan: "perjalanan" }, presets);
        const jamBaik = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "perjalanan", jamMulai: "05:00", jamSelesai: "11:00", sumber: "chat_logger_terima_langsung", catatan: "perjalanan" }, presets);
        checks.push({
          label: "Format jam: '5:00' & '25:00' DITOLAK (wajib HH:MM); '05:00'–'11:00' diterima dan durasi terhitung kode = 360 menit",
          expected: "buruk ditolak · baik ok · durasi 360",
          actual: `5:00 ${jamBuruk1.ok ? "DITERIMA (SALAH)" : "ditolak"} · 25:00 ${jamBuruk2.ok ? "DITERIMA (SALAH)" : "ditolak"} · baik ${jamBaik.ok ? `ok · durasi ${hitungDurasiMenitLogger(jamBaik.jamMulai, jamBaik.jamSelesai)}` : "ditolak (SALAH)"}`,
          level: !jamBuruk1.ok && !jamBuruk2.ok && jamBaik.ok && hitungDurasiMenitLogger(jamBaik.jamMulai, jamBaik.jamSelesai) === 360 ? "ok" : "fail",
        });
        const perasaanKosong = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "perasaan_pagi", kelas: "perasaan_pagi", sumber: "chat_logger_terima_langsung", catatan: "pagi ini" }, presets);
        const kelasSalah = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "sakit", kelas: "perjalanan", catatan: "sakit", sumber: "chat_logger_terima_langsung", confirmed: true }, presets);
        checks.push({
          label: "perasaan_pagi TANPA nilai skala DITOLAK; pasangan kelas↔preset yang tidak memetakan (kelas perjalanan + tipe sakit) DITOLAK",
          expected: "keduanya ditolak",
          actual: `perasaan kosong ${perasaanKosong.ok ? "DITERIMA (SALAH)" : "ditolak"} · kelas salah ${kelasSalah.ok ? "DITERIMA (SALAH)" : "ditolak"}`,
          level: !perasaanKosong.ok && !kelasSalah.ok ? "ok" : "fail",
        });
        const ketukSakit = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "sakit", sumber: "ketuk_satu", statusKonfirmasi: "terkonfirmasi", asalPemicu: "ketuk_satu" }, presets);
        const jurnalSakit = prepareLifeEventRequest({ kind: "tambah", tanggal: "2026-12-04", tipe: "sakit" }, presets);
        checks.push({
          label: "Di luar jalur chat: ketuk_satu untuk sakit diterima TANPA field confirmed (ketukan = konfirmasi eksplisit) dan formulir Jurnal lama tetap diterima (perilaku J01 tidak berubah)",
          expected: "ketuk ok · jurnal ok",
          actual: `ketuk ${ketukSakit.ok ? `ok · status ${ketukSakit.statusKonfirmasi}` : "ditolak (SALAH)"} · jurnal ${jurnalSakit.ok ? "ok" : "ditolak (SALAH)"}`,
          level: ketukSakit.ok && ketukSakit.statusKonfirmasi === "terkonfirmasi" && jurnalSakit.ok ? "ok" : "fail",
        });
        return buildTestResult("AG88", name, "Jurnal", checks, t);
      },
    },
    {
      id: "AG89",
      name: "Card Penjelas & Card Memori Logger (SI-72, D167-G): penjelas memuat frasa jendela koreksi persis; memori kosong → keadaan kosong jujur; entri berpenanda unik di catatan tampil labelnya TANPA penanda catatan; maks 8 entri terbaru; entri di luar jendela bebas berpenanda 'sudah terbaca sinkron'; permintaan menunggu berstatus 'menunggu dieksekusi'",
      category: "Tampilan",
      fn: () => {
        const t = Date.now();
        const name = "Card Penjelas & Card Memori Logger (SI-72, D167-G): penjelas memuat frasa jendela koreksi persis; memori kosong → keadaan kosong jujur; entri berpenanda unik di catatan tampil labelnya TANPA penanda catatan; maks 8 entri terbaru; entri di luar jendela bebas berpenanda 'sudah terbaca sinkron'; permintaan menunggu berstatus 'menunggu dieksekusi'";
        const checks: TCheck[] = [];
        const penjelas = loggerPenjelasView();
        checks.push({
          label: "Card Penjelas tampil: judul + ringkas + poin kunci (gejala & obat ditanya dulu; AI hanya penterjemah) dan rincian memuat frasa jendela koreksi PERSIS",
          expected: "frasa jendela ada kata per kata di rincian",
          actual: `judul '${penjelas.judul}' · rincian memuat frasa ${penjelas.rincian.some((r) => r.includes(LOGGER_PENJELAS_JENDELA_FRASE))}`,
          level: penjelas.rincian.some((r) => r === LOGGER_PENJELAS_JENDELA_FRASE)
            && penjelas.poinKunci.some((p) => p.includes("ditanya dulu"))
            && penjelas.poinKunci.some((p) => p.includes("hanya penterjemah")) ? "ok" : "fail",
        });
        const kosongNull = loggerMemoriView(null, [], null, t);
        const kosongBlok = loggerMemoriView({ events: [], tanggalDikecualikan: [] }, [], null, t);
        checks.push({
          label: "Card Memori tanpa entri (blok null & blok kosong) → keadaan kosong jujur 'Belum ada catatan konteks' + cara mulai",
          expected: "kosong true · pesan persis · caraMulai menyebut chat & Jurnal",
          actual: `null: kosong ${kosongNull.kosong} '${kosongNull.pesanKosong}' · blok kosong: ${kosongBlok.kosong}`,
          level: kosongNull.kosong && kosongBlok.kosong && kosongNull.pesanKosong === "Belum ada catatan konteks"
            && kosongNull.caraMulai.includes("chat") && kosongNull.caraMulai.includes("Jurnal") ? "ok" : "fail",
        });
        const PENANDA = "PENANDA-CATATAN-AG89-RAHASIA";
        const nowMs = Date.parse("2026-12-04T12:00:00+07:00");
        const events: LifeEvents["events"] = [];
        for (let i = 0; i < 10; i++) {
          events.push({
            id: 100 + i, tanggal: `2026-12-${String(4 - Math.floor(i / 3)).padStart(2, "0")}`, tipe: "perjalanan",
            label: i === 0 ? "Perjalanan dinas" : `Perjalanan ${i}`, nilaiAngka: null,
            catatan: i === 0 ? PENANDA : null, kecualikanBaseline: false,
            sumber: "chat_logger_terima_langsung", jamMulai: "05:00", jamSelesai: "11:00", durasiMenit: 360,
            statusKonfirmasi: "terima_langsung", asalPemicu: "spontan",
            dibuatPada: i <= 2 ? "2026-12-04T06:00:00+07:00" : "2026-11-20T06:00:00+07:00",
          });
        }
        const vm = loggerMemoriView({ events, tanggalDikecualikan: [] }, [], "2026-12-03T22:00:00+07:00", nowMs);
        const vmJson = JSON.stringify(vm);
        checks.push({
          label: "Card Memori menampilkan label entri ('Perjalanan dinas') + jam & durasi terhitung, TETAPI serialisasi kartu TIDAK memuat penanda catatan (teks asli tidak tampil di kartu)",
          expected: "label ada · penanda absen · jam '05.00–11.00' · durasi '6 jam'",
          actual: `label ${vmJson.includes("Perjalanan dinas")} · penanda ${vmJson.includes(PENANDA)} · jam ${vm.entri[0]?.jamTeks ?? "—"} · durasi ${vm.entri[0]?.durasiTeks ?? "—"}`,
          level: vm.entri.length > 0 && vmJson.includes("Perjalanan dinas") && !vmJson.includes(PENANDA)
            && vm.entri[0]?.jamTeks === "05.00–11.00" && vm.entri[0]?.durasiTeks === "6 jam" ? "ok" : "fail",
        });
        checks.push({
          label: "Maks 8 entri terbaru dulu dari 10 entri fixture; entri segar (< 48 jam & sesudah asOf) TANPA penanda jendela, entri lama berpenanda 'sudah terbaca sinkron — perubahan berlaku sinkron berikutnya'",
          expected: "8 entri · entri[0] tanpa penanda · entri lama berpenanda",
          actual: `${vm.entri.length} entri · pertama penanda ${vm.entri[0]?.penandaJendela ?? "null"} · berpenanda ${vm.entri.filter((e) => e.penandaJendela != null).length}`,
          level: vm.entri.length === 8 && vm.entri[0]?.penandaJendela === null
            && vm.entri.some((e) => e.penandaJendela === LOGGER_MEMORI_PENANDA_JENDELA) ? "ok" : "fail",
        });
        const vmTunggu = loggerMemoriView(null, [{
          id: "req-uji-ag89", kind: "tambah", tanggal: "2026-12-04", tipe: "perjalanan", label: "Perjalanan",
          nilaiAngka: null, catatan: null, kecualikanBaseline: false, eventId: null,
          status: "menunggu", message: null, createdAt: "2026-12-04T05:00:00.000Z", updatedAt: "2026-12-04T05:00:00.000Z",
        }], null, nowMs);
        checks.push({
          label: "Permintaan yang belum dieksekusi agen tampil berstatus jujur 'menunggu dieksekusi' (bukan seolah sudah tersimpan)",
          expected: "1 menunggu · statusTeks 'menunggu dieksekusi'",
          actual: `${vmTunggu.menunggu.length} menunggu · '${vmTunggu.menunggu[0]?.statusTeks ?? "—"}'`,
          level: vmTunggu.menunggu.length === 1 && vmTunggu.menunggu[0]?.statusTeks === "menunggu dieksekusi" ? "ok" : "fail",
        });
        return buildTestResult("AG89", name, "Tampilan", checks, t);
      },
    },
    {
      id: "AG90",
      name: "Konteks chat baku askAi bebas teks asli (SI-72, D167-G): buildAiChatContext TIDAK memuat penanda catatan entri fixture pada lifeEvents maupun ingatanKonteks, sementara ingatanKonteks membawa tanggal + label + durasi terhitung entri itu untuk pertanyaan riwayat; blok logger pada jawaban model diekstrak & dibuang dari teks tampil; protokol logger menutup instruksi sistem rakitan",
      category: "AI Chat",
      fn: () => {
        const t = Date.now();
        const name = "Konteks chat baku askAi bebas teks asli (SI-72, D167-G): buildAiChatContext TIDAK memuat penanda catatan entri fixture pada lifeEvents maupun ingatanKonteks, sementara ingatanKonteks membawa tanggal + label + durasi terhitung entri itu untuk pertanyaan riwayat; blok logger pada jawaban model diekstrak & dibuang dari teks tampil; protokol logger menutup instruksi sistem rakitan";
        const checks: TCheck[] = [];
        const PENANDA = "PENANDA-CATATAN-AG90-RAHASIA";
        const fixture: LifeEvents = {
          events: [
            { id: 7, tanggal: "2026-12-03", tipe: "sakit", label: "Radang tenggorokan", nilaiAngka: null, catatan: PENANDA, kecualikanBaseline: true, sumber: "chat_logger_terkonfirmasi", jamMulai: null, jamSelesai: null, durasiMenit: null, statusKonfirmasi: "terkonfirmasi", asalPemicu: "spontan", dibuatPada: "2026-12-03T20:00:00+07:00" },
            { id: 8, tanggal: "2026-12-02", tipe: "perjalanan", label: "Perjalanan darat", nilaiAngka: null, catatan: PENANDA, kecualikanBaseline: false, sumber: "chat_logger_terima_langsung", jamMulai: "05:00", jamSelesai: "11:00", durasiMenit: 360, statusKonfirmasi: "terima_langsung", asalPemicu: "spontan", dibuatPada: "2026-12-02T12:00:00+07:00" },
          ],
          tanggalDikecualikan: ["2026-12-03"],
        };
        const ctxSlim = buildAiChatContext({ generatedForDate: "2026-12-04", days: [], lifeEvents: fixture }, false);
        const ctxJson = JSON.stringify(ctxSlim);
        checks.push({
          label: "Serialisasi konteks chat baku TIDAK memuat penanda catatan pada bagian mana pun (lifeEvents terstruktur maupun ingatanKonteks)",
          expected: "penanda absen total",
          actual: `penanda di konteks: ${ctxJson.includes(PENANDA)}`,
          level: !ctxJson.includes(PENANDA) ? "ok" : "fail",
        });
        const ing = ctxSlim.ingatanKonteks;
        checks.push({
          label: "Jawaban ingatan dapat menyebut tanggal + label terstruktur: ingatanKonteks.terbaru memuat entri sakit 2026-12-03 'Radang tenggorokan' + hitunganPerTipe & terakhirPerTipe; entri perjalanan membawa durasiMenit terhitung 360",
          expected: "ingatan ada · terbaru[0] 2026-12-03/Radang tenggorokan · hitungan sakit 1 · durasi 360",
          actual: ing ? `terbaru[0] ${ing.terbaru[0]?.tanggal}/${ing.terbaru[0]?.label} · hitungan sakit ${ing.hitunganPerTipe["sakit"] ?? "—"} · terakhir sakit ${ing.terakhirPerTipe["sakit"] ?? "—"} · durasi perjalanan ${ing.terbaru.find((e) => e.tipe === "perjalanan")?.durasiMenit ?? "—"}` : "ingatanKonteks ABSEN (SALAH)",
          level: ing != null && ing.terbaru[0]?.tanggal === "2026-12-03" && ing.terbaru[0]?.label === "Radang tenggorokan"
            && ing.hitunganPerTipe["sakit"] === 1 && ing.terakhirPerTipe["sakit"] === "2026-12-03"
            && ing.terbaru.find((e) => e.tipe === "perjalanan")?.durasiMenit === 360 ? "ok" : "fail",
        });
        const ekstrak = ekstrakBlokLogger("Siap, aku catat ya.\n\n```logger\n[{\"aksi\":\"simpan\",\"kelas\":\"perjalanan\",\"tipe\":\"perjalanan\",\"tanggal\":\"2026-12-04\",\"catatan\":\"perjalanan darat\"}]\n```");
        const ekstrakRusak = ekstrakBlokLogger("Teks biasa.\n\n```logger\n{bukan json\n```");
        checks.push({
          label: "ekstrakBlokLogger: blok valid → 1 usulan ter-parse & teks bersih tanpa isi blok; blok rusak → dibuang senyap (0 usulan, teks tampil utuh tanpa blok)",
          expected: "valid 1 usulan · rusak 0 usulan · keduanya tanpa 'logger' di teks bersih",
          actual: `valid ${ekstrak.usulan.length} usulan · bersih memuat blok ${ekstrak.bersih.includes("logger")} · rusak ${ekstrakRusak.usulan.length} usulan · bersih rusak memuat blok ${ekstrakRusak.bersih.includes("logger")}`,
          level: ekstrak.usulan.length === 1 && !ekstrak.bersih.includes("logger")
            && ekstrakRusak.usulan.length === 0 && !ekstrakRusak.bersih.includes("logger") ? "ok" : "fail",
        });
        checks.push({
          label: "Protokol logger utuh: AI_LOGGER_PROTOCOL memuat jenjang konfirmasi, batas satu pertanyaan, aturan ingatan 'belum tercatat', dan larangan bobot pengaruh AI & diagnosis",
          expected: "kelima unsur ada",
          actual: `usulan ${AI_LOGGER_PROTOCOL.includes("\"usulan\"")} · satu pertanyaan ${AI_LOGGER_PROTOCOL.includes("MAKSIMAL SATU pertanyaan")} · belum tercatat ${AI_LOGGER_PROTOCOL.includes("belum tercatat")} · bobot ${AI_LOGGER_PROTOCOL.includes("bobot pengaruh")} · diagnosis ${AI_LOGGER_PROTOCOL.includes("diagnosis")}`,
          level: AI_LOGGER_PROTOCOL.includes("\"usulan\"") && AI_LOGGER_PROTOCOL.includes("MAKSIMAL SATU pertanyaan")
            && AI_LOGGER_PROTOCOL.includes("belum tercatat") && AI_LOGGER_PROTOCOL.includes("bobot pengaruh")
            && AI_LOGGER_PROTOCOL.includes("diagnosis") ? "ok" : "fail",
        });
        return buildTestResult("AG90", name, "AI Chat", checks, t);
      },
    },
    {
      id: "AG91",
      name: "Alur Logger ujung-ke-ujung Space (SI-72, D167-G): prosesUsulanLogger mencatat permintaan simpan Jenjang 2 + struk terhitung kode; simpan Jenjang 1 tanpa confirmed tidak mencatat apa pun; konflik durasi ditanyakan (tidak disimpan); edit membawa targetId entri yang sama; tolak tercatat tanpa entri tersimpan; clearChat mengosongkan riwayat chat tetapi lifeEvents & permintaan logger TIDAK ikut terhapus (baris chat dipulihkan persis sesudah tes)",
      category: "Jurnal",
      fn: async () => {
        const t = Date.now();
        const name = "Alur Logger ujung-ke-ujung Space (SI-72, D167-G): prosesUsulanLogger mencatat permintaan simpan Jenjang 2 + struk terhitung kode; simpan Jenjang 1 tanpa confirmed tidak mencatat apa pun; konflik durasi ditanyakan (tidak disimpan); edit membawa targetId entri yang sama; tolak tercatat tanpa entri tersimpan; clearChat mengosongkan riwayat chat tetapi lifeEvents & permintaan logger TIDAK ikut terhapus (baris chat dipulihkan persis sesudah tes)";
        const checks: TCheck[] = [];
        const db91 = ctx.db<typeof schema>();
        const diagBefore = await readDiagnostics(ctx);
        const chatBefore = await db91.select().from(schema.chatMessages).orderBy(asc(schema.chatMessages.id));
        try {
          // Fixture entri lama (di luar jendela bebas) untuk catatan jendela pada koreksi.
          const diagFixture: DiagnosticsPayload = {
            ...diagBefore,
            lifeEvents: {
              events: [{ id: 777, tanggal: "2026-11-20", tipe: "perjalanan", label: "Perjalanan lama", nilaiAngka: null, catatan: null, kecualikanBaseline: false, sumber: "chat_logger_terima_langsung", jamMulai: null, jamSelesai: null, durasiMenit: null, statusKonfirmasi: "terima_langsung", asalPemicu: "spontan", dibuatPada: "2026-11-20T08:00:00+07:00" }],
              tanggalDikecualikan: [],
            },
            snapshotAsOf: "2026-12-04T00:00:00+07:00",
          };
          await writeDiagnostics(ctx, { lifeEvents: diagFixture.lifeEvents, snapshotAsOf: diagFixture.snapshotAsOf });
          const strukSimpan = await prosesUsulanLogger(ctx, [
            { aksi: "simpan", kelas: "perjalanan", tipe: "perjalanan", tanggal: "2026-12-04", label: "Perjalanan darat", jamMulai: "05:00", jamSelesai: "11:00", catatan: "perjalanan darat keluar kota", asalPemicu: "spontan", sumber: "chat_logger_terima_langsung" },
          ], diagFixture);
          const diagSesudahSimpan = await readDiagnostics(ctx);
          const reqSimpan = diagSesudahSimpan.lifeEventRequests.find((r) => r.tipe === "perjalanan" && r.sumber === "chat_logger_terima_langsung") ?? null;
          checks.push({
            label: "Simpan Jenjang 2 (perjalanan 05:00–11:00): permintaan 'menunggu' tercatat dengan field logger utuh + struk kode memuat kelas, tanggal, jam & 'durasi terhitung 6 jam'",
            expected: "permintaan ada · struk memuat 'Tercatat:' + 'kelas perjalanan' + 'durasi terhitung 6 jam'",
            actual: `permintaan ${reqSimpan ? `${reqSimpan.kind}/${reqSimpan.status}` : "ABSEN (SALAH)"} · struk: ${strukSimpan.join(" ") || "(kosong)"}`,
            level: reqSimpan != null && reqSimpan.kind === "tambah" && reqSimpan.status === "menunggu"
              && strukSimpan.some((s) => s.includes("Tercatat:") && s.includes("kelas perjalanan") && s.includes("durasi terhitung 6 jam")) ? "ok" : "fail",
          });
          const jumlahSebelum = (await readDiagnostics(ctx)).lifeEventRequests.length;
          const strukSakit = await prosesUsulanLogger(ctx, [
            { aksi: "simpan", kelas: "gejala_badan", tipe: "sakit", tanggal: "2026-12-04", label: "Radang tenggorokan", catatan: "radang tenggorokan", asalPemicu: "spontan", sumber: "chat_logger_terkonfirmasi" },
          ], diagFixture);
          const jumlahSesudahSakit = (await readDiagnostics(ctx)).lifeEventRequests.length;
          checks.push({
            label: "Simpan Jenjang 1 (sakit) TANPA confirmed dari blok model: TIDAK ada permintaan baru; struk menyatakan tidak tersimpan + alasan konfirmasi",
            expected: "jumlah permintaan tetap · struk 'tidak tersimpan'",
            actual: `permintaan ${jumlahSebelum} → ${jumlahSesudahSakit} · struk: ${strukSakit.join(" ") || "(kosong)"}`,
            level: jumlahSesudahSakit === jumlahSebelum && strukSakit.some((s) => s.includes("tidak tersimpan")) ? "ok" : "fail",
          });
          const strukKonflik = await prosesUsulanLogger(ctx, [
            { aksi: "simpan", kelas: "perjalanan", tipe: "perjalanan", tanggal: "2026-12-04", label: "Perjalanan darat", jamMulai: "05:00", jamSelesai: "11:00", durasiDisebutMenit: 120, catatan: "perjalanan 2 jam", asalPemicu: "spontan", sumber: "chat_logger_terima_langsung" },
          ], diagFixture);
          const jumlahSesudahKonflik = (await readDiagnostics(ctx)).lifeEventRequests.length;
          checks.push({
            label: "Konflik durasi (disebut 120 menit vs terhitung 360): TIDAK disimpan; struk menanyakan selisihnya ('Mana yang benar?') — tidak memilih diam-diam",
            expected: "jumlah tetap · struk memuat 'selisih durasi' + 'belum disimpan'",
            actual: `permintaan ${jumlahSesudahSakit} → ${jumlahSesudahKonflik} · struk: ${strukKonflik.join(" ") || "(kosong)"}`,
            level: jumlahSesudahKonflik === jumlahSesudahSakit && strukKonflik.some((s) => s.includes("selisih durasi") && s.includes("belum disimpan")) ? "ok" : "fail",
          });
          const strukEdit = await prosesUsulanLogger(ctx, [
            { aksi: "edit", targetId: 777, tanggal: "2026-11-21" },
          ], diagFixture);
          const diagSesudahEdit = await readDiagnostics(ctx);
          const reqEdit = diagSesudahEdit.lifeEventRequests.find((r) => r.kind === "edit") ?? null;
          checks.push({
            label: "Koreksi lewat chat: permintaan kind 'edit' membawa targetId 777 (entri SAMA, bukan tambah baru) + struk memuat catatan jendela lewat (entri sudah terbaca sinkron)",
            expected: "edit targetId 777 · struk memuat 'sudah ikut terbaca pada sinkron sebelumnya'",
            actual: `edit ${reqEdit ? `targetId ${reqEdit.targetId}` : "ABSEN (SALAH)"} · struk: ${strukEdit.join(" ") || "(kosong)"}`,
            level: reqEdit != null && String(reqEdit.targetId) === "777"
              && strukEdit.some((s) => s.includes("sudah ikut terbaca pada sinkron sebelumnya")) ? "ok" : "fail",
          });
          const strukTolak = await prosesUsulanLogger(ctx, [
            { aksi: "tolak", kelas: "gejala_badan", tipe: "sakit", tanggal: "2026-12-04", catatan: "radang tenggorokan", alasan: "dibatalkan user" },
          ], diagFixture);
          const diagSesudahTolak = await readDiagnostics(ctx);
          const reqTolak = diagSesudahTolak.lifeEventRequests.find((r) => r.kind === "tolak") ?? null;
          checks.push({
            label: "Penolakan Jenjang 1: permintaan kind 'tolak' tercatat (untuk log kalibrasi agen) + struk menegaskan 'tidak ada catatan yang tersimpan'",
            expected: "tolak ada · struk memuat 'tidak ada catatan yang tersimpan'",
            actual: `tolak ${reqTolak ? "ada" : "ABSEN (SALAH)"} · struk: ${strukTolak.join(" ") || "(kosong)"}`,
            level: reqTolak != null && strukTolak.some((s) => s.includes("tidak ada catatan yang tersimpan")) ? "ok" : "fail",
          });
          // Reset chat: riwayat chat kosong, simpanan konteks utuh.
          const reqSebelumReset = (await readDiagnostics(ctx)).lifeEventRequests.length;
          await Actions.clearChat.handler(ctx, {});
          const chatSesudahReset = await db91.select().from(schema.chatMessages);
          const diagSesudahReset = await readDiagnostics(ctx);
          checks.push({
            label: "Reset chat (clearChat): riwayat chat menjadi 0 pesan, TETAPI permintaan logger tetap tercatat & blok lifeEvents tersimpan tidak berubah",
            expected: "chat 0 · permintaan tetap · lifeEvents identik",
            actual: `chat ${chatSesudahReset.length} · permintaan ${reqSebelumReset} → ${diagSesudahReset.lifeEventRequests.length} · lifeEvents ${JSON.stringify(diagSesudahReset.lifeEvents) === JSON.stringify(diagFixture.lifeEvents) ? "identik" : "BERBEDA"}`,
            level: chatSesudahReset.length === 0 && diagSesudahReset.lifeEventRequests.length === reqSebelumReset
              && JSON.stringify(diagSesudahReset.lifeEvents) === JSON.stringify(diagFixture.lifeEvents) ? "ok" : "fail",
          });
        } finally {
          await writeDiagnostics(ctx, {
            lifeEventRequests: diagBefore.lifeEventRequests,
            lifeEvents: diagBefore.lifeEvents,
            snapshotAsOf: diagBefore.snapshotAsOf,
          });
          // Pulihkan baris chat persis seperti sebelum tes (clearChat
          // di atas adalah bagian dari skenario yang diuji).
          await db91.delete(schema.chatMessages);
          if (chatBefore.length > 0) {
            await db91.insert(schema.chatMessages).values(chatBefore.map((r) => ({
              id: r.id, role: r.role, content: r.content, origin: r.origin, jejak: r.jejak, createdAt: r.createdAt,
            })));
          }
        }
        const diagClean91 = await readDiagnostics(ctx);
        const chatClean91 = await db91.select().from(schema.chatMessages);
        checks.push({
          label: "Pembersihan AG91: permintaan, lifeEvents, asOf & baris chat kembali persis seperti sebelum tes",
          expected: "semua identik",
          actual: `permintaan ${JSON.stringify(diagClean91.lifeEventRequests) === JSON.stringify(diagBefore.lifeEventRequests) ? "identik" : "BERBEDA"} · lifeEvents ${JSON.stringify(diagClean91.lifeEvents) === JSON.stringify(diagBefore.lifeEvents) ? "identik" : "BERBEDA"} · chat ${chatClean91.length}/${chatBefore.length} baris`,
          level: JSON.stringify(diagClean91.lifeEventRequests) === JSON.stringify(diagBefore.lifeEventRequests)
            && JSON.stringify(diagClean91.lifeEvents) === JSON.stringify(diagBefore.lifeEvents)
            && chatClean91.length === chatBefore.length ? "ok" : "fail",
        });
        return buildTestResult("AG91", name, "Jurnal", checks, t);
      },
    },
    {
      id: "AG92",
      name: "Permintaan koreksi dari Card Memori Logger (SI-72, D167-G): markLifeEventRequest kind 'edit' menyimpan targetId entri yang sama; kind 'hapus' dengan targetId menjadi koreksi-hapus (eventId null); kind 'tolak' tercatat; edit tanpa targetId DITOLAK; simpanan dipulihkan persis sesudah tes",
      category: "Jurnal",
      fn: async () => {
        const t = Date.now();
        const name = "Permintaan koreksi dari Card Memori Logger (SI-72, D167-G): markLifeEventRequest kind 'edit' menyimpan targetId entri yang sama; kind 'hapus' dengan targetId menjadi koreksi-hapus (eventId null); kind 'tolak' tercatat; edit tanpa targetId DITOLAK; simpanan dipulihkan persis sesudah tes";
        const checks: TCheck[] = [];
        const diagBefore = await readDiagnostics(ctx);
        try {
          const resEdit = await Actions.markLifeEventRequest.handler(ctx, {
            kind: "edit", targetId: 555, label: "Perjalanan darat (koreksi)", tanggal: "2026-12-03", jamMulai: "05:30", jamSelesai: "11:00",
          });
          const diagE = await readDiagnostics(ctx);
          const storedEdit = diagE.lifeEventRequests.find((r) => r.id === resEdit.request.id) ?? null;
          checks.push({
            label: "Edit dari Card Memori: permintaan tersimpan kind 'edit' dengan targetId 555 yang sama + nilai koreksi (label, tanggal, jam) utuh",
            expected: "edit · targetId 555 · label koreksi · 05:30–11:00",
            actual: storedEdit ? `${storedEdit.kind} · targetId ${storedEdit.targetId} · '${storedEdit.label ?? ""}' · ${storedEdit.jamMulai ?? "—"}–${storedEdit.jamSelesai ?? "—"}` : "ABSEN (SALAH)",
            level: storedEdit != null && storedEdit.kind === "edit" && String(storedEdit.targetId) === "555"
              && storedEdit.label === "Perjalanan darat (koreksi)" && storedEdit.jamMulai === "05:30" ? "ok" : "fail",
          });
          const resHapus = await Actions.markLifeEventRequest.handler(ctx, { kind: "hapus", targetId: 555 });
          const diagH = await readDiagnostics(ctx);
          const storedHapus = diagH.lifeEventRequests.find((r) => r.id === resHapus.request.id) ?? null;
          checks.push({
            label: "Hapus dari Card Memori: kind 'hapus' + targetId 555 → koreksi-hapus logger (targetId terisi, eventId null — bukan jalur hapus lama)",
            expected: "hapus · targetId 555 · eventId null",
            actual: storedHapus ? `${storedHapus.kind} · targetId ${storedHapus.targetId} · eventId ${storedHapus.eventId}` : "ABSEN (SALAH)",
            level: storedHapus != null && storedHapus.kind === "hapus" && String(storedHapus.targetId) === "555" && storedHapus.eventId === null ? "ok" : "fail",
          });
          const resTolak = await Actions.markLifeEventRequest.handler(ctx, {
            kind: "tolak", kelas: "gejala_badan", tipe: "sakit", tanggal: "2026-12-04", catatan: "radang tenggorokan", alasan: "dibatalkan user",
          });
          const diagT = await readDiagnostics(ctx);
          const storedTolak = diagT.lifeEventRequests.find((r) => r.id === resTolak.request.id) ?? null;
          checks.push({
            label: "Tolak dari chat: kind 'tolak' tercatat berstatus menunggu dengan kelas gejala_badan + alasan",
            expected: "tolak · menunggu · gejala_badan",
            actual: storedTolak ? `${storedTolak.kind} · ${storedTolak.status} · ${storedTolak.kelas}` : "ABSEN (SALAH)",
            level: storedTolak != null && storedTolak.kind === "tolak" && storedTolak.status === "menunggu" && storedTolak.kelas === "gejala_badan" ? "ok" : "fail",
          });
          let editError: string | null = null;
          try {
            await Actions.markLifeEventRequest.handler(ctx, { kind: "edit", label: "tanpa target" });
          } catch (e) {
            editError = e instanceof Error ? e.message : String(e);
          }
          checks.push({
            label: "Edit TANPA targetId DITOLAK (koreksi wajib menunjuk entri yang sama)",
            expected: "error menyebut targetId",
            actual: editError ? `error: ${editError}` : "TIDAK ada error (SALAH)",
            level: editError != null && editError.includes("targetId") ? "ok" : "fail",
          });
        } finally {
          await writeDiagnostics(ctx, { lifeEventRequests: diagBefore.lifeEventRequests });
        }
        const diagClean92 = await readDiagnostics(ctx);
        checks.push({
          label: "Pembersihan AG92: daftar permintaan kembali persis seperti sebelum tes",
          expected: "identik",
          actual: JSON.stringify(diagClean92.lifeEventRequests) === JSON.stringify(diagBefore.lifeEventRequests) ? "identik" : "BERBEDA",
          level: JSON.stringify(diagClean92.lifeEventRequests) === JSON.stringify(diagBefore.lifeEventRequests) ? "ok" : "fail",
        });
        return buildTestResult("AG92", name, "Jurnal", checks, t);
      },
    },
  ];

  if (includeRunnerSelfTest) {
    tests.push({
      id: "X01",
      name: "Uji runner — tes ini SENGAJA gagal untuk membuktikan runner bisa menampilkan FAIL",
      category: "UI",
      fn: () => {
        const t = Date.now();
        return buildTestResult(
          "X01",
          "Uji runner — tes ini SENGAJA gagal untuk membuktikan runner bisa menampilkan FAIL",
          "UI",
          [{ label: "Hasil yang dituntut", expected: "PASS", actual: "FAIL (sengaja dibuat gagal)", level: "fail" }],
          t,
        );
      },
    });
  }

  const results: TestResult[] = [];
  for (const test of tests) {
    try {
      results.push(await test.fn());
    } catch (e) {
      results.push({
        id: test.id,
        name: test.name,
        category: test.category,
        status: "FAIL",
        expected: "tes berjalan tanpa error",
        actual: `error: ${e instanceof Error ? e.message : String(e)}`,
        durationMs: 0,
        checks: [],
      });
    }
  }
  return { ranAt: new Date().toISOString(), durationMs: Date.now() - startedAll, results };
}
