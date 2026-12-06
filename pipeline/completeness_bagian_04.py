# Bagian 04 dari modul completeness - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade completeness.py ke dalam ruang nama modul
# completeness, persis seperti sebelum penguraian. Jangan diimpor langsung.


def calibration_holiday_share(conn, today_str):
    """B5 (Step 0.5c): proporsi hari dalam jendela kalibrasi 28 hari
    yang berpenanda pola_menyimpang ATAU punya konfirmasi tersimpan.

    Inventarisasi jawaban konfirmasi (2026-11-29): tabel confirmations
    tidak punya jenis 'perjalanan' khusus — proksi yang dipakai =
    penanda pola_menyimpang + tanggal berkonfirmasi apa pun (jawaban
    seperti 'acara malam'/'jam dicas' menandai hari tak biasa)."""
    today_d = date.fromisoformat(today_str)
    win_start = (today_d - timedelta(days=28)).isoformat()
    rows = conn.execute(
        "SELECT date, penanda FROM completeness"
        " WHERE date >= ? AND date < ?", (win_start, today_str)).fetchall()
    if not rows:
        return 0.0, 0, 0
    conf_dates = {r[0] for r in conn.execute(
        "SELECT DISTINCT date FROM confirmations")}
    flagged = 0
    for d, pen in rows:
        jenis = set()
        try:
            jenis = {p.get("jenis") for p in json.loads(pen or "[]")}
        except Exception:
            pass
        if "pola_menyimpang" in jenis or d in conf_dates:
            flagged += 1
    return flagged / len(rows), flagged, len(rows)


def advance_calibration(conn, today_str, config_path=None, changelog_path=None):
    """Mesin status kalibrasi otomatis (I.5): dipanggil tiap sinkron."""
    ensure_tables(conn)
    today_d = date.fromisoformat(today_str)
    events = []
    shadow = conn.execute(
        "SELECT * FROM calibration WHERE status = 'shadow' ORDER BY id LIMIT 1"
    ).fetchone()
    if shadow:
        cols = [c[0] for c in conn.execute(
            "SELECT * FROM calibration LIMIT 0").description]
        rec = dict(zip(cols, shadow))
        if today_str >= (rec["shadow_selesai"] or ""):
            current = load_thresholds(config_path)
            kandidat = json.loads(rec["thresholds_kandidat"])
            guards = evaluate_guards(conn, kandidat, current, today_str)
            conn.execute(
                "UPDATE calibration SET hasil_pengaman = ? WHERE id = ?",
                (json.dumps(guards, ensure_ascii=False), rec["id"]),
            )
            conn.commit()
            if guards["lolos"]:
                apply_thresholds(
                    conn, kandidat, "kalibrasi otomatis", config_path,
                    changelog_path,
                    note=f"Shadow 14 hari lolos pengaman (kalibrasi #{rec['id']}).")
                conn.execute(
                    "UPDATE calibration SET status = 'diterapkan',"
                    " diterapkan_at = ? WHERE id = ?",
                    (datetime.now(JKT).isoformat(), rec["id"]),
                )
                conn.commit()
                events.append(f"kalibrasi #{rec['id']} diterapkan otomatis")
            else:
                conn.execute(
                    "UPDATE calibration SET status = 'dibatalkan',"
                    " alasan = 'pengaman shadow gagal' WHERE id = ?",
                    (rec["id"],),
                )
                conn.commit()
                events.append(f"kalibrasi #{rec['id']} dibatalkan (pengaman)")
        return events

    aktif = conn.execute(
        "SELECT COUNT(*) FROM calibration WHERE status IN"
        " ('menunggu_persetujuan', 'menunggu_persetujuan_khusus', 'shadow')"
    ).fetchone()[0]
    if aktif:
        return events
    last = conn.execute(
        "SELECT dibuat_at FROM calibration ORDER BY id DESC LIMIT 1"
    ).fetchone()
    if not last:
        return events
    last_d = datetime.fromisoformat(last[0]).date()
    if (today_d - last_d).days < 30:
        return events
    # B5 (Step 0.5c): pengaman liburan — jendela kalibrasi yang terlalu
    # banyak hari tak biasa menunda kalibrasi otomatis satu siklus.
    share, n_flag, n_win = calibration_holiday_share(conn, today_str)
    if share > 0.30:
        conn.execute(
            "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
            " thresholds_kandidat, status, data_pendukung, alasan) VALUES"
            " (?, 'otomatis', ?, ?, 'ditunda', ?, ?)",
            (datetime.now(JKT).isoformat(),
             json.dumps(load_thresholds(config_path)),
             json.dumps(load_thresholds(config_path)),
             json.dumps({"proporsiHariTakBiasa": round(share, 3),
                         "hariBerpenanda": n_flag, "hariJendela": n_win},
                        ensure_ascii=False),
             "pengaman liburan B5: > 30% hari jendela kalibrasi "
             "berpenanda pola_menyimpang/berkonfirmasi"),
        )
        conn.commit()
        events.append(
            f"kalibrasi ditunda (pengaman liburan: {n_flag}/{n_win} hari"
            " tak biasa > 30%)")
        return events
    current = load_thresholds(config_path)
    usulan, pendukung = propose_thresholds(conn, current)
    kandidat, keluar = _bounded_candidate(usulan, current)
    if kandidat == current:
        return events
    now_iso = datetime.now(JKT).isoformat()
    if keluar:
        conn.execute(
            "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
            " thresholds_kandidat, status, data_pendukung) VALUES"
            " (?, 'otomatis', ?, ?, 'menunggu_persetujuan_khusus', ?)",
            (now_iso, json.dumps(current), json.dumps(kandidat),
             json.dumps(pendukung, ensure_ascii=False)),
        )
        events.append("kandidat di luar batas aman — menunggu persetujuan")
    else:
        conn.execute(
            "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
            " thresholds_kandidat, status, shadow_mulai, shadow_selesai,"
            " data_pendukung) VALUES (?, 'otomatis', ?, ?, 'shadow', ?, ?, ?)",
            (now_iso, json.dumps(current), json.dumps(kandidat), today_str,
             (today_d + timedelta(days=14)).isoformat(),
             json.dumps(pendukung, ensure_ascii=False)),
        )
        events.append("kandidat kalibrasi masuk masa shadow 14 hari")
    conn.commit()
    return events


# ---------------- Ringkasan untuk snapshot & Diagnostik ----------------

def digest(conn, days=14):
    try:
        ensure_tables(conn)
        rows = conn.execute(
            "SELECT date, status_malam, status_siang, berjalan"
            " FROM completeness ORDER BY date DESC LIMIT ?",
            (days,),
        ).fetchall()
        # B3: digest membandingkan status DASAR + flag berjalan.
        return {r[0]: {"malam": r[1], "siang": r[2],
                        "berjalan": bool(r[3])} for r in rows}
    except Exception:
        return {}


def summary_payload(conn, today_str=None):
    if today_str is None:
        today_str = _asof_today()
    th = load_thresholds()
    version = load_rule_version(conn)
    rows = [
        {
            "date": r[0], "statusMalam": r[1], "statusSiang": r[2],
            "alasanMalam": json.loads(r[3] or "[]"),
            "alasanSiang": json.loads(r[4] or "[]"),
            "penanda": json.loads(r[5] or "[]"),
            "jamTidur": r[6], "jamBangun": r[7], "jamPakaiBangun": r[8],
            "cakupanBangun": r[9], "berjalan": bool(r[10]),
        }
        for r in conn.execute(
            "SELECT date, status_malam, status_siang, alasan_malam,"
            " alasan_siang, penanda, jam_tidur, jam_bangun, jam_pakai_bangun,"
            " cakupan_bangun, berjalan FROM completeness ORDER BY date"
        )
    ]
    # B3: hitungan BERJALAN berasal dari flag berjalan (maksimal satu
    # tanggal — tanggal asOf), bukan dari nilai status.
    counts_m = {"LENGKAP": 0, "PARSIAL": 0, "KOSONG": 0, "BERJALAN": 0}
    counts_s = {"PENUH": 0, "STANDAR": 0, "PARSIAL": 0, "KOSONG": 0, "BERJALAN": 0}
    for r in rows:
        if r["berjalan"]:
            counts_m["BERJALAN"] += 1
            counts_s["BERJALAN"] += 1
            continue
        if r["statusMalam"] in counts_m:
            counts_m[r["statusMalam"]] += 1
        if r["statusSiang"] in counts_s:
            counts_s[r["statusSiang"]] += 1
    # D21: histogram + profil hanya dari tanggal FINAL (bila terlacak).
    try:
        from history_store import (final_dates_or_all, final_dates,
                                   finality_tracked)
        final_set = final_dates_or_all(conn)
        if finality_tracked(conn):
            nf = len(final_dates(conn))
            fin_info = {"terlacak": True, "jumlahFinal": nf,
                        "jumlahSementara": len(rows) - nf}
        else:
            fin_info = {"terlacak": False, "jumlahFinal": 0,
                        "jumlahSementara": len(rows)}
    except Exception:
        final_set = None
        fin_info = {"terlacak": False, "jumlahFinal": 0,
                    "jumlahSementara": len(rows)}
    partial = []
    for r in rows:
        if r["statusMalam"] in ("PARSIAL", "KOSONG"):
            partial.append({"date": r["date"], "dimensi": "malam",
                            "status": r["statusMalam"],
                            "reasons": r["alasanMalam"]})
        if r["statusSiang"] in ("PARSIAL", "KOSONG"):
            partial.append({"date": r["date"], "dimensi": "siang",
                            "status": r["statusSiang"],
                            "reasons": r["alasanSiang"]})
    answered = {
        r[0] for r in conn.execute(
            "SELECT DISTINCT date FROM confirmations WHERE aktif = 1")
    }
    answered_list = [
        {"date": r[0], "penanda": r[1], "jawaban": r[2], "createdAt": r[3]}
        for r in conn.execute(
            "SELECT date, penanda, jawaban, created_at FROM confirmations"
            " WHERE aktif = 1 ORDER BY id")
    ]
    # Antrean konfirmasi hanya 7 hari terakhir (penutup Step 0.5);
    # penanda lebih lama terarsip sebagai informasi.
    queue_cutoff = (
        date.fromisoformat(today_str) - timedelta(days=6)).isoformat()
    queue_all = [
        {"date": r["date"], "penanda": r["penanda"],
         "statusMalam": r["statusMalam"], "statusSiang": r["statusSiang"]}
        for r in rows
        if r["penanda"] and r["date"] not in answered
    ]
    queue = [q for q in queue_all if q["date"] >= queue_cutoff]
    queue_archived = len(queue_all) - len(queue)
    # Histogram jam pakai per jenis hari (bucket 2 jam) + profil 28 hari.
    # D21: keduanya hanya menghitung tanggal FINAL bila terlacak.
    buckets = {"kerja": [0] * 12, "pekan": [0] * 12}
    for r in rows:
        v = r["jamPakaiBangun"]
        if v is None:
            continue
        if final_set is not None and r["date"] not in final_set:
            continue
        buckets[_day_type(r["date"])][min(int(v // 2), 11)] += 1
    today_d = date.fromisoformat(today_str)
    win_start = today_d - timedelta(days=int(th["jendela_profil_hari"]))
    prof = {"kerja": [], "pekan": []}
    for r in rows:
        d = date.fromisoformat(r["date"])
        if (win_start <= d < today_d and r["jamPakaiBangun"] is not None
                and (final_set is None or r["date"] in final_set)):
            prof[_day_type(r["date"])].append(r["jamPakaiBangun"])
    profile = {
        "jendelaHari": int(th["jendela_profil_hari"]),
        "medianKerja": round(median(prof["kerja"]), 2) if prof["kerja"] else None,
        "medianPekan": round(median(prof["pekan"]), 2) if prof["pekan"] else None,
        "nKerja": len(prof["kerja"]), "nPekan": len(prof["pekan"]),
    }
    # Statistik jawaban konfirmasi 28 hari terakhir (I.3).
    since = win_start.isoformat()
    conf_rows = conn.execute(
        "SELECT tepat, COUNT(*) FROM confirmations"
        " WHERE substr(created_at, 1, 10) >= ? GROUP BY tepat",
        (since,),
    ).fetchall()
    conf_stats = {"tepat": 0, "tidakTepat": 0, "tanpaNilai": 0}
    for tepat, n in conf_rows:
        if tepat == 1:
            conf_stats["tepat"] = n
        elif tepat == 0:
            conf_stats["tidakTepat"] = n
        else:
            conf_stats["tanpaNilai"] = n
    # Kalibrasi: usulan menunggu, shadow berjalan, penerapan terakhir.
    def cal_public(rec):
        if rec is None:
            return None
        return {
            "id": rec["id"], "jenis": rec["jenis"], "status": rec["status"],
            "thresholdsLama": json.loads(rec["thresholds_lama"] or "{}"),
            "thresholdsKandidat": json.loads(rec["thresholds_kandidat"] or "{}"),
            "shadowSelesai": rec["shadow_selesai"],
            "alasan": rec["alasan"],
            "dataPendukung": json.loads(rec["data_pendukung"] or "{}"),
            "hasilPengaman": json.loads(rec["hasil_pengaman"] or "null"),
        }

    cal_cols = None
    def cal_rows(status_in):
        nonlocal cal_cols
        rows_ = conn.execute(
            f"SELECT * FROM calibration WHERE status IN ({status_in})"
            " ORDER BY id DESC"
        ).fetchall()
        if cal_cols is None:
            cal_cols = [c[0] for c in conn.execute(
                "SELECT * FROM calibration LIMIT 0").description]
        return [dict(zip(cal_cols, r)) for r in rows_]

    pending = cal_rows("'menunggu_persetujuan','menunggu_persetujuan_khusus'")
    shadows = cal_rows("'shadow'")
    applied = cal_rows("'diterapkan'")
    notice = None
    if applied:
        latest = applied[0]
        notice = (
            f"Kalibrasi #{latest['id']} diterapkan "
            f"({(latest['diterapkan_at'] or '')[:10]}); ambang kini "
            f"{latest['thresholds_kandidat']}. Tombol Batalkan tersedia."
        )
    return {
        "ruleVersion": version,
        "thresholds": th,
        "finality": fin_info,
        "totalDays": len(rows),
        "countsMalam": counts_m,
        "countsSiang": counts_s,
        "partialDays": partial,
        "confirmationQueue": queue,
        "confirmationQueueArchived": queue_archived,
        "answeredConfirmations": answered_list,
        "histogram": buckets,
        "profile": profile,
        "confirmationStats28d": conf_stats,
        "calibration": {
            "pending": cal_public(pending[0]) if pending else None,
            "shadow": cal_public(shadows[0]) if shadows else None,
            "lastApplied": cal_public(applied[0]) if applied else None,
            "notice": notice,
        },
    }


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--no-fetch", action="store_true")
    ap.add_argument("--confirm", metavar="DATE")
    ap.add_argument("--penanda", default="")
    ap.add_argument("--jawaban", default="")
    ap.add_argument("--tepat", choices=["ya", "tidak"])
    ap.add_argument("--status-malam")
    ap.add_argument("--status-siang")
    ap.add_argument("--undo-confirm", metavar="DATE")
    ap.add_argument("--apply-calibration", type=int, metavar="ID")
    ap.add_argument("--reject-calibration", type=int, metavar="ID")
    ap.add_argument("--rollback-calibration", action="store_true")
    args = ap.parse_args()

    conn = sqlite3.connect(DB_PATH)
    try:
        if args.confirm:
            cid = apply_confirmation(
                conn, args.confirm, args.penanda, args.jawaban,
                tepat=(None if args.tepat is None else args.tepat == "ya"),
                status_malam_baru=args.status_malam,
                status_siang_baru=args.status_siang,
            )
            print(f"konfirmasi #{cid} tersimpan untuk {args.confirm}")
        elif args.undo_confirm:
            ok = undo_confirmation(conn, args.undo_confirm)
            print("konfirmasi dibatalkan" if ok else "tidak ada konfirmasi aktif")
        elif args.apply_calibration:
            ok = apply_calibration(conn, args.apply_calibration)
            print("kalibrasi diterapkan" if ok else "kalibrasi tidak bisa diterapkan")
        elif args.reject_calibration:
            reject_calibration(conn, args.reject_calibration)
            print("kalibrasi ditolak dan dicatat")
        elif args.rollback_calibration:
            ok = rollback_calibration(conn)
            print("rollback selesai" if ok else "tidak ada kalibrasi terapan")
        else:
            result = recompute(conn, fetch=not args.no_fetch)
            s = summary_payload(conn)
            print(
                "kelengkapan {v}: {n} hari | MALAM L{s1} P{s2} K{s3} B{s4} | "
                "SIANG P{t1} S{t2} P{t3} K{t4} B{t5} | fetch measurable {mf}, "
                "HR {hf}, gagal {ff}".format(
                    v=s["ruleVersion"], n=s["totalDays"],
                    s1=s["countsMalam"]["LENGKAP"], s2=s["countsMalam"]["PARSIAL"],
                    s3=s["countsMalam"]["KOSONG"], s4=s["countsMalam"]["BERJALAN"],
                    t1=s["countsSiang"]["PENUH"], t2=s["countsSiang"]["STANDAR"],
                    t3=s["countsSiang"]["PARSIAL"], t4=s["countsSiang"]["KOSONG"],
                    t5=s["countsSiang"]["BERJALAN"],
                    mf=result["fetch"]["measurable_fetched"],
                    hf=result["fetch"]["hr_fetched"],
                    ff=result["fetch"]["fetch_failed"],
                )
            )
    finally:
        conn.close()
