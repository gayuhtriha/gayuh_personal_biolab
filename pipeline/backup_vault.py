#!/usr/bin/env python3
"""backup_vault.py — cadangan atomik terenkripsi + uji pulih
(WP-6, D175-G).

Maksud awam: lima berkas paling berharga proyek — history.db,
series.db, config.json, DECISIONS.md, dan app.db milik Space
salinan — dibungkus menjadi cadangan terenkripsi (tersandi) yang
utuh atau tidak sama sekali (atomik: berkas tujuan hanya diganti
lewat penukaran rename sesudah seluruh isi selesai ditulis), masing-
masing dengan sidik SHA-256 isi aslinya. app.db Space dibaca SAJA
(sqlite .backup baca-saja); skrip ini tidak pernah menulis ke
wilayah Space.

Enkripsi memakai perkakas yang sudah ada di mesin: `openssl enc
-aes-256-cbc -salt -pbkdf2` dengan kunci dari berkas kunci lokal
berizin ketat 0600 di dalam wilayah salinan, DI LUAR manifes kode
(`.vault_key`, dibuat sekali bila belum ada; nilai kuncinya tidak
pernah dicetak/ditulis ke berkas lain mana pun).

Setiap pembuatan cadangan WAJIB lolos uji pulih otomatis: hasil
enkripsi didekripsi ke direktori sementara, checksum SHA-256
dibandingkan dengan manifes, dan PRAGMA integrity_check basis
data hasil pulih harus "ok". Cadangan yang gagal uji pulih
dihapus dan skrip keluar bukan-nol.

CLI:
  python3 backup_vault.py              -> buat cadangan + uji pulih
  python3 backup_vault.py --pulih <dir> -> pulihkan satu set ke <dir>
"""
import hashlib
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

JKT = ZoneInfo("Asia/Jakarta")
KUNCI_PATH = HERE / ".vault_key"
VAULT_DIR = HERE / "vault"
SPACE_APP_DB = (Path.home() / "workspace" / "ts-spaces"
                / "gayuh-biolab-graph" / "app.db")

SASARAN = ("history.db", "series.db", "config.json", "DECISIONS.md",
           "app.db")


def _sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for blok in iter(lambda: f.read(1 << 20), b""):
            h.update(blok)
    return h.hexdigest()


def _pastikan_kunci():
    """Berkas kunci lokal 0600; dibuat sekali dari openssl rand
    bila belum ada. Nilai kunci tidak pernah dikembalikan/dicetak —
    hanya jalurnya yang dipakai sebagai -pass file:."""
    if not KUNCI_PATH.exists():
        r = subprocess.run(
            ["openssl", "rand", "-hex", "32"],
            capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError("openssl rand gagal membuat kunci")
        fd = os.open(KUNCI_PATH, os.O_WRONLY | os.O_CREAT | os.O_EXCL,
                     0o600)
        try:
            os.write(fd, (r.stdout.strip() + "\n").encode())
        finally:
            os.close(fd)
    os.chmod(KUNCI_PATH, 0o600)
    return KUNCI_PATH


def _enkripsi(src, dst):
    r = subprocess.run(
        ["openssl", "enc", "-aes-256-cbc", "-salt", "-pbkdf2",
         "-in", str(src), "-out", str(dst),
         "-pass", f"file:{KUNCI_PATH}"],
        capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"enkripsi {src} gagal: {r.stderr[-200:]}")


def _dekripsi(src, dst):
    r = subprocess.run(
        ["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2",
         "-in", str(src), "-out", str(dst),
         "-pass", f"file:{KUNCI_PATH}"],
        capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"dekripsi {src} gagal: {r.stderr[-200:]}")


def _snapshot_db_baca_saja(src, dst):
    """Salinan konsisten satu basis data SQLite lewat .backup API
    dari koneksi baca-saja (sumber tidak pernah ditulis)."""
    conn = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    try:
        out = sqlite3.connect(dst)
        try:
            conn.backup(out)
        finally:
            out.close()
    finally:
        conn.close()


def _integrity(path):
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        return conn.execute("PRAGMA integrity_check").fetchone()[0]
    finally:
        conn.close()


def buat_cadangan(vault_dir=None):
    """Buat satu set cadangan terenkripsi + manifes, lalu uji
    pulih. Mengembalikan dict laporan. Set yang gagal uji pulih
    dihapus dan RuntimeError dilempar."""
    _pastikan_kunci()
    vault_dir = Path(vault_dir) if vault_dir else VAULT_DIR
    vault_dir.mkdir(parents=True, exist_ok=True)
    cap = datetime.now(JKT).strftime("%Y%m%d-%H%M%S")
    set_dir = vault_dir / f"set-{cap}"
    set_dir.mkdir(parents=True, exist_ok=False)
    sumber = {
        "history.db": HERE / "history.db",
        "series.db": HERE / "series.db",
        "config.json": HERE / "config.json",
        "DECISIONS.md": HERE / "DECISIONS.md",
        "app.db": SPACE_APP_DB,
    }
    manifes = {"dibuat_pada": datetime.now(JKT).isoformat(),
               "berkas": {}}
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for nama in SASARAN:
            src = sumber[nama]
            if not src.exists():
                raise RuntimeError(f"sasaran cadangan tidak ada: {src}")
            polos = tmp / nama
            if nama.endswith(".db"):
                _snapshot_db_baca_saja(src, polos)
            else:
                shutil.copy2(src, polos)
            sandi = set_dir / (nama + ".enc")
            _enkripsi(polos, sandi)
            manifes["berkas"][nama] = {
                "sha256": _sha256_file(polos),
                "bytes": polos.stat().st_size,
                "sandi": sandi.name,
                "sha256_sandi": _sha256_file(sandi)}
        (set_dir / "manifest.json").write_text(
            json.dumps(manifes, ensure_ascii=False, indent=1),
            encoding="utf-8")
    laporan = uji_pulih(set_dir)
    if not laporan["lulus"]:
        shutil.rmtree(set_dir)
        raise RuntimeError(
            f"uji pulih GAGAL, set cadangan dihapus: {laporan}")
    manifes["uji_pulih"] = laporan
    (set_dir / "manifest.json").write_text(
        json.dumps(manifes, ensure_ascii=False, indent=1),
        encoding="utf-8")
    return {"set": str(set_dir), "manifes": manifes}


def uji_pulih(set_dir):
    """Dekripsi satu set ke direktori sementara; verifikasi
    checksum semua berkas + integrity_check semua basis data."""
    set_dir = Path(set_dir)
    manifes = json.loads(
        (set_dir / "manifest.json").read_text(encoding="utf-8"))
    hasil = {}
    lulus = True
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for nama, info in manifes["berkas"].items():
            pulih = tmp / nama
            try:
                _dekripsi(set_dir / info["sandi"], pulih)
                cocok = _sha256_file(pulih) == info["sha256"]
            except Exception as e:
                hasil[nama] = {"checksum_cocok": False,
                               "error": str(e)[:200]}
                lulus = False
                continue
            entri = {"checksum_cocok": cocok}
            if nama.endswith(".db"):
                entri["integrity_check"] = _integrity(pulih)
                if entri["integrity_check"] != "ok":
                    lulus = False
            if not cocok:
                lulus = False
            hasil[nama] = entri
    return {"lulus": lulus, "berkas": hasil}


def pulihkan(set_dir, tujuan):
    """Pulihkan (dekripsi) satu set ke direktori tujuan."""
    set_dir = Path(set_dir)
    tujuan = Path(tujuan)
    tujuan.mkdir(parents=True, exist_ok=True)
    manifes = json.loads(
        (set_dir / "manifest.json").read_text(encoding="utf-8"))
    for nama, info in manifes["berkas"].items():
        _dekripsi(set_dir / info["sandi"], tujuan / nama)
    return tujuan


if __name__ == "__main__":
    if "--pulih" in sys.argv:
        i = sys.argv.index("--pulih")
        sets = sorted(VAULT_DIR.glob("set-*"))
        tujuan = Path(sys.argv[i + 1])
        pulihkan(sets[-1], tujuan)
        print(f"dipulihkan dari {sets[-1]} ke {tujuan}")
    else:
        laporan = buat_cadangan()
        print(json.dumps(laporan, ensure_ascii=False, indent=1))
