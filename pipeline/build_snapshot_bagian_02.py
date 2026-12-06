# Bagian 02 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.


def build_insights(days, cfg):
    """Blok `insights` (T05/T06, Step 0.6b): SELURUH angka Insight 14
    hari + teks footer grafik dihitung di sini dari baris `days`
    snapshot dan config (D1 + D5 v2); Space hanya merender.

    Aturan rata-rata (D33, Step 0.8 — menutup replikasi 0.6b): SETIAP
    metrik memakai penyebut = jumlah hari dengan nilai HADIR untuk
    metrik itu; hari null / BELUM_TERSINKRON dikeluarkan dari
    penyebut, TIDAK dihitung 0 (perilaku lama khusus steps — null
    dihitung 0 — ditutup di step ini). Jumlah hari valid per metrik
    diterbitkan sebagai `averagesN` dan disebut di footer terkait;
    bila n = 0 rata-rata = null. Pembulatan yang dipilih (konsisten
    di blok ini): steps = bulat (int); sleepHours/sleepScore/hrvMs/
    restingHr/stressAvg/bodyBatteryMax = 1 desimal; jam ekstrem
    tidur = 2 desimal. Label & zona stres dari config lewat
    config_store.stress_category dan label.stres.

    SI-17 (D140-G): hari BERJALAN (completeness.berjalan — hari
    kalender yang masih berjalan, datanya belum lengkap) dikeluarkan
    dari SELURUH agregat blok ini (rata-rata, penyebut, hitungan,
    zona, ekstrem); hari itu tetap tampil sebagai baris hari ini di
    blok lain dan tetap menjadi periodEnd jendela. Tanggal yang
    dikeluarkan diterbitkan di `hariDikecualikan`. Hari SEMENTARA
    yang sudah lengkap (finalitas belum FINAL tetapi hari kalender
    sudah lewat) TIDAK dikeluarkan — bukti angka acuan riset:
    rata-rata langkah 14 hari 4.297 -> 4.624 hanya dengan
    mengeluarkan hari berjalan (mengeluarkan 1-2 Des yang SEMENTARA
    tetapi lengkap memberi 4.272, salah).
    SI-20 (D140-G): `medians` diterbitkan sebagai pendamping
    `averages` — nilai tengah kanonis D75-G di samping rata-rata
    yang memang berlabel eksplisit "Rata-rata" di footer/teks blok
    ini (pola warisan monthlyAggregates)."""
    import config_store
    import statistics
    days = sorted(days, key=lambda d: d["date"])
    n = len(days)
    dikecualikan = [d["date"] for d in days
                    if (d.get("completeness") or {}).get("berjalan")]
    dinilai = [d for d in days
               if not (d.get("completeness") or {}).get("berjalan")]
    n_dinilai = len(dinilai)

    def present(key):
        return [d[key] for d in dinilai if d.get(key) is not None]

    def avg1(vals):
        return round(sum(vals) / len(vals), 1) if vals else None

    steps_vals = present("steps")
    steps_total = sum(steps_vals)
    sleep_vals = [d["sleepSeconds"] / 3600 for d in dinilai
                  if d.get("sleepSeconds") is not None]
    score_vals = present("sleepScore")
    hrv_vals = present("hrvLastNightAvg")
    rhr_vals = present("restingHeartRate")
    stress_vals = present("stressAvg")
    bb_vals = present("bodyBatteryMax")
    averagesN = {
        "steps": len(steps_vals),
        "sleepHours": len(sleep_vals),
        "sleepScore": len(score_vals),
        "hrvMs": len(hrv_vals),
        "restingHr": len(rhr_vals),
        "stressAvg": len(stress_vals),
        "bodyBatteryMax": len(bb_vals),
    }
    averages = {
        "steps": int(round(steps_total / len(steps_vals)))
                 if steps_vals else None,
        "sleepHours": avg1(sleep_vals),
        "sleepScore": avg1(score_vals),
        "hrvMs": avg1(hrv_vals),
        "restingHr": avg1(rhr_vals),
        "stressAvg": avg1(stress_vals),
        "bodyBatteryMax": avg1(bb_vals),
    }

    def med1(vals):
        return round(statistics.median(vals), 1) if vals else None

    # SI-20 (D140-G): nilai tengah kanonis di samping rata-rata.
    medians = {
        "steps": int(round(statistics.median(steps_vals)))
                 if steps_vals else None,
        "sleepHours": med1(sleep_vals),
        "sleepScore": med1(score_vals),
        "hrvMs": med1(hrv_vals),
        "restingHr": med1(rhr_vals),
        "stressAvg": med1(stress_vals),
        "bodyBatteryMax": med1(bb_vals),
    }
    counts = {
        "daysWithSteps": sum(1 for d in dinilai
                             if d.get("steps") is not None),
        "shortNights": sum(1 for d in dinilai
                           if d.get("sleepSeconds") is not None
                           and d["sleepSeconds"]
                           < SHORT_NIGHT_HOURS * 3600),
    }
    ranges = (cfg or {}).get("label", {}).get("stres", [])
    # D136-G: hitungan hari per zona memakai pemetaan label yang sama
    # dengan label rata-rata (config_store.stress_category, konvensi
    # batas-bawah-terbesar) — satu sumber klasifikasi; pada nilai
    # harian bilangan bulat hasilnya identik dengan cek rentang lama.
    zone_days = [{"label": r["label"], "count": 0} for r in ranges]
    _zona_idx = {r["label"]: i for i, r in enumerate(ranges)}
    for d in dinilai:
        if d.get("stressAvg") is not None:
            _lab = config_store.stress_category(d["stressAvg"], cfg)
            if _lab in _zona_idx:
                zone_days[_zona_idx[_lab]]["count"] += 1
    stress = {
        "avg": averages["stressAvg"],
        "label": config_store.stress_category(averages["stressAvg"], cfg),
        "zoneDays": zone_days,
    }

    def extreme(key, best=True):
        cand = [d for d in dinilai if d.get(key) is not None]
        if not cand:
            return None
        d = (max if best else min)(cand, key=lambda x: x[key])
        return {"date": d["date"], "value": d[key]}

    def extreme_sleep(best=True):
        cand = [d for d in dinilai if d.get("sleepSeconds") is not None]
        if not cand:
            return None
        d = (max if best else min)(cand, key=lambda x: x["sleepSeconds"])
        return {"date": d["date"],
                "hours": round(d["sleepSeconds"] / 3600, 2)}

    extremes = {
        "stepsBest": extreme("steps", True),
        "stepsWorst": extreme("steps", False),
        "sleepLongest": extreme_sleep(True),
        "sleepShortest": extreme_sleep(False),
    }
    top_zone = (max(zone_days, key=lambda z: z["count"])
                if zone_days else None)
    top_label = top_zone["label"] if top_zone else "—"
    top_count = top_zone["count"] if top_zone else 0
    # D33: footer yang menyebut rata-rata WAJIB menyebut n (jumlah
    # hari valid penyebut rata-rata itu) dalam format Indonesia.
    footers = {
        "steps": (f"Rata-rata {fmt_id_num(averages['steps'], 0)} langkah "
                  f"per hari dari {averagesN['steps']} hari dengan "
                  f"data · total {fmt_id_num(steps_total, 0)} "
                  f"dalam {n_dinilai} hari"),
        "sleep": (f"Rata-rata tidur {fmt_id_num(averages['sleepHours'])} "
                  f"jam dari {averagesN['sleepHours']} hari dengan "
                  f"data · skor {fmt_id_num(averages['sleepScore'])} "
                  f"· {counts['shortNights']} malam di bawah "
                  f"{SHORT_NIGHT_HOURS} jam"),
        "hrv": (f"Rata-rata HRV {fmt_id_num(averages['hrvMs'])} ms "
                f"dari {averagesN['hrvMs']} hari dengan data"),
        "stress": (f"Rata-rata stres {fmt_id_num(averages['stressAvg'])} "
                   f"({stress['label'] or '—'}) dari "
                   f"{averagesN['stressAvg']} hari dengan data "
                   f"· terbanyak zona {top_label} ({top_count} hari)"),
        "heartRate": (f"Resting HR rata-rata "
                      f"{fmt_id_num(averages['restingHr'])} bpm dari "
                      f"{averagesN['restingHr']} hari dengan data"),
        "bodyBattery": (f"Body Battery maks rata-rata "
                        f"{fmt_id_num(averages['bodyBatteryMax'])} dari "
                        f"{averagesN['bodyBatteryMax']} hari dengan "
                        f"data"),
    }
    texts = []
    if averages["steps"] is not None:
        texts.append(
            f"Rata-rata {fmt_id_num(averages['steps'], 0)} langkah per "
            f"hari dari {averagesN['steps']} hari dengan data langkah "
            f"dalam {n_dinilai} hari terakhir (total "
            f"{fmt_id_num(steps_total, 0)} langkah).")
    if averages["sleepHours"] is not None:
        texts.append(
            f"Tidur rata-rata {fmt_id_num(averages['sleepHours'])} jam "
            f"dengan skor {fmt_id_num(averages['sleepScore'])}; "
            f"{counts['shortNights']} malam di bawah "
            f"{SHORT_NIGHT_HOURS} jam.")
    if stress["avg"] is not None:
        texts.append(
            f"Stres rata-rata {fmt_id_num(stress['avg'])} "
            f"({stress['label'] or '—'}); zona terbanyak {top_label} pada "
            f"{top_count} hari.")
    if averages["hrvMs"] is not None:
        texts.append(f"HRV rata-rata {fmt_id_num(averages['hrvMs'])} ms.")
    if averages["restingHr"] is not None:
        texts.append(
            f"Resting HR rata-rata {fmt_id_num(averages['restingHr'])} bpm.")
    if extremes["stepsBest"] is not None:
        texts.append(
            f"Hari langkah terbaik: {extremes['stepsBest']['date']} "
            f"dengan {fmt_id_num(extremes['stepsBest']['value'], 0)} "
            f"langkah.")
    return {
        "periodStart": days[0]["date"] if days else None,
        "periodEnd": days[-1]["date"] if days else None,
        "days": n,
        "averages": averages,
        # SI-20 (D140-G): nilai tengah kanonis pendamping averages.
        "medians": medians,
        # SI-17 (D140-G): tanggal hari berjalan yang dikeluarkan
        # dari agregat (biasanya [] atau [hari ini]).
        "hariDikecualikan": dikecualikan,
        # D33 (Step 0.8): penyebut setiap rata-rata (hari valid).
        "averagesN": averagesN,
        "counts": counts,
        "stress": stress,
        "extremes": extremes,
        "footers": footers,
        "texts": texts,
    }


# ---------- Step 0.8: blok baselines dari derived_daily (D32) ----

def _r2(v):
    """Pembulatan terbit baseline: 2 desimal; None tetap None."""
    return round(v, 2) if v is not None else None


def build_baselines_block(target, day_dates, cfg=None):
    """Blok `baselines` (D32, Step 0.8; semantik D35, Step 0.9):
    dibaca dari tabel derived_daily yang dihitung
    baselines.compute_and_store pada fase sinkron — fungsi ini
    TIDAK menghitung statistik apa pun (D1). Bentuk: {target,
    metrik: {<metrik>: {...}}, harian: {<tanggal>: {<metrik>:
    {zScore, posisi, status, labelMakna, nadaWarna,
    posisiPersen}}}}. Angka baseline/sd/rentang/z/nilai dibulatkan
    2 desimal saat terbit.

    Step 0.9 (D35): setiap entri metrik/harian aktif juga membawa
    labelMakna + nadaWarna (dari z & polaritas config), posisiPersen
    (posisi nilai pada pita baseline ± sd robust), dan rentangTeks
    ramah baca — semuanya fungsi murni baselines.py atas angka
    tersimpan + config, bukan statistik baru. Status bukan aktif ->
    labelMakna/nadaWarna/posisi null (kontrak 0.8 dipertahankan);
    posisiPersen & rentangTeks null bila komponennya tidak ada.
    Khusus tidur pada blok metrik target: selisihTarget terhadap
    config pribadi.kebutuhanTidurJam. Metrik berstatus
    tidak_tersedia diterbitkan ringkas {status} saja.
    Mengembalikan None bila tabel derived_daily belum ada (DB lama
    sebelum Step 0.8)."""
    import sqlite3 as _sq
    import baselines as _bl
    dates = sorted(set(day_dates) | {target})
    if not dates:
        return None
    conn = buka_koneksi_baca_saja()
    saringan = None
    try:
        try:
            rows = conn.execute(
                "SELECT date, metric, baseline, sd_robust,"
                " rentang_bawah, rentang_atas, n_valid, nilai,"
                " z_score, posisi, status FROM derived_daily "
                # WP-6: baris materialisasi 'mat:*' adalah
                # internal derived_daily — tidak pernah menjadi
                # metrik baseline snapshot.
                "WHERE metric NOT LIKE 'mat:%' "
                f"AND date IN ({', '.join('?' * len(dates))})",
                dates).fetchall()
        except _sq.Error:
            return None
        # SI-23 (D140-G): ringkasan saringan jendela baseline
        # target agar margin sampel terlihat di blok. SI-18
        # (D142-G): kelolosan kini PER METRIK — hariLolos =
        # hitungan keluarga malam (FINAL + tidur utama tercatat
        # + tidak dikecualikan), perMetrik merinci tiap metrik
        # (stres tetap digerbang status siang). Gagal-lunak:
        # tabel konteks absen -> saringan None, blok tetap terbit.
        try:
            from datetime import date as _dt, timedelta as _td
            _bl_cfg0 = _bl._baseline_cfg(cfg)
            _jendela = int(_bl_cfg0["jendelaHari"])
            _t = _dt.fromisoformat(target)
            _awal = (_t - _td(days=_jendela)).isoformat()
            _siang = {r[0]: r[1] for r in conn.execute(
                "SELECT date, status_siang FROM completeness "
                "WHERE date < ? AND date >= ?", (target, _awal))}
            _final = {r[0]: r[1] for r in conn.execute(
                "SELECT date, status FROM date_finality")}
            try:
                _dikec = {r[0] for r in conn.execute(
                    "SELECT DISTINCT tanggal FROM life_events "
                    "WHERE kecualikan_baseline = 1")}
            except _sq.Error:
                _dikec = set()
            _malam = {r[0] for r in conn.execute(
                "SELECT date FROM daily WHERE sleep_seconds "
                "IS NOT NULL AND date < ? AND date >= ?",
                (target, _awal))}
            _hari = [(_t - _td(days=i)).isoformat()
                     for i in range(1, _jendela + 1)]
            _per_metrik = {
                m: sum(1 for d in _hari
                       if _bl.lolos_metrik(m, d, _siang, _final,
                                           _dikec, _malam))
                for m in _bl.METRICS}
            _lolos = _per_metrik.get("hrv", 0)
            saringan = {"jendelaHari": _jendela, "hariLolos": _lolos,
                        "hariTersaring": _jendela - _lolos,
                        "perMetrik": _per_metrik,
                        "aturan": "per metrik (SI-18): metrik malam "
                                  "wajib FINAL + tidur utama "
                                  "tercatat; stres wajib siang "
                                  "PENUH/STANDAR + FINAL"}
        except Exception:
            saringan = None
    finally:
        conn.close()
    by_date = {}
    for (d, metric, baseline, sd, rb, ra, n_valid, nilai, z,
         posisi, status) in rows:
        by_date.setdefault(d, {})[metric] = {
            "baseline": baseline, "sdRobust": sd, "rentangBawah": rb,
            "rentangAtas": ra, "n": n_valid, "nilai": nilai,
            "zScore": z, "posisi": posisi, "status": status}
    # Step 0.9 (D35): konteks semantik dari config — polaritas,
    # ambang & label makna per metrik, dan target tidur pribadi.
    bl_cfg = _bl._baseline_cfg(cfg)
    polaritas = bl_cfg.get("polaritas") or {}
    label_makna = bl_cfg.get("labelMakna") or {}
    ambang = bl_cfg.get("ambangMaknaZ")
    if not isinstance(ambang, (int, float)) or isinstance(ambang, bool):
        ambang = 1.0
    target_tidur = ((cfg or {}).get("pribadi") or {}).get(
        "kebutuhanTidurJam")

    def _semantik(metric, r):
        """(labelMakna, nadaWarna, skala) satu baris derived_daily;
        label/nada null dan skala semua-null bila status bukan
        aktif. Skala (D42, Step v1.0) dihitung dari baseline/sd
        baris itu sendiri."""
        if r["status"] != _bl.STATUS_AKTIF:
            return None, None, _bl.skala_fields(
                metric, None, None, None)
        lm, nw = _bl.makna_dari_z(
            r["zScore"], polaritas.get(metric, "netral"),
            label_makna.get(metric) or {}, ambang)
        skala = _bl.skala_fields(metric, r["nilai"], r["baseline"],
                                 r["sdRobust"])
        return lm, nw, skala

    metrik = {}
    for metric, (_col, satuan, _pembagi) in _bl.METRICS.items():
        r = (by_date.get(target) or {}).get(metric)
        if r is None:
            continue
        if r["status"] == _bl.STATUS_TIDAK_TERSEDIA:
            metrik[metric] = {"status": r["status"]}
            continue
        lm, nw, skala = _semantik(metric, r)
        entri = {
            "baseline": _r2(r["baseline"]),
            "sdRobust": _r2(r["sdRobust"]),
            "rentangNormal": [_r2(r["rentangBawah"]),
                               _r2(r["rentangAtas"])],
            "n": r["n"],
            "nilai": _r2(r["nilai"]),
            "zScore": _r2(r["zScore"]),
            "posisi": (r["posisi"] if r["status"] == _bl.STATUS_AKTIF
                       else None),
            "status": r["status"],
            "satuan": satuan,
            "labelMakna": lm,
            "nadaWarna": nw,
            "posisiPersen": skala["posisiPersen"],
            "rentangTeks": _bl.rentang_teks(
                metric, r["rentangBawah"], r["rentangAtas"]),
            # Step v1.0 (D42): skala batang rentang
            # <BaselineRangeBar />.
            "scaleMin": skala["scaleMin"],
            "scaleMax": skala["scaleMax"],
            "scaleMinTeks": skala["scaleMinTeks"],
            "scaleMaxTeks": skala["scaleMaxTeks"],
            "bandStartPct": skala["bandStartPct"],
            "bandEndPct": skala["bandEndPct"],
            "medianPct": skala["medianPct"],
        }
        if metric == "tidur":
            entri["selisihTarget"] = _bl.selisih_target_tidur(
                r["nilai"], target_tidur)
        metrik[metric] = entri
    harian = {}
    for d in day_dates:
        per = by_date.get(d) or {}
        if not per:
            continue
        entri_harian = {}
        for metric, r in per.items():
            lm, nw, skala = _semantik(metric, r)
            entri_harian[metric] = {
                "zScore": _r2(r["zScore"]),
                "posisi": (r["posisi"]
                           if r["status"] == _bl.STATUS_AKTIF
                           else None),
                "status": r["status"],
                "labelMakna": lm,
                "nadaWarna": nw,
                "posisiPersen": skala["posisiPersen"],
                "scaleMin": skala["scaleMin"],
                "scaleMax": skala["scaleMax"],
                "scaleMinTeks": skala["scaleMinTeks"],
                "scaleMaxTeks": skala["scaleMaxTeks"],
                "bandStartPct": skala["bandStartPct"],
                "bandEndPct": skala["bandEndPct"],
                "medianPct": skala["medianPct"]}
        harian[d] = entri_harian
    return {"target": target, "metrik": metrik, "harian": harian,
            # SI-23 (D140-G): margin sampel jendela baseline.
            "saringan": saringan,
            # Gelombang 4 (D83-G; audit A-31): rentang di blok ini
            # adalah rentang PERSONAL hasil hitungan pipeline dari
            # kebiasaanmu — berbeda asal dari rentang Garmin di
            # atAGlance.hrvStatus.
            "sumberRentang": "Rentang personal dari kebiasaanmu"}


# ---------- Step 0.9: blok lifeEvents dari history.db (D36) ----

def build_life_events_block(target, cfg=None):
    """Blok `lifeEvents` (D36, Step 0.9): dibaca dari tabel
    life_events di history.db — fungsi ini tidak menulis apa pun.

    Bentuk: {events: [entri 30 hari kalender terakhir sampai
    tanggal target, inklusif], tanggalDikecualikan: [tanggal unik
    terurut ber-flag kecualikan_baseline di dalam jendela baseline
    target (jendelaHari hari sebelum target, dari config)]}.
    Tabel belum ada (DB lama) -> blok kosong, bukan error."""
    import sqlite3 as _sq
    from datetime import date as _date
    tgt = _date.fromisoformat(target)
    dari_events = (tgt - timedelta(days=29)).isoformat()
    import baselines as _bl
    jendela = int(_bl._baseline_cfg(cfg)["jendelaHari"])
    dari_baseline = (tgt - timedelta(days=jendela)).isoformat()
    events, dikecualikan = [], []
    conn = buka_koneksi_baca_saja()
    conn.row_factory = _sq.Row
    try:
        try:
            # SI-72 (D167-G): migrasi kolom logger kini dijamin
            # persiapan_tulis_sebelum_rakit (WP-3) — fungsi ini
            # murni membaca (koneksi baca-saja).
            import life_events as _lev
            rows = conn.execute(
                "SELECT id, tanggal, tipe_event, label, nilai_angka,"
                " catatan, kecualikan_baseline, sumber, jam_mulai,"
                " jam_selesai, status_konfirmasi, asal_pemicu,"
                " created_at FROM"
                " life_events WHERE tanggal >= ? AND tanggal <= ?"
                " ORDER BY tanggal, id",
                (dari_events, target)).fetchall()
            events = [{
                "id": r["id"], "tanggal": r["tanggal"],
                "tipe": r["tipe_event"], "label": r["label"],
                "nilaiAngka": r["nilai_angka"],
                "catatan": r["catatan"],
                "kecualikanBaseline": bool(r["kecualikan_baseline"]),
                "sumber": r["sumber"],
                "jamMulai": r["jam_mulai"],
                "jamSelesai": r["jam_selesai"],
                "durasiMenit": _lev.hitung_durasi_menit(
                    r["jam_mulai"], r["jam_selesai"]),
                "statusKonfirmasi": r["status_konfirmasi"],
                "asalPemicu": r["asal_pemicu"],
                "dibuatPada": r["created_at"]} for r in rows]
            dikecualikan = [r[0] for r in conn.execute(
                "SELECT DISTINCT tanggal FROM life_events"
                " WHERE kecualikan_baseline = 1 AND tanggal >= ?"
                " AND tanggal < ? ORDER BY tanggal",
                (dari_baseline, target))]
        except _sq.Error:
            events, dikecualikan = [], []
    finally:
        conn.close()
    return {"events": events, "tanggalDikecualikan": dikecualikan}


# ---------- Step 0.10: healthRecords, monthlyAggregates Lapis 1,
# aiGuardrails (D47/D48) ----------

def build_health_records_block(conn=None):
    """Blok `healthRecords` (D47, Step 0.10): rekam medis MCU/lab
    dari tabel health_records (ditulis HANYA lewat CLI
    health_records.py) — {records: [terbaru dulu, maks 200,
    camelCase], ringkasanLuarRujukan: [{parameter, tanggal,
    nilaiAngka, satuan, flag} untuk flag != normal]}. Tabel
    kosong -> blok tetap terbit dengan daftar kosong. `conn`
    opsional (tes T34/T37 memakai koneksi fixture)."""
    import health_records as _hr
    own = conn is None
    if own:
        conn = buka_koneksi_baca_saja()
    try:
        rows = _hr.daftar(conn, maks=200)
        ring = _hr.ringkasan(conn)
    finally:
        if own:
            conn.close()
    records = [{
        "id": r["id"], "tanggal": r["tanggal"],
        "kategori": r["kategori"], "parameter": r["parameter"],
        "nilaiAngka": r["nilai_angka"],
        "nilaiTeks": r["nilai_teks"], "satuan": r["satuan"],
        "rujukanMin": r["rujukan_min"],
        "rujukanMaks": r["rujukan_maks"], "flag": r["flag"],
        "catatan": r["catatan"], "sumber": r["sumber"],
        "createdAt": r["created_at"]} for r in rows]
    return {"records": records,
            "ringkasanLuarRujukan": ring["luarRujukan"]}
