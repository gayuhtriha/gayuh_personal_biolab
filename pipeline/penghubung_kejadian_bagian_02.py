# Bagian 02 dari modul penghubung_kejadian - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade penghubung_kejadian.py ke dalam ruang nama modul
# penghubung_kejadian, persis seperti sebelum penguraian. Jangan diimpor langsung.


# Definisi 17 hubungan — PERSIS prototipe audit AI-03 (prediktor,
# hasil, pengelompokan, dan labelnya), ditambah templat kalimat.
def hitung_semua(conn):
    """Hitung ke-17 hubungan dari koneksi history.db.
    Mengembalikan (daftar_hasil, meta). Murni baca."""
    daily, act_total, act_raket, n_life, dikecualikan = _load(conn)
    dates = [d for d in sorted(daily.keys())
             if d not in dikecualikan]
    H = []

    def grup_tidur(v):  # jam tidur: <5 pendek (A) vs >=5 (B)
        return "A" if v < 5.0 else "B"
    NAMA_TIDUR_A, NAMA_TIDUR_B = "Tidur < 5 jam", "Tidur >= 5 jam"
    # Catatan prototipe: pisah kanonis <6 vs >=7 jam TIDAK layak
    # di data ini — hanya 3 dari 60 malam yang >= 7 jam (n
    # kelompok < 8). Nilai tengah tidur keseluruhan hanya
    # sekitar 4,6 jam, jadi kelompok B adalah "lebih panjang
    # dari biasanya", BUKAN "cukup". Pelabelan jujur ini disengaja.
    TPL_TIDUR = {"kondisiA": "sesudah malam tidur kurang dari 5 jam",
                 "kondisiB": "malam tidur 5 jam atau lebih"}

    def tpl_tidur(hasil):
        return dict(TPL_TIDUR, hasil=hasil)

    # ---------- P1: tidur(D) -> hasil hari D (+ sisa ke D+1) ----
    base_tidur = [(d, daily[d]["_sleep_h"]) for d in dates]
    H.append(_uji_pasangan(
        "P1a", "Setelah malam yang lebih panjang, detak jantung "
        "istirahat paginya cenderung lebih rendah",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Detak jantung istirahat hari D (bpm)", "resting_hr",
        [(d, s, daily[d]["resting_hr"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("detak jantung istirahat pagi itu")))
    H.append(_uji_pasangan(
        "P1b", "Setelah malam yang pendek, stres hari itu "
        "cenderung lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Rata-rata stres hari D (poin)", "stres",
        [(d, s, daily[d]["stress_avg"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("stres hari itu")))
    H.append(_uji_pasangan(
        "P1c", "Setelah malam yang pendek, langkah hari itu "
        "cenderung lebih sedikit",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Langkah hari D", "langkah",
        [(d, s, daily[d]["steps"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("langkah hari itu")))
    H.append(_uji_pasangan(
        "P1d", "Malam yang pendek cenderung diikuti detak jantung "
        "istirahat yang masih lebih tinggi keesokan harinya",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, s, daily[_next_date(d)]["resting_hr"]
          if _next_date(d) in daily else None)
         for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("detak jantung istirahat keesokan harinya")))

    # ---------- P2: tidur(D) -> HRV ------------------------------
    # UTAMA (P2a): hrv_last_night(D) = HRV malam yang sama dengan
    # sleep_seconds(D). P2b: varian tertunda ke malam berikutnya.
    H.append(_uji_pasangan(
        "P2a", "Malam tidur yang lebih panjang cenderung sejalan "
        "dengan HRV malam itu yang lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "HRV malam tidur yang sama, tercatat hari D (ms)", "hrv",
        [(d, s, daily[d]["hrv_last_night"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("HRV malam itu")))
    H.append(_uji_pasangan(
        "P2b", "Malam yang lebih panjang cenderung diikuti HRV "
        "malam berikutnya yang lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "HRV malam berikutnya, tercatat hari D+1 (ms)", "hrv",
        [(d, s, daily[_next_date(d)]["hrv_last_night"]
          if _next_date(d) in daily else None)
         for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("HRV malam berikutnya")))

    # ---------- P3: beban aktivitas(D) -> hasil D+1 --------------
    def grup_beban(v):
        if v >= 90.0:
            return "A"
        if v == 0.0:
            return "B"
        return None
    beban = [(d, act_total.get(d, 0.0)) for d in dates]
    TPL_BEBAN = {"kondisiA": "sesudah hari berolahraga berat "
                             "(90 menit atau lebih)",
                 "kondisiB": "hari tanpa olahraga"}

    def hasil_d1(d, kolom):
        nd = _next_date(d)
        return daily[nd][kolom] if nd in daily else None

    def tidur_d1(d):
        nd = _next_date(d)
        return daily[nd]["_sleep_h"] if nd in daily else None

    H.append(_uji_pasangan(
        "P3a", "Hari berolahraga berat cenderung diikuti HRV "
        "malam berikutnya yang berubah",
        "Total durasi aktivitas hari D (menit)",
        "HRV malam setelah hari D, tercatat hari D+1 (ms)", "hrv",
        [(d, b, hasil_d1(d, "hrv_last_night")) for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban,
        dict(TPL_BEBAN, hasil="HRV malam berikutnya")))
    H.append(_uji_pasangan(
        "P3b", "Hari berolahraga berat cenderung diikuti tidur "
        "malam berikutnya yang berbeda panjang",
        "Total durasi aktivitas hari D (menit)",
        "Durasi tidur malam setelah hari D, tercatat hari D+1 "
        "(jam)", "tidur_jam",
        [(d, b, tidur_d1(d)) for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban,
        dict(TPL_BEBAN, hasil="tidur malam berikutnya")))
    H.append(_uji_pasangan(
        "P3c", "Hari berolahraga berat cenderung diikuti detak "
        "jantung istirahat keesokan hari yang berubah",
        "Total durasi aktivitas hari D (menit)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, b, hasil_d1(d, "resting_hr")) for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban,
        dict(TPL_BEBAN, hasil="detak jantung istirahat keesokan "
                               "harinya")))

    def grup_raket(v):
        if v > 0.0:
            return "A"
        return "B"  # pembanding ditapis di pairs: tanpa aktivitas
    raket_pairs_base = [
        (d, act_raket.get(d, 0.0)) for d in dates
        if act_raket.get(d, 0.0) > 0 or act_total.get(d, 0.0) == 0.0]
    TPL_RAKET = {"kondisiA": "sesudah hari bermain tenis",
                 "kondisiB": "hari tanpa aktivitas"}
    H.append(_uji_pasangan(
        "P3d", "Hari bermain tenis cenderung diikuti HRV malam "
        "berikutnya yang berubah",
        "Durasi tenis hari D (menit)",
        "HRV malam setelah hari D, tercatat hari D+1 (ms)", "hrv",
        [(d, b, hasil_d1(d, "hrv_last_night"))
         for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket,
        dict(TPL_RAKET, hasil="HRV malam berikutnya")))
    H.append(_uji_pasangan(
        "P3e", "Hari bermain tenis cenderung diikuti tidur malam "
        "berikutnya yang berbeda panjang",
        "Durasi tenis hari D (menit)",
        "Durasi tidur malam setelah hari D, tercatat hari D+1 "
        "(jam)", "tidur_jam",
        [(d, b, tidur_d1(d)) for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket,
        dict(TPL_RAKET, hasil="tidur malam berikutnya")))
    H.append(_uji_pasangan(
        "P3f", "Hari bermain tenis cenderung diikuti detak "
        "jantung istirahat keesokan hari yang berubah",
        "Durasi tenis hari D (menit)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, b, hasil_d1(d, "resting_hr"))
         for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket,
        dict(TPL_RAKET, hasil="detak jantung istirahat keesokan "
                              "harinya")))

    # ---------- P4: mulai tidur larut(D) -> langkah & RHR hari D -
    def grup_larut(v):
        return "A" if v >= 0.0 else "B"  # >= 00:00 = larut
    larut = [(d, _start_lateness_hours(daily[d]["sleep_start_local"]))
             for d in dates]
    TPL_LARUT = {"kondisiA": "sesudah malam yang dimulai lewat "
                             "tengah malam",
                 "kondisiB": "malam yang dimulai sebelum tengah "
                             "malam"}
    H.append(_uji_pasangan(
        "P4a", "Malam yang dimulai lewat tengah malam cenderung "
        "diikuti langkah hari itu yang lebih sedikit",
        "Jam mulai tidur malam yang berakhir pagi hari D "
        "(>= 00:00 = larut)",
        "Langkah hari D", "langkah",
        [(d, l, daily[d]["steps"]) for d, l in larut],
        "Mulai tidur >= 00:00", "Mulai tidur sebelum 00:00",
        grup_larut, dict(TPL_LARUT, hasil="langkah hari itu")))
    H.append(_uji_pasangan(
        "P4b", "Malam yang dimulai lewat tengah malam cenderung "
        "diikuti detak jantung istirahat yang lebih tinggi",
        "Jam mulai tidur malam yang berakhir pagi hari D "
        "(>= 00:00 = larut)",
        "Detak jantung istirahat hari D (bpm)", "resting_hr",
        [(d, l, daily[d]["resting_hr"]) for d, l in larut],
        "Mulai tidur >= 00:00", "Mulai tidur sebelum 00:00",
        grup_larut,
        dict(TPL_LARUT, hasil="detak jantung istirahat hari itu")))

    # ---------- P5: DIPENSIUNKAN (SI-21, D142-G) --------------
    # Pola "stres rata-rata tinggi(D) -> tidur malam berikutnya"
    # tidak lagi diuji/dinilai: terbantahkan pada datanya
    # sendiri (lihat POLA_DIPENSIUNKAN di kepala modul). Pola
    # stres->tidur yang sah adalah W08 (stres puncak) di
    # pola_wawasan.py — tidak disentuh.

    # ---------- P6: tidur(D) -> Body Battery hari D ---------------
    H.append(_uji_pasangan(
        "P6a", "Setelah malam yang lebih panjang, Body Battery "
        "tertinggi hari itu cenderung lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Body Battery tertinggi hari D (poin)", "bb",
        [(d, s, daily[d]["bb_max"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("Body Battery tertinggi hari itu")))
    H.append(_uji_pasangan(
        "P6b", "Malam yang lebih panjang cenderung sejalan dengan "
        "pengisian Body Battery yang lebih besar",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Body Battery terisi (charged) hari D (poin)", "bb",
        [(d, s, daily[d]["bb_charged"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur,
        tpl_tidur("Body Battery yang terisi hari itu")))

    semua_tanggal = sorted(daily.keys())
    meta = {
        "rentangData": {
            "dari": semua_tanggal[0] if semua_tanggal else None,
            "sampai": semua_tanggal[-1] if semua_tanggal else None,
            "jumlahHari": len(semua_tanggal)},
        "lifeEventsJumlahBaris": n_life,
        "tanggalDikecualikanPerancu": sorted(dikecualikan),
    }
    return H, meta


def compute_block(conn, terbit_sebelumnya=None,
                  catat_stabilitas=False, path_registri=None):
    """Blok snapshot `penghubungKejadian` (Gelombang 5, D86-G;
    penegakan keras gerbang statistik D109-G; ESS + FDR
    terkunci + stabilitas sekuensial WP-4/D173-G): HANYA pola
    yang lolos ambang lama (kini termasuk syarat n efektif
    >= 20) DAN penegakan gerbang. Pola ditahan tidak
    diterbitkan — hanya jumlahnya + daftar id per kategori
    penegakan di kunci penegakanGerbang; perincian per pola
    tercatat di blok gerbangPola siklus analisis.
    Deterministik dari isi history.db + putusan gerbang atas
    data yang sama. terbit_sebelumnya: himpunan id yang terbit
    di snapshot sebelumnya (semantik gerbang-tidak-tersedia);
    None -> dibaca dari snapshot terbit terakhir.
    catat_stabilitas: True (jalur resmi build_snapshot) ->
    evaluasi bertanggal tanggal data terakhir dicatat ke
    registri evaluasi pola untuk stabilitas sekuensial
    (gagal-lunak)."""
    # Pasangan ditangkap dari perhitungan sendiri (pembungkus
    # sementara atas _uji_pasangan, dipulihkan sesudahnya) —
    # teknik yang sama seperti periksa_pola.pasangan_penghubung
    # — agar gerbang menilai pasangan yang persis sama dengan
    # yang diterbitkan, tanpa menghitung dua kali.
    global _uji_pasangan
    tangkapan = {}
    asli = _uji_pasangan

    def pembungkus(pid, judul, pred_label, hasil_label,
                   metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                   kalimat_tpl):
        tangkapan[pid] = [
            (p[1], p[2]) for p in pairs
            if p[1] is not None and p[2] is not None]
        return asli(pid, judul, pred_label, hasil_label,
                    metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                    kalimat_tpl)

    _uji_pasangan = pembungkus
    try:
        hasil, meta = hitung_semua(conn)
    finally:
        _uji_pasangan = asli
    import periksa_pola as _pp
    try:
        g = _pp.gerbang_dari_pasangan(tangkapan,
                                      m_fdr=M_P_TERKUNCI)
    except Exception as e:
        g = {"tersedia": False,
             "alasan": f"gerbang statistik gagal dijalankan: {e}",
             "hasil": {}}
    prev = (terbit_sebelumnya if terbit_sebelumnya is not None
            else _pp.terbit_sebelumnya_dari_snapshot())
    # Stabilitas sekuensial (D173-G): state registri evaluasi
    # pola + evaluasi berjalan (bertanggal tanggal data
    # terakhir) diterapkan di memori; pencatatan persisten
    # hanya bila catat_stabilitas (jalur resmi), gagal-lunak.
    tanggal_data = (meta.get("rentangData") or {}).get("sampai")
    state_stab = _pp.baca_registri_evaluasi(path_registri)
    if tanggal_data:
        state_stab = _pp.state_evaluasi_termasuk(
            state_stab,
            [("penghubungKejadian", h["id"]) for h in hasil],
            tanggal_data)
    peta_q = {pid: (ge or {}).get("pFdr")
              for pid, ge in (g.get("hasil") or {}).items()}
    keputusan = _pp.terapkan_penegakan(
        hasil, g, prev, stabilitas=state_stab, peta_q=peta_q)
    if catat_stabilitas:
        try:
            for pid, kep in keputusan.items():
                if kep.get("statusAkhir") == "TERBIT":
                    e_stab = state_stab.get(
                        f"penghubungKejadian:{pid}")
                    if e_stab is not None:
                        e_stab["pernahTerbit"] = True
            _pp.simpan_registri_evaluasi(state_stab, path_registri)
        except Exception:
            pass
    ringkasan = _pp.ringkasan_penegakan(keputusan)
    terbit = [h for h in hasil
              if keputusan[h["id"]]["statusAkhir"] == "TERBIT"]
    pola = []
    for h in terbit:
        pola.append({
            "id": h["id"],
            "kalimat": h["kalimat"],
            "kutipan": h["kutipan"],
            "kekuatan": h["spearman"],
            "jumlahPasangan": h["n"],
            "jumlahPasanganEfektif": h.get("nEfektif"),
            "rLag1Prediktor": h.get("rLag1Prediktor"),
            "rLag1Hasil": h.get("rLag1Hasil"),
            "kelompokA": {
                "nama": h["kelompok"]["A"]["nama"],
                "jumlah": h["kelompok"]["A"]["n"],
                "nilaiTengahHasil": h["kelompok"]["A"]["median_hasil"]},
            "kelompokB": {
                "nama": h["kelompok"]["B"]["nama"],
                "jumlah": h["kelompok"]["B"]["n"],
                "nilaiTengahHasil": h["kelompok"]["B"]["median_hasil"]},
            "selisihNilaiTengah": h["selisih_median"],
            "satuanHasil": SATUAN_HASIL[h["metrik_hasil"]],
            "contohTanggal": h["contoh_tanggal"],
        })
    if meta["lifeEventsJumlahBaris"]:
        catatan_perancu = (
            f"Catatan kejadian hidup terisi "
            f"{meta['lifeEventsJumlahBaris']} baris; "
            f"{len(meta['tanggalDikecualikanPerancu'])} tanggal "
            "sakit yang dikecualikan baseline dikeluarkan dari "
            "hitungan pasangan.")
    else:
        catatan_perancu = (
            "Catatan kejadian hidup (sakit, perjalanan, obat) "
            "masih kosong, jadi tidak ada hari yang dikeluarkan "
            "dari hitungan sebagai perancu.")
    return {
        "versi": 1,
        "sumber": ("Dihitung kode dari data Garmin user sendiri "
                   "di history.db; hanya pola yang lolos ambang "
                   "bukti yang terbit di sini."),
        "rentangData": meta["rentangData"],
        "ambang": {
            "minPasangan": N_MIN_TOTAL,
            "minPerKelompok": N_MIN_KELOMPOK,
            "minKekuatan": SPEARMAN_MIN,
            "ambangPraktis": dict(AMBANG_PRAKTIS)},
        "kataWajib": KATA_WAJIB,
        "aturanPakai": ATURAN_PAKAI,
        "catatanPerancu": catatan_perancu,
        "catatanKelompokTidur": (
            "Kelompok banding tidur adalah 'kurang dari 5 jam' "
            "melawan '5 jam atau lebih' — kelompok kedua artinya "
            "lebih panjang dari biasanya user, bukan 'cukup', "
            "karena hanya sedikit malam yang mencapai 7 jam."),
        "jumlahDiuji": len(hasil),
        "jumlahTerbit": len(pola),
        "jumlahDitahan": len(hasil) - len(pola),
        "penegakanGerbang": {
            "mode": _pp.MODE_PENEGAKAN,
            "gerbangTersedia": bool(g.get("tersedia")),
            "alasanGerbangTidakTersedia": g.get("alasan"),
            "jumlahDitahanGerbang": len(
                ringkasan["idDitahanGerbang"]),
            "jumlahBelumDiperiksa":
                ringkasan["jumlahBelumDiperiksa"],
            "jumlahDitahanStabilitas":
                ringkasan["jumlahDitahanStabilitas"],
            "idDitahanGerbang": ringkasan["idDitahanGerbang"],
            "idBelumDiperiksa": ringkasan["idBelumDiperiksa"],
            "idDitahanStabilitas": ringkasan["idDitahanStabilitas"],
            "idDipertahankanTanpaGerbang":
                ringkasan["idDipertahankanTanpaGerbang"],
            "pembagiFdrTerkunci": M_P_TERKUNCI,
            "aturan": _pp.ATURAN_PENEGAKAN_TEKS},
        "pola": pola,
    }


def compute_block_db(db_path, terbit_sebelumnya=None,
                     catat_stabilitas=False, path_registri=None):
    """compute_block dari path berkas — koneksi dibuka
    HANYA-BACA (URI mode=ro)."""
    uri = "file:" + str(db_path) + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    try:
        return compute_block(conn, terbit_sebelumnya,
                             catat_stabilitas, path_registri)
    finally:
        conn.close()
