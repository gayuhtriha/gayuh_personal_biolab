#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Fragment tes Gelombang C (Blueprint v2.0, M13) - T102.

BELUM terintegrasi ke tests_pipeline.py: integrasi (entri
TEST_REGISTRY + peta KELAS) dilakukan koordinator. Fragment ini
mandiri: pola _result/_check meniru tests_pipeline.py persis,
dengan peta kelas lokal KELAS_FRAG.

T102 mengunci report_engine.py:
- ketiga format PDF (mingguan, bulanan, klinis) benar-benar
  ter-generate ke folder sementara lewat subprocess interpreter
  venv laporan (~/workspace/tools/report-venv) dengan --info;
- jumlah halaman: mingguan 2-3, bulanan 4-5, klinis 1-2, dan
  cocok dengan hitungan halaman independen (pypdf);
- ukuran berkas > 0 byte;
- satu angka di PDF mingguan (rata-rata tidur pekan, format
  Indonesia "X,X jam") cocok dengan hitungan ulang independen
  dari history.db di dalam tes ini;
- kejujuran data kosong: bila life_events / health_records masih
  0 baris, PDF wajib memuat label kosongnya ("belum ada data MCU
  tercatat"), bukan angka karangan.
"""

import json
import os
import subprocess
import sys
import tempfile
import time
from datetime import date, timedelta
from pathlib import Path

KELAS_FRAG = {"T102": "peringatan"}

_HOME = Path(__file__).resolve().parent
ENGINE = _HOME / "report_engine.py"
VENV_PYTHON = Path(os.environ.get("REPORT_ENGINE_VENV_PYTHON")
                   or (Path.home() / "workspace" / "tools"
                       / "report-venv" / "bin" / "python"))


def _result(tid, name, category, checks, started, warn=False):
    bad = [c for c in checks if not c["ok"]]
    if bad and warn:
        status = "WARN"
    elif bad:
        status = "FAIL"
    else:
        status = "PASS"
    return {
        "id": tid,
        "name": name,
        "category": category,
        "kelas": KELAS_FRAG.get(tid, "info"),
        "status": status,
        "expected": "; ".join(
            f"{c['label']} = {c['expected']}" for c in checks),
        "actual": "; ".join(
            f"{c['label']} = {c['actual']}" for c in checks),
        "durationMs": int((time.time() - started) * 1000),
        "checks": checks,
    }


def _check(label, expected, actual):
    return {"label": label, "expected": str(expected),
            "actual": str(actual),
            "ok": str(expected) == str(actual)}


def _python_engine():
    """Interpreter untuk menjalankan report_engine: venv laporan
    bila ada (reportlab tinggal di sana), selain itu interpreter
    ini sendiri (report_engine punya jembatan venv sendiri)."""
    return str(VENV_PYTHON) if VENV_PYTHON.exists() \
        else sys.executable


def _ekstrak_teks(pdf):
    """(teks, jumlah_halaman) dari PDF lewat pypdf di venv;
    (None, None) bila tidak bisa."""
    kode = (
        "import sys\n"
        "from pypdf import PdfReader\n"
        "r = PdfReader(sys.argv[1])\n"
        "print(len(r.pages))\n"
        "for p in r.pages:\n"
        "    print(p.extract_text() or '')\n")
    try:
        proc = subprocess.run(
            [_python_engine(), "-c", kode, str(pdf)],
            capture_output=True, text=True, timeout=180)
        if proc.returncode != 0:
            return None, None
        baris = proc.stdout.splitlines()
        return "\n".join(baris[1:]), int(baris[0])
    except Exception:
        return None, None


def _fmt_jam_id(jam):
    """4.4596 -> '4,5 jam' (format yang sama dengan laporan)."""
    s = f"{jam:.1f}"
    return s.replace(".", ",") + " jam"


def test_t102(conn):
    t = time.time()
    checks = []
    tanggal_iso = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    tanggal = date.fromisoformat(tanggal_iso)
    tmp = Path(tempfile.mkdtemp(prefix="wavec-t102-"))
    rentang_halaman = {"mingguan": (2, 3), "bulanan": (4, 5),
                       "klinis": (1, 2)}
    hasil = {}
    for jenis in ("mingguan", "bulanan", "klinis"):
        keluaran = tmp / f"{jenis}.pdf"
        try:
            proc = subprocess.run(
                [_python_engine(), str(ENGINE), "--jenis", jenis,
                 "--tanggal", tanggal_iso, "--keluaran",
                 str(keluaran), "--info"],
                capture_output=True, text=True, timeout=300)
            info = json.loads(
                proc.stdout.strip().splitlines()[-1]) \
                if proc.returncode == 0 and proc.stdout.strip() \
                else {}
            galat = (proc.stderr or "").strip().splitlines()
            hasil[jenis] = {"info": info, "pdf": keluaran,
                            "rc": proc.returncode,
                            "galat": galat[-1] if galat else ""}
        except Exception as e:  # subprocess gagal total
            hasil[jenis] = {"info": {}, "pdf": keluaran, "rc": -1,
                            "galat": str(e)}
        info = hasil[jenis]["info"]
        lo, hi = rentang_halaman[jenis]
        halaman = info.get("halaman")
        byte = info.get("byte") or 0
        checks.append({
            "label": f"{jenis}: ter-generate (exit 0 + JSON --info)",
            "expected": "exit 0, info lengkap",
            "actual": (f"exit {hasil[jenis]['rc']}, info {info}"
                       if info else
                       f"exit {hasil[jenis]['rc']}: "
                       f"{hasil[jenis]['galat'][:120]}"),
            "ok": hasil[jenis]["rc"] == 0
            and info.get("jenis") == jenis
            and info.get("tanggal") == tanggal_iso})
        checks.append({
            "label": f"{jenis}: jumlah halaman dalam rentang "
                     f"{lo}-{hi}",
            "expected": f"{lo}-{hi} halaman",
            "actual": f"{halaman} halaman",
            "ok": isinstance(halaman, int) and lo <= halaman <= hi})
        checks.append({
            "label": f"{jenis}: ukuran berkas > 0 byte dan cocok "
                     f"dengan berkas di folder temp",
            "expected": "> 0 byte, sama dengan ukuran berkas",
            "actual": (f"{byte} byte (info) / "
                       f"{keluaran.stat().st_size if keluaran.exists() else 'tidak ada'}"
                       " byte (berkas)"),
            "ok": byte > 0 and keluaran.exists()
            and keluaran.stat().st_size == byte})
        teks, halaman_independen = _ekstrak_teks(keluaran) \
            if keluaran.exists() else (None, None)
        hasil[jenis]["teks"] = teks
        checks.append({
            "label": f"{jenis}: halaman menurut pypdf independen "
                     f"sama dengan --info",
            "expected": f"{halaman}",
            "actual": f"{halaman_independen}",
            "ok": halaman_independen is not None
            and halaman_independen == halaman})
    # --- verifikasi silang angka: rata-rata tidur pekan ---
    awal_pekan = tanggal - timedelta(days=6)
    detik = [r[0] for r in conn.execute(
        "SELECT sleep_seconds FROM daily WHERE date BETWEEN ? "
        "AND ? AND sleep_seconds IS NOT NULL",
        (awal_pekan.isoformat(), tanggal_iso))]
    rata_jam = (sum(detik) / len(detik) / 3600.0) if detik else None
    label_angka = _fmt_jam_id(rata_jam) if rata_jam is not None \
        else None
    teks_mingguan = hasil.get("mingguan", {}).get("teks") or ""
    checks.append({
        "label": "verifikasi silang: rata-rata tidur pekan di PDF "
                 "mingguan cocok dengan hitungan ulang dari DB "
                 f"({awal_pekan.isoformat()} s/d {tanggal_iso})",
        "expected": label_angka or "tidak ada data tidur",
        "actual": (f"{label_angka} ditemukan di teks PDF"
                   if label_angka and label_angka in teks_mingguan
                   else "tidak ditemukan di teks PDF"),
        "ok": bool(label_angka) and label_angka in teks_mingguan})
    # --- kejujuran data kosong (hanya diuji bila memang kosong) ---
    n_mcu = conn.execute(
        "SELECT COUNT(*) FROM health_records").fetchone()[0]
    teks_klinis = hasil.get("klinis", {}).get("teks") or ""
    if n_mcu == 0:
        checks.append({
            "label": "kejujuran MCU: health_records 0 baris -> "
                     "Doctor Brief berlabel 'belum ada data MCU "
                     "tercatat'",
            "expected": "label kosong tampil",
            "actual": ("tampil" if "belum ada data MCU tercatat"
                       in teks_klinis else "TIDAK tampil"),
            "ok": "belum ada data MCU tercatat" in teks_klinis})
    else:
        checks.append({
            "label": "kejujuran MCU: health_records sudah terisi, "
                     "cek label kosong dilewati",
            "expected": "dilewati", "actual": f"{n_mcu} baris",
            "ok": True})
    n_life = conn.execute(
        "SELECT COUNT(*) FROM life_events").fetchone()[0]
    if n_life == 0:
        checks.append({
            "label": "kejujuran kejadian hidup: life_events 0 "
                     "baris -> Doctor Brief menyatakan belum ada "
                     "catatan",
            "expected": "label kosong tampil",
            "actual": ("tampil" if "Belum ada catatan kejadian "
                       "hidup" in teks_klinis else "TIDAK tampil"),
            "ok": "Belum ada catatan kejadian hidup" in teks_klinis})
    else:
        checks.append({
            "label": "kejujuran kejadian hidup: life_events sudah "
                     "terisi, cek label kosong dilewati",
            "expected": "dilewati", "actual": f"{n_life} baris",
            "ok": True})
    return _result(
        "T102",
        "Mesin laporan M13 (Gelombang C): 3 format PDF "
        "ter-generate, halaman & byte sah, angka tidur pekan "
        "cocok hitungan ulang DB, label data kosong jujur",
        "Data", checks, t)


FRAG_TESTS = [("T102", test_t102, "live", "Data")]


if __name__ == "__main__":
    import sqlite3
    _con = sqlite3.connect(
        f"file:{_HOME / 'history.db'}?mode=ro", uri=True)
    _con.row_factory = sqlite3.Row
    print(json.dumps(test_t102(_con), ensure_ascii=False,
                     indent=2))
