# Bagian 03 dari modul chat_context - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade chat_context.py ke dalam ruang nama modul
# chat_context, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _fmt_plugin(v):
    """Angka padat Indonesia untuk baris status plugin: koma
    desimal; None -> '-'."""
    return _fmt(v).replace(".", ",")


def _baris_status_plugin(snap):
    """WP-9 (D179-G, R-DEV-10): tepat 1 baris status per plugin
    (FP-01..FP-07) untuk konteks baku. Baris disusun PENDEK
    dari field blok snapshot itu sendiri (tanpa hitung ulang):
    gabungan ketujuh baris wajib < 180 token. Blok absen
    (snapshot lama) dan blok kalibrasi_data dinyatakan jujur
    apa adanya, tanpa angka karangan."""
    baris = []
    for kunci, kode, label in PLUGIN_KUNCI_URUT:
        blok = (snap or {}).get(kunci)
        awalan = f"{kode} {label}: "
        if not isinstance(blok, dict):
            baris.append(awalan + "belum terbit.")
            continue
        if blok.get("status") == "kalibrasi_data" \
                or blok.get("data") is None:
            baris.append(
                awalan + f"data belum cukup "
                f"({blok.get('terkumpul')}/"
                f"{blok.get('syaratMinimum')}).")
            continue
        data = blok.get("data") or {}
        att = blok.get("attentionLevel")
        ekor = f", {att}." if att and att != "tenang" else "."
        if kunci == "keteraturanSirkadian":
            baris.append(
                awalan + f"SRI {_fmt_plugin(data.get('sri14Hari'))}"
                f", jetlag "
                f"{_fmt_plugin(data.get('socialJetlagMenit'))} "
                f"mnt{ekor}")
        elif kunci == "kecerdasanIntermiten":
            terakhir = data.get("sesiTerakhir") or {}
            baris.append(
                awalan + f"jeda pendinginan terakhir "
                f"{_fmt_plugin(terakhir.get('lagPendinginanJam'))}"
                f" jam{ekor}")
        elif kunci == "efisiensiTermalAqi":
            terakhir = data.get("sesiTerakhir") or {}
            baris.append(
                awalan + f"indeks panas terakhir "
                f"{_fmt_plugin(terakhir.get('heatIndexC'))} C"
                f"{ekor}")
        elif kunci == "simulatorKeputusan":
            baris.append(
                awalan + f"matriks beban x tidur siap{ekor}")
        elif kunci == "eksperimenMandiri":
            baris.append(
                awalan + f"{data.get('jumlahUjiAktif')} uji aktif"
                f"{ekor}")
        elif kunci == "detektorOverreaching":
            baris.append(
                awalan + "sinyal "
                + ("menyala" if data.get(
                    "sinyalSaturasiParasimpatik") else "diam")
                + ekor)
        else:  # trajektoriKlinisMcu
            n_delta = len(data.get("deltaLongitudinal") or [])
            baris.append(
                awalan + f"{data.get('jumlahPemeriksaan')} "
                f"pemeriksaan, {n_delta} delta lab{ekor}")
    return baris


def _blok_plugin_terpilih(snap, kunci_list):
    """Salinan ringkas blok plugin terpilih untuk konteks
    dinamis: daftar sesi panjang dipangkas ke 3 terakhir agar
    konteks terpilih tetap di dalam anggaran (mekanisme
    seleksi yang sama semangatnya dengan SI-40)."""
    import copy
    out = {}
    for kunci in kunci_list:
        blok = (snap or {}).get(kunci)
        if not isinstance(blok, dict):
            continue
        salin = copy.deepcopy(blok)
        data = salin.get("data") or {}
        rj = data.get("ringkasanJendela") or {}
        if isinstance(rj.get("daftarSesi"), list):
            rj["daftarSesi"] = rj["daftarSesi"][-3:]
        if isinstance(data.get("daftarSesiTercakup"), list):
            data["daftarSesiTercakup"] = \
                data["daftarSesiTercakup"][-3:]
        out[kunci] = salin
    return out


def bangun_konteks(snap, conn, cfg=None, pertanyaan=None):
    """Bangun dict konteks chat padat dari snapshot run yang
    sama + koneksi history.db. `cfg` = config penuh (untuk label
    kategori olahraga); None -> dibaca lewat config_store
    dengan cadangan bawaan pabrik. `pertanyaan` (SI-40,
    D150-G): bila diisi, pola wawasan dipilih menurut
    relevansi ke pertanyaan itu (pilih_konteks_pertanyaan)
    sebelum perkiraan token dihitung; None -> konteks baku
    persis seperti sebelumnya."""
    if cfg is None:
        try:
            import config_store as _cs
            cfg = _cs.read_config()
        except Exception:
            cfg = {}
    blok_pola = snap.get("penghubungKejadian")
    if blok_pola is None:
        import penghubung_kejadian as _pk
        blok_pola = _pk.compute_block(conn)
    # SI-24 (D140-G): tabel padat pola keluarga W yang terbit
    # (blok polaWawasan snapshot) agar chat bisa mengutipnya
    # secara sah; snapshot lama tanpa blok -> hitung dari DB,
    # gagal -> tabel kosong (chat tidak mengutip pola W).
    blok_w = snap.get("polaWawasan")
    if blok_w is None:
        try:
            import pola_wawasan as _pw
            blok_w = _pw.compute_block(conn, berkas_vonis=False)
        except Exception:
            blok_w = None
    baris_w = []
    if blok_w:
        baris_w.append(
            f"POLA_W lolos gerbang "
            f"({blok_w.get('jumlahTerbit')}/"
            f"{blok_w.get('jumlahDiuji')} diuji); kata wajib: "
            f"pola yang berulang di datamu")
        baris_w.append("ID|RHO|N|LABEL")
        for p in blok_w.get("pola") or []:
            rho = p.get("kekuatan")
            baris_w.append(
                f"{p.get('id')}|"
                f"{('%.2f' % rho).replace('.', ',') if rho is not None else '-'}|"
                f"{p.get('jumlahPasangan')}|{p.get('label')}")
    teks_w = "\n".join(baris_w) if baris_w else None
    pola_ringkas = []
    for p in blok_pola.get("pola") or []:
        # Contoh tanggal sudah tertulis di dalam teks kutipan;
        # tidak diduplikasi sebagai daftar terpisah.
        pola_ringkas.append({
            "id": p.get("id"),
            "kutipan": p.get("kutipan"),
            "kekuatan": p.get("kekuatan"),
            "jumlahPasangan": p.get("jumlahPasangan"),
            "selisihNilaiTengah": p.get("selisihNilaiTengah"),
            "satuanHasil": p.get("satuanHasil"),
        })
    guard = snap.get("aiGuardrails") or {}
    f1 = snap.get("fiturGelombang1") or {}
    f02 = f1.get("f02KeteraturanTidur") or {}
    f03 = f1.get("f03HutangTidurPeluruhan") or {}
    wawasan = []
    for it in (snap.get("wawasanAtAGlance") or {}).get("item") or []:
        wawasan.append({
            "judul": it.get("judul"),
            "ringkasan": it.get("ringkasan"),
            "tingkat": it.get("tingkat"),
            "angkaKunci": it.get("angkaKunci"),
            **({"label": it["label"]} if it.get("label") else {}),
        })
    konteks = {
        "versi": 1,
        "asOf": snap.get("asOf"),
        "generatedForDate": snap.get("generatedForDate"),
        "anggaranToken": ANGGARAN_TOKEN,
        "perkiraanToken": 0,  # diisi di akhir (dua lintasan)
        "aturanPakai": ATURAN_PAKAI,
        "hariIni": _ringkas_hari_ini(snap),
        "ringkasan14Hari": {
            "periode": [(snap.get("insights") or {})
                        .get("periodStart"),
                        (snap.get("insights") or {}).get("periodEnd")],
            "rataRata": (snap.get("insights") or {}).get("averages"),
            # SI-20 (D140-G): nilai tengah kanonis pendamping.
            "nilaiTengah": (snap.get("insights") or {})
            .get("medians"),
        },
        "indeksHarian": _indeks_harian(conn, cfg, MAKS_HARI_INDEKS,
                                       snap),
        "aktivitasTerakhir": _aktivitas_ringkas(conn, snap),
        "analisisOlahraga": _analisis_olahraga_ringkas(snap),
        "patokanKebiasaan": _ringkas_patokan(snap),
        "agregatBulanan": snap.get("monthlyAggregates"),
        "rekor": (snap.get("layers") or {}).get("allTimeRecords"),
        "wawasanTerbit": wawasan,
        "fiturRingkas": {
            # SI-24 (D140-G): teks hutang dipadatkan dari angka
            # blok F03 sendiri — bingkai kejujuran (rentang,
            # bukan angka pasti) dipertahankan; teks utuh tetap
            # di blok snapshot.
            "hutangTidurTeks": (
                f"Rentang perkiraan hutang tidur: "
                f"{(f03.get('rentangHutangJam') or {}).get('bawahJam')}–"
                f"{(f03.get('rentangHutangJam') or {}).get('atasJam')} "
                f"jam (nilai model {f03.get('hutangJam')} jam) — "
                f"bukan satu angka pasti."
                if f03.get("hutangJam") is not None
                else f03.get("hutangTeks")),
            "hutangTidurJam": f03.get("hutangJam"),
            # SI-24 (D140-G): peringkasan konteks — rincian per
            # paruh waktu tetap di blok snapshot; konteks chat
            # cukup membawa ujung rentang jujurnya.
            "rentangHutangJam": {
                k: v for k, v in
                (f03.get("rentangHutangJam") or {}).items()
                if k != "perParuhWaktuHari"},
            "keteraturanTidur": {
                "malamTercatat": f02.get("nValid"),
                "dari": f02.get("malamTercatatDari"),
                "sampai": f02.get("malamTercatatSampai"),
                # SI-24 (D140-G): catatan dipadatkan ke dua fakta
                # yang tidak terbawa field terstruktur (malam tak
                # tercatat tidak dinilai; bukan SRI). Catatan utuh
                # tetap di blok snapshot.
                "catatan": ("Malam tanpa catatan jam tidur tidak "
                            "ikut dinilai. Ini ukuran keteraturan "
                            "sederhana, bukan indeks keteraturan "
                            "tidur (SRI)."),
            },
            # SI-24 (D140-G): salinan panel ringkas — tanpa
            # catatan framing dan tanpa rata-rata (konteks chat
            # membawa nilai tengah kanonis; panel utuh termasuk
            # rata-rata berlabel tetap di blok snapshot).
            "panelMingguan": _panel_ringkas(
                f1.get("f05PanelMingguan") or {}),
        },
        "penghubungKejadian": {
            "kataWajib": blok_pola.get("kataWajib"),
            "aturanPakai": blok_pola.get("aturanPakai"),
            "catatanPerancu": blok_pola.get("catatanPerancu"),
            "catatanKelompokTidur": blok_pola.get(
                "catatanKelompokTidur"),
            "rentangData": blok_pola.get("rentangData"),
            "jumlahTerbit": blok_pola.get("jumlahTerbit"),
            "pola": pola_ringkas,
        },
        # SI-24 (D140-G): pola keluarga W terbit sebagai tabel
        # teks padat (ID|RHO|N|LABEL per baris).
        "polaWawasanRingkas": teks_w,
        "jembatanLapisan3": guard.get("jembatanLapisan3"),
        "pagarInti": {
            "healthRecordsKosong": guard.get("healthRecordsKosong"),
            "jumlahHealthRecords": guard.get("jumlahHealthRecords"),
            "peringatanAktif": guard.get("peringatanAktif"),
            "batasKeras": (guard.get("modeUnhinged") or {})
            .get("batasKeras"),
            "aturanKlaimJembatan": (guard.get("jembatanLapisan3")
                                    or {}).get("aturanKlaim"),
        },
        # WP-9 (D179-G, R-DEV-10): 1 baris status per plugin
        # FP-01..FP-07 (gabungan < 180 token, dijaga H70).
        "statusPlugin": _baris_status_plugin(snap),
        "petaSitasi": {
            "labelLuarPustaka": LABEL_LUAR_PUSTAKA,
            "aturan": ("Angka pribadi tidak pernah disitasi ke "
                       "paper. Sitasi lengkap hanya untuk paper "
                       "'utama' dengan format: (Sumber luar, di "
                       "luar data Garmin Anda: <penulis>, <tahun> "
                       "— \"<judul>\" · pustaka proyek <Pxx>). "
                       "Paper pendukung cukup disebut nomor "
                       "pustakanya. Paper 'bersyarat' wajib "
                       "membawa catatan syaratnya; paper "
                       "'hanyaBatas' hanya boleh disebut untuk "
                       "menjelaskan batas. Topik di luar peta ini "
                       "wajib berlabel 'di luar pustaka proyek' "
                       "tanpa sitasi karangan."),
            "paper": PAPER,
            "topik": PETA_TOPIK,
        },
    }
    # SI-72 (D167-G): ingatan konteks tercatat — hanya bila
    # simpanan life_events sudah berisi; kosong -> kunci tidak
    # ditambahkan sama sekali (konteks baku identik seperti
    # sebelum logger hidup).
    ingatan = _ingatan_konteks(conn)
    if ingatan is not None:
        konteks["ingatanKonteks"] = ingatan
    if pertanyaan:
        konteks = pilih_konteks_pertanyaan(konteks, pertanyaan)
        # WP-9 (D179-G): kata kunci plugin membuka blok plugin
        # PENUH terkait secara dinamis (hanya blok yang benar-
        # benar ada di snapshot; blok absen tidak dikarang).
        kunci_plugin = plugin_untuk_pertanyaan(pertanyaan)
        if kunci_plugin:
            terpilih = _blok_plugin_terpilih(snap, kunci_plugin)
            if terpilih:
                konteks["blokPluginTerpilih"] = terpilih
                konteks["pluginTerpilih"] = sorted(terpilih)
    # F-A1 (D158-G): penegakan anggaran gagal-tertutup —
    # baris indeks tertua dibuang sampai perkiraan < anggaran,
    # rentang indeks dinyatakan eksplisit. WP-9 (D179-G):
    # konteks yang BENAR-BENAR terpilih (pemilihanPola atau
    # blok plugin terpilih ada) ditegakkan ke target 40 token
    # lebih ketat agar selalu lebih ramping dari konteks baku
    # (invarian T134) sesudah baris status plugin ditambahkan;
    # pertanyaan umum tentang pola (seleksi no-op) tetap
    # identik dengan baku.
    _terpilih = bool(pertanyaan) and (
        "pemilihanPola" in konteks or "blokPluginTerpilih" in konteks)
    _tegakkan_anggaran_indeks(
        konteks,
        target=ANGGARAN_TOKEN - 40 if _terpilih else ANGGARAN_TOKEN)
    # Dua lintasan agar angka perkiraan stabil terhadap jumlah
    # digitnya sendiri.
    _stabilkan_perkiraan(konteks)
    return konteks
