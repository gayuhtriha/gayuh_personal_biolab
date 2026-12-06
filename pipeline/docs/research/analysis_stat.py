#!/usr/bin/env python3
"""Analisis statistik untuk AUDIT ALGORITMA MENDALAM — peran Computation.

Cakupan: baselines.py, wave1_features.py (F01-F05), insight_engine.py.
Sifat: HANYA BACA. DB dibuka read-only (mode=ro). Modul live diimpor
untuk memakai ulang fungsi murninya (robust_stats, posisi_dan_z,
makna_dari_z, penanda_harian, hitung_f02/f03/f05, hutang_tidur_saldo,
proyeksi_saldo, insight compute_block) — tidak ada penulisan DB,
tidak ada sync.py / build_snapshot.py.

Jalankan ulang:  python3 docs/research/analysis_stat.py
Semua angka di audit_sec_stat.md berasal dari output skrip ini.
"""
import json
import os
import statistics
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
DB = ROOT / "history.db"
CFG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))

import sqlite3  # noqa: E402
import baselines as BL  # noqa: E402
import wave1_features as W1  # noqa: E402
import insight_engine as IE  # noqa: E402

conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row

def q(sql, args=()):
    return [dict(r) for r in conn.execute(sql, args)]

def out(title):
    print(f"\n{'='*72}\n{title}\n{'='*72}")

# ---------------------------------------------------------------- data dasar
daily = q("SELECT * FROM daily ORDER BY date ASC")
by_date = {r["date"]: r for r in daily}
dates = sorted(by_date)
siang = {r["date"]: r["status_siang"] for r in q("SELECT date, status_siang FROM completeness")}
final = {r["date"]: r["status"] for r in q("SELECT date, status FROM date_finality")}
try:
    excluded = {r["tanggal"] for r in q("SELECT DISTINCT tanggal FROM life_events WHERE kecualikan_baseline=1")}
except Exception:
    excluded = set()
CFG_BL = CFG["baseline"]
FAKTOR = float(CFG_BL["faktorMad"]); AMBANG = float(CFG_BL["ambangMaknaZ"])
MIN_SAMPEL = int(CFG_BL["minSampel"])

out("0. DATA DASAR")
print(f"hari daily: {len(daily)} rentang {dates[0]}..{dates[-1]}")
print(f"status_siang: {Counter(siang.values())}  (PENUH=0 -> saringan PENUH/STANDAR efektif hanya STANDAR)")
print(f"finality: {Counter(final.values())}")
print(f"life_events kecualikan_baseline=1: {len(excluded)} baris")
for col in ["resting_hr","hrv_last_night","sleep_seconds","stress_avg","steps",
            "respirasi_tidur","respirasi_bangun","sleep_start_local","sleep_end_local",
            "bb_latest","max_hr"]:
    nnull = sum(1 for r in daily if r[col] is None)
    print(f"  null {col}: {nnull}/{len(daily)} ({nnull/len(daily)*100:.1f}%)")
print(f"sleep_start_local hadir hanya sejak: "
      f"{min(r['date'] for r in daily if r['sleep_start_local'] is not None)}")
print(f"max_hr: min={min(r['max_hr'] for r in daily)} max={max(r['max_hr'] for r in daily)} "
      f"jumlah >200 (hrOutlierBatas): {sum(1 for r in daily if r['max_hr']>200)}")
print(f"respirasi_tidur nilai unik: {sorted({r['respirasi_tidur'] for r in daily if r['respirasi_tidur'] is not None})}")
print(f"stres nilai 2026-12-01 di daily={by_date['2026-12-01']['stress_avg']} "
      f"vs derived_daily nilai={q(chr(39).join(['SELECT nilai FROM derived_daily WHERE date=','2026-12-01',chr(39),' AND metric=','stres',chr(39)]))[0]['nilai'] if False else list(conn.execute(chr(34).join(['']) or 'SELECT nilai FROM derived_daily WHERE date=? AND metric=?', ('2026-12-01','stres')))[0][0]}")

# ------------------------------------------------- 1. replikasi baselines 62 hari
# Logika persis baselines.compute_and_store: jendela N hari SEBELUM target,
# hanya hari STANDAR/PENUH + FINAL + tidak dikecualikan; per metrik non-null.
MET = {"hrv": ("hrv_last_night", 1.0), "rhr": ("resting_hr", 1.0),
       "tidur": ("sleep_seconds", 3600.0), "stres": ("stress_avg", 1.0),
       "respirasi": ("respirasi_tidur", 1.0)}
def lolos(d):
    return siang.get(d) in ("PENUH", "STANDAR") and final.get(d) == "FINAL" and d not in excluded

def baseline_for(target, window_days):
    t = date.fromisoformat(target)
    win = [(t - timedelta(days=i)).isoformat() for i in range(window_days, 0, -1)]
    hari = [d for d in win if lolos(d)]
    res = {}
    for m, (col, div) in MET.items():
        vals = [by_date[d][col] / div for d in hari if d in by_date and by_date[d][col] is not None]
        raw = by_date[target][col] if target in by_date else None
        nilai = None if raw is None else raw / div
        if len(vals) < MIN_SAMPEL:
            res[m] = {"status": "kalibrasi", "n": len(vals), "baseline": None, "sd": None, "z": None, "posisi": "kalibrasi"}
            continue
        med, sd = BL.robust_stats(vals, FAKTOR)
        z, posisi = BL.posisi_dan_z(nilai, med, sd, CFG_BL["labelPosisi"])
        makna, nada = BL.makna_dari_z(z, CFG_BL["polaritas"][m], CFG_BL["labelMakna"][m], AMBANG)
        res[m] = {"status": "aktif", "n": len(vals), "baseline": med, "sd": sd, "z": z,
                  "posisi": posisi, "makna": makna, "nada": nada, "nilai": nilai}
    return res

out("1. BASELINES — DISTRIBUSI LABEL 62 HARI (replikasi persis, jendela 28)")
all_bl = {d: baseline_for(d, 28) for d in dates}
for m in MET:
    st = Counter(all_bl[d][m]["status"] for d in dates)
    pos = Counter(all_bl[d][m]["posisi"] for d in dates if all_bl[d][m]["status"] == "aktif")
    mak = Counter(all_bl[d][m].get("makna") for d in dates if all_bl[d][m]["status"] == "aktif")
    nada = Counter(all_bl[d][m].get("nada") for d in dates if all_bl[d][m]["status"] == "aktif")
    aktif = st.get("aktif", 0)
    print(f"{m}: status={dict(st)} | posisi(dari {aktif} aktif)={dict(pos)} "
          f"| normal%={pos.get('normal untukmu',0)/aktif*100:.1f}%" if aktif else f"{m}: status={dict(st)}")
    if aktif:
        print(f"     makna={dict(mak)} nada={dict(nada)}")
# hari pertama aktif per metrik
for m in MET:
    first = next((d for d in dates if all_bl[d][m]["status"] == "aktif"), None)
    print(f"  aktif pertama {m}: {first} (n jendela hari itu={all_bl[first][m]['n'] if first else '-'})")
# n_valid pada target terakhir & celah jendela
t = date.fromisoformat(dates[-1])
win28 = [(t - timedelta(days=i)).isoformat() for i in range(28, 0, -1)]
print(f"jendela 28 hari sebelum {dates[-1]}: lolos={sum(1 for d in win28 if lolos(d))}/28; "
      f"ditolak PARSIAL={sum(1 for d in win28 if siang.get(d)=='PARSIAL')} "
      f"ditolak SEMENTARA={sum(1 for d in win28 if final.get(d)!='FINAL' and siang.get(d)!='PARSIAL')} "
      f"(tumpang tindih dihitung sekali di lolos)")
print(f"n_valid baselines 2026-12-01: " + ", ".join(f"{m}={all_bl[dates[-1]][m]['n']}" for m in MET))
# sd==0 di semua jendela bergulir
sd0 = Counter()
for d in dates:
    for m in MET:
        r = all_bl[d][m]
        if r["status"] == "aktif" and r["sd"] == 0:
            sd0[m] += 1
print(f"jendela dengan sd_robust==0 (dari replikasi 62 hari): {dict(sd0) or 'tidak ada'}")
# posisi_persen terjepit
clamp = 0; tot = 0
for d in dates:
    for m in MET:
        r = all_bl[d][m]
        if r["status"] == "aktif" and r.get("nilai") is not None:
            p = BL.posisi_persen(m, r["nilai"], r["baseline"], r["sd"])
            tot += 1
            if p in (3.0, 97.0):
                clamp += 1
print(f"posisi_persen kena jepit 3/97: {clamp}/{tot} ({clamp/tot*100:.1f}%)")

# ------------------------------------------------- 2. F01 distribusi
out("2. F01 PENANDA DEVIASI — DISTRIBUSI (fungsi asli wave1_features)")
rows_w1 = W1._rows(conn, dates[-1])
penanda = W1.penanda_harian(rows_w1, CFG_BL)
evaluable = [p for p in penanda if any(not s["kalibrasi"] for s in p["sinyal"].values())]
full = [p for p in penanda if all(not s["kalibrasi"] for s in p["sinyal"].values())]
print(f"total tanggal: {len(penanda)}; ada >=1 sinyal terkalibrasi-cukup: {len(evaluable)}; "
      f"semua 6 sinyal cukup sampel: {len(full)}")
print(f"distribusi jumlahSinyalBuruk (semua tanggal): {dict(sorted(Counter(p['jumlahSinyalBuruk'] for p in penanda).items()))}")
print(f"aktif per-hari (n_buruk>=2): {sum(1 for p in penanda if p['aktif'])}/{len(penanda)} "
      f"({sum(1 for p in penanda if p['aktif'])/len(penanda)*100:.1f}%)")
f01_final = W1.hitung_f01(rows_w1, CFG_BL)
print(f"hitung_f01 aktif final (syarat 2 hari berurutan): {f01_final['aktif']} "
      f"pada {f01_final['tanggal']}; hariBerurutan mentah={f01_final['hariBerurutan']}")
for kunci in ["rhr", "hrv", "respirasiTidur", "respirasiBangun", "langkah", "tidur"]:
    buruk = sum(1 for p in penanda if p["sinyal"][kunci]["menyimpangBuruk"])
    kal = sum(1 for p in penanda if p["sinyal"][kunci]["kalibrasi"])
    print(f"  sinyal {kunci}: menyimpangBuruk {buruk}/{len(penanda)} ({buruk/len(penanda)*100:.1f}%), kalibrasi {kal}")
# perbandingan baseline baselines vs F01 pada 2026-12-01
out("2b. INKONSISTENSI BASELINE: baselines.py (tersaring) vs F01 (tanpa saringan) — 2026-12-01")
sig = f01_final["sinyal"]
pair = [("rhr", "rhr"), ("hrv", "hrv"), ("respirasi", "respirasiTidur"), ("tidur", "tidur")]
for bm, fk in pair:
    b = all_bl["2026-12-01"][bm]; s = sig[fk]
    print(f"  {bm}: baselines median={b['baseline']:.2f} sd={b['sd']:.2f} n={b['n']} z={b['z']:.2f} "
          f"| F01 median={s['median28']} sd={s['sdRobust']} n={s['nJendela']} z={s['z']}")
print(f"  langkah (hanya F01): median={sig['langkah']['median28']} sd={sig['langkah']['sdRobust']} z={sig['langkah']['z']} n={sig['langkah']['nJendela']}")
print(f"  stres F04 (daily langsung) 2026-12-01 = {by_date['2026-12-01']['stress_avg']} vs baselines nilai (derived) = 21 (lihat bagian 0)")

# ------------------------------------------------- 3. sensitivitas jendela 21/28/35
out("3. SENSITIVITAS JENDELA BASELINE 21 vs 28 vs 35 (tersaring, target 7 hari terakhir)")
MET6 = dict(MET); MET6["langkah"] = ("steps", 1.0)
def baseline6(target, window_days):
    tt = date.fromisoformat(target)
    win = [(tt - timedelta(days=i)).isoformat() for i in range(window_days, 0, -1)]
    hari = [d for d in win if lolos(d)]
    res = {}
    for m, (col, div) in MET6.items():
        vals = [by_date[d][col] / div for d in hari if by_date[d][col] is not None]
        raw = by_date[target][col]
        nilai = None if raw is None else raw / div
        if len(vals) < MIN_SAMPEL or nilai is None:
            res[m] = None; continue
        med, sd = BL.robust_stats(vals, FAKTOR)
        z = None if sd == 0 else (nilai - med) / sd
        res[m] = (med, sd, z, len(vals))
    return res
targets7 = dates[-7:]
for m in MET6:
    flips = 0; maxdz = 0.0
    print(f"  [{m}] target: j21(median/sd/z) | j28 | j35")
    for tg in targets7:
        r = {w: baseline6(tg, w)[m] for w in (21, 28, 35)}
        def fmt(x): return "kalibrasi" if x is None else f"{x[0]:.2f}/{x[1]:.2f}/{x[2]:+.2f}(n{x[3]})"
        zs = [r[w][2] for w in (21, 28, 35) if r[w] is not None]
        if len(zs) == 3:
            maxdz = max(maxdz, max(zs) - min(zs))
            sides = {1 if abs(z) > 1 else 0 for z in zs}
            if len(sides) > 1: flips += 1
        print(f"    {tg}: {fmt(r[21])} | {fmt(r[28])} | {fmt(r[35])}")
    print(f"    -> rentang z maks antar-jendela={maxdz:.2f}; hari dengan flip sisi |z|=1: {flips}/7")

# ------------------------------------------------- 4. F02 kerapuhan SD
out("4. F02 KETERATURAN — KERAPUHAN SD (fungsi asli + sub-sampel)")
f02 = W1.hitung_f02(rows_w1, dates[-1])
print(f"F02 final: nValid={f02['nValid']} dari jendela kalender 28 hari; "
      f"SD mulai={f02['jamMulaiTidur']['sdMenit']} bangun={f02['jamBangun']['sdMenit']} tengah={f02['titikTengahTidur']['sdMenit']}")
# rekonstruksi daftar malam persis seperti hitung_f02
from datetime import datetime as _dt
malam = []
tt = date.fromisoformat(dates[-1]); awal = (tt - timedelta(days=27)).isoformat()
for r in rows_w1:
    if not (awal <= r["date"] <= dates[-1]): continue
    s, e = r.get("sleep_start_local"), r.get("sleep_end_local")
    if not s or not e: continue
    mulai = W1._geser_referensi(W1._menit_dari_awal_hari(s), 1080)
    bangun = W1._menit_dari_awal_hari(e)
    dur = (_dt.fromisoformat(e) - _dt.fromisoformat(s)).total_seconds() / 60.0
    tengah = W1._geser_referensi((W1._menit_dari_awal_hari(s) + dur / 2.0) % 1440, 1080)
    malam.append({"tanggal": r["date"], "mulai": mulai, "bangun": bangun, "tengah": tengah})
print(f"malam valid {len(malam)}: {malam[0]['tanggal']}..{malam[-1]['tanggal']} "
      f"(semua dari 18 Nov ke atas; 1 Okt-17 Nov nol malam karena timestamp kosong)")
for k in ("mulai", "bangun", "tengah"):
    v = [m[k] for m in malam]
    sd_all = statistics.stdev(v); sd_first7 = statistics.stdev(v[:7]); sd_last7 = statistics.stdev(v[-7:])
    loo = [statistics.stdev(v[:i] + v[i+1:]) for i in range(len(v))]
    sd_pop = statistics.pstdev(v)
    print(f"  {k}: SD14={sd_all:.1f} SD7-pertama={sd_first7:.1f} SD7-terakhir={sd_last7:.1f} "
          f"rentang sub-sampel={abs(sd_first7-sd_last7):.1f} mnt ({abs(sd_first7-sd_last7)/sd_all*100:.0f}% dari SD14); "
          f"leave-one-out SD {min(loo):.1f}..{max(loo):.1f}; SD populasi (n)={sd_pop:.1f} vs sampel (n-1)={sd_all:.1f}")
# tren 7vs7 memakai malam valid berurutan, bukan jendela kalender
print(f"  tren F02 memakai malam[-7:] vs malam[-14:-7] (malam VALID berurutan): "
      f"rentang kalender 7 terakhir={malam[-7]['tanggal']}..{malam[-1]['tanggal']}, "
      f"7 sebelumnya={malam[-14]['tanggal']}..{malam[-8]['tanggal'] if len(malam)>=14 else '-'}")

# ------------------------------------------------- 5. F03 sensitivitas & bias null
out("5. F03 HUTANG TIDUR — SALDO, SENSITIVITAS, BIAS HARI NULL")
seri = [(r["date"], None if r["sleep_seconds"] is None else r["sleep_seconds"] / 3600.0) for r in daily]
for paruh in (7, 14, 28):
    s, _ = W1.hutang_tidur_saldo(seri, 8.0, paruh)
    print(f"  paruh waktu {paruh} hari -> saldo akhir {s} jam")
s_inf, _ = W1.hutang_tidur_saldo(seri, 8.0, 0)
print(f"  tanpa peluruhan (paruh=0 -> luruh=1.0) -> saldo akhir {s_inf} jam (= total defisit bersih)")
for keb in (7.0, 7.5, 8.0, 8.5):
    s, _ = W1.hutang_tidur_saldo(seri, keb, 14)
    print(f"  kebutuhan {keb} jam (paruh 14) -> saldo akhir {s} jam")
saldo14, riw = W1.hutang_tidur_saldo(seri, 8.0, 14)
print(f"  saldo resmi (kebutuhan 8, paruh 14): {saldo14} jam; defisit rata-rata malam valid: "
      f"{sum(8.0-d for _, d in seri if d is not None)/sum(1 for _, d in seri if d is not None):.2f} jam/malam")
null_days = [d for d, v in seri if v is None]
print(f"  hari sleep_seconds NULL: {null_days} — pada hari itu kode hanya meluruhkan saldo (x0,9517), tanpa menambah defisit")
riw_map = {x["tanggal"]: x["hutangJam"] for x in riw}
riw_dates = [x["tanggal"] for x in riw]
for d in null_days:
    i = riw_dates.index(d)
    prev = riw[i-1]["hutangJam"] if i else 0
    print(f"    {d}: saldo sebelum->sesudah {prev} -> {riw[i]['hutangJam']} jam "
          f"(kontrafaktual bila malam itu 0 jam tidur: {round(prev*0.5**(1/14)+8.0,2)} jam)")
# ekuilibrium analitis: defisit harian d, luruh r -> saldo* = d/(1-r) kira-kira
r_ = 0.5 ** (1 / 14)
print(f"  faktor luruh harian paruh 14 = {r_:.4f}; saldo dekat ekuilibrium model untuk defisit kronis ~3,51 jam/hari")

# ------------------------------------------------- 6. F05 mean vs median
out("6. F05 PANEL MINGGUAN — MEAN (dipakai kode) vs MEDIAN (alternatif robust)")
f05 = W1.hitung_f05(rows_w1, dates[-1])
print(f"F05 final: {json.dumps(f05, ensure_ascii=False)}")
for col, div, nama in [("sleep_seconds", 3600.0, "tidurJam"), ("resting_hr", 1.0, "rhr"),
                       ("hrv_last_night", 1.0, "hrv"), ("respirasi_tidur", 1.0, "respirasi"),
                       ("stress_avg", 1.0, "stres")]:
    last7 = [by_date[d][col] / div for d in dates[-7:] if by_date[d][col] is not None]
    prev7 = [by_date[d][col] / div for d in dates[-14:-7] if by_date[d][col] is not None]
    print(f"  {nama}: 7 hari mean={statistics.mean(last7):.2f} median={statistics.median(last7):.2f} | "
          f"7 sebelumnya mean={statistics.mean(prev7):.2f} median={statistics.median(prev7):.2f} | "
          f"selisih mean={statistics.mean(last7)-statistics.mean(prev7):+.2f} selisih median={statistics.median(last7)-statistics.median(prev7):+.2f}")
print("  F05 memakai mean tanpa ambang n minimum di modulnya sendiri (n hanya dilaporkan); "
      "gerbang n>=4 ada di insight_engine, bukan di F05.")

# ------------------------------------------------- 7. insight_engine distribusi historis
out("7. INSIGHT_ENGINE — DISTRIBUSI TINGKAT HISTORIS (rekonstruksi snapshot per tanggal)")
def snap_for(end):
    g1 = W1.compute_block(conn, CFG, end)
    bl = baseline_for(end, 28)
    metrik = {}
    for m, r in bl.items():
        if r["status"] != "aktif":
            metrik[m] = {"nilai": None, "zScore": None, "rentangNormal": None, "rentangTeks": None, "n": r["n"]}
        else:
            raw = by_date[end][MET[m][0]]
            nilai = None if raw is None else raw / MET[m][1]
            metrik[m] = {"nilai": nilai, "zScore": r["z"], "n": r["n"],
                         "rentangNormal": [round(r["baseline"] - r["sd"], 2), round(r["baseline"] + r["sd"], 2)],
                         "rentangTeks": BL.rentang_teks(m, r["baseline"] - r["sd"], r["baseline"] + r["sd"])}
    return {"fiturGelombang1": g1, "baselines": {"metrik": metrik}, "atAGlance": {"date": end}}
cnt_item = {}; cnt_tingkat = Counter(); hari_evaluasi = 0; tampil_counter = Counter()
lie_counter = 0
for end in dates:
    # insight bermakna hanya bila F05 punya 7+7 hari & baseline mulai aktif; tetap hitung semua, catat ketersediaan
    blk = IE.compute_block(snap_for(end), CFG)
    if blk["jumlahItem"] == 0:
        continue
    hari_evaluasi += 1
    for it in blk["item"]:
        cnt_item.setdefault(it["id"], Counter())[it["tingkat"]] += 1
        cnt_tingkat[it["tingkat"]] += 1
        if it["tampil"]:
            tampil_counter[it["tingkat"]] += 1
        if it["id"] == "deviasi-kebiasaan" and it["tingkat"] == "baik":
            pass
    # cek kebohongan teks deviasi: ringkasan mengklaim '0 dari' padahal jumlahSinyalBuruk>0 dan tidak aktif
    for it in blk["item"]:
        if it["id"] == "deviasi-kebiasaan" and "(0 dari" not in it["ringkasan"] and "0 dari" in it["ringkasan"]:
            ak = it["angkaKunci"]
            if (ak.get("jumlahSinyalBuruk") or 0) > 0 and not ak.get("aktif"):
                lie_counter += 1
print(f"hari dengan >=1 item insight: {hari_evaluasi} dari {len(dates)}")
print(f"distribusi tingkat semua item terbit: {dict(cnt_tingkat)}")
print(f"distribusi tingkat item TAMPIL (maks 5): {dict(tampil_counter)}")
for iid, c in sorted(cnt_item.items()):
    print(f"  item {iid}: {dict(c)} (total terbit {sum(c.values())})")
print(f"hari di mana teks deviasi '0 dari N' terbit padahal jumlahSinyalBuruk>0 (tidak aktif): {lie_counter}")
# ambang stres: seberapa dekat selisih ke ambang 3
sel_list = []
for end in dates[14:]:
    f = W1.hitung_f05(rows_w1, end) if False else None
# hitung selisih stres bergulir langsung
rows_by_end = {}
for end in dates:
    sub = [r for r in rows_w1 if r["date"] <= end]
    if len(sub) >= 14:
        f = W1.hitung_f05(sub, end)
        if f["stres"]["selisih"] is not None:
            sel_list.append((end, f["stres"]["selisih"]))
near = [(d, s) for d, s in sel_list if 2.0 <= abs(s) <= 4.0]
print(f"selisih stres F05: {len(sel_list)} hari terhitung; dalam pita rapuh |selisih| 2..4 (dekat ambang 3): {len(near)} -> {near[:8]}")

# ------------------------------------------------- 8. mean vs median & outlier sintetis
out("8. MEAN vs MEDIAN & UJI OUTLIER SINTETIS (kasus tepi)")
for col, div, nama in [("resting_hr", 1.0, "resting_hr"), ("hrv_last_night", 1.0, "hrv"),
                       ("sleep_seconds", 3600.0, "tidur(jam)"), ("stress_avg", 1.0, "stres"),
                       ("steps", 1.0, "langkah"), ("respirasi_tidur", 1.0, "respirasi_tidur")]:
    vals = [r[col] / div for r in daily if r[col] is not None]
    med, sd_r = BL.robust_stats(vals, FAKTOR)
    print(f"  {nama}: n={len(vals)} mean={statistics.mean(vals):.2f} median={med:.2f} "
          f"stdev_sampel={statistics.stdev(vals):.2f} sd_robust(MAD)={sd_r:.2f} min={min(vals):.2f} max={max(vals):.2f}")
# suntik satu outlier ke jendela RHR terakhir (28 nilai tersaring sebelum 12-01)
tt = date.fromisoformat("2026-12-01")
win = [(tt - timedelta(days=i)).isoformat() for i in range(28, 0, -1)]
hari = [d for d in win if lolos(d)]
rhr_vals = [float(by_date[d]["resting_hr"]) for d in hari]
med0, sd0v = BL.robust_stats(rhr_vals, FAKTOR)
for out_val in (120.0, 200.0):
    v2 = rhr_vals + [out_val]
    med1, sd1v = BL.robust_stats(v2, FAKTOR)
    print(f"  RHR jendela n={len(rhr_vals)} median={med0:.2f} sd={sd0v:.2f} mean={statistics.mean(rhr_vals):.2f} "
          f"-> +1 nilai {out_val:.0f}: median={med1:.2f} (geser {med1-med0:+.2f}) sd={sd1v:.2f} mean={statistics.mean(v2):.2f} (geser {statistics.mean(v2)-statistics.mean(rhr_vals):+.2f})")
print("  max_hr / hrOutlierBatas=200 / hrMaks=195 TIDAK dirujuk sama sekali oleh baselines.py, "
      "wave1_features.py, insight_engine.py (grep 0 hit) — batas outlier hanya hidup di jalur aktivitas/strain, "
      "bukan di 3 modul audit ini; resting_hr maksimum nyata 56 sehingga jalur z RHR tidak pernah menjumpai outlier ekstrem pada data ini.")
# kuantisasi respirasi -> MAD kecil
resp_win = [float(by_date[d]["respirasi_tidur"]) for d in hari if by_date[d]["respirasi_tidur"] is not None]
med_r, sd_r2 = BL.robust_stats(resp_win, FAKTOR)
print(f"  respirasi jendela tersaring 12-01: median={med_r} sd_robust={sd_r2:.4f} "
      f"(nilai diskret bilangan bulat -> MAD hanya bisa kelipatan 0,5 x 1,4826 = 0,7413/1,4826/...)")
# langkah: sebaran bimodal non-wear
steps_sorted = sorted(r["steps"] for r in daily)
print(f"  langkah: {sum(1 for s in steps_sorted if s < 4000)}/62 hari <4000 langkah; "
      f"{sum(1 for s in steps_sorted if s >= 8000)}/62 hari >=8000 — sebaran dua gugus (hari kerja penuh vs hari dengan celah non-wear malam + hari minim aktivitas)")

out("7b. INSIGHT — RINCIAN PENYEIMBANG, KALIBRASI, TEKS DEVIASI")
n_tidur_lt5 = sum(1 for r in daily if r["sleep_seconds"] is not None and r["sleep_seconds"] / 3600.0 < 5)
n_bb_le10 = sum(1 for r in daily if r["bb_latest"] is not None and r["bb_latest"] <= 10)
n_either = sum(1 for r in daily if (r["bb_latest"] is not None and r["bb_latest"] <= 10)
               or (r["sleep_seconds"] is not None and r["sleep_seconds"] / 3600.0 < 5))
print(f"pemicu penyeimbang pemulihan: tidur semalam <5 jam pada {n_tidur_lt5}/60 malam valid "
      f"({n_tidur_lt5/60*100:.1f}%); BB terakhir <=10 pada {n_bb_le10}/62 hari; salah satu terpenuhi {n_either}/62 hari "
      f"-> item pemulihan berlabel 'baik' hampir selalu diturunkan ke 'perhatian'")
# hari kalibrasi di mana deviasi tetap menerbitkan 'baik'
kal_days = 0; lie_days = []; prioritas_final_days = []
for end in dates:
    blk = IE.compute_block(snap_for(end), CFG)
    g1 = blk and snap_for(end)["fiturGelombang1"]["f01DeviasiMultiSinyal"]
    for it in blk["item"]:
        if it["id"] == "deviasi-kebiasaan":
            ak = it["angkaKunci"]
            semua_kal = all(s["kalibrasi"] for s in g1["sinyal"].values())
            if semua_kal and it["tingkat"] == "baik":
                kal_days += 1
            if it["tingkat"] == "baik" and (ak.get("jumlahSinyalBuruk") or 0) > 0:
                lie_days.append((end, ak.get("jumlahSinyalBuruk")))
            if it["tingkat"] == "prioritas":
                prioritas_final_days.append(end)
print(f"deviasi 'baik' terbit saat SEMUA sinyal masih kalibrasi (nol informasi): {kal_days} hari")
print(f"deviasi 'baik' dengan teks '0 dari 6' padahal jumlahSinyalBuruk>0: {len(lie_days)} hari -> {lie_days}")
print(f"deviasi prioritas (aktif final 2 hari berurutan) hanya: {prioritas_final_days}")
# tidur-kurang: nilai kurang bergulir
kurang_list = []
for end in dates:
    sub = [r for r in rows_w1 if r["date"] <= end]
    f = W1.hitung_f05(sub, end)
    if f["tidurJam"]["rataRata"] is not None and f["tidurJam"]["n"] >= 4:
        kurang_list.append(round(8.0 - f["tidurJam"]["rataRata"], 2))
print(f"tidur-kurang: kurang per malam pada {len(kurang_list)} hari terbit: min={min(kurang_list)} maks={max(kurang_list)}; "
      f"selalu >=2 jam pada {sum(1 for k in kurang_list if k>=2)}/{len(kurang_list)} hari -> tingkat selalu 'prioritas' (ambang absolut 2 jam vs defisit kronis pengguna)")

out("SELESAI")
print("Catatan: tidak ada penulisan ke DB/snapshot/config selama analisis (koneksi mode=ro).")
