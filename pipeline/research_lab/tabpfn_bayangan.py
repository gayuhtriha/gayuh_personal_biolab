#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-66 tahap bayangan LANGSUNG (perintah user 2026-12-04 11:38
WIB) — uji bayangan TabPFN v2 (model fondasi tabular untuk
data kecil; Hollmann dkk., Nature 637:319-326, 2025) atas
tabel harian proyek, head-to-head melawan model kaca EBM
(Explainable Boosting Machine, SI-46) + pembanding sederhana,
pada lipatan tinggalkan-satu-keluar (LOO) yang IDENTIK untuk
semua model. Dikerjakan atas nama Computation (agen
perhitungan) + AI Engineer & Insight (agen penemu pola &
wawasan). Keluaran HANYA substrat bayangan
docs/learning/TABPFN_BAYANGAN.json — tidak terbit, tidak
tampil, tidak masuk gerbang resmi, tidak mengubah modul
pipeline apa pun.

LISENSI (diverifikasi dari sumber primer 2026-12-04 sebelum
pemasangan; rincian di docs/research/UJI_SI66_TABPFN_2026-12-04.md):
- Kode tabpfn: Apache License 2.0 (berkas LICENSE repositori
  GitHub PriorLabs/TabPFN; dikonfirmasi halaman PyPI tabpfn).
- Bobot TabPFN v2 (klasifikasi Prior-Labs/TabPFN-v2-clf dan
  regresi Prior-Labs/TabPFN-v2-reg di Hugging Face): Prior
  Labs License v1.1 (Mei 2025) = Apache 2.0 + Pasal 10
  kewajiban atribusi SAAT distribusi/publikasi; Pasal 10
  menegaskan benchmarking/pengujian internal tanpa komunikasi
  eksternal BUKAN distribusi dan tidak mewajibkan atribusi.
  Tidak ada larangan non-komersial pada bobot v2.
- Bobot versi lebih baru (2.5/3/3.5) berlisensi non-komersial
  terpisah dan TIDAK dipakai di sini; yang dipakai hanya
  paket tabpfn==2.2.1 yang bobot bakunya adalah v2.
Pemasangan terisolasi di ~/workspace/tools/tabpfn-venv (pola
jembatan venv proyek: data JSON masuk lewat berkas sementara,
hasil JSON keluar; data user tidak keluar mesin).

EMPAT TUGAS — semuanya deskriptif hari-yang-sama (pasangan
fitur-target pada BARIS HARI YANG SAMA). DILARANG peramalan
hari esok; DILARANG label diagnosis.
- REG-1 regresi: fitur tidur PERSIS pasangan 1 SI-46
  (durasi tidur jam, skor tidur, HRV malam itu) -> bb_max
  (Body Battery tertinggi hari itu).
- REG-2 regresi: fitur beban PERSIS pasangan 2 SI-46
  (menit intensitas, kalori aktif, langkah) -> hrv_last_night
  (HRV malam yang tercatat pada baris hari yang sama).
  CATATAN JUJUR: SI-46 memasangkan fitur beban hari D dengan
  HRV malam BERIKUTNYA (baris D+1); di sini pasangan digeser
  ke baris yang sama karena pagar SI-66 melarang peramalan
  hari esok — peubah fitur & targetnya sama, konstruksi
  pasangannya beda, dinyatakan apa adanya.
- CLS-1 klasifikasi: label zona Kesiapan yang dihitung kode
  proyek (kesiapan.py: Hijau 67-100, Kuning 34-66, Merah
  0-33 dari skor rumus blueprint) diramalkan dari fitur
  harian mentah hari yang sama. Ini uji KESEPAKATAN atas
  label terhitung, BUKAN penemuan pola baru. CATATAN
  KEBOCORAN FUNGSIONAL (dinyatakan apa adanya): label zona
  adalah fungsi deterministik dari sebagian fitur ini
  (HRV, detak istirahat, durasi tidur, beban) lewat baseline
  bergulir — kesepakatan tinggi memang diharapkan secara
  konstruksi; nilai ujinya adalah memeriksa apakah model
  fondasi dapat meniru fungsi terhitung itu dari fitur
  mentah, bukan membuktikan hubungan alamiah apa pun.
- CLS-2 klasifikasi: pita skor tidur dari fitur NON-tidur
  (stres rata-rata, langkah, menit intensitas, detak
  istirahat). PITA dinyatakan di kode ini SEBELUM jalan
  (tidak ada pita skor tidur di kode proyek): skor >= 80
  "tinggi", 60-79 "sedang", < 60 "rendah" (penggabungan
  pita Garmin excellent 90-100 + good 80-89 menjadi satu
  kelas "tinggi" agar kelas tidak terlalu langka).

PEMBANDING pada lipatan LOO yang identik:
- EBM regresor / EBM klasifikasi (jembatan ebm-venv yang
  ada; hiperparameter regresi persis SI-46; klasifikasi
  memakai penyusutan analog: laju belajar 0,02, putaran
  maks 400, bin 32, daun minimum 8, tanpa interaksi);
- regresi ridge (regresi) / regresi logistik (klasifikasi)
  dari scikit-learn, fitur diskalakan di dalam lipatan;
- prediktor median global (regresi) / kelas mayoritas
  (klasifikasi).

KRITERIA LAYAK — ditulis di kode ini SEBELUM model
dijalankan (konstanta KRITERIA di bawah; disiplin yang sama
dengan SI-47 yang menggugurkan MOMENT-small 0,4968 < 0,50
tanpa pembulatan):
- Per tugas, TabPFN "menang" bila regresi: MAE (galat mutlak
  rata-rata) LOO TabPFN <= MAE pembanding terbaik; atau
  klasifikasi: akurasi LOO TabPFN >= akurasi pembanding
  terbaik.
- TabPFN dinyatakan LAYAK keseluruhan hanya bila menang
  pada >= 3 dari 4 tugas DAN runtime total suite LOO
  <= 20 menit (1.200 detik; runtime = jumlah waktu dinding
  kedua proses venv model, termasuk muat pustaka — definisi
  konservatif, dinyatakan sebelum jalan).
Vonis per tugas & keseluruhan dihitung kode dari angka
mentah. Vonis kalah adalah hasil yang sah dan dicatat apa
adanya.
"""

import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent  # WP-3: akar proyek (research_lab/ satu tingkat di bawahnya)
DB_PATH = BASE / "history.db"
SUBSTRAT_PATH = (BASE / "docs" / "learning"
                 / "TABPFN_BAYANGAN.json")
TABPFN_VENV_PYTHON = (Path.home() / "workspace" / "tools"
                      / "tabpfn-venv" / "bin" / "python")
EBM_VENV_PYTHON = (Path.home() / "workspace" / "tools"
                   / "ebm-venv" / "bin" / "python")
BATAS_PROSES_DETIK = 2700

# === KRITERIA (beku sebelum jalan; lihat docstring) ===
KRITERIA = {
    "minTugasMenang": 3,
    "jumlahTugas": 4,
    "batasRuntimeSuiteDetik": 1200,
    "aturanRegresi": "MAE TabPFN <= MAE pembanding terbaik",
    "aturanKlasifikasi":
        "akurasi TabPFN >= akurasi pembanding terbaik",
}

# === PITA SKOR TIDUR CLS-2 (dinyatakan sebelum jalan) ===
PITA_SKOR_TIDUR = [
    (80, "tinggi"),
    (60, "sedang"),
    (0, "rendah"),
]

HIPER_EBM = {
    "learning_rate": 0.02, "max_rounds": 400, "max_bins": 32,
    "min_samples_leaf": 8, "interactions": 0, "random_state": 42,
}


def _pita_skor_tidur(skor):
    for ambang, nama in PITA_SKOR_TIDUR:
        if skor >= ambang:
            return nama
    return PITA_SKOR_TIDUR[-1][1]


class VenvTidakTersedia(Exception):
    """Jembatan venv tidak dapat dipakai ronde ini."""


def _jalankan_venv(python, kode, muatan, label):
    if not python.exists():
        raise VenvTidakTersedia(
            f"interpreter venv {label} tidak ditemukan di {python}")
    berkas = None
    try:
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False,
                encoding="utf-8") as f:
            json.dump(muatan, f)
            berkas = f.name
        t0 = time.perf_counter()
        proc = subprocess.run(
            [str(python), "-c", kode, berkas],
            capture_output=True, text=True,
            timeout=BATAS_PROSES_DETIK)
        dinding = time.perf_counter() - t0
    except subprocess.TimeoutExpired:
        raise VenvTidakTersedia(
            f"proses {label} melewati batas {BATAS_PROSES_DETIK} detik")
    except OSError as e:
        raise VenvTidakTersedia(
            f"interpreter venv {label} tidak dapat dijalankan: {e}")
    finally:
        if berkas:
            try:
                os.unlink(berkas)
            except OSError:
                pass
    if proc.returncode != 0:
        raise VenvTidakTersedia(
            f"proses {label} gagal: " + (proc.stderr or "")[-600:])
    try:
        return json.loads(proc.stdout), dinding
    except ValueError:
        raise VenvTidakTersedia(
            f"keluaran proses {label} bukan JSON sah")


_KODE_TABPFN_VENV = r"""
import json, sys, time
import numpy as np
from sklearn.linear_model import Ridge, LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from tabpfn import TabPFNRegressor, TabPFNClassifier

muatan = json.load(open(sys.argv[1], encoding="utf-8"))


def loo(fn_factory, X, y):
    n = len(y)
    pred = []
    for i in range(n):
        mask = np.ones(n, dtype=bool)
        mask[i] = False
        m = fn_factory()
        m.fit(X[mask], y[mask])
        p = m.predict(X[i:i + 1])
        pred.append(p[0])
    return np.array(pred)


hasil = {}
for nama, t in muatan["tugas"].items():
    X = np.array(t["X"], dtype=float)
    y = np.array(t["y"])
    entri = {}
    if t["jenis"] == "regresi":
        y = y.astype(float)
        t0 = time.perf_counter()
        reg = TabPFNRegressor(device="cpu")
        pred = []
        n = len(y)
        for i in range(n):
            mask = np.ones(n, dtype=bool)
            mask[i] = False
            reg.fit(X[mask], y[mask])
            pred.append(float(reg.predict(X[i:i + 1])[0]))
        entri["tabpfn"] = {
            "mae": float(np.mean(np.abs(y - np.array(pred)))),
            "detik": round(time.perf_counter() - t0, 2)}
        t0 = time.perf_counter()
        p_ridge = loo(lambda: make_pipeline(
            StandardScaler(), Ridge(alpha=1.0)), X, y)
        entri["ridge"] = {
            "mae": float(np.mean(np.abs(y - p_ridge))),
            "detik": round(time.perf_counter() - t0, 2)}
        t0 = time.perf_counter()
        med = []
        for i in range(n):
            mask = np.ones(n, dtype=bool)
            mask[i] = False
            med.append(float(np.median(y[mask])))
        entri["medianGlobal"] = {
            "mae": float(np.mean(np.abs(y - np.array(med)))),
            "detik": round(time.perf_counter() - t0, 2)}
    else:
        t0 = time.perf_counter()
        clf = TabPFNClassifier(device="cpu")
        pred = []
        n = len(y)
        for i in range(n):
            mask = np.ones(n, dtype=bool)
            mask[i] = False
            clf.fit(X[mask], y[mask])
            pred.append(clf.predict(X[i:i + 1])[0])
        entri["tabpfn"] = {
            "akurasi": float(np.mean(np.array(pred) == y)),
            "detik": round(time.perf_counter() - t0, 2)}
        t0 = time.perf_counter()
        p_log = loo(lambda: make_pipeline(
            StandardScaler(),
            LogisticRegression(max_iter=1000, C=1.0)), X, y)
        entri["logistik"] = {
            "akurasi": float(np.mean(p_log == y)),
            "detik": round(time.perf_counter() - t0, 2)}
        t0 = time.perf_counter()
        may = []
        for i in range(n):
            mask = np.ones(n, dtype=bool)
            mask[i] = False
            vals, counts = np.unique(y[mask], return_counts=True)
            may.append(vals[int(np.argmax(counts))])
        entri["kelasMayoritas"] = {
            "akurasi": float(np.mean(np.array(may) == y)),
            "detik": round(time.perf_counter() - t0, 2)}
    hasil[nama] = entri
print(json.dumps(hasil))
"""


_KODE_EBM_VENV = r"""
import json, sys, time
import numpy as np

muatan = json.load(open(sys.argv[1], encoding="utf-8"))
hiper = muatan["hiper"]
hasil = {}
for nama, t in muatan["tugas"].items():
    X = np.array(t["X"], dtype=float)
    y = np.array(t["y"])
    n = len(y)
    t0 = time.perf_counter()
    try:
        if t["jenis"] == "regresi":
            from interpret.glassbox import \
                ExplainableBoostingRegressor as EBM
            y = y.astype(float)
        else:
            from interpret.glassbox import \
                ExplainableBoostingClassifier as EBM
        pred = []
        for i in range(n):
            mask = np.ones(n, dtype=bool)
            mask[i] = False
            m = EBM(learning_rate=hiper["learning_rate"],
                    max_rounds=hiper["max_rounds"],
                    max_bins=hiper["max_bins"],
                    min_samples_leaf=hiper["min_samples_leaf"],
                    interactions=hiper["interactions"],
                    random_state=hiper["random_state"])
            m.fit(X[mask], y[mask])
            pred.append(m.predict(X[i:i + 1])[0])
        pred = np.array(pred)
        if t["jenis"] == "regresi":
            hasil[nama] = {"ebm": {
                "mae": float(np.mean(np.abs(y - pred))),
                "detik": round(time.perf_counter() - t0, 2)}}
        else:
            hasil[nama] = {"ebm": {
                "akurasi": float(np.mean(pred == y)),
                "detik": round(time.perf_counter() - t0, 2)}}
    except Exception as e:
        hasil[nama] = {"ebm": {
            "galat": f"{type(e).__name__}: {e}",
            "detik": round(time.perf_counter() - t0, 2)}}
print(json.dumps(hasil))
"""


def _label_kesiapan(conn):
    """Zona Kesiapan per tanggal dari kode proyek
    (kesiapan.compute_block, baca-saja; config dibaca tanpa
    migrasi/tulis). Mengembalikan {tanggal: zona}."""
    sys.path.insert(0, str(BASE))
    import config_store
    import kesiapan
    cfg = config_store.read_config(write_migration=False)
    zona = {}
    for (tgl,) in conn.execute(
            "SELECT date FROM daily ORDER BY date").fetchall():
        try:
            blok = kesiapan.compute_block(conn, cfg, tgl)
        except Exception:
            continue
        if blok.get("zona"):
            zona[tgl] = blok["zona"]
    return zona


def _rakit_tugas(conn):
    baris = conn.execute(
        "SELECT date, sleep_seconds, sleep_score, hrv_last_night,"
        " bb_max, intensity_total, calories_active, steps,"
        " stress_avg, resting_hr FROM daily ORDER BY date"
    ).fetchall()
    per = {r[0]: r for r in baris}
    # kolom: 0 tgl, 1 sleep_s, 2 sleep_score, 3 hrv, 4 bb_max,
    # 5 intensity, 6 cal_active, 7 steps, 8 stress, 9 rhr

    def lengkap(r, idx):
        return all(r[i] is not None for i in idx)

    tugas = {}

    X, y, tgl = [], [], []
    for t, r in sorted(per.items()):
        if lengkap(r, (1, 2, 3, 4)):
            X.append([r[1] / 3600.0, float(r[2]), float(r[3])])
            y.append(float(r[4]))
            tgl.append(t)
    tugas["REG-1"] = {
        "jenis": "regresi",
        "deskripsi": "fitur tidur (persis pasangan 1 SI-46) "
                      "-> Body Battery tertinggi hari yang sama",
        "fitur": ["durasi tidur malam itu (jam)",
                  "skor tidur malam itu",
                  "HRV malam itu (ms)"],
        "target": "bb_max (Body Battery tertinggi hari itu)",
        "X": X, "y": y, "tanggal": tgl,
    }

    X, y, tgl = [], [], []
    for t, r in sorted(per.items()):
        if lengkap(r, (5, 6, 7, 3)):
            X.append([float(r[5]), float(r[6]), float(r[7])])
            y.append(float(r[3]))
            tgl.append(t)
    tugas["REG-2"] = {
        "jenis": "regresi",
        "deskripsi": "fitur beban (persis pasangan 2 SI-46) "
                      "-> HRV malam tercatat pada baris hari "
                      "yang sama (bukan malam berikutnya; "
                      "lihat catatan konstruksi di docstring)",
        "fitur": ["menit intensitas hari itu",
                  "kalori aktif hari itu",
                  "langkah hari itu"],
        "target": "hrv_last_night (HRV malam itu, ms)",
        "X": X, "y": y, "tanggal": tgl,
    }

    zona = _label_kesiapan(conn)
    kode_zona = {"Merah": 0, "Kuning": 1, "Hijau": 2}
    X, y, tgl = [], [], []
    for t, r in sorted(per.items()):
        if t in zona and lengkap(r, (7, 9, 8, 4, 1, 2, 3, 5, 6)):
            X.append([float(r[7]), float(r[9]), float(r[8]),
                      float(r[4]), r[1] / 3600.0, float(r[2]),
                      float(r[3]), float(r[5]), float(r[6])])
            y.append(kode_zona[zona[t]])
            tgl.append(t)
    from collections import Counter
    tugas["CLS-1"] = {
        "jenis": "klasifikasi",
        "deskripsi": "zona Kesiapan terhitung kode proyek "
                      "(kesiapan.py) dari fitur harian mentah "
                      "hari yang sama — uji kesepakatan atas "
                      "label terhitung; label adalah fungsi "
                      "deterministik dari sebagian fitur "
                      "(kebocoran fungsional dinyatakan)",
        "fitur": ["langkah", "detak jantung istirahat",
                  "stres rata-rata", "Body Battery tertinggi",
                  "durasi tidur (jam)", "skor tidur",
                  "HRV malam itu (ms)", "menit intensitas",
                  "kalori aktif"],
        "target": "zona Kesiapan (0=Merah, 1=Kuning, 2=Hijau)",
        "kelasNama": {"0": "Merah", "1": "Kuning", "2": "Hijau"},
        "distribusiKelas": dict(Counter(
            {0: "Merah", 1: "Kuning", 2: "Hijau"}[v] for v in y)),
        "X": X, "y": y, "tanggal": tgl,
    }

    X, y, tgl = [], [], []
    kode_pita = {"rendah": 0, "sedang": 1, "tinggi": 2}
    for t, r in sorted(per.items()):
        if lengkap(r, (8, 7, 5, 9, 2)):
            X.append([float(r[8]), float(r[7]), float(r[5]),
                      float(r[9])])
            y.append(kode_pita[_pita_skor_tidur(int(r[2]))])
            tgl.append(t)
    tugas["CLS-2"] = {
        "jenis": "klasifikasi",
        "deskripsi": "pita skor tidur (dinyatakan sebelum "
                      "jalan: >=80 tinggi, 60-79 sedang, "
                      "<60 rendah) dari fitur NON-tidur hari "
                      "yang sama",
        "fitur": ["stres rata-rata", "langkah",
                  "menit intensitas", "detak jantung istirahat"],
        "target": "pita skor tidur (0=rendah, 1=sedang, "
                  "2=tinggi)",
        "kelasNama": {"0": "rendah", "1": "sedang", "2": "tinggi"},
        "distribusiKelas": dict(Counter(
            {0: "rendah", 1: "sedang", 2: "tinggi"}[v] for v in y)),
        "X": X, "y": y, "tanggal": tgl,
    }
    return tugas


def hitung_dan_simpan(db_path=DB_PATH, substrat_path=SUBSTRAT_PATH):
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        tugas = _rakit_tugas(conn)
        total_baris = conn.execute(
            "SELECT COUNT(*) FROM daily").fetchone()[0]
    finally:
        conn.close()

    substrat = {
        "si": "SI-66",
        "mode": "bayangan",
        "tampilKeUser": False,
        "dibuatPada": datetime.now().astimezone().isoformat(
            timespec="seconds"),
        "model": "TabPFN v2 (tabpfn==2.2.1, bobot v2 baku "
                 "paket; CPU; parameter baku paket, "
                 "n_estimators=8, random_state=0)",
        "lisensi": {
            "kode": "Apache License 2.0 — berkas LICENSE "
                    "repositori GitHub PriorLabs/TabPFN + "
                    "halaman PyPI tabpfn (diverifikasi "
                    "2026-12-04)",
            "bobot": "Prior Labs License v1.1 (Mei 2025) = "
                     "Apache 2.0 + Pasal 10 atribusi saat "
                     "distribusi; Pasal 10: benchmarking "
                     "internal tanpa komunikasi eksternal "
                     "bukan distribusi — berkas LICENSE.txt "
                     "Prior-Labs/TabPFN-v2-clf dan "
                     "Prior-Labs/TabPFN-v2-reg di Hugging Face "
                     "(diverifikasi 2026-12-04)",
            "vonis": "MENGIZINKAN pemakaian riset privat "
                     "internal ini; bobot versi 2.5/3/3.5 "
                     "berlisensi non-komersial terpisah dan "
                     "tidak dipakai",
        },
        "kriteriaDinyatakanSebelumJalan": KRITERIA,
        "pitaSkorTidurCLS2": [
            {"ambangBawah": a, "nama": n} for a, n in PITA_SKOR_TIDUR],
        "metode": (
            "Validasi tinggalkan-satu-keluar (LOO) penuh; "
            "semua model dinilai pada lipatan yang identik; "
            "TabPFN di venv tabpfn-venv, EBM di jembatan "
            "ebm-venv yang ada, ridge/logistik + median/"
            "mayoritas di proses tabpfn-venv (scikit-learn)."),
        "jumlahBarisDaily": total_baris,
        "tugas": {},
    }

    muatan = {"tugas": {
        nama: {"X": t["X"], "y": t["y"], "jenis": t["jenis"]}
        for nama, t in tugas.items()}}
    try:
        hasil_tabpfn, dinding_tabpfn = _jalankan_venv(
            TABPFN_VENV_PYTHON, _KODE_TABPFN_VENV, muatan, "TabPFN")
        hasil_ebm, dinding_ebm = _jalankan_venv(
            EBM_VENV_PYTHON, _KODE_EBM_VENV,
            {"hiper": HIPER_EBM, "tugas": muatan["tugas"]}, "EBM")
    except VenvTidakTersedia as e:
        substrat["status"] = "lewat — tidak tersedia"
        substrat["alasanLewat"] = str(e)
        substrat["vonisKeseluruhan"] = None
        for nama, t in tugas.items():
            substrat["tugas"][nama] = {
                "n": len(t["y"]), "jenis": t["jenis"],
                "deskripsi": t["deskripsi"]}
        _simpan(substrat, substrat_path)
        return substrat

    runtime_suite = dinding_tabpfn + dinding_ebm
    substrat["runtime"] = {
        "prosesTabpfnVenvDetik": round(dinding_tabpfn, 2),
        "prosesEbmVenvDetik": round(dinding_ebm, 2),
        "totalSuiteDetik": round(runtime_suite, 2),
        "batasDetik": KRITERIA["batasRuntimeSuiteDetik"],
        "lolosRuntime": runtime_suite
        <= KRITERIA["batasRuntimeSuiteDetik"],
    }

    menang = 0
    for nama, t in tugas.items():
        gab = {}
        gab.update(hasil_tabpfn.get(nama, {}))
        if "ebm" in hasil_ebm.get(nama, {}):
            gab["ebm"] = hasil_ebm[nama]["ebm"]
        kunci = "mae" if t["jenis"] == "regresi" else "akurasi"
        skor_tabpfn = gab.get("tabpfn", {}).get(kunci)
        pembanding = {
            k: v[kunci] for k, v in gab.items()
            if k != "tabpfn" and isinstance(v, dict)
            and kunci in v}
        if t["jenis"] == "regresi":
            terbaik = min(pembanding.values()) if pembanding else None
            menang_tugas = (skor_tabpfn is not None
                            and terbaik is not None
                            and skor_tabpfn <= terbaik)
        else:
            terbaik = max(pembanding.values()) if pembanding else None
            menang_tugas = (skor_tabpfn is not None
                            and terbaik is not None
                            and skor_tabpfn >= terbaik)
        if menang_tugas:
            menang += 1
        entri = {
            "jenis": t["jenis"],
            "deskripsi": t["deskripsi"],
            "fitur": t["fitur"],
            "target": t["target"],
            "n": len(t["y"]),
            "rentangTanggal": ([t["tanggal"][0], t["tanggal"][-1]]
                               if t["tanggal"] else None),
            "loo": {k: ({kk: (round(vv, 4) if isinstance(vv, float)
                              else vv)
                         for kk, vv in v.items()}
                        if isinstance(v, dict) else v)
                    for k, v in gab.items()},
            "metrikTabpfn": (round(skor_tabpfn, 4)
                             if skor_tabpfn is not None else None),
            "metrikPembandingTerbaik": (
                round(terbaik, 4) if terbaik is not None else None),
            "menang": menang_tugas,
        }
        if "distribusiKelas" in t:
            entri["distribusiKelas"] = t["distribusiKelas"]
            entri["kelasNama"] = t["kelasNama"]
        substrat["tugas"][nama] = entri

    substrat["jumlahTugasMenang"] = menang
    layak = (menang >= KRITERIA["minTugasMenang"]
             and substrat["runtime"]["lolosRuntime"])
    substrat["vonisKeseluruhan"] = "LAYAK" if layak else "GUGUR"
    if not layak:
        sebab = []
        if menang < KRITERIA["minTugasMenang"]:
            sebab.append(
                f"TabPFN hanya menang {menang} dari "
                f"{KRITERIA['jumlahTugas']} tugas (syarat "
                f">= {KRITERIA['minTugasMenang']})")
        if not substrat["runtime"]["lolosRuntime"]:
            sebab.append(
                f"runtime suite {runtime_suite:.1f} detik > "
                f"batas {KRITERIA['batasRuntimeSuiteDetik']} detik")
        substrat["alasanGugur"] = "; ".join(sebab)
    substrat["status"] = "terhitung"
    _simpan(substrat, substrat_path)
    return substrat


def _simpan(substrat, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(substrat, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    s = hitung_dan_simpan()
    print("SUBSTRAT_JSON_MULAI")
    print(json.dumps(s, ensure_ascii=False))
    print("SUBSTRAT_JSON_SELESAI")
    print("status:", s["status"], "| vonis:", s.get("vonisKeseluruhan"))
    if "runtime" in s:
        print("runtime:", s["runtime"])
    for nama, t in s["tugas"].items():
        print(nama, "n=", t.get("n"), "tabpfn=",
              t.get("metrikTabpfn"), "terbaik=",
              t.get("metrikPembandingTerbaik"), "menang=",
              t.get("menang"))
    if s.get("alasanGugur"):
        print("alasan:", s["alasanGugur"])
    if s.get("alasanLewat"):
        print("alasan lewat:", s["alasanLewat"])
