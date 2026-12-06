# Bagian 16 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t74(_conn):
    """T74 (Gelombang 4, D80-G) — FIX-3 & perbaikan strain:
    (a) compute_acwr data kurang -> None (bukan 1,0);
    (b) compute_block fixture jarang -> acwr None + label
    'belum cukup data' + acwrMetode coupled-rolling;
    (c) trimp_48h_z tahan data ekstrem: satu hari beban ekstrem
    menggeser z robust jauh lebih kecil daripada z rata-rata/SD
    (dihitung pembanding di tes); (d) activity_load menjepit
    detak di atas batas 200."""
    t = time.time()
    import statistics as _st
    import strain_recovery as sr
    checks = []
    loads = {}
    d0 = date(2026, 10, 27)
    for i in range(35):
        loads[(d0 + timedelta(days=i)).isoformat()] = 10.0
    a_kurang = sr.compute_acwr(
        {k: v for k, v in loads.items() if k <= "2026-11-01"},
        date(2026, 11, 1))
    checks.append({
        "label": "compute_acwr 6 hari berbeban -> None",
        "expected": "None",
        "actual": str(a_kurang),
        "ok": a_kurang is None})
    acts = [(f"{(d0 + timedelta(days=i)).isoformat()} 07:00:00",
             1200, 100, 120) for i in range(3)]
    _tmp, conn = _fx_strain_db(acts, [])
    try:
        blk = sr.compute_block(
            conn, "2026-11-30",
            {"pribadi": {"hrMaks": 200, "kebutuhanTidurJam": 8}})
    finally:
        conn.close()
    checks.append({
        "label": "compute_block jarang: acwr None + label "
                 "'belum cukup data' + metode tercatat",
        "expected": "None; 'belum cukup data'; coupled-rolling",
        "actual": (f"{blk['acwr']}; {blk['acwrLabel']}; "
                   f"{blk['acwrMetode']}; fallback "
                   f"{blk['acwrFallback']}"),
        "ok": blk["acwr"] is None
        and blk["acwrLabel"] == "belum cukup data"
        and blk["acwrMetode"] == "coupled-rolling"
        and blk["acwrFallback"] is True})
    pola = [10.0, 12.0, 14.0, 12.0]
    loads2 = {(d0 + timedelta(days=i)).isoformat(): pola[i % 4]
              for i in range(35)}
    loads2["2026-11-10"] = 300.0

    def _z_populer(peta, hari):
        dist = [peta[(hari - timedelta(days=i)).isoformat()]
                + peta[(hari - timedelta(days=i + 1)).isoformat()]
                for i in range(28)]
        mu, sd = _st.fmean(dist), _st.pstdev(dist)
        return (dist[0] - mu) / sd if sd else 0.0

    def _z_robust_tes(peta, hari):
        dist = [peta[(hari - timedelta(days=i)).isoformat()]
                + peta[(hari - timedelta(days=i + 1)).isoformat()]
                for i in range(28)]
        tengah = _st.median(dist)
        mad = _st.median([abs(v - tengah) for v in dist])
        return (dist[0] - tengah) / (mad * 1.4826)

    hari_ini = date(2026, 11, 30)
    z_robust = sr.trimp_48h_z(loads2, hari_ini)
    z_harapan = _z_robust_tes(loads2, hari_ini)
    loads3 = dict(loads2)
    loads3["2026-11-10"] = pola[14 % 4]
    geser_robust = abs(z_robust
                       - sr.trimp_48h_z(loads3, hari_ini))
    geser_populer = abs(_z_populer(loads2, hari_ini)
                        - _z_populer(loads3, hari_ini))
    checks.append({
        "label": "z48 == rumus median/MAD hitungan independen; "
                 "lonjakan historis 300 menggeser z robust "
                 "< 0,05 tetapi z rata-rata/SD > 0,2",
        "expected": f"robust {z_harapan:.4f}; geser robust "
                    f"< 0,05; geser populer > 0,2",
        "actual": (f"robust {z_robust}; geser robust "
                   f"{geser_robust:.4f}; geser populer "
                   f"{geser_populer:.4f}"),
        "ok": z_robust is not None
        and abs(z_robust - z_harapan) < 1e-9
        and geser_robust < 0.05 and geser_populer > 0.2})
    beban = sr.activity_load(3600, 250, 250, 200, 200)
    checks.append({
        "label": "activity_load: HR 250 dijepit ke batas 200",
        "expected": "60.0",
        "actual": str(beban),
        "ok": beban == 60.0})
    return _result("T74", "FIX-3 label 'belum cukup data' + "
                   "statistik beban robust + batas detak 200 "
                   "(D80-G)", "Perhitungan", checks, t)


def test_t75(_conn):
    """T75 (Gelombang 4, D84-G) — Ambang klaim AI & jembatan
    Lapisan 3: (a) jenis 'relasi' butuh >= 20 pasangan pada
    kedua topik; ambang lama tidak berubah; (b) blok
    aiGuardrails menerbitkan jembatanLapisan3 (perintah tren/
    banding/distribusi terdaftar, aturan klaim memuat kewajiban
    jembatan, blok rekor ditunjuk) dan dict aturan lama tetap
    persis {7, 14}."""
    t = time.time()
    import ai_guardrails as ag
    import build_snapshot as bs
    checks = []
    rel = (ag.cukup_sampel(19, "relasi"),
           ag.cukup_sampel(20, "relasi"),
           ag.cukup_sampel(20, "relasi", "medis"),
           ag.cukup_sampel(2, "korelasi"),
           ag.cukup_sampel(6, "perbandingan", "medis"))
    checks.append({
        "label": "relasi: 19 False, 20 True (kedua topik); "
                 "ambang lama utuh",
        "expected": "(False, True, True, True, False)",
        "actual": str(rel),
        "ok": rel == (False, True, True, True, False)})
    _tmp, conn = _fx_integrity_conn()
    try:
        blok = bs.build_ai_guardrails_block("2026-11-30", conn)
    finally:
        conn.close()
    j = blok.get("jembatanLapisan3") or {}
    perintah = " ".join(p["perintah"]
                         for p in j.get("perintahTersedia") or [])
    checks.append({
        "label": "blok jembatan: perintah tren/banding/"
                 "distribusi + aturan klaim + blok rekor + "
                 "aturan lama {7, 14} utuh",
        "expected": "lengkap; aturan {7, 14}",
        "actual": (f"perintah {perintah[:60]}...; aturan "
                   f"{blok.get('aturan')}"),
        "ok": "--tren" in perintah and "--banding" in perintah
        and "--distribusi" in perintah
        and "wajib" in (j.get("aturanKlaim") or "").lower()
        and j.get("blokRekorKonteks") == "layers.allTimeRecords"
        and j.get("minPasanganRelasiAntarHari") == 20
        and blok.get("aturan") == {"minHariPerbandingan": 7,
                                    "minHariKorelasi": 14}})
    return _result("T75", "Ambang relasi antarhari 20 + kontrak "
                   "jembatan Lapisan 3 (D84-G)", "Perhitungan",
                   checks, t)


def test_t76(_conn):
    """T76 (Gelombang 4, D81-G) — Kelengkapan jujur + bahasa
    awam: (a) malam tanpa catatan tidur (sleep NULL): jam_tidur/
    jam_bangun/cakupan NULL (bukan 0/24) dan status siang BUKAN
    PENUH; (b) penanda selisih memakai teks awam 'bergeser ...
    menit dari biasanya' (bukan 'offset biasa'); (c) penanda
    pola memakai 'nilai tengah hari kerja/akhir pekan' (bukan
    'median kerja/pekan')."""
    t = time.time()
    import completeness
    checks = []
    conn = _fixture_conn()
    _fixture_day(conn, "2026-11-25", sleep_h=None, awake_h=15,
                 hrv=False, bb_charged=0, resp=False)
    r = _fixture_status(conn, "2026-11-25")
    checks.append({
        "label": "tidur NULL: komponen cakupan NULL, siang "
                 "bukan PENUH",
        "expected": "jam_tidur None; jam_bangun None; cakupan "
                    "None; siang != PENUH",
        "actual": (f"{r['jam_tidur']}; {r['jam_bangun']}; "
                   f"{r['cakupan_bangun']}; {r['status_siang']}"),
        "ok": r["jam_tidur"] is None and r["jam_bangun"] is None
        and r["cakupan_bangun"] is None
        and r["status_siang"] != "PENUH"})
    conn.close()
    conn = _fixture_conn()
    base = date(2026, 11, 2)
    for i in range(20):
        d = (base + timedelta(days=i)).isoformat()
        _fixture_day(conn, d, sleep_h=7, awake_h=10, proksi1_h=12)
    _fixture_day(conn, "2026-11-22", sleep_h=7, awake_h=10,
                 proksi1_h=13.5)
    rows = {x["date"]: x for x in completeness.compute_rows(
        conn, today_str="2026-11-28")}
    detail = " ".join(p["detail"] for p in
                      rows["2026-11-22"]["penanda"])
    checks.append({
        "label": "penanda selisih bahasa awam: 'bergeser ... "
                 "menit dari biasanya', tanpa 'offset biasa'",
        "expected": "mengandung 'bergeser' + 'menit dari "
                    "biasanya'",
        "actual": detail[:120],
        "ok": "bergeser" in detail
        and "menit dari biasanya" in detail
        and "offset biasa" not in detail})
    conn.close()
    conn = _fixture_conn()
    for i in range(20):
        d = (base + timedelta(days=i)).isoformat()
        _fixture_day(conn, d, sleep_h=7, awake_h=10)
    _fixture_day(conn, "2026-11-23", sleep_h=7, awake_h=4)
    rows = {x["date"]: x for x in completeness.compute_rows(
        conn, today_str="2026-11-28")}
    detail2 = " ".join(p["detail"] for p in
                       rows["2026-11-23"]["penanda"]
                       if p["jenis"] == "pola_menyimpang")
    checks.append({
        "label": "penanda pola bahasa awam: 'nilai tengah "
                 "hari kerja/akhir pekan', tanpa 'median "
                 "kerja/pekan'",
        "expected": "mengandung 'nilai tengah'",
        "actual": detail2[:120],
        "ok": "nilai tengah" in detail2
        and "dari median" not in detail2})
    conn.close()
    return _result("T76", "Kelengkapan: tidur kosong = NULL "
                   "jujur + penanda bahasa awam (D81-G)",
                   "Data", checks, t)



def _fx_penghubung_conn(n_hari, pola=None):
    """Fixture DB mini untuk penghubung_kejadian: tabel daily +
    activities + life_events kosong. `pola(i)` -> dict nilai
    hari ke-i (0-based)."""
    conn = sqlite3.connect(":memory:")
    conn.execute(
        "CREATE TABLE daily (date TEXT, sleep_seconds REAL,"
        " hrv_last_night REAL, resting_hr REAL, stress_avg REAL,"
        " steps REAL, bb_max REAL, bb_charged REAL,"
        " sleep_start_local TEXT)")
    conn.execute(
        "CREATE TABLE activities (start_local TEXT, type TEXT,"
        " duration_seconds REAL, deleted_in_garmin INTEGER)")
    conn.execute(
        "CREATE TABLE life_events (tanggal TEXT, tipe_event TEXT,"
        " kecualikan_baseline INTEGER, created_at TEXT, id INTEGER)")
    base = date(2026, 10, 1)
    for i in range(n_hari):
        v = (pola or (lambda i: {}))(i)
        d = (base + timedelta(days=i)).isoformat()
        conn.execute(
            "INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?)",
            (d, v.get("sleep_h", 5.0) * 3600.0, v.get("hrv", 80.0),
             v.get("rhr", 50.0), v.get("stres", 25.0),
             v.get("langkah", 5000.0), v.get("bb_max", 70.0),
             v.get("bb_charged", 50.0), v.get("mulai")))
    conn.commit()
    return conn


def test_t77(conn):
    """T77 (Gelombang 5, D86-G) — Penghubung kejadian: (a) pada
    data live, blok terbit == hasil hitung ulang deterministik
    dan setiap pola terbit memenuhi ambang prototipe (pasangan
    >= 20, kelompok >= 8, |kekuatan| >= 0,30, |selisih| >=
    ambang praktis) dengan kata wajib + contoh tanggal; pola
    ditahan TIDAK ada di blok; (b) fixture 10 hari: semua
    hubungan DITAHAN (n < 20); (c) fixture pola kuat buatan:
    hubungan tidur->stres TERBIT."""
    t = time.time()
    import penghubung_kejadian as pk
    checks = []
    hasil, _meta = pk.hitung_semua(conn)
    blok = pk.compute_block(conn)
    blok2 = pk.compute_block(conn)
    terbit = {h["id"]: h for h in hasil if h["status"] == "TERBIT"}
    ditahan = {h["id"] for h in hasil if h["status"] == "DITAHAN"}
    ids_blok = [p["id"] for p in blok["pola"]]
    langgar = []
    for p in blok["pola"]:
        h = terbit.get(p["id"])
        if h is None:
            langgar.append(f"{p['id']} tidak TERBIT di hitung ulang")
            continue
        if p["jumlahPasangan"] < pk.N_MIN_TOTAL \
                or p["kelompokA"]["jumlah"] < pk.N_MIN_KELOMPOK \
                or p["kelompokB"]["jumlah"] < pk.N_MIN_KELOMPOK \
                or abs(p["kekuatan"]) < pk.SPEARMAN_MIN \
                or abs(p["selisihNilaiTengah"]) \
                < pk.AMBANG_PRAKTIS[h["metrik_hasil"]]:
            langgar.append(f"{p['id']} di bawah ambang")
        if pk.KATA_WAJIB not in p["kutipan"] \
                or not p["contohTanggal"]:
            langgar.append(f"{p['id']} tanpa kata wajib/contoh")
    checks.append({
        "label": "blok live: semua pola terbit lolos ambang + "
                 "kata wajib + contoh; ditahan absen; hitungan "
                 "konsisten; deterministik",
        "expected": "0 pelanggaran; terbit+ditahan=16 (17 "
                    "dikurangi P5 pensiun SI-21, D142-G); blok "
                    "identik dua kali hitung",
        "actual": (f"pelanggaran {langgar}; blok "
                   f"{blok['jumlahTerbit']} terbit / "
                   f"{blok['jumlahDitahan']} ditahan / "
                   f"{blok['jumlahDiuji']} diuji; tumpang tindih "
                   f"ditahan {sorted(ditahan & set(ids_blok))}"),
        "ok": not langgar and not (ditahan & set(ids_blok))
        and blok["jumlahTerbit"] + blok["jumlahDitahan"]
        == blok["jumlahDiuji"] == len(hasil)
        and blok == blok2})
    fx = _fx_penghubung_conn(10)
    try:
        hasil_fx, _m = pk.hitung_semua(fx)
    finally:
        fx.close()
    checks.append({
        "label": "fixture 10 hari: semua hubungan ditahan "
                 "(n < 20)",
        "expected": "16 DITAHAN, 0 TERBIT",
        "actual": (f"{sum(1 for h in hasil_fx if h['status'] == 'DITAHAN')}"
                   f" ditahan, {sum(1 for h in hasil_fx if h['status'] == 'TERBIT')}"
                   " terbit"),
        "ok": all(h["status"] == "DITAHAN" for h in hasil_fx)
        and len(hasil_fx) == 16})
    # Penyelarasan WP-10 (D173-G): fixture bolak-balik sempurna
    # lama (tidur 4/6 bergantian) mempunyai autokorelasi lag-1
    # -1 pada kedua deret sehingga ukuran sampel efektif (ESS)
    # runtuh ke ~0 dan pola RESMI tertahan gerbang ESS — bukan
    # lagi bukti pola kuat yang sah. Fixture diganti deret
    # deterministik ber-autokorelasi rendah dengan hubungan
    # negatif sama kuatnya (Spearman terukur -0,94, n efektif
    # 38) sehingga maksud tes (pola kuat TERBIT) diuji pada
    # perilaku resmi baru dengan ketegasan setara.
    fx = _fx_penghubung_conn(
        40, lambda i: {"sleep_h": 4.0 + ((i * 29) % 23) / 10.0,
                       "stres": 58.0 - 6.0 * ((i * 29) % 23) / 10.0
                       + ((i * 13) % 5 - 2)})
    try:
        hasil_kuat, _m = pk.hitung_semua(fx)
    finally:
        fx.close()
    p1b = next(h for h in hasil_kuat if h["id"] == "P1b")
    checks.append({
        "label": "fixture pola kuat: tidur pendek -> stres "
                 "tinggi TERBIT (Spearman <= -0,90, lolos ESS)",
        "expected": "P1b TERBIT, kekuatan <= -0,90",
        "actual": f"P1b {p1b['status']}, kekuatan "
                  f"{p1b['spearman']}",
        "ok": p1b["status"] == "TERBIT"
        and p1b["spearman"] <= -0.90})
    return _result("T77", "Penghubung kejadian: ambang terbit "
                   "ditegakkan + kata wajib + deterministik "
                   "(D86-G)", "Perhitungan", checks, t)


def test_t78(conn):
    """T78 (Gelombang 5, D85-G) — Berkas konteks chat padat:
    (a) perkiraan token di bawah anggaran 8.000 dan angka
    tersimpan konsisten; (b) tidak ada kunci pipelineTests /
    activityDetails di kedalaman mana pun; (c) seksi wajib
    lengkap, indeks diperluas memuat langkah/BB maks/respirasi
    yang cocok dengan DB untuk baris tertua yang dipertahankan
    + cakupan mengikuti rentang terdeklarasi konteks
    (rentangIndeksHarian; F-A1 D158-G — asersi anggaran di
    (a) dan seluruh asersi lain tidak berubah); (d) peta
    sitasi: semua paper
    'utama' ada di PAPER dan terverifikasi sebagai judul di
    dokumen pustaka; tidak ada item Tidak Terverifikasi;
    (e) berkas di disk (bila asOf sama) identik dengan bangun
    ulang."""
    t = time.time()
    import chat_context as cc
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T78", "Konteks chat padat: anggaran "
                       "token + kelengkapan + sitasi (D85-G)",
                       "Data", checks, t)
    ctx = cc.bangun_konteks(snap, conn)
    est = cc.perkiraan_token(ctx)
    checks.append({
        "label": "anggaran token: perkiraan < 8.000 dan angka "
                 "tersimpan konsisten (±3)",
        "expected": "< 8000",
        "actual": f"perkiraan {est}, tersimpan "
                  f"{ctx['perkiraanToken']}, anggaran "
                  f"{ctx['anggaranToken']}",
        "ok": est < cc.ANGGARAN_TOKEN
        and abs(ctx["perkiraanToken"] - est) <= 3
        and ctx["anggaranToken"] == cc.ANGGARAN_TOKEN})

    def _scan(obj, kunci):
        if isinstance(obj, dict):
            return kunci in obj or any(
                _scan(v, kunci) for v in obj.values())
        if isinstance(obj, list):
            return any(_scan(v, kunci) for v in obj)
        return False
    checks.append({
        "label": "blok terlarang absen: pipelineTests & "
                 "activityDetails tidak ada di konteks",
        "expected": "keduanya absen",
        "actual": ("pipelineTests "
                   f"{'ADA' if _scan(ctx, 'pipelineTests') else 'absen'}; "
                   "activityDetails "
                   f"{'ADA' if _scan(ctx, 'activityDetails') else 'absen'}"),
        "ok": not _scan(ctx, "pipelineTests")
        and not _scan(ctx, "activityDetails")})
    baris = (ctx.get("indeksHarian") or "").splitlines()
    n_db = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    # F-A1 (D158-G): cakupan indeks mengikuti rentang yang
    # DINYATAKAN konteks itu sendiri (rentangIndeksHarian) —
    # jumlah baris + sel contoh diturunkan dari berkas live,
    # bukan dipatok: baris yang dipertahankan + baris yang
    # dibuang penegakan anggaran == min(hari DB, 120), dan sel
    # contoh diperiksa pada baris tertua yang DIPERTAHANKAN.
    rentang = ctx.get("rentangIndeksHarian") or {}
    tgl_awal = rentang.get("dari")
    langkah_db = conn.execute(
        "SELECT steps FROM daily WHERE date = ?",
        (tgl_awal,)).fetchone() if tgl_awal else None
    baris_awal = baris[1] if len(baris) > 1 else ""
    sel_awal = baris_awal.split("|")
    checks.append({
        "label": "indeks diperluas: header persis, cakupan "
                 "mengikuti rentang terdeklarasi, langkah "
                 "baris tertua dipertahankan cocok DB",
        "expected": f"header {cc.HEADER_INDEKS[:30]}...; "
                    f"rentang {rentang}; dipertahankan + "
                    f"dibuang = {min(n_db, cc.MAKS_HARI_INDEKS)}; "
                    f"langkah {tgl_awal} "
                    f"{langkah_db[0] if langkah_db else '-'}",
        "actual": f"baris data {len(baris) - 1}; rentang "
                  f"{rentang}; sel langkah baris awal "
                  f"{sel_awal[6] if len(sel_awal) > 6 else '-'}",
        "ok": baris and baris[0] == cc.HEADER_INDEKS
        and len(baris) - 1 == rentang.get("jumlahBaris")
        and rentang.get("dari")
        == (baris[1].split("|")[0] if len(baris) > 1 else None)
        and rentang.get("sampai")
        == (baris[-1].split("|")[0] if len(baris) > 1 else None)
        and (rentang.get("jumlahBaris") or 0)
        + (rentang.get("barisDibuang") or 0)
        == min(n_db, cc.MAKS_HARI_INDEKS)
        and langkah_db is not None and len(sel_awal) > 8
        and sel_awal[0] == tgl_awal
        and sel_awal[6] == cc._fmt(langkah_db[0])
        and sel_awal[7] != "" and sel_awal[8] != ""})
    # Dokumen pustaka adalah berkas proyek di sisi kode, bukan data:
    # selama run sinkron resmi GARMIN_HOME menunjuk area staging data
    # yang tidak memuat docs/, jadi jalurnya dirujuk dari folder kode
    # berkas ini sendiri (perbaikan sinkron, D96-G). Isi dan semua
    # pemeriksaan di bawah tidak berubah.
    dok = (Path(__file__).resolve().parent / "docs" / "research"
           / "PAPER_RESEARCH_2026.md").read_text(encoding="utf-8")
    utama = {pid for top in cc.PETA_TOPIK for pid in top["utama"]}
    hilang = [pid for pid in sorted(utama)
              if pid not in cc.PAPER or f"### {pid} " not in dok]
    ctx_json = json.dumps(ctx, ensure_ascii=False)
    terlarang = [s for s in ("Holy Grail", "Ultrahuman",
                             "Altwajre", "Workload Accumulation")
                 if s in ctx_json]
    checks.append({
        "label": "peta sitasi: paper utama lengkap & "
                 "terverifikasi di dokumen pustaka; item Tidak "
                 "Terverifikasi absen",
        "expected": "0 hilang; 0 terlarang",
        "actual": f"hilang {hilang}; terlarang {terlarang}",
        "ok": not hilang and not terlarang
        and ctx["petaSitasi"]["labelLuarPustaka"]
        == "di luar pustaka proyek"})
    berkas = GARMIN_HOME / "chat_context.json"
    if berkas.exists():
        try:
            di_disk = json.loads(berkas.read_text(encoding="utf-8"))
        except Exception:
            di_disk = None
        if di_disk is not None \
                and di_disk.get("asOf") == snap.get("asOf"):
            sama = di_disk == ctx
            checks.append({
                "label": "berkas chat_context.json di disk "
                         "identik dengan bangun ulang",
                "expected": "identik",
                "actual": "identik" if sama else "BERBEDA",
                "ok": sama})
    return _result("T78", "Konteks chat padat: anggaran token "
                   "+ kelengkapan + sitasi (D85-G)", "Data",
                   checks, t)


def _fx_snapshot_cek():
    """Snapshot fixture kecil & tetap untuk pemeriksa angka:
    nilai 1 Des 2026 persis contoh kerja audit AI-04."""
    return {
        "asOf": "2026-12-01T21:29:40+07:00",
        "generatedForDate": "2026-12-01",
        "days": [{
            "date": "2026-12-01", "hrvLastNightAvg": 95,
            "restingHeartRate": 47, "steps": 11202,
            "stressAvg": 34, "sleepScore": 56,
            "bodyBatteryLatest": 5, "bodyBatteryMax": 92,
            "bodyBatteryCharged": 53, "sleepSeconds": 16020,
            "respirasiTidur": 15.0, "distanceMeters": 3000,
            "caloriesTotal": 2000}],
        "dailyHistoryCompact": (
            "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|"
            "OLAHRAGA|EVENT\n"
            "2026-11-11|44|52|1.4|30|40|-|-"),
        "layers": {"allTimeRecords": [
            {"label": "Tidur terpendek", "date": "2026-11-11",
             "value": 1.39, "unit": "jam"}]},
        "healthRecords": {"records": []},
    }
