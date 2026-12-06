#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-25 (D140-G) — Penjaga pergeseran kecil menetap (CUSUM/EWMA
residu) dalam MODE BAYANGAN.

Lapisan pembanding bayangan bagi ruptures (titik perubahan):
diagram kendali CUSUM dua sisi atas residu z harian HRV / detak
istirahat / respirasi terhadap baseline median+MAD 28 hari
bergulir — menangkap pergeseran kecil yang MENETAP (mis. RHR
naik/turun beberapa bpm selama berminggu-minggu) yang lolos
dari radar harian.

ATURAN MODE BAYANGAN (keras):
- Modul ini HANYA menghitung + mencatat ke substrat belajar
  (docs/learning/CUSUM_BAYANGAN.json). Ia TIDAK menulis
  snapshot, TIDAK mengubah vonis/tampilan/blok apa pun, dan
  TIDAK dipanggil jalur sinkron. Menampilkan hasilnya ke user
  adalah keputusan lanjutan terpisah.
- Kalibrasi alarm-palsu retrospektif pada seluruh riwayat yang
  ada memakai gerbang statistik proyek yang sama (D108-G/
  D109-G): sebuah alarm dinyatakan TERKONFIRMASI hanya bila
  jendela sesudah alarm (14 hari) vs sebelumnya (28 hari)
  berbeda dengan CI 95% bootstrap selisih median yang tidak
  menyentuh 0 DAN p Mann-Whitney sesudah koreksi FDR < 0,05
  DAN arahnya konsisten dengan arah alarm. Alarm yang tidak
  terkonfirmasi dihitung sebagai alarm palsu kalibrasi.
- Ambang h dipilih dari kisi {3, 4, 5, 6} (satuan z, k = 0,5):
  h terkecil yang (1) nol alarm palsu pada data yang ada dan
  (2) tetap menangkap peristiwa rujukan ruptures. Bila tidak
  ada h yang memenuhi, vonis kalibrasi = BELUM LOLOS dan
  bayangan tetap tidak tampil (gugur tanpa ditampilkan).
- Bila venv statistik tidak tersedia, kalibrasi dicatat
  TIDAK TERKALIBRASI (degradasi jujur D108-G) — bukan lolos.

Semua angka dihitung kode dari history.db. Pustaka standar
saja di jalur utama; uji Mann-Whitney + bootstrap lewat
jembatan stat_venv (pingouin) seperti gerbang pola.
"""
import json
import statistics
from datetime import date, timedelta
from pathlib import Path

import stat_venv

VERSI = 1
JENDELA = 28
MIN_SAMPEL = 14
K_REF = 0.5
KISI_H = (3.0, 4.0, 5.0, 6.0)
ALPHA_FDR = 0.05
METRIK = {
    "hrv": "hrv_last_night",
    "rhr": "resting_hr",
    "respirasi": "respirasi_tidur",
}
# Peristiwa rujukan: titik perubahan resmi ruptures saat ini
# (RHR bergeser turun mulai 2026-11-19; median 52,5 -> 48,0;
# aturan >= 3/5 konfigurasi, D108-G). Dipakai HANYA sebagai
# pembanding kesepakatan bayangan, bukan kebenaran eksternal.
RUJUKAN_RUPTURES = {"metrik": "rhr", "tanggal": "2026-11-19",
                    "arah": "turun", "medianSebelum": 52.5,
                    "medianSesudah": 48.0}
TOLERANSI_SEPAKAT_HARI = 12

SUBSTRAT = (Path(__file__).resolve().parent.parent / "docs" / "learning"  # WP-3: akar proyek
            / "CUSUM_BAYANGAN.json")


def _seri_harian(conn):
    return conn.execute(
        "SELECT date, hrv_last_night, resting_hr, respirasi_tidur"
        " FROM daily ORDER BY date").fetchall()


def _residu_z(baris, kolom_idx, jendela=JENDELA,
              min_sampel=MIN_SAMPEL):
    """Residu z harian: (nilai - median jendela 28 hari
    sebelumnya) / sd robust (MAD x 1,4826) jendela yang sama.
    Hari tanpa cukup sampel / sd 0 dilewati (tidak ditebak)."""
    out = []
    for i, r in enumerate(baris):
        nilai = r[kolom_idx]
        if nilai is None:
            continue
        j = [float(baris[k][kolom_idx])
             for k in range(max(0, i - jendela), i)
             if baris[k][kolom_idx] is not None]
        if len(j) < min_sampel:
            continue
        med = statistics.median(j)
        mad = statistics.median([abs(v - med) for v in j])
        sd = mad * 1.4826
        if sd == 0:
            continue
        out.append({"tanggal": r[0], "nilai": float(nilai),
                    "median28": round(med, 3), "sd": round(sd, 3),
                    "z": (float(nilai) - med) / sd})
    return out


def _cusum(residu, k=K_REF):
    """CUSUM dua sisi atas seri residu; mengembalikan seri
    dengan sPlus/sMinus per hari."""
    sp = sm = 0.0
    out = []
    for e in residu:
        sp = max(0.0, sp + e["z"] - k)
        sm = min(0.0, sm + e["z"] + k)
        out.append({**e, "sPlus": round(sp, 3),
                    "sMinus": round(sm, 3)})
    return out


def _deteksi_alarm(seri, h, k=K_REF):
    """Alarm CUSUM: penyeberangan pertama |S| > h; sesudah alarm
    kedua jumlah diatur ulang (restart) agar satu pergeseran
    menghasilkan satu alarm."""
    sp = sm = 0.0
    alarm = []
    for e in seri:
        sp = max(0.0, sp + e["z"] - k)
        sm = min(0.0, sm + e["z"] + k)
        if sp > h:
            alarm.append({"tanggal": e["tanggal"], "arah": "naik",
                          "s": round(sp, 2)})
            sp = sm = 0.0
        elif sm < -h:
            alarm.append({"tanggal": e["tanggal"],
                          "arah": "turun", "s": round(sm, 2)})
            sp = sm = 0.0
    return alarm


def _ewma_maks(residu, lam=0.2):
    """Ringkasan EWMA residu z (lambda 0,2): nilai |EWMA|
    terbesar + tanggalnya — bahan pembanding, tanpa vonis."""
    ew = 0.0
    maks = (0.0, None)
    for e in residu:
        ew = lam * e["z"] + (1 - lam) * ew
        if abs(ew) > abs(maks[0]):
            maks = (ew, e["tanggal"])
    return {"lambda": lam, "maksAbs": round(abs(maks[0]), 2),
            "tanggalMaks": maks[1],
            "nilaiAkhir": round(ew, 2)}


_KODE_VENV = r"""
import json, sys
import numpy as np
import pingouin as pg

with open(sys.argv[1], encoding="utf-8") as f:
    muatan = json.load(f)
rng = np.random.default_rng(20261203)
per = {}
p_mentah = []
for a in muatan["alarm"]:
    pre = np.array(a["pre"], dtype=float)
    post = np.array(a["post"], dtype=float)
    try:
        _df = pg.mwu(pre, post)
        _kolom = "p_val" if "p_val" in _df.columns else "p-val"
        p = float(_df[_kolom].iloc[0])
    except Exception:
        p = None
    # Bootstrap CI 95% selisih median (post - pre).
    try:
        difs = []
        for _ in range(2000):
            b1 = rng.choice(pre, size=len(pre), replace=True)
            b2 = rng.choice(post, size=len(post), replace=True)
            difs.append(np.median(b2) - np.median(b1))
        lo, hi = np.percentile(difs, [2.5, 97.5])
        ci = [float(lo), float(hi)]
        selisih = float(np.median(post) - np.median(pre))
    except Exception:
        ci, selisih = None, None
    per[a["kunci"]] = {"pMentah": p, "ciSelisihMedian": ci,
                       "selisihMedian": selisih}
    p_mentah.append(p)
# Koreksi FDR Benjamini-Hochberg atas seluruh keluarga alarm.
valid = [(i, p) for i, p in enumerate(p_mentah) if p is not None]
p_fdr = [None] * len(p_mentah)
if valid:
    urut = sorted(valid, key=lambda t: t[1])
    m = len(urut)
    jalan = 1.0
    for peringkat in range(m, 0, -1):
        i, p = urut[peringkat - 1]
        jalan = min(jalan, p * m / peringkat)
        p_fdr[i] = min(1.0, jalan)
for (kunci, e), pf in zip(per.items(), p_fdr):
    e["pFdr"] = pf
print(json.dumps({"perAlarm": per,
                  "versi": {"pingouin": pg.__version__}}))
"""


def _kalibrasi(conn, alarm_semua):
    """Gerbang proyek atas jendela alarm: alarm_semua = daftar
    {kunci, metrik, tanggal, arah}. Mengembalikan
    {tersedia, perAlarm: {kunci: {terkonfirmasi, ...}}}."""
    if not alarm_semua:
        return {"tersedia": True, "perAlarm": {}}
    baris = {r[0]: r for r in _seri_harian(conn)}
    tanggal_urut = sorted(baris)
    muatan = {"alarm": []}
    for a in alarm_semua:
        t = date.fromisoformat(a["tanggal"])
        pre_t = [(t - timedelta(days=i)).isoformat()
                 for i in range(28, 0, -1)]
        post_t = [(t + timedelta(days=i)).isoformat()
                  for i in range(0, 14)]
        idx = {"hrv": 1, "rhr": 2, "respirasi": 3}[a["metrik"]]
        pre = [float(baris[d][idx]) for d in pre_t
               if d in baris and baris[d][idx] is not None]
        post = [float(baris[d][idx]) for d in post_t
                if d in baris and baris[d][idx] is not None]
        muatan["alarm"].append({"kunci": a["kunci"], "pre": pre,
                                "post": post})
    try:
        mentah = stat_venv.jalankan(_KODE_VENV, muatan)
    except stat_venv.VenvTidakTersedia as e:
        return {"tersedia": False, "alasan": str(e), "perAlarm": {}}
    per = {}
    for a in alarm_semua:
        e = (mentah.get("perAlarm") or {}).get(a["kunci"]) or {}
        ci = e.get("ciSelisihMedian")
        pf = e.get("pFdr")
        selisih = e.get("selisihMedian")
        arah_ok = (selisih is not None and
                   ((a["arah"] == "naik" and selisih > 0) or
                    (a["arah"] == "turun" and selisih < 0)))
        terkonfirmasi = bool(
            ci and (ci[0] > 0 or ci[1] < 0)
            and pf is not None and pf < ALPHA_FDR and arah_ok)
        per[a["kunci"]] = {
            "terkonfirmasi": terkonfirmasi,
            "selisihMedian": (round(selisih, 2)
                              if selisih is not None else None),
            "ciSelisihMedian": ([round(ci[0], 2), round(ci[1], 2)]
                                if ci else None),
            "pFdr": pf}
    return {"tersedia": True, "perAlarm": per,
            "paket": mentah.get("versi")}


def hitung_bayangan(conn):
    """Hitung bayangan CUSUM atas seluruh data yang ada.
    Murni baca — tidak menulis apa pun."""
    baris = _seri_harian(conn)
    residu = {}
    alarm_kisi = {}
    for nama, kolom in METRIK.items():
        idx = {"hrv_last_night": 1, "resting_hr": 2,
               "respirasi_tidur": 3}[kolom]
        residu[nama] = _residu_z(baris, idx)
        alarm_kisi[nama] = {str(h): _deteksi_alarm(residu[nama], h)
                            for h in KISI_H}
    # Kalibrasi: nilai SETIAP alarm pada SETIAP h dengan gerbang
    # yang sama (satu keluarga FDR per h agar perbandingan adil).
    kal_per_h = {}
    for h in KISI_H:
        semua = []
        for nama in METRIK:
            for j, a in enumerate(alarm_kisi[nama][str(h)]):
                semua.append({"kunci": f"{nama}|{h}|{j}",
                              "metrik": nama, **a})
        kal = _kalibrasi(conn, semua)
        kal_per_h[h] = (kal, semua)
    # Pilih h: terkecil dengan nol alarm palsu (bila kalibrasi
    # tersedia) DAN menangkap rujukan ruptures.
    tgl_rujukan = date.fromisoformat(RUJUKAN_RUPTURES["tanggal"])
    pilihan = None
    rincian_h = {}
    for h in KISI_H:
        kal, semua = kal_per_h[h]
        palsu = []
        if kal["tersedia"]:
            for a in semua:
                e = kal["perAlarm"].get(a["kunci"]) or {}
                if not e.get("terkonfirmasi"):
                    palsu.append(a["kunci"])
        menangkap = any(
            a["metrik"] == RUJUKAN_RUPTURES["metrik"]
            and a["arah"] == RUJUKAN_RUPTURES["arah"]
            and abs((date.fromisoformat(a["tanggal"])
                     - tgl_rujukan).days) <= TOLERANSI_SEPAKAT_HARI
            for a in semua)
        rincian_h[str(h)] = {
            "jumlahAlarm": len(semua),
            "jumlahAlarmPalsu": (len(palsu)
                                 if kal["tersedia"] else None),
            "menangkapRujukan": menangkap,
            "kalibrasiTersedia": kal["tersedia"]}
        if (pilihan is None and kal["tersedia"] and not palsu
                and menangkap):
            pilihan = h
    if not any(kal_per_h[h][0]["tersedia"] for h in KISI_H):
        vonis = "TIDAK TERKALIBRASI"
    elif pilihan is not None:
        vonis = "LOLOS"
    else:
        vonis = "BELUM LOLOS"
    per_metrik = {}
    for nama in METRIK:
        entri = {"jumlahResidu": len(residu[nama]),
                 "ewma": _ewma_maks(residu[nama]),
                 "alarmPerH": {}}
        for h in KISI_H:
            kal, _s = kal_per_h[h]
            daftar = []
            for j, a in enumerate(alarm_kisi[nama][str(h)]):
                e = (kal["perAlarm"].get(f"{nama}|{h}|{j}")
                     if kal["tersedia"] else None)
                daftar.append({
                    **a,
                    "terkonfirmasi": (e or {}).get("terkonfirmasi"),
                    "selisihMedian": (e or {}).get("selisihMedian"),
                    "ciSelisihMedian": (e or {}).get(
                        "ciSelisihMedian"),
                    "pFdr": (e or {}).get("pFdr")})
            entri["alarmPerH"][str(h)] = daftar
        per_metrik[nama] = entri
    # Kesepakatan vs ruptures pada h terpilih (atau h terkecil).
    h_lapor = pilihan if pilihan is not None else KISI_H[0]
    alarm_rhr = alarm_kisi["rhr"][str(h_lapor)]
    dekat = [a for a in alarm_rhr
             if a["arah"] == RUJUKAN_RUPTURES["arah"]
             and abs((date.fromisoformat(a["tanggal"])
                      - tgl_rujukan).days) <= TOLERANSI_SEPAKAT_HARI]
    return {
        "versi": VERSI,
        "mode": "bayangan",
        "tampilKeUser": False,
        "dataDari": baris[0][0] if baris else None,
        "dataSampai": baris[-1][0] if baris else None,
        "jumlahHari": len(baris),
        "parameter": {"jendelaHari": JENDELA,
                      "minSampel": MIN_SAMPEL, "kReferensi": K_REF,
                      "kisiH": list(KISI_H),
                      "alphaFdr": ALPHA_FDR},
        "rujukanRuptures": RUJUKAN_RUPTURES,
        "rincianPerH": rincian_h,
        "hTerpilih": pilihan,
        "vonisKalibrasi": vonis,
        "kesepakatanRuptures": {
            "hDipakai": h_lapor,
            "alarmRhrDekatRujukan": dekat,
            "sepakat": bool(dekat),
            "catatan": ("CUSUM bayangan dibandingkan dengan "
                        "titik perubahan resmi ruptures; sepakat "
                        "= alarm searah dalam "
                        f"{TOLERANSI_SEPAKAT_HARI} hari dari "
                        "tanggal rujukan.")},
        "perMetrik": per_metrik,
        "catatan": ("Mode bayangan: hasil ini bahan penilaian "
                    "siklus berikutnya (Orchestrator + AI "
                    "Engineer & Insight). Tidak ada vonis/tampilan "
                    "yang berubah; menampilkan ke user = "
                    "keputusan terpisah."),
    }


def jalankan_dan_catat(conn, path=SUBSTRAT):
    """Hitung + tulis catatan bayangan ke substrat belajar."""
    hasil = hitung_bayangan(conn)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    import sqlite3
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h = jalankan_dan_catat(_conn)
    finally:
        _conn.close()
    print(f"CUSUM bayangan: vonis kalibrasi {_h['vonisKalibrasi']}; "
          f"h terpilih {_h['hTerpilih']}; sepakat ruptures "
          f"{_h['kesepakatanRuptures']['sepakat']}; tercatat di "
          f"{SUBSTRAT}")
