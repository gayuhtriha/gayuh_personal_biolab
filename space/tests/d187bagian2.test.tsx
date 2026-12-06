// Tes D187-G Bagian 2 (E-35) — jalur simpan Pengaturan SINKRON.
// E-35 (version skew + silent rejection): form Pengaturan mengirim
// expectedVersion 9 berjam-jam sesudah config menjadi v10 (16:40 WIB),
// penolakan tidak terlihat user — nilai dikira tersimpan, PDF #83
// tetap "menunggu sinkron perangkat". Tes ini mengunci perbaikan:
// (i) simpan gagal/konflik TIDAK menampilkan status "Tersimpan";
// (ii) banner konflik muncul + tombol muat ulang ada (min 44px);
// (iii) simpan sukses menampilkan versi baru yang benar;
// (iv) mutasi negatif — versi basi ditolak (murni + DOM).
// Tanpa server HTTP lokal — DOM disediakan happy-dom di proses tes;
// action api dimock lewat mock.module (respons tiruan, bukan server).
import { beforeAll, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
});

// Fixture config — nilai dipilih agar lolos pulang-pergi
// fmtIdNumber/parseIdNumber tanpa perubahan semu (tidur 8, cakupan
// 90%, standar 7, parsial 2, konfirmasi 3, deviasi 3, toleransi 60,
// hijau 6, kuning 24, durasi 8, key 2027-11-27).
function configTiruan(version: number, profil: { nama_perangkat: string | null; versi_firmware: string | null } | null, hrMaks = 195) {
  return {
    version, updatedAt: "2026-12-05T20:16:53+07:00", source: "pengaturan", reason: "fixture uji D187-G",
    label: {
      stres: [{ min: 0, max: 25, label: "Rest" }, { min: 26, max: 50, label: "Low" }, { min: 51, max: 75, label: "Medium" }, { min: 76, max: 100, label: "High" }],
      hrv: ["Balanced", "Unbalanced", "Low", "Poor"],
      faseTidur: ["Deep", "Light", "REM", "Awake"],
    },
    kelengkapan: { siang_penuh_cakupan: 0.9, siang_standar_jam: 7, siang_parsial_jam: 2, konfirmasi_tidur_jam: 3, deviasi_pola_jam: 3, toleransi_proksi_menit: 60, jendela_profil_hari: 28 },
    kesegaran: { hijauJam: 6, kuningJam: 24, durasiWarnMenit: 8 },
    pribadi: { hrMaks, kebutuhanTidurJam: 8, hrOutlierBatas: 200 },
    olahraga: { kategori: [] },
    lifeEvents: null,
    susulan: { batasJamPagi: "09:00", intervalMenit: 30, maksPercobaan: 3 },
    format: null,
    keyExpiryDate: "2027-11-27",
    profil_perangkat: profil,
  };
}

const PROFIL_V11 = { nama_perangkat: "Garmin Forerunner 965", versi_firmware: "29.52" };
const PESAN_KONFLIK = "Pengaturan di server sudah berubah (kini versi v11) sejak halaman ini dibuka — tidak ada yang disimpan. Muat ulang versi terbaru dengan tombol di bawah, periksa lagi isianmu, lalu tekan Simpan Perubahan.";

let mockAktualConfig: unknown = null;
let mockSavePerilaku: "sukses" | "konflik" | "menunggu" = "sukses";
let mockSaveVersiBaru = 12;
const panggilanSave: unknown[] = [];
const panggilanRefresh: unknown[] = [];
const panggilanAktual: unknown[] = [];

mock.module("../client/src/api", () => ({
  api: {
    getConfigAktual: async () => {
      panggilanAktual.push({});
      return mockAktualConfig ?? { ok: true, version: 11, config: configTiruan(11, PROFIL_V11) };
    },
    saveSettings: async (payload: unknown) => {
      panggilanSave.push(payload);
      if (mockSavePerilaku === "konflik") throw new Error(PESAN_KONFLIK);
      if (mockSavePerilaku === "menunggu") {
        return {
          ok: true,
          request: {
            id: "set-uji-lama", kind: "set", changes: (payload as { changes: unknown }).changes, setArgs: [],
            expectedVersion: (payload as { expectedVersion: number }).expectedVersion, source: "pengaturan", status: "menunggu", message: null,
            createdAt: "2026-12-05T09:00:00.000Z", updatedAt: "2026-12-05T09:00:00.000Z",
          },
        };
      }
      return {
        ok: true,
        request: {
          id: "set-uji", kind: "set", changes: (payload as { changes: unknown }).changes, setArgs: [],
          expectedVersion: (payload as { expectedVersion: number }).expectedVersion, source: "pengaturan", status: "diterapkan",
          message: `Tersimpan — pengaturan kini versi v${mockSaveVersiBaru}.`,
          createdAt: "2026-12-05T09:00:00.000Z", updatedAt: "2026-12-05T09:00:00.000Z",
        },
        versionBaru: mockSaveVersiBaru,
      };
    },
    refreshFromGarmin: async (args: unknown) => { panggilanRefresh.push(args); return {}; },
    resetSettings: async () => ({ ok: true, request: null }),
  },
}));

const settingsRequestTiruan = {
  id: "set-0", kind: "set", changes: null, setArgs: [], expectedVersion: 11,
  source: "pengaturan", status: "diterapkan", message: null,
  createdAt: "2026-12-05T12:00:00.000Z", updatedAt: "2026-12-05T12:00:00.000Z",
};

function settingsRequestDitolak() {
  return {
    id: "set-lama", kind: "set", changes: null, setArgs: [], expectedVersion: 9,
    source: "pengaturan", status: "ditolak", message: PESAN_KONFLIK,
    createdAt: "2026-12-05T12:51:38.000Z", updatedAt: "2026-12-05T12:51:58.000Z",
  };
}

async function renderKe(node: unknown) {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(React.createElement(QueryClientProvider, { client: qc }, node as never));
  await new Promise((r) => setTimeout(r, 200));
  return { React, container, root, qc };
}

function isiIsian(container: Element, label: string, nilai: string) {
  const input = container.querySelector(`input[aria-label="${label}"]`) as unknown as HTMLInputElement;
  expect(input).toBeTruthy();
  const setter = Object.getOwnPropertyDescriptor((window as never as { HTMLInputElement: typeof HTMLInputElement }).HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, nilai);
  input.dispatchEvent(new (window as never as { Event: typeof Event }).Event("input", { bubbles: true }));
}

function nilaiIsian(container: Element, label: string): string {
  const input = container.querySelector(`input[aria-label="${label}"]`) as unknown as HTMLInputElement;
  expect(input).toBeTruthy();
  return input.value;
}

function klik(el: Element) {
  el.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

async function klikSimpan(container: Element) {
  const tombol = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
  expect(tombol).toBeTruthy();
  klik(tombol!);
  await new Promise((r) => setTimeout(r, 250));
}

describe("D187-G Bagian 2 — penolong murni simpan sinkron (libS29)", () => {
  test("(iv) mutasi negatif: versi basi DITOLAK tanpa menulis; versi sama lolos", async () => {
    const { keputusanVersiSimpan } = await import("../server/src/lib/libS29");
    // Skenario insiden E-35 persis: form mengirim 9, config kini 11.
    const basi = keputusanVersiSimpan(9, 11);
    expect(basi.bolehLanjut).toBe(false);
    expect(basi.pesan).toContain("v11");
    expect(basi.pesan).toContain("tidak ada yang disimpan");
    expect(keputusanVersiSimpan(11, 11).bolehLanjut).toBe(true);
    expect(keputusanVersiSimpan(11, 11).pesan).toBeNull();
    expect(keputusanVersiSimpan(null, 11).bolehLanjut).toBe(false);
    expect(keputusanVersiSimpan(11, null).bolehLanjut).toBe(false);
  });

  test("pengurai keluaran config_store.py: exit 0/2/3/lain dibedakan dari kode keluar", async () => {
    const { uraiHasilTerapkanPengaturan } = await import("../server/src/lib/libS29");
    const ok = uraiHasilTerapkanPengaturan("OK: config_version -> 12 (source=pengaturan)\n", "", 0);
    expect(ok).toEqual({ ok: true, versionBaru: 12, konflik: false, versiSaatIni: null, error: null });
    // Sukses tanpa versi terbaca = BUKAN sukses (jangan klaim Tersimpan).
    expect(uraiHasilTerapkanPengaturan("OK tanpa angka\n", "", 0).ok).toBe(false);
    const konflik = uraiHasilTerapkanPengaturan("", "DITOLAK (versi): versi config basi: expected_version=9, versi saat ini=11. Muat ulang Pengaturan lalu coba lagi — tidak ada yang ditulis.\n", 2);
    expect(konflik.ok).toBe(false);
    expect(konflik.konflik).toBe(true);
    expect(konflik.versiSaatIni).toBe(11);
    expect(konflik.error).toContain("tidak ada yang disimpan");
    const validasi = uraiHasilTerapkanPengaturan("", "DITOLAK (validasi): kunci config tidak dikenal: meta.config_version\n", 3);
    expect(validasi.ok).toBe(false);
    expect(validasi.konflik).toBe(false);
    expect(validasi.error).toContain("tidak valid");
    const umum = uraiHasilTerapkanPengaturan("", "Traceback (most recent call last)", 1);
    expect(umum.ok).toBe(false);
    expect(umum.konflik).toBe(false);
    expect(umum.error).toContain("Tidak ada yang disimpan");
  });

  test("validasi argumen --set: kunci di luar daftar-putih DITOLAK (meta/olahraga/baseline)", async () => {
    const { validasiSetArgs } = await import("../server/src/lib/libS29");
    expect(validasiSetArgs(["profil_perangkat.nama_perangkat=Garmin Forerunner 965"]).ok).toBe(true);
    expect(validasiSetArgs(["profil_perangkat.versi_firmware=null"]).ok).toBe(true);
    expect(validasiSetArgs(["pribadi.hrMaks=190", "kesegaran.hijauJam=6"]).ok).toBe(true);
    expect(validasiSetArgs(["meta.config_version=99"]).ok).toBe(false);
    expect(validasiSetArgs(["olahraga.kategori=x"]).ok).toBe(false);
    expect(validasiSetArgs(["baseline.jendela=28"]).ok).toBe(false);
    expect(validasiSetArgs(["kunci.tak.dikenal=1"]).ok).toBe(false);
    expect(validasiSetArgs(["profil_perangkat.nama_perangkat=" + "x".repeat(201)]).ok).toBe(false);
    expect(validasiSetArgs(["profil_perangkat.nama_perangkat=baris\nbaru"]).ok).toBe(false);
    expect(validasiSetArgs([]).ok).toBe(false);
    expect(validasiSetArgs(["tanpa-sama-dengan"]).ok).toBe(false);
  });

  test("proyeksi config mentah -> bentuk publik lolos snapshotConfigShape (v11 + profil perangkat)", async () => {
    const { proyeksiConfigAktual } = await import("../server/src/lib/libS29");
    const { snapshotConfigShape } = await import("../server/src/lib/libS01");
    const mentah = {
      meta: { config_version: 11, updatedAt: "2026-12-05T20:16:53.158138+07:00", source: "pengaturan", reason: "D187-G Bagian 1" },
      label: {
        stres: [{ min: 0, max: 25, label: "Rest" }, { min: 26, max: 50, label: "Low" }, { min: 51, max: 75, label: "Medium" }, { min: 76, max: 100, label: "High" }],
        hrv: ["Balanced", "Unbalanced", "Low", "Poor"],
        faseTidur: ["Deep", "Light", "REM", "Awake"],
      },
      kelengkapan: { siang_penuh_cakupan: 0.9, siang_standar_jam: 7, siang_parsial_jam: 2, konfirmasi_tidur_jam: 3, deviasi_pola_jam: 3, toleransi_proksi_menit: 60, jendela_profil_hari: 28 },
      kesegaran: { hijauJam: 6, kuningJam: 24, durasiWarnMenit: 8 },
      pribadi: { hrMaks: 195, kebutuhanTidurJam: 8, hrOutlierBatas: 200 },
      olahraga: { kategori: [{ id: "lari_jalan", label: "Lari & Jalan", types: ["running"], tampilan: [] }] },
      baseline: null, lifeEvents: null, gelombang1: null, bebanLuarOlahraga: null,
      profil_perangkat: { nama_perangkat: "Garmin Forerunner 965", versi_firmware: "29.52" },
      susulan: { batasJamPagi: "09:00", intervalMenit: 30, maksPercobaan: 3 },
      format: { desimal: ",", ribuan: ".", zonaWaktu: "Asia/Jakarta" },
      keyExpiryDate: "2027-11-27",
    };
    const parsed = snapshotConfigShape.safeParse(proyeksiConfigAktual(mentah));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.version).toBe(11);
      expect(parsed.data.profil_perangkat).toEqual(PROFIL_V11);
      // Olahraga diterbitkan hanya id+label (types/tampilan tidak ikut).
      expect(parsed.data.olahraga).toEqual({ kategori: [{ id: "lari_jalan", label: "Lari & Jalan" }] });
    }
    expect(proyeksiConfigAktual(null)).toBeNull();
    expect(proyeksiConfigAktual("bukan-objek")).toBeNull();
  });

  test("gabung nilai muat ulang: field yang diubah user dipertahankan, sisanya diperbarui", async () => {
    const { gabungkanNilaiForm } = await import("../client/src/components/libC39");
    const hasil = gabungkanNilaiForm(
      { namaPerangkat: "Forerunner 965 Baru", hrMaks: "195" },
      { namaPerangkat: "Garmin Forerunner 965", hrMaks: "195" },
      { namaPerangkat: "Garmin Forerunner 965", hrMaks: "180" },
    );
    expect(hasil.namaPerangkat).toBe("Forerunner 965 Baru");
    expect(hasil.hrMaks).toBe("180");
  });
});

describe("D187-G Bagian 2 — form Pengaturan sinkron (DOM)", () => {
  test("(i)+(ii) konflik saat simpan: TIDAK ada 'Tersimpan'; banner + tombol muat ulang muncul; expectedVersion = versi AKTUAL (11, bukan 9 beku)", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "konflik";
    panggilanSave.length = 0;
    panggilanAktual.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(9, null), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    // Tab dibuka: config AKTUAL v11 (dengan nilai jam Bagian 1) terisi.
    expect(panggilanAktual.length).toBeGreaterThan(0);
    expect(nilaiIsian(container, "Nama jam, tipe atau model")).toBe("Garmin Forerunner 965");
    expect(nilaiIsian(container, "Versi firmware jam")).toBe("29.52");
    isiIsian(container, "Nama jam, tipe atau model", "Forerunner 965 Baru");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    expect(panggilanSave.length).toBe(1);
    const payload = panggilanSave[0] as { changes: unknown; expectedVersion: number };
    expect(payload.expectedVersion).toBe(11);
    expect(payload.changes).toEqual({ profil_perangkat: { nama_perangkat: "Forerunner 965 Baru" } });
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Tersimpan");
    expect(teks).toContain("Perubahan belum tersimpan");
    expect(teks).toContain("kini versi v11");
    expect(teks).toContain("tidak ada yang disimpan");
    const tombolMuat = [...container.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Muat ulang versi terbaru pengaturan");
    expect(tombolMuat).toBeTruthy();
    expect(tombolMuat!.className).toContain("min-h-[44px]");
    root.unmount();
  });

  test("(iii) simpan sukses: 'Tersimpan' + versi baru v12 tampil; sinkron susulan tetap jalan", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "sukses";
    mockSaveVersiBaru = 12;
    panggilanSave.length = 0;
    panggilanRefresh.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, PROFIL_V11), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    isiIsian(container, "HR maks pribadi dalam bpm, boleh kosong", "190");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    expect(panggilanSave.length).toBe(1);
    expect((panggilanSave[0] as { changes: unknown }).changes).toEqual({ pribadi: { hrMaks: 190 } });
    const teks = container.textContent ?? "";
    expect(teks).toContain("Tersimpan — pengaturan kini versi v12");
    expect(teks).not.toContain("Perubahan belum tersimpan");
    expect(panggilanRefresh.length).toBe(1);
    root.unmount();
  });

  test("respons lama tanpa versi baru TIDAK diklaim 'Tersimpan' sebagai diterapkan", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "menunggu";
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, PROFIL_V11), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    isiIsian(container, "HR maks pribadi dalam bpm, boleh kosong", "190");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Tersimpan — pengaturan kini versi");
    expect(teks).toContain("status: menunggu");
    root.unmount();
  });

  test("(ii) penolakan tersimpan tampil saat tab dibuka + muat ulang mempertahankan ketikan", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "sukses";
    panggilanAktual.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(9, null), settingsRequest: settingsRequestDitolak(), baselines: null } as never),
    );
    // Banner dari permintaan ditolak tampil TANPA menekan simpan.
    let teks = container.textContent ?? "";
    expect(teks).toContain("Perubahan belum tersimpan");
    expect(teks).toContain("kini versi v11");
    const tombolMuat = [...container.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Muat ulang versi terbaru pengaturan");
    expect(tombolMuat).toBeTruthy();
    // Ketik nama baru, lalu muat ulang ke basis v12 (HR maks berubah 195 -> 180).
    isiIsian(container, "Nama jam, tipe atau model", "Forerunner 965 Baru");
    await new Promise((r) => setTimeout(r, 60));
    mockAktualConfig = { ok: true, version: 12, config: configTiruan(12, PROFIL_V11, 180) };
    klik(tombolMuat!);
    await new Promise((r) => setTimeout(r, 250));
    expect(nilaiIsian(container, "Nama jam, tipe atau model")).toBe("Forerunner 965 Baru");
    expect(nilaiIsian(container, "HR maks pribadi dalam bpm, boleh kosong")).toBe("180");
    teks = container.textContent ?? "";
    expect(teks).toContain("Versi terbaru pengaturan dimuat (v12)");
    expect(teks).not.toContain("Perubahan belum tersimpan");
    root.unmount();
  });

  test("regresi (d): simpan pengaturan lain tetap normal — hanya perubahan profil yang terkirim", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    // Keadaan awal yang dimaksud: profil perangkat MASIH KOSONG juga
    // di config aktual (panel membaca config aktual saat dibuka, jadi
    // mock getConfigAktual harus sama dengan snapshot — bila mock
    // mengembalikan profil v11 yang sudah terisi, ketikan "29.52"
    // bukan perubahan dan memang tidak terkirim).
    mockAktualConfig = { ok: true, version: 11, config: configTiruan(11, null) };
    mockSavePerilaku = "sukses";
    mockSaveVersiBaru = 12;
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, null), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    isiIsian(container, "Nama jam, tipe atau model", "Forerunner 965");
    isiIsian(container, "Versi firmware jam", "29.52");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    expect(panggilanSave.length).toBe(1);
    expect((panggilanSave[0] as { changes: unknown }).changes).toEqual({
      profil_perangkat: { nama_perangkat: "Forerunner 965", versi_firmware: "29.52" },
    });
    expect(container.textContent ?? "").toContain("Tersimpan — pengaturan kini versi v12");
    root.unmount();
  });

  test("tata letak 390px: tombol muat ulang >= 44px; tidak ada lebar tetap > 390px pada banner", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    const { container, root } = await renderKe(
      React.createElement("div", { style: { width: "390px" } },
        React.createElement(SettingsPanel, { config: configTiruan(9, null), settingsRequest: settingsRequestDitolak(), baselines: null } as never)),
    );
    const tombolMuat = [...container.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Muat ulang versi terbaru pengaturan");
    expect(tombolMuat).toBeTruthy();
    expect(tombolMuat!.className).toContain("min-h-[44px]");
    const lebarTetap = [...container.querySelectorAll("*")].filter((el) => /min-w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]|w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]/.test(el.className));
    expect(lebarTetap.length).toBe(0);
    root.unmount();
  });
});

describe("D187-G Bagian 2 — penjaga kejujuran E-35 (sumber)", () => {
  test("teks menyesatkan lama hilang; kontrak + batas baris terjaga; 0 emoji + 0 onclick inline", () => {
    const ROOT = join(import.meta.dir, "..");
    const baca = (p: string) => readFileSync(join(ROOT, p), "utf8");
    const panel = baca("client/src/components/libC33.tsx");
    // Notifikasi lama yang mengklaim "tersimpan" sebelum komit SUDAH HILANG.
    expect(panel).not.toContain("Permintaan pengaturan tersimpan (status: menunggu). Sinkron dimulai");
    expect(panel).toContain("Tersimpan — pengaturan kini versi v");
    // Teks tombol muat ulang tinggal di komponen banner (libC39),
    // bukan di panel — penjaga memeriksa berkas tempat teks itu hidup.
    expect(baca("client/src/components/libC39.tsx")).toContain("Muat ulang versi terbaru");
    expect(panel).toContain("getConfigAktual");
    // Jalur kesegaran juga tidak lagi mengklaim permintaan menunggu.
    expect(baca("client/src/components/libC28.tsx")).not.toContain("Permintaan perubahan kesegaran dicatat (status: menunggu)");
    // Jembatan privileged baru terdaftar + config di daftar putih baca.
    const priv = baca("server/src/privileged.ts");
    expect(priv).toContain("terapkanPengaturanSinkron");
    expect(priv).toContain('"config"');
    const sah = baca("server/src/domains/settingsAndHealth.ts");
    expect(sah).toContain("getConfigAktual");
    expect(sah).toContain("simpanPengaturanSinkron");
    expect(sah).toContain("bacaConfigAktual");
    // Batas baris: klien <= 500, server <= 600.
    const baris = (p: string) => baca(p).split("\n").length;
    expect(baris("client/src/components/libC33.tsx")).toBeLessThanOrEqual(500);
    expect(baris("client/src/components/libC39.tsx")).toBeLessThanOrEqual(500);
    expect(baris("server/src/privileged.ts")).toBeLessThanOrEqual(600);
    expect(baris("server/src/domains/settingsAndHealth.ts")).toBeLessThan(600);
    expect(baris("server/src/lib/libS29.ts")).toBeLessThan(600);
    // 0 emoji + 0 atribut onclick inline pada berkas yang diubah.
    for (const p of ["client/src/components/libC33.tsx", "client/src/components/libC39.tsx", "client/src/tabs/libC31.tsx"]) {
      const isi = baca(p);
      expect(isi).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      expect(isi).not.toContain("onclick=");
    }
  });
});
