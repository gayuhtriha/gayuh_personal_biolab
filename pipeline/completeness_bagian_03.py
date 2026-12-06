# Bagian 03 dari modul completeness - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade completeness.py ke dalam ruang nama modul
# completeness, persis seperti sebelum penguraian. Jangan diimpor langsung.


def recompute(conn=None, fetch=True, thresholds=None, today_str=None,
              sync_id=None):
    """Kumpulkan input (bila fetch), hitung ulang status, simpan + riwayat."""
    own = conn is None
    if own:
        conn = sqlite3.connect(DB_PATH)
    try:
        ensure_tables(conn)
        if today_str is None:
            today_str = _asof_today()
        th = thresholds or load_thresholds()
        version = load_rule_version(conn)
        stats = {"measurable_fetched": 0, "hr_fetched": 0, "fetch_failed": 0}
        if fetch:
            stats = collect_inputs(conn, today_str)
            failed_dates = stats.get("fetch_failed_dates") or set()
            if failed_dates:
                # D20 butir 3: GAGAL_AMBIL tidak pernah ditulis sebagai
                # data — kegagalan endpoint wajib menggagalkan run
                # (diklasifikasikan SESAAT oleh sync.py).
                raise RuntimeError(
                    "GAGAL_AMBIL: endpoint wajib gagal untuk tanggal "
                    + ", ".join(sorted(failed_dates)))
        rows = compute_rows(conn, th, today_str)
        try:
            # Bersihkan kolom status model v1 (satu dimensi) bila masih ada.
            conn.execute(
                "UPDATE completeness SET status = NULL, reasons = NULL,"
                " coverage1_pct = NULL, coverage2_pct = NULL,"
                " coverage3_pct = NULL"
            )
        except Exception:
            pass
        now_iso = datetime.now(JKT).isoformat()
        # B4: kedaluwarsakan konfirmasi yang data tanggalnya berubah
        # SEBELUM override dibaca, agar status kembali ke status aturan.
        expired, expired_dims = _expire_confirmations(conn, now_iso)
        overrides = _active_overrides(conn)
        stored = {
            r[0]: (r[1], r[2])
            for r in conn.execute("SELECT date, status_malam, status_siang"
                                  " FROM completeness")
        }
        for r in rows:
            eff_m = overrides.get(r["date"], {}).get("malam", r["status_malam"])
            eff_s = overrides.get(r["date"], {}).get("siang", r["status_siang"])
            old = stored.get(r["date"])
            sumber = "konfirmasi-kedaluwarsa" if r["date"] in expired else "otomatis"
            if old is not None:
                _record_history(conn, r["date"], "malam", old[0], eff_m,
                                sumber, None, version, sync_id, now_iso)
                _record_history(conn, r["date"], "siang", old[1], eff_s,
                                sumber, None, version, sync_id, now_iso)
                if r["date"] in expired:
                    # B4: kedaluwarsa SELALU tercatat di riwayat, juga
                    # bila status efektif tidak berubah (nilai override
                    # kebetulan sama dengan status aturan) — untuk
                    # pasangan lama == baru _record_history memang
                    # melewatkan penulisan, jadi tulis baris eksplisit
                    # per dimensi yang dioverride konfirmasi itu.
                    for dimensi, lama, baru in (
                            ("malam", old[0], eff_m),
                            ("siang", old[1], eff_s)):
                        if dimensi not in expired_dims.get(r["date"], set()):
                            continue
                        wrote = conn.execute(
                            "SELECT COUNT(*) FROM completeness_history"
                            " WHERE date = ? AND dimensi = ?"
                            " AND sumber = 'konfirmasi-kedaluwarsa'"
                            " AND changed_at = ?",
                            (r["date"], dimensi, now_iso)).fetchone()[0]
                        if not wrote:
                            conn.execute(
                                "INSERT INTO completeness_history"
                                " (date, dimensi, status_lama, status_baru,"
                                " sumber, alasan, rule_version, changed_at,"
                                " sync_id) VALUES (?, ?, ?, ?,"
                                " 'konfirmasi-kedaluwarsa', ?, ?, ?, ?)",
                                (r["date"], dimensi, lama, baru,
                                 "konfirmasi dinonaktifkan: data berubah",
                                 version, now_iso, sync_id))
            _cur_upd = conn.execute(
                """
                UPDATE completeness SET jam_tidur = ?, jam_bangun = ?,
                    jam_pakai_bangun = ?, cakupan_bangun = ?, proksi1_jam = ?,
                    proksi2_jam = ?, tidur_tersedia = ?, hrv_tersedia = ?,
                    bb_tersedia = ?, resp_tersedia = ?, status_malam = ?,
                    status_siang = ?, berjalan = ?, status_malam_asli = ?,
                    status_siang_asli = ?, alasan_malam = ?, alasan_siang = ?,
                    penanda = ?, rule_version = ?, thresholds_json = ?,
                    computed_at = ?
                WHERE date = ?
                """,
                (
                    r["jam_tidur"], r["jam_bangun"], r["jam_pakai_bangun"],
                    r["cakupan_bangun"], r["proksi1_jam"], r["proksi2_jam"],
                    int(r["tidur_tersedia"]), int(r["hrv_tersedia"]),
                    int(r["bb_tersedia"]), int(r["resp_tersedia"]),
                    eff_m, eff_s, int(bool(r.get("berjalan"))),
                    r["status_malam"], r["status_siang"],
                    json.dumps(r["alasan_malam"], ensure_ascii=False),
                    json.dumps(r["alasan_siang"], ensure_ascii=False),
                    json.dumps(r["penanda"], ensure_ascii=False),
                    version, json.dumps(th), now_iso, r["date"],
                ),
            )
            if _cur_upd.rowcount == 0:
                # Baris belum ada (kasus asOf dini hari, WP-10):
                # tanam baris yang sama persis dengan isi UPDATE.
                conn.execute(
                    """
                    INSERT INTO completeness (jam_tidur, jam_bangun,
                        jam_pakai_bangun, cakupan_bangun, proksi1_jam,
                        proksi2_jam, tidur_tersedia, hrv_tersedia,
                        bb_tersedia, resp_tersedia, status_malam,
                        status_siang, berjalan, status_malam_asli,
                        status_siang_asli, alasan_malam, alasan_siang,
                        penanda, rule_version, thresholds_json,
                        computed_at, date)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["jam_tidur"], r["jam_bangun"],
                        r["jam_pakai_bangun"], r["cakupan_bangun"],
                        r["proksi1_jam"], r["proksi2_jam"],
                        int(r["tidur_tersedia"]), int(r["hrv_tersedia"]),
                        int(r["bb_tersedia"]), int(r["resp_tersedia"]),
                        eff_m, eff_s, int(bool(r.get("berjalan"))),
                        r["status_malam"], r["status_siang"],
                        json.dumps(r["alasan_malam"], ensure_ascii=False),
                        json.dumps(r["alasan_siang"], ensure_ascii=False),
                        json.dumps(r["penanda"], ensure_ascii=False),
                        version, json.dumps(th), now_iso, r["date"],
                    ),
                )
        conn.commit()
        # Step 0.6a (A6): segarkan lastSyncTimestampGMT dari toko mentah
        # (body run ini sudah termasuk) sebelum alasan ketiadaan ditulis.
        try:
            from history_store import extract_last_sync_ts
            extract_last_sync_ts(conn)
        except Exception:
            pass
        # A1: alasan ketiadaan per metrik per tanggal (D20).
        write_availability(
            conn, today_str,
            stats.get("fetch_failed_dates") if fetch else ())
        # (riwayat perubahan status dicatat di dalam loop di atas)
        if not _APPLYING[0]:
            try:
                ensure_initial_proposal(conn)
                advance_calibration(conn, today_str)
            except Exception:
                pass  # kalibrasi tidak boleh menggagalkan hitung status
        return {"rows": rows, "fetch": stats, "ruleVersion": version}
    finally:
        if own:
            conn.close()


def apply_confirmation(conn, date_str, penanda, jawaban, tepat=None,
                       status_malam_baru=None, status_siang_baru=None):
    """Simpan jawaban konfirmasi user; terapkan override status bila diminta."""
    ensure_tables(conn)
    now_iso = datetime.now(JKT).isoformat()
    # B4 (Step 0.5c): simpan hash data tanggal ini; konfirmasi
    # kedaluwarsa otomatis bila data berubah pada sinkron berikutnya.
    dhash = confirmation_data_hash(conn, date_str)
    cur = conn.execute(
        "INSERT INTO confirmations (date, penanda, jawaban, tepat,"
        " status_malam_baru, status_siang_baru, created_at, aktif, data_hash)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)",
        (date_str, penanda, jawaban,
         (None if tepat is None else int(bool(tepat))),
         status_malam_baru, status_siang_baru, now_iso, dhash),
    )
    version = load_rule_version(conn)
    row = conn.execute(
        "SELECT status_malam, status_siang FROM completeness WHERE date = ?",
        (date_str,),
    ).fetchone()
    if row:
        new_m = status_malam_baru or row[0]
        new_s = status_siang_baru or row[1]
        _record_history(conn, date_str, "malam", row[0], new_m, "manual",
                        jawaban, version, None, now_iso)
        _record_history(conn, date_str, "siang", row[1], new_s, "manual",
                        jawaban, version, None, now_iso)
        conn.execute(
            "UPDATE completeness SET status_malam = ?, status_siang = ?"
            " WHERE date = ?",
            (new_m, new_s, date_str),
        )
    conn.commit()
    return cur.lastrowid


def undo_confirmation(conn, date_str):
    """Batalkan konfirmasi aktif terbaru pada tanggal itu; status kembali asli."""
    ensure_tables(conn)
    row = conn.execute(
        "SELECT id FROM confirmations WHERE date = ? AND aktif = 1"
        " ORDER BY id DESC LIMIT 1",
        (date_str,),
    ).fetchone()
    if not row:
        return False
    conn.execute("UPDATE confirmations SET aktif = 0 WHERE id = ?", (row[0],))
    now_iso = datetime.now(JKT).isoformat()
    version = load_rule_version(conn)
    cur = conn.execute(
        "SELECT status_malam, status_siang, status_malam_asli,"
        " status_siang_asli FROM completeness WHERE date = ?",
        (date_str,),
    ).fetchone()
    if cur:
        # Override lain yang masih aktif tetap berlaku.
        overrides = _active_overrides(conn).get(date_str, {})
        new_m = overrides.get("malam", cur[2])
        new_s = overrides.get("siang", cur[3])
        _record_history(conn, date_str, "malam", cur[0], new_m, "manual-batal",
                        "konfirmasi dibatalkan user", version, None, now_iso)
        _record_history(conn, date_str, "siang", cur[1], new_s, "manual-batal",
                        "konfirmasi dibatalkan user", version, None, now_iso)
        conn.execute(
            "UPDATE completeness SET status_malam = ?, status_siang = ?"
            " WHERE date = ?",
            (new_m, new_s, date_str),
        )
    conn.commit()
    return True


# ---------------- Kalibrasi ambang (bagian D.5 + I.5) ----------------

def _round_half(v):
    return math.floor(v * 2 + 0.5) / 2


def propose_thresholds(conn, current=None):
    """Usulan ambang dari celah alami histogram jam_pakai_bangun.

    Deterministik: celah terbesar antar nilai berurutan yang sisinya
    cukup berisi. Mengembalikan (usulan, data_pendukung).
    """
    th = current or load_thresholds()
    # Step 0.5c (D21/B2): kalibrasi hanya memakai tanggal FINAL; hari
    # berjalan (flag berjalan, kontrak B3) selalu dikeluarkan — setara
    # filter lama status_siang != 'BERJALAN'. Finalitas belum terlacak
    # (DB pra-0.5c / fixture) -> tanpa filter finalitas.
    try:
        from history_store import final_dates_or_all
        final_set = final_dates_or_all(conn)
    except Exception:
        final_set = None
    vals = sorted(
        r[1]
        for r in conn.execute(
            "SELECT date, jam_pakai_bangun FROM completeness"
            " WHERE jam_pakai_bangun IS NOT NULL AND COALESCE(berjalan, 0) = 0"
        )
        if final_set is None or r[0] in final_set
    )
    n = len(vals)
    pendukung = {"nHari": n, "thresholdsSekarang": th}

    def best_gap(lo, hi, min_side, min_gap=1.0):
        best = None
        for i in range(n - 1):
            mid = (vals[i] + vals[i + 1]) / 2
            if not (lo <= mid <= hi):
                continue
            below, above = i + 1, n - (i + 1)
            if below < min_side or above < min_side:
                continue
            gap = vals[i + 1] - vals[i]
            if gap < min_gap:
                continue
            if best is None or gap > best["celahJam"]:
                best = {"celahJam": round(gap, 2), "batas": round(mid, 2),
                        "diBawah": below, "diAtas": above,
                        "nilaiBawah": vals[i], "nilaiAtas": vals[i + 1]}
        return best

    usulan = dict(th)
    # Sisi celah minimal 5 hari atau 10% data (mana yang lebih besar):
    # kelompok pendek nyata berisi 8/58 hari (13,8%) pada data awal.
    min_side = max(5, math.ceil(0.10 * n)) if n else 5
    g_std = best_gap(4, 14, min_side)
    pendukung["celahStandar"] = g_std
    if g_std:
        usulan["siang_standar_jam"] = _round_half(g_std["batas"])
    g_par = None
    if g_std:
        # Celah parsial hanya di dalam kelompok pendek: di bawah nilai
        # tepi bawah celah standar (bukan celah standarnya sendiri).
        g_par = best_gap(1, g_std["nilaiBawah"], 5)
    pendukung["celahParsial"] = g_par
    if g_par:
        usulan["siang_parsial_jam"] = _round_half(g_par["batas"])
    else:
        pendukung["celahParsialCatatan"] = (
            "tidak ada celah alami >= 1 jam dengan >= 5 hari di bawahnya "
            "di dalam kelompok pendek — siang_parsial_jam dipertahankan."
        )
    pendukung["catatan"] = (
        "siang_penuh_cakupan dipertahankan pada kalibrasi pertama ini; "
        "celah parsial dipakai hanya bila ada celah alami berisi di bawah "
        "batas standar."
    )
    pendukung["thresholdsUsulan"] = usulan
    return usulan, pendukung


def ensure_initial_proposal(conn):
    """Usulan kalibrasi pertama (C06): dibuat sekali, menunggu persetujuan."""
    ensure_tables(conn)
    cnt = conn.execute("SELECT COUNT(*) FROM calibration").fetchone()[0]
    if cnt:
        return None
    usulan, pendukung = propose_thresholds(conn)
    cur = conn.execute(
        "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
        " thresholds_kandidat, status, data_pendukung)"
        " VALUES (?, 'usulan_awal', ?, ?, 'menunggu_persetujuan', ?)",
        (
            datetime.now(JKT).isoformat(),
            json.dumps(load_thresholds()),
            json.dumps(usulan),
            json.dumps(pendukung, ensure_ascii=False),
        ),
    )
    conn.commit()
    return cur.lastrowid


def _bounded_candidate(usulan, current):
    """Batasi perubahan per kalibrasi (I.5a) lalu jepit ke batas aman (I.5b).

    Mengembalikan (kandidat, keluar_batas_bool).
    """
    cand = dict(current)
    keluar = False
    for k, v in usulan.items():
        if k not in current:
            continue
        cap = DELTA_CAPS.get(k, 1.0)
        delta = max(-cap, min(cap, v - current[k]))
        nv = current[k] + delta
        if k in SAFETY_BOUNDS:
            lo, hi = SAFETY_BOUNDS[k]
            if nv < lo or nv > hi:
                keluar = True
            nv = max(lo, min(hi, nv))
        cand[k] = round(nv, 3)
    return cand, keluar


def evaluate_guards(conn, candidate, current, today_str):
    """Tiga pengaman akhir shadow (I.5d). Deterministik, dari data."""
    today_d = date.fromisoformat(today_str)
    win_start = (today_d - timedelta(days=28)).isoformat()
    rows_cur = {r["date"]: r for r in compute_rows(conn, current, today_str)}
    rows_can = {r["date"]: r for r in compute_rows(conn, candidate, today_str)}
    window = [d for d in rows_cur if win_start <= d < today_str]

    def flag_share(rows):
        if not window:
            return 0.0
        flagged = sum(
            1 for d in window
            if any(p["jenis"] == "proksi_selisih" for p in rows[d]["penanda"])
        )
        return flagged / len(window)

    share_cur, share_can = flag_share(rows_cur), flag_share(rows_can)
    g2 = share_can <= share_cur + 1e-9

    # Pengaman 1: proporsi penanda "tidak tepat" menurut jawaban user pada
    # tanggal-tanggal yang berpenanda di masing-masing versi.
    def prop_tidak_tepat(rows):
        answers = {
            r[0]: r[1]
            for r in conn.execute(
                "SELECT date, tepat FROM confirmations"
                " WHERE tepat IS NOT NULL AND aktif = 1"
            )
        }
        vals = [
            answers[d]
            for d in window
            if d in answers and rows[d]["penanda"]
        ]
        if not vals:
            return None
        return sum(1 for v in vals if v == 0) / len(vals)

    p_cur, p_can = prop_tidak_tepat(rows_cur), prop_tidak_tepat(rows_can)
    g1 = True if (p_cur is None or p_can is None) else (p_can <= p_cur + 1e-9)

    g3 = all(
        SAFETY_BOUNDS[k][0] < candidate[k] < SAFETY_BOUNDS[k][1]
        for k in SAFETY_BOUNDS
    )
    detail = {
        "pengaman1_penandaTidakTepat": {
            "versiLama": p_cur, "kandidat": p_can, "lolos": g1,
            "catatan": None if p_cur is not None else
                       "tidak ada jawaban konfirmasi pada jendela ini",
        },
        "pengaman2_konsistensiProksi": {
            "versiLama": round(share_cur, 3), "kandidat": round(share_can, 3),
            "lolos": g2,
        },
        "pengaman3_batasAman": {"lolos": g3},
    }
    return {"lolos": bool(g1 and g2 and g3), "detail": detail}


def _changelog_append(text, changelog_path=None):
    p = Path(changelog_path or CHANGELOG_PATH)
    try:
        old = p.read_text() if p.exists() else ""
        p.write_text(old.rstrip() + "\n\n" + text.rstrip() + "\n")
    except Exception:
        pass


_APPLYING = [False]  # penjaga rekurensi: apply -> recompute -> advance


def apply_thresholds(conn, new_thresholds, sumber, config_path=None,
                     changelog_path=None, note=""):
    """Terapkan ambang baru: arsipkan versi lama, naikkan rule_version,
    tulis config.json, hitung ulang seluruh riwayat (I.1 + I.5e)."""
    ensure_tables(conn)
    old_version = load_rule_version(conn)
    new_version = _bump_version(old_version)
    payload = [
        dict(zip([c[0] for c in conn.execute(
            "SELECT * FROM completeness LIMIT 0").description], row))
        for row in conn.execute("SELECT * FROM completeness")
    ]
    conn.execute(
        "INSERT INTO completeness_archive (archived_at, rule_version, payload)"
        " VALUES (?, ?, ?)",
        (datetime.now(JKT).isoformat(), old_version,
         json.dumps(payload, ensure_ascii=False, default=str)),
    )
    _save_rule_version(conn, new_version)
    conn.commit()
    # Step 0.6a (D26a): penulisan config lewat penulis terpusat;
    # kategori source diturunkan dari sumber teks bebas kalibrasi.
    save_thresholds(
        new_thresholds, config_path,
        source="rollback" if "rollback" in (sumber or "") else "kalibrasi",
        reason=sumber or "kalibrasi kelengkapan")
    today_str = _asof_today()
    _APPLYING[0] = True
    try:
        recompute(conn, fetch=False, thresholds=new_thresholds,
                  today_str=today_str)
    finally:
        _APPLYING[0] = False
    _changelog_append(
        f"## Kalibrasi kelengkapan ({sumber})\n\n"
        f"- {datetime.now(JKT).strftime('%d %b %Y %H:%M')} WIB: ambang "
        f"diperbarui, rule_version {old_version} → {new_version}. "
        f"Ambang baru: {json.dumps(new_thresholds)}. {note}",
        changelog_path,
    )
    return new_version


def apply_calibration(conn, cal_id, config_path=None, changelog_path=None):
    row = conn.execute("SELECT * FROM calibration WHERE id = ?", (cal_id,)).fetchone()
    if not row:
        return False
    cols = [c[0] for c in conn.execute("SELECT * FROM calibration LIMIT 0").description]
    rec = dict(zip(cols, row))
    if rec["status"] not in ("menunggu_persetujuan", "menunggu_persetujuan_khusus"):
        return False
    kandidat = json.loads(rec["thresholds_kandidat"])
    new_version = apply_thresholds(
        conn, kandidat, f"kalibrasi #{cal_id} disetujui user",
        config_path, changelog_path,
        note="Diterapkan dari usulan kalibrasi di Diagnostik.")
    conn.execute(
        "UPDATE calibration SET status = 'diterapkan', diterapkan_at = ?"
        " WHERE id = ?",
        (datetime.now(JKT).isoformat(), cal_id),
    )
    conn.commit()
    return True


def reject_calibration(conn, cal_id, alasan="ditolak user"):
    conn.execute(
        "UPDATE calibration SET status = 'dibatalkan', alasan = ? WHERE id = ?",
        (alasan, cal_id),
    )
    conn.commit()
    return True


def rollback_calibration(conn, config_path=None, changelog_path=None):
    """Tombol 'Batalkan' (AD05): kembalikan ambang versi sebelumnya."""
    row = conn.execute(
        "SELECT * FROM calibration WHERE status = 'diterapkan'"
        " ORDER BY id DESC LIMIT 1"
    ).fetchone()
    if not row:
        return False
    cols = [c[0] for c in conn.execute("SELECT * FROM calibration LIMIT 0").description]
    rec = dict(zip(cols, row))
    lama = json.loads(rec["thresholds_lama"])
    apply_thresholds(
        conn, lama, "rollback kalibrasi", config_path, changelog_path,
        note=f"Mengembalikan ambang sebelum kalibrasi #{rec['id']}.")
    conn.execute(
        "UPDATE calibration SET status = 'dibatalkan',"
        " alasan = 'dibatalkan user (tombol Batalkan)' WHERE id = ?",
        (rec["id"],),
    )
    conn.commit()
    return True
