# Bagian 23 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t112(conn):
    """T112 (audit total 2026-12-03) — Invarian blok snapshot
    pada DB live (skenario tangkapan layar user): tanggal
    ringkasan berada dalam minggu kisi; sel bawaan menunjuk
    tanggal ringkasan atau tanggal berdata lebih awal dalam
    minggu yang sama; TIDAK ADA sel berwarna pada tanggal
    yang tidak mempunyai baris daily; malam menilai tanggal
    yang sama dengan ringkasan."""
    t = time.time()
    import ambient_strain_v2 as v2
    import config_store as _cs
    checks = []
    cfg = _cs.read_config()
    kini = datetime.now(JKT)
    blok = v2.analyze_calendar_week(
        str(GARMIN_HOME / "history.db"), kini.date().isoformat(),
        kini, cfg)
    rt = blok["ringkasanTarget"]
    senin = date.fromisoformat(blok["weekStart"])
    tgl_rt = date.fromisoformat(rt["date"])
    checks.append({
        "label": "tanggal ringkasan di dalam minggu kisi dan "
                 "tidak sesudah target",
        "expected": "weekStart <= date <= target",
        "actual": f"{blok['weekStart']} <= {rt['date']} <= "
                  f"{blok['target']}",
        "ok": senin <= tgl_rt <= date.fromisoformat(
            blok["target"])
        and (tgl_rt - senin).days < 7})
    dc = blok["defaultCell"]
    sel_dc = [c for c in blok["cells"]
              if dc and c["date"] == dc.get("date")
              and c["block"] == dc.get("block")]
    checks.append({
        "label": "sel bawaan menunjuk tanggal ringkasan atau "
                 "tanggal berdata lebih awal minggu yang sama",
        "expected": "defaultCell.date <= ringkasan.date, "
                    "selnya terukur (atau defaultCell null)",
        "actual": f"defaultCell {dc}; ringkasan {rt['date']}",
        "ok": dc is None
        or (dc.get("date") is not None
            and dc["date"] <= rt["date"]
            and date.fromisoformat(dc["date"]) >= senin
            and bool(sel_dc)
            and sel_dc[0]["status"] in ("ringan", "sedang",
                                        "berat"))})
    berdata = {r[0] for r in conn.execute(
        "SELECT date FROM daily")}
    berwarna_hantu = [f"{c['date']}/{c['block']}"
                      for c in blok["cells"]
                      if c["date"] not in berdata
                      and c["status"] in (
                          "ringan", "sedang", "berat",
                          "kemungkinan_tidak_dipakai")]
    checks.append({
        "label": "tidak ada sel berwarna pada tanggal tanpa "
                 "baris daily",
        "expected": "0 sel hantu",
        "actual": f"{len(berwarna_hantu)} sel: "
                  f"{berwarna_hantu[:4]}",
        "ok": not berwarna_hantu})
    checks.append({
        "label": "malam menilai tanggal yang sama dengan "
                 "ringkasan",
        "expected": "malam.date == ringkasanTarget.date",
        "actual": f"{blok['malam']['date']} vs {rt['date']}",
        "ok": blok["malam"]["date"] == rt["date"]})
    return _result("T112", "Beban luar olahraga: invarian "
                   "keselarasan blok snapshot pada DB live "
                   "(regresi kontradiksi 2026-12-03)",
                   "Data", checks, t)


def test_t113(conn):
    """T113 (Blok polaWawasan keluarga W, D138-G; revisi
    F-B1 D158-G; revisi D190-G) — Gerbang ditegakkan pada
    saat pembangunan dari data live: (a) W08 terbit dengan
    angka yang diturunkan dari keadaan live lewat
    kesepakatan tiga arah (hitungan ulang == blok tersimpan;
    vonis berkas gerbang TERBIT) — angka TIDAK dipatok (pola
    D148-G); kalimat baku W08 tetap beku sebagai kontrak
    kata; (b) status W15b dan W17:resting_hr mengikuti vonis
    gerbang live (tes menuntut kesamaan dengan gerbang apa
    pun vonisnya — kini keduanya ditahan gerbang); (c) pola
    tertahan TIDAK menerbitkan klaim apa pun (hanya jumlah +
    daftar id); (d) hitungan diuji/terbit/ditahan konsisten
    turunan live; (e) D190-G: invarian dinamis dua lapis atas
    data hidup menggantikan himpunan/count beku pola W —
    (a) tupel (id, arah, kekuatan, SK ESS, pFdr) blok
    tersimpan IDENTIK PERSIS dengan hitung-ulang segar, dan
    (b) setiap pola terbit memenuhi aturan gerbang statistik
    terdaftar; selisih vonis berkas (E-36) tetap tercantum
    terbuka dan dinilai KONSISTENSINYA, bukan kekosongannya;
    (f) tidak ada regresi blok lain (keluarga P utuh).
    Penguncian daftar id/jumlah tetap kini di fikstur
    sintetis beku hermetik H72 (D190-G)."""
    t = time.time()
    import pola_wawasan as _pw
    import penghubung_kejadian as _pk
    checks = []
    blok = _pw.compute_block(conn)
    ids_terbit = {p["id"] for p in blok["pola"]}
    w08 = next((p for p in blok["pola"] if p["id"] == "W08"),
               None)
    pg = blok.get("penegakanGerbang") or {}
    checks.append({
        "label": "bentuk blok: versi 1, mode penegakan-keras, "
                 "gerbang tersedia; hitungan diuji (dari berkas "
                 "vonis) / terbit (dari daftar pola blok) / "
                 "ditahan (selisihnya) konsisten",
        "expected": "versi 1; mode 'penegakan-keras'; "
                    "gerbangTersedia True; diuji/terbit/ditahan "
                    "turunan live (diuji dari berkas vonis)",
        "actual": (f"versi {blok.get('versi')}; mode "
                   f"{pg.get('mode')}; tersedia "
                   f"{pg.get('gerbangTersedia')}; "
                   f"{blok.get('jumlahDiuji')}/"
                   f"{blok.get('jumlahTerbit')}/"
                   f"{blok.get('jumlahDitahan')}"),
        "ok": blok.get("versi") == 1
        and pg.get("mode") == "penegakan-keras"
        and pg.get("gerbangTersedia") is True
        and blok.get("jumlahDiuji") == len(_pw.vonis_berkas())
        and blok.get("jumlahTerbit") == len(ids_terbit)
        and blok.get("jumlahDitahan")
        == len(_pw.vonis_berkas()) - len(ids_terbit)
        and blok.get("jumlahTerbit")
        + blok.get("jumlahDitahan") == blok.get("jumlahDiuji")
        and len(blok["pola"]) == blok.get("jumlahTerbit")})
    # D190-G: himpunan/count beku pola W DIGANTI invarian
    # dinamis dua lapis atas data hidup (penguncian tetap
    # pindah ke fikstur hermetik H72).
    _payload_a, _src_a = _snapshot_for_tests()
    _simpan_a = (_payload_a or {}).get("polaWawasan")
    _ok_a, _rincian_a = _cek_invarian_a(blok, _simpan_a)
    checks.append({
        "label": "invarian dinamis (a) D190-G: tupel pola W "
                 "(id, arah, kekuatan, SK ESS, pFdr) blok "
                 "snapshot tersimpan identik persis dengan "
                 "hitung-ulang segar pola_wawasan atas "
                 "history.db yang sama",
        "expected": "tupel tersimpan == tupel hitung-ulang",
        "actual": f"{_rincian_a} (sumber {_src_a})",
        "ok": _ok_a})
    _ok_b, _rincian_b = _cek_invarian_b(blok)
    checks.append({
        "label": "invarian dinamis (b) D190-G: setiap pola "
                 "terbit memenuhi aturan gerbang statistik "
                 "terdaftar (ESS >= 20, SK ESS tidak menyentuh "
                 "0, pFdr < 0,05 dengan pembagi FDR terkunci "
                 "30/47, ambang lama, stabilitas sekuensial)",
        "expected": "semua pola terbit lolos aturan gerbang",
        "actual": _rincian_b,
        "ok": _ok_b})
    # F-B1 (D158-G): angka W08 diturunkan dari keadaan live
    # dengan kesepakatan tiga arah — bukan patokan beku.
    payload_awal, _src_awal = _snapshot_for_tests()
    w08_live, sepakat3, rincian3 = _w08_live(
        blok, (payload_awal or {}).get("polaWawasan"))
    checks.append({
        "label": "kesepakatan tiga arah angka W08: hitungan "
                 "ulang == blok tersimpan; vonis berkas "
                 "gerbang TERBIT",
        "expected": "tiga arah sepakat",
        "actual": rincian3,
        "ok": sepakat3 and w08_live is not None})
    checks.append({
        "label": "W08 terbit dengan angka live terverifikasi + "
                 "kalimat awam + kutipan kata wajib",
        "expected": (f"n {w08_live.get('jumlahPasangan')}; "
                     f"rho {w08_live.get('kekuatan')}; SK "
                     f"{w08_live.get('sk95')}; pFdr "
                     f"{w08_live.get('pFdr')}; kalimat 'Hari "
                     "dengan stres puncak cenderung diikuti "
                     "tidur malam sesudahnya yang lebih "
                     "pendek.'; kutipan memuat kata wajib + "
                     "'(dari "
                     f"{w08_live.get('jumlahPasangan')} "
                     "pasangan hari)'"
                     if w08_live else "W08 live tidak ada"),
        "actual": (f"{w08}" if w08 is None else
                   f"n {w08.get('jumlahPasangan')}; rho "
                   f"{w08.get('kekuatan')}; SK {w08.get('sk95')}; "
                   f"pFdr {w08.get('pFdr')}; kalimat "
                   f"{w08.get('kalimat')!r}; kutipan "
                   f"{w08.get('kutipan')!r}"),
        "ok": w08 is not None and w08_live is not None
        and w08.get("jumlahPasangan")
        == w08_live.get("jumlahPasangan")
        and w08.get("kekuatan") == w08_live.get("kekuatan")
        and w08.get("sk95") == w08_live.get("sk95")
        and w08.get("pFdr") == w08_live.get("pFdr")
        and w08.get("kalimat") == (
            "Hari dengan stres puncak cenderung diikuti tidur "
            "malam sesudahnya yang lebih pendek.")
        and "pola yang berulang di datamu" in (w08.get("kutipan")
                                               or "")
        and f"(dari {w08_live.get('jumlahPasangan')} "
            "pasangan hari)" in (w08.get("kutipan") or "")
        and w08.get("kalimatEksplisit") is True
        and w08.get("asal") == (
            "Laporan Wawasan Pertama, temuan 1.13")})
    # F-B1 (D158-G): status kedua pola ini mengikuti vonis
    # gerbang live — tes menuntut kesamaan dengan berkas
    # gerbang apa pun vonisnya (kini: keduanya DITAHAN), bukan
    # menjanjikan hasil beku.
    vonis_berkas = _pw.vonis_berkas()
    id_ditahan = pg.get("idDitahanGerbang") or []
    konsisten_w15_w17 = all(
        ((pid in ids_terbit)
         == (vonis_berkas.get(pid) == "TERBIT"))
        and ((pid in id_ditahan)
             == (vonis_berkas.get(pid) != "TERBIT"))
        for pid in ("W15b", "W17:resting_hr"))
    checks.append({
        "label": "W15b + W17:resting_hr mengikuti vonis "
                 "gerbang live (blok == berkas gerbang; kini "
                 "keduanya ditahan gerbang)",
        "expected": "status blok kedua pola == vonis berkas "
                    "gerbang (W15b: "
                    f"{vonis_berkas.get('W15b')}; "
                    "W17:resting_hr: "
                    f"{vonis_berkas.get('W17:resting_hr')}); "
                    "jumlahDitahanGerbang == panjang "
                    "idDitahanGerbang",
        "actual": (f"W15b di blok: {'W15b' in ids_terbit} "
                   f"(vonis {vonis_berkas.get('W15b')}); "
                   f"W17:resting_hr di blok: "
                   f"{'W17:resting_hr' in ids_terbit} (vonis "
                   f"{vonis_berkas.get('W17:resting_hr')}); "
                   f"idDitahanGerbang {id_ditahan}"),
        "ok": konsisten_w15_w17
        and pg.get("jumlahDitahanGerbang") == len(id_ditahan)})
    semua_aman = all(
        isinstance(p.get("kekuatan"), (int, float))
        and abs(p["kekuatan"]) >= 0.30
        and isinstance(p.get("jumlahPasangan"), int)
        and p["jumlahPasangan"] >= 20
        and isinstance(p.get("jumlahPasanganEfektif"),
                       (int, float))
        and p["jumlahPasanganEfektif"] >= 20
        and isinstance(p.get("sk95"), list)
        and len(p["sk95"]) == 2
        and not (p["sk95"][0] <= 0 <= p["sk95"][1])
        and isinstance(p.get("pFdr"), (int, float))
        and p["pFdr"] < 0.05
        and p.get("kalimatEksplisit") is True
        and "pola yang berulang di datamu" in (p.get("kutipan")
                                               or "")
        and f"(dari {p.get('jumlahPasangan')} pasangan hari)"
        in (p.get("kutipan") or "")
        for p in blok["pola"])
    checks.append({
        "label": "setiap pola terbit: |kekuatan| >= 0,30, n >= 20, "
                 "ESS >= 20, SK tidak menyentuh 0, pFdr < 0,05, "
                 "kalimat eksplisit, kutipan kata wajib + jumlah "
                 "pasangan",
        "expected": "semua pola terbit memenuhi semua syarat",
        "actual": f"{len(blok['pola'])} pola terbit; semua aman: "
                  f"{semua_aman}",
        "ok": semua_aman and len(blok["pola"])
        == blok.get("jumlahTerbit")})
    checks.append({
        "label": "pola ditahan tidak menerbitkan klaim: hanya "
                 "jumlah + daftar id di penegakanGerbang",
        "expected": "id ditahan tercatat tanpa klaim; "
                    "hitungan kategori penegakan konsisten "
                    "internal (gerbang + ambang lama + belum "
                    "diperiksa + stabilitas == jumlahDitahan "
                    "live; tiap hitungan == panjang daftar "
                    "id-nya). Perbandingan ke berkas vonis "
                    "dipindah ke sub-cek konsistensi selisih "
                    "E-36 (D190-G) — kesamaan hitungan dengan "
                    "vonis berkas adalah bentuk lain syarat "
                    "selisih kosong yang dicabut mandat ini",
        "actual": (f"ditahan gerbang "
                   f"{pg.get('jumlahDitahanGerbang')}; ambang "
                   f"{pg.get('jumlahDitahanAmbangLama')}; belum "
                   f"{pg.get('jumlahBelumDiperiksa')}; selisih "
                   f"{blok.get('selisihVonisBerkas')}"),
        "ok": pg.get("jumlahDitahanGerbang") == len(
            pg.get("idDitahanGerbang") or [])
        and pg.get("jumlahDitahanAmbangLama") == len(
            pg.get("idDitahanAmbangLama") or [])
        and pg.get("jumlahBelumDiperiksa") == len(
            pg.get("idBelumDiperiksa") or [])
        and pg.get("jumlahDitahanStabilitas") == len(
            pg.get("idDitahanStabilitas") or [])
        and (pg.get("jumlahDitahanGerbang")
             + pg.get("jumlahDitahanAmbangLama")
             + pg.get("jumlahBelumDiperiksa")
             + pg.get("jumlahDitahanStabilitas")
             == blok.get("jumlahDitahan"))})
    # D190-G / E-36: selisih vonis berkas TETAP tercantum
    # terbuka di blok, tetapi kekosongannya BUKAN lagi syarat
    # lulus pada data hidup (hitung-ulang live menang
    # permanen, D138-G; penilaian ulang SI-07 DITOLAK user).
    # Yang dinilai adalah KONSISTENSI pencantumannya: himpunan
    # id selisih == himpunan id yang vonis berkasnya berbeda
    # dari status live, dan medan vonisBerkas tiap entri
    # cocok dengan berkas vonis.
    _selisih = blok.get("selisihVonisBerkas") or []
    _harap_selisih = {
        pid for pid, v in vonis_berkas.items()
        if (v == "TERBIT") != (pid in ids_terbit)}
    _selisih_konsisten = (
        {s.get("id") for s in _selisih} == _harap_selisih
        and all(s.get("vonisBerkas")
                == vonis_berkas.get(s.get("id"))
                for s in _selisih))
    checks.append({
        "label": "selisih vonis berkas (E-36) tercantum "
                 "terbuka dan konsisten — BUKAN syarat kosong "
                 "(D190-G: hitung-ulang live menang; SI-07 "
                 "ditolak)",
        "expected": "id selisih == id yang vonis berkasnya "
                    "berbeda dari status live; vonisBerkas "
                    "tiap entri cocok berkas (saat ini W18: "
                    "berkas TERBIT vs live ditahan gerbang)",
        "actual": (f"selisih {_selisih}; konsisten: "
                   f"{_selisih_konsisten}"),
        "ok": _selisih_konsisten})
    # --- integrasi snapshot tersimpan (kondisional: blok baru
    # tiba di snapshot tersimpan lewat sinkron resmi berikutnya;
    # bila sudah ada, isinya wajib identik dengan hitung-ulang).
    payload, src = _snapshot_for_tests()
    pw_tersimpan = (payload or {}).get("polaWawasan")
    if pw_tersimpan is None:
        checks.append({
            "label": "snapshot tersimpan belum memuat polaWawasan "
                     "(blok baru tiba lewat sinkron resmi "
                     "berikutnya — bukan kegagalan)",
            "expected": "belum ada di snapshot tersimpan",
            "actual": f"belum ada di snapshot tersimpan ({src})",
            "ok": True})
    else:
        ids_simpan = {p.get("id") for p in
                      pw_tersimpan.get("pola") or []}
        w08_simpan = next(
            (p for p in pw_tersimpan.get("pola") or []
             if p.get("id") == "W08"), None)
        checks.append({
            "label": "snapshot tersimpan memuat polaWawasan yang "
                     "identik dengan hitung-ulang live",
            "expected": "id terbit == hitung-ulang; entri W08 "
                        "tersimpan identik dengan entri live "
                        "(kesepakatan tiga arah)",
            "actual": (f"id simpan {sorted(ids_simpan)}; W08 "
                       f"{w08_simpan}"),
            "ok": ids_simpan == ids_terbit
            and w08_simpan is not None
            and w08 is not None
            and w08_simpan == w08})
    # --- (d) tidak ada regresi blok lain: keluarga P utuh.
    blok_p = _pk.compute_block(conn)
    pk_tersimpan = (payload or {}).get("penghubungKejadian")
    ids_p = {p["id"] for p in blok_p["pola"]}
    ids_p_simpan = ({p.get("id") for p in
                     pk_tersimpan.get("pola") or []}
                    if pk_tersimpan else None)
    checks.append({
        "label": "tidak ada regresi blok lain: keluarga P "
                 "(penghubungKejadian) himpunan terbit identik "
                 "dengan snapshot tersimpan",
        "expected": "hitung-ulang P == snapshot tersimpan "
                    "(10 pola saat ini)",
        "actual": (f"hitung-ulang {blok_p.get('jumlahTerbit')} "
                   f"pola {sorted(ids_p)}; tersimpan "
                   f"{sorted(ids_p_simpan) if ids_p_simpan else None}"),
        "ok": ids_p_simpan is not None
        and blok_p.get("jumlahTerbit") == len(ids_p_simpan)
        and ids_p == ids_p_simpan})
    return _result("T113", "polaWawasan keluarga W: gerbang "
                   "ditegakkan pada pembangunan dari data live "
                   "(W08 terbit berangka live — kesepakatan "
                   "tiga arah; invarian dinamis dua lapis "
                   "D190-G atas blok tersimpan vs hitung-ulang "
                   "+ aturan gerbang; tertahan tanpa klaim; "
                   "selisih E-36 tercantum konsisten; tanpa "
                   "regresi blok lain) (D138-G; revisi F-B1 "
                   "D158-G; D190-G)", "Data", checks, t)


def test_t114(conn):
    """T114 (Blok polaWawasan keluarga W, D138-G) — Fixture:
    (a) vonis berkas yang sengaja dibuat salah (W08 DITAHAN,
    W15b TERBIT) TIDAK mengubah blok: hitung-ulang live yang
    menang, kedua selisih tercantum, dan pencatatan selisih ke
    registri terbukti (2 entri baru, tanpa ganda pada panggilan
    kedua); (b) gerbang tidak tersedia (pola T96): pola baru
    BELUM DIPERIKSA, pola lama dipertahankan, blok tetap
    terbentuk; (c) validator kontrak: blok live 0 pelanggaran,
    blok buruk (W15b disisipkan sebagai terbit) melanggar,
    snapshot lama tanpa blok tetap sah."""
    t = time.time()
    import os as _os
    import shutil as _shutil
    import pola_wawasan as _pw
    import schema_contract as _sc
    checks = []
    blok_live = _pw.compute_block(conn)
    ids_live = {p["id"] for p in blok_live["pola"]}

    # --- (a) vonis berkas salah -> hitung-ulang live menang ---
    tmp = Path(tempfile.mkdtemp(prefix="t114-vonis-"))
    berkas_salah = tmp / "PENILAIAN_GERBANG_salah.json"
    berkas_salah.write_text(json.dumps({
        "wawasan": [
            {"id": "W08", "statusAkhir": "DITAHAN"},
            {"id": "W15b", "statusAkhir": "TERBIT"}]},
        ensure_ascii=False), encoding="utf-8")
    blok_a = _pw.compute_block(conn, berkas_vonis=berkas_salah)
    selisih_a = blok_a.get("selisihVonisBerkas") or []
    peta_selisih = {s.get("id"): s for s in selisih_a}
    checks.append({
        "label": "(a) vonis berkas salah: blok tetap mengikuti "
                 "hitung-ulang live (W08 terbit, W15b ditahan) "
                 "+ kedua selisih tercantum terbuka",
        "expected": "W08 terbit; W15b ditahan gerbang; selisih "
                    "{W08: berkas DITAHAN -> TERBIT, W15b: "
                    "berkas TERBIT -> DITAHAN GERBANG STATISTIK}",
        "actual": (f"W08 di blok: {'W08' in {p['id'] for p in blok_a['pola']}}; "
                   f"W15b di blok: {'W15b' in {p['id'] for p in blok_a['pola']}}; "
                   f"selisih {selisih_a}"),
        "ok": "W08" in {p["id"] for p in blok_a["pola"]}
        and "W15b" not in {p["id"] for p in blok_a["pola"]}
        and set(peta_selisih) == {"W08", "W15b"}
        and peta_selisih["W08"].get("vonisBerkas") == "DITAHAN"
        and peta_selisih["W08"].get("vonisHitungUlang") == "TERBIT"
        and peta_selisih["W15b"].get("vonisBerkas") == "TERBIT"
        and peta_selisih["W15b"].get("vonisHitungUlang")
        == "DITAHAN GERBANG STATISTIK"})
    # --- (a-lanjutan) pencatatan selisih ke registri (temp) ---
    registri_tmp = tmp / "ERROR_REGISTRY.json"
    registri_asli = (Path(__file__).resolve().parent / "docs"
                     / "learning" / "ERROR_REGISTRY.json")
    _shutil.copyfile(registri_asli, registri_tmp)
    isi_0 = json.loads(registri_tmp.read_text(encoding="utf-8"))
    maks_sebelum = 0
    for _e0 in isi_0:
        try:
            maks_sebelum = max(
                maks_sebelum,
                int(str(_e0.get("id", "E-0")).lstrip("E-")))
        except (TypeError, ValueError):
            pass
    harap_id = [f"E-{maks_sebelum + 1:02d}",
                f"E-{maks_sebelum + 2:02d}"]
    ditulis_1 = _pw.rekam_selisih_ke_registri(
        selisih_a, path_registri=registri_tmp)
    isi_1 = json.loads(registri_tmp.read_text(encoding="utf-8"))
    ditulis_2 = _pw.rekam_selisih_ke_registri(
        selisih_a, path_registri=registri_tmp)
    isi_2 = json.loads(registri_tmp.read_text(encoding="utf-8"))
    judul_baru = {e.get("judul") for e in isi_1
                  if e.get("id") in ditulis_1}
    checks.append({
        "label": "(a) selisih tercatat ke registri: 2 entri baru "
                 "(dua nomor urut berikutnya sesudah nomor "
                 "maksimum salinan) klasifikasi "
                 "penegakan-gerbang; panggilan kedua tidak "
                 "menggandakan",
        "expected": f"ditulis {harap_id} (nomor maksimum salinan "
                    f"sebelum pencatatan E-{maks_sebelum:02d}); "
                    "2 judul selisih W08 + W15b; panggilan kedua "
                    "[] dan isi tidak berubah",
        "actual": (f"ditulis {ditulis_1}; judul baru "
                   f"{sorted(judul_baru)}; kedua {ditulis_2}; "
                   f"jumlah entri {len(isi_1)} -> {len(isi_2)}"),
        "ok": sorted(ditulis_1) == harap_id
        and len(judul_baru) == 2
        and any("W08" in j for j in judul_baru)
        and any("W15b" in j for j in judul_baru)
        and all(e.get("klasifikasi") == "penegakan-gerbang"
                for e in isi_1 if e.get("id") in ditulis_1)
        and ditulis_2 == []
        and len(isi_2) == len(isi_1)})

    # --- (b) gerbang tidak tersedia (pola T96) ---
    kunci = "GARMIN_STAT_VENV_PYTHON"
    lama_env = _os.environ.get(kunci)
    prev_tanpa_w08 = sorted(ids_live - {"W08"})
    _os.environ[kunci] = "/tidak-ada/venv/python"
    try:
        blok_b = _pw.compute_block(
            conn, terbit_sebelumnya=set(prev_tanpa_w08))
    finally:
        if lama_env is None:
            _os.environ.pop(kunci, None)
        else:
            _os.environ[kunci] = lama_env
    pg_b = blok_b.get("penegakanGerbang") or {}
    checks.append({
        "label": "(b) gerbang absen: W08 (baru) BELUM DIPERIKSA "
                 "dan tertahan; pola lama tetap terbit "
                 "(dipertahankan tanpa gerbang); blok tetap "
                 "terbentuk",
        "expected": "gerbangTersedia False; terbit = himpunan "
                    "id lama (10 saat ini); idBelumDiperiksa "
                    "berisi W08; idDipertahankanTanpaGerbang = "
                    "himpunan id lama",
        "actual": (f"tersedia {pg_b.get('gerbangTersedia')}; "
                   f"terbit {blok_b.get('jumlahTerbit')} "
                   f"{sorted(p['id'] for p in blok_b['pola'])}; "
                   f"belum {pg_b.get('idBelumDiperiksa')}; "
                   f"dipertahankan "
                   f"{len(pg_b.get('idDipertahankanTanpaGerbang') or [])}"),
        "ok": pg_b.get("gerbangTersedia") is False
        and blok_b.get("jumlahTerbit") == len(prev_tanpa_w08)
        and {p["id"] for p in blok_b["pola"]}
        == set(prev_tanpa_w08)
        and "W08" in (pg_b.get("idBelumDiperiksa") or [])
        and len(pg_b.get("idDipertahankanTanpaGerbang") or [])
        == len(prev_tanpa_w08)})

    # --- (c) validator kontrak ---
    out_live = []
    _sc._validasi_pola_wawasan(out_live,
                               {"polaWawasan": blok_live})
    blok_buruk = json.loads(json.dumps(blok_live))
    blok_buruk["pola"].append({
        "id": "W15b",
        "label": "Detak rata-rata olahraga: sesudah hari "
                 "istirahat vs sesudah hari latihan",
        "kalimat": "Detak rata-rata olahraga sesudah hari "
                   "istirahat cenderung lebih tinggi daripada "
                   "sesudah hari latihan.",
        "kalimatEksplisit": True,
        "kutipan": "Ini pola yang berulang di datamu: Detak "
                   "rata-rata olahraga sesudah hari istirahat "
                   "cenderung lebih tinggi daripada sesudah hari "
                   # Fixture blok buruk T114 — statistik
                   # W15b karangan untuk membuktikan validator
                   # menolaknya; bukan ekspektasi data live.
                   # IZIN-BEKU-SINTETIS
                   "latihan. (dari 29 pasangan hari).",
        "kekuatan": -0.22,
        "sk95": [-0.54, 0.16],
        "pFdr": 0.4338,
        "jumlahPasangan": 29,
        "asal": "Laporan Wawasan Pertama, temuan 1.12"})
    blok_buruk["jumlahTerbit"] = len(blok_buruk["pola"])
    blok_buruk["jumlahDitahan"] = (blok_buruk["jumlahDiuji"]
                                   - blok_buruk["jumlahTerbit"])
    out_buruk = []
    _sc._validasi_pola_wawasan(out_buruk,
                               {"polaWawasan": blok_buruk})
    out_kosong = []
    _sc._validasi_pola_wawasan(out_kosong, {})
    checks.append({
        "label": "(c) validator kontrak: blok live 0 "
                 "pelanggaran; blok buruk (W15b disisipkan "
                 "sebagai terbit) melanggar ambang + gerbang; "
                 "snapshot lama tanpa blok tetap sah (0)",
        "expected": "live 0; buruk >= 3 pelanggaran menyebut "
                    "W15b; tanpa blok 0",
        "actual": (f"live {out_live}; buruk {out_buruk}; tanpa "
                   f"blok {out_kosong}"),
        "ok": out_live == []
        and len(out_buruk) >= 3
        and any("W15b" in v for v in out_buruk)
        and out_kosong == []})
    return _result("T114", "polaWawasan keluarga W: fixture — "
                   "vonis berkas salah tidak mengubah blok + "
                   "selisih tercatat; gerbang absen menahan pola "
                   "baru tanpa mencabut pola lama; validator "
                   "kontrak menegakkan ambang + gerbang (D138-G)",
                   "Data", checks, t)
