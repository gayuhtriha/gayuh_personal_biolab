# Bagian 15 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


# ---------- Gelombang 4 Graph (D75-G..D84-G): pensiun cara lama,
# FIX-1/2/3, perbaikan audit A-02..A-37 & C-07/C-09/C-11, tes
# nilai P-T01..P-T07 dari audit platform ----------

def test_t65(_conn):
    """T65 (Gelombang 4, D75-G) — Celah cakupan pensiun T28:
    olahraga TERCATAT tidak menaikkan Beban di luar olahraga.
    Hari fixture dengan detak 110 selama 12:00-12:30 (di bawah
    ambang penjaga dugaan olahraga, di atas detak biasa 66):
    tanpa baris aktivitas, beban Siang naik; dengan aktivitas
    tercatat pada jendela itu, menit olahraga (plus penyangga
    eksklusi) dikeluarkan dan beban Siang turun di bawah hari
    normal."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    isi_tinggi = [("06:00", "11:00", 66), ("11:00", "12:00", 66),
                  ("12:00", "12:30", 110), ("12:30", "14:00", 66),
                  ("14:00", "17:30", 66)]
    hari = _fx_blo_20_normal()
    target = _fx_blo_hari_normal("2026-01-26")
    target["isi"] = isi_tinggi
    hari.append(target)
    tanpa = v2.hitung_semua(_fx_blo_db(hari), {})["hari"][
        "2026-01-26"]["blok"]["siang"]
    path2 = _fx_blo_db(hari)
    conn = sqlite3.connect(path2)
    conn.execute(
        "INSERT INTO activities (name, start_local,"
        " duration_seconds, deleted_in_garmin) VALUES"
        " ('Tenis', '2026-01-26 12:00:00', 1800, 0)")
    conn.commit()
    conn.close()
    dengan = v2.hitung_semua(path2, {})["hari"][
        "2026-01-26"]["blok"]["siang"]
    tgl_normal = _fx_blo_20_normal()[-1]["date"]
    normal = v2.hitung_semua(_fx_blo_db(_fx_blo_20_normal()), {})[
        "hari"][tgl_normal]["blok"]["siang"]
    checks.append({
        "label": "tanpa aktivitas tercatat: beban Siang naik "
                 "karena detak 110 (kontrol positif)",
        "expected": f"beban > normal ({normal['beban']})",
        "actual": f"beban {tanpa['beban']} vs normal "
                  f"{normal['beban']}",
        "ok": tanpa["beban"] > normal["beban"]})
    checks.append({
        "label": "dengan aktivitas tercatat 12:00-12:30: menit "
                 "eksklusi >= 60 dan beban Siang turun di bawah "
                 "hari normal",
        "expected": "menitEksklusi >= 60; beban < normal",
        "actual": (f"eksklusi {dengan.get('menitEksklusi')}; "
                   f"beban {dengan['beban']} vs normal "
                   f"{normal['beban']}"),
        "ok": (dengan.get("menitEksklusi") or 0) >= 60
        and dengan["beban"] < normal["beban"]})
    return _result("T65", "Beban luar olahraga: olahraga tercatat "
                   "dikeluarkan dari penilaian (cakupan T28, "
                   "D75-G)", "Perhitungan", checks, t)


def test_t66(_conn):
    """T66 (Gelombang 4, P-T01) — followup.decide_followup:
    matriks 7 keadaan sintetis (modul yang sebelumnya 0 tes):
    blokir persisten, data lengkap, last-sync lewat batas,
    percobaan habis, jendela berakhir, menunggu interval, dan
    perlu susulan."""
    t = time.time()
    import followup as fu
    from zoneinfo import ZoneInfo as _ZI
    jkt = _ZI("Asia/Jakarta")
    cfg = {"susulan": {"batasJamPagi": "10:00",
                       "intervalMenit": 30, "maksPercobaan": 4}}
    checks = []

    def dt(hh, mm=0):
        return datetime(2026, 2, 10, hh, mm, tzinfo=jkt)

    def keadaan(**kw):
        dasar = {"sleep_today": False, "hrv_today": False,
                 "last_sync_today": None, "attempts_today": 0,
                 "last_followup_at": None, "blocked": None}
        dasar.update(kw)
        return dasar

    kasus = [
        ("blokir persisten -> ditahan",
         keadaan(blocked={"testId": "G01", "since": "2026-02-09"}),
         dt(7), {"ditahan": True, "perlu": False}),
        ("tidur+HRV tersedia -> berhenti",
         keadaan(sleep_today=True, hrv_today=True),
         dt(7), {"berhenti": True, "perlu": False}),
        ("last-sync 10:30 lewat batas -> berhenti (TIDAK_DIPAKAI)",
         keadaan(last_sync_today=dt(10, 30)),
         dt(11), {"berhenti": True, "perlu": False}),
        ("percobaan 4/4 -> berhenti",
         keadaan(attempts_today=4),
         dt(7), {"berhenti": True, "perlu": False}),
        ("asOf 10:00 = batas -> berhenti (jendela berakhir)",
         keadaan(), dt(10), {"berhenti": True, "perlu": False}),
        ("susulan terakhir 10 menit lalu -> menunggu interval",
         keadaan(last_followup_at=dt(6, 50)),
         dt(7), {"perlu": False, "berhenti": False,
                 "ditahan": False}),
        ("data kosong pagi -> perlu susulan",
         keadaan(), dt(7), {"perlu": True, "berhenti": False}),
    ]
    for label, state, asof, harap in kasus:
        hasil = fu.decide_followup(state, asof, cfg)
        cocok = all(hasil[k] == v for k, v in harap.items())
        checks.append({
            "label": label,
            "expected": str(harap),
            "actual": str({k: hasil[k] for k in
                           ("perlu", "berhenti", "ditahan")}),
            "ok": cocok and bool(hasil["alasan"])})
    return _result("T66", "followup: matriks 7 keadaan keputusan "
                   "susulan (P-T01)", "Perhitungan", checks, t)


def test_t67(_conn):
    """T67 (Gelombang 4, P-T02 + D82-G) — Agregat bulanan
    kanonis median + nValid per metrik pada fixture tertutup:
    HRV [80, 90, null, 100] -> median 90, nValid 3, daysValid 4;
    langkah [0, 3000, 9000, null] -> stepsMedian 3000 (0 sah
    ikut dihitung). Diuji pada DUA permukaan: query_history
    _ringkasan_bulan_median dan blok snapshot
    build_monthly_aggregates_block."""
    t = time.time()
    import build_snapshot as bs
    import query_history as qh
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_w4_bulan_")
    dbp = Path(tmp) / "history.db"
    conn = sqlite3.connect(dbp)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " hrv_last_night REAL, resting_hr REAL,"
                 " sleep_seconds REAL, sleep_score INTEGER,"
                 " stress_avg REAL, respirasi_tidur REAL,"
                 " steps INTEGER)")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY"
                 " KEY, type TEXT, start_local TEXT,"
                 " distance_meters REAL,"
                 " deleted_in_garmin INTEGER DEFAULT 0)")
    conn.execute("CREATE TABLE life_events (id INTEGER PRIMARY"
                 " KEY, tanggal TEXT)")
    baris = [("2026-03-01", 80, 0), ("2026-03-02", 90, 3000),
             ("2026-03-03", None, 9000), ("2026-03-04", 100, None)]
    for d, hrv, stp in baris:
        conn.execute("INSERT INTO daily (date, hrv_last_night,"
                     " steps) VALUES (?, ?, ?)", (d, hrv, stp))
    conn.commit()
    ringkas = qh._ringkasan_bulan_median(conn, "2026-03")
    checks.append({
        "label": "query --month fixture: HRV median 90 (n 3), "
                 "langkah median 3000, daysValid 4",
        "expected": "hrv 90 n3; steps 3000; days 4",
        "actual": str(ringkas),
        "ok": ringkas["hrvMedian"] == 90
        and ringkas["nValidMetrik"]["hrv"] == 3
        and ringkas["stepsMedian"] == 3000
        and ringkas["nValidMetrik"]["langkah"] == 3
        and ringkas["daysValid"] == 4})
    conn.close()
    lama = bs.GARMIN_HOME
    try:
        bs.GARMIN_HOME = Path(tmp)
        blok = {m["month"]: m
                for m in bs.build_monthly_aggregates_block({})}
    finally:
        bs.GARMIN_HOME = lama
    mar = blok.get("2026-03") or {}
    checks.append({
        "label": "blok snapshot fixture: stepsMedian 3000 + "
                 "nValidMetrik hrv 3/langkah 3 + hrvMedian 90",
        "expected": "steps 3000; nValid {hrv 3, langkah 3}; "
                    "hrv 90",
        "actual": str({k: mar.get(k) for k in
                       ("stepsMedian", "hrvMedian",
                        "nValidMetrik")}),
        "ok": mar.get("stepsMedian") == 3000
        and mar.get("hrvMedian") == 90
        and (mar.get("nValidMetrik") or {}).get("hrv") == 3
        and (mar.get("nValidMetrik") or {}).get("langkah") == 3})
    return _result("T67", "Agregat bulanan median + nValid per "
                   "metrik (P-T02, D82-G)", "Perhitungan",
                   checks, t)


def test_t68(_conn):
    """T68 (Gelombang 4, P-T03) — banding_periode mengembalikan
    median + n yang konsisten: deret sebelum [60..65] dan
    sesudah [80..85] -> median 72,5/82,5 dengan n 6/6."""
    t = time.time()
    import query_history as qh
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_w4_banding_")
    dbp = str(Path(tmp) / "history.db")
    conn = sqlite3.connect(dbp)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " steps INTEGER, resting_hr INTEGER,"
                 " hrv_last_night REAL, sleep_seconds REAL,"
                 " sleep_score INTEGER, stress_avg REAL,"
                 " bb_max INTEGER, respirasi_tidur REAL)")
    for i in range(6):
        conn.execute("INSERT INTO daily (date, hrv_last_night)"
                     " VALUES (?, ?)",
                     (f"2026-11-{10 + i:02d}", 70 + i))
        conn.execute("INSERT INTO daily (date, hrv_last_night)"
                     " VALUES (?, ?)",
                     (f"2026-11-{16 + i:02d}", 80 + i))
    conn.commit()
    conn.close()
    band = qh.banding_periode("hrv", "2026-11-16", db_path=dbp)
    checks.append({
        "label": "sebelum n=6 median 72,5; sesudah n=6 median "
                 "82,5",
        "expected": "{6, 72.5} / {6, 82.5}",
        "actual": str(band),
        "ok": band["sebelum"] == {"n": 6, "median": 72.5}
        and band["sesudah"] == {"n": 6, "median": 82.5}})
    return _result("T68", "banding_periode median + n konsisten "
                   "(P-T03)", "Perhitungan", checks, t)


def test_t69(_conn):
    """T69 (Gelombang 4, P-T04 + C-09) — CLI query_history
    --range memakai MEDIAN (bukan rata-rata): fixture HRV
    [80, 90, null, 100] pada rentang -> median 90, daysWithData
    3, tanpa field 'avg'. Dijalankan in-process dengan
    GARMIN_HOME diarahkan ke fixture."""
    t = time.time()
    import io
    import contextlib
    import history_store as hs
    import query_history as qh
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_w4_range_")
    dbp = Path(tmp) / "history.db"
    conn = sqlite3.connect(dbp)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " hrv_last_night REAL, steps INTEGER)")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY"
                 " KEY, start_local TEXT)")
    for d, v in (("2026-03-01", 80), ("2026-03-02", 90),
                 ("2026-03-03", None), ("2026-03-04", 100)):
        conn.execute("INSERT INTO daily VALUES (?, ?, ?)",
                     (d, v, 1000))
    conn.commit()
    conn.close()
    lama_home, lama_argv = hs.GARMIN_HOME, sys.argv
    buf = io.StringIO()
    try:
        hs.GARMIN_HOME = Path(tmp)
        sys.argv = ["query_history.py", "--range", "2026-03-01",
                    "2026-03-31", "--metric", "hrv"]
        with contextlib.redirect_stdout(buf):
            qh.main()
    finally:
        hs.GARMIN_HOME, sys.argv = lama_home, lama_argv
    out = json.loads(buf.getvalue())
    checks.append({
        "label": "CLI --range: median 90, daysWithData 3, tanpa "
                 "'avg'",
        "expected": "median 90; n 3; avg absen",
        "actual": str({k: out.get(k) for k in
                       ("median", "daysWithData", "avg")}),
        "ok": out.get("median") == 90
        and out.get("daysWithData") == 3
        and "avg" not in out})
    return _result("T69", "CLI --range memakai median + n "
                   "(P-T04, C-09)", "Perhitungan", checks, t)


def test_t70(_conn):
    """T70 (Gelombang 4, P-T05) — Zona HR olahraga berbobot
    WAKTU: sampel rapat di zona rendah tidak mengalahkan durasi
    panjang di zona tinggi. Fixture: 2 sampel HR 100 berjarak
    10 detik + 2 sampel HR 180 membentang 180 detik (hrMaks 200)
    -> z1 5%, z5 95% (hitung jumlah sampel akan memberi 50/50)."""
    t = time.time()
    import sports_summary as ss
    checks = []
    payload = {
        "metricDescriptors": [
            {"key": "directHeartRate", "metricsIndex": 0},
            {"key": "directTimestamp", "metricsIndex": 1}],
        "activityDetailMetrics": [
            {"metrics": [100, 0]}, {"metrics": [100, 10000]},
            {"metrics": [180, 20000]}, {"metrics": [180, 200000]}]}
    zona = ss.hr_zones_from_payload(payload, 200)
    checks.append({
        "label": "zona berbobot waktu: z1 5, z5 95, jumlah 100",
        "expected": "{z1 5, z2 0, z3 0, z4 0, z5 95}",
        "actual": str(zona),
        "ok": zona == {"z1": 5, "z2": 0, "z3": 0, "z4": 0,
                       "z5": 95}
        and sum(zona.values()) == 100})
    return _result("T70", "Zona HR olahraga berbobot waktu "
                   "(P-T05)", "Perhitungan", checks, t)


def test_t71(_conn):
    """T71 (Gelombang 4, P-T06 + A-32) — Fallback atAGlance
    memakai _pilih_nilai yang sama dengan konstruksi snapshot:
    nilai 0 yang sah TIDAK tertimpa cadangan; None tertimpa."""
    t = time.time()
    import build_snapshot as bs
    checks = []
    hasil = (bs._pilih_nilai(0, 99), bs._pilih_nilai(0.0, 5),
             bs._pilih_nilai(None, 99), bs._pilih_nilai(7, 99))
    checks.append({
        "label": "_pilih_nilai: 0->0, 0.0->0.0, None->99, 7->7",
        "expected": "(0, 0.0, 99, 7)",
        "actual": str(hasil),
        "ok": hasil == (0, 0.0, 99, 7)})
    return _result("T71", "Fallback atAGlance menjaga nilai 0 "
                   "sah (P-T06, A-32)", "Perhitungan", checks, t)


def test_t72(_conn):
    """T72 (Gelombang 4, P-T07) — Aturan penyeimbang wawasan:
    fixture HRV baik (z 1,5) + Body Battery terakhir 5 + tidur
    semalam 4,45 jam -> item pemulihan diturunkan ke tingkat
    'perhatian' dengan angka kunci yang menyebut BB & tidur."""
    t = time.time()
    import insight_engine as ie
    checks = []
    s = _fx_wave2_snap()
    s["baselines"]["metrik"]["hrv"]["zScore"] = 1.5
    f04 = s["fiturGelombang1"]["f04TransparansiBodyBattery"]
    f04["bodyBattery"]["nilai"]["terakhir"] = 5
    f04["bodyBattery"]["komponenMentah"]["tidurJam"] = 4.45
    it = _w2_item(ie.compute_block(s, {}), "pemulihan-hrv")
    checks.append({
        "label": "HRV baik + BB 5 + tidur 4,45 -> perhatian",
        "expected": "perhatian; bb 5; tidur 4.45",
        "actual": (f"{it['tingkat'] if it else None}; "
                   f"{it['angkaKunci'] if it else None}"),
        "ok": it is not None and it["tingkat"] == "perhatian"
        and it["angkaKunci"]["bodyBatteryTerakhir"] == 5
        and it["angkaKunci"]["tidurSemalamJam"] == 4.45})
    return _result("T72", "Penyeimbang wawasan: HRV baik + BB/"
                   "tidur tertinggal -> perhatian (P-T07)",
                   "Perhitungan", checks, t)


def test_t73(_conn):
    """T73 (Gelombang 4, D77-G/D78-G) — FIX-1 & FIX-2:
    (a) fixture F01 tidak aktif dengan 1 sinyal buruk -> item
    deviasi tingkat 'sedang dipantau' dan ringkasan menyebut
    '1 dari'; (b) fixture F01 dengan sinyal kalibrasi -> tingkat
    bukan 'baik'; (c) live 62 hari: tidak ada hari berlabel
    'baik' yang punya sinyal buruk/kalibrasi (salah fakta
    cara lama 18 -> 0); (d) hutang_tidur_saldo membeku pada
    malam tanpa data [2, 2, 3]; (e) live F03: rentang memuat
    nilai model (bawah <= model <= atas) dan lebar > 0."""
    t = time.time()
    import insight_engine as ie
    import wave1_features as w
    checks = []
    s = _fx_wave2_snap()
    f01 = s["fiturGelombang1"]["f01DeviasiMultiSinyal"]
    f01["jumlahSinyalBuruk"] = 1
    f01["sinyal"]["rhr"]["menyimpangBuruk"] = True
    it = _w2_item(ie.compute_block(s, {}), "deviasi-kebiasaan")
    checks.append({
        "label": "fixture 1 sinyal buruk belum menetap: tingkat "
                 "'sedang dipantau', ringkasan '1 dari'",
        "expected": "sedang dipantau; '1 dari 2 sinyal'",
        "actual": (f"{it['tingkat'] if it else None}; "
                   f"{it['ringkasan'][:60] if it else None}"),
        "ok": it is not None
        and it["tingkat"] == "sedang dipantau"
        and "1 dari" in it["ringkasan"]})
    s2 = _fx_wave2_snap()
    f01b = s2["fiturGelombang1"]["f01DeviasiMultiSinyal"]
    f01b["sinyal"]["rhr"]["kalibrasi"] = True
    it2 = _w2_item(ie.compute_block(s2, {}), "deviasi-kebiasaan")
    checks.append({
        "label": "fixture sinyal kalibrasi: tingkat BUKAN 'baik'",
        "expected": "perhatian",
        "actual": it2["tingkat"] if it2 else None,
        "ok": it2 is not None and it2["tingkat"] == "perhatian"})
    conn = connect()
    try:
        cfg_live = json.loads(
            (GARMIN_HOME / "config.json").read_text(
                encoding="utf-8"))
        tanggal = [r[0] for r in conn.execute(
            "SELECT date FROM daily ORDER BY date")]
        salah = 0
        for d in tanggal:
            blk = w.compute_block(conn, cfg_live, d)
            item = ie._item_deviasi(blk)
            f = blk["f01DeviasiMultiSinyal"]
            if item and item["tingkat"] == "baik" and (
                    (f["jumlahSinyalBuruk"] or 0) >= 1
                    or any(x.get("kalibrasi")
                           for x in f["sinyal"].values())):
                salah += 1
        f03 = w.compute_block(
            conn, cfg_live, tanggal[-1])[
                "f03HutangTidurPeluruhan"]
    finally:
        conn.close()
    checks.append({
        "label": "live 62 hari: hari 'baik' yang salah fakta",
        "expected": "0",
        "actual": str(salah),
        "ok": salah == 0 and len(tanggal) >= 60})
    saldo, riw = w.hutang_tidur_saldo(
        [("2026-02-01", 6.0), ("2026-02-02", None),
         ("2026-02-03", 6.0)], 8, 1)
    hist = [r["hutangJam"] for r in riw]
    checks.append({
        "label": "saldo membeku pada malam tanpa data: "
                 "[2, 2, 3] + tanda tanpaData",
        "expected": "[2.0, 2.0, 3.0]; tanpaData True",
        "actual": f"{hist}; {riw[1].get('tanpaData')}",
        "ok": hist == [2.0, 2.0, 3.0]
        and riw[1].get("tanpaData") is True and saldo == 3.0})
    r = f03["rentangHutangJam"]
    checks.append({
        "label": "live F03: rentang jujur memuat nilai model",
        "expected": "bawah <= hutangJam <= atas; atas > bawah",
        "actual": (f"bawah {r['bawahJam']}, model "
                   f"{f03['hutangJam']}, atas {r['atasJam']}"),
        "ok": r["bawahJam"] <= f03["hutangJam"] <= r["atasJam"]
        and r["atasJam"] > r["bawahJam"]
        and "rentang" in f03["hutangTeks"]})
    return _result("T73", "FIX-1 kalimat deviasi jujur + tingkat "
                   "tengah; FIX-2 rentang hutang + saldo beku "
                   "(D77-G/D78-G)", "Perhitungan", checks, t)
