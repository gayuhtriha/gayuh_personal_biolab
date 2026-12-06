// Tes Lintasan Mode Pengguna D186-G (d186lintasan.test.tsx):
// skenario nyata sebagai pengguna pada lebar HP 390px: buka Diagnostik,
// tekan Periksa, baca hasil; buka arsip; tekan Lihat hasil tes terakhir,
// baca notifikasi; lalu kartu Laporan PDF + Pengaturan. Periksa target
// sentuh >= 44px dan tidak ada lebar tetap > 390px pada jalur ini.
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

const mockDiag: Record<string, unknown> = {
  pipelineTests: { ranAt: "2026-12-04T10:58:00+07:00", runner: "tests_pipeline.py", referenceDate: "2026-12-04", durationMs: 5000, results: [{ id: "R01", name: "Tes contoh R01", category: "Arsip", status: "PASS", expected: "lolos", actual: "lolos", durationMs: 12, checks: [] }] },
  pipelineTestsSumber: "pendamping",
  spaceRun: { ranAt: "2026-12-04T11:03:00+07:00", durationMs: 1234, results: [{ id: "S04", name: "Tes contoh S04", category: "Arsip", status: "WARN", expected: "lolos", actual: "perlu perhatian", durationMs: 12, checks: [] }] },
  clientErrors: [], runs: [],
  keyInfo: { expiryDate: "2027-11-27", daysRemaining: 357 },
  syncGate: null, syncLog: [],
  settings: { greenHours: 6, yellowHours: 24, durationWarnMinutes: 8 },
  failedAfterRetry: null, lastGate: null, saveRecords: [], completenessSummary: null,
  blockedRunTests: null, snapshotAsOf: "2026-12-04T12:00:00+07:00",
  config: null, followup: null, settingsRequest: null, schemaVersion: 9,
  syncLogEndpoints: null, olahragaInfo: null, lifeEvents: null, lifeEventRequests: [],
  healthRecords: null, healthRecordRequests: [], konteksChat: null, penghubungRingkasan: null,
  analisisKeadaan: null, chatContextAsOf: null, konteksAsOfCocok: null,
  waktuJawab: { jumlah: 0, medianTotalMs: null, medianModelMs: null }, liveProbe: null,
};

mock.module("../client/src/api", () => ({
  api: {
    getDiagnostics: async () => mockDiag,
    getSyncStatus: async () => ({ tersedia: false }),
    runSpaceTests: async () => ({ ok: true, run: mockDiag.spaceRun, catatan: "Arsip." }),
    runLiveRuntimeProbe: async () => ({
      ok: true, ranAt: "2026-12-05T17:50:00+07:00", lulus: true,
      checks: [
        { id: "db", nama: "Database Space", status: "PASS", detail: "Database bisa dibaca; tabel inti lengkap." },
        { id: "snapshot", nama: "Snapshot data", status: "PASS", detail: "Snapshot versi 9 termuat dan utuh." },
        { id: "laporan", nama: "Laporan PDF", status: "PASS", detail: "Ketiga laporan bisa dibaca." },
        { id: "kontrak", nama: "Kontrak data", status: "PASS", detail: "Versi kontrak sama dengan pipeline (v9)." },
      ],
    }),
    getLaporanPdfUnduhan: async () => ({
      tersedia: true, tanggalTeks: "5 Des 2026", catatan: "catatan uji",
      berkas: ["mingguan", "bulanan", "dokter"].map((id, i) => ({
        id, label: ["Laporan 7 Hari", "Laporan Sebulan", "Ringkasan Dokter"][i],
        periodeTeks: "Pekan 28 Nov – 4 Des 2026", namaBerkas: `laporan_${id}_2026-12-05.pdf`,
        ukuranBytes: 61245, urlUnduh: "https://contoh.invalid/laporan.pdf", dataSampai: "2026-12-04", syncId: 82,
      })),
    }),
    rerunPipelineTests: async () => ({ started: false, taskId: null, runId: "r", message: "tiruan" }),
    resyncRecentDays: async () => ({}), setKeyExpiryDate: async () => ({}),
    saveFreshnessSettings: async () => ({}), acceptRecordDrop: async () => ({}),
    answerConfirmation: async () => ({}), undoConfirmation: async () => ({}),
    applyCalibration: async () => ({}), rejectCalibration: async () => ({}),
    rollbackCalibration: async () => ({}),
    saveSettings: async () => ({ ok: true, request: null }),
    refreshFromGarmin: async () => ({}), resetSettings: async () => ({ ok: true, request: null }),
  },
}));

async function renderKe(node: unknown) {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } } });
  const container = document.createElement("div");
  container.setAttribute("style", "width:390px");
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(React.createElement(QueryClientProvider, { client: qc }, node as never));
  await new Promise((r) => setTimeout(r, 150));
  return { React, container, root };
}

function klik(el: Element | null | undefined) {
  expect(el).toBeTruthy();
  el!.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
}

describe("Lintasan Mode Pengguna D186-G (390px, scratch)", () => {
  test("alur Diagnostik: periksa hidup -> arsip -> notifikasi; semua tombol >= 44px", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    // 1. Saya melihat dua bagian yang jelas beda: Hidup di atas, arsip di bawah.
    const hidup = container.querySelector('[aria-label="Cek Kesehatan Runtime Space (Hidup)"]');
    expect(hidup?.textContent).toContain("Belum pernah diperiksa pada sesi ini");
    // 2. Saya tekan Periksa — hasilnya langsung muncul dengan jam segar.
    klik(container.querySelector('button[aria-label="Periksa kesehatan runtime Space sekarang"]'));
    await new Promise((r) => setTimeout(r, 250));
    expect(hidup?.textContent).toContain("Diperiksa: 5 Des 2026");
    expect(hidup?.textContent).toContain("4 dari 4 pemeriksaan lolos");
    // 3. Saya buka arsip — labelnya jujur, bukan hasil baru.
    klik(container.querySelector('button[aria-label="Buka kategori diagnostik Antarmuka Space"]'));
    await new Promise((r) => setTimeout(r, 80));
    expect(container.textContent).toContain("Suite Uji Sumber & Pipeline (bun test + deploy gate)");
    expect(container.textContent).toContain("bukan hasil baru");
    // 4. Saya tekan Lihat hasil tes terakhir — notifikasinya tidak mengklaim tes baru.
    klik(container.querySelector('button[aria-label="Tampilkan hasil tes Space terakhir yang tersimpan"]'));
    await new Promise((r) => setTimeout(r, 250));
    expect(container.textContent).toContain("tidak dijalankan ulang");
    expect(container.textContent).not.toContain("Tes Space selesai dijalankan");
    // 5. Target sentuh: semua tombol yang terlihat di panel ini >= 44px.
    const tombol = [...container.querySelectorAll("button")].filter((b) => b.offsetParent !== null || true);
    expect(tombol.length).toBeGreaterThan(0);
    for (const b of tombol) {
      expect(b.className).toContain("min-h-[44px]");
    }
    // 6. Tidak ada lebar tetap > 390px pada elemen di panel ini.
    const lebarTetap = [...container.querySelectorAll("*")].filter((el) => /min-w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]|w-\[(4[0-9][0-9]|[5-9][0-9][0-9])px\]/.test(el.className));
    expect(lebarTetap.length).toBe(0);
    root.unmount();
  });

  test("alur kartu PDF + Pengaturan 390px: keterangan tanggal + petunjuk perangkat; input >= 44px", async () => {
    const React = await import("react");
    const { LaporanPdfCard } = await import("../client/src/components/libC16");
    const { SettingsPanel } = await import("../client/src/components/libC33");
    const r1 = await renderKe(React.createElement(LaporanPdfCard));
    expect(r1.container.textContent).toContain("Data sampai: 4 Des 2026 · Sinkron #82");
    expect(r1.container.textContent).toContain("tanggal data terakhir yang dihitung dalam laporan");
    for (const a of [...r1.container.querySelectorAll("a")]) expect(a.className).toContain("min-h-[44px]");
    r1.root.unmount();
    const config = {
      version: 9, updatedAt: "2026-12-04T12:50:40+07:00", source: "pengaturan", reason: "lintasan",
      label: { stres: [{ min: 0, max: 25, label: "Rest" }], hrv: ["Balanced"], faseTidur: ["Deep"] },
      kelengkapan: { siang_penuh_cakupan: 0.9, siang_standar_jam: 7, siang_parsial_jam: 2, konfirmasi_tidur_jam: 3, deviasi_pola_jam: 3, toleransi_proksi_menit: 60, jendela_profil_hari: 28 },
      kesegaran: { hijauJam: 6, kuningJam: 24, durasiWarnMenit: 8 },
      pribadi: { hrMaks: 195, kebutuhanTidurJam: 8, hrOutlierBatas: 200 },
      olahraga: { kategori: [] }, lifeEvents: null,
      susulan: { batasJamPagi: "09:00", intervalMenit: 30, maksPercobaan: 3 },
      format: null, keyExpiryDate: "2027-11-27", profil_perangkat: null,
    };
    const r2 = await renderKe(React.createElement(SettingsPanel, { config, settingsRequest: null, baselines: null } as never));
    expect(r2.container.textContent).toContain("akan tercetak di laporan PDF mulai sinkron berikutnya");
    // Isian teks >= 44px; kotak centang 16px di dalam label barisnya
    // sendiri yang min-h 44px (label = target sentuh), jadi bukan cacat.
    for (const input of [...r2.container.querySelectorAll('input[type="text"]')]) expect(input.className).toContain("min-h-[44px]");
    r2.root.unmount();
  });
});
