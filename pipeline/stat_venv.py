#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pembantu pemanggilan statistik venv — Adopsi ruptures + pingouin
(D108-G, persetujuan user 2026-12-02 13:28 WIB).

Pipeline proyek ini murni pustaka standar Python. Dua paket
statistik hasil uji coba 3 teratas (D107-G) — ruptures 1.1.10 dan
pingouin 0.7.0 — tinggal di venv terisolasi
`~/workspace/tools/trial-venv/`, BUKAN di lingkungan pipeline.
Modul ini adalah satu-satunya jembatan: ia menjalankan potongan
kode Python kecil di interpreter venv itu lewat subprocess,
mengirim muatan JSON lewat berkas sementara, dan membaca hasil
JSON dari stdout.

Jalur interpreter dapat diganti lewat variabel lingkungan
GARMIN_STAT_VENV_PYTHON (dipakai tes untuk mensimulasikan venv
absen, dan kelak bila venv dipindah).

ATURAN DEGRADASI JUJUR (dikunci D108-G): bila interpreter venv
tidak ada, paket tidak terimpor, proses gagal, atau keluarannya
rusak, fungsi jalankan() melempar VenvTidakTersedia dengan alasan
yang dapat dibaca manusia. Pemanggil WAJIB menangkapnya dan
mencatat langkah terkait sebagai "lewat — tidak tersedia" di
keluaran siklus; sinkron/build TIDAK boleh gagal karenanya.
"""

import json
import os
import subprocess
import tempfile
from pathlib import Path

VENV_PYTHON_BAKU = (Path.home() / "workspace" / "tools"
                    / "trial-venv" / "bin" / "python")
BATAS_DETIK = 600


class VenvTidakTersedia(Exception):
    """Venv statistik tidak dapat dipakai; bawa alasan awam."""


def python_venv():
    """Path interpreter venv statistik (env override diutamakan)."""
    env = os.environ.get("GARMIN_STAT_VENV_PYTHON")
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
            f"interpreter venv statistik tidak ditemukan di {py}")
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
            f"proses statistik venv melewati batas {BATAS_DETIK} detik")
    except OSError as e:
        raise VenvTidakTersedia(
            f"interpreter venv statistik tidak dapat dijalankan: {e}")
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
            f"proses statistik venv gagal: {sebab}")
    try:
        hasil = json.loads(proc.stdout)
    except ValueError:
        raise VenvTidakTersedia(
            "keluaran proses statistik venv bukan JSON yang sah")
    if not isinstance(hasil, dict):
        raise VenvTidakTersedia(
            "keluaran proses statistik venv bukan objek JSON")
    if hasil.get("_galat"):
        raise VenvTidakTersedia(str(hasil["_galat"]))
    return hasil
