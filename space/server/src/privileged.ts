// Fungsi privileged (Step 0.4b): membaca berkas pipeline Garmin dari
// filesystem workspace user di sisi host. Action biasa berjalan di sandbox
// tanpa akses berkas; handler di sini berjalan di host lewat
// ctx.executePrivileged. Hanya berkas daftar putih yang boleh dibaca —
// tanpa path bebas dari pemanggil, tanpa kredensial apa pun (K01).

import { readFile, rename, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";
import { uraiHasilKesegaran, type HasilKesegaranLaporan } from "./lib/libS28";
// D187-G Bagian 2 (E-35): penolong murni simpan Pengaturan sinkron
// (validasi argumen, pengurai keluaran config_store.py, pesan awam).
import { pesanSinkronBerjalan, uraiHasilTerapkanPengaturan, validasiSetArgs } from "./lib/libS29";

// D183-G 1(d): menjalankan laporan_kesegaran.py (execFile tanpa shell,
// cwd rumah pipeline, timeout 180 detik). Hidup DI SINI (kode host
// privileged) — libS28 hanya menyimpan kontrak + pengurai murni.
function jalankanLaporanKesegaran(): Promise<HasilKesegaranLaporan> {
  const gagal = (alasan: string): HasilKesegaranLaporan => ({
    ok: false, diperbarui: false, sync_id: null, data_sampai: null, alasan,
  });
  return new Promise((resolve) => {
    execFile("python3", ["laporan_kesegaran.py"], {
      cwd: join(homedir(), "workspace", "garmin_base_graph"), shell: false, timeout: 180000, maxBuffer: 1024 * 1024,
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    }, (err, stdout) => {
      if (err) {
        resolve(gagal(`laporan_kesegaran.py tidak selesai: ${err.message}`.slice(0, 500)));
        return;
      }
      const hasil = uraiHasilKesegaran(String(stdout ?? ""));
      resolve(hasil ?? gagal("keluaran laporan_kesegaran.py bukan satu baris JSON yang sah"));
    });
  });
}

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
  // SI-29 (D142-G): berkas pendamping hasil tes pipeline (isinya
  // identik blok pipelineTests snapshot); bila hilang/gagal, Space
  // jatuh kembali ke blok snapshot.
  testsPayload: join(HOME, "workspace", "garmin_base_graph", "tests_payload.json"),
  // D144-G (tanda terima muat, sisa penutupan E-21): dibaca kembali
  // lewat daftar putih ini oleh tes AG84 (cocok dengan terbitan
  // terakhir di sync_status.json).
  tandaTerima: join(HOME, "workspace", "garmin_base_graph", "tanda_terima_muat.json"),
  // WP-2 (D171-G): kontrak bersama Python<->Space (export_shared_contracts.py)
  // — pemeriksa "cek-angka v4" & peta Logger memakai aturan yang DIEKSPOR.
  sharedContracts: join(HOME, "workspace", "garmin_base_graph", "shared_contracts.json"),
  // D187-G Bagian 2 (E-35): config.json mentah pipeline — dibaca
  // readGarminFile agar Pengaturan memakai versi AKTUAL, bukan versi
  // beku snapshot. Tidak memuat key/token (K01).
  config: join(HOME, "workspace", "garmin_base_graph", "config.json"),
  // D191-G Bagian 3: status cadangan GitHub (cek backup probe); berkas status TIDAK memuat URL berkredensial/token.
  backupStatus: join(HOME, "workspace", "garmin_base_graph", "status_backup_github.json"),
  // Penutup Step 0.4b (D11): berkas probe sudah dikeluarkan dari daftar
  // putih — hanya snapshot.json dan sync_status.json yang boleh dibaca.
};

// Kartu Laporan PDF (perintah user 2026-12-03) + WP-1 (D170-G): TIDAK
// ada nama berkas bertanggal mati di kode ini. report_engine.py menulis
// penunjuk laporan_terbaru.json sesudah setiap pembuatan PDF; readReportPdf
// membaca berkas yang DITUNJUK penunjuk itu, dengan validasi regex nama
// KETAT per format (pola nyata mesin laporan). Tanpa path bebas.
const REPORT_FOLDER = join(HOME, "workspace", "garmin_base_graph", "docs", "laporan_contoh");
const REPORT_POINTER_PATH = join(REPORT_FOLDER, "laporan_terbaru.json");
// Kunci penunjuk memakai nama jenis mesin laporan: format Space
// "dokter" = jenis "klinis" di report_engine.py / penunjuk.
const REPORT_POINTER_KEYS: Record<string, { kunci: string; pola: RegExp }> = {
  mingguan: { kunci: "mingguan", pola: /^Laporan_Mingguan_\d{4}-\d{2}-\d{2}\.pdf$/ },
  bulanan: { kunci: "bulanan", pola: /^Laporan_Bulanan_\d{4}-\d{2}-\d{2}\.pdf$/ },
  dokter: { kunci: "klinis", pola: /^Doctor_Brief_\d{4}-\d{2}-\d{2}\.pdf$/ },
};

export const privileged = definePrivilegedContracts({
  readGarminFile: {
    request: z.object({
      which: z.enum(["snapshot", "syncStatus", "chatContext", "testsPayload", "tandaTerima", "sharedContracts", "config", "backupStatus"]),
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
  // Membaca SATU berkas PDF laporan yang ditunjuk laporan_terbaru.json
  // sebagai base64 (PDF biner — jalur teks UTF-8 akan merusaknya).
  // Dipakai getLaporanPdfUnduhan untuk URL unduh nyata. SI-30 (D142-G):
  // membaca SATU berkas seri grafik per-aktivitas dari folder
  // seri_aktivitas/; ID divalidasi KETAT digit saja (tanpa path bebas).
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
  // pipeline SESUDAH saveSnapshotByRef berhasil. Kontrak berkas:
  // {syncId, snapshotSha256, dimuatPada, sumber: "saveSnapshotByRef"} —
  // sumber DIKUNCI di handler, dimuatPada diterbitkan di sisi host;
  // cek-substrat membandingkan syncId + sha256 dengan terbitan terakhir
  // sync_status.json (PERINGATAN TERBIT-BELUM-TERMUAT, E-21).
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
      // D183-G 1(d): medan penunjuk diteruskan apa adanya — label &
      // kunci blob dari berkas AKTUAL, bukan konstanta beku (null
      // jujur bila medan penunjuk tidak ada).
      berkas: z.string().nullable(),
      data_sampai: z.string().nullable(),
      sync_id: z.number().nullable(),
    }),
    timeoutMs: 60000,
  },
  // D183-G 1(d): jembatan kesegaran laporan — kontrak KHUSUS, bukan
  // anggota union execPipelineTool (batas execFile union 4 detik,
  // sedangkan pemeriksaan ini bisa meregenerasi 3 PDF — anggaran
  // handler 180 detik). Kegagalan = ok=false + alasan (gagal-lunak).
  ensureLaporanSegar: {
    request: z.object({}),
    response: z.object({
      ok: z.boolean(),
      diperbarui: z.boolean(),
      sync_id: z.number().nullable(),
      data_sampai: z.string().nullable(),
      alasan: z.string().nullable(),
    }),
    timeoutMs: 200000,
  },
  // WP-2 (D171-G + kontrak D170-G): jembatan execPipelineTool —
  // kontrak privileged berdaftar-putih KETAT untuk 4 operasi pipeline
  // cepat (execFile, array argumen, TANPA shell, timeout 4 detik;
  // anggaran < 500 ms). Tanpa nama berkas/skrip/argumen bebas: setiap
  // operasi dipetakan handler ke argv tetap. queryHistoryReadOnly ->
  // query_history.py (read-only); mutateLifeEvent -> life_events.py /
  // logger_konteks.py; updateConfigSafe -> config_store.py (HANYA kunci
  // non-kalibrasi daftar-putih; kalibrasi beku A4 ditolak terstruktur);
  // manageN1Trial -> plugins/eksperimen_n1.py (WP-9, D179-G; bentuk
  // kontrak WP-2 dipertahankan + field opsional buat/catat + aksi
  // "catat"). Bila sync.lock dipegang sinkron penuh, operasi mutasi
  // TIDAK dieksekusi: handler mengembalikan queued=true (pemanggil
  // memakai antrean lokal sebagai fallback).
  execPipelineTool: {
    request: z.discriminatedUnion("operation", [
      z.object({
        operation: z.literal("queryHistoryReadOnly"),
        kind: z.enum(["date", "month", "records", "best", "worst", "activitiesOn", "range", "tren", "banding", "distribusi"]),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
        recordKey: z.string().min(1).max(40).optional(),
        metric: z.string().min(1).max(40).optional(),
        start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      }),
      z.object({
        operation: z.literal("mutateLifeEvent"),
        action: z.enum(["tambah", "edit", "hapus", "daftar", "simpanLogger", "koreksiHapusLogger"]),
        id: z.number().int().positive().optional(),
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        tipe: z.string().min(1).max(60).optional(),
        kelas: z.string().min(1).max(60).optional(),
        label: z.string().max(200).nullable().optional(),
        nilai: z.number().nullable().optional(),
        catatan: z.string().max(2000).nullable().optional(),
        jamMulai: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
        jamSelesai: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
        statusKonfirmasi: z.enum(["terkonfirmasi", "terima_langsung"]).nullable().optional(),
        asalPemicu: z.enum(["spontan", "ditanya_deviasi", "ditanya_biasa", "ketuk_satu", "uji"]).nullable().optional(),
        dari: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        sampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      }),
      z.object({
        operation: z.literal("updateConfigSafe"),
        expectedVersion: z.number().int().positive(),
        reason: z.string().min(3).max(300),
        changes: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.]{0,80}$/), z.union([z.string().max(200), z.number(), z.boolean()])).refine((c) => Object.keys(c).length >= 1 && Object.keys(c).length <= 10, "1-10 perubahan"),
      }),
      z.object({
        operation: z.literal("manageN1Trial"),
        // WP-9: aksi "catat" ditambahkan (kepatuhan harian);
        // empat aksi WP-2 tidak berubah bentuknya.
        action: z.enum(["status", "mulai", "catat", "henti", "ringkasan"]),
        trialId: z.string().min(1).max(60).optional(),
        // Field opsional WP-9 untuk aksi mulai/catat — divalidasi
        // handler per aksi; bukan argumen bebas (argv tetap).
        nama: z.string().min(1).max(120).optional(),
        variabel: z.string().min(1).max(120).optional(),
        metrik: z.string().min(1).max(60).optional(),
        tanggalMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        durasiHari: z.number().int().min(1).max(365).optional(),
        washoutHari: z.number().int().min(0).max(90).optional(),
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        patuh: z.boolean().optional(),
        nilaiMetrik: z.number().nullable().optional(),
        catatan: z.string().max(500).nullable().optional(),
      }),
    ]),
    response: z.object({
      ok: z.boolean(),
      operation: z.string(),
      durationMs: z.number(),
      queued: z.boolean(),
      stdoutJson: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 10000,
  },
  // D187-G Bagian 2 (E-35): simpan Pengaturan SINKRON ke config_store.py
  // set — bukan anggota union execPipelineTool (union itu menolak kunci
  // Pengaturan sebagai kalibrasi beku). Daftar-putih + batas panjang di
  // libS29; handler menolak bila sync.lock dipegang, lalu mengembalikan
  // sukses + versi baru ATAU gagal/konflik detik itu juga.
  terapkanPengaturanSinkron: {
    request: z.object({
      expectedVersion: z.number().int().positive(),
      reason: z.string().min(3).max(300),
      setArgs: z.array(z.string().min(1).max(250)).min(1).max(10),
    }),
    response: z.object({
      ok: z.boolean(),
      versionBaru: z.number().nullable(),
      konflik: z.boolean(),
      versiSaatIni: z.number().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 10000,
  },
});

// ---------- WP-2: helper execPipelineTool ----------
const PIPELINE_HOME = join(HOME, "workspace", "garmin_base_graph");
const PYTHON_BIN = "python3";
// Kunci kalibrasi beku (Jangkar A4) — updateConfigSafe menolaknya
// terstruktur; daftar-putih seksi non-kalibrasi di bawahnya.
const CONFIG_KALIBRASI_BEKU_PREFIXES = ["pribadi.", "kelengkapan.", "baseline.", "meta.", "lifeEvents."];
const CONFIG_SEKSI_AMAN = ["kesegaran.", "format.", "susulan.", "gelombang1."];

function runPipelineFile(script: string, argv: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    execFile(PYTHON_BIN, [join(PIPELINE_HOME, script), ...argv], {
      cwd: PIPELINE_HOME, shell: false, timeout: 4000, maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: unknown }).code === "number" ? (err as { code: number }).code : err ? 1 : 0;
      resolve({ stdout: String(stdout ?? ""), stderr: String(stderr ?? ""), code });
    });
  });
}

async function syncLockHeld(): Promise<boolean> {
  // Pola sync.py: lock dipegang bila sync.lock berisi JSON {pid,
  // startedAt} dengan pid hidup & umur <= 15 menit; berkas kosong = bebas.
  try {
    const raw = (await readFile(join(PIPELINE_HOME, "sync.lock"), "utf-8")).trim();
    if (!raw) return false;
    const info = JSON.parse(raw) as { pid?: unknown; startedAt?: unknown };
    const pid = typeof info.pid === "number" ? info.pid : null;
    if (pid == null) return false;
    try { process.kill(pid, 0); } catch { return false; }
    const started = typeof info.startedAt === "string" ? Date.parse(info.startedAt) : NaN;
    if (Number.isFinite(started) && Date.now() - started > 15 * 60 * 1000) return false;
    return true;
  } catch {
    return false;
  }
}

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
    // D183-G 1(d): semua jalur keluar membawa berkas/data_sampai/
    // sync_id dari entri penunjuk (null jujur bila belum terbaca).
    const gagal = (error: string, berkas: string | null = null, dataSampai: string | null = null, syncId: number | null = null) => ({
      ok: false, base64: null, bytes: 0, sha256: null, error, berkas, data_sampai: dataSampai, sync_id: syncId,
    });
    const spec = REPORT_POINTER_KEYS[args.format];
    if (!spec) {
      return gagal("format tidak ada di daftar putih");
    }
    try {
      // WP-1: baca penunjuk dinamis yang ditulis report_engine.py —
      // nama berkas TIDAK PERNAH ditebak/dihitung dari tanggal di sini.
      const pointerRaw = await readFile(REPORT_POINTER_PATH, "utf-8");
      const pointer = JSON.parse(pointerRaw) as Record<string, unknown>;
      const entry = pointer[spec.kunci] as { berkas?: unknown; byte?: unknown; sha256?: unknown; data_sampai?: unknown; sync_id?: unknown } | undefined;
      const berkas = typeof entry?.berkas === "string" ? entry.berkas : null;
      const dataSampai = typeof entry?.data_sampai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.data_sampai) ? entry.data_sampai : null;
      const syncId = typeof entry?.sync_id === "number" && Number.isFinite(entry.sync_id) ? entry.sync_id : null;
      if (!berkas || !spec.pola.test(berkas)) {
        return gagal(`penunjuk laporan_terbaru.json tidak memuat nama berkas sah untuk format ${args.format}`, berkas, dataSampai, syncId);
      }
      const buf = await readFile(join(REPORT_FOLDER, berkas));
      const sha256 = createHash("sha256").update(buf).digest("hex");
      // Bila penunjuk membawa byte/sha256, keduanya WAJIB cocok dengan
      // berkas nyata — penunjuk basi/rusak ditolak, bukan disajikan.
      if (typeof entry?.byte === "number" && entry.byte !== buf.byteLength) {
        return gagal("ukuran berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json", berkas, dataSampai, syncId);
      }
      if (typeof entry?.sha256 === "string" && entry.sha256 !== sha256) {
        return gagal("sha256 berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json", berkas, dataSampai, syncId);
      }
      return {
        ok: true,
        base64: buf.toString("base64"),
        bytes: buf.byteLength,
        sha256,
        error: null,
        berkas,
        data_sampai: dataSampai,
        sync_id: syncId,
      };
    } catch (e) {
      return gagal(e instanceof Error ? e.message : String(e));
    }
  },
  async ensureLaporanSegar() {
    // Eksekusi hidup di berkas ini (kode host); penguraian murninya
    // di libS28. Hasilnya sudah gagal-lunak: kegagalan apa pun =
    // ok=false + alasan.
    return jalankanLaporanKesegaran();
  },
  async execPipelineTool(args) {
    const t0 = Date.now();
    const done = (ok: boolean, queued: boolean, stdoutJson: string | null, error: string | null) => ({
      ok, operation: args.operation, durationMs: Date.now() - t0, queued, stdoutJson, error,
    });
    try {
      if (args.operation === "manageN1Trial") {
        // WP-9 (D179-G): jalur hidup ke CLI FP-05 plugins/eksperimen_n1.py
        // (WP-8) — argv tetap tanpa shell. Mutasi tunduk pada sync.lock;
        // status/ringkasan baca-saja tetap jalan.
        const mutasi = args.action === "mulai" || args.action === "catat" || args.action === "henti";
        if (mutasi && (await syncLockHeld())) {
          return done(false, true, null, "sync.lock dipegang proses sinkron penuh — operasi uji N=1 tidak dieksekusi langsung; coba lagi sesudah sinkron selesai");
        }
        const perlu = (v: string | number | undefined, nama: string): string => {
          if (v === undefined || v === "") throw new Error(`parameter ${nama} wajib untuk aksi ${args.action}`);
          return String(v);
        };
        const argv: string[] = [];
        if (args.action === "status") {
          argv.push("status");
          if (args.trialId) argv.push("--trial-id", args.trialId);
        } else if (args.action === "mulai") {
          argv.push("buat_trial",
            "--nama", perlu(args.nama, "nama"),
            "--variabel", perlu(args.variabel, "variabel"),
            "--metrik", perlu(args.metrik, "metrik"),
            "--mulai", perlu(args.tanggalMulai, "tanggalMulai"),
            "--durasi", perlu(args.durasiHari, "durasiHari"));
          if (args.washoutHari != null) argv.push("--washout", String(args.washoutHari));
        } else if (args.action === "catat") {
          if (args.patuh === undefined) throw new Error("parameter patuh wajib untuk aksi catat");
          argv.push("catat_kepatuhan_harian",
            "--trial-id", perlu(args.trialId, "trialId"),
            "--tanggal", perlu(args.tanggal, "tanggal"),
            "--patuh", args.patuh ? "1" : "0");
          if (args.nilaiMetrik != null) argv.push("--nilai-metrik", String(args.nilaiMetrik));
          if (args.catatan) argv.push("--catatan", args.catatan);
        } else if (args.action === "henti") {
          argv.push("hentikan_trial", "--trial-id", perlu(args.trialId, "trialId"));
        } else {
          argv.push("ringkasan", "--trial-id", perlu(args.trialId, "trialId"));
        }
        const r = await runPipelineFile("plugins/eksperimen_n1.py", argv);
        const out = r.stdout && r.stdout.trim().startsWith("{") ? r.stdout : null;
        return r.code === 0 && out ? done(true, false, out, null) : done(false, false, out, (r.stderr || `eksperimen_n1.py exit ${r.code}`).slice(0, 500));
      }
      if (args.operation !== "queryHistoryReadOnly" && (await syncLockHeld())) {
        return done(false, true, null, "sync.lock dipegang proses sinkron penuh — operasi tidak dieksekusi langsung; pemanggil memakai antrean lokal sebagai fallback");
      }
      if (args.operation === "queryHistoryReadOnly") {
        const argv: string[] = [];
        const need = (v: string | undefined, nama: string): string => {
          if (!v) throw new Error(`parameter ${nama} wajib untuk kind ini`);
          return v;
        };
        switch (args.kind) {
          case "date": argv.push("--date", need(args.date, "date")); break;
          case "month": argv.push("--month", need(args.month, "month")); break;
          case "records": argv.push("--records"); break;
          case "best": argv.push("--best", need(args.recordKey, "recordKey")); break;
          case "worst": argv.push("--worst", need(args.recordKey, "recordKey")); break;
          case "activitiesOn": argv.push("--activities-on", need(args.date, "date")); break;
          case "range": argv.push("--range", need(args.start, "start"), need(args.end, "end"), "--metric", args.metric ?? "steps"); break;
          case "tren": argv.push("--tren", need(args.metric, "metric"), need(args.start, "start"), need(args.end, "end")); break;
          case "banding": argv.push("--banding", need(args.metric, "metric"), need(args.date, "date")); break;
          case "distribusi": argv.push("--distribusi", need(args.start, "start"), need(args.end, "end")); break;
        }
        const r = await runPipelineFile("query_history.py", argv);
        return r.code === 0 ? done(true, false, r.stdout, null) : done(false, false, null, (r.stderr || `query_history.py exit ${r.code}`).slice(0, 500));
      }
      if (args.operation === "mutateLifeEvent") {
        const argv: string[] = [];
        let script = "life_events.py";
        const need = (v: string | undefined, nama: string): string => {
          if (!v) throw new Error(`parameter ${nama} wajib untuk aksi ini`);
          return v;
        };
        if (args.action === "simpanLogger" || args.action === "koreksiHapusLogger") {
          script = "logger_konteks.py";
          if (args.action === "simpanLogger") {
            argv.push("simpan", "--kelas", need(args.kelas, "kelas"), "--tanggal", need(args.tanggal, "tanggal"), "--catatan", need(args.catatan ?? undefined, "catatan"));
            if (args.tipe) argv.push("--tipe", args.tipe);
            if (args.label) argv.push("--label", args.label);
            if (args.nilai != null) argv.push("--nilai", String(args.nilai));
            if (args.jamMulai) argv.push("--jam-mulai", args.jamMulai);
            if (args.jamSelesai) argv.push("--jam-selesai", args.jamSelesai);
            if (args.statusKonfirmasi) argv.push("--status", args.statusKonfirmasi);
            if (args.asalPemicu) argv.push("--asal", args.asalPemicu);
          } else {
            if (args.id == null) throw new Error("parameter id wajib untuk koreksiHapusLogger");
            argv.push("koreksi-hapus", String(args.id));
          }
        } else if (args.action === "tambah") {
          argv.push("tambah", "--tanggal", need(args.tanggal, "tanggal"), "--tipe", need(args.tipe, "tipe"));
          if (args.label) argv.push("--label", args.label);
          if (args.nilai != null) argv.push("--nilai", String(args.nilai));
          if (args.catatan) argv.push("--catatan", args.catatan);
          if (args.jamMulai) argv.push("--jam-mulai", args.jamMulai);
          if (args.jamSelesai) argv.push("--jam-selesai", args.jamSelesai);
          if (args.statusKonfirmasi) argv.push("--status-konfirmasi", args.statusKonfirmasi);
          if (args.asalPemicu) argv.push("--asal-pemicu", args.asalPemicu);
        } else if (args.action === "edit") {
          if (args.id == null) throw new Error("parameter id wajib untuk edit");
          argv.push("edit", String(args.id));
          if (args.tanggal) argv.push("--tanggal", args.tanggal);
          if (args.tipe) argv.push("--tipe", args.tipe);
          if (args.label) argv.push("--label", args.label);
          if (args.nilai != null) argv.push("--nilai", String(args.nilai));
          if (args.catatan) argv.push("--catatan", args.catatan);
          if (args.jamMulai) argv.push("--jam-mulai", args.jamMulai);
          if (args.jamSelesai) argv.push("--jam-selesai", args.jamSelesai);
          if (args.statusKonfirmasi) argv.push("--status-konfirmasi", args.statusKonfirmasi);
          if (args.asalPemicu) argv.push("--asal-pemicu", args.asalPemicu);
        } else if (args.action === "hapus") {
          if (args.id == null) throw new Error("parameter id wajib untuk hapus");
          argv.push("hapus", String(args.id));
        } else {
          argv.push("daftar");
          if (args.dari) argv.push("--dari", args.dari);
          if (args.sampai) argv.push("--sampai", args.sampai);
        }
        const r = await runPipelineFile(script, argv);
        // CLI life_events/logger_konteks mencetak JSON {ok:...};
        // exit non-nol tetap membawa JSON galat terstruktur.
        const out = r.stdout && r.stdout.trim().startsWith("{") ? r.stdout : null;
        return r.code === 0 ? done(true, false, out, null) : done(false, false, out, (r.stderr || `${script} exit ${r.code}`).slice(0, 500));
      }
      // updateConfigSafe -> config_store.py
      for (const kunci of Object.keys(args.changes)) {
        if (CONFIG_KALIBRASI_BEKU_PREFIXES.some((pre) => kunci.startsWith(pre))) {
          return done(false, false, null, `ditolak: ${kunci} adalah kalibrasi beku (Jangkar A4) — hanya berubah lewat keputusan user, bukan updateConfigSafe`);
        }
        if (!CONFIG_SEKSI_AMAN.some((pre) => kunci.startsWith(pre))) {
          return done(false, false, null, `ditolak: ${kunci} di luar daftar-putih seksi non-kalibrasi updateConfigSafe (${CONFIG_SEKSI_AMAN.join(", ")})`);
        }
      }
      const argv = ["set", "--expected-version", String(args.expectedVersion), "--source", "pengaturan", "--reason", args.reason];
      for (const [k, v] of Object.entries(args.changes)) argv.push("--set", `${k}=${String(v)}`);
      const r = await runPipelineFile("config_store.py", argv);
      return r.code === 0 ? done(true, false, r.stdout, null) : done(false, false, null, (r.stderr || r.stdout || `config_store.py exit ${r.code}`).slice(0, 500));
    } catch (e) {
      return done(false, false, null, e instanceof Error ? e.message : String(e));
    }
  },
  // D187-G Bagian 2 (E-35): simpan Pengaturan sinkron — validasi daftar-putih
  // di libS29, tolak bila sync.lock dipegang, lalu config_store.py set.
  async terapkanPengaturanSinkron(args) {
    const gagal = (error: string, konflik = false, versiSaatIni: number | null = null) => ({ ok: false, versionBaru: null, konflik, versiSaatIni, error });
    const cek = validasiSetArgs(args.setArgs);
    if (!cek.ok) return gagal(cek.error);
    if (await syncLockHeld()) return gagal(pesanSinkronBerjalan());
    const argv = ["set", "--expected-version", String(args.expectedVersion), "--source", "pengaturan", "--reason", args.reason];
    for (const s of args.setArgs) argv.push("--set", s);
    const r = await runPipelineFile("config_store.py", argv);
    const h = uraiHasilTerapkanPengaturan(r.stdout, r.stderr, r.code);
    return h.ok ? { ok: true, versionBaru: h.versionBaru, konflik: false, versiSaatIni: null, error: null } : gagal(h.error ?? "gagal", h.konflik, h.versiSaatIni);
  },
});
