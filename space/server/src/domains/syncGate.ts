// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";




import { SHARED_CONTRACTS } from "../sharedContracts";
import { privileged } from "@space/privileged";
import { syncTriggerShape } from "../lib/libS03";
import { chatContextStoredShape } from "../lib/libS06";
import { parseTesPendamping } from "../lib/libS08";
import { syncRunBerjalanView } from "../lib/libS17";
import { blockedRunTestsShape, blockedStateShape, gateStatusShape, missingRecordsShape, normalizeGateStatus, pipelineTestsPenuhDariSnapshot, prunedRowsShape } from "../lib/libS19";
import type { BlockedRunTests, BlockedState, GateStatus, PrunedRows } from "../lib/libS19";
import { FENCING_REASON, SYNC_STATUS_KOSONG, checkRunFencing, finishRunRecord, muatHasilResponse, parseSyncStatusExpectation, parseSyncStatusLive, readDiagnostics, recordSaveAttempt, syncStatusLiveShape, verifySaveByRefRequest, writeDiagnostics } from "../lib/libS21";
import { applySweep, mulaiRunMuatHasil, startSyncRun } from "../lib/libS22";
import { WindowVerificationError } from "../lib/libS23";
import { persistSnapshotPayload, snapshotFileShape } from "../lib/libS24";

export const syncGateActions = {
  saveSnapshotByRef: defineAction({
    description: "Jalur simpan aman (Step 0.4b + penutup D11): menyimpan snapshot Garmin dari REFERENSI berkas, bukan isi yang disalin agen. Pemanggil HANYA mengirim syncId (+ runId opsional) — TIDAK ada hash/ukuran dari pemanggil. Action membaca SENDIRI ekspektasi resmi (syncId acuan, snapshotSha256, snapshotBytes) dari ~/workspace/garmin_base_graph/sync_status.json lewat fungsi privileged, memverifikasi syncId pemanggil SAMA dengan syncId acuan (beda → DITOLAK dengan alasan 'syncId tidak cocok dengan sync_status.json'), lalu membaca ~/workspace/garmin_base_graph/snapshot.json, menghitung SHA-256 atas byte berkas, dan HANYA menyimpan bila hash == snapshotSha256 acuan dan ukuran == snapshotBytes acuan. Bila tidak cocok: simpanan DITOLAK, snapshot lama di Space tidak berubah sama sekali, dan penolakan dicatat di saveRecords Diagnostik. Setiap percobaan (berhasil/ditolak) dicatat dengan payloadBytes dan saveDurationMs. Perbaikan R08: simpan juga memangkas baris basi di luar jendela snapshot (daily_health/activities/activity_details) dalam satu batch transaksional dan memverifikasi himpunan kunci tersimpan == payload; verifikasi jendela gagal → simpan DITOLAK dengan data lama utuh. Respons & saveRecord memuat prunedRows (baris basi terhapus per tabel). Step 0.5b — fencing D24.3: bila runId diberikan, run itu harus ada, masih berstatus berjalan, dan tidak ditandai gagal oleh sweep; selain itu simpan DITOLAK dengan alasan 'run tidak aktif atau sudah ditandai gagal (fencing D24)' dan snapshot lama utuh. Tanpa runId, perilaku verifikasi D11 lama berlaku apa adanya. Simpan yang berhasil juga mencatat asOf snapshot (D19) dan membersihkan keadaan blokir persisten di lastGate (D22). D144-G: simpan yang BERHASIL juga menulis tanda terima muat tanda_terima_muat.json ke rumah pipeline lewat fungsi privileged writeLoadReceipt (kontrak {syncId, snapshotSha256, dimuatPada, sumber: 'saveSnapshotByRef'}) sebagai bukti termuat bagi cek-substrat pipeline (E-21); simpan yang DITOLAK tidak pernah menulis tanda terima, dan kegagalan menulis tanda terima dicatat terbuka di reason saveRecord sukses tanpa membatalkan simpan.",
    request: z.object({
      syncId: z.number().int(),
      runId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      days: z.number(),
      activities: z.number(),
      reason: z.string().nullable(),
      payloadBytes: z.number(),
      saveDurationMs: z.number(),
      // Perbaikan R08: baris basi terpangkas per tabel pada simpan ini;
      // null bila simpanan ditolak (tidak ada pemangkasan diterapkan).
      prunedRows: prunedRowsShape.nullable(),
    }),
    privileged: [privileged.readGarminFile, privileged.writeLoadReceipt],
    async handler(ctx, args): Promise<{ ok: boolean; days: number; activities: number; reason: string | null; payloadBytes: number; saveDurationMs: number; prunedRows: PrunedRows | null }> {
      const t0 = Date.now();
      // Ekspektasi resmi dari sync_status.json; diisi setelah berkas status
      // terbaca, dipakai catatan simpan agar tes P01 tetap bisa membuktikan
      // hash yang diterima == hash dari pipeline.
      let expectedSha256: string | null = null;
      const reject = async (reason: string, payloadBytes: number, receivedSha256: string | null): Promise<{ ok: boolean; days: number; activities: number; reason: string | null; payloadBytes: number; saveDurationMs: number; prunedRows: PrunedRows | null }> => {
        const saveDurationMs = Date.now() - t0;
        await recordSaveAttempt(ctx, {
          syncId: args.syncId,
          payloadBytes,
          saveDurationMs,
          verified: false,
          rejected: true,
          reason,
          expectedSha256,
          receivedSha256,
          prunedRows: null,
        });
        if (args.runId) {
          await finishRunRecord(ctx, args.runId, "gagal", `Penyimpanan snapshot ditolak: ${reason}. Snapshot lama tetap dipakai — tidak ada data yang berubah.`);
        }
        ctx.invalidateQueries();
        return { ok: false, days: 0, activities: 0, reason, payloadBytes, saveDurationMs, prunedRows: null };
      };
      // 0. Fencing D24.3 (Step 0.5b): bila runId diberikan, run itu harus
      // MASIH aktif (ada, berstatus berjalan, tidak ditandai gagal oleh
      // sweep) — selain itu simpan DITOLAK sebelum berkas apa pun dibaca,
      // snapshot lama utuh, dan penolakan tercatat sebagai saveRecord
      // rejected. Tanpa runId, langkah ini dilewati (perilaku D11 lama).
      if (args.runId) {
        const diagFence = await readDiagnostics(ctx);
        const fence = checkRunFencing(diagFence.runs, args.runId);
        if (!fence.ok) {
          return reject(fence.reason ?? FENCING_REASON, 0, null);
        }
      }
      // 1. Baca ekspektasi resmi LANGSUNG dari sync_status.json.
      const statusRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
      if (!statusRead.ok || statusRead.content == null) {
        return reject(`sync_status.json tidak terbaca (${statusRead.error ?? "error tidak diketahui"})`, 0, null);
      }
      const expectation = parseSyncStatusExpectation(statusRead.content);
      if (!expectation) {
        return reject("sync_status.json tidak valid: isinya bukan JSON yang terbaca", 0, null);
      }
      expectedSha256 = expectation.snapshotSha256;
      // 2. Baca snapshot.json dan verifikasi dengan FUNGSI YANG SAMA yang
      // dijalankan tes P04/P02 (kelas BLOKIR): syncId → hash → ukuran.
      const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "snapshot" });
      if (!read.ok || read.content == null || read.sha256 == null) {
        return reject(`berkas snapshot tidak terbaca (${read.error ?? "error tidak diketahui"})`, read.bytes, read.sha256);
      }
      const verdict = verifySaveByRefRequest(args.syncId, expectation, read.sha256, read.bytes);
      if (!verdict.ok) {
        return reject(verdict.reason ?? "verifikasi simpan gagal", read.bytes, read.sha256);
      }
      let raw: unknown;
      try {
        raw = JSON.parse(read.content);
      } catch {
        return reject("payload tidak valid: JSON snapshot tidak terbaca", read.bytes, read.sha256);
      }
      const parsed = snapshotFileShape.safeParse(raw);
      if (!parsed.success) {
        return reject("payload tidak valid: bentuk snapshot tidak sesuai skema Space", read.bytes, read.sha256);
      }
      const snap = parsed.data;
      // Perbaikan R08: kegagalan verifikasi jendela di dalam persist
      // (WindowVerificationError) berarti simpan GAGAL — data lama utuh
      // (batch tidak dijalankan, atau dipulihkan) — dan dicatat sebagai
      // saveRecord rejected dengan alasan verifikasi jendela, sama seperti
      // penolakan hash/syncId. Error lain tetap diteruskan apa adanya.
      let saved: { days: number; activities: number; prunedRows: PrunedRows };
      try {
        saved = await persistSnapshotPayload(ctx, {
          generatedForDate: snap.generatedForDate,
          rangeStart: snap.rangeStart,
          rangeEnd: snap.rangeEnd,
          ownerFullName: snap.ownerFullName,
          measurementSystem: snap.measurementSystem ?? null,
          garminTimeZone: snap.garminTimeZone ?? null,
          days: snap.days,
          activities: snap.activities,
          atAGlance: snap.atAGlance ?? null,
          activityDetails: snap.activityDetails ?? null,
          layers: snap.layers ?? null,
          pipelineTests: pipelineTestsPenuhDariSnapshot(snap.pipelineTests),
          syncGate: snap.syncGate ?? null,
          syncLog: snap.syncLog,
          keyInfo: snap.keyInfo ?? null,
          completenessSummary: snap.completenessSummary,
          asOf: snap.asOf ?? null,
          config: snap.config,
          followup: snap.followup,
          // Step 0.6b: blok insights + versi skema kontrak diteruskan ke
          // simpanan singleton (null/undefined = pertahankan simpanan).
          insights: snap.insights ?? null,
          schemaVersion: snap.schemaVersion ?? null,
          // Step 0.7: kamus endpoints + olahragaInfo diteruskan ke
          // simpanan diagnostics (undefined = payload v1, pertahankan).
          syncLogEndpoints: snap.syncLogEndpoints ?? undefined,
          olahragaInfo: snap.olahragaInfo,
          // Step 0.8 (D32): blok baselines diteruskan ke simpanan
          // diagnostics (undefined = payload v1/v2, pertahankan).
          baselines: snap.baselines,
          // Step 0.9 (D36): blok lifeEvents diteruskan ke simpanan
          // diagnostics (undefined = payload v1–v3, pertahankan).
          lifeEvents: snap.lifeEvents,
          // Step 0.9b: dua blok v5 diteruskan ke simpanan diagnostics
          // (undefined = payload v1–v4, pertahankan).
          physicalStrain: snap.physicalStrainNeuralRecovery,
          ambientStrain: snap.ambientStrain,
          // Step v1.0: blok sportsSummary7d diteruskan ke simpanan
          // diagnostics (undefined = payload v1–v5, pertahankan).
          sportsSummary: snap.sportsSummary7d,
          // Step 0.10: tiga blok v7 diteruskan ke simpanan diagnostics
          // (undefined = payload v1–v6, pertahankan).
          healthRecords: snap.healthRecords,
          monthlyAggregates: snap.monthlyAggregates,
          aiGuardrails: snap.aiGuardrails,
          // Patch v0.10.2: indeks harian padat diteruskan ke simpanan
          // diagnostics (undefined = payload belum membawanya,
          // pertahankan simpanan).
          dailyHistoryCompact: snap.dailyHistoryCompact,
          // Gelombang 1 (F01–F05): blok fiturGelombang1 diteruskan ke
          // simpanan diagnostics (undefined = payload belum membawanya,
          // pertahankan simpanan).
          fiturGelombang1: snap.fiturGelombang1,
          // Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance diteruskan
          // ke simpanan diagnostics (undefined = payload belum
          // membawanya, pertahankan simpanan).
          wawasanAtAGlance: snap.wawasanAtAGlance,
          // Gelombang 5: blok konteksChat + penghubungKejadian
          // diteruskan ke simpanan diagnostics.
          konteksChat: snap.konteksChat,
          penghubungKejadian: snap.penghubungKejadian,
          // Tahap 2 W08 (D138-G): blok polaWawasan diteruskan ke
          // simpanan diagnostics.
          polaWawasan: snap.polaWawasan,
          // SI-13 (D141-G): blok pitaHrv diteruskan ke simpanan
          // diagnostics.
          pitaHrv: snap.pitaHrv,
          // Bundel D142-G: blok hrMalam + kerataanMinggu diteruskan
          // ke simpanan diagnostics.
          hrMalam: snap.hrMalam,
          kerataanMinggu: snap.kerataanMinggu,
          // D189-G Bagian 3b: blok petaPanasDetakJam (skema v10)
          // diteruskan ke simpanan diagnostics.
          petaPanasDetakJam: snap.petaPanasDetakJam,
          // Gelombang agen ke-10 (D92-G): blok analisisPascaOlahraga
          // diteruskan ke simpanan diagnostics.
          analisisPascaOlahraga: snap.analisisPascaOlahraga,
          // Gelombang Cuaca + Kartu Harian (2026-12-02): blok
          // kartuHarian diteruskan ke simpanan diagnostics.
          kartuHarian: snap.kartuHarian,
          // Program Blueprint v2.0 (2026-12-02): sepuluh blok
          // blueprint diteruskan ke simpanan diagnostics.
          kesiapan: snap.kesiapan,
          bebanLatihan: snap.bebanLatihan,
          pelatihTidur: snap.pelatihTidur,
          briefMalam: snap.briefMalam,
          konteksHidup: snap.konteksHidup,
          kecerdasanLari: snap.kecerdasanLari,
          stresResiliensi: snap.stresResiliensi,
          radarAnomali: snap.radarAnomali,
          healthspan: snap.healthspan,
          rencanaAdaptif: snap.rencanaAdaptif,
          // WP-9 (D179-G): tujuh blok plugin FP-01..FP-07
          // diteruskan ke simpanan diagnostics (undefined =
          // snapshot belum membawanya, pertahankan simpanan).
          keteraturanSirkadian: snap.keteraturanSirkadian ?? undefined,
          kecerdasanIntermiten: snap.kecerdasanIntermiten ?? undefined,
          efisiensiTermalAqi: snap.efisiensiTermalAqi ?? undefined,
          simulatorKeputusan: snap.simulatorKeputusan ?? undefined,
          eksperimenMandiri: snap.eksperimenMandiri ?? undefined,
          detektorOverreaching: snap.detektorOverreaching ?? undefined,
          trajektoriKlinisMcu: snap.trajektoriKlinisMcu ?? undefined,
          runId: args.runId,
        });
        // Gelombang 5: berkas chat_context.json dibaca lewat jalur
        // referensi yang sama dan disimpan sebagai bahan konteks
        // askAi. Kegagalan baca berkas konteks TIDAK menggagalkan
        // simpan snapshot (snapshot tetap sumber utama) — askAi
        // jatuh ke cadangan snapshot dan mencatatnya di catatan
        // waktu; keadaan ini terbaca di Diagnostik lewat asOf
        // konteks yang tidak ikut berubah.
        try {
          // WP-2: kontrak bersama pipeline dibaca & disimpan
          // sebagai bukti versi aturan (pemeriksa server memakai
          // salinan terbangkitkan sharedContracts.ts dari berkas
          // yang sama).
          try {
            await writeDiagnostics(ctx, {
              sharedContracts: SHARED_CONTRACTS as unknown as Record<string, unknown>,
            });
          } catch {
            // simpanan kontrak bersama gagal -> simpanan lama
            // dipertahankan; pemeriksa tetap memakai modul
            // terbangkitkan yang sama.
          }
          const ccRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "chatContext" });
          if (ccRead.ok && ccRead.content) {
            const ccRaw = JSON.parse(ccRead.content) as unknown;
            const ccParsed = chatContextStoredShape.safeParse(ccRaw);
            if (ccParsed.success) {
              await writeDiagnostics(ctx, {
                chatContext: ccParsed.data as Record<string, unknown>,
                chatContextAsOf: typeof (ccRaw as { asOf?: unknown }).asOf === "string" ? ((ccRaw as { asOf?: string }).asOf ?? null) : null,
              });
            }
          }
        } catch {
          // Berkas konteks belum ada/rusak: simpanan konteks lama
          // dipertahankan; askAi memakai cadangan bila kosong.
        }
        // SI-29 (D142-G): berkas pendamping tests_payload.json dibaca
        // lewat jalur referensi yang sama (diterbitkan pipeline pada
        // langkah terbit yang sama dengan snapshot). Bila pendamping
        // terbaca & sah, hasil tes Diagnostik BERALIH ke pendamping
        // itu (sumber "pendamping"); bila hilang/gagal/rusak,
        // simpanan jatuh kembali secara jujur ke blok pipelineTests
        // snapshot yang baru saja disimpan (sumber "snapshot") —
        // kegagalan pendamping TIDAK menggagalkan simpan snapshot.
        try {
          const tpRead = await ctx.executePrivileged(privileged.readGarminFile, { which: "testsPayload" });
          if (tpRead.ok && tpRead.content) {
            const tp = parseTesPendamping(tpRead.content);
            if (tp) {
              await writeDiagnostics(ctx, { pipelineTests: tp, pipelineTestsSumber: "pendamping" });
            }
          }
        } catch {
          // Pendamping belum ada/rusak: hasil tes dari blok snapshot
          // dipertahankan (fallback jujur SI-29).
        }
      } catch (e) {
        if (e instanceof WindowVerificationError) {
          return reject(e.message, read.bytes, read.sha256);
        }
        throw e;
      }
      const saveDurationMs = Date.now() - t0;
      // D144-G — tanda terima muat (keputusan user 2026-12-03 13.44 WIB;
      // sisa penutupan E-21 menurut verifikasi Diagnostics Supervisor
      // MSG-GBG-20261203-048): simpan BERHASIL → Space menulis berkas
      // tanda_terima_muat.json ke rumah pipeline lewat fungsi privileged
      // writeLoadReceipt, persis kontrak {syncId, snapshotSha256,
      // dimuatPada, sumber: "saveSnapshotByRef"}, agar substrat pipeline
      // (learning_cycle.py cek-substrat) bisa membuktikan keadaan
      // termuat tanpa membuka store Space. Titik ini hanya dicapai pada
      // jalur BERHASIL — semua jalur tolak (fencing D24, syncId/hash/
      // ukuran tidak cocok, verifikasi jendela) kembali lebih awal lewat
      // reject() dan TIDAK PERNAH menulis tanda terima; jalur blokir
      // memang tidak memanggil action ini sama sekali. Karena hook-nya
      // di dalam action ini, SEMUA jalur muat tertutup: run normal, muat
      // otomatis, tombol "Muat hasil sinkron", dan coba-ulang penyelamat.
      // Kegagalan menulis tanda terima TIDAK membatalkan simpan yang
      // sudah sungguh berhasil (snapshot tersimpan apa adanya);
      // kegagalannya dicatat TERBUKA sebagai reason saveRecord sukses
      // ini, dan cek-substrat tetap menembakkan PERINGATAN
      // TERBIT-BELUM-TERMUAT (E-21) sampai tanda terima cocok ada.
      let tandaTerimaError: string | null = null;
      if (read.sha256 != null) {
        try {
          const terima = await ctx.executePrivileged(privileged.writeLoadReceipt, {
            syncId: args.syncId,
            snapshotSha256: read.sha256,
          });
          if (!terima.ok) {
            tandaTerimaError = terima.error ?? "penulisan tanda terima gagal tanpa pesan error";
          }
        } catch (e) {
          tandaTerimaError = e instanceof Error ? e.message : String(e);
        }
      } else {
        tandaTerimaError = "SHA-256 snapshot termuat tidak tercatat";
      }
      await recordSaveAttempt(ctx, {
        syncId: args.syncId,
        payloadBytes: read.bytes,
        saveDurationMs,
        verified: true,
        rejected: false,
        reason: tandaTerimaError != null
          ? `Snapshot tersimpan, tetapi tanda terima muat (D144-G) gagal ditulis: ${tandaTerimaError}`
          : null,
        expectedSha256,
        receivedSha256: read.sha256,
        prunedRows: saved.prunedRows,
      });
      ctx.invalidateQueries();
      return { ok: true, days: saved.days, activities: saved.activities, reason: null, payloadBytes: read.bytes, saveDurationMs, prunedRows: saved.prunedRows };
    },
  }),

  saveBlockedRunTests: defineAction({
    description: "Hotfix insiden S01: menyimpan hasil tes pipeline dari run sinkron yang DIBLOKIR gerbang. Action membaca SENDIRI ~/workspace/garmin_base_graph/sync_status.json lewat fungsi privileged (daftar putih tidak berubah) dan mengambil field blockedRunTests yang ditulis sync.py pada run yang diblokir — agen tidak menyalin isi apa pun. Idempoten: syncId yang sama (atau lebih lama) tidak menimpa simpanan; field tidak ada (run lulus / berkas belum memuatnya) → { ok: true, stored: false } tanpa error.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), stored: z.boolean(), syncId: z.number().nullable() }),
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<{ ok: true; stored: boolean; syncId: number | null }> {
      const diag = await readDiagnostics(ctx);
      const storedSyncId = diag.blockedRunTests?.syncId ?? null;
      const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
      if (!read.ok || read.content == null) {
        return { ok: true, stored: false, syncId: storedSyncId };
      }
      let incoming: BlockedRunTests | null = null;
      try {
        const raw = JSON.parse(read.content) as { blockedRunTests?: unknown };
        const p = blockedRunTestsShape.safeParse(raw.blockedRunTests);
        if (p.success) incoming = p.data;
      } catch {
        incoming = null;
      }
      if (!incoming) {
        // Run lulus (field tidak ditulis sync.py) atau bentuk tidak valid:
        // bukan error — tidak ada yang perlu disimpan.
        return { ok: true, stored: false, syncId: storedSyncId };
      }
      if (storedSyncId != null && incoming.syncId <= storedSyncId) {
        // Sudah tersimpan (idempoten) atau lebih lama dari simpanan.
        return { ok: true, stored: false, syncId: incoming.syncId };
      }
      await writeDiagnostics(ctx, { blockedRunTests: incoming });
      ctx.invalidateQueries();
      return { ok: true, stored: true, syncId: incoming.syncId };
    },
  }),

  getSyncStatus: defineAction({
    description: "Membaca status sinkron LANGSUNG dari sync_status.json pipeline (U-B4 + U-B5, D124-G) lewat fungsi privileged yang sama — status berjalan/sukses/gagal, hasil gerbang, nomor sinkron, jam mulai & selesai, durasi, angka hari baru/berubah/sama, dan alasan tingkat atas untuk keadaan gagal/terblokir. Dipakai header (indikator 'Sedang sinkron…' + ringkasan selesai yang menetap) dan Diagnostik dari view-model yang sama (syncHeaderStatusView); berkas tidak terbaca/rusak → tersedia=false dan UI jatuh ke catatan gerbang tersimpan seperti sebelumnya.",
    request: z.object({}),
    response: syncStatusLiveShape,
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<z.infer<typeof syncStatusLiveShape>> {
      const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
      if (!read.ok || read.content == null) return SYNC_STATUS_KOSONG;
      return parseSyncStatusLive(read.content) ?? SYNC_STATUS_KOSONG;
    },
  }),

  refreshFromGarmin: defineAction({
    description: "Meminta agen menjalankan sync.py (satu perintah sinkron deterministik Step 0.3) lalu menyimpan snapshot via saveSnapshotByRef (referensi berkas + verifikasi SHA-256, Step 0.4b; penutup D11: action membaca ekspektasi sendiri dari sync_status.json) HANYA jika exit code 0 — agen hanya mengirim syncId, tidak menyalin hash, ukuran, atau isi payload apa pun. Step 0.5b: agen WAJIB meneruskan runId run ini ke saveSnapshotByRef (fencing D24.3) dan meneruskan gateStatus (tiga nilai) + blocked (persisten, D22) dari sync_status.json ke finishRun pada semua jalur selesai (lulus, peringatan, blokir), serta tetap memanggil saveBlockedRunTests pada jalur blokir. Menerima pemicu opsional (manual/otomatis/dibuka/otomatis-susulan, default manual) yang diteruskan ke sync.py --trigger dan dicatat di record run; single-flight: bila sudah ada run sinkron berjalan, run itu yang dipakai. Pemicu manual dan cron 'otomatis' TIDAK ditahan oleh keadaan blokir (hanya sinkron-saat-dibuka yang ditahan, D22). Step 0.6a: SEBELUM menjalankan sync.py, agen WAJIB memeriksa permintaan pengaturan yang menunggu (settingsRequest di getDiagnostics/getDashboard): bila ada, eksekusi lewat CLI pipeline config_store.py (set --expected-version N --source pengaturan --reason \"Pengaturan Space\" --set jalur=nilai …, atau reset-defaults --expected-version N --source rollback --reason \"Kembalikan default dari Pengaturan\" TANPA --force), catat hasilnya lewat markSettingsRequest (diterapkan/ditolak — konflik versi ditolak dengan pesan versi berubah), lalu lanjutkan run sinkron seperti biasa agar snapshot baru terbit. Agen TIDAK PERNAH mengedit config.json secara langsung.",
    request: z.object({
      trigger: syncTriggerShape.optional(),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    // Perbaikan pengawas 2026-12-03: startSyncRun → applySweep membaca
    // sync_status.json sebagai bukti keadaan pipeline.
    privileged: [privileged.readGarminFile],
    async handler(ctx, args) {
      const trigger = args.trigger ?? "manual";
      const { run, spawned, reused, taskId } = await startSyncRun(ctx, {
        kind: "refresh",
        trigger,
        label: "Perbarui data (sync.py)",
      });
      if (reused) {
        return { started: true, taskId: null, runId: run.id, message: "Sinkron sudah berjalan — hanya satu proses yang aktif. Statusnya tampil di Diagnostik dan data baru muncul otomatis saat selesai." };
      }
      if (!spawned) {
        return { started: false, taskId: null, runId: run.id, message: "Pembaruan tidak bisa dimulai saat ini. Data terakhir tetap ditampilkan." };
      }
      return { started: true, taskId, runId: run.id, message: "Sinkron dimulai (sync.py) — status run tampil di Diagnostik dan data baru muncul otomatis saat selesai (biasanya beberapa menit; pengawas kini mengikuti keadaan pipeline, bukan batas kaku 10 menit)." };
    },
  }),

  resyncRecentDays: defineAction({
    description: "Meminta agen menjalankan sync.py --days N untuk menyinkron ulang N hari terakhir (menangkap data yang diperbarui Garmin belakangan), lalu menyimpan snapshot hanya jika exit code 0.",
    request: z.object({
      days: z.number().int().min(1, "Minimal 1 hari").max(31, "Maksimal 31 hari").optional(),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    // Perbaikan pengawas 2026-12-03: startSyncRun → applySweep membaca
    // sync_status.json sebagai bukti keadaan pipeline.
    privileged: [privileged.readGarminFile],
    async handler(ctx, args) {
      const days = args.days ?? 3;
      const { run, spawned, reused, taskId } = await startSyncRun(ctx, {
        kind: "resync",
        trigger: "manual",
        days,
        label: `Sinkron ulang ${days} hari terakhir (sync.py --days ${days})`,
      });
      if (reused) {
        return { started: true, taskId: null, runId: run.id, message: "Sinkron sudah berjalan — hanya satu proses yang aktif. Statusnya tampil di Diagnostik." };
      }
      if (!spawned) {
        return { started: false, taskId: null, runId: run.id, message: "Sinkron ulang tidak bisa dimulai saat ini. Data terakhir tetap ditampilkan." };
      }
      return { started: true, taskId, runId: run.id, message: `Sinkron ulang ${days} hari terakhir dimulai — status run tampil di Diagnostik (biasanya beberapa menit; pengawas kini mengikuti keadaan pipeline, bukan batas kaku 10 menit).` };
    },
  }),

  muatHasilSinkron: defineAction({
    description: "Memuat hasil sinkron Garmin yang SUDAH TERBIT tetapi belum termuat di aplikasi — tombol 'Muat hasil' di panel laporan sinkron depan (keputusan user 2026-12-03 13.30 WIB, pemulihan keadaan tertahan seperti insiden #63: run ditutup selesai sebelum menyimpan dan simpan susulan ditolak fencing D24). Membaca status pipeline langsung dari sync_status.json: sinkron terakhir harus selesai SUKSES (gate blokir/status gagal → keadaan 'terblokir', tidak ada snapshot baru untuk dimuat) dan lebih baru dari simpanan ('sudah-termut' bila tidak). Lalu membuat SATU run muat-hasil (loadSyncId) yang agennya HANYA memanggil saveSnapshotByRef — sync.py TIDAK dijalankan ulang. Single-flight: bila ada run sinkron berjalan, run itu yang dilaporkan ('sedang-berjalan'). Jalur otomatisnya hidup di applySweep (keputusanMuatHasil mode 'otomatis'); action ini jalur manualnya (mode 'manual': tanpa tenggang, boleh mengulang sesudah percobaan gagal).",
    request: z.object({}),
    response: muatHasilResponse,
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<z.infer<typeof muatHasilResponse>> {
      await applySweep(ctx);
      const diag = await readDiagnostics(ctx);
      const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
      const live = read.ok && read.content != null ? parseSyncStatusLive(read.content) : null;
      if (!live || !live.tersedia || live.syncId == null) {
        return { ok: false, keadaan: "tidak-ada", syncId: null, runId: null, message: "Status sinkron pipeline belum bisa dibaca — belum ada hasil yang bisa dimuat saat ini." };
      }
      const syncId = live.syncId;
      if (live.status === "gagal" || live.gate === "blokir") {
        return { ok: false, keadaan: "terblokir", syncId, runId: null, message: `Sinkron #${syncId} terblokir di gerbang — tidak ada snapshot baru yang terbit, jadi tidak ada hasil yang bisa dimuat. Selesaikan penyebab blokirnya, lalu Perbarui.` };
      }
      const storedSyncId = Math.max(diag.lastGate?.syncId ?? -1, diag.pipelineTests?.syncGate?.syncId ?? -1);
      if (storedSyncId >= syncId) {
        return { ok: true, keadaan: "sudah-termut", syncId, runId: null, message: `Hasil sinkron #${syncId} sudah termuat di aplikasi.` };
      }
      const berjalan = syncRunBerjalanView(diag.runs).run;
      if (berjalan) {
        return { ok: true, keadaan: "sedang-berjalan", syncId, runId: berjalan.id, message: "Ada run yang sedang berjalan — hasil terbaru dimuat lewat run itu. Tunggu sampai run itu selesai." };
      }
      if (live.status !== "sukses" || !live.finishedAt) {
        return { ok: false, keadaan: "tidak-ada", syncId, runId: null, message: "Sinkron belum selesai di pipeline — belum ada hasil baru yang bisa dimuat." };
      }
      const trig = live.trigger;
      const { run, spawned } = await mulaiRunMuatHasil(ctx, {
        syncId,
        trigger: trig === "otomatis" || trig === "dibuka" || trig === "otomatis-susulan" ? trig : "manual",
        label: `Muat hasil sinkron #${syncId}`,
        message: `Diminta dari tombol Muat hasil di laporan sinkron: memuat hasil sinkron #${syncId} yang sudah terbit (snapshot tersimpan masih sinkron #${storedSyncId >= 0 ? storedSyncId : "—"}) — sync.py tidak dijalankan ulang.`,
      });
      if (!spawned && run.status !== "berjalan") {
        return { ok: false, keadaan: "tidak-ada", syncId, runId: run.id, message: "Agen muat hasil tidak bisa dimulai saat ini. Coba lagi sebentar lagi." };
      }
      if (!spawned) {
        return { ok: true, keadaan: "sedang-berjalan", syncId, runId: run.id, message: "Muat hasil sinkron ini sudah sedang berjalan — tunggu sampai selesai." };
      }
      return { ok: true, keadaan: "dimulai", syncId, runId: run.id, message: `Muat hasil sinkron #${syncId} dimulai — agen sedang memuat snapshot yang sudah terbit ke aplikasi, tanpa sinkron ulang. Halaman terbarui sendiri begitu selesai.` };
    },
  }),

  finishRun: defineAction({
    description: "Menandai sebuah run Diagnostik (refresh / sinkron ulang / tes pipeline / key / terima penurunan) sebagai selesai atau gagal beserta pesannya; dipanggil oleh agen pelaksana run. Untuk run sinkron, agen juga mengirim hasil gerbang dari sync_status.json: gateResult (blokirGagal + missingRecords) dan — Step 0.5b — gateStatus (tiga nilai: lulus | lulus_dengan_peringatan | blokir) + blocked (objek blokir persisten {since, testId, reason, consecutive} atau null), yang disimpan sebagai keadaan gerbang terakhir (lastGate). gateStatus lulus/lulus_dengan_peringatan membersihkan blocked lama; gateStatus blokir menyimpan objek blocked apa adanya dan menandai run gateBlocked (sweep tidak membuat retry untuknya, D22). gateAccepted menandai penerimaan penurunan G01 selesai.",
    request: z.object({
      runId: z.string().trim().min(1, "runId tidak boleh kosong").max(80),
      status: z.enum(["selesai", "gagal"]),
      message: z.string().trim().max(2000).optional(),
      gateResult: z.object({
        status: z.string().nullable().optional(),
        blokirGagal: z.array(z.string().max(500)).max(20).optional(),
        peringatan: z.array(z.string().max(500)).max(20).optional(),
        missingRecords: missingRecordsShape.nullable().optional(),
        syncId: z.number().nullable().optional(),
        trigger: z.string().nullable().optional(),
      }).optional(),
      // Step 0.5b (D22): status gerbang tiga nilai + keadaan blokir
      // persisten dari sync_status.json, diteruskan agen pada SEMUA jalur
      // selesai (lulus, peringatan, blokir).
      gateStatus: gateStatusShape.optional(),
      blocked: blockedStateShape.nullable().optional(),
      gateAccepted: z.boolean().optional(),
    }),
    response: z.object({ ok: z.literal(true), found: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; found: boolean }> {
      // Status gerbang efektif: gateStatus eksplisit didahulukan; selain
      // itu status di dalam gateResult (dinormalkan ke tiga nilai).
      const gateStatus: GateStatus | null = args.gateStatus
        ?? (args.gateResult?.status ? normalizeGateStatus(args.gateResult.status) : null);
      const found = await finishRunRecord(ctx, args.runId, args.status, args.message ?? null, gateStatus === "blokir");
      if (args.gateResult || gateStatus) {
        const prev = (await readDiagnostics(ctx)).lastGate;
        // Aturan blokir (D22): status lulus / lulus dengan peringatan →
        // blocked disimpan null (blokir lama bersih). Status blokir →
        // objek blocked dari pipeline disimpan apa adanya; bila agen tidak
        // mengirimnya, keadaan blokir tersimpan sebelumnya dipertahankan.
        const blocked: BlockedState | null = gateStatus === "blokir"
          ? (args.blocked !== undefined ? args.blocked : (prev?.blocked ?? null))
          : null;
        // Jam selesai gerbang (ranAt, perbaikan 2026-12-03): gateResult
        // tidak membawanya — dipertahankan dari catatan sebelumnya HANYA
        // bila nomor sinkronnya sama; nomor baru → null (tidak ditebak).
        const syncIdEfektif = args.gateResult?.syncId ?? prev?.syncId ?? null;
        const ranAtEfektif = syncIdEfektif != null && syncIdEfektif === (prev?.syncId ?? null)
          ? (prev?.ranAt ?? null)
          : null;
        await writeDiagnostics(ctx, {
          lastGate: {
            status: gateStatus ?? args.gateResult?.status ?? prev?.status ?? null,
            blokirGagal: args.gateResult?.blokirGagal ?? prev?.blokirGagal ?? [],
            peringatan: args.gateResult?.peringatan ?? prev?.peringatan ?? [],
            missingRecords: args.gateResult?.missingRecords ?? prev?.missingRecords ?? null,
            syncId: syncIdEfektif,
            trigger: args.gateResult?.trigger ?? prev?.trigger ?? null,
            at: new Date().toISOString(),
            acceptedDrop: false,
            blocked,
            ranAt: ranAtEfektif,
          },
        });
      }
      if (args.gateAccepted && args.status === "selesai") {
        const diag = await readDiagnostics(ctx);
        if (diag.lastGate) {
          await writeDiagnostics(ctx, { lastGate: { ...diag.lastGate, acceptedDrop: true } });
        }
      }
      ctx.invalidateQueries();
      return { ok: true, found };
    },
  }),
  sweepSyncState: defineAction({
    description: "WP-5 (D174-G, R-DEV-08): menjalankan sapuan keadaan sinkron (applySweep — menandai run basi, memulihkan muat-hasil tertahan) sebagai action TERSENDIRI di jalur sinkron. getDashboard tidak lagi memanggilnya: dashboard murni baca. Mengembalikan ringkasan keadaan sesudah sapuan.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), jumlahRun: z.number(), adaRunBerjalan: z.boolean() }),
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<{ ok: true; jumlahRun: number; adaRunBerjalan: boolean }> {
      const diag = await applySweep(ctx);
      return { ok: true, jumlahRun: diag.runs.length, adaRunBerjalan: diag.runs.some((r) => r.status === "berjalan") };
    },
  }),
};
