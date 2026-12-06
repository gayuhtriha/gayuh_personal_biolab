# Bagian 01 dari modul completeness - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade completeness.py ke dalam ruang nama modul
# completeness, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Status kelengkapan data v2.3 (Step 0.5, menggantikan D4).

Dua dimensi status per tanggal, dihitung di pipeline dari data rekaman
(D1). Status menilai apakah data TERREKAM — nilai metrik (langkah sedikit,
tidur pendek, skor rendah) tidak pernah menjadi kriteria (aturan D.1).

Besaran (bagian A):
  jam_tidur        = sleepSeconds / 3600
  jam_bangun       = 24 - jam_tidur
  jam_pakai_bangun = measurableAwakeDuration / 3600   (proksi utama)
  cakupan_bangun   = jam_pakai_bangun / jam_bangun
  proksi 1         = (waktu stres TERUKUR + durasi aktivitas) - jam_tidur
                     waktu stres terukur = totalDuration - uncategorized
                     (bagian yang benar-benar terkategori oleh Garmin)
  proksi 2         = sampel HR saat bangun x 2 menit
                     (sampel di luar jendela tidur dari heartRateValues)

Ketersediaan malam (bagian B): tidur / HRV / Body Battery / respirasi
tidur (averageRespirationValue dari ringkasan tidur). Sejak Step 0.5c
(D20): ketersediaan dinilai dari KEHADIRAN field — tidur = record tidur
ada; Body Battery malam = field bodyBatteryDuringSleep ada di
usersummary/daily (nilai 0 = NOL_ASLI, tetap tersedia).
  MALAM: LENGKAP = tidur + keempatnya; PARSIAL = tidur, ada yang hilang;
         KOSONG = tidak ada tidur terekam.
SIANG (bagian C): PENUH = cakupan >= siang_penuh_cakupan;
  STANDAR = jam_pakai >= siang_standar_jam; PARSIAL >= siang_parsial_jam;
  KOSONG di bawah itu.
Sejak Step 0.5c (D21/B3): status tersimpan selalu status DASAR; hari
ini ditandai kolom `berjalan` (hanya tanggal asOf) — tampilan
menghitung BERJALAN dari flag itu + tanggal klien.

Penanda "perlu konfirmasi" (bagian D.2) tidak mengubah status: tidur <
konfirmasi_tidur_jam; jam_pakai menyimpang > deviasi_pola_jam dari median
profil jendela_profil_hari hari untuk jenis hari yang sama (kerja/pekan);
selisih proksi pembanding > toleransi_proksi_menit dari proksi utama.
Jawaban user disimpan (confirmations), boleh mengubah status, tercatat di
completeness_history, dan bisa dibatalkan; status asli selalu tersimpan.

Setiap baris menyimpan rule_version + ambang yang dipakai (bagian I.1);
versi lama diarsipkan ke completeness_archive saat ambang berubah.
Kalibrasi (bagian I.5): usulan awal dari histogram menunggu persetujuan;
siklus otomatis 30 hari berjalan shadow 14 hari dengan tiga pengaman,
diterapkan/dibatalkan oleh kode deterministik — bukan model AI.
"""

import hashlib
import json
import math
import os
import sqlite3
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from statistics import median
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from history_store import GARMIN_HOME  # noqa: E402

DB_PATH = GARMIN_HOME / "history.db"
HELPER = GARMIN_HOME / "garmin_helper.py"
CONFIG_PATH = GARMIN_HOME / "config.json"
CHANGELOG_PATH = GARMIN_HOME / "CHANGELOG.md"
RAW_DIR = GARMIN_HOME / "raw"
JKT = ZoneInfo("Asia/Jakarta")
DAY_SECONDS = 86400

RULE_VERSION_DEFAULT = "v2.3"
THRESHOLD_DEFAULTS = {
    "siang_penuh_cakupan": 0.90,
    "siang_standar_jam": 8.0,
    "siang_parsial_jam": 2.0,
    "konfirmasi_tidur_jam": 3.0,
    "deviasi_pola_jam": 3.0,
    "toleransi_proksi_menit": 60.0,
    "jendela_profil_hari": 28,
}
# Batas aman kalibrasi otomatis (I.5b) — di luar ini wajib persetujuan user.
SAFETY_BOUNDS = {
    "siang_standar_jam": (6.0, 10.0),
    "siang_penuh_cakupan": (0.80, 0.95),
    "siang_parsial_jam": (1.0, 3.0),
}
DELTA_CAPS = {"siang_penuh_cakupan": 0.05}  # kunci lain (jam) dibatasi 1 jam


def load_thresholds(config_path=None):
    """Ambang kelengkapan dari config tunggal berversi (Step 0.6a, D26a):
    dibaca lewat config_store (skema bersarang; bentuk datar lama
    dimigrasikan otomatis saat dibaca). Kegagalan baca apa pun -> nilai
    bawaan kode (perilaku toleran lama dipertahankan)."""
    th = dict(THRESHOLD_DEFAULTS)
    try:
        import config_store
        cfg = config_store.read_config(
            path=Path(config_path) if config_path else None)
        kel = cfg.get("kelengkapan") or {}
        for k in th:
            if k in kel:
                th[k] = float(kel[k])
    except Exception:
        pass
    th["jendela_profil_hari"] = int(th["jendela_profil_hari"])
    return th


def save_thresholds(thresholds, config_path=None, source="kalibrasi",
                    reason=""):
    """Tulis ambang kelengkapan LEWAT penulis terpusat (Step 0.6a, D26a):
    gerbang expected_version + config_history. Jalur lama yang menulis
    config.json langsung sudah tidak ada."""
    import config_store
    path = Path(config_path) if config_path else None
    cur = config_store.read_config(path=path)
    changes = {f"kelengkapan.{k}": v for k, v in thresholds.items()}
    config_store.update_config(
        changes, expected_version=cur["meta"]["config_version"],
        source=source,
        reason=reason or "penulisan ambang kelengkapan (kalibrasi)",
        path=path)


def load_rule_version(conn):
    try:
        row = conn.execute(
            "SELECT value FROM meta WHERE key = 'completeness_rule_version'"
        ).fetchone()
        if row:
            return row[0]
    except Exception:
        pass
    return RULE_VERSION_DEFAULT


def _save_rule_version(conn, version):
    conn.execute(
        "INSERT INTO meta (key, value) VALUES ('completeness_rule_version', ?)"
        " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (version,),
    )


def _bump_version(version):
    try:
        head, tail = version.rsplit(".", 1)
        return f"{head}.{int(tail) + 1}"
    except Exception:
        return version + ".1"


def _fmt_jam(v):
    return f"{v:.1f}".replace(".", ",") + " j"


def _fmt_pct(v):
    return f"{v * 100:.0f}%"


def ensure_tables(conn):
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS completeness (
            date TEXT PRIMARY KEY,
            measurable_awake_s INTEGER,
            measurable_asleep_s INTEGER,
            stress_total_ms INTEGER,
            stress_uncategorized_ms INTEGER,
            hr_samples INTEGER,
            hr_awake_samples INTEGER,
            sleep_resp_avg REAL,
            jam_tidur REAL,
            jam_bangun REAL,
            jam_pakai_bangun REAL,
            cakupan_bangun REAL,
            proksi1_jam REAL,
            proksi2_jam REAL,
            tidur_tersedia INTEGER,
            hrv_tersedia INTEGER,
            bb_tersedia INTEGER,
            resp_tersedia INTEGER,
            status_malam TEXT,
            status_siang TEXT,
            status_malam_asli TEXT,
            status_siang_asli TEXT,
            alasan_malam TEXT,
            alasan_siang TEXT,
            penanda TEXT,
            rule_version TEXT,
            thresholds_json TEXT,
            computed_at TEXT
        )
        """
    )
    # Step 0.5c: kolom flag berjalan (D21/B3) + input BB selama tidur (D20/A2).
    existing0 = {r[1] for r in conn.execute("PRAGMA table_info(completeness)")}
    for col, typ in (("berjalan", "INTEGER"), ("bb_during_sleep", "INTEGER")):
        if col not in existing0:
            conn.execute(f"ALTER TABLE completeness ADD COLUMN {col} {typ}")
    # Step 0.5c: hash data pada konfirmasi (B4) + tabel ketersediaan (A1).
    conf_cols = {r[1] for r in conn.execute("PRAGMA table_info(confirmations)")}
    if conf_cols and "data_hash" not in conf_cols:
        conn.execute("ALTER TABLE confirmations ADD COLUMN data_hash TEXT")
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS metric_availability (
            date TEXT, metric TEXT, tersedia INTEGER, alasan TEXT,
            PRIMARY KEY (date, metric)
        )
        """
    )
    # Kolom tambahan untuk DB yang dibuat modul v1 (Step 0.5 awal).
    existing = {r[1] for r in conn.execute("PRAGMA table_info(completeness)")}
    for col, typ in (
        ("hr_awake_samples", "INTEGER"), ("sleep_resp_avg", "REAL"),
        ("jam_tidur", "REAL"), ("jam_bangun", "REAL"),
        ("jam_pakai_bangun", "REAL"), ("cakupan_bangun", "REAL"),
        ("proksi1_jam", "REAL"), ("proksi2_jam", "REAL"),
        ("tidur_tersedia", "INTEGER"), ("hrv_tersedia", "INTEGER"),
        ("bb_tersedia", "INTEGER"), ("resp_tersedia", "INTEGER"),
        ("status_malam", "TEXT"), ("status_siang", "TEXT"),
        ("status_malam_asli", "TEXT"), ("status_siang_asli", "TEXT"),
        ("alasan_malam", "TEXT"), ("alasan_siang", "TEXT"),
        ("penanda", "TEXT"), ("rule_version", "TEXT"),
        ("thresholds_json", "TEXT"), ("computed_at", "TEXT"),
    ):
        if col not in existing:
            conn.execute(f"ALTER TABLE completeness ADD COLUMN {col} {typ}")
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS completeness_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT, dimensi TEXT, status_lama TEXT, status_baru TEXT,
            sumber TEXT, alasan TEXT, rule_version TEXT,
            changed_at TEXT, sync_id INTEGER
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS confirmations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT, penanda TEXT, jawaban TEXT, tepat INTEGER,
            status_malam_baru TEXT, status_siang_baru TEXT,
            created_at TEXT, aktif INTEGER DEFAULT 1
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS calibration (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dibuat_at TEXT, jenis TEXT,
            thresholds_lama TEXT, thresholds_kandidat TEXT,
            status TEXT, shadow_mulai TEXT, shadow_selesai TEXT,
            hasil_pengaman TEXT, diterapkan_at TEXT,
            alasan TEXT, data_pendukung TEXT
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS completeness_archive (
            archived_at TEXT, rule_version TEXT, payload TEXT
        )
        """
    )
    conn.commit()


def _helper_raw(path, params):
    args = [sys.executable, str(HELPER), "raw", path]
    for k, v in params.items():
        args += ["--param", f"{k}={v}"]
    env = {**os.environ, "GARMIN_RAW_DIR": str(RAW_DIR)}
    try:
        out = subprocess.run(args, capture_output=True, text=True, timeout=120, env=env)
        if out.returncode != 0:
            return None
        return json.loads(out.stdout)
    except Exception:
        return None


def _parse_raw_maps():
    """Body tersimpan di raw/ -> peta per tanggal (fetch terakhir menang).

    Mengembalikan (measurable, stress, resp, sleep_window, hr_values,
    bb_sleep): bb_sleep[date] = nilai bodyBatteryDuringSleep dari
    usersummary/daily BILA FIELDNYA ADA (Step 0.5c, D20/A2 — ketersediaan
    BB malam dinilai dari kehadiran field khusus tidur ini, bukan dari
    nilai charged seharian)."""
    measurable, stress, resp, window, hr_values = {}, {}, {}, {}, {}
    bb_sleep = {}
    index = RAW_DIR / "index.jsonl"
    if not index.exists():
        return measurable, stress, resp, window, hr_values
    seen = set()
    for line in index.read_text().splitlines():
        try:
            e = json.loads(line)
        except Exception:
            continue
        f = e.get("file")
        if not f or f in seen:
            continue
        seen.add(f)
        ep = e.get("endpoint", "")
        try:
            body = json.loads((RAW_DIR / f).read_text())
        except Exception:
            continue
        if "v2/dailysummaries" in ep and isinstance(body, dict):
            for day in body.get("data") or []:
                st = day.get("stress") or {}
                if day.get("calendarDate") and st.get("totalDurationInMillis") is not None:
                    stress[day["calendarDate"]] = (
                        st.get("totalDurationInMillis"),
                        st.get("uncategorizedDurationInMillis"),
                    )
        elif "usersummary/daily" in ep and isinstance(body, dict) and body.get("calendarDate"):
            d = body["calendarDate"]
            if body.get("bodyBatteryDuringSleep") is not None:
                bb_sleep[d] = body["bodyBatteryDuringSleep"]
            if body.get("measurableAwakeDuration") is not None:
                measurable[d] = (
                    body.get("measurableAwakeDuration"),
                    body.get("measurableAsleepDuration"),
                )
            if body.get("totalStressDuration") is not None and d not in stress:
                stress[d] = (
                    int(body["totalStressDuration"]) * 1000,
                    (int(body["uncategorizedStressDuration"]) * 1000)
                    if body.get("uncategorizedStressDuration") is not None
                    else None,
                )
        elif "dailySleep" in ep:
            items = body if isinstance(body, list) else [body]
            for it in items:
                if not isinstance(it, dict) or not it.get("calendarDate"):
                    continue
                d = it["calendarDate"]
                if it.get("averageRespirationValue") is not None:
                    resp[d] = it["averageRespirationValue"]
                if it.get("sleepStartTimestampGMT") and it.get("sleepEndTimestampGMT"):
                    window[d] = (it["sleepStartTimestampGMT"], it["sleepEndTimestampGMT"])
        elif "dailyHeartRate" in ep and isinstance(body, dict) and body.get("calendarDate"):
            hr_values[body["calendarDate"]] = body.get("heartRateValues") or []
    return measurable, stress, resp, window, hr_values, bb_sleep


def collect_inputs(conn, today_str):
    """Lengkapi input mentah per tanggal: parse raw/ dulu, fetch yang kurang.

    Step 0.5c (D20 butir 3): usersummary/daily dan dailyHeartRate adalah
    endpoint WAJIB — kegagalan ambil (helper mengembalikan None) dicatat
    per tanggal di stats['fetch_failed_dates'] dan recompute()
    menggagalkan run sebagai GAGAL_AMBIL (SESAAT). Field yang absen dari
    body yang berhasil diambil BUKAN kegagalan: itu ketiadaan data."""
    ensure_tables(conn)
    dates = [r[0] for r in conn.execute("SELECT date FROM daily ORDER BY date")]
    # Step 0.5c (D21/D23): tanggal yang belum FINAL datanya masih boleh
    # berubah (unggahan terlambat, revisi Garmin) — usersummary/daily dan
    # dailyHeartRate untuk tanggal semacam itu diambil ulang dari helper,
    # bukan hanya dibaca dari raw lama. Tanpa ini, measurable yang
    # terlanjur tersimpan di raw tidak pernah segar lagi dan status hari
    # lama membeku (kasus W14). Tanggal FINAL memakai peta raw: cepat dan
    # memang tidak boleh berubah tanpa kembali SEMENTARA lebih dulu.
    try:
        _final_set = {r[0] for r in conn.execute(
            "SELECT date FROM date_finality WHERE status = 'FINAL'")}
        _fin_tracked = conn.execute(
            "SELECT COUNT(*) FROM date_finality").fetchone()[0] > 0
    except Exception:
        _final_set, _fin_tracked = set(), False
    stored_hr = {
        r[0]: r[1] for r in conn.execute("SELECT date, hr_samples FROM completeness")
    }
    stored_bb = {
        r[0]: r[1] for r in conn.execute("SELECT date, bb_during_sleep FROM completeness")
    }
    measurable, stress, resp, window, hr_values, bb_sleep = _parse_raw_maps()
    stats = {"measurable_fetched": 0, "hr_fetched": 0, "fetch_failed": 0,
             "fetch_failed_dates": set()}

    # WP-6 (D175-G): pengambilan endpoint wajib untuk tanggal
    # yang memang akan diambil pada putaran di bawah ini saling
    # bebas — diambil SEJAJAR lebih dulu (maks 5 pekerja), lalu
    # putaran utama memakai hasilnya dalam urutan & semantik yang
    # persis sama dengan jalur serial lama (keputusan ambil/tidak
    # dihitung dari peta raw + finalitas yang sama).
    _pre_us, _pre_hr = {}, {}
    _perlu = []
    for _d in dates:
        _refresh = (_d == today_str or not _fin_tracked
                    or _d not in _final_set)
        _bb = bb_sleep.get(_d, stored_bb.get(_d))
        if not (_d in measurable and _bb is not None and not _refresh):
            _perlu.append(("us", _d))
        if (stored_hr.get(_d) is None or _refresh
                or hr_values.get(_d) is None):
            _perlu.append(("hr", _d))
    if _perlu:
        from concurrent.futures import ThreadPoolExecutor as _TPEC

        def _ambil_us(tgl):
            return _helper_raw(
                "/usersummary-service/usersummary/daily",
                {"calendarDate": tgl})

        def _ambil_hr(tgl):
            return _helper_raw(
                "/wellness-service/wellness/dailyHeartRate",
                {"date": tgl})

        with _TPEC(max_workers=5) as _exc:
            _fut = {(_k, _d): _exc.submit(
                _ambil_us if _k == "us" else _ambil_hr, _d)
                for _k, _d in _perlu}
            for (_k, _d), _f in _fut.items():
                if _k == "us":
                    _pre_us[_d] = _f.result()
                else:
                    _pre_hr[_d] = _f.result()

    for d in dates:
        awake = asleep = None
        bb_ds = bb_sleep.get(d, stored_bb.get(d))
        refresh = (d == today_str or not _fin_tracked
                   or d not in _final_set)
        if d in measurable and bb_ds is not None and not refresh:
            awake, asleep = measurable[d]
        else:
            body = _pre_us.get(d)
            if body is None:
                # Kegagalan ambil endpoint wajib (D20 butir 3).
                stats["fetch_failed"] += 1
                stats["fetch_failed_dates"].add(d)
                if d in measurable:
                    awake, asleep = measurable[d]
            elif isinstance(body, dict):
                if body.get("bodyBatteryDuringSleep") is not None:
                    bb_ds = body["bodyBatteryDuringSleep"]
                if body.get("measurableAwakeDuration") is not None:
                    awake = body.get("measurableAwakeDuration")
                    asleep = body.get("measurableAsleepDuration")
                    stats["measurable_fetched"] += 1
                    if body.get("totalStressDuration") is not None and d not in stress:
                        stress[d] = (
                            int(body["totalStressDuration"]) * 1000,
                            (int(body["uncategorizedStressDuration"]) * 1000)
                            if body.get("uncategorizedStressDuration") is not None
                            else None,
                        )
                elif d in measurable:
                    awake, asleep = measurable[d]

        s_total, s_uncat = stress.get(d, (None, None))

        hr = stored_hr.get(d)
        values = hr_values.get(d)
        if hr is None or refresh or values is None:
            body = _pre_hr.get(d)
            if isinstance(body, dict) and isinstance(body.get("heartRateValues"), list):
                values = body["heartRateValues"]
                hr = len(values)
                stats["hr_fetched"] += 1
            elif body is None:
                stats["fetch_failed"] += 1
                stats["fetch_failed_dates"].add(d)
        hr_awake = None
        if values is not None and d in window:
            lo, hi = window[d]
            hr_awake = sum(1 for ts, _v in values if ts < lo or ts >= hi)
        elif values is not None:
            hr_awake = None  # tanpa jendela tidur, proksi 2 tidak dibandingkan

        conn.execute(
            """
            INSERT INTO completeness (date, measurable_awake_s, measurable_asleep_s,
                stress_total_ms, stress_uncategorized_ms, hr_samples,
                hr_awake_samples, sleep_resp_avg, bb_during_sleep)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(date) DO UPDATE SET
                measurable_awake_s = excluded.measurable_awake_s,
                measurable_asleep_s = excluded.measurable_asleep_s,
                stress_total_ms = excluded.stress_total_ms,
                stress_uncategorized_ms = excluded.stress_uncategorized_ms,
                hr_samples = excluded.hr_samples,
                hr_awake_samples = excluded.hr_awake_samples,
                sleep_resp_avg = excluded.sleep_resp_avg,
                bb_during_sleep = excluded.bb_during_sleep
            """,
            (d, awake, asleep, s_total, s_uncat, hr, hr_awake, resp.get(d), bb_ds),
        )
    conn.commit()
    return stats


def _day_type(date_str):
    return "kerja" if date.fromisoformat(date_str).weekday() < 5 else "pekan"


def _asof_today():
    """Tanggal 'hari ini' untuk satu run (D19, Step 0.5b): dari env
    SYNC_ASOF yang dipasang sync.py sekali di awal run, atau jam dinding
    Asia/Jakarta bila tidak ada (pemakaian mandiri/CLI Space)."""
    raw = os.environ.get("SYNC_ASOF")
    if raw:
        try:
            return datetime.fromisoformat(raw).date().isoformat()
        except ValueError:
            pass
    return datetime.now(JKT).strftime("%Y-%m-%d")
