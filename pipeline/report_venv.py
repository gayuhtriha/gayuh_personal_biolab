#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pembantu pemanggilan venv laporan — jembatan report-venv
(W-10, D135-G).

Pola yang sama dengan stat_venv.py (D108-G), untuk alasan yang
sama: pipeline proyek murni pustaka standar Python, sedangkan
paket laporan (reportlab + pypdf) tinggal di venv terisolasi
`~/workspace/tools/report-venv/`. Mesin laporan sendiri sudah
menjembatani dirinya untuk pemakaian CLI (_pastikan_reportlab
di report_engine.py menjalankan ulang proses ke venv), tetapi
suite laporan (tests_report.py) dari python sistem tetap mati
di tengah jalan (audit ulang sistem 2026-12-03, W-10):
pembacaan PDF di tes mengimpor pypdf dalam-proses, dan impor
dalam-proses report_engine memicu jalan-ulang mesin ke venv
yang mengakhiri proses induk. Modul ini jembatan sisi-tesnya:
menjalankan potongan kode kecil di interpreter venv lewat
subprocess, muatan JSON lewat berkas sementara, hasil JSON
dari stdout.

Jalur interpreter dapat diganti lewat variabel lingkungan
GARMIN_REPORT_VENV_PYTHON (dipakai tes untuk mensimulasikan
venv absen, dan kelak bila venv dipindah).

ATURAN DEGRADASI JUJUR (meniru stat_venv): bila interpreter
venv tidak ada, paket tidak terimpor, proses gagal, atau
keluarannya rusak, jalankan() melempar VenvTidakTersedia
dengan alasan yang dapat dibaca manusia. Pemanggil memutuskan
akibatnya secara eksplisit — tidak ada kegagalan diam.
"""

import json
import os
import subprocess
import tempfile
from pathlib import Path

VENV_PYTHON_BAKU = (Path.home() / "workspace" / "tools"
                    / "report-venv" / "bin" / "python")
BATAS_DETIK = 600


class VenvTidakTersedia(Exception):
    """Venv laporan tidak dapat dipakai; bawa alasan awam."""


def python_venv():
    """Path interpreter venv laporan (env override diutamakan)."""
    env = os.environ.get("GARMIN_REPORT_VENV_PYTHON")
    if env:
        return Path(env)
    return VENV_PYTHON_BAKU


def jalankan(kode, muatan):
    """Jalankan `kode` (sumber Python) di interpreter venv dengan
    sys.argv[1] = path berkas JSON berisi `muatan`. Kode itu harus
    mencetak tepat satu dokumen JSON ke stdout. Mengembalikan
    dict hasil. Melempar VenvTidakTersedia bila apa pun gagal."""
    py = python_venv()
    if not py.exists():
        raise VenvTidakTersedia(
            f"interpreter venv laporan tidak ditemukan di {py}")
    berkas = None
    try:
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False,
                encoding="utf-8") as f:
            json.dump(muatan, f)
            berkas = f.name
        proc = subprocess.run(
            [str(py), "-c", kode, berkas],
            capture_output=True, text=True, timeout=BATAS_DETIK)
    except subprocess.TimeoutExpired:
        raise VenvTidakTersedia(
            f"proses laporan venv melewati batas {BATAS_DETIK} detik")
    except OSError as e:
        raise VenvTidakTersedia(
            f"interpreter venv laporan tidak dapat dijalankan: {e}")
    finally:
        if berkas:
            try:
                os.unlink(berkas)
            except OSError:
                pass
    if proc.returncode != 0:
        ekor = (proc.stderr or "").strip().splitlines()
        sebab = ekor[-1] if ekor else f"kode keluar {proc.returncode}"
        raise VenvTidakTersedia(
            f"proses laporan venv gagal: {sebab}")
    try:
        hasil = json.loads(proc.stdout)
    except ValueError:
        raise VenvTidakTersedia(
            "keluaran proses laporan venv bukan JSON yang sah")
    if not isinstance(hasil, dict):
        raise VenvTidakTersedia(
            "keluaran proses laporan venv bukan objek JSON")
    if hasil.get("_galat"):
        raise VenvTidakTersedia(str(hasil["_galat"]))
    return hasil
