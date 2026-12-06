// Tes D184-G Bagian 4 — happy-dom (WP-5, D174-G): kartu Laporan PDF
// keluar dari laci ke permukaan utama Dashboard (paling bawah), dan
// judul + subjudul kedua laci dinamis mengikuti isi aktualnya.
// Tanpa server HTTP lokal — DOM disediakan happy-dom di proses tes.
import { beforeAll, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
});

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

// Fixture plugin: FP-01 pantau (aktif) -> kotak sinyal; FP-02 tenang
// aktif -> laci Normal; FP-05 + FP-07 kalibrasi -> laci Kalibrasi;
// FP-03/04/06 absen (blok tidak ada) -> laci Kalibrasi juga.
const BLOK_D184: Record<string, unknown> = {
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
  eksperimenMandiri: { status: "kalibrasi_data", terkumpul: 0, syaratMinimum: 1, data: null },
  trajektoriKlinisMcu: { status: "kalibrasi_data", terkumpul: 0, syaratMinimum: 2, data: null },
};

describe("D184-G Bagian 4(b) — judul laci dinamis di viewModels", () => {
  test("<=3 kartu: judul menyebut SEMUA nama; >3 kartu: 3 nama pertama + jumlah sisa; subjudul memuat daftar ringkas semua nama", async () => {
    const { judulLaciKartu } = await import("../client/src/viewModels/libC05");
    // 0 kartu -> kosong (komponen menyembunyikan laci).
    expect(judulLaciKartu([], "tenang")).toEqual({ judul: "", subjudul: "", jumlah: 0 });
    // 1 kartu.
    const satu = judulLaciKartu(["Tidur"], "tenang");
    expect(satu.judul).toBe("Kondisi Normal: Tidur");
    expect(satu.subjudul).toContain("Tidur");
    // 2 kartu: pemisah "&".
    expect(judulLaciKartu(["Tidur", "Beban"], "tenang").judul).toBe("Kondisi Normal: Tidur & Beban");
    // 3 kartu: semua nama disebut.
    const tiga = judulLaciKartu(["Ringkasan Malam", "Beban", "Tidur"], "tenang");
    expect(tiga.judul).toBe("Kondisi Normal: Ringkasan Malam, Beban & Tidur");
    expect(tiga.subjudul).toContain("Ringkasan Malam, Beban, Tidur");
    // >3 kartu: 3 pertama + sisa.
    const tujuh = judulLaciKartu(["Ringkasan Malam", "Beban", "Tidur", "Pita HRV", "Detak Malam", "Kerataan", "Simulator"], "tenang");
    expect(tujuh.judul).toBe("Kondisi Normal: Ringkasan Malam, Beban, Tidur +4 lainnya");
    expect(tujuh.subjudul).toContain("Ringkasan Malam, Beban, Tidur, Pita HRV, Detak Malam, Kerataan, Simulator");
    // Laci Kalibrasi: pola yang sama persis, awalan berbeda.
    const kal = judulLaciKartu(["Uji Coba Mandiri (N=1)", "Perjalanan Hasil Pemeriksaan (MCU)"], "kalibrasi");
    expect(kal.judul).toBe("Tahap Kalibrasi: Uji Coba Mandiri (N=1) & Perjalanan Hasil Pemeriksaan (MCU)");
    expect(kal.subjudul).toContain("masih mengumpulkan data");
    const kalBanyak = judulLaciKartu(["Eksperimen N=1", "Persepsi Pagi", "Hasil MCU", "Detektor"], "kalibrasi");
    expect(kalBanyak.judul).toBe("Tahap Kalibrasi: Eksperimen N=1, Persepsi Pagi, Hasil MCU +1 lainnya");
  });

  test("judul laci TIDAK PERNAH menyebut Laporan PDF (kartu itu sudah di luar laci)", async () => {
    const { judulLaciKartu } = await import("../client/src/viewModels/libC05");
    // Jaminan ini hidup di tingkat pemakaian: Laporan PDF tidak pernah
    // diteruskan sebagai isi laci (dibuktikan tes sumber libC37 di
    // bawah) — jadi nama itu tidak pernah sampai ke fungsi ini. Di
    // sini dibuktikan untuk isi laci yang sebenarnya: judul + subjudul
    // tidak memuat frasa itu, dan judul generik kaku lama tidak lagi
    // dihasilkan fungsi ini.
    const semua = [
      judulLaciKartu(["Beban Latihan", "Pelatih Tidur"], "tenang"),
      judulLaciKartu(["Pita HRV pribadimu", "Detak jantung malam", "Kerataan minggu latihan"], "tenang"),
      judulLaciKartu(["Uji Coba Mandiri (N=1)", "Perjalanan Hasil Pemeriksaan (MCU)"], "kalibrasi"),
      judulLaciKartu(["A", "B", "C", "D"], "tenang"),
    ];
    for (const j of semua) {
      expect(j.judul).not.toContain("Laporan PDF");
      expect(j.subjudul).not.toContain("Laporan PDF");
      expect(j.judul).not.toContain("Kartu lain yang tenang");
    }
  });

  test("bagiKartuPlugin: tenang dipertahankan, pecahan laci Normal + Kalibrasi menutupi semua kartu non-aktif tanpa ganda", async () => {
    const { semuaKartuPlugin, bagiKartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const models = semuaKartuPlugin(BLOK_D184);
    const bagi = bagiKartuPlugin(models);
    expect(bagi.aktif.map((m) => m.kode)).toEqual(["FP-01"]);
    // `tenang` = perilaku lama (6 kartu) — tidak diubah D184-G.
    expect(bagi.tenang.length).toBe(6);
    expect(bagi.tenangAktif.map((m) => m.kode)).toEqual(["FP-02"]);
    expect(bagi.kalibrasi.map((m) => m.kode).sort()).toEqual(["FP-03", "FP-04", "FP-05", "FP-06", "FP-07"]);
    // Invarian partisi: tenang = tenangAktif + kalibrasi, tanpa ganda.
    const gabung = [...bagi.tenangAktif, ...bagi.kalibrasi].map((m) => m.kode).sort();
    expect(gabung).toEqual(bagi.tenang.map((m) => m.kode).sort());
  });
});

describe("D184-G Bagian 4 — laci dinamis + Laporan PDF di luar laci (DOM)", () => {
  test("judul laci Tenang & Kalibrasi berubah dinamis sesuai isi; laci kosong tersembunyi; klik membuka isi", async () => {
    const React = await import("react");
    const { semuaKartuPlugin, bagiKartuPlugin } = await import("../client/src/viewModels/pluginsView");
    const { KartuPlugin } = await import("../client/src/components/PluginCards");
    const { LaciKartuTenang, LaciKartuKalibrasi } = await import("../client/src/components/libC17");
    const models = semuaKartuPlugin(BLOK_D184);
    const bagi = bagiKartuPlugin(models);
    const { container, root } = await renderKe(
      React.createElement(React.Fragment, null,
        React.createElement(LaciKartuTenang, { items: bagi.tenangAktif.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m })), nama: bagi.tenangAktif.map((m) => m.judul) }),
        React.createElement(LaciKartuKalibrasi, { items: bagi.kalibrasi.map((m) => React.createElement(KartuPlugin, { key: m.kode, model: m })), nama: bagi.kalibrasi.map((m) => m.judul) }),
        React.createElement(LaciKartuTenang, { items: [], nama: [] }),
      ),
    );
    const teks = container.textContent ?? "";
    // Laci Tenang: 1 kartu -> judul menyebut namanya.
    expect(teks).toContain("Kondisi Normal: Pemulihan Sesudah Olahraga Berat Sesekali");
    expect(teks).toContain("Isi laci: Pemulihan Sesudah Olahraga Berat Sesekali.");
    // Laci Kalibrasi: 5 kartu -> 3 nama pertama + "+2 lainnya", subjudul memuat semua nama.
    expect(teks).toContain("Tahap Kalibrasi: Pengaruh Panas & Udara ke Olahraga, Simulator Keputusan Latihan, Uji Coba Mandiri (N=1) +2 lainnya");
    expect(teks).toContain("Uji Coba Mandiri (N=1)");
    expect(teks).toContain("Perjalanan Hasil Pemeriksaan (MCU)");
    expect(teks).toContain("masih mengumpulkan data");
    // Tidak ada judul generik lama dan tidak ada sebutan Laporan PDF di kepala laci.
    expect(teks).not.toContain("Kartu lain yang tenang");
    expect(teks).not.toContain("Kartu lain yang tenang & kalibrasi");
    for (const h of [...container.querySelectorAll("section")]) {
      expect(h.getAttribute("aria-label") ?? "").not.toContain("Laporan PDF");
    }
    // Laci kosong (0 kartu) tidak dirender sama sekali.
    expect(container.querySelectorAll("section").length).toBe(2);
    // Tombol kepala laci memenuhi tinggi sentuh minimum proyek (44px).
    for (const b of [...container.querySelectorAll("button")]) {
      expect(b.className).toContain("min-h-[44px]");
    }
    // Klik laci Kalibrasi -> isi kartu muncul.
    const tombolKal = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Tahap Kalibrasi"));
    expect(tombolKal).toBeTruthy();
    klik(tombolKal!);
    await new Promise((r) => setTimeout(r, 60));
    expect(container.textContent).toContain("Data terkumpul 0 dari 2 pemeriksaan");
    root.unmount();
  });

  test("kartu Laporan PDF langsung tampil di luar laci pada bagian bawah Dashboard (urutan DOM + sumber Dashboard)", async () => {
    const React = await import("react");
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { LaciKartuTenang } = await import("../client/src/components/libC17");
    // Tiruan urutan Dashboard D184-G: laci-laci dulu, kartu Laporan
    // PDF sesudahnya sebagai saudara — terlihat tanpa membuka laci.
    const { container, root } = await renderKe(
      React.createElement(React.Fragment, null,
        React.createElement(LaciKartuTenang, { items: [React.createElement("div", { key: "t" }, "ISI kartu tenang uji")], nama: ["Kartu tenang uji"] }),
        React.createElement("section", { key: "pdf", "aria-label": "Laporan PDF" }, "Laporan PDF — tiga berkas siap diunduh"),
      ),
    );
    const teks = container.textContent ?? "";
    expect(teks).toContain("Laporan PDF — tiga berkas siap diunduh");
    // Isi kartu di dalam laci masih terlipat (namanya memang tampil
    // di judul laci — itu tujuan judul dinamis — tapi ISInya belum).
    expect(teks).toContain("Kondisi Normal: Kartu tenang uji");
    expect(teks).not.toContain("ISI kartu tenang uji");
    const sections = [...container.querySelectorAll("section")];
    const idxLaci = sections.findIndex((s) => (s.getAttribute("aria-label") ?? "").includes("Kondisi Normal"));
    const idxPdf = sections.findIndex((s) => s.getAttribute("aria-label") === "Laporan PDF");
    expect(idxLaci).toBeGreaterThanOrEqual(0);
    expect(idxPdf).toBeGreaterThan(idxLaci);
    root.unmount();

    // Sumber Dashboard nyata (libC37): tepat SATU pemakaian
    // LaporanPdfCard, berdiri sendiri di barisnya (bukan di dalam
    // items laci), SESUDAH pemakaian laci terakhir.
    const src = readFileSync(join(import.meta.dir, "../client/src/tabs/libC37.tsx"), "utf8");
    expect((src.match(/<LaporanPdfCard/g) ?? []).length).toBe(1);
    const barisPdf = src.split("\n").find((l) => l.includes("<LaporanPdfCard"));
    expect(barisPdf?.trim().startsWith("<LaporanPdfCard")).toBe(true);
    expect(src.indexOf("<LaporanPdfCard")).toBeGreaterThan(src.lastIndexOf("LaciKartuTenang items="));
    expect(src.indexOf("<LaporanPdfCard")).toBeGreaterThan(src.lastIndexOf("LaciKartuKalibrasi items="));
    // Tidak ada lagi judul generik kaku di sumber produksi.
    for (const f of ["../client/src/tabs/libC37.tsx", "../client/src/components/libC17.tsx", "../client/src/components/libC18.tsx"]) {
      expect(readFileSync(join(import.meta.dir, f), "utf8")).not.toContain("Kartu lain yang tenang");
    }
  });
});
