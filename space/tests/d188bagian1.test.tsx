// Tes D188-G Bagian 1 (F-2) — flattenSettingsChanges mengunci petik JSON.
// F-2 (perangkap petikan firmware di jalur simpan live): string dikirim
// tanpa petik ("29.52") sehingga _parse_value config_store.py menafsirnya
// lewat json.loads menjadi angka desimal dan validator menolaknya
// (exit 3); "29.50" tanpa petik bahkan kehilangan nol akhirnya ("29.5").
// Perbaikan jalur sempit (disetujui user): flattenSettingsChanges kini
// membungkus SETIAP string dengan JSON.stringify — _parse_value di Python
// TIDAK diubah ronde ini. Tes ini adalah pengawal mesin F-2, ditambah
// Lintasan Mode Pengguna jalur simpan firmware (desktop + HP 390px).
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

function configTiruan(version: number, profil: { nama_perangkat: string | null; versi_firmware: string | null } | null, hrMaks = 195) {
  return {
    version, updatedAt: "2026-12-05T20:16:53+07:00", source: "pengaturan", reason: "fixture uji D188-G",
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
let mockSavePerilaku: "sukses" | "konflik" = "sukses";
const panggilanSave: unknown[] = [];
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
      return {
        ok: true,
        request: {
          id: "set-uji", kind: "set", changes: (payload as { changes: unknown }).changes, setArgs: [],
          expectedVersion: (payload as { expectedVersion: number }).expectedVersion, source: "pengaturan", status: "diterapkan",
          message: "Tersimpan — pengaturan kini versi v12.",
          createdAt: "2026-12-05T09:00:00.000Z", updatedAt: "2026-12-05T09:00:00.000Z",
        },
        versionBaru: 12,
      };
    },
    refreshFromGarmin: async () => ({}),
    resetSettings: async () => ({ ok: true, request: null }),
  },
}));

const settingsRequestTiruan = {
  id: "set-0", kind: "set", changes: null, setArgs: [], expectedVersion: 11,
  source: "pengaturan", status: "diterapkan", message: null,
  createdAt: "2026-12-05T12:00:00.000Z", updatedAt: "2026-12-05T12:00:00.000Z",
};

async function renderKe(node: unknown, lebarPx: number | null = null) {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } } });
  const container = document.createElement("div");
  if (lebarPx != null) container.setAttribute("style", `width:${lebarPx}px`);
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

// Cermin _parse_value (config_store_bagian_02.py, TIDAK diubah ronde ini):
// json.loads atas nilai, jatuh ke string mentah bila bukan JSON sah.
// Di sini JSON.parse memainkan peran json.loads yang sama persis.
function parseNilaiCli(arg: string): unknown {
  const nilai = arg.slice(arg.indexOf("=") + 1).trim();
  try {
    return JSON.parse(nilai);
  } catch {
    return nilai;
  }
}

describe("D188-G Bagian 1 — flattenSettingsChanges mengunci petik JSON (F-2)", () => {
  test("firmware '29.52' terkirim sebagai literal string JSON berpetik", async () => {
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    expect(flattenSettingsChanges({ profil_perangkat: { nama_perangkat: "Garmin Forerunner 965", versi_firmware: "29.52" } })).toEqual([
      "profil_perangkat.nama_perangkat=\"Garmin Forerunner 965\"",
      "profil_perangkat.versi_firmware=\"29.52\"",
    ]);
  });

  test("firmware '29.50' tetap '29.50' — nol di belakang titik tidak hilang", async () => {
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    const args = flattenSettingsChanges({ profil_perangkat: { versi_firmware: "29.50" } });
    expect(args).toEqual(["profil_perangkat.versi_firmware=\"29.50\""]);
    // Bukan "29.5": cermin json.loads mengembalikan string persis.
    expect(parseNilaiCli(args[0])).toBe("29.50");
    expect(typeof parseNilaiCli(args[0])).toBe("string");
  });

  test("string biasa lain dikutip; angka/boolean/null tidak rusak", async () => {
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    expect(flattenSettingsChanges({
      pribadi: { hrMaks: 195 },
      kelengkapan: { siang_standar_jam: 7.5 },
      kesegaran: { hijauJam: 8 },
      keyExpiryDate: "2028-01-15",
    })).toEqual([
      "kelengkapan.siang_standar_jam=7.5",
      "kesegaran.hijauJam=8",
      "keyExpiryDate=\"2028-01-15\"",
      "pribadi.hrMaks=195",
    ]);
    // Boolean + null + kosong: bentuk lama dipertahankan.
    expect(flattenSettingsChanges({ profil_perangkat: { nama_perangkat: null, versi_firmware: null } })).toEqual([
      "profil_perangkat.nama_perangkat=null",
      "profil_perangkat.versi_firmware=null",
    ]);
    expect(flattenSettingsChanges(null)).toEqual([]);
    expect(flattenSettingsChanges({ pribadi: { hrMaks: undefined } } as never)).toEqual([]);
  });

  test("karakter khusus pada string lolos JSON.stringify dan pulang-pergi utuh", async () => {
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    const nama = "Jam \"Garmin\" \\ 965";
    const args = flattenSettingsChanges({ profil_perangkat: { nama_perangkat: nama } });
    expect(args).toEqual([`profil_perangkat.nama_perangkat=${JSON.stringify(nama)}`]);
    expect(parseNilaiCli(args[0])).toBe(nama);
  });

  test("cermin _parse_value: tiap argumen sampai ke CLI dengan tipe yang benar", async () => {
    const { flattenSettingsChanges } = await import("../server/src/lib/libS01");
    const args = flattenSettingsChanges({
      profil_perangkat: { nama_perangkat: "Garmin Forerunner 965", versi_firmware: "29.52" },
      pribadi: { hrMaks: 195 },
      kelengkapan: { siang_standar_jam: 7.5 },
    });
    const hasil = new Map(args.map((a) => [a.slice(0, a.indexOf("=")), parseNilaiCli(a)]));
    expect(hasil.get("profil_perangkat.nama_perangkat")).toBe("Garmin Forerunner 965");
    expect(hasil.get("profil_perangkat.versi_firmware")).toBe("29.52");
    expect(typeof hasil.get("profil_perangkat.versi_firmware")).toBe("string");
    expect(hasil.get("pribadi.hrMaks")).toBe(195);
    expect(typeof hasil.get("pribadi.hrMaks")).toBe("number");
    expect(hasil.get("kelengkapan.siang_standar_jam")).toBe(7.5);
  });

  test("prepareSettingsCliPlan meneruskan argumen berpetik apa adanya", async () => {
    const { prepareSettingsCliPlan } = await import("../server/src/lib/libS01");
    const plan = prepareSettingsCliPlan(
      { kind: "set", changes: { profil_perangkat: { versi_firmware: "29.52" }, pribadi: { hrMaks: 185 } }, expectedVersion: 11 },
      11,
    );
    expect(plan.setArgs).toEqual(["pribadi.hrMaks=185", "profil_perangkat.versi_firmware=\"29.52\""]);
    expect(plan.stale).toBe(false);
  });

  test("validasiSetArgs menerima argumen berpetik; menolak nilai berpetik > 200 karakter", async () => {
    const { validasiSetArgs } = await import("../server/src/lib/libS29");
    expect(validasiSetArgs(["profil_perangkat.versi_firmware=\"29.52\""]).ok).toBe(true);
    expect(validasiSetArgs(["profil_perangkat.nama_perangkat=\"Garmin Forerunner 965\""]).ok).toBe(true);
    expect(validasiSetArgs(["profil_perangkat.nama_perangkat=\"" + "x".repeat(201) + "\""]).ok).toBe(false);
  });
});

describe("D188-G Bagian 1 — Lintasan Mode Pengguna jalur simpan firmware (DOM)", () => {
  test("390px: buka Pengaturan -> firmware '29.52' tampil -> ubah ke '29.50' -> simpan -> 'Tersimpan v12', tanpa penolakan", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "sukses";
    panggilanSave.length = 0;
    panggilanAktual.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, PROFIL_V11), settingsRequest: settingsRequestTiruan, baselines: null } as never),
      390,
    );
    // 1. Saya membuka Pengaturan: nilai tersimpan muncul lagi di form.
    expect(panggilanAktual.length).toBeGreaterThan(0);
    expect(nilaiIsian(container, "Versi firmware jam")).toBe("29.52");
    expect(nilaiIsian(container, "Nama jam, tipe atau model")).toBe("Garmin Forerunner 965");
    // 2. Saya mengubah firmware menjadi 29.50 lalu menekan Simpan.
    isiIsian(container, "Versi firmware jam", "29.50");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    expect(panggilanSave.length).toBe(1);
    const payload = panggilanSave[0] as { changes: unknown; expectedVersion: number };
    expect(payload.expectedVersion).toBe(11);
    expect(payload.changes).toEqual({ profil_perangkat: { versi_firmware: "29.50" } });
    // 3. Saya melihat konfirmasi tersimpan — bukan penolakan.
    // (Frasa "tidak ada yang disimpan diam-diam" di paragraf pengantar
    // adalah jaminan produk, bukan penolakan — jadi tidak diasersi di sini.)
    const teks = container.textContent ?? "";
    expect(teks).toContain("Tersimpan");
    expect(teks).toContain("v12");
    expect(teks).not.toContain("Perubahan belum tersimpan");
    // 4. Target sentuh + lebar: tombol simpan dan isian >= 44px, tanpa lebar tetap > 390px.
    const tombolSimpan = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
    expect(tombolSimpan?.className).toContain("min-h-[44px]");
    const inputFirmware = container.querySelector('input[aria-label="Versi firmware jam"]');
    expect(inputFirmware?.className).toContain("min-h-[44px]");
    const lebarTetap = [...container.querySelectorAll("*")].filter((el) => /min-w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]|w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]/.test(el.className));
    expect(lebarTetap.length).toBe(0);
    root.unmount();
  });

  test("desktop 1280px: sesudah simpan, buka ulang -> firmware '29.50' tampil lagi (pulang-pergi form via getConfigAktual)", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    // Keadaan sesudah simpan sukses: config aktual kini v12 berisi 29.50.
    mockAktualConfig = { ok: true, version: 12, config: configTiruan(12, { nama_perangkat: "Garmin Forerunner 965", versi_firmware: "29.50" }) };
    mockSavePerilaku = "sukses";
    panggilanAktual.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, PROFIL_V11), settingsRequest: settingsRequestTiruan, baselines: null } as never),
      1280,
    );
    expect(panggilanAktual.length).toBeGreaterThan(0);
    expect(nilaiIsian(container, "Versi firmware jam")).toBe("29.50");
    expect(nilaiIsian(container, "Nama jam, tipe atau model")).toBe("Garmin Forerunner 965");
    // Form masih asli (belum diubah): tombol Simpan memang TIDAK tampil —
    // perilaku yang dimaksud (hanya tampil saat ada perubahan).
    const tombolSimpan = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Simpan Perubahan"));
    expect(tombolSimpan).toBeUndefined();
    root.unmount();
  });

  test("390px: simpan '29.50' yang ditolak konflik TIDAK diklaim 'Tersimpan'; banner terlihat", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    mockAktualConfig = null;
    mockSavePerilaku = "konflik";
    panggilanSave.length = 0;
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(11, PROFIL_V11), settingsRequest: settingsRequestTiruan, baselines: null } as never),
      390,
    );
    isiIsian(container, "Versi firmware jam", "29.50");
    await new Promise((r) => setTimeout(r, 60));
    await klikSimpan(container);
    expect(panggilanSave.length).toBe(1);
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Tersimpan");
    expect(teks).toContain("Perubahan belum tersimpan");
    expect(teks).toContain("tidak ada yang disimpan");
    const tombolMuat = [...container.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Muat ulang versi terbaru pengaturan");
    expect(tombolMuat).toBeTruthy();
    expect(tombolMuat?.className).toContain("min-h-[44px]");
    root.unmount();
  });
});
