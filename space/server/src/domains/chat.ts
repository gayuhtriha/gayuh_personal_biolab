// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";

import * as schema from "../schema";



import type { AnswerTiming } from "../lib/libS06";
import { chatHistoryWindow } from "../lib/libS12";

import { CHAT_ORIGIN_BAWAAN } from "../lib/libS14";
import { buildAiChatUserPrompt } from "../lib/libS15";
import { ekstrakBlokLogger, prosesUsulanLogger } from "../lib/libS18";
import { readDiagnostics, writeDiagnostics } from "../lib/libS21";

import { avg, fmtH, round1 } from "../lib/libS24";
import { spawnHistoryQuery } from "../lib/libS25";
import { buildCheckerSnapshot, chatMessageOut, terapkanCekAngka } from "../lib/libS26";
import { assembleAiChat, buildChatContextUserPrompt, jejakBarisDariJson } from "../lib/libS27";

export const chatActions = {
  getChatHistory: defineAction({
    description: "Mengambil riwayat percakapan chat AI Garmin yang tersimpan.",
    request: z.object({}),
    response: z.object({ messages: z.array(chatMessageOut) }),
    async handler(ctx): Promise<{ messages: z.infer<typeof chatMessageOut>[] }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.chatMessages).orderBy(asc(schema.chatMessages.createdAt), asc(schema.chatMessages.id)).limit(120);
      return {
        messages: rows.map((r) => {
          const jejak = jejakBarisDariJson(r.jejak ?? null);
          return {
            id: r.id,
            role: r.role as "user" | "assistant",
            content: r.content,
            origin: r.origin ?? null,
            createdAt: r.createdAt.toISOString(),
            jejakBaris: jejak.baris,
            cekRingkasan: jejak.ringkasan,
          };
        }),
      };
    },
  }),

  clearChat: defineAction({
    description: "Menghapus seluruh riwayat chat AI dan memulai percakapan baru.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chatMessages);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  askAi: defineAction({
    description: "Menjawab pertanyaan pengguna tentang data Garmin mereka dengan routing 3 layer: Layer 1 (14 hari) untuk harian, Layer 2 (agregat bulanan + rekor) untuk tren, dan query Layer 3 terpicu untuk tanggal/bulan spesifik di luar 14 hari. Konteks juga memuat keadaan data (asOf, gerbang, umur data) dan — Step 0.5c (D21) — daftar tanggal berfinalitas SEMENTARA di jendela 14 hari dari field finality payload beserta instruksi bahwa jawaban yang memakai tanggal-tanggal itu harus menyebut datanya masih sementara. Step 0.6a (D5 v2): konteks juga memuat tabel kategori stres dan kamus istilah (HRV + fase tidur) yang disusun DINAMIS dari blok config tersimpan (buildAiConfigContext) beserta versi config-nya — tidak ada tabel ambang tertulis di prompt. Patch v0.10.1: payload data yang dikirim ke model adalah KONTEKS RAMPING buildAiChatContext (< 30 KB — hariIni, agregat 7 hari terhitung kode, strainRecovery, sportsSummary7d, monthlyAggregates, healthRecords, lifeEvents 14 hari; aiGuardrails hanya mode normal), BUKAN snapshot utuh; instruksi sistem dibangun buildAiSystemInstruction per mode — persona natural percakapan, pagar longgar non-medis, eksplorasi eksternal, deep-path ketat HANYA untuk pertanyaan medis/MCU (deteksi kata kunci deterministik), dan mode Unhinged (argumen unhinged=true dari pil klien: persona fun/witty, eksternal bebas, aiGuardrails dikeluarkan dari konteks; batas keras anti-karang angka berlaku di semua mode). Runtime inference tidak mengekspos temperature — persona murni level instruksi. Patch v0.10.2: konteks v2 — matchedEvidence (detektor kausalitas deterministik extractQueryEvidence) menjadi key PERTAMA konteks bila pertanyaan mengikat ke tanggal ekstrem konkret, dan SELURUH dailyHistoryCompact (indeks harian padat hingga 365 hari) disertakan; instruksi sistem dipadatkan < 350 kata dengan guardrail Default MINIMALIS (tanpa aturan kecukupan sampel performa/harian; deep-path hanya aturan klinis tunggal larangan mengarang angka lab/MCU + kutip persis); riwayat percakapan yang dikirim = 20 pesan terakhir; perakitan konteks kini bersama getGeminiChatBundle lewat assembleAiChat.",
    request: z.object({
      question: z.string().trim().min(1, "Pertanyaan tidak boleh kosong").max(1000, "Pertanyaan terlalu panjang (maks 1000 karakter)"),
      history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(20).optional(),
      // Patch v0.10.1: keadaan pil Unhinged dari klien (state UI per
      // sesi chat, TIDAK disimpan ke snapshot). true → mode Unhinged.
      unhinged: z.boolean().optional(),
    }),
    response: z.object({
      answer: z.string(),
      userMessage: chatMessageOut,
      assistantMessage: chatMessageOut,
      pendingHistoryQuery: z.object({ requestId: z.string(), params: z.string() }).nullable(),
    }),
    async handler(ctx, args): Promise<{ answer: string; userMessage: z.infer<typeof chatMessageOut>; assistantMessage: z.infer<typeof chatMessageOut>; pendingHistoryQuery: { requestId: string; params: string } | null }> {
      const db = ctx.db<typeof schema>();
      const question = args.question.trim();
      // Gelombang 5 Bagian 4: pencatatan waktu jawab v1 (tahapMs).
      const tMulai = Date.now();

      // Patch v0.10.2: perakitan konteks chat BERSAMA dengan jalur
      // Direct Gemini lewat assembleAiChat — Layer 1 (14 hari) + Layer 2
      // + blok diagnostics tersimpan (strain, sports, monthly,
      // healthRecords, lifeEvents, aiGuardrails, dailyHistoryCompact,
      // baselines, ambientStrain); routing Layer 3 dihitung di sana.
      // Data mentah harian di luar 14 hari TIDAK dimuat (prinsip 3
      // layer). Riwayat tersimpan dibaca di sini sebagai cadangan bila
      // klien tidak mengirim riwayat.
      const isUnhinged = args.unhinged === true;
      const [assembly, storedHistory] = await Promise.all([
        assembleAiChat(ctx, question, isUnhinged),
        db.select().from(schema.chatMessages).orderBy(asc(schema.chatMessages.createdAt), asc(schema.chatMessages.id)).limit(40),
      ]);
      const tKonteks = Date.now();

      // --- Routing Layer 3: tanggal/bulan spesifik di luar 14 hari ---
      const historyParams = assembly.historyParams;
      if (historyParams) {
        const firstDate = assembly.layersFirstDate ?? "2026-10-01";
        const requestId = await spawnHistoryQuery(ctx, question, historyParams);
        const placeholder = requestId
          ? `Pertanyaan ini menyangkut data di luar 14 hari terakhir, jadi saya cari dulu di **database historis lengkap (Layer 3)** — data Garmin kamu sejak **${firstDate}**. Saya jalankan query \`${historyParams}\` sekarang; begitu hasilnya masuk, saya jawab dengan angka dan tanggal aslinya di sini.`
          : `Pertanyaan ini butuh pencarian di database historis lengkap (sejak ${firstDate}), tapi pencarian otomatis sedang tidak bisa dimulai. Data 14 hari terakhir tidak cukup untuk menjawabnya dengan jujur — coba lagi sebentar ya.`;
        const nowP = new Date();
        const [insUserP] = await db.insert(schema.chatMessages).values({ role: "user", content: question, createdAt: nowP }).returning({ id: schema.chatMessages.id });
        const [insAsstP] = await db.insert(schema.chatMessages).values({ role: "assistant", content: placeholder, origin: CHAT_ORIGIN_BAWAAN, createdAt: new Date(nowP.getTime() + 1) }).returning({ id: schema.chatMessages.id });
        ctx.invalidateQueries();
        return {
          answer: placeholder,
          userMessage: { id: insUserP?.id ?? 0, role: "user" as const, content: question, origin: null, createdAt: nowP.toISOString() },
          assistantMessage: { id: insAsstP?.id ?? 0, role: "assistant" as const, content: placeholder, origin: CHAT_ORIGIN_BAWAAN, createdAt: new Date(nowP.getTime() + 1).toISOString() },
          pendingHistoryQuery: requestId ? { requestId, params: historyParams } : null,
        };
      }

      const days = assembly.days;
      const today = days[days.length - 1] ?? null;
      const last14 = days;

      // Instruksi sistem per mode + konteks v2 datang dari perakitan
      // bersama (assembleAiChat): persona natural; mode Default
      // minimalis + deep-path klinis tunggal hanya bila pertanyaan
      // medis/MCU; mode Unhinged fun/witty + eksternal bebas; segmen
      // KAUSALITAS bila matchedEvidence ada. Temperature TIDAK
      // diteruskan ke inference — runtime tidak mengeksposnya (lihat
      // AI_CHAT_GENERATION_TUNING); persona murni level instruksi.
      const systemPrompt = assembly.systemInstruction;

      // Agregat untuk JAWABAN CADANGAN berbasis data asli bila model
      // gagal. WP-2 (D171-G): agregat KONTEKS utama tidak lagi
      // dihitung server sama sekali (konteks resmi = chat_context
      // .json pipeline); yang tersisa di sini HANYA agregat jawaban
      // cadangan darurat dari baris harian terbitan pipeline yang
      // tersimpan — dipertahankan agar fitur jawaban cadangan tetap
      // bekerja, dan dicatat terbuka di laporan WP-2.
      const avgSleep14 = avg(last14.map((d) => d.sleepSeconds ? d.sleepSeconds / 3600 : null));
      const avgHrv14 = avg(last14.map((d) => d.hrvLastNightAvg));
      const shortNights = last14.filter((d) => (d.sleepSeconds ?? 999999) < 6 * 3600).length;
      const sleepVals = last14.filter((d) => d.sleepSeconds != null);
      let bestSleep = sleepVals[0] ?? null;
      let worstSleep = sleepVals[0] ?? null;
      for (const d of sleepVals) {
        if ((d.sleepSeconds ?? 0) > (bestSleep?.sleepSeconds ?? -1)) bestSleep = d;
        if ((d.sleepSeconds ?? Infinity) < (worstSleep?.sleepSeconds ?? Infinity)) worstSleep = d;
      }

      // Blok data untuk prompt dirakit buildAiChatUserPrompt dari
      // perakitan bersama: keadaan data (kesegaran D22 + finalitas D21)
      // + kamus istilah config (D5 v2) + KONTEKS v2 JSON (matchedEvidence
      // pertama bila ada, dailyHistoryCompact utuh). Tidak ada baris
      // harian penuh, detail aktivitas, At a Glance, atau blok Layer 2
      // mentah di jalur kirim ini.
      // Riwayat percakapan: kiriman klien didahulukan, cadangan dari
      // simpanan — SELALU dipotong ke 20 pesan terakhir (Patch v0.10.2).
      const historyForPrompt = (args.history && args.history.length > 0)
        ? chatHistoryWindow(args.history)
        : chatHistoryWindow(storedHistory.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })));

      const historyText = historyForPrompt.length
        ? historyForPrompt.map((h) => `${h.role === "user" ? "Pengguna" : "Asisten"}: ${h.content}`).join("\n")
        : "(belum ada riwayat)";

      // Gelombang 5: jalur konteks padat memakai prompt bahan konteks
      // chat; cadangan (berkas konteks belum ada) memakai perakitan
      // lama dari snapshot.
      const fullPrompt = assembly.chatContextText
        ? buildChatContextUserPrompt({
            ownerFullName: assembly.meta?.ownerFullName ?? null,
            freshnessLines: assembly.freshnessLines,
            sementaraCtx: assembly.sementaraCtx,
            konteksTeks: assembly.chatContextText,
            historyText,
            question,
          })
        : buildAiChatUserPrompt({
            ownerFullName: assembly.meta?.ownerFullName ?? null,
            periodText: assembly.periodText,
            freshnessLines: assembly.freshnessLines,
            sementaraCtx: assembly.sementaraCtx,
            configCtx: assembly.configCtx,
            slimContext: assembly.slimContext,
            historyText,
            question,
          });

      let answer: string;
      try {
        const result = await ctx.inference.complete(fullPrompt, {
          system: systemPrompt,
          schema: z.string(),
          timeout_secs: 60,
        });
        answer = typeof result === "string" ? result.trim() : String(result).trim();
        if (!answer) throw new Error("Jawaban kosong");
      } catch {
        // Fallback berbasis data asli bila model gagal — tetap menyebut angka konkret, bukan karangan
        if (!today) {
          answer = "Maaf, saya belum bisa menganalisis karena data Garmin kamu belum tersedia di Space ini. Coba tekan tombol Perbarui dulu, lalu tanyakan lagi ya.";
        } else {
          answer = `Maaf, analisis AI sedang tidak tersedia saat ini, tapi ini ringkasan cepat dari data asli kamu per ${today.date}:\n\n- **Langkah hari ini:** ${today.steps ?? "—"} dari target ${today.stepGoal ?? "—"}\n- **Tidur semalam:** ${fmtH(today.sleepSeconds)} (skor ${today.sleepScore ?? "—"}), rata-rata 14 hari ${round1(avgSleep14)} jam — ${shortNights} dari ${last14.length} malam di bawah 6 jam\n- **HRV:** ${today.hrvLastNightAvg ?? "—"} ms (rata-rata 14 hari ${round1(avgHrv14)} ms), **Resting HR:** ${today.restingHeartRate ?? "—"} bpm\n- **Body Battery:** maks ${today.bodyBatteryMax ?? "—"}, terakhir ${today.bodyBatteryLatest ?? "—"}; **Stres:** ${today.stressAvg ?? "—"}/100\n- **Malam terbaik:** ${bestSleep?.date ?? "—"} (${fmtH(bestSleep?.sleepSeconds)}), **terburuk:** ${worstSleep?.date ?? "—"} (${fmtH(worstSleep?.sleepSeconds)})\n\nCoba tanyakan lagi sebentar lagi untuk analisis lengkapnya.`;
        }
      }

      const tModel = Date.now();
      // SI-72 (D167-G): blok ```logger pada jawaban model diekstrak
      // SEBELUM pemeriksa angka berjalan (isi JSON-nya bukan teks
      // tampil) — blok dibuang dari teks, usulannya diproses kode
      // sesudah pemeriksaan, dan struk terhitung ditempel di akhir.
      const ekstrakLogger = ekstrakBlokLogger(answer);
      answer = ekstrakLogger.bersih;
      // Gelombang 5 (D87-G): PEMERIKSA ANGKA ditegakkan pada jawaban
      // (termasuk jawaban cadangan berbasis data) sebelum tampil &
      // tersimpan. Keluaran yang tampil = teksFinal pemeriksa;
      // gagal-tertutup di dalam terapkanCekAngka.
      const diagCek = await readDiagnostics(ctx);
      const [glanceRowsCek, layerRowsCek] = await Promise.all([
        db.select().from(schema.atAGlance).limit(1),
        db.select().from(schema.layers).limit(1),
      ]);
      let glanceRaw: Record<string, unknown> | null = null;
      let layersRaw: Record<string, unknown> | null = null;
      try {
        const g = glanceRowsCek[0]?.payload;
        if (g) glanceRaw = JSON.parse(g) as Record<string, unknown>;
      } catch { glanceRaw = null; }
      try {
        const l = layerRowsCek[0]?.payload;
        if (l) layersRaw = JSON.parse(l) as Record<string, unknown>;
      } catch { layersRaw = null; }
      const checkerSnap = buildCheckerSnapshot({
        diag: diagCek,
        days: assembly.days.map((d) => ({
          date: d.date, steps: d.steps, restingHeartRate: d.restingHeartRate,
          stressAvg: d.stressAvg, sleepSeconds: d.sleepSeconds, sleepScore: d.sleepScore,
          hrvLastNightAvg: d.hrvLastNightAvg, bodyBatteryLatest: d.bodyBatteryLatest,
          bodyBatteryMax: d.bodyBatteryMax, bodyBatteryCharged: d.bodyBatteryCharged,
          respirasiTidur: d.respirasiTidur, distanceMeters: d.distanceMeters,
          caloriesTotal: d.caloriesTotal,
        })),
        glanceRaw,
        layersRaw,
        generatedForDate: assembly.meta?.generatedForDate ?? null,
      });
      const cek = terapkanCekAngka(answer, checkerSnap, assembly.chatContext, null);
      answer = cek.teksFinal;
      const tCek = Date.now();

      // SI-72 (D167-G): usulan logger dari blok model diproses kode —
      // divalidasi prepareLifeEventRequest, dicatat sebagai permintaan
      // menunggu, dan struk satu baris per entri (disusun kode dari
      // permintaan yang benar-benar tercatat) ditempel di akhir
      // jawaban. Tanpa blok → tidak ada perubahan apa pun.
      if (ekstrakLogger.usulan.length > 0) {
        const strukLogger = await prosesUsulanLogger(ctx, ekstrakLogger.usulan, diagCek);
        if (strukLogger.length > 0) {
          answer = `${answer}\n\n${strukLogger.join("\n")}`;
        }
      }

      const now = new Date();
      const userMsg = { role: "user" as const, content: question, createdAt: now };
      const assistantMsg = { role: "assistant" as const, content: answer, origin: CHAT_ORIGIN_BAWAAN, jejak: cek.jejakJson, createdAt: new Date(now.getTime() + 1) };

      const [insertedUser] = await db.insert(schema.chatMessages).values(userMsg).returning({ id: schema.chatMessages.id });
      const [insertedAssistant] = await db.insert(schema.chatMessages).values(assistantMsg).returning({ id: schema.chatMessages.id });

      // Catatan waktu jawab v1 (metadata saja — tanpa isi percakapan).
      const timing: AnswerTiming = {
        v: 1,
        tanyaPada: new Date(tMulai).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00",
        mode: isUnhinged ? "unhinged" : "normal",
        sumberKonteks: assembly.sumberKonteks,
        konteksByte: assembly.konteksByte,
        konteksTokenPerkiraan: assembly.konteksTokenPerkiraan,
        lapis3Dipakai: false,
        tahapMs: {
          ruteDanKonteks: Math.max(0, tKonteks - tMulai),
          tungguModel: Math.max(0, tModel - tKonteks),
          pemeriksaanAngka: Math.max(0, tCek - tModel),
          totalSampaiTampil: Math.max(0, tCek - tMulai),
        },
        cekRingkasan: cek.ringkasan,
        jejakByte: cek.jejakJson ? new TextEncoder().encode(cek.jejakJson).length : 0,
      };
      await writeDiagnostics(ctx, {
        answerTimings: [...diagCek.answerTimings, timing].slice(-50),
      });

      ctx.invalidateQueries();

      return {
        answer,
        userMessage: { id: insertedUser?.id ?? 0, role: "user" as const, content: question, origin: null, createdAt: now.toISOString() },
        assistantMessage: { id: insertedAssistant?.id ?? 0, role: "assistant" as const, content: answer, origin: CHAT_ORIGIN_BAWAAN, createdAt: assistantMsg.createdAt.toISOString(), jejakBaris: cek.jejakBaris, cekRingkasan: cek.ringkasan },
        pendingHistoryQuery: null,
      };
    },
  }),

  queryHistory: defineAction({
    description: "Memicu query spesifik ke database historis Garmin penuh (Layer 3) lewat agen yang menjalankan query_history.py; hasilnya disimpan via saveHistoryResult.",
    request: z.object({
      question: z.string().trim().min(1).max(1000),
      params: z.string().trim().min(1).max(200),
    }),
    response: z.object({ started: z.boolean(), requestId: z.string().nullable() }),
    async handler(ctx, args): Promise<{ started: boolean; requestId: string | null }> {
      const requestId = await spawnHistoryQuery(ctx, args.question, args.params);
      return { started: requestId != null, requestId };
    },
  }),

  saveHistoryResult: defineAction({
    description: "Menyimpan hasil JSON query historis Layer 3 (dipanggil oleh agen query setelah menjalankan query_history.py).",
    request: z.object({
      requestId: z.string().min(1).max(100),
      resultJson: z.string().min(2).max(60000),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.historyQueries)
        .set({ status: "done", resultJson: args.resultJson, updatedAt: new Date() })
        .where(eq(schema.historyQueries.id, args.requestId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getHistoryResult: defineAction({
    description: "Memeriksa status dan hasil query historis Layer 3 berdasarkan requestId.",
    request: z.object({ requestId: z.string().min(1).max(100) }),
    response: z.object({
      status: z.enum(["pending", "done", "not_found"]),
      question: z.string().nullable(),
      params: z.string().nullable(),
      resultJson: z.string().nullable(),
    }),
    async handler(ctx, args): Promise<{ status: "pending" | "done" | "not_found"; question: string | null; params: string | null; resultJson: string | null }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.historyQueries).where(eq(schema.historyQueries.id, args.requestId)).limit(1);
      const row = rows[0];
      if (!row) return { status: "not_found", question: null, params: null, resultJson: null };
      return {
        status: row.status === "done" ? "done" : "pending",
        question: row.question,
        params: row.params,
        resultJson: row.resultJson,
      };
    },
  }),

  answerFromHistory: defineAction({
    description: "Menjawab pertanyaan chat dari hasil query Layer 3 yang sudah selesai: menyebut angka + tanggal asli dari JSON hasil query dulu, baru kesimpulan; jujur bila found=false.",
    request: z.object({ requestId: z.string().min(1).max(100) }),
    response: z.object({
      status: z.enum(["pending", "done", "not_found"]),
      answer: z.string().nullable(),
      assistantMessage: chatMessageOut.nullable(),
    }),
    async handler(ctx, args): Promise<{ status: "pending" | "done" | "not_found"; answer: string | null; assistantMessage: z.infer<typeof chatMessageOut> | null }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.historyQueries).where(eq(schema.historyQueries.id, args.requestId)).limit(1);
      const row = rows[0];
      if (!row) return { status: "not_found", answer: null, assistantMessage: null };
      if (row.answer) {
        const msgs = await db.select().from(schema.chatMessages)
          .where(eq(schema.chatMessages.content, row.answer)).limit(1);
        const m = msgs[0];
        const jejakLama = jejakBarisDariJson(m?.jejak ?? null);
        return {
          status: "done",
          answer: row.answer,
          assistantMessage: m ? { id: m.id, role: "assistant" as const, content: m.content, origin: m.origin ?? null, createdAt: m.createdAt.toISOString(), jejakBaris: jejakLama.baris, cekRingkasan: jejakLama.ringkasan } : null,
        };
      }
      if (row.status !== "done" || !row.resultJson) return { status: "pending", answer: null, assistantMessage: null };

      const resultJson = row.resultJson;
      let found: boolean | null = null;
      let rangeNote = "2026-10-01 s/d tanggal snapshot terakhir";
      try {
        const parsed = JSON.parse(resultJson) as { found?: boolean; historyRange?: { firstDate?: string; lastDate?: string } };
        found = parsed.found ?? null;
        if (parsed.historyRange?.firstDate && parsed.historyRange?.lastDate) {
          rangeNote = `${parsed.historyRange.firstDate} s/d ${parsed.historyRange.lastDate}`;
        }
      } catch {
        found = null;
      }

      let answer: string;
      if (found === false) {
        answer = `Sudah saya cari di database historis lengkap (Layer 3) — **data untuk yang kamu tanyakan tidak ditemukan**. Data Garmin yang tersedia hanya **${rangeNote}**, jadi saya tidak bisa memberikan angka untuk tanggal/bulan di luar rentang itu, dan saya tidak akan mengarangnya. Coba tanyakan tanggal di dalam rentang tersebut ya.`;
      } else {
        try {
          const result = await ctx.inference.complete(
            `PERTANYAAN PENGGUNA:\n${row.question}\n\nHASIL QUERY DATABASE HISTORIS LENGKAP (Layer 3, JSON asli dari history.db Garmin pengguna):\n${resultJson}\n\nJawab pertanyaan itu sekarang berdasarkan JSON tersebut.`,
            {
              system: `Kamu adalah asisten kesehatan pribadi di Space Garmin Health milik Gayuh Tri. Kamu baru saja menerima hasil query dari database historis lengkap Garmin pengguna (Layer 3).
ATURAN WAJIB:
- Jawab dalam Bahasa Indonesia, ramah dan konkret.
- Sebutkan ANGKA dan TANGGAL ASLI dari JSON hasil query TERLEBIH DAHULU, baru buat kesimpulan singkat. Nyatakan bahwa angka ini hasil pencarian di seluruh database historis (rentang ada di field historyRange).
- Gunakan HANYA angka dari JSON. Jika field found=false, katakan terus terang datanya tidak ada dan sebutkan rentang data yang tersedia — jangan mengarang angka.
- Field JSON memakai nama snake_case (mis. sleep_seconds = detik tidur, hrv_last_night = HRV ms, resting_hr = bpm, bb_max = Body Battery maks). Ubah sleep_seconds/sleep_hours menjadi format jam-menit yang mudah dibaca.
- Beri saran gaya hidup/latihan umum saja bila relevan; JANGAN membuat diagnosis medis.`,
              schema: z.string(),
              timeout_secs: 60,
            },
          );
          answer = typeof result === "string" ? result.trim() : String(result).trim();
          if (!answer) throw new Error("Jawaban kosong");
        } catch {
          answer = `Hasil pencarian di database historis lengkap (Layer 3) untuk pertanyaanmu sudah masuk. Ini data aslinya:\n\n${resultJson}\n\nAnalisis AI sedang tidak tersedia, jadi saya tampilkan hasil query mentahnya apa adanya — angka dan tanggal di atas adalah data asli Garmin kamu.`;
        }
      }

      // Gelombang 5 (D87-G): jawaban dari hasil Lapisan 3 ikut
      // diperiksa pemeriksa angka (hasil query dicatat sebagai
      // hasilLapis3 di jejak) sebelum tampil & tersimpan.
      const tCekMulai = Date.now();
      const diagCek = await readDiagnostics(ctx);
      const [dayRowsCek, glanceRowsCek, layerRowsCek, metaRowsCek] = await Promise.all([
        db.select().from(schema.dailyHealth).orderBy(asc(schema.dailyHealth.date)),
        db.select().from(schema.atAGlance).limit(1),
        db.select().from(schema.layers).limit(1),
        db.select().from(schema.snapshotMeta).limit(1),
      ]);
      let glanceRaw: Record<string, unknown> | null = null;
      let layersRaw: Record<string, unknown> | null = null;
      try {
        const g = glanceRowsCek[0]?.payload;
        if (g) glanceRaw = JSON.parse(g) as Record<string, unknown>;
      } catch { glanceRaw = null; }
      try {
        const l = layerRowsCek[0]?.payload;
        if (l) layersRaw = JSON.parse(l) as Record<string, unknown>;
      } catch { layersRaw = null; }
      const checkerSnap = buildCheckerSnapshot({
        diag: diagCek,
        days: dayRowsCek.map((d) => ({
          date: d.date, steps: d.steps, restingHeartRate: d.restingHeartRate,
          stressAvg: d.stressAvg, sleepSeconds: d.sleepSeconds, sleepScore: d.sleepScore,
          hrvLastNightAvg: d.hrvLastNightAvg, bodyBatteryLatest: d.bodyBatteryLatest,
          bodyBatteryMax: d.bodyBatteryMax, bodyBatteryCharged: d.bodyBatteryCharged,
          respirasiTidur: d.respirasiTidur, distanceMeters: d.distanceMeters,
          caloriesTotal: d.caloriesTotal,
        })),
        glanceRaw,
        layersRaw,
        generatedForDate: metaRowsCek[0]?.generatedForDate ?? null,
      });
      const fungsiLapis3 = row.params.startsWith("--tren") ? "tren_metrik"
        : row.params.startsWith("--banding") ? "banding_periode"
        : row.params.startsWith("--month") ? "ringkasan_bulan"
        : row.params.startsWith("--range") ? "rentang"
        : row.params.startsWith("--records") ? "rekor"
        : row.params.startsWith("--best") || row.params.startsWith("--worst") ? "ekstrem"
        : "query";
      const cek = terapkanCekAngka(answer, checkerSnap, diagCek.chatContext, { fungsi: fungsiLapis3, params: row.params });
      answer = cek.teksFinal;
      const tCekMs = Date.now() - tCekMulai;

      const now = new Date();
      const [inserted] = await db.insert(schema.chatMessages).values({ role: "assistant", content: answer, origin: CHAT_ORIGIN_BAWAAN, jejak: cek.jejakJson, createdAt: now }).returning({ id: schema.chatMessages.id });
      await db.update(schema.historyQueries).set({ answer, updatedAt: new Date() }).where(eq(schema.historyQueries.id, args.requestId));
      const timing: AnswerTiming = {
        v: 1,
        tanyaPada: new Date(row.createdAt).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00",
        mode: "normal",
        sumberKonteks: diagCek.chatContext ? "chat_context" : "snapshot-cadangan",
        konteksByte: diagCek.chatContext ? new TextEncoder().encode(JSON.stringify(diagCek.chatContext)).length : 0,
        konteksTokenPerkiraan: diagCek.konteksChat?.perkiraanToken ?? 0,
        lapis3Dipakai: true,
        tahapMs: { ruteDanKonteks: 0, tungguModel: 0, pemeriksaanAngka: tCekMs, totalSampaiTampil: 0 },
        cekRingkasan: cek.ringkasan,
        jejakByte: cek.jejakJson ? new TextEncoder().encode(cek.jejakJson).length : 0,
      };
      await writeDiagnostics(ctx, { answerTimings: [...diagCek.answerTimings, timing].slice(-50) });
      ctx.invalidateQueries();
      return {
        status: "done",
        answer,
        assistantMessage: { id: inserted?.id ?? 0, role: "assistant" as const, content: answer, origin: CHAT_ORIGIN_BAWAAN, createdAt: now.toISOString(), jejakBaris: cek.jejakBaris, cekRingkasan: cek.ringkasan },
      };
    },
  }),
};
