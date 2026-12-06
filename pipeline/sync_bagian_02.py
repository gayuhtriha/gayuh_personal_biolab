# Bagian 02 dari modul sync - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade sync.py ke dalam ruang nama modul
# sync, persis seperti sebelum penguraian. Jangan diimpor langsung.


def run_phase(argv, env, timeout):
    # cwd dipaku ke HERE (folder kode): fase yang berjalan via `python -c`
    # (ingest) memuat modul pipeline dari sys.path[0]=cwd, dan modul hanya
    # ada di folder kode — staging hanya berisi data. Tanpa ini fase
    # ingest gagal (ModuleNotFoundError: history_store) bila pemanggil
    # sync.py berada di cwd lain, mis. agen worker Space — insiden deploy
    # Step 0.5b 2026-11-29. Data tetap diarahkan oleh env GARMIN_HOME.
    r = subprocess.run(argv, capture_output=True, text=True, timeout=timeout,
                       env=env, cwd=str(HERE))
    return r.returncode, (r.stdout or "")[-1500:], (r.stderr or "")[-4000:]


def _connect_candidate(path):
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def _prev_blocked():
    """Field blocked persisten dari sync_status.json sebelumnya."""
    try:
        st = json.loads(STATUS_PATH.read_text(encoding="utf-8"))
        b = st.get("blocked")
        return b if isinstance(b, dict) else None
    except Exception:
        return None


def _attach_followup_decision(summary, asof_dt):
    """Step 0.6a (D26b): hitung keputusan susulan untuk run berikutnya
    dari keadaan DB saat ini (pasca-promosi bila lulus; DB lama bila
    diblokir) dan simpan ke summary -> sync_status.json. Keputusan murni
    di followup.decide_followup; config dibaca TANPA migrasi-tulis dari
    orkestrator (migrasi terjadi di jalur fase staging yang tergerbang)."""
    import config_store
    import followup
    db_path = GARMIN_HOME / "history.db"
    if not db_path.exists():
        return
    conn = sqlite3.connect(db_path)
    try:
        state = followup.state_from_db(conn, asof_dt.date().isoformat())
    finally:
        conn.close()
    state["blocked"] = summary.get("blocked")
    cfg = config_store.read_config(write_migration=False)
    dec = followup.decide_followup(state, asof_dt, cfg)
    summary["followupDecision"] = {
        **dec,
        "percobaanHariIni": state["attempts_today"],
        "untukTanggal": asof_dt.date().isoformat(),
        "dihitungPada": asof_dt.isoformat(),
    }


def _blokir_test_id(entries):
    for e in entries:
        m = re.match(r"^([A-Z]\d{2})\b", e or "")
        if m:
            return m.group(1)
        if (e or "").startswith("Kode produksi berubah"):
            return "MANIFEST"
        if (e or "").startswith("Fase ") or (e or "").startswith("Integritas"):
            return "FASE"
    return "GERBANG"


_BANTUAN_TIDAK_TERIKAT = object()


def _fase_provenans_pra_build(conn, summary, blokir, fase):
    """WP-10: isi provenans perangkat SEBELUM build (akar T84:
    blok analisis membaca daily.device_id; fase WP-6 sesudah
    build membuat snapshot tertinggal satu sinkron). Mengembalikan
    phase_error atau None; pencatatan fase lewat callback `fase`."""
    import time as _time
    t0 = _time.monotonic()
    try:
        import history_store as _hs
        summary["provenansPraBuild"] = _hs.catat_provenans_dari_raw(
            conn, STAGING / "raw")
        # D184-G Bagian 1: identitas perangkat dari pindaian raw/
        # (tabel `perangkat`, satu baris) — SEBELUM build agar blok
        # snapshot `perangkat` run ini sudah terisi. Endpoint
        # perangkat Personal API 404 (probe 2026-12-05), jadi tidak
        # ada panggilan live; nama/firmware NULL jujur.
        summary["perangkat"] = _hs.simpan_identitas_perangkat(
            conn, STAGING / "raw")
        return None
    except Exception as e:
        summary["failureClass"] = "deterministik"
        err = f"Fase provenans pra-build gagal: {e}"
        blokir.append(err)
        return err
    finally:
        fase("provenansPraBuild", t0)
