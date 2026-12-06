#!/usr/bin/env python3
"""Ambient Strain v2 — PROTOTIPE BAYANGAN (shadow), BUKAN algoritma live.

Dirancang dari RISET_AMBIENT_STRAIN_2026-12-02. Membaca history.db
mode read-only + payload raw dailyHeartRate (sumber bayangan; adopsi
produksi memerlukan perbaikan ingest hr_series — lihat laporan).
Tidak menulis ke DB/snapshot sama sekali.

Prinsip v2:
1. Satuan analisis = slot 2 menit (kisi payload Garmin), bukan blok
   yang diasumsikan teramati penuh.
2. Taksonomi slot: valid / null (jam menyala, sensor gagal baca) /
   absent (tidak ada entri) / eksklusi olahraga tercatat /
   dugaan aktivitas tak tercatat (bpm >= AMBANG_DUGAAN_AKTIVITAS).
3. Periode tak terukur = kategori "tidak_diketahui", dikeluarkan
   dari penyebut — bukan nol, bukan istirahat, bukan beban.
4. "kemungkinan_tidak_dipakai" hanya bila cakupan <= 20%, celah
   absent terpanjang >= 120 menit, dan nol sampel null.
5. Beban blok = menit tertimbang fraksi cadangan HR (HRR):
   sum(2 mnt * max(0, (bpm - RHR)) / (HRmaks - RHR)) atas slot
   valid non-aktivitas. Warna dikalibrasi PERSONAL per blok:
   robust z terhadap distribusi blok yang sama pada seluruh
   riwayat (median & MAD x1,4826, mesin yang sama dengan
   baselines.py proyek): z < 0,5 ringan (hijau);
   0,5 <= z < 1,5 sedang (kuning); z >= 1,5 berat (merah).
6. Cakupan pengukuran dilaporkan per blok dan per hari.

CLI: python3 ambient_strain_v2_shadow.py --out hasil.json
"""
import argparse
import collections
import json
import statistics
import sqlite3
import sys
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import ambient_strain as amb  # noqa: E402

JKT = ZoneInfo("Asia/Jakarta")
SLOT = timedelta(minutes=2)
CAKUPAN_MIN_TERUKUR = 0.50       # blok boleh dinilai bila >= 50%
CAKUPAN_MAKS_NONWEAR = 0.20      # klaim non-wear: cakupan <= 20%
CELAH_NONWEAR_MENIT = 120        # dan celah absent >= 120 menit
AMBANG_DUGAAN_AKTIVITAS = 150    # bpm; ~77% HRmaks 195
DUGAAN_SUSTAINED_MENIT = 30      # lari berkelanjutan >= 30 menit
DUGAAN_SUSTAINED_MEDIAN = 120    # dengan median bpm >= 120 (tenis
                                 # tercatat user: rata-rata 109-124)
Z_KUNING, Z_MERAH = 0.5, 1.5


def load_hr_raw():
    """Payload dailyHeartRate terakhir per tanggal dari raw store."""
    idx = [json.loads(l) for l in open(ROOT / "raw" / "index.jsonl")
           if l.strip()]
    best = {}
    for r in idx:
        if "dailyHeartRate" not in r["endpoint"]:
            continue
        d = (r.get("params") or {}).get("date") or r.get("data_start")
        if d and (d not in best or r["fetched_at"] > best[d][0]):
            best[d] = (r["fetched_at"], r["file"])
    out = {}
    for d, (_, f) in best.items():
        try:
            p = json.load(open(ROOT / "raw" / f))
        except Exception:
            continue
        valid, nulls = {}, {}
        for pair in p.get("heartRateValues") or []:
            if isinstance(pair, (list, tuple)) and len(pair) >= 2:
                t = datetime.fromtimestamp(pair[0] / 1000, JKT)
                if pair[1] is not None and pair[1] > 0:
                    valid[t] = int(pair[1])
                else:
                    nulls[t] = True
        out[d] = (valid, nulls)
    return out


def robust_z_params(values):
    med = statistics.median(values)
    mad = statistics.median([abs(v - med) for v in values])
    return med, mad


def warna_dari_z(z, nilai, sorted_vals):
    if z is not None:
        return "berat" if z >= Z_MERAH else \
            "sedang" if z >= Z_KUNING else "ringan"
    # MAD = 0: fallback persentil personal p50/p85
    n = len(sorted_vals)
    p50 = sorted_vals[int(0.50 * (n - 1))]
    p85 = sorted_vals[int(0.85 * (n - 1))]
    return "berat" if nilai > p85 else \
        "sedang" if nilai > p50 else "ringan"


def hitung(db_path=None, tanpa_malam=False):
    cfg = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
    hr_maks = (cfg.get("pribadi") or {}).get("hrMaks") or 195
    conn = sqlite3.connect(
        f"file:{db_path or (ROOT / 'history.db')}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    daily = {r["date"]: dict(r) for r in conn.execute(
        "SELECT date, resting_hr, bb_drained, stress_avg FROM daily "
        "ORDER BY date")}
    acts = collections.defaultdict(list)
    for r in conn.execute(
            "SELECT name, start_local, duration_seconds FROM activities "
            "WHERE COALESCE(deleted_in_garmin,0)=0"):
        if r["start_local"]:
            acts[r["start_local"][:10]].append(
                (r["name"], r["start_local"], r["duration_seconds"]))
    conn.close()
    hr_raw = load_hr_raw()
    blocks = [b for b in amb.BLOCKS
              if not (tanpa_malam and b["id"] == "malam")]

    mentah = {}   # (date, block) -> dict ukur
    for d in sorted(daily):
        dd = datetime.fromisoformat(d).date()
        rhr = daily[d].get("resting_hr")
        valid, nulls = hr_raw.get(d, ({}, {}))
        ranges = amb._exclusion_ranges(acts.get(d, [])).get(d, [])
        for blk in blocks:
            bs = datetime.combine(dd, blk["start"], JKT)
            be = datetime.combine(dd, blk["end"], JKT)
            slots, t = [], bs
            while t < be:
                slots.append(t)
                t += SLOT
            # keadaan per slot: excl / valid(bpm) / null / absent
            slotinfo = []
            for t in slots:
                if amb._in_exclusion(t, ranges):
                    slotinfo.append(("excl", None))
                elif t in valid:
                    slotinfo.append(("valid", valid[t]))
                elif t in nulls:
                    slotinfo.append(("null", None))
                else:
                    slotinfo.append(("absent", None))
            # dugaan aktivitas: bpm sangat tinggi sesaat, ATAU lari
            # berkelanjutan >= 30 mnt dengan median >= 120 bpm
            # (pola olahraga tak tercatat, mis. tenis tanpa rekam)
            for i, (kind, bpm) in enumerate(slotinfo):
                if kind == "valid" and bpm >= AMBANG_DUGAAN_AKTIVITAS:
                    slotinfo[i] = ("dugaan", bpm)
            i = 0
            perlu = DUGAAN_SUSTAINED_MENIT // 2
            while i < len(slotinfo):
                if slotinfo[i][0] != "valid":
                    i += 1
                    continue
                j = i
                while j < len(slotinfo) and slotinfo[j][0] == "valid":
                    j += 1
                if j - i >= perlu:
                    med = statistics.median(
                        b for _, b in slotinfo[i:j])
                    if med >= DUGAAN_SUSTAINED_MEDIAN:
                        for k in range(i, j):
                            slotinfo[k] = ("dugaan", slotinfo[k][1])
                i = j
            n_tot = n_excl = n_valid = n_null = n_dugaan = 0
            beban = 0.0
            menit_zona_tinggi = 0
            run = longest_absent = 0
            for kind, bpm in slotinfo:
                if kind == "excl":
                    n_excl += 1
                    run = 0
                    continue
                n_tot += 1
                if kind == "valid":
                    run = 0
                    n_valid += 1
                    if rhr is not None and hr_maks > rhr:
                        beban += 2 * max(0.0, (bpm - rhr)
                                         / (hr_maks - rhr))
                    if bpm >= 0.7 * hr_maks:
                        menit_zona_tinggi += 2
                elif kind == "dugaan":
                    run = 0
                    n_dugaan += 1
                elif kind == "null":
                    run = 0
                    n_null += 1
                else:
                    run += 2
                    longest_absent = max(longest_absent, run)
            penyebut = 2 * n_tot
            bukti_pakai = 2 * (n_valid + n_null + n_dugaan)
            cakupan = (bukti_pakai / penyebut) if penyebut else 0.0
            mentah[(d, blk["id"])] = {
                "beban": round(beban, 1),
                "menit_valid": 2 * n_valid,
                "menit_null": 2 * n_null,
                "menit_dugaan_aktivitas": 2 * n_dugaan,
                "menit_tidak_diketahui": penyebut - bukti_pakai,
                "menit_eksklusi": 2 * n_excl,
                "cakupan": round(cakupan, 3),
                "celah_absent_terpanjang": longest_absent,
                "menit_zona_tinggi": menit_zona_tinggi,
                "penyebut_menit": penyebut,
            }
    # kalibrasi personal per blok dari blok terukur
    kal = {}
    for blk in blocks:
        vals = [m["beban"] for (d, b), m in mentah.items()
                if b == blk["id"] and m["cakupan"] >= CAKUPAN_MIN_TERUKUR]
        if vals:
            med, mad = robust_z_params(vals)
            kal[blk["id"]] = {"median": round(med, 1),
                              "mad": round(mad, 1), "n": len(vals),
                              "sorted": sorted(vals)}
    hasil = {}
    for (d, bid), m in mentah.items():
        if m["penyebut_menit"] == 0:
            status = "excluded"
        elif (m["cakupan"] <= CAKUPAN_MAKS_NONWEAR
                and m["celah_absent_terpanjang"] >= CELAH_NONWEAR_MENIT
                and m["menit_null"] == 0):
            status = "kemungkinan_tidak_dipakai"
        elif m["cakupan"] < CAKUPAN_MIN_TERUKUR:
            status = "tidak_diketahui"
        else:
            k = kal[bid]
            z = None
            if k["mad"] > 0:
                z = (m["beban"] - k["median"]) / (1.4826 * k["mad"])
            status = warna_dari_z(z, m["beban"], k["sorted"])
            m["z"] = round(z, 2) if z is not None else None
        m["status"] = status
        hasil.setdefault(d, {"blok": {}})["blok"][bid] = m
    # agregat hari
    beban_hari, cak_hari = {}, {}
    for d, rec in hasil.items():
        bs = [m for m in rec["blok"].values()
              if m["status"] in ("ringan", "sedang", "berat")]
        tot_pen = sum(m["penyebut_menit"] for m in rec["blok"].values())
        tot_bukti = tot_pen - sum(m["menit_tidak_diketahui"]
                                  for m in rec["blok"].values())
        cak_hari[d] = round(tot_bukti / tot_pen, 3) if tot_pen else 0.0
        beban_hari[d] = round(sum(m["beban"] for m in bs), 1) if bs \
            else None
    hari_terukur = [v for d, v in beban_hari.items()
                    if v is not None and cak_hari[d] >= 0.5]
    med_h = mad_h = None
    sorted_h = sorted(hari_terukur)
    if hari_terukur:
        med_h, mad_h = robust_z_params(hari_terukur)
    for d, rec in hasil.items():
        rec["beban_hari"] = beban_hari[d]
        rec["cakupan_hari"] = cak_hari[d]
        rec["menit_tidak_diketahui_hari"] = sum(
            m["menit_tidak_diketahui"] for m in rec["blok"].values())
        rec["menit_dugaan_aktivitas_hari"] = sum(
            m["menit_dugaan_aktivitas"] for m in rec["blok"].values())
        if beban_hari[d] is None or cak_hari[d] < 0.5:
            rec["warna_hari"] = "tidak_diketahui"
        else:
            z = ((beban_hari[d] - med_h) / (1.4826 * mad_h)
                 if mad_h and mad_h > 0 else None)
            rec["z_hari"] = round(z, 2) if z is not None else None
            rec["warna_hari"] = warna_dari_z(z, beban_hari[d], sorted_h)
    return {"kalibrasi_blok": {k: {kk: vv for kk, vv in v.items()
                                   if kk != "sorted"}
                               for k, v in kal.items()},
            "kalibrasi_hari": {"median": round(med_h, 1) if med_h else None,
                               "mad": round(mad_h, 1) if mad_h else None,
                               "n": len(hari_terukur)},
            "hari": hasil}


def main():
    ap = argparse.ArgumentParser(description="Ambient Strain v2 shadow")
    ap.add_argument("--out", default=None)
    ap.add_argument("--tanpa-malam", action="store_true")
    args = ap.parse_args()
    r = hitung(tanpa_malam=args.tanpa_malam)
    if args.out:
        Path(args.out).write_text(json.dumps(r, ensure_ascii=False,
                                              indent=1))
    dist = collections.Counter()
    for rec in r["hari"].values():
        for m in rec["blok"].values():
            dist[m["status"]] += 1
    print("distribusi status blok v2:", dict(dist))
    print("distribusi warna hari:",
          dict(collections.Counter(
              rec["warna_hari"] for rec in r["hari"].values())))
    print("kalibrasi:", r["kalibrasi_blok"], r["kalibrasi_hari"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
