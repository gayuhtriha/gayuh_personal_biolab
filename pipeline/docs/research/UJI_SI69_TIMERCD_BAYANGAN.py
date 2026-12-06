#!/usr/bin/env python3
"""UJI SI-69 — Bayangan TimeRCD vs matrix profile SI-45 (2026-12-04).

KRITERIA DINYATAKAN SEBELUM JALAN (pra-registrasi, tertulis sebelum
model dijalankan pada data proyek):
  K1 Waktu: total muat model + inferensi seluruh hari berseri di CPU
     <= 900 detik (disiplin yang sama dengan uji bayangan SI-47).
  K2 Kesepakatan hari: korelasi peringkat Spearman antara skor hari
     TimeRCD (rerata skor titik maksimum atas jendela 15 titik) dan
     skor diskord matrix profile per hari (PROFIL_BENTUK.json, SI-45)
     >= 0,50 (ambang yang sama dengan SI-47).
  K3 (deskriptif, bukan penentu lulus): apakah 2026-10-13 — hari
     diskord teratas matrix profile (08:58-09:26, skor 4,07) — masuk
     3 hari teratas TimeRCD, dan apakah jendela teratas TimeRCD pada
     hari itu tumpang tindih dengan 08:58-09:26.
Vonis bayangan LULUS bila K1 dan K2 terpenuhi; selain itu GUGUR
(dinyatakan apa adanya, tidak dibulatkan).

Metode: TimeRCD varian univariat resmi (bobot model.safetensors dari
repo Hugging Face thu-sail-lab/Time-RCD, lisensi Apache-2.0 terverifikasi
dari berkas LICENSE salinan unduhan), zero-shot (tanpa latih apa pun),
per hari kalender lokal, atas seri hr_series history.db salinan.
Jendela 15 titik menyamai panjang subsekuens SI-45 (15 sampel).
Keluaran: substrat docs/learning/TIMERCD_BAYANGAN.json (bayangan,
tidak tampil ke user, bukan sinyal resmi).
"""
import json, resource, sqlite3, time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
import torch
from scipy.stats import spearmanr
from transformers import AutoModel

ROOT = Path(__file__).resolve().parents[2]
TZ = ZoneInfo("Asia/Jakarta")
WIN = 15  # titik per jendela, menyamai subsekuens SI-45

t0 = time.time()
model = AutoModel.from_pretrained("thu-sail-lab/Time-RCD", trust_remote_code=True).eval()
t_load = time.time() - t0
n_params = sum(p.numel() for p in model.parameters())

db = sqlite3.connect(ROOT / "history.db")
rows = db.execute("SELECT date, epoch_ms, bpm FROM hr_series ORDER BY epoch_ms").fetchall()
per_hari_ref = {d["tanggal"]: d["diskord"]["skor"]
                for d in json.loads((ROOT / "docs/learning/PROFIL_BENTUK.json").read_text())["perHari"]}

days = {}
for date, epoch_ms, bpm in rows:
    days.setdefault(date, []).append((epoch_ms, float(bpm)))

per_day, all_windows = [], []
t_inf0 = time.time()
for date in sorted(days):
    if date not in per_hari_ref:
        continue
    pts = days[date]
    x = np.array([b for _, b in pts], dtype=np.float64)
    chunks, _ = model.zero_shot(x)
    s = np.concatenate([c.reshape(-1) for c in chunks])[: len(x)]
    if len(s) >= WIN:
        wmean = np.convolve(s, np.ones(WIN) / WIN, mode="valid")
        i = int(np.argmax(wmean))
        day_score, top_i = float(wmean[i]), i
    else:
        day_score, top_i = float(np.mean(s)), 0
    t_start = datetime.fromtimestamp(pts[top_i][0] / 1000, TZ)
    t_end = datetime.fromtimestamp(pts[min(top_i + WIN - 1, len(pts) - 1)][0] / 1000, TZ)
    rec = {"tanggal": date, "jumlahTitik": len(pts), "skorHariTimeRCD": round(day_score, 4),
           "jendelaTeratas": {"mulai": t_start.strftime("%H:%M"), "sampai": t_end.strftime("%H:%M")},
           "skorDiskordMatrixProfile": per_hari_ref[date]}
    per_day.append(rec)
    all_windows.append(rec)
t_inf = time.time() - t_inf0
total = time.time() - t0

rho, pval = spearmanr([d["skorHariTimeRCD"] for d in per_day],
                      [d["skorDiskordMatrixProfile"] for d in per_day])
ranked = sorted(per_day, key=lambda d: -d["skorHariTimeRCD"])
top3_days = [d["tanggal"] for d in ranked[:3]]
d13 = next(d for d in per_day if d["tanggal"] == "2026-10-13")
overlap = d13["jendelaTeratas"]["mulai"] <= "09:26" and d13["jendelaTeratas"]["sampai"] >= "08:58"

substrat = {
    "versi": 1, "mode": "bayangan", "tampilKeUser": False,
    "usulan": "SI-69 tahap bayangan (sesudah verifikasi primer lolos)",
    "model": {"repo": "thu-sail-lab/Time-RCD", "bobot": "model.safetensors (univariat)",
              "parameterTerhitung": n_params, "lisensi": "Apache-2.0",
              "sha256Awalan": "0ee52a69b6f242d8"},
    "lingkungan": {"perangkat": "CPU saja", "torch": torch.__version__,
                   "detikMuatModel": round(t_load, 1), "detikInferensi": round(t_inf, 1),
                   "detikTotal": round(total, 1),
                   "memoriPuncakMB": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)},
    "kriteriaPraRegistrasi": {
        "K1_waktu_total_detik_maks": 900, "K1_lolos": total <= 900,
        "K2_spearman_hari_min": 0.50, "K2_spearman": round(float(rho), 4),
        "K2_p": float(pval), "K2_lolos": float(rho) >= 0.50,
        "K3_deskriptif": {"hariAcuan": "2026-10-13", "masuk3BesarTimeRCD": "2026-10-13" in top3_days,
                          "peringkatHariAcuan": [d["tanggal"] for d in ranked].index("2026-10-13") + 1,
                          "jendelaTimeRCDpadaHariAcuan": d13["jendelaTeratas"],
                          "tumpangTindih0828_0926": overlap}},
    "vonisBayangan": "LULUS" if (total <= 900 and float(rho) >= 0.50) else "GUGUR",
    "tigaHariTeratasTimeRCD": ranked[:3],
    "perHari": per_day,
    "catatan": "Bayangan saja: skor TimeRCD adalah sinyal calon, bukan sinyal resmi; penerbitan apa pun PERLU KEPUTUSAN dan wajib kalibrasi keluarga SI-44/SI-38 lebih dulu. Seri per hari diperlakukan sebagai urutan sampel apa adanya (jeda antar-sampel tidak diratakan), menyamai perlakuan SI-45.",
}
out = ROOT / "docs/learning/TIMERCD_BAYANGAN.json"
out.write_text(json.dumps(substrat, ensure_ascii=False, indent=1))
print(json.dumps({k: substrat[k] for k in ("lingkungan", "kriteriaPraRegistrasi", "vonisBayangan", "tigaHariTeratasTimeRCD")}, ensure_ascii=False, indent=1))
print("substrat ->", out)
