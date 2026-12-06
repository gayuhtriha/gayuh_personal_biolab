#!/usr/bin/env python3
"""Tes fragmen Gelombang D (Blueprint v2.0): T103 (M4 Kecerdasan
Lari), T104 (M7 Stres & Resiliensi), T105 (M8 Radar Anomali).

Mengikuti pola tests_pipeline.py PERSIS (helper _result dengan
checks berlabel/expected/actual/ok). Berkas ini mandiri — belum
diintegrasikan ke tests_pipeline.py (tugas koordinator).
Jalankan: python3 -c "import sqlite3, tests_frag_waveD as f; ..."
atau panggil fungsi tesnya dengan koneksi history.db.
"""
import sqlite3
import sys
import time
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

KELAS_FRAG = {"T103": "peringatan", "T104": "peringatan",
              "T105": "peringatan"}


def _result(tid, name, category, checks, started, warn=False):
    bad = [c for c in checks if not c["ok"]]
    if bad and warn:
        status = "WARN"
    elif bad:
        status = "FAIL"
    else:
        status = "PASS"
    return {
        "id": tid,
        "name": name,
        "category": category,
        "kelas": KELAS_FRAG.get(tid, "info"),
        "status": status,
        "expected": "; ".join(
            f"{c['label']} = {c.get('expected', '')}" for c in checks),
        "actual": "; ".join(
            f"{c['label']} = {c.get('actual', '')}" for c in checks),
        "durationMs": int((time.time() - started) * 1000),
        "checks": checks,
    }


def _chk(label, expected, actual, ok):
    return {"label": label, "expected": str(expected),
            "actual": str(actual), "ok": bool(ok)}


def _cfg(conn):
    import json
    p = Path(__file__).resolve().parent / "config.json"
    try:
        return json.loads(p.read_text())
    except Exception:
        return {"pribadi": {"hrMaks": 195, "hrOutlierBatas": 200}}


def _target(conn):
    row = conn.execute("SELECT MAX(date) FROM daily").fetchone()
    return row[0] if row else "2026-12-02"


# ---------- T103: M4 Kecerdasan Lari ----------

def test_t103(conn):
    t = time.time()
    import kecerdasan_lari as kl
    checks = []

    # Rekaan hitung tangan: 4 titik, speed tetap 3,0 m/dtk;
    # paruh 1 hr 150 -> EF1 = 180/150 = 1,2; paruh 2 hr 160 ->
    # EF2 = 180/160 = 1,125; decoupling = 0,075/1,2 = 6,25%.
    titik = [{"hr": 150, "speed": 3.0, "cadence": 0},
             {"hr": 150, "speed": 3.0, "cadence": 0},
             {"hr": 160, "speed": 3.0, "cadence": 0},
             {"hr": 160, "speed": 3.0, "cadence": 0}]
    ef = kl.ef_dari_titik(titik)
    ef1, ef2, dec = kl.decoupling_dari_titik(titik)
    checks.append(_chk(
        "rekaan: EF & decoupling hitung tangan",
        "EF 1,15 (rerata); EF1 1,2; EF2 1,125; decoupling 6,25%",
        f"EF {ef}; EF1 {ef1}; EF2 {ef2}; decoupling {dec}",
        ef is not None and abs(ef - 180.0 / 155.0) < 1e-9
        and abs(ef1 - 1.2) < 1e-9 and abs(ef2 - 1.125) < 1e-9
        and abs(dec - 6.25) < 1e-9))

    # Cadence lock rekaan: hr 170, cadence 85 -> kandidat 2x
    # cadence cocok semua titik -> fraksi 1,0 -> flag.
    titik_lock = [{"hr": 170, "speed": 3.0, "cadence": 85}
                  for _ in range(6)]
    lock = kl.deteksi_cadence_lock(titik_lock)
    checks.append(_chk(
        "rekaan: cadence lock kandidat 2x cadence",
        "fraksi 1,0; kandidat '2x cadence'; kemungkinanLock True",
        f"{lock}",
        lock["fraksi"] == 1.0 and lock["kandidat"] == "2x cadence"
        and lock["kemungkinanLock"] is True))

    # Data nyata: 4 sesi lari/trail berseri punya EF & decoupling;
    # Riegel berbasis sesi 22 Nov (tercepat 4,5-5,5 km, 28 hari).
    cfg = _cfg(conn)
    target = _target(conn)
    blok = kl.compute_block(conn, cfg, target)
    berseri = [s for s in blok["sesiLari"] if s["sumberSeri"]]
    checks.append(_chk(
        "data nyata: 4 sesi berseri ber-EF & decoupling terhitung",
        "4 sesi berseri; semua EF & decoupling tidak null",
        f"{len(berseri)} sesi; "
        f"{[(s['tanggal'], s['ef'], s['decouplingPersen']) for s in berseri]}",
        len(berseri) == 4
        and all(s["ef"] is not None for s in berseri)
        and all(s["decouplingPersen"] is not None for s in berseri)))
    rig = blok["prediksiRiegel10km"] or {}
    t2_harapan = 2713.125 * (10000.0 / 5065.58984375) ** 1.06
    checks.append(_chk(
        "data nyata: Riegel 10 km dari lari 22 Nov (5,07 km, 2713 dtk)",
        f"dasar 2026-11-22; perkiraan {round(t2_harapan, 1)} dtk; "
        "label 'perkiraan rumus Riegel'",
        f"{rig}",
        rig.get("dasarTanggal") == "2026-11-22"
        and rig.get("perkiraanDetik") is not None
        and abs(rig["perkiraanDetik"] - round(t2_harapan, 1)) < 0.2
        and rig.get("label") == "perkiraan rumus Riegel"))
    checks.append(_chk(
        "kontrak blok: catatan cuaca eksplisit + tren EF kronologis",
        "catatanCuaca menyebut Fase 2; trenEF urut tanggal naik",
        f"{blok['catatanCuaca'][:40]}...; "
        f"{[s['tanggal'] for s in blok['trenEF']]}",
        "Fase 2" in blok["catatanCuaca"]
        and [s["tanggal"] for s in blok["trenEF"]]
        == sorted(s["tanggal"] for s in blok["trenEF"])))
    return _result("T103", "M4 Kecerdasan Lari: EF, decoupling, "
                   "cadence lock, Riegel (Blueprint v2.0 Gelombang D)",
                   "Perhitungan", checks, t)


# ---------- T104: M7 Stres & Resiliensi ----------

def test_t104(conn):
    t = time.time()
    import stres_resiliensi as sr
    checks = []

    # Spearman rekaan: searah sempurna -> 1,0; berlawanan -> -1,0.
    rho1, n1 = sr.spearman([(10, 1), (20, 2), (30, 3), (40, 4)])
    rho2, n2 = sr.spearman([(10, 4), (20, 3), (30, 2), (40, 1)])
    checks.append(_chk(
        "rekaan: Spearman manual searah & berlawanan",
        "rho 1,0 (n 4); rho -1,0 (n 4)",
        f"rho {rho1} (n {n1}); rho {rho2} (n {n2})",
        rho1 == 1.0 and rho2 == -1.0 and n1 == 4 and n2 == 4))
    checks.append(_chk(
        "guardrail: ambang label N",
        "N 3 data_belum_cukup; N 5 indikasi_awal; N 9 pola",
        f"{sr.label_guardrail(3)}/{sr.label_guardrail(5)}/"
        f"{sr.label_guardrail(9)}",
        sr.label_guardrail(3) == "data_belum_cukup"
        and sr.label_guardrail(5) == "indikasi_awal"
        and sr.label_guardrail(9) == "pola"))

    # Klasifikasi rekaan: beban tinggi tanpa stres -> fisik;
    # stres tinggi tanpa beban -> kerja/mental.
    k1, _ = sr.klasifikasikan(120.0, False, 30, 0.0, 30.0, 100.0, 50.0)
    k2, _ = sr.klasifikasikan(10.0, False, 60, 1.5, 30.0, 100.0, 50.0)
    k3, _ = sr.klasifikasikan(120.0, False, 60, 1.5, 30.0, 100.0, 50.0)
    checks.append(_chk(
        "rekaan: klasifikasi fisik / kerja-mental / campuran",
        "fisik; kerja/mental; campuran",
        f"{k1}; {k2}; {k3}",
        (k1, k2, k3) == ("fisik", "kerja/mental", "campuran")))

    # Data nyata: tabel lag 8 baris (2 lag x 4 metrik), label
    # konsisten dengan n; hitungan 14 hari berjumlah 14; decay jujur.
    cfg = _cfg(conn)
    blok = sr.compute_block(conn, cfg, _target(conn))
    lag_ok = len(blok["tabelLag"]) == 8 and all(
        e["labelGuardrail"] == sr.label_guardrail(e["nPasangan"])
        for e in blok["tabelLag"])
    checks.append(_chk(
        "data nyata: tabel lag H+1/H+2 utuh + label konsisten",
        "8 baris; label == guardrail(n) untuk semua baris",
        f"{len(blok['tabelLag'])} baris; "
        f"{[(e['lagHari'], e['metrik'], e['nPasangan'], e['labelGuardrail']) for e in blok['tabelLag']]}",
        lag_ok))
    checks.append(_chk(
        "data nyata: hitungan 14 hari & resiliensi & decay jujur",
        "jumlah hitungan 14; 4 pekan; decay 'belum bisa dihitung'",
        f"{blok['hitungan14Hari']}; "
        f"{len(blok['resiliensi4Minggu'])} pekan; "
        f"{blok['stressDecayTime']}",
        sum(blok["hitungan14Hari"].values()) == 14
        and len(blok["resiliensi4Minggu"]) == 4
        and blok["stressDecayTime"]["status"] == "belum bisa dihitung"
        and blok["stressDecayTime"]["nilai"] is None))
    return _result("T104", "M7 Stres & Resiliensi: klasifikasi beban, "
                   "lag Spearman H+1/H+2, resiliensi 4 minggu "
                   "(Blueprint v2.0 Gelombang D)",
                   "Perhitungan", checks, t)


# ---------- T105: M8 Radar Anomali ----------

def _db_rekaan_radar():
    """DB ingatan: 30 hari stabil + hari target dengan z RHR
    +2,0 dan z HRV -2,0 di derived_daily, tanpa aktivitas."""
    mem = sqlite3.connect(":memory:")
    mem.row_factory = sqlite3.Row
    mem.executescript("""
        CREATE TABLE daily (date TEXT PRIMARY KEY, resting_hr INTEGER,
            hrv_last_night REAL, sleep_seconds INTEGER,
            sleep_avg_spo2 REAL, respirasi_tidur REAL, stress_avg INTEGER,
            sleep_start_local TEXT, sleep_end_local TEXT);
        CREATE TABLE derived_daily (date TEXT, metric TEXT,
            z_score REAL, PRIMARY KEY (date, metric));
        CREATE TABLE hr_series (date TEXT, epoch_ms INTEGER, bpm INTEGER);
        CREATE TABLE activities (id INTEGER PRIMARY KEY,
            start_local TEXT, duration_seconds REAL, avg_hr REAL,
            max_hr REAL, deleted_in_garmin INTEGER DEFAULT 0);
        CREATE TABLE activity_series (activity_id INTEGER PRIMARY KEY,
            series_json TEXT);
        CREATE TABLE life_events (id INTEGER PRIMARY KEY,
            tanggal TEXT, tipe_event TEXT);
    """)
    dasar = date(2026, 11, 3)
    for i in range(30):
        d = (dasar + timedelta(days=i)).isoformat()
        mem.execute("INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?)",
                    (d, 48, 80.0, 25200, 97.0, 14.0, 30,
                     d + "T23:00:00+07:00", d + "T06:00:00+07:00"))
    target = (dasar + timedelta(days=29)).isoformat()
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "rhr", 2.0))
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "hrv", -2.0))
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "respirasi", 0.2))
    mem.commit()
    return mem, target


def test_t105(conn):
    t = time.time()
    import radar_anomali as ra
    checks = []

    # Rekaan: >= 2 sinyal + konteks bersih -> waspada.
    mem, target_r = _db_rekaan_radar()
    blok_r = ra.compute_block(mem, _cfg(conn), target_r)
    checks.append(_chk(
        "rekaan: 2 sinyal (RHR naik, HRV turun) tanpa olahraga "
        "berat -> waspada",
        "status waspada; jumlahSinyalAktif 2",
        f"status {blok_r['status']}; sinyal {blok_r['sinyal']}; "
        f"aktif {blok_r['jumlahSinyalAktif']}",
        blok_r["status"] == "waspada"
        and blok_r["jumlahSinyalAktif"] == 2))
    checks.append(_chk(
        "fungsi status: konteks berat membatasi ke pantau",
        "status_dari(3, True) pantau; (1, False) pantau; "
        "(0, False) tenang; (2, False) waspada",
        f"{ra.status_dari(3, True)}/{ra.status_dari(1, False)}/"
        f"{ra.status_dari(0, False)}/{ra.status_dari(2, False)}",
        ra.status_dari(3, True) == "pantau"
        and ra.status_dari(1, False) == "pantau"
        and ra.status_dari(0, False) == "tenang"
        and ra.status_dari(2, False) == "waspada"))

    # Data nyata: hitung ulang sinyal z + SpO2 secara independen,
    # status blok harus konsisten dengannya.
    cfg = _cfg(conn)
    target = _target(conn)
    blok = ra.compute_block(conn, cfg, target)
    zd = {m: z for m, z in conn.execute(
        "SELECT metric, z_score FROM derived_daily WHERE date = ?",
        (target,))}
    baris = conn.execute(
        "SELECT sleep_avg_spo2 FROM daily WHERE date = ?",
        (target,)).fetchone()
    n_indep = 0
    if zd.get("rhr") is not None and zd["rhr"] > 1.5:
        n_indep += 1
    if zd.get("hrv") is not None and zd["hrv"] < -1.5:
        n_indep += 1
    if zd.get("respirasi") is not None and zd["respirasi"] > 1.5:
        n_indep += 1
    if baris and baris[0] is not None and baris[0] < 90:
        n_indep += 1
    nadir_aktif = 1 if blok["sinyal"].get("nadirBergeserLarut") else 0
    berat = blok["konteks"]["adaOlahragaBeratKemarin"]
    status_harapan = ra.status_dari(n_indep + nadir_aktif, berat)
    checks.append(_chk(
        "data nyata: status konsisten dengan sinyal hitung ulang "
        "independen (z derived + SpO2 + nadir blok)",
        f"status {status_harapan} dari {n_indep + nadir_aktif} sinyal",
        f"status {blok['status']}; aktif blok "
        f"{blok['jumlahSinyalAktif']}; independen {n_indep}; "
        f"nadir {nadir_aktif}; berat kemarin {berat}",
        blok["status"] == status_harapan
        and blok["jumlahSinyalAktif"] == n_indep + nadir_aktif))
    checks.append(_chk(
        "kontrak blok: catatan non-diagnostik + sidik jari jujur + "
        "riwayat 28 hari terstruktur",
        "catatan memuat 'bukan diagnosis'; sidik jari null + "
        "catatan '>= 2 episode'; riwayat punya totalPeringatan",
        f"{blok['catatan']}; sidik {blok['sidikJariPraSakit']}; "
        f"{blok['catatanSidikJari']}; riwayat "
        f"{blok['riwayat28Hari']['totalPeringatan']}",
        "bukan diagnosis" in blok["catatan"]
        and blok["sidikJariPraSakit"] is None
        and ">= 2 episode" in (blok["catatanSidikJari"] or "")
        and blok["riwayat28Hari"]["totalPeringatan"]
        == len(blok["riwayat28Hari"]["daftar"])))
    return _result("T105", "M8 Radar Anomali: sinyal gabungan, syarat "
                   "konteks, riwayat false alarm (Blueprint v2.0 "
                   "Gelombang D)", "Perhitungan", checks, t)


FRAG_TESTS = [("T103", test_t103, "live", "Perhitungan"),
              ("T104", test_t104, "live", "Perhitungan"),
              ("T105", test_t105, "live", "Perhitungan")]
