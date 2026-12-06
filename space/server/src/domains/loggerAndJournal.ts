// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";






import { lifeEventPresetsOf, lifeEventRequestShape } from "../lib/libS17";
import type { LifeEventRequest } from "../lib/libS17";
import { lifeEventRequestBaru, prepareLifeEventRequest } from "../lib/libS18";
import { readDiagnostics, writeDiagnostics } from "../lib/libS21";

export const loggerAndJournalActions = {
  markLifeEventRequest: defineAction({
    description: "Mencatat permintaan Jurnal/Logger life_events (Step 0.9 D36 + Logger Konteks SI-72 D167-G — pola agen yang sama dengan Pengaturan): memvalidasi lewat prepareLifeEventRequest terhadap preset config tersimpan (13 preset config v9; perasaan_pagi wajib nilai skala config; format jam HH:MM; kelas konteks harus memetakan ke presetnya), lalu menyimpan permintaan berstatus 'menunggu'. kind 'tambah' mencatat entri baru, kind 'edit' koreksi entri yang sama (targetId), kind 'hapus' penghapusan (eventId jalur lama / targetId koreksi-hapus logger), kind 'tolak' penolakan usulan Jenjang 1 oleh user. Aturan Jenjang 1 SI-72: permintaan dari chat logger (sumber chat_logger_*) untuk preset sakit/obat_suplemen TANPA confirmed=true DITOLAK. Space TIDAK menulis history.db/workspace — agen mengeksekusi permintaan lewat CLI life_events.py / logger_konteks.py pada sinkron berikutnya dan menandainya lewat resolveLifeEventRequest.",
    request: z.object({
      kind: z.enum(["tambah", "edit", "hapus", "tolak"]),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD").optional(),
      tipe: z.string().trim().min(1).max(60).optional(),
      label: z.string().trim().max(200, "Label terlalu panjang").optional(),
      nilaiAngka: z.number().min(0, "Nilai angka tidak valid").max(1000, "Nilai angka tidak valid").optional(),
      catatan: z.string().trim().max(2000, "Catatan terlalu panjang").optional(),
      kecualikanBaseline: z.boolean().optional(),
      eventId: z.union([z.number(), z.string()]).optional(),
      // Field logger SI-72.
      kelas: z.string().trim().max(40).optional(),
      jamMulai: z.string().trim().max(5).optional(),
      jamSelesai: z.string().trim().max(5).optional(),
      durasiDisebutMenit: z.number().min(1, "Durasi disebut tidak valid").max(1440, "Durasi disebut tidak valid").optional(),
      statusKonfirmasi: z.enum(["terkonfirmasi", "terima_langsung"]).optional(),
      asalPemicu: z.enum(["spontan", "ditanya_deviasi", "ditanya_biasa", "ketuk_satu", "uji"]).optional(),
      sumber: z.string().trim().max(40).optional(),
      confirmed: z.boolean().optional(),
      targetId: z.union([z.number(), z.string()]).optional(),
      alasan: z.string().trim().max(300, "Alasan terlalu panjang").optional(),
    }),
    response: z.object({ ok: z.literal(true), request: lifeEventRequestShape }),
    async handler(ctx, args): Promise<{ ok: true; request: LifeEventRequest }> {
      const diag = await readDiagnostics(ctx);
      const presets = lifeEventPresetsOf(diag.snapshotConfig);
      const prepared = prepareLifeEventRequest(
        {
          kind: args.kind,
          tanggal: args.tanggal ?? null,
          tipe: args.tipe ?? null,
          label: args.label ?? null,
          nilaiAngka: args.nilaiAngka ?? null,
          catatan: args.catatan ?? null,
          kecualikanBaseline: args.kecualikanBaseline ?? null,
          eventId: args.eventId ?? null,
          kelas: args.kelas ?? null,
          jamMulai: args.jamMulai ?? null,
          jamSelesai: args.jamSelesai ?? null,
          durasiDisebutMenit: args.durasiDisebutMenit ?? null,
          statusKonfirmasi: args.statusKonfirmasi ?? null,
          asalPemicu: args.asalPemicu ?? null,
          sumber: args.sumber ?? null,
          confirmed: args.confirmed ?? null,
          targetId: args.targetId ?? null,
          alasan: args.alasan ?? null,
        },
        presets,
      );
      if (!prepared.ok) {
        throw new Error(prepared.error);
      }
      const req: LifeEventRequest = { ...lifeEventRequestBaru(prepared), kind: args.kind };
      await writeDiagnostics(ctx, {
        lifeEventRequests: [req, ...diag.lifeEventRequests].slice(0, 20),
      });
      ctx.invalidateQueries();
      return { ok: true, request: req };
    },
  }),

  resolveLifeEventRequest: defineAction({
    description: "Menandai hasil eksekusi permintaan Jurnal oleh agen (Step 0.9, D36): dipanggil agen SETELAH menjalankan CLI life_events.py (tambah/hapus) pada run sinkron — status 'diterapkan' bila CLI sukses, atau 'ditolak' beserta pesannya. Hanya permintaan dengan id yang cocok dan masih 'menunggu' yang ditandai.",
    request: z.object({
      requestId: z.string().trim().min(1, "requestId tidak boleh kosong").max(80),
      status: z.enum(["diterapkan", "ditolak"]),
      message: z.string().trim().max(1000).optional(),
    }),
    response: z.object({ ok: z.literal(true), found: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; found: boolean }> {
      const diag = await readDiagnostics(ctx);
      const idx = diag.lifeEventRequests.findIndex((r) => r.id === args.requestId && r.status === "menunggu");
      if (idx < 0) {
        return { ok: true, found: false };
      }
      const next = diag.lifeEventRequests.map((r, i) =>
        i === idx
          ? { ...r, status: args.status, message: args.message ?? r.message, updatedAt: new Date().toISOString() }
          : r,
      );
      await writeDiagnostics(ctx, { lifeEventRequests: next });
      ctx.invalidateQueries();
      return { ok: true, found: true };
    },
  }),
};
