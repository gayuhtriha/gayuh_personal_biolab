# Bagian 10 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# D190-G (keputusan user): penguncian daftar ID/jumlah pola
# keluarga W yang tetap DIPINDAH dari tes keadaan live T113 ke
# fikstur sintetis beku di lapisan ini (H72). Tes keadaan live
# kini memakai invarian dinamis dua lapis; angka tetap hanya
# sah di atas data rekaan yang tidak pernah berubah ini.
# Semua fixture SYNTHETIC_FIXTURE — tidak ada data hidup.

import random as _rnd10
from datetime import date as _date10, timedelta as _td10


def _db_h72():
    """Basis data sintetis deterministik untuk pola_wawasan:
    70 hari berurutan (2026-01-01 s.d. 2026-03-11) dengan
    generator acak berpembenihan tetap. Napas tidur (resp)
    digambar lebih dulu tiap hari; HRV diturunkan darinya
    berlawanan arah kuat dan detak istirahat searah kuat
    (plus derau kecil dari generator yang sama); seluruh
    metrik lain tetap (konstanta) sehingga korelasinya tidak
    terhitung dan polanya tertahan. Tanpa aktivitas."""
    jalur = Path(tempfile.mkdtemp(prefix="h72-")) / "history.db"
    conn = sqlite3.connect(str(jalur))
    conn.execute(
        "CREATE TABLE daily (date TEXT, steps REAL, "
        "stress_avg REAL, stress_max REAL, sleep_seconds REAL, "
        "sleep_score REAL, hrv_last_night REAL, resting_hr REAL, "
        "respirasi_tidur REAL, sleep_deep_seconds REAL, "
        "sleep_awake_seconds REAL, intensity_total REAL, "
        "bb_drained REAL, bb_min REAL, sleep_avg_spo2 REAL)")
    conn.execute(
        "CREATE TABLE activities (id INTEGER, start_local TEXT, "
        "duration_seconds REAL, avg_hr REAL)")
    rng = _rnd10.Random(20261206)
    for i in range(70):
        tgl = (_date10(2026, 1, 1) + _td10(days=i)).isoformat()
        resp = rng.uniform(12.0, 16.0)
        hrv = 125.0 - 6.0 * resp + rng.uniform(-3.0, 3.0)
        rhr = 18.0 + 3.0 * resp + rng.uniform(-2.0, 2.0)
        conn.execute(
            "INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?,?,"
            "?,?,?,?,?)",
            (tgl, 8000, 40, 60, 25200, 80, hrv, rhr, resp,
             7200, 1800, 30, 50, 20, 98))
    conn.commit()
    return conn


def _blok_h72():
    import pola_wawasan as _pw10
    conn = _db_h72()
    try:
        registri = str(Path(tempfile.mkdtemp(prefix="h72r-"))
                       / "REGISTRI_EVALUASI.json")
        return _pw10.compute_block(
            conn, terbit_sebelumnya=set(), berkas_vonis=False,
            path_registri=registri)
    finally:
        conn.close()


def test_h72():
    """D190-G: hitungan kode pola_wawasan atas fikstur
    sintetis beku — daftar ID terbit + jumlah diuji/terbit/
    ditahan DIPATOK di sini (bukan di tes live). Angka patokan
    adalah hasil hitungan kode atas fikstur ini sendiri:
    hanya dua hubungan yang dibangun kuat (napas tidur ->
    HRV malam yang sama, W05b, berlawanan arah; napas tidur
    -> detak istirahat pagi yang sama, W05a, searah) yang
    lolos gerbang statistik + ambang lama + stabilitas
    sekuensial (nilai-q jalur cepat); 28 pola lain tertahan
    karena metriknya konstan / tanpa pasangan."""
    t = time.time()
    b1 = _blok_h72()
    b2 = _blok_h72()
    tupel = lambda b: [(p["id"], p["kekuatan"], p["sk95"],
                        p["pFdr"]) for p in b["pola"]]
    ids = sorted(p["id"] for p in b1["pola"])
    gerbang_ok = all(
        isinstance(p.get("jumlahPasanganEfektif"), (int, float))
        and p["jumlahPasanganEfektif"] >= 20
        and isinstance(p.get("sk95"), list)
        and not (p["sk95"][0] <= 0 <= p["sk95"][1])
        and isinstance(p.get("pFdr"), (int, float))
        and p["pFdr"] < 0.05
        for p in b1["pola"])
    checks = [
        _cek("deterministik: dua bangun fikstur + dua hitungan "
             "identik persis (tupel pola + hitungan)",
             tupel(b1), tupel(b2),
             tupel(b1) == tupel(b2)
             and b1["jumlahDiuji"] == b2["jumlahDiuji"]
             and b1["jumlahTerbit"] == b2["jumlahTerbit"]
             and b1["jumlahDitahan"] == b2["jumlahDitahan"]),
        _cek("jumlah pola diuji pada fikstur beku", 30,
             b1["jumlahDiuji"], b1["jumlahDiuji"] == 30),
        _cek("daftar ID terbit beku pada fikstur: W05a + W05b",
             "W05a W05b", " ".join(ids),
             ids == ["W05a", "W05b"]),
        _cek("jumlah terbit/ditahan beku pada fikstur: 2/28",
             "2/28",
             f"{b1['jumlahTerbit']}/{b1['jumlahDitahan']}",
             b1["jumlahTerbit"] == 2
             and b1["jumlahDitahan"] == 28
             and b1["jumlahTerbit"] + b1["jumlahDitahan"]
             == b1["jumlahDiuji"]),
        _cek("arah dua pola beku: W05a positif, W05b negatif",
             "W05a>0, W05b<0",
             {p["id"]: p["kekuatan"] for p in b1["pola"]},
             {p["id"]: p["kekuatan"]
              for p in b1["pola"]}.get("W05a", 0) > 0
             and {p["id"]: p["kekuatan"]
                  for p in b1["pola"]}.get("W05b", 0) < 0),
        _cek("pola terbit fikstur lolos gerbang terdaftar "
             "(ESS >= 20, SK tidak menyentuh 0, pFdr < 0,05)",
             True, gerbang_ok, gerbang_ok),
        _cek("selisih vonis berkas pada fikstur kosong "
             "(pembandingan berkas dimatikan eksplisit)",
             [], b1["selisihVonisBerkas"],
             b1["selisihVonisBerkas"] == []),
    ]
    return _hasil("H72", "D190-G SYNTHETIC_FIXTURE: "
                  "pola_wawasan atas basis data rekaan beku — "
                  "daftar ID terbit (W05a, W05b) + jumlah "
                  "30 diuji / 2 terbit / 28 ditahan dipatok di "
                  "lapisan hermetik, deterministik dua jalan",
                  checks, t)


REGISTRI.extend([
    ("H72", test_h72),
])


# Penjaga __main__ dipindah ke akhir berkas bagian terakhir
# (tests_hermetik_bagian_11.py, D191-G) — mekanis, tanpa
# perubahan isi tes.
