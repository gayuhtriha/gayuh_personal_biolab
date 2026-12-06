# Bagian 08 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# WP-8 (D178-G) lanjutan bagian 07: tes FP-06 (H52..H59) dan
# penjaga __main__ yang dipindah ke berkas bagian TERAKHIR
# (penjaga di bagian lebih awal menembak sebelum bagian
# sesudahnya termuat).

# ---------------- FP-06 overreaching (H52..H59) ----------------

def _seri_hrv6(mode, n=42):
    r = _rand7.Random(3)
    out = {}
    d0 = _date7(2026, 1, 1)
    for i in range(n):
        d = (d0 + _td7(days=i)).isoformat()
        if mode == "saturasi" and i >= n - 7:
            out[d] = 66.0 + [0, .2, -.2, .1, 0, .3, -.1][i - (n - 7)]
        else:
            out[d] = 60.0 * _math7.exp(
                0.10 * _math7.sin(i * 1.7) + r.uniform(-0.04, 0.04))
    return out


def _seri_trimp6(spike=True, n=42):
    out = {}
    d0 = _date7(2026, 1, 1)
    for i in range(n):
        out[(d0 + _td7(days=i)).isoformat()] = \
            120.0 if (spike and i >= n - 7) else 10.0
    return out


_TGT6 = "2026-02-11"


def test_h52():
    t = time.time()
    import plugins.detektor_overreaching as m
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso=_TGT6,
                         seri_hrv=_seri_hrv6("saturasi"),
                         seri_trimp=_seri_trimp6(True),
                         catatan_perasaan={})
    d = b["data"]
    checks = [
        _cek("sinyal saturasi MENYALA", True,
             d["sinyalSaturasiParasimpatik"],
             d["sinyalSaturasiParasimpatik"] is True),
        _cek("perhatian tinggi", "tinggi", b.get("attentionLevel"),
             b.get("attentionLevel") == "tinggi"),
        _cek("3/3 syarat terpenuhi", 3, d["jumlahSyaratTerpenuhi"],
             d["jumlahSyaratTerpenuhi"] == 3),
        _cek("z_CV < -1,5", True,
             d["syarat"]["cvMenyempitTajam"]["zCv"] < -1.5,
             d["syarat"]["cvMenyempitTajam"]["zCv"] < -1.5),
    ]
    return _hasil("H52", "FP-06 SYNTHETIC_FIXTURE: saturasi "
                  "parasimpatik sintetis menyalakan sinyal",
                  checks, t)


def test_h53():
    t = time.time()
    import plugins.detektor_overreaching as m
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso=_TGT6,
                         seri_hrv=_seri_hrv6("normal"),
                         seri_trimp=_seri_trimp6(True),
                         catatan_perasaan={})
    d = b["data"]
    checks = [
        _cek("sinyal TIDAK menyala pada beban tinggi biasa",
             False, d["sinyalSaturasiParasimpatik"],
             d["sinyalSaturasiParasimpatik"] is False),
        _cek("CV tidak menyempit (z_CV > -1,5)", True,
             d["syarat"]["cvMenyempitTajam"]["zCv"] > -1.5,
             d["syarat"]["cvMenyempitTajam"]["zCv"] > -1.5),
        _cek("syarat CV tidak terpenuhi", False,
             d["syarat"]["cvMenyempitTajam"]["terpenuhi"],
             d["syarat"]["cvMenyempitTajam"]["terpenuhi"] is False),
    ]
    return _hasil("H53", "FP-06 SYNTHETIC_FIXTURE: beban tinggi "
                  "dengan CV normal tidak menyalakan sinyal",
                  checks, t)


def test_h54():
    t = time.time()
    import plugins.detektor_overreaching as m
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso=_TGT6,
                         seri_hrv=_seri_hrv6("normal"),
                         seri_trimp=_seri_trimp6(False),
                         catatan_perasaan={})
    checks = [
        _cek("status persis kalibrasi persepsi",
             "aktif_objektif_kalibrasi_persepsi", b.get("status"),
             b.get("status")
             == "aktif_objektif_kalibrasi_persepsi"),
        _cek("penghitung 0/10", "0/10",
             b["data"]["persepsi"]["penghitungTeks"],
             b["data"]["persepsi"]["penghitungTeks"] == "0/10"),
        _cek("persepsi belum siap digabungkan", False,
             b["data"]["persepsi"]["siapDigabungkan"],
             b["data"]["persepsi"]["siapDigabungkan"] is False),
    ]
    return _hasil("H54", "FP-06 SYNTHETIC_FIXTURE: status & "
                  "penghitung persepsi jujur tanpa catatan",
                  checks, t)


def test_h55():
    t = time.time()
    import plugins.detektor_overreaching as m
    cv_konstan = m.cv_hrv_robust([3.9] * 7)
    # Hitung tangan: median 3,9; MAD 0,05; sd 0,07413;
    # CV = 0,07413 / 3,9 = 0,019008.
    cv_contoh = m.cv_hrv_robust(
        [3.8, 3.9, 4.0, 3.85, 3.95, 3.9, 3.88])
    checks = [
        _cek("CV deret konstan = 0", 0.0, cv_konstan,
             cv_konstan == 0.0),
        _cek("CV contoh == hitung tangan 0,019008", 0.019008,
             round(cv_contoh, 6),
             abs(cv_contoh - 0.019008) < 1e-5),
        _cek("CV < 5 nilai -> None", None,
             m.cv_hrv_robust([3.9, 3.8]),
             m.cv_hrv_robust([3.9, 3.8]) is None),
    ]
    return _hasil("H55", "FP-06 SYNTHETIC_FIXTURE: CV HRV robust "
                  "(MAD/median atas ln HRV) hitung tangan",
                  checks, t)


def test_h56():
    t = time.time()
    import plugins.detektor_overreaching as m
    dist = [float(x) for x in range(1, 11)]
    z_tengah, med, sd = m.z_dari_distribusi(5.5, dist)
    # Hitung tangan: median 5,5; MAD 2,5; sd = 2,5 x 1,4826.
    z_atas, _m2, _s2 = m.z_dari_distribusi(5.5 + 3.7065, dist)
    checks = [
        _cek("median distribusi 5,5", 5.5, med, med == 5.5),
        _cek("sd robust = 2,5 x 1,4826", 3.7065, round(sd, 4),
             round(sd, 4) == 3.7065),
        _cek("z pada median = 0", 0.0, z_tengah, z_tengah == 0.0),
        _cek("z pada median+1sd = 1", 1.0, round(z_atas, 6),
             abs(z_atas - 1.0) < 1e-6),
    ]
    return _hasil("H56", "FP-06 SYNTHETIC_FIXTURE: z dari "
                  "distribusi robust hitung tangan", checks, t)


def test_h57():
    t = time.time()
    import plugins.detektor_overreaching as m
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso=_TGT6,
                         seri_hrv=_seri_hrv6("normal"),
                         seri_trimp=_seri_trimp6(True),
                         catatan_perasaan={})
    checks = [
        _cek("tepat 2 syarat terpenuhi", 2,
             b["data"]["jumlahSyaratTerpenuhi"],
             b["data"]["jumlahSyaratTerpenuhi"] == 2),
        _cek("perhatian pantau", "pantau", b.get("attentionLevel"),
             b.get("attentionLevel") == "pantau"),
    ]
    return _hasil("H57", "FP-06 SYNTHETIC_FIXTURE: dua dari tiga "
                  "syarat -> perhatian pantau", checks, t)


def test_h58():
    t = time.time()
    import plugins.detektor_overreaching as m
    seri = {( _date7(2026, 1, 1) + _td7(days=i)).isoformat():
            60.0 for i in range(20)}
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso="2026-01-20",
                         seri_hrv=seri, seri_trimp={},
                         catatan_perasaan={})
    harap = {"status": "kalibrasi_data", "terkumpul": 20,
             "syaratMinimum": 28, "data": None}
    checks = [_cek("20 hari HRV < 28 -> objek kalibrasi persis",
                   harap, b, b == harap)]
    return _hasil("H58", "FP-06 SYNTHETIC_FIXTURE: gerbang "
                  "kecukupan jujur R-DEV-05", checks, t)


def test_h59():
    t = time.time()
    import plugins.detektor_overreaching as m
    per = {(_date7(2026, 1, 20) + _td7(days=i)).isoformat(): 2.0
           for i in range(12)}
    b = m.PLUGIN.compute(cfg=_cfg7(), target_iso=_TGT6,
                         seri_hrv=_seri_hrv6("saturasi"),
                         seri_trimp=_seri_trimp6(True),
                         catatan_perasaan=per)
    tenang = m.PLUGIN.compute(
        cfg=_cfg7(), target_iso=_TGT6,
        seri_hrv=_seri_hrv6("normal"), seri_trimp=_seri_trimp6(False),
        catatan_perasaan=per)
    checks = [
        _cek("persepsi >= 10 -> status aktif", "aktif",
             b.get("status"), b.get("status") == "aktif"),
        _cek("penghitung 12/10", "12/10",
             b["data"]["persepsi"]["penghitungTeks"],
             b["data"]["persepsi"]["penghitungTeks"] == "12/10"),
        _cek("rata-rata 3 terakhir 2,0 menguatkan", True,
             b["data"]["persepsi"]["menguatkanSinyal"],
             b["data"]["persepsi"]["menguatkanSinyal"] is True),
        _cek("persepsi buruk sendiri TIDAK menyalakan sinyal",
             False, tenang["data"]["sinyalSaturasiParasimpatik"],
             tenang["data"]["sinyalSaturasiParasimpatik"] is False),
    ]
    return _hasil("H59", "FP-06 SYNTHETIC_FIXTURE: persepsi siap "
                  "digabungkan & tidak menyalakan sinyal sendiri",
                  checks, t)


REGISTRI.extend([
    ("H52", test_h52), ("H53", test_h53), ("H54", test_h54),
    ("H55", test_h55), ("H56", test_h56), ("H57", test_h57),
    ("H58", test_h58), ("H59", test_h59),
])

# Penjaga __main__ pindah ke tests_hermetik_bagian_09.py (WP-9):
# penjaga harus berada di berkas bagian TERAKHIR agar seluruh
# registri termuat sebelum main() berjalan.
