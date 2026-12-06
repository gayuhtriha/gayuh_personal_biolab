// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 17 dari 27; perilaku identik, hanya struktur berkas.
import { lifeEventPresetShape } from "./leaf";
import { lifeEventRequestShape } from "./leaf";
import { z } from "@hatch/space-sdk";




import { SHARED_CONTRACTS } from "../sharedContracts";

import type { SnapshotConfig } from "./libS01";
import { SYNC_DOT_CLASS, fmtSyncGateWaktu, syncGateStatusView, syncTriggerLabel, syncTriggerOtomatis } from "./libS16";
import type { SyncDot, SyncGateLike, SyncLiveLike } from "./libS16";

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
// potret data yang sama. Salinan identik di klien; dibuktikan tes AG73.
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
  { id: "antarmuka", title: "Antarmuka Space", openByDefault: false },
  { id: "pipeline", title: "Pipeline & Mesin Analisis", openByDefault: false },
  { id: "keamanan", title: "Keamanan Sandbox & Kontrak Skema", openByDefault: false },
  { id: "gerbang", title: "Gerbang Sinkronisasi Terakhir", openByDefault: false },
] as const;

export interface DiagnosticsViewVM {
  bannerText: string;
  pass: number;
  warn: number;
  fail: number;
  skip: number;
  // "Perlu Perhatian" — HANYA item WARN/FAIL, tidak pernah PASS/SKIP.
  perluPerhatian: { id: string; name: string; status: string }[];
  accordions: readonly { id: string; title: string; openByDefault: boolean }[];
}

export function diagnosticsViewModel(
  results: { id: string; name: string; status: string }[],
): DiagnosticsViewVM {
  const pass = results.filter((r) => r.status === "PASS").length;
  const warn = results.filter((r) => r.status === "WARN").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  const skip = results.filter((r) => r.status === "SKIP").length;
  return {
    bannerText: `${fail === 0 ? "Sistem Sehat" : "Sistem Perlu Perhatian"} · ${pass} PASS · ${warn} WARN · ${fail} FAIL`,
    pass,
    warn,
    fail,
    skip,
    perluPerhatian: results
      .filter((r) => r.status === "WARN" || r.status === "FAIL")
      .map((r) => ({ id: r.id, name: r.name, status: r.status })),
    accordions: DIAG_ACCORDIONS,
  };
}



export type LifeEventPreset = z.infer<typeof lifeEventPresetShape>;

// SI-72 (D167-G): FALLBACK kini isi persis config v9 (13 preset —
// termasuk 4 preset baru peristiwa_emosi, obat_suplemen, lingkungan,
// sosial) agar validasi menerima preset baru SEJAK build ini, sebelum
// sinkron berikutnya membawa config v9 ke simpanan.
export const FALLBACK_LIFE_EVENT_PRESETS: LifeEventPreset[] = [
  { id: "sakit", label: "Sakit", kecualikanDefault: true },
  { id: "perjalanan", label: "Perjalanan", kecualikanDefault: false },
  { id: "tenis_malam", label: "Tenis malam", kecualikanDefault: false },
  { id: "kafein_sore", label: "Kafein sore", kecualikanDefault: false },
  { id: "makan_larut", label: "Makan larut", kecualikanDefault: false },
  { id: "kerja_larut", label: "Kerja larut", kecualikanDefault: false },
  { id: "tidur_siang", label: "Tidur siang", kecualikanDefault: false },
  { id: "perasaan_pagi", label: "Perasaan pagi", kecualikanDefault: false, skalaMin: 1, skalaMaks: 5 },
  { id: "peristiwa_emosi", label: "Peristiwa emosi", kecualikanDefault: false },
  { id: "obat_suplemen", label: "Obat/suplemen", kecualikanDefault: false },
  { id: "lingkungan", label: "Lingkungan", kecualikanDefault: false },
  { id: "sosial", label: "Kegiatan sosial", kecualikanDefault: false },
  { id: "catatan_bebas", label: "Catatan bebas", kecualikanDefault: false },
];

export function lifeEventPresetsOf(config: SnapshotConfig | null | undefined): LifeEventPreset[] {
  const p = config?.lifeEvents?.preset;
  return p && p.length ? p : FALLBACK_LIFE_EVENT_PRESETS;
}

// ---------- SI-72 (D167-G): Logger Konteks Persepsi ----------
// Taksonomi kelas konteks riset Logger Konteks -> preset life_events
// (peta yang SAMA dengan KELAS_KE_PRESET pipeline logger_konteks.py;
// pasangan kelas->preset di luar peta ini DITOLAK validasi).
// WP-2 (D171-G): peta ini DIKONSUMSI dari kontrak bersama
// terbangkitkan (shared_contracts.json -> sharedContracts.ts,
// sumber logger_konteks.KELAS_KE_PRESET pipeline) — server TIDAK
// lagi memelihara salinan manualnya.
export const LOGGER_KELAS_KE_PRESET: Record<string, readonly string[]> =
  Object.fromEntries(
    Object.entries(SHARED_CONTRACTS.logger.kelasKePreset).map(
      ([kelas, presets]) => [kelas, [...presets]]));

// Jenjang 1 (konfirmasi eksplisit WAJIB sebelum tersimpan): preset
// berdampak-baseline / medis. Bukti SI-73: precision ekstraksi kelas
// gejala_badan hanya 0,78 — di bawah ambang 90% — sehingga pintu
// konfirmasi untuk dua preset ini dibuktikan angka, bukan rasa.
export const LOGGER_PRESET_JENJANG_1: ReadonlySet<string> = new Set(["sakit", "obat_suplemen"]);

export const LOGGER_SUMBER_CHAT: ReadonlySet<string> = new Set(["chat_logger_terkonfirmasi", "chat_logger_terima_langsung"]);

export const LOGGER_SUMBER_SAH: ReadonlySet<string> = new Set(["jurnal-space", "chat_logger_terkonfirmasi", "chat_logger_terima_langsung", "ketuk_satu"]);

export const LOGGER_ASAL_SAH: ReadonlySet<string> = new Set(["spontan", "ditanya_deviasi", "ditanya_biasa", "ketuk_satu", "uji"]);

export const LOGGER_STATUS_KONFIRMASI_SAH: ReadonlySet<string> = new Set(["terkonfirmasi", "terima_langsung"]);

export const JAM_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function loggerKelasUntukPreset(tipe: string | null | undefined): string | null {
  if (!tipe) return null;
  for (const [kelas, presets] of Object.entries(LOGGER_KELAS_KE_PRESET)) {
    if (presets.includes(tipe)) return kelas;
  }
  return null;
}

// Durasi (menit) dihitung KODE dari jam mulai–selesai — salinan persis
// life_events.hitung_durasi_menit pipeline: selesai <= mulai dibaca
// melewati tengah malam (+24 jam). Null bila salah satu jam absen /
// formatnya bukan HH:MM.
export function hitungDurasiMenitLogger(jamMulai: string | null | undefined, jamSelesai: string | null | undefined): number | null {
  if (!jamMulai || !jamSelesai || !JAM_HHMM_RE.test(jamMulai) || !JAM_HHMM_RE.test(jamSelesai)) return null;
  const a = Number(jamMulai.slice(0, 2)) * 60 + Number(jamMulai.slice(3, 5));
  let b = Number(jamSelesai.slice(0, 2)) * 60 + Number(jamSelesai.slice(3, 5));
  if (b <= a) b += 24 * 60;
  return b - a;
}



export type LifeEventRequest = z.infer<typeof lifeEventRequestShape>;

// Validasi + penyiapan permintaan Jurnal — FUNGSI MURNI yang dipakai
// action markLifeEventRequest DAN dibuktikan tes J01: tipe harus preset
// yang dikenal; preset berskala (perasaan_pagi) WAJIB membawa nilai di
// dalam skala config (1–5) dan preset lain tidak membawa nilai;
// kecualikanBaseline yang tidak diisi jatuh ke kecualikanDefault preset
// (sakit → true); hapus wajib membawa eventId.
export interface LifeEventRequestInput {
  kind: "tambah" | "edit" | "hapus" | "tolak";
  tanggal?: string | null;
  tipe?: string | null;
  label?: string | null;
  nilaiAngka?: number | null;
  catatan?: string | null;
  kecualikanBaseline?: boolean | null;
  eventId?: number | string | null;
  // Field logger SI-72.
  kelas?: string | null;
  jamMulai?: string | null;
  jamSelesai?: string | null;
  durasiDisebutMenit?: number | null;
  statusKonfirmasi?: string | null;
  asalPemicu?: string | null;
  sumber?: string | null;
  confirmed?: boolean | null;
  targetId?: number | string | null;
  alasan?: string | null;
}

export interface PreparedLifeEventFields {
  tanggal: string | null; tipe: string | null; label: string | null;
  nilaiAngka: number | null; catatan: string | null;
  kecualikanBaseline: boolean; eventId: number | string | null;
  kelas: string | null; jamMulai: string | null; jamSelesai: string | null;
  durasiDisebutMenit: number | null; statusKonfirmasi: string | null;
  asalPemicu: string | null; sumber: string | null; confirmed: boolean | null;
  targetId: number | string | null; alasan: string | null;
}

export type PreparedLifeEventRequest =
  | ({ ok: true } & PreparedLifeEventFields)
  | { ok: false; error: string };

export const PREPARED_KOSONG: PreparedLifeEventFields = {
  tanggal: null, tipe: null, label: null, nilaiAngka: null, catatan: null,
  kecualikanBaseline: false, eventId: null, kelas: null, jamMulai: null,
  jamSelesai: null, durasiDisebutMenit: null, statusKonfirmasi: null,
  asalPemicu: null, sumber: null, confirmed: null, targetId: null,
  alasan: null,
};

export function validasiJamLogger(jam: string | null | undefined, nama: string): string | null {
  if (jam == null || jam === "") return null;
  return JAM_HHMM_RE.test(jam) ? null : `Format ${nama} harus HH:MM (mis. 05:30).`;
}
export { lifeEventPresetShape } from "./leaf";
export { lifeEventRequestShape } from "./leaf";
