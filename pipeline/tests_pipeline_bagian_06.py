# Bagian 06 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t08(conn):
    """T08 — Pemetaan kategori olahraga (D28, Step 0.7): (a) jangkar
    spek dari config (running -> lari_jalan, tennis -> raket_padel);
    (b) setiap type aktivitas nyata terpetakan konsisten dengan
    config, dihitung independen di tes ini; (c) type tak dikenal
    jatuh ke lainnya dan perhitungan unknownTypes tes cocok dengan
    payload; (d) tampilan raket_padel tanpa jarak, lari_jalan dengan
    jarak+pace; (e) mode payload: kategori/kategoriLabel/tampilan
    pada activities snapshot sama dengan hitung independen."""
    t = time.time()
    import config_store
    checks = []
    cfg = config_store.read_config()
    kats = (cfg.get("olahraga") or {}).get("kategori") or []
    by_id = {k.get("id"): k for k in kats}

    def expected(type_key):
        for k in kats:
            if type_key and type_key in (k.get("types") or []):
                return (k["id"], k["label"],
                        list(k.get("tampilan") or []))
        fb = by_id.get("lainnya")
        if fb:
            return (fb["id"], fb["label"],
                    list(fb.get("tampilan") or []))
        return ("lainnya", "Aktivitas Lainnya", [])

    checks.append({
        "label": "jangkar spek D28: 'running' ada di types lari_jalan",
        "expected": "ada",
        "actual": "ada" if "running" in (
            by_id.get("lari_jalan", {}).get("types") or [])
            else "tidak ada",
        "ok": "running" in (by_id.get("lari_jalan", {}).get("types")
                            or [])})
    checks.append({
        "label": "jangkar spek D28: 'tennis' ada di types raket_padel",
        "expected": "ada",
        "actual": "ada" if "tennis" in (
            by_id.get("raket_padel", {}).get("types") or [])
            else "tidak ada",
        "ok": "tennis" in (by_id.get("raket_padel", {}).get("types")
                           or [])})
    rows = conn.execute(
        "SELECT type, COUNT(*) AS c FROM activities "
        "GROUP BY type").fetchall()
    n_act = conn.execute(
        "SELECT COUNT(*) FROM activities").fetchone()[0]
    checks.append({
        "label": "data minimum: aktivitas nyata di history.db",
        "expected": "> 0 aktivitas", "actual": n_act,
        "ok": n_act > 0})
    bad = []
    per_kat = {}
    for r in rows:
        kid, _, _ = expected(r["type"])
        per_kat[kid] = per_kat.get(kid, 0) + r["c"]
        if kid == "lainnya":
            if any(r["type"] in (kk.get("types") or []) for kk in kats):
                bad.append(r["type"])
        elif r["type"] not in (by_id.get(kid, {}).get("types") or []):
            bad.append(r["type"])
    checks.append({
        "label": "setiap type nyata konsisten dengan config "
                 "(pemilik types-nya, atau fallback lainnya)",
        "expected": "0 tidak konsisten",
        "actual": f"{len(bad)} tidak konsisten"
                  + (": " + ", ".join(bad) if bad else ""),
        "ok": not bad})
    checks.append({
        "label": "sebaran kategori aktivitas nyata (dihitung tes)",
        "expected": "terhitung per kategori",
        "actual": ", ".join(f"{k}={v}" for k, v
                            in sorted(per_kat.items())) or "kosong",
        "ok": True})
    kid_unk, _, _ = expected("underwater_basket_weaving")
    checks.append({
        "label": "type tak dikenal 'underwater_basket_weaving' "
                 "-> kategori lainnya",
        "expected": "lainnya", "actual": kid_unk,
        "ok": kid_unk == "lainnya"})
    known = set()
    for k in kats:
        known.update(k.get("types") or [])
    exp_unknown = sorted(
        ({"type": r["type"], "count": r["c"]} for r in rows
         if r["type"] not in known),
        key=lambda x: x["type"])
    rp = by_id.get("raket_padel", {}).get("tampilan") or []
    lj = by_id.get("lari_jalan", {}).get("tampilan") or []
    checks.append({
        "label": "tampilan raket_padel: tanpa 'jarak', dengan "
                 "'zonaHR' dan 'jamSelesai'",
        "expected": "jarak tidak ada; zonaHR ada; jamSelesai ada",
        "actual": f"jarak {'ada' if 'jarak' in rp else 'tidak ada'}; "
                  f"zonaHR {'ada' if 'zonaHR' in rp else 'tidak ada'}; "
                  f"jamSelesai "
                  f"{'ada' if 'jamSelesai' in rp else 'tidak ada'}",
        "ok": "jarak" not in rp and "zonaHR" in rp
              and "jamSelesai" in rp})
    checks.append({
        "label": "tampilan lari_jalan: dengan 'jarak' dan 'pace'",
        "expected": "jarak ada; pace ada",
        "actual": f"jarak {'ada' if 'jarak' in lj else 'tidak ada'}; "
                  f"pace {'ada' if 'pace' in lj else 'tidak ada'}",
        "ok": "jarak" in lj and "pace" in lj})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        mism = []
        for a in payload.get("activities") or []:
            ek, el, et = expected(a.get("type"))
            if a.get("kategori") != ek \
                    or a.get("kategoriLabel") != el \
                    or a.get("tampilan") != et:
                mism.append(str(a.get("id")))
        checks.append({
            "label": f"payload ({src}): kategori/kategoriLabel/"
                     "tampilan activities = hitung independen config",
            "expected": "0 selisih",
            "actual": f"{len(mism)} selisih"
                      + (": id " + ", ".join(mism[:5]) if mism else ""),
            "ok": not mism})
        oi = (payload.get("olahragaInfo") or {}).get("unknownTypes")
        checks.append({
            "label": f"payload ({src}): olahragaInfo.unknownTypes = "
                     "hitung independen dari history.db",
            "expected": json.dumps(exp_unknown, ensure_ascii=False),
            "actual": json.dumps(oi, ensure_ascii=False)
                      if oi is not None else "hilang",
            "ok": oi == exp_unknown})
    else:
        checks.append({
            "label": "payload snapshot untuk pemeriksaan mode payload",
            "expected": "ditemukan",
            "actual": "tidak ada — mode standalone (DB saja)",
            "ok": True})
    return _result(
        "T08", "Pemetaan kategori olahraga (D28): config -> aktivitas, "
               "fallback lainnya + unknownTypes", "Konfigurasi",
        checks, t)


def test_t09(conn):
    """T09 — Outlier HR di atas ambang config (D29, Step 0.7): fungsi
    produksi hr_outlier_flag dibuktikan pada fixture (205 ditandai;
    200 TIDAK — ketat >; 193 tidak; null tidak; batas null nonaktif);
    pindaian nyata via SQL independen (MAX hr maks aktivitas & harian
    sepanjang history.db + jumlah flagged pada batas config); mode
    payload: flag pada activities & days snapshot konsisten dengan
    hitung ulang dari batas config."""
    t = time.time()
    import build_snapshot
    import config_store
    checks = []
    cfg = config_store.read_config()
    batas = (cfg.get("pribadi") or {}).get("hrOutlierBatas")
    checks.append({
        "label": "ambang outlier terbaca dari config "
                 "(pribadi.hrOutlierBatas)",
        "expected": "int 100–250 (D29: 200)",
        "actual": batas if batas is not None else "null (nonaktif)",
        "ok": isinstance(batas, int) and 100 <= batas <= 250})
    fx = [(205, True), (200, False), (193, False), (None, False)]
    fx_bad = [f"{p} -> {build_snapshot.hr_outlier_flag(p, 200)}"
              for p, e in fx
              if build_snapshot.hr_outlier_flag(p, 200) != e]
    checks.append({
        "label": "fixture fungsi produksi (batas 200): 205 ditandai, "
                 "200 tidak (ketat >), 193 tidak, null tidak",
        "expected": "0 salah",
        "actual": f"{len(fx_bad)} salah"
                  + (": " + "; ".join(fx_bad) if fx_bad else ""),
        "ok": not fx_bad})
    checks.append({
        "label": "fixture: batas null = deteksi nonaktif (250 lolos)",
        "expected": "False",
        "actual": str(build_snapshot.hr_outlier_flag(250, None)),
        "ok": build_snapshot.hr_outlier_flag(250, None) is False})
    max_act = conn.execute(
        "SELECT MAX(max_hr) FROM activities").fetchone()[0]
    max_day = conn.execute(
        "SELECT MAX(max_hr) FROM daily").fetchone()[0]
    n_flag = conn.execute(
        "SELECT COUNT(*) FROM activities WHERE max_hr > ?",
        (batas,)).fetchone()[0] if batas is not None else 0
    checks.append({
        "label": "pindai nyata: HR maks aktivitas tertinggi sepanjang "
                 "history.db (SQL)",
        "expected": "terhitung",
        "actual": max_act if max_act is not None else "tidak ada data",
        "ok": max_act is not None})
    checks.append({
        "label": "pindai nyata: HR maks harian tertinggi sepanjang "
                 "history.db (SQL)",
        "expected": "terhitung",
        "actual": max_day if max_day is not None else "tidak ada data",
        "ok": max_day is not None})
    konsisten = (n_flag > 0) == bool(
        batas is not None and max_act is not None and max_act > batas)
    checks.append({
        "label": f"pindai nyata: jumlah aktivitas flagged (HR maks > "
                 f"batas {batas}) konsisten dengan nilai maks",
        "expected": "konsisten",
        "actual": f"{n_flag} aktivitas flagged; maks {max_act}",
        "ok": konsisten})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        def exp_flag(peak):
            return bool(batas is not None and peak is not None
                        and peak > batas)

        mism = []
        for a in payload.get("activities") or []:
            ef = exp_flag(a.get("maxHeartRate"))
            if a.get("hrOutlier") != ef or a.get("hrOutlierPeak") != (
                    a.get("maxHeartRate") if ef else None):
                mism.append("aktivitas " + str(a.get("id")))
        for d in payload.get("days") or []:
            if d.get("hrOutlier") != exp_flag(d.get("maxHeartRate")):
                mism.append("hari " + str(d.get("date")))
        checks.append({
            "label": f"payload ({src}): flag hrOutlier activities + "
                     "days konsisten dengan hitung ulang batas config",
            "expected": "0 selisih",
            "actual": f"{len(mism)} selisih"
                      + (": " + "; ".join(mism[:5]) if mism else ""),
            "ok": not mism})
    else:
        checks.append({
            "label": "payload snapshot untuk pemeriksaan mode payload",
            "expected": "ditemukan",
            "actual": "tidak ada — mode standalone (DB saja)",
            "ok": True})
    return _result(
        "T09", "Outlier HR di atas ambang config (D29): flag aktivitas "
               "& hari, rekor tidak tercemar artefak sensor",
        "Data", checks, t)


# ---------- Step 0.8: T12–T16 (baseline D32, rata-rata D33,
# elevasi D34) ----------

def _fx_baseline_cfg():
    """Config fixture baseline = bawaan pabrik config_store (D32)."""
    import copy as _copy
    import config_store
    return {"baseline": _copy.deepcopy(
        config_store.FACTORY_DEFAULTS["baseline"])}


def _fx_baseline_conn(rows):
    """DB fixture in-memory untuk baselines.compute_and_store.

    rows: daftar dict {date, siang, final, hrv, rhr, sleep_s, stres}
    (kunci metrik boleh hilang = null). Tabel dibuat seminimal
    kolom yang dibaca baselines.py (daily 5 kolom, completeness
    status_siang, date_finality status)."""
    mem = sqlite3.connect(":memory:")
    mem.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                " hrv_last_night REAL, resting_hr REAL,"
                " sleep_seconds REAL, stress_avg REAL)")
    mem.execute("CREATE TABLE completeness (date TEXT PRIMARY KEY,"
                " status_siang TEXT)")
    mem.execute("CREATE TABLE date_finality (date TEXT PRIMARY KEY,"
                " status TEXT)")
    for r in rows:
        mem.execute("INSERT INTO daily VALUES (?, ?, ?, ?, ?)",
                    (r["date"], r.get("hrv"), r.get("rhr"),
                     r.get("sleep_s"), r.get("stres")))
        mem.execute("INSERT INTO completeness VALUES (?, ?)",
                    (r["date"], r.get("siang")))
        mem.execute("INSERT INTO date_finality VALUES (?, ?)",
                    (r["date"], r.get("final")))
    mem.commit()
    return mem


def _fx_window_rows(n_valid, hrv_pattern, extra=()):
    """Baris jendela fixture untuk target 2026-03-01: n_valid hari
    pertama Februari 2026 STANDAR+FINAL berisi pola HRV (diulang),
    RHR tetap 50, tidur tetap 25200 detik, stres pola [20..40];
    sisa hari Februari KOSONG+FINAL tanpa nilai; plus baris target
    dan baris `extra` (dict lengkap) yang menimpa/menambah."""
    rows = []
    stres_pattern = [20, 25, 30, 35, 40]
    for i in range(28):
        d = (date(2026, 2, 1) + timedelta(days=i)).isoformat()
        if i < n_valid:
            rows.append({
                "date": d, "siang": "STANDAR", "final": "FINAL",
                "hrv": hrv_pattern[i % len(hrv_pattern)],
                "rhr": 50, "sleep_s": 25200,
                "stres": stres_pattern[i % len(stres_pattern)]})
        else:
            rows.append({"date": d, "siang": "KOSONG",
                         "final": "FINAL"})
    by_date = {r["date"]: r for r in rows}
    for e in extra:
        by_date[e["date"]] = e
    rows = [by_date[d] for d in sorted(by_date)]
    rows.append({"date": "2026-03-01", "siang": "STANDAR",
                 "final": "SEMENTARA", "hrv": 85, "rhr": 55,
                 "sleep_s": 25200, "stres": 30})
    return rows


def _derived_row(conn, dstr, metric):
    r = conn.execute(
        "SELECT baseline, sd_robust, rentang_bawah, rentang_atas,"
        " n_valid, nilai, z_score, posisi, status FROM derived_daily"
        " WHERE date = ? AND metric = ?", (dstr, metric)).fetchone()
    if r is None:
        return None
    return {"baseline": r[0], "sd": r[1], "rb": r[2], "ra": r[3],
            "n": r[4], "nilai": r[5], "z": r[6], "posisi": r[7],
            "status": r[8]}


def _approx(a, b, tol=1e-6):
    return a is not None and b is not None and abs(a - b) <= tol


def test_t12(_conn):
    """T12 — Statistik baseline pribadi (D32, Step 0.8): fixture
    sintetis terhitung tangan. Pola HRV [60,65,70,75,80] x4 (20 hari
    STANDAR+FINAL) -> median 70, MAD 5, sd_robust 5 x 1,4826 =
    7,413, rentang [62,587; 77,413]; nilai target 85 -> z = 15 /
    7,413 = 2,0235, posisi 'di atas normal'. RHR tetap 50 (sd 0)
    dengan target 55 -> z NULL, posisi perbandingan langsung
    'di atas normal'. Tidur tetap 7,0 jam dengan target sama ->
    z = 0, 'normal untukmu'. Respirasi: tidak_tersedia. Bukti FAIL:
    robust_stats dibuktikan langsung — faktor atau median yang
    salah mengubah angka persis ini."""
    t = time.time()
    import baselines
    checks = []
    med, sd = baselines.robust_stats([60, 65, 70, 75, 80] * 4, 1.4826)
    checks.append({
        "label": "robust_stats pola [60,65,70,75,80]x4: median & "
                 "sd_robust (MAD 5 x 1,4826)",
        "expected": "median 70; sd 7,413",
        "actual": f"median {med}; sd {sd}",
        "ok": med == 70 and _approx(sd, 7.413, 1e-9)})
    fconn = _fx_baseline_conn(_fx_window_rows(20, [60, 65, 70, 75, 80]))
    try:
        baselines.compute_and_store(
            fconn, date(2026, 3, 1), _fx_baseline_cfg())
        h = _derived_row(fconn, "2026-03-01", "hrv")
        checks.append({
            "label": "HRV: n, baseline, sd_robust, rentang (fixture)",
            "expected": "n 20; baseline 70; sd 7,413; rentang "
                        "[62,587; 77,413]",
            "actual": (f"n {h['n']}; baseline {h['baseline']}; sd "
                       f"{h['sd']}; rentang [{h['rb']}; {h['ra']}]"
                       if h else "baris hilang"),
            "ok": bool(h) and h["n"] == 20
            and _approx(h["baseline"], 70.0)
            and _approx(h["sd"], 7.413, 1e-9)
            and _approx(h["rb"], 62.587, 1e-9)
            and _approx(h["ra"], 77.413, 1e-9)})
        checks.append({
            "label": "HRV: z nilai target 85 & posisi",
            "expected": "z 2,0235; posisi 'di atas normal'; "
                        "status aktif",
            "actual": (f"z {h['z']}; posisi {h['posisi']}; status "
                       f"{h['status']}" if h else "baris hilang"),
            "ok": bool(h) and _approx(h["z"], 15 / 7.413, 1e-9)
            and h["posisi"] == "di atas normal"
            and h["status"] == "aktif"})
        r = _derived_row(fconn, "2026-03-01", "rhr")
        checks.append({
            "label": "RHR sd_robust 0 (semua 50), target 55: z NULL, "
                     "posisi perbandingan langsung",
            "expected": "baseline 50; sd 0; z null; posisi "
                        "'di atas normal'",
            "actual": (f"baseline {r['baseline']}; sd {r['sd']}; z "
                       f"{r['z']}; posisi {r['posisi']}"
                       if r else "baris hilang"),
            "ok": bool(r) and _approx(r["baseline"], 50.0)
            and r["sd"] == 0 and r["z"] is None
            and r["posisi"] == "di atas normal"})
        s = _derived_row(fconn, "2026-03-01", "tidur")
        checks.append({
            "label": "Tidur tetap 7,0 jam, target 7,0 jam: z = 0, "
                     "posisi normal",
            "expected": "baseline 7,0; z 0; posisi "
                        "'normal untukmu'",
            "actual": (f"baseline {s['baseline']}; z {s['z']}; "
                       f"posisi {s['posisi']}" if s
                       else "baris hilang"),
            "ok": bool(s) and _approx(s["baseline"], 7.0)
            and s["z"] == 0 and s["posisi"] == "normal untukmu"})
        st = _derived_row(fconn, "2026-03-01", "stres")
        checks.append({
            "label": "Stres pola [20,25,30,35,40]x4, target 30: "
                     "di dalam rentang",
            "expected": "baseline 30; sd 7,413; z 0; posisi "
                        "'normal untukmu'",
            "actual": (f"baseline {st['baseline']}; sd {st['sd']}; "
                       f"z {st['z']}; posisi {st['posisi']}"
                       if st else "baris hilang"),
            "ok": bool(st) and _approx(st["baseline"], 30.0)
            and _approx(st["sd"], 7.413, 1e-9) and st["z"] == 0
            and st["posisi"] == "normal untukmu"})
        rp = _derived_row(fconn, "2026-03-01", "respirasi")
        checks.append({
            "label": "Respirasi: satu baris tidak_tersedia, "
                     "baseline NULL (kolom belum disimpan, D32)",
            "expected": "status tidak_tersedia; baseline null",
            "actual": (f"status {rp['status']}; baseline "
                       f"{rp['baseline']}" if rp else "baris hilang"),
            "ok": bool(rp) and rp["status"] == "tidak_tersedia"
            and rp["baseline"] is None})
    finally:
        fconn.close()
    return _result("T12", "Statistik baseline pribadi (D32): median, "
                   "MAD, sd_robust 1,4826, z-score, rentang normal, "
                   "pengaman sd 0", "Perhitungan", checks, t)


def test_t13(_conn):
    """T13 — Saringan jendela baseline (D32, Step 0.8): hari PARSIAL,
    hari belum FINAL (SEMENTARA), dan hari KOSONG di dalam jendela
    membawa nilai HRV ekstrem (200 / 5 / 200) — baseline WAJIB sama
    persis dengan himpunan bersih 20 hari (median 70, n 20). Bukti
    FAIL: bila saringan bocor, median/n berubah dan tes ini gagal."""
    t = time.time()
    import baselines
    checks = []
    bersih = _fx_baseline_conn(_fx_window_rows(20, [60, 65, 70, 75, 80]))
    kotor = _fx_baseline_conn(_fx_window_rows(
        20, [60, 65, 70, 75, 80], extra=[
            {"date": "2026-02-21", "siang": "PARSIAL",
             "final": "FINAL", "hrv": 200},
            {"date": "2026-02-22", "siang": "STANDAR",
             "final": "SEMENTARA", "hrv": 5},
            {"date": "2026-02-23", "siang": "KOSONG",
             "final": "FINAL", "hrv": 200}]))
    try:
        baselines.compute_and_store(
            bersih, date(2026, 3, 1), _fx_baseline_cfg())
        baselines.compute_and_store(
            kotor, date(2026, 3, 1), _fx_baseline_cfg())
        hb = _derived_row(bersih, "2026-03-01", "hrv")
        hk = _derived_row(kotor, "2026-03-01", "hrv")
        checks.append({
            "label": "baseline himpunan bersih (acuan fixture)",
            "expected": "baseline 70; n 20",
            "actual": (f"baseline {hb['baseline']}; n {hb['n']}"
                       if hb else "baris hilang"),
            "ok": bool(hb) and _approx(hb["baseline"], 70.0)
            and hb["n"] == 20})
        checks.append({
            "label": "hari PARSIAL/SEMENTARA/KOSONG ekstrem "
                     "dikecualikan: baseline & n tidak berubah",
            "expected": "baseline 70; n 20 (sama dengan bersih)",
            "actual": (f"baseline {hk['baseline']}; n {hk['n']}"
                       if hk else "baris hilang"),
            "ok": bool(hk) and _approx(hk["baseline"], 70.0)
            and hk["n"] == 20})
    finally:
        bersih.close()
        kotor.close()
    return _result("T13", "Saringan baseline (D32): hari PARSIAL, "
                   "belum FINAL & KOSONG dikecualikan dari jendela "
                   "28 hari", "Data", checks, t)


def test_t14(_conn):
    """T14 — Guard sampel minimum baseline (D32, Step 0.8): 13 hari
    valid (< minSampel 14) -> status 'kalibrasi', z_score NULL,
    baseline NULL, posisi label kalibrasi dari config; tepat 14 hari
    valid -> status 'aktif' dengan baseline terhitung. Bukti FAIL:
    ambang yang bergeser satu hari mengubah status kedua fixture."""
    t = time.time()
    import baselines
    checks = []
    f13 = _fx_baseline_conn(_fx_window_rows(13, [60, 65, 70, 75, 80]))
    f14 = _fx_baseline_conn(_fx_window_rows(14, [60, 65, 70, 75, 80]))
    try:
        baselines.compute_and_store(
            f13, date(2026, 3, 1), _fx_baseline_cfg())
        baselines.compute_and_store(
            f14, date(2026, 3, 1), _fx_baseline_cfg())
        h13 = _derived_row(f13, "2026-03-01", "hrv")
        checks.append({
            "label": "13 hari valid: status kalibrasi tanpa z-score",
            "expected": "n 13; status kalibrasi; z null; baseline "
                        "null; posisi 'kalibrasi'",
            "actual": (f"n {h13['n']}; status {h13['status']}; z "
                       f"{h13['z']}; baseline {h13['baseline']}; "
                       f"posisi {h13['posisi']}"
                       if h13 else "baris hilang"),
            "ok": bool(h13) and h13["n"] == 13
            and h13["status"] == "kalibrasi" and h13["z"] is None
            and h13["baseline"] is None
            and h13["posisi"] == "kalibrasi"})
        h14 = _derived_row(f14, "2026-03-01", "hrv")
        checks.append({
            "label": "14 hari valid (batas minimum): status aktif",
            "expected": "n 14; status aktif; baseline terhitung",
            "actual": (f"n {h14['n']}; status {h14['status']}; "
                       f"baseline {h14['baseline']}"
                       if h14 else "baris hilang"),
            "ok": bool(h14) and h14["n"] == 14
            and h14["status"] == "aktif"
            and h14["baseline"] is not None})
    finally:
        f13.close()
        f14.close()
    return _result("T14", "Guard sampel minimum baseline (D32): "
                   "< 14 hari valid = kalibrasi tanpa z-score",
                   "Data", checks, t)
