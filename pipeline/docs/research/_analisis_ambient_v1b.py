#!/usr/bin/env python3
"""Analisis Fase A lanjutan: contoh konkret, uji H1/H2, kekasaran BB.
Read-only. Membaca _hasil_analisis_ambient.json + DB ro + raw."""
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
import ambient_strain as amb  # noqa: E402
from _analisis_ambient_v1 import load_raw_latest, hr_entries  # noqa: E402

JKT = ZoneInfo("Asia/Jakarta")
H = json.loads((Path(__file__).parent
                / "_hasil_analisis_ambient.json").read_text())
conn = sqlite3.connect(f"file:{ROOT / 'history.db'}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
daily = {r["date"]: dict(r) for r in conn.execute("SELECT * FROM daily")}
comp = {r["date"]: dict(r) for r in conn.execute(
    "SELECT * FROM completeness")}
acts = collections.defaultdict(list)
for r in conn.execute(
        "SELECT name, start_local, duration_seconds FROM activities "
        "WHERE COALESCE(deleted_in_garmin,0)=0"):
    if r["start_local"]:
        acts[r["start_local"][:10]].append(
            (r["name"], r["start_local"], r["duration_seconds"]))
bb = collections.defaultdict(list)
for r in conn.execute(
        "SELECT date, epoch_ms, level FROM bb_series ORDER BY epoch_ms"):
    bb[r["date"]].append(
        (datetime.fromtimestamp(r["epoch_ms"] / 1000, JKT), r["level"]))
conn.close()
hr_raw = load_raw_latest("dailyHeartRate")
dates = sorted(daily)

print("== usersummary contoh (durasi stres Garmin, detik) ==")
for d, u in H["usersummary_contoh"].items():
    print(d, u)
print("pangsa stres sedang+tinggi dari terukur (median 62 hari):",
      H.get("pangsa_stres_sedang_tinggi_dari_terukur_median"))

print("\n== Sel no_wear replikasi v1 (62 hari) + konteks ==")
for d in dates:
    for bid, rec in H["per_hari"][d]["blok"].items():
        if rec["status"] == "no_wear":
            c = comp.get(d) or {}
            print(d, bid, "| jam_pakai_bangun:",
                  c.get("jam_pakai_bangun"), "| status_siang:",
                  c.get("status_siang"), "| aktivitas:",
                  H["per_hari"][d]["aktivitas_menit"], "mnt")

print("\n== 30 Nov & 1 Des replikasi (data raw lengkap) vs produksi ==")
for d in ("2026-11-30", "2026-12-01"):
    print(d, {b: (r["status"], r["deltaBB"], r["deltaHR"],
                  r["sampel_dalam_blok"])
              for b, r in H["per_hari"][d]["blok"].items()})

print("\n== H2: sampel null per hari ==")
nulls = []
for d in dates:
    v, n = hr_entries(hr_raw.get(d) or {})
    nulls.append(len(n))
print("total null 62 hari:", sum(nulls), "| median/hari:",
      statistics.median(nulls), "| maks:", max(nulls),
      "| hari tanpa null:", sum(1 for x in nulls if x == 0))

print("\n== H1: kepadatan sampel HR di dalam vs luar aktivitas ==")
in_n, in_min, out_n, out_min = 0, 0.0, 0, 0.0
for d in dates:
    v, _ = hr_entries(hr_raw.get(d) or {})
    ranges = amb._exclusion_ranges(acts.get(d, [])).get(d, [])
    raw_ranges = []
    for nm, sl, dur in acts.get(d, []):
        s = datetime.fromisoformat(sl).replace(tzinfo=JKT)
        raw_ranges.append((s, s + timedelta(seconds=dur or 0)))
    for t, _ in v:
        if any(s <= t < e for s, e in raw_ranges):
            in_n += 1
        else:
            out_n += 1
    in_min += sum((e - s).total_seconds() / 60 for s, e in raw_ranges)
    out_min += 24 * 60 - sum((e - s).total_seconds() / 60
                             for s, e in raw_ranges)
print(f"di dalam aktivitas: {in_n} sampel / {in_min:.0f} mnt "
      f"= {in_n / max(in_min,1):.2f} sampel/mnt")
print(f"di luar aktivitas: {out_n} sampel / {out_min:.0f} mnt "
      f"= {out_n / max(out_min,1):.2f} sampel/mnt")

print("\n== Kekasaran kurva BB: jarak titik pengapit interpolasi ==")
spans = []
for d in dates:
    pts = sorted(t for t, _ in bb.get(d, []))
    for blk in amb.BLOCKS:
        dd = datetime.fromisoformat(d).date()
        for edge in (blk["start"], blk["end"]):
            t = datetime.combine(dd, edge, JKT)
            prev = max((p for p in pts if p <= t), default=None)
            nxt = min((p for p in pts if p >= t), default=None)
            if prev and nxt and prev != nxt:
                spans.append((nxt - prev).total_seconds() / 3600)
print("median jarak pengapit (jam):", round(statistics.median(spans), 1),
      "| p75:", round(statistics.quantiles(spans, n=4)[2], 1),
      "| maks:", round(max(spans), 1),
      "| titik BB/hari median:", statistics.median(
          [len(bb.get(d, [])) for d in dates]))

print("\n== Jam tidur & sampel pertama pagi (konteks celah 06-08) ==")
starts = [daily[d]["sleep_end_local"][11:16] for d in dates
          if daily[d].get("sleep_end_local")]
print("sleep_end median:", sorted(starts)[len(starts) // 2],
      "| rentang:", min(starts), "-", max(starts))
ends = [daily[d]["sleep_start_local"][11:16] for d in dates
        if daily[d].get("sleep_start_local")]
print("sleep_start median:", sorted(ends)[len(ends) // 2])
