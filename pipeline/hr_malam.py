#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Blok snapshot `hrMalam` — SI-26 Detak jantung malam dari seri
per menit (keputusan user 2026-12-03 11:49 WIB; D142-G; pemilik
System R&D; prasyarat SI-18 selesai lebih dulu di ronde yang
sama).

RUMUSAN YANG DILAKSANAKAN (registri SI-26, riset menyeluruh
2026-12-03 butir 6A): metrik turunan dari seri detak per menit
(tabel hr_series) yang dibatasi ke jendela tidur utama:
- median detak malam (kokoh terhadap artefak titik), dan
- minimum malam bergulir pendek (rata-rata bergulir 3 titik
  berurutan terkecil; titik seri berjarak ±2 menit, jadi ±5
  menit — menahan satu titik artefak rendah),
di-baseline-kan terhadap kebiasaan 28 hari seperti HRV
(median malam-malam valid jendela 28 hari sebelumnya).

GERBANG KELAYAKAN PER MALAM (syarat keras registri, dibangun
di atas gerbang malam SI-18): nilai satu malam HANYA ada bila
(1) malam valid menurut SI-18 — tidur utama tercatat
(sleep_seconds + jam mulai/selesai hadir); (2) seri detak
benar-benar menutupi jendela tidur malam itu: >= 30 titik di
dalam jendela, rentang titik pertama–terakhir >= 80% durasi
jendela, dan celah antartitik terbesar <= 30 menit. Malam yang
gagal gerbang -> tidak ada nilai (absen jujur), tidak ditebak
dan tidak dipinjam dari malam lain.

KEJUJURAN DATA: blok terbit dengan statusData "belum cukup" +
alasan bila malam target gagal gerbang atau malam valid
baseline < minimum (minSampel konfigurasi baseline proyek).
Nilai malam target yang LOLOS gerbangnya sendiri tetap terbit
di malamTarget walau perbandingannya belum cukup (pengukuran
satu malam itu terbukti; yang belum ada hanya pembandingnya) —
posisi/label/selisih wajib None pada keadaan itu. Keadaan
nyata 2026-12-03: jendela tidur (sleep_start/end_local) baru
tersimpan sejak 2026-11-20, jadi baseline 28 hari baru memuat
13 malam valid — blok menyala penuh begitu jendela bergeser
satu malam lagi. Deterministik dari isi history.db; murni
baca.
"""
import statistics
from datetime import date, datetime, timedelta

JENDELA_BASELINE_HARI = 28
MIN_TITIK = 30
MIN_CAKUPAN_PERSEN = 80.0
GAP_MAKS_MENIT = 30.0
TITIK_GULIR_MIN = 3


def _parse_iso(s):
    if not s:
        return None
    try:
        return datetime.fromisoformat(str(s))
    except ValueError:
        return None


def _cfg_min_sampel(cfg):
    import config_store
    baku = config_store.FACTORY_DEFAULTS["baseline"]
    aktif = (cfg or {}).get("baseline") or {}
    return int(aktif.get("minSampel", baku["minSampel"]))


def _nilai_malam(conn, dstr):
    """Nilai HR satu malam + bukti gerbangnya; None bila baris
    tidur tidak ada. Mengembalikan dict dengan kunci 'lolos'
    (bool) dan 'alasan' bila tidak lolos."""
    r = conn.execute(
        "SELECT sleep_seconds, sleep_start_local, sleep_end_local"
        " FROM daily WHERE date = ?", (dstr,)).fetchone()
    if not r:
        return None
    detik, s_raw, e_raw = r
    mulai, selesai = _parse_iso(s_raw), _parse_iso(e_raw)
    if detik is None or mulai is None or selesai is None:
        return {"lolos": False,
                "alasan": "tidur utama malam itu tidak tercatat "
                          "lengkap (gerbang malam SI-18)"}
    ms0 = int(mulai.timestamp() * 1000)
    ms1 = int(selesai.timestamp() * 1000)
    if ms1 <= ms0:
        return {"lolos": False,
                "alasan": "jendela tidur tidak sah (selesai <= "
                          "mulai)"}
    pts = conn.execute(
        "SELECT epoch_ms, bpm FROM hr_series WHERE epoch_ms "
        "BETWEEN ? AND ? ORDER BY epoch_ms", (ms0, ms1)).fetchall()
    durasi_mnt = (ms1 - ms0) / 60000.0
    if len(pts) < MIN_TITIK:
        return {"lolos": False,
                "alasan": f"seri detak dalam jendela tidur hanya "
                          f"{len(pts)} titik (butuh >= {MIN_TITIK})",
                "nTitik": len(pts)}
    rentang_mnt = (pts[-1][0] - pts[0][0]) / 60000.0
    cakupan = rentang_mnt / durasi_mnt * 100.0 if durasi_mnt else 0.0
    gap_maks = max(
        (pts[i + 1][0] - pts[i][0]) / 60000.0
        for i in range(len(pts) - 1))
    if cakupan < MIN_CAKUPAN_PERSEN:
        return {"lolos": False,
                "alasan": f"seri detak hanya menutupi "
                          f"{cakupan:.0f}% jendela tidur (butuh "
                          f">= {MIN_CAKUPAN_PERSEN:.0f}%)",
                "nTitik": len(pts),
                "cakupanPersen": round(cakupan, 1)}
    if gap_maks > GAP_MAKS_MENIT:
        return {"lolos": False,
                "alasan": f"celah seri detak di dalam tidur "
                          f"{gap_maks:.0f} menit (maks "
                          f"{GAP_MAKS_MENIT:.0f})",
                "nTitik": len(pts),
                "cakupanPersen": round(cakupan, 1),
                "gapMaksMenit": round(gap_maks, 1)}
    bpms = [float(p[1]) for p in pts]
    median_bpm = statistics.median(bpms)
    if len(bpms) >= TITIK_GULIR_MIN:
        min_gulir = min(
            sum(bpms[i:i + TITIK_GULIR_MIN]) / TITIK_GULIR_MIN
            for i in range(len(bpms) - TITIK_GULIR_MIN + 1))
    else:
        min_gulir = min(bpms)
    return {"lolos": True,
            "tanggal": dstr,
            "medianBpm": round(median_bpm, 1),
            "minimumBergulirBpm": round(min_gulir, 1),
            "nTitik": len(pts),
            "cakupanPersen": round(cakupan, 1),
            "gapMaksMenit": round(gap_maks, 1),
            "jendelaMulai": s_raw, "jendelaSelesai": e_raw}


def compute_block(conn, cfg, target_iso):
    """Blok snapshot `hrMalam` untuk tanggal target ISO: nilai
    malam target (malam bertanggal target) + baseline 28 hari."""
    target = date.fromisoformat(target_iso)
    min_sampel = _cfg_min_sampel(cfg)
    blok = {
        "versi": 1,
        "target": target_iso,
        "statusData": "belum cukup",
        "alasan": None,
        "gerbang": {"minTitik": MIN_TITIK,
                    "minCakupanPersen": MIN_CAKUPAN_PERSEN,
                    "gapMaksMenit": GAP_MAKS_MENIT,
                    "aturan": "malam valid SI-18 (tidur utama "
                              "tercatat) + seri detak menutupi "
                              "jendela tidur malam itu"},
        "malamTarget": None,
        "baseline": {"hari": JENDELA_BASELINE_HARI,
                     "malamValid": 0,
                     "malamMinimum": min_sampel,
                     "medianBpm": None, "sdRobustBpm": None},
        "selisihMedianBpm": None,
        "posisi": None,
        "label": None,
        "catatan": ("Detak malam dihitung sendiri dari seri "
                    "detak per menit selama tidur utama — "
                    "pasangan transparan bagi HRV, melengkapi "
                    "detak istirahat versi Garmin yang "
                    "definisinya milik vendor."),
        "metode": ("Median = nilai tengah semua titik detak di "
                   "dalam jendela tidur utama. Minimum bergulir "
                   "= rata-rata 3 titik berurutan terkecil "
                   "(titik berjarak ±2 menit, jadi ±5 menit). "
                   "Baseline = median median-malam malam valid "
                   "28 hari sebelumnya; posisi terhadap baseline "
                   "± sd robust (MAD x 1,4826), konvensi yang "
                   "sama dengan mesin baseline proyek."),
    }
    malam = _nilai_malam(conn, target_iso)
    if malam is None or not malam.get("lolos"):
        blok["alasan"] = (
            (malam or {}).get("alasan")
            or "tidak ada catatan tidur untuk tanggal target")
        if malam:
            blok["malamTarget"] = {
                k: malam.get(k) for k in
                ("tanggal", "nTitik", "cakupanPersen",
                 "gapMaksMenit") if malam.get(k) is not None}
        return blok
    blok["malamTarget"] = {
        k: malam[k] for k in
        ("tanggal", "medianBpm", "minimumBergulirBpm", "nTitik",
         "cakupanPersen", "gapMaksMenit", "jendelaMulai",
         "jendelaSelesai")}
    medians = []
    for i in range(1, JENDELA_BASELINE_HARI + 1):
        d = (target - timedelta(days=i)).isoformat()
        m = _nilai_malam(conn, d)
        if m and m.get("lolos"):
            medians.append(m["medianBpm"])
    blok["baseline"]["malamValid"] = len(medians)
    if len(medians) < min_sampel:
        blok["alasan"] = (
            f"malam valid baseline hanya {len(medians)} "
            f"(butuh >= {min_sampel})")
        return blok
    base = statistics.median(medians)
    mad = statistics.median([abs(v - base) for v in medians])
    sd = mad * 1.4826
    selisih = round(malam["medianBpm"] - base, 1)
    if sd > 0 and malam["medianBpm"] > base + sd:
        posisi = "di atas kebiasaanmu"
    elif sd > 0 and malam["medianBpm"] < base - sd:
        posisi = "di bawah kebiasaanmu"
    else:
        posisi = "dalam kebiasaanmu"
    blok.update({
        "statusData": "cukup",
        "baseline": {"hari": JENDELA_BASELINE_HARI,
                     "malamValid": len(medians),
                     "malamMinimum": min_sampel,
                     "medianBpm": round(base, 1),
                     "sdRobustBpm": round(sd, 2)},
        "selisihMedianBpm": selisih,
        "posisi": posisi,
        "label": (f"Detak median malam ini "
                  f"{malam['medianBpm']:.0f} bpm — {posisi} "
                  f"(kebiasaanmu {base:.0f} bpm)."),
    })
    return blok
