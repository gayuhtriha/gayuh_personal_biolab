# Bagian 03 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang nama modul
# tests_hermetik, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t01(conn):
    """T01 — batas kategori stres dibaca dari config label.stres (D5 v2):
    0,25->Rest; 26,50->Low; 51,75->Medium; 76,100->High, lewat helper
    pipeline config_store.stress_category (sumber harapan: D5 v2)."""
    t = time.time()
    import config_store
    cfg = config_store.read_config()
    expected_ranges = [
        {"min": 0, "max": 25, "label": "Rest"},
        {"min": 26, "max": 50, "label": "Low"},
        {"min": 51, "max": 75, "label": "Medium"},
        {"min": 76, "max": 100, "label": "High"},
    ]
    checks = [
        {"label": "label.stres di config = D5 v2",
         "expected": json.dumps(expected_ranges),
         "actual": json.dumps(cfg["label"]["stres"]),
         "ok": cfg["label"]["stres"] == expected_ranges},
        {"label": "label.hrv di config",
         "expected": "Balanced/Unbalanced/Low/Poor",
         "actual": "/".join(cfg["label"]["hrv"]),
         "ok": cfg["label"]["hrv"] == ["Balanced", "Unbalanced",
                                       "Low", "Poor"]},
        {"label": "label.faseTidur di config",
         "expected": "Deep/Light/REM/Awake",
         "actual": "/".join(cfg["label"]["faseTidur"]),
         "ok": cfg["label"]["faseTidur"] == ["Deep", "Light", "REM",
                                             "Awake"]},
    ]
    for val, exp in [(0, "Rest"), (25, "Rest"), (26, "Low"), (50, "Low"),
                     (51, "Medium"), (75, "Medium"), (76, "High"),
                     (100, "High")]:
        got = config_store.stress_category(val, cfg)
        checks.append({"label": f"stress_category({val})",
                       "expected": exp, "actual": got, "ok": got == exp})
    return _result("T01", "Batas kategori stres dari config (D5 v2)",
                   "Konfigurasi", checks, t)


def test_v01(_conn):
    t = time.time()
    checks = []

    def scenario(name, d, expect_m, expect_s, **kw):
        conn = _fixture_conn()
        _fixture_day(conn, d, **kw)
        r = _fixture_status(conn, d)
        checks.append(_check(f"{name} MALAM", expect_m, r["status_malam"]))
        checks.append(_check(f"{name} SIANG", expect_s, r["status_siang"]))
        conn.close()
        return r

    scenario("S1 kerja biasa", "2026-11-25", "LENGKAP", "STANDAR",
             sleep_h=7, awake_h=9.5)
    scenario("S2 kerja + acara malam", "2026-11-25", "LENGKAP", "PENUH",
             sleep_h=7, awake_h=15.5)
    scenario("S3 pekan olahraga pagi", "2026-11-22", "LENGKAP", "PARSIAL",
             sleep_h=7, awake_h=3)
    scenario("S4 pekan seharian", "2026-11-22", "LENGKAP", "PENUH",
             sleep_h=7, awake_h=16.5)
    scenario("S5 tidak dipakai saat tidur", "2026-11-25", "KOSONG", "PARSIAL",
             sleep_h=None, awake_h=5, hrv=False, bb_charged=0, resp=False)
    r6 = scenario("S6 dilepas tengah malam", "2026-11-25", "PARSIAL", "STANDAR",
                  sleep_h=6, awake_h=9, hrv=False)
    checks.append(_check("S6 tidur_tersedia", True, r6["tidur_tersedia"]))
    checks.append(_check("S6 hrv_tersedia", False, r6["hrv_tersedia"]))
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=2, awake_h=10)
    r7 = _fixture_status(conn, "2026-11-25")
    checks.append(_check("S7 MALAM", "LENGKAP", r7["status_malam"]))
    checks.append(_check("S7 penanda tidur_pendek", True,
                         any(p["jenis"] == "tidur_pendek" for p in r7["penanda"])))
    conn.close()
    scenario("S8 dicas 1 jam siang", "2026-11-25", "LENGKAP", "STANDAR",
             sleep_h=7, awake_h=8.5)
    scenario("S9 hari pertama mulai siang", "2026-11-25", "KOSONG", "PARSIAL",
             sleep_h=None, awake_h=3.65, hrv=False, bb_charged=10, resp=False)
    # S10 (ditulis ulang Step 0.5c, kontrak B3): hari berjalan tidak
    # lagi berstatus "BERJALAN" — statusnya status DASAR hasil aturan
    # (tidur 5 j + semua tersedia = LENGKAP; pakai 6 j dari 19 j bangun
    # = PARSIAL) dan flag berjalan=True hanya untuk tanggal asOf.
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-28", sleep_h=5, awake_h=6)
    _fixture_day(conn, "2026-11-25", sleep_h=7, awake_h=9.5)
    r10 = _fixture_status(conn, "2026-11-28")
    r10_lampau = _fixture_status(conn, "2026-11-25")
    checks.append(_check("S10 MALAM (status dasar)", "LENGKAP", r10["status_malam"]))
    checks.append(_check("S10 SIANG (status dasar)", "PARSIAL", r10["status_siang"]))
    checks.append(_check("S10 flag berjalan tanggal asOf", True, r10["berjalan"]))
    checks.append(_check("S10 flag berjalan tanggal lampau", False,
                         r10_lampau["berjalan"]))
    conn.close()
    # S11: data terlambat masuk -> status berubah + riwayat tercatat.
    import completeness
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=7, awake_h=4)
    completeness.recompute(conn, fetch=False, today_str="2026-11-28")
    s1 = conn.execute("SELECT status_siang FROM completeness"
                      " WHERE date = '2026-11-25'").fetchone()[0]
    conn.execute("UPDATE completeness SET measurable_awake_s = ?"
                 " WHERE date = '2026-11-25'", (int(9.5 * 3600),))
    conn.commit()
    completeness.recompute(conn, fetch=False, today_str="2026-11-28")
    s2 = conn.execute("SELECT status_siang FROM completeness"
                      " WHERE date = '2026-11-25'").fetchone()[0]
    hist = conn.execute(
        "SELECT COUNT(*) FROM completeness_history WHERE date = '2026-11-25'"
        " AND dimensi = 'siang' AND status_lama = 'PARSIAL'"
        " AND status_baru = 'STANDAR' AND sumber = 'otomatis'").fetchone()[0]
    checks.append(_check("S11 status awal", "PARSIAL", s1))
    checks.append(_check("S11 status setelah sinkron ulang", "STANDAR", s2))
    checks.append(_check("S11 riwayat perubahan tercatat", True, hist >= 1))
    conn.close()
    return _result("V01", "Fixture sintetis S1–S11 menghasilkan status yang diharapkan",
                   "Kelengkapan", checks, t)


def test_v02(_conn):
    t = time.time()
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=7, awake_h=9.5, steps=8000)
    a = _fixture_status(conn, "2026-11-25")
    conn2 = _fixture_conn()
    _fixture_day(conn2, "2026-11-25", sleep_h=7, awake_h=9.5, steps=800)
    b = _fixture_status(conn2, "2026-11-25")
    checks = [
        _check("MALAM sama saat langkah x0,1", a["status_malam"], b["status_malam"]),
        _check("SIANG sama saat langkah x0,1", a["status_siang"], b["status_siang"]),
    ]
    conn.close(); conn2.close()
    return _result("V02", "Status tidak berubah jika nilai metrik pada fixture diubah (langkah x0,1)",
                   "Kelengkapan", checks, t)


def test_v03(_conn):
    t = time.time()
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=7, awake_h=10, proksi1_h=12.5)
    a = _fixture_status(conn, "2026-11-25")
    conn2 = _fixture_conn()
    _fixture_day(conn2, "2026-11-25", sleep_h=7, awake_h=10)
    b = _fixture_status(conn2, "2026-11-25")
    checks = [
        _check("Selisih proksi 2,5 j -> penanda proksi_selisih", True,
               any(p["jenis"] == "proksi_selisih" for p in a["penanda"])),
        _check("Proksi konsisten -> tanpa penanda proksi_selisih", False,
               any(p["jenis"] == "proksi_selisih" for p in b["penanda"])),
        _check("Penanda tidak mengubah status SIANG", "STANDAR", a["status_siang"]),
    ]
    conn.close(); conn2.close()
    return _result("V03", "Selisih proksi > 60 menit memunculkan 'perlu konfirmasi'; status tidak berubah",
                   "Kelengkapan", checks, t)


def test_v04(_conn):
    t = time.time()
    import completeness
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=7, awake_h=4)
    completeness.recompute(conn, fetch=False, today_str="2026-11-28")
    completeness.apply_confirmation(
        conn, "2026-11-25", "pola_menyimpang", "jam dicas", tepat=False,
        status_siang_baru="STANDAR")
    row = conn.execute("SELECT status_siang FROM completeness"
                       " WHERE date = '2026-11-25'").fetchone()
    conf = conn.execute("SELECT COUNT(*) FROM confirmations"
                        " WHERE date = '2026-11-25' AND aktif = 1").fetchone()[0]
    hist_m = conn.execute("SELECT COUNT(*) FROM completeness_history"
                          " WHERE date = '2026-11-25' AND sumber = 'manual'"
                          ).fetchone()[0]
    ok_undo = completeness.undo_confirmation(conn, "2026-11-25")
    row2 = conn.execute("SELECT status_siang FROM completeness"
                        " WHERE date = '2026-11-25'").fetchone()
    checks = [
        _check("Status SIANG setelah konfirmasi", "STANDAR", row[0]),
        _check("Konfirmasi tersimpan & aktif", 1, conf),
        _check("Perubahan manual tercatat di riwayat", True, hist_m >= 1),
        _check("Batalkan berhasil", True, ok_undo),
        _check("Status SIANG kembali asli setelah batal", "PARSIAL", row2[0]),
    ]
    conn.close()
    return _result("V04", "Konfirmasi manual tersimpan, mengubah status, tercatat, dan bisa dibatalkan",
                   "Kelengkapan", checks, t)


def test_v06(_conn):
    t = time.time()
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=6, awake_h=9, hrv=False)
    r = _fixture_status(conn, "2026-11-25")
    checks = [
        _check("tidur_tersedia", True, r["tidur_tersedia"]),
        _check("hrv_tersedia", False, r["hrv_tersedia"]),
        _check("Status MALAM", "PARSIAL", r["status_malam"]),
        _check("Alasan menyebut HRV", True,
               any("HRV" in a for a in r["alasan_malam"])),
    ]
    conn.close()
    return _result("V06", "Ketersediaan per metrik: tidur terekam, HRV hilang -> MALAM PARSIAL",
                   "Kelengkapan", checks, t)


def test_v07(_conn):
    t = time.time()
    from datetime import date as _d, timedelta as _td
    import completeness
    checks = []
    # Pola dasar: 20 hari selisih proksi stres konstan +2,0 jam.
    conn = _fixture_conn()
    base = _d(2026, 11, 1)
    for k in range(20):
        _fixture_day(conn, (base + _td(days=k)).isoformat(),
                     sleep_h=7, awake_h=10, proksi1_h=12)
    _fixture_day(conn, "2026-11-21", sleep_h=7, awake_h=10, proksi1_h=12.1)
    _fixture_day(conn, "2026-11-22", sleep_h=7, awake_h=10, proksi1_h=13.5)
    rows = {r["date"]: r for r in
            completeness.compute_rows(conn, today_str="2026-11-28")}

    def has_flag(d):
        return any(p["jenis"] == "proksi_selisih" for p in rows[d]["penanda"])

    checks.append(_check(
        "Selisih +2,1 j vs offset +2,0 j (deviasi 6 mnt) -> tanpa penanda",
        False, has_flag("2026-11-21")))
    checks.append(_check(
        "Selisih +3,5 j vs offset +2,0 j (deviasi 90 mnt) -> penanda",
        True, has_flag("2026-11-22")))
    conn.close()
    # Data awal < 14 hari: toleransi absolut 120 menit.
    conn2 = _fixture_conn()
    _fixture_day(conn2, "2026-11-01", sleep_h=7, awake_h=10, proksi1_h=11.5)
    _fixture_day(conn2, "2026-11-02", sleep_h=7, awake_h=10, proksi1_h=12.5)
    rows2 = {r["date"]: r for r in
             completeness.compute_rows(conn2, today_str="2026-11-28")}

    def has2(d):
        return any(p["jenis"] == "proksi_selisih" for p in rows2[d]["penanda"])

    checks.append(_check(
        "Hari pertama: selisih 90 mnt < 120 -> tanpa penanda",
        False, has2("2026-11-01")))
    checks.append(_check(
        "Hari kedua: selisih 150 mnt > 120 -> penanda",
        True, has2("2026-11-02")))
    conn2.close()
    return _result("V07", "Penanda proksi relatif: menyimpang > 60 mnt dari offset 28 hari; data < 14 hari toleransi absolut 120 mnt",
                   "Kelengkapan", checks, t)


def test_v08(_conn):
    t = time.time()
    from datetime import timedelta as _td
    import completeness
    conn = _fixture_conn()
    # Tanggal fixture DAN cutoff antrean kini sama-sama dari jam run
    # (asOf, D19) — sebelumnya keduanya dari jam dinding, tidak teruji
    # dengan jam palsu.
    today_d = _asof_date()
    d_recent = (today_d - _td(days=2)).isoformat()
    d_old = (today_d - _td(days=10)).isoformat()
    _fixture_day(conn, d_recent, sleep_h=2, awake_h=10)
    _fixture_day(conn, d_old, sleep_h=2, awake_h=10)
    completeness.recompute(conn, fetch=False, today_str=today_d.isoformat())
    s = completeness.summary_payload(conn, today_str=today_d.isoformat())
    queue_dates = [q["date"] for q in s["confirmationQueue"]]
    checks = [
        _check("Antrean hanya berisi penanda 7 hari terakhir",
               [d_recent], queue_dates),
        _check("Penanda lama terarsip (tidak meminta jawaban)", True,
               s["confirmationQueueArchived"] >= 1),
    ]
    conn.close()
    return _result("V08", "Antrean 'perlu konfirmasi' hanya memuat penanda 7 hari terakhir; sisanya terarsip",
                   "Kelengkapan", checks, t)


# ---------------- WP-4 (D173-G): Exit Gate statistik deret waktu ----------------
# Fixture sintetis beku berlabel untuk Paket Kerja 4: ESS
# (ukuran sampel efektif), kunci FDR (pengendali proporsi
# temuan palsu), penjaga resolusi konformal, ACWR EWMA
# (rasio beban akut:kronis dari rata-rata bergerak
# eksponensial), dan stabilitas sekuensial. Semua angka
# harapan dihitung ulang independen di dalam tes.

def _fixture_ar1(phi, n, benih):
    """Deret AR(1) deterministik (benih tetap) untuk fixture
    ESS: nilai berikutnya = phi x nilai kini + derau gauss."""
    import random as _rnd
    rng = _rnd.Random(benih)
    out, v = [], 0.0
    for _ in range(n):
        v = phi * v + rng.gauss(0, 1)
        out.append(v)
    return out


def _fixture_pasangan_palsu():
    """Pasangan positif-palsu berautokorelasi kuat (fixture
    beku WP-4): dua deret AR(1) SALING BEBAS phi=0,92 (benih
    gabungan 0) yang secara kebetulan berkorelasi Spearman
    ±0,42 — selang cara lama (n mentah) tidak menyentuh 0,
    tetapi autokorelasi lag-1 kedua deret tinggi sehingga
    n efektif runtuh ke ±11."""
    import random as _rnd
    rng = _rnd.Random(0)
    xs, ys = [], []
    vx = vy = 0.0
    for _ in range(60):
        vx = 0.92 * vx + rng.gauss(0, 1)
        xs.append(vx)
    for _ in range(60):
        vy = 0.92 * vy + rng.gauss(0, 1)
        ys.append(vy)
    return list(zip(xs, ys))


def _fixture_pasangan_sejati():
    """Pasangan sejati (fixture beku WP-4): y = 2x + derau
    kecil atas x acak nyaris tanpa autokorelasi (benih 1000);
    Spearman ±0,96, n efektif ± n mentah."""
    import random as _rnd
    rng = _rnd.Random(1000)
    xs = [rng.gauss(0, 1) for _ in range(60)]
    return [(v, 2.0 * v + rng.gauss(0, 0.5)) for v in xs]


def test_h07():
    """Exit Gate WP-4 (a): pola positif-palsu berautokorelasi
    kuat TERTAHAN gerbang ESS (n efektif < 20 dan/atau selang
    ESS melebar hingga menyentuh 0), sementara pola sejati
    pada fixture yang sama LOLOS. Prasyarat fixture dibuktikan
    dulu: selang cara lama (Fisher dengan n mentah, dihitung
    independen di sini) untuk pola palsu TIDAK menyentuh 0 —
    tanpa ESS pola itu akan lolos."""
    t = time.time()
    import math as _m
    import periksa_pola as pp
    palsu = _fixture_pasangan_palsu()
    sejati = _fixture_pasangan_sejati()
    g = pp.gerbang_dari_pasangan(
        {"palsu": palsu, "sejati": sejati}, m_fdr=2)
    hp = (g.get("hasil") or {}).get("palsu") or {}
    hs = (g.get("hasil") or {}).get("sejati") or {}
    # Selang cara lama independen (Fisher-z, n mentah) untuk
    # pola palsu — prasyarat bahwa fixture ini memang jebakan.
    rho_p = hp.get("rho")
    ci_lama = None
    if rho_p is not None and abs(rho_p) < 1:
        z = _m.atanh(rho_p)
        se = 1.0 / _m.sqrt(len(palsu) - 3)
        ci_lama = [_m.tanh(z - 1.96 * se), _m.tanh(z + 1.96 * se)]
    checks = [
        _cek("gerbang tersedia (venv statistik)",
             True, g.get("tersedia"), g.get("tersedia") is True),
        _cek("prasyarat fixture: selang cara lama pola palsu "
             "tidak menyentuh 0 (akan lolos tanpa ESS)",
             "tidak menyentuh 0",
             f"{ci_lama}",
             ci_lama is not None
             and not (ci_lama[0] <= 0 <= ci_lama[1])),
        _cek("pola palsu: n efektif tercatat < 20",
             "< 20", hp.get("nEfektif"),
             hp.get("nEfektif") is not None and hp["nEfektif"] < 20),
        _cek("pola palsu: r lag-1 kedua deret tercatat kuat "
             "(> 0,5)",
             "> 0,5 / > 0,5",
             f"{hp.get('rLag1X')} / {hp.get('rLag1Y')}",
             (hp.get("rLag1X") or 0) > 0.5
             and (hp.get("rLag1Y") or 0) > 0.5),
        _cek("pola palsu: TERTAHAN gerbang dengan alasan ESS",
             "lolosGerbang False + alasan ESS",
             f"{hp.get('lolosGerbang')} / {hp.get('alasanDitahan')}",
             hp.get("lolosGerbang") is False
             and any("ukuran sampel efektif" in a
                     for a in hp.get("alasanDitahan") or [])),
        _cek("pola palsu: selang ESS melebar hingga menyentuh 0",
             "menyentuh 0", f"{hp.get('sk95')}",
             hp.get("sk95") is not None
             and hp["sk95"][0] <= 0 <= hp["sk95"][1]),
        _cek("pola sejati: n efektif >= 20 dan lolos gerbang",
             ">= 20 + lolos",
             f"{hs.get('nEfektif')} / {hs.get('lolosGerbang')}",
             (hs.get("nEfektif") or 0) >= 20
             and hs.get("lolosGerbang") is True),
        _cek("kedua pola: n mentah tercatat 60",
             "60 / 60", f"{hp.get('n')} / {hs.get('n')}",
             hp.get("n") == 60 and hs.get("n") == 60),
    ]
    return _hasil("H07", "WP-4 Exit Gate (a): ESS menahan pola "
                  "positif-palsu berautokorelasi kuat; pola "
                  "sejati lolos (D173-G)", checks, t)


def test_h08():
    """Exit Gate WP-4 (b): pembagi FDR terkunci di 47 gabungan
    (30 W + 17 P): konstanta sama di ketiga modul pola; koreksi
    Benjamini-Hochberg dengan pembagi 47 cocok hitung tangan;
    dan memensiunkan satu pola dari keluarga fixture TIDAK
    mengubah nilai-p terkoreksi pola lain bila pembagi
    terkunci dipakai (sedangkan tanpa kunci nilainya berubah
    — pembanding negatif)."""
    t = time.time()
    import periksa_pola as pp
    import penghubung_kejadian as pk
    import pola_wawasan as pw
    adj = pp.koreksi_bh({"a": 0.001, "b": 0.01, "c": 0.04}, 47)
    kuat = _fixture_pasangan_sejati()
    import random as _rnd
    rng = _rnd.Random(7)
    bising = [(rng.gauss(0, 1), rng.gauss(0, 1)) for _ in range(60)]
    g1 = pp.gerbang_dari_pasangan(
        {"KUAT": kuat, "BISING": bising}, m_fdr=pp.M_P_TERKUNCI)
    g2 = pp.gerbang_dari_pasangan(
        {"KUAT": kuat}, m_fdr=pp.M_P_TERKUNCI)
    g3 = pp.gerbang_dari_pasangan({"KUAT": kuat})
    p1 = (g1.get("hasil") or {}).get("KUAT", {}).get("pFdr")
    p2 = (g2.get("hasil") or {}).get("KUAT", {}).get("pFdr")
    p3 = (g3.get("hasil") or {}).get("KUAT", {}).get("pFdr")
    checks = [
        _cek("konstanta terkunci: M_W + M_P = M_TOTAL = 47 di "
             "periksa_pola",
             "30 + 17 = 47",
             f"{pp.M_W_TERKUNCI} + {pp.M_P_TERKUNCI} = "
             f"{pp.M_TOTAL_TERKUNCI}",
             pp.M_W_TERKUNCI == 30 and pp.M_P_TERKUNCI == 17
             and pp.M_TOTAL_TERKUNCI == 47
             and pp.M_W_TERKUNCI + pp.M_P_TERKUNCI
             == pp.M_TOTAL_TERKUNCI),
        _cek("konstanta sama di penghubung_kejadian + "
             "pola_wawasan",
             "17/30/47 + 30/47",
             f"{pk.M_P_TERKUNCI}/{pk.M_W_TERKUNCI}/"
             f"{pk.M_TOTAL_TERKUNCI} + {pw.M_W_TERKUNCI}/"
             f"{pw.M_TOTAL_TERKUNCI}",
             (pk.M_P_TERKUNCI, pk.M_W_TERKUNCI, pk.M_TOTAL_TERKUNCI)
             == (17, 30, 47)
             and (pw.M_W_TERKUNCI, pw.M_TOTAL_TERKUNCI) == (30, 47)),
        _cek("BH pembagi 47 cocok hitung tangan "
             "(0,001/0,01/0,04 -> 0,047/0,235/0,6267)",
             "0.047/0.235/0.6267",
             f"{adj.get('a')}/{adj.get('b')}/{adj.get('c')}",
             abs(adj["a"] - 0.047) < 1e-9
             and abs(adj["b"] - 0.235) < 1e-9
             and abs(adj["c"] - 0.6266667) < 1e-6),
        _cek("pensiun pola BISING: pFdr KUAT tidak berubah "
             "dengan pembagi terkunci 17",
             f"{p1}", f"{p2}",
             p1 is not None and p1 == p2
             and g1.get("mFdr") == 17 and g2.get("mFdr") == 17),
        _cek("pembanding negatif: tanpa kunci, pensiun yang "
             "sama mengubah pFdr (pembagi menyusut ke 1)",
             "berubah + mFdr 1", f"{p3} / mFdr {g3.get('mFdr')}",
             p3 is not None and p3 != p1 and g3.get("mFdr") == 1),
    ]
    return _hasil("H08", "WP-4 Exit Gate (b): pembagi FDR "
                  "terkunci 47 gabungan (30 W + 17 P); pensiun "
                  "pola tidak mengubah pembagi (D173-G)",
                  checks, t)
