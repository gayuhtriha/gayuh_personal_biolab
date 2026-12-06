# Bagian 04 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang nama modul
# tests_hermetik, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_h09():
    """Exit Gate WP-4 (c): penjaga resolusi konformal — pada
    n kalibrasi kecil yang melanggar 1/(n+1) <= alpha, radar
    mengeluarkan status jujur kalibrasi_data dan TIDAK
    menerbitkan ambang; pada n cukup, ambang kuantil keluar
    dan cocok hitung tangan; e-value sekuensial cocok rumus."""
    t = time.time()
    import konformal_radar as kr
    kecil = kr.ambang_konformal([float(i) for i in range(1, 10)],
                                alpha=0.05)
    besar = kr.ambang_konformal([float(i) for i in range(1, 100)],
                                alpha=0.10)
    baris = [{"tanggal": f"2026-01-{d:02d}", "skor": 1.0,
              "jumlahSinyalAktif": 0, "statusRadar": "tenang"}
             for d in range(1, 21)]
    baris.append({"tanggal": "2026-01-21", "skor": 5.0,
                  "jumlahSinyalAktif": 2, "statusRadar": "waspada"})
    ev = kr.evaluasi_sekuensial(baris)
    hari21 = ev[-1]
    checks = [
        _cek("penjaga: n=9, alpha 0,05 -> 1/10=0,1 > 0,05 "
             "melanggar",
             False, kr.syarat_resolusi_terpenuhi(9, 0.05),
             kr.syarat_resolusi_terpenuhi(9, 0.05) is False),
        _cek("n kecil melanggar: status kalibrasi_data + "
             "ambang None + alasan berangka",
             "kalibrasi_data/None/alasan",
             f"{kecil.get('status')}/{kecil.get('ambang')}/"
             f"{bool(kecil.get('alasan'))}",
             kecil.get("status") == "kalibrasi_data"
             and kecil.get("ambang") is None
             and kecil.get("aktif") is False
             and "1/10" in (kecil.get("alasan") or "")),
        _cek("penjaga: n=99, alpha 0,10 -> 1/100=0,01 <= 0,10 "
             "terpenuhi",
             True, kr.syarat_resolusi_terpenuhi(99, 0.10),
             kr.syarat_resolusi_terpenuhi(99, 0.10) is True),
        _cek("n cukup: ambang kuantil = nilai urut ke-90 dari "
             "1..99 (hitung tangan: ceil(100x0,9)=90)",
             "90.0", besar.get("ambang"),
             besar.get("aktif") is True
             and besar.get("ambang") == 90.0),
        _cek("sekuensial: hari ke-21 (skor 5 vs kalibrasi 20 x "
             "1,0) anomali, p=1/21, e=0,5/sqrt(p)=2,29",
             "aktif/True/0.0476/2.291",
             f"{hari21.get('statusKalibrasi')}/"
             f"{hari21.get('anomali')}/{hari21.get('pKonformal')}"
             f"/{hari21.get('eValue')}",
             hari21.get("statusKalibrasi") == "aktif"
             and hari21.get("anomali") is True
             and abs(hari21.get("pKonformal") - 0.0476) < 0.001
             and abs(hari21.get("eValue") - 2.291) < 0.01),
        _cek("sekuensial: hari awal < 14 kalibrasi berstatus "
             "belum_dinilai (bukan anomali karangan)",
             "belum_dinilai/None",
             f"{ev[0].get('statusKalibrasi')}/{ev[0].get('anomali')}",
             ev[0].get("statusKalibrasi") == "belum_dinilai"
             and ev[0].get("anomali") is None),
        _cek("batas inklusif: n=9, alpha 0,10 -> 1/10 <= 0,10 "
             "terpenuhi",
             True, kr.syarat_resolusi_terpenuhi(9, 0.10),
             kr.syarat_resolusi_terpenuhi(9, 0.10) is True),
    ]
    return _hasil("H09", "WP-4 Exit Gate (c): penjaga resolusi "
                  "konformal — n kecil berstatus kalibrasi_data "
                  "tanpa ambang; n cukup menerbitkan ambang "
                  "kuantil (D173-G)", checks, t)


def test_h10():
    """Exit Gate WP-4 (d): ACWR EWMA tak-terkopel — rasio =
    ATL (EWMA 7 hari) / CTL (EWMA 28 hari) atas fixture seri
    beban yang nilai benarnya dihitung ulang independen di
    tes ini (rekurens EWMA ditulis ulang dari definisinya);
    berbeda dari rasio rata-rata sederhana lama; dan skor
    kesiapan fixture tetap memakai bobot resmi + potongan
    maksimum 33 yang sama."""
    t = time.time()
    import math as _m
    from datetime import date as _date, timedelta as _td
    import beban_trimp as bt
    import kesiapan as ks
    # Fixture seri: 33 hari beban 10 lalu 7 hari beban 30.
    awal = _date(2026, 11, 1)
    seri = {}
    for i in range(40):
        seri[(awal + _td(days=i)).isoformat()] = 10.0 if i < 33 else 30.0
    target = (awal + _td(days=39)).isoformat()

    def ewma_independen(tau):
        alpha = 1.0 - _m.exp(-1.0 / tau)
        v = 0.0
        for d in sorted(seri):
            v = v + (seri[d] - v) * alpha
        return v

    atl_h = ewma_independen(7)
    ctl_h = ewma_independen(28)
    rasio_h = round(atl_h / ctl_h, 3)
    ew = bt.acwr_ewma(seri, target)
    rata7 = sum(list(seri.values())[-7:]) / 7
    rata28 = sum(list(seri.values())[-28:]) / 28
    rasio_lama = round(rata7 / rata28, 3)
    checks = [
        _cek("ATL EWMA tau 7 cocok hitung independen",
             f"{round(atl_h, 2)}", ew.get("atlEwma"),
             abs(ew["atlEwma"] - round(atl_h, 2)) <= 0.011),
        _cek("CTL EWMA tau 28 cocok hitung independen",
             f"{round(ctl_h, 2)}", ew.get("ctlEwma"),
             abs(ew["ctlEwma"] - round(ctl_h, 2)) <= 0.011),
        _cek("rasio ACWR = ATL EWMA / CTL EWMA (independen)",
             f"{rasio_h}", ew.get("rasio"),
             ew.get("rasio") is not None
             and abs(ew["rasio"] - rasio_h) <= 0.002),
        _cek("rasio EWMA berbeda dari rasio rata-rata "
             "sederhana lama (tak-terkopel terbukti berubah)",
             f"EWMA {rasio_h} != lama {rasio_lama}",
             f"{ew.get('rasio')} vs {rasio_lama}",
             ew.get("rasio") is not None
             and abs(ew["rasio"] - rasio_lama) > 0.01),
        _cek("bobot kesiapan utuh: HRV 0,35 / RHR 0,20 / "
             "Tidur 0,25 / Beban 0,15 / Respirasi 0,05",
             "{'hrv': 0.35, 'rhr': 0.2, 'tidur': 0.25, "
             "'beban': 0.15, 'respirasi': 0.05}",
             f"{ks.BOBOT}",
             ks.BOBOT == {"hrv": 0.35, "rhr": 0.20, "tidur": 0.25,
                          "beban": 0.15, "respirasi": 0.05}),
        _cek("rumus komponen beban utuh pada ACWR "
             "1,0/0,5/1,65/2,0 -> 100/80/50/0",
             "100/80/50/0",
             f"{ks._skor_beban(1.0)}/{ks._skor_beban(0.5)}/"
             f"{ks._skor_beban(1.65)}/{ks._skor_beban(2.0)}",
             ks._skor_beban(1.0) == 100.0
             and ks._skor_beban(0.5) == 80.0
             and abs(ks._skor_beban(1.65) - 50.0) < 0.01
             and ks._skor_beban(2.0) == 0.0),
    ]
    # Fixture kesiapan penuh: DB ingatan, beban konstan harian
    # + z HRV -2,5 (batas aktif) -> skor terpotong maks 33;
    # komponen beban memakai ACWR EWMA blok beban yang sama.
    import sqlite3 as _sq
    import config_store as _cs
    cfg = _cs.read_config()
    c = _sq.connect(":memory:")
    c.execute("CREATE TABLE daily (date TEXT, steps INTEGER, "
              "resting_hr INTEGER, sleep_seconds INTEGER, "
              "sleep_start_local TEXT, sleep_end_local TEXT, "
              "bb_charged INTEGER, hrv_last_night REAL, "
              "respirasi_tidur REAL, stress_avg INTEGER)")
    c.execute("CREATE TABLE activities (id INTEGER, name TEXT, "
              "type TEXT, start_local TEXT, duration_seconds REAL, "
              "avg_hr REAL, deleted_in_garmin INTEGER)")
    c.execute("CREATE TABLE activity_series (activity_id INTEGER, "
              "series_json TEXT)")
    c.execute("CREATE TABLE hr_series (date TEXT, epoch_ms INTEGER, "
              "bpm INTEGER)")
    c.execute("CREATE TABLE life_events (tanggal TEXT, "
              "tipe_event TEXT, label TEXT, kecualikan_baseline "
              "INTEGER)")
    c.execute("CREATE TABLE derived_daily (date TEXT, metric TEXT, "
              "nilai REAL, baseline REAL, sd_robust REAL, "
              "z_score REAL, n_valid INTEGER, status TEXT)")
    c.execute("CREATE TABLE completeness (date TEXT, "
              "status_siang TEXT)")
    c.execute("CREATE TABLE date_finality (date TEXT, status TEXT)")
    d0 = _date(2026, 11, 1)
    tgt = _date(2026, 12, 10)
    d, i = d0, 0
    while d <= tgt:
        iso = d.isoformat()
        c.execute("INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?,?)",
                  (iso, 6000, 50, 25200, f"{iso}T00:30:00+07:00",
                   f"{iso}T07:30:00+07:00", 60, 90.0, 14.0, 30))
        c.execute("INSERT INTO activities VALUES (?,?,?,?,?,?,?)",
                  (1000 + i, "Lari", "running", f"{iso}T08:00:00",
                   3600, 150, 0))
        i += 1
        d += _td(days=1)
    for metrik, nilai, base_, z in (("hrv", 60.0, 90.0, -2.5),
                                    ("rhr", 50.0, 50.0, 0.0),
                                    ("respirasi", 14.0, 14.0, 0.0)):
        c.execute("INSERT INTO derived_daily VALUES (?,?,?,?,?,?,?,?)",
                  (tgt.isoformat(), metrik, nilai, base_, 10.0, z,
                   25, "aktif"))
    k = ks.compute_block(c, cfg, tgt.isoformat())
    blk_beban = bt.compute_block(c, cfg, tgt.isoformat())
    seri_live = bt.daily_trimp(c, cfg)

    def ewma_dari_seri(tau):
        alpha = 1.0 - _m.exp(-1.0 / tau)
        v = 0.0
        for dd in sorted(seri_live):
            if dd <= tgt.isoformat():
                v = v + (seri_live[dd] - v) * alpha
        return v

    rasio_live_h = round(ewma_dari_seri(7) / ewma_dari_seri(28), 3)
    komp_beban = (k.get("komponen") or {}).get("beban") or {}
    checks += [
        _cek("kesiapan fixture: batas HRV aktif -> skor "
             "terpotong maks 33 (potongan sama)",
             "<= 33 + batas aktif",
             f"{k.get('skor')} / {(k.get('batasMaks') or {}).get('aktif')}",
             k.get("status") == "aktif" and k.get("skor") is not None
             and k["skor"] <= 33
             and (k.get("batasMaks") or {}).get("aktif") is True),
        _cek("kesiapan fixture: bobotDipakai jumlah 1,0 dengan "
             "bobot resmi",
             "1.0", f"{sum((k.get('bobotDipakai') or {}).values())}",
             abs(sum((k.get("bobotDipakai") or {}).values()) - 1.0)
             < 1e-9),
        _cek("kesiapan fixture: ACWR komponen beban = rasio "
             "EWMA independen dari seri TRIMP fixture",
             f"{rasio_live_h}",
             f"{komp_beban.get('acwr')} (blok {blk_beban.get('acwr')})",
             komp_beban.get("acwr") is not None
             and abs(komp_beban["acwr"] - rasio_live_h) <= 0.002
             and blk_beban.get("acwr") == komp_beban.get("acwr")),
    ]
    c.close()
    return _hasil("H10", "WP-4 Exit Gate (d): ACWR EWMA "
                  "tak-terkopel ATL/CTL cocok hitung independen; "
                  "bobot kesiapan + potongan 33 utuh (D173-G)",
                  checks, t)


def test_h11():
    """Stabilitas sekuensial WP-4 (D173-G): pola BARU yang
    lolos gerbang pada evaluasi pertama dengan q > 0,025
    TERTAHAN stabilitas (terlihat, bukan hilang); lolos pada
    evaluasi kedua berjarak >= 7 hari; jalur cepat q <= 0,025
    terbit pada evaluasi pertama; pola yang sudah terbit
    sebelumnya tidak ditahan; registri persisten pulang-pergi
    utuh. Kedua keluarga (P lewat terapkan_penegakan, W lewat
    terapkan_penegakan_wawasan)."""
    t = time.time()
    import periksa_pola as pp
    import pola_wawasan as pw
    hasil_p = [{"id": "BARU1", "status": "TERBIT"}]
    gerbang_ok = {"tersedia": True, "alasan": None, "hasil": {
        "BARU1": {"lolosGerbang": True, "alasanDitahan": [],
                  "pFdr": 0.04}}}
    st1 = pp.state_evaluasi_termasuk(
        {}, [("penghubungKejadian", "BARU1")], "2026-12-01")
    kep1 = pp.terapkan_penegakan(hasil_p, gerbang_ok, set(),
                                 stabilitas=st1,
                                 peta_q={"BARU1": 0.04})
    st2 = pp.state_evaluasi_termasuk(
        st1, [("penghubungKejadian", "BARU1")], "2026-12-08")
    kep2 = pp.terapkan_penegakan(hasil_p, gerbang_ok, set(),
                                 stabilitas=st2,
                                 peta_q={"BARU1": 0.04})
    kep_cepat = pp.terapkan_penegakan(
        hasil_p, gerbang_ok, set(), stabilitas=st1,
        peta_q={"BARU1": 0.02})
    kep_lama = pp.terapkan_penegakan(
        hasil_p, gerbang_ok, {"BARU1"}, stabilitas=st1,
        peta_q={"BARU1": 0.04})
    ring2 = pp.ringkasan_penegakan(kep1)
    # Keluarga W: jalur yang sama lewat penegakan wawasan.
    verdicts_w = [{"id": "WBARU", "rho": 0.5, "n": 40,
                   "lolosGerbang": True, "alasanDitahanGerbang": [],
                   "pFdr": 0.04}]
    stw1 = pp.state_evaluasi_termasuk(
        {}, [("wawasanPertama", "WBARU")], "2026-12-01")
    kepw1 = pw.terapkan_penegakan_wawasan(
        verdicts_w, True, None, set(), stabilitas=stw1)
    stw2 = pp.state_evaluasi_termasuk(
        stw1, [("wawasanPertama", "WBARU")], "2026-12-09")
    kepw2 = pw.terapkan_penegakan_wawasan(
        verdicts_w, True, None, set(), stabilitas=stw2)
    # Registri persisten pulang-pergi di berkas sementara.
    tmp_reg = Path(tempfile.mkdtemp(prefix="h11-registri-")) \
        / "REGISTRI_EVALUASI_POLA.json"
    pp.simpan_registri_evaluasi(st2, tmp_reg)
    baca = pp.baca_registri_evaluasi(tmp_reg)
    e_baca = baca.get("penghubungKejadian:BARU1") or {}
    # Evaluasi tanggal sama tidak dihitung dua kali.
    st_sama = pp.state_evaluasi_termasuk(
        st1, [("penghubungKejadian", "BARU1")], "2026-12-01")
    checks = [
        _cek("P evaluasi pertama q=0,04: tertahan stabilitas "
             "(terlihat beralasan)",
             "DITAHAN STABILITAS SEKUENSIAL",
             f"{kep1['BARU1']['statusAkhir']} / "
             f"{kep1['BARU1']['alasanPenegakan']}",
             kep1["BARU1"]["statusAkhir"]
             == "DITAHAN STABILITAS SEKUENSIAL"
             and any("stabilitas" in a
                     for a in kep1["BARU1"]["alasanPenegakan"])),
        _cek("ringkasan: tertahan stabilitas terhitung + id "
             "tercatat",
             "1 / ['BARU1']",
             f"{ring2['jumlahDitahanStabilitas']} / "
             f"{ring2['idDitahanStabilitas']}",
             ring2["jumlahDitahanStabilitas"] == 1
             and ring2["idDitahanStabilitas"] == ["BARU1"]),
        _cek("P evaluasi kedua berjarak 7 hari: TERBIT",
             "TERBIT", kep2["BARU1"]["statusAkhir"],
             kep2["BARU1"]["statusAkhir"] == "TERBIT"),
        _cek("P jalur cepat q=0,02 <= 0,025: TERBIT pada "
             "evaluasi pertama",
             "TERBIT", kep_cepat["BARU1"]["statusAkhir"],
             kep_cepat["BARU1"]["statusAkhir"] == "TERBIT"),
        _cek("P pola sudah terbit sebelumnya: tidak ditahan "
             "stabilitas",
             "TERBIT", kep_lama["BARU1"]["statusAkhir"],
             kep_lama["BARU1"]["statusAkhir"] == "TERBIT"),
        _cek("W evaluasi pertama: tertahan stabilitas; kedua "
             "(8 hari): TERBIT",
             "DITAHAN STABILITAS SEKUENSIAL -> TERBIT",
             f"{kepw1['WBARU']['statusAkhir']} -> "
             f"{kepw2['WBARU']['statusAkhir']}",
             kepw1["WBARU"]["statusAkhir"]
             == "DITAHAN STABILITAS SEKUENSIAL"
             and kepw2["WBARU"]["statusAkhir"] == "TERBIT"),
        _cek("registri persisten: 2 evaluasi, pertama "
             "2026-12-01, terakhir 2026-12-08",
             "2 / 2026-12-01 / 2026-12-08",
             f"{e_baca.get('jumlahEvaluasi')} / "
             f"{e_baca.get('evaluasiPertama')} / "
             f"{e_baca.get('evaluasiTerakhir')}",
             e_baca.get("jumlahEvaluasi") == 2
             and e_baca.get("evaluasiPertama") == "2026-12-01"
             and e_baca.get("evaluasiTerakhir") == "2026-12-08"),
        _cek("evaluasi pada tanggal yang sama tidak dihitung "
             "dua kali",
             "1", st_sama["penghubungKejadian:BARU1"]
             ["jumlahEvaluasi"],
             st_sama["penghubungKejadian:BARU1"]
             ["jumlahEvaluasi"] == 1),
    ]
    return _hasil("H11", "WP-4: stabilitas sekuensial promosi "
                  "pola baru — tertahan terlihat, lolos pada "
                  "evaluasi kedua berjarak >= 7 hari atau "
                  "q <= 0,025 (D173-G)", checks, t)


REGISTRI = [
    ("H01", test_h01), ("H02", test_h02), ("H03", test_h03),
    ("H04", test_h04), ("H05", test_h05), ("H06", test_h06),
    ("H07", test_h07), ("H08", test_h08), ("H09", test_h09),
    ("H10", test_h10), ("H11", test_h11),
    # WP-3: 20 tes logika-murni pindahan tests_pipeline (ID asli).
    ("S05", lambda: test_s05(None)), ("S06", lambda: test_s06(None)),
    ("S07", lambda: test_s07(None)), ("G01", lambda: test_g01(None)),
    ("G02", lambda: test_g02(None)), ("G03", lambda: test_g03(None)),
    ("G04", lambda: test_g04(None)), ("E02", lambda: test_e02(None)),
    ("K02", lambda: test_k02(None)),
    ("AD02", lambda: test_ad02(None)),
    ("AD03", lambda: test_ad03(None)),
    ("AD05", lambda: test_ad05(None)),
    ("T01", lambda: test_t01(None)), ("V01", lambda: test_v01(None)),
    ("V02", lambda: test_v02(None)), ("V03", lambda: test_v03(None)),
    ("V04", lambda: test_v04(None)), ("V06", lambda: test_v06(None)),
    ("V07", lambda: test_v07(None)), ("V08", lambda: test_v08(None)),
]


def run_all():
    hasil = []
    for tid, fn in REGISTRI:
        try:
            hasil.append(fn())
        except Exception as e:  # tes crash = FAIL, tidak pernah lolos diam
            hasil.append({"id": tid, "name": fn.__name__,
                          "lapisan": "hermetik", "status": "FAIL",
                          "durationMs": 0,
                          "checks": [_cek("tes berjalan tanpa error",
                                          "tanpa error", f"error: {e}",
                                          False)]})
    return hasil


def main():
    hasil = run_all()
    lulus = sum(1 for h in hasil if h["status"] == "PASS")
    for h in hasil:
        print(f"{h['id']} {h['status']} — {h['name']}")
        for c in h["checks"]:
            if not c["ok"]:
                print(f"    GAGAL: {c['label']} | harap {c['expected']} "
                      f"| dapat {c['actual']}")
    print(f"LAPISAN HERMETIK: {lulus} PASS / {len(hasil) - lulus} FAIL "
          f"dari {len(hasil)} tes (fixture beku "
          f"{FIXTURE_PATH.name}, jendela "
          f"{JENDELA[0].isoformat()}..{JENDELA[1].isoformat()})")
    if "--json-out" in sys.argv:
        p = sys.argv[sys.argv.index("--json-out") + 1]
        Path(p).write_text(json.dumps(
            {"lapisan": "hermetik", "fixture": FIXTURE_PATH.name,
             "results": hasil}, ensure_ascii=False, indent=1),
            encoding="utf-8")
        print(f"hasil tertulis: {p}")
    return 0 if lulus == len(hasil) else 1


# Penjaga __main__ TIDAK lagi di sini (WP-7): berkas bagian
# sesudah bagian ini (05/06) harus termuat lebih dulu, jadi
# pemanggilan main() dipindah ke akhir berkas bagian terakhir
# (tests_hermetik_bagian_06.py).
