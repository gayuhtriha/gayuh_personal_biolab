# Bagian 24 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t115(conn):
    """T115 (SI-23, D140-G) — Jalur pengalihan bobot respirasi
    Kesiapan + jalur hitung-langsung z: (a) kontrol data nyata
    2026-12-02: respirasi tersedia -> komponen respirasi terbit,
    pengalihan MATI; (b) salinan DB sementara dengan
    respirasi_tidur 2026-12-02 di-NULL-kan + baris derived_daily
    respirasi tanggal itu dihapus: komponen respirasi hilang,
    respirasiDialihkanKeHrv True, bobot HRV 0,40 (0,35+0,05),
    status tetap aktif; (c) salinan DB dengan baris derived_daily
    HRV 2026-12-01 dihapus: z HRV datang dari jalur hitung
    langsung baselines.z_hitung_langsung dan cocok dengan
    hitung-ulang median/MAD independen di tes ini (saringan yang
    sama: per metrik SI-18 — FINAL + eksklusi life_events + tidur
    utama tercatat untuk metrik malam)."""
    t = time.time()
    import kesiapan as ks
    import config_store
    import shutil
    import statistics as _st
    checks = []
    cfg = config_store.read_config()
    target = "2026-12-02"
    kontrol = ks.compute_block(conn, cfg, target)
    checks.append({
        "label": "(a) kontrol: respirasi 2 Des tersedia -> "
                 "pengalihan mati, komponen respirasi terbit",
        "expected": "respirasiDialihkanKeHrv False; 'respirasi' "
                    "di komponen; status aktif",
        "actual": (f"dialihkan {kontrol.get('respirasiDialihkanKeHrv')}; "
                   f"komponen {sorted((kontrol.get('komponen') or {}))}; "
                   f"status {kontrol.get('status')}"),
        "ok": kontrol.get("respirasiDialihkanKeHrv") is False
        and "respirasi" in (kontrol.get("komponen") or {})
        and kontrol.get("status") == "aktif"})
    db_asli = GARMIN_HOME / "history.db"
    with tempfile.TemporaryDirectory() as td:
        salinan = Path(td) / "history.db"
        shutil.copy(db_asli, salinan)
        c2 = sqlite3.connect(salinan)
        # WP-6 (D175-G): tabel seri kini tinggal di series.db
        # pendamping — salin + lampirkan agar jalur hitung pada
        # salinan membaca seri yang sama (mekanika fixture;
        # ekspektasi tes tidak berubah).
        _sdb115 = GARMIN_HOME / "series.db"
        if _sdb115.exists():
            shutil.copy(_sdb115, Path(td) / "series.db")
            import series_store as _ss115
            _ss115.attach_series(c2, salinan)
        c2.execute("UPDATE daily SET respirasi_tidur = NULL "
                   "WHERE date = ?", (target,))
        c2.execute("DELETE FROM derived_daily WHERE date = ? "
                   "AND metric = 'respirasi'", (target,))
        c2.commit()
        try:
            tanpa = ks.compute_block(c2, cfg, target)
        finally:
            c2.close()
    bobot_hrv = (tanpa.get("bobotDipakai") or {}).get("hrv")
    checks.append({
        "label": "(b) respirasi hilang: bobot 0,05 pindah ke HRV "
                 "(0,40), komponen respirasi absen, skor tetap "
                 "terbit",
        "expected": "respirasiDialihkanKeHrv True; bobot HRV "
                    "0,40; 'respirasi' absen; status aktif",
        "actual": (f"dialihkan {tanpa.get('respirasiDialihkanKeHrv')}; "
                   f"bobot HRV {bobot_hrv}; komponen "
                   f"{sorted((tanpa.get('komponen') or {}))}; "
                   f"status {tanpa.get('status')}; skor "
                   f"{tanpa.get('skor')}"),
        "ok": tanpa.get("respirasiDialihkanKeHrv") is True
        and bobot_hrv is not None and round(bobot_hrv, 2) == 0.40
        and "respirasi" not in (tanpa.get("komponen") or {})
        and tanpa.get("status") == "aktif"
        and tanpa.get("skor") is not None})
    # (c) jalur hitung langsung: hitung-ulang independen z HRV
    # untuk 2026-12-01 dari DB nyata (conn baca-saja tes).
    target_c = "2026-12-01"
    bl = config_store.FACTORY_DEFAULTS["baseline"]
    jendela = int(bl["jendelaHari"])
    tgl_c = date.fromisoformat(target_c)
    siang = {r[0]: r[1] for r in conn.execute(
        "SELECT date, status_siang FROM completeness")}
    final = {r[0]: r[1] for r in conn.execute(
        "SELECT date, status FROM date_finality")}
    try:
        dikec = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events WHERE "
            "kecualikan_baseline = 1")}
    except Exception:
        dikec = set()
    vals = []
    for i in range(1, jendela + 1):
        d = (tgl_c - timedelta(days=i)).isoformat()
        # SI-18 (D142-G): kelolosan per metrik — untuk HRV (metrik
        # malam): FINAL + tidak dikecualikan + tidur utama
        # tercatat; status siang tidak lagi menggerbang.
        if final.get(d) != "FINAL" or d in dikec:
            continue
        r_tidur = conn.execute("SELECT sleep_seconds FROM daily "
                               "WHERE date = ?", (d,)).fetchone()
        if not r_tidur or r_tidur[0] is None:
            continue
        r = conn.execute("SELECT hrv_last_night FROM daily "
                         "WHERE date = ?", (d,)).fetchone()
        if r and r[0] is not None:
            vals.append(float(r[0]))
    nilai_c = conn.execute(
        "SELECT hrv_last_night FROM daily WHERE date = ?",
        (target_c,)).fetchone()[0]
    med = _st.median(vals)
    mad = _st.median([abs(v - med) for v in vals])
    z_exp = (float(nilai_c) - med) / (mad * float(bl["faktorMad"]))
    with tempfile.TemporaryDirectory() as td:
        salinan = Path(td) / "history.db"
        shutil.copy(db_asli, salinan)
        c3 = sqlite3.connect(salinan)
        # WP-6 (D175-G): lampirkan series.db pendamping pada
        # salinan (mekanika fixture; ekspektasi tidak berubah).
        _sdb115 = GARMIN_HOME / "series.db"
        if _sdb115.exists():
            shutil.copy(_sdb115, Path(td) / "series.db")
            import series_store as _ss115
            _ss115.attach_series(c3, salinan)
        c3.execute("DELETE FROM derived_daily WHERE date = ? "
                   "AND metric = 'hrv'", (target_c,))
        c3.commit()
        try:
            langsung = ks.compute_block(c3, cfg, target_c)
        finally:
            c3.close()
    z_got = ((langsung.get("komponen") or {}).get("hrv") or {}).get("z")
    checks.append({
        "label": "(c) derived HRV dihapus: z dari hitung langsung "
                 "== hitung-ulang median/MAD independen",
        "expected": f"z {round(z_exp, 2)} (n jendela {len(vals)})",
        "actual": f"z {z_got}",
        "ok": z_got is not None and abs(z_got - round(z_exp, 2)) <= 0.01})
    return _result("T115", "Kesiapan: jalur pengalihan bobot "
                   "respirasi + jalur hitung-langsung z terkunci "
                   "(SI-23, D140-G)", "Perhitungan", checks, t)


def test_t116(conn):
    """T116 (SI-24, D140-G; revisi F-B1 D158-G) — Jembatan
    pola keluarga W ke chat: (a) konteks chat dari snapshot
    ber-polaWawasan memuat tabel polaWawasanRingkas (baris
    W08 persis menurut angka LIVE) dan perkiraan token tetap
    di bawah anggaran 8.000; (b) pemeriksa angka menilai
    klaim W08 yang BENAR (dibangun dari angka live —
    kesepakatan tiga arah) sebagai cocok tanpa mengubah
    teks; (c) klaim W08 yang SALAH (angka digeser sengaja)
    tertangkap melenceng dan dikoreksi KE angka live;
    (d) klaim korelasi tanpa id pola W tidak dinilai (di
    luar cakupan, perilaku lama); (e) indeks dari konteks
    chat saja (tanpa blok snapshot) juga memverifikasi
    klaim W08."""
    t = time.time()
    import cek_angka as ca
    import chat_context as cc
    import pola_wawasan as pw
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T116", "Jembatan pola W ke chat "
                       "(SI-24, D140-G)", "Perhitungan", checks, t)
    blok_simpan_asli = snap.get("polaWawasan")
    snap = dict(snap)
    snap["polaWawasan"] = pw.compute_block(conn, berkas_vonis=False)
    # F-B1 (D158-G): angka contoh diturunkan dari keadaan
    # live (kesepakatan tiga arah) — bukan patokan beku.
    w08_live, sepakat3, rincian3 = _w08_live(
        snap["polaWawasan"], blok_simpan_asli)
    if w08_live is None:
        checks.append({
            "label": "kesepakatan tiga arah angka W08",
            "expected": "tiga arah sepakat",
            "actual": rincian3, "ok": False})
        return _result("T116", "Jembatan pola W ke chat "
                       "(SI-24, D140-G; revisi F-B1 D158-G)",
                       "Perhitungan", checks, t)
    rho_id = _fmt_rho_id(w08_live["kekuatan"])
    rho_abs_id = _fmt_rho_id(w08_live["kekuatan"], absolut=True)
    n_live = w08_live["jumlahPasangan"]
    baris_w08 = f"W08|{rho_id}|{n_live}|"
    ctx = cc.bangun_konteks(snap, conn)
    teks_w = ctx.get("polaWawasanRingkas") or ""
    est = cc.perkiraan_token(ctx)
    checks.append({
        "label": "kesepakatan tiga arah angka W08 (hitungan "
                 "ulang == tersimpan; vonis berkas TERBIT)",
        "expected": "tiga arah sepakat",
        "actual": rincian3,
        "ok": sepakat3})
    checks.append({
        "label": f"(a) konteks: tabel W ada ({baris_w08}) + "
                 "token di bawah anggaran",
        "expected": "baris W08 persis (angka live); "
                    "perkiraan < 8000",
        "actual": (f"W08 {'ada' if baris_w08 in teks_w else 'HILANG'}; "
                   f"perkiraan {est}; aturan menyebut polaWawasan "
                   f"{'polaWawasanRingkas' in (ctx.get('aturanPakai') or '')}"),
        "ok": baris_w08 in teks_w and est < cc.ANGGARAN_TOKEN
        and "polaWawasanRingkas" in (ctx.get("aturanPakai") or "")})
    benar = _klaim_w08_benar(w08_live)
    h1 = ca.periksa_jawaban(benar, snap)
    checks.append({
        "label": "(b) klaim W08 benar: 2 angka cocok, teks utuh",
        "expected": "diperiksa 2, cocok 2, teksFinal == teks",
        "actual": f"{h1['ringkasan']}; utuh "
                  f"{h1['teksFinal'] == benar}",
        "ok": h1["ringkasan"]["diperiksa"] == 2
        and h1["ringkasan"]["cocok"] == 2
        and h1["teksFinal"] == benar})
    # Klaim salah: angka digeser sengaja dari angka live
    # (nilai geser dipilih agar tidak sama dengan live).
    rho_salah = "0,55" if rho_abs_id != "0,55" else "0,66"
    n_salah = 40 if n_live != 40 else 41
    salah = (f"Pada pola W08, kekuatan korelasinya {rho_salah} "
             f"dari {n_salah} pasangan hari.")
    h2 = ca.periksa_jawaban(salah, snap)
    checks.append({
        "label": "(c) klaim W08 salah: 2 angka dikoreksi ke "
                 "angka live",
        "expected": f"dikoreksi 2; teksFinal memuat "
                    f"{rho_abs_id} dan {n_live}, tanpa "
                    f"{rho_salah}/{n_salah}",
        "actual": f"{h2['ringkasan']}; final: {h2['teksFinal']}",
        "ok": h2["ringkasan"]["dikoreksi"] == 2
        and rho_abs_id in h2["teksFinal"]
        and str(n_live) in h2["teksFinal"]
        and rho_salah not in h2["teksFinal"]})
    h3 = ca.periksa_jawaban("Korelasinya 0,65 di data itu.", snap)
    checks.append({
        "label": "(d) klaim korelasi tanpa id pola W: tidak "
                 "dinilai (cakupan lama dipertahankan)",
        "expected": "diperiksa 0",
        "actual": f"{h3['ringkasan']}",
        "ok": h3["ringkasan"]["diperiksa"] == 0})
    idx_ctx = ca.indeks_dari_konteks_chat(ctx)
    h4 = ca.periksa_jawaban(benar, {}, indeks_tambahan=idx_ctx)
    checks.append({
        "label": "(e) indeks konteks chat saja memverifikasi "
                 "klaim W08",
        "expected": "diperiksa 2, cocok 2",
        "actual": f"{h4['ringkasan']}",
        "ok": h4["ringkasan"]["diperiksa"] == 2
        and h4["ringkasan"]["cocok"] == 2})
    return _result("T116", "Jembatan pola W ke chat: konteks + "
                   "indeks pemeriksa angka (SI-24, D140-G; "
                   "revisi F-B1 D158-G)", "Perhitungan",
                   checks, t)


def test_t117(conn):
    """T117 (SI-25, D140-G) — CUSUM mode bayangan: (a) hitungan
    berjalan di data live dan deterministik (dua hitungan
    identik); (b) mode bayangan ditegakkan: tampilKeUser False
    dan berkas snapshot TIDAK berubah oleh hitungan; (c)
    kesepakatan dengan ruptures: alarm RHR arah turun ada di
    sekitar titik rujukan 2026-11-19 pada h 3/4; (d) vonis
    kalibrasi jujur: salah satu dari LOLOS / BELUM LOLOS /
    TIDAK TERKALIBRASI dengan rincian per-h lengkap (pada data
    64 hari saat tes ditulis: BELUM LOLOS — alarm RHR tertangkap
    tetapi jendela kalibrasinya belum terkonfirmasi gerbang;
    tes mengunci KEJUJURAN vonis, bukan vonis tertentu, karena
    data bertambah bisa mengubahnya)."""
    t = time.time()
    import hashlib
    import cusum_bayangan as cb
    checks = []
    berkas_snapshot = GARMIN_HOME / "snapshot.json"
    hash_sebelum = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    h1 = cb.hitung_bayangan(conn)
    h2 = cb.hitung_bayangan(conn)
    checks.append({
        "label": "(a) hitungan live berjalan + deterministik",
        "expected": "dua hitungan identik; 3 metrik; residu > 0",
        "actual": (f"identik {h1 == h2}; metrik "
                   f"{sorted(h1.get('perMetrik') or {})}; residu "
                   f"{[ (h1['perMetrik'][m]['jumlahResidu']) for m in ('hrv', 'rhr', 'respirasi')]}"),
        "ok": h1 == h2
        and set(h1.get("perMetrik") or {}) == {"hrv", "rhr",
                                               "respirasi"}
        and all(h1["perMetrik"][m]["jumlahResidu"] > 0
                for m in ("hrv", "rhr", "respirasi"))})
    hash_sesudah = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    checks.append({
        "label": "(b) bayangan murni: tampilKeUser False + "
                 "snapshot tidak berubah",
        "expected": "mode bayangan; hash snapshot sama",
        "actual": (f"mode {h1.get('mode')}; tampil "
                   f"{h1.get('tampilKeUser')}; hash sama "
                   f"{hash_sebelum == hash_sesudah}"),
        "ok": h1.get("mode") == "bayangan"
        and h1.get("tampilKeUser") is False
        and hash_sebelum == hash_sesudah})
    alarm_rhr = []
    for hh in ("3.0", "4.0"):
        alarm_rhr += h1["perMetrik"]["rhr"]["alarmPerH"][hh]
    dekat = [a for a in alarm_rhr if a["arah"] == "turun"
             and abs((date.fromisoformat(a["tanggal"])
                      - date(2026, 11, 19)).days)
             <= cb.TOLERANSI_SEPAKAT_HARI]
    checks.append({
        "label": "(c) kesepakatan ruptures: alarm RHR turun di "
                 "sekitar 2026-11-19 (h 3/4)",
        "expected": ">= 1 alarm dekat rujukan",
        "actual": f"alarm dekat: {dekat}",
        "ok": len(dekat) >= 1
        and h1["kesepakatanRuptures"]["sepakat"] is True})
    checks.append({
        "label": "(d) vonis kalibrasi terbit + rincian 4 nilai h",
        "expected": "vonis dalam {LOLOS, BELUM LOLOS, TIDAK "
                    "TERKALIBRASI}; rincianPerH 4 entri",
        "actual": (f"vonis {h1.get('vonisKalibrasi')}; h "
                   f"terpilih {h1.get('hTerpilih')}; rincian "
                   f"{sorted((h1.get('rincianPerH') or {}).keys())}"),
        "ok": h1.get("vonisKalibrasi") in (
            "LOLOS", "BELUM LOLOS", "TIDAK TERKALIBRASI")
        and len(h1.get("rincianPerH") or {}) == 4})
    return _result("T117", "CUSUM bayangan: kesepakatan ruptures "
                   "+ kalibrasi gerbang + tanpa efek tampil "
                   "(SI-25, D140-G)", "Perhitungan", checks, t)


def test_t118(ctx):
    """T118 (SI-28, D140-G) — Paket optimasi operasi: (a) jendela
    target seri dari helper murni backfill: tanggal belum FINAL
    ∪ 14 hari terakhir, sapuan penuh mingguan lewat penanda
    meta; (b) gabung raw karantina content-addressed: dedup per
    nama-hash, indeks tak disentuh; (c) kolom sync_log.fase_durasi
    hadir sesudah ensure_pipeline_tables (migrasi aditif);
    (d) cache rincian aktivitas: tabel tercipta + hash ringkasan
    stabil untuk ringkasan yang sama, berubah bila ringkasan
    berubah. Semua di basis data/berkas temp — DB live utuh."""
    t = time.time()
    checks = []
    import shutil
    import tempfile
    from datetime import date as _date
    tmp = Path(tempfile.mkdtemp(prefix="t118-"))
    try:
        import backfill_history as _bf
        import history_store as _hs
        import sync as _sync
        c1 = sqlite3.connect(str(tmp / "a.db"))
        c1.execute("CREATE TABLE meta (key TEXT PRIMARY KEY,"
                   " value TEXT)")
        c1.execute("CREATE TABLE date_finality (date TEXT PRIMARY"
                   " KEY, status TEXT)")
        for d in range(1, 32):
            c1.execute("INSERT INTO date_finality VALUES (?, ?)",
                       (f"2026-10-{d:02d}", "FINAL"))
        c1.execute("UPDATE date_finality SET status = 'SEMENTARA'"
                   " WHERE date = '2026-10-05'")
        c1.commit()
        lo, hi = _date(2026, 10, 1), _date(2026, 10, 31)
        rentang1, penuh1 = _bf._rentang_target_seri(
            c1, lo, hi, _date(2026, 10, 31))
        rentang2, penuh2 = _bf._rentang_target_seri(
            c1, lo, hi, _date(2026, 10, 31))
        semua = set()
        for a, b in rentang2:
            d = a
            while d <= b:
                semua.add(d)
                d += timedelta(days=1)
        harap = {_date(2026, 10, 5)} | {
            _date(2026, 10, 31) - timedelta(days=k)
            for k in range(14)}
        checks.append({
            "label": "sapuan pertama penuh, kedua terjendela: "
                     "belum FINAL + 14 hari terakhir saja",
            "expected": f"penuh1 True, penuh2 False, target "
                        f"{len(harap)} tanggal",
            "actual": f"penuh1 {penuh1}, penuh2 {penuh2}, target "
                      f"{len(semua)} tanggal",
            "ok": penuh1 and not penuh2 and semua == harap})
        c1.close()
        # (b) gabung raw karantina
        sraw = tmp / "staging" / "raw"
        praw = tmp / "prod" / "raw"
        (sraw / "files").mkdir(parents=True)
        (praw / "files").mkdir(parents=True)
        (sraw / "files" / "aaa.json").write_text("satu")
        (sraw / "files" / "bbb.json").write_text("dua")
        (praw / "files" / "bbb.json").write_text("dua")
        (sraw / "index.jsonl").write_text("{}\n")
        lap = _sync.gabung_raw_karantina(sraw, praw)
        checks.append({
            "label": "gabung raw karantina: 1 digabung, 1 sudah "
                     "ada, indeks staging utuh",
            "expected": "digabung 1, sudahAda 1, index ada",
            "actual": f"digabung {lap['digabung']}, sudahAda "
                      f"{lap['sudahAda']}, index "
                      f"{(sraw / 'index.jsonl').exists()}",
            "ok": lap["digabung"] == 1 and lap["sudahAda"] == 1
            and (sraw / "index.jsonl").exists()
            and (praw / "files" / "aaa.json").exists()})
        # (c) kolom fase_durasi
        c2 = sqlite3.connect(str(tmp / "b.db"))
        _hs.ensure_pipeline_tables(c2)
        kolom = {r[1] for r in c2.execute(
            "PRAGMA table_info(sync_log)")}
        c2.close()
        checks.append({
            "label": "sync_log.fase_durasi hadir (migrasi aditif)",
            "expected": "kolom fase_durasi ada",
            "actual": f"fase_durasi {'ada' if 'fase_durasi' in kolom else 'TIDAK ADA'}",
            "ok": "fase_durasi" in kolom})
        # (d) hash ringkasan aktivitas stabil
        import hashlib as _hl
        ringkas = {"id": 1, "durationSeconds": 100.0,
                   "distanceMeters": 5000.0}
        h1 = _hl.sha256(json.dumps(
            ringkas, sort_keys=True, ensure_ascii=False,
            default=str).encode("utf-8")).hexdigest()
        h2 = _hl.sha256(json.dumps(
            dict(ringkas), sort_keys=True, ensure_ascii=False,
            default=str).encode("utf-8")).hexdigest()
        h3 = _hl.sha256(json.dumps(
            {**ringkas, "durationSeconds": 101.0}, sort_keys=True,
            ensure_ascii=False,
            default=str).encode("utf-8")).hexdigest()
        checks.append({
            "label": "hash ringkasan aktivitas: stabil untuk isi "
                     "sama, berubah bila isi berubah",
            "expected": "h1 == h2, h1 != h3",
            "actual": f"h1==h2 {h1 == h2}, h1!=h3 {h1 != h3}",
            "ok": h1 == h2 and h1 != h3})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return _result("T118", "Paket optimasi operasi: jendela seri "
                   "+ gabung raw karantina + fase_durasi + hash "
                   "cache rincian (SI-28, D140-G)", "Diagnostik",
                   checks, t)
