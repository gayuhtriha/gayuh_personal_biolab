#!/usr/bin/env python3
"""M2 — Beban Latihan & Strain Lintas Cabang (Blueprint v2.0, Gelombang A).

TRIMP Banister dengan HR maks pribadi dari config (beku: 195):
  HRr   = (HR - HR istirahat) / (HR maks - HR istirahat)
  TRIMP = Sigma menit x HRr x 0,64 x e^(1,92 x HRr)

Sumber TRIMP per sesi (selalu dilabeli, tidak dicampur diam-diam):
- "seri"      : activity_series tersedia -> TRIMP per titik; delta-t titik
                diturunkan dari delta-dist/speed (bila speed > 0), selain
                itu durasi/jumlah titik; total delta-t dinormalkan ke
                durasi sesi.
- "rata-rata" : hanya HR rata-rata sesi -> TRIMP sesi dari HRr rata-rata
                (pendekatan baku Banister untuk ringkasan sesi).
- "tanpa-hr"  : tidak ada HR sama sekali -> TRIMP None dan sesi dicatat
                di sesiTanpaHR (blueprint: ditandai "HR tidak tersedia",
                BUKAN angka 0).

ATL/CTL: rata-rata eksponensial (EWMA) TRIMP harian dengan konstanta
waktu 7 (ATL/Fatigue) dan 42 hari (CTL/Fitness), dijalankan dari hari
pertama data termasuk hari tanpa aktivitas (TRIMP 0). TSB = CTL - ATL.
ACWR: sejak WP-4 (D173-G) rasio EWMA TAK-TERKOPEL — ATL dari EWMA
konstanta waktu 7 hari dibagi CTL dari EWMA konstanta waktu 28 hari,
keduanya atas seri TRIMP harian yang sama tetapi dengan jendela
peluruhan yang berbeda dan independen (bukan lagi rata-rata sederhana
7/28 hari yang jendela akutnya terkandung di dalam jendela kronisnya —
kopel matematis yang dihapus D173-G). Konstanta peluruhan EWMA sama
dengan yang dipakai ATL/CTL Banister di modul ini
(alpha = 1 - exp(-1/tau)). ACWR coupled-rolling strain_recovery tetap
hidup berdampingan berlabel metodenya sendiri.

Fokus beban 4 minggu: menit zona dari titik seri (tertimbang delta-t)
ditambah sesi tanpa seri yang seluruh durasinya masuk zona HR rata-
ratanya. Zona v1 (persen HR maks): aerobik rendah < 76%, aerobik
tinggi 76–89%, anaerobik >= 90%.

Semua angka dihitung dari history.db; modul ini baca-saja.
"""
import json
import math
import sqlite3
from datetime import date, timedelta

K1 = 0.64
K2 = 1.92


def _hr_istirahat(conn, tanggal_iso, cfg):
    """HR istirahat untuk tanggal: daily.resting_hr hari itu; cadangan:
    median 28 hari sebelumnya; cadangan terakhir: derived_daily rhr."""
    r = conn.execute(
        "SELECT resting_hr FROM daily WHERE date = ?",
        (tanggal_iso,)).fetchone()
    if r and r[0]:
        return float(r[0])
    d0 = (date.fromisoformat(tanggal_iso) - timedelta(days=28)).isoformat()
    vals = [x[0] for x in conn.execute(
        "SELECT resting_hr FROM daily WHERE date < ? AND date >= ? "
        "AND resting_hr IS NOT NULL ORDER BY date",
        (tanggal_iso, d0)) if x[0]]
    if vals:
        vals.sort()
        n = len(vals)
        return float(vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) / 2)
    r = conn.execute(
        "SELECT baseline FROM derived_daily WHERE metric = 'rhr' "
        "AND date <= ? ORDER BY date DESC LIMIT 1", (tanggal_iso,)).fetchone()
    return float(r[0]) if r and r[0] else None


def _hrr(hr, hr_rest, hr_maks):
    if hr is None or hr_rest is None or hr_maks <= hr_rest:
        return None
    return max(0.0, (hr - hr_rest) / (hr_maks - hr_rest))


def _trimp_menit(hr, hr_rest, hr_maks):
    hrr = _hrr(hr, hr_rest, hr_maks)
    if hrr is None:
        return None
    return hrr * K1 * math.exp(K2 * hrr)


def session_trimp(conn, cfg, act):
    """(trimp|None, sumber) untuk satu baris aktivitas (dict/row dengan
    kunci id, duration_seconds, avg_hr, start_local)."""
    hr_maks = float(cfg["pribadi"]["hrMaks"])
    hr_outlier = float(cfg["pribadi"].get("hrOutlierBatas", 200))
    tanggal = (act["start_local"] or "")[:10]
    hr_rest = _hr_istirahat(conn, tanggal, cfg)
    durasi = float(act["duration_seconds"] or 0)
    if hr_rest is None or durasi <= 0:
        return None, "tanpa-hr"
    row = conn.execute(
        "SELECT series_json FROM activity_series WHERE activity_id = ?",
        (act["id"],)).fetchone()
    if row and row[0]:
        try:
            pts = json.loads(row[0])
        except (ValueError, TypeError):
            pts = None
        if pts and len(pts) >= 2:
            n = len(pts)
            dts = []
            for i in range(n):
                if i == 0:
                    dts.append(durasi / n)
                    continue
                dd = (pts[i].get("dist") or 0) - (pts[i - 1].get("dist") or 0)
                sp = pts[i].get("speed") or 0
                if sp and sp > 0.05 and dd >= 0:
                    dts.append(dd / sp)
                else:
                    dts.append(durasi / n)
            total_dt = sum(dts)
            if total_dt > 0:
                skala = durasi / total_dt
                dts = [d * skala for d in dts]
            trimp = 0.0
            for p, dt in zip(pts, dts):
                hr = p.get("hr")
                if hr is None or hr > hr_outlier:
                    continue
                per = _trimp_menit(float(hr), hr_rest, hr_maks)
                if per is not None:
                    trimp += (dt / 60.0) * per
            return round(trimp, 2), "seri"
    avg_hr = act["avg_hr"]
    if avg_hr:
        per = _trimp_menit(float(avg_hr), hr_rest, hr_maks)
        if per is not None:
            return round((durasi / 60.0) * per, 2), "rata-rata"
    return None, "tanpa-hr"


def _aktivitas(conn):
    cols = [r[1] for r in conn.execute("PRAGMA table_info(activities)")]
    sel = "id, name, type, start_local, duration_seconds, avg_hr"
    q = f"SELECT {sel} FROM activities"
    if "deleted_in_garmin" in cols:
        q += " WHERE (deleted_in_garmin IS NULL OR deleted_in_garmin = 0)"
    q += " ORDER BY start_local"
    out = []
    for r in conn.execute(q):
        out.append({"id": r[0], "name": r[1], "type": r[2],
                    "start_local": r[3], "duration_seconds": r[4],
                    "avg_hr": r[5]})
    return out


def daily_trimp(conn, cfg):
    """dict[tanggal_iso, float] TRIMP harian untuk SEMUA tanggal di
    tabel daily (hari tanpa aktivitas = 0,0)."""
    days = [r[0] for r in conn.execute(
        "SELECT date FROM daily ORDER BY date")]
    hasil = {d: 0.0 for d in days}
    for act in _aktivitas(conn):
        t, _s = session_trimp(conn, cfg, act)
        if t is not None:
            d = (act["start_local"] or "")[:10]
            if d in hasil:
                hasil[d] += t
    return hasil


def _ewma(seri, tau):
    alpha = 1.0 - math.exp(-1.0 / tau)
    nilai = 0.0
    hasil = {}
    for d in sorted(seri):
        nilai = nilai + (seri[d] - nilai) * alpha
        hasil[d] = nilai
    return hasil


# --- ACWR EWMA tak-terkopel (WP-4, D173-G) ---
TAU_ATL_EWMA = 7    # hari — beban akut (ATL)
TAU_CTL_EWMA = 28   # hari — beban kronis (CTL) untuk ACWR


def ewma_seri(seri, tau):
    """EWMA (rata-rata bergerak eksponensial) atas seri TRIMP
    harian {tanggal_iso: nilai} dengan konstanta waktu tau
    hari — fungsi publik untuk konsumen ACWR (kesiapan)."""
    return _ewma(seri, tau)


def acwr_ewma(seri, target_iso):
    """Rasio ACWR EWMA tak-terkopel pada tanggal target
    (D173-G): ATL = EWMA tau 7 hari, CTL = EWMA tau 28 hari,
    rasio = ATL / CTL. Mengembalikan {atlEwma, ctlEwma,
    rasio, nHari} — rasio None bila CTL <= 0 atau riwayat
    < 14 hari (kejujuran data yang sama seperti ACWR lama)."""
    atl_s = _ewma(seri, TAU_ATL_EWMA)
    ctl_s = _ewma(seri, TAU_CTL_EWMA)
    atl = atl_s.get(target_iso)
    ctl = ctl_s.get(target_iso)
    n_hari = len([d for d in seri if d <= target_iso])
    rasio = None
    if atl is not None and ctl is not None and ctl > 0 and n_hari >= 14:
        rasio = round(atl / ctl, 3)
    return {"atlEwma": (round(atl, 2) if atl is not None else None),
            "ctlEwma": (round(ctl, 2) if ctl is not None else None),
            "rasio": rasio, "nHari": n_hari}


def _rata(seri, target, hari):
    d0 = target - timedelta(days=hari - 1)
    vals = [seri.get((d0 + timedelta(days=i)).isoformat(), 0.0)
            for i in range(hari)]
    return sum(vals) / hari if vals else 0.0


def _fokus_beban(conn, cfg, target):
    """Menit zona 28 hari terakhir sampai target (inklusif)."""
    hr_maks = float(cfg["pribadi"]["hrMaks"])
    b_rendah = 0.76 * hr_maks
    b_tinggi = 0.90 * hr_maks
    d0 = (target - timedelta(days=27)).isoformat()
    menit = {"rendah": 0.0, "tinggi": 0.0, "anaerobik": 0.0}
    for act in _aktivitas(conn):
        if (act["start_local"] or "")[:10] < d0:
            continue
        if (act["start_local"] or "")[:10] > target.isoformat():
            continue
        durasi = float(act["duration_seconds"] or 0)
        if durasi <= 0:
            continue
        row = conn.execute(
            "SELECT series_json FROM activity_series WHERE activity_id = ?",
            (act["id"],)).fetchone()
        titik = None
        if row and row[0]:
            try:
                titik = json.loads(row[0])
            except (ValueError, TypeError):
                titik = None
        if titik and len(titik) >= 2:
            n = len(titik)
            for i, p in enumerate(titik):
                if i == 0:
                    dt = durasi / n
                else:
                    dd = (p.get("dist") or 0) - (titik[i - 1].get("dist") or 0)
                    sp = p.get("speed") or 0
                    dt = (dd / sp) if (sp and sp > 0.05 and dd >= 0) else durasi / n
                hr = p.get("hr")
                if hr is None:
                    continue
                m = dt / 60.0
                if hr < b_rendah:
                    menit["rendah"] += m
                elif hr < b_tinggi:
                    menit["tinggi"] += m
                else:
                    menit["anaerobik"] += m
        elif act["avg_hr"]:
            m = durasi / 60.0
            hr = float(act["avg_hr"])
            if hr < b_rendah:
                menit["rendah"] += m
            elif hr < b_tinggi:
                menit["tinggi"] += m
            else:
                menit["anaerobik"] += m
    return {
        "aerobikRendahMenit": round(menit["rendah"], 1),
        "aerobikTinggiMenit": round(menit["tinggi"], 1),
        "anaerobikMenit": round(menit["anaerobik"], 1),
        "metode": "Menit zona dari titik seri (tertimbang waktu); sesi "
                  "tanpa seri dihitung utuh pada zona HR rata-ratanya. "
                  "Zona: rendah < 76% HR maks, tinggi 76–89%, "
                  "anaerobik >= 90%.",
    }


def compute_block(conn, cfg, target_iso):
    target = date.fromisoformat(target_iso)
    seri = daily_trimp(conn, cfg)
    atl_s = _ewma(seri, 7)
    ctl_s = _ewma(seri, 42)
    atl = atl_s.get(target_iso)
    ctl = ctl_s.get(target_iso)
    n_hari = len([d for d in seri if d <= target_iso])
    # WP-4 (D173-G): ACWR kini rasio EWMA tak-terkopel
    # ATL(tau 7) / CTL(tau 28) — bukan rata-rata 7/28 hari.
    ew = acwr_ewma(seri, target_iso)
    acwr = ew["rasio"]
    # rincian sumber 28 hari + sesi tanpa HR
    d0 = (target - timedelta(days=27)).isoformat()
    hitung = {"seri": 0, "rata-rata": 0, "tanpa-hr": 0}
    tanpa_hr = []
    for act in _aktivitas(conn):
        d = (act["start_local"] or "")[:10]
        if d < d0 or d > target_iso:
            continue
        _t, sumber = session_trimp(conn, cfg, act)
        hitung[sumber] += 1
        if sumber == "tanpa-hr":
            tanpa_hr.append(act["id"])
    donor = None
    try:
        r = conn.execute(
            "SELECT tanggal, label FROM life_events WHERE "
            "tipe_event = 'donor_darah' AND tanggal <= ? AND "
            "tanggal >= ? ORDER BY tanggal DESC LIMIT 1",
            (target_iso,
             (target - timedelta(days=42)).isoformat())).fetchone()
        if r:
            donor = {"tanggal": r[0], "label": r[1],
                     "catatan": "Dalam 3–6 minggu sesudah donor darah, "
                                "detak jantung saat berolahraga bisa "
                                "lebih tinggi dari biasanya."}
    except sqlite3.Error:
        donor = None
    seri28 = [{"tanggal": (target - timedelta(days=i)).isoformat(),
               "trimp": round(seri.get(
                   (target - timedelta(days=i)).isoformat(), 0.0), 1)}
              for i in range(27, -1, -1)]
    return {
        "tanggal": target_iso,
        "trimpHariIni": round(seri.get(target_iso, 0.0), 1),
        "atl": round(atl, 1) if atl is not None else None,
        "ctl": round(ctl, 1) if ctl is not None else None,
        "tsb": (round(ctl - atl, 1)
                if atl is not None and ctl is not None else None),
        "acwr": acwr,
        "acwrMetode": "EWMA tak-terkopel: ATL (EWMA 7 hari) / "
                      "CTL (EWMA 28 hari) atas TRIMP harian "
                      "(WP-4, D173-G)",
        "acwrEwma": {"atlEwma7": ew["atlEwma"],
                     "ctlEwma28": ew["ctlEwma"],
                     "rasio": ew["rasio"],
                     "nHari": ew["nHari"]},
        "acwrLabel": ("belum cukup data" if acwr is None else
                      "aman (0,8–1,3)" if 0.8 <= acwr <= 1.3 else
                      "di bawah 0,8" if acwr < 0.8 else
                      "di atas 1,3 — naik terlalu cepat"),
        "seri28Hari": seri28,
        "fokusBeban4Minggu": _fokus_beban(conn, cfg, target),
        "sesiTanpaHR": tanpa_hr,
        "konteksDonor": donor,
        "nHariRiwayat": n_hari,
        "sumberTrimp28Hari": hitung,
        # SI-23 (D140-G): sensitivitas kalibrasi beku, diukur
        # ulang pada audit hitung riset 2026-12-03 — dicatat agar
        # pembaca blok tahu seberapa besar angka beban bergantung
        # pada HR maks; BUKAN usulan mengubah kalibrasi.
        "sensitivitasHrMaks": {
            "hrMaksDipakai": int(float(cfg["pribadi"]["hrMaks"])),
            "ujiPerubahan": "±5 bpm",
            "dampakAtlCtlTsb": "∓7–8% (arah berlawanan perubahan)",
            "dampakAcwr": "praktis tidak berubah",
            "catatan": "Uji sensitivitas audit hitung 2026-12-03; "
                       "HR maks teramati tertinggi 193, jadi tidak "
                       "ada dasar mengubah kalibrasi beku 195."},
        "catatan": "TRIMP Banister (HR maks 195). ATL = kelelahan 7 "
                   "hari, CTL = kebugaran 42 hari, TSB = CTL − ATL "
                   "(Form). Sesi tanpa data HR ditandai 'HR tidak "
                   "tersedia', bukan nol.",
    }
