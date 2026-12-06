# Bagian 03 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _median_rentang(vals):
    """(median 1 desimal, [min, maks] 1 desimal) atau
    (None, None) untuk daftar kosong."""
    import statistics
    if not vals:
        return None, None
    return (round(statistics.median(vals), 1),
            [round(min(vals), 1), round(max(vals), 1)])


def _ekstrem_tanggal(pasangan):
    """(tanggal_min, tanggal_maks) dari daftar (nilai, tanggal)
    yang SUDAH terurut tanggal menaik; seri -> tanggal paling
    awal menang (perbandingan ketat). Daftar kosong ->
    (None, None). Patch v0.10.2 (D52)."""
    tmin = tmax = vmin = vmax = None
    for v, d in pasangan:
        if vmin is None or v < vmin:
            vmin, tmin = v, d
        if vmax is None or v > vmax:
            vmax, tmax = v, d
    return tmin, tmax


def build_monthly_aggregates_block(cfg=None):
    """Blok top-level `monthlyAggregates` (D47 Lapis 1, Step
    0.10): agregat median/rentang per bulan kalender dari
    history.db agar konteks dasar AI tetap ringkas walau data
    tumbuh bertahun-tahun. BEDA dari monthlyAggregates rata-rata
    di layers/pipelineTests (konsumen R03 — tidak diubah).

    Per bulan: {month, daysValid, hrvMedian, hrvRange,
    rhrMedian, rhrRange, sleepMedian (jam), sleepRange,
    stressMedian, stressRange, respirasiTidurMedian,
    totalJarakLariKm (kategori lari_jalan + trail_running dari
    config), frekuensiOlahraga, jumlahEventJurnal}.

    Gelombang 4 (D82-G; keputusan user 1, audit A-27/A-28): blok
    ini adalah ringkasan bulanan KANONIS (nilai tengah/median)
    untuk semua konsumen termasuk AI; ditambah stepsMedian/
    stepsRange/stepsMinDate/stepsMaxDate, sleepScoreMedian, dan
    nValidMetrik (jumlah hari valid per metrik, audit A-34).

    Patch v0.10.2 (D52): ditambah tanggal ekstrem per metrik
    (hrvMinDate/hrvMaxDate, rhrMinDate/rhrMaxDate,
    sleepMinDate/sleepMaxDate, stressMinDate/stressMaxDate —
    tanggal nilai min/maks pada Range yang sama; seri ->
    tanggal paling awal; tanpa data -> null) dan
    sleepScoreRange [min, maks] + sleepScoreMinDate/
    sleepScoreMaxDate dari skor tidur harian. Field lama
    tidak berubah."""
    import sqlite3 as _sq
    run_types = set()
    for kat in ((cfg or {}).get("olahraga") or {}).get(
            "kategori") or []:
        if isinstance(kat, dict) and kat.get("id") in (
                "lari_jalan", "trail_running"):
            run_types.update(kat.get("types") or [])
    if not run_types:
        run_types = {"running", "trail_running"}
    conn = buka_koneksi_baca_saja()
    conn.row_factory = _sq.Row
    try:
        months = [r[0] for r in conn.execute(
            "SELECT DISTINCT substr(date, 1, 7) AS m FROM daily"
            " ORDER BY m")]
        out = []
        for m in months:
            rows = conn.execute(
                "SELECT date, hrv_last_night, resting_hr,"
                " sleep_seconds, sleep_score, stress_avg,"
                " respirasi_tidur, steps FROM daily"
                " WHERE substr(date, 1, 7) = ? ORDER BY date",
                (m,)).fetchall()
            hrv_m, hrv_r = _median_rentang(
                [r["hrv_last_night"] for r in rows
                 if r["hrv_last_night"] is not None])
            rhr_m, rhr_r = _median_rentang(
                [r["resting_hr"] for r in rows
                 if r["resting_hr"] is not None])
            slp_m, slp_r = _median_rentang(
                [r["sleep_seconds"] / 3600.0 for r in rows
                 if r["sleep_seconds"] is not None])
            sts_m, sts_r = _median_rentang(
                [r["stress_avg"] for r in rows
                 if r["stress_avg"] is not None])
            rsp_m, _ = _median_rentang(
                [r["respirasi_tidur"] for r in rows
                 if r["respirasi_tidur"] is not None])
            # Gelombang 4 (D82-G; keputusan user 1 + audit A-34):
            # langkah masuk blok kanonis + jumlah hari valid per
            # metrik, agar "daysValid" tidak dibaca sebagai jumlah
            # pengamatan setiap metrik.
            stp_m, stp_r = _median_rentang(
                [r["steps"] for r in rows
                 if r["steps"] is not None])
            n_valid = {
                "hrv": sum(1 for r in rows
                           if r["hrv_last_night"] is not None),
                "rhr": sum(1 for r in rows
                           if r["resting_hr"] is not None),
                "tidur": sum(1 for r in rows
                             if r["sleep_seconds"] is not None),
                "stres": sum(1 for r in rows
                             if r["stress_avg"] is not None),
                "respirasiTidur": sum(
                    1 for r in rows
                    if r["respirasi_tidur"] is not None),
                "langkah": sum(1 for r in rows
                               if r["steps"] is not None),
                "skorTidur": sum(1 for r in rows
                                 if r["sleep_score"] is not None)}
            # Patch v0.10.2 (D52): tanggal ekstrem dari seri
            # (nilai, tanggal) yang sama dengan median/rentang.
            hrv_min_d, hrv_max_d = _ekstrem_tanggal(
                [(r["hrv_last_night"], r["date"]) for r in rows
                 if r["hrv_last_night"] is not None])
            rhr_min_d, rhr_max_d = _ekstrem_tanggal(
                [(r["resting_hr"], r["date"]) for r in rows
                 if r["resting_hr"] is not None])
            slp_min_d, slp_max_d = _ekstrem_tanggal(
                [(r["sleep_seconds"] / 3600.0, r["date"])
                 for r in rows if r["sleep_seconds"] is not None])
            sts_min_d, sts_max_d = _ekstrem_tanggal(
                [(r["stress_avg"], r["date"]) for r in rows
                 if r["stress_avg"] is not None])
            skor_vals = [r["sleep_score"] for r in rows
                         if r["sleep_score"] is not None]
            skor_range = ([min(skor_vals), max(skor_vals)]
                          if skor_vals else None)
            # Gelombang 4 (D82-G; audit A-37): nilai tengah skor
            # tidur diterbitkan agar ringkasan tidak hanya membaca
            # rata-rata warisan untuk skor yang miring sebarannya.
            skor_median, _skor_mr = _median_rentang(skor_vals)
            stp_min_d, stp_max_d = _ekstrem_tanggal(
                [(r["steps"], r["date"]) for r in rows
                 if r["steps"] is not None])
            skor_min_d, skor_max_d = _ekstrem_tanggal(
                [(r["sleep_score"], r["date"]) for r in rows
                 if r["sleep_score"] is not None])
            acts = conn.execute(
                "SELECT type, distance_meters FROM activities"
                " WHERE substr(start_local, 1, 7) = ?"
                " AND COALESCE(deleted_in_garmin, 0) = 0",
                (m,)).fetchall()
            jarak = sum((r["distance_meters"] or 0)
                        for r in acts if r["type"] in run_types)
            try:
                n_events = conn.execute(
                    "SELECT COUNT(*) FROM life_events"
                    " WHERE substr(tanggal, 1, 7) = ?",
                    (m,)).fetchone()[0]
            except _sq.Error:
                n_events = 0
            out.append({
                "month": m, "daysValid": len(rows),
                "hrvMedian": hrv_m, "hrvRange": hrv_r,
                "hrvMinDate": hrv_min_d, "hrvMaxDate": hrv_max_d,
                "rhrMedian": rhr_m, "rhrRange": rhr_r,
                "rhrMinDate": rhr_min_d, "rhrMaxDate": rhr_max_d,
                "sleepMedian": slp_m, "sleepRange": slp_r,
                "sleepMinDate": slp_min_d,
                "sleepMaxDate": slp_max_d,
                "sleepScoreRange": skor_range,
                "sleepScoreMinDate": skor_min_d,
                "sleepScoreMaxDate": skor_max_d,
                "stressMedian": sts_m, "stressRange": sts_r,
                "stressMinDate": sts_min_d,
                "stressMaxDate": sts_max_d,
                "respirasiTidurMedian": rsp_m,
                "stepsMedian": stp_m, "stepsRange": stp_r,
                "stepsMinDate": stp_min_d,
                "stepsMaxDate": stp_max_d,
                "sleepScoreMedian": skor_median,
                "nValidMetrik": n_valid,
                "totalJarakLariKm": round(jarak / 1000.0, 2),
                "frekuensiOlahraga": len(acts),
                "jumlahEventJurnal": n_events})
        return out
    finally:
        conn.close()


# ---------- Patch v0.10.2 (D52): indeks harian padat ----------

DAILY_HISTORY_HEADER = (
    "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT")


def _fmt_kompak(v):
    """Angka untuk format mesin padat: bulat -> integer,
    selain itu 1 desimal dengan TITIK (bukan koma Indonesia);
    None -> '-'."""
    if v is None:
        return "-"
    f = float(v)
    if f == int(f):
        return str(int(f))
    return f"{f:.1f}"


def build_daily_history_compact_block(cfg=None):
    """Blok top-level `dailyHistoryCompact` (D52, Patch
    v0.10.2): indeks harian padat pipe-delimited dari
    history.db — header persis DAILY_HISTORY_HEADER, satu
    baris per tanggal di tabel daily, kronologis menaik,
    maksimum 365 tanggal terakhir.

    Kolom: TANGGAL ISO; HRV; RHR; TIDUR_JAM (1 desimal,
    titik); SKOR_TIDUR; STRES; OLAHRAGA = ringkasan per
    cabang (label kategori config via kategori_for) "Nama
    MMm" digabung "; ", urut total menit terbesar dulu,
    total menit per cabang dibulatkan ke menit terdekat;
    EVENT = tipe life_events hari itu digabung "," urut
    created_at. Nilai yang tidak ada = "-". Dirancang tetap
    < 25 KB pada 365 hari (~45–60 byte/baris)."""
    import sqlite3 as _sq
    conn = buka_koneksi_baca_saja()
    conn.row_factory = _sq.Row
    try:
        rows = conn.execute(
            "SELECT date, hrv_last_night, resting_hr,"
            " sleep_seconds, sleep_score, stress_avg FROM daily"
            " ORDER BY date").fetchall()
        rows = rows[-365:]
        # Olahraga per (tanggal, label cabang): total detik.
        per_hari = {}
        for r in conn.execute(
                "SELECT substr(start_local, 1, 10) AS d, type,"
                " duration_seconds FROM activities"
                " WHERE COALESCE(deleted_in_garmin, 0) = 0"):
            _kid, label, _t = kategori_for(r["type"], cfg)
            key = (r["d"], label)
            per_hari[key] = per_hari.get(key, 0.0) \
                + (r["duration_seconds"] or 0)
        olahraga = {}
        for (d, label), detik in per_hari.items():
            olahraga.setdefault(d, []).append(
                (label, int(round(detik / 60.0))))
        for d in olahraga:
            olahraga[d].sort(key=lambda x: (-x[1], x[0]))
        # Event jurnal per tanggal.
        events = {}
        try:
            for r in conn.execute(
                    "SELECT tanggal, tipe_event FROM life_events"
                    " ORDER BY tanggal, created_at, id"):
                events.setdefault(r["tanggal"], []).append(
                    r["tipe_event"])
        except _sq.Error:
            events = {}
        lines = [DAILY_HISTORY_HEADER]
        for r in rows:
            d = r["date"]
            tidur = ("-" if r["sleep_seconds"] is None
                     else f"{r['sleep_seconds'] / 3600.0:.1f}")
            olah = "; ".join(
                f"{label} {mnt}m"
                for label, mnt in olahraga.get(d, [])) or "-"
            ev = ",".join(events.get(d, [])) or "-"
            lines.append("|".join([
                d, _fmt_kompak(r["hrv_last_night"]),
                _fmt_kompak(r["resting_hr"]), tidur,
                _fmt_kompak(r["sleep_score"]),
                _fmt_kompak(r["stress_avg"]), olah, ev]))
        return "\n".join(lines)
    finally:
        conn.close()


def build_ai_guardrails_block(target, conn=None):
    """Blok `aiGuardrails` (D48, Step 0.10) dari ai_guardrails.py
    atas history.db: aturan kecukupan sampel, tanggal sakit
    yang dikecualikan, catatan perancu 90 hari, dan keadaan
    health_records untuk pagar anti-halusinasi. `conn` opsional
    (tes memakai koneksi fixture)."""
    import ai_guardrails as _ag
    own = conn is None
    if own:
        conn = buka_koneksi_baca_saja()
    try:
        return _ag.bangun_blok(conn, target)
    finally:
        if own:
            conn.close()


# ---------- Step 0.7: kategori olahraga (D28), outlier HR (D29),
# pembulatan seri/rute & kamus endpoints (D31) ----------

def kategori_for(type_key, cfg):
    """Petakan typeKey aktivitas -> (id, label, tampilan) dari config
    olahraga.kategori (D28). Entri yang daftar types-nya memuat
    type_key menang; selain itu fallback entri 'lainnya' (atau nilai
    bawaan keras terakhir bila config rusak total)."""
    kats = ((cfg or {}).get("olahraga") or {}).get("kategori") or []
    fallback = None
    for k in kats:
        if k.get("id") == "lainnya":
            fallback = k
        if type_key and type_key in (k.get("types") or []):
            return (k.get("id"), k.get("label"),
                    list(k.get("tampilan") or []))
    if fallback is not None:
        return (fallback.get("id"), fallback.get("label"),
                list(fallback.get("tampilan") or []))
    return ("lainnya", "Aktivitas Lainnya", [])


def hr_outlier_flag(peak, batas):
    """D29: True bila puncak HR melewati ambang config secara KETAT
    (> batas). batas None = deteksi nonaktif; peak None = tidak
    ditandai. Nilai persis == batas TIDAK ditandai."""
    return bool(batas is not None and peak is not None and peak > batas)


_SERIES_ROUND = {"hr": 0, "cadence": 0, "power": 0,
                 "speed": 2, "elev": 1, "dist": 2}


def _round_val(v, nd):
    if v is None or isinstance(v, bool) \
            or not isinstance(v, (int, float)):
        return v
    if nd == 0:
        return int(round(v))
    return round(v, nd)


def round_activity_details(details):
    """D31: bulatkan float pada struktur series & route SAJA di dalam
    activityDetails (nama field menentukan presisi): hr/cadence/power
    -> int; speed -> 2 desimal; elev -> 1 desimal; dist kumulatif ->
    2 desimal; koordinat route (points + min/max lat/lon) -> 5
    desimal. Field ringkasan, splits, dan timestamp TIDAK disentuh."""
    for det in (details or {}).values():
        if not isinstance(det, dict):
            continue
        for pt in det.get("series") or []:
            if not isinstance(pt, dict):
                continue
            for k, nd in _SERIES_ROUND.items():
                if k in pt:
                    pt[k] = _round_val(pt[k], nd)
        route = det.get("route")
        if isinstance(route, dict):
            for k in ("minLat", "maxLat", "minLon", "maxLon"):
                if k in route:
                    route[k] = _round_val(route[k], 5)
            pts = route.get("points")
            if isinstance(pts, list):
                route["points"] = [
                    [_round_val(p[0], 5), _round_val(p[1], 5)]
                    if isinstance(p, (list, tuple)) and len(p) >= 2
                    else p
                    for p in pts]


def _unknown_activity_types(cfg):
    """Pindai SELURUH tabel activities history.db: typeKey yang tidak
    ada di daftar types config mana pun -> [{type, count}] terurut
    (log pasif INFO D28 — tidak pernah memblokir)."""
    known = set()
    for k in ((cfg or {}).get("olahraga") or {}).get("kategori") or []:
        known.update(k.get("types") or [])
    rows = []
    try:
        import sqlite3 as _sq3
        _c = buka_koneksi_baca_saja()
        try:
            rows = _c.execute(
                "SELECT type, COUNT(*) FROM activities "
                "WHERE type IS NOT NULL GROUP BY type").fetchall()
        finally:
            _c.close()
    except Exception:
        rows = []
    unknown = [{"type": t, "count": c} for t, c in rows
               if t not in known]
    unknown.sort(key=lambda x: x["type"])
    return unknown


def enrich_snapshot_olahraga(snap, cfg):
    """Step 0.7: lengkapi snapshot dengan (a) kategori + tampilan per
    aktivitas & detail dari config (D28), (b) flag outlier HR pada
    aktivitas, detail, dan hari (D29; sumber puncak aktivitas =
    maxHeartRate payload, sumber puncak harian = days.maxHeartRate
    dari dailysummaries heartRate.maxValue yang tersimpan sebagai
    daily.max_hr), (c) blok olahragaInfo.unknownTypes dari seluruh
    history.db, (d) pembulatan seri/route activityDetails (D31)."""
    batas = ((cfg or {}).get("pribadi") or {}).get("hrOutlierBatas")

    def _enrich_act(a):
        kid, klabel, tampilan = kategori_for(a.get("type"), cfg)
        a["kategori"] = kid
        a["kategoriLabel"] = klabel
        a["tampilan"] = tampilan
        peak = a.get("maxHeartRate")
        flagged = hr_outlier_flag(peak, batas)
        a["hrOutlier"] = flagged
        a["hrOutlierPeak"] = peak if flagged else None

    for a in snap.get("activities") or []:
        if isinstance(a, dict):
            _enrich_act(a)
    for det in (snap.get("activityDetails") or {}).values():
        if isinstance(det, dict) and "error" not in det:
            _enrich_act(det)
    for d in snap.get("days") or []:
        if isinstance(d, dict):
            d["hrOutlier"] = hr_outlier_flag(d.get("maxHeartRate"),
                                             batas)
    snap["olahragaInfo"] = {
        "unknownTypes": _unknown_activity_types(cfg)}
    round_activity_details(snap.get("activityDetails") or {})


def eksternalisasi_seri(snap):
    """SI-30 (D142-G): pindahkan seri penuh activityDetails ke
    berkas per-aktivitas di folder seri_aktivitas/ di samping
    OUT; snapshot hanya membawa seriesRef {berkas, nTitik, byte,
    sha256}. Dipanggil PALING AKHIR sebelum OUT ditulis — semua
    blok konsumen seri (analisis pasca-olahraga dst.) sudah
    selesai membaca seri tertanam. Vonis kompresi SI-30:
    jalur sajian snapshot adalah JSON polos ujung-ke-ujung
    (kontrak skema mewajibkan objek JSON; saveSnapshotByRef
    menyimpan payload JSON) — tidak ada dukungan muatan
    terkompresi yang terbukti, jadi jalan berkas per-aktivitas
    yang berlaku. Kontrak "dimuat saat detail dibuka" dicatat
    di seriesRef + seriAktivitasInfo untuk tahap Space.
    Resolusi seri TIDAK diturunkan. Mengembalikan ringkasan
    atau None bila tidak ada seri."""
    import hashlib as _hl2
    dets = snap.get("activityDetails") or {}
    folder = OUT.parent / "seri_aktivitas"
    jumlah = 0
    total_seri = 0
    for aid, det in dets.items():
        if not isinstance(det, dict) or "error" in det:
            continue
        pts = det.get("series")
        if not isinstance(pts, list) or not pts:
            continue
        isi = json.dumps({"activityId": str(aid), "series": pts},
                         ensure_ascii=False, separators=(",", ":"))
        data = isi.encode("utf-8")
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{aid}.json").write_bytes(data)
        det["series"] = None
        det["seriesRef"] = {
            "berkas": f"seri_aktivitas/{aid}.json",
            "nTitik": len(pts),
            "byte": len(data),
            "sha256": _hl2.sha256(data).hexdigest(),
            "kontrak": "seri penuh di berkas pendamping; dimuat "
                       "saat detail aktivitas dibuka (tahap "
                       "Space)"}
        jumlah += 1
        total_seri += len(data)
    if jumlah:
        snap["seriAktivitasInfo"] = {
            "folder": "seri_aktivitas",
            "jumlahBerkas": jumlah,
            "totalByteSeri": total_seri,
            "kontrak": "activityDetails.series tidak lagi "
                       "tertanam di snapshot; setiap detail "
                       "membawa seriesRef ke berkas "
                       "per-aktivitas yang dimuat saat detail "
                       "dibuka (SI-30, D142-G)"}
        return {"jumlahBerkas": jumlah,
                "totalByteSeri": total_seri}
    return None


def apply_endpoint_dictionary(data):
    """D31: ganti daftar 'endpoints' (list[str]) pada kedua salinan
    syncLog snapshot menjadi 'endpointIdx' (list[int]) yang merujuk
    kamus unik top-level 'syncLogEndpoints'. Urutan kamus = urutan
    kemunculan pertama, memindai syncLog top-level lebih dulu lalu
    pipelineTests.syncLog — kedua salinan berbagi kamus yang sama.
    Idempoten: entri yang sudah berbentuk endpointIdx dilewati, dan
    kamus yang sudah ada di data dipakai sebagai biji (seed) agar
    indeks lama tetap menunjuk string yang sama."""
    existing = data.get("syncLogEndpoints")
    uniq = list(existing) if isinstance(existing, list) \
        and all(isinstance(x, str) for x in existing) else []
    index = {s: i for i, s in enumerate(uniq)}

    def _conv(entries):
        for e in entries or []:
            if not isinstance(e, dict):
                continue
            eps = e.get("endpoints")
            if not isinstance(eps, list):
                continue
            idxs = []
            for s in eps:
                if s not in index:
                    index[s] = len(uniq)
                    uniq.append(s)
                idxs.append(index[s])
            e["endpointIdx"] = idxs
            del e["endpoints"]

    _conv(data.get("syncLog"))
    pt = data.get("pipelineTests")
    if isinstance(pt, dict):
        _conv(pt.get("syncLog"))
    if uniq or isinstance(data.get("syncLog"), list) \
            or (isinstance(pt, dict)
                and isinstance(pt.get("syncLog"), list)):
        data["syncLogEndpoints"] = uniq
    return data


_BANTUAN_TIDAK_TERIKAT = object()
