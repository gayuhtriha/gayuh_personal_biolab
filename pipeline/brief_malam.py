#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Brief Malam pasif (M10, Gelombang B Blueprint v2.0).

Ringkasan malam hari yang deterministik: baris-baris templat dari
angka hari ini (beban, stres, langkah, aktivitas), target tidur
malam ini, satu sorotan pola yang relevan malam ini bila datanya
cukup, dan satu baris persiapan besok. Semua angka dihitung kode
dari history.db; blok snapshot Gelombang A (pelatihTidur,
kesiapan, bebanLatihan, rencanaAdaptif) dibaca bila diberikan
lewat `snap`, dengan jalur cadangan hitung kasar dari DB bila
tidak ada — jalur cadangan selalu berlabel sumbernya.

Label sumber baris ringkasan selalu "dari datamu". Target tidur
dari pelatih tidur berlabel "dari datamu"; target cadangan
berlabel "perkiraan dasar". Tidak ada janji atau vonis medis.
"""
import statistics
from datetime import date, timedelta

SUMBER_DATA = "dari datamu"
SUMBER_DASAR = "perkiraan dasar"
CATATAN_BAHASA = (
    "Brief ini ringkasan malam dari angka yang tercatat hari ini, "
    "bukan saran medis.")

# Definisi sesi beban tinggi — sama dengan konteks_hidup.py dan
# dicatat di docs/research/CATATAN_RISET_GELOMBANG_BE.md.
DURASI_BEBAN_TINGGI_MENIT = 120
DURASI_SEDANG_MENIT = 60
HR_SEDANG_BPM = 140
BEBAN_LINEAR_TINGGI = 100.0


def label_keyakinan(n):
    """Label Confidence Guardrail blueprint dari jumlah contoh."""
    if n is None or n < 4:
        return "data_belum_cukup"
    if n < 8:
        return "indikasi_awal"
    return "pola"


LABEL_KEYAKINAN_TEKS = {
    "data_belum_cukup": "data belum cukup",
    "indikasi_awal": "indikasi awal",
    "pola": "pola yang cukup kuat",
}


def _fmt(v, dec=1):
    if v is None:
        return None
    s = f"{float(v):,.{dec}f}"
    return s.replace(",", " ").replace(".", ",").replace(" ", ".")


def _fmt_flex(v):
    if v is None:
        return None
    s = _fmt(v, 2)
    if "," in s:
        s = s.rstrip("0").rstrip(",")
    return s


def _median(vals):
    vals = [v for v in vals if v is not None]
    return statistics.median(vals) if vals else None


def _format_jam(menit_float):
    total = int(float(menit_float) % 1440 + 0.5) % 1440
    return f"{total // 60:02d}:{total % 60:02d}"


def _menit_jam(teks_iso):
    if not teks_iso or len(teks_iso) < 16:
        return None
    try:
        return int(teks_iso[11:13]) * 60 + int(teks_iso[14:16])
    except ValueError:
        return None


def _daily_row(conn, target_iso):
    try:
        cur = conn.execute(
            "SELECT date, sleep_seconds, stress_avg, steps, step_goal,"
            " resting_hr, hrv_last_night, sleep_end_local FROM daily"
            " WHERE date = ?", (target_iso,))
        cols = [d[0] for d in cur.description]
        row = cur.fetchone()
        return dict(zip(cols, row)) if row else None
    except Exception:
        return None


def _aktivitas_hari(conn, target_iso):
    try:
        rows = conn.execute(
            "SELECT name, type, duration_seconds, avg_hr FROM"
            " activities WHERE substr(start_local, 1, 10) = ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " ORDER BY start_local", (target_iso,)).fetchall()
    except Exception:
        rows = []
    return [{"nama": r[0], "tipe": r[1],
             "durasiMenit": (None if r[2] is None
                             else round(r[2] / 60.0, 1)),
             "hrRata": r[3]} for r in rows]


def sesi_beban_tinggi(aktivitas, hr_maks=195):
    """True bila satu aktivitas memenuhi definisi beban tinggi
    gelombang ini (lihat catatan riset BE)."""
    dur = aktivitas.get("durasiMenit")
    hr = aktivitas.get("hrRata")
    if dur is None:
        return False
    if dur >= DURASI_BEBAN_TINGGI_MENIT:
        return True
    if dur >= DURASI_SEDANG_MENIT and hr is not None \
            and hr >= HR_SEDANG_BPM:
        return True
    if hr is not None and hr_maks:
        if dur * (float(hr) / float(hr_maks)) >= BEBAN_LINEAR_TINGGI:
            return True
    return False


def _baris_beban(conn, cfg, snap, target_iso, aktivitas):
    bl = (snap or {}).get("bebanLatihan") or {}
    if bl.get("tsb") is not None or bl.get("acwrBlueprint") is not None:
        bagian = []
        if bl.get("acwrBlueprint") is not None:
            bagian.append(
                f"rasio beban mingguan terhadap kebiasaanmu "
                f"{_fmt_flex(bl['acwrBlueprint'])}")
        if bl.get("tsb") is not None:
            bagian.append(
                f"keseimbangan segar-lelahmu {_fmt_flex(bl['tsb'])}")
        return ("Beban latihanmu saat ini: " + "; ".join(bagian) + ".")
    # Cadangan: beban linear proyek hari ini dari DB.
    try:
        import strain_recovery as _sr
        pribadi = (cfg or {}).get("pribadi") or {}
        hr_maks = pribadi.get("hrMaks") or 195
        hr_out = pribadi.get("hrOutlierBatas") or 200
        t = date.fromisoformat(target_iso)
        loads, _skip = _sr.daily_loads(conn, t, t, hr_maks, hr_out)
        beban = loads.get(target_iso, 0.0)
    except Exception:
        beban = None
    if aktivitas:
        nama = ", ".join(a["nama"] for a in aktivitas)
        if beban is not None and beban > 0:
            return (f"Hari ini ada sesi {nama} dengan beban gerak "
                    f"sekitar {_fmt_flex(round(beban, 1))} satuan "
                    f"beban harianmu.")
        return f"Hari ini ada sesi {nama} yang tercatat."
    return ("Hari ini tidak ada sesi olahraga yang tercatat; beban "
            "harimu datang dari gerak harian biasa.")


def _baris_stres(conn, snap, target_iso, baris_daily):
    if not baris_daily or baris_daily.get("stress_avg") is None:
        return None
    stres = baris_daily["stress_avg"]
    patokan = None
    bl = (snap or {}).get("baselines") or {}
    metrik = (bl.get("metrik") or {}).get("stres") or {}
    if metrik.get("baseline") is not None:
        patokan = float(metrik["baseline"])
    if patokan is None:
        try:
            t = date.fromisoformat(target_iso)
            awal = (t - timedelta(days=28)).isoformat()
            vals = [r[0] for r in conn.execute(
                "SELECT stress_avg FROM daily WHERE date >= ?"
                " AND date < ? AND stress_avg IS NOT NULL",
                (awal, target_iso))]
            patokan = _median(vals)
        except Exception:
            patokan = None
    if patokan is None:
        return f"Stres rata-rata hari ini {stres} poin."
    selisih = round(float(stres) - float(patokan), 1)
    arah = ("di atas kebiasaanmu" if selisih > 2 else
            "di bawah kebiasaanmu" if selisih < -2 else
            "di sekitar kebiasaanmu")
    return (f"Stres rata-rata hari ini {stres} poin — {arah} "
            f"(biasanya sekitar {_fmt_flex(patokan)} poin).")


def _baris_langkah(baris_daily):
    if not baris_daily or baris_daily.get("steps") is None:
        return None
    langkah = baris_daily["steps"]
    target = baris_daily.get("step_goal")
    teks_langkah = f"{int(langkah):,}".replace(",", ".")
    if target:
        pct = round(100.0 * langkah / float(target))
        return (f"Langkah hari ini {teks_langkah} dari target "
                f"{int(target):,} ".replace(",", ".")
                + f"({pct}%).")
    return f"Langkah hari ini {teks_langkah}."


def _baris_aktivitas(aktivitas):
    if not aktivitas:
        return "Tidak ada aktivitas olahraga yang tercatat hari ini."
    a = aktivitas[0]
    dur = a.get("durasiMenit")
    dur_teks = (f"{_fmt_flex(dur)} menit" if dur is not None
                else "durasi tidak tercatat")
    if len(aktivitas) == 1:
        return f"Aktivitas hari ini: {a['nama']} selama {dur_teks}."
    nama = ", ".join(x["nama"] for x in aktivitas)
    return (f"Ada {len(aktivitas)} aktivitas hari ini ({nama}); "
            f"yang pertama {aktivitas[0]['nama']} selama {dur_teks}.")


def _target_tidur(conn, cfg, snap, target_iso):
    pt = (snap or {}).get("pelatihTidur") or {}
    if pt.get("jamTidurTarget"):
        return {"jam": pt["jamTidurTarget"],
                "kebutuhanJam": pt.get("kebutuhanMalamIniJam"),
                "sumber": SUMBER_DATA,
                "utang7HariJam": pt.get("utang7HariJam"),
                "jamTidurBertahap": pt.get("jamTidurBertahap")}
    # Cadangan dasar: kebutuhan config + jam bangun rata-rata
    # 7 hari terakhir -> jam target = bangun - kebutuhan - 15 mnt.
    kebutuhan = float(((cfg or {}).get("pribadi") or {}).get(
        "kebutuhanTidurJam") or 8)
    bangun = []
    try:
        t = date.fromisoformat(target_iso)
        awal = (t - timedelta(days=6)).isoformat()
        for r in conn.execute(
                "SELECT sleep_end_local FROM daily WHERE date >= ?"
                " AND date <= ? AND sleep_end_local IS NOT NULL"
                " ORDER BY date", (awal, target_iso)):
            m = _menit_jam(r[0])
            if m is not None:
                bangun.append(m)
    except Exception:
        bangun = []
    med_bangun = _median(bangun)
    if med_bangun is None:
        return {"jam": None, "kebutuhanJam": kebutuhan,
                "sumber": SUMBER_DASAR,
                "alasan": "Jam bangun 7 hari terakhir tidak "
                          "tercatat, jadi jam target belum bisa "
                          "dihitung."}
    jam = _format_jam(med_bangun - kebutuhan * 60 - 15)
    return {"jam": jam, "kebutuhanJam": kebutuhan,
            "sumber": SUMBER_DASAR,
            "jamBangunRataRata": _format_jam(med_bangun),
            "nMalamBangun": len(bangun)}


def _sorotan(conn, cfg, target_iso, aktivitas):
    """Sorotan malam sesudah sesi beban tinggi: rata-rata (nilai
    tengah) tidur pada malam sesudah sesi serupa di riwayat."""
    pribadi = (cfg or {}).get("pribadi") or {}
    hr_maks = pribadi.get("hrMaks") or 195
    if not any(sesi_beban_tinggi(a, hr_maks) for a in aktivitas):
        return None
    try:
        rows = conn.execute(
            "SELECT substr(start_local, 1, 10) AS d, name,"
            " duration_seconds, avg_hr FROM activities"
            " WHERE substr(start_local, 1, 10) < ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " ORDER BY start_local", (target_iso,)).fetchall()
        tidur = {r[0]: (None if r[1] is None else r[1] / 3600.0)
                 for r in conn.execute(
                     "SELECT date, sleep_seconds FROM daily"
                     " WHERE date <= ?", (target_iso,))}
    except Exception:
        return None
    hari_tinggi = set()
    for dstr, _nama, dur, hr in rows:
        a = {"durasiMenit": (None if dur is None else dur / 60.0),
             "hrRata": hr}
        if sesi_beban_tinggi(a, hr_maks):
            hari_tinggi.add(dstr)
    malam = []
    for dstr in sorted(hari_tinggi):
        besok = (date.fromisoformat(dstr)
                 + timedelta(days=1)).isoformat()
        if besok >= target_iso:
            continue  # malam target sendiri belum terjadi
        jam = tidur.get(besok)
        if jam is not None:
            malam.append(jam)
    if not malam:
        return None
    n = len(malam)
    tengah = round(statistics.median(malam), 2)
    label = label_keyakinan(n)
    return {
        "teks": (
            f"Hari ini ada sesi berat. Pada {n} malam sesudah sesi "
            f"berat sebelumnya, tidurmu biasanya sekitar "
            f"{_fmt_flex(tengah)} jam (nilai tengah). Malam ini "
            f"layak diberi ruang tidur lebih awal."),
        "n": n,
        "labelKeyakinan": label,
        "labelKeyakinanTeks": LABEL_KEYAKINAN_TEKS[label],
        "nilaiTengahTidurSesudahJam": tengah,
        "sumber": SUMBER_DATA}


def _persiapan_besok(snap, target_iso, baris_daily):
    ra = (snap or {}).get("rencanaAdaptif") or {}
    besok = (date.fromisoformat(target_iso)
             + timedelta(days=1)).isoformat()
    for h in ra.get("hari") or []:
        if isinstance(h, dict) and h.get("tanggal") == besok:
            return {"tanggal": besok,
                    "teks": (f"Besok rencananya: {h.get('fokus')} "
                             f"({h.get('batasIntensitas')})."),
                    "sumber": SUMBER_DATA}
    kes = (snap or {}).get("kesiapan") or {}
    if kes.get("zona"):
        return {"tanggal": besok,
                "teks": (f"Kesiapanmu hari ini berada di zona "
                         f"{kes['zona']}; siapkan besok dengan "
                         f"tempo yang menyesuaikan zona itu."),
                "sumber": SUMBER_DATA}
    tidur = None
    if baris_daily and baris_daily.get("sleep_seconds"):
        tidur = baris_daily["sleep_seconds"] / 3600.0
    if tidur is not None and tidur < 5.0:
        return {"tanggal": besok,
                "teks": ("Tidur semalam singkat; besok lebih cocok "
                         "diisi gerak ringan dan pekerjaan yang "
                         "tidak menuntut fokus panjang."),
                "sumber": SUMBER_DATA}
    return {"tanggal": besok,
            "teks": ("Besok belum ada rencana khusus yang terpicu "
                     "dari angka hari ini; ikuti ritme biasamu."),
            "sumber": SUMBER_DATA}


def compute_block(conn, cfg, target_iso, snap=None):
    """Blok `briefMalam` (M10) untuk tanggal target ISO."""
    snap = snap or {}
    cfg = cfg or {}
    baris_daily = _daily_row(conn, target_iso)
    aktivitas = _aktivitas_hari(conn, target_iso)
    baris = []
    for teks in (_baris_beban(conn, cfg, snap, target_iso, aktivitas),
                 _baris_stres(conn, snap, target_iso, baris_daily),
                 _baris_langkah(baris_daily),
                 _baris_aktivitas(aktivitas)):
        if teks:
            baris.append({"teks": teks, "sumber": SUMBER_DATA})
    baris = baris[:4]
    return {
        "versi": 1,
        "tanggal": target_iso,
        "judul": "Brief malam",
        "baris": baris,
        "targetTidur": _target_tidur(conn, cfg, snap, target_iso),
        "sorotan": _sorotan(conn, cfg, target_iso, aktivitas),
        "persiapanBesok": _persiapan_besok(snap, target_iso,
                                           baris_daily),
        "catatanBahasa": CATATAN_BAHASA,
        "catatan": ("Baris ringkasan selalu berlabel 'dari datamu' "
                    "karena dihitung dari catatanmu sendiri hari "
                    "ini. Target tidur dari pelatih tidur bila "
                    "bloknya ada; selain itu perkiraan dasar dari "
                    "kebutuhan tidur di pengaturan dan jam bangun "
                    "rata-rata 7 hari, berlabel 'perkiraan dasar'."),
    }
