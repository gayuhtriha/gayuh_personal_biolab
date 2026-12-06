# Bagian 02 dari modul analisis_pasca_olahraga - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade analisis_pasca_olahraga.py ke dalam ruang nama modul
# analisis_pasca_olahraga, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _analisis_satu(a, semua_beban, beban_sejenis, sebelumnya,
                   daily, detail, cfg, hr_maks, hr_outlier,
                   pola_terbit, total_menit_hari):
    import sports_summary
    beban = _beban_aktivitas(a, hr_maks, hr_outlier)
    tgl = str(a.get("start_local") or "")[:10]
    mulai = str(a.get("start_local") or "")[11:16] or None
    kid, klabel = sports_summary.kategori_for(a.get("type"), cfg)
    dur_menit = _r1(a["duration_seconds"] / 60.0) \
        if a.get("duration_seconds") else None

    fakta = {}
    konteks = {}
    if tgl:
        d0 = date.fromisoformat(tgl)
        konteks = {"hari": d0.day, "bulan": d0.month,
                   "tahun": d0.year}
    if mulai:
        konteks["jam"] = int(mulai[:2])
        konteks["menit"] = int(mulai[3:5])
    fakta["konteks"] = konteks

    ringkasan = {
        "durasiMenit": dur_menit,
        "jarakKm": _r2(a["distance_meters"] / 1000.0)
        if a.get("distance_meters") else None,
        "detakRata": _r1(a.get("avg_hr")),
        "detakMaks": _r1(a.get("max_hr")),
        "kalori": _r1(a.get("calories")),
        "naikElevasiM": _r1(a.get("elevation_gain")),
        "beban": _r1(beban),
    }
    # Pace hanya untuk jenis berbasis jarak tempuh (lari, jalan,
    # sepeda, dsb.) — untuk tenis/renang jarak GPS bukan penempuh
    # rute sehingga pace tidak bermakna dan tidak diterbitkan.
    if ringkasan["jarakKm"] and dur_menit \
            and a.get("type") in ("running", "trail_running",
                                  "walking", "cycling", "hiking",
                                  "mountain_biking", "gravel_cycling"):
        ringkasan["paceMenitKm"] = _r2(
            dur_menit / ringkasan["jarakKm"])
    else:
        ringkasan["paceMenitKm"] = None
    fakta["ringkasan"] = ringkasan

    # Intensitas dibanding kebiasaan sendiri.
    med_semua = _median(semua_beban)
    med_sejenis = _median(beban_sejenis) \
        if len(beban_sejenis) >= MIN_SEJENIS_INTENSITAS else None
    intensitas = {
        "beban": _r1(beban),
        "nilaiTengahSemua": _r1(med_semua),
        "rasioSemua": _r2(beban / med_semua)
        if (beban is not None and med_semua) else None,
        "nilaiTengahSejenis": _r1(med_sejenis),
        "rasioSejenis": _r2(beban / med_sejenis)
        if (beban is not None and med_sejenis) else None,
    }
    intensitas["labelSemua"] = _label_intensitas(
        intensitas["rasioSemua"])
    intensitas["labelSejenis"] = _label_intensitas(
        intensitas["rasioSejenis"])
    fakta["intensitas"] = intensitas

    # Perbandingan dengan aktivitas sejenis sebelumnya.
    n_seb = len(sebelumnya)
    if n_seb:
        med_dur = _median([x["duration_seconds"] / 60.0
                           for x in sebelumnya
                           if x.get("duration_seconds")])
        med_beban = _median([_beban_aktivitas(x, hr_maks, hr_outlier)
                             for x in sebelumnya])
        med_hr = _median([x.get("avg_hr") for x in sebelumnya])
        maks_dur = max((x["duration_seconds"] / 60.0
                        for x in sebelumnya
                        if x.get("duration_seconds")), default=None)
        beban_seb = [_beban_aktivitas(x, hr_maks, hr_outlier)
                     for x in sebelumnya]
        beban_seb = [b for b in beban_seb if b is not None]
        perbandingan = {
            "jumlahSebelumnya": n_seb,
            "nilaiTengahDurasiMenit": _r1(med_dur),
            "nilaiTengahBeban": _r1(med_beban),
            "nilaiTengahDetakRata": _r1(med_hr),
            "selisihDurasiPersen": _r1(
                100.0 * (dur_menit - med_dur) / med_dur)
            if (dur_menit and med_dur) else None,
            "rekorDurasi": bool(dur_menit and maks_dur
                                and dur_menit > maks_dur),
            "rekorBeban": bool(beban is not None and beban_seb
                               and beban > max(beban_seb)),
            "pertamaSejenis": False,
        }
    else:
        perbandingan = {
            "jumlahSebelumnya": 0,
            "nilaiTengahDurasiMenit": None,
            "nilaiTengahBeban": None,
            "nilaiTengahDetakRata": None,
            "selisihDurasiPersen": None,
            "rekorDurasi": False, "rekorBeban": False,
            "pertamaSejenis": True,
        }
    fakta["perbandinganSejenis"] = perbandingan

    # Zona detak dari seri rincian (bila ada).
    fakta["zonaDetak"] = _zona_detak(detail, hr_maks)

    # Fakta malam berikut & esok hari (semantik D+1 penghubung).
    malam = esok = None
    if tgl:
        d1 = daily.get(_next_date(tgl))
        if d1 is not None:
            malam = {
                "tanggal": _next_date(tgl),
                "tidurJam": _r1(d1["sleep_seconds"] / 3600.0)
                if d1.get("sleep_seconds") else None,
                "hrv": _r1(d1.get("hrv_last_night")),
                "skorTidur": d1.get("sleep_score"),
            }
            esok = {
                "tanggal": _next_date(tgl),
                "detakIstirahat": d1.get("resting_hr"),
                "bbTertinggi": d1.get("bb_max"),
                "bbTerisi": d1.get("bb_charged"),
            }
    fakta["malamBerikut"] = malam
    fakta["esokHari"] = esok

    # Rujukan pola terbit (hanya hari berat; kutipan apa adanya).
    rujukan = []
    if total_menit_hari and total_menit_hari >= MENIT_HARI_BERAT:
        calon = ["P3a", "P3b", "P3c"]
        if a.get("type") == "tennis_v2":
            calon += ["P3d", "P3e", "P3f"]
        for pid in calon:
            if pid in pola_terbit:
                rujukan.append({"id": pid,
                                "kutipan": pola_terbit[pid]})

    # Status kecukupan data.
    alasan = []
    punya_dasar = bool(a.get("duration_seconds")
                       or a.get("avg_hr") or a.get("max_hr"))
    if not punya_dasar:
        status = "belumCukup"
        alasan.append("Durasi dan detak jantung aktivitas ini "
                      "tidak tercatat.")
    elif beban is None:
        status = "sebagian"
        alasan.append("Beban aktivitas belum bisa dihitung "
                      "karena detak tidak lengkap.")
    elif malam is None:
        status = "sebagian"
        alasan.append("Data malam sesudahnya belum tercatat.")
    else:
        status = "lengkap"
    if status != "belumCukup" and fakta["zonaDetak"] is None:
        alasan.append("Rincian seri detak selama aktivitas tidak "
                      "tersedia untuk aktivitas ini.")

    narasi = _susun_narasi(a, klabel, fakta, rujukan, status)

    return {
        "id": a.get("id"), "nama": a.get("name"),
        "jenis": a.get("type"), "kategori": kid,
        "kategoriLabel": klabel, "tanggal": tgl or None,
        "jamMulai": mulai, "sumberData": a.get("_sumber"),
        "status": status, "alasanStatus": alasan,
        "fakta": fakta, "polaRujukan": rujukan,
        "narasi": narasi,
    }


def _susun_narasi(a, klabel, fakta, rujukan, status):
    """Narasi templat deterministik dari fakta terhitung. Tanpa
    diagnosis, tanpa bahasa sebab-akibat, tanpa angka karangan:
    setiap angka di kalimat ini berasal dari dict fakta."""
    if status == "belumCukup":
        return ("Data aktivitas ini belum cukup untuk dianalisis "
                "— durasi dan detak jantungnya tidak tercatat.")
    ringk = fakta["ringkasan"]
    inten = fakta["intensitas"]
    banding = fakta["perbandinganSejenis"]
    kalimat = []
    label = inten.get("labelSejenis") or inten.get("labelSemua")
    nama_jenis = (klabel or "Olahraga").lower()
    if label and ringk.get("durasiMenit") is not None:
        kalimat.append(
            f"Olahraga ini {label} untuk ukuranmu sendiri: "
            f"{_fmt(ringk['durasiMenit'], 0)} menit bergerak"
            + (f" dengan detak rata-rata "
               f"{_fmt(ringk['detakRata'], 0)} kali per menit."
               if ringk.get("detakRata") else "."))
    elif ringk.get("durasiMenit") is not None:
        kalimat.append(
            f"Kamu bergerak {_fmt(ringk['durasiMenit'], 0)} menit "
            f"pada olahraga ini.")
    if banding["pertamaSejenis"]:
        kalimat.append(
            f"Ini {nama_jenis} pertama yang tercatat di datamu.")
    elif banding.get("nilaiTengahDurasiMenit"):
        kalimat.append(
            f"Dibandingkan {banding['jumlahSebelumnya']} kali "
            f"{nama_jenis} sebelumnya, durasinya biasanya sekitar "
            f"{_fmt(banding['nilaiTengahDurasiMenit'], 0)} menit"
            + (" — dan kali ini adalah durasi terlama sejauh ini "
               "untuk jenis ini." if banding["rekorDurasi"]
               else "."))
    zona = fakta.get("zonaDetak")
    if zona:
        kalimat.append(
            f"Sebagian besar catatan detakmu selama olahraga ini "
            f"berada di zona {zona['zonaDominan']} "
            f"({_fmt(zona['persenDominan'])}% dari catatan).")
    malam = fakta.get("malamBerikut")
    if malam and malam.get("tidurJam") is not None:
        s = (f"Malam sesudahnya kamu tidur "
             f"{_fmt(malam['tidurJam'])} jam")
        if malam.get("hrv") is not None:
            s += (f" dengan variasi detak jantung (HRV) "
                  f"{_fmt(malam['hrv'], 0)}.")
        else:
            s += "."
        kalimat.append(s)
    esok = fakta.get("esokHari")
    if esok and esok.get("detakIstirahat") is not None:
        s = (f"Keesokan harinya detak jantung istirahatmu "
             f"{esok['detakIstirahat']}")
        if esok.get("bbTertinggi") is not None:
            s += f" dan Body Battery tertinggi {esok['bbTertinggi']}."
        else:
            s += "."
        kalimat.append(s)
    # Narasi memuat maks 2 kutipan pola (yang paling khusus:
    # pola jenis olahraga ini dulu, lalu pola hari berat umum);
    # daftar lengkap tetap ada di field polaRujukan entri.
    by_id = {r["id"]: r for r in rujukan}
    prioritas = [pid for pid in ("P3d", "P3e", "P3f", "P3a",
                                 "P3b", "P3c") if pid in by_id]
    for pid in prioritas[:2]:
        kalimat.append(by_id[pid]["kutipan"])
    return " ".join(kalimat)


# ------------------------------------------------- adopsi D108-G

def _langkah_pergeseran(conn):
    """Pemindaian titik perubahan (ruptures) sebagai langkah
    siklus resmi. Gagal-lunak mutlak: pengecualian apa pun
    menjadi status tidak tersedia + alasan, bukan kegagalan
    siklus."""
    try:
        import titik_perubahan as _tp
        return _tp.pindai(conn)
    except Exception as e:
        return {"tersedia": False,
                "alasan": f"pemindai titik perubahan gagal: {e}",
                "temuan": [], "kandidatDitahan": []}


def _langkah_gerbang_pola(conn):
    """Gerbang statistik pingouin atas pola penghubung kejadian
    sebagai langkah siklus resmi: menerbitkan blok gerbangPola
    lengkap dengan putusan penegakan keras D109-G (mode +
    ringkasanSiklus + statusAkhir per pola). Penegakannya
    sendiri berjalan di penghubung_kejadian.compute_block.
    Gagal-lunak seperti langkah pergeseran."""
    try:
        import periksa_pola as _pp
        return _pp.gerbang_penghubung(conn)
    except Exception as e:
        return {"tersedia": False,
                "alasan": f"pemeriksa pola gagal: {e}",
                "pola": []}


def _peristiwa_pergeseran(pergeseran):
    """Temuan titik perubahan -> peristiwa jenis ke-8
    'pergeseran-pola' (taksonomi D90-G diperluas D108-G).
    Kunci stabil dari isi data: seri + tanggal titik."""
    out = []
    for t in pergeseran.get("temuan") or []:
        out.append({
            "kunci": f"pergeseran:{t['seri']}:{t['tanggalTitik']}",
            "jenis": "pergeseran-pola",
            "tanggal": t["segmenBaruMulai"],
            "fakta": {
                "seri": t["seri"], "labelSeri": t["labelSeri"],
                "tanggalTitik": t["tanggalTitik"],
                "nilaiTengahSebelum": t["nilaiTengahSebelum"],
                "nilaiTengahSesudah": t["nilaiTengahSesudah"],
                "satuan": t["satuan"],
                "konfigurasiPendukung": t["konfigurasiPendukung"],
                "status": t["status"]}})
    return out


# ------------------------------------------------------------ blok

def compute_block(conn, snap, cfg):
    """Blok snapshot `analisisPascaOlahraga` (D92-G): analisis per
    aktivitas + ringkasan peristiwa taksonomi + penanda analisis.
    Fungsi murni dari (history.db, snapshot run ini, config) —
    deterministik; TIDAK membaca/menulis berkas penanda (penanda
    di blok dihitung dari isi data saat ini)."""
    cfg = cfg or {}
    pribadi = cfg.get("pribadi") or {}
    hr_maks = float(pribadi.get("hrMaks") or 195)
    hr_outlier = float(pribadi.get("hrOutlierBatas") or 200)

    daily = _muat_harian(conn)
    acts = _muat_aktivitas(conn, snap)
    details = (snap or {}).get("activityDetails") or {}
    # Usulan 081 (D94-G): seri rincian PERSISTEN dari tabel
    # activity_series menjadi cadangan untuk aktivitas yang
    # sudah tidak ada di blok activityDetails snapshot run ini
    # (blok itu hanya memuat aktivitas terbaru yang diambil
    # build). Seri snapshot selalu menang bila ada — cadangan
    # hanya mengisi yang kosong, tidak menimpa yang segar.
    try:
        import history_store as _hs
        seri_simpan = _hs.muat_activity_series(conn)
    except Exception:
        seri_simpan = {}
    pola_terbit = {p.get("id"): p.get("kutipan")
                   for p in ((snap or {}).get("penghubungKejadian")
                             or {}).get("pola") or []}

    # Beban semua aktivitas + total menit olahraga per tanggal.
    beban_per = {}
    total_menit = {}
    for a in acts:
        b = _beban_aktivitas(a, hr_maks, hr_outlier)
        beban_per[a.get("id")] = b
        tgl = str(a.get("start_local") or "")[:10]
        if a.get("duration_seconds"):
            total_menit[tgl] = total_menit.get(tgl, 0.0) \
                + a["duration_seconds"] / 60.0
    semua_beban = [b for b in beban_per.values() if b is not None]

    per_aktivitas = {}
    hitung_status = {"lengkap": 0, "sebagian": 0, "belumCukup": 0}
    for i, a in enumerate(acts):
        sebelumnya = [x for x in acts[:i]
                      if x.get("type") == a.get("type")]
        beban_sejenis = [beban_per[x.get("id")] for x in sebelumnya
                         if beban_per.get(x.get("id")) is not None]
        tgl = str(a.get("start_local") or "")[:10]
        detail = details.get(str(a.get("id")))
        if not (isinstance(detail, dict) and detail.get("series")) \
                and str(a.get("id")) in seri_simpan:
            detail = {"series": seri_simpan[str(a.get("id"))]}
        entri = _analisis_satu(
            a, semua_beban, beban_sejenis, sebelumnya, daily,
            detail, cfg, hr_maks, hr_outlier,
            pola_terbit, total_menit.get(tgl))
        per_aktivitas[str(a.get("id"))] = entri
        hitung_status[entri["status"]] += 1

    peristiwa = deteksi_peristiwa(conn, snap, daily,
                                   cfg.get("baseline"))
    # Adopsi D108-G: langkah siklus resmi sesudah deteksi
    # peristiwa — pemindaian titik perubahan (temuan kokohnya
    # menjadi peristiwa pergeseran-pola) dan gerbang statistik
    # atas pola penghubung kejadian. Keduanya gagal-lunak.
    pergeseran = _langkah_pergeseran(conn)
    peristiwa.extend(_peristiwa_pergeseran(pergeseran))
    peristiwa.sort(key=lambda e: (e["jenis"],
                                  str(e["tanggal"] or ""),
                                  e["kunci"]))
    gerbang_pola = _langkah_gerbang_pola(conn)
    per_jenis = {}
    for e in peristiwa:
        slot = per_jenis.setdefault(
            e["jenis"], {"jumlah": 0, "terbaru": []})
        slot["jumlah"] += 1
        slot["terbaru"].append({"kunci": e["kunci"],
                                "tanggal": e["tanggal"],
                                "fakta": e["fakta"]})
    for slot in per_jenis.values():
        slot["terbaru"] = slot["terbaru"][-3:]

    penanda = {
        "versi": 1, "asOf": (snap or {}).get("asOf"),
        "aktivitasIds": sorted(a.get("id") for a in acts
                               if a.get("id") is not None),
        "hariTerpindaiSampai": max(daily) if daily else None,
        "peristiwaKunci": sorted(e["kunci"] for e in peristiwa),
    }

    return {
        "versi": 1,
        "sumber": ("Dihitung kode dari data Garmin user sendiri "
                   "di history.db, rincian aktivitas snapshot run "
                   "yang sama, dan seri rincian tersimpan di basis "
                   "data (usulan 081, D94-G)."),
        "mekanisme": ("deterministik-templat: fakta dihitung kode, "
                      "narasi disusun dari templat berbasis fakta "
                      "itu; tidak ada panggilan model bahasa live "
                      "di pipeline."),
        "aturanPakai": (
            "Fakta malam berikut & esok hari adalah fakta satu "
            "kasus, bukan pola dan bukan sebab-akibat. Klaim pola "
            "antarhari hanya boleh mengutip polaRujukan apa "
            "adanya (kata wajib + jumlah pasangan + contoh "
            "tanggal dari blok penghubungKejadian). Tanpa "
            "diagnosis medis dan tanpa angka di luar fakta."),
        "penanda": penanda,
        "ringkasan": {
            "jumlahAktivitas": len(per_aktivitas),
            "lengkap": hitung_status["lengkap"],
            "sebagian": hitung_status["sebagian"],
            "belumCukup": hitung_status["belumCukup"]},
        "perAktivitas": per_aktivitas,
        "peristiwa": {
            "jumlahTotal": len(peristiwa),
            "perJenis": per_jenis,
            "catatanKejujuran": (
                "Peristiwa yang terjadi di luar sinkron (misalnya "
                "jurnal atau catatan lab yang disimpan di Space) "
                "dianalisis pada siklus berikutnya yang tersedia "
                "— sinkron manual berikutnya atau saat tim "
                "berjalan — bukan seketika, karena salinan ini "
                "tanpa cron dan tanpa runtime agen live.")},
        "pergeseranPola": pergeseran,
        "gerbangPola": gerbang_pola,
    }


def compute_block_db(db_path, snap, cfg):
    """compute_block dari path berkas — koneksi HANYA-BACA."""
    uri = "file:" + str(db_path) + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    # WP-6: cadangan seri aktivitas kini di series.db.
    try:
        import series_store as _ss
        _ss.attach_series(conn, db_path, read_only=True)
    except Exception:
        pass
    try:
        return compute_block(conn, snap, cfg)
    finally:
        conn.close()
