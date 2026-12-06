# Bagian 02 dari modul baselines - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade baselines.py ke dalam ruang nama modul
# baselines, persis seperti sebelum penguraian. Jangan diimpor langsung.


def compute_and_store(conn, as_of_date, config, now_iso=None):
    """Hitung baseline untuk 14 tanggal target terakhir sampai
    as_of_date (termasuk as_of_date) dan simpan ke derived_daily
    pada koneksi yang diberikan (DB kandidat saat dipanggil sync.py,
    sesudah hitung ulang kelengkapan & finalitas run ini).

    as_of_date: datetime.date atau string ISO 'YYYY-MM-DD'.
    Mengembalikan ringkasan {targets, rows, jendelaHari, minSampel}.
    """
    if isinstance(as_of_date, str):
        as_of = date.fromisoformat(as_of_date)
    elif isinstance(as_of_date, datetime):
        as_of = as_of_date.date()
    else:
        as_of = as_of_date
    bl = _baseline_cfg(config)
    jendela = int(bl["jendelaHari"])
    min_sampel = int(bl["minSampel"])
    faktor = float(bl["faktorMad"])
    labels = bl["labelPosisi"]
    computed_at = now_iso or datetime.now(JKT).isoformat()
    ensure_table(conn)

    targets = [as_of - timedelta(days=i) for i in range(13, -1, -1)]
    span_start = targets[0] - timedelta(days=jendela)
    span_end = targets[-1]

    # Satu bacaan untuk seluruh rentang: nilai harian + status siang
    # + finalitas. Tabel completeness/date_finality mungkin belum ada
    # pada DB sangat lama — perlakukan sebagai "tidak ada yang lolos"
    # (semua kalibrasi), bukan error.
    # Step 0.9 (D7 aktivasi): kolom respirasi_tidur dibaca hanya bila
    # sudah ada — DB lama/fixture tanpa kolom ditoleransi (respirasi
    # berstatus tidak_tersedia), bukan error.
    daily_cols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    resp_tersedia = "respirasi_tidur" in daily_cols
    nilai_harian = {}
    for r in conn.execute(
            "SELECT date, hrv_last_night, resting_hr, sleep_seconds,"
            " stress_avg FROM daily WHERE date BETWEEN ? AND ?",
            (span_start.isoformat(), span_end.isoformat())):
        nilai_harian[r[0]] = {
            "hrv": r[1], "rhr": r[2], "tidur": r[3], "stres": r[4],
            "respirasi": None}
    if resp_tersedia:
        for r in conn.execute(
                "SELECT date, respirasi_tidur FROM daily"
                " WHERE date BETWEEN ? AND ?",
                (span_start.isoformat(), span_end.isoformat())):
            if r[0] in nilai_harian:
                nilai_harian[r[0]]["respirasi"] = r[1]
            else:
                nilai_harian[r[0]] = {
                    "hrv": None, "rhr": None, "tidur": None,
                    "stres": None, "respirasi": r[1]}
    siang = {}
    try:
        siang = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status_siang FROM completeness "
            "WHERE date BETWEEN ? AND ?",
            (span_start.isoformat(), span_end.isoformat()))}
    except sqlite3.Error:
        siang = {}
    final = {}
    try:
        final = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status FROM date_finality "
            "WHERE date BETWEEN ? AND ?",
            (span_start.isoformat(), span_end.isoformat()))}
    except sqlite3.Error:
        final = {}
    # Step 0.9 (D36): tanggal yang dikecualikan user lewat
    # life_events (kecualikan_baseline = 1, mis. hari sakit) — di
    # luar saringan status/finalitas. Tabel belum ada -> himpunan
    # kosong, perilaku persis seperti sebelumnya.
    dikecualikan = set()
    try:
        dikecualikan = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events"
            " WHERE kecualikan_baseline = 1 AND tanggal BETWEEN ?"
            " AND ?",
            (span_start.isoformat(), span_end.isoformat()))}
    except sqlite3.Error:
        dikecualikan = set()

    # SI-18 (D142-G): kelolosan kini PER METRIK (lolos_metrik);
    # malam_hadir = tanggal dengan tidur utama tercatat
    # (sleep_seconds mentah hadir di nilai_harian).
    malam_hadir = {d for d, v in nilai_harian.items()
                   if v.get("tidur") is not None}

    def lolos(metric, dstr):
        return lolos_metrik(metric, dstr, siang, final,
                            dikecualikan, malam_hadir)

    def nilai(metric, dstr):
        _col, _satuan, pembagi = METRICS[metric]
        raw = (nilai_harian.get(dstr) or {}).get(metric)
        if raw is None:
            return None
        return raw / pembagi if pembagi != 1.0 else float(raw)

    rows = 0
    for target in targets:
        tstr = target.isoformat()
        window = [(target - timedelta(days=i)).isoformat()
                  for i in range(jendela, 0, -1)]
        for metric in METRICS:
            hari_lolos = [d for d in window if lolos(metric, d)]
            nilai_target = nilai(metric, tstr)
            if metric == "respirasi" and not resp_tersedia:
                # DB belum termigrasi (kolom respirasi_tidur tidak
                # ada): satu baris tidak_tersedia per tanggal target.
                conn.execute(
                    "INSERT OR REPLACE INTO derived_daily (date,"
                    " metric, baseline, sd_robust, rentang_bawah,"
                    " rentang_atas, n_valid, nilai, z_score, posisi,"
                    " status, computed_at) VALUES (?, ?, NULL, NULL,"
                    " NULL, NULL, 0, NULL, NULL, ?, ?, ?)",
                    (tstr, metric, labels["tidakTersedia"],
                     STATUS_TIDAK_TERSEDIA, computed_at))
                rows += 1
                continue
            vals = [nilai(metric, d) for d in hari_lolos]
            vals = [v for v in vals if v is not None]
            n = len(vals)
            if n < min_sampel:
                conn.execute(
                    "INSERT OR REPLACE INTO derived_daily (date,"
                    " metric, baseline, sd_robust, rentang_bawah,"
                    " rentang_atas, n_valid, nilai, z_score, posisi,"
                    " status, computed_at) VALUES (?, ?, NULL, NULL,"
                    " NULL, NULL, ?, ?, NULL, ?, ?, ?)",
                    (tstr, metric, n, nilai_target,
                     labels["kalibrasi"], STATUS_KALIBRASI,
                     computed_at))
                rows += 1
                continue
            baseline, sd_robust = robust_stats(vals, faktor)
            z, posisi = posisi_dan_z(
                nilai_target, baseline, sd_robust, labels)
            conn.execute(
                "INSERT OR REPLACE INTO derived_daily (date, metric,"
                " baseline, sd_robust, rentang_bawah, rentang_atas,"
                " n_valid, nilai, z_score, posisi, status,"
                " computed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?,"
                " ?, ?)",
                (tstr, metric, baseline, sd_robust,
                 baseline - sd_robust, baseline + sd_robust, n,
                 nilai_target, z, posisi, STATUS_AKTIF, computed_at))
            rows += 1
    conn.commit()
    return {"targets": len(targets), "rows": rows,
            "jendelaHari": jendela, "minSampel": min_sampel,
            "tanggalDikecualikan": len(dikecualikan)}
