// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 19 dari 27; perilaku identik, hanya struktur berkas.
import { freshnessSettingsShape } from "./leaf";
import { gateStatusShape } from "./leaf";
import { blockedStateShape } from "./leaf";
import { storedGateShape } from "./leaf";
import { blockedRunTestsShape } from "./leaf";
import { failedAfterRetryShape } from "./leaf";
import { prunedRowsShape } from "./leaf";
import { saveRecordShape } from "./leaf";
import { pipelineTestsShape } from "./leaf";
import { pipelineTestsRampingShape } from "./leaf";
import { clientErrorShape } from "./leaf";
import { spaceRunShape } from "./leaf";
import { z } from "@hatch/space-sdk";







import { runRecordShape, syncTriggerShape, testResultShape } from "./libS03";
import type { SyncLogEntry } from "./libS03";
import type { LifeEvents } from "./libS04";

import { hitungDurasiMenitLogger } from "./libS17";
import type { LifeEventRequest } from "./libS17";
import { LOGGER_MEMORI_PENANDA_JENDELA, fmtDurasiMenitLogger, fmtTanggalLogger, loggerDiJendelaBebas } from "./libS18";
import type { LoggerMemoriEntriVM, LoggerMemoriVM } from "./libS18";



export function loggerMemoriView(
  le: LifeEvents | null | undefined,
  requests: readonly LifeEventRequest[],
  snapshotAsOf: string | null | undefined,
  nowMs: number,
): LoggerMemoriVM {
  const semua = (le?.events ?? []).filter((e) =>
    e.statusKonfirmasi == null || e.statusKonfirmasi === "terkonfirmasi" || e.statusKonfirmasi === "terima_langsung");
  const urut = [...semua].sort((a, b) => (a.tanggal === b.tanggal
    ? (Number(b.id) || 0) - (Number(a.id) || 0)
    : (a.tanggal < b.tanggal ? 1 : -1)));
  const entri: LoggerMemoriEntriVM[] = urut.slice(0, 8).map((e) => {
    const durasi = e.durasiMenit ?? hitungDurasiMenitLogger(e.jamMulai ?? null, e.jamSelesai ?? null);
    const diLuar = !loggerDiJendelaBebas(e.dibuatPada ?? null, snapshotAsOf ?? null, nowMs);
    return {
      id: e.id,
      tanggal: e.tanggal,
      tanggalTeks: fmtTanggalLogger(e.tanggal),
      label: e.label,
      tipe: e.tipe,
      nilaiAngka: e.nilaiAngka ?? null,
      jamTeks: e.jamMulai && e.jamSelesai ? `${e.jamMulai.replace(":", ".")}–${e.jamSelesai.replace(":", ".")}` : null,
      durasiTeks: durasi != null ? fmtDurasiMenitLogger(durasi) : null,
      statusTeks: e.statusKonfirmasi === "terkonfirmasi" ? "terkonfirmasi" : e.statusKonfirmasi === "terima_langsung" ? "terima langsung" : "tercatat",
      diLuarJendela: diLuar,
      penandaJendela: diLuar ? LOGGER_MEMORI_PENANDA_JENDELA : null,
    };
  });
  const menunggu = requests.filter((r) => r.status === "menunggu").map((r) => ({
    id: r.id,
    teks: r.kind === "tolak"
      ? `Penolakan usulan ${r.label ?? r.tipe ?? "konteks"} · ${fmtTanggalLogger(r.tanggal)}`
      : r.kind === "edit"
        ? `Koreksi catatan (id ${r.targetId ?? "—"})`
        : r.kind === "hapus"
          ? `Hapus catatan (id ${r.targetId ?? r.eventId ?? "—"})`
          : `${r.label ?? r.tipe ?? "Catatan"} · ${fmtTanggalLogger(r.tanggal)}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}`,
    statusTeks: "menunggu dieksekusi",
  }));
  return {
    kosong: entri.length === 0,
    pesanKosong: "Belum ada catatan konteks",
    caraMulai: "Mulai dengan bercerita konteks harimu di chat ini, atau ketuk label cepat di tab Jurnal.",
    entri,
    menunggu,
  };
}

// Decoding TRANSPARAN kamus endpoints — FUNGSI MURNI yang dipakai SEMUA
// keluaran action yang memuat syncLog (getDiagnostics) DAN dibuktikan tes
// AG15: entri v2 dibangun dari endpointIdx + kamus (indeks di luar kamus
// dilewati dengan aman, tidak crash); entri v1 yang sudah punya endpoints
// dikembalikan apa adanya. Bentuk yang dilihat klien tidak berubah.
export function decodeSyncLogEntry<T extends { endpoints?: string[] | null; endpointIdx?: number[] | null }>(
  entry: T,
  dict: string[] | null | undefined,
): T & { endpoints: string[] } {
  if (Array.isArray(entry.endpoints)) return { ...entry, endpoints: entry.endpoints };
  const idx = Array.isArray(entry.endpointIdx) ? entry.endpointIdx : [];
  const endpoints: string[] = [];
  for (const i of idx) {
    const s = dict != null && Number.isInteger(i) && i >= 0 && i < dict.length ? dict[i] : undefined;
    if (typeof s === "string") endpoints.push(s);
  }
  return { ...entry, endpoints };
}

export function decodeSyncLogEntries(entries: SyncLogEntry[] | null | undefined, dict: string[] | null | undefined): SyncLogEntry[] {
  return (entries ?? []).map((e) => decodeSyncLogEntry(e, dict));
}

export type RunRecord = z.infer<typeof runRecordShape>;

export type SyncTrigger = z.infer<typeof syncTriggerShape>;





export type FreshnessSettings = z.infer<typeof freshnessSettingsShape>;





export type GateStatus = z.infer<typeof gateStatusShape>;



export type BlockedState = z.infer<typeof blockedStateShape>;

// Menormalkan status gerbang mentah (snapshot lama memakai "peringatan"
// untuk lulus-dengan-peringatan) ke tiga nilai resmi; nilai tak dikenal
// pada jalur terbit diperlakukan sebagai "lulus".
export function normalizeGateStatus(raw: string | null | undefined): GateStatus {
  if (raw === "blokir") return "blokir";
  if (raw === "lulus_dengan_peringatan" || raw === "peringatan") return "lulus_dengan_peringatan";
  return "lulus";
}



export type StoredGate = z.infer<typeof storedGateShape>;



export type BlockedRunTests = z.infer<typeof blockedRunTestsShape>;



export type FailedAfterRetry = z.infer<typeof failedAfterRetryShape>;



export type PrunedRows = z.infer<typeof prunedRowsShape>;



export type SaveRecord = z.infer<typeof saveRecordShape>;







export type PipelineTestsSnapshotIn = PipelineTestsIn | z.infer<typeof pipelineTestsRampingShape>;

// Blok pipelineTests snapshot → bentuk penuh untuk persist, atau null
// bila bloknya ramping/absen (simpanan tes dipertahankan apa adanya).
export function pipelineTestsPenuhDariSnapshot(pt: PipelineTestsSnapshotIn | null | undefined): PipelineTestsIn | null {
  if (!pt) return null;
  return "results" in pt ? pt : null;
}

// ---------- SI-64 (sisa rekomendasi metode tiga lapis SR-01): fikstur ----------
// kontrak berversi untuk pasangan sandbox↔live — dinilai tes AG87.
// FIKSTUR_KONTRAK adalah SATU-SATUNYA tempat versi kontrak snapshot &
// payload tes pendamping dipatok di Space: nilainya mencerminkan
// kontrak NYATA saat ini — snapshot schemaVersion 10 (field
// `schemaVersion` tingkat atas yang divalidasi snapshotFileShape /
// schema_contract pipeline) dan berkas pendamping tests_payload.json
// (field wajib pipelineTestsShape yang diparse parseTesPendamping).
// blokSnapshotWajib memuat blok/field tingkat atas yang dibawa KEDUA
// sisi pasangan (snapshot seed sandbox DAN snapshot live pipeline)
// dengan tipe JS-nya — blok aditif yang lahir sesudah fikstur v1
// (pitaHrv, polaWawasan, hrMalam, kerataanMinggu, seriAktivitasInfo)
// bersifat opsional di snapshotFileShape dan SENGAJA belum menjadi
// syarat wajib v1, supaya satu fikstur menilai kedua sisi dengan adil.
// Bila pipeline menaikkan schemaVersion atau mengubah kontrak, AG87
// GAGAL keras — itulah titik revisi fikstur yang disengaja: naikkan
// versiFikstur dan sesuaikan isinya pada ronde yang sama, jangan
// longgarkan ceknya.
export const FIKSTUR_KONTRAK = {
  versiFikstur: 1,
  // WP-9 (D179-G + otorisasi D172-G): pin schemaVersionSnapshot
  // diselaraskan 7 -> 8 mengikuti schemaVersion snapshot nyata
  // pipeline saat ini (snapshot #71 = skema 8) — penyerapan pin
  // usang yang sama seperti AG68 di WP-5; cek AG87 TIDAK
  // dilonggarkan, hanya pin versinya yang diperbarui.
  // D184-G Bagian 1: pin diselaraskan 8 -> 9 (blok top-level
  // baru `perangkat`); pin usang yang sama, cek tetap keras.
  // D189-G Bagian 3b: pin diselaraskan 9 -> 10 (blok top-level
  // baru `petaPanasDetakJam`); cek tetap keras.
  schemaVersionSnapshot: 10,
  blokSnapshotWajib: {
    schemaVersion: "number",
    generatedForDate: "string",
    rangeStart: "string",
    rangeEnd: "string",
    ownerFullName: "string",
    measurementSystem: "string",
    garminTimeZone: "string",
    asOf: "string",
    days: "array",
    activities: "array",
    atAGlance: "object",
    activityDetails: "object",
    layers: "object",
    insights: "object",
    config: "object",
    followup: "object",
    completenessSummary: "object",
    olahragaInfo: "object",
    baselines: "object",
    lifeEvents: "object",
    physicalStrainNeuralRecovery: "object",
    ambientStrain: "object",
    sportsSummary7d: "object",
    healthRecords: "object",
    monthlyAggregates: "array",
    aiGuardrails: "object",
    dailyHistoryCompact: "string",
    fiturGelombang1: "object",
    wawasanAtAGlance: "object",
    konteksChat: "object",
    penghubungKejadian: "object",
    analisisPascaOlahraga: "object",
    kartuHarian: "object",
    kesiapan: "object",
    bebanLatihan: "object",
    pelatihTidur: "object",
    briefMalam: "object",
    konteksHidup: "object",
    kecerdasanLari: "object",
    stresResiliensi: "object",
    radarAnomali: "object",
    healthspan: "object",
    rencanaAdaptif: "object",
    syncLogEndpoints: "array",
    pipelineTests: "object",
    // D184-G Bagian 1: blok identitas perangkat (wajib v9).
    perangkat: "object",
    // D189-G Bagian 3b: blok peta panas detak per jam (wajib v10).
    petaPanasDetakJam: "object",
  } as Record<string, string>,
  // Field wajib berkas pendamping tests_payload.json = field non-
  // opsional pipelineTestsShape (ranAt/runner/referenceDate/durationMs/
  // results/historyDigest/historyRange); results wajib berbentuk daftar.
  fieldPayloadTesWajib: ["ranAt", "runner", "referenceDate", "durationMs", "results", "historyDigest", "historyRange"] as string[],
};

// Nama tipe nilai mengikuti kosa kata fikstur ("array" dibedakan dari
// "object"; null dilaporkan apa adanya sebagai "null").
export function tipeNilaiKontrak(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

// Validasi satu objek snapshot (mentah, hasil JSON.parse / konstanta
// seed) terhadap FIKSTUR_KONTRAK: schemaVersion persis + setiap blok
// wajib ada dengan tipe fikstur. Mengembalikan daftar masalah (kosong
// = cocok) — pemanggil yang memutuskan FAIL/WARN/SKIP dari konteksnya.
export function masalahSnapshotTerhadapFikstur(snap: Record<string, unknown>): string[] {
  const masalah: string[] = [];
  if (snap.schemaVersion !== FIKSTUR_KONTRAK.schemaVersionSnapshot) {
    masalah.push(`schemaVersion ${String(snap.schemaVersion ?? "hilang")} ≠ fikstur ${FIKSTUR_KONTRAK.schemaVersionSnapshot}`);
  }
  for (const [nama, tipe] of Object.entries(FIKSTUR_KONTRAK.blokSnapshotWajib)) {
    const v = snap[nama];
    if (v === undefined) {
      masalah.push(`${nama} hilang`);
    } else if (tipeNilaiKontrak(v) !== tipe) {
      masalah.push(`${nama} bertipe ${tipeNilaiKontrak(v)} ≠ ${tipe}`);
    }
  }
  return masalah;
}

// Validasi satu payload tes pendamping (mentah / ter-parse) terhadap
// FIKSTUR_KONTRAK: setiap field wajib ada dan results berbentuk daftar.
export function masalahPayloadTesTerhadapFikstur(p: Record<string, unknown>): string[] {
  const masalah: string[] = [];
  for (const field of FIKSTUR_KONTRAK.fieldPayloadTesWajib) {
    if (p[field] === undefined) masalah.push(`field ${field} hilang`);
  }
  if (p.results !== undefined && !Array.isArray(p.results)) {
    masalah.push(`results bertipe ${tipeNilaiKontrak(p.results)} ≠ array`);
  }
  return masalah;
}





// D186-G (penutupan E-31): runSpaceTests HANYA pembaca arsip —
// run boleh null (belum ada run tersimpan) dan catatan menjelaskan
// jujur bahwa ini arsip terakhir, bukan hasil baru. Tidak ada lagi
// run kosong karangan bercap waktu baru.
export const runSpaceTestsResponse = z.object({
  ok: z.literal(true),
  run: spaceRunShape.nullable(),
  catatan: z.string().nullable(),
});

// D186-G: bentuk hasil Cek Kesehatan Runtime Space (Hidup) — probe
// ramping yang dieksekusi segar di runtime Space (liveRuntimeProbe).
// Satu cek per wilayah mandat; status mengikuti kosakata hasil tes
// ("PASS"/"WARN"/"FAIL"). `lulus` = tidak ada cek FAIL (WARN bukan
// gagal — selaras semantik suite: S04 WARN dengan 0 FAIL tetap lolos).
// D191-G: cek kelima "backup" (Cadangan GitHub) ditambahkan terbuka —
// cek itu hanya berstatus PASS/WARN; WARN-nya informatif (cadangan
// belum terkonfigurasi/gagal) dan tidak pernah menggagalkan `lulus`.
export const liveProbeCheckShape = z.object({
  id: z.enum(["db", "snapshot", "laporan", "kontrak", "backup"]),
  nama: z.string(),
  status: z.enum(["PASS", "FAIL", "WARN"]),
  detail: z.string(),
});
export const liveProbeShape = z.object({
  ranAt: z.string(),
  checks: z.array(liveProbeCheckShape),
  lulus: z.boolean(),
});

export type LiveProbeCheck = z.infer<typeof liveProbeCheckShape>;
export type LiveProbe = z.infer<typeof liveProbeShape>;

export type PipelineTestsIn = z.infer<typeof pipelineTestsShape>;

export type SpaceRun = z.infer<typeof spaceRunShape>;

export type TestResult = z.infer<typeof testResultShape>;

export type ClientErrorEntry = z.infer<typeof clientErrorShape>;
export { freshnessSettingsShape } from "./leaf";
export { DEFAULT_FRESHNESS_SETTINGS } from "./leaf";
export { missingRecordsShape } from "./leaf";
export { gateStatusShape } from "./leaf";
export { blockedStateShape } from "./leaf";
export { storedGateShape } from "./leaf";
export { blockedRunTestsShape } from "./leaf";
export { failedAfterRetryShape } from "./leaf";
export { prunedRowsShape } from "./leaf";
export { saveRecordShape } from "./leaf";
export { historyDigestDayShape } from "./leaf";
export { pipelineTestsShape } from "./leaf";
export { pipelineTestsRampingShape } from "./leaf";
export { clientErrorShape } from "./leaf";
export { spaceRunShape } from "./leaf";
