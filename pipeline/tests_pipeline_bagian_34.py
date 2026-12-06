# Bagian 34 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


# ---------- Pembantu invarian T113 (D190-G) ----------
# Ditempatkan di bagian ini karena tests_pipeline_bagian_23.py
# mencapai batas baris R-DEV-02; nama dimuat ke ruang nama
# facade yang sama dan dipakai test_t113 saat dipanggil.

def _tupel_pola_w(blok):
    """Tupel pembanding invarian pola W: (id, arah, kekuatan,
    selang kepercayaan ESS, nilai pFdr) per pola terbit,
    terurut id. Arah diturunkan dari tanda kekuatan (rho):
    positif / negatif / nol — pola tidak membawa medan arah
    tersendiri, tanda rho adalah arahnya."""
    out = []
    for p in (blok or {}).get("pola") or []:
        rho = p.get("kekuatan")
        arah = ("positif" if isinstance(rho, (int, float))
                and rho > 0 else "negatif"
                if isinstance(rho, (int, float)) and rho < 0
                else "nol")
        sk = p.get("sk95")
        out.append((p.get("id"), arah, rho,
                    tuple(sk) if isinstance(sk, list) else sk,
                    p.get("pFdr")))
    return sorted(out)


def _cek_invarian_a(blok_live, blok_simpan):
    """Invarian dinamis lapis (a) D190-G: tupel pola W blok
    tersimpan IDENTIK PERSIS dengan hitung-ulang segar.
    Mengembalikan (ok, rincian)."""
    if not isinstance(blok_simpan, dict):
        return False, "blok polaWawasan tersimpan tidak ada"
    a, b = _tupel_pola_w(blok_live), _tupel_pola_w(blok_simpan)
    if a == b:
        return True, (f"{len(a)} tupel (id, arah, kekuatan, "
                      f"SK ESS, pFdr) identik persis")
    beda = [x for x in a if x not in b] + [x for x in b
                                          if x not in a]
    return False, f"tupel berbeda: {beda[:4]}"


def _cek_invarian_b(blok):
    """Invarian dinamis lapis (b) D190-G: setiap pola terbit
    memenuhi aturan gerbang statistik proyek, diturunkan
    PERSIS dari kode modulnya (bukan ambang karangan):
    ESS >= 20 (periksa_pola.N_EFEKTIF_MIN), SK 95% ESS tidak
    menyentuh 0, pFdr < 0,05 (periksa_pola.ALPHA_FDR) dengan
    pembagi FDR keluarga terkunci 30 dan gabungan 47
    (periksa_pola/pola_wawasan M_W/M_TOTAL_TERKUNCI; jumlah
    pola W terdaftar = pembagi keluarga itu), ambang lama
    |rho| >= 0,30 dan n >= 20 (pola_wawasan SPEARMAN_MIN /
    N_MIN), dan stabilitas sekuensial D173-G (pola terbit
    tercatat pernahTerbit di registri evaluasi, atau lolos
    _lolos_stabilitas atas state termasuk evaluasi kini).
    Mengembalikan (ok, rincian)."""
    import periksa_pola as _ppg
    import pola_wawasan as _pwm
    masalah = []
    pg = (blok or {}).get("penegakanGerbang") or {}
    if pg.get("pembagiFdrTerkunci") != _pwm.M_W_TERKUNCI:
        masalah.append("pembagi FDR blok != M_W terkunci "
                       f"({_pwm.M_W_TERKUNCI})")
    if (_pwm.M_W_TERKUNCI != _ppg.M_W_TERKUNCI
            or _pwm.M_TOTAL_TERKUNCI != _ppg.M_TOTAL_TERKUNCI):
        masalah.append("konstanta pembagi pola_wawasan != "
                       "periksa_pola (30/47)")
    if (blok.get("lensa") or {}).get("pembagiFdrTerkunci") \
            != _pwm.M_W_TERKUNCI:
        masalah.append("pembagi FDR lensa != M_W terkunci")
    if blok.get("jumlahDiuji") != _pwm.M_W_TERKUNCI:
        masalah.append("jumlah pola W terdaftar "
                       f"{blok.get('jumlahDiuji')} != pembagi "
                       f"keluarga terkunci {_pwm.M_W_TERKUNCI}")
    state = _ppg.baca_registri_evaluasi()
    sampai = (blok.get("rentangData") or {}).get("sampai")
    if sampai:
        state = _ppg.state_evaluasi_termasuk(
            state, [("wawasanPertama", p.get("id"))
                    for p in blok.get("pola") or []], sampai)
    ditahan_stab = set(pg.get("idDitahanStabilitas") or [])
    for p in blok.get("pola") or []:
        pid = p.get("id")
        ess = p.get("jumlahPasanganEfektif")
        if not isinstance(ess, (int, float)) \
                or ess < _ppg.N_EFEKTIF_MIN:
            masalah.append(f"{pid}: ESS {ess} < "
                           f"{_ppg.N_EFEKTIF_MIN}")
        sk = p.get("sk95")
        if not isinstance(sk, list) or len(sk) != 2 \
                or sk[0] <= 0 <= sk[1]:
            masalah.append(f"{pid}: SK {sk} menyentuh/tidak "
                           "terbentuk di 0")
        pf = p.get("pFdr")
        if not isinstance(pf, (int, float)) \
                or pf >= _ppg.ALPHA_FDR:
            masalah.append(f"{pid}: pFdr {pf} >= "
                           f"{_ppg.ALPHA_FDR}")
        rho = p.get("kekuatan")
        if not isinstance(rho, (int, float)) \
                or abs(rho) < _pwm.SPEARMAN_MIN:
            masalah.append(f"{pid}: |rho| {rho} < "
                           f"{_pwm.SPEARMAN_MIN}")
        n = p.get("jumlahPasangan")
        if not isinstance(n, int) or n < _pwm.N_MIN:
            masalah.append(f"{pid}: n {n} < {_pwm.N_MIN}")
        if pid in ditahan_stab:
            masalah.append(f"{pid}: terbit tetapi tercatat "
                           "ditahan stabilitas")
        e_stab = state.get(f"wawasanPertama:{pid}") or {}
        if not e_stab.get("pernahTerbit"):
            lolos_s, _alasan_s = _ppg._lolos_stabilitas(
                pid, "wawasanPertama", state, pf)
            if not lolos_s:
                masalah.append(f"{pid}: promosi pertama "
                               "belum lolos stabilitas "
                               "sekuensial")
    return (not masalah), ("; ".join(masalah[:5])
                           if masalah else
                           f"{len(blok.get('pola') or [])} pola "
                           "terbit lolos seluruh aturan gerbang "
                           "terdaftar")



def run_all(snapshot_payload=None, invarian_saja=False):
    """Run every pipeline test against history.db. Returns a JSON-able dict.

    snapshot_payload (Step 0.6b, SC01/D27): dict snapshot persis yang
    akan diterbitkan, diteruskan build_snapshot agar SC01/T05/T06
    memvalidasi objek yang sama — bukan berkas hasil run sebelumnya.

    invarian_saja (WP-3, D172-G): hanya tes INVARIAN_SYNC_IDS yang
    dijalankan — mode fase tes gerbang sync.py."""
    started = time.time()
    _RUN_CTX["snapshot_payload"] = snapshot_payload
    conn = connect()
    try:
        # Step 0.3: make sure the raw index and Step 0.3 tables are fresh
        # before the tests read them. A raw-store problem never breaks the
        # suite itself; S02 will report missing coverage instead.
        try:
            ensure_pipeline_tables(conn)
            import raw_store
            raw_store.ingest(conn)
        except Exception:
            pass
        bconn = bounded_conn(conn)
        results = []
        # Step 0.6b: SC01 membaca daftar hasil yang sedang terkumpul
        # ini lewat _RUN_CTX (ia terdaftar paling akhir).
        _RUN_CTX["results"] = results
        registri_jalan = [e for e in TEST_REGISTRY
                          if not invarian_saja
                          or e[0] in INVARIAN_SYNC_IDS]
        for tid, fn, which, crash_category in registri_jalan:
            arg = bconn if which == "bounded" else conn
            try:
                results.append(fn(arg))
            except Exception as e:  # a crashing test is a FAIL, never a silent skip
                results.append({"id": tid, "name": fn.__name__,
                                "category": crash_category,
                                "kelas": KELAS.get(tid, "info"),
                                "status": "FAIL", "expected": "tes berjalan tanpa error",
                                "actual": f"error: {e}", "durationMs": 0, "checks": []})
        # Penegakan kelas (koreksi D17, Step 0.5b): tes tanpa kelas =
        # runner GAGAL keras, tidak lolos diam sebagai 'info'.
        tanpa_kelas = [tid for tid, _, _, _ in TEST_REGISTRY if tid not in KELAS]
        hasil_asing = [r["id"] for r in results if r["id"] not in KELAS]
        if tanpa_kelas or hasil_asing:
            raise RuntimeError(
                "Tes tanpa kelas eksplisit di peta KELAS: "
                f"registry={tanpa_kelas}, hasil={hasil_asing}. "
                "Setiap tes wajib berkelas (D18).")
        sync_gate = None
        status_path = GARMIN_HOME / "sync_status.json"
        if status_path.exists():
            try:
                st = json.loads(status_path.read_text(encoding="utf-8"))
                sync_gate = {"status": st.get("gate"), "exitCode": st.get("exitCode"),
                             "syncId": st.get("syncId"), "trigger": st.get("trigger"),
                             "startedAt": st.get("startedAt"), "finishedAt": st.get("finishedAt"),
                             "durationMs": st.get("durationMs"),
                             "peringatan": st.get("peringatan") or [],
                             "blokirGagal": st.get("blokirGagal") or [],
                             "error": st.get("error")}
            except Exception:
                sync_gate = None
        try:
            sync_log = recent_sync_logs(conn, 20)
        except Exception:
            sync_log = []
        out = {
            "ranAt": datetime.now(ZoneInfo("Asia/Jakarta")).isoformat(),
            "runner": "tests_pipeline.py",
            "referenceDate": REF_LAST_DATE,
            "durationMs": int((time.time() - started) * 1000),
            "results": results,
            "historyDigest": history_digest(conn),
            "historyRange": history_range(conn),
            # Full-range values from history.db (same functions the pipeline
            # uses) so the Space layer can check its layers for consistency
            # over the SAME range — including the current month — instead of
            # comparing against the frozen reference facts.
            "monthlyAggregates": monthly_aggregates(conn),
            # D21 (Step 0.5c): payload rekor juga hanya tanggal FINAL.
            "allTimeRecords": all_time_records(
                conn, only_dates=final_dates_or_all(conn)),
            # Step 0.3 payload: key expiry, last sync gate outcome, sync log.
            "keyInfo": key_info(),
            "syncGate": sync_gate,
            "syncLog": sync_log,
            # Step 0.5 payload: completeness digest (last 14 days) + summary
            # so the Space layer can verify its displayed statuses (C06)
            # and Diagnostik can show counts, the PARSIAL list, histogram.
            "completenessDigest": completeness_digest(conn),
            "completenessSummary": completeness_summary(conn),
        }
        return out
    finally:
        conn.close()


def main():
    payload = run_all(invarian_saja="--invarian-saja" in sys.argv)
    if "--payload-out" in sys.argv:
        # Dipakai sync.py (Step 0.5b): tes berjalan sebagai subprocess
        # terhadap DB kandidat; payload dibaca dari berkas, bukan stdout.
        out_path = sys.argv[sys.argv.index("--payload-out") + 1]
        Path(out_path).write_text(
            json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        counts = {}
        for r in payload["results"]:
            counts[r["status"]] = counts.get(r["status"], 0) + 1
        print(f"payload tes tertulis di {out_path} | {counts}")
        return
    if "--write-snapshot" in sys.argv:
        # SI-29 tindak lanjut (D143-G): hasil tes TIDAK lagi
        # ditulis ke snapshot (snapshot hanya menyisakan
        # ringkasan ramping pipelineTests {syncLog} lewat jalur
        # bangun resmi). Bendera ini kini menerbitkan payload ke
        # berkas pendamping tests_payload.json — satu-satunya
        # sumber hasil tes — dengan nama bendera dipertahankan
        # agar kebiasaan operator tidak berubah.
        pendamping = GARMIN_HOME / "tests_payload.json"
        pendamping.write_text(
            json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        counts = {}
        for r in payload["results"]:
            counts[r["status"]] = counts.get(r["status"], 0) + 1
        print(f"tests_payload written to {pendamping} | {counts} | ranAt {payload['ranAt']}")
    else:
        print(json.dumps(payload, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
