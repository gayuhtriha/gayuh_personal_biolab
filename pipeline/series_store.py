#!/usr/bin/env python3
"""series_store.py — lapisan akses basis data pendamping series.db
(WP-6, D175-G).

Maksud awam: deret ukur rapat (detak jantung per 2 menit, Body
Battery intraday, seri per detik aktivitas) kini tinggal di berkas
pendamping `series.db` di sebelah `history.db`, supaya basis data
utama tetap ramping untuk pemakaian 10 tahun. Modul yang butuh
seri membuka pendamping itu lewat ATTACH DATABASE (perintah
SQLite untuk menempelkan berkas basis data kedua ke satu koneksi);
modul lain tidak menempelkannya sama sekali.

Mekanisme tempel:
- `attach_series(conn, db_path)` menempelkan series.db sebagai
  skema `seriesdb`, lalu membuat VIEW sementara (tampilan baca
  bernama sama dengan tabel seri) di skema temp — hanya bila tabel
  bernama sama TIDAK ada di basis data utama. Dengan itu seluruh
  kueri baca lama (`SELECT ... FROM hr_series`) berjalan apa
  adanya, sedangkan pada basis data uji/fixture yang masih
  menyimpan tabel seri di berkas utama, tidak ada view yang dibuat
  dan perilaku lama utuh.
- Tulis (INSERT/UPDATE/DELETE) TIDAK bisa lewat view lintas-berkas
  (SQLite menolaknya), jadi penulis seri memakai
  `nama_tabel_tulis()` untuk memilih nama berkualifikasi
  `seriesdb.<tabel>` bila tabel utama tidak ada dan pendamping
  tertempel, atau nama polos bila tabel hidup di berkas utama.
"""
import sqlite3
from pathlib import Path

# Skema tabel seri — SALINAN PERSIS DDL yang dulu dibuat
# history_store.ensure_integrity_schema di history.db (bentuk tidak
# berubah; hanya lokasinya yang pindah ke series.db pada WP-6).
SERIES_DDL = {
    "bb_series": (
        "CREATE TABLE IF NOT EXISTS bb_series ("
        " date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,"
        " level INTEGER NOT NULL,"
        " PRIMARY KEY (date, epoch_ms))"),
    "hr_series": (
        "CREATE TABLE IF NOT EXISTS hr_series ("
        " date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,"
        " bpm INTEGER NOT NULL,"
        " PRIMARY KEY (date, epoch_ms))"),
    "hr_unreadable": (
        "CREATE TABLE IF NOT EXISTS hr_unreadable ("
        " date TEXT NOT NULL, epoch_ms INTEGER NOT NULL,"
        " PRIMARY KEY (date, epoch_ms))"),
    "activity_series": (
        "CREATE TABLE IF NOT EXISTS activity_series ("
        " activity_id INTEGER PRIMARY KEY,"
        " series_json TEXT NOT NULL,"
        " jumlah_titik INTEGER NOT NULL,"
        " sumber TEXT NOT NULL,"
        " diperbarui_pada TEXT NOT NULL)"),
}

SERIES_TABLES = tuple(SERIES_DDL.keys())
ATTACH_NAME = "seriesdb"


def series_path_for(db_path):
    """Jalur series.db pendamping untuk satu jalur history.db."""
    return Path(db_path).parent / "series.db"


def ensure_series_schema(conn):
    """Buat tabel seri (DDL baku) pada koneksi series.db."""
    for ddl in SERIES_DDL.values():
        conn.execute(ddl)


def _tabel_utama_ada(conn, nama):
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE name = ?"
        " AND type IN ('table', 'view')", (nama,)).fetchone()
    return row is not None


def _sudah_tertempel(conn):
    return any(r[1] == ATTACH_NAME
               for r in conn.execute("PRAGMA database_list"))


def attach_series(conn, db_path=None, read_only=False):
    """Tempelkan series.db ke koneksi + buat view baca sementara.

    db_path: jalur history.db (pendamping dicari di folder yang
    sama); None -> tebak dari berkas utama koneksi. Mengembalikan
    True bila pendamping tertempel. Aman dipanggil berulang
    (idempoten — panggilan kedua tidak menempel dua kali) dan
    gagal-lunak mengembalikan False bila series.db belum ada
    (keadaan pra-migrasi / fixture uji)."""
    try:
        if _sudah_tertempel(conn):
            return True
        if db_path is None:
            main_file = None
            for r in conn.execute("PRAGMA database_list"):
                if r[1] == "main":
                    main_file = r[2]
            if not main_file:
                return False
            db_path = main_file
        spath = series_path_for(db_path)
        if not spath.exists():
            # Tidak ada pendamping (salinan history.db tunggal,
            # mis. salinan uji laporan): buat tabel seri KOSONG di
            # skema temp agar nama tabel tetap terurai dan kueri
            # seri membaca 0 baris secara jujur, bukan galat
            # "no such table". Tabel asli di main (bila ada) tidak
            # pernah ditimpa bayangan ini.
            for nama in SERIES_TABLES:
                if not _tabel_utama_ada(conn, nama):
                    ddl = SERIES_DDL[nama].replace(
                        "CREATE TABLE IF NOT EXISTS",
                        "CREATE TEMP TABLE IF NOT EXISTS")
                    conn.execute(ddl)
            return False
        if read_only:
            uri = f"file:{spath}?mode=ro"
            conn.execute(
                f"ATTACH DATABASE '{uri}' AS {ATTACH_NAME}")
        else:
            conn.execute(
                f"ATTACH DATABASE ? AS {ATTACH_NAME}",
                (str(spath),))
        for nama in SERIES_TABLES:
            if not _tabel_utama_ada(conn, nama):
                conn.execute(
                    f"CREATE TEMP VIEW IF NOT EXISTS {nama} AS"
                    f" SELECT * FROM {ATTACH_NAME}.{nama}")
        return True
    except sqlite3.Error:
        return False


def nama_tabel_tulis(conn, nama):
    """Nama tabel yang benar untuk pernyataan TULIS atas tabel seri.

    Bila tabel hidup di berkas utama -> nama polos. Bila tidak ada
    di utama tetapi pendamping tertempel -> `seriesdb.<nama>`.
    Selain itu nama polos (pernyataan akan gagal apa adanya di
    pemanggil, sama seperti sebelum WP-6)."""
    if _tabel_utama_ada(conn, nama):
        # TEMP VIEW buatan attach_series juga terhitung "ada";
        # bedakan: view temp menunjuk ke pendamping -> tulis wajib
        # berkualifikasi. Tabel asli di main -> polos.
        row = conn.execute(
            "SELECT type, sql FROM sqlite_temp_master"
            " WHERE name = ?", (nama,)).fetchone()
        if row is not None and row[0] == "view":
            return f"{ATTACH_NAME}.{nama}"
        return nama
    if _sudah_tertempel(conn):
        return f"{ATTACH_NAME}.{nama}"
    return nama
