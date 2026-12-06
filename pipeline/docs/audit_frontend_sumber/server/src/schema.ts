import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const dailyHealth = sqliteTable("daily_health", {
  date: text("date").primaryKey(),
  steps: integer("steps"),
  stepGoal: integer("step_goal"),
  distanceMeters: real("distance_meters"),
  floorsAscended: integer("floors_ascended"),
  caloriesTotal: integer("calories_total"),
  caloriesActive: integer("calories_active"),
  caloriesResting: real("calories_resting"),
  restingHeartRate: integer("resting_heart_rate"),
  minHeartRate: integer("min_heart_rate"),
  maxHeartRate: integer("max_heart_rate"),
  stressAvg: integer("stress_avg"),
  stressMax: integer("stress_max"),
  stressQualifier: text("stress_qualifier"),
  stressRestProportion: real("stress_rest_proportion"),
  stressLowProportion: real("stress_low_proportion"),
  stressMediumProportion: real("stress_medium_proportion"),
  stressHighProportion: real("stress_high_proportion"),
  bodyBatteryMax: integer("body_battery_max"),
  bodyBatteryMin: integer("body_battery_min"),
  bodyBatteryLatest: integer("body_battery_latest"),
  bodyBatteryCharged: integer("body_battery_charged"),
  bodyBatteryDrained: integer("body_battery_drained"),
  intensityModerate: integer("intensity_moderate"),
  intensityVigorous: integer("intensity_vigorous"),
  intensityTotal: integer("intensity_total"),
  sleepSeconds: integer("sleep_seconds"),
  sleepDeepSeconds: integer("sleep_deep_seconds"),
  sleepLightSeconds: integer("sleep_light_seconds"),
  sleepRemSeconds: integer("sleep_rem_seconds"),
  sleepAwakeSeconds: integer("sleep_awake_seconds"),
  sleepScore: integer("sleep_score"),
  sleepAvgSpO2: real("sleep_avg_spo2"),
  sleepAvgHeartRate: real("sleep_avg_heart_rate"),
  sleepStartLocal: text("sleep_start_local"),
  sleepEndLocal: text("sleep_end_local"),
  hrvLastNightAvg: integer("hrv_last_night_avg"),
  hrvWeeklyAvg: integer("hrv_weekly_avg"),
  // Step 0.9 (D7): respirasi rata-rata tidur & bangun dari pipeline
  // (kolom daily history.db respirasi_tidur/respirasi_bangun); null untuk
  // snapshot sebelum v4.
  respirasiTidur: real("respirasi_tidur"),
  respirasiBangun: real("respirasi_bangun"),
  hrvStatus: text("hrv_status"),
  hrvBaselineLow: integer("hrv_baseline_low"),
  hrvBaselineHigh: integer("hrv_baseline_high"),
  // Step 0.5: status kelengkapan harian terhitung pipeline (JSON
  // {status, coveragePct, reasons}); null untuk snapshot lama.
  completeness: text("completeness"),
  // Step 0.7: flag outlier HR harian dari pipeline (1/0; null untuk
  // snapshot lama / hari tanpa penanda).
  hrOutlier: integer("hr_outlier"),
});

export const atAGlance = sqliteTable("at_a_glance", {
  id: integer("id").primaryKey(),
  date: text("date").notNull(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const activityDetails = sqliteTable("activity_details", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const activities = sqliteTable("activities", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  startLocal: text("start_local").notNull(),
  location: text("location"),
  distanceMeters: real("distance_meters"),
  durationSeconds: real("duration_seconds"),
  calories: real("calories"),
  avgHeartRate: real("avg_heart_rate"),
  maxHeartRate: real("max_heart_rate"),
  avgSpeedMps: real("avg_speed_mps"),
  elevationGain: real("elevation_gain"),
  steps: integer("steps"),
  trainingEffectLabel: text("training_effect_label"),
  aerobicTrainingEffect: real("aerobic_training_effect"),
  // Step 0.7: kategori olahraga baku + daftar field tampilan kartu dari
  // pipeline (config.json), flag outlier HR, dan metrik daftar yang
  // sebelumnya hanya ada di detail (kadens & power). tampilan disimpan
  // sebagai JSON string[]. Semua null untuk snapshot pra-0.7.
  kategori: text("kategori"),
  kategoriLabel: text("kategori_label"),
  tampilan: text("tampilan"),
  hrOutlier: integer("hr_outlier"),
  hrOutlierPeak: real("hr_outlier_peak"),
  avgCadenceSpm: real("avg_cadence_spm"),
  avgPower: real("avg_power"),
});

export const snapshotMeta = sqliteTable("snapshot_meta", {
  id: integer("id").primaryKey(),
  generatedForDate: text("generated_for_date").notNull(),
  rangeStart: text("range_start").notNull(),
  rangeEnd: text("range_end").notNull(),
  ownerFullName: text("owner_full_name").notNull(),
  measurementSystem: text("measurement_system"),
  garminTimeZone: text("garmin_time_zone"),
  // Step 0.6b (D27): versi skema kontrak snapshot.json yang menerbitkan
  // baris ini (field schemaVersion tingkat atas); null untuk snapshot lama.
  schemaVersion: integer("schema_version"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

// Step 0.6b: blok `insights` tingkat atas snapshot.json (rata-rata, ekstrem,
// footer, dan teks Insight 14 hari — SEMUA dihitung pipeline Python dari
// config.json; Space hanya menyimpan & menampilkan). Singleton id=1,
// ditimpa utuh pada setiap simpan snapshot, pola sama seperti layers.
export const insights = sqliteTable("insights", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const layers = sqliteTable("layers", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const historyQueries = sqliteTable("history_queries", {
  id: text("id").primaryKey(),
  question: text("question").notNull(),
  params: text("params").notNull(),
  status: text("status").notNull(),
  resultJson: text("result_json"),
  answer: text("answer"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const diagnostics = sqliteTable("diagnostics", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  // Penanda jalur & asal jawaban (v0.10.2c): untuk pesan assistant —
  // "bawaan" (jalur AI bawaan Space) atau "direct:<modelId>" (Direct
  // Gemini dari peramban; modelId adalah nama model publik, BUKAN
  // kredensial). Null untuk pesan user dan pesan lama pra-fitur
  // (asalnya memang tidak tercatat — tidak ditebak).
  origin: text("origin"),
  // Gelombang 5 (D87-G): jejakJson pemeriksa angka (JSON padat ±229–260
  // byte) sebagai METADATA jawaban — bukan bagian teks pesan dan tidak
  // pernah dikirim balik ke model. Null untuk pesan user & pesan lama.
  jejak: text("jejak"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
