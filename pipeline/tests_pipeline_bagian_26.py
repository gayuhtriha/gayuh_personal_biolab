# Bagian 26 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t123(conn):
    """T123 (SI-22, D142-G) — TRIMP laporan satu sumber: lewat
    subprocess interpreter laporan: atl_ctl_tsb report_engine
    untuk 2026-12-02 == ATL/CTL/TSB blok bebanLatihan
    (beban_trimp) dalam toleransi pembulatan; dan report_engine
    tidak lagi mendefinisikan hitungan TRIMP-nya sendiri
    (trimp_sesi/peta_trimp_harian hilang dari sumber)."""
    t = time.time()
    import subprocess
    checks = []
    kode = (
        "import json, sqlite3, sys\n"
        "sys.path.insert(0, r'" + str(KODE_HOME) + "')\n"
        "import report_engine as re_\n"
        "import beban_trimp as bt\n"
        "con = re_.buka_db(r'" + str(GARMIN_HOME / "history.db")
        + "')\n"
        "from datetime import date\n"
        "b = re_.atl_ctl_tsb(con, date(2026, 12, 2), 195)\n"
        "cfg = json.loads(open(r'"
        + str(GARMIN_HOME / "config.json")
        + "').read())\n"
        "blk = bt.compute_block(con, cfg, '2026-12-02')\n"
        "print(json.dumps({'rATL': b['atl'], 'rCTL': b['ctl'],"
        " 'rTSB': b['tsb'], 'aATL': blk['atl'], 'aCTL': blk['ctl'],"
        " 'aTSB': blk['tsb']}))\n")
    try:
        proc = subprocess.run(
            [_python_engine_c(), "-c", kode],
            capture_output=True, text=True, timeout=300,
            cwd=str(KODE_HOME))
        out = json.loads(proc.stdout.strip().splitlines()[-1])
        cocok = all(abs(out[a] - out[b]) <= 0.06 for a, b in (
            ("rATL", "aATL"), ("rCTL", "aCTL"), ("rTSB", "aTSB")))
        checks.append({
            "label": "(a) ATL/CTL/TSB laporan == aplikasi "
                     "(satu sumber beban_trimp)",
            "expected": "selisih <= 0,06 pada 2026-12-02",
            "actual": (f"laporan {out['rATL']:.1f}/{out['rCTL']:.1f}"
                       f"/{out['rTSB']:.1f} vs aplikasi "
                       f"{out['aATL']}/{out['aCTL']}/{out['aTSB']}"),
            "ok": cocok})
    except Exception as e:
        checks.append({
            "label": "(a) ATL/CTL/TSB laporan == aplikasi",
            "expected": "subprocess laporan berjalan",
            "actual": f"gagal: {e}", "ok": False})
    src = _sumber_logis("report_engine.py")
    checks.append({
        "label": "(b) hitungan TRIMP lokal laporan dihapus "
                 "(satu sumber)",
        "expected": "def trimp_sesi & def peta_trimp_harian "
                    "absen; seri_trimp_kanonis hadir",
        "actual": (f"trimp_sesi "
                   f"{'ada' if 'def trimp_sesi' in src else 'absen'}; "
                   f"peta "
                   f"{'ada' if 'def peta_trimp_harian' in src else 'absen'}; "
                   f"kanonis "
                   f"{'ada' if 'def seri_trimp_kanonis' in src else 'absen'}"),
        "ok": "def trimp_sesi" not in src
        and "def peta_trimp_harian" not in src
        and "def seri_trimp_kanonis" in src})
    return _result("T123", "TRIMP laporan satu sumber "
                   "beban_trimp (SI-22, D142-G)", "Perhitungan",
                   checks, t)


def test_t124(conn):
    """T124 (SI-26, D142-G) — HR malam: (a) malam target live:
    median + minimum bergulir + nTitik == hitung-ulang independen
    dari hr_series; status konsisten dengan kecukupan baseline
    (13/28 malam valid pada data 2026-12-03 -> 'belum cukup'
    dengan malamTarget tetap terbit, posisi None); (b) gerbang
    pada salinan DB: seri dipangkas < 30 titik -> malam gugur;
    celah tengah > 30 menit -> malam gugur; (c) validator
    aditif menerima blok live dan menolak blok palsu dengan
    cakupan di bawah gerbang. D180-G: hari berjalan tanpa
    tidur utama -> (a)/(b)/(c) dinilai pada malam lengkap
    terakhir, hari berjalan dicatat kalibrasi (WARN)."""
    t = time.time()
    import statistics as _st
    from datetime import datetime as _dt
    import hr_malam as hm
    import schema_contract as sc
    import config_store
    checks = []
    cfg = config_store.read_config()
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    # D180-G: baris hari ini tanpa tidur utama -> (a)/(b)/(c)
    # dinilai pada malam lengkap terakhir dengan invarian yang
    # sama (dulu: jam mulai tidur kosong membuat tes ini crash
    # menjadi FAIL palsu); hari berjalannya diuji kejujuran
    # modulnya dan dicatat kalibrasi (WARN).
    kalibrasi_hb = _hari_berjalan_tanpa_tidur_utama(conn, target)
    blok_hb = (hm.compute_block(conn, cfg, target)
               if kalibrasi_hb else None)
    target_live = (_tanggal_lengkap_terakhir(conn, target)
                   if kalibrasi_hb else target) or target
    blok = hm.compute_block(conn, cfg, target_live)
    s, e = conn.execute(
        "SELECT sleep_start_local, sleep_end_local FROM daily "
        "WHERE date = ?", (target_live,)).fetchone()
    t0 = int(_dt.fromisoformat(s).timestamp() * 1000)
    t1 = int(_dt.fromisoformat(e).timestamp() * 1000)
    pts = conn.execute(
        "SELECT epoch_ms, bpm FROM hr_series WHERE epoch_ms "
        "BETWEEN ? AND ? ORDER BY epoch_ms", (t0, t1)).fetchall()
    bpms = [float(p[1]) for p in pts]
    med = _st.median(bpms)
    ming = min(sum(bpms[i:i + 3]) / 3
               for i in range(len(bpms) - 2))
    mt = blok.get("malamTarget") or {}
    base = blok.get("baseline") or {}
    konsisten_status = (
        (blok.get("statusData") == "cukup"
         and base.get("malamValid", 0) >= base.get("malamMinimum", 14)
         and blok.get("posisi") is not None)
        or (blok.get("statusData") == "belum cukup"
            and blok.get("posisi") is None
            and bool(blok.get("alasan"))))
    checks.append({
        "label": "(a) malam target == hitung-ulang; status "
                 "konsisten kecukupan baseline",
        "expected": f"median {med}; min gulir {round(ming, 1)}; "
                    "n sama; status konsisten",
        "actual": (f"median {mt.get('medianBpm')} vs {med}; min "
                   f"{mt.get('minimumBergulirBpm')} vs "
                   f"{round(ming, 1)}; n {mt.get('nTitik')} vs "
                   f"{len(pts)}; status {blok.get('statusData')} "
                   f"baseline {base.get('malamValid')}/"
                   f"{base.get('malamMinimum')}"),
        "ok": mt.get("medianBpm") == round(med, 1)
        and mt.get("minimumBergulirBpm") == round(ming, 1)
        and mt.get("nTitik") == len(pts) and konsisten_status})
    if kalibrasi_hb:
        checks.append({
            "label": "(a-kalibrasi) modul jujur untuk hari "
                     "berjalan: statusData 'belum cukup', "
                     "posisi None, alasan terisi, malam target "
                     "tanpa nilai median/minimum terbit",
            "expected": "belum cukup; posisi None; alasan ada; "
                        "median None",
            "actual": (f"status {blok_hb.get('statusData')}; "
                       f"posisi {blok_hb.get('posisi')}; "
                       f"alasan {bool(blok_hb.get('alasan'))}; "
                       "median "
                       f"{(blok_hb.get('malamTarget') or {}).get('medianBpm')}"),
            "ok": blok_hb.get("statusData") == "belum cukup"
            and blok_hb.get("posisi") is None
            and bool(blok_hb.get("alasan"))
            and (blok_hb.get("malamTarget") or {}).get(
                "medianBpm") is None})
        checks.append(_cek_kalibrasi_hari_berjalan(
            "T124 (a)", target,
            "jam mulai/selesai tidur utama hari ini masih "
            "kosong, jadi jendela tidur malam ini belum ada; "
            f"(a)/(b)/(c) dinilai pada malam lengkap "
            f"{target_live}"))
    # (b) gerbang pada salinan DB.
    import shutil
    import tempfile
    from pathlib import Path as _P
    with tempfile.TemporaryDirectory() as td:
        salinan = _P(td) / "history.db"
        shutil.copy(GARMIN_HOME / "history.db", salinan)
        c2 = sqlite3.connect(salinan)
        try:
            # WP-6 (D175-G): hr_series kini di series.db
            # pendamping — salin + lampirkan; penghapusan fixture
            # diarahkan ke tabel tulis pendamping (mekanika
            # fixture; ekspektasi tes tidak berubah).
            import series_store as _ss124
            _sdb124 = GARMIN_HOME / "series.db"
            if _sdb124.exists():
                shutil.copy(_sdb124, _P(td) / "series.db")
            _ss124.attach_series(c2, salinan)
            _t124 = _ss124.nama_tabel_tulis(c2, "hr_series")
            c2.execute(
                f"DELETE FROM {_t124} WHERE epoch_ms BETWEEN ? "
                f"AND ? AND rowid NOT IN (SELECT rowid FROM "
                f"{_t124} WHERE epoch_ms BETWEEN ? AND ? "
                "LIMIT 10)", (t0, t1, t0, t1))
            c2.commit()
            m_pangkas = hm._nilai_malam(c2, target_live)
            c2.close()
            shutil.copy(GARMIN_HOME / "history.db", salinan)
            shutil.copy(_sdb124, _P(td) / "series.db")
            c3 = sqlite3.connect(salinan)
            _ss124.attach_series(c3, salinan)
            _t124 = _ss124.nama_tabel_tulis(c3, "hr_series")
            tengah = (t0 + t1) // 2
            c3.execute(
                f"DELETE FROM {_t124} WHERE epoch_ms BETWEEN ? "
                "AND ?", (tengah - 1800000, tengah + 1800000))
            c3.commit()
            m_celah = hm._nilai_malam(c3, target_live)
            c3.close()
        except Exception:
            m_pangkas = m_celah = None
    checks.append({
        "label": "(b) gerbang cakupan: titik < 30 gugur; celah "
                 "> 30 menit gugur",
        "expected": "kedua malam lolos False",
        "actual": (f"pangkas lolos "
                   f"{(m_pangkas or {}).get('lolos')}; celah "
                   f"lolos {(m_celah or {}).get('lolos')}"),
        "ok": (m_pangkas or {}).get("lolos") is False
        and (m_celah or {}).get("lolos") is False})
    out_ok, out_palsu = [], []
    sc._validasi_hr_malam(out_ok, {"hrMalam": blok})
    import copy as _copy
    palsu = _copy.deepcopy(blok)
    if palsu.get("malamTarget"):
        palsu["malamTarget"]["cakupanPersen"] = 10.0
        sc._validasi_hr_malam(out_palsu, {"hrMalam": palsu})
    checks.append({
        "label": "(c) validator menerima blok live, menolak "
                 "cakupan palsu di bawah gerbang",
        "expected": "live 0 pelanggaran; palsu >= 1",
        "actual": f"live {len(out_ok)}; palsu {len(out_palsu)}",
        "ok": len(out_ok) == 0 and len(out_palsu) >= 1})
    return _hasil_kalibrasi_hari_berjalan(
        "T124", "HR malam SI-26: median/minimum seri "
        "per menit + gerbang cakupan (D142-G)",
        "Perhitungan", checks, t)


def test_t125(conn):
    """T125 (SI-27, D142-G) — Kerataan minggu: (a) nilai live ==
    hitung-ulang independen (mean/SD sampel TRIMP harian 7 hari
    dari beban_trimp); persentil pribadi dalam 0-100 dan riwayat
    >= 8; (b) syarat keras: serialisasi blok TIDAK memuat
    '6000'/'strain' dan tidak ada kunci ambang/threshold di
    kedalaman mana pun; validator menerima blok live."""
    t = time.time()
    import statistics as _st
    import beban_trimp as bt
    import kerataan_minggu as km
    import schema_contract as sc
    import config_store
    checks = []
    cfg = config_store.read_config()
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    blok = km.compute_block(conn, cfg, target)
    seri = bt.daily_trimp(conn, cfg)
    tgl = sorted(seri)
    i = tgl.index(target)
    vals = [seri[tgl[i - 6 + k]] for k in range(7)]
    mono = _st.mean(vals) / _st.stdev(vals)
    checks.append({
        "label": "(a) kerataan live == hitung-ulang independen",
        "expected": f"kerataan {round(mono, 2)}; persentil "
                    "0-100; riwayat >= 8",
        "actual": (f"modul {blok.get('kerataan')} vs "
                   f"{round(mono, 2)}; persentil "
                   f"{blok.get('persentilPribadi')}; riwayat "
                   f"{blok.get('nMingguRiwayat')}"),
        "ok": blok.get("statusData") == "cukup"
        and abs((blok.get("kerataan") or -1) - round(mono, 2))
        < 0.011
        and blok.get("persentilPribadi") is not None
        and 0 <= blok["persentilPribadi"] <= 100
        and (blok.get("nMingguRiwayat") or 0) >= 8})

    def _kunci(obj, kumpul):
        if isinstance(obj, dict):
            for k, v in obj.items():
                kumpul.append(str(k).lower())
                _kunci(v, kumpul)
        elif isinstance(obj, list):
            for v in obj:
                _kunci(v, kumpul)

    ks_ = []
    _kunci(blok, ks_)
    serial = json.dumps(blok, ensure_ascii=False)
    out_v = []
    sc._validasi_kerataan_minggu(out_v, {"kerataanMinggu": blok})
    checks.append({
        "label": "(b) tanpa ambang klasik: tak ada 6000/strain/"
                 "kunci ambang; validator menerima",
        "expected": "serial bersih; 0 pelanggaran",
        "actual": (f"6000 {'ada' if '6000' in serial else 'absen'}"
                   f"; strain "
                   f"{'ada' if 'strain' in serial.lower() else 'absen'}"
                   f"; kunci ambang "
                   f"{sum(1 for k in ks_ if 'ambang' in k or 'threshold' in k)}"
                   f"; pelanggaran {len(out_v)}"),
        "ok": "6000" not in serial
        and "strain" not in serial.lower()
        and not any("ambang" in k or "threshold" in k for k in ks_)
        and len(out_v) == 0})
    return _result("T125", "Kerataan minggu SI-27: monotony "
                   "pribadi tanpa ambang klasik (D142-G)",
                   "Perhitungan", checks, t)


def test_t126(conn):
    """T126 (SI-18, D142-G) — Validitas per metrik: (a) fixture
    baselines: hari PARSIAL+FINAL dengan tidur tercatat kini
    LOLOS untuk metrik malam (n HRV 20 -> 21) tetapi tetap
    tersaring untuk stres (n tetap 20); hari SEMENTARA dengan
    tidur tetap tersaring untuk semua (finalitas dipertahankan);
    (b) live target terakhir: hitungan lolos jendela 28 hari
    dibandingkan ke acuan yang dihitung ulang independen dari
    tabel mentah (aturan SI-18 ditulis ulang di tes, D145-G —
    menggantikan jumlah beku 25/20) dan ke n_valid hasil
    compute_and_store pada salinan DB — tiga arah sepakat;
    (c) kesetaraan jalur pada salinan DB: z dari
    z_hitung_langsung == z tersimpan compute_and_store untuk
    (2026-12-01, hrv) sesudah baris derived dihapus."""
    t = time.time()
    import baselines as bl
    checks = []
    fx = _fx_baseline_conn(_fx_window_rows(
        20, [60, 65, 70, 75, 80], extra=[
            {"date": "2026-02-21", "siang": "PARSIAL",
             "final": "FINAL", "hrv": 70, "rhr": 50,
             "sleep_s": 25200, "stres": 30},
            {"date": "2026-02-22", "siang": "STANDAR",
             "final": "SEMENTARA", "hrv": 70, "rhr": 50,
             "sleep_s": 25200, "stres": 30}]))
    try:
        bl.compute_and_store(fx, date(2026, 3, 1),
                             _fx_baseline_cfg())
        h = _derived_row(fx, "2026-03-01", "hrv")
        s = _derived_row(fx, "2026-03-01", "stres")
    finally:
        fx.close()
    checks.append({
        "label": "(a) fixture: PARSIAL+tidur lolos malam, "
                 "tersaring stres; SEMENTARA tersaring semua",
        "expected": "n HRV 21; n stres 20",
        "actual": (f"n HRV {(h or {}).get('n')}; n stres "
                   f"{(s or {}).get('n')}"),
        "ok": (h or {}).get("n") == 21
        and (s or {}).get("n") == 20})
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    tt = date.fromisoformat(target)
    siang = dict(conn.execute(
        "SELECT date, status_siang FROM completeness"))
    final = dict(conn.execute(
        "SELECT date, status FROM date_finality"))
    try:
        dikec = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events WHERE "
            "kecualikan_baseline = 1")}
    except Exception:
        dikec = set()
    malam = {r[0] for r in conn.execute(
        "SELECT date FROM daily WHERE sleep_seconds IS NOT NULL")}
    jendela = [(tt - timedelta(days=i)).isoformat()
               for i in range(28, 0, -1)]
    n_malam = sum(1 for d in jendela if bl.lolos_metrik(
        "hrv", d, siang, final, dikec, malam))
    n_stres = sum(1 for d in jendela if bl.lolos_metrik(
        "stres", d, siang, final, dikec, malam))
    # Acuan terhitung ulang independen (D145-G; keputusan
    # kontrak tes user 2026-12-03 13:44 — menggantikan jumlah
    # beku 25/20): aturan SI-18 ditulis ulang di sini dari
    # tabel mentah TANPA memanggil lolos_metrik — hari lolos
    # untuk satu metrik = FINAL + tidak dikecualikan baseline
    # + syarat metriknya (malam: tidur utama tercatat; stres:
    # siang PENUH/STANDAR) + nilai metrik hadir di daily
    # (definisi n_valid D32). Tiga arah wajib sepakat: acuan
    # ini == lolos_metrik (+ nilai hadir) == n_valid hasil
    # compute_and_store pada salinan DB.
    hadir = {
        "hrv": {r[0] for r in conn.execute(
            "SELECT date FROM daily WHERE hrv_last_night "
            "IS NOT NULL")},
        "stres": {r[0] for r in conn.execute(
            "SELECT date FROM daily WHERE stress_avg "
            "IS NOT NULL")}}

    def _ref(metric, d):
        if final.get(d) != "FINAL" or d in dikec:
            return False
        if metric == "hrv":
            return d in malam and d in hadir["hrv"]
        return (siang.get(d) in ("PENUH", "STANDAR")
                and d in hadir["stres"])

    ref_malam = sum(1 for d in jendela if _ref("hrv", d))
    ref_stres = sum(1 for d in jendela if _ref("stres", d))
    mod_malam = sum(1 for d in jendela if bl.lolos_metrik(
        "hrv", d, siang, final, dikec, malam)
        and d in hadir["hrv"])
    mod_stres = sum(1 for d in jendela if bl.lolos_metrik(
        "stres", d, siang, final, dikec, malam)
        and d in hadir["stres"])
    import shutil as _sh126
    import tempfile as _tf126
    from pathlib import Path as _P126
    import config_store as _cs126
    cfg126 = _cs126.read_config()
    with _tf126.TemporaryDirectory() as td:
        salinan = _P126(td) / "history.db"
        _sh126.copy(GARMIN_HOME / "history.db", salinan)
        c2 = sqlite3.connect(salinan)
        try:
            bl.compute_and_store(c2, tt, cfg126)
            simpan = {r[0]: r[1] for r in c2.execute(
                "SELECT metric, n_valid FROM derived_daily "
                "WHERE date = ?", (target,))}
        finally:
            c2.close()
    checks.append({
        "label": "(b) live: hari lolos jendela per metrik — "
                 "tiga arah sepakat (acuan independen == "
                 "lolos_metrik == n_valid tersimpan)",
        "expected": "ref == modul == tersimpan untuk hrv "
                    "dan stres; keduanya > 0",
        "actual": (f"hrv ref {ref_malam} / modul {mod_malam} "
                   f"/ tersimpan {simpan.get('hrv')}; stres "
                   f"ref {ref_stres} / modul {mod_stres} / "
                   f"tersimpan {simpan.get('stres')}; lolos "
                   f"tanpa nilai {n_malam}/{n_stres} dari 28"),
        "ok": ref_malam == mod_malam == simpan.get("hrv")
        and ref_stres == mod_stres == simpan.get("stres")
        and ref_malam > 0 and ref_stres > 0})
    import shutil
    import tempfile
    from pathlib import Path as _P
    import config_store
    cfg = config_store.read_config()
    with tempfile.TemporaryDirectory() as td:
        salinan = _P(td) / "history.db"
        shutil.copy(GARMIN_HOME / "history.db", salinan)
        c2 = sqlite3.connect(salinan)
        try:
            bl.compute_and_store(c2, date(2026, 12, 3), cfg)
            z_simpan = c2.execute(
                "SELECT z_score FROM derived_daily WHERE date = "
                "'2026-12-01' AND metric = 'hrv'").fetchone()[0]
            c2.execute(
                "DELETE FROM derived_daily WHERE date = "
                "'2026-12-01' AND metric = 'hrv'")
            c2.commit()
            hasil = bl.z_hitung_langsung(c2, cfg, "2026-12-01",
                                         "hrv")
        finally:
            c2.close()
    checks.append({
        "label": "(c) z jalur langsung == z tersimpan "
                 "(saringan SI-18 yang sama)",
        "expected": "selisih < 1e-6",
        "actual": (f"tersimpan {z_simpan}; langsung "
                   f"{hasil[3] if hasil else None}"),
        "ok": hasil is not None
        and abs(hasil[3] - z_simpan) < 1e-6})
    return _result("T126", "Validitas per metrik SI-18: malam "
                   "dari catatan tidur, stres dari cakupan siang "
                   "(D142-G)", "Perhitungan", checks, t)


def test_t127(conn):
    """T127 (SI-15, D142-G) — Keteraturan tidur: social jetlag
    F02: (a) selisih modul == hitung-ulang independen dari
    sleep_start/end live (toleransi 0,6 menit untuk presisi
    detik); jumlah malam per kelompok cocok; (b) larangan nama:
    tidak ada kunci blok F02 (rekursif) yang memuat 'sri' dan
    label socialJetlag tidak memuat 'SRI'."""
    t = time.time()
    from datetime import datetime as _dt
    import wave1_features as w
    import config_store
    checks = []
    cfg = config_store.read_config()
    target = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    blk = w.compute_block(conn, cfg, target)
    f02 = blk["f02KeteraturanTidur"]
    sj = f02.get("socialJetlag") or {}
    tt = date.fromisoformat(target)
    awal = (tt - timedelta(days=27)).isoformat()
    kerja, bebas = [], []
    for d, s, e in conn.execute(
            "SELECT date, sleep_start_local, sleep_end_local "
            "FROM daily WHERE sleep_start_local IS NOT NULL AND "
            "sleep_end_local IS NOT NULL AND date >= ? AND "
            "date <= ?", (awal, target)):
        dur = (_dt.fromisoformat(e)
               - _dt.fromisoformat(s)).total_seconds() / 60.0
        mulai = _dt.fromisoformat(s)
        tengah_hari = (mulai.hour * 60 + mulai.minute
                       + mulai.second / 60.0 + dur / 2.0) % 1440
        sumbu = (tengah_hari - 1080) % 1440
        (kerja if date.fromisoformat(d).weekday() < 5
         else bebas).append(sumbu)
    harap = round(abs(sum(bebas) / len(bebas)
                      - sum(kerja) / len(kerja)), 1)
    checks.append({
        "label": "(a) social jetlag == hitung-ulang independen",
        "expected": f"selisih {harap} menit; n {len(kerja)}/"
                    f"{len(bebas)}",
        "actual": (f"modul {sj.get('selisihMenit')}; n "
                   f"{sj.get('nHariKerja')}/{sj.get('nHariBebas')}"
                   f"; arah {sj.get('arah')}"),
        "ok": sj.get("selisihMenit") is not None
        and abs(sj["selisihMenit"] - harap) <= 0.6
        and sj.get("nHariKerja") == len(kerja)
        and sj.get("nHariBebas") == len(bebas)})

    def _kunci(obj, kumpul):
        if isinstance(obj, dict):
            for k, v in obj.items():
                kumpul.append(str(k))
                _kunci(v, kumpul)
        elif isinstance(obj, list):
            for v in obj:
                _kunci(v, kumpul)

    ks_ = []
    _kunci(f02, ks_)
    checks.append({
        "label": "(b) tidak ada kunci/label bernama SRI",
        "expected": "0 kunci memuat 'sri'; label jetlag bersih",
        "actual": (f"kunci sri "
                   f"{sum(1 for k in ks_ if 'sri' in k.lower())}; "
                   f"label {sj.get('label')}"),
        "ok": not any("sri" in k.lower() for k in ks_)
        and "SRI" not in (sj.get("label") or "")})
    return _result("T127", "Keteraturan tidur SI-15: social "
                   "jetlag cocok hitung-ulang, tanpa nama SRI "
                   "(D142-G)", "Perhitungan", checks, t)
