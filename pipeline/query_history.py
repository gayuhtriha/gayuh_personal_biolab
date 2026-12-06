#!/usr/bin/env python3
"""Kueri historis read-only atas history.db (D48, Step 0.10;
menggantikan CLI Layer 3 lama yang membuka DB read-write).

Keamanan berlapis:
- Koneksi STRICTLY read-only: URI `file:...?mode=ro` — perintah
  tulis/DDL (INSERT/UPDATE/DELETE/DROP/ALTER) ditolak SQLite
  sendiri dengan OperationalError.
- HANYA fungsi kueri whitelist terparameter yang diekspos
  (tren_metrik, banding_periode, distribusi_aktivitas,
  cari_health_records). TIDAK ada eksekutor SQL mentah: SQL dari
  pemanggil tidak pernah diterima; nama metrik/kolom dipetakan
  dari whitelist literal di modul ini.
- Batas hasil MAKS 90 baris per kueri + timeout eksekusi
  singkat (progress handler, 5 detik).

CLI kompatibel dengan pemakaian lama (semua lewat koneksi ro):
  query_history.py --date 2026-10-28
  query_history.py --month 2026-10
  query_history.py --records
  query_history.py --worst sleep | sleep-score | hrv
  query_history.py --activities-on 2026-11-24
  query_history.py --range 2026-10-01 2026-10-31 --metric steps

Selalu mencetak JSON. Tanggal tanpa data -> {"found": false, ...}
dengan rentang riwayat yang tersedia — tidak pernah mengarang
angka untuk tanggal yang hilang.
"""
import argparse
import json
import sqlite3
import statistics
import sys
import time
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

MAKS_BARIS = 90
TIMEOUT_DETIK = 5.0

# Whitelist metrik harian: nama publik -> (kolom daily, skala).
METRIK_DAILY = {
    "steps": ("steps", 1.0),
    "resting_hr": ("resting_hr", 1.0),
    "hrv": ("hrv_last_night", 1.0),
    "sleep_hours": ("sleep_seconds", 1.0 / 3600.0),
    "sleep_score": ("sleep_score", 1.0),
    "stress": ("stress_avg", 1.0),
    "body_battery_max": ("bb_max", 1.0),
    "respirasi_tidur": ("respirasi_tidur", 1.0),
}
# Whitelist metrik turunan: nama publik -> (metric derived_daily,
# kolom) — z-score baseline M0 per tanggal.
METRIK_DERIVED = {
    "hrv_z": ("hrv", "z_score"),
    "rhr_z": ("rhr", "z_score"),
    "tidur_z": ("tidur", "z_score"),
    "stres_z": ("stres", "z_score"),
    "respirasi_z": ("respirasi", "z_score"),
}

__all__ = ["connect_ro", "tren_metrik", "banding_periode",
           "distribusi_aktivitas", "cari_health_records",
           "MAKS_BARIS"]


def _db_path(db_path=None):
    if db_path is not None:
        return Path(db_path)
    import history_store
    return history_store.GARMIN_HOME / "history.db"


def connect_ro(db_path=None):
    """Koneksi strictly read-only (URI mode=ro) + timeout via
    progress handler. Upaya tulis apa pun pada koneksi ini
    melempar sqlite3.OperationalError."""
    path = _db_path(db_path)
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    batas = time.monotonic() + TIMEOUT_DETIK

    def _penjaga_waktu():
        return 1 if time.monotonic() > batas else 0

    conn.set_progress_handler(_penjaga_waktu, 1000)
    return conn


def _validasi_tanggal(nama, nilai):
    if not isinstance(nilai, str):
        raise ValueError(f"{nama} wajib string YYYY-MM-DD")
    try:
        d = date.fromisoformat(nilai)
    except ValueError:
        raise ValueError(f"{nama} tidak sah: {nilai!r}")
    if d.isoformat() != nilai:
        raise ValueError(f"{nama} tidak sah: {nilai!r}")
    return nilai


def _nilai_metrik(conn, metrik, dari, sampai, batas=None):
    """Pasangan (tanggal, nilai) satu metrik whitelist pada
    rentang tanggal, terurut tanggal. Nilai null dilewati."""
    if metrik in METRIK_DAILY:
        kolom, skala = METRIK_DAILY[metrik]
        sql = (f"SELECT date, {kolom} FROM daily"
               " WHERE date BETWEEN ? AND ?"
               f" AND {kolom} IS NOT NULL ORDER BY date")
        params = (dari, sampai)
        ambil = lambda r: (r[0], r[1] * skala)
    elif metrik in METRIK_DERIVED:
        metric, kolom = METRIK_DERIVED[metrik]
        sql = (f"SELECT date, {kolom} FROM derived_daily"
               " WHERE metric = ? AND date BETWEEN ? AND ?"
               f" AND {kolom} IS NOT NULL ORDER BY date")
        params = (metric, dari, sampai)
        ambil = lambda r: (r[0], r[1])
    else:
        raise ValueError(
            f"metrik tidak dikenal: {metrik!r} (whitelist: "
            f"{sorted(METRIK_DAILY) + sorted(METRIK_DERIVED)})")
    if batas is not None:
        sql += " LIMIT ?"
        params = params + (int(batas),)
    return [ambil(r) for r in conn.execute(sql, params)]


def tren_metrik(metrik, dari, sampai, conn=None, db_path=None):
    """Tren satu metrik whitelist pada rentang tanggal bebas:
    daftar {tanggal, nilai} terurut, MAKS 90 baris."""
    _validasi_tanggal("dari", dari)
    _validasi_tanggal("sampai", sampai)
    own = conn is None
    conn = conn or connect_ro(db_path)
    try:
        rows = _nilai_metrik(conn, metrik, dari, sampai,
                             batas=MAKS_BARIS)
        return [{"tanggal": d,
                 "nilai": round(v, 2) if isinstance(v, float)
                 else v}
                for d, v in rows]
    finally:
        if own:
            conn.close()


def banding_periode(metrik, tanggal_acuan, conn=None,
                    db_path=None):
    """Perbandingan median metrik SEBELUM vs SESUDAH tanggal
    acuan (mis. tanggal MCU/event): masing-masing dengan n —
    pasangan (n, median) ini yang dinilai ai_guardrails."""
    _validasi_tanggal("tanggal_acuan", tanggal_acuan)
    own = conn is None
    conn = conn or connect_ro(db_path)
    try:
        semua = _nilai_metrik(conn, metrik, "0001-01-01",
                              "9999-12-31")
        sebelum = [v for d, v in semua if d < tanggal_acuan]
        sesudah = [v for d, v in semua if d >= tanggal_acuan]
        def _ringkas(vals):
            return {
                "n": len(vals),
                "median": (round(statistics.median(vals), 2)
                           if vals else None)}
        return {"metrik": metrik, "tanggalAcuan": tanggal_acuan,
                "sebelum": _ringkas(sebelum),
                "sesudah": _ringkas(sesudah)}
    finally:
        if own:
            conn.close()


def distribusi_aktivitas(dari, sampai, conn=None, db_path=None):
    """Distribusi aktivitas per cabang (tipe Garmin) pada
    rentang tanggal: jumlah sesi, total menit, total km.
    Aktivitas tombstone (D23) dikeluarkan."""
    _validasi_tanggal("dari", dari)
    _validasi_tanggal("sampai", sampai)
    own = conn is None
    conn = conn or connect_ro(db_path)
    try:
        rows = conn.execute(
            "SELECT type, COUNT(*) AS n,"
            " COALESCE(SUM(duration_seconds), 0) AS dur,"
            " COALESCE(SUM(distance_meters), 0) AS dist"
            " FROM activities"
            " WHERE substr(start_local, 1, 10) BETWEEN ? AND ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " GROUP BY type ORDER BY n DESC, type"
            " LIMIT ?", (dari, sampai, MAKS_BARIS)).fetchall()
        return [{"tipe": r[0], "jumlah": r[1],
                 "totalMenit": int(round(r[2] / 60.0)),
                 "totalKm": round(r[3] / 1000.0, 2)}
                for r in rows]
    finally:
        if own:
            conn.close()


def cari_health_records(parameter=None, dari=None, sampai=None,
                        conn=None, db_path=None):
    """Pencarian health_records (D47): pola LIKE pada parameter
    dan/atau rentang tanggal; terurut terbaru dulu, MAKS 90."""
    if dari is not None:
        _validasi_tanggal("dari", dari)
    if sampai is not None:
        _validasi_tanggal("sampai", sampai)
    own = conn is None
    conn = conn or connect_ro(db_path)
    try:
        sql = "SELECT * FROM health_records WHERE 1 = 1"
        params = []
        if parameter is not None:
            sql += " AND parameter LIKE ?"
            params.append(f"%{parameter}%")
        if dari is not None:
            sql += " AND tanggal >= ?"
            params.append(dari)
        if sampai is not None:
            sql += " AND tanggal <= ?"
            params.append(sampai)
        sql += " ORDER BY tanggal DESC, id DESC LIMIT ?"
        params.append(MAKS_BARIS)
        return [dict(r) for r in conn.execute(sql, params)]
    finally:
        if own:
            conn.close()


# ---------- CLI (kompatibel pemakaian lama, kini read-only) ----

RECORD_KEYS = {
    "sleep": ("Tidur terpendek", "Tidur terpanjang"),
    "sleep-score": ("Skor tidur terendah", "Skor tidur tertinggi"),
    "hrv": ("HRV malam terendah", "HRV malam tertinggi"),
    "steps": ("Langkah terbanyak sehari",
              "Langkah tersedikit sehari"),
    "resting-hr": ("Detak jantung istirahat terendah", "Detak jantung istirahat tertinggi"),
    "body-battery": ("Body Battery maks terendah",
                     "Body Battery maks tertinggi"),
    "stress": ("Stres rata-rata tertinggi",),
}


def _ringkasan_bulan_median(conn, month):
    """Ringkasan satu bulan dengan definisi KANONIS yang sama
    dengan blok monthlyAggregates snapshot (Gelombang 4, D82-G;
    audit chat AI C-09): nilai tengah (median) per metrik +
    jumlah hari valid per metrik. None bila bulan tanpa data."""
    import statistics as _st
    rows = conn.execute(
        "SELECT hrv_last_night, resting_hr, sleep_seconds,"
        " sleep_score, stress_avg, respirasi_tidur, steps"
        " FROM daily WHERE substr(date, 1, 7) = ?",
        (month,)).fetchall()

    def med(idx, skala=1.0):
        vals = [r[idx] * skala for r in rows
                if r[idx] is not None]
        return (round(_st.median(vals), 1) if vals else None), \
            len(vals)

    if not rows:
        return None
    hrv_m, hrv_n = med(0)
    rhr_m, rhr_n = med(1)
    slp_m, slp_n = med(2, 1 / 3600.0)
    sts_m, sts_n = med(4)
    rsp_m, rsp_n = med(5)
    stp_m, stp_n = med(6)
    return {
        "month": month, "daysValid": len(rows),
        "hrvMedian": hrv_m, "rhrMedian": rhr_m,
        "sleepMedian": slp_m, "stressMedian": sts_m,
        "respirasiTidurMedian": rsp_m, "stepsMedian": stp_m,
        "nValidMetrik": {"hrv": hrv_n, "rhr": rhr_n,
                         "tidur": slp_n, "stres": sts_n,
                         "respirasiTidur": rsp_n,
                         "langkah": stp_n},
        "statistik": "median (nilai tengah) — definisi sama "
                     "dengan blok monthlyAggregates snapshot"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date")
    ap.add_argument("--month")
    ap.add_argument("--records", action="store_true")
    ap.add_argument("--worst", choices=list(RECORD_KEYS))
    ap.add_argument("--best", choices=list(RECORD_KEYS))
    ap.add_argument("--activities-on")
    ap.add_argument("--range", nargs=2, metavar=("START", "END"))
    ap.add_argument("--metric", default="steps")
    # Gelombang 4 (D84-G): fungsi whitelist yang dulu tidak
    # terjangkau perute kini perintah CLI read-only resmi.
    ap.add_argument("--tren", nargs=3,
                    metavar=("METRIK", "DARI", "SAMPAI"))
    ap.add_argument("--banding", nargs=2,
                    metavar=("METRIK", "TANGGAL"))
    ap.add_argument("--distribusi", nargs=2,
                    metavar=("DARI", "SAMPAI"))
    # WP-6 (D175-G): episode lintas-waktu Lapis 3 — ringkasan
    # episode tersimpan (hemat token), bukan baris mentah.
    ap.add_argument("--episodes", action="store_true")
    ap.add_argument("--episode-jenis", default=None)
    args = ap.parse_args()

    from history_store import (all_time_records, history_range)
    conn = connect_ro()
    rng = history_range(conn)
    out = {"historyRange": rng}

    if args.date:
        row = conn.execute(
            "SELECT * FROM daily WHERE date = ?",
            (args.date,)).fetchone()
        if row:
            d = dict(row)
            if d.get("sleep_seconds"):
                d["sleep_hours"] = round(d["sleep_seconds"] / 3600, 2)
            out.update({"found": True, "date": args.date, "day": d})
        else:
            out.update({
                "found": False, "date": args.date,
                "note": f"Tidak ada data Garmin pada {args.date}. "
                        f"Data tersedia {rng['firstDate']} s/d "
                        f"{rng['lastDate']}."})
    elif args.month:
        # Gelombang 4 (D82-G/C-09): definisi median kanonis —
        # versi lama memakai rata-rata history_store sehingga
        # angka CLI berbeda dari snapshot untuk bulan yang sama.
        ringkasan = _ringkasan_bulan_median(conn, args.month)
        if ringkasan:
            out.update({"found": True,
                        "monthlyAggregate": ringkasan})
        else:
            out.update({
                "found": False, "month": args.month,
                "note": f"Tidak ada data Garmin pada bulan "
                        f"{args.month}."})
    elif args.records:
        out.update({"found": True,
                    "records": all_time_records(conn)})
    elif args.worst or args.best:
        key = args.worst or args.best
        labels = RECORD_KEYS[key]
        label = labels[0] if args.worst else labels[-1]
        match = [r for r in all_time_records(conn)
                 if r["label"] == label]
        out.update({"found": bool(match),
                    "record": match[0] if match else None})
    elif args.activities_on:
        rows = conn.execute(
            "SELECT * FROM activities WHERE"
            " substr(start_local, 1, 10) = ? ORDER BY start_local",
            (args.activities_on,)).fetchall()
        out.update({"found": len(rows) > 0, "date": args.activities_on,
                    "activities": [dict(r) for r in rows]})
    elif args.range:
        col = {"steps": "steps", "sleep": "sleep_seconds",
               "hrv": "hrv_last_night", "resting-hr": "resting_hr",
               "stress": "stress_avg", "sleep-score": "sleep_score",
               "body-battery": "bb_max"}.get(args.metric, "steps")
        # Gelombang 4 (D82-G/C-09, tes P-T04): nilai tengah
        # (median) + n — versi lama memakai AVG sehingga berbeda
        # definisi dari snapshot.
        import statistics as _st
        vals = [r[0] for r in conn.execute(
            f"SELECT {col} FROM daily WHERE date BETWEEN ? AND ?"
            f" AND {col} IS NOT NULL ORDER BY date",
            (args.range[0], args.range[1]))]
        scale = 1 / 3600 if col == "sleep_seconds" else 1.0
        out.update({
            "found": len(vals) > 0, "metric": args.metric,
            "range": args.range, "daysWithData": len(vals),
            "median": round(_st.median(vals) * scale, 2)
            if vals else None,
            "min": round(min(vals) * scale, 2) if vals else None,
            "max": round(max(vals) * scale, 2) if vals else None})
    elif args.tren:
        metrik, dari, sampai = args.tren
        baris = tren_metrik(metrik, dari, sampai)
        out.update({"found": bool(baris), "metric": metrik,
                    "range": [dari, sampai], "tren": baris})
    elif args.banding:
        metrik, tanggal = args.banding
        hasil = banding_periode(metrik, tanggal)
        out.update({"found": True, "metric": metrik,
                    "tanggalAcuan": tanggal, "banding": hasil})
    elif args.distribusi:
        dari, sampai = args.distribusi
        dist = distribusi_aktivitas(dari, sampai)
        out.update({"found": bool(dist), "range": [dari, sampai],
                    "distribusi": dist})
    elif args.episodes:
        # WP-6: baca tabel episodes lewat modul episodes (koneksi
        # ro yang sama); tabel belum ada (basis data lama) ->
        # found False jujur, bukan galat.
        try:
            import episodes as _epmod
            eps = _epmod.daftar_episodes(
                conn, jenis=args.episode_jenis)
        except Exception:
            eps = []
        out.update({"found": bool(eps), "episodes": eps,
                    "jumlahEpisode": len(eps)})
    else:
        out.update({
            "found": False,
            "note": "Berikan --date, --month, --records, "
                    "--worst/--best, --activities-on, --range, "
                    "--tren, --banding, --distribusi, "
                    "atau --episodes."})

    print(json.dumps(out, indent=2, ensure_ascii=False))
    conn.close()


if __name__ == "__main__":
    main()
