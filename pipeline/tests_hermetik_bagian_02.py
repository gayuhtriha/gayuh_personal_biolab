# Bagian 02 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang nama modul
# tests_hermetik, persis seperti sebelum penguraian. Jangan diimpor langsung.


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


def _ad_fixture(gap_lo, gap_hi, n_lo=20, n_hi=20):
    """Fixture 40 hari dengan dua kelompok jam pakai dan celah di tengah."""
    from datetime import date, timedelta
    conn = _fixture_conn()
    base = date(2026, 10, 5)
    i = 0
    for k in range(n_lo + n_hi):
        d = (base + timedelta(days=k)).isoformat()
        awake = gap_lo if k < n_lo else gap_hi
        _fixture_day(conn, d, sleep_h=7, awake_h=awake)
        i += 1
    import completeness
    completeness.recompute(conn, fetch=False, today_str="2026-11-28")
    return conn


def _cfg_standar(cfg_path):
    """Nilai siang_standar_jam dari config uji lewat pembaca terpusat
    (Step 0.6a: skema bersarang kelengkapan.*)."""
    import config_store
    return config_store.read_config(
        path=Path(cfg_path))["kelengkapan"]["siang_standar_jam"]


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


def test_s05(_conn):
    t = time.time()
    sim = _gate_sim()
    checks = [
        _check("Kelas BLOKIR gagal → status gerbang", "blokir", sim["r_block"]["status"]),
        _check("Kelas BLOKIR gagal → snapshot lama tetap dipakai",
               "lama", json.loads(sim["after_block"])["versi"]),
        _check("Kelas BLOKIR gagal → alasan tercatat",
               "SIMULASI BLOKIR: alasan uji", "; ".join(sim["r_block"]["blokirGagal"])),
        _check("Kelas PERINGATAN gagal → status gerbang", "lulus_dengan_peringatan",
               sim["r_warn"]["status"]),
        _check("Kelas PERINGATAN gagal → snapshot baru tetap terbit",
               "baru", sim["after_warn"]["versi"]),
        _check("Kelas PERINGATAN gagal → selisih tercatat untuk ditandai merah",
               "SIMULASI PERINGATAN: selisih uji", "; ".join(sim["r_warn"]["peringatan"])),
    ]
    return _result("S05", "Simulasi dua kelas tes (D9): BLOKIR menahan snapshot, PERINGATAN tetap terbit dan ditandai",
                   "Sinkron", checks, t)


def test_s06(_conn):
    t = time.time()
    checks = []
    today = "2026-11-29"
    # (a) Pergantian hari: +1 tanggal & +1 aktivitas baru -> S01 lolos,
    #     dan baseline ikut naik saat gate lulus.
    conn = _s06_conn(59, 31, "2026-11-28")
    c0, _ = s01_checks(conn, today)
    checks.append({"label": "(a) Keadaan awal 59 hari / 31 aktivitas vs baseline sama",
                   "expected": "S01 lolos", "actual": "lolos" if _s06_all_ok(c0) else "gagal",
                   "ok": _s06_all_ok(c0)})
    conn.execute("INSERT INTO daily VALUES ('2026-11-29', 312)")
    conn.execute("INSERT INTO activities VALUES (2001, '2026-11-29 06:10:00')")
    c1, _ = s01_checks(conn, today)
    checks.append({"label": "(a) +1 tanggal & +1 aktivitas baru (60/32 vs baseline 59/31)",
                   "expected": "S01 lolos, duplikat 0",
                   "actual": "lolos" if _s06_all_ok(c1) else "gagal",
                   "ok": _s06_all_ok(c1)})
    conn.execute("INSERT OR REPLACE INTO meta VALUES ('last_good_counts', ?)",
                 (json.dumps({"days": 60, "activities": 32}),))
    good = json.loads(conn.execute(
        "SELECT value FROM meta WHERE key = 'last_good_counts'").fetchone()[0])
    checks.append({"label": "(a) last_good_counts ikut naik setelah gate lulus",
                   "expected": "{'days': 60, 'activities': 32}", "actual": str(good),
                   "ok": good == {"days": 60, "activities": 32}})
    # (b) Sinkron ulang data identik -> S01 tetap lolos.
    c2, _ = s01_checks(conn, today)
    checks.append({"label": "(b) Data identik disinkron ulang (jumlah tetap 60/32)",
                   "expected": "S01 lolos", "actual": "lolos" if _s06_all_ok(c2) else "gagal",
                   "ok": _s06_all_ok(c2)})
    conn.close()
    # (c) Satu tanggal masa depan disisipkan -> S01 FAIL.
    conn = _s06_conn(59, 31, "2026-11-28")
    conn.execute("INSERT INTO daily VALUES ('2026-11-30', 100)")
    c3, _ = s01_checks(conn, today)
    fut = [c for c in c3 if c["label"].startswith("Tanggal setelah")]
    checks.append({"label": "(c) Satu tanggal masa depan (30 Nov, hari ini 29 Nov)",
                   "expected": "S01 FAIL pada check tanggal masa depan",
                   "actual": ("FAIL" if (fut and not fut[0]["ok"]
                                         and not _s06_all_ok(c3)) else "lolos"),
                   "ok": bool(fut) and not fut[0]["ok"] and not _s06_all_ok(c3)})
    conn.close()
    return _result("S06", "Regresi S01 (D16): pergantian hari + data baru lolos, sinkron identik lolos, tanggal masa depan FAIL",
                   "Sinkron", checks, t)


def test_s07(_conn):
    """Step 0.5c (A5/D20): detektor lonjakan perubahan record tanggal
    tua — fungsi murni sync.detect_old_record_changes atas fixture
    dict baris. FAIL input: lonjakan ada tetapi tidak dilaporkan
    (jumlah/field salah), atau perubahan tanggal muda/record baru ikut
    terhitung."""
    t = time.time()
    import sync as sync_mod
    from datetime import date as _d
    asof = _d(2026, 11, 29)
    base = {f"2026-11-{d:02d}": {"steps": 5000, "sleep_seconds": 20000}
            for d in range(1, 30)}
    after = {d: dict(v) for d, v in base.items()}
    # 4 record tua berubah (<= 26 Nov), masing-masing 1 field.
    for d in ("2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23"):
        after[d]["steps"] = 6000
    n, det = sync_mod.detect_old_record_changes(base, after, asof)
    checks = [
        {"label": "Syarat data minimal: tanggal tua berdata pada fixture",
         "expected": ">= 4", "actual": str(len(det)), "ok": len(det) >= 4},
        _check("4 record tua berubah terdeteksi sebagai lonjakan (> 3)",
               4, n),
        _check("Field yang berubah tercatat (steps)",
               True, all(c["fields"] == ["steps"] for c in det)),
    ]
    after3 = {d: dict(v) for d, v in base.items()}
    for d in ("2026-11-20", "2026-11-21", "2026-11-22"):
        after3[d]["steps"] = 6000
    n3, _ = sync_mod.detect_old_record_changes(base, after3, asof)
    checks.append(_check("3 record tua berubah: bukan lonjakan", 3, n3))
    after_y = {d: dict(v) for d, v in base.items()}
    after_y["2026-11-28"]["steps"] = 1  # tanggal muda (<= 2 hari)
    after_y["2026-11-29"] = {"steps": 10, "sleep_seconds": 100}  # record baru
    ny, _ = sync_mod.detect_old_record_changes(base, after_y, asof)
    checks.append(_check("Perubahan tanggal muda + record baru tidak dihitung",
                         0, ny))
    return _result("S07", "Lonjakan perubahan record tanggal tua (> 2 hari) terdeteksi + field tercatat (A5)",
                   "Sinkron", checks, t)


def test_g01(_conn):
    t = time.time()
    import sync as sync_mod
    below = sync_mod.check_g01_counts(58, 31, 58, 31, {"days": 59, "activities": 31})
    during = sync_mod.check_g01_counts(58, 31, 59, 31, None)
    stable = sync_mod.check_g01_counts(59, 31, 59, 31, {"days": 59, "activities": 31})
    status, kept = _gate_holds(below[0] if below else "G01 (tidak ada kegagalan?)")
    checks = [
        _check("Hari di bawah sinkron sukses terakhir → kegagalan G01",
               "ya", "ya" if below and below[0].startswith("G01") else "tidak"),
        _check("Jumlah turun selama sinkron → kegagalan G01",
               "ya", "ya" if during and during[0].startswith("G01") else "tidak"),
        _check("Jumlah stabil → tanpa kegagalan", "0", len(stable)),
        _check("Gerbang menahan snapshot pada kegagalan G01", "blokir", status),
        _check("Snapshot lama utuh byte-for-byte", "ya", "ya" if kept else "tidak"),
    ]
    return _result("G01", "Gerbang BLOKIR: jumlah hari/aktivitas tidak turun dibanding sinkron sukses terakhir",
                   "Sinkron", checks, t)


def test_g02(_conn):
    t = time.time()
    import sync as sync_mod
    bad = sync_mod.check_g02_date({"generatedForDate": "2026-11-27"}, "2026-11-28")
    good = sync_mod.check_g02_date({"generatedForDate": "2026-11-28"}, "2026-11-28")
    status, kept = _gate_holds(bad or "G02 (tidak ada kegagalan?)")
    checks = [
        _check("generatedForDate kemarin → kegagalan G02",
               "ya", "ya" if bad and bad.startswith("G02") else "tidak"),
        _check("generatedForDate hari ini → lolos", "None", good),
        _check("Gerbang menahan snapshot pada kegagalan G02", "blokir", status),
        _check("Snapshot lama utuh byte-for-byte", "ya", "ya" if kept else "tidak"),
    ]
    return _result("G02", "Gerbang BLOKIR: tanggal snapshot kandidat = hari ini (Asia/Jakarta)",
                   "Sinkron", checks, t)


def test_g03(_conn):
    t = time.time()
    import sync as sync_mod
    day = {"date": "2026-11-28", "steps": 100, "restingHeartRate": 50, "stressAvg": 20,
           "sleepSeconds": 20000, "sleepScore": 70, "hrvLastNightAvg": 80, "bodyBatteryMax": 90}
    digest = {"2026-11-28": dict(day)}
    same = sync_mod.check_g03_digest({"days": [dict(day)]}, digest)
    diff = sync_mod.check_g03_digest({"days": [dict(day, steps=101)]}, digest)
    missing = sync_mod.check_g03_digest({"days": [dict(day, date="2026-11-27")]}, digest)
    status, kept = _gate_holds(diff or "G03 (tidak ada kegagalan?)")
    checks = [
        _check("Kandidat sama persis dengan history.db → lolos", "None", same),
        _check("Satu field beda → kegagalan G03 menyebut tanggalnya",
               "ya", "ya" if diff and diff.startswith("G03") and "2026-11-28" in diff else "tidak"),
        _check("Tanggal kandidat tidak ada di history.db → kegagalan G03",
               "ya", "ya" if missing and missing.startswith("G03") else "tidak"),
        _check("Gerbang menahan snapshot pada kegagalan G03", "blokir", status),
        _check("Snapshot lama utuh byte-for-byte", "ya", "ya" if kept else "tidak"),
    ]
    return _result("G03", "Gerbang BLOKIR: 14 hari kandidat sama persis dengan history.db (pra-simpan R07)",
                   "Sinkron", checks, t)


def test_g04(_conn):
    t = time.time()
    import sync as sync_mod
    days = [{"date": f"2026-11-{d:02d}"} for d in range(15, 29)]  # 15..28 = 14 hari
    good = sync_mod.check_g04_window({"days": days, "rangeStart": "2026-11-15",
                                      "rangeEnd": "2026-11-28"})
    short = sync_mod.check_g04_window({"days": days[:13], "rangeStart": "2026-11-15",
                                       "rangeEnd": "2026-11-28"})
    outside = sync_mod.check_g04_window({"days": days, "rangeStart": "2026-11-15",
                                         "rangeEnd": "2026-11-29"})
    status, kept = _gate_holds(short or "G04 (tidak ada kegagalan?)")
    checks = [
        _check("Tepat 14 hari sesuai jendela → lolos", "None", good),
        _check("13 hari → kegagalan G04",
               "ya", "ya" if short and short.startswith("G04") else "tidak"),
        _check("Tanggal terakhir tidak cocok rangeEnd → kegagalan G04",
               "ya", "ya" if outside and outside.startswith("G04") else "tidak"),
        _check("Gerbang menahan snapshot pada kegagalan G04", "blokir", status),
        _check("Snapshot lama utuh byte-for-byte", "ya", "ya" if kept else "tidak"),
    ]
    return _result("G04", "Gerbang BLOKIR: kandidat tepat 14 hari, tanpa baris di luar jendela (pra-simpan R08)",
                   "Sinkron", checks, t)


def test_e02(_conn):
    t = time.time()
    sim = _gate_sim()
    checks = [
        _check("Snapshot lama utuh byte-for-byte setelah kegagalan di tengah jalan (gerbang BLOKIR)",
               "utuh", "utuh" if sim["after_block"] == sim["old"] else "BERUBAH"),
        _check("Snapshot lama tetap JSON valid (tidak ada snapshot setengah jadi)",
               "valid", "valid" if json.loads(sim["after_block"]) else "rusak"),
        _check("Kandidat gagal dibuang, tidak tersimpan sebagai snapshot",
               "terhapus", "terhapus" if not sim["cand_exists"] else "masih ada"),
    ]
    return _result("E02", "Simulasi sync gagal di tengah jalan: snapshot lama tetap tampil, tidak ada snapshot setengah jadi",
                   "Sinkron", checks, t)


def test_k02(_conn):
    t = time.time()
    ki = key_info()
    if ki["daysRemaining"] is None:
        checks = [{"label": "Tanggal kedaluwarsa key di config.json", "expected": "terbaca",
                   "actual": "config.json tidak terbaca / keyExpiryDate tidak valid", "ok": False}]
        return _result("K02", "Sisa hari sebelum key kedaluwarsa tampil dan WARN bila ≤ 14 hari",
                       "Keamanan", checks, t)
    d = ki["daysRemaining"]
    # Hitung ulang independen dari config + jam run (bukan membandingkan
    # key_info dengan dirinya): tanggal harus ISO valid dan selisih hari
    # harus sama dengan (kedaluwarsa − asOf).
    exp = date.fromisoformat(ki["expiryDate"])
    d_hitung = (exp - _asof_date()).days
    checks = [
        _check("Sisa hari konsisten dengan tanggal kedaluwarsa & jam run",
               d_hitung, d),
        {"label": "Sisa hari sebelum kedaluwarsa", "expected": "> 14 hari (selain itu WARN)",
         "actual": f"{d} hari", "ok": d > 14},
    ]
    return _result("K02", "Sisa hari sebelum key kedaluwarsa tampil dan WARN bila ≤ 14 hari",
                   "Keamanan", checks, t, warn=(d <= 14))


def test_ad02(_conn):
    t = time.time()
    import completeness
    conn = _ad_fixture(5.0, 12.0)
    cfg, log = _tmp_config(dict(completeness.THRESHOLD_DEFAULTS))
    # Kejadian kalibrasi lama (sudah tuntas) 40 hari lalu.
    conn.execute("DELETE FROM calibration")
    conn.execute(
        "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
        " thresholds_kandidat, status) VALUES ('2026-10-19', 'otomatis',"
        " ?, ?, 'diterapkan')",
        (json.dumps(completeness.THRESHOLD_DEFAULTS),
         json.dumps(completeness.THRESHOLD_DEFAULTS)))
    conn.commit()
    ev1 = completeness.advance_calibration(conn, "2026-11-28", cfg, log)
    shadow = conn.execute("SELECT id, status FROM calibration"
                          " WHERE status = 'shadow'").fetchone()
    checks = [_check("Kandidat masuk shadow", True, shadow is not None)]
    if shadow:
        conn.execute("UPDATE calibration SET shadow_selesai = '2026-11-27'"
                     " WHERE id = ?", (shadow[0],))
        conn.commit()
        ev2 = completeness.advance_calibration(conn, "2026-11-28", cfg, log)
        st = conn.execute("SELECT status FROM calibration WHERE id = ?",
                          (shadow[0],)).fetchone()[0]
        log_txt = open(log).read()
        checks.append(_check("Status kalibrasi setelah shadow", "diterapkan", st))
        checks.append(_check("Ambang baru di config (standar 8 -> 8,5)", 8.5,
                             _cfg_standar(cfg)))
        checks.append(_check("Catatan CHANGELOG muncul", True,
                             "Kalibrasi" in log_txt))
    conn.close()
    return _result("AD02", "Simulasi: pola bergeser -> shadow 14 hari -> ambang baru diterapkan otomatis + CHANGELOG",
                   "Kelengkapan", checks, t)


def test_ad03(_conn):
    t = time.time()
    import completeness
    conn = _ad_fixture(10.5, 13.0, n_lo=10, n_hi=30)
    cur = dict(completeness.THRESHOLD_DEFAULTS)
    cur["siang_standar_jam"] = 9.5
    cfg, log = _tmp_config(cur)
    conn.execute("DELETE FROM calibration")
    conn.execute(
        "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
        " thresholds_kandidat, status) VALUES ('2026-10-19', 'otomatis',"
        " ?, ?, 'diterapkan')",
        (json.dumps(cur), json.dumps(cur)))
    conn.commit()
    completeness.advance_calibration(conn, "2026-11-28", cfg, log)
    row = conn.execute(
        "SELECT status FROM calibration"
        " WHERE status = 'menunggu_persetujuan_khusus'").fetchone()
    checks = [
        _check("Kandidat keluar batas aman -> menunggu persetujuan khusus",
               True, row is not None),
        _check("Ambang config tidak berubah", 9.5, _cfg_standar(cfg)),
    ]
    conn.close()
    return _result("AD03", "Simulasi: kalibrasi keluar batas aman -> tidak diterapkan otomatis, menunggu persetujuan",
                   "Kelengkapan", checks, t)


def test_ad05(_conn):
    t = time.time()
    import completeness
    conn = _ad_fixture(5.0, 12.0, n_lo=5, n_hi=5)
    cfg, log = _tmp_config(dict(completeness.THRESHOLD_DEFAULTS))
    cand = dict(completeness.THRESHOLD_DEFAULTS)
    cand["siang_standar_jam"] = 7.0
    cur = conn.execute(
        "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
        " thresholds_kandidat, status) VALUES ('2026-11-28', 'usulan_awal',"
        " ?, ?, 'menunggu_persetujuan')",
        (json.dumps(completeness.THRESHOLD_DEFAULTS), json.dumps(cand)))
    conn.commit()
    ok_apply = completeness.apply_calibration(conn, cur.lastrowid, cfg, log)
    mid = _cfg_standar(cfg)
    ok_rb = completeness.rollback_calibration(conn, cfg, log)
    after = _cfg_standar(cfg)
    n_arch = conn.execute("SELECT COUNT(*) FROM completeness_archive").fetchone()[0]
    checks = [
        _check("Terapkan usulan berhasil", True, ok_apply),
        _check("Ambang setelah terapkan", 7.0, mid),
        _check("Rollback berhasil", True, ok_rb),
        _check("Ambang kembali setelah rollback", 8.0, after),
        _check("Arsip versi lama tersimpan (>= 2)", True, n_arch >= 2),
    ]
    conn.close()
    return _result("AD05", "Tombol 'Batalkan' mengembalikan ambang sebelumnya; riwayat dihitung ulang",
                   "Kelengkapan", checks, t)
