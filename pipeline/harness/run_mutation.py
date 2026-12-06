#!/usr/bin/env python3
"""Harness MUTASI (Step 0.5c butir 4): untuk 7 tes BLOKIR (S01, K01,
G01–G04, C01) dan 6 tes mekanisme (E01, E02, S05, F08, L01, S06),
input FAIL dari tabel AUDIT_0.5b_RINGKASAN_FAIL dijalankan otomatis.

Dua tingkat:
1. Tingkat predikat/fixture: input FAIL diberikan langsung ke fungsi
   penjaga / tes dengan DB fixture — tes WAJIB melaporkan kegagalan.
2. Tingkat varian rusak: salinan kode di folder temp DIMUTASI agar
   penjaganya buta (gerbang mengabaikan blokir, lock tidak mengunci,
   S01 kembali hitungan persis, helper selalu exit 0) — tes WAJIB
   FAIL pada varian rusak dan PASS pada kontrol tak bermutasi.

Satu saja tes yang tetap PASS pada input FAIL-nya = harness gagal
(deploy dibatalkan oleh deploy_tools gate). Tanpa jaringan; E01
memakai stub server lokal seperti tes aslinya.
"""
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PIPELINE = Path(os.environ.get("HARNESS_PIPELINE_DIR") or HERE.parent)
sys.path.insert(0, str(PIPELINE))

RESULTS = []


def report(mid, ok, detail):
    RESULTS.append((mid, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'} MUT-{mid}: {detail}", flush=True)


# ---------- tingkat 1: predikat & fixture ----------

def mut_s01():
    # WP-10: _s06_conn/s01_checks pindah ke suite hermetik
    # (WP-3 D172-G + penguraian WP-7) — impor dari sana.
    import tests_hermetik as T
    conn = T._s06_conn(59, 31, "2026-11-28")
    clean, _ = T.s01_checks(conn, "2026-11-29")
    conn.execute("INSERT INTO daily VALUES ('2026-11-30', 100)")
    bad, _ = T.s01_checks(conn, "2026-11-29")
    ok = T._s06_all_ok(clean) and not T._s06_all_ok(bad)
    report("S01", ok, "tanggal masa depan -> s01_checks tidak lolos; "
                      "kontrol bersih lolos")


def mut_k01():
    import sync as S
    planted = [("snapshot uji",
                "Authorization: Bearer abcdefghij.klmnopqrst.uvwxyz123 "
                "dan token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
                "eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMe")]
    clean = [("snapshot uji", "teks biasa tanpa rahasia")]
    ok = len(S.scan_credentials(planted)) >= 1 \
        and len(S.scan_credentials(clean)) == 0
    report("K01", ok, "JWT/Bearer tertanam -> terdeteksi; teks bersih -> "
                      "tidak ada temuan")


def mut_g01():
    import sync as S
    fails = S.check_g01_counts(2, 1, 3, 2, {"days": 3, "activities": 2})
    ok_fails = S.check_g01_counts(3, 2, 3, 2, {"days": 3, "activities": 2})
    report("G01", bool(fails) and not ok_fails,
           f"jumlah turun -> {len(fails)} kegagalan; sama -> lolos")


def mut_g02():
    import sync as S
    cand = {"generatedForDate": "2026-11-27", "rangeEnd": "2026-11-27",
            "days": []}
    bad = S.check_g02_date(cand, "2026-11-28")
    good = S.check_g02_date(
        {"generatedForDate": "2026-11-28", "rangeEnd": "2026-11-28",
         "days": []}, "2026-11-28")
    report("G02", bool(bad) and good is None,
           "snapshot basi (kemarin) -> gagal; segar -> lolos")


def mut_g03():
    import sync as S
    digest = {"2026-11-28": {"steps": 100, "restingHeartRate": 50,
                             "stressAvg": 30, "sleepSeconds": 20000,
                             "sleepScore": 80, "hrvLastNightAvg": 70,
                             "bodyBatteryMax": 90}}
    day = {"date": "2026-11-28", "steps": 100, "restingHeartRate": 50,
           "stressAvg": 30, "sleepSeconds": 20000, "sleepScore": 80,
           "hrvLastNightAvg": 70, "bodyBatteryMax": 90}
    bad_day = dict(day, steps=999)
    bad = S.check_g03_digest({"days": [bad_day]}, digest)
    good = S.check_g03_digest({"days": [day]}, digest)
    report("G03", bool(bad) and good is None,
           "digest beda 1 field -> gagal; sama -> lolos")


def mut_g04():
    import sync as S
    days = [{"date": f"2026-11-{d:02d}"} for d in range(15, 29)]
    good = S.check_g04_window({"days": days, "rangeStart": "2026-11-15",
                               "rangeEnd": "2026-11-28"})
    bad = S.check_g04_window({"days": days[:13],
                              "rangeStart": "2026-11-15",
                              "rangeEnd": "2026-11-28"})
    report("G04", bool(bad) and good is None,
           "jendela 13 hari -> gagal; 14 hari pas -> lolos")


def mut_c01():
    import history_store as hs
    import tests_pipeline as T
    tmp = Path(tempfile.mkdtemp(prefix="mut-c01-"))
    old = hs.DB_PATH
    hs.DB_PATH = tmp / "history.db"
    try:
        conn = hs.connect()
        import completeness
        completeness.ensure_tables(conn)
        for d in ("2026-11-26", "2026-11-27", "2026-11-28"):
            conn.execute("INSERT INTO daily (date, steps) VALUES (?, 100)",
                         (d,))
        for d in ("2026-11-26", "2026-11-27"):
            conn.execute("INSERT INTO completeness (date, status_malam,"
                         " status_siang) VALUES (?, 'LENGKAP', 'STANDAR')",
                         (d,))
        conn.commit()
        bad = T.test_c01(conn)
        conn.execute("INSERT INTO completeness (date, status_malam,"
                     " status_siang) VALUES ('2026-11-28', 'LENGKAP',"
                     " 'STANDAR')")
        conn.commit()
        good = T.test_c01(conn)
        conn.close()
    finally:
        hs.DB_PATH = old
    report("C01", bad["status"] == "FAIL" and good["status"] == "PASS",
           f"1 tanggal tanpa status -> C01 {bad['status']}; lengkap -> "
           f"{good['status']}")


def mut_f08():
    import sync as S
    import tests_pipeline as T
    orig = S.compute_missing_records
    try:
        S.compute_missing_records = lambda conn, manifest: {
            "dates": [], "activityIds": []}
        broken = T.test_f08(None)
    finally:
        S.compute_missing_records = orig
    good = T.test_f08(None)
    report("F08", broken["status"] == "FAIL" and good["status"] == "PASS",
           f"compute_missing_records dibutakan -> F08 {broken['status']}; "
           f"kontrol -> {good['status']}")


# ---------- tingkat 2: varian rusak di folder temp ----------

def _temp_copy(mutate=None):
    tmp = Path(tempfile.mkdtemp(prefix="mut-copy-"))
    for f in PIPELINE.glob("*.py"):
        shutil.copy2(f, tmp / f.name)
    shutil.copy2(PIPELINE / "config.json", tmp / "config.json")
    if mutate:
        mutate(tmp)
    return tmp


def _run_test_in(tmp, test_id, with_conn=False,
                 module="tests_pipeline"):
    if with_conn:
        code = (
            f"import json, sqlite3, {module} as T\n"
            "conn = sqlite3.connect(':memory:')\n"
            "conn.execute('CREATE TABLE daily (date TEXT)')\n"
            "conn.execute('CREATE TABLE activities (id INTEGER)')\n"
            f"r = T.{test_id}(conn)\n"
            "print(json.dumps({'status': r['status']}))\n")
    else:
        code = (
            f"import json, {module} as T\n"
            f"r = T.{test_id}(None)\n"
            "print(json.dumps({'status': r['status']}))\n")
    env = {**os.environ, "GARMIN_HOME": str(tmp), "PYTHONPATH": str(tmp)}
    env.pop("SYNC_ASOF", None)
    env.pop("GARMIN_SYNC_SEQ", None)
    r = subprocess.run([sys.executable, "-c", code], capture_output=True,
                       text=True, timeout=600, env=env, cwd=str(tmp))
    if r.returncode != 0:
        return f"CRASH: {r.stderr[-200:]}"
    return json.loads(r.stdout.strip().splitlines()[-1])["status"]


def mut_e01():
    def stub(tmp):
        (tmp / "garmin_helper.py").write_text(
            "#!/usr/bin/env python3\nimport json, sys\n"
            "print(json.dumps({}))\nsys.exit(0)\n", encoding="utf-8")
    tmp = _temp_copy(stub)
    broken = _run_test_in(tmp, "test_e01", with_conn=True)
    good = _run_test_in(_temp_copy(), "test_e01", with_conn=True)
    report("E01", broken == "FAIL" and good == "PASS",
           f"helper selalu exit 0 pada 401 -> E01 {broken}; kontrol -> "
           f"{good}")


def mut_e02_s05():
    def blind(tmp):
        # WP-10: badan sync kini di berkas bagian (WP-7);
        # E02/S05 di suite hermetik (WP-3).
        p = tmp / "sync_bagian_01.py"
        src = p.read_text(encoding="utf-8")
        assert "if blokir_failures:" in src
        p.write_text(src.replace("if blokir_failures:", "if False:",
                                 1), encoding="utf-8")
    tmp = _temp_copy(blind)
    b_e02 = _run_test_in(tmp, "test_e02", module="tests_hermetik")
    b_s05 = _run_test_in(tmp, "test_s05", module="tests_hermetik")
    ctl = _temp_copy()
    g_e02 = _run_test_in(ctl, "test_e02", module="tests_hermetik")
    g_s05 = _run_test_in(ctl, "test_s05", module="tests_hermetik")
    report("E02", b_e02 == "FAIL" and g_e02 == "PASS",
           f"gerbang buta blokir -> E02 {b_e02}; kontrol -> {g_e02}")
    report("S05", b_s05 == "FAIL" and g_s05 == "PASS",
           f"gerbang buta blokir -> S05 {b_s05}; kontrol -> {g_s05}")


def mut_l01():
    def nolock(tmp):
        p = tmp / "sync_bagian_01.py"  # WP-10: badan sync di bagian (WP-7)
        src = p.read_text(encoding="utf-8")
        needle = "fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)"
        assert needle in src
        p.write_text(src.replace(needle, "pass  # mutasi: tanpa flock", 1),
                     encoding="utf-8")
    tmp = _temp_copy(nolock)
    broken = _run_test_in(tmp, "test_l01")
    good = _run_test_in(_temp_copy(), "test_l01")
    report("L01", broken == "FAIL" and good == "PASS",
           f"acquire_lock tanpa flock -> L01 {broken}; kontrol -> {good}")


def mut_s06():
    def exact(tmp):
        # WP-10: s01_checks + test_s06 kini di suite hermetik.
        p = tmp / "tests_hermetik_bagian_02.py"
        src = p.read_text(encoding="utf-8")
        a, b = 'days_now >= good["days"]', 'acts_now >= good["activities"]'
        assert a in src and b in src
        src = src.replace(a, 'days_now == good["days"]').replace(
            b, 'acts_now == good["activities"]')
        p.write_text(src, encoding="utf-8")
    tmp = _temp_copy(exact)
    broken = _run_test_in(tmp, "test_s06", module="tests_hermetik")
    good = _run_test_in(_temp_copy(), "test_s06",
                        module="tests_hermetik")
    report("S06", broken == "FAIL" and good == "PASS",
           f"S01 kembali hitungan persis -> S06 {broken}; kontrol -> "
           f"{good}")


def main():
    for fn in (mut_s01, mut_k01, mut_g01, mut_g02, mut_g03, mut_g04,
               mut_c01, mut_f08, mut_e01, mut_e02_s05, mut_l01, mut_s06):
        try:
            fn()
        except Exception as e:
            report(fn.__name__, False, f"error: {type(e).__name__}: {e}")
    n_ok = sum(1 for _, ok, _ in RESULTS if ok)
    print(f"\nHARNESS MUTASI: {n_ok}/{len(RESULTS)} PASS")
    return 0 if n_ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
