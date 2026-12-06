#!/usr/bin/env python3
"""Analisis audit strain/recovery/sports/completeness — Gayuh BioLab Graph.

READ-ONLY terhadap history.db (mode=ro). Semua angka di
audit_sec_strain.md berasal dari output skrip ini.
Jalankan: python3 docs/research/analysis_strain.py
Mengimpor modul produksi (strain_recovery, wave1_features) TANPA
memodifikasinya, agar rumus yang diuji = rumus yang berjalan.
"""
import json
import math
import sqlite3
import statistics
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import strain_recovery as sr  # noqa: E402
import wave1_features as w1  # noqa: E402

DB = ROOT / "history.db"
START = date(2026, 10, 1)
END = date(2026, 12, 1)
HR_MAKS = 195  # config.json pribadi.hrMaks (dibaca di bawah bila ada)


def pct(n, d):
    return round(100.0 * n / d, 1) if d else None


def stats(vals):
    v = sorted(vals)
    if not v:
        return {"n": 0, "min": None, "median": None, "mean": None,
                "maks": None}
    return {"n": len(v), "min": round(v[0], 3),
            "median": round(statistics.median(v), 3),
            "mean": round(statistics.mean(v), 3),
            "maks": round(v[-1], 3)}


def acwr_uncoupled(loads, day):
    """Lawan coupled: akut 7 hari (day-6..day) / rata-rata 21 hari
    SEBELUM jendela akut (day-27..day-7). Jendela total sama 28 hari,
    akut TIDAK ikut kronis. Fallback 1,0 bila kronis 0 (analog coupled).
    """
    def mean(d0, d1):
        vals = [loads.get((d0 + timedelta(days=i)).isoformat(), 0.0)
                for i in range((d1 - d0).days + 1)]
        return sum(vals) / len(vals) if vals else 0.0
    chronic = mean(day - timedelta(days=27), day - timedelta(days=7))
    if chronic == 0:
        return 1.0
    acute = mean(day - timedelta(days=6), day)
    return acute / chronic


def acwr_uncoupled_28(loads, day):
    """Varian kedua: akut 7 hari / rata-rata 28 hari sebelum akut
    (day-34..day-7). Untuk uji sensitivitas definisi jendela."""
    def mean(d0, d1):
        vals = [loads.get((d0 + timedelta(days=i)).isoformat(), 0.0)
                for i in range((d1 - d0).days + 1)]
        return sum(vals) / len(vals) if vals else 0.0
    chronic = mean(day - timedelta(days=34), day - timedelta(days=7))
    if chronic == 0:
        return 1.0
    return mean(day - timedelta(days=6), day) / chronic


def zone(acwr):
    if acwr < 0.8:
        return "<0.8"
    if acwr <= 1.3:
        return "0.8-1.3"
    return ">1.3"


def narasi_zone(acwr):
    """Cabang narasi sports_summary._ai_insight untuk satu ACWR."""
    if acwr < 0.8:
        return "di bawah kebiasaan (ruang tambah beban)"
    if acwr <= 1.3:
        return "dalam kisaran (seimbang)"
    return "di atas kebiasaan (waspada lelah)"


def main():
    try:
        cfg = json.loads((ROOT / "config.json").read_text())
        hr_maks = (cfg.get("pribadi") or {}).get("hrMaks") or HR_MAKS
        th_cfg = cfg.get("kelengkapan") or {}
        kebutuhan8 = (cfg.get("pribadi") or {}).get("kebutuhanTidurJam")
    except Exception:
        hr_maks, th_cfg, kebutuhan8 = HR_MAKS, {}, None
    conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    out = {"hrMaks": hr_maks, "kebutuhanTidurConfig": kebutuhan8,
           "thresholdsConfig": th_cfg}

    # ---------- beban & ACWR ----------
    loads, skipped = sr.daily_loads(
        conn, START - timedelta(days=40), END, hr_maks)
    out["aktivitasTanpaHrDilewati"] = skipped
    hari = [START + timedelta(days=i)
            for i in range((END - START).days + 1)]
    out["nHariKalender"] = len(hari)
    beban = [loads.get(d.isoformat(), 0.0) for d in hari]
    out["bebanHarian"] = stats(beban)
    out["hariTanpaBeban"] = sum(1 for v in beban if v == 0.0)
    out["hariBerbeban"] = sum(1 for v in beban if v > 0)
    # aktivitas mentah
    acts = conn.execute(
        "SELECT COUNT(*), SUM(CASE WHEN avg_hr IS NULL AND max_hr IS NULL"
        " THEN 1 ELSE 0 END), MAX(max_hr), MAX(avg_hr),"
        " SUM(CASE WHEN max_hr > 200 THEN 1 ELSE 0 END),"
        " SUM(CASE WHEN avg_hr > 200 THEN 1 ELSE 0 END)"
        " FROM activities WHERE COALESCE(deleted_in_garmin,0)=0"
    ).fetchone()
    out["aktivitas"] = {"total": acts[0], "tanpaHrKeduanya": acts[1],
                        "maxHrMaks": acts[2], "avgHrMaks": acts[3],
                        "nMaxHrDiAtas200": acts[4],
                        "nAvgHrDiAtas200": acts[5]}
    out["dailyMaxHrMaks"] = conn.execute(
        "SELECT MAX(max_hr) FROM daily").fetchone()[0]
    out["hrOutlierBatasConfig"] = (cfg.get("pribadi") or {}).get(
        "hrOutlierBatas")

    acwr_c, acwr_u, acwr_u28 = [], [], []
    fallback_c = 0
    for d in hari:
        # deteksi fallback coupled persis kode: <7 hari berbeban di
        # jendela kronis 28 hari ATAU rata-rata kronis 0
        loaded = sum(1 for i in range(28)
                     if loads.get((d - timedelta(days=i)).isoformat(),
                                  0.0) > 0)
        chron = sum(loads.get((d - timedelta(days=i)).isoformat(), 0.0)
                    for i in range(28)) / 28.0
        if loaded < 7 or chron == 0:
            fallback_c += 1
        acwr_c.append(sr.compute_acwr(loads, d))
        acwr_u.append(acwr_uncoupled(loads, d))
        acwr_u28.append(acwr_uncoupled_28(loads, d))
    out["acwrCoupled"] = stats(acwr_c)
    out["acwrUncoupled21"] = stats(acwr_u)
    out["acwrFallbackCoupledHari"] = fallback_c
    out["acwrZonaCoupled"] = dict(Counter(zone(v) for v in acwr_c))
    out["acwrZonaCoupledPct"] = {
        k: pct(v, len(acwr_c)) for k, v in
        Counter(zone(v) for v in acwr_c).items()}
    out["acwrZonaUncoupled21"] = dict(Counter(zone(v) for v in acwr_u))
    out["acwrTetapFallback1"] = sum(1 for v in acwr_c if v == 1.0)
    # distribusi TANPA hari fallback (konstanta 1,0 bukan pengukuran)
    nonfb = [v for d, v in zip(hari, acwr_c)
             if not (sum(1 for i in range(28)
                         if loads.get((d - timedelta(days=i)).isoformat(),
                                      0.0) > 0) < 7)]
    out["acwrCoupledNonFallback"] = stats(nonfb)
    out["acwrZonaCoupledNonFallback"] = dict(Counter(zone(v)
                                                      for v in nonfb))
    out["acwrFallbackTanggal"] = [
        d.isoformat() for d in hari
        if sum(1 for i in range(28)
               if loads.get((d - timedelta(days=i)).isoformat(), 0.0)
               > 0) < 7]

    # sensitivitas 14 hari terakhir: 2026-11-18..2026-12-01
    last14 = hari[-14:]
    sens = []
    berubah = 0
    for d in last14:
        c = sr.compute_acwr(loads, d)
        u = acwr_uncoupled(loads, d)
        u28 = acwr_uncoupled_28(loads, d)
        ganti = zone(c) != zone(u)
        if ganti:
            berubah += 1
        sens.append({"tanggal": d.isoformat(), "coupled": round(c, 3),
                     "uncoupled21": round(u, 3),
                     "uncoupled28": round(u28, 3),
                     "selisihU21minusC": round(u - c, 3),
                     "zonaCoupled": zone(c), "zonaUncoupled": zone(u),
                     "narasiBerubah": ganti})
    out["sensitivitas14Hari"] = sens
    out["sensitivitasRingkasan"] = {
        "hariZonaBerubah": berubah, "dariHari": len(last14),
        "selisihAbsMaks": max(abs(s["selisihU21minusC"]) for s in sens),
        "selisihAbsMedian": round(statistics.median(
            [abs(s["selisihU21minusC"]) for s in sens]), 3)}

    # ---------- kuadran & label kesiapan ----------
    # derived_daily tersimpan hanya untuk tanggal yang pernah dihitung
    # baselines (jendela target bergulir); catat cakupannya apa adanya.
    cov = conn.execute(
        "SELECT MIN(date), MAX(date), COUNT(DISTINCT date)"
        " FROM derived_daily").fetchone()
    out["derivedCakupan"] = {"dari": cov[0], "sampai": cov[1],
                             "nTanggal": cov[2]}
    zmap = {}
    for dstr, metric, z in conn.execute(
            "SELECT date, metric, z_score FROM derived_daily"):
        zmap.setdefault(dstr, {})[metric] = z
    points = []
    for d in hari:
        iso = d.isoformat()
        zm = zmap.get(iso, {})
        # strain memakai metrik hrv/tidur/stres dari derived_daily
        p = sr.day_point(iso, sr.compute_acwr(loads, d),
                         sr.trimp_48h_z(loads, d),
                         zm.get("hrv"), zm.get("tidur"), zm.get("stres"))
        points.append(p)
    raw_points = [dict(p) for p in points]  # salinan dalam: hysteresis
    # memutasi dict titik, jadi label mentah harus dibekukan dulu
    sr.apply_hysteresis(points)
    valid = [p for p in points if p["valid"]]
    out["kuadran"] = {
        "nValid": len(valid), "nInvalid": len(points) - len(valid),
        "distribusiMentah": dict(Counter(
            p["quadrant"] for p in raw_points if p["valid"])),
        "distribusiSetelahHysteresis": dict(Counter(
            p["quadrant"] for p in points if p["valid"])),
        "tanggalValid": [p["date"] for p in valid]}
    flips = [{"tanggal": a["date"], "mentah": a["quadrant"],
              "final": b["quadrant"], "x": b["x"], "y": b["y"]}
             for a, b in zip(raw_points, points)
             if a["valid"] and a["quadrant"] != b["quadrant"]]
    out["hysteresisFlip"] = flips
    # sub-diagnosa hari valid terakhir per hari (debt semalam target 7,0)
    sleep_map = {r[0]: (None if r[1] is None else r[1] / 3600.0)
                 for r in conn.execute(
                     "SELECT date, sleep_seconds FROM daily")}
    subs = []
    for p in points:
        if not p["valid"]:
            continue
        jam = sleep_map.get(p["date"])
        debt = (round(max(0.0, 7.0 - jam), 1) if jam is not None
                else 0.0)
        subs.append(sr.sub_diagnosis(p["quadrant"], debt))
    out["subDiagnosisDistribusi"] = dict(Counter(subs))
    out["trajectorySeluruhJendelaValid"] = sr.trajectory_pattern(
        [p["quadrant"] for p in points])
    # titik menempel clamp x/y
    out["clampSentuh"] = {
        "xDiBatas": sum(1 for p in valid if p["x"] in (0.08, 0.92)),
        "yDiBatas": sum(1 for p in valid if p["y"] in (0.08, 0.92)),
        "xSamaDengan008": sum(1 for p in valid if p["x"] == 0.08)}

    # snapshot terbit (bukti tampil)
    try:
        snap = json.loads((ROOT / "snapshot.json").read_text())
        ps = snap.get("physicalStrainNeuralRecovery") or {}
        out["snapshotStrain"] = {
            "target": ps.get("target"), "acwr": ps.get("acwr"),
            "sleepDebtHours": ps.get("sleepDebtHours"),
            "subDiagnosis": ps.get("subDiagnosis"),
            "trajectoryPattern": ps.get("trajectoryPattern"),
            "kuadran7Hari": [(d.get("date"), d.get("quadrant"))
                             for d in ps.get("days") or []]}
        out["snapshotSportsInsight"] = (
            snap.get("sportsSummary7d") or {}).get("aiInsight")
    except Exception as e:
        out["snapshotStrain"] = {"error": str(e)}

    # ---------- Sleep Debt lama vs F03 ----------
    seri = [(d.isoformat(), sleep_map.get(d.isoformat())) for d in hari]
    saldo_f03, riw_f03 = w1.hutang_tidur_saldo(seri, 8.0, 14.0)
    out["sleepDebt"] = {
        "lamaTargetJam": 7.0, "f03KebutuhanJam": 8.0,
        "f03ParuhWaktuHari": 14,
        "lamaHariTerakhir_2026-12-01": (
            round(max(0.0, 7.0 - sleep_map["2026-12-01"]), 1)
            if sleep_map.get("2026-12-01") is not None else None),
        "tidur_2026-12-01_jam": (
            None if sleep_map.get("2026-12-01") is None
            else round(sleep_map["2026-12-01"], 2)),
        "f03SaldoAkhir": saldo_f03,
        "f03DefisitSemalamKebutuhan8": (
            None if sleep_map.get("2026-12-01") is None else
            round(max(0.0, 8.0 - sleep_map["2026-12-01"]), 2)),
        "lamaDistribusi62Hari": stats(
            [max(0.0, 7.0 - v) if v is not None else 0.0
             for _, v in seri]),
        "lamaNolHari": sum(1 for _, v in seri
                           if v is None or v >= 7.0),
        "tidurNullHari": sum(1 for _, v in seri if v is None),
        "tidurMeanJam": round(statistics.mean(
            [v for _, v in seri if v is not None]), 2),
        "tidurMedianJam": round(statistics.median(
            [v for _, v in seri if v is not None]), 2),
        "tidurDiAtas7Hari": sum(1 for _, v in seri
                                if v is not None and v >= 7.0),
        "tidurDiAtas8Hari": sum(1 for _, v in seri
                                if v is not None and v >= 8.0)}

    # ---------- completeness (tersimpan) ----------
    comp = conn.execute(
        "SELECT status_siang, status_malam, jam_pakai_bangun,"
        " cakupan_bangun, jam_tidur, jam_bangun, proksi1_jam,"
        " proksi2_jam, date FROM completeness ORDER BY date").fetchall()
    out["completenessTersimpan"] = {
        "siang": dict(Counter(r[0] for r in comp)),
        "malam": dict(Counter(r[1] for r in comp)),
        "jamPakai": stats([r[2] for r in comp if r[2] is not None]),
        "cakupan": stats([r[3] for r in comp if r[3] is not None]),
        "cakupanMaks": max((r[3] for r in comp if r[3] is not None),
                           default=None),
        "hariCakupanDiAtas090": sum(1 for r in comp
                                    if r[3] is not None and r[3] >= 0.90),
        "proksi1minusUtamaMedianJam": (
            round(statistics.median([r[6] - r[2] for r in comp
                                     if r[6] is not None
                                     and r[2] is not None]), 2)),
        "proksi2minusUtamaMedianJam": (
            round(statistics.median([r[7] - r[2] for r in comp
                                     if r[7] is not None
                                     and r[2] is not None]), 2))}
    # contoh hari nyata: PARSIAL terendah + hari cakupan tertinggi
    contoh = sorted([r for r in comp if r[3] is not None],
                    key=lambda r: r[3])
    out["completenessContoh"] = {
        "cakupanTerendah3": [
            {"tanggal": r[8], "statusSiang": r[0],
             "jamPakai": r[2], "cakupan": r[3], "jamTidur": r[4]}
            for r in contoh[:3]],
        "cakupanTertinggi3": [
            {"tanggal": r[8], "statusSiang": r[0],
             "jamPakai": r[2], "cakupan": r[3], "jamTidur": r[4]}
            for r in contoh[-3:]]}
    out["finality"] = dict(conn.execute(
        "SELECT status, COUNT(*) FROM date_finality GROUP BY 1"))
    # baseline lolos saringan: PENUH/STANDAR + FINAL (baselines.py)
    lolos = conn.execute(
        "SELECT COUNT(*) FROM completeness c JOIN date_finality f"
        " ON c.date=f.date WHERE c.status_siang IN ('PENUH','STANDAR')"
        " AND f.status='FINAL'").fetchone()[0]
    out["hariLolosBaseline"] = lolos
    # null harian kunci
    out["nullDaily"] = {c: conn.execute(
        f"SELECT COUNT(*) FROM daily WHERE {c} IS NULL").fetchone()[0]
        for c in ("sleep_seconds", "hrv_last_night", "stress_avg",
                  "resting_hr", "steps", "respirasi_tidur")}
    # mean vs median agregat mingguan F05-style (stress 7 hari terakhir)
    j7 = [r[0] for r in conn.execute(
        "SELECT stress_avg FROM daily WHERE date > '2026-11-24'"
        " AND stress_avg IS NOT NULL ORDER BY date")]
    out["meanVsMedianStres7Hari"] = {
        "mean": round(statistics.mean(j7), 2),
        "median": round(statistics.median(j7), 2), "n": len(j7)}
    # sports: sesi 7 hari terakhir snapshot target
    out["sesi7HariTerakhir"] = conn.execute(
        "SELECT COUNT(*) FROM activities WHERE"
        " substr(start_local,1,10) BETWEEN '2026-11-25' AND '2026-12-01'"
        " AND COALESCE(deleted_in_garmin,0)=0").fetchone()[0]
    conn.close()
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
