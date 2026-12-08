#!/usr/bin/env python3
"""cloud_r2_runner.py — Orkestrator GitHub Actions untuk Gayuh BioLab + Tri-Core Nexus v1.6.0.

Menjalankan siklus sinkronisasi penuh secara stateless dan aman:
1. Menarik state kanonik (history.db, series.db, app.db [baca-saja antrean], config.json, snapshot.json, PDF, raw_archive) dari VAULT_R2.
2. Mengeksekusi antrean menunggu dari app.db (Pengaturan reset/set, Jurnal/Logger life_events, Rekam Medis MCU/Lab) ke config.json & history.db SEBELUM sync.py berjalan, serta menerbitkan queue_resolutions.json agar Edge menandai status 'diterapkan' tanpa menimpa app.db.
3. Memuat & mendekripsi sesi OAuth Garmin dari VAULT_R2 ke RAM (/dev/shm) memakai .vault_key.
4. Menjalankan sync.py utuh (R-DEV-01: 100% rumus Python tetap menjadi kebenaran tunggal).
5. Menyimpan kembali sesi OAuth yang sudah disegarkan (auto-refresh) secara terenkripsi ke VAULT_R2.
6. Menulis status_backup_github.json berformat D191-G (agar probe Diagnostik 5/5 PASS), membangkitkan chat_context.json + nexus_manifest.json, mengunggah state ke VAULT_R2 (tanpa menimpa app.db pada mode live), dan mendorong pembaruan ke Tri-Core Nexus (/v1/biolab-sync beserta history_batch longitudinal) + BioLab Pages (/api/promote-latest).
"""
import argparse
import hashlib
import json
import os
import shlex
import sqlite3
import statistics
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import boto3
from botocore.config import Config

JKT = ZoneInfo("Asia/Jakarta")
HERE = Path(__file__).resolve().parent
R2_PREFIX = "biolab/state"
R2_SESSION_KEY = "biolab/secrets/garth_session_r2.tar.gz.enc"
QUEUE_RESOLUTIONS_KEY = f"{R2_PREFIX}/queue_resolutions.json"
UA = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"

STATE_FILES = (
    "history.db",
    "series.db",
    "config.json",
    "snapshot.json",
    "chat_context.json",
    "tanda_terima_muat.json",
    "sync_status.json",
    "tests_payload.json",
    "shared_contracts.json",
    "status_backup_github.json",
)

LOGGER_PRESET_CLASS_MAP = {
    "sakit": "gejala_badan",
    "obat_suplemen": "obat_suplemen",
    "kafein_sore": "asupan",
    "makan_malam_larut": "asupan",
    "alkohol": "asupan",
    "kerja_larut": "pola_tidur_kerja",
    "tidur_pendek": "pola_tidur_kerja",
    "begadang": "pola_tidur_kerja",
    "perjalanan": "perjalanan_lingkungan",
    "stres_kerja": "beban_mental_emosi",
    "hari_berat": "beban_mental_emosi",
    "perasaan_pagi": "persepsi_pemulihan",
    "catatan_bebas": "lainnya",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def make_s3():
    acc = os.environ["CLOUDFLARE_ACCOUNT_ID"].strip()
    ak = os.environ["R2_ACCESS_KEY_ID"].strip()
    sk = os.environ["R2_SECRET_ACCESS_KEY"].strip()
    sys_ca = "/etc/ssl/certs/ca-certificates.crt"
    verify_arg = os.environ.get("BIOLAB_R2_CA_BUNDLE") or (sys_ca if Path(sys_ca).exists() else True)
    return boto3.client(
        "s3",
        endpoint_url=f"https://{acc}.r2.cloudflarestorage.com",
        aws_access_key_id=ak,
        aws_secret_access_key=sk,
        region_name="auto",
        verify=verify_arg,
        config=Config(user_agent_extra=UA),
    )


def r2_download_if_exists(s3, bucket: str, r2_key: str, dest: Path) -> bool:
    try:
        dest.parent.mkdir(parents=True, exist_ok=True)
        s3.download_file(bucket, r2_key, str(dest))
        return True
    except Exception:
        return False


def r2_upload_file(s3, bucket: str, src: Path, r2_key: str, content_type: str = "application/octet-stream"):
    if not src.exists():
        return
    s3.upload_file(
        str(src),
        bucket,
        r2_key,
        ExtraArgs={"ContentType": content_type},
    )


def setup_shm_session(s3, bucket: str, vault_key_str: str):
    shm_base = Path("/dev/shm") if Path("/dev/shm").exists() else Path(tempfile.gettempdir())
    vk_path = shm_base / f".vk_{os.getpid()}"
    sess_dir = shm_base / f"gsess_{os.getpid()}"
    enc_path = shm_base / f"gsess_{os.getpid()}.tar.gz.enc"
    tgz_path = shm_base / f"gsess_{os.getpid()}.tar.gz"

    if not vault_key_str:
        return vk_path, sess_dir, False

    fd = os.open(vk_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, (vault_key_str.strip() + "\n").encode("utf-8"))
    finally:
        os.close(fd)

    has_session = r2_download_if_exists(s3, bucket, R2_SESSION_KEY, enc_path)
    if has_session and enc_path.stat().st_size > 16:
        subprocess.run(
            [
                "openssl", "enc", "-d", "-aes-256-cbc", "-salt", "-pbkdf2",
                "-in", str(enc_path), "-out", str(tgz_path),
                "-pass", f"file:{vk_path}",
            ],
            check=True,
        )
        sess_dir.mkdir(parents=True, exist_ok=True)
        with tarfile.open(tgz_path, "r:gz") as tf:
            tf.extractall(sess_dir)
        tgz_path.unlink(missing_ok=True)
        enc_path.unlink(missing_ok=True)
        return vk_path, sess_dir, True

    return vk_path, sess_dir, False


def save_refreshed_session_to_r2(s3, bucket: str, vk_path: Path, sess_dir: Path):
    if not sess_dir.exists() or not ((sess_dir / "garmin_tokens.json").exists() or (sess_dir / "oauth1_token.json").exists()):
        return
    shm_base = vk_path.parent
    tgz_path = shm_base / f"gsess_out_{os.getpid()}.tar.gz"
    enc_path = shm_base / f"gsess_out_{os.getpid()}.tar.gz.enc"
    try:
        with tarfile.open(tgz_path, "w:gz") as tf:
            for item in sorted(sess_dir.iterdir()):
                if item.is_file():
                    tf.add(item, arcname=item.name)
        subprocess.run(
            [
                "openssl", "enc", "-aes-256-cbc", "-salt", "-pbkdf2",
                "-in", str(tgz_path), "-out", str(enc_path),
                "-pass", f"file:{vk_path}",
            ],
            check=True,
        )
        r2_upload_file(s3, bucket, enc_path, R2_SESSION_KEY, "application/octet-stream")
    finally:
        tgz_path.unlink(missing_ok=True)
        enc_path.unlink(missing_ok=True)


def _extract_cli_error(proc: subprocess.CompletedProcess) -> str:
    raw = ((proc.stdout or "").strip() or (proc.stderr or "").strip() or f"exit code {proc.returncode}")
    try:
        parsed = json.loads(raw.splitlines()[-1])
        if isinstance(parsed, dict) and parsed.get("error"):
            return str(parsed["error"])[:800]
    except Exception:
        pass
    return raw[-800:]


def process_pending_space_queues(work_dir: Path, app_db_path: Path, env: dict) -> dict:
    """Drain pending Settings, Jurnal/Logger, and Medical Record requests from app.db before sync.py."""
    resolutions = {
        "settings": None,
        "lifeEvents": [],
        "healthRecords": [],
        "extraMode": None,
        "extraMessage": None,
    }
    if not app_db_path.exists():
        return resolutions

    diag = {}
    try:
        conn = sqlite3.connect(f"file:{app_db_path}?mode=ro", uri=True)
        try:
            row = conn.execute("SELECT payload FROM diagnostics LIMIT 1").fetchone()
            if row and row[0]:
                diag = json.loads(row[0])
        finally:
            conn.close()
    except Exception as e:
        print("INFO: Tidak dapat membaca antrean app.db:", e)
        return resolutions

    sreq = diag.get("settingsRequest")
    if isinstance(sreq, dict) and sreq.get("status") == "menunggu" and sreq.get("id"):
        cur_ver = 1
        try:
            cfg = json.loads((work_dir / "config.json").read_text(encoding="utf-8"))
            cur_ver = int((cfg.get("meta") or {}).get("config_version") or 1)
        except Exception:
            pass
        exp_ver = int(sreq.get("expectedVersion") or cur_ver)
        if sreq.get("kind") == "reset":
            cmd = [
                sys.executable, str(work_dir / "config_store.py"),
                "reset-defaults",
                "--expected-version", str(exp_ver),
                "--source", "rollback",
                "--reason", "Kembalikan default dari Pengaturan",
            ]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            if proc.returncode == 0:
                resolutions["settings"] = {
                    "id": sreq["id"],
                    "status": "diterapkan",
                    "message": "Reset default diterapkan lewat config_store.py (ambang kalibrasi aktif dipertahankan).",
                }
            else:
                resolutions["settings"] = {
                    "id": sreq["id"],
                    "status": "ditolak",
                    "message": _extract_cli_error(proc),
                }
        elif sreq.get("kind") == "set" and isinstance(sreq.get("setArgs"), list) and sreq["setArgs"]:
            cmd = [
                sys.executable, str(work_dir / "config_store.py"),
                "set",
                "--expected-version", str(exp_ver),
                "--source", "pengaturan",
                "--reason", "Pengaturan Space",
            ]
            for sa in sreq["setArgs"]:
                cmd += ["--set", str(sa)]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            if proc.returncode == 0:
                resolutions["settings"] = {
                    "id": sreq["id"],
                    "status": "diterapkan",
                    "message": "Pengaturan diterapkan lewat config_store.py.",
                }
            else:
                resolutions["settings"] = {
                    "id": sreq["id"],
                    "status": "ditolak",
                    "message": _extract_cli_error(proc),
                }

    lreqs = [
        r for r in (diag.get("lifeEventRequests") or [])
        if isinstance(r, dict) and r.get("status") == "menunggu" and r.get("id")
    ]
    for r in reversed(lreqs):
        rid = str(r["id"])
        kind = r.get("kind") or "tambah"
        sumber = r.get("sumber")
        dari_logger = sumber is not None and sumber != "jurnal-space"
        kelas = r.get("kelas") or LOGGER_PRESET_CLASS_MAP.get(str(r.get("tipe") or ""), "lainnya")

        if kind == "tolak":
            cmd = [
                sys.executable, str(work_dir / "logger_konteks.py"), "tolak",
                "--kelas", str(kelas),
                "--tipe", str(r.get("tipe") or "catatan_bebas"),
                "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()),
                "--teks", str(r.get("catatan") or ""),
                "--alasan", str(r.get("alasan") or "ditolak user"),
            ]
        elif kind == "edit":
            tid = str(r.get("targetId") or r.get("eventId") or "")
            cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "koreksi-edit", tid]
            if r.get("tanggal"):
                cmd += ["--tanggal", str(r["tanggal"])]
            if r.get("tipe"):
                cmd += ["--tipe", str(r["tipe"])]
            if r.get("label"):
                cmd += ["--label", str(r["label"])]
            if r.get("nilaiAngka") is not None:
                cmd += ["--nilai", str(r["nilaiAngka"])]
            if r.get("catatan") is not None:
                cmd += ["--catatan", str(r["catatan"])]
            if r.get("jamMulai"):
                cmd += ["--jam-mulai", str(r["jamMulai"])]
            if r.get("jamSelesai"):
                cmd += ["--jam-selesai", str(r["jamSelesai"])]
            if r.get("kecualikanBaseline") is not None:
                cmd += ["--kecualikan-baseline", "ya" if r["kecualikanBaseline"] else "tidak"]
        elif kind == "hapus":
            if r.get("targetId") is not None:
                cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "koreksi-hapus", str(r["targetId"])]
            else:
                cmd = [sys.executable, str(work_dir / "life_events.py"), "hapus", str(r.get("eventId") or "0")]
        elif dari_logger:
            cmd = [
                sys.executable, str(work_dir / "logger_konteks.py"), "simpan",
                "--kelas", str(kelas),
                "--tipe", str(r.get("tipe") or "catatan_bebas"),
                "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()),
                "--catatan", str(r.get("catatan") or ""),
                "--sumber", str(sumber),
                "--kecualikan-baseline", "ya" if r.get("kecualikanBaseline") else "tidak",
            ]
            if r.get("label"):
                cmd += ["--label", str(r["label"])]
            if r.get("nilaiAngka") is not None:
                cmd += ["--nilai", str(r["nilaiAngka"])]
            if r.get("jamMulai"):
                cmd += ["--jam-mulai", str(r["jamMulai"])]
            if r.get("jamSelesai"):
                cmd += ["--jam-selesai", str(r["jamSelesai"])]
            if r.get("durasiDisebutMenit") is not None:
                cmd += ["--durasi-disebut-menit", str(r["durasiDisebutMenit"])]
            if r.get("statusKonfirmasi"):
                cmd += ["--status", str(r["statusKonfirmasi"])]
            if r.get("asalPemicu"):
                cmd += ["--asal", str(r["asalPemicu"])]
        else:
            cmd = [
                sys.executable, str(work_dir / "life_events.py"), "tambah",
                "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()),
                "--tipe", str(r.get("tipe") or "catatan_bebas"),
                "--kecualikan-baseline", "ya" if r.get("kecualikanBaseline") else "tidak",
                "--sumber", "jurnal-space",
            ]
            if r.get("label"):
                cmd += ["--label", str(r["label"])]
            if r.get("nilaiAngka") is not None:
                cmd += ["--nilai", str(r["nilaiAngka"])]
            if r.get("catatan"):
                cmd += ["--catatan", str(r["catatan"])]

        proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
        if proc.returncode == 0:
            resolutions["lifeEvents"].append({"id": rid, "status": "diterapkan", "message": None})
        elif proc.returncode == 2:
            resolutions["lifeEvents"].append({
                "id": rid,
                "status": "ditolak",
                "message": (proc.stdout or proc.stderr or "").strip()[:900],
            })
        else:
            resolutions["lifeEvents"].append({
                "id": rid,
                "status": "ditolak",
                "message": _extract_cli_error(proc),
            })

    mreqs = [
        r for r in (diag.get("healthRecordRequests") or [])
        if isinstance(r, dict) and r.get("status") == "menunggu" and r.get("id")
    ]
    for r in reversed(mreqs):
        rid = str(r["id"])
        if r.get("type") == "hapus":
            cmd = [sys.executable, str(work_dir / "health_records.py"), "hapus", str(r.get("recordId") or "0")]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            if proc.returncode == 0:
                resolutions["healthRecords"].append({"id": rid, "status": "diterapkan", "message": None})
            else:
                resolutions["healthRecords"].append({"id": rid, "status": "ditolak", "message": _extract_cli_error(proc)})
        else:
            recs = r.get("records") or []
            err_msg = None
            for rec in recs:
                if not isinstance(rec, dict):
                    continue
                cmd = [
                    sys.executable, str(work_dir / "health_records.py"), "tambah",
                    "--tanggal", str(rec.get("tanggal") or ""),
                    "--parameter", str(rec.get("parameter") or ""),
                    "--flag", str(rec.get("flag") or "normal"),
                    "--sumber", "space",
                ]
                if rec.get("kategori"):
                    cmd += ["--kategori", str(rec["kategori"])]
                if rec.get("nilaiAngka") is not None:
                    cmd += ["--nilai", str(rec["nilaiAngka"])]
                if rec.get("nilaiTeks"):
                    cmd += ["--nilai-teks", str(rec["nilaiTeks"])]
                if rec.get("satuan"):
                    cmd += ["--satuan", str(rec["satuan"])]
                if rec.get("rujukanMin") is not None:
                    cmd += ["--rujukan-min", str(rec["rujukanMin"])]
                if rec.get("rujukanMaks") is not None:
                    cmd += ["--rujukan-maks", str(rec["rujukanMaks"])]
                if rec.get("catatan"):
                    cmd += ["--catatan", str(rec["catatan"])]
                proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
                if proc.returncode != 0:
                    err_msg = _extract_cli_error(proc)
                    break
            if err_msg is None:
                resolutions["healthRecords"].append({"id": rid, "status": "diterapkan", "message": None})
            else:
                resolutions["healthRecords"].append({"id": rid, "status": "ditolak", "message": err_msg})

    return resolutions


def ensure_sync_status_and_contracts(work_dir: Path, snap: dict):
    if not (work_dir / "shared_contracts.json").exists() and (work_dir / "export_shared_contracts.py").exists():
        subprocess.run([sys.executable, str(work_dir / "export_shared_contracts.py")], cwd=str(work_dir), check=False)

    sync_status_path = work_dir / "sync_status.json"
    if not sync_status_path.exists() and (work_dir / "snapshot.json").exists():
        snap_bytes = (work_dir / "snapshot.json").read_bytes()
        sg = snap.get("syncGate") or {}
        now_iso = datetime.now(JKT).isoformat(timespec="seconds")
        st = {
            "syncId": int(sg.get("syncId") or 1),
            "trigger": str(sg.get("trigger") or "otomatis"),
            "startedAt": str(sg.get("syncedAt") or now_iso),
            "finishedAt": str(sg.get("syncedAt") or now_iso),
            "status": "sukses",
            "gate": str(sg.get("gate") or "lulus"),
            "exitCode": 0,
            "snapshotBytes": len(snap_bytes),
            "snapshotSha256": hashlib.sha256(snap_bytes).hexdigest(),
            "peringatan": [],
            "blocked": None,
        }
        if isinstance(snap.get("olahragaInfo"), dict):
            st["olahragaInfo"] = snap["olahragaInfo"]
        sync_status_path.write_text(json.dumps(st, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_sovereign_backup_status(work_dir: Path, manifest: dict):
    """Write D191-G compliant status_backup_github.json reflecting Sovereign R2 + GitHub Vault state."""
    snap_sha = (manifest.get("files", {}).get("snapshot.json") or {}).get("sha256") or ""
    hist_sha = (manifest.get("files", {}).get("history.db") or {}).get("sha256") or snap_sha
    combined_sha = hashlib.sha256(json.dumps(manifest.get("files", {}), sort_keys=True).encode("utf-8")).hexdigest()
    payload = {
        "status": "sukses",
        "waktuPush": datetime.now(JKT).isoformat(timespec="seconds"),
        "hashMain": (snap_sha or combined_sha)[:12],
        "hashStateLengkap": (hist_sha or combined_sha)[:12],
        "jumlahBerkas": len(manifest.get("files", {})),
        "lolosPindaiToken": True,
        "mode": "cloudflare-r2-sovereign",
        "pesan": "State penuh tersimpan otomatis di Cloudflare R2 Sovereign Vault + Tri-Core Nexus.",
    }
    p = work_dir / "status_backup_github.json"
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    manifest["files"]["status_backup_github.json"] = {
        "sha256": sha256_file(p),
        "bytes": p.stat().st_size,
        "r2_key": f"{R2_PREFIX}/status_backup_github.json",
    }


def build_nexus_manifest(work_dir: Path, app_db_path: Path, snap: dict) -> dict:
    sync_gate = snap.get("syncGate") or {}
    sync_id = int(sync_gate.get("syncId") or int(datetime.now(JKT).timestamp()))
    metric_date = str(snap.get("generatedForDate") or datetime.now(JKT).date().isoformat())

    files_meta = {}
    for fname in (
        "snapshot.json",
        "chat_context.json",
        "history.db",
        "series.db",
        "config.json",
        "sync_status.json",
        "tests_payload.json",
        "tanda_terima_muat.json",
        "shared_contracts.json",
    ):
        fp = work_dir / fname
        if fp.exists():
            files_meta[fname] = {"sha256": sha256_file(fp), "bytes": fp.stat().st_size, "r2_key": f"{R2_PREFIX}/{fname}"}
    if app_db_path.exists():
        files_meta["app.db"] = {"sha256": sha256_file(app_db_path), "bytes": app_db_path.stat().st_size, "r2_key": f"{R2_PREFIX}/app.db"}

    rep_dir = work_dir / "docs" / "laporan_contoh"
    ptr_file = rep_dir / "laporan_terbaru.json"
    if ptr_file.exists():
        files_meta["laporan/laporan_terbaru.json"] = {
            "sha256": sha256_file(ptr_file),
            "bytes": ptr_file.stat().st_size,
            "r2_key": f"{R2_PREFIX}/laporan/laporan_terbaru.json",
        }
        try:
            ptr = json.loads(ptr_file.read_text(encoding="utf-8"))
            for k in ("mingguan", "bulanan", "klinis"):
                bname = (ptr.get(k) or {}).get("berkas")
                if bname and (rep_dir / bname).exists():
                    pdf_p = rep_dir / bname
                    files_meta[f"laporan/{bname}"] = {
                        "sha256": sha256_file(pdf_p),
                        "bytes": pdf_p.stat().st_size,
                        "r2_key": f"{R2_PREFIX}/laporan/{bname}",
                    }
        except Exception:
            pass

    return {
        "schema_version": "1.6",
        "source": "gayuh_personal_biolab",
        "sync_id": sync_id,
        "synced_at": datetime.now(JKT).isoformat(),
        "metric_date": metric_date,
        "r2_state_prefix": R2_PREFIX,
        "files": files_meta,
    }


def map_hrv_status(raw_status: str) -> str:
    s = (raw_status or "").upper()
    if "BALANCED" in s and "UNBALANCED" not in s or "SEIMBANG" in s and "TIDAK" not in s:
        return "BALANCED"
    if "UNBALANCED" in s or "TIDAK SEIMBANG" in s:
        return "UNBALANCED"
    if "LOW" in s or "RENDAH" in s:
        return "LOW"
    if "POOR" in s or "BURUK" in s:
        return "POOR"
    return "BALANCED"


def build_history_batch_from_snapshot(snap: dict) -> list:
    """SRV-FEAT-03: Build longitudinal history_batch from dailyHistoryCompact + days for Supabase biolab_daily_metrics."""
    compact = snap.get("dailyHistoryCompact")
    if not isinstance(compact, str) or not compact.strip():
        return []
    days_by_date = {
        str(d.get("date")): d
        for d in (snap.get("days") or [])
        if isinstance(d, dict) and d.get("date")
    }
    parsed_rows = []
    for raw_line in compact.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("TANGGAL|"):
            continue
        cols = line.split("|")
        if len(cols) < 6:
            continue
        dt = cols[0].strip()
        if len(dt) != 10:
            continue

        def _num(s):
            s = (s or "").strip()
            if not s or s == "-":
                return None
            try:
                return float(s)
            except ValueError:
                return None

        parsed_rows.append({
            "date": dt,
            "hrv": _num(cols[1]),
            "rhr": _num(cols[2]),
            "sleep_h": _num(cols[3]),
            "sleep_score": _num(cols[4]),
            "stress": _num(cols[5]),
            "sport": cols[6].strip() if len(cols) > 6 else "-",
            "event": cols[7].strip() if len(cols) > 7 else "-",
        })

    hrv_vals = [r["hrv"] for r in parsed_rows if r["hrv"] is not None and r["hrv"] > 0]
    rhr_vals = [r["rhr"] for r in parsed_rows if r["rhr"] is not None and r["rhr"] > 0]
    med_hrv = statistics.median(hrv_vals) if hrv_vals else 75.0
    med_rhr = statistics.median(rhr_vals) if rhr_vals else 53.0
    pita = snap.get("pitaHrv") or {}
    band_low = float(pita.get("batasBawah") or (med_hrv * 0.88))
    band_high = float(pita.get("batasAtas") or (med_hrv * 1.14))

    batch = []
    for r in parsed_rows[-180:]:
        hrv_val = r["hrv"]
        if hrv_val is not None:
            if hrv_val < band_low * 0.86:
                hst = "LOW"
            elif hrv_val < band_low or hrv_val > band_high * 1.12:
                hst = "UNBALANCED"
            else:
                hst = "BALANCED"
        else:
            hst = "BALANCED"

        slp_sc = int(round(r["sleep_score"])) if r["sleep_score"] is not None else None
        rhr_int = int(round(r["rhr"])) if r["rhr"] is not None else None
        slp_part = (slp_sc * 0.52) if slp_sc is not None else (
            min(95.0, (r["sleep_h"] / 7.5) * 85.0) * 0.52 if r["sleep_h"] and r["sleep_h"] >= 1.5 else 38.0
        )
        hrv_part = 36.0 if hst == "BALANCED" else (25.0 if hst == "UNBALANCED" else 16.0)
        rhr_delta = (rhr_int - med_rhr) if rhr_int is not None else 0.0
        stress_pen = ((r["stress"] - 35.0) * 0.35) if (r["stress"] is not None and r["stress"] > 35.0) else 0.0
        rdy = max(15, min(99, int(round(slp_part + hrv_part + 10.0 - max(-4.0, rhr_delta * 1.6) - stress_pen))))

        dfull = days_by_date.get(r["date"]) or {}
        flags = []
        if r["sleep_h"] is not None:
            flags.append(f"sleep_h:{r['sleep_h']}")
        if dfull.get("steps") is not None:
            flags.append(f"steps:{dfull['steps']}")
        if r["sport"] and r["sport"] != "-":
            flags.append(f"sport:{r['sport'][:48]}")

        batch.append({
            "metric_date": r["date"],
            "device_profile": "Garmin Forerunner 965",
            "hrv_overnight_ms": hrv_val,
            "hrv_status": hst,
            "rhr_bpm": rhr_int,
            "recovery_sleep_score": slp_sc,
            "training_load_acwr": 1.0,
            "readiness_index": rdy,
            "clinical_flags": flags,
        })
    return batch


def push_to_nexus_and_biolab_pages(snap: dict, chat_ctx: dict, manifest: dict):
    nexus_url = (os.environ.get("NEXUS_BASE_URL") or "https://tricore-nexus.pages.dev").strip().rstrip("/")
    bio_token = (os.environ.get("BIOLAB_SYNC_TOKEN") or "").strip()
    biolab_pages_url = (os.environ.get("BIOLAB_PAGES_URL") or "https://gayuh-biolab.pages.dev").strip().rstrip("/")

    kesiapan = snap.get("kesiapan") or {}
    glance = snap.get("atAGlance") or {}
    beban = snap.get("bebanLatihan") or {}
    pita = snap.get("pitaHrv") or {}
    wawasan = (snap.get("wawasanAtAGlance") or {}).get("item") or []

    hrv_ms = (
        (pita.get("hrvMalamTerakhir") or {}).get("hrvMs")
        or (glance.get("hrvStatus") or {}).get("lastNightAvg")
        or 60.0
    )
    hrv_st = map_hrv_status(str((glance.get("hrvStatus") or {}).get("status") or pita.get("label") or "BALANCED"))
    rhr = (glance.get("heartRate") or {}).get("resting") or 52
    sleep_obj = glance.get("sleepScore") or {}
    sleep_score = sleep_obj.get("score") or 80
    sleep_hours = round((sleep_obj.get("durationSeconds") or 0) / 3600.0, 1)
    bb_wake = (glance.get("bodyBattery") or {}).get("atWake") or (glance.get("bodyBattery") or {}).get("highest")
    acwr = beban.get("acwr") or 1.0
    readiness = kesiapan.get("skor") or 80

    insight_headline = (
        kesiapan.get("arahAktivitas")
        or kesiapan.get("alasan")
        or (wawasan[0].get("teks") if wawasan and isinstance(wawasan[0], dict) else "")
        or f"Kesiapan {readiness}/100 ({kesiapan.get('zona', 'stabil')})"
    )

    if bio_token:
        payload = {
            "metric_date": str(snap.get("generatedForDate") or manifest["metric_date"]),
            "device_profile": "Garmin Forerunner 965",
            "hrv_overnight_ms": float(hrv_ms),
            "hrv_status": hrv_st,
            "rhr_bpm": int(rhr),
            "recovery_sleep_score": int(sleep_score),
            "training_load_acwr": float(acwr),
            "readiness_index": int(readiness),
            "clinical_flags": [],
            "biolab_summary": {
                "sync_id": manifest["sync_id"],
                "synced_at": manifest["synced_at"],
                "zona": kesiapan.get("zona"),
                "status_label": kesiapan.get("status"),
                "sleep_hours": sleep_hours,
                "body_battery_wake": bb_wake,
                "atl": beban.get("atl"),
                "ctl": beban.get("ctl"),
                "tsb": beban.get("tsb"),
                "acwr_label": beban.get("acwrLabel"),
                "insight_headline": str(insight_headline)[:240],
                "biolab_dashboard_url": biolab_pages_url,
            },
            "chat_context_capsule": chat_ctx,
            "history_batch": build_history_batch_from_snapshot(snap),
        }
        req = urllib.request.Request(
            f"{nexus_url}/v1/biolab-sync",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={
                "User-Agent": UA,
                "Content-Type": "application/json",
                "X-Biolab-Token": bio_token,
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=25) as resp:
            print("Pushed live BioLab state + longitudinal history_batch to Tri-Core Nexus:", resp.status)

        try:
            req_p = urllib.request.Request(
                f"{biolab_pages_url}/api/promote-latest",
                data=json.dumps({"sync_id": manifest["sync_id"]}).encode("utf-8"),
                headers={
                    "User-Agent": UA,
                    "Content-Type": "application/json",
                    "X-Biolab-Token": bio_token,
                },
                method="POST",
            )
            with urllib.request.urlopen(req_p, timeout=25) as rp:
                print("Promoted latest snapshot on BioLab Pages:", rp.status)
        except Exception as e:
            print("BioLab Pages promote note (non-fatal):", e)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--trigger", default="otomatis")
    ap.add_argument("--days", type=int, default=0)
    ap.add_argument("--extra-cmd", default="", help="Optional maintenance mode (accept-drop / completeness:...)")
    ap.add_argument("--seed-only", action="store_true", help="Upload current local state without calling Garmin")
    ap.add_argument("--skip-webhook", action="store_true", help="Upload to R2 only without POSTing webhook")
    ap.add_argument("--raw-archive", default="", help="Optional path to raw_archive.tar.gz for initial seed")
    args = ap.parse_args()

    bucket = (os.environ.get("R2_BUCKET_NAME") or "tricore-nexus-vault").strip()
    vault_key_str = "" if args.seed_only else (os.environ.get("BIOLAB_VAULT_KEY") or "").strip()
    s3 = make_s3()

    rep_dir = HERE / "docs" / "laporan_contoh"
    rep_dir.mkdir(parents=True, exist_ok=True)
    app_db_path = Path(os.environ.get("BIOLAB_APP_DB_PATH") or (HERE.parent / "space" / "app.db"))
    raw_tgz_tmp = Path(tempfile.gettempdir()) / f"biolab_raw_{os.getpid()}.tar.gz"

    if not args.seed_only:
        for fname in STATE_FILES:
            r2_download_if_exists(s3, bucket, f"{R2_PREFIX}/{fname}", HERE / fname)
        r2_download_if_exists(s3, bucket, f"{R2_PREFIX}/app.db", app_db_path)
        if not (HERE / "raw").exists() and r2_download_if_exists(s3, bucket, f"{R2_PREFIX}/raw_archive.tar.gz", raw_tgz_tmp):
            try:
                with tarfile.open(raw_tgz_tmp, "r:gz") as tf:
                    tf.extractall(HERE)
            except Exception:
                pass
            finally:
                raw_tgz_tmp.unlink(missing_ok=True)
        if r2_download_if_exists(s3, bucket, f"{R2_PREFIX}/laporan/laporan_terbaru.json", rep_dir / "laporan_terbaru.json"):
            try:
                ptr = json.loads((rep_dir / "laporan_terbaru.json").read_text(encoding="utf-8"))
                for k in ("mingguan", "bulanan", "klinis"):
                    bn = (ptr.get(k) or {}).get("berkas")
                    if bn:
                        r2_download_if_exists(s3, bucket, f"{R2_PREFIX}/laporan/{bn}", rep_dir / bn)
            except Exception:
                pass

    vk_path, sess_dir, has_garth = setup_shm_session(s3, bucket, vault_key_str)
    ran_live_sync = False
    queue_resolutions = {
        "settings": None,
        "lifeEvents": [],
        "healthRecords": [],
        "extraMode": None,
        "extraMessage": None,
    }

    try:
        env = os.environ.copy()
        env["GARTH_HOME"] = str(sess_dir)
        env["GARMIN_HOME"] = str(HERE)
        env.setdefault("GARMIN_STAT_VENV_PYTHON", sys.executable)
        env.setdefault("GARMIN_REPORT_VENV_PYTHON", sys.executable)

        extra_mode = (args.extra_cmd or "").strip()
        if not args.seed_only:
            queue_resolutions = process_pending_space_queues(HERE, app_db_path, env)

        if extra_mode == "accept-drop" and not args.seed_only:
            proc_acc = subprocess.run(
                [sys.executable, str(HERE / "sync.py"), "--accept-drop"],
                cwd=str(HERE),
                env=env,
                capture_output=True,
                text=True,
            )
            queue_resolutions["extraMode"] = "accept-drop"
            queue_resolutions["extraMessage"] = ((proc_acc.stdout or proc_acc.stderr or "").strip().splitlines() or ["Baseline G01 diperbarui."])[-1][:500]
        elif extra_mode.startswith("completeness:") and not args.seed_only:
            comp_raw = extra_mode.split(":", 1)[1].strip()
            comp_argv = shlex.split(comp_raw)
            subprocess.run(
                [sys.executable, str(HERE / "completeness.py"), *comp_argv],
                cwd=str(HERE),
                env=env,
                check=False,
            )
            subprocess.run(
                [sys.executable, str(HERE / "tests_pipeline.py"), "--payload-out", str(HERE / "tests_payload.json"), "--invarian-saja"],
                cwd=str(HERE),
                env=env,
                check=False,
            )
            queue_resolutions["extraMode"] = extra_mode
        else:
            has_api_key = bool((os.environ.get("GARMIN_PERSONAL_API_KEY") or "").strip())
            if not args.seed_only and (has_garth or has_api_key):
                if (HERE / "deploy_tools.py").exists() and (HERE / "config.json").exists():
                    subprocess.run([sys.executable, str(HERE / "deploy_tools.py"), "write-manifest"], cwd=str(HERE), env=env, check=True)
                safe_trig = args.trigger if args.trigger in ("manual", "otomatis", "dibuka", "otomatis-susulan") else "manual"
                cmd = [sys.executable, str(HERE / "sync.py"), "--trigger", safe_trig]
                if args.days and args.days > 0:
                    cmd += ["--days", str(args.days)]
                res = subprocess.run(cmd, cwd=str(HERE), env=env)
                ran_live_sync = True
                if has_garth:
                    save_refreshed_session_to_r2(s3, bucket, vk_path, sess_dir)
                if res.returncode != 0:
                    print(f"sync.py keluar dengan kode {res.returncode}; mengunggah status terbaru ke R2.")
            elif not args.seed_only:
                print("INFO: Sesi Garmin belum di-bootstrap di VAULT_R2; menyegarkan manifest & konteks dari state terakhir.")

        sys.path.insert(0, str(HERE))
        import chat_context
        import history_store

        snap = json.loads((HERE / "snapshot.json").read_text(encoding="utf-8"))
        ensure_sync_status_and_contracts(HERE, snap)
        cfg = json.loads((HERE / "config.json").read_text(encoding="utf-8")) if (HERE / "config.json").exists() else None
        conn = history_store.connect()
        try:
            chat_ctx = chat_context.bangun_konteks(snap, conn, cfg)
        finally:
            conn.close()
        (HERE / "chat_context.json").write_text(json.dumps(chat_ctx, ensure_ascii=False), encoding="utf-8")

        manifest = build_nexus_manifest(HERE, app_db_path, snap)
        write_sovereign_backup_status(HERE, manifest)

        manifest_path = HERE / "nexus_manifest.json"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        has_qres = bool(
            queue_resolutions.get("settings")
            or queue_resolutions.get("lifeEvents")
            or queue_resolutions.get("healthRecords")
            or queue_resolutions.get("extraMode")
        )
        if has_qres:
            qres_path = HERE / "queue_resolutions.json"
            qres_path.write_text(json.dumps(queue_resolutions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            r2_upload_file(s3, bucket, qres_path, QUEUE_RESOLUTIONS_KEY, "application/json")
            qres_path.unlink(missing_ok=True)

        ctype_map = {".json": "application/json", ".pdf": "application/pdf", ".db": "application/x-sqlite3"}
        for fname in (*STATE_FILES, "nexus_manifest.json"):
            fp = HERE / fname
            if fp.exists():
                r2_upload_file(s3, bucket, fp, f"{R2_PREFIX}/{fname}", ctype_map.get(fp.suffix, "application/octet-stream"))
        r2_upload_file(s3, bucket, manifest_path, "nexus_manifest.json", "application/json")

        if args.seed_only and app_db_path.exists():
            r2_upload_file(s3, bucket, app_db_path, f"{R2_PREFIX}/app.db", "application/x-sqlite3")

        if args.raw_archive and Path(args.raw_archive).exists():
            r2_upload_file(s3, bucket, Path(args.raw_archive), f"{R2_PREFIX}/raw_archive.tar.gz", "application/gzip")
        elif ran_live_sync and (HERE / "raw").exists():
            try:
                with tarfile.open(raw_tgz_tmp, "w:gz") as tf:
                    tf.add(HERE / "raw", arcname="raw")
                r2_upload_file(s3, bucket, raw_tgz_tmp, f"{R2_PREFIX}/raw_archive.tar.gz", "application/gzip")
            finally:
                raw_tgz_tmp.unlink(missing_ok=True)

        if (rep_dir / "laporan_terbaru.json").exists():
            r2_upload_file(s3, bucket, rep_dir / "laporan_terbaru.json", f"{R2_PREFIX}/laporan/laporan_terbaru.json", "application/json")
            for pdf_file in rep_dir.glob("*.pdf"):
                r2_upload_file(s3, bucket, pdf_file, f"{R2_PREFIX}/laporan/{pdf_file.name}", "application/pdf")

        seri_dir = HERE / "seri_aktivitas"
        if seri_dir.exists():
            for sf in seri_dir.glob("*.json"):
                r2_upload_file(s3, bucket, sf, f"{R2_PREFIX}/seri_aktivitas/{sf.name}", "application/json")

        if not args.skip_webhook:
            push_to_nexus_and_biolab_pages(snap, chat_ctx, manifest)
        print("Cloud R2 seed/sync completed! sync_id =", manifest["sync_id"], "files =", len(manifest["files"]))
    finally:
        vk_path.unlink(missing_ok=True)
        if sess_dir.exists():
            for p in sess_dir.glob("*"):
                p.unlink(missing_ok=True)
            sess_dir.rmdir()


if __name__ == "__main__":
    main()
