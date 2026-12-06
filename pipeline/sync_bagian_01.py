# Bagian 01 dari modul sync - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade sync.py ke dalam ruang nama modul
# sync, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""sync.py — satu perintah sinkron deterministik (Step 0.3, D2 + D9;
diperkeras Step 0.5b: D18/D19/D22/D24/D25).

Alur (Step 0.5b): kunci -> periksa manifest kode (D24) -> salin
history.db ke area staging sebagai DB KANDIDAT -> semua fase
(backfill, kelengkapan, build, tes) berjalan terhadap kandidat dengan
satu jam run (asOf, D19) -> gerbang. Bila semua tes BLOKIR lulus,
kandidat menggantikan history.db secara atomik (os.replace) dan
snapshot kandidat diterbitkan; baseline (last_good_counts/manifest)
hanya berubah di dalam kandidat yang tertukar. Bila BLOKIR, history.db
produksi tidak berubah satu byte pun dan seluruh staging (DB kandidat
+ data mentah run) dipindahkan ke folder blocked/ sebagai bukti (D22).

Exit code:
  0  sukses (gate lulus / lulus_dengan_peringatan).
  1  BLOKIR atau fase gagal: snapshot lama dan history.db lama utuh.
  3  sinkron lain sedang berjalan (setelah menunggu --lock-wait detik).

Kelas tes (D9 + koreksi D17 Step 0.5b): BLOKIR menahan publikasi;
SETIAP tes PERINGATAN yang WARN/FAIL membuat gate
"lulus_dengan_peringatan" dan masuk daftar peringatan (seragam, bukan
hanya R01–R05); INFO tidak memengaruhi gerbang.

Kegagalan (D22): SESAAT (jaringan/5xx/timeout pada fase ambil data)
dicoba ulang tepat 1x di run yang sama; DETERMINISTIK (tes BLOKIR,
manifest, skema, fase lokal) tanpa coba ulang dan mengisi field
`blocked` persisten di sync_status.json sampai ada run yang lulus.
"""
import argparse
import fcntl
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from history_store import (GARMIN_HOME, DAILY_COLUMNS, ACTIVITY_COLUMNS,
                           ensure_pipeline_tables, recent_sync_logs,
                           update_finality)

JKT = ZoneInfo("Asia/Jakarta")
SNAPSHOT = GARMIN_HOME / "snapshot.json"
STATUS_PATH = GARMIN_HOME / "sync_status.json"
LOCK_PATH = GARMIN_HOME / "sync.lock"
STAGING = GARMIN_HOME / ".staging"
BLOCKED_DIR = GARMIN_HOME / "blocked"
LOCK_TAKEOVER_MINUTES = 15
BLOCKED_KEEP = 4  # SI-12 (D135-G): retensi karantina — maks 4
# kandidat terakhir + selalu simpan terakhir per kelas kegagalan
# (lihat pangkas_blocked); pola yang sama dengan mesin laporan.

JWT_RE = re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}")
APIKEY_RE = re.compile(r"ApiKey\s+\S{8,}")
BEARER_RE = re.compile(r"Bearer\s+[A-Za-z0-9._-]{20,}")

# Pola redaksi yang sama dengan garmin_helper.redact (D25): semua teks
# error yang disimpan sync.py (sync_status.json, sync_log, stdout)
# melewati fungsi ini dulu.
_REDACT_PATTERNS = [
    (JWT_RE, "[JWT]"),
    (re.compile(r"ApiKey\s+\S+"), "ApiKey [REDACTED]"),
    (re.compile(r"Bearer\s+[A-Za-z0-9._-]+"), "Bearer [REDACTED]"),
    (re.compile(r"hsurr:\S+"), "[SURROGATE]"),
]


def redact(text):
    out = str(text)
    for pat, repl in _REDACT_PATTERNS:
        out = pat.sub(repl, out)
    return out


class LockBusy(Exception):
    pass


def salin_pohon_hardlink(src, dst):
    """WP-6 (D175-G): salin pohon berkas dengan hardlink
    (os.link — nama lain untuk berkas yang sama di cakram, inode
    sama, tanpa menggandakan isi) untuk setiap berkas; direktori
    dibuat ulang. Berkas yang tidak bisa di-hardlink (beda
    perangkat/izin) jatuh ke salinan biasa shutil.copy2. Isi
    staging hasil fungsi ini identik byte-per-byte dengan sumber;
    berkas raw lama yang tidak berubah tidak lagi digandakan
    penuh pada setiap sinkron."""
    src = Path(src)
    dst = Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    for akar, _dirs, berkas in os.walk(src):
        rel = Path(akar).relative_to(src)
        target_dir = dst / rel
        target_dir.mkdir(parents=True, exist_ok=True)
        for nama in berkas:
            s = Path(akar) / nama
            d = target_dir / nama
            try:
                os.link(s, d)
            except OSError:
                shutil.copy2(s, d)


# ---------- lock dengan isi JSON (D24.4) ----------

def write_lock_info(path, info):
    """Tulis isi lock sebagai JSON {pid, startedAt, syncId}."""
    p = Path(path)
    p.write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")


def read_lock_info(path):
    """Baca isi lock JSON; None bila tidak ada / tidak terbaca."""
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _pid_alive(pid):
    try:
        os.kill(int(pid), 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except Exception:
        return False


def lock_takeover_reason(info, now=None):
    """Alasan lock boleh diambil alih, atau None bila lock masih sah
    (proses hidup dan umur <= 15 menit). D24.4."""
    if not info:
        return "isi lock tidak terbaca (bukan JSON {pid, startedAt, syncId})"
    pid = info.get("pid")
    if pid is None:
        return "lock tanpa pid tercatat"
    now = now or datetime.now(JKT)
    started = None
    try:
        started = datetime.fromisoformat(info.get("startedAt") or "")
    except Exception:
        started = None
    if started is not None and started.tzinfo is None:
        started = started.replace(tzinfo=JKT)
    if started is not None and now - started > timedelta(minutes=LOCK_TAKEOVER_MINUTES):
        return (f"umur lock {int((now - started).total_seconds() // 60)} menit "
                f"> {LOCK_TAKEOVER_MINUTES} menit")
    if not _pid_alive(pid):
        return f"proses pemilik lock (pid {pid}) tidak hidup"
    return None


def acquire_lock(path, wait_seconds):
    """flock eksklusif; menunggu sampai wait_seconds, lalu LockBusy."""
    fh = open(path, "a+")
    deadline = time.time() + wait_seconds
    while True:
        try:
            fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return fh
        except BlockingIOError:
            if time.time() >= deadline:
                fh.close()
                raise LockBusy(
                    "Sinkron dibatalkan: sinkron lain sedang berjalan dan belum "
                    f"selesai dalam {wait_seconds} detik. Coba lagi nanti.")
            time.sleep(2)


def release_lock_file(lock_fh, path=LOCK_PATH):
    """Step 0.5c butir 2: lock DILEPAS di akhir setiap run — isi berkas
    lock dikosongkan selagi flock masih dipegang, lalu handle ditutup.
    Run berikutnya tidak lagi melihat lock yatim dari run yang selesai
    normal, sehingga catatan takeover kembali menjadi sinyal kejadian
    nyata (pid mati / umur > 15 menit, mis. proses terbunuh)."""
    try:
        lock_fh.seek(0)
        lock_fh.truncate(0)
        lock_fh.flush()
    except Exception:
        pass
    try:
        lock_fh.close()
    except Exception:
        pass


def deploy_in_progress(home):
    """Penanda deploy (deploy_tools, Step 0.5c butir 3): berkas
    deploy_state.json dengan pid yang masih hidup berarti deploy sedang
    berlangsung dan sinkron tidak boleh mulai."""
    try:
        p = Path(home) / "deploy_state.json"
        if not p.exists():
            return None
        info = json.loads(p.read_text(encoding="utf-8"))
        if info and _pid_alive(info.get("pid")):
            return info
    except Exception:
        pass
    return None


def detect_old_record_changes(before_rows, after_rows, asof_date,
                              threshold=3):
    """A5 (D20, Step 0.5c): lonjakan perubahan record untuk tanggal tua
    (> 2 hari sebelum asOf). before/after: {date: {kolom: nilai}} baris
    daily. Mengembalikan (jumlah_record_berubah, daftar per tanggal
    berisi field yang berubah). Record baru dan tanggal muda tidak
    dihitung."""
    cutoff = (asof_date - timedelta(days=2)).isoformat()
    changed = []
    total = 0
    for d in sorted(set(before_rows) & set(after_rows)):
        if d >= cutoff:
            continue
        fields = [c for c in after_rows[d]
                  if before_rows[d].get(c) != after_rows[d].get(c)]
        if fields:
            changed.append({"date": d, "fields": fields})
            total += 1
    return total, changed


# ---------- keadaan & manifest record (dipakai juga tes pipeline) ----------

def state_hashes(conn):
    out = {}
    for (table, keycol, cols) in (("daily", "date", DAILY_COLUMNS),
                                  ("activities", "id", ACTIVITY_COLUMNS)):
        collist = ", ".join(cols)
        for row in conn.execute(f"SELECT {collist} FROM {table}"):
            vals = [row[c] for c in cols]
            h = hashlib.sha256(
                json.dumps(vals, default=str, ensure_ascii=False).encode()
            ).hexdigest()
            out[(table, str(row[keycol]))] = h
    return out


def diff_states(before, after):
    new = sum(1 for k in after if k not in before)
    changed = sum(1 for k in after if k in before and after[k] != before[k])
    same = sum(1 for k in after if k in before and after[k] == before[k])
    return new, changed, same


def current_manifest(conn):
    """The record identity set of history.db right now: daily dates +
    activity ids. Stored as the last-good manifest at every gate pass so
    a later G01 block can name exactly which records disappeared."""
    dates = [r[0] for r in conn.execute("SELECT date FROM daily ORDER BY date")]
    acts = [str(r[0]) for r in conn.execute("SELECT id FROM activities ORDER BY id")]
    return {"dates": dates, "activityIds": acts}


def load_manifest(conn):
    row = conn.execute(
        "SELECT value FROM meta WHERE key = 'last_good_manifest'").fetchone()
    if not row:
        return None
    try:
        data = json.loads(row[0])
        return {"dates": list(data.get("dates", [])),
                "activityIds": [str(a) for a in data.get("activityIds", [])]}
    except Exception:
        return None


def compute_missing_records(conn, manifest):
    """Records present in the last-good manifest but gone from history.db
    now: {"dates": [...], "activityIds": [...]}, both sorted."""
    if not manifest:
        return {"dates": [], "activityIds": []}
    now = current_manifest(conn)
    return {
        "dates": sorted(set(manifest["dates"]) - set(now["dates"])),
        "activityIds": sorted(set(manifest["activityIds"]) - set(now["activityIds"])),
    }


def accept_count_drop(conn, when_iso):
    """The user's 'Terima penurunan' escape hatch for G01: re-baseline
    last_good_counts + last_good_manifest to the CURRENT database state
    and append the event to CHANGELOG.md. No data is restored or
    deleted — only the baseline moves. Returns the details dict.

    Catatan 0.5b: operasi terkonfirmasi user ini tetap bekerja langsung
    pada history.db produksi (tanpa staging) — ia tidak mengambil data
    baru, hanya memindahkan baseline, dan berjalan di bawah lock yang
    sama sehingga tidak pernah bersamaan dengan sebuah run."""
    missing = compute_missing_records(conn, load_manifest(conn))
    days = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    acts = conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
    conn.execute(
        "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_good_counts', ?)",
        (json.dumps({"days": days, "activities": acts}),))
    conn.execute(
        "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_good_manifest', ?)",
        (json.dumps(current_manifest(conn), ensure_ascii=False),))
    conn.commit()
    hilang = ", ".join(missing["dates"]
                       + [f"aktivitas {a}" for a in missing["activityIds"]]) \
        or "tidak ada record individual terdeteksi (selisih hanya pada baseline)"
    entry = (f"\n- **Penurunan record diterima user (jalan keluar G01), {when_iso}:** "
             f"record hilang: {hilang}. Baseline G01 diperbarui ke keadaan sekarang: "
             f"{days} hari, {acts} aktivitas.\n")
    changelog = GARMIN_HOME / "CHANGELOG.md"
    if changelog.exists():
        changelog.write_text(changelog.read_text(encoding="utf-8").rstrip() + "\n" + entry,
                             encoding="utf-8")
    return {"missingDates": missing["dates"],
            "missingActivityIds": missing["activityIds"],
            "days": days, "activities": acts}


def scan_credentials(texts):
    """Return a list of finding labels; the secret values are never kept."""
    findings = []
    for label, text in texts:
        if not text:
            continue
        if JWT_RE.search(text):
            findings.append(f"{label}: pola JWT")
        if APIKEY_RE.search(text):
            findings.append(f"{label}: pola 'ApiKey <key>'")
        if BEARER_RE.search(text):
            findings.append(f"{label}: pola 'Bearer <token>'")
    return findings


def decide_and_promote(candidate_path, target_path, blokir_failures, peringatan, inject):
    """The publication gate. On any BLOKIR failure the candidate is
    deleted and the target keeps the previous snapshot byte-for-byte.
    Otherwise the inject dict is merged into the candidate and it is
    atomically promoted. Returns the gate summary."""
    candidate_path = Path(candidate_path)
    target_path = Path(target_path)
    if blokir_failures:
        if candidate_path.exists():
            candidate_path.unlink()
        return {"status": "blokir", "blokirGagal": list(blokir_failures),
                "peringatan": list(peringatan)}
    data = json.loads(candidate_path.read_text(encoding="utf-8"))
    data.update(inject)
    # Step 0.7 (D31): penulis snapshot FINAL adalah fungsi ini —
    # terapkan kamus endpoints yang sama seperti build_snapshot
    # (kedua salinan syncLog kini hadir lewat inject) dan tulis
    # MINIFIED. Logika gerbang tidak berubah; hanya serialisasi.
    from build_snapshot import apply_endpoint_dictionary
    apply_endpoint_dictionary(data)
    candidate_path.write_text(json.dumps(data, ensure_ascii=False,
                                         separators=(",", ":")),
                              encoding="utf-8")
    os.replace(candidate_path, target_path)
    return {"status": "lulus_dengan_peringatan" if peringatan else "lulus",
            "blokirGagal": [], "peringatan": list(peringatan)}


def gabung_raw_karantina(staging_raw, prod_raw):
    """SI-28(d) (D140-G): gabungkan berkas raw content-addressed
    (nama berkas = SHA-256 isi) dari raw staging ke raw produksi
    — hanya nama yang belum ada yang disalin (dedup per hash).
    Mengembalikan {"digabung": n, "sudahAda": n, "bytesDigabung":
    n}. Indeks (index.jsonl) TIDAK disentuh di sini: salinan
    indeks di karantina tetap menjadi bukti yang bisa diverifikasi
    terhadap berkas produksi lewat SHA-nya."""
    staging_raw = Path(staging_raw)
    prod_raw = Path(prod_raw)
    lap = {"digabung": 0, "sudahAda": 0, "bytesDigabung": 0}
    sfiles = staging_raw / "files"
    if not sfiles.exists():
        return lap
    (prod_raw / "files").mkdir(parents=True, exist_ok=True)
    for f in sfiles.iterdir():
        if not f.is_file():
            continue
        tujuan = prod_raw / "files" / f.name
        if tujuan.exists():
            lap["sudahAda"] += 1
        else:
            shutil.copy2(f, tujuan)
            lap["digabung"] += 1
            lap["bytesDigabung"] += f.stat().st_size
    return lap


def _kelas_kegagalan_kandidat(dirpath):
    """Kelas kegagalan kandidat karantina, dibaca dari baris
    sync_log terakhir di history.db kandidat (baca-saja): 'gerbang'
    bila teks error menyebut gerbang G04, selain itu hasil
    classify_failure ('sesaat'/'deterministik'). 'tidak-tercatat'
    bila tidak terbaca — kandidat itu tetap diperlakukan sebagai
    kelasnya sendiri oleh aturan simpan-terakhir-per-kelas."""
    try:
        db = Path(dirpath) / "history.db"
        if not db.exists():
            return "tidak-tercatat"
        conn = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
        try:
            row = conn.execute(
                "SELECT error FROM sync_log ORDER BY id DESC "
                "LIMIT 1").fetchone()
        finally:
            conn.close()
        teks = (row[0] if row else "") or ""
        if not teks:
            return "tidak-tercatat"
        if "G04" in teks:
            return "gerbang"
        return classify_failure(teks)
    except Exception:
        return "tidak-tercatat"


def pangkas_blocked(base=None, maks=None, umur_maks_hari=45):
    """Retensi kandidat karantina blocked/ (SI-12, D135-G) —
    pola pangkas_retensi mesin laporan yang sudah terbukti:
    simpan `maks` kandidat terakhir (urutan nama = kronologis)
    DAN selalu pertahankan kandidat terakhir per kelas
    kegagalan; kandidat simpanan yang berumur lebih dari
    umur_maks_hari tetap terpangkas kecuali ia terakhir di
    kelasnya. Mengembalikan daftar nama kandidat yang
    terpangkas — pemangkasan TERCATAT oleh pemanggil (cabang
    blokir menulisnya ke summary + keluaran run), tidak diam.
    """
    base = Path(base) if base else BLOCKED_DIR
    maks = BLOCKED_KEEP if maks is None else maks
    if not base.exists():
        return []
    dirs = sorted((d for d in base.iterdir() if d.is_dir()),
                  key=lambda d: d.name)
    if not dirs:
        return []
    kelas = {d.name: _kelas_kegagalan_kandidat(d) for d in dirs}
    terakhir_per_kelas = {}
    for d in dirs:
        terakhir_per_kelas[kelas[d.name]] = d.name
    simpan = {d.name for d in dirs[-maks:]} if maks > 0 else set()
    simpan |= set(terakhir_per_kelas.values())
    sekarang = datetime.now(JKT)
    for d in dirs:
        if d.name not in simpan:
            continue
        if terakhir_per_kelas[kelas[d.name]] == d.name:
            continue  # terakhir per kelas: selalu dipertahankan
        try:
            tgl = datetime.strptime(
                d.name[:8], "%Y%m%d").replace(tzinfo=JKT)
            if (sekarang - tgl).days > umur_maks_hari:
                simpan.discard(d.name)
        except Exception:
            pass
    terpangkas = []
    for d in dirs:
        if d.name not in simpan:
            shutil.rmtree(d, ignore_errors=True)
            terpangkas.append(d.name)
    return terpangkas


def check_g01_counts(days_after, acts_after, days_before, acts_before, last_good):
    """G01 (BLOKIR, D9): day/activity counts in history.db must not drop —
    neither during this sync nor against the last successful sync."""
    failures = []
    if days_after < days_before or acts_after < acts_before:
        failures.append(
            f"G01 Jumlah record turun selama sinkron: hari {days_before} -> {days_after}, "
            f"aktivitas {acts_before} -> {acts_after}")
    if last_good and (days_after < last_good["days"] or acts_after < last_good["activities"]):
        failures.append(
            f"G01 Jumlah record di bawah sinkron sukses terakhir: hari {days_after} "
            f"< {last_good['days']} atau aktivitas {acts_after} < {last_good['activities']}")
    return failures


def check_g02_date(candidate, today):
    """G02 (BLOKIR, D9): the candidate's generatedForDate must equal
    today's date (Asia/Jakarta) — 'today' adalah tanggal asOf run (D19)."""
    if candidate.get("generatedForDate") != today:
        return (f"G02 Verifikasi tanggal: snapshot untuk {candidate.get('generatedForDate')}, "
                f"bukan hari ini ({today})")
    return None


def check_g03_digest(candidate, digest):
    """G03 (BLOKIR, D9): pre-save R07 — the candidate's days must match
    history.db exactly on the 7 digest fields."""
    mismatch = []
    for d in candidate.get("days", []):
        ref = digest.get(d["date"])
        if ref is None:
            mismatch.append(d["date"])
            continue
        pairs = (("steps", "steps"), ("restingHeartRate", "restingHeartRate"),
                 ("stressAvg", "stressAvg"), ("sleepSeconds", "sleepSeconds"),
                 ("sleepScore", "sleepScore"), ("hrvLastNightAvg", "hrvLastNightAvg"),
                 ("bodyBatteryMax", "bodyBatteryMax"))
        if any(d.get(a) != ref.get(b) for a, b in pairs):
            mismatch.append(d["date"])
    if mismatch:
        return f"G03 Konsistensi kandidat vs history.db (pra-simpan R07): beda pada {mismatch}"
    return None


def check_g04_window(candidate):
    """G04 (BLOKIR, D9): pre-save R08 — the candidate holds exactly the
    14 days of its declared window, no rows outside it."""
    cdays = candidate.get("days", [])
    if len(cdays) != 14 or not cdays or cdays[0]["date"] != candidate.get("rangeStart") \
            or cdays[-1]["date"] != candidate.get("rangeEnd"):
        return (f"G04 Jendela kandidat (pra-simpan R08): {len(cdays)} hari, "
                f"{candidate.get('rangeStart')}..{candidate.get('rangeEnd')}")
    return None


# ---------- klasifikasi kegagalan (D22) ----------

_TRANSIENT_MARKERS = (
    "http 429", "http 5", "koneksi ke garmin gagal", "timeout", "timed out",
    "urlerror", "connection", "temporarily", "eof occurred",
    "remote end closed", "name or service not known", "network",
    "server garmin sedang bermasalah", "terlalu banyak permintaan",
    "gagal_ambil",
)


def classify_failure(text):
    """'sesaat' bila teks error menunjukkan gangguan jaringan/server
    (D22), selain itu 'deterministik'."""
    low = (text or "").lower()
    return "sesaat" if any(m in low for m in _TRANSIENT_MARKERS) else "deterministik"
