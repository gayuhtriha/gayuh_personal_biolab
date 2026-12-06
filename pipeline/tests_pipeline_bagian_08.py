# Bagian 08 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t18(_conn):
    """T18 — Kolom respirasi & backfill (D7 aktivasi, Step 0.9):
    migrasi ALTER pada DB skema lama menambah respirasi_bangun &
    respirasi_tidur tanpa menyentuh data; pemetaan day_row_to_
    history membawa respirasiTidur dari ringkasan tidur (bangun
    sengaja tidak disajikan — dirawat eksklusif dari raw);
    respirasi_backfill atas raw fixture: fetch terakhir menang,
    hanya baris NULL yang terisi, nilai tersimpan tidak ditimpa;
    regresi osilasi finalitas (temuan dev sync #36–#38): upsert
    dict hari pada dua seq berurutan tidak menghapus
    respirasi_bangun dan hash baris tetap — tanpa ini
    stable_streak D21 tidak pernah mencapai 2. Bukti FAIL:
    migrasi yang menjatuhkan data, peta yang memakai fetch lama,
    pengisian yang menimpa, atau osilasi yang kembali menggagalkan
    tes ini."""
    t = time.time()
    import history_store
    import respirasi_backfill
    checks = []

    # --- migrasi pada DB skema lama ---
    tmp = tempfile.mkdtemp(prefix="fx_resp_")
    db_path = Path(tmp) / "history.db"
    conn = sqlite3.connect(db_path)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " steps INTEGER)")
    conn.execute("INSERT INTO daily VALUES ('2026-02-10', 5000)")
    conn.commit()
    history_store.ensure_integrity_schema(conn)
    cols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    sisa = conn.execute(
        "SELECT steps, respirasi_bangun, respirasi_tidur FROM daily"
        " WHERE date = '2026-02-10'").fetchone()
    conn.close()
    checks.append({
        "label": "migrasi ALTER: kolom respirasi_bangun & "
                 "respirasi_tidur ditambahkan, data lama utuh",
        "expected": "kedua kolom ada; steps 5000; respirasi NULL",
        "actual": (f"kolom: bangun={'respirasi_bangun' in cols}, "
                   f"tidur={'respirasi_tidur' in cols}; baris {sisa}"),
        "ok": "respirasi_bangun" in cols
        and "respirasi_tidur" in cols
        and sisa == (5000, None, None)})

    # --- pemetaan dict hari -> baris daily ---
    row = history_store.day_row_to_history({
        "date": "2026-02-10", "respirasiTidur": 14.0,
        "respirasiBangun": 15.0})
    checks.append({
        "label": "day_row_to_history: respirasiTidur terpetakan; "
                 "respirasi_bangun SENGAJA tidak disajikan (dirawat "
                 "eksklusif dari raw)",
        "expected": "respirasi_tidur 14.0; kunci respirasi_bangun "
                    "tidak ada",
        "actual": (f"respirasi_tidur {row.get('respirasi_tidur')}; "
                   f"kunci bangun ada: {'respirasi_bangun' in row}"),
        "ok": row.get("respirasi_tidur") == 14.0
        and "respirasi_bangun" not in row})

    # --- regresi osilasi finalitas (temuan dev sync #36-#38) ---
    # Baris tersimpan bernilai respirasi_bangun di-upsert dict hari
    # pada DUA seq berurutan: nilai tidak boleh terhapus (aturan
    # null 2-sinkron D20 hanya untuk kolom yang DISAJIKAN) dan hash
    # baris tidak boleh berubah — kalau tidak, stable_streak D21
    # tidak pernah mencapai 2 dan tanggal tak pernah FINAL.
    conn2 = sqlite3.connect(Path(tmp) / "osilasi.db")
    conn2.row_factory = sqlite3.Row
    ddl_cols = ", ".join(
        f"{c} TEXT" if c == "date" else f"{c} REAL"
        for c in history_store.DAILY_COLUMNS)
    conn2.execute(f"CREATE TABLE daily ({ddl_cols},"
                  " PRIMARY KEY (date))")
    history_store.ensure_integrity_schema(conn2)
    conn2.execute(
        "INSERT INTO daily (date, steps, respirasi_bangun,"
        " respirasi_tidur) VALUES ('2026-02-10', 5000, 15.0, 14.0)")
    conn2.commit()
    cols = ", ".join(history_store.DAILY_COLUMNS)
    hash_awal = history_store.daily_row_hash(
        conn2.execute(f"SELECT {cols} FROM daily"
                      " WHERE date = '2026-02-10'").fetchone())
    env_lama = os.environ.get("GARMIN_SYNC_SEQ")
    try:
        for seq in ("101", "102"):
            os.environ["GARMIN_SYNC_SEQ"] = seq
            history_store.upsert_daily(conn2, [
                history_store.day_row_to_history(
                    {"date": "2026-02-10", "steps": 5000,
                     "respirasiTidur": 14.0})])
            conn2.commit()
    finally:
        if env_lama is None:
            os.environ.pop("GARMIN_SYNC_SEQ", None)
        else:
            os.environ["GARMIN_SYNC_SEQ"] = env_lama
    sisa2 = conn2.execute(
        "SELECT respirasi_bangun FROM daily"
        " WHERE date = '2026-02-10'").fetchone()[0]
    hash_akhir = history_store.daily_row_hash(
        conn2.execute(f"SELECT {cols} FROM daily"
                      " WHERE date = '2026-02-10'").fetchone())
    conn2.close()
    checks.append({
        "label": "regresi osilasi: upsert 2 seq berurutan tidak "
                 "menghapus respirasi_bangun & hash baris stabil",
        "expected": "bangun tetap 15.0; hash akhir == hash awal",
        "actual": (f"bangun {sisa2}; hash sama: "
                   f"{hash_akhir == hash_awal}"),
        "ok": sisa2 == 15.0 and hash_akhir == hash_awal})

    # --- backfill atas raw fixture ---
    raw = Path(tmp) / "raw"
    (raw / "files").mkdir(parents=True)
    bodies = {
        "us_lama": {"calendarDate": "2026-02-10",
                    "avgWakingRespirationValue": 99.0},
        "us_baru": {"calendarDate": "2026-02-10",
                    "avgWakingRespirationValue": 15.0},
        "tidur": [{"calendarDate": "2026-02-10",
                   "averageRespirationValue": 14.0}],
    }
    lines = []
    for nama, ep in (("us_lama", "/usersummary-service/usersummary/daily"),
                     ("us_baru", "/usersummary-service/usersummary/daily"),
                     ("tidur", "/sleep-service/sleep/"
                               "dailySleepSummariesByDate")):
        fn = f"files/{nama}.json"
        (raw / fn).write_text(json.dumps(bodies[nama]),
                              encoding="utf-8")
        lines.append(json.dumps({"endpoint": ep, "file": fn}))
    (raw / "index.jsonl").write_text("\n".join(lines),
                                     encoding="utf-8")
    conn = sqlite3.connect(db_path)
    conn.execute("INSERT INTO daily (date, steps, respirasi_bangun)"
                 " VALUES ('2026-02-11', 3000, 12.0)")
    conn.commit()
    lap = respirasi_backfill.apply_respirasi(conn, raw)
    r10 = conn.execute(
        "SELECT respirasi_bangun, respirasi_tidur FROM daily"
        " WHERE date = '2026-02-10'").fetchone()
    r11 = conn.execute(
        "SELECT respirasi_bangun, respirasi_tidur FROM daily"
        " WHERE date = '2026-02-11'").fetchone()
    conn.close()
    checks.append({
        "label": "backfill: fetch terakhir menang (15,0 bukan 99,0) "
                 "+ tidur terisi dari ringkasan",
        "expected": "2026-02-10: bangun 15.0; tidur 14.0; terisi "
                    "1 + 1",
        "actual": (f"2026-02-10: bangun {r10[0]}; tidur {r10[1]}; "
                   f"terisi {lap['respirasi_bangun_terisi']} + "
                   f"{lap['respirasi_tidur_terisi']}"),
        "ok": r10 == (15.0, 14.0)
        and lap["respirasi_bangun_terisi"] == 1
        and lap["respirasi_tidur_terisi"] == 1})
    checks.append({
        "label": "backfill isi-only: nilai tersimpan 12,0 tidak "
                 "ditimpa, tanggal tanpa raw tetap NULL",
        "expected": "2026-02-11: bangun 12.0; tidur None",
        "actual": f"2026-02-11: bangun {r11[0]}; tidur {r11[1]}",
        "ok": r11 == (12.0, None)})
    return _result("T18", "Kolom respirasi & backfill (D7): "
                   "migrasi aman, pemetaan ekstraksi, backfill "
                   "isi-only fetch-terakhir", "Data", checks, t)


def test_t19(_conn):
    """T19 — CRUD life_events tervalidasi (D36, Step 0.9): tambah
    memakai default preset (sakit -> kecualikan_baseline true,
    label & sumber default), validasi menolak tanggal rusak /
    bukan kalender, tipe tak dikenal, dan perasaan_pagi tanpa
    nilai atau di luar skala config 1–5; edit mengubah field &
    menolak id tak ada; hapus menghilangkan; daftar menghormati
    rentang inklusif. Bukti FAIL: setiap penolakan yang lolos atau
    default yang salah menggagalkan tes ini."""
    t = time.time()
    import life_events
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_le_")
    conn = sqlite3.connect(Path(tmp) / "history.db")
    conn.row_factory = sqlite3.Row
    cfg = _fx_semantik_cfg()

    def ditolak(fn):
        try:
            fn()
        except ValueError:
            return True
        return False

    sakit = life_events.tambah(conn, cfg, "2026-02-10", "sakit",
                               catatan="flu")
    checks.append({
        "label": "tambah sakit: default preset kecualikan=true, "
                 "label 'Sakit', sumber 'cli'",
        "expected": "kecualikan True; label Sakit; sumber cli; "
                    "id > 0",
        "actual": (f"kecualikan {sakit['kecualikan_baseline']}; "
                   f"label {sakit['label']}; sumber {sakit['sumber']}; "
                   f"id {sakit['id']}"),
        "ok": sakit["kecualikan_baseline"] is True
        and sakit["label"] == "Sakit" and sakit["sumber"] == "cli"
        and sakit["id"] > 0})
    jalan = life_events.tambah(conn, cfg, "2026-02-11", "perjalanan")
    checks.append({
        "label": "tambah perjalanan: default kecualikan=false",
        "expected": "kecualikan False",
        "actual": f"kecualikan {jalan['kecualikan_baseline']}",
        "ok": jalan["kecualikan_baseline"] is False})
    rasa = life_events.tambah(conn, cfg, "2026-02-12", "perasaan_pagi",
                              nilai_angka=3)
    checks.append({
        "label": "tambah perasaan_pagi nilai 3 (dalam skala 1–5)",
        "expected": "nilai_angka 3.0 tersimpan",
        "actual": f"nilai_angka {rasa['nilai_angka']}",
        "ok": rasa["nilai_angka"] == 3.0})
    kasus_tolak = [
        ("tanggal bukan kalender 2026-02-30",
         lambda: life_events.tambah(conn, cfg, "2026-02-30", "sakit")),
        ("format tanggal salah 10-02-2026",
         lambda: life_events.tambah(conn, cfg, "10-02-2026", "sakit")),
        ("tipe tak dikenal",
         lambda: life_events.tambah(conn, cfg, "2026-02-10", "ngawur")),
        ("perasaan_pagi nilai 6 di luar skala",
         lambda: life_events.tambah(conn, cfg, "2026-02-12",
                                    "perasaan_pagi", nilai_angka=6)),
        ("perasaan_pagi tanpa nilai",
         lambda: life_events.tambah(conn, cfg, "2026-02-12",
                                    "perasaan_pagi")),
        ("edit id tidak ada",
         lambda: life_events.edit(conn, cfg, 99999, label="x")),
    ]
    gagal = [nama for nama, fn in kasus_tolak if not ditolak(fn)]
    checks.append({
        "label": "validasi menolak 6 masukan tidak sah",
        "expected": "semua ditolak (ValueError)",
        "actual": "semua ditolak" if not gagal
                  else "lolos: " + ", ".join(gagal),
        "ok": not gagal})
    diubah = life_events.edit(conn, cfg, sakit["id"],
                              label="Sakit (flu)")
    checks.append({
        "label": "edit label entri sakit",
        "expected": "label 'Sakit (flu)'; tanggal tetap 2026-02-10",
        "actual": (f"label {diubah['label']}; tanggal "
                   f"{diubah['tanggal']}"),
        "ok": diubah["label"] == "Sakit (flu)"
        and diubah["tanggal"] == "2026-02-10"})
    semua = life_events.daftar(conn, "2026-02-01", "2026-02-28")
    sempit = life_events.daftar(conn, "2026-02-11", "2026-02-11")
    checks.append({
        "label": "daftar rentang inklusif: Februari 3 entri; "
                 "satu hari tepat 1 entri",
        "expected": "3 entri; 1 entri (perjalanan)",
        "actual": (f"{len(semua)} entri; {len(sempit)} entri"
                   + (f" ({sempit[0]['tipe_event']})" if sempit
                      else "")),
        "ok": len(semua) == 3 and len(sempit) == 1
        and sempit[0]["tipe_event"] == "perjalanan"})
    terhapus = life_events.hapus(conn, jalan["id"])
    sisa = life_events.daftar(conn)
    checks.append({
        "label": "hapus menghilangkan entri; hapus ulang False",
        "expected": "terhapus True; sisa 2; hapus ulang False",
        "actual": (f"terhapus {terhapus}; sisa {len(sisa)}; hapus "
                   f"ulang {life_events.hapus(conn, jalan['id'])}"),
        "ok": terhapus is True and len(sisa) == 2
        and life_events.hapus(conn, jalan["id"]) is False})
    conn.close()
    return _result("T19", "CRUD life_events tervalidasi (D36): "
                   "default preset, skala perasaan_pagi, edit, "
                   "hapus, daftar rentang", "Data", checks, t)


def test_t20(_conn):
    """T20 — Pengecualian baseline oleh life_events (D36, Step 0.9):
    pola T13 + satu tanggal STANDAR+FINAL bernilai HRV ekstrem 200
    di dalam jendela. Kontrol tanpa entri: tanggal itu IKUT
    terhitung (n 21). Entri sakit (kecualikan_baseline=1) pada
    tanggal yang sama: tanggal dikecualikan — baseline & n sama
    persis dengan himpunan bersih (70, n 20). Entri ber-flag 0:
    tetap terhitung (n 21). Bukti FAIL: pengecualian yang bocor
    atau terlalu agresif mengubah n/baseline fixture."""
    t = time.time()
    import baselines
    import life_events
    checks = []
    cfg = _fx_semantik_cfg()
    ekstra = [{"date": "2026-02-25", "siang": "STANDAR",
               "final": "FINAL", "hrv": 200, "rhr": 50,
               "sleep_s": 25200, "stres": 30}]

    def hitung(dengan_entri):
        conn = _fx_baseline_conn(_fx_window_rows(
            20, [60, 65, 70, 75, 80], extra=ekstra))
        try:
            if dengan_entri is not None:
                life_events.tambah(
                    conn, cfg, "2026-02-25", "sakit",
                    kecualikan_baseline=dengan_entri)
            baselines.compute_and_store(
                conn, date(2026, 3, 1), _fx_baseline_cfg())
            return _derived_row(conn, "2026-03-01", "hrv")
        finally:
            conn.close()

    kontrol = hitung(None)
    checks.append({
        "label": "kontrol tanpa entri: tanggal ekstrem ikut "
                 "terhitung",
        "expected": "n 21",
        "actual": f"n {kontrol['n'] if kontrol else 'hilang'}",
        "ok": bool(kontrol) and kontrol["n"] == 21})
    kec = hitung(True)
    checks.append({
        "label": "entri sakit kecualikan=1: tanggal ekstrem "
                 "dikecualikan dari jendela",
        "expected": "baseline 70; n 20 (sama dengan himpunan bersih)",
        "actual": (f"baseline {kec['baseline']}; n {kec['n']}"
                   if kec else "baris hilang"),
        "ok": bool(kec) and _approx(kec["baseline"], 70.0)
        and kec["n"] == 20})
    nol = hitung(False)
    checks.append({
        "label": "entri ber-flag 0: tanggal tetap terhitung",
        "expected": "n 21",
        "actual": f"n {nol['n'] if nol else 'hilang'}",
        "ok": bool(nol) and nol["n"] == 21})
    return _result("T20", "Pengecualian baseline (D36): tanggal "
                   "sakit kecualikan_baseline=1 keluar dari jendela "
                   "28 hari; kontrol & flag 0 tetap terhitung",
                   "Data", checks, t)


def test_t21(_conn):
    """T21 — Blok lifeEvents snapshot (D36, Step 0.9): emisi
    build_life_events_block atas DB fixture — events hanya 30 hari
    kalender terakhir sampai target (inklusif), tanggalDikecualikan
    hanya tanggal ber-flag di dalam jendela baseline target (28
    hari sebelum target), dan DB tanpa tabel life_events
    menghasilkan blok kosong tanpa error. Bukti FAIL: jendela yang
    bergeser satu hari mengubah kedua daftar persis ini."""
    t = time.time()
    import build_snapshot
    import life_events
    checks = []
    cfg = _fx_semantik_cfg()
    tmp = tempfile.mkdtemp(prefix="fx_leblock_")
    db_path = Path(tmp) / "history.db"
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    life_events.tambah(conn, cfg, "2026-11-30", "catatan_bebas",
                       catatan="hari target")
    life_events.tambah(conn, cfg, "2026-11-20", "sakit")
    life_events.tambah(conn, cfg, "2026-11-05", "perjalanan")
    life_events.tambah(conn, cfg, "2026-10-15", "sakit")
    conn.close()
    old_home = build_snapshot.GARMIN_HOME
    try:
        build_snapshot.GARMIN_HOME = Path(tmp)
        block = build_snapshot.build_life_events_block(
            "2026-11-30", cfg)
    finally:
        build_snapshot.GARMIN_HOME = old_home
    tanggal_events = [e["tanggal"] for e in block["events"]]
    checks.append({
        "label": "events: 30 hari terakhir inklusif target "
                 "(2026-10-15 gugur)",
        "expected": "['2026-11-05', '2026-11-20', '2026-11-30']",
        "actual": str(tanggal_events),
        "ok": tanggal_events == ["2026-11-05", "2026-11-20",
                                 "2026-11-30"]})
    checks.append({
        "label": "tanggalDikecualikan: hanya sakit 2026-11-20 di "
                 "jendela baseline (sakit 2026-10-15 di luar)",
        "expected": "['2026-11-20']",
        "actual": str(block["tanggalDikecualikan"]),
        "ok": block["tanggalDikecualikan"] == ["2026-11-20"]})
    ev_sakit = [e for e in block["events"]
                if e["tanggal"] == "2026-11-20"][0]
    checks.append({
        "label": "bentuk entri events: tipe/label/kecualikanBaseline "
                 "bool",
        "expected": "tipe sakit; label Sakit; kecualikan True",
        "actual": (f"tipe {ev_sakit['tipe']}; label "
                   f"{ev_sakit['label']}; kecualikan "
                   f"{ev_sakit['kecualikanBaseline']}"),
        "ok": ev_sakit["tipe"] == "sakit"
        and ev_sakit["label"] == "Sakit"
        and ev_sakit["kecualikanBaseline"] is True})
    tmp2 = tempfile.mkdtemp(prefix="fx_leblock2_")
    sqlite3.connect(Path(tmp2) / "history.db").close()
    try:
        build_snapshot.GARMIN_HOME = Path(tmp2)
        kosong = build_snapshot.build_life_events_block(
            "2026-11-30", cfg)
    finally:
        build_snapshot.GARMIN_HOME = old_home
    checks.append({
        "label": "DB tanpa tabel life_events: blok kosong, "
                 "tanpa error",
        "expected": "events []; tanggalDikecualikan []",
        "actual": (f"events {kosong['events']}; tanggalDikecualikan "
                   f"{kosong['tanggalDikecualikan']}"),
        "ok": kosong == {"events": [], "tanggalDikecualikan": []}})
    return _result("T21", "Blok lifeEvents snapshot (D36): events "
                   "30 hari + tanggalDikecualikan jendela baseline, "
                   "toleran DB lama", "Data", checks, t)


def _fx_strain_db(activities, derived_rows):
    """(tmpdir, conn) fixture Step 0.9b: activities + derived_daily
    + daily minimal untuk strain_recovery.compute_block.

    activities: (start_local, duration_s, avg_hr, max_hr);
    derived_rows: (date, metric, nilai, z_score)."""
    import baselines
    tmp = tempfile.mkdtemp(prefix="fx_strain_")
    path = Path(tmp) / "history.db"
    conn = sqlite3.connect(path)
    conn.execute(
        "CREATE TABLE activities (id INTEGER PRIMARY KEY,"
        " name TEXT, type TEXT, start_local TEXT,"
        " duration_seconds REAL, avg_hr REAL, max_hr REAL,"
        " deleted_in_garmin INTEGER DEFAULT 0)")
    conn.executemany(
        "INSERT INTO activities (name, type, start_local,"
        " duration_seconds, avg_hr, max_hr) VALUES"
        " ('Lari Fixture', 'running', ?, ?, ?, ?)", activities)
    baselines.ensure_table(conn)
    conn.executemany(
        "INSERT INTO derived_daily (date, metric, nilai, z_score,"
        " status, computed_at) VALUES (?, ?, ?, ?, 'aktif',"
        " '2026-03-01T00:00:00')", derived_rows)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " sleep_seconds INTEGER)")
    conn.commit()
    return tmp, conn
