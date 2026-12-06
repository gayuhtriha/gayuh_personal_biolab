#!/usr/bin/env python3
"""Deploy tools untuk pipeline Garmin Health Base (D24, Step 0.5b).

Dua fungsi:
1. MANIFEST KODE — code_manifest.json berisi SHA-256 (byte per byte)
   dari semua berkas kode pipeline + skema config.json. sync.py
   memeriksa manifest ini di awal SETIAP run; perbedaan = BLOKIR
   "kode produksi berubah di luar deploy" sebelum menulis apa pun.
   config.json di-hash dari SKEMA-nya saja: sejak Step 0.6a sidik skema
   = HIMPUNAN KUNCI REKURSIF (semua kunci termasuk yang bersarang),
   TANPA nilai apa pun — keyExpiryDate kini data pengguna yang sah
   berubah lewat Pengaturan dan tercatat di config_history, jadi
   nilainya tidak lagi menjadi bagian sidik; penambahan/penghapusan
   kunci (di tingkat mana pun) tetap tertangkap.
2. LOCK DEPLOY — deploy.lock (flock eksklusif, pola sama dengan
   sync.lock) diambil selama build/deploy Space dan perubahan pipeline
   produksi, sehingga tidak ada deploy di tengah run dan tidak ada run
   yang membaca kode setengah terpasang (juga menegakkan jendela D12).

Pemakaian:
    python3 deploy_tools.py write-manifest   # setelah deploy kode
    python3 deploy_tools.py check-manifest   # verifikasi saja
    python3 deploy_tools.py lock             # pegang lock deploy (stdin)
    python3 deploy_tools.py bersihkan-tmp [--dry-run]  # bersih sandbox /tmp (D188-G 3c)
"""
import hashlib
import json
import os
import sys
from pathlib import Path

GARMIN_HOME = Path(os.environ.get("GARMIN_HOME")
                   or Path(__file__).resolve().parent)

CODE_FILES = ["sync.py", "tests_pipeline.py", "build_snapshot.py",
              # Ronde laporan PDF v2 (D129-G): tes laporan mandiri tests_report.py (R01-R09) ikut dimanifest.
              "tests_report.py", "tests_report_bagian_01.py",
              "tests_report_bagian_02.py",  # D181-G: bagian facade
              # W-10 (D135-G): jembatan venv laporan — diimpor
              # tests_report.py, pola sama dengan stat_venv.
              "report_venv.py",
              # SI-10 (D136-G): tes hermetik mandiri (fixture beku raw store) — ikut dimanifest; bukan jalur sinkron.
              "tests_hermetik.py",
              "backfill_history.py", "history_store.py", "completeness.py",
              "raw_store.py", "garmin_helper.py",
              # Step 0.6a: modul baru pipeline ikut dimanifest (D24).
              "config_store.py", "followup.py",
              # Step 0.6b: cermin kontrak skema snapshot (D27/SC01).
              "schema_contract.py",
              # Step 0.8: mesin baseline pribadi 28 hari (D32/M0).
              "baselines.py",
              # Step 0.9: CLI life_events (D36) + backfill respirasi
              # (D7) — diimpor sync.py/tests, wajib ikut dimanifest.
              "life_events.py", "respirasi_backfill.py",
              # Step 0.9b (D37): strain_recovery (D37). Gelombang 3 Graph (D73-G): ambient_strain lama
              # diarsipkan; modul live ambient_strain_v2 (simpan seri + Beban di luar olahraga) — diimpor tests.
              "strain_recovery.py", "ambient_strain_v2.py",
              "sports_summary.py",
              # Step 0.10 (D47/D48): health_records (CLI rekam
              # medis), query_history, ai_guardrails (pagar AI).
              "health_records.py", "query_history.py",
              "ai_guardrails.py",
              # Gelombang 1 Graph (D58-G): fitur F01-F05 —
              # diimpor build_snapshot & tes T48-T52.
              "wave1_features.py",
              # Gelombang 2 Graph (D63-G): mesin wawasan At a Glance.
              "insight_engine.py",
              # Gelombang 5 Graph (D85-G..D87-G): penghubung
              # kejadian, konteks chat, pemeriksa angka (T77-T80).
              "penghubung_kejadian.py", "chat_context.py",
              "cek_angka.py",
              # WP-2 (D171-G): generator kontrak bersama
              # Python<->Space -> shared_contracts.json (peta
              # Logger + 13 preset, cek-angka v4, graph.yaml).
              "export_shared_contracts.py", "pecah_kontrak.py",
              # D138-G: polaWawasan keluarga W (Laporan Wawasan Pertama, T113-T114).
              "pola_wawasan.py",
              # D141-G: pitaHrv SI-13 (lnRMSSD gulir 7 hari +
              # pita SWC + CV, T119); SI-14 di kecerdasan_lari
              # (sudah terdaftar) + tes T120.
              "pita_hrv.py",
              # D142-G: hrMalam SI-26 (detak malam per menit) +
              # kerataanMinggu SI-27 (monotony pribadi, T124/T125).
              "hr_malam.py", "kerataan_minggu.py",
              # D150-G: tahap bayangan + ukur riset wawasan —
              # ESS gerbang pola (SI-32), deviasi + lag
              # (SI-35/SI-41), kalibrasi radar (SI-38); mandiri.
              "ess_bayangan.py",
              "kalibrasi_radar.py",
              # D154-G: program LANGSUNG riset teknologi AI —
              # konformal radar (SI-44), profil bentuk (SI-45),
              # refleksi (SI-43), EBM (SI-46), MOMENT (SI-47);
              # mandiri bayangan. SI-49 di cek_angka.py.
              "konformal_radar.py",
              # D164-G: tahap LANGSUNG riset logger konteks —
              # mutu ekstraksi SI-73, konteks bayangan SI-74,
              # kesenjangan persepsi SI-75; modul mandiri.
              "ukur_ekstraksi.py", "konteks_bayangan.py",
              "kesenjangan_bayangan.py",
              # D167-G: Logger Konteks Persepsi SI-72 —
              # jalur tulis logger (simpan/tolak/koreksi);
              # bukan jalur sinkron.
              "logger_konteks.py",
              # D165-G: tahap LANGSUNG riset kompetitor —
              # TabPFN SI-66, konformal tahan-geser SI-67/SI-68,
              # rubrik QA chat SI-70; modul mandiri bayangan.
              "rubrik_chat_qa.py",
              # Agen ke-10 Graph (D92-G): analisis pasca-olahraga
              # + penanda + taksonomi peristiwa (T81-T84).
              "analisis_pasca_olahraga.py",
              # Usulan agen ke-10 081 (D94-G): backfill seri
              # aktivitas ke activity_series — CLI mandiri.
              "activity_series_backfill.py",
              # Gelombang Cuaca Graph: dataset + uji cuaca malam
              # dan mesin kartu harian (T89-T92).
              "cuaca_konteks.py", "cuaca_uji.py",
              "kartu_harian.py",
              # Adopsi D108-G: titik perubahan (ruptures),
              # pemeriksa pola (pingouin), jembatan venv (T93-T95).
              "stat_venv.py", "titik_perubahan.py",
              "periksa_pola.py",
              # Lapis S (D112-G): mesin siklus belajar —
              # log run, registri kesalahan, papan skor, digest.
              "learning_cycle.py",
              # Program Blueprint v2.0 Gelombang A (D114-G):
              # M2 TRIMP Banister + ATL/CTL/TSB, M3 pelatih
              # tidur, M1 kesiapan (T97-T99).
              "beban_trimp.py", "pelatih_tidur.py",
              "kesiapan.py",
              # Gelombang B (D115-G): M10 brief malam + M6
              # konteks hidup; C (D116-G): M13 report_engine
              # (PDF); D (D117-G): M4/M7/M8; E (D118-G): M9
              # healthspan + M11 rencana adaptif (T100-T107).
              "brief_malam.py", "konteks_hidup.py",
              "report_engine.py", "kecerdasan_lari.py", "laporan_kesegaran.py", "laporan_pasca_sinkron.py",  # D183-G
              "stres_resiliensi.py", "radar_anomali.py",
              "healthspan.py", "rencana_adaptif.py",
              # WP-3 (D172-G): 8 modul bayangan (moment, tabpfn,
              # konformal_geser, cusum, ebm, profil_bentuk,
              # pola_bayangan, refleksi_usulan) PINDAH ke
              # research_lab/ — DI LUAR manifes ini (R-DEV-12);
              # runner run_shadow_lab.py + FeaturePlugin.
              "feature_plugin.py",
              # Transformasi v3.0 WP-0 (D176-G): gerbang penutup
              # ronde close_round_gate.py — ikut dimanifest agar
              # perubahannya tertangkap gerbang D24 + penutup.
              "close_round_gate.py",
              # D189-G: peta panas detak per jam — diimpor
              # build_snapshot & report_engine; modul baru.
              # D191-G: github_backup.py (modul cadangan GitHub,
              # milik Data Ingestion) ikut dimanifest.
              "peta_panas_detak.py", "github_backup.py"]

# WP-5 (R-DEV-02, D174-G): berkas bagian hasil penguraian 19 modul —
# isi kode tinggal di berkas bagian; seluruhnya ikut dimanifest.
CODE_FILES += [
    "ambient_strain_v2_bagian_01.py", "ambient_strain_v2_bagian_02.py", "ambient_strain_v2_bagian_03.py",
    "analisis_pasca_olahraga_bagian_01.py", "analisis_pasca_olahraga_bagian_02.py", "baselines_bagian_01.py",
    "baselines_bagian_02.py", "build_snapshot_bagian_01.py", "build_snapshot_bagian_02.py",
    "build_snapshot_bagian_03.py", "build_snapshot_bagian_04.py", "build_snapshot_bagian_05.py",
    "build_snapshot_bagian_06.py", "cek_angka_bagian_01.py", "cek_angka_bagian_02.py",
    "cek_angka_bagian_03.py", "cek_angka_bagian_04.py", "chat_context_bagian_01.py",
    "chat_context_bagian_02.py", "chat_context_bagian_03.py", "completeness_bagian_01.py",
    "completeness_bagian_02.py", "completeness_bagian_03.py", "completeness_bagian_04.py",
    "config_store_bagian_01.py", "config_store_bagian_02.py", "history_store_bagian_01.py",
    "history_store_bagian_02.py", "kartu_harian_bagian_01.py", "kartu_harian_bagian_02.py",
    "learning_cycle_bagian_01.py", "learning_cycle_bagian_02.py", "learning_cycle_bagian_03.py",
    "learning_cycle_bagian_04.py", "penghubung_kejadian_bagian_01.py", "penghubung_kejadian_bagian_02.py",
    "periksa_pola_bagian_01.py", "periksa_pola_bagian_02.py", "pola_wawasan_bagian_01.py",
    "pola_wawasan_bagian_02.py", "report_engine_bagian_01.py", "report_engine_bagian_02.py",
    "report_engine_bagian_03.py", "report_engine_bagian_04.py", "report_engine_bagian_05.py",
    "report_engine_bagian_06.py", "report_engine_bagian_07.py", "report_engine_bagian_08.py", "report_engine_bagian_09.py", "report_engine_bagian_10.py", "report_engine_bagian_11.py", "report_engine_grafik_bantu.py", "schema_contract_bagian_01.py",
    "schema_contract_bagian_02.py", "schema_contract_bagian_03.py", "schema_contract_bagian_04.py",
    "schema_contract_bagian_05.py", "schema_contract_bagian_06.py", "schema_contract_bagian_07.py",
    "sync_bagian_01.py", "sync_bagian_02.py", "sync_bagian_03.py",
    "sync_bagian_04.py",
    # WP-6 (D175-G): skalabilitas longitudinal — migrasi
    # berversi, series.db, epoch, makro, materialisasi,
    # episodes, drift payload, brankas cadangan terenkripsi.
    "db_migrations.py", "series_store.py", "parameter_epochs.py",
    "macro_periods.py", "materialisasi.py", "episodes.py",
    "payload_drift_detector.py", "backup_vault.py",
    # WP-7 (D177-G): tiga FeaturePlugin Gelombang A + perakitnya.
    "plugins/__init__.py", "plugins/sirkadian_sri.py",
    "plugins/olahraga_intermiten.py", "plugins/termal_aqi.py",
    "plugins/rakit_plugin.py", "tests_hermetik_bagian_05.py",
    "tests_hermetik_bagian_06.py",
    # WP-8 (D178-G): tiga FeaturePlugin Gelombang B (FP-04/05/06).
    "plugins/simulator_skenario.py", "plugins/eksperimen_n1.py",
    "plugins/detektor_overreaching.py",
    "tests_hermetik_bagian_07.py", "tests_hermetik_bagian_08.py",
    # WP-9 (D179-G): FeaturePlugin FP-07 trajektori klinis MCU + chat.
    "plugins/trajektori_klinis_mcu.py",
    "tests_hermetik_bagian_09.py", "tests_hermetik_bagian_10.py", "tests_hermetik_bagian_11.py",
    "tests_hermetik_bagian_01.py", "tests_hermetik_bagian_02.py",
    "tests_hermetik_bagian_03.py", "tests_hermetik_bagian_04.py", "tests_pipeline_bagian_01.py",
    "tests_pipeline_bagian_02.py", "tests_pipeline_bagian_03.py", "tests_pipeline_bagian_04.py",
    "tests_pipeline_bagian_05.py", "tests_pipeline_bagian_06.py", "tests_pipeline_bagian_07.py",
    "tests_pipeline_bagian_08.py", "tests_pipeline_bagian_09.py", "tests_pipeline_bagian_10.py",
    "tests_pipeline_bagian_11.py", "tests_pipeline_bagian_12.py", "tests_pipeline_bagian_13.py",
    "tests_pipeline_bagian_14.py", "tests_pipeline_bagian_15.py", "tests_pipeline_bagian_16.py",
    "tests_pipeline_bagian_17.py", "tests_pipeline_bagian_18.py", "tests_pipeline_bagian_19.py",
    "tests_pipeline_bagian_20.py", "tests_pipeline_bagian_21.py", "tests_pipeline_bagian_22.py",
    "tests_pipeline_bagian_23.py", "tests_pipeline_bagian_24.py", "tests_pipeline_bagian_25.py",
    "tests_pipeline_bagian_26.py", "tests_pipeline_bagian_27.py", "tests_pipeline_bagian_28.py",
    "tests_pipeline_bagian_29.py", "tests_pipeline_bagian_30.py", "tests_pipeline_bagian_31.py",
    "tests_pipeline_bagian_32.py", "tests_pipeline_bagian_33.py", "tests_pipeline_bagian_34.py",
]
MANIFEST_PATH = GARMIN_HOME / "code_manifest.json"
DEPLOY_LOCK_PATH = GARMIN_HOME / "deploy.lock"

def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

def _all_keys(obj, prefix=""):
    """Semua jalur kunci config secara rekursif ('kelengkapan.x')."""
    out = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{prefix}.{k}" if prefix else str(k)
            out.add(p)
            out |= _all_keys(v, p)
    return out

def config_schema_fingerprint(config_path: Path) -> str:
    """Jejak skema config.json (Step 0.6a): HANYA himpunan kunci
    rekursif terurut — tanpa nilai apa pun. keyExpiryDate tidak lagi
    di-hash nilainya: sejak Pengaturan (D26a) tanggal itu data pengguna
    yang sah berubah dan tercatat di config_history; yang dijaga
    gerbang deploy adalah STRUKTUR kunci (tambah/hapus kunci di tingkat
    mana pun mengubah sidik ini)."""
    cfg = json.loads(config_path.read_text(encoding="utf-8"))
    payload = {"keys": sorted(_all_keys(cfg))}
    return _sha256_bytes(json.dumps(payload, sort_keys=True).encode())

def compute_manifest(home: Path = None) -> dict:
    home = home or GARMIN_HOME
    files = {}
    for name in CODE_FILES:
        p = home / name
        files[name] = _sha256_bytes(p.read_bytes()) if p.exists() else None
    return {
        "version": 1,
        "files": files,
        "config.json#schema": config_schema_fingerprint(home / "config.json"),
    }

def write_manifest(home: Path = None) -> dict:
    home = home or GARMIN_HOME
    manifest = compute_manifest(home)
    (home / "code_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8")
    return manifest

def check_manifest(home: Path = None):
    """(ok, daftar masalah). ok=False bila manifest hilang/rusak atau
    ada berkas yang hash-nya berbeda — pemanggil (sync.py) memblokir."""
    home = home or GARMIN_HOME
    mp = home / "code_manifest.json"
    if not mp.exists():
        return False, ["code_manifest.json tidak ada"]
    try:
        stored = json.loads(mp.read_text(encoding="utf-8"))
    except Exception as e:
        return False, [f"code_manifest.json tidak terbaca: {e}"]
    current = compute_manifest(home)
    problems = []
    for name in CODE_FILES:
        if stored.get("files", {}).get(name) != current["files"].get(name):
            problems.append(f"{name} berubah di luar deploy")
    if stored.get("config.json#schema") != current["config.json#schema"]:
        problems.append("skema config.json berubah di luar deploy")
    return (not problems), problems

class DeployLockBusy(RuntimeError):
    pass

def acquire_deploy_lock(path: Path = None, timeout_s: int = 0):
    """Ambil deploy.lock (flock non-blocking secara default). Kembalikan
    handle berkas; panggil release_deploy_lock untuk melepas."""
    import fcntl
    path = path or DEPLOY_LOCK_PATH
    fh = open(path, "a+")
    try:
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        fh.close()
        raise DeployLockBusy(
            "deploy.lock sedang dipegang proses lain — deploy ditunda")
    fh.seek(0)
    fh.truncate()
    fh.write(json.dumps({
        "pid": os.getpid(),
        "startedAt": __import__("datetime").datetime.now(
            __import__("zoneinfo").ZoneInfo("Asia/Jakarta")).isoformat(),
        "purpose": "deploy",
    }))
    fh.flush()
    return fh

def release_deploy_lock(fh):
    import fcntl
    try:
        fcntl.flock(fh.fileno(), fcntl.LOCK_UN)
    finally:
        fh.close()

# Pola aman bersih /tmp (D188-G 3c — pelajaran insiden D187-G: pola
# `tmp*` ad-hoc cocok dengan /tmp itu sendiri; pola itu TIDAK PERNAH
# ada di kode repo). Satu-satunya jalan resmi; hanya awalan sandbox.
AWALAN_TMP_SANDBOX = ("w-*", "tmp*", "fx*", "gate-g-*", "gate-sim-*",
                      "lock-sim-*", "f08-*", "tests-report-*",
                      "tests-pipeline-*", "tests-hermetik-*", "mut-copy-*",
                      "garmin-hermetik-*", "fp*-*", "wavec-*", "t114-*")

def bersihkan_tmp_sandbox(kering=False, tmp="/tmp"):
    """Hapus sisa sandbox proyek di /tmp (D188-G 3c): selalu find
    -mindepth 1 -maxdepth 1 — /tmp sendiri mustahil tercocok;
    Kering=True: hanya laporkan calon hapus."""
    import subprocess
    perintah = ["find", str(tmp), "-mindepth", "1", "-maxdepth", "1", "("]
    for i, pola in enumerate(AWALAN_TMP_SANDBOX):
        perintah += (["-o"] if i else []) + ["-name", pola]
    perintah.append(")")
    r = subprocess.run(perintah, capture_output=True, text=True, check=True)
    calon = sorted(p for p in r.stdout.splitlines() if p)
    assert all(p.startswith(str(tmp) + "/") for p in calon), "pola bersih cocok di luar /tmp!"
    if kering or not calon:
        return calon
    subprocess.run(["rm", "-rf", "--"] + calon, capture_output=True, text=True, check=True)
    return calon

# ---------- Gerbang deploy (Step 0.5c butir 3–5) ----------
# Urutan gerbang (satu kegagalan = deploy DIBATALKAN, exit 1):
#   0. Ambil sync.lock sync.py + tulis deploy_state.json (dilepas di akhir).
#   1. Pindai penanda pemotongan atas berkas kode + tes + harness.
#   2. Suite pipeline PENUH + suite hermetik (cwd asing); FAIL apa pun
#      membatalkan; tes mekanisme (E01, E02, S05, F08, L01, S06) wajib PASS.
#   2b. Suite laporan PDF tests_report.py (D188-G 3b); FAIL membatalkan.
#   3. Harness seri W penuh dari cwd asing (tanpa ketergantungan cwd).
#   4. Harness mutasi: input FAIL untuk 7 tes BLOKIR + 6 tes mekanisme.
#   5. Sukses: tulis code_manifest.json (dilewati pada --dry-run).

_TRUNC_TEXT_PATTERNS = ("trun" + "cated", "dipo" + "tong",
                        "rest " + "unchanged", "sisa kode " + "sama")
_EMPTY_BODY_ALLOWED = {"log_message"}
_MECHANISM_TESTS = ("E01", "E02", "S05", "F08", "L01", "S06")

def scan_truncation(home: Path):
    """Pindai penanda pemotongan (butir 5): pola teks, Ellipsis isi, badan kosong."""
    import ast
    findings = []
    targets = [home / n for n in CODE_FILES]
    harness_dir = home / "harness"
    if harness_dir.exists():
        targets += sorted(harness_dir.glob("*.py"))
    for p in targets:
        if not p.exists() or p.name == Path(__file__).name:
            continue  # berkas ini memuat pola sebagai data pemindai
        text = p.read_text(encoding="utf-8", errors="replace")
        low = text.lower()
        for pat in _TRUNC_TEXT_PATTERNS:
            for i, line in enumerate(low.splitlines(), 1):
                if pat in line:
                    findings.append(f"{p.name}:{i}: pola '{pat}'")
        try:
            tree = ast.parse(text)
        except SyntaxError as e:
            findings.append(f"{p.name}: SyntaxError: {e}")
            continue
        for node in ast.walk(tree):
            if isinstance(node, ast.Constant) and node.value is Ellipsis:
                findings.append(
                    f"{p.name}:{node.lineno}: literal [...] sebagai isi kode")
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                core = [b for b in node.body
                        if not (isinstance(b, ast.Expr)
                                and isinstance(b.value, ast.Constant)
                                and isinstance(b.value.value, str))]
                if node.name in _EMPTY_BODY_ALLOWED:
                    continue
                if not core or all(isinstance(b, ast.Pass) for b in core):
                    findings.append(
                        f"{p.name}:{node.lineno}: fungsi {node.name} "
                        "berbadan kosong/docstring-saja")
    return findings

def _run_step(name, argv, cwd, env, timeout):
    import subprocess
    print(f"[gate] {name}: {' '.join(str(a) for a in argv)} (cwd={cwd})",
          flush=True)
    r = subprocess.run([str(a) for a in argv], cwd=str(cwd), env=env,
                       capture_output=True, text=True, timeout=timeout)
    tail = (r.stdout or "")[-1500:]
    if r.returncode != 0:
        tail += "\n[stderr] " + (r.stderr or "")[-1500:]
    print(tail, flush=True)
    return r.returncode, r.stdout or "", r.stderr or ""

def run_gate(home: Path, dry_run=False, foreign_cwd=None):
    import fcntl
    import time as _time
    from datetime import datetime
    from zoneinfo import ZoneInfo
    home = Path(home)
    foreign_cwd = Path(foreign_cwd or "/tmp")
    steps = []

    def fail(msg):
        steps.append(("GAGAL", msg))
        print(f"[gate] DIBATALKAN: {msg}", flush=True)
        return {"ok": False, "steps": steps, "reason": msg}

    # Langkah 0: sync.lock yang sama + penanda deploy.
    lock_path = home / "sync.lock"
    lock_fh = open(lock_path, "a+")
    deadline = _time.time() + 600
    while True:
        try:
            fcntl.flock(lock_fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
            break
        except BlockingIOError:
            if _time.time() >= deadline:
                lock_fh.close()
                return fail("sync.lock tidak bebas dalam 600 detik — "
                            "deploy dibatalkan")
            _time.sleep(2)
    state_path = home / "deploy_state.json"
    state_path.write_text(json.dumps({
        "pid": os.getpid(),
        "startedAt": datetime.now(ZoneInfo("Asia/Jakarta")).isoformat(),
        "purpose": "deploy-gate" + (" (dry-run)" if dry_run else ""),
    }), encoding="utf-8")
    steps.append(("OK", "sync.lock diambil + deploy_state.json ditulis"))
    env = {**os.environ, "GARMIN_HOME": str(home)}
    env.pop("SYNC_ASOF", None)
    env.pop("GARMIN_SYNC_SEQ", None)
    try:
        # Langkah 1: pindai pemotongan.
        findings = scan_truncation(home)
        if findings:
            return fail("penanda pemotongan ditemukan: "
                        + "; ".join(findings[:10]))
        steps.append(("OK", "pindai penanda pemotongan bersih"))

        # Langkah 2: suite pipeline penuh dari cwd asing.
        payload_path = home / ".gate_tests_payload.json"
        rc, _out, _err = _run_step(
            "suite pipeline penuh",
            [sys.executable, home / "tests_pipeline.py",
             "--payload-out", payload_path],
            foreign_cwd, env, timeout=1800)
        if rc != 0 or not payload_path.exists():
            return fail(f"suite pipeline gagal berjalan (exit {rc})")
        payload = json.loads(payload_path.read_text(encoding="utf-8"))
        payload_path.unlink(missing_ok=True)
        fails = [r["id"] for r in payload["results"] if r["status"] == "FAIL"]
        if fails:
            return fail("suite pipeline FAIL: " + ", ".join(fails))
        steps.append(("OK", f"suite pipeline: {len(payload['results'])} tes, "
                            "0 FAIL"))
        by_id = {r["id"]: r["status"] for r in payload["results"]}
        # WP-10: E02/S05/S06 kini di suite hermetik (WP-3/D172-G) —
        # nilai mekanisme dari gabungan dua suite; hermetik wajib 0 FAIL.
        herm_path = home / ".gate_hermetik_payload.json"
        rc_h, _oh, _eh = _run_step("suite hermetik",
            [sys.executable, home / "tests_hermetik.py", "--json-out", herm_path],
            foreign_cwd, env, timeout=1800)
        if rc_h != 0 or not herm_path.exists():
            return fail(f"suite hermetik gagal (exit {rc_h})")
        herm = json.loads(herm_path.read_text(encoding="utf-8"))
        herm_path.unlink(missing_ok=True)
        h_fails = [r["id"] for r in herm["results"] if r["status"] == "FAIL"]
        if h_fails:
            return fail("suite hermetik FAIL: " + ", ".join(h_fails))
        steps.append(("OK", f"suite hermetik: {len(herm['results'])} tes, 0 FAIL"))
        by_id.update({r["id"]: r["status"] for r in herm["results"]})
        mech_bad = [m for m in _MECHANISM_TESTS if by_id.get(m) != "PASS"]
        if mech_bad:
            return fail("tes mekanisme tidak PASS: " + ", ".join(mech_bad))
        steps.append(("OK", "tes mekanisme E01/E02/S05/F08/L01/S06 PASS"))

        # Langkah 2b (D188-G 3b): suite laporan PDF — R01-R24 gagal = gerbang batal.
        rc, out_lap, _el = _run_step("suite laporan PDF",
            [sys.executable, home / "tests_report.py"],
            foreign_cwd, env, timeout=1800)
        _cocok = __import__("re").search(r"(\d+)/(\d+) PASS",
                                          out_lap or "")
        if rc != 0 or not _cocok or _cocok.group(1) != _cocok.group(2):
            return fail("suite laporan PDF gagal (exit "
                        f"{rc}, ringkasan: {_cocok.group(0) if _cocok else '-'})")
        steps.append(("OK", f"suite laporan PDF: {_cocok.group(0)}"))

        # Langkah 3: harness seri W penuh dari cwd asing.
        w_runner = home / "harness" / "run_w_tests.py"
        if not w_runner.exists():
            return fail("harness/run_w_tests.py tidak ada")
        rc, _o, _e = _run_step("harness seri W", [sys.executable, w_runner],
                               foreign_cwd, env, timeout=3600)
        if rc != 0:
            return fail(f"harness seri W gagal (exit {rc})")
        steps.append(("OK", "harness seri W lulus dari cwd asing"))

        # Langkah 4: harness mutasi.
        m_runner = home / "harness" / "run_mutation.py"
        if not m_runner.exists():
            return fail("harness/run_mutation.py tidak ada")
        rc, _o, _e = _run_step("harness mutasi", [sys.executable, m_runner],
                               foreign_cwd, env, timeout=3600)
        if rc != 0:
            return fail(f"harness mutasi gagal (exit {rc})")
        steps.append(("OK", "harness mutasi: semua tes FAIL pada input FAIL-nya"))

        # Langkah 5: manifest.
        if dry_run:
            steps.append(("OK", "DRY-RUN: penulisan manifest dilewati"))
        else:
            write_manifest(home)
            steps.append(("OK", "code_manifest.json ditulis"))
            # D191-G Bagian 3(b): kait cadangan GitHub fail-soft
            # sesudah manifes ditulis — timeout 60 detik; gangguan
            # apa pun hanya peringatan tercetak, exit gate tetap.
            try:
                _rb = __import__("subprocess").run(
                    [sys.executable, str(home / "github_backup.py"),
                     "--fail-soft"], timeout=60, capture_output=True,
                    text=True)
                print(f"[gate] kait cadangan GitHub (fail-soft): "
                      f"exit {_rb.returncode} — "
                      f"{((_rb.stdout or '').strip().splitlines() or ['tanpa keluaran'])[-1]}",
                      flush=True)
            except Exception as _eb:
                print(f"[gate] PERINGATAN kait cadangan GitHub "
                      f"(fail-soft): {_eb}", flush=True)
        print("[gate] LOLOS" + (" (dry-run)" if dry_run else ""), flush=True)
        return {"ok": True, "steps": steps, "reason": None}
    finally:
        try:
            state_path.unlink(missing_ok=True)
        except Exception:
            pass
        try:
            lock_fh.seek(0)
            lock_fh.truncate(0)
            lock_fh.flush()
        except Exception:
            pass
        lock_fh.close()

def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check-manifest"
    if cmd == "write-manifest":
        m = write_manifest()
        print(f"manifest tertulis: {len(m['files'])} berkas kode + skema config")
        return 0
    if cmd == "check-manifest":
        ok, problems = check_manifest()
        if ok:
            print("manifest OK — kode sesuai deploy terakhir")
            return 0
        print("MANIFEST TIDAK COCOK: " + "; ".join(problems))
        return 1
    if cmd == "lock":
        fh = acquire_deploy_lock()
        print("deploy.lock dipegang; tekan Enter untuk melepas.",
              flush=True)
        try:
            sys.stdin.readline()
        finally:
            release_deploy_lock(fh)
        return 0
    if cmd == "scan-truncation":
        findings = scan_truncation(GARMIN_HOME)
        if findings:
            print("TEMUAN PEMOTONGAN: " + "; ".join(findings))
            return 1
        print("pindai penanda pemotongan: bersih")
        return 0
    if cmd == "bersihkan-tmp":
        kering = "--dry-run" in sys.argv
        calon = bersihkan_tmp_sandbox(kering=kering)
        print(f"{len(calon)} entri sandbox /tmp" + (" (dry-run, tidak dihapus)" if kering else " dihapus"))
        return 0
    if cmd == "gate":
        dry = "--dry-run" in sys.argv
        home = GARMIN_HOME
        if "--home" in sys.argv:
            home = Path(sys.argv[sys.argv.index("--home") + 1])
        res = run_gate(home, dry_run=dry)
        for st, msg in res["steps"]:
            print(f"  [{st}] {msg}")
        return 0 if res["ok"] else 1
    print(__doc__)
    return 2

if __name__ == "__main__":
    sys.exit(main())
