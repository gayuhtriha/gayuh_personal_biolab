# Bagian 01 dari modul build_snapshot - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade build_snapshot.py ke dalam ruang nama modul
# build_snapshot, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Build a compact Garmin snapshot for the Garmin Space (v2).

Calls the verified custom connector helper and merges range endpoints
by calendar date. Adds:
- atAGlance: today's Garmin Connect style glance cards (heart rate,
  weekly intensity minutes, calories, stress, body battery, sleep
  score, HRV status). Training Readiness is NOT exposed by the Garmin
  Personal API, so it is recorded as unavailable, never invented.
- todayDetail: today's full daily summary, sleep with local start/end,
  and a downsampled intraday heart-rate series.
- activityDetails: per-activity summary, splits, route polyline and a
  downsampled time series (HR, speed, elevation, cadence, power),
  keyed by activityId, for the clickable activity detail view.

Output: snapshot.json inside GARMIN_HOME (see history_store.py).
"""
import json
import os
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

HELPER = str(Path(__file__).resolve().parent / "garmin_helper.py")  # Base's own helper copy (Step 0.3 closing, D8)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from history_store import GARMIN_HOME


def buka_koneksi_baca_saja(db_path=None):
    """WP-3 (D172-G, R-DEV-08): SATU-SATUNYA pabrik koneksi basis
    data untuk fase PERAKITAN snapshot — koneksi dibuka lewat URI
    ``?mode=ro`` (baca-saja murni): upaya tulis apa pun pada
    koneksi ini ditolak SQLite dengan 'attempt to write a readonly
    database'. Segala pembaruan (upsert hari, hitung ulang
    baseline, pembuatan tabel, penyegaran finalitas kedua) terjadi
    di persiapan_tulis_sebelum_rakit() SEBELUM perakitan dimulai,
    pada koneksi tulis terpisah yang ditutup lebih dulu."""
    import sqlite3 as _sqro
    path = Path(db_path) if db_path else (GARMIN_HOME / "history.db")
    conn = _sqro.connect(f"file:{path}?mode=ro", uri=True)
    conn.row_factory = _sqro.Row
    # WP-6 (D175-G): perakitan membaca seri (hr/bb/activity) ->
    # tempelkan series.db baca-saja; modul perakitan lain yang
    # tidak menyentuh seri tidak terpengaruh.
    try:
        import series_store as _ssro
        _ssro.attach_series(conn, path, read_only=True)
    except Exception:
        pass
    return conn


def _flush_cache_sebelum_rakit(pending):
    """WP-3: tulis entri cache rincian aktivitas yang terkumpul
    selama pengambilan rincian — satu koneksi tulis singkat,
    ditutup SEBELUM dict snapshot (snap) dibentuk. Kegagalan
    hanya menonaktifkan cache run ini (rincian tetap terbit)."""
    if not pending:
        return
    try:
        from history_store import connect as _wconnect
        conn = _wconnect()
        try:
            conn.executemany(
                "INSERT OR REPLACE INTO activity_details_cache"
                " (activity_id, hash_ringkasan, diambil_pada,"
                " rincian) VALUES (?, ?, ?, ?)", pending)
            conn.commit()
        finally:
            conn.close()
    except Exception as e:
        print(f"WARN: simpan cache rincian gagal: {e}")


def persiapan_tulis_sebelum_rakit(days, cfg_full):
    """WP-3 (D172-G, R-DEV-08): SEMUA pembaruan basis data yang
    dulu tersebar di tengah perakitan snapshot kini terjadi di
    sini, SEBELUM perakitan dimulai, pada satu koneksi tulis yang
    ditutup sebelum fase baca-saja berjalan:

    (1) upsert 14 hari terakhir ke history.db (Layer 2/3);
    (2) hitung ulang baseline derived_daily (D79-G);
    (3) pastikan tabel completeness, life_events, dan cache
        rincian aktivitas ada (DDL idempoten yang dulu dijalankan
        modul pembaca di tengah perakitan);
    (4) bila berjalan di dalam run sinkron (GARMIN_SYNC_SEQ ada):
        penyegaran finalitas kedua (pengganti fase finalitas2
        sync.py yang dihapus WP-3) — seq sama dengan finalitas
        pertama, jadi hanya hash yang disegarkan, streak tidak
        naik dua kali, persis perilaku lama (D21).

    Mengembalikan peta baris tersimpan {tanggal: row} untuk
    overlay baca-balik penjaga null (D20/G03); None bila persiapan
    gagal (perakitan tetap berjalan baca-saja dari data yang ada).
    """
    try:
        from history_store import (connect, upsert_daily,
                                   day_row_to_history)
        conn = connect()
        try:
            upsert_daily(conn, [day_row_to_history(d) for d in days])
            conn.commit()
            try:
                # WP-10 (akar T84): upsert di atas menimpa baris
                # harian (INSERT OR REPLACE) dan mengosongkan
                # kolom provenans device_id pada jendela 14 hari;
                # isi kembali provenans dari raw rumah ini
                # SEBELUM perakitan membacanya, agar konteks
                # provenans snapshot tidak tertinggal satu run.
                from history_store import catat_provenans_dari_raw
                catat_provenans_dari_raw(conn, GARMIN_HOME / "raw")
                conn.commit()
            except Exception as e:
                print(f"WARN: provenans persiapan unavailable: {e}")
            try:
                import baselines as _bls
                _bls.compute_and_store(conn, END, cfg_full,
                                       now_iso=ASOF.isoformat())
                conn.commit()
            except Exception as e:
                print(f"WARN: baselines recompute unavailable: {e}")
            try:
                import completeness as _comp
                _comp.ensure_tables(conn)
                import life_events as _lev
                _lev.ensure_table(conn)
                conn.execute(
                    "CREATE TABLE IF NOT EXISTS "
                    "activity_details_cache ("
                    " activity_id TEXT PRIMARY KEY, hash_ringkasan"
                    " TEXT, diambil_pada TEXT, rincian TEXT)")
                conn.commit()
            except Exception as e:
                print(f"WARN: persiapan tabel unavailable: {e}")
            _seq = os.environ.get("GARMIN_SYNC_SEQ")
            if _seq:
                try:
                    from history_store import update_finality
                    update_finality(conn, ASOF, seq=int(_seq),
                                    sync_id=int(_seq))
                    conn.commit()
                except Exception as e:
                    print(f"WARN: penyegaran finalitas persiapan "
                          f"gagal: {e}")
            stored = {r["date"]: r for r in
                      conn.execute("SELECT * FROM daily")}
            return stored
        finally:
            conn.close()
    except Exception as e:
        print(f"WARN: persiapan tulis sebelum rakit gagal: {e}")
        return None

# sync.py may redirect the output to a candidate file so a failed gate
# never overwrites the last good snapshot (Step 0.3 / D9).
OUT = Path(os.environ.get("GARMIN_SNAPSHOT_OUT") or GARMIN_HOME / "snapshot.json")
from zoneinfo import ZoneInfo

def _asof():
    """Satu jam per run (D19, Step 0.5b): SYNC_ASOF dari sync.py dipakai
    sebagai 'sekarang' untuk seluruh build; tanpa env, jam dinding."""
    raw = os.environ.get("SYNC_ASOF")
    if raw:
        try:
            return datetime.fromisoformat(raw)
        except ValueError:
            pass
    return datetime.now(ZoneInfo("Asia/Jakarta"))


ASOF = _asof()
END = ASOF.date()
START = END - timedelta(days=13)
# D127-G: rentang ambil direntangkan satu hari lebih awal dari
# jendela terbit. Bila run terjadi sebelum Garmin menerbitkan
# ringkasan hari berjalan (mis. sinkron dini hari — kasus #57:
# run 00:07, payload v2 hanya 13 entri berakhir kemarin), jendela
# kalender [START..END] tidak terisi penuh dan gerbang G04
# memblokir snapshot yang sebenarnya sah. Kini payload diambil
# [FETCH_START..END] dan `days` dibentuk dari 14 tanggal TERBIT
# terakhir; rangeStart/rangeEnd dinyatakan dari hari-hari itu
# (pada run normal hasilnya persis [START..END] seperti dulu).
FETCH_START = END - timedelta(days=14)
LOCAL = timezone(timedelta(hours=7))
# Gelombang 4 (D83-G; audit A-36): offset konversi waktu tidak
# lagi diasumsikan +07:00 secara buta — build() menurunkannya
# dari zona waktu akun Garmin (settings.timeZone) bila tersedia;
# +07:00 hanya cadangan. (Untuk akun ini Asia/Bangkok = +07:00,
# jadi angka tidak berubah; perbaikannya laten.)
_TZ_AKTIF = LOCAL

# Step 0.3: helper calls record their raw API responses via garmin.py.
HELPER_ENV = {**os.environ, "GARMIN_RAW_DIR": str(GARMIN_HOME / "raw")}


def run(*args):
    r = subprocess.run([sys.executable, HELPER, *args], capture_output=True, text=True, timeout=180, env=HELPER_ENV)
    if r.returncode != 0:
        raise RuntimeError(f"helper {' '.join(args)} failed: {r.stderr[-500:]}")
    return json.loads(r.stdout)


def ms_to_local_iso(ms):
    if not ms:
        return None
    return datetime.fromtimestamp(ms / 1000, tz=_TZ_AKTIF).isoformat()


def _pilih_nilai(utama, cadangan):
    """Nilai utama bila bukan None, selain itu cadangan
    (Gelombang 4, D83-G; audit A-32): fallback atAGlance tidak
    memakai `or` agar nilai 0 yang sah (stres 0, tidur 0 =
    NOL_ASLI, langkah 0) tidak tertimpa nilai cadangan."""
    return utama if utama is not None else cadangan


# ---------- Step 0.6b: seri HR berbasis waktu, rincian stres, tahap
# tidur, dan blok insights (semua dihitung pipeline — D1) ----------

HR_GAP_MINUTES = 15  # celah antar titik seri HR di atas ini = garis putus
SHORT_NIGHT_HOURS = 6  # definisi malam pendek audit Step 0.1 (konstanta
# bernama di Python; pemindahan ke config BUKAN bagian step ini)


def fmt_id_num(v, dec=1):
    """Format angka Indonesia: ribuan '.', desimal ',' (D5 v2)."""
    if v is None:
        return "—"
    s = f"{v:,.{dec}f}"
    return s.replace(",", "\0").replace(".", ",").replace("\0", ".")


def hr_series_with_gaps(values):
    """Seri HR intraday untuk kartu At a Glance (AG01, Step 0.6b).

    Titik mentah Garmin berjarak 2 menit; seri diterbitkan memakai
    subsample [::3] (jarak nominal 6 menit) sama seperti sebelumnya
    dan nilai null dibuang. Setiap titik kini membawa `m` = menit
    sejak 00:00 Asia/Jakarta agar Space menggambar sumbu WAKTU nyata
    (00:00–23:59), bukan indeks titik. Di antara dua titik berurutan
    yang berjarak > HR_GAP_MINUTES menit disisipkan SATU titik jeda
    {t, m, hr: null} pada posisi sampel pertama yang hilang (titik
    sebelumnya + satu langkah subsample efektif) — pilihan ini membuat
    garis putus tepat di awal celah, bukan meregang melewatinya.
    Langkah efektif dihitung dari data (selisih positif terkecil antar
    titik yang dipertahankan; cadangan 6 menit)."""
    kept = []
    for ts, val in (values or [])[::3]:
        if val:
            kept.append((ts, val))
    if not kept:
        return []
    diffs = [b[0] - a[0] for a, b in zip(kept, kept[1:]) if b[0] > a[0]]
    step_ms = min(diffs) if diffs else 6 * 60 * 1000

    def point(ts, val):
        dt = datetime.fromtimestamp(ts / 1000, tz=_TZ_AKTIF)
        return {"t": dt.isoformat(), "hr": val,
                "m": dt.hour * 60 + dt.minute}

    series = []
    for i, (ts, val) in enumerate(kept):
        if i and ts - kept[i - 1][0] > HR_GAP_MINUTES * 60 * 1000:
            series.append(point(kept[i - 1][0] + step_ms, None))
        series.append(point(ts, val))
    return series


_STRESS_SEGMENTS = (("rest", "restStressDuration"),
                    ("low", "lowStressDuration"),
                    ("medium", "mediumStressDuration"),
                    ("high", "highStressDuration"))


def stress_breakdown(ds, cfg):
    """Rincian durasi stres hari berjalan (perbaikan T3, Step 0.6b).

    Sumber: field durasi usersummary/daily (detik) — BUKAN proporsi
    dailysummaries. Empat segmen zona memakai label dari config
    label.stres (urut min menaik); segmen kelima "lainnya" =
    totalStressDuration - jumlah empat zona (uncategorizedStressDuration
    + activityStressDuration Garmin), berlabel "Aktivitas & lainnya".
    pct dibulatkan largest-remainder agar jumlahnya tepat 100 bila
    total > 0; segmen 0 detik tetap dicantumkan dengan pct 0. None
    bila totalStressDuration tidak ada (hari tanpa data stres)."""
    if not ds:
        return None
    total = ds.get("totalStressDuration")
    if total is None:
        return None
    ranges = sorted((cfg or {}).get("label", {}).get("stres", []),
                    key=lambda r: r.get("min", 0))
    segs = []
    used = 0
    for i, (key, field) in enumerate(_STRESS_SEGMENTS):
        sec = ds.get(field) or 0
        used += sec
        label = ranges[i]["label"] if i < len(ranges) else key
        segs.append({"key": key, "label": label, "seconds": sec})
    segs.append({"key": "lainnya", "label": "Aktivitas & lainnya",
                 "seconds": max(0, total - used)})
    if total > 0:
        raw = [s["seconds"] * 100 / total for s in segs]
        pct = [int(x) for x in raw]
        sisa = 100 - sum(pct)
        order = sorted(range(len(segs)),
                       key=lambda i: raw[i] - pct[i], reverse=True)
        for i in order[:sisa]:
            pct[i] += 1
        for s, p in zip(segs, pct):
            s["pct"] = p
    else:
        for s in segs:
            s["pct"] = 0
    return segs


_SLEEP_STAGE_FIELDS = (("deep", "deepSleepSeconds", "sleepDeepSeconds"),
                       ("light", "lightSleepSeconds", "sleepLightSeconds"),
                       ("rem", "remSleepSeconds", "sleepRemSeconds"),
                       ("awake", "awakeSleepSeconds", "sleepAwakeSeconds"))


def sleep_stages(tsl, day, cfg):
    """Tahap tidur semalam (perbaikan T4, Step 0.6b).

    Mengembalikan (stages, windowSeconds): windowSeconds =
    deep+light+rem+awake (jendela tidur PENUH termasuk terjaga) dan
    pctWindow dihitung terhadap jendela itu — memperbaiki penyebut
    lama di Space yang tidak konsisten dengan durasi tampil. Label
    dari config label.faseTidur (urut Deep/Light/REM/Awake). Sumber
    detik: sleep harian (tsl), cadangan baris hari snapshot. (None,
    None) bila tidak ada data tahap sama sekali."""
    tsl = tsl or {}
    day = day or {}
    labels = (cfg or {}).get("label", {}).get("faseTidur", [])
    vals = []
    for i, (key, f_tsl, f_day) in enumerate(_SLEEP_STAGE_FIELDS):
        v = tsl.get(f_tsl)
        if v is None:
            v = day.get(f_day)
        vals.append((key, labels[i] if i < len(labels) else key, v))
    if all(v is None for _, _, v in vals):
        return None, None
    window = sum(v or 0 for _, _, v in vals)
    stages = [{"key": key, "label": label, "seconds": v or 0,
               "pctWindow": (round((v or 0) * 100 / window, 1)
                             if window > 0 else 0.0)}
              for key, label, v in vals]
    return stages, window
