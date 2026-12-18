#!/usr/bin/env python3
"""github_backup.py - Auto-Push & Full Backup ke GitHub (D191-G).
Maksud awam: mencerminkan proyek Gayuh BioLab Graph ke repo git
lokal (mirror) bercabang dua lalu mendorongnya (push = kirim) ke
repo privat GitHub user. Cabang main = riwayat kode + dokumen.
Cabang state-lengkap = cadangan penuh "apa adanya", 1 komit
bergulir (komit yatim/orphan = tanpa induk): basis data
(database) konsisten, berkas status, kunci brankas, arsip data
mentah, skrip pemulihan pulihkan_penuh.sh. Sebelum komit apa
pun berlaku gerbang pindai token fail-closed (satu temuan
kredensial = seluruh proses batal). Token GitHub tidak pernah
disimpan di repo/URL/kode; dibaca hanya dari berkas token lokal
(0600) di ~/.config/biolab_github/ lewat GIT_ASKPASS (pembantu
penjawab sandi git). CLI: [--mirror DIR] [--remote URL]
[--tanpa-push] [--fail-soft]."""
import argparse, fcntl, json, os, re, shutil, sqlite3, subprocess
import sys, tarfile, tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
JKT = ZoneInfo("Asia/Jakarta")
HERE = Path(__file__).resolve().parent
SPACE = Path(os.environ.get("BIOLAB_SPACE_DIR") or (Path.home() / "workspace" / "ts-spaces" / "gayuh-biolab-graph"))
MIRROR_BAWAAN = Path.home() / "workspace" / "github_mirror_biolab"
REMOTE_PRODUKSI = "https://github.com/gayuhtriha/gayuh_personal_biolab.git"
CFG_DIR = Path.home() / ".config" / "biolab_github"
TOKEN_PATH, ASKPASS_PATH = CFG_DIR / "pat_token", CFG_DIR / "askpass.sh"
STATUS_PATH = HERE / "status_backup_github.json"
BATAS_PECAH, TIMEOUT_GIT = 90_000_000, 120  # byte (<100 MB GitHub); detik
# Pola kredensial (syarat Verification Gate): awalan wajib diikuti
# token sah cukup panjang, agar penyebutan awalan polos di dokumen /
# kode pemindai ini sendiri tidak memicu positif palsu.
POLA_TOKEN = [re.compile(rb"ghp_[A-Za-z0-9]{20,}"),
              re.compile(rb"github_pat_[A-Za-z0-9_]{20,}"),
              re.compile(rb"AIza[0-9A-Za-z_\-]{10,}"),
              re.compile(rb"(?<![A-Za-z0-9])sk-[0-9A-Za-z_\-]{16,}")]
LEWATI_ISI = {".db", ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif",
              ".ttf", ".zip", ".gz", ".enc", ".sqlite", ".sqlite3",
              ".ico", ".bin"}
NAMA_LEWATI_ISI = {"config.json", ".vault_key"}
DIR_KECUALI = {"node_modules", "__pycache__", ".git", "raw", "vault", "audits",
               "blobs", "dist", "dist-cvm", ".space-build", ".bun-cache",
               ".staging", ".generated"}
STATE_ALLOWLIST_FILES = (
    "history.db", "series.db", "app.db",
    "config.json", "snapshot.json", "tanda_terima_muat.json",
    ".vault_key",
)
BERKAS_KECUALI = {"snapshot.json", "config.json", "tanda_terima_muat.json",
                  "seedData.ts", "state-backup.tar.gz", "state-backup.tar.gz.age",
                  "laporan_terbaru.json", "sync_status.json",
                  "status_backup_github.json", "chat_context.json",
                  "code_manifest.json", "tool_integrity.json",
                  ".vault_key", ".github_backup.lock", "sync.lock",
                  "deploy.lock", "deploy_state.json"}
AKHIR_KECUALI = (".db", ".db-wal", ".db-shm", ".pdf", ".pyc", ".log", ".zip", ".age")
GITIGNORE_MIRROR = ("# State/biner hidup di cabang state-lengkap.\n"
                    "node_modules/\n*venv*/\n__pycache__/\n.tmp*/\n.staging/\ndist/\ndist-cvm/\n.space-build/\nblobs/\n*.db\n*.pdf\n"
                    "snapshot.json\nconfig.json\ntanda_terima_muat.json\nlaporan_terbaru.json\nsync_status.json\nstatus_backup_github.json\n"
                    "chat_context.json\nraw/\nvault/\n.vault_key\ncode_manifest.json\ntool_integrity.json\n.github_backup.lock\nspace/audits/\n")

def git(args, cwd, env=None, cek=True):
    """Jalankan git bertimeout; kembalikan hasil prosesnya."""
    e = dict(os.environ)
    if env:
        e.update(env)
    r = subprocess.run(["git", "-c", "core.hooksPath=/dev/null"] + args, cwd=str(cwd), env=e,
                       capture_output=True, text=True, timeout=TIMEOUT_GIT)
    if cek and r.returncode != 0:
        raise RuntimeError("git " + " ".join(args[:2]) + " gagal: "
                           + (r.stderr or "")[-400:])
    return r

def tulis_status(status, pesan, lolos=True, hm=None, hs=None, jb=0,
                 waktu=None):
    """Tulis status_backup_github.json (state runtime sejajar sync_status.json)."""
    data = {"waktuPush": waktu, "hashMain": hm, "hashStateLengkap": hs,
            "jumlahBerkas": jb, "lolosPindaiToken": lolos,
            "status": status, "pesan": pesan}
    STATUS_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False)
                           + "\n", encoding="utf-8")
    return data

def pindai_berkas(daftar):
    """Pindai (path, nama-relatif) untuk kredensial eksternal. Basis
    data/PDF/config.json/.vault_key dilewati isinya (diizinkan D191-G);
    nama berkas token sesi OAuth Garmin tetap dilarang. Kembalikan
    daftar temuan (kosong = lolos)."""
    temuan = []
    for path, rel in daftar:
        nama = Path(rel).name
        if "garth" in nama.lower() or "garmin_token" in nama.lower():
            temuan.append(rel + " (nama berkas token OAuth)")
            continue
        p = Path(path)
        if p.suffix.lower() in LEWATI_ISI or p.name in NAMA_LEWATI_ISI:
            continue
        try:
            if p.stat().st_size > 5_000_000:
                continue
            isi = p.read_bytes()
        except OSError:
            continue
        for pola in POLA_TOKEN:
            if pola.search(isi):
                temuan.append(rel + " (pola kredensial)")
                break
    return temuan

def pastikan_askpass():
    """Bangun pembantu GIT_ASKPASS di ~/.config/biolab_github/ (0700,
    di luar repo); berkas token tidak dibuat di sini."""
    CFG_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(CFG_DIR, 0o700)
    isi = "#!/bin/sh\ncat \"" + str(TOKEN_PATH) + "\"\n"
    if not ASKPASS_PATH.exists() or \
            ASKPASS_PATH.read_text(encoding="utf-8") != isi:
        ASKPASS_PATH.write_text(isi, encoding="utf-8")
    os.chmod(ASKPASS_PATH, 0o700)

def label_komit():
    """Label komit: D-seri terakhir (DECISIONS.md) / sync ID terakhir."""
    try:
        semua = re.findall(rb"D(\d+)-G",
                           (HERE / "DECISIONS.md").read_bytes())
        if semua:
            return "D" + str(max(int(x) for x in semua)) + "-G"
    except OSError:
        pass
    try:
        sid = json.loads((HERE / "sync_status.json").read_text(
            encoding="utf-8")).get("syncId")
        if sid is not None:
            return "sync-" + str(sid)
    except Exception:
        pass
    return "tanpa-label"

def _kecualikan(dirpath, names):
    """Abaikan copytree untuk main: folder sampah/besar + berkas
    state/biner (daftar pengecualian .gitignore D191-G)."""
    hasil = []
    for n in names:
        if (Path(dirpath) / n).is_dir():
            if n in DIR_KECUALI or "venv" in n or n.startswith(".tmp") or n.startswith(".space-build"):
                hasil.append(n)
        elif n in BERKAS_KECUALI or n.startswith(".tmp") or \
                n.endswith(AKHIR_KECUALI) or (Path(dirpath) / n).is_socket() \
                or (Path(dirpath) / n).is_fifo():
            hasil.append(n)  # soket/FIFO runtime bukan berkas sumber
    return hasil

def cerminkan_main(mirror):
    """Salin pipeline/ + space/ ke mirror; sumber hanya dibaca."""
    for sumber, tujuan in ((HERE, mirror / "pipeline"),
                           (SPACE, mirror / "space")):
        if tujuan.exists():
            shutil.rmtree(tujuan)
        shutil.copytree(sumber, tujuan, ignore=_kecualikan)
    (mirror / ".gitignore").write_text(GITIGNORE_MIRROR, encoding="utf-8")
    (mirror / "pulihkan_penuh.sh").write_text(PULIHKAN_SH, encoding="utf-8")
    os.chmod(mirror / "pulihkan_penuh.sh", 0o755)
    (mirror / "CARA_DEPLOY_ULANG.md").write_text(CARA_MD, encoding="utf-8")

def salin_db_konsisten(sumber, tujuan):
    """Salinan SQLite konsisten via API backup (bukan cp mentah);
    sumber dibuka baca-saja (mode=ro) - Space tidak pernah ditulis."""
    src = sqlite3.connect("file:" + str(sumber) + "?mode=ro", uri=True)
    dst = sqlite3.connect(str(tujuan))
    try:
        src.backup(dst)
    finally:
        dst.close(); src.close()

def pecah_arsip(path, batas=BATAS_PECAH):
    """Pecah berkas jadi bagian-bagian < batas byte bila ukurannya
    melewati batas; kembalikan daftar berkas hasil."""
    path = Path(path)
    if path.stat().st_size <= batas:
        return [path]
    ukuran, hasil = batas - 1_000_000, []
    with open(path, "rb") as f:
        i = 0
        while True:
            blok = f.read(ukuran)
            if not blok: break
            bagian = Path(str(path) + ".part" + format(i, "03d"))
            bagian.write_bytes(blok); hasil.append(bagian); i += 1
    path.unlink()
    return hasil

def enkripsi_age(sumber_path, tujuan_path, public_key):
    """WO-8.6: Enkripsi arsip state menggunakan CLI `age` ke penerima publik."""
    pk = (public_key or "").strip()
    if not pk.startswith("age1"):
        raise ValueError("AGE_PUBLIC_KEY wajib diawali 'age1' (backup terenkripsi ditolak).")
    age_bin = shutil.which("age")
    if not age_bin:
        raise RuntimeError("CLI 'age' tidak ditemukan di PATH.")
    r = subprocess.run(
        [age_bin, "-r", pk, "-o", str(tujuan_path), str(sumber_path)],
        capture_output=True, text=True, timeout=TIMEOUT_GIT
    )
    if r.returncode != 0:
        raise RuntimeError("age enkripsi gagal: " + (r.stderr or "")[-200:])


def jalankan_gitleaks(target_dir):
    """WO-8.6: Pindai gitleaks fail-closed sebelum komit/push bila CLI tersedia."""
    gl_bin = shutil.which("gitleaks")
    if not gl_bin:
        return
    r = subprocess.run(
        [gl_bin, "detect", "--source", str(target_dir), "--no-git", "--no-banner", "--redact=100", "--exit-code", "1"],
        capture_output=True, text=True, timeout=TIMEOUT_GIT
    )
    if r.returncode != 0:
        raise TemuanToken("gitleaks mendeteksi potensi kredensial di berkas backup")


def rakit_state(stage, age_public_key=None):
    """WO-8.6: Rakit state-lengkap terenkripsi `age` penuh.
    Tidak ada berkas plaintext `.vault_key`, `.db`, `config.json`, `seedData.ts`,
    log, atau zip yang di-stage langsung ke branch git."""
    pk = (age_public_key if age_public_key is not None else os.environ.get("AGE_PUBLIC_KEY", "")).strip()
    if not pk:
        raise ValueError("AGE_PUBLIC_KEY belum disetel; backup state-lengkap ditolak (fail-closed).")
    stage.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="biolab-state-plain-") as plain_dir_str:
        plain = Path(plain_dir_str)
        for nama in ("history.db", "series.db"):
            src = HERE / nama
            if src.exists():
                salin_db_konsisten(src, plain / nama)
        app_db = SPACE / "app.db"
        if app_db.exists():
            salin_db_konsisten(app_db, plain / "app.db")
        for nama in ("config.json", "snapshot.json", "tanda_terima_muat.json", ".vault_key"):
            src = HERE / nama
            if src.exists():
                shutil.copy2(src, plain / nama)
        folder_lap = HERE / "docs" / "laporan_contoh"
        if (folder_lap / "laporan_terbaru.json").exists():
            penunjuk = json.loads((folder_lap / "laporan_terbaru.json").read_text(encoding="utf-8"))
            (plain / "laporan").mkdir(exist_ok=True)
            shutil.copy2(folder_lap / "laporan_terbaru.json", plain / "laporan" / "laporan_terbaru.json")
            for kunci in ("mingguan", "bulanan", "klinis"):
                bf = folder_lap / penunjuk[kunci]["berkas"]
                if bf.exists():
                    shutil.copy2(bf, plain / "laporan" / penunjuk[kunci]["berkas"])
        set_vault = sorted((HERE / "vault").glob("set-*")) if (HERE / "vault").exists() else []
        if set_vault:
            shutil.copytree(set_vault[-1], plain / "vault_terbaru" / set_vault[-1].name)
        raw_dir = HERE / "raw"
        if raw_dir.exists():
            with tarfile.open(plain / "raw_archive.tar.gz", "w:gz") as tar:
                tar.add(raw_dir, arcname="raw")
        plain_tar = plain / "state-backup.tar.gz"
        with tarfile.open(plain_tar, "w:gz") as tar:
            for item in sorted(plain.iterdir()):
                if item.name == plain_tar.name:
                    continue
                if item.name.endswith((".log", ".zip")) or item.name == "seedData.ts":
                    continue
                tar.add(item, arcname=item.name)
        enc_path = stage / "state-backup.tar.gz.age"
        enkripsi_age(plain_tar, enc_path, pk)
    pecah_arsip(stage / "state-backup.tar.gz.age")
    manifest = {
        "format": "age-encrypted-tar-gz",
        "encrypted": True,
        "dibuatPada": datetime.now(JKT).isoformat(timespec="seconds"),
        "catatan": "Dekripsi lokal dengan: age -d -i <kunci-privat.age> state-backup.tar.gz.age | tar -xzf -",
    }
    (stage / "state_manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (stage / "CARA_DEPLOY_ULANG.md").write_text(CARA_MD, encoding="utf-8")
    return sum(1 for p in stage.rglob("*") if p.is_file())

PULIHKAN_SH = """#!/bin/sh
# pulihkan_penuh.sh - pulihkan kode main + data state-lengkap.
# Pakai: pulihkan_penuh.sh TARGET [DIR_MAIN] [DIR_STATE]
set -e
TARGET="$1"
STATE_DIR="${3:-$(cd "$(dirname "$0")" && pwd)}"
MAIN_DIR="$2"
if [ -z "$MAIN_DIR" ]; then
  if [ -d "$STATE_DIR/pipeline" ]; then MAIN_DIR="$STATE_DIR";
  elif [ -d "$STATE_DIR/main/pipeline" ]; then MAIN_DIR="$STATE_DIR/main"; fi
fi
PIPE="$TARGET/garmin_base_graph"
SPC="$TARGET/ts-spaces/gayuh-biolab-graph"
mkdir -p "$PIPE/docs/laporan_contoh" "$PIPE/vault" "$SPC"
if [ -n "$MAIN_DIR" ] && [ -d "$MAIN_DIR/pipeline" ]; then
  cp -a "$MAIN_DIR/pipeline/." "$PIPE/"
  cp -a "$MAIN_DIR/space/." "$SPC/"
fi
cp "$STATE_DIR/history.db" "$STATE_DIR/series.db" "$PIPE/"
cp "$STATE_DIR/app.db" "$SPC/app.db"
cp "$STATE_DIR/config.json" "$STATE_DIR/snapshot.json" "$PIPE/"
cp "$STATE_DIR/tanda_terima_muat.json" "$PIPE/"
cp "$STATE_DIR/laporan/"* "$PIPE/docs/laporan_contoh/"
cp "$STATE_DIR/.vault_key" "$PIPE/.vault_key"
cp -a "$STATE_DIR/vault_terbaru/"* "$PIPE/vault/" 2>/dev/null || true
if [ -f "$STATE_DIR/raw_archive.tar.gz" ]; then
  tar -xzf "$STATE_DIR/raw_archive.tar.gz" -C "$PIPE"
else
  cat "$STATE_DIR/raw_archive.tar.gz.part"* > /tmp/raw_gabungan.tar.gz
  tar -xzf /tmp/raw_gabungan.tar.gz -C "$PIPE"
fi
echo "Pulih selesai ke: $TARGET"
"""

CARA_MD = """# Cara Deploy Ulang
Repo bercabang dua: `main` = kode + dokumen (`pipeline/`, `space/`);
`state-lengkap` = cadangan penuh 1 komit bergulir (basis data
konsisten, config, snapshot, PDF laporan, kunci brankas + 1 set
vault terbaru, arsip data mentah, skrip pemulihan).
Pulihkan ke workspace baru dalam satu perintah:
1. Kloning repo; ambil cabang `main` ke folder `main/`, cabang
   `state-lengkap` ke folder terpisah.
2. Dari folder state-lengkap: `./pulihkan_penuh.sh /tujuan /folder/main`
3. Hasil: `garmin_base_graph/` (kode + data) dan Space + app.db.
4. Periksa: `PRAGMA integrity_check` ketiga basis data = `ok`.
Token GitHub tidak disimpan di repo ini (token lokal di luar repo).
"""

class TemuanToken(Exception):
    """Gerbang fail-closed: kredensial ditemukan sebelum komit."""

def inisialisasi_mirror(mirror):
    """Siapkan mirror: repo git cabang main + origin URL polos."""
    if not (mirror / ".git").exists():
        git(["init", "-b", "main"], mirror)
    if git(["config", "--local", "user.name"], mirror,
           cek=False).returncode != 0:
        git(["config", "--local", "user.name", "Gayuh BioLab Backup"],
            mirror)
        git(["config", "--local", "user.email", "backup@biolab.local"],
            mirror)
    if git(["remote", "get-url", "origin"], mirror,
           cek=False).returncode != 0:
        git(["remote", "add", "origin", REMOTE_PRODUKSI], mirror)

def komit_main(mirror):
    """Pindai berkas ter-stage; komit main hanya bila ada perubahan."""
    git(["add", "-A"], mirror)
    nama = [x for x in git(["diff", "--cached", "--name-only", "-z"],
                           mirror).stdout.split("\0") if x]
    temuan = pindai_berkas([(mirror / n, n) for n in nama])
    if temuan:
        git(["reset", "-q"], mirror, cek=False)
        raise TemuanToken("; ".join(temuan[:5]))
    if git(["diff", "--cached", "--quiet"], mirror,
           cek=False).returncode == 0:
        h = git(["rev-parse", "HEAD"], mirror, cek=False)
        return (h.stdout.strip() or None), False
    pesan = ("backup main " + label_komit() + " "
             + datetime.now(JKT).strftime("%Y-%m-%d %H:%M WIB"))
    git(["commit", "-q", "-m", pesan], mirror)
    return git(["rev-parse", "HEAD"], mirror).stdout.strip(), True

def komit_state(mirror, stage):
    """Komit yatim tunggal state-lengkap via indeks + worktree
    sementara; worktree main tidak diganggu. Kembalikan hash."""
    fd, idx = tempfile.mkstemp(prefix="tests-hermetik-idx-")
    os.close(fd)
    os.unlink(idx)
    env = {"GIT_INDEX_FILE": idx, "GIT_WORK_TREE": str(stage),
           "GIT_AUTHOR_NAME": "Gayuh BioLab Backup",
           "GIT_AUTHOR_EMAIL": "backup@biolab.local",
           "GIT_COMMITTER_NAME": "Gayuh BioLab Backup",
           "GIT_COMMITTER_EMAIL": "backup@biolab.local"}  # identitas komit
    try:
        git(["add", "-A"], mirror, env=env)
        nama = git(["ls-files"], mirror, env=env).stdout.splitlines()
        temuan = pindai_berkas([(stage / n, n) for n in nama])
        if temuan:
            raise TemuanToken("; ".join(temuan[:5]))
        # WO-8.6: pastikan tidak ada file plaintext sensitif lolos ke stage git
        terlarang = [n for n in nama if n.endswith((".db", ".db-wal", ".db-shm", ".vault_key", ".pdf", ".log", ".zip")) or Path(n).name in (".vault_key", "config.json", "seedData.ts")]
        if terlarang:
            raise TemuanToken("Berkas plaintext terlarang di state-lengkap: " + ", ".join(terlarang[:5]))
        jalankan_gitleaks(stage)
        pohon = git(["write-tree"], mirror, env=env).stdout.strip()
        pesan = ("state-lengkap " + label_komit() + " "
                 + datetime.now(JKT).strftime("%Y-%m-%d %H:%M WIB"))
        komit = git(["commit-tree", pohon, "-m", pesan], mirror,
                    env=env).stdout.strip()
        git(["update-ref", "refs/heads/state-lengkap", komit], mirror)
        return komit
    finally:
        Path(idx).unlink(missing_ok=True)

def dorong(mirror, target):
    """Dorong main (tidak pernah force) + state-lengkap (force,
    hanya cabang ini). Kembalikan terkirim/belum-terkonfigurasi."""
    if target == "origin":
        url = git(["remote", "get-url", "origin"], mirror,
                  cek=False).stdout.strip()
    else:
        url = target
    env = {}
    if url.startswith("https://github.com/"):
        if not TOKEN_PATH.exists():
            return "belum-terkonfigurasi"
        env = {"GIT_ASKPASS": str(ASKPASS_PATH), "GIT_TERMINAL_PROMPT": "0"}
    git(["push", target, "main"], mirror, env=env)
    if os.environ.get("BIOLAB_STATE_PUSH") == "1":
        if not os.environ.get("AGE_PUBLIC_KEY", "").strip().startswith("age1"):
            raise RuntimeError("Push state-lengkap ditolak: AGE_PUBLIC_KEY wajib disetel (WO-8.6).")
        git(["push", "--force", target, "state-lengkap"], mirror, env=env)
    else:
        print("INFO: push state-lengkap dinonaktifkan (default aman; set BIOLAB_STATE_PUSH=1 & AGE_PUBLIC_KEY).")
    return "terkirim"

def jalankan(args):
    mirror = Path(args.mirror).expanduser()
    mirror.mkdir(parents=True, exist_ok=True)
    kunci_fh = open(mirror / ".github_backup.lock", "a+")
    try:
        fcntl.flock(kunci_fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        tulis_status("gagal", "kunci backup sedang dipegang proses lain")
        print("GAGAL: kunci .github_backup.lock sedang dipegang.")
        kunci_fh.close()
        return 0 if args.fail_soft else 2
    try:
        inisialisasi_mirror(mirror)
        pastikan_askpass()
        cerminkan_main(mirror)
        try:
            hm, _ = komit_main(mirror)
            stage = Path(tempfile.mkdtemp(prefix="tests-hermetik-state-"))
            try:
                if os.environ.get("AGE_PUBLIC_KEY", "").strip():
                    rakit_state(stage)
                    hs = komit_state(mirror, stage)
                else:
                    hs = None
                    print("INFO: AGE_PUBLIC_KEY belum disetel; snapshot state-lengkap dilewati.")
            finally:
                shutil.rmtree(stage, ignore_errors=True)
        except TemuanToken as e:
            tulis_status("dibatalkan-pindai-token",
                         "gerbang fail-closed: " + str(e), lolos=False)
            print("DIBATALKAN (pindai token): " + str(e))
            return 4
        jb = len(git(["ls-tree", "-r", "--name-only", "main"], mirror).stdout.splitlines())
        if args.tanpa_push:
            tulis_status("sukses-lokal", "komit lokal selesai; dorong dilewati (--tanpa-push)", hm=hm, hs=hs, jb=jb)
            print(f"OK lokal: main={hm} state={hs} berkas={jb}")
            return 0
        if dorong(mirror, args.remote or "origin") == "belum-terkonfigurasi":
            tulis_status("belum-terkonfigurasi", "berkas token belum ada di ~/.config/biolab_github/pat_token; komit lokal siap, dorong ditunda", hm=hm, hs=hs, jb=jb)
            print("BELUM TERKONFIGURASI: token GitHub belum ada; komit lokal selesai, belum didorong ke GitHub.")
            return 0
        tulis_status("sukses", "kedua cabang terkirim", hm=hm, hs=hs, jb=jb, waktu=datetime.now(JKT).isoformat(timespec="seconds"))
        print(f"OK terkirim: main={hm} state={hs} berkas={jb}")
        return 0
    except Exception as e:
        tulis_status("gagal", str(e)[:300])
        print("GAGAL: " + str(e)[:300])
        return 0 if args.fail_soft else 1
    finally:
        kunci_fh.close()

def main():
    ap = argparse.ArgumentParser(description="Backup GitHub D191-G")
    ap.add_argument("--mirror", default=str(MIRROR_BAWAAN))
    ap.add_argument("--remote", default=None, help="URL/nama remote; bawaan: origin mirror")
    ap.add_argument("--tanpa-push", action="store_true")
    ap.add_argument("--fail-soft", action="store_true", help="kegagalan dicatat saja")
    return jalankan(ap.parse_args())

if __name__ == "__main__":
    sys.exit(main())
