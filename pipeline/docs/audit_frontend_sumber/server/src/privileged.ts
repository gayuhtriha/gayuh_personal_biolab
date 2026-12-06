// Fungsi privileged (Step 0.4b): membaca berkas pipeline Garmin dari
// filesystem workspace user di sisi host. Action biasa berjalan di sandbox
// tanpa akses berkas; handler di sini berjalan di host lewat
// ctx.executePrivileged. Hanya berkas yang masuk daftar putih yang boleh
// dibaca — tidak ada path bebas dari pemanggil, dan tidak ada kredensial
// apa pun yang melewati jalur ini (snapshot.json & sync_status.json tidak
// memuat key/token; itu ditegakkan tes pipeline K01).
import { readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import {
definePrivilegedContracts,
definePrivilegedHandlers,
z,
} from "@hatch/space-sdk";

const HOME = homedir();

const ALLOWED_FILES: Record<string, string> = {
  // Snapshot hasil sync.py — dibaca saveSnapshotByRef (jalur simpan aman).
  snapshot: join(HOME, "workspace", "garmin_base_graph", "snapshot.json"),
  // Status sinkron terakhir (berkas kecil; memuat syncId acuan,
  // snapshotSha256, dan snapshotBytes — ekspektasi simpan dibaca
  // saveSnapshotByRef LANGSUNG dari berkas ini, bukan dari pemanggil).
  syncStatus: join(HOME, "workspace", "garmin_base_graph", "sync_status.json"),
  // Gelombang 5 (D85-G): berkas konteks chat padat pipeline — dibaca
  // saveSnapshotByRef agar tersimpan sebagai bahan konteks askAi.
  chatContext: join(HOME, "workspace", "garmin_base_graph", "chat_context.json"),
  // SI-29 (D142-G): berkas pendamping hasil tes pipeline — diterbitkan
  // sync.py pada langkah terbit yang sama dengan snapshot (isinya
  // identik blok pipelineTests snapshot). Dibaca saveSnapshotByRef
  // agar Diagnostik membaca hasil tes dari pendamping ini; bila
  // berkasnya hilang/gagal, Space jatuh kembali ke blok snapshot.
  testsPayload: join(HOME, "workspace", "garmin_base_graph", "tests_payload.json"),
  // D144-G (tanda terima muat, sisa penutupan E-21): berkas tanda terima
  // yang DITULIS writeLoadReceipt sesudah saveSnapshotByRef berhasil —
  // dibaca kembali lewat daftar putih ini oleh tes AG84 untuk membuktikan
  // isinya cocok dengan terbitan terakhir di sync_status.json.
  tandaTerima: join(HOME, "workspace", "garmin_base_graph", "tanda_terima_muat.json"),
  // Penutup Step 0.4b (D11): berkas probe sudah dikeluarkan dari daftar
  // putih — hanya snapshot.json dan sync_status.json yang boleh dibaca.
};

// Kartu Laporan PDF Dashboard (perintah user 2026-12-03): ketiga berkas
// PDF contoh nyata report_engine.py (M13) di folder laporan_contoh
// pipeline. Daftar putih KETAT per format — tidak ada path bebas dari
// pemanggil, sama seperti ALLOWED_FILES. Berkas BISA berubah hanya bila
// pipeline menerbitkan ulang contoh dengan nama yang sama.
// Penyegaran mesin laporan v2 (D129-G, 2026-12-03): daftar putih kini
// menunjuk set contoh TERBARU bertanggal 2026-12-03 (data sampai
// 2 Des 2026) — pola nama berkas tidak berubah, hanya tanggalnya.
const REPORT_PDF_FILES: Record<string, string> = {
  mingguan: join(HOME, "workspace", "garmin_base_graph", "docs", "laporan_contoh", "Laporan_Mingguan_2026-12-03.pdf"),
  bulanan: join(HOME, "workspace", "garmin_base_graph", "docs", "laporan_contoh", "Laporan_Bulanan_2026-12-03.pdf"),
  dokter: join(HOME, "workspace", "garmin_base_graph", "docs", "laporan_contoh", "Doctor_Brief_2026-12-03.pdf"),
};

export const privileged = definePrivilegedContracts({
  readGarminFile: {
    request: z.object({
      which: z.enum(["snapshot", "syncStatus", "chatContext", "testsPayload", "tandaTerima"]),
    }),
    response: z.object({
      ok: z.boolean(),
      content: z.string().nullable(),
      bytes: z.number(),
      sha256: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 60000,
  },
  // Membaca SATU berkas PDF laporan dari daftar putih REPORT_PDF_FILES
  // sebagai base64 (PDF adalah biner — jalur teks UTF-8 readGarminFile
  // akan merusaknya). Dipakai action getLaporanPdfUnduhan untuk
  // menyimpan byte-nya ke blob Space dan menyajikan URL unduh nyata.
  // SI-30 (D142-G): membaca SATU berkas seri grafik per-aktivitas
  // dari folder seri_aktivitas/ di samping snapshot. ID aktivitas
  // divalidasi KETAT sebagai digit saja di handler (tidak ada path
  // bebas dari pemanggil — pola daftar putih yang sama).
  readActivitySeries: {
    request: z.object({
      activityId: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      content: z.string().nullable(),
      bytes: z.number(),
      sha256: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 60000,
  },
  // D144-G: menulis tanda terima muat tanda_terima_muat.json ke rumah
  // pipeline SESUDAH saveSnapshotByRef berhasil. Kontrak berkas persis
  // D144-G: {syncId, snapshotSha256, dimuatPada, sumber:
  // "saveSnapshotByRef"} — field sumber DIKUNCI di handler (pemanggil
  // tidak bisa mengarang asal tanda terima) dan dimuatPada diterbitkan
  // di sisi host saat penulisan. Jalur berkasnya tetap (bukan dari
  // pemanggil), pola daftar putih yang sama seperti berkas baca.
  // learning_cycle.py cek-substrat membandingkan syncId +
  // snapshotSha256 berkas ini dengan terbitan terakhir sync_status.json
  // dan menembakkan PERINGATAN TERBIT-BELUM-TERMUAT (E-21) bila tidak
  // cocok / belum ada.
  writeLoadReceipt: {
    request: z.object({
      syncId: z.number().int(),
      snapshotSha256: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      dimuatPada: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 60000,
  },
  readReportPdf: {
    request: z.object({
      format: z.enum(["mingguan", "bulanan", "dokter"]),
    }),
    response: z.object({
      ok: z.boolean(),
      base64: z.string().nullable(),
      bytes: z.number(),
      sha256: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 60000,
  },
});

export const privilegedHandlers = definePrivilegedHandlers(privileged, {
  async readGarminFile(args) {
    const path = ALLOWED_FILES[args.which];
    if (!path) {
      return { ok: false, content: null, bytes: 0, sha256: null, error: "berkas tidak ada di daftar putih" };
    }
    try {
      const buf = await readFile(path);
      return {
        ok: true,
        content: buf.toString("utf-8"),
        bytes: buf.byteLength,
        sha256: createHash("sha256").update(buf).digest("hex"),
        error: null,
      };
    } catch (e) {
      return {
        ok: false,
        content: null,
        bytes: 0,
        sha256: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
  async writeLoadReceipt(args) {
    const path = join(HOME, "workspace", "garmin_base_graph", "tanda_terima_muat.json");
    // Cap waktu muat ISO 8601 Asia/Jakarta (+07:00, tanpa DST): geser
    // jam UTC +7 jam lalu ganti akhiran Z menjadi +07:00 — bentuk yang
    // sama dengan cap waktu berkas pipeline lain (sync_status.json).
    const dimuatPada = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().replace("Z", "+07:00");
    const receipt = {
      syncId: args.syncId,
      snapshotSha256: args.snapshotSha256,
      dimuatPada,
      sumber: "saveSnapshotByRef",
    };
    try {
      // Tulis atomik: berkas sementara lalu rename, agar pembaca
      // (cek-substrat) tidak pernah melihat tanda terima setengah jadi.
      const tmpPath = `${path}.tmp`;
      await writeFile(tmpPath, `${JSON.stringify(receipt, null, 2)}\n`, "utf-8");
      await rename(tmpPath, path);
      return { ok: true, dimuatPada, error: null };
    } catch (e) {
      return {
        ok: false,
        dimuatPada: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
  async readActivitySeries(args) {
    if (!/^\d{1,20}$/.test(args.activityId)) {
      return { ok: false, content: null, bytes: 0, sha256: null, error: "id aktivitas tidak sah" };
    }
    const path = join(HOME, "workspace", "garmin_base_graph", "seri_aktivitas", `${args.activityId}.json`);
    try {
      const buf = await readFile(path);
      return {
        ok: true,
        content: buf.toString("utf-8"),
        bytes: buf.byteLength,
        sha256: createHash("sha256").update(buf).digest("hex"),
        error: null,
      };
    } catch (e) {
      return {
        ok: false,
        content: null,
        bytes: 0,
        sha256: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
  async readReportPdf(args) {
    const path = REPORT_PDF_FILES[args.format];
    if (!path) {
      return { ok: false, base64: null, bytes: 0, sha256: null, error: "format tidak ada di daftar putih" };
    }
    try {
      const buf = await readFile(path);
      return {
        ok: true,
        base64: buf.toString("base64"),
        bytes: buf.byteLength,
        sha256: createHash("sha256").update(buf).digest("hex"),
        error: null,
      };
    } catch (e) {
      return {
        ok: false,
        base64: null,
        bytes: 0,
        sha256: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
});
