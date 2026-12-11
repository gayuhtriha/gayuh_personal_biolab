#!/usr/bin/env python3
"""cloud_sleep_chronology.py — Ekstraktor Master Data Mentah Garmin + 29 Modul Ilmiah BioLab untuk VAULT_R2 & TriCore Nexus v1.8.2.

Mengekspor 3 bundel pendamping lossless ke VAULT_R2 tanpa mengubah kontrak 16-blok `snapshot.json` (SC01):
1. `sleep_chronology.json` — Seluruh riwayat harian sejak Okt 2026: jam tidur & bangun WIB, tahapan Deep/REM/Light/Awake,
   sub-skor tidur Garmin, restless moments, sleep need, SpO2 rata-rata & minimum, HR tidur, respirasi tidur & bangun,
   Body Battery lengkap + daftar event pemicu (`bodyBatteryActivityEventList`), stres + proporsi zona, langkah, lantai, kalori, menit intensitas.
2. `sport_biomechanics.json` — Seluruh sesi olahraga sejak Okt 2026: penggabungan `activities` + payload mentah `raw/` +
   `activityDetails` + `analisisPascaOlahraga` + `kecerdasanLari` + `kecerdasanIntermiten` (VO2Max per sesi, Garmin Training Load,
   Aerobic & Anaerobic TE, Running Power, Cadence, GCT, Stride Length, Vertical Oscillation, Vertical Ratio, HR Zones Z1-Z5,
   Banister TRIMP, Efficiency Factor EF, Aerobic Decoupling, pemulihan tidur & HRV malam berikutnya).
3. `garmin_fr965_telemetry.json` — Telemetri performa asli Garmin Forerunner 965 via DI OAuth2 + Move IQ `Berkendara Motor`
   (`dailyEvents` `CYCLING` non-olahraga -> 0 beban kardio) + salinan utuh seluruh 29 blok perhitungan ilmiah BioLab!
"""
import json
import statistics
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from cloud_move_iq_motor import collect_move_iq_motor_commute

JKT = ZoneInfo("Asia/Jakarta")


def iso_to_wib_hhmm(iso_str):
    if not iso_str:
        return None
    try:
        dt = datetime.fromisoformat(str(iso_str).replace("Z", "+00:00"))
        dt = dt.replace(tzinfo=JKT) if dt.tzinfo is None else dt.astimezone(JKT)
        return dt.strftime("%H:%M")
    except Exception:
        return None


def _bed_axis_minutes(hhmm):
    if not hhmm or ":" not in hhmm:
        return None
    try:
        h, m = [int(x) for x in hhmm.split(":")[:2]]
        return (h * 60 + m - 18 * 60) % 1440
    except Exception:
        return None


def _axis_to_hhmm(axis_min, anchor_hour=18):
    if axis_min is None:
        return None
    total = (int(round(axis_min)) + anchor_hour * 60) % 1440
    return f"{total // 60:02d}:{total % 60:02d}"


def _sec_to_min(sec):
    if sec is None:
        return None
    try:
        v = float(sec)
        return int(round(v / 60.0)) if v >= 0 else None
    except Exception:
        return None


def _fmt_race_sec(sec):
    if not sec or not isinstance(sec, (int, float)) or sec <= 0:
        return None
    s = int(round(sec))
    h, rem = divmod(s, 3600)
    m, sc = divmod(rem, 60)
    return f"{h}:{m:02d}:{sc:02d}" if h > 0 else f"{m}:{sc:02d}"


def harvest_raw_garmin_archives(raw_dir: Path | None) -> dict:
    """Pindai seluruh berkas raw/index.jsonl untuk memanen field asli Garmin yang belum disimpan di SQLite."""
    out = {"sleep_extra": {}, "daily_extra": {}, "activity_extra": {}, "vo2max_history": [], "raw_dir": raw_dir}
    if not raw_dir or not (raw_dir / "index.jsonl").exists():
        return out
    vo2_by_date = {}
    for line in (raw_dir / "index.jsonl").read_text(encoding="utf-8", errors="ignore").splitlines():
        if not line.strip():
            continue
        try:
            rec = json.loads(line)
        except Exception:
            continue
        rel = rec.get("file")
        ep = str(rec.get("endpoint") or "")
        if not rel or not (raw_dir / rel).exists():
            continue
        try:
            body = json.loads((raw_dir / rel).read_text(encoding="utf-8", errors="ignore"))
        except Exception:
            continue

        if "dailySleep" in ep:
            items = body if isinstance(body, list) else ([body["dailySleepDTO"]] if isinstance(body, dict) and isinstance(body.get("dailySleepDTO"), dict) else [body])
            for it in items:
                if not isinstance(it, dict) or not it.get("calendarDate"):
                    continue
                dt = str(it["calendarDate"])
                sc_obj = it.get("sleepScores") or {}
                subscores = {}
                if isinstance(sc_obj, dict):
                    for k, v in sc_obj.items():
                        if isinstance(v, dict) and v.get("value") is not None:
                            subscores[k] = v.get("value")
                        elif isinstance(v, dict) and v.get("qualifierKey"):
                            subscores[k] = v.get("qualifierKey")
                sn = (it.get("sleepNeed") or {}).get("actual") or (it.get("sleepNeed") or {}).get("baseline")
                nsn = (it.get("nextSleepNeed") or {}).get("actual")
                se = out["sleep_extra"].setdefault(dt, {})
                if subscores:
                    se["subscores"] = subscores
                if it.get("restlessMomentsCount") is not None:
                    se["restless_moments"] = int(it["restlessMomentsCount"])
                if it.get("lowestSpO2Value") is not None:
                    se["lowest_spo2"] = float(it["lowestSpO2Value"])
                if it.get("highestRespirationValue") is not None:
                    se["highest_resp"] = float(it["highestRespirationValue"])
                if it.get("lowestRespirationValue") is not None:
                    se["lowest_resp"] = float(it["lowestRespirationValue"])
                if sn is not None:
                    se["sleep_need_min"] = int(sn)
                if nsn is not None:
                    se["next_sleep_need_min"] = int(nsn)

        elif "usersummary/daily" in ep and isinstance(body, dict) and body.get("calendarDate"):
            dt = str(body["calendarDate"])
            de = out["daily_extra"].setdefault(dt, {})
            if body.get("bodyBatteryAtWakeTime") is not None:
                de["bb_at_wake"] = int(body["bodyBatteryAtWakeTime"])
            if body.get("lowestSpo2") is not None:
                de["lowest_spo2"] = float(body["lowestSpo2"])
            ev_list = body.get("bodyBatteryActivityEventList")
            if isinstance(ev_list, list) and ev_list:
                clean_evs = []
                for ev in ev_list[:6]:
                    if isinstance(ev, dict) and ev.get("eventType"):
                        clean_evs.append({
                            "type": str(ev.get("eventType")),
                            "impact": ev.get("bodyBatteryImpact"),
                            "duration_min": _sec_to_min(ev.get("durationInMilliseconds", 0) / 1000.0) if ev.get("durationInMilliseconds") else None,
                            "feedback": ev.get("shortFeedback"),
                        })
                if clean_evs:
                    de["bb_events"] = clean_evs

        elif "activities/search/activities" in ep and isinstance(body, list):
            for a in body:
                if not isinstance(a, dict) or a.get("activityId") is None:
                    continue
                aid = str(a["activityId"])
                ae = out["activity_extra"].setdefault(aid, {})
                for src_k, dst_k in (
                    ("aerobicTrainingEffect", "aerobic_te"),
                    ("anaerobicTrainingEffect", "anaerobic_te"),
                    ("trainingEffectLabel", "te_label"),
                    ("activityTrainingLoad", "garmin_training_load"),
                    ("vO2MaxValue", "vo2max"),
                    ("averageRunningCadenceInStepsPerMinute", "avg_cadence_spm"),
                    ("maxRunningCadenceInStepsPerMinute", "max_cadence_spm"),
                    ("avgPower", "avg_power_w"),
                    ("maxPower", "max_power_w"),
                    ("normPower", "norm_power_w"),
                    ("avgGroundContactTime", "gct_ms"),
                    ("avgStrideLength", "stride_cm"),
                    ("avgVerticalOscillation", "vertical_osc_cm"),
                    ("avgVerticalRatio", "vertical_ratio_pct"),
                    ("steps", "steps"),
                    ("moderateIntensityMinutes", "mod_min"),
                    ("vigorousIntensityMinutes", "vig_min"),
                    ("waterEstimated", "sweat_loss_ml"),
                    ("minHR", "min_hr"),
                    ("hrTimeInZone_1", "z1_sec"),
                    ("hrTimeInZone_2", "z2_sec"),
                    ("hrTimeInZone_3", "z3_sec"),
                    ("hrTimeInZone_4", "z4_sec"),
                    ("hrTimeInZone_5", "z5_sec"),
                ):
                    if a.get(src_k) is not None:
                        ae[dst_k] = a[src_k]
                dt10 = str(a.get("startTimeLocal") or "")[:10]
                if a.get("vO2MaxValue") and len(dt10) == 10:
                    vo2_by_date[dt10] = float(a["vO2MaxValue"])

        elif "/activity-service/activity/" in ep and "/details" not in ep and isinstance(body, dict):
            aid = str(body.get("activityId") or "")
            s = body.get("summaryDTO") or {}
            if aid and isinstance(s, dict):
                ae = out["activity_extra"].setdefault(aid, {})
                for src_k, dst_k in (
                    ("trainingEffect", "aerobic_te"),
                    ("anaerobicTrainingEffect", "anaerobic_te"),
                    ("trainingEffectLabel", "te_label"),
                    ("activityTrainingLoad", "garmin_training_load"),
                    ("averageRunCadence", "avg_cadence_spm"),
                    ("maxRunCadence", "max_cadence_spm"),
                    ("averagePower", "avg_power_w"),
                    ("maxPower", "max_power_w"),
                    ("normalizedPower", "norm_power_w"),
                    ("groundContactTime", "gct_ms"),
                    ("strideLength", "stride_cm"),
                    ("verticalOscillation", "vertical_osc_cm"),
                    ("verticalRatio", "vertical_ratio_pct"),
                    ("waterEstimated", "sweat_loss_ml"),
                    ("recoveryHeartRate", "recovery_hr_drop"),
                ):
                    if s.get(src_k) is not None and ae.get(dst_k) is None:
                        ae[dst_k] = s[src_k]

    out["vo2max_history"] = [{"date": k, "vo2max": vo2_by_date[k]} for k in sorted(vo2_by_date)]
    return out


def build_sleep_chronology_payload(conn, snap: dict, raw_harvest: dict | None = None) -> dict:
    raw_harvest = raw_harvest or {"sleep_extra": {}, "daily_extra": {}}
    sleep_extra = raw_harvest.get("sleep_extra") or {}
    daily_extra = raw_harvest.get("daily_extra") or {}
    days_snap = {str(d.get("date")): d for d in (snap.get("days") or []) if isinstance(d, dict) and d.get("date")}
    ag = snap.get("atAGlance") or {}
    ag_date = str(ag.get("date") or snap.get("generatedForDate") or "")
    ag_slp = ag.get("sleepScore") or {}
    ag_bb = ag.get("bodyBattery") or {}

    rows = conn.execute(
        """SELECT date, sleep_seconds, sleep_score, sleep_start_local, sleep_end_local,
                  sleep_deep_seconds, sleep_light_seconds, sleep_rem_seconds, sleep_awake_seconds,
                  sleep_avg_spo2, sleep_avg_hr, respirasi_tidur, respirasi_bangun,
                  hrv_last_night, hrv_weekly_avg, hrv_status, hrv_baseline_low, hrv_baseline_high,
                  resting_hr, min_hr, max_hr, stress_avg, stress_max, stress_qualifier,
                  bb_max, bb_min, bb_latest, bb_charged, bb_drained,
                  steps, step_goal, distance_meters, floors_ascended,
                  calories_total, calories_active, calories_resting,
                  intensity_moderate, intensity_vigorous, intensity_total
             FROM daily ORDER BY date ASC"""
    ).fetchall()

    out_days, bed_axes, wake_mins, deep_mins, rem_mins = [], [], [], [], []

    for r in rows:
        dt = str(r["date"])
        ds = days_snap.get(dt) or {}
        se = sleep_extra.get(dt) or {}
        de = daily_extra.get(dt) or {}
        is_ag = dt == ag_date

        slp_sec = r["sleep_seconds"] if r["sleep_seconds"] is not None else (ds.get("sleepSeconds") if ds.get("sleepSeconds") is not None else (ag_slp.get("durationSeconds") if is_ag else None))
        slp_h = round(float(slp_sec) / 3600.0, 2) if slp_sec and float(slp_sec) > 0 else None

        start_iso = r["sleep_start_local"] or ds.get("sleepStartLocal") or (ag_slp.get("startLocal") if is_ag else None)
        end_iso = r["sleep_end_local"] or ds.get("sleepEndLocal") or (ag_slp.get("endLocal") if is_ag else None)
        bed_wib = iso_to_wib_hhmm(start_iso)
        wake_wib = iso_to_wib_hhmm(end_iso)

        deep_s = r["sleep_deep_seconds"] if r["sleep_deep_seconds"] is not None else (ds.get("sleepDeepSeconds") if ds.get("sleepDeepSeconds") is not None else (ag_slp.get("deepSeconds") if is_ag else None))
        light_s = r["sleep_light_seconds"] if r["sleep_light_seconds"] is not None else (ds.get("sleepLightSeconds") if ds.get("sleepLightSeconds") is not None else (ag_slp.get("lightSeconds") if is_ag else None))
        rem_s = r["sleep_rem_seconds"] if r["sleep_rem_seconds"] is not None else (ds.get("sleepRemSeconds") if ds.get("sleepRemSeconds") is not None else (ag_slp.get("remSeconds") if is_ag else None))
        awake_s = r["sleep_awake_seconds"] if r["sleep_awake_seconds"] is not None else (ds.get("sleepAwakeSeconds") if ds.get("sleepAwakeSeconds") is not None else (ag_slp.get("awakeSeconds") if is_ag else None))

        deep_m, rem_m, light_m, awake_m = _sec_to_min(deep_s), _sec_to_min(rem_s), _sec_to_min(light_s), _sec_to_min(awake_s)
        deep_pct = round((float(deep_s) / float(slp_sec)) * 100.0, 1) if (deep_s is not None and slp_sec and float(slp_sec) > 0) else None
        rem_pct = round((float(rem_s) / float(slp_sec)) * 100.0, 1) if (rem_s is not None and slp_sec and float(slp_sec) > 0) else None

        spo2 = r["sleep_avg_spo2"] if r["sleep_avg_spo2"] is not None else (ds.get("sleepAvgSpO2") if ds.get("sleepAvgSpO2") is not None else (ag_slp.get("avgSpO2") if is_ag else None))
        slp_hr = r["sleep_avg_hr"] if r["sleep_avg_hr"] is not None else ds.get("sleepAvgHeartRate")
        resp_slp = r["respirasi_tidur"] if r["respirasi_tidur"] is not None else ds.get("respirasiTidur")
        resp_wake = r["respirasi_bangun"]
        score = r["sleep_score"] if r["sleep_score"] is not None else (ds.get("sleepScore") if ds.get("sleepScore") is not None else (ag_slp.get("score") if is_ag else None))

        if bed_wib:
            ax = _bed_axis_minutes(bed_wib)
            if ax is not None:
                bed_axes.append(ax)
        if wake_wib and ":" in wake_wib:
            wh, wm = [int(x) for x in wake_wib.split(":")[:2]]
            wake_mins.append(wh * 60 + wm)
        if deep_m is not None and (slp_h or 0) >= 1.5:
            deep_mins.append(deep_m)
        if rem_m is not None and (slp_h or 0) >= 1.5:
            rem_mins.append(rem_m)

        out_days.append({
            "date": dt,
            "sleep_hours": slp_h,
            "sleep_seconds": int(slp_sec) if slp_sec is not None else None,
            "sleep_score": int(score) if score is not None else None,
            "sleep_start_local": start_iso,
            "sleep_end_local": end_iso,
            "bed_wib": bed_wib,
            "wake_wib": wake_wib,
            "deep_min": deep_m,
            "rem_min": rem_m,
            "light_min": light_m,
            "awake_min": awake_m,
            "deep_pct": deep_pct,
            "rem_pct": rem_pct,
            "sleep_subscores": se.get("subscores"),
            "restless_moments": se.get("restless_moments"),
            "sleep_need_min": se.get("sleep_need_min"),
            "next_sleep_need_min": se.get("next_sleep_need_min"),
            "spo2_avg": round(float(spo2), 1) if spo2 is not None else None,
            "lowest_spo2": se.get("lowest_spo2") or de.get("lowest_spo2"),
            "sleep_hr_avg": round(float(slp_hr), 1) if slp_hr is not None else None,
            "respirasi_tidur": round(float(resp_slp), 1) if resp_slp is not None else None,
            "respirasi_bangun": round(float(resp_wake), 1) if resp_wake is not None else None,
            "hrv_ms": r["hrv_last_night"] if r["hrv_last_night"] is not None else ds.get("hrvLastNightAvg"),
            "hrv_weekly_avg": r["hrv_weekly_avg"] if r["hrv_weekly_avg"] is not None else ds.get("hrvWeeklyAvg"),
            "hrv_status": r["hrv_status"] or ds.get("hrvStatus"),
            "hrv_baseline": [r["hrv_baseline_low"], r["hrv_baseline_high"]] if r["hrv_baseline_low"] is not None else None,
            "rhr_bpm": r["resting_hr"] if r["resting_hr"] is not None else ds.get("restingHeartRate"),
            "min_hr": r["min_hr"] if r["min_hr"] is not None else ds.get("minHeartRate"),
            "max_hr": r["max_hr"] if r["max_hr"] is not None else ds.get("maxHeartRate"),
            "stress_avg": r["stress_avg"] if r["stress_avg"] is not None else ds.get("stressAvg"),
            "stress_max": r["stress_max"] if r["stress_max"] is not None else ds.get("stressMax"),
            "stress_qualifier": r["stress_qualifier"] or ds.get("stressQualifier"),
            "bb_wake": de.get("bb_at_wake") or (ag_bb.get("atWake") if is_ag else None),
            "bb_max": r["bb_max"] if r["bb_max"] is not None else ds.get("bodyBatteryMax"),
            "bb_min": r["bb_min"] if r["bb_min"] is not None else ds.get("bodyBatteryMin"),
            "bb_charged": r["bb_charged"] if r["bb_charged"] is not None else ds.get("bodyBatteryCharged"),
            "bb_drained": r["bb_drained"] if r["bb_drained"] is not None else ds.get("bodyBatteryDrained"),
            "bb_events": de.get("bb_events"),
            "steps": r["steps"] if r["steps"] is not None else ds.get("steps"),
            "step_goal": r["step_goal"] if r["step_goal"] is not None else ds.get("stepGoal"),
            "distance_m": round(float(r["distance_meters"]), 1) if r["distance_meters"] is not None else None,
            "floors_ascended": round(float(r["floors_ascended"]), 1) if r["floors_ascended"] is not None else None,
            "calories_total": int(round(r["calories_total"])) if r["calories_total"] is not None else None,
            "calories_active": int(round(r["calories_active"])) if r["calories_active"] is not None else None,
            "calories_resting": int(round(r["calories_resting"])) if r["calories_resting"] is not None else None,
            "intensity_moderate": r["intensity_moderate"],
            "intensity_vigorous": r["intensity_vigorous"],
            "intensity_total": r["intensity_total"],
        })

    return {
        "schema_version": "1.8.2",
        "generated_at": datetime.now(JKT).isoformat(),
        "total_days": len(out_days),
        "days_with_sleep_window": sum(1 for x in out_days if x.get("bed_wib") and x.get("wake_wib")),
        "days_with_sleep_stages": sum(1 for x in out_days if x.get("deep_min") is not None or x.get("rem_min") is not None),
        "median_bed_wib": _axis_to_hhmm(statistics.median(bed_axes), 18) if bed_axes else None,
        "median_wake_wib": _axis_to_hhmm(statistics.median(wake_mins), 0) if wake_mins else None,
        "median_deep_min": int(round(statistics.median(deep_mins))) if deep_mins else None,
        "median_rem_min": int(round(statistics.median(rem_mins))) if rem_mins else None,
        "days": out_days,
    }


def build_sport_biomechanics_payload(conn, snap: dict, raw_harvest: dict | None = None) -> dict:
    """Gabungkan seluruh sesi olahraga dari SQLite activities + raw/ Garmin + activityDetails + analisisPascaOlahraga + kecerdasanLari."""
    raw_acts = (raw_harvest or {}).get("activity_extra") or {}
    det_map = snap.get("activityDetails") or {}
    pasca_map = ((snap.get("analisisPascaOlahraga") or {}).get("perAktivitas")) or {}
    lari_sessions = {str(s.get("activityId") or s.get("id")): s for s in (((snap.get("kecerdasanLari") or {}).get("sesi")) or []) if isinstance(s, dict)}

    rows = conn.execute(
        """SELECT id, name, type, start_local, location, distance_meters, duration_seconds,
                  calories, avg_hr, max_hr, avg_speed_mps, elevation_gain, elevation_loss
             FROM activities WHERE COALESCE(deleted_in_garmin, 0) = 0 ORDER BY start_local ASC"""
    ).fetchall()

    sessions = []
    for r in rows:
        aid = str(r["id"])
        rext = raw_acts.get(aid) or {}
        det = det_map.get(aid) if isinstance(det_map.get(aid), dict) else {}
        pasca = pasca_map.get(aid) if isinstance(pasca_map.get(aid), dict) else {}
        fakta = pasca.get("fakta") or {}
        lari_s = lari_sessions.get(aid) or {}

        start_loc = str(r["start_local"] or det.get("startLocal") or "")
        dt = start_loc[:10] if len(start_loc) >= 10 else None
        start_wib = start_loc[11:16] if len(start_loc) >= 16 else None
        dur_s = float(r["duration_seconds"] or det.get("durationSeconds") or 0)
        dist_m = r["distance_meters"] if r["distance_meters"] is not None else det.get("distanceMeters")
        dist_km = round(float(dist_m) / 1000.0, 2) if dist_m and float(dist_m) >= 50 else None
        tkey = str(r["type"] or det.get("type") or "other").lower()

        pace_str = None
        if dist_km and dist_km > 0.1 and dur_s > 0 and ("run" in tkey or "walk" in tkey or "hike" in tkey):
            spk = int(round(dur_s / dist_km))
            pace_str = f"{spk // 60}:{spk % 60:02d} /km"
        elif dist_km and dur_s > 60 and ("cycl" in tkey or "bike" in tkey):
            pace_str = f"{round(dist_km / (dur_s / 3600.0), 1)} km/j"

        z_tot = sum(float(rext.get(f"z{i}_sec") or 0) for i in range(1, 6))
        zones_pct = None
        if z_tot > 0:
            zones_pct = {f"Z{i}": round(float(rext.get(f"z{i}_sec") or 0) / z_tot * 100.0, 1) for i in range(1, 6)}
        elif isinstance((fakta.get("zonaDetak") or {}).get("zona"), dict):
            zones_pct = (fakta.get("zonaDetak") or {}).get("zona")

        sessions.append({
            "activity_id": aid,
            "date": dt,
            "start_wib": start_wib,
            "name": r["name"] or det.get("name") or tkey,
            "type": tkey,
            "category_label": pasca.get("kategoriLabel") or tkey,
            "location": r["location"] or det.get("location"),
            "duration_min": round(dur_s / 60.0, 1) if dur_s > 0 else None,
            "distance_km": dist_km,
            "pace_or_speed": pace_str,
            "calories": int(round(r["calories"])) if r["calories"] is not None else det.get("calories"),
            "steps": rext.get("steps"),
            "avg_hr": int(round(r["avg_hr"])) if r["avg_hr"] is not None else det.get("avgHeartRate"),
            "max_hr": int(round(r["max_hr"])) if r["max_hr"] is not None else det.get("maxHeartRate"),
            "hr_zones_pct": zones_pct,
            "dominant_zone": (fakta.get("zonaDetak") or {}).get("zonaDominan"),
            "trimp_banister": (fakta.get("ringkasan") or {}).get("beban"),
            "garmin_training_load": round(float(rext["garmin_training_load"]), 1) if rext.get("garmin_training_load") is not None else None,
            "aerobic_te": round(float(rext.get("aerobic_te") or det.get("trainingEffect")), 1) if (rext.get("aerobic_te") or det.get("trainingEffect")) is not None else None,
            "anaerobic_te": round(float(rext.get("anaerobic_te") or det.get("anaerobicTrainingEffect")), 1) if (rext.get("anaerobic_te") or det.get("anaerobicTrainingEffect")) is not None else None,
            "te_label": rext.get("te_label"),
            "vo2max_session": rext.get("vo2max"),
            "avg_cadence_spm": round(float(rext.get("avg_cadence_spm") or det.get("avgCadenceSpm")), 1) if (rext.get("avg_cadence_spm") or det.get("avgCadenceSpm")) is not None else None,
            "avg_power_w": int(round(float(rext.get("avg_power_w") or det.get("avgPower")))) if (rext.get("avg_power_w") or det.get("avgPower")) is not None else None,
            "norm_power_w": int(round(float(rext.get("norm_power_w") or det.get("normalizedPower")))) if (rext.get("norm_power_w") or det.get("normalizedPower")) is not None else None,
            "max_power_w": int(round(float(rext.get("max_power_w") or det.get("maxPower")))) if (rext.get("max_power_w") or det.get("maxPower")) is not None else None,
            "gct_ms": int(round(float(rext.get("gct_ms") or det.get("groundContactTimeMs")))) if (rext.get("gct_ms") or det.get("groundContactTimeMs")) is not None else None,
            "stride_cm": round(float(rext.get("stride_cm") or det.get("strideLengthCm")), 1) if (rext.get("stride_cm") or det.get("strideLengthCm")) is not None else None,
            "vertical_osc_cm": round(float(rext.get("vertical_osc_cm") or det.get("verticalOscillationCm")), 1) if (rext.get("vertical_osc_cm") or det.get("verticalOscillationCm")) is not None else None,
            "vertical_ratio_pct": round(float(rext.get("vertical_ratio_pct") or det.get("verticalRatio")), 1) if (rext.get("vertical_ratio_pct") or det.get("verticalRatio")) is not None else None,
            "elevation_gain_m": round(float(r["elevation_gain"] or det.get("elevationGain") or 0), 1) if (r["elevation_gain"] or det.get("elevationGain")) else None,
            "sweat_loss_ml": int(round(float(rext["sweat_loss_ml"]))) if rext.get("sweat_loss_ml") is not None else None,
            "efficiency_factor_ef": lari_s.get("ef"),
            "aerobic_decoupling_pct": lari_s.get("decouplingPersen"),
            "cadence_lock": (lari_s.get("cadenceLock") or {}).get("kemungkinanLock"),
            "distance_spike_label": (lari_s.get("lonjakanSesi") or {}).get("label") if (lari_s.get("lonjakanSesi") or {}).get("terdeteksi") else None,
            "intensity_vs_habit": (fakta.get("intensitas") or {}).get("labelSejenis"),
            "next_night_sleep_h": (fakta.get("malamBerikut") or {}).get("tidurJam"),
            "next_night_hrv_ms": (fakta.get("malamBerikut") or {}).get("hrv"),
            "post_sport_narrative": pasca.get("narasi"),
        })

    return {
        "schema_version": "1.8.2",
        "generated_at": datetime.now(JKT).isoformat(),
        "total_sessions": len(sessions),
        "sessions": sessions,
    }


def collect_live_fr965_and_full_science(snap: dict, raw_harvest: dict | None = None, sess_dir: Path | None = None) -> dict:
    """Tarik endpoint performa Garmin FR965 + Move IQ dailyEvents (Berkendara Motor) + kemas seluruh 29 blok ilmiah BioLab."""
    target_dt = str(snap.get("generatedForDate") or datetime.now(JKT).date().isoformat())
    fr965_live = {}
    garmin_client = None
    if sess_dir and sess_dir.exists() and (sess_dir / "garmin_tokens.json").exists():
        try:
            from garminconnect import Garmin
            g = Garmin()
            g.login(str(sess_dir))
            garmin_client = g
            for key, fn in (
                ("training_readiness", lambda: g.get_training_readiness(target_dt)),
                ("max_metrics_vo2", lambda: g.get_max_metrics(target_dt)),
                ("fitness_age", lambda: g.get_fitnessage_data(target_dt)),
                ("training_status", lambda: g.get_training_status(target_dt)),
                ("race_predictions", lambda: g.get_race_predictions()),
                ("lactate_threshold", lambda: g.get_lactate_threshold()),
                ("endurance_score", lambda: g.get_endurance_score(target_dt)),
                ("hill_score", lambda: g.get_hill_score(target_dt)),
            ):
                try:
                    val = fn()
                    if val:
                        fr965_live[key] = val
                except Exception:
                    pass
        except Exception:
            pass

    move_iq_motor = collect_move_iq_motor_commute(
        target_dt=target_dt,
        garmin_client=garmin_client,
        raw_dir=(raw_harvest or {}).get("raw_dir"),
        snap=snap,
    )

    vo2_hist = (raw_harvest or {}).get("vo2max_history") or []
    latest_vo2 = vo2_hist[-1] if vo2_hist else None

    rp = fr965_live.get("race_predictions")
    rp_clean = None
    if isinstance(rp, dict):
        rp_clean = {
            "5k": _fmt_race_sec(rp.get("time5K")),
            "10k": _fmt_race_sec(rp.get("time10K")),
            "half_marathon": _fmt_race_sec(rp.get("timeHalfMarathon")),
            "marathon": _fmt_race_sec(rp.get("timeMarathon")),
        }

    science_keys = (
        "kesiapan", "pelatihTidur", "bebanLatihan", "pitaHrv", "hrMalam", "kerataanMinggu",
        "keteraturanSirkadian", "kecerdasanIntermiten", "kecerdasanLari", "efisiensiTermalAqi",
        "detektorOverreaching", "simulatorKeputusan", "eksperimenMandiri", "trajektoriKlinisMcu",
        "ambientStrain", "stresResiliensi", "physicalStrainNeuralRecovery", "radarAnomali",
        "healthspan", "sportsSummary7d", "penghubungKejadian", "polaWawasan", "fiturGelombang1",
        "wawasanAtAGlance", "rencanaAdaptif", "briefMalam", "kartuHarian", "monthlyAggregates",
        "lifeEvents", "healthRecords", "baselines", "insights",
    )
    biolab_science = {k: snap.get(k) for k in science_keys if snap.get(k) is not None}
    biolab_science["allTimeRecords"] = (snap.get("layers") or {}).get("allTimeRecords")
    biolab_science["historyRange"] = (snap.get("layers") or {}).get("historyRange")

    return {
        "schema_version": "1.8.3",
        "generated_at": datetime.now(JKT).isoformat(),
        "target_date": target_dt,
        "vo2max_latest_from_activities": latest_vo2,
        "vo2max_history": vo2_hist[-30:],
        "race_predictions_formatted": rp_clean,
        "move_iq_motor_commute": move_iq_motor,
        "fr965_live_endpoints": fr965_live,
        "biolab_full_science": biolab_science,
    }


def append_sleep_clinical_flags(flags: list, entry: dict | None) -> list:
    if not entry:
        return flags
    out = list(flags)
    for k_src, prefix in (
        ("bed_wib", "bed_wib"),
        ("wake_wib", "wake_wib"),
        ("deep_min", "deep_m"),
        ("rem_min", "rem_m"),
        ("light_min", "light_m"),
        ("awake_min", "awake_m"),
        ("spo2_avg", "spo2"),
        ("lowest_spo2", "spo2_min"),
        ("sleep_hr_avg", "slp_hr"),
        ("respirasi_tidur", "resp"),
        ("respirasi_bangun", "resp_wake"),
        ("restless_moments", "restless"),
        ("bb_charged", "bb_chg"),
        ("bb_drained", "bb_drn"),
        ("floors_ascended", "floors"),
        ("calories_active", "cal_act"),
        ("intensity_total", "int_min"),
    ):
        if entry.get(k_src) is not None:
            out.append(f"{prefix}:{entry[k_src]}")
    return out
