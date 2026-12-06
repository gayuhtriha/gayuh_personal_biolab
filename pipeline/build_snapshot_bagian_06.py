# Bagian 06 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_main_03(cfg_full, snap):

    # Step 0.9 (D36): blok lifeEvents — jurnal konteks harian dari
    # tabel life_events (ditulis CLI life_events.py) + daftar
    # tanggal yang dikecualikan dari baseline target ini.
    try:
        snap["lifeEvents"] = build_life_events_block(
            END.isoformat(), cfg_full)
    except Exception as e:
        print(f"WARN: lifeEvents unavailable: {e}")

    # Step 0.9b (D37): blok physicalStrainNeuralRecovery — peta
    # kuadran strain fisik x pemulihan saraf 7 hari, dihitung
    # strain_recovery.py dari history.db (beban aktivitas +
    # derived_daily) pada DB kandidat yang sama.
    try:
        import strain_recovery as _sr
        _sc = buka_koneksi_baca_saja()
        try:
            snap["physicalStrainNeuralRecovery"] = _sr.compute_block(
                _sc, END.isoformat(), cfg_full)
        finally:
            _sc.close()
    except Exception as e:
        print(f"WARN: physicalStrainNeuralRecovery unavailable: {e}")

    # Step v1.0 (D41): blok sportsSummary7d — ringkasan olahraga
    # 7 hari kalender terakhir dari tabel activities + seri HR
    # detail raw; aiInsight-nya membaca acwr + kuadran blok
    # physicalStrainNeuralRecovery yang BARUSAN dihitung di atas.
    try:
        import sports_summary as _ss
        _ssc = buka_koneksi_baca_saja()
        try:
            snap["sportsSummary7d"] = _ss.compute_block(
                _ssc, cfg_full, END.isoformat(),
                strain_block=snap.get(
                    "physicalStrainNeuralRecovery"))
        finally:
            _ssc.close()
    except Exception as e:
        print(f"WARN: sportsSummary7d unavailable: {e}")

    # Gelombang 3 Graph (D69-G/D70-G): blok ambientStrain kini
    # berisi keluaran cara baru "Beban di luar olahraga" —
    # matriks MINGGU KALENDER untuk penilaian utama 06:00-17:30
    # (Pagi/Siang/Sore) + keterangan pola pakai Malam, dihitung
    # ambient_strain_v2.py dari tabel hr_series + hr_unreadable
    # di berkas DB GARMIN_HOME aktif, dievaluasi per asOf run
    # ini. Cara lama (D38/D40/D46) dimatikan & diarsipkan (D73-G).
    try:
        import ambient_strain_v2 as _amb2
        snap["ambientStrain"] = _amb2.analyze_calendar_week(
            GARMIN_HOME / "history.db", END.isoformat(),
            ASOF.isoformat(), cfg_full)
    except Exception as e:
        print(f"WARN: ambientStrain unavailable: {e}")

    # Step 0.10 (D47): blok healthRecords — rekam medis MCU/lab
    # dari tabel health_records (CLI health_records.py).
    try:
        snap["healthRecords"] = build_health_records_block()
    except Exception as e:
        print(f"WARN: healthRecords unavailable: {e}")

    # Step 0.10 (D47 Lapis 1): blok top-level monthlyAggregates —
    # agregat median/rentang bulanan untuk konteks AI ringkas.
    try:
        snap["monthlyAggregates"] = build_monthly_aggregates_block(
            cfg_full)
    except Exception as e:
        print(f"WARN: monthlyAggregates unavailable: {e}")

    # Step 0.10 (D48): blok aiGuardrails — pagar statistik
    # deterministik untuk instruksi sistem Tanya AI.
    try:
        snap["aiGuardrails"] = build_ai_guardrails_block(
            END.isoformat())
    except Exception as e:
        print(f"WARN: aiGuardrails unavailable: {e}")

    # Patch v0.10.2 (D52): indeks harian padat 365 hari —
    # konteks kronologis Tanya AI tanpa memindai snapshot.
    try:
        snap["dailyHistoryCompact"] = \
            build_daily_history_compact_block(cfg_full)
    except Exception as e:
        print(f"WARN: dailyHistoryCompact unavailable: {e}")

    # D184-G Bagian 1: blok `perangkat` — identitas jam dari
    # tabel perangkat (diisi fase provenans pra-build sync dari
    # pindaian raw/); nama/firmware null + status
    # 'menunggu_sinkron_perangkat' bila belum tersedia — jujur,
    # tanpa angka karangan. Kegagalan baca tidak menggagalkan
    # build: baca_perangkat sendiri tidak pernah melempar.
    try:
        import history_store as _hs_per
        _pc = buka_koneksi_baca_saja()
        try:
            snap["perangkat"] = _hs_per.baca_perangkat(_pc)
        finally:
            _pc.close()
    except Exception as e:
        print(f"WARN: perangkat unavailable: {e}")

    # D189-G Bagian 3a: blok `petaPanasDetakJam` — peta panas
    # detak jantung per jam (matriks hari x jam, dua lensa)
    # dari modul resmi peta_panas_detak.py atas series.db
    # pendamping (koneksi baca-saja di dalam modul). Modul yang
    # sama persis merender heatmap PDF Laporan Sebulan, jadi
    # angka kartu aplikasi dan angka laporan tidak berbeda
    # sumber.
    try:
        import peta_panas_detak as _ppd
        snap["petaPanasDetakJam"] = _ppd.bangun_blok(
            GARMIN_HOME / "series.db")
    except Exception as e:
        print(f"WARN: petaPanasDetakJam unavailable: {e}")

    # Gelombang 1 Graph (D58-G..D62-G): blok fiturGelombang1 —
    # F01 deviasi multi-sinyal, F02 keteraturan tidur, F03 hutang
    # tidur peluruhan, F04 label transparansi BB/stres, F05 panel
    # mingguan; dihitung wave1_features.py dari history.db salinan.
    try:
        import wave1_features as _w1
        _w1c = buka_koneksi_baca_saja()
        try:
            snap["fiturGelombang1"] = _w1.compute_block(
                _w1c, cfg_full, END.isoformat())
        finally:
            _w1c.close()
    except Exception as e:
        print(f"WARN: fiturGelombang1 unavailable: {e}")

    # Gelombang 2 Graph (D63-G..D66-G): blok wawasanAtAGlance —
    # item wawasan berbahasa makna SIAP TAMPIL untuk At a Glance,
    # diturunkan insight_engine.py dari blok yang sudah terhitung
    # di snapshot ini (fiturGelombang1, baselines, atAGlance);
    # termasuk skenario hutang tidur n+7 berlabel "Skenario
    # hitungan, bukan ramalan". Tanpa hitungan ulang dari DB.
    try:
        import insight_engine as _ie
        snap["wawasanAtAGlance"] = _ie.compute_block(snap, cfg_full)
    except Exception as e:
        print(f"WARN: wawasanAtAGlance unavailable: {e}")

    # Gelombang 5 Graph (D86-G): blok penghubungKejadian — pola
    # antarhari dari data user sendiri yang LOLOS ambang bukti
    # (prototipe audit AI-03 diangkat live oleh
    # penghubung_kejadian.py; ambang persis prototipe). Hanya
    # pola terbit yang masuk snapshot; pola ditahan tercatat di
    # laporan gelombang. Dihitung dari history.db yang sama.
    try:
        import penghubung_kejadian as _pk
        _pkc = buka_koneksi_baca_saja()
        try:
            snap["penghubungKejadian"] = _pk.compute_block(
                _pkc, catat_stabilitas=True)
        finally:
            _pkc.close()
    except Exception as e:
        print(f"WARN: penghubungKejadian unavailable: {e}")

    # D138-G: polaWawasan — keluarga W Laporan Wawasan Pertama.
    # Jalur penegakan gerbang (hitung-ulang live dari history.db)
    # ke snapshot; blok terbit hanya bila lolos gerbang +
    # ambang lama. Selisih vonis berkas vs hitung-ulang dicatat
    # ke registri (gagal-lunak). Terpisah dari
    # penghubungKejadian: P5 gagal gerbang atas hubungan yang
    # sama dengan W08, jadi satu blok akan memuat dua vonis yang
    # berselisih.
    try:
        import pola_wawasan as _pw
        _pwc = buka_koneksi_baca_saja()
        try:
            snap["polaWawasan"] = _pw.compute_block(
                _pwc, rekam_selisih=True, catat_stabilitas=True)
        finally:
            _pwc.close()
    except Exception as e:
        print(f"WARN: polaWawasan unavailable: {e}")

    # D141-G: pitaHrv — SI-13 Pita HRV pribadi (lnRMSSD gulir
    # 7 hari + pita SWC + CV), keputusan user 2026-12-03 10:49
    # WIB. Murni-tambahan (schemaVersion tetap 7); data belum
    # cukup -> blok berstatus jujur "belum cukup", bukan absen
    # diam-diam dan bukan angka tebakan.
    try:
        import pita_hrv as _ph
        _phc = buka_koneksi_baca_saja()
        try:
            snap["pitaHrv"] = _ph.compute_block(
                _phc, cfg_full, snap.get("generatedForDate"))
        finally:
            _phc.close()
    except Exception as e:
        print(f"WARN: pitaHrv unavailable: {e}")

    # D142-G: hrMalam — SI-26 detak malam dari seri per menit
    # (keputusan user 2026-12-03 11:49 WIB; prasyarat SI-18
    # selesai di ronde yang sama). Murni-tambahan (schemaVersion
    # tetap 7); malam gagal gerbang cakupan / baseline belum
    # cukup -> blok berstatus jujur "belum cukup".
    try:
        import hr_malam as _hm
        _hmc = buka_koneksi_baca_saja()
        try:
            snap["hrMalam"] = _hm.compute_block(
                _hmc, cfg_full, snap.get("generatedForDate"))
        finally:
            _hmc.close()
    except Exception as e:
        print(f"WARN: hrMalam unavailable: {e}")

    # D142-G: kerataanMinggu — SI-27 monotony versi pribadi
    # (keputusan user 2026-12-03 11:49 WIB). Murni-tambahan
    # (schemaVersion tetap 7); tafsir hanya terhadap riwayat
    # user sendiri, tanpa ambang klasik literatur.
    try:
        import kerataan_minggu as _km
        _kmc = buka_koneksi_baca_saja()
        try:
            snap["kerataanMinggu"] = _km.compute_block(
                _kmc, cfg_full, snap.get("generatedForDate"))
        finally:
            _kmc.close()
    except Exception as e:
        print(f"WARN: kerataanMinggu unavailable: {e}")

    # Agen ke-10 Graph (D89-G..D92-G): blok analisisPascaOlahraga
    # — analisis per aktivitas + peristiwa taksonomi + penanda
    # analisis deterministik, dihitung analisis_pasca_olahraga.py
    # dari history.db dan blok snapshot run ini (mekanisme
    # deterministik-templat; tanpa panggilan model live). Berkas
    # penanda ditulis mengikuti lokasi OUT (staging saat jalur
    # sync) agar penanda hanya maju bersama snapshot yang terbit:
    # kandidat terblokir gerbang tidak mengotori penanda terbit.
    try:
        import analisis_pasca_olahraga as _apo
        _apoc = buka_koneksi_baca_saja()
        try:
            # Usulan 081 (D94-G): simpan PERSISTEN seri rincian
            # kini terjadi SEBELUM perakitan (WP-3 — lihat
            # _simpan_seri_sebelum_rakit di main); di sini analisis
            # murni membaca lewat koneksi baca-saja.
            snap["analisisPascaOlahraga"] = _apo.compute_block(
                _apoc, snap, cfg_full)
        finally:
            _apoc.close()
        _apo.tulis_penanda(
            OUT.parent / "penanda_analisis.json",
            snap["analisisPascaOlahraga"]["penanda"])
    except Exception as e:
        print(f"WARN: analisisPascaOlahraga unavailable: {e}")

    # Gelombang Cuaca Graph: blok kartuHarian — kartu "Hari ini
    # sebaiknya bagaimana" (Kandidat A-E riset faktor luar
    # Bagian 2) + konteksCuaca hasil uji cuaca malam (Bagian A
    # gelombang ini). Dihitung kartu_harian.py HANYA dari blok
    # snapshot yang sudah terhitung di atas + dataset cuaca
    # cache lokal (cuaca_konteks.json; API cuaca TIDAK dipanggil
    # dari build — dataset dibangun skrip cuaca_konteks.py).
    # Kartu sebelumnya dibaca dari berkas snapshot terbit
    # sebelumnya di lokasi OUT (bila ada) untuk aturan
    # frekuensi deterministik kartu_harian.
    try:
        import kartu_harian as _kh
        _konteks_cuaca = None
        try:
            import cuaca_konteks as _ck
            import cuaca_uji as _cu
            if _ck.BERKAS_DATASET.exists():
                _ds_cuaca = json.loads(
                    _ck.BERKAS_DATASET.read_text(encoding="utf-8"))
                _cuc = buka_koneksi_baca_saja()
                try:
                    _hasil_cuaca = _cu.uji_semua(
                        _cuc, _ds_cuaca.get("perTanggal") or {})
                finally:
                    _cuc.close()
                _konteks_cuaca = _cu.blok_konteks_dari_hasil(
                    _hasil_cuaca, _ds_cuaca.get("provenance") or {})
        except Exception as _e:
            print(f"WARN: konteks cuaca kartu harian unavailable: {_e}")
        _kartu_sebelumnya = None
        try:
            if OUT.exists():
                _prev_snap = json.loads(OUT.read_text(encoding="utf-8"))
                if isinstance(_prev_snap.get("kartuHarian"), dict):
                    _kartu_sebelumnya = _prev_snap["kartuHarian"]
        except Exception:
            _kartu_sebelumnya = None
        snap["kartuHarian"] = _kh.compute_block(
            snap, cfg_full, konteks_cuaca=_konteks_cuaca,
            kartu_sebelumnya=_kartu_sebelumnya)
    except Exception as e:
        print(f"WARN: kartuHarian unavailable: {e}")

    # WP-7 (D177-G): tiga blok FeaturePlugin Gelombang A
    # (FP-01 keteraturanSirkadian, FP-02 kecerdasanIntermiten,
    # FP-03 efisiensiTermalAqi) — dirakit lewat jalur resmi
    # plugins.rakit_plugin dari registri FeaturePlugin; isolasi
    # kegagalan per plugin ada di modul perakit itu, jadi satu
    # plugin rusak tidak menggagalkan snapshot.
    try:
        from plugins import rakit_plugin as _rp
        _rpc = buka_koneksi_baca_saja()
        try:
            _rp.terapkan_plugin_ke_snapshot(
                snap, _rpc, cfg_full, snap.get("generatedForDate"))
        finally:
            _rpc.close()
    except Exception as e:
        print(f"WARN: plugin Gelombang A unavailable: {e}")

    # Perbaikan urutan WP-10: blok plugin WAJIB terpasang ke
    # snapshot SEBELUM konteks chat dibangun di bawah — baris
    # statusPlugin konteks membaca blok plugin snapshot run
    # ini; urutan lama membuat status plugin selalu tertinggal
    # satu sinkron (akar FAIL T78 pada snapshot plugin pertama).
    # Gelombang 5 Graph (D85-G): berkas konteks chat padat
    # chat_context.json ditulis di samping berkas snapshot
    # (mengikuti OUT agar jalur staging sync.py menaruhnya di
    # folder kandidat yang sama) + blok meta konteksChat di
    # snapshot. Konteks dibangun dari snapshot run ini +
    # history.db; anggaran < 8.000 token dijaga tes T78.
    try:
        import chat_context as _cc
        _ccc = buka_koneksi_baca_saja()
        try:
            _ctx = _cc.bangun_konteks(snap, _ccc, cfg_full)
        finally:
            _ccc.close()
        _ctx_path = OUT.parent / "chat_context.json"
        _ctx_path.write_text(json.dumps(
            _ctx, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")
        snap["konteksChat"] = {
            "berkas": "chat_context.json",
            "perkiraanToken": _ctx["perkiraanToken"],
            "anggaranToken": _cc.ANGGARAN_TOKEN,
            "ukuranByte": _cc.ukuran_byte(_ctx),
            "heuristikToken": "karakter JSON padat / 2,7 "
                              "(WP-2 v4 D171-G; sebelumnya 3,5 audit AI-01)",
        }
    except Exception as e:
        print(f"WARN: chat context unavailable: {e}")

    # Program Blueprint v2.0 Gelombang A (D114-G): blok M2
    # bebanLatihan (TRIMP Banister + ATL/CTL/TSB), M3 pelatihTidur
    # (kebutuhan + utang 7 hari + nadir/midpoint/recharge), M1
    # kesiapan (skor transparan blueprint; menjawab F10). Blok
    # murni-tambahan — schemaVersion tetap 7. Dihitung modul
    # masing-masing dari history.db; kegagalan satu blok tidak
    # menggagalkan build.
    try:
        _bpc = buka_koneksi_baca_saja()
        try:
            _target_bp = snap.get("generatedForDate")
            import beban_trimp as _bt
            import pelatih_tidur as _pt
            import kesiapan as _ks
            try:
                snap["bebanLatihan"] = _bt.compute_block(
                    _bpc, cfg_full, _target_bp)
            except Exception as e:
                print(f"WARN: bebanLatihan unavailable: {e}")
            try:
                snap["pelatihTidur"] = _pt.compute_block(
                    _bpc, cfg_full, _target_bp)
            except Exception as e:
                print(f"WARN: pelatihTidur unavailable: {e}")
            try:
                snap["kesiapan"] = _ks.compute_block(
                    _bpc, cfg_full, _target_bp)
            except Exception as e:
                print(f"WARN: kesiapan unavailable: {e}")
        finally:
            _bpc.close()
    except Exception as e:
        print(f"WARN: blueprint gelombang A unavailable: {e}")


def _bantuan_main_04(snap, days, activities, details, at_a_glance, week_total, cfg_full=_BANTUAN_TIDAK_TERIKAT):
    # WP-6 temuan: parameter cfg_full hilang saat penguraian
    # WP-5 — ketujuh blok Gelombang B/D/E di bawah selalu gagal
    # "name 'cfg_full' is not defined" dan absen dari snapshot
    # (SC01 FAIL sejak itu). Kini diteruskan eksplisit dari
    # main(); sentinel hanya pengaman tanda tangan lama.

    # Program Blueprint v2.0 Gelombang B/D/E (D115-G/D117-G/
    # D118-G): blok konteksHidup (M6), kecerdasanLari (M4),
    # stresResiliensi (M7), radarAnomali (M8), healthspan (M9),
    # rencanaAdaptif (M11), dan briefMalam (M10 — terakhir karena
    # membaca pelatihTidur + rencanaAdaptif dari snapshot). Semua
    # murni-tambahan, schemaVersion tetap 7, kegagalan satu blok
    # tidak menggagalkan build. Gelombang C (M13 report_engine)
    # adalah alat mandiri dari history.db — tanpa blok snapshot.
    try:
        _bp2 = buka_koneksi_baca_saja()
        try:
            _t2 = snap.get("generatedForDate")
            import konteks_hidup as _kh
            import kecerdasan_lari as _kl
            import stres_resiliensi as _sr
            import radar_anomali as _ra
            import healthspan as _hs
            import rencana_adaptif as _rad
            import brief_malam as _bm
            for _nama, _fn in (
                    ("konteksHidup",
                     lambda: _kh.compute_block(_bp2, cfg_full, _t2,
                                               snap)),
                    ("kecerdasanLari",
                     lambda: _kl.compute_block(_bp2, cfg_full, _t2)),
                    ("stresResiliensi",
                     lambda: _sr.compute_block(_bp2, cfg_full, _t2)),
                    ("radarAnomali",
                     lambda: _ra.compute_block(_bp2, cfg_full, _t2)),
                    ("healthspan",
                     lambda: _hs.compute_block(_bp2, cfg_full, _t2,
                                               snap)),
                    ("rencanaAdaptif",
                     lambda: _rad.compute_block(_bp2, cfg_full, _t2,
                                                snap)),
                    ("briefMalam",
                     lambda: _bm.compute_block(_bp2, cfg_full, _t2,
                                               snap))):
                try:
                    snap[_nama] = _fn()
                except Exception as e:
                    print(f"WARN: {_nama} unavailable: {e}")
        finally:
            _bp2.close()
    except Exception as e:
        print(f"WARN: blueprint gelombang B/D/E unavailable: {e}")

    # Regression tests (Step 0.2): run against history.db at the end of
    # every refresh and embed the results into the snapshot. A failing or
    # crashing test run never blocks the snapshot itself.
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import tests_pipeline
        # Step 0.5b: sync.py menjalankan suite secara otoritatif sekali
        # sebagai subprocess terhadap DB kandidat; build di dalam sync
        # melewatinya (GARMIN_SKIP_EMBEDDED_TESTS) agar tidak dua kali.
        if os.environ.get("GARMIN_SKIP_EMBEDDED_TESTS") != "1":
            # Step 0.6b (SC01/D27): payload persis ini diteruskan agar
            # SC01 memvalidasi dict yang sama yang akan disimpan.
            # SI-29 tindak lanjut (D143-G): payload utuh TIDAK lagi
            # ditanam ke snapshot (sumber hasil tes = berkas
            # pendamping tests_payload.json); yang tertanam hanya
            # ringkasan ramping {syncLog} untuk jalur muat-hasil
            # Space (E-21) — bentuk yang sama dengan inject sync.py.
            _payload_tes = tests_pipeline.run_all(
                snapshot_payload=snap)
            snap["pipelineTests"] = {
                "syncLog": _payload_tes.get("syncLog")}
    except Exception as e:
        print(f"WARN: pipeline tests unavailable: {e}")

    # Step 0.7 (D31): kamus endpoints diterapkan SETELAH pipelineTests
    # tertanam (kedua salinan syncLog berbagi satu kamus). Pada jalur
    # sync.py (tes dilewati di sini), transformasi yang sama diterapkan
    # sync.py saat promosi setelah inject.
    apply_endpoint_dictionary(snap)
    # SI-30 (D142-G): seri detail aktivitas keluar dari snapshot
    # ke berkas per-aktivitas (folder seri_aktivitas/ di samping
    # OUT; staging saat jalur sync, dipromosikan sync.py).
    _es = eksternalisasi_seri(snap)
    if _es:
        print(f"SI-30: {_es['jumlahBerkas']} berkas seri "
              f"per-aktivitas ({_es['totalByteSeri']} byte) "
              "keluar dari snapshot")
    # Step 0.7 (D31): penulisan MINIFIED — separators ringkas tanpa
    # indent (menghapus ±42,6% whitespace audit Step 0.6b).
    OUT.write_text(json.dumps(snap, ensure_ascii=False,
                              separators=(",", ":")))
    print(f"days={len(days)} activities={len(activities)} details={len(details)}")
    print("glance HR resting", at_a_glance["heartRate"]["resting"], "avg7d", at_a_glance["heartRate"]["avg7dResting"],
          "| intensity week", week_total, "| cal", at_a_glance["calories"],
          "| stress", at_a_glance["stress"]["avg"], "| BB", at_a_glance["bodyBattery"],
          "| sleepScore", at_a_glance["sleepScore"]["score"], "| HRV", at_a_glance["hrvStatus"])
    for aid, d in details.items():
        print("DET", aid, d.get("name"), "routePts", len((d.get("route") or {}).get("points", [])),
              "seriesPts", len(d.get("series") or []), "splits", len(d.get("splits", [])))


def main():
    settings = run("settings")
    # Gelombang 4 (D83-G; audit A-36): turunkan zona konversi dari
    # zona waktu akun Garmin.
    global _TZ_AKTIF
    try:
        _TZ_AKTIF = ZoneInfo(settings.get("timeZone")
                             or "Asia/Jakarta")
    except Exception:
        _TZ_AKTIF = LOCAL
    _wp5_h01 = _bantuan_main_01()
    if _wp5_h01[0] is not _BANTUAN_TIDAK_TERIKAT:
        cfg_full = _wp5_h01[0]
    days = _wp5_h01[1]
    week_total = _wp5_h01[2]
    at_a_glance = _wp5_h01[3]
    activities = _wp5_h01[4]
    _stored_rows = _wp5_h01[5]
    details = _wp5_h01[6]
    _dc_conn = _wp5_h01[7]
    _dc_cache = _wp5_h01[8]
    _dc_hash = _wp5_h01[9]
    _dc_rotasi = _wp5_h01[10]
    _dc_pending = _wp5_h01[11]
    _wp5_h02 = _bantuan_main_02(activities, _dc_cache, _dc_rotasi, details, _dc_pending, _dc_hash, _dc_conn, _stored_rows, days, cfg_full, settings, at_a_glance)
    snap = _wp5_h02[0]
    _bantuan_main_03(cfg_full, snap)
    _bantuan_main_04(snap, days, activities, details, at_a_glance, week_total, cfg_full)


if __name__ == "__main__":
    main()
