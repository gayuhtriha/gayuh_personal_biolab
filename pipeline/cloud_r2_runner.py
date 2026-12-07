#!/usr/bin/env python3
"""cloud_r2_runner.py — Orkestrator GitHub Actions untuk Gayuh BioLab + Tri-Core Nexus.

Menjalankan siklus sinkronisasi penuh secara stateless dan aman:
1. Menarik state kanonik (history.db, series.db, app.db, config.json, snapshot.json, PDF, raw_archive) dari VAULT_R2.
2. Memuat & mendekripsi sesi OAuth Garmin dari VAULT_R2 ke RAM (/dev/shm) memakai .vault_key.
3. Menjalankan sync.py utuh (R-DEV-01: 100% rumus Python tetap menjadi kebenaran tunggal).
4. Menyimpan kembali sesi OAuth yang sudah disegarkan (auto-refresh) secara terenkripsi ke VAULT_R2.
5. Membangkitkan chat_context.json + nexus_manifest.json (di akar VAULT_R2 dan biolab/state/),
   mengunggah seluruh state ke VAULT_R2, serta mendorong pembaruan kesiapan & insight langsung ke Tri-Core Nexus (/v1/biolab-sync).
"""
import argparse
import hashlib
import json
import os
import shutil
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

    backup_st_path = work_dir / "status_backup_github.json"
    if not backup_st_path.exists():
        backup_st_path.write_text(
            json.dumps(
                {
                    "ok": True,
                    "mode": "cloudflare-r2-sovereign",
                    "terakhirPada": datetime.now(JKT).isoformat(timespec="seconds"),
                    "catatan": "Sinkron langsung ke Cloudflare R2 + Tri-Core Nexus aktif.",
                },
                ensure_ascii=False,
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )


def build_nexus_manifest(work_dir: Path, app_db_path: Path, snap: dict) -> dict:
    sync_gate = snap.get("syncGate") or {}
    sync_id = int(sync_gate.get("syncId") or int(datetime.now(JKT).timestamp()))
    metric_date = str(snap.get("generatedForDate") or datetime.now(JKT).date().isoformat())

    files_meta = {}
    for fname in ("snapshot.json", "chat_context.json", "history.db", "series.db", "config.json", "sync_status.json", "tanda_terima_muat.json", "shared_contracts.json"):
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
        "schema_version": "1.0",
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
            print("Pushed live BioLab state + 100% context to Tri-Core Nexus:", resp.status)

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
    try:
        has_api_key = bool((os.environ.get("GARMIN_PERSONAL_API_KEY") or "").strip())
        if not args.seed_only and (has_garth or has_api_key):
            env = os.environ.copy()
            env["GARTH_HOME"] = str(sess_dir)
            env.setdefault("GARMIN_STAT_VENV_PYTHON", sys.executable)
            env.setdefault("GARMIN_REPORT_VENV_PYTHON", sys.executable)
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
        manifest_path = HERE / "nexus_manifest.json"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        ctype_map = {".json": "application/json", ".pdf": "application/pdf", ".db": "application/x-sqlite3"}
        for fname in (*STATE_FILES, "nexus_manifest.json"):
            fp = HERE / fname
            if fp.exists():
                r2_upload_file(s3, bucket, fp, f"{R2_PREFIX}/{fname}", ctype_map.get(fp.suffix, "application/octet-stream"))
        r2_upload_file(s3, bucket, manifest_path, "nexus_manifest.json", "application/json")

        if app_db_path.exists():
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
        shutil.rmtree(sess_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
