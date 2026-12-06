# Bagian 05 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


def bangun_mingguan(con, tanggal, jalur, hr_maks, kebutuhan,
                    meta=None, snapshot=None):
    """`tanggal` di sini adalah BATAS DATA (hari lengkap terakhir);
    cap waktu & tanggal pembuatan datang dari `meta`."""
    h = hitung_mingguan(con, tanggal, hr_maks, kebutuhan)
    teks_lengkap, _ = _blok_kelengkapan(con, h["awal"], h["akhir"])
    derived = ambil_derived(con, tanggal.isoformat())
    cerita = []
    if meta is not None:
        # D184-G Bagian 3a + Bagian 1: rentang tanggal nyata &
        # identitas perangkat untuk lencana header.
        meta["rentang_teks"] = (f"{fmt_tanggal(h['awal'])} – "
                                f"{fmt_tanggal(h['akhir'])}")
        meta["perangkat_teks"] = teks_perangkat(snapshot)
        cerita.append(pita_sampul(
            "Laporan 7 Hari",
            f"Pekan {fmt_tanggal(h['awal'])} - "
            f"{fmt_tanggal(h['akhir'])} · diringkas dari data jam "
            "Garmin milikmu", meta))
        cerita.append(Spacer(1, 3 * mm))
    else:
        cerita.append(P("Laporan Mingguan Kesehatan", "judul"))
        cerita.append(P(
            f"Pekan {fmt_tanggal(h['awal'])} - "
            f"{fmt_tanggal(h['akhir'])}"
            f" - diringkas dari data jam Garmin milikmu", "subjudul"))
        cerita.append(Spacer(1, 3 * mm))
    # Kartu KPI (D183-G Bagian 3): nilai utama besar + pembanding
    # baseline 28 hari + lencana arah semantik tenang.
    cerita.append(kartu_kpi(h["angka_kunci"]))
    cerita.append(P(
        "Angka pekan ini dan kebiasaanmu sama-sama nilai tengah "
        "(median); kebiasaanmu = median 28 hari sebelum pekan ini. "
        "Nilai tengah tidur minggu ini: "
        f"{fmt_jam_desimal(h['tengah_tidur_jam'])} per malam. "
        f"Skor Kesiapan (0–100) merangkum HRV, detak istirahat, "
        f"tidur, beban, dan napasmu terhadap kebiasaanmu: Hijau "
        f"67–100 (siap), Kuning 34–66 (hati-hati), Merah 0–33 "
        f"(utamakan pulih).",
        "kecil"))
    cerita.append(P("Kelengkapan data", "h2"))
    cerita.append(P(teks_lengkap))
    hari_grafik = [{
        "label": (f"{HARI_SINGKAT_ID[b['_date'].weekday()]} "
                  f"{b['_date'].day}"),
        "trimp": h["trimp_harian"][i],
        "tidur_jam": b.get("tidur_jam"),
        "hrv": b.get("hrv_last_night"),
        "rhr": b.get("resting_hr"),
    } for i, b in enumerate(h["pekan"])]
    # Pita normal pribadi dari derived_daily resmi hari terakhir
    # pekan (baseline ± simpangan robust mesin baseline proyek).
    def _pita_derived(metrik):
        r = derived.get(metrik) or {}
        if r.get("baseline") is not None and r.get("sd_robust"):
            return (r["baseline"], r["sd_robust"])
        return None
    # D184-G Bagian 3a: judul + grafik dikunci utuh agar tidak
    # ada judul yatim di ujung halaman.
    cerita.append(KeepTogether([
        P("Grafik 7 hari", "h2"),
        GrafikPanelMingguan(
            hari_grafik, pita_hrv=_pita_derived("hrv"),
            pita_rhr=_pita_derived("rhr"), target_tidur=kebutuhan,
            lebar=180 * mm)]))
    cerita.append(P(
        f"Beban latihan dihitung dengan rumus TRIMP Banister dari "
        f"detak rata-rata tiap sesi. Minggu ini tercatat "
        f"{len(h['aktivitas'])} aktivitas"
        + (f"; {h['trimp_tanpa_hr']} sesi tidak bisa dihitung "
           f"beban detaknya karena data detak tidak lengkap."
           if h["trimp_tanpa_hr"] else "."), "kecil"))
    # D184-G Bagian 2b + 2c: blok baru sesi olahraga & gerak
    # aktif pekan ini, lalu keseimbangan beban & kesiapan esok.
    for _fl in blok_sesi_olahraga(con, h, snapshot):
        cerita.append(_fl)
    for _fl in blok_keseimbangan_beban(con, tanggal, snapshot):
        cerita.append(_fl)
    # D184-G Bagian 3a: PageBreak sesudah blok baru DIHAPUS —
    # bagian Stres mengalir langsung agar tidak ada halaman
    # setengah kosong; judul + tabel stres dikunci utuh.
    # Halaman berikutnya: stres + narasi
    s = h["stres"]
    cerita.append(KeepTogether([
        P("Stres: hari olahraga vs hari biasa", "h2_padat"),
        tabel([[kepala_tabel("Jenis hari"),
                kepala_tabel("Jumlah hari"),
                kepala_tabel("Stres rata-rata"),
                kepala_tabel("Langkah rata-rata")],
               [P("Ada aktivitas olahraga", "sel"),
                P(fmt_bulat(s["n_olahraga"]), "sel"),
                P(fmt_angka(s["rata_olahraga"], 0), "sel"),
                P(fmt_bulat(s["langkah_olahraga"]), "sel")],
               [P("Tanpa aktivitas olahraga", "sel"),
                P(fmt_bulat(s["n_tanpa"]), "sel"),
                P(fmt_angka(s["rata_tanpa"], 0), "sel"),
                P(fmt_bulat(s["langkah_tanpa"]), "sel")]],
              [55 * mm, 30 * mm, 40 * mm, 55 * mm])]))
    cerita.append(P(
        "Catatan jujur: stres harian dari jam adalah gabungan "
        "stres kerja, aktivitas, dan kondisi tubuh; laporan ini "
        "hanya memisahkannya menurut ada-tidaknya olahraga pada "
        "hari yang sama.", "kecil"))
    cerita.append(KeepTogether([
        P("Cerita minggu ini", "h2_padat"),
        P(narasi_mingguan(h, kebutuhan))]))
    if derived:
        # D185-G Bagian 2c: judul + tabel 5 baris + keterangan
        # dikunci utuh (KeepTogether) agar tidak terbelah 4+1
        # baris lintas halaman.
        _penanda = [P("Penanda hari terakhir pekan", "h2_padat")]
        baris3 = [[kepala_tabel("Ukuran"),
                   kepala_tabel("Nilai"),
                   kepala_tabel("Dibanding kebiasaanmu")]]
        for metric in ("hrv", "rhr", "tidur", "stres", "respirasi"):
            r = derived.get(metric)
            if not r:
                continue
            nilai = r["nilai"]
            tampil = (fmt_jam_desimal(nilai) if metric == "tidur"
                      else fmt_angka(nilai, 0))
            baris3.append([
                P(NAMA_METRIK_DERIVED.get(metric, metric), "sel"),
                P(tampil, "sel"),
                P(r["posisi"] or "-", "sel")])
        _penanda.append(tabel(baris3, [60 * mm, 40 * mm, 80 * mm]))
        _penanda.append(P(
            "Penanda ini berasal dari tabel turunan mesin baseline "
            "proyek (median 28 hari); tampil hanya bila barisnya "
            "tersedia untuk tanggal laporan.", "kecil"))
        cerita.append(KeepTogether(_penanda))
    # --- v2: ritme & isi tidur, keteraturan, pelatih tidur ---
    cerita.append(P("Ritme tidur pekan ini", "h2_padat"))
    # Penanda selesai olahraga sore/malam (berakhir >= 17.00):
    # akhir sesi = mulai + durasi dari tabel activities resmi.
    selesai_per_tanggal = {}
    for a in h["aktivitas"]:
        try:
            mulai_a = datetime.fromisoformat(a["start_local"])
            if mulai_a.tzinfo is None:
                mulai_a = mulai_a.replace(tzinfo=ZONA)
            selesai_a = mulai_a + timedelta(
                seconds=float(a.get("duration_seconds") or 0))
        except Exception:
            continue
        if selesai_a.hour >= 17 or selesai_a.hour < 12:
            selesai_per_tanggal.setdefault(
                selesai_a.date(), []).append(selesai_a)
    baris_pita = []
    for b in h["pekan"]:
        mulai = bangun_dt = None
        if b.get("sleep_start_local") and b.get("sleep_end_local"):
            try:
                mulai = datetime.fromisoformat(b["sleep_start_local"])
                bangun_dt = datetime.fromisoformat(b["sleep_end_local"])
            except Exception:
                mulai = bangun_dt = None
        selesai_olahraga = None
        if mulai is not None:
            for tgl_kandidat in (mulai.date(),
                                 mulai.date() - timedelta(days=1)):
                for s in selesai_per_tanggal.get(tgl_kandidat, []):
                    if s <= mulai and (mulai - s) <= timedelta(hours=8):
                        if selesai_olahraga is None or s > selesai_olahraga:
                            selesai_olahraga = s
        baris_pita.append({
            "label": (f"{HARI_SINGKAT_ID[b['_date'].weekday()]} "
                      f"{b['_date'].day}/{b['_date'].month}"),
            "mulai": mulai, "bangun": bangun_dt,
            "selesai_olahraga": selesai_olahraga})
    cerita.append(PitaTidurOlahraga(baris_pita))
    cerita.append(P(
        "Tiap batang = satu malam (mulai tidur sampai bangun), "
        "pada sumbu pukul 18.00-12.00. Batang yang mirip dari "
        "malam ke malam = ritme yang teratur. Penanda oranye = "
        "waktu selesai olahraga sore/malam hari itu.", "kecil"))
    _fp01 = teks_fp01(snapshot)
    if _fp01:
        cerita.append(P(_fp01))
    _fp02 = teks_fp02_mingguan(snapshot)
    if _fp02:
        cerita.append(P(_fp02))
    tahap = tahap_tidur(con, h["awal"], h["akhir"])
    if tahap:
        cerita.append(P("Isi tidurmu (tahap tidur)", "h3"))
        cerita.append(BatangTahapTidur([
            ("Dalam", tahap["persen"]["dalam"],
             colors.HexColor("#1D4ED8")),
            ("Ringan", tahap["persen"]["ringan"],
             colors.HexColor("#93C5FD")),
            ("REM (mimpi)", tahap["persen"]["rem"],
             colors.HexColor("#7C3AED")),
            ("Terbangun", tahap["persen"]["terbangun"],
             colors.HexColor("#F59E0B"))]))
        cerita.append(P(
            f"Pangsa nilai tengah dari {tahap['malam']} malam "
            "tercatat pekan ini. Tidur dalam paling memulihkan "
            "fisik; REM penting untuk ingatan dan suasana hati.",
            "kecil"))
    kons = konsistensi_tidur(con, tanggal)
    if kons:
        cerita.append(P(
            f"<b>Keteraturan:</b> dalam {kons['n']} malam terakhir, "
            f"jam mulai tidurmu menyebar ±{fmt_bulat(kons['sd_mulai'])} "
            f"menit dan jam bangun ±{fmt_bulat(kons['sd_bangun'])} "
            f"menit dari biasanya; titik tengah tidur sekitar "
            f"pukul {kons['titik_tengah']}."))
    kurva = kurva_tidur_terakhir(con, tanggal)
    if kurva:
        # Garis baseline detak malam dari modul resmi hr_malam
        # untuk malam kurva ini (baseline 28 hari; jatuh ke nilai
        # tengah malam target bila baseline belum cukup malam).
        try:
            import hr_malam as _hm
            _blok_hm = _hm.compute_block(con, _cfg_penuh(),
                                         kurva["tanggal"].isoformat())
            _base_hm = ((_blok_hm.get("baseline") or {})
                        .get("medianBpm"))
            if _base_hm is None:
                _base_hm = ((_blok_hm.get("malamTarget") or {})
                            .get("medianBpm"))
            if _base_hm is not None:
                kurva["baseline_bpm"] = _base_hm
        except Exception:
            pass
        cerita.append(KeepTogether([
            P("Detak jantung selama tidur malam terakhir", "h2_padat"),
            KurvaTidur(kurva["seri"], kurva, tinggi=31 * mm),
            P(f"Malam {fmt_tanggal(kurva['tanggal'])} — kurva "
              f"digambar dari {fmt_bulat(kurva['jumlah_titik'])} "
              "titik detak yang direkam jam selama kamu tidur "
              "(diringkas per 2 menit). Detak biasanya turun ke "
              "titik terendah di tengah malam lalu naik menjelang "
              "bangun.", "kecil")]))
    # Tanpa PageBreak di sini: konten mengalir mengisi
    # halaman-halaman berikutnya secara alami; total halaman
    # mengikuti blok isi yang aktif (pada data penuh v2: 4
    # halaman, halaman terakhir berisi paragraf penutup cap
    # waktu — lihat diagnosis T102/R02, 2026-12-04).
    # Halaman 3: wawasan + kurva tidur + fokus + rincian harian
    cerita.append(P("Wawasan yang berpengaruh", "h2_padat"))
    pola = pola_terbit(snapshot, 3)
    _isi_sorotan = []
    if pola:
        _isi_sorotan.append(P(
            "Pola yang terbukti di datamu sendiri — lulus uji "
            "statistik proyek (selang kepercayaan 95% dan koreksi "
            "uji berganda), bukan sekadar kesan:"))
        for p in pola:
            _isi_sorotan.append(P(f"• {kutipan_pola_singkat(p)}"))
    else:
        _isi_sorotan.append(P(
            "Pola terbukti dari mesin penghubung kejadian belum "
            "tersedia pada salinan data aplikasi terakhir — "
            "bagian ini tidak diisi tebakan."))
    wawasan = wawasan_terpilih(snapshot, 2)
    if wawasan:
        _isi_sorotan.append(P("<b>Wawasan aplikasi saat ini:</b>"))
        for w in wawasan:
            _isi_sorotan.append(
                P(f"• <b>{w['judul']}.</b> {w['ringkasan']}"))
    cerita.append(kotak_sorotan("Sorotan wawasan", _isi_sorotan))
    # --- v2: rencana Pelatih Tidur (kutipan snapshot berlabel) ---
    pelatih = (snapshot or {}).get("pelatihTidur") if snapshot else None
    if pelatih and pelatih.get("kebutuhanMalamIni"):
        cerita.append(P("Rencana tidur dari Pelatih Tidur", "h2_padat"))
        keb = pelatih["kebutuhanMalamIni"]
        potongan = []
        if keb.get("totalJam"):
            potongan.append(
                f"Kebutuhan tidur malam ini sekitar "
                f"<b>{fmt_jam_desimal(keb['totalJam'])}</b>")
        if pelatih.get("jamTidurTarget"):
            potongan.append(
                f"mulai tidur sekitar pukul "
                f"<b>{pelatih['jamTidurTarget']}</b> bila ingin "
                "bangun di jam biasamu")
        utang = (pelatih.get("utang7Hari") or {}).get("jam")
        if utang:
            potongan.append(
                f"perkiraan utang tidur 7 hari terakhir "
                f"{fmt_jam_desimal(utang)} (perkiraan, bukan angka "
                "pasti)")
        if potongan:
            cerita.append(P(" · ".join(potongan) + "."))
        laju, n_laju = laju_isi_ulang(con, h["awal"], h["akhir"])
        if laju:
            cerita.append(P(
                f"Laju isi ulang Baterai Tubuhmu pekan ini: nilai "
                f"tengah {fmt_angka(laju, 1)} poin per jam tidur "
                f"({n_laju} malam) — makin tinggi, makin efisien "
                "pemulihanmu."))
        sumber = pelatih.get("tanggal") or \
            (snapshot or {}).get("generatedForDate") or ""
        cerita.append(P(
            "Rencana di atas dihitung aplikasi (Pelatih Tidur)"
            + (f" untuk {fmt_tanggal(date.fromisoformat(sumber))}"
               if sumber else "")
            + " — dikutip apa adanya, bukan hitungan ulang "
              "laporan ini.", "kecil"))
    # --- D184-G: skor kesiapan 7 hari kini tampil di kartu
    # ringkasan atas (nilai tengah + rincian zona) dan di tabel
    # harian (d) — tabel tersendiri di sini DIHAPUS agar tidak
    # ganda; daftar per hari dipakai ulang dari hitung_mingguan
    # (modul kesiapan tidak dihitung dua kali). ---
    kes = h.get("kesiapan_7hari") or []
    _fp03 = teks_fp03(snapshot)
    if _fp03:
        cerita.append(P(_fp03))
    # --- D184-G Bagian 2e: Jurnal menjadi Catatan Konteks &
    # Sorotan Kejadian Pekan Ini (otomatis bila belum ada
    # catatan manual). ---
    for _fl in blok_catatan_konteks(con, h, snapshot, kes):
        cerita.append(_fl)
    # Sinyal pantau/waspada jendela (untuk penjaga fokus D183-G
    # Bagian 2b): attentionLevel plugin snapshot + radar anomali.
    _sinyal_waspada = False
    if snapshot:
        for _kunci_pl in ("keteraturanSirkadian",
                          "kecerdasanIntermiten",
                          "efisiensiTermalAqi", "detektorOverreaching",
                          "simulatorKeputusan"):
            _pl = snapshot.get(_kunci_pl) or {}
            if _pl.get("attentionLevel") in ("pantau", "waspada"):
                _sinyal_waspada = True
        _radar = snapshot.get("radarAnomali") or {}
        if (_radar.get("jumlahSinyalAktif") or 0) > 0:
            _sinyal_waspada = True
    # D184-G Bagian 3a: judul + 3 fokus dikunci utuh agar judul
    # tidak yatim di ujung halaman.
    _daftar_fokus = list(fokus_mingguan(
        h, kebutuhan, sinyal_waspada=_sinyal_waspada))
    _isi_fokus = []
    for i, f in enumerate(_daftar_fokus, 1):
        _isi_fokus.append(P(f"<b>{i}.</b> {f}"))
        _isi_fokus.append(Spacer(1, 1.5 * mm))
    cerita.append(KeepTogether(
        [P("Tiga fokus minggu depan", "h2_padat")] + _isi_fokus))
    # D184-G Bagian 2d: SATU tabel 7 baris yang diperkaya
    # (Baterai Tubuh puncak->terendah, oksigen/napas tidur, skor
    # kesiapan + zona) — judul + tabel dikunci utuh agar tidak
    # terbelah 6+1 baris antar halaman.
    cerita.append(KeepTogether([
        P("Rincian harian pekan ini", "h2_padat"),
        tabel_harian_pekan(h, kes)]))
    cerita.append(Spacer(1, 3 * mm))
    cerita.append(P(
        "Cara membaca: laporan ini merangkum apa yang tercatat, "
        "bukan menilai baik-buruknya dirimu. Angka satu minggu "
        "masih bisa berubah oleh banyak hal; pola yang berulang "
        "beberapa minggu lebih layak diperhatikan.", "kecil"))
    if meta is not None:
        cerita.append(P(
            f"Data sampai {meta['data_sampai_teks']} (hari "
            f"lengkap terakhir; data hari berjalan tidak "
            f"dimasukkan); dibuat {meta['dibuat_teks']}. "
            f"{meta['sinkron_teks']}.", "kecil"))
    doc, kanvas = _dokumen(jalur, "Laporan 7 Hari", meta or {})
    doc.build(cerita, canvasmaker=kanvas)
    return _info_pdf(jalur)


# ------------------------------------------------------------------
# 2) Laporan Bulanan (periode 30 hari)
# ------------------------------------------------------------------

def hitung_bulanan(con, tanggal, hr_maks, kebutuhan):
    akhir = tanggal
    awal = tanggal - timedelta(days=29)
    tengah = awal + timedelta(days=14)  # paruh 1: hari 1-15
    harian = ambil_harian(con, awal, akhir)
    hari_list = [harian.get(d.isoformat(), {"_date": d})
                 for d in daftar_hari(awal, akhir)]
    paruh1 = hari_list[:15]
    paruh2 = hari_list[15:]

    def geser(kunci, baik_naik):
        m1 = median_atau_none([b.get(kunci) for b in paruh1])
        m2 = median_atau_none([b.get(kunci) for b in paruh2])
        selisih = (m2 - m1 if m1 is not None and m2 is not None
                   else None)
        return {"awal": m1, "akhir": m2, "selisih": selisih,
                "arah": arah_teks(selisih, baik_naik)}

    pergeseran = {
        "Detak jantung istirahat (bpm)": geser("resting_hr", False),
        "HRV malam (ms)": geser("hrv_last_night", True),
        "Durasi tidur (jam)": geser("tidur_jam", True),
    }
    kerja = [b for b in hari_list if b["_date"].weekday() < 5]
    pekan_akhir = [b for b in hari_list if b["_date"].weekday() >= 5]

    def ringkas(baris):
        return {
            "n": len(baris),
            "tidur": rata_atau_none([b.get("tidur_jam")
                                     for b in baris]),
            "langkah": rata_atau_none([b.get("steps")
                                       for b in baris]),
            "stres": rata_atau_none([b.get("stress_avg")
                                     for b in baris]),
        }

    # Korelasi sederhana (pasangan lengkap pada hari yang sama).
    def pasangan(kx, ky, geser_hari=0):
        out = []
        for b in hari_list:
            sumber = b
            if geser_hari:
                target = harian.get(
                    (b["_date"] + timedelta(days=geser_hari))
                    .isoformat())
                if target is None:
                    continue
                sumber = target
            x, y = b.get(kx), sumber.get(ky)
            if x is not None and y is not None:
                out.append((x, y))
        return out

    daftar_korelasi = []
    for label, kx, ky, geser_hari in (
            ("Tidur malam itu dan HRV malam yang sama",
             "tidur_jam", "hrv_last_night", 0),
            ("Tidur dan Body Battery tertinggi hari itu",
             "tidur_jam", "bb_max", 0),
            ("Langkah dan stres pada hari yang sama",
             "steps", "stress_avg", 0),
            ("Tidur malam ini dan detak istirahat esok hari",
             "tidur_jam", "resting_hr", 1),
            ("Stres hari ini dan tidur malam berikutnya",
             "stress_avg", "tidur_jam", 1),
            ("Napas saat tidur dan HRV malam yang sama",
             "respirasi_tidur", "hrv_last_night", 0),
            ("Menit gerak aktif dan HRV malam berikutnya",
             "intensity_total", "hrv_last_night", 1),
            ("Skor tidur dan stres pada hari yang sama",
             "sleep_score", "stress_avg", 0),
            ("Stres hari ini dan HRV malam berikutnya",
             "stress_avg", "hrv_last_night", 1),
            ("Tidur dan Body Battery terisi ulang malam itu",
             "tidur_jam", "bb_charged", 0)):
        psg = pasangan(kx, ky, geser_hari)
        r, _n = korelasi_spearman(psg)
        kode, label_yakin = label_keyakinan(len(psg))
        daftar_korelasi.append({
            "label": label, "n": len(psg), "r": r,
            "kode": kode, "label_yakin": label_yakin,
            "pasangan": psg})
    # Komposisi olahraga: menit per tipe pada periode ini.
    aktivitas = ambil_aktivitas(con, awal, akhir)
    menit_tipe = {}
    jumlah_tipe = {}
    for a in aktivitas:
        nama = NAMA_TIPE_AKTIVITAS.get(a["type"], a["type"])
        menit_tipe[nama] = (menit_tipe.get(nama, 0.0)
                            + (a.get("duration_seconds") or 0) / 60.0)
        jumlah_tipe[nama] = jumlah_tipe.get(nama, 0) + 1
    return {
        "awal": awal, "akhir": akhir, "hari": hari_list,
        "pergeseran": pergeseran,
        "kerja": ringkas(kerja), "akhir_pekan": ringkas(pekan_akhir),
        "korelasi": daftar_korelasi,
        "menit_tipe": menit_tipe, "jumlah_tipe": jumlah_tipe,
        "aktivitas": aktivitas,
        "rata_tidur": rata_atau_none([b.get("tidur_jam")
                                      for b in hari_list]),
        "rata_hrv": rata_atau_none([b.get("hrv_last_night")
                                    for b in hari_list]),
        "rata_rhr": rata_atau_none([b.get("resting_hr")
                                    for b in hari_list]),
        "rata_langkah": rata_atau_none([b.get("steps")
                                        for b in hari_list]),
        "rata_stres": rata_atau_none([b.get("stress_avg")
                                      for b in hari_list]),
        "rata_bb": rata_atau_none([b.get("bb_max")
                                   for b in hari_list]),
        # SI-20 (D140-G): nilai tengah kanonis pendamping rata_*;
        # paragraf sorotan membaca tengah_*.
        "tengah_tidur": median_atau_none([b.get("tidur_jam")
                                          for b in hari_list]),
        "tengah_hrv": median_atau_none([b.get("hrv_last_night")
                                        for b in hari_list]),
        "tengah_rhr": median_atau_none([b.get("resting_hr")
                                        for b in hari_list]),
        "tengah_langkah": median_atau_none([b.get("steps")
                                            for b in hari_list]),
        "tengah_stres": median_atau_none([b.get("stress_avg")
                                          for b in hari_list]),
        "tengah_bb": median_atau_none([b.get("bb_max")
                                       for b in hari_list]),
        "total_langkah": sum(b["steps"] for b in hari_list
                             if b.get("steps") is not None),
        "malam_baik": sum(1 for b in hari_list
                          if (b.get("tidur_jam") or 0) >= kebutuhan),
    }


def _sel_panas(jam, kebutuhan):
    """Warna sel heatmap tidur: hijau >= kebutuhan, kuning >= 75%,
    merah muda di bawah itu, abu bila tak ada data."""
    if jam is None:
        return colors.HexColor("#E2E8F0")
    if jam >= kebutuhan:
        return WARNA["latar_hijau"]
    if jam >= kebutuhan * 0.75:
        return WARNA["latar_kuning"]
    return WARNA["latar_merah"]
