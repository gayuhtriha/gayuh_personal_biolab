# Bagian 02 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


class GrafikSebar(Flowable):
    """Sebar vektor satu pasangan metrik dengan garis nilai tengah
    kedua sumbu (kuadran) + anotasi jumlah titik dan nilai r."""

    def __init__(self, titik, label_x, label_y, r, lebar=170 * mm,
                 tinggi=68 * mm):
        super().__init__()
        self.titik = titik  # list (x, y)
        self.label_x, self.label_y, self.r = label_x, label_y, r
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, y0, x1, y1 = 34, 18, self.width - 10, self.height - 16
        if not self.titik:
            c.setFont("Helvetica", 9)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0, y0 + 20, "Belum ada pasangan data yang lengkap.")
            return
        xs = [t[0] for t in self.titik]
        ys = [t[1] for t in self.titik]
        xmin, xmax = min(xs), max(xs)
        ymin, ymax = min(ys), max(ys)
        if xmax == xmin:
            xmax = xmin + 1
        if ymax == ymin:
            ymax = ymin + 1
        pad_x, pad_y = (xmax - xmin) * 0.08, (ymax - ymin) * 0.08
        xmin -= pad_x
        xmax += pad_x
        ymin -= pad_y
        ymax += pad_y

        def X(v):
            return x0 + (v - xmin) / (xmax - xmin) * (x1 - x0)

        def Y(v):
            return y0 + (v - ymin) / (ymax - ymin) * (y1 - y0)

        med_x = statistics.median(xs)
        med_y = statistics.median(ys)
        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        c.rect(x0, y0, x1 - x0, y1 - y0, stroke=1, fill=0)
        c.setDash(3, 2)
        c.line(X(med_x), y0, X(med_x), y1)
        c.line(x0, Y(med_y), x1, Y(med_y))
        c.setDash()
        c.setFillColor(WARNA["biru"])
        for (vx, vy) in self.titik:
            c.circle(X(vx), Y(vy), 2.4, stroke=0, fill=1)
        c.setFillColor(WARNA["teks"])
        c.setFont("Helvetica", 7)
        c.drawString(x0, self.height - 9,
                     f"{self.label_y} terhadap {self.label_x} - "
                     f"{len(self.titik)} hari, kekuatan hubungan "
                     f"rho = {fmt_angka(self.r, 2) if self.r is not None else '-'}")
        c.drawCentredString((x0 + x1) / 2, y0 - 11, self.label_x)
        c.saveState()
        c.translate(9, (y0 + y1) / 2)
        c.rotate(90)
        c.drawCentredString(0, 0, self.label_y)
        c.restoreState()
        c.setFont("Helvetica", 6.5)
        c.setFillColor(WARNA["redup"])
        c.drawString(x0 + 2, y0 + 3, fmt_angka(xmin, 1))
        c.drawRightString(x1 - 2, y0 + 3, fmt_angka(xmax, 1))


class GrafikTren(Flowable):
    """Dua garis tren vektor (skala bersama 0-maks) untuk Doctor
    Brief: HRV (ms) dan detak istirahat (bpm) seluruh rentang."""

    def __init__(self, hari, lebar=170 * mm, tinggi=58 * mm):
        super().__init__()
        self.hari = hari
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, y0, x1, y1 = 28, 15, self.width - 8, self.height - 14
        nilai = [h["hrv"] for h in self.hari if h["hrv"] is not None] \
            + [h["rhr"] for h in self.hari if h["rhr"] is not None]
        maks = max(nilai + [100]) * 1.1

        def Y(v):
            return y0 + (v / maks) * (y1 - y0)

        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        for f in (0, 0.5, 1.0):
            y = y0 + f * (y1 - y0)
            c.line(x0, y, x1, y)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawRightString(x0 - 3, y - 2, fmt_bulat(maks * f))
        n = max(len(self.hari), 1)
        for kunci, warna in (("hrv", WARNA["aksen"]),
                             ("rhr", WARNA["merah"])):
            titik = [(x0 + (x1 - x0) * i / max(n - 1, 1), Y(h[kunci]))
                     for i, h in enumerate(self.hari)
                     if h.get(kunci) is not None]
            if len(titik) >= 2:
                c.setStrokeColor(warna)
                c.setLineWidth(1.1)
                p = c.beginPath()
                p.moveTo(*titik[0])
                for xy in titik[1:]:
                    p.lineTo(*xy)
                c.drawPath(p, stroke=1, fill=0)
        if self.hari:
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0, y0 - 10, self.hari[0]["label"])
            c.drawRightString(x1, y0 - 10, self.hari[-1]["label"])
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["aksen"])
        c.drawString(x0, self.height - 8, "garis hijau: HRV malam (ms)")
        c.setFillColor(WARNA["merah"])
        c.drawString(x0 + 130, self.height - 8,
                     "garis merah: detak jantung istirahat (bpm)")


# ------------------------------------------------------------------
# Akses data (read-only)
# ------------------------------------------------------------------

def buka_db(jalur_db):
    con = sqlite3.connect(f"file:{jalur_db}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    # WP-6: laporan membaca hr_series -> tempelkan series.db.
    try:
        import series_store as _ss
        _ss.attach_series(con, jalur_db, read_only=True)
    except Exception:
        pass
    return con


def muat_kalibrasi():
    """(hrMaks, kebutuhanTidurJam) dari config.json proyek; jatuh
    kembali ke nilai beku blueprint bila berkas tak terbaca."""
    try:
        cfg = json.loads(CONFIG_BAKU.read_text(encoding="utf-8"))
        pribadi = cfg.get("pribadi") or {}
        return (pribadi.get("hrMaks") or HR_MAKS_BAKU,
                pribadi.get("kebutuhanTidurJam")
                or KEBUTUHAN_TIDUR_JAM_BAKU)
    except Exception:
        return HR_MAKS_BAKU, KEBUTUHAN_TIDUR_JAM_BAKU


def _cfg_penuh():
    """config.json proyek utuh (untuk mesin beban_trimp);
    jatuh kembali ke nilai beku blueprint bila tak terbaca."""
    try:
        return json.loads(CONFIG_BAKU.read_text(encoding="utf-8"))
    except Exception:
        return {"pribadi": {"hrMaks": HR_MAKS_BAKU,
                            "kebutuhanTidurJam":
                                KEBUTUHAN_TIDUR_JAM_BAKU,
                            "hrOutlierBatas": 200}}


def seri_trimp_kanonis(con):
    """SI-22 (D142-G): satu-satunya sumber TRIMP laporan =
    beban_trimp (seri detak sesi) — mesin yang sama dengan
    aplikasi. Mengembalikan (peta {iso: TRIMP harian}, cfg)."""
    import beban_trimp as _bt
    cfg = _cfg_penuh()
    return _bt.daily_trimp(con, cfg), cfg


def hitung_tanpa_trimp(con, cfg, awal, akhir):
    """Jumlah sesi pada rentang yang tidak menghasilkan TRIMP
    menurut beban_trimp (sumber 'tanpa-hr': ditandai, bukan
    dihitung nol)."""
    import beban_trimp as _bt
    n = 0
    for a in ambil_aktivitas(con, awal, akhir):
        t, _s = _bt.session_trimp(con, cfg, a)
        if t is None:
            n += 1
    return n


def ambil_harian(con, awal, akhir):
    """Baris daily pada rentang inklusif -> {iso: dict}."""
    out = {}
    for r in con.execute(
            "SELECT * FROM daily WHERE date BETWEEN ? AND ? "
            "ORDER BY date", (awal.isoformat(), akhir.isoformat())):
        d = dict(r)
        d["_date"] = date.fromisoformat(d["date"])
        d["tidur_jam"] = (d["sleep_seconds"] / 3600.0
                          if d.get("sleep_seconds") else None)
        out[d["date"]] = d
    return out


def daftar_hari(awal, akhir):
    out = []
    d = awal
    while d <= akhir:
        out.append(d)
        d += timedelta(days=1)
    return out


def ambil_aktivitas(con, awal, akhir):
    out = []
    for r in con.execute(
            "SELECT * FROM activities WHERE "
            "substr(start_local, 1, 10) BETWEEN ? AND ? "
            "AND COALESCE(deleted_in_garmin, 0) = 0 "
            "ORDER BY start_local",
            (awal.isoformat(), akhir.isoformat())):
        d = dict(r)
        d["_date"] = date.fromisoformat(d["start_local"][:10])
        out.append(d)
    return out


def median_atau_none(nilai):
    v = [x for x in nilai if x is not None]
    return statistics.median(v) if v else None


def rata_atau_none(nilai):
    v = [x for x in nilai if x is not None]
    return (sum(v) / len(v)) if v else None


def korelasi_pearson(pasangan):
    """r Pearson dari list (x, y) lengkap; None bila tak terdefinisi."""
    n = len(pasangan)
    if n < 2:
        return None
    mx = sum(p[0] for p in pasangan) / n
    my = sum(p[1] for p in pasangan) / n
    sxx = sum((p[0] - mx) ** 2 for p in pasangan)
    syy = sum((p[1] - my) ** 2 for p in pasangan)
    if sxx == 0 or syy == 0:
        return None
    sxy = sum((p[0] - mx) * (p[1] - my) for p in pasangan)
    return sxy / math.sqrt(sxx * syy)


def label_keyakinan(n):
    """Confidence Guardrail blueprint -> (kode, label awam)."""
    if n < 4:
        return "data_belum_cukup", "data belum cukup"
    if n < 8:
        return "indikasi_awal", "indikasi awal"
    return "pola", "pola (data cukup banyak)"


# ------------------------------------------------------------------
# Pembantu v2: korelasi Spearman, cap waktu, snapshot, sampul, kaki
# ------------------------------------------------------------------

ZONA = ZoneInfo("Asia/Jakarta")
RETENSI_MAKS = 7
AWALAN_BERKAS = {
    "mingguan": "Laporan_Mingguan",
    "bulanan": "Laporan_Bulanan",
    "klinis": "Doctor_Brief",
}
NAMA_TAMPIL = {
    "mingguan": "Laporan 7 Hari",
    "bulanan": "Laporan Sebulan",
    "klinis": "Ringkasan Dokter",
}


def fmt_jam_waktu(dt):
    return dt.strftime("%H.%M")


def _peringkat(nilai):
    """Peringkat rata-rata untuk Spearman (seri berbagi peringkat)."""
    urut = sorted(range(len(nilai)), key=lambda i: nilai[i])
    hasil = [0.0] * len(nilai)
    i = 0
    while i < len(urut):
        j = i
        while j + 1 < len(urut) and nilai[urut[j + 1]] == nilai[urut[i]]:
            j += 1
        r = (i + j) / 2.0 + 1.0
        for k in range(i, j + 1):
            hasil[urut[k]] = r
        i = j + 1
    return hasil


def korelasi_spearman(pasangan):
    """rho Spearman dari list (x, y) lengkap; (None, n) bila tak
    terdefinisi. Tahan pencilan & hubungan tak lurus."""
    bersih = [(x, y) for x, y in pasangan
              if x is not None and y is not None]
    n = len(bersih)
    if n < 3:
        return None, n
    rx = _peringkat([x for x, _ in bersih])
    ry = _peringkat([y for _, y in bersih])
    r = korelasi_pearson(list(zip(rx, ry)))
    return r, n


def ambil_meta(con, tanggal_buat):
    """Dua cap waktu jujur + acuan sinkron terakhir.

    batas_data  = tanggal pembuatan - 1 hari (hari lengkap terakhir)
    data_sampai = tanggal data terakhir di basis data yang tidak
                  melewati batas itu (None bila belum ada)
    """
    batas = tanggal_buat - timedelta(days=1)
    try:
        baris = con.execute(
            "SELECT MAX(date) FROM daily WHERE date <= ?",
            (batas.isoformat(),)).fetchone()
        data_sampai = (date.fromisoformat(baris[0])
                       if baris and baris[0] else None)
    except sqlite3.Error:
        data_sampai = None
    dibuat = datetime.now(ZONA)
    sinkron_teks = "belum ada catatan sinkron"
    try:
        s = con.execute(
            "SELECT id, finished_at, status, gate FROM sync_log "
            "ORDER BY id DESC LIMIT 1").fetchone()
    except sqlite3.Error:
        s = None
    if s:
        potongan = [f"Sinkron terakhir: #{s[0]}"]
        try:
            dt = datetime.fromisoformat(s[1])
            potongan.append(f"selesai {fmt_tanggal(dt.date())} pukul "
                            f"{fmt_jam_waktu(dt)} WIB")
        except Exception:
            pass
        if s[2]:
            potongan.append(f"status {s[2]}")
        gerbang = {"lulus": "lulus",
                   "peringatan": "lulus dengan peringatan",
                   "gagal": "tidak lulus"}.get(s[3] or "", s[3] or "")
        if gerbang:
            potongan.append(f"gerbang {gerbang}")
        sinkron_teks = " · ".join(potongan)
    return {
        "tanggal_buat": tanggal_buat,
        "batas_data": batas,
        "data_sampai": data_sampai,
        "dibuat_teks": (f"{fmt_tanggal_panjang(dibuat.date())} pukul "
                        f"{fmt_jam_waktu(dibuat)} WIB"),
        "dibuat_singkat": (f"{fmt_tanggal(dibuat.date())}, "
                           f"{fmt_jam_waktu(dibuat)} WIB"),
        "data_sampai_teks": (fmt_tanggal_panjang(data_sampai)
                             if data_sampai else "-"),
        "data_sampai_singkat": (fmt_tanggal(data_sampai)
                                if data_sampai else "-"),
        "sinkron_teks": sinkron_teks,
    }


def muat_snapshot(jalur_arg, jalur_db):
    """Snapshot aplikasi (pola terbit, wawasan, pelatih tidur,
    pergeseran, fokus beban). Toleran: tidak ada/rusak -> None."""
    calon = []
    if jalur_arg:
        calon.append(Path(jalur_arg))
    calon += [Path(jalur_db).parent / "snapshot.json",
              HOME / "snapshot.json"]
    for jalur in calon:
        try:
            if jalur.exists():
                data = json.loads(jalur.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    return data
        except Exception:
            continue
    return None


def pola_terbit(snapshot, maks):
    """Pola penghubung kejadian yang LULUS gerbang statistik
    proyek, terkuat dulu."""
    if not snapshot:
        return []
    blok = snapshot.get("penghubungKejadian") or {}
    daftar = [p for p in (blok.get("pola") or blok.get("polaTerbit")
                          or [])
              if isinstance(p, dict) and p.get("kalimat")]
    daftar.sort(key=lambda p: -abs(float(p.get("kekuatan") or 0)))
    return daftar[:maks]


def kutipan_pola_singkat(p, klinis=False):
    """Bentuk kutip pola yang mematuhi aturan pakai blok
    penghubung kejadian: memuat frasa wajib 'pola yang berulang
    di datamu' (atau 'pola yang berulang pada data ini' untuk
    dokumen klinis — D185-G Bagian 3b), jumlah pasangan hari,
    dan satu contoh tanggal — tanpa mengulang kalimat lengkap
    dua kali."""
    contoh = p.get("contohTanggal") or []
    tgl = None
    if contoh:
        pertama = contoh[0]
        tgl = pertama.get("tanggal") if isinstance(pertama, dict) \
            else pertama
    potongan = [("pola yang berulang pada data ini" if klinis
                 else "pola yang berulang di datamu")]
    if p.get("jumlahPasangan"):
        potongan.append(f"dari {fmt_bulat(p['jumlahPasangan'])} "
                        "pasangan hari")
    if tgl:
        try:
            potongan.append(
                f"contoh {fmt_tanggal(date.fromisoformat(str(tgl)))}")
        except Exception:
            pass
    return (f"{p['kalimat'].rstrip('.')} "
            f"({'; '.join(potongan)}).")


def wawasan_terpilih(snapshot, maks):
    """Item wawasan mesin insight. Item 'skenario-hutang-7hari'
    dikecualikan: kartunya dihapus user (2026-12-02) dan tidak
    dihidupkan lagi di permukaan mana pun."""
    if not snapshot:
        return []
    blok = snapshot.get("wawasanAtAGlance")
    daftar = (blok.get("item") if isinstance(blok, dict)
              else blok) or []
    hasil = []
    for item in daftar:
        if not isinstance(item, dict):
            continue
        if item.get("id") == "skenario-hutang-7hari":
            continue
        if item.get("judul") and item.get("ringkasan"):
            hasil.append(item)
    return hasil[:maks]


def pita_sampul(judul, sub, meta):
    """Pita sampul gelap ringkas: judul + periode di kiri; dua cap
    waktu + acuan sinkron di kanan."""
    kiri = [Paragraph(judul, GAYA["pita_judul"]),
            Paragraph(sub, GAYA["pita_sub"])]
    kanan = Paragraph(
        f"Data sampai: <b>{meta['data_sampai_teks']}</b><br/>"
        f"Dibuat: {meta['dibuat_teks']}<br/>"
        f"{meta['sinkron_teks']}", GAYA["pita_cap"])
    t = Table([[kiri, kanan]], colWidths=[102 * mm, 78 * mm],
              hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), WARNA["judul"]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return t


def garis_hijau():
    return HRFlowable(width="100%", thickness=0.7, color=WARNA["aksen"],
                      spaceBefore=2, spaceAfter=2)


class KanvasBernomor(pdf_canvas.Canvas):
    """Kaki halaman di SETIAP halaman: identitas + dua cap waktu
    (kiri), nama laporan + 'Halaman X dari Y' (kanan). Digambar
    saat save() agar total halaman diketahui."""
    _meta = {}
    _label = ""
    _klinis = False

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._tersimpan = []

    def showPage(self):
        self._tersimpan.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._tersimpan)
        for keadaan in self._tersimpan:
            self.__dict__.update(keadaan)
            self._gambar_kaki(total)
            super().showPage()
        super().save()

    def _gambar_kaki(self, total):
        meta = self._meta
        self.saveState()
        self.setStrokeColor(WARNA["garis"])
        self.setLineWidth(0.5)
        self.line(15 * mm, 13.5 * mm, A4[0] - 15 * mm, 13.5 * mm)
        self.setFont("Helvetica", 7.2)
        self.setFillColor(WARNA["redup"])
        # D185-G Bagian 3b: kaki dokumen klinis memakai sudut
        # pandang netral (tanpa kata ganti orang kedua); format
        # lain tetap memakai kalimat pemilik data.
        self.drawString(
            15 * mm, 10 * mm,
            "Gayuh BioLab Graph - dibuat otomatis dari data jam "
            "Garmin. Bukan diagnosis medis." if self._klinis else
            "Gayuh BioLab Graph - dibuat otomatis dari data jam "
            "Garmin milikmu sendiri. Bukan diagnosis medis.")
        self.drawString(
            15 * mm, 6.8 * mm,
            f"Data sampai: {meta.get('data_sampai_singkat', '-')} · "
            f"Dibuat: {meta.get('dibuat_singkat', '-')}")
        self.drawRightString(
            A4[0] - 15 * mm, 6.8 * mm,
            f"{self._label} · Halaman {self._pageNumber} dari {total}")
        self.restoreState()


def pabrik_kanvas(meta, label, klinis=False):
    class _K(KanvasBernomor):
        pass
    _K._meta = meta
    _K._label = label
    _K._klinis = klinis
    return _K
