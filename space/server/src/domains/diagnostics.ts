// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";


import * as schema from "../schema";


import { privileged } from "@space/privileged";
import { completenessSummaryShape, followupLenient, followupShape, settingsRequestShape, snapshotConfigLenient, snapshotConfigShape } from "../lib/libS01";
import type { CompletenessSummary, FollowupState, SettingsRequest, SnapshotConfig } from "../lib/libS01";

import { baselinesLenient, keyInfoShape, olahragaInfoLenient, olahragaInfoShape, runRecordShape, syncGateShape, syncLogEntryShape } from "../lib/libS03";
import type { Baselines, KeyInfo, OlahragaInfo, SyncGate, SyncLogEntry } from "../lib/libS03";
import { lifeEventsLenient, lifeEventsShape, physicalStrainLenient } from "../lib/libS04";
import type { LifeEvents, PhysicalStrain } from "../lib/libS04";
import { konteksChatShape } from "../lib/libS05";
import type { KonteksChat } from "../lib/libS05";

import { ambientStrainLenient, healthRecordsLenient, healthRecordsShape, sportsSummaryLenient } from "../lib/libS10";
import type { AmbientStrain, HealthRecords, SportsSummary } from "../lib/libS10";
import { aiGuardrailsLenient, healthRecordRequestShape, monthlyAggregatesLenient } from "../lib/libS11";
import type { AiGuardrails, HealthRecordRequest, MonthlyAggregate } from "../lib/libS11";



import { lifeEventRequestShape } from "../lib/libS17";
import type { LifeEventRequest } from "../lib/libS17";

import { blockedRunTestsShape, clientErrorShape, decodeSyncLogEntries, failedAfterRetryShape, freshnessSettingsShape, liveProbeCheckShape, liveProbeShape, pipelineTestsShape, runSpaceTestsResponse, saveRecordShape, spaceRunShape, storedGateShape } from "../lib/libS19";
import type { BlockedRunTests, ClientErrorEntry, FailedAfterRetry, FreshnessSettings, LiveProbe, PipelineTestsIn, RunRecord, SaveRecord, SpaceRun, StoredGate } from "../lib/libS19";

import { finishRunRecord, readDiagnostics, startRun, writeDiagnostics } from "../lib/libS21";
import { jalankanProbeHidup } from "./liveRuntimeProbe";
import { applySweep, effectiveFreshnessSettings, gerbangTersimpanEfektif } from "../lib/libS22";
import { effectiveKeyInfo } from "../lib/libS23";



export const diagnosticsActions = {
  getDiagnostics: defineAction({
    description: "Mengambil data Diagnostik tersimpan: tes pipeline terakhir (dari history.db via snapshot), run tes Space terakhir, error klien peramban (maks 50), status run yang dipicu dari Space, info kedaluwarsa key efektif, gerbang sinkron terakhir, 20 log sinkron terakhir, pengaturan ambang kesegaran & durasi (Step 0.4), flag gagal-setelah-coba-ulang, hasil gerbang terakhir (termasuk record hilang G01), catatan simpan terverifikasi Step 0.4b (saveRecords, maks 20), ringkasan kelengkapan harian Step 0.5 (completenessSummary dari snapshot terakhir, dihitung pipeline), dan hasil tes run sinkron terakhir yang diblokir gerbang (blockedRunTests, hotfix insiden S01; null bila belum ada). Step 0.5b: lastGate kini memuat status gerbang TIGA nilai dan objek blokir persisten (blocked, D22), dan respons memuat snapshotAsOf (asOf snapshot terakhir, D19). Step 0.6a: respons juga memuat blok config terpusat tersimpan, blok followup, dan status permintaan pengaturan terakhir (settingsRequest); field settings kini adalah ambang kesegaran EFEKTIF (dari config.kesegaran bila config tersimpan, selain itu cermin settings). Membaca Diagnostik juga menjalankan sweep run basi + coba ulang otomatis (run gerbang-blokir tidak di-retry, D22).",
    request: z.object({}),
    response: z.object({
      pipelineTests: pipelineTestsShape.nullable(),
      // SI-29: sumber hasil tes pipeline tersimpan (berkas
      // pendamping tests_payload.json atau blok snapshot).
      pipelineTestsSumber: z.enum(["pendamping", "snapshot"]).nullable(),
      spaceRun: spaceRunShape.nullable(),
      // D186-G: hasil Cek Kesehatan Runtime Space (Hidup) terakhir —
      // ditulis runLiveRuntimeProbe sesudah eksekusi segar; null bila
      // probe belum pernah dipicu. Bukan run suite AG (lihat spaceRun).
      liveProbe: liveProbeShape.nullable(),
      clientErrors: z.array(clientErrorShape),
      runs: z.array(runRecordShape),
      keyInfo: keyInfoShape,
      syncGate: syncGateShape.nullable(),
      syncLog: z.array(syncLogEntryShape),
      settings: freshnessSettingsShape,
      failedAfterRetry: failedAfterRetryShape.nullable(),
      lastGate: storedGateShape.nullable(),
      saveRecords: z.array(saveRecordShape),
      completenessSummary: completenessSummaryShape.nullable(),
      blockedRunTests: blockedRunTestsShape.nullable(),
      // Step 0.5b: asOf snapshot terakhir yang tersimpan (D19).
      snapshotAsOf: z.string().nullable(),
      // Step 0.6a: blok config terpusat & followup tersimpan, dan status
      // permintaan pengaturan terakhir (menunggu/diterapkan/ditolak).
      // `settings` di atas kini adalah ambang EFEKTIF (config-first).
      config: snapshotConfigShape.nullable(),
      followup: followupShape.nullable(),
      settingsRequest: settingsRequestShape.nullable(),
      // Step 0.6b (D27): versi skema kontrak snapshot tersimpan — tampil
      // di "Salin hasil" Diagnostik sebagai "Skema snapshot: v{n}".
      schemaVersion: z.number().nullable(),
      // Step 0.7: kamus endpoints tersimpan + info tipe tak dikenal.
      syncLogEndpoints: z.array(z.string()).nullable(),
      olahragaInfo: olahragaInfoShape.nullable(),
      // Step 0.9 (D36): blok lifeEvents tersimpan + daftar permintaan
      // Jurnal (yang menunggu tampil di Diagnostik).
      lifeEvents: lifeEventsShape.nullable(),
      lifeEventRequests: z.array(lifeEventRequestShape),
      // Step 0.10: blok healthRecords tersimpan + daftar permintaan
      // rekam medis (yang menunggu tampil di Diagnostik, pola Jurnal).
      healthRecords: healthRecordsShape.nullable(),
      healthRecordRequests: z.array(healthRecordRequestShape),
      // Gelombang 5: dua baris keadaan baca-saja (ukuran konteks chat
      // + jumlah pola penghubung) + asOf berkas konteks di samping
      // asOf snapshot (tidak cocok = peringatan terbaca) + nilai
      // tengah waktu jawab 20 pertanyaan terakhir.
      konteksChat: konteksChatShape.nullable(),
      penghubungRingkasan: z.object({ terbit: z.number(), ditahan: z.number() }).nullable(),
      // Gelombang agen ke-10 (D92-G): baris keadaan analisis
      // pasca-olahraga baca-saja (jumlah aktivitas teranalisis +
      // rincian status, penanda pindai terakhir, jumlah peristiwa
      // terindeks, catatan kejujuran blok peristiwa apa adanya).
      analisisKeadaan: z.object({
        jumlahAktivitas: z.number(),
        lengkap: z.number(),
        sebagian: z.number(),
        belumCukup: z.number(),
        hariTerpindaiSampai: z.string().nullable(),
        jumlahPeristiwa: z.number().nullable(),
        catatanKejujuran: z.string().nullable(),
      }).nullable(),
      chatContextAsOf: z.string().nullable(),
      konteksAsOfCocok: z.boolean().nullable(),
      waktuJawab: z.object({
        jumlah: z.number(),
        medianTotalMs: z.number().nullable(),
        medianModelMs: z.number().nullable(),
      }),
    }),
    // Perbaikan pengawas 2026-12-03: applySweep membaca sync_status.json
    // sebagai bukti keadaan pipeline sebelum menandai run basi.
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<{ pipelineTests: PipelineTestsIn | null; pipelineTestsSumber: "pendamping" | "snapshot" | null; spaceRun: SpaceRun | null; liveProbe: LiveProbe | null; clientErrors: ClientErrorEntry[]; runs: RunRecord[]; keyInfo: KeyInfo; syncGate: SyncGate | null; syncLog: SyncLogEntry[]; settings: FreshnessSettings; failedAfterRetry: FailedAfterRetry | null; lastGate: StoredGate | null; saveRecords: SaveRecord[]; completenessSummary: CompletenessSummary | null; blockedRunTests: BlockedRunTests | null; snapshotAsOf: string | null; config: SnapshotConfig | null; followup: FollowupState | null; settingsRequest: SettingsRequest | null; schemaVersion: number | null; syncLogEndpoints: string[] | null; olahragaInfo: OlahragaInfo | null; lifeEvents: LifeEvents | null; lifeEventRequests: LifeEventRequest[]; healthRecords: HealthRecords | null; healthRecordRequests: HealthRecordRequest[]; konteksChat: KonteksChat | null; penghubungRingkasan: { terbit: number; ditahan: number } | null; analisisKeadaan: { jumlahAktivitas: number; lengkap: number; sebagian: number; belumCukup: number; hariTerpindaiSampai: string | null; jumlahPeristiwa: number | null; catatanKejujuran: string | null } | null; chatContextAsOf: string | null; konteksAsOfCocok: boolean | null; waktuJawab: { jumlah: number; medianTotalMs: number | null; medianModelMs: number | null } }> {
      const diag = await applySweep(ctx);
      const db = ctx.db<typeof schema>();
      const metaRow = (await db.select().from(schema.snapshotMeta).limit(1))[0] ?? null;
      // Step 0.7: decoding TRANSPARAN — entri syncLog yang dikembalikan
      // (daftar syncLog DAN yang tertanam di pipelineTests) selalu
      // membawa `endpoints` terurai dari kamus tersimpan; entri v1
      // dikembalikan apa adanya. Simpanan internal tidak berubah.
      const dict = diag.syncLogEndpoints;
      const decodedSyncLog = decodeSyncLogEntries(diag.pipelineTests?.syncLog, dict);
      const decodedPipelineTests: PipelineTestsIn | null = diag.pipelineTests
        ? { ...diag.pipelineTests, syncLog: decodedSyncLog }
        : null;
      return {
        pipelineTests: decodedPipelineTests,
        pipelineTestsSumber: diag.pipelineTestsSumber,
        spaceRun: diag.spaceRun,
        liveProbe: diag.liveProbe,
        clientErrors: diag.clientErrors,
        runs: diag.runs,
        keyInfo: effectiveKeyInfo(diag),
        // Gerbang EFEKTIF — sumber yang sama dengan getDashboard
        // (perbaikan 2026-12-03, gerbangTersimpanEfektif, AG85).
        syncGate: gerbangTersimpanEfektif(diag),
        syncLog: decodedSyncLog,
        settings: effectiveFreshnessSettings(diag),
        failedAfterRetry: diag.failedAfterRetry,
        lastGate: diag.lastGate,
        saveRecords: diag.saveRecords,
        snapshotAsOf: diag.snapshotAsOf,
        config: diag.snapshotConfig,
        followup: diag.snapshotFollowup,
        settingsRequest: diag.settingsRequest,
        // Ringkasan tersimpan dari snapshot terakhir; payload tes pipeline
        // membawa salinan yang sama dan dipakai sebagai cadangan.
        completenessSummary: diag.completenessSummary ?? diag.pipelineTests?.completenessSummary ?? null,
        // Hotfix insiden S01: hasil tes run diblokir tersimpan (atau null).
        blockedRunTests: diag.blockedRunTests,
        schemaVersion: metaRow?.schemaVersion ?? null,
        syncLogEndpoints: diag.syncLogEndpoints,
        olahragaInfo: diag.olahragaInfo,
        lifeEvents: diag.lifeEvents,
        lifeEventRequests: diag.lifeEventRequests,
        healthRecords: diag.healthRecords,
        healthRecordRequests: diag.healthRecordRequests,
        // Gelombang 5: keadaan konteks chat & waktu jawab.
        konteksChat: diag.konteksChat,
        penghubungRingkasan: diag.penghubungKejadian
          ? { terbit: diag.penghubungKejadian.jumlahTerbit ?? diag.penghubungKejadian.pola.length, ditahan: diag.penghubungKejadian.jumlahDitahan ?? 0 }
          : null,
        // Gelombang agen ke-10 (D92-G): keadaan analisis pasca-olahraga
        // dari blok tersimpan (null selama snapshot belum membawanya).
        analisisKeadaan: diag.analisisPascaOlahraga?.ringkasan?.jumlahAktivitas != null
          ? {
              jumlahAktivitas: diag.analisisPascaOlahraga.ringkasan.jumlahAktivitas,
              lengkap: diag.analisisPascaOlahraga.ringkasan.lengkap ?? 0,
              sebagian: diag.analisisPascaOlahraga.ringkasan.sebagian ?? 0,
              belumCukup: diag.analisisPascaOlahraga.ringkasan.belumCukup ?? 0,
              hariTerpindaiSampai: diag.analisisPascaOlahraga.penanda?.hariTerpindaiSampai ?? null,
              jumlahPeristiwa: diag.analisisPascaOlahraga.peristiwa?.jumlahTotal ?? null,
              catatanKejujuran: diag.analisisPascaOlahraga.peristiwa?.catatanKejujuran ?? null,
            }
          : null,
        chatContextAsOf: diag.chatContextAsOf,
        konteksAsOfCocok: diag.chatContextAsOf != null && diag.snapshotAsOf != null
          ? diag.chatContextAsOf === diag.snapshotAsOf
          : null,
        waktuJawab: (() => {
          const terakhir = diag.answerTimings.slice(-20);
          const median = (vals: number[]): number | null => {
            if (!vals.length) return null;
            const urut = [...vals].sort((a, b) => a - b);
            const tengah = Math.floor(urut.length / 2);
            return urut.length % 2 === 1 ? (urut[tengah] ?? null) : Math.round(((urut[tengah - 1] ?? 0) + (urut[tengah] ?? 0)) / 2);
          };
          return {
            jumlah: terakhir.length,
            medianTotalMs: median(terakhir.map((t) => t.tahapMs.totalSampaiTampil)),
            medianModelMs: median(terakhir.map((t) => t.tahapMs.tungguModel)),
          };
        })(),
      };
    },
  }),

  reportClientError: defineAction({
    description: "Mencatat satu error JavaScript dari peramban klien (window.onerror / unhandledrejection) ke Diagnostik; hanya 50 error terakhir yang disimpan.",
    request: z.object({
      message: z.string().trim().min(1, "Pesan error tidak boleh kosong").max(1000, "Pesan error terlalu panjang"),
      source: z.string().trim().max(300).optional(),
    }),
    response: z.object({ ok: z.literal(true), stored: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; stored: number }> {
      const entry: ClientErrorEntry = {
        at: new Date().toISOString(),
        message: args.message,
        source: args.source ?? "window.onerror",
      };
      const current = await readDiagnostics(ctx);
      const next = [entry, ...current.clientErrors].slice(0, 50);
      await writeDiagnostics(ctx, { clientErrors: next });
      return { ok: true, stored: next.length };
    },
  }),

  savePipelineTests: defineAction({
    description: "Menyimpan hasil tests_pipeline.py terbaru ke Diagnostik (dipanggil oleh agen yang menjalankan ulang tes pipeline); runId opsional menandai run pemicunya selesai.",
    request: z.object({ pipelineTests: pipelineTestsShape, runId: z.string().optional() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await writeDiagnostics(ctx, {
        pipelineTests: args.pipelineTests,
        ...(args.pipelineTests.completenessSummary !== undefined ? { completenessSummary: args.pipelineTests.completenessSummary } : {}),
      });
      if (args.runId) {
        await finishRunRecord(ctx, args.runId, "selesai", `Hasil tes pipeline tersimpan (ranAt ${args.pipelineTests.ranAt}).`);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  savePipelineTestsByRef: defineAction({
    description: "Jalur referensi untuk hasil tes pipeline (Step 0.4b): membaca sendiri ~/workspace/garmin_base_graph/snapshot.json lewat fungsi privileged dan menyimpan HANYA objek pipelineTests dari berkas itu — agen tidak menyalin isi payload apa pun. runId opsional menandai run pemicunya selesai/gagal.",
    request: z.object({ runId: z.string().optional() }),
    response: z.object({ ok: z.boolean(), ranAt: z.string().nullable(), reason: z.string().nullable() }),
    privileged: [privileged.readGarminFile],
    async handler(ctx, args): Promise<{ ok: boolean; ranAt: string | null; reason: string | null }> {
      const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "snapshot" });
      if (!read.ok || read.content == null) {
        const reason = `berkas snapshot tidak terbaca (${read.error ?? "error tidak diketahui"})`;
        if (args.runId) await finishRunRecord(ctx, args.runId, "gagal", reason);
        return { ok: false, ranAt: null, reason };
      }
      let pipelineTests: PipelineTestsIn | null = null;
      let fileConfig: SnapshotConfig | null = null;
      let fileFollowup: FollowupState | null = null;
      let fileEndpoints: string[] | null = null;
      let fileOlahraga: OlahragaInfo | null = null;
      let fileBaselines: Baselines | null = null;
      let fileLifeEvents: LifeEvents | null = null;
      let filePhysicalStrain: PhysicalStrain | null = null;
      let fileAmbientStrain: AmbientStrain | null = null;
      let fileSportsSummary: SportsSummary | null = null;
      let fileHealthRecords: HealthRecords | null = null;
      let fileMonthlyAggregates: MonthlyAggregate[] | null = null;
      let fileAiGuardrails: AiGuardrails | null = null;
      let fileDailyCompact: string | null = null;
      try {
        const raw = JSON.parse(read.content) as { pipelineTests?: unknown; config?: unknown; followup?: unknown; syncLogEndpoints?: unknown; olahragaInfo?: unknown; baselines?: unknown; lifeEvents?: unknown; physicalStrainNeuralRecovery?: unknown; ambientStrain?: unknown; sportsSummary7d?: unknown; healthRecords?: unknown; monthlyAggregates?: unknown; aiGuardrails?: unknown; dailyHistoryCompact?: unknown };
        const p = pipelineTestsShape.safeParse(raw.pipelineTests);
        if (p.success) pipelineTests = p.data;
        // Step 0.6a: berkas yang sama juga membawa blok config/followup
        // terbaru (mis. sesudah perintah kelengkapan/kalibrasi menulis
        // ulang snapshot) — segarkan simpanan blok itu sekalian.
        const pc = snapshotConfigLenient.safeParse(raw.config);
        if (pc.success) fileConfig = pc.data;
        const pf = followupLenient.safeParse(raw.followup);
        if (pf.success) fileFollowup = pf.data;
        // Step 0.7: kamus endpoints + olahragaInfo tingkat berkas yang
        // sama (cadangan: di dalam objek pipelineTests bila di sanalah
        // pipeline menaruhnya) — segarkan simpanan sekalian agar decoding
        // syncLog payload tes (yang juga memakai endpointIdx) bekerja.
        const pe = z.array(z.string()).safeParse(raw.syncLogEndpoints);
        if (pe.success) fileEndpoints = pe.data;
        const po = olahragaInfoLenient.safeParse(raw.olahragaInfo);
        if (po.success) fileOlahraga = po.data;
        // Step 0.8 (D32): blok baselines tingkat berkas yang sama —
        // segarkan simpanan sekalian (pola config/followup/olahragaInfo).
        const pb = baselinesLenient.safeParse(raw.baselines);
        if (pb.success) fileBaselines = pb.data;
        // Step 0.9 (D36): blok lifeEvents tingkat berkas yang sama —
        // segarkan simpanan sekalian (pola baselines).
        const pl = lifeEventsLenient.safeParse(raw.lifeEvents);
        if (pl.success) fileLifeEvents = pl.data;
        // Step 0.9b: dua blok v5 tingkat berkas yang sama — segarkan
        // simpanan sekalian (pola lifeEvents).
        const pps = physicalStrainLenient.safeParse(raw.physicalStrainNeuralRecovery);
        if (pps.success) filePhysicalStrain = pps.data;
        const pam = ambientStrainLenient.safeParse(raw.ambientStrain);
        if (pam.success) fileAmbientStrain = pam.data;
        // Step v1.0: blok sportsSummary7d tingkat berkas yang sama —
        // segarkan simpanan sekalian (pola ambientStrain).
        const psp = sportsSummaryLenient.safeParse(raw.sportsSummary7d);
        if (psp.success) fileSportsSummary = psp.data;
        // Step 0.10: tiga blok v7 tingkat berkas yang sama — segarkan
        // simpanan sekalian (pola sportsSummary).
        const phr = healthRecordsLenient.safeParse(raw.healthRecords);
        if (phr.success) fileHealthRecords = phr.data;
        const pma = monthlyAggregatesLenient.safeParse(raw.monthlyAggregates);
        if (pma.success) fileMonthlyAggregates = pma.data;
        const pag = aiGuardrailsLenient.safeParse(raw.aiGuardrails);
        if (pag.success) fileAiGuardrails = pag.data;
        // Patch v0.10.2: indeks harian padat tingkat berkas yang sama —
        // segarkan simpanan sekalian (pola blok v7).
        if (typeof raw.dailyHistoryCompact === "string") fileDailyCompact = raw.dailyHistoryCompact;
        if (fileEndpoints == null || fileOlahraga == null) {
          const ptRaw = (raw.pipelineTests ?? {}) as { syncLogEndpoints?: unknown; olahragaInfo?: unknown };
          if (fileEndpoints == null) {
            const pe2 = z.array(z.string()).safeParse(ptRaw.syncLogEndpoints);
            if (pe2.success) fileEndpoints = pe2.data;
          }
          if (fileOlahraga == null) {
            const po2 = olahragaInfoLenient.safeParse(ptRaw.olahragaInfo);
            if (po2.success) fileOlahraga = po2.data;
          }
        }
      } catch {
        pipelineTests = null;
      }
      if (!pipelineTests) {
        const reason = "objek pipelineTests tidak ditemukan atau tidak valid di snapshot.json";
        if (args.runId) await finishRunRecord(ctx, args.runId, "gagal", reason);
        return { ok: false, ranAt: null, reason };
      }
      await writeDiagnostics(ctx, {
        pipelineTests,
        // SI-29: jalur ini membaca blok tertanam snapshot — sumber
        // hasil tes kembali "snapshot" sampai simpan snapshot
        // berikutnya menimpanya dari berkas pendamping.
        pipelineTestsSumber: "snapshot",
        ...(pipelineTests.completenessSummary !== undefined ? { completenessSummary: pipelineTests.completenessSummary } : {}),
        ...(fileConfig ? { snapshotConfig: fileConfig } : {}),
        ...(fileFollowup ? { snapshotFollowup: fileFollowup } : {}),
        ...(fileEndpoints ? { syncLogEndpoints: fileEndpoints } : {}),
        ...(fileOlahraga ? { olahragaInfo: fileOlahraga } : {}),
        ...(fileBaselines ? { baselines: fileBaselines } : {}),
        ...(fileLifeEvents ? { lifeEvents: fileLifeEvents } : {}),
        ...(filePhysicalStrain ? { physicalStrain: filePhysicalStrain } : {}),
        ...(fileAmbientStrain ? { ambientStrain: fileAmbientStrain } : {}),
        ...(fileSportsSummary ? { sportsSummary: fileSportsSummary } : {}),
        ...(fileHealthRecords ? { healthRecords: fileHealthRecords } : {}),
        ...(fileMonthlyAggregates ? { monthlyAggregates: fileMonthlyAggregates } : {}),
        ...(fileAiGuardrails ? { aiGuardrails: fileAiGuardrails } : {}),
        ...(fileDailyCompact != null ? { dailyHistoryCompact: fileDailyCompact } : {}),
      });
      if (args.runId) {
        await finishRunRecord(ctx, args.runId, "selesai", `Hasil tes pipeline tersimpan (ranAt ${pipelineTests.ranAt}).`);
      }
      ctx.invalidateQueries();
      return { ok: true, ranAt: pipelineTests.ranAt, reason: null };
    },
  }),

  rerunPipelineTests: defineAction({
    description: "Meminta agen menjalankan ulang tests_pipeline.py saja (tanpa menarik data Garmin baru) lalu menyimpan hasilnya via savePipelineTestsByRef (action membaca snapshot.json sendiri, Step 0.4b); run-nya tercatat di Diagnostik dan wajib berakhir selesai/gagal (tes S04).",
    request: z.object({}),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx) {
      const run = await startRun(ctx, "rerun", "Jalankan ulang tes pipeline");
      const res = await ctx.agent.spawnTask(
        [
          "Jalankan ulang TES PIPELINE Garmin untuk Space gayuh-biolab-graph. Tugas ini HANYA menjalankan tes — jangan menarik data baru.",
          "Langkah persis:",
          "1. Jalankan: python3 ~/workspace/garmin_base_graph/tests_pipeline.py --write-snapshot — script ini membaca database historis ~/workspace/garmin_base_graph/history.db lewat fungsi pipeline yang sama dan menulis hasil tes ke field pipelineTests di ~/workspace/garmin_base_graph/snapshot.json. Jangan pernah meminta, menampilkan, atau menyimpan API key/token di mana pun.",
          "2. DILARANG menjalankan backfill_history.py, build_snapshot.py, atau sync.py, dan dilarang memanggil saveSnapshotByRef atau seedInitialSnapshot — tidak ada data baru yang boleh disimpan pada tugas ini.",
          `3. Panggil action savePipelineTestsByRef milik Space ini dengan runId persis "${run.id}" — action itu membaca SENDIRI file ~/workspace/garmin_base_graph/snapshot.json dan mengambil objek pipelineTests dari berkasnya. Kamu TIDAK perlu (dan tidak boleh) menyalin isi snapshot.json atau objek pipelineTests ke dalam panggilan action mana pun (jalur referensi Step 0.4b).`,
          `Jika script gagal (exit code bukan 0 atau error), JANGAN panggil savePipelineTestsByRef; panggil action finishRun dengan runId persis "${run.id}", status "gagal", dan message berisi alasan kegagalannya dalam Bahasa Indonesia, lalu laporkan apa adanya. Run ini tidak boleh berakhir tanpa kabar.`,
        ].join("\n"),
        { expectsAction: "savePipelineTestsByRef", dedupeKey: `garmin-pipeline-tests-rerun-${run.id}` },
      );
      if (!res.ok) {
        await finishRunRecord(ctx, run.id, "gagal", "Agen tes pipeline tidak bisa dimulai saat ini. Hasil terakhir tetap ditampilkan.");
        return { started: false, taskId: null, runId: run.id, message: "Tes pipeline tidak bisa dimulai saat ini. Hasil terakhir tetap ditampilkan." };
      }
      return { started: true, taskId: res.taskId, runId: run.id, message: "Tes pipeline dijalankan ulang — status run tampil di Diagnostik sampai selesai atau gagal (maks ±10 menit)." };
    },
  }),

  runSpaceTests: defineAction({
    description: "D186-G — HANYA membaca arsip run tes Space terakhir (BUKAN pemicu: action ini tidak menjalankan suite apa pun; hasil segar kini dari action runLiveRuntimeProbe). Isi arsipnya: konsistensi Space terhadap history.db pada rentang yang sama (R03 agregat, R04 rekor, R05 konsistensi antar-lapisan: hari pertama/jumlah hari/jumlah aktivitas layers Space vs historyRange payload pipeline — fakta 1 Okt dijaga R05 pipeline, bukan Space, R07 digest 14 hari, R08 jendela baris), fakta acuan R01/R02 selama masih di jendela 14 hari (di luar jendela: SKIP), R06 payload valid + 0 error klien 24 jam, keamanan kredensial K01 (termasuk log sinkron & pesan run), kedaluwarsa key K02, status run tes pipeline S04, smoke test AI A01, tes kesegaran Step 0.4 (F01 aturan judul kartu, F02 simulasi badge merah + sinkron dibuka + penahanan blokir D22, F03 single-flight, F04/F05 zona waktu aktivitas, F06 pemicu otomatis di log, F07 simulasi coba ulang sweep), tes jalur simpan aman Step 0.4b (P01 hash diterima = hash pipeline, P02 payload diubah satu angka ditolak & snapshot lama tetap, P03 ukuran payload & durasi langkah simpan pada catatan simpan sukses terakhir tercatat, WARN bila > 2 MB (perbaikan 2026-12-03: acuan catatan sukses seperti P01/P04 — percobaan ditolak pra-baca mencatat payloadBytes 0 oleh desain dan tidak lagi membuat P03 FAIL), P04 syncId tidak sama dengan sync_status.json ditolak & snapshot lama tetap, P05 action simpan lama saveSnapshot sudah tidak terdaftar), tes kelengkapan Step 0.5 v2.3 (C04 status kelengkapan malam & siang tersimpan di Space sama dengan completenessDigest history.db untuk 14 hari terakhir; SKIP selama snapshot belum membawa data kelengkapan v2.3), dan tes ketahanan Step 0.5b (W11 konteks AI memuat asOf/status gerbang/umur data dan kalimat instruksi wajib keterlambatan hanya pada keadaan basi/blokir — deterministik tanpa model; W07b fencing D24: run sweep-gagal ditolak saveSnapshotByRef sungguhan dengan snapshot utuh, run aktif normal tetap bisa menyimpan, dan semua record sintetis tes — run, saveRecord, perubahan lastGate/stempel — dipulihkan persis ke keadaan sebelum tes sesudahnya (Step 0.5c); W27 finalitas & BERJALAN saat tampil (D21/B3): fixture fungsi murni displayCompletenessStatuses membuktikan tanggal lampau berflag berjalan tidak dirender BERJALAN, tanggal hari-ini-klien berflag berjalan dirender BERJALAN, flag false tidak pernah BERJALAN, dan daftar tanggal SEMENTARA konteks AI terbangun dari field finality payload), dan tes konfigurasi Step 0.6a (T02 label stres dari config tersimpan/fallback: 28 → Low, 9 → Rest, dan label baris 27 Nov terhitung Low; T03 label mengikuti config bukan hardcoded: fixture Low 26–60 membuat 55 berlabel Low sementara standar memberi Medium, dan batas 0/25/26/50/51/75/76/100 standar menghasilkan Rest/Rest/Low/Low/Medium/Medium/High/High; T04 simulasi Pengaturan: prepareSettingsCliPlan dari fixture versi 5 menghasilkan daftar --set yang benar + expectedVersion 5, reset aman tanpa perubahan kelengkapan, dan versi dasar basi terdeteksi), dan tes tampilan Step 0.6b (AG01 grafik HR sumbu waktu WIB: hrChartData mempertahankan titik jeda hr null, tick fmtMenitKeJam 180 menit, label tooltip dari field t; AG02 glanceCardKeys tepat 7 kartu tanpa trainingReadiness; AG03 kartu Stres dari config: stressAvg 16 + qualifier UNKNOWN → Rest + warna emerald, 28 → Low, avg null + BALANCED → label kualifier, fixture breakdown [46,4,12,11,27] legenda 5 segmen total 100; AG09 activitiesToday filter tanggal ketat multi-aktivitas; AG10 stepsGoalText di bawah target tanpa 'terlampaui' + null → '—'; AG11 trendDots tepat 14 entri berlabel lengkap dengan warna status M/S; AG12 decideStaleRun segar/R1 25 jam/sukses kemarin malam TIDAK stale (aturan jadwal R2 dihapus — salinan tanpa jadwal otomatis)/null), dan tes tampilan Step 0.7 (AG01 diperluas: hrAxisTicks 9 tick dengan m=1440 berlabel '24:00' + HR_CARD_SPAN = 2; AG13 kartu aktivitas adaptif per kategori: tenis/raket tanpa jarak/pace/kecepatan walau distanceMeters terisi + durasi/hrMaks/jamSelesai, lari memuat jarak + pace turunan, bersepeda memuat kecepatan bukan pace, entri pra-0.7 fallback lama; AG14 lencana outlier HR: hrOutlier=true → teks menyebut batas 200, false/null → null; AG15 decoding kamus endpoints syncLog: endpointIdx [0,2] + kamus [a,b,c] → [a,c], entri v1 utuh, indeks di luar kamus aman), dan tes tampilan Step 0.8 (AG01 diperluas: hrAxisProps interval 0 + minTickGap 0 + margin kanan 12 dan tick 1260 berlabel '21:00'; AG13 diperluas D34: kartu tenis tanpa field elevasi walau elevationGain terisi + detailShowsElevation raket false/lari true/null false; AG16 judul kartu Body Battery persis 'Body Battery' + kelas badge sementara memuat shrink-0 & whitespace-nowrap; AG17 label 'Normal untukmu' dari fixture baselines: aktif memuat rentang format Indonesia + posisi, kalibrasi memuat teks kalibrasi tanpa rentang, posisi harian & konteks AI terbangun, dan validator snapshotFileShape menerima schemaVersion 1/2/3 dengan blok baselines v3 ter-parse), dan tes Step 0.9 (AG18 pil semantik + bullet gauge: nadaWarna positif/netral/perhatian → kelas emerald/slate/amber, titik gauge persis posisiPersen, kalibrasi menyembunyikan pil/gauge, metrik gaya v3 tanpa field semantik → kosong, dan validator menerima schemaVersion 4 dengan baselines v4 + lifeEvents ter-parse; AG19 kartu Tidur: durasi jam-menit angka utama, skor Garmin sekunder, teks selisihTarget tampil; AG20 kartu HRV dua baris berlabel berbeda 'Semalam (dibanding kebiasaan 28 hari)' vs 'Tren 7 hari Garmin' dengan data masing-masing; J01 alur permintaan Jurnal: prepareLifeEventRequest + handler markLifeEventRequest sungguhan menyimpan permintaan menunggu yang utuh, perasaan_pagi di luar 1–5 ditolak, default preset sakit kecualikanBaseline = true, dan daftar permintaan dipulihkan persis sesudah tes; J02 penanda Jurnal: tanggal event & tanggal dikecualikan menghasilkan penanda yang benar, dan buildAiLifeEventsContext memuat event + tanggal dikecualikan + arahan penjelas anomali, null bila jurnal kosong/absen), dan tes Step 0.9b (AG21 kartu Physical Strain: definisi 4 kuadran berwarna persis, hanya hari valid terplot tanpa titik (0,0) rekaan, titik hari ini r 4,5 bercincin warna kuadran dengan label '30 Nov', opacity historis bertingkat 0,30–0,75, aturan label anti-tabrakan bawah/atas, bar metadata tanpa segmen 'Sleep Debt' (R3, keputusan user 2026-12-02), teks AI PRESCRIPTION utuh, tanpa penanda modal/CTA, blok absen → view null), dan tes Step v1.0 (AG18 diperbarui ke BaselineRangeBar: posisi pita/median/titik dari field skala fixture v6, kalibrasi menyembunyikan batang, metrik tanpa field skala → kosong; AG21 diperbarui (R3 Gelombang 2 + bahasa awam, keputusan user 2026-12-02): bar metadata strain TANPA segmen 'Sleep Debt' dan tanpa singkatan 'ACWR' — hanya kuadran + 'Beban latihan'; angka hutang tidur tunggal di dashboard = hutang F03 yang menumpuk dan berkurang perlahan; AG22 DITULIS ULANG TOTAL Gelombang 3 (SPEC_UI_GELOMBANG3): kartu 'Beban di luar olahraga' dari blok cara-baru-1 — judul persis, grid 7 hari × 3 blok (21 sel, blok malam BUKAN baris grid), mode ringkas dari ringkasanTarget persis (statusLabel + teksCakupan verbatim), warna ringan/sedang/berat + abu tidak_diketahui + putus-putus kemungkinan_tidak_dipakai, detail sel persis ('Belum cukup teramati untuk dinilai.' / 'Kemungkinan jam tidak dipakai pada bagian ini.' / baris teramati), blok Malam pola pakai + baris dugaan '3 jam 2 menit', TANPA kata 'Ambient Strain'/'stres'/angka penurunan baterai di model kartu; AG23 DITULIS ULANG Gelombang 3+5: validator menerima ambientStrain cara-baru-1 (versi wajib) dan bentuk lama ter-parse menjadi null, blok konteksChat + penghubungKejadian ter-parse, berkas konteks chat tersimpan & terbaca kembali utuh lalu dipulihkan, konteks AI Beban memakai nama baru tanpa 'Ambient Strain'; AG24 view-model SportsSummary7dCard: total sesi/durasi '4j 5m'/jarak '12,34 km', chip '2× Lari • Sen, Kam', urutan sesi = urutan payload, lebar zona HR menjumlah ±100 dan null menyembunyikan bar, terlipat default dengan AI INSIGHT terlihat; AG25 model cangkang: dock navigasi tepat 5 item berikon Lucide bernama dengan kelas aktif gelap persis brief (tanpa emoji), baris status sync terlipat default dengan pemetaan titik emerald/amber/rose dan teks dari catatan gerbang tersimpan 'Sinkron manual terakhir: Rabu 2 Desember 2026, 09.02 WIB · LULUS DENGAN PERINGATAN' (paket status sinkron 2026-12-02), view-model Diagnostik (banner hitungan, Perlu Perhatian hanya WARN/FAIL, 4 akordeon terlipat default); AG26 pil Rincian Harian: labelMakna/nadaWarna → kelas kapsul emerald/slate/amber dengan fallback teks posisi), dan tes Hotfix v1.0.1 + Step 0.10 (AG18/AG20 fixture label HRV tinggi kini 'Pemulihan optimal' dari config; AG22 versi deltaHR v7 digantikan model Gelombang 3 di atas (deltaHR/deltaBB tidak ada lagi di data); AG23 validator schemaVersion 7 (healthRecords + monthlyAggregates + aiGuardrails) tetap berlaku; cakupan ambient digantikan tulisan ulang Gelombang 3+5 di atas; AG24 diperbarui: chip ringkasan olahraga dari NAMA AKTIVITAS ASLI + hari ('Banyumas Running • Jum', 'Tennis • Sel') dengan aturan '+N lainnya' bila sesi > 4; AG25 diperluas: branding artefak 'Gayuh BioLab' + header 'Gayuh Tri Personal Health Space' & pil 'Garmin API' kelas persis brief, urutan dashboard dengan Grafik Tren di antara Insight dan Tren Bulanan, model Tren hanya 7H/14H default 14H + judul dinamis + rata-rata jendela per grafik; AG26 DITULIS ULANG: sel Tanggal Rincian 2 baris (tanggal tebal + '● M ● S' + badge mini sementara hanya saat SEMENTARA) dan sel metrik nilai + satu titik color-coded nadaWarna dengan labelMakna di title; AG27 rekam medis: prepareHealthRecordRequest + handler markHealthRecordRequest sungguhan menolak confirmed=false & records kosong, menerima draf terkonfirmasi sebagai permintaan menunggu, hapus lewat type 'hapus', parser teks lab deterministik, chip flag berwarna, model panel tanpa emoji; AG28 konteks AI 2-lapis: monthlyAggregates + aiGuardrails (ambang insufficient_sample, tanggal sakit dikecualikan, perancu) masuk konteks, rekam medis kosong → kalimat larangan mengarang angka lab, rekam medis ada → nilai MCU persis dikutip + daftar luar rujukan, tiga blok v7 tersimpan & pulih persis; W07b diperluas memulihkan tiga blok v7 + permintaan rekam medis), dan tes Patch v0.10.1 (AG29 konteks chat ramping buildAiChatContext < 30 KB & jauh lebih kecil dari snapshot utuh, memuat blok inti & jurnal tersaring 14 hari, tanpa pipelineTests/seri intraday, aiGuardrails hanya mode normal; AG30 instruksi mode normal: prinsip persona natural pipeline/fallback + kalimat pertama + larangan jargon + pagar longgar min 2 hari + izin eksplorasi eksternal; AG31 isolasi deep-path medis: kata kunci pipeline/fallback mengaktifkan segmen ketat, non-medis tidak pernah, rekam medis kosong memuat larangan lab; AG32 mode Unhinged: model pil Zap kelas OFF/ON persis + label status persis tanpa emoji, instruksi fun/witty + eksternal BEBAS, kalimat batas keras di kedua mode, temperature TIDAK terekspos runtime (exposed false), sub-blok guardrails v0.10.1 lolos parse & bentuk lama tetap terbaca), dan tes Patch v0.10.2 (AG29 diperbarui ke konteks v2: dailyHistoryCompact verbatim < 25 KB & rasio > 10×; AG30 guardrail Default minimalis menggantikan pagar longgar; AG31 deep-path minimalis hanya aturan klinis tunggal; AG33 detektor kausalitas extractQueryEvidence: resolusi tanggal ekstrem via tanggal ekstrem monthlyAggregates / pindai tabel, jendela H-3..H+1, 5 pemicu H-2..Hari-H, timeline3d 3 entri, matchedEvidence < 1,5 KB & key pertama konteks, durasi terukur < 5 ms; AG34 tanggal ekstrem monthlyAggregates konsisten dengan pindai tabel padat & terbawa konteks; AG35 riwayat chat 20 pesan + prompt sistem < 350 kata + tanpa string query_history di pembangun chat; AG36 Direct Gemini: kunci hanya localStorage & payload pengaturan server bersih, pembangun permintaan URL model bawaan/header/tools/suhu/thinkingConfig saklar persis, parser SSE, fallback senyap, cache sesi FIFO 20, model kartu bukti tanpa emoji; AG37 Patch v0.10.2b multi-model & saklar berpikir: preset persis + bawaan gemini-4-hydrogen + custom masuk URL, base URL bawaan & komposisi URL, tools hilang bila pencarian web mati, level berpikir bawaan medium + kontrol Low|Med|High + Unhinged menyala → low, pemetaan thinkingConfig per seri gemini-4/gemini-3/custom, kunci cache berubah per model/level, tangga kompatibilitas HTTP 400 dengan fetch rekaan, tanpa emoji), dan tes v0.10.2c (AG38 penanda jalur & asal jawaban: model penanda jalur persisten bar kontrol Tanya AI/lencana Pengaturan, komposisi & label origin direct:<modelId>/bawaan, handler saveDirectChatExchange sungguhan menyimpan origin & getChatHistory membacanya kembali dengan baris uji dibersihkan, cache sesi membawa origin, teks pemberitahuan fallback persis, tanpa emoji), dan tes Gelombang 2 (AG39 strip Wawasan Hari Ini: hanya item tampil=true dalam urutan pipeline, satu bahasa warna tingkat lime/amber/rose dengan teks chip persis, kartu skenario berbadai putus-putus + label verbatim 'Skenario hitungan, bukan ramalan', blok null → strip kosong, validator lenient blok wawasanAtAGlance) dan tes bahasa awam + tampilan ramping (AG39 diperluas, mandat user 2026-12-02: ringkasan/saran bebas jargon 'saldo model'/'(z …)'/'SD'/'median', sorotan angka kunci dari angkaKunci, ringkasPendek utuh ≤ 95 karakter, dasarAwam memetakan jalur blok teknis ke kalimat sumber awam; putaran penyelesaian mandat yang sama: label Rekor 'Resting HR terendah/tertinggi' tampil 'Detak jantung istirahat terendah/tertinggi' lewat parafrase tampilan, label kuadran terkunci Primed/Mechanical Fatigue/Neural Drag/Redline TIDAK diganti nama tetapi diberi padanan awam dalam kurung pada teks bebas + legenda arti status di kartu strain); dan tes Gelombang 4+5 (AG39 diperluas: chip tingkat baru 'sedang dipantau' kuning lembut berbeda dari 'perhatian' + konteksRentang skenario 'berkisar 36–109 jam' dari angkaKunci.rentangHutangJam; AG40 pemeriksa angka port TS setara cek_angka.py: koreksi deterministik langkah 15.000 → 11.202 & Body Battery 80 → 5 pada contoh kerja LAPORAN Gelombang 5, klaim lab diblokir 'belum tercatat' saat healthRecords kosong, klaim rekor melenceng diblokir, angka tak tertelusur berlabel '(tidak dapat dipastikan dari data)', gagal-tertutup menahan draf berangka; AG41 konteks chat padat: assembleAiChat memakai chat_context tersimpan (sumberKonteks 'chat_context', tanpa pipelineTests/activityDetails), catatan waktu v1 tanpa teks pertanyaan/jawaban, jejakBaris dibangun kembali dari jejakJson tersimpan; AG42 perute jembatan Lapisan 3 diperluas: 'tahun ini' → --range awal tahun, 'bulan lalu' → --month bulan sebelumnya, 'bandingkan' → --banding, 'kapan terakhir' → --range metrik, tren → --tren, rekor → --records, terbaik/terburuk → --best/--worst), dan tes Gelombang agen ke-10 (AG43 analisis sesudah olahraga status lengkap: fixture tenis 24 Nov 2026 id 25185348757 — narasi verbatim, label intensitas 'lebih berat dari biasanya' + konteks sejenis, fakta malam tidur 2,1 jam & HRV 44, zona 55,5% + catatan kejujuran zona, kutipan pola dengan tanggal format lokal (overhaul 2026-12-02), validator menerima blok analisisPascaOlahraga & snapshot lama tanpa blok, entri absen → bagian tidak tampil; AG44 kejujuran status sebagian: fixture tenis 1 Des 2026 id 25257984034 — alasanStatus 'Data malam sesudahnya belum tercatat.' terlihat apa adanya, malamBerikut/esokHari null tidak dirender sebagai angka, status belumCukup → kalimat jujur persis spek; AG45 baris keadaan analisis Diagnostik: '32 aktivitas sudah dianalisis: 31 lengkap, 1 sebagian', pindai sampai 1 Des 2026, 49 peristiwa terindeks, catatan kejujuran apa adanya, keadaan tersimpan konsisten dengan blok tersimpan & tes pipeline tampil apa adanya), dan tes paket status sinkron + perbaikan tampilan 2026-12-02 (AG46 satu sumber status sinkron: header & Diagnostik dari syncGateStatusView yang sama — syncId #53 & jam 'Rabu 2 Desember 2026, 09.02 WIB' identik, pemicu manual, tanpa kata 'cron'/'tertinggal'/'otomatis' pada status, gerbang blokir → 'GAGAL'; AG47 kartu Tren Bulanan dari blok kanonis monthlyAggregates TERSIMPAN: 0 sel '—' dari nilai kanonis, hari tercatat = daysValid, Des 2026 3 hari (diperbarui dari 2 pada rekonsiliasi #61), tanpa baris Body Battery Maks, nilai acuan Okt 2026 persis; AG48 saklar Tren 7/14: trenStatsView dari irisan trenWindow yang sama — statistik footer 7 hari (rata-rata 11.000/total 77.000) berbeda dari 14 hari (7.500/105.000) untuk semua metrik dan kembali ke 14 hari memulihkannya persis; AG49 pemeriksa angka selaras cek_angka.py D95-G: kata kunci 'beban aktivitas'/'beban sesi'/'beban olahraga' → beban_aktivitas, kolom BEBAN analisisOlahraga konteks chat terindeks per tanggal — klaim beban 200 dikoreksi ke 129,1, klaim benar lolos), dan tes sapuan penjelasan jargon 2026-12-02 (AG50 glosarium 'Arti istilah': ≥5 kelompok tema & ≥25 istilah dengan 18 istilah inti lengkap, setiap arti 1–2 kalimat bahasa awam tanpa jargon tak terjelaskan, label terkunci — judul kartu Body Battery, label skenario, judul F01 — tetap verbatim), dan tes Gelombang Cuaca + Kartu Harian 2026-12-02 (AG51 kartu 'Hari ini sebaiknya bagaimana': tampil di Dashboard dari blok kartuHarian, baris pagi yang dirender == len(blok.pagi) & <= 3 dengan plafon keras walau blok membawa 5, sorotan angka kunci dari angkaKunci (tidur 1,15 · beban 166,4), validator menerima blok & snapshot lama tanpanya, keadaan tersimpan konsisten + Diagnostik 141 tes pipeline tersimpan snapshot #57 (139 PASS + C03 & T58 FAIL apa adanya; nilai acuan diperbarui pada rekonsiliasi 2026-12-03); AG52 label sumber: setiap baris pagi + item sore memuat label persis salah satu dari dua label sah blok, sore objek tunggal terpisah dengan target tidur 22:32 & kopi terakhir 16:32; AG53 keadaan kosong jujur: fixture pagiKosong=true menampilkan alasanPagiKosong apa adanya & nol baris pagi walau blok membawa daftar, blok asli tanpa baris karangan di luar blok; AG54 konteks cuaca: status konteks-literatur → teks cuaca hanya di expander berlabel literatur + atribusi Open-Meteo ERA5 persis blok, tidak ada baris pagi 'dari datamu' bertema cuaca, dan status dibaca dari blok — fixture pola-personal menjadikan pola baris berlabel 'dari datamu'), dan tes overhaul Glassmorphism + Dark Mode (OLED) 2026-12-02 (AG55 tema terkunci: token OLED #000000 + pendar gradien kalem 8 lapis harmonis & kaca kartu 0,55/pekat 0,90 (revisi 'kaca terlihat' 2026-12-02 + revisi 'gradien lebih kaya' 2026-12-02), kontras kunci dihitung dari token ≥4,5:1 pada titik puncak gradien + teks langsung di atas gradien + pekat melawan terang terburuk, label terkunci verbatim, glosarium tetap 30 istilah, saklar berlabel '7 hari/14 hari', kontrol kembali lengket kaca pekat & sasaran sentuh ≥44px, token kepadatan Data-Dense (gap 8px, padding kartu 12px, skala 8/12/16/24/32, lantai label 12px) + lencana bersama 12px; AG37 diperluas: penjaga host Direct — kunci API & konteks kesehatan hanya boleh ke generativelanguage.googleapis.com, host asing/peniru/URL rusak ditolak (pengetatan keamanan audit 2026-12-02); AG25 diperbarui mengunci kelas dock kaca pekat menggantikan kontrak slate lama atas perintah overhaul user — dicatat di DATA-PLAN), dan tes Program Blueprint v2.0 2026-12-02 (AG56 kartu Kesiapan: skor & zona awam persis blok, 5 komponen + bobot blok, batas pengaman, status 'belum cukup data' tanpa angka karangan, validator sepuluh blok; AG57 Beban Latihan TRIMP: Form dari tanda TSB, seri 28 hari, label metode ganda ACWR TRIMP vs metode lama; AG58 Pelatih Tidur: target 21:13, rincian kebutuhan, utang berlabel 'rumus pelatih tidur'; AG59 Brief Malam apa adanya + Konteks Hidup hanya tampil bila ada saran tag/kandidat; AG60 Radar: chip status blok + catatan 'bukan diagnosis' selalu ada; AG61 Kecerdasan Lari per activityId (cek Riegel dipindah ke AG66); AG62 Stres & Ketahanan: tabel lag berlabel keyakinan blok + waktu pulih 'belum bisa dihitung'; AG63 Peta Pengaruh Tidur: label keyakinan per baris + tahun-ke-tahun 'belum bisa'; AG64 Rencana Pekan Ini: kategori hari + catatan manual Garmin Connect verbatim; AG65 Laporan PDF 3 format PERSIS sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter — mesin laporan v2 D129-G) + contoh TERBARU bertanggal 3 Des 2026 (data sampai 2 Des 2026) dengan unduhanDidukung=true (unduhan sungguhan lewat blob Space; jalur end-to-end dikunci AG68) + glosarium 46 istilah dengan 14 istilah blueprint; AG51 diperbarui ke keadaan tersimpan terbitan blueprint 140 tes (T62 & T06 FAIL apa adanya) dan AG55 ke glosarium 46 istilah — keduanya tercatat di DATA-PLAN), dan tes penghapusan tampilan + audit UX keterbacaan 2026-12-02 23:03 (AG66 keputusan user: strip Wawasan TIDAK merender item skenario hutang 7 hari ke depan walau tampil=true & blok berisi hanya skenario → strip kosong, data blok & item tetap utuh ter-parse; blok kecerdasanLari tetap membawa prediksiRiegel10km utuh sementara kartu + view-model Riegel tidak ada lagi dan bagian sesi per aktivitas tetap tampil; kelas presentasi hasil audit UX terkunci — tombol detail Wawasan mt-auto menempel di dasar kartu & susunan Ringkasan Hari Ini bertumpuk di HP flex-col/sm:flex-row; AG39/AG50/AG61 diperbarui sejalan — perubahan kontrak tercatat di DATA-PLAN), dan tes indikator sinkron langsung + ringkasan selesai U-B4/U-B5 2026-12-02 23:26 (AG67, D124-G persetujuan user: keadaan berjalan dirender dari status pipeline — 'Sedang sinkron…' + jam mulai + durasi berjalan + titik amber berdenyut + tombol Perbarui nonaktif berlabel sama, dan run Space berjalan ikut menggerakkannya karena sync.py menulis status di akhir run; ringkasan selesai MENETAP bernama untuk ketiga hasil akhir — BERHASIL emerald / LULUS DENGAN PERINGATAN amber / GAGAL — TERBLOKIR rose + alasan tingkat atas dari status lewat parseSyncStatusLive; header & Diagnostik dari syncHeaderStatusView yang sama — perluasan AG46: tanpa status langsung, teks jatuh persis ke syncGateStatusView tersimpan; sinkron pipeline lebih baru dari simpanan tertanda 'belum termuat di aplikasi'; berkas sync_status.json nyata ter-parse & ter-render bernama), dan tes kartu Laporan PDF unduhan sungguhan 2026-12-03 (AG68, disegarkan ke mesin laporan v2 D129-G 2026-12-03: konstanta 3 berkas persis nama berkas set contoh TERBARU pipeline bertanggal 2026-12-03 dengan label format PERSIS sebutan user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter) dan label periode jujur dari isi PDF — 7 Hari 'Pekan 26 Nov – 2 Des 2026', Sebulan 'Periode 30 hari · 3 Nov – 2 Des 2026', Dokter '1 Okt – 2 Des 2026 · 63 hari tercatat' — ukuran byte persis berkas pipeline (13.796 / 22.968 / 8.378) dan jumlah halaman baru (3 / 5 / 2), dan unduhanDidukung=true; jalur end-to-end nyata: privileged readReportPdf daftar-putih membaca ketiga PDF (magic %PDF- + sha256 + ukuran & halaman persis kontrak), byte tersimpan sebagai blob Space application/pdf, loader getLaporanPdfUnduhan mengembalikan URL unduh non-null + ukuran + label yang sama untuk ketiganya — WARN jujur bila berkas tidak terbaca di lingkungan uji), dan tes pelabelan jujur D127-G 2026-12-03 (AG69: field aditif belumTerbitMenit + catatanTerbit sel & ringkasanTarget lolos parse lenient utuh, view-model kartu meneruskan catatanTerbit ringkasan persis dan null bila absen/kosong sehingga hari lampau tidak berubah, sel hari berjalan yang diturunkan pipeline menjadi tidak_diketahui berlabel 'Tidak diketahui' abu #64748b tanpa tepi putus-putus dengan detail memuat pesan belum cukup teramati + catatanTerbit sel persis tanpa angka beban), dan tes kontrak tanggal dinilai D130-G 2026-12-03 (AG70, brief perbaikan Space hasil audit total: field aditif ringkasanTarget.targetDiminta/digeserKarena/catatanTarget + defaultCell.date lolos parse lenient utuh dan snapshot lama bentuk #57 tanpa field itu tetap lolos tanpa perubahan perilaku; judul tanggal kartu mengikuti ringkasanTarget.date — fixture setara blok baru hasil audit (target 3 Des belum berdata, ringkasan menilai Rab 2 Des) memberi judul '2 Des 2026'; catatanTarget tampil kata per kata pada model kartu; seleksi sel bawaan = defaultCell.date+block persis (Rab 2 Des Pagi, bukan sel terberat), defaultCell null -> sel pertama pada ringkasanTarget.date, seleksi warisan {weekday, block} snapshot lama mengutamakan tanggal dinilai; kepala kolom memuat angka tanggal per kolom dengan tepat satu kolom bertanda dinilai; panel rincian menyebut tanggal lengkap sel terpilih 'Rab, 2 Des 2026 • Pagi (06:00–11:00)'; kolom 3 Des tanpa sel berwarna — tidak_diketahui abu #64748b beban null tanpa tepi putus-putus; AG22/AG23 diperbarui ke bentuk kontrak baru yang sama), dan rekonsiliasi keadaan tersimpan snapshot #57 2026-12-03 (AG46 gerbang tersimpan kini sinkron #57 manual selesai Kamis 3 Des 2026 00.28 WIB LULUS DENGAN PERINGATAN; AG51 hasil tes pipeline tersimpan kini 141 tes dengan tepat 2 FAIL C03 & T58 apa adanya — hanya nilai acuan yang mengikuti run resmi terbaru lewat jalur sinkron, asersi konsistensi header↔Diagnostik dari satu sumber dan kebenaran hasil tersimpan tidak berubah; tercatat di DATA-PLAN), dan rekonsiliasi keadaan tersimpan snapshot #59 2026-12-03 pada ronde pemicu otomatis mati (AG46 gerbang tersimpan kini sinkron #59 otomatis-susulan selesai Kamis 3 Des 2026 01.27 WIB LULUS DENGAN PERINGATAN + atribusi diag 'pemicu otomatis — susulan pagi saat dibuka'; AG51 hasil tes pipeline tersimpan kini 145 tes dengan tepat 1 FAIL C03 apa adanya + WARN T97/T99 — pola yang sama: hanya nilai acuan mengikuti run resmi terbaru, asersi konsistensi tidak berubah; tercatat di DATA-PLAN), dan rekonsiliasi keadaan tersimpan snapshot #61 2026-12-03 pada ronde perbaikan pengawas (AG46 gerbang tersimpan kini sinkron #61 manual selesai Kamis 3 Des 2026 07.45 WIB LULUS + atribusi diag 'pemicu manual — tombol Perbarui'; AG47 Des 2026 kini 3 hari tercatat; AG51 hasil tes pipeline tersimpan kini 145 tes dengan 0 FAIL apa adanya — C03 gugur karena 3 Des menerima baris data pertamanya pada sinkron #61 — pola yang sama: hanya nilai acuan mengikuti run resmi terbaru, asersi konsistensi tidak berubah; tercatat di DATA-PLAN), dan rekonsiliasi keadaan tersimpan snapshot #62 2026-12-03 pada ronde perbaikan hantu status (AG46 gerbang tersimpan kini sinkron #62 manual selesai Kamis 3 Des 2026 09.31 WIB LULUS — sinkron resmi dari penekanan Perbarui user 09.24; pola yang sama: hanya nilai acuan mengikuti run resmi terbaru, asersi konsistensi tidak berubah; tercatat di DATA-PLAN), dan tes pemicu otomatis mati + atribusi 2026-12-03 (keputusan user 2026-12-03 07:12 WIB: AG71 — flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA kedua-duanya false, gerbang pemicuSinkronDiizinkan menolak 'dibuka' & 'otomatis-susulan' sehingga membuka/memuat dashboard tidak pernah memulai run (data basi: decideOpenSync tetap memicu tetapi gerbang menahan; followup perlu=true: nilaiKelayakanSusulanPagi tetap false walau semua syarat lain terpenuhi, dan layak bila gerbang dibuka — mekanisme utuh), jalur manual utuh (gerbang mengizinkan 'manual' + single-flight planSyncStart memakai-ulang run manual berjalan / mengizinkan run manual baru), atribusi kata awam syncTriggerLabel ('manual — tombol Perbarui' / 'otomatis — susulan pagi saat dibuka' / 'otomatis — data basi saat dibuka') terbukti di syncGateStatusView & syncHeaderStatusView untuk keadaan tersimpan/selesai/berjalan — run otomatis tidak lagi dilabeli manual; F02 diperluas dengan cek gerbang flag yang sama), dan tes perbaikan pengawas 2026-12-03 (keputusan user 'Perbaiki pengawasnya, coba ulang tetap ada': AG72 — planSweep dengan bukti sync_status.json: pipeline terbukti berjalan melindungi run basi dari vonis gagal (rekonstruksi insiden 07.22–07.38, record 15m34s), pipeline selesai sukses #60 tanpa penutupan run → gagal jujur pada jam selesai pipeline + tepat satu coba-ulang MUAT-HASIL ber-loadSyncId 60 yang instruksinya memuat saveSnapshotByRef dan melarang sync.py, pipeline selesai blokir → gagal + gateBlocked tanpa retry, bukti tak teratribusi/tanpa bukti/berjalan basi > 30 menit → aturan lama persis, single-flight pasca-sweep memakai run terlindungi bukti, dan header menampilkan 'belum termuat di aplikasi' juga pada keadaan berjalan; fencing D24 tidak berubah), dan tes perbaikan hantu status sinkron 2026-12-03 (perintah user 09.38 WIB atas diagnosis inspeksi 09.25: AG73 — turunan syncRunBerjalanView hanya mengambil run refresh/resync berstatus 'berjalan' sebagai sumber jam mulai; fixture campuran penanda berjalan true + run terbaru SELESAI mulai 07.38.03 + status pipeline selesai ber-startedAt sama merender 'Sedang sinkron…' TANPA '07.38'/'106 menit', dan fixture run berjalan terbaca penuh 09.24.23 merender jam mulai/durasi/atribusi dari run itu sendiri; live.startedAt hanya dipakai bila live.status === 'berjalan'), dan tes kartu Pola Wawasan W08 2026-12-03 (Tahap 2 D138-G, keputusan user 09:56: AG74 — fixture blok polaWawasan nyata terbitan pola_wawasan.py (30 diuji/11 terbit/19 ditahan gerbang): validator menerima blok & snapshot lama tanpa blok, view-model merender W08 angka persis (judul user, angka kunci −0,34 dari 62 malam, rentang [−0,54 s.d. −0,10], pFdr 0,022, label 'terbukti di datamu sendiri'), 10 pola terbit lain berurutan blok, hitungan jujur ditahan + catatan kejujuran (bukan sebab-akibat; uji lain hubungan yang sama belum lolos gerbang), blok absen/tanpa W08 → kartu tidak tampil, keadaan tersimpan kondisional pola T113), dan tes fitur SI-13 + SI-14 2026-12-03 (keputusan user 10:49 WIB, Tahap Space sesudah D141-G pipeline: AG75 — fixture blok pitaHrv nyata terbitan pita_hrv.py (gulir 80,8 ms / ln 4,392, pita [69,5, 85,4] ms, CV 20,6%, posisi 'dalam pita normalmu'): validator menerima blok & snapshot lama tanpa blok, view-model merender angka persis + catatan kejujuran (satu malam tidak ditafsirkan sendirian, konvensi literatur bukan diagnosis medis, tidak mengubah skor Kesiapan), fixture statusData 'belum cukup' → keadaan jujur tanpa angka, blok absen → kartu tidak tampil, keadaan tersimpan kondisional pola AG74; AG76 — fixture blok kecerdasanLari bentuk baru: parser lenient meneruskan lonjakanSesi + jumlahLonjakanSesi utuh & blok lama tanpa kunci tetap sah, tepat sesi tertandai (8 & 11 Okt 2026) yang berlabel persis 'jauh lebih panjang dari biasanya bulan ini' + rasio/dasar terformat, sesi biasa & tanpa kunci bersih, ringkasan '2 dari 13 sesi lari tertandai …', blok absen → tanpa penanda, keadaan tersimpan kondisional), dan tes bundel D142-G tahap Space 2026-12-03 (persetujuan user 11:49 WIB: AG77 label sebab zona Kesiapan SI-19(c) — fixture nyata 29 Nov 'Merah karena batas tidur' vs 2 Des 'Merah karena skor rendah', blok lama tanpa field → label null; AG78 penyajian hutang tidur SI-16 — angka depan defisit 7 malam TERUKUR 27,33 jam dari fixture F03 nyata, pita model berlabel skenario asumsi turun ke expander, labelKejujuran tampil, tanpa tanggal lunas, blok lama → mode warisan; AG79 peralihan Diagnostik SI-29 — parser pendamping tests_payload.json + keputusan sumber pendamping/snapshot + berkas pendamping nyata identik blok #62 (145 hasil) + konsistensi sumber tersimpan; AG80 kontrak muat seri SI-30 — seriesRef ter-parse, pemilahan inline/rujukan/tidakAda, data grafik hasil muat identik tertanam, penolakan id/bentuk rusak, seriAktivitasInfo ter-parse; AG81 kartu blok baru — hrMalam nyata 'belum cukup' 13/28 tetap menampilkan median 55,0/minimum 49,3 terukur, kerataanMinggu 0,46 persentil 3,5/57 tanpa ambang klasik, socialJetlag 15,3 menit tanpa label 'SRI', blok absen → kartu tidak tampil, keadaan tersimpan kondisional), dan tes muat hasil tertunda 2026-12-03 (keputusan user 13.30 WIB atas insiden #63: AG82 — keputusanMuatHasil atas rekonstruksi insiden persis (buat run muat-hasil otomatis sesudah tenggang 2 menit, tidak di dalam tenggang; anti-loop tepat satu percobaan otomatis per nomor sinkron sementara tombol manual boleh mengulang; single-flight kedua mode; gate blokir/status gagal tidak pernah dimuat; sudah termuat/live berjalan/live tak terbaca tidak dibuat) + muatHasilTombolView (tombol 'Muat hasil sinkron #63' hanya pada VM selesai + belumTermuat + tidak gagal; tersembunyi pada gagal-blokir/berjalan/sudah termuat) + konsistensi keadaan tersimpan nyata + validator bentuk ramping SI-29), dan tes penyelamat run tertutup 2026-12-03 (keputusan user 13.44 WIB, MSG-GBG-20261203-044: AG83 — planSweep melahirkan tepat satu coba-ulang muat-hasil untuk run yang SUDAH DITUTUP 'selesai' dengan terbitan lebih baru dari simpanan (rekonstruksi #63), tanpa coba-ulang kedua, tanpa penyelamatan untuk gate blokir/bukti gagal/run tertutup gagal, atribusi jendela hidup run + single-flight + inert tanpa storedSyncId), dan rekonsiliasi keadaan tersimpan snapshot #63 2026-12-03 pada ronde perbaikan muat hasil (AG51 hasil tes pipeline tersimpan kini 162 tes dengan tepat 7 FAIL T80,T84,T121,T123,T126,T128,T129 apa adanya; AG79 berkas pendamping nyata kini payload #63 ranAt 13.18.07 dengan 162 hasil; AG46 lulus tanpa perubahan karena asersinya dinamis dari gerbang tersimpan — pola yang sama: hanya nilai acuan yang mengikuti run resmi terbaru lewat jalur sinkron/muat-hasil, asersi konsistensi tidak berubah; tercatat di DATA-PLAN), dan tes tanda terima muat D144-G 2026-12-03 (sisa penutupan E-21, verifikasi Diagnostics Supervisor MSG-GBG-20261203-048: AG84 — muat nyata saveSnapshotByRef berhasil menulis tanda_terima_muat.json di rumah pipeline dengan syncId + SHA persis terbitan sync_status.json dan sumber 'saveSnapshotByRef'; muat ditolak syncId-tidak-cocok tidak mengubah isi berkas tanda terima sama sekali), dan tes gerbang tampilan efektif 2026-12-03 (perbaikan status muatan insiden #63 putaran 2 atas laporan user 'sudah klik belum termuat': AG85 — gerbangTersimpanEfektif menurunkan gerbang tampilan dari lastGate bila blok tes pendamping membawa syncGate null pasca-SI-29 (rekonstruksi keadaan #63 persis: belumTermuat FALSE + tombol muat hilang sesudah muat berhasil; catatan warisan tanpa ranAt tetap padam; prioritas sumber per nomor sinkron; keadaan tersimpan nyata konsisten) + lastGate menyimpan ranAt sejak putaran ini + lastSuccessfulSyncAt memakai gerbang efektif & asOf snapshot tersimpan agar umur data tidak macet di entri log pipeline yang belum ditutup), dan tes Diagnostik SI-64 2026-12-04 (sisa rekomendasi metode tiga lapis SR-01, pemilik Frontend QA + Verification Gate: AG86 invarian uji-diri Diagnostik — semua ekspektasi dihitung ulang dari keadaan tersimpan itu sendiri saat tes berjalan (pola turunan AG85, bukan angka beku): ringkasan tes pipeline view-model Diagnostik == hitung ulang per status dari results pipelineTests tersimpan, entri sinkron terakhir yang ditampilkan (log hasil decode + gerbang efektif, syncId + kata status gerbang) == entri ber-syncId terbesar hasil hitung ulang dari syncLog tersimpan, dan konsistensi internal payload tes tersimpan (ranAt tanggal sah, semua id hasil unik, setiap hasil ≥1 check, total hasil == jumlah rincian per status); sumber tersimpan kosong → SKIP jujur pola SKIP_OUT_OF_WINDOW; AG87 fikstur kontrak berversi pasangan sandbox↔live — konstanta FIKSTUR_KONTRAK versi 1 (schemaVersionSnapshot 10 + blokSnapshotWajib nama→tipe + fieldPayloadTesWajib) menilai snapshot live tersimpan & snapshot.json nyata (FAIL keras bila pipeline menaikkan schemaVersion — titik revisi fikstur yang disengaja; blok wajib bertipe sesuai fikstur + lolos snapshotFileShape), payload tes pendamping tests_payload.json nyata lewat privileged bila tersedia selain itu blok tersimpan (field wajib ada + results daftar; data terbaca tetapi bentuk tak cocok = FAIL, kegagalan baca berkas nyata = WARN/SKIP jujur pola AG67/AG68), dan snapshot hasil seed SEED_SNAPSHOT jalur seedInitialSnapshot terhadap fikstur yang sama — satu fikstur menilai kedua sisi), dan tes Logger Konteks SI-72 2026-12-04 (keputusan user D167-G: AG88 validasi permintaan logger — 13 preset config v9, Jenjang 1 chat (sakit/obat_suplemen) tanpa confirmed=true ditolak & dengan confirmed diterima terkonfirmasi, preset baru diterima, jam buruk ditolak, perasaan_pagi tanpa nilai ditolak, kelas tak memetakan ditolak, ketuk_satu & formulir di luar aturan confirmed chat; AG89 Card Penjelas (frasa jendela koreksi persis) & Card Memori (kosong jujur, label tampil tanpa penanda catatan, maks 8, penanda jendela lewat, status menunggu dieksekusi); AG90 konteks chat baku bebas teks asli — penanda catatan absen dari buildAiChatContext sementara ingatanKonteks membawa tanggal+label+durasi terhitung, ekstraksi blok logger, protokol utuh; AG91 alur ujung-ke-ujung prosesUsulanLogger — struk terhitung, Jenjang 1 tanpa confirmed tak tercatat, konflik durasi ditanyakan, edit targetId sama + catatan jendela lewat, tolak tercatat, clearChat mengosongkan chat tetapi lifeEvents & permintaan logger utuh dengan baris chat dipulihkan persis; AG92 permintaan koreksi Card Memori lewat handler — edit/hapus targetId, tolak tercatat, edit tanpa targetId ditolak, simpanan dipulihkan); hasilnya disimpan sebagai run terakhir.",
    request: z.object({ includeRunnerSelfTest: z.boolean().optional() }),
    response: runSpaceTestsResponse,
    // W07b memanggil handler saveSnapshotByRef sungguhan dari dalam suite;
    // handler itu membaca berkas pipeline lewat kontrak privileged ini,
    // jadi suite mendeklarasikan kontrak yang sama. AG68 juga membaca
    // ketiga PDF laporan lewat readReportPdf dari dalam suite. AG84
    // (D144-G) memanggil saveSnapshotByRef sungguhan yang kini juga
    // MENULIS tanda terima muat lewat writeLoadReceipt — kontrak tulis
    // itu ikut dideklarasikan di sini karena pemeriksaan deklarasi
    // berjalan atas action yang sedang mengeksekusi (suite ini).
    // D183-G 1(d): AG68 memanggil loadLaporanPdfUnduhan yang kini
    // memeriksa kesegaran lebih dulu lewat ensureLaporanSegar —
    // kontrak itu ikut dideklarasikan agar jalur suite sama dengan
    // jalur action Dashboard.
    privileged: [privileged.readGarminFile, privileged.readReportPdf, privileged.writeLoadReceipt, privileged.ensureLaporanSegar],
    async handler(ctx, args): Promise<z.infer<typeof runSpaceTestsResponse>> {
      // WP-5 (D174-G): badan suite tes AG DIPINDAH keluar dari bundel
      // produksi ke tests/spaceSuite.ts dan dijalankan lewat `bun test`
      // (tests/). Action ini tidak lagi mengeksekusi suite di server:
      // ia mengembalikan run tes Space TERAKHIR yang tersimpan (bila
      // ada) tanpa mengubahnya, agar panel Diagnostik tetap menampilkan
      // hasil terakhir secara jujur.
      // D186-G (penutupan E-31): KEJUJURAN — bila belum ada run
      // tersimpan, kembalikan run null + catatan jujur. DILARANG
      // mengarang run kosong (results: []) bercap waktu baru.
      void args;
      const diag = await readDiagnostics(ctx);
      const run = diag.spaceRun ?? null;
      const catatan = run == null
        ? "Belum ada run tes Space tersimpan — belum pernah ada hasil tes Space di Space ini. Action ini hanya membaca arsip, bukan menjalankan tes."
        : (() => {
            const lulus = run.results.filter((r) => r.status === "PASS").length;
            const peringatan = run.results.filter((r) => r.status === "WARN").length;
            const gagal = run.results.filter((r) => r.status === "FAIL").length;
            return `Arsip terakhir — BUKAN hasil baru: dijalankan ${run.ranAt} (${lulus} lulus / ${peringatan} peringatan / ${gagal} gagal). Action ini hanya membaca arsip tersimpan; suite tes Space (tests/spaceSuite.ts) tidak dieksekusi di server sejak WP-5/D174-G. Hasil segar kini dari action runLiveRuntimeProbe.`;
          })();
      return { ok: true, run, catatan };
    },
  }),

  runLiveRuntimeProbe: defineAction({
    description: "D186-G — Menjalankan Cek Kesehatan Runtime Space (Hidup): probe ramping yang dieksekusi segar di dalam konteks runtime Space setiap kali dipicu — (a) kesehatan baca app.db & tabel inti (daily_health, snapshot_meta, diagnostics, layers, insights), (b) ketersediaan & keutuhan snapshot v10 termuat (skema 10, 62 kunci, blok perangkat + blok peta panas detak; setara maksud AG65), (c) konsistensi penunjuk laporan_terbaru.json terhadap keterbacaan/ukuran/SHA ketiga PDF hidup (setara maksud AG68), (d) keselarasan versi sharedContracts, (e) D191-G: status cadangan GitHub dari status_backup_github.json (PASS bila push terakhir sukses; WARN informatif bila belum terkonfigurasi/gagal/peringatan — WARN cek ini tidak menggagalkan kelulusan probe). Hasil + ranAt nyata disimpan ke Diagnostik (field liveProbe, TIDAK menimpa spaceRun arsip). Satu cek FAIL => probe gagal secara jujur.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      ranAt: z.string(),
      checks: z.array(liveProbeCheckShape),
    }),
    privileged: [privileged.readGarminFile, privileged.readReportPdf],
    async handler(ctx): Promise<{ ok: true; ranAt: string; checks: { id: "db" | "snapshot" | "laporan" | "kontrak" | "backup"; nama: string; status: "PASS" | "FAIL" | "WARN"; detail: string }[] }> {
      const hasil = await jalankanProbeHidup(ctx);
      await writeDiagnostics(ctx, { liveProbe: hasil });
      ctx.invalidateQueries();
      return { ok: true, ranAt: hasil.ranAt, checks: hasil.checks };
    },
  }),
};
