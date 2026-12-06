# Bagian 25 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t119(conn):
    """T119 (SI-13, D141-G) — Pita HRV pribadi: (a) hitung-ulang
    independen dari daily live (SQL + matematika sendiri di tes,
    bukan intern modul) cocok dengan blok modul untuk target =
    tanggal harian terakhir: lnRMSSD gulir 7 hari, CV, mean/SD
    baseline, pita SWC, posisi; (b) validator kontrak aditif
    menerima blok live dan menolak blok rusak (pita terbalik);
    (c) fixture tepi di basis data temp: malam gulir < 3 atau
    baseline < 14 -> statusData "belum cukup" + semua angka
    None + alasan terisi (absen jujur, bukan tebakan)."""
    t = time.time()
    import math as _math
    import pita_hrv as ph
    import schema_contract as sc
    checks = []
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    cfg = {}
    try:
        import config_store as _cs
        cfg = _cs.read_config()
    except Exception:
        cfg = {}
    blok = ph.compute_block(conn, cfg, target)

    # Hitung-ulang independen.
    def _mean(v):
        return sum(v) / len(v)

    def _sd(v):
        m = _mean(v)
        return _math.sqrt(sum((x - m) ** 2 for x in v)
                          / (len(v) - 1))

    tgt = date.fromisoformat(target)
    semua = {}
    for dstr, hrv in conn.execute(
            "SELECT date, hrv_last_night FROM daily"
            " WHERE hrv_last_night IS NOT NULL"
            " AND hrv_last_night > 0"):
        semua[date.fromisoformat(str(dstr)[:10])] = float(hrv)
    gulir = [semua[tgt - timedelta(days=i)] for i in range(6, -1, -1)
             if (tgt - timedelta(days=i)) in semua]
    basis = [semua[tgt - timedelta(days=i)] for i in range(34, 6, -1)
             if (tgt - timedelta(days=i)) in semua]
    ln_g = [_math.log(v) for v in gulir]
    ln_b = [_math.log(v) for v in basis]
    rata_g, rata_b = _mean(ln_g), _mean(ln_b)
    sd_b = _sd(ln_b)
    swc = 0.5 * sd_b
    cv = _sd(gulir) / _mean(gulir) * 100.0
    posisi_harap = ("di bawah pita normalmu" if rata_g < rata_b - swc
                    else "di atas pita normalmu" if rata_g > rata_b + swc
                    else "dalam pita normalmu")
    cocok = (
        blok.get("statusData") == "cukup"
        and abs(blok["lnRmssd7Hari"] - round(rata_g, 3)) < 1e-9
        and abs(blok["cv7HariPersen"] - round(cv, 1)) < 1e-9
        and abs(blok["baselineLn"] - round(rata_b, 3)) < 1e-9
        and abs(blok["sdBaselineLn"] - round(sd_b, 3)) < 1e-9
        and abs(blok["pitaBawahLn"] - round(rata_b - swc, 3)) < 1e-9
        and abs(blok["pitaAtasLn"] - round(rata_b + swc, 3)) < 1e-9
        and abs(blok["rmssdGulirMs"]
                - round(_math.exp(rata_g), 1)) < 1e-9
        and blok["posisi"] == posisi_harap
        and blok["jendelaGulir"]["malamValid"] == len(gulir)
        and blok["baseline"]["malamValid"] == len(basis))
    checks.append({
        "label": "(a) hitung-ulang independen cocok blok live",
        "expected": "ln/CV/baseline/pita/posisi identik hitung "
                    "tangan tes",
        "actual": (f"target {target}; ln {blok.get('lnRmssd7Hari')} "
                   f"vs {round(rata_g, 3)}; CV "
                   f"{blok.get('cv7HariPersen')} vs {round(cv, 1)}; "
                   f"pita [{blok.get('pitaBawahLn')}, "
                   f"{blok.get('pitaAtasLn')}] vs "
                   f"[{round(rata_b - swc, 3)}, "
                   f"{round(rata_b + swc, 3)}]; posisi "
                   f"{blok.get('posisi')}"),
        "ok": cocok})
    out_ok = []
    sc._validasi_pita_hrv(out_ok, {"pitaHrv": blok})
    rusak = dict(blok)
    rusak["pitaBawahLn"], rusak["pitaAtasLn"] = (
        blok["pitaAtasLn"], blok["pitaBawahLn"])
    out_rusak = []
    sc._validasi_pita_hrv(out_rusak, {"pitaHrv": rusak})
    checks.append({
        "label": "(b) validator aditif: blok live lulus, pita "
                 "terbalik ditolak",
        "expected": "0 pelanggaran live; >= 1 pelanggaran rusak",
        "actual": f"live {len(out_ok)}; rusak {len(out_rusak)}",
        "ok": not out_ok and len(out_rusak) >= 1})
    # (c) fixture tepi: basis data temp tipis.
    import tempfile
    tmp = Path(tempfile.mkdtemp(prefix="t119-"))
    try:
        c2 = sqlite3.connect(str(tmp / "tipis.db"))
        c2.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                   " hrv_last_night REAL)")
        # Hanya 2 malam valid pada jendela gulir, baseline penuh:
        # tetap "belum cukup" dari sisi gulir.
        for i in range(28):
            d = tgt - timedelta(days=7 + i)
            c2.execute("INSERT INTO daily VALUES (?, ?)",
                       (d.isoformat(), 80.0))
        c2.execute("INSERT INTO daily VALUES (?, ?)",
                   (tgt.isoformat(), 90.0))
        c2.execute("INSERT INTO daily VALUES (?, ?)",
                   ((tgt - timedelta(days=1)).isoformat(), 85.0))
        c2.commit()
        tipis = ph.compute_block(c2, {}, target)
        # Baseline tipis: gulir penuh, baseline hanya 5 malam.
        c3 = sqlite3.connect(str(tmp / "tipis2.db"))
        c3.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                   " hrv_last_night REAL)")
        for i in range(7):
            d = tgt - timedelta(days=i)
            c3.execute("INSERT INTO daily VALUES (?, ?)",
                       (d.isoformat(), 80.0))
        for i in range(5):
            d = tgt - timedelta(days=7 + i)
            c3.execute("INSERT INTO daily VALUES (?, ?)",
                       (d.isoformat(), 82.0))
        c3.commit()
        tipis2 = ph.compute_block(c3, {}, target)
        angka = ("lnRmssd7Hari", "cv7HariPersen", "pitaBawahLn",
                 "pitaAtasLn", "posisi")
        jujur = all(
            b.get("statusData") == "belum cukup" and b.get("alasan")
            and all(b.get(k) is None for k in angka)
            for b in (tipis, tipis2))
        checks.append({
            "label": "(c) fixture data tipis -> 'belum cukup' "
                     "jujur (gulir tipis + baseline tipis)",
            "expected": "kedua fixture belum cukup, angka None, "
                        "alasan terisi",
            "actual": (f"gulir-tipis: {tipis.get('statusData')} "
                       f"({tipis.get('alasan')}); baseline-tipis: "
                       f"{tipis2.get('statusData')} "
                       f"({tipis2.get('alasan')})"),
            "ok": jujur})
    finally:
        import shutil
        shutil.rmtree(tmp, ignore_errors=True)
    return _result("T119", "Pita HRV pribadi: lnRMSSD gulir 7 "
                   "hari + pita SWC + CV cocok hitung-ulang + "
                   "fixture tipis jujur (SI-13, D141-G)",
                   "Perhitungan", checks, t)


def test_t120(conn):
    """T120 (SI-14, D141-G) — Penanda lonjakan sesi lari:
    (a) hitung-ulang independen dari tabel activities live cocok
    dengan penanda modul per sesi (himpunan tertandai identik);
    sesi ramp-up yang memang melewati rumusan (2026-10-08,
    2026-10-11, 2026-10-18) tertandai dan sesi biasa terbaru
    (2026-11-27) bersih; (b) fixture tepi di basis data temp:
    sesi pertama tanpa pembanding -> tidak tertandai dan dasar
    None; sesi <= +10% -> bersih; sesi > +10% -> tertandai
    dengan label deskriptif persis."""
    t = time.time()
    import kecerdasan_lari as kl
    checks = []
    cfg = {}
    try:
        import config_store as _cs
        cfg = _cs.read_config()
    except Exception:
        cfg = {}
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    blok = kl.compute_block(conn, cfg, target)
    # Hitung-ulang independen dari activities.
    rows = conn.execute(
        "SELECT substr(start_local, 1, 10), distance_meters"
        " FROM activities WHERE type IN ('running',"
        " 'trail_running') AND COALESCE(deleted_in_garmin, 0) = 0"
        " ORDER BY start_local").fetchall()
    harap = {}
    sebelum = []
    for dstr, jarak in rows:
        d = date.fromisoformat(dstr)
        pembanding = [j for (tp, j) in sebelum
                      if j and 0 <= (d - tp).days <= 30]
        harap[dstr] = bool(pembanding and jarak
                           and jarak > max(pembanding) * 1.10)
        sebelum.append((d, jarak))
    modul = {s["tanggal"]: bool(
        (s.get("lonjakanSesi") or {}).get("terdeteksi"))
        for s in blok["sesiLari"]}
    sama = modul == harap
    tertandai = sorted(d for d, v in modul.items() if v)
    checks.append({
        "label": "(a) penanda live identik hitung-ulang "
                 "independen; sesi biasa terbaru bersih",
        "expected": "himpunan tertandai modul == hitung-ulang; "
                    "2026-11-27 tidak tertandai",
        "actual": (f"identik {sama}; tertandai {tertandai}; "
                   f"jumlah blok {blok.get('jumlahLonjakanSesi')}"),
        "ok": sama and modul.get("2026-11-27") is False
        and all(modul.get(d) is True for d in (
            "2026-10-08", "2026-10-11", "2026-10-18"))})
    # (b) fixture tepi.
    import tempfile
    tmp = Path(tempfile.mkdtemp(prefix="t120-"))
    try:
        c2 = sqlite3.connect(str(tmp / "lari.db"))
        c2.execute(
            "CREATE TABLE activities (id TEXT, type TEXT,"
            " start_local TEXT, distance_meters REAL,"
            " duration_seconds REAL, avg_hr REAL,"
            " avg_speed_mps REAL, deleted_in_garmin INTEGER)")
        c2.execute(
            "CREATE TABLE activity_series (activity_id TEXT,"
            " series_json TEXT)")
        sesi_fix = [
            ("a1", "2026-01-05 06:00:00", 5000.0),   # pertama
            ("a2", "2026-01-12 06:00:00", 5400.0),   # +8% bersih
            ("a3", "2026-01-19 06:00:00", 6000.0),   # >+10% tandai
            ("a4", "2026-03-01 06:00:00", 9000.0),   # jendela 30
            # hari kosong (pembanding terakhir 2026-01-19, 41 hari)
            ("a5", "2026-03-05 06:00:00", 9500.0),   # pembanding
            # a4 dalam 30 hari -> >+10% dari 9000? 9500 < 9900 bersih
        ]
        for aid, mulai, jarak in sesi_fix:
            c2.execute(
                "INSERT INTO activities VALUES (?, 'running',"
                " ?, ?, 1800.0, 140.0, 2.8, 0)",
                (aid, mulai, jarak))
        c2.commit()
        bf = kl.compute_block(c2, {}, "2026-03-05")
        per = {s["activityId"]: s["lonjakanSesi"]
               for s in bf["sesiLari"]}
        ok_fix = (
            per["a1"]["terdeteksi"] is False
            and per["a1"]["terpanjang30HariM"] is None
            and per["a2"]["terdeteksi"] is False
            and per["a3"]["terdeteksi"] is True
            and per["a3"]["label"] == kl.LABEL_LONJAKAN
            and per["a4"]["terdeteksi"] is False
            and per["a4"]["terpanjang30HariM"] is None
            and per["a5"]["terdeteksi"] is False)
        checks.append({
            "label": "(b) fixture: pertama tanpa dasar, +8% "
                     "bersih, >+10% tertandai, jendela 30 hari "
                     "kedaluwarsa jujur",
            "expected": "a1 bersih/None; a2 bersih; a3 tertandai "
                        "+ label persis; a4 bersih/None; a5 bersih",
            "actual": (f"a1 {per['a1']}; a2 "
                       f"{per['a2']['terdeteksi']}; a3 "
                       f"{per['a3']}; a4 {per['a4']}; a5 "
                       f"{per['a5']['terdeteksi']}"),
            "ok": ok_fix})
    finally:
        import shutil
        shutil.rmtree(tmp, ignore_errors=True)
    return _result("T120", "Penanda lonjakan sesi lari: >10% "
                   "dari terpanjang 30 hari cocok hitung-ulang + "
                   "fixture tepi jujur (SI-14, D141-G)",
                   "Perhitungan", checks, t)


def test_t121(conn):
    """T121 (SI-19, D142-G) — Kesiapan: batas tidur terhadap
    kebutuhan DASAR 8 jam + z terjepit -3..+3 + sebabZona:
    (a) live seluruh tanggal: setiap batas tidur aktif membuktikan
    tidur < 4,0 jam (bukan < separuh kebutuhan mengambang) dan
    sebaliknya; semua z komponen dalam -3..+3; sebabZona
    konsisten dengan batas/skor; (b) kasus dinamis dari data
    berjalan (D145-G, menggantikan titik beku hari verifikasi
    D142-G): kasus batas memotong diverifikasi terhadap tidur
    mentah daily (skor 33, sebab/label benar), kasus Merah
    tanpa batas ber-sebab skor_rendah, dan z terjepit
    dibandingkan ke z mentah hitung-ulang baselines; (c)
    kalibrasi beku kebutuhanTidurJam tetap 8."""
    t = time.time()
    import kesiapan as ks
    import config_store
    checks = []
    cfg = config_store.read_config()
    dates = [r[0] for r in conn.execute(
        "SELECT date FROM daily ORDER BY date")]
    tidur = {r[0]: (r[1] / 3600.0 if r[1] else None)
             for r in conn.execute(
                 "SELECT date, sleep_seconds FROM daily")}
    terbit = aktif = potong = 0
    zona = {}
    langgar_dasar = langgar_z = langgar_sebab = 0
    ambang_dasar = 0.5 * float(cfg["pribadi"]["kebutuhanTidurJam"])
    kasus_batas_tidur, kasus_batas_hrv = [], []
    kasus_rendah, kasus_z = [], []
    for d in dates:
        b = ks.compute_block(conn, cfg, d)
        if b.get("status") != "aktif" or b.get("skor") is None:
            continue
        terbit += 1
        zona[b["zona"]] = zona.get(b["zona"], 0) + 1
        komp = b.get("komponen") or {}
        bobot = b.get("bobotDipakai") or {}
        mentah = max(0.0, min(100.0, sum(
            bobot[k] * komp[k]["skor"] for k in bobot if k in komp)))
        bt = b.get("batasMaks") or {}
        if bt.get("aktif"):
            aktif += 1
            if mentah > 33.0:
                potong += 1
            if bt.get("jenis") == "tidur":
                ak = tidur.get(d)
                if ak is None or not (ak < 4.0):
                    langgar_dasar += 1
        # Arah balik pemicu (D145-G): tidur di bawah ambang
        # dasar WAJIB menyalakan batas jenis tidur.
        ak_tidur = tidur.get(d)
        if (ak_tidur is not None and ak_tidur < ambang_dasar
                and not (bt.get("aktif")
                         and bt.get("jenis") == "tidur")):
            langgar_dasar += 1
        for k, e in komp.items():
            if "z" in e and not (-3.0 <= e["z"] <= 3.0):
                langgar_z += 1
            if "zMentah" in e and "z" in e:
                if abs(e["zMentah"]) <= 3.0:
                    langgar_z += 1
        if b["zona"] == "Merah":
            harap = ("batas_tidur" if bt.get("aktif")
                     and bt.get("jenis") == "tidur"
                     and int(round(mentah)) >= 34 else
                     "batas_hrv" if bt.get("aktif")
                     and int(round(mentah)) >= 34 else
                     "skor_rendah")
            if b.get("sebabZona") != harap:
                langgar_sebab += 1
        # Kumpulkan kasus untuk (b) — dipilih dari data
        # berjalan, diverifikasi ulang di sana.
        memotong = bt.get("aktif") and int(round(mentah)) >= 34
        if memotong and bt.get("jenis") == "tidur":
            kasus_batas_tidur.append((d, b))
        elif memotong and bt.get("jenis") == "hrv":
            kasus_batas_hrv.append((d, b))
        if b["zona"] == "Merah" and not memotong:
            kasus_rendah.append((d, b))
        for k, e in komp.items():
            if "zMentah" in e:
                kasus_z.append((d, k, e["z"], e["zMentah"]))
    checks.append({
        "label": "(a) live: batas hanya terhadap dasar 4,0 jam; "
                 "z terjepit; sebabZona konsisten",
        "expected": "0 pelanggaran; terbit 47; terpotong <= 8 "
                    "(sebelum SI-19: 17)",
        "actual": (f"terbit {terbit}; aktif {aktif}; potong "
                   f"{potong}; zona {zona}; langgar dasar "
                   f"{langgar_dasar}, z {langgar_z}, sebab "
                   f"{langgar_sebab}"),
        "ok": langgar_dasar == 0 and langgar_z == 0
        and langgar_sebab == 0 and terbit >= 47 and potong <= 8})
    # (b) Kasus dinamis (D145-G; keputusan kontrak tes user
    # 2026-12-03 13:44): titik beku lama (1 Des 64; zMentah
    # -8,77) diganti kasus yang dipilih dari data berjalan
    # pada saat tes, dengan angka pembanding dihitung ulang
    # independen: tidur malam dari tabel daily mentah, z
    # mentah dari baselines.z_hitung_langsung (jalur acuan
    # yang sama dengan T126(c)).
    import baselines as _bl121
    salah_batas = []
    for d, b in kasus_batas_tidur:
        ak = tidur.get(d)
        if not (ak is not None and ak < ambang_dasar
                and b["skor"] == 33 and b["zona"] == "Merah"
                and b.get("sebabZona") == "batas_tidur"
                and b.get("labelSebabZona")
                == "Merah karena batas tidur"):
            salah_batas.append(d)
    salah_hrv = []
    for d, b in kasus_batas_hrv:
        zh = ((b.get("komponen") or {}).get("hrv")
              or {}).get("z")
        if not (b["skor"] == 33 and b["zona"] == "Merah"
                and b.get("sebabZona") == "batas_hrv"
                and b.get("labelSebabZona")
                == "Merah karena batas HRV jauh di bawah "
                   "normalmu"
                and zh is not None and zh <= -2.0):
            salah_hrv.append(d)
    salah_rendah = []
    for d, b in kasus_rendah:
        if not (b.get("sebabZona") == "skor_rendah"
                and b.get("labelSebabZona")
                == "Merah karena skor rendah"):
            salah_rendah.append(d)
    salah_z = []
    for d, k, z, zm in kasus_z:
        ref = _bl121.z_hitung_langsung(conn, cfg, d, k)
        if ref is None or abs(ref[3] - zm) > 0.02:
            salah_z.append(f"{d}/{k}:acuan")
            continue
        if z != round(max(-3.0, min(3.0, ref[3])), 2):
            salah_z.append(f"{d}/{k}:jepit")
    checks.append({
        "label": "(b) kasus dinamis terhitung ulang: batas "
                 "memotong -> skor 33 + sebab/label benar; "
                 "Merah tanpa batas -> skor_rendah; z "
                 "terjepit == acuan baselines",
        "expected": ">= 1 kasus batas tidur, >= 1 skor "
                    "rendah, >= 1 z terjepit; 0 salah",
        "actual": (f"batas tidur {len(kasus_batas_tidur)} "
                   f"kasus salah {salah_batas}; batas HRV "
                   f"{len(kasus_batas_hrv)} salah {salah_hrv}; "
                   f"skor rendah {len(kasus_rendah)} salah "
                   f"{salah_rendah}; z terjepit "
                   f"{len(kasus_z)} salah {salah_z}"),
        "ok": len(kasus_batas_tidur) >= 1 and not salah_batas
        and not salah_hrv and len(kasus_rendah) >= 1
        and not salah_rendah and len(kasus_z) >= 1
        and not salah_z})
    checks.append({
        "label": "(c) kalibrasi beku kebutuhanTidurJam tetap 8",
        "expected": "8",
        "actual": str(cfg["pribadi"]["kebutuhanTidurJam"]),
        "ok": float(cfg["pribadi"]["kebutuhanTidurJam"]) == 8.0})
    return _result("T121", "Kesiapan SI-19: batas dasar 8 jam + "
                   "z terjepit + sebabZona (D142-G)",
                   "Perhitungan", checks, t)


def test_t122(conn):
    """T122 (SI-16, D142-G) — Hutang tidur: defisit 7 malam
    TERUKUR menjadi angka depan F03: (a) nilai modul == hitung-
    ulang independen dari daily (7 malam terakhir berdata,
    defisit kotor vs kebutuhan dasar, tanpa bobot/luruh);
    hutangTeks diawali angka terukur; pita model kualitatif
    konsisten dengan rentangHutangJam; label kejujuran terbit;
    tidak ada kunci tanggal lunas; (b) jembatan dua model hutang
    (SI-22): F03 membawa jembatanModelHutang dan pelatihTidur
    membawa jembatan pada utang7Hari."""
    t = time.time()
    import wave1_features as w
    import pelatih_tidur as pt
    import config_store
    checks = []
    cfg = config_store.read_config()
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    blk = w.compute_block(conn, cfg, target)
    f03 = blk["f03HutangTidurPeluruhan"]
    rows = conn.execute(
        "SELECT date, sleep_seconds FROM daily WHERE "
        "sleep_seconds IS NOT NULL AND date <= ? ORDER BY date",
        (target,)).fetchall()
    keb = float(cfg["pribadi"]["kebutuhanTidurJam"])
    harap = round(sum(max(0.0, keb - s / 3600.0)
                      for _d, s in rows[-7:]), 2)
    pita_label = (f03.get("pitaModelKualitatif") or {}).get(
        "label")
    checks.append({
        "label": "(a) defisit terukur == hitung-ulang independen",
        "expected": f"{harap} jam; teks depan terukur; pita "
                    "model konsisten; tanpa tanggal lunas",
        "actual": (f"modul {f03.get('defisit7MalamTerukurJam')}; "
                   f"harap {harap}; teks "
                   f"{(f03.get('hutangTeks') or '')[:40]}...; "
                   f"pita {pita_label}"),
        "ok": abs((f03.get("defisit7MalamTerukurJam") or -1)
                  - harap) < 0.01
        and (f03.get("hutangTeks") or "").startswith(
            "Dalam 7 malam terakhir")
        and (f03.get("defisit7MalamTeks") or "").startswith(
            "Dalam 7 malam terakhir")
        and (f03.get("pitaModelKualitatif") or {}).get(
            "rentangJam") == f03.get("rentangHutangJam")
        and "1–2 malam" in (f03.get("labelKejujuran") or "")
        and not any("lunas" in k.lower() and "label" not in
                    k.lower() for k in f03
                    if k not in ("labelKejujuran", "catatan",
                                 "jembatanModelHutang",
                                 "hutangTeks",
                                 "defisit7MalamTeks"))})
    blk_pt = pt.compute_block(conn, cfg, target)
    checks.append({
        "label": "(b) jembatan dua model hutang dua arah",
        "expected": "F03.jembatanModelHutang menyebut Pelatih "
                    "Tidur; pelatihTidur.utang7Hari.jembatan "
                    "terisi",
        "actual": (f"F03 jembatan "
                   f"{'ada' if f03.get('jembatanModelHutang') else 'absen'}; "
                   f"pelatih jembatan "
                   f"{'ada' if (blk_pt.get('utang7Hari') or {}).get('jembatan') else 'absen'}"),
        "ok": "Pelatih Tidur" in (f03.get("jembatanModelHutang")
                                  or "")
        and bool((blk_pt.get("utang7Hari") or {}).get(
            "jembatan"))})
    return _result("T122", "Hutang tidur SI-16: defisit terukur "
                   "di depan + pita model kualitatif + jembatan "
                   "SI-22 (D142-G)", "Perhitungan", checks, t)
