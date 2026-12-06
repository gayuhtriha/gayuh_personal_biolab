# Bagian 03 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_validate_snapshot_01(full, out, payload, ver):
    pt = _BANTUAN_TIDAK_TERIKAT

    # --- meta: field skalar tingkat atas ---
    if full:
        sv = _req(out, payload, "schemaVersion", "snapshot", "int")
        if sv is not None and sv != ver:
            out.append(f"snapshot.schemaVersion: {sv}, "
                       f"seharusnya {ver}")
    _req(out, payload, "asOf", "snapshot", "str")
    _req(out, payload, "generatedForDate", "snapshot", "str")
    _req(out, payload, "rangeStart", "snapshot", "str")
    _req(out, payload, "rangeEnd", "snapshot", "str")

    # --- days: tepat 14 baris ---
    days = _req(out, payload, "days", "snapshot", "list")
    if days is not None:
        if len(days) != 14:
            out.append(f"snapshot.days: {len(days)} baris, "
                       f"seharusnya tepat 14")
        for i, d in enumerate(days):
            p = f"snapshot.days[{i}]"
            if not isinstance(d, dict):
                out.append(f"{p}: bukan objek")
                continue
            _req(out, d, "date", p, "str")
            for k in ("steps", "sleepSeconds", "sleepScore",
                      "stressAvg", "restingHeartRate", "bodyBatteryMax"):
                _req(out, d, k, p, "num", allow_none=True)
            if ver >= 2:
                # Step 0.7 (D29): flag outlier HR harian wajib bool.
                _req(out, d, "hrOutlier", p, "bool")
            if "completeness" in d and d["completeness"] is not None \
                    and not isinstance(d["completeness"], dict):
                out.append(f"{p}.completeness: harus objek atau null")

    # --- activities & detail ---
    def _check_activity_fields(a, p):
        """Step 0.7 (D28/D29): field kategori + outlier per aktivitas."""
        _req(out, a, "kategori", p, "str")
        _req(out, a, "kategoriLabel", p, "str")
        tamp = _req(out, a, "tampilan", p, "list")
        if tamp is not None:
            for j, t in enumerate(tamp):
                if not isinstance(t, str):
                    out.append(f"{p}.tampilan[{j}]: harus string")
        _req(out, a, "hrOutlier", p, "bool")
        _req(out, a, "hrOutlierPeak", p, "num", allow_none=True)

    acts = _req(out, payload, "activities", "snapshot", "list")
    if acts is not None:
        for i, a in enumerate(acts):
            if not isinstance(a, dict):
                out.append(f"snapshot.activities[{i}]: bukan objek")
                continue
            if ver >= 2:
                _check_activity_fields(a, f"snapshot.activities[{i}]")
    dets = _req(out, payload, "activityDetails", "snapshot", "dict")
    if ver >= 2 and dets is not None:
        for key, det in dets.items():
            p = f"snapshot.activityDetails.{key}"
            if not isinstance(det, dict):
                out.append(f"{p}: bukan objek")
                continue
            if "error" in det:
                continue  # entri gagal-ambil: tidak ada field aktivitas
            _check_activity_fields(det, p)
            # SI-30 (D142-G): seri boleh tergantikan seriesRef
            # (berkas per-aktivitas, dimuat saat detail dibuka);
            # bila ada, bentuknya wajib lengkap.
            if "seriesRef" in det:
                ref = det["seriesRef"]
                if not isinstance(ref, dict) \
                        or not isinstance(ref.get("berkas"), str) \
                        or not isinstance(ref.get("sha256"), str) \
                        or not isinstance(ref.get("nTitik"), int):
                    out.append(
                        f"{p}.seriesRef: bentuk tidak lengkap "
                        "(wajib berkas str, sha256 str, nTitik "
                        "int) (D142-G)")
                if det.get("series") is not None:
                    out.append(
                        f"{p}: series tertanam DAN seriesRef "
                        "keduanya ada — wajib satu (D142-G)")

    # --- atAGlance ---
    glance = _req(out, payload, "atAGlance", "snapshot", "dict")
    if glance is not None:
        hr = _req(out, glance, "heartRate", "atAGlance", "dict")
        if hr is not None:
            _req(out, hr, "resting", "atAGlance.heartRate", "num",
                 allow_none=True)
            series = _req(out, hr, "seriesToday",
                          "atAGlance.heartRate", "list")
            if series is not None:
                for i, pt in enumerate(series):
                    p = f"atAGlance.heartRate.seriesToday[{i}]"
                    if not isinstance(pt, dict):
                        out.append(f"{p}: bukan objek")
                        continue
                    _req(out, pt, "t", p, "str")
                    _req(out, pt, "hr", p, "num", allow_none=True)
                    if full:
                        _req(out, pt, "m", p, "int")
        st = _req(out, glance, "stress", "atAGlance", "dict")
        if st is not None:
            _req(out, st, "avg", "atAGlance.stress", "num",
                 allow_none=True)
            if full and "breakdown" in st:
                bd = st["breakdown"]
                if bd is not None:
                    if not isinstance(bd, list):
                        out.append("atAGlance.stress.breakdown: harus "
                                   "daftar atau null")
                    else:
                        tot_sec = 0
                        tot_pct = 0
                        for i, seg in enumerate(bd):
                            p = f"atAGlance.stress.breakdown[{i}]"
                            if not isinstance(seg, dict):
                                out.append(f"{p}: bukan objek")
                                continue
                            _req(out, seg, "key", p, "str")
                            _req(out, seg, "label", p, "str")
                            sec = _req(out, seg, "seconds", p, "num")
                            pct = _req(out, seg, "pct", p, "int")
                            if sec is not None:
                                tot_sec += sec
                            if pct is not None:
                                tot_pct += pct
                        if tot_sec > 0 and tot_pct != 100:
                            out.append(
                                "atAGlance.stress.breakdown: jumlah "
                                f"pct {tot_pct}, seharusnya 100")
        if full:
            sl = _req(out, glance, "sleep", "atAGlance", "dict")
            if sl is not None:
                if "stages" in sl and sl["stages"] is not None:
                    if not isinstance(sl["stages"], list):
                        out.append("atAGlance.sleep.stages: harus "
                                   "daftar atau null")
                    else:
                        for i, s in enumerate(sl["stages"]):
                            p = f"atAGlance.sleep.stages[{i}]"
                            if not isinstance(s, dict):
                                out.append(f"{p}: bukan objek")
                                continue
                            _req(out, s, "key", p, "str")
                            _req(out, s, "label", p, "str")
                            _req(out, s, "seconds", p, "num")
                            _req(out, s, "pctWindow", p, "num")
                _req(out, sl, "windowSeconds", "atAGlance.sleep",
                     "num", allow_none=True)
        for k in ("bodyBattery", "sleepScore", "hrvStatus", "steps",
                  "calories", "intensityMinutes"):
            _req(out, glance, k, "atAGlance", "dict")

    # --- layers (boleh null bila lapis riwayat gagal) ---
    if "layers" in payload and payload["layers"] is not None:
        layers = payload["layers"]
        if not isinstance(layers, dict):
            out.append("snapshot.layers: harus objek atau null")
        else:
            _req(out, layers, "historyRange", "layers", "dict")
            _req(out, layers, "monthlyAggregates", "layers", "list")
            # allTimeRecords = DAFTAR objek {label, date, value, unit}
            # (bentuk nyata all_time_records di history_store; koreksi
            # Step 0.6b setelah SC01 menangkap dugaan tipe yang salah).
            atr = _req(out, layers, "allTimeRecords", "layers", "list")
            if atr is not None:
                for i, rec in enumerate(atr):
                    p = f"layers.allTimeRecords[{i}]"
                    if not isinstance(rec, dict):
                        out.append(f"{p}: bukan objek")
                        continue
                    _req(out, rec, "label", p, "str")
                    _req(out, rec, "date", p, "str")
                    _req(out, rec, "value", p, "num")
                    _req(out, rec, "unit", p, "str")

    # --- config (D5 v2/D26a) ---
    cfg = _req(out, payload, "config", "snapshot", "dict")
    if cfg is not None:
        _req(out, cfg, "version", "config", "int")
        label = _req(out, cfg, "label", "config", "dict")
        if label is not None:
            ranges = _req(out, label, "stres", "config.label", "list")
            if ranges is not None:
                for i, r in enumerate(ranges):
                    p = f"config.label.stres[{i}]"
                    if not isinstance(r, dict):
                        out.append(f"{p}: bukan objek")
                        continue
                    _req(out, r, "min", p, "num")
                    _req(out, r, "max", p, "num")
                    _req(out, r, "label", p, "str")
            _req(out, label, "hrv", "config.label", "list")
            _req(out, label, "faseTidur", "config.label", "list")
        kel = _req(out, cfg, "kelengkapan", "config", "dict")
        if kel is not None:
            _req(out, kel, "siang_standar_jam", "config.kelengkapan",
                 "num")
        _req(out, cfg, "kesegaran", "config", "dict")
        _req(out, cfg, "pribadi", "config", "dict")

    # --- followup (D26b) ---
    fu = _req(out, payload, "followup", "snapshot", "dict")
    if fu is not None:
        for k in ("perlu", "berhenti", "ditahan"):
            _req(out, fu, k, "followup", "bool")
        _req(out, fu, "alasan", "followup", "str")
        _req(out, fu, "percobaanHariIni", "followup", "int")
        _req(out, fu, "untukTanggal", "followup", "str")
        _req(out, fu, "dihitungPada", "followup", "str")

    # --- completenessSummary ---
    _req(out, payload, "completenessSummary", "snapshot", "dict")

    # --- insights (kontrak penuh 0.6b) ---
    if full:
        ins = _req(out, payload, "insights", "snapshot", "dict")
        if ins is not None:
            _req(out, ins, "periodStart", "insights", "str")
            _req(out, ins, "periodEnd", "insights", "str")
            _req(out, ins, "days", "insights", "int")
            avg = _req(out, ins, "averages", "insights", "dict")
            if avg is not None:
                for k in ("steps", "sleepHours", "sleepScore", "hrvMs",
                          "restingHr", "stressAvg", "bodyBatteryMax"):
                    _req(out, avg, k, "insights.averages", "num",
                         allow_none=True)
            if ver >= 3:
                # D33 (Step 0.8): penyebut rata-rata per metrik.
                avn = _req(out, ins, "averagesN", "insights", "dict")
                if avn is not None:
                    for k in ("steps", "sleepHours", "sleepScore",
                              "hrvMs", "restingHr", "stressAvg",
                              "bodyBatteryMax"):
                        _req(out, avn, k, "insights.averagesN",
                             "int")
            cnt = _req(out, ins, "counts", "insights", "dict")
            if cnt is not None:
                _req(out, cnt, "daysWithSteps", "insights.counts",
                     "int")
                _req(out, cnt, "shortNights", "insights.counts", "int")
            st = _req(out, ins, "stress", "insights", "dict")
            if st is not None:
                _req(out, st, "avg", "insights.stress", "num",
                     allow_none=True)
                _req(out, st, "label", "insights.stress", "str",
                     allow_none=True)
                zd = _req(out, st, "zoneDays", "insights.stress",
                          "list")
                if zd is not None:
                    if len(zd) != 4:
                        out.append(f"insights.stress.zoneDays: "
                                   f"{len(zd)} entri, seharusnya 4")
                    for i, z in enumerate(zd):
                        p = f"insights.stress.zoneDays[{i}]"
                        if not isinstance(z, dict):
                            out.append(f"{p}: bukan objek")
                            continue
                        _req(out, z, "label", p, "str")
                        _req(out, z, "count", p, "int")
            ext = _req(out, ins, "extremes", "insights", "dict")
            if ext is not None:
                for k in ("stepsBest", "stepsWorst", "sleepLongest",
                          "sleepShortest"):
                    if k not in ext:
                        out.append(f"insights.extremes.{k}: field "
                                   f"wajib hilang")
                    elif ext[k] is not None \
                            and not isinstance(ext[k], dict):
                        out.append(f"insights.extremes.{k}: harus "
                                   f"objek atau null")
            foot = _req(out, ins, "footers", "insights", "dict")
            if foot is not None:
                for k in ("steps", "sleep", "hrv", "stress",
                          "heartRate", "bodyBattery"):
                    _req(out, foot, k, "insights.footers", "str")
            texts = _req(out, ins, "texts", "insights", "list")
            if texts is not None:
                for i, tx in enumerate(texts):
                    if not isinstance(tx, str):
                        out.append(f"insights.texts[{i}]: harus string")

    # --- Step 0.7: olahragaInfo + kamus endpoints syncLog (v2+) ---
    if ver >= 2:
        oi = _req(out, payload, "olahragaInfo", "snapshot", "dict")
        if oi is not None:
            unk = _req(out, oi, "unknownTypes", "olahragaInfo", "list")
            if unk is not None:
                for i, u in enumerate(unk):
                    p = f"olahragaInfo.unknownTypes[{i}]"
                    if not isinstance(u, dict):
                        out.append(f"{p}: bukan objek")
                        continue
                    _req(out, u, "type", p, "str")
                    _req(out, u, "count", p, "int")
        # Kamus endpoints: hanya bila salinan syncLog hadir (lihat
        # docstring modul — kandidat/payload build belum memilikinya).
        # SI-29 tindak lanjut (D143-G): blok pipelineTests kini
        # RAMPING — hanya {syncLog} yang dipertahankan untuk jalur
        # muat-hasil Space (E-21); blok boleh juga absen seluruhnya
        # atau berbentuk warisan penuh (snapshot lama) — ketiganya
        # sah, maka pemeriksaan salinan ini tetap kondisional.
        copies = []
        if isinstance(payload.get("syncLog"), list):
            copies.append(("syncLog", payload["syncLog"]))
        _pt = payload.get("pipelineTests")
        if isinstance(_pt, dict) \
                and isinstance(_pt.get("syncLog"), list):
            copies.append(("pipelineTests.syncLog", _pt["syncLog"]))
        if copies:
            kamus = payload.get("syncLogEndpoints")
            if not isinstance(kamus, list) \
                    or not all(isinstance(x, str) for x in kamus):
                out.append("snapshot.syncLogEndpoints: harus daftar "
                           "string (kamus endpoints D31)")
                kamus = []
            for where, entries in copies:
                for i, e in enumerate(entries):
                    p = f"{where}[{i}]"
                    if not isinstance(e, dict):
                        out.append(f"{p}: bukan objek")
                        continue
                    if "endpoints" in e:
                        out.append(
                            f"{p}.endpoints: bentuk mentah tidak sah "
                            "pada schemaVersion 2 (gunakan endpointIdx)")
                    idx = e.get("endpointIdx")
                    if not isinstance(idx, list) \
                            or not all(_is_int(x) for x in idx):
                        out.append(f"{p}.endpointIdx: harus daftar int")
                    else:
                        for x in idx:
                            if x < 0 or x >= len(kamus):
                                out.append(
                                    f"{p}.endpointIdx: indeks {x} di "
                                    f"luar kamus ({len(kamus)} entri)")
                                break
    return (pt,)
