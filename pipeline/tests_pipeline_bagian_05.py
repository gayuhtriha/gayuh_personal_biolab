# Bagian 05 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t05(conn):
    """T05 — Insight 14 hari dari Python (Step 0.6b; aturan rata-rata
    diperbarui D33 Step 0.8): blok insights pada snapshot run ini
    dibandingkan dengan (a) hitung-ulang independen dari history.db
    untuk jendela yang sama, dan (b) fixture DB sementara 3 hari
    dengan nilai terhitung manual — termasuk satu hari steps null
    (WAJIB dikeluarkan dari penyebut menurut D33: rata-rata steps
    fixture = (10000 + 5000) / 2 = 7500, BUKAN 5000 aturan lama) dan
    satu malam < 6 jam. Bukti FAIL: insights fixture yang dirusak
    terdeteksi oleh pembanding yang sama (D18)."""
    t = time.time()
    import copy as _copy
    import build_snapshot
    import config_store
    from history_store import history_row_to_day
    checks = []
    cfg = config_store.read_config()
    payload, src = _snapshot_for_tests()
    ins = (payload or {}).get("insights")
    checks.append({
        "label": "blok insights ada pada snapshot run ini",
        "expected": "ada", "actual": f"ada ({src})" if ins else "hilang",
        "ok": isinstance(ins, dict)})
    if isinstance(ins, dict):
        rows = [{"date": r["date"], **history_row_to_day(r)}
                for r in conn.execute(
                    "SELECT * FROM daily WHERE date BETWEEN ? AND ?"
                    " ORDER BY date",
                    (ins["periodStart"], ins["periodEnd"]))]
        # SI-17 (D140-G): himpunan hari berjalan dari tabel
        # completeness DB yang sama (bukan dari payload).
        try:
            berjalan_db = {r[0] for r in conn.execute(
                "SELECT date FROM completeness WHERE berjalan = 1")}
        except Exception:
            berjalan_db = set()
        exp = _expected_insights(rows, cfg, berjalan=berjalan_db)
        if src != "payload run ini":
            # Snapshot tersimpan mendahului aturan SI-17/SI-20
            # (pola D126-G): bandingkan BANGUN-ULANG blok insights
            # dari baris DB yang sama (dengan completeness
            # terpasang) melawan hitung-ulang independen. Pada run
            # sinkron, payload kandidat dibandingkan apa adanya.
            import build_snapshot as _bs
            rows_k = [dict(r, completeness={
                "berjalan": r["date"] in berjalan_db})
                for r in rows]
            ins = _bs.build_insights(rows_k, cfg)
        diffs = _insights_diff(exp, ins)
        checks.append({
            "label": "insights payload = hitung-ulang independen "
                     "history.db (jendela snapshot)",
            "expected": "0 selisih",
            "actual": f"{len(diffs)} selisih"
                      + (": " + "; ".join(diffs[:4]) if diffs else ""),
            "ok": not diffs})
    # --- fixture DB sementara, nilai terhitung manual ---
    fx_rows = [
        {"date": "2026-01-01", "steps": 10000, "sleep_seconds": 25200,
         "sleep_score": 80, "hrv_last_night": 90, "resting_hr": 50,
         "stress_avg": 20, "bb_max": 90},
        {"date": "2026-01-02", "steps": None, "sleep_seconds": 18000,
         "sleep_score": 60, "hrv_last_night": 80, "resting_hr": 52,
         "stress_avg": 40, "bb_max": 80},
        {"date": "2026-01-03", "steps": 5000, "sleep_seconds": 28800,
         "sleep_score": 90, "hrv_last_night": None, "resting_hr": 48,
         "stress_avg": 60, "bb_max": 100},
    ]
    fx_expected = {
        "periodStart": "2026-01-01", "periodEnd": "2026-01-03",
        "days": 3,
        # D33: steps null dikeluarkan dari penyebut ->
        # (10000 + 5000) / 2 = 7500 (aturan 0.6b memberi 5000).
        "averages": {"steps": 7500, "sleepHours": 6.7,
                     "sleepScore": 76.7, "hrvMs": 85.0,
                     "restingHr": 50.0, "stressAvg": 40.0,
                     "bodyBatteryMax": 90.0},
        # SI-20 (D140-G): median fixture — steps [10000, 5000]
        # -> 7500; tidur [7, 5, 8] jam -> 7,0; skor [80, 60, 90]
        # -> 80; HRV [90, 80] -> 85,0; RHR [50, 52, 48] -> 50;
        # stres [20, 40, 60] -> 40; BB [90, 80, 100] -> 90.
        "medians": {"steps": 7500, "sleepHours": 7.0,
                    "sleepScore": 80.0, "hrvMs": 85.0,
                    "restingHr": 50.0, "stressAvg": 40.0,
                    "bodyBatteryMax": 90.0},
        "hariDikecualikan": [],
        "averagesN": {"steps": 2, "sleepHours": 3, "sleepScore": 3,
                      "hrvMs": 2, "restingHr": 3, "stressAvg": 3,
                      "bodyBatteryMax": 3},
        "counts": {"daysWithSteps": 2, "shortNights": 1},
        "stress": {"avg": 40.0, "label": "Low",
                   "zoneDays": [{"label": "Rest", "count": 1},
                                {"label": "Low", "count": 1},
                                {"label": "Medium", "count": 1},
                                {"label": "High", "count": 0}]},
        "extremes": {
            "stepsBest": {"date": "2026-01-01", "value": 10000},
            "stepsWorst": {"date": "2026-01-03", "value": 5000},
            "sleepLongest": {"date": "2026-01-03", "hours": 8.0},
            "sleepShortest": {"date": "2026-01-02", "hours": 5.0}},
    }
    with tempfile.TemporaryDirectory() as td:
        fconn = sqlite3.connect(Path(td) / "fx.db")
        fconn.row_factory = sqlite3.Row
        fconn.execute(
            f"CREATE TABLE daily ({', '.join(DAILY_COLUMNS)})")
        for row in fx_rows:
            cols = list(row)
            fconn.execute(
                f"INSERT INTO daily ({', '.join(cols)}) VALUES "
                f"({', '.join('?' * len(cols))})",
                [row[c] for c in cols])
        fx_days = [{"date": r["date"], **history_row_to_day(r)}
                   for r in fconn.execute("SELECT * FROM daily"
                                          " ORDER BY date")]
        fconn.close()
    fx_got = build_snapshot.build_insights(fx_days, cfg)
    fx_diffs = _insights_diff(fx_expected, fx_got)
    checks.append({
        "label": "fixture 3 hari (steps null dikeluarkan dari "
                 "penyebut D33, 1 malam pendek) = nilai terhitung "
                 "manual",
        "expected": "0 selisih",
        "actual": f"{len(fx_diffs)} selisih"
                  + (": " + "; ".join(fx_diffs[:4]) if fx_diffs else ""),
        "ok": not fx_diffs})
    # SI-17 (D140-G): hari ke-4 berstatus berjalan dengan nilai
    # ekstrem TIDAK mengubah satu pun agregat; ia hanya muncul di
    # hariDikecualikan + menjadi periodEnd + menambah penghitung
    # jendela `days`.
    fx_berjalan = fx_days + [{
        "date": "2026-01-04", "steps": 99999,
        "sleepSeconds": 36000, "sleepScore": 100,
        "hrvLastNightAvg": 999, "restingHeartRate": 30,
        "stressAvg": 1, "bodyBatteryMax": 100,
        "completeness": {"berjalan": True}}]
    bj = build_snapshot.build_insights(fx_berjalan, cfg)
    kunci_agregat = ("averages", "medians", "averagesN", "counts",
                     "stress", "extremes")
    sama = all(bj.get(k) == fx_got.get(k) for k in kunci_agregat)
    checks.append({
        "label": "SI-17: hari berjalan ekstrem (langkah 99.999, "
                 "tidur 10 jam) tidak mengubah agregat; tercatat "
                 "di hariDikecualikan",
        "expected": "agregat identik fixture 3 hari; "
                    "hariDikecualikan [2026-01-04]; periodEnd "
                    "2026-01-04; days 4",
        "actual": (f"agregat sama {sama}; dikecualikan "
                   f"{bj.get('hariDikecualikan')}; periodEnd "
                   f"{bj.get('periodEnd')}; days {bj.get('days')}"),
        "ok": sama and bj.get("hariDikecualikan") == ["2026-01-04"]
        and bj.get("periodEnd") == "2026-01-04"
        and bj.get("days") == 4})
    rusak = _copy.deepcopy(fx_got)
    rusak["averages"]["steps"] = 5001
    rusak["stress"]["label"] = "High"
    rusak_diffs = _insights_diff(fx_expected, rusak)
    checks.append({
        "label": "bukti FAIL: insights rusak (steps 5001, label High) "
                 "terdeteksi pembanding",
        "expected": ">= 2 selisih terdeteksi",
        "actual": f"{len(rusak_diffs)} selisih terdeteksi",
        "ok": len(rusak_diffs) >= 2})
    return _result("T05", "Insight 14 hari dari Python (hitung-ulang "
                   "independen + fixture terhitung manual)",
                   "Perhitungan", checks, t)


def test_t06(conn):
    """T06 — Footer grafik dari Python & config (Step 0.6b): (a) enam
    footer string non-kosong pada payload nyata; (b) footer stres
    memuat label config yang sesuai stress.avg; (c) fixture: config
    dengan zona Low dilebarkan (26–60) mengubah label & footer —
    membuktikan label BUKAN hardcoded. Bukti FAIL: dengan rentang
    bawaan, rata-rata fixture 55 berlabel Medium, sehingga asersi
    label pada config lebar akan FAIL bila kode mengabaikan config."""
    t = time.time()
    import copy as _copy
    import build_snapshot
    import config_store
    checks = []
    cfg = config_store.read_config()
    payload, src = _snapshot_for_tests()
    ins = (payload or {}).get("insights") or {}
    footers = ins.get("footers") or {}
    keys = ("steps", "sleep", "hrv", "stress", "heartRate",
            "bodyBattery")
    terisi = sum(1 for k in keys
                 if isinstance(footers.get(k), str)
                 and footers[k].strip())
    checks.append({
        "label": "enam footer string non-kosong pada payload nyata",
        "expected": "6 footer terisi",
        "actual": f"{terisi} footer terisi", "ok": terisi == 6})
    avg = (ins.get("stress") or {}).get("avg")
    label = (ins.get("stress") or {}).get("label")
    exp_label = None
    if avg is not None:
        # Konvensi klasifikasi D136-G (persetujuan user 2026-12-03,
        # sisa E-16): pita dengan batas bawah terbesar yang <= nilai
        # — rata-rata pecahan di celah antar pita (mis. 25,8) kini
        # berlabel pita di bawah celah, bukan None. Ekspektasi di
        # sini mengikuti keputusan user itu, dihitung independen
        # dari config (bukan memanggil stress_category).
        _kand = [r for r in cfg["label"]["stres"] if r["min"] <= avg]
        if _kand:
            exp_label = max(_kand, key=lambda r: r["min"])["label"]
    checks.append({
        "label": "label stres payload = kategori config untuk "
                 "stress.avg",
        "expected": str(exp_label), "actual": str(label),
        "ok": label == exp_label})
    # Perbaikan 2026-12-03 (mandat user "hilangkan semua bug fail"):
    # cek lama menuntut footer memuat "(None)" pada keadaan label
    # kosong — ekspektasi yang mustahil benar, karena build_insights
    # memang merender label kosong sebagai "(—)" (pilihan tampilan
    # yang disengaja; teks "(None)" adalah kebocoran repr Python ke
    # copy pengguna). Kini: label ada → footer wajib memuat
    # "(<label>)"; label None → footer wajib memuat "(—)" dan TIDAK
    # boleh memuat "(None)". Sesudah D136-G label None hanya tersisa
    # untuk rata-rata kosong/di bawah pita pertama; cabang ini tetap
    # dipertahankan persis untuk keadaan itu.
    exp_footer = f"({exp_label})" if exp_label else "(—)"
    checks.append({
        "label": "footer stres memuat label config",
        "expected": f"memuat '{exp_footer}'",
        "actual": (footers.get("stress") or "")[:80],
        "ok": exp_footer in (footers.get("stress") or "")
        and "(None)" not in (footers.get("stress") or "")})
    # Penjaga kebocoran repr Python (perbaikan 2026-12-03): teks
    # Insight yang DIBANGUN build_insights dari hari-hari payload
    # tidak boleh memuat "(None)" — label kosong dirender "—" sama
    # seperti footer. Dinilai dari bangun-ulang generator (bukan
    # teks tersimpan) supaya penjaga mengunci KODE pembangunnya;
    # snapshot tersimpan ikut bersih pada pembangunan berikutnya.
    try:
        _ulang = build_snapshot.build_insights(
            (payload or {}).get("days") or [], cfg)
        _teks_ulang = _ulang.get("texts") or []
    except Exception:
        _teks_ulang = ins.get("texts") or []
    bocor_none = [t for t in _teks_ulang if "(None)" in str(t)]
    checks.append({
        "label": "teks Insight bangun-ulang bebas kebocoran '(None)'",
        "expected": "0 teks memuat '(None)'",
        "actual": f"{len(bocor_none)} teks memuat '(None)'",
        "ok": not bocor_none})
    # --- fixture: rata-rata stres 55 (55, 58, 52) ---
    fx_days = [
        {"date": f"2026-02-0{i}", "steps": 6000,
         "sleepSeconds": 25200, "sleepScore": 75,
         "hrvLastNightAvg": 80, "restingHeartRate": 50,
         "stressAvg": v, "bodyBatteryMax": 85}
        for i, v in enumerate((55, 58, 52), 1)]
    wide = _copy.deepcopy(cfg)
    wide["label"]["stres"] = [
        {"min": 0, "max": 25, "label": "Rest"},
        {"min": 26, "max": 60, "label": "Low"},
        {"min": 61, "max": 75, "label": "Medium"},
        {"min": 76, "max": 100, "label": "High"}]
    got_wide = build_snapshot.build_insights(fx_days, wide)
    checks.append({
        "label": "fixture config Low 26–60: label stres rata-rata 55",
        "expected": "Low", "actual": str(got_wide["stress"]["label"]),
        "ok": got_wide["stress"]["label"] == "Low"})
    checks.append({
        "label": "fixture config lebar: footer stres mengikuti config",
        "expected": "memuat '(Low)'",
        "actual": got_wide["footers"]["stress"][:80],
        "ok": "(Low)" in got_wide["footers"]["stress"]})
    checks.append({
        "label": "fixture config lebar: zoneDays Low = 3 hari",
        "expected": 3,
        "actual": got_wide["stress"]["zoneDays"][1]["count"],
        "ok": got_wide["stress"]["zoneDays"][1]["count"] == 3})
    got_base = build_snapshot.build_insights(fx_days, cfg)
    checks.append({
        "label": "bukti FAIL: rentang bawaan memberi label Medium "
                 "untuk fixture yang sama (hardcoded akan tertangkap)",
        "expected": "Medium (berbeda dari Low)",
        "actual": str(got_base["stress"]["label"]),
        "ok": got_base["stress"]["label"] == "Medium"})
    return _result("T06", "Footer grafik dari Python & config (label "
                   "mengikuti config, bukan hardcoded)",
                   "Konfigurasi", checks, t)


# ---------- Step 0.7: T07 (field-drought), T08 (kategori), T09
# (outlier HR) ----------

DROUGHT_METRICS = ("hrv", "tidur", "stres", "bb")


def detect_field_drought(rows):
    """Detektor murni field-drought (D30, Step 0.7).

    rows: daftar per tanggal {date (ISO str), worn (bool — bukti jam
    dipakai), present {metrik: bool}, reasons {metrik: alasan|None}}.
    Sebuah hari MENGHITUNG untuk metrik m bila: present[m] False DAN
    worn True DAN reasons[m] != 'BELUM_TERSINKRON'. Deret = tanggal
    kalender berurutan yang semuanya menghitung; hari yang gagal
    syarat (atau tanggal yang hilang) MEMUTUS deret. Mengembalikan
    daftar deret berpanjang >= 3: [{metric, start, end, length}]
    terurut mengikuti DROUGHT_METRICS lalu kronologi."""
    out = []
    rows = sorted(rows, key=lambda r: r["date"])
    for metric in DROUGHT_METRICS:
        run = []
        prev = None

        def _flush():
            if len(run) >= 3:
                out.append({"metric": metric, "start": run[0],
                            "end": run[-1], "length": len(run)})

        for r in rows:
            try:
                d = date.fromisoformat(r["date"])
            except Exception:
                _flush()
                run = []
                prev = None
                continue
            ok = (not (r.get("present") or {}).get(metric)) \
                and bool(r.get("worn")) \
                and ((r.get("reasons") or {}).get(metric)
                     != "BELUM_TERSINKRON")
            if ok and (not run
                       or (prev is not None and (d - prev).days == 1)):
                run.append(r["date"])
            elif ok:
                _flush()
                run = [r["date"]]
            else:
                _flush()
                run = []
            prev = d
        _flush()
    return out


def test_t07(conn):
    """T07 — Field-drought metrik inti (D30, Step 0.7): detektor murni
    detect_field_drought dibuktikan pada fixture sintetis (deret HRV
    3 hari worn terdeteksi; worn=False memutus; BELUM_TERSINKRON tidak
    dihitung; deret 2 hari tidak cukup), lalu dijalankan atas data
    nyata (daily + metric_availability, hanya tanggal < asOf; worn =
    steps > 0 atau max_hr/resting_hr harian tidak null). Deret nyata
    >= 3 menghasilkan WARN informatif (bukan FAIL) — alarm silent
    drift API; kegagalan fixture adalah FAIL."""
    t = time.time()
    checks = []

    def fx_row(ds, worn, absent):
        present = {m: True for m in DROUGHT_METRICS}
        reasons = {m: None for m in DROUGHT_METRICS}
        for m, reason in absent.items():
            present[m] = False
            reasons[m] = reason
        return {"date": ds, "worn": worn, "present": present,
                "reasons": reasons}

    TD = "TIDAK_DIPAKAI"
    BT = "BELUM_TERSINKRON"
    fx = [
        fx_row("2026-01-01", True, {"hrv": TD, "stres": BT, "bb": TD}),
        fx_row("2026-01-02", True, {"hrv": TD, "stres": BT, "bb": TD}),
        fx_row("2026-01-03", True, {"hrv": TD, "stres": BT}),
        fx_row("2026-01-04", False, {"hrv": TD}),
        fx_row("2026-01-05", True, {"hrv": TD}),
        fx_row("2026-01-06", True, {"hrv": TD}),
    ]
    got = detect_field_drought(fx)
    exp = [{"metric": "hrv", "start": "2026-01-01",
            "end": "2026-01-03", "length": 3}]
    checks.append({
        "label": "fixture: deret HRV 3 hari worn (alasan TIDAK_DIPAKAI) "
                 "terdeteksi tepat satu deret",
        "expected": json.dumps(exp), "actual": json.dumps(got),
        "ok": got == exp})
    checks.append({
        "label": "fixture: stres BELUM_TERSINKRON tidak dihitung; bb "
                 "hanya 2 hari tidak cukup; segmen HRV setelah hari "
                 "tak-worn hanya 2 hari tidak terdeteksi",
        "expected": "0 deret selain HRV 1–3 Jan",
        "actual": f"{len([r for r in got if r['metric'] != 'hrv'])} "
                  "deret selain HRV",
        "ok": all(r["metric"] == "hrv" for r in got)})

    asof = _asof_date()
    rows = []
    try:
        avail = {}
        for r in conn.execute(
                "SELECT date, metric, tersedia, alasan "
                "FROM metric_availability"):
            avail.setdefault(r["date"], {})[r["metric"]] = (
                r["tersedia"], r["alasan"])
        for r in conn.execute(
                "SELECT date, steps, max_hr, resting_hr FROM daily "
                "WHERE date < ? ORDER BY date", (asof.isoformat(),)):
            worn = bool(
                (r["steps"] is not None and r["steps"] > 0)
                or r["max_hr"] is not None
                or r["resting_hr"] is not None)
            present = {}
            reasons = {}
            for m in DROUGHT_METRICS:
                tv, al = avail.get(r["date"], {}).get(m, (0, None))
                present[m] = bool(tv)
                reasons[m] = al
            rows.append({"date": r["date"], "worn": worn,
                         "present": present, "reasons": reasons})
    except Exception as e:
        checks.append({
            "label": "data nyata terbaca (daily + metric_availability)",
            "expected": "terbaca", "actual": f"error: {e}",
            "ok": False})
    checks.append({
        "label": "data minimum: baris harian nyata sebelum tanggal asOf",
        "expected": "> 0 baris", "actual": f"{len(rows)} baris",
        "ok": len(rows) > 0})
    real_runs = detect_field_drought(rows) if rows else []
    desc = "; ".join(
        f"{r['metric']} {r['start']}..{r['end']} ({r['length']} hari)"
        for r in real_runs)
    checks.append({
        "label": "deret field-drought nyata >= 3 hari (metrik inti "
                 "kosong saat jam dipakai, bukan BELUM_TERSINKRON)",
        "expected": "0 deret",
        "actual": f"{len(real_runs)} deret"
                  + (": " + desc if desc else ""),
        "ok": not real_runs})
    fixture_ok = all(c["ok"] for c in checks[:2])
    warn = bool(real_runs) and fixture_ok and len(rows) > 0
    return _result(
        "T07", "Field-drought metrik inti (D30): metrik kosong >= 3 "
               "hari berurutan saat jam dipakai -> WARN (alarm silent "
               "drift API)", "Data", checks, t, warn=warn)
