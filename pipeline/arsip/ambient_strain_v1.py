#!/usr/bin/env python3
"""Ambient Strain — pemetaan stres non-fisik.

Tiga lapis:

1) Ingest seri Body Battery intraday: endpoint
   /wellness-service/wellness/bodyBattery/reports/daily
   mengembalikan daftar per tanggal dengan
   `bodyBatteryValuesArray` = [[epochMs, level], ...]. Respons
   disimpan mentah lewat mekanisme raw helper (GARMIN_RAW_DIR)
   dan diparse ke tabel `bb_series` di history.db. Seri stres
   intraday TIDAK tersedia dari API (agregat harian saja) —
   field stressAvg TIDAK diterbitkan sama sekali.

2) Ingest seri detak jantung intraday (Step v1.0, D40): endpoint
   /wellness-service/wellness/dailyHeartRate?date= mengembalikan
   `heartRateValues` = [[epochMs, bpm], ...]; diparse ke tabel
   `hr_series`. Fase sinkron mengambil tanggal-tanggal MINGGU
   BERJALAN (Senin..target) — bukti pemakaian jam untuk status
   sel model D40. Soft-fail seperti ingest BB.

3) analyze_calendar_week(db_path, target, asof) — matriks
   MINGGU KALENDER tanggal target (Senin..Minggu); setiap sel
   adalah satu tanggal aktual x blok WIB (Pagi 06:00–11:00,
   Siang 11:00–14:00, Sore 14:00–17:30, Malam 17:30–22:30).
   future & excluded dievaluasi lebih dulu persis D40. Untuk
   sel lampau lain berlaku model HIBRIDA 2-sinyal (D46,
   Hotfix v1.0.1, menggantikan penentuan status lampau D40):
     no_wear       tidak ada sampel hr_series pada blok
                   (±6 menit);
     Sinyal A      deltaBB dari INTERPOLASI LINEAR kurva
                   bb_series hari itu (jangkar bb_max/bb_min
                   harian pada waktu sampel ekstrem bila
                   tersedia); interpolasi TIDAK menyeberangi
                   rentang olahraga [mulai-15m, selesai+30m] —
                   batas blok di segmen berbeda / di dalam
                   rentang -> deltaBB null;
     Sinyal B      deltaHR = median HR non-olahraga dalam
                   blok - RHR hari itu (daily.resting_hr);
     klasifikasi berurutan: floor_depleted (BB_awal <= 6 &
                   BB_akhir <= 6 & deltaBB >= -1) -> high_drain
                   (deltaBB <= -19 ATAU deltaHR > 22) ->
                   moderate_drain (deltaBB -9..-18 ATAU
                   deltaHR 13..22) -> recharged (deltaBB > 2 &
                   deltaHR <= 10 / tak ada) -> neutral;
                   sensor_gap HANYA bila HR ada tetapi RHR hari
                   itu kosong DAN data BB hari itu kosong total.
   Sel menerbitkan deltaBB (interpolasi, 1 desimal, boleh
   null) + deltaHR (integer, boleh null) + drainPerHour
   (konteks AI). defaultCell (D46): sel lampau non-excluded
   berstatus terberat (high_drain > moderate_drain > lainnya;
   tie-break deltaBB terdalam lalu paling awal); null bila
   tak ada sel lampau terevaluasi.

CLI backfill satu kali:
  `python3 ambient_strain.py --days 14`  -> seri BB 14 hari
  `python3 ambient_strain.py --hr`       -> seri HR minggu ini
"""
import json
import math
import os
import sqlite3
import subprocess
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")
BB_ENDPOINT = "/wellness-service/wellness/bodyBattery/reports/daily"
HR_ENDPOINT = "/wellness-service/wellness/dailyHeartRate"

WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
BLOCKS = [
    {"id": "pagi", "label": "Pagi", "range": "06:00–11:00",
     "start": time(6, 0), "end": time(11, 0)},
    {"id": "siang", "label": "Siang", "range": "11:00–14:00",
     "start": time(11, 0), "end": time(14, 0)},
    {"id": "sore", "label": "Sore", "range": "14:00–17:30",
     "start": time(14, 0), "end": time(17, 30)},
    {"id": "malam", "label": "Malam", "range": "17:30–22:30",
     "start": time(17, 30), "end": time(22, 30)},
]
BUFFER_SEBELUM = timedelta(minutes=15)
BUFFER_SESUDAH = timedelta(minutes=30)
TOLERANSI_PAKAI = timedelta(minutes=6)  # D46: jendela bukti pakai jam
LANTAI_BB = 6                           # D46: ambang floor_depleted


def _round1(x):
    """Pembulatan 1 desimal (setengah menjauhi nol)."""
    return int(math.floor(x * 10 + 0.5)) / 10 if x >= 0 \
        else -int(math.floor(-x * 10 + 0.5)) / 10


def _round_int(x):
    """Pembulatan integer (setengah menjauhi nol)."""
    return int(math.floor(x + 0.5)) if x >= 0 \
        else -int(math.floor(-x + 0.5))


# ---------- ingest seri Body Battery ----------

def parse_bb_payload(payload):
    """Payload reports/daily -> daftar (date, epoch_ms, level)."""
    out = []
    if not isinstance(payload, list):
        return out
    for item in payload:
        if not isinstance(item, dict):
            continue
        d = item.get("date")
        arr = item.get("bodyBatteryValuesArray") or []
        if not d:
            continue
        for pair in arr:
            if isinstance(pair, (list, tuple)) and len(pair) >= 2 \
                    and pair[0] is not None and pair[1] is not None:
                out.append((d, int(pair[0]), int(pair[1])))
    return out


def store_bb_rows(conn, rows):
    """Upsert baris bb_series; mengembalikan jumlah baris ditulis."""
    import history_store
    history_store.ensure_integrity_schema(conn)
    conn.executemany(
        "INSERT OR REPLACE INTO bb_series (date, epoch_ms, level)"
        " VALUES (?, ?, ?)", rows)
    conn.commit()
    return len(rows)


def _helper_raw(endpoint, params):
    """Satu panggilan helper `raw` dengan GARMIN_RAW_DIR terpasang
    (respons tercatat di raw store). Mengembalikan body terparse
    (bisa None untuk body kosong). HTTP 400 = None yang sah
    (rentang di luar jangkauan Garmin, pola endpoint tidur)."""
    here = Path(__file__).resolve().parent
    helper = str(here / "garmin_helper.py")
    import history_store
    env = {**os.environ,
           "GARMIN_RAW_DIR": str(history_store.GARMIN_HOME / "raw")}
    args = [sys.executable, helper, "raw", endpoint]
    for k, v in params:
        args += ["--param", f"{k}={v}"]
    r = subprocess.run(args, capture_output=True, text=True,
                       timeout=180, env=env)
    if r.returncode != 0:
        if "HTTP 400" in (r.stderr or ""):
            return None
        raise RuntimeError(
            f"helper {endpoint} gagal: {(r.stderr or '')[-300:]}")
    return json.loads(r.stdout) if r.stdout.strip() else None


def _fetch_bb_chunk(start, end):
    """Satu panggilan reports/daily untuk rentang <= 28 hari."""
    body = _helper_raw(BB_ENDPOINT, [("startDate", start.isoformat()),
                                     ("endDate", end.isoformat())])
    return body if isinstance(body, list) else []


def ingest_bb_window(conn, start, end):
    """Ambil + simpan seri BB untuk rentang tanggal inklusif
    (dipecah per 28 hari). Mengembalikan laporan hitungan."""
    rows_all = []
    sub = start
    while sub <= end:
        sub_end = min(sub + timedelta(days=27), end)
        rows_all.extend(parse_bb_payload(_fetch_bb_chunk(sub, sub_end)))
        sub = sub_end + timedelta(days=1)
    n = store_bb_rows(conn, rows_all)
    dates = sorted({d for d, _, _ in rows_all})
    return {"tanggal_terisi": len(dates), "sampel": n,
            "dari": dates[0] if dates else None,
            "sampai": dates[-1] if dates else None}


def cakupan_bb(conn):
    try:
        n, lo, hi, total = conn.execute(
            "SELECT COUNT(DISTINCT date), MIN(date), MAX(date),"
            " COUNT(*) FROM bb_series").fetchone()
    except Exception:
        return {"tanggal_terisi": 0, "dari": None, "sampai": None,
                "sampel": 0}
    return {"tanggal_terisi": n or 0, "dari": lo, "sampai": hi,
            "sampel": total or 0}


def _asof_default():
    raw = os.environ.get("SYNC_ASOF")
    if raw:
        try:
            return datetime.fromisoformat(raw)
        except ValueError:
            pass
    return datetime.now(JKT)


def backfill_bb(days=14, end=None):
    """Backfill satu kali seri BB pada DB GARMIN_HOME aktif."""
    import history_store
    if end is None:
        end = _asof_default().date()
    start = end - timedelta(days=days - 1)
    conn = history_store.connect()
    try:
        laporan = ingest_bb_window(conn, start, end)
        return {"ingest": laporan, "cakupan": cakupan_bb(conn)}
    finally:
        conn.close()


# ---------- ingest seri detak jantung (D40) ----------

def parse_hr_payload(payload, fallback_date=None):
    """Payload dailyHeartRate -> daftar (date, epoch_ms, bpm).

    Bentuk terverifikasi dari raw tersimpan: objek dengan
    `calendarDate` + `heartRateValues` = [[epochMs, bpm], ...]
    (sampel tiap ±2 menit). Sampel bpm None/<= 0 dibuang (bukan
    bacaan sah)."""
    out = []
    if not isinstance(payload, dict):
        return out
    d = payload.get("calendarDate") or fallback_date
    if not d:
        return out
    for pair in payload.get("heartRateValues") or []:
        if isinstance(pair, (list, tuple)) and len(pair) >= 2 \
                and pair[0] is not None and pair[1] is not None \
                and pair[1] > 0:
            out.append((d, int(pair[0]), int(pair[1])))
    return out


def store_hr_rows(conn, rows):
    """Upsert baris hr_series; mengembalikan jumlah baris ditulis."""
    import history_store
    history_store.ensure_integrity_schema(conn)
    conn.executemany(
        "INSERT OR REPLACE INTO hr_series (date, epoch_ms, bpm)"
        " VALUES (?, ?, ?)", rows)
    conn.commit()
    return len(rows)


def ingest_hr_week(conn, target):
    """Ambil + simpan seri HR untuk tanggal-tanggal minggu
    kalender `target` (Senin..target). Satu panggilan helper per
    tanggal. Mengembalikan laporan hitungan."""
    monday = target - timedelta(days=target.weekday())
    rows_all = []
    d = monday
    while d <= target:
        body = _helper_raw(HR_ENDPOINT, [("date", d.isoformat())])
        rows_all.extend(parse_hr_payload(body, d.isoformat()))
        d += timedelta(days=1)
    n = store_hr_rows(conn, rows_all)
    dates = sorted({r[0] for r in rows_all})
    return {"tanggal_terisi": len(dates), "sampel": n,
            "dari": dates[0] if dates else None,
            "sampai": dates[-1] if dates else None}


def cakupan_hr(conn):
    try:
        n, lo, hi, total = conn.execute(
            "SELECT COUNT(DISTINCT date), MIN(date), MAX(date),"
            " COUNT(*) FROM hr_series").fetchone()
    except Exception:
        return {"tanggal_terisi": 0, "dari": None, "sampai": None,
                "sampel": 0}
    return {"tanggal_terisi": n or 0, "dari": lo, "sampai": hi,
            "sampel": total or 0}


def backfill_hr_week(target=None):
    """Backfill satu kali seri HR minggu berjalan pada DB
    GARMIN_HOME aktif."""
    import history_store
    if target is None:
        target = _asof_default().date()
    conn = history_store.connect()
    try:
        laporan = ingest_hr_week(conn, target)
        return {"ingest": laporan, "cakupan": cakupan_hr(conn)}
    finally:
        conn.close()


# ---------- analisis matriks minggu kalender (D40) ----------

def _exclusion_ranges(activities):
    """Rentang eksklusi per tanggal: [mulai-15m, selesai+30m]
    dalam datetime Asia/Jakarta (start_local adalah waktu lokal
    naif). activities: baris (name, start_local, duration_s)."""
    per_date = {}
    for name, start_local, dur in activities:
        if not start_local:
            continue
        try:
            mulai = datetime.fromisoformat(start_local).replace(
                tzinfo=JKT)
        except ValueError:
            continue
        selesai = mulai + timedelta(seconds=dur or 0)
        rng = (mulai - BUFFER_SEBELUM, selesai + BUFFER_SESUDAH, name)
        per_date.setdefault(mulai.date().isoformat(), []).append(rng)
    return per_date


def _in_exclusion(t, ranges):
    return any(s <= t < e for s, e, _ in ranges)


def _segmen_waktu(t, ranges):
    """Segmen bebas-olahraga yang memuat t sebagai (batas_bawah,
    batas_atas) — masing-masing datetime atau None (tak
    berhingga). None bila t berada DI DALAM rentang olahraga."""
    lo = None
    hi = None
    for s, e, _ in ranges:
        if s <= t < e:
            return None
        if e <= t and (lo is None or e > lo):
            lo = e
        if s > t and (hi is None or s < hi):
            hi = s
    return lo, hi


def _kurva_bb(day_samples, ranges, bb_max=None, bb_min=None):
    """Kurva BB satu hari untuk interpolasi (D46): titik
    [(datetime, float)] terurut dari bb_series, sampel di dalam
    rentang olahraga dibuang, ditambah jangkar bb_max harian
    (pada waktu sampel BB tertinggi hari itu) dan bb_min
    harian (pada waktu sampel terendah) bila tersedia."""
    pts = {}
    for t, lv in day_samples:
        if not _in_exclusion(t, ranges):
            pts[t] = float(lv)
    if day_samples:
        t_hi, lv_hi = max(day_samples, key=lambda p: p[1])
        if bb_max is not None and not _in_exclusion(t_hi, ranges):
            pts[t_hi] = max(pts.get(t_hi, float(lv_hi)),
                            float(bb_max))
        t_lo, lv_lo = min(day_samples, key=lambda p: p[1])
        if bb_min is not None and not _in_exclusion(t_lo, ranges):
            pts[t_lo] = min(pts.get(t_lo, float(lv_lo)),
                            float(bb_min))
    return sorted(pts.items())


def _interp(points, t, ranges):
    """Nilai interpolasi linear kurva pada waktu t. None bila t
    di dalam rentang olahraga atau tidak ada pasangan sampel
    pengapit di segmen yang sama (interpolasi tidak menyeberang
    olahraga dan tidak mengekstrapolasi)."""
    seg = _segmen_waktu(t, ranges)
    if seg is None:
        return None
    lo, hi = seg
    prev = None
    nxt = None
    for tt, lv in points:
        if lo is not None and tt < lo:
            continue
        if hi is not None and tt >= hi:
            continue
        if tt <= t:
            prev = (tt, lv)
        if tt >= t and nxt is None:
            nxt = (tt, lv)
    if prev is None or nxt is None:
        return None
    if prev[0] == nxt[0]:
        return float(prev[1])
    frac = (t - prev[0]).total_seconds() \
        / (nxt[0] - prev[0]).total_seconds()
    return prev[1] + (nxt[1] - prev[1]) * frac


def klasifikasi_hibrida(bb_awal, bb_akhir, delta_bb, delta_hr,
                        rhr_kosong, bb_kosong):
    """Klasifikasi status sel lampau model hibrida (D46),
    BERURUTAN persis keputusan:
    sensor_gap hanya bila RHR kosong DAN data BB hari itu
    kosong total (pemanggil menjamin sampel HR ada); lalu
    floor_depleted -> high_drain -> moderate_drain ->
    recharged -> neutral. Sinyal yang null tidak memicu
    klausanya; deltaBB null + deltaHR ada tetap terklasifikasi
    dari deltaHR saja."""
    if rhr_kosong and bb_kosong:
        return "sensor_gap"
    if delta_bb is not None and bb_awal is not None \
            and bb_akhir is not None \
            and bb_awal <= LANTAI_BB and bb_akhir <= LANTAI_BB \
            and delta_bb >= -1:
        return "floor_depleted"
    if (delta_bb is not None and delta_bb <= -19) \
            or (delta_hr is not None and delta_hr > 22):
        return "high_drain"
    if (delta_bb is not None and -18 <= delta_bb <= -9) \
            or (delta_hr is not None and 13 <= delta_hr <= 22):
        return "moderate_drain"
    if delta_bb is not None and delta_bb > 2 \
            and (delta_hr is None or delta_hr <= 10):
        return "recharged"
    return "neutral"


def analyze_calendar_week(db_path, target, asof):
    """Blok snapshot `ambientStrain` model D40 untuk minggu
    kalender tanggal `target` (ISO str/date), dievaluasi per
    `asof` (ISO datetime/str; naive dianggap Asia/Jakarta)."""
    if isinstance(target, str):
        target_d = date.fromisoformat(target)
    else:
        target_d = target
    if isinstance(asof, str):
        asof_dt = datetime.fromisoformat(asof)
    else:
        asof_dt = asof
    if asof_dt.tzinfo is None:
        asof_dt = asof_dt.replace(tzinfo=JKT)
    monday = target_d - timedelta(days=target_d.weekday())
    week_dates = [monday + timedelta(days=i) for i in range(7)]

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        lo, hi = week_dates[0].isoformat(), week_dates[-1].isoformat()
        bb_samples = {}
        try:
            for r in conn.execute(
                    "SELECT date, epoch_ms, level FROM bb_series"
                    " WHERE date BETWEEN ? AND ? ORDER BY epoch_ms",
                    (lo, hi)):
                bb_samples.setdefault(r[0], []).append(
                    (datetime.fromtimestamp(r[1] / 1000, JKT), r[2]))
        except Exception:
            bb_samples = {}
        hr_samples = {}
        try:
            for r in conn.execute(
                    "SELECT date, epoch_ms, bpm FROM hr_series"
                    " WHERE date BETWEEN ? AND ? ORDER BY epoch_ms",
                    (lo, hi)):
                hr_samples.setdefault(r[0], []).append(
                    (datetime.fromtimestamp(r[1] / 1000, JKT),
                     r[2]))
        except Exception:
            hr_samples = {}
        # D46: RHR + ekstrem BB harian per tanggal (sinyal B &
        # jangkar kurva). Defensif: DB fixture lama tanpa kolom
        # ini -> semua None (deltaHR null, tanpa jangkar).
        daily_extra = {}
        try:
            for r in conn.execute(
                    "SELECT date, resting_hr, bb_max, bb_min"
                    " FROM daily WHERE date BETWEEN ? AND ?",
                    (lo, hi)):
                daily_extra[r[0]] = {"rhr": r[1], "bb_max": r[2],
                                     "bb_min": r[3]}
        except Exception:
            daily_extra = {}
        act_rows = []
        try:
            act_rows = conn.execute(
                "SELECT name, start_local, duration_seconds, avg_hr"
                " FROM activities"
                " WHERE substr(start_local, 1, 10) BETWEEN ? AND ?"
                " AND COALESCE(deleted_in_garmin, 0) = 0"
                " ORDER BY start_local",
                (lo, hi)).fetchall()
        except Exception:
            act_rows = []
        excl = _exclusion_ranges(
            [(r[0], r[1], r[2]) for r in act_rows])
        sleep_score = {}
        try:
            for r in conn.execute(
                    "SELECT date, sleep_score FROM daily"
                    " WHERE date BETWEEN ? AND ?",
                    (lo, hi)):
                if r[1] is not None:
                    sleep_score[r[0]] = r[1]
        except Exception:
            sleep_score = {}
        bb_charged = {}
        try:
            for r in conn.execute(
                    "SELECT date, bb_charged FROM daily"
                    " WHERE date BETWEEN ? AND ?",
                    (lo, hi)):
                if r[1] is not None:
                    bb_charged[r[0]] = r[1]
        except Exception:
            bb_charged = {}

        cells = []
        block_order = [b["id"] for b in BLOCKS]
        for d in week_dates:
            iso = d.isoformat()
            ranges = excl.get(iso, [])
            day_bb = bb_samples.get(iso, [])
            day_hr = hr_samples.get(iso, [])
            extra = daily_extra.get(iso) or {}
            rhr = extra.get("rhr")
            kurva = _kurva_bb(day_bb, ranges, extra.get("bb_max"),
                              extra.get("bb_min"))
            for blk in BLOCKS:
                b_start = datetime.combine(d, blk["start"], JKT)
                b_end = datetime.combine(d, blk["end"], JKT)
                names = []
                for s, e, nm in ranges:
                    if s < b_end and e > b_start and nm \
                            and nm not in names:
                        names.append(nm)
                delta = None
                drain = None
                delta_hr = None
                if d > target_d or (d == target_d
                                    and b_end > asof_dt):
                    status = "future"
                elif names:
                    status = "excluded"
                elif not any(b_start - TOLERANSI_PAKAI <= t
                             <= b_end + TOLERANSI_PAKAI
                             for t, _ in day_hr):
                    status = "no_wear"
                else:
                    # D46 Sinyal B: median HR non-olahraga blok
                    # dikurangi RHR hari itu.
                    bersih = [bpm for t, bpm in day_hr
                              if b_start <= t < b_end
                              and not _in_exclusion(t, ranges)]
                    if bersih and rhr is not None:
                        import statistics
                        delta_hr = _round_int(
                            statistics.median(bersih) - rhr)
                    # D46 Sinyal A: interpolasi kurva BB pada
                    # batas blok (tidak menyeberang olahraga).
                    bb_awal = _interp(kurva, b_start, ranges)
                    bb_akhir = _interp(kurva, b_end, ranges)
                    if bb_awal is not None and bb_akhir is not None:
                        delta = _round1(bb_akhir - bb_awal)
                        jam_blok = (b_end - b_start
                                    ).total_seconds() / 3600.0
                        drain = _round1(max(0, -delta) / jam_blok)
                    status = klasifikasi_hibrida(
                        bb_awal, bb_akhir, delta, delta_hr,
                        rhr is None, len(day_bb) == 0)
                cells.append({
                    "date": iso, "weekday": d.weekday(),
                    "weekdayLabel": WEEKDAY_LABELS[d.weekday()],
                    "block": blk["id"], "blockLabel": blk["label"],
                    "range": blk["range"], "status": status,
                    "deltaBB": delta, "drainPerHour": drain,
                    "deltaHR": delta_hr,
                    "activities": names})

        # D46: defaultCell = sel lampau non-excluded berstatus
        # terberat (high_drain > moderate_drain > lainnya);
        # tie-break deltaBB terdalam (null paling ringan) lalu
        # paling awal kronologis.
        berat = {"high_drain": 0, "moderate_drain": 1}
        past = [c for c in cells
                if c["status"] not in ("future", "excluded")]
        default_cell = None
        if past:
            best = min(past, key=lambda c: (
                berat.get(c["status"], 2),
                c["deltaBB"] if c["deltaBB"] is not None
                else float("inf"),
                c["date"], block_order.index(c["block"])))
            default_cell = {"weekday": best["weekday"],
                            "block": best["block"]}
        insight = _ai_insight(cells, act_rows, sleep_score,
                              bb_charged, db_path)
        return {
            "weekStart": monday.isoformat(),
            "target": target_d.isoformat(),
            "blocks": [{"id": b["id"], "label": b["label"],
                        "range": b["range"]} for b in BLOCKS],
            "cells": cells,
            "defaultCell": default_cell,
            "aiInsight": insight,
        }
    finally:
        conn.close()


def _ai_insight(cells, act_rows, sleep_score, bb_charged, db_path):
    """Sintesis deterministik 2–3 kalimat (D40/D46): sel lampau
    berstatus terberat (pilihan yang sama dengan defaultCell)
    disilangkan dengan olahraga intensitas tinggi pada tanggal
    yang sama atau isi ulang BB/skor tidur malam tanggal itu;
    sinyal HR disebut bila klasifikasi ditopang deltaHR;
    ditutup 1 implikasi praktis. Belum ada sel lampau
    terevaluasi -> kalimat jujur minggu baru berjalan."""
    block_order = [b["id"] for b in BLOCKS]
    berat = {"high_drain": 0, "moderate_drain": 1}
    past = [c for c in cells
            if c["status"] not in ("future", "excluded")]
    if not past:
        return ("Minggu ini baru berjalan dan pola kurasan energi "
                "non-fisik belum terbaca — belum ada blok lampau "
                "dengan data Body Battery yang cukup untuk "
                "dinilai.")
    best = min(past, key=lambda c: (
        berat.get(c["status"], 2),
        c["deltaBB"] if c["deltaBB"] is not None
        else float("inf"),
        c["date"], block_order.index(c["block"])))
    sinyal = []
    if best["deltaBB"] is not None:
        sinyal.append(
            f"perubahan Body Battery {best['deltaBB']} poin "
            "dalam blok itu")
    if best.get("deltaHR") is not None:
        sinyal.append(
            f"detak jantung non-olahraga "
            f"{best['deltaHR']:+d} bpm dari detak istirahat")
    if sinyal:
        first = (f"Kurasan energi non-fisik terberat minggu ini "
                 f"terjadi pada {best['weekdayLabel']} "
                 f"{best['blockLabel']} ({best['range']}), "
                 f"dengan " + " dan ".join(sinyal) + ".")
    else:
        first = (f"Blok lampau terberat minggu ini sejauh ini "
                 f"adalah {best['weekdayLabel']} "
                 f"{best['blockLabel']} ({best['range']}), "
                 "meski sinyal Body Battery dan detak jantung "
                 "di blok itu belum cukup kuat untuk disebut "
                 "kurasan.")
    hr_maks = 195
    try:
        cfg = json.loads((Path(db_path).parent / "config.json")
                         .read_text(encoding="utf-8"))
        hr_maks = (cfg.get("pribadi") or {}).get("hrMaks") or 195
    except Exception:
        pass
    day_acts = [r for r in act_rows
                if (r[1] or "")[:10] == best["date"]]
    intense = [r for r in day_acts
               if r[3] is not None and r[3] >= 0.8 * hr_maks]
    second = None
    if intense:
        top_act = max(intense, key=lambda r: r[3])
        second = (f"Di hari yang sama, sesi {top_act[0]} "
                  f"berintensitas tinggi ikut menekan sisa "
                  f"energi, sehingga kurasan di luar olahraga "
                  f"terasa lebih berat.")
    elif best["date"] in sleep_score:
        charged = bb_charged.get(best["date"])
        isi = (f" dan isi ulang Body Battery malamnya tercatat "
               f"{charged} poin" if charged is not None else "")
        second = (f"Skor tidur malam tanggal itu adalah "
                  f"{sleep_score[best['date']]}{isi}, yang "
                  f"membantu menjelaskan pemulihan yang belum "
                  f"penuh.")
    third = ("Menjaga blok waktu itu lebih ringan atau "
             "menyisipkan jeda singkat dapat membantu menahan "
             "kurasan serupa di hari berikutnya.")
    parts = [first]
    if second:
        parts.append(second)
    parts.append(third)
    return " ".join(parts)


def main():
    import argparse
    ap = argparse.ArgumentParser(
        description="Backfill seri Body Battery / HR (Ambient "
                    "Strain)")
    ap.add_argument("--days", type=int, default=None,
                    help="backfill seri BB N hari terakhir")
    ap.add_argument("--hr", action="store_true",
                    help="backfill seri HR minggu berjalan (D40)")
    args = ap.parse_args()
    out = {}
    if args.hr:
        out["hr"] = backfill_hr_week()
    if args.days is not None or not args.hr:
        out["bb"] = backfill_bb(days=args.days or 14)
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
