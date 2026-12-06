# Bagian 07 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t15(conn):
    """T15 — Rata-rata Insight mengabaikan hari null (D33, Step 0.8):
    fixture build_insights 3 hari — steps [10000, null, 5000] ->
    rata-rata 7500 dengan n 2 (aturan lama null=0 memberi 5000 dan
    akan FAIL di sini); HRV [90, 80, null] -> 85,0 n 2; metrik
    seluruhnya null -> rata-rata null, n 0. Footer menyebut n.
    Mode payload: averagesN snapshot konsisten (n steps =
    counts.daysWithSteps)."""
    t = time.time()
    import build_snapshot
    import config_store
    checks = []
    cfg = config_store.read_config()
    fx_days = [
        {"date": "2026-01-01", "steps": 10000, "sleepSeconds": 25200,
         "sleepScore": 80, "hrvLastNightAvg": 90,
         "restingHeartRate": 50, "stressAvg": 20,
         "bodyBatteryMax": 90},
        {"date": "2026-01-02", "steps": None, "sleepSeconds": 18000,
         "sleepScore": 60, "hrvLastNightAvg": 80,
         "restingHeartRate": 52, "stressAvg": 40,
         "bodyBatteryMax": 80},
        {"date": "2026-01-03", "steps": 5000, "sleepSeconds": None,
         "sleepScore": None, "hrvLastNightAvg": None,
         "restingHeartRate": 48, "stressAvg": 60,
         "bodyBatteryMax": None},
    ]
    got = build_snapshot.build_insights(fx_days, cfg)
    av, avn = got["averages"], got["averagesN"]
    checks.append({
        "label": "fixture steps [10000, null, 5000]: rata-rata "
                 "penyebut hari hadir (D33)",
        "expected": "rata-rata 7500; n 2",
        "actual": f"rata-rata {av['steps']}; n {avn['steps']}",
        "ok": av["steps"] == 7500 and avn["steps"] == 2})
    checks.append({
        "label": "fixture HRV [90, 80, null] & tidur [7j, 5j, null]",
        "expected": "HRV 85,0 n 2; tidur 6,0 n 2",
        "actual": (f"HRV {av['hrvMs']} n {avn['hrvMs']}; tidur "
                   f"{av['sleepHours']} n {avn['sleepHours']}"),
        "ok": av["hrvMs"] == 85.0 and avn["hrvMs"] == 2
        and av["sleepHours"] == 6.0 and avn["sleepHours"] == 2})
    fx_null = [dict(d, hrvLastNightAvg=None) for d in fx_days]
    got_null = build_snapshot.build_insights(fx_null, cfg)
    checks.append({
        "label": "fixture metrik seluruhnya null: rata-rata null, "
                 "n 0 (bukan 0,0)",
        "expected": "hrvMs null; n 0",
        "actual": (f"hrvMs {got_null['averages']['hrvMs']}; n "
                   f"{got_null['averagesN']['hrvMs']}"),
        "ok": got_null["averages"]["hrvMs"] is None
        and got_null["averagesN"]["hrvMs"] == 0})
    checks.append({
        "label": "footer langkah & HRV menyebut n hari valid",
        "expected": "memuat 'dari 2 hari dengan data'",
        "actual": (f"steps: {got['footers']['steps'][:70]} | "
                   f"hrv: {got['footers']['hrv'][:60]}"),
        "ok": "dari 2 hari dengan data" in got["footers"]["steps"]
        and "dari 2 hari dengan data" in got["footers"]["hrv"]})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        ins = payload.get("insights") or {}
        pavn = ins.get("averagesN") or {}
        checks.append({
            "label": f"payload ({src}): averagesN ada & n steps = "
                     "counts.daysWithSteps",
            "expected": "averagesN.steps = daysWithSteps",
            "actual": (f"averagesN.steps {pavn.get('steps')}; "
                       f"daysWithSteps "
                       f"{(ins.get('counts') or {}).get('daysWithSteps')}"),
            "ok": pavn.get("steps") is not None
            and pavn.get("steps")
            == (ins.get("counts") or {}).get("daysWithSteps")})
    else:
        checks.append({
            "label": "payload snapshot untuk pemeriksaan mode "
                     "payload",
            "expected": "ditemukan",
            "actual": "tidak ada — mode standalone (DB saja)",
            "ok": True})
    return _result("T15", "Rata-rata Insight 14 hari mengabaikan "
                   "hari null (D33): penyebut hari hadir + averagesN "
                   "+ footer menyebut n", "Perhitungan", checks, t)


def test_t16(conn):
    """T16 — Elevasi hanya kategori rute (D34, Step 0.8): config
    aktif — tampilan raket_padel, strength_workout, renang TANPA
    'elevasi'; lari_jalan, trail_running, bersepeda DENGAN
    'elevasi'. Fungsi produksi kategori_for: tennis_v2 -> tanpa
    elevasi, running -> dengan elevasi. Mode payload: aktivitas
    raket pada snapshot tanpa elevasi, aktivitas lari dengan
    elevasi. Bukti FAIL: mengembalikan 'elevasi' ke daftar config
    mana pun di atas menggagalkan tes ini."""
    t = time.time()
    import build_snapshot
    import config_store
    checks = []
    cfg = config_store.read_config()
    kats = {k.get("id"): k
            for k in (cfg.get("olahraga") or {}).get("kategori") or []}
    tanpa = ("raket_padel", "strength_workout", "renang")
    dengan = ("lari_jalan", "trail_running", "bersepeda")
    bad_tanpa = [k for k in tanpa
                 if "elevasi" in (kats.get(k, {}).get("tampilan")
                                  or [])]
    bad_dengan = [k for k in dengan
                  if "elevasi" not in (kats.get(k, {}).get("tampilan")
                                       or [])]
    checks.append({
        "label": "config: raket_padel/strength_workout/renang "
                 "tanpa 'elevasi' (D34)",
        "expected": "0 kategori ber-elevasi",
        "actual": f"{len(bad_tanpa)} kategori"
                  + (": " + ", ".join(bad_tanpa) if bad_tanpa else ""),
        "ok": not bad_tanpa})
    checks.append({
        "label": "config: lari_jalan/trail_running/bersepeda "
                 "dengan 'elevasi'",
        "expected": "0 kategori kehilangan elevasi",
        "actual": f"{len(bad_dengan)} kategori"
                  + (": " + ", ".join(bad_dengan)
                     if bad_dengan else ""),
        "ok": not bad_dengan})
    _kid, _lab, tamp_tenis = build_snapshot.kategori_for(
        "tennis_v2", cfg)
    _kid2, _lab2, tamp_lari = build_snapshot.kategori_for(
        "running", cfg)
    tenis_str = "dengan" if "elevasi" in tamp_tenis else "tanpa"
    lari_str = "dengan" if "elevasi" in tamp_lari else "tanpa"
    checks.append({
        "label": "kategori_for produksi: tennis_v2 tanpa elevasi, "
                 "running dengan elevasi",
        "expected": "tenis tanpa; lari dengan",
        "actual": f"tenis {tenis_str}; lari {lari_str}",
        "ok": "elevasi" not in tamp_tenis
        and "elevasi" in tamp_lari})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        mism = []
        for a in payload.get("activities") or []:
            kat = a.get("kategori")
            tamp = a.get("tampilan") or []
            if kat in tanpa and "elevasi" in tamp:
                mism.append(f"{a.get('id')} ({kat})")
            if kat in dengan and "elevasi" not in tamp:
                mism.append(f"{a.get('id')} ({kat})")
        checks.append({
            "label": f"payload ({src}): tampilan aktivitas sesuai "
                     "aturan elevasi D34 per kategori",
            "expected": "0 selisih",
            "actual": f"{len(mism)} selisih"
                      + (": " + "; ".join(mism[:4]) if mism else ""),
            "ok": not mism})
    else:
        checks.append({
            "label": "payload snapshot untuk pemeriksaan mode "
                     "payload",
            "expected": "ditemukan",
            "actual": "tidak ada — mode standalone (DB saja)",
            "ok": True})
    return _result("T16", "Elevasi hanya kategori rute (D34): "
                   "raket/strength/renang tanpa elevasi di config, "
                   "fungsi produksi & payload", "Konfigurasi",
                   checks, t)


def _fx_semantik_cfg(target_tidur=8):
    """Config fixture Step 0.9: blok baseline pabrik (polaritas,
    labelMakna, ambang) + target tidur fixture."""
    import copy as _copy
    import config_store
    return {"baseline": _copy.deepcopy(
                config_store.FACTORY_DEFAULTS["baseline"]),
            "pribadi": {"kebutuhanTidurJam": target_tidur},
            "lifeEvents": _copy.deepcopy(
                config_store.FACTORY_DEFAULTS["lifeEvents"])}


def _fx_derived_db(rows):
    """(tmpdir, path) history.db fixture berisi derived_daily saja.

    rows: daftar tuple (date, metric, baseline, sd, rb, ra, n,
    nilai, z, posisi, status) sesuai skema baselines.ensure_table."""
    import baselines
    tmp = tempfile.mkdtemp(prefix="fx_derived_")
    path = Path(tmp) / "history.db"
    conn = sqlite3.connect(path)
    try:
        baselines.ensure_table(conn)
        conn.executemany(
            "INSERT INTO derived_daily (date, metric, baseline,"
            " sd_robust, rentang_bawah, rentang_atas, n_valid, nilai,"
            " z_score, posisi, status, computed_at) VALUES"
            " (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-03-01T00:00:00')",
            rows)
        conn.commit()
    finally:
        conn.close()
    return tmp, path


def test_t17(_conn):
    """T17 — Polaritas makna & format ramah baca baseline (D35,
    Step 0.9): fungsi murni baselines atas config fixture pabrik —
    labelMakna/nadaWarna per metrik & sisi z (termasuk stres
    'Lebih tenang dari biasa' positif pada z < -1 dan respirasi
    netral pada z ekstrem), posisiPersen terpatok, rentangTeks per
    format metrik, selisihTarget tidur; plus emisi
    build_baselines_block atas derived_daily fixture (metrik aktif
    membawa semantik, kalibrasi semua null). Bukti FAIL: polaritas
    tertukar, ambang bergeser, atau format berubah menggagalkan
    nilai persis di bawah."""
    t = time.time()
    import baselines
    import build_snapshot
    checks = []
    cfg = _fx_semantik_cfg()
    bl = baselines._baseline_cfg(cfg)
    pol, lm, amb = bl["polaritas"], bl["labelMakna"], bl["ambangMaknaZ"]

    def makna(metric, z):
        return baselines.makna_dari_z(z, pol[metric], lm[metric], amb)

    kasus = [
        ("hrv", 1.46, "Lebih tinggi dari biasa", "positif"),
        ("hrv", -1.46, "Lebih rendah dari biasa", "perhatian"),
        ("hrv", 0.5, "Stabil", "netral"),
        ("hrv", 1.0, "Stabil", "netral"),
        ("rhr", -2.7, "Lebih rendah dari biasa", "positif"),
        ("rhr", 2.0, "Lebih tinggi dari biasa", "perhatian"),
        ("stres", -2.7, "Lebih tenang dari biasa", "positif"),
        ("stres", 1.5, "Lebih tinggi dari biasa", "perhatian"),
        ("tidur", -1.2, "Lebih singkat dari biasa", "perhatian"),
        ("tidur", 1.2, "Lebih lama dari biasa", "positif"),
        ("respirasi", 3.0, "Berbeda dari biasa", "netral"),
        ("respirasi", -3.0, "Berbeda dari biasa", "netral"),
        ("respirasi", 0.2, "Stabil", "netral"),
    ]
    gagal = []
    for metric, z, exp_l, exp_n in kasus:
        got_l, got_n = makna(metric, z)
        if (got_l, got_n) != (exp_l, exp_n):
            gagal.append(f"{metric} z={z}: {got_l}/{got_n}")
    checks.append({
        "label": "makna_dari_z: 13 kasus polaritas per metrik "
                 "(fixture config pabrik)",
        "expected": "semua label/nada persis",
        "actual": "semua persis" if not gagal else "; ".join(gagal),
        "ok": not gagal})
    checks.append({
        "label": "makna_dari_z z None -> (None, None)",
        "expected": "(None, None)",
        "actual": str(makna("hrv", None)),
        "ok": makna("hrv", None) == (None, None)})

    pp = baselines.posisi_persen
    # Step v1.0 (D42): posisi_persen DIDEFINISIKAN ULANG sebagai
    # posisi nilai pada skala baseline ±2,5 sd (bukan lagi posisi
    # di dalam pita ±1 sd), dijepit 3..97.
    kasus_pp = [
        (("hrv", 85.0, 70.0, 7.413), 90.5),  # z +2,02 pada skala
        (("hrv", 50.0, 70.0, 7.413), 3.0),   # jauh di bawah -> 3
        (("hrv", 70.0, 70.0, 7.413), 50.0),  # tepat di baseline
        (("hrv", 62.587, 70.0, 7.413), 30.0),  # baseline - 1 sd
        (("hrv", 77.413, 70.0, 7.413), 70.0),  # baseline + 1 sd
        (("hrv", 55.0, 50.0, 0.0), 97.0),    # sd 0, nilai di atas
        (("hrv", 50.0, 50.0, 0.0), 50.0),    # sd 0, nilai sama
        (("hrv", 45.0, 50.0, 0.0), 3.0),     # sd 0, nilai di bawah
        (("hrv", None, 70.0, 7.413), None),
    ]
    gagal = [f"{a}: {pp(*a)}" for a, exp in kasus_pp if pp(*a) != exp]
    checks.append({
        "label": "posisi_persen (D42): posisi pada skala "
                 "baseline ±2,5 sd, jepit 3/97, pengaman sd 0",
        "expected": "semua persis",
        "actual": "semua persis" if not gagal else "; ".join(gagal),
        "ok": not gagal})

    rt = baselines.rentang_teks
    kasus_rt = [
        (("hrv", 75.1, 92.9), "75–93 ms"),
        (("rhr", 46.6, 55.4), "47–55 bpm"),
        (("stres", 23.03, 28.97), "23–29"),
        (("tidur", 3.70, 5.74), "3j 42m – 5j 44m"),
        (("respirasi", 13.0, 15.0), "13–15 /mnt"),
        (("respirasi", 13.2, 15.0), "13,2–15,0 /mnt"),
        (("hrv", None, 92.9), None),
    ]
    gagal = [f"{a}: {rt(*a)!r}" for a, exp in kasus_rt if rt(*a) != exp]
    checks.append({
        "label": "rentang_teks: bulat HRV/RHR/Stres, jam-menit "
                 "Tidur, desimal koma Respirasi",
        "expected": "semua persis",
        "actual": "semua persis" if not gagal else "; ".join(gagal),
        "ok": not gagal})

    st = baselines.selisih_target_tidur
    kasus_st = [
        ((4.43, 8), -214, "Kurang 3j 34m dari target 8j"),
        ((8.0, 8), 0, "Target 8j tercapai"),
        ((6.0, 8), -120, "Kurang 2j dari target 8j"),
        ((7.25, 8), -45, "Kurang 45m dari target 8j"),
    ]
    gagal = []
    for (nilai, target), exp_m, exp_teks in kasus_st:
        got = st(nilai, target)
        if not got or got["selisihMenit"] != exp_m \
                or got["teks"] != exp_teks:
            gagal.append(f"({nilai}, {target}): {got}")
    checks.append({
        "label": "selisih_target_tidur: kurang bersisa jam+menit, "
                 "komponen nol hilang, tercapai",
        "expected": "semua persis",
        "actual": "semua persis" if not gagal else "; ".join(gagal),
        "ok": not gagal and st(None, 8) is None})

    # Emisi blok: derived_daily fixture -> build_baselines_block.
    rows = [
        ("2026-03-01", "hrv", 70.0, 7.413, 62.587, 77.413, 20,
         85.0, 2.0235, "di atas normal", "aktif"),
        ("2026-03-01", "tidur", 4.72, 1.02, 3.70, 5.74, 23,
         4.43, -0.2843, "normal untukmu", "aktif"),
        ("2026-03-01", "respirasi", 14.5, 1.0, 13.5, 15.5, 20,
         16.0, 1.5, "di atas normal", "aktif"),
        ("2026-03-01", "stres", None, None, None, None, 5,
         30.0, None, "kalibrasi", "kalibrasi"),
        ("2026-03-01", "rhr", 50.0, 5.0, 45.0, 55.0, 20,
         40.0, -2.0, "di bawah normal", "aktif"),
    ]
    tmp, _path = _fx_derived_db(rows)
    old_home = build_snapshot.GARMIN_HOME
    try:
        build_snapshot.GARMIN_HOME = Path(tmp)
        block = build_snapshot.build_baselines_block(
            "2026-03-01", ["2026-03-01"], cfg)
    finally:
        build_snapshot.GARMIN_HOME = old_home
    met = (block or {}).get("metrik") or {}
    h = met.get("hrv") or {}
    checks.append({
        "label": "emisi metrik HRV: labelMakna/nadaWarna/"
                 "posisiPersen/rentangTeks dari z 2,0235",
        "expected": "Lebih tinggi dari biasa; positif; 90.5; "
                    "63–77 ms",
        "actual": (f"{h.get('labelMakna')}; {h.get('nadaWarna')}; "
                   f"{h.get('posisiPersen')}; {h.get('rentangTeks')}"),
        "ok": h.get("labelMakna") == "Lebih tinggi dari biasa"
        and h.get("nadaWarna") == "positif"
        and h.get("posisiPersen") == 90.5
        and h.get("rentangTeks") == "63–77 ms"})
    checks.append({
        "label": "emisi metrik HRV: field skala D42 (baseline 70, "
                 "sd 7,413 -> skala 51,47..88,53)",
        "expected": "51.47; 88.53; 51 ms; 89 ms; 30.0; 70.0; 50.0",
        "actual": (f"{h.get('scaleMin')}; {h.get('scaleMax')}; "
                   f"{h.get('scaleMinTeks')}; "
                   f"{h.get('scaleMaxTeks')}; "
                   f"{h.get('bandStartPct')}; "
                   f"{h.get('bandEndPct')}; {h.get('medianPct')}"),
        "ok": h.get("scaleMin") == 51.47
        and h.get("scaleMax") == 88.53
        and h.get("scaleMinTeks") == "51 ms"
        and h.get("scaleMaxTeks") == "89 ms"
        and h.get("bandStartPct") == 30.0
        and h.get("bandEndPct") == 70.0
        and h.get("medianPct") == 50.0})
    td = met.get("tidur") or {}
    stx = td.get("selisihTarget") or {}
    checks.append({
        "label": "emisi metrik Tidur: selisihTarget fixture "
                 "(target 8j) + rentangTeks jam-menit",
        "expected": "Kurang 3j 34m dari target 8j; "
                    "3j 42m – 5j 44m; Stabil/netral",
        "actual": (f"{stx.get('teks')}; {td.get('rentangTeks')}; "
                   f"{td.get('labelMakna')}/{td.get('nadaWarna')}"),
        "ok": stx.get("teks") == "Kurang 3j 34m dari target 8j"
        and stx.get("selisihMenit") == -214
        and td.get("rentangTeks") == "3j 42m – 5j 44m"
        and td.get("labelMakna") == "Stabil"
        and td.get("nadaWarna") == "netral"})
    rp = met.get("respirasi") or {}
    checks.append({
        "label": "emisi metrik Respirasi aktif: makna netral pada "
                 "z 1,5 + rentangTeks desimal",
        "expected": "Berbeda dari biasa; netral; 13,5–15,5 /mnt",
        "actual": (f"{rp.get('labelMakna')}; {rp.get('nadaWarna')}; "
                   f"{rp.get('rentangTeks')}"),
        "ok": rp.get("labelMakna") == "Berbeda dari biasa"
        and rp.get("nadaWarna") == "netral"
        and rp.get("rentangTeks") == "13,5–15,5 /mnt"})
    sk = met.get("stres") or {}
    checks.append({
        "label": "emisi metrik kalibrasi: semantik semua null, "
                 "posisi null (kontrak 0.8), skala D42 null",
        "expected": "labelMakna None; nadaWarna None; posisiPersen "
                    "None; rentangTeks None; posisi None; "
                    "scaleMin None; bandStartPct None",
        "actual": (f"{sk.get('labelMakna')}; {sk.get('nadaWarna')}; "
                   f"{sk.get('posisiPersen')}; "
                   f"{sk.get('rentangTeks')}; {sk.get('posisi')}; "
                   f"{sk.get('scaleMin')}; "
                   f"{sk.get('bandStartPct')}"),
        "ok": sk.get("labelMakna") is None
        and sk.get("nadaWarna") is None
        and sk.get("posisiPersen") is None
        and sk.get("rentangTeks") is None
        and sk.get("posisi") is None
        and sk.get("scaleMin") is None
        and sk.get("scaleMax") is None
        and sk.get("bandStartPct") is None
        and sk.get("medianPct") is None})
    hh = ((block or {}).get("harian") or {}).get("2026-03-01") or {}
    checks.append({
        "label": "emisi harian: entri membawa labelMakna/nadaWarna/"
                 "posisiPersen yang sama + skala D42 tanggal itu",
        "expected": "hrv: Lebih tinggi dari biasa/positif/90.5; "
                    "scaleMin 51.47; bandEndPct 70.0",
        "actual": (f"hrv: {hh.get('hrv', {}).get('labelMakna')}/"
                   f"{hh.get('hrv', {}).get('nadaWarna')}/"
                   f"{hh.get('hrv', {}).get('posisiPersen')}; "
                   f"{hh.get('hrv', {}).get('scaleMin')}; "
                   f"{hh.get('hrv', {}).get('bandEndPct')}"),
        "ok": hh.get("hrv", {}).get("labelMakna")
        == "Lebih tinggi dari biasa"
        and hh.get("hrv", {}).get("nadaWarna") == "positif"
        and hh.get("hrv", {}).get("posisiPersen") == 90.5
        and hh.get("hrv", {}).get("scaleMin") == 51.47
        and hh.get("hrv", {}).get("bandEndPct") == 70.0})
    return _result("T17", "Polaritas makna & format ramah baca "
                   "baseline (D35 + D42): labelMakna/nadaWarna, "
                   "posisiPersen definisi skala baru, field skala, "
                   "rentangTeks, selisihTarget tidur",
                   "Perhitungan", checks, t)
