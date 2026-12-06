#!/usr/bin/env python3
"""macro_periods.py — periode khusus multi-hari (WP-6, R-DEV-09,
D175-G).

Maksud awam: rentang waktu istimewa yang memengaruhi pola tubuh —
Ramadan, perjalanan panjang, blok latihan, masa pemulihan —
tercatat sebagai metadata kelas satu di tabel `macro_periods`,
supaya analisis lintas-tahun bisa membaca konteks rezimnya.
Modul ini hanya menyediakan baca/tulis dasar yang tervalidasi.

KEJUJURAN DATA: tabel DIBIARKAN KOSONG pada WP-6 — user belum
menandai periode apa pun, dan tidak ada periode karangan yang
diisikan. Penambahan hanya lewat CLI ini atas penandaan nyata.

CLI:
  python3 macro_periods.py daftar
  python3 macro_periods.py tambah 2027-02-18 2027-03-19 ramadan "Ramadan 1448H"
  python3 macro_periods.py hapus <id>
  python3 macro_periods.py pada 2027-03-01
"""
import json
import sqlite3
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

REGIME_SAH = ("ramadan", "perjalanan_panjang", "blok_latihan",
              "pemulihan")


def _validasi_tanggal(nilai, nama):
    try:
        d = date.fromisoformat(nilai)
    except (ValueError, TypeError):
        raise ValueError(f"{nama} tidak sah: {nilai!r}")
    if d.isoformat() != nilai:
        raise ValueError(f"{nama} tidak sah: {nilai!r}")
    return nilai


def daftar_periode(conn):
    """Semua periode tercatat, terurut tanggal mulai."""
    try:
        rows = conn.execute(
            "SELECT id, start_date, end_date, regime_type, label,"
            " notes FROM macro_periods ORDER BY start_date, id"
        ).fetchall()
    except sqlite3.Error:
        return []
    return [dict(zip(("id", "start_date", "end_date", "regime_type",
                      "label", "notes"), r)) for r in rows]


def periode_pada(conn, tanggal):
    """Periode yang memuat tanggal itu (bila ada)."""
    _validasi_tanggal(tanggal, "tanggal")
    for p in daftar_periode(conn):
        if p["start_date"] <= tanggal <= p["end_date"]:
            return p
    return None


def tambah_periode(conn, start_date, end_date, regime_type,
                   label=None, notes=None):
    """Tambah satu periode tervalidasi; mengembalikan id baris."""
    _validasi_tanggal(start_date, "start_date")
    _validasi_tanggal(end_date, "end_date")
    if end_date < start_date:
        raise ValueError("end_date sebelum start_date")
    if regime_type not in REGIME_SAH:
        raise ValueError(
            f"regime_type {regime_type!r} tidak sah;"
            f" pilihan: {', '.join(REGIME_SAH)}")
    cur = conn.execute(
        "INSERT INTO macro_periods (start_date, end_date,"
        " regime_type, label, notes) VALUES (?, ?, ?, ?, ?)",
        (start_date, end_date, regime_type, label, notes))
    conn.commit()
    return cur.lastrowid


def hapus_periode(conn, periode_id):
    cur = conn.execute("DELETE FROM macro_periods WHERE id = ?",
                       (int(periode_id),))
    conn.commit()
    return cur.rowcount > 0


if __name__ == "__main__":
    import history_store
    conn = sqlite3.connect(history_store.DB_PATH)
    args = sys.argv[1:]
    if args and args[0] == "tambah":
        pid = tambah_periode(conn, args[1], args[2], args[3],
                             args[4] if len(args) > 4 else None)
        print(f"periode #{pid} tersimpan")
    elif args and args[0] == "hapus":
        print("terhapus" if hapus_periode(conn, args[1])
              else "tidak ditemukan")
    elif args and args[0] == "pada":
        print(json.dumps(periode_pada(conn, args[1]),
                         ensure_ascii=False))
    else:
        print(json.dumps(daftar_periode(conn),
                         ensure_ascii=False, indent=1))
    conn.close()
