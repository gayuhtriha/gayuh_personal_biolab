# Bagian 02 dari modul completeness - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade completeness.py ke dalam ruang nama modul
# completeness, persis seperti sebelum penguraian. Jangan diimpor langsung.


def compute_rows(conn, thresholds=None, today_str=None):
    """Fungsi murni: baca daily + input + aktivitas, kembalikan baris status.

    Tidak menulis apa pun. Dipakai recompute, tes fixture, dan evaluasi
    pengaman kalibrasi (dengan ambang kandidat).
    """
    th = thresholds or load_thresholds()
    if today_str is None:
        today_str = _asof_today()
    today_d = date.fromisoformat(today_str)
    inputs = {
        r[0]: r[1:]
        for r in conn.execute(
            "SELECT date, measurable_awake_s, stress_total_ms,"
            " stress_uncategorized_ms, hr_awake_samples, sleep_resp_avg,"
            " bb_during_sleep"
            " FROM completeness"
        )
    }
    # D21 (Step 0.5c): profil pemakaian hanya dari tanggal FINAL.
    # Finalitas belum terlacak (DB pra-0.5c / fixture) -> tanpa filter.
    try:
        from history_store import final_dates_or_all
        final_set = final_dates_or_all(conn)
    except Exception:
        final_set = None
    act = {}
    # Step 0.5c (D23): aktivitas bertombstone DIHAPUS_DI_GARMIN keluar
    # dari agregat durasi. Kolom mungkin belum ada di fixture lama —
    # periksa PRAGMA agar fungsi murni ini tetap berjalan di sana.
    act_cols = {r[1] for r in conn.execute("PRAGMA table_info(activities)")}
    act_where = (" WHERE COALESCE(deleted_in_garmin, 0) = 0"
                 if "deleted_in_garmin" in act_cols else "")
    for d, s in conn.execute(
        "SELECT substr(start_local, 1, 10), SUM(duration_seconds)"
        f" FROM activities{act_where} GROUP BY 1"
    ):
        act[d] = s or 0

    rows = []
    daily = conn.execute(
        "SELECT date, sleep_seconds, hrv_last_night, bb_charged"
        " FROM daily ORDER BY date"
    ).fetchall()
    # Perbaikan WP-10 (akar C03): kontrak B3 (D21) mewajibkan
    # tanggal asOf SELALU mempunyai baris kelengkapan berstatus
    # dasar + flag berjalan — termasuk dini hari sebelum Garmin
    # membentuk baris daily hari ini. Tanpa baris daily, tanggal
    # asOf ditambahkan sebagai hari kosong jujur (semua metrik
    # tidak tersedia -> KOSONG/KOSONG, berjalan=1 lewat aturan
    # berjalan di badan putaran yang sama).
    if daily and today_str > daily[-1][0] \
            and today_str not in {r[0] for r in daily}:
        daily = list(daily) + [(today_str, None, None, None)]
    for date_str, sleep_s, hrv, bb_charged in daily:
        awake_s, s_tot_ms, s_unc_ms, hr_awake, resp_avg, bb_ds = inputs.get(
            date_str, (None,) * 6)
        # Gelombang 4 (D81-G; audit A-24): sleep_seconds NULL
        # berarti TIDAK ADA catatan tidur — bukan 0 jam. Versi
        # lama menghitungnya 0 jam sehingga jam bangun menjadi
        # 24 dan cakupan terlihat nyata pada malam kosong.
        # Kini komponen cakupan NULL dan kelas siang diturunkan
        # dari ambang jam pakai saja (PENUH tidak bisa diklaim
        # tanpa penyebut).
        jam_tidur = sleep_s / 3600 if sleep_s is not None else None
        jam_bangun = 24 - jam_tidur if jam_tidur is not None \
            else None
        jam_pakai = awake_s / 3600 if awake_s is not None else None
        cakupan = (
            jam_pakai / jam_bangun
            if jam_pakai is not None and jam_bangun is not None
            and jam_bangun > 0
            else None
        )
        proksi1 = None
        if s_tot_ms is not None:
            terukur_s = (s_tot_ms - (s_unc_ms or 0)) / 1000
            proksi1 = (terukur_s + act.get(date_str, 0) - (sleep_s or 0)) / 3600
        proksi2 = hr_awake * 2 / 60 if hr_awake is not None else None

        # Ketersediaan = KEHADIRAN field/sampel, bukan nilai (D20,
        # Step 0.5c): tidur tersedia bila record tidur ada (sleep_seconds
        # terisi, termasuk 0 = NOL_ASLI); BB malam tersedia bila field
        # bodyBatteryDuringSleep ADA di usersummary (termasuk 0) — bukan
        # lagi bb_charged > 0. bb_charged hanya cadangan bila input
        # duringSleep belum pernah terkumpul untuk tanggal itu.
        tidur = sleep_s is not None
        hrv_ok = hrv is not None
        bb_ok = bb_ds is not None or (
            date_str not in inputs and bb_charged is not None)
        resp_ok = resp_avg is not None

        alasan_m, alasan_s = [], []
        # B3 (D21, Step 0.5c): status yang disimpan selalu status DASAR
        # hasil aturan; "BERJALAN" bukan lagi nilai status melainkan
        # flag terpisah yang hanya benar untuk tanggal asOf. Tampilan
        # menghitung BERJALAN dari (berjalan && tanggal == hari ini).
        berjalan = date_str == today_str
        if not tidur:
            status_m = "KOSONG"
            alasan_m.append("tidak ada tidur terekam")
        elif hrv_ok and bb_ok and resp_ok:
            status_m = "LENGKAP"
        else:
            status_m = "PARSIAL"
            if not hrv_ok:
                alasan_m.append("HRV malam tidak tersedia")
            if not bb_ok:
                alasan_m.append("Body Battery selama tidur tidak tersedia")
            if not resp_ok:
                alasan_m.append("respirasi tidur tidak tersedia")
        if jam_pakai is None:
            status_s = "KOSONG"
            alasan_s.append(
                "jam pakai bangun tidak terukur (field measurable tidak tersedia)")
        elif cakupan is not None and cakupan >= th["siang_penuh_cakupan"]:
            status_s = "PENUH"
        elif jam_pakai >= th["siang_standar_jam"]:
            status_s = "STANDAR"
        elif jam_pakai >= th["siang_parsial_jam"]:
            status_s = "PARSIAL"
        else:
            status_s = "KOSONG"
        if status_s != "PENUH" and jam_pakai is not None:
            if jam_bangun is None:
                alasan_s.append(
                    f"jam terpakai {_fmt_jam(jam_pakai)} "
                    f"(durasi tidur tidak terekam — cakupan jam "
                    f"bangun tidak dihitung)")
            else:
                alasan_s.append(
                    f"jam terpakai {_fmt_jam(jam_pakai)} dari "
                    f"{_fmt_jam(jam_bangun)} jam bangun "
                    f"({_fmt_pct(cakupan)})"
                )
        rows.append(
            {
                "date": date_str,
                "jam_tidur": (round(jam_tidur, 2)
                              if jam_tidur is not None else None),
                "jam_bangun": (round(jam_bangun, 2)
                               if jam_bangun is not None else None),
                "jam_pakai_bangun": round(jam_pakai, 2) if jam_pakai is not None else None,
                "cakupan_bangun": round(cakupan, 3) if cakupan is not None else None,
                "proksi1_jam": round(proksi1, 2) if proksi1 is not None else None,
                "proksi2_jam": round(proksi2, 2) if proksi2 is not None else None,
                "tidur_tersedia": tidur,
                "hrv_tersedia": hrv_ok,
                "bb_tersedia": bb_ok,
                "resp_tersedia": resp_ok,
                "status_malam": status_m,
                "status_siang": status_s,
                "berjalan": berjalan,
                "alasan_malam": alasan_m,
                "alasan_siang": alasan_s,
                "penanda": [],
            }
        )

    # Profil pemakaian: median jam pakai per jenis hari pada jendela
    # bergulir (tidak termasuk hari ini) — dasar penanda pola (D.2b, I.2).
    # Step 0.5c (D21): hanya tanggal FINAL yang masuk profil.
    window_days = int(th["jendela_profil_hari"])
    win_start = today_d - timedelta(days=window_days)
    by_type = {"kerja": [], "pekan": []}
    for r in rows:
        d = date.fromisoformat(r["date"])
        if (win_start <= d < today_d and r["jam_pakai_bangun"] is not None
                and (final_set is None or r["date"] in final_set)):
            by_type[_day_type(r["date"])].append(r["jam_pakai_bangun"])
    profile = {
        t: (median(v) if len(v) >= 3 else None) for t, v in by_type.items()
    }

    tol_jam = th["toleransi_proksi_menit"] / 60
    # Selisih bertanda per pembanding (D14): penanda proksi bersifat
    # relatif terhadap offset biasa pribadi (median selisih 28 hari).
    diffs = {"stres": {}, "hr": {}}
    for r in rows:
        if r["jam_pakai_bangun"] is None:
            continue
        if r["proksi1_jam"] is not None:
            diffs["stres"][r["date"]] = r["proksi1_jam"] - r["jam_pakai_bangun"]
        if r["proksi2_jam"] is not None:
            diffs["hr"][r["date"]] = r["proksi2_jam"] - r["jam_pakai_bangun"]
    for r in rows:
        if r["date"] == today_str:
            continue
        flags = []
        if r["tidur_tersedia"] and r["jam_tidur"] < th["konfirmasi_tidur_jam"]:
            flags.append({
                "jenis": "tidur_pendek",
                "detail": f"tidur {_fmt_jam(r['jam_tidur'])} < "
                          f"{_fmt_jam(th['konfirmasi_tidur_jam'])}",
            })
        med = profile[_day_type(r["date"])]
        if med is not None and r["jam_pakai_bangun"] is not None:
            dev = abs(r["jam_pakai_bangun"] - med)
            if dev > th["deviasi_pola_jam"]:
                # Gelombang 4 (D81-G): bahasa awam — "nilai
                # tengah hari kerja/akhir pekan", bukan "median
                # kerja/pekan".
                jenis_hari = ("hari kerja"
                              if _day_type(r["date"]) == "kerja"
                              else "akhir pekan")
                flags.append({
                    "jenis": "pola_menyimpang",
                    "detail": f"jam pakai {_fmt_jam(r['jam_pakai_bangun'])} "
                              f"menyimpang {_fmt_jam(dev)} dari nilai "
                              f"tengah {jenis_hari} {_fmt_jam(med)} "
                              f"({window_days} hari)",
                })
        if r["jam_pakai_bangun"] is not None:
            selisih = []
            d_obj = date.fromisoformat(r["date"])
            # Gelombang 4 (D81-G): bahasa awam — "perkiraan stres
            # bergeser ... menit dari biasanya", bukan "proksi
            # stres menyimpang ... mnt dari offset biasa ...".
            for label, key in (("perkiraan stres", "stres"),
                               ("perkiraan detak jantung", "hr")):
                dv = diffs[key].get(r["date"])
                if dv is None:
                    continue
                window = [
                    v for dt2, v in diffs[key].items()
                    if dt2 < r["date"]
                    and (d_obj - date.fromisoformat(dt2)).days <= 28
                    and (final_set is None or dt2 in final_set)
                ]
                if len(window) >= 14:
                    offset = median(window)
                    dev = abs(dv - offset)
                    if dev > tol_jam:
                        selisih.append(
                            f"{label} bergeser {dev * 60:.0f} menit "
                            f"dari biasanya")
                elif abs(dv) > 2.0:
                    selisih.append(
                        f"{label} selisih {abs(dv) * 60:.0f} menit "
                        "(data kurang dari 14 hari, batas mutlak "
                        "120 menit)")
            if selisih:
                flags.append({
                    "jenis": "proksi_selisih",
                    "detail": "penanda perkiraan: " + "; ".join(selisih),
                })
        r["penanda"] = flags
    return rows


def _active_overrides(conn):
    """Override status manual yang masih aktif per tanggal (terbaru menang)."""
    out = {}
    try:
        for r in conn.execute(
            "SELECT date, status_malam_baru, status_siang_baru FROM confirmations"
            " WHERE aktif = 1 ORDER BY id"
        ):
            cur = out.setdefault(r[0], {})
            if r[1]:
                cur["malam"] = r[1]
            if r[2]:
                cur["siang"] = r[2]
    except Exception:
        pass
    return out


def _record_history(conn, date_str, dimensi, lama, baru, sumber, alasan,
                    version, sync_id, when_iso):
    if lama == baru:
        return
    conn.execute(
        "INSERT INTO completeness_history (date, dimensi, status_lama,"
        " status_baru, sumber, alasan, rule_version, changed_at, sync_id)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (date_str, dimensi, lama, baru, sumber, alasan, version, when_iso, sync_id),
    )


def confirmation_data_hash(conn, date_str):
    """Hash data yang menjadi dasar konfirmasi (B4, Step 0.5c): baris
    daily lengkap + kolom input kelengkapan tanggal itu. Bila salah satu
    berubah pada sinkron berikutnya, konfirmasi kedaluwarsa."""
    from history_store import DAILY_COLUMNS, daily_row_hash
    # Fixture tes memakai tabel daily minimal: kolom yang tidak ada
    # di-hash sebagai None (di DB nyata semua kolom selalu ada).
    have = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    sel = ", ".join(c if c in have else f"NULL AS {c}" for c in DAILY_COLUMNS)
    row = conn.execute(
        f"SELECT {sel} FROM daily WHERE date = ?", (date_str,)).fetchone()
    if row is None:
        return None
    base = daily_row_hash(list(row))
    inp = conn.execute(
        "SELECT measurable_awake_s, measurable_asleep_s, stress_total_ms,"
        " stress_uncategorized_ms, hr_samples, hr_awake_samples,"
        " sleep_resp_avg, bb_during_sleep FROM completeness WHERE date = ?",
        (date_str,)).fetchone()
    extra = list(inp) if inp is not None else []
    return hashlib.sha256(
        (base + "|" + json.dumps(extra, default=str)).encode()).hexdigest()


def _expire_confirmations(conn, now_iso):
    """B4 (Step 0.5c): konfirmasi aktif yang hash datanya tidak lagi
    cocok dinonaktifkan; tanggalnya kembali ke status aturan dan masuk
    antrean lagi. Mengembalikan (himpunan tanggal kedaluwarsa, peta
    tanggal -> dimensi yang dioverride konfirmasi itu) — peta dimensi
    dipakai recompute() untuk menjamin baris riwayat kedaluwarsa selalu
    tertulis, juga bila status efektif tidak berubah."""
    expired = set()
    dims = {}
    try:
        act = conn.execute(
            "SELECT id, date, data_hash, status_malam_baru,"
            " status_siang_baru FROM confirmations"
            " WHERE aktif = 1 AND data_hash IS NOT NULL").fetchall()
    except Exception:
        return expired, dims
    for cid, d, stored_hash, new_m, new_s in act:
        cur = confirmation_data_hash(conn, d)
        if cur is not None and cur != stored_hash:
            conn.execute(
                "UPDATE confirmations SET aktif = 0 WHERE id = ?", (cid,))
            expired.add(d)
            dd = dims.setdefault(d, set())
            if new_m:
                dd.add("malam")
            if new_s:
                dd.add("siang")
            if not dd:
                dd.add("malam")
    return expired, dims


def write_availability(conn, today_str, failed_dates=()):
    """A1/A6 (D20; A6 ditutup Step 0.6a per D20 pembaruan): tulis alasan
    ketiadaan per metrik per tanggal ke metric_availability. Nilai 0
    dari Garmin = NOL_ASLI (tersedia). Urutan alasan ketiadaan:
    DIHAPUS_DI_GARMIN (null diterima penjaga D20), GAGAL_AMBIL (endpoint
    wajib gagal pada run ini), lalu penentuan deterministik dari
    lastSyncTimestampGMT tanggal itu (daily_sync_ts, diekstrak dari
    body mentah usersummary/daily): last_sync > akhir hari tanggal itu
    (23:59:59 Asia/Jakarta) -> TIDAK_DIPAKAI (jam terbukti sudah
    mengunggah sesudah hari itu berakhir, jadi ketiadaan memang dari
    jamnya); last_sync <= akhir hari itu ATAU tidak ada nilai ->
    BELUM_TERSINKRON (belum terbukti jam mengunggah lengkap).
    Menggantikan aturan cadangan jarak <= 2 hari dari asOf (0.5c)."""
    from datetime import date as _date
    from datetime import datetime as _dt
    from datetime import time as _time
    try:
        _date.fromisoformat(today_str)
    except Exception:
        pass
    failed = set(failed_dates or ())
    try:
        from history_store import last_sync_map
        sync_map = last_sync_map(conn)
    except Exception:
        sync_map = {}
    accepted = set()
    try:
        latest = {}
        for d, c, ev in conn.execute(
                "SELECT date, column_name, event FROM null_events ORDER BY id"):
            latest[(d, c)] = ev
        accepted = {k for k, ev in latest.items() if ev == "diterima"}
    except Exception:
        accepted = set()
    inputs = {
        r[0]: (r[1], r[2])
        for r in conn.execute(
            "SELECT date, bb_during_sleep, sleep_resp_avg FROM completeness")
    }
    # Fixture tes memakai tabel daily minimal — kolom yang tidak ada
    # dianggap tidak tersedia, bukan error.
    have = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    wanted = ["date", "sleep_seconds", "hrv_last_night", "steps",
              "stress_avg", "calories_total", "distance_meters"]
    sel = ", ".join(c if c in have else f"NULL AS {c}" for c in wanted)
    n = 0
    for (d, sleep_s, hrv, steps, stress_avg, cal, dist) in conn.execute(
            f"SELECT {sel} FROM daily ORDER BY date"):
        bb_ds, resp_avg = inputs.get(d, (None, None))
        checks = [
            ("tidur", sleep_s, "sleep_seconds"),
            ("hrv", hrv, "hrv_last_night"),
            ("bb", bb_ds, None),
            ("respirasi", resp_avg, None),
            ("langkah", steps, "steps"),
            ("stres", stress_avg, "stress_avg"),
            ("kalori", cal, "calories_total"),
            ("jarak", dist, "distance_meters"),
        ]
        for metric, val, col in checks:
            if val is not None:
                tersedia, alasan = 1, ("NOL_ASLI" if val == 0 else None)
            else:
                tersedia = 0
                if col and (d, col) in accepted:
                    alasan = "DIHAPUS_DI_GARMIN"
                elif d in failed:
                    alasan = "GAGAL_AMBIL"
                else:
                    ls = sync_map.get(d)
                    akhir_hari = _dt.combine(
                        _date.fromisoformat(d), _time(23, 59, 59),
                        tzinfo=JKT)
                    if ls is not None and ls > akhir_hari:
                        alasan = "TIDAK_DIPAKAI"
                    else:
                        alasan = "BELUM_TERSINKRON"
            conn.execute(
                "INSERT OR REPLACE INTO metric_availability"
                " (date, metric, tersedia, alasan) VALUES (?, ?, ?, ?)",
                (d, metric, tersedia, alasan))
            n += 1
    conn.commit()
    return n
