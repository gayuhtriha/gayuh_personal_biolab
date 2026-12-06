// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z, type Ctx } from "@hatch/space-sdk";
import { privileged } from "@space/privileged";






import { flattenSettingsChanges, prepareSettingsCliPlan, settingsChangesShape, settingsRequestShape, snapshotConfigShape } from "../lib/libS01";
import type { SettingsChanges, SettingsRequest, SnapshotConfig } from "../lib/libS01";
// D187-G Bagian 2 (E-35): penolong murni simpan Pengaturan sinkron
// (gerbang versi, pesan awam, proyeksi config aktual).
import { keputusanVersiSimpan, pesanSuksesPengaturan, proyeksiConfigAktual } from "../lib/libS29";
import { healthRecordDraftShape, healthRecordRequestShape, isRealCalendarDate, parseLabTextDraft, prepareHealthRecordRequest } from "../lib/libS11";
import type { HealthRecordDraft, HealthRecordRequest } from "../lib/libS11";
import { finishRunRecord, readDiagnostics, startRun, todayJakarta, writeDiagnostics } from "../lib/libS21";

// D187-G Bagian 2 (E-35): baca config.json AKTUAL dari disk pipeline
// (bukan versi beku snapshot tersimpan) — satu-satunya sumber versi
// dasar simpan sinkron. Melempar pesan bahasa awam bila tidak terbaca.
async function bacaConfigAktual(ctx: Ctx): Promise<{ version: number; config: SnapshotConfig }> {
  const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "config" });
  if (!read.ok || !read.content) {
    throw new Error("Tidak bisa membaca config terbaru dari server — coba lagi sebentar lagi. Tidak ada yang disimpan.");
  }
  let mentah: unknown = null;
  try {
    mentah = JSON.parse(read.content) as unknown;
  } catch {
    throw new Error("Config di server tidak bisa dibaca (bukan JSON yang sah) — coba lagi sebentar lagi. Tidak ada yang disimpan.");
  }
  const parsed = snapshotConfigShape.safeParse(proyeksiConfigAktual(mentah));
  if (!parsed.success) {
    throw new Error("Config di server tidak bisa dibaca (bentuk tidak dikenal) — coba lagi sebentar lagi. Tidak ada yang disimpan.");
  }
  return { version: parsed.data.version, config: parsed.data };
}

function permintaanDitolak(args: { changes: SettingsChanges | null; setArgs: string[]; expectedVersion: number | null; kind: "set" | "reset"; message: string | null; nowIso: string }): SettingsRequest {
  return {
    id: `set-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    kind: args.kind,
    changes: args.changes,
    setArgs: args.setArgs,
    expectedVersion: args.expectedVersion,
    source: "pengaturan",
    status: "ditolak",
    message: args.message,
    createdAt: args.nowIso,
    updatedAt: args.nowIso,
  };
}

// D187-G Bagian 2 (E-35): terapkan perubahan pengaturan SECARA SINKRON
// lewat jembatan privileged ke config_store.py. Mengembalikan versi
// baru bila komit sukses; bila konflik/gagal, mencatat permintaan
// berstatus "ditolak" lalu melempar pesan bahasa awam — TIDAK PERNAH
// mengklaim "Tersimpan" sebelum config_store.py benar-benar komit
// sukses (dan terverifikasi baca-ulang dari disk).
async function simpanPengaturanSinkron(
  ctx: Ctx,
  args: { changes: SettingsChanges; expectedVersion: number },
): Promise<{ request: SettingsRequest; versionBaru: number }> {
  const diag = await readDiagnostics(ctx);
  if (diag.settingsRequest?.status === "menunggu") {
    throw new Error("Masih ada permintaan pengaturan yang menunggu dieksekusi agen pada refresh berikutnya — tunggu sampai statusnya diterapkan/ditolak sebelum mengirim perubahan baru.");
  }
  const aktual = await bacaConfigAktual(ctx);
  const nowIso = new Date().toISOString();
  const keputusan = keputusanVersiSimpan(args.expectedVersion, aktual.version);
  if (!keputusan.bolehLanjut) {
    const pesan = keputusan.pesan ?? "Versi config sudah berubah; muat ulang lalu coba lagi.";
    await writeDiagnostics(ctx, {
      settingsRequest: permintaanDitolak({ changes: args.changes, setArgs: flattenSettingsChanges(args.changes), expectedVersion: args.expectedVersion, kind: "set", message: pesan, nowIso }),
    });
    ctx.invalidateQueries();
    throw new Error(pesan);
  }
  if (flattenSettingsChanges(args.changes).length === 0) {
    throw new Error("Tidak ada perubahan untuk disimpan — ubah minimal satu nilai dulu.");
  }
  const effHijau = args.changes.kesegaran?.hijauJam ?? aktual.config.kesegaran.hijauJam;
  const effKuning = args.changes.kesegaran?.kuningJam ?? aktual.config.kesegaran.kuningJam;
  if (effHijau != null && effKuning != null && effKuning <= effHijau) {
    throw new Error("Ambang kuning harus lebih besar dari ambang hijau.");
  }
  const plan = prepareSettingsCliPlan(
    { kind: "set", changes: args.changes, expectedVersion: args.expectedVersion },
    aktual.version,
  );
  const hasil = await ctx.executePrivileged(privileged.terapkanPengaturanSinkron, {
    expectedVersion: args.expectedVersion,
    reason: "Pengaturan Space",
    setArgs: plan.setArgs,
  });
  if (!hasil.ok || hasil.versionBaru == null) {
    const pesan = hasil.error ?? "Penyimpanan gagal — tidak ada yang disimpan; coba lagi sebentar lagi.";
    await writeDiagnostics(ctx, {
      settingsRequest: permintaanDitolak({ changes: args.changes, setArgs: plan.setArgs, expectedVersion: args.expectedVersion, kind: "set", message: pesan, nowIso }),
    });
    ctx.invalidateQueries();
    throw new Error(pesan);
  }
  // Verifikasi baca-ulang: versi di disk WAJIB sudah menjadi versi baru
  // yang dilaporkan CLI — bila tidak cocok, JANGAN klaim Tersimpan.
  const sesudah = await bacaConfigAktual(ctx);
  if (sesudah.version !== hasil.versionBaru) {
    throw new Error(`config_store.py melaporkan versi v${hasil.versionBaru}, tetapi config di disk masih v${sesudah.version} — tidak ada klaim Tersimpan; periksa versi di Status Konfigurasi.`);
  }
  const req: SettingsRequest = {
    id: `set-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    kind: "set",
    changes: args.changes,
    setArgs: plan.setArgs,
    expectedVersion: args.expectedVersion,
    source: "pengaturan",
    status: "diterapkan",
    message: pesanSuksesPengaturan(hasil.versionBaru),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await writeDiagnostics(ctx, { settingsRequest: req });
  ctx.invalidateQueries();
  return { request: req, versionBaru: hasil.versionBaru };
}

export const settingsAndHealthActions = {
  getConfigAktual: defineAction({
    description: "D187-G Bagian 2 (E-35): membaca config.json AKTUAL dari disk pipeline (versi + isi proyeksi publik) — dipakai tab Pengaturan saat dibuka agar form memakai versi config terbaru, bukan versi beku snapshot terakhir. Baca-saja; tidak menulis apa pun.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), version: z.number(), config: snapshotConfigShape }),
    privileged: [privileged.readGarminFile],
    async handler(ctx): Promise<{ ok: true; version: number; config: SnapshotConfig }> {
      const aktual = await bacaConfigAktual(ctx);
      return { ok: true, version: aktual.version, config: aktual.config };
    },
  }),

  saveFreshnessSettings: defineAction({
    description: "D187-G Bagian 2 (E-35): ambang kesegaran kini disimpan SINKRON seperti Pengaturan lain — action menerapkan perubahan lewat jembatan privileged ke config_store.py (gerbang expected_version terhadap config.json AKTUAL) dan mengembalikan versi baru bila komit sukses, atau melempar pesan gagal/konflik detik itu juga; tidak ada lagi permintaan 'menunggu' untuk ambang ini. Ditolak bila masih ada permintaan pengaturan lain yang menunggu.",
    request: z.object({
      greenHours: z.number().int().min(1, "Ambang hijau minimal 1 jam").max(72, "Ambang hijau maksimal 72 jam"),
      yellowHours: z.number().int().min(2, "Ambang kuning minimal 2 jam").max(336, "Ambang kuning maksimal 336 jam"),
      durationWarnMinutes: z.number().int().min(1, "Ambang durasi minimal 1 menit").max(120, "Ambang durasi maksimal 120 menit"),
    }),
    response: z.object({ ok: z.literal(true), request: settingsRequestShape, versionBaru: z.number() }),
    privileged: [privileged.readGarminFile, privileged.terapkanPengaturanSinkron],
    async handler(ctx, args): Promise<{ ok: true; request: SettingsRequest; versionBaru: number }> {
      if (args.yellowHours <= args.greenHours) {
        throw new Error("Ambang kuning harus lebih besar dari ambang hijau.");
      }
      const changes: SettingsChanges = {
        kesegaran: { hijauJam: args.greenHours, kuningJam: args.yellowHours, durasiWarnMenit: args.durationWarnMinutes },
      };
      const aktual = await bacaConfigAktual(ctx);
      return { ok: true, ...(await simpanPengaturanSinkron(ctx, { changes, expectedVersion: aktual.version })) };
    },
  }),

  saveSettings: defineAction({
    description: "D187-G Bagian 2 (E-35): menyimpan perubahan pengaturan SECARA SINKRON (Step 0.6a + D26, jalur baru): memvalidasi bentuk & batas kasar perubahan di server (HR maks 30–250, kebutuhan tidur 3–16 jam, ambang kelengkapan 0–24 jam, cakupan PENUH 0,5–1, ambang kesegaran, tanggal kedaluwarsa YYYY-MM-DD, kuning > hijau efektif, nama jam ≤ 80 & firmware ≤ 40 karakter), membaca versi config.json AKTUAL (bukan versi beku snapshot), lalu menerapkan lewat jembatan privileged ke config_store.py dan mengembalikan sukses beserta versi baru ATAU melempar pesan gagal/konflik detik itu juga. DILARANG menampilkan 'Tersimpan' sebelum config_store.py benar-benar komit sukses (terverifikasi baca-ulang). Konflik/gagal dicatat sebagai permintaan berstatus 'ditolak' agar banner Pengaturan menampilkannya (0 penolakan diam-diam). Ditolak bila masih ada permintaan menunggu. Space tidak pernah menulis config.json.",
    request: z.object({
      changes: settingsChangesShape,
      expectedVersion: z.number().int().min(0, "Versi config tidak valid"),
    }),
    response: z.object({ ok: z.literal(true), request: settingsRequestShape, versionBaru: z.number() }),
    privileged: [privileged.readGarminFile, privileged.terapkanPengaturanSinkron],
    async handler(ctx, args): Promise<{ ok: true; request: SettingsRequest; versionBaru: number }> {
      const hasil = await simpanPengaturanSinkron(ctx, { changes: args.changes, expectedVersion: args.expectedVersion });
      return { ok: true, request: hasil.request, versionBaru: hasil.versionBaru };
    },
  }),

  resetSettings: defineAction({
    description: "Menyimpan permintaan 'Kembalikan default' dari halaman Pengaturan (Step 0.6a): permintaan reset MODE AMAN (tanpa force) berstatus 'menunggu' — agen mengeksekusinya lewat config_store.py reset-defaults pada refresh berikutnya; reset aman pipeline MEMPERTAHANKAN ambang kelengkapan hasil kalibrasi aktif dan tanggal kedaluwarsa key. Ditolak bila masih ada permintaan lain yang menunggu.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), request: settingsRequestShape }),
    async handler(ctx): Promise<{ ok: true; request: SettingsRequest }> {
      const diag = await readDiagnostics(ctx);
      if (diag.settingsRequest?.status === "menunggu") {
        throw new Error("Masih ada permintaan pengaturan yang menunggu dieksekusi agen pada refresh berikutnya — tunggu sampai statusnya diterapkan/ditolak sebelum meminta reset.");
      }
      const nowIso = new Date().toISOString();
      const req: SettingsRequest = {
        id: `set-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
        kind: "reset",
        changes: null,
        setArgs: [],
        expectedVersion: diag.snapshotConfig?.version ?? null,
        source: "pengaturan",
        status: "menunggu",
        message: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await writeDiagnostics(ctx, { settingsRequest: req });
      ctx.invalidateQueries();
      return { ok: true, request: req };
    },
  }),

  markSettingsRequest: defineAction({
    description: "Menandai hasil eksekusi permintaan pengaturan oleh agen (Step 0.6a): dipanggil agen SETELAH menjalankan config_store.py pada run refresh — status 'diterapkan' bila CLI exit 0, atau 'ditolak' beserta pesannya (konflik versi: 'Versi config sudah berubah (kini vX); muat ulang lalu coba lagi'; validasi: pesan error CLI apa adanya). Hanya permintaan dengan id yang cocok yang ditandai.",
    request: z.object({
      requestId: z.string().trim().min(1, "requestId tidak boleh kosong").max(80),
      status: z.enum(["diterapkan", "ditolak"]),
      message: z.string().trim().max(1000).optional(),
    }),
    response: z.object({ ok: z.literal(true), found: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; found: boolean }> {
      const diag = await readDiagnostics(ctx);
      const current = diag.settingsRequest;
      if (!current || current.id !== args.requestId) {
        return { ok: true, found: false };
      }
      await writeDiagnostics(ctx, {
        settingsRequest: {
          ...current,
          status: args.status,
          message: args.message ?? current.message,
          updatedAt: new Date().toISOString(),
        },
      });
      ctx.invalidateQueries();
      return { ok: true, found: true };
    },
  }),

  markHealthRecordRequest: defineAction({
    description: "Mencatat permintaan rekam medis (MCU/lab) dari panel Catatan Medis di tab Jurnal (Step 0.10 — pola agen yang sama dengan Jurnal/Pengaturan, DITAMBAH konfirmasi WAJIB): memvalidasi lewat prepareHealthRecordRequest — payload TANPA confirmed === true DITOLAK, type 'tambah' dengan records kosong DITOLAK, tanggal harus tanggal kalender sah, flag dihitung kode dari nilai vs rujukan — lalu menyimpan permintaan berstatus 'menunggu'. type 'tambah' membawa baris draf yang sudah ditinjau & disunting pengguna di kartu pratinjau; type 'hapus' membawa recordId rekaman terbit. Space TIDAK menulis history.db/workspace — agen mengeksekusi permintaan lewat CLI health_records.py pada sinkron berikutnya dan menandainya lewat resolveHealthRecordRequest.",
    request: z.object({
      type: z.enum(["tambah", "hapus"]).optional(),
      confirmed: z.boolean(),
      records: z.array(z.object({
        tanggal: z.string().max(10),
        kategori: z.string().trim().max(60, "Kategori terlalu panjang").nullable().optional(),
        parameter: z.string().trim().max(120, "Parameter terlalu panjang"),
        nilaiAngka: z.number().nullable().optional(),
        nilaiTeks: z.string().trim().max(200, "Nilai teks terlalu panjang").nullable().optional(),
        satuan: z.string().trim().max(30, "Satuan terlalu panjang").nullable().optional(),
        rujukanMin: z.number().nullable().optional(),
        rujukanMaks: z.number().nullable().optional(),
        catatan: z.string().trim().max(500, "Catatan terlalu panjang").nullable().optional(),
      })).max(50, "Terlalu banyak baris dalam satu permintaan (maks 50)").optional(),
      recordId: z.union([z.number(), z.string()]).optional(),
    }),
    response: z.object({ ok: z.literal(true), request: healthRecordRequestShape }),
    async handler(ctx, args): Promise<{ ok: true; request: HealthRecordRequest }> {
      const prepared = prepareHealthRecordRequest({
        type: args.type ?? null,
        confirmed: args.confirmed,
        records: args.records ?? null,
        recordId: args.recordId ?? null,
      });
      if (!prepared.ok) {
        throw new Error(prepared.error);
      }
      const diag = await readDiagnostics(ctx);
      const nowIso = new Date().toISOString();
      const req: HealthRecordRequest = {
        id: `medis-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
        type: prepared.type,
        records: prepared.records,
        recordId: prepared.recordId,
        status: "menunggu",
        message: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await writeDiagnostics(ctx, {
        healthRecordRequests: [req, ...diag.healthRecordRequests].slice(0, 20),
      });
      ctx.invalidateQueries();
      return { ok: true, request: req };
    },
  }),

  resolveHealthRecordRequest: defineAction({
    description: "Menandai hasil eksekusi permintaan rekam medis oleh agen (Step 0.10): dipanggil agen SETELAH menjalankan CLI health_records.py (tambah/hapus) pada run sinkron — status 'diterapkan' bila CLI sukses, atau 'ditolak' beserta pesannya. Hanya permintaan dengan id yang cocok dan masih 'menunggu' yang ditandai.",
    request: z.object({
      requestId: z.string().trim().min(1, "requestId tidak boleh kosong").max(80),
      status: z.enum(["diterapkan", "ditolak"]),
      message: z.string().trim().max(1000).optional(),
    }),
    response: z.object({ ok: z.literal(true), found: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; found: boolean }> {
      const diag = await readDiagnostics(ctx);
      const idx = diag.healthRecordRequests.findIndex((r) => r.id === args.requestId && r.status === "menunggu");
      if (idx < 0) {
        return { ok: true, found: false };
      }
      const next = diag.healthRecordRequests.map((r, i) =>
        i === idx
          ? { ...r, status: args.status, message: args.message ?? r.message, updatedAt: new Date().toISOString() }
          : r,
      );
      await writeDiagnostics(ctx, { healthRecordRequests: next });
      ctx.invalidateQueries();
      return { ok: true, found: true };
    },
  }),

  draftLabRecords: defineAction({
    description: "Membuat DRAF baris rekam medis dari teks hasil lab yang ditempel pengguna (Step 0.10): parsing DETERMINISTIK per baris (parseLabTextDraft — pola 'Parameter: nilai satuan (rujukan a–b)', angka koma desimal Indonesia didukung, flag dihitung dari nilai vs rujukan). Hasilnya HANYA draf untuk kartu pratinjau yang dapat disunting — action ini TIDAK menyimpan apa pun; penyimpanan hanya lewat markHealthRecordRequest dengan konfirmasi eksplisit.",
    request: z.object({
      text: z.string().trim().min(1, "Teks hasil lab tidak boleh kosong").max(20000, "Teks hasil lab terlalu panjang (maks 20000 karakter)"),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD").optional(),
    }),
    response: z.object({ records: z.array(healthRecordDraftShape) }),
    async handler(_ctx, args): Promise<{ records: HealthRecordDraft[] }> {
      const tanggal = args.tanggal && isRealCalendarDate(args.tanggal) ? args.tanggal : todayJakarta();
      return { records: parseLabTextDraft(args.text, tanggal) };
    },
  }),

  setKeyExpiryDate: defineAction({
    description: "Menyimpan pengaturan tanggal kedaluwarsa key Garmin (YYYY-MM-DD) di Space dan meminta agen menyelaraskannya ke config.json pipeline lalu menjalankan ulang tes pipeline.",
    request: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx, args) {
      await writeDiagnostics(ctx, { keyExpiryOverride: args.date });
      const run = await startRun(ctx, "key", `Selaraskan tanggal kedaluwarsa key (${args.date}) ke pipeline`);
      const res = await ctx.agent.spawnTask(
        [
          "Selaraskan tanggal kedaluwarsa key Garmin ke pipeline untuk Space gayuh-biolab-graph. Key-nya sendiri TIDAK berubah dan TIDAK boleh diminta, ditampilkan, atau disimpan di mana pun — tugas ini hanya menulis TANGGAL kedaluwarsanya.",
          "Langkah persis:",
          `1. Baca file ~/workspace/garmin_base_graph/config.json, ubah HANYA field keyExpiryDate menjadi "${args.date}" (pertahankan field lain apa adanya), lalu tulis kembali file itu sebagai JSON.`,
          "2. Jalankan: python3 ~/workspace/garmin_base_graph/tests_pipeline.py --write-snapshot — menulis payload pipelineTests baru (termasuk keyInfo dengan tanggal kedaluwarsa baru) ke ~/workspace/garmin_base_graph/snapshot.json. Dilarang menjalankan sync.py, backfill_history.py, atau build_snapshot.py, dan dilarang memanggil saveSnapshotByRef.",
          "3. Panggil action savePipelineTestsByRef milik Space ini dengan runId persis \"" + run.id + "\" — action itu membaca SENDIRI snapshot.json dan mengambil objek pipelineTests dari berkasnya; jangan menyalin isi payload apa pun (jalur referensi Step 0.4b).",
          `Jika ada langkah yang gagal, panggil action finishRun dengan runId persis "${run.id}", status "gagal", dan message berisi alasan kegagalannya dalam Bahasa Indonesia.`,
        ].join("\n"),
        { expectsAction: "savePipelineTestsByRef", dedupeKey: `garmin-key-expiry-${run.id}` },
      );
      ctx.invalidateQueries();
      if (!res.ok) {
        await finishRunRecord(ctx, run.id, "gagal", "Agen penyelarasan tidak bisa dimulai; tanggal tersimpan di Space dan akan selaras ke pipeline pada sinkron berikutnya.");
        return { started: false, taskId: null, runId: run.id, message: "Tanggal tersimpan di Space. Penyelarasan ke pipeline tidak bisa dimulai sekarang — akan selaras pada sinkron berikutnya." };
      }
      return { started: true, taskId: res.taskId, runId: run.id, message: `Tanggal kedaluwarsa key ${args.date} tersimpan — penyelarasan ke pipeline berjalan, statusnya tampil di Diagnostik.` };
    },
  }),
};
