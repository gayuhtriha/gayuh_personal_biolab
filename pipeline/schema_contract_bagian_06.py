# Bagian 06 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_validate_snapshot_05(payload, out):

    # --- Gelombang 1 Graph (D58-G..D62-G): blok fiturGelombang1 —
    # validasi ADITIF-OPSIONAL: hanya bila blok ada (snapshot lama
    # tanpa blok tetap sah; schemaVersion tetap 7). Bila ada, kelima
    # sub-blok wajib objek, label F01 persis, dan label F04 wajib
    # memuat frasa kunci transparansinya.
    if "fiturGelombang1" in payload:
        g1 = _req(out, payload, "fiturGelombang1", "snapshot", "dict")
        if g1 is not None:
            p = "snapshot.fiturGelombang1"
            subs = {}
            for sk in ("f01DeviasiMultiSinyal", "f02KeteraturanTidur",
                       "f03HutangTidurPeluruhan",
                       "f04TransparansiBodyBattery", "f05PanelMingguan"):
                subs[sk] = _req(out, g1, sk, p, "dict")
            f01 = subs.get("f01DeviasiMultiSinyal")
            if f01 is not None:
                lab = _req(out, f01, "label", f"{p}.f01DeviasiMultiSinyal",
                           "str")
                if lab is not None and lab != "Deviasi dari kebiasaan Anda":
                    out.append(
                        f"{p}.f01DeviasiMultiSinyal.label: {lab!r}, "
                        "seharusnya persis 'Deviasi dari kebiasaan Anda' "
                        "(D59-G)")
            f04 = subs.get("f04TransparansiBodyBattery")
            if f04 is not None:
                bb = f04.get("bodyBattery")
                if not isinstance(bb, dict) or not isinstance(
                        bb.get("label"), str) or (
                        "formula tidak dipublikasikan" not in bb["label"]
                        or "belum tervalidasi peer-review"
                        not in bb["label"]):
                    out.append(
                        f"{p}.f04TransparansiBodyBattery.bodyBattery."
                        "label: wajib memuat frasa transparansi P12 "
                        "(D62-G)")
                st = f04.get("stres")
                if not isinstance(st, dict) or not isinstance(
                        st.get("label"), str) or (
                        "bukan ukuran stres psikologis yang dirasakan"
                        not in st["label"]):
                    out.append(
                        f"{p}.f04TransparansiBodyBattery.stres.label: "
                        "wajib memuat frasa penafsiran P13 (D62-G)")

    # --- Gelombang 2 Graph (D63-G..D66-G): blok wawasanAtAGlance —
    # validasi ADITIF-OPSIONAL: hanya bila blok ada (snapshot lama
    # tanpa blok tetap sah; schemaVersion tetap 7). Bila ada: item
    # wajib daftar objek berbentuk lengkap, tingkat hanya
    # baik/perhatian/prioritas/sedang dipantau (tingkat tengah
    # ditambahkan Gelombang 4, D78-G), jumlah tampil <= maksTampil dan
    # <= 5, label skenario persis bila item skenario ada, dan
    # dilarang ada kata terlarang A7 pada judul/ringkasan/saran.
    if "wawasanAtAGlance" in payload:
        w2 = _req(out, payload, "wawasanAtAGlance", "snapshot",
                  "dict")
        if w2 is not None:
            p = "snapshot.wawasanAtAGlance"
            items = _req(out, w2, "item", p, "list")
            maks = w2.get("maksTampil")
            if not isinstance(maks, int) or maks != 5:
                out.append(
                    f"{p}.maksTampil: {maks!r}, seharusnya 5 "
                    "(D64-G)")
            terlarang = ("diagnosis", "penyakit", "gangguan tidur",
                         "depresi", "kecemasan", "infeksi",
                         "cedera", "abnormal", "defisiensi",
                         "berbahaya", "harus diobati", "prediksi",
                         "ramalan pasti", "akan menjadi")
            if items is not None:
                n_tampil = 0
                for i, it in enumerate(items):
                    ip = f"{p}.item[{i}]"
                    if not isinstance(it, dict):
                        out.append(f"{ip}: wajib dict")
                        continue
                    for k in ("id", "kategori", "judul",
                              "ringkasan", "tingkat", "dasar",
                              "angkaKunci", "saran", "tampil"):
                        if k not in it:
                            out.append(f"{ip}.{k}: hilang (D64-G)")
                    if it.get("tingkat") not in (
                            "baik", "perhatian", "prioritas",
                            "sedang dipantau"):
                        out.append(
                            f"{ip}.tingkat: {it.get('tingkat')!r} "
                            "tidak dikenal (D64-G)")
                    if it.get("tampil") is True:
                        n_tampil += 1
                    teks = " ".join(
                        str(it.get(k) or "") for k in
                        ("judul", "ringkasan", "saran"))
                    # Disclaimer anti-klaim resmi F01 (D59-G)
                    # dikecualikan: menyebut kata dalam negasi.
                    teks = teks.replace(
                        "Penanda ini menunjukkan deviasi dari "
                        "kebiasaan personal Anda. Ini bukan risiko "
                        "penyakit, bukan probabilitas infeksi, dan "
                        "bukan diagnosis.", "").lower()
                    for kata in terlarang:
                        if kata in teks:
                            out.append(
                                f"{ip}: kata terlarang A7 {kata!r} "
                                "pada teks wawasan (D66-G)")
                            break
                    if it.get("kategori") == "skenario" and \
                            it.get("label") != ("Skenario hitungan, "
                                                "bukan ramalan"):
                        out.append(
                            f"{ip}.label: item skenario wajib "
                            "berlabel persis 'Skenario hitungan, "
                            "bukan ramalan' (D65-G)")
                if isinstance(maks, int) and n_tampil > maks:
                    out.append(
                        f"{p}: item tampil {n_tampil} melebihi "
                        f"maksTampil {maks} (D64-G)")

    # --- Gelombang 5 Graph (D86-G): blok penghubungKejadian —
    # validasi ADITIF-OPSIONAL: hanya bila blok ada (snapshot
    # lama tanpa blok tetap sah; schemaVersion tetap 7). Bila
    # ada: hitungan konsisten (terbit + ditahan = diuji), kata
    # wajib persis, dan SETIAP pola terbit memenuhi ambang
    # bukti (pasangan >= 20, per kelompok >= 8, |kekuatan| >=
    # 0,30) serta membawa kutipan berkata wajib + contoh
    # tanggal. Pola di bawah ambang yang lolos ke blok =
    # pelanggaran kontrak.
    if "penghubungKejadian" in payload:
        pk = _req(out, payload, "penghubungKejadian", "snapshot",
                  "dict")
        if pk is not None:
            p = "snapshot.penghubungKejadian"
            _req(out, pk, "versi", p, "int")
            _req(out, pk, "aturanPakai", p, "str")
            kw = _req(out, pk, "kataWajib", p, "str")
            if kw is not None and kw != "pola yang berulang di datamu":
                out.append(
                    f"{p}.kataWajib: {kw!r}, seharusnya persis "
                    "'pola yang berulang di datamu' (D86-G)")
            amb = _req(out, pk, "ambang", p, "dict")
            if amb is not None:
                _req(out, amb, "minPasangan", f"{p}.ambang", "int")
                _req(out, amb, "minPerKelompok", f"{p}.ambang", "int")
                _req(out, amb, "minKekuatan", f"{p}.ambang", "num")
            n_uji = pk.get("jumlahDiuji")
            n_terbit = pk.get("jumlahTerbit")
            n_tahan = pk.get("jumlahDitahan")
            pola = _req(out, pk, "pola", p, "list")
            if isinstance(n_uji, int) and isinstance(n_terbit, int) \
                    and isinstance(n_tahan, int) \
                    and n_terbit + n_tahan != n_uji:
                out.append(
                    f"{p}: jumlahTerbit + jumlahDitahan "
                    f"({n_terbit}+{n_tahan}) != jumlahDiuji "
                    f"({n_uji}) (D86-G)")
            if pola is not None:
                if isinstance(n_terbit, int) \
                        and len(pola) != n_terbit:
                    out.append(
                        f"{p}.pola: {len(pola)} entri != "
                        f"jumlahTerbit {n_terbit} (D86-G)")
                for i, pol in enumerate(pola):
                    ip = f"{p}.pola[{i}]"
                    if not isinstance(pol, dict):
                        out.append(f"{ip}: wajib dict")
                        continue
                    for k in ("id", "kalimat", "kutipan",
                              "kekuatan", "jumlahPasangan",
                              "kelompokA", "kelompokB",
                              "selisihNilaiTengah", "satuanHasil",
                              "contohTanggal"):
                        if k not in pol:
                            out.append(f"{ip}.{k}: hilang (D86-G)")
                    kut = pol.get("kutipan")
                    if isinstance(kut, str) and \
                            "pola yang berulang di datamu" not in kut:
                        out.append(
                            f"{ip}.kutipan: wajib memuat kata "
                            "wajib 'pola yang berulang di datamu' "
                            "(D86-G)")
                    kek = pol.get("kekuatan")
                    if isinstance(kek, (int, float)) \
                            and abs(kek) < 0.30:
                        out.append(
                            f"{ip}.kekuatan: {kek} di bawah "
                            "ambang 0,30 tetapi terbit (D86-G)")
                    n_pas = pol.get("jumlahPasangan")
                    if isinstance(n_pas, int) and n_pas < 20:
                        out.append(
                            f"{ip}.jumlahPasangan: {n_pas} di "
                            "bawah ambang 20 tetapi terbit "
                            "(D86-G)")
                    for gk in ("kelompokA", "kelompokB"):
                        g = pol.get(gk)
                        if isinstance(g, dict) \
                                and isinstance(g.get("jumlah"), int) \
                                and g["jumlah"] < 8:
                            out.append(
                                f"{ip}.{gk}.jumlah: {g['jumlah']} "
                                "di bawah ambang 8 tetapi terbit "
                                "(D86-G)")
                    ct = pol.get("contohTanggal")
                    if isinstance(ct, list) and not ct:
                        out.append(
                            f"{ip}.contohTanggal: kosong — pola "
                            "terbit wajib membawa contoh tanggal "
                            "(D86-G)")

    # --- D138-G: blok polaWawasan (keluarga W) — validasi
    # ADITIF-OPSIONAL, lihat _validasi_pola_wawasan.
    _validasi_pola_wawasan(out, payload)

    # --- D141-G: blok pitaHrv (SI-13) — validasi
    # ADITIF-OPSIONAL, lihat _validasi_pita_hrv.
    _validasi_pita_hrv(out, payload)

    # --- D142-G: blok hrMalam (SI-26) + kerataanMinggu
    # (SI-27) — validasi ADITIF-OPSIONAL.
    _validasi_hr_malam(out, payload)
    _validasi_kerataan_minggu(out, payload)

    # --- Gelombang 5 Graph (D85-G): blok meta konteksChat —
    # validasi ADITIF-OPSIONAL: hanya bila blok ada. Bila ada:
    # perkiraanToken wajib di bawah anggaranToken (anggaran
    # konteks chat ditegakkan juga di kontrak, bukan hanya tes).
    if "konteksChat" in payload:
        kc = _req(out, payload, "konteksChat", "snapshot", "dict")
        if kc is not None:
            p = "snapshot.konteksChat"
            _req(out, kc, "berkas", p, "str")
            est = _req(out, kc, "perkiraanToken", p, "int")
            ang = _req(out, kc, "anggaranToken", p, "int")
            _req(out, kc, "ukuranByte", p, "int")
            if isinstance(est, int) and isinstance(ang, int) \
                    and est >= ang:
                out.append(
                    f"{p}.perkiraanToken: {est} >= anggaran "
                    f"{ang} — konteks chat melewati anggaran "
                    "token (D85-G)")


def _bantuan_validate_snapshot_06(payload, out, tests_results, ver):

    # --- Agen ke-10 Graph (D92-G): blok analisisPascaOlahraga —
    # validasi ADITIF-OPSIONAL: hanya bila blok ada (snapshot
    # lama tanpa blok tetap sah; schemaVersion tetap 7). Bila
    # ada: ringkasan konsisten dengan isi per aktivitas, status
    # wajib salah satu dari tiga nilai sah, penanda konsisten
    # (daftar aktivitas penanda == kunci perAktivitas; kunci
    # peristiwa penanda == gabungan kunci per jenis), dan
    # narasi tidak boleh memuat kata terlarang medis maupun
    # bahasa sebab-akibat (aturan narasi SPEC analisis).
    if "analisisPascaOlahraga" in payload:
        apo = _req(out, payload, "analisisPascaOlahraga",
                   "snapshot", "dict")
        if apo is not None:
            p = "snapshot.analisisPascaOlahraga"
            _req(out, apo, "versi", p, "int")
            _req(out, apo, "mekanisme", p, "str")
            _req(out, apo, "aturanPakai", p, "str")
            ring = _req(out, apo, "ringkasan", p, "dict")
            per = _req(out, apo, "perAktivitas", p, "dict")
            pen = _req(out, apo, "penanda", p, "dict")
            if isinstance(per, dict):
                hitung = {"lengkap": 0, "sebagian": 0,
                          "belumCukup": 0}
                for k, e in per.items():
                    ip = f"{p}.perAktivitas.{k}"
                    if not isinstance(e, dict):
                        out.append(f"{ip}: wajib dict")
                        continue
                    st = e.get("status")
                    if st not in hitung:
                        out.append(
                            f"{ip}.status: {st!r} bukan salah "
                            "satu dari lengkap/sebagian/belumCukup "
                            "(D92-G)")
                    else:
                        hitung[st] += 1
                    for kk in ("id", "nama", "jenis", "tanggal",
                               "status", "alasanStatus", "fakta",
                               "polaRujukan", "narasi"):
                        if kk not in e:
                            out.append(f"{ip}.{kk}: hilang (D92-G)")
                    nar = e.get("narasi")
                    if isinstance(nar, str):
                        rendah = nar.lower()
                        for kata in ("diagnosis", "diagnosa",
                                     "penyakit", "mengobati",
                                     "pengobatan", "terapi",
                                     "gejala", "komplikasi",
                                     "klinis", "menyebabkan",
                                     "mengakibatkan"):
                            if kata in rendah:
                                out.append(
                                    f"{ip}.narasi: memuat kata "
                                    f"terlarang {kata!r} (D92-G)")
                if isinstance(ring, dict):
                    if ring.get("jumlahAktivitas") != len(per):
                        out.append(
                            f"{p}.ringkasan.jumlahAktivitas: "
                            f"{ring.get('jumlahAktivitas')} != "
                            f"{len(per)} entri perAktivitas "
                            "(D92-G)")
                    for st, n in hitung.items():
                        if ring.get(st) != n:
                            out.append(
                                f"{p}.ringkasan.{st}: "
                                f"{ring.get(st)} != hitungan isi "
                                f"{n} (D92-G)")
                if isinstance(pen, dict):
                    ids_pen = sorted(
                        str(x) for x in pen.get("aktivitasIds")
                        or [])
                    if ids_pen != sorted(per.keys()):
                        out.append(
                            f"{p}.penanda.aktivitasIds: tidak "
                            "sama dengan kunci perAktivitas "
                            "(D92-G)")
            peris = _req(out, apo, "peristiwa", p, "dict")
            if isinstance(peris, dict):
                pj = peris.get("perJenis") or {}
                kunci_isi = []
                n_total = 0
                for jenis, slot in pj.items():
                    if isinstance(slot, dict):
                        n_total += slot.get("jumlah") or 0
                        for t in slot.get("terbaru") or []:
                            if isinstance(t, dict) \
                                    and t.get("kunci"):
                                kunci_isi.append(t["kunci"])
                if isinstance(peris.get("jumlahTotal"), int) \
                        and peris["jumlahTotal"] != n_total:
                    out.append(
                        f"{p}.peristiwa.jumlahTotal: "
                        f"{peris['jumlahTotal']} != jumlah per "
                        f"jenis {n_total} (D92-G)")
                if isinstance(pen, dict):
                    kunci_pen = set(
                        str(x) for x in pen.get("peristiwaKunci")
                        or [])
                    hilang = [k for k in kunci_isi
                              if k not in kunci_pen]
                    if hilang:
                        out.append(
                            f"{p}.penanda.peristiwaKunci: kunci "
                            f"terbaru {hilang} tidak ada di "
                            "penanda (D92-G)")

    # --- Gelombang Cuaca Graph: blok kartuHarian — validasi
    # ADITIF-OPSIONAL: hanya bila blok ada (snapshot lama tanpa
    # blok tetap sah; schemaVersion tetap 7). Bila ada: pagi
    # maks 3 baris, setiap baris wajib labelSumber persis salah
    # satu dari dua label sah + alasanSatuKalimat + angkaKunci,
    # teks pagi/sore tidak boleh memuat kata vonis terlarang
    # kartu (ranah terlarang riset Bagian 2.4), sore maks 1
    # item (satu objek item, bukan daftar), dan konteksCuaca
    # wajib berstatus sah + memuat atribusi Open-Meteo; pola
    # berstatus pola-personal wajib memuat kata wajib + n +
    # contoh tanggal.
    if "kartuHarian" in payload:
        kh = _req(out, payload, "kartuHarian", "snapshot", "dict")
        if kh is not None:
            p = "snapshot.kartuHarian"
            _req(out, kh, "tanggal", p, "str", allow_none=True)
            terlarang_kartu = (
                "tidak aman menyetir", "aman menyetir",
                "tidak aman berkendara", "aman berkendara",
                "kamu depresi", "kamu cemas", "diagnosis",
                "diagnosa", "melatonin", "akan cedera",
                "akan sakit", "pasti celaka", "pasti kecelakaan")
            pagi = _req(out, kh, "pagi", p, "list")
            if pagi is not None:
                if len(pagi) > 3:
                    out.append(
                        f"{p}.pagi: {len(pagi)} baris, seharusnya "
                        "maks 3 (aturan kartu harian)")
                for i, b in enumerate(pagi):
                    bp = f"{p}.pagi[{i}]"
                    if not isinstance(b, dict):
                        out.append(f"{bp}: wajib dict")
                        continue
                    for k in ("id", "teks", "labelSumber",
                              "alasanSatuKalimat", "angkaKunci"):
                        if k not in b:
                            out.append(f"{bp}.{k}: hilang "
                                       "(kartu harian)")
                    if b.get("labelSumber") not in (
                            "dari datamu",
                            "berlaku umum dari literatur"):
                        out.append(
                            f"{bp}.labelSumber: "
                            f"{b.get('labelSumber')!r} tidak sah "
                            "(wajib 'dari datamu' atau 'berlaku "
                            "umum dari literatur')")
                    teks_b = str(b.get("teks") or "").lower()
                    for kata in terlarang_kartu:
                        if kata in teks_b:
                            out.append(
                                f"{bp}.teks: memuat kata vonis "
                                f"terlarang {kata!r} (ranah "
                                "terlarang kartu harian)")
                            break
            sore = _req(out, kh, "sore", p, "dict")
            if sore is not None:
                # Sore = SATU item (bukan daftar): maks 1 item
                # ditegakkan bentuk objek tunggal ini.
                if sore.get("tersedia"):
                    for k in ("id", "teks", "labelSumber",
                              "targetTidurJam", "jamKopiTerakhir",
                              "angkaKunci"):
                        if k not in sore:
                            out.append(f"{p}.sore.{k}: hilang "
                                       "(kartu harian)")
                    if sore.get("labelSumber") != \
                            "berlaku umum dari literatur":
                        out.append(
                            f"{p}.sore.labelSumber: wajib "
                            "'berlaku umum dari literatur'")
                    teks_s = str(sore.get("teks") or "").lower()
                    for kata in terlarang_kartu:
                        if kata in teks_s:
                            out.append(
                                f"{p}.sore.teks: memuat kata "
                                f"vonis terlarang {kata!r}")
                            break
            kc = _req(out, kh, "konteksCuaca", p, "dict")
            if kc is not None:
                kp = f"{p}.konteksCuaca"
                st = _req(out, kc, "status", kp, "str")
                if st is not None and st not in (
                        "pola-personal", "konteks-literatur",
                        "tidak-tersedia"):
                    out.append(f"{kp}.status: '{st}' tidak dikenal")
                atr = _req(out, kc, "atribusi", kp, "str")
                if atr is not None and "Open-Meteo" not in atr:
                    out.append(
                        f"{kp}.atribusi: wajib memuat atribusi "
                        "Open-Meteo")
                if st == "pola-personal":
                    pola = _req(out, kc, "pola", kp, "list")
                    if pola is not None:
                        if not pola:
                            out.append(
                                f"{kp}.pola: kosong tetapi status "
                                "pola-personal")
                        for i, pol in enumerate(pola):
                            pp = f"{kp}.pola[{i}]"
                            if not isinstance(pol, dict):
                                out.append(f"{pp}: wajib dict")
                                continue
                            teks_pol = str(pol.get("teks") or "")
                            if "pola yang berulang di datamu" \
                                    not in teks_pol:
                                out.append(
                                    f"{pp}.teks: wajib memuat "
                                    "kata wajib 'pola yang "
                                    "berulang di datamu'")
                            if not isinstance(pol.get("n"), int) \
                                    or pol["n"] < 20:
                                out.append(
                                    f"{pp}.n: wajib int >= 20 "
                                    "untuk pola terbit")
                            if not pol.get("contohTanggal"):
                                out.append(
                                    f"{pp}.contohTanggal: wajib "
                                    "ada untuk pola terbit")

    # --- aturan tipe checks (kedua mode; insiden sync #31) ---
    # D143-G: blok ramping {syncLog} tidak membawa results —
    # hasil tes run ini dinilai lewat parameter tests_results
    # (sumbernya berkas pendamping tests_payload.json), dan blok
    # warisan penuh tetap diperiksa bila hadir.
    pt = payload.get("pipelineTests")
    if isinstance(pt, dict):
        _check_type_violations(out, pt.get("results"), "pipelineTests")
    if tests_results is not None:
        _check_type_violations(out, tests_results, "hasil run ini")

    # --- WP-3 (D172-G): schemaVersion 8 — daftar-izin ketat
    # (strict allowlist) + skema lengkap 16 blok. Kunci tingkat
    # atas di luar ALLOWED_TOP_LEVEL_KEYS (62 kunci: 53 lama +
    # 7 blok plugin masa depan + `perangkat` D184-G +
    # `petaPanasDetakJam` D189-G) DITOLAK.
    # Versi < 8 tidak dikenai aturan ini (transisi snapshot lama
    # di disk, D31).
    if ver >= 8:
        for kunci in payload:
            if kunci not in ALLOWED_TOP_LEVEL_KEYS:
                out.append(
                    f"snapshot.{kunci}: kunci tingkat atas tidak "
                    "terdaftar di ALLOWED_TOP_LEVEL_KEYS "
                    "(daftar-izin ketat, D172-G/D184-G) — ditolak")
        _validasi_blok_v8(out, payload)
