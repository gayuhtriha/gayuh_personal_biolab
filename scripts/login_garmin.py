#!/usr/bin/env python3
"""sambung_garmin.py — Versi 3.0 Anti-429 (garminconnect 0.3.21+ DI OAuth2 + curl_cffi + Browser Fallback).

Mengatasi pemblokiran HTTP 429 pada pustaka garth lama (GCM_ANDROID_DARK) yang telah dipensiunkan Maret 2026:
1. Otomatis memasang/memperbarui garminconnect>=0.3.21, curl_cffi, ua-generator, dan cryptography.
2. Menjalankan 5 lapis strategi login anti-429 (iOS TLS Safari impersonation + SSO Embed Widget + Portal).
3. Jika akun masih terkena rate-limit 429 sementara dari percobaan lama, otomatis membuka jalur Login Browser
   Resmi (Chrome/Edge) dan membaca tiket ST-...-cas langsung dari Clipboard Windows cukup dengan tekan Enter.
4. Mengenkripsi garmin_tokens.json (AES-256-CBC PBKDF2 10.000 iterasi) ke Cloudflare VAULT_R2 & memicu GitHub Actions.
"""
import getpass
import hashlib
import importlib
import io
import json
import os
import re
import site
import struct
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import warnings
import webbrowser
import zlib
from pathlib import Path

warnings.filterwarnings("ignore", category=DeprecationWarning)
UA = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"
SSO_EMBED_LOGIN_URL = (
    "https://sso.garmin.com/sso/embed"
    "?id=gauth-widget&embedWidget=true"
    "&gauthHost=https%3A%2F%2Fsso.garmin.com%2Fsso"
    "&service=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed"
    "&source=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed"
    "&redirectAfterAccountLoginUrl=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed"
    "&redirectAfterAccountCreationUrl=https%3A%2F%2Fsso.garmin.com%2Fsso%2Fembed"
)


def ensure_modern_garmin_deps():
    need_install = False
    try:
        import curl_cffi  # noqa: F401
        import cryptography  # noqa: F401
        import garminconnect.client as _gc_client  # noqa: F401
    except ImportError:
        need_install = True

    if need_install:
        print("[*] Memasang mesin login Garmin 2026 anti-429 (garminconnect + curl_cffi)...")
        subprocess.check_call(
            [
                sys.executable,
                "-m",
                "pip",
                "install",
                "--quiet",
                "--upgrade",
                "garminconnect>=0.3.21",
                "curl_cffi",
                "ua-generator",
                "cryptography",
            ]
        )
        importlib.invalidate_caches()
        try:
            usp = site.getusersitepackages()
            if usp and usp not in sys.path:
                sys.path.insert(0, usp)
        except Exception:
            pass
        try:
            for sp in site.getsitepackages():
                if sp and sp not in sys.path:
                    sys.path.insert(0, sp)
        except Exception:
            pass
        for mod_name in list(sys.modules):
            if mod_name == "garminconnect" or mod_name.startswith("garminconnect."):
                del sys.modules[mod_name]


def read_clipboard_text():
    try:
        import tkinter as tk

        root = tk.Tk()
        root.withdraw()
        txt = root.clipboard_get()
        root.destroy()
        if txt:
            return str(txt)
    except Exception:
        pass
    if os.name == "nt":
        try:
            r = subprocess.run(
                ["powershell", "-NoProfile", "-Command", "Get-Clipboard"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if r.returncode == 0 and r.stdout:
                return r.stdout
        except Exception:
            pass
    return ""


def encrypt_openssl_salted(plaintext, passphrase_line, iterations=10000):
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


def _apply_git_delta(base, delta):
    idx = 0
    while delta[idx] & 0x80:
        idx += 1
    idx += 1
    while delta[idx] & 0x80:
        idx += 1
    idx += 1
    out = bytearray()
    dlen = len(delta)
    while idx < dlen:
        cmd = delta[idx]
        idx += 1
        if cmd & 0x80:
            cp_off = 0
            cp_size = 0
            if cmd & 0x01:
                cp_off |= delta[idx]
                idx += 1
            if cmd & 0x02:
                cp_off |= delta[idx] << 8
                idx += 1
            if cmd & 0x04:
                cp_off |= delta[idx] << 16
                idx += 1
            if cmd & 0x08:
                cp_off |= delta[idx] << 24
                idx += 1
            if cmd & 0x10:
                cp_size |= delta[idx]
                idx += 1
            if cmd & 0x20:
                cp_size |= delta[idx] << 8
                idx += 1
            if cmd & 0x40:
                cp_size |= delta[idx] << 16
                idx += 1
            if cp_size == 0:
                cp_size = 0x10000
            out.extend(base[cp_off : cp_off + cp_size])
        elif cmd > 0:
            out.extend(delta[idx : idx + cmd])
            idx += cmd
    return bytes(out)


def extract_vault_key_from_bundle_pure(bundle_path):
    data = bundle_path.read_bytes()
    pack_idx = data.find(b"PACK\x00\x00\x00\x02")
    if pack_idx < 0:
        raise ValueError("Format berkas bukan Git bundle v2 yang valid.")

    header_text = data[:pack_idx].decode("utf-8", errors="replace")
    state_commit_hex = None
    for line in header_text.splitlines():
        parts = line.strip().split()
        if len(parts) == 2 and parts[1] == "refs/heads/state-lengkap":
            state_commit_hex = parts[0]
            break
    if not state_commit_hex:
        raise ValueError("Cabang state-lengkap tidak ditemukan di dalam bundle.")

    num_objs = struct.unpack(">I", data[pack_idx + 8 : pack_idx + 12])[0]
    pos = pack_idx + 12
    mv = memoryview(data)

    type_names = {1: b"commit", 2: b"tree", 3: b"blob", 4: b"tag"}
    objects_by_sha1 = {}
    objects_by_offset = {}
    pending_ofs_deltas = []
    pending_ref_deltas = []

    for _ in range(num_objs):
        obj_start = pos - pack_idx
        b0 = data[pos]
        pos += 1
        obj_type = (b0 >> 4) & 0x07
        while b0 & 0x80:
            b0 = data[pos]
            pos += 1

        base_off = None
        base_sha = None
        if obj_type == 6:
            b = data[pos]
            pos += 1
            neg_off = b & 0x7F
            while b & 0x80:
                b = data[pos]
                pos += 1
                neg_off = ((neg_off + 1) << 7) | (b & 0x7F)
            base_off = obj_start - neg_off
        elif obj_type == 7:
            base_sha = bytes(mv[pos : pos + 20]).hex()
            pos += 20

        decomp = zlib.decompressobj()
        raw_payload = decomp.decompress(mv[pos:])
        consumed = len(mv[pos:]) - len(decomp.unused_data)
        pos += consumed

        if obj_type in type_names:
            tname = type_names[obj_type]
            sha = hashlib.sha1(tname + b" " + str(len(raw_payload)).encode() + b"\x00" + raw_payload).hexdigest()
            objects_by_sha1[sha] = (obj_type, raw_payload)
            objects_by_offset[obj_start] = (obj_type, raw_payload, sha)
        elif obj_type == 6:
            pending_ofs_deltas.append((obj_start, base_off, raw_payload))
        elif obj_type == 7:
            pending_ref_deltas.append((obj_start, base_sha, raw_payload))

    for obj_start, base_off, delta_payload in pending_ofs_deltas:
        if base_off in objects_by_offset:
            btype, bdata, _ = objects_by_offset[base_off]
            res = _apply_git_delta(bdata, delta_payload)
            tname = type_names[btype]
            sha = hashlib.sha1(tname + b" " + str(len(res)).encode() + b"\x00" + res).hexdigest()
            objects_by_sha1[sha] = (btype, res)
            objects_by_offset[obj_start] = (btype, res, sha)

    for obj_start, base_sha, delta_payload in pending_ref_deltas:
        if base_sha in objects_by_sha1:
            btype, bdata = objects_by_sha1[base_sha]
            res = _apply_git_delta(bdata, delta_payload)
            tname = type_names[btype]
            sha = hashlib.sha1(tname + b" " + str(len(res)).encode() + b"\x00" + res).hexdigest()
            objects_by_sha1[sha] = (btype, res)

    _, commit_bytes = objects_by_sha1[state_commit_hex]
    tree_hex = None
    for ln in commit_bytes.decode("utf-8", errors="replace").splitlines():
        if ln.startswith("tree "):
            tree_hex = ln.split()[1]
            break
    if not tree_hex:
        raise ValueError("Root tree tidak ditemukan di state-lengkap.")

    _, tree_bytes = objects_by_sha1[tree_hex]
    tpos = 0
    vk_sha = None
    while tpos < len(tree_bytes):
        nul = tree_bytes.index(b"\x00", tpos)
        mode_name = tree_bytes[tpos:nul].decode("utf-8", errors="replace")
        ent_sha = tree_bytes[nul + 1 : nul + 21].hex()
        tpos = nul + 21
        _, fname = mode_name.split(" ", 1)
        if fname == ".vault_key":
            vk_sha = ent_sha
            break
    if not vk_sha:
        raise ValueError(".vault_key tidak ditemukan di akar state-lengkap.")

    _, vk_bytes = objects_by_sha1[vk_sha]
    return vk_bytes.decode("utf-8").strip()


def clean_ps_path(raw_in):
    s = raw_in.strip()
    if s.startswith("&"):
        s = s[1:].strip()
    return s.strip('"').strip("'").strip()


def auto_resolve_vault_key():
    env_vk = (os.environ.get("BIOLAB_VAULT_KEY") or "").strip()
    if env_vk:
        return env_vk

    home = Path.home()
    search_dirs = [
        Path.cwd(),
        home / "Downloads",
        home / "Desktop",
        home / "Documents",
        home,
        home / "gayuh_personal_biolab",
        home / "OneDrive" / "Downloads",
        home / "OneDrive" / "Desktop",
        Path("C:/Users/LENOVO/Downloads"),
        Path("C:/Users/LENOVO/Desktop"),
        Path("C:/Users/LENOVO"),
        Path("D:/Downloads"),
        Path("D:/"),
    ]
    candidates = []
    for d in search_dirs:
        try:
            if d.is_dir():
                exact = d / "biolab_git_penuh.bundle"
                if exact.is_file() and exact not in candidates:
                    candidates.append(exact)
                for b in sorted(d.glob("*biolab*bundle*")):
                    if b.is_file() and b not in candidates:
                        candidates.append(b)
        except Exception:
            pass

    for cand in candidates:
        try:
            vk = extract_vault_key_from_bundle_pure(cand)
            if vk:
                print(f"[OK] Berkas bundel otomatis ditemukan di: {cand}")
                return vk
        except Exception:
            pass

    while True:
        print("\nSeret (drag & drop) file biolab_git_penuh.bundle ke jendela hitam ini lalu tekan Enter:")
        raw_in = clean_ps_path(input("> "))
        if not raw_in:
            continue
        p = Path(raw_in).expanduser()
        if p.is_file():
            print("[*] Membaca kunci enkripsi langsung di memori (100% tanpa git)...")
            vk = extract_vault_key_from_bundle_pure(p)
            print(f"[OK] Kunci enkripsi berhasil dibaca dari: {p}")
            return vk
        if len(raw_in) >= 32 and os.path.sep not in raw_in and "/" not in raw_in:
            return raw_in
        print(f"[!] File tidak ditemukan di '{p}'. Silakan seret ulang berkasnya.")


def browser_ticket_fallback(api_client, tdir):
    print("\n============================================================")
    print("  JALUR LOGIN BROWSER RESMI GARMIN (BEBAS BLOKIR 429)")
    print("============================================================")
    print("Server API Garmin masih menahan login otomatis karena percobaan garth sebelumnya.")
    print("Kita selesaikan lewat browser Chrome/Edge biasa (pasti tembus):")
    print("  1. Jendela browser akan terbuka otomatis ke halaman login Garmin.")
    print("  2. Login seperti biasa (masukkan OTP bila diminta) sampai muncul halaman putih bertuliskan 'Success'.")
    print("  3. Di halaman 'Success' itu, tekan Ctrl+U (View Source), lalu tekan Ctrl+A dan Ctrl+C (Copy).")
    print("  4. Kembali ke jendela hitam ini lalu cukup tekan ENTER (skrip otomatis membaca Clipboard Anda)!")
    try:
        webbrowser.open(SSO_EMBED_LOGIN_URL)
    except Exception:
        print("\nBuka tautan ini di browser Anda:\n" + SSO_EMBED_LOGIN_URL)

    ticket_re = re.compile(r"(ST-[A-Za-z0-9_-]+-cas)")
    while True:
        ans = input("\nSetelah menyalin (Ctrl+U -> Ctrl+A -> Ctrl+C) halaman 'Success', tekan ENTER di sini: ").strip()
        blob = ans + "\n" + read_clipboard_text()
        m = ticket_re.search(blob)
        if m:
            ticket = m.group(1)
            print(f"[OK] Tiket sesi resmi Garmin terdeteksi ({ticket[:12]}...)! Menukar ke token DI OAuth2...")
            api_client._establish_session(ticket, service_url="https://sso.garmin.com/sso/embed")
            api_client.dump(str(tdir))
            return
        print("[!] Tiket ST-...-cas belum ditemukan di Clipboard. Pastikan di halaman 'Success' Anda sudah menekan Ctrl+U lalu Ctrl+A lalu Ctrl+C, kemudian tekan Enter lagi.")


def run_garmin_setup():
    print("\n============================================================")
    print("  SAMBUNG GARMIN v3.0 (MESIN 2026 ANTI-429 + BROWSER BACKUP)")
    print(f"  Python aktif : {sys.executable}")
    print("============================================================\n")

    ensure_modern_garmin_deps()
    from garminconnect import Garmin
    from garminconnect.exceptions import GarminConnectTooManyRequestsError

    vault_key = auto_resolve_vault_key()
    if not vault_key:
        print("Gagal: kunci .vault_key kosong.")
        return

    sync_token = (os.environ.get("BIOLAB_SYNC_TOKEN") or "").strip()
    if not sync_token:
        print("\nTempel BIOLAB_SYNC_TOKEN Anda (klik kanan di jendela ini lalu tekan Enter):")
        sync_token = input("> ").strip()
    if not sync_token:
        print("Gagal: BIOLAB_SYNC_TOKEN kosong.")
        return

    email = (os.environ.get("GARMIN_EMAIL") or "").strip() or input("\nEmail Garmin Connect: ").strip()
    password = os.environ.get("GARMIN_PASSWORD")
    if not password:
        try:
            password = getpass.getpass("Password Garmin Connect (ketik lalu Enter, huruf disembunyikan): ")
        except Exception:
            password = input("Password Garmin Connect: ")
    if not password:
        password = input("Password Garmin Connect (mode terlihat): ").strip()

    nexus_url = "https://tricore-nexus.pages.dev"
    biolab_url = "https://gayuh-biolab.pages.dev"

    with tempfile.TemporaryDirectory() as tmp:
        tdir = Path(tmp)
        print("\n[1/4] Login ke Garmin Connect dengan 5 lapis strategi anti-429 (tunggu 5-25 detik)...")
        api = Garmin(
            email,
            password,
            prompt_mfa=lambda: input("Masukkan kode OTP 6 digit dari email/SMS Garmin: ").strip(),
        )
        try:
            api.login(str(tdir))
            api.client.dump(str(tdir))
            print("      Login langsung berhasil! Halo,", getattr(api, "display_name", "") or email)
        except GarminConnectTooManyRequestsError:
            browser_ticket_fallback(api.client, tdir)
        except Exception as e:
            if "429" in str(e):
                browser_ticket_fallback(api.client, tdir)
            else:
                raise

        if not (tdir / "garmin_tokens.json").is_file():
            api.client.dump(str(tdir))

        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            for f in sorted(tdir.iterdir()):
                if f.is_file():
                    tf.add(f, arcname=f.name)
        tgz_bytes = buf.getvalue()

    print("[2/4] Mengenkripsi sesi DI OAuth2 Garmin (AES-256-CBC PBKDF2 10.000 iterasi)...")
    enc_bytes = encrypt_openssl_salted(tgz_bytes, vault_key, iterations=10000)

    print("[3/4] Mengunggah sesi terenkripsi ke Cloudflare VAULT_R2...")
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
        print("      Catatan pemicu awal (jadwal rutin 07:45 & 12:30 WIB tetap berjalan):", e)

    print("\n============================================================")
    print("  BERHASIL 100%! AKUN GARMIN SUDAH TERSAMBUNG OTOMATIS")
    print("  Jadwal sinkronisasi 07:45 & 12:30 WIB kini aktif mandiri.")
    print("============================================================\n")


run_garmin_setup()
