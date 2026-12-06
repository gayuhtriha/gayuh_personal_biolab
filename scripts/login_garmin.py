#!/usr/bin/env python3
"""login_garmin.py — Panduan Interaktif 1x Login Garmin Connect dari Laptop Rumah.

Otomatis mencari berkas biolab_git_penuh.bundle di folder Downloads/Desktop untuk
membaca .vault_key tanpa perlu ekstrak manual, mengenkripsi sesi OAuth Garmin (AES-256-CBC
PBKDF2 10.000 iterasi), mengunggah ke Cloudflare VAULT_R2, dan langsung memicu sinkronisasi
pertama di GitHub Actions.
"""
import getpass
import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request
import warnings
from pathlib import Path

warnings.filterwarnings("ignore", category=DeprecationWarning)
UA = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"


def encrypt_openssl_salted(plaintext: bytes, passphrase_line: str, iterations: int = 10000) -> bytes:
    from cryptography.hazmat.primitives import padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

    pwd = passphrase_line.splitlines()[0].strip().encode("utf-8")
    salt = os.urandom(8)
    dk = hashlib.pbkdf2_hmac("sha256", pwd, salt, iterations, dklen=48)
    key, iv = dk[:32], dk[32:48]

    padder = padding.PKCS7(128).padder()
    padded = padder.update(plaintext) + padder.finalize()
    encryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).encryptor()
    ciphertext = encryptor.update(padded) + encryptor.finalize()
    return b"Salted__" + salt + ciphertext


def extract_vault_key_from_bundle(bundle_path: Path) -> str:
    tmp_dir = Path(tempfile.mkdtemp(prefix="biolab_vk_"))
    try:
        subprocess.run(
            ["git", "init", "-q"],
            cwd=str(tmp_dir),
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        subprocess.run(
            ["git", "fetch", "-q", str(bundle_path.resolve()), "refs/heads/state-lengkap:refs/heads/state-lengkap"],
            cwd=str(tmp_dir),
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        out = subprocess.check_output(
            ["git", "show", "state-lengkap:.vault_key"],
            cwd=str(tmp_dir),
            text=True,
        )
        return out.strip()
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def auto_resolve_vault_key() -> str:
    env_vk = (os.environ.get("BIOLAB_VAULT_KEY") or "").strip()
    if env_vk:
        return env_vk

    home = Path.home()
    candidates = [
        Path.cwd() / "biolab_git_penuh.bundle",
        Path.cwd().parent / "biolab_git_penuh.bundle",
        home / "Downloads" / "biolab_git_penuh.bundle",
        home / "Desktop" / "biolab_git_penuh.bundle",
    ]
    for cand in candidates:
        if cand.is_file():
            try:
                vk = extract_vault_key_from_bundle(cand)
                if vk:
                    print(f"[OK] Kunci enkripsi ditemukan otomatis dari: {cand}")
                    return vk
            except Exception:
                pass

    print("\nBerkas biolab_git_penuh.bundle belum ditemukan otomatis di Downloads/Desktop.")
    raw_in = input("Seret (drag & drop) file biolab_git_penuh.bundle ke sini (atau tempel isi .vault_key): ").strip().strip('"').strip("'")
    p = Path(raw_in).expanduser()
    if p.is_file():
        vk = extract_vault_key_from_bundle(p)
        print(f"[OK] Kunci enkripsi berhasil dibaca dari: {p}")
        return vk
    return raw_in


def main():
    import garth

    print("\n========================================================")
    print("  PENYAMBUNGAN 1X AKUN GARMIN CONNECT -> GAYUH BIOLAB   ")
    print("========================================================\n")

    vault_key = auto_resolve_vault_key()
    if not vault_key:
        raise SystemExit("Gagal: kunci .vault_key kosong.")

    sync_token = (os.environ.get("BIOLAB_SYNC_TOKEN") or "").strip()
    if not sync_token:
        sync_token = getpass.getpass("Tempel BIOLAB_SYNC_TOKEN Anda (lalu tekan Enter): ").strip()
    if not sync_token:
        raise SystemExit("Gagal: BIOLAB_SYNC_TOKEN kosong.")

    email = (os.environ.get("GARMIN_EMAIL") or "").strip() or input("Email Garmin Connect: ").strip()
    password = os.environ.get("GARMIN_PASSWORD") or getpass.getpass("Password Garmin Connect (ketik, layar memang tidak tampil karakter): ")

    nexus_url = (os.environ.get("NEXUS_BASE_URL") or "https://tricore-nexus.pages.dev").strip().rstrip("/")
    biolab_url = (os.environ.get("BIOLAB_PAGES_URL") or "https://gayuh-biolab.pages.dev").strip().rstrip("/")

    print("\n[1/4] Login ke Garmin Connect dari koneksi rumah Anda...")
    garth.login(
        email,
        password,
        prompt_mfa=lambda: input("Masukkan kode OTP/MFA Garmin (cek email/SMS Anda): ").strip(),
    )

    with tempfile.TemporaryDirectory() as tmp:
        tdir = Path(tmp)
        garth.save(str(tdir))
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            for f in sorted(tdir.iterdir()):
                if f.is_file():
                    tf.add(f, arcname=f.name)
        tgz_bytes = buf.getvalue()

    print("[2/4] Mengenkripsi sesi OAuth Garmin (AES-256-CBC PBKDF2 10.000 iterasi)...")
    enc_bytes = encrypt_openssl_salted(tgz_bytes, vault_key, iterations=10000)

    print("[3/4] Menyimpan sesi terenkripsi ke Cloudflare VAULT_R2...")
    req = urllib.request.Request(
        f"{nexus_url}/v1/biolab-sync?mode=upload_session",
        data=enc_bytes,
        headers={
            "Content-Type": "application/octet-stream",
            "X-Biolab-Token": sync_token,
            "User-Agent": UA,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        out = json.loads(resp.read().decode("utf-8"))
        print("      Tersimpan aman! SHA-256:", str(out.get("sha256", ""))[:16] + "...")

    print("[4/4] Memicu sinkronisasi otomatis perdana di GitHub Actions...")
    try:
        req_trig = urllib.request.Request(
            f"{biolab_url}/actions",
            data=json.dumps({"action": "triggerSync", "args": {}}).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Biolab-Token": sync_token,
                "User-Agent": UA,
            },
            method="POST",
        )
        with urllib.request.urlopen(req_trig, timeout=25) as rt:
            print("      Sinkronisasi GitHub Actions aktif (HTTP", rt.status, ")!")
    except Exception as e:
        print("      Catatan pemicu awal (jadwal 07:45 & 12:30 WIB tetap aktif):", e)

    print("\n========================================================")
    print("  BERHASIL 100%! AKUN GARMIN SUDAH TERSAMBUNG OTOMATIS  ")
    print("  Jadwal 07:45 & 12:30 WIB kini berjalan mandiri setiap hari.")
    print("========================================================\n")


if __name__ == "__main__":
    main()
