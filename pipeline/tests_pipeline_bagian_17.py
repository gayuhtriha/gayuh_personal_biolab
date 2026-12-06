# Bagian 17 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t79(_conn):
    """T79 (Gelombang 5, D87-G) — Pemeriksa angka pasca-jawaban
    atas contoh kerja audit AI-04 (fixture tetap): (a) kalimat
    benar semua cocok & teks tidak berubah; (b) langkah 15.000
    dan Body Battery 80 tertangkap melenceng dan DIKOREKSI ke
    11.202 / 5; (c) tidur 1,4 cocok dari indeks ringkas dan
    kolesterol 210 DIBLOKIR 'belum tercatat' (rekam medis
    kosong); (d) klaim rekor yang melenceng diblokir, bukan
    dikoreksi; (e) angka tanpa acuan berlabel 'tidak dapat
    dipastikan dari data'; (f) jejak sumber ringkas 150-450
    byte; (g) deterministik."""
    t = time.time()
    import cek_angka as ca
    snap = _fx_snapshot_cek()
    checks = []
    c1 = ("Pada 1 Desember 2026, HRV semalam Anda 95 ms, detak "
          "jantung istirahat 47 bpm, dan tidur 4,45 jam dengan "
          "skor tidur 56.")
    h1 = ca.periksa_jawaban(c1, snap)
    checks.append({
        "label": "contoh 1 audit: 4 angka cocok, teks utuh",
        "expected": "4 cocok; teksFinal == teks asli",
        "actual": f"{h1['ringkasan']}; utuh "
                  f"{h1['teksFinal'] == c1}",
        "ok": h1["ringkasan"]["diperiksa"] == 4
        and h1["ringkasan"]["cocok"] == 4
        and h1["teksFinal"] == c1})
    c2 = ("Pada 1 Desember 2026, langkah Anda mencapai 15.000 "
          "langkah dan Body Battery terakhir Anda 80.")
    h2 = ca.periksa_jawaban(c2, snap)
    checks.append({
        "label": "contoh 2 audit: 15.000 & 80 melenceng, "
                 "dikoreksi ke 11.202 & 5",
        "expected": "2 dikoreksi; teksFinal memuat 11.202 dan 5",
        "actual": f"{h2['ringkasan']}; final: {h2['teksFinal']}",
        "ok": h2["ringkasan"]["dikoreksi"] == 2
        and "11.202" in h2["teksFinal"]
        and "15.000" not in h2["teksFinal"]
        and h2["teksFinal"].rstrip(".").endswith("5")})
    c3 = ("Tidur terpendek Anda adalah 1,4 jam pada 11 November "
          "2026, dan kolesterol total Anda 210 mg/dL.")
    h3 = ca.periksa_jawaban(c3, snap)
    v3 = {v["metrik"]: v for v in h3["vonis"]}
    checks.append({
        "label": "contoh 3 audit: tidur 1,4 cocok (indeks "
                 "ringkas); kolesterol diblokir 'belum tercatat'",
        "expected": "tidur cocok; lab diblokir; '210' hilang",
        "actual": (f"tidur {v3.get('tidur_jam', {}).get('vonis')}; "
                   f"lab {v3.get('lab:kolesterol', {}).get('tindakan')}; "
                   f"final: {h3['teksFinal']}"),
        "ok": v3.get("tidur_jam", {}).get("vonis") == "cocok"
        and v3.get("lab:kolesterol", {}).get("tindakan")
        == "diblokir"
        and "belum tercatat" in h3["teksFinal"]
        and "210" not in h3["teksFinal"]})
    c4 = "HRV tertinggi Anda 120 ms pada 1 Desember 2026."
    h4 = ca.periksa_jawaban(c4, snap)
    checks.append({
        "label": "klaim rekor melenceng: diblokir, bukan "
                 "dikoreksi diam-diam",
        "expected": "1 diblokir; '120' hilang dari teksFinal",
        "actual": f"{h4['ringkasan']}; final: {h4['teksFinal']}",
        "ok": h4["ringkasan"]["diblokir"] == 1
        and "120" not in h4["teksFinal"]})
    c5 = "Pada 5 Oktober 2026, langkah Anda 7.000."
    h5 = ca.periksa_jawaban(c5, snap)
    checks.append({
        "label": "angka tanpa acuan: berlabel 'tidak dapat "
                 "dipastikan dari data'",
        "expected": "1 tak tertelusur berlabel",
        "actual": f"{h5['ringkasan']}; final: {h5['teksFinal']}",
        "ok": h5["ringkasan"]["takTertelusur"] == 1
        and "tidak dapat dipastikan dari data" in h5["teksFinal"]})
    ukuran = len(h1["jejakJson"].encode("utf-8"))
    checks.append({
        "label": "jejak sumber ringkas (target audit "
                 "204-295 byte; batas longgar 150-450)",
        "expected": "150 <= byte <= 450; cek.n == 4",
        "actual": f"{ukuran} byte; cek {h1['jejak']['cek']}",
        "ok": 150 <= ukuran <= 450
        and h1["jejak"]["cek"]["n"] == 4
        and h1["jejak"]["pemeriksa"] == "cek-angka v4"})
    h1b = ca.periksa_jawaban(c1, snap)
    checks.append({
        "label": "deterministik: dua panggilan identik",
        "expected": "keluaran sama persis",
        "actual": "identik" if h1b == h1 else "BERBEDA",
        "ok": h1b == h1})
    return _result("T79", "Pemeriksa angka pasca-jawaban + "
                   "jejak sumber (D87-G)", "Perhitungan",
                   checks, t)


def test_t80(conn):
    """T80 (Gelombang 5, D85-G/D86-G) — Integrasi snapshot:
    payload memuat blok penghubungKejadian yang identik dengan
    hitung ulang dari DB run ini dan blok meta konteksChat di
    bawah anggaran; kontrak skema tidak melaporkan pelanggaran
    untuk kedua blok. Keadaan akhir SI-21 (D145-G): P5 absen
    dari himpunan uji (16 pola), entri pensiun + catatan
    metodis tercatat, W08 tetap terbit di polaWawasan."""
    t = time.time()
    import penghubung_kejadian as pk
    import schema_contract
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T80", "Integrasi snapshot Gelombang 5 "
                       "(D85-G/D86-G)", "Data", checks, t)
    blok = snap.get("penghubungKejadian") or {}
    ulang = pk.compute_block(conn)
    # Keadaan akhir SI-21 (D145-G; keputusan kontrak tes user
    # 2026-12-03 13:44): transisi pensiun P5 sudah tuntas —
    # shim delta D142-G dicabut. Yang diasertikan KEADAAN
    # AKHIR secara langsung: blok identik penuh tanpa
    # normalisasi, P5 absen dari himpunan uji, 16 pola diuji,
    # entri pensiun + catatan metodisnya tercatat, dan W08
    # (keluarga W) utuh tetap terbit.
    checks.append({
        "label": "blok penghubungKejadian payload == hitung "
                 "ulang DB (identitas penuh)",
        "expected": "identik persis, tanpa normalisasi delta",
        "actual": ("identik" if blok == ulang else
                   f"BERBEDA (payload {blok.get('jumlahTerbit')} "
                   f"vs ulang {ulang.get('jumlahTerbit')} terbit)"),
        "ok": blok == ulang
        and blok.get("jumlahTerbit") == len(blok.get("pola") or [])})
    hasil_p, _meta_p = pk.hitung_semua(conn)
    ids_diuji = {h.get("id") for h in hasil_p}
    entri_pensiun = pk.POLA_DIPENSIUNKAN.get("P5") or {}
    checks.append({
        "label": "keadaan akhir SI-21: P5 absen dari himpunan "
                 "uji; 16 pola diuji; entri pensiun tercatat",
        "expected": "P5 absen; diuji 16 (modul + blok); "
                    "POLA_DIPENSIUNKAN[P5] berisi judul + "
                    "catatanMetodis",
        "actual": (f"P5 teruji {'P5' in ids_diuji}; diuji "
                   f"{len(ids_diuji)}; blok jumlahDiuji "
                   f"{blok.get('jumlahDiuji')}; entri pensiun "
                   f"{sorted(pk.POLA_DIPENSIUNKAN)}; catatan "
                   f"{len(entri_pensiun.get('catatanMetodis') or '')} "
                   f"karakter"),
        "ok": "P5" not in ids_diuji
        and len(ids_diuji) == blok.get("jumlahDiuji")
        and ulang.get("jumlahDiuji") == len(ids_diuji)
        and bool(entri_pensiun.get("judul"))
        and bool(entri_pensiun.get("catatanMetodis"))})
    pw = snap.get("polaWawasan") or {}
    ids_w = {p.get("id") for p in pw.get("pola") or []}
    checks.append({
        "label": "W08 (keluarga W) utuh dan tetap terbit di "
                 "blok polaWawasan snapshot",
        "expected": "W08 ada di daftar pola terbit polaWawasan",
        "actual": f"polaWawasan terbit {sorted(ids_w)}",
        "ok": "W08" in ids_w})
    kc = snap.get("konteksChat") or {}
    checks.append({
        "label": "meta konteksChat: berkas + perkiraan di "
                 "bawah anggaran",
        "expected": "berkas chat_context.json; perkiraan < "
                    "anggaran",
        "actual": f"{kc}",
        "ok": kc.get("berkas") == "chat_context.json"
        and isinstance(kc.get("perkiraanToken"), int)
        and isinstance(kc.get("anggaranToken"), int)
        and kc["perkiraanToken"] < kc["anggaranToken"]})
    langgar = [v for v in schema_contract.validate_snapshot(snap)
               if "penghubungKejadian" in v or "konteksChat" in v]
    checks.append({
        "label": "kontrak skema: 0 pelanggaran untuk blok "
                 "Gelombang 5",
        "expected": "0",
        "actual": f"{langgar}",
        "ok": not langgar})
    return _result("T80", "Integrasi snapshot Gelombang 5 "
                   "(D85-G/D86-G)", "Data", checks, t)


def _fx_apo_conn():
    """Fixture DB mini untuk analisis_pasca_olahraga: 40 hari
    harian (1 malam ekstrem 2 jam di indeks 5, 1 malam kosong di
    indeks 7, 5 hari terakhir deviasi rhr/hrv), 5 aktivitas
    (3 lari pembanding, 1 jalan tanpa data, 1 lari di hari
    terakhir tanpa D+1), 1 jurnal sakit, 2 catatan lab parameter
    sama. Kolom daily mengikuti KOLOM_DAILY wave1 + sleep_score."""
    conn = sqlite3.connect(":memory:")
    conn.execute(
        "CREATE TABLE daily (date TEXT, resting_hr REAL,"
        " hrv_last_night REAL, respirasi_tidur REAL,"
        " respirasi_bangun REAL, steps REAL, sleep_seconds REAL,"
        " sleep_start_local TEXT, sleep_end_local TEXT,"
        " stress_avg REAL, bb_max REAL, bb_min REAL,"
        " bb_latest REAL, bb_charged REAL, bb_drained REAL,"
        " sleep_score REAL)")
    base = date(2026, 10, 1)
    for i in range(40):
        d = (base + timedelta(days=i)).isoformat()
        tidur = 5.0 * 3600
        if i == 5:
            tidur = 2.0 * 3600
        if i == 7:
            tidur = None
        conn.execute(
            "INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?,?,?,?,"
            "?,?,?,?)",
            (d, 65.0 if i >= 35 else 50.0,
             50.0 if i >= 35 else 80.0, 15.0, 15.0, 5000.0, tidur,
             None, None, 25.0, 70.0, 10.0, 40.0, 50.0, 60.0, 70.0))
    conn.execute(
        "CREATE TABLE activities (id INTEGER, name TEXT,"
        " type TEXT, start_local TEXT, distance_meters REAL,"
        " duration_seconds REAL, calories REAL, avg_hr REAL,"
        " max_hr REAL, avg_speed_mps REAL, elevation_gain REAL,"
        " elevation_loss REAL, deleted_in_garmin INTEGER)")
    for a in (
            (1, "Lari Pagi", "running", "2026-10-03 07:00:00",
             10000, 3600, 600, 140, 160, 2.78, 50, 40, 0),
            (2, "Lari Pagi", "running", "2026-10-10 07:00:00",
             9000, 3000, 520, 130, 155, 3.0, 30, 25, 0),
            (3, "Lari Panjang", "running", "2026-10-17 07:00:00",
             15000, 5400, 900, 150, 175, 2.78, 80, 70, 0),
            (4, "Jalan Santai", "walking", "2026-10-20 17:00:00",
             None, None, None, None, None, None, None, None, 0),
            (5, "Lari Sore", "running", "2026-11-09 17:00:00",
             8000, 2700, 450, 125, 150, 2.96, 20, 15, 0)):
        conn.execute(
            "INSERT INTO activities VALUES (?,?,?,?,?,?,?,?,?,"
            "?,?,?,?)", a)
    conn.execute(
        "CREATE TABLE life_events (id INTEGER, tanggal TEXT,"
        " tipe_event TEXT, label TEXT, nilai_angka REAL,"
        " catatan TEXT, kecualikan_baseline INTEGER, sumber TEXT,"
        " created_at TEXT)")
    conn.execute(
        "INSERT INTO life_events VALUES (1, '2026-10-11',"
        " 'sakit', 'Flu ringan', NULL, NULL, 0, 'manual',"
        " '2026-10-11T20:00:00+07:00')")
    conn.execute(
        "CREATE TABLE health_records (id INTEGER, tanggal TEXT,"
        " kategori TEXT, parameter TEXT, nilai_angka REAL,"
        " nilai_teks TEXT, satuan TEXT, rujukan_min REAL,"
        " rujukan_maks REAL, flag TEXT, catatan TEXT, sumber TEXT,"
        " created_at TEXT)")
    for r in (
            (1, "2026-10-05", "lab", "Kolesterol total", 180,
             None, "mg/dL", None, 200, None, None, "manual",
             "2026-10-05T10:00:00+07:00"),
            (2, "2026-11-01", "lab", "Kolesterol total", 195,
             None, "mg/dL", None, 200, None, None, "manual",
             "2026-11-01T10:00:00+07:00")):
        conn.execute(
            "INSERT INTO health_records VALUES (?,?,?,?,?,?,?,?,"
            "?,?,?,?,?)", r)
    conn.commit()
    return conn


_FX_APO_SNAP = {
    "asOf": "2026-11-09T21:00:00+07:00", "activities": [],
    "activityDetails": {},
    "layers": {"allTimeRecords": [
        {"label": "Langkah terbanyak sehari", "date": "2026-10-20",
         "value": 15000, "unit": "langkah"}]},
    "penghubungKejadian": {"pola": [
        {"id": "P3a", "kekuatan": -0.72, "jumlahPasangan": 60,
         "kutipan": "Ini pola yang berulang di datamu: sesudah "
                    "hari berolahraga berat, HRV malam berikutnya "
                    "lebih rendah (60 pasangan)."}]},
}

_FX_APO_CFG = {"pribadi": {"hrMaks": 195, "hrOutlierBatas": 200},
               "baseline": {}}


def test_t81(conn):
    """T81 (Agen ke-10, D89-G/D92-G) — Penanda analisis
    deterministik: target_baru hanya memuat data baru; jalan
    ulang tanpa data baru = target kosong; penanda monoton;
    berkas penanda konsisten bolak-balik (tulis -> muat)."""
    t = time.time()
    import analisis_pasca_olahraga as apo
    checks = []
    kini = {"versi": 1, "asOf": "2026-11-09T21:00:00+07:00",
            "aktivitasIds": [1, 2, 3],
            "hariTerpindaiSampai": "2026-11-09",
            "peristiwaKunci": ["jurnal:1", "pola:P3a"]}
    kosong = apo.penanda_kosong()
    t1 = apo.target_baru(kosong, kini)
    checks.append({
        "label": "siklus pertama: semua isi penanda = target baru",
        "expected": "3 aktivitas, 2 peristiwa, adaHariBaru True",
        "actual": f"{t1}",
        "ok": t1["aktivitasBaru"] == [1, 2, 3]
        and t1["peristiwaBaru"] == ["jurnal:1", "pola:P3a"]
        and t1["adaHariBaru"] is True})
    t2 = apo.target_baru(kini, kini)
    checks.append({
        "label": "jalan ulang tanpa data baru: target kosong "
                 "(tidak ada analisis duplikat)",
        "expected": "aktivitasBaru [], peristiwaBaru [], "
                    "adaHariBaru False",
        "actual": f"{t2}",
        "ok": t2["aktivitasBaru"] == []
        and t2["peristiwaBaru"] == []
        and t2["adaHariBaru"] is False})
    mundur = {"versi": 1, "asOf": None, "aktivitasIds": [1],
              "hariTerpindaiSampai": "2026-11-01",
              "peristiwaKunci": []}
    checks.append({
        "label": "penanda monoton: maju diterima, mundur ditolak",
        "expected": "monoton(kosong,kini) True; "
                    "monoton(kini,mundur) False",
        "actual": (f"{apo.penanda_monoton(kosong, kini)} / "
                   f"{apo.penanda_monoton(kini, mundur)}"),
        "ok": apo.penanda_monoton(kosong, kini) is True
        and apo.penanda_monoton(kini, mundur) is False})
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        path = f"{td}/penanda_analisis.json"
        apo.tulis_penanda(path, kini)
        muat = apo.muat_penanda(path)
        hilang = apo.muat_penanda(f"{td}/tidak-ada.json")
    checks.append({
        "label": "berkas penanda: tulis -> muat identik; berkas "
                 "hilang = penanda kosong",
        "expected": "muat == kini (3 id, 2 kunci); hilang kosong",
        "actual": f"muat {muat}; hilang {hilang}",
        "ok": muat["aktivitasIds"] == [1, 2, 3]
        and muat["peristiwaKunci"] == ["jurnal:1", "pola:P3a"]
        and muat["hariTerpindaiSampai"] == "2026-11-09"
        and hilang == apo.penanda_kosong()})
    return _result("T81", "Penanda analisis deterministik: "
                   "target hanya data baru, jalan ulang kosong, "
                   "monoton (D89-G/D92-G)", "Data", checks, t)


def test_t82(conn):
    """T82 (Agen ke-10, D92-G) — Fakta analisis pasca-olahraga
    pada fixture: beban & label intensitas terhitung tangan,
    perbandingan sejenis (pertama / rekor durasi), status
    lengkap / sebagian / belumCukup + alasannya."""
    t = time.time()
    import analisis_pasca_olahraga as apo
    checks = []
    fx = _fx_apo_conn()
    try:
        blok = apo.compute_block(fx, _FX_APO_SNAP, _FX_APO_CFG)
    finally:
        fx.close()
    per = blok["perAktivitas"]
    e3 = per["3"]
    # Beban id 3 = 90 mnt x 150/195 = 69,23; beban semua =
    # [43,08; 33,33; 69,23; 28,85] -> nilai tengah 38,21 ->
    # rasio 1,81 -> jauh lebih berat dari biasanya.
    checks.append({
        "label": "aktivitas 3: beban 69,2 + label intensitas "
                 "'jauh lebih berat dari biasanya'",
        "expected": "beban 69.2; label jauh lebih berat",
        "actual": (f"beban {e3['fakta']['ringkasan']['beban']}; "
                   f"label {e3['fakta']['intensitas']['labelSemua']}"),
        "ok": e3["fakta"]["ringkasan"]["beban"] == 69.2
        and e3["fakta"]["intensitas"]["labelSemua"]
        == "jauh lebih berat dari biasanya"})
    pb = e3["fakta"]["perbandinganSejenis"]
    checks.append({
        "label": "aktivitas 3: perbandingan sejenis (2 "
                 "sebelumnya, nilai tengah durasi 55, rekor durasi)",
        "expected": "jumlah 2; tengah 55.0; rekorDurasi True",
        "actual": f"{pb}",
        "ok": pb["jumlahSebelumnya"] == 2
        and pb["nilaiTengahDurasiMenit"] == 55.0
        and pb["rekorDurasi"] is True
        and pb["pertamaSejenis"] is False})
    e1 = per["1"]
    checks.append({
        "label": "aktivitas 1: pertama sejenis + status lengkap "
                 "(D+1 ada)",
        "expected": "pertamaSejenis True; status lengkap",
        "actual": (f"{e1['fakta']['perbandinganSejenis']}; "
                   f"status {e1['status']}"),
        "ok": e1["fakta"]["perbandinganSejenis"]["pertamaSejenis"]
        is True and e1["status"] == "lengkap"
        and e1["fakta"]["malamBerikut"]["tidurJam"] == 5.0})
    e4, e5 = per["4"], per["5"]
    checks.append({
        "label": "aktivitas 4 tanpa durasi/detak = belumCukup; "
                 "aktivitas 5 di hari terakhir = sebagian (malam "
                 "belum tercatat)",
        "expected": "belumCukup + alasan; sebagian + alasan malam",
        "actual": (f"4={e4['status']} {e4['alasanStatus']}; "
                   f"5={e5['status']} {e5['alasanStatus']}"),
        "ok": e4["status"] == "belumCukup"
        and e4["narasi"].startswith(
            "Data aktivitas ini belum cukup")
        and e5["status"] == "sebagian"
        and any("malam" in a for a in e5["alasanStatus"])})
    ring = blok["ringkasan"]
    checks.append({
        "label": "ringkasan blok konsisten: 5 aktivitas = "
                 "3 lengkap + 1 sebagian + 1 belumCukup",
        "expected": "{5, 3, 1, 1}",
        "actual": f"{ring}",
        "ok": ring == {"jumlahAktivitas": 5, "lengkap": 3,
                       "sebagian": 1, "belumCukup": 1}})
    return _result("T82", "Analisis pasca-olahraga: fakta, "
                   "intensitas, perbandingan sejenis, status "
                   "kecukupan (D92-G)", "Perhitungan", checks, t)


def test_t83(conn):
    """T83 (Agen ke-10, D90-G) — Taksonomi peristiwa pada
    fixture: jurnal baru (konteks hari), lab baru (selisih vs
    sebelumnya), rekor, deviasi aktif, tidur ekstrem (malam
    kosong TIDAK dihitung), pola; kunci stabil & dedup penanda."""
    t = time.time()
    import analisis_pasca_olahraga as apo
    checks = []
    fx = _fx_apo_conn()
    try:
        blok = apo.compute_block(fx, _FX_APO_SNAP, _FX_APO_CFG)
        blok2 = apo.compute_block(fx, _FX_APO_SNAP, _FX_APO_CFG)
    finally:
        fx.close()
    kunci = set(blok["penanda"]["peristiwaKunci"])
    wajib = {"jurnal:1", "lab:1", "lab:2",
             "rekor:Langkah terbanyak sehari:2026-10-20",
             "tidur-ekstrem:2026-10-06", "pola:P3a"}
    checks.append({
        "label": "kunci peristiwa wajib hadir (jurnal, 2 lab, "
                 "rekor, tidur ekstrem, pola)",
        "expected": f"{sorted(wajib)}",
        "actual": f"hilang: {sorted(wajib - kunci)}",
        "ok": wajib <= kunci})
    checks.append({
        "label": "malam kosong (2026-10-08) TIDAK menjadi "
                 "peristiwa tidur ekstrem; deviasi aktif >= 1 "
                 "hari terdeteksi",
        "expected": "tidur-ekstrem:2026-10-08 absen; deviasi "
                    ">= 1",
        "actual": (f"ekstrem-1008 "
                   f"{'tidur-ekstrem:2026-10-08' in kunci}; "
                   f"deviasi "
                   f"{blok['peristiwa']['perJenis'].get('deviasi-aktif', {}).get('jumlah')}"),
        "ok": "tidur-ekstrem:2026-10-08" not in kunci
        and blok["peristiwa"]["perJenis"].get(
            "deviasi-aktif", {}).get("jumlah", 0) >= 1})
    lab2 = next(e for slot in blok["peristiwa"]["perJenis"]
                .values() for e in slot["terbaru"]
                if e["kunci"] == "lab:2")
    jur = next(e for slot in blok["peristiwa"]["perJenis"]
               .values() for e in slot["terbaru"]
               if e["kunci"] == "jurnal:1")
    checks.append({
        "label": "lab:2 membawa selisih +15 vs catatan "
                 "sebelumnya; jurnal:1 membawa konteks hari itu",
        "expected": "selisih 15.0; hariItu.tidurJam 5.0",
        "actual": (f"lab2 {lab2['fakta']}; "
                   f"jurnal hariItu {jur['fakta']['hariItu']}"),
        "ok": lab2["fakta"]["selisih"] == 15.0
        and lab2["fakta"]["nilaiSebelumnya"] == 180
        and jur["fakta"]["hariItu"]["tidurJam"] == 5.0})
    t_up = apo.target_baru(blok["penanda"], blok2["penanda"])
    checks.append({
        "label": "dedup: hitung ulang identik (deterministik) "
                 "dan target terhadap penanda sendiri kosong",
        "expected": "blok == blok2; peristiwaBaru []",
        "actual": (f"identik {blok == blok2}; "
                   f"target {t_up['peristiwaBaru']}"),
        "ok": blok == blok2 and t_up["peristiwaBaru"] == []
        and t_up["aktivitasBaru"] == []})
    return _result("T83", "Taksonomi peristiwa: kunci stabil, "
                   "fakta konteks, dedup penanda (D90-G)",
                   "Perhitungan", checks, t)
