# Bagian 03 dari modul sync - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade sync.py ke dalam ruang nama modul
# sync, persis seperti sebelum penguraian. Jangan diimpor langsung.

def _bantuan_main_01(conn, started, args, summary, blokir, _fase, peringatan, now_run, fase_ms, prod_raw, set_blocked, prod_db, write_status, lock_fh):
    # WP-6 perbaikan cacat penguraian WP-5: dua variabel ini dulu
    # diinisialisasi di badan main() sebelum blok yang diekstrak
    # menjadi fungsi ini, sehingga salinan lokalnya tak pernah
    # terikat dan setiap run yang fase backfill-nya BERHASIL
    # berhenti dengan UnboundLocalError (terbukti sync #70).
    phase_error = None
    payload = None
    try:
        # Run terputus dari era sebelum kandidat: baris 'berjalan' basi
        # di dalam salinan ditandai gagal, tidak pernah diam.
        conn.execute(
            "UPDATE sync_log SET status = 'gagal', "
            "error = 'run terputus: tidak ada kabar sampai sinkron berikutnya' "
            "WHERE status = 'berjalan' AND started_at < ?",
            ((started - timedelta(minutes=15)).isoformat(),))
        cur = conn.execute(
            "INSERT INTO sync_log (started_at, trigger_source, status) "
            "VALUES (?, ?, 'berjalan')",
            (started.isoformat(), args.trigger))
        sync_id = cur.lastrowid
        conn.commit()
        summary["syncId"] = sync_id
        write_lock_info(LOCK_PATH, {"pid": os.getpid(),
                                    "startedAt": started.isoformat(),
                                    "syncId": sync_id})

        env = {**os.environ, "GARMIN_HOME": str(STAGING),
               "SYNC_ASOF": started.isoformat(),
               "GARMIN_SYNC_SEQ": str(sync_id)}
        before = state_hashes(conn)
        # A5: baris daily sebelum fase (untuk deteksi lonjakan perubahan
        # tanggal tua di akhir fase).
        _cols = ", ".join(DAILY_COLUMNS)
        before_rows = {
            r["date"]: {c: r[c] for c in DAILY_COLUMNS}
            for r in conn.execute(f"SELECT {_cols} FROM daily")
        }
        row = conn.execute(
            "SELECT value FROM meta WHERE key = 'last_good_counts'").fetchone()
        last_good = json.loads(row[0]) if row else None
        max_raw_id = conn.execute(
            "SELECT COALESCE(MAX(id), 0) FROM raw_responses").fetchone()[0]

        # Phase 1: backfill ke DB kandidat. Kegagalan SESAAT dicoba
        # ulang tepat 1x di run yang sama (D22); selain itu deterministik.
        argv = [sys.executable, str(HERE / "backfill_history.py")]
        if args.days:
            argv += ["--days", str(args.days)]
        _t0 = time.monotonic()
        rc, out, err = run_phase(argv, env, timeout=1500)
        if rc != 0:
            kelas = classify_failure(err)
            summary["failureClass"] = kelas
            if kelas == "sesaat":
                summary["retried"] = True
                time.sleep(5)
                rc, out, err = run_phase(argv, env, timeout=1500)
            if rc != 0:
                phase_error = (f"Fase backfill gagal (exit {rc}, kelas "
                               f"{summary['failureClass']}): {err.strip()[-300:]}")
                blokir.append(phase_error)
        _fase("backfill", _t0)

        # Finalitas D21 (1/2): setelah backfill, sebelum kelengkapan —
        # konsumen profil di Fase 1b membaca finalitas run ini.
        if not phase_error:
            _t0 = time.monotonic()
            try:
                fin1 = update_finality(conn, started, seq=sync_id,
                                       sync_id=sync_id)
                summary["finality"] = fin1
            except Exception as e:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase finalitas gagal: {e}"
                blokir.append(phase_error)
            _fase("finalitas1", _t0)

        # Phase 1b: kelengkapan harian (Step 0.5) di kandidat.
        # Step 0.5c: kelas kegagalan diklasifikasikan dari teks error
        # (GAGAL_AMBIL endpoint wajib = SESAAT, D20 butir 3), bukan lagi
        # selalu deterministik.
        if not phase_error:
            _t0 = time.monotonic()
            rc, out, err = run_phase(
                [sys.executable, str(HERE / "completeness.py")], env, timeout=1500)
            if rc != 0:
                summary["failureClass"] = classify_failure(err)
                phase_error = f"Fase kelengkapan gagal (exit {rc}): {err.strip()[-300:]}"
                blokir.append(phase_error)
            _fase("kelengkapan", _t0)

        # Step 0.9 (D7 aktivasi): ekstraksi respirasi dari raw —
        # sesudah fase kelengkapan (body flat usersummary/daily
        # tanggal belum FINAL baru diambil ulang di sana) dan
        # sebelum baseline, agar respirasi_tidur terbaca mesin
        # baseline pada run yang sama. Isi-only dari peta raw
        # terbaru (respirasi_backfill.apply_respirasi); kegagalan
        # = deterministik (pola fase finalitas/baseline).
        if not phase_error:
            _t0 = time.monotonic()
            try:
                import respirasi_backfill as _resp
                summary["respirasi"] = _resp.apply_respirasi(
                    conn, STAGING / "raw")
            except Exception as e:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase respirasi gagal: {e}"
                blokir.append(phase_error)
            _fase("respirasi", _t0)

        # Step 0.8 (D32): baseline pribadi 28 hari (M0) dihitung pada
        # DB kandidat — sesudah finalitas (1/2) + hitung ulang
        # kelengkapan run ini, sebelum build_snapshot yang hanya
        # membaca tabel derived_daily. Kegagalan = deterministik
        # (pola yang sama dengan fase finalitas).
        if not phase_error:
            _t0 = time.monotonic()
            try:
                import baselines as _baselines
                import config_store as _config_store
                summary["baselines"] = _baselines.compute_and_store(
                    conn, started.date(), _config_store.read_config(),
                    now_iso=started.isoformat())
            except Exception as e:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase baseline gagal: {e}"
                blokir.append(phase_error)
            _fase("baseline", _t0)

        # WP-10: provenans pra-build (lihat _fase_provenans_pra_build).
        if not phase_error:
            phase_error = _fase_provenans_pra_build(conn, summary, blokir, _fase)

        # Phase 2: build snapshot kandidat. Tes tertanam build dilewati —
        # Fase 3 menjalankan suite yang sama secara otoritatif sekali.
        if not phase_error:
            benv = {**env, "GARMIN_SNAPSHOT_OUT": str(STAGING / "snapshot.candidate.json"),
                    "GARMIN_SKIP_EMBEDDED_TESTS": "1"}
            _t0 = time.monotonic()
            rc, out, err = run_phase(
                [sys.executable, str(HERE / "build_snapshot.py")], benv, timeout=900)
            if rc != 0:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase build_snapshot gagal (exit {rc}): {err.strip()[-300:]}"
                blokir.append(phase_error)
            _fase("build", _t0)

        # Ingest indeks data mentah run ini ke kandidat.
        if not phase_error:
            _t0 = time.monotonic()
            rc, out, err = run_phase(
                [sys.executable, "-c",
                 "import history_store, raw_store; "
                 "c = history_store.connect(); print(raw_store.ingest(c))"],
                env, timeout=300)
            if rc != 0:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase ingest data mentah gagal (exit {rc}): {err.strip()[-300:]}"
                blokir.append(phase_error)
            _fase("ingestRaw", _t0)

        # WP-6 (D175-G): provenans perangkat dari raw staging,
        # materialisasi derived_daily hari FINAL, dan pembangunan
        # episodes Lapis 3 — sesudah build (finalitas + baseline
        # run ini sudah final) dan sebelum tes. Kegagalan =
        # deterministik, pola fase baseline.
        if not phase_error:
            _t0 = time.monotonic()
            try:
                import history_store as _hs6
                summary["provenans"] = (
                    _hs6.catat_provenans_dari_raw(conn, STAGING / "raw"))
                import materialisasi as _mat
                summary["materialisasi"] = (
                    _mat.materialisasi_hari_final(conn))
                import episodes as _ep
                summary["episodes"] = {"tertulis": _ep.bangun_episodes(conn)}
            except Exception as e:
                summary["failureClass"] = "deterministik"
                phase_error = f"Fase WP-6 (provenans/materialisasi/episodes) gagal: {e}"
                blokir.append(phase_error)
            _fase("wp6", _t0)

        # WP-3 (D172-G): fase finalitas2 DIHAPUS. Build snapshot
        # kini murni baca-saja pada fase perakitannya; upsert 14
        # hari + penyegaran finalitas kedua (seq sama: hanya hash
        # disegarkan, streak tidak naik dua kali — perilaku D21
        # dipertahankan persis) kini terjadi di dalam
        # persiapan_tulis_sebelum_rakit build_snapshot, SEBELUM
        # perakitan snapshot, memakai GARMIN_SYNC_SEQ run ini.

        after = state_hashes(conn)
        n_new, n_changed, n_same = diff_states(before, after)
        summary["counts"] = {"new": n_new, "changed": n_changed, "same": n_same}
        # A5 (Step 0.5c): lonjakan perubahan record tanggal tua.
        try:
            after_rows = {
                r["date"]: {c: r[c] for c in DAILY_COLUMNS}
                for r in conn.execute(f"SELECT {_cols} FROM daily")
            }
            n_old, old_changes = detect_old_record_changes(
                before_rows, after_rows, started.date())
            if old_changes:
                conn.execute(
                    "INSERT OR REPLACE INTO meta (key, value)"
                    " VALUES ('sync_change_detail', ?)",
                    (json.dumps({"syncId": sync_id,
                                 "oldRecordChanges": old_changes},
                                ensure_ascii=False),))
                conn.commit()
            summary["oldRecordChanges"] = old_changes
            if n_old > 3:
                peringatan.append(
                    "S07 Lonjakan perubahan record tanggal tua: "
                    f"{n_old} record berubah (> 3): "
                    + "; ".join(
                        f"{c['date']} ({', '.join(c['fields'])})"
                        for c in old_changes))
        except Exception as e:
            print(f"WARN: deteksi perubahan tanggal tua gagal: {e}")
        endpoints = [r[0] for r in conn.execute(
            "SELECT DISTINCT endpoint FROM raw_responses WHERE id > ?",
            (max_raw_id,))]
        summary["endpoints"] = endpoints

        # Phase 3: tes pipeline sebagai subprocess terhadap kandidat;
        # payload dibaca dari berkas (bukan stdout).
        if not phase_error:
            payload_path = STAGING / "tests_payload.json"
            # SI-76 (D168-G): penanda mode gerbang eksplisit untuk
            # tes yang membandingkan snapshot — menunjuk berkas
            # kandidat yang persis akan terbit (lihat T136(e)/(f)
            # di tests_pipeline.py). Hanya dipasang di Fase 3;
            # run live tanpa penanda mempertahankan perilaku lama.
            tenv = {**env, "GARMIN_GATE_KANDIDAT":
                    str(STAGING / "snapshot.candidate.json")}
            _t0 = time.monotonic()
            # WP-3 (D172-G, R-DEV-07): fase tes gerbang hanya
            # menjalankan tes invarian keadaan-hidup
            # (INVARIAN_SYNC_IDS di tests_pipeline.py) — logika
            # murni/batas sudah di tests_hermetik.py, tes nilai &
            # hitung-ulang berat berjalan di suite penuh mandiri.
            rc, out, err = run_phase(
                [sys.executable, str(HERE / "tests_pipeline.py"),
                 "--payload-out", str(payload_path),
                 "--invarian-saja"], tenv, timeout=1200)
            _fase("tes", _t0)
            if rc == 0 and payload_path.exists():
                try:
                    payload = json.loads(payload_path.read_text(encoding="utf-8"))
                except Exception as e:
                    payload = None
                    summary["failureClass"] = "deterministik"
                    phase_error = f"Fase tes: payload tidak terbaca ({e})"
                    blokir.append(phase_error)
            else:
                summary["failureClass"] = "deterministik"
                phase_error = (f"Fase tes gagal (exit {rc}): "
                               f"{(err or out).strip()[-300:]}")
                blokir.append(phase_error)

        if payload is not None:
            for res in payload["results"]:
                # A.5 (Step 0.5b): SEMUA tes PERINGATAN yang WARN/FAIL
                # masuk daftar peringatan gerbang — seragam.
                if res.get("kelas") == "peringatan" and res["status"] != "PASS":
                    peringatan.append(f"{res['id']} {res['name']}: {res['status']}")
                # D9 + D15: tes kelas BLOKIR apa pun yang FAIL menahan
                # snapshot (S01, K01, G01–G04, C01).
                if res.get("kelas") == "blokir" and res["status"] == "FAIL":
                    blokir.append(f"{res['id']} {res['name']}: FAIL")
            # SI-76 (D168-G): catatan informatif tes (saat ini
            # T136(f) — sinyal revisi riwayat) disalin ke
            # sync_status sebagai saluran informatif resmi,
            # TERPISAH dari daftar peringatan; catatan tidak
            # pernah memengaruhi keputusan gerbang.
            summary["catatan"] = [r["catatan"]
                                  for r in payload["results"]
                                  if r.get("catatan")]
            # WP-6 (D175-G): detektor drift payload mentah —
            # catatan informatif pada saluran yang sama; tidak
            # pernah memengaruhi gerbang (gagal-lunak total).
            try:
                import payload_drift_detector as _drift
                _temuan = _drift.deteksi(STAGING / "raw")
                if _temuan:
                    summary["catatan"] = (
                        list(summary["catatan"])
                        + _drift.teks_catatan(_temuan))
                    summary["driftPayload"] = {
                        ep: {"muncul": t["muncul"],
                             "hilang": t["hilang"]}
                        for ep, t in _temuan.items()}
            except Exception:
                pass

        # Phase 4: pemeriksaan gerbang BLOKIR atas kandidat.
        cand_path = STAGING / "snapshot.candidate.json"
        cand = None
        if not phase_error and cand_path.exists():
            try:
                cand = json.loads(cand_path.read_text(encoding="utf-8"))
            except Exception as e:
                blokir.append(f"Integritas: kandidat snapshot tidak bisa dibaca ({e})")
        if cand is not None:
            failure = check_g02_date(cand, started.date().isoformat())
            if failure:
                blokir.append(failure)
            days_after = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
            acts_after = conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
            days_before = sum(1 for (t, _) in before if t == "daily")
            acts_before = sum(1 for (t, _) in before if t == "activities")
            blokir.extend(check_g01_counts(days_after, acts_after,
                                           days_before, acts_before, last_good))
            digest = (payload or {}).get("historyDigest") or {}
            failure = check_g03_digest(cand, digest)
            if failure:
                blokir.append(failure)
            failure = check_g04_window(cand)
            if failure:
                blokir.append(failure)
            texts = [("kandidat snapshot", cand_path.read_text(encoding="utf-8"))]
            raw_files = STAGING / "raw" / "files"
            if raw_files.exists():
                for f in raw_files.iterdir():
                    if f.is_file():
                        texts.append((f"data mentah {f.name}",
                                      f.read_text(encoding="utf-8", errors="replace")))
            findings = scan_credentials(texts)
            if findings:
                blokir.append("Pindai kredensial (K01): " + "; ".join(findings))
            quick = conn.execute("PRAGMA quick_check").fetchone()[0]
            if quick != "ok":
                blokir.append(f"Integritas history.db: quick_check = {quick}")

        if args.simulate == "blokir":
            blokir.append("SIMULASI BLOKIR: kegagalan kelas BLOKIR sengaja dibuat untuk pengujian")
        if args.simulate == "peringatan":
            peringatan.append("SIMULASI PERINGATAN: selisih kelas PERINGATAN sengaja dibuat untuk pengujian")

        finished = now_run()
        duration_ms = int((finished - started).total_seconds() * 1000)
        summary["finishedAt"] = finished.isoformat()
        summary["durationMs"] = duration_ms

        if blokir:
            # ---- BLOKIR: kandidat dibuang sebagai bukti, produksi utuh.
            if summary["failureClass"] is None:
                summary["failureClass"] = "deterministik"
            conn.execute(
                "UPDATE sync_log SET finished_at = ?, duration_ms = ?, endpoints = ?, "
                "new_records = ?, changed_records = ?, same_records = ?, "
                "status = 'gagal', gate = 'blokir', error = ?, fase_durasi = ? WHERE id = ?",
                (finished.isoformat(), duration_ms,
                 json.dumps(endpoints, ensure_ascii=False),
                 n_new, n_changed, n_same,
                 redact("; ".join(blokir)),
                 json.dumps(fase_ms, ensure_ascii=False), sync_id))
            conn.commit()
            if any(f.startswith("G01") for f in blokir):
                summary["missingRecords"] = compute_missing_records(
                    conn, load_manifest(conn))
            if payload is not None:
                summary["blockedRunTests"] = {
                    "syncId": sync_id, "at": finished.isoformat(),
                    "results": payload["results"],
                }
            conn.close()
            conn = None
            # SI-28(d) (D140-G): sebelum staging dipindah ke
            # karantina, berkas raw-nya digabung ke raw produksi
            # (content-addressed, dedup per hash) dan salinan
            # files/ di staging dihapus — bukti karantina menyimpan
            # index.jsonl + penanda penggabungan, bukan ±24 MB
            # salinan raw per kandidat. Gagal gabung -> salinan
            # dipertahankan (bukti tidak pernah dikorbankan).
            try:
                _lap_raw = gabung_raw_karantina(STAGING / "raw",
                                                prod_raw)
                _fs = STAGING / "raw" / "files"
                if _fs.exists():
                    shutil.rmtree(_fs)
                (STAGING / "raw" / "RAW_DIGABUNG.json").write_text(
                    json.dumps({**_lap_raw, "catatan":
                                "Berkas raw kandidat ini digabung ke"
                                " raw/ produksi (nama = SHA-256 isi);"
                                " verifikasi lewat index.jsonl di"
                                " folder ini."},
                               ensure_ascii=False, indent=2),
                    encoding="utf-8")
                summary["blockedRawDigabung"] = _lap_raw
            except Exception as _e:
                print(f"WARN: gabung raw karantina gagal ({_e}); "
                      "salinan raw staging dipertahankan sebagai bukti")
            BLOCKED_DIR.mkdir(exist_ok=True)
            evidence = BLOCKED_DIR / f"{started.strftime('%Y%m%d-%H%M%S')}-sync{sync_id}"
            if evidence.exists():
                shutil.rmtree(evidence)
            shutil.move(str(STAGING), str(evidence))
            # SI-12 (D135-G): retensi karantina tercatat lewat
            # pangkas_blocked (maks kandidat + terakhir per kelas
            # kegagalan) — menggantikan pangkas diam sebelumnya.
            terpangkas = pangkas_blocked()
            if terpangkas:
                summary["blockedPruned"] = terpangkas
                print("Retensi blocked/: terpangkas "
                      + ", ".join(terpangkas))
            if summary["failureClass"] == "deterministik":
                set_blocked(_blokir_test_id(blokir), blokir[0])
            summary.update(exitCode=1, status="gagal", gate="blokir",
                           blokirGagal=blokir, peringatan=peringatan,
                           error="; ".join(blokir))
        else:
            # ---- LULUS: finalkan kandidat, tukar atomik, terbitkan.
            gate_str = "peringatan" if peringatan else "lulus"
            conn.execute(
                "UPDATE sync_log SET finished_at = ?, duration_ms = ?, endpoints = ?, "
                "new_records = ?, changed_records = ?, same_records = ?, "
                "status = 'sukses', gate = ?, fase_durasi = ? WHERE id = ?",
                (finished.isoformat(), duration_ms,
                 json.dumps(endpoints, ensure_ascii=False),
                 n_new, n_changed, n_same, gate_str,
                 json.dumps(fase_ms, ensure_ascii=False), sync_id))
            days_after = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
            acts_after = conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
            conn.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_good_counts', ?)",
                (json.dumps({"days": days_after, "activities": acts_after}),))
            conn.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_good_manifest', ?)",
                (json.dumps(current_manifest(conn), ensure_ascii=False),))
            conn.commit()
            logs = recent_sync_logs(conn, 20)
            conn.close()
            conn = None
            # Penukaran: data mentah digabung (berkas content-addressed,
            # indeks staging adalah superset salinan), config/CHANGELOG
            # staging menang bila berubah (efek samping kalibrasi sah),
            # lalu history.db ditukar atomik sebagai titik commit.
            sraw = STAGING / "raw"
            if sraw.exists():
                (prod_raw / "files").mkdir(parents=True, exist_ok=True)
                sfiles = sraw / "files"
                if sfiles.exists():
                    for f in sfiles.iterdir():
                        if f.is_file() and not (prod_raw / "files" / f.name).exists():
                            shutil.copy2(f, prod_raw / "files" / f.name)
                sindex = sraw / "index.jsonl"
                if sindex.exists():
                    os.replace(sindex, prod_raw / "index.jsonl")
            for name in ("config.json", "CHANGELOG.md"):
                sfile = STAGING / name
                pfile = GARMIN_HOME / name
                if sfile.exists() and (not pfile.exists()
                                       or sfile.read_bytes() != pfile.read_bytes()):
                    os.replace(sfile, pfile)
            # SI-30 (D142-G): folder seri per-aktivitas dari
            # staging ikut dipromosikan (gabung seperti raw/:
            # berkas staging menimpa nama yang sama; berkas
            # aktivitas lain yang tidak dibangun ulang run ini
            # dipertahankan).
            sseri = STAGING / "seri_aktivitas"
            if sseri.exists():
                pseri = GARMIN_HOME / "seri_aktivitas"
                pseri.mkdir(parents=True, exist_ok=True)
                for f in sseri.iterdir():
                    if f.is_file():
                        shutil.copy2(f, pseri / f.name)
            # WP-6: series.db kandidat ikut dipromosikan atomik
            # tepat sebelum history.db (titik commit).
            _sdb = STAGING / "series.db"
            if _sdb.exists():
                os.replace(_sdb, GARMIN_HOME / "series.db")
            os.replace(STAGING / "history.db", prod_db)
            inject = {
                "asOf": started.isoformat(),
                # SI-29 tindak lanjut (D143-G): payload tes TIDAK
                # lagi ditanam utuh ke snapshot — satu-satunya
                # sumber hasil tes kini berkas pendamping
                # tests_payload.json (diterbitkan langkah yang
                # sama di bawah). Yang dipertahankan di snapshot
                # hanya ringkasan ramping {syncLog}: server Space
                # membaca pipelineTests.syncLog pada jalur
                # muat-hasil (domain E-21; analisis SI-28(e)) dan
                # peralihannya ke pendamping tidak terverifikasi
                # — jangan putus jalur itu demi angka ukuran.
                "pipelineTests": {
                    "syncLog": (payload or {}).get("syncLog")},
                "keyInfo": (payload or {}).get("keyInfo"),
                "syncGate": {
                    "status": "lulus_dengan_peringatan" if peringatan else "lulus",
                    "peringatan": peringatan, "blokirGagal": [],
                    "ranAt": finished.isoformat(), "syncId": sync_id,
                    "trigger": args.trigger, "asOf": started.isoformat(),
                },
                "syncLog": logs,
            }
            decide_and_promote(STAGING / "snapshot.candidate.json",
                               SNAPSHOT, [], peringatan, inject)
            # Perbaikan sinkron (D96-G): berkas sampingan yang dibangun
            # build_snapshot di samping snapshot kandidat — konteks
            # chat (Gelombang 5) dan penanda analisis agen ke-10
            # (D89-G) — ikut diterbitkan pada jalur sukses ini saja.
            # Tanpa langkah ini keduanya tertinggal versi lama di
            # folder utama lalu terhapus bersama staging; kandidat
            # terblokir tetap tidak mengotori penanda terbit karena
            # penukaran hanya terjadi sesudah gerbang lulus.
            for name in ("chat_context.json", "penanda_analisis.json",
                         "tests_payload.json"):
                sfile = STAGING / name
                if sfile.exists():
                    os.replace(sfile, GARMIN_HOME / name)
            # SI-29 (D142-G terbit ganda; D143-G penutup):
            # tests_payload.json adalah berkas PENDAMPING hasil
            # tes yang terbit resmi di folder utama pada langkah
            # terbit yang sama. Sejak D143-G ia SATU-SATUNYA
            # sumber hasil tes (tahap Space sudah beralih
            # membacanya — AG79); snapshot hanya menyisakan
            # ringkasan ramping pipelineTests {syncLog} untuk
            # jalur muat-hasil Space (E-21).
            _pendamping = GARMIN_HOME / "tests_payload.json"
            if _pendamping.exists():
                summary["berkasPendampingTes"] = {
                    "nama": "tests_payload.json",
                    "byte": _pendamping.stat().st_size,
                    "sha256": hashlib.sha256(
                        _pendamping.read_bytes()).hexdigest(),
                    "sumber": "payload fase tes run ini "
                              "(satu-satunya sumber hasil tes "
                              "sejak D143-G)",
                }
            # Step 0.7 (D28): passthrough info olahraga — salin blok olahragaInfo dari snapshot yang baru terpromosi (bekas
            # kandidat) ke sync_status.json agar Diagnostik/Space melihat tipe tak dikenal tanpa membuka snapshot.
            try:
                _pub = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
                if isinstance(_pub.get("olahragaInfo"), dict):
                    summary["olahragaInfo"] = _pub["olahragaInfo"]
            except Exception:
                pass
            snap_bytes = SNAPSHOT.read_bytes()
            summary["snapshotBytes"] = len(snap_bytes)
            summary["snapshotSha256"] = hashlib.sha256(snap_bytes).hexdigest()
            summary.update(exitCode=0, status="sukses",
                           gate="peringatan" if peringatan else "lulus",
                           peringatan=peringatan, blocked=None)
            try: import laporan_pasca_sinkron as _lap; summary["laporan"] = _lap.regenerasi_laporan_pasca_promosi()  # D183-G 1(c): regenerasi PDF pasca-promosi, gagal-lunak — hasil hanya dicatat di sub-objek "laporan", tak mengubah status/gate/exitCode.
            except Exception: summary["laporan"] = {"dicoba": True, "sukses": False, "per_format": {}, "data_sampai": None}
            # D191-G Bagian 3(c): kait cadangan GitHub fail-soft (timeout 60 detik) sesudah promosi sukses — gangguan apa pun hanya peringatan tercetak, tidak mengubah status/gate/exitCode sinkron; status kait tercatat oleh modul itu sendiri di status_backup_github.json.
            try: _rb = subprocess.run([sys.executable, str(HERE / "github_backup.py"), "--fail-soft"], timeout=60, capture_output=True, text=True); print(f"sync.py: kait cadangan GitHub (fail-soft) exit {_rb.returncode} — {((_rb.stdout or '').strip().splitlines() or ['tanpa keluaran'])[-1]}")
            except Exception as _eb: print(f"sync.py: PERINGATAN kait cadangan GitHub (fail-soft): {_eb}")
            shutil.rmtree(STAGING, ignore_errors=True)
    except Exception as e:
        finished = now_run()
        if conn is not None:
            try:
                conn.execute(
                    "UPDATE sync_log SET finished_at = ?, status = 'gagal', "
                    "gate = 'blokir', error = ? WHERE id = ?",
                    (finished.isoformat(), redact(f"sync.py berhenti: {e}"), sync_id))
                conn.commit()
            except Exception:
                pass
        summary.update(exitCode=1, status="gagal", gate="blokir",
                       error=f"sync.py berhenti: {e}",
                       finishedAt=finished.isoformat())
    finally:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        # Step 0.6a (D26b): keputusan susulan untuk run berikutnya,
        # dihitung pada setiap run nyata (lulus maupun blokir).
        try:
            _attach_followup_decision(summary, started)
        except Exception:
            pass
        write_status()
        # SI-11 (D135-G): beri makan substrat belajar otomatis di akhir run resmi — append RUN_LOG + regenerasi turunan +
        # cek kelengkapan berkala. Gagal-lunak mutlak: kegagalan pencatatan TIDAK boleh mengubah hasil run; ia tampil
        # sebagai peringatan bernama di keluaran run.
        try:
            import learning_cycle as _siklus_belajar
            _siklus_belajar.catat_run_sinkron()
        except Exception:
            print("PERINGATAN SUBSTRAT-BELAJAR (SI-11): pencatatan "
                  "siklus belajar gagal; hasil run sinkron tidak "
                  "terpengaruh.")
        try:
            release_lock_file(lock_fh, LOCK_PATH)
        except Exception:
            pass
