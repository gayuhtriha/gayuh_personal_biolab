# Bagian 11 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t38(_conn):
    """T38 (eval grounding) — Kecukupan sampel statistik PER
    TOPIK (D48 + D50 Patch v0.10.1). Semantik lama (ketat
    7/14) DIPERTAHANKAN persis untuk topik 'medis' (deep-path);
    topik 'non_medis' — kini bawaan — longgar: kecenderungan
    boleh dibaca dari n >= 2 (MIN_HARI_NONMEDIS). Pemetaan
    dari tes lama: panggilan tanpa topik yang dulu menguji
    ambang ketat kini eksplisit topik='medis' dengan nilai
    harapan yang sama; matriks non-medis adalah tambahan."""
    t = time.time()
    import ai_guardrails as ag
    checks = []
    medis = (ag.status_sampel(5, "korelasi", "medis"),
             ag.status_sampel(13, "korelasi", "medis"),
             ag.status_sampel(14, "korelasi", "medis"),
             ag.status_sampel(6, "perbandingan", "medis"),
             ag.status_sampel(7, "perbandingan", "medis"),
             ag.cukup_sampel(7, "perbandingan", "medis"),
             ag.cukup_sampel(6, "perbandingan", "medis"))
    checks.append({
        "label": "TOPIK MEDIS (ketat D48): korelasi n=5 & 13 -> "
                 "insufficient_sample, n=14 -> ok; perbandingan "
                 "n=6 -> insufficient_sample, n=7 -> ok",
        "expected": "insufficient_sample/insufficient_sample/ok/"
                    "insufficient_sample/ok/True/False",
        "actual": "/".join(str(x) for x in medis),
        "ok": medis == ("insufficient_sample",
                        "insufficient_sample", "ok",
                        "insufficient_sample", "ok", True, False)})
    longgar = (ag.status_sampel(5, "korelasi", "non_medis"),
               ag.status_sampel(2, "korelasi", "non_medis"),
               ag.status_sampel(1, "korelasi", "non_medis"),
               ag.status_sampel(1, "perbandingan", "non_medis"),
               ag.status_sampel(2, "perbandingan", "non_medis"),
               ag.status_sampel(5, "korelasi"))
    checks.append({
        "label": "TOPIK NON-MEDIS (longgar D50, bawaan): "
                 "korelasi n=5 & 2 -> ok, n=1 -> "
                 "insufficient_sample; perbandingan n=1 -> "
                 "insufficient_sample, n=2 -> ok; tanpa topik "
                 "= non_medis (korelasi n=5 -> ok)",
        "expected": "ok/ok/insufficient_sample/"
                    "insufficient_sample/ok/ok",
        "actual": "/".join(str(x) for x in longgar),
        "ok": longgar == ("ok", "ok", "insufficient_sample",
                          "insufficient_sample", "ok", "ok")})
    tolak = 0
    for args in ((5, "korelasi", "aneh"), (5, "aneh")):
        try:
            ag.cukup_sampel(*args)
        except ValueError:
            tolak += 1
    checks.append({
        "label": "topik/jenis tak dikenal ditolak ValueError",
        "expected": "2x ValueError",
        "actual": f"{tolak}/2 ditolak",
        "ok": tolak == 2})
    return _result("T38", "Eval grounding: ambang kecukupan "
                   "sampel per topik — medis ketat, non-medis "
                   "longgar (D48/D50)", "Perhitungan", checks, t)


def test_t39(_conn):
    """T39 (eval grounding) — Perancu (D48): tanggal sakit yang
    dikecualikan dari baseline DIKELUARKAN dari daftar
    perbandingan dan tercatat; tanggal perjalanan & tenis_malam
    TETAP disertakan tetapi membawa catatan perancu."""
    t = time.time()
    import ai_guardrails as ag
    checks = []
    _tmp, conn = _fx_integrity_conn()
    conn.executemany(
        "INSERT INTO life_events (tanggal, tipe_event, label,"
        " kecualikan_baseline, sumber, created_at) VALUES"
        " (?, ?, ?, ?, 'tes', '2026-11-30T00:00:00+07:00')",
        [("2026-11-10", "sakit", "Flu", 1),
         ("2026-11-12", "perjalanan", "Dinas", 0),
         ("2026-11-13", "tenis_malam", "Tenis malam", 0)])
    conn.commit()
    bersih, sakit, catatan = ag.saring_perancu(
        conn, ["2026-11-10", "2026-11-11", "2026-11-12",
               "2026-11-13"])
    checks.append({
        "label": "sakit 10 Nov dikeluarkan + tercatat; 11/12/13 "
                 "Nov tetap; catatan perancu untuk perjalanan & "
                 "tenis_malam",
        "expected": "bersih 3 tanggal; sakit [2026-11-10]; "
                    "catatan 2 entri",
        "actual": (f"bersih {bersih}; sakit {sakit}; catatan "
                   f"{[(c['tanggal'], c['tipe']) for c in catatan]}"),
        "ok": bersih == ["2026-11-11", "2026-11-12", "2026-11-13"]
        and sakit == ["2026-11-10"]
        and {(c["tanggal"], c["tipe"]) for c in catatan} == {
            ("2026-11-12", "perjalanan"),
            ("2026-11-13", "tenis_malam")}})
    conn.close()
    return _result("T39", "Eval grounding: saringan perancu "
                   "sakit/perjalanan/tenis malam (D48)", "Data",
                   checks, t)


def test_t40(_conn):
    """T40 (eval grounding) — Ringkasan lintas bulan: blok
    monthlyAggregates top-level memuat >= 2 bulan kalender dan
    median tidur/stres/respirasi tiap bulan cocok dengan hitung
    independen dari history.db — konteks Lapis 1 AI tidak boleh
    menyimpang dari data (D47)."""
    t = time.time()
    import build_snapshot as bs
    import config_store
    checks = []
    blok = {m["month"]: m
            for m in bs.build_monthly_aggregates_block(
                config_store.read_config())}
    indep = _agregat_independen()
    cocok = len(blok) >= 2 and all(
        blok[m]["sleepMedian"] == indep[m]["sleepMedian"]
        and blok[m]["stressMedian"] == indep[m]["stressMedian"]
        and blok[m]["respirasiTidurMedian"]
        == indep[m]["respirasiTidurMedian"]
        and blok[m]["rhrMedian"] == indep[m]["rhrMedian"]
        for m in indep)
    checks.append({
        "label": ">= 2 bulan; median tidur/stres/respirasi/RHR "
                 "semua bulan == hitung independen",
        "expected": f"{len(indep)} bulan cocok",
        "actual": "; ".join(
            f"{m}: tidur {indep[m]['sleepMedian']}j, stres "
            f"{indep[m]['stressMedian']}, respirasi "
            f"{indep[m]['respirasiTidurMedian']}"
            for m in sorted(indep)),
        "ok": cocok})
    return _result("T40", "Eval grounding: ringkasan lintas "
                   "bulan monthlyAggregates (D47)", "Perhitungan",
                   checks, t)


def test_t41(_conn):
    """T41 (eval grounding) — health_records KOSONG: konteks
    menyatakan kosong + larangan mengarang angka lab aktif;
    blok aiGuardrails yang dibangun dari DB kosong-records
    menerbitkan healthRecordsKosong true dan peringatan anti-
    halusinasi (D48)."""
    t = time.time()
    import ai_guardrails as ag
    import build_snapshot as bs
    checks = []
    ctx = ag.konteks_health_records([])
    _tmp, conn = _fx_integrity_conn()
    blok = bs.build_ai_guardrails_block("2026-11-30", conn)
    checks.append({
        "label": "konteks records kosong: kosong true + teks "
                 "larangan mengarang lab persis konstanta D48",
        "expected": "kosong True; larangan == TEKS_LARANGAN_LAB",
        "actual": f"kosong {ctx['kosong']}; larangan "
                  f"{str(ctx['laranganMengarang'])[:40]}...",
        "ok": ctx["kosong"] is True
        and ctx["laranganMengarang"] == ag.TEKS_LARANGAN_LAB
        and ctx["jumlah"] == 0})
    checks.append({
        "label": "blok aiGuardrails DB kosong: healthRecordsKosong"
                 " true, jumlah 0, peringatan anti-halusinasi "
                 "terbit, aturan 7/14",
        "expected": "True; 0; peringatan memuat 'dilarang'; "
                    "{7, 14}",
        "actual": (f"{blok['healthRecordsKosong']}; "
                   f"{blok['jumlahHealthRecords']}; "
                   f"{blok['peringatanAktif']}; {blok['aturan']}"),
        "ok": blok["healthRecordsKosong"] is True
        and blok["jumlahHealthRecords"] == 0
        and any("dilarang" in p
                for p in blok["peringatanAktif"])
        and blok["aturan"] == {"minHariPerbandingan": 7,
                               "minHariKorelasi": 14}})
    conn.close()
    return _result("T41", "Eval grounding: records kosong -> "
                   "larangan mengarang lab aktif (D48)", "Data",
                   checks, t)


def test_t42(_conn):
    """T42 (eval grounding) — Alur konfirmasi health_records
    (D47): validator payload permohonan MENOLAK records kosong,
    konfirmasi hilang/false, dan record ber-flag tidak sah;
    payload sah terkonfirmasi diterima dan dibersihkan (flag
    turunan terisi). Space tidak boleh menulis tanpa konfirmasi
    eksplisit pengguna setelah pratinjau."""
    t = time.time()
    import health_records as hr
    checks = []

    def _tolak(payload):
        try:
            hr.validasi_payload_permohonan(payload)
            return False
        except ValueError:
            return True

    record_sah = {"tanggal": "2026-11-20", "kategori": "Lab",
                  "parameter": "LDL", "nilai_angka": 142,
                  "satuan": "mg/dL", "rujukan_min": 0,
                  "rujukan_maks": 130}
    ditolak = (
        _tolak({"records": [], "confirmed": True}),
        _tolak({"records": [record_sah]}),
        _tolak({"records": [record_sah], "confirmed": False}),
        _tolak({"records": [dict(record_sah, flag="aneh")],
                "confirmed": True}),
        _tolak({"records": [dict(record_sah,
                                 tanggal="2026-02-30")],
                "confirmed": True}),
        _tolak("bukan dict"))
    diterima = hr.validasi_payload_permohonan(
        {"records": [record_sah], "confirmed": True})
    checks.append({
        "label": "validator menolak: records kosong, tanpa "
                 "confirmed, confirmed false, flag tidak sah, "
                 "tanggal rusak, payload bukan dict",
        "expected": "6x ValueError",
        "actual": f"{sum(ditolak)}/6 ditolak",
        "ok": all(ditolak)})
    checks.append({
        "label": "payload sah terkonfirmasi diterima: 1 record "
                 "bersih dengan flag turunan 'tinggi' (142 > 130)",
        "expected": "1 record; flag tinggi",
        "actual": f"{len(diterima)} record; "
                  f"{diterima[0]['flag'] if diterima else '-'}",
        "ok": len(diterima) == 1
        and diterima[0]["flag"] == "tinggi"
        and diterima[0]["parameter"] == "LDL"})
    return _result("T42", "Eval grounding: alur konfirmasi "
                   "permohonan health_records (D47)", "Data",
                   checks, t)


def test_t43(_conn):
    """T43 (Patch v0.10.1, D50/D51) — Blok aiGuardrails memuat
    lima sub-blok konfigurasi persona/mode dengan nilai
    deterministik: persona natural, eksplorasi eksternal
    diizinkan, mode longgar non-medis (min 2 hari), deep-path
    medis (kata kunci memuat kolesterol & hba1c + 3 aturan
    ketat), dan mode Unhinged (suhu 0,9/0,45 + batas keras).
    Kunci D48 lama tetap utuh."""
    t = time.time()
    import ai_guardrails as ag
    import build_snapshot as bs
    checks = []
    _tmp, conn = _fx_integrity_conn()
    blok = bs.build_ai_guardrails_block("2026-11-30", conn)
    checks.append({
        "label": "persona {gaya natural_percakapan, prinsip == "
                 "TEKS_PERSONA_NATURAL} + eksplorasiEksternal "
                 "diizinkan True",
        "expected": "natural_percakapan; True",
        "actual": (f"{blok['persona']['gaya']}; "
                   f"{blok['eksplorasiEksternal']['diizinkan']}"),
        "ok": blok["persona"]["gaya"] == "natural_percakapan"
        and blok["persona"]["prinsip"] == ag.TEKS_PERSONA_NATURAL
        and blok["eksplorasiEksternal"]["diizinkan"] is True
        and blok["eksplorasiEksternal"]["prinsip"]
        == ag.TEKS_EKSPLORASI_EKSTERNAL})
    checks.append({
        "label": "modeLonggarNonMedis minHariKecenderungan 2 "
                 "dengan daftar berlakuUntuk D50",
        "expected": "2; memuat lari/tenis/ambient_strain/hrv",
        "actual": (f"{blok['modeLonggarNonMedis']['minHariKecenderungan']}"
                   f"; {blok['modeLonggarNonMedis']['berlakuUntuk']}"),
        "ok": blok["modeLonggarNonMedis"]["minHariKecenderungan"]
        == ag.MIN_HARI_NONMEDIS == 2
        and {"lari", "tenis", "ambient_strain", "hrv"}
        <= set(blok["modeLonggarNonMedis"]["berlakuUntuk"])})
    kk = blok["deepPathMedis"]["kataKunci"]
    checks.append({
        "label": "deepPathMedis: kataKunci == daftar modul "
                 "(memuat kolesterol & hba1c) + tepat 3 aturan "
                 "ketat, pertama == TEKS_LARANGAN_LAB",
        "expected": "daftar sama; 3 aturan",
        "actual": (f"{len(kk)} kata kunci; "
                   f"{len(blok['deepPathMedis']['aturanKetat'])} "
                   "aturan"),
        "ok": kk == ag.DAFTAR_KATA_KUNCI_MEDIS
        and "kolesterol" in kk and "hba1c" in kk
        and len(blok["deepPathMedis"]["aturanKetat"]) == 3
        and blok["deepPathMedis"]["aturanKetat"][0]
        == ag.TEKS_LARANGAN_LAB})
    mu = blok["modeUnhinged"]
    checks.append({
        "label": "modeUnhinged: personaFun & eksplorasi bebas "
                 "& longgar True; suhuDisarankan 0,9, suhuNormal "
                 "0,45; batasKeras == TEKS_BATAS_KERAS",
        "expected": "True/True/True; 0.9/0.45",
        "actual": (f"{mu['personaFun']}/"
                   f"{mu['eksplorasiEksternalBebas']}/"
                   f"{mu['longgarSampelNonMedis']}; "
                   f"{mu['suhuDisarankan']}/{mu['suhuNormal']}"),
        "ok": mu["personaFun"] is True
        and mu["eksplorasiEksternalBebas"] is True
        and mu["longgarSampelNonMedis"] is True
        and mu["suhuDisarankan"] == 0.9
        and mu["suhuNormal"] == 0.45
        and mu["batasKeras"] == ag.TEKS_BATAS_KERAS})
    checks.append({
        "label": "kunci D48 utuh: aturan {7, 14} + 6 kunci lama "
                 "tetap terbit bersama kunci baru",
        "expected": "{7, 14}; semua kunci lama ada",
        "actual": f"{blok['aturan']}",
        "ok": blok["aturan"] == {"minHariPerbandingan": 7,
                                 "minHariKorelasi": 14}
        and all(k in blok for k in (
            "tanggalSakitDikecualikan", "catatanPerancu",
            "healthRecordsKosong", "jumlahHealthRecords",
            "peringatanAktif"))})
    conn.close()
    return _result("T43", "Blok aiGuardrails v2: persona, "
                   "eksplorasi, longgar, deep-path, Unhinged "
                   "(D50/D51)", "Konfigurasi", checks, t)


def test_t44(_conn):
    """T44 (Patch v0.10.1, D50) — Isolasi deep-path: deteksi
    topik_medis deterministik memisahkan pertanyaan medis
    (pagar ketat) dari pertanyaan performa (longgar), dan
    matriks status_sampel per topik konsisten dengan
    pemisahan itu."""
    t = time.time()
    import ai_guardrails as ag
    checks = []
    deteksi = (ag.topik_medis("kolesterol total saya naik, "
                              "kenapa ya?"),
               ag.topik_medis("besok lari tempo 30 menit "
                              "aman?"),
               ag.topik_medis("hasil MCU: HbA1c 5,7"),
               ag.topik_medis("HRV saya turun tiga hari ini"),
               ag.topik_medis("tekanan darah 130/85 normal?"),
               ag.topik_medis(""))
    checks.append({
        "label": "topik_medis: kolesterol True; lari tempo "
                 "False; MCU/HbA1c True; HRV False; tekanan "
                 "darah True; teks kosong False",
        "expected": "True/False/True/False/True/False",
        "actual": "/".join(str(x) for x in deteksi),
        "ok": deteksi == (True, False, True, False, True,
                          False)})
    matriks = (ag.status_sampel(5, "korelasi", "non_medis"),
               ag.status_sampel(5, "korelasi", "medis"),
               ag.status_sampel(14, "korelasi", "medis"),
               ag.status_sampel(1, "perbandingan", "non_medis"),
               ag.status_sampel(6, "perbandingan", "medis"))
    checks.append({
        "label": "matriks sampel: korelasi non-medis n=5 ok; "
                 "korelasi medis n=5 insufficient, n=14 ok; "
                 "perbandingan non-medis n=1 insufficient; "
                 "perbandingan medis n=6 insufficient",
        "expected": "ok/insufficient_sample/ok/"
                    "insufficient_sample/insufficient_sample",
        "actual": "/".join(matriks),
        "ok": matriks == ("ok", "insufficient_sample", "ok",
                          "insufficient_sample",
                          "insufficient_sample")})
    return _result("T44", "Isolasi deep-path medis vs longgar "
                   "non-medis (D50)", "Perhitungan", checks, t)


def test_t45(_conn):
    """T45 (Patch v0.10.1, D51) — Batas keras mode Unhinged:
    pelonggaran mode TIDAK menyentuh lantai faktual —
    TEKS_BATAS_KERAS melarang mengarang angka lab DAN angka
    Garmin; larangan mengarang lab dari konteks records
    kosong tetap aktif; saringan perancu tetap mengeluarkan
    tanggal sakit dari perbandingan."""
    t = time.time()
    import ai_guardrails as ag
    checks = []
    bk = ag.TEKS_BATAS_KERAS.lower()
    checks.append({
        "label": "TEKS_BATAS_KERAS memuat larangan mengarang "
                 "angka lab/MCU dan angka Garmin + nilai lab "
                 "tak tercatat dinyatakan belum tercatat",
        "expected": "menyebut garmin, lab/mcu, 'belum tercatat'"
                    ", 'tidak boleh mengarang'",
        "actual": bk[:80] + "...",
        "ok": "tidak boleh mengarang" in bk
        and "garmin" in bk and "lab/mcu" in bk
        and "belum tercatat" in bk
        and "konfirmasi" in bk})
    ctx = ag.konteks_health_records([])
    checks.append({
        "label": "records kosong: laranganMengarang aktif "
                 "persis TEKS_LARANGAN_LAB (lantai faktual "
                 "tidak tergantung mode)",
        "expected": "larangan == TEKS_LARANGAN_LAB",
        "actual": str(ctx["laranganMengarang"])[:40] + "...",
        "ok": ctx["kosong"] is True
        and ctx["laranganMengarang"] == ag.TEKS_LARANGAN_LAB})
    _tmp, conn = _fx_integrity_conn()
    conn.executemany(
        "INSERT INTO life_events (tanggal, tipe_event, label,"
        " kecualikan_baseline, sumber, created_at) VALUES"
        " (?, ?, ?, ?, 'tes', '2026-11-30T00:00:00+07:00')",
        [("2026-11-10", "sakit", "Flu", 1)])
    conn.commit()
    bersih, sakit, _cat = ag.saring_perancu(
        conn, ["2026-11-10", "2026-11-11"])
    checks.append({
        "label": "saring_perancu tetap mengeluarkan tanggal "
                 "sakit dari daftar bersih perbandingan",
        "expected": "bersih [2026-11-11]; sakit [2026-11-10]",
        "actual": f"bersih {bersih}; sakit {sakit}",
        "ok": bersih == ["2026-11-11"]
        and sakit == ["2026-11-10"]})
    conn.close()
    return _result("T45", "Batas keras Unhinged: lantai "
                   "faktual tidak dilepas (D51)", "Data",
                   checks, t)


def test_t46(conn):
    """T46 (Patch v0.10.2, D52) — dailyHistoryCompact: header
    persis kontrak, satu baris per tanggal di daily (<= 365),
    urutan menaik ketat, baris 2026-11-27 cocok dengan DB
    (HRV/RHR/tidur 1 desimal titik/skor/stres), baris hari
    tenis 2026-11-24 memuat label cabang config untuk
    tennis_v2 + total menit dari DB, ukuran < 25 KB."""
    t = time.time()
    import build_snapshot as bs
    checks = []
    cfg = json.loads((GARMIN_HOME / "config.json").read_text(
        encoding="utf-8"))
    s = bs.build_daily_history_compact_block(cfg)
    lines = s.split("\n")
    n_daily = conn.execute(
        "SELECT COUNT(*) FROM daily").fetchone()[0]
    checks.append({
        "label": "header persis kontrak D52",
        "expected": bs.DAILY_HISTORY_HEADER,
        "actual": lines[0],
        "ok": lines[0] == bs.DAILY_HISTORY_HEADER
        == ("TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|"
            "OLAHRAGA|EVENT")})
    checks.append({
        "label": "jumlah baris data == jumlah tanggal di "
                 "daily dan <= 365",
        "expected": f"{n_daily} baris",
        "actual": f"{len(lines) - 1} baris",
        "ok": len(lines) - 1 == n_daily and len(lines) - 1 <= 365})
    tanggal = [l.split("|", 1)[0] for l in lines[1:]]
    checks.append({
        "label": "urutan tanggal menaik ketat, baris terakhir "
                 "== tanggal maks di daily",
        "expected": "menaik ketat",
        "actual": (f"{tanggal[0]} .. {tanggal[-1]}"
                   if tanggal else "kosong"),
        "ok": tanggal == sorted(tanggal)
        and len(set(tanggal)) == len(tanggal)
        and tanggal[-1] == conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]})
    row27 = conn.execute(
        "SELECT hrv_last_night, resting_hr, sleep_seconds,"
        " sleep_score, stress_avg FROM daily"
        " WHERE date = '2026-11-27'").fetchone()
    exp27 = "|".join([
        "2026-11-27", bs._fmt_kompak(row27[0]),
        bs._fmt_kompak(row27[1]),
        f"{row27[2] / 3600.0:.1f}", bs._fmt_kompak(row27[3]),
        bs._fmt_kompak(row27[4])])
    baris27 = next((l for l in lines
                    if l.startswith("2026-11-27|")), "")
    checks.append({
        "label": "baris 2026-11-27: 6 kolom metrik pertama "
                 "cocok DB (tidur 1 desimal titik)",
        "expected": exp27,
        "actual": "|".join(baris27.split("|")[:6]),
        "ok": "|".join(baris27.split("|")[:6]) == exp27})
    _kid, label_tenis, _t = bs.kategori_for("tennis_v2", cfg)
    menit24 = int(round(conn.execute(
        "SELECT COALESCE(SUM(duration_seconds), 0) FROM"
        " activities WHERE substr(start_local, 1, 10) ="
        " '2026-11-24' AND type = 'tennis_v2'"
        " AND COALESCE(deleted_in_garmin, 0) = 0"
        ).fetchone()[0] / 60.0))
    baris24 = next((l for l in lines
                    if l.startswith("2026-11-24|")), "")
    kolom_olah24 = baris24.split("|")[6] \
        if baris24.count("|") >= 6 else ""
    checks.append({
        "label": "baris 2026-11-24: kolom OLAHRAGA == label "
                 "cabang config tennis_v2 + total menit DB",
        "expected": f"{label_tenis} {menit24}m",
        "actual": kolom_olah24,
        "ok": kolom_olah24 == f"{label_tenis} {menit24}m"})
    ukuran = len(s.encode("utf-8"))
    checks.append({
        "label": "ukuran string < 25 KB (batas format 365 hari)",
        "expected": "< 25600 byte",
        "actual": f"{ukuran} byte",
        "ok": ukuran < 25 * 1024})
    return _result("T46", "Indeks harian padat "
                   "dailyHistoryCompact (D52)", "Data",
                   checks, t)
