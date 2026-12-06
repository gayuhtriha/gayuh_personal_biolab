#!/usr/bin/env python3
"""Backfill & ekstraksi respirasi dari raw payload (D7, Step 0.9).

Dua kolom baru tabel daily (migrasi di history_store):
- respirasi_bangun <- field `avgWakingRespirationValue` pada body
  flat /usersummary-service/usersummary/daily.
- respirasi_tidur  <- field `averageRespirationValue` pada item
  /sleep-service/sleep/dailySleepSummariesByDate (sumber tidur yang
  memang sudah diambil pipeline) dan /sleep-service/sleep/
  dailySleep.

Sumber nilai: berkas raw content-addressed di GARMIN_HOME/raw
(index.jsonl + files/<sha256>.json) — body yang sama yang sudah
diambil sinkron-sinkron sebelumnya, jadi backfill satu kali ini
tidak memanggil API sama sekali. Untuk setiap tanggal, nilai dari
fetch TERAKHIR yang menang (baris index dibaca berurutan; entri
belakangan menimpa entri sebelumnya untuk tanggal yang sama).

Semantik pengisian: ISI-ONLY. UPDATE hanya menyentuh baris yang
kolomnya masih NULL dan yang punya nilai raw non-null — nilai yang
sudah tersimpan tidak pernah ditimpa dan tidak pernah di-null-kan
(selaras aturan kehadiran D20: ketiadaan field != nilai 0).

Pemakaian:
- Satu kali (CLI): `python3 respirasi_backfill.py` -> laporan JSON
  {terisi per kolom, rentang tanggal, cakupan akhir}.
- Tiap sinkron: sync.py memanggil apply_respirasi(conn_kandidat,
  staging/raw) sesudah fase kelengkapan (body flat tanggal belum
  FINAL baru saja diambil ulang completeness) dan sebelum fase
  baseline, agar respirasi_tidur ikut terbaca mesin baseline pada
  run yang sama.
"""
import json
import sys
from pathlib import Path


def latest_respirasi_maps(raw_dir):
    """Baca raw/index.jsonl -> (bangun, tidur): peta tanggal ->
    nilai respirasi dari fetch terakhir per tanggal.

    Body rusak/hilang dilewati diam-diam (raw adalah arsip
    best-effort; ketiadaan nilai berarti tanggal itu tetap NULL).
    """
    raw_dir = Path(raw_dir)
    bangun, tidur = {}, {}
    index = raw_dir / "index.jsonl"
    if not index.exists():
        return bangun, tidur
    for line in index.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            e = json.loads(line)
        except json.JSONDecodeError:
            continue
        f = e.get("file")
        ep = e.get("endpoint", "")
        if not f:
            continue
        is_bangun = "usersummary/daily" in ep
        is_tidur = "dailySleep" in ep
        if not (is_bangun or is_tidur):
            continue
        try:
            body = json.loads((raw_dir / f).read_text(encoding="utf-8"))
        except Exception:
            continue
        if is_bangun and isinstance(body, dict):
            d = body.get("calendarDate")
            v = body.get("avgWakingRespirationValue")
            if d and v is not None:
                bangun[d] = float(v)
        if is_tidur:
            items = body if isinstance(body, list) else [body]
            for it in items:
                if not isinstance(it, dict):
                    continue
                d = it.get("calendarDate")
                v = it.get("averageRespirationValue")
                if d and v is not None:
                    tidur[d] = float(v)
    return bangun, tidur


def apply_respirasi(conn, raw_dir):
    """Isi kolom respirasi daily yang masih NULL dari peta raw
    terbaru. Mengembalikan laporan hitungan pengisian run ini."""
    import history_store
    history_store.ensure_integrity_schema(conn)
    bangun, tidur = latest_respirasi_maps(raw_dir)
    n_bangun = n_tidur = 0
    for d, v in bangun.items():
        cur = conn.execute(
            "UPDATE daily SET respirasi_bangun = ?"
            " WHERE date = ? AND respirasi_bangun IS NULL", (v, d))
        n_bangun += cur.rowcount
    for d, v in tidur.items():
        cur = conn.execute(
            "UPDATE daily SET respirasi_tidur = ?"
            " WHERE date = ? AND respirasi_tidur IS NULL", (v, d))
        n_tidur += cur.rowcount
    conn.commit()
    return {"respirasi_bangun_terisi": n_bangun,
            "respirasi_tidur_terisi": n_tidur,
            "peta_bangun": len(bangun), "peta_tidur": len(tidur)}


def cakupan(conn):
    """Ringkasan cakupan akhir kedua kolom di tabel daily."""
    out = {}
    for col in ("respirasi_bangun", "respirasi_tidur"):
        n, lo, hi = conn.execute(
            f"SELECT COUNT({col}), MIN(date), MAX(date) FROM daily"
            f" WHERE {col} IS NOT NULL").fetchone()
        out[col] = {"tanggal_terisi": n or 0,
                    "dari": lo, "sampai": hi}
    return out


def backfill_respirasi(raw_dir=None):
    """Backfill satu kali pada DB GARMIN_HOME aktif. Mengembalikan
    laporan {pengisian, cakupan}."""
    import history_store
    conn = history_store.connect()
    try:
        raw = Path(raw_dir) if raw_dir else history_store.GARMIN_HOME / "raw"
        laporan = apply_respirasi(conn, raw)
        return {"pengisian": laporan, "cakupan": cakupan(conn)}
    finally:
        conn.close()


def main():
    print(json.dumps(backfill_respirasi(), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
