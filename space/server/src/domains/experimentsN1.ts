// Domain tindakan hasil penguraian monolit (WP-5, D174-G) — perilaku identik, hanya struktur berkas.
import { defineAction, z } from "@hatch/space-sdk";
import { privileged } from "@space/privileged";






import { finishRunRecord, startRun } from "../lib/libS21";
import { CONFIRMATION_ANSWERS, startCompletenessRun } from "../lib/libS27";

export const experimentsN1Actions = {
  acceptRecordDrop: defineAction({
    description: "Jalan keluar G01 (Step 0.4): meminta agen menjalankan sync.py --accept-drop — perintah itu sendiri yang memperbarui baseline G01 ke keadaan history.db sekarang dan mencatat kejadiannya ke CHANGELOG pipeline — lalu menandai hasil gerbang tersimpan sebagai sudah diterima agar kartu 'Record hilang (G01)' hilang dari Diagnostik.",
    request: z.object({}),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx) {
      const run = await startRun(ctx, "accept", "Terima penurunan record (G01) — sync.py --accept-drop");
      const res = await ctx.agent.spawnTask(
        [
          "Jalankan jalan keluar G01 untuk Space gayuh-biolab-graph: user sudah mengonfirmasi penerimaan penurunan record di UI Diagnostik. Perintah sync.py --accept-drop SENDIRI yang memperbarui baseline G01 dan menulis entri CHANGELOG — jangan mengedit baseline, history.db, atau CHANGELOG dengan cara lain apa pun.",
          "Langkah persis:",
          "1. Jalankan: python3 ~/workspace/garmin_base_graph/sync.py --accept-drop — perintah ini menghitung record yang hilang terhadap manifest sinkron sukses terakhir, memperbarui baseline G01 (last_good_counts + last_good_manifest) ke keadaan history.db sekarang, dan menambahkan entri penerimaan ke ~/workspace/garmin_base_graph/CHANGELOG.md. Jangan pernah meminta, menampilkan, atau menyimpan API key/token di mana pun.",
          `2. Baca exit code dan ringkasan yang dicetak perintah itu. Panggil action finishRun milik Space ini dengan runId persis "${run.id}", status "selesai" bila exit code 0 (atau "gagal" bila bukan 0), message = ringkasan tercetak perintah itu (record hilang yang diterima + baseline baru: jumlah hari & aktivitas) dalam Bahasa Indonesia, dan gateAccepted: true HANYA bila exit code 0.`,
          "DILARANG: menjalankan sync.py mode sinkron penuh, backfill_history.py, build_snapshot.py, atau memanggil saveSnapshotByRef pada tugas ini — tugas ini hanya menerima penurunan baseline.",
        ].join("\n"),
        { expectsAction: "finishRun", dedupeKey: `garmin-accept-drop-${run.id}` },
      );
      if (!res.ok) {
        await finishRunRecord(ctx, run.id, "gagal", "Agen penerimaan penurunan tidak bisa dimulai saat ini. Baseline G01 belum berubah.");
        return { started: false, taskId: null, runId: run.id, message: "Penerimaan penurunan tidak bisa dimulai saat ini. Baseline G01 belum berubah." };
      }
      return { started: true, taskId: res.taskId, runId: run.id, message: "Penerimaan penurunan dijalankan (sync.py --accept-drop) — statusnya tampil di Diagnostik; kartu G01 hilang setelah selesai." };
    },
  }),

  answerConfirmation: defineAction({
    description: "Menjawab satu penanda 'perlu konfirmasi' kelengkapan (Step 0.5 v2.3): meminta agen menjalankan completeness.py --confirm <tanggal> --penanda <jenis> --jawaban \"<jawaban>\" di ~/workspace/garmin_base_graph (jawaban tersimpan di pipeline dan boleh mengubah status hari itu; status asli tetap tersimpan di pipeline), lalu menjalankan ulang tes pipeline dan menyimpan hasilnya by-reference agar Diagnostik segar.",
    request: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
      penanda: z.string().regex(/^[a-z0-9_]{1,64}$/, "Jenis penanda tidak valid"),
      jawaban: z.enum(CONFIRMATION_ANSWERS),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx, args) {
      return startCompletenessRun(ctx, {
        label: `Jawab konfirmasi kelengkapan ${args.date} (${args.penanda}): "${args.jawaban}"`,
        command: `python3 completeness.py --confirm ${args.date} --penanda ${args.penanda} --jawaban "${args.jawaban}"`,
        doneNote: `Jawaban "${args.jawaban}" untuk ${args.date} sedang disimpan ke pipeline — status run tampil di Diagnostik; tampilan status diperbarui setelah run selesai.`,
      });
    },
  }),

  undoConfirmation: defineAction({
    description: "Membatalkan jawaban konfirmasi kelengkapan tersimpan untuk satu tanggal (Step 0.5 v2.3): meminta agen menjalankan completeness.py --undo-confirm <tanggal> di ~/workspace/garmin_base_graph (status asli hari itu berlaku lagi), lalu menjalankan ulang tes pipeline dan menyimpan hasilnya by-reference agar Diagnostik segar.",
    request: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx, args) {
      return startCompletenessRun(ctx, {
        label: `Batalkan konfirmasi kelengkapan ${args.date}`,
        command: `python3 completeness.py --undo-confirm ${args.date}`,
        doneNote: `Pembatalan konfirmasi ${args.date} sedang dijalankan — status run tampil di Diagnostik; tampilan status diperbarui setelah run selesai.`,
      });
    },
  }),

  applyCalibration: defineAction({
    description: "Menyetujui usulan kalibrasi ambang kelengkapan yang menunggu persetujuan (Step 0.5 v2.3): meminta agen menjalankan completeness.py --apply-calibration <id> di ~/workspace/garmin_base_graph, lalu menjalankan ulang tes pipeline dan menyimpan hasilnya by-reference agar Diagnostik segar.",
    request: z.object({
      id: z.number().int().positive("ID kalibrasi tidak valid"),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx, args) {
      return startCompletenessRun(ctx, {
        label: `Setujui usulan kalibrasi kelengkapan #${args.id}`,
        command: `python3 completeness.py --apply-calibration ${args.id}`,
        doneNote: `Persetujuan kalibrasi #${args.id} sedang dijalankan — status run tampil di Diagnostik; ambang baru tampil setelah run selesai.`,
      });
    },
  }),

  rejectCalibration: defineAction({
    description: "Menolak usulan kalibrasi ambang kelengkapan yang menunggu persetujuan (Step 0.5 v2.3): meminta agen menjalankan completeness.py --reject-calibration <id> di ~/workspace/garmin_base_graph (penolakan dicatat pipeline), lalu menjalankan ulang tes pipeline dan menyimpan hasilnya by-reference agar Diagnostik segar.",
    request: z.object({
      id: z.number().int().positive("ID kalibrasi tidak valid"),
    }),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx, args) {
      return startCompletenessRun(ctx, {
        label: `Tolak usulan kalibrasi kelengkapan #${args.id}`,
        command: `python3 completeness.py --reject-calibration ${args.id}`,
        doneNote: `Penolakan kalibrasi #${args.id} sedang dijalankan — status run tampil di Diagnostik.`,
      });
    },
  }),

  // WP-9 (D179-G): aksi uji mandiri N=1 (FP-05) lewat jalur
  // istimewa execPipelineTool/manageN1Trial -> CLI
  // plugins/eksperimen_n1.py. Space tidak menghitung penilaian
  // uji — CLI pipeline yang menulis n1_trials/n1_adherence dan
  // menilai; aksi ini hanya meneruskan & mengembalikan JSON
  // hasil CLI apa adanya.
  n1StatusUji: defineAction({
    description: "Status uji mandiri N=1 (FP-05): daftar uji + kepatuhan terakhir dari CLI eksperimen_n1.py lewat manageN1Trial (baca-saja).",
    request: z.object({ trialId: z.string().min(1).max(60).optional() }),
    response: z.object({ ok: z.boolean(), queued: z.boolean(), hasilJson: z.string().nullable(), error: z.string().nullable() }),
    privileged: [privileged.execPipelineTool],
    async handler(ctx, args) {
      const r = await ctx.executePrivileged(privileged.execPipelineTool, { operation: "manageN1Trial", action: "status", trialId: args.trialId });
      return { ok: r.ok, queued: r.queued, hasilJson: r.stdoutJson, error: r.error };
    },
  }),

  n1BuatUji: defineAction({
    description: "Membuat uji mandiri N=1 baru (FP-05): nama + perlakuan + metrik + tanggal mulai + durasi diteruskan ke CLI eksperimen_n1.py buat_trial lewat manageN1Trial; jadwal fase dihitung CLI, bukan Space.",
    request: z.object({
      nama: z.string().min(1).max(120),
      variabel: z.string().min(1).max(120),
      metrik: z.string().min(1).max(60),
      tanggalMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      durasiHari: z.number().int().min(1).max(365),
      washoutHari: z.number().int().min(0).max(90).optional(),
    }),
    response: z.object({ ok: z.boolean(), queued: z.boolean(), hasilJson: z.string().nullable(), error: z.string().nullable() }),
    privileged: [privileged.execPipelineTool],
    async handler(ctx, args) {
      const r = await ctx.executePrivileged(privileged.execPipelineTool, { operation: "manageN1Trial", action: "mulai", nama: args.nama, variabel: args.variabel, metrik: args.metrik, tanggalMulai: args.tanggalMulai, durasiHari: args.durasiHari, washoutHari: args.washoutHari });
      return { ok: r.ok, queued: r.queued, hasilJson: r.stdoutJson, error: r.error };
    },
  }),

  n1CatatKepatuhan: defineAction({
    description: "Mencatat kepatuhan harian satu uji N=1 (patuh/tidak + nilai metrik opsional) ke CLI eksperimen_n1.py catat_kepatuhan_harian lewat manageN1Trial.",
    request: z.object({
      trialId: z.string().min(1).max(60),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      patuh: z.boolean(),
      nilaiMetrik: z.number().nullable().optional(),
      catatan: z.string().max(500).nullable().optional(),
    }),
    response: z.object({ ok: z.boolean(), queued: z.boolean(), hasilJson: z.string().nullable(), error: z.string().nullable() }),
    privileged: [privileged.execPipelineTool],
    async handler(ctx, args) {
      const r = await ctx.executePrivileged(privileged.execPipelineTool, { operation: "manageN1Trial", action: "catat", trialId: args.trialId, tanggal: args.tanggal, patuh: args.patuh, nilaiMetrik: args.nilaiMetrik ?? null, catatan: args.catatan ?? null });
      return { ok: r.ok, queued: r.queued, hasilJson: r.stdoutJson, error: r.error };
    },
  }),

  n1HentikanUji: defineAction({
    description: "Menghentikan satu uji N=1 yang berjalan (CLI eksperimen_n1.py hentikan_trial lewat manageN1Trial); penilaian akhir dihitung CLI.",
    request: z.object({ trialId: z.string().min(1).max(60) }),
    response: z.object({ ok: z.boolean(), queued: z.boolean(), hasilJson: z.string().nullable(), error: z.string().nullable() }),
    privileged: [privileged.execPipelineTool],
    async handler(ctx, args) {
      const r = await ctx.executePrivileged(privileged.execPipelineTool, { operation: "manageN1Trial", action: "henti", trialId: args.trialId });
      return { ok: r.ok, queued: r.queued, hasilJson: r.stdoutJson, error: r.error };
    },
  }),

  n1RingkasanUji: defineAction({
    description: "Ringkasan penilaian satu uji N=1 (hari patuh, status anti-intip, nilai-p & Cliff's delta bila syarat terpenuhi) dari CLI eksperimen_n1.py ringkasan lewat manageN1Trial — semua angka dihitung CLI.",
    request: z.object({ trialId: z.string().min(1).max(60) }),
    response: z.object({ ok: z.boolean(), queued: z.boolean(), hasilJson: z.string().nullable(), error: z.string().nullable() }),
    privileged: [privileged.execPipelineTool],
    async handler(ctx, args) {
      const r = await ctx.executePrivileged(privileged.execPipelineTool, { operation: "manageN1Trial", action: "ringkasan", trialId: args.trialId });
      return { ok: r.ok, queued: r.queued, hasilJson: r.stdoutJson, error: r.error };
    },
  }),

  rollbackCalibration: defineAction({
    description: "Membatalkan kalibrasi ambang kelengkapan yang terakhir diterapkan otomatis (Step 0.5 v2.3): meminta agen menjalankan completeness.py --rollback-calibration di ~/workspace/garmin_base_graph (ambang versi sebelumnya berlaku lagi dan riwayat dihitung ulang pipeline), lalu menjalankan ulang tes pipeline dan menyimpan hasilnya by-reference agar Diagnostik segar.",
    request: z.object({}),
    response: z.object({ started: z.boolean(), taskId: z.string().nullable(), runId: z.string().nullable(), message: z.string() }),
    async handler(ctx) {
      return startCompletenessRun(ctx, {
        label: "Batalkan kalibrasi kelengkapan terakhir (rollback)",
        command: "python3 completeness.py --rollback-calibration",
        doneNote: "Pembatalan kalibrasi sedang dijalankan — status run tampil di Diagnostik; ambang sebelumnya tampil setelah run selesai.",
      });
    },
  }),
};
