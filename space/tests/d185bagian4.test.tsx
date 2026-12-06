// Tes D185-G Bagian 4(a) + Bagian 3(a) — happy-dom (WP-5, D174-G):
// (1) label "Data sampai: <tanggal> · Sinkron #<id>" pada kartu Laporan
// PDF ter-render dari nilai respons tiruan getLaporanPdfUnduhan dan
// BERUBAH mengikuti nilai tiruan yang berbeda (bukan konstanta beku);
// (2) form Pengaturan: dua field opsional profil_perangkat
// (nama_perangkat, versi_firmware) — default kosong, hanya dikirim bila
// berubah, kosong = null (hapus catatan), dan tidak memblokir simpan
// pengaturan lain; (3) bentuk server settingsChangesShape +
// flattenSettingsChanges untuk jalur --set config_store.py.
// Tanpa server HTTP lokal — DOM disediakan happy-dom di proses tes;
// action api dimock lewat mock.module (respons tiruan, bukan server).
import { beforeAll, describe, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
});

// Respons tiruan action getLaporanPdfUnduhan — diubah per tes untuk
// membuktikan label mengikuti respons, bukan konstanta beku.
let mockUnduhan: unknown = null;
const panggilanSave: unknown[] = [];
const panggilanRefresh: unknown[] = [];
mock.module("../client/src/api", () => ({
  api: {
    getLaporanPdfUnduhan: async () => mockUnduhan,
    saveSettings: async (payload: unknown) => {
      panggilanSave.push(payload);
      return {
        ok: true,
        request: {
          id: "set-uji-d185", kind: "set", changes: (payload as { changes: unknown }).changes, setArgs: [],
          expectedVersion: 9, source: "pengaturan", status: "menunggu", message: null,
          createdAt: "2026-12-05T09:00:00.000Z", updatedAt: "2026-12-05T09:00:00.000Z",
        },
      };
    },
    refreshFromGarmin: async (args: unknown) => { panggilanRefresh.push(args); return {}; },
    resetSettings: async () => ({ ok: true, request: null }),
  },
}));

function unduhanTiruan(dataSampai: string | null, syncId: number | null, tanggalTeks: string) {
  const berkas = ["mingguan", "bulanan", "dokter"].map((id, i) => ({
    id, label: ["Laporan 7 Hari", "Laporan Sebulan", "Ringkasan Dokter"][i],
    periodeTeks: "Pekan 28 Nov – 4 Des 2026", namaBerkas: `laporan_${id}_2026-12-05.pdf`,
    ukuranBytes: 61245, urlUnduh: "https://contoh.invalid/laporan.pdf", dataSampai, syncId,
  }));
  return { tersedia: true, tanggalTeks, catatan: "catatan uji", berkas };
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
  await new Promise((r) => setTimeout(r, 120));
  return { React, container, root, qc };
}

function isiIsian(container: Element, label: string, nilai: string) {
  const input = container.querySelector(`input[aria-label="${label}"]`) as unknown as HTMLInputElement;
  expect(input).toBeTruthy();
  const setter = Object.getOwnPropertyDescriptor((window as never as { HTMLInputElement: typeof HTMLInputElement }).HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, nilai);
  input.dispatchEvent(new (window as never as { Event: typeof Event }).Event("input", { bubbles: true }));
}

function klik(el: Element) {
  el.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

// Fixture config v9 untuk SettingsPanel — nilai dipilih agar lolos
// pulang-pergi fmtIdNumber/parseIdNumber tanpa perubahan semu (tidur 8,
// cakupan 90%, standar 7, parsial 2, konfirmasi 3, deviasi 3,
// toleransi 60, hijau 6, kuning 24, durasi 8, key 2027-11-27).
function configTiruan(profil: { nama_perangkat: string | null; versi_firmware: string | null } | null) {
  return {
    version: 9, updatedAt: "2026-12-04T12:50:40+07:00", source: "pengaturan", reason: "fixture uji D185-G",
    label: {
      stres: [{ min: 0, max: 25, label: "Rest" }, { min: 26, max: 50, label: "Low" }, { min: 51, max: 75, label: "Medium" }, { min: 76, max: 100, label: "High" }],
      hrv: ["Balanced", "Unbalanced", "Low", "Poor"],
      faseTidur: ["Deep", "Light", "REM", "Awake"],
    },
    kelengkapan: { siang_penuh_cakupan: 0.9, siang_standar_jam: 7, siang_parsial_jam: 2, konfirmasi_tidur_jam: 3, deviasi_pola_jam: 3, toleransi_proksi_menit: 60, jendela_profil_hari: 28 },
    kesegaran: { hijauJam: 6, kuningJam: 24, durasiWarnMenit: 8 },
    pribadi: { hrMaks: 195, kebutuhanTidurJam: 8, hrOutlierBatas: 200 },
    olahraga: { kategori: [] },
    lifeEvents: null,
    susulan: { batasJamPagi: "09:00", intervalMenit: 30, maksPercobaan: 3 },
    format: null,
    keyExpiryDate: "2027-11-27",
    profil_perangkat: profil,
  };
}

const settingsRequestTiruan = {
  id: "set-0", kind: "set", changes: null, setArgs: [], expectedVersion: 9,
  source: "pengaturan", status: "diterapkan", message: null,
  createdAt: "2026-12-04T12:00:00.000Z", updatedAt: "2026-12-04T12:00:00.000Z",
};

describe("D185-G Bagian 4(a) — label Data sampai kartu Laporan PDF (DOM)", () => {
  test("label ter-render dari nilai respons tiruan (4 Des 2026 · Sinkron #82)", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan("2026-12-04", 82, "5 Des 2026");
    const { container, root } = await renderKe(React.createElement(LaporanPdfCard));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Data sampai: 4 Des 2026 · Sinkron #82");
    // Subjudul "terbitan terakhir" dipertahankan — info berbeda (tanggal
    // terbit berkas) dari "Data sampai" (tanggal data terakhir).
    expect(teks).toContain("terbitan terakhir 5 Des 2026");
    root.unmount();
  });

  test("label BERUBAH mengikuti respons tiruan yang berbeda (bukan konstanta beku)", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan("2026-12-03", 80, "4 Des 2026");
    const { container, root } = await renderKe(React.createElement(LaporanPdfCard));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Data sampai: 3 Des 2026 · Sinkron #80");
    expect(teks).not.toContain("Sinkron #82");
    expect(teks).not.toContain("Data sampai: 4 Des 2026");
    root.unmount();
  });

  test("respons tanpa dataSampai/syncId: baris Data sampai tidak tampil (jujur, bukan label palsu)", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan(null, null, "5 Des 2026");
    const { container, root } = await renderKe(React.createElement(LaporanPdfCard));
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Data sampai:");
    expect(teks).not.toContain("Sinkron #");
    root.unmount();
  });

  test("tata letak 390px (struktural): tombol unduh tetap target sentuh >= 44px", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan("2026-12-04", 82, "5 Des 2026");
    const { container, root } = await renderKe(
      React.createElement("div", { style: { width: "390px" } }, React.createElement(LaporanPdfCard)),
    );
    const tombol = [...container.querySelectorAll("a")].filter((a) => a.textContent?.includes("Unduh"));
    expect(tombol.length).toBe(3);
    for (const t of tombol) expect(t.className).toContain("min-h-[44px]");
    root.unmount();
  });
});

describe("D185-G Bagian 4(a) — labelDataSampaiLaporanPdf murni", () => {
  test("turunan tanggal + sinkron, hanya tanggal, hanya sinkron, kosong", async () => {
    const { labelDataSampaiLaporanPdf } = await import("../client/src/viewModels/libC05");
    expect(labelDataSampaiLaporanPdf({ berkas: [{ dataSampai: "2026-12-04", syncId: 82 }] })).toBe("Data sampai: 4 Des 2026 · Sinkron #82");
    expect(labelDataSampaiLaporanPdf({ berkas: [{ dataSampai: "2026-12-04", syncId: null }] })).toBe("Data sampai: 4 Des 2026");
    expect(labelDataSampaiLaporanPdf({ berkas: [{ dataSampai: null, syncId: 82 }] })).toBe("Sinkron #82");
    expect(labelDataSampaiLaporanPdf({ berkas: [{ dataSampai: null, syncId: null }] })).toBeNull();
    expect(labelDataSampaiLaporanPdf(null)).toBeNull();
    expect(labelDataSampaiLaporanPdf(undefined)).toBeNull();
    // Berkas pertama tanpa nilai dilewati — dipakai berkas berikutnya.
    expect(labelDataSampaiLaporanPdf({ berkas: [{ dataSampai: null, syncId: null }, { dataSampai: "2026-12-04", syncId: 82 }] })).toBe("Data sampai: 4 Des 2026 · Sinkron #82");
  });
});

describe("D185-G Bagian 3(a) — bentuk server profil_perangkat", () => {
  test("settingsChangesShape menerima blok baru; flatten menjadi --set sesuai nama yang disepakati", async () => {
    const { settingsChangesShape } = await import("../server/src/lib/leafPart1");
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    const parsed = settingsChangesShape.safeParse({ profil_perangkat: { nama_perangkat: "Forerunner 965", versi_firmware: "21.19" } });
    expect(parsed.success).toBe(true);
    // PERUBAHAN KONTRAK TERCATAT (D188-G, menutup F-2 — BUKAN pelemahan):
    // ekspektasi lama di sini mematok format kabel yang cacat itu sendiri
    // (string tanpa petik: =21.19), sehingga simpan firmware dari form
    // ditolak validator CLI (exit 3). Ekspektasi baru mematok format
    // kabel yang benar: string SELALU literal JSON berpetik (="21.19").
    // Asersi lain tes ini (bentuk, batas panjang, string kosong, null)
    // tidak berubah; penguncian lengkap ada di tests/d188bagian1.test.tsx.
    expect(flattenSettingsChanges({ profil_perangkat: { nama_perangkat: "Forerunner 965", versi_firmware: "21.19" } })).toEqual([
      "profil_perangkat.nama_perangkat=\"Forerunner 965\"",
      "profil_perangkat.versi_firmware=\"21.19\"",
    ]);
    // Kosong dari form = null -> "--set ...=null" (hapus catatan).
    expect(flattenSettingsChanges({ profil_perangkat: { nama_perangkat: null, versi_firmware: null } })).toEqual([
      "profil_perangkat.nama_perangkat=null",
      "profil_perangkat.versi_firmware=null",
    ]);
    // Batas panjang dijaga server: nama > 80 karakter ditolak.
    expect(settingsChangesShape.safeParse({ profil_perangkat: { nama_perangkat: "x".repeat(81) } }).success).toBe(false);
    expect(settingsChangesShape.safeParse({ profil_perangkat: { versi_firmware: "x".repeat(41) } }).success).toBe(false);
    // String kosong ditolak (backend config_store hanya terima null
    // atau string tak kosong) — form menerjemahkan kosong menjadi null.
    expect(settingsChangesShape.safeParse({ profil_perangkat: { nama_perangkat: "" } }).success).toBe(false);
    expect(settingsChangesShape.safeParse({ profil_perangkat: { versi_firmware: "   " } }).success).toBe(false);
    // Tanpa blok profil: bentuk lama tetap sah.
    expect(settingsChangesShape.safeParse({ pribadi: { hrMaks: 195 } }).success).toBe(true);
  });

  test("glosarium klien & server sama-sama menjelaskan Firmware (istilah baru)", async () => {
    const klien = await import("../client/src/viewModels/libC08");
    const server = await import("../server/src/lib/libS16");
    expect(klien.glosariumView().kataSemua).toContain("Firmware");
    expect(server.glosariumView().kataSemua).toContain("Firmware");
  });
});

describe("D185-G Bagian 3(a) — form Pengaturan profil_perangkat (DOM)", () => {
  test("default kosong; isi kedua field lalu simpan -> hanya perubahan profil yang terkirim", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(null), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    expect(container.textContent).toContain("Perangkat (jam)");
    const nama = container.querySelector(`input[aria-label="Nama jam, tipe atau model"]`) as unknown as HTMLInputElement;
    const firmware = container.querySelector(`input[aria-label="Versi firmware jam"]`) as unknown as HTMLInputElement;
    expect(nama).toBeTruthy();
    expect(firmware).toBeTruthy();
    expect(nama.value).toBe("");
    expect(firmware.value).toBe("");
    isiIsian(container, "Nama jam, tipe atau model", "Forerunner 965");
    isiIsian(container, "Versi firmware jam", "21.19");
    await new Promise((r) => setTimeout(r, 60));
    const tombol = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
    expect(tombol).toBeTruthy();
    klik(tombol!);
    await new Promise((r) => setTimeout(r, 200));
    expect(panggilanSave.length).toBe(1);
    const payload = panggilanSave[0] as { changes: unknown; expectedVersion: number };
    expect(payload.expectedVersion).toBe(9);
    expect(payload.changes).toEqual({ profil_perangkat: { nama_perangkat: "Forerunner 965", versi_firmware: "21.19" } });
    root.unmount();
  });

  test("nilai tersimpan tampil terisi; mengosongkan keduanya -> terkirim null (hapus catatan)", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan({ nama_perangkat: "Forerunner 965", versi_firmware: "21.19" }), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    const nama = container.querySelector(`input[aria-label="Nama jam, tipe atau model"]`) as unknown as HTMLInputElement;
    const firmware = container.querySelector(`input[aria-label="Versi firmware jam"]`) as unknown as HTMLInputElement;
    expect(nama.value).toBe("Forerunner 965");
    expect(firmware.value).toBe("21.19");
    isiIsian(container, "Nama jam, tipe atau model", "");
    isiIsian(container, "Versi firmware jam", "");
    await new Promise((r) => setTimeout(r, 60));
    const tombol = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
    expect(tombol).toBeTruthy();
    klik(tombol!);
    await new Promise((r) => setTimeout(r, 200));
    expect(panggilanSave.length).toBe(1);
    expect((panggilanSave[0] as { changes: unknown }).changes).toEqual({
      profil_perangkat: { nama_perangkat: null, versi_firmware: null },
    });
    root.unmount();
  });

  test("field profil tidak disentuh -> tidak ikut terkirim; simpan pengaturan lain tidak terblokir", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(null), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    isiIsian(container, "HR maks pribadi dalam bpm, boleh kosong", "190");
    await new Promise((r) => setTimeout(r, 60));
    const tombol = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
    expect(tombol).toBeTruthy();
    klik(tombol!);
    await new Promise((r) => setTimeout(r, 200));
    expect(panggilanSave.length).toBe(1);
    const changes = (panggilanSave[0] as { changes: Record<string, unknown> }).changes;
    expect(changes).toEqual({ pribadi: { hrMaks: 190 } });
    expect("profil_perangkat" in changes).toBe(false);
    root.unmount();
  });
});
