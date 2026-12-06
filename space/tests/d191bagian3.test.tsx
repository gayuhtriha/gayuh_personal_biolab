// Tes D191-G Bagian 3 (Frontend QA) — happy-dom: baris status cadangan
// GitHub tampil di seksi "Cek Kesehatan Runtime Space (Hidup)" tab
// Diagnostik. Seksi itu merender daftar cek secara GENERIK dari hasil
// probe (map atas checks di libC29) — tes ini membuktikan cek kelima
// (id "backup", nama "Cadangan GitHub") ikut tampil apa adanya, baik
// berstatus WARN (keadaan nyata ronde ini: belum terkonfigurasi)
// maupun PASS (sesudah push perdana sukses kelak), dan ringkasan
// "x dari 5 pemeriksaan" menghitungnya seperti cek lain.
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

const cekDasar = [
  { id: "db", nama: "Basis data aplikasi (app.db)", status: "PASS", detail: "Basis data sehat." },
  { id: "snapshot", nama: "Snapshot kesehatan v10 yang termuat", status: "PASS", detail: "Snapshot v10 termuat." },
  { id: "laporan", nama: "Laporan PDF (penunjuk vs berkas)", status: "PASS", detail: "Ketiga PDF terbaca." },
  { id: "kontrak", nama: "Kontrak bersama (sharedContracts)", status: "PASS", detail: "Kontrak selaras." },
];

const probeWarnBackup = {
  ok: true, ranAt: "2026-12-06T15:20:00+07:00", lulus: true,
  checks: [...cekDasar, { id: "backup", nama: "Cadangan GitHub", status: "WARN", detail: "Cadangan belum terkonfigurasi — push perdana menunggu token dimasukkan." }],
};

const probePassBackup = {
  ok: true, ranAt: "2026-12-06T15:25:00+07:00", lulus: true,
  checks: [...cekDasar, { id: "backup", nama: "Cadangan GitHub", status: "PASS", detail: "Cadangan terakhir berhasil terkirim: push 2026-12-06T14:05:00+07:00 · sidik main a1b2c3d · sidik cadangan lengkap f0e1d2c · 193 berkas." }],
};

const mockDiag: Record<string, unknown> = {
  pipelineTests: null, pipelineTestsSumber: null, spaceRun: null, clientErrors: [], runs: [],
  keyInfo: { expiryDate: "2027-11-27", daysRemaining: 357 }, syncGate: null, syncLog: [],
  settings: { greenHours: 6, yellowHours: 24, durationWarnMinutes: 8 }, failedAfterRetry: null,
  lastGate: null, saveRecords: [], completenessSummary: null, blockedRunTests: null,
  snapshotAsOf: "2026-12-06T11:01:00+07:00", config: null, followup: null, settingsRequest: null,
  schemaVersion: 10, syncLogEndpoints: null, olahragaInfo: null, lifeEvents: null, lifeEventRequests: [],
  healthRecords: null, healthRecordRequests: [], konteksChat: null, penghubungRingkasan: null,
  analisisKeadaan: null, chatContextAsOf: null, konteksAsOfCocok: null,
  waktuJawab: { jumlah: 0, medianTotalMs: null, medianModelMs: null }, liveProbe: null,
};

mock.module("../client/src/api", () => ({
  api: {
    getDiagnostics: async () => mockDiag,
    getSyncStatus: async () => ({ tersedia: false }),
    runSpaceTests: async () => ({ ok: true, run: null, catatan: "arsip uji" }),
    runLiveRuntimeProbe: async () => probeWarnBackup,
    getLaporanPdfUnduhan: async () => null,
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
    saveSettings: async () => ({ ok: true, request: null }),
    refreshFromGarmin: async () => ({}),
    resetSettings: async () => ({ ok: true, request: null }),
  },
}));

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
  return { container, root };
}

function seksiHidup(container: Element) {
  const el = container.querySelector('[aria-label="Cek Kesehatan Runtime Space (Hidup)"]');
  expect(el).toBeTruthy();
  return el!;
}

async function tungguDiperiksa(container: Element) {
  for (let i = 0; i < 30 && !(seksiHidup(container).textContent ?? "").includes("Diperiksa:"); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
}

describe("D191-G Bagian 3 — baris Cadangan GitHub di Diagnostik", () => {
  test("cek backup WARN (belum terkonfigurasi) tampil generik + ringkasan 4 dari 5", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = probeWarnBackup;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    await tungguDiperiksa(container);
    const hidup = seksiHidup(container);
    expect(hidup.textContent).toContain("Cadangan GitHub");
    expect(hidup.textContent).toContain("WARN");
    expect(hidup.textContent).toContain("Cadangan belum terkonfigurasi — push perdana menunggu token dimasukkan.");
    expect(hidup.textContent).toContain("4 dari 5 pemeriksaan lolos · 1 perlu perhatian");
    expect(hidup.textContent).toContain("status cadangan GitHub");
    // Tidak ada URL berkredensial/token apa pun yang tampil.
    expect(hidup.textContent).not.toContain("github_pat_");
    expect(hidup.textContent).not.toContain("ghp_");
    root.unmount();
  });

  test("cek backup PASS (push sukses) tampil generik + ringkasan 5 dari 5", async () => {
    const React = await import("react");
    const { DiagnosticsPanel } = await import("../client/src/tabs/libC31");
    mockDiag.liveProbe = probePassBackup;
    const { container, root } = await renderKe(React.createElement(DiagnosticsPanel));
    await tungguDiperiksa(container);
    const hidup = seksiHidup(container);
    expect(hidup.textContent).toContain("Cadangan GitHub");
    expect(hidup.textContent).toContain("sidik main a1b2c3d");
    expect(hidup.textContent).toContain("sidik cadangan lengkap f0e1d2c");
    expect(hidup.textContent).toContain("193 berkas");
    expect(hidup.textContent).toContain("5 dari 5 pemeriksaan lolos");
    mockDiag.liveProbe = null;
    root.unmount();
  });
});
