# Bagian 09 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang
# nama modul report_engine, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# Isi (overhaul D183-G Bagian 4): grafik vektor baru - panel
# bertingkat mingguan, irisan beban-pemulihan 2 panel, scatter
# kuadran + tren Theil-Sen, kalender tidur 7 kolom sejati, Gantt
# tidur + penanda selesai olahraga, panel klinis multi-sinyal,
# grafik rentang persentil. Angka datang dari pemanggil (blok/
# modul resmi); kelas-kelas ini hanya menggambar.


def _garis_putus(c, x0, y, x1, warna):
    c.setStrokeColor(warna)
    c.setLineWidth(0.6)
    c.setDash(3, 2)
    c.line(x0, y, x1, y)
    c.setDash()


class GrafikPanelMingguan(Flowable):
    """Panel bertingkat 2 sub-panel sejajar sumbu hari (D183-G
    Mingguan-1). Atas: HRV malam (sumbu kiri, hijau) & detak
    istirahat (sumbu kanan, merah), masing-masing di atas arsir
    pita normal pribadi (baseline ± simpangan robust dari
    derived_daily resmi). Bawah: batang beban TRIMP + garis
    durasi tidur + garis target tidur."""

    def __init__(self, hari, pita_hrv=None, pita_rhr=None,
                 target_tidur=8.0, lebar=180 * mm, tinggi=82 * mm):
        super().__init__()
        self.hari = hari
        self.pita_hrv = pita_hrv  # (baseline, sd) atau None
        self.pita_rhr = pita_rhr
        self.target_tidur = target_tidur
        self.width, self.height = lebar, tinggi

    def _pita(self, c, pita, Y, warna):
        if not pita or pita[0] is None or not pita[1]:
            return
        dasar, sd = pita
        yb, ya = Y(dasar - sd), Y(dasar + sd)
        c.setFillColor(colors.HexColor("#E2E8F0"))
        c.rect(self._x0, yb, self._x1 - self._x0, ya - yb,
               stroke=0, fill=1)

    def draw(self):
        c = self.canv
        x0, x1 = 34, self.width - 40
        self._x0, self._x1 = x0, x1
        n = max(len(self.hari), 1)
        langkah = (x1 - x0) / n

        def X(i):
            return x0 + langkah * i + langkah / 2

        # ---------- panel atas ----------
        ya0, ya1 = self.height * 0.47, self.height - 15
        hrv_v = [h["hrv"] for h in self.hari if h.get("hrv")]
        rhr_v = [h["rhr"] for h in self.hari if h.get("rhr")]
        lo_h = min(hrv_v + [40]) - 8 if hrv_v else 30
        hi_h = max(hrv_v + [80]) + 8 if hrv_v else 120
        if self.pita_hrv and self.pita_hrv[0]:
            lo_h = min(lo_h, self.pita_hrv[0] - self.pita_hrv[1] - 4)
            hi_h = max(hi_h, self.pita_hrv[0] + self.pita_hrv[1] + 4)
        lo_r = min(rhr_v + [45]) - 4 if rhr_v else 40
        hi_r = max(rhr_v + [55]) + 4 if rhr_v else 65
        if self.pita_rhr and self.pita_rhr[0]:
            lo_r = min(lo_r, self.pita_rhr[0] - self.pita_rhr[1] - 2)
            hi_r = max(hi_r, self.pita_rhr[0] + self.pita_rhr[1] + 2)

        def Yh(v):
            return ya0 + (v - lo_h) / (hi_h - lo_h) * (ya1 - ya0)

        def Yr(v):
            return ya0 + (v - lo_r) / (hi_r - lo_r) * (ya1 - ya0)

        self._pita(c, self.pita_hrv, Yh, WARNA["aksen"])
        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        c.rect(x0, ya0, x1 - x0, ya1 - ya0, stroke=1, fill=0)
        for fungsi_y, kunci, warna, lo, hi, kanan in (
                (Yh, "hrv", WARNA["aksen"], lo_h, hi_h, False),
                (Yr, "rhr", WARNA["merah"], lo_r, hi_r, True)):
            titik = [(X(i), fungsi_y(h[kunci]))
                     for i, h in enumerate(self.hari)
                     if h.get(kunci) is not None]
            if len(titik) >= 2:
                c.setStrokeColor(warna)
                c.setLineWidth(1.3)
                p = c.beginPath()
                p.moveTo(*titik[0])
                for xy in titik[1:]:
                    p.lineTo(*xy)
                c.drawPath(p, stroke=1, fill=0)
            c.setFillColor(warna)
            for (x, y) in titik:
                c.circle(x, y, 2.0, stroke=0, fill=1)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            for f in (0.0, 1.0):
                v = lo + (hi - lo) * f
                y = ya0 + f * (ya1 - ya0)
                if kanan:
                    c.drawString(x1 + 3, y - 2, fmt_bulat(v))
                else:
                    c.drawRightString(x0 - 3, y - 2, fmt_bulat(v))
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["aksen"])
        c.drawString(x0, self.height - 8,
                     "atas: HRV malam (ms, kiri) — arsir abu = pita "
                     "normal pribadimu")
        c.setFillColor(WARNA["merah"])
        c.drawString(x0 + 262, self.height - 8,
                     "detak istirahat (bpm, kanan)")
        # ---------- panel bawah ----------
        yb0, yb1 = 16, self.height * 0.40
        trimp_maks = max([h["trimp"] or 0 for h in self.hari] + [10])
        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        c.rect(x0, yb0, x1 - x0, yb1 - yb0, stroke=1, fill=0)
        for i, h in enumerate(self.hari):
            v = h["trimp"] or 0
            if v > 0:
                c.setFillColor(colors.HexColor("#93C5FD"))
                bh = (v / trimp_maks) * (yb1 - yb0)
                c.rect(X(i) - langkah * 0.28, yb0, langkah * 0.56,
                       max(bh, 0.8), stroke=0, fill=1)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["teks"])
            c.drawCentredString(X(i), yb0 - 9, h["label"])

        def Yt(jam):
            return yb0 + (jam / 10.0) * (yb1 - yb0)

        titik_t = [(X(i), Yt(h["tidur_jam"]))
                   for i, h in enumerate(self.hari)
                   if h.get("tidur_jam") is not None]
        if len(titik_t) >= 2:
            c.setStrokeColor(WARNA["biru"])
            c.setLineWidth(1.3)
            p = c.beginPath()
            p.moveTo(*titik_t[0])
            for xy in titik_t[1:]:
                p.lineTo(*xy)
            c.drawPath(p, stroke=1, fill=0)
            c.setFillColor(WARNA["biru"])
            for (x, y) in titik_t:
                c.circle(x, y, 2.0, stroke=0, fill=1)
        _garis_putus(c, x0, Yt(self.target_tidur), x1, WARNA["oranye"])
        c.setFont("Helvetica", 6.5)
        c.setFillColor(WARNA["oranye"])
        c.drawString(x1 - 118, Yt(self.target_tidur) + 2, f"target tidur {fmt_angka(self.target_tidur, 0)} jam")
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["biru"])
        c.drawString(x0, yb1 + 3,
                     "bawah: batang = beban latihan (TRIMP) · garis "
                     "biru = durasi tidur (jam, skala 0–10)")
        c.setFillColor(WARNA["redup"])
        c.drawRightString(x0 - 3, yb1 - 2, fmt_bulat(trimp_maks))
        c.drawRightString(x0 - 3, yb0 - 2, "0")


class GrafikBeban2Panel(Flowable):
    """Irisan beban & pemulihan 2 panel (D183-G Bulanan-1). Atas:
    kurva ATL vs CTL + area TSB (dari beban_trimp resmi). Bawah:
    kurva Body Battery tertinggi + batang TRIMP harian."""

    def __init__(self, hari, atl_s, ctl_s, tsb_s, lebar=180 * mm,
                 tinggi=84 * mm):
        super().__init__()
        self.hari = hari  # {label, iso, trimp, bb}
        self.atl_s, self.ctl_s, self.tsb_s = atl_s, ctl_s, tsb_s
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, x1 = 36, self.width - 14
        n = max(len(self.hari), 1)
        langkah = (x1 - x0) / n

        def X(i):
            return x0 + langkah * i + langkah / 2

        # ---------- panel atas ----------
        ya0, ya1 = self.height * 0.52, self.height - 15
        nilai = []
        for seri in (self.atl_s, self.ctl_s, self.tsb_s):
            nilai += [v for v in seri.values() if v is not None]
        lo = min(nilai + [0]) - 5
        hi = max(nilai + [10]) + 5

        def Ya(v):
            return ya0 + (v - lo) / (hi - lo) * (ya1 - ya0)

        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        c.rect(x0, ya0, x1 - x0, ya1 - ya0, stroke=1, fill=0)
        # area TSB terhadap garis nol
        titik_tsb = [(X(i), Ya(self.tsb_s[h["iso"]]))
                     for i, h in enumerate(self.hari)
                     if self.tsb_s.get(h["iso"]) is not None]
        if len(titik_tsb) >= 2:
            c.setFillColor(colors.HexColor("#E0F2FE"))
            p = c.beginPath()
            p.moveTo(titik_tsb[0][0], Ya(0))
            for (x, y) in titik_tsb:
                p.lineTo(x, y)
            p.lineTo(titik_tsb[-1][0], Ya(0))
            p.close()
            c.drawPath(p, stroke=0, fill=1)
        _garis_putus(c, x0, Ya(0), x1, WARNA["redup"])
        for seri, warna, lebar_g in ((self.atl_s, WARNA["oranye"], 1.3),
                                     (self.ctl_s, WARNA["biru"], 1.3),
                                     (self.tsb_s, WARNA["judul"], 1.0)):
            titik = [(X(i), Ya(seri[h["iso"]]))
                     for i, h in enumerate(self.hari)
                     if seri.get(h["iso"]) is not None]
            if len(titik) >= 2:
                c.setStrokeColor(warna)
                c.setLineWidth(lebar_g)
                p = c.beginPath()
                p.moveTo(*titik[0])
                for xy in titik[1:]:
                    p.lineTo(*xy)
                c.drawPath(p, stroke=1, fill=0)
        c.setFont("Helvetica", 6.5)
        c.setFillColor(WARNA["redup"])
        c.drawRightString(x0 - 3, ya1 - 2, fmt_bulat(hi))
        c.drawRightString(x0 - 3, ya0 - 2, fmt_bulat(lo))
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["oranye"])
        c.drawString(x0, self.height - 8, "atas: ATL (oranye)")
        c.setFillColor(WARNA["biru"])
        c.drawString(x0 + 78, self.height - 8, "CTL (biru)")
        c.setFillColor(WARNA["judul"])
        c.drawString(x0 + 140, self.height - 8,
                     "TSB (hitam, area = jarak ke nol)")
        # ---------- panel bawah ----------
        yb0, yb1 = 16, self.height * 0.44
        c.setStrokeColor(WARNA["garis"])
        c.rect(x0, yb0, x1 - x0, yb1 - yb0, stroke=1, fill=0)
        maks_trimp = max([h["trimp"] or 0 for h in self.hari] + [10])
        for i, h in enumerate(self.hari):
            v = h["trimp"] or 0
            if v > 0:
                c.setFillColor(colors.HexColor("#FCA5A5"))
                bh = (v / maks_trimp) * (yb1 - yb0) * 0.92
                c.rect(X(i) - langkah * 0.28, yb0, langkah * 0.56,
                       max(bh, 0.8), stroke=0, fill=1)
            if i % 5 == 0 or i == n - 1:
                c.setFont("Helvetica", 6.5)
                c.setFillColor(WARNA["redup"])
                c.drawCentredString(X(i), yb0 - 9, h["label"])
        titik_bb = [(X(i), yb0 + (yb1 - yb0) * (h["bb"] / 100.0))
                    for i, h in enumerate(self.hari)
                    if h.get("bb") is not None]
        if len(titik_bb) >= 2:
            c.setStrokeColor(WARNA["aksen"])
            c.setLineWidth(1.3)
            p = c.beginPath()
            p.moveTo(*titik_bb[0])
            for xy in titik_bb[1:]:
                p.lineTo(*xy)
            c.drawPath(p, stroke=1, fill=0)
            c.setFillColor(WARNA["aksen"])
            for (x, y) in titik_bb:
                c.circle(x, y, 1.7, stroke=0, fill=1)
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["redup"])
        c.drawString(x0, yb1 + 3,
                     "bawah: batang merah muda = TRIMP harian · "
                     "garis hijau = Body Battery tertinggi (0–100)")


class GrafikSebarTren(Flowable):
    """Scatter kuadran versi D183-G Bulanan-3: garis median kedua
    sumbu, garis tren Theil-Sen, dan angka skala sumbu Y UTUH
    (bawah, tengah, atas) + sumbu X (ujung kiri/kanan)."""

    def __init__(self, titik, label_x, label_y, r, lebar=180 * mm,
                 tinggi=66 * mm):
        super().__init__()
        self.titik = titik
        self.label_x, self.label_y, self.r = label_x, label_y, r
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, y0, x1, y1 = 36, 18, self.width - 10, self.height - 16
        if len(self.titik) < 3:
            c.setFont("Helvetica", 9)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0, y0 + 20,
                         "Belum ada pasangan data yang lengkap.")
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
        xmin = max(0.0, xmin - pad_x) if xmin >= 0 else xmin - pad_x  # D184-G 3b(2): sumbu X besaran non-negatif dijepit >= 0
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
        # garis tren Theil-Sen (matematika render)
        m, b = theil_sen(self.titik)
        if m is not None:
            c.setStrokeColor(WARNA["oranye"])
            c.setLineWidth(1.1)
            c.line(X(xmin), Y(m * xmin + b), X(xmax),
                   Y(m * xmax + b))
        c.setFillColor(WARNA["biru"])
        for (vx, vy) in self.titik:
            c.circle(X(vx), Y(vy), 2.4, stroke=0, fill=1)
        c.setFillColor(WARNA["teks"])
        c.setFont("Helvetica", 7)
        c.drawString(x0, self.height - 9,
                     f"{self.label_y} terhadap {self.label_x} — "
                     f"{len(self.titik)} hari, ρ = "
                     f"{fmt_angka(self.r, 2) if self.r is not None else '—'}"
                     " · garis oranye = tren nilai tengah")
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
        # angka skala sumbu Y utuh: bawah, tengah (median), atas
        for v in (ymin, med_y, ymax):
            c.drawRightString(x0 - 3, Y(v) - 2, fmt_angka(v, 1))


def tabel_kalender_tidur(hari, kebutuhan):
    """Kalender tidur 30 hari: grid 7 kolom SEJATI (Senin-Minggu)
    sejajar hari kalender. Penggambaran sel kini oleh kelas
    KalenderTidur (report_engine_bagian_10) dengan pembeda
    visual D189-G Bagian 2: tanggal kecil kiri-atas + label
    bulan pergantian; durasi besar tebal tengah-bawah + "j".
    hari: list baris daily (dengan _date & tidur_jam) berurutan."""
    return KalenderTidur(hari, kebutuhan)


class PitaTidurOlahraga(Flowable):
    """Gantt ritme tidur (D183-G Mingguan-2): satu batang per
    malam pada sumbu 18.00–12.00 + penanda belah ketupat waktu
    SELESAI olahraga sore/malam (berakhir >= 17.00)."""

    def __init__(self, baris, lebar=180 * mm):
        super().__init__()
        self.baris = baris  # {label, mulai, bangun, selesai_olahraga}
        self.width = lebar
        self.tinggi_baris = 5.6 * mm
        self.height = len(baris) * self.tinggi_baris + 10 * mm

    def draw(self):
        c = self.canv
        from report_engine_grafik_bantu import belah_ketupat as _bk
        x0, x1 = 26 * mm, self.width - 30 * mm
        total = 18 * 60.0
        for jam in range(0, 19, 3):
            x = x0 + (x1 - x0) * (jam * 60) / total
            c.setStrokeColor(WARNA["garis"])
            c.setLineWidth(0.35)
            c.line(x, 6 * mm, x, self.height - 2 * mm)
            c.setFont("Helvetica", 6.4)
            c.setFillColor(WARNA["redup"])
            c.drawCentredString(x, 1.8 * mm, f"{(18 + jam) % 24:02d}.00")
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
                             f"{fmt_jam_waktu(b['mulai'])}–"
                             f"{fmt_jam_waktu(b['bangun'])}")
                selesai = b.get("selesai_olahraga")
                if selesai is not None:
                    mnt = (selesai - jangkar).total_seconds() / 60
                    if 0 <= mnt <= total:
                        xm = x0 + (x1 - x0) * mnt / total
                        ym = y + 2.2 * mm
                        _bk(c, xm, ym, 2.2, WARNA["oranye"])
            else:
                c.setFont("Helvetica", 7)
                c.setFillColor(colors.HexColor("#94A3B8"))
                c.drawString(x0 + 1 * mm, y + 1.2 * mm, "tidak tercatat")
        # D185-G Bagian 2a: belah ketupat oranye sebagai vektor
        # (lihat report_engine_grafik_bantu.py — glif U+25C6 tak
        # ada di Liberation Sans).
        _bk(c, x0 + 2.2, self.height - 4.5 * mm + 2.2, 2.2, WARNA["oranye"])
        c.setFont("Helvetica", 6.6)
        c.setFillColor(WARNA["oranye"])
        c.drawString(x0 + 7, self.height - 4.5 * mm, "oranye = selesai olahraga sore/malam")


class GrafikPanelKlinis(Flowable):
    """Panel klinis multi-sinyal sejajar waktu (D183-G Klinis-1):
    4 lajur berbagi sumbu tanggal seluruh riwayat — detak
    istirahat; HRV malam + pita baseline pribadi (dari
    derived_daily hari terakhir); durasi tidur; SpO2 & napas
    tidur. Garis vertikal putus-putus menandai titik perubahan
    signifikan & awal episode penting (penanda: list tanggal)."""

    def __init__(self, hari, penanda=None, pita_hrv=None,
                 lebar=180 * mm, tinggi=76 * mm):
        super().__init__()
        self.hari = hari
        self.penanda = penanda or []
        self.pita_hrv = pita_hrv
        self.width, self.height = lebar, tinggi

    def draw(self):
        c = self.canv
        x0, x1 = 40, self.width - 8
        lajur = [
            ("Detak istirahat (bpm)", "resting_hr", WARNA["merah"]),
            ("HRV malam (ms)", "hrv_last_night", WARNA["aksen"]),
            ("Durasi tidur (jam)", "tidur_jam", WARNA["biru"]),
            ("Oksigen tidur (%)", "sleep_avg_spo2",
             colors.HexColor("#7C3AED")),
        ]
        n = max(len(self.hari), 1)
        tinggi_lajur = (self.height - 18) / len(lajur)
        atas = self.height - 6

        def X(i):
            return x0 + (x1 - x0) * i / max(n - 1, 1)

        idx_tanggal = {b["_date"]: i for i, b in enumerate(self.hari)}
        for d in self.penanda:
            i = idx_tanggal.get(d)
            if i is None:
                continue
            c.setStrokeColor(WARNA["oranye"])
            c.setLineWidth(0.7)
            c.setDash(3, 2)
            c.line(X(i), 12, X(i), atas)
            c.setDash()
        for li, (label, kunci, warna) in enumerate(lajur):
            y1 = atas - li * tinggi_lajur
            y0 = y1 - tinggi_lajur + 3
            nilai = [b.get(kunci) for b in self.hari
                     if b.get(kunci) is not None]
            if not nilai:
                continue
            lo, hi = min(nilai), max(nilai)
            if hi == lo:
                hi = lo + 1
            lo -= (hi - lo) * 0.08
            hi += (hi - lo) * 0.08

            def Y(v, y0=y0, y1=y1, lo=lo, hi=hi):
                return y0 + (v - lo) / (hi - lo) * (y1 - y0)

            if kunci == "hrv_last_night" and self.pita_hrv \
                    and self.pita_hrv[0] is not None and self.pita_hrv[1]:
                dasar, sd = self.pita_hrv
                c.setFillColor(colors.HexColor("#E2E8F0"))
                c.rect(x0, Y(dasar - sd), x1 - x0,
                       Y(dasar + sd) - Y(dasar - sd), stroke=0, fill=1)
            c.setStrokeColor(WARNA["garis"])
            c.setLineWidth(0.4)
            c.rect(x0, y0, x1 - x0, y1 - y0, stroke=1, fill=0)
            titik = [(X(i), Y(b[kunci])) for i, b in enumerate(self.hari)
                     if b.get(kunci) is not None]
            if len(titik) >= 2:
                c.setStrokeColor(warna)
                c.setLineWidth(1.0)
                p = c.beginPath()
                p.moveTo(*titik[0])
                for xy in titik[1:]:
                    p.lineTo(*xy)
                c.drawPath(p, stroke=1, fill=0)
            c.setFont("Helvetica", 6.4)
            c.setFillColor(WARNA["redup"])
            c.drawRightString(x0 - 3, y1 - 4, label.split(" (")[0]); c.drawRightString(x0 - 3, y1 - 13, "maks " + fmt_angka(hi, 0))  # D184-G 3b(5): batas atas tiap sub-panel
            c.drawRightString(x0 - 3, y0 + 1, "min " + fmt_angka(lo, 0))  # D184-G 3b(5): batas bawah tiap sub-panel
        if self.hari:
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawString(x0, 5, fmt_tanggal(self.hari[0]["_date"]))
            c.drawRightString(x1, 5, fmt_tanggal(self.hari[-1]["_date"]))
            c.drawString(x0, self.height - 4,
                         "garis vertikal oranye = titik perubahan / "
                         "awal episode penting")


class GrafikPersentil(Flowable):
    """Rentang persentil tanda vital (D183-G Klinis-2): batang
    P10–P90 + titik median per metrik, skala sendiri per baris."""

    def __init__(self, baris, lebar=180 * mm):
        super().__init__()
        self.baris = baris  # {label, p10, median, p90, satuan, n}
        self.width = lebar
        self.tinggi_baris = 7.4 * mm
        self.height = len(baris) * self.tinggi_baris + 3 * mm

    def draw(self):
        c = self.canv
        # D185-G Bagian 2b: kolom label 44 -> 54 mm + margin kanan 34 -> 40 mm.
        x0, x1 = 54 * mm, self.width - 40 * mm
        for i, b in enumerate(self.baris):
            y = self.height - (i + 1) * self.tinggi_baris
            c.setFont("Helvetica", 8)
            c.setFillColor(WARNA["teks"])
            c.drawString(2 * mm, y + 2.2 * mm, b["label"])
            if b["p10"] is None:
                c.setFillColor(WARNA["redup"])
                c.drawString(x0, y + 2.2 * mm, "— belum ada data")
                continue
            lo = b["p10"] - (b["p90"] - b["p10"]) * 0.15 - 0.5
            hi = b["p90"] + (b["p90"] - b["p10"]) * 0.15 + 0.5

            def X(v, lo=lo, hi=hi):
                return x0 + (v - lo) / (hi - lo) * (x1 - x0)

            c.setFillColor(colors.HexColor("#BFDBFE"))
            c.rect(X(b["p10"]), y + 1.2 * mm,
                   X(b["p90"]) - X(b["p10"]), 2.6 * mm,
                   stroke=0, fill=1)
            c.setFillColor(WARNA["biru"])
            c.circle(X(b["median"]), y + 2.5 * mm, 2.6, stroke=0,
                     fill=1)
            c.setFont("Helvetica", 7.6)
            c.setFillColor(WARNA["teks"])
            c.drawString(X(b["p90"]) + 2 * mm, y + 2.2 * mm,
                         f"P10 {fmt_angka(b['p10'], 1)} · tengah "
                         f"{fmt_angka(b['median'], 1)} · P90 "
                         f"{fmt_angka(b['p90'], 1)} {b['satuan']}")
