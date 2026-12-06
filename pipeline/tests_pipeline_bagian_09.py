# Bagian 09 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t22(_conn):
    """T22 — Koordinat kuadran strain x recovery (D37, Step 0.9b):
    rumus x/y persis + clamp [0,08, 0,92] pada kasus ekstrem, dan
    integrasi compute_block atas DB fixture berbeban seragam
    (acwr 1,0, trimp48z 0 -> x 0,5; z campuran -> y 0,65, PRIMED).
    Bukti FAIL: pergeseran bobot/rentang clamp mengubah angka ini."""
    t = time.time()
    import strain_recovery as sr
    checks = []
    p = sr.day_point("2026-11-30", 0.9, 0.0, 1.0, 0.5, -0.5)
    checks.append({
        "label": "titik acuan: acwr 0,9, z48 0, hrv 1, tidur 0,5,"
                 " stres -0,5 -> (0,4125; 0,65) PRIMED",
        "expected": "x 0.4125; y 0.65; PRIMED",
        "actual": f"x {p['x']}; y {p['y']}; {p['quadrant']}",
        "ok": p["x"] == 0.4125 and p["y"] == 0.65
        and p["quadrant"] == "PRIMED" and p["valid"]})
    pb = sr.day_point("2026-11-30", 1.0, 0.0, 1.0, 0.5, -0.5)
    checks.append({
        "label": "batas D37: x tepat 0,5 masuk sisi >= 0,5"
                 " (MECHANICAL_FATIGUE, bukan PRIMED)",
        "expected": "x 0.5; MECHANICAL_FATIGUE",
        "actual": f"x {pb['x']}; {pb['quadrant']}",
        "ok": pb["x"] == 0.5
        and pb["quadrant"] == "MECHANICAL_FATIGUE"})
    px = sr.day_point("2026-11-30", 10.0, 5.0, 0.0, 0.0, 0.0)
    checks.append({
        "label": "clamp x: acwr 10 + z48 5 (mentah >> 1) -> 0,92",
        "expected": "0.92", "actual": str(px["x"]),
        "ok": px["x"] == 0.92})
    py = sr.day_point("2026-11-30", 1.0, 0.0, 2.5, 2.5, -2.5)
    checks.append({
        "label": "clamp y atas: semua z di plafon -> 0,92",
        "expected": "0.92", "actual": str(py["y"]),
        "ok": py["y"] == 0.92})
    py2 = sr.day_point("2026-11-30", 1.0, 0.0, -2.5, -2.5, 2.5)
    checks.append({
        "label": "clamp y bawah: semua z di lantai -> 0,08",
        "expected": "0.08", "actual": str(py2["y"]),
        "ok": py2["y"] == 0.08})
    # Integrasi: 35 hari beban seragam 10/hari (20 mnt @ HR 100,
    # hrMaks fixture 200) + z fixture untuk 7 hari terakhir.
    acts = []
    d0 = date(2026, 10, 27)
    for i in range(35):
        d = d0 + timedelta(days=i)
        acts.append((f"{d.isoformat()} 07:00:00", 1200, 100, 120))
    der = []
    for i in range(7):
        d = date(2026, 11, 24) + timedelta(days=i)
        der += [(d.isoformat(), "hrv", 80.0, 1.0),
                (d.isoformat(), "tidur", 5.0, 0.5),
                (d.isoformat(), "stres", 25.0, -0.5)]
    _tmp, conn = _fx_strain_db(acts, der)
    try:
        block = sr.compute_block(
            conn, "2026-11-30",
            {"pribadi": {"hrMaks": 200, "kebutuhanTidurJam": 8}})
    finally:
        conn.close()
    checks.append({
        "label": "compute_block: acwr beban seragam = 1,0; hari ini"
                 " (0,5; 0,65) MECHANICAL_FATIGUE (batas x >= 0,5);"
                 " 7 hari valid",
        "expected": "acwr 1.0; x 0.5; y 0.65; MECHANICAL_FATIGUE;"
                    " 7 valid",
        "actual": (f"acwr {block['acwr']}; x {block['today']['x']};"
                   f" y {block['today']['y']};"
                   f" {block['today']['quadrant']};"
                   f" {sum(1 for d in block['days'] if d['valid'])}"
                   " valid"),
        "ok": block["acwr"] == 1.0 and block["today"]["x"] == 0.5
        and block["today"]["y"] == 0.65
        and block["today"]["quadrant"] == "MECHANICAL_FATIGUE"
        and len(block["days"]) == 7
        and all(d["valid"] for d in block["days"])})
    checks.append({
        "label": "utang tidur (D39): defisit SEMALAM saja — tidur"
                 " target 5,0 jam -> 7,0 - 5,0 = 2,0 (bukan"
                 " kumulatif 7 hari, bukan target config 8 jam)",
        "expected": "2.0", "actual": str(block["sleepDebtHours"]),
        "ok": block["sleepDebtHours"] == 2.0})
    return _result("T22", "Koordinat kuadran Physical Strain x "
                   "Neural Recovery (D37 + D39): rumus + clamp "
                   "[0,08, 0,92] + utang tidur semalam",
                   "Perhitungan", checks, t)


def test_t23(_conn):
    """T23 — Fallback HRV null (D37): bobot y menjadi tidur 0,55
    dan -stres 0,45; hari tanpa sleep_z atau stress_z tidak punya
    titik (valid False, tanpa titik palsu). Bukti FAIL: bobot lama
    0,50/0,30/-0,20 atas hrv null menghasilkan y berbeda."""
    t = time.time()
    import strain_recovery as sr
    checks = []
    p = sr.day_point("2026-11-30", 1.0, 0.0, None, 1.0, 1.0)
    exp_y = round(0.5 + 0.20 * (0.55 * 1.0 - 0.45 * 1.0), 4)
    checks.append({
        "label": "hrv null, tidur 1, stres 1 -> y fallback 0,52",
        "expected": str(exp_y), "actual": str(p["y"]),
        "ok": p["valid"] and p["y"] == exp_y})
    p2 = sr.day_point("2026-11-30", 1.0, 0.0, 1.0, None, 0.0)
    checks.append({
        "label": "sleep_z null -> titik tidak valid (x/y None)",
        "expected": "valid False; x None",
        "actual": f"valid {p2['valid']}; x {p2['x']}",
        "ok": p2["valid"] is False and p2["x"] is None
        and p2["quadrant"] is None})
    p3 = sr.day_point("2026-11-30", 1.0, 0.0, None, 1.0, None)
    checks.append({
        "label": "stress_z null (hrv juga null) -> tidak valid",
        "expected": "valid False",
        "actual": f"valid {p3['valid']}",
        "ok": p3["valid"] is False})
    return _result("T23", "Fallback HRV null baseline (D37): bobot "
                   "tidur 0,55 / -stres 0,45; hari tanpa z tidur/"
                   "stres tanpa titik", "Perhitungan", checks, t)


def test_t24(_conn):
    """T24 — Hysteresis kuadran (D37, direvisi Gelombang 4 D80-G
    mengikuti audit A-20 yang disetujui user 2026-12-02): titik
    valid mewarisi kuadran hari valid sebelumnya HANYA bila dekat
    sumbu pada KEDUA sumbu (jarak terdekat < 0,04 dan jarak
    terjauh < 0,15); titik yang hanya dekat satu sumbu memakai
    kuadran mentahnya; titik pertama tanpa pendahulu tidak
    berubah. Kontrak lama (cukup dekat satu sumbu, titik uji
    (0,48; 0,20)) adalah persis perilaku yang dibuktikan audit
    membalik label pada data nyata, jadi titik uji positif
    dipindah ke (0,48; 0,47) dan kasus lama menjadi cek NEGATIF —
    cakupan diperkuat, bukan dilemahkan."""
    t = time.time()
    import strain_recovery as sr
    checks = []

    def _pt(x, y, q):
        return {"date": "2026-11-30", "x": x, "y": y, "quadrant": q,
                "quadrantLabel": sr.QUADRANT_LABELS[q], "valid": True}

    pts = [_pt(0.9, 0.1, "REDLINE"), _pt(0.48, 0.47, "NEURAL_DRAG"),
           _pt(0.3, 0.2, "NEURAL_DRAG")]
    sr.apply_hysteresis(pts)
    checks.append({
        "label": "hari 2 dekat KEDUA sumbu (0,48; 0,47) mewarisi "
                 "REDLINE",
        "expected": "REDLINE", "actual": pts[1]["quadrant"],
        "ok": pts[1]["quadrant"] == "REDLINE"
        and pts[1]["x"] == 0.48})
    checks.append({
        "label": "hari 3 jauh dari sumbu memakai kuadran mentah",
        "expected": "NEURAL_DRAG", "actual": pts[2]["quadrant"],
        "ok": pts[2]["quadrant"] == "NEURAL_DRAG"})
    jauh = [_pt(0.9, 0.1, "REDLINE"), _pt(0.48, 0.2, "NEURAL_DRAG")]
    sr.apply_hysteresis(jauh)
    checks.append({
        "label": "kasus audit A-20: dekat satu sumbu saja "
                 "(0,48; 0,20) TIDAK mewarisi label",
        "expected": "NEURAL_DRAG", "actual": jauh[1]["quadrant"],
        "ok": jauh[1]["quadrant"] == "NEURAL_DRAG"})
    solo = [_pt(0.48, 0.47, "NEURAL_DRAG")]
    sr.apply_hysteresis(solo)
    checks.append({
        "label": "titik pertama dekat sumbu tanpa pendahulu tetap",
        "expected": "NEURAL_DRAG", "actual": solo[0]["quadrant"],
        "ok": solo[0]["quadrant"] == "NEURAL_DRAG"})
    return _result("T24", "Hysteresis kuadran dua sumbu (D37 + "
                   "D80-G): status tidak melompat akibat fluktuasi "
                   "tipis, label tidak menempel dari satu sumbu",
                   "Perhitungan", checks, t)


def test_t25(_conn):
    """T25 — Lima sub-diagnosa + resep deterministik (D37; ambang
    utang D39 Step v1.0): NEURAL_DRAG berutang SEMALAM >= 1,5 =
    SLEEP_DEBT_DOMINANT yang resepnya DILARANG menyarankan lari
    (tanpa 'Zone 2'/'lari santai'/'lari' sama sekali, wajib
    menyebut defisit semalam terhadap target 7 jam + power nap
    20 menit + NSDR + angka utang); empat sub-diagnosa lain
    memetakan persis; resep maks 2 kalimat. Bukti FAIL: ambang
    utang digeser atau saran lari bocor ke cabang utang tidur."""
    t = time.time()
    import strain_recovery as sr
    checks = []
    mapping = [
        (("NEURAL_DRAG", 1.5), "SLEEP_DEBT_DOMINANT"),
        (("NEURAL_DRAG", 1.4), "SYMPATHETIC_STRESS_DOMINANT"),
        (("MECHANICAL_FATIGUE", 0.0), "PERIPHERAL_LOAD"),
        (("REDLINE", 0.0), "SYSTEMIC_OVERREACH"),
        (("PRIMED", 0.0), "OPTIMAL_READINESS"),
    ]
    got = [sr.sub_diagnosis(q, d) for (q, d), _ in mapping]
    exp = [e for _, e in mapping]
    checks.append({
        "label": "pemetaan 5 sub-diagnosa (termasuk batas utang "
                 "semalam 1,5 — D39)",
        "expected": str(exp), "actual": str(got), "ok": got == exp})
    rx = sr.ai_prescription("SLEEP_DEBT_DOMINANT", "STEADY_STATE", 4.2)
    low = rx.lower()
    checks.append({
        "label": "resep SLEEP_DEBT_DOMINANT tanpa saran lari",
        "expected": "tanpa 'zone 2'/'lari santai'/'lari'",
        "actual": ("bersih" if ("zone 2" not in low
                                and "lari" not in low) else rx),
        "ok": "zone 2" not in low and "lari santai" not in low
        and "lari" not in low})
    checks.append({
        "label": "resep utang tidur menyebut defisit semalam + "
                 "target 7 jam + nap + NSDR",
        "expected": "'kurang 4,2 jam dari target 7 jam' + "
                    "'power nap 20 menit' + 'NSDR'",
        "actual": rx[:110],
        "ok": "kurang 4,2 jam dari target 7 jam" in rx
        and "power nap 20 menit" in rx and "NSDR" in rx})
    rx2 = sr.ai_prescription("SYMPATHETIC_STRESS_DOMINANT",
                             "STEADY_STATE", 1.0)
    checks.append({
        "label": "resep SYMPATHETIC menyarankan Zone 2 25-30 menit",
        "expected": "'lari santai Zone 2' + '25–30 menit'",
        "actual": rx2[:110],
        "ok": "lari santai Zone 2" in rx2 and "25–30 menit" in rx2})
    checks.append({
        "label": "semua resep tepat 2 kalimat",
        "expected": "2 kalimat per sub-diagnosa",
        "actual": "; ".join(
            f"{s}: {sr.ai_prescription(s, 'STEADY_STATE', 1.0).count('. ')}"
            for s in sr.SUB_DIAGNOSIS_LABELS),
        "ok": all(sr.ai_prescription(s, "STEADY_STATE", 1.0)
                  .count(". ") == 1
                  and sr.ai_prescription(s, "STEADY_STATE", 1.0)
                  .endswith(".")
                  for s in sr.SUB_DIAGNOSIS_LABELS)})
    return _result("T25", "Sub-diagnosa + aiPrescription (D37 + "
                   "D39): 5 pemetaan, ambang utang semalam 1,5; "
                   "cabang utang tidur tanpa saran lari",
                   "Perhitungan", checks, t)


def test_t26(_conn):
    """T26 — trajectoryPattern (D37) dengan urutan prioritas:
    PROLONGED_OVERREACH (lari REDLINE >= 3) mengalahkan pola lain;
    IDEAL_SUPERCOMPENSATION (PRIMED->MECHANICAL_FATIGUE->PRIMED);
    RECOVERING_MUSCLE_LAGGING_NERVE (akhir NEURAL_DRAG + REDLINE
    sebelumnya); NON_TRAINING_STRESS_DROP (akhir NEURAL_DRAG +
    PRIMED sebelumnya tanpa REDLINE sesudahnya); STEADY_STATE
    sisanya. Bukti FAIL: urutan prioritas tertukar mengubah hasil
    pada urutan campuran."""
    t = time.time()
    import strain_recovery as sr
    checks = []
    cases = [
        (["REDLINE", "REDLINE", "REDLINE"], "PROLONGED_OVERREACH"),
        (["REDLINE", "REDLINE", "REDLINE", "NEURAL_DRAG"],
         "PROLONGED_OVERREACH"),
        (["PRIMED", "MECHANICAL_FATIGUE", "PRIMED"],
         "IDEAL_SUPERCOMPENSATION"),
        (["REDLINE", "PRIMED", "NEURAL_DRAG"],
         "RECOVERING_MUSCLE_LAGGING_NERVE"),
        (["PRIMED", "PRIMED", "NEURAL_DRAG"],
         "NON_TRAINING_STRESS_DROP"),
        (["PRIMED", "MECHANICAL_FATIGUE", "NEURAL_DRAG"],
         "NON_TRAINING_STRESS_DROP"),
        (["PRIMED", "PRIMED"], "STEADY_STATE"),
        (["MECHANICAL_FATIGUE", "PRIMED"], "STEADY_STATE"),
    ]
    got = [sr.trajectory_pattern(qs) for qs, _ in cases]
    exp = [e for _, e in cases]
    checks.append({
        "label": "8 urutan kuadran -> pola (termasuk prioritas)",
        "expected": str(exp), "actual": str(got), "ok": got == exp})
    return _result("T26", "trajectoryPattern 7 hari (D37): 4 pola "
                   "+ STEADY_STATE dengan prioritas deterministik",
                   "Perhitungan", checks, t)


def _fx_sports_db(activities, detail_rows=()):
    """(tmpdir, conn, raw_dir) fixture Step v1.0 untuk
    sports_summary: activities + raw_responses + berkas raw
    detail aktivitas.

    activities: (id, name, type, start_local, duration_s,
    distance_m, avg_hr, max_hr); detail_rows: (activity_id,
    payload dict) — ditulis sebagai berkas raw content-addressed
    fixture + baris raw_responses endpoint /details."""
    import hashlib
    tmp = tempfile.mkdtemp(prefix="fx_sports_")
    root = Path(tmp)
    conn = sqlite3.connect(root / "history.db")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY KEY,"
                 " name TEXT, type TEXT, start_local TEXT,"
                 " duration_seconds REAL, distance_meters REAL,"
                 " avg_hr REAL, max_hr REAL,"
                 " deleted_in_garmin INTEGER DEFAULT 0,"
                 " tombstoned_at TEXT)")
    conn.executemany("INSERT INTO activities VALUES"
                     " (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL)", activities)
    conn.execute("CREATE TABLE raw_responses (id INTEGER PRIMARY"
                 " KEY, endpoint TEXT, http_status INTEGER,"
                 " file TEXT)")
    raw_dir = root / "raw"
    (raw_dir / "files").mkdir(parents=True)
    for aid, payload in detail_rows:
        blob = json.dumps(payload).encode("utf-8")
        sha = hashlib.sha256(blob).hexdigest()
        (raw_dir / "files" / f"{sha}.json").write_bytes(blob)
        conn.execute(
            "INSERT INTO raw_responses (endpoint, http_status,"
            " file) VALUES (?, 200, ?)",
            (f"/activity-service/activity/{aid}/details",
             f"files/{sha}.json"))
    conn.commit()
    return tmp, conn, raw_dir


def _fx_detail_payload(hr_series, step_s=10):
    """Payload /details fixture sesuai struktur raw terverifikasi:
    metricDescriptors memetakan directTimestamp (0) &
    directHeartRate (1); activityDetailMetrics per sampel."""
    base = 1764500000000
    return {
        "metricDescriptors": [
            {"metricsIndex": 0, "key": "directTimestamp"},
            {"metricsIndex": 1, "key": "directHeartRate"}],
        "activityDetailMetrics": [
            {"metrics": [base + i * step_s * 1000, hr]}
            for i, hr in enumerate(hr_series)],
    }


def test_t29(_conn):
    """T29 — Blok sportsSummary7d (D41, Step v1.0): fixture —
    total sesi/durasi/jarak 7 hari, jendela mengecualikan hari
    ke-8, bySport days terurut Sen..Min, dateLabel/timeRange,
    avgPace hanya kategori jarak (lari 9:00/km; tenis null),
    hrZonesPct dari seri detail fixture (50x100 + 30x130 +
    20x170 bpm @10 dtk, hrMaks 195 -> Z1 50/Z2 30/Z4 20, jumlah
    tepat 100), aktivitas tanpa detail -> hrZonesPct null; data
    nyata — total sesi sama dengan hitungan SQL independen,
    urutan terbaru dulu, jumlah zona 95–100, tenis nyata avgPace
    null. Bukti FAIL: jendela/bobot zona bergeser mengubah angka."""
    t = time.time()
    import sports_summary as ss
    checks = []
    cfg = {"pribadi": {"hrMaks": 195},
           "olahraga": {"kategori": [
               {"id": "lari_jalan", "label": "Lari & Jalan",
                "types": ["running"]},
               {"id": "raket_padel", "label": "Raket & Padel",
                "types": ["tennis_v2", "tennis"]},
               {"id": "lainnya", "label": "Aktivitas Lainnya",
                "types": []}]}}
    detail = _fx_detail_payload([100] * 50 + [130] * 30
                                + [170] * 20)
    acts = [
        (11, "Lari Pagi", "running", "2026-11-27 06:00:00", 2731,
         5056, 140, 160),
        (12, "Tenis Malam", "tennis_v2", "2026-11-24 19:34:00",
         12480, 401, 121, 193),
        (13, "Lari Lama", "running", "2026-11-22 06:00:00", 3600,
         10000, 130, 150),
    ]
    _tmp, conn, raw_dir = _fx_sports_db(acts, [(11, detail)])
    try:
        blk = ss.compute_block(conn, cfg, "2026-11-30",
                               strain_block={"acwr": 0.69,
                                               "today": {
                                                   "quadrantLabel":
                                                   "Primed"}},
                               raw_dir=raw_dir)
    finally:
        conn.close()
    checks.append({
        "label": "jendela 7 hari (24–30 Nov): 2 sesi (22 Nov di "
                 "luar); durasi 46 + 208 = 254 mnt; jarak 5,46 km",
        "expected": "2; 254; 5.46",
        "actual": (f"{blk['totalSessions']}; "
                   f"{blk['totalDurationMinutes']}; "
                   f"{blk['totalDistanceKm']}"),
        "ok": blk["totalSessions"] == 2
        and blk["totalDurationMinutes"] == 254
        and blk["totalDistanceKm"] == 5.46})
    bs = {b["sportKey"]: b for b in blk["bySport"]}
    checks.append({
        "label": "bySport: lari 1 sesi hari Jum; raket 1 sesi "
                 "hari Sel",
        "expected": "lari_jalan ['Jum']; raket_padel ['Sel']",
        "actual": (f"{bs.get('lari_jalan', {}).get('days')}; "
                   f"{bs.get('raket_padel', {}).get('days')}"),
        "ok": bs["lari_jalan"]["days"] == ["Jum"]
        and bs["lari_jalan"]["count"] == 1
        and bs["raket_padel"]["days"] == ["Sel"]
        and bs["raket_padel"]["totalMinutes"] == 208})
    a0, a1 = blk["activities"][0], blk["activities"][1]
    checks.append({
        "label": "terbaru dulu + label/waktu: Lari 'Jum, 27 Nov' "
                 "06:00–06:45 (2731 dtk -> selesai 06:45:31); "
                 "Tenis 'Sel, 24 Nov' 19:34–23:02",
        "expected": "Jum, 27 Nov 06:00–06:45; Sel, 24 Nov "
                    "19:34–23:02",
        "actual": (f"{a0['dateLabel']} {a0['timeRange']}; "
                   f"{a1['dateLabel']} {a1['timeRange']}"),
        "ok": a0["title"] == "Lari Pagi"
        and a0["dateLabel"] == "Jum, 27 Nov"
        and a0["timeRange"] == "06:00–06:45"
        and a1["dateLabel"] == "Sel, 24 Nov"
        and a1["timeRange"] == "19:34–23:02"})
    checks.append({
        "label": "avgPace: lari 2731 dtk/5,056 km = 9:00/km; "
                 "tenis null (bukan kategori jarak)",
        "expected": "9:00/km; None",
        "actual": f"{a0['avgPace']}; {a1['avgPace']}",
        "ok": a0["avgPace"] == "9:00/km" and a1["avgPace"] is None})
    checks.append({
        "label": "hrZonesPct fixture: Z1 50 (100 bpm <60%), Z2 30 "
                 "(130 bpm 66,7%), Z4 20 (170 bpm 87,2%), jumlah "
                 "tepat 100; tenis tanpa detail -> null",
        "expected": "{'z1': 50, 'z2': 30, 'z3': 0, 'z4': 20, "
                    "'z5': 0}; None",
        "actual": f"{a0['hrZonesPct']}; {a1['hrZonesPct']}",
        "ok": a0["hrZonesPct"] == {"z1": 50, "z2": 30, "z3": 0,
                                   "z4": 20, "z5": 0}
        and a1["hrZonesPct"] is None})
    checks.append({
        "label": "aiInsight menyebut volume + ACWR 0,69 + kuadran",
        "expected": "mengandung '2 sesi', '0,69', 'Primed'",
        "actual": blk["aiInsight"][:130],
        "ok": "2 sesi" in blk["aiInsight"]
        and "0,69" in blk["aiInsight"]
        and "Primed" in blk["aiInsight"]})
    # --- data nyata (DB live run ini) ---
    import history_store
    live = ss.compute_block(
        _conn, json.loads((history_store.GARMIN_HOME
                           / "config.json").read_text(
                               encoding="utf-8")),
        _asof_date().isoformat())
    target = _asof_date()
    lo = (target - timedelta(days=6)).isoformat()
    n_sql = _conn.execute(
        "SELECT COUNT(*) FROM activities WHERE"
        " substr(start_local, 1, 10) BETWEEN ? AND ? AND"
        " COALESCE(deleted_in_garmin, 0) = 0 AND"
        " tombstoned_at IS NULL",
        (lo, target.isoformat())).fetchone()[0]
    zona_ok = all(
        a["hrZonesPct"] is None
        or 95 <= sum(a["hrZonesPct"].values()) <= 100
        for a in live["activities"])
    tenis_live = [a for a in live["activities"]
                  if a["sportKey"] == "raket_padel"]
    checks.append({
        "label": "data nyata: total sesi == hitungan SQL "
                 "independen; zona 95–100; tenis nyata avgPace "
                 "null",
        "expected": f"{n_sql} sesi; zona ok; pace tenis null",
        "actual": (f"{live['totalSessions']} sesi; zona "
                   f"{'ok' if zona_ok else 'RUSAK'}; "
                   f"{len(tenis_live)} aktivitas raket"),
        "ok": live["totalSessions"] == n_sql and zona_ok
        and all(a["avgPace"] is None for a in tenis_live)})
    newest = _conn.execute(
        "SELECT id FROM activities WHERE"
        " substr(start_local, 1, 10) BETWEEN ? AND ? AND"
        " COALESCE(deleted_in_garmin, 0) = 0 AND"
        " tombstoned_at IS NULL ORDER BY start_local DESC"
        " LIMIT 1", (lo, target.isoformat())).fetchone()
    first_id = live["activities"][0]["id"] \
        if live["activities"] else None
    checks.append({
        "label": "data nyata: activities[0] = aktivitas dengan "
                 "start_local terbesar di jendela (terbaru dulu)",
        "expected": f"id {newest[0] if newest else None}",
        "actual": f"id {first_id}",
        "ok": (newest is None and first_id is None)
        or (newest is not None and first_id == newest[0])})
    return _result("T29", "Blok sportsSummary7d (D41): total & "
                   "bySport 7 hari, pace per kategori, hrZonesPct "
                   "dari seri detail raw", "Data", checks, t)
