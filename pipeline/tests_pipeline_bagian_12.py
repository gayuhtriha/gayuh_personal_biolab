# Bagian 12 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t47(conn):
    """T47 (Patch v0.10.2, D52) — Tanggal ekstrem
    monthlyAggregates top-level cocok hitung independen dari
    DB (Nov: hrvMin/hrvMax, sleepMin; Okt: stressMax; Nov:
    sleepScoreRange + tanggalnya), dan field lama
    (median/rentang/dll.) tidak berubah dari snapshot
    pra-patch di garmin_base_backup_v0.10.2_pre. Koreksi
    D57 (1 Des 2026): perbandingan regresi hanya mencakup
    bulan yang sudah selesai — bulan berjalan dikecualikan
    karena data sumbernya masih direvisi Garmin intraday."""
    t = time.time()
    import build_snapshot as bs
    checks = []
    cfg = json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))
    blok = {m["month"]: m
            for m in bs.build_monthly_aggregates_block(cfg)}

    def ekstrem_db(bulan, kolom, arah):
        return conn.execute(
            f"SELECT date FROM daily WHERE substr(date, 1, 7)"
            f" = ? AND {kolom} IS NOT NULL ORDER BY {kolom}"
            f" {arah}, date ASC LIMIT 1", (bulan,)).fetchone()[0]

    nov = blok.get("2026-11") or {}
    okt = blok.get("2026-10") or {}
    exp = {
        "hrvMinDate": ekstrem_db("2026-11", "hrv_last_night",
                                 "ASC"),
        "hrvMaxDate": ekstrem_db("2026-11", "hrv_last_night",
                                 "DESC"),
        "sleepMinDate": ekstrem_db("2026-11", "sleep_seconds",
                                   "ASC")}
    checks.append({
        "label": "Nov: hrvMinDate/hrvMaxDate/sleepMinDate "
                 "cocok hitung independen DB (seri -> tanggal "
                 "paling awal)",
        "expected": "; ".join(f"{k}={v}" for k, v in exp.items()),
        "actual": "; ".join(f"{k}={nov.get(k)}" for k in exp),
        "ok": all(nov.get(k) == v for k, v in exp.items())})
    exp_okt_max = ekstrem_db("2026-10", "stress_avg", "DESC")
    checks.append({
        "label": "Okt: stressMaxDate cocok DB",
        "expected": exp_okt_max,
        "actual": str(okt.get("stressMaxDate")),
        "ok": okt.get("stressMaxDate") == exp_okt_max})
    skor = [r[0] for r in conn.execute(
        "SELECT sleep_score FROM daily WHERE substr(date, 1,"
        " 7) = '2026-11' AND sleep_score IS NOT NULL")]
    exp_skor = {
        "sleepScoreRange": [min(skor), max(skor)],
        "sleepScoreMinDate": ekstrem_db("2026-11",
                                        "sleep_score", "ASC"),
        "sleepScoreMaxDate": ekstrem_db("2026-11",
                                        "sleep_score", "DESC")}
    checks.append({
        "label": "Nov: sleepScoreRange + sleepScoreMinDate/"
                 "MaxDate cocok DB",
        "expected": "; ".join(
            f"{k}={v}" for k, v in exp_skor.items()),
        "actual": "; ".join(
            f"{k}={nov.get(k)}" for k in exp_skor),
        "ok": all(nov.get(k) == v for k, v in exp_skor.items())})
    # Lokasi backup pra-patch dicari menaiki leluhur
    # GARMIN_HOME: saat suite berjalan di dalam sync, GARMIN_HOME
    # menunjuk folder staging di bawah garmin_base_dev, bukan
    # garmin_base_dev itu sendiri.
    p_bak = None
    for leluhur in [GARMIN_HOME, *GARMIN_HOME.parents][:7]:
        kandidat = (leluhur / "garmin_base_backup_v0.10.2_pre"
                    / "snapshot.json")
        if kandidat.exists():
            p_bak = kandidat
            break
    if p_bak is not None:
        lama = {m["month"]: m for m in json.loads(
            p_bak.read_text(encoding="utf-8"))[
                "monthlyAggregates"]}
        # Koreksi cakupan (D57, 1 Des 2026): regresi hanya untuk
        # bulan yang SUDAH SELESAI. Bulan berjalan (bulan dari
        # tanggal data terakhir) sumbernya masih direvisi Garmin
        # sepanjang hari (mis. stres rata-rata 1 Des 11 -> 21 pada
        # cron 12:30 1 Des 2026) sehingga membandingkannya ke
        # snapshot beku pasti putus; bulan berjalan tetap
        # divalidasi penuh oleh sub-cek ekstrem di atas. Bulan
        # selesai datanya beku, jadi perbandingan persis tetap
        # berlaku penuh di sana.
        bulan_berjalan = conn.execute(
            "SELECT MAX(substr(date, 1, 7)) FROM daily"
        ).fetchone()[0]
        dibandingkan = sorted(
            bln for bln in blok
            if bln in lama and bln < bulan_berjalan)
        beda = [f"{bln}.{k}" for bln in dibandingkan
                for k, v in lama[bln].items()
                if blok[bln].get(k) != v]
        checks.append({
            "label": "regresi: semua field lama monthlyAggregates"
                     " bulan selesai identik snapshot pra-patch "
                     "(backup v0.10.2_pre)",
            "expected": "0 field beda (pada bulan selesai yang "
                        "dibandingkan)",
            "actual": f"{len(beda)} beda"
                      + (": " + ", ".join(beda[:4]) if beda
                         else "")
                      + f"; bulan dibandingkan: "
                        f"{', '.join(dibandingkan) or '-'}"
                        f" (bulan berjalan {bulan_berjalan} "
                        f"dikecualikan, D57)",
            "ok": not beda and bool(dibandingkan)})
    else:
        checks.append({
            "label": "regresi field lama: berkas backup "
                     "v0.10.2_pre ditemukan",
            "expected": "ada", "actual": "tidak ada",
            "ok": False})
    return _result("T47", "Tanggal ekstrem monthlyAggregates "
                   "+ regresi field lama (D52)", "Perhitungan",
                   checks, t)


def _fx_wave1_conn(harian):
    """DB memori untuk wave1_features.compute_block: tabel daily
    dengan semua kolom yang dibaca modul Gelombang 1. harian:
    daftar dict kolom daily (kunci hilang = None)."""
    mem = sqlite3.connect(":memory:")
    mem.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                " resting_hr REAL, hrv_last_night REAL,"
                " respirasi_tidur REAL, respirasi_bangun REAL,"
                " steps REAL, sleep_seconds REAL,"
                " sleep_start_local TEXT, sleep_end_local TEXT,"
                " stress_avg REAL, bb_max REAL, bb_min REAL,"
                " bb_latest REAL, bb_charged REAL, bb_drained REAL)")
    kolom = ["date", "resting_hr", "hrv_last_night", "respirasi_tidur",
             "respirasi_bangun", "steps", "sleep_seconds",
             "sleep_start_local", "sleep_end_local", "stress_avg",
             "bb_max", "bb_min", "bb_latest", "bb_charged",
             "bb_drained"]
    for r in harian:
        mem.execute(
            "INSERT INTO daily VALUES ("
            + ",".join("?" * len(kolom)) + ")",
            [r.get(k) for k in kolom])
    mem.commit()
    return mem


def _fx_wave1_cfg():
    return {"baseline": {"faktorMad": 1.4826, "ambangMaknaZ": 1.0,
                         "minSampel": 3},
            "pribadi": {"kebutuhanTidurJam": 8},
            "gelombang1": {"hutangTidurParuhWaktuHari": 14}}


def _fx_wave1_rows(bad_days=(9, 10)):
    """10 hari fixture F01: hari 1-8 normal (RHR 50, HRV 80, respirasi
    14/14, langkah 6000, tidur 7 jam); hari pada bad_days menyimpang
    buruk pada RHR (62) + HRV (55) saja."""
    rows = []
    base = date(2026, 2, 1)
    for i in range(10):
        bad = (i + 1) in bad_days
        rows.append({
            "date": (base + timedelta(days=i)).isoformat(),
            "resting_hr": 62 if bad else 50,
            "hrv_last_night": 55 if bad else 80,
            "respirasi_tidur": 14, "respirasi_bangun": 14,
            "steps": 6000, "sleep_seconds": 25200})
    return rows


def test_t48(_conn):
    """T48 (Gelombang 1 Graph, D59-G) — F01 Penanda Deviasi
    Multi-Sinyal: fixture 2 sinyal buruk (RHR naik + HRV turun)
    bertahan 2 hari -> penanda aktif; hanya 1 hari buruk -> tidak
    aktif (aturan persisten); label persis; uraian per sinyal ada;
    data live: jumlahSinyalBuruk konsisten dengan rincian sinyal."""
    t = time.time()
    import wave1_features as w
    checks = []
    cfg = _fx_wave1_cfg()
    blk = w.compute_block(_fx_wave1_conn(_fx_wave1_rows((9, 10))),
                          cfg, "2026-02-10")
    f01 = blk["f01DeviasiMultiSinyal"]
    checks.append({
        "label": "label F01 persis D59-G",
        "expected": "Deviasi dari kebiasaan Anda",
        "actual": f01["label"],
        "ok": f01["label"] == "Deviasi dari kebiasaan Anda"})
    checks.append({
        "label": "fixture persisten 2 hari: penanda aktif, "
                 "2 sinyal buruk (rhr+hrv), tidur tidak buruk",
        "expected": "aktif True, buruk 2, rhr/hrv True, tidur False",
        "actual": (f"aktif {f01['aktif']}, buruk "
                   f"{f01['jumlahSinyalBuruk']}, rhr "
                   f"{f01['sinyal']['rhr']['menyimpangBuruk']}, hrv "
                   f"{f01['sinyal']['hrv']['menyimpangBuruk']}, tidur "
                   f"{f01['sinyal']['tidur']['menyimpangBuruk']}"),
        "ok": f01["aktif"] is True and f01["jumlahSinyalBuruk"] == 2
        and f01["sinyal"]["rhr"]["menyimpangBuruk"] is True
        and f01["sinyal"]["hrv"]["menyimpangBuruk"] is True
        and f01["sinyal"]["tidur"]["menyimpangBuruk"] is False
        and set(f01["sinyal"]) == {
            "rhr", "hrv", "respirasiTidur", "respirasiBangun",
            "langkah", "tidur"}})
    blk1 = w.compute_block(_fx_wave1_conn(_fx_wave1_rows((10,))),
                           cfg, "2026-02-10")
    f01b = blk1["f01DeviasiMultiSinyal"]
    checks.append({
        "label": "fixture hanya 1 hari buruk: hari terakhir aktif "
                 "tetapi penanda utama TIDAK aktif (persisten)",
        "expected": "aktif False, kemarin tidak aktif, buruk 2",
        "actual": (f"aktif {f01b['aktif']}, kemarin "
                   f"{f01b['kemarin']}, buruk "
                   f"{f01b['jumlahSinyalBuruk']}"),
        "ok": f01b["aktif"] is False
        and f01b["kemarin"]["aktif"] is False
        and f01b["jumlahSinyalBuruk"] == 2})
    cfg_live = json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))
    conn = connect()
    try:
        maks = conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]
        blk_live = w.compute_block(conn, cfg_live, maks)
        # Gelombang 4 (D79-G; audit A-02): jendela F01 kini memakai
        # saringan kelayakan yang sama dengan baselines, jadi
        # nJendela bukan lagi konstanta 28 kalender — harapan diuji
        # terhadap hitungan independen hari lolos di jendela
        # (siang PENUH/STANDAR + FINAL + tidak dikecualikan +
        # resting_hr terisi). Kontrak diperbarui mengikuti
        # perbaikan yang disetujui user 2026-12-02, bukan
        # dilonggarkan: nilainya kini dihitung, bukan ditebak.
        awal_j = (date.fromisoformat(maks)
                  - timedelta(days=28)).isoformat()
        n_lolos = conn.execute(
            "SELECT COUNT(*) FROM daily d"
            " JOIN completeness c ON c.date = d.date"
            " JOIN date_finality f ON f.date = d.date"
            " WHERE d.date >= ? AND d.date < ?"
            " AND c.status_siang IN ('PENUH', 'STANDAR')"
            " AND f.status = 'FINAL'"
            " AND d.date NOT IN (SELECT tanggal FROM life_events"
            " WHERE kecualikan_baseline = 1)"
            " AND d.resting_hr IS NOT NULL",
            (awal_j, maks)).fetchone()[0]
    finally:
        conn.close()
    fl = blk_live["f01DeviasiMultiSinyal"]
    n_hitung = sum(1 for s in fl["sinyal"].values()
                   if s["menyimpangBuruk"])
    checks.append({
        "label": "live: jumlahSinyalBuruk == hitungan rincian "
                 "sinyal; nJendela rhr == hari lolos saringan "
                 "baseline di jendela (D79-G)",
        "expected": f"buruk {n_hitung}, nJendela {n_lolos}",
        "actual": (f"buruk {fl['jumlahSinyalBuruk']}, nJendela "
                   f"{fl['sinyal']['rhr']['nJendela']}"),
        "ok": fl["jumlahSinyalBuruk"] == n_hitung
        and fl["sinyal"]["rhr"]["nJendela"] == n_lolos})
    return _result("T48", "F01 Penanda Deviasi Multi-Sinyal "
                   "Personal (D59-G)", "Perhitungan", checks, t)


def test_t49(_conn):
    """T49 (Gelombang 1 Graph, D60-G) — F02 Keteraturan Tidur
    Proksi: SD jam mulai dari fixture bergantian 23:00/01:00 ==
    63,2 menit (terhitung tangan, referensi 18:00); fixture seragam
    SD 0; tidak ada kunci bernama SRI; live: nValid == malam dengan
    jam tidur tercatat pada 28 hari terakhir di DB."""
    t = time.time()
    import wave1_features as w
    checks = []
    rows = []
    base = date(2026, 2, 1)
    for i in range(10):
        d = base + timedelta(days=i)
        if i % 2 == 0:
            s = f"{d.isoformat()}T23:00:00+07:00"
            e = f"{(d + timedelta(days=1)).isoformat()}T06:00:00+07:00"
        else:
            s = f"{(d + timedelta(days=1)).isoformat()}T01:00:00+07:00"
            e = f"{(d + timedelta(days=1)).isoformat()}T07:00:00+07:00"
        rows.append({"date": d.isoformat(), "sleep_start_local": s,
                     "sleep_end_local": e})
    f02 = w.hitung_f02(rows, "2026-02-10")
    sd_mulai = f02["jamMulaiTidur"]["sdMenit"]
    checks.append({
        "label": "fixture bergantian: SD jam mulai == 63,2 menit "
                 "(stdev sampel [300x5, 420x5] menit dari 18:00)",
        "expected": "63,2",
        "actual": str(sd_mulai),
        "ok": sd_mulai is not None and abs(sd_mulai - 63.2) < 0.11})
    checks.append({
        "label": "tidak ada kunci bernama SRI di blok F02",
        "expected": "tanpa kunci sri",
        "actual": ", ".join(sorted(f02.keys())),
        "ok": not any("sri" in k.lower() for k in f02)})
    seragam = []
    for i in range(10):
        d = base + timedelta(days=i)
        seragam.append({
            "date": d.isoformat(), "resting_hr": 50,
            "hrv_last_night": 80, "respirasi_tidur": 14,
            "respirasi_bangun": 14, "steps": 6000,
            "sleep_seconds": 25200,
            "sleep_start_local": f"{d.isoformat()}T23:00:00+07:00",
            "sleep_end_local":
                f"{(d + timedelta(days=1)).isoformat()}T06:30:00+07:00"})
    blk = w.compute_block(_fx_wave1_conn(seragam), _fx_wave1_cfg(),
                          "2026-02-10")
    sd0 = blk["f02KeteraturanTidur"]["jamMulaiTidur"]["sdMenit"]
    checks.append({
        "label": "fixture seragam 23:00: SD jam mulai == 0, nValid 10",
        "expected": "sd 0, nValid 10",
        "actual": f"sd {sd0}, nValid "
                  f"{blk['f02KeteraturanTidur']['nValid']}",
        "ok": sd0 == 0 and blk["f02KeteraturanTidur"]["nValid"] == 10})
    conn = connect()
    try:
        maks = conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]
        awal = (date.fromisoformat(maks)
                - timedelta(days=27)).isoformat()
        n_db = conn.execute(
            "SELECT COUNT(*) FROM daily WHERE date BETWEEN ? AND ?"
            " AND sleep_start_local IS NOT NULL"
            " AND sleep_end_local IS NOT NULL",
            (awal, maks)).fetchone()[0]
        blk_live = w.compute_block(
            conn, json.loads((GARMIN_HOME / "config.json").read_text(
                encoding="utf-8")), maks)
    finally:
        conn.close()
    fl = blk_live["f02KeteraturanTidur"]
    checks.append({
        "label": "live: nValid == malam tercatat di DB (28 hari) "
                 "dan SD jam mulai terhitung (n >= 7)",
        "expected": f"nValid {n_db}, sd terisi",
        "actual": f"nValid {fl['nValid']}, sd "
                  f"{fl['jamMulaiTidur']['sdMenit']}",
        "ok": fl["nValid"] == n_db
        and fl["jamMulaiTidur"]["sdMenit"] is not None})
    return _result("T49", "F02 Keteraturan Tidur Proksi (D60-G)",
                   "Perhitungan", checks, t)


def test_t50(_conn):
    """T50 (Gelombang 1 Graph, D61-G) — F03 Hutang Tidur Peluruhan
    Lambat: saldo fixture terhitung tangan (paruh 1 hari: seri
    defisit 2/2, surplus 2, defisit 4 -> [2, 3, 0, 4]); surplus
    hanya mengurangi sebesar surplusnya sesudah peluruhan; live:
    defisit semalam cocok DB, paruh waktu dari config == 14,
    saldo >= defisit semalam. D180-G: bila tanggal terakhir
    adalah hari ini yang tidur utamanya belum terekam, bagian
    live dinilai pada hari lengkap terakhir dan hari berjalan
    dicatat kalibrasi (WARN) — lihat helper di bagian 01."""
    t = time.time()
    import wave1_features as w
    checks = []
    saldo, riwayat = w.hutang_tidur_saldo(
        [("2026-02-01", 6.0), ("2026-02-02", 6.0),
         ("2026-02-03", 10.0), ("2026-02-04", 4.0)], 8, 1)
    hist = [r["hutangJam"] for r in riwayat]
    checks.append({
        "label": "fixture saldo paruh 1 hari == [2, 3, 0, 4]",
        "expected": "[2.0, 3.0, 0.0, 4.0]",
        "actual": str(hist),
        "ok": hist == [2.0, 3.0, 0.0, 4.0] and saldo == 4.0})
    saldo2, riwayat2 = w.hutang_tidur_saldo(
        [("2026-02-01", 0.0), ("2026-02-02", 0.0),
         ("2026-02-03", 10.0)], 8, 1)
    hist2 = [r["hutangJam"] for r in riwayat2]
    checks.append({
        "label": "surplus 2 jam hanya memotong saldo sesudah "
                 "luruh: [8, 12, 4] (tidak melunasi seketika)",
        "expected": "[8.0, 12.0, 4.0]",
        "actual": str(hist2),
        "ok": hist2 == [8.0, 12.0, 4.0] and saldo2 == 4.0})
    conn = connect()
    try:
        maks = conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]
        # D180-G: baris hari ini tanpa tidur utama -> bagian live
        # dinilai pada hari lengkap terakhir dengan invarian yang
        # sama, dan hari berjalannya sendiri dicatat sebagai
        # kalibrasi (WARN), bukan crash/FAIL karena durasi kosong.
        kalibrasi_hb = _hari_berjalan_tanpa_tidur_utama(conn, maks)
        target_live = (_tanggal_lengkap_terakhir(conn, maks)
                       if kalibrasi_hb else maks) or maks
        dur = conn.execute(
            "SELECT sleep_seconds FROM daily WHERE date = ?",
            (target_live,)).fetchone()[0]
        blk_live = w.compute_block(
            conn, json.loads((GARMIN_HOME / "config.json").read_text(
                encoding="utf-8")), target_live)
    finally:
        conn.close()
    f03 = blk_live["f03HutangTidurPeluruhan"]
    def_semalam = round(max(0.0, 8 - dur / 3600.0), 2)
    checks.append({
        "label": "live: defisitSemalam == maks(0, 8 - durasi "
                 "terakhir DB); paruhWaktu config == 14; saldo "
                 ">= defisit semalam"
                 + (f" (dinilai pada hari lengkap terakhir "
                    f"{target_live}, D180-G)"
                    if kalibrasi_hb else ""),
        "expected": f"defisit {def_semalam}, paruh 14, saldo "
                    f">= {def_semalam}",
        "actual": f"defisit {f03['defisitSemalamJam']}, paruh "
                  f"{f03['paruhWaktuHari']}, saldo {f03['hutangJam']}",
        "ok": f03["defisitSemalamJam"] == def_semalam
        and f03["paruhWaktuHari"] == 14
        and f03["hutangJam"] >= def_semalam})
    if kalibrasi_hb:
        checks.append(_cek_kalibrasi_hari_berjalan(
            "T50 live", maks,
            "durasi tidur utama hari ini masih kosong, jadi "
            "defisit semalam hari ini belum bisa dinilai; sub-cek "
            f"live di atas dinilai pada hari lengkap {target_live}"))
    return _hasil_kalibrasi_hari_berjalan(
        "T50", "F03 Hutang Tidur Peluruhan Lambat "
        "(D61-G)", "Perhitungan", checks, t)


def test_t51(_conn):
    """T51 (Gelombang 1 Graph, D62-G) — F04 Transparansi Body
    Battery: label BB memuat frasa P12 persis, label stres memuat
    frasa P13 persis, komponen mentah + nilai BB cocok baris
    terakhir DB; payload snapshot (bila blok sudah tertanam)
    membawa label yang sama."""
    t = time.time()
    import wave1_features as w
    checks = []
    conn = connect()
    try:
        maks = conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]
        row = conn.execute(
            "SELECT bb_max, bb_latest, hrv_last_night, resting_hr,"
            " stress_avg, steps FROM daily WHERE date = ?",
            (maks,)).fetchone()
        blk_live = w.compute_block(
            conn, json.loads((GARMIN_HOME / "config.json").read_text(
                encoding="utf-8")), maks)
    finally:
        conn.close()
    f04 = blk_live["f04TransparansiBodyBattery"]
    lab_bb = f04["bodyBattery"]["label"]
    lab_st = f04["stres"]["label"]
    checks.append({
        "label": "label BB memuat frasa transparansi P12",
        "expected": "formula tidak dipublikasikan + belum "
                    "tervalidasi peer-review sebagai skor (P12)",
        "actual": lab_bb,
        "ok": "formula tidak dipublikasikan" in lab_bb
        and "belum tervalidasi peer-review sebagai skor (P12)"
        in lab_bb})
    checks.append({
        "label": "label stres memuat frasa penafsiran P13",
        "expected": "bukan ukuran stres psikologis yang dirasakan "
                    "(P13)",
        "actual": lab_st,
        "ok": "bukan ukuran stres psikologis yang dirasakan (P13)"
        in lab_st})
    km = f04["bodyBattery"]["komponenMentah"]
    checks.append({
        "label": "komponen mentah + nilai BB == baris terakhir DB",
        "expected": f"bbMax {row[0]}, bbTerakhir {row[1]}, hrv "
                    f"{row[2]}, rhr {row[3]}, stres {row[4]}, "
                    f"langkah {row[5]}",
        "actual": f"bbMax {f04['bodyBattery']['nilai']['maks']}, "
                  f"bbTerakhir "
                  f"{f04['bodyBattery']['nilai']['terakhir']}, hrv "
                  f"{km['hrvMs']}, rhr {km['rhrBpm']}, stres "
                  f"{km['stresRataRata']}, langkah {km['langkah']}",
        "ok": f04["bodyBattery"]["nilai"]["maks"] == row[0]
        and f04["bodyBattery"]["nilai"]["terakhir"] == row[1]
        and km["hrvMs"] == row[2] and km["rhrBpm"] == row[3]
        and km["stresRataRata"] == row[4] and km["langkah"] == row[5]})
    payload, src = _snapshot_for_tests()
    if payload is not None and "fiturGelombang1" in payload:
        pl = payload["fiturGelombang1"][
            "f04TransparansiBodyBattery"]["bodyBattery"]["label"]
        checks.append({
            "label": f"label F04 pada payload ({src}) sama frasanya",
            "expected": "frasa P12 ada di payload",
            "actual": pl,
            "ok": "formula tidak dipublikasikan" in pl})
    return _result("T51", "F04 Transparansi Body Battery & stres "
                   "(D62-G)", "Data", checks, t)
