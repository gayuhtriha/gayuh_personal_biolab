// Lapisan bentuk zod & konstanta skema (WP-5) — potongan 2 dari 5;
// urutan monolit asal dipertahankan agar evaluasi modul bebas siklus.
import { z } from "@hatch/space-sdk";
import type { SnapshotInsights } from "./libS02";
import type { Baselines, OlahragaInfo } from "./libS03";
import type { KonteksChat, PenghubungKejadian, WawasanAtAGlance } from "./libS05";
import type { FiturGelombang1, LifeEvents, PhysicalStrain } from "./libS04";
import { insightsExtremeHoursShape, insightsExtremeValueShape, numNO, strNO } from "./leafPart1";

export const snapshotInsightsShape = z.object({
  periodStart: z.string(),
  periodEnd: z.string(),
  days: z.number(),
  averages: z.object({
    steps: z.number().nullable(), sleepHours: z.number().nullable(), sleepScore: z.number().nullable(),
    hrvMs: z.number().nullable(), restingHr: z.number().nullable(), stressAvg: z.number().nullable(),
    bodyBatteryMax: z.number().nullable(),
  }),
  // Step 0.8 (D33): jumlah hari VALID (non-null) yang dipakai penyebut
  // tiap rata-rata di atas — hari null/BELUM_TERSINKRON dikeluarkan dari
  // perhitungan pipeline, bukan dihitung 0. Opsional: snapshot v1/v2
  // tanpa field ini tetap sah.
  averagesN: z.record(z.string(), z.number()).nullable().optional(),
  counts: z.object({ daysWithSteps: z.number(), shortNights: z.number() }),
  stress: z.object({
    avg: z.number().nullable(),
    label: z.string().nullable(),
    zoneDays: z.array(z.object({ label: z.string(), count: z.number() })),
  }),
  extremes: z.object({
    stepsBest: insightsExtremeValueShape.nullable(),
    stepsWorst: insightsExtremeValueShape.nullable(),
    sleepLongest: insightsExtremeHoursShape.nullable(),
    sleepShortest: insightsExtremeHoursShape.nullable(),
  }),
  footers: z.object({
    steps: z.string(), sleep: z.string(), hrv: z.string(),
    stress: z.string(), heartRate: z.string(), bodyBattery: z.string(),
  }),
  texts: z.array(z.string()),
});

// Parse LENIENT (pola config/followup Step 0.6a): blok rusak/absen → null
// (snapshot lama), bukan menggagalkan parse seluruh payload.
export const snapshotInsightsLenient = z.unknown().transform((v): SnapshotInsights | null => {
  if (v == null) return null;
  const p = snapshotInsightsShape.safeParse(v);
  return p.success ? p.data : null;
});
export const checkValueShape = z.union([z.string(), z.number()]).transform((v) => String(v));
export const testCheckShape = z.object({
  label: z.string(),
  expected: checkValueShape,
  actual: checkValueShape,
  ok: z.boolean(),
  level: z.enum(["ok", "warn", "fail", "skip"]).optional(),
});
export const testResultShape = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  // Kelas tes menurut D9 (Step 0.3): "blokir" menahan snapshot bila gagal,
  // "peringatan" hanya ditandai merah. Diisi tests_pipeline.py; tes Space
  // tidak mengisinya.
  kelas: z.string().optional(),
  status: z.enum(["PASS", "WARN", "FAIL", "SKIP"]),
  expected: z.string(),
  actual: z.string(),
  durationMs: z.number(),
  checks: z.array(testCheckShape).optional(),
});

// ---------- Step 0.3: key, gerbang sinkron, log sinkron, status run ----------
// Semua nilai ini dihitung pipeline (sync.py / tests_pipeline.py) dan tiba di
// Space sebagai bagian payload pipelineTests — Space hanya menampilkan.
export const keyInfoShape = z.object({
  expiryDate: z.string().nullable(),
  daysRemaining: z.number().nullable(),
});
export const syncGateShape = z.object({
  status: z.string().nullable().optional(),
  exitCode: z.number().nullable().optional(),
  syncId: z.number().nullable().optional(),
  trigger: z.string().nullable().optional(),
  startedAt: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
  durationMs: z.number().nullable().optional(),
  ranAt: z.string().nullable().optional(),
  peringatan: z.array(z.string()).optional(),
  blokirGagal: z.array(z.string()).optional(),
  error: z.string().nullable().optional(),
});
export const syncLogEntryShape = z.object({
  id: z.number(),
  started_at: z.string().nullable().optional(),
  finished_at: z.string().nullable().optional(),
  duration_ms: z.number().nullable().optional(),
  trigger_source: z.string().nullable().optional(),
  endpoints: z.array(z.string()).optional(),
  // Step 0.7 (payload v2): entri kini membawa indeks ke kamus endpoint
  // tingkat snapshot (`syncLogEndpoints`) BUKAN daftar string. Keduanya
  // opsional: v1 (endpoints) dan v2 (endpointIdx) sama-sama sah; keluaran
  // action selalu mengembalikan `endpoints` TERURAI (decodeSyncLogEntry).
  endpointIdx: z.array(z.number()).optional(),
  new_records: z.number().nullable().optional(),
  changed_records: z.number().nullable().optional(),
  same_records: z.number().nullable().optional(),
  status: z.string(),
  gate: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
});
export const syncTriggerShape = z.enum(["manual", "otomatis", "dibuka", "otomatis-susulan"]);
export const runRecordShape = z.object({
  id: z.string(),
  kind: z.enum(["refresh", "rerun", "resync", "key", "accept", "kelengkapan"]),
  label: z.string(),
  status: z.enum(["berjalan", "selesai", "gagal"]),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  message: z.string().nullable(),
  trigger: syncTriggerShape.nullable().optional(),
  retryOf: z.string().nullable().optional(),
  retriedBy: z.string().nullable().optional(),
  sweepFailed: z.boolean().optional(),
  // Step 0.5b (D22): run sinkron yang SELESAI dengan gerbang blokir ditandai
  // di sini (lewat finishRun) — sweep TIDAK boleh membuat retry otomatis
  // untuk run seperti ini; hanya run hilang/senyap yang di-retry.
  gateBlocked: z.boolean().optional(),
  days: z.number().nullable().optional(),
  // Step 0.6a: tanggal target blok followup untuk run ber-pemicu
  // "otomatis-susulan" — dipakai getDashboard menghitung percobaan susulan
  // per tanggal terhadap config.susulan.maksPercobaan.
  followupDate: z.string().nullable().optional(),
  // Perbaikan pengawas 2026-12-03: hanya diisi pada run coba-ulang yang
  // dibuat sweep dari bukti pipeline SELESAI SUKSES — nomor sinkron yang
  // hasilnya sudah terbit dan harus DIMUAT run ini lewat
  // saveSnapshotByRef, TANPA menjalankan sync.py ulang. Null/absen pada
  // semua run lain (termasuk coba-ulang biasa yang menjalankan sync.py).
  loadSyncId: z.number().nullable().optional(),
});
export const olahragaInfoShape = z.object({
  unknownTypes: z.array(z.object({ type: z.string(), count: z.number() })),
});

// Parse LENIENT (pola config/followup): blok rusak/absen → null (snapshot
// v1 tanpa blok ini), bukan menggagalkan parse seluruh payload.
export const olahragaInfoLenient = z.unknown().transform((v): OlahragaInfo | null => {
  if (v == null) return null;
  const p = olahragaInfoShape.safeParse(v);
  return p.success ? p.data : null;
});
export const nadaWarnaShape = z.enum(["positif", "netral", "perhatian"]);
export const selisihTargetShape = z.object({
  targetJam: numNO,
  selisihMenit: numNO,
  teks: strNO,
});
export const baselineMetricShape = z.object({
  baseline: numNO,
  sdRobust: numNO,
  rentangNormal: z.array(z.number()).nullable().optional(),
  n: numNO,
  nilai: numNO,
  zScore: numNO,
  posisi: strNO,
  status: z.string(),
  satuan: strNO,
  // Step 0.9 (D35): pembacaan semantik dari pipeline — label makna, nada
  // warna pil, posisi persen titik gauge (0–100), dan teks rentang ramah
  // baca. Semua null/absen pada snapshot v1–v3 dan bila status bukan
  // "aktif"; Space TIDAK menghitung polaritas apa pun sendiri.
  labelMakna: strNO,
  nadaWarna: nadaWarnaShape.nullable().optional(),
  posisiPersen: numNO,
  rentangTeks: strNO,
  // Step 0.9: hanya metrik tidur yang membawanya.
  selisihTarget: selisihTargetShape.nullable().optional(),
  // Step v1.0 (payload v6): field SKALA batang rentang baseline gaya
  // Garmin — skala luar realistis (baseline ± 2,5 SD robust, dijepit
  // batas fisiologis), posisi pita kebiasaan 28h & garis median pada
  // skala itu, semuanya persen 0–100 DIHITUNG PIPELINE. posisiPersen di
  // v6 adalah posisi nilai pada skala lebar ini (dijepit 3–97), BUKAN
  // lagi posisi di dalam pita ±1 SD. Semua null/absen pada snapshot
  // v1–v5 → komponen BaselineRangeBar tidak tampil (anggun).
  scaleMin: numNO,
  scaleMax: numNO,
  scaleMinTeks: strNO,
  scaleMaxTeks: strNO,
  bandStartPct: numNO,
  bandEndPct: numNO,
  medianPct: numNO,
});
export const baselineDayShape = z.object({
  zScore: numNO,
  posisi: strNO,
  status: z.string(),
  // Step 0.9 (D35): pembacaan semantik per tanggal (sama seperti metrik).
  labelMakna: strNO,
  nadaWarna: nadaWarnaShape.nullable().optional(),
  posisiPersen: numNO,
  // Step v1.0 (payload v6): field skala yang sama seperti metrik target
  // (untuk tanggal itu) — null/absen pada snapshot v1–v5.
  scaleMin: numNO,
  scaleMax: numNO,
  scaleMinTeks: strNO,
  scaleMaxTeks: strNO,
  bandStartPct: numNO,
  bandEndPct: numNO,
  medianPct: numNO,
});
export const baselinesShape = z.object({
  // Gelombang 4 (C6): label sumber rentang personal dari pipeline
  // ("Rentang personal dari kebiasaanmu").
  sumberRentang: strNO,
  target: z.string(),
  metrik: z.record(z.string(), baselineMetricShape),
  harian: z.record(z.string(), z.record(z.string(), baselineDayShape)),
});

// Parse LENIENT (pola yang sama): blok rusak/absen → null (snapshot
// v1/v2 tanpa blok ini), bukan menggagalkan parse seluruh payload.
export const baselinesLenient = z.unknown().transform((v): Baselines | null => {
  if (v == null) return null;
  const p = baselinesShape.safeParse(v);
  return p.success ? p.data : null;
});
export const lifeEventShape = z.object({
  id: z.union([z.number(), z.string()]),
  tanggal: z.string(),
  tipe: z.string(),
  label: z.string(),
  nilaiAngka: numNO,
  catatan: strNO,
  kecualikanBaseline: z.boolean().nullable().optional(),
  sumber: strNO,
  // SI-72 (D167-G): field Logger Konteks aditif dari pipeline
  // (schemaVersion snapshot TETAP 7) — jam yang dinyatakan user,
  // durasiMenit DIHITUNG pipeline dari jam, status konfirmasi
  // berjenjang, asal pemicu, dan stempel dibuat. Opsional agar entri
  // pra-logger (snapshot lama) tetap ter-parse apa adanya.
  jamMulai: strNO.optional(),
  jamSelesai: strNO.optional(),
  durasiMenit: numNO.optional(),
  statusKonfirmasi: strNO.optional(),
  asalPemicu: strNO.optional(),
  dibuatPada: strNO.optional(),
});
export const lifeEventsShape = z.object({
  events: z.array(lifeEventShape),
  tanggalDikecualikan: z.array(z.string()),
});

// Parse LENIENT (pola baselines): blok rusak/absen → null (snapshot
// v1–v3 tanpa blok ini), bukan menggagalkan parse seluruh payload.
export const lifeEventsLenient = z.unknown().transform((v): LifeEvents | null => {
  if (v == null) return null;
  const p = lifeEventsShape.safeParse(v);
  return p.success ? p.data : null;
});
export const strainDayShape = z.object({
  date: z.string(),
  x: numNO,
  y: numNO,
  quadrant: strNO,
  quadrantLabel: strNO,
  valid: z.boolean(),
});
export const strainTodayShape = z.object({
  date: z.string(),
  x: numNO,
  y: numNO,
  quadrant: strNO,
  quadrantLabel: strNO,
  acwr: numNO,
  sleepDebtHours: numNO,
});
export const physicalStrainShape = z.object({
  target: strNO,
  acwr: numNO,
  // Gelombang 4 butir 3: acwr kini bisa null (hari-hari pertama) —
  // acwrLabel ("belum cukup data") tampil sebagai teks, BUKAN angka
  // 1,0 dan BUKAN zona "seimbang"; cakupanLabel = jendela data label
  // beban; info.hariParsialKronis untuk expander.
  acwrLabel: strNO,
  acwrFallback: z.boolean().nullable().optional(),
  cakupanLabel: z.object({ dari: strNO, sampai: strNO, nHariValid: numNO }).nullable().optional(),
  info: z.object({ hariParsialKronis: numNO }).nullable().optional(),
  sleepDebtHours: numNO,
  trajectoryPattern: strNO,
  trajectoryPatternLabel: strNO,
  subDiagnosis: strNO,
  subDiagnosisLabel: strNO,
  aiPrescription: strNO,
  days: z.array(strainDayShape),
  today: strainTodayShape.nullable().optional(),
});

// Parse LENIENT (pola baselines/lifeEvents): blok rusak/absen → null
// (snapshot v1–v4 tanpa blok ini → kartu disembunyikan anggun).
export const physicalStrainLenient = z.unknown().transform((v): PhysicalStrain | null => {
  if (v == null) return null;
  const p = physicalStrainShape.safeParse(v);
  return p.success ? p.data : null;
});
export const gelombang1SinyalShape = z.object({
  label: z.string(),
  satuan: z.string(),
  nilai: numNO,
  median28: numNO,
  sdRobust: numNO,
  z: numNO,
  nJendela: numNO,
  menyimpangBuruk: z.boolean(),
  kalibrasi: z.boolean(),
});
export const gelombang1TrenSdShape = z.object({
  sd7Terakhir: numNO,
  sd7Sebelumnya: numNO,
  selisihMenit: numNO,
}).nullable().optional();
export const gelombang1SdTidurShape = z.object({
  sdMenit: numNO,
  trenSd7Vs7Menit: gelombang1TrenSdShape,
});
export const fiturGelombang1Shape = z.object({
  versi: z.number(),
  sumber: strNO,
  tanggalTerakhir: strNO,
  f01DeviasiMultiSinyal: z.object({
    label: z.string(),
    tanggal: strNO,
    aktif: z.boolean(),
    hariBerurutan: numNO,
    jumlahSinyalBuruk: numNO,
    sinyal: z.record(z.string(), gelombang1SinyalShape),
    kemarin: z.object({
      tanggal: strNO,
      jumlahSinyalBuruk: numNO,
      aktif: z.boolean(),
    }).nullable().optional(),
    riwayat7Hari: z.array(z.object({
      tanggal: z.string(),
      jumlahSinyalBuruk: numNO,
      aktif: z.boolean(),
    })),
    catatan: strNO,
  }).nullable().optional(),
  f02KeteraturanTidur: z.object({
    jendelaHari: numNO,
    nValid: numNO,
    tanggalAkhir: strNO,
    // Gelombang 4 butir 6: jendela malam yang benar-benar tercatat.
    malamTercatatDari: strNO,
    malamTercatatSampai: strNO,
    jamMulaiTidur: gelombang1SdTidurShape.nullable().optional(),
    jamBangun: gelombang1SdTidurShape.nullable().optional(),
    titikTengahTidur: gelombang1SdTidurShape.nullable().optional(),
    // SI-15 (D142-G): geser titik-tengah tidur hari bebas vs hari
    // kerja dari pipeline. Blok lama tanpa field ini tetap sah.
    // Angka ini TIDAK pernah dilabeli "SRI" di Space.
    socialJetlag: z.object({
      selisihMenit: numNO,
      titikTengahHariKerja: strNO,
      titikTengahHariBebas: strNO,
      nHariKerja: numNO,
      nHariBebas: numNO,
      arah: strNO,
      label: strNO,
      catatan: strNO,
    }).nullable().optional(),
    catatan: strNO,
  }).nullable().optional(),
  f03HutangTidurPeluruhan: z.object({
    tanggal: strNO,
    hutangJam: numNO,
    // Gelombang 4 butir 1: teks utama hutang kini kalimat awam siap
    // tampil dari pipeline (hutangTeks) + rentang jujur tiga kecepatan
    // luruh (rentangHutangJam) sebagai angka kunci menonjol.
    hutangTeks: strNO,
    rentangHutangJam: z.object({
      bawahJam: numNO,
      atasJam: numNO,
      perParuhWaktuHari: z.record(z.string(), z.number()).nullable().optional(),
    }).nullable().optional(),
    // SI-16 (D142-G): defisit 7 malam TERUKUR (angka depan baru) +
    // pita model kualitatif (turun ke expander) + label kejujuran +
    // jembatan dua model hutang. Blok lama tanpa field ini tetap
    // sah — kartu jatuh kembali ke penyajian warisan.
    defisit7MalamTerukurJam: numNO,
    defisit7MalamRincian: z.array(z.object({
      tanggal: z.string(),
      durasiJam: numNO,
      defisitJam: numNO,
    })).nullable().optional(),
    defisit7MalamTeks: strNO,
    pitaModelKualitatif: z.object({
      label: strNO,
      hutangModelJam: numNO,
      rentangJam: z.object({
        bawahJam: numNO,
        atasJam: numNO,
        perParuhWaktuHari: z.record(z.string(), z.number()).nullable().optional(),
      }).nullable().optional(),
      catatan: strNO,
    }).nullable().optional(),
    labelKejujuran: strNO,
    jembatanModelHutang: strNO,
    defisitSemalamJam: numNO,
    kebutuhanTidurJam: numNO,
    paruhWaktuHari: numNO,
    riwayat7Hari: z.array(z.object({
      tanggal: z.string(),
      hutangJam: numNO,
    })),
    catatan: strNO,
  }).nullable().optional(),
  f04TransparansiBodyBattery: z.object({
    tanggal: strNO,
    bodyBattery: z.object({
      nilai: z.object({
        maks: numNO,
        min: numNO,
        terakhir: numNO,
        terisi: numNO,
        terkuras: numNO,
      }).nullable().optional(),
      komponenMentah: z.object({
        hrvMs: numNO,
        rhrBpm: numNO,
        stresRataRata: numNO,
        tidurJam: numNO,
        langkah: numNO,
      }).nullable().optional(),
      label: strNO,
    }).nullable().optional(),
    stres: z.object({
      nilai: numNO,
      label: strNO,
    }).nullable().optional(),
  }).nullable().optional(),
  f05PanelMingguan: z.object({
    tanggalAkhir: strNO,
    jendelaHari: numNO,
    tidurJam: z.object({ rataRata: numNO, n: numNO }).nullable().optional(),
    rhrBpm: z.object({ rataRata: numNO, n: numNO }).nullable().optional(),
    hrvMs: z.object({ rataRata: numNO, n: numNO }).nullable().optional(),
    respirasiTidur: z.object({ rataRata: numNO, n: numNO }).nullable().optional(),
    stres: z.object({
      rataRata7Hari: numNO,
      n: numNO,
      rataRata7HariSebelumnya: numNO,
      nSebelumnya: numNO,
      selisih: numNO,
    }).nullable().optional(),
    catatan: strNO,
  }).nullable().optional(),
});

// Parse LENIENT (pola physicalStrain): blok rusak/absen → null (snapshot
// sebelum Gelombang 1 → semua kartu F01–F05 disembunyikan anggun).
export const fiturGelombang1Lenient = z.unknown().transform((v): FiturGelombang1 | null => {
  if (v == null) return null;
  const p = fiturGelombang1Shape.safeParse(v);
  return p.success ? p.data : null;
});
export const wawasanItemShape = z.object({
  id: z.string(),
  kategori: z.string(),
  judul: z.string(),
  ringkasan: z.string(),
  // Gelombang 4 butir 2: nilai sah keempat "sedang dipantau" (tingkat
  // tengah di antara baik & perhatian, chip kuning lembut).
  tingkat: z.enum(["baik", "perhatian", "prioritas", "sedang dipantau"]),
  dasar: strNO,
  angkaKunci: z.record(z.string(), z.unknown()),
  saran: strNO,
  tampil: z.boolean(),
  label: strNO,
});
export const wawasanAtAGlanceShape = z.object({
  versi: z.number(),
  sumber: strNO,
  tanggal: strNO,
  maksTampil: numNO,
  jumlahItem: numNO,
  jumlahTampil: numNO,
  item: z.array(wawasanItemShape),
  catatan: strNO,
});

// Parse LENIENT (pola fiturGelombang1): blok rusak/absen → null (snapshot
// sebelum Gelombang 2 → strip wawasan tidak dirender dan grid metrik
// tampil terbuka sebagai tampilan utama).
export const wawasanAtAGlanceLenient = z.unknown().transform((v): WawasanAtAGlance | null => {
  if (v == null) return null;
  const p = wawasanAtAGlanceShape.safeParse(v);
  return p.success ? p.data : null;
});
export const konteksChatShape = z.object({
  berkas: strNO,
  perkiraanToken: numNO,
  anggaranToken: numNO,
  ukuranByte: numNO,
  heuristikToken: strNO,
});
export const konteksChatLenient = z.unknown().transform((v): KonteksChat | null => {
  if (v == null) return null;
  const p = konteksChatShape.safeParse(v);
  return p.success ? p.data : null;
});
export const penghubungPolaShape = z.object({
  id: z.string(),
  kutipan: z.string(),
});
export const penghubungKejadianShape = z.object({
  versi: numNO,
  jumlahDiuji: numNO,
  jumlahTerbit: numNO,
  jumlahDitahan: numNO,
  pola: z.array(penghubungPolaShape),
});
export const penghubungKejadianLenient = z.unknown().transform((v): PenghubungKejadian | null => {
  if (v == null) return null;
  const p = penghubungKejadianShape.safeParse(v);
  return p.success ? p.data : null;
});
