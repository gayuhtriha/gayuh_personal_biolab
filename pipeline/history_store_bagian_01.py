# Bagian 01 dari modul history_store - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade history_store.py ke dalam ruang nama modul
# history_store, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Layer 3 store for Garmin data: a local SQLite database with the full
daily history since the first recorded day, indexed by date.

- backfill_history.py fills it from the Garmin Personal API.
- build_snapshot.py upserts the latest 14 days on every refresh.
- query_history.py reads it for specific historical questions.

Nothing here talks to the Space directly; the snapshot builder reads
aggregates (Layer 2) out of this database.
"""
import hashlib
import json
import os
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

# Single source for every pipeline path: the GARMIN_HOME environment
# variable when set, otherwise the folder containing this file.
# No script in this folder hardcodes an absolute data path.
GARMIN_HOME = Path(os.environ.get("GARMIN_HOME") or Path(__file__).resolve().parent)
DB_PATH = GARMIN_HOME / "history.db"

DAILY_COLUMNS = [
    "date", "steps", "step_goal", "distance_meters", "floors_ascended",
    "calories_total", "calories_active", "calories_resting",
    "resting_hr", "min_hr", "max_hr",
    "stress_avg", "stress_max", "stress_qualifier",
    "bb_max", "bb_min", "bb_latest", "bb_charged", "bb_drained",
    "intensity_moderate", "intensity_vigorous", "intensity_total",
    "sleep_seconds", "sleep_deep_seconds", "sleep_light_seconds",
    "sleep_rem_seconds", "sleep_awake_seconds", "sleep_score",
    "sleep_avg_spo2", "sleep_avg_hr", "sleep_start_local", "sleep_end_local",
    "hrv_last_night", "hrv_weekly_avg", "hrv_status",
    "hrv_baseline_low", "hrv_baseline_high",
    # Step 0.9 (D7 aktivasi): respirasi rata-rata bangun (usersummary/
    # daily avgWakingRespirationValue) & tidur (sleep
    # averageRespirationValue). Kolom ditambahkan ke DB lama lewat
    # migrasi ALTER di ensure_integrity_schema — urutan di daftar ini
    # hanya menentukan urutan kolom SQL, bukan skema fisik.
    "respirasi_bangun", "respirasi_tidur",
]

ACTIVITY_COLUMNS = [
    "id", "name", "type", "start_local", "location", "distance_meters",
    "duration_seconds", "calories", "avg_hr", "max_hr", "avg_speed_mps",
    "elevation_gain", "elevation_loss",
]


def connect():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """CREATE TABLE IF NOT EXISTS daily (
            date TEXT PRIMARY KEY,
            steps INTEGER, step_goal INTEGER, distance_meters REAL, floors_ascended REAL,
            calories_total REAL, calories_active REAL, calories_resting REAL,
            resting_hr INTEGER, min_hr INTEGER, max_hr INTEGER,
            stress_avg INTEGER, stress_max INTEGER, stress_qualifier TEXT,
            bb_max INTEGER, bb_min INTEGER, bb_latest INTEGER, bb_charged INTEGER, bb_drained INTEGER,
            intensity_moderate INTEGER, intensity_vigorous INTEGER, intensity_total INTEGER,
            sleep_seconds INTEGER, sleep_deep_seconds INTEGER, sleep_light_seconds INTEGER,
            sleep_rem_seconds INTEGER, sleep_awake_seconds INTEGER, sleep_score INTEGER,
            sleep_avg_spo2 REAL, sleep_avg_hr REAL, sleep_start_local TEXT, sleep_end_local TEXT,
            hrv_last_night REAL, hrv_weekly_avg REAL, hrv_status TEXT,
            hrv_baseline_low REAL, hrv_baseline_high REAL
        )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY, name TEXT, type TEXT, start_local TEXT, location TEXT,
            distance_meters REAL, duration_seconds REAL, calories REAL,
            avg_hr REAL, max_hr REAL, avg_speed_mps REAL,
            elevation_gain REAL, elevation_loss REAL
        )"""
    )
    conn.execute("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)")
    ensure_integrity_schema(conn)
    # WP-6 (D175-G): tempelkan series.db pendamping (bila ada) agar
    # kueri seri lama membaca dari pendamping lewat view sementara.
    try:
        import series_store as _series_store
        _series_store.attach_series(conn, DB_PATH)
    except Exception:
        pass
    return conn


def _series_pendamping_ada(conn):
    """True bila series.db ada di sebelah berkas utama koneksi ini
    (WP-6): dalam keadaan itu tabel seri TIDAK dibuat lagi di
    berkas utama — mereka hidup di pendamping."""
    try:
        from pathlib import Path as _P
        for _r in conn.execute("PRAGMA database_list"):
            if _r[1] == "main" and _r[2]:
                return (_P(_r[2]).parent / "series.db").exists()
    except Exception:
        pass
    return False


# ---------- Step 0.5c: skema integritas (D20/D21/D23) ----------

def ensure_integrity_schema(conn):
    """Tabel & kolom Step 0.5c. Idempoten; dipanggil dari connect() dan
    ensure_pipeline_tables() agar semua jalur koneksi (sync kandidat,
    tes, CLI) melihat skema yang sama.

    - activities.deleted_in_garmin / tombstoned_at: tombstone D23(b).
    - activity_absence: pelacak absen-pertama per aktivitas (D23(b)).
    - null_pending / null_events: penjaga nilai non-null -> null (D20 butir 4).
    - date_finality / finality_history: finalitas per tanggal (D21).
    """
    cols = {r[1] for r in conn.execute("PRAGMA table_info(activities)")}
    if cols and "deleted_in_garmin" not in cols:
        conn.execute(
            "ALTER TABLE activities ADD COLUMN deleted_in_garmin INTEGER DEFAULT 0")
    if cols and "tombstoned_at" not in cols:
        conn.execute("ALTER TABLE activities ADD COLUMN tombstoned_at TEXT")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS activity_absence (
            id INTEGER PRIMARY KEY, first_seq INTEGER, last_seq INTEGER)""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS null_pending (
            date TEXT, column_name TEXT, first_seq INTEGER, last_seq INTEGER,
            PRIMARY KEY (date, column_name))""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS null_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, column_name TEXT,
            event TEXT, seq INTEGER, at TEXT)""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS date_finality (
            date TEXT PRIMARY KEY, status TEXT, finalized_at TEXT,
            last_hash TEXT, stable_streak INTEGER DEFAULT 0,
            last_seq INTEGER, updated_at TEXT)""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS finality_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, status_lama TEXT,
            status_baru TEXT, alasan TEXT, at TEXT, sync_id INTEGER)""")
    # Step 0.6a (penutupan A6, D20 pembaruan): lastSyncTimestampGMT per
    # tanggal dari body mentah usersummary/daily. Tabel pendamping —
    # SENGAJA bukan kolom daily: upsert_daily memakai INSERT OR REPLACE
    # atas daftar kolom eksplisit, kolom tambahan di daily akan terhapus
    # pada setiap upsert.
    conn.execute(
        """CREATE TABLE IF NOT EXISTS daily_sync_ts (
            date TEXT PRIMARY KEY, last_sync_gmt TEXT, updated_at TEXT)""")
    # Step 0.9 (D7 aktivasi): kolom respirasi pada tabel daily.
    # Migrasi aman ALTER TABLE ADD COLUMN (pola yang sama dengan
    # kolom tombstone activities di atas): DB lama mendapat kedua
    # kolom tanpa menyentuh data yang sudah tersimpan; nilai awal
    # NULL = belum terekstrak (aturan kehadiran D20), diisi oleh
    # backfill satu kali + ekstraksi sinkron (respirasi_backfill.py).
    dcols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    if dcols and "respirasi_bangun" not in dcols:
        conn.execute("ALTER TABLE daily ADD COLUMN respirasi_bangun REAL")
    if dcols and "respirasi_tidur" not in dcols:
        conn.execute("ALTER TABLE daily ADD COLUMN respirasi_tidur REAL")
    # Step 0.9 (D36): life_events — konteks harian yang tidak
    # dimiliki Garmin. Penulisan hanya lewat CLI tervalidasi
    # life_events.py; mesin baseline membaca flag kecualikan_baseline
    # dari tabel ini.
    conn.execute(
        """CREATE TABLE IF NOT EXISTS life_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tanggal TEXT NOT NULL, tipe_event TEXT NOT NULL,
            label TEXT, nilai_angka REAL, catatan TEXT,
            kecualikan_baseline INTEGER NOT NULL DEFAULT 0,
            sumber TEXT, jam_mulai TEXT, jam_selesai TEXT,
            status_konfirmasi TEXT, asal_pemicu TEXT,
            created_at TEXT NOT NULL)""")
    # WP-6 (D175-G): empat tabel seri di bawah ini kini hidup di
    # series.db pendamping; DDL hanya dijalankan bila pendamping
    # belum ada (basis data uji/fixture warisan tetap utuh).
    _seri_di_utama = not _series_pendamping_ada(conn)
    # Step 0.9b: seri Body Battery intraday dari endpoint
    # /wellness-service/wellness/bodyBattery/reports/daily —
    # bahan kartu Ambient Strain (ambient_strain.py). Satu baris
    # per sampel [epoch_ms, level]; ingest bersifat upsert
    # (INSERT OR REPLACE) sehingga sinkron ulang aman.
    if _seri_di_utama:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS bb_series (
                date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,
                level INTEGER NOT NULL,
                PRIMARY KEY (date, epoch_ms))""")
    # Step v1.0 (D40): seri detak jantung intraday dari endpoint
    # /wellness-service/wellness/dailyHeartRate (heartRateValues
    # [epoch_ms, bpm]) — bukti pemakaian jam untuk status sel
    # Ambient Strain model minggu kalender. Ingest upsert, sama
    # seperti bb_series (ambient_strain.py).
    if _seri_di_utama:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS hr_series (
                date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,
                bpm INTEGER NOT NULL,
                PRIMARY KEY (date, epoch_ms))""")
    # Gelombang 3 Graph (D68-G): tanda "jam menyala tapi detak
    # tidak terbaca" — entri heartRateValues bernilai kosong pada
    # payload dailyHeartRate. Bukti jam dipakai (bukan data beban);
    # cara lama membuangnya. Tabel aditif terpisah agar hr_series
    # (bpm NOT NULL) tidak berubah bentuknya.
    if _seri_di_utama:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS hr_unreadable (
                date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,
                PRIMARY KEY (date, epoch_ms))""")
    # Step 0.10 (D47): health_records — rekam medis MCU/hasil lab
    # pengguna. Penulisan HANYA lewat CLI tervalidasi
    # health_records.py (pola D36); Space meminta lewat
    # markHealthRecordRequest dan agen menerapkan saat sinkron.
    conn.execute(
        """CREATE TABLE IF NOT EXISTS health_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tanggal TEXT NOT NULL, kategori TEXT NOT NULL,
            parameter TEXT NOT NULL, nilai_angka REAL,
            nilai_teks TEXT, satuan TEXT, rujukan_min REAL,
            rujukan_maks REAL, flag TEXT, catatan TEXT,
            sumber TEXT, created_at TEXT NOT NULL)""")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_health_records_tanggal"
        " ON health_records (tanggal)")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_health_records_parameter"
        " ON health_records (parameter)")
    # Usulan agen ke-10 081 (D94-G): seri rincian per aktivitas
    # (titik dist/hr/speed/elev/cadence/power persis bentuk seri
    # di blok activityDetails snapshot) disimpan PERSISTEN di
    # basis data. Sebelumnya seri hanya hidup di blok snapshot
    # untuk 10 aktivitas terbaru yang diambil build, sehingga
    # aktivitas yang keluar dari jendela itu kehilangan seri dan
    # analisis zona detak pasca-olahraga tidak bisa dihitung.
    # Satu baris per aktivitas; ingest upsert (INSERT OR REPLACE)
    # sehingga build ulang aman. Kolom sumber mencatat asal seri
    # (build / snapshot / raw-lokal) agar kejujuran asal-usul
    # bisa diaudit; seri TIDAK pernah dikarang — aktivitas tanpa
    # seri tersimpan memang tidak punya baris di tabel ini.
    if _seri_di_utama:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS activity_series (
                activity_id INTEGER PRIMARY KEY,
                series_json TEXT NOT NULL,
                jumlah_titik INTEGER NOT NULL,
                sumber TEXT NOT NULL,
                diperbarui_pada TEXT NOT NULL)""")


_SEQ_CACHE = {}


def current_seq(conn):
    """Nomor urut sinkron untuk penjaga null & tombstone: satu angka per
    run sinkron. sync.py memasang GARMIN_SYNC_SEQ (sync_id kandidat)
    lewat env ke semua fase; tanpa env (CLI mandiri), satu angka per
    proses per koneksi dari penghitung meta."""
    env = os.environ.get("GARMIN_SYNC_SEQ")
    if env:
        try:
            return int(env)
        except ValueError:
            pass
    key = id(conn)
    if key not in _SEQ_CACHE:
        row = conn.execute(
            "SELECT value FROM meta WHERE key = 'upsert_seq'").fetchone()
        seq = (int(row[0]) if row else 0) + 1
        conn.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES ('upsert_seq', ?)",
            (str(seq),))
        _SEQ_CACHE[key] = seq
    return _SEQ_CACHE[key]


def _null_event(conn, date_str, column, event, seq):
    conn.execute(
        "INSERT INTO null_events (date, column_name, event, seq, at)"
        " VALUES (?, ?, ?, ?, ?)",
        (date_str, column, event, seq,
         datetime.now(ZoneInfo("Asia/Jakarta")).isoformat()))


def upsert_daily(conn, rows):
    """Upsert baris harian dengan PENJAGA NULL (D20 butir 4, Step 0.5c):
    nilai non-null yang tersimpan tidak boleh menjadi null kecuali null
    itu muncul di 2 sinkron sukses berturut-turut. Pada kemunculan null
    pertama, nilai lama dipertahankan dan kejadian dicatat
    (null_pending + null_events 'ditahan'); pada kemunculan kedua yang
    berurutan, null diterima (null_events 'diterima'). Karena sync.py
    bekerja pada DB kandidat yang hanya tertukar saat gate lulus,
    'berturut-turut' di sini berarti di antara sinkron yang SUKSES."""
    ensure_integrity_schema(conn)
    seq = current_seq(conn)
    cols = ", ".join(DAILY_COLUMNS)
    ph = ", ".join("?" for _ in DAILY_COLUMNS)
    for r in rows:
        date_str = r.get("date")
        existing = None
        if date_str:
            existing = conn.execute(
                f"SELECT {cols} FROM daily WHERE date = ?", (date_str,)).fetchone()
        merged = dict(r)
        if existing is not None:
            old = {c: existing[c] for c in DAILY_COLUMNS}
            for c in DAILY_COLUMNS:
                if c == "date":
                    continue
                if c not in r:
                    # Kolom tidak disajikan baris masuk sama sekali:
                    # jalur upsert ini tidak berbicara tentang kolom
                    # itu (mis. respirasi_bangun — dirawat eksklusif
                    # dari raw oleh respirasi_backfill, tidak pernah
                    # dibawa dict hari). Pertahankan nilai tersimpan
                    # dan JANGAN hitung sebagai penyajian null D20:
                    # tanpa ini kolom eksternal terhapus setiap
                    # sinkron kedua lalu terisi lagi dari raw, dan
                    # hash finalitas D21 bergantian selamanya
                    # (stable_streak tidak pernah mencapai 2) —
                    # temuan Step 0.9 di dev (sync #36–#38).
                    merged[c] = old[c]
                    continue
                new_v = merged.get(c)
                old_v = old.get(c)
                pend = conn.execute(
                    "SELECT first_seq, last_seq FROM null_pending"
                    " WHERE date = ? AND column_name = ?",
                    (date_str, c)).fetchone()
                if new_v is not None:
                    if pend:
                        conn.execute(
                            "DELETE FROM null_pending"
                            " WHERE date = ? AND column_name = ?",
                            (date_str, c))
                    continue
                if old_v is None:
                    continue
                # new null, old non-null: terapkan aturan 2 sinkron.
                if pend and pend[1] == seq - 1:
                    # Null muncul lagi pada sinkron sukses berikutnya
                    # yang berurutan: terima null, catat, bersihkan.
                    conn.execute(
                        "DELETE FROM null_pending"
                        " WHERE date = ? AND column_name = ?",
                        (date_str, c))
                    _null_event(conn, date_str, c, "diterima", seq)
                elif pend and pend[1] >= seq:
                    # Kemunculan ulang di dalam run yang sama (fase lain
                    # meng-upsert tanggal yang sama): tetap tahan, jangan
                    # hitung sebagai sinkron kedua.
                    merged[c] = old_v
                else:
                    merged[c] = old_v  # tahan nilai lama
                    if pend:
                        # Null lama tidak berurutan (terputus sinkron
                        # bernilai): mulai hitungan baru.
                        conn.execute(
                            "UPDATE null_pending SET first_seq = ?,"
                            " last_seq = ? WHERE date = ? AND column_name = ?",
                            (seq, seq, date_str, c))
                    else:
                        conn.execute(
                            "INSERT INTO null_pending"
                            " (date, column_name, first_seq, last_seq)"
                            " VALUES (?, ?, ?, ?)",
                            (date_str, c, seq, seq))
                    _null_event(conn, date_str, c, "ditahan", seq)
        conn.execute(
            f"INSERT OR REPLACE INTO daily ({cols}) VALUES ({ph})",
            [merged.get(c) for c in DAILY_COLUMNS],
        )


def upsert_activities(conn, rows):
    cols = ", ".join(ACTIVITY_COLUMNS)
    ph = ", ".join("?" for _ in ACTIVITY_COLUMNS)
    for r in rows:
        conn.execute(
            f"INSERT OR REPLACE INTO activities ({cols}) VALUES ({ph})",
            [r.get(c) for c in ACTIVITY_COLUMNS],
        )


def upsert_activity_series(conn, activity_id, series, sumber,
                           diperbarui_pada):
    """Simpan seri rincian satu aktivitas ke tabel activity_series
    (D94-G). `series` = list titik persis bentuk seri blok
    activityDetails snapshot ({dist, hr, speed, elev, cadence,
    power}). Seri kosong TIDAK disimpan (tidak ada baris = tidak
    ada data; jangan menandai ketiadaan sebagai data). Upsert:
    panggilan ulang dengan seri yang sama menghasilkan isi tabel
    yang sama."""
    titik = [p for p in (series or []) if isinstance(p, dict)]
    if not titik:
        return False
    # WP-6: tulis ke series.db bila seri sudah pindah (view baca
    # tidak bisa ditulis lintas-berkas).
    import series_store as _ss
    _tabel = _ss.nama_tabel_tulis(conn, "activity_series")
    conn.execute(
        f"INSERT OR REPLACE INTO {_tabel}"
        " (activity_id, series_json, jumlah_titik, sumber,"
        " diperbarui_pada) VALUES (?, ?, ?, ?, ?)",
        [int(activity_id),
         json.dumps(titik, ensure_ascii=False, separators=(",", ":")),
         len(titik), str(sumber), str(diperbarui_pada)])
    return True


def muat_activity_series(conn):
    """Seluruh seri rincian tersimpan -> {str(activity_id):
    [titik, ...]}. Tabel belum ada (basis data lama) -> dict
    kosong, bukan galat: ketiadaan seri adalah keadaan jujur."""
    try:
        rows = conn.execute(
            "SELECT activity_id, series_json FROM activity_series"
        ).fetchall()
    except sqlite3.Error:
        return {}
    out = {}
    for aid, blob in rows:
        try:
            titik = json.loads(blob)
        except (TypeError, ValueError):
            continue
        if isinstance(titik, list) and titik:
            out[str(aid)] = titik
    return out


# Peta field hari: camelCase (snapshot) -> snake_case (tabel daily).
# Satu-satunya sumber pemetaan dua arah day_row_to_history /
# history_row_to_day agar keduanya tidak pernah berbeda.
_DAY_CAMEL_TO_SNAKE = {
    "steps": "steps",
    "stepGoal": "step_goal",
    "distanceMeters": "distance_meters",
    "floorsAscended": "floors_ascended",
    "caloriesTotal": "calories_total",
    "caloriesActive": "calories_active",
    "caloriesResting": "calories_resting",
    "restingHeartRate": "resting_hr",
    "minHeartRate": "min_hr",
    "maxHeartRate": "max_hr",
    "stressAvg": "stress_avg",
    "stressMax": "stress_max",
    "stressQualifier": "stress_qualifier",
    "bodyBatteryMax": "bb_max",
    "bodyBatteryMin": "bb_min",
    "bodyBatteryLatest": "bb_latest",
    "bodyBatteryCharged": "bb_charged",
    "bodyBatteryDrained": "bb_drained",
    "intensityModerate": "intensity_moderate",
    "intensityVigorous": "intensity_vigorous",
    "intensityTotal": "intensity_total",
    "sleepSeconds": "sleep_seconds",
    "sleepDeepSeconds": "sleep_deep_seconds",
    "sleepLightSeconds": "sleep_light_seconds",
    "sleepRemSeconds": "sleep_rem_seconds",
    "sleepAwakeSeconds": "sleep_awake_seconds",
    "sleepScore": "sleep_score",
    "sleepAvgSpO2": "sleep_avg_spo2",
    "sleepAvgHeartRate": "sleep_avg_hr",
    "sleepStartLocal": "sleep_start_local",
    "sleepEndLocal": "sleep_end_local",
    "hrvLastNightAvg": "hrv_last_night",
    "hrvWeeklyAvg": "hrv_weekly_avg",
    "hrvStatus": "hrv_status",
    "hrvBaselineLow": "hrv_baseline_low",
    "hrvBaselineHigh": "hrv_baseline_high",
    # Step 0.9 (D7 aktivasi): respirasi bangun diisi dari body flat
    # usersummary/daily oleh respirasi_backfill (jalur raw), respirasi
    # tidur dari ringkasan tidur pada dict hari (jalur upsert ini).
    "respirasiBangun": "respirasi_bangun",
    "respirasiTidur": "respirasi_tidur",
}


def day_row_to_history(day):
    """Map a snapshot day dict (camelCase) to a history row (snake_case).

    respirasi_bangun SENGAJA tidak dipetakan di sini: dict hari tidak
    pernah membawanya (sumbernya body datar usersummary/daily, bukan
    badan pembangun hari) — kolom itu dirawat eksklusif oleh
    respirasi_backfill.apply_respirasi dari raw. Mengeluarkan kuncinya
    dengan None akan dihitung upsert_daily sebagai penyajian null
    D20; menghilangkannya dari peta arah-balik tidak dilakukan agar
    history_row_to_day tetap menampilkan nilai tersimpan di snapshot.
    """
    out = {"date": day.get("date")}
    for camel, snake in _DAY_CAMEL_TO_SNAKE.items():
        if snake == "respirasi_bangun":
            continue
        out[snake] = day.get(camel)
    return out


def history_row_to_day(row):
    """Kebalikan day_row_to_history: baris daily yang TERSIMPAN (sesudah
    penjaga null D20 butir 4) -> field camelCase untuk snapshot. Snapshot
    wajib menampilkan nilai tersimpan, bukan nilai ambil mentah, supaya
    kandidat selalu konsisten dengan history.db (gerbang G03)."""
    keys = row.keys()
    return {camel: row[snake]
            for camel, snake in _DAY_CAMEL_TO_SNAKE.items()
            if snake in keys}


def monthly_aggregates(conn):
    """Layer 2: monthly averages only (no daily detail)."""
    out = []
    months = [r[0] for r in conn.execute("SELECT DISTINCT substr(date,1,7) FROM daily ORDER BY 1")]
    for m in months:
        r = conn.execute(
            """SELECT COUNT(*) AS days,
                AVG(resting_hr) AS avg_resting_hr,
                AVG(hrv_last_night) AS avg_hrv,
                AVG(sleep_seconds) / 3600.0 AS avg_sleep_hours,
                AVG(sleep_score) AS avg_sleep_score,
                AVG(steps) AS avg_steps,
                AVG(stress_avg) AS avg_stress,
                AVG(bb_max) AS avg_bb_max
               FROM daily WHERE substr(date,1,7) = ?""",
            (m,),
        ).fetchone()
        out.append({
            "month": m,
            "daysWithData": r["days"],
            "avgRestingHeartRate": round(r["avg_resting_hr"], 1) if r["avg_resting_hr"] else None,
            "avgHrvMs": round(r["avg_hrv"], 1) if r["avg_hrv"] else None,
            "avgSleepHours": round(r["avg_sleep_hours"], 2) if r["avg_sleep_hours"] else None,
            "avgSleepScore": round(r["avg_sleep_score"], 1) if r["avg_sleep_score"] else None,
            "avgSteps": round(r["avg_steps"]) if r["avg_steps"] else None,
            "avgStress": round(r["avg_stress"], 1) if r["avg_stress"] else None,
            "avgBodyBatteryMax": round(r["avg_bb_max"], 1) if r["avg_bb_max"] else None,
        })
    return out
