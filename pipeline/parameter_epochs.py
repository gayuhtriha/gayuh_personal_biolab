#!/usr/bin/env python3
"""parameter_epochs.py — kalibrasi pribadi bertanggal efektif
(WP-6, R-DEV-09, D175-G).

Maksud awam: nilai kalibrasi (detak jantung maksimum, batas detak
menyimpang, kebutuhan tidur, ambang siang standar) tidak lagi hanya
hidup sebagai angka hari ini di config.json — riwayatnya tercatat
sebagai rentang masa berlaku (epoch: satu masa berlaku satu set
kalibrasi) di tabel `parameter_epochs`, supaya hitungan atas data
lama bisa membaca kalibrasi yang berlaku PADA TANGGAL DATA itu,
bukan kalibrasi hari ini. Nilai epoch awal persis kalibrasi beku
saat ini, jadi membaca lewat epoch tidak mengubah satu pun hasil
hitung yang ada.

CLI:
  python3 parameter_epochs.py                 -> epoch berjalan
  python3 parameter_epochs.py --pada 2026-11-01 -> epoch tanggal itu
"""
import json
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

KOLOM = ("epoch_id", "valid_from", "valid_to", "hr_maks",
         "hr_outlier_batas", "kebutuhan_tidur_jam",
         "siang_standar_jam", "reason")


def epoch_pada(conn, tanggal):
    """Epoch yang berlaku pada `tanggal` (YYYY-MM-DD): baris dengan
    valid_from <= tanggal dan (valid_to kosong atau >= tanggal),
    yang valid_from-nya paling akhir. None bila tabel belum ada /
    belum terisi / tanggal di luar semua epoch."""
    try:
        row = conn.execute(
            "SELECT epoch_id, valid_from, valid_to, hr_maks,"
            " hr_outlier_batas, kebutuhan_tidur_jam,"
            " siang_standar_jam, reason FROM parameter_epochs"
            " WHERE valid_from <= ?"
            " AND (valid_to IS NULL OR valid_to >= ?)"
            " ORDER BY valid_from DESC LIMIT 1",
            (tanggal, tanggal)).fetchone()
    except sqlite3.Error:
        return None
    if row is None:
        return None
    return dict(zip(KOLOM, row))


def epoch_berjalan(conn):
    """Epoch tanpa valid_to (yang sedang berlaku); None bila belum
    ada."""
    try:
        row = conn.execute(
            "SELECT epoch_id, valid_from, valid_to, hr_maks,"
            " hr_outlier_batas, kebutuhan_tidur_jam,"
            " siang_standar_jam, reason FROM parameter_epochs"
            " WHERE valid_to IS NULL ORDER BY valid_from DESC"
            " LIMIT 1").fetchone()
    except sqlite3.Error:
        return None
    return dict(zip(KOLOM, row)) if row else None


def hr_maks_pada(conn, tanggal, cadangan=None):
    """hr_maks yang berlaku pada tanggal data; jatuh ke `cadangan`
    (biasanya nilai config) bila epoch tidak ditemukan — hasil
    identik selama epoch awal = kalibrasi beku."""
    e = epoch_pada(conn, tanggal)
    if e and e.get("hr_maks"):
        return e["hr_maks"]
    return cadangan


if __name__ == "__main__":
    import history_store
    conn = sqlite3.connect(history_store.DB_PATH)
    if "--pada" in sys.argv:
        tgl = sys.argv[sys.argv.index("--pada") + 1]
        print(json.dumps(epoch_pada(conn, tgl),
                         ensure_ascii=False, indent=1))
    else:
        print(json.dumps(epoch_berjalan(conn),
                         ensure_ascii=False, indent=1))
    conn.close()
