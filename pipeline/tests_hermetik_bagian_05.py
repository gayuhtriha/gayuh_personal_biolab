# Bagian 05 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# WP-7 (D177-G): tes hermetik FP-01..FP-03 (H12..H35) — semua
# atas fixture sintetis beku berlabel SYNTHETIC_FIXTURE yang
# dibangun di dalam tes ini; tidak membaca data hidup.

import sqlite3 as _sq5
from datetime import date as _date5, datetime as _dt5
from datetime import timedelta as _td5


def _jendela_rutin(hari_mulai, jumlah, mulai="00:30",
                   selesai="06:30"):
    """Fixture SYNTHETIC_FIXTURE: jendela tidur rutin."""
    out = {}
    for i in range(jumlah):
        d = hari_mulai + _td5(days=i)
        out[d.isoformat()] = (f"{d.isoformat()}T{mulai}:00",
                              f"{d.isoformat()}T{selesai}:00")
    return out


# ---------------- FP-01 sirkadian (H12..H19) ----------------

def test_h12():
    t = time.time()
    import plugins.sirkadian_sri as m
    j = _jendela_rutin(_date5(2026, 1, 5), 14)
    blok = m.PLUGIN.compute(jendela_tidur=j,
                            target_iso="2026-01-18")
    checks = [
        _cek("status aktif", "aktif", blok.get("status"),
             blok.get("status") == "aktif"),
        _cek("SRI14 = 100 untuk tidur identik", 100.0,
             blok["data"]["sri14Hari"],
             blok["data"]["sri14Hari"] == 100.0),
        _cek("pasangan 13", 13, blok["data"]["jumlahPasangan14"],
             blok["data"]["jumlahPasangan14"] == 13),
        _cek("perhatian tenang", "tenang", blok.get(
            "attentionLevel"), blok.get("attentionLevel")
            == "tenang"),
    ]
    return _hasil("H12", "FP-01 SYNTHETIC_FIXTURE: tidur identik "
                  "14 hari -> SRI 100", checks, t)


def test_h13():
    t = time.time()
    import plugins.sirkadian_sri as m
    j = {}
    for i in range(14):
        d = _date5(2026, 1, 5) + _td5(days=i)
        if i % 2 == 0:
            j[d.isoformat()] = (f"{d}T00:30:00", f"{d}T06:30:00")
        else:
            j[d.isoformat()] = (f"{d}T06:30:00", f"{d}T12:30:00")
    blok = m.PLUGIN.compute(jendela_tidur=j,
                            target_iso="2026-01-18")
    sri = blok["data"]["sri14Hari"]
    checks = [
        _cek("SRI14 hitung tangan 0,3 (kisi memuat ekor "
             "interval hari sebelumnya 12:00-12:30)", 0.3, sri,
             abs(sri - 0.3) < 0.6),
        _cek("perhatian pantau (SRI < 70)", "pantau",
             blok.get("attentionLevel"),
             blok.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H13", "FP-01 SYNTHETIC_FIXTURE: tidur "
                  "bergantian 6 jam -> SRI rendah + pantau",
                  checks, t)


def test_h14():
    t = time.time()
    import plugins.sirkadian_sri as m
    j = _jendela_rutin(_date5(2026, 1, 5), 10)
    blok = m.PLUGIN.compute(jendela_tidur=j,
                            target_iso="2026-01-14")
    harap = {"status": "kalibrasi_data", "terkumpul": 10,
             "syaratMinimum": 14, "data": None}
    checks = [_cek("objek kalibrasi persis R-DEV-05", harap, blok,
                   blok == harap)]
    return _hasil("H14", "FP-01 SYNTHETIC_FIXTURE: 10 hari < 14 "
                  "-> objek kalibrasi_data persis", checks, t)


def test_h15():
    t = time.time()
    import plugins.sirkadian_sri as m
    j = {}
    for i in range(14):
        d = _date5(2026, 1, 5) + _td5(days=i)
        if d.weekday() >= 5:
            j[d.isoformat()] = (f"{d}T03:00:00", f"{d}T09:00:00")
        else:
            j[d.isoformat()] = (f"{d}T00:00:00", f"{d}T06:00:00")
    blok = m.PLUGIN.compute(jendela_tidur=j,
                            target_iso="2026-01-18")
    d = blok["data"]
    checks = [
        _cek("jetlag 180 menit", 180.0, d["socialJetlagMenit"],
             d["socialJetlagMenit"] == 180.0),
        _cek("perhatian pantau (jetlag > 90)", "pantau",
             blok.get("attentionLevel"),
             blok.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H15", "FP-01 SYNTHETIC_FIXTURE: titik tengah "
                  "akhir pekan geser 3 jam -> jetlag 180",
                  checks, t)


def test_h16():
    t = time.time()
    import plugins.sirkadian_sri as m
    j = {}
    for i in range(14):
        d = _date5(2026, 1, 5) + _td5(days=i)
        if d.weekday() >= 5:
            j[d.isoformat()] = (f"{d}T03:00:00", f"{d}T09:00:00")
        else:
            j[d.isoformat()] = (f"{d}T00:00:00", f"{d}T06:00:00")
    blok = m.PLUGIN.compute(jendela_tidur=j,
                            target_iso="2026-01-18")
    d = blok["data"]
    checks = [
        _cek("median titik tengah 180 menit", 180.0,
             d["titikTengahTidurMedianMenit"],
             d["titikTengahTidurMedianMenit"] == 180.0),
        _cek("teks jam 03:00", "03:00", d["titikTengahTidurTeks"],
             d["titikTengahTidurTeks"] == "03:00"),
        _cek("median akhir pekan 360", 360.0,
             d["titikTengahAkhirPekanMenit"],
             d["titikTengahAkhirPekanMenit"] == 360.0),
        _cek("median hari kerja 180", 180.0,
             d["titikTengahHariKerjaMenit"],
             d["titikTengahHariKerjaMenit"] == 180.0),
    ]
    return _hasil("H16", "FP-01 SYNTHETIC_FIXTURE: median titik "
                  "tengah tidur per kelompok hari", checks, t)


def test_h17():
    t = time.time()
    import plugins.sirkadian_sri as m
    utama = [(_dt5(2026, 1, 6, 0, 30), _dt5(2026, 1, 6, 6, 30))]
    siang = [(_dt5(2026, 1, 5, 13, 0), _dt5(2026, 1, 5, 14, 0))]
    tanpa = m.buat_kisi_tidur(_date5(2026, 1, 6), utama)
    dengan = m.buat_kisi_tidur(_date5(2026, 1, 6), utama + siang)
    # Kotak tengah 13:30 pada jangkar 12:00 tgl-1 = kotak ke-18.
    checks = [
        _cek("tanpa siang: kotak 13:30 bangun", False, tanpa[18],
             tanpa[18] is False),
        _cek("dengan siang: kotak 13:30 tidur", True, dengan[18],
             dengan[18] is True),
    ]
    return _hasil("H17", "FP-01 SYNTHETIC_FIXTURE: tidur siang "
                  "masuk kisi sirkadian", checks, t)


def test_h18():
    t = time.time()
    import plugins.sirkadian_sri as m
    kisi = m.buat_kisi_tidur(
        _date5(2026, 1, 6),
        [(_dt5(2026, 1, 6, 0, 0), _dt5(2026, 1, 6, 1, 0))])
    checks = [
        _cek("288 kotak per hari", 288, len(kisi),
             len(kisi) == 288),
        _cek("1 jam tidur = 12 kotak", 12, sum(kisi),
             sum(kisi) == 12),
    ]
    return _hasil("H18", "FP-01 SYNTHETIC_FIXTURE: resolusi kisi "
                  "5 menit (288 kotak, 12 per jam)", checks, t)


def test_h19():
    t = time.time()
    import plugins  # noqa: F401  (memicu pendaftaran resmi)
    from feature_plugin import REGISTRI_PLUGIN
    ada = REGISTRI_PLUGIN.ada("FP-01-sirkadian-sri")
    p = REGISTRI_PLUGIN.ambil("FP-01-sirkadian-sri")
    checks = [
        _cek("terdaftar di registri pusat", True, ada, ada),
        _cek("kata kunci memuat sirkadian", True,
             "sirkadian" in p.chat_keywords,
             "sirkadian" in p.chat_keywords),
        _cek(">= 8 tes hermetik dinyatakan", True,
             len(p.hermetic_tests) >= 8,
             len(p.hermetic_tests) >= 8),
        _cek("syarat minimum 14", 14,
             p.min_data_requirements[
                 "hariBerjendelaTidurDalam28Hari"],
             p.min_data_requirements[
                 "hariBerjendelaTidurDalam28Hari"] == 14),
    ]
    return _hasil("H19", "FP-01: kontrak FeaturePlugin + registri "
                  "pusat sah", checks, t)


# ---------------- FP-02 intermiten (H20..H27) ----------------

def _db_intermiten_kosong():
    conn = _sq5.connect(":memory:")
    conn.execute("CREATE TABLE daily (date TEXT, "
                 "sleep_start_local TEXT, sleep_end_local TEXT)")
    conn.execute("CREATE TABLE activities (id INTEGER, name TEXT,"
                 " type TEXT, start_local TEXT,"
                 " duration_seconds REAL, avg_hr REAL,"
                 " max_hr REAL, deleted_in_garmin INTEGER)")
    conn.execute("CREATE TABLE activity_series ("
                 "activity_id INTEGER, series_json TEXT)")
    conn.execute("CREATE TABLE hr_series (epoch_ms INTEGER,"
                 " bpm INTEGER)")
    return conn


def test_h20():
    t = time.time()
    import plugins.olahraga_intermiten as m
    ep, tk = m.hitung_lonjakan([100, 170, 180, 100, 175, 100],
                               165.75)
    checks = [
        _cek("2 episode lonjakan", 2, ep, ep == 2),
        _cek("3 titik di atas ambang", 3, tk, tk == 3),
        _cek("seri kosong -> 0", (0, 0), m.hitung_lonjakan([], 1),
             m.hitung_lonjakan([], 1) == (0, 0)),
    ]
    return _hasil("H20", "FP-02 SYNTHETIC_FIXTURE: hitung episode "
                  "lonjakan anaerobik", checks, t)


def test_h21():
    t = time.time()
    import plugins.olahraga_intermiten as m
    hrs = [100.0] * 61
    hrs[10] = 190.0
    hrs[11] = 170.0
    hrr = m.hitung_hrr(hrs, 3600)
    checks = [
        _cek("puncak 190", 190.0, hrr["puncakBpm"],
             hrr["puncakBpm"] == 190.0),
        _cek("jeda titik 60 detik", 60.0, hrr["jedaTitikDetik"],
             hrr["jedaTitikDetik"] == 60.0),
        _cek("HRR 60 detik = 20 bpm", 20.0, hrr["hrr60DetikBpm"],
             hrr["hrr60DetikBpm"] == 20.0),
    ]
    return _hasil("H21", "FP-02 SYNTHETIC_FIXTURE: HRR sesudah "
                  "puncak dari seri sintetis", checks, t)


def test_h22():
    t = time.time()
    import plugins.olahraga_intermiten as m
    akhir = 1_800_000_000_000
    titik = []
    for i in range(121):  # 4 jam, titik tiap 2 menit
        ms = akhir + i * 120000
        bpm = 50 if i >= 60 else 100  # turun menetap pd jam ke-2
        titik.append((ms, bpm))
    lag = m.cari_lag_pendinginan(titik, akhir, 57.0)
    checks = [_cek("lag tepat 2,0 jam", 2.0, lag, lag == 2.0)]
    return _hasil("H22", "FP-02 SYNTHETIC_FIXTURE: lag "
                  "pendinginan ditemukan tepat", checks, t)


def test_h23():
    t = time.time()
    import plugins.olahraga_intermiten as m
    akhir = 1_800_000_000_000
    titik = []
    for i in range(121):
        ms = akhir + i * 120000
        bpm = 50 if (i % 20) < 5 else 100  # celup 10 mnt saja
        titik.append((ms, bpm))
    lag = m.cari_lag_pendinginan(titik, akhir, 57.0)
    checks = [_cek("celup < 20 menit -> lag None", None, lag,
                   lag is None)]
    return _hasil("H23", "FP-02 SYNTHETIC_FIXTURE: penurunan "
                  "singkat bukan pendinginan menetap", checks, t)


