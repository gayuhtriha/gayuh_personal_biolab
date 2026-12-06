// Tes WP-9 (D179-G) happy-dom: kartu plugin FP-01..FP-07 dari
// viewModels/pluginsView + components/PluginCards, interaksi
// matriks simulator 3x3, alur panel uji N=1 dengan lapisan
// aksi MOCK (tanpa menyentuh data hidup), dan cek struktural
// tata letak 390px. Catatan jujur: happy-dom tidak punya mesin
// tata letak — bukti 390px di sini bersifat struktural (tidak
// ada lebar tetap > 390px; target sentuh >= 44px terpasang),
// bukan pengukuran piksel nyata.
import { beforeAll, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
});

const BLOK_LENGKAP: Record<string, unknown> = {
  keteraturanSirkadian: {
    moduleId: "FP-01-sirkadian-sri", status: "aktif", attentionLevel: "pantau",
    ringkasan1Baris: "Keteraturan tidurmu cukup baik.",
    data: { sri14Hari: 82.7, sri28Hari: 80.1, titikTengahTidurTeks: "03:44", socialJetlagMenit: 6.3, jumlahPasangan14Hari: 13 },
  },
  kecerdasanIntermiten: {
    moduleId: "FP-02-olahraga-intermiten", status: "aktif", attentionLevel: "tenang",
    ringkasan1Baris: "Pemulihan sesudah tenis terakhir tercatat.",
    data: { sesiTerakhir: { nama: "Tennis", lagPendinginanJam: 26.52, hrr: 9 }, ringkasanJendela: { medianLagPendinginanJam: 20.1, jumlahSesiRelevan: 5 } },
  },
  efisiensiTermalAqi: {
    moduleId: "FP-03-efisiensi-termal-aqi", status: "aktif", attentionLevel: "tenang",
    ringkasan1Baris: "Panas cukup memengaruhi sesi terakhirmu.",
    data: { statusKoreksi: "aktif_penuh", sesiTerakhir: { heatIndexC: 38.2, efTerkoreksiCuaca: 0.92, penaltiRelatifPersen: 8.1, cuaca: { pm25: 55 } }, jumlahSesiLuarRuang: 9 },
  },
  simulatorKeputusan: {
    moduleId: "FP-04-simulator-keputusan", status: "aktif", attentionLevel: "tenang",
    ringkasan1Baris: "Simulator siap dipakai.",
    data: {
      labelWajib: "Simulasi persamaan deterministik, bukan ramalan",
      pilihanBeban: [
        { kunci: "istirahat", label: "Istirahat", trimp: 0 },
        { kunci: "sedang", label: "Sedang", trimp: 60 },
        { kunci: "berat", label: "Berat", trimp: 120 },
      ],
      skenarioTidurJam: [6.0, 7.5, 8.5],
      matriks: [
        { beban: "istirahat", tidurMalamIniJam: 6.0, tsbBesok: -4.5, acwrEwmaBesok: 0.82, batasKesiapanBesok: 41.0, zonaKesiapanBesok: "rendah" },
        { beban: "istirahat", tidurMalamIniJam: 7.5, tsbBesok: -2.0, acwrEwmaBesok: 0.82, batasKesiapanBesok: 48.0, zonaKesiapanBesok: "sedang" },
        { beban: "istirahat", tidurMalamIniJam: 8.5, tsbBesok: -0.5, acwrEwmaBesok: 0.82, batasKesiapanBesok: 52.0, zonaKesiapanBesok: "sedang" },
        { beban: "sedang", tidurMalamIniJam: 6.0, tsbBesok: 1.5, acwrEwmaBesok: 0.95, batasKesiapanBesok: 55.0, zonaKesiapanBesok: "sedang" },
        { beban: "sedang", tidurMalamIniJam: 7.5, tsbBesok: 4.0, acwrEwmaBesok: 0.95, batasKesiapanBesok: 61.0, zonaKesiapanBesok: "baik" },
        { beban: "sedang", tidurMalamIniJam: 8.5, tsbBesok: 5.5, acwrEwmaBesok: 0.95, batasKesiapanBesok: 64.0, zonaKesiapanBesok: "baik" },
        { beban: "berat", tidurMalamIniJam: 6.0, tsbBesok: 6.0, acwrEwmaBesok: 1.12, batasKesiapanBesok: 58.0, zonaKesiapanBesok: "baik" },
        { beban: "berat", tidurMalamIniJam: 7.5, tsbBesok: 9.0, acwrEwmaBesok: 1.12, batasKesiapanBesok: 66.0, zonaKesiapanBesok: "baik" },
        { beban: "berat", tidurMalamIniJam: 8.5, tsbBesok: 12.3, acwrEwmaBesok: 1.12, batasKesiapanBesok: 71.0, zonaKesiapanBesok: "optimal" },
      ],
    },
  },
  eksperimenMandiri: { status: "kalibrasi_data", terkumpul: 0, syaratMinimum: 1, data: null },
  detektorOverreaching: {
    moduleId: "FP-06-detektor-overreaching", status: "aktif", attentionLevel: "tenang",
    ringkasan1Baris: "Tidak ada tanda latihan berlebih.",
    data: { sinyalSaturasiParasimpatik: false, jumlahSyaratTerpenuhi: 1, syarat: { bebanAkutTinggi: { acwrEwma: 1.05 }, hrvTampakNormal: { zHrv: 0.4 }, cvMenyempitTajam: { zCv: -0.8 } }, persepsi: { penghitungTeks: "0/10" } },
  },
  trajektoriKlinisMcu: { status: "kalibrasi_data", terkumpul: 0, syaratMinimum: 2, data: null },
};

async function renderKe(node: unknown) {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(node as never);
  await new Promise((r) => setTimeout(r, 60));
  return { React, container, root };
}

function klik(el: Element) {
  el.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

describe("WP-9 happy-dom — kartu plugin FP-01..FP-07", () => {
  test("fixture blok lengkap: ketujuh kartu terender dengan angka blok; FP-01 pantau masuk kotak sinyal, sisanya laci", async () => {
    const React = await import("react");
    const { semuaKartuPlugin, bagiKartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const { KartuPlugin } = await import("../client/src/components/PluginCards");
    const { KotakSinyalAktif, LaciKartuTenang } = await import("../client/src/components/libC17");
    const models = semuaKartuPlugin(BLOK_LENGKAP);
    const bagi = bagiKartuPlugin(models);
    expect(bagi.aktif.map((m) => m.kode)).toEqual(["FP-01"]);
    expect(bagi.tenang.length).toBe(6);
    const { container, root } = await renderKe(
      React.createElement(React.Fragment, null,
        React.createElement(KotakSinyalAktif, { items: bagi.aktif.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m })) }),
        React.createElement(LaciKartuTenang, { items: bagi.tenang.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m })) }),
      ),
    );
    // Laci kartu tenang terlipat pada awalnya — buka seperti
    // pengguna sebelum memeriksa isinya.
    const tombolLaci = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("kartu"));
    expect(tombolLaci).toBeTruthy();
    klik(tombolLaci!);
    await new Promise((r) => setTimeout(r, 60));
    const teks = container.textContent ?? "";
    for (const judul of ["Keteraturan Jam Tidur", "Pemulihan Sesudah Olahraga Berat Sesekali", "Pengaruh Panas & Udara ke Olahraga", "Simulator Keputusan Latihan", "Uji Coba Mandiri (N=1)", "Detektor Latihan Berlebih", "Perjalanan Hasil Pemeriksaan (MCU)"]) {
      expect(teks).toContain(judul);
    }
    // Angka dari blok tampil apa adanya (format Indonesia).
    expect(teks).toContain("82,7");
    expect(teks).toContain("26,5");
    expect(teks).toContain("38,2");
    // Keadaan kalibrasi jujur dengan penghitung apa adanya.
    expect(teks).toContain("Data terkumpul 0 dari 2 pemeriksaan");
    expect(teks).toContain("Data terkumpul 0 dari 1 uji aktif");
    root.unmount();
  });

  test("fixture blok absen: ketujuh kartu tampil sebagai belum tersedia — tanpa angka karangan", async () => {
    const React = await import("react");
    const { semuaKartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const { KartuPlugin } = await import("../client/src/components/PluginCards");
    const models = semuaKartuPlugin({});
    expect(models.every((m) => m.keadaan === "absen")).toBe(true);
    const { container, root } = await renderKe(
      React.createElement(React.Fragment, null, models.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m }))),
    );
    const teks = container.textContent ?? "";
    // Tiap kartu absen membawa chip "Belum tersedia" + ringkasan
    // jujur yang diawali frasa yang sama (2 kemunculan per kartu).
    expect((teks.match(/Belum tersedia — bagian ini belum terbit/g) ?? []).length).toBe(7);
    expect(container.querySelectorAll("section").length).toBe(7);
    expect(teks).not.toContain("82,7");
    expect(teks).not.toContain("26,5");
    root.unmount();
  });

  test("simulator: klik beban Berat + tidur 8,5 jam menampilkan sel matriks yang benar dari blok", async () => {
    const React = await import("react");
    const { kartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const { SimulatorKeputusanCard } = await import("../client/src/components/PluginCards");
    const model = kartuPlugin("simulatorKeputusan", BLOK_LENGKAP.simulatorKeputusan);
    const { container, root } = await renderKe(React.createElement(SimulatorKeputusanCard, { model }));
    // Sel bawaan = sel pertama matriks (istirahat x 6,0 jam).
    expect(container.textContent).toContain("rendah");
    const tombolBerat = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Berat");
    const tombol85 = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("8,5"));
    expect(tombolBerat).toBeTruthy();
    expect(tombol85).toBeTruthy();
    klik(tombolBerat!);
    await new Promise((r) => setTimeout(r, 40));
    klik(tombol85!);
    await new Promise((r) => setTimeout(r, 40));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Hasil untuk beban Berat & tidur 8,5 jam");
    expect(teks).toContain("optimal");
    expect(teks).toContain("12,3");
    expect(teks).toContain("Simulasi persamaan deterministik, bukan ramalan");
    root.unmount();
  });

  test("panel N=1 (aksi mock): buat uji -> catat patuh -> hentikan uji tanpa menyentuh data hidup", async () => {
    const React = await import("react");
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const { PanelEksperimenN1 } = await import("../client/src/components/PanelN1");
    type Hasil = { ok: boolean; queued: boolean; hasilJson: string | null; error: string | null };
    const ok = (hasilJson: string): Hasil => ({ ok: true, queued: false, hasilJson, error: null });
    const panggilan: [string, unknown][] = [];
    let uji: { id: number; nama: string; status: string }[] = [];
    const aksi = {
      status: async () => ok(JSON.stringify({ ok: true, operasi: "status", hasil: { jumlahUji: uji.length, jumlahAktif: uji.filter((u) => u.status === "aktif").length, uji } })),
      buat: async (p: { nama: string }) => { panggilan.push(["buat", p]); uji = [{ id: 7, nama: p.nama, status: "aktif" }]; return ok("{}"); },
      catat: async (p: unknown) => { panggilan.push(["catat", p]); return ok("{}"); },
      henti: async (id: string) => { panggilan.push(["henti", id]); uji = uji.map((u) => ({ ...u, status: "selesai" })); return ok("{}"); },
    };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const { container, root } = await renderKe(
      React.createElement(QueryClientProvider, { client: qc }, React.createElement(PanelEksperimenN1, { aksi })),
    );
    await new Promise((r) => setTimeout(r, 80));
    expect(container.textContent).toContain("Belum ada uji");
    const isiIsian = (label: string, nilai: string) => {
      const input = container.querySelector(`input[aria-label="${label}"]`) as unknown as HTMLInputElement;
      expect(input).toBeTruthy();
      const setter = Object.getOwnPropertyDescriptor((window as never as { HTMLInputElement: typeof HTMLInputElement }).HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, nilai);
      input.dispatchEvent(new (window as never as { Event: typeof Event }).Event("input", { bubbles: true }));
    };
    isiIsian("Nama uji", "Tanpa kafein sore");
    isiIsian("Perlakuan yang diuji", "tidak minum kafein sesudah jam 14");
    await new Promise((r) => setTimeout(r, 30));
    const form = container.querySelector("form")!;
    form.dispatchEvent(new (window as never as { Event: typeof Event }).Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 120));
    expect(panggilan.filter(([k]) => k === "buat").length).toBe(1);
    expect((panggilan[0]![1] as { nama: string }).nama).toBe("Tanpa kafein sore");
    await new Promise((r) => setTimeout(r, 120));
    expect(container.textContent).toContain("Tanpa kafein sore");
    const tombolPatuh = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Catat patuh"));
    expect(tombolPatuh).toBeTruthy();
    klik(tombolPatuh!);
    await new Promise((r) => setTimeout(r, 120));
    const catat = panggilan.find(([k]) => k === "catat");
    expect(catat).toBeTruthy();
    expect((catat![1] as { trialId: string; patuh: boolean }).trialId).toBe("7");
    expect((catat![1] as { patuh: boolean }).patuh).toBe(true);
    const tombolHenti = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Hentikan uji"));
    expect(tombolHenti).toBeTruthy();
    klik(tombolHenti!);
    await new Promise((r) => setTimeout(r, 120));
    expect(panggilan.some(([k, v]) => k === "henti" && v === "7")).toBe(true);
    root.unmount();
  });

  test("tata letak 390px (struktural): tidak ada lebar tetap > 390px dan target sentuh simulator >= 44px", async () => {
    const React = await import("react");
    const { semuaKartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const { KartuPlugin } = await import("../client/src/components/PluginCards");
    const models = semuaKartuPlugin(BLOK_LENGKAP);
    const { container, root } = await renderKe(
      React.createElement("div", { style: { width: "390px" } }, models.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m }))),
    );
    const html = container.innerHTML;
    expect(html).not.toMatch(/(?:min-)?w-\[(?:39[1-9]|[4-9]\d{2,})px\]/);
    const tombolPilihan = [...container.querySelectorAll("button")].filter((b) => b.getAttribute("aria-pressed") != null);
    expect(tombolPilihan.length).toBe(6);
    for (const b of tombolPilihan) expect(b.className).toContain("min-h-[44px]");
    root.unmount();
  });
});
