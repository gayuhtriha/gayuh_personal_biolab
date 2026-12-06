// Tes D189-G Bagian 3b (sisi server) + 3c (Frontend QA) — happy-dom:
// (3b) snapshotFileShape selaras skema v10/62 kunci: snapshot v10
//      dengan blok petaPanasDetakJam LOLOS bentuk server dengan blok
//      utuh; snapshot v9 (61 kunci, tanpa blok) tetap sah dengan
//      blok absen jujur; blok rusak terbaca null tanpa menggagalkan
//      snapshot (pola lenient blok lain).
//      D189-G penutup (Bagian 3b, preseden pin AG68): snapshot hidup
//      kini v10/62 sesudah sinkron #87, jadi fikstur v9 di tes kedua
//      DITURUNKAN dari snapshot hidup v10 (blok dihapus + versi 9),
//      bukan lagi dibaca mentah sebagai v9 — kekuatan asersi sama.
// (3c) Kartu Peta Panas Ritme Hari: (a) tampil TERBUKA di halaman
//      pertama DashboardTab dan TIDAK di dalam laci mana pun;
//      (b) tombol lensa mengganti matriks + sorotan mengikuti lensa;
//      (c) ketuk sel menampilkan baris bacaan presisi yang benar atas
//      fikstur; (d) komponen baru 0 impor Recharts/d3/victory.
// Fikstur matriks memakai angka NYATA hasil modul pipeline atas data
// hidup (MSG-GBG-20261206-001): Selasa jam 01 = 53,0 (120 rekaman),
// Selasa jam 20 = 121,5 (96), total 15.264 (30 hari); Selasa jam 01 =
// 55,0 (240), Minggu jam 08 = 125,0 (227), total 34.924 (seluruh).
import { beforeAll, describe, expect, mock, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
  // happy-dom tidak menyediakan ResizeObserver; grafik langkah lama
  // (Recharts, dimuat malas di DashboardContentA) membutuhkannya saat
  // dirender penuh di tes (a). Shim kosong khusus lingkungan tes —
  // bukan bagian dari perilaku yang diuji ronde ini.
  if (typeof g["ResizeObserver"] === "undefined") {
    g["ResizeObserver"] = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

mock.module("../client/src/api", () => ({
  api: {
    getLaporanPdfUnduhan: async () => ({ tersedia: true, tanggalTeks: "6 Des 2026", catatan: null, berkas: [] }),
  },
}));

function matriks(isi: Record<string, number>): (number | null)[][] {
  const m: (number | null)[][] = Array.from({ length: 7 }, () => Array(24).fill(null));
  for (const [k, v] of Object.entries(isi)) {
    const [h, j] = k.split(",").map(Number);
    m[h as number]![j as number] = v;
  }
  return m;
}
function matriksN(isi: Record<string, number>): number[][] {
  const m: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const [k, v] of Object.entries(isi)) {
    const [h, j] = k.split(",").map(Number);
    m[h as number]![j as number] = v;
  }
  return m;
}

const BLOK_UJI = {
  lensa30Hari: {
    jendelaDari: "2026-11-06",
    jendelaSampai: "2026-12-05",
    medianBpm: matriks({ "1,1": 53.0, "1,20": 121.5, "0,7": 88.4 }),
    jumlahSampel: matriksN({ "1,1": 120, "1,20": 96, "0,7": 50 }),
    ringkasan: {
      totalTitik: 15264,
      slotTenang: { hari: "Selasa", jam: 1, medianBpm: 53.0 },
      slotAktif: { hari: "Selasa", jam: 20, medianBpm: 121.5 },
    },
  },
  lensaSeluruhRiwayat: {
    medianBpm: matriks({ "1,1": 55.0, "6,8": 125.0, "0,7": 91.2 }),
    jumlahSampel: matriksN({ "1,1": 240, "6,8": 227, "0,7": 210 }),
    ringkasan: {
      totalTitik: 34924,
      slotTenang: { hari: "Selasa", jam: 1, medianBpm: 55.0 },
      slotAktif: { hari: "Minggu", jam: 8, medianBpm: 125.0 },
    },
  },
  ambangSkalaBpm: [40, 75, 110],
};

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
  return { React, container, root };
}

function klik(el: Element) {
  el.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

describe("D189-G Bagian 3b — snapshotFileShape skema v10 (server)", () => {
  test("snapshot v10 (62 kunci) lolos bentuk server; blok petaPanasDetakJam terbaca UTUH", async () => {
    const { snapshotFileShape } = await import("../server/src/lib/libS24");
    const snapHidup = JSON.parse(readFileSync(join(homedir(), "workspace", "garmin_base_graph", "snapshot.json"), "utf8")) as Record<string, unknown>;
    const v10 = { ...snapHidup, schemaVersion: 10, petaPanasDetakJam: BLOK_UJI };
    expect(Object.keys(v10).length).toBe(62);
    const parsed = snapshotFileShape.safeParse(v10);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.schemaVersion).toBe(10);
      const blok = parsed.data.petaPanasDetakJam;
      expect(blok).not.toBeNull();
      expect(blok?.ambangSkalaBpm).toEqual([40, 75, 110]);
      expect(blok?.lensa30Hari?.jendelaDari).toBe("2026-11-06");
      expect(blok?.lensa30Hari?.jendelaSampai).toBe("2026-12-05");
      expect(blok?.lensa30Hari?.medianBpm?.[1]?.[20]).toBe(121.5);
      expect(blok?.lensa30Hari?.jumlahSampel?.[1]?.[20]).toBe(96);
      expect(blok?.lensa30Hari?.ringkasan?.totalTitik).toBe(15264);
      expect(blok?.lensaSeluruhRiwayat?.ringkasan?.slotAktif).toEqual({ hari: "Minggu", jam: 8, medianBpm: 125.0 });
    }
    // Berkas acuan uji v10 resmi ronde ini (bila masih ada di scratch):
    // jalur muat yang sama WAJIB meloloskannya apa adanya.
    const berkasUji = join(homedir(), "workspace", "d189_scratch", "snapshot_uji", "snapshot_v10_uji.json");
    if (existsSync(berkasUji)) {
      const uji = JSON.parse(readFileSync(berkasUji, "utf8")) as Record<string, unknown>;
      expect(Object.keys(uji).length).toBe(62);
      const pUji = snapshotFileShape.safeParse(uji);
      expect(pUji.success).toBe(true);
      if (pUji.success) {
        expect(pUji.data.schemaVersion).toBe(10);
        expect(pUji.data.petaPanasDetakJam?.lensa30Hari?.ringkasan?.totalTitik).toBe(15264);
      }
    }
  });

  test("snapshot v9 (61 kunci, tanpa blok) tetap SAH — blok terbaca absen, bukan gagal", async () => {
    const { snapshotFileShape } = await import("../server/src/lib/libS24");
    const snapHidup = JSON.parse(readFileSync(join(homedir(), "workspace", "garmin_base_graph", "snapshot.json"), "utf8")) as Record<string, unknown>;
    // D189-G penutup: snapshot hidup kini v10/62 (sinkron #87) — fikstur
    // v9 diturunkan darinya (blok peta panas dihapus, versi diturunkan).
    expect(Object.keys(snapHidup).length).toBe(62);
    expect(snapHidup.schemaVersion).toBe(10);
    const { petaPanasDetakJam: _blokV10, ...sisaV9 } = snapHidup;
    const snapV9 = { ...sisaV9, schemaVersion: 9 } as Record<string, unknown>;
    expect(Object.keys(snapV9).length).toBe(61);
    expect(snapV9.schemaVersion).toBe(9);
    const parsed = snapshotFileShape.safeParse(snapV9);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      // undefined = payload tidak membawa blok -> jalur persist TIDAK
      // menimpa simpanan; dashboard membaca null -> kartu menampilkan
      // keadaan kosong yang jujur (dibuktikan tes 3c di bawah).
      expect(parsed.data.petaPanasDetakJam).toBeUndefined();
    }
  });

  test("blok v10 RUSAK terbaca null tanpa menggagalkan seluruh snapshot (pola lenient)", async () => {
    const { snapshotFileShape } = await import("../server/src/lib/libS24");
    const snapHidup = JSON.parse(readFileSync(join(homedir(), "workspace", "garmin_base_graph", "snapshot.json"), "utf8")) as Record<string, unknown>;
    const rusak = { ...snapHidup, schemaVersion: 10, petaPanasDetakJam: { lensa30Hari: 42 } };
    const parsed = snapshotFileShape.safeParse(rusak);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.petaPanasDetakJam).toBeNull();
  });
});

describe("D189-G Bagian 3c — Kartu Peta Panas Ritme Hari (DOM)", () => {
  test("(i)+(iv) judul mandat, tombol lensa >= 44px, label jendela dari data, sorotan lensa 30 hari", async () => {
    const React = await import("react");
    const { KartuPetaPanasDetak } = await import("../client/src/components/KartuPetaPanasDetak");
    const { container, root } = await renderKe(React.createElement(KartuPetaPanasDetak, { block: BLOK_UJI as never }));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Peta Panas Ritme Hari: Detak Jantungmu per Jam");
    expect(teks).toContain("30 hari lengkap terakhir: 6 Nov – 5 Des 2026");
    expect(teks).toContain("berdasarkan 15.264 rekaman detak");
    expect(teks).toContain("Paling tenang: Selasa pukul 01.00 — nilai tengah 53 bpm");
    expect(teks).toContain("Paling aktif: Selasa pukul 20.00 — nilai tengah 122 bpm");
    const tombol30 = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "30 Hari");
    const tombolSeluruh = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Seluruh Riwayat");
    expect(tombol30).toBeTruthy();
    expect(tombolSeluruh).toBeTruthy();
    expect(tombol30!.className).toContain("min-h-[44px]");
    expect(tombolSeluruh!.className).toContain("min-h-[44px]");
    expect(tombol30!.getAttribute("aria-pressed")).toBe("true");
    // Matriks 7 x 24 = 168 sel ketuk.
    expect(container.querySelectorAll("[data-testid^='sel-peta-']").length).toBe(168);
    root.unmount();
  });

  test("(ii) skala warna selaras ambang 40/75/110; sel kosong tampil netral & jelas beda dari sel rendah", async () => {
    const React = await import("react");
    const { KartuPetaPanasDetak, warnaSelPetaPanas } = await import("../client/src/components/KartuPetaPanasDetak");
    // Fungsi warna murni: titik ambang persis skala PDF modul pipeline.
    expect(warnaSelPetaPanas(40, [40, 75, 110])).toBe("rgb(219, 234, 254)");
    expect(warnaSelPetaPanas(75, [40, 75, 110])).toBe("rgb(37, 99, 235)");
    expect(warnaSelPetaPanas(110, [40, 75, 110])).toBe("rgb(220, 38, 38)");
    expect(warnaSelPetaPanas(130, [40, 75, 110])).toBe("rgb(220, 38, 38)");
    const { container, root } = await renderKe(React.createElement(KartuPetaPanasDetak, { block: BLOK_UJI as never }));
    const selAktif = container.querySelector("[data-testid='sel-peta-1-20']") as unknown as HTMLElement;
    const selTenang = container.querySelector("[data-testid='sel-peta-1-1']") as unknown as HTMLElement;
    const selKosong = container.querySelector("[data-testid='sel-peta-2-3']") as unknown as HTMLElement;
    expect(selAktif.style.backgroundColor).toBe("rgb(220, 38, 38)");
    // 53 bpm: interpolasi biru muda -> biru (bukan warna netral kosong).
    expect(selTenang.style.backgroundColor).not.toBe("rgb(220, 38, 38)");
    expect(selTenang.style.backgroundColor).toMatch(/^rgb\(/);
    // Sel tanpa sampel: latar netral permukaan (bukan rgb skala panas).
    expect(selKosong.style.backgroundColor).not.toMatch(/^rgb\(/);
    expect(selKosong.getAttribute("aria-label")).toContain("belum ada rekaman");
    // Legenda menyebut ketiga ambang + keadaan kosong (makna tidak
    // dibawa warna saja).
    const teks = container.textContent ?? "";
    expect(teks).toContain("40 bpm · tenang");
    expect(teks).toContain("75 bpm · biasa");
    expect(teks).toContain("110 bpm ke atas · tinggi");
    expect(teks).toContain("belum ada rekaman");
    root.unmount();
  });

  test("(b) tombol lensa mengganti matriks + sorotan mengikuti lensa", async () => {
    const React = await import("react");
    const { KartuPetaPanasDetak } = await import("../client/src/components/KartuPetaPanasDetak");
    const { container, root } = await renderKe(React.createElement(KartuPetaPanasDetak, { block: BLOK_UJI as never }));
    const selSenin7 = () => container.querySelector("[data-testid='sel-peta-0-7']");
    expect(selSenin7()?.getAttribute("aria-label")).toContain("nilai tengah 88 bpm");
    const tombolSeluruh = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Seluruh Riwayat");
    klik(tombolSeluruh!);
    await new Promise((r) => setTimeout(r, 80));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Seluruh rekaman detak yang tersimpan");
    expect(teks).toContain("berdasarkan 34.924 rekaman detak");
    expect(teks).toContain("Paling tenang: Selasa pukul 01.00 — nilai tengah 55 bpm");
    expect(teks).toContain("Paling aktif: Minggu pukul 08.00 — nilai tengah 125 bpm");
    expect(teks).not.toContain("Paling aktif: Selasa pukul 20.00");
    expect(selSenin7()?.getAttribute("aria-label")).toContain("nilai tengah 91 bpm");
    expect(tombolSeluruh!.getAttribute("aria-pressed")).toBe("true");
    root.unmount();
  });

  test("(c) ketuk sel menampilkan baris bacaan presisi; sel kosong jujur belum ada rekaman", async () => {
    const React = await import("react");
    const { KartuPetaPanasDetak } = await import("../client/src/components/KartuPetaPanasDetak");
    const { container, root } = await renderKe(React.createElement(KartuPetaPanasDetak, { block: BLOK_UJI as never }));
    const bacaan = () => container.querySelector('[aria-label="Bacaan kotak yang dipilih"]')?.textContent ?? "";
    expect(bacaan()).toContain("Ketuk salah satu kotak jam");
    klik(container.querySelector("[data-testid='sel-peta-1-20']")!);
    await new Promise((r) => setTimeout(r, 80));
    expect(bacaan()).toBe("Selasa pukul 20.00-20.59 · Nilai tengah 122 bpm · 96 rekaman");
    klik(container.querySelector("[data-testid='sel-peta-1-1']")!);
    await new Promise((r) => setTimeout(r, 80));
    expect(bacaan()).toBe("Selasa pukul 01.00-01.59 · Nilai tengah 53 bpm · 120 rekaman");
    klik(container.querySelector("[data-testid='sel-peta-2-3']")!);
    await new Promise((r) => setTimeout(r, 80));
    expect(bacaan()).toBe("Rabu pukul 03.00-03.59 · belum ada rekaman pada jam ini");
    root.unmount();
  });

  test("keadaan tanpa blok (snapshot v9): penjelasan jujur, TANPA matriks & tanpa angka karangan", async () => {
    const React = await import("react");
    const { KartuPetaPanasDetak } = await import("../client/src/components/KartuPetaPanasDetak");
    const { container, root } = await renderKe(React.createElement(KartuPetaPanasDetak, { block: null }));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Peta Panas Ritme Hari: Detak Jantungmu per Jam");
    expect(teks).toContain("belum bisa ditampilkan");
    expect(teks).toContain("rekaman detakmu tidak hilang");
    expect(container.querySelectorAll("[data-testid^='sel-peta-']").length).toBe(0);
    expect(teks).not.toContain("Nilai tengah");
    expect(teks).not.toContain("Paling tenang");
    root.unmount();
  });

  test("(a) kartu tampil TERBUKA di halaman pertama DashboardTab dan TIDAK berada di dalam laci", async () => {
    const React = await import("react");
    const { DashboardContentA } = await import("../client/src/tabs/libC37");
    const today = {
      date: "2026-12-05", steps: 8123, stepGoal: 10000, distanceMeters: 5600,
      caloriesTotal: 2100, caloriesActive: 300, caloriesResting: 1800, floorsAscended: 4,
      intensityModerate: 12, intensityVigorous: 6, completeness: null, respirasiTidur: null,
    };
    const data = {
      todayCard: { title: "Hari Ini", partialLabel: null, note: null },
      ambientStrain: null, activityDetails: {}, bebanLatihan: null, pelatihTidur: null,
      polaWawasan: null, pitaHrv: null, hrMalam: null, kerataanMinggu: null,
      petaPanasDetakJam: BLOK_UJI,
    };
    const s = {
      activeTab: "dashboard", setActiveTab: () => {}, setSelectedId: () => {}, trenRange: "14H",
      data, today, todayActs: [], glance: null,
      completenessByTick: new Map(), dotsByTick: new Map(), lifeMarkersByTick: new Map(),
      trenDays: [], avgSteps: null, trenStats: { footerLangkah: "footer uji" },
      trenLabel: (l: unknown) => String(l), todayStrClient: "2026-12-06", dashConfig: null,
      stepPct: 81, ringR: 52, ringC: 2 * Math.PI * 52,
    };
    const { container, root } = await renderKe(React.createElement(DashboardContentA, { s: s as never }));
    const kartu = container.querySelector('section[aria-label="Peta Panas Ritme Hari: Detak Jantungmu per Jam"]');
    expect(kartu).toBeTruthy();
    // TERBUKA: matriks + petunjuk ketuk sudah terbaca TANPA klik apa pun.
    expect(kartu!.textContent).toContain("Ketuk salah satu kotak jam untuk melihat angka pastinya.");
    expect(kartu!.querySelectorAll("[data-testid^='sel-peta-']").length).toBe(168);
    // TIDAK di dalam laci: tidak ada leluhur yang merupakan laci/kotak lipat.
    let leluhur: Element | null = kartu!.parentElement;
    const labelLeluhur: string[] = [];
    while (leluhur && leluhur !== container) {
      labelLeluhur.push(leluhur.getAttribute("aria-label") ?? "");
      leluhur = leluhur.parentElement;
    }
    for (const l of labelLeluhur) {
      expect(l).not.toContain("Kondisi Normal");
      expect(l).not.toContain("Tahap Kalibrasi");
      expect(l).not.toContain("Sinyal aktif");
    }
    // Urutan DOM: sesudah seksi Ringkasan Hari Ini, sebelum laci pertama.
    const sections = [...container.querySelectorAll("section")];
    const idxKartu = sections.indexOf(kartu as never);
    const idxRingkasan = sections.findIndex((x) => x.getAttribute("aria-label") === "Hari Ini");
    const idxLaci = sections.findIndex((x) => {
      const l = x.getAttribute("aria-label") ?? "";
      return l.includes("Kondisi Normal") || l.includes("Tahap Kalibrasi");
    });
    expect(idxRingkasan).toBeGreaterThanOrEqual(0);
    expect(idxKartu).toBeGreaterThan(idxRingkasan);
    if (idxLaci >= 0) expect(idxKartu).toBeLessThan(idxLaci);
    // Judul laci yang tampil TIDAK menyebut kartu ini.
    for (const x of sections) {
      const l = x.getAttribute("aria-label") ?? "";
      if (l.includes("Kondisi Normal") || l.includes("Tahap Kalibrasi")) expect(l).not.toContain("Peta Panas");
    }
    // Bukti struktur sumber: tepat satu pemakaian, berdiri sendiri
    // sesudah seksi ringkasan dan sebelum pemakaian laci pertama.
    const src = readFileSync(join(import.meta.dir, "../client/src/tabs/libC37.tsx"), "utf8");
    expect((src.match(/<KartuPetaPanasDetak/g) ?? []).length).toBe(1);
    expect(src.indexOf("<KartuPetaPanasDetak")).toBeGreaterThan(src.indexOf("aria-label={data.todayCard.title}"));
    expect(src.indexOf("<KartuPetaPanasDetak")).toBeLessThan(src.indexOf("<LaciKartuTenang"));
    root.unmount();
  });

  test("(d) penjaga sumber: komponen baru 0 impor Recharts/d3/victory + batas baris", () => {
    const ROOT = join(import.meta.dir, "..");
    const baca = (p: string) => readFileSync(join(ROOT, p), "utf8");
    const komp = baca("client/src/components/KartuPetaPanasDetak.tsx");
    for (const baris of komp.split("\n")) {
      if (/^\s*import\b/.test(baris)) {
        expect(baris.toLowerCase()).not.toContain("recharts");
        expect(baris.toLowerCase()).not.toContain("d3");
        expect(baris.toLowerCase()).not.toContain("victory");
      }
    }
    expect(komp).not.toMatch(/from\s+["'](recharts|d3|victory)/);
    expect(komp.split("\n").length).toBeLessThanOrEqual(350);
    expect(baca("client/src/tabs/libC37.tsx").split("\n").length).toBeLessThanOrEqual(500);
    // 0 emoji + 0 onclick inline pada berkas baru/berubah sisi klien.
    for (const isi of [komp, baca("client/src/tabs/libC37.tsx")]) {
      expect(isi).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      expect(isi).not.toContain("onclick=");
    }
  });
});
