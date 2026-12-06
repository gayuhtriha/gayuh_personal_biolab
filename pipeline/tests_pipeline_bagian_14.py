# Bagian 14 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t58(conn):
    """T58 (Gelombang 2 Graph, D63-G..D66-G) — Blok
    wawasanAtAGlance utuh + kontrak: blok live lolos
    schema_contract aditif (0 pelanggaran); bukti FAIL: label
    skenario diubah, kata terlarang disisipkan, dan 6 item
    tampil semuanya ditolak kontrak."""
    t = time.time()
    import copy as _copy
    import insight_engine as ie
    import schema_contract
    checks = []
    snap_live, _g1 = _w2_live_snap(conn)
    blk = ie.compute_block(snap_live, {})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        s2 = _copy.deepcopy(payload)
        s2["fiturGelombang1"] = snap_live["fiturGelombang1"]
        s2["wawasanAtAGlance"] = blk
        viol = schema_contract.validate_snapshot(s2, mode="auto")
        checks.append({
            "label": "payload + blok wawasan lolos "
                     "schema_contract (aditif)",
            "expected": "0 pelanggaran",
            "actual": f"{len(viol)} pelanggaran"
                      + (": " + "; ".join(viol[:3]) if viol
                         else ""),
            "ok": not viol})
        sk = next((i for i in blk["item"]
                   if i["kategori"] == "skenario"), None)
        if sk is not None:
            bad = _copy.deepcopy(s2)
            for i in bad["wawasanAtAGlance"]["item"]:
                if i["kategori"] == "skenario":
                    i["label"] = "Ramalan hutang tidur"
            viol_b = schema_contract.validate_snapshot(
                bad, mode="auto")
            checks.append({
                "label": "bukti FAIL: label skenario diubah "
                         "ditolak kontrak",
                "expected": "pelanggaran label skenario",
                "actual": "; ".join(viol_b[:2])
                          or "tidak ada pelanggaran",
                "ok": any("label" in v and "skenario" in v
                          for v in viol_b)})
        bad2 = _copy.deepcopy(s2)
        bad2["wawasanAtAGlance"]["item"][0]["judul"] = \
            "Diagnosis tidur buruk"
        viol_c = schema_contract.validate_snapshot(bad2,
                                                   mode="auto")
        checks.append({
            "label": "bukti FAIL: kata terlarang pada judul "
                     "ditolak kontrak",
            "expected": "pelanggaran kata terlarang",
            "actual": "; ".join(viol_c[:2])
                      or "tidak ada pelanggaran",
            "ok": any("terlarang" in v for v in viol_c)})
        bad3 = _copy.deepcopy(s2)
        _maks3 = bad3["wawasanAtAGlance"].get("maksTampil") or 0
        _items3 = bad3["wawasanAtAGlance"]["item"]
        # D127-G: konstruksi bukti negatif tidak lagi bergantung
        # pada jumlah item live. Blok yang sah bisa berisi tepat
        # maksTampil item (kasus sinkron 3 Des dini hari: 5 item,
        # maks 5 — semua tampil TIDAK melanggar, dan validator
        # memang tidak menolaknya). Item tiruan ditambahkan sampai
        # jumlahnya melebihi maksTampil, lalu semua ditandai
        # tampil. Asersi TIDAK berubah: kontrak wajib menolak
        # dengan pelanggaran maksTampil (validator terbukti utuh:
        # 6 item tampil -> ditolak 'melebihi maksTampil 5 (D64-G)').
        while _items3 and len(_items3) <= _maks3:
            _items3.append(_copy.deepcopy(_items3[0]))
        for i in _items3:
            i["tampil"] = True
        viol_d = schema_contract.validate_snapshot(bad3,
                                                   mode="auto")
        checks.append({
            "label": "bukti FAIL: semua item tampil (> maks) "
                     "ditolak kontrak",
            "expected": "pelanggaran maksTampil",
            "actual": "; ".join(viol_d[:2])
                      or "tidak ada pelanggaran",
            "ok": any("maksTampil" in v for v in viol_d)})
    else:
        checks.append({
            "label": "payload snapshot ditemukan",
            "expected": "ditemukan", "actual": "tidak ada",
            "ok": False})
    return _result("T58", "Blok wawasanAtAGlance utuh + kontrak "
                   "aditif (D63-G..D66-G)", "Data", checks, t)


# ---------- Gelombang 3 Graph: Beban di luar olahraga ----------

def _fx_blo_db(hari):
    """Fixture Gelombang 3 (D68-G..D72-G) untuk ambient_strain_v2:
    DB temp berisi daily + hr_series + hr_unreadable + activities.
    `hari` = list dict {date, rhr, isi: [(hhmm_mulai, hhmm_selesai,
    bpm)], tak_terbaca: [hhmm]}. Mengembalikan path DB."""
    import ambient_strain_v2  # noqa: F401  (memastikan modul ada)
    tmp = tempfile.mkdtemp(prefix="fx_blo_")
    path = os.path.join(tmp, "history.db")
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY,"
                 " resting_hr INTEGER)")
    conn.execute("CREATE TABLE hr_series (date TEXT NOT NULL,"
                 " epoch_ms INTEGER NOT NULL, bpm INTEGER NOT NULL,"
                 " PRIMARY KEY (date, epoch_ms))")
    conn.execute("CREATE TABLE hr_unreadable (date TEXT NOT NULL,"
                 " epoch_ms INTEGER NOT NULL,"
                 " PRIMARY KEY (date, epoch_ms))")
    conn.execute("CREATE TABLE activities (name TEXT,"
                 " start_local TEXT, duration_seconds INTEGER,"
                 " deleted_in_garmin INTEGER DEFAULT 0)")

    def _ep(d, hhmm):
        hh, mm = int(hhmm[:2]), int(hhmm[3:5])
        dd = date.fromisoformat(d)
        return int(datetime(
            dd.year, dd.month, dd.day, hh, mm,
            tzinfo=ZoneInfo("Asia/Jakarta")).timestamp() * 1000)

    for h in hari:
        d = h["date"]
        conn.execute("INSERT INTO daily VALUES (?, ?)",
                     (d, h.get("rhr", 50)))
        for mulai, selesai, bpm in h.get("isi", []):
            ep = _ep(d, mulai)
            akhir = _ep(d, selesai)
            while ep < akhir:
                conn.execute(
                    "INSERT OR REPLACE INTO hr_series VALUES"
                    " (?, ?, ?)", (d, ep, bpm))
                ep += 120_000
        for hhmm in h.get("tak_terbaca", []):
            conn.execute(
                "INSERT OR REPLACE INTO hr_unreadable VALUES"
                " (?, ?)", (d, _ep(d, hhmm)))
    conn.commit()
    conn.close()
    return path


def _fx_blo_hari_normal(d, bpm=66):
    """Satu hari normal fixture: detak RHR+16 (50 -> 66) merata
    06:00-17:30, malam kosong (pola pakai user)."""
    return {"date": d, "rhr": 50,
            "isi": [("06:00", "11:00", bpm), ("11:00", "14:00", bpm),
                    ("14:00", "17:30", bpm)]}


def _fx_blo_20_normal():
    base = date(2026, 1, 5)
    return [_fx_blo_hari_normal(
        (base + timedelta(days=i)).isoformat()) for i in range(20)]


def test_t59(_conn):
    """T59 (Gelombang 3 Graph, D69-G) — Bagian hari yang hanya
    teramati sebagian kecil (30%) TIDAK diberi warna: statusnya
    'tidak_diketahui' dan tidak masuk kelompok warna mana pun
    (penjaga Penyebab 4 riset: tidak ada lagi penilaian mutlak
    dari data sedikit)."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    target = _fx_blo_hari_normal("2026-01-26")
    target["isi"] = [("06:00", "11:00", 66), ("11:00", "11:54", 66),
                     ("14:00", "17:30", 66)]
    hari.append(target)
    hasil = v2.hitung_semua(_fx_blo_db(hari), {})["hari"]
    siang = hasil["2026-01-26"]["blok"]["siang"]
    checks.append({
        "label": "bagian Siang teramati 30%: status tidak_diketahui",
        "expected": "tidak_diketahui, cakupan 0.3",
        "actual": f"{siang['status']}, cakupan {siang['cakupan']}",
        "ok": siang["status"] == "tidak_diketahui"
        and siang["cakupan"] == 0.3})
    checks.append({
        "label": "bagian lain hari yang sama tetap dinilai normal",
        "expected": "pagi terukur (ringan/sedang/berat)",
        "actual": hasil["2026-01-26"]["blok"]["pagi"]["status"],
        "ok": hasil["2026-01-26"]["blok"]["pagi"]["status"]
        in ("ringan", "sedang", "berat")})
    return _result("T59", "Beban luar olahraga: bagian teramati "
                   "30% = tidak diketahui, tanpa warna (D69-G)",
                   "Perhitungan", checks, t)


def test_t60(_conn):
    """T60 (Gelombang 3 Graph, D69-G) — Klaim 'kemungkinan tidak
    dipakai' hanya dari aturan majemuk ketat: malam kosong total
    (teramati 0, rentang kosong 300 menit, nol tanda jam menyala)
    -> klaim muncul; SATU tanda 'jam menyala tapi tak terbaca'
    saja -> klaim gugur menjadi tidak_diketahui."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    hari.append(_fx_blo_hari_normal("2026-01-26"))
    b = _fx_blo_hari_normal("2026-01-27")
    b["tak_terbaca"] = ["19:00"]
    hari.append(b)
    hasil = v2.hitung_semua(_fx_blo_db(hari), {})["hari"]
    ma = hasil["2026-01-26"]["blok"]["malam"]
    mb = hasil["2026-01-27"]["blok"]["malam"]
    checks.append({
        "label": "malam kosong total tanpa tanda jam menyala: "
                 "kemungkinan_tidak_dipakai",
        "expected": "kemungkinan_tidak_dipakai",
        "actual": ma["status"],
        "ok": ma["status"] == "kemungkinan_tidak_dipakai"
        and ma["menitTakTerbaca"] == 0})
    checks.append({
        "label": "satu tanda jam menyala (19:00): klaim gugur",
        "expected": "tidak_diketahui",
        "actual": mb["status"],
        "ok": mb["status"] == "tidak_diketahui"
        and mb["menitTakTerbaca"] == 2})
    return _result("T60", "Beban luar olahraga: aturan majemuk "
                   "kemungkinan tidak dipakai + penjaga tanda jam "
                   "menyala (D69-G)", "Perhitungan", checks, t)


def test_t61(_conn):
    """T61 (Gelombang 3 Graph, D69-G/D72-G) — Penjaga kambuh
    Penyebab 1-2 riset: hari normal buatan (detak siang umum
    RHR+16) TIDAK boleh merah/berat di Pagi; hari yang sungguh
    berat (RHR+60 merata di Pagi) tetap terbaca berat — warna
    relatif terhadap kebiasaan sendiri bekerja dua arah."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    hari.append(_fx_blo_hari_normal("2026-01-26"))
    berat = _fx_blo_hari_normal("2026-01-27")
    berat["isi"] = [("06:00", "11:00", 110),
                    ("11:00", "14:00", 66), ("14:00", "17:30", 66)]
    hari.append(berat)
    hasil = v2.hitung_semua(_fx_blo_db(hari), {})["hari"]
    pagi_n = hasil["2026-01-26"]["blok"]["pagi"]
    pagi_b = hasil["2026-01-27"]["blok"]["pagi"]
    checks.append({
        "label": "hari normal: Pagi ringan (bukan sedang/berat)",
        "expected": "ringan",
        "actual": pagi_n["status"],
        "ok": pagi_n["status"] == "ringan"})
    checks.append({
        "label": "hari sungguh berat: Pagi berat",
        "expected": "berat",
        "actual": pagi_b["status"],
        "ok": pagi_b["status"] == "berat"})
    return _result("T61", "Beban luar olahraga: penjaga kambuh "
                   "hari normal tidak merah + hari berat tetap "
                   "berat (D69-G)", "Perhitungan", checks, t)


def _t62_segar(stored_ms, published_ms):
    """Vonis kesegaran relatif (D125-G — keputusan E-15 user,
    2026-12-03): simpanan segar bila sampel terakhirnya mencapai
    sampel terakhir yang benar-benar diterbitkan Garmin untuk
    tanggal itu (bukti payload mentah tersimpan di raw store).
    Tertinggal dari terbitan = TIDAK segar: kasus #55 (simpanan
    berakhir 07:38 vs terbitan Garmin 16:48) wajib tetap gagal
    di sini; yang berhenti digagalkan hanyalah kegagalan palsu
    akibat jeda unggah Garmin sendiri (terbitan memang belum
    bergerak lebih jauh dari simpanan)."""
    return (stored_ms is not None and published_ms is not None
            and stored_ms >= published_ms)


def _t62_terbitan_terakhir(tanggal):
    """Epoch ms sampel non-null terakhir pada payload
    dailyHeartRate mentah paling baru untuk `tanggal` di raw
    store, atau None bila bukti terbitan tidak tersimpan."""
    idx = GARMIN_HOME / "raw" / "index.jsonl"
    if not idx.exists():
        return None
    kandidat = []
    try:
        for line in idx.read_text(encoding="utf-8").splitlines():
            try:
                e = json.loads(line)
            except Exception:
                continue
            if (e.get("endpoint")
                    == "/wellness-service/wellness/dailyHeartRate"
                    and (e.get("params") or {}).get("date") == tanggal
                    and e.get("file")):
                kandidat.append(e)
    except Exception:
        return None
    if not kandidat:
        return None
    kandidat.sort(key=lambda e: e.get("fetched_at") or "")
    berkas = GARMIN_HOME / "raw" / kandidat[-1]["file"]
    try:
        payload = json.loads(berkas.read_text(encoding="utf-8"))
    except Exception:
        return None
    terbit = None
    for ts, val in payload.get("heartRateValues") or []:
        if val is not None:
            terbit = ts if terbit is None else max(terbit, ts)
    return terbit


def test_t62(conn):
    """T62 (Gelombang 3 Graph, D68-G; bentuk kesegaran relatif
    D125-G) — Kesegaran & kelengkapan simpanan seri detak di DB
    live: SEMUA tanggal daily punya data detak sesudah isi ulang
    dari simpanan mentah; tanda 'jam menyala tapi tak terbaca'
    tersimpan (> 0); tanggal terakhir SEGAR relatif terhadap
    cakupan yang benar-benar diterbitkan Garmin untuk hari itu
    (sampel tersimpan mencapai sampel terbitan terakhir pada
    payload mentah terbaru) — bukan terhadap ekspektasi hari
    penuh. Bila bukti terbitan tidak tersimpan, aturan lama
    berlaku (sampel s/d >= 17:30 ATAU Sore tidak_diketahui).
    Fixture rekonstruksi #55 mengunci giginya: simpanan yang
    tertinggal dari terbitan tetap TIDAK segar. D180-G: bila
    tanggal terakhir adalah hari ini yang tidur utamanya belum
    terekam, kelengkapan/kesegaran dinilai s/d hari lengkap
    terakhir dan hari berjalan dicatat kalibrasi (WARN)."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    last = conn.execute("SELECT MAX(date) FROM daily").fetchone()[0]
    # D180-G: baris hari ini tanpa tidur utama -> kelengkapan &
    # kesegaran dinilai pada tanggal lengkap terakhir (cakupan
    # hari lengkap utuh), hari berjalannya dicatat kalibrasi.
    kalibrasi_hb = _hari_berjalan_tanpa_tidur_utama(conn, last)
    lengkap = (_tanggal_lengkap_terakhir(conn, last)
               if kalibrasi_hb else None)
    target_segar = lengkap or last
    if kalibrasi_hb and lengkap:
        n_daily = conn.execute(
            "SELECT COUNT(*) FROM daily WHERE date <= ?",
            (lengkap,)).fetchone()[0]
        n_hr = conn.execute(
            "SELECT COUNT(DISTINCT date) FROM ("
            " SELECT date FROM hr_series WHERE date <= ? UNION"
            " SELECT date FROM hr_unreadable WHERE date <= ?)",
            (lengkap, lengkap)).fetchone()[0]
    else:
        n_daily = conn.execute("SELECT COUNT(*) FROM daily"
                               ).fetchone()[0]
        n_hr = conn.execute(
            "SELECT COUNT(DISTINCT date) FROM ("
            " SELECT date FROM hr_series UNION"
            " SELECT date FROM hr_unreadable)").fetchone()[0]
    n_tanda = conn.execute("SELECT COUNT(*) FROM hr_unreadable"
                           ).fetchone()[0]
    checks.append({
        "label": "semua tanggal daily punya data detak tersimpan"
                 + (f" (cakupan hari lengkap s/d {lengkap}, "
                    "D180-G)" if kalibrasi_hb and lengkap else ""),
        "expected": f"{n_daily} tanggal",
        "actual": f"{n_hr} tanggal",
        "ok": n_hr == n_daily and n_daily >= 60})
    if kalibrasi_hb:
        checks.append(_cek_kalibrasi_hari_berjalan(
            "T62 live", last,
            "tidur utama hari ini belum terekam dan seri detak "
            f"hari ini belum terbentuk; kelengkapan di atas "
            f"dinilai s/d hari lengkap {target_segar}"))
    checks.append({
        "label": "tanda jam menyala tapi tak terbaca tersimpan",
        "expected": "> 0 tanda",
        "actual": f"{n_tanda} tanda",
        "ok": n_tanda > 0})
    mx = conn.execute(
        "SELECT MAX(epoch_ms) FROM hr_series WHERE date = ?",
        (target_segar,)).fetchone()[0]
    jam_akhir = None
    if mx:
        jam_akhir = datetime.fromtimestamp(
            mx / 1000, ZoneInfo("Asia/Jakarta")).strftime("%H:%M")
    terbit_ms = _t62_terbitan_terakhir(target_segar)
    if terbit_ms is not None:
        jam_terbit = datetime.fromtimestamp(
            terbit_ms / 1000,
            ZoneInfo("Asia/Jakarta")).strftime("%H:%M")
        checks.append({
            "label": "tanggal terakhir: simpanan mencapai sampel "
                     "terakhir yang diterbitkan Garmin (D125-G)"
                     + (f" (tanggal dinilai {target_segar}, "
                        "D180-G)" if kalibrasi_hb else ""),
            "expected": f"sampel tersimpan >= terbitan "
                        f"{jam_terbit}",
            "actual": f"sampel terakhir {jam_akhir}, terbitan "
                      f"Garmin s/d {jam_terbit}",
            "ok": _t62_segar(mx, terbit_ms)})
    else:
        sore_status = None
        try:
            import config_store as _cs
            hasil = v2.hitung_semua(
                str(GARMIN_HOME / "history.db"),
                _cs.read_config())["hari"]
            sore_status = hasil[target_segar]["blok"]["sore"]["status"]
        except Exception as e:
            sore_status = f"error: {e}"
        checks.append({
            "label": "tanggal terakhir: sampel s/d >= 17:30 atau "
                     "Sore tidak_diketahui (cadangan tanpa bukti "
                     "terbitan)"
                     + (f" (tanggal dinilai {target_segar}, "
                        "D180-G)" if kalibrasi_hb else ""),
            "expected": ">= 17:30 atau tidak_diketahui",
            "actual": f"sampel terakhir {jam_akhir}, Sore "
                      f"{sore_status}",
            "ok": (jam_akhir is not None and jam_akhir >= "17:30")
            or sore_status == "tidak_diketahui"})
    _tz = ZoneInfo("Asia/Jakarta")

    def _ms(hhmm):
        h, m = map(int, hhmm.split(":"))
        return int(datetime(2026, 12, 2, h, m,
                            tzinfo=_tz).timestamp() * 1000)

    checks.append({
        "label": "fixture #55: simpanan 07:38 vs terbitan 16:48 "
                 "wajib TIDAK segar",
        "expected": "tidak segar",
        "actual": "segar" if _t62_segar(_ms("07:38"),
                                        _ms("16:48"))
                  else "tidak segar",
        "ok": not _t62_segar(_ms("07:38"), _ms("16:48"))})
    checks.append({
        "label": "fixture: simpanan = terbitan 16:48 segar; "
                 "simpanan kosong tidak segar",
        "expected": "segar / tidak segar",
        "actual": f"{_t62_segar(_ms('16:48'), _ms('16:48'))} / "
                  f"{_t62_segar(None, _ms('16:48'))}",
        "ok": _t62_segar(_ms("16:48"), _ms("16:48"))
        and not _t62_segar(None, _ms("16:48"))})
    return _hasil_kalibrasi_hari_berjalan(
        "T62", "Simpanan seri detak lengkap + segar "
        "relatif terhadap terbitan Garmin (D68-G, "
        "D125-G)", "Data", checks, t)


def test_t63(conn):
    """T63 (Gelombang 3 Graph, D69-G) — Penjaga sebaran warna:
    pada 28 tanggal terakhir DB live, dari bagian utama yang
    terukur, pangsa sedang+berat berada di antara 15% dan 60%
    (alarm bila sebaran rusak ke salah satu ujung seperti cara
    lama 75,5%); jumlah terukur cukup besar (anti-hampa)."""
    t = time.time()
    import ambient_strain_v2 as v2
    import config_store as _cs
    checks = []
    dates = [r[0] for r in conn.execute(
        "SELECT date FROM daily ORDER BY date DESC LIMIT 28")]
    hasil = v2.hitung_semua(str(GARMIN_HOME / "history.db"),
                            _cs.read_config())["hari"]
    terukur = sedang_berat = 0
    for d in dates:
        for bid in ("pagi", "siang", "sore"):
            st = hasil[d]["blok"][bid]["status"]
            if st in ("ringan", "sedang", "berat"):
                terukur += 1
                if st in ("sedang", "berat"):
                    sedang_berat += 1
    pangsa = (sedang_berat / terukur) if terukur else None
    checks.append({
        "label": "bagian terukur 28 hari terakhir cukup banyak",
        "expected": ">= 30 bagian",
        "actual": f"{terukur} bagian",
        "ok": terukur >= 30})
    checks.append({
        "label": "pangsa sedang+berat di antara 15% dan 60%",
        "expected": "15%-60%",
        "actual": (f"{pangsa * 100:.1f}%" if pangsa is not None
                   else "tidak ada"),
        "ok": pangsa is not None and 0.15 <= pangsa <= 0.60})
    return _result("T63", "Beban luar olahraga: penjaga sebaran "
                   "warna 28 hari 15-60% (D69-G)", "Data",
                   checks, t)


def test_t64(_conn):
    """T64 (Gelombang 3 Graph, D69-G) — Penjaga dugaan olahraga:
    lari 60 menit detak ±130 tanpa aktivitas tercatat terpisah
    sebagai dugaan (60 menit), TIDAK masuk beban biasa: beban
    Siang hari itu sama persis dengan beban dari menit valid
    sisanya saja."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    target = _fx_blo_hari_normal("2026-01-26")
    target["isi"] = [("06:00", "11:00", 66),
                     ("11:00", "12:00", 66),
                     ("12:00", "13:00", 130),
                     ("13:00", "14:00", 66),
                     ("14:00", "17:30", 66)]
    hari.append(target)
    hasil = v2.hitung_semua(_fx_blo_db(hari), {})["hari"]
    siang = hasil["2026-01-26"]["blok"]["siang"]
    beban_valid_saja = round(60 * 2 * (66 - 50) / (195 - 50), 1)
    checks.append({
        "label": "60 menit detak 130 terpisah sebagai dugaan "
                 "aktivitas",
        "expected": "60 menit dugaan, 120 menit valid",
        "actual": f"{siang['menitDugaanAktivitas']} menit dugaan,"
                  f" {siang['menitValid']} menit valid",
        "ok": siang["menitDugaanAktivitas"] == 60
        and siang["menitValid"] == 120})
    checks.append({
        "label": "beban Siang hanya dari menit valid (dugaan = 0)",
        "expected": f"{beban_valid_saja}",
        "actual": f"{siang['beban']}",
        "ok": abs(siang["beban"] - beban_valid_saja) < 0.15})
    return _result("T64", "Beban luar olahraga: penjaga dugaan "
                   "olahraga tak tercatat terpisah dari beban "
                   "(D69-G)", "Perhitungan", checks, t)
