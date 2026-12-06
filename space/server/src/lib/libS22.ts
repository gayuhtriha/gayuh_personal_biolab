// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 22 dari 27; perilaku identik, hanya struktur berkas.
import { type Ctx } from "@hatch/space-sdk";





import { privileged } from "@space/privileged";
import type { SyncGate } from "./libS03";
import { loggerKelasUntukPreset } from "./libS17";
import type { LifeEventRequest } from "./libS17";
import type { BlockedState, FreshnessSettings, PipelineTestsIn, RunRecord, StoredGate, SyncTrigger } from "./libS19";
import { planSweep } from "./libS20";
import type { DiagnosticsPayload, SweepBuktiPipeline } from "./libS20";
import { finishRunRecord, keputusanMuatHasil, newRunId, parseSyncStatusLive, planSyncStartSesudahSweep, readDiagnostics, writeDiagnostics } from "./libS21";

// Menerapkan planSweep ke penyimpanan: menandai run basi sebagai gagal,
// menyetel flag failedAfterRetry bila retry yang gagal, dan MEMULAI tugas
// agen untuk setiap run retry yang diputuskan (tepat satu per run asal).
// Dipanggil di awal getDashboard/getDiagnostics/runSpaceTests dan sebelum
// memulai run sinkron baru, jadi keadaan run selalu segar di jalur baca.
// Perbaikan pengawas 2026-12-03: SEBELUM keputusan diambil, status
// pipeline dibaca LANGSUNG dari sync_status.json (jalur privileged yang
// sama dengan getSyncStatus) dan diteruskan ke planSweep sebagai bukti —
// pengawas tidak lagi menebak dari umur record saja. Berkas tak terbaca
// atau kontrak privileged tak tersedia di action pemanggil → bukti null
// dan keputusan jatuh PERSIS ke aturan lama (run > 10 menit = gagal).
export async function applySweep(ctx: Ctx): Promise<DiagnosticsPayload> {
  const diag = await readDiagnostics(ctx);
  let bukti: SweepBuktiPipeline | null = null;
  try {
    const read = await ctx.executePrivileged(privileged.readGarminFile, { which: "syncStatus" });
    if (read.ok && read.content != null) {
      const live = parseSyncStatusLive(read.content);
      if (live && live.tersedia) {
        bukti = {
          status: live.status,
          gate: live.gate,
          syncId: live.syncId,
          startedAt: live.startedAt,
          finishedAt: live.finishedAt,
          trigger: live.trigger,
        };
      }
    }
  } catch {
    bukti = null;
  }
  // Nomor sinkron yang benar-benar tersimpan (gerbang terakhir / gerbang
  // di blok tes pipeline — mana yang lebih besar): bahan keputusan
  // penyelamat run tertutup (4) di planSweep dan langkah muat otomatis
  // di bawah; keduanya memakai turunan yang sama agar tidak berbeda
  // pendapat tentang apa yang sudah termuat.
  const storedSyncIdTersimpan = Math.max(diag.lastGate?.syncId ?? -1, diag.pipelineTests?.syncGate?.syncId ?? -1);
  const plan = planSweep(diag.runs, Date.now(), newRunId, bukti, storedSyncIdTersimpan >= 0 ? storedSyncIdTersimpan : null);
  if (plan.changed) {
    let failedAfterRetry = diag.failedAfterRetry;
    for (const fid of plan.failedRetryIds) {
      failedAfterRetry = { at: new Date().toISOString(), runId: fid };
    }
    await writeDiagnostics(ctx, { runs: plan.runs, failedAfterRetry });
    for (const retry of plan.retries) {
      const spawned = await spawnSyncTask(ctx, retry);
      if (!spawned.ok) {
        // Retry bahkan tidak bisa dimulai → perlakukan sebagai retry gagal.
        await finishRunRecord(ctx, retry.id, "gagal", "Agen coba ulang otomatis tidak bisa dimulai saat ini. Coba Perbarui manual.");
        await writeDiagnostics(ctx, { failedAfterRetry: { at: new Date().toISOString(), runId: retry.id } });
      }
    }
  }
  // Muat hasil tertunda OTOMATIS (keputusan user 2026-12-03 13.30 WIB):
  // sesudah keputusan sweep, periksa keadaan tertahan yang TIDAK bisa
  // ditindak sweep — sinkron sudah selesai SUKSES di pipeline dan
  // hasilnya terbit, tetapi tidak ada run berjalan yang akan memuatnya
  // (kasus #63: run asal sudah ditutup "selesai" sebelum menyimpan).
  // keputusanMuatHasil mode "otomatis" yang memutuskan (tenggang +
  // tepat satu percobaan per nomor sinkron); nomor tersimpan dibaca
  // dari catatan gerbang terakhir (lastGate) dan gerbang di blok tes
  // pipeline — mana yang lebih besar — agar keadaan yang sebenarnya
  // sudah termuat tidak pernah dianggap tertahan.
  const diagKini = plan.changed ? await readDiagnostics(ctx) : diag;
  const storedSyncIdMuat = Math.max(diagKini.lastGate?.syncId ?? -1, diagKini.pipelineTests?.syncGate?.syncId ?? -1);
  const keputusanMuat = keputusanMuatHasil({
    live: bukti,
    storedSyncId: storedSyncIdMuat >= 0 ? storedSyncIdMuat : null,
    runs: diagKini.runs,
    mode: "otomatis",
    nowMs: Date.now(),
  });
  if (keputusanMuat.buat && keputusanMuat.syncId != null) {
    const trigBukti = bukti?.trigger;
    await mulaiRunMuatHasil(ctx, {
      syncId: keputusanMuat.syncId,
      trigger: trigBukti === "manual" || trigBukti === "otomatis" || trigBukti === "dibuka" || trigBukti === "otomatis-susulan" ? trigBukti : "manual",
      label: `Muat hasil sinkron #${keputusanMuat.syncId} (otomatis)`,
      message: `Dibuat otomatis oleh aplikasi: hasil sinkron #${keputusanMuat.syncId} sudah terbit di pipeline tetapi belum termuat (snapshot tersimpan masih sinkron #${storedSyncIdMuat >= 0 ? storedSyncIdMuat : "—"}) — run ini hanya memuat hasil itu lewat saveSnapshotByRef, tanpa menjalankan sync.py ulang.`,
    });
  }
  return readDiagnostics(ctx);
}

// Membuat record run MUAT-HASIL (loadSyncId) dan memulai tugas agennya —
// spawnSyncTask memilih instruksi muat-hasil dari loadSyncId (agen hanya
// memanggil saveSnapshotByRef; sync.py tidak dijalankan). Dipakai jalur
// otomatis (applySweep) dan tombol manual (action muatHasilSinkron).
// Single-flight di dalam: run muat-hasil yang sedang berjalan untuk
// nomor sinkron yang sama dipakai kembali, tidak dibuat duplikat.
// Fungsi ini TIDAK memanggil applySweep (menghindari rekursi).
export async function mulaiRunMuatHasil(
  ctx: Ctx,
  args: { syncId: number; trigger: SyncTrigger; label: string; message: string },
): Promise<{ run: RunRecord; spawned: boolean }> {
  const diag = await readDiagnostics(ctx);
  const existing = diag.runs.find((r) => r.loadSyncId === args.syncId && r.status === "berjalan");
  if (existing) return { run: existing, spawned: false };
  const record: RunRecord = {
    id: newRunId(),
    kind: "refresh",
    label: args.label,
    status: "berjalan",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    message: args.message,
    trigger: args.trigger,
    retryOf: null,
    retriedBy: null,
    days: null,
    followupDate: null,
    loadSyncId: args.syncId,
  };
  await writeDiagnostics(ctx, { runs: [record, ...diag.runs].slice(0, 20) });
  const spawned = await spawnSyncTask(ctx, record);
  if (!spawned.ok) {
    await finishRunRecord(ctx, record.id, "gagal", "Agen muat hasil tidak bisa dimulai saat ini. Hasil sinkron yang sudah terbit tetap bisa dimuat lewat tombol Muat hasil di laporan sinkron.");
    return { run: record, spawned: false };
  }
  return { run: record, spawned: true };
}

// Instruksi agen untuk run coba-ulang MUAT-HASIL (perbaikan pengawas
// 2026-12-03): pipeline sudah menerbitkan snapshot dari sinkron
// #loadSyncId dan run asal digagalkan pengawas sebelum hasilnya termuat.
// Tugas agen run ini HANYA memuat hasil yang sudah terbit itu lewat
// saveSnapshotByRef dengan runId-nya sendiri — sync.py TIDAK dijalankan
// ulang. Fungsi MURNI (teks yang sama dipakai spawnSyncTask) agar
// kontraknya dibuktikan tes AG72.
export function instruksiMuatHasilSync(run: RunRecord): string {
  const syncId = run.loadSyncId ?? 0;
  return [
    `Muat hasil sinkron Garmin yang SUDAH TERBIT untuk Space gayuh-biolab-graph (coba ulang otomatis — perbaikan pengawas 2026-12-03, run ${run.id}). Pipeline sudah menjalankan sync.py untuk sinkron #${syncId} dan menyelesaikannya dengan sukses; snapshot hasil run itu sudah terbit di berkas pipeline, tetapi run asal tidak pernah menutupnya sehingga hasil itu belum termuat di aplikasi. Tugasmu HANYA memuat hasil yang sudah ada itu — bukan menyinkron ulang.`,
    "Langkah persis:",
    `1. Baca file KECIL ~/workspace/garmin_base_graph/sync_status.json dan ambil syncId, gate, dan blocked darinya. Bila syncId di berkas itu BUKAN ${syncId} (sinkron yang lebih baru sudah menggantikannya): JANGAN menyimpan apa pun — panggil action finishRun milik Space ini dengan runId persis "${run.id}", status "gagal", message "Hasil sinkron #${syncId} sudah digantikan sinkron yang lebih baru sebelum sempat dimuat; tidak ada yang disimpan dari run ini." Lalu berhenti.`,
    `2. Bila syncId berkas itu ${syncId}: panggil action saveSnapshotByRef milik Space ini dengan HANYA { syncId: ${syncId}, runId: "${run.id}" } — action itu membaca sendiri ekspektasi resminya dari sync_status.json, memverifikasi SHA-256 dan ukuran snapshot.json, dan menyimpan hanya bila cocok persis (fencing D24: run ini masih aktif sehingga simpan diizinkan). DILARANG menyalin hash, ukuran, isi snapshot.json, atau payload data Garmin apa pun ke dalam panggilan action mana pun.`,
    `3. Sesudah panggilan itu — apa pun hasilnya — panggil action finishRun milik Space ini dengan runId persis "${run.id}", status "selesai" bila saveSnapshotByRef mengembalikan ok=true (selain itu "gagal" dengan message = alasan penolakannya apa adanya), message "Hasil sinkron #${syncId} yang sudah terbit dimuat ke aplikasi lewat coba ulang otomatis.", gateStatus = <field "gate" dari sync_status.json>, dan blocked = <objek field "blocked" dari sync_status.json, atau null>.`,
    "DILARANG KERAS: menjalankan sync.py atau perintah pipeline lain apa pun pada run ini (hasilnya sudah ada — menjalankan ulang hanya membuang waktu dan bisa mengganti hasil yang hendak dimuat), memakai data dari server/src/seedData.ts / konstanta SEED_SNAPSHOT, memanggil action seedInitialSnapshot, atau mengedit ~/workspace/garmin_base_graph/config.json secara langsung.",
  ].join("\n");
}

// Instruksi agen untuk SATU run sinkron (refresh/resync, termasuk retry).
// Satu-satunya jalur menjalankan sync.py dari Space: simpan snapshot HANYA
// bila exit code 0; bila bukan 0, agen membaca sync_status.json dan menutup
// run lewat finishRun DENGAN hasil gerbangnya (blokirGagal + missingRecords)
// agar Diagnostik bisa menampilkan jalan keluar G01 (Step 0.4 poin 7).
// Step 0.5b: pada SEMUA jalur selesai agen juga meneruskan gateStatus (tiga
// nilai) + blocked (persisten, D22) dari sync_status.json ke finishRun, dan
// WAJIB meneruskan runId-nya sendiri ke saveSnapshotByRef (fencing D24.3).
export async function spawnSyncTask(ctx: Ctx, run: RunRecord): Promise<{ ok: boolean; taskId: string | null }> {
  // Perbaikan pengawas 2026-12-03: run coba-ulang ber-loadSyncId memuat
  // hasil yang sudah terbit — instruksinya berbeda total dari run sinkron
  // biasa (tanpa sync.py, tanpa langkah pengaturan/jurnal/rekam medis:
  // semua itu milik run sinkron sungguhan yang sudah berjalan).
  if (run.loadSyncId != null) {
    const res = await ctx.agent.spawnTask(instruksiMuatHasilSync(run), {
      expectsAction: "saveSnapshotByRef",
      dedupeKey: `garmin-${run.kind}-${run.id}`,
    });
    return { ok: res.ok, taskId: res.ok ? res.taskId : null };
  }
  const trigger = run.trigger ?? "manual";
  const days = run.kind === "resync" ? (run.days ?? 3) : null;
  const cmd = days != null
    ? `python3 ~/workspace/garmin_base_graph/sync.py --trigger ${trigger} --days ${days}`
    : `python3 ~/workspace/garmin_base_graph/sync.py --trigger ${trigger}`;
  // Step 0.6a (butir F): sebelum run sinkron, agen WAJIB memeriksa
  // permintaan pengaturan yang menunggu (dari halaman Pengaturan /
  // formulir kesegaran Diagnostik) dan mengeksekusinya lewat CLI pipeline
  // config_store.py — perintah konkretnya disematkan di sini dari
  // permintaan tersimpan agar agen menjalankannya apa adanya. JANGAN
  // PERNAH mengedit config.json secara langsung (D26).
  const diagSpawn = await readDiagnostics(ctx);
  const pendingReq = diagSpawn.settingsRequest?.status === "menunggu" ? diagSpawn.settingsRequest : null;
  const settingsStep = pendingReq == null
    ? `1. PERMINTAAN PENGATURAN (Step 0.6a): saat instruksi ini dibuat TIDAK ada permintaan pengaturan yang menunggu. Bila kamu memeriksa action getDiagnostics dan menemukan settingsRequest berstatus "menunggu" (dibuat sesudah run ini dimulai), JANGAN eksekusi pada run ini — ia dieksekusi run berikutnya. Ingat: JANGAN PERNAH mengedit file ~/workspace/garmin_base_graph/config.json secara langsung; semua perubahan config hanya lewat CLI config_store.py.`
    : pendingReq.kind === "reset"
      ? `1. PERMINTAAN PENGATURAN MENUNGGU — RESET (Step 0.6a, WAJIB dikerjakan SEBELUM langkah sinkron): jalankan persis perintah ini: python3 ~/workspace/garmin_base_graph/config_store.py reset-defaults --expected-version ${pendingReq.expectedVersion ?? "<versi saat ini: baca dulu dari keluaran python3 ~/workspace/garmin_base_graph/config_store.py get, field meta.config_version>"} --source rollback --reason "Kembalikan default dari Pengaturan" — TANPA flag --force (reset aman: pipeline MEMPERTAHANKAN ambang kelengkapan hasil kalibrasi aktif dan tanggal kedaluwarsa key). JANGAN PERNAH mengedit config.json secara langsung. Baca exit code-nya: 0 = sukses → panggil action markSettingsRequest milik Space ini dengan { requestId: "${pendingReq.id}", status: "diterapkan", message: "Reset default diterapkan lewat config_store.py (reset aman — ambang kalibrasi aktif dipertahankan); snapshot baru dari run ini membawanya." }; exit code 2 (konflik versi) → panggil markSettingsRequest dengan { requestId: "${pendingReq.id}", status: "ditolak", message: "Versi config sudah berubah (kini v<versi saat ini dari keluaran config_store.py get>); muat ulang lalu coba lagi" }; exit code lain → markSettingsRequest status "ditolak" dengan message = pesan error CLI apa adanya. Sesudah penandaan itu, LANJUTKAN langkah sinkron di bawah seperti biasa agar snapshot baru terbit membawa config hasil reset.`
      : `1. PERMINTAAN PENGATURAN MENUNGGU (Step 0.6a, WAJIB dikerjakan SEBELUM langkah sinkron): jalankan persis perintah ini: python3 ~/workspace/garmin_base_graph/config_store.py set --expected-version ${pendingReq.expectedVersion ?? "<versi saat ini: baca dulu dari keluaran python3 ~/workspace/garmin_base_graph/config_store.py get, field meta.config_version>"} --source pengaturan --reason "Pengaturan Space" ${pendingReq.setArgs.map((a) => `--set ${a}`).join(" ")}. JANGAN PERNAH mengedit config.json secara langsung — perintah CLI di atas adalah satu-satunya jalur perubahan config (gerbang versi + riwayat config_history, D26). Baca exit code-nya: 0 = sukses → panggil action markSettingsRequest milik Space ini dengan { requestId: "${pendingReq.id}", status: "diterapkan", message: "Diterapkan lewat config_store.py; snapshot baru dari run ini membawa config barunya." }; exit code 2 (konflik versi) → panggil markSettingsRequest dengan { requestId: "${pendingReq.id}", status: "ditolak", message: "Versi config sudah berubah (kini v<versi saat ini dari keluaran config_store.py get>); muat ulang lalu coba lagi" }; exit code lain (validasi) → markSettingsRequest status "ditolak" dengan message = pesan error CLI apa adanya. Sesudah penandaan itu, LANJUTKAN langkah sinkron di bawah seperti biasa agar snapshot baru terbit membawa config baru.`;
  // Step 0.9 (D36): permintaan Jurnal life_events yang menunggu (dari tab
  // Jurnal) dieksekusi agen lewat CLI life_events.py SEBELUM sync.py —
  // perintah konkret per permintaan disematkan di sini dari simpanan agar
  // agen menjalankannya apa adanya. Space tidak pernah menulis
  // history.db sendiri; CLI pipeline adalah satu-satunya penulis.
  const pendingJurnal = (diagSpawn.lifeEventRequests ?? []).filter((r) => r.status === "menunggu");
  // SI-72 (D167-G): permintaan LOGGER (dari chat AI / label satu-ketuk
  // SI-39 / koreksi Card Memori) dieksekusi lewat CLI logger_konteks.py
  // — simpan (exit 0 sukses; exit 1 validasi gagal; exit 2 KONFLIK
  // DURASI: tandai "ditolak" dengan message = keluaran JSON CLI apa
  // adanya agar selisihnya ditanyakan ke user lewat chat), tolak,
  // koreksi-edit, koreksi-hapus. Permintaan Jurnal formulir lama tetap
  // lewat life_events.py seperti sebelumnya.
  const kutipCli = (s: string) => `"${s.replace(/"/g, "'")}"`;
  const perintahPermintaanJurnal = (r: LifeEventRequest): string => {
    if (r.kind === "tolak") {
      return `   - [${r.id}] TOLAK usulan logger kelas ${r.kelas ?? loggerKelasUntukPreset(r.tipe) ?? "?"} tanggal ${r.tanggal} (user membatalkan — TIDAK ada entri yang disimpan): python3 ~/workspace/garmin_base_graph/logger_konteks.py tolak --kelas ${r.kelas ?? loggerKelasUntukPreset(r.tipe) ?? "lainnya"} --tipe ${r.tipe} --tanggal ${r.tanggal} --teks ${kutipCli(r.catatan ?? "")} --alasan ${kutipCli(r.alasan ?? "dibatalkan user")}`;
    }
    if (r.kind === "edit") {
      const flags = [
        r.tanggal ? `--tanggal ${r.tanggal}` : "",
        r.tipe ? `--tipe ${r.tipe}` : "",
        r.label ? `--label ${kutipCli(r.label)}` : "",
        r.nilaiAngka != null ? `--nilai ${r.nilaiAngka}` : "",
        r.catatan ? `--catatan ${kutipCli(r.catatan)}` : "",
        r.jamMulai ? `--jam-mulai ${r.jamMulai}` : "",
        r.jamSelesai ? `--jam-selesai ${r.jamSelesai}` : "",
        r.kecualikanBaseline ? `--kecualikan-baseline ya` : "",
      ].filter(Boolean).join(" ");
      return `   - [${r.id}] KOREKSI-EDIT entri id ${r.targetId} (entri yang SAMA diubah, id dipertahankan): python3 ~/workspace/garmin_base_graph/logger_konteks.py koreksi-edit ${r.targetId}${flags ? ` ${flags}` : ""}`;
    }
    if (r.kind === "hapus") {
      return r.targetId != null
        ? `   - [${r.id}] KOREKSI-HAPUS entri id ${r.targetId}: python3 ~/workspace/garmin_base_graph/logger_konteks.py koreksi-hapus ${r.targetId}`
        : `   - [${r.id}] HAPUS event id ${r.eventId}: python3 ~/workspace/garmin_base_graph/life_events.py hapus ${r.eventId}`;
    }
    const dariLogger = r.sumber != null && r.sumber !== "jurnal-space";
    if (dariLogger) {
      const kelas = r.kelas ?? loggerKelasUntukPreset(r.tipe) ?? "lainnya";
      return `   - [${r.id}] SIMPAN logger ${r.tanggal} kelas ${kelas} tipe ${r.tipe} (${r.label ?? r.tipe}): python3 ~/workspace/garmin_base_graph/logger_konteks.py simpan --kelas ${kelas} --tipe ${r.tipe} --tanggal ${r.tanggal}${r.label ? ` --label ${kutipCli(r.label)}` : ""}${r.nilaiAngka != null ? ` --nilai ${r.nilaiAngka}` : ""} --catatan ${kutipCli(r.catatan ?? "")}${r.jamMulai ? ` --jam-mulai ${r.jamMulai}` : ""}${r.jamSelesai ? ` --jam-selesai ${r.jamSelesai}` : ""}${r.durasiDisebutMenit != null ? ` --durasi-disebut-menit ${r.durasiDisebutMenit}` : ""}${r.statusKonfirmasi ? ` --status ${r.statusKonfirmasi}` : ""}${r.asalPemicu ? ` --asal ${r.asalPemicu}` : ""} --sumber ${r.sumber} --kecualikan-baseline ${r.kecualikanBaseline ? "ya" : "tidak"}`;
    }
    return `   - [${r.id}] TAMBAH ${r.tanggal} tipe ${r.tipe} (${r.label ?? r.tipe}): python3 ~/workspace/garmin_base_graph/life_events.py tambah --tanggal ${r.tanggal} --tipe ${r.tipe}${r.nilaiAngka != null ? ` --nilai ${r.nilaiAngka}` : ""}${r.catatan ? ` --catatan "${r.catatan.replace(/"/g, "'")}"` : ""} --kecualikan-baseline ${r.kecualikanBaseline ? "ya" : "tidak"} --sumber jurnal-space`;
  };
  const jurnalStep = pendingJurnal.length === 0
    ? `2. PERMINTAAN JURNAL (Step 0.9): saat instruksi ini dibuat TIDAK ada permintaan Jurnal yang menunggu. Bila kamu memeriksa action getDiagnostics dan menemukan lifeEventRequests berstatus "menunggu" (dibuat sesudah run ini dimulai), JANGAN eksekusi pada run ini — ia dieksekusi run berikutnya.`
    : `2. PERMINTAAN JURNAL & LOGGER MENUNGGU (Step 0.9 + SI-72, WAJIB dikerjakan SEBELUM langkah sinkron, sesudah langkah 1): ada ${pendingJurnal.length} permintaan Jurnal/Logger. Untuk SETIAP permintaan di bawah, jalankan persis perintah CLI-nya dari folder ~/workspace/garmin_base_graph, baca exit code-nya, lalu tandai hasilnya lewat action resolveLifeEventRequest milik Space ini dengan { requestId: "<id permintaan>", status: "diterapkan" } bila exit code 0, atau status "ditolak" + message = pesan error CLI apa adanya bila gagal (KHUSUS logger_konteks.py simpan exit code 2 = konflik durasi: tandai "ditolak" dengan message = keluaran JSON CLI apa adanya — selisih durasi itu akan ditanyakan ke user lewat chat, JANGAN dipilih diam-diam). JANGAN mengedit history.db dengan cara lain apa pun.\n${pendingJurnal.map(perintahPermintaanJurnal).join("\n")}\n   Sesudah semua permintaan ditandai, LANJUTKAN langkah sinkron di bawah seperti biasa agar snapshot baru terbit membawa blok lifeEvents terbaru.`;
  // Step 0.10: permintaan rekam medis yang menunggu (dari panel Catatan
  // Medis tab Jurnal — semuanya sudah TERKONFIRMASI eksplisit oleh
  // pengguna lewat tombol "Konfirmasi & Simpan ke Rekam Medis")
  // dieksekusi agen lewat CLI health_records.py SEBELUM sync.py, pola
  // yang sama dengan permintaan Jurnal.
  const pendingMedis = (diagSpawn.healthRecordRequests ?? []).filter((r) => r.status === "menunggu");
  const medisStep = pendingMedis.length === 0
    ? `3. PERMINTAAN REKAM MEDIS (Step 0.10): saat instruksi ini dibuat TIDAK ada permintaan rekam medis yang menunggu. Bila kamu memeriksa action getDiagnostics dan menemukan healthRecordRequests berstatus "menunggu" (dibuat sesudah run ini dimulai), JANGAN eksekusi pada run ini — ia dieksekusi run berikutnya.`
    : `3. PERMINTAAN REKAM MEDIS MENUNGGU (Step 0.10, WAJIB dikerjakan SEBELUM langkah sinkron, sesudah langkah 2): ada ${pendingMedis.length} permintaan rekam medis TERKONFIRMASI dari panel Catatan Medis. Untuk SETIAP permintaan di bawah, jalankan perintah CLI-nya dari folder ~/workspace/garmin_base_graph, baca exit code-nya, lalu tandai hasilnya lewat action resolveHealthRecordRequest milik Space ini dengan { requestId: "<id permintaan>", status: "diterapkan" } bila exit code 0, atau status "ditolak" + message = pesan error CLI apa adanya bila gagal. JANGAN mengedit history.db dengan cara lain apa pun, dan JANGAN mengubah nilai draf pengguna.\n${pendingMedis.map((r) => r.type === "hapus"
        ? `   - [${r.id}] HAPUS rekaman id ${r.recordId}: python3 ~/workspace/garmin_base_graph/health_records.py hapus ${r.recordId}`
        : `   - [${r.id}] TAMBAH ${r.records.length} baris terkonfirmasi:\n${r.records.map((rec) => `       python3 ~/workspace/garmin_base_graph/health_records.py tambah --tanggal ${rec.tanggal} --parameter "${rec.parameter.replace(/"/g, "'")}"${rec.kategori ? ` --kategori "${rec.kategori.replace(/"/g, "'")}"` : ""}${rec.nilaiAngka != null ? ` --nilai-angka ${rec.nilaiAngka}` : ""}${rec.nilaiTeks ? ` --nilai-teks "${rec.nilaiTeks.replace(/"/g, "'")}"` : ""}${rec.satuan ? ` --satuan "${rec.satuan.replace(/"/g, "'")}"` : ""}${rec.rujukanMin != null ? ` --rujukan-min ${rec.rujukanMin}` : ""}${rec.rujukanMaks != null ? ` --rujukan-maks ${rec.rujukanMaks}` : ""} --flag ${rec.flag ?? "normal"}${rec.catatan ? ` --catatan "${rec.catatan.replace(/"/g, "'")}"` : ""} --sumber space`).join("\n")}`).join("\n")}\n   Sesudah semua permintaan ditandai, LANJUTKAN langkah sinkron di bawah seperti biasa agar snapshot baru terbit membawa blok healthRecords terbaru.`;
  const res = await ctx.agent.spawnTask(
    [
      `Sinkronkan data Garmin untuk Space gayuh-biolab-graph dengan SATU perintah sinkron deterministik (Step 0.3/0.4, pemicu: ${trigger}${days != null ? `, sinkron ulang ${days} hari terakhir` : ""}). Pemicu yang sah kini: manual, otomatis, dibuka, dan otomatis-susulan (sinkron susulan pagi, Step 0.6a) — pemicu di atas diteruskan apa adanya sebagai --trigger ke sync.py. Semua verifikasi dilakukan oleh kode sync.py — tugasmu hanya menjalankan perintahnya, membaca hasilnya, dan menyimpan snapshot bila diizinkan.`,
      "Langkah persis:",
      settingsStep,
      jurnalStep,
      medisStep,
      `4. Jalankan: ${cmd} — perintah ini menjalankan backfill → build snapshot kandidat → tes pipeline → gerbang kelas tes (D9: kegagalan kelas BLOKIR = exit code ≠ 0 dan snapshot lama tetap dipakai; selisih kelas PERINGATAN tidak menahan snapshot). Jangan pernah meminta, menampilkan, atau menyimpan API key/token di mana pun.`,
      `5. Baca exit code perintah itu dan file ~/workspace/garmin_base_graph/sync_status.json. File itu kini memuat field "gate" dengan TIGA nilai ("lulus" | "lulus_dengan_peringatan" | "blokir"), field "peringatan" (daftar ID tes kelas PERINGATAN yang WARN/FAIL), field "blocked" (null, atau objek {since, testId, reason, consecutive} — keadaan blokir persisten), dan field "asOf". Jika exit code BUKAN 0: JANGAN panggil saveSnapshotByRef dalam keadaan apa pun. Panggil action finishRun milik Space ini dengan runId persis "${run.id}", status "gagal", message = ringkasan kegagalan dari sync_status.json (field error / blokirGagal) dalam Bahasa Indonesia, gateResult = objek { status: <field "gate" dari sync_status.json>, blokirGagal: <array blokirGagal persis apa adanya>, peringatan: <array peringatan persis apa adanya>, missingRecords: <objek missingRecords persis apa adanya, atau null bila tidak ada>, syncId: <field syncId>, trigger: <field trigger> }, DAN dua field tambahan Step 0.5b: gateStatus = <field "gate" dari sync_status.json, persis salah satu dari tiga nilai itu> dan blocked = <objek field "blocked" dari sync_status.json persis apa adanya, atau null>. SETELAH finishRun itu, panggil juga action saveBlockedRunTests milik Space ini TANPA argumen — action itu membaca SENDIRI sync_status.json dan menyimpan hasil tes pipeline dari run yang diblokir ini (field blockedRunTests) agar tab Diagnostik bisa menampilkannya; jangan menyalin isi hasil tes apa pun ke dalam panggilan action (sama seperti jalur D11). Lalu laporkan kegagalan itu apa adanya.`,
      `6. Hanya jika exit code 0: baca file KECIL ~/workspace/garmin_base_graph/sync_status.json dan ambil nilai-nilai kecil ini darinya: syncId (id sinkron yang BARU diterbitkan sync.py pada run ini), gate (tiga nilai), dan blocked (objek atau null). Lalu panggil action saveSnapshotByRef milik Space ini dengan HANYA: { syncId: <syncId>, runId: "${run.id}" } — runId WAJIB diteruskan persis seperti itu (fencing D24.3: action menolak simpan bila run ini sudah tidak aktif/ditandai gagal). Action itu membaca SENDIRI sync_status.json untuk ekspektasi resminya (syncId acuan, snapshotSha256, snapshotBytes), memverifikasi syncId yang kamu kirim sama dengan syncId acuan, lalu membaca file ~/workspace/garmin_base_graph/snapshot.json, menghitung ulang SHA-256 atas byte berkasnya, dan menyimpan HANYA bila hash dan ukuran cocok persis dengan ekspektasi di sync_status.json. DILARANG KERAS menyalin hash, ukuran, isi snapshot.json, atau payload data Garmin apa pun ke dalam panggilan action mana pun — data kesehatan dan sidik jarinya TIDAK boleh melewati output model (itulah penutup Step 0.4b / D11). SETELAH panggilan saveSnapshotByRef itu — apa pun hasilnya — panggil action finishRun milik Space ini dengan runId persis "${run.id}", status "selesai" bila saveSnapshotByRef mengembalikan ok=true (selain itu "gagal"), message = ringkasan hasil run dalam Bahasa Indonesia, gateStatus = <nilai gate dari sync_status.json>, dan blocked = <objek blocked dari sync_status.json, atau null> — agar keadaan gerbang terakhir (tiga nilai + blokir persisten) selalu tercatat di Space pada SEMUA jalur selesai: lulus, lulus dengan peringatan, maupun blokir. Bila saveSnapshotByRef mengembalikan ok=false, simpanan DITOLAK (mis. syncId/hash tidak cocok atau fencing D24): laporkan penolakannya apa adanya dan JANGAN mencoba jalur simpan lain — action simpan lama sudah dihapus permanen. Bila gate bernilai "lulus_dengan_peringatan", snapshot TETAP disimpan (exit code 0) dan sebutkan daftar "peringatan" dari sync_status.json di laporan akhirmu.`,
      "DILARANG KERAS: memakai data dari server/src/seedData.ts / konstanta SEED_SNAPSHOT, memanggil action seedInitialSnapshot, menjalankan backfill_history.py / build_snapshot.py secara terpisah sebagai pengganti sync.py, memakai salinan snapshot lama dari mana pun, atau mengedit ~/workspace/garmin_base_graph/config.json secara langsung (perubahan config HANYA lewat config_store.py — lihat langkah 1). Simpan HANYA snapshot hasil run sync.py pada tugas ini lewat saveSnapshotByRef, dan hanya bila exit code-nya 0.",
    ].join("\n"),
    { expectsAction: "saveSnapshotByRef", dedupeKey: `garmin-${run.kind}-${run.id}` },
  );
  return { ok: res.ok, taskId: res.ok ? res.taskId : null };
}

// Memulai run sinkron dengan single-flight (planSyncStart): bila sudah ada
// run sinkron berjalan, run itu yang dipakai — tidak ada run/tugas kedua.
export async function startSyncRun(
  ctx: Ctx,
  opts: { kind: "refresh" | "resync"; trigger: SyncTrigger; days?: number | null; label: string; followupDate?: string | null },
): Promise<{ run: RunRecord; spawned: boolean; reused: boolean; taskId: string | null }> {
  await applySweep(ctx);
  const diag = await readDiagnostics(ctx);
  // Pasca-sweep: run berjalan yang tersisa adalah run aktif yang sah
  // (termasuk yang dilindungi bukti pipeline — perbaikan pengawas
  // 2026-12-03), jadi single-flight memakai planSyncStartSesudahSweep.
  const existing = planSyncStartSesudahSweep(diag.runs, Date.now());
  if (existing) return { run: existing, spawned: false, reused: true, taskId: null };
  const record: RunRecord = {
    id: newRunId(),
    kind: opts.kind,
    label: opts.label,
    status: "berjalan",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    message: null,
    trigger: opts.trigger,
    retryOf: null,
    retriedBy: null,
    days: opts.days ?? null,
    followupDate: opts.followupDate ?? null,
  };
  await writeDiagnostics(ctx, { runs: [record, ...diag.runs].slice(0, 20) });
  const spawned = await spawnSyncTask(ctx, record);
  if (!spawned.ok) {
    await finishRunRecord(ctx, record.id, "gagal", "Agen sinkron tidak bisa dimulai saat ini. Data terakhir tetap ditampilkan.");
    return { run: record, spawned: false, reused: false, taskId: null };
  }
  return { run: record, spawned: true, reused: false, taskId: spawned.taskId };
}

// ---------- Perbaikan status muatan 2026-12-03 (insiden #63, putaran 2) ----------
// Sejak SI-29 (D143-G) hasil tes pipeline hidup di berkas pendamping
// tests_payload.json, yang field syncGate-nya memang KOSONG dari
// pipeline — jadi pipelineTests.syncGate tersimpan kini selalu null
// walau snapshotnya sah dan termuat. Gerbang yang sungguh menerbitkan
// snapshot tersimpan dicatat jalur persist di lastGate (syncId + status
// + trigger + ranAt sejak putaran ini). Gerbang EFEKTIF untuk tampilan
// & kesegaran diturunkan dari KEDUA catatan itu — pola yang sama dengan
// storedSyncId pada keputusan muat (maks dari kedua sumber): catatan
// tes menang bila nomor sinkronnya sama atau lebih baru (ia membawa
// jam gerbang dari blok snapshot pra-SI-29), selain itu catatan
// lastGate yang dipakai. Tanpa turunan ini, getDashboard/getDiagnostics
// mengekspos syncGate null selamanya sejak #63: header membandingkan
// sinkron pipeline #63 dengan gerbang tersimpan null → banner "belum
// termuat di aplikasi" tidak pernah padam, panel menyebut snapshot
// tersimpan "#—", dan tombol "Muat hasil" terus ditawarkan walau muat
// sudah berhasil (saveRecord terverifikasi + tanda terima cocok) —
// persis yang dilaporkan user 3 Des 2026 14.34 WIB ("sudah klik belum
// termuat"). Dibuktikan tes AG85.
export function gerbangTersimpanEfektif(diag: { pipelineTests: PipelineTestsIn | null; lastGate: StoredGate | null }): SyncGate | null {
  const dariTes = diag.pipelineTests?.syncGate ?? null;
  const lg = diag.lastGate;
  const dariLastGate: SyncGate | null = lg && lg.syncId != null
    ? {
        status: lg.status,
        syncId: lg.syncId,
        trigger: lg.trigger ?? null,
        ranAt: lg.ranAt ?? null,
        peringatan: lg.peringatan,
        blokirGagal: lg.blokirGagal,
      }
    : null;
  if (dariTes?.syncId != null && dariLastGate?.syncId != null) {
    return dariLastGate.syncId > dariTes.syncId ? dariLastGate : dariTes;
  }
  return dariLastGate ?? dariTes;
}

// ---------- Step 0.4: kesegaran (badge) & keputusan sinkron-saat-dibuka ----------
// Waktu selesai sinkron SUKSES terakhir: dari syncGate tersimpan (gerbang
// hanya terbit bersama snapshot sukses) atau entri log sinkron berstatus
// sukses terakhir — mana yang paling baru.
export function lastSuccessfulSyncAt(diag: DiagnosticsPayload): string | null {
  const candidates: number[] = [];
  const gate = gerbangTersimpanEfektif(diag);
  if (gate && gate.status !== "blokir") {
    const t = Date.parse(gate.finishedAt ?? gate.ranAt ?? "");
    if (Number.isFinite(t)) candidates.push(t);
  }
  // Perbaikan 2026-12-03 (insiden #63 putaran 2): asOf snapshot
  // tersimpan adalah bukti sinkron sukses yang sungguh TERMUAT —
  // snapshot hanya ada di simpanan karena sinkron itu lulus gerbang dan
  // tersimpan — jadi ia kandidat waktu sukses terakhir. Tanpa ini umur
  // data tertahan di entri log sukses terakhir bila baris log sinkron
  // terbarunya belum ditutup pipeline (entri log #63 berstatus
  // "berjalan" tanpa finished_at → umur data macet di #62 pukul 09.31
  // walau data #63 asOf 13.09 sudah termuat; panel user menunjukkan
  // "Umur data 5 jam lalu"). asOf adalah jam MULAI sinkron, jadi
  // kandidat ini tidak pernah melebih-lebihkan kesegaran.
  if (diag.snapshotAsOf) {
    const t = Date.parse(diag.snapshotAsOf);
    if (Number.isFinite(t)) candidates.push(t);
  }
  for (const e of diag.pipelineTests?.syncLog ?? []) {
    if (e.status === "sukses" && e.finished_at) {
      const t = Date.parse(e.finished_at);
      if (Number.isFinite(t)) candidates.push(t);
    }
  }
  if (!candidates.length) return null;
  return new Date(Math.max(...candidates)).toISOString();
}

// Fungsi badge kesegaran MURNI — dipakai getDashboard (UI) dan diuji F02
// dengan data sintetis. Level: "gagal" mengalahkan umur (flag retry gagal).
export function computeFreshness(input: {
  lastSyncAt: string | null;
  nowMs: number;
  greenHours: number;
  yellowHours: number;
  failedAfterRetry: boolean;
}): { ageHours: number | null; level: "hijau" | "kuning" | "merah" | "gagal" } {
  const t = input.lastSyncAt ? Date.parse(input.lastSyncAt) : NaN;
  const ageHours = Number.isFinite(t) ? Math.max(0, (input.nowMs - t) / 3600000) : null;
  if (input.failedAfterRetry) return { ageHours, level: "gagal" };
  if (ageHours == null) return { ageHours, level: "merah" };
  if (ageHours <= input.greenHours) return { ageHours, level: "hijau" };
  if (ageHours <= input.yellowHours) return { ageHours, level: "kuning" };
  return { ageHours, level: "merah" };
}

// Keputusan sinkron-saat-dibuka MURNI — dipakai getDashboard dan diuji F02:
// picu hanya bila badge merah (umur melewati ambang kuning/merah), tidak ada
// run berjalan, dan percobaan refresh terakhir selesai > 1 jam lalu
// (penjaga anti-loop). Step 0.5b (D22): bila keadaan blokir persisten aktif
// (lastGate.blocked tidak null), sinkron-otomatis-saat-dibuka DITAHAN dan
// keputusannya membawa alasan blokir — sinkron otomatis tidak akan menembus
// blokir; tombol Perbarui manual dan pemicu cron "otomatis" TIDAK melewati
// fungsi ini sehingga tidak ikut ditahan.
export interface OpenSyncDecision {
  trigger: boolean;
  holdReason: string | null;
}

export function decideOpenSync(input: {
  level: "hijau" | "kuning" | "merah" | "gagal";
  anyRunBerjalan: boolean;
  lastAttemptFinishedAtMs: number | null;
  nowMs: number;
  blocked: BlockedState | null;
}): OpenSyncDecision {
  if (input.blocked) {
    return {
      trigger: false,
      holdReason: `sinkron otomatis ditahan: sinkron diblokir sejak ${input.blocked.since} (${input.blocked.testId}: ${input.blocked.reason})`,
    };
  }
  if (input.level !== "merah") return { trigger: false, holdReason: null };
  if (input.anyRunBerjalan) return { trigger: false, holdReason: null };
  if (input.lastAttemptFinishedAtMs != null && input.nowMs - input.lastAttemptFinishedAtMs <= 3600000) return { trigger: false, holdReason: null };
  return { trigger: true, holdReason: null };
}

// ---------- Keputusan user 2026-12-03 07:12 WIB: SEMUA pemicu sinkron
// otomatis saat aplikasi dibuka DIMATIKAN untuk Space salinan ini ----------
// Latar: inspeksi 2026-12-03 membuktikan membuka aplikasi menembak run
// "otomatis-susulan" pukul 01.21.35 WIB (snapshot menyatakan susulan
// masih perlu) — perilaku yang tidak disadari user. User memutuskan:
// salinan ini sinkron HANYA lewat tombol Perbarui (trigger "manual")
// atau permintaan lewat chat. Kedua pemicu saat-dibuka dimatikan lewat
// flag eksplisit di bawah — MEKANISMENYA TIDAK DIHAPUS: decideOpenSync,
// cabang susulan pagi Step 0.6a, skema field trigger/followupDate,
// single-flight startSyncRun/planSyncStart, dan blok followup snapshot
// tetap utuh; menghidupkan lagi cukup membalik flag ini LEWAT KEPUTUSAN
// USER BARU. Ambang config susulan (batasJamPagi, intervalMenit,
// maksPercobaan) dan gerbang lain tidak diubah oleh keputusan ini.
export const PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA = {
  // Pemicu data-basi saat dibuka (trigger "dibuka", decideOpenSync).
  dataBasi: false,
  // Pemicu susulan pagi saat dibuka (trigger "otomatis-susulan", Step 0.6a).
  susulanPagi: false,
} as const;

// Gerbang TUNGGAL pemicu sinkron: getDashboard WAJIB melewati fungsi ini
// sebelum memulai run otomatis apa pun. Pemicu "manual" (tombol Perbarui)
// dan "otomatis" (jadwal — salinan ini tidak punya) TIDAK pernah ditahan
// flag ini. Dikunci tes AG71.
export function pemicuSinkronDiizinkan(trigger: SyncTrigger): boolean {
  if (trigger === "dibuka") return PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi;
  if (trigger === "otomatis-susulan") return PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.susulanPagi;
  return true;
}

// Kelayakan susulan pagi MURNI (Step 0.6a) — keputusan yang sama dipakai
// getDashboard dan diuji AG71: layak hanya bila gerbang flag mengizinkan,
// blok followup menyatakan perlu & tidak berhenti/ditahan, config ada,
// gerbang tidak blokir, tidak ada run sinkron aktif, dan percobaan untuk
// tanggal target masih di bawah maksPercobaan config.
export function nilaiKelayakanSusulanPagi(input: {
  diizinkan: boolean;
  followup: { perlu: boolean; berhenti: boolean; ditahan: boolean } | null;
  configAda: boolean;
  gerbangBlokir: boolean;
  adaRunAktif: boolean;
  percobaan: number;
  maksPercobaan: number | null;
}): boolean {
  if (!input.diizinkan) return false;
  if (!input.followup || !input.configAda) return false;
  if (!input.followup.perlu || input.followup.berhenti || input.followup.ditahan) return false;
  if (input.gerbangBlokir || input.adaRunAktif) return false;
  if (input.maksPercobaan == null) return false;
  return input.percobaan < input.maksPercobaan;
}

export interface FreshnessOut {
  lastSyncAt: string | null;
  ageHours: number | null;
  level: "hijau" | "kuning" | "merah" | "gagal";
  thresholds: { greenHours: number; yellowHours: number };
  anyRunBerjalan: boolean;
  failedAfterRetry: boolean;
}

// Step 0.6a (butir C): ambang kesegaran EFEKTIF — config terpusat adalah
// sumber kebenaran: bila blok config tersimpan membawa kesegaran, ambang
// dibaca dari sana; settings di payload diagnostics hanyalah CERMIN yang
// ditimpa setiap penyimpanan snapshot dari config.kesegaran (dan dipakai
// sebagai fallback selama snapshot belum membawa blok config).
export function effectiveFreshnessSettings(diag: DiagnosticsPayload): FreshnessSettings {
  const k = diag.snapshotConfig?.kesegaran;
  if (k) {
    return { greenHours: k.hijauJam, yellowHours: k.kuningJam, durationWarnMinutes: k.durasiWarnMenit };
  }
  return diag.settings;
}

export function computeFreshnessOut(diag: DiagnosticsPayload, nowMs: number): FreshnessOut {
  const lastSyncAt = lastSuccessfulSyncAt(diag);
  const anyRunBerjalan = diag.runs.some(
    (r) => r.status === "berjalan" && (r.kind === "refresh" || r.kind === "resync"),
  );
  const eff = effectiveFreshnessSettings(diag);
  const base = computeFreshness({
    lastSyncAt,
    nowMs,
    greenHours: eff.greenHours,
    yellowHours: eff.yellowHours,
    failedAfterRetry: diag.failedAfterRetry != null,
  });
  return {
    lastSyncAt,
    ageHours: base.ageHours,
    level: base.level,
    thresholds: { greenHours: eff.greenHours, yellowHours: eff.yellowHours },
    anyRunBerjalan,
    failedAfterRetry: diag.failedAfterRetry != null,
  };
}

// Jam dinding Asia/Jakarta "HH:MM" dari timestamp ISO (separator ":" ditegakkan
// manual karena format id-ID memakai "." untuk jam).
export function jakartaHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}
