// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";
import { asc } from "drizzle-orm";

import * as schema from "../schema";



import { chatOriginForDirect } from "../lib/libS14";
import { buildAiChatDataContext } from "../lib/libS15";
import { readDiagnostics } from "../lib/libS21";
import { buildCheckerSnapshot, chatMessageOut, terapkanCekAngka } from "../lib/libS26";
import { assembleAiChat, buildChatContextUserPrompt } from "../lib/libS27";

export const chatDirectActions = {
  getGeminiChatBundle: defineAction({
    description: "Bundel konteks untuk jalur Direct Gemini (Patch v0.10.2): merakit konteks chat v2 + instruksi sistem per mode yang SAMA dengan askAi (assembleAiChat) agar klien dapat mengirimnya langsung dari peramban ke Google Gemini dengan kunci API milik pengguna sendiri. Action ini TIDAK menerima, TIDAK mengembalikan, dan TIDAK mencatat kunci API apa pun — kunci hanya hidup di localStorage peramban dan header permintaan peramban→Google. needsHistoryQuery=true berarti pertanyaan butuh routing Layer 3, sehingga klien harus memakai jalur askAi bawaan. Action ini hanya membaca; tidak menulis pesan chat dan tidak memulai query historis.",
    request: z.object({
      question: z.string().trim().min(1, "Pertanyaan tidak boleh kosong").max(1000, "Pertanyaan terlalu panjang (maks 1000 karakter)"),
      unhinged: z.boolean().optional(),
    }),
    response: z.object({
      systemInstruction: z.string(),
      contextText: z.string(),
      snapshotAsOf: z.string().nullable(),
      needsHistoryQuery: z.boolean(),
    }),
    async handler(ctx, args): Promise<{ systemInstruction: string; contextText: string; snapshotAsOf: string | null; needsHistoryQuery: boolean }> {
      const question = args.question.trim();
      // Jalur Direct: protokol Logger Konteks TIDAK disertakan (lihat
      // catatan di assembleAiChat) — logger hanya berjalan lewat
      // askAi yang terkelola server.
      const assembly = await assembleAiChat(ctx, question, args.unhinged === true, { sertakanProtokolLogger: false });
      // Gelombang 5: jalur Direct memakai bahan konteks chat yang
      // sama dengan askAi bila berkas konteks tersimpan ada.
      const contextText = assembly.chatContextText
        ? buildChatContextUserPrompt({
            ownerFullName: assembly.meta?.ownerFullName ?? null,
            freshnessLines: assembly.freshnessLines,
            sementaraCtx: assembly.sementaraCtx,
            konteksTeks: assembly.chatContextText,
            historyText: "(riwayat dikelola klien)",
            question,
          })
        : buildAiChatDataContext({
            ownerFullName: assembly.meta?.ownerFullName ?? null,
            periodText: assembly.periodText,
            freshnessLines: assembly.freshnessLines,
            sementaraCtx: assembly.sementaraCtx,
            configCtx: assembly.configCtx,
            slimContext: assembly.slimContext,
          });
      return {
        systemInstruction: assembly.systemInstruction,
        contextText,
        snapshotAsOf: assembly.snapshotAsOf,
        needsHistoryQuery: assembly.historyParams != null,
      };
    },
  }),

  saveDirectChatExchange: defineAction({
    description: "Menyimpan sepasang pesan tanya-jawab chat yang dijawab lewat jalur Direct Gemini di peramban (Patch v0.10.2), agar riwayat percakapan tetap utuh seperti jawaban askAi bawaan. Hanya menerima teks pertanyaan + jawaban + (v0.10.2c) ID model publik yang menjawab untuk catatan asal jawaban (origin 'direct:<modelId>') — kunci API Gemini TIDAK pernah menjadi argumen action ini dan tidak disimpan di mana pun di Space.",
    request: z.object({
      question: z.string().trim().min(1, "Pertanyaan tidak boleh kosong").max(1000, "Pertanyaan terlalu panjang (maks 1000 karakter)"),
      answer: z.string().trim().min(1, "Jawaban tidak boleh kosong").max(20000, "Jawaban terlalu panjang"),
      // v0.10.2c: nama model PUBLIK yang menjawab lewat jalur direct
      // (mis. "gemini-4-hydrogen") — hanya untuk catatan asal jawaban,
      // bukan kredensial; boleh absen (origin menjadi "direct").
      modelId: z.string().trim().max(100).optional(),
      // WP-1 (D170-G): saklar pencarian web Direct Gemini saat jawaban
      // dibuat. Bila true, label wajib luar-pustaka DITEMPELKAN ke teks
      // tersimpan SESUDAH pemeriksa angka berjalan (label tidak memuat
      // angka dan tidak mengubah hasil pemeriksaan) agar setiap
      // tampilan riwayat membawa labelnya: sebagian isi berasal dari
      // hasil pencarian web, BUKAN dari data Garmin.
      webSearchUsed: z.boolean().optional(),
    }),
    response: z.object({
      ok: z.literal(true),
      userMessage: chatMessageOut,
      assistantMessage: chatMessageOut,
    }),
    async handler(ctx, args): Promise<{ ok: true; userMessage: z.infer<typeof chatMessageOut>; assistantMessage: z.infer<typeof chatMessageOut> }> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const origin = chatOriginForDirect(args.modelId ?? "");
      // Gelombang 5 (D87-G): jawaban jalur Direct ikut diperiksa
      // pemeriksa angka yang sama SEBELUM tersimpan (gagal-tertutup).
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
      const cek = terapkanCekAngka(args.answer.trim(), checkerSnap, diagCek.chatContext, null);
      // WP-1: label wajib pencarian web ditempel SESUDAH pemeriksaan
      // angka (teks label tanpa angka; hasil cek & jejak tidak berubah).
      const finalAnswer = args.webSearchUsed
        ? `${cek.teksFinal}\n\n[Label pencarian web: jawaban ini dibuat dengan pencarian web aktif — sebagian isinya berasal dari hasil pencarian web di luar data Garmin kamu, bukan dari data Garmin.]`
        : cek.teksFinal;
      const [insertedUser] = await db.insert(schema.chatMessages).values({ role: "user", content: args.question.trim(), createdAt: now }).returning({ id: schema.chatMessages.id });
      const [insertedAssistant] = await db.insert(schema.chatMessages).values({ role: "assistant", content: finalAnswer, origin, jejak: cek.jejakJson, createdAt: new Date(now.getTime() + 1) }).returning({ id: schema.chatMessages.id });
      ctx.invalidateQueries();
      return {
        ok: true,
        userMessage: { id: insertedUser?.id ?? 0, role: "user" as const, content: args.question.trim(), origin: null, createdAt: now.toISOString() },
        assistantMessage: { id: insertedAssistant?.id ?? 0, role: "assistant" as const, content: finalAnswer, origin, createdAt: new Date(now.getTime() + 1).toISOString(), jejakBaris: cek.jejakBaris, cekRingkasan: cek.ringkasan },
      };
    },
  }),
};
