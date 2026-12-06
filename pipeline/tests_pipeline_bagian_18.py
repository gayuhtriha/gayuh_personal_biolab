# Bagian 18 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t84(conn):
    """T84 (Agen ke-10, D92-G) — Integrasi snapshot: blok
    payload identik dengan hitung ulang dari DB run ini; kontrak
    skema 0 pelanggaran untuk blok ini; setiap angka di narasi
    (di luar kutipan pola verbatim) tertelusur ke fakta
    aktivitasnya; kata terlarang absen dari semua narasi."""
    t = time.time()
    import re as _re
    import analisis_pasca_olahraga as apo
    import schema_contract
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T84", "Integrasi snapshot analisis "
                       "pasca-olahraga (D92-G)", "Data", checks, t)
    blok = snap.get("analisisPascaOlahraga") or {}
    try:
        import config_store as _cs
        cfg_live = _cs.read_config()
    except Exception:
        cfg_live = json.loads(
            (GARMIN_HOME / "config.json").read_text(
                encoding="utf-8"))
    ulang = apo.compute_block(conn, snap, cfg_live)
    # Keadaan akhir SI-21 (D145-G; keputusan kontrak tes user
    # 2026-12-03 13:44): shim delta pensiun P5 dicabut —
    # transisi sudah tuntas, jadi blok wajib IDENTIK PENUH
    # termasuk sub-blok gerbangPola, dan keadaan akhirnya
    # diasertikan langsung: gerbangPola menilai 16 pola,
    # P5 absen, himpunan TERBIT sama.
    gp = ulang.get("gerbangPola") or {}
    ids_gp = {p.get("id") for p in gp.get("pola") or []}
    terbit_gp = {p.get("id") for p in gp.get("pola") or []
                 if p.get("statusAkhir") == "TERBIT"}
    gp_simpan = blok.get("gerbangPola") or {}
    terbit_simpan = {p.get("id") for p in gp_simpan.get("pola")
                     or [] if p.get("statusAkhir") == "TERBIT"}
    checks.append({
        "label": "blok payload == hitung ulang DB run ini "
                 "(identitas penuh termasuk gerbangPola)",
        "expected": "identik persis; gerbangPola 16 pola, "
                    "P5 absen, himpunan TERBIT sama",
        "actual": ("identik" if blok == ulang else
                   f"BERBEDA (payload {len(blok.get('perAktivitas') or {})} "
                   f"vs ulang {len(ulang.get('perAktivitas') or {})} "
                   f"aktivitas; gerbangPola ulang {len(ids_gp)} "
                   f"pola, P5 "
                   f"{'ada' if 'P5' in ids_gp else 'absen'}; "
                   f"TERBIT sama {terbit_gp == terbit_simpan})"),
        "ok": blok == ulang and bool(blok)
        and len(ids_gp) == 16 and "P5" not in ids_gp
        and terbit_gp == terbit_simpan})
    langgar = [v for v in schema_contract.validate_snapshot(snap)
               if "analisisPascaOlahraga" in v]
    checks.append({
        "label": "kontrak skema: 0 pelanggaran untuk blok ini",
        "expected": "0",
        "actual": f"{langgar}",
        "ok": not langgar})

    def _angka_teks(teks):
        out = []
        sisa = _re.sub(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?",
                       lambda m: " "
                       + m.group(0).replace(".", "")
                       .replace(",", ".") + " ", teks)
        for m in _re.finditer(r"\d+(?:,\d+)?", sisa):
            try:
                out.append(float(m.group(0).replace(",", ".")))
            except ValueError:
                pass
        return out

    def _angka_fakta(obj, kumpul):
        if isinstance(obj, bool):
            return
        if isinstance(obj, (int, float)):
            kumpul.append(float(obj))
        elif isinstance(obj, dict):
            for v in obj.values():
                _angka_fakta(v, kumpul)
        elif isinstance(obj, list):
            for v in obj:
                _angka_fakta(v, kumpul)

    takter = []
    for aid, e in (blok.get("perAktivitas") or {}).items():
        nar = e.get("narasi") or ""
        for r in e.get("polaRujukan") or []:
            nar = nar.replace(r.get("kutipan") or "", " ")
        fakta_angka = []
        _angka_fakta(e.get("fakta") or {}, fakta_angka)
        for x in _angka_teks(nar):
            if not any(abs(x - f) <= 0.51 for f in fakta_angka):
                takter.append(f"{aid}: {x}")
    checks.append({
        "label": "angka narasi tertelusur ke fakta aktivitas "
                 "(di luar kutipan pola verbatim)",
        "expected": "0 angka tak tertelusur",
        "actual": f"{takter[:6]}",
        "ok": not takter})
    kotor = [aid for aid, e in
             (blok.get("perAktivitas") or {}).items()
             if any(k in (e.get("narasi") or "").lower()
                    for k in apo.KATA_TERLARANG_NARASI)]
    checks.append({
        "label": "kata terlarang medis/sebab-akibat absen dari "
                 "semua narasi",
        "expected": "0 aktivitas",
        "actual": f"{kotor}",
        "ok": not kotor})
    return _result("T84", "Integrasi snapshot analisis "
                   "pasca-olahraga: deterministik, kontrak, "
                   "narasi tertelusur (D92-G)", "Data", checks, t)


def test_t85(conn):
    """T85 (Usulan agen ke-10 081, D94-G) — Penyimpanan seri
    rincian persisten: (a) tanpa tabel/seri tersimpan, analisis
    tetap jalan dan zona jujur kosong; (b) upsert + muat
    bolak-balik tabel activity_series; seri kosong tidak
    disimpan; (c) analisis memakai seri tersimpan sebagai
    cadangan (zona terisi, alasan zona hilang); (d) seri
    snapshot run ini selalu menang atas cadangan tersimpan."""
    t = time.time()
    import analisis_pasca_olahraga as apo
    import history_store as hs
    checks = []
    fx = _fx_apo_conn()
    try:
        blok0 = apo.compute_block(fx, _FX_APO_SNAP, _FX_APO_CFG)
        z0 = blok0["perAktivitas"]["3"]["fakta"]["zonaDetak"]
        checks.append({
            "label": "tanpa seri tersimpan: zona aktivitas 3 "
                     "kosong (tidak dikarang)",
            "expected": "zonaDetak None",
            "actual": f"{z0}",
            "ok": z0 is None})
        hs.ensure_integrity_schema(fx)
        seri = [{"dist": float(i * 100), "hr": 150,
                 "speed": 2.8, "elev": 10.0, "cadence": 80,
                 "power": None} for i in range(40)]
        simpan = hs.upsert_activity_series(
            fx, 3, seri, "uji", "2026-11-09T00:00:00+07:00")
        tolak = hs.upsert_activity_series(
            fx, 4, [], "uji", "2026-11-09T00:00:00+07:00")
        fx.commit()
        muat = hs.muat_activity_series(fx)
        checks.append({
            "label": "upsert + muat: 40 titik aktivitas 3 "
                     "tersimpan; seri kosong ditolak tanpa baris",
            "expected": "simpan True; tolak False; muat hanya "
                        "id 3 dengan 40 titik",
            "actual": (f"simpan {simpan}; tolak {tolak}; "
                       f"muat { {k: len(v) for k, v in muat.items()} }"),
            "ok": simpan is True and tolak is False
            and set(muat.keys()) == {"3"} and len(muat["3"]) == 40})
        blok1 = apo.compute_block(fx, _FX_APO_SNAP, _FX_APO_CFG)
        e3 = blok1["perAktivitas"]["3"]
        z1 = e3["fakta"]["zonaDetak"] or {}
        checks.append({
            "label": "cadangan tersimpan dipakai: zona aktivitas "
                     "3 terisi 'sedang' 100% (150/195) dan alasan "
                     "seri hilang dari status",
            "expected": "zonaDominan sedang; persen 100.0; tanpa "
                        "alasan seri",
            "actual": (f"{z1}; alasan {e3['alasanStatus']}"),
            "ok": z1.get("zonaDominan") == "sedang"
            and z1.get("persenDominan") == 100.0
            and not any("seri detak" in a
                        for a in e3["alasanStatus"])})
        snap_menang = dict(_FX_APO_SNAP)
        snap_menang["activityDetails"] = {"3": {"series": [
            {"dist": float(i * 100), "hr": 100, "speed": 2.8,
             "elev": 10.0, "cadence": 80, "power": None}
            for i in range(40)]}}
        blok2 = apo.compute_block(fx, snap_menang, _FX_APO_CFG)
        z2 = blok2["perAktivitas"]["3"]["fakta"]["zonaDetak"] or {}
        checks.append({
            "label": "seri snapshot menang atas cadangan: zona "
                     "dari seri snapshot (100/195) = 'sangat "
                     "ringan', bukan dari simpanan (150)",
            "expected": "zonaDominan sangat ringan",
            "actual": f"{z2.get('zonaDominan')}",
            "ok": z2.get("zonaDominan") == "sangat ringan"})
    finally:
        fx.close()
    return _result("T85", "Seri rincian persisten: simpan, "
                   "muat, cadangan analisis, snapshot menang "
                   "(D94-G)", "Data", checks, t)


def test_t86(conn):
    """T86 (Usulan agen ke-10 081, D94-G) — Backfill seri dari
    simpanan lokal TIDAK mengarang: (a) payload mentah lokal
    diurai dengan logika descriptor + pembulatan D31 yang sama
    seperti build; (b) isi hanya dari snapshot & raw yang ada —
    aktivitas tanpa payload tetap tanpa seri; (c) jalan kedua
    idempoten (0 isian baru); (d) berkas raw hilang dilewati,
    bukan dikarang."""
    t = time.time()
    import tempfile
    from pathlib import Path as _P
    import activity_series_backfill as bf
    import history_store as hs
    checks = []
    fx = _fx_apo_conn()
    try:
        hs.ensure_integrity_schema(fx)
        fx.execute(
            "CREATE TABLE raw_responses (endpoint TEXT,"
            " params TEXT, data_start TEXT, data_end TEXT,"
            " fetched_at TEXT, http_status INTEGER,"
            " size_bytes INTEGER, sha256 TEXT, file TEXT,"
            " note TEXT)")
        with tempfile.TemporaryDirectory() as td:
            raw_dir = _P(td)
            (raw_dir / "files").mkdir()
            payload = {
                "metricDescriptors": [
                    {"key": "sumDistance", "metricsIndex": 0},
                    {"key": "directHeartRate", "metricsIndex": 1}],
                "activityDetailMetrics": [
                    {"metrics": [float(i * 100), 150.4]}
                    for i in range(35)]}
            (raw_dir / "files" / "uji.json").write_text(
                json.dumps(payload), encoding="utf-8")
            fx.execute(
                "INSERT INTO raw_responses VALUES"
                " ('/activity-service/activity/2/details', NULL,"
                " NULL, NULL, '2026-11-01T00:00:00+07:00', 200,"
                " 100, 'x', 'files/uji.json', NULL)")
            fx.execute(
                "INSERT INTO raw_responses VALUES"
                " ('/activity-service/activity/5/details', NULL,"
                " NULL, NULL, '2026-11-01T00:00:00+07:00', 200,"
                " 100, 'x', 'files/hilang.json', NULL)")
            fx.commit()
            snap_fx = {"asOf": "2026-11-09T00:00:00+07:00",
                       "activityDetails": {"1": {"series": [
                           {"dist": 0.0, "hr": 120, "speed": 2.0,
                            "elev": 5.0, "cadence": 70,
                            "power": None} for _ in range(31)]}}}
            lap = bf.apply_backfill(fx, snap_fx, raw_dir,
                                    "2026-11-09T00:00:00+07:00")
            muat = hs.muat_activity_series(fx)
            checks.append({
                "label": "isian hanya dari yang ada: snapshot "
                         "mengisi id 1, raw mengisi id 2; id 3/4/5 "
                         "tetap tanpa seri (raw id 5 berkasnya "
                         "hilang -> dilewati)",
                "expected": "snapshot [1]; raw [2]; muat {1, 2}",
                "actual": (f"{lap}; muat "
                           f"{sorted(muat.keys(), key=int)}"),
                "ok": lap["dariSnapshot"] == ["1"]
                and lap["dariRaw"] == ["2"]
                and set(muat.keys()) == {"1", "2"}})
            titik2 = muat["2"]
            checks.append({
                "label": "uraian raw = logika build: 35 titik, "
                         "hr 150,4 dibulatkan D31 menjadi 150, "
                         "dist kumulatif utuh",
                "expected": "35 titik; hr semua 150; dist "
                            "terakhir 3400.0",
                "actual": (f"{len(titik2)} titik; hr "
                           f"{ {p['hr'] for p in titik2} }; "
                           f"dist {titik2[-1]['dist']}"),
                "ok": len(titik2) == 35
                and all(p["hr"] == 150 for p in titik2)
                and titik2[-1]["dist"] == 3400.0})
            lap2 = bf.apply_backfill(fx, snap_fx, raw_dir,
                                     "2026-11-09T00:00:00+07:00")
            checks.append({
                "label": "jalan kedua idempoten: 0 isian baru",
                "expected": "snapshot []; raw []",
                "actual": f"{lap2}",
                "ok": lap2["dariSnapshot"] == []
                and lap2["dariRaw"] == []})
    finally:
        fx.close()
    return _result("T86", "Backfill seri lokal: urai persis "
                   "build, isi hanya yang ada, idempoten "
                   "(D94-G)", "Data", checks, t)


def test_t87(conn):
    """T87 (Usulan agen ke-10 082, D95-G) — Ringkasan fakta
    olahraga di konteks chat: (a) blok analisisOlahraga ada
    dengan header persis dan baris <= batas; (b) angka beban
    baris aktivitas cocok dengan blok analisisPascaOlahraga
    snapshot; (c) ringkasan per jenis memuat jumlah yang cocok;
    (d) total konteks tetap di bawah anggaran 8.000 token."""
    t = time.time()
    import chat_context as cc
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T87", "Konteks chat: ringkasan fakta "
                       "olahraga (D95-G)", "Data", checks, t)
    ctx = cc.bangun_konteks(snap, conn)
    ao = ctx.get("analisisOlahraga") or {}
    baris = (ao.get("terbaru") or "").splitlines()
    checks.append({
        "label": "blok analisisOlahraga: header persis, baris "
                 "data <= MAKS_ANALISIS_TERBARU, aturan terbit",
        "expected": f"header {cc.HEADER_ANALISIS[:30]}...; "
                    f"<= {cc.MAKS_ANALISIS_TERBARU} baris",
        "actual": (f"header {baris[0][:30] if baris else '-'}; "
                   f"baris data {len(baris) - 1 if baris else 0}; "
                   f"aturan {'ada' if ao.get('aturan') else 'tidak'}"),
        "ok": bool(baris) and baris[0] == cc.HEADER_ANALISIS
        and 0 < len(baris) - 1 <= cc.MAKS_ANALISIS_TERBARU
        and bool(ao.get("aturan"))})
    blok = snap.get("analisisPascaOlahraga") or {}
    target = None
    for e in (blok.get("perAktivitas") or {}).values():
        if e.get("tanggal") == "2026-11-24":
            target = e
            break
    baris_24 = next((b for b in baris
                     if b.startswith("2026-11-24|")), "")
    sel_24 = baris_24.split("|")
    beban_blok = ((target or {}).get("fakta") or {}).get(
        "ringkasan", {}).get("beban")
    checks.append({
        "label": "baris 24 Nov: beban di konteks == beban blok "
                 "analisis snapshot",
        "expected": f"{cc._fmt(beban_blok)}",
        "actual": f"{sel_24[2] if len(sel_24) > 2 else '-'}",
        "ok": target is not None and len(sel_24) > 8
        and sel_24[2] == cc._fmt(beban_blok)
        and sel_24[1] == target.get("jenis")})
    n_raket = sum(1 for e in (blok.get("perAktivitas") or {})
                  .values()
                  if e.get("kategoriLabel") == "Raket & Padel")
    baris_jenis = (ao.get("ringkasanJenis") or "").splitlines()
    baris_raket = next((b for b in baris_jenis
                        if b.startswith("Raket & Padel|")), "")
    checks.append({
        "label": "ringkasan jenis: jumlah 'Raket & Padel' == "
                 "jumlah entri blok analisis",
        "expected": f"{n_raket}",
        "actual": (baris_raket.split("|")[1]
                   if "|" in baris_raket else "-"),
        "ok": bool(baris_raket)
        and baris_raket.split("|")[1] == str(n_raket)
        and n_raket > 0})
    checks.append({
        "label": "anggaran tetap: perkiraan token konteks "
                 "dengan blok baru < 8.000",
        "expected": "< 8000",
        "actual": f"{ctx['perkiraanToken']}",
        "ok": ctx["perkiraanToken"] < cc.ANGGARAN_TOKEN})
    return _result("T87", "Konteks chat: ringkasan fakta "
                   "olahraga padat + anggaran terjaga (D95-G)",
                   "Data", checks, t)


def test_t88(conn):
    """T88 (Usulan agen ke-10 082, D95-G) — Pemeriksa angka
    menelusuri klaim beban aktivitas dari konteks chat:
    (a) indeks tambahan memuat (beban_aktivitas, tanggal)
    dengan nilai blok analisis; (b) klaim benar = cocok;
    (c) klaim melenceng = dikoreksi ke nilai data di teks
    final; (d) frasa 'rasio beban' tetap metrik acwr, tidak
    tertukar dengan beban aktivitas."""
    t = time.time()
    import cek_angka as ca
    import chat_context as cc
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T88", "Pemeriksa angka: beban aktivitas "
                       "tertelusur (D95-G)", "Perhitungan",
                       checks, t)
    ctx = cc.bangun_konteks(snap, conn)
    idx = ca.indeks_dari_konteks_chat(ctx)
    acuan = idx.get(("beban_aktivitas", "2026-11-24"))
    checks.append({
        "label": "indeks konteks: beban aktivitas 24 Nov "
                 "tertelusur dari analisisOlahraga",
        "expected": "(129.1, konteksChat.analisisOlahraga)",
        "actual": f"{acuan}",
        "ok": acuan is not None and abs(acuan[0] - 129.1) < 1e-9
        and acuan[1] == "konteksChat.analisisOlahraga"})
    benar = ca.periksa_jawaban(
        "Beban aktivitas tenis pada 24 November 2026 adalah "
        "129,1.", snap, indeks_tambahan=idx)
    vonis_b = [v for v in benar["vonis"]
               if v["metrik"] == "beban_aktivitas"]
    checks.append({
        "label": "klaim beban benar: vonis cocok",
        "expected": "1 vonis beban_aktivitas = cocok",
        "actual": f"{[(v['nilai'], v['vonis']) for v in vonis_b]}",
        "ok": len(vonis_b) == 1 and vonis_b[0]["vonis"] == "cocok"})
    salah = ca.periksa_jawaban(
        "Beban aktivitas tenis pada 24 November 2026 adalah "
        "200,0.", snap, indeks_tambahan=idx)
    vonis_s = [v for v in salah["vonis"]
               if v["metrik"] == "beban_aktivitas"]
    checks.append({
        "label": "klaim beban melenceng: dikoreksi ke 129,1 di "
                 "teks final",
        "expected": "vonis melenceng/dikoreksi; teks final "
                    "memuat 129,1",
        "actual": (f"{[(v['vonis'], v['tindakan']) for v in vonis_s]}; "
                   f"final: {salah['teksFinal']}"),
        "ok": len(vonis_s) == 1
        and vonis_s[0]["vonis"] == "melenceng"
        and vonis_s[0]["tindakan"] == "dikoreksi"
        and "129,1" in salah["teksFinal"]})
    acwr = ca.periksa_jawaban("Rasio beban saya 0,16.", snap,
                              indeks_tambahan=idx)
    metrik_acwr = [v["metrik"] for v in acwr["vonis"]
                   if v["nilai"] == 0.16]
    checks.append({
        "label": "frasa 'rasio beban' tetap acwr (tidak "
                 "tertukar beban aktivitas)",
        "expected": "metrik acwr",
        "actual": f"{metrik_acwr}",
        "ok": metrik_acwr == ["acwr"]})
    return _result("T88", "Pemeriksa angka: beban aktivitas "
                   "tertelusur + koreksi + leksikon spesifik "
                   "(D95-G)", "Perhitungan", checks, t)
