# Bagian 02 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def s01_checks(conn, today_str=None):
    """Check list for S01 — definisi hotfix 29 Nov 2026 (D16): duplikat = 0,
    tidak ada tanggal setelah hari ini (Asia/Jakarta), dan jumlah record
    TIDAK TURUN dari last_good_counts (bertambah karena hari/aktivitas
    baru yang sah itu wajar dan tidak boleh memblokir). Mengembalikan
    (checks, has_baseline). Dipakai test_s01 dan regresi test_s06."""
    today = today_str or _asof_date().isoformat()
    dup_d = conn.execute(
        "SELECT COUNT(*) FROM (SELECT date FROM daily GROUP BY date HAVING COUNT(*) > 1)"
    ).fetchone()[0]
    dup_a = conn.execute(
        "SELECT COUNT(*) FROM (SELECT id FROM activities GROUP BY id HAVING COUNT(*) > 1)"
    ).fetchone()[0]
    dup_r = conn.execute(
        """SELECT COUNT(*) FROM (SELECT endpoint, data_start, data_end, fetched_at, sha256
           FROM raw_responses GROUP BY 1, 2, 3, 4, 5 HAVING COUNT(*) > 1)"""
    ).fetchone()[0]
    checks = [
        _check("Duplikat tanggal di tabel daily", "0", dup_d),
        _check("Duplikat activityId di tabel activities", "0", dup_a),
        _check("Duplikat persis di indeks data mentah", "0", dup_r),
    ]
    future = conn.execute(
        "SELECT COUNT(*) FROM daily WHERE date > ?", (today,)).fetchone()[0]
    future += conn.execute(
        "SELECT COUNT(*) FROM activities WHERE substr(start_local, 1, 10) > ?",
        (today,)).fetchone()[0]
    checks.append(_check("Tanggal setelah hari ini (Asia/Jakarta)", "0", future))
    row = conn.execute("SELECT value FROM meta WHERE key = 'last_good_counts'").fetchone()
    if row:
        good = json.loads(row[0])
        days_now = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
        acts_now = conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
        checks.append({
            "label": "Jumlah hari tidak turun dari sinkron sukses terakhir",
            "expected": f">= {good['days']}", "actual": str(days_now),
            "ok": days_now >= good["days"]})
        checks.append({
            "label": "Jumlah aktivitas tidak turun dari sinkron sukses terakhir",
            "expected": f">= {good['activities']}", "actual": str(acts_now),
            "ok": acts_now >= good["activities"]})
        return checks, True
    checks.append({"label": "Baseline jumlah record dari sinkron sukses terakhir",
                   "expected": "tersedia", "actual": "belum ada — jalankan sync.py",
                   "ok": False})
    return checks, False


def _asof_date():
    """Tanggal acuan run (D19, Step 0.5b): env SYNC_ASOF yang dipasang
    sync.py sekali di awal run; tanpa env, tanggal Asia/Jakarta kini."""
    raw = os.environ.get("SYNC_ASOF")
    if raw:
        try:
            return datetime.fromisoformat(raw).date()
        except ValueError:
            pass
    return datetime.now(JKT).date()


def key_info():
    """Key expiry from config.json (Step 0.3 point 5). Computed by code.
    'Hari ini' mengikuti jam run (SYNC_ASOF, D19)."""
    try:
        cfg = json.loads((GARMIN_HOME / "config.json").read_text(encoding="utf-8"))
        exp = date.fromisoformat(cfg["keyExpiryDate"])
    except Exception:
        return {"expiryDate": None, "daysRemaining": None}
    return {"expiryDate": exp.isoformat(),
            "daysRemaining": (exp - _asof_date()).days}


def _tmp_config(thresholds):
    import tempfile
    import completeness
    # Step 0.6a: config uji tinggal di direktori sementara sendiri agar
    # config_history (history.db pendamping, D26a) terisolasi per tes.
    td = tempfile.mkdtemp()
    path = str(Path(td) / "config.json")
    with open(path, "w") as f:
        json.dump(thresholds, f)
    log_path = str(Path(td) / "CHANGELOG.md")
    with open(log_path, "w") as f:
        f.write("# CHANGELOG uji\n")
    return path, log_path


def _fixture_conn():
    import completeness
    conn = sqlite3.connect(":memory:")
    conn.execute(
        "CREATE TABLE daily (date TEXT PRIMARY KEY, sleep_seconds REAL,"
        " hrv_last_night REAL, bb_charged REAL, steps INTEGER, bb_max REAL)")
    conn.execute(
        "CREATE TABLE activities (id INTEGER PRIMARY KEY, start_local TEXT,"
        " duration_seconds REAL)")
    conn.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
    completeness.ensure_tables(conn)
    return conn


def _fixture_day(conn, d, *, sleep_h=None, awake_h=10.0, hrv=True, bb_charged=50,
                 resp=True, proksi1_h=None, proksi2_h=None, act_h=0.0,
                 steps=8000):
    sleep_s = None if sleep_h is None else sleep_h * 3600
    conn.execute(
        "INSERT INTO daily (date, sleep_seconds, hrv_last_night, bb_charged,"
        " steps, bb_max) VALUES (?, ?, ?, ?, ?, ?)",
        (d, sleep_s, 80.0 if hrv else None, bb_charged, steps, 90))
    # Stres terukur dipilih agar proksi 1 konsisten dengan jam pakai,
    # kecuali proksi1_h diberikan eksplisit (uji selisih).
    if proksi1_h is None:
        terukur_s = (awake_h + (sleep_h or 0) - act_h) * 3600
    else:
        terukur_s = (proksi1_h + (sleep_h or 0) - act_h) * 3600
    total_ms = int((terukur_s + 3600) * 1000)
    hr_awake = int((awake_h if proksi2_h is None else proksi2_h) * 30)
    conn.execute(
        "INSERT INTO completeness (date, measurable_awake_s, stress_total_ms,"
        " stress_uncategorized_ms, hr_samples, hr_awake_samples, sleep_resp_avg,"
        " bb_during_sleep)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (d, int(awake_h * 3600), total_ms, 3600 * 1000, hr_awake + 150,
         hr_awake, 14.0 if resp else None, bb_charged))
    if act_h:
        conn.execute(
            "INSERT INTO activities (id, start_local, duration_seconds)"
            " VALUES (?, ?, ?)",
            (int(d.replace('-', '')), d + " 07:00:00", act_h * 3600))
    conn.commit()


def _fixture_status(conn, d, today_str="2026-11-28"):
    import completeness
    rows = completeness.compute_rows(conn, today_str=today_str)
    return {r["date"]: r for r in rows}[d]





def test_r01(conn):
    t = time.time()
    def day(d):
        return conn.execute("SELECT * FROM daily WHERE date = ?", (d,)).fetchone()
    d25, d26, d22, d27 = day("2026-11-25"), day("2026-11-26"), day("2026-11-22"), day("2026-11-27")
    checks = [
        _check("Tidur 25 Nov", "2 j 9 mnt", fmt_jam_menit(d25["sleep_seconds"]) if d25 else "tidak ada"),
        _check("HRV 25 Nov", "44 ms", f"{d25['hrv_last_night']:.0f} ms" if d25 and d25["hrv_last_night"] is not None else "tidak ada"),
        _check("Tidur 26 Nov", "7 j 57 mnt", fmt_jam_menit(d26["sleep_seconds"]) if d26 else "tidak ada"),
        _check("Skor tidur 26 Nov", "88", d26["sleep_score"] if d26 else "tidak ada"),
        _check("HRV 22 Nov", "96 ms", f"{d22['hrv_last_night']:.0f} ms" if d22 and d22["hrv_last_night"] is not None else "tidak ada"),
        _check("Resting HR 27 Nov", "45 bpm", f"{d27['resting_hr']} bpm" if d27 else "tidak ada"),
        _check("Langkah 27 Nov", "9.959", fmt_id(d27["steps"]) if d27 else "tidak ada"),
        _check("Stres 27 Nov", "28", d27["stress_avg"] if d27 else "tidak ada"),
    ]
    return _result("R01", "Fakta harian acuan (tidur, HRV, resting HR, langkah, stres)", "Data", checks, t)


def test_r02(conn):
    t = time.time()
    def act(d, typ):
        return conn.execute(
            "SELECT * FROM activities WHERE substr(start_local,1,10) = ? AND type = ? ORDER BY start_local LIMIT 1",
            (d, typ)).fetchone()
    checks = []
    run22 = act("2026-11-22", "running")
    checks += [
        _check("Lari 22 Nov jarak", "5,07 km", f"{fmt_km(run22['distance_meters'])} km" if run22 else "tidak ada"),
        _check("Lari 22 Nov durasi", "45:13", fmt_durasi(run22["duration_seconds"]) if run22 else "tidak ada"),
        _check("Lari 22 Nov HR rata-rata", "155", f"{run22['avg_hr']:.0f}" if run22 else "tidak ada"),
        _check("Lari 22 Nov HR maks", "172", f"{run22['max_hr']:.0f}" if run22 else "tidak ada"),
    ]
    run27 = act("2026-11-27", "running")
    checks += [
        _check("Lari 27 Nov jarak", "5,06 km", f"{fmt_km(run27['distance_meters'])} km" if run27 else "tidak ada"),
        _check("Lari 27 Nov durasi", "45:31", fmt_durasi(run27["duration_seconds"]) if run27 else "tidak ada"),
        _check("Lari 27 Nov HR rata-rata", "140", f"{run27['avg_hr']:.0f}" if run27 else "tidak ada"),
        _check("Lari 27 Nov HR maks", "148", f"{run27['max_hr']:.0f}" if run27 else "tidak ada"),
    ]
    ten = act("2026-11-24", "tennis_v2")
    checks += [
        _check("Tenis 24 Nov mulai", "19:34", ten["start_local"][11:16] if ten else "tidak ada"),
        _check("Tenis 24 Nov durasi", "3 j 28 mnt", fmt_durasi(ten["duration_seconds"]) if ten else "tidak ada"),
        _check("Tenis 24 Nov HR rata-rata", "121", f"{ten['avg_hr']:.0f}" if ten else "tidak ada"),
        _check("Tenis 24 Nov HR maks", "193", f"{ten['max_hr']:.0f}" if ten else "tidak ada"),
    ]
    return _result("R02", "Fakta aktivitas acuan (lari 22 & 27 Nov, tenis 24 Nov)", "Data", checks, t)


# Reference aggregates for ranges 2026-10-01..31 and 2026-11-01..27 (tolerance 0.1)
R03_REF = {
    "2026-10": {"avgRestingHeartRate": 52.6, "avgHrvMs": 77.7, "avgSleepHours": 4.4,
                "avgSleepScore": 46.2, "avgSteps": 5311, "avgStress": 28.7, "avgBodyBatteryMax": 61.3},
    "2026-11": {"avgRestingHeartRate": 51.8, "avgHrvMs": 78.1, "avgSleepHours": 4.6,
                "avgSleepScore": 51.1, "avgSteps": 5588, "avgStress": 26.5, "avgBodyBatteryMax": 68.0},
}
R03_LABELS = {"avgRestingHeartRate": "Resting HR", "avgHrvMs": "HRV", "avgSleepHours": "Durasi tidur",
              "avgSleepScore": "Skor tidur", "avgSteps": "Langkah", "avgStress": "Stres",
              "avgBodyBatteryMax": "Body Battery maks"}


def test_r03(bconn):
    t = time.time()
    aggs = {a["month"]: a for a in monthly_aggregates(bconn)}  # the pipeline's own function
    checks = []
    for month, ref in R03_REF.items():
        got = aggs.get(month, {})
        for key, refval in ref.items():
            val = got.get(key)
            ok = val is not None and abs(float(val) - float(refval)) <= 0.1
            checks.append({"label": f"{R03_LABELS[key]} {month}", "expected": str(refval),
                           "actual": str(val) if val is not None else "tidak ada", "ok": ok})
    return _result("R03", "Agregat bulanan acuan (Okt penuh & Nov 1–27, toleransi ±0,1)", "Perhitungan", checks, t)


R04_REF = [  # (label, value, date) — records as of 2026-11-27, current behaviour incl. known findings
    ("Tidur terpendek", 1.39, "2026-11-11"),
    ("Tidur terpanjang", 7.95, "2026-11-26"),
    ("Skor tidur terendah", 21, "2026-10-28"),
    ("HRV malam terendah", 44, "2026-11-25"),
    ("HRV malam tertinggi", 96, "2026-11-22"),
    ("Langkah terbanyak sehari", 13154, "2026-11-15"),
    ("Langkah tersedikit sehari", 248, "2026-10-01"),
    # Gelombang 4 (D81-G): label mengikuti teks generator baru
    # (bahasa awam) — nilai & tanggal acuan tidak berubah.
    ("Detak jantung istirahat terendah", 45, "2026-11-27"),
    ("Detak jantung istirahat tertinggi", 60, "2026-10-28"),
    ("Body Battery maks terendah", 5, "2026-10-07"),
    ("Body Battery maks tertinggi", 98, "2026-11-26"),
    ("Stres rata-rata tertinggi", 59, "2026-10-12"),
]


def test_r04(bconn):
    """Step 0.5c (D21): rekor hanya memakai tanggal FINAL. Untuk fakta
    acuan yang tanggalnya FINAL, nilai+tanggal harus sama persis dengan
    Fakta Acuan (tidak berubah oleh step ini). Untuk fakta yang
    tanggalnya belum FINAL, rekor terhitung TIDAK BOLEH menunjuk tanggal
    itu (tanggal SEMENTARA dikeluarkan) — nilai acuan tidak pernah
    disesuaikan diam-diam; bila nanti tanggalnya FINAL, check nilai
    berlaku lagi. Finalitas dibaca dari DB live (kopi bounded tidak
    membawa tabel finalitas)."""
    t = time.time()
    final_set = None
    n_final_ref = None
    try:
        import history_store as _hs
        live = _hs.connect()
        try:
            if _hs.finality_tracked(live):
                final_set = _hs.final_dates(live)
                n_final_ref = sum(1 for d in final_set if d <= REF_LAST_DATE)
        finally:
            live.close()
    except Exception:
        final_set = None
    recs = {r["label"]: r for r in all_time_records(bconn, only_dates=final_set)}
    checks = []
    if final_set is not None:
        checks.append({
            "label": "Tanggal FINAL dalam rentang acuan (syarat data minimal D21)",
            "expected": ">= 1", "actual": str(n_final_ref),
            "ok": (n_final_ref or 0) >= 1})
    for label, refval, refdate in R04_REF:
        got = recs.get(label)
        if final_set is not None and refdate not in final_set:
            ok = not (got and got["date"] == refdate)
            checks.append({
                "label": f"{label} — tanggal acuan {refdate} belum FINAL: dikeluarkan",
                "expected": f"bukan {refdate}",
                "actual": f"{got['value']} ({got['date']})" if got else "tidak ada",
                "ok": ok})
            continue
        ok = bool(got) and abs(float(got["value"]) - float(refval)) <= 0.005 and got["date"] == refdate
        checks.append({"label": label, "expected": f"{refval} ({refdate})",
                       "actual": f"{got['value']} ({got['date']})" if got else "tidak ada", "ok": ok})
    return _result("R04", "Rekor sepanjang data acuan (per 27 Nov, hanya tanggal FINAL — D21)", "Perhitungan", checks, t)


def test_r05(bconn):
    t = time.time()
    rng = history_range(bconn)  # the pipeline's own function
    checks = [
        _check("Hari pertama", "2026-10-01", rng["firstDate"]),
        _check("Hari terakhir acuan", REF_LAST_DATE, rng["lastDate"]),
        _check("Jumlah hari 1 Okt–27 Nov", "58", rng["totalDays"]),
        _check("Jumlah aktivitas s/d 27 Nov", "31", rng["totalActivities"]),
    ]
    return _result("R05", "Jumlah hari & aktivitas acuan (1 Okt – 27 Nov)", "Data", checks, t)


# ---------- Step 0.3 tests: raw store, sync log, security, simulations ----------





def test_s01(conn):
    t = time.time()
    checks, has_baseline = s01_checks(conn)
    return _result("S01", "Sinkron berulang idempoten: duplikat = 0, tidak ada tanggal masa depan, jumlah record tidak turun",
                   "Sinkron", checks, t, warn=not has_baseline)










def test_s02(conn):
    t = time.time()
    rng = history_range(conn)
    if not rng["firstDate"]:
        # Syarat data minimal (D18): himpunan kosong = FAIL eksplisit,
        # bukan PASS dan bukan error tak jelas.
        checks = [{"label": "Tanggal di history.db", "expected": ">= 1 hari",
                   "actual": "0 hari (history.db kosong)", "ok": False}]
        return _result("S02", "Setiap tanggal punya entri data mentah ringkasan harian atau tercatat 'tidak ada data'",
                       "Data", checks, t)
    start = date.fromisoformat(rng["firstDate"])
    end = _asof_date()  # ujung rentang mengikuti jam run (D19)
    uncovered = []
    d = start
    while d <= end:
        iso = d.isoformat()
        covered = conn.execute(
            """SELECT 1 FROM raw_responses WHERE http_status = 200 AND note IS NULL
               AND data_start IS NOT NULL AND data_start <= ? AND data_end >= ? LIMIT 1""",
            (iso, iso)).fetchone()
        marker = conn.execute(
            "SELECT 1 FROM raw_responses WHERE note = 'tidak ada data' "
            "AND data_start = ? AND data_end = ? LIMIT 1", (iso, iso)).fetchone()
        if not covered and not marker:
            uncovered.append(iso)
        d += timedelta(days=1)
    checks = [
        _check("Rentang diperiksa", f"{start.isoformat()} s/d {end.isoformat()}",
               f"{start.isoformat()} s/d {end.isoformat()}"),
        {"label": "Tanggal tanpa entri data mentah dan tanpa penanda 'tidak ada data'",
         "expected": "0", "actual": str(len(uncovered)) +
         (": " + ", ".join(uncovered[:5]) if uncovered else ""), "ok": not uncovered},
    ]
    return _result("S02", "Setiap tanggal punya entri data mentah ringkasan harian atau tercatat 'tidak ada data'",
                   "Data", checks, t)


def _s03_subject(conn):
    """Baris run SELESAI sebelumnya: baris 'berjalan' (milik run yang
    sedang menguji, bila ada) dilewati, lalu baris selesai terakhir."""
    rows = conn.execute(
        "SELECT * FROM sync_log ORDER BY id DESC LIMIT 5").fetchall()
    for r in rows:
        if r["status"] == "berjalan":
            continue
        if r["status"] in ("sukses", "gagal"):
            return r
    return None


def test_s03(conn):
    """Ditulis ulang (Step 0.5b, AUDIT_0.5b.md §C): subjeknya run SELESAI
    sebelumnya (lewat _s03_subject), bukan baris run yang sedang berjalan
    — di dalam run nyata baris itu sudah ditandai provisional 'sukses'
    oleh sync.py sebelum tes, jadi subjek lama salah; dan pemicu kini
    diperiksa terhadap daftar pemicu yang sah, bukan dibandingkan dengan
    dirinya sendiri (tautologi lama). Yang dijaga: run sebelumnya
    benar-benar sukses, durasinya wajar, pemicunya sah, selesai setelah
    mulai."""
    t = time.time()
    row = _s03_subject(conn)
    if row is None:
        checks = [{"label": "Run selesai sebelumnya", "expected": "ada",
                   "actual": "belum ada run selesai", "ok": False}]
        return _result("S03", "Log sinkron terakhir sukses dan durasinya wajar",
                       "Sinkron", checks, t)
    dur = row["duration_ms"]
    wajar = dur is not None and 1000 <= dur <= 15 * 60 * 1000
    selesai_setelah_mulai = (row["finished_at"] or "") >= (row["started_at"] or "")
    checks = [
        _check("Status run selesai sebelumnya", "sukses", row["status"]),
        {"label": "Durasi run selesai sebelumnya",
         "expected": "1 detik – 15 menit",
         "actual": f"{dur} ms" if dur is not None else "tidak tercatat",
         "ok": wajar},
        {"label": "Pemicu run selesai sebelumnya",
         "expected": "salah satu dari manual/otomatis/dibuka/"
                     "otomatis-susulan",
         "actual": row["trigger_source"] or "tidak tercatat",
         "ok": row["trigger_source"] in (
             "manual", "otomatis", "dibuka",
             # Step 0.6a (D26b): pemicu susulan pagi.
             "otomatis-susulan")},
        {"label": "Run selesai setelah mulai (finished_at >= started_at)",
         "expected": "ya", "actual": "ya" if selesai_setelah_mulai else "tidak",
         "ok": selesai_setelah_mulai},
    ]
    return _result("S03", "Log sinkron terakhir sukses dan durasinya wajar",
                   "Sinkron", checks, t)


def test_k01(conn):
    t = time.time()
    import sync as sync_mod
    texts = []
    if SNAPSHOT_PATH.exists():
        texts.append(("snapshot.json", SNAPSHOT_PATH.read_text(encoding="utf-8", errors="replace")))
    raw_files = GARMIN_HOME / "raw" / "files"
    n_files = 0
    if raw_files.exists():
        for f in sorted(raw_files.iterdir()):
            if f.is_file():
                texts.append((f"data mentah {f.name}",
                              f.read_text(encoding="utf-8", errors="replace")))
                n_files += 1
    for r in conn.execute("SELECT error FROM sync_log WHERE error IS NOT NULL"):
        texts.append(("log sinkron", r[0]))
    findings = sync_mod.scan_credentials(texts)
    checks = [
        {"label": "Temuan pola key/token (JWT, 'ApiKey <key>', 'Bearer <token>')",
         "expected": "0 temuan",
         "actual": f"{len(findings)} temuan" + (": " + "; ".join(findings) if findings else "") +
                   f" — dari snapshot.json, {n_files} berkas data mentah, dan log sinkron",
         "ok": not findings},
        _check("Respons token pernah tersimpan di data mentah", "tidak",
               "ya" if any("personal-api-key" in (tx or "") for _, tx in texts) else "tidak"),
    ]
    # D25 (Step 0.5b): canary nilai asli — helper membandingkan nilai
    # token yang sebenarnya (di memori proses helper, tidak pernah
    # dicetak) + surrogate key terhadap semua keluaran. Di dalam run
    # sync, pertukaran token pasti bekerja (Fase 1 baru saja memakainya);
    # bila canary tidak bisa berjalan, check ini FAIL, bukan lolos diam.
    try:
        r = subprocess.run(
            [sys.executable, HELPER, "canary-check"],
            capture_output=True, text=True, timeout=120,
            env={**os.environ, "GARMIN_HOME": str(GARMIN_HOME)})
        canary = json.loads(r.stdout.strip().splitlines()[-1]) if r.stdout.strip() else {}
        canary_ok = (r.returncode == 0 and canary.get("status") == "PASS")
        canary_actual = (
            f"status {canary.get('status')}, temuan token "
            f"{canary.get('temuanToken')}, surrogate {canary.get('temuanSurrogate')}, "
            f"{canary.get('sumberDiperiksa')} sumber diperiksa"
            if canary else f"canary gagal berjalan: {(r.stderr or '')[-160:]}")
    except Exception as e:
        canary_ok, canary_actual = False, f"canary gagal berjalan: {e}"
    checks.append({
        "label": "Canary nilai asli (token & surrogate, D25) di semua keluaran",
        "expected": "PASS, 0 temuan", "actual": canary_actual, "ok": canary_ok})
    return _result("K01", "Keamanan: key dan token tidak ditemukan di snapshot, data mentah, dan log",
                   "Keamanan", checks, t)
