# Bagian 08 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama
# modul report_engine, persis seperti sebelum penguraian. Jangan
# diimpor langsung.
#
# Isi bagian ini (overhaul D183-G, 2026-12-05):
#   * Font TTF lokal (D184-G Bagian 3a: rantai pilihan
#     Liberation Sans -> Noto Sans -> DejaVu Sans proyek)
#     didaftarkan dengan nama 'Helvetica'/'Helvetica-Bold'
#     agar SELURUH gaya & primitif canvas yang sudah ada otomatis
#     memakai font berglif Unicode lengkap (rho, Delta, >=, <=,
#     +/-, en-dash) tanpa mengubah panggilan lama. Bila berkas
#     font hilang, pendaftaran dilewati anggun: Helvetica bawaan
#     reportlab tetap dipakai (glif khusus mungkin tak tampil).
#   * sanitasi_teks(): pembersih terpusat kebocoran $...$ LaTeX
#     mentah; diterapkan lewat P() & kepala_tabel() yang
#     didefinisikan ulang di sini (pembangun lama memanggil nama
#     global saat runtime, jadi definisi ini yang berlaku).
#   * Metadata D183-G Bagian 1a/1b: sync_id sinkron lulus terakhir
#     + hitungan final/sementara date_finality per jendela format,
#     ditampilkan transparan pada pita sampul baru.
#   * atl_ctl_tsb() didefinisikan ulang: ATL/CTL/TSB kini dari
#     beban_trimp.compute_block resmi (bukan EWMA lokal laporan).
#   * tebing_tidur() didefinisikan ulang: 3 kelompok D183-G.
#   * Pembantu editorial Bagian 3: kartu KPI & kotak sorotan.
#   * theil_sen(): estimator tren generik pendukung render grafik
#     (matematika gambar, BUKAN statistik proyek - klaim pola
#     resmi tetap milik gerbang proyek).

import re as _re_d183

# ------------------------------------------------------------------
# Font lokal proyek (D183-G Bagian 2a & 3; rantai D184-G 3a)
# ------------------------------------------------------------------

FONT_FOLDER = HOME / "fonts"
FONT_REGULAR = FONT_FOLDER / "DejaVuSans.ttf"
FONT_BOLD = FONT_FOLDER / "DejaVuSans-Bold.ttf"
FONT_TERDAFTAR = False
# D184-G Bagian 3a: hierarki font sans-serif modern yang bersih.
# Urutan pilihan (diperiksa keberadaan TTF-nya di sistem):
#   1. Liberation Sans (metrik Helvetica, bersih modern)
#   2. Noto Sans (keluarga yang sama dengan konfirmasi tugas)
#   3. DejaVu Sans proyek (fonts/, sudah terdaftar sejak D183-G)
# Nama yang benar-benar dipakai tercatat di FONT_DIPAKAI.
FONT_DIPAKAI = "Helvetica bawaan reportlab (TTF tidak ditemukan)"
_KANDIDAT_FONT = [
    ("Liberation Sans",
     "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
     "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
    ("Noto Sans",
     "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
     "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"),
    ("DejaVu Sans", str(FONT_REGULAR), str(FONT_BOLD)),
]


def _daftar_font_lokal():
    """Daftarkan pasangan TTF sans-serif terbaik yang tersedia
    sebagai 'Helvetica'/'Helvetica-Bold' (lihat _KANDIDAT_FONT).
    Fallback anggun: tidak ada TTF yang bisa didaftarkan ->
    kembalikan False, Helvetica bawaan reportlab tetap berlaku."""
    global FONT_TERDAFTAR, FONT_DIPAKAI
    try:
        from reportlab.pdfbase import pdfmetrics as _pm
        from reportlab.pdfbase.ttfonts import TTFont as _TTF
        for nama, biasa, tebal in _KANDIDAT_FONT:
            if Path(biasa).exists() and Path(tebal).exists():
                _pm.registerFont(_TTF("Helvetica", biasa))
                _pm.registerFont(_TTF("Helvetica-Bold", tebal))
                FONT_TERDAFTAR = True
                FONT_DIPAKAI = nama
                return True
    except Exception:
        FONT_TERDAFTAR = False
    return FONT_TERDAFTAR


_daftar_font_lokal()

# ------------------------------------------------------------------
# Sanitasi teks (D183-G Bagian 2a)
# ------------------------------------------------------------------

_PERINTAH_LATEX = [
    (r"\rho", "ρ"), (r"\Delta", "Δ"), (r"\delta", "δ"),
    (r"\pm", "±"), (r"\geq", "≥"), (r"\geqslant", "≥"),
    (r"\ge", "≥"), (r"\leq", "≤"), (r"\leqslant", "≤"),
    (r"\le", "≤"), (r"\times", "×"), (r"\rightarrow", "→"),
    (r"\to", "→"), (r"\approx", "≈"), (r"\cdot", "·"),
    (r"\%", "%"), (r"\&", "&"), (r"\_", "_"),
    (r"\alpha", "α"), (r"\beta", "β"), (r"\sigma", "σ"),
    (r"\mu", "µ"),
]


def sanitasi_teks(teks):
    """Bersihkan pembungkus $...$ LaTeX mentah & perintah LaTeX
    umum menjadi simbol Unicode bersih. Teks non-string dan teks
    yang sudah bersih dikembalikan apa adanya. Tag markup
    reportlab (<b>, <font ...>) tidak disentuh."""
    if not isinstance(teks, str) or "$" not in teks \
            and "\\" not in teks:
        return teks
    s = teks
    for perintah, simbol in _PERINTAH_LATEX:
        s = s.replace(perintah, simbol)
    # $...$ -> isinya; \(...\) / \[...\] -> isinya; sisa $ dibuang.
    s = _re_d183.sub(r"\$([^$]*)\$", r"\1", s)
    s = s.replace("\\(", "").replace("\\)", "")
    s = s.replace("\\[", "").replace("\\]", "")
    s = s.replace("$", "")
    return s


def P(teks, gaya="isi"):  # noqa: F811 - definisi ulang D183-G
    return Paragraph(sanitasi_teks(teks), GAYA[gaya])


def kepala_tabel(teks):  # noqa: F811 - definisi ulang D183-G
    return Paragraph(sanitasi_teks(teks), GAYA["kepala"])


# Pola & wawasan snapshot: sanitasi kalimatnya di sumber kutip.
_pola_terbit_asli = pola_terbit
_wawasan_terpilih_asli = wawasan_terpilih


def pola_terbit(snapshot, maks):  # noqa: F811
    hasil = []
    for p in _pola_terbit_asli(snapshot, maks):
        q = dict(p)
        if isinstance(q.get("kalimat"), str):
            q["kalimat"] = sanitasi_teks(q["kalimat"])
        hasil.append(q)
    return hasil


def wawasan_terpilih(snapshot, maks):  # noqa: F811
    hasil = []
    for w in _wawasan_terpilih_asli(snapshot, maks):
        q = dict(w)
        for kunci in ("judul", "ringkasan"):
            if isinstance(q.get(kunci), str):
                q[kunci] = sanitasi_teks(q[kunci])
        hasil.append(q)
    return hasil


# ------------------------------------------------------------------
# Metadata: sinkron lulus terakhir + finalitas jendela (Bagian 1)
# ------------------------------------------------------------------

def sinkron_lulus_terakhir(con):
    """id sinkron LULUS terakhir (status sukses + gerbang lulus)
    dari sync_log; None bila belum ada. Dipakai cap 'Sinkron
    acuan' sampul & medan sync_id penunjuk laporan."""
    for syarat in ("status = 'sukses' AND gate = 'lulus'",
                   "gate = 'lulus'"):
        try:
            r = con.execute(
                f"SELECT id FROM sync_log WHERE {syarat} "
                "ORDER BY id DESC LIMIT 1").fetchone()
        except sqlite3.Error:
            return None
        if r:
            return int(r[0])
    return None


def hitung_finalitas(con, awal, akhir):
    """(jumlah_final, jumlah_sementara) pada rentang inklusif
    menurut tabel date_finality (aturan D21). Tanggal yang tidak
    ada di tabel dihitung SEMENTARA (belum terbukti final)."""
    if awal is None or akhir is None or akhir < awal:
        return 0, 0
    total = (akhir - awal).days + 1
    try:
        n_final = con.execute(
            "SELECT COUNT(*) FROM date_finality WHERE date "
            "BETWEEN ? AND ? AND status = 'FINAL'",
            (awal.isoformat(), akhir.isoformat())).fetchone()[0]
    except sqlite3.Error:
        n_final = 0
    return int(n_final), int(total - n_final)


_ambil_meta_asli = ambil_meta


def ambil_meta(con, tanggal_buat):  # noqa: F811 - diperluas D183-G
    """ambil_meta lama + sync_id sinkron lulus terakhir +
    rincian final/sementara per jendela format (mingguan 7 hari,
    bulanan 30 hari, klinis SELURUH rentang klinis dari hari
    pertama tercatat s/d data_sampai — D184-G Bagian 1c:
    penghitung klinis sebelumnya keliru memakai 30 hari)."""
    meta = _ambil_meta_asli(con, tanggal_buat)
    meta["sync_id"] = sinkron_lulus_terakhir(con)
    meta["sync_id_teks"] = (f"#{meta['sync_id']}"
                            if meta["sync_id"] is not None
                            else "belum ada")
    ds = meta.get("data_sampai")
    fin = {}
    for jenis, n_hari in (("mingguan", 7), ("bulanan", 30)):
        if ds is not None:
            fin[jenis] = hitung_finalitas(
                con, ds - timedelta(days=n_hari - 1), ds)
        else:
            fin[jenis] = (0, 0)
    if ds is not None:
        try:
            awal_klinis = con.execute(
                "SELECT MIN(date) FROM daily WHERE date <= ?",
                (ds.isoformat(),)).fetchone()[0]
        except sqlite3.Error:
            awal_klinis = None
        if awal_klinis:
            fin["klinis"] = hitung_finalitas(
                con, date.fromisoformat(awal_klinis), ds)
        else:
            fin["klinis"] = (0, 0)
    else:
        fin["klinis"] = (0, 0)
    meta["finalitas"] = fin
    return meta


_JENIS_DARI_JUDUL = {v: k for k, v in NAMA_TAMPIL.items()}


def pita_sampul(judul, sub, meta):  # noqa: F811 - banner D183-G
    """Banner kepala berstruktur (Bagian 3): judul + sub periode
    + lencana rentang tanggal nyata di kiri (D184-G Bagian 3a:
    teks redundan "Periode: Laporan 7 Hari / Laporan Sebulan /
    Ringkasan Dokter" DIHAPUS, diganti rentang tanggal nyata
    dari meta["rentang_teks"] yang diisi pembangun tiap format)
    + baris identitas perangkat (Bagian 1) di kiri; kotak
    metadata transparan di kanan (data sampai + hari lengkap
    terakhir, dibuat, sinkron acuan, rincian final/sementara
    jendela format ini).
    """
    jenis = _JENIS_DARI_JUDUL.get(judul)
    fin = (meta.get("finalitas") or {}).get(jenis, (0, 0))
    rentang = meta.get("rentang_teks") or meta.get(
        "data_sampai_singkat", "-")
    lencana = (f"Rentang: {rentang} · Data sampai: "
               f"{meta.get('data_sampai_singkat', '-')}")
    kiri = [Paragraph(judul, GAYA["pita_judul"]),
            Paragraph(sub, GAYA["pita_sub"]),
            Paragraph(lencana, GAYA["pita_sub"]),
            Paragraph(
                f"Perangkat: {meta.get('perangkat_teks', 'menunggu sinkron perangkat')}",
                GAYA["pita_sub"])]
    kanan = Paragraph(
        f"Data sampai: <b>{meta['data_sampai_teks']}</b> "
        f"(hari lengkap terakhir)<br/>"
        f"Dibuat: {meta['dibuat_teks']}<br/>"
        f"Sinkron acuan: <b>{meta.get('sync_id_teks', '-')}</b><br/>"
        f"Cakupan jendela: {fin[0]} hari final, {fin[1]} hari "
        f"sementara (jendela revisi Garmin)", GAYA["pita_cap"])
    t = Table([[kiri, kanan]], colWidths=[102 * mm, 78 * mm],
              hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), WARNA["judul"]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LINEBELOW", (0, 0), (-1, 0), 2.2, WARNA["aksen"]),
    ]))
    return t


# ------------------------------------------------------------------
# Beban resmi: atl_ctl_tsb dari beban_trimp (Bagian 2d, R-DEV-01)
# ------------------------------------------------------------------

def atl_ctl_tsb(con, tanggal_data, hr_maks=None):  # noqa: F811
    """ATL/CTL/TSB + ACWR kini dari beban_trimp.compute_block
    resmi (ATL EWMA tau 7, CTL EWMA tau 42 untuk blok; ACWR EWMA
    tau 7/28 dari acwr_ewma di dalam blok yang sama) — laporan
    TIDAK lagi menjalankan EWMA lokalnya sendiri. Kunci keluaran
    kompatibel dengan pemakai lama + 'acwr' & 'blok'."""
    import beban_trimp as _bt
    cfg = _cfg_penuh()
    try:
        blok = _bt.compute_block(con, cfg, tanggal_data.isoformat())
    except Exception:
        return None
    if blok.get("atl") is None or blok.get("ctl") is None:
        return None
    peta = _bt.daily_trimp(con, cfg)
    ew = blok.get("acwrEwma") or {}
    return {"atl": blok["atl"], "ctl": blok["ctl"],
            "tsb": blok["tsb"], "peta": peta,
            "acwr": ew.get("rasio", blok.get("acwr")),
            "acwr_detail": ew, "blok": blok}


def narasi_tsb(tsb, acwr):
    """Kalimat awam bercabang pada nilai TSB aktual (Bagian 2d)
    + rasio ACWR EWMA resmi. Angka diformat dari nilai nyata."""
    if tsb is None:
        return ""
    if tsb <= -10:
        inti = (f"Keseimbangan bebanmu (TSB) saat ini "
                f"{fmt_angka(tsb, 1)} — negatif cukup besar, "
                "artinya beban latihan akhirmu menumpuk jauh di "
                "atas kebiasaan jangka panjangmu. Tubuh sedang "
                "membawa kelelahan; pemulihan ekstra layak "
                "diprioritaskan sebelum menambah beban.")
    elif tsb < -2:
        inti = (f"Keseimbangan bebanmu (TSB) saat ini "
                f"{fmt_angka(tsb, 1)} — negatif, artinya beban "
                "terkini sedikit di atas kebiasaan jangka "
                "panjangmu; kelelahan ringan sedang terbawa.")
    elif tsb <= 5:
        inti = (f"Keseimbangan bebanmu (TSB) saat ini "
                f"{fmt_angka(tsb, 1)} — di sekitar nol, artinya "
                "beban terkini seimbang dengan kebiasaan jangka "
                "panjangmu: zona yang umumnya produktif untuk "
                "menjaga kebugaran tanpa menumpuk kelelahan.")
    else:
        inti = (f"Keseimbangan bebanmu (TSB) saat ini "
                f"{fmt_angka(tsb, 1)} — positif, artinya beban "
                "terkini lebih ringan dari kebiasaan jangka "
                "panjangmu; tubuh relatif segar dan berada pada "
                "fase pemulihan.")
    if acwr is not None:
        inti += (f" Rasio Beban Aman (ACWR, rasio beban akut "
                 f"terhadap kronis versi rata-rata bergerak "
                 f"eksponensial resmi) adalah "
                 f"{fmt_angka(acwr, 2)} "
                 f"(kisaran yang umum dianjurkan 0,8–1,3).")
    return inti


# ------------------------------------------------------------------
# Peta tebing tidur 3 kelompok (Bagian 2c)
# ------------------------------------------------------------------

TEBING_BIN = [("<4,5 jam", 0, 4.5), ("4,5–6,0 jam", 4.5, 6.0),
              ("≥6,0 jam", 6.0, 99)]


def tebing_tidur(con, tanggal_data):  # noqa: F811 - 3 kelompok
    """3 kelompok malam menurut lama tidur -> jumlah malam,
    median HRV malam itu, median detak istirahat esok, median
    Body Battery tertinggi. Kelompok 0 malam TETAP dikembalikan
    (median None -> builder menampilkan '—' jujur)."""
    baris0 = con.execute("SELECT MIN(date) FROM daily").fetchone()
    if not baris0 or not baris0[0]:
        return [{"label": label, "n": 0, "hrv": None,
                 "rhr_esok": None, "bb": None, "n_rhr": 0}
                for label, _lo, _hi in TEBING_BIN]
    awal = date.fromisoformat(baris0[0])
    harian = ambil_harian(con, awal, tanggal_data)
    hasil = []
    for label, lo, hi in TEBING_BIN:
        hrv_l, rhr_l, bb_l = [], [], []
        n = 0
        for iso in sorted(harian):
            b = harian[iso]
            detik = b.get("sleep_seconds")
            if not detik:
                continue
            jam = detik / 3600.0
            if not (lo <= jam < hi):
                continue
            n += 1
            if b.get("hrv_last_night") is not None:
                hrv_l.append(b["hrv_last_night"])
            if b.get("bb_max") is not None:
                bb_l.append(b["bb_max"])
            esok = harian.get(
                (b["_date"] + timedelta(days=1)).isoformat())
            if esok and esok.get("resting_hr") is not None:
                rhr_l.append(esok["resting_hr"])
        hasil.append({"label": label, "n": n,
                      "hrv": median_atau_none(hrv_l),
                      "rhr_esok": median_atau_none(rhr_l),
                      "bb": median_atau_none(bb_l),
                      "n_rhr": len(rhr_l)})
    return hasil


# ------------------------------------------------------------------
# Editorial: kartu KPI & kotak sorotan (Bagian 3)
# ------------------------------------------------------------------

_WARNA_ARAH = {"baik": "#15803D", "perhatian": "#B45309",
               "netral": "#64748B"}


def _nada_arah(arah):
    if "arah baik" in (arah or ""):
        return "baik"
    if "perlu diperhatikan" in (arah or ""):
        return "perhatian"
    return "netral"


def kartu_kpi(angka_kunci):
    """Deretan kartu KPI bersama ketiga format: nilai utama
    besar, pembanding baseline, lencana arah berwarna semantik
    tenang. angka_kunci: list dict hitung_mingguan."""
    sel = []
    for a in angka_kunci:
        des = a["desimal"]
        nada = _WARNA_ARAH[_nada_arah(a["arah"])]
        # D185-G (T148): kunci lokal kamus KPI diganti namanya
        # dari "catatan" menjadi "keterangan_kpi" (mis. rincian
        # zona Hijau/Kuning/Merah skor kesiapan) sebagai pengganti
        # baris "kebiasaan 28 hari" — kunci lokal mesin laporan,
        # BUKAN medan skema snapshot hulu (life_events.catatan
        # tidak disentuh; penjaga T148 tetap berlaku untuknya).
        baris_dasar = (sanitasi_teks(a["keterangan_kpi"])
                       if a.get("keterangan_kpi")
                       else (f"kebiasaan 28 hari: "
                            f"{fmt_angka(a['dasar'], des)} "
                            f"{a['satuan']}"))
        isi = [
            Paragraph(sanitasi_teks(a["label"]), GAYA["kpi_label"]),
            Paragraph(
                f"{fmt_angka(a['pekan'], des)} "
                f"<font size=8>{a['satuan']}</font>",
                GAYA["kpi_nilai"]),
            Paragraph(baris_dasar, GAYA["kpi_arah"]),
            Paragraph(
                f"<font color=\"{nada}\">● {a['arah']}</font>",
                GAYA["kpi_arah"]),
        ]
        sel.append(isi)
    lebar = 180 * mm / max(len(sel), 1)
    t = Table([sel], colWidths=[lebar] * len(sel), hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), WARNA["latar_kartu"]),
        ("BOX", (0, 0), (-1, -1), 0.5, WARNA["garis"]),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, WARNA["garis"]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def kotak_sorotan(judul_teks, isi_flowable):
    """Kotak sorotan wawasan: bingkai aksen kiri tebal + latar
    lembut; isi_flowable = list flowable isi kotak."""
    dalam = []
    if judul_teks:
        dalam.append(P(f"<b>{judul_teks}</b>", "isi"))
    dalam.extend(isi_flowable)
    t = Table([[dalam]], colWidths=[180 * mm], hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1),
         colors.HexColor("#F8FAFC")),
        ("LINEBEFORE", (0, 0), (0, -1), 3, WARNA["aksen"]),
        ("BOX", (0, 0), (-1, -1), 0.4, WARNA["garis"]),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return t


# ------------------------------------------------------------------
# Matematika pendukung render: Theil-Sen & persentil
# ------------------------------------------------------------------

def theil_sen(pasangan):
    """Estimator kemiringan Theil-Sen generik (median kemiringan
    semua pasangan titik) + intersep median. Matematika pendukung
    GAMBAR garis tren scatter — bukan statistik klaim proyek.
    -> (kemiringan, intersep) atau (None, None)."""
    titik = [(float(x), float(y)) for x, y in pasangan
             if x is not None and y is not None]
    n = len(titik)
    if n < 3:
        return None, None
    miring = []
    for i in range(n):
        for j in range(i + 1, n):
            dx = titik[j][0] - titik[i][0]
            if dx != 0:
                miring.append((titik[j][1] - titik[i][1]) / dx)
    if not miring:
        return None, None
    m = statistics.median(miring)
    b = statistics.median([y - m * x for x, y in titik])
    return m, b


def persentil(nilai, q):
    """Persentil q (0-100) interpolasi linear dari nilai mentah
    (statistik deskriptif render, sejajar median yang sudah lama
    dihitung laporan dari data mentah yang sama)."""
    v = sorted(float(x) for x in nilai if x is not None)
    if not v:
        return None
    if len(v) == 1:
        return v[0]
    posisi = (len(v) - 1) * (q / 100.0)
    bawah = int(math.floor(posisi))
    atas = min(bawah + 1, len(v) - 1)
    frac = posisi - bawah
    return v[bawah] + (v[atas] - v[bawah]) * frac
