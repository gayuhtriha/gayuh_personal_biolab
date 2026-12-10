#!/usr/bin/env python3
"""Backfill & ekstraksi respirasi serta jendela/tahapan tidur dari raw payload (D7, Step 0.9 + Sleep Window Backfill).

Kolom tabel daily yang diisi secara ISI-ONLY (hanya saat masih NULL):
- respirasi_bangun <- `avgWakingRespirationValue` pada /usersummary-service/usersummary/daily.
- respirasi_tidur  <- `averageRespirationValue` pada /sleep-service/sleep/dailySleepSummariesByDate & dailySleep.
- sleep_start_local, sleep_end_local <- `sleepStartTimestampGMT` & `sleepEndTimestampGMT` dikonversi ke WIB (Asia/Jakarta, UTC+7).
- sleep_deep_seconds, sleep_light_seconds, sleep_rem_seconds, sleep_awake_seconds, sleep_avg_spo2, sleep_avg_hr <- diisi bila masih NULL dari payload tidur yang sama.
"""
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

_JKT = ZoneInfo("Asia/Jakarta")


def _ms_to_wib_iso(ms):
    if not ms:
        return None
    try:
        return datetime.fromtimestamp(float(ms) / 1000.0, tz=_JKT).isoformat()
    except Exception:
        return None


def _iter_sleep_dtos(body):
    if isinstance(body, list):
        for it in body:
            if isinstance(it, dict):
                yield it.get("dailySleepDTO") if isinstance(it.get("dailySleepDTO"), dict) else it
    elif isinstance(body, dict):
        if isinstance(body.get("dailySleepDTO"), dict):
            yield body["dailySleepDTO"]
        yield body


def latest_respirasi_maps(raw_dir):
    """Baca raw/index.jsonl -> (bangun, tidur): peta tanggal ->
    nilai respirasi dari fetch terakhir per tanggal."""
    raw_dir = Path(raw_dir)
    bangun, tidur = {}, {}
    index = raw_dir / "index.jsonl"
    if not index.exists():
        return bangun, tidur
    for line in index.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            e = json.loads(line)
        except json.JSONDecodeError:
            continue
        f = e.get("file")
        ep = e.get("endpoint", "")
        if not f:
            continue
        is_bangun = "usersummary/daily" in ep
        is_tidur = "dailySleep" in ep
        if not (is_bangun or is_tidur):
            continue
        try:
            body = json.loads((raw_dir / f).read_text(encoding="utf-8"))
        except Exception:
            continue
        if is_bangun and isinstance(body, dict):
            d = body.get("calendarDate")
            v = body.get("avgWakingRespirationValue")
            if d and v is not None:
                bangun[d] = float(v)
        if is_tidur:
            for it in _iter_sleep_dtos(body):
                d = it.get("calendarDate")
                v = it.get("averageRespirationValue")
                if d and v is not None:
                    tidur[d] = float(v)
    return bangun, tidur


def latest_sleep_window_maps(raw_dir):
    """Baca raw/index.jsonl -> {tanggal: dict jendela & tahapan tidur WIB}
    dari fetch tidur terakhir per tanggal."""
    raw_dir = Path(raw_dir)
    out = {}
    index = raw_dir / "index.jsonl"
    if not index.exists():
        return out
    for line in index.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            e = json.loads(line)
        except json.JSONDecodeError:
            continue
        f = e.get("file")
        ep = e.get("endpoint", "")
        if not f or "dailySleep" not in ep:
            continue
        try:
            body = json.loads((raw_dir / f).read_text(encoding="utf-8"))
        except Exception:
            continue
        param_date = (e.get("params") or {}).get("date")
        for it in _iter_sleep_dtos(body):
            d = it.get("calendarDate") or param_date
            if not d:
                continue
            start_iso = _ms_to_wib_iso(it.get("sleepStartTimestampGMT"))
            end_iso = _ms_to_wib_iso(it.get("sleepEndTimestampGMT"))
            rec = out.setdefault(str(d), {})
            if start_iso:
                rec["sleep_start_local"] = start_iso
            if end_iso:
                rec["sleep_end_local"] = end_iso
            for src_k, dst_k, conv in (
                ("deepSleepSeconds", "sleep_deep_seconds", int),
                ("lightSleepSeconds", "sleep_light_seconds", int),
                ("remSleepSeconds", "sleep_rem_seconds", int),
                ("awakeSleepSeconds", "sleep_awake_seconds", int),
                ("averageSpO2Value", "sleep_avg_spo2", float),
                ("avgHeartRate", "sleep_avg_hr", float),
            ):
                val = it.get(src_k)
                if val is not None:
                    try:
                        rec[dst_k] = conv(val)
                    except Exception:
                        pass
    return out


def apply_respirasi(conn, raw_dir):
    """Isi kolom respirasi serta jendela/tahapan tidur daily yang masih NULL dari peta raw terbaru."""
    import history_store
    history_store.ensure_integrity_schema(conn)
    bangun, tidur = latest_respirasi_maps(raw_dir)
    sleep_map = latest_sleep_window_maps(raw_dir)
    n_bangun = n_tidur = n_win = n_stg = 0
    for d, v in bangun.items():
        cur = conn.execute(
            "UPDATE daily SET respirasi_bangun = ?"
            " WHERE date = ? AND respirasi_bangun IS NULL", (v, d))
        n_bangun += cur.rowcount
    for d, v in tidur.items():
        cur = conn.execute(
            "UPDATE daily SET respirasi_tidur = ?"
            " WHERE date = ? AND respirasi_tidur IS NULL", (v, d))
        n_tidur += cur.rowcount
    for d, rec in sleep_map.items():
        s_start = rec.get("sleep_start_local")
        s_end = rec.get("sleep_end_local")
        if s_start:
            cur = conn.execute(
                "UPDATE daily SET sleep_start_local = ?"
                " WHERE date = ? AND sleep_start_local IS NULL", (s_start, d))
            if cur.rowcount:
                n_win += cur.rowcount
                conn.execute(
                    "DELETE FROM null_pending WHERE date = ? AND column_name = 'sleep_start_local'",
                    (d,))
        if s_end:
            cur = conn.execute(
                "UPDATE daily SET sleep_end_local = ?"
                " WHERE date = ? AND sleep_end_local IS NULL", (s_end, d))
            if cur.rowcount:
                n_win += cur.rowcount
                conn.execute(
                    "DELETE FROM null_pending WHERE date = ? AND column_name = 'sleep_end_local'",
                    (d,))
        for col in (
            "sleep_deep_seconds",
            "sleep_light_seconds",
            "sleep_rem_seconds",
            "sleep_awake_seconds",
            "sleep_avg_spo2",
            "sleep_avg_hr",
        ):
            v = rec.get(col)
            if v is not None:
                cur = conn.execute(
                    f"UPDATE daily SET {col} = ? WHERE date = ? AND {col} IS NULL",
                    (v, d))
                n_stg += cur.rowcount
    conn.commit()
    return {
        "respirasi_bangun_terisi": n_bangun,
        "respirasi_tidur_terisi": n_tidur,
        "peta_bangun": len(bangun),
        "peta_tidur": len(tidur),
        "sleep_window_terisi": n_win,
        "sleep_stages_terisi": n_stg,
        "peta_sleep_window": len(sleep_map),
    }


def cakupan(conn):
    """Ringkasan cakupan akhir kolom respirasi & jendela tidur di tabel daily."""
    out = {}
    for col in ("respirasi_bangun", "respirasi_tidur", "sleep_start_local", "sleep_end_local"):
        n, lo, hi = conn.execute(
            f"SELECT COUNT({col}), MIN(date), MAX(date) FROM daily"
            f" WHERE {col} IS NOT NULL").fetchone()
        out[col] = {"tanggal_terisi": n or 0, "dari": lo, "sampai": hi}
    return out


def backfill_respirasi(raw_dir=None):
    """Backfill satu kali pada DB GARMIN_HOME aktif."""
    import history_store
    conn = history_store.connect()
    try:
        raw = Path(raw_dir) if raw_dir else history_store.GARMIN_HOME / "raw"
        laporan = apply_respirasi(conn, raw)
        return {"pengisian": laporan, "cakupan": cakupan(conn)}
    finally:
        conn.close()


def main():
    print(json.dumps(backfill_respirasi(), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
