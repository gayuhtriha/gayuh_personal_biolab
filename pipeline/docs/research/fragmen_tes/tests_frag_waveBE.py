#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tes fragment Gelombang B+E Blueprint v2.0 (M10/M6/M9/M11).

Mengikuti pola tests_pipeline.py persis (helper _result/_check),
tetapi berdiri sendiri: TIDAK diintegrasikan ke TEST_REGISTRY
tests_pipeline oleh berkas ini — integrasi adalah langkah
koordinator. Jalankan: python3 tests_frag_waveBE.py
"""
import json
import sqlite3
import sys
import tempfile
import time
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

KELAS_FRAG = {"T100": "peringatan", "T101": "peringatan",
              "T106": "peringatan", "T107": "peringatan"}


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
            f"{c['label']} = {c['expected']}" for c in checks),
        "actual": "; ".join(
            f"{c['label']} = {c['actual']}" for c in checks),
        "durationMs": int((time.time() - started) * 1000),
        "checks": checks,
    }


def _check(label, expected, actual):
    return {"label": label, "expected": str(expected),
            "actual": str(actual),
            "ok": str(expected) == str(actual)}


def _cfg():
    p = Path(__file__).resolve().parent / "config.json"
    return json.loads(p.read_text(encoding="utf-8"))


def _last_date(conn):
    return conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]


# ---------------- T100 — M10 Brief Malam ----------------

def test_t100(conn):
    t = time.time()
    import brief_malam as _bm
    cfg = _cfg()
    target = _last_date(conn)
    blok = _bm.compute_block(conn, cfg, target, snap=None)
    checks = []
    checks.append(_check("Tanggal blok = tanggal terakhir data",
                         target, blok["tanggal"]))
    checks.append({
        "label": "Baris ringkasan 1-4 baris, semua berlabel "
                 "'dari datamu'",
        "expected": "1..4 baris, sumber semua 'dari datamu'",
        "actual": (f"{len(blok['baris'])} baris, sumber "
                   f"{sorted({b['sumber'] for b in blok['baris']})}"),
        "ok": 1 <= len(blok["baris"]) <= 4
        and all(b["sumber"] == "dari datamu" for b in blok["baris"])
        and all(b["teks"] for b in blok["baris"])})
    tt = blok["targetTidur"]
    jam_ok = (isinstance(tt.get("jam"), str) and len(tt["jam"]) == 5
              and tt["jam"][2] == ":")
    checks.append({
        "label": "Target tidur cadangan: jam HH:MM + kebutuhan "
                 "dari config + label 'perkiraan dasar'",
        "expected": "jam HH:MM; kebutuhanJam 8; sumber "
                    "'perkiraan dasar'",
        "actual": (f"jam {tt.get('jam')}; kebutuhan "
                   f"{tt.get('kebutuhanJam')}; sumber "
                   f"{tt.get('sumber')}"),
        "ok": jam_ok and tt.get("kebutuhanJam") == 8
        and tt.get("sumber") == "perkiraan dasar"})
    snap_pt = {"pelatihTidur": {
        "jamTidurTarget": "21:45", "kebutuhanMalamIniJam": 8.75,
        "jamTidurBertahap": "22:15", "utang7HariJam": 3.5}}
    blok2 = _bm.compute_block(conn, cfg, target, snap=snap_pt)
    tt2 = blok2["targetTidur"]
    checks.append({
        "label": "Target tidur dari blok pelatihTidur snapshot "
                 "dipakai apa adanya (bukan hitung ulang)",
        "expected": "jam 21:45; kebutuhan 8,75; sumber "
                    "'dari datamu'",
        "actual": (f"jam {tt2.get('jam')}; kebutuhan "
                   f"{tt2.get('kebutuhanJam')}; sumber "
                   f"{tt2.get('sumber')}"),
        "ok": tt2.get("jam") == "21:45"
        and tt2.get("kebutuhanJam") == 8.75
        and tt2.get("sumber") == "dari datamu"})
    sor = blok["sorotan"]
    checks.append({
        "label": "Sorotan tanggal terakhir: null jujur atau "
                 "berisi n + label keyakinan sah",
        "expected": "null, atau n >= 1 dan labelKeyakinan di "
                    "{data_belum_cukup, indikasi_awal, pola}",
        "actual": ("null" if sor is None else
                   f"n {sor.get('n')}, label "
                   f"{sor.get('labelKeyakinan')}"),
        "ok": sor is None or (
            (sor.get("n") or 0) >= 1 and sor.get("labelKeyakinan")
            in ("data_belum_cukup", "indikasi_awal", "pola"))})
    # 1 Des 2026: tenis 246 menit (sesi beban tinggi) -> sorotan
    # malam sesudah sesi berat harus ada dengan contoh riwayat.
    blok1 = _bm.compute_block(conn, cfg, "2026-12-01", snap=None)
    sor1 = blok1["sorotan"]
    checks.append({
        "label": "Sorotan 1 Des (hari tenis berat): ada, n >= 8 "
                 "berlabel 'pola', nilai tengah tidur terisi",
        "expected": "sorotan ada; n >= 8; labelKeyakinan pola; "
                    "nilaiTengahTidurSesudahJam terisi",
        "actual": ("null" if sor1 is None else
                   f"n {sor1.get('n')}, label "
                   f"{sor1.get('labelKeyakinan')}, tengah "
                   f"{sor1.get('nilaiTengahTidurSesudahJam')}"),
        "ok": sor1 is not None and (sor1.get("n") or 0) >= 8
        and sor1.get("labelKeyakinan") == "pola"
        and sor1.get("nilaiTengahTidurSesudahJam") is not None})
    checks.append(_check("Catatan bahasa tetap M10 terisi",
                         True, bool(blok.get("catatanBahasa"))))
    checks.append({
        "label": "Persiapan besok terisi satu baris bertanggal "
                 "besok",
        "expected": "teks terisi; tanggal = target + 1 hari",
        "actual": (f"{blok['persiapanBesok'].get('tanggal')} / "
                   f"{bool(blok['persiapanBesok'].get('teks'))}"),
        "ok": bool(blok["persiapanBesok"].get("teks"))
        and blok["persiapanBesok"].get("tanggal") == (
            date.fromisoformat(target)
            + timedelta(days=1)).isoformat()})
    return _result("T100", "Brief Malam M10: struktur blok, label "
                   "sumber, target tidur snapshot vs cadangan, "
                   "sorotan sesi berat", "Perhitungan", checks, t)


# ---------------- T101 — M6 Konteks Hidup ----------------

def _fixture_conn():
    fd, path = tempfile.mkstemp(suffix=".db")
    c = sqlite3.connect(path)
    c.execute("CREATE TABLE daily (date TEXT, sleep_seconds REAL,"
              " stress_avg REAL, steps INTEGER, step_goal INTEGER,"
              " resting_hr INTEGER, hrv_last_night REAL,"
              " sleep_end_local TEXT)")
    c.execute("CREATE TABLE derived_daily (date TEXT, metric TEXT,"
              " z_score REAL, posisi TEXT, nilai REAL)")
    c.execute("CREATE TABLE life_events (id INTEGER PRIMARY KEY,"
              " tanggal TEXT, tipe_event TEXT, label TEXT,"
              " nilai_angka REAL, catatan TEXT,"
              " kecualikan_baseline INTEGER, sumber TEXT,"
              " created_at TEXT)")
    c.execute("CREATE TABLE activities (id INTEGER PRIMARY KEY,"
              " name TEXT, type TEXT, start_local TEXT,"
              " duration_seconds REAL, avg_hr REAL,"
              " deleted_in_garmin INTEGER)")
    return c


def test_t101(conn):
    t = time.time()
    import konteks_hidup as _kh
    cfg = _cfg()
    target = _last_date(conn)
    blok = _kh.compute_block(conn, cfg, target, snap=None)
    checks = []
    checks.append({
        "label": "Data nyata (jurnal kosong): kandidatPulih null "
                 "dengan alasan menyebut jurnal kosong",
        "expected": "kandidatPulih None; alasan memuat 'kosong'",
        "actual": (f"{blok['kandidatPulih']} / "
                   f"{blok['alasanKandidatPulih']}"),
        "ok": blok["kandidatPulih"] is None
        and "kosong" in (blok["alasanKandidatPulih"] or "")})
    pe = blok["pemicuException"]
    checks.append({
        "label": "Pemicu tanggal terakhir: struktur sah (aktif "
                 "dengan saranTag persis blueprint, atau tidak "
                 "aktif dengan alasan)",
        "expected": "aktif -> saranTag [Kerjaan padat, Begadang, "
                    "Makan kemalaman, Kurang fit]; tidak aktif -> "
                    "alasan terisi",
        "actual": (f"aktif {pe['aktif']}; saranTag "
                   f"{pe.get('saranTag')}; alasan "
                   f"{bool(pe.get('alasan'))}"),
        "ok": (pe["aktif"] and pe.get("saranTag") == [
            "Kerjaan padat", "Begadang", "Makan kemalaman",
            "Kurang fit"])
        or (not pe["aktif"] and bool(pe.get("alasan")))})
    fr = blok["frekuensiPemicu"]
    checks.append({
        "label": "Frekuensi historis pemicu: hitungan konsisten "
                 "(0 <= aktif <= dinilai <= total; persen cocok "
                 "hitung ulang)",
        "expected": "aktif <= dinilai <= total; persen = "
                    "100*aktif/dinilai (1 desimal)",
        "actual": (f"aktif {fr['nAktif']}, dinilai "
                   f"{fr['nHariDinilai']}, total "
                   f"{fr['totalHariData']}, persen "
                   f"{fr['persenDariHariDinilai']}"),
        "ok": 0 <= fr["nAktif"] <= fr["nHariDinilai"]
        <= fr["totalHariData"]
        and (fr["nHariDinilai"] == 0
             or fr["persenDariHariDinilai"] == round(
                 100.0 * fr["nAktif"] / fr["nHariDinilai"], 1))})
    # --- fixture: episode sakit terbuka + 2 hari normal ---
    fc = _fixture_conn()
    try:
        fc.execute("INSERT INTO life_events VALUES (1,"
                   " '2026-12-01', 'sakit', 'Sakit', NULL, NULL,"
                   " 1, 'cli', '2026-12-01T08:00:00+07:00')")
        for tgl in ("2026-12-09", "2026-12-10"):
            fc.execute("INSERT INTO daily VALUES (?, 18000, 25,"
                       " 5000, 8000, 50, 80.0, NULL)", (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'rhr', 0.3, 'normal untukmu', 50.0)",
                       (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'hrv', -0.5, 'normal untukmu', 80.0)",
                       (tgl,))
            fc.execute("INSERT INTO derived_daily VALUES"
                       " (?, 'stres', 0.5, 'normal untukmu', 25.0)",
                       (tgl,))
        fc.commit()
        bf = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        kand = bf["kandidatPulih"]
        checks.append({
            "label": "Fixture: episode sakit terbuka + RHR & HRV "
                     "normal 2 hari berturut -> kandidat pulih "
                     "terdeteksi",
            "expected": "kandidat ada; eventId 1; tipe sakit; "
                        "sejak 2026-12-01; hariNormalBerturut 2; "
                        "saran 'tandai sudah pulih'",
            "actual": (f"{kand}"),
            "ok": kand is not None and kand["eventId"] == 1
            and kand["tipe"] == "sakit"
            and kand["sejak"] == "2026-12-01"
            and kand["hariNormalBerturut"] == 2
            and kand["saran"] == "tandai sudah pulih"})
        # Pemicu fixture: HRV z -2,5 tanpa sesi berat -> aktif;
        # sesudah sesi berat ditambahkan -> tidak aktif.
        fc.execute("INSERT INTO derived_daily VALUES"
                   " ('2026-12-10', 'hrv', -2.5,"
                   " 'di bawah normal', 40.0)")
        # ganti baris hrv normal 12-10 agar z terbaru yang terbaca
        # tetap -0,5? Tidak: modul membaca semua baris; baris
        # terakhir menang di peta dict. Urutan sisip menentukan.
        fc.commit()
        bf2 = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        fc.execute("INSERT INTO activities VALUES (9, 'Tennis',"
                   " 'tennis_v2', '2026-12-10 19:00:00', 7800,"
                   " 120.0, 0)")
        fc.commit()
        bf3 = _kh.compute_block(fc, cfg, "2026-12-10", snap=None)
        checks.append({
            "label": "Fixture pemicu: sinyal jauh tanpa sesi "
                     "berat -> aktif; dengan sesi berat 130 "
                     "menit -> tidak aktif beralasan sesi",
            "expected": "tanpa sesi aktif True; dengan sesi "
                        "aktif False dan alasan menyebut sesi "
                        "beban tinggi",
            "actual": (f"tanpa sesi "
                       f"{bf2['pemicuException']['aktif']}; "
                       f"dengan sesi "
                       f"{bf3['pemicuException']['aktif']} / "
                       f"{bf3['pemicuException'].get('alasan')}"),
            "ok": bf2["pemicuException"]["aktif"] is True
            and bf3["pemicuException"]["aktif"] is False
            and "beban tinggi" in (
                bf3["pemicuException"].get("alasan") or "")})
    finally:
        fc.close()
    return _result("T101", "Konteks Hidup M6: kandidat pulih "
                   "(kosong jujur + fixture terdeteksi) dan "
                   "pemicu pengecualian + frekuensi historis",
                   "Data", checks, t)


# ---------------- T106 — M9 Healthspan ----------------

def test_t106(conn):
    t = time.time()
    import statistics as _st
    import healthspan as _hs
    cfg = _cfg()
    target = _last_date(conn)
    snap = None
    try:
        snap = json.loads((Path(__file__).resolve().parent
                           / "snapshot.json").read_text(
                               encoding="utf-8"))
    except Exception:
        snap = None
    blok = _hs.compute_block(conn, cfg, target, snap=snap)
    checks = []
    yoy = blok["tahunKeTahun"]
    checks.append({
        "label": "Tahun-ke-tahun jujur belum bisa",
        "expected": "status 'belum bisa'; alasan menyebut "
                    "1 Okt 2026 dan Okt 2027",
        "actual": f"{yoy.get('status')} / {yoy.get('alasan')}",
        "ok": yoy.get("status") == "belum bisa"
        and "1 Okt 2026" in (yoy.get("alasan") or "")
        and "Okt 2027" in (yoy.get("alasan") or "")})
    # Hitung ulang peta tebing tidur secara independen.
    rows = conn.execute(
        "SELECT date, sleep_seconds, hrv_last_night, resting_hr"
        " FROM daily WHERE date <= ? ORDER BY date",
        (target,)).fetchall()
    by_date = {r[0]: r for r in rows}

    def kunci_bin(jam):
        if jam < 4:
            return "<4"
        if jam < 5:
            return "4-5"
        if jam < 6:
            return "5-6"
        if jam < 7:
            return "6-7"
        return ">=7"

    kumpul = {}
    for dstr, secs, _h, _r in rows:
        if secs is None:
            continue
        besok = (date.fromisoformat(dstr)
                 + timedelta(days=1)).isoformat()
        rb = by_date.get(besok)
        if rb is None or rb[2] is None:
            continue
        kumpul.setdefault(kunci_bin(secs / 3600.0), []).append(
            float(rb[2]))
    bins = {b["bin"]: b for b in blok["petaTebingTidur"]["bins"]}
    cocok = len(bins) == 5
    for kunci, vals in kumpul.items():
        b = bins.get(kunci)
        if b is None or b["n"] != len(vals) or \
                b["medianHrvMalamBerikutnya"] != round(
                    _st.median(vals), 2):
            cocok = False
    for kunci, b in bins.items():
        if kunci not in kumpul and b["n"] != 0:
            cocok = False
    checks.append({
        "label": "Peta tebing tidur: 5 kelompok; n dan nilai "
                 "tengah HRV malam berikutnya cocok hitung ulang "
                 "independen dari daily",
        "expected": "semua kelompok cocok",
        "actual": (f"kelompok blok "
                   f"{ {k: (b['n'], b['medianHrvMalamBerikutnya']) for k, b in bins.items()} }; "
                   f"hitung ulang "
                   f"{ {k: (len(v), round(_st.median(v), 2)) for k, v in kumpul.items()} }"),
        "ok": cocok})
    amb = blok["petaTebingTidur"]["ambangTebing"]
    if amb is None:
        amb_ok = bool(blok["petaTebingTidur"]["alasanAmbang"])
        amb_actual = "null beralasan"
    else:
        a, b = amb["antaraBin"]
        amb_ok = amb["selisihMedianHrvMs"] == round(abs(
            bins[b]["medianHrvMalamBerikutnya"]
            - bins[a]["medianHrvMalamBerikutnya"]), 2)
        amb_actual = f"{amb['antaraBin']} selisih {amb['selisihMedianHrvMs']}"
    checks.append({
        "label": "Ambang tebing tidur: null beralasan, atau "
                 "selisihnya cocok dengan selisih nilai tengah "
                 "dua kelompoknya",
        "expected": "konsisten",
        "actual": amb_actual, "ok": amb_ok})
    pb = blok["petaTebingBeban"]
    checks.append({
        "label": "Peta tebing beban: metode terlabel proksi "
                 "bukan TRIMP; kelompok kuartil berlabel "
                 "keyakinan",
        "expected": "metode 'beban linear proyek (proksi, bukan "
                    "TRIMP)'; bins kosong beralasan atau 4 "
                    "kuartil berlabel",
        "actual": (f"metode {pb.get('metode')}; bins "
                   f"{len(pb.get('bins') or [])}; alasan "
                   f"{bool(pb.get('alasanAmbang'))}"),
        "ok": pb.get("metode") == "beban linear proyek (proksi, "
                                   "bukan TRIMP)"
        and (len(pb.get("bins") or []) == 4
             and all(b.get("labelKeyakinan") for b in pb["bins"])
             or (not pb.get("bins") and pb.get("alasanAmbang")))})
    if snap and snap.get("monthlyAggregates"):
        rb = blok["ringkasanBulanan"] or {}
        checks.append({
            "label": "Ringkasan bulanan dirujuk dari snapshot "
                     "(jumlah bulan sama, tidak dihitung ulang)",
            "expected": f"{len(snap['monthlyAggregates'])} bulan",
            "actual": f"{len(rb.get('bulan') or [])} bulan",
            "ok": len(rb.get("bulan") or [])
            == len(snap["monthlyAggregates"])})
    return _result("T106", "Healthspan M9: peta tebing tidur "
                   "cocok hitung ulang, tebing beban berlabel "
                   "proksi, tahun-ke-tahun jujur", "Perhitungan",
                   checks, t)


# ---------------- T107 — M11 Rencana Adaptif ----------------

def test_t107(conn):
    t = time.time()
    import rencana_adaptif as _ra
    cfg = _cfg()
    target = _last_date(conn)
    blok = _ra.compute_block(conn, cfg, target, snap=None)
    checks = []
    hari = blok["hari"]
    mulai = (date.fromisoformat(target)
             + timedelta(days=1)).isoformat()
    berurutan = all(
        hari[i]["tanggal"] == (date.fromisoformat(mulai)
                               + timedelta(days=i)).isoformat()
        for i in range(len(hari)))
    checks.append({
        "label": "Rencana tepat 7 hari berurutan mulai besok, "
                 "semua entri lengkap (fokus, batas, alasan)",
        "expected": "7 entri; mulaiTanggal = target+1; tanggal "
                    "berurutan; field lengkap",
        "actual": (f"{len(hari)} entri; mulai "
                   f"{blok['mulaiTanggal']}; berurutan {berurutan}"),
        "ok": len(hari) == 7 and blok["mulaiTanggal"] == mulai
        and berurutan and all(
            h["fokus"] and h["batasIntensitas"] and h["alasan"]
            and h["namaHari"] for h in hari)})
    n_istirahat = sum(1 for h in hari
                      if h["fokus"] == "Hari istirahat")
    checks.append(_check("Tepat satu hari istirahat penuh per "
                         "pekan", 1, n_istirahat))
    selasa = [h for h in hari if h["namaHari"] == "Selasa"]
    checks.append({
        "label": "Selasa (pola tenis mingguan) tampil sebagai "
                 "hari olahraga utama pada rencana data nyata",
        "expected": "fokus Selasa memuat 'Olahraga utama'",
        "actual": (f"{selasa[0]['fokus']}" if selasa
                   else "Selasa tidak ada di jendela"),
        "ok": bool(selasa)
        and "Olahraga utama" in selasa[0]["fokus"]})
    checks.append(_check(
        "Catatan API pull-only persis",
        "Rencana tampil di aplikasi untuk dibuat manual di "
        "Garmin Connect (API pull-only)", blok["catatan"]))
    # Aturan geser: target Senin 30 Nov 2026 -> besok Selasa
    # (hari utama); kesiapan Merah + TSB -25 menggeser hari
    # pertama menjadi Pemulihan aktif dan batas hari utama lain
    # menjadi ringan.
    snap_buruk = {"kesiapan": {"skor": 20, "zona": "Merah"},
                  "bebanLatihan": {"tsb": -25}}
    b2 = _ra.compute_block(conn, cfg, "2026-11-30", snap=snap_buruk)
    utama_lain = [h for h in b2["hari"][1:]
                  if "Olahraga utama" in h["fokus"]]
    checks.append({
        "label": "Aturan geser hari pertama: kesiapan Merah + "
                 "TSB -25 -> besok (Selasa, hari utama) menjadi "
                 "Pemulihan aktif; hari utama lain terbatas "
                 "ringan",
        "expected": "hari[0] fokus 'Pemulihan aktif'; hari utama "
                    "lain batas 'ringan'",
        "actual": (f"hari[0] {b2['hari'][0]['fokus']} / "
                   f"{b2['hari'][0]['batasIntensitas']}; utama "
                   f"lain {[(h['namaHari'], h['batasIntensitas']) for h in utama_lain]}"),
        "ok": b2["hari"][0]["fokus"] == "Pemulihan aktif"
        and bool(utama_lain)
        and all(h["batasIntensitas"] == "ringan"
                for h in utama_lain)})
    snap_hijau = {"kesiapan": {"skor": 85, "zona": "Hijau"},
                  "bebanLatihan": {"tsb": 5}}
    b3 = _ra.compute_block(conn, cfg, "2026-11-30", snap=snap_hijau)
    checks.append({
        "label": "Kesiapan Hijau: hari utama pertama tidak "
                 "digeser dan boleh berat",
        "expected": "hari[0] fokus memuat 'Olahraga utama'; "
                    "batas 'boleh berat'",
        "actual": (f"hari[0] {b3['hari'][0]['fokus']} / "
                   f"{b3['hari'][0]['batasIntensitas']}"),
        "ok": "Olahraga utama" in b3["hari"][0]["fokus"]
        and b3["hari"][0]["batasIntensitas"] == "boleh berat"})
    checks.append({
        "label": "aturanAktif terisi dan menyebut hari utama "
                 "serta hari istirahat",
        "expected": ">= 3 aturan; memuat 'olahraga utama' dan "
                    "'istirahat'",
        "actual": f"{len(blok['aturanAktif'])} aturan",
        "ok": len(blok["aturanAktif"]) >= 3
        and any("olahraga utama" in a.lower()
                for a in blok["aturanAktif"])
        and any("istirahat" in a.lower()
                for a in blok["aturanAktif"])})
    return _result("T107", "Rencana Adaptif M11: 7 hari berurutan, "
                   "satu istirahat, pola Selasa, aturan geser "
                   "kesiapan Merah/TSB negatif", "Perhitungan",
                   checks, t)


FRAG_TESTS = [("T100", test_t100, "live", "Perhitungan"),
              ("T101", test_t101, "live", "Data"),
              ("T106", test_t106, "live", "Perhitungan"),
              ("T107", test_t107, "live", "Perhitungan")]


def run_frag(conn=None):
    """Jalankan semua tes fragment; conn None -> koneksi
    history.db proyek (read-only lewat history_store bila ada)."""
    own = conn is None
    if own:
        try:
            from history_store import connect as _connect
            conn = _connect()
        except Exception:
            db = Path(__file__).resolve().parent / "history.db"
            conn = sqlite3.connect(str(db))
    try:
        results = []
        for tid, fn, _which, crash_category in FRAG_TESTS:
            try:
                results.append(fn(conn))
            except Exception as e:
                results.append({
                    "id": tid, "name": fn.__name__,
                    "category": crash_category,
                    "kelas": KELAS_FRAG.get(tid, "info"),
                    "status": "FAIL",
                    "expected": "tes berjalan tanpa error",
                    "actual": f"error: {e}", "durationMs": 0,
                    "checks": []})
        return results
    finally:
        if own:
            conn.close()


def main():
    results = run_frag()
    counts = {}
    for r in results:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
        print(f"{r['id']} {r['status']} — {r['name']}")
        for c in r["checks"]:
            if not c["ok"]:
                print(f"   GAGAL: {c['label']}\n"
                      f"     harap: {c['expected']}\n"
                      f"     nyata: {c['actual']}")
    print(f"Ringkasan fragment B+E: {counts}")
    return 0 if counts.get("FAIL", 0) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
