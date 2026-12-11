#!/usr/bin/env python3
"""cloud_move_iq_motor.py — Reklasifikasi Otomatis Garmin Move IQ CYCLING -> Berkendara Motor (<= 600 baris, R-DEV-02).

Menarik `/wellness-service/wellness/dailyEvents?calendarDate=YYYY-MM-DD` (`get_all_day_events`) serta arsip `raw/`,
lalu mengonversi event Move IQ `CYCLING` otomatis yang TIDAK beririsan dengan aktivitas olahraga GPS `.FIT` manual
menjadi mobilitas komuter `Berkendara Motor` (0 beban latihan kardio / 0 TRIMP) di zona waktu Asia/Jakarta (WIB).
"""
import json
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")


def _extract_hhmm_and_min(ts_str):
    if not ts_str:
        return None, None
    s = str(ts_str).strip()
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        dt = dt.replace(tzinfo=JKT) if dt.tzinfo is None else dt.astimezone(JKT)
        return dt.strftime("%H:%M"), dt.hour * 60 + dt.minute
    except Exception:
        if len(s) >= 16 and s[10] in ("T", " ") and ":" in s[11:16]:
            try:
                hh, mm = [int(x) for x in s[11:16].split(":")[:2]]
                return f"{hh:02d}:{mm:02d}", hh * 60 + mm
            except Exception:
                return None, None
    return None, None


def _min_to_hhmm(total_min: int) -> str:
    norm = int(round(total_min)) % 1440
    return f"{norm // 60:02d}:{norm % 60:02d}"


def reclassify_day_move_iq_events(date_iso: str, raw_events: list, manual_sport_windows: list) -> dict:
    total_motor_min = 0
    windows_wib = []
    trips = []

    for ev in raw_events or []:
        if not isinstance(ev, dict):
            continue
        ev_kind = f"{ev.get('activityType') or ''} {ev.get('eventType') or ''} {ev.get('activityTypeKey') or ''}".upper()
        if not any(k in ev_kind for k in ("CYCLING", "BIKING", "RIDE")):
            continue

        dur_ms = ev.get("durationInMilliseconds")
        dur_sec = ev.get("durationSeconds") or ev.get("duration")
        if isinstance(dur_ms, (int, float)) and dur_ms > 0:
            dur_min = int(round(float(dur_ms) / 60000.0))
        elif isinstance(dur_sec, (int, float)) and dur_sec > 0:
            dur_min = int(round(float(dur_sec) / 60.0))
        else:
            dur_min = 0

        if dur_min < 3 or dur_min > 180:
            continue

        _, st_min = _extract_hhmm_and_min(ev.get("startTimeLocal") or ev.get("startTimestampLocal") or ev.get("startTimeGMT"))
        _, en_min_raw = _extract_hhmm_and_min(ev.get("endTimeLocal") or ev.get("endTimestampLocal"))
        en_min = en_min_raw if en_min_raw is not None else (st_min + dur_min if st_min is not None else None)

        if st_min is not None and en_min is not None:
            overlaps_sport = any((st_min <= sp_end + 12 and en_min >= sp_start - 12) for sp_start, sp_end in manual_sport_windows)
            if overlaps_sport:
                continue
            win_str = f"{_min_to_hhmm(st_min)}–{_min_to_hhmm(en_min)} WIB ({dur_min} mnt)"
            trips.append({"start_wib": _min_to_hhmm(st_min), "end_wib": _min_to_hhmm(en_min), "duration_min": dur_min, "cardio_trimp_load": 0})
        else:
            win_str = f"{dur_min} mnt"
            trips.append({"start_wib": None, "end_wib": None, "duration_min": dur_min, "cardio_trimp_load": 0})

        windows_wib.append(win_str)
        total_motor_min += dur_min

    return {
        "date": date_iso,
        "label": "Berkendara Motor",
        "source": "garmin_move_iq_cycling_reclassified",
        "zero_cardio_trimp_load": True,
        "trip_count": len(trips),
        "total_motor_min": total_motor_min,
        "windows_wib": windows_wib,
        "trips": trips,
    }


def collect_move_iq_motor_commute(target_dt: str, garmin_client=None, raw_dir: Path | None = None, snap: dict | None = None) -> dict:
    manual_by_date = {}
    for act in ((snap or {}).get("activityDetails") or {}).values():
        if not isinstance(act, dict):
            continue
        st_loc = str(act.get("startLocal") or "")
        if len(st_loc) >= 16:
            dt10 = st_loc[:10]
            _, st_m = _extract_hhmm_and_min(st_loc)
            dur_m = int(round(float(act.get("durationSeconds") or 1800) / 60.0))
            if st_m is not None:
                manual_by_date.setdefault(dt10, []).append((st_m, st_m + max(5, dur_m)))

    events_by_date = {}
    if raw_dir and (raw_dir / "index.jsonl").exists():
        for line in (raw_dir / "index.jsonl").read_text(encoding="utf-8", errors="ignore").splitlines():
            if "dailyEvents" not in line:
                continue
            try:
                rec = json.loads(line)
                rel = rec.get("file")
                if not rel or not (raw_dir / rel).exists():
                    continue
                body = json.loads((raw_dir / rel).read_text(encoding="utf-8", errors="ignore"))
                ev_list = body if isinstance(body, list) else (body.get("dailyEvents") or body.get("events") or [])
                dt_param = str(rec.get("date") or "")[:10]
                if len(dt_param) == 10 and isinstance(ev_list, list):
                    events_by_date.setdefault(dt_param, []).extend(ev_list)
            except Exception:
                continue

    if garmin_client is not None:
        try:
            anchor = datetime.fromisoformat(target_dt).date()
        except Exception:
            anchor = datetime.now(JKT).date()
        for back in range(6, -1, -1):
            d_iso = (anchor - timedelta(days=back)).isoformat()
            try:
                if hasattr(garmin_client, "get_all_day_events"):
                    live_ev = garmin_client.get_all_day_events(d_iso)
                else:
                    live_ev = garmin_client.connectapi(f"/wellness-service/wellness/dailyEvents?calendarDate={d_iso}")
                ev_list = live_ev if isinstance(live_ev, list) else ((live_ev or {}).get("dailyEvents") or (live_ev or {}).get("events") or [])
                if isinstance(ev_list, list) and ev_list:
                    events_by_date[d_iso] = ev_list
            except Exception:
                continue

    recent_days = []
    for dt_key in sorted(events_by_date.keys())[-14:]:
        day_res = reclassify_day_move_iq_events(dt_key, events_by_date[dt_key], manual_by_date.get(dt_key, []))
        if day_res["trip_count"] > 0:
            recent_days.append(day_res)

    return {
        "rule": "Garmin Move IQ CYCLING tanpa aktivitas olahraga GPS manual direklasifikasi otomatis menjadi Berkendara Motor (0 beban latihan kardio/TRIMP)",
        "target_date": target_dt,
        "days_with_motor_commute": len(recent_days),
        "recent_days": recent_days,
    }
