# Bagian 01 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang nama modul
# tests_hermetik, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Lapisan tes HERMETIK (SI-10, D136-G) — tes perilaku inti pipeline
atas fixture yang DIBEKUKAN dari raw store, berjalan kapan pun tanpa
bergantung data live.

Lahir dari audit ulang sistem 2026-12-03 (W-01/E-22): seluruh suite
``tests_pipeline.py`` menilai KEADAAN hidup (history.db + snapshot
terbaru), sehingga setiap perubahan data yang sah terbaca sebagai
FAIL. Sesuai SI-10 kini ada dua lapisan yang terpisah dan terlabel:

- LAPISAN KEADAAN = ``tests_pipeline.py`` (145 tes): menilai data
  tersimpan sebagaimana adanya; tetap dijalankan gerbang sinkron
  persis seperti sebelumnya. Hasilnya adalah pemeriksaan keadaan,
  dilaporkan sebagai keadaan — bukan regresi kode.
- LAPISAN HERMETIK = berkas ini (H01..H06): menilai PERILAKU kode
  atas data tetap. Fixture ``harness/fixtures/fixture_hermetik_v1.json``
  adalah payload Garmin NYATA (jendela 2026-11-16..2026-11-29)
  yang dibekukan dari raw store oleh
  ``harness/bangun_fixture_hermetik.py`` (rekomendasi riset R&D:
  putar-ulang payload tersimpan). Tes di sini TIDAK membaca
  history.db/snapshot.json produksi: GARMIN_HOME diarahkan ke
  direktori sementara sejak sebelum impor modul pipeline.

Pemakaian: python3 tests_hermetik.py [--json-out berkas.json]
Keluar 0 bila semua tes PASS.
"""
import copy
import json
import os
import shutil
import sys
import tempfile
import time
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

# GARMIN_HOME sementara SEBELUM modul pipeline diimpor: lapisan ini
# tidak boleh menyentuh DB/snapshot produksi sama sekali. config.json
# disalin agar read_config berperilaku seperti produksi.
_TMP_HOME = Path(tempfile.mkdtemp(prefix="garmin-hermetik-"))
os.environ["GARMIN_HOME"] = str(_TMP_HOME)
shutil.copy2(HERE / "config.json", _TMP_HOME / "config.json")

FIXTURE_PATH = HERE / "harness" / "fixtures" / "fixture_hermetik_v1.json"
JENDELA = (date(2026, 11, 16), date(2026, 11, 29))

CFG_STANDAR = {"label": {"stres": [
    {"min": 0, "max": 25, "label": "Rest"},
    {"min": 26, "max": 50, "label": "Low"},
    {"min": 51, "max": 75, "label": "Medium"},
    {"min": 76, "max": 100, "label": "High"}]}}


def _muat_fixture():
    return json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))


def _buat_run_palsu(fx):
    """Pengganti backfill_history.run/run_soft: menjawab dari fixture
    beku, menyaring menurut rentang yang diminta pemanggil — meniru
    kontrak helper tanpa jaringan dan tanpa kredensial."""
    def _param(args):
        p = {}
        for i, a in enumerate(args):
            if a == "--param" and i + 1 < len(args):
                k, _, v = str(args[i + 1]).partition("=")
                p[k] = v
        return p

    def run(*args):
        path = str(args[1]) if len(args) > 1 else ""
        p = _param(args)
        mulai, akhir = p.get("startDate"), p.get("endDate")

        def dalam(tgl):
            return (not mulai or tgl >= mulai) and (not akhir or tgl <= akhir)

        if "dailysummaries" in path:
            return {"data": copy.deepcopy(
                [d for d in fx["daily"]["data"]
                 if dalam(d["calendarDate"])])}
        if "dailySleepSummariesByDate" in path:
            return copy.deepcopy(
                [s for s in fx["sleeps"] if dalam(s["calendarDate"])])
        if "/hrv/" in path:
            bagian = path.rstrip("/").split("/")
            m2, a2 = bagian[-2], bagian[-1]
            return {"hrvSummaries": copy.deepcopy(
                [h for h in fx["hrv"]["hrvSummaries"]
                 if m2 <= h["calendarDate"] <= a2])}
        raise RuntimeError(f"endpoint tak dikenal di run palsu: {path}")

    def run_soft(*args):
        try:
            return run(*args)
        except Exception:
            return None

    return run, run_soft


def _ambil_baris(fx):
    """Jalankan jalur parse produksi (backfill_history.fetch_chunk)
    atas fixture lewat run palsu; kembalikan baris-baris history."""
    import backfill_history as bh
    run_asli, soft_asli = bh.run, bh.run_soft
    bh.run, bh.run_soft = _buat_run_palsu(fx)
    try:
        return bh.fetch_chunk(JENDELA[0], JENDELA[1])
    finally:
        bh.run, bh.run_soft = run_asli, soft_asli


def _hasil(tid, nama, checks, t):
    gagal = [c for c in checks if not c["ok"]]
    return {"id": tid, "name": nama, "lapisan": "hermetik",
            "status": "FAIL" if gagal else "PASS",
            "durationMs": int((time.time() - t) * 1000),
            "checks": checks}


def _cek(label, expected, actual, ok):
    return {"label": label, "expected": str(expected),
            "actual": str(actual), "ok": bool(ok)}


# ---------------- H01: putar-ulang parse payload nyata ----------------

def test_h01():
    """Payload Garmin nyata (fixture beku) diparse jalur produksi
    fetch_chunk menjadi baris history; pemetaan medan dibandingkan
    dengan ekstraksi independen langsung dari payload fixture."""
    t = time.time()
    fx = _muat_fixture()
    rows = _ambil_baris(fx)
    per_tgl = {r["date"]: r for r in rows}
    checks = [_cek("jumlah baris = jumlah entri payload harian",
                   len(fx["daily"]["data"]), len(rows),
                   len(rows) == len(fx["daily"]["data"]))]
    tidur_by = {s["calendarDate"]: s for s in fx["sleeps"]}
    hrv_by = {h["calendarDate"]: h for h in fx["hrv"]["hrvSummaries"]}
    salah = []
    for d in fx["daily"]["data"]:
        tgl = d["calendarDate"]
        r = per_tgl.get(tgl)
        if r is None:
            salah.append(f"{tgl}: baris hilang")
            continue
        sl = tidur_by.get(tgl) or {}
        hv = hrv_by.get(tgl) or {}
        skor = ((sl.get("sleepScores") or {}).get("overall") or {}).get("value")
        pasang = [
            ("steps", ((d.get("movement") or {}).get("steps") or {}).get("value"), r["steps"]),
            ("resting_hr", ((d.get("heartRate") or {}).get("restingValue")), r["resting_hr"]),
            ("stress_avg", ((d.get("stress") or {}).get("avgLevel")), r["stress_avg"]),
            ("sleep_seconds", sl.get("sleepTimeSeconds"), r["sleep_seconds"]),
            ("sleep_score", skor, r["sleep_score"]),
            ("hrv_last_night", hv.get("lastNightAvg"), r["hrv_last_night"]),
        ]
        for medan, harap, dapat in pasang:
            if harap != dapat:
                salah.append(f"{tgl}.{medan}: harap {harap}, dapat {dapat}")
    checks.append(_cek("pemetaan medan 14 hari x 6 medan vs payload",
                       "0 selisih", f"{len(salah)} selisih"
                       + (": " + "; ".join(salah[:3]) if salah else ""),
                       not salah))
    return _hasil("H01", "Putar-ulang payload nyata: parse "
                  "fetch_chunk memetakan medan sesuai payload fixture",
                  checks, t)


# ---------------- H02: simpan + idempotensi ----------------

def test_h02():
    """Baris hasil parse disimpan lewat history_store.upsert_daily ke
    DB sementara; penyimpanan ulang identik tidak menggandakan baris
    dan tidak mengubah isi (idempoten)."""
    t = time.time()
    import history_store as hs
    fx = _muat_fixture()
    rows = _ambil_baris(fx)
    conn = hs.connect()
    try:
        hs.upsert_daily(conn, rows)
        n1 = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
        contoh1 = conn.execute(
            "SELECT steps, stress_avg FROM daily WHERE date = ?",
            (rows[0]["date"],)).fetchone()
        hs.upsert_daily(conn, rows)
        n2 = conn.execute("SELECT COUNT(*) FROM daily").fetchone()[0]
        contoh2 = conn.execute(
            "SELECT steps, stress_avg FROM daily WHERE date = ?",
            (rows[0]["date"],)).fetchone()
        checks = [
            _cek("baris tersimpan sesudah upsert pertama",
                 len(rows), n1, n1 == len(rows)),
            _cek("upsert ulang identik: jumlah baris tetap",
                 n1, n2, n2 == n1),
            _cek("upsert ulang identik: isi baris contoh tetap",
                 tuple(contoh1), tuple(contoh2),
                 tuple(contoh1) == tuple(contoh2)),
        ]
    finally:
        conn.close()
    return _hasil("H02", "Simpan fixture lewat upsert_daily: lengkap "
                  "dan idempoten", checks, t)


# ---------------- H03: insights dari fixture ----------------

def test_h03():
    """build_insights atas hari-hari fixture: rata-rata mengikuti
    aturan D33 (penyebut = hari bernilai), jendela = tepi fixture,
    label stres mengikuti konvensi klasifikasi yang berlaku, dan
    jumlah hari per zona menjumlah ke hari berdata stres. Harapan
    dihitung ulang independen dari payload fixture di sini."""
    t = time.time()
    import build_snapshot
    import config_store
    from history_store import history_row_to_day
    fx = _muat_fixture()
    rows = _ambil_baris(fx)
    days = [{"date": r["date"], **history_row_to_day(r)} for r in rows]
    cfg = config_store.read_config()
    ins = build_snapshot.build_insights(days, cfg)
    steps_vals = [((d.get("movement") or {}).get("steps") or {}).get("value")
                  for d in fx["daily"]["data"]]
    steps_vals = [v for v in steps_vals if v is not None]
    exp_steps = int(round(sum(steps_vals) / len(steps_vals)))
    stres_vals = [((d.get("stress") or {}).get("avgLevel"))
                  for d in fx["daily"]["data"]]
    stres_vals = [v for v in stres_vals if v is not None]
    exp_stres = round(sum(stres_vals) / len(stres_vals), 1)
    exp_label = config_store.stress_category(exp_stres, cfg)
    zona_total = sum(z["count"] for z in ins["stress"]["zoneDays"])
    checks = [
        _cek("periodStart/periodEnd = tepi jendela fixture",
             f"{JENDELA[0]}..{JENDELA[1]}",
             f"{ins['periodStart']}..{ins['periodEnd']}",
             ins["periodStart"] == JENDELA[0].isoformat()
             and ins["periodEnd"] == JENDELA[1].isoformat()),
        _cek("days = jumlah hari fixture", len(rows), ins["days"],
             ins["days"] == len(rows)),
        _cek("rata-rata langkah = hitung-ulang dari payload",
             exp_steps, ins["averages"]["steps"],
             ins["averages"]["steps"] == exp_steps),
        _cek("rata-rata stres = hitung-ulang dari payload",
             exp_stres, ins["averages"]["stressAvg"],
             ins["averages"]["stressAvg"] == exp_stres),
        _cek("label stres = kategori konvensi untuk rata-rata itu",
             exp_label, ins["stress"]["label"],
             ins["stress"]["label"] == exp_label),
        _cek("jumlah hari per zona = hari berdata stres",
             len(stres_vals), zona_total, zona_total == len(stres_vals)),
    ]
    return _hasil("H03", "Insights dari fixture: rata-rata D33, "
                  "jendela, label, dan zona sesuai hitung-ulang "
                  "independen", checks, t)


# ---------------- H04: konvensi label celah pita (D136-G) ----------------

def test_h04():
    """Konvensi klasifikasi rata-rata pecahan (D136-G, sisa E-16,
    rumusan SI-08): label = pita dengan batas bawah terbesar yang
    <= nilai. Kasus celah (25,9 — nilai regresi SI-08; 25,8 — kasus
    asal E-16) kini berlabel Rest; kasus di dalam pita dan batas
    bilangan bulat TIDAK berubah; None tetap None."""
    t = time.time()
    import build_snapshot
    import config_store
    kasus = [(25.9, "Rest"), (25.8, "Rest"), (50.5, "Low"),
             (75.9, "Medium"), (0, "Rest"), (25, "Rest"), (26, "Low"),
             (50, "Low"), (51, "Medium"), (76, "High"), (100, "High"),
             (None, None), (-1, None)]
    checks = []
    for nilai, harap in kasus:
        dapat = config_store.stress_category(nilai, CFG_STANDAR)
        checks.append(_cek(f"stress_category({nilai})", harap, dapat,
                           dapat == harap))
    fx_days = [
        {"date": f"2026-02-0{i}", "steps": 6000,
         "sleepSeconds": 25200, "sleepScore": 75,
         "hrvLastNightAvg": 80, "restingHeartRate": 50,
         "stressAvg": v, "bodyBatteryMax": 85}
        for i, v in enumerate((20, 25.9, 31.8), 1)]
    got = build_snapshot.build_insights(fx_days, CFG_STANDAR)
    checks.append(_cek(
        "fixture rata-rata celah 25,9 (20/25,9/31,8): label Rest",
        "Rest", got["stress"]["label"], got["stress"]["label"] == "Rest"))
    checks.append(_cek(
        "fixture celah: footer memuat '(Rest)'",
        "(Rest)", got["footers"]["stress"][:60],
        "(Rest)" in got["footers"]["stress"]))
    zona = {z["label"]: z["count"] for z in got["stress"]["zoneDays"]}
    checks.append(_cek(
        "fixture celah: zona Rest 2 (20 + 25,9), Low 1 (31,8)",
        "Rest=2, Low=1", f"Rest={zona.get('Rest')}, Low={zona.get('Low')}",
        zona.get("Rest") == 2 and zona.get("Low") == 1))
    fx_dalam = [dict(d, stressAvg=v) for d, v in
                zip(fx_days, (40, 42, 38))]
    got2 = build_snapshot.build_insights(fx_dalam, CFG_STANDAR)
    checks.append(_cek(
        "kontrol dalam-pita: rata-rata 40,0 tetap Low",
        "Low", got2["stress"]["label"], got2["stress"]["label"] == "Low"))
    return _hasil("H04", "Konvensi label celah pita (D136-G): kasus "
                  "celah berlabel pita bawahnya, dalam-pita tidak "
                  "berubah", checks, t)


# ---------------- H05: aturan titik perubahan ----------------

def test_h05():
    """Aturan terbit titik perubahan (D108-G) atas seri sintetis
    tetap — kembaran hermetik bagian fixture T93. Sejak D182-G
    (keputusan user 2026-12-05) tes ini memikul SELURUH asersi
    angka tetap yang dulu dipaku T93 pada fixture: pendukung
    persis 5, nilai tengah segmen persis, usia segmen persis;
    titik di 7 hari pertama ditahan sebagai dugaan artefak
    walau didukung 5 konfigurasi; segmen baru < 21 hari
    berstatus 'sedang dipantau'; dan kasus ambang — geseran
    lemah berpendukung tepat 2 DITAHAN (bukan temuan), berbeda
    dari geseran kuat berpendukung >= 3 yang terbit."""
    t = time.time()
    import sqlite3 as _sq
    from datetime import date as _date, timedelta as _td
    import titik_perubahan as _tp

    def _bangun(lemah_bb=False):
        c = _sq.connect(":memory:")
        c.execute(
            "CREATE TABLE daily (date TEXT, steps INTEGER,"
            " resting_hr INTEGER, hrv_last_night REAL,"
            " sleep_seconds REAL, stress_avg INTEGER,"
            " bb_max INTEGER)")
        awal = _date(2026, 1, 1)
        for i in range(60):
            if lemah_bb:
                bb = 70 + ((i * 13) % 7) - 3 \
                    + (2 if i >= 40 else 0)
                baris = (3000 if i < 20 else 4500, 52, 70.0,
                         18000.0, 27, bb)
            else:
                baris = (3000 if i < 20 else 4500,
                         52 if i < 40 else 46,
                         100.0 if i < 6 else 70.0,
                         18000.0, 27, 70)
            c.execute(
                "INSERT INTO daily VALUES (?,?,?,?,?,?,?)",
                ((awal + _td(days=i)).isoformat(),) + baris)
        return c

    conn = _bangun()
    try:
        h = _tp.pindai(conn)
    finally:
        conn.close()
    temuan = {(x["seri"], x["tanggalTitik"]): x
              for x in h.get("temuan") or []}
    ditahan = {(x["seri"], x["tanggalTitik"]): x
               for x in h.get("kandidatDitahan") or []}
    lk = temuan.get(("langkah", "2026-01-20")) or {}
    dr = temuan.get(("detak_istirahat", "2026-02-09")) or {}
    hv = ditahan.get(("hrv", "2026-01-05")) or {}
    conn2 = _bangun(lemah_bb=True)
    try:
        h2 = _tp.pindai(conn2)
    finally:
        conn2.close()
    temuan2 = {(x["seri"], x["tanggalTitik"]): x
               for x in h2.get("temuan") or []}
    ditahan2 = {(x["seri"], x["tanggalTitik"]): x
                for x in h2.get("kandidatDitahan") or []}
    bb = ditahan2.get(("body_battery_maks", "2026-02-09")) or {}
    lk2 = temuan2.get(("langkah", "2026-01-20")) or {}
    checks = [
        _cek("pemindai tersedia (venv statistik)", True,
             h.get("tersedia"), h.get("tersedia") is True),
        _cek("geseran langkah: pendukung persis 5, nilai "
             "tengah 3000 -> 4500, segmen 40 hari, mantap",
             "5 / 3000.0 -> 4500.0 / 40 / mantap",
             f"{lk.get('konfigurasiPendukung')} / "
             f"{lk.get('nilaiTengahSebelum')} -> "
             f"{lk.get('nilaiTengahSesudah')} / "
             f"{lk.get('jumlahHariSegmenBaru')} / "
             f"{lk.get('status')}",
             lk.get("konfigurasiPendukung") == 5
             and lk.get("nilaiTengahSebelum") == 3000
             and lk.get("nilaiTengahSesudah") == 4500
             and lk.get("jumlahHariSegmenBaru") == 40
             and lk.get("status") == "mantap"),
        _cek("geseran detak istirahat: pendukung persis 5, "
             "nilai tengah 52 -> 46, segmen 20 hari, sedang "
             "dipantau",
             "5 / 52.0 -> 46.0 / 20 / sedang dipantau",
             f"{dr.get('konfigurasiPendukung')} / "
             f"{dr.get('nilaiTengahSebelum')} -> "
             f"{dr.get('nilaiTengahSesudah')} / "
             f"{dr.get('jumlahHariSegmenBaru')} / "
             f"{dr.get('status')}",
             dr.get("konfigurasiPendukung") == 5
             and dr.get("nilaiTengahSebelum") == 52
             and dr.get("nilaiTengahSesudah") == 46
             and dr.get("jumlahHariSegmenBaru") == 20
             and dr.get("status") == "sedang dipantau"),
        _cek("titik HRV 7 hari pertama: ditahan walau "
             "pendukung persis 5, alasan artefak, bukan temuan",
             "ditahan(5, artefak), bukan temuan",
             f"pendukung={hv.get('konfigurasiPendukung')}, "
             f"alasan={'; '.join(hv.get('alasan') or [])[:40]}, "
             f"temuan={('hrv', '2026-01-05') in temuan}",
             hv.get("konfigurasiPendukung") == 5
             and any("7 hari pertama" in a
                     for a in hv.get("alasan") or [])
             and ("hrv", "2026-01-05") not in temuan),
        _cek("ambang: geseran Body Battery lemah berpendukung "
             "tepat 2 DITAHAN, bukan temuan",
             "ditahan(2), bukan temuan",
             f"pendukung={bb.get('konfigurasiPendukung')}, "
             f"temuan={('body_battery_maks', '2026-02-09') in temuan2}",
             bb.get("konfigurasiPendukung") == 2
             and ("body_battery_maks", "2026-02-09")
             not in temuan2),
        _cek("ambang kontras: geseran langkah kuat pada "
             "fixture yang sama tetap terbit (pendukung 5)",
             "temuan, pendukung 5",
             f"{lk2.get('konfigurasiPendukung')}",
             lk2.get("konfigurasiPendukung") == 5),
    ]
    return _hasil("H05", "Aturan titik perubahan atas seri "
                  "tetap: angka persis (pendukung, nilai "
                  "tengah, usia segmen), artefak awal ditahan, "
                  "ambang pendukung 2 ditahan vs >= 3 terbit "
                  "(D108-G; angka tetap T93 pindah per "
                  "D182-G)", checks, t)

# ---------------- H06: ketiadaan jujur (aturan D20) ----------------

def test_h06():
    """Payload yang kehilangan bagian opsional (tidur untuk 3
    tanggal, blok stres untuk 2 tanggal) menghasilkan baris dengan
    medan itu None — bukan 0 dan bukan karangan (aturan kehadiran
    D20), sementara medan wajib tetap terisi."""
    t = time.time()
    fx = _muat_fixture()
    fx2 = copy.deepcopy(fx)
    tanpa_tidur = sorted(s["calendarDate"] for s in fx2["sleeps"])[:3]
    fx2["sleeps"] = [s for s in fx2["sleeps"]
                     if s["calendarDate"] not in tanpa_tidur]
    tanpa_stres = sorted(d["calendarDate"] for d in fx2["daily"]["data"])[:2]
    for d in fx2["daily"]["data"]:
        if d["calendarDate"] in tanpa_stres:
            d.pop("stress", None)
    rows = _ambil_baris(fx2)
    per_tgl = {r["date"]: r for r in rows}
    checks = [_cek("jumlah baris tetap = entri harian",
                   len(fx2["daily"]["data"]), len(rows),
                   len(rows) == len(fx2["daily"]["data"]))]
    for tgl in tanpa_tidur:
        r = per_tgl[tgl]
        checks.append(_cek(
            f"{tgl} tanpa payload tidur: sleep_seconds & skor None",
            "None/None", f"{r['sleep_seconds']}/{r['sleep_score']}",
            r["sleep_seconds"] is None and r["sleep_score"] is None))
    for tgl in tanpa_stres:
        r = per_tgl[tgl]
        checks.append(_cek(
            f"{tgl} tanpa blok stres: stress_avg None, steps terisi",
            "None/terisi", f"{r['stress_avg']}/{r['steps'] is not None}",
            r["stress_avg"] is None and r["steps"] is not None))
    return _hasil("H06", "Ketiadaan jujur: bagian payload yang absen "
                  "menjadi None, bukan nol atau karangan", checks, t)



# ---------------- WP-3 (D172-G): tes logika-murni pindahan ----------------
# 20 tes berikut DIPINDAH dari tests_pipeline.py (piramida tes
# dibalik, R-DEV-07): semuanya tes logika murni / batas / mekanisme
# gerbang atas fixture sintetis yang dibangun di dalam tes itu
# sendiri (basis data in-memory / folder sementara berlabel uji),
# tanpa membaca keadaan hidup. ID asli dipertahankan agar
# ketertelusuran ke riwayat suite pipeline tidak putus. Helper
# fixture-nya ikut pindah utuh di bawah ini.
import sqlite3
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")
GARMIN_HOME = _TMP_HOME


def _result(tid, name, category, checks, started, warn=False):
    """Penyesuai format hasil tes pindahan ke format lapisan
    hermetik (struktur checks sama: label/expected/actual/ok)."""
    bad = [c for c in checks if not c["ok"]]
    status = "WARN" if (bad and warn) else ("FAIL" if bad else "PASS")
    return {"id": tid, "name": name, "lapisan": "hermetik",
            "status": status,
            "durationMs": int((time.time() - started) * 1000),
            "checks": checks}


def _check(label, expected, actual):
    return {"label": label, "expected": str(expected), "actual": str(actual),
            "ok": str(expected) == str(actual)}


def _gate_holds(failure):
    """Feed one BLOKIR failure into the real publication gate in a temp
    folder; return (gate status, old snapshot kept byte-for-byte)."""
    import sync as sync_mod
    tmp = Path(tempfile.mkdtemp(prefix="gate-g-"))
    target = tmp / "snapshot.json"
    cand = tmp / "snapshot.candidate.json"
    old = json.dumps({"versi": "lama"}, indent=2)
    target.write_text(old, encoding="utf-8")
    cand.write_text(json.dumps({"versi": "baru"}, indent=2), encoding="utf-8")
    r = sync_mod.decide_and_promote(cand, target, [failure], [], {})
    return r["status"], target.read_text(encoding="utf-8") == old


def _gate_sim():
    """Run the publication gate in a temp folder (no network, no real data)."""
    import sync as sync_mod
    tmp = Path(tempfile.mkdtemp(prefix="gate-sim-"))
    target = tmp / "snapshot.json"
    cand = tmp / "snapshot.candidate.json"
    old = json.dumps({"versi": "lama", "data": [1, 2, 3]}, indent=2)
    target.write_text(old, encoding="utf-8")
    cand.write_text(json.dumps({"versi": "baru", "data": [4, 5, 6]}, indent=2),
                    encoding="utf-8")
    r_block = sync_mod.decide_and_promote(
        cand, target, ["SIMULASI BLOKIR: alasan uji"], [], {})
    after_block = target.read_text(encoding="utf-8")
    cand_exists_after_block = cand.exists()
    cand.write_text(json.dumps({"versi": "baru", "data": [4, 5, 6]}, indent=2),
                    encoding="utf-8")
    r_warn = sync_mod.decide_and_promote(
        cand, target, [], ["SIMULASI PERINGATAN: selisih uji"],
        {"syncGate": {"status": "lulus_dengan_peringatan"}})
    after_warn = json.loads(target.read_text(encoding="utf-8"))
    return {"old": old, "after_block": after_block,
            "cand_exists": cand_exists_after_block,
            "r_block": r_block, "r_warn": r_warn, "after_warn": after_warn}


def _s06_all_ok(checks):
    return all(c["ok"] for c in checks)


def _s06_conn(n_days, n_acts, end_date):
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("CREATE TABLE daily (date TEXT PRIMARY KEY, steps INTEGER)")
    conn.execute("CREATE TABLE activities (id INTEGER PRIMARY KEY, start_local TEXT)")
    conn.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
    conn.execute("CREATE TABLE raw_responses (endpoint TEXT, data_start TEXT,"
                 " data_end TEXT, fetched_at TEXT, sha256 TEXT,"
                 " http_status INTEGER, note TEXT)")
    end = date.fromisoformat(end_date)
    for k in range(n_days):
        d = (end - timedelta(days=n_days - 1 - k)).isoformat()
        conn.execute("INSERT INTO daily VALUES (?, ?)", (d, 1000 + k))
    for k in range(n_acts):
        conn.execute("INSERT INTO activities VALUES (?, ?)",
                     (1000 + k, end_date + " 07:00:00"))
    conn.execute("INSERT INTO meta VALUES ('last_good_counts', ?)",
                 (json.dumps({"days": n_days, "activities": n_acts}),))
    return conn
