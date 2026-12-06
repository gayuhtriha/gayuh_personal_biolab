import { definePrivilegedContracts, z } from "@hatch/space-sdk";
import {
  keputusanVersiSimpan,
  validasiSetArgs,
} from "../../space/server/src/lib/libS29";

const R2_PREFIX = "biolab/state";

const ALLOWED_R2_KEYS: Record<string, string> = {
  snapshot: `${R2_PREFIX}/snapshot.json`,
  syncStatus: `${R2_PREFIX}/sync_status.json`,
  chatContext: `${R2_PREFIX}/chat_context.json`,
  testsPayload: `${R2_PREFIX}/tests_payload.json`,
  tandaTerima: `${R2_PREFIX}/tanda_terima_muat.json`,
  sharedContracts: `${R2_PREFIX}/shared_contracts.json`,
  config: `${R2_PREFIX}/config.json`,
  backupStatus: `${R2_PREFIX}/status_backup_github.json`,
};

const REPORT_POINTER_KEYS: Record<string, { kunci: string; pola: RegExp }> = {
  mingguan: { kunci: "mingguan", pola: /^Laporan_Mingguan_\d{4}-\d{2}-\d{2}\.pdf$/ },
  bulanan: { kunci: "bulanan", pola: /^Laporan_Bulanan_\d{4}-\d{2}-\d{2}\.pdf$/ },
  dokter: { kunci: "klinis", pola: /^Doctor_Brief_\d{4}-\d{2}-\d{2}\.pdf$/ },
};

const CONFIG_KALIBRASI_BEKU_PREFIXES = ["pribadi.", "kelengkapan.", "baseline.", "meta.", "lifeEvents."];
const CONFIG_SEKSI_AMAN = ["kesegaran.", "format.", "susulan.", "gelombang1."];

export const privileged = definePrivilegedContracts({
  readGarminFile: {
    request: z.object({
      which: z.enum([
        "snapshot",
        "syncStatus",
        "chatContext",
        "testsPayload",
        "tandaTerima",
        "sharedContracts",
        "config",
        "backupStatus",
      ]),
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
      berkas: z.string().nullable(),
      data_sampai: z.string().nullable(),
      sync_id: z.number().nullable(),
    }),
    timeoutMs: 60000,
  },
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
  execPipelineTool: {
    request: z.discriminatedUnion("operation", [
      z.object({
        operation: z.literal("queryHistoryReadOnly"),
        kind: z.enum([
          "date",
          "month",
          "records",
          "best",
          "worst",
          "activitiesOn",
          "range",
          "tren",
          "banding",
          "distribusi",
        ]),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
        recordKey: z.string().min(1).max(40).optional(),
        metric: z.string().min(1).max(40).optional(),
        start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      }),
      z.object({
        operation: z.literal("mutateLifeEvent"),
        action: z.enum([
          "tambah",
          "edit",
          "hapus",
          "daftar",
          "simpanLogger",
          "koreksiHapusLogger",
        ]),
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
        asalPemicu: z
          .enum(["spontan", "ditanya_deviasi", "ditanya_biasa", "ketuk_satu", "uji"])
          .nullable()
          .optional(),
        dari: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        sampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      }),
      z.object({
        operation: z.literal("updateConfigSafe"),
        expectedVersion: z.number().int().positive(),
        reason: z.string().min(3).max(300),
        changes: z
          .record(
            z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.]{0,80}$/),
            z.union([z.string().max(200), z.number(), z.boolean()]),
          )
          .refine((c) => Object.keys(c).length >= 1 && Object.keys(c).length <= 10, "1-10 perubahan"),
      }),
      z.object({
        operation: z.literal("manageN1Trial"),
        action: z.enum(["status", "mulai", "catat", "henti", "ringkasan"]),
        trialId: z.string().min(1).max(60).optional(),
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

async function sha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function nowJakartaIso(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().replace("Z", "+07:00");
}

function parseScalarValue(raw: string): unknown {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw === "null") return null;
  if (/^-?\d+$/.test(raw)) return Number.parseInt(raw, 10);
  if (/^-?\d+\.\d+$/.test(raw)) return Number.parseFloat(raw);
  return raw;
}

function setDotPath(obj: Record<string, any>, path: string, val: unknown) {
  const parts = path.split(".");
  let cur: Record<string, any> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]!;
    if (typeof cur[p] !== "object" || cur[p] === null) {
      cur[p] = {};
    }
    cur = cur[p];
  }
  cur[parts[parts.length - 1]!] = val;
}

function queryRows(db: any, sql: string, params: any[] = []): Record<string, any>[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const out: Record<string, any>[] = [];
    while (stmt.step()) {
      out.push(stmt.getAsObject());
    }
    return out;
  } finally {
    stmt.free();
  }
}

const DAILY_METRIC_COL: Record<string, string> = {
  steps: "steps",
  sleep: "sleep_seconds",
  "sleep-score": "sleep_score",
  sleep_score: "sleep_score",
  hrv: "hrv_last_night_avg",
  rhr: "resting_heart_rate",
  resting_hr: "resting_heart_rate",
  stress: "stress_avg",
  body_battery: "body_battery_max",
  calories: "calories_total",
  distance: "distance_meters",
};

export function createEdgePrivilegedExecutor(
  r2: R2Bucket,
  openSqlJsDb: (bytes: Uint8Array) => Promise<any>,
) {
  async function loadHistoryDb(): Promise<any> {
    const obj = await r2.get(`${R2_PREFIX}/history.db`);
    if (!obj) throw new Error("history.db belum tersedia di VAULT_R2");
    const ab = await obj.arrayBuffer();
    return openSqlJsDb(new Uint8Array(ab));
  }

  async function saveHistoryDb(db: any): Promise<void> {
    const exported: Uint8Array = db.export();
    await r2.put(`${R2_PREFIX}/history.db`, exported, {
      httpMetadata: { contentType: "application/x-sqlite3" },
    });
  }

  return async function executePrivileged(contract: { _name?: string }, args: any): Promise<any> {
    const name = contract?._name || "";

    if (name === "readGarminFile") {
      const r2Key = ALLOWED_R2_KEYS[args.which];
      if (!r2Key) {
        return { ok: false, content: null, bytes: 0, sha256: null, error: "berkas tidak ada di daftar putih" };
      }
      const obj = await r2.get(r2Key);
      if (!obj) {
        return { ok: false, content: null, bytes: 0, sha256: null, error: `berkas ${r2Key} tidak ditemukan di R2` };
      }
      const ab = await obj.arrayBuffer();
      const bytes = new Uint8Array(ab);
      const content = new TextDecoder("utf-8").decode(bytes);
      const sha256 = await sha256Hex(bytes);
      return { ok: true, content, bytes: bytes.byteLength, sha256, error: null };
    }

    if (name === "writeLoadReceipt") {
      const dimuatPada = nowJakartaIso();
      const receipt = {
        syncId: args.syncId,
        snapshotSha256: args.snapshotSha256,
        dimuatPada,
        sumber: "saveSnapshotByRef",
      };
      await r2.put(`${R2_PREFIX}/tanda_terima_muat.json`, `${JSON.stringify(receipt, null, 2)}\n`, {
        httpMetadata: { contentType: "application/json" },
      });
      return { ok: true, dimuatPada, error: null };
    }

    if (name === "readActivitySeries") {
      if (!/^\d{1,20}$/.test(String(args.activityId || ""))) {
        return { ok: false, content: null, bytes: 0, sha256: null, error: "id aktivitas tidak sah" };
      }
      const obj = await r2.get(`${R2_PREFIX}/seri_aktivitas/${args.activityId}.json`);
      if (!obj) {
        return { ok: false, content: null, bytes: 0, sha256: null, error: "seri aktivitas tidak ditemukan di R2" };
      }
      const ab = await obj.arrayBuffer();
      const bytes = new Uint8Array(ab);
      return {
        ok: true,
        content: new TextDecoder("utf-8").decode(bytes),
        bytes: bytes.byteLength,
        sha256: await sha256Hex(bytes),
        error: null,
      };
    }

    if (name === "readReportPdf") {
      const gagal = (
        error: string,
        berkas: string | null = null,
        dataSampai: string | null = null,
        syncId: number | null = null,
      ) => ({
        ok: false,
        base64: null,
        bytes: 0,
        sha256: null,
        error,
        berkas,
        data_sampai: dataSampai,
        sync_id: syncId,
      });
      const spec = REPORT_POINTER_KEYS[args.format];
      if (!spec) return gagal("format tidak ada di daftar putih");
      try {
        const ptrObj = await r2.get(`${R2_PREFIX}/laporan/laporan_terbaru.json`);
        if (!ptrObj) return gagal("laporan_terbaru.json belum ada di R2");
        const pointer = JSON.parse(await ptrObj.text()) as Record<string, any>;
        const entry = pointer[spec.kunci];
        const berkas = typeof entry?.berkas === "string" ? entry.berkas : null;
        const dataSampai =
          typeof entry?.data_sampai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.data_sampai)
            ? entry.data_sampai
            : null;
        const syncId = typeof entry?.sync_id === "number" && Number.isFinite(entry.sync_id) ? entry.sync_id : null;
        if (!berkas || !spec.pola.test(berkas)) {
          return gagal(`penunjuk laporan_terbaru.json tidak sah untuk ${args.format}`, berkas, dataSampai, syncId);
        }
        const pdfObj = await r2.get(`${R2_PREFIX}/laporan/${berkas}`);
        if (!pdfObj) return gagal(`berkas PDF ${berkas} belum ada di R2`, berkas, dataSampai, syncId);
        const bytes = new Uint8Array(await pdfObj.arrayBuffer());
        const sha256 = await sha256Hex(bytes);
        if (typeof entry?.byte === "number" && entry.byte !== bytes.byteLength) {
          return gagal("ukuran berkas laporan tidak cocok dengan laporan_terbaru.json", berkas, dataSampai, syncId);
        }
        if (typeof entry?.sha256 === "string" && entry.sha256 !== sha256) {
          return gagal("sha256 berkas laporan tidak cocok dengan laporan_terbaru.json", berkas, dataSampai, syncId);
        }
        return {
          ok: true,
          base64: bytesToBase64(bytes),
          bytes: bytes.byteLength,
          sha256,
          error: null,
          berkas,
          data_sampai: dataSampai,
          sync_id: syncId,
        };
      } catch (e) {
        return gagal(e instanceof Error ? e.message : String(e));
      }
    }

    if (name === "ensureLaporanSegar") {
      try {
        const ptrObj = await r2.get(`${R2_PREFIX}/laporan/laporan_terbaru.json`);
        if (!ptrObj) {
          return { ok: false, diperbarui: false, sync_id: null, data_sampai: null, alasan: "laporan_terbaru.json belum tersedia" };
        }
        const ptr = JSON.parse(await ptrObj.text()) as Record<string, any>;
        const m = ptr.mingguan || ptr.bulanan || ptr.klinis || {};
        return {
          ok: true,
          diperbarui: false,
          sync_id: typeof m.sync_id === "number" ? m.sync_id : null,
          data_sampai: typeof m.data_sampai === "string" ? m.data_sampai : null,
          alasan: null,
        };
      } catch (e) {
        return {
          ok: false,
          diperbarui: false,
          sync_id: null,
          data_sampai: null,
          alasan: e instanceof Error ? e.message : String(e),
        };
      }
    }

    if (name === "terapkanPengaturanSinkron") {
      const cek = validasiSetArgs(args.setArgs);
      if (!cek.ok) {
        return { ok: false, versionBaru: null, konflik: false, versiSaatIni: null, error: cek.error };
      }
      const cfgObj = await r2.get(`${R2_PREFIX}/config.json`);
      if (!cfgObj) {
        return { ok: false, versionBaru: null, konflik: false, versiSaatIni: null, error: "config.json tidak ditemukan di R2" };
      }
      const cfg = JSON.parse(await cfgObj.text()) as Record<string, any>;
      const versiAktual = typeof cfg?.meta?.config_version === "number" ? cfg.meta.config_version : null;
      const gate = keputusanVersiSimpan(args.expectedVersion, versiAktual);
      if (!gate.bolehLanjut) {
        return {
          ok: false,
          versionBaru: null,
          konflik: versiAktual != null && args.expectedVersion !== versiAktual,
          versiSaatIni: versiAktual,
          error: gate.pesan,
        };
      }
      for (const item of args.setArgs as string[]) {
        const idx = item.indexOf("=");
        const k = item.slice(0, idx);
        const v = parseScalarValue(item.slice(idx + 1));
        setDotPath(cfg, k, v);
      }
      const versionBaru = (versiAktual ?? 1) + 1;
      cfg.meta = {
        ...(cfg.meta || {}),
        config_version: versionBaru,
        updatedAt: nowJakartaIso(),
        source: "pengaturan",
        reason: args.reason,
      };
      await r2.put(`${R2_PREFIX}/config.json`, `${JSON.stringify(cfg, null, 2)}\n`, {
        httpMetadata: { contentType: "application/json" },
      });
      return { ok: true, versionBaru, konflik: false, versiSaatIni: null, error: null };
    }

    if (name === "execPipelineTool") {
      const t0 = Date.now();
      const done = (ok: boolean, queued: boolean, stdoutObj: unknown, error: string | null) => ({
        ok,
        operation: args.operation,
        durationMs: Date.now() - t0,
        queued,
        stdoutJson: stdoutObj != null ? JSON.stringify(stdoutObj) : null,
        error,
      });

      try {
        if (args.operation === "updateConfigSafe") {
          for (const kunci of Object.keys(args.changes || {})) {
            if (CONFIG_KALIBRASI_BEKU_PREFIXES.some((pre) => kunci.startsWith(pre))) {
              return done(false, false, null, `ditolak: ${kunci} adalah kalibrasi beku (Jangkar A4)`);
            }
            if (!CONFIG_SEKSI_AMAN.some((pre) => kunci.startsWith(pre))) {
              return done(false, false, null, `ditolak: ${kunci} di luar daftar-putih updateConfigSafe`);
            }
          }
          const cfgObj = await r2.get(`${R2_PREFIX}/config.json`);
          if (!cfgObj) return done(false, false, null, "config.json tidak ditemukan");
          const cfg = JSON.parse(await cfgObj.text()) as Record<string, any>;
          const curVer = Number(cfg?.meta?.config_version || 1);
          if (args.expectedVersion !== curVer) {
            return done(false, false, null, `DITOLAK (versi): versi saat ini=${curVer}`);
          }
          for (const [k, v] of Object.entries(args.changes)) {
            setDotPath(cfg, k, v);
          }
          const nextVer = curVer + 1;
          cfg.meta = {
            ...(cfg.meta || {}),
            config_version: nextVer,
            updatedAt: nowJakartaIso(),
            source: "pengaturan",
            reason: args.reason,
          };
          await r2.put(`${R2_PREFIX}/config.json`, `${JSON.stringify(cfg, null, 2)}\n`, {
            httpMetadata: { contentType: "application/json" },
          });
          return done(true, false, { ok: true, config_version: nextVer }, null);
        }

        if (args.operation === "queryHistoryReadOnly") {
          const db = await loadHistoryDb();
          try {
            const bounds = queryRows(db, "SELECT MIN(date) AS min_date, MAX(date) AS max_date, COUNT(*) AS total_days FROM daily")[0] || {};
            if (args.kind === "date") {
              const rows = queryRows(db, "SELECT * FROM daily WHERE date = ? LIMIT 1", [args.date]);
              return done(true, false, rows[0] ? { found: true, date: args.date, row: rows[0], range: bounds } : { found: false, date: args.date, range: bounds }, null);
            }
            if (args.kind === "month") {
              const rows = queryRows(db, "SELECT * FROM daily WHERE date LIKE ? ORDER BY date ASC LIMIT 90", [`${args.month}-%`]);
              return done(true, false, { found: rows.length > 0, month: args.month, count: rows.length, rows, range: bounds }, null);
            }
            if (args.kind === "activitiesOn") {
              const rows = queryRows(db, "SELECT * FROM activities WHERE substr(start_local, 1, 10) = ? ORDER BY start_local ASC LIMIT 50", [args.date]);
              return done(true, false, { found: rows.length > 0, date: args.date, activities: rows }, null);
            }
            if (args.kind === "records") {
              const rec = queryRows(
                db,
                "SELECT MAX(steps) AS max_steps, MAX(sleep_score) AS max_sleep_score, MAX(hrv_last_night_avg) AS max_hrv, MIN(resting_heart_rate) AS min_rhr FROM daily",
              )[0] || {};
              return done(true, false, { ok: true, records: rec, range: bounds }, null);
            }
            const col = DAILY_METRIC_COL[args.metric || args.recordKey || "steps"] || "steps";
            if (args.kind === "best" || args.kind === "worst") {
              const dir = args.kind === "best" ? "DESC" : "ASC";
              const rows = queryRows(db, `SELECT date, ${col} AS value FROM daily WHERE ${col} IS NOT NULL ORDER BY ${col} ${dir} LIMIT 10`);
              return done(true, false, { ok: true, kind: args.kind, metric: col, rows }, null);
            }
            const start = args.start || "2000-01-01";
            const end = args.end || "2099-12-31";
            if (args.kind === "distribusi") {
              const rows = queryRows(
                db,
                "SELECT type, COUNT(*) AS count, SUM(duration_seconds) AS total_seconds, SUM(distance_meters) AS total_meters FROM activities WHERE substr(start_local,1,10) BETWEEN ? AND ? GROUP BY type ORDER BY count DESC LIMIT 30",
                [start, end],
              );
              return done(true, false, { ok: true, start, end, distribution: rows }, null);
            }
            const rows = queryRows(
              db,
              `SELECT date, ${col} AS value FROM daily WHERE date BETWEEN ? AND ? ORDER BY date ASC LIMIT 90`,
              [start, end],
            );
            return done(true, false, { ok: true, kind: args.kind, metric: col, start, end, rows }, null);
          } finally {
            db.close();
          }
        }

        if (args.operation === "mutateLifeEvent") {
          const db = await loadHistoryDb();
          try {
            if (args.action === "daftar") {
              const dari = args.dari || "2000-01-01";
              const sampai = args.sampai || "2099-12-31";
              const items = queryRows(
                db,
                "SELECT * FROM life_events WHERE tanggal BETWEEN ? AND ? ORDER BY tanggal DESC, id DESC LIMIT 90",
                [dari, sampai],
              );
              return done(true, false, { ok: true, items }, null);
            }
            if (args.action === "tambah" || args.action === "simpanLogger") {
              const tipe = args.tipe || args.kelas || "catatan_bebas";
              const created = nowJakartaIso();
              db.run(
                `INSERT INTO life_events (tanggal, tipe_event, label, nilai_angka, catatan, kecualikan_baseline, sumber, created_at, jam_mulai, jam_selesai, status_konfirmasi, asal_pemicu)
                 VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
                [
                  args.tanggal,
                  tipe,
                  args.label ?? tipe,
                  args.nilai ?? null,
                  args.catatan ?? null,
                  args.action === "simpanLogger" ? "logger_ai" : "space_cloudflare",
                  created,
                  args.jamMulai ?? null,
                  args.jamSelesai ?? null,
                  args.statusKonfirmasi ?? "terkonfirmasi",
                  args.asalPemicu ?? "spontan",
                ],
              );
              const inserted = queryRows(db, "SELECT * FROM life_events ORDER BY id DESC LIMIT 1")[0] || null;
              await saveHistoryDb(db);
              return done(true, false, { ok: true, item: inserted, id: inserted?.id ?? null }, null);
            }
            if (args.action === "edit") {
              db.run(
                `UPDATE life_events SET
                   tanggal = COALESCE(?, tanggal),
                   tipe_event = COALESCE(?, tipe_event),
                   label = COALESCE(?, label),
                   nilai_angka = COALESCE(?, nilai_angka),
                   catatan = COALESCE(?, catatan),
                   jam_mulai = COALESCE(?, jam_mulai),
                   jam_selesai = COALESCE(?, jam_selesai)
                 WHERE id = ?`,
                [
                  args.tanggal ?? null,
                  args.tipe ?? null,
                  args.label ?? null,
                  args.nilai ?? null,
                  args.catatan ?? null,
                  args.jamMulai ?? null,
                  args.jamSelesai ?? null,
                  args.id,
                ],
              );
              const updated = queryRows(db, "SELECT * FROM life_events WHERE id = ? LIMIT 1", [args.id])[0] || null;
              await saveHistoryDb(db);
              return done(true, false, { ok: true, item: updated }, null);
            }
            if (args.action === "hapus" || args.action === "koreksiHapusLogger") {
              db.run("DELETE FROM life_events WHERE id = ?", [args.id]);
              await saveHistoryDb(db);
              return done(true, false, { ok: true, deletedId: args.id }, null);
            }
          } finally {
            db.close();
          }
        }

        if (args.operation === "manageN1Trial") {
          const db = await loadHistoryDb();
          try {
            if (args.action === "status" || args.action === "ringkasan") {
              const trials = args.trialId
                ? queryRows(db, "SELECT * FROM n1_trials WHERE id = ? LIMIT 1", [Number(args.trialId)])
                : queryRows(db, "SELECT * FROM n1_trials ORDER BY id DESC LIMIT 10");
              const active = trials[0] || null;
              const logs = active
                ? queryRows(db, "SELECT * FROM n1_adherence WHERE trial_id = ? ORDER BY tanggal ASC", [active.id])
                : [];
              return done(true, false, { ok: true, trial: active, trials, adherence: logs }, null);
            }
            if (args.action === "mulai") {
              const now = nowJakartaIso();
              db.run(
                `INSERT INTO n1_trials (nama, variabel, metrik, jadwal_json, tanggal_mulai, durasi_hari, washout_hari, ambang_praktis, seed, status, dibuat_pada)
                 VALUES (?, ?, ?, '[]', ?, ?, ?, 0.0, 42, 'aktif', ?)`,
                [
                  args.nama,
                  args.variabel,
                  args.metrik,
                  args.tanggalMulai,
                  args.durasiHari ?? 14,
                  args.washoutHari ?? 2,
                  now,
                ],
              );
              const created = queryRows(db, "SELECT * FROM n1_trials ORDER BY id DESC LIMIT 1")[0] || null;
              await saveHistoryDb(db);
              return done(true, false, { ok: true, trial: created }, null);
            }
            if (args.action === "catat") {
              const now = nowJakartaIso();
              db.run(
                `INSERT INTO n1_adherence (trial_id, tanggal, blok, perlakuan, patuh, nilai_metrik, catatan, dibuat_pada)
                 VALUES (?, ?, 1, 'A', ?, ?, ?, ?)`,
                [
                  Number(args.trialId),
                  args.tanggal,
                  args.patuh ? 1 : 0,
                  args.nilaiMetrik ?? null,
                  args.catatan ?? null,
                  now,
                ],
              );
              await saveHistoryDb(db);
              return done(true, false, { ok: true, trialId: args.trialId, tanggal: args.tanggal, patuh: args.patuh }, null);
            }
            if (args.action === "henti") {
              db.run("UPDATE n1_trials SET status = 'dihentikan', dihentikan_pada = ? WHERE id = ?", [
                nowJakartaIso(),
                Number(args.trialId),
              ]);
              await saveHistoryDb(db);
              return done(true, false, { ok: true, trialId: args.trialId, status: "dihentikan" }, null);
            }
          } finally {
            db.close();
          }
        }

        return done(false, false, null, `operasi tidak dikenal: ${String(args.operation)}`);
      } catch (e) {
        return done(false, false, null, e instanceof Error ? e.message : String(e));
      }
    }

    throw new Error(`Kontrak privileged tidak dikenal: ${name}`);
  };
}
