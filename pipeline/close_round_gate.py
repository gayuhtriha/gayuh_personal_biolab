#!/usr/bin/env python3
"""Gerbang penutup ronde Gayuh BioLab Graph — close_round_gate.py.

Dibangun pada Transformasi v3.0 WP-0 atas keputusan D176-G; menaikkan
pengawal E-30 (registri kesalahan) menjadi PENUH: sesudah ronde ini,
sebuah ronde pengubah kode TIDAK SAH ditutup sebelum gerbang ini
keluar 0 pada keadaan akhir ronde yang sama.

Pemeriksaan (dilaporkan per butir LULUS / GAGAL / PERINGATAN; proses
keluar 0 hanya bila TIDAK ADA butir GAGAL):
  a. MANIFEST (keras) — deploy_tools.py check-manifest sebagai
     subproses; kegagalannya = GAGAL (penjaga D24).
  b. INTEGRITAS PERKAKAS (keras) — tool_integrity.json di akar folder
     ini memuat SHA-256 deploy_tools.py & close_round_gate.py;
     gerbang menghitung ulang keduanya dan membandingkan.
  c. BATAS BARIS R-DEV-02 (berfase) — *.py pipeline maks 600 baris,
     server/src Space *.ts maks 600, client/src Space *.tsx/*.ts
     maks 500. Pelanggaran = GAGAL hanya bila paket berjalan >= WP-5;
     sebelum itu PERINGATAN (jumlah + berkas teratas tetap dilaporkan).
  d. PEMINDAIAN RAHASIA (keras untuk nilai kredensial nyata) — pola
     kunci Google (AIza + 35 karakter), sk- (>= 20 karakter), token
     GitHub (github_pat_/ghp_ + >= 20 karakter), JWT
     (eyJ... dua titik), penugasan ApiKey/api_key/secret/token dengan
     nilai kutip >= 20 karakter, dan pola cookie sesi; ditambah jaring
     entropi Shannon > 4,5 bit/karakter atas token >= 40 karakter di
     dalam literal string berkas kode sumber. Setiap temuan nyata =
     GAGAL. Nilai temuan TIDAK PERNAH dicetak — hanya berkas, baris,
     nama pola, dan panjangnya. Satu-satunya pengecualian jaring
     entropi (BUKAN pola — pola berlaku mutlak atas seluruh teks):
     literal yang termasuk pernyataan berpenanda sintetis eksplisit
     (FAKE/DUMMY/FIKSTUR/FIXTURE/MOCK/TEST pada nama variabel di
     baris yang sama atau <= 3 baris sebelumnya), mengikuti preseden
     literal boneka uji proyek (TEST-KEY-123; kanari FAKE_JWT di
     harness W yang memang ditanam untuk membuktikan deteksi bocor
     K01 — muatannya terbukti rekaan: sub 1234567890, name harness).
  e. PII seedData (berfase) — nama pemilik asli / ownerFullName
     non-sintetis di server/src/seedData.ts Space = GAGAL hanya bila
     paket berjalan >= WP-1; di WP-0 = PERINGATAN.
  f. KESEGARAN LOG BELAJAR — RUN_LOG.jsonl & LEARNING_DIGEST.md ada,
     baris terakhir RUN_LOG JSON sah ber-run_id, umur berkas
     dilaporkan. Hilang/rusak = GAGAL; selain itu hanya laporan.

CARA MEMPERBARUI SIDIK SESUDAH MENGUBAH PERKAKAS (jalur deploy resmi
— wajib dalam ronde yang sama dengan perubahan kodenya):
  1. Selesaikan perubahan kode (pipeline dan/atau perkakas ini).
  2. Perbarui manifes kode resmi:
         python3 deploy_tools.py write-manifest
     (deploy penuh memakai `python3 deploy_tools.py gate`, yang
     menulis manifes pada langkah terakhirnya.)
  3. Perbarui sidik integritas perkakas — hitung ulang SHA-256
     deploy_tools.py & close_round_gate.py lalu tulis hasilnya ke
     tool_integrity.json, contoh:
         python3 - <<'PY'
         import hashlib, json
         from pathlib import Path
         h = Path.cwd()
         berkas = {}
         for nama in ("deploy_tools.py", "close_round_gate.py"):
             berkas[nama] = hashlib.sha256(
                 (h / nama).read_bytes()).hexdigest()
         isi = json.dumps({"version": 1, "files": berkas},
                          indent=2) + chr(10)
         (h / "tool_integrity.json").write_text(isi)
         PY
     Mengubah close_round_gate.py mengubah sidiknya sendiri — langkah
     ini TIDAK boleh dilewati, gerbang memang gagal-tertutup tanpanya.
  4. Jalankan gerbang sampai keluar 0:
         python3 close_round_gate.py

Fase berjalan dibaca dari docs/REFACTOR_STATE.json: paket pertama
yang statusnya bukan PASSED. Lokasi Space dibaca dari folder saudara
~/workspace/ts-spaces/gayuh-biolab-graph/ (dapat diganti lewat
variabel lingkungan CLOSE_GATE_SPACE). Tanpa dependensi baru.
"""
import hashlib
import json
import math
import os
import re
import subprocess
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

HOME = Path(__file__).resolve().parent
SPACE = Path(os.environ.get(
    "CLOSE_GATE_SPACE",
    HOME.parent / "ts-spaces" / "gayuh-biolab-graph"))
STATE_PATH = HOME / "docs" / "REFACTOR_STATE.json"
INTEGRITY_PATH = HOME / "tool_integrity.json"
LEARN = HOME / "docs" / "learning"
JKT = ZoneInfo("Asia/Jakarta")
SELF_NAME = Path(__file__).name

HASIL = []  # (status, nama, ringkasan, [detail])


def catat(status, nama, ringkasan, detail=None):
    HASIL.append((status, nama, ringkasan, detail or []))


def sha256_of(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def fase_berjalan():
    """(label, nomor) paket pertama yang belum PASSED."""
    try:
        state = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        for pkg in state.get("packages", []):
            if pkg.get("status") != "PASSED":
                return pkg.get("id", "?"), int(
                    str(pkg.get("id", "WP-0")).split("-")[-1])
        return "SELESAI", 99
    except Exception as e:
        return f"TIDAK TERBACA ({e})", -1


# ---------------------------------------------------------------
# a. MANIFEST (keras)
# ---------------------------------------------------------------
def cek_manifest():
    try:
        r = subprocess.run(
            [sys.executable, str(HOME / "deploy_tools.py"),
             "check-manifest"],
            cwd=str(HOME), capture_output=True, text=True, timeout=300)
        out = ((r.stdout or "") + (r.stderr or "")).strip()
        if r.returncode == 0:
            catat("LULUS", "MANIFEST",
                  f"check-manifest LULUS — {out.splitlines()[0] if out else 'OK'}")
        else:
            catat("GAGAL", "MANIFEST",
                  f"check-manifest GAGAL (exit {r.returncode})",
                  [out[:500]] if out else [])
    except Exception as e:
        catat("GAGAL", "MANIFEST", f"check-manifest tidak berjalan: {e}")


# ---------------------------------------------------------------
# b. INTEGRITAS PERKAKAS (keras)
# ---------------------------------------------------------------
def cek_integritas():
    nama_butir = "INTEGRITAS PERKAKAS"
    if not INTEGRITY_PATH.exists():
        catat("GAGAL", nama_butir, "tool_integrity.json tidak ada")
        return
    try:
        data = json.loads(INTEGRITY_PATH.read_text(encoding="utf-8"))
        tercatat = data.get("files") or {}
    except Exception as e:
        catat("GAGAL", nama_butir,
              f"tool_integrity.json tidak terbaca: {e}")
        return
    detail, buruk = [], []
    for nama in ("deploy_tools.py", "close_round_gate.py"):
        p = HOME / nama
        if not p.exists():
            buruk.append(f"{nama}: berkas tidak ada")
            continue
        kini = sha256_of(p)
        if tercatat.get(nama) == kini:
            detail.append(f"{nama}: SHA-256 cocok ({kini[:12]}...)")
        else:
            buruk.append(
                f"{nama}: SHA-256 TIDAK cocok (tercatat "
                f"{str(tercatat.get(nama))[:12]}..., kini {kini[:12]}...) "
                "— perbarui tool_integrity.json lewat jalur resmi "
                "(lihat kepala berkas ini)")
    if buruk:
        catat("GAGAL", nama_butir,
              "sidik perkakas tidak cocok", buruk)
    else:
        catat("LULUS", nama_butir,
              "SHA-256 deploy_tools.py & close_round_gate.py cocok "
              "dengan tool_integrity.json", detail)


# ---------------------------------------------------------------
# c. BATAS BARIS R-DEV-02 (berfase; keras mulai WP-5)
# ---------------------------------------------------------------
def _hitung_baris(path):
    try:
        return len(Path(path).read_text(
            encoding="utf-8", errors="replace").splitlines())
    except Exception:
        return 0


def cek_batas_baris(wp_num, wp_label):
    nama_butir = "BATAS BARIS R-DEV-02"
    keras = wp_num >= 5
    kelompok = []
    kelompok.append(("pipeline *.py (maks 600)",
                     sorted(HOME.glob("*.py")), 600))
    if (SPACE / "server" / "src").exists():
        kelompok.append(("Space server/src *.ts (maks 600)",
                         sorted(p for p in
                                (SPACE / "server" / "src").rglob("*.ts")
                                if "node_modules" not in p.parts), 600))
        kelompok.append(("Space client/src *.tsx/*.ts (maks 500)",
                         sorted(p for p in
                                (SPACE / "client" / "src").rglob("*")
                                if p.suffix in (".tsx", ".ts")
                                and "node_modules" not in p.parts), 500))
    else:
        catat("GAGAL" if keras else "PERINGATAN", nama_butir,
              f"folder Space tidak ditemukan di {SPACE}")
        return
    total_pelanggar, detail = 0, []
    for label, berkas, maks in kelompok:
        langgar = []
        for p in berkas:
            n = _hitung_baris(p)
            if n > maks:
                langgar.append((n, p.name))
        langgar.sort(reverse=True)
        total_pelanggar += len(langgar)
        detail.append(
            f"{label}: {len(berkas)} berkas diperiksa, "
            f"{len(langgar)} melanggar")
        for n, nama in langgar[:5]:
            detail.append(f"  - {nama}: {n} baris (maks {maks})")
        if len(langgar) > 5:
            detail.append(f"  - ... dan {len(langgar) - 5} berkas lain")
    if total_pelanggar == 0:
        catat("LULUS", nama_butir,
              "semua berkas di dalam batas baris R-DEV-02", detail)
    elif keras:
        catat("GAGAL", nama_butir,
              f"{total_pelanggar} berkas melewati batas baris "
              f"(fase {wp_label} >= WP-5: keras)", detail)
    else:
        catat("PERINGATAN", nama_butir,
              f"{total_pelanggar} berkas melewati batas baris "
              f"(fase {wp_label} < WP-5: berfase, belum menggagalkan)",
              detail)


# ---------------------------------------------------------------
# d. PEMINDAIAN RAHASIA (keras untuk nilai kredensial nyata)
# ---------------------------------------------------------------
POLA_RAHASIA = [
    ("kunci-google",
     re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
    ("kunci-sk",
     re.compile(r"\bsk-[0-9A-Za-z\-_]{20,}")),
    ("token-github-pat",
     re.compile(r"\bgithub_pat_[0-9A-Za-z_]{20,}")),
    ("token-github-ghp",
     re.compile(r"\bghp_[0-9A-Za-z]{20,}")),
    ("jwt",
     re.compile(r"\beyJ[0-9A-Za-z\-_]{8,}\.[0-9A-Za-z\-_]{8,}"
                r"\.[0-9A-Za-z\-_]{8,}")),
    ("penugasan-rahasia",
     re.compile(r"(?i)(?:^|[\s{,;\[(])[\"']?"
                r"(api_?key|client_?secret|access_?token|auth_?token|"
                r"session_?token|secret|token)[\"']?\s*[:=]\s*"
                r"[\"'][^\"'\n]{20,}[\"']")),
    ("cookie-sesi",
     re.compile(r"(?i)(?:^|[;\s])(sessionid|session_id|connect\.sid|"
                r"__session|auth_token|session)\s*=\s*"
                r"[0-9A-Za-z\-_\.]{20,}")),
]
NAMA_KECUALI = {"code_manifest.json", "tool_integrity.json",
                "SHA256SUMS", "bun.lock"}
BAGIAN_KECUALI = {"node_modules", "dist", ".space-build", "raw"}
# Daftar-putih ENTROPI saja (pola tetap dipindai): berkas pembawa
# data/sidik resmi yang literal panjangnya adalah data terverifikasi,
# bukan kode — seed snapshot Space.
PUTIH_ENTROPI = {"seedData.ts"}
ALFABET_B64 = ("ABCDEFGHIJKLMNOPQRSTUVWXYZ"
               "abcdefghijklmnopqrstuvwxyz0123456789+/")
LITERAL_RX = re.compile(
    r'"([^"\n]{40,})"|\'([^\'\n]{40,})\'|`([^`\n]{40,})`')
TOKEN_RX = re.compile(r"[A-Za-z0-9+/=_-]{40,}")
# Penanda fixture sintetis eksplisit (lihat kepala berkas): hanya
# membebaskan JARING ENTROPI, tidak pernah pemindaian pola.
PENANDA_SINTETIS = re.compile(
    r"\b[A-Z0-9_]*(FAKE|DUMMY|FIKSTUR|FIXTURE|MOCK|TEST)"
    r"[A-Z0-9_]*\b")


def _entropi(s):
    n = len(s)
    return -sum((c / n) * math.log2(c / n) for c in Counter(s).values())


def _token_jalur(tok):
    """Token berbentuk jalur berkas (docs/, workspace/, research/,
    learning/) bukan token kredensial — dikecualikan dari entropi."""
    return ("/" in tok and ("/docs/" in tok or "workspace/" in tok
            or "/research/" in tok or "/learning/" in tok
            or tok.startswith("garmin_base")))


def _berkas_pindai():
    out = []
    kandidat = list(HOME.glob("*.py")) + list(HOME.glob("*.json"))
    harness = HOME / "harness"
    if harness.exists():
        kandidat += list(harness.glob("*.py"))
    if SPACE.exists():
        for sub in ("client/src", "server/src"):
            d = SPACE / sub
            if d.exists():
                kandidat += [p for p in d.rglob("*")
                             if p.is_file()
                             and p.suffix in (".ts", ".tsx", ".json")]
        if (SPACE / "package.json").exists():
            kandidat.append(SPACE / "package.json")
    for p in kandidat:
        if p.name == SELF_NAME:
            continue  # definisi polanya sendiri
        if p.name in NAMA_KECUALI:
            continue
        if p.name.startswith("snapshot") and p.suffix == ".json":
            continue
        if BAGIAN_KECUALI & set(p.parts):
            continue
        try:
            rel_learn = p.relative_to(LEARN)
            del rel_learn
            continue  # substrat belajar berisi sidik resmi
        except ValueError:
            pass
        out.append(p)
    return sorted(set(out))


def cek_rahasia():
    nama_butir = "PEMINDAIAN RAHASIA"
    berkas = _berkas_pindai()
    temuan = []
    for p in berkas:
        try:
            teks = p.read_text(encoding="utf-8", errors="replace")
        except Exception:
            continue
        try:
            rel = p.relative_to(HOME)
        except ValueError:
            rel = p.name if p.parent == SPACE else p
        for nama_pola, rx in POLA_RAHASIA:
            for m in rx.finditer(teks):
                baris = teks[:m.start()].count("\n") + 1
                temuan.append(
                    f"{rel}:{baris} pola {nama_pola} "
                    f"(panjang {len(m.group(0))} karakter; nilai "
                    "tidak ditampilkan)")
        if (p.suffix in (".py", ".ts", ".tsx")
                and p.name not in PUTIH_ENTROPI):
            baris_teks = teks.splitlines()
            for m in LITERAL_RX.finditer(teks):
                lit = next(g for g in m.groups() if g is not None)
                idx = teks[:m.start()].count("\n")
                konteks = "\n".join(
                    baris_teks[max(0, idx - 3):idx + 1])
                if PENANDA_SINTETIS.search(konteks):
                    continue  # fixture sintetis berpenanda eksplisit
                for tm in TOKEN_RX.finditer(lit):
                    tok = tm.group(0)
                    if tok == ALFABET_B64 or _token_jalur(tok):
                        continue
                    e = _entropi(tok)
                    if e > 4.5:
                        baris = teks[:m.start()].count("\n") + 1
                        temuan.append(
                            f"{rel}:{baris} entropi tinggi "
                            f"{e:.2f} bit/karakter, token "
                            f"{len(tok)} karakter (nilai tidak "
                            "ditampilkan)")
    if temuan:
        catat("GAGAL", nama_butir,
              f"{len(temuan)} temuan mirip kredensial nyata pada "
              f"{len(berkas)} berkas terpindai — nilai sengaja tidak "
              "ditampilkan; tangani sebagai keadaan darurat HS-3",
              temuan[:15])
    else:
        catat("LULUS", nama_butir,
              f"tidak ada nilai kredensial nyata pada {len(berkas)} "
              "berkas terpindai (pola kunci/JWT/penugasan/cookie + "
              "entropi > 4,5 atas token >= 40 karakter)")


# ---------------------------------------------------------------
# e. PII seedData (berfase; keras mulai WP-1)
# ---------------------------------------------------------------
def cek_pii_seed(wp_num, wp_label):
    nama_butir = "PII seedData"
    keras = wp_num >= 1
    seed = SPACE / "server" / "src" / "seedData.ts"
    if not seed.exists():
        catat("LULUS", nama_butir,
              "seedData.ts tidak ada — tidak ada PII seed")
        return
    teks = seed.read_text(encoding="utf-8", errors="replace")
    temuan = []
    if "Gayuh Tri" in teks:
        temuan.append("nama pemilik asli 'Gayuh Tri' muncul di "
                      "seedData.ts")
    for m in re.finditer(
            r"ownerFullName\s*:\s*[\"']([^\"']+)[\"']", teks):
        nilai = m.group(1)
        if not any(t in nilai.lower() for t in
                   ("sintetis", "synthetic", "fikstur", "fixture",
                    "dummy", "contoh", "sample")):
            temuan.append("ownerFullName non-sintetis terisi di "
                          "seedData.ts (nilai tidak ditampilkan)")
    if not temuan:
        catat("LULUS", nama_butir,
              "seedData.ts bebas PII pemilik asli", [])
    elif keras:
        catat("GAGAL", nama_butir,
              f"PII pada seedData.ts (fase {wp_label} >= WP-1: keras)",
              temuan)
    else:
        catat("PERINGATAN", nama_butir,
              f"PII pada seedData.ts (fase {wp_label} < WP-1: "
              "berfase — sanitasi milik WP-1)", temuan)


# ---------------------------------------------------------------
# f. KESEGARAN LOG BELAJAR (keras bila hilang/rusak)
# ---------------------------------------------------------------
def _umur(path):
    try:
        mtime = datetime.fromtimestamp(
            Path(path).stat().st_mtime, JKT)
        delta = datetime.now(JKT) - mtime
        jam = delta.total_seconds() / 3600
        if jam >= 48:
            return f"{jam / 24:.1f} hari"
        if jam >= 1:
            return f"{jam:.1f} jam"
        return f"{delta.total_seconds() / 60:.0f} menit"
    except Exception:
        return "tidak terbaca"


def cek_log_belajar():
    nama_butir = "KESEGARAN LOG BELAJAR"
    run_log = LEARN / "RUN_LOG.jsonl"
    digest = LEARN / "LEARNING_DIGEST.md"
    masalah, detail = [], []
    for p, label in ((run_log, "RUN_LOG.jsonl"),
                     (digest, "LEARNING_DIGEST.md")):
        if p.exists():
            detail.append(f"{label}: ada, umur berkas {_umur(p)}")
        else:
            masalah.append(f"{label} tidak ada")
    if run_log.exists():
        try:
            baris = [x for x in run_log.read_text(
                encoding="utf-8").splitlines() if x.strip()]
            terakhir = json.loads(baris[-1])
            if terakhir.get("run_id"):
                detail.append(
                    f"RUN_LOG terurai: {len(baris)} entri, terakhir "
                    f"run_id {terakhir['run_id']}")
            else:
                masalah.append("baris terakhir RUN_LOG tanpa run_id")
        except Exception as e:
            masalah.append(f"RUN_LOG tidak terurai: {e}")
    if masalah:
        catat("GAGAL", nama_butir,
              "substrat belajar hilang/rusak", masalah + detail)
    else:
        catat("LULUS", nama_butir,
              "RUN_LOG & LEARNING_DIGEST ada dan RUN_LOG terurai",
              detail)


def main():
    wp_label, wp_num = fase_berjalan()
    print("GERBANG PENUTUP RONDE — Gayuh BioLab Graph (D176-G, "
          "pengawal E-30)")
    print(f"Fase berjalan (docs/REFACTOR_STATE.json): {wp_label}")
    print(f"Rumah pipeline: {HOME}")
    print(f"Space (baca saja): {SPACE}")
    print("-" * 72)
    if wp_num < 0:
        catat("GAGAL", "FASE", "REFACTOR_STATE.json tidak terbaca — "
              "fase tidak dapat ditentukan (gagal-tertutup)")
    cek_manifest()
    cek_integritas()
    if wp_num >= 0:
        cek_batas_baris(wp_num, wp_label)
        cek_pii_seed(wp_num, wp_label)
    cek_rahasia()
    cek_log_belajar()
    n_gagal = n_ing = n_lulus = 0
    for status, nama, ringkasan, detail in HASIL:
        print(f"[{status}] {nama} — {ringkasan}")
        for d in detail:
            print(f"    {d}")
        if status == "GAGAL":
            n_gagal += 1
        elif status == "PERINGATAN":
            n_ing += 1
        else:
            n_lulus += 1
    print("-" * 72)
    print(f"RINGKASAN: {n_lulus} LULUS, {n_ing} PERINGATAN, "
          f"{n_gagal} GAGAL")
    keluar = 0 if n_gagal == 0 else 1
    print(f"KELUAR: {keluar} "
          f"({'RONDE BOLEH DITUTUP' if keluar == 0 else 'RONDE TIDAK BOLEH DITUTUP'})")
    # D191-G Bagian 3(a): kait cadangan GitHub fail-soft — berjalan
    # HANYA sesudah seluruh pemeriksaan LULUS (keluar == 0), timeout
    # 60 detik. Hasilnya hanya baris informasi ini + status yang
    # ditulis github_backup.py sendiri ke status_backup_github.json;
    # gangguan apa pun = peringatan, exit gerbang TETAP 0.
    if keluar == 0:
        try:
            _rb = subprocess.run(
                [sys.executable, str(HOME / "github_backup.py"),
                 "--fail-soft"], cwd=str(HOME), capture_output=True,
                text=True, timeout=60)
            print("[kait cadangan GitHub] fail-soft selesai: "
                  f"exit {_rb.returncode} — "
                  f"{((_rb.stdout or '').strip().splitlines() or ['tanpa keluaran'])[-1]} "
                  "(status tercatat di status_backup_github.json; "
                  "tidak mengubah exit gerbang)")
        except Exception as _eb:
            print(f"[kait cadangan GitHub] PERINGATAN fail-soft: "
                  f"{_eb} (tidak mengubah exit gerbang)")
    return keluar


if __name__ == "__main__":
    sys.exit(main())
