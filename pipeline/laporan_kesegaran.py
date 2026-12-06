#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pemeriksa & penyegar kesegaran laporan PDF (D183-G Bagian 1d).

Antarmuka pipeline <-> Space (kontrak TETAP, jangan diubah tanpa
mencatat): dipanggil TANPA argumen, mencetak TEPAT SATU baris JSON
ke stdout:

    {"ok": bool, "diperbarui": bool, "sync_id": int|null,
     "data_sampai": "YYYY-MM-DD"|null, "alasan": str|null}

dan SELALU exit 0 untuk semua keadaan bisnis (termasuk gagal
regenerasi) — pemanggil (alur unduh Space / sync) memutuskan
sendiri tindak lanjutnya; kegagalan di sini bersifat gagal-lunak:
berkas lama tetap disajikan pemanggil.

Logika:
  1. Baca penunjuk docs/laporan_contoh/laporan_terbaru.json.
  2. Tentukan (dari history.db, read-only):
       - sinkron lulus terakhir (sync_log: status sukses +
         gerbang lulus), dan
       - tanggal tersedia terakhir <= kemarin (Asia/Jakarta)
         dari tabel daily (aturan batas data laporan: hari
         berjalan tidak pernah masuk).
  3. Penunjuk BASI bila untuk salah satu dari 3 format:
     entri hilang / medan hilang / sync_id penunjuk < sinkron
     lulus terakhir / data_sampai penunjuk < tanggal tersedia.
  4. Bila basi: jalankan report_engine.py untuk 3 format dengan
     --tanggal = hari ini (Asia/Jakarta) dan --keluaran konvensi
     AWALAN_BERKAS di docs/laporan_contoh/, lalu baca ulang
     penunjuk. ok=true hanya bila penunjuk akhir segar untuk
     ketiga format; selain itu ok=false + alasan.
"""

import json
import sqlite3
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

AKAR = Path(__file__).resolve().parent
FOLDER_LAPORAN = AKAR / "docs" / "laporan_contoh"
PENUNJUK = FOLDER_LAPORAN / "laporan_terbaru.json"
DB = AKAR / "history.db"
ZONA = ZoneInfo("Asia/Jakarta")
AWALAN_BERKAS = {
    "mingguan": "Laporan_Mingguan",
    "bulanan": "Laporan_Bulanan",
    "klinis": "Doctor_Brief",
}
VENV_PYTHON = (Path.home() / "workspace" / "tools" / "report-venv"
               / "bin" / "python")


def _baca_penunjuk():
    try:
        data = json.loads(PENUNJUK.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _keadaan_db():
    """(sync_lulus_terakhir, tanggal_tersedia) dari history.db."""
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    try:
        sync_id = None
        for syarat in ("status = 'sukses' AND gate = 'lulus'",
                       "gate = 'lulus'"):
            try:
                r = con.execute(
                    f"SELECT id FROM sync_log WHERE {syarat} "
                    "ORDER BY id DESC LIMIT 1").fetchone()
            except sqlite3.Error:
                r = None
            if r:
                sync_id = int(r[0])
                break
        kemarin = (datetime.now(ZONA).date()
                   - timedelta(days=1)).isoformat()
        r = con.execute(
            "SELECT MAX(date) FROM daily WHERE date <= ?",
            (kemarin,)).fetchone()
        tersedia = r[0] if r else None
        return sync_id, tersedia
    finally:
        con.close()


def _penilaian(penunjuk, sync_lulus, tersedia):
    """-> (segar: bool, alasan: str|None, sync_id_min, data_min).
    sync_id/data_sampai yang dilaporkan adalah nilai PALING
    MENAHAN (minimum) antar format pada penunjuk."""
    sync_vals, data_vals = [], []
    for jenis in AWALAN_BERKAS:
        entri = penunjuk.get(jenis)
        if not isinstance(entri, dict):
            return False, f"penunjuk format {jenis} hilang", None, None
        sid = entri.get("sync_id")
        ds = entri.get("data_sampai")
        if sid is None or not ds:
            return (False,
                    f"medan sync_id/data_sampai format {jenis} hilang",
                    None, None)
        sync_vals.append(int(sid))
        data_vals.append(str(ds))
    sync_min = min(sync_vals) if sync_vals else None
    data_min = min(data_vals) if data_vals else None
    if sync_lulus is not None and sync_min is not None \
            and sync_min < sync_lulus:
        return (False,
                f"sync_id penunjuk {sync_min} < sinkron lulus "
                f"terakhir {sync_lulus}", sync_min, data_min)
    if tersedia is not None and data_min is not None \
            and data_min < tersedia:
        return (False,
                f"data_sampai penunjuk {data_min} < tanggal "
                f"tersedia {tersedia}", sync_min, data_min)
    return True, None, sync_min, data_min


def _regenerasi(tanggal_buat):
    """Jalankan report_engine 3 format. -> alasan gagal | None."""
    py = str(VENV_PYTHON) if VENV_PYTHON.exists() else sys.executable
    for jenis, awalan in AWALAN_BERKAS.items():
        keluaran = (FOLDER_LAPORAN
                    / f"{awalan}_{tanggal_buat.isoformat()}.pdf")
        proc = subprocess.run(
            [py, str(AKAR / "report_engine.py"), "--jenis", jenis,
             "--tanggal", tanggal_buat.isoformat(),
             "--keluaran", str(keluaran)],
            capture_output=True, text=True, timeout=600)
        if proc.returncode != 0:
            return (f"regenerasi {jenis} gagal: "
                    f"{(proc.stderr or proc.stdout or '')[-300:]}")
    return None


def main():
    diperbarui = False
    alasan = None
    ok = False
    sync_out, data_out = None, None
    try:
        if not DB.exists():
            alasan = "history.db tidak ditemukan"
        else:
            sync_lulus, tersedia = _keadaan_db()
            penunjuk = _baca_penunjuk()
            segar, alasan_basi, sync_out, data_out = _penilaian(
                penunjuk, sync_lulus, tersedia)
            if segar:
                ok = True
            else:
                diperbarui = True
                gagal = _regenerasi(datetime.now(ZONA).date())
                if gagal:
                    alasan = gagal
                else:
                    penunjuk = _baca_penunjuk()
                    segar2, alasan2, sync_out, data_out = _penilaian(
                        penunjuk, sync_lulus, tersedia)
                    ok = bool(segar2)
                    alasan = None if segar2 else (
                        f"penunjuk tetap basi sesudah regenerasi: "
                        f"{alasan2}")
    except Exception as e:  # gagal-lunak: tetap satu baris JSON
        alasan = f"{type(e).__name__}: {e}"
        ok = False
    print(json.dumps({
        "ok": ok, "diperbarui": diperbarui, "sync_id": sync_out,
        "data_sampai": data_out, "alasan": alasan,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
