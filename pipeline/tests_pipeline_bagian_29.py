# Bagian 29 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _t136_catatan_revisi(blok_terbit, segar, tanggal_terbit):
    """Catatan informatif sub-cek (f) SI-76: ringkasan selisih
    blok radar terbitan sebelumnya vs hitung segar. Mengembalikan
    None bila identik. TIDAK PERNAH melempar: kegagalan hitung
    ringkasan menjadi catatan generik."""
    try:
        if _t136_sidik(blok_terbit) == _t136_sidik(segar):
            return None
        medan, tanggal = _t136_selisih(blok_terbit, segar)
        return ("CATATAN T136(f): blok radar terbitan sebelumnya "
                f"(target {tanggal_terbit}) berbeda dari hitung "
                "segar atas data run ini — medan berubah: "
                + (", ".join(medan) if medan else "-")
                + "; riwayat 28 hari berbeda pada tanggal: "
                + (", ".join(tanggal) if tanggal else "-")
                + " — konsisten dengan revisi riwayat Garmin "
                  "pada run ini (informatif; bukan kegagalan).")
    except Exception as e:
        return ("CATATAN T136(f): ringkasan selisih blok radar "
                f"tidak dapat dihitung ({e}); sinyal revisi "
                "riwayat tidak diringkas run ini (informatif; "
                "bukan kegagalan).")


def test_t136(conn):
    """T136 (SI-44, D154-G; diselaraskan WP-10 ke D173-G) —
    Radar konformal DESAIN BARU: substrat terkalibrasi v2,
    penjaga resolusi 1/(n+1) <= alpha, ambang kuantil
    terkalibrasi (hitung tangan), laju dasar 30 hari
    konsisten antar substrat/blok/hitung ulang, dan blok
    radar terbit identik dengan hitung segar compute_block.

    SI-76 (D168-G, keputusan user 2026-12-04 menyetujui
    Rancangan A): sub-cek (e) dua mode berlabel terbuka. Mode
    gerbang — penanda env GARMIN_GATE_KANDIDAT dipasang sync.py
    Fase 3 — (e) membandingkan blok radar snapshot KANDIDAT yang
    akan terbit vs hitung segar atas basis data kandidat, dengan
    tanggal target kandidat sendiri, sesudah prasyarat identitas
    (e0) yang gagal-tertutup (kandidat tak terverifikasi = FAIL
    berbunyi jelas; tidak pernah beralih diam-diam ke snapshot
    tersimpan). Mode live (tanpa penanda): perilaku pra-SI-76
    persis (tersimpan vs hitung segar). Sub-cek (f) informatif,
    khusus mode gerbang, menghitung perbandingan lama (terbitan
    sebelumnya vs hitung segar atas data kandidat) dan
    ketidakcocokannya menjadi medan `catatan` pada hasil tes —
    disalin sync.py ke sync_status.json, terpisah dari daftar
    peringatan — TIDAK PERNAH membuat T136 FAIL: sinyal revisi
    riwayat Garmin (yang lolos ambang S07) dipertahankan tanpa
    bunyi gerbang. Konvensi saluran catatan: hanya untuk fakta
    kelas revisi-data seperti ini; tes lain yang ingin memakai
    saluran catatan perlu usulan sendiri.

    D182-G: sub-cek (d) membandingkan laju dasar pada
    jendela SELARAS — blok & substrat masing-masing melawan
    hitung ulang pada jendelanya sendiri, plus tanggal
    anomali irisan kedua jendela — menggantikan kesetaraan
    tiga arah sejendela dan penangguhan kalibrasi D180-G
    untuk sub-cek ini; sub-cek lain tidak berubah."""
    t = time.time()
    checks = []
    dasar = Path(__file__).resolve().parent
    sub = json.loads((dasar / "docs" / "learning"
                      / "KONFORMAL_RADAR.json").read_text(
                          encoding="utf-8"))
    # Penyelarasan WP-10 (D173-G): substrat format lama
    # (nilai-p konformal LOO + BH retroaktif, hasilLOO /
    # hasilBerurutan) DICABUT resmi oleh D173-G dan diganti
    # desain radar baru — ambang kuantil terkalibrasi +
    # penjaga resolusi + e-values sekuensial + laju dasar
    # 30 hari. Sub-cek (a)-(d) di bawah menguji desain baru
    # dengan cakupan setara: bentuk substrat, penjaga
    # resolusi, hitung tangan ambang kuantil, dan konsistensi
    # laju dasar antar substrat/blok/hitung ulang.
    import konformal_radar as kr
    checks.append({
        "label": "(a) substrat desain baru terkalibrasi "
                 "(bukan substrat LOO lama)",
        "expected": "versi >= 2; mode=terkalibrasi; "
                    "tampilKeUser=True; metode memuat "
                    "penjagaResolusi + catatan desain lama "
                    "dihapus (LOO)",
        "actual": f"versi={sub.get('versi')}; mode="
                  f"{sub.get('mode')}; tampil="
                  f"{sub.get('tampilKeUser')}; metode="
                  f"{sorted((sub.get('metode') or {}).keys())}",
        "ok": (sub.get("versi") or 0) >= 2
        and sub.get("mode") == "terkalibrasi"
        and sub.get("tampilKeUser") is True
        and "penjagaResolusi" in (sub.get("metode") or {})
        and "LOO" in str((sub.get("metode") or {})
                         .get("desainLamaDihapus") or "")})
    amb_kecil = kr.ambang_konformal([float(i) for i in range(1, 10)],
                                    alpha=0.05)
    amb_besar = kr.ambang_konformal([float(i) for i in range(1, 101)],
                                    alpha=0.10)
    checks.append({
        "label": "(b) penjaga resolusi: n kalibrasi 9 pada "
                 "alpha 0,05 tertahan jujur; n 100 pada "
                 "alpha 0,10 aktif",
        "expected": "kecil: status kalibrasi_data, ambang "
                    "None, 1/10=0,1 > 0,05; besar: aktif",
        "actual": f"kecil {amb_kecil.get('status')}/"
                  f"{amb_kecil.get('ambang')}; besar "
                  f"{amb_besar.get('status')}",
        "ok": amb_kecil.get("status") == "kalibrasi_data"
        and amb_kecil.get("ambang") is None
        and kr.syarat_resolusi_terpenuhi(9, 0.05) is False
        and kr.syarat_resolusi_terpenuhi(100, 0.10) is True
        and amb_besar.get("status") == "aktif"})
    checks.append({
        "label": "(c) ambang kuantil hitung tangan: skor "
                 "1..100, alpha 0,10 -> peringkat "
                 "ceil(101 x 0,9) = 91 -> ambang 91,0",
        "expected": "ambang 91,0; peringkatKuantil 91",
        "actual": f"ambang {amb_besar.get('ambang')}; "
                  f"peringkat {amb_besar.get('peringkatKuantil')}",
        "ok": amb_besar.get("ambang") == 91.0
        and amb_besar.get("peringkatKuantil") == 91})
    ring = sub.get("ringkasan") or {}
    laju_sub = ring.get("lajuDasar30Hari") or {}
    snap_awal = json.loads((dasar / "snapshot.json").read_text(
        encoding="utf-8"))
    laju_blok = ((snap_awal.get("radarAnomali") or {})
                 .get("konformal") or {}).get("lajuDasar30Hari") or {}
    import config_store as _cs136
    evaluasi136 = kr.evaluasi_sekuensial(
        kr.kumpulkan_skor(conn, _cs136.read_config()))
    # D182-G (keputusan user 2026-12-05): sub-cek (d) tidak
    # lagi menuntut kesetaraan tiga arah pada jendela yang
    # sama persis — bentuk itu FAIL palsu setiap pergantian
    # hari (kasus #77: substrat berakhir pada hari lengkap
    # terakhir 2026-12-04, blok pada target snapshot
    # 2026-12-05, isi anomali sama-sama 2). Penangguhan
    # kalibrasi D180-G untuk (d) DIGANTI perbandingan jendela
    # selaras _t136d_bandingkan: blok vs hitung ulang pada
    # jendela blok, substrat vs hitung ulang pada jendela
    # substrat sendiri, dan tanggal anomali irisan kedua
    # jendela dibandingkan penuh. Isi tidak dilemahkan —
    # ketidakcocokan nyata di dalam jendela selaras tetap
    # FAIL; yang diselaraskan hanya batas tanggalnya.
    masalah_d = _t136d_bandingkan(sub, laju_blok, evaluasi136)
    checks.append({
        "label": "(d) laju dasar 30 hari konsisten pada "
                 "jendela selaras (blok & substrat masing-"
                 "masing == hitung ulang pada jendelanya; "
                 "tanggal anomali irisan sama persis)",
        "expected": "0 selisih pada ketiga kaki perbandingan",
        "actual": (f"substrat {laju_sub}; blok {laju_blok}; "
                   + ("; ".join(masalah_d[:3])
                      if masalah_d else "selaras")),
        "ok": not masalah_d
        and laju_blok.get("hariDinilai") is not None})
    import radar_anomali as ra
    import config_store as cs2
    cfg = cs2.read_config()
    snap = json.loads((dasar / "snapshot.json").read_text(
        encoding="utf-8"))
    catatan = None
    penanda = os.environ.get("GARMIN_GATE_KANDIDAT")
    if penanda:
        # --- Mode gerbang (SI-76, D168-G): (e) menilai artefak
        # yang persis akan terbit (kandidat), bukan terbitan
        # sebelumnya. Prasyarat identitas (e0) gagal-tertutup.
        kand_path = Path(penanda)
        kand = None
        masalah = None
        if not kand_path.exists():
            masalah = f"berkas kandidat tidak ada ({penanda})"
        else:
            try:
                kand = json.loads(kand_path.read_text(
                    encoding="utf-8"))
            except Exception as e:
                masalah = f"kandidat tidak terbaca ({e})"
        if kand is not None:
            acuan = _asof_date().isoformat()
            if kand.get("generatedForDate") != acuan:
                masalah = ("generatedForDate kandidat "
                           f"{kand.get('generatedForDate')} != "
                           f"tanggal acuan run {acuan}")
        checks.append({
            "label": "(e0) [mode gerbang] identitas snapshot "
                     "kandidat terverifikasi (penanda "
                     "GARMIN_GATE_KANDIDAT; gagal-tertutup)",
            "expected": "kandidat ada, terbaca, dan "
                        "generatedForDate == tanggal acuan run",
            "actual": masalah if masalah else
                      f"kandidat {kand_path.name}; "
                      f"generatedForDate="
                      f"{kand.get('generatedForDate')}",
            "ok": masalah is None})
        if masalah is None:
            segar = ra.compute_block(conn, cfg,
                                     kand["generatedForDate"])
            sama = (_t136_sidik(kand.get("radarAnomali"))
                    == _t136_sidik(segar))
            checks.append({
                "label": "(e) [mode gerbang: kandidat] blok "
                         "radar kandidat identik dengan hitung "
                         "segar (perilaku radar tidak berubah)",
                "expected": "JSON blok kandidat sama persis",
                "actual": f"identik={sama}",
                "ok": sama})
            # (f) informatif: perbandingan lama (terbitan
            # sebelumnya vs hitung segar atas data kandidat,
            # target milik terbitan sebelumnya — persis (e)
            # pra-SI-76). Ketidakcocokan TIDAK PERNAH FAIL;
            # hasilnya catatan revisi riwayat untuk sync_status.
            try:
                segar_lama = ra.compute_block(
                    conn, cfg, snap["generatedForDate"])
                catatan = _t136_catatan_revisi(
                    snap.get("radarAnomali"), segar_lama,
                    snap["generatedForDate"])
            except Exception as e:
                catatan = ("CATATAN T136(f): perbandingan blok "
                           "radar terbitan sebelumnya tidak "
                           f"dapat dihitung ({e}); sinyal revisi "
                           "riwayat tidak dinilai run ini "
                           "(informatif; bukan kegagalan).")
        else:
            checks.append({
                "label": "(e) [mode gerbang: kandidat] blok "
                         "radar kandidat identik dengan hitung "
                         "segar (perilaku radar tidak berubah)",
                "expected": "JSON blok kandidat sama persis",
                "actual": "tidak dijalankan — identitas kandidat "
                          "gagal (lihat (e0)); TIDAK beralih "
                          "diam-diam ke snapshot tersimpan "
                          "(gagal-tertutup)",
                "ok": False})
    else:
        # --- Mode live: perilaku pra-SI-76 persis (snapshot
        # tersimpan vs hitung segar atas basis data kini).
        segar = ra.compute_block(conn, cfg,
                                 snap["generatedForDate"])
        sama = (_t136_sidik(snap.get("radarAnomali"))
                == _t136_sidik(segar))
        checks.append({
            "label": "(e) [mode live: tersimpan] blok radar "
                     "terbit identik dengan hitung segar "
                     "(perilaku radar tidak berubah)",
            "expected": "JSON blok sama persis",
            "actual": f"identik={sama}",
            "ok": sama})
    hasil = _hasil_kalibrasi_hari_berjalan(
        "T136", "Kalibrasi konformal radar "
        "desain baru (SI-44, D173-G)",
        "Perhitungan", checks, t)
    if catatan:
        hasil["catatan"] = catatan
    return hasil


def test_t137(conn):
    """T137 (SI-45 tahap bayangan, D154-G) — Matrix profile
    seri detak intra-hari: verifikasi silang hitung kasar &
    diskord tertanam lulus, diskord teratas tercatat lengkap,
    substrat bayangan murni."""
    t = time.time()
    checks = []
    dasar = Path(__file__).resolve().parent
    sub = json.loads((dasar / "docs" / "learning"
                      / "PROFIL_BENTUK.json").read_text(
                          encoding="utf-8"))
    checks.append({
        "label": "(a) substrat bayangan murni, status terhitung",
        "expected": "mode=bayangan; tampilKeUser=False; "
                    "status=terhitung",
        "actual": f"mode={sub['mode']}; tampil="
                  f"{sub['tampilKeUser']}; status={sub['status']}",
        "ok": sub["mode"] == "bayangan"
        and sub["tampilKeUser"] is False
        and sub["status"] == "terhitung"})
    ver = sub["verifikasiSilang"]
    selisih_maks = ver["silangKasar"]["selisihProfilMaks"]
    idx_tanam = ver["diskordTertanam"]["indeksDitemukan"]
    pos_tanam = ver["diskordTertanam"]["posisiTanam"]
    checks.append({
        "label": "(b) verifikasi: selisih vs hitung kasar "
                 "< 1e-6 & diskord tertanam ditemukan ±15",
        "expected": "selisih < 1e-6; ditemukan 214 vs tanam "
                    "200; keduanya lolos",
        "actual": f"selisih={selisih_maks:.2e}; tertanam "
                  f"{idx_tanam} vs {pos_tanam}",
        "ok": ver["silangKasar"]["selisihProfilMaks"] < 1e-6
        and ver["silangKasar"]["lolos"] is True
        and ver["diskordTertanam"]["lolos"] is True
        and abs(ver["diskordTertanam"]["indeksDitemukan"]
                - ver["diskordTertanam"]["posisiTanam"]) <= 15})
    top = sub["diskordTeratas"][0]
    checks.append({
        "label": "(c) diskord teratas 2026-10-13 08:58–09:26 "
                 "skor 4,07 dengan penjelasan",
        "expected": "tanggal/jam/skor cocok; kalimat "
                    "penjelasan ada",
        "actual": f"{top['tanggal']} {top['mulai']}–"
                  f"{top['sampai']} skor {top['skor']}",
        "ok": top["tanggal"] == "2026-10-13"
        and top["mulai"] == "08:58"
        and top["sampai"] == "09:26"
        and abs(top["skor"] - 4.07) <= 0.05
        and len(sub["diskordTeratas"]) == 8
        and bool(top["kalimat"])})
    checks.append({
        "label": "(d) cakupan 64 hari & waktu jalan venv "
                 "tercatat wajar",
        "expected": "perHari 64; detikDiVenv < 60",
        "actual": f"perHari={len(sub['perHari'])}; "
                  f"detik={sub['detikDiVenv']}",
        "ok": len(sub["perHari"]) == 64
        and 0 < sub["detikDiVenv"] < 60})
    return _result("T137", "Profil bentuk intra-hari "
                   "(SI-45 tahap bayangan, D154-G)",
                   "Perhitungan", checks, t)


def test_t138(conn):
    """T138 (SI-43, D154-G) — Saringan refleksi multi-
    trajektori + konsensus atas 47 usulan tercatat: tab silang
    terhadap vonis gerbang konsisten, saringan tidak mengubah
    vonis apa pun (substrat internal murni)."""
    t = time.time()
    checks = []
    dasar = Path(__file__).resolve().parent
    sub = json.loads((dasar / "docs" / "learning"
                      / "REFLEKSI_USULAN.json").read_text(
                          encoding="utf-8"))
    checks.append({
        "label": "(a) substrat internal murni",
        "expected": "mode=penyaringan internal; "
                    "tampilKeUser=False",
        "actual": f"mode={sub['mode']}; tampil="
                  f"{sub['tampilKeUser']}",
        "ok": sub["mode"] == "penyaringan internal"
        and sub["tampilKeUser"] is False})
    ts = sub["tabSilangGerbang"]

    def _n(v):
        return len(v) if isinstance(v, list) else v

    total = (_n(ts["terbitDanLolosSaringan"])
             + _n(ts["terbitDanGugurSaringan"])
             + _n(ts["ditahanDanLolosSaringan"])
             + _n(ts["ditahanDanGugurSaringan"]))
    checks.append({
        "label": "(b) tab silang konsisten: 47 usulan = "
                 "21 terbit-lolos + 0 terbit-gugur + 5 "
                 "tertahan-lolos + 21 tertahan-gugur",
        "expected": "total 47; terbitGugur 0",
        "actual": f"total={total}; terbitGugur="
                  f"{_n(ts['terbitDanGugurSaringan'])}; "
                  f"lolos={sub['jumlahLolosSaringan']}",
        "ok": sub["jumlahUsulan"] == 47 and total == 47
        and _n(ts["terbitDanGugurSaringan"]) == 0
        and sub["jumlahLolosSaringan"] == 26})
    per = sub["peringkat"]
    lengkap = all(
        all(k in p for k in ("skorKekuatanStatistik",
                             "skorKetahananKonteks",
                             "skorKebaruan", "lolosSaringan",
                             "statusGerbang"))
        for p in per)
    checks.append({
        "label": "(c) tiap usulan dinilai 3 lintasan; "
                 "peringkat teratas W05b 99,9",
        "expected": "47 entri lengkap; peringkat[0]=W05b "
                    "rerata 99,9",
        "actual": f"entri={len(per)}; lengkap={lengkap}; "
                  f"teratas={per[0]['id']} {per[0]['rerata']}",
        "ok": len(per) == 47 and lengkap
        and per[0]["id"] == "W05b"
        and abs(per[0]["rerata"] - 99.9) <= 0.15})
    return _result("T138", "Saringan refleksi usulan pola "
                   "(SI-43, D154-G)", "Perhitungan", checks, t)


def test_t139(conn):
    """T139 (SI-49, D154-G) — Sitasi literatur terverifikasi
    pemeriksa cek-angka v4: registri pustaka 54 sumber (23 P +
    12 W + 19 A); sitasi sah lolos; sitasi karangan, sitasi
    tidak mendukung, dan klaim literatur tanpa sitasi ditahan
    gagal-tertutup."""
    t = time.time()
    checks = []
    import cek_angka as ca2
    dasar = Path(__file__).resolve().parent
    snap = json.loads((dasar / "snapshot.json").read_text(
        encoding="utf-8"))
    reg = ca2.bangun_registri_sitasi()
    n_p = sum(1 for k in reg if k.startswith("P"))
    n_w = sum(1 for k in reg if k.startswith("W"))
    n_a = sum(1 for k in reg if k.startswith("A"))
    checks.append({
        "label": "(a) registri pustaka 54 sumber terverifikasi",
        "expected": "P=23, W=12, A=19 (daftar Tidak "
                    "Terverifikasi tidak ikut)",
        "actual": f"P={n_p}, W={n_w}, A={n_a}",
        "ok": (n_p, n_w, n_a) == (23, 12, 19)
        and ca2.VERSI_PEMERIKSA == "cek-angka v4"})
    klaim = ("Penelitian menunjukkan keteraturan tidur "
             "berkaitan dengan risiko kematian yang lebih "
             "rendah")
    h_sah = ca2.periksa_jawaban(klaim + " [P04].", snap)
    checks.append({
        "label": "(b) klaim bersitasi sah [P04] lolos utuh",
        "expected": "kalimat tampil apa adanya; proposisi "
                    "sitasi cocok=1",
        "actual": f"final={h_sah['teksFinal'][:60]!r}; "
                  f"sitasi={h_sah['ringkasanProposisi']}",
        "ok": h_sah["teksFinal"] == klaim + " [P04]."
        and h_sah["ringkasanProposisi"]["sitasiCocok"] == 1
        and h_sah["ringkasanProposisi"]["sitasiDitahan"] == 0})
    h_kar = ca2.periksa_jawaban(klaim + " [P99].", snap)
    h_tak = ca2.periksa_jawaban(klaim + " [A17].", snap)
    h_tanpa = ca2.periksa_jawaban(klaim + ".", snap)
    vonis_kar = [p["vonis"] for p in h_kar["proposisi"]
                 if p["jenis"] == "sitasi"]
    vonis_tak = [p["vonis"] for p in h_tak["proposisi"]
                 if p["jenis"] == "sitasi"]
    vonis_tanpa = [p["vonis"] for p in h_tanpa["proposisi"]
                   if p["jenis"] == "sitasi"]
    checks.append({
        "label": "(c) sitasi karangan [P99] ditahan sebagai "
                 "'karangan'",
        "expected": "teksFinal = kalimat penahan; vonis "
                    "karangan",
        "actual": f"final={h_kar['teksFinal'][:50]!r}; "
                  f"vonis={vonis_kar}",
        "ok": h_kar["teksFinal"] == ca2.TEKS_SITASI_DITAHAN
        and vonis_kar == ["karangan"]})
    checks.append({
        "label": "(d) sitasi nyata tak mendukung [A17] + "
                 "klaim tanpa sitasi ditahan",
        "expected": "keduanya teksFinal penahan; vonis "
                    "'tidak didukung' & 'tanpa sitasi'",
        "actual": f"tak={vonis_tak}; tanpa={vonis_tanpa}",
        "ok": h_tak["teksFinal"] == ca2.TEKS_SITASI_DITAHAN
        and vonis_tak == ["tidak didukung"]
        and h_tanpa["teksFinal"] == ca2.TEKS_SITASI_DITAHAN
        and vonis_tanpa == ["tanpa sitasi"]})
    return _result("T139", "Sitasi terverifikasi pemeriksa "
                   "chat (SI-49, D154-G)", "Perhitungan",
                   checks, t)


def test_t140(conn):
    """T140 (SI-46 tahap bayangan bersyarat, D154-G) — Model
    kaca EBM: vonis per pasangan konsisten dengan angka LOO
    tersimpan menurut syarat keras riset (kalah dari
    pembanding sederhana = gugur)."""
    t = time.time()
    checks = []
    dasar = Path(__file__).resolve().parent
    sub = json.loads((dasar / "docs" / "learning"
                      / "EBM_BAYANGAN.json").read_text(
                          encoding="utf-8"))
    checks.append({
        "label": "(a) substrat bayangan murni, status terhitung",
        "expected": "mode=bayangan; tampilKeUser=False; "
                    "status=terhitung",
        "actual": f"mode={sub['mode']}; tampil="
                  f"{sub['tampilKeUser']}; status={sub['status']}",
        "ok": sub["mode"] == "bayangan"
        and sub["tampilKeUser"] is False
        and sub["status"] == "terhitung"})
    p1 = sub["pasangan"]["tidur-ke-baterai-tubuh"]
    loo1 = p1["loo"]
    checks.append({
        "label": "(b) pasangan tidur->Body Battery LAYAK: MAE "
                 "EBM terkecil",
        "expected": "EBM 8,01 < linier 13,58 < belah-median "
                    "16,23 (n=62)",
        "actual": f"EBM={loo1['ebm']['mae']}; linier="
                  f"{loo1['linier']['mae']}; belah="
                  f"{loo1['belahMedian']['mae']}; n={p1['n']}",
        "ok": p1["layak"] is True and p1["n"] == 62
        and loo1["ebm"]["mae"] < loo1["linier"]["mae"]
        and loo1["ebm"]["mae"] < loo1["belahMedian"]["mae"]})
    p2 = sub["pasangan"]["beban-ke-hrv-malam-berikut"]
    loo2 = p2["loo"]
    checks.append({
        "label": "(c) pasangan beban->HRV GUGUR: MAE EBM "
                 "tidak mengalahkan linier",
        "expected": "layak=False; EBM 7,22 >= linier 7,03",
        "actual": f"EBM={loo2['ebm']['mae']}; linier="
                  f"{loo2['linier']['mae']}; layak={p2['layak']}",
        "ok": p2["layak"] is False
        and loo2["ebm"]["mae"] >= loo2["linier"]["mae"]})
    kurva_ok = True
    for p in (p1, p2):
        for _nama, k in p["kurvaBentuk"].items():
            if not (len(k["grid"]) == len(k["nilai"])
                    == len(k["pitaBawah"]) == len(k["pitaAtas"])
                    == 21):
                kurva_ok = False
            if any(b > a for b, a in zip(k["pitaBawah"],
                                         k["pitaAtas"])):
                kurva_ok = False
    checks.append({
        "label": "(d) kurva bentuk + pita galat tersimpan "
                 "per fitur (21 titik, pita bawah <= atas)",
        "expected": "3 fitur per pasangan; struktur sah",
        "actual": f"fitur p1={len(p1['kurvaBentuk'])}; "
                  f"p2={len(p2['kurvaBentuk'])}; sah={kurva_ok}",
        "ok": kurva_ok and len(p1["kurvaBentuk"]) == 3
        and len(p2["kurvaBentuk"]) == 3})
    return _result("T140", "Model kaca EBM bayangan "
                   "(SI-46, D154-G)", "Perhitungan", checks, t)


def test_t141(conn):
    """T141 (SI-47 uji bayangan, D154-G) — MOMENT-1-small:
    kriteria dinyatakan sebelum jalan tercatat utuh; vonis
    konsisten dengan ukuran nyata (waktu lulus, kesepakatan
    0,4968 < 0,50 -> GUGUR jujur)."""
    t = time.time()
    checks = []
    dasar = Path(__file__).resolve().parent
    sub = json.loads((dasar / "docs" / "learning"
                      / "MOMENT_BAYANGAN.json").read_text(
                          encoding="utf-8"))
    krit = sub["kriteriaDinyatakanSebelumJalan"]
    checks.append({
        "label": "(a) kriteria pra-jalan tercatat: batas "
                 "900 dtk & ambang Spearman 0,50",
        "expected": "batasWaktu=900; ambang=0,5; model "
                    "MOMENT-1-small",
        "actual": f"{krit}",
        "ok": krit["batasWaktuTotalDetik"] == 900
        and krit["ambangSpearmanRataRata"] == 0.50
        and krit["model"] == "AutonLab/MOMENT-1-small"})
    h = sub["hasil"]
    checks.append({
        "label": "(b) waktu jalan nyata jauh di bawah batas",
        "expected": "total <= 900 dtk; 64 hari terembedding",
        "actual": f"total={h['waktuTotalDetik']} dtk; muat="
                  f"{h['waktuMuatModelDetik']}; embedding="
                  f"{h['waktuEmbeddingDetik']}; hari="
                  f"{sub['jumlahHari']}",
        "ok": sub["lulusWaktu"] is True
        and h["waktuTotalDetik"] <= 900
        and sub["jumlahHari"] == 64})
    checks.append({
        "label": "(c) kesepakatan 0,4968 < 0,50 -> vonis "
                 "GUGUR konsisten",
        "expected": "lulusKesepakatan=False; vonis=gugur",
        "actual": f"spearman={h['spearmanRataRata']}; "
                  f"top5={h['tumpangTindihTop5RataRata']}; "
                  f"vonis={sub['vonis']}",
        "ok": sub["lulusKesepakatan"] is False
        and sub["vonis"] == "gugur"
        and abs(h["spearmanRataRata"] - 0.4968) <= 0.001})
    return _result("T141", "Uji bayangan MOMENT-small "
                   "(SI-47, D154-G)", "Perhitungan", checks, t)
