#!/usr/bin/env python3
"""Perbandingan uji balik v1 vs v2 (62 hari) + uji peringkat Spearman.
Read-only; membaca hasil JSON analisis & shadow, DB ro, dan raw."""
import collections
import json
import sqlite3
import statistics
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).parent))
import ambient_strain as amb  # noqa: E402
from _analisis_ambient_v1 import load_raw_latest, hr_entries  # noqa: E402

JKT = ZoneInfo("Asia/Jakarta")
H1 = json.loads((Path(__file__).parent
                 / "_hasil_analisis_ambient.json").read_text())
V2 = json.loads((Path(__file__).parent
                 / "_hasil_v2_shadow.json").read_text())
V2B = json.loads((Path(__file__).parent
                  / "_hasil_v2_shadow_tanpa_malam.json").read_text())
conn = sqlite3.connect(f"file:{ROOT / 'history.db'}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
daily = {r["date"]: dict(r) for r in conn.execute("SELECT * FROM daily")}
acts = collections.defaultdict(list)
for r in conn.execute(
        "SELECT name, start_local, duration_seconds FROM activities "
        "WHERE COALESCE(deleted_in_garmin,0)=0"):
    if r["start_local"]:
        acts[r["start_local"][:10]].append(
            (r["name"], r["start_local"], r["duration_seconds"]))
conn.close()
hr_raw = load_raw_latest("dailyHeartRate")
us_raw = load_raw_latest("usersummary/daily")
dates = sorted(daily)


def ranks(xs):
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    r = [0.0] * len(xs)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        avg = (i + j) / 2 + 1
        for k in range(i, j + 1):
            r[order[k]] = avg
        i = j + 1
    return r


def spearman(xs, ys):
    pairs = [(x, y) for x, y in zip(xs, ys)
             if x is not None and y is not None]
    if len(pairs) < 5:
        return None, len(pairs)
    rx, ry = ranks([p[0] for p in pairs]), ranks([p[1] for p in pairs])
    mx, my = statistics.mean(rx), statistics.mean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = (sum((a - mx) ** 2 for a in rx)
           * sum((b - my) ** 2 for b in ry)) ** 0.5
    return (round(num / den, 3) if den else None), len(pairs)


# validator: menit HR >= 70% HRmaks di luar aktivitas tercatat (sehari)
cfg = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
hr_maks = (cfg.get("pribadi") or {}).get("hrMaks") or 195
menit_tinggi = {}
for d in dates:
    v, _ = hr_entries(hr_raw.get(d) or {})
    ranges = amb._exclusion_ranges(acts.get(d, [])).get(d, [])
    menit_tinggi[d] = sum(
        2 for t, bpm in v
        if bpm >= 0.7 * hr_maks and not amb._in_exclusion(t, ranges))

rows = []
for d in dates:
    v1 = H1["per_hari"][d]["blok"]
    v1_mk = sum(1 for r in v1.values()
                if r["status"] in ("high_drain", "moderate_drain"))
    v1_nowear_min = sum(
        {"pagi": 300, "siang": 180, "sore": 210, "malam": 300}[b]
        for b, r in v1.items() if r["status"] == "no_wear")
    v2 = V2["hari"][d]
    v2_bs = sum(1 for m in v2["blok"].values()
                if m["status"] in ("berat", "sedang"))
    us = us_raw.get(d) or {}
    tot = us.get("totalStressDuration") or 0
    share = (((us.get("mediumStressDuration") or 0)
              + (us.get("highStressDuration") or 0)) / tot
             if tot else None)
    rows.append({
        "date": d, "v1_merah_kuning": v1_mk,
        "v1_nowear_menit_blok": v1_nowear_min,
        "v2_beban": v2["beban_hari"], "v2_warna": v2["warna_hari"],
        "v2_berat_sedang": v2_bs,
        "v2_tidak_diketahui_menit": v2["menit_tidak_diketahui_hari"],
        "v2_dugaan_aktivitas_menit": v2["menit_dugaan_aktivitas_hari"],
        "v2_cakupan": v2["cakupan_hari"],
        "stress_avg": daily[d].get("stress_avg"),
        "bb_drained": daily[d].get("bb_drained"),
        "menit_hr_tinggi_nonakt": menit_tinggi[d],
        "pangsa_stres_st_garmin": round(share, 3) if share else None,
        "aktivitas_menit": H1["per_hari"][d]["aktivitas_menit"],
    })

print("== Spearman (n, rho) ==")
for nama, kunci in (("v1 merah+kuning/hari", "v1_merah_kuning"),
                    ("v2 beban/hari", "v2_beban")):
    for vnama, vfun in (
            ("stress_avg", lambda r: r["stress_avg"]),
            ("menit HR>=70% non-aktivitas",
             lambda r: r["menit_hr_tinggi_nonakt"]),
            ("bb_drained", lambda r: r["bb_drained"]),
            ("pangsa stres sedang+tinggi Garmin",
             lambda r: r["pangsa_stres_st_garmin"])):
        rho, n = spearman([r[kunci] for r in rows],
                          [vfun(r) for r in rows])
        print(f"{nama} vs {vnama}: rho={rho} (n={n})")

print("\n== Hari paling berubah (v1 MK - v2 BS terbesar) ==")
for r in sorted(rows, key=lambda r: -(r["v1_merah_kuning"]
                                      - r["v2_berat_sedang"]))[:6]:
    print(r["date"], "v1 MK:", r["v1_merah_kuning"], "| v2 beban:",
          r["v2_beban"], r["v2_warna"], "| cakupan:", r["cakupan"]
          if "cakupan" in r else r["v2_cakupan"],
          "| takdiketahui:", r["v2_tidak_diketahui_menit"], "mnt",
          "| dugaan akt:", r["v2_dugaan_aktivitas_menit"], "mnt",
          "| stress_avg:", r["stress_avg"],
          "| akt tercatat:", r["aktivitas_menit"], "mnt")

print("\n== Hari contoh spesifik ==")
for d in ("2026-11-30", "2026-12-01", "2026-11-15", "2026-11-24",
          "2026-10-01", "2026-11-22"):
    r = next(x for x in rows if x["date"] == d)
    print(d, json.dumps(r, ensure_ascii=False))

print("\n== Sensitivitas jendela malam ==")
for label, Vx in (("dengan malam", V2), ("tanpa malam", V2B)):
    dist = collections.Counter()
    for rec in Vx["hari"].values():
        for m in rec["blok"].values():
            dist[m["status"]] += 1
    print(label, dict(dist), "| warna hari:",
          dict(collections.Counter(
              rec["warna_hari"] for rec in Vx["hari"].values())))
beda = [(d, V2["hari"][d]["warna_hari"], V2B["hari"][d]["warna_hari"])
        for d in dates
        if V2["hari"][d]["warna_hari"] != V2B["hari"][d]["warna_hari"]]
print("hari yang warna harinya berubah tanpa malam:", beda)

out = Path(__file__).parent / "_hasil_banding_v1_v2.json"
out.write_text(json.dumps(rows, ensure_ascii=False, indent=1))
print("\nditulis:", out)
