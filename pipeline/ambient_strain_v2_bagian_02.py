# Bagian 02 dari modul ambient_strain_v2 - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade ambient_strain_v2.py ke dalam ruang nama modul
# ambient_strain_v2, persis seperti sebelum penguraian. Jangan diimpor langsung.


def hitung_semua(db_path, cfg=None):
    """Hitung cara baru untuk semua tanggal di tabel daily.
    Mengembalikan {tanggal: {"blok": {id: ukuran+status},
    "ringkasan": {...}, "malam": {...}}}."""
    p = _param(cfg)
    hr_maks = _hr_maks(cfg)
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    # WP-6: modul ini butuh seri -> tempelkan series.db baca-saja.
    try:
        import series_store as _ss
        _ss.attach_series(conn, db_path, read_only=True)
    except Exception:
        pass
    try:
        daily = {r["date"]: dict(r) for r in conn.execute(
            "SELECT date, resting_hr FROM daily ORDER BY date")}
        valid_by, null_by = {}, {}
        for r in conn.execute(
                "SELECT date, epoch_ms, bpm FROM hr_series"):
            valid_by.setdefault(r[0], {})[
                datetime.fromtimestamp(r[1] / 1000, JKT)] = r[2]
        try:
            for r in conn.execute(
                    "SELECT date, epoch_ms FROM hr_unreadable"):
                null_by.setdefault(r[0], {})[
                    datetime.fromtimestamp(r[1] / 1000, JKT)] = True
        except Exception:
            null_by = {}
        acts = {}
        for r in conn.execute(
                "SELECT name, start_local, duration_seconds"
                " FROM activities"
                " WHERE COALESCE(deleted_in_garmin, 0) = 0"):
            if r[1]:
                acts.setdefault(r[1][:10], []).append(
                    (r[0], r[1], r[2]))
    finally:
        conn.close()
    excl = _exclusion_ranges(
        [a for rows in acts.values() for a in rows])
    blocks_all = BLOCKS_UTAMA + [BLOCK_MALAM]

    # Penjaga bukti (audit total 2026-12-03): dua keadaan di
    # mana "tidak ada sampel" BUKAN bukti jam dilepas.
    # (1) Tanggal tanpa satu pun baris seri detak (valid maupun
    # tak terbaca): datanya memang belum pernah tiba — semua
    # blok wajib tidak_diketahui, tidak pernah dituduh tidak
    # dipakai. (2) Tanggal PERTAMA dalam simpanan: blok yang
    # jendelanya mulai sebelum sampel pertama yang pernah
    # tersimpan tidak bisa mendukung klaim tidak dipakai,
    # karena sebelum sampel itu catatan memang belum ada
    # (kasus nyata: 2026-10-01, seri mulai 18:34 tetapi Pagi/
    # Siang/Sore dituduh kemungkinan_tidak_dipakai).
    ada_bukti = set(valid_by) | set(null_by)
    bukti_pertama_dt = None
    for mp in (valid_by, null_by):
        for mm2 in mp.values():
            for tt in mm2:
                if bukti_pertama_dt is None or tt < bukti_pertama_dt:
                    bukti_pertama_dt = tt
    tanggal_pertama = (bukti_pertama_dt.date().isoformat()
                       if bukti_pertama_dt is not None else None)

    mentah = {}
    for d in sorted(daily):
        dd = date.fromisoformat(d)
        rhr = daily[d].get("resting_hr")
        valid = valid_by.get(d, {})
        nulls = null_by.get(d, {})
        ranges = excl.get(d, [])
        for blk in blocks_all:
            bs = datetime.combine(dd, blk["start"], JKT)
            be = datetime.combine(dd, blk["end"], JKT)
            states = _slot_states(bs, be, valid, nulls, ranges, p)
            non_excl = [s for s in states if s[0] != "excl"]
            m = _ukur_blok(non_excl, rhr, hr_maks, p)
            m["menitEksklusi"] = SLOT_MENIT * (
                len(states) - len(non_excl))
            mentah[(d, blk["id"])] = m

    # patokan kebiasaan per blok: dari blok yang cukup teramati
    kal, kal_sorted = {}, {}
    for blk in blocks_all:
        vals = [m["beban"] for (d, b), m in mentah.items()
                if b == blk["id"]
                and m["cakupan"] >= p["cakupanMinTerukur"]]
        if vals:
            med, mad = _robust_params(vals)
            kal[blk["id"]] = {"median": med, "mad": mad,
                              "n": len(vals)}
            kal_sorted[blk["id"]] = sorted(vals)

    def status_blok(bid, m):
        if m["penyebutMenit"] == 0:
            return "excluded"
        if m["cakupan"] <= p["cakupanMaksNonwear"] \
                and m["celahKosongTerpanjangMenit"] \
                >= p["celahNonwearMenit"] \
                and m["menitTakTerbaca"] == 0:
            return "kemungkinan_tidak_dipakai"
        if m["cakupan"] < p["cakupanMinTerukur"] \
                or bid not in kal:
            return "tidak_diketahui"
        k = kal[bid]
        z = None
        if k["mad"] > 0:
            z = (m["beban"] - k["median"]) / (1.4826 * k["mad"])
        return _warna(z, m["beban"], kal_sorted[bid], p)

    hasil = {}
    beban_hari, cak_hari = {}, {}
    for d in sorted(daily):
        dd = date.fromisoformat(d)
        rec = {"blok": {}}
        for blk in blocks_all:
            m = dict(mentah[(d, blk["id"])])
            m["status"] = status_blok(blk["id"], m)
            if d not in ada_bukti:
                # Penjaga (1): tidak ada bukti seri sama sekali.
                m["status"] = "tidak_diketahui"
            elif d == tanggal_pertama and bukti_pertama_dt is not None \
                    and m["status"] == "kemungkinan_tidak_dipakai" \
                    and datetime.combine(dd, blk["start"], JKT) \
                    < bukti_pertama_dt:
                # Penjaga (2): klaim tidak dipakai pada blok
                # yang mulai sebelum catatan pertama ada.
                m["status"] = "tidak_diketahui"
            rec["blok"][blk["id"]] = m
        utama = [rec["blok"][b["id"]] for b in BLOCKS_UTAMA]
        tot_pen = sum(m["penyebutMenit"] for m in utama)
        tot_bukti = tot_pen - sum(
            m["menitTidakDiketahui"] for m in utama)
        cak = round(tot_bukti / tot_pen, 3) if tot_pen else 0.0
        terukur = [m for m in utama
                   if m["status"] in ("ringan", "sedang", "berat")]
        beban_hari[d] = round(sum(m["beban"] for m in terukur), 1) \
            if terukur else None
        cak_hari[d] = cak
        rec["ringkasan"] = {
            "beban": beban_hari[d], "cakupan": cak,
            "menitTeramati": tot_bukti,
            "menitTidakDiketahui": tot_pen - tot_bukti,
            "menitDugaanAktivitas": sum(
                m["menitDugaanAktivitas"] for m in utama),
        }
        mm = rec["blok"]["malam"]
        if mm["status"] == "kemungkinan_tidak_dipakai":
            mstatus = "kemungkinan_tidak_dipakai"
        elif mm["cakupan"] >= p["cakupanMinTerukur"]:
            mstatus = "teramati"
        else:
            mstatus = "tidak_diketahui"
        rec["malam"] = {
            "status": mstatus,
            "menitTeramati": mm["menitTeramati"],
            "menitTidakDiketahui": mm["menitTidakDiketahui"],
            "menitDugaanAktivitas": mm["menitDugaanAktivitas"],
        }
        hasil[d] = rec

    # patokan hari: dari hari yang cukup teramati
    hari_vals = [v for d, v in beban_hari.items()
                 if v is not None
                 and cak_hari[d] >= p["cakupanMinTerukur"]]
    med_h = mad_h = None
    sorted_h = sorted(hari_vals)
    if hari_vals:
        med_h, mad_h = _robust_params(hari_vals)
    for d, rec in hasil.items():
        r = rec["ringkasan"]
        if r["beban"] is None \
                or r["cakupan"] < p["cakupanMinTerukur"] \
                or med_h is None:
            r["status"] = "tidak_diketahui"
        else:
            z = None
            if mad_h and mad_h > 0:
                z = (r["beban"] - med_h) / (1.4826 * mad_h)
            r["status"] = _warna(z, r["beban"], sorted_h, p)
    kal_out = {bid: {"n": k["n"], "median": round(k["median"], 1)}
               for bid, k in kal.items()}
    return {"hari": hasil, "kalibrasi": kal_out,
            "kalibrasiHariN": len(hari_vals)}


def _fmt_jam(menit):
    if menit % 60 == 0:
        return f"{menit // 60} jam"
    if menit >= 60:
        return f"{menit // 60} jam {menit % 60} menit"
    return f"{menit} menit"


_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
                  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]


def _fmt_tanggal(iso):
    """'2026-12-02' -> '2 Des 2026' (gaya tanggal aplikasi)."""
    d = date.fromisoformat(iso)
    return f"{d.day} {_BULAN_SINGKAT[d.month - 1]} {d.year}"


def _fmt_tanggal_lengkap(iso):
    """'2026-12-02' -> 'Rab, 2 Des 2026'."""
    d = date.fromisoformat(iso)
    return (f"{WEEKDAY_LABELS[d.weekday()]}, "
            f"{_fmt_tanggal(iso)}")


def _terbitan_terakhir_ms(raw_dir, tanggal):
    """Epoch ms sampel non-null terakhir pada payload
    dailyHeartRate mentah paling baru untuk `tanggal` di raw
    store (bukti cakupan yang benar-benar diterbitkan Garmin),
    atau None bila bukti tidak tersimpan. Sumber yang sama
    dengan aturan kesegaran relatif T62 (D125-G)."""
    idx = Path(raw_dir) / "index.jsonl"
    if not idx.exists():
        return None
    kandidat = []
    try:
        for line in idx.read_text(encoding="utf-8").splitlines():
            try:
                e = json.loads(line)
            except Exception:
                continue
            if (e.get("endpoint")
                    == "/wellness-service/wellness/dailyHeartRate"
                    and (e.get("params") or {}).get("date") == tanggal
                    and e.get("file")):
                kandidat.append(e)
    except Exception:
        return None
    if not kandidat:
        return None
    kandidat.sort(key=lambda e: e.get("fetched_at") or "")
    berkas = Path(raw_dir) / kandidat[-1]["file"]
    try:
        payload = json.loads(berkas.read_text(encoding="utf-8"))
    except Exception:
        return None
    terbit = None
    for ts, val in payload.get("heartRateValues") or []:
        if val is not None:
            terbit = ts if terbit is None else max(terbit, ts)
    return terbit
