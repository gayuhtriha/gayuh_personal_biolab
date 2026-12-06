#!/usr/bin/env python3
"""episodes.py — episode lintas-waktu Lapis 3 (WP-6, D175-G).

Maksud awam: ingatan lintas-tahun tidak perlu membaca ribuan baris
mentah — cukup ringkasan EPISODE: rentang hari berurutan yang
membentuk satu kejadian bermakna (mis. sepekan tidur pendek).
Episode diturunkan OLEH KODE dari data yang ada dengan ambang yang
mengikuti definisi modul yang sudah ada — tidak ada episode
karangan:

- tidur_pendek : durasi tidur < 6,0 jam (ambang tidur pendek yang
  sama dengan penanda konfirmasi kelengkapan: kebutuhan 8 jam
  dikurangi deviasi — di sini dipakai batas keras 6 jam yang juga
  menjadi batas "tidur ekstrem < 4 jam" keluarga pemicu agen
  ke-10 diperlonggar ke < 6 jam untuk episode) selama >= 3 hari
  kalender berurutan.
- beban_tinggi : total durasi aktivitas >= 90 menit dalam sehari
  (sesi panjang menurut kartu olahraga 7 hari) selama >= 2 hari
  kalender berurutan.
- bb_rendah    : Body Battery tertinggi harian (bb_max) <= 50
  (rentang rendah kartu Body Battery) selama >= 3 hari berurutan.

Tabel `episodes` dibangun ulang deterministik oleh bangun_episodes
(hapus + isi ulang dari data yang sama menghasilkan isi yang sama).
"""
import json
import sqlite3
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

JKT = ZoneInfo("Asia/Jakarta")
SUMBER = "episodes.py wp6-v1 (turunan kode dari daily+activities)"

AMBANG = {
    "tidur_pendek": {"maks_jam": 6.0, "min_hari": 3},
    "beban_tinggi": {"min_menit": 90.0, "min_hari": 2},
    "bb_rendah": {"maks_bb": 50, "min_hari": 3},
}


def _rentang_berurutan(tanggal_list):
    """Kelompokkan daftar tanggal terurut menjadi rentang hari
    kalender berurutan [(mulai, selesai, [anggota])]."""
    rentang = []
    for t in tanggal_list:
        if rentang and (date.fromisoformat(t)
                        - date.fromisoformat(rentang[-1][1])).days == 1:
            rentang[-1] = (rentang[-1][0], t, rentang[-1][2] + [t])
        else:
            rentang.append((t, t, [t]))
    return rentang


def turunkan_episodes(conn):
    """Hitung episode dari daily + activities (tanpa menulis)."""
    hasil = []
    # tidur pendek
    rows = conn.execute(
        "SELECT date, sleep_seconds FROM daily"
        " WHERE sleep_seconds IS NOT NULL ORDER BY date").fetchall()
    pendek = [(d, s / 3600.0) for d, s in rows
              if s / 3600.0 < AMBANG["tidur_pendek"]["maks_jam"]]
    nilai = dict(pendek)
    for mulai, selesai, anggota in _rentang_berurutan(
            [d for d, _ in pendek]):
        if len(anggota) < AMBANG["tidur_pendek"]["min_hari"]:
            continue
        jam = [nilai[d] for d in anggota]
        hasil.append({
            "jenis": "tidur_pendek", "tanggal_mulai": mulai,
            "tanggal_selesai": selesai,
            "ringkasan": (f"Tidur di bawah 6 jam selama"
                          f" {len(anggota)} hari berurutan"
                          f" ({mulai} s.d. {selesai})"),
            "angka_kunci": {
                "hari": len(anggota),
                "tidur_terpendek_jam": round(min(jam), 2),
                "tidur_rata2_jam": round(sum(jam) / len(jam), 2)},
            "sumber": SUMBER})
    # beban tinggi
    rows = conn.execute(
        "SELECT substr(start_local, 1, 10) AS d,"
        " SUM(duration_seconds) / 60.0 AS menit FROM activities"
        " WHERE COALESCE(deleted_in_garmin, 0) = 0"
        " GROUP BY d ORDER BY d").fetchall()
    menit_per_hari = {d: (m or 0.0) for d, m in rows}
    tinggi = [d for d, m in menit_per_hari.items()
              if m >= AMBANG["beban_tinggi"]["min_menit"]]
    for mulai, selesai, anggota in _rentang_berurutan(sorted(tinggi)):
        if len(anggota) < AMBANG["beban_tinggi"]["min_hari"]:
            continue
        total = sum(menit_per_hari[d] for d in anggota)
        hasil.append({
            "jenis": "beban_tinggi", "tanggal_mulai": mulai,
            "tanggal_selesai": selesai,
            "ringkasan": (f"Aktivitas >= 90 menit sehari selama"
                          f" {len(anggota)} hari berurutan"
                          f" ({mulai} s.d. {selesai})"),
            "angka_kunci": {
                "hari": len(anggota),
                "total_menit": round(total, 1),
                "menit_tertinggi_sehari": round(
                    max(menit_per_hari[d] for d in anggota), 1)},
            "sumber": SUMBER})
    # body battery rendah
    rows = conn.execute(
        "SELECT date, bb_max FROM daily WHERE bb_max IS NOT NULL"
        " ORDER BY date").fetchall()
    bb = {d: v for d, v in rows if v <= AMBANG["bb_rendah"]["maks_bb"]}
    for mulai, selesai, anggota in _rentang_berurutan(sorted(bb)):
        if len(anggota) < AMBANG["bb_rendah"]["min_hari"]:
            continue
        vals = [bb[d] for d in anggota]
        hasil.append({
            "jenis": "bb_rendah", "tanggal_mulai": mulai,
            "tanggal_selesai": selesai,
            "ringkasan": (f"Body Battery tertinggi <= 50 selama"
                          f" {len(anggota)} hari berurutan"
                          f" ({mulai} s.d. {selesai})"),
            "angka_kunci": {
                "hari": len(anggota),
                "bb_max_terendah": min(vals),
                "bb_max_rata2": round(sum(vals) / len(vals), 1)},
            "sumber": SUMBER})
    hasil.sort(key=lambda e: (e["tanggal_mulai"], e["jenis"]))
    return hasil


def _pastikan_tabel(conn):
    """Buat tabel episodes bila belum ada (skema sama persis
    dengan migrasi WP-6 di db_migrations) — pola ensure yang
    sama seperti completeness.ensure_tables, supaya pembangunan
    episode juga jalan di basis data yang belum termigrasi
    (mis. rumah uji harness)."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS episodes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            jenis TEXT NOT NULL,
            tanggal_mulai TEXT NOT NULL,
            tanggal_selesai TEXT NOT NULL,
            ringkasan TEXT,
            angka_kunci TEXT,
            sumber TEXT,
            dibuat_pada TEXT)""")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_episodes_jenis"
        " ON episodes (jenis, tanggal_mulai)")


def bangun_episodes(conn):
    """Bangun ulang tabel episodes secara deterministik.
    Mengembalikan jumlah episode tertulis."""
    _pastikan_tabel(conn)
    eps = turunkan_episodes(conn)
    now = datetime.now(JKT).isoformat()
    conn.execute("DELETE FROM episodes")
    for e in eps:
        conn.execute(
            "INSERT INTO episodes (jenis, tanggal_mulai,"
            " tanggal_selesai, ringkasan, angka_kunci, sumber,"
            " dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (e["jenis"], e["tanggal_mulai"], e["tanggal_selesai"],
             e["ringkasan"],
             json.dumps(e["angka_kunci"], ensure_ascii=False),
             e["sumber"], now))
    conn.commit()
    return len(eps)


def daftar_episodes(conn, jenis=None, sejak=None):
    """Baca episode tersimpan (ringkasan hemat token untuk Lapis 3)."""
    sql = ("SELECT jenis, tanggal_mulai, tanggal_selesai, ringkasan,"
           " angka_kunci, sumber FROM episodes")
    params = []
    syarat = []
    if jenis:
        syarat.append("jenis = ?")
        params.append(jenis)
    if sejak:
        syarat.append("tanggal_selesai >= ?")
        params.append(sejak)
    if syarat:
        sql += " WHERE " + " AND ".join(syarat)
    sql += " ORDER BY tanggal_mulai, jenis"
    out = []
    for r in conn.execute(sql, params):
        d = dict(zip(("jenis", "tanggal_mulai", "tanggal_selesai",
                      "ringkasan", "angka_kunci", "sumber"), r))
        try:
            d["angka_kunci"] = json.loads(d["angka_kunci"])
        except (TypeError, ValueError):
            pass
        out.append(d)
    return out


if __name__ == "__main__":
    import history_store
    conn = sqlite3.connect(history_store.DB_PATH)
    if "--bangun" in sys.argv:
        print(f"episode tertulis: {bangun_episodes(conn)}")
    print(json.dumps(daftar_episodes(conn), ensure_ascii=False,
                     indent=1))
    conn.close()
