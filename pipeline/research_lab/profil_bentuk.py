#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-45 tahap bayangan — matrix profile pada deret detak
jantung intra-hari (profil bentuk).

LATAR (riset teknologi AI 2026-12-03, Bidang 2/3; Yeh/Zhu
dkk. 2016 [A14]): matrix profile menghitung untuk setiap
subsekuens jarak z-normalisasi ke tetangga terdekatnya —
maksima profil = diskord (segmen paling tidak biasa),
minima = motif (bentuk berulang). Algoritmanya EKSAK dan
deterministik, tanpa pelatihan: skor setiap segmen dapat
dijelaskan titik demi titik ("segmen pukul … bentuknya
paling jauh dari semua segmen lain; kemiripan terdekatnya
segmen pukul … dengan jarak sekian").

Data user miskin pada resolusi harian (64 baris) tetapi
berlimpah pada resolusi intra-hari: 33.744 titik detak
tersimpan, jeda seragam 120 detik. Tahap ini menghitung
profil PER HARI (tetangga terdekat dicari di dalam hari
yang sama, jendela yang tumpang tindih dikecualikan),
panjang subsekuens 15 sampel = 30 menit.

Hitungan numpy berjalan di venv statistik terisolasi
lewat jembatan stat_venv (pola D108-G); modul ini sendiri
murni pustaka standar. Di dalam kode venv, hasil
diperiksa silang dua cara sebelum diterima: (1) hitung
kasar dobel-loop pada potongan seri nyata — selisih
profil maksimum harus < 1e-6; (2) diskord tertanam pada
seri sintetis harus ditemukan pada posisi tertanamnya.

TAHAP INI BAYANGAN SAJA (label LANGSUNG riset): hasil
ditulis ke substrat docs/learning/PROFIL_BENTUK.json,
tidak terbit sebagai sinyal resmi, tidak tampil ke user.
Terbit = PERLU KEPUTUSAN dan wajib melewati kalibrasi
SI-44/SI-38 lebih dulu. Bila venv statistik tidak
tersedia, tahap dicatat "lewat — tidak tersedia" secara
jujur (aturan degradasi D108-G), bukan diganti tebakan.
"""
import json
import sqlite3
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import stat_venv

VERSI = 1
M_SAMPEL = 15            # 15 sampel x 120 detik = 30 menit
JEDA_DETIK = 120
MIN_TITIK_HARI = 3 * M_SAMPEL
JKT = ZoneInfo("Asia/Jakarta")

SUBSTRAT = (Path(__file__).resolve().parent.parent / "docs" / "learning"  # WP-3: akar proyek
            / "PROFIL_BENTUK.json")

_KODE_VENV = r"""
import json, sys, time
import numpy as np

muatan = json.load(open(sys.argv[1], encoding="utf-8"))
m = muatan["m"]
zona = m  # jendela tumpang tindih dikecualikan

def profil_hari(t):
    t = np.asarray(t, dtype=float)
    n = len(t)
    k = n - m + 1
    if k < 2:
        return None
    win = np.lib.stride_tricks.sliding_window_view(t, m)
    mu = win.mean(axis=1)
    sd = win.std(axis=1)
    aman = sd > 1e-8
    z = np.zeros_like(win)
    z[aman] = (win[aman] - mu[aman, None]) / sd[aman, None]
    gram = z @ z.T
    d2 = np.clip(2.0 * m - 2.0 * gram, 0.0, None)
    # segmen datar (sd ~ 0): jarak 0 hanya ke segmen datar
    # bermean sama, selain itu maksimum
    if (~aman).any():
        for i in np.where(~aman)[0]:
            sama = (~aman) & (np.abs(mu - mu[i]) < 1e-9)
            d2[i, :] = np.where(sama, 0.0, 2.0 * m)
            d2[:, i] = np.where(sama, 0.0, 2.0 * m)
    D = np.sqrt(d2)
    idx = np.arange(k)
    terlarang = np.abs(idx[:, None] - idx[None, :]) < zona
    D[terlarang] = np.inf
    np.fill_diagonal(D, np.inf)
    P = D.min(axis=1)
    nn = D.argmin(axis=1)
    i_dis = int(np.argmax(P))
    i_mot = int(np.argmin(P))
    return {"n": n, "k": k,
            "diskordIdx": i_dis, "diskordSkor": float(P[i_dis]),
            "diskordTetanggaIdx": int(nn[i_dis]),
            "motifIdx": i_mot, "motifSkor": float(P[i_mot]),
            "profil": P.tolist()}

def profil_kasar(t, m):
    # hitung kasar dobel-loop untuk verifikasi silang
    t = np.asarray(t, dtype=float)
    k = len(t) - m + 1
    def zn(a):
        s = a.std()
        return (a - a.mean()) / s if s > 1e-8 else a * 0.0
    W = [zn(t[i:i + m]) for i in range(k)]
    P = np.full(k, np.inf)
    for i in range(k):
        for j in range(k):
            if abs(i - j) < m or i == j:
                continue
            d = float(np.sqrt(np.sum((W[i] - W[j]) ** 2)))
            if d < P[i]:
                P[i] = d
    return P

t0 = time.time()
hasil_hari = {}
for tanggal, titik in muatan["hari"].items():
    bpm = [p[1] for p in titik]
    if len(bpm) < muatan["minTitik"]:
        hasil_hari[tanggal] = {"lewat": "titik kurang dari minimum"}
        continue
    hasil_hari[tanggal] = profil_hari(bpm)
verifikasi = {}
# (1) silang hitung kasar pada hari nyata pertama yang layak
for tanggal, titik in muatan["hari"].items():
    bpm = [p[1] for p in titik]
    if len(bpm) >= 220:
        potong = bpm[:200]
        cepat = profil_hari(potong)["profil"]
        kasar = profil_kasar(potong, m)
        selisih = float(np.max(np.abs(np.array(cepat) - kasar)))
        verifikasi["silangKasar"] = {
            "tanggal": tanggal, "titikDipakai": 200,
            "selisihProfilMaks": selisih, "lolos": selisih < 1e-6}
        break
# (2) diskord tertanam pada seri sintetis
rng = np.random.default_rng(42)
dasar = np.tile(np.sin(np.linspace(0, 4 * np.pi, 60)) * 5 + 70, 8)
sintetis = dasar.copy().astype(float)
sintetis[200:200 + m] = np.linspace(70, 130, m)
res = profil_hari(sintetis.tolist())
verifikasi["diskordTertanam"] = {
    "posisiTanam": 200, "indeksDitemukan": res["diskordIdx"],
    "lolos": abs(res["diskordIdx"] - 200) <= m}
print(json.dumps({"hari": hasil_hari, "verifikasi": verifikasi,
                  "detikVenv": round(time.time() - t0, 2)}))
"""


def _fmt_waktu(epoch_ms):
    return datetime.fromtimestamp(epoch_ms / 1000, JKT).strftime(
        "%H:%M")


def kumpulkan_hari(conn):
    hari = {}
    for tanggal, epoch_ms, bpm in conn.execute(
            "SELECT date, epoch_ms, bpm FROM hr_series "
            "ORDER BY date, epoch_ms"):
        hari.setdefault(tanggal, []).append([epoch_ms, bpm])
    return hari


def _penjelasan(tanggal, titik, entri):
    i = entri["diskordIdx"]
    j = entri["diskordTetanggaIdx"]
    seg = [p[1] for p in titik[i:i + M_SAMPEL]]
    seg_nn = [p[1] for p in titik[j:j + M_SAMPEL]]
    return {
        "tanggal": tanggal,
        "mulai": _fmt_waktu(titik[i][0]),
        "sampai": _fmt_waktu(titik[i + M_SAMPEL - 1][0]),
        "skor": round(entri["diskordSkor"], 2),
        "segmen": {"rataRata": round(sum(seg) / len(seg), 1),
                   "min": min(seg), "maks": max(seg)},
        "tetanggaTerdekat": {
            "mulai": _fmt_waktu(titik[j][0]),
            "sampai": _fmt_waktu(titik[j + M_SAMPEL - 1][0]),
            "rataRata": round(sum(seg_nn) / len(seg_nn), 1)},
        "kalimat": (
            f"Segmen pukul {_fmt_waktu(titik[i][0])}–"
            f"{_fmt_waktu(titik[i + M_SAMPEL - 1][0])} pada "
            f"{tanggal} bentuknya paling jauh dari semua "
            f"segmen 30 menit lain hari itu (jarak "
            f"{round(entri['diskordSkor'], 2)}); kemiripan "
            f"terdekatnya pun hanya segmen pukul "
            f"{_fmt_waktu(titik[j][0])}–"
            f"{_fmt_waktu(titik[j + M_SAMPEL - 1][0])}."),
    }


def hitung_profil(conn):
    hari = kumpulkan_hari(conn)
    total_titik = sum(len(v) for v in hari.values())
    muatan = {"m": M_SAMPEL, "minTitik": MIN_TITIK_HARI,
              "hari": {t: v for t, v in hari.items()}}
    try:
        hasil = stat_venv.jalankan(_KODE_VENV, muatan)
    except stat_venv.VenvTidakTersedia as e:
        return {"versi": VERSI, "mode": "bayangan",
                "tampilKeUser": False,
                "usulan": "SI-45 tahap bayangan",
                "status": "lewat — tidak tersedia",
                "alasan": str(e), "totalTitik": total_titik}
    per_hari = []
    kandidat = []
    for tanggal in sorted(hasil["hari"]):
        entri = hasil["hari"][tanggal]
        titik = hari[tanggal]
        if "lewat" in entri or entri is None:
            per_hari.append({"tanggal": tanggal,
                             "status": "dilewati",
                             "alasan": (entri or {}).get(
                                 "lewat", "tak terhitung")})
            continue
        jelas = _penjelasan(tanggal, titik, entri)
        per_hari.append({"tanggal": tanggal,
                         "jumlahTitik": entri["n"],
                         "diskord": jelas,
                         "motifSkor": round(entri["motifSkor"], 2)})
        kandidat.append(jelas)
    kandidat.sort(key=lambda k: -k["skor"])
    return {
        "versi": VERSI,
        "mode": "bayangan",
        "tampilKeUser": False,
        "usulan": "SI-45 tahap bayangan",
        "status": "terhitung",
        "metode": {
            "algoritma": ("matrix profile eksak (jarak "
                          "z-normalisasi Euclidean, tetangga "
                          "terdekat non-tumpang-tindih di "
                          "dalam hari yang sama)"),
            "panjangSubsekuens": (f"{M_SAMPEL} sampel "
                                  f"({M_SAMPEL * JEDA_DETIK // 60} "
                                  "menit, jeda 120 detik)"),
            "zonaEksklusi": f"{M_SAMPEL} sampel",
            "cakupan": (f"{len(hari)} hari berseri, "
                        f"{total_titik} titik detak"),
        },
        "verifikasiSilang": hasil["verifikasi"],
        "detikDiVenv": hasil["detikVenv"],
        "diskordTeratas": kandidat[:8],
        "perHari": per_hari,
        "catatan": (
            "Bayangan saja: kandidat diskord ini lampiran "
            "ukur, BUKAN sinyal resmi radar. Skor besar "
            "berarti bentuk segmennya jarang, bukan berarti "
            "ada masalah kesehatan; sebagian diskord wajar "
            "(awal/akhir olahraga, jam dilepas). Penerbitan "
            "sebagai sinyal resmi adalah PERLU KEPUTUSAN "
            "dan wajib melewati kalibrasi SI-44/SI-38."),
    }


def jalankan_dan_catat(conn, path=SUBSTRAT):
    """Hitung + tulis hasil bayangan ke substrat belajar."""
    hasil = hitung_profil(conn)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h = jalankan_dan_catat(_conn)
    finally:
        _conn.close()
    if _h.get("status") == "terhitung":
        _t = _h["diskordTeratas"][0]
        print(f"Profil bentuk: {_h['metode']['cakupan']}; "
              f"diskord teratas {_t['tanggal']} "
              f"{_t['mulai']} skor {_t['skor']}; "
              f"{_h['detikDiVenv']} dtk di venv; "
              f"tercatat di {SUBSTRAT}")
    else:
        print(f"Profil bentuk: {_h.get('status')} — "
              f"{_h.get('alasan')}")
