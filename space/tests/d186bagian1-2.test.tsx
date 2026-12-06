// Tes D186-G Bagian 1 + Bagian 2(b) — happy-dom (WP-5, D174-G):
// (1) tab Diagnostik membedakan jujur "Cek Kesehatan Runtime Space
// (Hidup)" (tombol probe memanggil runLiveRuntimeProbe({}), ranAt segar
// + tiap cek tampil, keadaan kosong jujur bila belum dipicu) dari
// "Suite Uji Sumber & Pipeline (bun test + deploy gate)" (arsip: hitungan
// diturunkan dari run tersimpan, label arsip sejak WP-5/D174-G, bukan
// hasil baru); (2) notifikasi jujur — runAll/selfTest tidak lagi
// mengklaim tes baru saja dijalankan; (3) baris keterangan kartu Laporan
// PDF; (4) petunjuk seksi Perangkat (jam).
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

// ---------- Fixture arsip tes Space: 114 PASS + 1 WARN (S04) + 0 FAIL ----------
// Angka ini sama dengan keadaan live saat D186-G dicatat (DATA-PLAN:
// runSpaceTests sandbox 114 PASS / 1 WARN S04 / 0 FAIL dari 115 tes,
// catatan terakhir 4 Des 11:03 WIB) — tetapi di sini DIBANGUN dari
// daftar hasil, dan label UI menghitung ulang dari daftar itu (bukan
// konstanta beku): bila daftar berubah, label ikut berubah.
function hasilTesSpace(id: string, status: "PASS" | "WARN" | "FAIL" | "SKIP") {
  return {
    id, name: `Tes contoh ${id}`, category: "Arsip", status,
    expected: "lolos", actual: status === "PASS" ? "lolos" : "perlu perhatian",
    durationMs: 12,
    checks: [{ level: status === "PASS" ? "ok" : "warn", ok: status === "PASS", label: "cek contoh", expected: "lolos", actual: status === "PASS" ? "lolos" : "perlu perhatian" }],
  };
}
function spaceRunTiruan() {
  const results = [];
  for (let i = 1; i <= 114; i++) results.push(hasilTesSpace(`AG${String(i).padStart(2, "0")}`, "PASS"));
  results.push(hasilTesSpace("S04", "WARN"));
  return { ranAt: "2026-12-04T11:03:00+07:00", durationMs: 1234, results };
}

function pipelineTestsTiruan() {
  return {
    ranAt: "2026-12-04T10:58:00+07:00", runner: "tests_pipeline.py",
    referenceDate: "2026-12-04", durationMs: 5000,
    results: [hasilTesSpace("R01", "PASS")],
  };
}

const mockSpaceRun = spaceRunTiruan();

const mockDiag: Record<string, unknown> = {
  pipelineTests: pipelineTestsTiruan(),
  pipelineTestsSumber: "pendamping",
  spaceRun: mockSpaceRun,
  clientErrors: [],
  runs: [],
  keyInfo: { expiryDate: "2027-11-27", daysRemaining: 357 },
  syncGate: null,
  syncLog: [],
  settings: { greenHours: 6, yellowHours: 24, durationWarnMinutes: 8 },
  failedAfterRetry: null,
  lastGate: null,
  saveRecords: [],
  completenessSummary: null,
  blockedRunTests: null,
  snapshotAsOf: "2026-12-04T12:00:00+07:00",
  config: null,
  followup: null,
  settingsRequest: null,
  schemaVersion: 9,
  syncLogEndpoints: null,
  olahragaInfo: null,
  lifeEvents: null,
  lifeEventRequests: [],
  healthRecords: null,
  healthRecordRequests: [],
  konteksChat: null,
  penghubungRingkasan: null,
  analisisKeadaan: null,
  chatContextAsOf: null,
  konteksAsOfCocok: null,
  waktuJawab: { jumlah: 0, medianTotalMs: null, medianModelMs: null },
  liveProbe: null,
};

const mockProbe = {
  ok: true,
  ranAt: "2026-12-05T17:50:00+07:00",
  lulus: true,
  checks: [
    { id: "db", nama: "Database Space", status: "PASS", detail: "Database bisa dibaca; tabel inti lengkap." },
    { id: "snapshot", nama: "Snapshot data", status: "PASS", detail: "Snapshot versi 9 termuat dan utuh." },
    { id: "laporan", nama: "Laporan PDF", status: "PASS", detail: "Ketiga laporan bisa dibaca dan ukurannya cocok." },
    { id: "kontrak", nama: "Kontrak data", status: "PASS", detail: "Versi kontrak sama dengan pipeline (v9)." },
  ],
};

const mockProbeWarn = {
  ok: true,
  ranAt: "2026-12-05T17:40:00+07:00",
  lulus: false,
  checks: [
    { id: "db", nama: "Database Space", status: "PASS", detail: "Database bisa dibaca; tabel inti lengkap." },
    { id: "snapshot", nama: "Snapshot data", status: "PASS", detail: "Snapshot versi 9 termuat dan utuh." },
    { id: "laporan", nama: "Laporan PDF", status: "WARN", detail: "Satu laporan perlu dibuat ulang sebelum diunduh." },
    { id: "kontrak", nama: "Kontrak data", status: "PASS", detail: "Versi kontrak sama dengan pipeline (v9)." },
  ],
};

const panggilanProbe: unknown[] = [];
const panggilanRunSpace: unknown[] = [];
const panggilanSave: unknown[] = [];

let mockUnduhan: unknown = null;

mock.module("../client/src/api", () => ({
  api: {
    getDiagnostics: async () => mockDiag,
    getSyncStatus: async () => ({ tersedia: false }),
    runSpaceTests: async (args: unknown) => {
      panggilanRunSpace.push(args);
      return { ok: true, run: mockSpaceRun, catatan: "Arsip tes terakhir — bukan hasil baru." };
    },
    runLiveRuntimeProbe: async (args: unknown) => {
      panggilanProbe.push(args);
      return mockProbe;
    },
    getLaporanPdfUnduhan: async () => mockUnduhan,
    rerunPipelineTests: async () => ({ started: false, taskId: null, runId: "run-uji", message: "tiruan" }),
    resyncRecentDays: async () => ({ ok: true }),
    setKeyExpiryDate: async () => ({ ok: true }),
    saveFreshnessSettings: async () => ({ ok: true }),
    acceptRecordDrop: async () => ({ ok: true }),
    answerConfirmation: async () => ({ ok: true }),
    undoConfirmation: async () => ({ ok: true }),
    applyCalibration: async () => ({ ok: true }),
    rejectCalibration: async () => ({ ok: true }),
    rollbackCalibration: async () => ({ ok: true }),
    saveSettings: async (payload: unknown) => {
      panggilanSave.push(payload);
      return {
        ok: true,
        request: {
          id: "set-uji-d186", kind: "set", changes: (payload as { changes: unknown }).changes, setArgs: [],
          expectedVersion: 9, source: "pengaturan", status: "menunggu", message: null,
          createdAt: "2026-12-05T09:00:00.000Z", updatedAt: "2026-12-05T09:00:00.000Z",
        },
      };
    },
    refreshFromGarmin: async () => ({}),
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
  await new Promise((r) => setTimeout(r, 150));
  return { React, container, root, qc };
}

function klik(el: Element | null | undefined) {
  expect(el).toBeTruthy();
  el!.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

function seksiHidup(container: Element) {
  const el = container.querySelector('[aria-label="Cek Kesehatan Runtime Space (Hidup)"]');
  expect(el).toBeTruthy();
  return el!;
}

async function bukaAkordeonAntarmuka(container: Element) {
  klik(container.querySelector('button[aria-label="Buka kategori diagnostik Antarmuka Space"]'));
  await new Promise((r) => setTimeout(r, 80));
}

// Fixture config v9 untuk SettingsPanel (disalin dari tes D185-G).
function configTiruan(profil: { nama_perangkat: string | null; versi_firmware: string | null } | null) {
  return {
    version: 9, updatedAt: "2026-12-04T12:50:40+07:00", source: "pengaturan", reason: "fixture uji D186-G",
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

describe("D186-G Bagian 1(a) — Cek Kesehatan Runtime Space (Hidup)", () => {
  test("keadaan kosong jujur bila belum pernah dipicu (walau arsip ada)", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    const hidup = seksiHidup(container);
    expect(hidup.textContent).toContain("Cek Kesehatan Runtime Space (Hidup)");
    expect(hidup.textContent).toContain("Belum pernah diperiksa pada sesi ini");
    expect(hidup.textContent).not.toContain("Diperiksa:");
    expect(hidup.textContent).not.toContain("114 PASS");
    root.unmount();
  });

  test("tombol Periksa memanggil runLiveRuntimeProbe({}) dan menampilkan hasil segar", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    panggilanProbe.length = 0;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    klik(container.querySelector('button[aria-label="Periksa kesehatan runtime Space sekarang"]'));
    await new Promise((r) => setTimeout(r, 250));
    expect(panggilanProbe.length).toBe(1);
    expect(panggilanProbe[0]).toEqual({});
    const hidup = seksiHidup(container);
    expect(hidup.textContent).toContain("Diperiksa: 5 Des 2026");
    expect(hidup.textContent).toContain("4 dari 4 pemeriksaan lolos");
    for (const cek of mockProbe.checks) {
      expect(hidup.textContent).toContain(cek.nama);
      expect(hidup.textContent).toContain(cek.detail);
    }
    expect(hidup.textContent).not.toContain("Belum pernah diperiksa pada sesi ini");
    root.unmount();
  });

  test("hasil tersimpan (liveProbe) tampil tanpa menekan tombol; WARN dihitung perlu perhatian", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = mockProbeWarn;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    // Stabilisasi waktu (bukan pelemahan asersi): query Diagnostik
    // tiruan menyelesaikan asinkron — di bawah beban CPU paralel,
    // tunggu tetap renderKe (150ms) kadang kalah cepat dari resolusi
    // query, sehingga seksi masih menampilkan keadaan memuat saat
    // asersi berjalan (flaky teramati 2026-12-06). Tunggu terbatas
    // sampai cap "Diperiksa:" benar-benar tampil, lalu SEMUA asersi
    // asli di bawah berjalan persis sama.
    for (let i = 0; i < 30 && !(seksiHidup(container).textContent ?? "").includes("Diperiksa:"); i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    const hidup = seksiHidup(container);
    expect(hidup.textContent).toContain("Diperiksa: 5 Des 2026");
    expect(hidup.textContent).toContain("3 dari 4 pemeriksaan lolos · 1 perlu perhatian");
    expect(hidup.textContent).toContain("Satu laporan perlu dibuat ulang sebelum diunduh.");
    expect(hidup.textContent).not.toContain("Belum pernah diperiksa pada sesi ini");
    mockDiag.liveProbe = null;
    root.unmount();
  });
});

describe("D186-G Bagian 1(b) — Suite Uji Sumber & Pipeline (arsip) + notifikasi jujur", () => {
  test("bagian arsip berlabel jujur; hitungan diturunkan dari run tersimpan", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    await bukaAkordeonAntarmuka(container);
    const teks = container.textContent ?? "";
    expect(teks).toContain("Suite Uji Sumber & Pipeline (bun test + deploy gate)");
    expect(teks).toContain("Arsip — terakhir dicatat 4 Des 2026, 11.03");
    expect(teks).toContain("114 PASS · 1 WARN · 0 FAIL");
    expect(teks).toContain("bukan hasil baru");
    expect(teks).toContain("sejak WP-5");
    // Judul lama "Tes Space" sebagai judul bagian sudah tidak ada.
    const h3 = [...container.querySelectorAll("h3")].map((e) => e.textContent?.trim());
    expect(h3).not.toContain("Tes Space");
    root.unmount();
  });

  test("tombol arsip tidak lagi berlabel Jalankan", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Jalankan Semua Tes");
    expect(teks).not.toContain("Jalankan semua tes");
    expect(teks).toContain("Lihat hasil tes terakhir");
    root.unmount();
  });

  test("notifikasi arsip jujur: menyebut arsip, tidak mengklaim tes baru dijalankan", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    panggilanRunSpace.length = 0;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    klik(container.querySelector('button[aria-label="Tampilkan hasil tes Space terakhir yang tersimpan"]'));
    await new Promise((r) => setTimeout(r, 250));
    expect(panggilanRunSpace.length).toBe(1);
    const teks = container.textContent ?? "";
    expect(teks).toContain("arsip");
    expect(teks).toContain("tidak dijalankan ulang");
    expect(teks).not.toContain("Tes Space selesai dijalankan");
    root.unmount();
  });

  test("notifikasi uji runner jujur: status X01 dari arsip, bukan uji baru", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = null;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    klik(container.querySelector('button[aria-label="Uji runner dengan satu tes yang sengaja gagal"]'));
    await new Promise((r) => setTimeout(r, 250));
    const teks = container.textContent ?? "";
    expect(teks).toContain("arsip");
    expect(teks).not.toContain("Uji runner selesai");
    expect(teks).not.toContain("baru saja");
    root.unmount();
  });
});

describe("D186-G — helper murni probe + arsip (libC05)", () => {
  test("hitungStatusHasil + teksRingkasanLiveProbe + kelasStatusPemeriksaan", async () => {
    const m = await import("../client/src/viewModels/libC05");
    expect(m.hitungStatusHasil([{ status: "PASS" }, { status: "PASS" }, { status: "WARN" }, { status: "FAIL" }, { status: "SKIP" }])).toEqual({ pass: 2, warn: 1, fail: 1, skip: 1, total: 5 });
    expect(m.hitungStatusHasil(null)).toEqual({ pass: 0, warn: 0, fail: 0, skip: 0, total: 0 });
    expect(m.teksRingkasanLiveProbe(mockProbe.checks)).toBe("4 dari 4 pemeriksaan lolos");
    expect(m.teksRingkasanLiveProbe(mockProbeWarn.checks)).toBe("3 dari 4 pemeriksaan lolos · 1 perlu perhatian");
    expect(m.teksRingkasanLiveProbe([])).toBe("tidak ada pemeriksaan yang tercatat");
    expect(m.kelasStatusPemeriksaan("PASS")).toContain("var(--lime)");
    expect(m.kelasStatusPemeriksaan("WARN")).toContain("var(--amber)");
    expect(m.kelasStatusPemeriksaan("FAIL")).toContain("var(--rose)");
    expect(m.kelasStatusPemeriksaan("SKIP")).toContain("var(--dim)");
    expect(m.kelasStatusPemeriksaan("lolos")).toContain("var(--lime)");
  });

  test("keteranganTanggalLaporanPdf membedakan Data sampai vs terbitan terakhir", async () => {
    const m = await import("../client/src/viewModels/libC05");
    const teks = m.keteranganTanggalLaporanPdf({ tanggalTeks: "5 Des 2026", berkas: [{ dataSampai: "2026-12-04", syncId: 82 }] });
    expect(teks).toContain("“Data sampai” = tanggal data terakhir yang dihitung dalam laporan");
    expect(teks).toContain("“terbitan terakhir” = kapan berkas PDF ini dibuat");
    expect(m.keteranganTanggalLaporanPdf(null)).toBeNull();
    expect(m.keteranganTanggalLaporanPdf({ tanggalTeks: null, berkas: [{ dataSampai: null, syncId: null }] })).toBeNull();
    expect(m.keteranganTanggalLaporanPdf({ tanggalTeks: "5 Des 2026", berkas: [] })).not.toBeNull();
  });
});

describe("D186-G Bagian 2(b-i) — baris keterangan kartu Laporan PDF (DOM)", () => {
  test("keterangan tampil berdampingan dengan baris Data sampai yang tak berubah", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan("2026-12-04", 82, "5 Des 2026");
    const { container, root } = await renderKe(React.createElement(LaporanPdfCard));
    const teks = container.textContent ?? "";
    expect(teks).toContain("Data sampai: 4 Des 2026 · Sinkron #82");
    expect(teks).toContain("tanggal data terakhir yang dihitung dalam laporan");
    expect(teks).toContain("kapan berkas PDF ini dibuat");
    root.unmount();
  });

  test("tanpa tanggal yang ditampilkan, keterangan tidak muncul (jujur, bukan label palsu)", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    mockUnduhan = unduhanTiruan(null, null, "");
    const { container, root } = await renderKe(React.createElement(LaporanPdfCard));
    const teks = container.textContent ?? "";
    expect(teks).not.toContain("Data sampai:");
    expect(teks).not.toContain("tanggal data terakhir yang dihitung");
    root.unmount();
  });
});

describe("D186-G Bagian 2(b-ii) — petunjuk seksi Perangkat (jam) (DOM)", () => {
  test("petunjuk tercetak di laporan PDF mulai sinkron berikutnya tampil", async () => {
    const React = await import("react");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    const { container, root } = await renderKe(
      React.createElement(SettingsPanel, { config: configTiruan(null), settingsRequest: settingsRequestTiruan, baselines: null } as never),
    );
    const teks = container.textContent ?? "";
    expect(teks).toContain("Perangkat (jam)");
    expect(teks).toContain("akan tercetak di laporan PDF mulai sinkron berikutnya");
    root.unmount();
  });
});
