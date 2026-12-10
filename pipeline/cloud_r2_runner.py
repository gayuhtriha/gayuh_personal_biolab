#!/usr/bin/env python3
"""cloud_r2_runner.py — Orkestrator GitHub Actions untuk Gayuh BioLab + Tri-Core Nexus v1.8.2 (< 600 baris, R-DEV-02).

Menyatukan seluruh data asli/mentah Garmin (raw/ + history.db + series.db + endpoint performa FR965 DI OAuth2)
dan seluruh 29 modul perhitungan ilmiah BioLab langsung ke VAULT_R2 dan memori terklasifikasi TriCore Nexus.
"""
import argparse
import json
import os
import shlex
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

import boto3
from botocore.config import Config

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from cloud_r2_queue_helpers import (  # noqa: E402
    R2_PREFIX,
    STATE_FILES,
    UA,
    build_nexus_manifest,
    ensure_sync_status_and_contracts,
    process_pending_space_queues,
    push_to_nexus_and_biolab_pages,
    write_sovereign_backup_status,
)

R2_SESSION_KEY = "biolab/secrets/garth_session_r2.tar.gz.enc"
QUEUE_RESOLUTIONS_KEY = f"{R2_PREFIX}/queue_resolutions.json"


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
    s3.upload_file(str(src), bucket, r2_key, ExtraArgs={"ContentType": content_type})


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
    if r2_download_if_exists(s3, bucket, R2_SESSION_KEY, enc_path) and enc_path.stat().st_size > 16:
        subprocess.run(
            ["openssl", "enc", "-d", "-aes-256-cbc", "-salt", "-pbkdf2", "-in", str(enc_path), "-out", str(tgz_path), "-pass", f"file:{vk_path}"],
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
            ["openssl", "enc", "-aes-256-cbc", "-salt", "-pbkdf2", "-in", str(tgz_path), "-out", str(enc_path), "-pass", f"file:{vk_path}"],
            check=True,
        )
        r2_upload_file(s3, bucket, enc_path, R2_SESSION_KEY, "application/octet-stream")
    finally:
        tgz_path.unlink(missing_ok=True)
        enc_path.unlink(missing_ok=True)


def enrich_snapshot_from_backfilled_db(snap: dict, conn, cfg: dict | None) -> bool:
    """Pastikan snapshot.json selalu mewarisi hasil backfill jam tidur WIB, SRI sirkadian, pelatihTidur, dan hrMalam."""
    changed = False
    by_dt = {
        r["date"]: r
        for r in conn.execute(
            "SELECT date, sleep_start_local, sleep_end_local, sleep_deep_seconds, sleep_light_seconds, "
            "sleep_rem_seconds, sleep_awake_seconds, sleep_avg_spo2, sleep_avg_hr, respirasi_tidur FROM daily"
        )
    }
    for d in snap.get("days") or []:
        if not isinstance(d, dict):
            continue
        r = by_dt.get(d.get("date"))
        if not r:
            continue
        for ck, sk in (
            ("sleepStartLocal", "sleep_start_local"),
            ("sleepEndLocal", "sleep_end_local"),
            ("sleepDeepSeconds", "sleep_deep_seconds"),
            ("sleepLightSeconds", "sleep_light_seconds"),
            ("sleepRemSeconds", "sleep_rem_seconds"),
            ("sleepAwakeSeconds", "sleep_awake_seconds"),
            ("sleepAvgSpO2", "sleep_avg_spo2"),
            ("sleepAvgHeartRate", "sleep_avg_hr"),
            ("respirasiTidur", "respirasi_tidur"),
        ):
            if not d.get(ck) and r[sk] is not None:
                d[ck] = r[sk]
                changed = True

    target_dt = snap.get("generatedForDate")
    if (snap.get("keteraturanSirkadian") or {}).get("status") != "aktif":
        try:
            from plugins import sirkadian_sri
            res_sri = sirkadian_sri.compute_block(conn, cfg, target_dt)
            if res_sri:
                snap["keteraturanSirkadian"] = res_sri
                changed = True
        except Exception:
            pass
    if cfg and not ((snap.get("pelatihTidur") or {}).get("konsistensi") or {}).get("skor"):
        try:
            import pelatih_tidur
            res_pt = pelatih_tidur.compute_block(conn, cfg, target_dt)
            if res_pt:
                snap["pelatihTidur"] = res_pt
                changed = True
        except Exception:
            pass
    if not ((snap.get("hrMalam") or {}).get("malamTarget")):
        try:
            import hr_malam
            res_hm = hr_malam.compute_block(conn, cfg, target_dt)
            if res_hm:
                snap["hrMalam"] = res_hm
                changed = True
        except Exception:
            pass
    return changed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--trigger", default="otomatis")
    ap.add_argument("--days", type=int, default=0)
    ap.add_argument("--extra-cmd", default="", help="Optional maintenance mode")
    ap.add_argument("--seed-only", action="store_true")
    ap.add_argument("--skip-webhook", action="store_true")
    ap.add_argument("--raw-archive", default="")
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
    queue_resolutions = {"settings": None, "lifeEvents": [], "healthRecords": [], "extraMode": None, "extraMessage": None}

    try:
        env = os.environ.copy()
        env["GARTH_HOME"] = str(sess_dir)
        env["GARMIN_HOME"] = str(HERE)
        env.setdefault("GARMIN_STAT_VENV_PYTHON", sys.executable)
        env.setdefault("GARMIN_REPORT_VENV_PYTHON", sys.executable)

        if (HERE / "history.db").exists() and (HERE / "raw" / "index.jsonl").exists():
            try:
                import history_store as _hs_pre
                import respirasi_backfill as _rb_pre
                _c_pre = _hs_pre.connect()
                try:
                    print("Pre-sync raw sleep/respiration backfill:", _rb_pre.apply_respirasi(_c_pre, HERE / "raw"))
                finally:
                    _c_pre.close()
            except Exception as _e_pre:
                print("Pre-sync raw backfill note:", _e_pre)

        extra_mode = (args.extra_cmd or "").strip()
        if not args.seed_only:
            queue_resolutions = process_pending_space_queues(HERE, app_db_path, env)

        if extra_mode == "accept-drop" and not args.seed_only:
            proc_acc = subprocess.run([sys.executable, str(HERE / "sync.py"), "--accept-drop"], cwd=str(HERE), env=env, capture_output=True, text=True)
            queue_resolutions["extraMode"] = "accept-drop"
            queue_resolutions["extraMessage"] = ((proc_acc.stdout or proc_acc.stderr or "").strip().splitlines() or ["Baseline G01 diperbarui."])[-1][:500]
        elif extra_mode.startswith("completeness:") and not args.seed_only:
            comp_argv = shlex.split(extra_mode.split(":", 1)[1].strip())
            subprocess.run([sys.executable, str(HERE / "completeness.py"), *comp_argv], cwd=str(HERE), env=env, check=False)
            subprocess.run([sys.executable, str(HERE / "tests_pipeline.py"), "--payload-out", str(HERE / "tests_payload.json"), "--invarian-saja"], cwd=str(HERE), env=env, check=False)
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

        import chat_context
        import cloud_sleep_chronology
        import history_store

        snap = json.loads((HERE / "snapshot.json").read_text(encoding="utf-8"))
        cfg = json.loads((HERE / "config.json").read_text(encoding="utf-8")) if (HERE / "config.json").exists() else None
        raw_harvest = cloud_sleep_chronology.harvest_raw_garmin_archives(HERE / "raw" if (HERE / "raw").exists() else None)
        conn = history_store.connect()
        try:
            try:
                import series_store
                series_store.attach_series(conn, HERE / "history.db", read_only=True)
            except Exception:
                pass
            if enrich_snapshot_from_backfilled_db(snap, conn, cfg):
                (HERE / "snapshot.json").write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            ensure_sync_status_and_contracts(HERE, snap)
            chat_ctx = chat_context.bangun_konteks(snap, conn, cfg)
            sleep_chrono = cloud_sleep_chronology.build_sleep_chronology_payload(conn, snap, raw_harvest)
            sport_bio = cloud_sleep_chronology.build_sport_biomechanics_payload(conn, snap, raw_harvest)
            fr965_tel = cloud_sleep_chronology.collect_live_fr965_and_full_science(snap, raw_harvest, sess_dir if has_garth else None)
        finally:
            conn.close()

        (HERE / "chat_context.json").write_text(json.dumps(chat_ctx, ensure_ascii=False), encoding="utf-8")
        (HERE / "sleep_chronology.json").write_text(json.dumps(sleep_chrono, ensure_ascii=False), encoding="utf-8")
        (HERE / "sport_biomechanics.json").write_text(json.dumps(sport_bio, ensure_ascii=False), encoding="utf-8")
        (HERE / "garmin_fr965_telemetry.json").write_text(json.dumps(fr965_tel, ensure_ascii=False), encoding="utf-8")

        manifest = build_nexus_manifest(HERE, app_db_path, snap)
        write_sovereign_backup_status(HERE, manifest)
        manifest_path = HERE / "nexus_manifest.json"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        if any(queue_resolutions.get(k) for k in ("settings", "lifeEvents", "healthRecords", "extraMode")):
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
            push_to_nexus_and_biolab_pages(snap, chat_ctx, manifest, sleep_chrono)
        print("Cloud R2 full Garmin + BioLab 29-module sync completed! sync_id =", manifest["sync_id"], "files =", len(manifest["files"]))
    finally:
        vk_path.unlink(missing_ok=True)
        if sess_dir.exists():
            for p in sess_dir.glob("*"):
                p.unlink(missing_ok=True)
            sess_dir.rmdir()


if __name__ == "__main__":
    main()
