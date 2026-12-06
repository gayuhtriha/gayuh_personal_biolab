# Bagian 04 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_main_01():
    cfg_full = _BANTUAN_TIDAK_TERIKAT
    # WP-6 (D175-G, mesin skalabilitas): lima pengambilan awal ini
    # saling bebas — dijalankan sejajar (benang pekerja) agar waktu
    # tunggu jaringan/tukar-token helper tidak berjumlah serial.
    # Hasil yang dipakai sesudahnya persis sama dengan urutan
    # serial lama; kegagalan satu panggilan tetap melempar dari
    # titik pakai yang sama.
    from concurrent.futures import ThreadPoolExecutor as _TPE
    with _TPE(max_workers=5) as _ex:
        _f_daily = _ex.submit(
            run, "raw", "/usersummary-service/v2/dailysummaries",
            "--param", f"startDate={FETCH_START.isoformat()}", "--param", f"endDate={END.isoformat()}")
        _f_sleeps = _ex.submit(
            run, "raw", "/sleep-service/sleep/dailySleepSummariesByDate",
            "--param", f"startDate={FETCH_START.isoformat()}", "--param", f"endDate={END.isoformat()}")
        _f_hrv = _ex.submit(
            run, "raw", f"/hrv-service/hrv/daily/{FETCH_START.isoformat()}/{END.isoformat()}")
        _f_acts = _ex.submit(run, "activities", "--limit", "10")
        _f_today = _ex.submit(run, "today", "--date", END.isoformat())
        daily = _f_daily.result()
        sleeps = _f_sleeps.result()
        hrv = _f_hrv.result()
        acts = _f_acts.result()
        today = _f_today.result()

    # D127-G: `days` = 14 tanggal terbit terakhir pada payload
    # ringkasan (urut tanggal; duplikat dimenangkan entri terakhir).
    # Run normal: persis [START..END]. Run sebelum hari berjalan
    # terbit: jendela bergeser utuh ke 14 hari terbit terakhir —
    # tanpa tanggal karangan dan tanpa baris di luar jendela yang
    # dinyatakan (kontrak R08/G04 utuh, tidak dilonggarkan).
    if isinstance(daily, dict):
        _by_date = {}
        for _d in daily.get("data", []):
            if isinstance(_d, dict) and _d.get("calendarDate"):
                _by_date[_d["calendarDate"]] = _d
        daily["data"] = [_by_date[k] for k in sorted(_by_date)][-14:]

    # Step 0.6b: config dibaca SEKALI di awal lewat penulis terpusat
    # (0.6a) dan dipakai rincian stres, tahap tidur, blok insights,
    # dan blok config snapshot — satu bacaan, satu versi config untuk
    # seluruh payload. Kegagalan baca jatuh ke bawaan pabrik (label
    # standar Garmin) agar snapshot tetap terbit.
    import copy as _copy
    import config_store as _cs
    try:
        cfg_full = _cs.read_config()
    except Exception as e:
        print(f"WARN: config tidak terbaca ({e}); memakai bawaan pabrik")
        cfg_full = _copy.deepcopy(_cs.FACTORY_DEFAULTS)

    sleep_by = {s["calendarDate"]: s for s in sleeps if isinstance(s, dict)}
    hrv_by = {h["calendarDate"]: h for h in hrv.get("hrvSummaries", [])}

    days = []
    for d in daily.get("data", []):
        dt = d["calendarDate"]
        mv = d.get("movement", {}) or {}
        cal = d.get("calories", {}) or {}
        hr = d.get("heartRate", {}) or {}
        st = d.get("stress", {}) or {}
        bb = d.get("bodyBattery", {}) or {}
        im = d.get("intensityMinutes", {}) or {}
        sl = sleep_by.get(dt, {})
        hv = hrv_by.get(dt, {})
        score = ((sl.get("sleepScores") or {}).get("overall") or {}).get("value")
        days.append({
            "date": dt,
            "steps": (mv.get("steps") or {}).get("value"),
            "stepGoal": (mv.get("steps") or {}).get("goal"),
            "distanceMeters": (mv.get("steps") or {}).get("distanceInMeters"),
            "floorsAscended": (mv.get("floorsAscended") or {}).get("value"),
            "caloriesTotal": cal.get("burnedTotal"),
            "caloriesActive": cal.get("burnedActive"),
            "caloriesResting": cal.get("burnedResting"),
            "restingHeartRate": hr.get("restingValue"),
            "minHeartRate": hr.get("minValue"),
            "maxHeartRate": hr.get("maxValue"),
            "stressAvg": st.get("avgLevel"),
            "stressMax": st.get("maxLevel"),
            "stressQualifier": st.get("qualifier"),
            "stressRestProportion": st.get("restProportion"),
            "stressLowProportion": st.get("lowStressProportion"),
            "stressMediumProportion": st.get("mediumStressProportion"),
            "stressHighProportion": st.get("highStressProportion"),
            "bodyBatteryMax": bb.get("maxValue"),
            "bodyBatteryMin": bb.get("minValue"),
            "bodyBatteryLatest": bb.get("latestValue"),
            "bodyBatteryCharged": bb.get("chargedValue"),
            "bodyBatteryDrained": bb.get("drainedValue"),
            "intensityModerate": im.get("moderate"),
            "intensityVigorous": im.get("vigorous"),
            "intensityTotal": (im.get("moderate") or 0) + 2 * (im.get("vigorous") or 0),
            "sleepSeconds": sl.get("sleepTimeSeconds"),
            "sleepDeepSeconds": sl.get("deepSleepSeconds"),
            "sleepLightSeconds": sl.get("lightSleepSeconds"),
            "sleepRemSeconds": sl.get("remSleepSeconds"),
            "sleepAwakeSeconds": sl.get("awakeSleepSeconds"),
            "sleepScore": score,
            "sleepAvgSpO2": sl.get("averageSpO2Value"),
            "sleepAvgHeartRate": sl.get("avgHeartRate"),
            # Step 0.9 (D7 aktivasi): respirasi tidur dari ringkasan
            # tidur (averageRespirationValue); absen -> NULL (D20).
            "respirasiTidur": sl.get("averageRespirationValue"),
            "sleepStartLocal": ms_to_local_iso(sl.get("sleepStartTimestampGMT")),
            "sleepEndLocal": ms_to_local_iso(sl.get("sleepEndTimestampGMT")),
            "hrvLastNightAvg": hv.get("lastNightAvg"),
            "hrvWeeklyAvg": hv.get("weeklyAvg"),
            "hrvStatus": hv.get("status"),
            "hrvBaselineLow": (hv.get("baseline") or {}).get("balancedLow"),
            "hrvBaselineHigh": (hv.get("baseline") or {}).get("balancedUpper"),
        })
    days.sort(key=lambda x: x["date"])
    by_date = {d["date"]: d for d in days}
    today_day = by_date.get(END.isoformat(), {})

    # Weekly intensity minutes: Garmin counts vigorous minutes double.
    monday = END - timedelta(days=END.weekday())
    week_days = []
    for i in range(7):
        wd = monday + timedelta(days=i)
        row = by_date.get(wd.isoformat())
        week_days.append({
            "date": wd.isoformat(),
            "total": row["intensityTotal"] if row else None,
            "moderate": row["intensityModerate"] if row else None,
            "vigorous": row["intensityVigorous"] if row else None,
        })
    week_total = sum(d["total"] or 0 for d in week_days)

    ds = today.get("daily_summary", {}) or {}
    tsl = today.get("sleep", {}) or {}
    thr = today.get("heart_rate", {}) or {}
    # Step 0.6b (AG01): seri berbasis waktu WIB + titik jeda di celah.
    series = hr_series_with_gaps(thr.get("heartRateValues"))
    # Step 0.6b (T4): tahap tidur + jendela penuh dari config.
    _stages, _window_seconds = sleep_stages(tsl, today_day, cfg_full)

    at_a_glance = {
        "date": END.isoformat(),
        "heartRate": {
            "resting": _pilih_nilai(ds.get("restingHeartRate"),
                              today_day.get("restingHeartRate")),
            "avg7dResting": ds.get("lastSevenDaysAvgRestingHeartRate"),
            "min": ds.get("minHeartRate"),
            "max": ds.get("maxHeartRate"),
            "seriesToday": series,
        },
        "intensityMinutes": {
            "weekTotal": week_total,
            "goal": _pilih_nilai(ds.get("intensityMinutesGoal"), 150),
            "weekStart": monday.isoformat(),
            "days": week_days,
        },
        "calories": {
            "total": ds.get("totalKilocalories"),
            "active": ds.get("activeKilocalories"),
            "resting": ds.get("bmrKilocalories"),
        },
        "stress": {
            "avg": _pilih_nilai(ds.get("averageStressLevel"),
                          today_day.get("stressAvg")),
            "max": ds.get("maxStressLevel"),
            "qualifier": ds.get("stressQualifier"),
            "restProportion": today_day.get("stressRestProportion"),
            "lowProportion": today_day.get("stressLowProportion"),
            "mediumProportion": today_day.get("stressMediumProportion"),
            "highProportion": today_day.get("stressHighProportion"),
            # Step 0.6b (T3): rincian segmen dari durasi usersummary
            # (termasuk segmen "lainnya") — legenda Space memakai ini.
            "breakdown": stress_breakdown(ds, cfg_full),
        },
        "trainingReadiness": {
            "available": False,
            "note": "Training Readiness tidak disediakan oleh Garmin Personal API. Lihat skor aslinya di jam atau aplikasi Garmin Connect.",
        },
        "bodyBattery": {
            "current": ds.get("bodyBatteryMostRecentValue"),
            "highest": ds.get("bodyBatteryHighestValue"),
            "lowest": ds.get("bodyBatteryLowestValue"),
            "charged": ds.get("bodyBatteryChargedValue"),
            "drained": ds.get("bodyBatteryDrainedValue"),
            "atWake": ds.get("bodyBatteryAtWakeTime"),
            "duringSleep": ds.get("bodyBatteryDuringSleep"),
        },
        "sleepScore": {
            "score": today_day.get("sleepScore"),
            "durationSeconds": _pilih_nilai(tsl.get("sleepTimeSeconds"),
                                      today_day.get("sleepSeconds")),
            "deepSeconds": tsl.get("deepSleepSeconds"),
            "lightSeconds": tsl.get("lightSleepSeconds"),
            "remSeconds": tsl.get("remSleepSeconds"),
            "awakeSeconds": tsl.get("awakeSleepSeconds"),
            "startLocal": ms_to_local_iso(tsl.get("sleepStartTimestampGMT")),
            "endLocal": ms_to_local_iso(tsl.get("sleepEndTimestampGMT")),
            "avgSpO2": ds.get("averageSpo2"),
        },
        # Step 0.6b (T4): tahap tidur dengan penyebut jendela penuh.
        "sleep": {
            "stages": _stages,
            "windowSeconds": _window_seconds,
        },
        "hrvStatus": {
            "status": today_day.get("hrvStatus"),
            "lastNightAvg": today_day.get("hrvLastNightAvg"),
            "weeklyAvg": today_day.get("hrvWeeklyAvg"),
            "baselineLow": today_day.get("hrvBaselineLow"),
            "baselineHigh": today_day.get("hrvBaselineHigh"),
            # Gelombang 4 (D83-G; audit A-31): asal kedua rentang
            # dinyatakan eksplisit — rentang di blok ini dari
            # Garmin; rentang di blok baselines adalah rentang
            # personal hasil hitungan pipeline.
            "rentangLabel": "Rentang dari Garmin",
            "weeklyAvgLabel": "Rata-rata 7 hari dari Garmin",
        },
        "steps": {
            "total": _pilih_nilai(ds.get("totalSteps"),
                            today_day.get("steps")),
            "goal": _pilih_nilai(ds.get("dailyStepGoal"),
                           today_day.get("stepGoal")),
            "distanceMeters": ds.get("totalDistanceMeters"),
        },
    }

    activities = []
    for a in acts if isinstance(acts, list) else []:
        activities.append({
            "id": a.get("activityId"),
            "name": a.get("activityName"),
            "type": (a.get("activityType") or {}).get("typeKey"),
            "startLocal": a.get("startTimeLocal"),
            "location": a.get("locationName"),
            "distanceMeters": a.get("distance"),
            "durationSeconds": a.get("duration"),
            "movingDurationSeconds": a.get("movingDuration"),
            "calories": a.get("calories"),
            "avgHeartRate": a.get("averageHR"),
            "maxHeartRate": a.get("maxHR"),
            "avgSpeedMps": a.get("averageSpeed"),
            "maxSpeedMps": a.get("maxSpeed"),
            "elevationGain": a.get("elevationGain"),
            "elevationLoss": a.get("elevationLoss"),
            "steps": a.get("steps"),
            "avgCadenceSpm": a.get("averageRunningCadenceInStepsPerMinute"),
            "trainingEffectLabel": a.get("trainingEffectLabel"),
            "aerobicTrainingEffect": a.get("aerobicTrainingEffect"),
            "anaerobicTrainingEffect": a.get("anaerobicTrainingEffect"),
            "activityTrainingLoad": a.get("activityTrainingLoad"),
        })

    # WP-3 (D172-G, R-DEV-08): FASE TULIS satu-satunya build —
    # semua pembaruan basis data selesai di sini, sebelum
    # perakitan snapshot dimulai; sesudah baris ini seluruh
    # koneksi build adalah baca-saja (mode=ro).
    _stored_rows = persiapan_tulis_sebelum_rakit(days, cfg_full)

    # Per-activity detail for the clickable detail view.
    # SI-28(b) (D140-G): cache rincian per aktivitas di history.db
    # (tabel activity_details_cache, kunci hash ringkasan
    # aktivitas dari daftar). Aktivitas yang ringkasannya tidak
    # berubah memakai rincian tersimpan — 2 panggilan per
    # aktivitas terhemat; pada run tanpa aktivitas baru hanya
    # SATU entri tertua yang disegarkan (rotasi). Cache mati
    # (basis data tak tersedia) -> perilaku lama: ambil semua.
    details = {}
    _dc_conn = None
    _dc_cache = {}
    _dc_hash = {}
    _dc_rotasi = None
    _dc_pending = []
    try:
        import hashlib as _hl
        # WP-3: cache kini DIBACA lewat koneksi baca-saja; tabelnya
        # dijamin ada oleh persiapan_tulis_sebelum_rakit dan entri
        # baru dikumpulkan lalu ditulis persiapan run berikutnya
        # dari rincian yang sama (hash ringkasan menjadi kunci).
        _dc_conn = buka_koneksi_baca_saja()
        for _a in activities:
            _h = _hl.sha256(json.dumps(
                _a, sort_keys=True, ensure_ascii=False,
                default=str).encode("utf-8")).hexdigest()
            _dc_hash[str(_a["id"])] = _h
            _r = _dc_conn.execute(
                "SELECT hash_ringkasan, diambil_pada, rincian"
                " FROM activity_details_cache WHERE activity_id = ?",
                (str(_a["id"]),)).fetchone()
            if _r and _r[0] == _h and _r[2]:
                _dc_cache[str(_a["id"])] = (_r[1] or "", _r[2])
        if len(_dc_cache) == len(activities) and _dc_cache:
            _dc_rotasi = min(_dc_cache,
                             key=lambda k: _dc_cache[k][0])
    except Exception as _e:
        print(f"WARN: cache rincian aktivitas nonaktif: {_e}")
        _dc_conn = None
        _dc_cache = {}
    return (cfg_full, days, week_total, at_a_glance, activities, _stored_rows, details, _dc_conn, _dc_cache, _dc_hash, _dc_rotasi, _dc_pending,)
