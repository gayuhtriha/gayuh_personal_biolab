# Bagian 07 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


def bangun_klinis(con, tanggal, jalur, hr_maks, kebutuhan,
                  meta=None, snapshot=None):
    """`tanggal` = BATAS DATA (hari lengkap terakhir); cap waktu
    dari `meta`."""
    h = hitung_klinis(con, tanggal)
    life = ambil_life_events(con, h["awal"], h["akhir"])
    records = ambil_health_records(con)
    cerita = []
    if meta is not None:
        # D184-G Bagian 3a + Bagian 1: rentang klinis penuh &
        # identitas perangkat untuk lencana header.
        meta["rentang_teks"] = (f"{fmt_tanggal(h['awal'])} – "
                                f"{fmt_tanggal(h['akhir'])} "
                                f"({h['n_hari']} hari)")
        meta["perangkat_teks"] = teks_perangkat(snapshot)
        cerita.append(pita_sampul(
            "Ringkasan Dokter",
            "Data jam Garmin milik saya — untuk "
            "dibawa saat konsultasi", meta))
        cerita.append(Spacer(1, 3 * mm))
    else:
        cerita.append(P("Doctor Brief - Ringkasan untuk Dokter",
                        "judul"))
        cerita.append(P(
            f"Data jam Garmin milik saya, "
            f"{fmt_tanggal(h['awal'])} - {fmt_tanggal(h['akhir'])} "
            f"({h['n_hari']} hari tercatat)", "subjudul"))
    cerita.append(P(
        "Catatan cakupan: format ini dirancang untuk tren 90 "
        "hari; data yang tersedia saat ini baru "
        f"{h['n_hari']} hari, dan seluruh angka di bawah hanya "
        "mencakup rentang itu. Dokumen ini adalah ringkasan data "
        "perangkat yang dapat dipakai (wearable), BUKAN diagnosis "
        "medis dan bukan pengganti pemeriksaan langsung.", "kecil"))
    # D184-G Bagian 3a: judul + tabel tren dikunci utuh.
    baris = [[kepala_tabel("Bulan"), kepala_tabel("Hari"),
              kepala_tabel("Detak istirahat"),
              kepala_tabel("HRV malam"), kepala_tabel("Tidur"),
              kepala_tabel("Body Battery"),
              kepala_tabel("Stres"), kepala_tabel("Oksigen tidur")]]
    for m, g in h["per_bulan"].items():
        y, bln = m.split("-")
        label_bulan = (f"{BULAN_PANJANG_ID[int(bln) - 1]} {y}"
                       + (" (sebagian)" if g["n"] < 28 else ""))
        baris.append([
            P(label_bulan, "sel_kecil"), P(fmt_bulat(g["n"]),
                                           "sel_kecil"),
            P(fmt_angka(g["rhr"], 0) + " bpm", "sel_kecil"),
            P(fmt_angka(g["hrv"], 0) + " ms", "sel_kecil"),
            P(fmt_jam_desimal(g["tidur"]), "sel_kecil"),
            P(fmt_angka(g["bb"], 0), "sel_kecil"),
            P(fmt_angka(g["stres"], 0), "sel_kecil"),
            P(fmt_angka(g["spo2"], 1) + " %", "sel_kecil")])
    t = h["total"]
    baris.append([
        P(f"Seluruh periode ({h['n_hari']} hari)", "sel_b"),
        P(fmt_bulat(t["n"]), "sel_kecil"),
        P(fmt_angka(t["rhr"], 0) + " bpm", "sel_kecil"),
        P(fmt_angka(t["hrv"], 0) + " ms", "sel_kecil"),
        P(fmt_jam_desimal(t["tidur"]), "sel_kecil"),
        P(fmt_angka(t["bb"], 0), "sel_kecil"),
        P(fmt_angka(t["stres"], 0), "sel_kecil"),
        P(fmt_angka(t["spo2"], 1) + " %", "sel_kecil")])
    cerita.append(KeepTogether([
        P("Tren fisiologi per bulan (rata-rata)", "h2"),
        tabel(baris, [34 * mm, 12 * mm, 24 * mm, 20 * mm,
                      22 * mm, 24 * mm, 14 * mm, 30 * mm])]))
    # D183-G Klinis-1: panel multi-sinyal sejajar waktu seluruh
    # riwayat + penanda titik perubahan & episode penting.
    # D184-G Bagian 3a: judul + panel dikunci utuh.
    _penanda_tgl, _penanda_teks = penanda_klinis(
        con, snapshot, h["awal"], h["akhir"])
    _derived_akhir = ambil_derived(con, tanggal.isoformat())
    _pita_hrv_klinis = None
    _dh = _derived_akhir.get("hrv") or {}
    if _dh.get("baseline") is not None and _dh.get("sd_robust"):
        _pita_hrv_klinis = (_dh["baseline"], _dh["sd_robust"])
    cerita.append(KeepTogether([
        P("Panel klinis multi-sinyal (seluruh riwayat)", "h2"),
        GrafikPanelKlinis(
            h["hari"], penanda=_penanda_tgl, pita_hrv=_pita_hrv_klinis,
            lebar=180 * mm)]))
    for _pt in _penanda_teks[:4]:
        cerita.append(P(f"• {_pt}", "kecil"))
    # D183-G Klinis-2: rentang persentil tanda vital.
    # D184-G Bagian 3a: judul + grafik dikunci utuh.
    _metrik_persentil = [
        ("Detak istirahat", "resting_hr", "bpm"),
        ("HRV malam", "hrv_last_night", "ms"),
        ("Durasi tidur", "tidur_jam", "jam"),
        ("Oksigen tidur", "sleep_avg_spo2", "%"),
        ("Napas tidur", "respirasi_tidur", "x/mnt"),
        ("Body Battery tertinggi", "bb_max", "poin"),
    ]
    _baris_persentil = []
    for _label_p, _kunci_p, _satuan_p in _metrik_persentil:
        _nilai_p = [b.get(_kunci_p) for b in h["hari"]]
        _baris_persentil.append({
            "label": _label_p, "p10": persentil(_nilai_p, 10),
            "median": median_atau_none(_nilai_p),
            "p90": persentil(_nilai_p, 90), "satuan": _satuan_p,
            "n": len([v for v in _nilai_p if v is not None])})
    cerita.append(KeepTogether([
        P("Rentang tanda vital (P10 – nilai tengah – P90)", "h2"),
        GrafikPersentil(_baris_persentil)]))
    cerita.append(P(
        "Persentil dihitung dari seluruh hari tercatat pada "
        "rentang ini: 80% hari berada di dalam batang biru "
        "muda; titik biru = nilai tengah.", "kecil"))
    # D183-G Klinis-3: metrik kardiorespirasi objektif FP-02/03.
    _fp02k = teks_fp02_mingguan(snapshot)
    if _fp02k:
        cerita.append(P(_fp02k))
    _fp03k = teks_fp03(snapshot)
    if _fp03k:
        cerita.append(P(_fp03k))
    # --- v2: catatan ekstrem 30 hari + arsitektur + pola ---
    hari30 = h["hari"][-30:]
    def ekstrem(kolom, terbesar=True, syarat=None):
        calon = [b for b in hari30
                 if b.get(kolom) is not None
                 and (syarat is None or syarat(b))]
        if not calon:
            return None
        return (max if terbesar else min)(calon, key=lambda b: b[kolom])
    baris_ek = [[kepala_tabel("Catatan ekstrem 30 hari terakhir"),
                 kepala_tabel("Nilai"), kepala_tabel("Tanggal")]]
    kandidat_ek = []
    b = ekstrem("hrv_last_night", True)
    if b:
        kandidat_ek.append(("HRV tertinggi",
                            fmt_angka(b["hrv_last_night"], 0) + " ms", b))
    b = ekstrem("resting_hr", False)
    if b:
        kandidat_ek.append(("Detak istirahat terendah",
                            fmt_angka(b["resting_hr"], 0) + " bpm", b))
    b = ekstrem("sleep_seconds", True)
    if b:
        kandidat_ek.append(("Tidur terpanjang",
                            fmt_jam_dari_detik(b["sleep_seconds"]), b))
    b = ekstrem("sleep_seconds", False,
                syarat=lambda x: (x.get("sleep_seconds") or 0) > 0)
    if b:
        kandidat_ek.append(("Tidur tersingkat (malam tercatat)",
                            fmt_jam_dari_detik(b["sleep_seconds"]), b))
    b = ekstrem("steps", True)
    if b:
        kandidat_ek.append(("Langkah terbanyak",
                            fmt_bulat(b["steps"]) + " langkah", b))
    b = ekstrem("stress_avg", True)
    if b:
        kandidat_ek.append(("Stres rata-rata tertinggi",
                            fmt_angka(b["stress_avg"], 0) + " poin", b))
    for nama, nilai, b in kandidat_ek:
        baris_ek.append([P(nama, "sel_kecil"), P(nilai, "sel_kecil"),
                         P(fmt_tanggal(b["_date"]), "sel_kecil")])
    if len(baris_ek) > 1:
        cerita.append(tabel(baris_ek, [72 * mm, 54 * mm, 54 * mm]))
    tahap30 = tahap_tidur(con, tanggal - timedelta(days=29), tanggal)
    if tahap30:
        cerita.append(P(
            f"<b>Arsitektur tidur (nilai tengah 30 hari):</b> "
            f"dalam {fmt_angka(tahap30['persen']['dalam'], 1)} %, "
            f"ringan {fmt_angka(tahap30['persen']['ringan'], 1)} %, "
            f"REM {fmt_angka(tahap30['persen']['rem'], 1)} %, "
            f"terbangun {fmt_angka(tahap30['persen']['terbangun'], 1)} "
            f"% ({tahap30['malam']} malam tercatat)."))
    pola = pola_terbit(snapshot, 3)
    if pola:
        cerita.append(P("Pola yang terbukti di data saya "
                        "(ringkas)", "h3"))
        for p in pola:
            cerita.append(P(f"• {kutipan_pola_singkat(p, klinis=True)}"))
        cerita.append(P(
            "Pola di atas lulus gerbang statistik proyek (selang "
            "kepercayaan 95% + koreksi uji berganda) atas data "
            "jam saya sendiri — korelasi berulang, bukan "
            "diagnosis dan bukan sebab-akibat.", "kecil"))
    # Tanpa PageBreak paksa di sini (D183-G Bagian 2e): isi
    # mengalir padat agar tidak ada halaman terakhir yang hampir
    # kosong; total klinis ditargetkan padat 2-3 halaman.
    cerita.append(P("Linimasa kejadian hidup", "h2"))
    if life:
        for e in life:
            cerita.append(P(_baris_life_event(e)))
    else:
        cerita.append(P(
            "Belum ada catatan kejadian hidup (episode sakit, "
            "cedera, perjalanan, dan sejenisnya) pada periode "
            "ini."))
    # D183-G Klinis-4: periode makro (medan aman saja; kolom
    # catatan bebas TIDAK dirender).
    try:
        import macro_periods as _mp
        _periode = _mp.daftar_periode(con)
    except Exception:
        _periode = []
    cerita.append(P("Periode khusus tertanda (makro)", "h3"))
    if _periode:
        for _per in _periode:
            cerita.append(P(
                f"{fmt_tanggal(date.fromisoformat(_per['start_date']))}"
                f" – {fmt_tanggal(date.fromisoformat(_per['end_date']))}"
                f": {_per.get('label') or _per.get('regime_type') or '-'}"
                f" ({_per.get('regime_type') or '-'})"))
    else:
        cerita.append(P(
            "Tidak ada periode khusus tertanda pada data saat "
            "ini (tabel periode makro memang masih kosong)."))
    cerita.append(P("Hasil pemeriksaan tercatat (MCU / lab)", "h2"))
    if records:
        baris2 = [[kepala_tabel("Tanggal"),
                   kepala_tabel("Parameter"),
                   kepala_tabel("Nilai"),
                   kepala_tabel("Rujukan")]]
        for r in records:
            nilai = (fmt_angka(r["nilai_angka"], 2)
                     if r["nilai_angka"] is not None
                     else (r["nilai_teks"] or "-"))
            ruj = ""
            if r["rujukan_min"] is not None \
                    or r["rujukan_maks"] is not None:
                ruj = (f"{fmt_angka(r['rujukan_min'], 1)} - "
                       f"{fmt_angka(r['rujukan_maks'], 1)}")
            baris2.append([
                P(fmt_tanggal(date.fromisoformat(r["tanggal"])),
                  "sel"),
                P(r["parameter"], "sel"),
                P(f"{nilai} {r['satuan'] or ''}".strip(), "sel"),
                P(ruj or "-", "sel")])
        cerita.append(tabel(baris2, [32 * mm, 62 * mm, 42 * mm,
                                     44 * mm]))
    else:
        # D183-G Bagian 2e: keadaan kosong MCU yang rapi & jujur
        # - satu baris utuh tanpa garis kolom patah, tanpa
        # paragraf penjelasan di dalam sel tabel.
        _kosong = Table(
            [[P("belum ada data MCU tercatat — tabel ini terisi "
                "otomatis begitu hasil pemeriksaan dimasukkan "
                "ke sistem.", "sel")]],
            colWidths=[180 * mm], hAlign="LEFT")
        _kosong.setStyle(TableStyle([
            ("BOX", (0, 0), (-1, -1), 0.4, WARNA["garis"]),
            ("BACKGROUND", (0, 0), (-1, -1),
             colors.HexColor("#F8FAFC")),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        cerita.append(_kosong)
    # --- WP-9 (D179-G, FP-07): tabel delta longitudinal MCU ---
    # Hanya bila >= 2 tanggal pemeriksaan tercatat: perubahan
    # angka lab (pemeriksaan pertama -> terakhir) berdampingan
    # perubahan kebiasaan wearable jendela 90 hari sebelumnya.
    # Hitungan milik FP-07 (plugins/trajektori_klinis_mcu) —
    # laporan hanya merender bloknya; gagal hitung = bagian ini
    # dilewati jujur, laporan tetap terbit.
    try:
        from plugins import trajektori_klinis_mcu as _fp07
        _traj = _fp07.compute_block(con)
    except Exception:
        _traj = None
    _delta = ((_traj or {}).get("data") or {}).get(
        "deltaLongitudinal") or []
    if _delta:
        cerita.append(P(
            "Perubahan hasil pemeriksaan vs kebiasaan dari jam "
            "(trajektori klinis)", "h2"))
        cerita.append(P(
            "Setiap baris membandingkan pemeriksaan pertama dan "
            "terakhir untuk parameter yang sama. Kolom delta "
            "wearable adalah perubahan nilai tengah/rata-rata "
            "kebiasaan pada 90 hari sebelum masing-masing "
            "tanggal pemeriksaan — berdampingan, BUKAN bukti "
            "sebab-akibat."))
        baris_d = [[kepala_tabel("Parameter"),
                    kepala_tabel("Δ Lab"),
                    kepala_tabel("Δ Detak istirahat"),
                    kepala_tabel("Δ HRV"),
                    kepala_tabel("Δ Tidur (jam)")]]
        for d in _delta:
            dw = d.get("deltaWearable") or {}
            satuan = f" {d['satuan']}" if d.get("satuan") else ""
            baris_d.append([
                P(d["parameter"], "sel"),
                # D185-G Bagian 2a: pemisah kata "ke" (bukan panah
                # Unicode) agar dua angka tidak menyatu.
                P(f"{fmt_angka(d['nilaiDari'], 2)} ke "
                  f"{fmt_angka(d['nilaiKe'], 2)}{satuan} "
                  f"({fmt_angka(d['deltaBiomarker'], 2)})", "sel"),
                P(fmt_angka(dw.get("medianRhr"), 1) + " bpm",
                  "sel"),
                P(fmt_angka(dw.get("medianHrv"), 1) + " ms",
                  "sel"),
                P(fmt_angka(dw.get("rata2JamTidur"), 2), "sel")])
        cerita.append(tabel(baris_d, [44 * mm, 52 * mm, 30 * mm,
                                      24 * mm, 30 * mm]))
    # Lembar 2 berlanjut: pertanyaan untuk dokter (tanpa
    # PageBreak agar total tetap 2 halaman).
    cerita.append(P("Lembar Pertanyaan untuk Dokter", "judul"))
    cerita.append(P(
        "Pertanyaan berikut disusun otomatis dari angka yang "
        "benar-benar tercatat pada periode ini, agar kunjungan "
        "lebih terarah. Silakan coret atau tambah sesuai "
        "kebutuhan.", "subjudul"))
    cerita.append(Spacer(1, 3 * mm))
    # Konteks temuan menonjol untuk lembar pertanyaan (D183-G
    # Klinis-6) dari blok snapshot resmi.
    _fp06b = _blok_plugin(snapshot, "detektorOverreaching") or {}
    _fp02b = _blok_plugin(snapshot, "kecerdasanIntermiten") or {}
    _lag02 = (((_fp02b.get("data") or {}).get("sesiTerakhir") or {})
              .get("lagPendinginanJam"))
    _konteks_soal = {
        "fp06_menyala": bool(
            ((_fp06b.get("data") or {}).get("sinyalSaturasiParasimpatik"))),
        "lag_pendinginan_jam": _lag02,
        "titik_perubahan": [
            fmt_tanggal(date.fromisoformat(t["tanggalTitik"]))
            for t in temuan_pergeseran(snapshot)[:1]
            if t.get("tanggalTitik")],
    }
    for i, soal in enumerate(
            pertanyaan_dokter(h, kebutuhan, _konteks_soal), 1):
        cerita.append(P(f"<b>{i}.</b> {soal}"))
        cerita.append(Spacer(1, 2.5 * mm))
    cerita.append(P("Catatan bahasa", "h2"))
    cerita.append(P(
        "Seluruh dokumen ini memakai bahasa non-diagnostik: "
        "angka digambarkan sebagai tercatat, rata-rata, atau "
        "berada pada kisaran tertentu, tanpa menyimpulkan "
        "penyakit atau kondisi medis apa pun. Penilaian klinis "
        "sepenuhnya berada pada dokter yang memeriksa."))
    cerita.append(P(
        f"Sumber data: basis data riwayat Gayuh BioLab Graph "
        f"(history.db), rentang {fmt_tanggal(h['awal'])} - "
        f"{fmt_tanggal(h['akhir'])}, {h['n_hari']} hari. Tren 1 "
        f"tahun belum bisa ditampilkan karena data baru dimulai "
        f"{fmt_tanggal(h['awal'])}.", "kecil"))
    if meta is not None:
        cerita.append(P(
            f"Data sampai {meta['data_sampai_teks']} (hari "
            f"lengkap terakhir; data hari berjalan tidak pernah "
            f"dimasukkan). Dibuat {meta['dibuat_teks']}. "
            f"{meta['sinkron_teks']}.", "kecil"))
    doc, kanvas = _dokumen(jalur, "Ringkasan Dokter", meta or {},
                           klinis=True)
    doc.build(cerita, canvasmaker=kanvas)
    return _info_pdf(jalur)


# ------------------------------------------------------------------
# Info PDF + CLI
# ------------------------------------------------------------------

def _info_pdf(jalur):
    """(halaman, byte) PDF yang baru dibangun, dihitung dari
    berkasnya sendiri (pypdf bila ada; fallback hitung penanda
    halaman reportlab)."""
    data = Path(jalur).read_bytes()
    halaman = None
    try:
        from pypdf import PdfReader
        import io
        halaman = len(PdfReader(io.BytesIO(data)).pages)
    except Exception:
        halaman = data.count(b"/Type /Page") - data.count(
            b"/Type /Pages")
        if halaman <= 0:
            halaman = data.count(b"/Type /Page")
    return halaman, len(data)


PEMBANGUN = {
    "mingguan": bangun_mingguan,
    "bulanan": bangun_bulanan,
    "klinis": bangun_klinis,
}


def pangkas_retensi(folder, jenis, maks=RETENSI_MAKS):
    """Retensi folder sajian: simpan maksimal `maks` berkas
    terakhir per format; berkas tertua dihapus. Nama berkas
    memuat tanggal ISO sehingga urutan nama = urutan waktu.
    Aman dipanggil dari folder mana pun (termasuk folder temp
    pengujian): hanya berkas berpola nama resmi yang disentuh."""
    awalan = AWALAN_BERKAS[jenis] + "_"
    try:
        berkas = sorted(Path(folder).glob(awalan + "*.pdf"))
    except Exception:
        return 0
    terhapus = 0
    if len(berkas) > maks:
        for lama in berkas[:-maks]:
            try:
                lama.unlink()
                terhapus += 1
            except OSError:
                pass
    return terhapus


def perbarui_penunjuk_laporan(folder, jenis, jalur, byte_, data_sampai,
                              sync_id=None):
    """WP-1 (Transformasi v3.0, D170-G): tulis/perbarui
    laporan_terbaru.json di folder keluaran yang sama sesudah sebuah
    PDF dibuat. Isinya per format (mingguan/bulanan/klinis): nama
    berkas terbaru, ukuran byte, SHA-256, dan batas tanggal data
    (data_sampai = hari lengkap terakhir yang dipakai laporan).
    Entri format lain yang sudah ada dipertahankan apa adanya.
    Space membaca PDF HANYA lewat penunjuk ini (privileged
    readReportPdf) — tidak ada lagi tanggal mati di kode Space.
    Penulisan atomik (berkas sementara + replace) agar pembaca tidak
    pernah melihat penunjuk setengah jadi. Mengembalikan jalur
    penunjuk."""
    folder = Path(folder)
    jalur = Path(jalur)
    penunjuk = folder / "laporan_terbaru.json"
    data = {}
    if penunjuk.exists():
        try:
            lama = json.loads(penunjuk.read_text(encoding="utf-8"))
            if isinstance(lama, dict):
                data = lama
        except Exception:
            data = {}
    data[jenis] = {
        "berkas": jalur.name,
        "byte": int(byte_),
        "sha256": hashlib.sha256(jalur.read_bytes()).hexdigest(),
        "data_sampai": (data_sampai.isoformat()
                        if hasattr(data_sampai, "isoformat")
                        else str(data_sampai)),
        # D183-G Bagian 1a: id sinkron lulus terakhir saat
        # pembuatan — dasar pemeriksaan kesegaran Bagian 1d.
        "sync_id": sync_id,
        "diperbarui_pada": datetime.now(ZONA).isoformat(),
    }
    tmp = penunjuk.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                   encoding="utf-8")
    tmp.replace(penunjuk)
    return penunjuk


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Mesin laporan PDF M13 Gayuh BioLab Graph "
                    "(mandiri dari history.db).")
    ap.add_argument("--jenis", required=True,
                    choices=sorted(PEMBANGUN),
                    help="jenis laporan")
    ap.add_argument("--tanggal", required=True,
                    help="tanggal PEMBUATAN laporan YYYY-MM-DD "
                         "(Asia/Jakarta); data yang dipakai "
                         "berhenti di hari lengkap terakhir "
                         "(tanggal pembuatan - 1 hari)")
    ap.add_argument("--keluaran", required=True,
                    help="jalur berkas PDF keluaran")
    ap.add_argument("--db", default=str(DB_BAKU),
                    help="jalur history.db (bawaan: history.db di "
                         "folder skrip ini)")
    ap.add_argument("--snapshot", default=None,
                    help="jalur snapshot.json (bawaan: di samping "
                         "basis data, lalu di samping skrip ini)")
    ap.add_argument("--info", action="store_true",
                    help="cetak JSON {jenis, tanggal, halaman, "
                         "byte, jalur} ke stdout")
    args = ap.parse_args(argv)
    try:
        tanggal = date.fromisoformat(args.tanggal)
    except ValueError:
        raise SystemExit(f"tanggal tidak sah: {args.tanggal!r} "
                         "(format YYYY-MM-DD)")
    jalur_db = Path(args.db)
    if not jalur_db.exists():
        raise SystemExit(f"history.db tidak ditemukan: {jalur_db}")
    jalur = Path(args.keluaran)
    jalur.parent.mkdir(parents=True, exist_ok=True)
    hr_maks, kebutuhan = muat_kalibrasi()
    con = buka_db(jalur_db)
    sync_id_terkini = None
    try:
        meta = ambil_meta(con, tanggal)
        sync_id_terkini = meta.get("sync_id")
        if meta["data_sampai"] is None:
            raise SystemExit(
                "belum ada data harian sampai hari lengkap "
                f"terakhir ({meta['batas_data'].isoformat()}); "
                "laporan tidak dibuat dari data hari berjalan "
                "yang belum selesai")
        snapshot = muat_snapshot(args.snapshot, jalur_db)
        PEMBANGUN[args.jenis](con, meta["data_sampai"], jalur,
                              hr_maks, kebutuhan, meta, snapshot)
    finally:
        con.close()
    terhapus = pangkas_retensi(jalur.parent, args.jenis)
    halaman, byte = _info_pdf(jalur)
    # WP-1: penunjuk laporan terbaru diperbarui pada folder keluaran
    # yang sama (sesudah retensi, agar yang ditunjuk pasti bertahan).
    perbarui_penunjuk_laporan(jalur.parent, args.jenis, jalur, byte,
                              meta["data_sampai"],
                              sync_id=sync_id_terkini)
    info = {"jenis": args.jenis, "tanggal": args.tanggal,
            "halaman": halaman, "byte": byte,
            "jalur": str(jalur),
            "data_sampai": meta["data_sampai"].isoformat(),
            "sync_id": sync_id_terkini,
            "retensi_terhapus": terhapus}
    if args.info:
        print(json.dumps(info, ensure_ascii=False))
    else:
        print(f"{args.jenis} {args.tanggal}: {halaman} halaman, "
              f"{byte} byte -> {jalur} "
              f"(data sampai {info['data_sampai']}; retensi "
              f"menghapus {terhapus} berkas lama)")
    return info


# CATATAN D183-G: guard `if __name__ == "__main__": main()` TIDAK
# lagi di sini - sejak facade memuat bagian 08-10 SESUDAH bagian
# ini, guard di sini akan menembakkan main() sebelum bagian
# 08-10 sempat dimuat. Guard kini di facade report_engine.py
# sesudah seluruh bagian dimuat.
