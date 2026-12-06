// Lapisan bentuk zod & konstanta skema (WP-5) — potongan 4 dari 5;
// urutan monolit asal dipertahankan agar evaluasi modul bebas siklus.
import { z } from "@hatch/space-sdk";
import type { AiGuardrails, MonthlyAggregate } from "./libS11";
import type { AmbientStrain, HealthRecords, SportsSummary } from "./libS10";
import { allTimeRecordShape, completenessDigestLenient, completenessSummaryLenient, monthlyAggregateShape, numNO, strNO } from "./leafPart1";
import { keyInfoShape, syncGateShape, syncLogEntryShape, testResultShape } from "./leafPart2";
import { ambientStatusShape } from "./leafPart3";

export const ambientCellShape = z.object({
  date: z.string(),
  weekday: z.number(),
  weekdayLabel: z.string(),
  block: z.string(),
  blockLabel: z.string(),
  range: z.string(),
  status: ambientStatusShape,
  statusLabel: strNO,
  beban: numNO,
  cakupan: numNO,
  menitTeramati: numNO,
  menitTidakDiketahui: numNO,
  menitDugaanAktivitas: numNO,
  // D127-G (aditif): label jujur "belum terbit" untuk sel hari
  // berjalan yang jendelanya melampaui bukti terbitan Garmin.
  belumTerbitMenit: numNO,
  catatanTerbit: strNO,
  activities: z.array(z.string()).nullable().optional(),
});
export const ambientBlockDefShape = z.object({
  id: z.string(),
  label: z.string(),
  range: z.string(),
});
export const ambientRingkasanShape = z.object({
  date: strNO,
  status: z.string(),
  statusLabel: strNO,
  beban: numNO,
  cakupan: numNO,
  menitTeramati: numNO,
  menitTidakDiketahui: numNO,
  menitDugaanAktivitas: numNO,
  teksCakupan: strNO,
  // D127-G (aditif): catatan agregat "belum terbit" hari berjalan.
  catatanTerbit: strNO,
  // D130-G (aditif, kontrak tanggal dinilai): tanggal yang diminta
  // run, alasan pergeseran tanggal dinilai, dan kalimat awam siap
  // tampil. Semua opsional — snapshot lama bentuk #57 tidak
  // membawanya dan tetap lolos parse tanpa perubahan perilaku.
  targetDiminta: strNO,
  digeserKarena: strNO,
  catatanTarget: strNO,
}).nullable().optional();
export const ambientMalamShape = z.object({
  date: strNO,
  range: strNO,
  status: strNO,
  menitTeramati: numNO,
  menitTidakDiketahui: numNO,
  menitDugaanAktivitas: numNO,
  teks: strNO,
}).nullable().optional();
export const ambientStrainShape = z.object({
  versi: strNO,
  namaTampilan: strNO,
  weekStart: strNO,
  target: strNO,
  blocks: z.array(ambientBlockDefShape),
  cells: z.array(ambientCellShape),
  // D130-G (aditif): `date` = tanggal sel bawaan persis dari
  // pipeline; opsional supaya snapshot lama (hanya {weekday, block})
  // tetap lolos parse.
  defaultCell: z.object({ date: z.string().nullable().optional(), weekday: z.number(), block: z.string() }).nullable().optional(),
  ringkasanTarget: ambientRingkasanShape,
  malam: ambientMalamShape,
  kalibrasi: z.object({
    hariPembandingPerBlok: z.record(z.string(), z.number()).nullable().optional(),
    catatan: strNO,
  }).nullable().optional(),
  aiInsight: strNO,
}).superRefine((val, ctx) => {
  // Penanda bentuk cara-baru-1 WAJIB: field `versi` persis
  // "cara-baru-1" dan key `ringkasanTarget` hadir. Blok cara lama
  // (v5/v6) tidak punya keduanya → parse gagal → lenient di bawah
  // mengubahnya menjadi null.
  if (val.versi !== "cara-baru-1") {
    ctx.addIssue({ code: "custom", path: ["versi"], message: "versi wajib 'cara-baru-1' (penanda bentuk Gelombang 3)" });
  }
  if (!("ringkasanTarget" in val)) {
    ctx.addIssue({ code: "custom", path: ["ringkasanTarget"], message: "ringkasanTarget wajib hadir sebagai key (penanda bentuk Gelombang 3)" });
  }
});

// Parse LENIENT (pola yang sama): blok rusak/absen → null.
export const ambientStrainLenient = z.unknown().transform((v): AmbientStrain | null => {
  if (v == null) return null;
  const p = ambientStrainShape.safeParse(v);
  return p.success ? p.data : null;
});
export const sportsZonePctShape = z.object({
  z1: numNO, z2: numNO, z3: numNO, z4: numNO, z5: numNO,
});
export const sportsBySportShape = z.object({
  sportKey: z.string(),
  label: z.string(),
  count: numNO,
  totalMinutes: numNO,
  days: z.array(z.string()),
});
export const sportsActivityShape = z.object({
  id: z.union([z.number(), z.string()]),
  sportKey: z.string(),
  title: z.string(),
  dateLabel: strNO,
  timeRange: strNO,
  durationMinutes: numNO,
  distanceKm: z.number().nullable().optional(),
  avgPace: strNO,
  avgHr: numNO,
  maxHr: numNO,
  hrZonesPct: sportsZonePctShape.nullable().optional(),
});
export const sportsSummaryShape = z.object({
  windowStart: strNO,
  windowEnd: strNO,
  totalSessions: numNO,
  totalDurationMinutes: numNO,
  totalDistanceKm: numNO,
  bySport: z.array(sportsBySportShape),
  activities: z.array(sportsActivityShape),
  aiInsight: strNO,
});

// Parse LENIENT (pola yang sama): blok rusak/absen → null (snapshot
// v1–v5 tanpa blok ini → kartu disembunyikan anggun).
export const sportsSummaryLenient = z.unknown().transform((v): SportsSummary | null => {
  if (v == null) return null;
  const p = sportsSummaryShape.safeParse(v);
  return p.success ? p.data : null;
});
export const healthRecordShape = z.object({
  id: z.union([z.number(), z.string()]),
  tanggal: z.string(),
  kategori: strNO,
  parameter: z.string(),
  nilaiAngka: numNO,
  nilaiTeks: strNO,
  satuan: strNO,
  rujukanMin: numNO,
  rujukanMaks: numNO,
  flag: strNO,
  catatan: strNO,
  sumber: strNO,
});
export const healthRecordOutOfRangeShape = z.object({
  parameter: z.string(),
  tanggal: z.string(),
  nilaiAngka: numNO,
  satuan: strNO,
  flag: strNO,
});
export const healthRecordsShape = z.object({
  records: z.array(healthRecordShape),
  ringkasanLuarRujukan: z.array(healthRecordOutOfRangeShape),
});

// Parse LENIENT (pola yang sama): blok rusak/absen → null (snapshot
// v1–v6 tanpa blok ini → panel Catatan Medis menampilkan keadaan kosong
// yang jujur dan konteks AI memakai larangan mengarang angka lab).
export const healthRecordsLenient = z.unknown().transform((v): HealthRecords | null => {
  if (v == null) return null;
  const p = healthRecordsShape.safeParse(v);
  return p.success ? p.data : null;
});
export const monthlyRangeShape = z.union([z.array(z.number()), z.string()]).nullable().optional();
export const monthlyAggregateV7Shape = z.object({
  month: z.string(),
  daysValid: numNO,
  hrvMedian: numNO,
  hrvRange: monthlyRangeShape,
  rhrMedian: numNO,
  rhrRange: monthlyRangeShape,
  sleepMedian: numNO,
  sleepRange: monthlyRangeShape,
  stressMedian: numNO,
  stressRange: monthlyRangeShape,
  respirasiTidurMedian: numNO,
  totalJarakLariKm: numNO,
  frekuensiOlahraga: numNO,
  jumlahEventJurnal: numNO,
  // Patch v0.10.2: tanggal kejadian nilai EKSTREM per metrik per bulan
  // (dihitung pipeline) — detektor kausalitas klien/server
  // (extractQueryEvidence) mengikat pertanyaan "terendah/tertinggi di
  // bulan X" langsung ke tanggalnya tanpa memindai ulang. Semua
  // opsional & nullable: snapshot v7 awal (sebelum patch pipeline yang
  // sama) belum membawanya → terbaca null/undefined, detektor jatuh ke
  // pemindaian tabel dailyHistoryCompact.
  hrvMinDate: strNO,
  hrvMaxDate: strNO,
  rhrMinDate: strNO,
  rhrMaxDate: strNO,
  sleepMinDate: strNO,
  sleepMaxDate: strNO,
  stressMinDate: strNO,
  stressMaxDate: strNO,
  sleepScoreRange: monthlyRangeShape,
  sleepScoreMinDate: strNO,
  sleepScoreMaxDate: strNO,
  // Gelombang 4: langkah median + jumlah hari valid per metrik kini
  // ikut diterbitkan di blok utama (konsumen langkah memakai
  // stepsMedian; keterangan bulan memakai nValidMetrik).
  stepsMedian: numNO,
  stepsRange: monthlyRangeShape,
  stepsMinDate: strNO,
  stepsMaxDate: strNO,
  // Paket perbaikan 2026-12-02: sleepScoreMedian ADA di blok kanonis
  // snapshot tetapi dulu tidak dideklarasikan di shape ini sehingga
  // terbuang saat simpan (kartu Tren Bulanan membaca "—" untuk Skor
  // Tidur). Kini dideklarasikan agar blok tersimpan utuh.
  sleepScoreMedian: numNO,
  nValidMetrik: z.record(z.string(), z.number()).nullable().optional(),
});
export const monthlyAggregatesShape = z.array(monthlyAggregateV7Shape);
export const monthlyAggregatesLenient = z.unknown().transform((v): MonthlyAggregate[] | null => {
  if (v == null) return null;
  const p = monthlyAggregatesShape.safeParse(v);
  return p.success ? p.data : null;
});
export const aiGuardrailsShape = z.object({
  aturan: z.object({
    minHariPerbandingan: numNO,
    minHariKorelasi: numNO,
  }).nullable().optional(),
  tanggalSakitDikecualikan: z.array(z.string()).nullable().optional(),
  catatanPerancu: z.array(z.object({ tanggal: z.string(), tipe: z.string() })).nullable().optional(),
  healthRecordsKosong: z.boolean().nullable().optional(),
  jumlahHealthRecords: numNO,
  peringatanAktif: z.array(z.string()).nullable().optional(),
  // Patch v0.10.1: lima sub-blok BARU dari ai_guardrails.py (persona
  // natural, eksplorasi eksternal, mode longgar non-medis, deep-path
  // khusus medis/MCU, mode Unhinged). SEMUA opsional & lenient —
  // snapshot produksi v7 saat ini BELUM membawanya; konteks & instruksi
  // AI jatuh ke fallback bawaan (prinsip default + daftar kata kunci
  // bawaan) selama sub-blok absen, tanpa mengubah perilaku lama.
  persona: z.object({
    gaya: strNO,
    prinsip: strNO,
  }).nullable().optional(),
  eksplorasiEksternal: z.object({
    diizinkan: z.boolean().nullable().optional(),
    prinsip: strNO,
  }).nullable().optional(),
  modeLonggarNonMedis: z.object({
    minHariKecenderungan: numNO,
    berlakuUntuk: z.array(z.string()).nullable().optional(),
  }).nullable().optional(),
  deepPathMedis: z.object({
    kataKunci: z.array(z.string()).nullable().optional(),
    aturanKetat: z.array(z.string()).nullable().optional(),
  }).nullable().optional(),
  modeUnhinged: z.object({
    personaFun: z.boolean().nullable().optional(),
    eksplorasiEksternalBebas: z.boolean().nullable().optional(),
    longgarSampelNonMedis: z.boolean().nullable().optional(),
    suhuDisarankan: numNO,
    suhuNormal: numNO,
    batasKeras: strNO,
  }).nullable().optional(),
});
export const aiGuardrailsLenient = z.unknown().transform((v): AiGuardrails | null => {
  if (v == null) return null;
  const p = aiGuardrailsShape.safeParse(v);
  return p.success ? p.data : null;
});
export const healthRecordDraftShape = z.object({
  tanggal: z.string(),
  kategori: strNO,
  parameter: z.string(),
  nilaiAngka: numNO,
  nilaiTeks: strNO,
  satuan: strNO,
  rujukanMin: numNO,
  rujukanMaks: numNO,
  flag: strNO,
  catatan: strNO,
});
export const healthRecordRequestShape = z.object({
  id: z.string(),
  type: z.enum(["tambah", "hapus"]),
  records: z.array(healthRecordDraftShape),
  recordId: z.union([z.number(), z.string()]).nullable(),
  status: z.enum(["menunggu", "diterapkan", "ditolak"]),
  message: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export const lifeEventPresetShape = z.object({
  id: z.string(),
  label: z.string(),
  kecualikanDefault: z.boolean(),
  skalaMin: z.number().nullable().optional(),
  skalaMaks: z.number().nullable().optional(),
});
export const lifeEventRequestShape = z.object({
  id: z.string(),
  kind: z.enum(["tambah", "edit", "hapus", "tolak"]),
  tanggal: z.string().nullable(),
  tipe: z.string().nullable(),
  label: z.string().nullable(),
  nilaiAngka: z.number().nullable(),
  catatan: z.string().nullable(),
  kecualikanBaseline: z.boolean(),
  eventId: z.union([z.number(), z.string()]).nullable(),
  status: z.enum(["menunggu", "diterapkan", "ditolak"]),
  message: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Field logger SI-72 — aditif & opsional agar permintaan lama
  // (pra-logger) tetap ter-parse apa adanya.
  kelas: z.string().nullable().optional(),
  jamMulai: z.string().nullable().optional(),
  jamSelesai: z.string().nullable().optional(),
  durasiDisebutMenit: z.number().nullable().optional(),
  statusKonfirmasi: z.string().nullable().optional(),
  asalPemicu: z.string().nullable().optional(),
  sumber: z.string().nullable().optional(),
  confirmed: z.boolean().nullable().optional(),
  targetId: z.union([z.number(), z.string()]).nullable().optional(),
  alasan: z.string().nullable().optional(),
});
export const freshnessSettingsShape = z.object({
  greenHours: z.number(),
  yellowHours: z.number(),
  durationWarnMinutes: z.number(),
});
export const DEFAULT_FRESHNESS_SETTINGS: z.infer<typeof freshnessSettingsShape> = {
  greenHours: 6,
  yellowHours: 24,
  durationWarnMinutes: 8,
};
export const missingRecordsShape = z.object({
  dates: z.array(z.string()),
  activityIds: z.array(z.string()),
});
export const gateStatusShape = z.enum(["lulus", "lulus_dengan_peringatan", "blokir"]);
export const blockedStateShape = z.object({
  since: z.string(),
  testId: z.string(),
  reason: z.string(),
  consecutive: z.number(),
});
export const storedGateShape = z.object({
  status: z.string().nullable(),
  blokirGagal: z.array(z.string()),
  peringatan: z.array(z.string()),
  missingRecords: missingRecordsShape.nullable(),
  syncId: z.number().nullable().optional(),
  trigger: z.string().nullable().optional(),
  at: z.string(),
  acceptedDrop: z.boolean(),
  blocked: blockedStateShape.nullable().default(null),
  // Perbaikan status muatan 2026-12-03 (insiden #63 putaran 2): jam
  // selesai gerbang menurut pipeline (syncGate.ranAt snapshot) kini ikut
  // disimpan — sebelumnya terbuang saat persist sehingga catatan
  // gerbang tersimpan hanya menyisakan stempel simpan `at`, dan pembaca
  // status tidak bisa lagi menyebut jam selesai sinkron yang termuat.
  // Opsional: catatan lama tanpa field ini terbaca null (jam selesai
  // tidak ditebak dari stempel simpan).
  ranAt: z.string().nullable().optional(),
});
export const blockedRunTestsShape = z.object({
  syncId: z.number(),
  at: z.string(),
  results: z.array(testResultShape),
});
export const failedAfterRetryShape = z.object({
  at: z.string(),
  runId: z.string(),
});
export const prunedRowsShape = z.object({
  daily_health: z.number(),
  activities: z.number(),
  activity_details: z.number(),
});
export const saveRecordShape = z.object({
  at: z.string(),
  syncId: z.number().nullable(),
  payloadBytes: z.number(),
  saveDurationMs: z.number(),
  verified: z.boolean(),
  rejected: z.boolean(),
  reason: z.string().nullable(),
  expectedSha256: z.string().nullable(),
  receivedSha256: z.string().nullable(),
  // Null pada catatan lama & pada simpanan yang ditolak (tidak ada
  // pemangkasan yang diterapkan); angka pada simpanan yang berhasil.
  prunedRows: prunedRowsShape.nullable().optional(),
});
export const historyDigestDayShape = z.object({
  steps: numNO,
  restingHeartRate: numNO,
  stressAvg: numNO,
  sleepSeconds: numNO,
  sleepScore: numNO,
  hrvLastNightAvg: numNO,
  bodyBatteryMax: numNO,
});
export const pipelineTestsShape = z.object({
  ranAt: z.string(),
  runner: z.string(),
  referenceDate: z.string(),
  durationMs: z.number(),
  results: z.array(testResultShape),
  historyDigest: z.record(z.string(), historyDigestDayShape),
  historyRange: z.object({
    firstDate: z.string().nullable(),
    lastDate: z.string().nullable(),
    totalDays: z.number(),
    totalActivities: z.number(),
    firstActivityStart: z.string().nullable().optional(),
  }),
  // Nilai rentang PENUH dari history.db (fungsi pipeline yang sama, BUKAN
  // acuan beku) — dipakai tes Space R03/R04 untuk memeriksa konsistensi
  // layers Space terhadap history.db pada rentang yang sama persis.
  monthlyAggregates: z.array(monthlyAggregateShape).optional(),
  allTimeRecords: z.array(allTimeRecordShape).optional(),
  // Step 0.3: info kedaluwarsa key (dari config.json pipeline), hasil gerbang
  // sinkron terakhir (D9), dan 20 log sinkron terakhir dari history.db.
  keyInfo: keyInfoShape.optional(),
  syncGate: syncGateShape.nullable().optional(),
  syncLog: z.array(syncLogEntryShape).optional(),
  // Step 0.5 v2.3: digest status kelengkapan 14 hari terakhir dari
  // history.db ({tanggal: {malam, siang}}) — acuan tes Space C04 — dan
  // ringkasan kelengkapan rentang penuh (bentuk sama dengan
  // completenessSummary tingkat snapshot).
  completenessDigest: completenessDigestLenient,
  completenessSummary: completenessSummaryLenient.optional(),
});
export const pipelineTestsRampingShape = z.object({
  syncLog: z.array(syncLogEntryShape).optional(),
}).strict();
export const clientErrorShape = z.object({
  at: z.string(),
  message: z.string(),
  source: z.string(),
});
export const spaceRunShape = z.object({
  ranAt: z.string(),
  durationMs: z.number(),
  results: z.array(testResultShape),
});
export const syncStatusLiveShape = z.object({
  tersedia: z.boolean(),
  status: z.string().nullable(),
  gate: z.string().nullable(),
  syncId: z.number().nullable(),
  trigger: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
  countsNew: z.number().nullable(),
  countsChanged: z.number().nullable(),
  countsSame: z.number().nullable(),
  error: z.string().nullable(),
  alasan: z.string().nullable(),
  peringatanCount: z.number(),
});
