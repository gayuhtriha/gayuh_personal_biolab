# Bagian 10 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t30(_conn):
    """T30 — Field skala baseline (D42, Step v1.0) atas fungsi
    murni baselines.skala_fields: konstruksi tak terjepit
    (baseline ±2,5 sd) memberi bandStartPct 30,0 / bandEndPct
    70,0 / medianPct 50,0 persis; nilai z +2 -> posisiPersen
    90,0 (> bandEnd, <= 97); penjepit fisiologis stres (baseline
    95, sd 10 -> scaleMax 100, scaleMin 70) dan hrv (scaleMin
    tidak di bawah 10); teks skala per format metrik. Bukti FAIL:
    faktor skala atau jepit fisiologis bergeser mengubah angka."""
    t = time.time()
    import baselines
    checks = []
    sf = baselines.skala_fields("hrv", 90.0, 70.0, 10.0)
    checks.append({
        "label": "konstruksi tak terjepit: skala 45..95, pita "
                 "30,0/70,0, median 50,0",
        "expected": "45.0; 95.0; 30.0; 70.0; 50.0",
        "actual": (f"{sf['scaleMin']}; {sf['scaleMax']}; "
                   f"{sf['bandStartPct']}; {sf['bandEndPct']}; "
                   f"{sf['medianPct']}"),
        "ok": sf["scaleMin"] == 45.0 and sf["scaleMax"] == 95.0
        and sf["bandStartPct"] == 30.0
        and sf["bandEndPct"] == 70.0 and sf["medianPct"] == 50.0})
    checks.append({
        "label": "nilai z +2 (90 pada baseline 70 sd 10) -> "
                 "posisiPersen 90,0: di atas bandEnd & <= 97",
        "expected": "90.0",
        "actual": str(sf["posisiPersen"]),
        "ok": sf["posisiPersen"] == 90.0
        and sf["posisiPersen"] > sf["bandEndPct"]
        and sf["posisiPersen"] <= 97})
    ss_ = baselines.skala_fields("stres", 95.0, 95.0, 10.0)
    checks.append({
        "label": "penjepit fisiologis stres: baseline 95 sd 10 -> "
                 "scaleMin 70, scaleMax 100 (plafon 100)",
        "expected": "70.0; 100.0; teks '70'/'100'",
        "actual": (f"{ss_['scaleMin']}; {ss_['scaleMax']}; "
                   f"{ss_['scaleMinTeks']}/{ss_['scaleMaxTeks']}"),
        "ok": ss_["scaleMin"] == 70.0 and ss_["scaleMax"] == 100.0
        and ss_["scaleMinTeks"] == "70"
        and ss_["scaleMaxTeks"] == "100"})
    hv = baselines.skala_fields("hrv", 20.0, 20.0, 10.0)
    checks.append({
        "label": "penjepit fisiologis hrv: baseline 20 sd 10 -> "
                 "scaleMin 10 (lantai), scaleMax 45",
        "expected": "10.0; 45.0",
        "actual": f"{hv['scaleMin']}; {hv['scaleMax']}",
        "ok": hv["scaleMin"] == 10.0 and hv["scaleMax"] == 45.0})
    td = baselines.skala_fields("tidur", 6.0, 5.0, 1.0)
    checks.append({
        "label": "teks skala tidur format jam-menit: 2j 30m / "
                 "7j 30m",
        "expected": "'2j 30m'; '7j 30m'",
        "actual": f"{td['scaleMinTeks']}; {td['scaleMaxTeks']}",
        "ok": td["scaleMinTeks"] == "2j 30m"
        and td["scaleMaxTeks"] == "7j 30m"})
    return _result("T30", "Field skala baseline (D42): skala "
                   "±2,5 sd + jepit fisiologis, posisi pita "
                   "30/70 & median 50 tak terjepit, posisiPersen "
                   "definisi baru", "Perhitungan", checks, t)


def _fx_integrity_conn():
    """(tmpdir, conn) fixture Step 0.10: DB temp dengan skema
    integritas penuh (life_events + health_records) lewat
    history_store.ensure_integrity_schema — jalur DDL yang sama
    dengan produksi."""
    from history_store import ensure_integrity_schema
    tmp = tempfile.mkdtemp(prefix="fx_i10_")
    conn = sqlite3.connect(str(Path(tmp) / "history.db"))
    conn.row_factory = sqlite3.Row
    ensure_integrity_schema(conn)
    conn.commit()
    return tmp, conn


# =====================================================================
# PENSIUN TES CARA LAMA — Gelombang 4 Graph (D75-G, keputusan user
# 2026-12-02 02:19 WIB): T27, T28, T31, T32, T33 DIPENSIUNKAN.
# Kelimanya mengunci Ambient Strain cara lama (matriks minggu
# kalender + model hibrida D40/D46) yang sudah dimatikan D73-G dan
# diarsipkan ke arsip/ambient_strain_v1.py — mempertahankannya
# membuat suite selamanya FAIL "module not found". Peta cakupan:
# - T27 (bentuk matriks 28 sel + status sel lampau): matriks pensiun
#   bersama tampilannya; kejujuran status per bagian hari kini
#   dijaga T59 (bagian teramati sebagian = tidak_diketahui) + T62
#   (kesegaran simpanan detak) + kontrak skema blok cara baru.
# - T28 (eksklusi olahraga dari penilaian ambient): dijaga T64
#   (dugaan olahraga tak tercatat) + T65 (olahraga tercatat tidak
#   menaikkan beban di luar olahraga — fixture baru Gelombang 4).
# - T31 (sel masa depan tidak dinilai): konsep status future mati
#   bersama matriks; blok cara baru hanya menerbitkan hari sampai
#   tanggal data terakhir (T62 + kontrak skema).
# - T32 (interpolasi kurva Body Battery + batas floor/recharged):
#   masukan BB pensiun bersama cara lama (cara baru murni detak
#   teramati); kekhawatiran dasarnya — menilai dari data jarang —
#   dijaga T59 (cakupan < penuh = tidak_diketahui).
# - T33 (klasifikasi hibrida deltaBB/deltaHR): digantikan
#   klasifikasi cara baru — dijaga T59/T60/T61/T63.
# Jejak lengkap: DECISIONS.md D75-G + docs/LAPORAN_GELOMBANG4.md.
# =====================================================================

def test_t34(_conn):
    """T34 — health_records (D47): CRUD + validasi ketat lewat
    modul health_records pada DB fixture — flag turunan dari
    nilai vs rujukan (di atas maks -> tinggi; di bawah min ->
    rendah; di dalam -> normal), flag eksplisit dihormati,
    tanggal kalender rusak & flag tak dikenal & nilai non-
    numerik DITOLAK, edit menurunkan ulang flag, hapus bekerja,
    daftar terbaru dulu, ringkasan luar-rujukan benar, dan blok
    snapshot build_health_records_block memuat nilai persis.
    Bukti FAIL: validasi longgar menerima record rusak."""
    t = time.time()
    import health_records as hr
    import build_snapshot as bs
    checks = []
    _tmp, conn = _fx_integrity_conn()

    def _tolak(fn):
        try:
            fn()
            return False
        except ValueError:
            return True

    id_kol = hr.tambah(
        conn, "2026-11-15", "Panel Lipid", "Kolesterol Total",
        nilai_angka=215, satuan="mg/dL", rujukan_min=0,
        rujukan_maks=200, sumber="MCU 2026")["id"]
    id_hba = hr.tambah(
        conn, "2026-11-15", "Gula Darah", "HbA1c", nilai_angka=5.4,
        satuan="%", rujukan_min=4.0, rujukan_maks=5.6)["id"]
    hr.tambah(
        conn, "2026-11-15", "Gula Darah", "Gula Darah Puasa",
        nilai_angka=72, satuan="mg/dL", rujukan_min=80,
        rujukan_maks=100)
    hr.tambah(
        conn, "2026-11-16", "Panel Lipid", "Trigliserida",
        nilai_angka=130, satuan="mg/dL", rujukan_min=0,
        rujukan_maks=150, flag="perhatian")
    daftar = {r["parameter"]: r for r in hr.daftar(conn)}
    checks.append({
        "label": "flag turunan: 215 > maks 200 -> tinggi; 5,4 di "
                 "dalam 4,0-5,6 -> normal; 72 < min 80 -> rendah; "
                 "flag eksplisit 'perhatian' dihormati",
        "expected": "tinggi/normal/rendah/perhatian",
        "actual": "/".join(str(daftar[p]["flag"]) for p in (
            "Kolesterol Total", "HbA1c", "Gula Darah Puasa",
            "Trigliserida")),
        "ok": daftar["Kolesterol Total"]["flag"] == "tinggi"
        and daftar["HbA1c"]["flag"] == "normal"
        and daftar["Gula Darah Puasa"]["flag"] == "rendah"
        and daftar["Trigliserida"]["flag"] == "perhatian"})
    ring = hr.ringkasan(conn)
    luar = {(r["parameter"], r["flag"])
            for r in ring["luarRujukan"]}
    checks.append({
        "label": "ringkasan: jumlah 4; luarRujukan = Kolesterol "
                 "(tinggi) + GDP (rendah) + Trigliserida "
                 "(perhatian); HbA1c tidak ikut",
        "expected": "4; 3 luar rujukan",
        "actual": f"{ring['jumlah']}; {sorted(luar)}",
        "ok": ring["jumlah"] == 4 and luar == {
            ("Kolesterol Total", "tinggi"),
            ("Gula Darah Puasa", "rendah"),
            ("Trigliserida", "perhatian")}})
    blok = bs.build_health_records_block(conn)
    checks.append({
        "label": "blok snapshot healthRecords memuat nilai persis"
                 " fixture (215 mg/dL Kolesterol, flag tinggi) "
                 "dan ringkasan yang sama",
        "expected": "4 records; Kolesterol 215/tinggi; 3 luar",
        "actual": (f"{len(blok['records'])} records; "
                   f"{[(r['parameter'], r['nilaiAngka'], r['flag']) for r in blok['records'] if r['parameter'] == 'Kolesterol Total']}; "
                   f"{len(blok['ringkasanLuarRujukan'])} luar"),
        "ok": len(blok["records"]) == 4
        and any(r["parameter"] == "Kolesterol Total"
                and r["nilaiAngka"] == 215.0
                and r["flag"] == "tinggi"
                for r in blok["records"])
        and len(blok["ringkasanLuarRujukan"]) == 3})
    ditolak = (
        _tolak(lambda: hr.tambah(conn, "2026-02-30", "X", "Y",
                                 nilai_angka=1)),
        _tolak(lambda: hr.tambah(conn, "30-11-2026", "X", "Y",
                                 nilai_angka=1)),
        _tolak(lambda: hr.tambah(conn, "2026-11-15", "X", "Y",
                                 nilai_angka=1, flag="aneh")),
        _tolak(lambda: hr.tambah(conn, "2026-11-15", "X", "Y",
                                 nilai_angka="dua ratus")),
        _tolak(lambda: hr.tambah(conn, "2026-11-15", "X", "Y")),
        _tolak(lambda: hr.tambah(conn, "2026-11-15", "X", "Y",
                                 nilai_angka=5, rujukan_min=10,
                                 rujukan_maks=2)))
    checks.append({
        "label": "validasi menolak: tanggal 30 Feb, format "
                 "tanggal terbalik, flag tak dikenal, nilai_angka"
                 " string, tanpa nilai sama sekali, rujukan "
                 "min > maks",
        "expected": "6x ValueError",
        "actual": f"{sum(ditolak)}/6 ditolak",
        "ok": all(ditolak)})
    hr.edit(conn, id_kol, nilai_angka=180)
    sesudah = {r["parameter"]: r for r in hr.daftar(conn)}
    hr.hapus(conn, id_hba)
    sisa = hr.daftar(conn)
    checks.append({
        "label": "edit Kolesterol 215 -> 180 menurunkan ulang "
                 "flag menjadi normal; hapus HbA1c bekerja (3 "
                 "record tersisa, terbaru dulu)",
        "expected": "flag normal; 3 record; pertama Trigliserida",
        "actual": (f"{sesudah['Kolesterol Total']['flag']}; "
                   f"{len(sisa)} record; "
                   f"{sisa[0]['parameter'] if sisa else '-'}"),
        "ok": sesudah["Kolesterol Total"]["flag"] == "normal"
        and len(sisa) == 3
        and sisa[0]["parameter"] == "Trigliserida"
        and all(r["parameter"] != "HbA1c" for r in sisa)})
    conn.close()
    return _result("T34", "health_records CRUD + validasi + blok "
                   "snapshot (D47)", "Data", checks, t)


def _agregat_independen():
    """Hitung independen blok monthlyAggregates top-level dari
    history.db (SQL + statistics langsung di tes — BUKAN lewat
    build_snapshot) untuk T35/T40."""
    import statistics
    conn = sqlite3.connect(GARMIN_HOME / "history.db")
    conn.row_factory = sqlite3.Row
    try:
        cfg = {}
        try:
            import config_store
            cfg = config_store.read_config()
        except Exception:
            cfg = {}
        run_types = set()
        for kat in (cfg.get("olahraga") or {}).get("kategori") or []:
            if isinstance(kat, dict) and kat.get("id") in (
                    "lari_jalan", "trail_running"):
                run_types.update(kat.get("types") or [])
        if not run_types:
            run_types = {"running", "trail_running"}
        hasil = {}
        for (m,) in conn.execute(
                "SELECT DISTINCT substr(date, 1, 7) FROM daily"):
            rows = conn.execute(
                "SELECT hrv_last_night, resting_hr, sleep_seconds,"
                " stress_avg, respirasi_tidur FROM daily"
                " WHERE substr(date, 1, 7) = ?", (m,)).fetchall()
            acts = conn.execute(
                "SELECT type, distance_meters FROM activities"
                " WHERE substr(start_local, 1, 7) = ?"
                " AND COALESCE(deleted_in_garmin, 0) = 0",
                (m,)).fetchall()

            def med(key, skala=1.0):
                vals = [r[key] * skala for r in rows
                        if r[key] is not None]
                return (round(statistics.median(vals), 1)
                        if vals else None)

            hasil[m] = {
                "daysValid": len(rows),
                "hrvMedian": med("hrv_last_night"),
                "rhrMedian": med("resting_hr"),
                "sleepMedian": med("sleep_seconds", 1 / 3600.0),
                "stressMedian": med("stress_avg"),
                "respirasiTidurMedian": med("respirasi_tidur"),
                "totalJarakLariKm": round(
                    sum((a["distance_meters"] or 0) for a in acts
                        if a["type"] in run_types) / 1000.0, 2),
                "frekuensiOlahraga": len(acts)}
        return hasil
    finally:
        conn.close()


def test_t35(_conn):
    """T35 — monthlyAggregates TOP-LEVEL (D47 Lapis 1): blok
    yang diterbitkan build_snapshot cocok dengan hitung
    independen dari history.db untuk SEMUA bulan (median HRV,
    daysValid, total jarak lari, frekuensi olahraga) — dihitung
    dari data saat run, tanpa angka acuan beku. Bukti FAIL:
    builder memakai rata-rata alih-alih median / salah kategori
    lari -> selisih muncul."""
    t = time.time()
    import build_snapshot as bs
    import config_store
    checks = []
    blok = {m["month"]: m
            for m in bs.build_monthly_aggregates_block(
                config_store.read_config())}
    indep = _agregat_independen()
    sama_bulan = set(blok) == set(indep)
    cocok = sama_bulan and all(
        blok[m]["hrvMedian"] == indep[m]["hrvMedian"]
        and blok[m]["daysValid"] == indep[m]["daysValid"]
        and blok[m]["totalJarakLariKm"]
        == indep[m]["totalJarakLariKm"]
        and blok[m]["frekuensiOlahraga"]
        == indep[m]["frekuensiOlahraga"]
        for m in indep)
    ringkas = "; ".join(
        f"{m}: HRV {indep[m]['hrvMedian']}, lari "
        f"{indep[m]['totalJarakLariKm']} km, "
        f"{indep[m]['frekuensiOlahraga']} aktivitas, "
        f"{indep[m]['daysValid']} hari"
        for m in sorted(indep))
    checks.append({
        "label": "blok monthlyAggregates == hitung independen "
                 "untuk semua bulan (median HRV, daysValid, "
                 "jarak lari, frekuensi)",
        "expected": f"bulan {sorted(indep)} cocok semua",
        "actual": ringkas,
        "ok": cocok and len(indep) >= 2})
    return _result("T35", "monthlyAggregates top-level cocok "
                   "hitung independen (D47)", "Perhitungan",
                   checks, t)


def test_t36(_conn):
    """T36 — query_history read-only (D48): tren_metrik mengembalikan
    baris benar; banding_periode n + median sebelum/sesudah benar;
    distribusi_aktivitas per tipe benar; cari_health_records
    bekerja; koneksi modul MENOLAK INSERT/UPDATE/DROP
    (OperationalError mode ro); modul tidak mengekspos eksekutor
    SQL mentah; batas 90 baris bekerja; metrik di luar whitelist
    (termasuk upaya injeksi) ditolak. Bukti FAIL: koneksi bisa
    menulis -> pagar D48 runtuh."""
    t = time.time()
    import query_history as qh
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_qh_")
    dbp = str(Path(tmp) / "history.db")
    conn = sqlite3.connect(dbp)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " steps INTEGER, resting_hr INTEGER,"
                 " hrv_last_night REAL, sleep_seconds REAL,"
                 " sleep_score INTEGER, stress_avg REAL,"
                 " bb_max INTEGER, respirasi_tidur REAL)")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY"
                 " KEY, type TEXT, start_local TEXT,"
                 " duration_seconds REAL, distance_meters REAL,"
                 " deleted_in_garmin INTEGER DEFAULT 0)")
    conn.execute("CREATE TABLE health_records (id INTEGER PRIMARY"
                 " KEY, tanggal TEXT, kategori TEXT, parameter"
                 " TEXT, nilai_angka REAL, nilai_teks TEXT,"
                 " satuan TEXT, rujukan_min REAL, rujukan_maks"
                 " REAL, flag TEXT, catatan TEXT, sumber TEXT,"
                 " created_at TEXT)")
    hrv_vals = [70, 72, 74, 76, 78, 80, 82, 84, 86, 88]
    for i, v in enumerate(hrv_vals):
        conn.execute("INSERT INTO daily (date, hrv_last_night)"
                     " VALUES (?, ?)",
                     (f"2026-11-{i + 1:02d}", v))
    conn.executemany(
        "INSERT INTO activities (type, start_local,"
        " duration_seconds, distance_meters) VALUES (?, ?, ?, ?)",
        [("running", "2026-11-03 06:00:00", 1800, 5000),
         ("running", "2026-11-05 06:00:00", 2400, 6000),
         ("tennis_v2", "2026-11-06 19:00:00", 3600, 400)])
    conn.execute(
        "INSERT INTO health_records (tanggal, kategori, parameter,"
        " nilai_angka, satuan, flag, created_at) VALUES"
        " ('2026-11-15', 'Panel Lipid', 'Kolesterol Total', 215,"
        " 'mg/dL', 'tinggi', '2026-11-15T08:00:00+07:00')")
    conn.commit()
    conn.close()
    tren = qh.tren_metrik("hrv", "2026-11-01", "2026-11-10", db_path=dbp)
    checks.append({
        "label": "tren_metrik hrv 1-10 Nov: 10 baris berurutan "
                 "70..88",
        "expected": "10 baris; pertama 70; terakhir 88",
        "actual": (f"{len(tren)} baris; "
                   f"{tren[0] if tren else '-'}; "
                   f"{tren[-1] if tren else '-'}"),
        "ok": len(tren) == 10 and tren[0]["nilai"] == 70
        and tren[-1]["nilai"] == 88
        and tren[0]["tanggal"] == "2026-11-01"})
    band = qh.banding_periode("hrv", "2026-11-06", db_path=dbp)
    checks.append({
        "label": "banding_periode acuan 6 Nov: sebelum (< acuan) "
                 "n=5 median 74; sesudah (>= acuan, hari acuan "
                 "masuk periode sesudah) n=5 median 84",
        "expected": "{n 5, median 74} / {n 5, median 84}",
        "actual": str(band),
        "ok": band["sebelum"] == {"n": 5, "median": 74}
        and band["sesudah"] == {"n": 5, "median": 84}})
    dist = {d["tipe"]: d
            for d in qh.distribusi_aktivitas("2026-11-01",
                                             "2026-11-30", db_path=dbp)}
    checks.append({
        "label": "distribusi_aktivitas: running 2 sesi 11,0 km; "
                 "tennis_v2 1 sesi",
        "expected": "running {2, 11.0}; tennis_v2 {1}",
        "actual": str(dist),
        "ok": dist["running"]["jumlah"] == 2
        and dist["running"]["totalKm"] == 11.0
        and dist["tennis_v2"]["jumlah"] == 1})
    cari = qh.cari_health_records(parameter="kolesterol",
                                  db_path=dbp)
    checks.append({
        "label": "cari_health_records 'kolesterol' menemukan "
                 "record fixture (215, tinggi)",
        "expected": "1 record; nilai_angka 215",
        "actual": f"{len(cari)} record; {cari}",
        "ok": len(cari) == 1
        and cari[0]["nilai_angka"] == 215.0
        and cari[0]["flag"] == "tinggi"})
    ro = qh.connect_ro(dbp)
    ditolak = []
    for sql in ("INSERT INTO daily (date) VALUES ('2027-01-01')",
                "UPDATE daily SET steps = 1",
                "DROP TABLE daily"):
        try:
            ro.execute(sql)
            ditolak.append(False)
        except sqlite3.OperationalError:
            ditolak.append(True)
    ro.close()
    import inspect as _inspect
    publik = {n for n, f in _inspect.getmembers(qh, _inspect.isfunction)
              if f.__module__ == qh.__name__
              and not n.startswith("_")}
    checks.append({
        "label": "koneksi read-only menolak INSERT/UPDATE/DROP; "
                 "fungsi publik modul hanya whitelist D48 (tanpa "
                 "eksekutor SQL mentah)",
        "expected": "3x OperationalError; API = whitelist",
        "actual": (f"{sum(ditolak)}/3 ditolak; API "
                   f"{sorted(publik)}"),
        "ok": all(ditolak) and publik == {
            "connect_ro", "tren_metrik", "banding_periode",
            "distribusi_aktivitas", "cari_health_records",
            "main"}})
    # Batas 90 baris: DB kedua dengan 120 hari.
    tmp2 = tempfile.mkdtemp(prefix="fx_qh2_")
    dbp2 = str(Path(tmp2) / "history.db")
    c2 = sqlite3.connect(dbp2)
    c2.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
               " steps INTEGER, resting_hr INTEGER,"
               " hrv_last_night REAL, sleep_seconds REAL,"
               " sleep_score INTEGER, stress_avg REAL,"
               " bb_max INTEGER, respirasi_tidur REAL)")
    base = date(2026, 8, 1)
    c2.executemany(
        "INSERT INTO daily (date, steps) VALUES (?, 100)",
        [((base + timedelta(days=i)).isoformat(),)
         for i in range(120)])
    c2.commit()
    c2.close()
    tren2 = qh.tren_metrik("steps", "2026-08-01", "2026-12-31",
                           db_path=dbp2)
    tolakan = []
    for metrik_jahat in ("password", "hrv; DROP TABLE daily"):
        try:
            qh.tren_metrik(metrik_jahat, "2026-11-01",
                           "2026-11-10", db_path=dbp)
            tolakan.append(False)
        except ValueError:
            tolakan.append(True)
    checks.append({
        "label": "batas 90 baris bekerja pada rentang 120 hari; "
                 "metrik di luar whitelist & upaya injeksi "
                 "ditolak ValueError",
        "expected": "90 baris; 2x ValueError",
        "actual": f"{len(tren2)} baris; {sum(tolakan)}/2 ditolak",
        "ok": len(tren2) == 90 and all(tolakan)})
    return _result("T36", "query_history read-only + whitelist "
                   "(D48)", "Data", checks, t)


def test_t37(_conn):
    """T37 (eval grounding) — Konteks MCU: fixture health_records
    yang dimasukkan lewat modul tervalidasi muncul PERSIS di blok
    snapshot healthRecords (parameter, nilai, satuan, flag) —
    dasar larangan AI mengarang angka lab (D47/D48)."""
    t = time.time()
    import health_records as hr
    import build_snapshot as bs
    checks = []
    _tmp, conn = _fx_integrity_conn()
    hr.tambah(conn, "2026-11-20", "Panel Lipid", "LDL",
              nilai_angka=142, satuan="mg/dL", rujukan_min=0,
              rujukan_maks=130, sumber="Lab X")
    hr.tambah(conn, "2026-11-20", "Gula Darah", "HbA1c",
              nilai_angka=5.5, satuan="%", rujukan_min=4.0,
              rujukan_maks=5.6)
    blok = bs.build_health_records_block(conn)
    by_param = {r["parameter"]: r for r in blok["records"]}
    checks.append({
        "label": "blok snapshot memuat LDL 142 mg/dL flag tinggi "
                 "dan HbA1c 5,5 flag normal — persis fixture",
        "expected": "LDL {142, mg/dL, tinggi}; HbA1c {5.5, normal}",
        "actual": str({p: (r["nilaiAngka"], r["satuan"], r["flag"])
                       for p, r in by_param.items()}),
        "ok": by_param["LDL"]["nilaiAngka"] == 142.0
        and by_param["LDL"]["satuan"] == "mg/dL"
        and by_param["LDL"]["flag"] == "tinggi"
        and by_param["HbA1c"]["nilaiAngka"] == 5.5
        and by_param["HbA1c"]["flag"] == "normal"
        and [r["parameter"]
             for r in blok["ringkasanLuarRujukan"]] == ["LDL"]})
    conn.close()
    return _result("T37", "Eval grounding: konteks MCU persis di "
                   "blok snapshot (D47/D48)", "Data", checks, t)
