#!/usr/bin/env python3
"""Backfill the Layer 3 history database from the Garmin Personal API.

Scans 90-day chunks backwards from today until two consecutive chunks
return no daily data (the account's first recorded day is 2026-10-01 as
of the first backfill), then upserts daily rows, sleep, HRV and all
activity summaries into history.db inside GARMIN_HOME (see history_store.py).
Safe to re-run: everything is upserted by date / activity id.
"""
import argparse
import json
import os
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from history_store import (GARMIN_HOME, connect, upsert_daily, upsert_activities,
                           day_row_to_history, history_range)

HELPER = str(Path(__file__).resolve().parent / "garmin_helper.py")  # Base's own helper copy (Step 0.3 closing, D8)
from datetime import datetime
from zoneinfo import ZoneInfo


def _asof_today():
    """Satu jam per run (D19, Step 0.5b): sync.py memasang SYNC_ASOF
    sekali; semua subprocess memakai tanggal itu sebagai 'hari ini'."""
    raw = os.environ.get("SYNC_ASOF")
    if raw:
        try:
            return datetime.fromisoformat(raw).date()
        except ValueError:
            pass
    return datetime.now(ZoneInfo("Asia/Jakarta")).date()


TODAY = _asof_today()

# Step 0.3: every helper call records its raw API response (endpoint,
# data date, fetch time, HTTP status, size, content hash) via garmin.py.
HELPER_ENV = {**os.environ, "GARMIN_RAW_DIR": str(GARMIN_HOME / "raw")}


def run(*args):
    r = subprocess.run([sys.executable, HELPER, *args], capture_output=True, text=True, timeout=180, env=HELPER_ENV)
    if r.returncode != 0:
        raise RuntimeError(f"helper {' '.join(args)} failed: {r.stderr[-400:]}")
    return json.loads(r.stdout)


def run_soft(*args):
    """Like run(), but returns None on failure (empty ranges can make an
    endpoint return an empty body, e.g. HRV before the first recorded day)."""
    try:
        return run(*args)
    except Exception as e:
        print(f"  (soft-fail {args[1] if len(args) > 1 else ''}: {str(e)[:100]})")
        return None


def _fetch_sleep_chunk(start, end):
    """Ringkasan tidur adalah endpoint WAJIB (D20 butir 3, Step 0.5c):
    kegagalannya menggagalkan run sebagai SESAAT — kecuali HTTP 400,
    yang berarti rentang di luar jangkauan Garmin (sah: kosong)."""
    try:
        part = run("raw", "/sleep-service/sleep/dailySleepSummariesByDate",
                   "--param", f"startDate={start.isoformat()}",
                   "--param", f"endDate={end.isoformat()}")
    except RuntimeError as e:
        if "HTTP 400" in str(e):
            return []
        raise
    return part if isinstance(part, list) else []


def _galat_batas_laju_atau_timeout(e):
    """D180-G Poin 2: deteksi galat yang menandakan pembatasan laju
    (HTTP 429) atau timeout, dari RuntimeError yang dibungkus run()
    (helper garmin.py melempar teks status sesudah mencoba ulang
    429/5xx di dalamnya) maupun dari pengecualian timeout langsung
    (mis. subprocess.TimeoutExpired dari batas 180 dtk di run()).
    Hanya galat jenis ini yang boleh memicu fallback serial;
    galat lain (termasuk HTTP 500 dari endpoint wajib) TIDAK
    memicunya dan tetap melempar seperti sebelumnya."""
    if e is None:
        return False
    nama = type(e).__name__.lower()
    if "timeout" in nama:
        return True
    pesan = str(e).lower()
    return ("429" in pesan
            or "too many requests" in pesan
            or "rate limit" in pesan
            or "rate-limit" in pesan
            or "timeout" in pesan
            or "timed out" in pesan
            or "timeoutexpired" in pesan)


def fetch_chunk(start, end):
    # dailysummaries adalah endpoint WAJIB (D20 butir 3): kegagalan =
    # run gagal SESAAT (helper sudah mencoba ulang 429/5xx di dalamnya;
    # sync.py mencoba ulang fase ini 1x). run_soft TIDAK dipakai di
    # sini lagi — respons kosong yang sah tetap HTTP 200 ber-body kosong.
    # WP-6 (D175-G): tiga kelompok panggilan ini saling bebas —
    # dijalankan sejajar agar waktu tunggu jaringan tidak serial;
    # hasil dan semantik kegagalannya identik dengan urutan lama
    # (kegagalan endpoint wajib tetap melempar dari kelompoknya).
    from concurrent.futures import ThreadPoolExecutor

    def _ambil_daily():
        return run("raw", "/usersummary-service/v2/dailysummaries",
                   "--param", f"startDate={start.isoformat()}", "--param", f"endDate={end.isoformat()}") or {}

    def _ambil_sleeps():
        # Sleep summaries reject ranges over ~31 days: fetch in 28-day sub-chunks.
        out = []
        sub = start
        while sub <= end:
            sub_end = min(sub + timedelta(days=27), end)
            out.extend(_fetch_sleep_chunk(sub, sub_end))
            sub = sub_end + timedelta(days=1)
        return out

    def _ambil_hrv():
        return run_soft("raw", f"/hrv-service/hrv/daily/{start.isoformat()}/{end.isoformat()}") or {}

    def _jalankan_paralel():
        with ThreadPoolExecutor(max_workers=3) as ex:
            f_daily = ex.submit(_ambil_daily)
            f_sleeps = ex.submit(_ambil_sleeps)
            f_hrv = ex.submit(_ambil_hrv)
            return f_daily.result(), f_sleeps.result(), f_hrv.result()

    def _jalankan_serial():
        # Urutan seri lama persis: satu per satu, tanpa paralel.
        daily_s = _ambil_daily()
        sleeps_s = _ambil_sleeps()
        hrv_s = _ambil_hrv()
        return daily_s, sleeps_s, hrv_s

    # D180-G Poin 2: fallback serial OTOMATIS satu kali bila jalur
    # paralel kena HTTP 429 / timeout. Tidak ada loop / pengulangan
    # agresif: sesudah satu percobaan serial, galat apa pun dari
    # jalur serial melempar seperti biasa (semantik endpoint wajib
    # tidak berubah; HTTP 400 tidur tetap sah-kosong lewat
    # _fetch_sleep_chunk; HRV tetap soft lewat run_soft).
    try:
        daily, sleeps, hrv = _jalankan_paralel()
    except Exception as e:
        if not _galat_batas_laju_atau_timeout(e):
            raise
        print(f"  [peringatan] penarikan paralel kena batas laju/timeout "
              f"({str(e)[:160]}); menjalankan ulang SERI satu kali "
              f"(fallback D180-G) ...")
        daily, sleeps, hrv = _jalankan_serial()
        print("  [info] fallback seri selesai; hasil seri dipakai.")
    sleep_by = {s["calendarDate"]: s for s in sleeps if isinstance(s, dict)}
    hrv_by = {h["calendarDate"]: h for h in hrv.get("hrvSummaries", [])}
    rows = []
    for d in daily.get("data", []):
        dt = d["calendarDate"]
        mv, cal, hr = d.get("movement", {}) or {}, d.get("calories", {}) or {}, d.get("heartRate", {}) or {}
        st, bb, im = d.get("stress", {}) or {}, d.get("bodyBattery", {}) or {}, d.get("intensityMinutes", {}) or {}
        sl, hv = sleep_by.get(dt, {}), hrv_by.get(dt, {})
        score = ((sl.get("sleepScores") or {}).get("overall") or {}).get("value")
        rows.append(day_row_to_history({
            "date": dt,
            "steps": (mv.get("steps") or {}).get("value"),
            "stepGoal": (mv.get("steps") or {}).get("goal"),
            "distanceMeters": (mv.get("steps") or {}).get("distanceInMeters"),
            "floorsAscended": (mv.get("floorsAscended") or {}).get("value"),
            "caloriesTotal": cal.get("burnedTotal"),
            "caloriesActive": cal.get("burnedActive"),
            "caloriesResting": cal.get("burnedResting"),
            "restingHeartRate": hr.get("restingValue"),
            "minHeartRate": hr.get("minValue"),
            "maxHeartRate": hr.get("maxValue"),
            "stressAvg": st.get("avgLevel"),
            "stressMax": st.get("maxLevel"),
            "stressQualifier": st.get("qualifier"),
            "bodyBatteryMax": bb.get("maxValue"),
            "bodyBatteryMin": bb.get("minValue"),
            "bodyBatteryLatest": bb.get("latestValue"),
            "bodyBatteryCharged": bb.get("chargedValue"),
            "bodyBatteryDrained": bb.get("drainedValue"),
            "intensityModerate": im.get("moderate"),
            "intensityVigorous": im.get("vigorous"),
            "intensityTotal": (im.get("moderate") or 0) + 2 * (im.get("vigorous") or 0),
            "sleepSeconds": sl.get("sleepTimeSeconds"),
            "sleepDeepSeconds": sl.get("deepSleepSeconds"),
            "sleepLightSeconds": sl.get("lightSleepSeconds"),
            "sleepRemSeconds": sl.get("remSleepSeconds"),
            "sleepAwakeSeconds": sl.get("awakeSleepSeconds"),
            "sleepScore": score,
            "sleepAvgSpO2": sl.get("averageSpO2Value"),
            "sleepAvgHeartRate": sl.get("avgHeartRate"),
            # Step 0.9 (D7 aktivasi): respirasi tidur dari ringkasan
            # tidur yang sama (averageRespirationValue); absen -> None
            # -> NULL di daily (aturan kehadiran D20).
            "respirasiTidur": sl.get("averageRespirationValue"),
            "hrvLastNightAvg": hv.get("lastNightAvg"),
            "hrvWeeklyAvg": hv.get("weeklyAvg"),
            "hrvStatus": hv.get("status"),
            "hrvBaselineLow": (hv.get("baseline") or {}).get("balancedLow"),
            "hrvBaselineHigh": (hv.get("baseline") or {}).get("balancedUpper"),
        }))
    return rows


def _rentang_target_seri(conn, lo, hi, today):
    """SI-28(c) (D140-G): rentang tanggal target ingest seri
    HR/BB. Mengembalikan (daftar rentang (awal, akhir) inklusif
    yang bersebelahan, sapuan_penuh bool).

    Aturan: tanggal belum FINAL menurut tabel date_finality
    tersimpan ∪ 14 hari terakhir sampai `today`, diiris ke
    [lo, hi]. Sapuan penuh (seluruh [lo, hi]) bila penanda meta
    'sapuan_seri_penuh_terakhir' belum ada atau berusia ≥ 7
    hari; penanda diperbarui pada sapuan penuh. Tabel finalitas
    tak terbaca -> jendela 14 hari saja (perilaku aman: tanggal
    lama dianggap selesai)."""
    sapuan_penuh = False
    try:
        row = conn.execute(
            "SELECT value FROM meta WHERE key ="
            " 'sapuan_seri_penuh_terakhir'").fetchone()
        terakhir = None
        if row and row[0]:
            try:
                terakhir = date.fromisoformat(str(row[0])[:10])
            except ValueError:
                terakhir = None
        if terakhir is None or (today - terakhir).days >= 7:
            sapuan_penuh = True
    except Exception:
        sapuan_penuh = False
    if sapuan_penuh:
        try:
            conn.execute(
                "INSERT OR REPLACE INTO meta (key, value)"
                " VALUES ('sapuan_seri_penuh_terakhir', ?)",
                (today.isoformat(),))
            conn.commit()
        except Exception:
            pass
        return [(lo, hi)], True
    target = set()
    d = max(lo, today - timedelta(days=13))
    while d <= min(hi, today):
        target.add(d)
        d += timedelta(days=1)
    try:
        for (tgl,) in conn.execute(
                "SELECT date FROM date_finality"
                " WHERE status != 'FINAL'"):
            try:
                dd = date.fromisoformat(str(tgl))
            except ValueError:
                continue
            if lo <= dd <= hi:
                target.add(dd)
    except Exception:
        pass
    rentang = []
    for d in sorted(target):
        if rentang and (d - rentang[-1][1]).days == 1:
            rentang[-1] = (rentang[-1][0], d)
        else:
            rentang.append((d, d))
    return rentang, False


def main():
    ap = argparse.ArgumentParser(description="Backfill history.db from Garmin")
    ap.add_argument("--days", type=int, default=None,
                    help="Only backfill the last N days (default: full scan back to the first recorded day)")
    args = ap.parse_args()
    conn = connect()
    fetched_ranges = []
    total = 0

    def _guard_missing_daily(start, end, rows):
        """D23 (Step 0.5c): record harian yang tersimpan tetapi hilang
        dari respons Garmin dalam SATU sinkron = BLOKIR (jalan keluar
        F08 tetap berlaku). Hanya tanggal di dalam rentang yang baru
        diambil yang dinilai."""
        fetched = {r["date"] for r in rows}
        stored = {r[0] for r in conn.execute(
            "SELECT date FROM daily WHERE date BETWEEN ? AND ?",
            (start.isoformat(), end.isoformat()))}
        missing = sorted(stored - fetched)
        if missing:
            raise RuntimeError(
                "Integritas D23: record harian hilang dari respons Garmin "
                f"dalam satu sinkron: {', '.join(missing)}")

    if args.days:
        start = TODAY - timedelta(days=args.days - 1)
        rows = fetch_chunk(start, TODAY)
        fetched_ranges.append((start, TODAY))
        print(f"chunk {start} .. {TODAY}: {len(rows)} days (--days {args.days})")
        _guard_missing_daily(start, TODAY, rows)
        if rows:
            upsert_daily(conn, rows)
            total += len(rows)
    else:
        end = TODAY
        empty_streak = 0
        # SI-28(a) (D140-G): berhenti di lantai data — tanggal
        # daily paling awal yang tersimpan dibaca dari basis data
        # (BUKAN tanggal tertanam): bongkahan yang seluruhnya
        # sebelum lantai terbukti selalu kosong (payload HRV
        # 0 byte) dan hanya membuang panggilan. Basis data kosong
        # (lantai None) mempertahankan perilaku lama persis
        # (berhenti sesudah 2 bongkahan kosong berurutan).
        _lr = conn.execute("SELECT MIN(date) FROM daily").fetchone()
        lantai = None
        if _lr and _lr[0]:
            try:
                lantai = date.fromisoformat(_lr[0])
            except ValueError:
                lantai = None
        while empty_streak < 2:
            if lantai is not None and end < lantai:
                print(f"chunk dihentikan di lantai data {lantai} "
                      "(SI-28a: bongkahan pra-data tidak diambil)")
                break
            start = end - timedelta(days=89)
            rows = fetch_chunk(start, end)
            fetched_ranges.append((start, end))
            print(f"chunk {start} .. {end}: {len(rows)} days")
            _guard_missing_daily(start, end, rows)
            if rows:
                upsert_daily(conn, rows)
                total += len(rows)
                empty_streak = 0
            else:
                empty_streak += 1
            end = start - timedelta(days=1)

    acts = run("raw", "/activitylist-service/activities/search/activities",
               "--param", "start=0", "--param", "limit=500")
    arows = [{
        "id": a.get("activityId"),
        "name": a.get("activityName"),
        "type": (a.get("activityType") or {}).get("typeKey"),
        "start_local": a.get("startTimeLocal"),
        "location": a.get("locationName"),
        "distance_meters": a.get("distance"),
        "duration_seconds": a.get("duration"),
        "calories": a.get("calories"),
        "avg_hr": a.get("averageHR"),
        "max_hr": a.get("maxHR"),
        "avg_speed_mps": a.get("averageSpeed"),
        "elevation_gain": a.get("elevationGain"),
        "elevation_loss": a.get("elevationLoss"),
    } for a in acts if isinstance(a, dict)]
    # --- Tombstone aktivitas (D23(b), Step 0.5c) ---
    # Aktivitas yang absen dari respons daftar pada 2 sinkron sukses
    # berturut-turut ditandai DIHAPUS_DI_GARMIN: barisnya tetap (dihitung
    # G01), tetapi keluar dari semua perhitungan. Absen > 2 aktivitas
    # dalam satu sinkron = BLOKIR. Karena pekerjaan ini terjadi di DB
    # kandidat sync.py, absen yang tercatat hanya bertahan bila gate
    # lulus (sinkron sukses) — sesuai bunyi D23.
    from history_store import current_seq, ensure_integrity_schema
    ensure_integrity_schema(conn)
    seq = current_seq(conn)
    asof_iso = os.environ.get("SYNC_ASOF") or datetime.now(
        ZoneInfo("Asia/Jakarta")).isoformat()
    fetched_ids = {a["id"] for a in arows if a.get("id") is not None}
    stored_flags = {r[0]: (r[1] or 0) for r in conn.execute(
        "SELECT id, deleted_in_garmin FROM activities")}
    missing_acts = sorted(
        i for i, fl in stored_flags.items() if not fl and i not in fetched_ids)
    if len(missing_acts) > 2:
        raise RuntimeError(
            "Integritas D23: aktivitas hilang dari respons Garmin dalam "
            f"satu sinkron ({len(missing_acts)} > 2): "
            + ", ".join(str(i) for i in missing_acts))
    for aid in missing_acts:
        ab = conn.execute(
            "SELECT first_seq, last_seq FROM activity_absence WHERE id = ?",
            (aid,)).fetchone()
        if ab and ab[1] == seq - 1:
            conn.execute(
                "UPDATE activities SET deleted_in_garmin = 1,"
                " tombstoned_at = ? WHERE id = ?", (asof_iso, aid))
            conn.execute("DELETE FROM activity_absence WHERE id = ?", (aid,))
            print(f"tombstone D23: aktivitas {aid} ditandai DIHAPUS_DI_GARMIN")
        elif ab and ab[1] >= seq:
            pass  # absen tercatat di run yang sama (fase berulang)
        elif ab:
            conn.execute(
                "UPDATE activity_absence SET first_seq = ?, last_seq = ?"
                " WHERE id = ?", (seq, seq, aid))
        else:
            conn.execute(
                "INSERT INTO activity_absence (id, first_seq, last_seq)"
                " VALUES (?, ?, ?)", (aid, seq, seq))
    for aid in fetched_ids:
        conn.execute("DELETE FROM activity_absence WHERE id = ?", (aid,))
        if stored_flags.get(aid) == 1:
            print(f"aktivitas {aid} muncul kembali — tombstone dicabut oleh upsert")
    upsert_activities(conn, arows)
    conn.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('backfilled_at', ?)",
                 (TODAY.isoformat(),))
    conn.commit()
    print("upserted daily rows (with overlap):", total, "| activities:", len(arows))
    print("history range:", history_range(conn))
    # Step 0.3: ingest the raw response index, then explicitly mark every
    # fetched date that returned no daily summary as "tidak ada data".
    import raw_store
    n_raw = raw_store.ingest(conn)
    missing = []
    for (rs, re_) in fetched_ranges:
        d = rs
        while d <= re_:
            if not conn.execute("SELECT 1 FROM daily WHERE date = ?", (d.isoformat(),)).fetchone():
                missing.append(d.isoformat())
            d += timedelta(days=1)
    n_mark = raw_store.mark_no_data(
        conn, missing, os.environ.get("SYNC_ASOF")
        or datetime.now(ZoneInfo("Asia/Jakarta")).isoformat())
    print(f"raw responses ingested: {n_raw} | 'tidak ada data' markers: {n_mark}")
    # SI-28(c) (D140-G): jendela ingest seri dibatasi ke tanggal
    # yang masih bisa berubah — tanggal belum FINAL (finalitas
    # tersimpan) ditambah 14 hari terakhir — diiris ke rentang
    # yang baru diambil. Mitigasi sesuai rumusan usulan: sapuan
    # penuh mingguan (meta 'sapuan_seri_penuh_terakhir'; sapuan
    # pertama sesudah aturan ini berlaku juga penuh). Tanggal
    # FINAL di luar jendela tidak diambil ulang: serinya sudah
    # tersimpan dan tanggal FINAL menurut kontrak D21 tidak
    # berubah lagi.
    # WP-10: fetched_ranges bisa KOSONG bila lantai data
    # (SI-28a) berada sesudah TODAY — mis. basis data yang hanya
    # memuat tanggal masa depan. Dulu baris di bawah mogok
    # (min() atas himpunan kosong); kini rentang seri kosong
    # secara sah: tidak ada yang diambil, tidak ada yang ditelan.
    if fetched_ranges:
        lo_r = min(s for s, _ in fetched_ranges)
        hi_r = max(e for _, e in fetched_ranges)
        rentang_seri, sapuan_penuh = _rentang_target_seri(
            conn, lo_r, hi_r, TODAY)
    else:
        rentang_seri, sapuan_penuh = [], False
    if sapuan_penuh:
        print("ingest seri: sapuan penuh mingguan (SI-28c)")
    # Step 0.9b: ingest seri Body Battery intraday (kartu Ambient
    # Strain) untuk rentang target seri. Kegagalan bersifat soft
    # (pola run_soft HRV): seri BB hanya bahan kartu
    # informasional — endpoint-nya tidak boleh menggagalkan
    # sinkron inti; kekosongan data terbaca jujur di blok
    # ambientStrain.
    try:
        import ambient_strain_v2
        for (a, b) in rentang_seri:
            print("body battery ingest:",
                  ambient_strain_v2.ingest_bb_window(conn, a, b))
    except Exception as e:
        print(f"  (soft-fail bodyBattery reports: {str(e)[:120]})")
    # Gelombang 3 Graph (D68-G, menggantikan pola D40): ingest
    # seri detak jantung intraday untuk rentang target seri,
    # termasuk tanda "jam menyala tapi detak tidak terbaca" yang
    # kini disimpan ke hr_unreadable — bahan kartu Beban di luar
    # olahraga (ambient_strain_v2). Soft-fail dengan pola yang
    # sama: seri HR hanya bahan kartu informasional.
    try:
        import ambient_strain_v2
        for (a, b) in rentang_seri:
            print("heart rate ingest:",
                  ambient_strain_v2.ingest_hr_window(conn, a, b))
    except Exception as e:
        print(f"  (soft-fail dailyHeartRate: {str(e)[:120]})")
    conn.close()


if __name__ == "__main__":
    main()
