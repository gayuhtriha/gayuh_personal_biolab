# Bagian 20 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t94(conn):
    """T94 (Adopsi D108-G) — Gerbang statistik pingouin: pola
    kuat lulus (selang kepercayaan 95% tidak menyentuh 0 + lolos
    koreksi FDR dalam keluarga uji); pola lemah yang selangnya
    menyentuh 0 ditahan dengan alasan eksplisit. Data nyata:
    ke-10 pola terbit penghubung kejadian lolos gerbang
    retroaktif (keluarga 16 pola; 17 sebelum P5 pensiun
    SI-21/D142-G)."""
    t = time.time()
    import periksa_pola as _pp
    checks = []
    # Penyelarasan WP-10 (D173-G): pasangan lama sama-sama
    # bertren linear (x = nomor hari) sehingga autokorelasi
    # lag-1 mendekati 1 dan selang ESS resmi tidak terbentuk
    # (SK None) — pola itu kini RESMI tertahan gerbang ESS.
    # Fixture diganti deret deterministik ber-autokorelasi
    # rendah dengan hubungan negatif sama kuatnya (rho -0,98,
    # n efektif 38,3) agar maksud tes (pola kuat lulus gerbang)
    # diuji pada perilaku resmi baru, ketegasan setara.
    kuat = [(4.0 + ((i * 29) % 23) / 10.0,
             100.0 - 15.0 * ((i * 29) % 23) / 10.0
             + ((i * 13) % 5 - 2)) for i in range(40)]
    lemah = [(float(i), float(((i * 29) % 17) - 8))
             for i in range(40)]
    g = _pp.gerbang_dari_pasangan({"kuat": kuat, "lemah": lemah})
    hk = (g.get("hasil") or {}).get("kuat") or {}
    hl = (g.get("hasil") or {}).get("lemah") or {}
    checks.append({
        "label": "sintetis: gerbang tersedia",
        "expected": "tersedia True (pingouin hidup di venv)",
        "actual": f"{g.get('tersedia')} / {g.get('alasan')}",
        "ok": g.get("tersedia") is True})
    checks.append({
        "label": "sintetis: pola kuat lulus gerbang",
        "expected": "lolosGerbang True; SK95 tidak menyentuh 0; "
                    "pFdr < 0,05",
        "actual": (f"lolos {hk.get('lolosGerbang')}; rho "
                   f"{hk.get('rho')}; SK {hk.get('sk95')}; "
                   f"pFdr {hk.get('pFdr')}"),
        "ok": hk.get("lolosGerbang") is True
        and hk.get("sk95") is not None
        and (hk["sk95"][1] < 0 or hk["sk95"][0] > 0)
        and hk.get("pFdr") is not None and hk["pFdr"] < 0.05})
    checks.append({
        "label": "sintetis: pola lemah ditahan dengan alasan "
                 "selang menyentuh 0",
        "expected": "lolosGerbang False; alasan memuat 'selang "
                    "kepercayaan 95% menyentuh 0'",
        "actual": (f"lolos {hl.get('lolosGerbang')}; alasan "
                   f"{hl.get('alasanDitahan')}"),
        "ok": hl.get("lolosGerbang") is False
        and any("menyentuh 0" in a
                for a in hl.get("alasanDitahan") or [])})
    nyata = _pp.gerbang_penghubung(conn)
    terbit = [p for p in nyata.get("pola") or []
              if p["statusLama"] == "TERBIT"]
    # Butir 6 (D159-G): angka harapan diturunkan dari snapshot
    # tersimpan (sumber independen dari hitung gerbang run ini),
    # bukan patokan beku 16/10.
    _snap_t94, _asal_t94 = _snapshot_for_tests()
    _blok_simpan_t94 = (_snap_t94 or {}).get(
        "penghubungKejadian") or {}
    _diuji_simpan_t94 = _blok_simpan_t94.get("jumlahDiuji")
    _ids_simpan_t94 = {p.get("id") for p
                       in _blok_simpan_t94.get("pola") or []}
    checks.append({
        "label": "data nyata: gerbang retroaktif penghubung — "
                 "himpunan pola terbit == snapshot tersimpan, "
                 "semuanya lolos, tidak ada yang gugur",
        "expected": "jumlahDiuji == blok snapshot tersimpan "
                    "(16 saat ini; P5 pensiun SI-21, D142-G); "
                    "himpunan terbit == snapshot tersimpan (10 "
                    "saat ini); polaTerbitGugurGerbang []",
        "actual": (f"diuji {nyata.get('jumlahDiuji')}; terbit "
                   f"{len(terbit)}; gugur "
                   f"{nyata.get('polaTerbitGugurGerbang')}"),
        "ok": nyata.get("tersedia") is True
        and nyata.get("jumlahDiuji") == _diuji_simpan_t94
        and {p["id"] for p in terbit} == _ids_simpan_t94
        and nyata.get("polaTerbitGugurGerbang") == []})
    return _result("T94", "Gerbang statistik pola: SK95 + FDR "
                   "(Adopsi D108-G)", "Perhitungan", checks, t)


def test_t95(conn):
    """T95 (Adopsi D108-G) — Degradasi jujur venv statistik:
    bila interpreter venv tidak ada, pemindai titik perubahan,
    gerbang pola, dan langkah siklus analisis_pasca_olahraga
    semuanya mengembalikan status tidak tersedia + alasan —
    tanpa pengecualian dan tanpa menggagalkan siklus."""
    t = time.time()
    import os as _os
    import analisis_pasca_olahraga as _apo
    import periksa_pola as _pp
    import titik_perubahan as _tp
    checks = []
    kunci = "GARMIN_STAT_VENV_PYTHON"
    lama = _os.environ.get(kunci)
    _os.environ[kunci] = "/tidak-ada/venv/python"
    try:
        p = _tp.pindai(conn)
        g = _pp.gerbang_dari_pasangan(
            {"x": [(float(i), float(i)) for i in range(10)]})
        langkah_p = _apo._langkah_pergeseran(conn)
        langkah_g = _apo._langkah_gerbang_pola(conn)
    finally:
        if lama is None:
            _os.environ.pop(kunci, None)
        else:
            _os.environ[kunci] = lama
    checks.append({
        "label": "pemindai: tersedia False + alasan terbaca, "
                 "tanpa pengecualian",
        "expected": "tersedia False; alasan menyebut interpreter "
                    "tidak ditemukan",
        "actual": f"{p.get('tersedia')} / {str(p.get('alasan'))[:70]}",
        "ok": p.get("tersedia") is False
        and "tidak ditemukan" in str(p.get("alasan"))})
    checks.append({
        "label": "gerbang: tersedia False + alasan, hasil kosong",
        "expected": "tersedia False; hasil {}",
        "actual": f"{g.get('tersedia')} / {g.get('hasil')}",
        "ok": g.get("tersedia") is False and g.get("hasil") == {}})
    checks.append({
        "label": "langkah siklus: kedua langkah gagal-lunak "
                 "(blok tetap terbentuk)",
        "expected": "pergeseran & gerbang tersedia False dengan "
                    "alasan",
        "actual": (f"pergeseran {langkah_p.get('tersedia')} / "
                   f"gerbang {langkah_g.get('tersedia')}"),
        "ok": langkah_p.get("tersedia") is False
        and langkah_g.get("tersedia") is False
        and bool(langkah_p.get("alasan"))
        and bool(langkah_g.get("alasan"))})
    return _result("T95", "Degradasi jujur saat venv statistik "
                   "absen (Adopsi D108-G)", "Data", checks, t)


def test_t96(conn):
    """T96 (Penegakan keras gerbang, D109-G) — Gerbang statistik
    kini MENEGAKKAN, bukan mencatat: (a) pola yang gagal gerbang
    (selang menyentuh 0 / gagal FDR) tertahan dari blok terbit
    penghubungKejadian dengan alasan tercatat berangka; (b)
    pola lolos tetap terbit — data nyata: ke-10 pola terbit
    bertahan semua sesudah penegakan; (c) gerbang tidak
    tersedia: pola BARU tertahan berstatus "BELUM DIPERIKSA"
    dengan alasan eksplisit, pola yang sudah terbit TIDAK
    dicabut, dan compute_block tetap menghasilkan blok (siklus
    tidak gagal)."""
    t = time.time()
    import os as _os
    import penghubung_kejadian as _pk
    import periksa_pola as _pp
    checks = []

    # --- (a-unit) keputusan penegakan atas rekaan ---
    hasil_rekaan = [
        {"id": "KUAT", "status": "TERBIT"},
        {"id": "GAGAL_SK", "status": "TERBIT"},
        {"id": "GAGAL_FDR", "status": "TERBIT"},
        {"id": "LAMA", "status": "DITAHAN"},
    ]
    gerbang_rekaan = {"tersedia": True, "alasan": None, "hasil": {
        "KUAT": {"lolosGerbang": True, "alasanDitahan": []},
        "GAGAL_SK": {"lolosGerbang": False, "alasanDitahan": [
            "selang kepercayaan 95% menyentuh 0 "
            "(-0,10 s.d. 0,40)"]},
        "GAGAL_FDR": {"lolosGerbang": False, "alasanDitahan": [
            "nilai-p sesudah koreksi FDR 0,200 >= 0,05"]},
        "LAMA": {"lolosGerbang": True, "alasanDitahan": []},
    }}
    kep = _pp.terapkan_penegakan(hasil_rekaan, gerbang_rekaan,
                                 set())
    ring = _pp.ringkasan_penegakan(kep)
    checks.append({
        "label": "rekaan: gagal selang -> ditahan gerbang + "
                 "alasan berangka; gagal FDR -> ditahan gerbang; "
                 "kuat -> terbit; ditahan lama tidak berubah",
        "expected": "KUAT TERBIT; GAGAL_SK & GAGAL_FDR "
                    "DITAHAN GERBANG STATISTIK beralasan; LAMA "
                    "DITAHAN AMBANG LAMA; ringkasan lolos 1 / "
                    "ditahan 3 / belumDiperiksa 0",
        "actual": (f"{kep['KUAT']['statusAkhir']} / "
                   f"{kep['GAGAL_SK']['statusAkhir']} "
                   f"{kep['GAGAL_SK']['alasanPenegakan']} / "
                   f"{kep['GAGAL_FDR']['statusAkhir']} / "
                   f"{kep['LAMA']['statusAkhir']} / ringkasan "
                   f"{ring['jumlahLolos']}/{ring['jumlahDitahan']}"
                   f"/{ring['jumlahBelumDiperiksa']}"),
        "ok": kep["KUAT"]["statusAkhir"] == "TERBIT"
        and kep["GAGAL_SK"]["statusAkhir"]
        == "DITAHAN GERBANG STATISTIK"
        and any("menyentuh 0" in a
                for a in kep["GAGAL_SK"]["alasanPenegakan"])
        and kep["GAGAL_FDR"]["statusAkhir"]
        == "DITAHAN GERBANG STATISTIK"
        and any("FDR" in a
                for a in kep["GAGAL_FDR"]["alasanPenegakan"])
        and kep["LAMA"]["statusAkhir"] == "DITAHAN AMBANG LAMA"
        and ring["jumlahLolos"] == 1  # IZIN-BEKU-SINTETIS: hitungan fixture rekaan T96 (kasus KUAT/GAGAL_SK/GAGAL_FDR/LAMA yang dibangun tes ini sendiri)
        and ring["jumlahDitahan"] == 3  # IZIN-BEKU-SINTETIS: hitungan fixture rekaan T96 (kasus KUAT/GAGAL_SK/GAGAL_FDR/LAMA yang dibangun tes ini sendiri)
        and ring["jumlahBelumDiperiksa"] == 0
        and ring["idDitahanGerbang"] == ["GAGAL_FDR", "GAGAL_SK"]})

    # --- (b) data nyata: himpunan terbit bertahan ---
    blok = _pk.compute_block(conn)
    g = _pp.gerbang_penghubung(conn)
    ids_blok = {p["id"] for p in blok["pola"]}
    ids_akhir = {p["id"] for p in g["pola"]
                 if p["statusAkhir"] == "TERBIT"}
    rs = g.get("ringkasanSiklus") or {}
    checks.append({
        "label": "data nyata: blok terbit == pola berstatus "
                 "akhir TERBIT; mode penegakan-keras tercatat; "
                 "10 pola terbit bertahan",
        "expected": "blok == statusAkhir TERBIT (10 pola "
                    "saat ini); mode 'penegakan-keras'; ringkasan "
                    "konsisten dengan daftar vonis gerbang live "
                    "(16/10/6/0 saat ini; P5 pensiun SI-21, "
                    "D142-G)",
        "actual": (f"blok {sorted(ids_blok)}; akhir "
                   f"{sorted(ids_akhir)}; mode {g.get('mode')}; "
                   f"ringkasan {rs}"),
        "ok": ids_blok == ids_akhir
        and g.get("mode") == "penegakan-keras"
        and (blok.get("penegakanGerbang") or {}).get("mode")
        == "penegakan-keras"
        and rs.get("jumlahDiuji") == len(g["pola"])
        and rs.get("jumlahLolos") == len(ids_akhir)
        and rs.get("jumlahDitahan") == sum(
            1 for p in g["pola"]
            if str(p.get("statusAkhir") or "")
            .startswith("DITAHAN"))
        and rs.get("jumlahBelumDiperiksa") == sum(
            1 for p in g["pola"]
            if p.get("statusAkhir") == "BELUM DIPERIKSA")
        and blok["jumlahTerbit"] == len(ids_blok)
        and blok["jumlahDitahan"]
        == len(g["pola"]) - len(ids_blok)})

    # --- (a-jalur) pola digagalkan gerbang -> keluar dari blok ---
    asli_gdp = _pp.gerbang_dari_pasangan

    def _stub_gdp(keluarga, m_fdr=None):
        # WP-4 (D173-G): tanda tangan mengikuti fungsi asli
        # yang kini menerima pembagi FDR terkunci; asersi tes
        # tidak berubah (pemeliharaan rintisan).
        h = asli_gdp(keluarga, m_fdr=m_fdr)
        if (h.get("hasil") or {}).get("P3f"):
            h["hasil"]["P3f"] = {
                **h["hasil"]["P3f"], "lolosGerbang": False,
                "alasanDitahan": [
                    "selang kepercayaan 95% menyentuh 0 "
                    "(-0,01 s.d. 0,55) — rekaan T96"]}
        return h

    _pp.gerbang_dari_pasangan = _stub_gdp
    try:
        blok_stub = _pk.compute_block(conn)
        g_stub = _pp.gerbang_penghubung(conn)
    finally:
        _pp.gerbang_dari_pasangan = asli_gdp
    p3f_stub = next(p for p in g_stub["pola"] if p["id"] == "P3f")
    checks.append({
        "label": "jalur penuh: P3f digagalkan gerbang (rekaan) "
                 "-> tertahan dari blok terbit + tercatat di "
                 "idDitahanGerbang beralasan",
        "expected": "P3f absen dari blok; "
                    "penegakanGerbang.idDitahanGerbang ['P3f']; "
                    "statusAkhir DITAHAN GERBANG STATISTIK; "
                    "jumlahTerbit 9",
        "actual": (f"di blok: {'P3f' in {p['id'] for p in blok_stub['pola']}}; "
                   f"idDitahanGerbang "
                   f"{(blok_stub.get('penegakanGerbang') or {}).get('idDitahanGerbang')}; "
                   f"statusAkhir {p3f_stub.get('statusAkhir')}; "
                   f"terbit {blok_stub['jumlahTerbit']}"),
        "ok": "P3f" not in {p["id"] for p in blok_stub["pola"]}
        and (blok_stub.get("penegakanGerbang") or {})
        .get("idDitahanGerbang") == ["P3f"]
        and p3f_stub.get("statusAkhir")
        == "DITAHAN GERBANG STATISTIK"
        and any("menyentuh 0" in a
                for a in p3f_stub.get("alasanPenegakan") or [])
        and blok_stub["jumlahTerbit"] == len(ids_blok) - 1})

    # --- (c) gerbang tidak tersedia ---
    kunci = "GARMIN_STAT_VENV_PYTHON"
    lama_env = _os.environ.get(kunci)
    prev_tanpa_p3f = sorted(ids_blok - {"P3f"})
    _os.environ[kunci] = "/tidak-ada/venv/python"
    try:
        blok_c = _pk.compute_block(
            conn, terbit_sebelumnya=set(prev_tanpa_p3f))
        g_c = _pp.gerbang_penghubung(
            conn, terbit_sebelumnya=set(prev_tanpa_p3f))
    finally:
        if lama_env is None:
            _os.environ.pop(kunci, None)
        else:
            _os.environ[kunci] = lama_env
    ids_c = {p["id"] for p in blok_c["pola"]}
    p3f_c = next(p for p in g_c["pola"] if p["id"] == "P3f")
    p1b_c = next(p for p in g_c["pola"] if p["id"] == "P1b")
    rs_c = g_c.get("ringkasanSiklus") or {}
    checks.append({
        "label": "gerbang absen: pola 'baru' (P3f di luar "
                 "terbit sebelumnya) tertahan BELUM DIPERIKSA "
                 "beralasan; 9 pola lama tetap terbit; blok "
                 "tetap terbentuk (siklus tidak gagal)",
        "expected": "blok == 9 id lama; idBelumDiperiksa "
                    "['P3f']; P3f statusAkhir BELUM DIPERIKSA "
                    "+ alasan 'belum diperiksa'; P1b TERBIT + "
                    "catatan dipertahankan; ringkasan "
                    "belumDiperiksa 1",
        "actual": (f"blok {sorted(ids_c)}; belum "
                   f"{(blok_c.get('penegakanGerbang') or {}).get('idBelumDiperiksa')}; "
                   f"P3f {p3f_c.get('statusAkhir')} "
                   f"{p3f_c.get('alasanPenegakan')}; P1b "
                   f"{p1b_c.get('statusAkhir')} / "
                   f"{bool(p1b_c.get('catatanPenegakan'))}; "
                   f"ringkasan {rs_c}"),
        "ok": g_c.get("tersedia") is False
        and ids_c == set(prev_tanpa_p3f)
        and (blok_c.get("penegakanGerbang") or {})
        .get("idBelumDiperiksa") == ["P3f"]
        and p3f_c.get("statusAkhir") == "BELUM DIPERIKSA"
        and any("belum diperiksa" in a
                for a in p3f_c.get("alasanPenegakan") or [])
        and p1b_c.get("statusAkhir") == "TERBIT"
        and bool(p1b_c.get("catatanPenegakan"))
        and rs_c.get("jumlahBelumDiperiksa") == len(
            (blok_c.get("penegakanGerbang") or {})
            .get("idBelumDiperiksa") or [])
        and rs_c.get("jumlahLolos") == len(prev_tanpa_p3f)})
    return _result("T96", "Penegakan keras gerbang statistik: "
                   "gagal gerbang tertahan dari terbit + gerbang "
                   "absen menahan pola baru tanpa mencabut pola "
                   "lama (D109-G)", "Perhitungan", checks, t)


def _cfg_blueprint():
    return json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))


def _norm_cek(checks):
    """Lengkapi cek gaya {ok, label} menjadi kontrak _result
    (label/expected/actual/ok) — label sudah memuat angka bukti."""
    for c in checks:
        c.setdefault("expected", "sesuai label")
        c.setdefault("actual", "sesuai label" if c["ok"]
                     else "TIDAK sesuai label")
    return checks


def _mem_db_blueprint():
    """DB ingatan minimal untuk contoh hitung tangan Gelombang A."""
    import sqlite3 as _sq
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
    return c


def test_t97(conn):
    """T97 (Blueprint Gelombang A, D114-G) — M2 TRIMP Banister:
    contoh hitung tangan jalur rata-rata & seri + rasio contoh
    blueprint di data nyata + konsistensi ATL/CTL/TSB & ACWR."""
    import math as _m
    t = time.time()
    checks = []
    import beban_trimp as _bt
    cfg = {"pribadi": {"hrMaks": 195, "hrOutlierBatas": 200,
                       "kebutuhanTidurJam": 8}}
    c = _mem_db_blueprint()
    c.execute("INSERT INTO daily (date, resting_hr) VALUES "
              "('2026-11-24', 50)")
    # Jalur rata-rata: 60 menit pada HR 150, istirahat 50, maks 195.
    act = {"id": 1, "name": "Uji", "type": "running",
           "start_local": "2026-11-24T10:00:00",
           "duration_seconds": 3600, "avg_hr": 150}
    trimp, sumber = _bt.session_trimp(c, cfg, act)
    hrr = (150 - 50) / (195 - 50)
    harap = 60 * hrr * 0.64 * _m.exp(1.92 * hrr)
    checks.append({"ok": sumber == "rata-rata"
                   and abs(trimp - round(harap, 2)) < 0.05,
                   "label": f"TRIMP rata-rata hitung tangan "
                            f"{harap:.2f} vs modul {trimp}"})
    # Jalur seri: 2 titik, dt 60+60 detik (dist/speed), HR 100 & 150.
    import json as _j
    c.execute("INSERT INTO activity_series VALUES (2, ?)",
              (_j.dumps([{"dist": 0.0, "hr": 100, "speed": 0.0},
                         {"dist": 600.0, "hr": 150, "speed": 10.0}]),))
    act2 = {"id": 2, "name": "Uji2", "type": "running",
            "start_local": "2026-11-24T12:00:00",
            "duration_seconds": 120, "avg_hr": None}
    trimp2, sumber2 = _bt.session_trimp(c, cfg, act2)
    h1 = (100 - 50) / 145 * 0.64 * _m.exp(1.92 * (100 - 50) / 145)
    h2 = (150 - 50) / 145 * 0.64 * _m.exp(1.92 * (150 - 50) / 145)
    harap2 = h1 + h2
    checks.append({"ok": sumber2 == "seri"
                   and abs(trimp2 - round(harap2, 2)) < 0.05,
                   "label": f"TRIMP seri hitung tangan {harap2:.2f} "
                            f"vs modul {trimp2}"})
    # Tanpa HR -> (None, 'tanpa-hr'), bukan nol.
    act3 = dict(act)
    act3.update({"id": 3, "avg_hr": None})
    t3, s3 = _bt.session_trimp(c, cfg, act3)
    checks.append({"ok": t3 is None and s3 == "tanpa-hr",
                   "label": "sesi tanpa HR berlabel tanpa-hr"})
    c.close()
    # Data nyata: contoh blueprint — tenis 24 Nov ≈ 2–3x lari 5K.
    def _trimp_tanggal(tgl):
        tot = 0.0
        for r in conn.execute(
                "SELECT id, name, type, start_local, "
                "duration_seconds, avg_hr FROM activities WHERE "
                "date(start_local) = ?", (tgl,)):
            a = {"id": r[0], "name": r[1], "type": r[2],
                 "start_local": r[3], "duration_seconds": r[4],
                 "avg_hr": r[5]}
            tv, _s = _bt.session_trimp(conn, _cfg_blueprint(), a)
            tot += tv or 0.0
        return tot
    cfg_r = _cfg_blueprint()
    t_tenis = _trimp_tanggal("2026-11-24")
    t_lari = _trimp_tanggal("2026-11-22")
    rasio = (t_tenis / t_lari) if t_lari else 0
    checks.append({"ok": 1.8 <= rasio <= 3.2,
                   "label": f"rasio TRIMP tenis 24 Nov / lari 22 Nov "
                            f"= {rasio:.2f} (blueprint: sekitar 2–3x)"})
    # Blok nyata: TSB = CTL - ATL; ACWR = rasio EWMA
    # tak-terkopel ATL/CTL (WP-10, D173-G menggantikan rumus
    # rata-rata 7/28 lama). Blok dinilai pada tanggal data
    # terakhir di seri TRIMP (bukan tanggal kalender berjalan,
    # yang belum tentu mempunyai baris harian), dan rasio
    # harapan dihitung ulang INDEPENDEN di tes ini lewat
    # rekursi EWMA tau 7 / tau 28 dari nilai awal 0.
    seri = _bt.daily_trimp(conn, cfg_r)
    target = max(seri) if seri else _asof_date().isoformat()
    blk = _bt.compute_block(conn, cfg_r, target)
    checks.append({"ok": blk["atl"] is not None
                   and abs(blk["tsb"] - (blk["ctl"] - blk["atl"])) <= 0.2,
                   "label": "TSB konsisten = CTL - ATL"})
    def _ewma_tes(tau):
        a = 1.0 - _m.exp(-1.0 / tau)
        v = 0.0
        for d in sorted(seri):
            if d > target:
                break
            v = v + (seri[d] - v) * a
        return v
    atl_e = _ewma_tes(7)
    ctl_e = _ewma_tes(28)
    rasio_e = round(atl_e / ctl_e, 3) if ctl_e > 0 else None
    checks.append({"ok": blk["acwr"] is not None
                   and rasio_e is not None
                   and abs(blk["acwr"] - rasio_e) < 0.01
                   and (blk.get("acwrEwma") or {}).get("rasio")
                   == blk["acwr"],
                   "label": f"ACWR EWMA blok {blk['acwr']} vs "
                            f"rekursi EWMA tes {rasio_e}"})
    return _result("T97", "M2 TRIMP Banister + ATL/CTL/TSB + ACWR "
                   "blueprint (D114-G)", "Perhitungan", _norm_cek(checks), t,
                   warn=True)
