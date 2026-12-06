# Bagian 31 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.




def test_t105(conn):
    t = time.time()
    import radar_anomali as ra
    checks = []

    # Rekaan: >= 2 sinyal + konteks bersih -> waspada.
    mem, target_r = _db_rekaan_radar()
    blok_r = ra.compute_block(mem, _cfg_d(conn), target_r)
    checks.append(_chk_d(
        "rekaan: 2 sinyal (RHR naik, HRV turun) tanpa olahraga "
        "berat -> waspada",
        "status waspada; jumlahSinyalAktif 2",
        f"status {blok_r['status']}; sinyal {blok_r['sinyal']}; "
        f"aktif {blok_r['jumlahSinyalAktif']}",
        blok_r["status"] == "waspada"
        and blok_r["jumlahSinyalAktif"] == 2))
    checks.append(_chk_d(
        "fungsi status: konteks berat membatasi ke pantau",
        "status_dari(3, True) pantau; (1, False) pantau; "
        "(0, False) tenang; (2, False) waspada",
        f"{ra.status_dari(3, True)}/{ra.status_dari(1, False)}/"
        f"{ra.status_dari(0, False)}/{ra.status_dari(2, False)}",
        ra.status_dari(3, True) == "pantau"
        and ra.status_dari(1, False) == "pantau"
        and ra.status_dari(0, False) == "tenang"
        and ra.status_dari(2, False) == "waspada"))

    # Data nyata: hitung ulang sinyal z + SpO2 secara independen,
    # status blok harus konsisten dengannya.
    cfg = _cfg_d(conn)
    target = _target_d(conn)
    blok = ra.compute_block(conn, cfg, target)
    zd = {m: z for m, z in conn.execute(
        "SELECT metric, z_score FROM derived_daily WHERE date = ?",
        (target,))}
    baris = conn.execute(
        "SELECT sleep_avg_spo2 FROM daily WHERE date = ?",
        (target,)).fetchone()
    n_indep = 0
    if zd.get("rhr") is not None and zd["rhr"] > 1.5:
        n_indep += 1
    if zd.get("hrv") is not None and zd["hrv"] < -1.5:
        n_indep += 1
    if zd.get("respirasi") is not None and zd["respirasi"] > 1.5:
        n_indep += 1
    if baris and baris[0] is not None and baris[0] < 90:
        n_indep += 1
    nadir_aktif = 1 if blok["sinyal"].get("nadirBergeserLarut") else 0
    berat = blok["konteks"]["adaOlahragaBeratKemarin"]
    status_harapan = ra.status_dari(n_indep + nadir_aktif, berat)
    checks.append(_chk_d(
        "data nyata: status konsisten dengan sinyal hitung ulang "
        "independen (z derived + SpO2 + nadir blok)",
        f"status {status_harapan} dari {n_indep + nadir_aktif} sinyal",
        f"status {blok['status']}; aktif blok "
        f"{blok['jumlahSinyalAktif']}; independen {n_indep}; "
        f"nadir {nadir_aktif}; berat kemarin {berat}",
        blok["status"] == status_harapan
        and blok["jumlahSinyalAktif"] == n_indep + nadir_aktif))
    checks.append(_chk_d(
        "kontrak blok: catatan non-diagnostik + sidik jari jujur + "
        "riwayat 28 hari terstruktur",
        "catatan memuat 'bukan diagnosis'; sidik jari null + "
        "catatan '>= 2 episode'; riwayat punya totalPeringatan",
        f"{blok['catatan']}; sidik {blok['sidikJariPraSakit']}; "
        f"{blok['catatanSidikJari']}; riwayat "
        f"{blok['riwayat28Hari']['totalPeringatan']}",
        "bukan diagnosis" in blok["catatan"]
        and blok["sidikJariPraSakit"] is None
        and ">= 2 episode" in (blok["catatanSidikJari"] or "")
        and blok["riwayat28Hari"]["totalPeringatan"]
        == len(blok["riwayat28Hari"]["daftar"])))
    return _result("T105", "M8 Radar Anomali: sinyal gabungan, syarat "
                   "konteks, riwayat false alarm (Blueprint v2.0 "
                   "Gelombang D)", "Perhitungan", checks, t)


def test_t142(conn):
    """T142 (F-B2, D158-G; perluasan butir 6, D159-G) —
    Penjaga kelas ekspektasi beku: berkas tes pipeline DAN
    berkas tes laporan TIDAK memuat literal statistik pola
    (baris tabel ID|rho|n, frasa jumlah pasangan, ringkasan
    rho/SK, klaim korelasi berangka — berkode pola P/W) ATAU
    patokan hitungan blok snapshot tersimpan (jumlah
    terbit/ditahan/diuji/lolos dipatok angka) yang dibekukan
    di luar daftar putih fixture sintetis berpenanda
    IZIN-BEKU-SINTETIS. Instans kelas E-22 berikutnya
    tertangkap saat tes DITULIS, bukan saat gerbang berbunyi.
    Bukti tanam: teks contoh berisi enam bentuk literal beku
    yang ditanam wajib tertangkap oleh pemindai yang sama;
    contoh yang sama berpenanda daftar putih wajib bersih.
    Sisa jujur penjaga: asersi isi snapshot di berkas tes
    Space berada di luar jangkauan pemindai berkas ini —
    dicakup invarian uji-diri + fikstur kontrak berversi
    SI-64 (D159-G), bukan pemindai ini."""
    t = time.time()
    checks = []
    teks = _sumber_logis("tests_pipeline.py")
    temuan = _pindai_literal_beku(teks)
    checks.append({
        "label": "berkas tes bersih dari literal statistik "
                 "pola beku tanpa penanda izin",
        "expected": "0 temuan",
        "actual": f"{len(temuan)} temuan: {temuan[:4]}",
        "ok": not temuan})
    teks_laporan = (KODE_HOME / "tests_report.py").read_text(
        encoding="utf-8")
    temuan_laporan = _pindai_literal_beku(teks_laporan)
    checks.append({
        "label": "berkas tes laporan bersih dari literal "
                 "beku tanpa penanda izin (perluasan D159-G)",
        "expected": "0 temuan",
        "actual": f"{len(temuan_laporan)} temuan: "
                  f"{temuan_laporan[:4]}",
        "ok": not temuan_laporan})
    contoh = ('a = "W08|-0,34|62|"\n'
              'b = "(dari 62 pasangan hari)"\n'
              'c = "n 62; rho -0,34; SK [-0,54, -0,10]"\n'
              'd = "kekuatan korelasinya 0,34 dari 62 '
              'pasangan hari."\n'
              'e = blok["jumlahTerbit"] == 10\n'
              'f = rs.get("jumlahDiuji") == 30\n')
    tertangkap = _pindai_literal_beku(contoh)
    checks.append({
        "label": "bukti tanam: 6 bentuk literal beku yang "
                 "ditanam tertangkap pemindai",
        "expected": "6 tertangkap (satu per bentuk)",
        "actual": f"{len(tertangkap)} tertangkap: "
                  f"{[x['bentuk'] for x in tertangkap]}",
        "ok": len(tertangkap) == 6})
    contoh_izin = "\n".join(
        "# IZIN-BEKU-SINTETIS: fixture contoh penjaga\n" + l
        for l in contoh.splitlines())
    bersih = _pindai_literal_beku(contoh_izin)
    checks.append({
        "label": "daftar putih bekerja: contoh yang sama "
                 "berpenanda IZIN-BEKU-SINTETIS bersih",
        "expected": "0 temuan",
        "actual": f"{len(bersih)} temuan",
        "ok": not bersih})
    return _result("T142", "Penjaga kelas ekspektasi beku: "
                   "literal statistik pola + patokan hitungan "
                   "blok beku di berkas tes pipeline & laporan "
                   "(F-B2, D158-G; perluasan D159-G)",
                   "Perhitungan", checks, t)


def _fx_logger_cfg():
    """Config fixture logger (SI-72): preset pabrik + baseline
    pabrik untuk blok snapshot."""
    import copy as _copy
    import config_store
    return {"lifeEvents": _copy.deepcopy(
                config_store.FACTORY_DEFAULTS["lifeEvents"]),
            "baseline": _copy.deepcopy(
                config_store.FACTORY_DEFAULTS["baseline"])}


def _fx_logger_conn():
    tmp = tempfile.mkdtemp(prefix="fx_log_")
    conn = sqlite3.connect(Path(tmp) / "history.db")
    conn.row_factory = sqlite3.Row
    return conn


def test_t143(_conn):
    """T143 — Peta taksonomi Logger Konteks (SI-72, D167-G):
    13 preset config (9 lama + peristiwa_emosi, obat_suplemen,
    lingkungan, sosial) konsisten antara config live dan bawaan
    pabrik; setiap pasangan (kelas, preset) logger menunjuk
    preset yang benar-benar ada; peta preset->kelas substrat
    SI-74 (konteks_bayangan) adalah kebalikan yang konsisten
    (perasaan_pagi sengaja di luar peta konteks — saluran
    persepsi SI-75); KELAS_TANPA_PRESET kosong; jenjang kelas
    berdampak (gejala_badan, obat_suplemen) = 1, lainnya = 2.
    Bukti FAIL: preset hilang/berlebih atau peta yang tidak
    konsisten menggagalkan tes ini."""
    t = time.time()
    import config_store
    import konteks_bayangan
    import logger_konteks as lk
    checks = []
    live = config_store.read_config()
    id_live = {p["id"] for p in live["lifeEvents"]["preset"]}
    id_pabrik = {p["id"] for p in
                 config_store.FACTORY_DEFAULTS["lifeEvents"]["preset"]}
    wajib = {"sakit", "perjalanan", "tenis_malam", "kafein_sore",
             "makan_larut", "kerja_larut", "tidur_siang",
             "perasaan_pagi", "peristiwa_emosi", "obat_suplemen",
             "lingkungan", "sosial", "catatan_bebas"}
    checks.append({
        "label": "preset config live == bawaan pabrik == 13 id "
                 "terdaftar (termasuk 4 preset baru SI-72)",
        "expected": f"{sorted(wajib)}",
        "actual": f"live {sorted(id_live)}; pabrik {sorted(id_pabrik)}",
        "ok": id_live == wajib and id_pabrik == wajib})
    tak_ada = [(k, p) for k, ps in lk.KELAS_KE_PRESET.items()
               for p in ps if p not in id_live]
    checks.append({
        "label": "setiap preset pada peta taksonomi logger ada "
                 "di config",
        "expected": "0 pasangan menggantung",
        "actual": f"{len(tak_ada)} menggantung: {tak_ada}",
        "ok": not tak_ada})
    peta_bayangan = konteks_bayangan.PETA_PRESET_KELAS
    tak_konsisten = [
        (p, k) for p, k in peta_bayangan.items()
        if p not in lk.KELAS_KE_PRESET.get(k, ())]
    preset_logger = {p for ps in lk.KELAS_KE_PRESET.values()
                     for p in ps}
    checks.append({
        "label": "peta SI-74 konsisten dua arah dengan peta "
                 "logger (selain perasaan_pagi yang memang "
                 "saluran persepsi)",
        "expected": "0 tak konsisten; preset bayangan == preset "
                    "logger - {perasaan_pagi}",
        "actual": (f"tak konsisten {tak_konsisten}; selisih "
                   f"{set(peta_bayangan) ^ (preset_logger - {'perasaan_pagi'})}"),
        "ok": not tak_konsisten
        and set(peta_bayangan) == preset_logger - {"perasaan_pagi"}
        and set(peta_bayangan.values())
        == set(lk.KELAS_KE_PRESET) - {"perasaan_pagi"}})
    checks.append({
        "label": "KELAS_TANPA_PRESET substrat SI-74 kosong "
                 "sejak SI-72",
        "expected": "()",
        "actual": str(konteks_bayangan.KELAS_TANPA_PRESET),
        "ok": konteks_bayangan.KELAS_TANPA_PRESET == ()})
    jenjang_salah = {k: lk.jenjang_kelas(k)
                     for k in lk.KELAS_KE_PRESET
                     if lk.jenjang_kelas(k)
                     != (1 if k in ("gejala_badan", "obat_suplemen")
                         else 2)}
    checks.append({
        "label": "jenjang: gejala_badan & obat_suplemen = 1 "
                 "(konfirmasi eksplisit), kelas lain = 2",
        "expected": "0 kelas salah jenjang",
        "actual": f"{jenjang_salah}",
        "ok": not jenjang_salah})
    return _result("T143", "Peta taksonomi Logger Konteks "
                   "(SI-72): 13 preset config v9 + konsistensi "
                   "peta SI-74 + jenjang kelas", "Data", checks, t)


def test_t144(_conn):
    """T144 — Jalur simpan Logger Konteks (SI-72, D167-G):
    Jenjang 1 menolak simpan tanpa status terkonfirmasi
    (gejala_badan & obat_suplemen) dan menerima sesudahnya
    dengan sumber/status yang benar; Jenjang 2 menyimpan
    langsung dengan sumber chat_logger_terima_langsung dan
    durasi terhitung kode; pasangan kelas-tipe ilegal, kelas
    berpreset ganda tanpa tipe, catatan kosong, dan asal
    pemicu asing ditolak; konflik durasi disebut-vs-hitung
    menaikkan KonflikDurasi; perasaan_pagi tunduk pada
    validasi skala; penolakan tercatat ke berkas kalibrasi.
    Semua atas DB fixture. Bukti FAIL: satu saja penolakan
    yang lolos atau default yang salah menggagalkan tes."""
    t = time.time()
    import logger_konteks as lk
    checks = []
    cfg = _fx_logger_cfg()
    conn = _fx_logger_conn()

    def ditolak(fn, tipe=ValueError):
        try:
            fn()
        except tipe:
            return True
        except Exception:
            return False
        return False

    checks.append({
        "label": "gejala_badan tanpa konfirmasi eksplisit "
                 "DITOLAK (Jenjang 1)",
        "expected": "ValueError",
        "actual": "ditolak" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "gejala_badan",
                        "tanggal": "2026-12-04", "label": "pusing",
                        "catatan": "agak pusing"})) else "lolos",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "gejala_badan",
                        "tanggal": "2026-12-04", "label": "pusing",
                        "catatan": "agak pusing"}))})
    checks.append({
        "label": "obat_suplemen tanpa konfirmasi eksplisit "
                 "DITOLAK (Jenjang 1 — jenjang obat tidak "
                 "diubah diam-diam walau SI-73 lulus)",
        "expected": "ValueError",
        "actual": "ditolak" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "obat_suplemen",
                        "tanggal": "2026-12-04",
                        "label": "parasetamol",
                        "catatan": "minum parasetamol"}))
        else "lolos",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "obat_suplemen",
                        "tanggal": "2026-12-04",
                        "label": "parasetamol",
                        "catatan": "minum parasetamol"}))})
    gj = lk.simpan_usulan(
        conn, cfg, {"kelas": "gejala_badan", "tanggal": "2026-12-04",
                    "label": "radang tenggorokan",
                    "catatan": "hari ini radang tenggorokan",
                    "status_konfirmasi": "terkonfirmasi"})
    checks.append({
        "label": "gejala terkonfirmasi tersimpan: preset sakit, "
                 "sumber chat_logger_terkonfirmasi, baseline "
                 "dikecualikan",
        "expected": "sakit; chat_logger_terkonfirmasi; True",
        "actual": (f"{gj['tipe_event']}; {gj['sumber']}; "
                   f"{gj['kecualikan_baseline']}"),
        "ok": gj["tipe_event"] == "sakit"
        and gj["sumber"] == "chat_logger_terkonfirmasi"
        and gj["kecualikan_baseline"] is True
        and gj["status_konfirmasi"] == "terkonfirmasi"})
    pj = lk.simpan_usulan(
        conn, cfg, {"kelas": "perjalanan", "tanggal": "2026-12-04",
                    "label": "perjalanan darat keluar kota",
                    "catatan": "perjalanan darat 6 jam 05.00-11.00",
                    "jam_mulai": "05:00", "jam_selesai": "11:00",
                    "durasi_disebut_menit": 360})
    checks.append({
        "label": "perjalanan Jenjang 2: simpan langsung, durasi "
                 "360 menit dihitung kode dari jam",
        "expected": "terima_langsung; chat_logger_terima_"
                    "langsung; durasiMenit 360",
        "actual": (f"{pj['status_konfirmasi']}; {pj['sumber']}; "
                   f"durasiMenit {pj['durasiMenit']}"),
        "ok": pj["status_konfirmasi"] == "terima_langsung"
        and pj["sumber"] == "chat_logger_terima_langsung"
        and pj["durasiMenit"] == 360})
    checks.append({
        "label": "pasangan kelas-tipe ilegal (perjalanan + "
                 "sakit) DITOLAK",
        "expected": "ValueError",
        "actual": "ditolak" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perjalanan",
                        "tipe_event": "sakit",
                        "tanggal": "2026-12-04", "label": "x",
                        "catatan": "y"})) else "lolos",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perjalanan",
                        "tipe_event": "sakit",
                        "tanggal": "2026-12-04", "label": "x",
                        "catatan": "y"}))})
    checks.append({
        "label": "kelas berpreset ganda (konsumsi) tanpa tipe "
                 "eksplisit DITOLAK; dengan tipe makan_larut "
                 "tersimpan",
        "expected": "tanpa tipe ValueError; makan_larut masuk",
        "actual": "sesuai" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "konsumsi",
                        "tanggal": "2026-12-04",
                        "label": "makan larut",
                        "catatan": "makan jam 23"}))
        and lk.simpan_usulan(
            conn, cfg, {"kelas": "konsumsi",
                        "tipe_event": "makan_larut",
                        "tanggal": "2026-12-04",
                        "label": "makan larut",
                        "catatan": "makan jam 23"})["tipe_event"]
        == "makan_larut" else "menyimpang",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "konsumsi",
                        "tanggal": "2026-12-04",
                        "label": "makan larut",
                        "catatan": "makan jam 23"}))})
    checks.append({
        "label": "catatan (teks asli) kosong DITOLAK — entri "
                 "logger tidak pernah masuk tanpa teks asli",
        "expected": "ValueError",
        "actual": "ditolak" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perjalanan",
                        "tanggal": "2026-12-04", "label": "x",
                        "catatan": "  "})) else "lolos",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perjalanan",
                        "tanggal": "2026-12-04", "label": "x",
                        "catatan": "  "}))})
    konflik = None
    try:
        lk.simpan_usulan(
            conn, cfg, {"kelas": "perjalanan",
                        "tanggal": "2026-12-04", "label": "x",
                        "catatan": "y", "jam_mulai": "05:00",
                        "jam_selesai": "11:30",
                        "durasi_disebut_menit": 360})
    except lk.KonflikDurasi as e:
        konflik = (e.disebut_menit, e.hitung_menit)
    checks.append({
        "label": "konflik durasi (disebut 360 vs hitung 390) "
                 "menaikkan KonflikDurasi — ditanyakan, tidak "
                 "dipilih diam-diam",
        "expected": "KonflikDurasi (360, 390)",
        "actual": f"{konflik}",
        "ok": konflik == (360, 390)})
    checks.append({
        "label": "perasaan_pagi tanpa nilai skala DITOLAK; "
                 "nilai 3 tersimpan sebagai saluran persepsi",
        "expected": "tanpa nilai ValueError; nilai 3 masuk",
        "actual": "sesuai" if ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perasaan_pagi",
                        "tanggal": "2026-12-04",
                        "catatan": "pagi ini biasa saja"}))
        and lk.simpan_usulan(
            conn, cfg, {"kelas": "perasaan_pagi",
                        "tanggal": "2026-12-04", "nilai_angka": 3,
                        "catatan": "pagi ini biasa saja"})
        ["nilai_angka"] == 3.0 else "menyimpang",
        "ok": ditolak(lambda: lk.simpan_usulan(
            conn, cfg, {"kelas": "perasaan_pagi",
                        "tanggal": "2026-12-04",
                        "catatan": "pagi ini biasa saja"}))})
    tmp_tolak = Path(tempfile.mkdtemp(prefix="fx_tolak_")) / "t.jsonl"
    lk.catat_penolakan(
        {"kelas": "gejala_badan", "tanggal": "2026-12-04",
         "catatan": "teks uji tolak"},
        "dibatalkan user", berkas=tmp_tolak)
    isi_tolak = tmp_tolak.read_text(encoding="utf-8")
    checks.append({
        "label": "usulan ditolak tercatat di berkas kalibrasi "
                 "(di luar life_events) dengan alasannya",
        "expected": "1 baris JSONL memuat 'dibatalkan user'",
        "actual": isi_tolak.strip()[:70],
        "ok": "dibatalkan user" in isi_tolak
        and "gejala_badan" in isi_tolak})
    n_rows = conn.execute(
        "SELECT COUNT(*) FROM life_events").fetchone()[0]
    checks.append({
        "label": "baris tersimpan hanya dari usulan yang sah "
                 "(4: gejala, perjalanan, makan_larut, "
                 "perasaan_pagi)",
        "expected": "4 baris",
        "actual": f"{n_rows} baris",
        "ok": n_rows == 4})
    return _result("T144", "Jalur simpan Logger Konteks "
                   "(SI-72): jenjang konfirmasi, peta preset, "
                   "durasi terhitung, konflik durasi, berkas "
                   "penolakan", "Data", checks, t)


def test_t145(_conn):
    """T145 — Migrasi skema life_events SI-72 + hitung durasi:
    tabel gaya lama (9 kolom) mendapat 4 kolom tambahan lewat
    ensure_table tanpa mengubah baris lama; hitung_durasi_menit
    menangani rentang biasa, lintas tengah malam, jam yang
    sama (dibaca 24 jam penuh sesuai aturan terdokumentasi),
    dan jam hilang (None); format jam rusak ditolak."""
    t = time.time()
    import life_events
    checks = []
    tmp = tempfile.mkdtemp(prefix="fx_mig_")
    conn = sqlite3.connect(Path(tmp) / "history.db")
    conn.row_factory = sqlite3.Row
    conn.execute(
        """CREATE TABLE life_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tanggal TEXT NOT NULL, tipe_event TEXT NOT NULL,
            label TEXT, nilai_angka REAL, catatan TEXT,
            kecualikan_baseline INTEGER NOT NULL DEFAULT 0,
            sumber TEXT, created_at TEXT NOT NULL)""")
    conn.execute(
        "INSERT INTO life_events (tanggal, tipe_event, label,"
        " catatan, kecualikan_baseline, sumber, created_at)"
        " VALUES ('2026-12-01', 'sakit', 'Sakit', 'lama', 1,"
        " 'cli', '2026-12-01T08:00:00+07:00')")
    conn.commit()
    life_events.ensure_table(conn)
    kolom = {r[1] for r in conn.execute(
        "PRAGMA table_info(life_events)")}
    lama = conn.execute(
        "SELECT label, catatan FROM life_events WHERE id = 1"
    ).fetchone()
    checks.append({
        "label": "migrasi: 4 kolom SI-72 bertambah; baris lama "
                 "utuh",
        "expected": "jam_mulai/jam_selesai/status_konfirmasi/"
                    "asal_pemicu ada; label 'Sakit', catatan "
                    "'lama'",
        "actual": (f"kolom baru "
                   f"{sorted(kolom & set(life_events._KOLOM_TAMBAHAN))}; "
                   f"label {lama[0]}; catatan {lama[1]}"),
        "ok": set(life_events._KOLOM_TAMBAHAN) <= kolom
        and lama[0] == "Sakit" and lama[1] == "lama"})
    kasus = [(("05:00", "11:00"), 360), (("21:00", "01:00"), 240),
             (("05:00", "05:00"), 1440), ((None, "11:00"), None),
             (("05:00", None), None)]
    hasil = [(life_events.hitung_durasi_menit(a, b), exp)
             for (a, b), exp in kasus]
    checks.append({
        "label": "hitung_durasi_menit: biasa 360; lintas "
                 "tengah malam 240; jam sama 1440; jam hilang "
                 "None",
        "expected": "[(360, 360), (240, 240), (1440, 1440), "
                    "(None, None), (None, None)]",
        "actual": str(hasil),
        "ok": all(h == e for h, e in hasil)})

    def jam_ditolak(j):
        try:
            life_events._validasi_jam("jam_mulai", j)
        except ValueError:
            return True
        return False
    checks.append({
        "label": "format jam rusak ditolak: '25:00', '5:00', "
                 "'ab:cd'",
        "expected": "ketiganya ValueError",
        "actual": str([jam_ditolak(j)
                       for j in ("25:00", "5:00", "ab:cd")]),
        "ok": all(jam_ditolak(j)
                  for j in ("25:00", "5:00", "ab:cd"))})
    return _result("T145", "Migrasi skema life_events SI-72 + "
                   "hitung durasi kode (life_events)", "Data",
                   checks, t)
