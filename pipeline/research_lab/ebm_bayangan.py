#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-46 tahap bayangan BERSYARAT (D154-G) — model kaca aditif
(EBM, Explainable Boosting Machine dari pustaka InterpretML)
atas pasangan metrik personal terpilih, dihitung LOKAL lewat
jembatan venv terisolasi ~/workspace/tools/ebm-venv (pola
stat_venv: kode dikirim sebagai teks, data sebagai JSON,
hasil kembali sebagai JSON; data user tidak keluar mesin).

Keluaran: substrat bayangan docs/learning/EBM_BAYANGAN.json
saja — TIDAK terbit, TIDAK tampil ke user. Tahap pakai-resmi
model ini adalah keputusan user terpisah.

SYARAT KERAS dari riset (dokumen RISET_TEKNOLOGI_AI_2026-12-03
butir SI-46 + kriteria Riley [A16]) yang ditegakkan di sini:
- fitur <= 4 per pasangan (dipakai 3);
- penyusutan kuat: laju belajar 0,02, TANPA interaksi,
  daun minimum 8 sampel, bin kasar 32, putaran maks 400;
- validasi tinggalkan-satu-keluar (LOO) penuh atas semua baris;
- head-to-head melawan pembanding sederhana pada data & lipatan
  yang sama: (a) prediktor median global, (b) prediktor
  belah-median atas fitur utama, (c) regresi linier univariat
  atas fitur utama;
- pasangan dinyatakan LAYAK hanya bila galat mutlak rata-rata
  (MAE) LOO model kaca < belah-median DAN < linier. Selain itu
  GUGUR untuk pasangan itu — vonis dihitung kode di modul ini
  dari angka mentah venv, bukan dinilai model bahasa.

Catatan data jujur: beban latihan per hari disimpan sebagai
menit intensitas + kalori aktif + langkah (kolom TRIMP per hari
tidak tersimpan sebagai kolom), jadi pasangan kedua memakai
ketiga ukuran beban tersimpan itu; dicatat apa adanya.
"""

import json
import os
import sqlite3
import subprocess
import tempfile
from datetime import date, datetime, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent  # WP-3: akar proyek (research_lab/ satu tingkat di bawahnya)
DB_PATH = BASE / "history.db"
SUBSTRAT_PATH = (BASE / "docs" / "learning"
                 / "EBM_BAYANGAN.json")
VENV_PYTHON_BAKU = (Path.home() / "workspace" / "tools"
                    / "ebm-venv" / "bin" / "python")
BATAS_DETIK = 900

HIPER = {
    "learning_rate": 0.02, "max_rounds": 400, "max_bins": 32,
    "min_samples_leaf": 8, "interactions": 0, "random_state": 42,
}


class EbmTidakTersedia(Exception):
    """Jembatan venv EBM tidak dapat dipakai ronde ini."""


def _python_venv():
    env = os.environ.get("GARMIN_EBM_VENV_PYTHON")
    if env:
        return Path(env)
    return VENV_PYTHON_BAKU


def _jalankan(kode, muatan):
    py = _python_venv()
    if not py.exists():
        raise EbmTidakTersedia(
            f"interpreter venv EBM tidak ditemukan di {py}")
    berkas = None
    try:
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False,
                encoding="utf-8") as f:
            json.dump(muatan, f)
            berkas = f.name
        proc = subprocess.run(
            [str(py), "-c", kode, berkas],
            capture_output=True, text=True, timeout=BATAS_DETIK)
    except subprocess.TimeoutExpired:
        raise EbmTidakTersedia(
            f"proses EBM melewati batas {BATAS_DETIK} detik")
    except OSError as e:
        raise EbmTidakTersedia(
            f"interpreter venv EBM tidak dapat dijalankan: {e}")
    finally:
        if berkas:
            try:
                os.unlink(berkas)
            except OSError:
                pass
    if proc.returncode != 0:
        raise EbmTidakTersedia(
            "proses EBM gagal: "
            + (proc.stderr or "")[-400:])
    try:
        return json.loads(proc.stdout)
    except ValueError:
        raise EbmTidakTersedia(
            "keluaran proses EBM bukan JSON sah")


_KODE_VENV = r"""
import json, sys
import numpy as np
from interpret.glassbox import ExplainableBoostingRegressor

muatan = json.load(open(sys.argv[1], encoding="utf-8"))
hiper = muatan["hiper"]


def buat_model():
    return ExplainableBoostingRegressor(
        learning_rate=hiper["learning_rate"],
        max_rounds=hiper["max_rounds"],
        max_bins=hiper["max_bins"],
        min_samples_leaf=hiper["min_samples_leaf"],
        interactions=hiper["interactions"],
        random_state=hiper["random_state"])


def mae(a, b):
    return float(np.mean(np.abs(np.asarray(a) - np.asarray(b))))


def rmse(a, b):
    d = np.asarray(a, dtype=float) - np.asarray(b, dtype=float)
    return float(np.sqrt(np.mean(d * d)))


def loo_pembanding(X, y, utama):
    n = len(y)
    p_med, p_belah, p_lin = [], [], []
    for i in range(n):
        mask = np.ones(n, dtype=bool)
        mask[i] = False
        Xtr, ytr = X[mask], y[mask]
        p_med.append(float(np.median(ytr)))
        ambang = float(np.median(Xtr[:, utama]))
        grup = Xtr[:, utama] > ambang
        if grup.all() or (~grup).all():
            p_belah.append(float(np.median(ytr)))
        else:
            p_belah.append(float(np.median(
                ytr[grup] if X[i, utama] > ambang
                else ytr[~grup])))
        x = Xtr[:, utama]
        A = np.vstack([x, np.ones(len(x))]).T
        coef, *_ = np.linalg.lstsq(A, ytr, rcond=None)
        p_lin.append(float(coef[0] * X[i, utama] + coef[1]))
    return p_med, p_belah, p_lin


def loo_ebm(X, y):
    n = len(y)
    pred = []
    for i in range(n):
        mask = np.ones(n, dtype=bool)
        mask[i] = False
        m = buat_model()
        m.fit(X[mask], y[mask])
        pred.append(float(m.predict(X[i:i + 1])[0]))
    return pred


def kurva_bentuk(X, y, n_grid=21, n_boot=8):
    model = buat_model()
    model.fit(X, y)
    median = np.median(X, axis=0)
    kurva = {}
    rng = np.random.default_rng(20261203)
    for j in range(X.shape[1]):
        lo, hi = np.percentile(X[:, j], [5, 95])
        grid = np.linspace(lo, hi, n_grid)
        dasar = np.tile(median, (n_grid, 1))
        dasar[:, j] = grid
        nilai = model.predict(dasar)
        boot = []
        for b in range(n_boot):
            idx = rng.integers(0, len(y), len(y))
            mb = buat_model()
            mb.fit(X[idx], y[idx])
            boot.append(mb.predict(dasar))
        boot = np.array(boot)
        kurva[str(j)] = {
            "grid": [round(float(v), 3) for v in grid],
            "nilai": [round(float(v), 3) for v in nilai],
            "pitaBawah": [round(float(v), 3) for v in
                          np.percentile(boot, 10, axis=0)],
            "pitaAtas": [round(float(v), 3) for v in
                         np.percentile(boot, 90, axis=0)],
        }
    return kurva


hasil = {}
for nama, pas in muatan["pasangan"].items():
    X = np.array(pas["X"], dtype=float)
    y = np.array(pas["y"], dtype=float)
    utama = int(pas["fiturUtama"])
    p_med, p_belah, p_lin = loo_pembanding(X, y, utama)
    p_ebm = loo_ebm(X, y)
    hasil[nama] = {
        "n": int(len(y)),
        "loo": {
            "medianGlobal": {"mae": mae(y, p_med),
                             "rmse": rmse(y, p_med)},
            "belahMedian": {"mae": mae(y, p_belah),
                            "rmse": rmse(y, p_belah)},
            "linier": {"mae": mae(y, p_lin),
                       "rmse": rmse(y, p_lin)},
            "ebm": {"mae": mae(y, p_ebm), "rmse": rmse(y, p_ebm)},
        },
        "kurva": kurva_bentuk(X, y),
    }
print(json.dumps(hasil))
"""


def _pasangan_data(conn):
    """Rakit dua pasangan kandidat dari tabel daily."""
    baris = conn.execute(
        "SELECT date, sleep_seconds, sleep_score, hrv_last_night,"
        " bb_max, intensity_total, calories_active, steps"
        " FROM daily ORDER BY date").fetchall()
    per_tanggal = {r[0]: r for r in baris}
    p1_X, p1_y, p1_tgl = [], [], []
    for tgl, r in sorted(per_tanggal.items()):
        if None in (r[1], r[2], r[3], r[4]):
            continue
        p1_X.append([r[1] / 3600.0, float(r[2]), float(r[3])])
        p1_y.append(float(r[4]))
        p1_tgl.append(tgl)
    p2_X, p2_y, p2_tgl = [], [], []
    for tgl, r in sorted(per_tanggal.items()):
        besok = (date.fromisoformat(tgl)
                 + timedelta(days=1)).isoformat()
        r2 = per_tanggal.get(besok)
        if r2 is None or None in (r[5], r[6], r[7], r2[3]):
            continue
        p2_X.append([float(r[5]), float(r[6]), float(r[7])])
        p2_y.append(float(r2[3]))
        p2_tgl.append(tgl)
    return {
        "tidur-ke-baterai-tubuh": {
            "fitur": ["durasi tidur malam itu (jam)",
                      "skor tidur malam itu",
                      "HRV malam itu (ms)"],
            "fiturUtama": 0,
            "target": "Body Battery tertinggi hari itu",
            "X": p1_X, "y": p1_y, "tanggal": p1_tgl,
        },
        "beban-ke-hrv-malam-berikut": {
            "fitur": ["menit intensitas hari itu",
                      "kalori aktif hari itu",
                      "langkah hari itu"],
            "fiturUtama": 0,
            "target": "HRV malam berikutnya (ms)",
            "X": p2_X, "y": p2_y, "tanggal": p2_tgl,
        },
    }


def hitung_dan_simpan(db_path=DB_PATH, substrat_path=SUBSTRAT_PATH):
    """Jalankan uji bayangan SI-46 dan tulis substratnya.
    Mengembalikan dict substrat. Bila venv tidak tersedia,
    substrat berstatus 'lewat' ditulis apa adanya (gagal
    terbuka, bukan disembunyikan)."""
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        pasangan = _pasangan_data(conn)
    finally:
        conn.close()
    substrat = {
        "si": "SI-46",
        "mode": "bayangan",
        "tampilKeUser": False,
        "dibuatPada": datetime.now().astimezone().isoformat(
            timespec="seconds"),
        "metode": (
            "Model kaca aditif EBM (InterpretML) di venv "
            "terisolasi; validasi tinggalkan-satu-keluar; "
            "pembanding median global / belah-median / linier "
            "univariat pada lipatan yang sama."),
        "hiperparameter": HIPER,
        "syaratLayak": (
            "MAE LOO model kaca < belah-median DAN < linier "
            "pada pasangan yang sama."),
        "pasangan": {},
    }
    muatan = {"hiper": HIPER, "pasangan": {
        nama: {"X": p["X"], "y": p["y"],
               "fiturUtama": p["fiturUtama"]}
        for nama, p in pasangan.items()}}
    try:
        hasil = _jalankan(_KODE_VENV, muatan)
    except EbmTidakTersedia as e:
        substrat["status"] = "lewat — tidak tersedia"
        substrat["alasanLewat"] = str(e)
        for nama, p in pasangan.items():
            substrat["pasangan"][nama] = {
                "n": len(p["y"]), "fitur": p["fitur"],
                "target": p["target"], "layak": None}
    else:
        substrat["status"] = "terhitung"
        for nama, p in pasangan.items():
            h = hasil[nama]
            loo = h["loo"]
            layak = (loo["ebm"]["mae"] < loo["belahMedian"]["mae"]
                     and loo["ebm"]["mae"] < loo["linier"]["mae"])
            substrat["pasangan"][nama] = {
                "n": h["n"], "fitur": p["fitur"],
                "target": p["target"],
                "rentangTanggal": [p["tanggal"][0],
                                   p["tanggal"][-1]],
                "loo": {k: {"mae": round(v["mae"], 3),
                            "rmse": round(v["rmse"], 3)}
                        for k, v in loo.items()},
                "layak": layak,
                "alasan": (
                    "MAE model kaca paling kecil di antara "
                    "pembanding sederhana — kurva bentuknya "
                    "layak dipertimbangkan ke tahap keputusan."
                    if layak else
                    "MAE model kaca TIDAK mengalahkan "
                    "pembanding sederhana — pasangan ini "
                    "gugur; model yang tidak mengalahkan "
                    "pembanding tidak dipakai."),
                "kurvaBentuk": {
                    p["fitur"][int(j)]: k
                    for j, k in h["kurva"].items()},
            }
    substrat_path.parent.mkdir(parents=True, exist_ok=True)
    with open(substrat_path, "w", encoding="utf-8") as f:
        json.dump(substrat, f, ensure_ascii=False, indent=1)
    return substrat


if __name__ == "__main__":
    s = hitung_dan_simpan()
    print(json.dumps(
        {k: (v.get("layak") if isinstance(v, dict) else v)
         for k, v in s["pasangan"].items()},
        ensure_ascii=False))
    print("status:", s["status"])
