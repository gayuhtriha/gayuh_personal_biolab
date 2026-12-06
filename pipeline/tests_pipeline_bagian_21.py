# Bagian 21 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t98(conn):
    """T98 (Blueprint Gelombang A, D114-G) — M3 Pelatih Tidur:
    utang berbobot & kebutuhan hitung tangan + konsistensi SD nol +
    nadir rekaan + recharge data nyata."""
    t = time.time()
    checks = []
    import pelatih_tidur as _pt
    cfg = {"pribadi": {"hrMaks": 195, "hrOutlierBatas": 200,
                       "kebutuhanTidurJam": 8}}
    c = _mem_db_blueprint()
    # 7 malam tidur tepat 6 jam (defisit 2 jam/malam, tanpa beban).
    from datetime import date as _d, timedelta as _td
    for i in range(7):
        d = _d(2026, 11, 20) + _td(days=i)
        c.execute("INSERT INTO daily (date, sleep_seconds, "
                  "sleep_start_local, sleep_end_local) VALUES "
                  "(?, 21600, ?, ?)",
                  (d.isoformat(), f"{d.isoformat()}T01:00:00+07:00",
                   f"{d.isoformat()}T07:00:00+07:00"))
    u = _pt.utang_7_hari(c, cfg, "2026-11-26")
    # Sigma defisit 2 x bobot (7+6+5+4+3+2+1)/7 = 2 x 4 = 8,0 jam.
    checks.append({"ok": abs(u["jam"] - 8.0) < 0.01 and u["nMalam"] == 7,
                   "label": f"utang berbobot hitung tangan 8,0 vs "
                            f"modul {u['jam']}"})
    keb = _pt.kebutuhan_malam(c, cfg, "2026-11-26", "2026-11-26")
    # pelunasan = min(60, 8/3x60) = 60 -> total 9,0 jam.
    checks.append({"ok": abs(keb["totalJam"] - 9.0) < 0.01
                   and keb["pelunasanUtangMenit"] == 60.0,
                   "label": f"kebutuhan 9,0 jam vs modul "
                            f"{keb['totalJam']}"})
    blk = _pt.compute_block(c, cfg, "2026-11-26")
    checks.append({"ok": blk["konsistensi"]["skor"] == 100.0,
                   "label": "konsistensi 100 saat jam mulai/bangun "
                            "tetap (SD 0)"})
    # Nadir rekaan: titik HR minimum di jendela tidur.
    import datetime as _dt
    c.execute("INSERT INTO daily (date, sleep_seconds, "
              "sleep_start_local, sleep_end_local) VALUES "
              "('2026-11-27', 21600, '2026-11-27T01:00:00+07:00', "
              "'2026-11-27T07:00:00+07:00')")
    base = _dt.datetime(2026, 11, 27, 1, 0,
                        tzinfo=_pt.JKT).timestamp()
    for k, bpm in enumerate([70, 60, 48, 55, 65]):
        c.execute("INSERT INTO hr_series VALUES ('2026-11-27', "
                  "?, ?)", (int((base + k * 3600) * 1000), bpm))
    for k in range(6):
        c.execute("INSERT INTO hr_series VALUES ('2026-11-27', "
                  "?, ?)", (int((base + (5 + k) * 600) * 1000), 80))
    nad = _pt.hr_nadir(c, "2026-11-27")
    checks.append({"ok": nad is not None and nad["bpm"] == 48
                   and nad["jam"] == "03:00",
                   "label": f"nadir rekaan 48 bpm 03:00 vs {nad}"})
    c.close()
    # Data nyata: recharge rate = bb_charged / jam tidur (1 Des).
    r = conn.execute("SELECT bb_charged, sleep_seconds FROM daily "
                     "WHERE date = '2026-12-01'").fetchone()
    blk_1 = _pt.compute_block(conn, _cfg_blueprint(), "2026-12-01")
    rr = blk_1["rechargeRate"]
    blk_r = _pt.compute_block(conn, _cfg_blueprint(), "2026-12-02")
    checks.append({"ok": rr is not None
                   and abs(rr["poinPerJam"]
                           - round(r[0] / (r[1] / 3600), 1)) < 0.15,
                   "label": "recharge rate cocok hitung ulang "
                            "dari daily"})
    checks.append({"ok": blk_r["kebutuhanMalamIni"]["totalJam"] >= 8.0
                   and blk_r["jamTidurTarget"] is not None
                   and blk_r["utang7Hari"]["nMalam"] == 7,
                   "label": "blok pelatih nyata lengkap (kebutuhan, "
                            "target, utang 7 malam)"})
    return _result("T98", "M3 Pelatih Tidur: kebutuhan + utang "
                   "berbobot + konsistensi + HR nadir + recharge "
                   "(D114-G)", "Perhitungan", _norm_cek(checks), t, warn=True)


def test_t99(conn):
    """T99 (Blueprint Gelombang A, D114-G) — M1 Kesiapan: rumus
    komponen beban + contoh blueprint 25 Nov (Merah + batas aktif) +
    hari terakhir nyata + bobot utuh. D180-G: hari berjalan tanpa
    tidur utama -> live dinilai pada hari lengkap terakhir, hari
    berjalan dicatat kalibrasi (WARN)."""
    t = time.time()
    checks = []
    import kesiapan as _ks
    checks.append({"ok": _ks._skor_beban(1.0) == 100.0
                   and _ks._skor_beban(0.5) == 80.0
                   and abs(_ks._skor_beban(1.65) - 50.0) < 0.01
                   and _ks._skor_beban(2.0) == 0.0
                   and _ks._skor_beban(None) is None,
                   "label": "rumus komponen Beban: 100/80/50/0 "
                            "pada ACWR 1,0/0,5/1,65/2,0"})
    cfg = _cfg_blueprint()
    k25 = _ks.compute_block(conn, cfg, "2026-11-25")
    checks.append({"ok": k25["status"] == "aktif"
                   and k25["zona"] == "Merah"
                   and k25["skor"] <= 33
                   and k25["batasMaks"]["aktif"],
                   "label": f"contoh blueprint 25 Nov -> skor "
                            f"{k25['skor']} zona {k25['zona']} "
                            f"(wajib Merah <= 33)"})
    # Penyelarasan WP-10 (sekelas T97): "hari terakhir nyata"
    # = tanggal data terakhir di daily, BUKAN tanggal kalender
    # berjalan — pada dini hari sebelum data hari ini terbentuk,
    # kesiapan tanggal berjalan memang jujur tidak aktif, dan
    # itu bukan yang diuji sub-cek ini.
    # D180-G: bila tanggal data terakhir itu TERNYATA hari ini
    # (baris hari berjalan sudah terbentuk) tetapi tidur utama
    # malam tadi belum terekam, sub-cek live dinilai pada hari
    # lengkap terakhir dengan invarian yang sama; untuk hari
    # berjalannya sendiri diuji kejujuran modul (status "belum
    # cukup data", skor tidak diterbitkan) dan dicatat
    # kalibrasi (WARN lewat warn=True bawaan tes ini).
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    kalibrasi_hb = _hari_berjalan_tanpa_tidur_utama(conn, target)
    k_hb = (_ks.compute_block(conn, cfg, target)
            if kalibrasi_hb else None)
    target_live = (_tanggal_lengkap_terakhir(conn, target)
                   if kalibrasi_hb else target) or target
    k = _ks.compute_block(conn, cfg, target_live)
    checks.append({"ok": k["status"] == "aktif"
                   and 0 <= k["skor"] <= 100
                   and abs(sum(k["bobotDipakai"].values())
                           - 1.0) < 1e-9,
                   "label": f"kesiapan {target_live}: skor "
                            f"{k['skor']} zona {k['zona']}, "
                            "bobot utuh 1,0"
                            + (" (hari lengkap terakhir, D180-G)"
                               if kalibrasi_hb else "")})
    if kalibrasi_hb:
        checks.append({
            "ok": k_hb["status"] == "belum cukup data"
            and k_hb["skor"] is None,
            "label": f"modul jujur untuk hari berjalan {target}: "
                     f"status {k_hb['status']}, skor "
                     f"{k_hb['skor']} (tidak diterbitkan/ditebak)"})
        checks.append(_cek_kalibrasi_hari_berjalan(
            "T99 live", target,
            "komponen tidur/HRV/detak istirahat hari ini belum "
            "ada karena tidur utama malam tadi belum terekam; "
            f"sub-cek live dinilai pada hari lengkap "
            f"{target_live}"))
    komp = k["komponen"]
    checks.append({"ok": all(0 <= komp[m]["skor"] <= 100
                             for m in komp),
                   "label": "semua skor komponen terjepit 0–100"})
    return _result("T99", "M1 Kesiapan: skor transparan blueprint "
                   "+ aturan batas maks 33 (D114-G)", "Perhitungan",
                   _norm_cek(checks), t, warn=True)


# ===== Tes terintegrasi Program Blueprint v2.0 Gelombang B+C+D+E (D115-G/D116-G/D117-G/D118-G) =====

# Konstanta Gelombang C (T102): interpreter venv laporan M13.
import os as _os_c
_ENGINE_C = Path(__file__).resolve().parent / "report_engine.py"
VENV_PYTHON = Path(_os_c.environ.get("REPORT_ENGINE_VENV_PYTHON")
                   or (Path.home() / "workspace" / "tools"
                       / "report-venv" / "bin" / "python"))

def _cfg_be():
    p = Path(__file__).resolve().parent / "config.json"
    return json.loads(p.read_text(encoding="utf-8"))


def _last_date_be(conn):
    return conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]


# ---------------- T100 — M10 Brief Malam ----------------



def test_t100(conn):
    t = time.time()
    import brief_malam as _bm
    cfg = _cfg_be()
    target = _last_date_be(conn)
    blok = _bm.compute_block(conn, cfg, target, snap=None)
    checks = []
    checks.append(_check("Tanggal blok = tanggal terakhir data",
                         target, blok["tanggal"]))
    checks.append({
        "label": "Baris ringkasan 1-4 baris, semua berlabel "
                 "'dari datamu'",
        "expected": "1..4 baris, sumber semua 'dari datamu'",
        "actual": (f"{len(blok['baris'])} baris, sumber "
                   f"{sorted({b['sumber'] for b in blok['baris']})}"),
        "ok": 1 <= len(blok["baris"]) <= 4
        and all(b["sumber"] == "dari datamu" for b in blok["baris"])
        and all(b["teks"] for b in blok["baris"])})
    tt = blok["targetTidur"]
    jam_ok = (isinstance(tt.get("jam"), str) and len(tt["jam"]) == 5
              and tt["jam"][2] == ":")
    checks.append({
        "label": "Target tidur cadangan: jam HH:MM + kebutuhan "
                 "dari config + label 'perkiraan dasar'",
        "expected": "jam HH:MM; kebutuhanJam 8; sumber "
                    "'perkiraan dasar'",
        "actual": (f"jam {tt.get('jam')}; kebutuhan "
                   f"{tt.get('kebutuhanJam')}; sumber "
                   f"{tt.get('sumber')}"),
        "ok": jam_ok and tt.get("kebutuhanJam") == 8
        and tt.get("sumber") == "perkiraan dasar"})
    snap_pt = {"pelatihTidur": {
        "jamTidurTarget": "21:45", "kebutuhanMalamIniJam": 8.75,
        "jamTidurBertahap": "22:15", "utang7HariJam": 3.5}}
    blok2 = _bm.compute_block(conn, cfg, target, snap=snap_pt)
    tt2 = blok2["targetTidur"]
    checks.append({
        "label": "Target tidur dari blok pelatihTidur snapshot "
                 "dipakai apa adanya (bukan hitung ulang)",
        "expected": "jam 21:45; kebutuhan 8,75; sumber "
                    "'dari datamu'",
        "actual": (f"jam {tt2.get('jam')}; kebutuhan "
                   f"{tt2.get('kebutuhanJam')}; sumber "
                   f"{tt2.get('sumber')}"),
        "ok": tt2.get("jam") == "21:45"
        and tt2.get("kebutuhanJam") == 8.75
        and tt2.get("sumber") == "dari datamu"})
    sor = blok["sorotan"]
    checks.append({
        "label": "Sorotan tanggal terakhir: null jujur atau "
                 "berisi n + label keyakinan sah",
        "expected": "null, atau n >= 1 dan labelKeyakinan di "
                    "{data_belum_cukup, indikasi_awal, pola}",
        "actual": ("null" if sor is None else
                   f"n {sor.get('n')}, label "
                   f"{sor.get('labelKeyakinan')}"),
        "ok": sor is None or (
            (sor.get("n") or 0) >= 1 and sor.get("labelKeyakinan")
            in ("data_belum_cukup", "indikasi_awal", "pola"))})
    # 1 Des 2026: tenis 246 menit (sesi beban tinggi) -> sorotan
    # malam sesudah sesi berat harus ada dengan contoh riwayat.
    blok1 = _bm.compute_block(conn, cfg, "2026-12-01", snap=None)
    sor1 = blok1["sorotan"]
    checks.append({
        "label": "Sorotan 1 Des (hari tenis berat): ada, n >= 8 "
                 "berlabel 'pola', nilai tengah tidur terisi",
        "expected": "sorotan ada; n >= 8; labelKeyakinan pola; "
                    "nilaiTengahTidurSesudahJam terisi",
        "actual": ("null" if sor1 is None else
                   f"n {sor1.get('n')}, label "
                   f"{sor1.get('labelKeyakinan')}, tengah "
                   f"{sor1.get('nilaiTengahTidurSesudahJam')}"),
        "ok": sor1 is not None and (sor1.get("n") or 0) >= 8
        and sor1.get("labelKeyakinan") == "pola"
        and sor1.get("nilaiTengahTidurSesudahJam") is not None})
    checks.append(_check("Catatan bahasa tetap M10 terisi",
                         True, bool(blok.get("catatanBahasa"))))
    checks.append({
        "label": "Persiapan besok terisi satu baris bertanggal "
                 "besok",
        "expected": "teks terisi; tanggal = target + 1 hari",
        "actual": (f"{blok['persiapanBesok'].get('tanggal')} / "
                   f"{bool(blok['persiapanBesok'].get('teks'))}"),
        "ok": bool(blok["persiapanBesok"].get("teks"))
        and blok["persiapanBesok"].get("tanggal") == (
            date.fromisoformat(target)
            + timedelta(days=1)).isoformat()})
    return _result("T100", "Brief Malam M10: struktur blok, label "
                   "sumber, target tidur snapshot vs cadangan, "
                   "sorotan sesi berat", "Perhitungan", checks, t)


# ---------------- T101 — M6 Konteks Hidup ----------------



def _fixture_conn_be():
    fd, path = tempfile.mkstemp(suffix=".db")
    c = sqlite3.connect(path)
    c.execute("CREATE TABLE daily (date TEXT, sleep_seconds REAL,"
              " stress_avg REAL, steps INTEGER, step_goal INTEGER,"
              " resting_hr INTEGER, hrv_last_night REAL,"
              " sleep_end_local TEXT)")
    c.execute("CREATE TABLE derived_daily (date TEXT, metric TEXT,"
              " z_score REAL, posisi TEXT, nilai REAL)")
    c.execute("CREATE TABLE life_events (id INTEGER PRIMARY KEY,"
              " tanggal TEXT, tipe_event TEXT, label TEXT,"
              " nilai_angka REAL, catatan TEXT,"
              " kecualikan_baseline INTEGER, sumber TEXT,"
              " created_at TEXT)")
    c.execute("CREATE TABLE activities (id INTEGER PRIMARY KEY,"
              " name TEXT, type TEXT, start_local TEXT,"
              " duration_seconds REAL, avg_hr REAL,"
              " deleted_in_garmin INTEGER)")
    return c




def test_t101(conn):
    t = time.time()
    import konteks_hidup as _kh
    cfg = _cfg_be()
    target = _last_date_be(conn)
    blok = _kh.compute_block(conn, cfg, target, snap=None)
    checks = []
    checks.append({
        "label": "Data nyata (jurnal kosong): kandidatPulih null "
                 "dengan alasan menyebut jurnal kosong",
        "expected": "kandidatPulih None; alasan memuat 'kosong'",
        "actual": (f"{blok['kandidatPulih']} / "
                   f"{blok['alasanKandidatPulih']}"),
        "ok": blok["kandidatPulih"] is None
        and "kosong" in (blok["alasanKandidatPulih"] or "")})
    pe = blok["pemicuException"]
    checks.append({
        "label": "Pemicu tanggal terakhir: struktur sah (aktif "
                 "dengan saranTag persis blueprint, atau tidak "
                 "aktif dengan alasan)",
        "expected": "aktif -> saranTag [Kerjaan padat, Begadang, "
                    "Makan kemalaman, Kurang fit]; tidak aktif -> "
                    "alasan terisi",
        "actual": (f"aktif {pe['aktif']}; saranTag "
                   f"{pe.get('saranTag')}; alasan "
                   f"{bool(pe.get('alasan'))}"),
        "ok": (pe["aktif"] and pe.get("saranTag") == [
            "Kerjaan padat", "Begadang", "Makan kemalaman",
            "Kurang fit"])
        or (not pe["aktif"] and bool(pe.get("alasan")))})
    fr = blok["frekuensiPemicu"]
    checks.append({
        "label": "Frekuensi historis pemicu: hitungan konsisten "
                 "(0 <= aktif <= dinilai <= total; persen cocok "
                 "hitung ulang)",
        "expected": "aktif <= dinilai <= total; persen = "
                    "100*aktif/dinilai (1 desimal)",
        "actual": (f"aktif {fr['nAktif']}, dinilai "
                   f"{fr['nHariDinilai']}, total "
                   f"{fr['totalHariData']}, persen "
                   f"{fr['persenDariHariDinilai']}"),
        "ok": 0 <= fr["nAktif"] <= fr["nHariDinilai"]
        <= fr["totalHariData"]
        and (fr["nHariDinilai"] == 0
             or fr["persenDariHariDinilai"] == round(
                 100.0 * fr["nAktif"] / fr["nHariDinilai"], 1))})
    # --- fixture: episode sakit terbuka + 2 hari normal ---
    fc = _fixture_conn_be()
    try:
        fc.execute("INSERT INTO life_events VALUES (1,"
                   " '2026-12-01', 'sakit', 'Sakit', NULL, NULL,"
                   " 1, 'cli', '2026-12-01T08:00:00+07:00')")
        for tgl in ("2026-12-09", "2026-12-10"):
            fc.execute("INSERT INTO daily VALUES (?, 18000, 25,"
                       " 5000, 8000, 50, 80.0, NULL)", (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'rhr', 0.3, 'normal untukmu', 50.0)",
                       (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'hrv', -0.5, 'normal untukmu', 80.0)",
                       (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'stres', 0.5, 'normal untukmu', 25.0)",
                       (tgl,))
        fc.commit()
        bf = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        kand = bf["kandidatPulih"]
        checks.append({
            "label": "Fixture: episode sakit terbuka + RHR & HRV "
                     "normal 2 hari berturut -> kandidat pulih "
                     "terdeteksi",
            "expected": "kandidat ada; eventId 1; tipe sakit; "
                        "sejak 2026-12-01; hariNormalBerturut 2; "
                        "saran 'tandai sudah pulih'",
            "actual": (f"{kand}"),
            "ok": kand is not None and kand["eventId"] == 1
            and kand["tipe"] == "sakit"
            and kand["sejak"] == "2026-12-01"
            and kand["hariNormalBerturut"] == 2
            and kand["saran"] == "tandai sudah pulih"})
        # Pemicu fixture: HRV z -2,5 tanpa sesi berat -> aktif;
        # sesudah sesi berat ditambahkan -> tidak aktif.
        fc.execute("INSERT INTO derived_daily VALUES"
                   " ('2026-12-10', 'hrv', -2.5,"
                   " 'di bawah normal', 40.0)")
        # ganti baris hrv normal 12-10 agar z terbaru yang terbaca
        # tetap -0,5? Tidak: modul membaca semua baris; baris
        # terakhir menang di peta dict. Urutan sisip menentukan.
        fc.commit()
        bf2 = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        fc.execute("INSERT INTO activities VALUES (9, 'Tennis',"
                   " 'tennis_v2', '2026-12-10 19:00:00', 7800,"
                   " 120.0, 0)")
        fc.commit()
        bf3 = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        checks.append({
            "label": "Fixture pemicu: sinyal jauh tanpa sesi "
                     "berat -> aktif; dengan sesi berat 130 "
                     "menit -> tidak aktif beralasan sesi",
            "expected": "tanpa sesi aktif True; dengan sesi "
                        "aktif False dan alasan menyebut sesi "
                        "beban tinggi",
            "actual": (f"tanpa sesi "
                       f"{bf2['pemicuException']['aktif']}; "
                       f"dengan sesi "
                       f"{bf3['pemicuException']['aktif']} / "
                       f"{bf3['pemicuException'].get('alasan')}"),
            "ok": bf2["pemicuException"]["aktif"] is True
            and bf3["pemicuException"]["aktif"] is False
            and "beban tinggi" in (
                bf3["pemicuException"].get("alasan") or "")})
    finally:
        fc.close()
    return _result("T101", "Konteks Hidup M6: kandidat pulih "
                   "(kosong jujur + fixture terdeteksi) dan "
                   "pemicu pengecualian + frekuensi historis",
                   "Data", checks, t)


# ---------------- T106 — M9 Healthspan ----------------



def test_t106(conn):
    t = time.time()
    import statistics as _st
    import healthspan as _hs
    cfg = _cfg_be()
    target = _last_date_be(conn)
    snap = None
    try:
        snap = json.loads((Path(__file__).resolve().parent
                           / "snapshot.json").read_text(
                               encoding="utf-8"))
    except Exception:
        snap = None
    blok = _hs.compute_block(conn, cfg, target, snap=snap)
    checks = []
    yoy = blok["tahunKeTahun"]
    checks.append({
        "label": "Tahun-ke-tahun jujur belum bisa",
        "expected": "status 'belum bisa'; alasan menyebut "
                    "1 Okt 2026 dan Okt 2027",
        "actual": f"{yoy.get('status')} / {yoy.get('alasan')}",
        "ok": yoy.get("status") == "belum bisa"
        and "1 Okt 2026" in (yoy.get("alasan") or "")
        and "Okt 2027" in (yoy.get("alasan") or "")})
    # Hitung ulang peta tebing tidur secara independen.
    rows = conn.execute(
        "SELECT date, sleep_seconds, hrv_last_night, resting_hr"
        " FROM daily WHERE date <= ? ORDER BY date",
        (target,)).fetchall()
    by_date = {r[0]: r for r in rows}

    def kunci_bin(jam):
        if jam < 4:
            return "<4"
        if jam < 5:
            return "4-5"
        if jam < 6:
            return "5-6"
        if jam < 7:
            return "6-7"
        return ">=7"

    kumpul = {}
    for dstr, secs, _h, _r in rows:
        if secs is None:
            continue
        besok = (date.fromisoformat(dstr)
                 + timedelta(days=1)).isoformat()
        rb = by_date.get(besok)
        if rb is None or rb[2] is None:
            continue
        kumpul.setdefault(kunci_bin(secs / 3600.0), []).append(
            float(rb[2]))
    bins = {b["bin"]: b for b in blok["petaTebingTidur"]["bins"]}
    cocok = len(bins) == 5
    for kunci, vals in kumpul.items():
        b = bins.get(kunci)
        if b is None or b["n"] != len(vals) or \
                b["medianHrvMalamBerikutnya"] != round(
                    _st.median(vals), 2):
            cocok = False
    for kunci, b in bins.items():
        if kunci not in kumpul and b["n"] != 0:
            cocok = False
    checks.append({
        "label": "Peta tebing tidur: 5 kelompok; n dan nilai "
                 "tengah HRV malam berikutnya cocok hitung ulang "
                 "independen dari daily",
        "expected": "semua kelompok cocok",
        "actual": (f"kelompok blok "
                   f"{ {k: (b['n'], b['medianHrvMalamBerikutnya']) for k, b in bins.items()} }; "
                   f"hitung ulang "
                   f"{ {k: (len(v), round(_st.median(v), 2)) for k, v in kumpul.items()} }"),
        "ok": cocok})
    amb = blok["petaTebingTidur"]["ambangTebing"]
    if amb is None:
        amb_ok = bool(blok["petaTebingTidur"]["alasanAmbang"])
        amb_actual = "null beralasan"
    else:
        a, b = amb["antaraBin"]
        amb_ok = amb["selisihMedianHrvMs"] == round(abs(
            bins[b]["medianHrvMalamBerikutnya"]
            - bins[a]["medianHrvMalamBerikutnya"]), 2)
        amb_actual = f"{amb['antaraBin']} selisih {amb['selisihMedianHrvMs']}"
    checks.append({
        "label": "Ambang tebing tidur: null beralasan, atau "
                 "selisihnya cocok dengan selisih nilai tengah "
                 "dua kelompoknya",
        "expected": "konsisten",
        "actual": amb_actual, "ok": amb_ok})
    pb = blok["petaTebingBeban"]
    checks.append({
        "label": "Peta tebing beban: metode terlabel proksi "
                 "bukan TRIMP; kelompok kuartil berlabel "
                 "keyakinan",
        "expected": "metode 'beban linear proyek (proksi, bukan "
                    "TRIMP)'; bins kosong beralasan atau 4 "
                    "kuartil berlabel",
        "actual": (f"metode {pb.get('metode')}; bins "
                   f"{len(pb.get('bins') or [])}; alasan "
                   f"{bool(pb.get('alasanAmbang'))}"),
        "ok": pb.get("metode") == "beban linear proyek (proksi, "
                                   "bukan TRIMP)"
        and (len(pb.get("bins") or []) == 4
             and all(b.get("labelKeyakinan") for b in pb["bins"])
             or (not pb.get("bins") and pb.get("alasanAmbang")))})
    if snap and snap.get("monthlyAggregates"):
        rb = blok["ringkasanBulanan"] or {}
        checks.append({
            "label": "Ringkasan bulanan dirujuk dari snapshot "
                     "(jumlah bulan sama, tidak dihitung ulang)",
            "expected": f"{len(snap['monthlyAggregates'])} bulan",
            "actual": f"{len(rb.get('bulan') or [])} bulan",
            "ok": len(rb.get("bulan") or [])
            == len(snap["monthlyAggregates"])})
    return _result("T106", "Healthspan M9: peta tebing tidur "
                   "cocok hitung ulang, tebing beban berlabel "
                   "proksi, tahun-ke-tahun jujur", "Perhitungan",
                   checks, t)
