# Bagian 03 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


def kelengkapan_rentang(con, awal, akhir):
    """Hitungan kelengkapan dari tabel completeness.

    Pemetaan jujur ke istilah laporan: PENUH = malam LENGKAP dan
    siang STANDAR; PARSIAL = tercatat tetapi salah satu sisi tidak
    penuh; TANPA CATATAN = tidak ada baris completeness."""
    hasil = {"penuh": 0, "parsial": 0, "tanpa_catatan": 0, "total": 0}
    try:
        baris = {r["date"]: r for r in con.execute(
            "SELECT date, status_malam, status_siang FROM "
            "completeness WHERE date BETWEEN ? AND ?",
            (awal.isoformat(), akhir.isoformat()))}
    except sqlite3.Error:
        baris = {}
    for d in daftar_hari(awal, akhir):
        hasil["total"] += 1
        r = baris.get(d.isoformat())
        if r is None:
            hasil["tanpa_catatan"] += 1
        elif r["status_malam"] == "LENGKAP" \
                and r["status_siang"] == "STANDAR":
            hasil["penuh"] += 1
        else:
            hasil["parsial"] += 1
    return hasil


# ------------------------------------------------------------------
# Pembantu v2: hitungan & grafik tambahan
# ------------------------------------------------------------------

def tahap_tidur(con, awal, akhir):
    """Nilai tengah detik per tahap tidur + pangsa persen."""
    harian = ambil_harian(con, awal, akhir)
    kunci = {"dalam": "sleep_deep_seconds", "ringan": "sleep_light_seconds",
             "rem": "sleep_rem_seconds", "terbangun": "sleep_awake_seconds"}
    tengah = {}
    for nama, kol in kunci.items():
        tengah[nama] = median_atau_none(
            [b.get(kol) for b in harian.values()])
    total = sum(v for v in tengah.values() if v)
    if not total:
        return None
    persen = {k: (v / total * 100 if v else None)
              for k, v in tengah.items()}
    malam = sum(1 for b in harian.values() if b.get("sleep_deep_seconds"))
    return {"persen": persen, "malam": malam}


def _menit_dari(dt, jangkar_jam):
    dasar = dt.replace(hour=jangkar_jam, minute=0, second=0,
                       microsecond=0)
    selisih = (dt - dasar).total_seconds() / 60
    if selisih < -12 * 60:
        selisih += 24 * 60
    return selisih


def konsistensi_tidur(con, tanggal_data, jumlah_malam=14):
    """Sebaran (simpangan baku, menit) jam mulai tidur, jam bangun,
    dan titik tengah tidur atas malam tercatat terakhir."""
    harian = ambil_harian(con, tanggal_data - timedelta(days=45),
                          tanggal_data)
    malam = []
    for iso in sorted(harian):
        b = harian[iso]
        if b.get("sleep_start_local") and b.get("sleep_end_local"):
            try:
                malam.append((datetime.fromisoformat(b["sleep_start_local"]),
                              datetime.fromisoformat(b["sleep_end_local"])))
            except Exception:
                continue
    malam = malam[-jumlah_malam:]
    if len(malam) < 4:
        return None

    def sd(daftar):
        return statistics.pstdev(daftar) if len(daftar) > 1 else 0.0

    mulai_m = [_menit_dari(m, 18) for m, _ in malam]
    bangun_m = [_menit_dari(b, 0) for _, b in malam]
    tengah_m = [(a + c) / 2 for a, c in zip(mulai_m, bangun_m)]
    rata_tengah = sum(tengah_m) / len(tengah_m)
    menit_total = int(round((18 * 60 + rata_tengah) % (24 * 60)))
    return {"n": len(malam), "sd_mulai": sd(mulai_m),
            "sd_bangun": sd(bangun_m), "sd_tengah": sd(tengah_m),
            "titik_tengah": f"{menit_total // 60:02d}."
                            f"{menit_total % 60:02d}"}


def laju_isi_ulang(con, awal, akhir):
    """Nilai tengah laju isi ulang Baterai Tubuh (poin/jam tidur)."""
    harian = ambil_harian(con, awal, akhir)
    laju = []
    for b in harian.values():
        terisi, detik = b.get("bb_charged"), b.get("sleep_seconds")
        if terisi and detik:
            laju.append(float(terisi) / (float(detik) / 3600))
    return median_atau_none(laju), len(laju)


def kurva_tidur_terakhir(con, tanggal_data):
    """Kurva detak selama tidur malam tercatat terakhir: keranjang
    median 2 menit dari hr_series + titik terendah (nadir)."""
    harian = ambil_harian(con, tanggal_data - timedelta(days=30),
                          tanggal_data)
    for iso in sorted(harian, reverse=True):
        b = harian[iso]
        if not (b.get("sleep_start_local") and b.get("sleep_end_local")):
            continue
        try:
            mulai = datetime.fromisoformat(b["sleep_start_local"])
            bangun = datetime.fromisoformat(b["sleep_end_local"])
        except Exception:
            continue
        if (bangun - mulai).total_seconds() < 30 * 60:
            continue
        awal_ms = int(mulai.timestamp() * 1000)
        akhir_ms = int(bangun.timestamp() * 1000)
        titik = con.execute(
            "SELECT epoch_ms, bpm FROM hr_series WHERE epoch_ms "
            "BETWEEN ? AND ? ORDER BY epoch_ms",
            (awal_ms, akhir_ms)).fetchall()
        if len(titik) < 20:
            continue
        keranjang = {}
        for ms, bpm in titik:
            k = int((ms - awal_ms) // 120000)
            keranjang.setdefault(k, []).append(float(bpm))
        seri = sorted((k * 2 + 1, statistics.median(v))
                      for k, v in keranjang.items())
        ms_nadir, bpm_nadir = min(titik, key=lambda t: t[1])
        nadir_dt = datetime.fromtimestamp(ms_nadir / 1000, ZONA)
        return {"tanggal": b["_date"], "seri": seri,
                "nadir_teks": (f"{fmt_jam_waktu(nadir_dt)} · "
                               f"{fmt_bulat(bpm_nadir)} bpm"),
                "mulai_teks": fmt_jam_waktu(mulai),
                "bangun_teks": fmt_jam_waktu(bangun),
                "jumlah_titik": len(titik)}
    return None


TEBING_BIN = [("<6 jam", 0, 6), ("6–7 jam", 6, 7), ("7–8 jam", 7, 8),
              ("8–9 jam", 8, 9), ("≥9 jam", 9, 99)]


def tebing_tidur(con, tanggal_data):
    """Kelompok malam menurut lama tidur -> nilai tengah HRV malam
    itu & detak istirahat esok. Hanya kelompok n >= 4."""
    baris0 = con.execute("SELECT MIN(date) FROM daily").fetchone()
    if not baris0 or not baris0[0]:
        return []
    awal = date.fromisoformat(baris0[0])
    harian = ambil_harian(con, awal, tanggal_data)
    hasil = []
    for label, lo, hi in TEBING_BIN:
        hrv_l, rhr_l = [], []
        for iso in sorted(harian):
            b = harian[iso]
            detik = b.get("sleep_seconds")
            if not detik:
                continue
            jam = detik / 3600.0
            if not (lo <= jam < hi):
                continue
            if b.get("hrv_last_night") is not None:
                hrv_l.append(b["hrv_last_night"])
            esok = harian.get((b["_date"] + timedelta(days=1)).isoformat())
            if esok and esok.get("resting_hr") is not None:
                rhr_l.append(esok["resting_hr"])
        if len(hrv_l) >= 4:
            hasil.append({"label": label, "n": len(hrv_l),
                          "hrv": median_atau_none(hrv_l),
                          "rhr_esok": median_atau_none(rhr_l),
                          "n_rhr": len(rhr_l)})
    return hasil


def peta_ritme_hari(con, tanggal_data):
    """Nilai tengah detak per (hari x jam) untuk heatmap PDF.

    D189-G Bagian 3a: hitungan kini memakai modul resmi
    peta_panas_detak (kebenaran tunggal) — hitung duplikat yang
    dulu hidup di sini DIHAPUS. Bentuk kembalian dipertahankan:
    (matriks 7x24, jumlah titik) atau None bila titik < 500
    (bagian heatmap memang tidak dirender pada data sesedikit
    itu)."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import peta_panas_detak as _ppd
    matriks, total = _ppd.matriks_dari_koneksi(con, tanggal_data)
    if total < 500:
        return None
    return matriks, total


def _warna_panas(bpm):
    """Biru muda (rendah) -> biru -> merah (tinggi) menurut
    skala resmi modul peta_panas_detak (ambang 40/75/110 bpm);
    tanpa rekaman = abu terang."""
    if bpm is None:
        return colors.HexColor("#F1F5F9")
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import peta_panas_detak as _ppd
    return colors.HexColor("#%02X%02X%02X" % _ppd.warna_panas(bpm))


def tabel_peta_panas(matriks):
    """Tabel 7 hari x 24 jam; sel berwarna menurut nilai tengah bpm."""
    kepala = [""] + [(f"{j:02d}" if j % 3 == 0 else "") for j in range(24)]
    data = [kepala]
    for wd in range(7):
        data.append([HARI_SINGKAT_ID[wd]] + [""] * 24)
    lebar = [11 * mm] + [(169 * mm) / 24] * 24
    t = Table(data, colWidths=lebar, hAlign="LEFT")
    perintah = [("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 6.5),
                ("TEXTCOLOR", (0, 0), (-1, -1), WARNA["redup"]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0.6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0.6),
                ("TOPPADDING", (0, 0), (-1, -1), 1.8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1.8)]
    for wd in range(7):
        for jam in range(24):
            perintah.append(("BACKGROUND", (jam + 1, wd + 1),
                             (jam + 1, wd + 1),
                             _warna_panas(matriks[wd][jam])))
    t.setStyle(TableStyle(perintah))
    return t


def atl_ctl_tsb(con, tanggal_data, hr_maks):
    """Beban akut ATL (EWMA 7 hari), beban kronis CTL (EWMA 42
    hari), keseimbangan TSB = CTL - ATL. SI-22 (D142-G): seri
    TRIMP + EWMA dari beban_trimp — identik dengan blok
    bebanLatihan aplikasi, satu sumber angka beban."""
    import beban_trimp as _bt
    baris0 = con.execute("SELECT MIN(date) FROM daily").fetchone()
    if not baris0 or not baris0[0]:
        return None
    awal = date.fromisoformat(baris0[0])
    if (tanggal_data - awal).days < 13:
        return None
    peta, _cfg = seri_trimp_kanonis(con)
    atl_s = _bt._ewma(peta, 7)
    ctl_s = _bt._ewma(peta, 42)
    iso = tanggal_data.isoformat()
    atl = atl_s.get(iso)
    ctl = ctl_s.get(iso)
    if atl is None or ctl is None:
        return None
    return {"atl": atl, "ctl": ctl, "tsb": ctl - atl, "peta": peta}


class PitaTidur(Flowable):
    """Satu batang per malam pada sumbu 18.00-12.00: jam mulai
    tidur sampai bangun, dari sleep_start/end_local."""

    def __init__(self, baris, lebar=180 * mm):
        super().__init__()
        self.baris = baris  # {label, mulai, bangun}
        self.width = lebar
        self.tinggi_baris = 5.3 * mm
        self.height = len(baris) * self.tinggi_baris + 9 * mm

    def draw(self):
        c = self.canv
        x0, x1 = 26 * mm, self.width - 24 * mm
        total = 18 * 60.0
        for jam in range(0, 19, 3):
            x = x0 + (x1 - x0) * (jam * 60) / total
            c.setStrokeColor(WARNA["garis"])
            c.setLineWidth(0.35)
            c.line(x, 5.5 * mm, x, self.height - 2 * mm)
            c.setFont("Helvetica", 6.4)
            c.setFillColor(WARNA["redup"])
            c.drawCentredString(x, 1.6 * mm, f"{(18 + jam) % 24:02d}.00")
        for i, b in enumerate(self.baris):
            y = self.height - 2 * mm - (i + 1) * self.tinggi_baris
            c.setFont("Helvetica", 7.2)
            c.setFillColor(WARNA["teks"])
            c.drawString(0, y + 1.2 * mm, b["label"])
            if b.get("mulai") and b.get("bangun"):
                jangkar = datetime.combine(
                    b["bangun"].date() - timedelta(days=1),
                    time(18, 0), tzinfo=ZONA)
                awal = (b["mulai"] - jangkar).total_seconds() / 60
                akhir = (b["bangun"] - jangkar).total_seconds() / 60
                awal = max(0.0, min(awal, total))
                akhir = max(awal, min(akhir, total))
                xa = x0 + (x1 - x0) * awal / total
                xb = x0 + (x1 - x0) * akhir / total
                c.setFillColor(colors.HexColor("#93C5FD"))
                c.rect(xa, y + 0.6 * mm, max(xb - xa, 1.2), 3.2 * mm,
                       stroke=0, fill=1)
                c.setFont("Helvetica", 6.8)
                c.setFillColor(WARNA["redup"])
                c.drawString(xb + 1.5 * mm, y + 1.2 * mm,
                             f"{fmt_jam_waktu(b['mulai'])}-"
                             f"{fmt_jam_waktu(b['bangun'])}")
            else:
                c.setFont("Helvetica", 7)
                c.setFillColor(colors.HexColor("#94A3B8"))
                c.drawString(x0 + 1 * mm, y + 1.2 * mm, "tidak tercatat")


class BatangTahapTidur(Flowable):
    """Satu batang bertumpuk: pangsa tahap tidur (persen).
    D184-G Bagian 3b(3): label persentase TIDAK lagi ditulis
    di dalam/di bawah batang sempit (sumber tabrakan huruf
    "Verbangun", "mimpi bangua", "%Terbangun") — melainkan
    sebagai SATU baris legenda rapi di bawah batang: kotak
    warna + nama tahap + persen, berurutan dari kiri."""

    def __init__(self, segmen, lebar=180 * mm):
        super().__init__()
        self.segmen = [s for s in segmen if s[1] is not None and s[1] > 0]
        self.width = lebar
        self.height = 16 * mm

    def draw(self):
        c = self.canv
        total = sum(s[1] for s in self.segmen) or 1
        x = 0.0
        for label, persen, warna in self.segmen:
            lebar = self.width * persen / total
            c.setFillColor(warna)
            c.rect(x, 8 * mm, max(lebar - 0.6, 0.5), 4.6 * mm,
                   stroke=0, fill=1)
            x += lebar
        # Baris legenda di bawah batang: kotak warna + teks.
        x = 0.0
        c.setFont("Helvetica", 7.2)
        for label, persen, warna in self.segmen:
            c.setFillColor(warna)
            c.rect(x, 2.2 * mm, 3 * mm, 3 * mm, stroke=0, fill=1)
            c.setFillColor(WARNA["redup"])
            teks = f"{label} {fmt_angka(persen, 1)} %"
            c.drawString(x + 3.6 * mm, 2.4 * mm, teks)
            x += 3.6 * mm + c.stringWidth(teks, "Helvetica", 7.2) \
                + 6 * mm


class KurvaTidur(Flowable):
    """Kurva detak selama tidur satu malam + penanda titik
    terendah."""

    def __init__(self, seri, info, lebar=180 * mm, tinggi=40 * mm):
        super().__init__()
        self.seri, self.info = seri, info
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, y0 = 30, 14
        x1, y1 = self.width - 8, self.height - 16
        if len(self.seri) < 3:
            c.setFont("Helvetica", 9)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0, y0 + 12,
                         "Kurva detak semalam belum cukup titiknya.")
            return
        nilai = [v for _, v in self.seri]
        lo, hi = min(nilai) - 3, max(nilai) + 3
        maks_menit = max(m for m, _ in self.seri) or 1

        def X(m):
            return x0 + (x1 - x0) * m / maks_menit

        def Y(v):
            return y0 + (y1 - y0) * (v - lo) / (hi - lo)

        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        for f in (0, 0.5, 1.0):
            y = y0 + f * (y1 - y0)
            c.line(x0, y, x1, y)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawRightString(x0 - 3, y - 2, fmt_bulat(lo + (hi - lo) * f))
        titik = [(X(m), Y(v)) for m, v in self.seri]
        c.setStrokeColor(WARNA["biru"])
        c.setLineWidth(1.2)
        p = c.beginPath()
        p.moveTo(*titik[0])
        for xy in titik[1:]:
            p.lineTo(*xy)
        c.drawPath(p, stroke=1, fill=0)
        # Garis baseline detak malam (blok hrMalam resmi) bila
        # pemanggil menyediakannya pada info. D184-G Bagian
        # 3b(4): label baseline DITARUH pada posisi yang dijepit
        # di dalam bingkai plot + diberi latar putih, agar tidak
        # lagi tertimpa garis kurva ("baseline deta" terpotong).
        base_bpm = self.info.get("baseline_bpm")
        if base_bpm is not None and lo < base_bpm < hi:
            c.setStrokeColor(WARNA["redup"])
            c.setDash(3, 2)
            c.line(x0, Y(base_bpm), x1, Y(base_bpm))
            c.setDash()
            teks_base = (f"baseline detak malam "
                         f"{fmt_angka(base_bpm, 1)} bpm")
            c.setFont("Helvetica", 6.4)
            lebar_base = c.stringWidth(teks_base, "Helvetica", 6.4)
            y_base = min(max(Y(base_bpm) + 2, y0 + 2), y1 - 9)
            c.setFillColor(colors.white)
            c.rect(x0 + 1, y_base - 1.5, lebar_base + 4, 8.5,
                   stroke=0, fill=1)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0 + 3, y_base, teks_base)
        i_nadir = min(range(len(self.seri)), key=lambda i: self.seri[i][1])
        x, y = titik[i_nadir]
        c.setFillColor(WARNA["merah"])
        c.circle(x, y, 2.6, stroke=0, fill=1)
        c.setFont("Helvetica-Bold", 7)
        # D183-G Bagian 2a: label nadir berjangkar menjauhi titik
        # & tepi plot (kasus lama teks menumpuk kurva: "47 bpho").
        # Titik di paruh kanan -> label rata kanan berakhir di
        # kiri titik; paruh kiri -> mulai di kanan titik. Label
        # ditaruh DI ATAS titik bila ruang atas cukup, selain itu
        # di bawahnya; selalu di dalam bingkai.
        teks_nadir = f"terendah: {self.info['nadir_teks']}"
        lebar_teks = c.stringWidth(teks_nadir, "Helvetica-Bold", 7)
        # D184-G Bagian 3b(4): label nadir diberi latar putih
        # agar tidak tertimpa garis kurva; posisi dijepit di
        # dalam bingkai dengan spasi yang rapi di sekitar titik.
        y_nadir = min(y + 4, y1 - 8)
        if x + 4 + lebar_teks <= x1:
            tx_nadir = x + 4
        else:
            tx_nadir = max(x - 4 - lebar_teks, x0 + 1)
        c.setFillColor(colors.white)
        c.rect(tx_nadir - 1, y_nadir - 1.5, lebar_teks + 2, 9,
               stroke=0, fill=1)
        c.setFillColor(WARNA["merah"])
        c.drawString(tx_nadir, y_nadir, teks_nadir)
        c.setFont("Helvetica", 6.6)
        c.setFillColor(WARNA["redup"])
        c.drawString(x0, y0 - 9,
                     f"mulai tidur {self.info['mulai_teks']}")
        c.drawRightString(x1, y0 - 9,
                          f"bangun {self.info['bangun_teks']}")
        c.setFont("Helvetica", 7)
        c.drawString(x0, self.height - 8,
                     "detak jantung (bpm) selama tidur")


class BatangMendatar(Flowable):
    """Batang mendatar komposisi (menit per jenis olahraga)."""

    def __init__(self, baris, lebar=180 * mm):
        super().__init__()
        self.baris = baris  # (label, nilai, teks, warna)
        self.width = lebar
        self.tinggi_baris = 6.2 * mm
        self.height = len(baris) * self.tinggi_baris + 2 * mm

    def draw(self):
        c = self.canv
        x0 = 36 * mm
        maks = max([v for _, v, _, _ in self.baris] + [1.0])
        w = self.width - x0 - 32 * mm
        for i, (label, nilai, teks, warna) in enumerate(self.baris):
            y = self.height - (i + 1) * self.tinggi_baris
            c.setFont("Helvetica", 8)
            c.setFillColor(WARNA["teks"])
            c.drawString(0, y + 1.4 * mm, label)
            c.setFillColor(warna)
            c.rect(x0, y + 0.6 * mm, max(w * float(nilai) / maks, 0.8),
                   3.6 * mm, stroke=0, fill=1)
            c.setFont("Helvetica", 8)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0 + w * float(nilai) / maks + 2 * mm,
                         y + 1.4 * mm, teks)


class GrafikBebanPemulihan(Flowable):
    """Batang beban latihan harian (TRIMP) + garis Baterai Tubuh
    tertinggi (skala 0-100) selama 30 hari."""

    def __init__(self, hari, lebar=180 * mm, tinggi=54 * mm):
        super().__init__()
        self.hari = hari  # {label, trimp, bb}
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, y0 = 30, 14
        x1, y1 = self.width - 8, self.height - 16
        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        for f in (0, 0.5, 1.0):
            y = y0 + f * (y1 - y0)
            c.line(x0, y, x1, y)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawRightString(x0 - 3, y - 2, fmt_bulat(100 * f))
        n = max(len(self.hari), 1)
        langkah = (x1 - x0) / n
        maks_trimp = max([h["trimp"] or 0 for h in self.hari] + [10])
        for i, h in enumerate(self.hari):
            v = h["trimp"] or 0
            if v > 0:
                c.setFillColor(colors.HexColor("#FCA5A5"))
                bh = (v / maks_trimp) * (y1 - y0) * 0.92
                c.rect(x0 + langkah * i + langkah * 0.22, y0,
                       langkah * 0.56, max(bh, 0.8), stroke=0, fill=1)
            if i % 5 == 0 or i == n - 1:
                c.setFont("Helvetica", 6.5)
                c.setFillColor(WARNA["redup"])
                c.drawCentredString(x0 + langkah * i + langkah / 2,
                                    y0 - 9, h["label"])
        titik = [(x0 + langkah * i + langkah / 2,
                  y0 + (y1 - y0) * (h["bb"] / 100.0))
                 for i, h in enumerate(self.hari) if h.get("bb") is not None]
        if len(titik) >= 2:
            c.setStrokeColor(WARNA["aksen"])
            c.setLineWidth(1.3)
            p = c.beginPath()
            p.moveTo(*titik[0])
            for xy in titik[1:]:
                p.lineTo(*xy)
            c.drawPath(p, stroke=1, fill=0)
            c.setFillColor(WARNA["aksen"])
            for (x, y) in titik:
                c.circle(x, y, 1.8, stroke=0, fill=1)
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["redup"])
        c.drawString(x0, self.height - 8,
                     "batang merah muda: beban latihan harian (TRIMP) · "
                     "garis hijau: Baterai Tubuh tertinggi (0-100)")


def ambil_life_events(con, awal, akhir):
    try:
        return [dict(r) for r in con.execute(
            "SELECT * FROM life_events WHERE tanggal BETWEEN ? AND ? "
            "ORDER BY tanggal", (awal.isoformat(), akhir.isoformat()))]
    except sqlite3.Error:
        return []


def _baris_life_event(e):
    """Satu baris linimasa kejadian hidup untuk laporan.
    SI-72 (D167-G): teks asli user (kolom catatan) TIDAK masuk
    laporan PDF secara bawaan — yang tampil hanya label
    terstruktur + jam/durasi yang dihitung kode."""
    teks = (f"{fmt_tanggal(date.fromisoformat(e['tanggal']))}: "
            f"{e.get('label') or e['tipe_event']}")
    jm, js = e.get("jam_mulai"), e.get("jam_selesai")
    if jm and js:
        import life_events as _le
        dur = _le.hitung_durasi_menit(jm, js)
        teks += f" ({jm}–{js}"
        if dur is not None:
            teks += f", {dur} menit"
        teks += ")"
    return teks
