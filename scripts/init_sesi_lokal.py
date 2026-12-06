#!/usr/bin/env python3
"""init_sesi_lokal.py — Bootstrap Sesi Garmin 1x dari PC Lokal (IP Rumahan) ke VAULT_R2.

Kompatibel penuh dengan Windows, macOS, dan Linux tanpa memerlukan binary openssl eksternal:
menghasilkan format kontainer OpenSSL "Salted__" AES-256-CBC + PBKDF2-HMAC-SHA256 (10.000 iterasi)
yang 100% identik byte-per-byte dengan `openssl enc -aes-256-cbc -salt -pbkdf2 -pass file:.vault_key`.
"""
import getpass
import hashlib
import io
import json
import os
import tarfile
import tempfile
import urllib.request
import warnings
from pathlib import Path

warnings.filterwarnings("ignore", category=DeprecationWarning)
UA = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"


def openssl_aes256_cbc_pbkdf2_encrypt(plaintext: bytes, passphrase_line: str, iterations: int = 10000) -> bytes:
    from cryptography.hazmat.primitives import padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

    # OpenSSL `-pass file:.vault_key` menggunakan baris pertama berkas tanpa karakter newline
    pwd = passphrase_line.splitlines()[0].encode("utf-8")
    salt = os.urandom(8)
    dk = hashlib.pbkdf2_hmac("sha256", pwd, salt, iterations, dklen=48)
    key, iv = dk[:32], dk[32:48]

    padder = padding.PKCS7(128).padder()
    padded = padder.update(plaintext) + padder.finalize()
    encryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).encryptor()
    ciphertext = encryptor.update(padded) + encryptor.finalize()
    return b"Salted__" + salt + ciphertext


def main():
    import garth

    print("=== BOOTSTRAP SESI GARMIN CONNECT -> TRI-CORE NEXUS VAULT_R2 (1X SAJA) ===")
    email = os.environ.get("GARMIN_EMAIL") or input("Email Garmin Connect: ").strip()
    password = os.environ.get("GARMIN_PASSWORD") or getpass.getpass("Password Garmin Connect: ")
    vault_key = os.environ.get("BIOLAB_VAULT_KEY") or getpass.getpass("Tempel isi .vault_key BioLab: ").strip()
    sync_token = os.environ.get("BIOLAB_SYNC_TOKEN") or getpass.getpass("Tempel BIOLAB_SYNC_TOKEN Nexus: ").strip()
    nexus_url = (os.environ.get("NEXUS_BASE_URL") or "https://tricore-nexus.pages.dev").rstrip("/")

    print("1/3 Login ke Garmin Connect dari IP lokal Anda...")
    garth.login(email, password, prompt_mfa=lambda: input("Kode MFA/OTP Garmin (cek email/SMS): ").strip())

    with tempfile.TemporaryDirectory() as tmp:
        tdir = Path(tmp)
        garth.save(str(tdir))
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            for f in sorted(tdir.iterdir()):
                if f.is_file():
                    tf.add(f, arcname=f.name)
        tgz_bytes = buf.getvalue()

    print("2/3 Mengenkripsi bundel sesi dengan AES-256-CBC PBKDF2 (10.000 iterasi)...")
    enc_bytes = openssl_aes256_cbc_pbkdf2_encrypt(tgz_bytes, vault_key, iterations=10000)

    print("3/3 Mengunggah garth_session_r2.tar.gz.enc ke VAULT_R2 & memicu sinkronisasi...")
    req = urllib.request.Request(
        f"{nexus_url}/v1/biolab-sync?mode=upload_session",
        data=enc_bytes,
        headers={
            "Content-Type": "application/octet-stream",
            "X-Biolab-Token": sync_token.strip(),
            "User-Agent": UA,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        out = json.loads(resp.read().decode("utf-8"))
        print("BERHASIL! Respons server:", json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
