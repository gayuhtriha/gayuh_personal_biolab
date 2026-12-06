#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-47 uji bayangan (D154-G) — model fondasi deret waktu
MOMENT-1-small (bobot terbuka resmi AutonLab, pustaka
momentfm) di venv terisolasi ~/workspace/tools/moment-venv.
Peran yang diuji HANYA deskriptif: menyematkan (embedding)
seri detak jantung intra-hari tiap hari lalu menilai
kemiripan antar-hari — BUKAN peramalan (peramalan atas data
user dilarang proyek ini dan model fondasi peramal sudah
ditolak pada risetnya).

KRITERIA LULUS — dinyatakan di sini SEBELUM model dijalankan
(dari dokumen RISET_TEKNOLOGI_AI_2026-12-03 butir SI-47),
tidak diubah sesudah melihat hasil:
  (a) waktu jalan total (muat model + embedding 64 hari +
      hitung kemiripan) <= 900 detik CPU di VM proyek;
  (b) kesepakatan peringkat kemiripan: korelasi peringkat
      Spearman rata-rata antara peringkat tetangga versi
      embedding MOMENT dan peringkat tetangga versi
      pembanding sederhana proyek (jarak atas fitur agregat
      harian) >= 0,50.
Vonis LULUS hanya bila (a) DAN (b) terpenuhi. Kalah cepat
atau kalah sepakat = GUGUR, dinyatakan apa adanya.

Masukan per hari: seri detak hari itu dirapikan ke 512 titik
(panjang masukan tetap MOMENT) dengan interpolasi linier /
pengambilan merata — dihitung kode di modul ini. Pembanding
sederhana: fitur agregat harian (rata-rata, simpangan baku,
min, maks, rata-rata per 4 jendela 6 jam) yang di-z-score
lalu dihitung jarak Euclidean-nya.

Keluaran: substrat bayangan docs/learning/MOMENT_BAYANGAN.json
saja — tidak terbit, tidak tampil. Bobot model diunduh sekali
ke cache di dalam venv (inferensi lokal sesudahnya); data
user tidak keluar mesin.
"""

import json
import os
import sqlite3
import subprocess
import tempfile
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent  # WP-3: akar proyek (research_lab/ satu tingkat di bawahnya)
DB_PATH = BASE / "history.db"
SUBSTRAT_PATH = (BASE / "docs" / "learning"
                 / "MOMENT_BAYANGAN.json")
VENV_PYTHON_BAKU = (Path.home() / "workspace" / "tools"
                    / "moment-venv" / "bin" / "python")
HF_CACHE = (Path.home() / "workspace" / "tools" / "moment-venv"
            / "hf-cache")
BATAS_PROSES_DETIK = 1800

# === KRITERIA (beku sebelum jalan; lihat docstring) ===
KRITERIA = {
    "batasWaktuTotalDetik": 900,
    "ambangSpearmanRataRata": 0.50,
    "model": "AutonLab/MOMENT-1-small",
    "panjangSeri": 512,
}

JKT = timezone(timedelta(hours=7))


class MomentTidakTersedia(Exception):
    """Jembatan venv MOMENT tidak dapat dipakai ronde ini."""


def _python_venv():
    env = os.environ.get("GARMIN_MOMENT_VENV_PYTHON")
    if env:
        return Path(env)
    return VENV_PYTHON_BAKU


def _resample_512(titik):
    """Ratakan seri (list bpm) menjadi tepat 512 titik:
    pengambilan merata bila lebih panjang, interpolasi linier
    bila lebih pendek."""
    n = len(titik)
    if n == 512:
        return [float(v) for v in titik]
    if n > 512:
        return [float(titik[round(i * (n - 1) / 511)])
                for i in range(512)]
    if n == 1:
        return [float(titik[0])] * 512
    hasil = []
    for i in range(512):
        pos = i * (n - 1) / 511
        a = int(pos)
        b = min(a + 1, n - 1)
        frac = pos - a
        hasil.append(float(titik[a]) * (1 - frac)
                     + float(titik[b]) * frac)
    return hasil


def _fitur_agregat(conn):
    """Per tanggal: seri mentah + fitur agregat pembanding."""
    baris = conn.execute(
        "SELECT date, epoch_ms, bpm FROM hr_series"
        " ORDER BY date, epoch_ms").fetchall()
    per_hari = {}
    for tgl, epoch, bpm in baris:
        per_hari.setdefault(tgl, []).append((epoch, bpm))
    tanggal = sorted(per_hari)
    seri512, fitur, jumlah = {}, {}, {}
    for tgl in tanggal:
        titik = per_hari[tgl]
        nilai = [b for _, b in titik]
        seri512[tgl] = _resample_512(nilai)
        jumlah[tgl] = len(nilai)
        jendela = {0: [], 1: [], 2: [], 3: []}
        for epoch, bpm in titik:
            jam = datetime.fromtimestamp(epoch / 1000,
                                         tz=JKT).hour
            jendela[jam // 6].append(bpm)
        rata = sum(nilai) / len(nilai)
        var = sum((v - rata) ** 2 for v in nilai) / len(nilai)
        fitur[tgl] = [
            rata, var ** 0.5, float(min(nilai)),
            float(max(nilai)),
        ] + [(sum(jendela[j]) / len(jendela[j])
              if jendela[j] else rata) for j in range(4)]
    return tanggal, seri512, fitur, jumlah


_KODE_VENV = r"""
import json, sys, time
import numpy as np

muatan = json.load(open(sys.argv[1], encoding="utf-8"))
tanggal = muatan["tanggal"]
X = np.array(muatan["seri"], dtype=np.float32)[:, None, :]
F = np.array(muatan["fitur"], dtype=float)

t0 = time.perf_counter()
import torch
from momentfm import MOMENTPipeline
model = MOMENTPipeline.from_pretrained(
    muatan["model"],
    model_kwargs={"task_name": "embedding"})
model.init()
t_muat = time.perf_counter() - t0

t1 = time.perf_counter()
emb = None
potongan = []
for i in range(0, len(tanggal), 16):
    out = model(x_enc=torch.from_numpy(X[i:i + 16]))
    e = out.embeddings
    e = e.detach().cpu().numpy() if hasattr(e, "detach") else \
        np.asarray(e)
    if e.ndim == 3:
        e = e.mean(axis=1)
    potongan.append(e)
emb = np.concatenate(potongan, axis=0)
t_emb = time.perf_counter() - t1

# Kemiripan kosinus antar embedding.
norm = emb / np.maximum(
    np.linalg.norm(emb, axis=1, keepdims=True), 1e-12)
sim_m = norm @ norm.T
# Pembanding: jarak Euclidean atas fitur ter-z-score.
mu = F.mean(axis=0)
sd = F.std(axis=0)
sd[sd == 0] = 1.0
Z = (F - mu) / sd
d2 = ((Z[:, None, :] - Z[None, :, :]) ** 2).sum(axis=2)
sim_p = -np.sqrt(np.maximum(d2, 0.0))

n = len(tanggal)


def peringkat(sim):
    urut = np.argsort(-sim, axis=1)
    rank = np.empty_like(urut, dtype=float)
    for i in range(n):
        rank[i, urut[i]] = np.arange(n)
    return rank


def spearman(a, b):
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    a = a - a.mean()
    b = b - b.mean()
    den = float(np.sqrt((a * a).sum() * (b * b).sum()))
    return float((a * b).sum() / den) if den > 0 else 0.0


rm = peringkat(sim_m)
rp = peringkat(sim_p)
sph, top5 = [], []
for i in range(n):
    mask = np.ones(n, dtype=bool)
    mask[i] = False
    sph.append(spearman(rm[i, mask], rp[i, mask]))
    tetangga_m = [int(j) for j in np.argsort(-sim_m[i])
                  if j != i][:5]
    tetangga_p = [int(j) for j in np.argsort(-sim_p[i])
                  if j != i][:5]
    top5.append(len(set(tetangga_m) & set(tetangga_p)) / 5.0)

hasil = {
    "waktuMuatModelDetik": round(t_muat, 2),
    "waktuEmbeddingDetik": round(t_emb, 2),
    "dimensiEmbedding": int(emb.shape[1]),
    "spearmanRataRata": round(float(np.mean(sph)), 4),
    "spearmanMinimum": round(float(np.min(sph)), 4),
    "tumpangTindihTop5RataRata": round(float(np.mean(top5)), 4),
    "tetanggaMoment": {
        tanggal[i]: [tanggal[j] for j in
                     [int(k) for k in np.argsort(-sim_m[i])
                      if k != i][:5]]
        for i in range(n)},
    "tetanggaPembanding": {
        tanggal[i]: [tanggal[j] for j in
                     [int(k) for k in np.argsort(-sim_p[i])
                      if k != i][:5]]
        for i in range(n)},
}
print(json.dumps(hasil))
"""


def hitung_dan_simpan(db_path=DB_PATH, substrat_path=SUBSTRAT_PATH):
    """Jalankan uji bayangan SI-47 dan tulis substratnya.
    Kriteria dibaca dari konstanta KRITERIA (dinyatakan
    sebelum jalan). Mengembalikan dict substrat."""
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        tanggal, seri512, fitur, jumlah = _fitur_agregat(conn)
    finally:
        conn.close()
    substrat = {
        "si": "SI-47",
        "mode": "bayangan",
        "tampilKeUser": False,
        "dibuatPada": datetime.now().astimezone().isoformat(
            timespec="seconds"),
        "kriteriaDinyatakanSebelumJalan": KRITERIA,
        "jumlahHari": len(tanggal),
        "jumlahTitikMentah": int(sum(jumlah.values())),
        "metode": (
            "Embedding MOMENT-1-small atas seri detak per hari "
            "(512 titik) di venv terisolasi; kemiripan kosinus; "
            "pembanding jarak Euclidean atas fitur agregat "
            "harian ter-z-score; kesepakatan diukur dengan "
            "korelasi peringkat Spearman antar peringkat "
            "tetangga + tumpang tindih 5 tetangga teratas."),
    }
    muatan = {
        "model": KRITERIA["model"], "tanggal": tanggal,
        "seri": [seri512[t] for t in tanggal],
        "fitur": [fitur[t] for t in tanggal],
    }
    py = _python_venv()
    if not py.exists():
        substrat["status"] = "lewat — tidak tersedia"
        substrat["alasanLewat"] = (
            f"interpreter venv MOMENT tidak ditemukan di {py}")
        substrat["vonis"] = None
        _simpan(substrat, substrat_path)
        return substrat
    berkas = None
    try:
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False,
                encoding="utf-8") as f:
            json.dump(muatan, f)
            berkas = f.name
        env = dict(os.environ)
        env["HF_HOME"] = str(HF_CACHE)
        t0 = time.perf_counter()
        proc = subprocess.run(
            [str(py), "-c", _KODE_VENV, berkas],
            capture_output=True, text=True,
            timeout=BATAS_PROSES_DETIK, env=env)
        waktu_total = time.perf_counter() - t0
    except subprocess.TimeoutExpired:
        substrat["status"] = "gugur — melewati batas proses"
        substrat["vonis"] = "gugur"
        substrat["alasanGugur"] = (
            f"proses melewati batas {BATAS_PROSES_DETIK} detik")
        _simpan(substrat, substrat_path)
        return substrat
    finally:
        if berkas:
            try:
                os.unlink(berkas)
            except OSError:
                pass
    if proc.returncode != 0:
        substrat["status"] = "lewat — tidak tersedia"
        substrat["alasanLewat"] = (
            "proses MOMENT gagal: " + (proc.stderr or "")[-400:])
        substrat["vonis"] = None
        _simpan(substrat, substrat_path)
        return substrat
    hasil = json.loads(proc.stdout)
    substrat["hasil"] = {
        "waktuTotalDetik": round(waktu_total, 2),
        "waktuMuatModelDetik": hasil["waktuMuatModelDetik"],
        "waktuEmbeddingDetik": hasil["waktuEmbeddingDetik"],
        "dimensiEmbedding": hasil["dimensiEmbedding"],
        "spearmanRataRata": hasil["spearmanRataRata"],
        "spearmanMinimum": hasil["spearmanMinimum"],
        "tumpangTindihTop5RataRata":
            hasil["tumpangTindihTop5RataRata"],
    }
    lulus_waktu = (waktu_total
                   <= KRITERIA["batasWaktuTotalDetik"])
    lulus_sepakat = (hasil["spearmanRataRata"]
                     >= KRITERIA["ambangSpearmanRataRata"])
    substrat["lulusWaktu"] = lulus_waktu
    substrat["lulusKesepakatan"] = lulus_sepakat
    substrat["vonis"] = "lulus" if (lulus_waktu and lulus_sepakat) \
        else "gugur"
    if substrat["vonis"] == "gugur":
        sebab = []
        if not lulus_waktu:
            sebab.append(
                f"waktu total {waktu_total:.1f} dtk > batas "
                f"{KRITERIA['batasWaktuTotalDetik']} dtk")
        if not lulus_sepakat:
            sebab.append(
                f"Spearman rata-rata "
                f"{hasil['spearmanRataRata']} < ambang "
                f"{KRITERIA['ambangSpearmanRataRata']}")
        substrat["alasanGugur"] = "; ".join(sebab)
    # Contoh tetangga untuk beberapa hari terakhir (ringkas).
    substrat["contohTetangga"] = {
        t: {"moment": hasil["tetanggaMoment"][t],
            "pembanding": hasil["tetanggaPembanding"][t]}
        for t in tanggal[-5:]}
    substrat["status"] = "terhitung"
    _simpan(substrat, substrat_path)
    return substrat


def _simpan(substrat, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(substrat, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    s = hitung_dan_simpan()
    print("status:", s["status"], "| vonis:", s.get("vonis"))
    if "hasil" in s:
        print(json.dumps(s["hasil"], ensure_ascii=False))
    if s.get("alasanGugur"):
        print("alasan:", s["alasanGugur"])
