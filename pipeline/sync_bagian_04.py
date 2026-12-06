# Bagian 04 dari modul sync - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade sync.py ke dalam ruang nama modul
# sync, persis seperti sebelum penguraian. Jangan diimpor langsung.


def main():
    ap = argparse.ArgumentParser(description="Sinkron Garmin satu perintah (sync.py)")
    ap.add_argument("--trigger", default="manual",
                    choices=["manual", "otomatis", "dibuka",
                             # Step 0.6a (D26b): sinkron susulan pagi.
                             "otomatis-susulan"])
    ap.add_argument("--days", type=int, default=None,
                    help="Sinkron ulang N hari terakhir saja (default: sinkron penuh)")
    ap.add_argument("--lock-wait", type=int,
                    default=int(os.environ.get("SYNC_LOCK_WAIT", "120")))
    ap.add_argument("--simulate", choices=["blokir", "peringatan"], default=None,
                    help="Hook simulasi tes: paksa satu kegagalan kelas tersebut")
    ap.add_argument("--accept-drop", action="store_true",
                    help="Jalan keluar G01 atas konfirmasi user ('Terima penurunan'): "
                         "perbarui baseline jumlah record ke keadaan sekarang, "
                         "catat record yang hilang di CHANGELOG, tanpa sinkron")
    args = ap.parse_args()

    wall_start = datetime.now(JKT)
    # D19: satu jam per run. SYNC_ASOF (ISO) adalah titik injeksi jam —
    # dipakai harness jam palsu; run produksi tidak memasangnya.
    asof = wall_start
    raw_asof = os.environ.get("SYNC_ASOF")
    if raw_asof:
        try:
            parsed = datetime.fromisoformat(raw_asof)
            asof = parsed if parsed.tzinfo else parsed.replace(tzinfo=JKT)
        except ValueError:
            pass
    started = asof

    def now_run():
        """Jam run: asOf + waktu nyata yang sudah berlalu sejak run mulai
        (monoton di dalam garis waktu run, termasuk jam palsu)."""
        return started + (datetime.now(JKT) - wall_start)

    prev_blocked = _prev_blocked()
    summary = {
        "trigger": args.trigger, "days": args.days,
        "startedAt": started.isoformat(), "asOf": started.isoformat(),
        "exitCode": None, "status": "berjalan", "gate": None,
        "peringatan": [], "blokirGagal": [], "catatan": [],
        "counts": None, "endpoints": [], "error": None, "syncId": None,
        "missingRecords": None, "failureClass": None, "retried": False,
        "lockTakeover": None, "blocked": prev_blocked,
        "finality": None, "oldRecordChanges": None,
    }
    # SI-28(f) (D140-G): durasi per fase (ms) — dicatat ke
    # sync_status (dict ini, referensi hidup) dan kolom
    # sync_log.fase_durasi pada finalisasi.
    fase_ms = {}
    summary["faseDurasiMs"] = fase_ms

    def _fase(nama, t0):
        fase_ms[nama] = int((time.monotonic() - t0) * 1000)

    def write_status():
        for key in ("error",):
            if summary.get(key):
                summary[key] = redact(summary[key])
        summary["blokirGagal"] = [redact(x) for x in summary["blokirGagal"]]
        summary["peringatan"] = [redact(x) for x in summary["peringatan"]]
        summary["catatan"] = [redact(x) for x in summary.get("catatan", [])]
        STATUS_PATH.write_text(json.dumps(summary, indent=2, ensure_ascii=False),
                               encoding="utf-8")

    def set_blocked(test_id, reason):
        prev = summary.get("blocked")
        summary["blocked"] = {
            "since": prev["since"] if prev and prev.get("since")
                     else now_run().isoformat(),
            "testId": test_id,
            "reason": redact(reason)[:200],
            "consecutive": (prev.get("consecutive", 0) + 1) if prev else 1,
        }

    # Gerbang deploy (Step 0.5c butir 3a): selama deploy berlangsung
    # (penanda deploy_state.json berpid hidup), sinkron menolak mulai
    # dengan pesan jelas — deploy memegang lock yang sama.
    dep = deploy_in_progress(GARMIN_HOME)
    if dep:
        msg = ("Sinkron ditolak: deploy sedang berlangsung "
               f"(pid {dep.get('pid')}, mulai {dep.get('startedAt')}). "
               "Coba lagi setelah deploy selesai.")
        summary.update(exitCode=3, status="gagal", error=msg,
                       finishedAt=now_run().isoformat())
        write_status()
        print(f"sync.py: {msg}")
        return 3

    # Nilai lock lama dinilai SEBELUM lock diambil/ditimpa: lock yatim
    # (pid mati / umur > 15 menit) dicatat sebagai takeover (D24.4).
    # Sejak Step 0.5c butir 2, run yang selesai normal mengosongkan isi
    # berkas lock — berkas kosong/hilang BUKAN takeover; hanya isi JSON
    # yang tertinggal (proses terbunuh) yang dinilai.
    _lock_raw = ""
    try:
        _lock_raw = LOCK_PATH.read_text(encoding="utf-8") if LOCK_PATH.exists() else ""
    except Exception:
        _lock_raw = ""
    stale_reason = (lock_takeover_reason(read_lock_info(LOCK_PATH), now=started)
                    if _lock_raw.strip() else None)
    try:
        lock_fh = acquire_lock(LOCK_PATH, args.lock_wait)
    except LockBusy as e:
        summary.update(exitCode=3, status="gagal", error=str(e))
        write_status()
        print(f"sync.py: {e}")
        return 3
    if stale_reason:
        summary["lockTakeover"] = stale_reason
    write_lock_info(LOCK_PATH, {"pid": os.getpid(),
                                "startedAt": started.isoformat(),
                                "syncId": None})

    if args.accept_drop:
        conn = _connect_candidate(GARMIN_HOME / "history.db")
        try:
            ensure_pipeline_tables(conn)
            details = accept_count_drop(conn, started.isoformat())
        finally:
            conn.close()
        summary.update(exitCode=0,
                       missingRecords={"dates": details["missingDates"],
                                       "activityIds": details["missingActivityIds"]},
                       finishedAt=now_run().isoformat())
        write_status()
        print("sync.py --accept-drop: baseline G01 diperbarui ke "
              f"{details['days']} hari / {details['activities']} aktivitas; "
              f"record hilang: tanggal {details['missingDates']}, "
              f"aktivitas {details['missingActivityIds']}; tercatat di CHANGELOG.md")
        release_lock_file(lock_fh, LOCK_PATH)
        return 0

    # D24.1: manifest kode diperiksa sebelum menulis data apa pun.
    # Perbedaan = BLOKIR deterministik "kode produksi berubah di luar
    # deploy" — history.db dan snapshot tidak disentuh sama sekali.
    try:
        import deploy_tools
        manifest_ok, manifest_problems = deploy_tools.check_manifest(GARMIN_HOME)
    except Exception as e:
        manifest_ok, manifest_problems = False, [f"manifest tidak bisa diperiksa: {e}"]
    if not manifest_ok:
        blokir_msg = ("Kode produksi berubah di luar deploy (manifest D24): "
                      + "; ".join(manifest_problems))
        summary.update(exitCode=1, status="gagal", gate="blokir",
                       blokirGagal=[blokir_msg], error=blokir_msg,
                       failureClass="deterministik",
                       finishedAt=now_run().isoformat())
        set_blocked("MANIFEST", blokir_msg)
        write_status()
        print(f"sync.py BLOKIR: {blokir_msg}")
        release_lock_file(lock_fh, LOCK_PATH)
        return 1

    # ----- staging: DB kandidat + salinan berkas pendukung -----
    if STAGING.exists():
        shutil.rmtree(STAGING)
    STAGING.mkdir(parents=True)
    prod_db = GARMIN_HOME / "history.db"
    if prod_db.exists():
        shutil.copy2(prod_db, STAGING / "history.db")
    for name in ("config.json", "snapshot.json", "CHANGELOG.md"):
        src = GARMIN_HOME / name
        if src.exists():
            shutil.copy2(src, STAGING / name)
    # completeness.py memanggil helper dari GARMIN_HOME-nya (staging):
    # salin helper agar jalur itu utuh di dalam staging.
    shutil.copy2(HERE / "garmin_helper.py", STAGING / "garmin_helper.py")
    # WP-6: series.db pendamping ikut ke staging (salinan tulis —
    # basis data tidak boleh hardlink karena kandidat ditulis).
    prod_series = GARMIN_HOME / "series.db"
    if prod_series.exists():
        shutil.copy2(prod_series, STAGING / "series.db")
    prod_raw = GARMIN_HOME / "raw"
    if prod_raw.exists():
        # WP-6 (D175-G): hardlink untuk berkas raw lama — staging
        # identik isi tanpa menggandakan pohon raw/ penuh.
        # index.jsonl dikecualikan dari hardlink (disalin nyata):
        # fase sinkron MENAMBAH baris ke indeks staging, dan
        # tambahan itu tidak boleh bocor ke indeks produksi lewat
        # inode bersama bila run diblokir.
        salin_pohon_hardlink(prod_raw, STAGING / "raw")
        _idx_link = STAGING / "raw" / "index.jsonl"
        if _idx_link.exists():
            _idx_link.unlink()
            shutil.copy2(prod_raw / "index.jsonl", _idx_link)
    else:
        (STAGING / "raw").mkdir()

    # Pastikan skema inti (daily/activities/meta) ada di kandidat —
    # relevan untuk home yang belum punya history.db sama sekali;
    # memakai connect() milik history_store agar DDL selalu sama.
    import history_store as _hs
    _old_db_path = _hs.DB_PATH
    _hs.DB_PATH = STAGING / "history.db"
    try:
        _init_conn = _hs.connect()
        _init_conn.close()
    finally:
        _hs.DB_PATH = _old_db_path
    conn = _connect_candidate(STAGING / "history.db")
    ensure_pipeline_tables(conn)
    blokir = []
    peringatan = []
    phase_error = None
    payload = None
    sync_id = None
    _bantuan_main_01(conn, started, args, summary, blokir, _fase, peringatan, now_run, fase_ms, prod_raw, set_blocked, prod_db, write_status, lock_fh)

    print(f"sync.py selesai: exit={summary['exitCode']} status={summary['status']} "
          f"gate={summary['gate']} syncId={summary['syncId']} "
          f"counts={summary['counts']} durasi={summary.get('durationMs')} ms")
    if summary["peringatan"]:
        print("PERINGATAN:", "; ".join(summary["peringatan"]))
    if summary["blokirGagal"]:
        print("BLOKIR:", "; ".join(redact(x) for x in summary["blokirGagal"]))
    if summary["error"] and not summary["blokirGagal"]:
        print("ERROR:", redact(summary["error"]))
    return summary["exitCode"]


if __name__ == "__main__":
    sys.exit(main())
