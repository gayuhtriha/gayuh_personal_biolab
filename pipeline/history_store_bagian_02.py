# Bagian 02 dari modul history_store - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade history_store.py ke dalam ruang nama modul
# history_store, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _extreme(conn, column, order, label, unit, scale=1.0, only_dates=None):
    sql = f"SELECT date, {column} AS v FROM daily WHERE {column} IS NOT NULL"
    params = []
    if only_dates is not None:
        if not only_dates:
            return None
        marks = ", ".join("?" for _ in only_dates)
        sql += f" AND date IN ({marks})"
        params = sorted(only_dates)
    sql += f" ORDER BY {column} {order} LIMIT 1"
    r = conn.execute(sql, params).fetchone()
    if not r:
        return None
    return {"label": label, "date": r["date"], "value": round(r["v"] * scale, 2), "unit": unit}


def all_time_records(conn, only_dates=None):
    """Record extremes across the FULL history (Layer 3 scan), each with
    its original date. This is the result of querying Layer 3, cached at
    snapshot build time and recomputed on every refresh.

    Step 0.5c (D21): pemanggil yang menerbitkan rekor (build_snapshot,
    payload tes) meneruskan only_dates = tanggal FINAL saja — rekor
    hanya memakai tanggal FINAL. only_dates=None berarti tanpa filter
    (pemanggil lama/CLI interaktif)."""
    recs = [
        _extreme(conn, "sleep_seconds", "ASC", "Tidur terpendek", "jam", 1 / 3600, only_dates),
        _extreme(conn, "sleep_seconds", "DESC", "Tidur terpanjang", "jam", 1 / 3600, only_dates),
        _extreme(conn, "sleep_score", "ASC", "Skor tidur terendah", "skor", only_dates=only_dates),
        _extreme(conn, "sleep_score", "DESC", "Skor tidur tertinggi", "skor", only_dates=only_dates),
        _extreme(conn, "hrv_last_night", "ASC", "HRV malam terendah", "ms", only_dates=only_dates),
        _extreme(conn, "hrv_last_night", "DESC", "HRV malam tertinggi", "ms", only_dates=only_dates),
        _extreme(conn, "steps", "DESC", "Langkah terbanyak sehari", "langkah", only_dates=only_dates),
        _extreme(conn, "steps", "ASC", "Langkah tersedikit sehari", "langkah", only_dates=only_dates),
        _extreme(conn, "resting_hr", "ASC", "Detak jantung istirahat terendah", "bpm", only_dates=only_dates),
        _extreme(conn, "resting_hr", "DESC", "Detak jantung istirahat tertinggi", "bpm", only_dates=only_dates),
        _extreme(conn, "bb_max", "ASC", "Body Battery maks terendah", "poin", only_dates=only_dates),
        _extreme(conn, "bb_max", "DESC", "Body Battery maks tertinggi", "poin", only_dates=only_dates),
        _extreme(conn, "stress_avg", "DESC", "Stres rata-rata tertinggi", "poin", only_dates=only_dates),
    ]
    return [r for r in recs if r]


# ---------- Finalitas tanggal (D21, Step 0.5c) ----------

JKT = ZoneInfo("Asia/Jakarta")


def daily_row_hash(values):
    """Hash satu baris daily dari daftar nilai DAILY_COLUMNS — konstruksi
    yang sama dengan sync.state_hashes agar konsisten antar modul."""
    return hashlib.sha256(
        json.dumps(list(values), default=str, ensure_ascii=False).encode()
    ).hexdigest()


def finality_eligible(date_str, asof_dt):
    """Syarat (a) D21: >= 48 jam lewat dari akhir hari itu. Akhir hari D
    = awal D+1; +48 jam = awal D+3."""
    start = datetime.fromisoformat(date_str).replace(tzinfo=JKT)
    return asof_dt >= start + timedelta(days=3)


def update_finality(conn, asof_dt, seq=None, sync_id=None):
    """Perbarui finalitas semua tanggal dari hash baris daily saat ini.

    Dipanggil sync.py di dalam DB kandidat (hanya bertahan bila gate
    lulus = sinkron sukses). Aturan D21: tanggal SEMENTARA sampai
    (a) finality_eligible dan (b) dua sinkron sukses berturut-turut
    tidak mengubah datanya (stable_streak >= 2). Data FINAL yang berubah
    kembali SEMENTARA dan tercatat di finality_history. Panggilan kedua
    dalam run yang sama (seq sama) hanya menyegarkan hash tanpa
    menaikkan streak."""
    ensure_integrity_schema(conn)
    if seq is None:
        seq = current_seq(conn)
    cols = ", ".join(DAILY_COLUMNS)
    existing = {
        r["date"]: r for r in conn.execute(
            "SELECT date, status, last_hash, stable_streak, last_seq"
            " FROM date_finality")
    }
    now_iso = asof_dt.isoformat()
    newly_final, back_to_sementara = [], []
    n_final = 0
    for row in conn.execute(f"SELECT {cols} FROM daily ORDER BY date"):
        d = row["date"]
        h = daily_row_hash([row[c] for c in DAILY_COLUMNS])
        cur = existing.get(d)
        if cur is None:
            conn.execute(
                "INSERT INTO date_finality (date, status, finalized_at,"
                " last_hash, stable_streak, last_seq, updated_at)"
                " VALUES (?, 'SEMENTARA', NULL, ?, 0, ?, ?)",
                (d, h, seq, now_iso))
            continue
        status = cur["status"]
        streak = cur["stable_streak"] or 0
        if h != cur["last_hash"]:
            if status == "FINAL":
                conn.execute(
                    "INSERT INTO finality_history (date, status_lama,"
                    " status_baru, alasan, at, sync_id) VALUES (?, 'FINAL',"
                    " 'SEMENTARA', 'data tanggal FINAL berubah', ?, ?)",
                    (d, now_iso, sync_id))
                back_to_sementara.append(d)
            status, streak = "SEMENTARA", 0
            conn.execute(
                "UPDATE date_finality SET status = 'SEMENTARA',"
                " finalized_at = NULL, last_hash = ?, stable_streak = 0,"
                " last_seq = ?, updated_at = ? WHERE date = ?",
                (h, seq, now_iso, d))
        else:
            if cur["last_seq"] != seq:
                streak += 1
            finalized_at = None
            if (status == "SEMENTARA" and streak >= 2
                    and finality_eligible(d, asof_dt)):
                status = "FINAL"
                finalized_at = now_iso
                newly_final.append(d)
                conn.execute(
                    "INSERT INTO finality_history (date, status_lama,"
                    " status_baru, alasan, at, sync_id) VALUES (?,"
                    " 'SEMENTARA', 'FINAL', '>= 48 jam + 2 sinkron stabil',"
                    " ?, ?)", (d, now_iso, sync_id))
            conn.execute(
                "UPDATE date_finality SET status = ?,"
                " finalized_at = COALESCE(?, finalized_at), stable_streak = ?,"
                " last_seq = ?, updated_at = ? WHERE date = ?",
                (status, finalized_at, streak, seq, now_iso, d))
        if status == "FINAL":
            n_final += 1
    conn.commit()
    # Step 0.6a (perbaikan ringkasan finalitas): newlyFinal /
    # backToSementara dibaca dari finality_history untuk sync_id run
    # ini — BUKAN hanya transisi panggilan ini. sync.py memanggil
    # update_finality dua kali per run (sebelum & sesudah build);
    # panggilan kedua sebelumnya menimpa ringkasan panggilan pertama
    # dengan daftar kosong, sehingga sync_status.finality.newlyFinal
    # selalu [] walau ada transisi (temuan cek pasca-0.5c: 58 transisi
    # tercatat di finality_history tetapi ringkasan kosong).
    if sync_id is not None:
        try:
            hist_new = [r[0] for r in conn.execute(
                "SELECT date FROM finality_history WHERE sync_id = ?"
                " AND status_baru = 'FINAL' ORDER BY date", (sync_id,))]
            hist_back = [r[0] for r in conn.execute(
                "SELECT date FROM finality_history WHERE sync_id = ?"
                " AND status_lama = 'FINAL' AND status_baru = 'SEMENTARA'"
                " ORDER BY date", (sync_id,))]
            newly_final = sorted(set(newly_final) | set(hist_new))
            back_to_sementara = sorted(
                set(back_to_sementara) | set(hist_back))
        except Exception:
            pass
    total = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    return {"total": total, "final": n_final, "sementara": total - n_final,
            "newlyFinal": newly_final, "backToSementara": back_to_sementara}


def _parse_gmt_ts(raw):
    """lastSyncTimestampGMT Garmin berbentuk '2026-11-29T04:02:05.900'
    (GMT tanpa penanda zona) -> datetime sadar-zona UTC, atau None."""
    if not raw or not isinstance(raw, str):
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=ZoneInfo("UTC"))
    return dt.astimezone(ZoneInfo("UTC"))


def extract_last_sync_ts(conn, raw_dir=None):
    """Ekstrak lastSyncTimestampGMT per tanggal dari toko data mentah
    (Step 0.6a, penutupan A6 / D20 pembaruan).

    Sumber: entri indeks raw untuk endpoint usersummary/daily — body
    content-addressed dibaca sekali per sha unik; per tanggal diambil
    nilai MAKSIMUM (unggahan jam terakhir yang diketahui untuk tanggal
    itu). Field ini hanya terisi pada body tanggal-tanggal terbaru;
    tanggal tanpa nilai apa pun tidak ditulis (ketiadaan nilai adalah
    informasi: aturan A6 memperlakukannya sebagai BELUM_TERSINKRON).
    Hasil disimpan ternormalisasi ISO UTC di daily_sync_ts. Idempoten;
    dipanggil completeness.recompute sebelum write_availability, dan
    backfill/sync berjalan mengisinya untuk tanggal yang baru diambil
    karena toko mentah run itu sudah memuat body terbaru."""
    ensure_integrity_schema(conn)
    raw_dir = Path(raw_dir) if raw_dir else (GARMIN_HOME / "raw")
    index_path = raw_dir / "index.jsonl"
    if not index_path.exists():
        return 0
    best = {}
    seen_sha = set()
    try:
        lines = index_path.read_text(encoding="utf-8").splitlines()
    except Exception:
        return 0
    for line in lines:
        try:
            rec = json.loads(line)
        except Exception:
            continue
        if rec.get("endpoint") != "/usersummary-service/usersummary/daily":
            continue
        rel = rec.get("file")
        sha = rec.get("sha256")
        if not rel or not sha or sha in seen_sha:
            continue
        seen_sha.add(sha)
        try:
            body = json.loads((raw_dir / rel).read_text(encoding="utf-8"))
        except Exception:
            continue
        d = (rec.get("params") or {}).get("calendarDate") \
            or body.get("calendarDate")
        ts = _parse_gmt_ts(body.get("lastSyncTimestampGMT"))
        if d and ts and (d not in best or ts > best[d]):
            best[d] = ts
    now_iso = datetime.now(ZoneInfo("Asia/Jakarta")).isoformat()
    n = 0
    for d, ts in best.items():
        conn.execute(
            "INSERT OR REPLACE INTO daily_sync_ts (date, last_sync_gmt,"
            " updated_at) VALUES (?, ?, ?)",
            (d, ts.isoformat(), now_iso))
        n += 1
    conn.commit()
    return n


def last_sync_map(conn):
    """{tanggal: datetime sadar-zona (UTC)} dari daily_sync_ts; tabel
    belum ada / kosong -> dict kosong."""
    try:
        return {r[0]: _parse_gmt_ts(r[1]) for r in conn.execute(
            "SELECT date, last_sync_gmt FROM daily_sync_ts")}
    except Exception:
        return {}


def final_dates(conn):
    """Himpunan tanggal berstatus FINAL. Tabel belum ada -> himpunan
    kosong (pemanggil membedakan 'belum terlacak' lewat finality_tracked)."""
    try:
        return {r[0] for r in conn.execute(
            "SELECT date FROM date_finality WHERE status = 'FINAL'")}
    except Exception:
        return set()


def finality_tracked(conn):
    try:
        return conn.execute(
            "SELECT COUNT(*) FROM date_finality").fetchone()[0] > 0
    except Exception:
        return False


def final_dates_or_all(conn):
    """Untuk konsumen FINAL-saja (D21): bila finalitas belum terlacak
    sama sekali (DB pra-0.5c / fixture), kembalikan None = tanpa filter
    (perilaku lama); bila sudah terlacak, kembalikan himpunan FINAL
    (boleh kosong)."""
    if not finality_tracked(conn):
        return None
    return final_dates(conn)


def ensure_pipeline_tables(conn):
    """Step 0.3 tables: raw API responses index and the sync log."""
    ensure_integrity_schema(conn)
    conn.execute(
        """CREATE TABLE IF NOT EXISTS raw_responses (
            id INTEGER PRIMARY KEY,
            endpoint TEXT, params TEXT,
            data_start TEXT, data_end TEXT,
            fetched_at TEXT, http_status INTEGER,
            size_bytes INTEGER, sha256 TEXT, file TEXT, note TEXT
        )"""
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_raw_range ON raw_responses (data_start, data_end)"
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS sync_log (
            id INTEGER PRIMARY KEY,
            started_at TEXT, finished_at TEXT, duration_ms INTEGER,
            trigger_source TEXT, endpoints TEXT,
            new_records INTEGER, changed_records INTEGER, same_records INTEGER,
            status TEXT, gate TEXT, error TEXT
        )"""
    )
    # SI-28(f) (D140-G): kolom durasi per fase (JSON) — migrasi
    # aditif terpola sama seperti kolom activities/daily.
    _sl_cols = {r[1] for r in conn.execute("PRAGMA table_info(sync_log)")}
    if "fase_durasi" not in _sl_cols:
        conn.execute("ALTER TABLE sync_log ADD COLUMN fase_durasi TEXT")
    conn.commit()


def insert_raw_entries(conn, entries):
    n = 0
    for e in entries:
        conn.execute(
            """INSERT INTO raw_responses
               (endpoint, params, data_start, data_end, fetched_at,
                http_status, size_bytes, sha256, file, note)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                e.get("endpoint"),
                json.dumps(e.get("params") or {}, ensure_ascii=False),
                e.get("data_start"),
                e.get("data_end"),
                e.get("fetched_at"),
                e.get("http_status"),
                e.get("size_bytes"),
                e.get("sha256"),
                e.get("file"),
                e.get("note"),
            ),
        )
        n += 1
    conn.commit()
    return n


def recent_sync_logs(conn, limit=20):
    rows = conn.execute(
        "SELECT * FROM sync_log ORDER BY id DESC LIMIT ?", (limit,)
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        try:
            d["endpoints"] = json.loads(d.get("endpoints") or "[]")
        except Exception:
            d["endpoints"] = []
        out.append(d)
    return out


def _cari_device_id(obj, kedalaman=0):
    """Nilai `deviceId` pertama dalam satu record payload (rekursi
    maks 3 tingkat); None bila tidak ada."""
    if kedalaman > 3:
        return None
    if isinstance(obj, dict):
        if obj.get("deviceId") is not None:
            return obj["deviceId"]
        for v in obj.values():
            r = _cari_device_id(v, kedalaman + 1)
            if r is not None:
                return r
    elif isinstance(obj, list):
        for v in obj[:4]:
            r = _cari_device_id(v, kedalaman + 1)
            if r is not None:
                return r
    return None


def catat_provenans_dari_raw(conn, raw_dir=None):
    """WP-6 (D175-G): isi kolom provenans daily.device_id dari
    payload mentah tersimpan — field `deviceId` terverifikasi ada
    pada body usersummary/daily (objek tunggal ber-calendarDate)
    dan dailySleepSummariesByDate (larik ringkasan
    ber-calendarDate). Pengambilan TERAKHIR per tanggal menang.
    firmware_version TIDAK disentuh: tidak ada field firmware pada
    satu pun payload mentah tersimpan, jadi nilainya tetap NULL
    jujur. Tanggal tanpa payload ber-deviceId tetap NULL.
    Mengembalikan {tanggal_terisi, device_id_terlihat}."""
    raw_dir = Path(raw_dir) if raw_dir else (GARMIN_HOME / "raw")
    idx = raw_dir / "index.jsonl"
    per_tanggal = {}
    if idx.exists():
        for line in idx.read_text(encoding="utf-8").splitlines():
            try:
                e = json.loads(line)
            except ValueError:
                continue
            ep = e.get("endpoint", "")
            if ("usersummary/daily" not in ep
                    and "dailySleepSummariesByDate" not in ep):
                continue
            f = e.get("file")
            if not f:
                continue
            try:
                body = json.loads((raw_dir / f).read_text(
                    encoding="utf-8"))
            except (OSError, ValueError):
                continue
            items = body if isinstance(body, list) else [body]
            for it in items:
                if not isinstance(it, dict):
                    continue
                d = it.get("calendarDate")
                # Lokasi field terverifikasi dari payload nyata:
                # usersummary/daily menyimpannya di
                # bodyBatteryActivityEventList[].deviceId;
                # ringkasan tidur di nextSleepNeed/sleepNeed
                # .deviceId — bukan field tingkat atas. Ambil
                # nilai deviceId pertama yang ditemukan di dalam
                # record tanggal itu (pencarian rekursif dangkal).
                dev = _cari_device_id(it)
                if d and dev is not None:
                    per_tanggal[d] = str(dev)
    n = 0
    try:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    except Exception:
        cols = set()
    if "device_id" not in cols:
        return {"tanggal_terisi": 0,
                "device_id_terlihat": sorted(set(per_tanggal.values()))}
    for d, dev in per_tanggal.items():
        cur = conn.execute(
            "UPDATE daily SET device_id = ? WHERE date = ?"
            " AND (device_id IS NULL OR device_id != ?)",
            (dev, d, dev))
        n += cur.rowcount or 0
    conn.commit()
    return {"tanggal_terisi": n,
            "device_id_terlihat": sorted(set(per_tanggal.values()))}


def simpan_identitas_perangkat(conn, raw_dir=None):
    """D184-G Bagian 1: isi tabel `perangkat` (satu baris id=1)
    dari pindaian payload mentah tersimpan — MEMAKAI pengekstrak
    deviceId yang sudah ada (_cari_device_id), bukan logika baru.

    Fakta pindaian (1.242 berkas raw berbeda, 2026-12-05): field
    productName / productDisplayName / softwareVersion /
    firmwareVersion TIDAK ADA pada satu pun berkas, jadi nama &
    firmware tetap NULL jujur; satu-satunya deviceId yang terlihat
    adalah 3474922726 (9.019 kemunculan). Kedua endpoint perangkat
    Personal API (/device-service/...) mengembalikan HTTP 404 pada
    probe langsung 2026-12-05, jadi TIDAK ADA panggilan endpoint
    perangkat yang ditambahkan ke sinkron — andalkan pindaian raw/
    + label jujur sesuai mandat. Mengembalikan ringkasan {nama,
    device_id, firmware, sumber, jumlah_berkas, tersimpan}."""
    from collections import Counter
    raw_dir = Path(raw_dir) if raw_dir else (GARMIN_HOME / "raw")
    idx = raw_dir / "index.jsonl"
    hitung = Counter()
    n_berkas = 0
    if idx.exists():
        for line in idx.read_text(encoding="utf-8").splitlines():
            try:
                e = json.loads(line)
            except ValueError:
                continue
            ep = e.get("endpoint", "")
            if ("usersummary/daily" not in ep
                    and "dailySleepSummariesByDate" not in ep):
                continue
            f = e.get("file")
            if not f:
                continue
            try:
                body = json.loads((raw_dir / f).read_text(
                    encoding="utf-8"))
            except (OSError, ValueError):
                continue
            n_berkas += 1
            items = body if isinstance(body, list) else [body]
            for it in items:
                if not isinstance(it, dict):
                    continue
                dev = _cari_device_id(it)
                if dev is not None:
                    hitung[str(dev)] += 1
    device_id = hitung.most_common(1)[0][0] if hitung else None
    now_iso = datetime.now(JKT).isoformat()
    conn.execute(
        """CREATE TABLE IF NOT EXISTS perangkat (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            nama TEXT,
            device_id TEXT,
            firmware TEXT,
            sumber TEXT,
            diambil_pada TEXT)""")
    conn.execute(
        "INSERT INTO perangkat (id, nama, device_id, firmware,"
        " sumber, diambil_pada) VALUES (1, NULL, ?, NULL,"
        " 'pindaian raw/', ?) ON CONFLICT(id) DO UPDATE SET"
        " device_id = excluded.device_id,"
        " sumber = excluded.sumber,"
        " diambil_pada = excluded.diambil_pada",
        (device_id, now_iso))
    conn.commit()
    return {"nama": None, "device_id": device_id, "firmware": None,
            "sumber": "pindaian raw/ (usersummary/daily +"
                      " dailySleepSummariesByDate)",
            "jumlah_berkas": n_berkas,
            "device_id_terlihat": sorted(hitung),
            "tersimpan": True}


def baca_perangkat(conn):
    """Blok snapshot `perangkat` (D184-G): {nama, device_id,
    firmware, status}. Dibaca dari tabel `perangkat`; bila tabel
    belum ada/kosong, jatuh kembali ke device_id terbaru di
    daily (provenans WP-6). status 'terisi' HANYA bila nama +
    device_id + firmware ketiganya hadir; bila ada yang belum
    tersedia -> 'menunggu_sinkron_perangkat' (label jujur, tanpa
    angka karangan). Tidak pernah melempar: kegagalan baca apa
    pun menghasilkan blok menunggu yang jujur."""
    nama = device_id = firmware = None
    try:
        r = conn.execute(
            "SELECT nama, device_id, firmware FROM perangkat"
            " WHERE id = 1").fetchone()
        if r is not None:
            nama, device_id, firmware = r[0], r[1], r[2]
    except Exception:
        pass
    if device_id is None:
        try:
            r = conn.execute(
                "SELECT device_id FROM daily WHERE device_id"
                " IS NOT NULL ORDER BY date DESC LIMIT 1").fetchone()
            if r is not None:
                device_id = r[0]
        except Exception:
            pass
    lengkap = bool(nama and device_id and firmware)
    return {"nama": nama, "device_id": device_id,
            "firmware": firmware,
            "status": "terisi" if lengkap
                      else "menunggu_sinkron_perangkat"}


def history_range(conn):
    r = conn.execute("SELECT MIN(date) AS first, MAX(date) AS last, COUNT(*) AS days FROM daily").fetchone()
    a = conn.execute("SELECT COUNT(*) AS n, MIN(start_local) AS first FROM activities").fetchone()
    return {
        "firstDate": r["first"],
        "lastDate": r["last"],
        "totalDays": r["days"],
        "totalActivities": a["n"],
        "firstActivityStart": a["first"],
    }
