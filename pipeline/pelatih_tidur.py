#!/usr/bin/env python3
"""M3 — Pelatih Tidur & Kualitas Pemulihan Malam (Blueprint v2.0,
Gelombang A).

Rumus blueprint:
  Kebutuhan malam = dasar (config kebutuhanTidurJam, beku 8 j)
    + penyesuaian beban (+5 mnt per 10% TRIMP hari itu di atas rata-rata
      28 hari, maks +45 mnt)
    + pelunasan utang (1/3 utang 7 hari, maks +60 mnt)
  Utang 7 hari = Sigma (kebutuhan dasar malam - aktual) untuk 7 malam
    terakhir; malam terbaru berbobot lebih besar. Tafsir kalibrasi v1
    (tercatat di docs/PROGRAM_BLUEPRINT_V2.md): bobot malam ke-i
    (0 = terbaru) = (7-i)/7; kebutuhan dasar per malam = dasar +
    penyesuaian beban hari sebelum malam itu (tanpa komponen pelunasan,
    agar tidak melingkar).
  Konsistensi = 100 - 0,8 x rata-rata(SD jam mulai, SD jam bangun)
    14 hari (menit), terjepit 0–100.
  Jam tidur target = jam bangun rencana - kebutuhan - 15 mnt latensi.
  Jam tidur bertahap: rata-rata jam mulai tidur 7 malam digeser menuju
    target maksimal 15 menit (langkah realistis blueprint per minggu).
  Recharge Rate = Body Battery charged / jam tidur.
  HR Nadir = titik HR terendah pada seri HR (±2 menit) di dalam jendela
    tidur + jam terjadinya. Sleep Midpoint = titik tengah jendela tidur;
    simpangan terhadap rata-rata 14 hari dihitung pada sumbu menit
    sejak 18:00 (aman lintas tengah malam).

Rekonsiliasi: utang yang DITAMPILKAN kartu utang user tetap rentang
jujur Gelombang 4 (modul wave1_features). Utang 7 hari di modul ini
adalah bahan hitung Pelatih Tidur & Kesiapan dan berlabel metodenya.
Semua angka dihitung dari history.db; modul baca-saja.
"""
from datetime import date, datetime, timedelta
from statistics import mean, pstdev
from zoneinfo import ZoneInfo

import beban_trimp

JKT = ZoneInfo("Asia/Jakarta")
LATENSI_MENIT = 15


def _rows_tidur(conn):
    out = []
    for r in conn.execute(
            "SELECT date, sleep_seconds, sleep_start_local, "
            "sleep_end_local, bb_charged FROM daily "
            "WHERE sleep_seconds IS NOT NULL ORDER BY date"):
        out.append({"date": r[0], "detik": r[1], "mulai": r[2],
                    "selesai": r[3], "bb_charged": r[4]})
    return out


def _penyesuaian_beban_menit(trimp_hari, rata28):
    if rata28 is None or rata28 <= 0 or trimp_hari is None:
        return 0.0
    persen = (trimp_hari - rata28) / rata28 * 100.0
    if persen <= 0:
        return 0.0
    return min(45.0, persen / 10.0 * 5.0)


def _rata28_sebelum(seri_trimp, hari_iso):
    d = date.fromisoformat(hari_iso)
    vals = [seri_trimp.get((d - timedelta(days=i)).isoformat(), 0.0)
            for i in range(1, 29)]
    return sum(vals) / len(vals) if vals else 0.0


def kebutuhan_dasar_malam(conn, cfg, hari_beban_iso, seri_trimp=None):
    """(total_jam, penyesuaian_menit) kebutuhan TANPA pelunasan utang
    untuk malam yang mengikuti hari beban `hari_beban_iso`."""
    dasar = float(cfg["pribadi"]["kebutuhanTidurJam"])
    if seri_trimp is None:
        seri_trimp = beban_trimp.daily_trimp(conn, cfg)
    adj = _penyesuaian_beban_menit(
        seri_trimp.get(hari_beban_iso, 0.0),
        _rata28_sebelum(seri_trimp, hari_beban_iso))
    return dasar + adj / 60.0, adj


def utang_7_hari(conn, cfg, sampai_iso, seri_trimp=None):
    """Utang tidur 7 malam terakhir sampai tanggal `sampai_iso`
    (baris tidur bertanggal <= sampai). Mengembalikan dict rincian."""
    if seri_trimp is None:
        seri_trimp = beban_trimp.daily_trimp(conn, cfg)
    rows = [r for r in _rows_tidur(conn) if r["date"] <= sampai_iso]
    rows = rows[-7:]
    total = 0.0
    rincian = []
    n = len(rows)
    for idx, r in enumerate(rows):
        i = n - 1 - idx  # 0 = terbaru
        bobot = (7 - i) / 7.0
        hari_beban = (date.fromisoformat(r["date"])
                      - timedelta(days=1)).isoformat()
        keb_dasar, _adj = kebutuhan_dasar_malam(
            conn, cfg, hari_beban, seri_trimp)
        aktual = r["detik"] / 3600.0
        defisit = max(0.0, keb_dasar - aktual)
        total += defisit * bobot
        rincian.append({"tanggal": r["date"],
                        "kebutuhanDasarJam": round(keb_dasar, 2),
                        "aktualJam": round(aktual, 2),
                        "defisitJam": round(defisit, 2),
                        "bobot": round(bobot, 2)})
    return {"jam": round(total, 2), "nMalam": n, "rincian": rincian,
            "metode": "berbobot (7-i)/7, malam terbaru berbobot 1"}


def kebutuhan_malam(conn, cfg, hari_beban_iso, utang_sampai_iso,
                    seri_trimp=None):
    """Kebutuhan lengkap satu malam: dasar + beban + pelunasan."""
    if seri_trimp is None:
        seri_trimp = beban_trimp.daily_trimp(conn, cfg)
    dasar = float(cfg["pribadi"]["kebutuhanTidurJam"])
    total_dasar, adj = kebutuhan_dasar_malam(
        conn, cfg, hari_beban_iso, seri_trimp)
    utang = utang_7_hari(conn, cfg, utang_sampai_iso, seri_trimp)
    pelunasan = min(60.0, utang["jam"] / 3.0 * 60.0)
    return {
        "totalJam": round(total_dasar + pelunasan / 60.0, 2),
        "dasarJam": dasar,
        "penyesuaianBebanMenit": round(adj, 1),
        "pelunasanUtangMenit": round(pelunasan, 1),
        "utang7HariJam": utang["jam"],
    }


def _sumbu_menit(dt, jangkar_jam=18):
    """Menit sejak jangkar (default 18:00) pada tanggal dt — sumbu
    aman untuk jam malam yang melintasi tengah malam."""
    base = dt.replace(hour=jangkar_jam, minute=0, second=0, microsecond=0)
    if dt < base:
        base -= timedelta(days=1)
    return (dt - base).total_seconds() / 60.0


def _jam_dari_sumbu(menit, jangkar_jam=18):
    base = datetime(2000, 1, 1, jangkar_jam, 0, tzinfo=JKT)
    dt = base + timedelta(minutes=menit)
    return dt.strftime("%H:%M")


def _parse(iso):
    if not iso:
        return None
    try:
        return datetime.fromisoformat(iso)
    except ValueError:
        return None


def hr_nadir(conn, tanggal_iso):
    """Titik HR terendah di jendela tidur tanggal itu dari hr_series."""
    r = conn.execute(
        "SELECT sleep_start_local, sleep_end_local FROM daily "
        "WHERE date = ?", (tanggal_iso,)).fetchone()
    if not r or not r[0] or not r[1]:
        return None
    mulai, selesai = _parse(r[0]), _parse(r[1])
    if not mulai or not selesai:
        return None
    ms0 = int(mulai.timestamp() * 1000)
    ms1 = int(selesai.timestamp() * 1000)
    pts = conn.execute(
        "SELECT epoch_ms, bpm FROM hr_series WHERE epoch_ms BETWEEN "
        "? AND ? ORDER BY epoch_ms", (ms0, ms1)).fetchall()
    if len(pts) < 10:
        return None
    ep, bpm = min(pts, key=lambda x: x[1])
    jam = datetime.fromtimestamp(ep / 1000, JKT)
    return {"jam": jam.strftime("%H:%M"), "bpm": int(bpm),
            "menitDariMulai": round((ep - ms0) / 60000.0, 1),
            "jumlahTitik": len(pts)}


def _midpoint_menit(row):
    mulai, selesai = _parse(row["mulai"]), _parse(row["selesai"])
    if not mulai or not selesai:
        return None, None
    tengah = mulai + (selesai - mulai) / 2
    return tengah, _sumbu_menit(tengah)


def compute_block(conn, cfg, target_iso):
    target = date.fromisoformat(target_iso)
    seri_trimp = beban_trimp.daily_trimp(conn, cfg)
    rows = _rows_tidur(conn)
    rows_sampai = [r for r in rows if r["date"] <= target_iso]
    terakhir = rows_sampai[-1] if rows_sampai else None

    keb_ini = kebutuhan_malam(conn, cfg, target_iso, target_iso,
                              seri_trimp)
    kemaren = (target - timedelta(days=1)).isoformat()
    keb_tadi = kebutuhan_malam(conn, cfg, kemaren,
                               kemaren, seri_trimp)
    utang = utang_7_hari(conn, cfg, target_iso, seri_trimp)

    # Konsistensi + midpoint dari 14 malam terakhir
    r14 = rows_sampai[-14:]
    sd_mulai = sd_bangun = konsistensi = None
    mid_info = None
    if len(r14) >= 4:
        sumbu_mulai, sumbu_bangun, sumbu_tengah = [], [], []
        for r in r14:
            m, s = _parse(r["mulai"]), _parse(r["selesai"])
            if not m or not s:
                continue
            sumbu_mulai.append(_sumbu_menit(m))
            sumbu_bangun.append(s.hour * 60 + s.minute + s.second / 60.0)
            _t, sb = _midpoint_menit(r)
            if sb is not None:
                sumbu_tengah.append(sb)
        if len(sumbu_mulai) >= 4:
            sd_mulai = pstdev(sumbu_mulai)
            sd_bangun = pstdev(sumbu_bangun)
            konsistensi = max(0.0, min(
                100.0, 100.0 - 0.8 * (sd_mulai + sd_bangun) / 2.0))
        if terakhir and sumbu_tengah:
            _t, sb_last = _midpoint_menit(terakhir)
            if sb_last is not None:
                rata = mean(sumbu_tengah)
                mid_info = {
                    "jam": _jam_dari_sumbu(sb_last),
                    "simpanganMenit": round(sb_last - rata, 1),
                    "variabilitasSDMenit": round(pstdev(sumbu_tengah), 1)
                    if len(sumbu_tengah) >= 4 else None,
                    "nMalam": len(sumbu_tengah),
                }

    # Jam bangun rencana + jam tidur target & bertahap
    jam_target = jam_bertahap = jam_bangun = None
    r7 = rows_sampai[-7:]
    if r7:
        bangun_menit = []
        mulai_sumbu = []
        for r in r7:
            s = _parse(r["selesai"])
            m = _parse(r["mulai"])
            if s:
                bangun_menit.append(s.hour * 60 + s.minute)
            if m:
                mulai_sumbu.append(_sumbu_menit(m))
        if bangun_menit:
            rata_bangun = mean(bangun_menit)
            jam_bangun = (f"{int(rata_bangun // 60) % 24:02d}:"
                          f"{int(rata_bangun % 60):02d}")
            target_menit = (rata_bangun - keb_ini["totalJam"] * 60
                            - LATENSI_MENIT)
            jam_target = (f"{int(target_menit // 60) % 24:02d}:"
                          f"{int(target_menit % 60):02d}")
            if mulai_sumbu:
                rata_mulai = mean(mulai_sumbu)
                # Target pada sumbu 18:00: menit-dalam-hari target
                # digeser relatif terhadap jangkar 18:00.
                tt = target_menit % (24 * 60)
                target_sumbu = (tt - 18 * 60) % (24 * 60)
                selisih = target_sumbu - rata_mulai
                # normalisasi selisih ke -720..720
                while selisih > 720:
                    selisih -= 1440
                while selisih < -720:
                    selisih += 1440
                langkah = max(-15.0, min(15.0, selisih))
                jam_bertahap = _jam_dari_sumbu(rata_mulai + langkah)

    # Recharge rate malam terakhir
    recharge = None
    if terakhir and terakhir["bb_charged"] is not None:
        dur = terakhir["detik"] / 3600.0
        if dur > 0:
            recharge = {
                "poinPerJam": round(terakhir["bb_charged"] / dur, 1),
                "chargedPoin": terakhir["bb_charged"],
                "durasiTidurJam": round(dur, 2),
                "tanggal": terakhir["date"],
            }

    # Penanda sesi beban tinggi selesai < 3 jam sebelum tidur terakhir
    penanda = []
    if terakhir:
        mulai_tidur = _parse(terakhir["mulai"])
        if mulai_tidur:
            for r in conn.execute(
                    "SELECT id, name, type, start_local, "
                    "duration_seconds, avg_hr FROM activities WHERE "
                    "date(start_local) = ?",
                    ((date.fromisoformat(terakhir["date"])
                      - timedelta(days=1)).isoformat(),)):
                act = {"id": r[0], "name": r[1], "type": r[2],
                       "start_local": r[3], "duration_seconds": r[4],
                       "avg_hr": r[5]}
                trimp, _s = beban_trimp.session_trimp(conn, cfg, act)
                if trimp is None or trimp < 100:
                    continue
                mulai_a = _parse(act["start_local"])
                if not mulai_a:
                    continue
                if mulai_a.tzinfo is None:
                    mulai_a = mulai_a.replace(tzinfo=JKT)
                selesai_a = mulai_a + timedelta(
                    seconds=float(act["duration_seconds"] or 0))
                jarak = (mulai_tidur - selesai_a).total_seconds() / 60.0
                if 0 <= jarak < 180:
                    penanda.append({
                        "activityId": act["id"], "nama": act["name"],
                        "selesai": selesai_a.strftime("%H:%M"),
                        "menitSebelumTidur": round(jarak),
                        "trimp": trimp})

    n_malam = utang["nMalam"]
    label = ("pola" if n_malam >= 8 else
             "indikasi_awal" if n_malam >= 4 else "data_belum_cukup")
    return {
        "tanggal": target_iso,
        "kebutuhanMalamIni": keb_ini,
        "kebutuhanMalamTadiJam": keb_tadi["totalJam"],
        "utang7Hari": {"jam": utang["jam"], "nMalam": n_malam,
                       "metode": utang["metode"],
                       "label": "utang 7 hari (rumus pelatih tidur)",
                       # SI-22 (D142-G): jembatan ke dua angka
                       # hutang lain (defisit terukur + saldo
                       # model F03) — lihat jembatanModelHutang
                       # di blok f03HutangTidurPeluruhan.
                       "jembatan": "Angka ini defisit BERBOBOT 7 "
                                   "malam untuk menghitung kebutuhan "
                                   "malam ini — berbeda dari defisit "
                                   "7 malam terukur (tanpa bobot) "
                                   "dan dari saldo model peluruhan "
                                   "di blok hutang tidur; ketiganya "
                                   "beda tugas, tidak harus sama."},
        "jamTidurTarget": jam_target,
        "jamTidurBertahap": jam_bertahap,
        "jamBangunRencana": jam_bangun,
        "latensiMenit": LATENSI_MENIT,
        "konsistensi": {
            "skor": round(konsistensi, 1) if konsistensi is not None else None,
            "sdMulaiMenit": round(sd_mulai, 1) if sd_mulai is not None else None,
            "sdBangunMenit": round(sd_bangun, 1) if sd_bangun is not None else None,
            "nMalam": len(r14)},
        "hrNadir": hr_nadir(conn, terakhir["date"]) if terakhir else None,
        "midpoint": mid_info,
        "rechargeRate": recharge,
        "penandaSesiMalam": penanda,
        "labelKeyakinan": label,
        "catatan": "Kebutuhan = 8 jam dasar + penyesuaian beban + "
                   "sepertiga utang 7 hari. Utang di sini adalah bahan "
                   "hitung pelatih tidur; kartu utang utama tetap "
                   "menampilkan rentang jujur dari perhitungan "
                   "terpisah.",
    }
