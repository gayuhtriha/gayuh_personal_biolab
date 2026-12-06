def main():
    tmp = Path(tempfile.mkdtemp(prefix="tests-report-"))
    db_asli = AKAR / "history.db"
    if not db_asli.exists():
        print("history.db proyek tidak ditemukan; tes dibatalkan.")
        return 1
    db = tmp / "history.db"
    shutil.copy(db_asli, db)
    snap = AKAR / "snapshot.json"
    if snap.exists():
        shutil.copy(snap, tmp / "snapshot.json")

    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    maks_iso = con.execute("SELECT MAX(date) FROM daily").fetchone()[0]
    maks = date.fromisoformat(maks_iso)
    tanggal_buat = maks + timedelta(days=1)  # pembuatan "besoknya"
    folder = tmp / "sajian"
    folder.mkdir()

    info, teks = {}, {}
    for jenis in ("mingguan", "bulanan", "klinis"):
        keluaran = folder / f"{jenis}.pdf"
        info[jenis] = bangun(jenis, tanggal_buat, db, keluaran)
        teks[jenis] = teks_pdf(keluaran)

    # ---------------- R01: dua cap waktu ----------------
    for jenis in ("mingguan", "bulanan", "klinis"):
        t, _ = teks[jenis]
        ok = (f"Data sampai: {tanggal_panjang(maks)}" in t
              and f"Data sampai: {tanggal_singkat(maks)}" in t
              and "Dibuat:" in t and "WIB" in t
              and info[jenis]["data_sampai"] == maks_iso)
        catat("R01", f"{jenis}: cap 'Data sampai' (hari lengkap "
                     "terakhir) + 'Dibuat ... WIB' tampil", ok)

    # ---------------- R02: halaman & byte ----------------
    # PERBAIKAN R02 (diagnosis T102/R02, 2026-12-04): rentang
    # halaman BEKU warisan blueprint v1 — {"mingguan": (2, 3),
    # "bulanan": (4, 5), "klinis": (1, 2)} — DIGANTI harapan yang
    # diturunkan dari isi, karena diagnosis membuktikan angka 4
    # halaman mingguan adalah PERTUMBUHAN ISI YANG SAH, bukan
    # kemunduran tata letak:
    #   * Mesin v2 (D129-G, 2026-12-03) menambah blok yang memang
    #     tercatat ditambahkan ke laporan mingguan: pita ritme
    #     tidur 46,1 mm + tahap tidur 21,7 mm + keteraturan
    #     9,2 mm + kurva detak tidur (blok utuh) 46,5 mm, dan
    #     kutipan snapshot: pola terbukti + wawasan 75,7 mm dan
    #     rencana Pelatih Tidur 33,8 mm — total ±250 mm (±0,9
    #     halaman). Bukti silang: snapshot dikosongkan -> isi
    #     alir menyusut 109,5 mm dan mingguan kembali 3 halaman.
    #   * Tata letak SEHAT: halaman 1-3 terisi penuh (isi alir
    #     494,1 mm pada bingkai 267 mm), tidak ada spasi/padding/
    #     huruf yang membengkak; halaman 4 hanya menampung
    #     paragraf penutup cap waktu 8,1 mm (3% halaman) yang
    #     terdorong karena blok utuh kurva tidur (46,5 mm) tidak
    #     muat di sisa halaman 2 — perilaku KeepTogether yang
    #     memang dirancang, bukan kebocoran tata letak.
    # RUMUS HARAPAN (dihitung harapan_halaman() dari story yang
    # dibangun fungsi pembangun report_engine SENDIRI untuk
    # jendela + snapshot yang sama dengan PDF yang diuji, jadi
    # blok yang tidak aktif — snapshot kosong, kurva tanpa data —
    # otomatis tidak terhitung):
    #   story dipecah pada PageBreak eksplisit; tiap segmen mulai
    #   di halaman baru. Tinggi segmen = jumlah tinggi render
    #   tiap blok (wrap reportlab pada lebar bingkai dokumen,
    #   termasuk spasi sebelum/sesudah gayanya).
    #   batas bawah segmen = ceil(tinggi segmen / tinggi bingkai)
    #     — isi tidak bisa dimampatkan di bawah volumenya;
    #   batas atas segmen = ceil((tinggi segmen + blok utuh
    #     terbesar segmen itu) / tinggi bingkai)
    #     — satu-satunya sumber halaman ekstra di dalam segmen
    #     adalah blok yang tidak boleh terbelah (KeepTogether)
    #     terdorong utuh ke halaman berikut, menyisakan ruang
    #     kosong paling besar sebesar blok itu sendiri.
    #   harapan format = jumlah batas bawah/atas semua segmen.
    # Pada data live 2026-12-04 rumus ini memberi mingguan [3, 4]
    # (aktual 4), bulanan [5, 5] (aktual 5), klinis [2, 2]
    # (aktual 2) — untuk bulanan & klinis harapan terhitung
    # berada DI DALAM rentang beku lama, jadi tidak ada
    # pelonggaran untuk kedua format itu; yang berubah hanya
    # mingguan, sesuai bukti diagnosisnya.
    snap_tmp = tmp / "snapshot.json"
    try:
        harapan = harapan_halaman(db, tanggal_buat,
                                  snap_tmp if snap_tmp.exists()
                                  else None)
        galat_harapan = None
    except Exception as e:
        harapan, galat_harapan = None, f"{type(e).__name__}: {e}"
    for jenis in ("mingguan", "bulanan", "klinis"):
        _, hal_independen = teks[jenis]
        jalur = folder / f"{jenis}.pdf"
        if galat_harapan:
            catat("R02", f"{jenis}: harapan halaman dari isi "
                         "tidak terhitung", False, galat_harapan)
            continue
        lo = harapan["jenis"][jenis]["bawah"]
        hi = harapan["jenis"][jenis]["atas"]
        ok = (lo <= info[jenis]["halaman"] <= hi
              and hal_independen == info[jenis]["halaman"]
              and info[jenis]["byte"] == jalur.stat().st_size
              and info[jenis]["byte"] > 0)
        seg = "; ".join(
            f"segmen {i + 1}: {s['mm']} mm"
            + (f" + blok utuh {s['kt_mm']} mm" if s["kt_mm"] else "")
            for i, s in enumerate(harapan["jenis"][jenis]["segmen"]))
        catat("R02", f"{jenis}: halaman {info[jenis]['halaman']} "
                     f"dalam harapan dari isi {lo}-{hi}, byte cocok",
              ok, seg)

    # ---------------- R03: batas hari berjalan ----------------
    # Nilai tengah tidur jendela 7 hari TANPA hari berjalan.
    # SI-20 (D140-G): kalimat ringkasan mingguan kini nilai tengah
    # kanonis; R03 mempertahankan tujuan aslinya (batas hari
    # berjalan) dengan statistik baru itu. Pembedaan tanpa/dengan
    # memakai median langkah (median tidur 1 desimal tidak cukup
    # tajam untuk membedakan satu baris ekstrem: 4,4 vs 4,4).
    import statistics as _st
    awal7 = maks - timedelta(days=6)
    detik = [r[0] for r in con.execute(
        "SELECT sleep_seconds FROM daily WHERE date BETWEEN ? AND ? "
        "AND sleep_seconds IS NOT NULL",
        (awal7.isoformat(), maks_iso))]
    jam_tidur = [d / 3600.0 for d in detik]
    tengah_tanpa = _st.median(jam_tidur)
    label_tengah = f"{fmt_angka(tengah_tanpa, 1)} jam"
    langkah = [r[0] for r in con.execute(
        "SELECT steps FROM daily WHERE date BETWEEN ? AND ? "
        "AND steps IS NOT NULL", (awal7.isoformat(), maks_iso))]
    label_langkah_tanpa = fmt_bulat(_st.median(langkah))
    # PEMILIH ANGKA PENANDA DINAMIS (D181-G Poin 2a, 2026-12-05):
    # angka penanda lama yang tetap (99.999) terbukti bisa gagal
    # jujur — bukan karena batas kemarin bocor, melainkan karena
    # label pembedanya bertabrakan dengan angka nyata: nilai
    # tengah langkah BILA baris hari X ikut terhitung waktu itu
    # adalah "2.288", padahal 2.288 adalah jumlah langkah NYATA
    # Senin 2026-11-30 yang sah tampil di tabel rincian harian
    # PDF (diagnosis Entri 117-G). Sebab matematisnya: bila
    # jumlah hari berjendela genap, nilai tengah sesudah satu
    # baris ekstrem disisipkan selalu berupa salah satu nilai
    # nyata itu sendiri, jadi angka ekstrem sebesar apa pun
    # tidak bisa menjamin label pembeda unik. Pemilih di bawah
    # ini menjamin keunikan itu secara dinamis:
    #   1. kumpulkan himpunan SEMUA nilai langkah nyata di
    #      basis data yang dipakai tes ini;
    #   2. teks bersih = isi PDF mingguan yang dibangun dari
    #      data TANPA baris palsu (teks["mingguan"] di atas) —
    #      angka yang sudah muncul di sana memang sah tampil,
    #      jadi tidak boleh dipakai sebagai pembeda;
    #   3. calon pertama tetap angka ekstrem lama 99.999;
    #      calon diterima HANYA bila calon itu sendiri DAN
    #      label nilai tengah bila-ikutnya sama-sama di luar
    #      himpunan nyata dan tidak muncul di teks bersih;
    #   4. bila calon ekstrem gugur (kasus genap di atas),
    #      sapu calon 1..99.999 secara berurutan/deterministik
    #      dan pakai calon pertama yang lolos syarat yang sama
    #      — pada kasus genap calon seperti itu terletak di
    #      celah dua nilai tengah nyata, sehingga nilai tengah
    #      bila-ikutnya adalah calon itu sendiri yang unik.
    # Yang berubah HANYA pemilih ini; asersi batas kemarin di
    # bawah tidak berubah cakupan, ambang, maupun kekuatannya
    # (cek "angka penanda tidak muncul" kini memakai label
    # calon terpilih, menggantikan label tetap "99.999").
    himpunan_langkah_nyata = {int(r[0]) for r in con.execute(
        "SELECT steps FROM daily WHERE steps IS NOT NULL")}
    teks_bersih = teks["mingguan"][0]

    def _label_dengan_aman(kandidat):
        if kandidat in himpunan_langkah_nyata:
            return None
        if fmt_bulat(kandidat) in teks_bersih:
            return None
        tengah_dengan = _st.median(langkah + [kandidat])
        label_dengan = fmt_bulat(tengah_dengan)
        if label_dengan == label_langkah_tanpa:
            return None
        if int(round(float(tengah_dengan))) in himpunan_langkah_nyata:
            return None
        if label_dengan in teks_bersih:
            return None
        return label_dengan

    penanda = None
    label_langkah_dengan = None
    _label_calon = _label_dengan_aman(99999)
    if _label_calon is not None:
        penanda, label_langkah_dengan = 99999, _label_calon
    else:
        for _kandidat in range(1, 100000):
            _label_calon = _label_dengan_aman(_kandidat)
            if _label_calon is not None:
                penanda = _kandidat
                label_langkah_dengan = _label_calon
                break
    db_palsu = tmp / "history_palsu.db"
    shutil.copy(db, db_palsu)
    if penanda is not None:
        conw = sqlite3.connect(db_palsu)
        conw.execute(
            "INSERT OR REPLACE INTO daily (date, steps, "
            "sleep_seconds, sleep_score, resting_hr, "
            "hrv_last_night, stress_avg, bb_max, bb_charged) "
            "VALUES (?, ?, 36000, 100, 30, 999, 1, 100, 100)",
            (tanggal_buat.isoformat(), penanda))
        conw.commit()
        conw.close()
    keluar_palsu = tmp / "mingguan_palsu.pdf"
    info_palsu = bangun("mingguan", tanggal_buat, db_palsu, keluar_palsu)
    teks_palsu, _ = teks_pdf(keluar_palsu)
    ok = (penanda is not None
          and info_palsu["data_sampai"] == maks_iso
          and label_langkah_tanpa != label_langkah_dengan
          and f"Nilai tengah tidur minggu ini: {label_tengah} "
              f"per malam." in teks_palsu
          and label_langkah_tanpa in teks_palsu
          and label_langkah_dengan not in teks_palsu
          and fmt_bulat(penanda) not in teks_palsu)
    catat("R03", "pembuatan bertanggal X hanya memakai data <= X-1 "
                 "(baris ekstrem hari X tidak mengubah angka)",
          ok, f"tidur tengah tanpa hari X: {label_tengah}; langkah "
              f"tengah tanpa {label_langkah_tanpa}, bila ikut "
              f"{label_langkah_dengan}; penanda "
              f"{fmt_bulat(penanda) if penanda is not None else '-'}")

    # ---------------- R04: korelasi berlabel ----------------
    awal30 = maks - timedelta(days=29)
    pasangan = con.execute(
        "SELECT respirasi_tidur, hrv_last_night FROM daily WHERE "
        "date BETWEEN ? AND ?", (awal30.isoformat(), maks_iso)).fetchall()
    rho, n = spearman_independen(pasangan)
    label_rho = fmt_angka(rho, 2)
    t_bulanan = teks["bulanan"][0]
    ok = ("Napas saat tidur dan HRV malam yang sama" in t_bulanan
          and label_rho in t_bulanan
          and "pola (data cukup banyak)" in t_bulanan
          and "petunjuk awal" in t_bulanan)
    catat("R04", "korelasi napas->HRV tampil dengan rho hitung "
                 "ulang independen + label guardrail", ok,
          f"rho {label_rho}, N {n}")

    # ---------------- R05: cek silang angka kunci ----------------
    label_tengah_r = f"{fmt_angka(tengah_tanpa, 1)} jam"
    ok_m = (f"Nilai tengah tidur minggu ini: {label_tengah_r} "
            f"per malam." in teks["mingguan"][0])
    catat("R05a", "mingguan: nilai tengah tidur cocok hitungan "
                  "mentah DB (SI-20, D140-G)", ok_m, label_tengah_r)
    total_langkah = con.execute(
        "SELECT SUM(steps) FROM daily WHERE date BETWEEN ? AND ?",
        (awal30.isoformat(), maks_iso)).fetchone()[0]
    ok_b = fmt_bulat(total_langkah) in t_bulanan
    catat("R05b", "bulanan: total langkah 30 hari cocok hitungan "
                  "mentah DB", ok_b, fmt_bulat(total_langkah))
    bulan_lalu = (maks.replace(day=1) - timedelta(days=1))
    awal_bl = bulan_lalu.replace(day=1)
    rhr_bl = con.execute(
        "SELECT AVG(resting_hr) FROM daily WHERE date BETWEEN ? "
        "AND ?", (awal_bl.isoformat(), bulan_lalu.isoformat())
        ).fetchone()[0]
    label_bl = (f"{BULAN_PANJANG[bulan_lalu.month - 1]} "
                f"{bulan_lalu.year}")
    ok_k = (label_bl in teks["klinis"][0]
            and f"{fmt_angka(rhr_bl, 0)} bpm" in teks["klinis"][0])
    catat("R05c", "klinis: rata-rata detak istirahat bulan penuh "
                  "terakhir cocok hitungan mentah DB", ok_k,
          f"{label_bl}: {fmt_angka(rhr_bl, 0)} bpm")

    # ---------------- R06: kejujuran bagian kosong ----------------
    n_mcu = con.execute("SELECT COUNT(*) FROM health_records").fetchone()[0]
    n_life = con.execute("SELECT COUNT(*) FROM life_events").fetchone()[0]
    if n_mcu == 0 and n_life == 0:
        ok = ("belum ada data MCU tercatat" in teks["klinis"][0]
              and "Belum ada catatan kejadian hidup" in teks["klinis"][0])
        catat("R06", "klinis: MCU & kejadian hidup kosong berlabel "
                     "jujur", ok)
    else:
        catat("R06", "klinis: label kosong dilewati (tabel sudah "
                     "terisi)", True, f"mcu {n_mcu}, life {n_life}")

    # ---------------- R07: retensi ----------------
    folder_r = tmp / "retensi"
    folder_r.mkdir()
    for i in range(1, 10):
        (folder_r / f"Laporan_Mingguan_2026-11-0{i}.pdf").write_bytes(b"%PDF")
    (folder_r / "Doctor_Brief_2026-11-01.pdf").write_bytes(b"%PDF")
    keluar_r = folder_r / f"Laporan_Mingguan_{tanggal_buat.isoformat()}.pdf"
    bangun("mingguan", tanggal_buat, db, keluar_r)
    sisa = sorted(p.name for p in folder_r.glob("Laporan_Mingguan_*.pdf"))
    ok = (len(sisa) <= 7 and keluar_r.exists()
          and (folder_r / "Doctor_Brief_2026-11-01.pdf").exists())
    catat("R07", "retensi: maks 7 berkas per format sesudah "
                 "pembuatan; format lain utuh", ok,
          f"sisa mingguan: {len(sisa)}")

    # ---------------- R08: tanpa snapshot ----------------
    # W-10 (D135-G): impor dalam-proses report_engine hanya aman
    # bila reportlab terimpor di interpreter ini — report_engine
    # menjalankan-ulang dirinya ke venv saat reportlab absen
    # (_pastikan_reportlab), yang di tengah impor berarti
    # SystemExit. Bila reportlab absen, pemeriksaan yang sama
    # dijalankan di dalam venv lewat jembatan report_venv;
    # asersi tidak berubah sedikit pun.
    keluar8 = tmp / "klinis_tanpa_snapshot.pdf"
    import importlib.util
    if importlib.util.find_spec("reportlab") is not None:
        sys.path.insert(0, str(AKAR))
        import report_engine as re_mod
        con2 = re_mod.buka_db(db)
        meta2 = re_mod.ambil_meta(con2, tanggal_buat)
        re_mod.bangun_klinis(con2, meta2["data_sampai"], keluar8,
                             195, 8.0, meta2, None)
        con2.close()
        pola_kosong = re_mod.pola_terbit(None, 3) == []
        wawasan_kosong = re_mod.wawasan_terpilih(None, 3) == []
    else:
        import report_venv
        hasil8 = report_venv.jalankan(_KODE_R08, {
            "akar": str(AKAR), "db": str(db),
            "tanggal": tanggal_buat.isoformat(),
            "keluar": str(keluar8)})
        pola_kosong = bool(hasil8["pola_kosong"])
        wawasan_kosong = bool(hasil8["wawasan_kosong"])
    _, hal8 = teks_pdf(keluar8)
    ok = 1 <= hal8 <= 2 and pola_kosong and wawasan_kosong
    catat("R08", "klinis terbangun rapi tanpa snapshot "
                 "(bagian snapshot kosong jujur)", ok,
          f"{hal8} halaman")

    # ---------------- R16: linimasa hidup tanpa teks asli ----
    # SI-72 (D167-G): baris kejadian hidup pada PDF hanya
    # label terstruktur + jam/durasi yang dihitung kode —
    # teks asli user (kolom catatan) tidak pernah dirender.
    import report_venv
    hasil16 = report_venv.jalankan(_KODE_R16, {
        "akar": str(AKAR), "penanda": "PENANDA-RAHASIA-R16"})
    ok16 = ("PENANDA-RAHASIA-R16" not in hasil16["baris"]
            and "PENANDA-RAHASIA-R16" not in hasil16["baris2"]
            and "perjalanan darat keluar kota" in hasil16["baris"]
            and "360 menit" in hasil16["baris"]
            and "05:00" in hasil16["baris"]
            and "Sakit" in hasil16["baris2"])
    catat("R16", "baris kejadian hidup PDF: label + jam/durasi "
                 "terhitung; teks asli tidak dirender (SI-72)",
          ok16, hasil16["baris"])

    # ---------------- R09: nama tampilan ----------------
    nama = {"mingguan": "Laporan 7 Hari", "bulanan": "Laporan Sebulan",
            "klinis": "Ringkasan Dokter"}
    ok = all(nama[j] in teks[j][0] for j in nama) and all(
        "Laporan Harian" not in teks[j][0] for j in nama)
    catat("R09", "nama tampilan periode benar di ketiga PDF; "
                 "tidak ada 'Laporan Harian'", ok)

    # ---------------- R17: tanpa karakter "$" ----------------
    # D183-G Bagian 2a/5: kebocoran $...$ LaTeX mentah tidak
    # boleh tersisa pada teks hasil ekstraksi ketiga format.
    ok17 = all("$" not in teks[j][0]
               for j in ("mingguan", "bulanan", "klinis"))
    catat("R17", "tidak ada karakter '$' pada teks ekstraksi "
                 "ketiga PDF", ok17)

    # ---------------- R18: peta tebing 3 kelompok ----------------
    t_bul = teks["bulanan"][0]
    label_tebing = ["<4,5 jam", "4,5–6,0 jam", "≥6,0 jam"]
    ok18_live = ("Peta tebing tidur" in t_bul
                 and all(lbl in t_bul for lbl in label_tebing))
    # Keadaan kelompok kosong: salinan basis data tes dibuang
    # baris tidur < 4,5 jam-nya (data rekaan di folder tes,
    # BUKAN data hidup), lalu fungsi tebing + perender bulanan
    # dipanggil di venv lewat pola suntik yang sama dengan R16.
    hasil18 = report_venv.jalankan(_KODE_R18, {
        "akar": str(AKAR), "db": str(db),
        "db_rekaan": str(tmp / "history_rekaan_r18.db"),
        "keluar_r18": str(tmp / "bulanan_rekaan_r18.pdf")})
    kel18 = hasil18["kelompok"]
    ok18_rekaan = (
        len(kel18) == 3
        and [g["label"] for g in kel18] == label_tebing
        and kel18[0]["n"] == 0 and kel18[1]["n"] > 0
        and kel18[2]["n"] > 0
        and hasil18["teks_tebing"] and hasil18["teks_0_malam"])
    catat("R18", "bulanan: peta tebing 3 kelompok lengkap; "
                 "kelompok 0 malam (data rekaan) tampil "
                 "'0 malam'", ok18_live and ok18_rekaan,
          f"rekaan n={[g['n'] for g in kel18]}")

    # ---------------- R19: konsistensi rekomendasi tidur --------
    hasil19 = report_venv.jalankan(_KODE_R19, {"akar": str(AKAR)})
    gabung_kurang = " ".join(hasil19["kurang"]).lower()
    gabung_cukup = " ".join(hasil19["cukup"]).lower()
    ok19 = ("pertahankan ritme" not in gabung_kurang
            and "ulangi pola tidur" not in gabung_kurang
            and "perbaiki tidur dulu" in gabung_kurang
            and "pertahankan ritme" in gabung_cukup)
    catat("R19", "fokus mingguan: tidur tengah < 6,5 jam tanpa "
                 "kalimat pasif + fokus korektif muncul; kontrol "
                 "tidur cukup tetap boleh pasif", ok19,
          f"kurang: {hasil19['kurang'][:1]}")

    # ---------------- R20: kesegaran H-1 ----------------
    from datetime import datetime as _dt20
    from zoneinfo import ZoneInfo as _ZI20
    kemarin20 = (_dt20.now(_ZI20("Asia/Jakarta")).date()
                 - timedelta(days=1))
    tersedia20 = con.execute(
        "SELECT MAX(date) FROM daily WHERE date <= ?",
        (kemarin20.isoformat(),)).fetchone()[0]
    sync20 = None
    for syarat20 in ("status = 'sukses' AND gate = 'lulus'",
                     "gate = 'lulus'"):
        r20 = con.execute(
            f"SELECT id FROM sync_log WHERE {syarat20} "
            "ORDER BY id DESC LIMIT 1").fetchone()
        if r20:
            sync20 = int(r20[0])
            break
    penunjuk20 = json.loads(
        (AKAR / "docs" / "laporan_contoh"
         / "laporan_terbaru.json").read_text(encoding="utf-8"))
    ok20_ptr = all(
        penunjuk20.get(j, {}).get("data_sampai") == tersedia20
        and penunjuk20.get(j, {}).get("sync_id") == sync20
        for j in ("mingguan", "bulanan", "klinis"))
    proc20 = subprocess.run(
        [sys.executable, str(AKAR / "laporan_kesegaran.py")],
        capture_output=True, text=True, timeout=900)
    try:
        muatan20 = json.loads(
            proc20.stdout.strip().splitlines()[-1])
    except Exception:
        muatan20 = {}
    ok20 = (ok20_ptr and proc20.returncode == 0
            and muatan20.get("ok") is True)
    catat("R20", "kesegaran H-1: penunjuk hidup cocok data_sampai "
                 "& sync_id keadaan DB; laporan_kesegaran.py "
                 "exit 0 + ok=true", ok20,
          f"data_sampai {tersedia20}, sync #{sync20}, "
          f"kesegaran {muatan20}")

    # ---------------- R21: metadata sampul ----------------
    ds21 = date.fromisoformat(info["mingguan"]["data_sampai"])
    awal21 = ds21 - timedelta(days=6)
    n_final21 = con.execute(
        "SELECT COUNT(*) FROM date_finality WHERE date BETWEEN "
        "? AND ? AND status = 'FINAL'",
        (awal21.isoformat(), ds21.isoformat())).fetchone()[0]
    n_sementara21 = 7 - int(n_final21)
    sync21 = penunjuk20.get("mingguan", {}).get("sync_id")
    t_ming21 = teks["mingguan"][0]
    ok21 = (f"Sinkron acuan: #{sync21}" in t_ming21
            and f"{n_final21} hari final, {n_sementara21} hari "
                f"sementara" in t_ming21)
    catat("R21", "sampul mingguan: 'Sinkron acuan' + rincian "
                 "final/sementara cocok hitungan date_finality",
          ok21, f"jendela {awal21}..{ds21}: {n_final21} final, "
                f"{n_sementara21} sementara, sync #{sync21}")

    # ---------------- R22: nol token kode mentah ----------------
    # D184-G Bagian 3c: nama kode mentah DILARANG tercetak ke
    # PDF — enam token mandat + dua token lain yang ditemukan
    # pada pemindaian teks PDF 2026-12-05 (compute_block dari
    # caption kesiapan mingguan; beban_trimp dari paragraf beban
    # bulanan) + sapuan regex token snake_case lain apa pun.
    import re as _re22
    _token_terlarang = [
        "tidur_pendek", "aktif_personal",
        "aktif_objektif_kalibrasi_persepsi", "kalibrasi_data",
        "Theil-Sen plugin", "CV_HRV", "compute_block",
        "beban_trimp"]
    _temuan22 = {}
    for _j in ("mingguan", "bulanan", "klinis"):
        _t = teks[_j][0]
        for _tok in _token_terlarang:
            if _tok in _t:
                _temuan22.setdefault(_j, []).append(_tok)
        for _m in sorted(set(_re22.findall(
                r"[A-Za-z]{2,}_[A-Za-z0-9_]+", _t))):
            _temuan22.setdefault(_j, []).append("regex:" + _m)
    ok22 = not _temuan22
    catat("R22", "nol token kode mentah di teks ketiga PDF "
                 "(6 token mandat + compute_block/beban_trimp + "
                 "sapuan regex snake_case)", ok22,
          f"temuan: {_temuan22}" if _temuan22 else "0 token")

    # ---------------- R23: header perangkat, KPI 6, arti ----
    # hubungan, finalitas klinis rentang penuh (D184-G);
    # dua cabang perangkat D188-G Bagian 2 (lihat bawah).
    _t_ming23, _t_bul23, _t_kli23 = (teks["mingguan"][0],
                                     teks["bulanan"][0],
                                     teks["klinis"][0])
    _ok_perangkat = all("Perangkat:" in _t for _t in
                        (_t_ming23, _t_bul23, _t_kli23))
    _ok_rentang = (all("Rentang:" in _t for _t in
                       (_t_ming23, _t_bul23, _t_kli23))
                   and all("Periode: Laporan" not in _t
                           and "Periode: Ringkasan" not in _t
                           for _t in (_t_ming23, _t_bul23, _t_kli23)))
    _snap23 = json.loads((tmp / "snapshot.json").read_text(
        encoding="utf-8")) if (tmp / "snapshot.json").exists() else {}
    _per23 = _snap23.get("perangkat") or {}
    _cfg23 = json.loads((AKAR / "config.json").read_text(
        encoding="utf-8")) if (AKAR / "config.json").exists() else {}
    _profil23 = _cfg23.get("profil_perangkat") or {}
    _nama23 = _profil23.get("nama_perangkat")
    _fw23 = _profil23.get("versi_firmware")
    _id23 = _per23.get("device_id") or "menunggu sinkron perangkat"
    # D188-G Bagian 2: dua cabang perangkat (pengesahan user;
    # preseden D145-G/D182-G/T148/D184-G/D185-G). Cabang (b) —
    # profil terisi (keadaan hidup #84): baris perangkat PDF
    # wajib sama persis dengan isi config + "(dicatat
    # pengguna)". Status snapshot ("menunggu sinkron
    # perangkat") TIDAK lagi dipakai sebagai pemicu: blok
    # perangkat snapshot memang tetap menunggu by design (F-1,
    # identitas pindaian), nama/firmware tampil dari profil
    # pengguna di config. Cabang (a) — profil kosong: dikunci
    # lewat fikstur teks_perangkat() di bawah (jembatan venv,
    # pola R08/R18), tanpa menyentuh config hidup.
    if _nama23 and _fw23:
        _baris23 = (f"Perangkat: ID Perangkat: {_id23} | {_nama23} "
                    f"(dicatat pengguna) | Firmware: {_fw23} "
                    "(dicatat pengguna)")
        _ok_perangkat = (_ok_perangkat and all(_baris23 in _t for _t in (_t_ming23, _t_bul23, _t_kli23)))
    else:
        _ok_perangkat = (_ok_perangkat and all(
            "menunggu sinkron perangkat" in _t for _t in
            (_t_ming23, _t_bul23, _t_kli23))
            and all("Forerunner" not in _t for _t in (_t_ming23, _t_bul23, _t_kli23)))
    import report_venv as _rv23
    try:
        _fik23 = _rv23.jalankan(_KODE_R23_FIKSTUR, {
            "akar": str(AKAR), "device_id": _id23,
            "nama": _nama23 or "Jam Fikstur Uji",
            "firmware": _fw23 or "0.00",
            "sintetis": not bool(_nama23 and _fw23)})
        _galat_fik23 = None
    except Exception as _e23:
        _fik23, _galat_fik23 = None, f"{type(_e23).__name__}: {_e23}"
    _baris_fik23 = (f"ID Perangkat: {_id23} | "
                    f"{_nama23 or 'Jam Fikstur Uji'} (dicatat pengguna)"
                    f" | Firmware: {_fw23 or '0.00'} (dicatat pengguna)")
    _ok_fik23 = (_fik23 is not None
                 and "menunggu sinkron perangkat" in _fik23["kosong"]
                 and "Forerunner" not in _fik23["kosong"]
                 and _fik23["terisi"] == _baris_fik23)
    _kpi23 = ["Detak jantung istirahat", "HRV malam",
              "Durasi tidur", "Langkah per hari",
              "Baterai Tubuh Tertinggi", "Skor Kesiapan Pekan Ini"]
    _ok_kpi = all(_k in _t_ming23 for _k in _kpi23)
    _a = abs(rho) if rho is not None else None
    _arti23 = ("Hampir tak berkaitan" if _a is not None and _a < 0.1
               else ("Kuat" if _a is not None and _a >= 0.7
                     else "Sedang" if _a is not None and _a >= 0.4
                     else "Lemah")
               + (" searah" if rho is not None and rho > 0
                  else " berlawanan arah")
               if rho is not None else "-")
    _ok_arti = ("Arti Hubungan" in _t_bul23
                and _arti23 in _t_bul23)
    _awal_kli23 = con.execute(
        "SELECT MIN(date) FROM daily WHERE date <= ?",
        (maks_iso,)).fetchone()[0]
    _n_fin23 = con.execute(
        "SELECT COUNT(*) FROM date_finality WHERE date BETWEEN "
        "? AND ? AND status = 'FINAL'",
        (_awal_kli23, maks_iso)).fetchone()[0]
    _total_kli23 = ((date.fromisoformat(maks_iso)
                     - date.fromisoformat(_awal_kli23)).days + 1)
    _ok_fin_kli = (f"{_n_fin23} hari final, "
                   f"{_total_kli23 - int(_n_fin23)} hari sementara"
                   in _t_kli23)
    ok23 = (_ok_perangkat and _ok_rentang and _ok_kpi and _ok_arti
            and _ok_fin_kli and _ok_fik23)
    catat("R23", "header perangkat dua cabang D188-G (profil "
                 "terisi: baris config + '(dicatat pengguna)'; "
                 "fikstur profil kosong: 'menunggu sinkron "
                 "perangkat' tanpa 'Forerunner') + lencana rentang "
                 "(tanpa 'Periode: Laporan') + 6 kartu KPI + Arti "
                 "Hubungan bulanan + finalitas klinis rentang penuh",
          ok23,
          f"perangkat {_ok_perangkat}, fikstur {_ok_fik23}"
          + (f" ({_fik23})" if _fik23 else f" galat: {_galat_fik23}")
          + f", rentang {_ok_rentang}, "
          f"kpi {_ok_kpi}, arti '{_arti23}' {_ok_arti}, "
          f"klinis {_awal_kli23}..{maks_iso}: {_n_fin23} final, "
          f"{_total_kli23 - int(_n_fin23)} sementara "
          f"{_ok_fin_kli}")

    # ---------------- R24: glif & kata ganti (D185-G) --------
    uji_r24_d185g(teks, info, con, maks_iso)
    uji_r26_d189g(teks, info, con, maks_iso)

    con.close()
    gagal = [h for h in HASIL if not h[2]]
    print(f"\n{len(HASIL) - len(gagal)}/{len(HASIL)} PASS"
          + (f"; GAGAL: {[g[0] for g in gagal]}" if gagal else ""))
    return 1 if gagal else 0


if __name__ == "__main__":
    raise SystemExit(main())
