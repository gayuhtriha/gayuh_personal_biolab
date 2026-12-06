#!/usr/bin/env python3
"""Harness jam palsu seri W (Step 0.5b W01–W13 + Step 0.5c W14–W26).

Setiap skenario membangun home sementara: salinan kode pipeline dev +
garmin_helper.py DIGANTI mock (harness/mock_garmin_helper.py), lalu
menjalankan sync.py asli sebagai subprocess dengan SYNC_ASOF (jam
palsu) dan MOCK_STATE. Tidak ada jaringan, tidak ada kredensial.
sync.py dijalankan dari cwd /tmp (asing) untuk membuktikan tidak ada
ketergantungan direktori kerja.

Pemakaian: python3 harness/run_w_tests.py [W14 W15 ...]
Keluar 0 bila semua skenario yang dijalankan PASS.
"""
import hashlib
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
PIPELINE = Path(os.environ.get("HARNESS_PIPELINE_DIR") or HERE.parent)
FOREIGN_CWD = "/tmp"
# WP-10: daftar berkas yang disalin ke rumah uji DITURUNKAN
# dari deploy_tools.CODE_FILES (sumber tunggal manifes) —
# daftar salinan tangan lama basi sejak penguraian WP-5
# (berkas bagian facade tidak ikut tersalin -> harness W
# gagal FileNotFound), jadi tidak ada lagi daftar kedua.
def _daftar_berkas_kode():
    sys.path.insert(0, str(PIPELINE))
    try:
        import deploy_tools as _dt
        # deploy_tools tidak memanifest dirinya (integritasnya
        # dijaga tool_integrity) tetapi sandbox sync membutuhkannya.
        return list(_dt.CODE_FILES) + ["deploy_tools.py"]
    except Exception:
        return ["sync.py", "tests_pipeline.py", "build_snapshot.py",
                "history_store.py", "completeness.py", "raw_store.py",
                "deploy_tools.py", "config_store.py", "followup.py",
                "schema_contract.py", "baselines.py", "life_events.py"]


CODE_FILES = _daftar_berkas_kode()
RESULTS = []


def report(wid, ok, detail):
    RESULTS.append((wid, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'} {wid}: {detail}", flush=True)


def make_day(**kw):
    day = {
        "steps": 6000, "sleep_s": 25200, "sleep_score": 80, "hrv": 70,
        "rhr": 50, "stress_avg": 30, "stress_max": 60, "bb_max": 90,
        "bb_charged": 40, "bb_drained": 30, "bb_during_sleep": 30,
        "calories": 2000, "distance_m": 4000,
        "measurable_awake_s": 36000, "stress_total_ms": 64800000,
        "stress_uncat_ms": 3600000, "resp": 14.0,
    }
    day.update(kw)
    return day


def make_state(start, n_days, day_overrides=None, activities=None):
    days = {}
    d0 = date.fromisoformat(start)
    for i in range(n_days):
        d = (d0 + timedelta(days=i)).isoformat()
        days[d] = make_day()
    for d, kw in (day_overrides or {}).items():
        days[d].update(kw)
    return {"days": days, "activities": activities or []}


def make_home(state, name):
    home = Path(tempfile.mkdtemp(prefix=f"w-{name}-"))
    for f in CODE_FILES:
        (home / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(PIPELINE / f, home / f)
    shutil.copy2(HERE / "mock_garmin_helper.py", home / "garmin_helper.py")
    shutil.copy2(PIPELINE / "config.json", home / "config.json")
    (home / "CHANGELOG.md").write_text("# CHANGELOG harness\n",
                                       encoding="utf-8")
    write_state(home, state)
    sys.path.insert(0, str(PIPELINE))
    os.environ["GARMIN_HOME"] = str(home)
    import deploy_tools
    deploy_tools.write_manifest(home)
    return home


def write_state(home, state):
    (home / "mock_state.json").write_text(
        json.dumps(state, ensure_ascii=False), encoding="utf-8")


def read_state(home):
    return json.loads((home / "mock_state.json").read_text(encoding="utf-8"))


def run_sync(home, asof, extra_env=None, timeout=600, trigger="manual"):
    env = {**os.environ, "GARMIN_HOME": str(home), "SYNC_ASOF": asof,
           "MOCK_STATE": str(home / "mock_state.json")}
    env.pop("GARMIN_SYNC_SEQ", None)
    if extra_env:
        env.update(extra_env)
    r = subprocess.run([sys.executable, str(home / "sync.py"),
                        "--trigger", trigger],
                       capture_output=True, text=True, timeout=timeout,
                       env=env, cwd=FOREIGN_CWD)
    return r


def status(home):
    p = home / "sync_status.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def db(home):
    conn = sqlite3.connect(home / "history.db")
    conn.row_factory = sqlite3.Row
    return conn


def db_hash(home):
    p = home / "history.db"
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else None


def py_eval(home, code, timeout=300):
    env = {**os.environ, "GARMIN_HOME": str(home),
           "MOCK_STATE": str(home / "mock_state.json"),
           "PYTHONPATH": str(home)}
    env.pop("SYNC_ASOF", None)
    env.pop("GARMIN_SYNC_SEQ", None)
    r = subprocess.run([sys.executable, "-c", code], capture_output=True,
                       text=True, timeout=timeout, env=env, cwd=str(home))
    if r.returncode != 0:
        raise RuntimeError(f"py_eval gagal: {r.stderr[-400:]}")
    return r.stdout.strip()


# ---------------- skenario regresi 0.5b ----------------

def w02():
    state = make_state("2026-11-15", 14)  # ..28 Nov (jendela build penuh)
    home = make_home(state, "w02")
    r1 = run_sync(home, "2026-11-28T23:00:00+07:00")
    st = read_state(home)
    st["days"]["2026-11-29"] = make_day()
    write_state(home, st)
    r2 = run_sync(home, "2026-11-29T00:30:00+07:00")
    conn = db(home)
    n = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    ok = (r1.returncode == 0 and r2.returncode == 0 and n == 15
          and (status(home).get("counts") or {}).get("new", 0) >= 1)
    report("W02", ok, f"pergantian hari: exit {r1.returncode}/{r2.returncode}, "
                      f"daily={n}, counts={status(home).get('counts')}")


def w06():
    state = make_state("2026-11-15", 14)
    home = make_home(state, "w06")
    # Tanam satu tanggal masa depan langsung di DB (S01 BLOKIR
    # deterministik): backfill tidak pernah menghapus baris, jadi
    # blokir bertahan di setiap run. WP-10: tanggal tanam digeser
    # ke 2027-01-01 — tanggal dekat (2026-11-30) kini tertangkap
    # lebih dulu oleh penjaga integritas D23 di backfill (rentang
    # bongkahan mencapai hari berjalan nyata) sehingga sinkron
    # berhenti di fase backfill dan S01 tidak pernah dinilai;
    # maksud skenario (S01 FAIL deterministik dua run berurutan)
    # tidak berubah.
    py_eval(home, """
import json
from history_store import connect
conn = connect()
conn.execute("INSERT INTO daily (date, steps) VALUES ('2027-01-01', 100)")
# Baseline last_good diperlukan agar S01 menilai penuh (tanpa baseline
# S01 berstatus WARN menurut desain D16).
conn.execute("INSERT OR REPLACE INTO meta (key, value)"
             " VALUES ('last_good_counts', ?)",
             (json.dumps({"days": 15, "activities": 0}),))
conn.commit()
""")
    r1 = run_sync(home, "2026-11-28T12:00:00+07:00")
    h1 = db_hash(home)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    st = status(home)
    blocked = st.get("blocked") or {}
    s01_fail = any(r.get("id") == "S01" and r.get("status") == "FAIL"
                   for r in (st.get("blockedRunTests") or {}).get(
                       "results", []))
    ok = (r1.returncode == 1 and r2.returncode == 1
          and blocked.get("consecutive") == 2 and s01_fail
          and db_hash(home) == h1)
    report("W06", ok, f"blokir deterministik x2: exit {r1.returncode}/"
                      f"{r2.returncode}, blocked={blocked}, S01 FAIL "
                      f"tercatat={s01_fail}")


def w07():
    state = make_state("2026-11-15", 14)
    home = make_home(state, "w07")
    # (a) lock terpegang proses lain -> exit 3
    holder = subprocess.Popen(
        [sys.executable, "-c",
         "import fcntl, time; "
         f"fh = open(r'{home}/sync.lock', 'a+'); "
         "fcntl.flock(fh, fcntl.LOCK_EX); time.sleep(20)"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    import time as _t
    _t.sleep(1.0)
    env = {**os.environ, "SYNC_LOCK_WAIT": "2"}
    r_busy = run_sync(home, "2026-11-28T12:00:00+07:00", extra_env=env)
    holder.terminate(); holder.wait(timeout=10)
    # (b) lock yatim (pid mati, tua) -> takeover tercatat, run sukses
    import json as _j
    (home / "sync.lock").write_text(_j.dumps(
        {"pid": 999999, "startedAt": "2026-11-28T10:00:00+07:00",
         "syncId": 1}), encoding="utf-8")
    r_ok = run_sync(home, "2026-11-28T12:30:00+07:00")
    takeover1 = status(home).get("lockTakeover")
    lock_after = (home / "sync.lock").read_text(encoding="utf-8")
    # (c) run berikutnya: lock sudah dilepas bersih -> tanpa takeover
    r_ok2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    takeover2 = status(home).get("lockTakeover")
    ok = (r_busy.returncode == 3 and r_ok.returncode == 0
          and bool(takeover1) and lock_after.strip() == ""
          and r_ok2.returncode == 0 and takeover2 is None)
    report("W07", ok, f"lock: sibuk exit={r_busy.returncode}, takeover yatim="
                      f"{takeover1!r}, isi lock sesudah run={lock_after!r}, "
                      f"takeover run bersih={takeover2!r}")


def w08():
    state = make_state("2026-11-15", 14)
    home = make_home(state, "w08")
    r1 = run_sync(home, "2026-11-28T12:00:00+07:00")
    h1 = db_hash(home)
    p = home / "sync.py"
    data = bytearray(p.read_bytes())
    data[100] = (data[100] + 1) % 256
    p.write_bytes(bytes(data))
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    err = status(home).get("error") or ""
    ok = (r1.returncode == 0 and r2.returncode == 1
          and "manifest" in err.lower() and db_hash(home) == h1)
    report("W08", ok, f"manifest: exit {r1.returncode}/{r2.returncode}, "
                      f"error={err[:80]!r}")


def _canonical_snapshot(home):
    snap = json.loads((home / "snapshot.json").read_text(encoding="utf-8"))

    def strip(obj):
        if isinstance(obj, dict):
            # WP-10: syncLogEndpoints ikut dibuang dari hash
            # kanonis — daftar panggilan endpoint adalah metadata
            # run (sekelas syncLog), dan sejak SI-28(c)/D140-G
            # isinya SAH berbeda antara sinkron sapuan-penuh
            # mingguan dan sinkron biasa; yang dinilai W10 adalah
            # determinisme ISI snapshot.
            return {k: strip(v) for k, v in obj.items()
                    if k not in ("ranAt", "durationMs", "syncLog",
                                 "pipelineTests", "syncGate",
                                 "syncLogEndpoints")}
        if isinstance(obj, list):
            return [strip(v) for v in obj]
        return obj

    return hashlib.sha256(json.dumps(
        strip(snap), sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def w10():
    state = make_state("2026-11-15", 14)
    home = make_home(state, "w10")
    r1 = run_sync(home, "2026-11-28T12:00:00+07:00")
    h1 = _canonical_snapshot(home)
    r2 = run_sync(home, "2026-11-28T12:00:00+07:00")
    h2 = _canonical_snapshot(home)
    counts2 = status(home).get("counts") or {}
    ok = (r1.returncode == 0 and r2.returncode == 0 and h1 == h2
          and counts2.get("changed") == 0)
    report("W10", ok, f"dua sinkron identik: hash kanonis sama={h1 == h2}, "
                      f"counts run2={counts2}")


def w13():
    state = make_state("2026-11-15", 14)
    home = make_home(state, "w13")
    r1 = run_sync(home, "2026-11-28T12:00:00+07:00")
    conn = db(home)
    conn.execute("DELETE FROM daily WHERE date = '2026-11-25'")
    conn.commit(); conn.close()
    st = read_state(home)
    del st["days"]["2026-11-25"]  # hilang juga di Garmin
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    st2 = status(home)
    missing = (st2.get("missingRecords") or {}).get("dates") or []
    ok_block = (r2.returncode == 1 and st2.get("gate") == "blokir"
                and "2026-11-25" in missing)
    # sembuh: tanggal kembali di Garmin -> sinkron berikutnya lulus
    st["days"]["2026-11-25"] = make_day()
    write_state(home, st)
    r3 = run_sync(home, "2026-11-28T14:00:00+07:00")
    report("W13", ok_block and r3.returncode == 0,
           f"record hilang -> G01 blokir menyebut {missing}; "
           f"sembuh exit={r3.returncode}")


# ---------------- skenario baru 0.5c ----------------

def w14():
    state = make_state("2026-11-16", 17, day_overrides={
        "2026-11-28": {"measurable_awake_s": 7200}})  # unggahan terlambat
    home = make_home(state, "w14")
    r1 = run_sync(home, "2026-11-29T00:30:00+07:00")
    conn = db(home)
    s1 = conn.execute("SELECT status_siang FROM completeness"
                      " WHERE date = '2026-11-28'").fetchone()[0]
    conn.close()
    st = read_state(home)
    st["days"]["2026-11-28"]["measurable_awake_s"] = 36000  # data penuh tiba
    write_state(home, st)
    r2 = run_sync(home, "2026-11-29T06:00:00+07:00")
    conn = db(home)
    s2 = conn.execute("SELECT status_siang FROM completeness"
                      " WHERE date = '2026-11-28'").fetchone()[0]
    hist = conn.execute("SELECT COUNT(*) FROM completeness_history"
                        " WHERE date = '2026-11-28' AND dimensi = 'siang'"
                        ).fetchone()[0]
    fin = conn.execute("SELECT status FROM date_finality"
                       " WHERE date = '2026-11-28'").fetchone()[0]
    conn.close()
    run_sync(home, "2026-12-02T06:00:00+07:00")
    run_sync(home, "2026-12-02T07:00:00+07:00")
    conn = db(home)
    fin2 = conn.execute("SELECT status FROM date_finality"
                        " WHERE date = '2026-11-28'").fetchone()[0]
    hist_fin = conn.execute("SELECT COUNT(*) FROM finality_history"
                            " WHERE date = '2026-11-28'"
                            " AND status_baru = 'FINAL'").fetchone()[0]
    conn.close()
    ok = (r1.returncode == 0 and r2.returncode == 0 and s1 == "PARSIAL"
          and s2 == "STANDAR" and hist >= 1 and fin == "SEMENTARA"
          and fin2 == "FINAL" and hist_fin >= 1)
    report("W14", ok, f"unggahan terlambat: siang {s1}->{s2}, riwayat={hist}, "
                      f"finalitas {fin}->(2 sinkron stabil + 48j) {fin2}")


def w15():
    acts = [{"id": 9001, "start": "2026-11-25 07:00:00", "type": "running",
             "duration_s": 1800, "distance_m": 5000, "avg_hr": 150,
             "max_hr": 170}]
    state = make_state("2026-11-15", 14, activities=acts)
    home = make_home(state, "w15")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    conn = db(home)
    p1 = conn.execute("SELECT proksi1_jam FROM completeness"
                      " WHERE date = '2026-11-25'").fetchone()[0]
    conn.close()
    st = read_state(home)
    st["activities"][0]["duration_s"] = 2400  # diedit di Garmin
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    conn = db(home)
    p2 = conn.execute("SELECT proksi1_jam FROM completeness"
                      " WHERE date = '2026-11-25'").fetchone()[0]
    dur = conn.execute("SELECT duration_seconds FROM activities"
                       " WHERE id = 9001").fetchone()[0]
    conn.close()
    counts = status(home).get("counts") or {}
    # Perbandingan acuan (pola R02): nilai tersimpan dibandingkan ke
    # konstanta acuan — selisih harus TERDETEKSI sebagai FAIL, bukan
    # disesuaikan diam-diam.
    ref_mismatch = (dur != 1800)
    ok = (r2.returncode == 0 and counts.get("changed", 0) >= 1
          and p2 != p1 and dur == 2400 and ref_mismatch)
    report("W15", ok, f"aktivitas diedit: counts={counts}, proksi1 "
                      f"{p1}->{p2}, durasi tersimpan={dur} (acuan 1800 -> "
                      "tes acuan FAIL sebagai PERINGATAN, tidak diganti)")


def w16():
    acts = [
        {"id": 9001, "start": "2026-11-25 07:00:00", "type": "running",
         "duration_s": 1800, "distance_m": 5000, "avg_hr": 150,
         "max_hr": 170},
        {"id": 9002, "start": "2026-11-26 07:00:00", "type": "running",
         "duration_s": 3600, "distance_m": 8000, "avg_hr": 145,
         "max_hr": 165},
        {"id": 9003, "start": "2026-11-27 07:00:00", "type": "running",
         "duration_s": 1200, "distance_m": 3000, "avg_hr": 140,
         "max_hr": 160},
    ]
    state = make_state("2026-11-15", 14, activities=acts)
    home = make_home(state, "w16")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    conn = db(home)
    p_before = conn.execute("SELECT proksi1_jam FROM completeness"
                            " WHERE date = '2026-11-26'").fetchone()[0]
    conn.close()
    st = read_state(home)
    st["activities"] = [a for a in st["activities"] if a["id"] != 9002]
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    conn = db(home)
    tomb1 = conn.execute("SELECT deleted_in_garmin FROM activities"
                         " WHERE id = 9002").fetchone()[0]
    abs1 = conn.execute("SELECT COUNT(*) FROM activity_absence"
                        " WHERE id = 9002").fetchone()[0]
    conn.close()
    r3 = run_sync(home, "2026-11-28T14:00:00+07:00")
    conn = db(home)
    tomb2, tst = conn.execute("SELECT deleted_in_garmin, tombstoned_at"
                              " FROM activities WHERE id = 9002").fetchone()
    total_act = conn.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
    p_after = conn.execute("SELECT proksi1_jam FROM completeness"
                           " WHERE date = '2026-11-26'").fetchone()[0]
    conn.close()
    ok = (r2.returncode == 0 and tomb1 == 0 and abs1 == 1
          and r3.returncode == 0 and tomb2 == 1 and tst is not None
          and total_act == 3 and p_after != p_before)
    report("W16", ok, f"tombstone: absen1 tombstone={tomb1} absensi={abs1}; "
                      f"absen2 tombstone={tomb2} pada {tst}; total baris "
                      f"aktivitas tetap {total_act} (G01 lulus); proksi1 "
                      f"{p_before}->{p_after} (keluar perhitungan)")


def w17():
    acts = [{"id": 9000 + i, "start": f"2026-11-{20 + i} 07:00:00",
             "type": "running", "duration_s": 1800, "distance_m": 5000,
             "avg_hr": 150, "max_hr": 170} for i in range(1, 5)]
    state = make_state("2026-11-15", 14, activities=acts)
    home = make_home(state, "w17a")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    h1 = db_hash(home)
    st = read_state(home)
    st["activities"] = st["activities"][:1]  # 3 hilang sekaligus
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    ok_a = r2.returncode == 1 and db_hash(home) == h1
    # (b) 1 record harian hilang
    home2 = make_home(make_state("2026-11-15", 14), "w17b")
    run_sync(home2, "2026-11-28T12:00:00+07:00")
    h2 = db_hash(home2)
    st2 = read_state(home2)
    del st2["days"]["2026-11-25"]
    write_state(home2, st2)
    r3 = run_sync(home2, "2026-11-28T13:00:00+07:00")
    ok_b = r3.returncode == 1 and db_hash(home2) == h2
    report("W17", ok_a and ok_b,
           f"3 aktivitas hilang -> exit {r2.returncode} (DB utuh: "
           f"{db_hash(home) == h1}); 1 harian hilang -> exit "
           f"{r3.returncode} (DB utuh: {db_hash(home2) == h2})")


def w18():
    home = make_home(make_state("2026-11-15", 14), "w18")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    h1 = db_hash(home)
    st = read_state(home)
    st["fail"] = {"/usersummary-service/v2/dailysummaries": 503}
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    st2 = status(home)
    ok = (r2.returncode == 1 and st2.get("failureClass") == "sesaat"
          and st2.get("retried") is True and db_hash(home) == h1)
    report("W18", ok, f"endpoint wajib 503: exit={r2.returncode}, kelas="
                      f"{st2.get('failureClass')}, retry={st2.get('retried')},"
                      f" DB utuh={db_hash(home) == h1}")


def w19():
    home = make_home(make_state("2026-11-15", 14), "w19")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    st = read_state(home)
    st["days"]["2026-11-20"]["omit"] = ["steps"]
    write_state(home, st)
    run_sync(home, "2026-11-28T13:00:00+07:00")
    conn = db(home)
    v1 = conn.execute("SELECT steps FROM daily"
                      " WHERE date = '2026-11-20'").fetchone()[0]
    pend = conn.execute("SELECT COUNT(*) FROM null_pending"
                        " WHERE date = '2026-11-20'"
                        " AND column_name = 'steps'").fetchone()[0]
    ev1 = conn.execute("SELECT COUNT(*) FROM null_events"
                       " WHERE date = '2026-11-20'"
                       " AND column_name = 'steps' AND event = 'ditahan'"
                       ).fetchone()[0]
    conn.close()
    run_sync(home, "2026-11-28T14:00:00+07:00")
    conn = db(home)
    v2 = conn.execute("SELECT steps FROM daily"
                      " WHERE date = '2026-11-20'").fetchone()[0]
    ev2 = conn.execute("SELECT COUNT(*) FROM null_events"
                       " WHERE date = '2026-11-20'"
                       " AND column_name = 'steps' AND event = 'diterima'"
                       ).fetchone()[0]
    alasan = conn.execute("SELECT alasan FROM metric_availability"
                          " WHERE date = '2026-11-20' AND metric = 'langkah'"
                          ).fetchone()[0]
    conn.close()
    ok = (v1 == 6000 and pend == 1 and ev1 >= 1 and v2 is None
          and ev2 >= 1 and alasan == "DIHAPUS_DI_GARMIN")
    report("W19", ok, f"null-guard: sinkron1 langkah={v1} (ditahan, pending="
                      f"{pend}); sinkron2 langkah={v2} (diterima), alasan="
                      f"{alasan}")


def w20():
    state = make_state("2026-11-15", 14, day_overrides={
        "2026-11-24": {"steps": 0, "bb_during_sleep": 0},
        "2026-11-25": {"omit": ["steps", "bb_during_sleep"]},
    })
    home = make_home(state, "w20")
    r = run_sync(home, "2026-11-28T12:00:00+07:00")
    conn = db(home)
    rows = {(x[0], x[1]): (x[2], x[3]) for x in conn.execute(
        "SELECT date, metric, tersedia, alasan FROM metric_availability"
        " WHERE metric IN ('langkah', 'bb')"
        " AND date IN ('2026-11-24', '2026-11-25')")}
    conn.close()
    ok = (r.returncode == 0
          and rows.get(("2026-11-24", "langkah")) == (1, "NOL_ASLI")
          and rows.get(("2026-11-24", "bb")) == (1, "NOL_ASLI")
          and rows.get(("2026-11-25", "langkah")) == (0, "TIDAK_DIPAKAI")
          and rows.get(("2026-11-25", "bb")) == (0, "TIDAK_DIPAKAI"))
    report("W20", ok, f"nol vs absen: {rows}")


def w21():
    state = make_state("2026-11-11", 14)  # ..24 Nov saja (jam tak tersinkron)
    home = make_home(state, "w21")
    run_sync(home, "2026-11-24T12:00:00+07:00")
    st = read_state(home)
    for i in range(25, 30):
        st["days"][f"2026-11-{i}"] = make_day()
    write_state(home, st)
    r2 = run_sync(home, "2026-11-29T12:00:00+07:00")
    conn = db(home)
    n = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    conn.close()
    ok = r2.returncode == 0 and n == 19
    report("W21", ok, f"5 hari masuk sekaligus: total daily={n} (exit "
                      f"{r2.returncode})")


def w22():
    home = make_home(make_state("2026-10-20", 40), "w22")  # ..28 Nov
    run_sync(home, "2026-11-28T12:00:00+07:00")
    run_sync(home, "2026-11-28T13:00:00+07:00")
    run_sync(home, "2026-11-28T14:00:00+07:00")
    out = py_eval(home, """
import json, sqlite3
import completeness
from history_store import final_dates, connect
conn = connect()
fin = final_dates(conn)
s = completeness.summary_payload(conn, today_str="2026-11-28")
hist_total = sum(s["histogram"]["kerja"]) + sum(s["histogram"]["pekan"])
n_fin_pakai = conn.execute(
    "SELECT COUNT(*) FROM completeness WHERE jam_pakai_bangun IS NOT NULL"
).fetchone()[0]
n_fin_only = sum(1 for (d,) in conn.execute(
    "SELECT date FROM completeness WHERE jam_pakai_bangun IS NOT NULL")
    if d in fin)
_usulan, pendukung = completeness.propose_thresholds(
    conn, completeness.load_thresholds())
print(json.dumps({"nFinal": len(fin), "histTotal": hist_total,
                  "nSemua": n_fin_pakai, "nFinalSaja": n_fin_only,
                  "nHariUsulan": pendukung["nHari"],
                  "profilN": s["profile"]["nKerja"] + s["profile"]["nPekan"]}))
""")
    v = json.loads(out)
    ok = (v["nFinal"] > 0 and v["histTotal"] == v["nFinalSaja"]
          and v["histTotal"] < v["nSemua"]
          and v["nHariUsulan"] == v["nFinalSaja"])
    report("W22", ok, f"konsumen FINAL-saja: FINAL={v['nFinal']}, histogram="
                      f"{v['histTotal']} (semua hari={v['nSemua']}), nHari "
                      f"usulan={v['nHariUsulan']}")


def w23():
    state = make_state("2026-11-15", 14, day_overrides={
        "2026-11-25": {"sleep_s": 7200}})  # tidur pendek -> penanda
    home = make_home(state, "w23")
    run_sync(home, "2026-11-28T12:00:00+07:00")
    py_eval(home, """
import completeness
from history_store import connect
conn = connect()
completeness.recompute(conn, fetch=False, today_str="2026-11-28")
completeness.apply_confirmation(
    conn, "2026-11-25", "tidur_pendek", "acara malam", tepat=False,
    status_malam_baru="LENGKAP")
row = conn.execute("SELECT aktif, data_hash FROM confirmations"
                   " WHERE date = '2026-11-25'").fetchone()
assert row[0] == 1 and row[1], "konfirmasi harus aktif ber-hash"
""")
    st = read_state(home)
    st["days"]["2026-11-25"]["sleep_s"] = 9000  # data berubah, tetap < 3 jam
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    conn = db(home)
    aktif = conn.execute("SELECT aktif FROM confirmations"
                         " WHERE date = '2026-11-25'").fetchone()[0]
    hist = conn.execute("SELECT COUNT(*) FROM completeness_history"
                        " WHERE date = '2026-11-25'"
                        " AND sumber = 'konfirmasi-kedaluwarsa'"
                        ).fetchone()[0]
    status_m, status_asli = conn.execute(
        "SELECT status_malam, status_malam_asli FROM completeness"
        " WHERE date = '2026-11-25'").fetchone()
    conn.close()
    out = py_eval(home, """
import json, completeness
from history_store import connect
s = completeness.summary_payload(connect(), today_str="2026-11-28")
print(json.dumps([q["date"] for q in s["confirmationQueue"]]))
""")
    queue = json.loads(out)
    # Kontrak B4: sesudah kedaluwarsa, status efektif = status aturan
    # (status_malam_asli), bukan lagi nilai override. Pada fixture ini
    # keempat metrik malam tersedia, jadi status aturan memang LENGKAP —
    # sama dengan nilai override; penegasan lama "status != LENGKAP"
    # terbukti salah kontrak (mengasumsikan status aturan != override)
    # dan diganti perbandingan terhadap status aturan yang dihitung
    # independen oleh pipeline.
    ok = (r2.returncode == 0 and aktif == 0 and hist >= 1
          and status_m == status_asli and "2026-11-25" in queue)
    report("W23", ok, f"konfirmasi kedaluwarsa: aktif={aktif}, riwayat "
                      f"kedaluwarsa={hist}, status kembali={status_m} "
                      f"(aturan={status_asli}), "
                      f"antrean memuat 2026-11-25: {'2026-11-25' in queue}")


def w24():
    home = make_home(make_state("2026-11-20", 3), "w24")
    out = py_eval(home, """
import json
from datetime import date, timedelta
import completeness
from history_store import connect
conn = connect()
completeness.ensure_tables(conn)
today = date(2026, 11, 28)
# 25 hari jendela: 10 berpenanda pola_menyimpang (40%)
for i in range(25):
    d = (today - timedelta(days=25 - i)).isoformat()
    pen = json.dumps([{"jenis": "pola_menyimpang", "detail": "x"}]) \\
        if i < 10 else "[]"
    conn.execute("INSERT OR REPLACE INTO completeness (date, penanda,"
                 " jam_pakai_bangun) VALUES (?, ?, 10.0)", (d, pen))
conn.execute("INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
             " thresholds_kandidat, status) VALUES"
             " ('2026-10-28T00:00:00+07:00', 'usulan_awal', '{}', '{}',"
             " 'diterapkan')")
conn.commit()
events = completeness.advance_calibration(conn, "2026-11-28")
n_ditunda = conn.execute("SELECT COUNT(*) FROM calibration"
                         " WHERE status = 'ditunda'").fetchone()[0]
n_shadow = conn.execute("SELECT COUNT(*) FROM calibration"
                        " WHERE status = 'shadow'").fetchone()[0]
print(json.dumps({"events": events, "ditunda": n_ditunda,
                  "shadow": n_shadow}))
""")
    v = json.loads(out)
    ok = v["ditunda"] == 1 and v["shadow"] == 0 and len(v["events"]) >= 1
    report("W24", ok, f"pengaman liburan: 40% pola_menyimpang -> ditunda="
                      f"{v['ditunda']}, shadow={v['shadow']}, "
                      f"events={v['events']}")


def w25():
    state = make_state("2026-12-19", 14)  # ..1 Jan 2027
    home = make_home(state, "w25")
    r = run_sync(home, "2027-01-01T12:00:00+07:00")
    snap = json.loads((home / "snapshot.json").read_text(encoding="utf-8"))
    im = snap["atAGlance"]["intensityMinutes"]
    dates = [d["date"] for d in im["days"]]
    expect = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
              "2027-01-01", "2027-01-02", "2027-01-03"]
    ok = (r.returncode == 0 and im["weekStart"] == "2026-12-28"
          and dates == expect and snap["rangeEnd"] == "2027-01-01")
    report("W25", ok, f"pekan ISO 2026-W53: weekStart={im['weekStart']}, "
                      f"hari={dates}, rangeEnd={snap['rangeEnd']} "
                      "(label ISO selalu bertahun)")


def w26():
    state = make_state("2026-11-15", 14)  # ..28 Nov
    home = make_home(state, "w26")
    r = run_sync(home, "2026-11-28T22:00:00+07:00")
    snap = json.loads((home / "snapshot.json").read_text(encoding="utf-8"))
    flags = {d["date"]: (d.get("completeness") or {}).get("berjalan")
             for d in snap["days"]}
    conn = db(home)
    stored = conn.execute("SELECT status_malam, status_siang FROM completeness"
                          " WHERE date = '2026-11-28'").fetchone()
    conn.close()

    def tampil_berjalan(d, flag, client_today):
        # Kontrak tampilan B3 (render Space menyusul oleh agen induk):
        # BERJALAN hanya bila flag payload benar DAN tanggal = hari ini
        # di klien.
        return bool(flag) and d == client_today

    ok = (r.returncode == 0 and flags.get("2026-11-28") is True
          and all(v is False for d, v in flags.items() if d != "2026-11-28")
          and stored[0] != "BERJALAN" and stored[1] != "BERJALAN"
          and tampil_berjalan("2026-11-28", flags["2026-11-28"],
                              "2026-11-29") is False
          and tampil_berjalan("2026-11-28", flags["2026-11-28"],
                              "2026-11-28") is True)
    report("W26", ok, f"kontrak berjalan: flag hanya 2026-11-28={flags.get('2026-11-28')}, "
                      f"status tersimpan={tuple(stored)} (bukan BERJALAN); "
                      "snapshot 28 Nov dibuka 29 Nov -> tidak tampil BERJALAN")


# ---------------- skenario 0.5b yang dipulihkan (Step 0.5c) ----------------
# Registri sempat kehilangan W01, W03, W04, W05, W09, W12, dan C1 saat
# berkas harness tertimpa kloning ulang di awal Step 0.5c. Ketujuhnya
# dibangun ulang dari deskripsi Step 0.5b terhadap infrastruktur mock
# saat ini (mock diperluas seperlunya: fail_once + leak).

FAKE_JWT = ("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
            ".eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6Imhhcm5lc3MifQ"
            ".SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJVadQssw5c")


def _snapshot(home):
    p = home / "snapshot.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def w01():
    home = make_home(make_state("2026-11-15", 14), "w01")
    asof = "2026-11-28T12:00:00+07:00"
    r = run_sync(home, asof)
    st = status(home)
    snap = _snapshot(home)
    ok = (r.returncode == 0 and st.get("asOf") == asof
          and snap.get("asOf") == asof
          and snap.get("generatedForDate") == "2026-11-28")
    report("W01", ok, f"satu asOf per run: status={st.get('asOf')}, "
                      f"snapshot={snap.get('asOf')}, generatedForDate="
                      f"{snap.get('generatedForDate')}")


def w03():
    home = make_home(make_state("2026-11-15", 14), "w03")
    asof = "2026-11-28T23:59:00+07:00"
    r = run_sync(home, asof)
    snap = _snapshot(home)
    ok = (r.returncode == 0 and snap.get("asOf") == asof
          and snap.get("generatedForDate") == "2026-11-28")
    report("W03", ok, f"run 23:59 melewati tengah malam: asOf tetap "
                      f"{snap.get('asOf')}, generatedForDate="
                      f"{snap.get('generatedForDate')}")


def w04():
    home = make_home(make_state("2026-11-15", 14), "w04")
    r = run_sync(home, "2026-11-28T06:29:20+07:00", trigger="otomatis")
    conn = db(home)
    trig = conn.execute("SELECT trigger_source FROM sync_log"
                        " ORDER BY id DESC LIMIT 1").fetchone()[0]
    conn.close()
    ok = r.returncode == 0 and trig == "otomatis"
    report("W04", ok, f"cron 40 detik lebih awal diterima: exit="
                      f"{r.returncode}, trigger tercatat={trig}")


def w05():
    state = make_state("2026-11-17", 14)  # 17..30 Nov
    state["days"]["2026-12-01"] = make_day()
    home = make_home(state, "w05")
    r = run_sync(home, "2026-12-01T06:00:00+07:00")
    snap = _snapshot(home)
    conn = db(home)
    n = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
    conn.close()
    ok = (r.returncode == 0
          and snap.get("generatedForDate") == "2026-12-01"
          and snap.get("rangeStart") == "2026-11-18"
          and snap.get("rangeEnd") == "2026-12-01" and n == 15)
    report("W05", ok, f"pergantian bulan: generatedForDate="
                      f"{snap.get('generatedForDate')}, jendela "
                      f"{snap.get('rangeStart')}..{snap.get('rangeEnd')}, "
                      f"daily={n}")


def w09():
    home = make_home(make_state("2026-11-15", 14), "w09")
    r1 = run_sync(home, "2026-11-28T12:00:00+07:00")
    st = read_state(home)
    st["fail"] = {"/usersummary-service/v2/dailysummaries": 503}
    st["leak"] = FAKE_JWT
    write_state(home, st)
    r2 = run_sync(home, "2026-11-28T13:00:00+07:00")
    st2 = status(home)
    status_text = (home / "sync_status.json").read_text(encoding="utf-8")
    snap_text = (home / "snapshot.json").read_text(encoding="utf-8")
    conn = db(home)
    log_text = " ".join(str(r[0] or "") for r in conn.execute(
        "SELECT error FROM sync_log"))
    conn.close()
    bersih = (FAKE_JWT not in status_text and FAKE_JWT not in snap_text
              and FAKE_JWT not in log_text)
    teredaksi = "[JWT]" in status_text
    ok = (r1.returncode == 0 and r2.returncode == 1
          and st2.get("failureClass") == "sesaat" and bersih and teredaksi)
    report("W09", ok, f"redaksi D25: JWT palsu di stderr helper; run "
                      f"gagal sesaat={st2.get('failureClass')}, token "
                      f"absen dari status/snapshot/log={bersih}, "
                      f"placeholder [JWT] tercatat={teredaksi}")


def w12():
    home = make_home(make_state("2026-11-15", 14), "w12")
    codes = []
    for i in range(14):
        r = run_sync(home, f"2026-11-28T{i:02d}:00:00+07:00")
        codes.append(r.returncode)
    ok = all(c == 0 for c in codes)
    report("W12", ok, f"14 run berurutan: exit codes={codes}")


def c1():
    state = make_state("2026-11-15", 14)
    state["fail_once"] = {"/usersummary-service/v2/dailysummaries": 503}
    home = make_home(state, "c1")
    r = run_sync(home, "2026-11-28T12:00:00+07:00")
    st = status(home)
    # Kontrak C1 (0.5b): gangguan sesaat tercatat sebagai retried +
    # failureClass 'sesaat', dan run akhirnya SUKSES terbit (gerbang
    # sync_status 'lulus'/'peringatan' — di harness data mock, tes Fakta
    # Acuan memang FAIL sebagai peringatan, jadi 'peringatan' wajar).
    ok = (r.returncode == 0 and st.get("retried") is True
          and st.get("failureClass") == "sesaat"
          and st.get("status") == "sukses"
          and st.get("gate") in ("lulus", "peringatan"))
    report("C1", ok, f"503 sekali pada endpoint wajib: exit="
                     f"{r.returncode}, retried={st.get('retried')}, "
                     f"kelas={st.get('failureClass')}, "
                     f"status={st.get('status')}, gate={st.get('gate')}")


# ---------- Step 0.6a: susulan pagi (D26b) + A6 deterministik + NF1 ----

def _followup_eval(home, asof_iso, blocked=None):
    """Nilai followup.decide_followup atas keadaan DB home, dijalankan
    di proses terpisah dengan GARMIN_HOME/PYTHONPATH = home (py_eval),
    memakai salinan modul followup.py milik home itu sendiri."""
    code = (
        "import json, sqlite3\n"
        "from datetime import datetime\n"
        "import followup\n"
        "conn = sqlite3.connect('history.db')\n"
        f"state = followup.state_from_db(conn, '{asof_iso[:10]}')\n"
        "conn.close()\n"
        f"state['blocked'] = json.loads('{json.dumps(blocked)}')\n"
        "cfg = json.loads(open('config.json').read())\n"
        f"asof = datetime.fromisoformat('{asof_iso}')\n"
        "dec = followup.decide_followup(state, asof, cfg)\n"
        "out = {'dec': dec, 'sleep': state['sleep_today'],"
        " 'hrv': state['hrv_today'],"
        " 'attempts': state['attempts_today'],"
        " 'last_sync': state['last_sync_today'].isoformat()"
        " if state['last_sync_today'] else None}\n"
        "print(json.dumps(out))\n"
    )
    return json.loads(py_eval(home, code))


def f09():
    """F09 (0.6a): 06:30 tidur/HRV belum masuk + lastSync masih kemarin
    -> keputusan susulan MEMICU; run susulan diterima (gerbang lulus)
    dan S03 mengakui pemicu otomatis-susulan."""
    home = make_home(make_state("2026-11-14", 14), "f09")  # ..27 Nov
    r0 = run_sync(home, "2026-11-27T21:30:00+07:00", trigger="otomatis")
    assert r0.returncode == 0, f"sync dasar gagal: {r0.stdout[-400:]}"
    state = read_state(home)
    state["days"]["2026-11-28"] = make_day(
        sleep_s=None, hrv=None, last_sync="2026-11-27T14:30:00.000")
    write_state(home, state)
    ev = _followup_eval(home, "2026-11-28T06:30:00+07:00")
    assert ev["dec"]["perlu"] is True and ev["dec"]["berhenti"] is False, \
        f"keputusan harus memicu susulan: {ev}"
    r1 = run_sync(home, "2026-11-28T06:30:00+07:00",
                  trigger="otomatis-susulan")
    assert r1.returncode == 0, f"sync susulan gagal: {r1.stdout[-400:]}"
    conn = db(home)
    trig = conn.execute("SELECT trigger_source FROM sync_log ORDER BY id"
                        " DESC LIMIT 1").fetchone()[0]
    conn.close()
    st = status(home)
    out = py_eval(home, "import tests_pipeline, json\n"
                        "r = tests_pipeline.run_all()\n"
                        "print(json.dumps({t['id']: t['status']"
                        " for t in r['results']}))\n")
    s03 = json.loads(out).get("S03")
    ok = (trig == "otomatis-susulan" and bool(st.get("followupDecision"))
          and s03 == "PASS")
    report("F09", ok, f"keputusan={ev['dec']}, trigger tercatat={trig}, "
                      f"S03={s03}")


def f10():
    """F10 (0.6a): tidur + HRV hari ini sudah tersedia -> susulan
    BERHENTI (syarat a)."""
    home = make_home(make_state("2026-11-15", 14), "f10")  # ..28 Nov
    r0 = run_sync(home, "2026-11-28T06:30:00+07:00", trigger="otomatis")
    assert r0.returncode == 0, f"sync dasar gagal: {r0.stdout[-400:]}"
    ev = _followup_eval(home, "2026-11-28T07:00:00+07:00")
    ok = (ev["sleep"] and ev["hrv"] and ev["dec"]["berhenti"] is True
          and ev["dec"]["perlu"] is False
          and "sudah tersedia" in ev["dec"]["alasan"])
    report("F10", ok, f"keputusan={ev['dec']}")


def f11():
    """F11 (0.6a): lastSync melewati batas pagi tanpa tidur -> susulan
    BERHENTI (syarat b); sesudah lastSync melewati akhir hari tanggal
    itu, alasan ketiadaan tidur = TIDAK_DIPAKAI (A6 deterministik)."""
    home = make_home(make_state("2026-11-14", 14), "f11")  # ..27 Nov
    r0 = run_sync(home, "2026-11-27T21:30:00+07:00", trigger="otomatis")
    assert r0.returncode == 0, f"sync dasar gagal: {r0.stdout[-400:]}"
    state = read_state(home)
    state["days"]["2026-11-28"] = make_day(
        sleep_s=None, hrv=None, last_sync="2026-11-28T04:30:00.000")
    write_state(home, state)
    r1 = run_sync(home, "2026-11-28T11:35:00+07:00", trigger="otomatis")
    assert r1.returncode == 0, f"sync siang gagal: {r1.stdout[-400:]}"
    ev = _followup_eval(home, "2026-11-28T12:00:00+07:00")
    stop_ok = (ev["dec"]["berhenti"] is True
               and "batas" in ev["dec"]["alasan"])
    # Beat 2: unggahan 29 Nov pagi membuktikan jam aktif sesudah 28 Nov
    # berakhir -> ketiadaan 28 Nov menjadi TIDAK_DIPAKAI.
    state = read_state(home)
    state["days"]["2026-11-28"]["last_sync"] = "2026-11-29T01:00:00.000"
    state["days"]["2026-11-29"] = make_day()
    write_state(home, state)
    r2 = run_sync(home, "2026-11-29T08:05:00+07:00", trigger="otomatis")
    assert r2.returncode == 0, f"sync 29 gagal: {r2.stdout[-400:]}"
    conn = db(home)
    alasan = conn.execute(
        "SELECT alasan FROM metric_availability WHERE date = '2026-11-28'"
        " AND metric = 'tidur'").fetchone()
    conn.close()
    ok = stop_ok and alasan is not None and alasan[0] == "TIDAK_DIPAKAI"
    report("F11", ok, f"berhenti={ev['dec']}, alasan tidur 28 Nov="
                      f"{alasan[0] if alasan else None}")


def f12():
    """F12 (0.6a): batas percobaan susulan (maksPercobaan=4) tercapai ->
    BERHENTI dan tercatat (percobaanHariIni di followupDecision)."""
    home = make_home(make_state("2026-11-14", 14), "f12")  # ..27 Nov
    r0 = run_sync(home, "2026-11-27T21:30:00+07:00", trigger="otomatis")
    assert r0.returncode == 0, f"sync dasar gagal: {r0.stdout[-400:]}"
    state = read_state(home)
    state["days"]["2026-11-28"] = make_day(
        sleep_s=None, hrv=None, last_sync="2026-11-27T14:30:00.000")
    write_state(home, state)
    for jam in ("06:30", "07:00", "07:30", "08:00"):
        r = run_sync(home, f"2026-11-28T{jam}:00+07:00",
                     trigger="otomatis-susulan")
        assert r.returncode == 0, f"susulan {jam} gagal: {r.stdout[-300:]}"
    fd = status(home).get("followupDecision") or {}
    ev = _followup_eval(home, "2026-11-28T08:30:00+07:00")
    ok = (fd.get("percobaanHariIni") == 4 and ev["attempts"] == 4
          and ev["dec"]["berhenti"] is True
          and "batas percobaan" in ev["dec"]["alasan"])
    report("F12", ok, f"followupDecision={fd}, keputusan={ev['dec']}")


def f13():
    """F13 (0.6a): gerbang blokir persisten aktif -> susulan DITAHAN
    dengan alasan menyebut blokir (D22), termasuk pada followupDecision
    yang diterbitkan run terblokir itu sendiri. Blokir ditimbulkan
    dengan cara W13: satu record hilang dari Garmin -> G01 BLOKIR."""
    home = make_home(make_state("2026-11-15", 14), "f13")  # ..28 Nov
    r1 = run_sync(home, "2026-11-28T06:30:00+07:00", trigger="otomatis")
    assert r1.returncode == 0, f"sync dasar gagal: {r1.stdout[-400:]}"
    conn = db(home)
    conn.execute("DELETE FROM daily WHERE date = '2026-11-25'")
    conn.commit()
    conn.close()
    state = read_state(home)
    del state["days"]["2026-11-25"]
    write_state(home, state)
    r2 = run_sync(home, "2026-11-28T07:00:00+07:00", trigger="otomatis")
    assert r2.returncode == 1, \
        f"sync dengan record hilang harus diblokir: {r2.returncode}"
    st = status(home)
    fd = st.get("followupDecision") or {}
    ev = _followup_eval(home, "2026-11-28T07:30:00+07:00",
                        blocked=st.get("blocked"))
    ok = (bool(st.get("blocked")) and fd.get("ditahan") is True
          and "blokir" in fd.get("alasan", "")
          and ev["dec"]["ditahan"] is True
          and ev["dec"]["perlu"] is False
          and "blokir" in ev["dec"]["alasan"])
    report("F13", ok, f"followupDecision={fd}, keputusan={ev['dec']}")


def a6b():
    """A6b (0.6a): tanggal > 2 hari dari asOf yang lastSync-nya SEBELUM
    akhir harinya -> BELUM_TERSINKRON, bukan TIDAK_DIPAKAI (aturan
    cadangan jarak <= 2 hari diganti penentuan lastSync deterministik;
    bandingkan W20 untuk sisi TIDAK_DIPAKAI)."""
    state = make_state(
        "2026-11-15", 14,
        day_overrides={"2026-11-25": {
            "sleep_s": None, "hrv": None, "omit": ["bb_during_sleep"],
            "last_sync": "2026-11-25T10:00:00.000"}})  # 17:00 WIB
    home = make_home(state, "a6b")
    r = run_sync(home, "2026-11-28T12:00:00+07:00")
    assert r.returncode == 0, f"sync gagal: {r.stdout[-400:]}"
    conn = db(home)
    rows = dict(conn.execute(
        "SELECT metric, alasan FROM metric_availability"
        " WHERE date = '2026-11-25' AND tersedia = 0").fetchall())
    conn.close()
    ok = (rows.get("tidur") == "BELUM_TERSINKRON"
          and rows.get("hrv") == "BELUM_TERSINKRON")
    report("A6B", ok, f"alasan ketiadaan 25 Nov: {rows}")


def nf1():
    """NF1 (0.6a): bukti perbaikan newlyFinal — sync.py memanggil
    update_finality DUA kali per run; ringkasan panggilan KEDUA harus
    tetap memuat tanggal yang bertransisi pada run itu (dibaca dari
    finality_history per sync_id), bukan []."""
    home = make_home(make_state("2026-11-15", 14), "nf1")  # ..28 Nov
    r = run_sync(home, "2026-11-28T12:00:00+07:00")
    assert r.returncode == 0, f"sync gagal: {r.stdout[-400:]}"
    out = py_eval(home, (
        "import json\n"
        "from datetime import datetime\n"
        "from zoneinfo import ZoneInfo\n"
        "import history_store as hs\n"
        "conn = hs.connect()\n"
        "conn.execute(\"UPDATE date_finality SET status = 'SEMENTARA',"
        " stable_streak = 1, finalized_at = NULL"
        " WHERE date = '2026-11-20'\")\n"
        "conn.commit()\n"
        "asof = datetime(2026, 11, 28, 12, 0,"
        " tzinfo=ZoneInfo('Asia/Jakarta'))\n"
        "hs.update_finality(conn, asof, seq=9000, sync_id=9000)\n"
        "conn.execute(\"UPDATE date_finality SET status = 'SEMENTARA',"
        " stable_streak = 1, finalized_at = NULL"
        " WHERE date = '2026-11-20'\")\n"
        "conn.commit()\n"
        "r1 = hs.update_finality(conn, asof, seq=9001, sync_id=9001)\n"
        "r2 = hs.update_finality(conn, asof, seq=9001, sync_id=9001)\n"
        "conn.close()\n"
        "print(json.dumps({'r1': r1['newlyFinal'],"
        " 'r2': r2['newlyFinal']}))\n"))
    res = json.loads(out)
    ok = "2026-11-20" in res["r1"] and "2026-11-20" in res["r2"]
    report("NF1", ok, f"newlyFinal panggilan 1={res['r1']}, "
                      f"panggilan 2={res['r2']}")


SCENARIOS = {
    "W01": w01, "W02": w02, "W03": w03, "W04": w04, "W05": w05,
    "W06": w06, "W07": w07, "W08": w08, "W09": w09, "W10": w10,
    "W12": w12, "W13": w13, "W14": w14, "W15": w15, "W16": w16,
    "W17": w17, "W18": w18, "W19": w19, "W20": w20, "W21": w21,
    "W22": w22, "W23": w23, "W24": w24, "W25": w25, "W26": w26,
    "C1": c1,
    # Step 0.6a: susulan pagi + A6 deterministik + bukti newlyFinal.
    "F09": f09, "F10": f10, "F11": f11, "F12": f12, "F13": f13,
    "A6B": a6b, "NF1": nf1,
}


def main():
    wanted = sys.argv[1:] or list(SCENARIOS)
    for wid in wanted:
        fn = SCENARIOS.get(wid)
        if fn is None:
            report(wid, False, "skenario tidak dikenal")
            continue
        try:
            fn()
        except Exception as e:
            report(wid, False, f"error: {type(e).__name__}: {e}")
    n_ok = sum(1 for _, ok, _ in RESULTS if ok)
    print(f"\nHARNESS W: {n_ok}/{len(RESULTS)} PASS")
    return 0 if n_ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
