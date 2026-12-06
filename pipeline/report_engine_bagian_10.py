# Bagian 10 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang
# nama modul report_engine, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# Isi bagian ini (overhaul D183-G Bagian 4): pembantu blok
# snapshot/plugin FP-01..FP-07 untuk ketiga format. Semua angka
# dikutip dari blok snapshot resmi (hasil plugin pipeline) atau
# dihitung modul resmi saat runtime (kesiapan.compute_block) -
# laporan tidak menghitung ulang rumus plugin (R-DEV-01). Blok
# berstatus kalibrasi/belum tersedia ditampilkan apa adanya
# (keadaan jujur), tidak diisi karangan.


class KalenderTidur(Flowable):
    """Kalender tidur 30 hari digambar vektor (D189-G Bagian 2).

    Pembeda visual tegas di tiap kotak hari: angka tanggal
    kalender ditulis KECIL (7,5 pt, reguler, abu-abu redup
    #64748B) di pojok KIRI-ATAS sel, dengan singkatan bulan pada
    kotak hari pertama kalender dan setiap tanggal 1 pergantian
    bulan (mis. "6 Nov", lalu "7" .. "30", "1 Des", "2" ..);
    lama tidur ditulis BESAR TEBAL (11 pt Bold, gelap #0F172A)
    di TENGAH-BAWAH sel dan WAJIB membawa satuan jam singkat
    "j" dengan koma desimal Indonesia (mis. "5,7 j"); sel
    berdata kosong memuat "—"; sel di luar rentang tanggal
    tetap kosong bersih tanpa teks. Warna latar sel tetap dari
    _sel_panas (hijau/kuning/merah muda menurut kebutuhan)."""

    def __init__(self, hari, kebutuhan, lebar=180 * mm):
        super().__init__()
        self.hari = hari
        self.kebutuhan = kebutuhan
        self.width = lebar
        self.tinggi_kepala = 9 * mm
        self.tinggi_baris = 13.5 * mm
        sel = ([None] * hari[0]["_date"].weekday()
               if hari else [])
        self.sel = sel + list(hari)
        while len(self.sel) % 7:
            self.sel.append(None)
        self.height = (self.tinggi_kepala
                       + (len(self.sel) // 7) * self.tinggi_baris)

    def draw(self):
        c = self.canv
        w = self.width / 7
        c.setFillColor(WARNA["judul"])
        c.rect(0, self.height - self.tinggi_kepala, self.width,
               self.tinggi_kepala, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 8.5)
        for j, h in enumerate(HARI_SINGKAT_ID):
            c.drawCentredString(w * j + w / 2,
                                self.height - self.tinggi_kepala + 3,
                                h)
        pertama = True
        for i, b in enumerate(self.sel):
            baris, j = divmod(i, 7)
            x = w * j
            y_atas = (self.height - self.tinggi_kepala
                      - baris * self.tinggi_baris)
            y_bawah = y_atas - self.tinggi_baris
            c.setStrokeColor(colors.white)
            c.setLineWidth(0.6)
            if b is None:
                c.setFillColor(colors.white)
                c.rect(x, y_bawah, w, self.tinggi_baris,
                       stroke=1, fill=1)
                continue
            tj = b.get("tidur_jam")
            c.setFillColor(_sel_panas(tj, self.kebutuhan))
            c.rect(x, y_bawah, w, self.tinggi_baris,
                   stroke=1, fill=1)
            d = b["_date"]
            if pertama or d.day == 1:
                label = f"{d.day} {BULAN_ID[d.month - 1]}"
            else:
                label = str(d.day)
            pertama = False
            c.setFont("Helvetica", 7.5)
            c.setFillColor(WARNA["redup"])
            c.drawString(x + 5, y_atas - 10, label)
            c.setFont("Helvetica-Bold", 11)
            c.setFillColor(WARNA["judul"])
            teks = (f"{fmt_angka(tj, 1)} j"
                    if tj is not None else "—")
            c.drawCentredString(x + w / 2, y_bawah + 6.5, teks)


def _blok_plugin(snapshot, kunci):
    if not snapshot:
        return None
    blok = snapshot.get(kunci)
    return blok if isinstance(blok, dict) else None


def baris_plugin(snapshot, kunci, judul):
    """Flowable ringkasan satu blok plugin snapshot: judul +
    ringkasan 1 baris resmi + status/level perhatian. Untuk blok
    amplop lama (FP-05/FP-07: {status, terkumpul, syaratMinimum})
    tampilkan keadaan terkumpulnya secara jujur."""
    blok = _blok_plugin(snapshot, kunci)
    out = [P(judul, "h3")]
    if blok is None:
        out.append(P(
            "Blok ini belum tersedia pada salinan data aplikasi "
            "terakhir — bagian ini tidak diisi tebakan."))
        return out
    if blok.get("ringkasan1Baris"):
        out.append(P(sanitasi_teks(str(blok["ringkasan1Baris"]))))
        status = blok.get("status") or "-"
        level = blok.get("attentionLevel") or "-"
        out.append(P(
            f"Status blok: {status_awam(status)}; tingkat "
            f"perhatian: {status_awam(level)}.",
            "kecil"))
    else:
        status = blok.get("status") or "-"
        terkumpul = blok.get("terkumpul")
        syarat = blok.get("syaratMinimum")
        out.append(P(
            f"Status blok: {status_awam(status)}"
            + (f"; data terkumpul {fmt_bulat(terkumpul)} dari "
               f"syarat minimum {fmt_bulat(syarat)}."
               if terkumpul is not None and syarat is not None
               else ".")
            + " Bila syarat belum terpenuhi, blok ini memang "
              "belum menerbitkan angka — ditampilkan apa adanya.",
            ))
    return out


def teks_fp01(snapshot):
    """FP-01 keteraturan sirkadian: SRI + jetlag sosial resmi."""
    blok = _blok_plugin(snapshot, "keteraturanSirkadian")
    if not blok or not blok.get("data"):
        return None
    d = blok["data"]
    potongan = []
    if d.get("sri14Hari") is not None:
        potongan.append(
            f"Indeks keteraturan tidur (SRI) 14 hari: "
            f"<b>{fmt_angka(d['sri14Hari'], 1)}</b> dari 100 "
            f"(dari {fmt_bulat(d.get('jumlahPasangan14'))} "
            "pasangan hari berurutan; SRI mengukur seberapa sama "
            "jam tidurmu dari hari ke hari — makin tinggi, makin "
            "teratur)")
    if d.get("socialJetlagMenit") is not None:
        potongan.append(
            f"jetlag sosial (selisih titik tengah tidur akhir "
            f"pekan vs hari kerja): "
            f"{fmt_angka(d['socialJetlagMenit'], 1)} menit "
            "(selisih jam tidur akhir pekan vs hari kerja — "
            "makin kecil, makin selaras ritmemu)")
    if d.get("titikTengahTidurTeks"):
        potongan.append(
            f"titik tengah tidur biasanya pukul "
            f"{d['titikTengahTidurTeks']}")
    if not potongan:
        return None
    return ("<b>Ritme sirkadian (FP-01):</b> " + "; ".join(potongan)
            + ".")


def teks_fp02_mingguan(snapshot):
    """FP-02: jeda pendinginan otonom & HRR-60 sesi terakhir +
    kaitan sesi malam ke malam sesudahnya (termasuk keterangan
    malam ke-2 bila pendinginan > 12 jam, sesuai medan plugin)."""
    blok = _blok_plugin(snapshot, "kecerdasanIntermiten")
    if not blok or not blok.get("data"):
        return None
    d = blok["data"]
    sesi = d.get("sesiTerakhir") or {}
    if not sesi:
        return None
    potongan = []
    nama = sesi.get("nama") or sesi.get("jenis") or "sesi terakhir"
    tanggal = ""
    if sesi.get("mulaiLokal"):
        try:
            tanggal = " " + fmt_tanggal(date.fromisoformat(
                str(sesi["mulaiLokal"])[:10]))
        except Exception:
            tanggal = ""
    potongan.append(f"Sesi intermiten terakhir: {nama}{tanggal}")
    hrr = sesi.get("hrr") or {}
    if hrr.get("hrr60DetikBpm") is not None:
        potongan.append(
            f"pemulihan detak 60 detik sesudah puncak (HRR-60): "
            f"{fmt_angka(hrr['hrr60DetikBpm'], 0)} bpm "
            "(seberapa cepat detakmu turun 1 menit sesudah "
            "puncak — makin besar angkanya, makin cepat pulih)")
    lag = sesi.get("lagPendinginanJam")
    if lag is not None:
        potongan.append(
            f"jeda pendinginan otonom (waktu sampai detak malam "
            f"kembali ke kisaran baseline): "
            f"{fmt_angka(lag, 1)} jam (makin pendek, makin cepat "
            f"tubuhmu kembali tenang sesudah olahraga)")
        if lag > 12:
            potongan.append(
                "karena jeda ini melewati 12 jam, dampak sesi "
                "malam ini masih terbawa ke malam berikutnya "
                "(malam ke-2) — tidur & HRV dua malam sesudah "
                "sesi layak dibaca sebagai satu rangkaian")
    base = sesi.get("baselineHrMalam") or {}
    if base.get("medianBpm") is not None:
        potongan.append(
            f"baseline detak malam pembanding: "
            f"{fmt_angka(base['medianBpm'], 1)} bpm "
            f"(±{fmt_angka(base.get('sdRobustBpm'), 1)})")
    ringkas = (d.get("ringkasanJendela") or {})
    if ringkas.get("medianLagPendinginanJam") is not None:
        potongan.append(
            f"nilai tengah jeda pendinginan "
            f"{fmt_bulat(ringkas.get('hari'))} hari terakhir: "
            f"{fmt_angka(ringkas['medianLagPendinginanJam'], 1)} jam "
            f"dari {fmt_bulat(ringkas.get('jumlahSesiRelevan'))} sesi")
    return ("<b>Olahraga malam & pendinginan (FP-02):</b> "
            + "; ".join(potongan) + ".")


def teks_fp03(snapshot):
    """FP-03: penyesuaian efisiensi panas tropis sesi luar ruang."""
    blok = _blok_plugin(snapshot, "efisiensiTermalAqi")
    if not blok or not blok.get("data"):
        return None
    d = blok["data"]
    sesi = d.get("sesiTerakhir") or {}
    potongan = []
    if sesi:
        potongan.append(
            f"Sesi luar ruang terakhir "
            f"{fmt_tanggal(date.fromisoformat(sesi['tanggal'])) if sesi.get('tanggal') else ''}: "
            f"indeks panas {fmt_angka(sesi.get('heatIndexC'), 1)} °C")
        if sesi.get("efTerkoreksiCuaca") is not None:
            potongan.append(
                f"faktor efisiensi (EF) terkoreksi cuaca "
                f"{fmt_angka(sesi['efTerkoreksiCuaca'], 4)} "
                f"(EF mentah {fmt_angka(sesi.get('ef'), 4)}; "
                f"penalti panas "
                f"{fmt_angka(sesi.get('penaltiPanasEf'), 4)}, "
                f"penalti polusi "
                f"{fmt_angka(sesi.get('penaltiPolusiEf'), 4)}; "
                f"EF = jarak tempuh per detak jantung — makin "
                f"tinggi, makin efisien larimu pada cuaca itu)")
    model = d.get("modelKoreksi") or {}
    if model.get("trenKebugaranEfPer30Hari") is not None:
        potongan.append(
            f"tren efisiensi model koreksi personal (metode tren "
            f"nilai tengah): {fmt_angka(model['trenKebugaranEfPer30Hari'], 4)} "
            "per 30 hari (naik berarti kebugaran larimu membaik)")
    if d.get("statusKoreksi"):
        potongan.append(
            f"status koreksi: {status_awam(d['statusKoreksi'])}")
    if not potongan:
        return None
    return ("<b>Efisiensi panas tropis (FP-03):</b> "
            + "; ".join(potongan) + ".")


def teks_status_pola_gerbang(snapshot):
    """Status pola lulus gerbang (D183-G Bulanan-5): dua keluarga
    uji resmi — polaWawasan (pembagi FDR terkunci 30) +
    penghubungKejadian (pembagi FDR terkunci 17) = 47 uji
    terkunci; terbit/ditahan + lensa 90 hari vs sepanjang waktu
    dari medan lensa blok polaWawasan."""
    if not snapshot:
        return None
    pw = snapshot.get("polaWawasan") or {}
    ph = snapshot.get("penghubungKejadian") or {}
    if not pw and not ph:
        return None
    lensa = pw.get("lensa") or {}
    fdr_pw = lensa.get("pembagiFdrTerkunci")
    fdr_ph = (ph.get("penegakanGerbang") or {}).get(
        "pembagiFdrTerkunci")
    total_terkunci = None
    if fdr_pw is not None and fdr_ph is not None:
        total_terkunci = int(fdr_pw) + int(fdr_ph)
    terbit = (pw.get("jumlahTerbit") or 0) + (ph.get("jumlahTerbit")
                                              or 0)
    diuji = (pw.get("jumlahDiuji") or 0) + (ph.get("jumlahDiuji")
                                            or 0)
    ditahan = (pw.get("jumlahDitahan") or 0) \
        + (ph.get("jumlahDitahan") or 0)
    potongan = [
        f"Total uji terkunci kedua keluarga pola: "
        f"{fmt_bulat(total_terkunci) if total_terkunci is not None else '—'} "
        f"(wawasan {fmt_bulat(fdr_pw) if fdr_pw is not None else '—'} "
        f"+ penghubung kejadian "
        f"{fmt_bulat(fdr_ph) if fdr_ph is not None else '—'})"]
    potongan.append(
        f"dari {fmt_bulat(diuji)} pola yang diuji, "
        f"{fmt_bulat(terbit)} terbit (lulus gerbang) dan "
        f"{fmt_bulat(ditahan)} ditahan")
    l90 = lensa.get("aktif90Hari") or {}
    lsw = lensa.get("sepanjangWaktu") or {}
    if l90.get("jumlahLolosGerbang") is not None:
        potongan.append(
            f"lensa 90 hari: {fmt_bulat(l90['jumlahLolosGerbang'])} "
            f"dari {fmt_bulat(l90.get('jumlahDiuji'))} lolos")
    if lsw.get("jumlahTerbit") is not None:
        potongan.append(
            f"lensa sepanjang waktu: "
            f"{fmt_bulat(lsw['jumlahTerbit'])} dari "
            f"{fmt_bulat(lsw.get('jumlahDiuji'))} terbit")
    return ("<b>Status gerbang pola (ESS + koreksi FDR):</b> "
            "ESS adalah ukuran seberapa banyak data efektif yang "
            "mendukung tiap pola; FDR adalah koreksi uji berganda "
            "agar pola yang lolos bukan kebetulan. "
            + "; ".join(potongan) + ".")


def temuan_pergeseran(snapshot):
    """Temuan titik perubahan dari jalur BENAR (D183-G Bagian 2/4):
    snapshot.analisisPascaOlahraga.pergeseranPola.temuan.
    Mengembalikan list dict temuan (kosong bila tak tersedia)."""
    if not snapshot:
        return []
    blok = ((snapshot.get("analisisPascaOlahraga") or {})
            .get("pergeseranPola") or {})
    return [t for t in (blok.get("temuan") or [])
            if isinstance(t, dict)]


def baris_pergeseran(snapshot):
    """Flowable teks temuan titik perubahan (dipakai bulanan;
    klinis merender penandanya sendiri lewat penanda_klinis).
    None bila tidak ada temuan."""
    temuan = temuan_pergeseran(snapshot)
    if not temuan:
        return None
    out = [P("<b>Titik perubahan yang terpantau aplikasi:</b>")]
    for t in temuan:
        try:
            tgl = fmt_tanggal(date.fromisoformat(t["tanggalTitik"]))
        except Exception:
            tgl = str(t.get("tanggalTitik") or "-")
        out.append(P(
            f"• {t.get('labelSeri', t.get('seri', 'Penanda'))}: "
            f"nilai tengah bergeser dari "
            f"{fmt_angka(t.get('nilaiTengahSebelum'), 1)} ke "
            f"{fmt_angka(t.get('nilaiTengahSesudah'), 1)} "
            f"{t.get('satuan', '')} sejak {tgl} — status: "
            f"{t.get('status', '')} (didukung "
            f"{fmt_bulat(t.get('konfigurasiPendukung'))} dari "
            f"{fmt_bulat(t.get('konfigurasiTotal'))} cara hitung)."))
    out.append(P(
        "Titik perubahan adalah penanda statistik atas data jam "
        "milikmu sendiri — belum tentu berarti apa-apa secara "
        "medis.", "kecil"))
    return out


def ringkasan_kesiapan_7hari(con, tanggal_akhir):
    """Skor Kesiapan 7 hari dari modul resmi kesiapan
    (compute_block per tanggal; R-DEV-01). -> list
    {tanggal, skor, zona} untuk hari yang berhasil dihitung."""
    try:
        import kesiapan as _kes
        cfg = _cfg_penuh()
    except Exception:
        return []
    hasil = []
    for i in range(6, -1, -1):
        d = tanggal_akhir - timedelta(days=i)
        try:
            blok = _kes.compute_block(con, cfg, d.isoformat())
        except Exception:
            continue
        if blok and blok.get("skor") is not None:
            hasil.append({"tanggal": d, "skor": blok["skor"],
                          "zona": blok.get("zona") or "",
                          "status": blok.get("status") or ""})
    return hasil


def penanda_klinis(con, snapshot, awal, akhir):
    """Tanggal penanda panel klinis: titik perubahan signifikan
    (pergeseranPola.temuan) + awal episode penting
    (episodes.daftar_episodes resmi). -> (list tanggal unik
    terurut, list teks legenda)."""
    tanggal_set = []
    legenda = []
    for t in temuan_pergeseran(snapshot):
        try:
            d = date.fromisoformat(t["tanggalTitik"])
        except Exception:
            continue
        if awal <= d <= akhir and d not in tanggal_set:
            tanggal_set.append(d)
            legenda.append(
                f"{fmt_tanggal(d)}: titik perubahan "
                f"{t.get('labelSeri', '')} "
                f"({fmt_angka(t.get('nilaiTengahSebelum'), 1)} ke "
                f"{fmt_angka(t.get('nilaiTengahSesudah'), 1)} "
                f"{t.get('satuan', '')})")
    try:
        import episodes as _ep
        for e in _ep.daftar_episodes(con):
            try:
                d = date.fromisoformat(e["tanggal_mulai"])
            except Exception:
                continue
            if awal <= d <= akhir and d not in tanggal_set:
                tanggal_set.append(d)
                legenda.append(
                    f"{fmt_tanggal(d)}: awal episode "
                    f"{jenis_episode_awam(e.get('jenis', ''))} "
                    f"({e.get('ringkasan', '')})")
    except Exception:
        pass
    return sorted(tanggal_set), legenda
