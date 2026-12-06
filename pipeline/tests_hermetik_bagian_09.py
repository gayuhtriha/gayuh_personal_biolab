# Bagian 09 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# WP-9 (D179-G): tes FP-07 trajektori klinis MCU (H60..H67),
# integrasi chat plugin (H68: pemilih kata kunci membuka blok
# plugin; H70: anggaran baris status plugin) dan registri
# cek-angka v4 untuk angka plugin (H69: uji mutasi kecil).
# Semua fixture SYNTHETIC_FIXTURE — tidak ada data hidup.

from datetime import date as _date9, timedelta as _td9


def _seri_harian9():
    """Seri harian sintetis 2025-11-02..2026-05-31.

    Nilai dasar (rhr 60, hrv 60, tidur 6 jam) dengan dua
    jendela 90-hari pra-lab yang dibedakan tajam agar median
    jendela dapat dicek hitung tangan:
    - pra-lab 1 (2025-12-01..2026-02-28): 55 / 70 / 7 jam
    - pra-lab 2 (2026-03-03..2026-05-31): 50 / 80 / 8 jam"""
    out = {}
    d = _date9(2025, 11, 2)
    akhir = _date9(2026, 5, 31)
    while d <= akhir:
        rhr, hrv, jam = 60.0, 60.0, 6.0
        if _date9(2025, 12, 1) <= d <= _date9(2026, 2, 28):
            rhr, hrv, jam = 55.0, 70.0, 7.0
        if _date9(2026, 3, 3) <= d <= _date9(2026, 5, 31):
            rhr, hrv, jam = 50.0, 80.0, 8.0
        out[d.isoformat()] = {"resting_hr": rhr, "hrv": hrv,
                              "sleep_seconds": jam * 3600.0}
        d += _td9(days=1)
    return out


def _jendela_tidur9():
    """Jadwal tidur identik tiap malam 23:00-06:00 -> SRI 100."""
    out = {}
    d = _date9(2025, 11, 2)
    akhir = _date9(2026, 5, 31)
    while d <= akhir:
        mulai = (d - _td9(days=1)).isoformat() + "T23:00:00"
        out[d.isoformat()] = (mulai, d.isoformat() + "T06:00:00")
        d += _td9(days=1)
    return out


def _seri_trimp9():
    d = _date9(2025, 11, 2)
    out = {}
    while d <= _date9(2026, 5, 31):
        out[d.isoformat()] = 10.0
        d += _td9(days=1)
    return out


def _records9(n=2):
    recs = [
        {"tanggal": "2026-03-01", "kategori": "Lab darah",
         "parameter": "HbA1c", "nilai_angka": 5.6,
         "nilai_teks": None, "satuan": "%", "flag": "normal",
         "rujukan_min": 4.0, "rujukan_maks": 5.7},
        {"tanggal": "2026-03-01", "kategori": "Lab darah",
         "parameter": "LDL", "nilai_angka": 130.0,
         "nilai_teks": None, "satuan": "mg/dL", "flag": "tinggi",
         "rujukan_min": None, "rujukan_maks": 100.0},
        {"tanggal": "2026-03-01", "kategori": "Pemeriksaan",
         "parameter": "Tekanan darah", "nilai_angka": None,
         "nilai_teks": "120/80", "satuan": "mmHg", "flag": None,
         "rujukan_min": None, "rujukan_maks": None},
    ]
    if n >= 2:
        recs += [
            {"tanggal": "2026-06-01", "kategori": "Lab darah",
             "parameter": "HbA1c", "nilai_angka": 5.4,
             "nilai_teks": None, "satuan": "%", "flag": "normal",
             "rujukan_min": 4.0, "rujukan_maks": 5.7},
            {"tanggal": "2026-06-01", "kategori": "Lab darah",
             "parameter": "LDL", "nilai_angka": 110.0,
             "nilai_teks": None, "satuan": "mg/dL",
             "flag": "tinggi", "rujukan_min": None,
             "rujukan_maks": 100.0},
        ]
    return recs


def _hitung9(records):
    import plugins.trajektori_klinis_mcu as m
    return m.PLUGIN.compute(
        records=records, seri_harian=_seri_harian9(),
        jendela_tidur=_jendela_tidur9(), seri_trimp=_seri_trimp9())


def test_h60():
    t = time.time()
    b = _hitung9([])
    harap = {"status": "kalibrasi_data", "terkumpul": 0,
             "syaratMinimum": 2, "data": None}
    checks = [_cek("0 entri MCU -> objek kalibrasi persis 0/2",
                   harap, b, b == harap)]
    return _hasil("H60", "FP-07 SYNTHETIC_FIXTURE: 0 pemeriksaan "
                  "-> status kalibrasi_data 0/2 jujur", checks, t)


def test_h61():
    t = time.time()
    import beban_trimp as _bt
    b = _hitung9(_records9(1))
    d = b["data"]
    p = d["pemeriksaan"][0]
    w90, w30 = p["wearable90Hari"], p["wearable30Hari"]
    ctl_harap = round(_bt.ewma_seri(_seri_trimp9(), 42)[
        "2026-02-28"], 2)
    checks = [
        _cek("status aktif, 1 pemeriksaan", 1,
             d["jumlahPemeriksaan"],
             b["status"] == "aktif" and d["jumlahPemeriksaan"] == 1),
        _cek("delta masih kosong pada 1 pemeriksaan", [],
             d["deltaLongitudinal"], d["deltaLongitudinal"] == []),
        _cek("median RHR 90 hari = 55", 55.0, w90["medianRhr"],
             w90["medianRhr"] == 55.0),
        _cek("median HRV 90 hari = 70", 70.0, w90["medianHrv"],
             w90["medianHrv"] == 70.0),
        _cek("rata-rata tidur 90 hari = 7,0 jam", 7.0,
             w90["rata2JamTidur"], w90["rata2JamTidur"] == 7.0),
        _cek("median SRI 90 hari = 100 (jadwal identik)", 100.0,
             w90["medianSri"], w90["medianSri"] == 100.0),
        _cek("rata-rata TRIMP mingguan = 70", 70.0,
             w90["rata2TrimpMingguan"],
             w90["rata2TrimpMingguan"] == 70.0),
        _cek("median RHR 30 hari = 55", 55.0, w30["medianRhr"],
             w30["medianRhr"] == 55.0),
        _cek("CTL akhir == EWMA 42 resmi beban_trimp", ctl_harap,
             w90["ctlAkhir"], w90["ctlAkhir"] == ctl_harap),
        _cek("perhatian pantau (LDL flag tinggi)", "pantau",
             b.get("attentionLevel"),
             b.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H61", "FP-07 SYNTHETIC_FIXTURE: 1 pemeriksaan "
                  "-> patokan dasar klinis + jendela wearable "
                  "hitung tangan", checks, t)


def test_h62():
    t = time.time()
    b = _hitung9(_records9(2))
    d = b["data"]
    delta = {x["parameter"]: x for x in d["deltaLongitudinal"]}
    hb = delta.get("HbA1c") or {}
    ldl = delta.get("LDL") or {}
    dw = hb.get("deltaWearable") or {}
    checks = [
        _cek("2 pemeriksaan tercatat", 2, d["jumlahPemeriksaan"],
             d["jumlahPemeriksaan"] == 2),
        _cek("delta HbA1c = 5,4 - 5,6 = -0,2", -0.2,
             hb.get("deltaBiomarker"),
             hb.get("deltaBiomarker") == -0.2),
        _cek("delta LDL = 110 - 130 = -20", -20.0,
             ldl.get("deltaBiomarker"),
             ldl.get("deltaBiomarker") == -20.0),
        _cek("delta wearable RHR = 50 - 55 = -5", -5.0,
             dw.get("medianRhr"), dw.get("medianRhr") == -5.0),
        _cek("delta wearable HRV = 80 - 70 = 10", 10.0,
             dw.get("medianHrv"), dw.get("medianHrv") == 10.0),
        _cek("delta wearable tidur = 8 - 7 = 1 jam", 1.0,
             dw.get("rata2JamTidur"),
             dw.get("rata2JamTidur") == 1.0),
        _cek("delta wearable SRI = 0", 0.0, dw.get("medianSri"),
             dw.get("medianSri") == 0.0),
        _cek("rentang delta 2026-03-01 -> 2026-06-01",
             "2026-03-01>2026-06-01",
             f"{hb.get('dariTanggal')}>{hb.get('keTanggal')}",
             hb.get("dariTanggal") == "2026-03-01"
             and hb.get("keTanggal") == "2026-06-01"),
    ]
    return _hasil("H62", "FP-07 SYNTHETIC_FIXTURE: >= 2 "
                  "pemeriksaan -> tabel delta longitudinal "
                  "biomarker vs wearable hitung tangan",
                  checks, t)


def test_h63():
    t = time.time()
    import plugins.sirkadian_sri as _fp01
    jendela = {}
    for tgl, (m, s) in _jendela_tidur9().items():
        jendela[tgl] = (_fp01._parse_dt(m), _fp01._parse_dt(s))
    tanggal = [_date9(2025, 12, 1) + _td9(days=i)
               for i in range(90)]
    kisi = {d: _fp01.buat_kisi_tidur(
        d, list(jendela.values())) for d in tanggal}
    sri_langsung, pasangan = _fp01.hitung_sri(kisi, tanggal)
    b = _hitung9(_records9(1))
    sri_plugin = b["data"]["pemeriksaan"][0][
        "wearable90Hari"]["medianSri"]
    checks = [
        _cek("SRI FP-01 langsung = 100", 100.0, sri_langsung,
             sri_langsung == 100.0),
        _cek("median SRI FP-07 == SRI FP-01 (pakai ulang, "
             "bukan salinan rumus)", sri_langsung, sri_plugin,
             sri_plugin == sri_langsung),
        _cek("pasangan hari berurutan 90 hari = 89", 89, pasangan,
             pasangan == 89),
    ]
    return _hasil("H63", "FP-07 SYNTHETIC_FIXTURE: median SRI "
                  "memakai ulang fungsi FP-01 persis", checks, t)


def test_h64():
    t = time.time()
    from feature_plugin import REGISTRI_PLUGIN
    p = REGISTRI_PLUGIN.ambil("FP-07-trajektori-klinis-mcu")
    checks = [
        _cek("plugin terdaftar di registri pusat", True,
             REGISTRI_PLUGIN.ada("FP-07-trajektori-klinis-mcu"),
             REGISTRI_PLUGIN.ada("FP-07-trajektori-klinis-mcu")),
        _cek("kunci snapshot trajektoriKlinisMcu",
             "trajektoriKlinisMcu", p.snapshot_key,
             p.snapshot_key == "trajektoriKlinisMcu"),
        _cek("kata kunci chat memuat mcu/lab/kolesterol", True,
             all(k in p.chat_keywords
                 for k in ("mcu", "lab", "kolesterol")),
             all(k in p.chat_keywords
                 for k in ("mcu", "lab", "kolesterol"))),
        _cek("8 tes hermetik terdeklarasi", 8,
             len(p.hermetic_tests), len(p.hermetic_tests) == 8),
        _cek("digest chat tepat 1 baris", True,
             "\n" not in p.chat_digest_1line
             and bool(p.chat_digest_1line.strip()),
             "\n" not in p.chat_digest_1line),
        _cek("registri kini memuat 7 plugin", 7,
             len(REGISTRI_PLUGIN), len(REGISTRI_PLUGIN) == 7),
    ]
    return _hasil("H64", "FP-07 SYNTHETIC_FIXTURE: kontrak "
                  "FeaturePlugin penuh di registri (7 plugin)",
                  checks, t)


def test_h65():
    t = time.time()
    import plugins.trajektori_klinis_mcu as m
    seri = {
        "2026-01-01": {"resting_hr": 99.0, "hrv": 99.0,
                       "sleep_seconds": 3600.0},   # D-31
        "2026-01-02": {"resting_hr": 40.0, "hrv": 40.0,
                       "sleep_seconds": 36000.0},  # D-30
        "2026-02-01": {"resting_hr": 99.0, "hrv": 99.0,
                       "sleep_seconds": 3600.0},   # tanggal lab
    }
    recs = [{"tanggal": "2026-02-01", "kategori": "Lab darah",
             "parameter": "HbA1c", "nilai_angka": 5.5,
             "nilai_teks": None, "satuan": "%", "flag": "normal",
             "rujukan_min": None, "rujukan_maks": None}]
    b = m.PLUGIN.compute(records=recs, seri_harian=seri,
                         jendela_tidur={}, seri_trimp={})
    p = b["data"]["pemeriksaan"][0]
    w30, w90 = p["wearable30Hari"], p["wearable90Hari"]
    checks = [
        _cek("jendela 30 hari: hanya D-30 (D-31 & tanggal lab "
             "di luar) -> tidur 10 jam", 10.0,
             w30["rata2JamTidur"], w30["rata2JamTidur"] == 10.0),
        _cek("jendela 30 hari: median RHR 40", 40.0,
             w30["medianRhr"], w30["medianRhr"] == 40.0),
        _cek("jendela 90 hari: D-31 ikut -> median RHR 69,5",
             69.5, w90["medianRhr"], w90["medianRhr"] == 69.5),
        _cek("jendela 90 hari: rata-rata tidur 5,5 jam", 5.5,
             w90["rata2JamTidur"], w90["rata2JamTidur"] == 5.5),
        _cek("rentang jendela 30 hari persis [lab-30, lab-1]",
             "2026-01-02>2026-01-31",
             f"{w30['dariTanggal']}>{w30['sampaiTanggal']}",
             w30["dariTanggal"] == "2026-01-02"
             and w30["sampaiTanggal"] == "2026-01-31"),
    ]
    return _hasil("H65", "FP-07 SYNTHETIC_FIXTURE: batas jendela "
                  "30/90 hari SEBELUM tanggal lab ditegakkan",
                  checks, t)


def test_h66():
    t = time.time()
    b = _hitung9(_records9(2))
    d = b["data"]
    bio1 = {x["parameter"]: x
            for x in d["pemeriksaan"][0]["biomarker"]}
    param_delta = {x["parameter"] for x in d["deltaLongitudinal"]}
    checks = [
        _cek("tekanan darah teks tampil di patokan dasar",
             "120/80", (bio1.get("Tekanan darah") or {}).get(
                 "nilaiTeks"),
             (bio1.get("Tekanan darah") or {}).get("nilaiTeks")
             == "120/80"),
        _cek("parameter teks TIDAK ikut delta angka",
             False, "Tekanan darah" in param_delta,
             "Tekanan darah" not in param_delta),
        _cek("delta hanya parameter angka bersama", True,
             param_delta == {"HbA1c", "LDL"},
             param_delta == {"HbA1c", "LDL"}),
    ]
    return _hasil("H66", "FP-07 SYNTHETIC_FIXTURE: parameter "
                  "nilai teks (tekanan darah) tampil jujur, "
                  "tidak ikut delta angka", checks, t)


def test_h67():
    t = time.time()
    import plugins.trajektori_klinis_mcu as m
    kosong = m.PLUGIN.compute(conn=None)
    checks = [
        _cek("tanpa conn & tanpa records -> kalibrasi 0/2",
             {"status": "kalibrasi_data", "terkumpul": 0,
              "syaratMinimum": 2, "data": None}, kosong,
             kosong == {"status": "kalibrasi_data", "terkumpul": 0,
                        "syaratMinimum": 2, "data": None}),
        _cek("syarat minimum kontrak = 2 pemeriksaan", 2,
             m.SYARAT_MINIMUM, m.SYARAT_MINIMUM == 2),
        _cek("min_data_requirements menyatakan syarat 2", 2,
             m.PLUGIN.min_data_requirements[
                 "pemeriksaanMcuMinimum"],
             m.PLUGIN.min_data_requirements[
                 "pemeriksaanMcuMinimum"] == 2),
    ]
    return _hasil("H67", "FP-07 SYNTHETIC_FIXTURE: gerbang jujur "
                  "tanpa sumber data + kontrak syarat minimum",
                  checks, t)


# ---------------- integrasi chat & cek-angka (WP-9) ----------------

def _snap_chat9():
    return {
        "asOf": "2026-12-04T10:00:00+07:00",
        "generatedForDate": "2026-12-04",
        "atAGlance": {}, "insights": {}, "baselines": {},
        "monthlyAggregates": None, "layers": {},
        "wawasanAtAGlance": {}, "fiturGelombang1": {},
        "aiGuardrails": {},
        "penghubungKejadian": {"pola": [], "jumlahTerbit": 0},
        "polaWawasan": {"jumlahTerbit": 0, "jumlahDiuji": 0,
                        "pola": []},
        "keteraturanSirkadian": {
            "moduleId": "FP-01-sirkadian-sri", "status": "aktif",
            "attentionLevel": "tenang",
            "ringkasan1Baris": "Sirkadian sintetis.",
            "data": {"sri14Hari": 82.7, "sri28Hari": 82.7,
                     "socialJetlagMenit": 6.3}},
        "kecerdasanIntermiten": {
            "moduleId": "FP-02-olahraga-intermiten",
            "status": "aktif", "attentionLevel": "pantau",
            "ringkasan1Baris": "Intermiten sintetis.",
            "data": {"sesiTerakhir": {
                "mulaiLokal": "2026-12-01T19:09:00",
                "lagPendinginanJam": 26.52, "hrr": 9.0},
                "tanggalTarget": "2026-12-04"}},
    }


def _conn_chat9():
    conn = sqlite3.connect(":memory:")
    conn.execute(
        "CREATE TABLE daily (date TEXT, hrv_last_night REAL,"
        " resting_hr REAL, sleep_seconds REAL, sleep_score REAL,"
        " stress_avg REAL, steps REAL, bb_max REAL,"
        " respirasi_tidur REAL)")
    conn.execute(
        "CREATE TABLE activities (id INTEGER, start_local TEXT,"
        " name TEXT, type TEXT, duration_seconds REAL,"
        " distance_meters REAL, avg_hr REAL, max_hr REAL,"
        " calories REAL, deleted_in_garmin INTEGER)")
    conn.execute(
        "INSERT INTO daily VALUES ('2026-12-04', 70, 55, 25200,"
        " 80, 40, 8000, 90, 14)")
    return conn


def test_h68():
    t = time.time()
    import chat_context as cc
    snap = _snap_chat9()
    conn = _conn_chat9()
    terpilih = cc.bangun_konteks(snap, conn, pertanyaan=(
        "bagaimana jetlag saya"))
    baku = cc.bangun_konteks(snap, conn, pertanyaan=(
        "bagaimana kabar dataku"))
    blok = terpilih.get("blokPluginTerpilih") or {}
    checks = [
        _cek("pertanyaan jetlag MEMBUKA blok FP-01 penuh",
             True, "keteraturanSirkadian" in blok,
             "keteraturanSirkadian" in blok),
        _cek("blok terbuka membawa angka SRI fixture 82,7", 82.7,
             (blok.get("keteraturanSirkadian") or {}).get(
                 "data", {}).get("sri14Hari"),
             (blok.get("keteraturanSirkadian") or {}).get(
                 "data", {}).get("sri14Hari") == 82.7),
        _cek("pertanyaan tanpa kata kunci TIDAK membuka blok",
             False, "blokPluginTerpilih" in baku,
             "blokPluginTerpilih" not in baku),
        _cek("konteks terpilih tetap < 8000 token", True,
             terpilih["perkiraanToken"] < 8000,
             terpilih["perkiraanToken"] < 8000),
    ]
    conn.close()
    return _hasil("H68", "WP-9 SYNTHETIC_FIXTURE: pemilih kata "
                  "kunci chat membuka blok plugin terkait "
                  "(jetlag -> FP-01), tanpa kata kunci tidak",
                  checks, t)


def test_h69():
    t = time.time()
    import cek_angka as ca
    snap = _snap_chat9()
    benar_sri = ca.periksa_jawaban(
        "SRI (indeks keteraturan tidur) saya pada 4 Desember "
        "2026 adalah 82,7.", snap)
    karang_sri = ca.periksa_jawaban(
        "SRI (indeks keteraturan tidur) saya pada 4 Desember "
        "2026 adalah 99,9.", snap)
    benar_lag = ca.periksa_jawaban(
        "Jeda pendinginan sesi terakhir pada 1 Desember 2026 "
        "adalah 26,5 jam.", snap)
    karang_lag = ca.periksa_jawaban(
        "Jeda pendinginan sesi terakhir pada 1 Desember 2026 "
        "adalah 5,0 jam.", snap)

    def vonis(hasil, metrik):
        return [v for v in hasil["vonis"]
                if v.get("metrik") == metrik]

    v_sri = vonis(benar_sri, "sri")
    v_sri_k = vonis(karang_sri, "sri")
    v_lag = vonis(benar_lag, "lag_pendinginan")
    v_lag_k = vonis(karang_lag, "lag_pendinginan")
    checks = [
        _cek("angka SRI dari registri plugin LOLOS (cocok)",
             True, any(v["vonis"] == "cocok"
                       and v["tindakan"] == "tampil"
                       for v in v_sri),
             any(v["vonis"] == "cocok"
                 and v["tindakan"] == "tampil" for v in v_sri)),
        _cek("angka SRI karangan TERTAHAN (bukan cocok/tampil)",
             True, bool(v_sri_k) and all(
                 v["vonis"] != "cocok" for v in v_sri_k),
             bool(v_sri_k) and all(
                 v["vonis"] != "cocok" for v in v_sri_k)),
        _cek("angka jeda pendinginan FP-02 dari registri LOLOS",
             True, any(v["vonis"] == "cocok"
                       and v["tindakan"] == "tampil"
                       for v in v_lag),
             any(v["vonis"] == "cocok"
                 and v["tindakan"] == "tampil" for v in v_lag)),
        _cek("angka jeda pendinginan karangan TERTAHAN",
             True, bool(v_lag_k) and all(
                 v["vonis"] != "cocok" for v in v_lag_k),
             bool(v_lag_k) and all(
                 v["vonis"] != "cocok" for v in v_lag_k)),
    ]
    return _hasil("H69", "WP-9 SYNTHETIC_FIXTURE: uji mutasi "
                  "cek-angka v4 — angka plugin (SRI FP-01, jeda "
                  "pendinginan FP-02) terdaftar lolos, angka "
                  "karangan tertahan", checks, t)


def test_h70():
    t = time.time()
    import chat_context as cc
    snap = _snap_chat9()
    conn = _conn_chat9()
    ctx = cc.bangun_konteks(snap, conn)
    baris = ctx.get("statusPlugin") or []
    gabungan = cc.perkiraan_token(baris)
    checks = [
        _cek("konteks baku memuat tepat 7 baris status plugin",
             7, len(baris), len(baris) == 7),
        _cek("gabungan 7 baris plugin < 180 token", True,
             gabungan < 180, gabungan < 180),
        _cek("setiap baris tepat 1 baris teks", True,
             all("\n" not in b for b in baris),
             all("\n" not in b for b in baris)),
        _cek("total konteks baku tetap < 8000 token", True,
             ctx["perkiraanToken"] < 8000,
             ctx["perkiraanToken"] < 8000),
        _cek("baris FP-07 jujur saat blok absen (belum terbit)",
             True, any(b.startswith("FP-07") and "belum terbit" in b
                       for b in baris),
             any(b.startswith("FP-07") and "belum terbit" in b
                 for b in baris)),
    ]
    conn.close()
    return _hasil("H70", "WP-9 SYNTHETIC_FIXTURE: baris status "
                  "7 plugin di konteks chat < 180 token & total "
                  "tetap < 8000", checks, t)


def test_h71():
    """D189-G Bagian 3a: peta_panas_detak atas fixture series.db
    deterministik — matriks 7x24, median + jumlah sampel hitung
    tangan, slot tenang/aktif per lensa, jendela 30 hari lengkap
    terakhir (hari berjalan 2026-12-06 dikeluarkan), modul murni
    baca (hash fixture tak berubah), kontrak skema v10 (blok sah
    diterima; blok hilang & kunci asing ditolak)."""
    t = time.time()
    import hashlib as _hl, sqlite3 as _sq9
    from datetime import datetime as _dt9
    from zoneinfo import ZoneInfo as _ZI9
    import peta_panas_detak as _ppd, schema_contract as _sc9
    zona = _ZI9("Asia/Jakarta")
    jalur = Path(tempfile.mkdtemp(prefix="h71-")) / "series.db"
    con = _sq9.connect(str(jalur))
    con.execute("CREATE TABLE hr_series (date TEXT NOT NULL, "
                "epoch_ms INTEGER NOT NULL, bpm INTEGER NOT NULL, "
                "PRIMARY KEY (date, epoch_ms))")
    def titik(tgl, jam, menit, bpm):
        dt = _dt9(tgl.year, tgl.month, tgl.day, jam, menit, tzinfo=zona)
        con.execute("INSERT INTO hr_series VALUES (?, ?, ?)",
                    (tgl.isoformat(), int(dt.timestamp() * 1000), bpm))
    for mnt, bpm in ((0, 50), (2, 60), (4, 70)):  # Sel 11-10 j01: med 60 n3
        titik(_date9(2026, 11, 10), 1, mnt, bpm)
    titik(_date9(2026, 11, 10), 20, 0, 120)  # Sel j20: 120/130 med 125 n2
    titik(_date9(2026, 11, 10), 20, 2, 130)
    titik(_date9(2026, 10, 5), 8, 0, 200)  # Sen j08, di luar jendela 30 hari
    titik(_date9(2026, 12, 6), 10, 0, 30)  # Min j10, hari berjalan terakhir
    con.commit(); con.close()
    h0 = _hl.sha256(jalur.read_bytes()).hexdigest()
    blok = _ppd.bangun_blok(jalur)
    h1 = _hl.sha256(jalur.read_bytes()).hexdigest()
    l30, lsr = blok["lensa30Hari"], blok["lensaSeluruhRiwayat"]
    r30, rsr = l30["ringkasan"], lsr["ringkasan"]
    kosong30 = sum(1 for b in l30["jumlahSampel"] for v in b if v == 0)
    def _lang(payload, kata):
        return [v for v in _sc9.validate_snapshot(payload) if kata in v]
    p_ok = {"schemaVersion": 10, "petaPanasDetakJam": blok}
    checks = [
        _cek("ambang resmi [40, 75, 110]", "[40, 75, 110]",
             blok["ambangSkalaBpm"], blok["ambangSkalaBpm"] == [40, 75, 110]),
        _cek("matriks kedua lensa berbentuk 7x24", "7x24 semua",
             f"{len(l30['medianBpm'])}x{len(l30['medianBpm'][0])}",
             all(len(m) == 7 and all(len(b) == 24 for b in m) for m in
                 (l30["medianBpm"], l30["jumlahSampel"], lsr["medianBpm"],
                  lsr["jumlahSampel"]))),
        _cek("jendela 30 hari 2026-11-06..2026-12-05 (tgl terakhir - 1 hari)",
             "2026-11-06..2026-12-05", f"{l30['jendelaDari']}..{l30['jendelaSampai']}",
             l30["jendelaDari"] == "2026-11-06" and l30["jendelaSampai"] == "2026-12-05"),
        _cek("median+n Selasa j01 (50/60/70) & j20 (120/130)", "60.0/3/125.0/2",
             f"{l30['medianBpm'][1][1]}/{l30['jumlahSampel'][1][1]}/"
             f"{l30['medianBpm'][1][20]}/{l30['jumlahSampel'][1][20]}",
             l30["medianBpm"][1][1] == 60.0 and l30["jumlahSampel"][1][1] == 3
             and l30["medianBpm"][1][20] == 125.0 and l30["jumlahSampel"][1][20] == 2),
        _cek("total titik per lensa 5 / 7", "5/7",
             f"{r30['totalTitik']}/{rsr['totalTitik']}",
             r30["totalTitik"] == 5 and rsr["totalTitik"] == 7),
        _cek("tenang/aktif lensa 30 hari", "Selasa 1 60.0 / Selasa 20 125.0",
             f"{r30['slotTenang']} / {r30['slotAktif']}",
             r30["slotTenang"] == {"hari": "Selasa", "jam": 1, "medianBpm": 60.0}
             and r30["slotAktif"] == {"hari": "Selasa", "jam": 20, "medianBpm": 125.0}),
        _cek("tenang/aktif seluruh riwayat", "Minggu 10 30.0 / Senin 8 200.0",
             f"{rsr['slotTenang']} / {rsr['slotAktif']}",
             rsr["slotTenang"] == {"hari": "Minggu", "jam": 10, "medianBpm": 30.0}
             and rsr["slotAktif"] == {"hari": "Senin", "jam": 8, "medianBpm": 200.0}
             and lsr["medianBpm"][0][8] == 200.0),
        _cek("slot kosong lensa 30 hari 166/168; tanpa sampel median None",
             "166/None", f"{kosong30}/{l30['medianBpm'][0][0]}",
             kosong30 == 166 and l30["medianBpm"][0][0] is None),
        _cek("murni baca: hash fixture tetap + mode=ro di sumber modul",
             "True/True", f"{h0 == h1}/{'mode=ro' in Path(_ppd.__file__).read_text(encoding='utf-8')}",
             h0 == h1 and "mode=ro" in Path(_ppd.__file__).read_text(encoding="utf-8")),
        _cek("skema v10: blok sah 0 pelanggaran; hilang >=1; kunci asing >=1",
             "0/>=1/>=1",
             f"{len(_lang(p_ok, 'petaPanasDetakJam'))}/"
             f"{len(_lang({'schemaVersion': 10}, 'petaPanasDetakJam'))}/"
             f"{len(_lang(dict(p_ok, kunciAsingD189=1), 'kunciAsingD189'))}",
             _lang(p_ok, "petaPanasDetakJam") == []
             and len(_lang({"schemaVersion": 10}, "petaPanasDetakJam")) >= 1
             and len(_lang(dict(p_ok, kunciAsingD189=1), "kunciAsingD189")) >= 1),
        _cek("SCHEMA_VERSION_TERKINI = 10 & daftar-izin 62 kunci", "10/62",
             f"{_sc9.SCHEMA_VERSION_TERKINI}/{len(_sc9.ALLOWED_TOP_LEVEL_KEYS)}",
             _sc9.SCHEMA_VERSION_TERKINI == 10 and len(_sc9.ALLOWED_TOP_LEVEL_KEYS) == 62),
    ]
    return _hasil("H71", "D189-G Bagian 3a: peta_panas_detak fixture "
                  "deterministik + kontrak skema v10", checks, t)


REGISTRI.extend([
    ("H60", test_h60), ("H61", test_h61), ("H62", test_h62),
    ("H63", test_h63), ("H64", test_h64), ("H65", test_h65),
    ("H66", test_h66), ("H67", test_h67), ("H68", test_h68),
    ("H69", test_h69), ("H70", test_h70), ("H71", test_h71),
])
# Penjaga __main__ pindah ke tests_hermetik_bagian_10.py
# (D190-G): bagian 10 kini bagian terakhir yang dimuat facade,
# dan penjaga di tengah rangkaian akan menghentikan pemuatan
# sebelum bagian 10 terbaca.
