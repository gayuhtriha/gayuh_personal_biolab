# Bagian 13 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t52(conn):
    """T52 (Gelombang 1 Graph, D58-G/D62-G) — Blok fiturGelombang1
    utuh + F05 Panel Mingguan: kelima sub-blok ada, versi 1,
    tanggalTerakhir == tanggal maks DB; rata-rata F05 (tidur, HRV)
    dan tren stres cocok hitung independen dari DB; blok lolos
    schema_contract aditif (0 pelanggaran)."""
    t = time.time()
    import copy as _copy
    import schema_contract
    import wave1_features as w
    checks = []
    cfg = json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))
    maks = conn.execute("SELECT MAX(date) FROM daily").fetchone()[0]
    blk = w.compute_block(conn, cfg, maks)
    checks.append({
        "label": "kelima sub-blok ada, versi 1, tanggalTerakhir "
                 "== tanggal maks DB",
        "expected": "f01..f05 lengkap, versi 1, "
                    f"tanggal {maks}",
        "actual": f"{sorted(k for k in blk if k.startswith('f0'))}"
                  f", versi {blk.get('versi')}, tanggal "
                  f"{blk.get('tanggalTerakhir')}",
        "ok": all(k in blk for k in (
            "f01DeviasiMultiSinyal", "f02KeteraturanTidur",
            "f03HutangTidurPeluruhan", "f04TransparansiBodyBattery",
            "f05PanelMingguan")) and blk["versi"] == 1
        and blk["tanggalTerakhir"] == maks})
    tgl = date.fromisoformat(maks)
    a7 = (tgl - timedelta(days=6)).isoformat()
    a14 = (tgl - timedelta(days=13)).isoformat()
    # SI-17 (D140-G): hari berjalan dikeluarkan dari hitung-ulang
    # independen juga (dari tabel completeness DB yang sama).
    try:
        berjalan_db = {r[0] for r in conn.execute(
            "SELECT date FROM completeness WHERE berjalan = 1")}
    except Exception:
        berjalan_db = set()

    def rata_saring(kolom, awal, akhir, pembagi=1.0):
        """Rata-rata dengan tanggal berjalan dikeluarkan (SI-17)."""
        vals = [r[1] / pembagi for r in conn.execute(
            f"SELECT date, {kolom} FROM daily WHERE date BETWEEN ?"
            f" AND ? AND {kolom} IS NOT NULL", (awal, akhir))
            if r[0] not in berjalan_db]
        return (round(sum(vals) / len(vals), 2), len(vals)) \
            if vals else (None, 0)

    def tengah_saring(kolom, awal, akhir, pembagi=1.0):
        import statistics as _st
        vals = [r[1] / pembagi for r in conn.execute(
            f"SELECT date, {kolom} FROM daily WHERE date BETWEEN ?"
            f" AND ? AND {kolom} IS NOT NULL", (awal, akhir))
            if r[0] not in berjalan_db]
        return round(_st.median(vals), 2) if vals else None

    tidur_exp, n_tidur = rata_saring("sleep_seconds", a7, maks, 3600.0)
    hrv_exp, n_hrv = rata_saring("hrv_last_night", a7, maks)
    s7, _ = rata_saring("stress_avg", a7, maks)
    s7s, _ = rata_saring("stress_avg", a14, (tgl - timedelta(days=7)
                                             ).isoformat())
    f05 = blk["f05PanelMingguan"]
    checks.append({
        "label": "F05 rata-rata tidur & HRV 7 hari (hari berjalan "
                 "tersaring, SI-17) == hitung independen DB",
        "expected": f"tidur {tidur_exp} (n {n_tidur}), hrv "
                    f"{hrv_exp} (n {n_hrv})",
        "actual": f"tidur {f05['tidurJam']['rataRata']} (n "
                  f"{f05['tidurJam']['n']}), hrv "
                  f"{f05['hrvMs']['rataRata']} (n {f05['hrvMs']['n']})",
        "ok": f05["tidurJam"]["rataRata"] == tidur_exp
        and f05["tidurJam"]["n"] == n_tidur
        and f05["hrvMs"]["rataRata"] == hrv_exp
        and f05["hrvMs"]["n"] == n_hrv})
    tidur_tgh = tengah_saring("sleep_seconds", a7, maks, 3600.0)
    hrv_tgh = tengah_saring("hrv_last_night", a7, maks)
    checks.append({
        "label": "F05 nilai tengah tidur & HRV 7 hari (SI-20) == "
                 "median independen DB",
        "expected": f"tidur {tidur_tgh}, hrv {hrv_tgh}",
        "actual": f"tidur {f05['tidurJam']['nilaiTengah']}, hrv "
                  f"{f05['hrvMs']['nilaiTengah']}",
        "ok": f05["tidurJam"]["nilaiTengah"] == tidur_tgh
        and f05["hrvMs"]["nilaiTengah"] == hrv_tgh})
    selisih_exp = (None if s7 is None or s7s is None
                   else round(s7 - s7s, 2))
    checks.append({
        "label": "F05 tren stres: rata-rata + selisih == hitung "
                 "independen DB",
        "expected": f"rata7 {s7}, sebelumnya {s7s}, selisih "
                    f"{selisih_exp}",
        "actual": f"rata7 {f05['stres']['rataRata7Hari']}, "
                  f"sebelumnya "
                  f"{f05['stres']['rataRata7HariSebelumnya']}, "
                  f"selisih {f05['stres']['selisih']}",
        "ok": f05["stres"]["rataRata7Hari"] == s7
        and f05["stres"]["rataRata7HariSebelumnya"] == s7s
        and f05["stres"]["selisih"] == selisih_exp})
    st7 = tengah_saring("stress_avg", a7, maks)
    st7s = tengah_saring("stress_avg", a14,
                         (tgl - timedelta(days=7)).isoformat())
    selisih_tgh = (None if st7 is None or st7s is None
                   else round(st7 - st7s, 2))
    checks.append({
        "label": "F05 tren stres nilai tengah + selisihnya "
                 "(SI-20) == median independen DB",
        "expected": f"tengah7 {st7}, sebelumnya {st7s}, selisih "
                    f"{selisih_tgh}",
        "actual": f"tengah7 {f05['stres']['nilaiTengah7Hari']}, "
                  f"sebelumnya "
                  f"{f05['stres']['nilaiTengah7HariSebelumnya']}, "
                  f"selisih {f05['stres']['selisihNilaiTengah']}",
        "ok": f05["stres"]["nilaiTengah7Hari"] == st7
        and f05["stres"]["nilaiTengah7HariSebelumnya"] == st7s
        and f05["stres"]["selisihNilaiTengah"] == selisih_tgh})
    payload, src = _snapshot_for_tests()
    if payload is not None:
        s2 = _copy.deepcopy(payload)
        s2["fiturGelombang1"] = blk
        viol = schema_contract.validate_snapshot(s2, mode="auto")
        checks.append({
            "label": "payload + blok Gelombang 1 lolos "
                     "schema_contract (aditif)",
            "expected": "0 pelanggaran",
            "actual": f"{len(viol)} pelanggaran"
                      + (": " + "; ".join(viol[:3]) if viol else ""),
            "ok": not viol})
    return _result("T52", "Blok fiturGelombang1 utuh + F05 Panel "
                   "Mingguan (D58-G/D62-G)", "Data", checks, t)


def _fx_wave2_snap():
    """Snapshot fixture mini untuk insight_engine (Gelombang 2):
    blok sumber ditulis tangan agar angka kunci dan skenario
    terhitung tangan. Paruh waktu F03 = 1 hari agar peluruhan
    mudah diverifikasi manual (faktor 0,5 per malam)."""
    return {
        "atAGlance": {"date": "2026-02-10"},
        "fiturGelombang1": {
            "versi": 1, "tanggalTerakhir": "2026-02-10",
            "f01DeviasiMultiSinyal": {
                "label": "Deviasi dari kebiasaan Anda",
                "tanggal": "2026-02-10", "aktif": False,
                "hariBerurutan": 0, "jumlahSinyalBuruk": 0,
                "sinyal": {
                    "rhr": {"label": "Detak jantung istirahat",
                            "menyimpangBuruk": False},
                    "hrv": {"label": "HRV semalam",
                            "menyimpangBuruk": False}},
                "kemarin": None, "riwayat7Hari": [],
                "catatan": "Penanda ini menunjukkan deviasi dari "
                           "kebiasaan personal Anda. Ini bukan "
                           "risiko penyakit, bukan probabilitas "
                           "infeksi, dan bukan diagnosis."},
            "f02KeteraturanTidur": {
                "jendelaHari": 28, "nValid": 10,
                "tanggalAkhir": "2026-02-10",
                "jamMulaiTidur": {"sdMenit": 40.0,
                                  "trenSd7Vs7Menit": {}},
                "jamBangun": {"sdMenit": 30.0,
                              "trenSd7Vs7Menit": {}},
                "titikTengahTidur": {
                    "sdMenit": 30.0,
                    "trenSd7Vs7Menit": {"sd7Terakhir": 25.0,
                                        "sd7Sebelumnya": 40.0,
                                        "selisihMenit": -15.0}},
                "catatan": "proksi"},
            "f03HutangTidurPeluruhan": {
                "tanggal": "2026-02-10", "hutangJam": 20.0,
                "defisitSemalamJam": 2.0, "kebutuhanTidurJam": 8,
                "paruhWaktuHari": 1, "riwayat7Hari": [],
                "catatan": "model saldo"},
            "f04TransparansiBodyBattery": {
                "tanggal": "2026-02-10",
                "bodyBattery": {
                    "nilai": {"maks": 90, "min": 10,
                              "terakhir": 40, "terisi": 50,
                              "terkuras": 60},
                    "komponenMentah": {"hrvMs": 70, "rhrBpm": 52,
                                       "stresRataRata": 30,
                                       "tidurJam": 6.0,
                                       "langkah": 5000},
                    "label": "label BB"},
                "stres": {"nilai": 30, "label": "label stres"}},
            "f05PanelMingguan": {
                "tanggalAkhir": "2026-02-10", "jendelaHari": 7,
                "tidurJam": {"rataRata": 5.0, "n": 7},
                "rhrBpm": {"rataRata": 52.0, "n": 7},
                "hrvMs": {"rataRata": 70.0, "n": 7},
                "respirasiTidur": {"rataRata": 15.0, "n": 7},
                "stres": {"rataRata7Hari": 30.0, "n": 7,
                          "rataRata7HariSebelumnya": 25.0,
                          "nSebelumnya": 7, "selisih": 5.0},
                "catatan": "panel"}},
        "baselines": {
            "target": "2026-02-10",
            "metrik": {"hrv": {"nilai": 70.0, "zScore": 0.5,
                               "rentangNormal": [60.0, 80.0],
                               "rentangTeks": "60–80 ms",
                               "n": 20}}}}


def _w2_item(blk, id_):
    return next((i for i in blk["item"] if i["id"] == id_), None)


def test_t53(_conn):
    """T53 (Gelombang 2 Graph, D64-G) — Item wawasan tidur:
    ambang tingkat dari kekurangan rata-rata 7 hari vs kebutuhan
    (kurang >= 2 jam prioritas; >= 1 perhatian; terpenuhi baik);
    angka kunci cocok blok asal F05/F03; n < 4 -> item tidak
    dibuat (jujur)."""
    t = time.time()
    import copy as _copy
    import insight_engine as ie
    checks = []
    blk = ie.compute_block(_fx_wave2_snap(), {})
    it = _w2_item(blk, "tidur-kurang")
    checks.append({
        "label": "fixture kurang 3,0 jam: tingkat prioritas + "
                 "angka kunci == blok asal",
        "expected": "prioritas, rata 5.0, kebutuhan 8, kurang 3.0,"
                    " n 7",
        "actual": (f"{it['tingkat'] if it else None}, "
                   f"{it['angkaKunci'] if it else None}"),
        "ok": it is not None and it["tingkat"] == "prioritas"
        and it["angkaKunci"] == {"rataTidur7HariJam": 5.0,
                                 "kebutuhanJam": 8,
                                 "kurangPerMalamJam": 3.0, "n": 7}
        and "f05PanelMingguan" in it["dasar"]})
    s2 = _fx_wave2_snap()
    s2["fiturGelombang1"]["f05PanelMingguan"]["tidurJam"] = \
        {"rataRata": 8.2, "n": 7}
    it2 = _w2_item(ie.compute_block(s2, {}), "tidur-kurang")
    checks.append({
        "label": "fixture tidur terpenuhi (8,2 >= 8): tingkat baik",
        "expected": "baik",
        "actual": it2["tingkat"] if it2 else None,
        "ok": it2 is not None and it2["tingkat"] == "baik"})
    s3 = _fx_wave2_snap()
    s3["fiturGelombang1"]["f05PanelMingguan"]["tidurJam"] = \
        {"rataRata": 5.0, "n": 3}
    it3 = _w2_item(ie.compute_block(s3, {}), "tidur-kurang")
    checks.append({
        "label": "fixture n=3 (< 4): item tidur TIDAK dibuat",
        "expected": "tidak ada item tidur-kurang",
        "actual": "ada" if it3 else "tidak ada",
        "ok": it3 is None})
    return _result("T53", "Wawasan tidur: ambang tingkat + angka "
                   "kunci blok asal (D64-G)", "Perhitungan",
                   checks, t)


def test_t54(_conn):
    """T54 (Gelombang 2 Graph, D65-G) — Skenario hutang tidur
    n+7: fixture terhitung tangan dengan paruh waktu 1 hari
    (saldo 20: skenario kebutuhan 8 jam -> 20 x 0,5^7 = 0,16;
    skenario pola 5 jam -> [13; 9,5; 7,75; 6,875; 6,4375;
    6,21875; 6,109375] = 6,11); ekivalensi rumus dengan F03
    (proyeksi dari saldo 0 == hutang_tidur_saldo seri yang sama
    = 5,95); lantai surplus 0; label persis 'Skenario hitungan,
    bukan ramalan' pada field label item."""
    t = time.time()
    import insight_engine as ie
    import wave1_features as w
    checks = []
    sk_a = ie.proyeksi_saldo(20.0, 8, 8, 1, 7)
    sk_b = ie.proyeksi_saldo(20.0, 5, 8, 1, 7)
    checks.append({
        "label": "fixture terhitung tangan: kebutuhan -> 0,16; "
                 "pola 5 jam -> 6,11",
        "expected": "0.16 dan 6.11",
        "actual": f"{sk_a} dan {sk_b}",
        "ok": sk_a == 0.16 and sk_b == 6.11})
    seri = [((date(2026, 2, 1) + timedelta(days=i)).isoformat(),
             5.0) for i in range(7)]
    saldo_f03, _ = w.hutang_tidur_saldo(seri, 8, 1)
    sk_0 = ie.proyeksi_saldo(0.0, 5, 8, 1, 7)
    checks.append({
        "label": "ekivalensi F03: proyeksi dari saldo 0 == "
                 "hutang_tidur_saldo seri sama (5,95)",
        "expected": "5.95 == 5.95",
        "actual": f"{sk_0} == {saldo_f03}",
        "ok": sk_0 == saldo_f03 == 5.95})
    sk_lantai = ie.proyeksi_saldo(1.0, 10, 8, 1, 7)
    checks.append({
        "label": "surplus besar: saldo berhenti di lantai 0 "
                 "(tidak negatif)",
        "expected": "0.0",
        "actual": str(sk_lantai),
        "ok": sk_lantai == 0.0})
    blk = ie.compute_block(_fx_wave2_snap(), {})
    it = _w2_item(blk, "skenario-hutang-7hari")
    checks.append({
        "label": "item skenario: angka kunci == fixture + label "
                 "persis D65-G",
        "expected": "saldo 20.0, kebutuhan 0.16, pola 6.11, "
                    "label 'Skenario hitungan, bukan ramalan'",
        "actual": (f"{it['angkaKunci'] if it else None}, label "
                   f"{it.get('label') if it else None}"),
        "ok": it is not None
        and it["angkaKunci"]["saldoSekarangJam"] == 20.0
        and it["angkaKunci"]["skenarioKebutuhanJam"] == 0.16
        and it["angkaKunci"]["skenarioPolaTerakhirJam"] == 6.11
        and it["angkaKunci"]["horizonHari"] == 7
        and it.get("label") == ie.LABEL_SKENARIO
        and ie.LABEL_SKENARIO in it["ringkasan"]})
    return _result("T54", "Skenario hutang tidur n+7: rumus F03 "
                   "+ label bukan ramalan (D65-G)",
                   "Perhitungan", checks, t)


def test_t55(_conn):
    """T55 (Gelombang 2 Graph, D64-G) — Urutan prioritas & batas
    tampil blok wawasan: item diurutkan skor aturan (prioritas
    lebih dulu), tepat maksTampil=5 ber-flag tampil, sisanya
    tampil=False tetapi tetap ada; setiap item punya dasar &
    angkaKunci; snapshot kosong -> 0 item (tidak ada karangan)."""
    t = time.time()
    import insight_engine as ie
    checks = []
    blk = ie.compute_block(_fx_wave2_snap(), {})
    tampil = [i for i in blk["item"] if i["tampil"]]
    checks.append({
        "label": "fixture 6 kelompok: jumlahItem 6, jumlahTampil "
                 "5, maksTampil 5",
        "expected": "6 item, 5 tampil",
        "actual": f"{blk['jumlahItem']} item, "
                  f"{blk['jumlahTampil']} tampil, maks "
                  f"{blk['maksTampil']}",
        "ok": blk["jumlahItem"] == 6 and blk["jumlahTampil"] == 5
        and blk["maksTampil"] == 5 and len(tampil) == 5})
    checks.append({
        "label": "urutan: item prioritas (tidur-kurang) pertama; "
                 "item tampil adalah 5 pertama daftar",
        "expected": "pertama tidur-kurang; tampil == item[:5]",
        "actual": f"pertama {blk['item'][0]['id']}",
        "ok": blk["item"][0]["id"] == "tidur-kurang"
        and [i["id"] for i in tampil]
        == [i["id"] for i in blk["item"][:5]]
        and blk["item"][-1]["tampil"] is False})
    checks.append({
        "label": "setiap item: dasar non-kosong, angkaKunci dict, "
                 "tingkat dikenal",
        "expected": "semua lengkap",
        "actual": ", ".join(
            f"{i['id']}:{i['tingkat']}" for i in blk["item"]),
        "ok": all(i["dasar"] and isinstance(i["angkaKunci"], dict)
                  and i["tingkat"] in ("baik", "perhatian",
                                       "prioritas",
                                       # Gelombang 4 (D78-G):
                                       # tingkat tengah resmi
                                       # ditambahkan user
                                       # 2026-12-02 — daftar
                                       # tingkat dikenal diperluas
                                       # mengikuti keputusan itu,
                                       # bukan dilonggarkan.
                                       "sedang dipantau")
                  for i in blk["item"])})
    blk0 = ie.compute_block({}, {})
    checks.append({
        "label": "snapshot kosong: 0 item (jujur, tanpa karangan)",
        "expected": "jumlahItem 0",
        "actual": str(blk0["jumlahItem"]),
        "ok": blk0["jumlahItem"] == 0 and blk0["item"] == []})
    return _result("T55", "Blok wawasan: urutan prioritas + "
                   "batas tampil 5 (D64-G)", "Perhitungan",
                   checks, t)


def test_t56(_conn):
    """T56 (Gelombang 2 Graph, D66-G) — Bahasa aman wawasan +
    aturan penyeimbang: tidak ada kata terlarang A7 pada
    judul/ringkasan/saran semua item fixture (disclaimer resmi
    F01 dikecualikan lewat teks_bersih); item deviasi aktif
    memakai label resmi F01 pada tingkat prioritas; HRV baik
    (z >= 1) dengan Body Battery terakhir 5 diturunkan menjadi
    perhatian oleh aturan penyeimbang, kontrol BB 40 tetap
    baik."""
    t = time.time()
    import copy as _copy
    import insight_engine as ie
    checks = []
    blk = ie.compute_block(_fx_wave2_snap(), {})
    langgar = []
    for it in blk["item"]:
        teks = ie.teks_bersih(" ".join(
            [it["judul"], it["ringkasan"], it["saran"]])).lower()
        for kata in ie.KATA_TERLARANG:
            if kata in teks:
                langgar.append(f"{it['id']}:{kata}")
    checks.append({
        "label": "fixture: 0 kata terlarang pada teks wawasan",
        "expected": "0 pelanggaran",
        "actual": ", ".join(langgar) or "0 pelanggaran",
        "ok": not langgar})
    s_aktif = _fx_wave2_snap()
    f01 = s_aktif["fiturGelombang1"]["f01DeviasiMultiSinyal"]
    f01["aktif"] = True
    f01["jumlahSinyalBuruk"] = 2
    f01["hariBerurutan"] = 2
    f01["sinyal"]["rhr"]["menyimpangBuruk"] = True
    f01["sinyal"]["hrv"]["menyimpangBuruk"] = True
    it_dev = _w2_item(ie.compute_block(s_aktif, {}),
                      "deviasi-kebiasaan")
    checks.append({
        "label": "deviasi aktif: judul == label resmi F01, "
                 "tingkat prioritas, catatan resmi ikut",
        "expected": "Deviasi dari kebiasaan Anda / prioritas",
        "actual": (f"{it_dev['judul']} / {it_dev['tingkat']}"
                   if it_dev else None),
        "ok": it_dev is not None
        and it_dev["judul"] == "Deviasi dari kebiasaan Anda"
        and it_dev["tingkat"] == "prioritas"
        and "bukan diagnosis" in it_dev["ringkasan"]})
    s_bb = _fx_wave2_snap()
    s_bb["baselines"]["metrik"]["hrv"]["zScore"] = 1.5
    s_bb["fiturGelombang1"]["f04TransparansiBodyBattery"][
        "bodyBattery"]["nilai"]["terakhir"] = 5
    it_bb = _w2_item(ie.compute_block(s_bb, {}), "pemulihan-hrv")
    s_ok = _fx_wave2_snap()
    s_ok["baselines"]["metrik"]["hrv"]["zScore"] = 1.5
    it_ok = _w2_item(ie.compute_block(s_ok, {}), "pemulihan-hrv")
    checks.append({
        "label": "penyeimbang: HRV z 1,5 + BB terakhir 5 -> "
                 "perhatian; kontrol BB 40 -> baik",
        "expected": "perhatian vs baik",
        "actual": (f"{it_bb['tingkat'] if it_bb else None} vs "
                   f"{it_ok['tingkat'] if it_ok else None}"),
        "ok": it_bb is not None and it_bb["tingkat"] == "perhatian"
        and it_ok is not None and it_ok["tingkat"] == "baik"})
    return _result("T56", "Bahasa aman wawasan + aturan "
                   "penyeimbang multi-sinyal (D66-G)", "Data",
                   checks, t)


def _w2_live_snap(conn):
    """Snapshot live untuk tes Gelombang 2: fiturGelombang1
    dihitung segar dari DB (wave1), baselines/atAGlance dari
    payload snapshot terbit."""
    import wave1_features as w
    cfg = json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))
    maks = conn.execute("SELECT MAX(date) FROM daily").fetchone()[0]
    g1 = w.compute_block(conn, cfg, maks)
    payload, _src = _snapshot_for_tests()
    payload = payload or {}
    return {"fiturGelombang1": g1,
            "baselines": payload.get("baselines"),
            "atAGlance": payload.get("atAGlance")}, g1


def test_t57(conn):
    """T57 (Gelombang 2 Graph, D64-G) — Konsistensi live blok
    wawasan: setiap item yang terbit dari data nyata membawa
    angka kunci yang sama persis dengan blok asalnya (tidur
    F05, saldo F03, nValid F02, selisih stres F05, HRV
    baselines); jumlah tampil <= 5."""
    t = time.time()
    import insight_engine as ie
    checks = []
    snap_live, g1 = _w2_live_snap(conn)
    blk = ie.compute_block(snap_live, {})
    f05, f03, f02 = g1["f05PanelMingguan"], \
        g1["f03HutangTidurPeluruhan"], g1["f02KeteraturanTidur"]
    pasangan = []
    # SI-20 (D140-G): sumber kanonis item F05 kini nilaiTengah
    # (median); ekspektasi mengikuti field asal yang baru — tujuan
    # tes (angka kunci == blok asal) tidak berubah.
    it = _w2_item(blk, "tidur-kurang")
    if it:
        pasangan.append(("tidur", it["angkaKunci"]
                         ["rataTidur7HariJam"]
                         == f05["tidurJam"]["nilaiTengah"]))
    it = _w2_item(blk, "skenario-hutang-7hari")
    if it:
        pasangan.append(("skenario", it["angkaKunci"]
                         ["saldoSekarangJam"] == f03["hutangJam"]
                         and it["angkaKunci"]["asumsiPolaJam"]
                         == f05["tidurJam"]["nilaiTengah"]))
    it = _w2_item(blk, "keteraturan-tidur")
    if it:
        pasangan.append(("keteraturan", it["angkaKunci"]
                         ["nValid"] == f02["nValid"]))
    it = _w2_item(blk, "stres-mingguan")
    if it:
        pasangan.append(("stres", it["angkaKunci"]["selisih"]
                         == f05["stres"]["selisihNilaiTengah"]
                         and it["angkaKunci"]["rataRata7Hari"]
                         == f05["stres"]["nilaiTengah7Hari"]))
    it = _w2_item(blk, "pemulihan-hrv")
    bl_hrv = ((snap_live.get("baselines") or {}).get("metrik")
              or {}).get("hrv") or {}
    if it and bl_hrv:
        pasangan.append(("pemulihan", it["angkaKunci"]["hrvMs"]
                         == bl_hrv.get("nilai")))
    checks.append({
        "label": "live: angka kunci tiap item == blok asalnya",
        "expected": "semua pasangan cocok",
        "actual": ", ".join(f"{k}={'cocok' if v else 'BEDA'}"
                            for k, v in pasangan)
                  or "tidak ada item",
        "ok": bool(pasangan) and all(v for _, v in pasangan)})
    checks.append({
        "label": "live: jumlah tampil <= 5 dan semua item "
                 "ber-dasar",
        "expected": "<= 5 tampil",
        "actual": f"{blk['jumlahTampil']} tampil dari "
                  f"{blk['jumlahItem']} item",
        "ok": blk["jumlahTampil"] <= 5
        and all(i["dasar"] for i in blk["item"])})
    return _result("T57", "Blok wawasan live: angka kunci == "
                   "blok asal (D64-G)", "Data", checks, t)
