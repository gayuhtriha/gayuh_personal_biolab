# Bagian 33 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_sc01(conn):
    """SC01 — Kontrak skema snapshot (D27, Step 0.6b; diperluas Step
    0.7 untuk schemaVersion 2, Step 0.8 untuk schemaVersion 3,
    Step 0.9 untuk schemaVersion 4 — D35/D36, Step 0.9b untuk
    schemaVersion 5 — D37, Step v1.0 untuk schemaVersion 6 —
    D39/D40/D41/D42, dan Hotfix v1.0.1 + Step 0.10 untuk
    schemaVersion 7 — D46/D47/D48; diperluas Patch v0.10.1
    untuk sub-blok persona/mode aiGuardrails — D50/D51, dan
    Patch v0.10.2 untuk dailyHistoryCompact + tanggal ekstrem
    monthlyAggregates — D52, schemaVersion tetap 7):
    payload persis yang akan diterbitkan divalidasi terhadap cermin
    validator Space (schema_contract.py): field wajib + tipe semua
    blok, schemaVersion == 7 pada mode penuh (mode auto mengikuti
    versi payload itu sendiri — v1..v6 tetap sah selama
    transisi D31), dan aturan tipe checks (expected/actual
    str|int|float — insiden penolakan simpan sync #31) atas hasil
    tes run ini maupun pipelineTests tertanam. Bukti FAIL: check
    bervalue list, schemaVersion hilang pada mode penuh, aktivitas
    tanpa field kategori (v2), blok baselines hilang (v3), blok
    lifeEvents hilang (v4), kedua blok baru hilang (v5), blok
    sportsSummary7d hilang (v6), dan ketiga blok baru hilang (v7)
    semuanya ditolak."""
    t = time.time()
    import copy as _copy
    import schema_contract
    checks = []
    payload, src = _snapshot_for_tests()
    checks.append({
        "label": "payload snapshot ditemukan untuk validasi",
        "expected": "ditemukan", "actual": src or "tidak ada",
        "ok": payload is not None})
    if payload is not None:
        mode = "full" if src in ("payload run ini",
                                 "snapshot.candidate.json") else "auto"
        others = [r for r in (_RUN_CTX.get("results") or [])
                  if r.get("id") != "SC01"]
        viol = schema_contract.validate_snapshot(
            payload, tests_results=others, mode=mode)
        checks.append({
            "label": f"kontrak skema ({mode}, sumber: {src})",
            "expected": "0 pelanggaran",
            "actual": f"{len(viol)} pelanggaran"
                      + (": " + "; ".join(viol[:4]) if viol else ""),
            "ok": not viol})
        fake = {"id": "XX9", "checks": [
            {"label": "palsu", "expected": "a", "actual": [1, 2]}]}
        viol_bad = schema_contract.validate_snapshot(
            payload, tests_results=[fake], mode="full")
        checks.append({
            "label": "bukti FAIL: check bervalue list ditolak kontrak",
            "expected": "pelanggaran menyebut XX9",
            "actual": "; ".join(viol_bad[:2]) or "tidak ada pelanggaran",
            "ok": any("XX9" in v for v in viol_bad)})
        bad2 = _copy.deepcopy(payload)
        bad2.pop("schemaVersion", None)
        viol_bad2 = schema_contract.validate_snapshot(bad2, mode="full")
        checks.append({
            "label": "bukti FAIL: schemaVersion hilang pada mode "
                     "penuh ditolak",
            "expected": "pelanggaran schemaVersion",
            "actual": "; ".join(viol_bad2[:2]) or "tidak ada pelanggaran",
            "ok": any("schemaVersion" in v for v in viol_bad2)})
        # Step 0.7: bukti FAIL kontrak v2 — aktivitas tanpa field
        # kategori wajib ditolak pada mode penuh.
        bad3 = _copy.deepcopy(payload)
        if bad3.get("activities"):
            bad3["activities"][0].pop("kategori", None)
            viol_bad3 = schema_contract.validate_snapshot(
                bad3, mode="full")
            checks.append({
                "label": "bukti FAIL: aktivitas tanpa field kategori "
                         "(kontrak v2) ditolak",
                "expected": "pelanggaran menyebut kategori",
                "actual": "; ".join(viol_bad3[:2])
                          or "tidak ada pelanggaran",
                "ok": any("kategori" in v for v in viol_bad3)})
        # Step 0.8: bukti FAIL kontrak v3 — blok baselines yang
        # hilang wajib ditolak pada mode penuh.
        bad4 = _copy.deepcopy(payload)
        bad4.pop("baselines", None)
        viol_bad4 = schema_contract.validate_snapshot(
            bad4, mode="full")
        checks.append({
            "label": "bukti FAIL: blok baselines hilang (kontrak "
                     "v3) ditolak",
            "expected": "pelanggaran menyebut baselines",
            "actual": "; ".join(viol_bad4[:2])
                      or "tidak ada pelanggaran",
            "ok": any("baselines" in v for v in viol_bad4)})
        # Step 0.9: bukti FAIL kontrak v4 — blok lifeEvents yang
        # hilang wajib ditolak pada mode penuh (hanya relevan bila
        # payload run ini sendiri sudah v4).
        if (payload.get("schemaVersion") or 0) >= 4:
            bad5 = _copy.deepcopy(payload)
            bad5.pop("lifeEvents", None)
            viol_bad5 = schema_contract.validate_snapshot(
                bad5, mode="full")
            checks.append({
                "label": "bukti FAIL: blok lifeEvents hilang "
                         "(kontrak v4) ditolak",
                "expected": "pelanggaran menyebut lifeEvents",
                "actual": "; ".join(viol_bad5[:2])
                          or "tidak ada pelanggaran",
                "ok": any("lifeEvents" in v for v in viol_bad5)})
        # Step 0.9b: bukti FAIL kontrak v5 — kedua blok baru yang
        # hilang wajib ditolak pada mode penuh (hanya relevan bila
        # payload run ini sendiri sudah v5).
        if (payload.get("schemaVersion") or 0) >= 5:
            bad6 = _copy.deepcopy(payload)
            bad6.pop("physicalStrainNeuralRecovery", None)
            viol_bad6 = schema_contract.validate_snapshot(
                bad6, mode="full")
            checks.append({
                "label": "bukti FAIL: blok "
                         "physicalStrainNeuralRecovery hilang "
                         "(kontrak v5) ditolak",
                "expected": "pelanggaran menyebut "
                            "physicalStrainNeuralRecovery",
                "actual": "; ".join(viol_bad6[:2])
                          or "tidak ada pelanggaran",
                "ok": any("physicalStrainNeuralRecovery" in v
                          for v in viol_bad6)})
            bad7 = _copy.deepcopy(payload)
            bad7.pop("ambientStrain", None)
            viol_bad7 = schema_contract.validate_snapshot(
                bad7, mode="full")
            checks.append({
                "label": "bukti FAIL: blok ambientStrain hilang "
                         "(kontrak v5) ditolak",
                "expected": "pelanggaran menyebut ambientStrain",
                "actual": "; ".join(viol_bad7[:2])
                          or "tidak ada pelanggaran",
                "ok": any("ambientStrain" in v for v in viol_bad7)})
        # Step v1.0: bukti FAIL kontrak v6 — blok sportsSummary7d
        # yang hilang wajib ditolak pada mode penuh (hanya relevan
        # bila payload run ini sendiri sudah v6).
        if (payload.get("schemaVersion") or 0) >= 6:
            bad8 = _copy.deepcopy(payload)
            bad8.pop("sportsSummary7d", None)
            viol_bad8 = schema_contract.validate_snapshot(
                bad8, mode="full")
            checks.append({
                "label": "bukti FAIL: blok sportsSummary7d hilang "
                         "(kontrak v6) ditolak",
                "expected": "pelanggaran menyebut sportsSummary7d",
                "actual": "; ".join(viol_bad8[:2])
                          or "tidak ada pelanggaran",
                "ok": any("sportsSummary7d" in v for v in viol_bad8)})
        # Step 0.10: bukti FAIL kontrak v7 — ketiga blok baru
        # yang hilang wajib ditolak pada mode penuh (hanya
        # relevan bila payload run ini sendiri sudah v7).
        if (payload.get("schemaVersion") or 0) >= 7:
            for blok_hilang in ("healthRecords", "monthlyAggregates",
                                "aiGuardrails"):
                bad9 = _copy.deepcopy(payload)
                bad9.pop(blok_hilang, None)
                viol_bad9 = schema_contract.validate_snapshot(
                    bad9, mode="full")
                checks.append({
                    "label": f"bukti FAIL: blok {blok_hilang} "
                             "hilang (kontrak v7) ditolak",
                    "expected": f"pelanggaran menyebut {blok_hilang}",
                    "actual": "; ".join(viol_bad9[:2])
                              or "tidak ada pelanggaran",
                    "ok": any(blok_hilang in v for v in viol_bad9)})
            # Patch v0.10.1 (D50/D51): sub-blok konfigurasi
            # persona/mode di dalam aiGuardrails wajib ada —
            # menghapus modeUnhinged / deepPathMedis ditolak
            # (hanya relevan bila payload sudah memuatnya).
            agr = payload.get("aiGuardrails") or {}
            for sub_hilang in ("modeUnhinged", "deepPathMedis"):
                if sub_hilang not in agr:
                    continue
                bad10 = _copy.deepcopy(payload)
                bad10["aiGuardrails"].pop(sub_hilang, None)
                viol_bad10 = schema_contract.validate_snapshot(
                    bad10, mode="full")
                checks.append({
                    "label": f"bukti FAIL: sub-blok "
                             f"aiGuardrails.{sub_hilang} hilang "
                             "(v0.10.1) ditolak",
                    "expected": f"pelanggaran menyebut {sub_hilang}",
                    "actual": "; ".join(viol_bad10[:2])
                              or "tidak ada pelanggaran",
                    "ok": any(sub_hilang in v
                              for v in viol_bad10)})
            # Patch v0.10.2 (D52): dailyHistoryCompact hilang
            # ditolak; hrvMaxDate hilang dari satu entri
            # monthlyAggregates ditolak (hanya relevan bila
            # payload sudah memuatnya).
            if "dailyHistoryCompact" in payload:
                bad11 = _copy.deepcopy(payload)
                bad11.pop("dailyHistoryCompact", None)
                viol_bad11 = schema_contract.validate_snapshot(
                    bad11, mode="full")
                checks.append({
                    "label": "bukti FAIL: blok "
                             "dailyHistoryCompact hilang "
                             "(v0.10.2) ditolak",
                    "expected": "pelanggaran menyebut "
                                "dailyHistoryCompact",
                    "actual": "; ".join(viol_bad11[:2])
                              or "tidak ada pelanggaran",
                    "ok": any("dailyHistoryCompact" in v
                              for v in viol_bad11)})
            _ma0 = payload.get("monthlyAggregates") or []
            if _ma0 and "hrvMaxDate" in _ma0[0]:
                bad12 = _copy.deepcopy(payload)
                bad12["monthlyAggregates"][0].pop(
                    "hrvMaxDate", None)
                viol_bad12 = schema_contract.validate_snapshot(
                    bad12, mode="full")
                checks.append({
                    "label": "bukti FAIL: hrvMaxDate hilang "
                             "dari monthlyAggregates[0] "
                             "(v0.10.2) ditolak",
                    "expected": "pelanggaran menyebut hrvMaxDate",
                    "actual": "; ".join(viol_bad12[:2])
                              or "tidak ada pelanggaran",
                    "ok": any("hrvMaxDate" in v
                              for v in viol_bad12)})
    return _result("SC01", "Kontrak skema snapshot (D27): cermin "
                   "validator Space + aturan tipe checks",
                   "Konfigurasi", checks, t)


TEST_REGISTRY = [
    ("R01", test_r01, "live", "Data"), ("R02", test_r02, "live", "Data"),
    ("R03", test_r03, "bounded", "Perhitungan"),
    ("R04", test_r04, "bounded", "Perhitungan"),
    ("R05", test_r05, "bounded", "Data"),
    ("S01", test_s01, "live", "Sinkron"), ("S02", test_s02, "live", "Data"), ("S03", test_s03, "live", "Sinkron"),
    ("K01", test_k01, "live", "Keamanan"), ("E01", test_e01, "live", "Keamanan"), ("F08", test_f08, "live", "Sinkron"), ("L01", test_l01, "live", "Sinkron"),
    ("C01", test_c01, "live", "Kelengkapan"),
    ("C02", test_c02, "live", "Kelengkapan"),
    ("C03", test_c03, "live", "Kelengkapan"),
    ("C05", test_c05, "live", "Kelengkapan"),
    ("C06", test_c06, "live", "Kelengkapan"),
    ("C07", test_c07, "live", "Kelengkapan"),
    ("V05", test_v05, "live", "Kelengkapan"),
    ("AD01", test_ad01, "live", "Kelengkapan"),
    ("AD04", test_ad04, "live", "Kelengkapan"),
    ("T11", test_t11, "live", "Konfigurasi"),
    ("T03", test_t03, "live", "Konfigurasi"),
    # Step 0.7 (D28/D29/D30): kategori olahraga, outlier HR,
    # field-drought — semua sebelum SC01.
    ("T07", test_t07, "live", "Data"),
    ("T08", test_t08, "live", "Konfigurasi"),
    ("T09", test_t09, "live", "Data"),
    # Step 0.8 (D32/D33/D34): baseline pribadi, rata-rata null,
    # elevasi kategori non-rute — semua sebelum SC01.
    ("T12", test_t12, "live", "Perhitungan"),
    ("T13", test_t13, "live", "Data"),
    ("T14", test_t14, "live", "Data"),
    ("T15", test_t15, "live", "Perhitungan"),
    ("T16", test_t16, "live", "Konfigurasi"),
    # Step 0.9 (D35/D7/D36): semantik baseline, respirasi,
    # life_events, pengecualian baseline, blok lifeEvents.
    ("T17", test_t17, "live", "Perhitungan"),
    ("T18", test_t18, "live", "Data"),
    ("T19", test_t19, "live", "Data"),
    ("T20", test_t20, "live", "Data"),
    ("T21", test_t21, "live", "Data"),
    # Step 0.9b (D37): koordinat kuadran, fallback HRV, hysteresis,
    # sub-diagnosa, pola lintasan, matriks ambient, eksklusi.
    ("T22", test_t22, "live", "Perhitungan"),
    ("T23", test_t23, "live", "Perhitungan"),
    ("T24", test_t24, "live", "Perhitungan"),
    ("T25", test_t25, "live", "Perhitungan"),
    ("T26", test_t26, "live", "Perhitungan"),
    # T27/T28 DIPENSIUNKAN (D75-G, Gelombang 4): pengunci Ambient
    # Strain cara lama — lihat blok jejak pensiun di atas test_t34.
    # Step v1.0 (D41/D42/D40): ringkasan olahraga 7 hari, field
    # skala baseline, status future & batas BB matriks kalender.
    ("T29", test_t29, "live", "Data"),
    ("T30", test_t30, "live", "Perhitungan"),
    # T31/T32 DIPENSIUNKAN (D75-G, Gelombang 4): cara lama.
    # T33 DIPENSIUNKAN (D75-G, Gelombang 4): klasifikasi hibrida
    # cara lama. Hotfix v1.0.1 + Step 0.10 (D47/D48):
    # health_records, monthlyAggregates, query_history,
    # dan suite eval_ai_grounding — semua sebelum SC01.
    ("T34", test_t34, "live", "Data"),
    ("T35", test_t35, "live", "Perhitungan"),
    ("T36", test_t36, "live", "Data"),
    ("T37", test_t37, "live", "Data"),
    ("T38", test_t38, "live", "Perhitungan"),
    ("T39", test_t39, "live", "Data"),
    ("T40", test_t40, "live", "Perhitungan"),
    ("T41", test_t41, "live", "Data"),
    ("T42", test_t42, "live", "Data"),
    # Patch v0.10.1 (D50/D51): blok aiGuardrails v2, isolasi
    # deep-path medis, batas keras Unhinged.
    ("T43", test_t43, "live", "Konfigurasi"),
    ("T44", test_t44, "live", "Perhitungan"),
    ("T45", test_t45, "live", "Data"),
    # Patch v0.10.2 (D52): indeks harian padat + tanggal
    # ekstrem bulanan.
    ("T46", test_t46, "live", "Data"),
    ("T47", test_t47, "live", "Perhitungan"),
    # Gelombang 1 Graph (D58-G..D62-G): F01-F05 wave1_features.
    ("T48", test_t48, "live", "Perhitungan"),
    ("T49", test_t49, "live", "Perhitungan"),
    ("T50", test_t50, "live", "Perhitungan"),
    ("T51", test_t51, "live", "Data"),
    ("T52", test_t52, "live", "Data"),
    # Gelombang 2 Graph (D63-G..D66-G): blok wawasanAtAGlance.
    ("T53", test_t53, "live", "Perhitungan"),
    ("T54", test_t54, "live", "Perhitungan"),
    ("T55", test_t55, "live", "Perhitungan"),
    ("T56", test_t56, "live", "Data"),
    ("T57", test_t57, "live", "Data"),
    ("T58", test_t58, "live", "Data"),
    # Gelombang 3 Graph (D68-G..D73-G): Beban di luar olahraga.
    ("T59", test_t59, "live", "Perhitungan"),
    ("T60", test_t60, "live", "Perhitungan"),
    ("T61", test_t61, "live", "Perhitungan"),
    ("T62", test_t62, "live", "Data"),
    ("T63", test_t63, "live", "Data"),
    ("T64", test_t64, "live", "Perhitungan"),
    # Gelombang 4 Graph (D75-G..D84-G): cakupan pensiun + FIX +
    # tes nilai audit P-T01..P-T07.
    ("T65", test_t65, "live", "Perhitungan"),
    ("T66", test_t66, "live", "Perhitungan"),
    ("T67", test_t67, "live", "Perhitungan"),
    ("T68", test_t68, "live", "Perhitungan"),
    ("T69", test_t69, "live", "Perhitungan"),
    ("T70", test_t70, "live", "Perhitungan"),
    ("T71", test_t71, "live", "Perhitungan"),
    ("T72", test_t72, "live", "Perhitungan"),
    ("T73", test_t73, "live", "Perhitungan"),
    ("T74", test_t74, "live", "Perhitungan"),
    ("T75", test_t75, "live", "Perhitungan"),
    ("T76", test_t76, "live", "Data"),
    # Gelombang 5 Graph (D85-G..D88-G): konteks chat padat,
    # penghubung kejadian, pemeriksa angka.
    ("T77", test_t77, "live", "Perhitungan"),
    ("T78", test_t78, "live", "Data"),
    ("T79", test_t79, "live", "Perhitungan"),
    ("T80", test_t80, "live", "Data"),
    # Agen ke-10 Graph (D89-G..D92-G): analisis pasca-olahraga
    # + penanda + taksonomi peristiwa.
    ("T81", test_t81, "live", "Data"),
    ("T82", test_t82, "live", "Perhitungan"),
    ("T83", test_t83, "live", "Perhitungan"),
    ("T84", test_t84, "live", "Data"),
    # Usulan agen ke-10 081+082 (D93-G..D95-G).
    ("T85", test_t85, "live", "Data"),
    ("T86", test_t86, "live", "Data"),
    ("T87", test_t87, "live", "Data"),
    ("T88", test_t88, "live", "Perhitungan"),
    # Gelombang Cuaca Graph: dataset/uji cuaca + kartu harian.
    ("T89", test_t89, "live", "Data"),
    ("T90", test_t90, "live", "Perhitungan"),
    ("T91", test_t91, "live", "Perhitungan"),
    ("T92", test_t92, "live", "Data"),
    # Adopsi D108-G: titik perubahan + gerbang statistik +
    # degradasi venv.
    ("T93", test_t93, "live", "Perhitungan"),
    ("T94", test_t94, "live", "Perhitungan"),
    ("T95", test_t95, "live", "Data"),
    # Penegakan keras gerbang statistik (D109-G).
    ("T96", test_t96, "live", "Perhitungan"),
    # Program Blueprint v2.0 Gelombang A (D114-G): M2 TRIMP,
    # M3 Pelatih Tidur, M1 Kesiapan.
    ("T97", test_t97, "live", "Perhitungan"),
    ("T98", test_t98, "live", "Perhitungan"),
    ("T99", test_t99, "live", "Perhitungan"),
    ("T100", test_t100, "live", "Perhitungan"),
    ("T101", test_t101, "live", "Perhitungan"),
    ("T102", test_t102, "live", "Data"),
    ("T103", test_t103, "live", "Perhitungan"),
    ("T104", test_t104, "live", "Perhitungan"),
    ("T105", test_t105, "live", "Perhitungan"),
    ("T106", test_t106, "live", "Perhitungan"),
    ("T107", test_t107, "live", "Perhitungan"),
    ("T108", test_t108, "live", "Data"),
    ("T109", test_t109, "live", "Data"),
    # Audit total Beban di luar olahraga (D130-G).
    ("T110", test_t110, "live", "Data"),
    ("T111", test_t111, "live", "Perhitungan"),
    ("T112", test_t112, "live", "Data"),
    # Blok polaWawasan keluarga W (D138-G).
    ("T113", test_t113, "live", "Data"),
    ("T114", test_t114, "live", "Data"),
    # Program perbaikan langsung riset 2026-12-03 (D140-G).
    ("T115", test_t115, "live", "Perhitungan"),
    ("T116", test_t116, "live", "Perhitungan"),
    ("T117", test_t117, "live", "Perhitungan"),
    ("T118", test_t118, "live", "Diagnostik"),
    # Fitur SI-13 + SI-14 tahap pipeline (D141-G).
    ("T119", test_t119, "live", "Perhitungan"),
    ("T120", test_t120, "live", "Perhitungan"),
    # Program pelaksanaan bundel keputusan (D142-G).
    ("T121", test_t121, "live", "Perhitungan"),
    ("T122", test_t122, "live", "Perhitungan"),
    ("T123", test_t123, "live", "Perhitungan"),
    ("T124", test_t124, "live", "Perhitungan"),
    ("T125", test_t125, "live", "Perhitungan"),
    ("T126", test_t126, "live", "Perhitungan"),
    ("T127", test_t127, "live", "Perhitungan"),
    ("T128", test_t128, "live", "Perhitungan"),
    # Tindak lanjut SI-29 (D143-G): blok tes keluar dari snapshot.
    ("T129", test_t129, "live", "Perhitungan"),
    ("T130", test_t130, "live", "Perhitungan"),
    ("T131", test_t131, "live", "Perhitungan"),
    ("T132", test_t132, "live", "Perhitungan"),
    ("T133", test_t133, "live", "Perhitungan"),
    ("T134", test_t134, "live", "Perhitungan"),
    ("T135", test_t135, "live", "Perhitungan"),
    ("T136", test_t136, "live", "Perhitungan"),
    ("T137", test_t137, "live", "Perhitungan"),
    ("T138", test_t138, "live", "Perhitungan"),
    ("T139", test_t139, "live", "Perhitungan"),
    ("T140", test_t140, "live", "Perhitungan"),
    ("T141", test_t141, "live", "Perhitungan"),
    # F-B2 (D158-G): penjaga kelas ekspektasi beku.
    ("T142", test_t142, "live", "Perhitungan"),
    # SI-72 (D167-G): Logger Konteks Persepsi + SI-39.
    ("T143", test_t143, "live", "Data"),
    ("T144", test_t144, "live", "Data"),
    ("T145", test_t145, "live", "Data"),
    ("T146", test_t146, "live", "Data"),
    ("T147", test_t147, "live", "Data"),
    ("T148", test_t148, "live", "Data"),
    ("T149", test_t149, "live", "Data"),
    # Penutup D185-G: pengawal E-34 — setiap bagian _SECTIONS
    # terbit di public_config() (config_store).
    ("T150", test_t150, "live", "Konfigurasi"),
    # Step 0.6b: SC01 WAJIB paling akhir — ia memvalidasi tipe checks
    # semua hasil lain lewat _RUN_CTX.
    ("T05", test_t05, "live", "Perhitungan"),
    ("T06", test_t06, "live", "Konfigurasi"),
    ("SC01", test_sc01, "live", "Konfigurasi"),
]


# WP-3 (D172-G, R-DEV-07): piramida tes dibalik. Fase tes di dalam
# sync.py HANYA menjalankan tes invarian keadaan-hidup berikut —
# integritas lintas-tabel, invarian struktural, kontrak skema
# kandidat, dan tes kelas BLOKIR yang tersisa di suite ini —
# tanpa memaku angka historis yang sah bergerak. Seluruh tes lain
# (logika murni/batas/parser sudah pindah ke tests_hermetik.py;
# tes nilai & hitung-ulang statistik berat) berjalan pada suite
# penuh mandiri / saat deploy, BUKAN di gerbang sinkron.
INVARIAN_SYNC_IDS = frozenset({
    "S01", "S02", "S03", "K01", "C01", "C03", "AD01",
    "T05", "T06", "SC01", "T07", "T08", "T09",
    "T13", "T14", "T20", "T21",
})
