// D187-G Bagian 2 (E-35) — penolong MURNI jalur simpan Pengaturan
// sinkron. Tidak ada I/O di sini: validasi argumen, pengurai keluaran
// CLI config_store.py, pesan bahasa awam, dan proyeksi config mentah
// ke bentuk publik yang sama dengan public_config() pipeline.
// Eksekusi proses + env host tetap di privileged.ts (kode host);
// action server memakai penolong ini sebelum/sesudah memanggil
// jembatan privileged terapkanPengaturanSinkron. Semua angka
// (versi, kode keluar) dibaca dari keluaran CLI, bukan ditebak.

// Daftar-putih KETAT kunci yang boleh diubah lewat Pengaturan
// sinkron — persis kunci settingsChangesShape (leafPart1.ts) yang
// diratakan flattenSettingsChanges. Kunci di luar daftar ini
// (meta.*, olahraga.*, baseline.*, lifeEvents.*, gelombang1.*,
// susulan.*, format.*, dan kunci tak dikenal) DITOLAK — kalibrasi
// beku (Jangkar A4) tidak pernah lewat jalur ini.
export const KUNCI_PENGATURAN_SINKRON: readonly string[] = [
  "pribadi.hrMaks",
  "pribadi.kebutuhanTidurJam",
  "profil_perangkat.nama_perangkat",
  "profil_perangkat.versi_firmware",
  "kelengkapan.siang_penuh_cakupan",
  "kelengkapan.siang_standar_jam",
  "kelengkapan.siang_parsial_jam",
  "kelengkapan.konfirmasi_tidur_jam",
  "kelengkapan.deviasi_pola_jam",
  "kelengkapan.toleransi_proksi_menit",
  "kelengkapan.jendela_profil_hari",
  "kesegaran.hijauJam",
  "kesegaran.kuningJam",
  "kesegaran.durasiWarnMenit",
  "keyExpiryDate",
];

export type HasilValidasiSetArgs = { ok: true } | { ok: false; error: string };

// Validasi argumen --set sebelum dieksekusi: bentuk "kunci=nilai",
// kunci masuk daftar-putih, nilai ≤ 200 karakter tanpa baris baru
// (argv execFile tanpa shell, tetapi baris baru tidak pernah sah
// di nilai pengaturan dan menandakan masukan rusak).
export function validasiSetArgs(setArgs: readonly string[]): HasilValidasiSetArgs {
  if (setArgs.length < 1 || setArgs.length > 10) {
    return { ok: false, error: "Jumlah perubahan harus 1–10 dalam satu kali simpan." };
  }
  for (const item of setArgs) {
    const samaDengan = item.indexOf("=");
    if (samaDengan < 1) {
      return { ok: false, error: `Argumen pengaturan tidak sah (bukan kunci=nilai): ${item.slice(0, 60)}` };
    }
    const kunci = item.slice(0, samaDengan);
    const nilai = item.slice(samaDengan + 1);
    if (!KUNCI_PENGATURAN_SINKRON.includes(kunci)) {
      return { ok: false, error: `ditolak: ${kunci} di luar kunci pengaturan yang diizinkan` };
    }
    if (nilai.length > 200 || /[\r\n\0]/.test(nilai)) {
      return { ok: false, error: `ditolak: nilai untuk ${kunci} terlalu panjang atau mengandung baris baru` };
    }
  }
  return { ok: true };
}

// Pesan konflik versi, bahasa awam: menjelaskan apa yang terjadi
// (pengaturan di server sudah berubah sejak halaman dibuka) dan apa
// yang harus dilakukan user (muat ulang, periksa lagi, simpan ulang).
// Tidak ada yang disimpan pada konflik — ditegaskan di kalimatnya.
export function pesanKonflikPengaturan(versiSaatIni: number | null): string {
  const versi = versiSaatIni != null ? `kini versi v${versiSaatIni}` : "kini versi yang lebih baru";
  return (
    `Pengaturan di server sudah berubah (${versi}) sejak halaman ini dibuka — ` +
    `tidak ada yang disimpan. Muat ulang versi terbaru dengan tombol di bawah, ` +
    `periksa lagi isianmu, lalu tekan Simpan Perubahan.`
  );
}

export function pesanSuksesPengaturan(versionBaru: number): string {
  return (
    `Tersimpan — pengaturan kini versi v${versionBaru}. ` +
    `Nilai baru akan tercetak di laporan PDF mulai sinkron berikutnya.`
  );
}

export function pesanSinkronBerjalan(): string {
  return "Sinkron sedang berjalan — simpan lagi sesudah sinkron selesai. Tidak ada yang disimpan.";
}

// Keputusan gerbang versi SEBELUM eksekusi: versi dasar yang dikirim
// form harus sama dengan versi config.json AKTUAL saat ini. Basi =
// ditolak tanpa menulis apa pun (mutasi negatif E-35).
export function keputusanVersiSimpan(
  expectedVersion: number | null,
  versiAktual: number | null,
): { bolehLanjut: boolean; pesan: string | null } {
  if (versiAktual == null) {
    return { bolehLanjut: false, pesan: "Tidak bisa membaca versi config terbaru dari server — coba lagi sebentar lagi. Tidak ada yang disimpan." };
  }
  if (expectedVersion == null || expectedVersion !== versiAktual) {
    return { bolehLanjut: false, pesan: pesanKonflikPengaturan(versiAktual) };
  }
  return { bolehLanjut: true, pesan: null };
}

export interface HasilTerapkanPengaturan {
  ok: boolean;
  versionBaru: number | null;
  konflik: boolean;
  versiSaatIni: number | null;
  error: string | null;
}

// Pengurai keluaran CLI config_store.py set — kode keluar adalah
// kebenaran, bukan tebakan: 0 = sukses ("OK: config_version -> N"),
// 2 = konflik versi ("DITOLAK (versi): ... versi saat ini=N ..."),
// 3 = validasi ("DITOLAK (validasi): ..."), lain = gagal umum.
export function uraiHasilTerapkanPengaturan(
  stdout: string,
  stderr: string,
  code: number,
): HasilTerapkanPengaturan {
  if (code === 0) {
    const cocok = /config_version -> (\d+)/.exec(stdout);
    const versionBaru = cocok?.[1] != null ? Number(cocok[1]) : null;
    if (versionBaru == null || !Number.isFinite(versionBaru)) {
      return { ok: false, versionBaru: null, konflik: false, versiSaatIni: null, error: "config_store.py melaporkan sukses tetapi versi barunya tidak terbaca — tidak ada klaim Tersimpan; periksa versi di Status Konfigurasi." };
    }
    return { ok: true, versionBaru, konflik: false, versiSaatIni: null, error: null };
  }
  if (code === 2) {
    const cocok = /versi saat ini=(\d+)/.exec(stderr);
    const versiSaatIni = cocok?.[1] != null ? Number(cocok[1]) : null;
    return { ok: false, versionBaru: null, konflik: true, versiSaatIni, error: pesanKonflikPengaturan(versiSaatIni) };
  }
  if (code === 3) {
    const pesan = stderr.replace(/^DITOLAK \(validasi\):\s*/u, "").trim().slice(0, 300) || "nilai yang dikirim tidak lolos validasi config.";
    return { ok: false, versionBaru: null, konflik: false, versiSaatIni: null, error: `Perubahan ditolak karena tidak valid: ${pesan} Tidak ada yang disimpan.` };
  }
  const alasan = (stderr || stdout || `config_store.py exit ${code}`).trim().slice(0, 300);
  return { ok: false, versionBaru: null, konflik: false, versiSaatIni: null, error: `Penyimpanan gagal (${alasan}). Tidak ada yang disimpan — coba lagi sebentar lagi.` };
}

// Proyeksi config.json MENTAH (meta.config_version) ke bentuk publik
// yang sama persis dengan public_config() pipeline — bentuk yang
// divalidasi snapshotConfigShape. Dipakai getConfigAktual dan
// saveSettings saat membaca config AKTUAL dari disk.
export function proyeksiConfigAktual(mentah: unknown): unknown {
  if (mentah == null || typeof mentah !== "object") return null;
  const cfg = mentah as Record<string, unknown>;
  const meta = (cfg["meta"] ?? {}) as Record<string, unknown>;
  const olahraga = (cfg["olahraga"] ?? {}) as Record<string, unknown>;
  const kategori = Array.isArray(olahraga["kategori"])
    ? (olahraga["kategori"] as Record<string, unknown>[]).map((k) => ({ id: k["id"], label: k["label"] }))
    : [];
  return {
    version: meta["config_version"],
    updatedAt: meta["updatedAt"],
    source: meta["source"],
    reason: meta["reason"],
    label: cfg["label"],
    kelengkapan: cfg["kelengkapan"],
    kesegaran: cfg["kesegaran"],
    pribadi: cfg["pribadi"],
    olahraga: { kategori },
    baseline: cfg["baseline"] ?? null,
    lifeEvents: cfg["lifeEvents"] ?? null,
    gelombang1: cfg["gelombang1"] ?? null,
    bebanLuarOlahraga: cfg["bebanLuarOlahraga"] ?? null,
    profil_perangkat: cfg["profil_perangkat"] ?? null,
    susulan: cfg["susulan"],
    format: cfg["format"] ?? null,
    keyExpiryDate: cfg["keyExpiryDate"],
  };
}
