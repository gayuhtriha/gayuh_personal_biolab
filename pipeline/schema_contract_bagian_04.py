# Bagian 04 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_validate_snapshot_02(ver, out, payload):

    # --- Step 0.8: blok baselines dari derived_daily (v3, D32) ---
    # --- Step 0.9: semantik D35 + respirasi aktif + lifeEvents (v4) ---
    if ver >= 3:
        def _check_baseline_metric(m, p, mk):
            _req(out, m, "baseline", p, "num", allow_none=True)
            _req(out, m, "sdRobust", p, "num", allow_none=True)
            rn = _req(out, m, "rentangNormal", p, "list")
            if rn is not None:
                if len(rn) != 2:
                    out.append(
                        f"{p}.rentangNormal: {len(rn)} elemen,"
                        " seharusnya tepat 2 [bawah, atas]")
                else:
                    for j, v in enumerate(rn):
                        if v is not None and not _is_num(v):
                            out.append(
                                f"{p}.rentangNormal[{j}]: "
                                "harus angka atau null")
            _req(out, m, "n", p, "int")
            _req(out, m, "nilai", p, "num", allow_none=True)
            _req(out, m, "zScore", p, "num", allow_none=True)
            _req(out, m, "posisi", p, "str", allow_none=True)
            _req(out, m, "status", p, "str")
            _req(out, m, "satuan", p, "str")
            if ver >= 4:
                # Step 0.9 (D35): field semantik tampilan.
                _req(out, m, "labelMakna", p, "str", allow_none=True)
                _req(out, m, "nadaWarna", p, "str", allow_none=True)
                _req(out, m, "posisiPersen", p, "num",
                     allow_none=True)
                _req(out, m, "rentangTeks", p, "str", allow_none=True)
                if ver >= 6:
                    # Step v1.0 (D42): field skala batang rentang.
                    _req(out, m, "scaleMin", p, "num",
                         allow_none=True)
                    _req(out, m, "scaleMax", p, "num",
                         allow_none=True)
                    _req(out, m, "scaleMinTeks", p, "str",
                         allow_none=True)
                    _req(out, m, "scaleMaxTeks", p, "str",
                         allow_none=True)
                    _req(out, m, "bandStartPct", p, "num",
                         allow_none=True)
                    _req(out, m, "bandEndPct", p, "num",
                         allow_none=True)
                    _req(out, m, "medianPct", p, "num",
                         allow_none=True)
                if mk == "tidur":
                    if "selisihTarget" not in m:
                        out.append(
                            f"{p}.selisihTarget: field wajib hilang")
                    elif m["selisihTarget"] is not None:
                        st = m["selisihTarget"]
                        if not isinstance(st, dict):
                            out.append(
                                f"{p}.selisihTarget: harus objek "
                                "atau null")
                        else:
                            _req(out, st, "targetJam",
                                 f"{p}.selisihTarget", "num")
                            _req(out, st, "selisihMenit",
                                 f"{p}.selisihTarget", "int")
                            _req(out, st, "teks",
                                 f"{p}.selisihTarget", "str")

        bas = _req(out, payload, "baselines", "snapshot", "dict")
        if bas is not None:
            _req(out, bas, "target", "baselines", "str")
            met = _req(out, bas, "metrik", "baselines", "dict")
            if met is not None:
                for mk in ("hrv", "rhr", "tidur", "stres"):
                    p = f"baselines.metrik.{mk}"
                    m = _req(out, met, mk, "baselines.metrik", "dict")
                    if m is None:
                        continue
                    _check_baseline_metric(m, p, mk)
                resp = _req(out, met, "respirasi", "baselines.metrik",
                            "dict")
                if resp is not None:
                    st = _req(out, resp, "status",
                              "baselines.metrik.respirasi", "str")
                    if ver == 3:
                        if st is not None and st != "tidak_tersedia":
                            out.append(
                                "baselines.metrik.respirasi.status: "
                                f"{st}, seharusnya 'tidak_tersedia' "
                                "(kolom respirasi belum disimpan, D32)")
                    elif st is not None and st != "tidak_tersedia":
                        # v4 (D7 aktivasi): respirasi aktif/kalibrasi
                        # memakai bentuk penuh yang sama.
                        _check_baseline_metric(
                            resp, "baselines.metrik.respirasi",
                            "respirasi")
            har = _req(out, bas, "harian", "baselines", "dict")
            if har is not None:
                for dstr, per in har.items():
                    p = f"baselines.harian.{dstr}"
                    if not isinstance(per, dict):
                        out.append(f"{p}: harus objek")
                        continue
                    for mk, m in per.items():
                        mp = f"{p}.{mk}"
                        if not isinstance(m, dict):
                            out.append(f"{mp}: harus objek")
                            continue
                        _req(out, m, "zScore", mp, "num",
                             allow_none=True)
                        _req(out, m, "posisi", mp, "str",
                             allow_none=True)
                        _req(out, m, "status", mp, "str")
                        if ver >= 4:
                            _req(out, m, "labelMakna", mp, "str",
                                 allow_none=True)
                            _req(out, m, "nadaWarna", mp, "str",
                                 allow_none=True)
                            _req(out, m, "posisiPersen", mp, "num",
                                 allow_none=True)
                        if ver >= 6:
                            # Step v1.0 (D42): skala per tanggal
                            # dari baseline/sd tanggal itu sendiri.
                            _req(out, m, "scaleMin", mp, "num",
                                 allow_none=True)
                            _req(out, m, "scaleMax", mp, "num",
                                 allow_none=True)
                            _req(out, m, "scaleMinTeks", mp, "str",
                                 allow_none=True)
                            _req(out, m, "scaleMaxTeks", mp, "str",
                                 allow_none=True)
                            _req(out, m, "bandStartPct", mp, "num",
                                 allow_none=True)
                            _req(out, m, "bandEndPct", mp, "num",
                                 allow_none=True)
                            _req(out, m, "medianPct", mp, "num",
                                 allow_none=True)

    # --- Step 0.9: blok lifeEvents (v4, D36) ---
    if ver >= 4:
        le = _req(out, payload, "lifeEvents", "snapshot", "dict")
        if le is not None:
            evs = _req(out, le, "events", "lifeEvents", "list")
            if evs is not None:
                for i, e in enumerate(evs):
                    p = f"lifeEvents.events[{i}]"
                    if not isinstance(e, dict):
                        out.append(f"{p}: harus objek")
                        continue
                    _req(out, e, "id", p, "int")
                    _req(out, e, "tanggal", p, "str")
                    _req(out, e, "tipe", p, "str")
                    _req(out, e, "label", p, "str", allow_none=True)
                    _req(out, e, "nilaiAngka", p, "num",
                         allow_none=True)
                    _req(out, e, "catatan", p, "str", allow_none=True)
                    _req(out, e, "kecualikanBaseline", p, "bool")
                    _req(out, e, "sumber", p, "str", allow_none=True)
            td = _req(out, le, "tanggalDikecualikan", "lifeEvents",
                      "list")
            if td is not None:
                for j, v in enumerate(td):
                    if not _is_str(v):
                        out.append(
                            f"lifeEvents.tanggalDikecualikan[{j}]: "
                            "harus string tanggal")

    # --- Step 0.9b: blok physicalStrainNeuralRecovery (v5, D37) ---
    if ver >= 5:
        ps = _req(out, payload, "physicalStrainNeuralRecovery",
                  "snapshot", "dict")
        if ps is not None:
            p = "physicalStrainNeuralRecovery"
            _req(out, ps, "target", p, "str")
            _req(out, ps, "acwr", p, "num", allow_none=True)
            _req(out, ps, "sleepDebtHours", p, "num")
            _req(out, ps, "trajectoryPattern", p, "str")
            _req(out, ps, "trajectoryPatternLabel", p, "str")
            _req(out, ps, "subDiagnosis", p, "str", allow_none=True)
            _req(out, ps, "subDiagnosisLabel", p, "str",
                 allow_none=True)
            _req(out, ps, "aiPrescription", p, "str")
            dys = _req(out, ps, "days", p, "list")
            if dys is not None:
                if len(dys) != 7:
                    out.append(f"{p}.days: {len(dys)} entri, "
                               "seharusnya tepat 7")
                for i, dd in enumerate(dys):
                    dp = f"{p}.days[{i}]"
                    if not isinstance(dd, dict):
                        out.append(f"{dp}: bukan objek")
                        continue
                    _req(out, dd, "date", dp, "str")
                    _req(out, dd, "x", dp, "num", allow_none=True)
                    _req(out, dd, "y", dp, "num", allow_none=True)
                    _req(out, dd, "quadrant", dp, "str",
                         allow_none=True)
                    _req(out, dd, "quadrantLabel", dp, "str",
                         allow_none=True)
                    _req(out, dd, "valid", dp, "bool")
            td = _req(out, ps, "today", p, "dict")
            if td is not None:
                tp = f"{p}.today"
                _req(out, td, "date", tp, "str")
                _req(out, td, "x", tp, "num", allow_none=True)
                _req(out, td, "y", tp, "num", allow_none=True)
                _req(out, td, "quadrant", tp, "str", allow_none=True)
                _req(out, td, "quadrantLabel", tp, "str",
                     allow_none=True)
                _req(out, td, "acwr", tp, "num", allow_none=True)
                _req(out, td, "sleepDebtHours", tp, "num")
            inf = _req(out, ps, "info", p, "dict")
            if inf is not None:
                _req(out, inf, "aktivitasTanpaHrDilewati",
                     f"{p}.info", "int")

        # --- Step 0.9b: blok ambientStrain (v5) ---
        if ver == 5:
            am = _req(out, payload, "ambientStrain", "snapshot",
                      "dict")
            if am is not None:
                p = "ambientStrain"
                _req(out, am, "windowDays", p, "int")
                _req(out, am, "generatedFor", p, "str")
                bls = _req(out, am, "blocks", p, "list")
                if bls is not None:
                    if len(bls) != 4:
                        out.append(f"{p}.blocks: {len(bls)} entri, "
                                   "seharusnya tepat 4")
                    for i, b in enumerate(bls):
                        bp = f"{p}.blocks[{i}]"
                        if not isinstance(b, dict):
                            out.append(f"{bp}: bukan objek")
                            continue
                        _req(out, b, "id", bp, "str")
                        _req(out, b, "label", bp, "str")
                        _req(out, b, "range", bp, "str")
                cls = _req(out, am, "cells", p, "list")
                if cls is not None:
                    if len(cls) != 28:
                        out.append(f"{p}.cells: {len(cls)} sel, "
                                   "seharusnya tepat 28")
                    for i, c in enumerate(cls):
                        cp = f"{p}.cells[{i}]"
                        if not isinstance(c, dict):
                            out.append(f"{cp}: bukan objek")
                            continue
                        _req(out, c, "weekday", cp, "int")
                        _req(out, c, "weekdayLabel", cp, "str")
                        _req(out, c, "block", cp, "str")
                        _req(out, c, "blockLabel", cp, "str")
                        _req(out, c, "range", cp, "str")
                        # stressAvg DILARANG terbit sama sekali
                        # (penyesuaian resmi pengguna Step 0.9b).
                        if "stressAvg" in c:
                            out.append(f"{cp}.stressAvg: field "
                                       "tidak boleh diterbitkan "
                                       "(dihapus dari kontrak v5)")
                        _req(out, c, "deltaBB", cp, "int",
                             allow_none=True)
                        _req(out, c, "drainPerHour", cp, "num",
                             allow_none=True)
                        _req(out, c, "level", cp, "str")
                        _req(out, c, "workoutsExcluded", cp, "bool")
                        acts_c = _req(out, c, "activities", cp,
                                      "list")
                        if acts_c is not None:
                            for j, nm in enumerate(acts_c):
                                if not _is_str(nm):
                                    out.append(
                                        f"{cp}.activities[{j}]: "
                                        "harus string")
                        _req(out, c, "sampleDays", cp, "int")
                tw = _req(out, am, "topDrainWindows", p, "list")
                if tw is not None:
                    if len(tw) > 3:
                        out.append(f"{p}.topDrainWindows: {len(tw)} "
                                   "entri, seharusnya maks 3")
                    for i, w in enumerate(tw):
                        wp = f"{p}.topDrainWindows[{i}]"
                        if not isinstance(w, dict):
                            out.append(f"{wp}: bukan objek")
                            continue
                        _req(out, w, "weekday", wp, "int")
                        _req(out, w, "weekdayLabel", wp, "str")
                        _req(out, w, "block", wp, "str")
                        _req(out, w, "blockLabel", wp, "str")
                        _req(out, w, "range", wp, "str")
                        _req(out, w, "deltaBB", wp, "int")
                        _req(out, w, "drainPerHour", wp, "num")
                        if "stressAvg" in w:
                            out.append(f"{wp}.stressAvg: field "
                                       "tidak boleh diterbitkan "
                                       "(dihapus dari kontrak v5)")
                        _req(out, w, "level", wp, "str")
                hd = _req(out, am, "highLoadDays", p, "list")
                if hd is not None:
                    for j, v in enumerate(hd):
                        if not _is_str(v):
                            out.append(f"{p}.highLoadDays[{j}]: "
                                       "harus string label hari")
                _req(out, am, "aiInsight", p, "str")


def _bantuan_validate_snapshot_03(ver, out, payload):

    # --- Step v1.0: blok ambientStrain model minggu kalender (v6,
    # D40) — bentuk ini hanya sah pada v6; v7 memakai model
    # hibrida D46 di bagian tersendiri di bawah ---
    if ver == 6:
        am = _req(out, payload, "ambientStrain", "snapshot", "dict")
        if am is not None:
            p = "ambientStrain"
            _req(out, am, "weekStart", p, "str")
            _req(out, am, "target", p, "str")
            bls = _req(out, am, "blocks", p, "list")
            if bls is not None:
                if len(bls) != 4:
                    out.append(f"{p}.blocks: {len(bls)} entri, "
                               "seharusnya tepat 4")
                for i, b in enumerate(bls):
                    bp = f"{p}.blocks[{i}]"
                    if not isinstance(b, dict):
                        out.append(f"{bp}: bukan objek")
                        continue
                    _req(out, b, "id", bp, "str")
                    _req(out, b, "label", bp, "str")
                    _req(out, b, "range", bp, "str")
            cls = _req(out, am, "cells", p, "list")
            if cls is not None:
                if len(cls) != 28:
                    out.append(f"{p}.cells: {len(cls)} sel, "
                               "seharusnya tepat 28")
                for i, c in enumerate(cls):
                    cp = f"{p}.cells[{i}]"
                    if not isinstance(c, dict):
                        out.append(f"{cp}: bukan objek")
                        continue
                    _req(out, c, "date", cp, "str")
                    _req(out, c, "weekday", cp, "int")
                    _req(out, c, "weekdayLabel", cp, "str")
                    _req(out, c, "block", cp, "str")
                    _req(out, c, "blockLabel", cp, "str")
                    _req(out, c, "range", cp, "str")
                    st = _req(out, c, "status", cp, "str")
                    if st is not None and st not in (
                            "future", "excluded", "no_wear",
                            "sensor_gap", "floor_depleted",
                            "high_drain", "moderate_drain",
                            "recharged", "neutral"):
                        out.append(f"{cp}.status: '{st}' tidak "
                                   "dikenal (model D40)")
                    if "stressAvg" in c:
                        out.append(f"{cp}.stressAvg: field tidak "
                                   "boleh diterbitkan")
                    _req(out, c, "deltaBB", cp, "int",
                         allow_none=True)
                    _req(out, c, "drainPerHour", cp, "num",
                         allow_none=True)
                    acts_c = _req(out, c, "activities", cp, "list")
                    if acts_c is not None:
                        for j, nm in enumerate(acts_c):
                            if not _is_str(nm):
                                out.append(
                                    f"{cp}.activities[{j}]: "
                                    "harus string")
            if "defaultCell" not in am:
                out.append(f"{p}.defaultCell: field wajib hilang")
            elif am["defaultCell"] is not None:
                dc = am["defaultCell"]
                if not isinstance(dc, dict):
                    out.append(f"{p}.defaultCell: harus objek "
                               "atau null")
                else:
                    _req(out, dc, "weekday", f"{p}.defaultCell",
                         "int")
                    _req(out, dc, "block", f"{p}.defaultCell",
                         "str")
            _req(out, am, "aiInsight", p, "str")

    # --- Step v1.0: blok sportsSummary7d (D41) — tetap wajib
    # pada v7 (bentuk tidak berubah, D45) ---
    if ver >= 6:
        ss = _req(out, payload, "sportsSummary7d", "snapshot",
                  "dict")
        if ss is not None:
            p = "sportsSummary7d"
            _req(out, ss, "target", p, "str")
            _req(out, ss, "totalSessions", p, "int")
            _req(out, ss, "totalDurationMinutes", p, "int")
            _req(out, ss, "totalDistanceKm", p, "num")
            bs = _req(out, ss, "bySport", p, "list")
            if bs is not None:
                for i, b in enumerate(bs):
                    bp = f"{p}.bySport[{i}]"
                    if not isinstance(b, dict):
                        out.append(f"{bp}: bukan objek")
                        continue
                    _req(out, b, "sportKey", bp, "str")
                    _req(out, b, "label", bp, "str")
                    _req(out, b, "count", bp, "int")
                    _req(out, b, "totalMinutes", bp, "int")
                    dys = _req(out, b, "days", bp, "list")
                    if dys is not None:
                        for j, v in enumerate(dys):
                            if not _is_str(v):
                                out.append(f"{bp}.days[{j}]: "
                                           "harus string")
            acs = _req(out, ss, "activities", p, "list")
            if acs is not None:
                for i, a in enumerate(acs):
                    ap = f"{p}.activities[{i}]"
                    if not isinstance(a, dict):
                        out.append(f"{ap}: bukan objek")
                        continue
                    _req(out, a, "id", ap, "int")
                    _req(out, a, "sportKey", ap, "str")
                    _req(out, a, "title", ap, "str",
                         allow_none=True)
                    _req(out, a, "dateLabel", ap, "str")
                    _req(out, a, "timeRange", ap, "str")
                    _req(out, a, "durationMinutes", ap, "int")
                    _req(out, a, "distanceKm", ap, "num",
                         allow_none=True)
                    _req(out, a, "avgPace", ap, "str",
                         allow_none=True)
                    _req(out, a, "avgHr", ap, "num", allow_none=True)
                    _req(out, a, "maxHr", ap, "num", allow_none=True)
                    if "hrZonesPct" not in a:
                        out.append(f"{ap}.hrZonesPct: field wajib "
                                   "hilang")
                    elif a["hrZonesPct"] is not None:
                        hz = a["hrZonesPct"]
                        if not isinstance(hz, dict):
                            out.append(f"{ap}.hrZonesPct: harus "
                                       "objek atau null")
                        else:
                            for zk in ("z1", "z2", "z3", "z4", "z5"):
                                _req(out, hz, zk,
                                     f"{ap}.hrZonesPct", "int")
            _req(out, ss, "aiInsight", p, "str")
