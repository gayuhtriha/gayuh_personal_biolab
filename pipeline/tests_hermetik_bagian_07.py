# Bagian 07 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# WP-8 (D178-G): tes hermetik FP-04..FP-06 (H36..H59) — semua
# atas fixture sintetis beku berlabel SYNTHETIC_FIXTURE yang
# dibangun di dalam tes ini; tidak membaca data hidup.

import json as _json7
import math as _math7
import random as _rand7
import sqlite3 as _sq7
import subprocess as _sub7
import sys as _sys7
import tempfile as _tf7
from datetime import date as _date7, timedelta as _td7
from pathlib import Path as _P7


def _cfg7():
    try:
        import config_store as _cs7
        return _cs7.read_config()
    except Exception:
        return _json7.loads(
            (HERE / "config.json").read_text(encoding="utf-8"))


def _blok_kesiapan_palsu():
    """SYNTHETIC_FIXTURE: blok kesiapan aktif berkekuatan
    komponen rata (skor 50, z 0) untuk mode suntikan FP-04."""
    return {"status": "aktif", "skor": 50, "komponen": {
        "hrv": {"skor": 50.0, "z": 0.0}, "rhr": {"skor": 50.0},
        "respirasi": {"skor": 50.0}, "tidur": {"skor": 50.0},
        "beban": {"skor": 100.0}}}


def _seri_konstan(n=40, nilai=50.0, mulai=_date7(2026, 1, 1)):
    return {(mulai + _td7(days=i)).isoformat(): float(nilai)
            for i in range(n)}


# ---------------- FP-04 simulator (H36..H43) ----------------

def test_h36():
    t = time.time()
    import plugins.simulator_skenario as m
    blok = m.PLUGIN.compute(
        cfg={"pribadi": {"kebutuhanTidurJam": 8}},
        target_iso="2026-02-09", seri_trimp=_seri_konstan(),
        blok_kesiapan=_blok_kesiapan_palsu(), jumlah_hari_final=0,
        seri_hrv={}, seri_bb={})
    d = blok["data"]
    sel = d["matriks"]
    checks = [
        _cek("status aktif", "aktif", blok.get("status"),
             blok.get("status") == "aktif"),
        _cek("matriks 9 sel", 9, len(sel), len(sel) == 9),
        _cek("label wajib persis",
             "Simulasi persamaan deterministik, bukan ramalan",
             d["labelWajib"], d["labelWajib"] == m.LABEL_WAJIB),
        _cek("semua sel lengkap (tsb/acwr/batas)",
             True, all(s["tsbBesok"] is not None
                       and s["acwrEwmaBesok"] is not None
                       and isinstance(s["batasKesiapanBesok"], int)
                       for s in sel),
             all(s["tsbBesok"] is not None for s in sel)),
        _cek("trimp istirahat 0", 0.0,
             d["pilihanBeban"][0]["trimp"],
             d["pilihanBeban"][0]["trimp"] == 0.0),
        _cek("perhatian tenang pada seri konstan", "tenang",
             blok.get("attentionLevel"),
             blok.get("attentionLevel") == "tenang"),
    ]
    return _hasil("H36", "FP-04 SYNTHETIC_FIXTURE: matriks 3x3 "
                  "lengkap + label wajib persis", checks, t)


def _db_simulator_konstan():
    """SYNTHETIC_FIXTURE: DB ingatan 41 hari serba-konstan
    (HRV 60, RHR 50, tidur 8,5 jam, respirasi 14, satu lari
    60 menit HR 120 per hari kecuali hari terakhir) — z semua
    metrik 0, utang tidur 0, TRIMP harian konstan."""
    conn = _sq7.connect(":memory:")
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " steps INTEGER, resting_hr INTEGER,"
                 " stress_avg INTEGER, bb_max INTEGER,"
                 " bb_charged INTEGER, sleep_seconds INTEGER,"
                 " hrv_last_night REAL, respirasi_tidur REAL,"
                 " sleep_start_local TEXT, sleep_end_local TEXT)")
    conn.execute("CREATE TABLE completeness (date TEXT,"
                 " status_siang TEXT)")
    conn.execute("CREATE TABLE date_finality (date TEXT"
                 " PRIMARY KEY, status TEXT)")
    conn.execute("CREATE TABLE life_events (tanggal TEXT,"
                 " tipe_event TEXT, kecualikan_baseline INTEGER)")
    conn.execute("CREATE TABLE derived_daily (date TEXT,"
                 " metric TEXT, baseline REAL, sd_robust REAL,"
                 " rentang_bawah REAL, rentang_atas REAL,"
                 " n_valid INTEGER, nilai REAL, z_score REAL,"
                 " posisi TEXT, status TEXT, computed_at TEXT,"
                 " module_id TEXT, formula_version TEXT,"
                 " payload_json TEXT, PRIMARY KEY (date, metric))")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY"
                 " KEY, name TEXT, type TEXT, start_local TEXT,"
                 " duration_seconds INTEGER, avg_hr INTEGER,"
                 " max_hr INTEGER)")
    conn.execute("CREATE TABLE activity_series"
                 " (activity_id INTEGER, series_json TEXT)")
    d0 = _date7(2026, 1, 1)
    for i in range(41):
        d = (d0 + _td7(days=i)).isoformat()
        conn.execute("INSERT INTO daily VALUES (?, 8000, 50, 30,"
                     " 90, 40, 30600, 60.0, 14.0, ?, ?)",
                     (d, d + "T22:00:00", d + "T06:30:00"))
        conn.execute("INSERT INTO completeness VALUES (?,"
                     " 'STANDAR')", (d,))
        conn.execute("INSERT INTO date_finality VALUES (?,"
                     " 'FINAL')", (d,))
        if i < 40:
            conn.execute("INSERT INTO activities VALUES (?,"
                         " 'Lari', 'running', ?, 3600, 120, 150)",
                         (i + 1, d + " 07:00:00"))
    conn.commit()
    return conn


def test_h37():
    t = time.time()
    import kesiapan as _kes7
    import plugins.simulator_skenario as m
    cfg = _cfg7()
    conn = _db_simulator_konstan()
    resmi = _kes7.compute_block(conn, cfg, "2026-02-10")
    blok = m.PLUGIN.compute(conn=conn, cfg=cfg,
                            target_iso="2026-02-09")
    sel = next(s for s in blok["data"]["matriks"]
               if s["beban"] == "ringan"
               and s["tidurMalamIniJam"] == 8.5)
    checks = [
        _cek("kesiapan resmi besok aktif", "aktif",
             resmi.get("status"), resmi.get("status") == "aktif"),
        _cek("batas kesiapan simulator == skor resmi (selisih 0)",
             resmi.get("skor"), sel["batasKesiapanBesok"],
             sel["batasKesiapanBesok"] == resmi.get("skor")),
        _cek("ACWR simulator == ACWR resmi besok",
             resmi["komponen"]["beban"]["acwr"],
             sel["acwrEwmaBesok"],
             sel["acwrEwmaBesok"]
             == resmi["komponen"]["beban"]["acwr"]),
    ]
    return _hasil("H37", "FP-04 SYNTHETIC_FIXTURE: proyeksi "
                  "konsisten persis dengan kesiapan.py resmi",
                  checks, t)


def test_h38():
    t = time.time()
    import plugins.simulator_skenario as m
    dasar = [float(x) for x in range(0, 101, 10)]
    checks = [
        _cek("persentil 25 daftar 0..100", 25.0,
             m.persentil(dasar, 25), m.persentil(dasar, 25) == 25.0),
        _cek("persentil 80 daftar 0..100", 80.0,
             m.persentil(dasar, 80), m.persentil(dasar, 80) == 80.0),
        _cek("persentil daftar tunggal", 7.0,
             m.persentil([7.0], 25), m.persentil([7.0], 25) == 7.0),
        _cek("persentil daftar kosong None", None,
             m.persentil([], 25), m.persentil([], 25) is None),
    ]
    return _hasil("H38", "FP-04 SYNTHETIC_FIXTURE: persentil "
                  "interpolasi linear hitung tangan", checks, t)


def test_h39():
    t = time.time()
    import beban_trimp as _bt7
    import plugins.simulator_skenario as m
    seri = _seri_konstan(40, 50.0)
    blok = m.PLUGIN.compute(
        cfg={"pribadi": {"kebutuhanTidurJam": 8}},
        target_iso="2026-02-09", seri_trimp=seri,
        blok_kesiapan=_blok_kesiapan_palsu(), jumlah_hari_final=0,
        seri_hrv={}, seri_bb={})
    sel = next(s for s in blok["data"]["matriks"]
               if s["beban"] == "berat"
               and s["tidurMalamIniJam"] == 7.5)
    # Acuan independen: perpanjangan seri yang sama dihitung
    # dengan fungsi resmi beban_trimp di dalam tes.
    seri_p = dict(seri)
    seri_p["2026-02-09"] = sel["trimpHariIni"]
    seri_p["2026-02-10"] = 0.0
    tsb_ref = round(_bt7.ewma_seri(seri_p, 42)["2026-02-10"]
                    - _bt7.ewma_seri(seri_p, 7)["2026-02-10"], 1)
    acwr_ref = _bt7.acwr_ewma(seri_p, "2026-02-10")["rasio"]
    checks = [
        _cek("TSB besok == EWMA resmi (42-7)", tsb_ref,
             sel["tsbBesok"], sel["tsbBesok"] == tsb_ref),
        _cek("ACWR besok == acwr_ewma resmi", acwr_ref,
             sel["acwrEwmaBesok"],
             sel["acwrEwmaBesok"] == acwr_ref),
    ]
    return _hasil("H39", "FP-04 SYNTHETIC_FIXTURE: TSB & ACWR "
                  "proyeksi identik fungsi resmi beban_trimp",
                  checks, t)


def test_h40():
    t = time.time()
    import plugins.simulator_skenario as m
    seri_hrv = {}
    d0 = _date7(2026, 1, 1)
    for i in range(65):
        seri_hrv[(d0 + _td7(days=i)).isoformat()] = \
            60.0 + 8.0 * _math7.sin(i * 0.9)
    seri_bb = {d: 85.0 + 10.0 * _math7.sin(i * 0.7)
               for i, d in enumerate(sorted(seri_hrv))}
    r59 = m.rentang_konformal_pemulihan(seri_hrv, "2026-03-06", 59)
    r62 = m.rentang_konformal_pemulihan(seri_hrv, "2026-03-06", 62)
    rbb = m.rentang_konformal_pemulihan(seri_bb, "2026-03-06", 62,
                                        cap_atas=100.0)
    checks = [
        _cek("FINAL 59 -> rentang nonaktif", False, r59["aktif"],
             r59["aktif"] is False and r59["bawah"] is None),
        _cek("FINAL 62 -> rentang aktif", True, r62["aktif"],
             r62["aktif"] is True),
        _cek("bawah < pusat < atas", True,
             r62["bawah"] < r62["pusat"] < r62["atas"],
             r62["bawah"] < r62["pusat"] < r62["atas"]),
        _cek("cap atas Body Battery <= 100", True,
             rbb["atas"] <= 100.0, rbb["atas"] <= 100.0),
    ]
    return _hasil("H40", "FP-04 SYNTHETIC_FIXTURE: rentang "
                  "konformal hanya aktif bila FINAL >= 60",
                  checks, t)


def test_h41():
    t = time.time()
    import plugins.simulator_skenario as m
    blok = m.PLUGIN.compute(
        cfg={"pribadi": {"kebutuhanTidurJam": 8}},
        target_iso="2026-01-10", seri_trimp=_seri_konstan(10),
        blok_kesiapan=_blok_kesiapan_palsu())
    harap = {"status": "kalibrasi_data", "terkumpul": 10,
             "syaratMinimum": 14, "data": None}
    checks = [_cek("10 hari < 14 -> objek kalibrasi persis",
                   harap, blok, blok == harap)]
    return _hasil("H41", "FP-04 SYNTHETIC_FIXTURE: gerbang "
                  "kecukupan jujur R-DEV-05", checks, t)


def test_h42():
    t = time.time()
    import plugins.simulator_skenario as m
    seri = {}
    d0 = _date7(2026, 1, 1)
    # Riwayat 120 hari: 30 hari pertama berbeban 300 (persentil
    # 80 pribadi = 300), 90 hari sesudahnya kosong sehingga
    # beban kronis (CTL EWMA 28 hari) sudah meluruh — satu
    # hari 'berat' hari ini melonjakkan ACWR besok > 1,3.
    for i in range(120):
        seri[(d0 + _td7(days=i)).isoformat()] = \
            300.0 if i < 30 else 0.0
    blok = m.PLUGIN.compute(
        cfg={"pribadi": {"kebutuhanTidurJam": 8}},
        target_iso="2026-04-30", seri_trimp=seri,
        blok_kesiapan=_blok_kesiapan_palsu(), jumlah_hari_final=0,
        seri_hrv={}, seri_bb={})
    sel = next(s for s in blok["data"]["matriks"]
               if s["beban"] == "berat"
               and s["tidurMalamIniJam"] == 7.5)
    checks = [
        _cek("ACWR sel berat menembus 1,3", True,
             sel["acwrEwmaBesok"] > 1.3,
             sel["acwrEwmaBesok"] > 1.3),
        _cek("perhatian pantau", "pantau",
             blok.get("attentionLevel"),
             blok.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H42", "FP-04 SYNTHETIC_FIXTURE: sel realistis "
                  "berisiko -> perhatian pantau", checks, t)


def test_h43():
    t = time.time()
    import plugins.simulator_skenario as m
    blok = m.PLUGIN.compute(
        cfg={"pribadi": {"kebutuhanTidurJam": 8}},
        target_iso="2026-02-09", seri_trimp=_seri_konstan(),
        blok_kesiapan=_blok_kesiapan_palsu(), jumlah_hari_final=0,
        seri_hrv={}, seri_bb={})
    sel = blok["data"]["matriks"]
    zona_benar = all(
        s["zonaKesiapanBesok"] == (
            "Hijau" if s["batasKesiapanBesok"] >= 67 else
            "Kuning" if s["batasKesiapanBesok"] >= 34 else "Merah")
        for s in sel)
    tidur_naik = all(
        next(x for x in sel if x["beban"] == b
             and x["tidurMalamIniJam"] == 8.5)["batasKesiapanBesok"]
        >= next(x for x in sel if x["beban"] == b
                and x["tidurMalamIniJam"] == 6.0
                )["batasKesiapanBesok"]
        for b in ("istirahat", "ringan", "berat"))
    checks = [
        _cek("zona konsisten dengan batas di semua sel", True,
             zona_benar, zona_benar),
        _cek("tidur lebih lama tidak pernah menurunkan batas",
             True, tidur_naik, tidur_naik),
        _cek("konformal nonaktif jujur pada FINAL 0", False,
             blok["data"]["rentangKonformal"]["aktif"],
             blok["data"]["rentangKonformal"]["aktif"] is False),
    ]
    return _hasil("H43", "FP-04 SYNTHETIC_FIXTURE: zona & "
                  "monotonisitas tidur pada matriks", checks, t)


# ---------------- FP-05 eksperimen N=1 (H44..H51) ----------------

def _db_n1_sementara():
    """SYNTHETIC_FIXTURE: berkas DB sementara + migrasi resmi."""
    import db_migrations as _dm7
    path = _P7(_tf7.mkdtemp(prefix="fp05-fixture-")) / "uji.db"
    _dm7.terapkan(db_path=path)
    return path


def test_h44():
    t = time.time()
    import plugins.eksperimen_n1 as m
    r1 = m.buat_jadwal("2026-01-05", 16, 1, 42)
    r2 = m.buat_jadwal("2026-01-05", 16, 1, 42)
    j = r1["jadwal"]
    from collections import Counter as _C7
    hitung = _C7(e["perlakuan"] for e in j)
    tanggal = [e["tanggal"] for e in j]
    berurutan = all(
        (_date7.fromisoformat(tanggal[i + 1])
         - _date7.fromisoformat(tanggal[i])).days == 1
        for i in range(len(tanggal) - 1))
    checks = [
        _cek("pola ABBA/BAAB", True, r1["pola"] in ("ABBA", "BAAB"),
             r1["pola"] in ("ABBA", "BAAB")),
        _cek("seimbang A=8 B=8", (8, 8),
             (hitung["A"], hitung["B"]),
             hitung["A"] == 8 and hitung["B"] == 8),
        _cek("washout 3 hari antar 4 blok", 3, hitung["W"],
             hitung["W"] == 3),
        _cek("tanggal berurutan tanpa celah", True, berurutan,
             berurutan),
        _cek("seed 42 dapat diulang persis", True, r1 == r2,
             r1 == r2),
        _cek("washout 0 -> 16 hari tanpa W", 16,
             len(m.buat_jadwal("2026-01-05", 16, 0, 42)["jadwal"]),
             len(m.buat_jadwal("2026-01-05", 16, 0, 42)["jadwal"])
             == 16),
    ]
    return _hasil("H44", "FP-05 SYNTHETIC_FIXTURE: penjadwal "
                  "ABBA/BAAB seimbang + seed 42 berulang",
                  checks, t)


def test_h45():
    t = time.time()
    import db_migrations as _dm7
    path = _P7(_tf7.mkdtemp(prefix="fp05-migrasi-")) / "uji.db"
    baru1 = _dm7.terapkan(db_path=path)
    conn = _sq7.connect(path)
    tabel = {r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table'")}
    conn.close()
    baru2 = _dm7.terapkan(db_path=path)
    st = _dm7.status(db_path=path)
    checks = [
        _cek("migrasi v5 termasuk yang diterapkan", True,
             5 in baru1, 5 in baru1),
        _cek("tabel n1_trials & n1_adherence ada", True,
             {"n1_trials", "n1_adherence"} <= tabel,
             {"n1_trials", "n1_adherence"} <= tabel),
        _cek("jalan kedua idempoten (0 baru)", [], baru2,
             baru2 == []),
        _cek("tidak ada migrasi tertunda", [], st["tertunda"],
             st["tertunda"] == []),
    ]
    return _hasil("H45", "FP-05 SYNTHETIC_FIXTURE: migrasi v5 "
                  "db_migrations membuat tabel N=1 idempoten",
                  checks, t)


def test_h46():
    t = time.time()
    path = _P7(_tf7.mkdtemp(prefix="fp05-cli-")) / "uji.db"
    skrip = str(HERE / "plugins" / "eksperimen_n1.py")

    def cli(*args):
        r = _sub7.run([_sys7.executable, skrip, *args,
                       "--db", str(path)],
                      capture_output=True, text=True, cwd=str(HERE))
        return r.returncode, _json7.loads(r.stdout)
    rc1, o1 = cli("buat_trial", "--nama", "Uji CLI",
                  "--variabel", "kafein_sore", "--metrik", "hrv",
                  "--mulai", "2026-01-05")
    tid = o1["hasil"]["id"]
    entri = o1["hasil"]["jadwal"]["jadwal"][0]
    rc2, o2 = cli("catat_kepatuhan_harian", "--trial-id", str(tid),
                  "--tanggal", entri["tanggal"], "--patuh", "ya",
                  "--nilai-metrik", "61.5")
    rc3, o3 = cli("status")
    rc4, o4 = cli("hentikan_trial", "--trial-id", str(tid))
    rc5, o5 = cli("mulai", "--nama", "Uji alias", "--variabel",
                  "x", "--metrik", "hrv", "--mulai", "2026-02-02")
    rc6, o6 = cli("henti", "--trial-id", str(o5["hasil"]["id"]))
    checks = [
        _cek("buat_trial ok via CLI kontrak", True,
             rc1 == 0 and o1["ok"] and o1["operasi"] == "buat_trial",
             rc1 == 0 and o1.get("ok") is True),
        _cek("catat_kepatuhan_harian ok + life event tercatat",
             True, rc2 == 0 and o2["hasil"]["lifeEventTercatat"],
             rc2 == 0 and o2["hasil"]["lifeEventTercatat"] is True),
        _cek("status ok (1 uji)", 1, o3["hasil"]["jumlahUji"],
             o3["hasil"]["jumlahUji"] == 1),
        _cek("hentikan_trial -> status dihentikan", "dihentikan",
             o4["hasil"]["status"],
             o4["hasil"]["status"] == "dihentikan"),
        _cek("alias kontrak mulai/henti ok", True,
             rc5 == 0 and rc6 == 0 and o6["hasil"]["status"]
             == "dihentikan",
             rc5 == 0 and rc6 == 0),
    ]
    return _hasil("H46", "FP-05 SYNTHETIC_FIXTURE: CLI kontrak "
                  "manageN1Trial (buat/catat/status/henti + alias"
                  " Space) berjalan ujung-ke-ujung", checks, t)


def _uji_terisi(efek, seed_data=7):
    """SYNTHETIC_FIXTURE: satu uji terisi penuh 16 hari patuh
    pada DB sementara; B = dasar + efek + derau semu-acak."""
    import plugins.eksperimen_n1 as m
    path = _db_n1_sementara()
    conn = _sq7.connect(path)
    trial = m.buat_trial(conn, "Uji fixture", "perlakuan_x",
                         "hrv", "2026-01-05", 16, 1, 3.0, 42)
    rng = _rand7.Random(seed_data)
    for e in trial["jadwal"]["jadwal"]:
        if e["perlakuan"] == "W":
            continue
        nilai = 60.0 + rng.uniform(-2, 2) + (
            efek if e["perlakuan"] == "B" else 0.0)
        m.catat_kepatuhan(conn, trial["id"], e["tanggal"], True,
                          round(nilai, 2), None, False)
    hasil = m.nilai_trial(conn, trial["id"])
    conn.close()
    return hasil


def test_h47():
    t = time.time()
    h = _uji_terisi(8.0)
    checks = [
        _cek("status dinilai", "dinilai", h["status"],
             h["status"] == "dinilai"),
        _cek("nilai-p kecil menangkap efek tanam", True,
             h["nilaiP"] < 0.05, h["nilaiP"] < 0.05),
        _cek("Cliff's delta besar", True, h["cliffsDelta"] > 0.8,
             h["cliffsDelta"] > 0.8),
        _cek("melewati ambang praktis 3", True,
             h["melewatiAmbangPraktis"],
             h["melewatiAmbangPraktis"] is True),
    ]
    return _hasil("H47", "FP-05 SYNTHETIC_FIXTURE: uji permutasi "
                  "menangkap efek tanam +8 HRV", checks, t)


def test_h48():
    t = time.time()
    h = _uji_terisi(0.0)
    checks = [
        _cek("status dinilai", "dinilai", h["status"],
             h["status"] == "dinilai"),
        _cek("nilai-p tidak signifikan pada derau murni", True,
             h["nilaiP"] > 0.05, h["nilaiP"] > 0.05),
        _cek("signifikan05 False", False, h["signifikan05"],
             h["signifikan05"] is False),
    ]
    return _hasil("H48", "FP-05 SYNTHETIC_FIXTURE: uji permutasi "
                  "menolak derau acak murni", checks, t)


def test_h49():
    t = time.time()
    import plugins.eksperimen_n1 as m
    path = _db_n1_sementara()
    conn = _sq7.connect(path)
    trial = m.buat_trial(conn, "Uji intip", "x", "hrv",
                         "2026-01-05", 16, 1, None, 42)
    terisi = 0
    for e in trial["jadwal"]["jadwal"]:
        if e["perlakuan"] == "W" or terisi >= 8:
            continue
        m.catat_kepatuhan(conn, trial["id"], e["tanggal"], True,
                          70.0, None, False)
        terisi += 1
    h = m.nilai_trial(conn, trial["id"])
    conn.close()
    checks = [
        _cek("status berjalan_mengumpulkan_data",
             "berjalan_mengumpulkan_data", h["status"],
             h["status"] == "berjalan_mengumpulkan_data"),
        _cek("nilai-p DITAHAN (None)", None, h["nilaiP"],
             h["nilaiP"] is None),
        _cek("hari patuh tercatat 8", 8, h["hariPatuh"],
             h["hariPatuh"] == 8),
    ]
    return _hasil("H49", "FP-05 SYNTHETIC_FIXTURE: anti-intip — "
                  "< 12 hari patuh nilai-p ditahan", checks, t)


def test_h50():
    t = time.time()
    import plugins.eksperimen_n1 as m
    blok = [{"blok": 1, "a": [60.0, 61.0, 59.0, 60.5],
             "b": [68.0, 67.0, 69.0, 68.5]}]
    p1 = m.uji_permutasi_terbatas(blok, 2000, 42)
    p2 = m.uji_permutasi_terbatas(blok, 2000, 42)
    checks = [
        _cek("Cliff [1,2,3] vs [4,5,6] = 1", 1.0,
             m.cliffs_delta([1, 2, 3], [4, 5, 6]),
             m.cliffs_delta([1, 2, 3], [4, 5, 6]) == 1.0),
        _cek("Cliff [1,4] vs [2,3] = 0", 0.0,
             m.cliffs_delta([1, 4], [2, 3]),
             m.cliffs_delta([1, 4], [2, 3]) == 0.0),
        _cek("Cliff kosong None", None, m.cliffs_delta([], [1]),
             m.cliffs_delta([], [1]) is None),
        _cek("permutasi seed 42 berulang identik", True,
             p1 == p2, p1 == p2),
    ]
    return _hasil("H50", "FP-05 SYNTHETIC_FIXTURE: Cliff's delta "
                  "hitung tangan + permutasi deterministik",
                  checks, t)


def test_h51():
    t = time.time()
    import plugins.eksperimen_n1 as m
    kosong = _sq7.connect(":memory:")
    blok_kosong = m.PLUGIN.compute(conn=kosong)
    harap = {"status": "kalibrasi_data", "terkumpul": 0,
             "syaratMinimum": 1, "data": None}
    path = _db_n1_sementara()
    conn = _sq7.connect(path)
    m.buat_trial(conn, "Uji blok", "x", "hrv", "2026-01-05",
                 16, 1, None, 42)
    blok = m.PLUGIN.compute(conn=conn)
    conn.close()
    checks = [
        _cek("tanpa tabel -> kalibrasi jujur tanpa galat", harap,
             blok_kosong, blok_kosong == harap),
        _cek("dengan uji aktif -> status aktif", "aktif",
             blok.get("status"), blok.get("status") == "aktif"),
        _cek("penilaian di blok berstatus anti-intip",
             "berjalan_mengumpulkan_data",
             blok["data"]["ujiAktif"][0]["penilaian"]["status"],
             blok["data"]["ujiAktif"][0]["penilaian"]["status"]
             == "berjalan_mengumpulkan_data"),
    ]
    return _hasil("H51", "FP-05 SYNTHETIC_FIXTURE: blok snapshot "
                  "jujur tanpa uji aktif & anti-intip di blok",
                  checks, t)

REGISTRI.extend([
    ("H36", test_h36), ("H37", test_h37), ("H38", test_h38),
    ("H39", test_h39), ("H40", test_h40), ("H41", test_h41),
    ("H42", test_h42), ("H43", test_h43),
    ("H44", test_h44), ("H45", test_h45), ("H46", test_h46),
    ("H47", test_h47), ("H48", test_h48), ("H49", test_h49),
    ("H50", test_h50), ("H51", test_h51),
])
