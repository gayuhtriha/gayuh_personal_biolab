# Bagian 01 dari modul ambient_strain_v2 - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade ambient_strain_v2.py ke dalam ruang nama modul
# ambient_strain_v2, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Beban di luar olahraga — cara baru (Gelombang 3, D68-G..D73-G).

Menggantikan cara lama (model D38/D40/D46, kini diarsipkan di
arsip/ambient_strain_v1.py dan tidak lagi dipanggil). Dasar:
docs/research/RISET_AMBIENT_STRAIN_2026-12-02.md + prototipe
teruji balik ambient_strain_v2_shadow.py.

Dua lapis di modul ini:

1) Simpan seri (dipindahkan dari modul lama, diperbaiki D68-G):
   - seri Body Battery intraday (bb_series) — sama seperti dulu;
   - seri detak jantung intraday (hr_series) untuk SELURUH
     rentang tanggal yang diambil sinkron (bukan hanya minggu
     berjalan), dan entri payload yang bernilai kosong kini
     DISIMPAN ke tabel hr_unreadable sebagai tanda "jam menyala
     tapi detak tidak terbaca" (bukti jam dipakai), tidak dibuang;
   - isi ulang riwayat dari simpanan mentah lokal (raw/) tanpa
     pengambilan baru ke Garmin.

2) Hitungan cara baru (D69-G/D70-G/D72-G): satuan penilaian
   potongan 2 menit. Yang dinilai hanya menit teramati, dengan
   bobot kenaikan detak terhadap detak istirahat hari itu.
   Menit tanpa data = "tidak diketahui", keluar dari penilaian.
   "Kemungkinan tidak dipakai" hanya bila aturan majemuk ketat
   config bebanLuarOlahraga terpenuhi. Dugaan olahraga tak
   tercatat menjadi penanda terpisah, menitnya tidak masuk
   beban biasa. Warna relatif terhadap kebiasaan user sendiri
   pada bagian hari yang sama. Penilaian utama 06:00-17:30
   (Pagi/Siang/Sore); Malam diterbitkan sebagai keterangan pola
   pakai terpisah, bukan warna beban. Penurunan baterai tubuh
   dan selisih detak tetap TIDAK menentukan warna.
"""
import json
import os
import statistics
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
BLOCKS_UTAMA = [
    {"id": "pagi", "label": "Pagi", "range": "06:00–11:00",
     "start": time(6, 0), "end": time(11, 0)},
    {"id": "siang", "label": "Siang", "range": "11:00–14:00",
     "start": time(11, 0), "end": time(14, 0)},
    {"id": "sore", "label": "Sore", "range": "14:00–17:30",
     "start": time(14, 0), "end": time(17, 30)},
]
BLOCK_MALAM = {"id": "malam", "label": "Malam",
               "range": "17:30–22:30",
               "start": time(17, 30), "end": time(22, 30)}
BUFFER_SEBELUM = timedelta(minutes=15)
BUFFER_SESUDAH = timedelta(minutes=30)
SLOT_MENIT = 2

# Nilai bawaan = angka yang disahkan D72-G; config
# bebanLuarOlahraga selalu didahulukan bila tersedia.
PARAM_BAWAAN = {
    "cakupanMinTerukur": 0.5,
    "cakupanMaksNonwear": 0.2,
    "celahNonwearMenit": 120,
    "dugaanAktivitasBpm": 150,
    "dugaanBerlanjutMenit": 30,
    "dugaanBerlanjutMedianBpm": 120,
    "batasSedang": 0.5,
    "batasBerat": 1.5,
}

STATUS_LABEL = {
    "ringan": "Ringan — seperti biasanya",
    "sedang": "Tingkat sedang — lebih berat dari biasanya",
    "berat": "Berat — jauh lebih berat dari biasanya",
    "tidak_diketahui": "Tidak diketahui",
    "kemungkinan_tidak_dipakai": "Kemungkinan tidak dipakai",
    "excluded": "Olahraga tercatat",
    "future": "Belum berjalan",
}


def _param(cfg):
    p = dict(PARAM_BAWAAN)
    if isinstance(cfg, dict):
        sec = cfg.get("bebanLuarOlahraga")
        if isinstance(sec, dict):
            for k in p:
                if isinstance(sec.get(k), (int, float)):
                    p[k] = sec[k]
    return p


def _hr_maks(cfg):
    if isinstance(cfg, dict):
        v = (cfg.get("pribadi") or {}).get("hrMaks")
        if isinstance(v, (int, float)) and v > 0:
            return v
    return 195


# ---------- simpan seri Body Battery (dipindahkan dari v1) ----------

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
    import history_store
    history_store.ensure_integrity_schema(conn)
    # WP-6: tulis ke series.db bila seri sudah pindah.
    import series_store as _ss
    _t = _ss.nama_tabel_tulis(conn, "bb_series")
    conn.executemany(
        f"INSERT OR REPLACE INTO {_t} (date, epoch_ms, level)"
        " VALUES (?, ?, ?)", rows)
    conn.commit()
    return len(rows)


def _helper_raw(endpoint, params):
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
    body = _helper_raw(BB_ENDPOINT, [("startDate", start.isoformat()),
                                     ("endDate", end.isoformat())])
    return body if isinstance(body, list) else []


def ingest_bb_window(conn, start, end):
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


# ---------- simpan seri detak jantung (diperbaiki D68-G) ----------

def parse_hr_payload(payload, fallback_date=None):
    """Payload dailyHeartRate -> (baris_valid, baris_tak_terbaca).

    Bentuk terverifikasi dari raw tersimpan: objek dengan
    `calendarDate` + `heartRateValues` = [[epochMs, bpm], ...]
    (sampel tiap ±2 menit). Entri bpm None/<= 0 BUKAN dibuang:
    ia adalah tanda jam menyala tapi detak tidak terbaca, dan
    dikembalikan sebagai baris (date, epoch_ms) tersendiri."""
    valid, tak_terbaca = [], []
    if not isinstance(payload, dict):
        return valid, tak_terbaca
    d = payload.get("calendarDate") or fallback_date
    if not d:
        return valid, tak_terbaca
    for pair in payload.get("heartRateValues") or []:
        if isinstance(pair, (list, tuple)) and len(pair) >= 2 \
                and pair[0] is not None:
            if pair[1] is not None and pair[1] > 0:
                valid.append((d, int(pair[0]), int(pair[1])))
            else:
                tak_terbaca.append((d, int(pair[0])))
    return valid, tak_terbaca


def store_hr_rows(conn, rows, tak_terbaca=()):
    """Upsert baris hr_series + hr_unreadable; mengembalikan
    jumlah baris ditulis (valid + tanda tak terbaca)."""
    import history_store
    history_store.ensure_integrity_schema(conn)
    # WP-6: tulis ke series.db bila seri sudah pindah.
    import series_store as _ss
    _t1 = _ss.nama_tabel_tulis(conn, "hr_series")
    _t2 = _ss.nama_tabel_tulis(conn, "hr_unreadable")
    conn.executemany(
        f"INSERT OR REPLACE INTO {_t1} (date, epoch_ms, bpm)"
        " VALUES (?, ?, ?)", rows)
    conn.executemany(
        f"INSERT OR REPLACE INTO {_t2} (date, epoch_ms)"
        " VALUES (?, ?)", tak_terbaca)
    conn.commit()
    return len(rows) + len(tak_terbaca)


def ingest_hr_window(conn, start, end):
    """Ambil + simpan seri detak untuk SELURUH rentang tanggal
    inklusif (D68-G: bukan hanya minggu berjalan). Satu panggilan
    helper per tanggal. Mengembalikan laporan hitungan.

    Perbaikan audit sinkron 2026-12-02 (D124-G), tiga perilaku:
    (1) SIMPAN PER TANGGAL segera sesudah tanggal itu diurai —
    versi lama menumpuk semua tanggal di memori dan menyimpan
    sekali di akhir, jadi SATU kegagalan helper di tengah sapuan
    membuang hasil SELURUH rentang (terbukti pada sinkron #55:
    sapuan berhenti di 2026-08-08 dan seri hari berjalan tidak
    pernah diperbarui walau payload-nya berhasil diambil fase
    lain). (2) Tanggal UJUNG rentang (hari berjalan) diambil
    lebih dulu, sisanya menaik — data paling menentukan kesegaran
    kartu tidak lagi menjadi yang terakhir antre. (3) Awal
    rentang dijepit ke tanggal daily paling awal yang tersimpan:
    tanggal sebelum record pertama terbukti selalu kembali
    kosong (207 dari 270 panggilan pada sinkron penuh adalah
    payload kosong 315 byte untuk masa sebelum data ada) — tidak
    ada baris yang bisa tersimpan dari mereka. Hasil pada jalur
    sukses identik dengan versi lama (upsert per baris yang sama);
    yang berubah hanya ketahanan jalur gagal + urutan + cakupan
    panggilan kosong."""
    if start > end:
        return {"tanggal_terisi": 0, "sampel": 0,
                "tanda_tak_terbaca": 0, "dari": None, "sampai": None}
    try:
        row = conn.execute("SELECT MIN(date) FROM daily").fetchone()
        if row and row[0]:
            pertama = date.fromisoformat(row[0])
            if pertama > start:
                start = pertama
    except Exception:
        pass
    if start > end:
        return {"tanggal_terisi": 0, "sampel": 0,
                "tanda_tak_terbaca": 0, "dari": None, "sampai": None}
    urutan = [end]
    d = start
    while d < end:
        urutan.append(d)
        d += timedelta(days=1)
    # WP-6 (D175-G): pengambilan per tanggal saling bebas —
    # diambil sejajar (maks 5 pekerja), tetapi PENYIMPANAN tetap
    # serial dalam urutan lama persis (ujung rentang lebih dulu),
    # sehingga isi tabel hasil identik dengan jalur serial.
    from concurrent.futures import ThreadPoolExecutor as _TPE6

    def _ambil(satu_tanggal):
        # Galat ditangkap per tanggal dan dilempar ULANG pada
        # giliran simpan tanggal itu — semantik jalur serial
        # (D124-G: tanggal sebelum yang gagal tetap tersimpan)
        # dipertahankan persis.
        try:
            return (_helper_raw(HR_ENDPOINT,
                                 [("date", satu_tanggal.isoformat())]),
                    None)
        except Exception as e:
            return (None, e)

    with _TPE6(max_workers=5) as _ex6:
        _bodies = dict(zip(
            [d.isoformat() for d in urutan],
            _ex6.map(_ambil, urutan)))
    valid_all, tak_all = [], []
    terisi = []
    for d in urutan:
        body, _err = _bodies[d.isoformat()]
        if _err is not None:
            raise _err
        v, t = parse_hr_payload(body, d.isoformat())
        store_hr_rows(conn, v, t)
        valid_all.extend(v)
        tak_all.extend(t)
        if v or t:
            terisi.append(d.isoformat())
    return {"tanggal_terisi": len(terisi),
            "sampel": len(valid_all),
            "tanda_tak_terbaca": len(tak_all),
            "dari": min(terisi) if terisi else None,
            "sampai": max(terisi) if terisi else None}


def ingest_hr_week(conn, target):
    """Kompatibilitas: minggu kalender (Senin..target) lewat
    ingest rentang yang sama."""
    monday = target - timedelta(days=target.weekday())
    return ingest_hr_window(conn, monday, target)


def cakupan_hr(conn):
    try:
        n, lo, hi, total = conn.execute(
            "SELECT COUNT(DISTINCT date), MIN(date), MAX(date),"
            " COUNT(*) FROM hr_series").fetchone()
        nt = conn.execute("SELECT COUNT(*) FROM hr_unreadable"
                          ).fetchone()[0]
    except Exception:
        return {"tanggal_terisi": 0, "dari": None, "sampai": None,
                "sampel": 0, "tanda_tak_terbaca": 0}
    return {"tanggal_terisi": n or 0, "dari": lo, "sampai": hi,
            "sampel": total or 0, "tanda_tak_terbaca": nt or 0}


def backfill_hr_from_raw(conn, raw_dir=None):
    """Isi ulang hr_series + hr_unreadable dari simpanan mentah
    lokal (D68-G): payload dailyHeartRate TERAKHIR per tanggal
    dari raw/index.jsonl. Tanpa pengambilan baru ke Garmin.
    Mengembalikan laporan per tanggal + daftar tanggal gagal."""
    import history_store
    raw_dir = Path(raw_dir) if raw_dir else (
        history_store.GARMIN_HOME / "raw")
    idx_path = raw_dir / "index.jsonl"
    best = {}
    with open(idx_path, encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            try:
                r = json.loads(line)
            except Exception:
                continue
            if "dailyHeartRate" not in (r.get("endpoint") or ""):
                continue
            d = (r.get("params") or {}).get("date") \
                or r.get("data_start")
            if d and (d not in best
                      or (r.get("fetched_at") or "")
                      > (best[d].get("fetched_at") or "")):
                best[d] = r
    terisi, gagal = [], []
    tot_v = tot_t = 0
    for d in sorted(best):
        try:
            payload = json.loads(
                (raw_dir / best[d]["file"]).read_text(
                    encoding="utf-8"))
            v, t = parse_hr_payload(payload, d)
            if not v and not t:
                gagal.append(d)
                continue
            store_hr_rows(conn, v, t)
            terisi.append(d)
            tot_v += len(v)
            tot_t += len(t)
        except Exception:
            gagal.append(d)
    return {"tanggal_terisi": len(terisi), "tanggal": terisi,
            "tanggal_gagal": gagal, "sampel": tot_v,
            "tanda_tak_terbaca": tot_t,
            "dari": terisi[0] if terisi else None,
            "sampai": terisi[-1] if terisi else None}


# ---------- hitungan cara baru ----------

def _exclusion_ranges(activities):
    """Rentang eksklusi per tanggal: [mulai-15m, selesai+30m]
    dalam datetime Asia/Jakarta. activities: baris
    (name, start_local, duration_s). (Logika sama seperti cara
    lama — eksklusi olahraga tercatat tidak berubah.)"""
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


def _robust_params(values):
    med = statistics.median(values)
    mad = statistics.median([abs(v - med) for v in values])
    return med, mad


def _warna(z, nilai, sorted_vals, p):
    if z is not None:
        if z >= p["batasBerat"]:
            return "berat"
        if z >= p["batasSedang"]:
            return "sedang"
        return "ringan"
    n = len(sorted_vals)
    p50 = sorted_vals[int(0.50 * (n - 1))]
    p85 = sorted_vals[int(0.85 * (n - 1))]
    if nilai > p85:
        return "berat"
    if nilai > p50:
        return "sedang"
    return "ringan"


def _ukur_blok(slot_states, rhr, hr_maks, p):
    """slot_states: daftar (keadaan, bpm) per potongan 2 menit di
    luar eksklusi. Mengembalikan dict ukuran satu blok."""
    n_tot = len(slot_states)
    n_valid = sum(1 for k, _ in slot_states if k == "valid")
    n_null = sum(1 for k, _ in slot_states if k == "null")
    n_dugaan = sum(1 for k, _ in slot_states if k == "dugaan")
    beban = 0.0
    for k, bpm in slot_states:
        if k == "valid" and rhr is not None and hr_maks > rhr:
            beban += SLOT_MENIT * max(0.0, (bpm - rhr)
                                      / (hr_maks - rhr))
    run = longest = 0
    for k, _ in slot_states:
        if k == "absent":
            run += SLOT_MENIT
            longest = max(longest, run)
        else:
            run = 0
    penyebut = SLOT_MENIT * n_tot
    bukti = SLOT_MENIT * (n_valid + n_null + n_dugaan)
    return {
        "beban": round(beban, 1),
        "menitTeramati": bukti,
        "menitValid": SLOT_MENIT * n_valid,
        "menitTakTerbaca": SLOT_MENIT * n_null,
        "menitDugaanAktivitas": SLOT_MENIT * n_dugaan,
        "menitTidakDiketahui": penyebut - bukti,
        "penyebutMenit": penyebut,
        "cakupan": round(bukti / penyebut, 3) if penyebut else 0.0,
        "celahKosongTerpanjangMenit": longest,
    }


def _slot_states(bs, be, valid, nulls, ranges, p):
    """Keadaan per potongan 2 menit satu blok (di luar eksklusi
    ditandai terpisah oleh pemanggil lewat penyebut)."""
    states = []
    t = bs
    while t < be:
        if _in_exclusion(t, ranges):
            states.append(("excl", None))
        elif t in valid:
            states.append(("valid", valid[t]))
        elif t in nulls:
            states.append(("null", None))
        else:
            states.append(("absent", None))
        t += timedelta(minutes=SLOT_MENIT)
    # dugaan olahraga tak tercatat: detak sangat tinggi sesaat,
    # atau lari valid berkelanjutan >= ambang dengan nilai
    # tengah >= ambang (pola olahraga yang lupa direkam).
    for i, (k, bpm) in enumerate(states):
        if k == "valid" and bpm >= p["dugaanAktivitasBpm"]:
            states[i] = ("dugaan", bpm)
    # Lari berkelanjutan (penyempurnaan D74-G atas prototipe,
    # yang menilai nilai tengah SELURUH rentang valid sekaligus
    # sehingga lari 60 menit di tengah hari normal lolos):
    # rentang potongan berdetak tinggi (>= ambang median) yang
    # menyambung >= ambang menit — celah turun singkat <= 2
    # potongan di tengah rentang ditoleransi — ditandai dugaan
    # pada seluruh rentangnya. Potongan berdetak biasa di luar
    # rentang tidak ikut tertandai.
    perlu = max(1, int(p["dugaanBerlanjutMenit"]) // SLOT_MENIT)
    ambang_tinggi = p["dugaanBerlanjutMedianBpm"]
    n = len(states)
    i = 0
    while i < n:
        if states[i][0] not in ("valid", "dugaan") \
                or (states[i][1] or 0) < ambang_tinggi:
            i += 1
            continue
        j = i
        turun = 0
        terakhir_tinggi = i
        while j < n and states[j][0] in ("valid", "dugaan"):
            if (states[j][1] or 0) >= ambang_tinggi:
                terakhir_tinggi = j
                turun = 0
            else:
                turun += 1
                if turun > 2:
                    break
            j += 1
        if terakhir_tinggi - i + 1 >= perlu:
            for k in range(i, terakhir_tinggi + 1):
                if states[k][0] == "valid":
                    states[k] = ("dugaan", states[k][1])
        i = max(j, i + 1)
    return states
