#!/usr/bin/env python3
"""Prototipe BAYANGAN perbaikan algoritma — AUDIT ALGORITMA 2026-12-02.

Menghitung versi perbaikan dari 3 flaw berdampak terbesar (semua
BISA SEKARANG) di atas data nyata 62 hari (2026-10-01..2026-12-01),
TANPA menulis apa pun ke history.db / snapshot.json. Modul live
diimpor read-only agar rumus dasar yang diuji = rumus yang berjalan.

Jalankan:  python3 docs/research/algo_fix_shadow.py

FIX-1 (dari temuan S-01) — Kalimat kartu "semua normal" memakai
  jumlah sinyal memburuk yang SEBENARNYA. Kode live
  (insight_engine.py) menulis tetap "(0 dari 6 sinyal ...)" setiap
  kali penanda deviasi tidak aktif, berapa pun hitungan sebenarnya.
  Bayangan: kalimat memakai jumlahSinyalBuruk hari itu; hari dengan
  1+ sinyal memburuk tetapi belum memenuhi syarat dua hari diberi
  tingkat "dipantau", bukan "baik".

FIX-2 (dari temuan S-05) — Hutang tidur ditampilkan sebagai RENTANG.
  Angka tunggal live (66,85 jam) didominasi tetapan paruh waktu
  14 hari yang dipilih tanpa dasar paper. Bayangan: tampilkan
  rentang dari paruh waktu 7 dan 28 hari (rumus & data sama persis),
  angka tengah 14 hari tetap dihitung untuk perbandingan.

FIX-3 (dari temuan T-02) — Nilai pengganti beban latihan tidak
  menyamar sebagai pengukuran. Kode live (strain_recovery.
  compute_acwr) mengembalikan 1,0 ("seimbang sempurna") bila data
  beban 28 hari belum cukup — bukan hasil ukur. Bayangan: hari
  seperti itu bernilai None = "belum cukup data", dikeluarkan dari
  distribusi zona dan dari narasi.
"""
import json
import sqlite3
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

import strain_recovery as sr   # noqa: E402
import wave1_features as w1    # noqa: E402

DB = ROOT / "history.db"
CFG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
START, END = date(2026, 10, 1), date(2026, 12, 1)
HR_MAKS = int((CFG.get("pribadi") or {}).get("hrMaks") or 195)
KEBUTUHAN = float((CFG.get("pribadi") or {}).get("kebutuhanTidurJam") or 8)

conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
rows = [dict(r) for r in conn.execute(
    "SELECT * FROM daily ORDER BY date ASC")]
dates = [r["date"] for r in rows]
print(f"Data: {len(rows)} hari ({dates[0]}..{dates[-1]}), read-only, "
      "tanpa penulisan DB/snapshot.")

# ============================================================ FIX-1
print("\n" + "=" * 72)
print("FIX-1  Kalimat kartu deviasi memakai hitungan sebenarnya (S-01)")
print("=" * 72)
penanda = w1.penanda_harian(rows, CFG.get("baseline") or {})
salah_lama = []          # kalimat lama salah fakta (bilang 0, nyata >=1)
aktif_tampil = []        # penanda benar-benar tampil (2 hari berturut)
tepat_lama = 0           # kalimat lama memang benar (nyata 0)
for i, p in enumerate(penanda):
    tampil = bool(p["aktif"] and i > 0 and penanda[i - 1]["aktif"])
    if tampil:
        aktif_tampil.append(p["tanggal"])
    elif p["jumlahSinyalBuruk"] >= 1:
        salah_lama.append((p["tanggal"], p["jumlahSinyalBuruk"]))
    else:
        tepat_lama += 1
print(f"Hari dinilai                     : {len(penanda)}")
print(f"Penanda tampil (2 hari berurutan): {len(aktif_tampil)} hari "
      f"{aktif_tampil}")
print(f"Kalimat lama BENAR (nyata 0)     : {tepat_lama} hari")
print(f"Kalimat lama SALAH FAKTA         : {len(salah_lama)} hari "
      f"(bilang '0 dari 6', padahal 1-5 sinyal memburuk)")
for t, n in salah_lama:
    print(f"   - {t}: {n} sinyal memburuk, kalimat lama tetap '0 dari 6'"
          f"  -> bayangan: '{n} dari 6 sinyal memburuk hari ini, "
          f"belum dua hari berturut-turut — sedang dipantau'")
print("Sesudah perbaikan: 0 hari dengan kalimat salah fakta "
      "(angka diambil dari hitungan yang sudah ada).")

# ============================================================ FIX-2
print("\n" + "=" * 72)
print("FIX-2  Hutang tidur sebagai rentang tetapan (S-05)")
print("=" * 72)
seri = [(r["date"], (None if r.get("sleep_seconds") is None
                     else r["sleep_seconds"] / 3600.0)) for r in rows]
saldo = {}
for paruh in (7, 14, 28):
    _, riwayat = w1.hutang_tidur_saldo(seri, KEBUTUHAN, paruh)
    saldo[paruh] = {x["tanggal"]: x["hutangJam"] for x in riwayat}
akhir = dates[-1]
print(f"Saldo hari terakhir ({akhir}), data & rumus sama, hanya "
      "tetapan paruh waktu berbeda:")
print(f"   paruh  7 hari : {saldo[7][akhir]:7.2f} jam")
print(f"   paruh 14 hari : {saldo[14][akhir]:7.2f} jam  <- angka tunggal "
      "yang tampil sekarang")
print(f"   paruh 28 hari : {saldo[28][akhir]:7.2f} jam")
rasio = [saldo[28][d] / saldo[7][d] for d in dates
         if saldo[7][d] and saldo[7][d] > 1]
print(f"Rasio rentang (28 vs 7 hari) selama 62 hari: median "
      f"{statistics.median(rasio):.2f}x, maks {max(rasio):.2f}x "
      f"(n={len(rasio)} hari bersaldo >1 jam)")
print("Bayangan tampil: 'sekitar "
      f"{saldo[7][akhir]:.0f}-{saldo[28][akhir]:.0f} jam menurut model' "
      "— jujur terhadap ketidakpastian tetapan, bukan presisi palsu.")

# ============================================================ FIX-3
print("\n" + "=" * 72)
print("FIX-3  Nilai pengganti beban latihan tidak menyamar (T-02)")
print("=" * 72)
loads, skipped = sr.daily_loads(conn, START, END, HR_MAKS)


def zona(v):
    if v is None:
        return "belum cukup data"
    if v < 0.8:
        return "<0,8 (ringan)"
    if v <= 1.3:
        return "0,8-1,3 (seimbang)"
    return ">1,3 (berat)"


def fallback(day):
    """Syarat fallback persis compute_acwr: hari berbeban di jendela
    kronis 28 hari < 7 atau rata-rata kronis 0."""
    loaded = sum(1 for i in range(28)
                 if loads.get((day - timedelta(days=i)).isoformat(),
                              0.0) > 0)
    chron = [loads.get((day - timedelta(days=i)).isoformat(), 0.0)
             for i in range(28)]
    return loaded < 7 or (sum(chron) / len(chron)) == 0


lama, baru = {}, {}
for ds in dates:
    d = date.fromisoformat(ds)
    v = sr.compute_acwr(loads, d)
    lama[ds] = v
    baru[ds] = None if fallback(d) else v
from collections import Counter  # noqa: E402
z_lama, z_baru = Counter(zona(v) for v in lama.values()), \
    Counter(zona(v) for v in baru.values())
hari_fb = [ds for ds in dates if baru[ds] is None]
print(f"Aktivitas tanpa HR dilewati dari beban: {skipped}")
print(f"Hari nilai PENGGANTI 1,0 (bukan ukur): {len(hari_fb)} hari "
      f"({hari_fb[0]}..{hari_fb[-1]})")
for z in ("<0,8 (ringan)", "0,8-1,3 (seimbang)", ">1,3 (berat)",
          "belum cukup data"):
    print(f"   zona {z:20s} lama {z_lama.get(z, 0):3d} hari "
          f"({100.0 * z_lama.get(z, 0) / 62:5.1f}%)  ->  bayangan "
          f"{z_baru.get(z, 0):3d} hari "
          f"({100.0 * z_baru.get(z, 0) / 62:5.1f}%)")
sisa = [v for v in baru.values() if v is not None]
print(f"Di luar hari pengganti: {len(sisa)} hari terukur, ACWR median "
      f"{statistics.median(sisa):.3f}, maks {max(sisa):.3f}")
print("Sesudah perbaikan: tidak ada hari 'seimbang sempurna' palsu; "
      "11 hari pertama jujur berlabel 'belum cukup data'.")
print("\nSELESAI — tidak ada berkas/DB/snapshot yang ditulis.")
