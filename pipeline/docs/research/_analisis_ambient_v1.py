#!/usr/bin/env python3
"""Analisis Fase A — audit Ambient Strain v1 (D40/D46).

Read-only total: DB dibuka mode=ro, payload raw dibaca dari
raw/index.jsonl + raw/files. Tidak menulis ke DB/snapshot.
Semua angka laporan RISET_AMBIENT_STRAIN berasal dari skrip ini.

Jalankan: python3 docs/research/_analisis_ambient_v1.py
Keluaran: docs/research/_hasil_analisis_ambient.json + ringkasan stdout.
"""
import collections
import json
import statistics
import sqlite3
import sys
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import ambient_strain as amb  # noqa: E402  (fungsi murni v1 dipakai ulang)

JKT = ZoneInfo("Asia/Jakarta")
OUT = Path(__file__).parent / "_hasil_analisis_ambient.json"
BLOCKS = amb.BLOCKS
TOL = amb.TOLERANSI_PAKAI


def load_raw_latest(endpoint_sub):
    """Payload terakhir (fetched_at terbesar) per tanggal data."""
    idx = [json.loads(l) for l in open(ROOT / "raw" / "index.jsonl")
           if l.strip()]
    best = {}
    for r in idx:
        if endpoint_sub not in r["endpoint"]:
            continue
        d = (r.get("params") or {}).get("date") or r.get("data_start")
        if not d:
            continue
        if d not in best or r["fetched_at"] > best[d][0]:
            best[d] = (r["fetched_at"], r["file"])
    out = {}
    for d, (_, f) in best.items():
        try:
            out[d] = json.load(open(ROOT / "raw" / f))
        except Exception:
            pass
    return out


def hr_entries(payload):
    """(valid [(dt,bpm)], null [dt]) dari payload dailyHeartRate."""
    valid, nulls = [], []
    for pair in (payload or {}).get("heartRateValues") or []:
        if not (isinstance(pair, (list, tuple)) and len(pair) >= 2):
            continue
        t = datetime.fromtimestamp(pair[0] / 1000, JKT)
        if pair[1] is not None and pair[1] > 0:
            valid.append((t, int(pair[1])))
        else:
            nulls.append(t)
    return sorted(valid), sorted(nulls)


def gaps_of(valid, nulls, win_start, win_end):
    """Celah tanpa sampel valid >= 30 mnt di dalam jendela.
    Sampel null dihitung memutus celah (jam menyala, tak terukur)."""
    pts = sorted([t for t, _ in valid] + list(nulls))
    pts = [t for t in pts if win_start - timedelta(minutes=2)
           <= t <= win_end + timedelta(minutes=2)]
    bounds = [win_start] + pts + [win_end]
    out = []
    for a, b in zip(bounds, bounds[1:]):
        dur = (b - a).total_seconds() / 60
        if dur >= 30:
            out.append((a, b, dur))
    return out


def main():
    conn = sqlite3.connect(f"file:{ROOT / 'history.db'}?mode=ro",
                           uri=True)
    conn.row_factory = sqlite3.Row
    daily = {r["date"]: dict(r) for r in conn.execute(
        "SELECT * FROM daily ORDER BY date")}
    comp = {r["date"]: dict(r) for r in conn.execute(
        "SELECT * FROM completeness")}
    bb = collections.defaultdict(list)
    for r in conn.execute(
            "SELECT date, epoch_ms, level FROM bb_series ORDER BY epoch_ms"):
        bb[r["date"]].append(
            (datetime.fromtimestamp(r["epoch_ms"] / 1000, JKT), r["level"]))
    acts = collections.defaultdict(list)
    for r in conn.execute(
            "SELECT name, start_local, duration_seconds, avg_hr "
            "FROM activities WHERE COALESCE(deleted_in_garmin,0)=0"):
        if r["start_local"]:
            acts[r["start_local"][:10]].append(
                (r["name"], r["start_local"], r["duration_seconds"]))
    conn.close()

    hr_raw = load_raw_latest("dailyHeartRate")
    us_raw = load_raw_latest("usersummary/daily")
    dates = sorted(daily)
    print(f"hari daily={len(dates)} payloadHR={len(hr_raw)} "
          f"payloadUS={len(us_raw)}")

    res = {"per_hari": {}, "agregat": {}}
    v1_status = collections.Counter()
    v1_per_blok = collections.defaultdict(collections.Counter)
    driver = collections.Counter()
    delta_hr_all, delta_bb_none = [], 0
    delta_bb_per_blok = collections.defaultdict(list)
    sampel_per_blok_terevaluasi = []
    gap_by_hour = collections.Counter()
    gap_band = collections.Counter()
    last_sample_times = []
    malam_gap_share, siang_gap_share = [], []

    for d in dates:
        dd = datetime.fromisoformat(d).date()
        payload = hr_raw.get(d)
        valid, nulls = hr_entries(payload) if payload else ([], [])
        day_hr = valid
        ranges = amb._exclusion_ranges(acts.get(d, [])).get(d, [])
        kurva = amb._kurva_bb(bb.get(d, []), ranges,
                              daily[d].get("bb_max"), daily[d].get("bb_min"))
        rhr = daily[d].get("resting_hr")
        win_s = datetime.combine(dd, time(6, 0), JKT)
        win_e = datetime.combine(dd, time(22, 30), JKT)
        gps = gaps_of(valid, nulls, win_s, win_e) if payload else []
        gap_min_total = sum(g[2] for g in gps)
        # menit celah per pita jam
        band_min = collections.Counter()
        for a, b, _ in gps:
            t = a
            while t < b:
                nxt = min(b, (t + timedelta(hours=1)).replace(minute=0,
                                                              second=0))
                mins = (nxt - t).total_seconds() / 60
                gap_by_hour[t.hour] += mins
                for blk in BLOCKS:
                    bs = datetime.combine(dd, blk["start"], JKT)
                    be = datetime.combine(dd, blk["end"], JKT)
                    if bs <= t < be:
                        band_min[blk["id"]] += mins
                t = nxt
        day_rec = {
            "sampel_valid": len(valid), "sampel_null": len(nulls),
            "celah_ge30_menit": round(gap_min_total),
            "celah_per_blok": dict(band_min),
            "aktivitas_menit": round(sum(
                (a[2] or 0) for a in acts.get(d, [])) / 60),
            "blok": {},
        }
        if valid:
            last_sample_times.append(valid[-1][0].strftime("%H:%M"))
        for blk in BLOCKS:
            bs = datetime.combine(dd, blk["start"], JKT)
            be = datetime.combine(dd, blk["end"], JKT)
            names = [nm for s, e, nm in ranges if s < be and e > bs and nm]
            n_in = sum(1 for t, _ in day_hr if bs <= t < be)
            if names:
                st = "excluded"
                delta = delta_hr = None
            elif not any(bs - TOL <= t <= be + TOL for t, _ in day_hr):
                st, delta, delta_hr = "no_wear", None, None
            else:
                bersih = [bpm for t, bpm in day_hr
                          if bs <= t < be
                          and not amb._in_exclusion(t, ranges)]
                delta_hr = (amb._round_int(statistics.median(bersih) - rhr)
                            if bersih and rhr is not None else None)
                bb_a = amb._interp(kurva, bs, ranges)
                bb_b = amb._interp(kurva, bs if False else be, ranges)
                delta = (amb._round1(bb_b - bb_a)
                         if bb_a is not None and bb_b is not None else None)
                st = amb.klasifikasi_hibrida(
                    bb_a, bb_b, delta, delta_hr, rhr is None,
                    len(bb.get(d, [])) == 0)
                sampel_per_blok_terevaluasi.append(n_in)
                if delta_hr is not None:
                    delta_hr_all.append(delta_hr)
                if delta is None:
                    delta_bb_none += 1
                else:
                    delta_bb_per_blok[blk["id"]].append(delta)
                if st in ("high_drain", "moderate_drain"):
                    via_bb = delta is not None and (
                        delta <= -19 if st == "high_drain"
                        else -18 <= delta <= -9)
                    via_hr = delta_hr is not None and (
                        delta_hr > 22 if st == "high_drain"
                        else 13 <= delta_hr <= 22)
                    driver[(st, "BB+HR" if via_bb and via_hr else
                            "BB" if via_bb else
                            "HR" if via_hr else "?")] += 1
            v1_status[st] += 1
            v1_per_blok[blk["id"]][st] += 1
            day_rec["blok"][blk["id"]] = {
                "status": st, "deltaBB": delta if not names else None,
                "deltaHR": delta_hr if not names else None,
                "sampel_dalam_blok": n_in}
        res["per_hari"][d] = day_rec
        tot = sum(band_min.values()) or 0
        if tot:
            malam_gap_share.append(band_min.get("malam", 0) / tot)
            siang_gap_share.append(
                (band_min.get("pagi", 0) + band_min.get("siang", 0)
                 + band_min.get("sore", 0)) / tot)

    ev = {k: v for k, v in v1_status.items()
          if k not in ("excluded",)}
    n_eval = sum(v for k, v in v1_status.items() if k != "excluded")
    merah_kuning = v1_status["high_drain"] + v1_status["moderate_drain"]
    res["agregat"] = {
        "v1_status_62hari": dict(v1_status),
        "v1_per_blok": {k: dict(v) for k, v in v1_per_blok.items()},
        "persen_merah_kuning_dari_terevaluasi": round(
            100 * merah_kuning / n_eval, 1) if n_eval else None,
        "penggerak_klasifikasi": {f"{k[0]}/{k[1]}": v
                                  for k, v in driver.items()},
        "deltaBB_none_dari_terevaluasi": delta_bb_none,
        "deltaHR_persentil": {
            p: round(statistics.quantiles(
                delta_hr_all, n=100)[p - 1]) if delta_hr_all else None
            for p in (10, 25, 50, 75, 90)},
        "deltaHR_le_12_persen": round(
            100 * sum(1 for x in delta_hr_all if x <= 12)
            / len(delta_hr_all), 1) if delta_hr_all else None,
        "deltaBB_median_per_blok": {
            k: round(statistics.median(v), 1)
            for k, v in delta_bb_per_blok.items() if v},
        "sampel_blok_terevaluasi_median": (
            statistics.median(sampel_per_blok_terevaluasi)
            if sampel_per_blok_terevaluasi else None),
        "sampel_blok_kurang_dari_10_persen": round(
            100 * sum(1 for x in sampel_per_blok_terevaluasi if x < 10)
            / len(sampel_per_blok_terevaluasi), 1)
        if sampel_per_blok_terevaluasi else None,
        "celah_menit_per_jam_62hari": {str(h): round(m)
                                       for h, m in sorted(
                                           gap_by_hour.items())},
        "pangsa_celah_malam_rata2": round(
            statistics.mean(malam_gap_share), 3) if malam_gap_share else None,
        "pangsa_celah_jamkerja_rata2": round(
            statistics.mean(siang_gap_share), 3) if siang_gap_share else None,
        "sampel_terakhir_umum": collections.Counter(
            last_sample_times).most_common(5),
    }
    # stres usersummary: durasi per kategori (detik) hari contoh & agregat
    us_rows = {}
    for d in dates:
        p = us_raw.get(d)
        if isinstance(p, dict):
            us_rows[d] = {k: p.get(k) for k in (
                "averageStressLevel", "stressDuration",
                "restStressDuration", "activityStressDuration",
                "uncategorizedStressDuration", "lowStressDuration",
                "mediumStressDuration", "highStressDuration",
                "totalStressDuration", "measurableAwakeDuration",
                "measurableAsleepDuration", "stressQualifier")}
    res["usersummary_hari_tersedia"] = len(us_rows)
    res["usersummary_contoh"] = {d: us_rows[d] for d in
                                 ("2026-11-28", "2026-11-30", "2026-12-01")
                                 if d in us_rows}
    if us_rows:
        shares = []
        for d, u in us_rows.items():
            tot = u.get("totalStressDuration") or 0
            if tot:
                shares.append(((u.get("mediumStressDuration") or 0)
                               + (u.get("highStressDuration") or 0))
                              / tot)
        res["pangsa_stres_sedang_tinggi_dari_terukur_median"] = round(
            statistics.median(shares), 3) if shares else None
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print(json.dumps(res["agregat"], ensure_ascii=False, indent=1))
    print("usersummary hari:", len(us_rows))


if __name__ == "__main__":
    main()
