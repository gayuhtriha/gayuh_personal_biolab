# Bagian 04 dari modul cek_angka - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade cek_angka.py ke dalam ruang nama modul
# cek_angka, persis seperti sebelum penguraian. Jangan diimpor langsung.


def periksa_jawaban(teks, snap, hasil_lapis3=None,
                    indeks_tambahan=None):
    """Periksa teks jawaban terhadap snapshot. Lihat docstring
    modul untuk kontrak lengkap. Murni & deterministik."""
    teks = str(teks or "")
    if len(teks) > MAKS_KARAKTER:
        # Batas kerja pemeriksa (rancangan Bagian 4.3): hanya
        # MAKS_KARAKTER pertama yang diperiksa; sisanya lolos
        # apa adanya dan DITANDAI, bukan disembunyikan.
        inti = periksa_jawaban(teks[:MAKS_KARAKTER], snap,
                               hasil_lapis3, indeks_tambahan)
        inti["teksFinal"] = inti["teksFinal"] + teks[MAKS_KARAKTER:]
        inti["dibatasi"] = True
        return inti
    idx = bangun_indeks(snap)
    for k, v in (indeks_tambahan or {}).items():
        idx.setdefault(k, v)
    tanggal_acuan = _tanggal_dari_asof(
        snap.get("generatedForDate") or snap.get("asOf"))
    hr_kosong = not ((snap.get("healthRecords") or {})
                     .get("records"))

    vonis = []
    potongan_kalimat = []  # (teks_kalimat, daftar_aksi)
    kalimat_arah_blokir = {}  # SI-34: ordinal kalimat -> teks
    kalimat_sitasi_blokir = {}  # SI-49: ordinal kalimat -> teks
    total_angka = 0
    for kalimat in POLA_PISAH_KALIMAT.split(teks):
        if not kalimat:
            continue
        rentang_tgl = _rentang_tanggal(kalimat)
        # Klausa beserta posisi relatifnya di kalimat.
        klausa_list = []
        awal = 0
        for m in POLA_PISAH_KLAUSA.finditer(kalimat):
            klausa_list.append((awal, kalimat[awal:m.start()],
                                kalimat[m.start():m.end()]))
            awal = m.end()
        klausa_list.append((awal, kalimat[awal:], ""))
        aksi_kalimat = []  # (indeks_klausa, jenis, data)
        for ik, (_pos, isi_k, _sep) in enumerate(klausa_list):
            kunci, _info = _resolusi_kunci(isi_k, kalimat,
                                           tanggal_acuan)
            for m in POLA_ANGKA.finditer(isi_k):
                if total_angka >= MAKS_ANGKA:
                    break
                # Lewati angka bagian tanggal & angka yang
                # menempel huruf (mis. 'P01', 'D48').
                if _di_dalam(_pos + m.start(), rentang_tgl):
                    continue
                if m.start() > 0 and isi_k[m.start() - 1].isalpha():
                    continue
                total_angka += 1
                token = m.group(0)
                nilai = _parse_angka_id(token)
                konteks = isi_k[:m.start()].lower()
                metrik = None
                kunci_terbaik = (-1, -1)
                for pola, nama in LEKSIKON:
                    for mm in re.finditer(pola, konteks):
                        kb = (mm.end(), len(mm.group(0)))
                        if kb > kunci_terbaik:
                            kunci_terbaik = kb
                            metrik = nama
                # SI-24 (D140-G): resolusi metrik pola W dua
                # arah. Frasa alami kutipan pola "dari 62
                # pasangan hari" menaruh kata kunci SESUDAH
                # angka — di luar jangkauan leksikon mundur.
                # Bila klausa/kalimat menyebut id pola W: angka
                # yang diikuti kata "pasangan" (sebelum angka
                # berikutnya) adalah pasangan_pola; angka
                # desimal tanpa metrik lain adalah kekuatan_pola.
                if POLA_ID_ANY.search(isi_k) \
                        or POLA_ID_ANY.search(kalimat):
                    sisa = isi_k[m.end():]
                    m_lain = POLA_ANGKA.search(sisa)
                    jendela_sesudah = (
                        sisa[:m_lain.start()] if m_lain else sisa)
                    if "pasangan" in jendela_sesudah.lower():
                        metrik = "pasangan_pola"
                    elif metrik is None and "," in token:
                        metrik = "kekuatan_pola"
                entri = {
                    "token": token, "nilai": nilai,
                    "metrik": metrik, "tanggal": None,
                    "vonis": None, "acuan": None, "asalBlok": None,
                    "tindakan": None, "catatan": "",
                    "klausa": isi_k.strip()[:160]}
                if metrik is None:
                    entri["vonis"] = "tak tertelusur"
                    entri["tindakan"] = "diabaikan"
                    entri["catatan"] = ("tidak ada kata kunci "
                                        "metrik di dekat angka; "
                                        "bukan klaim data yang "
                                        "dinilai")
                    vonis.append(entri)
                    continue
                if isinstance(kunci, str) \
                        and re.fullmatch(r"\d{4}-\d{2}-\d{2}", kunci):
                    entri["tanggal"] = kunci
                if metrik == "tidak_tersedia":
                    entri["vonis"] = "tak tertelusur"
                    entri["tindakan"] = "diblokir"
                    entri["catatan"] = ("metrik tidak diekspos "
                                        "Garmin (A7)")
                    aksi_kalimat.append((ik, "blokir",
                                         "Ukuran itu tidak "
                                         "tersedia dari data "
                                         "Garmin."))
                    vonis.append(entri)
                    continue
                if metrik.startswith("lab:"):
                    # Klaim lab tidak pernah mewarisi tanggal:
                    # dinilai terhadap healthRecords.
                    entri["tanggal"] = None
                    if hr_kosong:
                        entri["vonis"] = "tak tertelusur"
                        entri["asalBlok"] = "healthRecords"
                        entri["tindakan"] = "diblokir"
                        entri["catatan"] = ("healthRecords kosong "
                                            "-> angka lab wajib "
                                            "'belum tercatat' "
                                            "(A7)")
                        aksi_kalimat.append((ik, "blokir",
                                             "Nilai itu belum "
                                             "tercatat."))
                        vonis.append(entri)
                        continue
                    acuan = _lab_tercatat(snap, metrik)
                    if acuan is None:
                        entri["vonis"] = "tak tertelusur"
                        entri["asalBlok"] = "healthRecords"
                        entri["tindakan"] = "diblokir"
                        entri["catatan"] = ("parameter lab tidak "
                                            "ada di healthRecords")
                        aksi_kalimat.append((ik, "blokir",
                                             "Nilai itu belum "
                                             "tercatat."))
                        vonis.append(entri)
                        continue
                    entri["acuan"] = acuan
                    entri["asalBlok"] = "healthRecords"
                    tol = 0.5 * (10 ** (-_desimal_ditampilkan(token)))
                    if abs(nilai - acuan) <= tol:
                        entri["vonis"] = "cocok"
                        entri["tindakan"] = "tampil"
                    else:
                        # Angka lab tidak pernah dikoreksi
                        # diam-diam: klausa diblokir.
                        entri["vonis"] = "melenceng"
                        entri["tindakan"] = "diblokir"
                        entri["catatan"] = ("angka lab melenceng "
                                            "dari catatan; klausa "
                                            "diblokir, bukan "
                                            "dikoreksi")
                        aksi_kalimat.append((ik, "blokir",
                                             "Nilai itu belum "
                                             "tercatat."))
                    vonis.append(entri)
                    continue
                kunci_bukti = kunci
                if metrik in ("kekuatan_pola", "pasangan_pola"):
                    # SI-24 (D140-G): klaim pola W dinilai
                    # terhadap indeks pola id yang disebut di
                    # klausa/kalimat. Tanpa id pola W, klaim
                    # korelasi di luar cakupan indeks (mis. pola
                    # keluarga P) — diabaikan seperti perilaku
                    # pemeriksa sebelum SI-24.
                    m_w = POLA_ID_W.search(isi_k) \
                        or POLA_ID_W.search(kalimat) \
                        or POLA_ID_P.search(isi_k) \
                        or POLA_ID_P.search(kalimat)
                    if m_w is None:
                        entri["vonis"] = "tak tertelusur"
                        entri["tindakan"] = "diabaikan"
                        entri["catatan"] = (
                            "klaim korelasi/pasangan tanpa id "
                            "pola W/P; di luar indeks pola")
                        vonis.append(entri)
                        continue
                    kunci_bukti = f"pola:{m_w.group(1)}"
                bukti = idx.get((metrik, kunci_bukti)) \
                    if kunci_bukti else None
                if metrik == "kekuatan_pola" and \
                        token[:1] in ("-", "\u2212", "+"):
                    _bt = idx.get(("kekuatan_pola_tanda",
                                   kunci_bukti))
                    if _bt is not None:
                        bukti = _bt
                if bukti is None:
                    entri["vonis"] = "tak tertelusur"
                    entri["tindakan"] = "berlabel"
                    entri["catatan"] = ("metrik+tanggal tidak ada "
                                        "di indeks bukti")
                    aksi_kalimat.append((ik, "label", None))
                    vonis.append(entri)
                    continue
                acuan, asal = bukti
                entri["acuan"] = acuan
                entri["asalBlok"] = asal
                tol = 0.5 * (10 ** (-_desimal_ditampilkan(token)))
                if metrik == "tidur_jam":
                    tol += 0.01  # konversi detik -> jam
                selisih = abs(nilai - acuan)
                if selisih <= tol:
                    entri["vonis"] = "cocok"
                    entri["tindakan"] = "tampil"
                    entri["catatan"] = (f"selisih {selisih:g} <= "
                                        f"toleransi {tol:g}")
                else:
                    entri["vonis"] = "melenceng"
                    entri["catatan"] = (
                        f"selisih {selisih:g} > toleransi {tol:g}")
                    rendah = isi_k.lower()
                    if any(k in rendah for k in KATA_REKOR):
                        entri["tindakan"] = "diblokir"
                        entri["catatan"] += ("; klaim rekor tidak "
                                              "dikoreksi diam-diam")
                        aksi_kalimat.append((ik, "blokir",
                                             "Angka itu tidak "
                                             "dapat dipastikan "
                                             "dari data."))
                    else:
                        entri["tindakan"] = "dikoreksi"
                        des = _desimal_ditampilkan(token)
                        if float(acuan) == int(acuan) and des == 0:
                            ganti = _fmt_id(acuan, 0)
                        else:
                            ganti = _fmt_id(acuan, max(des, 1))
                        aksi_kalimat.append(
                            (ik, "koreksi", (m.start(), m.end(),
                                             ganti)))
                vonis.append(entri)
        # SI-34 (D150-G): nilai klaim arah pola W pada kalimat
        # ini; arah terbalik menahan SELURUH kalimat.
        arah_entri, arah_blokir = _periksa_arah_kalimat(
            kalimat, idx)
        vonis.extend(arah_entri)
        if arah_blokir:
            kalimat_arah_blokir[len(potongan_kalimat)] = \
                TEKS_ARAH_MELENCENG
        # WP-2 v4: arah keluarga P (penghubungKejadian).
        arah_p_entri, arah_p_blokir = _periksa_arah_p_kalimat(
            kalimat, idx)
        vonis.extend(arah_p_entri)
        if arah_p_blokir:
            kalimat_arah_blokir[len(potongan_kalimat)] = \
                TEKS_ARAH_MELENCENG
        tanda_entri, tanda_blokir = \
            _periksa_tanda_kata_kalimat(kalimat, idx)
        vonis.extend(tanda_entri)
        if tanda_blokir:
            kalimat_arah_blokir[len(potongan_kalimat)] = \
                TEKS_ARAH_MELENCENG
        # SI-49 (D154-G): nilai sitasi literatur kalimat ini;
        # sitasi gagal menahan SELURUH kalimat, sama seperti
        # arah terbalik.
        sitasi_entri, sitasi_blokir = _periksa_sitasi_kalimat(
            kalimat)
        vonis.extend(sitasi_entri)
        if sitasi_blokir:
            kalimat_sitasi_blokir[len(potongan_kalimat)] = \
                TEKS_SITASI_DITAHAN
        potongan_kalimat.append((kalimat, klausa_list, aksi_kalimat))

    # ---- Susun teksFinal dari aksi per klausa ----
    hasil_kalimat = []
    for i_kal, (kalimat, klausa_list, aksi_kalimat) in \
            enumerate(potongan_kalimat):
        if i_kal in kalimat_arah_blokir:
            # Kalimat ditahan gagal-tertutup (arah terbalik):
            # diganti pernyataan jujur, aksi klausa lain di
            # kalimat ini gugur bersamanya.
            hasil_kalimat.append(kalimat_arah_blokir[i_kal])
            continue
        if i_kal in kalimat_sitasi_blokir:
            # SI-49: kalimat ditahan gagal-tertutup (sitasi
            # tidak terverifikasi).
            hasil_kalimat.append(kalimat_sitasi_blokir[i_kal])
            continue
        blokir = {}
        label = set()
        koreksi = {}
        for ik, jenis, data in aksi_kalimat:
            if jenis == "blokir":
                blokir.setdefault(ik, data)
            elif jenis == "label":
                label.add(ik)
            elif jenis == "koreksi":
                koreksi.setdefault(ik, []).append(data)
        bagian = []
        for ik, (_pos, isi_k, sep) in enumerate(klausa_list):
            if ik in blokir:
                ganti = blokir[ik]
                if ik > 0 and ganti:
                    # Klausa pengganti di tengah kalimat: huruf
                    # kecil di awal agar kalimat tetap wajar.
                    ganti = ganti[0].lower() + ganti[1:]
                bagian.append(ganti)
                bagian.append(sep)
                continue
            isi = isi_k
            for (a, b, ganti) in sorted(koreksi.get(ik, []),
                                        reverse=True):
                isi = isi[:a] + ganti + isi[b:]
            if ik in label and "tidak dapat dipastikan dari data" \
                    not in isi:
                isi = isi.rstrip() + \
                    " (tidak dapat dipastikan dari data)"
            bagian.append(isi)
            bagian.append(sep)
        hasil_kalimat.append("".join(bagian))
    teks_final = " ".join(hasil_kalimat)

    # ---- Ringkasan & jejak ----
    dinilai = [v for v in vonis if v["tindakan"] != "diabaikan"]
    ringkasan = {
        "diperiksa": len(dinilai),
        "cocok": sum(1 for v in dinilai if v["vonis"] == "cocok"),
        "dikoreksi": sum(1 for v in dinilai
                         if v["tindakan"] == "dikoreksi"),
        "diblokir": sum(1 for v in dinilai
                        if v["tindakan"] == "diblokir"),
        "takTertelusur": sum(1 for v in dinilai
                             if v["vonis"] == "tak tertelusur"),
    }
    # SI-34 (D150-G): lapisan proposisi — setiap klaim yang
    # dinilai dicatat terstruktur (angka / perbandingan / arah,
    # beserta jendela resolusinya) agar pemanggil dan audit
    # dapat memeriksa klaim satu per satu, bukan hanya angka.
    proposisi = []
    for v in vonis:
        if v.get("jenisKlaim") == "arah":
            proposisi.append({
                "jenis": "arah", "pola": v.get("kunci"),
                "vonis": v["vonis"], "tindakan": v["tindakan"],
                "ringkas": v["catatan"]})
        elif v.get("jenisKlaim") == "sitasi":
            proposisi.append({
                "jenis": "sitasi", "pola": v.get("kunci"),
                "vonis": v["vonis"], "tindakan": v["tindakan"],
                "ringkas": v["catatan"]})
        elif v["tindakan"] != "diabaikan":
            rendah_k = (v.get("klausa") or "").lower()
            jenis_p = ("perbandingan"
                       if any(k in rendah_k
                              for k in KATA_PERBANDINGAN)
                       else "angka")
            proposisi.append({
                "jenis": jenis_p, "metrik": v["metrik"],
                "jendela": v["tanggal"], "token": v["token"],
                "vonis": v["vonis"], "tindakan": v["tindakan"]})
    ringkasan_proposisi = {
        "total": len(proposisi),
        "angka": sum(1 for p in proposisi
                     if p["jenis"] == "angka"),
        "perbandingan": sum(1 for p in proposisi
                            if p["jenis"] == "perbandingan"),
        "arah": sum(1 for p in proposisi
                    if p["jenis"] == "arah"),
        "arahCocok": sum(1 for p in proposisi
                         if p["jenis"] == "arah"
                         and p["vonis"] == "cocok"),
        "arahMelenceng": sum(1 for p in proposisi
                             if p["jenis"] == "arah"
                             and p["vonis"] == "melenceng"),
        "sitasi": sum(1 for p in proposisi
                      if p["jenis"] == "sitasi"),
        "sitasiCocok": sum(1 for p in proposisi
                           if p["jenis"] == "sitasi"
                           and p["vonis"] == "cocok"),
        "sitasiDitahan": sum(1 for p in proposisi
                             if p["jenis"] == "sitasi"
                             and p["tindakan"] == "diblokir"),
    }
    blok_terpakai = sorted({v["asalBlok"] for v in dinilai
                            if v["asalBlok"]})
    tanggal_terpakai = sorted({v["tanggal"] for v in dinilai
                               if v["tanggal"]})
    asof = snap.get("asOf")
    jejak = {
        "v": 1,
        "asOf": asof,
        "blok": blok_terpakai,
        "tanggal": tanggal_terpakai,
        "lapis3": hasil_lapis3,
        "cek": {"n": ringkasan["diperiksa"],
                "cocok": ringkasan["cocok"],
                "melenceng": sum(1 for v in dinilai
                                 if v["vonis"] == "melenceng"),
                "takTertelusur": ringkasan["takTertelusur"]},
        "guard": f"aiGuardrails@{asof}",
        "pemeriksa": VERSI_PEMERIKSA,
    }
    jejak_json = json.dumps(jejak, ensure_ascii=False,
                            separators=(",", ":"))
    # Baris manusiawi (terlipat di bawah jawaban).
    tgl_asof = _tanggal_dari_asof(asof)
    if tgl_asof:
        stempel = (f"{tgl_asof.day} "
                   f"{BULAN_SINGKAT[tgl_asof.month]} "
                   f"{tgl_asof.year}")
        jam = str(asof)[11:16].replace(":", ".") \
            if asof and len(str(asof)) >= 16 else ""
        stempel += f" pukul {jam} WIB" if jam else ""
    else:
        stempel = str(asof)
    potongan = [f"{ringkasan['cocok']} cocok"]
    if ringkasan["dikoreksi"]:
        potongan.append(f"{ringkasan['dikoreksi']} dikoreksi "
                        "ke data")
    if ringkasan["diblokir"]:
        potongan.append(f"{ringkasan['diblokir']} diblokir")
    n_label = sum(1 for v in dinilai if v["tindakan"] == "berlabel")
    if n_label:
        potongan.append(f"{n_label} tidak dapat dipastikan "
                        "dari data")
    lapis3_teks = ("Lapis 3 dipakai ("
                   f"{(hasil_lapis3 or {}).get('fungsi', '')})"
                   if hasil_lapis3 else "tanpa Lapis 3")
    jejak_baris = (
        f"Sumber: blok {' + '.join(blok_terpakai) or '-'} "
        f"(snapshot {stempel}) · {ringkasan['diperiksa']} angka "
        f"diperiksa: {', '.join(potongan)} · {lapis3_teks} · "
        "pagar: aiGuardrails versi snapshot.")
    return {
        "teksFinal": teks_final,
        "vonis": vonis,
        "ringkasan": ringkasan,
        "proposisi": proposisi,
        "ringkasanProposisi": ringkasan_proposisi,
        "jejak": jejak,
        "jejakJson": jejak_json,
        "jejakBaris": jejak_baris,
        "dibatasi": False,
    }


def _main_cli():
    """Antarmuka panggil untuk Space (integrasi UI berikutnya,
    docs/SPEC_UI_GELOMBANG5.md): JSON masuk lewat stdin,
    JSON hasil keluar lewat stdout.

    Masukan: {
      "teks": "teks jawaban AI",
      "snapshotPath": "path snapshot.json",       # atau
      "snapshot": { ...dict snapshot... },
      "chatContextPath": "path chat_context.json",# opsional:
                                                  # indeks
                                                  # diperluas
                                                  # ikut dipakai
      "hasilLapis3": {...} | null                 # opsional
    }
    Keluaran: dict periksa_jawaban() apa adanya. Kegagalan
    baca masukan = exit 2 dengan pesan di stderr (pemanggil
    wajib gagal-tertutup: klausa berangka ditahan berlabel)."""
    import sys
    try:
        masuk = json.loads(sys.stdin.read())
        teks = masuk["teks"]
        if "snapshot" in masuk and masuk["snapshot"] is not None:
            snap = masuk["snapshot"]
        else:
            with open(masuk["snapshotPath"],
                      encoding="utf-8") as f:
                snap = json.load(f)
        indeks_tambahan = None
        if masuk.get("chatContextPath"):
            with open(masuk["chatContextPath"],
                      encoding="utf-8") as f:
                indeks_tambahan = indeks_dari_konteks_chat(
                    json.load(f))
        hasil = periksa_jawaban(teks, snap,
                                masuk.get("hasilLapis3"),
                                indeks_tambahan)
    except Exception as e:  # pemanggil gagal-tertutup
        print(f"cek_angka CLI gagal: {e}", file=sys.stderr)
        return 2
    print(json.dumps(hasil, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(_main_cli())
