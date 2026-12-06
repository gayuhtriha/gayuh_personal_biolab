// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";
import { asc, desc } from "drizzle-orm";

import * as schema from "../schema";
import { SEED_CHAT_CONTEXT, SEED_SNAPSHOT } from "../seedData";

import { privileged } from "@space/privileged";
import { parseStoredCompleteness } from "../lib/libS01";
import { activityDetailShape, glanceShape, layersShape, seriesPointShape, snapshotInsightsShape } from "../lib/libS02";
import type { SnapshotInsights } from "../lib/libS02";
import { chatContextStoredShape } from "../lib/libS06";
import { parseSeriAktivitas } from "../lib/libS08";
import type { SeriPoint } from "../lib/libS08";
import { laporanPdfUnduhanShape, loadLaporanPdfUnduhan } from "../lib/libS09";
import { pipelineTestsPenuhDariSnapshot } from "../lib/libS19";
import { planSyncStart, readDiagnostics, todayJakarta, writeDiagnostics } from "../lib/libS21";
import { computeFreshnessOut, decideOpenSync, gerbangTersimpanEfektif, nilaiKelayakanSusulanPagi, pemicuSinkronDiizinkan, startSyncRun } from "../lib/libS22";
import { todayCardInfo } from "../lib/libS23";
import { persistSnapshotPayload, snapshotFileShape } from "../lib/libS24";
import { dashboardResponse } from "../lib/libS27";

export const dashboardActions = {
  getDashboard: defineAction({
    description: "Mengambil ringkasan kesehatan Garmin: meta snapshot, 14 hari terakhir, aktivitas, blok insights dari pipeline (Step 0.6b — dihitung Python dari config.json dan disimpan sebagai singleton; null bila snapshot tersimpan belum membawanya) + schemaVersion kontrak snapshot tersimpan (D27), objek kesegaran (badge header Step 0.4; ambang dari config terpusat bila tersimpan, Step 0.6a), aturan judul kartu hari ini, keadaan gerbang terakhir (lastGate tiga nilai + blokir persisten, Step 0.5b/D22), asOf snapshot terakhir, blok config terpusat tersimpan (config — label & ambang D5 v2; null bila snapshot belum membawanya), blok followup susulan pagi, status permintaan pengaturan terakhir (settingsRequest), blok baselines 'Normal untukmu' tersimpan (Step 0.8/D32 — payload v3; null bila snapshot belum membawanya), dan blok lifeEvents tersimpan + daftar permintaan Jurnal (Step 0.9/D36 — payload v4; lifeEvents null bila snapshot belum membawanya), dan dua blok Step 0.9b (physicalStrainNeuralRecovery + ambientStrain tersimpan — payload v5; keduanya null bila snapshot belum membawanya, kartu At a Glance terkait disembunyikan), dan blok Step v1.0 sportsSummary7d tersimpan (payload v6; null bila snapshot belum membawanya — ambientStrain kini berbentuk status eksplisit v6, bentuk v5 lama terbaca null), dan tiga blok Step 0.10 (payload v7): healthRecords tersimpan (rekam medis MCU/lab untuk panel Catatan Medis; null bila snapshot belum membawanya), monthlyAggregates tingkat atas (agregat bulanan ringan, berbeda dari layers.monthlyAggregates), aiGuardrails tersimpan, dan daftar permintaan rekam medis (healthRecordRequests, pola agen dengan konfirmasi wajib). Membuka dashboard juga menjalankan sweep run basi. Sweep itu (applySweep) sejak keputusan user 2026-12-03 13.30 WIB juga memuat OTOMATIS hasil sinkron yang sudah terbit tetapi belum termuat — run muat-hasil ber-loadSyncId lewat keputusanMuatHasil mode 'otomatis' (insiden #63: run ditutup selesai sebelum menyimpan sehingga hasilnya tertahan tanpa pemulih); itu pemuatan berkas yang SUDAH terbit, bukan pemicu sinkron — sync.py tidak dijalankan, tidak ada data Garmin yang diambil — jadi flag pemicu sinkron di bawah tidak menahannya, dan panel laporan sinkron depan membawa tombol 'Muat hasil' (action muatHasilSinkron) untuk jalur manualnya. Keputusan user 2026-12-03 07:12 WIB: KEDUA pemicu sinkron otomatis saat dibuka DIMATIKAN lewat flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA (dataBasi & susulanPagi = false) — membuka/memuat dashboard TIDAK PERNAH memulai run sinkron dalam keadaan apa pun; sinkron hanya berjalan lewat tombol Perbarui (pemicu 'manual') atau permintaan lewat chat. Mekanismenya dipertahankan utuh agar bisa dihidupkan lagi lewat keputusan user baru: keputusan murni sinkron-saat-dibuka (bila data melewati ambang merah, tidak ada run berjalan, percobaan terakhir selesai > 1 jam lalu, DAN tidak ada blokir persisten aktif — blokir menahan sinkron otomatis ini saja) tetap dihitung decideOpenSync, dan kelayakan susulan pagi Step 0.6a (followup.perlu dan tidak berhenti/ditahan, gerbang tidak blokir, tidak ada run berjalan, percobaan susulan untuk tanggal target masih di bawah config.susulan.maksPercobaan) tetap dihitung nilaiKelayakanSusulanPagi — keduanya digerbang pemicuSinkronDiizinkan yang kini menolak keduanya. Tahap 2 W08 (D138-G): respons juga membawa blok polaWawasan tersimpan (pola keluarga W yang lolos gerbang statistik dari pipeline pola_wawasan.py; null selama snapshot belum membawanya — snapshot #62 & sebelumnya — sehingga kartu pola terbukti di Dashboard tidak dirender sama sekali).",
    request: z.object({}),
    response: dashboardResponse,
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<z.infer<typeof dashboardResponse>> {
      const db = ctx.db<typeof schema>();
      // WP-5 (D174-G, R-DEV-08 kemurnian baca): getDashboard kini MURNI
      // BACA — mutasi sapuan run basi (applySweep) DIPISAH keluar menjadi
      // action sweepSyncState tersendiri (domain syncGate) yang dipanggil
      // jalur sinkron & Diagnostik, bukan lagi dari pembacaan dashboard.
      let diag = await readDiagnostics(ctx);
      let freshness = computeFreshnessOut(diag, Date.now());
      // Sinkron saat dibuka: satu fungsi keputusan yang sama dengan tes F02.
      const lastAttemptFinishedAtMs = (() => {
        const fins = diag.runs
          .filter((r) => (r.kind === "refresh" || r.kind === "resync") && r.finishedAt)
          .map((r) => Date.parse(r.finishedAt ?? ""))
          .filter((n) => Number.isFinite(n));
        return fins.length ? Math.max(...fins) : null;
      })();
      // Step 0.5b (D22): keputusan yang sama kini juga menahan sinkron
      // saat dibuka bila keadaan blokir persisten aktif (lastGate.blocked).
      // Keputusan user 2026-12-03 07:12 WIB: pemicu ini DIMATIKAN lewat
      // flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi — keputusan
      // murni tetap dihitung (mekanisme utuh), tetapi run TIDAK pernah
      // dimulai dari pembukaan dashboard selama flag mati.
      const openDecision = decideOpenSync({
        level: freshness.level,
        anyRunBerjalan: freshness.anyRunBerjalan,
        lastAttemptFinishedAtMs,
        nowMs: Date.now(),
        blocked: diag.lastGate?.blocked ?? null,
      });
      if (openDecision.trigger && pemicuSinkronDiizinkan("dibuka")) {
        await startSyncRun(ctx, { kind: "refresh", trigger: "dibuka", label: "Perbarui data (sync.py) — otomatis saat dibuka" });
        diag = await readDiagnostics(ctx);
        freshness = computeFreshnessOut(diag, Date.now());
      }
      // Step 0.6a (butir E): sinkron susulan pagi — SESUDAH logika sapuan &
      // sinkron-saat-dibuka di atas. Mulai tepat SATU run "otomatis-susulan"
      // (mekanisme startSyncRun yang sama, single-flight) hanya bila blok
      // followup pipeline menyatakan perlu, tidak berhenti, tidak ditahan
      // (D22), gerbang tidak sedang blokir, tidak ada run sinkron berjalan,
      // dan jumlah run susulan untuk tanggal target masih di bawah
      // config.susulan.maksPercobaan. followup/config null → tidak mulai.
      // Keputusan user 2026-12-03 07:12 WIB: pemicu ini juga DIMATIKAN
      // lewat flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.susulanPagi —
      // kelayakan tetap dihitung fungsi murni yang sama
      // (nilaiKelayakanSusulanPagi, dikunci AG71) dengan diizinkan=false,
      // jadi cabang ini tidak pernah memulai run selama flag mati.
      const fu = diag.snapshotFollowup;
      const cfgSusulan = diag.snapshotConfig;
      const percobaanSusulan = fu
        ? diag.runs.filter(
          (r) => r.trigger === "otomatis-susulan" && r.followupDate === fu.untukTanggal,
        ).length
        : 0;
      const susulanLayak = nilaiKelayakanSusulanPagi({
        diizinkan: pemicuSinkronDiizinkan("otomatis-susulan"),
        followup: fu ? { perlu: fu.perlu === true, berhenti: fu.berhenti === true, ditahan: fu.ditahan === true } : null,
        configAda: cfgSusulan != null,
        gerbangBlokir: (diag.lastGate?.blocked ?? null) != null,
        adaRunAktif: planSyncStart(diag.runs, Date.now()) != null,
        percobaan: percobaanSusulan,
        maksPercobaan: cfgSusulan?.susulan.maksPercobaan ?? null,
      });
      if (susulanLayak && fu) {
        await startSyncRun(ctx, {
          kind: "refresh",
          trigger: "otomatis-susulan",
          label: "Sinkron susulan pagi (sync.py)",
          followupDate: fu.untukTanggal,
        });
        diag = await readDiagnostics(ctx);
        freshness = computeFreshnessOut(diag, Date.now());
      }
      const [metaRows, dayRows, actRows, glanceRows, detailRows, layerRows, insightRows] = await Promise.all([
        db.select().from(schema.snapshotMeta).limit(1),
        db.select().from(schema.dailyHealth).orderBy(asc(schema.dailyHealth.date)),
        db.select().from(schema.activities).orderBy(desc(schema.activities.startLocal)).limit(10),
        db.select().from(schema.atAGlance).limit(1),
        db.select().from(schema.activityDetails),
        db.select().from(schema.layers).limit(1),
        db.select().from(schema.insights).limit(1),
      ]);
      const meta = metaRows[0] ?? null;
      const days = dayRows.map((r) => ({
        date: r.date,
        steps: r.steps, stepGoal: r.stepGoal, distanceMeters: r.distanceMeters, floorsAscended: r.floorsAscended,
        caloriesTotal: r.caloriesTotal, caloriesActive: r.caloriesActive, caloriesResting: r.caloriesResting,
        restingHeartRate: r.restingHeartRate,
        minHeartRate: r.minHeartRate, maxHeartRate: r.maxHeartRate, stressAvg: r.stressAvg, stressMax: r.stressMax,
        stressQualifier: r.stressQualifier,
        stressRestProportion: r.stressRestProportion, stressLowProportion: r.stressLowProportion,
        stressMediumProportion: r.stressMediumProportion, stressHighProportion: r.stressHighProportion,
        bodyBatteryMax: r.bodyBatteryMax, bodyBatteryMin: r.bodyBatteryMin, bodyBatteryLatest: r.bodyBatteryLatest,
        bodyBatteryCharged: r.bodyBatteryCharged, bodyBatteryDrained: r.bodyBatteryDrained,
        intensityModerate: r.intensityModerate, intensityVigorous: r.intensityVigorous, intensityTotal: r.intensityTotal,
        sleepSeconds: r.sleepSeconds, sleepDeepSeconds: r.sleepDeepSeconds, sleepLightSeconds: r.sleepLightSeconds,
        sleepRemSeconds: r.sleepRemSeconds, sleepAwakeSeconds: r.sleepAwakeSeconds, sleepScore: r.sleepScore,
        sleepAvgSpO2: r.sleepAvgSpO2, sleepAvgHeartRate: r.sleepAvgHeartRate,
        sleepStartLocal: r.sleepStartLocal, sleepEndLocal: r.sleepEndLocal,
        hrvLastNightAvg: r.hrvLastNightAvg, hrvWeeklyAvg: r.hrvWeeklyAvg, hrvStatus: r.hrvStatus,
        hrvBaselineLow: r.hrvBaselineLow, hrvBaselineHigh: r.hrvBaselineHigh,
        // Step 0.9 (D7): respirasi tidur & bangun tersimpan (null pra-v4).
        respirasiTidur: r.respirasiTidur, respirasiBangun: r.respirasiBangun,
        completeness: parseStoredCompleteness(r.completeness),
        hrOutlier: r.hrOutlier == null ? null : r.hrOutlier === 1,
      }));
      const activities = actRows.map((r) => ({
        id: r.id, name: r.name, type: r.type, startLocal: r.startLocal, location: r.location,
        distanceMeters: r.distanceMeters, durationSeconds: r.durationSeconds, calories: r.calories,
        avgHeartRate: r.avgHeartRate, maxHeartRate: r.maxHeartRate, avgSpeedMps: r.avgSpeedMps,
        elevationGain: r.elevationGain, steps: r.steps, trainingEffectLabel: r.trainingEffectLabel,
        aerobicTrainingEffect: r.aerobicTrainingEffect,
        // Step 0.7: kategori/tampilan/outlier tersimpan (null pra-0.7).
        kategori: r.kategori, kategoriLabel: r.kategoriLabel,
        tampilan: ((): string[] | null => {
          if (!r.tampilan) return null;
          try {
            const p = JSON.parse(r.tampilan) as unknown;
            return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : null;
          } catch {
            return null;
          }
        })(),
        hrOutlier: r.hrOutlier == null ? null : r.hrOutlier === 1,
        hrOutlierPeak: r.hrOutlierPeak,
        avgCadenceSpm: r.avgCadenceSpm, avgPower: r.avgPower,
      }));

      // Step 0.6b: insights TIDAK lagi dihitung di sini — bloknya dibaca
      // dari simpanan singleton yang ditulis jalur simpan snapshot
      // (dihitung pipeline Python dari config.json). Payload rusak → null.
      const storedInsights = ((): SnapshotInsights | null => {
        const row = insightRows[0];
        if (!row) return null;
        try {
          const p = snapshotInsightsShape.safeParse(JSON.parse(row.payload));
          return p.success ? p.data : null;
        } catch {
          return null;
        }
      })();

      return {
        hasData: days.length > 0,
        meta: meta ? {
          generatedForDate: meta.generatedForDate,
          rangeStart: meta.rangeStart,
          rangeEnd: meta.rangeEnd,
          ownerFullName: meta.ownerFullName,
          updatedAt: meta.updatedAt.toISOString(),
        } : null,
        days,
        activities,
        insights: storedInsights,
        schemaVersion: meta?.schemaVersion ?? null,
        atAGlance: (() => {
          const gRow = glanceRows[0];
          if (!gRow) return null;
          try {
            return glanceShape.parse(JSON.parse(gRow.payload));
          } catch {
            return null;
          }
        })(),
        activityDetails: (() => {
          const out: Record<string, z.infer<typeof activityDetailShape>> = {};
          for (const r of detailRows) {
            try {
              out[String(r.id)] = activityDetailShape.parse(JSON.parse(r.payload));
            } catch {
              // baris detail rusak dilewati, daftar aktivitas tetap tampil
            }
          }
          return out;
        })(),
        layers: (() => {
          const lRow = layerRows[0];
          if (!lRow) return null;
          try {
            return layersShape.parse(JSON.parse(lRow.payload));
          } catch {
            return null;
          }
        })(),
        freshness,
        todayCard: todayCardInfo(
          days[days.length - 1]?.date ?? null,
          todayJakarta(),
          freshness.lastSyncAt ?? (meta ? meta.updatedAt.toISOString() : null),
        ),
        lastGate: diag.lastGate,
        // Gerbang EFEKTIF (perbaikan 2026-12-03): sejak SI-29 blok tes
        // pendamping membawa syncGate null — gerbang tampilan diturunkan
        // dari lastGate + blok tes (gerbangTersimpanEfektif, AG85).
        syncGate: gerbangTersimpanEfektif(diag),
        snapshotAsOf: diag.snapshotAsOf,
        config: diag.snapshotConfig,
        followup: diag.snapshotFollowup,
        settingsRequest: diag.settingsRequest,
        syncLogEndpoints: diag.syncLogEndpoints,
        olahragaInfo: diag.olahragaInfo,
        baselines: diag.baselines,
        lifeEvents: diag.lifeEvents,
        lifeEventRequests: diag.lifeEventRequests,
        physicalStrainNeuralRecovery: diag.physicalStrain,
        ambientStrain: diag.ambientStrain,
        sportsSummary7d: diag.sportsSummary,
        healthRecords: diag.healthRecords,
        monthlyAggregates: diag.monthlyAggregates,
        aiGuardrails: diag.aiGuardrails,
        healthRecordRequests: diag.healthRecordRequests,
        dailyHistoryCompact: diag.dailyHistoryCompact,
        fiturGelombang1: diag.fiturGelombang1,
        wawasanAtAGlance: diag.wawasanAtAGlance,
        analisisPascaOlahraga: diag.analisisPascaOlahraga,
        kartuHarian: diag.kartuHarian,
        polaWawasan: diag.polaWawasan,
        pitaHrv: diag.pitaHrv,
        hrMalam: diag.hrMalam,
        kerataanMinggu: diag.kerataanMinggu,
        petaPanasDetakJam: diag.petaPanasDetakJam,
        kesiapan: diag.kesiapan,
        bebanLatihan: diag.bebanLatihan,
        pelatihTidur: diag.pelatihTidur,
        briefMalam: diag.briefMalam,
        konteksHidup: diag.konteksHidup,
        kecerdasanLari: diag.kecerdasanLari,
        stresResiliensi: diag.stresResiliensi,
        radarAnomali: diag.radarAnomali,
        healthspan: diag.healthspan,
        rencanaAdaptif: diag.rencanaAdaptif,
        // WP-9 (D179-G): tujuh blok plugin FP-01..FP-07 tersimpan
        // (null selama snapshot belum membawanya → kartu plugin
        // dirender klien sebagai keadaan belum tersedia jujur).
        keteraturanSirkadian: diag.keteraturanSirkadian,
        kecerdasanIntermiten: diag.kecerdasanIntermiten,
        efisiensiTermalAqi: diag.efisiensiTermalAqi,
        simulatorKeputusan: diag.simulatorKeputusan,
        eksperimenMandiri: diag.eksperimenMandiri,
        detektorOverreaching: diag.detektorOverreaching,
        trajektoriKlinisMcu: diag.trajektoriKlinisMcu,
      };
    },
  }),

  seedInitialSnapshot: defineAction({
    description: "Mengisi data awal Space HANYA dari FIKSTUR SINTETIS WP-1 (Transformasi v3.0, D170-G): SEED_SNAPSHOT di server/src/seedData.ts adalah data fiktif 3 hari (isSyntheticFixture: true, ownerFullName 'Pengguna Sintetis', schemaVersion 7, bentuk skema yang sama) — BUKAN data pengguna nyata. PENJAGA WP-1: handler ini MENOLAK (melempar error, tanpa menulis apa pun) bila snapshot_meta sudah memuat snapshot sinkron nyata, yaitu baris meta yang pemiliknya BUKAN 'Pengguna Sintetis'; seed sintetis tidak pernah menimpa data nyata. Bila meta kosong atau masih fikstur sintetis, persist berjalan lewat jalur persist lengkap yang sama dengan saveSnapshotByRef (idempotent).",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), days: z.number(), activities: z.number() }),
    async handler(ctx): Promise<{ ok: true; days: number; activities: number }> {
      // PENJAGA WP-1 (R-DEV-03): baca snapshot_meta SEBELUM parse/persist
      // apa pun. Meta yang pemiliknya bukan fikstur sintetis dianggap
      // snapshot sinkron NYATA (satu-satunya jalur data nyata adalah
      // saveSnapshotByRef dari snapshot.json pipeline) — seed DITOLAK
      // dan tidak ada satu baris pun yang ditulis.
      const dbSeed = ctx.db<typeof schema>();
      const metaSeedRows = await dbSeed.select().from(schema.snapshotMeta).limit(1);
      const metaSeedAda = metaSeedRows[0] ?? null;
      if (metaSeedAda && metaSeedAda.ownerFullName !== "Pengguna Sintetis") {
        throw new Error("seedInitialSnapshot DITOLAK (penjaga WP-1): snapshot_meta sudah memuat snapshot sinkron nyata (pemilik bukan fikstur sintetis) — seed sintetis tidak pernah menimpa data nyata. Pakai jalur saveSnapshotByRef untuk memuat snapshot pipeline.");
      }
      const parsed = snapshotFileShape.safeParse(SEED_SNAPSHOT);
      if (!parsed.success) {
        throw new Error("SEED_SNAPSHOT tidak sesuai skema snapshot Space");
      }
      const snap = parsed.data;
      const saved = await persistSnapshotPayload(ctx, {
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
        insights: snap.insights ?? null,
        schemaVersion: snap.schemaVersion ?? null,
        syncLogEndpoints: snap.syncLogEndpoints ?? undefined,
        olahragaInfo: snap.olahragaInfo,
        baselines: snap.baselines,
        lifeEvents: snap.lifeEvents,
        physicalStrain: snap.physicalStrainNeuralRecovery,
        ambientStrain: snap.ambientStrain,
        sportsSummary: snap.sportsSummary7d,
        healthRecords: snap.healthRecords,
        monthlyAggregates: snap.monthlyAggregates,
        aiGuardrails: snap.aiGuardrails,
        dailyHistoryCompact: snap.dailyHistoryCompact,
        fiturGelombang1: snap.fiturGelombang1,
        wawasanAtAGlance: snap.wawasanAtAGlance,
        konteksChat: snap.konteksChat,
        penghubungKejadian: snap.penghubungKejadian,
        polaWawasan: snap.polaWawasan,
        pitaHrv: snap.pitaHrv,
        hrMalam: snap.hrMalam,
        kerataanMinggu: snap.kerataanMinggu,
        petaPanasDetakJam: snap.petaPanasDetakJam,
        analisisPascaOlahraga: snap.analisisPascaOlahraga,
        kartuHarian: snap.kartuHarian,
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
      });
      // Gelombang 5: berkas konteks chat (SEED_CHAT_CONTEXT) disimpan
      // sebagai bahan konteks askAi; asOf-nya dicatat terpisah agar
      // Diagnostik bisa membandingkannya dengan asOf snapshot.
      const ccParsed = chatContextStoredShape.safeParse(SEED_CHAT_CONTEXT);
      if (ccParsed.success) {
        await writeDiagnostics(ctx, {
          chatContext: ccParsed.data,
          chatContextAsOf: typeof (SEED_CHAT_CONTEXT as { asOf?: unknown }).asOf === "string" ? ((SEED_CHAT_CONTEXT as { asOf?: string }).asOf ?? null) : null,
        });
      }
      ctx.invalidateQueries();
      return { ok: true, days: saved.days, activities: saved.activities };
    },
  }),

  // SI-30 (D142-G): muat seri grafik SATU aktivitas dari berkas
  // pendamping seri_aktivitas/<id>.json lewat privileged (id digit
  // ketat). Dipanggil halaman detail aktivitas HANYA bila detailnya
  // membawa seriesRef; detail lama memakai seri tertanam dan tidak
  // memanggil ini. Berkas hilang/rusak/hash tak cocok → ok=false
  // dengan alasan jujur; UI menampilkan keadaan "seri tidak
  // tersedia", bukan grafik palsu.
  getActivitySeries: defineAction({
    description: "Memuat seri grafik satu aktivitas dari berkas pendamping seri_aktivitas/<id>.json (SI-30): membaca lewat privileged readActivitySeries, memverifikasi SHA-256 berkas terhadap expectedSha256 dari seriesRef snapshot bila diberikan, dan mem-parse {activityId, series} dengan id yang harus sama. Mengembalikan ok=false + alasan jujur bila berkas tidak tersedia/rusak/tidak cocok.",
    request: z.object({
      activityId: z.string().min(1).max(20),
      expectedSha256: z.string().max(64).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      series: z.array(seriesPointShape).nullable(),
      nTitik: z.number(),
      reason: z.string().nullable(),
    }),
    privileged: [privileged.readActivitySeries],
    async handler(ctx, args): Promise<{ ok: boolean; series: SeriPoint[] | null; nTitik: number; reason: string | null }> {
      const read = await ctx.executePrivileged(privileged.readActivitySeries, { activityId: args.activityId });
      if (!read.ok || read.content == null) {
        return { ok: false, series: null, nTitik: 0, reason: "berkas seri aktivitas tidak tersedia" };
      }
      if (args.expectedSha256 && read.sha256 !== args.expectedSha256) {
        return { ok: false, series: null, nTitik: 0, reason: "berkas seri tidak cocok dengan rujukan snapshot" };
      }
      const series = parseSeriAktivitas(read.content, args.activityId);
      if (!series) {
        return { ok: false, series: null, nTitik: 0, reason: "berkas seri aktivitas tidak terbaca" };
      }
      return { ok: true, series, nTitik: series.length, reason: null };
    },
  }),

  getLaporanPdfUnduhan: defineAction({
    description: "Menyiapkan unduhan SUNGGUHAN tiga laporan PDF pipeline (report_engine.py, M13) untuk kartu Dashboard 'Laporan PDF'. D183-G Bagian 1(d): SEBELUM membaca, kesegaran diperiksa SATU kali lewat privileged ensureLaporanSegar (jembatan laporan_kesegaran.py — meregenerasi ketiga format sendiri bila penunjuk tertinggal dari sinkron lulus terakhir / tanggal data tersedia terakhir; gagal-lunak, unduhan tetap lanjut dari penunjuk apa adanya). Lalu ketiga berkas yang DITUNJUK laporan_terbaru.json dibaca lewat privileged readReportPdf (daftar putih per format), magic %PDF- diverifikasi, byte disimpan sebagai blob Space application/pdf dengan kunci nama berkas AKTUAL, dan URL unduh per format dikembalikan beserta nama berkas, teks periode, dan tanggal terbit yang DITURUNKAN dari berkas + data_sampai penunjuk (tidak ada label bertanggal beku). Berkas yang gagal dibaca kembali dengan urlUnduh=null agar UI menampilkannya tanpa tautan (tidak ada tombol unduh palsu).",
    request: z.object({}),
    response: laporanPdfUnduhanShape,
    privileged: [privileged.readReportPdf, privileged.ensureLaporanSegar],
    async handler(ctx): Promise<z.infer<typeof laporanPdfUnduhanShape>> {
      return loadLaporanPdfUnduhan(ctx);
    },
  }),
};
