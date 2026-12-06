# Bagian 27 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t128(conn):
    """T128 (SI-21 + SI-29 + SI-30, D142-G): (a) SI-21: P5
    absen dari hitung_semua keluarga P dan dari pasangan
    gerbang siklus; POLA_DIPENSIUNKAN memuat catatan metodis
    P5; W08 tetap terdaftar di pasangan wawasan (tidak
    disentuh); (b) SI-29: sync.py mempromosikan
    tests_payload.json pada langkah terbit sukses; sejak
    tindak lanjut D143-G payload utuh TIDAK lagi disuntikkan
    ke snapshot — inject & build_snapshot hanya menanam
    ringkasan ramping {syncLog} (jalur muat-hasil Space,
    E-21) dan pendamping menjadi satu-satunya sumber hasil
    tes; konsistensi pendamping <-> snapshot tersimpan
    diperiksa mengikuti bentuk bloknya (warisan penuh ==
    pendamping; ramping = id syncLog sama); (c) SI-30: eksternalisasi pada salinan snapshot
    tersimpan — berkas per-aktivitas sha-256 cocok seriesRef,
    seri identik seri tertanam asli, snapshot menyusut, dan
    validator kontrak bersih dari pelanggaran seriesRef.
    Perbaikan kabel lingkungan (D144-G, diagnosis
    MSG-GBG-20261203-044): berkas kode dibaca dari KODE_HOME;
    pendamping gugur ke terbitan sebelumnya di rumah kode saat
    gerbang berjalan; simulasi (c) menanam kembali seri dari
    berkas pendamping (salinan temp, sha diverifikasi) karena
    snapshot tersimpan kini berbentuk seriesRef. Asersi tetap."""
    t = time.time()
    import hashlib as _hl
    import penghubung_kejadian as pk
    import periksa_pola as pp
    checks = []
    hasil, _meta = pk.hitung_semua(conn)
    ids = [h["id"] for h in hasil]
    pas = pp.pasangan_penghubung(conn)[0]
    pas_w = pp.pasangan_wawasan(conn)
    checks.append({
        "label": "(a) P5 pensiun dari uji + siklus; W08 utuh",
        "expected": "P5 absen dua-duanya; registri pensiun ada;"
                    " W08 ada di pasangan wawasan",
        "actual": (f"P5 di uji {'ada' if 'P5' in ids else 'absen'}"
                   f"; di gerbang "
                   f"{'ada' if 'P5' in pas else 'absen'}; "
                   f"pensiun "
                   f"{'ada' if 'P5' in pk.POLA_DIPENSIUNKAN else 'absen'}"
                   f"; W08 {'ada' if 'W08' in pas_w else 'absen'}"),
        "ok": "P5" not in ids and "P5" not in pas
        and "P5" in pk.POLA_DIPENSIUNKAN
        and "W08" in (pk.POLA_DIPENSIUNKAN["P5"]
                      ["catatanMetodis"])
        and "W08" in pas_w})
    src_sync = _sumber_logis("sync.py")
    src_bs = _sumber_logis("build_snapshot.py")
    pendamping = GARMIN_HOME / "tests_payload.json"
    if not pendamping.exists():
        # Di dalam gerbang sinkron pendamping run ini baru terbit
        # SESUDAH gerbang; sumber sah saat gerbang berjalan =
        # pendamping terbitan sebelumnya di rumah kode (berpasangan
        # dengan snapshot tersimpan/staging dari sinkron yang sama).
        # Diagnosis MSG-GBG-20261203-044, D144-G.
        pendamping = KODE_HOME / "tests_payload.json"
    snap_path = GARMIN_HOME / "snapshot.json"
    konsisten = None
    if pendamping.exists() and snap_path.exists():
        try:
            isi_pendamping = json.loads(pendamping.read_text(
                encoding="utf-8"))
            blok = (json.loads(snap_path.read_text(
                encoding="utf-8")).get("pipelineTests") or {})
            if "results" in blok:
                # Blok warisan penuh (snapshot pra-D143-G):
                # gigi lama — isi terparse identik.
                konsisten = isi_pendamping == blok
            elif isinstance(blok.get("syncLog"), list):
                # Blok ramping D143-G: id syncLog sama urutannya.
                konsisten = (
                    [e.get("id") for e in blok["syncLog"]]
                    == [e.get("id")
                        for e in isi_pendamping.get("syncLog")
                        or []])
            else:
                konsisten = True
        except Exception:
            konsisten = False
    checks.append({
        "label": "(b) SI-29 penutup (D143-G): pendamping "
                 "satu-satunya sumber hasil tes; snapshot "
                 "hanya ringkasan ramping {syncLog}",
        "expected": "promosi pendamping ada; inject utuh & "
                    "tanam utuh absen; inject ramping sync.py + "
                    "build_snapshot ada; pendamping sah; "
                    "konsisten True bila berkas ada",
        "actual": (f"promosi "
                   f"{'ada' if 'tests_payload.json' in src_sync else 'absen'}"
                   f"; inject utuh "
                   f"{'ada' if '\"pipelineTests\": payload' in src_sync else 'absen'}"
                   f"; ramping sync "
                   f"{'ada' if '\"syncLog\": (payload or {}).get(\"syncLog\")' in src_sync else 'absen'}"
                   f"; tanam utuh build "
                   f"{'ada' if 'snap[\"pipelineTests\"] = tests_pipeline.run_all' in src_bs else 'absen'}"
                   f"; ramping build "
                   f"{'ada' if '\"syncLog\": _payload_tes.get(\"syncLog\")' in src_bs else 'absen'}"
                   f"; pendamping "
                   f"{'ada' if pendamping.exists() else 'absen'}; "
                   f"konsisten {konsisten}"),
        "ok": "tests_payload.json" in src_sync
        and '"pipelineTests": payload' not in src_sync
        and '"syncLog": (payload or {}).get("syncLog")' in src_sync
        and 'snap["pipelineTests"] = tests_pipeline.run_all'
        not in src_bs
        and '"syncLog": _payload_tes.get("syncLog")' in src_bs
        and pendamping.exists()
        and konsisten is not False})
    import build_snapshot as bs
    import schema_contract as sc
    import tempfile
    from pathlib import Path as _P
    ok30 = False
    detail30 = "snapshot tersimpan tidak ada"
    if snap_path.exists():
        snap_asli = json.loads(snap_path.read_text(
            encoding="utf-8"))
        with tempfile.TemporaryDirectory() as td:
            salinan = json.loads(json.dumps(snap_asli))
            # Sejak SI-30 terbit, snapshot tersimpan membawa
            # seriesRef (seri di berkas pendamping), bukan seri
            # tertanam. Simulasi menyalin berkas seri pendamping ke
            # folder temp (sha wajib cocok seriesRef) lalu menanam
            # serinya kembali, agar mekanisme eksternalisasi diuji
            # ujung-ke-ujung persis seperti keadaan pra-SI-30;
            # asersi (identik + sha cocok + susut + 0 pelanggaran)
            # tidak berubah (diagnosis MSG-GBG-20261203-044,
            # D144-G). Snapshot warisan berseri tertanam lolos apa
            # adanya tanpa penanaman ulang.
            folder_seri_sumber = GARMIN_HOME / "seri_aktivitas"
            if not folder_seri_sumber.exists():
                folder_seri_sumber = KODE_HOME / "seri_aktivitas"
            folder_salinan = _P(td) / "seri_sumber"
            tertanam = {}
            for aid, det in (salinan.get("activityDetails")
                             or {}).items():
                if not isinstance(det, dict):
                    continue
                if isinstance(det.get("series"), list) \
                        and det["series"]:
                    tertanam[aid] = det["series"]
                    continue
                ref = det.get("seriesRef")
                if not ref:
                    continue
                data = (folder_seri_sumber
                        / f"{aid}.json").read_bytes()
                if _hl.sha256(data).hexdigest() \
                        != ref.get("sha256"):
                    raise ValueError(
                        f"sha berkas seri pendamping {aid} "
                        f"tidak cocok seriesRef tersimpan")
                folder_salinan.mkdir(parents=True, exist_ok=True)
                (folder_salinan / f"{aid}.json").write_bytes(data)
                det["series"] = json.loads(data)["series"]
                det.pop("seriesRef", None)
                tertanam[aid] = det["series"]
            ukuran0 = len(json.dumps(
                salinan, ensure_ascii=False,
                separators=(",", ":")).encode())
            out_tmp = _P(td) / "snapshot.json"
            out_asli = bs.OUT
            bs.OUT = out_tmp
            try:
                res = bs.eksternalisasi_seri(salinan)
            finally:
                bs.OUT = out_asli
            ukuran1 = len(json.dumps(
                salinan, ensure_ascii=False,
                separators=(",", ":")).encode())
            cocok = res is not None and ukuran1 < ukuran0 - 100000
            for aid, det in (salinan.get("activityDetails")
                             or {}).items():
                ref = det.get("seriesRef")
                if not ref:
                    continue
                data = (_P(td) / "seri_aktivitas"
                        / f"{aid}.json").read_bytes()
                isi = json.loads(data)
                if _hl.sha256(data).hexdigest() != ref["sha256"] \
                        or isi["series"] != tertanam.get(aid):
                    cocok = False
            pel = [x for x in sc.validate_snapshot(salinan)
                   if "seriesRef" in x]
            ok30 = cocok and not pel
            detail30 = (f"ukuran {ukuran0} -> {ukuran1}; berkas "
                        f"{(res or {}).get('jumlahBerkas')}; "
                        f"pelanggaran seriesRef {len(pel)}")
    checks.append({
        "label": "(c) SI-30 eksternalisasi: seri identik di "
                 "berkas, sha cocok, snapshot menyusut",
        "expected": "identik + sha cocok + susut > 100 KB + "
                    "0 pelanggaran",
        "actual": detail30, "ok": ok30})
    return _result("T128", "Pensiun P5 (SI-21) + pendamping tes "
                   "(SI-29) + seri per-aktivitas (SI-30) "
                   "(D142-G)", "Perhitungan", checks, t)


def test_t129(conn):
    """T129 (SI-29 tindak lanjut, D143-G): blok pipelineTests
    KELUAR dari snapshot terbit. (a) Validasi kontrak: snapshot
    tersimpan apa adanya (blok warisan penuh), salinan tanpa
    blok, dan salinan berblok ramping {syncLog} — ketiganya
    0 pelanggaran. (b) Gerbang sinkron menilai hasil tes dari
    payload fase tes (payload["results"] di sync.py), BUKAN
    dari blok snapshot; simulasi decide_and_promote dengan
    inject ramping menghasilkan snapshot terbit yang bloknya
    hanya {syncLog} tanpa results. (c) Konsumen pipeline utuh:
    learning_cycle._hasil_tes_untuk_log membaca hasil dari
    berkas pendamping (== results pendamping, tidak kosong);
    apply_endpoint_dictionary tetap bekerja pada blok ramping.
    (d) Ukuran: mengganti blok warisan dengan bentuk ramping
    pada salinan snapshot tersimpan menyusutkan serialisasi
    secara besar. Ambang asal > 200.000 byte mengasumsikan
    berkas pendamping memuat suite PENUH; sejak WP-3 (D172-G)
    pendamping fase gerbang hanya memuat subset invarian
    (17 hasil), sehingga penyelarasan WP-10 menurunkan ambang
    ke > 30.000 byte (terukur 40.434) DITAMBAH asersi bahwa
    jumlah hasil pendamping tepat 17 invarian dan blok ramping
    tidak memuat results sama sekali — ketegasan setara pada
    desain resmi baru.

    Perbaikan kabel lingkungan (D144-G, diagnosis
    MSG-GBG-20261203-044): di dalam gerbang sinkron, pendamping
    dibaca dari terbitan sebelumnya di rumah kode (pendamping
    run berjalan baru terbit sesudah gerbang) dan bentuk warisan
    penuh direkonstruksi dari pendamping itu; berkas kode dibaca
    dari KODE_HOME, bukan GARMIN_HOME staging. Tidak ada asersi
    yang berubah."""
    t = time.time()
    checks = []
    snap_path = GARMIN_HOME / "snapshot.json"
    pendamping_path = GARMIN_HOME / "tests_payload.json"
    if not pendamping_path.exists():
        # Di dalam gerbang sinkron, pendamping run ini baru terbit
        # SESUDAH gerbang (langkah promosi). Sumber sah saat gerbang
        # berjalan = pendamping terbitan sebelumnya di rumah kode —
        # berkas yang sama yang dibaca learning_cycle.
        # _hasil_tes_untuk_log (diagnosis MSG-GBG-20261203-044,
        # D144-G). Aseri konsistensi pendamping<->snapshot yang
        # dikunci tes ini tidak berubah.
        pendamping_path = KODE_HOME / "tests_payload.json"
    ada = snap_path.exists() and pendamping_path.exists()
    if not ada:
        checks.append({
            "label": "(a-d) prasyarat berkas tersimpan",
            "expected": "snapshot.json + tests_payload.json ada",
            "actual": (f"snapshot "
                       f"{'ada' if snap_path.exists() else 'absen'}; "
                       f"pendamping "
                       f"{'ada' if pendamping_path.exists() else 'absen'}"),
            "ok": False})
        return _result("T129", "Blok tes keluar dari snapshot "
                       "(SI-29 tindak lanjut, D143-G)",
                       "Perhitungan", checks, t)
    import copy as _copy
    import schema_contract as sc
    snap = json.loads(snap_path.read_text(encoding="utf-8"))
    pendamping = json.loads(pendamping_path.read_text(
        encoding="utf-8"))
    # (a) tiga bentuk lolos validasi. Bentuk warisan penuh tidak
    # lagi terbaca dari snapshot tersimpan (transisi D143-G
    # tuntas: bloknya sudah ramping) — ia direkonstruksi dari
    # berkas pendamping, rumah sah muatan blok itu sejak D143-G;
    # muatan pendamping memang identik blok warisan (T128b).
    # Bentuk tertanam dulu juga melewati kamus endpoints (D31)
    # sebelum ditulis, jadi rekonstruksi menerapkan konversi
    # yang sama persis (idempoten, kamus tersimpan jadi biji).
    import build_snapshot as _bs_a
    s_penuh = _copy.deepcopy(snap)
    s_penuh["pipelineTests"] = _copy.deepcopy(pendamping)
    _bs_a.apply_endpoint_dictionary(s_penuh)
    v_penuh = sc.validate_snapshot(s_penuh)
    s_tanpa = _copy.deepcopy(snap)
    s_tanpa.pop("pipelineTests", None)
    v_tanpa = sc.validate_snapshot(s_tanpa)
    s_ramping = _copy.deepcopy(snap)
    s_ramping["pipelineTests"] = {
        "syncLog": (snap.get("pipelineTests") or {}).get("syncLog")}
    v_ramping = sc.validate_snapshot(s_ramping)
    checks.append({
        "label": "(a) validasi: warisan penuh / tanpa blok / "
                 "ramping — semua sah",
        "expected": "0 pelanggaran pada ketiga bentuk",
        "actual": (f"penuh {len(v_penuh)}; tanpa "
                   f"{len(v_tanpa)}; ramping {len(v_ramping)}"),
        "ok": not v_penuh and not v_tanpa and not v_ramping})
    # (b) gerbang dari payload + promosi ramping
    src_sync = _sumber_logis("sync.py")
    gerbang_payload = 'for res in payload["results"]' in src_sync
    import tempfile
    from pathlib import Path as _P
    promosi_ok = False
    detail_promosi = ""
    try:
        import sync as _sync_mod
        with tempfile.TemporaryDirectory() as td:
            kand = _P(td) / "snapshot.candidate.json"
            tujuan = _P(td) / "snapshot.json"
            dasar = _copy.deepcopy(snap)
            dasar.pop("pipelineTests", None)
            kand.write_text(json.dumps(
                dasar, ensure_ascii=False,
                separators=(",", ":")), encoding="utf-8")
            _sync_mod.decide_and_promote(
                kand, tujuan, [], [],
                {"pipelineTests": {
                    "syncLog": pendamping.get("syncLog")}})
            terbit = json.loads(tujuan.read_text(
                encoding="utf-8"))
            blok = terbit.get("pipelineTests") or {}
            promosi_ok = (set(blok.keys()) == {"syncLog"}
                          and blok.get("syncLog")
                          == pendamping.get("syncLog"))
            detail_promosi = (
                f"kunci blok terbit {sorted(blok.keys())}")
    except Exception as e:
        detail_promosi = f"simulasi promosi gagal: {e}"
    checks.append({
        "label": "(b) gerbang menilai payload fase tes; "
                 "promosi menanam blok ramping saja",
        "expected": "loop payload['results'] ada di sync.py; "
                    "snapshot terbit berblok tepat {syncLog}",
        "actual": (f"gerbang payload "
                   f"{'ada' if gerbang_payload else 'absen'}; "
                   f"{detail_promosi}"),
        "ok": gerbang_payload and promosi_ok})
    # (c) konsumen pipeline
    import learning_cycle as lc
    hasil_log = lc._hasil_tes_untuk_log()
    konsumen_ok = (bool(hasil_log)
                   and hasil_log == pendamping.get("results"))
    import build_snapshot as bs
    s_kamus = {"syncLog": [],
               "pipelineTests": {"syncLog": [
                   {"id": 1, "endpoints": ["ep-a", "ep-b"]}]}}
    try:
        bs.apply_endpoint_dictionary(s_kamus)
        kamus_ok = (s_kamus["pipelineTests"]["syncLog"][0]
                    .get("endpointIdx") == [0, 1])
    except Exception:
        kamus_ok = False
    checks.append({
        "label": "(c) konsumen: learning_cycle membaca "
                 "pendamping; kamus endpoints bekerja pada "
                 "blok ramping",
        "expected": "hasil log == results pendamping (tidak "
                    "kosong); endpointIdx [0, 1] terbentuk",
        "actual": (f"hasil log {len(hasil_log)} entri, "
                   f"sama pendamping {hasil_log == pendamping.get('results')}; "
                   f"kamus {'ok' if kamus_ok else 'gagal'}"),
        "ok": konsumen_ok and kamus_ok})
    # (d) ukuran: bentuk penuh kini direkonstruksi dari berkas
    # pendamping (lihat (a)) karena snapshot tersimpan sudah
    # ramping; ambang dan sifat yang diasertikan tidak berubah.
    def _ser(d):
        return len(json.dumps(d, ensure_ascii=False,
                              separators=(",", ":")).encode())
    susut = _ser(s_penuh) - _ser(s_ramping)
    n_hasil_pendamping = len(pendamping.get("results") or [])
    checks.append({
        "label": "(d) susut serialisasi blok penuh -> ramping "
                 "(bentuk penuh dari berkas pendamping subset "
                 "invarian WP-3)",
        "expected": "> 30.000 byte; pendamping tepat 17 hasil "
                    "invarian; blok ramping tanpa results",
        "actual": (f"{susut} byte; pendamping "
                   f"{n_hasil_pendamping} hasil; kunci ramping "
                   f"{sorted((s_ramping.get('pipelineTests') or {}).keys())}"),
        "ok": susut > 30000 and n_hasil_pendamping == 17
        and set((s_ramping.get("pipelineTests") or {}).keys())
        == {"syncLog"}})
    return _result("T129", "Blok tes keluar dari snapshot "
                   "(SI-29 tindak lanjut, D143-G)",
                   "Perhitungan", checks, t)


def test_t130(conn):
    """T130 (SI-32 tahap bayangan, D150-G) — Ukuran sampel
    efektif (ESS) gerbang pola, mode bayangan: (a) hitungan
    berjalan atas 46 pola (16 P + 30 W) dan bootstrap blok
    deterministik (benih tetap, subset dihitung dua kali
    identik); (b) bayangan murni: tampilKeUser False dan blok
    polaWawasan + penghubungKejadian yang dihitung live
    sebelum vs sesudah hitungan bayangan IDENTIK (vonis/terbit
    tidak berubah); (c) kewarasan ESS: 0 < nEfektif <= n untuk
    semua pola yang selangnya terhitung, dan vonis bayangan
    hanya memakai kosakata empat nilai yang dinyatakan;
    (d) konsistensi ringkasan: daftar berubahVonis pada
    ringkasan == hitung ulang dari perPola."""
    t = time.time()
    import hashlib
    import json as _json
    import ess_bayangan as eb
    import penghubung_kejadian as pk
    import pola_wawasan as pw
    checks = []

    def _hash_blok():
        bw = pw.compute_block(conn, berkas_vonis=False)
        bp = pk.compute_block(conn)
        mentah = _json.dumps(
            {"w": bw, "p": bp}, ensure_ascii=False,
            sort_keys=True).encode()
        return hashlib.sha256(mentah).hexdigest()

    hash_sebelum = _hash_blok()
    h = eb.hitung_bayangan(conn)
    hash_sesudah = _hash_blok()
    checks.append({
        "label": "(a) hitungan berjalan: 46 pola (16 P + 30 W)",
        "expected": "jumlahPola 46; perPola 46",
        "actual": (f"ringkasan {h['ringkasan']['jumlahPola']}; "
                   f"perPola {len(h['perPola'])}"),
        "ok": h["ringkasan"]["jumlahPola"] == 46
        and len(h["perPola"]) == 46})
    subset = {"P:P3a": [(1.0, 2.0), (2.0, 1.0), (3.0, 4.0),
                         (4.0, 3.0), (5.0, 6.0), (6.0, 5.0),
                         (7.0, 8.0), (8.0, 7.0), (9.0, 10.0),
                         (10.0, 9.0), (11.0, 12.0),
                         (12.0, 11.0)]}
    ok1, _a1, b1 = eb._bootstrap_blok(subset)
    ok2, _a2, b2 = eb._bootstrap_blok(subset)
    checks.append({
        "label": "(a2) bootstrap blok deterministik (benih "
                 "tetap)",
        "expected": "dua panggilan identik; selang terhitung",
        "actual": (f"tersedia {ok1}/{ok2}; identik {b1 == b2}; "
                   f"sk95 {b1.get('P:P3a', {}).get('sk95')}"),
        "ok": ok1 and ok2 and b1 == b2
        and b1.get("P:P3a", {}).get("sk95") is not None})
    checks.append({
        "label": "(b) bayangan murni: blok pola live identik "
                 "sebelum/sesudah + tampilKeUser False",
        "expected": "hash blok sama; mode bayangan",
        "actual": (f"hash sama {hash_sebelum == hash_sesudah}; "
                   f"mode {h.get('mode')}; tampil "
                   f"{h.get('tampilKeUser')}"),
        "ok": hash_sebelum == hash_sesudah
        and h.get("mode") == "bayangan"
        and h.get("tampilKeUser") is False})
    kosakata = {"TETAP LOLOS", "GAGAL BAYANGAN",
                "SUDAH GAGAL GERBANG", "TIDAK TERHITUNG"}
    waras = all(
        (b["nEfektif"] is None or 0 < b["nEfektif"] <= b["n"])
        and b["vonisBayangan"] in kosakata
        for b in h["perPola"])
    checks.append({
        "label": "(c) kewarasan ESS + kosakata vonis bayangan",
        "expected": "0 < nEfektif <= n; vonis dalam 4 nilai",
        "actual": (f"waras {waras}; vonis terpakai "
                   f"{sorted({b['vonisBayangan'] for b in h['perPola']})}"),
        "ok": waras})
    hitung_ulang = sorted(
        f"{b['keluarga']}:{b['id']}"
        for b in h["perPola"] if b["berubahVonis"])
    checks.append({
        "label": "(d) ringkasan berubahVonis == hitung ulang "
                 "perPola",
        "expected": "daftar sama persis",
        "actual": (f"ringkasan "
                   f"{sorted(h['ringkasan']['idBerubahVonis'])}; "
                   f"hitung ulang {hitung_ulang}"),
        "ok": sorted(h["ringkasan"]["idBerubahVonis"])
        == hitung_ulang})
    return _result("T130", "ESS bayangan gerbang pola "
                   "(SI-32 tahap bayangan, D150-G)",
                   "Perhitungan", checks, t)
