DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE daily_health (
  date TEXT PRIMARY KEY NOT NULL,
  steps INTEGER,
  step_goal INTEGER,
  distance_meters REAL,
  floors_ascended INTEGER,
  calories_total INTEGER,
  calories_active INTEGER,
  resting_heart_rate INTEGER,
  min_heart_rate INTEGER,
  max_heart_rate INTEGER,
  stress_avg INTEGER,
  stress_max INTEGER,
  body_battery_max INTEGER,
  body_battery_min INTEGER,
  body_battery_latest INTEGER,
  intensity_moderate INTEGER,
  intensity_vigorous INTEGER,
  sleep_seconds INTEGER,
  sleep_deep_seconds INTEGER,
  sleep_light_seconds INTEGER,
  sleep_rem_seconds INTEGER,
  sleep_awake_seconds INTEGER,
  sleep_score INTEGER,
  sleep_avg_spo2 REAL,
  sleep_avg_heart_rate REAL,
  hrv_last_night_avg INTEGER,
  hrv_weekly_avg INTEGER,
  hrv_status TEXT
);
--> statement-breakpoint
CREATE TABLE activities (
  id INTEGER PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  start_local TEXT NOT NULL,
  location TEXT,
  distance_meters REAL,
  duration_seconds REAL,
  calories REAL,
  avg_heart_rate REAL,
  max_heart_rate REAL,
  avg_speed_mps REAL,
  elevation_gain REAL,
  steps INTEGER,
  training_effect_label TEXT,
  aerobic_training_effect REAL
);
--> statement-breakpoint
CREATE TABLE snapshot_meta (
  id INTEGER PRIMARY KEY NOT NULL,
  generated_for_date TEXT NOT NULL,
  range_start TEXT NOT NULL,
  range_end TEXT NOT NULL,
  owner_full_name TEXT NOT NULL,
  measurement_system TEXT,
  garmin_time_zone TEXT,
  updated_at INTEGER NOT NULL
);
