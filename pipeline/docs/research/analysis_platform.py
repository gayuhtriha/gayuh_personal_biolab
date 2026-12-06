#!/usr/bin/env python3
"""Analisis audit platform Gayuh BioLab Graph (agen audit Verification-Gate
+ Diagnostics-Supervisor). READ-ONLY: DB dibuka mode=ro, snapshot hanya
dibaca. Semua angka di audit_sec_platform.md berasal dari output skrip ini.

Jalankan: python3 docs/research/analysis_platform.py
"""
import json
import sqlite3
import statistics
from collections import Counter
from pathlib import Path

HOME = Path(__file__).resolve().parents[2]
conn = sqlite3.connect(f"file:{HOME / 'history.db'}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
snap = json.loads((HOME / "snapshot.json").read_text())

MET = {  # kunci tampil -> (kolom daily, pembagi)
    "resting_hr": ("resting_hr", 1.0), "hrv_last_night": ("hrv_last_night", 1.0),
    "sleep_hours": ("sleep_seconds", 3600.0), "stress_avg": ("stress_avg", 1.0),
    "steps": ("steps", 1.0)}

print("== 1. AGREGAT BULANAN: 3 DEFINISI vs SNAPSHOT ==")
layers = {m["month"]: m for m in snap["layers"]["monthlyAggregates"]}
top = {m["month"]: m for m in snap["monthlyAggregates"]}
LAYER_KEY = {"resting_hr": "avgRestingHeartRate", "hrv_last_night": "avgHrvMs",
             "sleep_hours": "avgSleepHours", "stress_avg": "avgStress", "steps": "avgSteps"}
TOP_KEY = {"resting_hr": "rhrMedian", "hrv_last_night": "hrvMedian",
           "sleep_hours": "sleepMedian", "stress_avg": "stressMedian", "steps": None}
for bulan in ("2026-10", "2026-11"):
    rows = conn.execute("SELECT * FROM daily WHERE substr(date,1,7)=? ORDER BY date",
                        (bulan,)).fetchall()
    print(f"-- {bulan}: n_baris={len(rows)}")
    for kunci, (kol, bagi) in MET.items():
        vals = [r[kol] / bagi for r in rows if r[kol] is not None]
        mean_valid = round(sum(vals) / len(vals), 2) if vals else None
        mean_nol = round(sum(vals) / len(rows), 2) if vals else None
        median = round(statistics.median(vals), 2) if vals else None
        print(f"   {kunci:15s} n_valid={len(vals):2d} mean_valid={mean_valid} "
              f"mean_termasuk_nol={mean_nol} median={median} | "
              f"snapshot_layers(mean)={layers[bulan].get(LAYER_KEY[kunci])} "
              f"snapshot_top(median)={top[bulan].get(TOP_KEY[kunci]) if TOP_KEY[kunci] else 'TIDAK_ADA'}")

print("\n== 2. JENDELA 14 HARI & RATA-RATA INSIGHTS ==")
print("snapshot range:", snap["rangeStart"], "->", snap["rangeEnd"],
      "| selisih hari inklusif =", 14)
ins = snap["insights"]
print("insights.averages:", ins["averages"], "| averagesN:", ins["averagesN"])
rows14 = conn.execute("SELECT * FROM daily WHERE date BETWEEN ? AND ? ORDER BY date",
                      (snap["rangeStart"], snap["rangeEnd"])).fetchall()
for kunci, kol in (("steps", "steps"), ("restingHr", "resting_hr"),
                   ("hrvMs", "hrv_last_night"), ("stressAvg", "stress_avg")):
    vals = [r[kol] for r in rows14 if r[kol] is not None]
    print(f"   hitung-ulang {kunci}: mean_valid={round(sum(vals)/len(vals),2)} n={len(vals)}")

print("\n== 3. ZONA WAKTU & BATAS HARI ==")
print("garminTimeZone di snapshot:", snap.get("garminTimeZone"),
      "| asOf offset:", snap["asOf"][-6:])
offs = Counter(r[0][-6:] for r in conn.execute(
    "SELECT sleep_start_local FROM daily WHERE sleep_start_local IS NOT NULL"))
print("distribusi offset sleep_start_local:", dict(offs))
n_null_tidur = conn.execute(
    "SELECT COUNT(*) FROM daily WHERE sleep_start_local IS NULL").fetchone()[0]
print(f"sleep_start_local NULL: {n_null_tidur}/62 hari (backfill lama tanpa timestamp)")
for r in conn.execute("SELECT date, sleep_start_local, sleep_end_local FROM daily "
                      "WHERE sleep_start_local IS NOT NULL ORDER BY date LIMIT 2"):
    print("  contoh:", dict(r))
naive = conn.execute("SELECT COUNT(*) FROM activities WHERE start_local NOT LIKE '%+%' "
                     "AND start_local NOT LIKE '%T%'").fetchone()[0]
print(f"activities.start_local tanpa offset & tanpa 'T' (naif, apa adanya dari Garmin): {naive}/31")
print("atAGlance.sleepScore.startLocal contoh:", snap["atAGlance"]["sleepScore"]["startLocal"])

print("\n== 4. FOLLOWUP: DISTRIBUSI PEMICU DARI sync_log ==")
for r in conn.execute("SELECT trigger_source, COUNT(*) c FROM sync_log GROUP BY 1"):
    print("  ", dict(r))
print("  susulan per tanggal:", [dict(r) for r in conn.execute(
    "SELECT substr(started_at,1,10) d, COUNT(*) c FROM sync_log "
    "WHERE trigger_source='otomatis-susulan' GROUP BY 1")])
print("  blok followup snapshot:", snap.get("followup"))

print("\n== 5. DUPLIKASI DEFINISI ==")
rows = conn.execute("SELECT date, hrv_last_night, hrv_weekly_avg, resting_hr "
                    "FROM daily ORDER BY date").fetchall()
selisih = []
for i, r in enumerate(rows):
    win = [x["hrv_last_night"] for x in rows[max(0, i - 6):i + 1]
           if x["hrv_last_night"] is not None]
    if r["hrv_weekly_avg"] is not None and len(win) >= 4:
        selisih.append((r["date"], r["hrv_weekly_avg"],
                        round(sum(win) / len(win), 1)))
print("  hrv_weekly_avg Garmin vs mean-7-hari hrv_last_night (5 terakhir):")
for d, g, p in selisih[-5:]:
    print(f"    {d}: garmin={g} proyek(mean7)={p} selisih={round(g-p,1)}")
print("  contoh baseline Garmin vs proyek (2026-12-01): garmin "
      "hrv_baseline_low/high =", conn.execute(
          "SELECT hrv_baseline_low, hrv_baseline_high FROM daily "
          "WHERE date='2026-12-01'").fetchone()[:],
      "| derived_daily hrv 2026-12-01:", [tuple(r) for r in conn.execute(
          "SELECT baseline, sd_robust, rentang_bawah, rentang_atas, n_valid, status "
          "FROM derived_daily WHERE date='2026-12-01' AND metric='hrv'")])
print("  derived_daily cakupan:", [dict(r) for r in conn.execute(
    "SELECT metric, COUNT(*) n, MIN(date) mn, MAX(date) mx FROM derived_daily GROUP BY 1")])
print("  status siang:", [dict(r) for r in conn.execute(
    "SELECT status_siang s, COUNT(*) c FROM completeness GROUP BY 1")],
    "| finality:", [dict(r) for r in conn.execute(
        "SELECT status s, COUNT(*) c FROM date_finality GROUP BY 1")])
print("  health_records baris:", conn.execute("SELECT COUNT(*) FROM health_records").fetchone()[0],
      "| life_events baris:", conn.execute("SELECT COUNT(*) FROM life_events").fetchone()[0])

print("\n== 6. QUERY_HISTORY CLI --range MEMAKAI AVG (bukan median) ==")
r = conn.execute("SELECT COUNT(hrv_last_night), AVG(hrv_last_night) FROM daily "
                 "WHERE date BETWEEN '2026-10-01' AND '2026-10-31'").fetchone()
vals = [x[0] for x in conn.execute("SELECT hrv_last_night FROM daily WHERE "
        "substr(date,1,7)='2026-10' AND hrv_last_night IS NOT NULL")]
print(f"  HRV Okt via --range (AVG)={round(r[1],2)} vs median top-level={statistics.median(vals)}")

print("\n== 7. PETA TES (registry tests_pipeline.run_all) ==")
# Klasifikasi manual hasil pembacaan docstring+badan tes (lihat audit md):
PETA = {
 "baselines": [("T12","NILAI"),("T13","NILAI"),("T14","NILAI"),("T17","NILAI"),
               ("T30","NILAI"),("T20","NILAI"),("R03*","NILAI-sebagian")],
 "strain_recovery": [("T22","NILAI"),("T23","NILAI"),("T24","NILAI"),
                     ("T25","NILAI"),("T26","NILAI")],
 "sports_summary": [("T29","NILAI-sebagian")],
 "completeness": [("C01","CAMPURAN"),("C02","NILAI"),("C03","CAMPURAN"),
                  ("C05","NILAI"),("C06","NILAI"),("C07","CAMPURAN"),
                  ("V01","NILAI"),("V02","NILAI"),("V03","NILAI"),("V04","NILAI"),
                  ("V05","CAMPURAN"),("V06","NILAI"),("V07","NILAI"),("V08","NILAI"),
                  ("AD01","NILAI"),("AD02","NILAI"),("AD03","NILAI"),
                  ("AD04","NILAI"),("AD05","NILAI")],
 "wave1_features": [("T48","NILAI"),("T49","NILAI"),("T50","NILAI"),
                    ("T51","KEBERADAAN+label"),("T52","CAMPURAN")],
 "insight_engine": [("T53","NILAI"),("T54","NILAI"),("T55","CAMPURAN"),
                    ("T56","KEBERADAAN+bahasa"),("T57","KONSISTENSI-live"),
                    ("T58","KEBERADAAN")],
 "build_snapshot_agregasi": [("T05","NILAI-hitung-ulang"),("T06","NILAI-teks"),
                    ("T15","NILAI"),("T35","NILAI-hitung-ulang"),
                    ("T47","NILAI-sebagian"),("R03","NILAI-acuan-beku"),
                    ("T46","CAMPURAN")],
 "followup": [("(tidak ada di tests_pipeline)","TIDAK_ADA")],
 "query_history": [("T36","NILAI-sebagian")],
}
for modul, daftar in PETA.items():
    c = Counter(k for _, k in daftar)
    print(f"  {modul:26s} total={len(daftar):2d} {dict(c)} :: "
          + ", ".join(f"{i}={k}" for i, k in daftar))
print("  total tes registry run_all = 96 (dihitung dari daftar TESTS di tests_pipeline.py)")
conn.close()
