// D187-G Bagian 2 (E-35) — banner penolakan/konflik simpan Pengaturan
// + penolong nilai form dari config. Banner tampil bila simpan gagal
// atau ditolak (0 penolakan diam-diam): bahasa awam + tombol muat
// ulang versi terbaru (target sentuh min 44px, teks hitam di atas
// rose terang agar kontras terbaca — pola yang sama dengan lencana
// DITOLAK di Diagnostik).
import { AlertTriangle } from "lucide-react";
import { fmtIdNumber } from "../tabs/libC31";
import type { DashConfig, SettingsRequest } from "../viewModels/libC01";

export function BannerKonflikPengaturan({ bannerLokal, settingsRequest, memuat, tutupPenolakanTersimpan, onMuatUlang }: {
  bannerLokal: string | null;
  settingsRequest: SettingsRequest | null;
  memuat: boolean;
  // true sesudah user berhasil memuat ulang versi terbaru: penolakan
  // lama sudah ditindaklanjuti (aksi banner selesai) sehingga banner
  // basi — yang menyebut versi lama — tidak lagi tampil. Catatan
  // penolakan itu sendiri tetap terlihat di kartu status di bawah.
  tutupPenolakanTersimpan?: boolean;
  onMuatUlang: () => void;
}) {
  // Pesan dari kegagalan simpan barusan (lokal) ATAU dari permintaan
  // terakhir berstatus ditolak (tersimpan — 0 penolakan diam-diam,
  // termasuk penolakan reset/agen jalur lama).
  const pesan = bannerLokal ?? (settingsRequest?.status === "ditolak" && !tutupPenolakanTersimpan
    ? (settingsRequest.message ?? "Permintaan pengaturan terakhir ditolak — tidak ada yang disimpan. Muat ulang versi terbaru, lalu coba lagi.")
    : null);
  if (!pesan) return null;
  return (
    <div role="alert" aria-label="Penyimpanan pengaturan gagal" className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--rose)]">
      <p className="flex items-start gap-2 text-sm font-semibold text-[var(--text)]">
        <AlertTriangle size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--rose)]" aria-hidden />
        Perubahan belum tersimpan
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{pesan}</p>
      <button
        type="button"
        aria-label="Muat ulang versi terbaru pengaturan"
        disabled={memuat}
        onClick={onMuatUlang}
        className="mt-3 min-h-[44px] rounded-full bg-[var(--rose)] px-5 py-2.5 text-sm font-semibold text-black disabled:opacity-50"
      >
        {memuat ? "Memuat ulang…" : "Muat ulang versi terbaru"}
      </button>
    </div>
  );
}

// Nilai form (string) dari satu config — dipakai isi ulang form saat
// basis berubah (muatan pertama, snapshot baru, atau muat ulang versi
// terbaru). Rumusan persis isi ulang lama di SettingsPanel (libC33)
// agar tidak ada perubahan semu pada nilai yang tampil.
export function nilaiFormDariConfig(config: DashConfig): Record<string, string> {
  return {
    hrMaks: config.pribadi.hrMaks != null ? String(config.pribadi.hrMaks) : "",
    tidurJam: fmtIdNumber(config.pribadi.kebutuhanTidurJam),
    namaPerangkat: config.profil_perangkat?.nama_perangkat ?? "",
    versiFirmware: config.profil_perangkat?.versi_firmware ?? "",
    cakupanPct: fmtIdNumber(Math.round(config.kelengkapan.siang_penuh_cakupan * 1000) / 10),
    standarJam: fmtIdNumber(config.kelengkapan.siang_standar_jam),
    parsialJam: fmtIdNumber(config.kelengkapan.siang_parsial_jam),
    konfirmasiJam: fmtIdNumber(config.kelengkapan.konfirmasi_tidur_jam),
    deviasiJam: fmtIdNumber(config.kelengkapan.deviasi_pola_jam),
    toleransiMenit: fmtIdNumber(config.kelengkapan.toleransi_proksi_menit),
    hijauJam: String(config.kesegaran.hijauJam),
    kuningJam: String(config.kesegaran.kuningJam),
    durWarnMenit: String(config.kesegaran.durasiWarnMenit),
    keyDate: config.keyExpiryDate,
  };
}

// Gabung nilai baru dari basis terbaru dengan isian user: field yang
// masih sama dengan basis lama diperbarui; field yang sudah diubah
// user dipertahankan apa adanya (muat ulang tidak menghapus ketikan).
export function gabungkanNilaiForm(
  nilaiSaatIni: Record<string, string>,
  nilaiBasisLama: Record<string, string>,
  nilaiBasisBaru: Record<string, string>,
): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const kunci of Object.keys(nilaiBasisBaru)) {
    hasil[kunci] = nilaiSaatIni[kunci] === nilaiBasisLama[kunci] ? (nilaiBasisBaru[kunci] ?? "") : (nilaiSaatIni[kunci] ?? "");
  }
  return hasil;
}

// Baca config AKTUAL lewat action getConfigAktual (bila action itu
// ada — build lama/mock tanpa action ini mengembalikan false diam-diam
// dan pemanggil memakai basis snapshot). pertahankan = true (tombol
// muat ulang): ketikan user dipertahankan; false (buka tab / sesudah
// simpan sukses): isi ulang penuh dari basis baru. Gagal baca =
// false tanpa mengubah apa pun.
export async function muatConfigAktual(deps: {
  ambil: ((args: Record<string, never>) => Promise<{ ok: boolean; version: number; config: DashConfig }>) | undefined;
  basisConfig: DashConfig | null;
  initial: Record<string, string> | null;
  nilaiSaatIni: Record<string, string>;
  pertahankan: boolean;
  beriTahu: boolean;
  setMemuat: (v: boolean) => void;
  setBasis: (c: DashConfig) => void;
  setInitial: (n: Record<string, string>) => void;
  terapkanNilai: (n: Record<string, string>) => void;
  lewatiIsiUlang: { current: boolean };
  setBanner: (v: string | null) => void;
  setNotice: (v: string) => void;
}): Promise<boolean> {
  if (typeof deps.ambil !== "function") return false;
  deps.setMemuat(true);
  try {
    const hasil = await deps.ambil({});
    if (!hasil || !hasil.config) return false;
    const baru = hasil.config;
    if (deps.pertahankan && deps.basisConfig && deps.initial) {
      const nilaiBaru = nilaiFormDariConfig(baru);
      deps.terapkanNilai(gabungkanNilaiForm(deps.nilaiSaatIni, deps.initial, nilaiBaru));
      deps.setInitial(nilaiBaru);
      deps.lewatiIsiUlang.current = true;
    }
    deps.setBasis(baru);
    deps.setBanner(null);
    if (deps.beriTahu) deps.setNotice(`Versi terbaru pengaturan dimuat (v${hasil.version}). Periksa lagi isianmu, lalu tekan Simpan Perubahan.`);
    return true;
  } catch {
    return false;
  } finally {
    deps.setMemuat(false);
  }
}
