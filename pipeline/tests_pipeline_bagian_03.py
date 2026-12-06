# Bagian 03 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.




def test_e01(conn):
    t = time.time()
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

    def run_variant(mode):
        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _reply(self, code, body=b""):
                self.send_response(code)
                self.send_header("Content-Type", "text/plain")
                self.end_headers()
                self.wfile.write(body)

            def do_POST(self):
                if mode == "token401":
                    self._reply(401, b"unauthorized")
                else:
                    self._reply(200, b"stub-token-xxxxxxxxxxxxxxxxxxxx")

            def do_GET(self):
                self._reply(401, b"unauthorized")

        srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        port = srv.server_address[1]
        th = threading.Thread(target=srv.serve_forever, daemon=True)
        th.start()
        try:
            env = {k: v for k, v in os.environ.items() if k != "GARMIN_RAW_DIR"}
            env["GARMIN_API_BASE"] = f"http://127.0.0.1:{port}"
            r = subprocess.run([sys.executable, HELPER, "settings"],
                               capture_output=True, text=True, timeout=90, env=env)
            return r.returncode, (r.stderr or "")
        finally:
            srv.shutdown()

    before = (conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0],
              conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0])
    rc_a, err_a = run_variant("token401")
    rc_b, err_b = run_variant("data401")
    after = (conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0],
             conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0])
    checks = [
        {"label": "Simulasi 401 pada pertukaran token: proses gagal",
         "expected": "exit ≠ 0", "actual": f"exit {rc_a}", "ok": rc_a != 0},
        {"label": "Pesan 401 (token) jelas berbahasa Indonesia",
         "expected": "mengandung 'HTTP 401' dan 'Kunci API'",
         "actual": (err_a.strip().splitlines() or [""])[0][:160],
         "ok": "HTTP 401" in err_a and "Kunci API" in err_a},
        {"label": "Simulasi 401 pada panggilan data: proses gagal",
         "expected": "exit ≠ 0", "actual": f"exit {rc_b}", "ok": rc_b != 0},
        {"label": "Pesan 401 (data) jelas berbahasa Indonesia",
         "expected": "mengandung 'HTTP 401' dan 'Kunci API'",
         "actual": (err_b.strip().splitlines() or [""])[0][:160],
         "ok": "HTTP 401" in err_b and "Kunci API" in err_b},
        _check("Data lama tidak terhapus oleh error 401",
               f"{before[0]} hari / {before[1]} aktivitas",
               f"{after[0]} hari / {after[1]} aktivitas"),
    ]
    return _result("E01", "Simulasi error 401 (key salah): pesan jelas muncul dan data lama tidak terhapus",
                   "Keamanan", checks, t)


















def test_f08(_conn):
    t = time.time()
    import sync as sync_mod
    tmp = Path(tempfile.mkdtemp(prefix="f08-"))
    db = sqlite3.connect(tmp / "mini.db")
    db.execute("CREATE TABLE daily (date TEXT PRIMARY KEY)")
    db.execute("CREATE TABLE activities (id INTEGER PRIMARY KEY)")
    db.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
    for d in ("2026-10-01", "2026-10-02", "2026-10-03"):
        db.execute("INSERT INTO daily VALUES (?)", (d,))
    for a in (111, 222):
        db.execute("INSERT INTO activities VALUES (?)", (a,))
    db.execute("INSERT INTO meta VALUES ('last_good_counts', ?)",
               (json.dumps({"days": 3, "activities": 2}),))
    db.execute("INSERT INTO meta VALUES ('last_good_manifest', ?)",
               (json.dumps(sync_mod.current_manifest(db)),))
    db.commit()
    # Two records disappear; G01 must block and name them.
    db.execute("DELETE FROM daily WHERE date = '2026-10-02'")
    db.execute("DELETE FROM activities WHERE id = 222")
    db.commit()
    missing = sync_mod.compute_missing_records(db, sync_mod.load_manifest(db))
    fails = sync_mod.check_g01_counts(2, 1, 2, 1, {"days": 3, "activities": 2})
    # The user accepts the drop (changelog redirected to the temp folder).
    (tmp / "CHANGELOG.md").write_text("# CHANGELOG uji\n", encoding="utf-8")
    old_home = sync_mod.GARMIN_HOME
    sync_mod.GARMIN_HOME = tmp
    try:
        details = sync_mod.accept_count_drop(db, "2026-11-28T00:00:00+07:00")
    finally:
        sync_mod.GARMIN_HOME = old_home
    new_base = json.loads(
        db.execute("SELECT value FROM meta WHERE key = 'last_good_counts'").fetchone()[0])
    fails_after = sync_mod.check_g01_counts(2, 1, 2, 1, new_base)
    changelog = (tmp / "CHANGELOG.md").read_text(encoding="utf-8")
    checks = [
        _check("Record hilang terdeteksi (tanggal)", "2026-10-02", ", ".join(missing["dates"])),
        _check("Record hilang terdeteksi (aktivitas)", "222", ", ".join(missing["activityIds"])),
        _check("G01 memblokir sebelum penurunan diterima",
               "ya", "ya" if fails and fails[0].startswith("G01") else "tidak"),
        _check("Baseline baru setelah 'Terima penurunan'", "2 hari / 1 aktivitas",
               f"{new_base['days']} hari / {new_base['activities']} aktivitas"),
        _check("G01 lolos setelah baseline diperbarui", "0", len(fails_after)),
        _check("Kejadian tercatat di CHANGELOG", "ya",
               "ya" if "Penurunan record diterima user" in changelog else "tidak"),
    ]
    return _result("F08", "Jalan keluar G01: record hilang terdaftar, 'Terima penurunan' memperbarui baseline, sinkron berikutnya lolos",
                   "Sinkron", checks, t)


def test_l01(_conn):
    t = time.time()
    import sync as sync_mod
    tmp = Path(tempfile.mkdtemp(prefix="lock-sim-"))
    lock_path = tmp / "sync.lock"
    holder_code = (
        "import sys, time; "
        f"sys.path.insert(0, r'{Path(__file__).resolve().parent}'); "
        "import sync; "
        f"fh = sync.acquire_lock(sync.Path(r'{lock_path}'), 0); "
        "time.sleep(3)"
    )
    holder = subprocess.Popen([sys.executable, "-c", holder_code],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    busy_msg = None
    try:
        time.sleep(0.8)
        try:
            fh = sync_mod.acquire_lock(lock_path, 1)
            fh.close()
        except sync_mod.LockBusy as e:
            busy_msg = str(e)
    finally:
        holder.wait(timeout=15)
    fh2 = sync_mod.acquire_lock(lock_path, 2)
    fh2.close()
    checks = [
        {"label": "Run kedua saat lock terpegang", "expected": "dibatalkan dengan pesan jelas",
         "actual": busy_msg[:120] if busy_msg else "lock justru berhasil diambil",
         "ok": busy_msg is not None and "sedang berjalan" in busy_msg},
        _check("Lock bisa diambil setelah run pertama selesai", "bisa", "bisa"),
    ]
    # Step 0.5b (D24): isi lock adalah JSON {pid, startedAt, syncId} dan
    # takeover lock yatim dinilai dari isinya.
    sync_mod.write_lock_info(lock_path, {
        "pid": os.getpid(), "startedAt": datetime.now(JKT).isoformat(),
        "syncId": 4242})
    info = sync_mod.read_lock_info(lock_path)
    checks.append(_check("Isi lock JSON terbaca (pid)", os.getpid(),
                         (info or {}).get("pid")))
    checks.append(_check("Isi lock JSON terbaca (syncId)", 4242,
                         (info or {}).get("syncId")))
    checks.append(_check("Lock segar milik proses hidup: tidak diambil alih",
                         None, sync_mod.lock_takeover_reason(info)))
    proc = subprocess.Popen([sys.executable, "-c", "pass"])
    proc.wait()
    stale = {"pid": proc.pid,
             "startedAt": (datetime.now(JKT)
                           - timedelta(minutes=20)).isoformat(),
             "syncId": 1}
    reason = sync_mod.lock_takeover_reason(stale)
    checks.append({"label": "Lock yatim (pid mati, umur > 15 menit) dinilai boleh diambil alih",
                   "expected": "ada alasan takeover",
                   "actual": reason or "tidak ada", "ok": bool(reason)})
    # Step 0.5c butir 2: run yang selesai normal MELEPAS lock — isi
    # berkas dikosongkan sehingga run berikutnya tidak mencatat
    # takeover. Takeover hanya tersisa untuk kejadian nyata (pid mati /
    # umur > 15 menit seperti check di atas).
    fh3 = sync_mod.acquire_lock(lock_path, 2)
    sync_mod.write_lock_info(lock_path, {
        "pid": os.getpid(), "startedAt": datetime.now(JKT).isoformat(),
        "syncId": 7})
    sync_mod.release_lock_file(fh3, lock_path)
    sisa = lock_path.read_text(encoding="utf-8").strip() \
        if lock_path.exists() else ""
    checks.append(_check("Isi lock kosong setelah run selesai normal",
                         "", sisa))
    checks.append(_check("Lock kosong terbaca tanpa info (tanpa takeover)",
                         None, sync_mod.read_lock_info(lock_path)))
    return _result("L01", "Dua run bersamaan: run kedua menunggu lalu dibatalkan dengan pesan jelas; lock dilepas di akhir run",
                   "Sinkron", checks, t)


# ---------- digest for the Space-side consistency test (R07) ----------

def history_digest(conn, days=14):
    rows = conn.execute(
        """SELECT date, steps, resting_hr, stress_avg, sleep_seconds, sleep_score,
                  hrv_last_night, bb_max
             FROM daily ORDER BY date DESC LIMIT ?""", (days,)).fetchall()
    return {
        r["date"]: {
            "steps": r["steps"], "restingHeartRate": r["resting_hr"],
            "stressAvg": r["stress_avg"], "sleepSeconds": r["sleep_seconds"],
            "sleepScore": r["sleep_score"], "hrvLastNightAvg": r["hrv_last_night"],
            "bodyBatteryMax": r["bb_max"],
        } for r in reversed(rows)
    }


# ---------- Step 0.5 v2.3: status kelengkapan dua dimensi ----------

def _comp_recomputed(conn):
    import completeness
    today_str = _asof_date().isoformat()  # jam run (D19), bukan jam dinding
    rows = completeness.compute_rows(conn, today_str=today_str)
    return {r["date"]: r for r in rows}


def test_c01(conn):
    t = time.time()
    import completeness
    completeness.ensure_tables(conn)
    n_daily = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    n_comp = conn.execute(
        "SELECT COUNT(*) FROM completeness"
        " WHERE status_malam IS NOT NULL AND status_siang IS NOT NULL"
    ).fetchone()[0]
    # Penyelarasan WP-10 (konsekuensi perbaikan C03/B3): sejak
    # baris kelengkapan tanggal asOf wajib ada bahkan sebelum
    # baris daily hari ini terbentuk (dini hari), kesamaan
    # JUMLAH mentah bukan lagi invarian yang benar. Invarian
    # maksud C01 dipertahankan dalam bentuk himpunan yang
    # setara/lebih tepat: (1) SETIAP tanggal daily mempunyai
    # status malam & siang; (2) baris kelengkapan tambahan di
    # luar daily HANYA boleh tanggal asOf berjalan.
    _tgl_daily = {r[0] for r in conn.execute("SELECT date FROM daily")}
    _tgl_comp = {r[0] for r in conn.execute(
        "SELECT date FROM completeness"
        " WHERE status_malam IS NOT NULL AND status_siang IS NOT NULL")}
    _hilang = sorted(_tgl_daily - _tgl_comp)
    _lebih = sorted(_tgl_comp - _tgl_daily)
    _asof = _asof_date().isoformat()
    n_comp = len(_tgl_daily & _tgl_comp)
    checks = [
        # Syarat data minimal (D18): tabel kosong tidak boleh lolos vakum.
        {"label": "Tanggal di history.db", "expected": ">= 1",
         "actual": str(n_daily), "ok": n_daily >= 1},
        {"label": "Tanggal dengan status malam & siang",
         "expected": (f"{n_daily} tanggal daily semua berstatus; "
                      "tambahan hanya asOf"),
         "actual": (f"berstatus {n_comp}; hilang {_hilang}; "
                    f"tambahan {_lebih}"),
         "ok": not _hilang
         and all(d == _asof for d in _lebih)},
    ]
    # Invarian tambahan (A.3 Step 0.5b): cakupan status tidak boleh di
    # bawah jumlah hari pada sinkron sukses terakhir (baseline).
    row = conn.execute(
        "SELECT value FROM meta WHERE key = 'last_good_counts'").fetchone()
    if row:
        good_days = json.loads(row[0])["days"]
        checks.append({
            "label": "Tanggal berstatus tidak kurang dari baseline sinkron sukses terakhir",
            "expected": f">= {good_days}", "actual": str(n_comp),
            "ok": n_comp >= good_days})
    return _result("C01", "Setiap tanggal sejak 1 Okt punya status malam dan siang",
                   "Kelengkapan", checks, t)


def test_c02(conn):
    t = time.time()
    recomputed = _comp_recomputed(conn)
    stored = {
        r[0]: (r[1], r[2])
        for r in conn.execute("SELECT date, status_malam, status_siang"
                              " FROM completeness")
    }
    checks = []
    facts = (("2026-10-01", "Langkah 1 Okt", "steps", 248),
             ("2026-10-07", "Body Battery maks 7 Okt", "bb_max", 5),
             ("2026-11-11", "Tidur 11 Nov (detik)", "sleep_seconds", 5004))
    for d, label, col, val in facts:
        row = conn.execute(
            f"SELECT {col} FROM daily WHERE date = ?", (d,)).fetchone()
        checks.append(_check(label, val, row[0] if row else "tidak ada"))
        # Check "Alasan" lama membandingkan teks dengan dirinya sendiri
        # (tautologi, tidak bisa gagal) — diganti check keberadaan nyata:
        # tanggal acuan harus muncul di hasil hitung ulang DAN tersimpan.
        checks.append(_check(f"Tanggal {d} ada di hasil hitung ulang",
                             True, d in recomputed))
        checks.append(_check(f"Tanggal {d} ada di status tersimpan",
                             True, d in stored))
        if d in recomputed and d in stored:
            rec = recomputed[d]
            exp = (rec["status_malam"], rec["status_siang"])
            checks.append(_check(f"Status {d} (malam, siang) dari data mentah",
                                 exp, stored.get(d)))
    return _result("C02", "Status & alasan dari data mentah: 1 Okt, 7 Okt, 11 Nov",
                   "Kelengkapan", checks, t)


def test_c03(conn):
    """Ditulis ulang (Step 0.5c, kontrak B3/D21): status tersimpan tidak
    lagi membakar BERJALAN. Tanggal asOf menyimpan status DASAR hasil
    aturan + flag berjalan=1; tanggal lampau tidak pernah berflag.
    Lebih ketat dari versi lama: status dasar hari ini juga dicocokkan
    ke hitung ulang aturan, bukan sekadar label."""
    t = time.time()
    import completeness
    completeness.ensure_tables(conn)
    today_str = _asof_date().isoformat()  # 'hari ini' versi jam run (D19)
    row = conn.execute(
        "SELECT status_malam, status_siang, berjalan FROM completeness"
        " WHERE date = ?", (today_str,)).fetchone()
    checks = []
    if row is None:
        checks.append(_check(f"Baris kelengkapan hari ini {today_str} ada",
                             True, False))
    else:
        base = {r["date"]: r for r in
                completeness.compute_rows(conn, today_str=today_str)}
        exp = base.get(today_str)
        checks.append(_check(f"Flag berjalan tanggal asOf {today_str}",
                             1, row[2]))
        checks.append(_check("Status dasar malam hari ini = hasil aturan",
                             exp["status_malam"] if exp else None, row[0]))
        checks.append(_check("Status dasar siang hari ini = hasil aturan",
                             exp["status_siang"] if exp else None, row[1]))
        checks.append(_check("Status tersimpan bukan string BERJALAN",
                             True,
                             row[0] != "BERJALAN" and row[1] != "BERJALAN"))
    past = conn.execute(
        "SELECT COUNT(*) FROM completeness WHERE berjalan = 1 AND date != ?",
        (today_str,)).fetchone()[0]
    checks.append(_check("Tanggal lampau berflag berjalan", 0, past))
    return _result("C03", "Kontrak B3: tanggal asOf berflag berjalan + status dasar; lampau tidak berflag",
                   "Kelengkapan", checks, t)


def test_c05(conn):
    """Ditulis ulang (Step 0.5b, AUDIT_0.5b.md §A): versi lama
    membandingkan histogram dan median summary_payload dengan dirinya
    sendiri (tautologis — tidak bisa gagal). Kini histogram bucket 2 jam
    per jenis hari dan median profil jendela profil dihitung ulang
    secara independen dari tabel completeness mentah, lalu dibandingkan
    ke summary_payload."""
    t = time.time()
    import completeness
    from statistics import median
    today_str = _asof_date().isoformat()
    s = completeness.summary_payload(conn, today_str=today_str)
    rows = conn.execute(
        "SELECT date, jam_pakai_bangun FROM completeness").fetchall()
    # Step 0.5c (D21): hitung ulang independen menerapkan filter FINAL
    # yang sama dengan summary_payload — histogram & profil hanya dari
    # tanggal FINAL bila finalitas terlacak.
    from history_store import final_dates_or_all
    final_set = final_dates_or_all(conn)
    if final_set is not None:
        rows = [r for r in rows if r[0] in final_set]
    n_pakai = sum(1 for r in rows if r[1] is not None)
    buckets = {"kerja": [0] * 12, "pekan": [0] * 12}
    for d, v in rows:
        if v is None:
            continue
        buckets[completeness._day_type(d)][min(int(v // 2), 11)] += 1
    th = completeness.load_thresholds()
    today_d = date.fromisoformat(today_str)
    win_start = today_d - timedelta(days=int(th["jendela_profil_hari"]))
    prof = {"kerja": [], "pekan": []}
    for d, v in rows:
        if v is None:
            continue
        if win_start <= date.fromisoformat(d) < today_d:
            prof[completeness._day_type(d)].append(v)
    med_k = round(median(prof["kerja"]), 2) if prof["kerja"] else None
    med_p = round(median(prof["pekan"]), 2) if prof["pekan"] else None
    hist = s["histogram"]
    prof_payload = s["profile"]
    checks = [
        {"label": "Hari dengan jam pakai (syarat data minimal)",
         "expected": ">= 1", "actual": str(n_pakai), "ok": n_pakai >= 1},
        _check("Total histogram = hari dengan jam pakai",
               n_pakai, sum(hist["kerja"]) + sum(hist["pekan"])),
        _check("Histogram kerja (bucket 2 j, hitung ulang independen)",
               ", ".join(map(str, buckets["kerja"])),
               ", ".join(map(str, hist["kerja"]))),
        _check("Histogram pekan (bucket 2 j, hitung ulang independen)",
               ", ".join(map(str, buckets["pekan"])),
               ", ".join(map(str, hist["pekan"]))),
        _check("Median profil kerja (j, hitung ulang independen)",
               med_k, prof_payload["medianKerja"]),
        _check("Median profil pekan (j, hitung ulang independen)",
               med_p, prof_payload["medianPekan"]),
        _check("Jumlah hari profil kerja (hitung ulang independen)",
               len(prof["kerja"]), prof_payload["nKerja"]),
        _check("Jumlah hari profil pekan (hitung ulang independen)",
               len(prof["pekan"]), prof_payload["nPekan"]),
        _check("Profil punya data kerja & pekan", True,
               prof_payload["nKerja"] > 0 and prof_payload["nPekan"] > 0),
    ]
    return _result("C05", "Histogram jam_pakai_bangun (kerja vs pekan) + profil pemakaian tampil",
                   "Kelengkapan", checks, t)


def test_c06(conn):
    """Ditulis ulang (Step 0.5b, AUDIT_0.5b.md §B): versi lama punya tiga
    check tautologis (nHari vs dirinya, kandidat vs dirinya, ambang
    berjalan vs dirinya) dan premis 'ambang belum berubah' yang sudah
    tidak berlaku sejak kalibrasi #1 diterapkan. Yang dijaga kini:
    (1) usulan awal ada; (2) nHari pendukung masuk akal terhadap isi
    history.db (tidak mungkin didukung lebih banyak hari daripada yang
    ada); (3) kandidat sah menurut aturan mesin kalibrasi sendiri —
    setiap kunci dalam SAFETY_BOUNDS dan perubahan dari thresholds_lama
    usulan tidak melebihi DELTA_CAPS (aturan _bounded_candidate);
    (4) bila ada kalibrasi berstatus 'diterapkan', config berjalan sama
    dengan kandidat terapan terakhir; (5) celah standar tercatat."""
    t = time.time()
    import completeness
    completeness.ensure_tables(conn)
    row = conn.execute(
        "SELECT thresholds_lama, thresholds_kandidat, data_pendukung FROM calibration"
        " WHERE jenis = 'usulan_awal' ORDER BY id LIMIT 1").fetchone()
    if row is None:
        checks = [_check("Usulan kalibrasi awal ada", True, False)]
        return _result("C06", "Usulan ambang dari histogram 59 hari tampil beserta angka pendukungnya",
                       "Kelengkapan", checks, t)
    lama = json.loads(row[0] or "{}")
    kandidat = json.loads(row[1] or "{}")
    pendukung = json.loads(row[2] or "{}")
    checks = [_check("Usulan kalibrasi awal ada", True, True)]
    n_daily = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    n_hari = pendukung.get("nHari")
    checks.append({
        "label": "Hari pendukung usulan masuk akal (1 s/d jumlah hari di history.db)",
        "expected": f"1..{n_daily}", "actual": str(n_hari),
        "ok": isinstance(n_hari, (int, float)) and 1 <= n_hari <= n_daily})
    # Step 0.5c (D21): usulan BARU dari propose_thresholds hanya boleh
    # didukung tanggal FINAL — nHari hitung langsung tidak melebihi
    # jumlah tanggal FINAL (pendukung tersimpan adalah artefak era
    # pra-finalitas dan tetap dinilai dengan batas di atas).
    from history_store import final_dates, finality_tracked
    if finality_tracked(conn):
        _usulan_live, pendukung_live = completeness.propose_thresholds(
            conn, completeness.load_thresholds())
        n_final = len(final_dates(conn))
        checks.append({
            "label": "nHari usulan langsung <= jumlah tanggal FINAL (D21)",
            "expected": f"1..{n_final}",
            "actual": str(pendukung_live.get("nHari")),
            "ok": isinstance(pendukung_live.get("nHari"), (int, float))
            and 1 <= pendukung_live["nHari"] <= n_final})
    tidak_sah = []
    for k, v in kandidat.items():
        if k in completeness.SAFETY_BOUNDS:
            lo, hi = completeness.SAFETY_BOUNDS[k]
            if not (lo <= v <= hi):
                tidak_sah.append(f"{k}={v} di luar batas aman {lo}–{hi}")
        if k in lama:
            cap = completeness.DELTA_CAPS.get(k, 1.0)
            if abs(v - lama[k]) > cap + 0.001:
                tidak_sah.append(
                    f"{k} berubah {abs(v - lama[k]):.3f} melebihi batas {cap}")
    checks.append({
        "label": "Kandidat usulan sah (batas aman + batas perubahan dari ambang lama)",
        "expected": "semua kunci sah",
        "actual": "semua kunci sah" if not tidak_sah else "; ".join(tidak_sah),
        "ok": not tidak_sah})
    diterapkan = conn.execute(
        "SELECT thresholds_kandidat FROM calibration WHERE status = 'diterapkan'"
        " ORDER BY id DESC LIMIT 1").fetchone()
    if diterapkan is not None:
        kand_terapan = json.loads(diterapkan[0] or "{}")
        sekarang = completeness.load_thresholds()
        beda = [k for k, v in kand_terapan.items()
                if k in sekarang and sekarang[k] != v]
        checks.append({
            "label": "Config berjalan = kandidat kalibrasi terapan terakhir",
            "expected": "sama untuk semua kunci ambang",
            "actual": "sama" if not beda else "beda pada " + ", ".join(beda),
            "ok": not beda})
    checks.append(_check("Celah standar tercatat", True,
                         pendukung.get("celahStandar") is not None))
    return _result("C06", "Usulan ambang dari histogram 59 hari tampil beserta angka pendukungnya",
                   "Kelengkapan", checks, t)


def test_c07(conn):
    t = time.time()
    import hashlib
    import completeness

    def _hash():
        h = hashlib.sha256()
        for tbl in ("daily", "activities"):
            for row in conn.execute(f"SELECT * FROM {tbl} ORDER BY 1"):
                h.update(repr(tuple(row)).encode())
        return h.hexdigest()

    before = _hash()
    # Step 0.5c butir 1: 'hari ini' dari asOf run (D19), bukan jam dinding.
    today_str = _asof_date().isoformat()
    alt_th = dict(completeness.load_thresholds())
    alt_th["siang_standar_jam"] = 0.0
    alt = {r["date"]: (r["status_malam"], r["status_siang"])
           for r in completeness.compute_rows(conn, alt_th, today_str)}
    stored = {r[0]: (r[1], r[2]) for r in conn.execute(
        "SELECT date, status_malam, status_siang FROM completeness")}
    flips = sum(1 for d, s in stored.items() if alt.get(d) != s)
    after = _hash()
    checks = [
        # Syarat data minimal: tanpa status tersimpan, perbandingan kosong.
        {"label": "Status tersimpan yang dibandingkan", "expected": ">= 1",
         "actual": str(len(stored)), "ok": len(stored) >= 1},
        _check("Hash data mentah berubah oleh hitung ulang ambang lain",
               False, before != after),
        # Check "Jumlah status berubah" lama membandingkan flips dengan
        # dirinya (tautologi) — diganti keberadaan perubahan itu sendiri.
        _check("Ada status berubah saat ambang diubah", True, flips > 0),
    ]
    return _result("C07", "Ambang diubah → status terhitung ulang tanpa mengubah data mentah",
                   "Kelengkapan", checks, t)
