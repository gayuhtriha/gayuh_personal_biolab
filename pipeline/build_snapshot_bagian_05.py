# Bagian 05 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_main_02(activities, _dc_cache, _dc_rotasi, details, _dc_pending, _dc_hash, _dc_conn, _stored_rows, days, cfg_full, settings, at_a_glance):
    for a in activities:
        aid = a["id"]
        _tercache = _dc_cache.get(str(aid))
        if _tercache and str(aid) != _dc_rotasi:
            details[str(aid)] = json.loads(_tercache[1])
            continue
        try:
            full = run("raw", f"/activity-service/activity/{aid}")
            det = run("raw", f"/activity-service/activity/{aid}/details", "--param", "maxChartSize=250")
        except Exception as e:
            if _tercache:
                # Rotasi gagal segar: pakai salinan tersimpan
                # (masih sah untuk ringkasan yang sama).
                details[str(aid)] = json.loads(_tercache[1])
            else:
                details[str(aid)] = {"error": str(e)[:200]}
            continue
        s = full.get("summaryDTO", {}) or {}
        desc = {d["key"]: d["metricsIndex"] for d in det.get("metricDescriptors", [])}

        def pick(row, *keys):
            for k in keys:
                if k in desc and row[desc[k]] is not None:
                    return row[desc[k]]
            return None

        pts = []
        for row in det.get("activityDetailMetrics", []) or []:
            m = row.get("metrics", [])
            if not m:
                continue
            pts.append({
                "dist": pick(m, "sumDistance"),
                "hr": pick(m, "directHeartRate"),
                "speed": pick(m, "directSpeed"),
                "elev": pick(m, "directElevation"),
                "cadence": pick(m, "directRunCadence", "directDoubleCadence"),
                "power": pick(m, "directPower"),
            })
        geo = det.get("geoPolylineDTO") or {}
        route = None
        if geo.get("polyline"):
            route = {
                "minLat": geo.get("minLat"), "maxLat": geo.get("maxLat"),
                "minLon": geo.get("minLon"), "maxLon": geo.get("maxLon"),
                "points": [[p["lat"], p["lon"]] for p in geo["polyline"]],
            }
        details[str(aid)] = {
            "name": full.get("activityName"),
            "type": (full.get("activityTypeDTO") or {}).get("typeKey"),
            "location": full.get("locationName"),
            "startLocal": s.get("startTimeLocal"),
            "distanceMeters": s.get("distance"),
            "durationSeconds": s.get("duration"),
            "movingDurationSeconds": s.get("movingDuration"),
            "elapsedDurationSeconds": s.get("elapsedDuration"),
            "elevationGain": s.get("elevationGain"),
            "elevationLoss": s.get("elevationLoss"),
            "minElevation": s.get("minElevation"),
            "maxElevation": s.get("maxElevation"),
            "avgSpeedMps": s.get("averageSpeed"),
            "avgMovingSpeedMps": s.get("averageMovingSpeed"),
            "maxSpeedMps": s.get("maxSpeed"),
            "calories": s.get("calories"),
            "bmrCalories": s.get("bmrCalories"),
            "avgHeartRate": s.get("averageHR"),
            "maxHeartRate": s.get("maxHR"),
            "minHeartRate": s.get("minHR"),
            "avgCadenceSpm": s.get("averageRunCadence"),
            "maxCadenceSpm": s.get("maxRunCadence"),
            "avgPower": s.get("averagePower"),
            "maxPower": s.get("maxPower"),
            "normalizedPower": s.get("normalizedPower"),
            "groundContactTimeMs": s.get("groundContactTime"),
            "strideLengthCm": s.get("strideLength"),
            "verticalOscillationCm": s.get("verticalOscillation"),
            "verticalRatio": s.get("verticalRatio"),
            "trainingEffect": s.get("trainingEffect"),
            "anaerobicTrainingEffect": s.get("anaerobicTrainingEffect"),
            "startLat": s.get("startLatitude"),
            "startLon": s.get("startLongitude"),
            "endLat": s.get("endLatitude"),
            "endLon": s.get("endLongitude"),
            "splits": [
                {
                    "splitType": sp.get("splitType"),
                    "noOfSplits": sp.get("noOfSplits"),
                    "distanceMeters": sp.get("distance"),
                    "durationSeconds": sp.get("duration"),
                    "avgSpeedMps": sp.get("averageSpeed"),
                    "avgHeartRate": sp.get("averageHR"),
                    "maxHeartRate": sp.get("maxHR"),
                    "calories": sp.get("calories"),
                    "elevationGain": sp.get("elevationGain"),
                    "elevationLoss": sp.get("elevationLoss"),
                }
                for sp in full.get("splitSummaries", []) or []
            ],
            "route": route,
            "series": pts,
        }
        # WP-3: entri cache baru TIDAK ditulis dari koneksi
        # baca-saja perakitan — dikumpulkan dan ditulis sekali
        # oleh _flush_cache_sebelum_rakit sebelum snap dibentuk.
        _dc_pending.append(
            (str(aid), _dc_hash.get(str(aid)), ASOF.isoformat(),
             json.dumps(details[str(aid)], ensure_ascii=False)))
    if _dc_conn is not None:
        try:
            _dc_conn.close()
        except Exception:
            pass
    _flush_cache_sebelum_rakit(_dc_pending)

    # Layer 2 + Layer 3 (WP-3, D172-G): upsert 14 hari + hitung
    # ulang baseline SUDAH terjadi di persiapan_tulis_sebelum_rakit
    # (fase tulis terpisah, sebelum perakitan). Di sini tinggal
    # overlay baca-balik penjaga null (D20/G03) dari peta baris
    # tersimpan hasil persiapan, lalu membaca agregat bulanan dan
    # rekor sepanjang waktu lewat koneksi BACA-SAJA.
    layers = None
    try:
        sys.path.insert(0, str(Path(__file__).parent))
        from history_store import (history_row_to_day,
                                   monthly_aggregates, all_time_records,
                                   history_range, final_dates_or_all)
        if _stored_rows:
            for _d in days:
                _r = _stored_rows.get(_d["date"])
                if _r is not None:
                    _d.update(history_row_to_day(_r))
        conn = buka_koneksi_baca_saja()
        try:
            layers = {
                "historyRange": history_range(conn),
                # Gelombang 4 (D82-G; keputusan user 1): blok layers
                # kini memakai definisi KANONIS yang sama dengan
                # blok utama (nilai tengah/median, termasuk
                # langkah) — versi rata-rata lama dipindah utuh ke
                # kunci warisan bernama eksplisit.
                "monthlyAggregates": build_monthly_aggregates_block(
                    cfg_full),
                "monthlyAveragesLegacy": monthly_aggregates(conn),
                # D21 (Step 0.5c): rekor hanya dari tanggal FINAL.
                "allTimeRecords": all_time_records(
                    conn, only_dates=final_dates_or_all(conn)),
            }
        finally:
            conn.close()
    except Exception as e:
        print(f"WARN: history layers unavailable: {e}")

    # WP-3: simpan persisten seri rincian aktivitas (Usulan 081)
    # SEBELUM perakitan — seri dibulatkan lebih dulu dengan fungsi
    # yang sama dengan tahap enrich (idempoten), lalu ditulis
    # lewat koneksi tulis singkat yang ditutup sebelum snap
    # dibentuk; yang tersimpan persis yang diterbitkan.
    try:
        round_activity_details(details)
        import history_store as _hs_pre
        _wconn = _hs_pre.connect()
        try:
            for _aid, _det in details.items():
                if isinstance(_det, dict) and _det.get("series"):
                    _hs_pre.upsert_activity_series(
                        _wconn, _aid, _det["series"], "build",
                        ASOF.isoformat())
            _wconn.commit()
        finally:
            _wconn.close()
    except Exception as _e:
        print(f"WARN: simpan activity_series persiapan gagal: {_e}")

    snap = {
        # D27: versi kontrak skema payload; naik setiap perubahan
        # bentuk yang memengaruhi validator Space. Step 0.7 (D31):
        # 1 -> 2 (penulisan minified, pembulatan seri/route, kamus
        # endpoints syncLog, field kategori/outlier/olahragaInfo).
        # Step 0.8 (D32/D33): 2 -> 3 (blok baselines baru dari
        # derived_daily + insights.averagesN).
        # Step 0.9 (D35/D36/D7): 3 -> 4 (field semantik baselines:
        # labelMakna/nadaWarna/posisiPersen/rentangTeks +
        # selisihTarget tidur; respirasi metrik aktif; blok
        # lifeEvents baru).
        # Step 0.9b (D37): 4 -> 5 (blok physicalStrainNeuralRecovery
        # dari strain_recovery.py + blok ambientStrain dari
        # ambient_strain.py atas tabel bb_series).
        # Step v1.0 (D39/D40/D41/D42): 5 -> 6 (sleepDebt semalam;
        # ambientStrain model status minggu kalender + seri
        # hr_series; blok sportsSummary7d baru; field skala
        # baselines scaleMin/scaleMax/bandStartPct/bandEndPct/
        # medianPct + posisiPersen definisi ulang).
        # Hotfix v1.0.1 + Step 0.10 (D44/D46/D47/D48): 6 -> 7
        # (sel ambientStrain model hibrida: deltaBB num
        # interpolasi + deltaHR; blok healthRecords,
        # monthlyAggregates top-level, dan aiGuardrails baru).
        # D184-G Bagian 1: 7 -> 8 sudah diambil WP-3 (D172-G,
        # daftar-izin ketat + skema 16 blok); 8 -> 9 (blok
        # top-level baru `perangkat` {nama, device_id, firmware,
        # status} dari tabel perangkat).
        # D189-G Bagian 3a: 9 -> 10 (blok top-level baru
        # `petaPanasDetakJam` dari modul peta_panas_detak.py).
        "schemaVersion": 10,
        "asOf": ASOF.isoformat(),
        "generatedForDate": END.isoformat(),
        "rangeStart": days[0]["date"] if days else START.isoformat(),
        "rangeEnd": days[-1]["date"] if days else END.isoformat(),
        "layers": layers,
        "ownerFullName": "Gayuh Tri",
        "measurementSystem": settings.get("measurementSystem"),
        "garminTimeZone": settings.get("timeZone"),
        "atAGlance": at_a_glance,
        "days": days,
        "activities": activities,
        "activityDetails": details,
    }
    # Step 0.7 (D28/D29/D31): kategori olahraga, flag outlier HR,
    # olahragaInfo, dan pembulatan seri/route — dihitung dari
    # cfg_full + history.db, SEBELUM tes tertanam agar mode payload
    # T08/T09/SC01 memvalidasi bentuk final.
    try:
        enrich_snapshot_olahraga(snap, cfg_full)
    except Exception as e:
        print(f"WARN: enrichment olahraga/outlier unavailable: {e}")
    # Daily completeness v2.3 (Step 0.5): computed by the pipeline into
    # history.db (completeness.py, fase sync 1b); the snapshot only
    # carries it through to the Space, which displays it (D1).
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import sqlite3 as _sq
        import completeness as _comp
        _c = buka_koneksi_baca_saja()
        try:
            # WP-3: ensure_tables dipindah ke persiapan tulis;
            # di sini murni membaca lewat koneksi baca-saja.
            _rows = {r[0]: r for r in _c.execute(
                "SELECT date, status_malam, status_siang, alasan_malam,"
                " alasan_siang, penanda, jam_pakai_bangun, jam_bangun,"
                " cakupan_bangun, berjalan FROM completeness")}
            # D21 (Step 0.5c): finalitas per tanggal untuk penanda
            # SEMENTARA di tampilan/AI. Tabel mungkin belum ada pada DB
            # lama — kegagalan di sini tidak boleh menggagalkan snapshot.
            try:
                _fin = {r[0]: r[1] for r in _c.execute(
                    "SELECT date, status FROM date_finality")}
            except Exception:
                _fin = {}
            for _d in days:
                _r = _rows.get(_d["date"])
                _d["completeness"] = (
                    {
                        # B3 (Step 0.5c): status dasar + flag berjalan.
                        "berjalan": bool(_r[9]),
                        "finality": _fin.get(_d["date"]),
                        "malam": {"status": _r[1],
                                  "reasons": json.loads(_r[3] or "[]")},
                        "siang": {"status": _r[2],
                                  "reasons": json.loads(_r[4] or "[]")},
                        "penanda": json.loads(_r[5] or "[]"),
                        "jamPakaiBangun": _r[6],
                        "jamBangun": _r[7],
                        "cakupanBangunPct": (
                            round(_r[8] * 100) if _r[8] is not None else None),
                    } if _r else None)
            snap["completenessSummary"] = _comp.summary_payload(_c)
        finally:
            _c.close()
    except Exception as e:
        print(f"WARN: completeness unavailable: {e}")

    # Step 0.6a (D26a/D5 v2): blok config diterbitkan untuk Space &
    # konteks AI — meta versi + kamus label + ambang + susulan. Config
    # dibaca lewat penulis terpusat (migrasi otomatis bila masih datar;
    # di jalur run, migrasi terjadi pada salinan staging dan terpromosi
    # bersama gerbang).
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import config_store
        # Step 0.6b: memakai cfg_full yang dibaca sekali di awal main()
        # — versi config yang sama dengan insights/breakdown/stages.
        snap["config"] = config_store.public_config(cfg_full)
    except Exception as e:
        print(f"WARN: config unavailable: {e}")

    # Step 0.6a (D26b): blok followup — keputusan susulan pagi terakhir
    # dari keadaan DB kandidat ini (Space menjadwalkan susulan
    # berikutnya berdasarkan blok ini + sync_status.followupDecision).
    try:
        import followup as _followup
        _fc = buka_koneksi_baca_saja()
        try:
            _state = _followup.state_from_db(
                _fc, ASOF.date().isoformat())
        finally:
            _fc.close()
        _dec = _followup.decide_followup(
            _state, ASOF, {"susulan": (snap.get("config") or {}).get(
                "susulan") or {}})
        snap["followup"] = {
            **_dec,
            "percobaanHariIni": _state["attempts_today"],
            "untukTanggal": ASOF.date().isoformat(),
            "dihitungPada": ASOF.isoformat(),
        }
    except Exception as e:
        print(f"WARN: followup unavailable: {e}")

    # Step 0.6b (T05/T06): blok insights — seluruh angka Insight 14
    # hari + footer grafik dihitung pipeline dari `days` final (sudah
    # termasuk overlay nilai tersimpan history.db) dan cfg_full;
    # Space hanya merender blok ini.
    try:
        snap["insights"] = build_insights(days, cfg_full)
    except Exception as e:
        print(f"WARN: insights unavailable: {e}")

    # Step 0.8 (D32): blok baselines — hasil mesin baseline pribadi
    # (baselines.compute_and_store, fase sinkron) dibaca dari
    # derived_daily; target = tanggal asOf run ini. Step 0.9 (D35):
    # cfg_full diteruskan agar semantik (labelMakna/nadaWarna/
    # posisiPersen/rentangTeks/selisihTarget) memakai config run ini.
    try:
        _bl_block = build_baselines_block(
            END.isoformat(), [d["date"] for d in days], cfg_full)
        if _bl_block is not None:
            snap["baselines"] = _bl_block
    except Exception as e:
        print(f"WARN: baselines unavailable: {e}")
    return (snap,)
