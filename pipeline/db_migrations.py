#!/usr/bin/env python3
"""db_migrations.py — kerangka migrasi skema berversi (WP-6, D175-G).

Maksud awam: setiap perubahan bentuk basis data mulai sekarang
berjalan lewat kerangka ini — tercatat di tabel `schema_migrations`
(versi, nama, kapan diterapkan, sidik isi/checksum fungsinya) —
bukan lagi ALTER lepas yang tak terlacak. Menjalankan migrasi dua
kali TIDAK mengubah apa pun dua kali (idempoten — aman diulang):
versi yang sudah tercatat dilewati, dan setiap langkah migrasi
sendiri ditulis tahan-ulang.

Checksum memakai sidik SHA-256 atas sumber fungsi migrasi: bila
isi fungsi versi yang SUDAH diterapkan berubah, kerangka menolak
jalan (migrasi terbit tidak boleh disunting diam-diam; buat versi
baru).

CLI:
  python3 db_migrations.py            -> terapkan semua migrasi
  python3 db_migrations.py --status   -> tampilkan keadaan migrasi
"""
import hashlib
import inspect
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

JKT = ZoneInfo("Asia/Jakarta")


def _now_iso():
    return datetime.now(JKT).isoformat()


def _checksum(fn):
    return hashlib.sha256(
        inspect.getsource(fn).encode("utf-8")).hexdigest()


# ------------------------------------------------------------------
# Langkah-langkah migrasi WP-6. Setiap fungsi menerima (conn, ctx)
# dengan ctx = {"history_path": Path, "series_path": Path}.
# Semua langkah WAJIB idempoten.
# ------------------------------------------------------------------

def _m001_fondasi_wp6(conn, ctx):
    """Tabel fondasi multi-tahun WP-6 di history.db:
    parameter_epochs (kalibrasi bertanggal efektif), macro_periods
    (periode khusus), episodes (episode lintas-waktu Lapis 3), dan
    kolom materialisasi pada derived_daily yang SUDAH ada (tabel
    baseline D32 — kolom module_id/formula_version/payload_json
    ditambahkan aditif; baris baseline lama tidak berubah)."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS parameter_epochs (
            epoch_id INTEGER PRIMARY KEY AUTOINCREMENT,
            valid_from TEXT NOT NULL,
            valid_to TEXT,
            hr_maks INTEGER,
            hr_outlier_batas INTEGER,
            kebutuhan_tidur_jam REAL,
            siang_standar_jam REAL,
            reason TEXT)""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS macro_periods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            regime_type TEXT NOT NULL CHECK (regime_type IN
                ('ramadan', 'perjalanan_panjang', 'blok_latihan',
                 'pemulihan')),
            label TEXT,
            notes TEXT)""")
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
    dcols = {r[1] for r in conn.execute("PRAGMA table_info(derived_daily)")}
    if dcols:
        if "module_id" not in dcols:
            conn.execute(
                "ALTER TABLE derived_daily ADD COLUMN module_id TEXT")
        if "formula_version" not in dcols:
            conn.execute(
                "ALTER TABLE derived_daily"
                " ADD COLUMN formula_version TEXT")
        if "payload_json" not in dcols:
            conn.execute(
                "ALTER TABLE derived_daily ADD COLUMN payload_json TEXT")


def _m002_epoch_awal(conn, ctx):
    """Inisialisasi satu epoch berjalan dari kalibrasi beku saat ini
    (D175-G): valid_from 2026-10-01, hr_maks 195, hr_outlier_batas
    200, kebutuhan_tidur_jam 8.0, siang_standar_jam 7.0. Hanya diisi
    bila parameter_epochs masih kosong (idempoten)."""
    n = conn.execute("SELECT COUNT(*) FROM parameter_epochs").fetchone()[0]
    if n == 0:
        conn.execute(
            "INSERT INTO parameter_epochs (valid_from, valid_to,"
            " hr_maks, hr_outlier_batas, kebutuhan_tidur_jam,"
            " siang_standar_jam, reason) VALUES"
            " ('2026-10-01', NULL, 195, 200, 8.0, 7.0,"
            "  'inisialisasi v3.0 (WP-6, D175-G)')")


def _m003_provenans(conn, ctx):
    """Kolom provenans perangkat pada tabel daily: device_id +
    firmware_version (WP-6 butir 5). Nama field mentah terverifikasi
    dari payload raw nyata: `deviceId` ada pada usersummary/daily
    dan ringkasan tidur; field firmware TIDAK ditemukan pada satu
    pun payload mentah tersimpan, jadi kolomnya dibuat tetapi
    nilainya dibiarkan NULL jujur sampai Garmin mengirimnya.
    Kolom tambahan di daily aman: upsert_daily memakai daftar kolom
    eksplisit (DAILY_COLUMNS) sehingga kolom ini tidak terhapus
    upsert; pengisiannya jalur terpisah di history_store."""
    dcols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
    if dcols and "device_id" not in dcols:
        conn.execute("ALTER TABLE daily ADD COLUMN device_id TEXT")
    if dcols and "firmware_version" not in dcols:
        conn.execute("ALTER TABLE daily ADD COLUMN firmware_version TEXT")


def _m004_pindah_seri(conn, ctx):
    """Pindahkan tabel seri rapat ke series.db pendamping.

    Langkah: buat series.db + tabelnya, salin semua baris lewat
    ATTACH, verifikasi jumlah baris per tabel sama persis, lalu
    buang tabel dari history.db. Bila tabel sudah tidak ada di
    history.db tetapi ada di series.db -> sudah pindah (lewati).
    Bila ada di kedua tempat -> verifikasi sama lalu buang salinan
    history.db. VACUUM history.db dijalankan pemanggil sesudah
    transaksi migrasi selesai (VACUUM tidak bisa di dalam
    transaksi)."""
    import series_store
    spath = ctx["series_path"]
    sconn = sqlite3.connect(spath)
    try:
        series_store.ensure_series_schema(sconn)
        sconn.commit()
    finally:
        sconn.close()
    conn.execute("ATTACH DATABASE ? AS seriesdb", (str(spath),))
    try:
        for nama in series_store.SERIES_TABLES:
            cur = conn.execute(
                "SELECT 1 FROM main.sqlite_master WHERE type='table'"
                " AND name = ?", (nama,))
            ada_utama = cur.fetchone() is not None
            cur.close()
            if not ada_utama:
                continue

            def _hitung(skema):
                _c = conn.execute(
                    f"SELECT COUNT(*) FROM {skema}.{nama}")
                _n = _c.fetchone()[0]
                _c.close()
                return _n

            n_utama = _hitung("main")
            n_seri = _hitung("seriesdb")
            if n_seri == 0 and n_utama > 0:
                conn.execute(
                    f"INSERT OR REPLACE INTO seriesdb.{nama}"
                    f" SELECT * FROM main.{nama}")
                n_seri = _hitung("seriesdb")
            if n_seri != n_utama:
                raise RuntimeError(
                    f"migrasi seri {nama}: jumlah baris tidak sama"
                    f" (history {n_utama} vs series {n_seri}) —"
                    " migrasi dibatalkan, tidak ada tabel dibuang")
            conn.execute(f"DROP TABLE main.{nama}")
        conn.commit()
    finally:
        conn.execute("DETACH DATABASE seriesdb")


def _m005_tabel_n1(conn, ctx):
    """Tabel eksperimen mandiri N=1 (WP-8, D178-G, FP-05):
    n1_trials (rancangan uji: nama, variabel perlakuan, metrik
    hasil, jadwal blok tersimpan sebagai JSON, tanggal mulai,
    status) dan n1_adherence (kepatuhan harian per uji: blok,
    perlakuan A/B/W hari itu, patuh, nilai metrik). Dibuat
    kosong — tidak ada uji contoh yang ditanam di data hidup.
    Idempoten (CREATE TABLE IF NOT EXISTS)."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS n1_trials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nama TEXT NOT NULL,
            variabel TEXT NOT NULL,
            metrik TEXT NOT NULL,
            jadwal_json TEXT NOT NULL,
            tanggal_mulai TEXT NOT NULL,
            durasi_hari INTEGER NOT NULL,
            washout_hari INTEGER NOT NULL DEFAULT 0,
            ambang_praktis REAL,
            seed INTEGER NOT NULL DEFAULT 42,
            status TEXT NOT NULL DEFAULT 'aktif',
            dibuat_pada TEXT NOT NULL,
            dihentikan_pada TEXT)""")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS n1_adherence (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            trial_id INTEGER NOT NULL REFERENCES n1_trials (id),
            tanggal TEXT NOT NULL,
            blok INTEGER,
            perlakuan TEXT,
            patuh INTEGER NOT NULL,
            nilai_metrik REAL,
            catatan TEXT,
            dibuat_pada TEXT NOT NULL,
            UNIQUE (trial_id, tanggal))""")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_n1_adherence_trial"
        " ON n1_adherence (trial_id, tanggal)")


def _m006_tabel_perangkat(conn, ctx):
    """Tabel identitas perangkat (D184-G Bagian 1): satu baris
    identitas terbaru jam Garmin (nama model, deviceId, firmware)
    + sumber + waktu ambil. Nama/firmware dibiarkan NULL jujur
    bila tidak tersedia di sumber mana pun (pindaian raw/ tidak
    memuat productName/firmware; kedua endpoint perangkat
    Personal API mengembalikan 404). Idempoten (CREATE TABLE
    IF NOT EXISTS + baris id=1 hanya dibuat bila belum ada)."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS perangkat (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            nama TEXT,
            device_id TEXT,
            firmware TEXT,
            sumber TEXT,
            diambil_pada TEXT)""")
    n = conn.execute("SELECT COUNT(*) FROM perangkat").fetchone()[0]
    if n == 0:
        conn.execute(
            "INSERT INTO perangkat (id, nama, device_id, firmware,"
            " sumber, diambil_pada) VALUES (1, NULL, NULL, NULL,"
            " 'belum tersedia', NULL)")


MIGRATIONS = [
    (1, "wp6_fondasi_multitahun", _m001_fondasi_wp6),
    (2, "wp6_epoch_awal_kalibrasi_beku", _m002_epoch_awal),
    (3, "wp6_provenans_perangkat_daily", _m003_provenans),
    (4, "wp6_pindah_seri_ke_series_db", _m004_pindah_seri),
    (5, "wp8_tabel_eksperimen_n1", _m005_tabel_n1),
    (6, "d184g_tabel_perangkat", _m006_tabel_perangkat),
]


def ensure_migrations_table(conn):
    conn.execute(
        """CREATE TABLE IF NOT EXISTS schema_migrations (
            versi INTEGER PRIMARY KEY,
            nama TEXT NOT NULL,
            diterapkan_pada TEXT NOT NULL,
            checksum TEXT NOT NULL)""")


def terapkan(db_path=None, series_path=None):
    """Terapkan semua migrasi yang belum tercatat. Mengembalikan
    daftar versi yang BARU diterapkan pada panggilan ini."""
    import history_store
    db_path = Path(db_path) if db_path else history_store.DB_PATH
    series_path = (Path(series_path) if series_path
                   else db_path.parent / "series.db")
    conn = sqlite3.connect(db_path)
    baru = []
    try:
        ensure_migrations_table(conn)
        conn.commit()
        tercatat = {
            r[0]: r[1] for r in conn.execute(
                "SELECT versi, checksum FROM schema_migrations")}
        ctx = {"history_path": db_path, "series_path": series_path}
        for versi, nama, fn in MIGRATIONS:
            if versi in tercatat:
                if tercatat[versi] != _checksum(fn):
                    raise RuntimeError(
                        f"checksum migrasi versi {versi} ({nama})"
                        " berubah dari yang tercatat — migrasi"
                        " terbit tidak boleh disunting; buat versi"
                        " baru")
                continue
            fn(conn, ctx)
            conn.execute(
                "INSERT INTO schema_migrations"
                " (versi, nama, diterapkan_pada, checksum)"
                " VALUES (?, ?, ?, ?)",
                (versi, nama, _now_iso(), _checksum(fn)))
            conn.commit()
            baru.append(versi)
        conn.commit()
    finally:
        conn.close()
    return baru


def status(db_path=None):
    import history_store
    db_path = Path(db_path) if db_path else history_store.DB_PATH
    conn = sqlite3.connect(db_path)
    try:
        ensure_migrations_table(conn)
        rows = [dict(zip(("versi", "nama", "diterapkan_pada",
                           "checksum"), r))
                for r in conn.execute(
                    "SELECT versi, nama, diterapkan_pada, checksum"
                    " FROM schema_migrations ORDER BY versi")]
    finally:
        conn.close()
    semua = {v: n for v, n, _f in MIGRATIONS}
    return {"tercatat": rows,
            "tertunda": [v for v in semua if v not in
                         {r["versi"] for r in rows}]}


if __name__ == "__main__":
    if "--status" in sys.argv:
        print(json.dumps(status(), indent=1, ensure_ascii=False))
    else:
        baru = terapkan()
        print(f"migrasi baru diterapkan: {baru if baru else 'tidak ada'}")
        print(json.dumps(status(), indent=1, ensure_ascii=False))
