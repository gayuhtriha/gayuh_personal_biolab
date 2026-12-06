# Bagian 06 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# WP-7 (D177-G) lanjutan bagian 05: tes FP-02 (H24..H27) dan
# FP-03 (H28..H35), pendaftaran REGISTRI, dan penjaga __main__
# yang dipindah ke berkas bagian TERAKHIR (di bagian 04 penjaga
# itu menembak sebelum bagian sesudahnya termuat).

def test_h24():
    t = time.time()
    import plugins.olahraga_intermiten as m
    conn = _db_intermiten_kosong()
    conn.execute("INSERT INTO activities VALUES (1, 'Jalan pagi',"
                 " 'walking', '2026-01-05 06:00:00', 3600, 90,"
                 " 110, 0)")
    blok = m.PLUGIN.compute(conn=conn, cfg={},
                            target_iso="2026-01-05")
    harap = {"status": "kalibrasi_data", "terkumpul": 0,
             "syaratMinimum": 1, "data": None}
    checks = [_cek("tanpa sesi relevan -> kalibrasi persis",
                   harap, blok, blok == harap)]
    return _hasil("H24", "FP-02 SYNTHETIC_FIXTURE: jalan pagi "
                  "bukan sesi sasaran -> kalibrasi_data",
                  checks, t)


def test_h25():
    t = time.time()
    import plugins.olahraga_intermiten as m
    conn = _db_intermiten_kosong()
    conn.execute("INSERT INTO activities VALUES (1, 'Lari sore',"
                 " 'running', '2026-01-05 16:00:00', 7200, 140,"
                 " 160, 0)")  # berakhir 18:00 -> relevan
    conn.execute("INSERT INTO activities VALUES (2, 'Tenis pagi',"
                 " 'tennis_v2', '2026-01-05 08:00:00', 3600,"
                 " 120, 170, 0)")  # raket -> relevan
    conn.execute("INSERT INTO activities VALUES (3, 'Jalan pagi',"
                 " 'walking', '2026-01-05 06:00:00', 3600, 90,"
                 " 110, 0)")  # bukan sasaran
    blok = m.PLUGIN.compute(conn=conn, cfg={},
                            target_iso="2026-01-05")
    checks = [
        _cek("status aktif", "aktif", blok.get("status"),
             blok.get("status") == "aktif"),
        _cek("2 sesi relevan dari 3", 2,
             blok["data"]["ringkasanJendela"]
             ["jumlahSemuaSesiRelevan"],
             blok["data"]["ringkasanJendela"]
             ["jumlahSemuaSesiRelevan"] == 2),
    ]
    return _hasil("H25", "FP-02 SYNTHETIC_FIXTURE: relevansi sesi "
                  "(raket ATAU berakhir >= 17:00)", checks, t)


def test_h26():
    t = time.time()
    import plugins.olahraga_intermiten as m
    base, sd = m.baseline_dari_median_malam([50, 52, 54, 60])
    checks = [
        _cek("median baseline 53", 53.0, base, base == 53.0),
        _cek("sd robust 2,9652", 2.9652, round(sd, 4),
             round(sd, 4) == 2.9652),
        _cek("daftar kosong -> None", (None, None),
             m.baseline_dari_median_malam([]),
             m.baseline_dari_median_malam([]) == (None, None)),
    ]
    return _hasil("H26", "FP-02 SYNTHETIC_FIXTURE: baseline malam "
                  "median + sd robust (MAD x 1,4826)", checks, t)


def test_h27():
    t = time.time()
    import json as _json5
    import tempfile as _tf5
    from pathlib import Path as _P5
    import plugins.olahraga_intermiten as m
    tmp = _P5(_tf5.mkdtemp(prefix="fp02-fixture-"))
    hist = _sq5.connect(tmp / "history.db")
    hist.execute("CREATE TABLE daily (date TEXT, "
                 "sleep_start_local TEXT, sleep_end_local TEXT)")
    hist.execute("CREATE TABLE activities (id INTEGER, name TEXT,"
                 " type TEXT, start_local TEXT,"
                 " duration_seconds REAL, avg_hr REAL,"
                 " max_hr REAL, deleted_in_garmin INTEGER)")
    seri = _sq5.connect(tmp / "series.db")
    seri.execute("CREATE TABLE hr_series (date TEXT,"
                 " epoch_ms INTEGER, bpm INTEGER,"
                 " PRIMARY KEY (date, epoch_ms))")
    seri.execute("CREATE TABLE activity_series ("
                 "activity_id INTEGER PRIMARY KEY, series_json"
                 " TEXT, jumlah_titik INTEGER, sumber TEXT,"
                 " diperbarui_pada TEXT)")
    seri.execute("CREATE TABLE bb_series (date TEXT,"
                 " epoch_ms INTEGER, level INTEGER,"
                 " PRIMARY KEY (date, epoch_ms))")
    seri.execute("CREATE TABLE hr_unreadable (date TEXT,"
                 " epoch_ms INTEGER, PRIMARY KEY (date, epoch_ms))")
    from zoneinfo import ZoneInfo as _ZI5
    jkt = _ZI5("Asia/Jakarta")
    for i in range(10):  # 10 malam 1-10 Des, tidur 00:00-06:00
        d = _date5(2026, 12, 1) + _td5(days=i)
        hist.execute("INSERT INTO daily VALUES (?, ?, ?)",
                     (d.isoformat(), f"{d}T00:00:00+07:00",
                      f"{d}T06:00:00+07:00"))
        for k in range(37):  # titik tiap 10 menit, 50 bpm
            dt = _dt5(d.year, d.month, d.day, 0, 0,
                      tzinfo=jkt) + _td5(minutes=10 * k)
            seri.execute("INSERT INTO hr_series VALUES (?, ?, ?)",
                         (d.isoformat(),
                          int(dt.timestamp() * 1000), 50))
    # Malam sesudah sesi: 100 bpm s.d. 23:00, lalu 49 menetap.
    d = _date5(2026, 12, 10)
    for k in range(73):  # 20:00 s.d. 08:00 tiap 10 menit
        dt = _dt5(d.year, d.month, d.day, 20, 0,
                  tzinfo=jkt) + _td5(minutes=10 * k)
        bpm = 49 if dt.hour >= 23 or dt.day == 11 else 100
        seri.execute("INSERT OR IGNORE INTO hr_series VALUES"
                     " (?, ?, ?)", (dt.date().isoformat(),
                                    int(dt.timestamp() * 1000),
                                    bpm))
    hist.execute("INSERT INTO activities VALUES (99, 'Tenis',"
                 " 'tennis_v2', '2026-12-10 19:00:00', 3600,"
                 " 130, 180, 0)")
    seri.execute("INSERT INTO activity_series VALUES (99, ?, 4,"
                 " 'fixture', '2026-12-10')",
                 (_json5.dumps([{"hr": 100}, {"hr": 170},
                                {"hr": 180}, {"hr": 120}]),))
    hist.commit()
    seri.commit()
    seri.close()
    blok = m.PLUGIN.compute(conn=hist, cfg={"pribadi": {
        "hrMaks": 195}}, target_iso="2026-12-10")
    hist.close()
    d = blok.get("data") or {}
    st = d.get("sesiTerakhir") or {}
    checks = [
        _cek("status aktif (ATTACH series.db fixture)", "aktif",
             blok.get("status"), blok.get("status") == "aktif"),
        _cek("1 episode lonjakan", 1, st.get("lonjakanEpisode"),
             st.get("lonjakanEpisode") == 1),
        _cek("lag pendinginan 3,0 jam", 3.0,
             st.get("lagPendinginanJam"),
             st.get("lagPendinginanJam") == 3.0),
        _cek("perhatian pantau (sesi baru)", "pantau",
             blok.get("attentionLevel"),
             blok.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H27", "FP-02 SYNTHETIC_FIXTURE: ujung-ke-ujung "
                  "ATTACH series.db + lag dari seri malam",
                  checks, t)


# ---------------- FP-03 termal/AQI (H28..H35) ----------------

def _db_termal():
    conn = _sq5.connect(":memory:")
    conn.execute("CREATE TABLE activities (id INTEGER, name TEXT,"
                 " type TEXT, start_local TEXT,"
                 " duration_seconds REAL, distance_meters REAL,"
                 " avg_hr REAL, avg_speed_mps REAL,"
                 " deleted_in_garmin INTEGER)")
    return conn


def _sesi_lari(conn, aid, tanggal, speed=2.0, hr=100.0):
    conn.execute("INSERT INTO activities VALUES (?, 'Lari',"
                 " 'running', ?, 3600, 7200, ?, ?, 0)",
                 (aid, f"{tanggal} 07:00:00", hr, speed))


def test_h28():
    t = time.time()
    import plugins.termal_aqi as m
    hi = m.heat_index_c(32.0, 70.0)
    checks = [_cek("HI 32C/70% di 39-42 C", "39..42", hi,
                   hi is not None and 39 <= hi <= 42)]
    return _hasil("H28", "FP-03 SYNTHETIC_FIXTURE: Heat Index "
                  "Steadman/Rothfusz nilai acuan", checks, t)


def test_h29():
    t = time.time()
    import plugins.termal_aqi as m
    hi = m.heat_index_c(25.0, 50.0)
    checks = [
        _cek("HI suhu sedang ~ suhu udara", "24..27", hi,
             hi is not None and 24 <= hi <= 27),
        _cek("masukan None -> None", None,
             m.heat_index_c(None, 50), m.heat_index_c(None, 50)
             is None),
    ]
    return _hasil("H29", "FP-03 SYNTHETIC_FIXTURE: Heat Index "
                  "suhu sedang + kejujuran None", checks, t)


def test_h30():
    t = time.time()
    import plugins.termal_aqi as m
    checks = [
        _cek("EF 2,0/100 = 0,02", 0.02,
             m.efisiensi_faktor(2.0, 100),
             m.efisiensi_faktor(2.0, 100) == 0.02),
        _cek("EF tanpa HR -> None", None,
             m.efisiensi_faktor(2.0, None),
             m.efisiensi_faktor(2.0, None) is None),
    ]
    return _hasil("H30", "FP-03 SYNTHETIC_FIXTURE: EF = kecepatan "
                  "/ detak rata-rata", checks, t)


def test_h31():
    t = time.time()
    import plugins.termal_aqi as m
    slope, intersep = m.theil_sen([0, 1, 2, 3, 4],
                                  [1, 3, 5, 7, 9])
    checks = [
        _cek("kemiringan Theil-Sen 2", 2.0, slope, slope == 2.0),
        _cek("titik potong 1", 1.0, intersep, intersep == 1.0),
    ]
    return _hasil("H31", "FP-03 SYNTHETIC_FIXTURE: regresi "
                  "Theil-Sen atas garis lurus persis", checks, t)


def test_h32():
    t = time.time()
    import plugins.termal_aqi as m
    conn = _db_termal()
    _sesi_lari(conn, 1, "2026-01-05")
    blok = m.PLUGIN.compute(conn=conn, cfg={},
                            target_iso="2026-01-05",
                            penyedia_cuaca=lambda jam: None)
    harap = {"status": "kalibrasi_data", "terkumpul": 0,
             "syaratMinimum": 1, "data": None}
    checks = [_cek("cuaca absen -> kalibrasi persis", harap, blok,
                   blok == harap)]
    return _hasil("H32", "FP-03 SYNTHETIC_FIXTURE: tanpa cakupan "
                  "cuaca -> kalibrasi_data persis", checks, t)


def test_h33():
    t = time.time()
    import plugins.termal_aqi as m
    conn = _db_termal()
    for i, tgl in enumerate(("2026-01-05", "2026-01-07",
                             "2026-01-09")):
        _sesi_lari(conn, i + 1, tgl)
    panas = {"suhuC": 35.0, "kelembapanPersen": 70.0,
             "titikEmbunC": 29.0, "pm25": 10.0,
             "sumber": "fixture"}
    blok = m.PLUGIN.compute(conn=conn, cfg={},
                            target_iso="2026-01-09",
                            penyedia_cuaca=lambda jam: panas)
    d = blok["data"]
    st = d["sesiTerakhir"]
    checks = [
        _cek("status koreksi kalibrasi_personal",
             "kalibrasi_personal", d["statusKoreksi"],
             d["statusKoreksi"] == "kalibrasi_personal"),
        _cek("EF terkoreksi > EF mentah saat panas", True,
             st["efTerkoreksiCuaca"] > st["ef"],
             st["efTerkoreksiCuaca"] > st["ef"]),
        _cek("sampel koreksi 3", 3, d["jumlahSampelKoreksi"],
             d["jumlahSampelKoreksi"] == 3),
    ]
    return _hasil("H33", "FP-03 SYNTHETIC_FIXTURE: < 8 sesi -> "
                  "kurva referensi kalibrasi_personal", checks, t)


def test_h34():
    t = time.time()
    import plugins.termal_aqi as m
    conn = _db_termal()
    cuaca_per_tanggal = {}
    for i in range(10):
        d = _date5(2026, 1, 5) + _td5(days=5 * i)
        suhu = 28.0 + (i % 5)  # 28..32 bergilir, bebas tren waktu
        hi = m.heat_index_c(suhu, 60.0)
        ef = 0.020 - 0.0002 * (hi - 27.0) + 0.000005 * (5 * i)
        _sesi_lari(conn, i + 1, d.isoformat(), speed=ef * 100.0,
                   hr=100.0)
        cuaca_per_tanggal[d.isoformat()] = {
            "suhuC": suhu, "kelembapanPersen": 60.0,
            "titikEmbunC": 22.0, "pm25": 10.0,
            "sumber": "fixture"}
    blok = m.PLUGIN.compute(
        conn=conn, cfg={}, target_iso="2026-02-19",
        penyedia_cuaca=lambda jam: cuaca_per_tanggal.get(jam[:10]))
    d = blok["data"]
    model = d["modelKoreksi"]
    checks = [
        _cek("status koreksi aktif_personal", "aktif_personal",
             d["statusKoreksi"],
             d["statusKoreksi"] == "aktif_personal"),
        _cek("penalti panas per derajat > 0", True,
             model["penaltiPanasEfPerDerajat"] > 0,
             model["penaltiPanasEfPerDerajat"] > 0),
        _cek("EF terkoreksi terakhir >= EF mentah", True,
             d["sesiTerakhir"]["efTerkoreksiCuaca"]
             >= d["sesiTerakhir"]["ef"],
             d["sesiTerakhir"]["efTerkoreksiCuaca"]
             >= d["sesiTerakhir"]["ef"]),
    ]
    return _hasil("H34", "FP-03 SYNTHETIC_FIXTURE: >= 8 sesi -> "
                  "Theil-Sen personal menangkap penalti panas",
                  checks, t)


def test_h35():
    t = time.time()
    import tempfile as _tf5
    from pathlib import Path as _P5
    import cuaca_konteks as ck
    koord = ck.koordinat_keluar()
    url = ck.bangun_url_arsip("2026-12-01")
    cache_sementara = _P5(_tf5.mkdtemp()) / "cache_uji.db"
    gagal_lunak = ck.cuaca_pada_jam(
        "2099-01-01T00:00", izinkan_jaringan=False,
        path_cache=cache_sementara)
    dari_dataset = ck.cuaca_pada_jam(
        "2026-11-10T19:00", izinkan_jaringan=False,
        path_cache=cache_sementara)
    checks = [
        _cek("koordinat keluar bulat 2 desimal", (-7.43, 109.24),
             koord, koord == (-7.43, 109.24)),
        _cek("URL hanya koordinat bulat + tanggal", True,
             "latitude=-7.43&longitude=109.24" in url
             and "garmin" not in url.lower(),
             "latitude=-7.43&longitude=109.24" in url),
        _cek("jam di luar jangkauan -> None tanpa galat", None,
             gagal_lunak, gagal_lunak is None),
        _cek("dataset lokal jadi cadangan luring", True,
             dari_dataset is not None
             and dari_dataset.get("suhuC") is not None,
             dari_dataset is not None),
    ]
    return _hasil("H35", "FP-03/R-DEV-11 SYNTHETIC_FIXTURE: "
                  "egress koordinat bulat + gagal-lunak luring",
                  checks, t)




REGISTRI.extend([
    ("H12", test_h12), ("H13", test_h13), ("H14", test_h14),
    ("H15", test_h15), ("H16", test_h16), ("H17", test_h17),
    ("H18", test_h18), ("H19", test_h19),
    ("H20", test_h20), ("H21", test_h21), ("H22", test_h22),
    ("H23", test_h23), ("H24", test_h24), ("H25", test_h25),
    ("H26", test_h26), ("H27", test_h27),
    ("H28", test_h28), ("H29", test_h29), ("H30", test_h30),
    ("H31", test_h31), ("H32", test_h32), ("H33", test_h33),
    ("H34", test_h34), ("H35", test_h35),
])

