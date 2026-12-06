#!/usr/bin/env python3
"""Helper Garmin PALSU untuk harness jam palsu (Step 0.5b/0.5c).

Meniru antarmuka CLI garmin_helper.py asli (token-check, canary-check,
settings, daily-summary, sleep, steps, hrv, activities, today, raw)
tetapi menjawab dari berkas state JSON (env MOCK_STATE, default
$GARMIN_HOME/mock_state.json) — tanpa jaringan dan tanpa kredensial.
State dibaca ulang pada SETIAP pemanggilan, jadi harness dapat mengubah
"jawaban Garmin" di antara dua sinkron.

State:
{
  "days": {"2026-11-20": {"steps": 6000, "sleep_s": 25200, "sleep_score": 80,
             "hrv": 70, "rhr": 50, "stress_avg": 30, "stress_max": 60,
             "bb_max": 90, "bb_charged": 40, "bb_drained": 30,
             "bb_during_sleep": 30, "calories": 2000, "distance_m": 4000,
             "measurable_awake_s": 36000, "stress_total_ms": 64800000,
             "stress_uncat_ms": 3600000, "resp": 14.0,
             "omit": ["steps"]}},
  "activities": [{"id": 9001, "start": "2026-11-20 07:00:00",
                   "type": "running", "duration_s": 1800,
                   "distance_m": 5000, "avg_hr": 150, "max_hr": 170}],
  "fail": {"/usersummary-service/v2/dailysummaries": 503}
}

"omit" membuang field dari semua body tanggal itu (simulasi field
absen/null dari Garmin). Tanggal yang tidak ada di "days" tidak
dikembalikan oleh endpoint daftar (simulasi record hilang/belum ada).
Kegagalan: nilai "fail" berupa kode HTTP -> stderr bergaya helper asli
+ exit 1; nilai "timeout" -> pesan timeout + exit 1.

Pencatatan raw meniru garmin_helper._record_raw (GARMIN_RAW_DIR):
index.jsonl + files/<sha256>.json; fetched_at memakai SYNC_ASOF bila
ada agar deterministik.
"""
import hashlib
import json
import os
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")
LOCAL = timedelta(hours=7)


def _state():
    p = os.environ.get("MOCK_STATE")
    if not p:
        home = os.environ.get("GARMIN_HOME") or str(Path(__file__).parent)
        p = str(Path(home) / "mock_state.json")
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return {"days": {}, "activities": []}


def _fail_counts_path():
    p = os.environ.get("MOCK_STATE")
    if not p:
        return None
    pp = Path(p)
    return pp.with_name(pp.stem + ".fail_counts.json")


def _bump_fail_count(key):
    """Penghitung panggilan per kunci fail_once, persisten antar proses
    helper (berkas sampingan di sebelah mock_state.json)."""
    p = _fail_counts_path()
    if p is None:
        return 1
    try:
        counts = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        counts = {}
    counts[key] = int(counts.get(key, 0)) + 1
    try:
        p.write_text(json.dumps(counts), encoding="utf-8")
    except Exception:
        pass
    return counts[key]


def _emit_fail(state, path, code):
    # "leak": string yang ditempelkan ke pesan error — simulasi helper/
    # server yang membocorkan kredensial di stderr (bahan uji W09/D25).
    leak = state.get("leak")
    suffix = f" (detail: {leak})" if leak else ""
    if code == "timeout":
        print("ERROR: Koneksi ke Garmin gagal saat memanggil "
              f"{path} (timed out). Periksa koneksi internet lalu "
              f"coba lagi.{suffix}", file=sys.stderr)
    else:
        print(f"ERROR: HTTP {code} — Server Garmin sedang "
              f"bermasalah saat memanggil {path}. Ini gangguan "
              f"di sisi Garmin.{suffix}", file=sys.stderr)
    sys.exit(1)


def _fail_check(state, path):
    for key, code in (state.get("fail") or {}).items():
        if key in path:
            _emit_fail(state, path, code)
    # fail_once: hanya panggilan PERTAMA yang cocok yang gagal (gangguan
    # sesaat yang pulih pada coba-ulang fase — bahan uji C1).
    for key, code in (state.get("fail_once") or {}).items():
        if key in path and _bump_fail_count(key) == 1:
            _emit_fail(state, path, code)


def _ms_local(date_str, hh, mm=0):
    dt = datetime.fromisoformat(date_str).replace(
        hour=hh, minute=mm, tzinfo=JKT)
    return int(dt.timestamp() * 1000)


def _day(state, d):
    return (state.get("days") or {}).get(d)


def _omit(day, field):
    return field in ((day or {}).get("omit") or [])


def _sleep_window_ms(d, sleep_s):
    start = _ms_local(d, 23) - 24 * 3600 * 1000  # 23:00 hari sebelumnya
    return start, start + int((sleep_s or 0) * 1000)


def _hr_values(state, d, day):
    if day and day.get("hr_values") is not None:
        return day["hr_values"]
    awake_h = ((day or {}).get("measurable_awake_s") or 36000) / 3600
    n = max(0, int(awake_h * 30))
    base = _ms_local(d, 6)  # mulai 06:00, tiap 2 menit
    return [[base + i * 120000, 60 + (i % 40)] for i in range(n)]


def _sleep_summary(d, day):
    if day is None or _omit(day, "sleep") or day.get("sleep_s") is None:
        return None
    s = day["sleep_s"]
    start, end = _sleep_window_ms(d, s)
    return {
        "calendarDate": d,
        "sleepTimeSeconds": s,
        "deepSleepSeconds": int(s * 0.2),
        "lightSleepSeconds": int(s * 0.5),
        "remSleepSeconds": int(s * 0.2),
        "awakeSleepSeconds": int(s * 0.1),
        "sleepScores": {"overall": {"value": day.get("sleep_score", 80)}},
        "averageRespirationValue": None if _omit(day, "resp")
        else day.get("resp", 14.0),
        "averageSpO2Value": 95,
        "avgHeartRate": 55,
        "sleepStartTimestampGMT": start,
        "sleepEndTimestampGMT": end,
    }


def _hrv_summary(d, day):
    if day is None or _omit(day, "hrv") or day.get("hrv") is None:
        return None
    return {
        "calendarDate": d,
        "lastNightAvg": day["hrv"],
        "weeklyAvg": day["hrv"],
        "status": "BALANCED",
        "feedbackPhrase": "BALANCED",
        "baseline": {"balancedLow": 60, "balancedUpper": 90},
    }


def _daily_body(d, day):
    mv_steps = {"goal": 8000}
    if not _omit(day, "steps"):
        mv_steps["value"] = day.get("steps", 6000)
        mv_steps["distanceInMeters"] = day.get("distance_m", 4000)
    return {
        "calendarDate": d,
        "movement": {
            "steps": mv_steps,
            "floorsAscended": {"value": 5},
        },
        "calories": {
            "burnedTotal": day.get("calories", 2000),
            "burnedActive": 500,
            "burnedResting": 1500,
        },
        "heartRate": {
            "restingValue": day.get("rhr", 50),
            "minValue": 45,
            "maxValue": 120,
        },
        "stress": {
            "avgLevel": None if _omit(day, "stress")
            else day.get("stress_avg", 30),
            "maxLevel": day.get("stress_max", 60),
            "qualifier": "FAIR",
            "totalDurationInMillis": day.get("stress_total_ms", 64800000),
            "uncategorizedDurationInMillis": day.get("stress_uncat_ms",
                                                     3600000),
            "restProportion": 0.4, "lowStressProportion": 0.3,
            "mediumStressProportion": 0.2, "highStressProportion": 0.1,
        },
        "bodyBattery": {
            "maxValue": day.get("bb_max", 90),
            "minValue": 30,
            "latestValue": 60,
            "chargedValue": None if _omit(day, "bb_charged")
            else day.get("bb_charged", 40),
            "drainedValue": day.get("bb_drained", 30),
        },
        "intensityMinutes": {"moderate": 20, "vigorous": 10},
    }


def _usersummary(d, day):
    if day is None:
        return {}
    start, end = _sleep_window_ms(d, day.get("sleep_s") or 0)
    body = {
        "calendarDate": d,
        "totalSteps": day.get("steps", 6000),
        "dailyStepGoal": 8000,
        "totalDistanceMeters": day.get("distance_m", 4000),
        "totalKilocalories": day.get("calories", 2000),
        "activeKilocalories": 500,
        "bmrKilocalories": 1500,
        "restingHeartRate": day.get("rhr", 50),
        "minHeartRate": 45,
        "maxHeartRate": 120,
        "lastSevenDaysAvgRestingHeartRate": day.get("rhr", 50),
        "averageStressLevel": day.get("stress_avg", 30),
        "maxStressLevel": day.get("stress_max", 60),
        "stressQualifier": "FAIR",
        "totalStressDuration": int(
            (day.get("stress_total_ms", 64800000)) / 1000),
        "uncategorizedStressDuration": int(
            (day.get("stress_uncat_ms", 3600000)) / 1000),
        "bodyBatteryMostRecentValue": 60,
        "bodyBatteryHighestValue": day.get("bb_max", 90),
        "bodyBatteryLowestValue": 30,
        "bodyBatteryAtWakeTime": 80,
        "intensityMinutesGoal": 150,
        "averageSpo2": 95,
        # Step 0.6a: lastSyncTimestampGMT dapat dikendalikan per hari
        # lewat day["last_sync"] (string GMT atau None = tidak ada nilai);
        # tanpa kunci itu, nilai bawaan lama dipertahankan.
        "lastSyncTimestampGMT": day.get(
            "last_sync", "2026-11-29T04:02:05.900"),
    }
    if not _omit(day, "measurable"):
        body["measurableAwakeDuration"] = day.get("measurable_awake_s",
                                                  36000)
        body["measurableAsleepDuration"] = day.get("sleep_s", 25200)
    if not _omit(day, "bb_charged"):
        body["bodyBatteryChargedValue"] = day.get("bb_charged", 40)
        body["bodyBatteryDrainedValue"] = day.get("bb_drained", 30)
    if not _omit(day, "bb_during_sleep"):
        body["bodyBatteryDuringSleep"] = day.get("bb_during_sleep", 30)
    return body


def _bb_values(d, day):
    """Seri Body Battery mock (Step 0.9b): 6 titik jangkar per hari
    meniru kepadatan reports/daily asli (~6 sampel/hari), level
    diturunkan deterministik dari bb_max hari itu."""
    base = (day or {}).get("bb_max", 90)
    anchors = [(0, 0, 25), (6, 30, base - 5), (8, 0, base - 12),
               (12, 30, base - 25), (15, 45, base - 35),
               (20, 30, base - 45)]
    return [[_ms_local(d, hh, mm), max(5, min(100, lv))]
            for hh, mm, lv in anchors]


def _activity(a):
    return {
        "activityId": a["id"],
        "activityName": a.get("name", "Lari Pagi"),
        "activityType": {"typeKey": a.get("type", "running")},
        "startTimeLocal": a["start"],
        "locationName": "Banyumas",
        "distance": a.get("distance_m", 5000),
        "duration": a.get("duration_s", 1800),
        "movingDuration": a.get("duration_s", 1800),
        "calories": 300,
        "averageHR": a.get("avg_hr", 150),
        "maxHR": a.get("max_hr", 170),
        "averageSpeed": 2.8,
        "maxSpeed": 4.0,
        "elevationGain": 20,
        "elevationLoss": 18,
        "steps": 6000,
        "averageRunningCadenceInStepsPerMinute": 170,
        "trainingEffectLabel": "TEMPO",
        "aerobicTrainingEffect": 3.0,
        "anaerobicTrainingEffect": 1.0,
        "activityTrainingLoad": 100,
    }


def _data_range(path, params):
    params = params or {}
    if params.get("startDate") or params.get("endDate"):
        return params.get("startDate"), params.get("endDate")
    single = params.get("calendarDate") or params.get("date")
    if single:
        return single, single
    parts = [p for p in path.split("/") if p]
    if len(parts) >= 2 and parts[-2] != "daily" and "-" in parts[-1] \
            and "-" in parts[-2]:
        return parts[-2], parts[-1]
    if parts and "-" in parts[-1] and len(parts[-1]) == 10:
        return parts[-1], parts[-1]
    return None, None


def _record_raw(path, params, status, body):
    raw_dir = os.environ.get("GARMIN_RAW_DIR")
    if not raw_dir:
        return
    try:
        body = body or b""
        digest = hashlib.sha256(body).hexdigest()
        rel = None
        if 200 <= status <= 299 and body:
            fdir = os.path.join(raw_dir, "files")
            os.makedirs(fdir, exist_ok=True)
            fname = digest + ".json"
            fpath = os.path.join(fdir, fname)
            if not os.path.exists(fpath):
                with open(fpath, "wb") as f:
                    f.write(body)
            rel = "files/" + fname
        dstart, dend = _data_range(path, params)
        # fetched_at adalah cap waktu pencatatan (jam dinding), sama
        # seperti helper asli — BUKAN jam run; dua run pada asOf yang
        # sama tidak boleh menghasilkan entri indeks yang persis sama
        # (S01 menghitung duplikat persis).
        fetched = datetime.now(JKT).isoformat()
        rec = {"endpoint": path, "params": params or {},
               "data_start": dstart, "data_end": dend,
               "fetched_at": fetched, "http_status": status,
               "size_bytes": len(body), "sha256": digest, "file": rel}
        os.makedirs(raw_dir, exist_ok=True)
        with open(os.path.join(raw_dir, "index.jsonl"), "a",
                  encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    except Exception:
        pass


def _emit(path, params, payload):
    body = json.dumps(payload, ensure_ascii=False).encode()
    _record_raw(path, params, 200, body)
    print(body.decode())


def _dates_between(start, end):
    d0 = datetime.fromisoformat(start).date()
    d1 = datetime.fromisoformat(end).date()
    out = []
    while d0 <= d1:
        out.append(d0.isoformat())
        d0 += timedelta(days=1)
    return out


def cmd_raw(state, path, params):
    _fail_check(state, path)
    days = state.get("days") or {}
    if path == "/usersummary-service/v2/dailysummaries":
        data = [_daily_body(d, days[d])
                for d in _dates_between(params["startDate"],
                                        params["endDate"]) if d in days]
        _emit(path, params, {"data": data})
        return
    if path == "/sleep-service/sleep/dailySleepSummariesByDate":
        out = []
        for d in _dates_between(params["startDate"], params["endDate"]):
            s = _sleep_summary(d, days.get(d))
            if s:
                out.append(s)
        _emit(path, params, out)
        return
    if path.startswith("/hrv-service/hrv/daily/"):
        parts = path.split("/")
        out = []
        for d in _dates_between(parts[-2], parts[-1]):
            h = _hrv_summary(d, days.get(d))
            if h:
                out.append(h)
        _emit(path, params, {"hrvSummaries": out})
        return
    if path == "/usersummary-service/usersummary/daily":
        d = params.get("calendarDate")
        _emit(path, params, _usersummary(d, days.get(d)))
        return
    if path == "/wellness-service/wellness/bodyBattery/reports/daily":
        out = []
        for d in _dates_between(params["startDate"],
                                params["endDate"]):
            day = days.get(d)
            if day is None:
                continue
            out.append({
                "date": d,
                "charged": day.get("bb_charged", 40),
                "drained": day.get("bb_drained", 30),
                "bodyBatteryValuesArray": _bb_values(d, day),
            })
        _emit(path, params, out)
        return
    if path == "/wellness-service/wellness/dailyHeartRate":
        d = params.get("date")
        _emit(path, params, {"calendarDate": d,
                             "heartRateValues": _hr_values(
                                 state, d, days.get(d))})
        return
    if path == "/activitylist-service/activities/search/activities":
        _emit(path, params, [_activity(a)
                             for a in state.get("activities") or []])
        return
    if path.startswith("/activity-service/activity/"):
        aid = path.split("/")[3]
        act = next((a for a in state.get("activities") or []
                    if str(a["id"]) == aid), None)
        if path.endswith("/details"):
            _emit(path, params, {"metricDescriptors": [],
                                 "activityDetailMetrics": [],
                                 "geoPolylineDTO": None})
            return
        if act is None:
            print("ERROR: HTTP 404 — Permintaan ke Garmin gagal saat "
                  f"memanggil {path}.", file=sys.stderr)
            sys.exit(1)
        g = _activity(act)
        _emit(path, params, {
            "activityName": g["activityName"],
            "activityTypeDTO": {"typeKey": g["activityType"]["typeKey"]},
            "locationName": g["locationName"],
            "summaryDTO": {
                "startTimeLocal": g["startTimeLocal"],
                "distance": g["distance"], "duration": g["duration"],
                "movingDuration": g["movingDuration"],
                "elapsedDuration": g["duration"],
                "elevationGain": 20, "elevationLoss": 18,
                "minElevation": 100, "maxElevation": 130,
                "averageSpeed": 2.8, "averageMovingSpeed": 2.8,
                "maxSpeed": 4.0, "calories": 300, "bmrCalories": 50,
                "averageHR": g["averageHR"], "maxHR": g["maxHR"],
                "minHR": 90,
            },
            "splitSummaries": [],
        })
        return
    print(f"ERROR: mock tidak mengenal path {path}", file=sys.stderr)
    sys.exit(1)


def main():
    argv = sys.argv[1:]
    if not argv:
        print("mock garmin_helper: tanpa perintah", file=sys.stderr)
        return 1
    cmd = argv[0]
    state = _state()
    if cmd == "canary-check":
        print(json.dumps({"status": "PASS", "temuanToken": 0,
                          "temuanSurrogate": 0, "sumberDiperiksa": 0}))
        return 0
    if cmd == "token-check":
        print(json.dumps({"ok": True,
                          "token": {"length": 0, "is_jwt": False}}))
        return 0
    if cmd == "settings":
        _fail_check(state, "/userprofile-service/userprofile/settings")
        print(json.dumps({"measurementSystem": "metric",
                          "timeZone": "Asia/Bangkok"}))
        return 0
    if cmd == "raw":
        path = argv[1]
        params = {}
        i = 2
        while i < len(argv):
            if argv[i] == "--param" and i + 1 < len(argv):
                k, _, v = argv[i + 1].partition("=")
                params[k] = v
                i += 2
            else:
                i += 1
        cmd_raw(state, path, params)
        return 0
    if cmd == "activities":
        _fail_check(state, "/activitylist-service/activities/search/"
                           "activities")
        limit = 5
        if "--limit" in argv:
            limit = int(argv[argv.index("--limit") + 1])
        print(json.dumps([_activity(a) for a in
                          (state.get("activities") or [])[:limit]]))
        return 0
    if cmd == "today":
        d = argv[argv.index("--date") + 1] if "--date" in argv else None
        day = _day(state, d)
        _fail_check(state, "/usersummary-service/usersummary/daily")
        sl = _sleep_summary(d, day)
        hv = _hrv_summary(d, day)
        print(json.dumps({
            "daily_summary": _usersummary(d, day),
            "sleep": sl or {},
            "hrv": hv or {},
            "heart_rate": {"calendarDate": d,
                           "heartRateValues": _hr_values(state, d, day)},
        }))
        return 0
    if cmd == "daily-summary":
        d = argv[argv.index("--date") + 1] if "--date" in argv else None
        _fail_check(state, "/usersummary-service/usersummary/daily")
        print(json.dumps(_usersummary(d, _day(state, d))))
        return 0
    if cmd == "sleep":
        d = argv[argv.index("--date") + 1] if "--date" in argv else None
        print(json.dumps(_sleep_summary(d, _day(state, d)) or {}))
        return 0
    if cmd == "hrv":
        d = argv[argv.index("--date") + 1] if "--date" in argv else None
        print(json.dumps(_hrv_summary(d, _day(state, d)) or {}))
        return 0
    print(f"mock garmin_helper: perintah tak dikenal {cmd}",
          file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
