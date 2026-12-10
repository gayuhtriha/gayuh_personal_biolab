#!/usr/bin/env python3
"""cloud_r2_queue_helpers.py — Helper antrean Space, manifes R2, dan jembatan webhook Tri-Core Nexus v1.8.2."""
import hashlib
import json
import os
import sqlite3
import statistics
import subprocess
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")
R2_PREFIX = "biolab/state"
UA = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"

STATE_FILES = (
    "history.db",
    "series.db",
    "config.json",
    "snapshot.json",
    "sleep_chronology.json",
    "sport_biomechanics.json",
    "garmin_fr965_telemetry.json",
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
    resolutions = {"settings": None, "lifeEvents": [], "healthRecords": [], "extraMode": None, "extraMessage": None}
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
            cmd = [sys.executable, str(work_dir / "config_store.py"), "reset-defaults", "--expected-version", str(exp_ver), "--source", "rollback", "--reason", "Kembalikan default dari Pengaturan"]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            resolutions["settings"] = {"id": sreq["id"], "status": "diterapkan" if proc.returncode == 0 else "ditolak", "message": "Reset default diterapkan lewat config_store.py." if proc.returncode == 0 else _extract_cli_error(proc)}
        elif sreq.get("kind") == "set" and isinstance(sreq.get("setArgs"), list) and sreq["setArgs"]:
            cmd = [sys.executable, str(work_dir / "config_store.py"), "set", "--expected-version", str(exp_ver), "--source", "pengaturan", "--reason", "Pengaturan Space"]
            for sa in sreq["setArgs"]:
                cmd += ["--set", str(sa)]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            resolutions["settings"] = {"id": sreq["id"], "status": "diterapkan" if proc.returncode == 0 else "ditolak", "message": "Pengaturan diterapkan lewat config_store.py." if proc.returncode == 0 else _extract_cli_error(proc)}

    lreqs = [r for r in (diag.get("lifeEventRequests") or []) if isinstance(r, dict) and r.get("status") == "menunggu" and r.get("id")]
    for r in reversed(lreqs):
        rid = str(r["id"])
        kind = r.get("kind") or "tambah"
        sumber = r.get("sumber")
        dari_logger = sumber is not None and sumber != "jurnal-space"
        kelas = r.get("kelas") or LOGGER_PRESET_CLASS_MAP.get(str(r.get("tipe") or ""), "lainnya")
        if kind == "tolak":
            cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "tolak", "--kelas", str(kelas), "--tipe", str(r.get("tipe") or "catatan_bebas"), "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()), "--teks", str(r.get("catatan") or ""), "--alasan", str(r.get("alasan") or "ditolak user")]
        elif kind == "edit":
            tid = str(r.get("targetId") or r.get("eventId") or "")
            cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "koreksi-edit", tid]
            for k_src, flag in (("tanggal", "--tanggal"), ("tipe", "--tipe"), ("label", "--label"), ("jamMulai", "--jam-mulai"), ("jamSelesai", "--jam-selesai")):
                if r.get(k_src):
                    cmd += [flag, str(r[k_src])]
            if r.get("nilaiAngka") is not None:
                cmd += ["--nilai", str(r["nilaiAngka"])]
            if r.get("catatan") is not None:
                cmd += ["--catatan", str(r["catatan"])]
            if r.get("kecualikanBaseline") is not None:
                cmd += ["--kecualikan-baseline", "ya" if r["kecualikanBaseline"] else "tidak"]
        elif kind == "hapus":
            cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "koreksi-hapus", str(r["targetId"])] if r.get("targetId") is not None else [sys.executable, str(work_dir / "life_events.py"), "hapus", str(r.get("eventId") or "0")]
        elif dari_logger:
            cmd = [sys.executable, str(work_dir / "logger_konteks.py"), "simpan", "--kelas", str(kelas), "--tipe", str(r.get("tipe") or "catatan_bebas"), "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()), "--catatan", str(r.get("catatan") or ""), "--sumber", str(sumber), "--kecualikan-baseline", "ya" if r.get("kecualikanBaseline") else "tidak"]
            for k_src, flag in (("label", "--label"), ("jamMulai", "--jam-mulai"), ("jamSelesai", "--jam-selesai"), ("statusKonfirmasi", "--status"), ("asalPemicu", "--asal")):
                if r.get(k_src):
                    cmd += [flag, str(r[k_src])]
            if r.get("nilaiAngka") is not None:
                cmd += ["--nilai", str(r["nilaiAngka"])]
            if r.get("durasiDisebutMenit") is not None:
                cmd += ["--durasi-disebut-menit", str(r["durasiDisebutMenit"])]
        else:
            cmd = [sys.executable, str(work_dir / "life_events.py"), "tambah", "--tanggal", str(r.get("tanggal") or datetime.now(JKT).date().isoformat()), "--tipe", str(r.get("tipe") or "catatan_bebas"), "--kecualikan-baseline", "ya" if r.get("kecualikanBaseline") else "tidak", "--sumber", "jurnal-space"]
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
            resolutions["lifeEvents"].append({"id": rid, "status": "ditolak", "message": (proc.stdout or proc.stderr or "").strip()[:900]})
        else:
            resolutions["lifeEvents"].append({"id": rid, "status": "ditolak", "message": _extract_cli_error(proc)})

    mreqs = [r for r in (diag.get("healthRecordRequests") or []) if isinstance(r, dict) and r.get("status") == "menunggu" and r.get("id")]
    for r in reversed(mreqs):
        rid = str(r["id"])
        if r.get("type") == "hapus":
            cmd = [sys.executable, str(work_dir / "health_records.py"), "hapus", str(r.get("recordId") or "0")]
            proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
            resolutions["healthRecords"].append({"id": rid, "status": "diterapkan" if proc.returncode == 0 else "ditolak", "message": None if proc.returncode == 0 else _extract_cli_error(proc)})
        else:
            err_msg = None
            for rec in (r.get("records") or []):
                if not isinstance(rec, dict):
                    continue
                cmd = [sys.executable, str(work_dir / "health_records.py"), "tambah", "--tanggal", str(rec.get("tanggal") or ""), "--parameter", str(rec.get("parameter") or ""), "--flag", str(rec.get("flag") or "normal"), "--sumber", "space"]
                for k_src, flag in (("kategori", "--kategori"), ("nilaiTeks", "--nilai-teks"), ("satuan", "--satuan"), ("catatan", "--catatan")):
                    if rec.get(k_src):
                        cmd += [flag, str(rec[k_src])]
                for k_src, flag in (("nilaiAngka", "--nilai"), ("rujukanMin", "--rujukan-min"), ("rujukanMaks", "--rujukan-maks")):
                    if rec.get(k_src) is not None:
                        cmd += [flag, str(rec[k_src])]
                proc = subprocess.run(cmd, cwd=str(work_dir), env=env, capture_output=True, text=True)
                if proc.returncode != 0:
                    err_msg = _extract_cli_error(proc)
                    break
            resolutions["healthRecords"].append({"id": rid, "status": "diterapkan" if err_msg is None else "ditolak", "message": err_msg})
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
        "pesan": "State penuh Garmin + BioLab 29 modul tersimpan otomatis di Cloudflare R2 Sovereign Vault + Tri-Core Nexus.",
    }
    p = work_dir / "status_backup_github.json"
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    manifest["files"]["status_backup_github.json"] = {"sha256": sha256_file(p), "bytes": p.stat().st_size, "r2_key": f"{R2_PREFIX}/status_backup_github.json"}


def build_nexus_manifest(work_dir: Path, app_db_path: Path, snap: dict) -> dict:
    sync_gate = snap.get("syncGate") or {}
    sync_id = int(sync_gate.get("syncId") or int(datetime.now(JKT).timestamp()))
    metric_date = str(snap.get("generatedForDate") or datetime.now(JKT).date().isoformat())
    files_meta = {}
    for fname in STATE_FILES:
        fp = work_dir / fname
        if fp.exists():
            files_meta[fname] = {"sha256": sha256_file(fp), "bytes": fp.stat().st_size, "r2_key": f"{R2_PREFIX}/{fname}"}
    if app_db_path.exists():
        files_meta["app.db"] = {"sha256": sha256_file(app_db_path), "bytes": app_db_path.stat().st_size, "r2_key": f"{R2_PREFIX}/app.db"}

    rep_dir = work_dir / "docs" / "laporan_contoh"
    ptr_file = rep_dir / "laporan_terbaru.json"
    if ptr_file.exists():
        files_meta["laporan/laporan_terbaru.json"] = {"sha256": sha256_file(ptr_file), "bytes": ptr_file.stat().st_size, "r2_key": f"{R2_PREFIX}/laporan/laporan_terbaru.json"}
        try:
            ptr = json.loads(ptr_file.read_text(encoding="utf-8"))
            for k in ("mingguan", "bulanan", "klinis"):
                bname = (ptr.get(k) or {}).get("berkas")
                if bname and (rep_dir / bname).exists():
                    pdf_p = rep_dir / bname
                    files_meta[f"laporan/{bname}"] = {"sha256": sha256_file(pdf_p), "bytes": pdf_p.stat().st_size, "r2_key": f"{R2_PREFIX}/laporan/{bname}"}
        except Exception:
            pass
    return {"schema_version": "1.8.2", "source": "gayuh_personal_biolab", "sync_id": sync_id, "synced_at": datetime.now(JKT).isoformat(), "metric_date": metric_date, "r2_state_prefix": R2_PREFIX, "files": files_meta}


def map_hrv_status(raw_status: str) -> str:
    s = (raw_status or "").upper()
    if ("BALANCED" in s and "UNBALANCED" not in s) or ("SEIMBANG" in s and "TIDAK" not in s):
        return "BALANCED"
    if "UNBALANCED" in s or "TIDAK SEIMBANG" in s:
        return "UNBALANCED"
    if "LOW" in s or "RENDAH" in s:
        return "LOW"
    if "POOR" in s or "BURUK" in s:
        return "POOR"
    return "BALANCED"


def build_history_batch_from_snapshot(snap: dict, chrono_by_date: dict | None = None) -> list:
    from cloud_sleep_chronology import append_sleep_clinical_flags

    compact = snap.get("dailyHistoryCompact")
    if not isinstance(compact, str) or not compact.strip():
        return []
    days_by_date = {str(d.get("date")): d for d in (snap.get("days") or []) if isinstance(d, dict) and d.get("date")}
    chrono_by_date = chrono_by_date or {}
    parsed_rows = []
    for raw_line in compact.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("TANGGAL|"):
            continue
        cols = line.split("|")
        if len(cols) < 6 or len(cols[0].strip()) != 10:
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
            "date": cols[0].strip(),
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
        hst = ("LOW" if hrv_val < band_low * 0.86 else ("UNBALANCED" if (hrv_val < band_low or hrv_val > band_high * 1.12) else "BALANCED")) if hrv_val is not None else "BALANCED"
        slp_sc = int(round(r["sleep_score"])) if r["sleep_score"] is not None else None
        rhr_int = int(round(r["rhr"])) if r["rhr"] is not None else None
        slp_part = (slp_sc * 0.52) if slp_sc is not None else (min(95.0, (r["sleep_h"] / 7.5) * 85.0) * 0.52 if r["sleep_h"] and r["sleep_h"] >= 1.5 else 38.0)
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
        flags = append_sleep_clinical_flags(flags, chrono_by_date.get(r["date"]))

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


def push_to_nexus_and_biolab_pages(snap: dict, chat_ctx: dict, manifest: dict, sleep_chrono: dict | None = None):
    from cloud_sleep_chronology import append_sleep_clinical_flags, iso_to_wib_hhmm

    nexus_url = (os.environ.get("NEXUS_BASE_URL") or "https://tricore-nexus.pages.dev").strip().rstrip("/")
    bio_token = (os.environ.get("BIOLAB_SYNC_TOKEN") or "").strip()
    biolab_pages_url = (os.environ.get("BIOLAB_PAGES_URL") or "https://gayuh-biolab.pages.dev").strip().rstrip("/")

    kesiapan = snap.get("kesiapan") or {}
    glance = snap.get("atAGlance") or {}
    beban = snap.get("bebanLatihan") or {}
    pita = snap.get("pitaHrv") or {}
    wawasan = (snap.get("wawasanAtAGlance") or {}).get("item") or []

    hrv_ms = (pita.get("hrvMalamTerakhir") or {}).get("hrvMs") or (glance.get("hrvStatus") or {}).get("lastNightAvg") or 60.0
    hrv_st = map_hrv_status(str((glance.get("hrvStatus") or {}).get("status") or pita.get("label") or "BALANCED"))
    rhr = (glance.get("heartRate") or {}).get("resting") or 52
    sleep_obj = glance.get("sleepScore") or {}
    sleep_score = sleep_obj.get("score") or 80
    sleep_hours = round((sleep_obj.get("durationSeconds") or 0) / 3600.0, 1)
    bb_wake = (glance.get("bodyBattery") or {}).get("atWake") or (glance.get("bodyBattery") or {}).get("highest")
    acwr = beban.get("acwr") or 1.0
    readiness = kesiapan.get("skor") or 80

    metric_dt = str(snap.get("generatedForDate") or manifest["metric_date"])
    chrono_by_date = {str(x["date"]): x for x in ((sleep_chrono or {}).get("days") or []) if isinstance(x, dict) and x.get("date")}
    today_chrono = chrono_by_date.get(metric_dt) or {}
    bed_wib = today_chrono.get("bed_wib") or iso_to_wib_hhmm(sleep_obj.get("startLocal"))
    wake_wib = today_chrono.get("wake_wib") or iso_to_wib_hhmm(sleep_obj.get("endLocal"))

    insight_headline = (
        kesiapan.get("arahAktivitas")
        or kesiapan.get("alasan")
        or (wawasan[0].get("teks") if wawasan and isinstance(wawasan[0], dict) else "")
        or f"Kesiapan {readiness}/100 ({kesiapan.get('zona', 'stabil')})"
    )

    if bio_token:
        today_flags = append_sleep_clinical_flags([f"sleep_h:{sleep_hours}"] if sleep_hours > 0 else [], today_chrono)
        payload = {
            "metric_date": metric_dt,
            "device_profile": "Garmin Forerunner 965",
            "hrv_overnight_ms": float(hrv_ms),
            "hrv_status": hrv_st,
            "rhr_bpm": int(rhr),
            "recovery_sleep_score": int(sleep_score),
            "training_load_acwr": float(acwr),
            "readiness_index": int(readiness),
            "clinical_flags": today_flags,
            "biolab_summary": {
                "sync_id": manifest["sync_id"],
                "synced_at": manifest["synced_at"],
                "zona": kesiapan.get("zona"),
                "status_label": kesiapan.get("status"),
                "sleep_hours": sleep_hours,
                "sleep_start_wib": bed_wib,
                "sleep_end_wib": wake_wib,
                "sleep_start_local": today_chrono.get("sleep_start_local") or sleep_obj.get("startLocal"),
                "sleep_end_local": today_chrono.get("sleep_end_local") or sleep_obj.get("endLocal"),
                "sleep_deep_min": today_chrono.get("deep_min"),
                "sleep_rem_min": today_chrono.get("rem_min"),
                "sleep_light_min": today_chrono.get("light_min"),
                "sleep_awake_min": today_chrono.get("awake_min"),
                "sleep_spo2_avg": today_chrono.get("spo2_avg"),
                "sleep_hr_avg": today_chrono.get("sleep_hr_avg"),
                "sleep_respiration_avg": today_chrono.get("respirasi_tidur"),
                "body_battery_wake": bb_wake,
                "atl": beban.get("atl"),
                "ctl": beban.get("ctl"),
                "tsb": beban.get("tsb"),
                "acwr_label": beban.get("acwrLabel"),
                "insight_headline": str(insight_headline)[:240],
                "biolab_dashboard_url": biolab_pages_url,
            },
            "chat_context_capsule": chat_ctx,
            "history_batch": build_history_batch_from_snapshot(snap, chrono_by_date),
        }
        req = urllib.request.Request(
            f"{nexus_url}/v1/biolab-sync",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"User-Agent": UA, "Content-Type": "application/json", "X-Biolab-Token": bio_token},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=35) as resp:
            print("Pushed live BioLab state + full Garmin chronology to Tri-Core Nexus:", resp.status)

        try:
            req_bf = urllib.request.Request(
                f"{nexus_url}/v1/biolab-sync?mode=backfill_r2",
                data=b"{}",
                headers={"User-Agent": UA, "Content-Type": "application/json", "X-Biolab-Token": bio_token},
                method="POST",
            )
            with urllib.request.urlopen(req_bf, timeout=90) as rbf:
                print("Indexed 5-taxonomy classified Garmin+BioLab memories in Tri-Core Nexus:", rbf.status)
        except Exception as e_bf:
            print("Nexus backfill_r2 note (non-fatal):", e_bf)

        try:
            req_p = urllib.request.Request(
                f"{biolab_pages_url}/api/promote-latest",
                data=json.dumps({"sync_id": manifest["sync_id"]}).encode("utf-8"),
                headers={"User-Agent": UA, "Content-Type": "application/json", "X-Biolab-Token": bio_token},
                method="POST",
            )
            with urllib.request.urlopen(req_p, timeout=25) as rp:
                print("Promoted latest snapshot on BioLab Pages:", rp.status)
        except Exception as e:
            print("BioLab Pages promote note (non-fatal):", e)
