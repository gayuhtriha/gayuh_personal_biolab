# Bagian 06 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


def bangun_bulanan(con, tanggal, jalur, hr_maks, kebutuhan,
                   meta=None, snapshot=None):
    """`tanggal` = BATAS DATA (hari lengkap terakhir); cap waktu
    dari `meta`."""
    h = hitung_bulanan(con, tanggal, hr_maks, kebutuhan)
    life = ambil_life_events(con, h["awal"], h["akhir"])
    records = ambil_health_records(con)
    cerita = []
    if meta is not None:
        # D184-G Bagian 3a + Bagian 1: rentang tanggal nyata &
        # identitas perangkat untuk lencana header.
        meta["rentang_teks"] = (f"{fmt_tanggal(h['awal'])} – "
                                f"{fmt_tanggal(h['akhir'])}")
        meta["perangkat_teks"] = teks_perangkat(snapshot)
        cerita.append(pita_sampul(
            "Laporan Sebulan",
            f"Periode 30 hari: {fmt_tanggal(h['awal'])} - "
            f"{fmt_tanggal(h['akhir'])}", meta))
        cerita.append(Spacer(1, 3 * mm))
    else:
        cerita.append(P("Laporan Bulanan Kesehatan", "judul"))
        cerita.append(P(
            f"Periode 30 hari: {fmt_tanggal(h['awal'])} - "
            f"{fmt_tanggal(h['akhir'])}", "subjudul"))
    cerita.append(P(
        "Jujur soal cakupan: laporan bulanan ini merangkum 30 hari "
        "terakhir sampai tanggal laporan, bukan satu bulan "
        "kalender. Semua angka dihitung dari data jam Garmin "
        "milikmu pada periode itu.", "kecil"))
    cerita.append(P("Sorotan utama", "h2"))
    cerita.append(P(
        f"Dalam 30 hari ini nilai tengah tidurmu "
        f"{fmt_jam_desimal(h['tengah_tidur'])} per malam; hanya "
        f"{h['malam_baik']} dari 30 malam yang mencapai kebutuhan "
        f"{fmt_jam_desimal(kebutuhan, 0)}. Langkah nilai tengah "
        f"{fmt_bulat(h['tengah_langkah'])} per hari (total "
        f"{fmt_bulat(h['total_langkah'])} langkah), detak jantung "
        f"istirahat nilai tengah {fmt_angka(h['tengah_rhr'], 0)} "
        f"bpm, HRV malam nilai tengah "
        f"{fmt_angka(h['tengah_hrv'], 0)} ms, dan stres nilai "
        f"tengah {fmt_angka(h['tengah_stres'], 0)}. "
        f"Tercatat {len(h['aktivitas'])} aktivitas olahraga pada "
        f"periode ini."))
    cerita.append(P("Pergeseran dari awal ke akhir periode", "h2"))
    cerita.append(P(
        "Nilai tengah (median) 15 hari pertama dibandingkan 15 "
        "hari terakhir periode ini:"))
    baris = [[kepala_tabel("Ukuran"), kepala_tabel("Paruh awal"),
              kepala_tabel("Paruh akhir"), kepala_tabel("Arah")]]
    for label, g in h["pergeseran"].items():
        baris.append([P(label, "sel_b"),
                      P(fmt_angka(g["awal"], 1), "sel"),
                      P(fmt_angka(g["akhir"], 1), "sel"),
                      P(g["arah"], "sel")])
    cerita.append(tabel(baris, [62 * mm, 36 * mm, 36 * mm, 46 * mm]))
    cerita.append(P(
        "Pergeseran dua paruh periode adalah gambaran kasar arah "
        "perubahan, bukan bukti tren jangka panjang.", "kecil"))
    # --- D183-G: irisan beban & pemulihan 2 panel + narasi TSB
    # bercabang + ACWR EWMA resmi (semua dari beban_trimp) ---
    beban = atl_ctl_tsb(con, tanggal, hr_maks)
    if beban:
        import beban_trimp as _bt_panel
        _atl_s = _bt_panel.ewma_seri(beban["peta"], 7)
        _ctl_s = _bt_panel.ewma_seri(beban["peta"], 42)
        _tsb_s = {iso: _ctl_s[iso] - _atl_s[iso]
                  for iso in _atl_s if iso in _ctl_s}
        hari_grafik = [{
            "label": f"{b['_date'].day}/{b['_date'].month}",
            "iso": b["_date"].isoformat(),
            "trimp": beban["peta"].get(b["_date"].isoformat(), 0.0),
            "bb": b.get("bb_max"),
        } for b in h["hari"]]
        # D184-G Bagian 3a: judul + grafik dikunci utuh.
        cerita.append(KeepTogether([
            P("Beban latihan vs pemulihan", "h2"),
            GrafikBeban2Panel(hari_grafik, _atl_s, _ctl_s, _tsb_s,
                              tinggi=72 * mm)]))
        cerita.append(P(
            f"Beban Sepekan (ATL, rata-rata beban 7 hari terakhir) "
            f"saat ini {fmt_angka(beban['atl'], 1)}; Fondasi 6 "
            f"Minggu (CTL, rata-rata beban 42 hari) "
            f"{fmt_angka(beban['ctl'], 1)}. "
            + narasi_tsb(beban["tsb"], beban.get("acwr"))))
        cerita.append(P(
            "Beban dihitung dari detak jantung tiap sesi (rumus "
            "TRIMP Banister) dengan mesin beban yang sama dengan "
            "aplikasi — angka beban di laporan ini dan di aplikasi "
            "berasal dari satu sumber.", "kecil"))
    cerita.append(PageBreak())
    # Halaman 2: heatmap + hari kerja vs akhir pekan
    cerita.append(P("Peta tidur sebulan", "h2"))
    cerita.append(P(
        "Satu kotak = satu hari. Angka kecil di pojok kiri atas "
        "adalah tanggal; angka tebal di tengah adalah lama tidur "
        "dalam jam. Hijau: tidur mencapai kebutuhan; kuning: "
        "mencapai tiga perempat kebutuhan; merah muda: di bawah "
        "itu; abu: tidak ada data tidur."))
    # D183-G Bulanan-2: kalender 7 kolom sejati (Senin-Minggu).
    cerita.append(tabel_kalender_tidur(h["hari"], kebutuhan))
    cerita.append(Spacer(1, 2 * mm))
    # Batang bertumpuk proporsi tahapan tidur per pekan.
    for _i_p in range(0, len(h["hari"]), 7):
        _potong = h["hari"][_i_p:_i_p + 7]
        if not _potong:
            continue
        _thp = tahap_tidur(con, _potong[0]["_date"],
                           _potong[-1]["_date"])
        if not _thp:
            continue
        cerita.append(P(
            f"Tahapan tidur pekan {fmt_tanggal(_potong[0]['_date'])}"
            f" – {fmt_tanggal(_potong[-1]['_date'])}", "h3"))
        cerita.append(BatangTahapTidur([
            ("Dalam", _thp["persen"]["dalam"],
             colors.HexColor("#1D4ED8")),
            ("Ringan", _thp["persen"]["ringan"],
             colors.HexColor("#93C5FD")),
            ("REM (mimpi)", _thp["persen"]["rem"],
             colors.HexColor("#7C3AED")),
            ("Terbangun", _thp["persen"]["terbangun"],
             colors.HexColor("#F59E0B"))]))
    cerita.append(Spacer(1, 3 * mm))
    cerita.append(P("Hari kerja vs akhir pekan", "h2"))
    baris2 = [[kepala_tabel("Kelompok hari"),
               kepala_tabel("Jumlah hari"),
               kepala_tabel("Tidur rata-rata"),
               kepala_tabel("Langkah rata-rata"),
               kepala_tabel("Stres rata-rata")]]
    for label, g in (("Hari kerja (Senin-Jumat)", h["kerja"]),
                     ("Akhir pekan (Sabtu-Minggu)",
                      h["akhir_pekan"])):
        baris2.append([P(label, "sel"), P(fmt_bulat(g["n"]), "sel"),
                       P(fmt_jam_desimal(g["tidur"]), "sel"),
                       P(fmt_bulat(g["langkah"]), "sel"),
                       P(fmt_angka(g["stres"], 0), "sel")])
    cerita.append(tabel(baris2, [52 * mm, 26 * mm, 34 * mm, 34 * mm,
                                 34 * mm]))
    cerita.append(P(
        "Perbedaan antar kelompok hari adalah rata-rata sederhana "
        "periode ini; jumlah hari akhir pekan lebih sedikit, jadi "
        "bacalah sebagai gambaran, bukan vonis.", "kecil"))
    # --- D183-G Bagian 2c: peta tebing tidur 3 kelompok ---
    tebing = tebing_tidur(con, tanggal)
    if tebing:
        baris_tebing = [[kepala_tabel("Lama tidur malam itu"),
                         kepala_tabel("Jumlah malam"),
                         kepala_tabel("HRV malam itu (nilai tengah)"),
                         kepala_tabel("Detak istirahat esok "
                                      "(nilai tengah)"),
                         kepala_tabel("Body Battery tertinggi "
                                      "(nilai tengah)")]]
        for g in tebing:
            if g["n"] == 0:
                baris_tebing.append([
                    P(g["label"], "sel"), P("0 malam", "sel"),
                    P("—", "sel"), P("—", "sel"), P("—", "sel")])
            else:
                baris_tebing.append([
                    P(g["label"], "sel"),
                    P(fmt_bulat(g["n"]) + " malam", "sel"),
                    P((fmt_angka(g["hrv"], 0) + " ms")
                      if g["hrv"] is not None else "—", "sel"),
                    P((fmt_angka(g["rhr_esok"], 0) + " bpm")
                      if g["rhr_esok"] is not None else "—", "sel"),
                    P(fmt_angka(g["bb"], 0)
                      if g["bb"] is not None else "—", "sel")])
        # D184-G Bagian 3a: judul + tabel tebing + catatan
        # dikunci utuh (sebelumnya tabel terbelah antar halaman
        # dan menyisakan halaman hampir kosong).
        cerita.append(KeepTogether([
            P("Peta tebing tidur: malam pendek vs malam panjang",
              "h2"),
            tabel(baris_tebing,
                  [32 * mm, 26 * mm, 44 * mm, 40 * mm, 38 * mm]),
            P(
                "Dihitung laporan ini dari seluruh riwayatmu — "
                "kelompok malam dibandingkan apa adanya, ini BUKAN "
                "klaim pola resmi (yang resmi hanya yang lulus "
                "gerbang statistik proyek, lihat bagian Wawasan). "
                "Kelompok tanpa malam ditampilkan jujur sebagai "
                "0 malam. Label keyakinan Confidence Guardrail untuk "
                "kelompok terbesar: "
                f"{label_keyakinan(max(g['n'] for g in tebing))[1]}.",
                "kecil")]))
    # D184-G Bagian 3a: PageBreak sesudah tebing DIHAPUS —
    # korelasi mengalir langsung sesudah tabel tebing agar
    # halaman 3 tidak melompong (target 6 halaman padat).
    # Korelasi berlabel keyakinan + grafik sebar
    # D184-G Bagian 3a: judul + penjelasan + tabel dikunci utuh;
    # Bagian 3c: kolom baru "Arti Hubungan" (bahasa awam rho).
    _baris_korelasi = [[kepala_tabel("Pasangan yang dibandingkan"),
                        kepala_tabel("Jumlah data"),
                        kepala_tabel("rho"),
                        kepala_tabel("Arti Hubungan"),
                        kepala_tabel("Label keyakinan")]]
    for k in h["korelasi"]:
        _baris_korelasi.append([P(k["label"], "sel"),
                                P(fmt_bulat(k["n"]), "sel"),
                                P(fmt_angka(k["r"], 2), "sel"),
                                P(arti_hubungan(k["r"]), "sel"),
                                P(k["label_yakin"], "sel")])
    cerita.append(KeepTogether([
        P("Hubungan antar angka (dengan label keyakinan)", "h2"),
        P(
            "Tabel ini menghitung seberapa sering dua angka bergerak "
            "bersama (korelasi Spearman — cara yang tahan terhadap "
            "satu-dua hari ekstrem). Nilai rho mendekati 1 berarti "
            "bergerak searah, mendekati -1 berarti berlawanan arah, "
            "dan mendekati 0 berarti hampir tidak berhubungan. "
            "Korelasi BUKAN sebab-akibat, dan semua baris di sini "
            "adalah petunjuk awal hasil hitung laporan ini — klaim "
            "pola resmi hanya yang lulus gerbang statistik proyek "
            "(lihat bagian Wawasan). Setiap baris wajib membawa "
            "label keyakinan berdasarkan jumlah data (aturan "
            "proyek: di bawah 4 data = data belum cukup; 4-7 = "
            "indikasi awal; 8 atau lebih = pola)."),
        tabel(_baris_korelasi,
              [52 * mm, 20 * mm, 16 * mm, 46 * mm, 46 * mm])]))
    utama = next((k for k in h["korelasi"]
                  if k["label"].startswith("Napas saat tidur")),
                 h["korelasi"][0] if h["korelasi"] else None)
    if utama and utama["pasangan"]:
        cerita.append(Spacer(1, 2 * mm))
        cerita.append(GrafikSebarTren(
            utama["pasangan"], "napas saat tidur (kali/menit)",
            "HRV malam (ms)", utama["r"], lebar=180 * mm,
            tinggi=56 * mm))
        cerita.append(P(
            "Kuadran dibaca begini: garis putus-putus adalah "
            "nilai tengah kedua angka. Titik di kanan-atas "
            "berarti malam dengan napas lebih cepat sekaligus "
            "HRV lebih tinggi dibanding nilai tengahnya; "
            "kiri-bawah berarti keduanya di bawah nilai tengah. "
            "Sebaran titik yang miring turun mendukung hubungan "
            "berlawanan arah (napas lebih cepat, HRV lebih "
            "rendah). Garis oranye adalah garis tren nilai tengah "
            "(kemiringan nilai tengah semua pasangan titik — "
            "tahan terhadap satu-dua hari ekstrem), digambar "
            "sebagai pembantu baca, bukan klaim pola resmi.",
            "kecil"))
    # Irisan kedua (D183-G Bulanan-3): durasi aktivitas hari ini
    # vs HRV malam berikutnya (pasangan resmi tabel korelasi).
    kedua = next((k for k in h["korelasi"]
                  if k["label"].startswith("Menit gerak aktif")),
                 None)
    if kedua and kedua["pasangan"]:
        cerita.append(Spacer(1, 2 * mm))
        cerita.append(GrafikSebarTren(
            kedua["pasangan"], "menit gerak aktif (menit)",
            "HRV malam berikutnya (ms)", kedua["r"],
            lebar=180 * mm, tinggi=56 * mm))
        cerita.append(P(
            "Irisan kedua membaca beban gerak harian terhadap "
            "pemulihan malam sesudahnya, dengan kuadran & tren "
            "yang sama. Korelasi tetap bukan sebab-akibat.",
            "kecil"))
    # --- v2: peta panas ritme hari ---
    ritme = peta_ritme_hari(con, tanggal)
    if ritme:
        matriks, n_titik = ritme
        cerita.append(P("Peta panas ritme hari: detak jantungmu "
                        "per jam", "h2"))
        cerita.append(tabel_peta_panas(matriks))
        cerita.append(P(
            f"Nilai tengah detak jantung (bpm) dari "
            f"{fmt_bulat(n_titik)} titik rekaman jam di seluruh "
            "riwayat, dikelompokkan menurut hari dan jam (baris "
            "= hari, kolom = jam 00-23, ditandai tiap 3 jam). "
            "Legenda skala warna (eksplisit): 40 bpm = biru muda "
            "(detak rendah, biasanya tidur/istirahat); sekitar "
            "75 bpm = biru; 110 bpm atau lebih = merah (detak "
            "tinggi, biasanya aktivitas); abu terang = tidak "
            "ada rekaman pada jam itu.", "kecil"))
    # D184-G Bagian 3a: PageBreak di sini DIHAPUS — komposisi
    # olahraga mengalir langsung sesudah peta panas agar tidak
    # ada halaman melompong (target Bulanan 8 -> 6 halaman).
    # Komposisi olahraga + catatan hidup + MCU
    cerita.append(P("Komposisi olahraga periode ini", "h2"))
    if h["menit_tipe"]:
        warna_tipe = [WARNA["biru"], WARNA["aksen"],
                      colors.HexColor("#7C3AED"),
                      colors.HexColor("#D97706"), WARNA["merah"],
                      WARNA["redup"]]
        baris_batang = []
        for i, nama in enumerate(sorted(
                h["menit_tipe"], key=lambda n: -h["menit_tipe"][n])):
            baris_batang.append((
                nama, h["menit_tipe"][nama],
                f"{fmt_menit(h['menit_tipe'][nama])} · "
                f"{fmt_bulat(h['jumlah_tipe'][nama])} sesi",
                warna_tipe[i % len(warna_tipe)]))
        cerita.append(BatangMendatar(baris_batang))
        cerita.append(Spacer(1, 2 * mm))
        baris4 = [[kepala_tabel("Jenis olahraga"),
                   kepala_tabel("Jumlah sesi"),
                   kepala_tabel("Total waktu"),
                   kepala_tabel("Bagian dari total")]]
        total_menit = sum(h["menit_tipe"].values()) or 1
        for nama in sorted(h["menit_tipe"],
                           key=lambda n: -h["menit_tipe"][n]):
            baris4.append([
                P(nama, "sel_b"),
                P(fmt_bulat(h["jumlah_tipe"][nama]), "sel"),
                P(fmt_menit(h["menit_tipe"][nama]), "sel"),
                P(fmt_angka(100 * h["menit_tipe"][nama]
                            / total_menit, 0) + " %", "sel")])
        cerita.append(tabel(baris4, [55 * mm, 30 * mm, 40 * mm,
                                     55 * mm]))
    else:
        cerita.append(P("Tidak ada aktivitas olahraga tercatat "
                        "pada periode ini."))
    cerita.append(P("Catatan kejadian hidup", "h2"))
    if life:
        for e in life:
            cerita.append(P(_baris_life_event(e)))
    else:
        cerita.append(P(
            "Belum ada catatan kejadian hidup (sakit, perjalanan, "
            "dan sejenisnya) pada periode ini - bagian ini memang "
            "kosong di data, bukan terlewat oleh laporan."))
    cerita.append(P("Data pemeriksaan kesehatan (MCU)", "h2"))
    if records:
        baris5 = [[kepala_tabel("Tanggal"),
                   kepala_tabel("Parameter"),
                   kepala_tabel("Nilai")]]
        for r in records:
            nilai = (fmt_angka(r["nilai_angka"], 2)
                     if r["nilai_angka"] is not None
                     else (r["nilai_teks"] or "-"))
            baris5.append([
                P(fmt_tanggal(date.fromisoformat(r["tanggal"])),
                  "sel"),
                P(r["parameter"], "sel"),
                P(f"{nilai} {r['satuan'] or ''}".strip(), "sel")])
        cerita.append(tabel(baris5, [35 * mm, 70 * mm, 75 * mm]))
    else:
        cerita.append(P(
            "Belum ada data MCU tercatat, jadi tidak ada angka "
            "pemeriksaan yang ditampilkan di laporan ini."))
    # --- v2: wawasan yang berpengaruh + pergeseran pola ---
    cerita.append(P("Wawasan yang berpengaruh", "h2"))
    pola = pola_terbit(snapshot, 5)
    if pola:
        cerita.append(P(
            "<b>Pola yang terbukti di datamu sendiri</b> — lulus "
            "gerbang statistik proyek (selang kepercayaan 95% "
            "tidak menyentuh nol + koreksi uji berganda):"))
        for p in pola:
            cerita.append(P(f"• {kutipan_pola_singkat(p)}"))
    else:
        cerita.append(P(
            "Pola terbukti dari mesin penghubung kejadian belum "
            "tersedia pada salinan data aplikasi terakhir — "
            "bagian ini tidak diisi tebakan."))
    wawasan = wawasan_terpilih(snapshot, 3)
    if wawasan:
        cerita.append(P("<b>Wawasan aplikasi saat ini:</b>"))
        for w in wawasan:
            cerita.append(P(f"• <b>{w['judul']}.</b> {w['ringkasan']}"))
    # D183-G: jalur pergeseranPola yang BENAR adalah
    # snapshot.analisisPascaOlahraga.pergeseranPola (jalur lama
    # tingkat-atas adalah bagian mati).
    _baris_geser = baris_pergeseran(snapshot)
    if _baris_geser:
        for _fl in _baris_geser:
            cerita.append(_fl)
    _status_gerbang = teks_status_pola_gerbang(snapshot)
    if _status_gerbang:
        cerita.append(P(_status_gerbang))
    # FP-06 (CV HRV & status overreaching) + FP-05 (eksperimen
    # mandiri) bila bloknya ada di snapshot.
    for _fl in baris_plugin(snapshot, "detektorOverreaching",
                             "Detektor overreaching (FP-06)"):
        cerita.append(_fl)
    _fp06 = _blok_plugin(snapshot, "detektorOverreaching") or {}
    _syarat06 = ((_fp06.get("data") or {}).get("syarat") or {})
    _cv06 = (_syarat06.get("cvMenyempitTajam") or {})
    if _cv06.get("cvHrv7Hari") is not None:
        cerita.append(P(
            f"Variasi HRV 7 hari (seberapa menyebar detakmu dari "
            f"malam ke malam): "
            f"{fmt_angka(_cv06['cvHrv7Hari'] * 100, 2)} %; nilai "
            f"tengah variasi dasar 28 hari "
            f"{fmt_angka((_cv06.get('medianCvDasar28Hari') or 0) * 100, 2)} "
            f"%. Variasi yang menyempit tajam bersama beban akut "
            f"tinggi adalah salah satu tanda tubuh menahan "
            f"kelelahan diam-diam — syarat ini "
            f"{'terpenuhi' if _cv06.get('terpenuhi') else 'belum terpenuhi'} "
            f"pada periode ini."))
    for _fl in baris_plugin(snapshot, "eksperimenMandiri",
                             "Eksperimen mandiri N=1 (FP-05)"):
        cerita.append(_fl)
    # D184-G Bagian 3a: PageBreak di sini DIHAPUS — arah bulan
    # depan mengalir langsung sesudah kartu FP-05/FP-06 agar
    # halaman pecahan itu menyatu (target 6 halaman padat).
    # Arah bulan depan + batas jujur
    cerita.append(P("Arah bulan depan (dari angka periode ini)",
                    "h2"))
    arah = []
    if h["tengah_tidur"] is not None and h["tengah_tidur"] < kebutuhan:
        arah.append(
            f"Tidur tetap prioritas pertama: nilai tengah "
            f"{fmt_jam_desimal(h['tengah_tidur'])} masih di bawah "
            f"kebutuhan {fmt_jam_desimal(kebutuhan, 0)}, dan hanya "
            f"{h['malam_baik']} malam yang mencapainya. Satu "
            f"perubahan kecil yang konsisten (misalnya jam tidur "
            f"tetap) lebih realistis daripada mengejar sempurna.")
    g_tidur = h["pergeseran"]["Durasi tidur (jam)"]
    if g_tidur["selisih"] is not None and g_tidur["selisih"] < -0.3:
        arah.append(
            "Durasi tidur paruh akhir periode lebih pendek dari "
            "paruh awal; periksa apa yang berubah pada dua minggu "
            "terakhir (jadwal kerja, olahraga malam, atau hal "
            "lain) sebelum menambah target baru.")
    if h["kerja"]["stres"] is not None \
            and h["akhir_pekan"]["stres"] is not None \
            and h["kerja"]["stres"] - h["akhir_pekan"]["stres"] >= 5:
        arah.append(
            f"Stres hari kerja ({fmt_angka(h['kerja']['stres'], 0)})"
            f" tampak lebih tinggi daripada akhir pekan "
            f"({fmt_angka(h['akhir_pekan']['stres'], 0)}). Bulan "
            f"depan, uji satu kebiasaan pereda stres di hari kerja "
            f"dan lihat apakah selisihnya mengecil.")
    if not arah:
        arah.append(
            "Tidak ada satu pun angka periode ini yang menyimpang "
            "cukup jauh untuk dijadikan fokus tunggal. Pertahankan "
            "ritme yang ada dan nilai lagi bulan depan.")
    arah.append(
        "Catatan metode: semua saran di atas adalah templat aturan "
        "dari angka terhitung periode ini, bukan saran medis dan "
        "bukan hasil model AI.")
    for a in arah:
        cerita.append(P(a))
        cerita.append(Spacer(1, 2 * mm))
    cerita.append(P("Batas data periode ini", "h2"))
    teks_lengkap, _ = _blok_kelengkapan(con, h["awal"], h["akhir"])
    cerita.append(P(teks_lengkap))
    cerita.append(P(
        "Data proyek baru mulai 1 Oktober 2026, jadi laporan ini "
        "belum bisa membandingkan dengan tahun lalu atau musim "
        "yang berbeda. Perbandingan seperti itu baru jujur "
        "setelah datanya benar-benar ada.", "kecil"))
    if meta is not None:
        cerita.append(P(
            f"Laporan ini memakai data sampai "
            f"{meta['data_sampai_teks']} (hari lengkap terakhir; "
            f"data hari berjalan yang belum selesai tidak pernah "
            f"dimasukkan) dan dibuat {meta['dibuat_teks']}. "
            f"{meta['sinkron_teks']}. Isi hanya bisa semutakhir "
            "sinkron terakhir — membuat ulang laporan tanpa "
            "sinkron baru hanya mengganti cap waktu, bukan isi.",
            "kecil"))
    doc, kanvas = _dokumen(jalur, "Laporan Sebulan", meta or {})
    doc.build(cerita, canvasmaker=kanvas)
    return _info_pdf(jalur)


# ------------------------------------------------------------------
# 3) Doctor Brief (klinis)
# ------------------------------------------------------------------

def hitung_klinis(con, tanggal):
    """Seluruh angka Doctor Brief dari seluruh data s/d tanggal."""
    rentang = con.execute(
        "SELECT MIN(date), MAX(date), COUNT(*) FROM daily "
        "WHERE date <= ?", (tanggal.isoformat(),)).fetchone()
    awal = date.fromisoformat(rentang[0])
    harian = ambil_harian(con, awal, tanggal)
    hari_list = [harian[d.isoformat()]
                 for d in daftar_hari(awal, tanggal)
                 if d.isoformat() in harian]
    per_bulan = {}
    for b in hari_list:
        per_bulan.setdefault(b["date"][:7], []).append(b)

    def ringkas_bulan(baris):
        return {
            "n": len(baris),
            "rhr": rata_atau_none([b.get("resting_hr")
                                   for b in baris]),
            "hrv": rata_atau_none([b.get("hrv_last_night")
                                   for b in baris]),
            "tidur": rata_atau_none([b.get("tidur_jam")
                                     for b in baris]),
            "bb": rata_atau_none([b.get("bb_max") for b in baris]),
            "stres": rata_atau_none([b.get("stress_avg")
                                     for b in baris]),
            "langkah": rata_atau_none([b.get("steps")
                                       for b in baris]),
            "spo2": rata_atau_none([b.get("sleep_avg_spo2")
                                    for b in baris]),
            "napas": rata_atau_none([b.get("respirasi_tidur")
                                     for b in baris]),
        }

    return {
        "awal": awal, "akhir": tanggal, "n_hari": rentang[2],
        "hari": hari_list,
        "per_bulan": {m: ringkas_bulan(b)
                      for m, b in sorted(per_bulan.items())},
        "total": ringkas_bulan(hari_list),
    }


def pertanyaan_dokter(h, kebutuhan, konteks=None):
    """Pertanyaan objektif hasil templat dari data. D183-G
    Klinis-6: diperluas dari temuan paling menonjol — konteks
    opsional {fp06_menyala, lag_pendinginan_jam, titik_perubahan}
    dari blok snapshot resmi; tanpa konteks, perilaku lama."""
    konteks = konteks or {}
    soal = []
    t = h["total"]
    if t["tidur"] is not None and t["tidur"] < kebutuhan - 1.0:
        soal.append(
            f"Rata-rata tidur saya {fmt_jam_desimal(t['tidur'])} "
            f"per malam selama {h['n_hari']} hari pencatatan, jauh "
            f"di bawah kebutuhan umum {fmt_jam_desimal(kebutuhan, 0)}"
            f". Apakah ada pemeriksaan atau langkah yang perlu "
            f"saya lakukan terkait tidur yang sangat singkat ini?")
    if t["bb"] is not None and t["bb"] < 75:
        soal.append(
            f"Body Battery tertinggi saya rata-rata "
            f"{fmt_angka(t['bb'], 0)} dari 100. Apakah nilai "
            f"pemulihan yang rendah ini, bersamaan dengan tidur "
            f"saya yang singkat, perlu ditindaklanjuti?")
    if t["spo2"] is not None and t["spo2"] < 95:
        soal.append(
            f"Kadar oksigen rata-rata saat tidur tercatat "
            f"{fmt_angka(t['spo2'], 1)} %. Apakah angka ini perlu "
            f"diperiksa lebih lanjut?")
    if t["rhr"] is not None:
        soal.append(
            f"Detak jantung istirahat saya rata-rata "
            f"{fmt_angka(t['rhr'], 0)} bpm dan HRV malam rata-rata "
            f"{fmt_angka(t['hrv'], 0)} ms selama periode ini. "
            f"Apakah kisaran ini wajar untuk usia dan aktivitas "
            f"saya?")
    if t["stres"] is not None and t["stres"] >= 30:
        soal.append(
            f"Skor stres harian dari jam saya rata-rata "
            f"{fmt_angka(t['stres'], 0)} dari 100. Apakah ada "
            f"pemeriksaan yang disarankan terkait beban stres "
            f"ini?")
    # D183-G Klinis-6: temuan menonjol dari blok resmi.
    if konteks.get("fp06_menyala"):
        soal.append(
            "Detektor overreaching senyap pada jam saya sedang "
            "menyala (beban akut tinggi bersamaan HRV yang tampak "
            "normal dan variasi HRV yang menyempit). Apakah pola "
            "kelelahan seperti ini perlu pemeriksaan lanjutan?")
    lag = konteks.get("lag_pendinginan_jam")
    if lag is not None and lag > 12:
        soal.append(
            f"Sesudah olahraga malam, detak malam saya butuh "
            f"sekitar {fmt_angka(lag, 1)} jam untuk kembali ke "
            f"kisaran baseline (jeda pendinginan otonom, FP-02) "
            f"— dampaknya terbawa sampai malam berikutnya. "
            f"Apakah ini wajar untuk kondisi saya?")
    for tp in konteks.get("titik_perubahan") or []:
        soal.append(
            f"Pada {tp} terpantau titik perubahan statistik "
            f"pada data jam saya. Apakah perubahan seperti ini "
            f"layak dikaitkan dengan pemeriksaan terakhir saya?")
        break
    return soal[:4]
