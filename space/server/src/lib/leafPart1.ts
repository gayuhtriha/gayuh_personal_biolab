// Lapisan bentuk zod & konstanta skema (WP-5) — potongan 1 dari 5;
// urutan monolit asal dipertahankan agar evaluasi modul bebas siklus.
import { z } from "@hatch/space-sdk";
import type { CompletenessSummary, DayCompleteness, FollowupState, SnapshotConfig } from "./libS01";

export const malamStatusShape = z.enum(["LENGKAP", "PARSIAL", "KOSONG", "BERJALAN"]);
export const siangStatusShape = z.enum(["PENUH", "STANDAR", "PARSIAL", "KOSONG", "BERJALAN"]);
export const penandaShape = z.object({
  jenis: z.string(),
  detail: z.string(),
});
export const dayCompletenessShape = z.object({
  malam: z.object({ status: malamStatusShape, reasons: z.array(z.string()) }),
  siang: z.object({ status: siangStatusShape, reasons: z.array(z.string()) }),
  penanda: z.array(penandaShape),
  jamPakaiBangun: z.number().nullable(),
  jamBangun: z.number().nullable(),
  cakupanBangunPct: z.number().nullable(),
  // Step 0.5c (B3/D21): kontrak baru pipeline — status malam/siang di atas
  // adalah status DASAR (tidak pernah lagi "BERJALAN" dari pipeline);
  // `berjalan` adalah flag terpisah (true hanya untuk tanggal asOf
  // snapshot) dan status BERJALAN dihitung SAAT TAMPIL oleh klien dari
  // flag ini + tanggal baris vs hari ini (Asia/Jakarta). `finality` adalah
  // finalitas D21 tanggal itu ("FINAL"/"SEMENTARA"/null = belum terlacak).
  // Keduanya opsional: snapshot lama tanpa field ini tetap terbaca.
  berjalan: z.boolean().nullable().optional(),
  finality: z.enum(["FINAL", "SEMENTARA"]).nullable().optional(),
});
export const completenessThresholdsShape = z.object({
  siang_penuh_cakupan: z.number(),
  siang_standar_jam: z.number(),
  siang_parsial_jam: z.number(),
  konfirmasi_tidur_jam: z.number(),
  deviasi_pola_jam: z.number(),
  toleransi_proksi_menit: z.number(),
  jendela_profil_hari: z.number(),
});
export const stressRangeShape = z.object({ min: z.number(), max: z.number(), label: z.string() });
export const snapshotConfigShape = z.object({
  version: z.number(),
  updatedAt: z.string(),
  source: z.string(),
  reason: z.string(),
  label: z.object({
    stres: z.array(stressRangeShape),
    hrv: z.array(z.string()),
    faseTidur: z.array(z.string()),
  }),
  kelengkapan: completenessThresholdsShape,
  kesegaran: z.object({ hijauJam: z.number(), kuningJam: z.number(), durasiWarnMenit: z.number() }),
  pribadi: z.object({
    hrMaks: z.number().nullable(),
    kebutuhanTidurJam: z.number(),
    zonaHR: z.unknown().nullable().optional(),
    // Step 0.7: ambang outlier HR dari config (default pipeline 200 bpm);
    // opsional agar config v1/v2 tersimpan tetap terbaca.
    hrOutlierBatas: z.number().nullable().optional(),
  }),
  // D185-G Bagian 3(a): profil perangkat yang DICATAT PENGGUNA (nama jam
  // + versi firmware dari menu About di jam) — opsional, default null,
  // tampil di laporan berlabel "(dicatat pengguna)". Opsional + nullable
  // agar config v9 tersimpan (tanpa blok ini) tetap terbaca.
  profil_perangkat: z.object({
    nama_perangkat: z.string().max(80, "Nama jam maksimal 80 karakter").nullable(),
    versi_firmware: z.string().max(40, "Versi firmware maksimal 40 karakter").nullable(),
  }).nullable().optional(),
  // Step 0.7: peta 8 kategori olahraga baku dari config.json (id + label);
  // opsional agar config lama tanpa blok ini tetap terbaca.
  olahraga: z.object({
    kategori: z.array(z.object({ id: z.string(), label: z.string() })),
  }).nullable().optional(),
  // Step 0.9 (D36): preset tag Jurnal life_events dari config.json —
  // daftar tipe + label + default pengecualian baseline + skala nilai
  // (perasaan_pagi 1–5). Opsional agar config v1–v4 tersimpan tetap
  // terbaca; formulir Jurnal memakai FALLBACK_LIFE_EVENT_PRESETS selama
  // blok ini belum tersimpan.
  lifeEvents: z.object({
    preset: z.array(z.object({
      id: z.string(),
      label: z.string(),
      kecualikanDefault: z.boolean(),
      skalaMin: z.number().nullable().optional(),
      skalaMaks: z.number().nullable().optional(),
    })),
  }).nullable().optional(),
  susulan: z.object({ batasJamPagi: z.string(), intervalMenit: z.number(), maksPercobaan: z.number() }),
  format: z.object({ desimal: z.string(), ribuan: z.string(), zonaWaktu: z.string() }).nullable().optional(),
  keyExpiryDate: z.string(),
});
export const followupShape = z.object({
  perlu: z.boolean(),
  berhenti: z.boolean(),
  ditahan: z.boolean(),
  alasan: z.string(),
  percobaanHariIni: z.number(),
  untukTanggal: z.string(),
  dihitungPada: z.string(),
});

// Parse LENIENT untuk blok config/followup pada batas berkas/payload:
// bentuk rusak/absen → null (dianggap snapshot lama tanpa blok ini), bukan
// menggagalkan parse seluruh payload.
export const snapshotConfigLenient = z.unknown().transform((v): SnapshotConfig | null => {
  if (v == null) return null;
  const p = snapshotConfigShape.safeParse(v);
  return p.success ? p.data : null;
});
export const followupLenient = z.unknown().transform((v): FollowupState | null => {
  if (v == null) return null;
  const p = followupShape.safeParse(v);
  return p.success ? p.data : null;
});
export const settingsChangesShape = z.object({
  pribadi: z.object({
    hrMaks: z.number().int().min(30, "HR maks di luar rentang wajar (30–250)").max(250, "HR maks di luar rentang wajar (30–250)").nullable().optional(),
    kebutuhanTidurJam: z.number().min(3, "Kebutuhan tidur di luar rentang wajar (3–16 jam)").max(16, "Kebutuhan tidur di luar rentang wajar (3–16 jam)").optional(),
  }).optional(),
  // D185-G Bagian 3(a): profil perangkat (nama jam + versi firmware,
  // dicatat pengguna dari menu About di jam). String kosong dari form
  // diterjemahkan klien menjadi null (hapus catatan); null diratakan
  // flattenSettingsChanges menjadi "null" untuk --set config_store.py.
  // Batas panjang dijaga di sini (server) dan di form (klien).
  profil_perangkat: z.object({
    nama_perangkat: z.string().trim().min(1, "Nama jam tidak boleh kosong — kosongkan lewat null (hapus catatan)").max(80, "Nama jam maksimal 80 karakter").nullable().optional(),
    versi_firmware: z.string().trim().min(1, "Versi firmware tidak boleh kosong — kosongkan lewat null (hapus catatan)").max(40, "Versi firmware maksimal 40 karakter").nullable().optional(),
  }).optional(),
  kelengkapan: z.object({
    siang_penuh_cakupan: z.number().min(0.5, "Cakupan PENUH harus 0,5–1").max(1, "Cakupan PENUH harus 0,5–1").optional(),
    siang_standar_jam: z.number().min(0).max(24, "Jam standar harus 0–24").optional(),
    siang_parsial_jam: z.number().min(0).max(24, "Jam parsial harus 0–24").optional(),
    konfirmasi_tidur_jam: z.number().min(0).max(24, "Jam konfirmasi tidur harus 0–24").optional(),
    deviasi_pola_jam: z.number().min(0).max(24, "Jam deviasi pola harus 0–24").optional(),
    toleransi_proksi_menit: z.number().min(0).max(600, "Toleransi proksi harus 0–600 menit").optional(),
    jendela_profil_hari: z.number().int().min(1).max(90, "Jendela profil harus 1–90 hari").optional(),
  }).optional(),
  kesegaran: z.object({
    hijauJam: z.number().int().min(1, "Ambang hijau harus 1–72 jam").max(72, "Ambang hijau harus 1–72 jam").optional(),
    kuningJam: z.number().int().min(2, "Ambang kuning harus 2–336 jam").max(336, "Ambang kuning harus 2–336 jam").optional(),
    durasiWarnMenit: z.number().int().min(1, "Ambang WARN durasi harus 1–120 menit").max(120, "Ambang WARN durasi harus 1–120 menit").optional(),
  }).optional(),
  keyExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal kedaluwarsa harus YYYY-MM-DD").optional(),
});
export const settingsRequestShape = z.object({
  id: z.string(),
  kind: z.enum(["set", "reset"]),
  changes: settingsChangesShape.nullable(),
  // Daftar "--set jalur=nilai" siap pakai untuk CLI config_store.py —
  // dihitung fungsi murni prepareSettingsCliPlan saat permintaan dibuat
  // (agen menjalankannya apa adanya; kosong untuk permintaan reset).
  setArgs: z.array(z.string()),
  expectedVersion: z.number().nullable(),
  source: z.literal("pengaturan"),
  status: z.enum(["menunggu", "diterapkan", "ditolak"]),
  message: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export const calibrationGapShape = z.object({
  celahJam: z.number().nullable().optional(),
  batas: z.number().nullable().optional(),
  diBawah: z.number().nullable().optional(),
  diAtas: z.number().nullable().optional(),
  nilaiBawah: z.number().nullable().optional(),
  nilaiAtas: z.number().nullable().optional(),
});
export const calibrationRecordShape = z.object({
  id: z.number(),
  jenis: z.string(),
  status: z.string(),
  thresholdsLama: z.record(z.string(), z.number()),
  thresholdsKandidat: z.record(z.string(), z.number()),
  dataPendukung: z.object({
    nHari: z.number().nullable().optional(),
    celahStandar: calibrationGapShape.nullable().optional(),
    celahParsial: calibrationGapShape.nullable().optional(),
    celahParsialCatatan: z.string().nullable().optional(),
    catatan: z.string().nullable().optional(),
  }),
  alasan: z.string().nullable().optional(),
  shadowSelesai: z.string().nullable().optional(),
});
export const completenessSummaryShape = z.object({
  ruleVersion: z.string(),
  thresholds: completenessThresholdsShape,
  // Step 0.5c (D21): ringkasan finalitas agregat dari pipeline — ditampilkan
  // apa adanya di Diagnostik. Opsional: snapshot lama tidak membawanya.
  finality: z.object({
    terlacak: z.boolean(),
    jumlahFinal: z.number(),
    jumlahSementara: z.number(),
  }).nullable().optional(),
  totalDays: z.number(),
  countsMalam: z.object({
    LENGKAP: z.number(),
    PARSIAL: z.number(),
    KOSONG: z.number(),
    BERJALAN: z.number(),
  }),
  countsSiang: z.object({
    PENUH: z.number(),
    STANDAR: z.number(),
    PARSIAL: z.number(),
    KOSONG: z.number(),
    BERJALAN: z.number(),
  }),
  partialDays: z.array(z.object({
    date: z.string(),
    dimensi: z.enum(["malam", "siang"]),
    status: z.string(),
    reasons: z.array(z.string()),
  })),
  confirmationQueue: z.array(z.object({
    date: z.string(),
    penanda: z.array(penandaShape),
    statusMalam: malamStatusShape,
    statusSiang: siangStatusShape,
  })),
  answeredConfirmations: z.array(z.object({
    date: z.string(),
    penanda: z.string(),
    jawaban: z.string(),
    createdAt: z.string(),
  })).nullable().optional(),
  histogram: z.object({
    kerja: z.array(z.number()),
    pekan: z.array(z.number()),
  }),
  profile: z.object({
    jendelaHari: z.number(),
    medianKerja: z.number().nullable(),
    medianPekan: z.number().nullable(),
    nKerja: z.number(),
    nPekan: z.number(),
  }),
  confirmationStats28d: z.object({
    tepat: z.number(),
    tidakTepat: z.number(),
    tanpaNilai: z.number(),
  }).optional(),
  calibration: z.object({
    pending: calibrationRecordShape.nullable(),
    shadow: calibrationRecordShape.nullable(),
    lastApplied: calibrationRecordShape.nullable(),
    notice: z.string().nullable(),
  }),
});

// Bentuk LENIENT untuk batas-batas parse (snapshot di disk, payload tes
// pipeline, payload diagnostics tersimpan): nilai berbentuk v1 (atau rusak)
// diubah menjadi null/undefined, BUKAN menggagalkan parse seluruh payload —
// data v1 dianggap "tidak ada data kelengkapan" sementara sisa payload
// (tes pipeline lain, hari, aktivitas) tetap terbaca normal.
export const dayCompletenessLenient = z.unknown().transform((v): DayCompleteness | null => {
  const p = dayCompletenessShape.safeParse(v);
  return p.success ? p.data : null;
});
export const completenessSummaryLenient = z.unknown().transform((v): CompletenessSummary | null => {
  if (v == null) return null;
  const p = completenessSummaryShape.safeParse(v);
  return p.success ? p.data : null;
});
export const completenessDigestShape = z.record(z.string(), z.object({ malam: malamStatusShape, siang: siangStatusShape }));
export const completenessDigestLenient = z.unknown().transform((v): z.infer<typeof completenessDigestShape> | undefined => {
  const p = completenessDigestShape.safeParse(v);
  return p.success ? p.data : undefined;
});
export const dayInput = z.object({
  date: z.string(),
  steps: z.number().nullable().optional(),
  stepGoal: z.number().nullable().optional(),
  distanceMeters: z.number().nullable().optional(),
  floorsAscended: z.number().nullable().optional(),
  caloriesTotal: z.number().nullable().optional(),
  caloriesActive: z.number().nullable().optional(),
  caloriesResting: z.number().nullable().optional(),
  restingHeartRate: z.number().nullable().optional(),
  minHeartRate: z.number().nullable().optional(),
  maxHeartRate: z.number().nullable().optional(),
  stressAvg: z.number().nullable().optional(),
  stressMax: z.number().nullable().optional(),
  stressQualifier: z.string().nullable().optional(),
  stressRestProportion: z.number().nullable().optional(),
  stressLowProportion: z.number().nullable().optional(),
  stressMediumProportion: z.number().nullable().optional(),
  stressHighProportion: z.number().nullable().optional(),
  bodyBatteryMax: z.number().nullable().optional(),
  bodyBatteryMin: z.number().nullable().optional(),
  bodyBatteryLatest: z.number().nullable().optional(),
  bodyBatteryCharged: z.number().nullable().optional(),
  bodyBatteryDrained: z.number().nullable().optional(),
  intensityModerate: z.number().nullable().optional(),
  intensityVigorous: z.number().nullable().optional(),
  intensityTotal: z.number().nullable().optional(),
  sleepSeconds: z.number().nullable().optional(),
  sleepDeepSeconds: z.number().nullable().optional(),
  sleepLightSeconds: z.number().nullable().optional(),
  sleepRemSeconds: z.number().nullable().optional(),
  sleepAwakeSeconds: z.number().nullable().optional(),
  sleepScore: z.number().nullable().optional(),
  sleepAvgSpO2: z.number().nullable().optional(),
  sleepAvgHeartRate: z.number().nullable().optional(),
  sleepStartLocal: z.string().nullable().optional(),
  sleepEndLocal: z.string().nullable().optional(),
  hrvLastNightAvg: z.number().nullable().optional(),
  hrvWeeklyAvg: z.number().nullable().optional(),
  hrvStatus: z.string().nullable().optional(),
  hrvBaselineLow: z.number().nullable().optional(),
  hrvBaselineHigh: z.number().nullable().optional(),
  // Step 0.9 (D7): respirasi rata-rata tidur & bangun (payload v4);
  // absen pada snapshot lama → null.
  respirasiTidur: z.number().nullable().optional(),
  respirasiBangun: z.number().nullable().optional(),
  // Lenient: completeness berbentuk v1 pada snapshot lama terbaca null
  // (dianggap tidak ada data kelengkapan), bukan menggagalkan parse hari.
  completeness: dayCompletenessLenient.optional(),
  // Step 0.7: flag outlier HR harian dari pipeline; absen pada v1.
  hrOutlier: z.boolean().nullable().optional(),
});
export const activityInput = z.object({
  id: z.number(),
  name: z.string(),
  type: z.string(),
  startLocal: z.string(),
  location: z.string().nullable().optional(),
  distanceMeters: z.number().nullable().optional(),
  durationSeconds: z.number().nullable().optional(),
  calories: z.number().nullable().optional(),
  avgHeartRate: z.number().nullable().optional(),
  maxHeartRate: z.number().nullable().optional(),
  avgSpeedMps: z.number().nullable().optional(),
  elevationGain: z.number().nullable().optional(),
  steps: z.number().nullable().optional(),
  trainingEffectLabel: z.string().nullable().optional(),
  aerobicTrainingEffect: z.number().nullable().optional(),
  // Step 0.7: kategori olahraga baku + field tampilan kartu + flag
  // outlier HR dari pipeline (config.json). Semua opsional: entri
  // pra-0.7 tanpa field ini tetap sah dan jatuh ke tampilan lama.
  kategori: z.string().nullable().optional(),
  kategoriLabel: z.string().nullable().optional(),
  tampilan: z.array(z.string()).nullable().optional(),
  hrOutlier: z.boolean().nullable().optional(),
  hrOutlierPeak: z.number().nullable().optional(),
  avgCadenceSpm: z.number().nullable().optional(),
  avgPower: z.number().nullable().optional(),
  movingDurationSeconds: z.number().nullable().optional(),
  elevationGainMeters: z.number().nullable().optional(),
  pace: z.unknown().optional(),
  hrZones: z.unknown().optional(),
});
export const numNO = z.number().nullable().optional();
export const strNO = z.string().nullable().optional();
export const glanceShape = z.object({
  date: z.string(),
  heartRate: z.object({
    resting: numNO, avg7dResting: numNO, min: numNO, max: numNO,
    // Step 0.6b (AG01): titik seri kini {t, m, hr} — m = menit sejak 00:00
    // WIB (sumbu waktu numerik), hr null = PENANDA JEDA (celah > 15 menit,
    // garis harus putus). m opsional agar snapshot lama {t, hr} tetap sah.
    seriesToday: z.array(z.object({ t: z.string(), m: z.number().nullable().optional(), hr: z.number().nullable() })).optional(),
  }).nullable().optional(),
  intensityMinutes: z.object({
    weekTotal: numNO, goal: numNO, weekStart: strNO,
    days: z.array(z.object({ date: z.string(), total: numNO, moderate: numNO, vigorous: numNO })).optional(),
  }).nullable().optional(),
  calories: z.object({ total: numNO, active: numNO, resting: numNO }).nullable().optional(),
  stress: z.object({
    avg: numNO, max: numNO, qualifier: strNO,
    restProportion: numNO, lowProportion: numNO, mediumProportion: numNO, highProportion: numNO,
    // Step 0.6b (AG03/T3): rincian zona dari pipeline — pct SUDAH dihitung
    // pipeline dan berjumlah tepat 100 (termasuk segmen 'lainnya'); Space
    // merender apa adanya tanpa normalisasi lokal. null = tak ada data.
    breakdown: z.array(z.object({
      key: z.string(), label: z.string(), seconds: z.number().nullable().optional(), pct: z.number(),
    })).nullable().optional(),
  }).nullable().optional(),
  trainingReadiness: z.object({ available: z.boolean().optional(), note: strNO }).nullable().optional(),
  bodyBattery: z.object({
    current: numNO, highest: numNO, lowest: numNO, charged: numNO, drained: numNO, atWake: numNO, duringSleep: numNO,
  }).nullable().optional(),
  sleepScore: z.object({
    score: numNO, durationSeconds: numNO, deepSeconds: numNO, lightSeconds: numNO, remSeconds: numNO,
    awakeSeconds: numNO, startLocal: strNO, endLocal: strNO, avgSpO2: numNO,
    // Step 0.6b (T4): tahap tidur dari pipeline — pctWindow adalah persen
    // terhadap JENDELA tidur (windowSeconds, termasuk terjaga), dibulatkan
    // 1 desimal oleh pipeline dan boleh berjumlah 100,1; Space merender
    // apa adanya tanpa normalisasi ulang.
    stages: z.array(z.object({
      key: z.string(), label: z.string(), seconds: z.number().nullable().optional(), pctWindow: z.number(),
    })).nullable().optional(),
    windowSeconds: numNO,
  }).nullable().optional(),
  hrvStatus: z.object({
    status: strNO, lastNightAvg: numNO, weeklyAvg: numNO, baselineLow: numNO, baselineHigh: numNO,
    // Gelombang 4 (C6): label sumber rentang dari pipeline ("Rentang
    // dari Garmin") — membedakan rentang Garmin dari rentang personal
    // baselines.sumberRentang di kartu yang sama.
    rentangLabel: strNO,
  }).nullable().optional(),
  steps: z.object({ total: numNO, goal: numNO, distanceMeters: numNO }).nullable().optional(),
});
export const splitShape = z.object({
  splitType: strNO, noOfSplits: numNO, distanceMeters: numNO, durationSeconds: numNO,
  avgSpeedMps: numNO, avgHeartRate: numNO, maxHeartRate: numNO, calories: numNO,
  elevationGain: numNO, elevationLoss: numNO,
});
export const seriesPointShape = z.object({
  dist: numNO, hr: numNO, speed: numNO, elev: numNO, cadence: numNO, power: numNO,
});
export const routeShape = z.object({
  minLat: z.number(), maxLat: z.number(), minLon: z.number(), maxLon: z.number(),
  points: z.array(z.tuple([z.number(), z.number()])),
});
export const activityDetailShape = z.object({
  name: z.string(),
  type: z.string(),
  location: strNO,
  startLocal: z.string(),
  distanceMeters: numNO,
  durationSeconds: numNO,
  movingDurationSeconds: numNO,
  elapsedDurationSeconds: numNO,
  elevationGain: numNO,
  elevationLoss: numNO,
  minElevation: numNO,
  maxElevation: numNO,
  avgSpeedMps: numNO,
  avgMovingSpeedMps: numNO,
  maxSpeedMps: numNO,
  calories: numNO,
  bmrCalories: numNO,
  avgHeartRate: numNO,
  maxHeartRate: numNO,
  minHeartRate: numNO,
  avgCadenceSpm: numNO,
  maxCadenceSpm: numNO,
  avgPower: numNO,
  maxPower: numNO,
  normalizedPower: numNO,
  groundContactTimeMs: numNO,
  strideLengthCm: numNO,
  verticalOscillationCm: numNO,
  verticalRatio: numNO,
  trainingEffect: numNO,
  anaerobicTrainingEffect: numNO,
  startLat: numNO,
  startLon: numNO,
  endLat: numNO,
  endLon: numNO,
  // Step 0.7: detail membawa field yang sama dengan daftar (kategori,
  // tampilan, outlier HR) agar halaman detail bisa menampilkan lencana
  // dari data yang sama. elevationGainMeters diterima sebagai alias.
  kategori: strNO,
  kategoriLabel: strNO,
  tampilan: z.array(z.string()).nullable().optional(),
  hrOutlier: z.boolean().nullable().optional(),
  hrOutlierPeak: numNO,
  elevationGainMeters: numNO,
  pace: z.unknown().optional(),
  hrZones: z.unknown().optional(),
  splits: z.array(splitShape).nullable().optional(),
  route: routeShape.nullable().optional(),
  series: z.array(seriesPointShape).nullable().optional(),
  // SI-30 (D142-G): rujukan berkas seri per-aktivitas — pipeline
  // mengeksternalisasi seri penuh ke seri_aktivitas/<id>.json dan
  // series menjadi null. Blok lama tanpa seriesRef memakai seri
  // tertanam seperti sebelumnya; keduanya tidak pernah bersamaan.
  seriesRef: z.object({
    berkas: strNO, nTitik: numNO, byte: numNO, sha256: strNO, kontrak: strNO,
  }).nullable().optional(),
});
export const monthlyAggregateShape = z.object({
  month: z.string(),
  daysWithData: numNO,
  avgRestingHeartRate: numNO,
  avgHrvMs: numNO,
  avgSleepHours: numNO,
  avgSleepScore: numNO,
  avgSteps: numNO,
  avgStress: numNO,
  avgBodyBatteryMax: numNO,
  // Gelombang 4 (D82-G): blok layers.monthlyAggregates kini blok
  // MEDIAN kanonis (identik blok utama monthlyAggregates) — field
  // avg* lama tidak ada lagi untuk langkah (avgSteps hilang); nilai
  // median tersedia di field *Median berikut + nValidMetrik.
  daysValid: numNO,
  hrvMedian: numNO,
  rhrMedian: numNO,
  sleepMedian: numNO,
  sleepScoreMedian: numNO,
  stressMedian: numNO,
  stepsMedian: numNO,
  stepsRange: z.array(z.number()).nullable().optional(),
  respirasiTidurMedian: numNO,
  nValidMetrik: z.record(z.string(), z.number()).nullable().optional(),
});
export const allTimeRecordShape = z.object({
  label: z.string(),
  date: z.string(),
  value: z.number(),
  unit: z.string(),
});
export const layersShape = z.object({
  historyRange: z.object({
    firstDate: z.string(),
    lastDate: z.string(),
    totalDays: z.number(),
    totalActivities: z.number(),
    firstActivityStart: strNO,
  }),
  monthlyAggregates: z.array(monthlyAggregateShape),
  // Gelombang 4: blok rata-rata sejati (label eksplisit) — satu-satunya
  // sumber tampilan/perbandingan yang memang harus rata-rata (R03).
  monthlyAveragesLegacy: z.array(monthlyAggregateShape).nullable().optional(),
  allTimeRecords: z.array(allTimeRecordShape),
});
export const insightsExtremeValueShape = z.object({ date: z.string(), value: z.number() });
export const insightsExtremeHoursShape = z.object({ date: z.string(), hours: z.number() });
