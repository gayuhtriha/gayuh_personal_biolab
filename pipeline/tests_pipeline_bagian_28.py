# Bagian 28 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t131(conn):
    """T131 (SI-34, D150-G) — Pemeriksa angka v2: arah +
    proposisi. (a) klaim angka W08 yang benar dari T116 tetap
    lolos persis (2 cocok, teks utuh) — tidak ada perilaku
    angka yang berubah; (b) klaim arah W08 yang BENAR (tidur
    lebih pendek, rho negatif) lolos: proposisi arah cocok,
    teks utuh; (c) kasus uji persis SI-34: klaim arah W08
    TERBALIK (tidur lebih panjang) TANPA angka apa pun —
    pada pemeriksa v1 klaim seperti ini tidak dinilai sama
    sekali — kini tertangkap: proposisi arah melenceng,
    kalimat ditahan gagal-tertutup dan diganti pernyataan
    jujur; (d) pasangan W05b: arah benar lolos, arah terbalik
    ditahan; (e) lapisan proposisi tercatat untuk klaim angka
    (jenis angka/perbandingan + jendela) dan versi pemeriksa
    naik ke v2."""
    t = time.time()
    import cek_angka as ca
    import pola_wawasan as pw
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T131", "Pemeriksa arah + proposisi "
                       "(SI-34, D150-G)", "Perhitungan", checks, t)
    blok_simpan_asli = snap.get("polaWawasan")
    snap = dict(snap)
    snap["polaWawasan"] = pw.compute_block(conn,
                                            berkas_vonis=False)
    # F-B1 (D158-G): HANYA sub (a) yang direvisi — klaim
    # angka dibangun dari angka live (kesepakatan tiga
    # arah); sub (b)-(e) tidak berubah.
    w08_live, sepakat3, rincian3 = _w08_live(
        snap["polaWawasan"], blok_simpan_asli)
    benar = (_klaim_w08_benar(w08_live)
             if w08_live is not None else "")
    h1 = ca.periksa_jawaban(benar, snap)
    checks.append({
        "label": "(a0) kesepakatan tiga arah angka W08 "
                 "(hitungan ulang == tersimpan; vonis berkas "
                 "TERBIT)",
        "expected": "tiga arah sepakat",
        "actual": rincian3,
        "ok": sepakat3 and w08_live is not None})
    checks.append({
        "label": "(a) klaim angka W08 benar tetap lolos persis",
        "expected": "diperiksa 2, cocok 2, teksFinal == teks",
        "actual": f"{h1['ringkasan']}; utuh "
                  f"{h1['teksFinal'] == benar}",
        "ok": h1["ringkasan"]["diperiksa"] == 2
        and h1["ringkasan"]["cocok"] == 2
        and h1["teksFinal"] == benar})
    arah_benar = ("Pada pola W08, hari dengan stres puncak "
                  "yang lebih tinggi cenderung diikuti tidur "
                  "malam sesudahnya yang lebih pendek.")
    h2 = ca.periksa_jawaban(arah_benar, snap)
    checks.append({
        "label": "(b) klaim arah W08 benar lolos (arah cocok)",
        "expected": "arahCocok 1; arahMelenceng 0; teks utuh",
        "actual": (f"{h2['ringkasanProposisi']}; utuh "
                   f"{h2['teksFinal'] == arah_benar}"),
        "ok": h2["ringkasanProposisi"]["arahCocok"] == 1
        and h2["ringkasanProposisi"]["arahMelenceng"] == 0
        and h2["teksFinal"] == arah_benar})
    arah_balik = ("Pada pola W08, hari dengan stres puncak "
                  "yang lebih tinggi cenderung diikuti tidur "
                  "malam sesudahnya yang lebih panjang.")
    h3 = ca.periksa_jawaban(arah_balik, snap)
    checks.append({
        "label": "(c) klaim arah W08 TERBALIK tanpa angka: "
                 "tertangkap + kalimat ditahan",
        "expected": "arahMelenceng 1; diblokir >= 1; teksFinal "
                    "== pernyataan jujur arah",
        "actual": (f"{h3['ringkasanProposisi']}; "
                   f"{h3['ringkasan']}; final: "
                   f"{h3['teksFinal']}"),
        "ok": h3["ringkasanProposisi"]["arahMelenceng"] == 1
        and h3["ringkasan"]["diblokir"] >= 1
        and h3["teksFinal"] == ca.TEKS_ARAH_MELENCENG})
    w05_benar = ("Pada pola W05b, napas tidur yang lebih "
                 "cepat sejalan dengan HRV malam itu yang "
                 "lebih rendah.")
    w05_balik = ("Pada pola W05b, napas tidur yang lebih "
                 "cepat sejalan dengan HRV malam itu yang "
                 "lebih tinggi.")
    h4 = ca.periksa_jawaban(w05_benar, snap)
    h5 = ca.periksa_jawaban(w05_balik, snap)
    checks.append({
        "label": "(d) W05b: arah benar lolos, terbalik ditahan",
        "expected": "benar arahCocok 1 utuh; terbalik "
                    "arahMelenceng 1 ditahan",
        "actual": (f"benar {h4['ringkasanProposisi']} utuh "
                   f"{h4['teksFinal'] == w05_benar}; terbalik "
                   f"{h5['ringkasanProposisi']} final "
                   f"{h5['teksFinal'] == ca.TEKS_ARAH_MELENCENG}"),
        "ok": h4["ringkasanProposisi"]["arahCocok"] == 1
        and h4["teksFinal"] == w05_benar
        and h5["ringkasanProposisi"]["arahMelenceng"] == 1
        and h5["teksFinal"] == ca.TEKS_ARAH_MELENCENG})
    prop_angka = [p for p in h1["proposisi"]
                  if p["jenis"] in ("angka", "perbandingan")]
    checks.append({
        "label": "(e) lapisan proposisi tercatat + versi v3",
        "expected": "proposisi angka >= 2 untuk klaim (a); "
                    "pemeriksa cek-angka v4",
        "actual": (f"proposisi klaim (a): {len(prop_angka)} "
                   f"dari total {len(h1['proposisi'])}; versi "
                   f"{h1['jejak']['pemeriksa']}"),
        "ok": len(prop_angka) >= 2
        and h1["jejak"]["pemeriksa"] == "cek-angka v4"})
    return _result("T131", "Pemeriksa arah + proposisi "
                   "(SI-34, D150-G; revisi F-B1 D158-G sub "
                   "(a))", "Perhitungan", checks, t)


def test_t132(conn):
    """T132 (SI-35 tahap bayangan, D150-G) — Bingkai deviasi
    dari kebiasaan sendiri: (a) rekonstruksi bertanggal pola
    W setara himpunan pasangan resmi periksa_pola untuk
    ke-30 uji; (b) lag basis ke-16 pola P terturunkan dari
    pasangannya sendiri (0/1); (c) hitungan deviasi: 46 baris,
    39 terhitung (7 pola tren waktu dilewati beralasan), dan
    klasifikasi setiap baris konsisten dengan aturan yang
    dinyatakan bila dihitung ulang dari rho mentah/deviasinya;
    (d) bayangan murni: hash snapshot.json tidak berubah oleh
    hitungan gabungan pola_bayangan."""
    t = time.time()
    import hashlib
    import periksa_pola as pp
    import pola_bayangan as pb
    checks = []
    resmi = pp.pasangan_wawasan(conn)
    saya = pb.pasangan_bertanggal_wawasan(conn)
    beda = [pid for pid in sorted(set(resmi) | set(saya))
            if sorted(tuple(p) for p in resmi.get(pid, []))
            != sorted((x, y) for _t, x, y
                      in saya.get(pid, []))]
    checks.append({
        "label": "(a) pasangan W bertanggal == himpunan resmi "
                 "(30 uji)",
        "expected": "tanpa beda",
        "actual": f"beda: {beda}; pola resmi {len(resmi)}",
        "ok": not beda and len(resmi) == 30})
    seri, _h, _a = pb.bangun_seri(conn)
    import ess_bayangan as eb
    tgl_p = eb.pasangan_bertanggal_penghubung(conn)
    lag_p = {pid: pb._lag_basis_p(
        pid, ps, seri[pb.SPESIFIKASI_P[pid][1]])
        for pid, ps in tgl_p.items()}
    checks.append({
        "label": "(b) lag basis 16 pola P terturunkan (0/1)",
        "expected": "semua terisi 0 atau 1",
        "actual": f"{lag_p}",
        "ok": len(lag_p) == 16
        and all(v in (0, 1) for v in lag_p.values())})
    berkas_snapshot = GARMIN_HOME / "snapshot.json"
    hash_sebelum = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    h = pb.hitung_bayangan(conn)
    hash_sesudah = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    dev = h["deviasiBingkai"]
    konsisten = True
    for b in dev["perPola"]:
        rm, rd = b["rhoMentah"], b["rhoDeviasi"]
        if rm is None or rd is None:
            harap = "tak terhitung"
        elif rm * rd < 0 and abs(rd) >= pb.AMBANG_BERBALIK \
                and abs(rm) >= pb.AMBANG_BERBALIK:
            harap = "BERBALIK ARAH"
        elif abs(rd) - abs(rm) >= pb.BEDA_KLASIFIKASI:
            harap = "menguat"
        elif abs(rd) - abs(rm) <= -pb.BEDA_KLASIFIKASI:
            harap = "melemah"
        else:
            harap = "searah stabil"
        if b["klasifikasi"] != harap:
            konsisten = False
    tren = [b for b in dev["perPola"]
            if (b["meta"] or "") and "indeks waktu"
            in str(b["meta"])]
    checks.append({
        "label": "(c) deviasi: 46 baris, 39 terhitung, "
                 "klasifikasi konsisten aturan",
        "expected": "jumlahPola 46; terhitung 39; konsisten "
                    "True; tren dilewati 7",
        "actual": (f"{dev['ringkasan']}; konsisten "
                   f"{konsisten}; baris beralasan tren "
                   f"{len(tren)}"),
        "ok": dev["ringkasan"]["jumlahPola"] == 46
        and dev["ringkasan"]["jumlahTerhitung"] == 39
        and konsisten and len(tren) == 7})
    checks.append({
        "label": "(d) bayangan murni: snapshot tidak berubah",
        "expected": "hash sama; tampilKeUser False",
        "actual": (f"hash sama {hash_sebelum == hash_sesudah}; "
                   f"tampil {h.get('tampilKeUser')}"),
        "ok": hash_sebelum == hash_sesudah
        and h.get("tampilKeUser") is False})
    return _result("T132", "Bingkai deviasi bayangan "
                   "(SI-35 tahap bayangan, D150-G)",
                   "Perhitungan", checks, t)


def test_t133(conn):
    """T133 (SI-38 tahap pengukuran, D150-G) — Kalibrasi laju
    dasar radar anomali: (a) hitungan mencakup seluruh tanggal
    daily dan tenang+pantau+waspada == jumlah hari; (b)
    konsistensi dengan blok radar snapshot tersimpan: riwayat
    28 hari blok (daftar peringatan + totalPeringatan) cocok
    satu per satu dengan hitung ulang modul ini; (c) basis
    kejadian jujur: barisLifeEvents/barisHealthRecords ==
    hitungan tabel sebenarnya; (d) laju dasar jendela tercatat
    dengan persen sah 0..100 dan laju per 30 hari peringatan
    terhitung dari jumlahnya."""
    t = time.time()
    import config_store as cs
    import kalibrasi_radar as kr
    checks = []
    h = kr.hitung_kalibrasi(conn, cs.read_config())
    n_hari = conn.execute(
        "SELECT COUNT(*) FROM daily").fetchone()[0]
    ring = h["ringkasan"]
    total_status = (ring["hariTenang"] + ring["pantau"]["jumlah"]
                    + ring["waspada"]["jumlah"])
    checks.append({
        "label": "(a) cakupan penuh + jumlah status == hari",
        "expected": f"{n_hari} hari; total status {n_hari}",
        "actual": (f"rentang {h['rentangData']}; total "
                   f"{total_status}"),
        "ok": h["rentangData"]["jumlahHari"] == n_hari
        and total_status == n_hari})
    snap, _asal = _snapshot_for_tests()
    blok = (snap or {}).get("radarAnomali") or {}
    riwayat = blok.get("riwayat28Hari") or {}
    daftar = riwayat.get("daftar") or []
    saya = {p["tanggal"]: p for p in h["perTanggal"]}
    beda = [(e["tanggal"], e["jumlahSinyal"],
             saya[e["tanggal"]]["jumlahSinyal"])
            for e in daftar
            if e["tanggal"] in saya
            and saya[e["tanggal"]]["jumlahSinyal"]
            != e["jumlahSinyal"]]
    target = blok.get("target")
    jendela = [p for p in h["perTanggal"]
               if target and p["tanggal"] <= target
               and (date.fromisoformat(target)
                    - date.fromisoformat(p["tanggal"])).days < 28
               and p["status"] != "tenang"]
    checks.append({
        "label": "(b) riwayat blok radar == hitung ulang modul",
        "expected": "jumlah sinyal per tanggal sama; "
                    "totalPeringatan == pantau+waspada 28 hari",
        "actual": (f"beda {beda}; totalPeringatan blok "
                   f"{riwayat.get('totalPeringatan')}; hitung "
                   f"ulang {len(jendela)}"),
        "ok": not beda
        and riwayat.get("totalPeringatan") == len(jendela)})
    n_life = conn.execute(
        "SELECT COUNT(*) FROM life_events").fetchone()[0]
    n_lab = conn.execute(
        "SELECT COUNT(*) FROM health_records").fetchone()[0]
    checks.append({
        "label": "(c) basis kejadian == isi tabel sebenarnya",
        "expected": f"life {n_life}; lab {n_lab}",
        "actual": f"{h['basisKejadian']}",
        "ok": h["basisKejadian"]["barisLifeEvents"] == n_life
        and h["basisKejadian"]["barisHealthRecords"] == n_lab})
    ld = h["lajuDasarJendela"]
    gab = ring["peringatanGabungan"]
    laju_ok = (gab["lajuPer30Hari"]
               == round(gab["jumlah"] / n_hari * 30, 1))
    persen_ok = all(
        ld[k] is None or 0 <= ld[k] <= 100
        for k in ("semuaHariDiikutiAktivitasPersen",
                  "hariTenangDiikutiAktivitasPersen",
                  "semuaHariDiikutiAktivitasBeratPersen"))
    checks.append({
        "label": "(d) laju dasar jendela + laju/30 hari sah",
        "expected": "persen 0..100; laju == jumlah/hari*30",
        "actual": f"{ld}; laju cocok {laju_ok}",
        "ok": persen_ok and laju_ok})
    return _result("T133", "Kalibrasi laju dasar radar "
                   "(SI-38 tahap pengukuran, D150-G)",
                   "Perhitungan", checks, t)


def test_t134(conn):
    """T134 (SI-40, D150-G) — Seleksi wawasan relevan-
    pertanyaan untuk konteks chat: (a) konteks baku tidak
    berubah: tanpa pertanyaan == dengan pertanyaan None,
    tanpa kunci pemilihanPola, token <= anggaran; (b)
    pertanyaan stres->tidur: W08 relevan dan dibawa lengkap
    (label asli, bukan INDEKS), token terpilih <= anggaran
    dan < baku, peta sitasi identik; (c) pertanyaan tenis:
    P3d relevan lengkap dan tidak masuk polaIndeks; (d)
    pemeriksa angka tetap memverifikasi klaim W08 dari
    konteks terpilih (indeks konteks chat); (e) pertanyaan
    yang menyebut 'pola' secara umum -> konteks identik
    baku (semua pola relevan)."""
    t = time.time()
    import cek_angka as ca
    import chat_context as cc
    import pola_wawasan as pw
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T134", "Seleksi wawasan relevan-"
                       "pertanyaan (SI-40, D150-G)",
                       "Perhitungan", checks, t)
    blok_simpan_asli = snap.get("polaWawasan")
    snap = dict(snap)
    snap["polaWawasan"] = pw.compute_block(conn,
                                            berkas_vonis=False)
    baku = cc.bangun_konteks(snap, conn)
    baku_none = cc.bangun_konteks(snap, conn, pertanyaan=None)
    checks.append({
        "label": "(a) baku utuh: tanpa pertanyaan == None; "
                 "token <= 8000",
        "expected": "identik; tanpa pemilihanPola; <= 8000",
        "actual": (f"identik {baku == baku_none}; pemilihan "
                   f"{'pemilihanPola' in baku}; token "
                   f"{baku['perkiraanToken']}"),
        "ok": baku == baku_none
        and "pemilihanPola" not in baku
        and baku["perkiraanToken"] <= cc.ANGGARAN_TOKEN})
    q1 = ("Kenapa tidurku pendek setelah hari yang stresnya "
          "tinggi?")
    t1 = cc.bangun_konteks(snap, conn, pertanyaan=q1)
    pm1 = t1.get("pemilihanPola") or {}
    baris_w08 = [b for b in
                 (t1.get("polaWawasanRingkas") or "").splitlines()
                 if b.startswith("W08|")]
    checks.append({
        "label": "(b) Q stres->tidur: W08 lengkap; token turun "
                 "& <= anggaran; sitasi utuh",
        "expected": "W08 di relevanW dengan label asli; "
                    "token < baku dan <= 8000; petaSitasi sama",
        "actual": (f"relevanW {pm1.get('relevanW')}; baris "
                   f"W08 {baris_w08}; token {t1['perkiraanToken']} "
                   f"vs baku {baku['perkiraanToken']}; sitasi "
                   f"{t1['petaSitasi'] == baku['petaSitasi']}"),
        "ok": "W08" in (pm1.get("relevanW") or [])
        and len(baris_w08) == 1
        and "INDEKS" not in baris_w08[0]
        and t1["perkiraanToken"] < baku["perkiraanToken"]
        and t1["perkiraanToken"] <= cc.ANGGARAN_TOKEN
        and t1["petaSitasi"] == baku["petaSitasi"]})
    q2 = ("Apakah hari bermain tenis berpengaruh ke HRV malam "
          "berikutnya?")
    t2 = cc.bangun_konteks(snap, conn, pertanyaan=q2)
    pm2 = t2.get("pemilihanPola") or {}
    indeks_teks = " ".join(
        (t2.get("penghubungKejadian") or {}).get("polaIndeks")
        or [])
    checks.append({
        "label": "(c) Q tenis: P3d relevan lengkap, bukan "
                 "indeks",
        "expected": "P3d di relevanP; tidak di polaIndeks",
        "actual": (f"relevanP {pm2.get('relevanP')}; indeks "
                   f"memuat P3d {'P3d' in indeks_teks}"),
        "ok": "P3d" in (pm2.get("relevanP") or [])
        and "P3d" not in indeks_teks})
    idx1 = ca.indeks_dari_konteks_chat(t1)
    # F-B1 (D158-G): HANYA sub (d) yang direvisi — klaim
    # dibangun dari angka live (kesepakatan tiga arah);
    # sub (a)/(b)/(c)/(e) tidak berubah.
    w08_live, sepakat3, rincian3 = _w08_live(
        snap["polaWawasan"], blok_simpan_asli)
    klaim = (_klaim_w08_benar(w08_live)
             if w08_live is not None else "")
    h = ca.periksa_jawaban(klaim, {}, indeks_tambahan=idx1)
    checks.append({
        "label": "(d) klaim W08 terverifikasi dari konteks "
                 "terpilih (klaim dari angka live; "
                 "kesepakatan tiga arah)",
        "expected": "diperiksa 2, cocok 2; tiga arah sepakat",
        "actual": f"{h['ringkasan']}; {rincian3}",
        "ok": h["ringkasan"]["diperiksa"] == 2
        and h["ringkasan"]["cocok"] == 2
        and sepakat3 and w08_live is not None})
    t3 = cc.bangun_konteks(
        snap, conn,
        pertanyaan="Ceritakan semua pola yang ada di dataku")
    checks.append({
        "label": "(e) pertanyaan umum tentang pola -> baku "
                 "identik",
        "expected": "konteks == baku",
        "actual": f"identik {t3 == baku}",
        "ok": t3 == baku})
    return _result("T134", "Seleksi wawasan relevan-pertanyaan "
                   "(SI-40, D150-G)", "Perhitungan", checks, t)


def test_t135(conn):
    """T135 (SI-41 tahap bayangan, D150-G) — Profil jarak
    0–3 hari: (a) 31 pola diprofilkan (16 P + 15 W kontinu),
    masing-masing dengan profil 4 jarak; (b) konsistensi
    basis: rho profil pada jarak basis == rho gerbang pola
    itu untuk SEMUA pola diprofilkan (kohort sama, jadi harus
    persis pada pembulatan 2 desimal); (c) pernyataan menunggu
    SI-36 tercatat eksplisit dan 15 pola W kelompok/tren
    dilewati dengan alasan; (d) bayangan murni: hash
    snapshot.json tidak berubah oleh hitungan profil."""
    t = time.time()
    import hashlib
    import pola_bayangan as pb
    checks = []
    berkas_snapshot = GARMIN_HOME / "snapshot.json"
    hash_sebelum = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    h = pb.hitung_profil_lag(conn)
    hash_sesudah = hashlib.sha256(
        berkas_snapshot.read_bytes()).hexdigest() \
        if berkas_snapshot.exists() else None
    daftar = h["perPola"]
    bentuk_ok = all(
        set(b["perLag"].keys()) == {"0", "1", "2", "3"}
        for b in daftar)
    checks.append({
        "label": "(a) 31 pola diprofilkan x 4 jarak",
        "expected": "31 pola; kunci jarak 0..3 lengkap",
        "actual": (f"diprofilkan "
                   f"{h['ringkasan']['jumlahDiprofilkan']}; "
                   f"bentuk ok {bentuk_ok}"),
        "ok": h["ringkasan"]["jumlahDiprofilkan"] == 31
        and bentuk_ok})
    takcocok = [
        f"{b['keluarga']}:{b['id']}"
        for b in daftar
        if b["perLag"][str(b["lagBasis"])]["rho"]
        != b["rhoGerbang"]]
    checks.append({
        "label": "(b) rho profil @ basis == rho gerbang "
                 "(semua pola)",
        "expected": "tanpa selisih",
        "actual": f"selisih: {takcocok}",
        "ok": not takcocok})
    checks.append({
        "label": "(c) menunggu SI-36 eksplisit + dilewati "
                 "beralasan",
        "expected": "pernyataan memuat SI-36; dilewati 15 "
                    "dengan alasan",
        "actual": (f"pernyataan "
                   f"{'SI-36' in h['pernyataanMenungguSI36']}; "
                   f"dilewati {len(h['dilewati'])}; beralasan "
                   f"{all(d.get('alasan') for d in h['dilewati'])}"),
        "ok": "SI-36" in h["pernyataanMenungguSI36"]
        and len(h["dilewati"]) == 15
        and all(d.get("alasan") for d in h["dilewati"])})
    checks.append({
        "label": "(d) bayangan murni: snapshot tidak berubah",
        "expected": "hash sama",
        "actual": f"hash sama {hash_sebelum == hash_sesudah}",
        "ok": hash_sebelum == hash_sesudah})
    return _result("T135", "Profil jarak bayangan "
                   "(SI-41 tahap bayangan, D150-G)",
                   "Perhitungan", checks, t)


def _t136_sidik(blok):
    """Sidik teks kanonis satu blok radar (perbandingan persis)."""
    return json.dumps(blok, sort_keys=True, ensure_ascii=False)


def _t136_selisih(blok_lama, blok_baru):
    """Ringkasan selisih dua blok radar untuk catatan informatif
    (f): (medan tingkat-atas yang berubah di luar riwayat,
    tanggal-tanggal pada daftar riwayat 28 hari yang entri
    sinyalnya berbeda). Murni membaca dict; tidak melempar pada
    bentuk blok yang wajar (medan hilang diperlakukan None)."""
    medan = []
    for kunci in sorted(set(blok_lama) | set(blok_baru)):
        if kunci == "riwayat28Hari":
            continue
        if blok_lama.get(kunci) != blok_baru.get(kunci):
            medan.append(kunci)

    def _peta(blok):
        daftar = (blok.get("riwayat28Hari") or {}).get("daftar") or []
        return {e.get("tanggal"): e for e in daftar
                if isinstance(e, dict)}

    peta_lama, peta_baru = _peta(blok_lama), _peta(blok_baru)
    tanggal = sorted(t for t in set(peta_lama) | set(peta_baru)
                     if peta_lama.get(t) != peta_baru.get(t))
    total_lama = (blok_lama.get("riwayat28Hari") or {}).get(
        "totalPeringatan")
    total_baru = (blok_baru.get("riwayat28Hari") or {}).get(
        "totalPeringatan")
    if total_lama != total_baru:
        medan.append("riwayat28Hari.totalPeringatan")
    return medan, tanggal


def _t136d_bandingkan(sub, laju_blok, evaluasi):
    """Pembanding laju dasar 30 hari T136(d) dengan jendela
    SELARAS (D182-G, keputusan user 2026-12-05). Mengembalikan
    daftar masalah (kosong = konsisten). Tiga kaki, masing-
    masing membandingkan ISI PENUH pada jendela yang sama:
    (1) blok snapshot vs hitung ulang segar pada tanggal
    akhir jendela blok; (2) substrat vs hitung ulang segar
    pada tanggal akhir jendela substrat SENDIRI — substrat
    yang tertinggal satu hari oleh pergantian hari snapshot
    (kasus #77: substrat berakhir 2026-12-04, blok 2026-12-05)
    dinilai pada jendelanya, bukan dipaksa setanggal dengan
    blok; (3) tanggal-tanggal anomali pada IRISAN bersama
    kedua jendela harus sama persis antara substrat
    (perTanggal) dan hitung segar. Ketidakcocokan isi di
    dalam jendela yang selaras tetap masalah penuh — yang
    diselaraskan hanya batas tanggalnya, bukan isinya."""
    import konformal_radar as _kr
    masalah = []
    laju_sub = (sub.get("ringkasan") or {}).get(
        "lajuDasar30Hari") or {}
    if not laju_sub or not laju_blok:
        return ["lajuDasar30Hari substrat/blok kosong"]
    ulang_blok = _kr.laju_dasar_30_hari(
        evaluasi, laju_blok.get("sampaiTanggal"))
    if ulang_blok != laju_blok:
        masalah.append(
            f"blok {laju_blok} != hitung ulang pada jendela "
            f"blok {ulang_blok}")
    ulang_sub = _kr.laju_dasar_30_hari(
        evaluasi, laju_sub.get("sampaiTanggal"))
    if ulang_sub != laju_sub:
        masalah.append(
            f"substrat {laju_sub} != hitung ulang pada "
            f"jendela substrat {ulang_sub}")
    dari = max(laju_sub.get("dariTanggal") or "",
               laju_blok.get("dariTanggal") or "")
    sampai = min(laju_sub.get("sampaiTanggal") or "",
                 laju_blok.get("sampaiTanggal") or "")
    if dari > sampai:
        masalah.append(
            "jendela substrat & blok tidak beririsan "
            f"({dari} > {sampai})")
        return masalah

    def _anomali(baris):
        return sorted(
            e["tanggal"] for e in baris
            if dari <= (e.get("tanggal") or "") <= sampai
            and e.get("statusKalibrasi") == "aktif"
            and e.get("anomali"))

    a_sub = _anomali(sub.get("perTanggal") or [])
    a_segar = _anomali(evaluasi)
    if a_sub != a_segar:
        masalah.append(
            f"tanggal anomali irisan {dari}..{sampai} "
            f"berbeda: substrat {a_sub} vs segar {a_segar}")
    return masalah
