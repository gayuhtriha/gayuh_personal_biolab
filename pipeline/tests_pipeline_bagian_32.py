# Bagian 32 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t146(_conn):
    """T146 — Jendela koreksi Logger (SI-72, tambahan skop
    user 2026-12-04 12:48): entri segar & belum terkonsumsi =
    dalam jendela bebas; entri berumur >= 48 jam = sesudah
    jendela; entri yang dibuat sebelum asOf snapshot =
    terkonsumsi (di luar jendela bebas walau muda);
    koreksi_edit mengubah entri yang SAMA dan mencatat log
    tanpa menyalin isi teks; koreksi_hapus menghilangkan
    baris dari simpanan aktif dan log-nya hanya metadata
    (ringkasan None); id tak dikenal ditolak."""
    t = time.time()
    import life_events
    import logger_konteks as lk
    checks = []
    cfg = _fx_logger_cfg()
    conn = _fx_logger_conn()
    segar = lk.simpan_usulan(
        conn, cfg, {"kelas": "perjalanan", "tanggal": "2026-12-04",
                    "label": "perjalanan uji",
                    "catatan": "teks uji jendela",
                    "jam_mulai": "05:00", "jam_selesai": "11:00"})
    j = lk.status_jendela(segar, snap_meta=(None, None))
    checks.append({
        "label": "entri segar belum terkonsumsi: dalam "
                 "jendela bebas",
        "expected": "dalamJendelaBebas True; fase dalam_jendela",
        "actual": f"{j['dalamJendelaBebas']}; {j['fase']}",
        "ok": j["dalamJendelaBebas"] is True
        and j["fase"] == "dalam_jendela"})
    tua = life_events.tambah(
        conn, cfg, "2026-11-20", "perjalanan", label="uji tua",
        catatan="uji", sumber="chat_logger_terima_langsung",
        status_konfirmasi="terima_langsung", asal_pemicu="uji",
        now_iso="2026-11-20T10:00:00+07:00")
    j2 = lk.status_jendela(tua, snap_meta=(None, None))
    checks.append({
        "label": "entri berumur > 48 jam: sesudah jendela",
        "expected": "dalamJendelaBebas False; fase "
                    "sesudah_jendela; umurJam > 48",
        "actual": (f"{j2['dalamJendelaBebas']}; {j2['fase']}; "
                   f"{j2['umurJam']}"),
        "ok": j2["dalamJendelaBebas"] is False
        and j2["fase"] == "sesudah_jendela"
        and j2["umurJam"] > 48})
    j3 = lk.status_jendela(
        segar, snap_meta=("2999-01-01T00:00:00+07:00", "2999-01-01"))
    checks.append({
        "label": "entri muda yang sudah terkonsumsi snapshot: "
                 "di luar jendela bebas",
        "expected": "sudahTerkonsumsi True; dalamJendelaBebas "
                    "False",
        "actual": (f"{j3['sudahTerkonsumsi']}; "
                   f"{j3['dalamJendelaBebas']}"),
        "ok": j3["sudahTerkonsumsi"] is True
        and j3["dalamJendelaBebas"] is False})
    r = lk.koreksi_edit(conn, cfg, segar["id"],
                        {"label": "LABEL-BARU-RAHASIA-146",
                         "jam_mulai": "06:00"})
    log_edit = conn.execute(
        "SELECT aksi, fase, ringkasan FROM logger_koreksi"
        " WHERE aksi = 'edit'").fetchone()
    checks.append({
        "label": "koreksi_edit: id sama, label & jam berubah, "
                 "log mencatat tanpa menyalin isi teks label",
        "expected": "id sama; jamMulai 06:00; ringkasan memuat "
                    "'diubah' & [05:00, 06:00], TANPA teks "
                    "label baru",
        "actual": (f"id {r['entri']['id']} vs {segar['id']}; "
                   f"jam {r['entri']['jam_mulai']}; ringkasan "
                   f"{log_edit[2]}"),
        "ok": r["entri"]["id"] == segar["id"]
        and r["entri"]["jam_mulai"] == "06:00"
        and "LABEL-BARU-RAHASIA-146" not in (log_edit[2] or "")
        and '"diubah"' in (log_edit[2] or "")
        and "05:00" in (log_edit[2] or "")})
    r2 = lk.koreksi_hapus(conn, segar["id"])
    sisa = conn.execute(
        "SELECT COUNT(*) FROM life_events WHERE id = ?",
        (segar["id"],)).fetchone()[0]
    log_hapus = conn.execute(
        "SELECT aksi, ringkasan, tanggal, tipe_event FROM"
        " logger_koreksi WHERE aksi = 'hapus'").fetchone()
    checks.append({
        "label": "koreksi_hapus: baris hilang dari simpanan "
                 "aktif; log hanya metadata (ringkasan None)",
        "expected": "terhapus True; sisa 0; ringkasan None; "
                    "tanggal/tipe tercatat",
        "actual": (f"{r2['terhapus']}; sisa {sisa}; "
                   f"ringkasan {log_hapus[1]}; "
                   f"{log_hapus[2]}/{log_hapus[3]}"),
        "ok": r2["terhapus"] is True and sisa == 0
        and log_hapus[1] is None
        and log_hapus[2] == "2026-12-04"
        and log_hapus[3] == "perjalanan"})

    def id_asing_ditolak():
        try:
            lk.koreksi_hapus(conn, 999999)
        except ValueError:
            return True
        return False
    checks.append({
        "label": "koreksi atas id tak dikenal DITOLAK",
        "expected": "ValueError",
        "actual": "ditolak" if id_asing_ditolak() else "lolos",
        "ok": id_asing_ditolak()})
    return _result("T146", "Jendela koreksi Logger (SI-72): "
                   "48 jam + konsumsi sinkron, edit/hapus "
                   "tercatat tanpa menyalin isi", "Data",
                   checks, t)


def test_t147(_conn):
    """T147 — Ingatan konteks chat terhitung (SI-72):
    chat_context._ingatan_konteks membaca life_events sebagai
    field terstruktur SAJA — teks asli (catatan, ditanam
    penanda unik) tidak muncul di mana pun pada bagian itu;
    label, tanggal, durasi terhitung, hitungan per tipe, dan
    tanggal terakhir per tipe benar; simpanan kosong -> None
    (konteks baku tidak berubah)."""
    t = time.time()
    import chat_context
    import life_events
    checks = []
    cfg = _fx_logger_cfg()
    conn = _fx_logger_conn()
    checks.append({
        "label": "simpanan kosong: bagian ingatan None",
        "expected": "None",
        "actual": str(chat_context._ingatan_konteks(conn)),
        "ok": chat_context._ingatan_konteks(conn) is None})
    life_events.tambah(
        conn, cfg, "2026-12-02", "perjalanan",
        label="perjalanan darat keluar kota",
        catatan="PENANDA-RAHASIA-147 teks asli user",
        sumber="chat_logger_terima_langsung",
        jam_mulai="05:00", jam_selesai="11:00",
        status_konfirmasi="terima_langsung", asal_pemicu="spontan")
    life_events.tambah(
        conn, cfg, "2026-12-03", "sakit",
        label="radang tenggorokan", catatan="teks lain",
        sumber="chat_logger_terkonfirmasi",
        status_konfirmasi="terkonfirmasi")
    life_events.tambah(
        conn, cfg, "2026-12-04", "perjalanan",
        label="perjalanan pulang", catatan="teks ketiga",
        sumber="chat_logger_terima_langsung",
        status_konfirmasi="terima_langsung", asal_pemicu="spontan")
    ing = chat_context._ingatan_konteks(conn)
    blob = json.dumps(ing, ensure_ascii=False)
    pertama = (ing or {}).get("terbaru", [{}])[0]
    checks.append({
        "label": "teks asli (catatan) TIDAK masuk ingatan "
                 "konteks chat baku",
        "expected": "penanda tidak ditemukan di JSON bagian",
        "actual": "bersih" if "PENANDA-RAHASIA-147" not in blob
        else "BOCOR",
        "ok": ing is not None
        and "PENANDA-RAHASIA-147" not in blob})
    checks.append({
        "label": "ingatan membawa label + tanggal + durasi "
                 "terhitung + hitungan per tipe yang benar",
        "expected": "terbaru[0] perjalanan pulang 2026-12-04; "
                    "hitungan perjalanan 2, sakit 1; terakhir "
                    "sakit 2026-12-03; durasi entri jam 360",
        "actual": (f"{pertama.get('label')} {pertama.get('tanggal')}; "
                   f"{(ing or {}).get('hitunganPerTipe')}; "
                   f"{(ing or {}).get('terakhirPerTipe', {}).get('sakit')}; "
                   f"durasi "
                   f"{[x.get('durasiMenit') for x in (ing or {}).get('terbaru', []) if x.get('tanggal') == '2026-12-02']}"),
        "ok": ing is not None
        and pertama.get("label") == "perjalanan pulang"
        and ing["hitunganPerTipe"] == {"perjalanan": 2, "sakit": 1}
        and ing["terakhirPerTipe"]["sakit"] == "2026-12-03"
        and [x.get("durasiMenit") for x in ing["terbaru"]
             if x.get("tanggal") == "2026-12-02"] == [360]})
    return _result("T147", "Ingatan konteks chat terhitung "
                   "(SI-72): terstruktur saja, teks asli tidak "
                   "masuk konteks baku", "Data", checks, t)


def test_t148(_conn):
    """T148 — Blok lifeEvents snapshot SI-72 + baris laporan:
    build_life_events_block memancarkan field logger baru
    (jamMulai, jamSelesai, durasiMenit terhitung, "
    "statusKonfirmasi, asalPemicu, dibuatPada) di samping "
    "field lama; baris laporan PDF (_baris_life_event) "
    "menampilkan label + jam/durasi terhitung dan TIDAK "
    "pernah memuat teks asli (catatan)."""
    t = time.time()
    import build_snapshot
    import life_events
    checks = []
    cfg = _fx_logger_cfg()
    tmp = tempfile.mkdtemp(prefix="fx_leblok72_")
    conn = sqlite3.connect(Path(tmp) / "history.db")
    conn.row_factory = sqlite3.Row
    life_events.tambah(
        conn, cfg, "2026-11-30", "perjalanan",
        label="perjalanan darat keluar kota",
        catatan="PENANDA-RAHASIA-148",
        sumber="chat_logger_terima_langsung",
        jam_mulai="05:00", jam_selesai="11:00",
        status_konfirmasi="terima_langsung", asal_pemicu="spontan")
    conn.close()
    old_home = build_snapshot.GARMIN_HOME
    try:
        build_snapshot.GARMIN_HOME = Path(tmp)
        block = build_snapshot.build_life_events_block(
            "2026-11-30", cfg)
    finally:
        build_snapshot.GARMIN_HOME = old_home
    ev = (block.get("events") or [{}])[0]
    checks.append({
        "label": "blok memancarkan field logger baru + durasi "
                 "360 terhitung kode",
        "expected": "jamMulai 05:00; jamSelesai 11:00; "
                    "durasiMenit 360; statusKonfirmasi "
                    "terima_langsung; asalPemicu spontan; "
                    "dibuatPada terisi",
        "actual": (f"{ev.get('jamMulai')}; {ev.get('jamSelesai')}; "
                   f"{ev.get('durasiMenit')}; "
                   f"{ev.get('statusKonfirmasi')}; "
                   f"{ev.get('asalPemicu')}; "
                   f"{bool(ev.get('dibuatPada'))}"),
        "ok": ev.get("jamMulai") == "05:00"
        and ev.get("jamSelesai") == "11:00"
        and ev.get("durasiMenit") == 360
        and ev.get("statusKonfirmasi") == "terima_langsung"
        and ev.get("asalPemicu") == "spontan"
        and bool(ev.get("dibuatPada"))})
    # Sisi laporan dijaga di sini pada tingkat sumber (render
    # sesungguhnya diuji R16 pada tests_report.py, yang berjalan
    # di venv reportlab — report_engine tidak dapat diimpor
    # interpreter pipeline karena jembatan re-exec venv-nya):
    # ketiga situs render linimasa memakai pembantu tunggal
    # _baris_life_event dan tidak ada lagi pembacaan kolom
    # catatan untuk dirender. Ketiga situs yang sah (D183-G
    # Bagian 4 menambah situs mingguan): (1) Laporan 7 Hari
    # "Jurnal pekan ini" — report_engine_bagian_05.py;
    # (2) Laporan Bulanan "Catatan kejadian hidup" —
    # report_engine_bagian_06.py; (3) Ringkasan Dokter
    # "Linimasa kejadian hidup" — report_engine_bagian_07.py.
    sumber_laporan = _sumber_logis("report_engine.py")
    checks.append({
        "label": "sumber report_engine: 3 situs render memakai "
                 "_baris_life_event; kolom catatan tidak "
                 "dibaca untuk dirender",
        "expected": "3 panggilan _baris_life_event(e); 0 "
                    "pembacaan ['catatan']/get('catatan')",
        "actual": (f"panggilan render "
                   f"{sumber_laporan.count('P(_baris_life_event(e))')}x; "
                   f"pembacaan ['catatan'] "
                   f"{sumber_laporan.count('[' + chr(39) + 'catatan' + chr(39) + ']')}x"),
        "ok": sumber_laporan.count("P(_baris_life_event(e))") == 3
        and "['catatan']" not in sumber_laporan
        and '.get("catatan")' not in sumber_laporan})
    return _result("T148", "Blok lifeEvents SI-72 + penjaga "
                   "sumber laporan tanpa teks asli "
                   "(build_snapshot & report_engine)", "Data",
                   checks, t)


def test_t149(_conn):
    """T149 — Korpus SI-73 sebagai regresi peta kelas logger:
    setiap kelas pada korpus emas SI-73 (60 kalimat berlabel
    tangan) dikenal taksonomi logger dan jenjangnya sesuai
    rancangan (kelas berdampak = 1, lain = 2); setiap entri
    emas berentang jam punya kelas yang presetnya sah. Ini
    regresi DETERMINISTIK atas peta — mutu klasifikasi model
    sendiri diukur SI-73, bukan di sini."""
    t = time.time()
    import logger_konteks as lk
    checks = []
    korpus_path = (Path(__file__).resolve().parent / "docs"
                   / "learning" / "KORPUS_EKSTRAKSI_SI73.json")
    korpus = json.loads(korpus_path.read_text(encoding="utf-8"))
    butir = korpus.get("butir") or []
    kelas_korpus = set()
    for item in butir:
        for e in item.get("entri") or []:
            if isinstance(e, dict) and e.get("kelas"):
                kelas_korpus.add(e["kelas"])
    tak_dikenal = kelas_korpus - set(lk.KELAS_KE_PRESET)
    checks.append({
        "label": "semua kelas korpus emas SI-73 dikenal "
                 "taksonomi logger",
        "expected": "0 kelas asing",
        "actual": (f"kelas korpus {sorted(kelas_korpus)}; "
                   f"asing {sorted(tak_dikenal)}"),
        "ok": bool(kelas_korpus) and not tak_dikenal})
    jenjang_salah = {k for k in kelas_korpus
                     if lk.jenjang_kelas(k)
                     != (1 if k in ("gejala_badan", "obat_suplemen")
                         else 2)}
    checks.append({
        "label": "jenjang kelas korpus sesuai rancangan "
                 "berjenjang",
        "expected": "0 salah jenjang",
        "actual": f"{sorted(jenjang_salah)}",
        "ok": not jenjang_salah})
    return _result("T149", "Regresi korpus SI-73 atas peta "
                   "kelas & jenjang Logger (SI-72)", "Data",
                   checks, t)


def test_t150(_conn):
    """T150 — Pengawal E-34 (penutup D185-G): setiap bagian
    _SECTIONS terbit di public_config(). Celah ronde ini: bagian
    baru profil_perangkat ditambah ke FACTORY_DEFAULTS +
    _SECTIONS + validate_config, tetapi public_config()
    membangun kamus terbitan secara eksplisit per bagian
    sehingga satu baris tertinggal dan form Pengaturan Space
    kembali kosong sesudah sinkron. Tes ini memakai salinan
    nilai bawaan pabrik (bukan config live) agar deterministik:
    meta terbit sebagai version/updatedAt/source/reason, bagian
    lain terbit dengan kunci yang sama; olahraga terbit sebagai
    subset kategori saja (D28) dan profil_perangkat terbit
    verbatim. Bila satu bagian hilang dari terbitan, tes GAGAL
    sebelum Space sempat menampilkan form kosong."""
    t = time.time()
    import copy
    import config_store
    checks = []
    cfg = copy.deepcopy(config_store.FACTORY_DEFAULTS)
    terbit = config_store.public_config(cfg)
    # meta tidak terbit utuh — empat turunannya wajib ada dan
    # sama dengan nilai bawaan pabrik.
    meta = cfg["meta"]
    checks.append({
        "label": "meta terbit sebagai version/updatedAt/source/"
                 "reason (bukan kunci meta utuh)",
        "expected": ("version=%r; updatedAt=%r; source=%r; "
                     "reason=%r" % (meta["config_version"],
                                    meta["updatedAt"], meta["source"],
                                    meta["reason"])),
        "actual": ("version=%r; updatedAt=%r; source=%r; "
                   "reason=%r" % (terbit.get("version"),
                                  terbit.get("updatedAt"),
                                  terbit.get("source"),
                                  terbit.get("reason"))),
        "ok": terbit.get("version") == meta["config_version"]
        and terbit.get("updatedAt") == meta["updatedAt"]
        and terbit.get("source") == meta["source"]
        and terbit.get("reason") == meta["reason"]})
    hilang = [s for s in config_store._SECTIONS
              if s != "meta" and s not in terbit]
    checks.append({
        "label": "setiap bagian _SECTIONS selain meta terbit "
                 "dengan kunci yang sama",
        "expected": "0 bagian hilang dari %d bagian"
                    % len(config_store._SECTIONS),
        "actual": ("hilang %s; terbit %s"
                   % (hilang, sorted(terbit.keys()))),
        "ok": not hilang})
    checks.append({
        "label": "profil_perangkat terbit verbatim (regresi "
                 "E-34: baris ini yang tertinggal)",
        "expected": repr(cfg["profil_perangkat"]),
        "actual": repr(terbit.get("profil_perangkat")),
        "ok": terbit.get("profil_perangkat")
        == cfg["profil_perangkat"]})
    checks.append({
        "label": "olahraga terbit sebagai subset kategori saja "
                 "(D28: types/tampilan tidak ikut)",
        "expected": "kunci olahraga == {'kategori'}",
        "actual": ("kunci %s; %d kategori"
                   % (sorted((terbit.get("olahraga") or {}).keys()),
                      len((terbit.get("olahraga") or {})
                          .get("kategori") or []))),
        "ok": set((terbit.get("olahraga") or {}).keys())
        == {"kategori"}
        and len((terbit.get("olahraga") or {}).get("kategori")
                or []) > 0})
    return _result("T150", "Pengawal E-34: setiap bagian "
                   "_SECTIONS terbit di public_config() "
                   "(config_store)", "Konfigurasi",
                   checks, t)
