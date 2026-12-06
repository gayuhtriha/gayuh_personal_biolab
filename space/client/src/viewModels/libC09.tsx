// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 9 dari 38; perilaku identik, hanya struktur berkas.
import type { SyncDot } from "./libC08";

export const SYNC_DOT_CLASS: Record<SyncDot, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
};

export interface SyncStatusRowVM {
  dot: SyncDot;
  dotClass: string;
  text: string;
  collapsedByDefault: true;
}

// ---------- Paket status sinkron 2026-12-02: SATU SUMBER STATUS ----------
// Header dan baris gerbang Diagnostik membaca catatan gerbang tersimpan
// yang SAMA (syncGate: syncId, trigger, waktu selesai run) dan memakai
// pemformat yang SAMA persis (fmtSyncGateWaktu, Asia/Jakarta, awam).
// Salinan identik di server; dibuktikan tes AG46.
// Atribusi pemicu (keputusan user 2026-12-03, lanjutan temuan inspeksi
// run susulan 01.21 WIB): asal run SELALU ditampilkan dengan kata awam
// dari field trigger catatan run — tidak lagi diklaim "manual" untuk
// semua run. syncTriggerLabel adalah pemetaan TUNGGAL trigger → kata
// awam, dipakai syncGateStatusView & syncHeaderStatusView (header +
// Diagnostik) dan daftar run Diagnostik. Salinan identik di server;
// dibuktikan tes AG71.
export function syncTriggerLabel(trigger: string | null | undefined): string {
  if (trigger === "manual") return "manual — tombol Perbarui";
  if (trigger === "otomatis-susulan") return "otomatis — susulan pagi saat dibuka";
  if (trigger === "dibuka") return "otomatis — data basi saat dibuka";
  if (trigger === "otomatis") return "otomatis — terjadwal";
  return trigger ?? "belum tercatat";
}

// Pemicu yang berjalan OTOMATIS (bukan tindakan pengguna di tombol).
export function syncTriggerOtomatis(trigger: string | null | undefined): boolean {
  return trigger === "dibuka" || trigger === "otomatis-susulan" || trigger === "otomatis";
}

export interface SyncGateLike {
  status?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  ranAt?: string | null;
  finishedAt?: string | null;
  startedAt?: string | null;
}

// "Rabu 2 Desember 2026, 09.02 WIB" — hari panjang + tanggal + bulan
// panjang + tahun + jam Asia/Jakarta (pemisah jam "." sesuai id-ID).
export function fmtSyncGateWaktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}, ${get("hour")}.${get("minute")} WIB`;
}

export interface SyncGateStatusVM {
  ada: boolean;
  syncId: number | null;
  trigger: string | null;
  pemicuTeks: string;
  statusKata: "LULUS" | "LULUS DENGAN PERINGATAN" | "GAGAL" | null;
  waktuIso: string | null;
  waktuTeks: string | null;
  headerText: string;
  diagText: string;
  gagal: boolean;
}

export function syncGateStatusView(gate: SyncGateLike | null | undefined): SyncGateStatusVM {
  const waktuIso = gate?.finishedAt ?? gate?.ranAt ?? gate?.startedAt ?? null;
  if (!gate || (!gate.status && gate.syncId == null && !waktuIso)) {
    return {
      ada: false, syncId: null, trigger: null, pemicuTeks: syncTriggerLabel(null), statusKata: null,
      waktuIso: null, waktuTeks: null,
      headerText: "Sinkron manual terakhir: belum tercatat",
      diagText: "Gerbang sinkron terakhir: belum tercatat",
      gagal: false,
    };
  }
  const statusKata: SyncGateStatusVM["statusKata"] = gate.status === "blokir"
    ? "GAGAL"
    : gate.status === "lulus_dengan_peringatan" || gate.status === "peringatan"
      ? "LULUS DENGAN PERINGATAN"
      : "LULUS";
  const waktuTeks = waktuIso ? fmtSyncGateWaktu(waktuIso) : null;
  // Atribusi jujur: kata awam asal run dari field trigger catatan
  // gerbang. Run manual mempertahankan teks header persis yang lama;
  // run otomatis TIDAK lagi dilabeli manual — header menyebutnya
  // "Sinkron terakhir" + kata pemicunya.
  const pemicuTeks = syncTriggerLabel(gate.trigger ?? null);
  const otomatis = syncTriggerOtomatis(gate.trigger ?? null);
  return {
    ada: true,
    syncId: gate.syncId ?? null,
    trigger: gate.trigger ?? null,
    pemicuTeks,
    statusKata,
    waktuIso,
    waktuTeks,
    headerText: otomatis
      ? `Sinkron terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata} · ${pemicuTeks}`
      : `Sinkron manual terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    diagText: `Gerbang sinkron terakhir: sinkron #${gate.syncId ?? "—"} · pemicu ${pemicuTeks} · ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    gagal: statusKata === "GAGAL",
  };
}

// Model baris status sync ringkas: bila catatan gerbang tersimpan ada,
// teks & titik berasal dari gerbang itu (lulus → emerald, lulus dengan
// peringatan → amber, gagal → rose); tanpa gerbang, jatuh ke teks lama
// dari waktu snapshot. TERLIPAT secara default.
export function syncStatusRowModel(input: {
  level: "hijau" | "kuning" | "merah" | "gagal";
  lastSyncAt: string | null;
  anyRunBerjalan: boolean;
  gate?: SyncGateLike | null;
}): SyncStatusRowVM {
  const gateView = syncGateStatusView(input.gate ?? null);
  if (gateView.ada) {
    const dot: SyncDot = input.anyRunBerjalan || gateView.statusKata === "LULUS DENGAN PERINGATAN"
      ? "amber"
      : gateView.gagal
        ? "rose"
        : "emerald";
    return { dot, dotClass: SYNC_DOT_CLASS[dot], text: gateView.headerText, collapsedByDefault: true };
  }
  const dot: SyncDot = input.level === "gagal" || input.level === "merah"
    ? "rose"
    : input.anyRunBerjalan || input.level === "kuning"
      ? "amber"
      : "emerald";
  return {
    dot,
    dotClass: SYNC_DOT_CLASS[dot],
    text: input.lastSyncAt ? `Sinkron manual terakhir: ${fmtSyncGateWaktu(input.lastSyncAt)}` : "Sinkron manual terakhir: belum tercatat",
    collapsedByDefault: true,
  };
}

// ---------- U-B4 + U-B5 (D124-G, persetujuan user 2026-12-02 23:26) ----------
// Indikator sinkron LANGSUNG dari status pipeline (sync_status.json —
// dibaca action getSyncStatus lewat jalur privileged yang sama) +
// ringkasan selesai yang MENETAP di header. syncHeaderStatusView adalah
// SATU view-model untuk header DAN Diagnostik (perluasan kunci AG46 —
// bukan cabang baru): selama run berjalan (status pipeline "berjalan"
// ATAU run Space berjalan) header menampilkan "Sedang sinkron…" + jam
// mulai + durasi berjalan dan tombol Perbarui nonaktif berlabel sama;
// sesudah run berakhir header menampilkan hasil akhir BERNAMA yang
// menetap sampai sinkron berikutnya — BERHASIL (emerald) / LULUS
// DENGAN PERINGATAN (amber) / GAGAL — TERBLOKIR (rose, + alasan
// tingkat atas dari status) — lengkap dengan jam selesai dan angka
// ringkas (hari baru/berubah) dari status. Bila berkas status tidak
// terbaca, jatuh PERSIS ke tampilan gerbang tersimpan lama
// (syncGateStatusView) — tidak ada perilaku yang hilang. Salinan
// identik di server; dibuktikan tes AG67.
export interface SyncLiveLike {
  tersedia?: boolean;
  status?: string | null;
  gate?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  durationMs?: number | null;
  countsNew?: number | null;
  countsChanged?: number | null;
  alasan?: string | null;
}

// "22.19 WIB" — jam saja Asia/Jakarta untuk teks berjalan yang ringkas.
export function fmtJamSaja(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("hour")}.${get("minute")} WIB`;
}

// Durasi ringkas awam: 882292 → "14 mnt 42 dtk"; 45000 → "45 dtk".
export function fmtDurasiRingkas(ms: number): string {
  const totalDtk = Math.max(0, Math.round(ms / 1000));
  const jam = Math.floor(totalDtk / 3600);
  const mnt = Math.floor((totalDtk % 3600) / 60);
  const dtk = totalDtk % 60;
  if (jam > 0) return `${jam} j ${mnt} mnt`;
  if (mnt > 0) return `${mnt} mnt ${dtk} dtk`;
  return `${dtk} dtk`;
}

export interface SyncHeaderVM {
  keadaan: "berjalan" | "selesai" | "tersimpan" | "kosong";
  dot: SyncDot;
  dotClass: string;
  berdenyut: boolean;
  headerText: string;
  diagText: string;
  // Kata awam asal run yang berjalan/terakhir (dari field trigger
  // catatan run/status, lewat syncTriggerLabel); null bila belum ada
  // catatan apa pun. Sumber tunggal atribusi untuk header & Diagnostik.
  pemicuTeks: string | null;
  hasilKata: "BERHASIL" | "LULUS DENGAN PERINGATAN" | "GAGAL — TERBLOKIR" | null;
  gagal: boolean;
  peringatan: boolean;
  tombolNonaktif: boolean;
  tombolLabel: string;
  countsTeks: string | null;
  durasiTeks: string | null;
  alasan: string | null;
  belumTermuat: boolean;
  syncIdLive: number | null;
  selesaiTeks: string | null;
  mulaiTeks: string | null;
  berjalanTeks: string | null;
}

// Turunan keadaan berjalan TUNGGAL (perbaikan hantu status
// 2026-12-03, diagnosis inspeksi 09.25): dari daftar run Diagnostik,
// keadaan berjalan diturunkan HANYA dari run refresh/resync yang
// statusnya sungguh "berjalan" — run itulah satu-satunya sumber jam
// mulai & pemicu untuk syncHeaderStatusView. Run terbaru yang sudah
// selesai TIDAK pernah menyumbang jam mulai walau penanda berjalan
// dari sumber lain (kesegaran dashboard / status pipeline) menyala:
// campuran itulah yang dulu merender "Sedang sinkron… mulai 07.38 ·
// sudah 106 menit" dari run coba-ulang yang sudah Selesai. Spanduk,
// panel rincian, dan tombol Perbarui membaca turunan yang sama dari
// potret data yang sama. Salinan identik di server; dibuktikan tes AG73.
export interface SyncRunBerjalanVM {
  runBerjalan: boolean;
  runStartedAt: string | null;
  runTrigger: string | null;
}

export function syncRunBerjalanView<T extends { kind?: string | null; status: string; startedAt?: string | null; trigger?: string | null }>(runs: readonly T[] | null | undefined): SyncRunBerjalanVM & { run: T | null } {
  const run = (runs ?? []).find((r) => (r.kind == null || r.kind === "refresh" || r.kind === "resync") && r.status === "berjalan") ?? null;
  return { run, runBerjalan: run != null, runStartedAt: run?.startedAt ?? null, runTrigger: run?.trigger ?? null };
}

export function syncHeaderStatusView(input: {
  live: SyncLiveLike | null | undefined;
  storedGate: SyncGateLike | null | undefined;
  runBerjalan: boolean;
  // WAJIB startedAt run yang sungguh berstatus berjalan itu sendiri
  // (dari syncRunBerjalanView atas data Diagnostik) — BUKAN startedAt
  // run terbaru tanpa syarat. Null bila run berjalannya belum terbaca.
  runStartedAt?: string | null;
  // Trigger run Space yang sedang berjalan (dari catatan run itu
  // sendiri) — atribusi keadaan berjalan memprioritaskan ini di atas
  // trigger status pipeline lama bila status belum berstatus berjalan.
  runTrigger?: string | null;
  nowMs: number;
}): SyncHeaderVM {
  const live = input.live && input.live.tersedia !== false && (input.live.status != null || input.live.syncId != null)
    ? input.live
    : null;
  const dasar: SyncHeaderVM = {
    keadaan: "kosong", dot: "emerald", dotClass: SYNC_DOT_CLASS.emerald, berdenyut: false,
    headerText: "", diagText: "", pemicuTeks: null, hasilKata: null, gagal: false, peringatan: false,
    tombolNonaktif: false, tombolLabel: "Perbarui", countsTeks: null, durasiTeks: null,
    alasan: null, belumTermuat: false, syncIdLive: null, selesaiTeks: null, mulaiTeks: null, berjalanTeks: null,
  };
  // --- Keadaan berjalan (U-B4) ---
  if ((live && live.status === "berjalan") || input.runBerjalan) {
    // Perbaikan hantu status 2026-12-03: jam mulai keadaan berjalan
    // HANYA dari run yang sungguhan berjalan — live.startedAt hanya
    // bila live.status === "berjalan", atau runStartedAt yang oleh
    // pemanggil dijamin milik run berjalan (syncRunBerjalanView).
    // startedAt status pipeline / run yang sudah SELESAI tidak pernah
    // dipinjam: tanpa sumber berjalan yang terbaca, tampil
    // "Sedang sinkron…" tanpa jam mulai/durasi sampai run-nya terbaca.
    const mulaiIso = (live && live.status === "berjalan" ? live.startedAt : null) ?? (input.runBerjalan ? input.runStartedAt ?? null : null);
    const mulaiMs = mulaiIso ? Date.parse(mulaiIso) : NaN;
    const menitBerjalan = Number.isFinite(mulaiMs) ? Math.max(0, Math.floor((input.nowMs - mulaiMs) / 60000)) : null;
    const mulaiTeks = mulaiIso ? fmtJamSaja(mulaiIso) : null;
    const berjalanTeks = menitBerjalan == null ? null : menitBerjalan < 1 ? "baru mulai" : `sudah ${menitBerjalan} menit`;
    const triggerBerjalan = (live && live.status === "berjalan" ? live.trigger ?? null : null) ?? input.runTrigger ?? null;
    const pemicuTeks = triggerBerjalan ? syncTriggerLabel(triggerBerjalan) : null;
    // Perbaikan pengawas 2026-12-03: bila status pipeline menunjukkan
    // sinkron yang sudah SELESAI SUKSES dan lebih baru dari simpanan,
    // keadaan "hasil belum termuat" ditampilkan TERBUKA juga selama ada
    // run berjalan (mis. coba-ulang sedang memuat hasil itu) — dulu
    // tertutup teks "Sedang sinkron…" sehingga user mengira datanya
    // hilang (insiden 07.38, sinkron #60).
    const storedIdBerjalan = input.storedGate?.syncId ?? null;
    const belumTermuat = live != null && live.status === "sukses" && live.finishedAt != null
      && live.syncId != null && (storedIdBerjalan == null || live.syncId > storedIdBerjalan);
    return {
      ...dasar,
      keadaan: "berjalan",
      dot: "amber",
      dotClass: SYNC_DOT_CLASS.amber,
      berdenyut: true,
      headerText: `Sedang sinkron…${mulaiTeks ? ` mulai ${mulaiTeks}` : ""}${berjalanTeks ? ` · ${berjalanTeks}` : ""}${belumTermuat ? ` · hasil sinkron #${live?.syncId ?? "—"} belum termuat di aplikasi` : ""}`,
      diagText: `Sinkron sedang berjalan${mulaiIso ? ` — mulai ${fmtSyncGateWaktu(mulaiIso)}` : ""}${berjalanTeks ? ` · ${berjalanTeks}` : ""}${pemicuTeks ? ` · pemicu ${pemicuTeks}` : ""} · hasil sebelumnya tetap tampil selama sinkron berjalan${belumTermuat ? ` · hasil sinkron #${live?.syncId ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi (snapshot tersimpan masih sinkron #${storedIdBerjalan ?? "—"})` : ""}`,
      pemicuTeks,
      tombolNonaktif: true,
      tombolLabel: "Sedang sinkron…",
      mulaiTeks,
      berjalanTeks,
      belumTermuat,
      syncIdLive: live?.syncId ?? null,
    };
  }
  // --- Keadaan selesai dari status pipeline (U-B5) ---
  if (live && (live.status === "sukses" || live.status === "gagal") && live.finishedAt) {
    const gagal = live.status === "gagal" || live.gate === "blokir";
    const peringatan = !gagal && live.gate === "peringatan";
    const hasilKata: SyncHeaderVM["hasilKata"] = gagal ? "GAGAL — TERBLOKIR" : peringatan ? "LULUS DENGAN PERINGATAN" : "BERHASIL";
    const dot: SyncDot = gagal ? "rose" : peringatan ? "amber" : "emerald";
    const selesaiTeks = fmtSyncGateWaktu(live.finishedAt);
    const countsTeks = live.countsNew != null && live.countsChanged != null
      ? `${live.countsNew} hari baru, ${live.countsChanged} berubah`
      : null;
    const storedId = input.storedGate?.syncId ?? null;
    const belumTermuat = live.syncId != null && (storedId == null || live.syncId > storedId);
    const alasan = gagal ? (live.alasan ?? null) : null;
    // Atribusi jujur (2026-12-03): asal run dari field trigger status —
    // run manual mempertahankan teks persis lama; run otomatis disebut
    // apa adanya, tidak lagi diklaim manual.
    const pemicuTeks = syncTriggerLabel(live.trigger ?? null);
    const otomatis = syncTriggerOtomatis(live.trigger ?? null);
    return {
      ...dasar,
      keadaan: "selesai",
      dot,
      dotClass: SYNC_DOT_CLASS[dot],
      headerText: otomatis
        ? `Sinkron terakhir: ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""} · ${pemicuTeks}${belumTermuat ? " · belum termuat di aplikasi" : ""}`
        : `Sinkron manual terakhir: ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""}${belumTermuat ? " · belum termuat di aplikasi" : ""}`,
      diagText: `Gerbang sinkron terakhir: sinkron #${live.syncId ?? "—"} · pemicu ${pemicuTeks} · ${selesaiTeks} · ${hasilKata}${countsTeks ? ` · ${countsTeks}` : ""}${alasan ? ` — ${alasan}` : ""}${belumTermuat ? " · hasil ini belum termuat di aplikasi (snapshot tersimpan masih sinkron sebelumnya)" : ""}`,
      pemicuTeks,
      hasilKata,
      gagal,
      peringatan,
      countsTeks,
      durasiTeks: live.durationMs != null ? fmtDurasiRingkas(live.durationMs) : null,
      alasan,
      belumTermuat,
      syncIdLive: live.syncId ?? null,
      selesaiTeks,
    };
  }
  // --- Jatuh ke gerbang tersimpan (perilaku lama, persis) ---
  const gateView = syncGateStatusView(input.storedGate ?? null);
  if (!gateView.ada) return { ...dasar, headerText: gateView.headerText, diagText: gateView.diagText };
  const dot: SyncDot = gateView.gagal ? "rose" : gateView.statusKata === "LULUS DENGAN PERINGATAN" ? "amber" : "emerald";
  return {
    ...dasar,
    keadaan: "tersimpan",
    dot,
    dotClass: SYNC_DOT_CLASS[dot],
    headerText: gateView.headerText,
    diagText: gateView.diagText,
    pemicuTeks: gateView.pemicuTeks,
    hasilKata: gateView.statusKata === "LULUS" ? "BERHASIL" : gateView.statusKata === "LULUS DENGAN PERINGATAN" ? "LULUS DENGAN PERINGATAN" : gateView.statusKata === "GAGAL" ? "GAGAL — TERBLOKIR" : null,
    gagal: gateView.gagal,
    peringatan: gateView.statusKata === "LULUS DENGAN PERINGATAN",
    selesaiTeks: gateView.waktuTeks,
  };
}

// Tombol "Muat hasil" di panel laporan sinkron depan (keputusan user
// 2026-12-03 13.30 WIB: "harusnya proses otomatis termuat ya, atau
// berikan tombol muat hasil di dalam laporan sync di depan"). Tampil
// HANYA pada keadaan tertahan yang bisa dipulihkan dari panel itu
// sendiri: sinkron sudah SELESAI di pipeline dengan hasil sukses (bukan
// gagal/blokir — pada jalur blokir tidak ada snapshot baru yang terbit),
// hasilnya belum termuat, dan keadaannya "selesai" (pada keadaan
// "berjalan" ada run lain yang sedang bekerja/memuat, jadi tombol tidak
// ditawarkan). Salinan identik di klien; dibuktikan tes AG82.
export interface MuatHasilTombolVM { tampil: boolean; syncId: number | null; label: string | null; }

export function muatHasilTombolView(vm: SyncHeaderVM): MuatHasilTombolVM {
  const tampil = vm.keadaan === "selesai" && vm.belumTermuat && !vm.gagal && vm.syncIdLive != null;
  return {
    tampil,
    syncId: tampil ? vm.syncIdLive : null,
    label: tampil ? `Muat hasil sinkron #${vm.syncIdLive}` : null,
  };
}

// Kategori akordeon Diagnostik (terlipat semua secara default).
export const DIAG_ACCORDIONS = [
  { id: "graph", title: "Graph Engineering — Peta Pipeline", openByDefault: true },
  { id: "antarmuka", title: "Antarmuka Space", openByDefault: false },
  { id: "pipeline", title: "Pipeline & Mesin Analisis", openByDefault: false },
  { id: "keamanan", title: "Keamanan Sandbox & Kontrak Skema", openByDefault: false },
  { id: "gerbang", title: "Gerbang Sinkronisasi Terakhir", openByDefault: false },
] as const;
