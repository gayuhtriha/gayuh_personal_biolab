#!/usr/bin/env python3
"""login_garmin.py — Panduan Interaktif 1x Login Garmin Connect dari Laptop Rumah.

100% Pure Python (tanpa memanggil subprocess git/openssl eksternal sehingga bebas dari
masalah izin folder Temp / exit status 128 di Windows 11 & Python 3.14):
1. Membaca .vault_key langsung dari berkas biolab_git_penuh.bundle di memori lewat zlib.
2. Login 1x ke Garmin Connect dari IP rumah Anda.
3. Mengenkripsi sesi OAuth Garmin (AES-256-CBC PBKDF2 10.000 iterasi, format Salted__).
4. Mengunggah ke Cloudflare VAULT_R2 & memicu sinkronisasi otomatis pertama di GitHub Actions.
"""
import getpass
import hashlib
import io
import json
import os
import struct
import tarfile
import tempfile
import urllib.request
import warnings
import zlib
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


def _apply_git_delta(base: bytes, delta: bytes) -> bytes:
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


def extract_vault_key_from_bundle_pure(bundle_path: Path) -> str:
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


def auto_resolve_vault_key() -> str:
    env_vk = (os.environ.get("BIOLAB_VAULT_KEY") or "").strip()
    if env_vk:
        return env_vk

    home = Path.home()
    search_dirs = [
        Path.cwd(),
        Path.cwd().parent,
        home / "Downloads",
        home / "Desktop",
        home / "OneDrive" / "Downloads",
        home / "OneDrive" / "Desktop",
    ]
    candidates = []
    for d in search_dirs:
        if d.is_dir():
            exact = d / "biolab_git_penuh.bundle"
            if exact.is_file():
                candidates.append(exact)
            for b in sorted(d.glob("*biolab*bundle*")):
                if b.is_file() and b not in candidates:
                    candidates.append(b)

    for cand in candidates:
        try:
            vk = extract_vault_key_from_bundle_pure(cand)
            if vk:
                print(f"[OK] Kunci enkripsi ditemukan otomatis dari: {cand}")
                return vk
        except Exception:
            pass

    print("\nSeret (drag & drop) file biolab_git_penuh.bundle ke jendela PowerShell ini lalu tekan Enter:")
    raw_in = input("> ").strip()
    if raw_in.startswith("&"):
        raw_in = raw_in[1:].strip()
    raw_in = raw_in.strip('"').strip("'")
    p = Path(raw_in).expanduser()
    if p.is_file():
        print("Membaca kunci enkripsi langsung di memori (tanpa git eksternal)...")
        vk = extract_vault_key_from_bundle_pure(p)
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
        sync_token = getpass.getpass("Tempel BIOLAB_SYNC_TOKEN Anda (klik kanan untuk paste, lalu tekan Enter): ").strip()
    if not sync_token:
        raise SystemExit("Gagal: BIOLAB_SYNC_TOKEN kosong.")

    email = (os.environ.get("GARMIN_EMAIL") or "").strip() or input("Email Garmin Connect: ").strip()
    password = os.environ.get("GARMIN_PASSWORD") or getpass.getpass("Password Garmin Connect (ketik lalu Enter, karakter memang tersembunyi): ")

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
