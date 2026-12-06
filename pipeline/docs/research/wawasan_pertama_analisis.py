#!/usr/bin/env python3
"""
Analisis Laporan Wawasan Pertama — Gayuh BioLab Graph (salinan).

Satu lintasan analisis read-only atas history.db (62 hari, 2026-10-01 s/d
2026-12-01, 31 aktivitas) untuk menemukan pola BARU di luar 17 hubungan
penghubung kejadian Gelombang 5 (audit_ai_03). Semua angka dihitung kode;
tidak ada perkiraan model.

Semantik tanggal (sama dengan prototipe penghubung):
- daily(D): sleep_seconds & hrv_last_night adalah malam yang berakhir pagi D;
  resting_hr/stress/steps/bb_* adalah hari D; aktivitas tanggal D siang hari D.
- "Malam sesudah hari D" = sleep tercatat pada D+1.

Ambang terbit (mengikuti standar proyek):
- Klaim hubungan: n pasangan >= 20 dan |Spearman| >= 0,30, plus selisih
  median kelompok (belah dua pada nilai tengah prediktor) >= ambang praktis.
- Pola kelompok: n per kelompok >= 8 dan selisih median >= ambang praktis.
- Ambang praktis: RHR 1 bpm, HRV 3 ms, tidur 0,3 jam, stres 2 poin,
  Body Battery 3 poin, langkah 500, skor tidur 3 poin, respirasi 0,5/menit,
  SpO2 0,5%.

Basis data dibuka read-only (mode=ro + PRAGMA query_only). Skrip ini hanya
menulis wawasan_pertama_hasil.json di folder yang sama.
"""

import json
import sqlite3
import statistics
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent.parent
DB = BASE / "history.db"
OUT = Path(__file__).resolve().parent / "wawasan_pertama_hasil.json"

PRAKTIS = {
    "rhr": 1.0, "hrv": 3.0, "tidur_jam": 0.3, "stres": 2.0, "bb": 3.0,
    "langkah": 500.0, "skor_tidur": 3.0, "respirasi": 0.5, "spo2": 0.5,
    "menit_aktivitas": 15.0, "avg_hr": 3.0,
}


def peringkat_rata(xs):
    """Peringkat dengan rata-rata untuk nilai kembar (seperti prototipe)."""
    urut = sorted(range(len(xs)), key=lambda i: xs[i])
    rank = [0.0] * len(xs)
    i = 0
    while i < len(urut):
        j = i
        while j + 1 < len(urut) and xs[urut[j + 1]] == xs[urut[i]]:
            j += 1
        r = (i + j) / 2.0 + 1.0
        for k in range(i, j + 1):
            rank[urut[k]] = r
        i = j + 1
    return rank


def spearman(pasangan):
    """pasangan: list[(x, y)] tanpa None. Kembalikan (rho, n)."""
    if len(pasangan) < 3:
        return None, len(pasangan)
    xs = [p[0] for p in pasangan]
    ys = [p[1] for p in pasangan]
    rx, ry = peringkat_rata(xs), peringkat_rata(ys)
    mx, my = statistics.fmean(rx), statistics.fmean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = (sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry)) ** 0.5
    if den == 0:
        return None, len(pasangan)
    return num / den, len(pasangan)


def med(xs):
    return statistics.median(xs) if xs else None


def belah_dua(pasangan):
    """Belah pasangan pada median prediktor; kembalikan ringkasan kelompok."""
    if len(pasangan) < 4:
        return None
    xs = sorted(p[0] for p in pasangan)
    titik = statistics.median(xs)
    a = [y for x, y in pasangan if x < titik]
    b = [y for x, y in pasangan if x >= titik]
    if not a or not b:
        # Prediktor menumpuk di titik belah (mis. banyak nol): pakai <= vs >.
        a = [y for x, y in pasangan if x <= titik]
        b = [y for x, y in pasangan if x > titik]
    if not a or not b:
        return None
    return {
        "titik_belah": titik,
        "n_bawah": len(a), "n_atas": len(b),
        "median_bawah": med(a), "median_atas": med(b),
        "selisih_atas_kurang_bawah": med(b) - med(a),
    }


def uji_hubungan(nama, pasangan, kunci_praktis, arah_catatan=""):
    """Uji satu hipotesis korelasi + belah dua. Kembalikan dict hasil."""
    rho, n = spearman(pasangan)
    bd = belah_dua(pasangan)
    alasan = []
    if n < 20:
        alasan.append(f"n pasangan {n} < 20")
    if rho is None or abs(rho) < 0.30:
        alasan.append(f"|Spearman| {rho} < 0.30" if rho is not None else "Spearman tak terhitung")
    if bd is None or abs(bd["selisih_atas_kurang_bawah"]) < PRAKTIS[kunci_praktis]:
        alasan.append("selisih median belah-dua di bawah ambang praktis")
    return {
        "hipotesis": nama, "n": n,
        "spearman": round(rho, 2) if rho is not None else None,
        "belah_dua": ({k: (round(v, 2) if isinstance(v, float) else v) for k, v in bd.items()} if bd else None),
        "status": "TERBIT" if not alasan else "DITAHAN",
        "alasan_ditahan": alasan, "catatan": arah_catatan,
    }


def uji_kelompok(nama, kelompok_a, kelompok_b, label_a, label_b, kunci_praktis):
    """kelompok_*: list nilai hasil. Banding median dua kelompok bebas."""
    ma, mb = med(kelompok_a), med(kelompok_b)
    selisih = (mb - ma) if (ma is not None and mb is not None) else None
    pasangan = [(0.0, v) for v in kelompok_a] + [(1.0, v) for v in kelompok_b]
    rho, _ = spearman(pasangan)  # korelasi peringkat indikator kelompok
    alasan = []
    if len(kelompok_a) < 8 or len(kelompok_b) < 8:
        alasan.append(f"n kelompok {len(kelompok_a)}/{len(kelompok_b)} ada yang < 8")
    if selisih is None or abs(selisih) < PRAKTIS[kunci_praktis]:
        alasan.append("selisih median di bawah ambang praktis")
    # Pemeriksaan peringkat: arah korelasi indikator kelompok harus searah
    # dengan selisih median dan cukup kuat; median yang menipu (distribusi
    # bertumpuk di dua kutub) tidak boleh lolos hanya dari selisih median.
    if rho is None or abs(rho) < 0.20 or (selisih is not None and rho * selisih < 0):
        alasan.append(f"pemeriksaan peringkat indikator lemah/berlawanan (rho {rho})")
    return {
        "hipotesis": nama, "label_a": label_a, "label_b": label_b,
        "n_a": len(kelompok_a), "n_b": len(kelompok_b),
        "median_a": ma, "median_b": mb,
        "selisih_b_kurang_a": round(selisih, 2) if selisih is not None else None,
        "spearman_indikator": round(rho, 2) if rho is not None else None,
        "status": "TERBIT" if not alasan else "DITAHAN",
        "alasan_ditahan": alasan,
    }


def contoh_tanggal(pasangan_bertanggal, arah):
    """Pilih maks 3 tanggal dengan hasil paling ekstrem searah 'arah' (+1/-1)."""
    if not pasangan_bertanggal:
        return []
    terurut = sorted(pasangan_bertanggal, key=lambda p: p[2], reverse=(arah > 0))
    return [{"tanggal": t, "prediktor": round(x, 2), "hasil": round(y, 2)} for t, x, y in terurut[:3]]


def main():
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    con.execute("PRAGMA query_only=ON")
    con.row_factory = sqlite3.Row

    harian = {}
    for r in con.execute("SELECT * FROM daily ORDER BY date"):
        d = dict(r)
        d["tidur_jam"] = d["sleep_seconds"] / 3600.0 if d["sleep_seconds"] else None
        d["deep_pct"] = d["rem_pct"] = d["efisiensi_pct"] = d["terjaga_mnt"] = None
        if d["sleep_seconds"]:
            total = d["sleep_seconds"]
            d["deep_pct"] = d["sleep_deep_seconds"] / total * 100 if d["sleep_deep_seconds"] is not None else None
            d["rem_pct"] = d["sleep_rem_seconds"] / total * 100 if d["sleep_rem_seconds"] is not None else None
            d["efisiensi_pct"] = total / (total + (d["sleep_awake_seconds"] or 0)) * 100
            d["terjaga_mnt"] = (d["sleep_awake_seconds"] or 0) / 60.0
        harian[d["date"]] = d
    tanggal = sorted(harian)
    tgl_obj = {t: date.fromisoformat(t) for t in tanggal}

    def besok(t):
        return (tgl_obj[t] + timedelta(days=1)).isoformat()

    def kemarin(t):
        return (tgl_obj[t] - timedelta(days=1)).isoformat()

    # Agregat aktivitas per hari
    akt_hari = {}
    for r in con.execute("SELECT * FROM activities ORDER BY start_local"):
        a = dict(r)
        t = a["start_local"][:10]
        jam = int(a["start_local"][11:13])
        entri = akt_hari.setdefault(t, {"menit": 0.0, "sesi": 0, "hr_tertimbang": 0.0,
                                        "tenis_menit": 0.0, "jenis": set(), "sesi_detail": []})
        menit = a["duration_seconds"] / 60.0
        entri["menit"] += menit
        entri["sesi"] += 1
        if a["avg_hr"]:
            entri["hr_tertimbang"] += a["avg_hr"] * menit
        if a["type"] == "tennis_v2":
            entri["tenis_menit"] += menit
        entri["jenis"].add(a["type"])
        entri["sesi_detail"].append({"nama": a["name"], "jenis": a["type"], "jam": jam,
                                     "menit": menit, "avg_hr": a["avg_hr"],
                                     "jarak_km": (a["distance_meters"] or 0) / 1000.0,
                                     "kalori": a["calories"], "speed": a["avg_speed_mps"]})
    for t, e in akt_hari.items():
        e["avg_hr_hari"] = e["hr_tertimbang"] / e["menit"] if e["menit"] else None
        e["jenis"] = sorted(e["jenis"])

    hasil = {"meta": {"rentang": [tanggal[0], tanggal[-1]], "jumlah_hari": len(tanggal),
                      "jumlah_aktivitas": sum(e["sesi"] for e in akt_hari.values()),
                      "hari_beraktivitas": len(akt_hari)}}

    # ---------- W01: akhir pekan vs hari kerja ----------
    def akhir_pekan(t):
        return tgl_obj[t].weekday() >= 5

    for metrik, kunci, label in [("tidur_jam", "tidur_jam", "durasi tidur"),
                                 ("steps", "langkah", "langkah"),
                                 ("stress_avg", "stres", "stres rata-rata")]:
        a = [harian[t][metrik] for t in tanggal if not akhir_pekan(t) and harian[t][metrik] is not None]
        b = [harian[t][metrik] for t in tanggal if akhir_pekan(t) and harian[t][metrik] is not None]
        hasil.setdefault("kelompok", []).append(
            uji_kelompok(f"W01 {label}: hari kerja vs akhir pekan", a, b,
                         "hari kerja (Sen-Jum)", "akhir pekan (Sab-Min)", kunci))

    # Tabel median per hari pekan (deskriptif)
    per_hari = {}
    for wd in range(7):
        grup = [t for t in tanggal if tgl_obj[t].weekday() == wd]
        per_hari[str(wd)] = {
            "n": len(grup),
            "tidur_jam": med([harian[t]["tidur_jam"] for t in grup if harian[t]["tidur_jam"] is not None]),
            "langkah": med([harian[t]["steps"] for t in grup if harian[t]["steps"] is not None]),
            "stres": med([harian[t]["stress_avg"] for t in grup if harian[t]["stress_avg"] is not None]),
        }
    hasil["median_per_hari_pekan"] = per_hari

    # ---------- W03: tidur yang berakhir Rabu pagi (malam sesudah tenis Selasa) ----------
    rabu = [harian[t]["tidur_jam"] for t in tanggal
            if tgl_obj[t].weekday() == 2 and harian[t]["tidur_jam"] is not None]
    bukan_rabu = [harian[t]["tidur_jam"] for t in tanggal
                  if tgl_obj[t].weekday() != 2 and harian[t]["tidur_jam"] is not None]
    hasil["kelompok"].append(uji_kelompok(
        "W03 durasi tidur berakhir Rabu pagi vs hari lain (eksploratori: terlihat dari tabel per hari, lalu diuji)",
        bukan_rabu, rabu, "berakhir hari lain", "berakhir Rabu pagi", "tidur_jam"))

    # ---------- W02: tren bulanan (Lapisan 2, median kanonis) ----------
    bulan = {}
    for nama_bulan, aw, ak in [("2026-10", "2026-10-01", "2026-10-31"), ("2026-11", "2026-11-01", "2026-11-30")]:
        grup = [t for t in tanggal if aw <= t <= ak]
        bulan[nama_bulan] = {"n": len(grup)}
        for metrik in ["sleep_score", "respirasi_tidur", "respirasi_bangun", "stress_max",
                       "bb_min", "deep_pct", "rem_pct", "hrv_weekly_avg", "sleep_avg_spo2",
                       "tidur_jam", "steps", "resting_hr", "hrv_last_night", "stress_avg", "bb_max"]:
            bulan[nama_bulan][metrik] = med([harian[t][metrik] for t in grup if harian[t].get(metrik) is not None])
    hasil["bulanan_median"] = bulan

    # ---------- W17: tren waktu (Spearman indeks hari vs metrik) ----------
    tren = []
    for metrik, kunci in [("hrv_last_night", "hrv"), ("resting_hr", "rhr"), ("tidur_jam", "tidur_jam"),
                          ("steps", "langkah"), ("stress_avg", "stres"), ("respirasi_tidur", "respirasi"),
                          ("sleep_score", "skor_tidur")]:
        ps = [(float(i), harian[t][metrik]) for i, t in enumerate(tanggal) if harian[t].get(metrik) is not None]
        tren.append(uji_hubungan(f"W17 tren waktu {metrik}", ps, kunci))
    hasil["tren_waktu"] = tren

    # ---------- Hipotesis pasangan baru ----------
    hub = []

    def ambil(pred, hasil_, lag_hasil=0, syarat=None):
        ps, pbt = [], []
        for t in tanggal:
            th = (tgl_obj[t] + timedelta(days=lag_hasil)).isoformat()
            if th not in harian:
                continue
            x, y = pred(t), harian[th].get(hasil_)
            if x is None or y is None:
                continue
            if syarat and not syarat(t):
                continue
            ps.append((x, y))
            pbt.append((t, x, y))
        return ps, pbt

    # W05 respirasi tidur -> RHR pagi yang sama & HRV malam yang sama
    ps, pbt = ambil(lambda t: harian[t]["respirasi_tidur"], "resting_hr")
    r = uji_hubungan("W05a respirasi tidur -> detak istirahat pagi yang sama", ps, "rhr")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)
    ps, pbt = ambil(lambda t: harian[t]["respirasi_tidur"], "hrv_last_night")
    r = uji_hubungan("W05b respirasi tidur -> HRV malam yang sama", ps, "hrv")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W06 proporsi tidur dalam -> skor tidur & HRV malam yang sama
    ps, pbt = ambil(lambda t: harian[t]["deep_pct"], "sleep_score")
    r = uji_hubungan("W06a proporsi tidur dalam -> skor tidur malam yang sama", ps, "skor_tidur")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)
    ps, pbt = ambil(lambda t: harian[t]["deep_pct"], "hrv_last_night")
    r = uji_hubungan("W06b proporsi tidur dalam -> HRV malam yang sama", ps, "hrv")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)

    # W07 waktu terjaga di tempat tidur -> stres hari itu & skor tidur
    ps, pbt = ambil(lambda t: harian[t]["terjaga_mnt"], "stress_avg")
    r = uji_hubungan("W07a menit terjaga saat tidur -> stres hari itu", ps, "stres")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)
    ps, pbt = ambil(lambda t: harian[t]["terjaga_mnt"], "sleep_score")
    r = uji_hubungan("W07b menit terjaga saat tidur -> skor tidur", ps, "skor_tidur")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W08 puncak stres hari D -> tidur malam sesudahnya (D+1)
    ps, pbt = ambil(lambda t: harian[t]["stress_max"], "tidur_jam", lag_hasil=1)
    r = uji_hubungan("W08 stres puncak hari ini -> durasi tidur malam sesudahnya", ps, "tidur_jam")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W09 langkah hari D -> tidur malam sesudahnya (D+1) [arah balik P1c]
    ps, pbt = ambil(lambda t: harian[t]["steps"], "tidur_jam", lag_hasil=1)
    r = uji_hubungan("W09 langkah hari ini -> durasi tidur malam sesudahnya", ps, "tidur_jam")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)

    # W10 pengurasan Body Battery vs menit intensitas hari yang sama
    ps, pbt = ambil(lambda t: harian[t]["intensity_total"], "bb_drained")
    r = uji_hubungan("W10 menit intensitas -> Body Battery terkuras hari yang sama", ps, "bb")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)

    # W11 skor tidur -> stres hari itu (skor sebagai prediktor; P1b memakai durasi)
    ps, pbt = ambil(lambda t: harian[t]["sleep_score"], "stress_avg")
    r = uji_hubungan("W11 skor tidur -> stres hari itu", ps, "stres")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W12 durasi tidur -> langkah KEESOKAN hari (varian lag P1c)
    ps, pbt = ambil(lambda t: harian[t]["tidur_jam"], "steps", lag_hasil=1)
    r = uji_hubungan("W12 durasi tidur -> langkah keesokan harinya (varian lag P1c)", ps, "langkah")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)

    # W13 intensitas detak hari berolahraga -> HRV malam sesudahnya
    ps, pbt = [], []
    for t in tanggal:
        if t in akt_hari and akt_hari[t]["avg_hr_hari"] and besok(t) in harian and harian[besok(t)]["hrv_last_night"] is not None:
            ps.append((akt_hari[t]["avg_hr_hari"], harian[besok(t)]["hrv_last_night"]))
            pbt.append((t, akt_hari[t]["avg_hr_hari"], harian[besok(t)]["hrv_last_night"]))
    r = uji_hubungan("W13 detak rata-rata hari berolahraga -> HRV malam sesudahnya", ps, "hrv")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W14 beban 2 hari (kemarin + hari ini) -> HRV malam sesudah hari ini
    ps, pbt = [], []
    for t in tanggal:
        if besok(t) not in harian or harian[besok(t)]["hrv_last_night"] is None:
            continue
        beban = akt_hari.get(t, {}).get("menit", 0.0) + akt_hari.get(kemarin(t), {}).get("menit", 0.0)
        ps.append((beban, harian[besok(t)]["hrv_last_night"]))
        pbt.append((t, beban, harian[besok(t)]["hrv_last_night"]))
    r = uji_hubungan("W14 beban olahraga 2 hari bertumpuk -> HRV malam sesudahnya", ps, "hrv")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W18 SpO2 tidur -> HRV malam yang sama
    ps, pbt = ambil(lambda t: harian[t]["sleep_avg_spo2"], "hrv_last_night")
    r = uji_hubungan("W18 oksigen darah saat tidur -> HRV malam yang sama", ps, "hrv")
    r["contoh"] = contoh_tanggal(pbt, -1)
    hub.append(r)

    # W21 durasi tidur -> Body Battery terendah hari itu (varian keluarga P6)
    ps, pbt = ambil(lambda t: harian[t]["tidur_jam"], "bb_min")
    r = uji_hubungan("W21 durasi tidur -> Body Battery terendah hari itu (varian P6)", ps, "bb")
    r["contoh"] = contoh_tanggal(pbt, +1)
    hub.append(r)

    hasil["hubungan_baru"] = hub

    # ---------- W04: jam mulai olahraga -> tidur malam sesudahnya ----------
    pagi, malam = [], []
    pagi_skor, malam_skor = [], []
    for t in tanggal:
        if t not in akt_hari or besok(t) not in harian:
            continue
        sesi_utama = max(akt_hari[t]["sesi_detail"], key=lambda s: s["menit"])
        tidur_b = harian[besok(t)]["tidur_jam"]
        skor_b = harian[besok(t)]["sleep_score"]
        if sesi_utama["jam"] < 12:
            if tidur_b is not None: pagi.append(tidur_b)
            if skor_b is not None: pagi_skor.append(skor_b)
        elif sesi_utama["jam"] >= 17:
            if tidur_b is not None: malam.append(tidur_b)
            if skor_b is not None: malam_skor.append(skor_b)
    hasil["kelompok"].append(uji_kelompok(
        "W04 olahraga pagi vs sore/malam -> durasi tidur malam sesudahnya",
        pagi, malam, "sesi utama mulai < 12:00", "sesi utama mulai >= 17:00", "tidur_jam"))
    hasil["kelompok"].append(uji_kelompok(
        "W04b olahraga pagi vs sore/malam -> skor tidur malam sesudahnya",
        pagi_skor, malam_skor, "sesi utama mulai < 12:00", "sesi utama mulai >= 17:00", "skor_tidur"))

    # ---------- W15: hari berolahraga sesudah hari istirahat vs sesudah hari latihan ----------
    sesudah_istirahat, sesudah_latihan = [], []
    hr_istirahat, hr_latihan = [], []
    for t in tanggal:
        if t not in akt_hari:
            continue
        if kemarin(t) in akt_hari:
            sesudah_latihan.append(akt_hari[t]["menit"])
            if akt_hari[t]["avg_hr_hari"]: hr_latihan.append(akt_hari[t]["avg_hr_hari"])
        elif kemarin(t) in harian:
            sesudah_istirahat.append(akt_hari[t]["menit"])
            if akt_hari[t]["avg_hr_hari"]: hr_istirahat.append(akt_hari[t]["avg_hr_hari"])
    hasil["kelompok"].append(uji_kelompok(
        "W15 durasi olahraga: sesudah hari istirahat vs sesudah hari latihan",
        sesudah_istirahat, sesudah_latihan, "kemarin istirahat", "kemarin latihan", "menit_aktivitas"))
    hasil["kelompok"].append(uji_kelompok(
        "W15b detak rata-rata olahraga: sesudah hari istirahat vs sesudah hari latihan",
        hr_istirahat, hr_latihan, "kemarin istirahat", "kemarin latihan", "avg_hr"))

    # ---------- W19: hari deviasi ganda (RHR di atas tengah & HRV di bawah tengah) ----------
    pasangan_rhr_hrv = [(t, harian[t]["resting_hr"], harian[t]["hrv_last_night"])
                        for t in tanggal if harian[t]["resting_hr"] is not None and harian[t]["hrv_last_night"] is not None]
    med_rhr = med([p[1] for p in pasangan_rhr_hrv])
    med_hrv = med([p[2] for p in pasangan_rhr_hrv])
    ganda = [p for p in pasangan_rhr_hrv if p[1] > med_rhr and p[2] < med_hrv]
    n_pas = len(pasangan_rhr_hrv)
    p_rhr = sum(1 for p in pasangan_rhr_hrv if p[1] > med_rhr) / n_pas
    p_hrv = sum(1 for p in pasangan_rhr_hrv if p[2] < med_hrv) / n_pas
    harapan = n_pas * p_rhr * p_hrv
    ganda_sesudah_berat = sum(1 for t, _, _ in ganda
                              if akt_hari.get(kemarin(t), {}).get("menit", 0) >= 90)
    laju_berat = sum(1 for t in tanggal if akt_hari.get(kemarin(t), {}).get("menit", 0) >= 90) / len(tanggal)
    hasil["deviasi_ganda"] = {
        "n_pasangan": n_pas, "median_rhr": med_rhr, "median_hrv": med_hrv,
        "jumlah_hari_ganda": len(ganda), "harapan_bila_bebas": round(harapan, 1),
        "tanggal_ganda": [t for t, _, _ in ganda],
        "ganda_sesudah_hari_berat(>=90 mnt kemarin)": ganda_sesudah_berat,
        "laju_dasar_hari_sesudah_berat": round(laju_berat, 2),
    }

    # ---------- W20: skor tidur menurut pita durasi (deskriptif) ----------
    pita = {"<4 jam": [], "4-<5 jam": [], "5-<6 jam": [], ">=6 jam": []}
    for t in tanggal:
        j, s = harian[t]["tidur_jam"], harian[t]["sleep_score"]
        if j is None or s is None:
            continue
        kunci = "<4 jam" if j < 4 else "4-<5 jam" if j < 5 else "5-<6 jam" if j < 6 else ">=6 jam"
        pita[kunci].append(s)
    hasil["skor_menurut_pita_tidur"] = {k: {"n": len(v), "median_skor": med(v)} for k, v in pita.items()}

    # ---------- Rekor & keunikan personal (Lapisan 3: seluruh riwayat) ----------
    def ekstrem(metrik, terbesar=True, syarat=None):
        kandidat = [(harian[t][metrik], t) for t in tanggal
                    if harian[t].get(metrik) is not None and (syarat is None or syarat(t))]
        if not kandidat:
            return None
        v, t = (max if terbesar else min)(kandidat)
        return {"nilai": v, "tanggal": t}

    rekor = {
        "langkah_terbanyak": ekstrem("steps", True),
        "langkah_paling_sedikit": ekstrem("steps", False),
        "tidur_terpanjang": ekstrem("tidur_jam", True),
        "tidur_terpendek": ekstrem("tidur_jam", False),
        "skor_tidur_tertinggi": ekstrem("sleep_score", True),
        "skor_tidur_terendah": ekstrem("sleep_score", False),
        "detak_istirahat_terendah": ekstrem("resting_hr", False),
        "detak_istirahat_tertinggi": ekstrem("resting_hr", True),
        "hrv_tertinggi": ekstrem("hrv_last_night", True),
        "hrv_terendah": ekstrem("hrv_last_night", False),
        "stres_rata_tertinggi": ekstrem("stress_avg", True),
        "stres_puncak_tertinggi": ekstrem("stress_max", True),
        "bb_tertinggi_terendah": ekstrem("bb_max", False),
        "bb_terisi_terbanyak": ekstrem("bb_charged", True),
        "respirasi_tidur_tertinggi": ekstrem("respirasi_tidur", True),
        "proporsi_tidur_dalam_tertinggi": ekstrem("deep_pct", True),
    }
    # Konteks rekor tidur terpanjang: durasinya & skornya
    if rekor["tidur_terpanjang"]:
        t = rekor["tidur_terpanjang"]["tanggal"]
        rekor["tidur_terpanjang"]["skor_malam_itu"] = harian[t]["sleep_score"]
    if rekor["skor_tidur_tertinggi"]:
        t = rekor["skor_tidur_tertinggi"]["tanggal"]
        rekor["skor_tidur_tertinggi"]["durasi_malam_itu_jam"] = round(harian[t]["tidur_jam"], 2)
    hasil["rekor_harian"] = rekor

    # Rekor aktivitas
    semua_sesi = []
    for r in con.execute("SELECT * FROM activities"):
        a = dict(r)
        a["menit"] = a["duration_seconds"] / 60.0
        a["km"] = (a["distance_meters"] or 0) / 1000.0
        semua_sesi.append(a)
    terlama = max(semua_sesi, key=lambda a: a["menit"])
    kalori_max = max(semua_sesi, key=lambda a: a["calories"] or 0)
    lari = [a for a in semua_sesi if a["type"] in ("running", "trail_running") and a["km"] >= 3 and a["avg_speed_mps"]]
    tercepat = max(lari, key=lambda a: a["avg_speed_mps"]) if lari else None
    terjauh = max(semua_sesi, key=lambda a: a["km"])
    hasil["rekor_aktivitas"] = {
        "sesi_terlama": {"nama": terlama["name"], "jenis": terlama["type"], "tanggal": terlama["start_local"][:10],
                         "menit": round(terlama["menit"], 1), "kalori": terlama["calories"]},
        "kalori_terbesar": {"nama": kalori_max["name"], "jenis": kalori_max["type"], "tanggal": kalori_max["start_local"][:10],
                            "kalori": kalori_max["calories"], "menit": round(kalori_max["menit"], 1)},
        "lari_tercepat_min3km": ({"nama": tercepat["name"], "tanggal": tercepat["start_local"][:10],
                                  "pace_menit_per_km": round(1000.0 / tercepat["avg_speed_mps"] / 60.0, 2),
                                  "km": round(tercepat["km"], 2)} if tercepat else None),
        "jarak_terjauh": {"nama": terjauh["name"], "jenis": terjauh["type"], "tanggal": terjauh["start_local"][:10],
                          "km": round(terjauh["km"], 2)},
        "total_menit_semua": round(sum(a["menit"] for a in semua_sesi), 1),
        "total_menit_tenis": round(sum(a["menit"] for a in semua_sesi if a["type"] == "tennis_v2"), 1),
        "hari_multi_sesi": {t: e["sesi"] for t, e in akt_hari.items() if e["sesi"] > 1},
    }

    # Distribusi tenis menurut hari pekan & jam mulai (deskriptif)
    tenis = [a for a in semua_sesi if a["type"] == "tennis_v2"]
    hasil["pola_tenis"] = {
        "jumlah_sesi": len(tenis),
        "per_hari_pekan": {str(date.fromisoformat(a["start_local"][:10]).weekday()): 0 for a in tenis},
        "jam_mulai": sorted(int(a["start_local"][11:13]) for a in tenis),
        "median_menit": med([a["menit"] for a in tenis]),
    }
    for a in tenis:
        hasil["pola_tenis"]["per_hari_pekan"][str(date.fromisoformat(a["start_local"][:10]).weekday())] += 1
    # Rincian sesi tenis Selasa (weekday 1): jam mulai & selesai
    sesi_selasa = []
    for a in tenis:
        tgl_a = date.fromisoformat(a["start_local"][:10])
        if tgl_a.weekday() == 1:
            mulai_mnt = int(a["start_local"][11:13]) * 60 + int(a["start_local"][14:16])
            selesai = mulai_mnt + a["menit"]
            sesi_selasa.append({"tanggal": a["start_local"][:10],
                                "mulai": a["start_local"][11:16],
                                "selesai_perkiraan": f"{int(selesai // 60) % 24:02d}:{int(selesai % 60):02d}",
                                "menit": round(a["menit"], 1)})
    hasil["pola_tenis"]["sesi_selasa"] = sesi_selasa
    # Selasa mana saja yang punya tenis, dan tidur malam sesudahnya
    hasil["pola_tenis"]["selasa_dan_tidur_sesudahnya"] = [
        {"selasa": t, "ada_tenis": t in akt_hari and akt_hari[t]["tenis_menit"] > 0,
         "menit_tenis": round(akt_hari.get(t, {}).get("tenis_menit", 0.0), 1),
         "tidur_malam_itu_jam": (round(harian[besok(t)]["tidur_jam"], 2)
                                 if besok(t) in harian and harian[besok(t)]["tidur_jam"] is not None else None)}
        for t in tanggal if tgl_obj[t].weekday() == 1]

    # Rentetan (streak)
    def rentetan_terpanjang(syarat):
        terbaik, kini, mulai_terbaik, mulai = 0, 0, None, None
        for t in tanggal:
            if syarat(t):
                if kini == 0:
                    mulai = t
                kini += 1
                if kini > terbaik:
                    terbaik, mulai_terbaik = kini, mulai
            else:
                kini = 0
        return {"panjang": terbaik, "mulai": mulai_terbaik}

    hasil["rentetan"] = {
        "tidur_di_bawah_5_jam_beruntun": rentetan_terpanjang(
            lambda t: harian[t]["tidur_jam"] is not None and harian[t]["tidur_jam"] < 5),
        "hari_beraktivitas_beruntun": rentetan_terpanjang(lambda t: t in akt_hari),
        "hari_tanpa_aktivitas_beruntun": rentetan_terpanjang(lambda t: t not in akt_hari),
        "hari_memenuhi_target_langkah": sum(1 for t in tanggal
                                            if harian[t]["steps"] is not None and harian[t]["step_goal"]
                                            and harian[t]["steps"] >= harian[t]["step_goal"]),
        "malam_tidur_di_bawah_5_jam": sum(1 for t in tanggal
                                          if harian[t]["tidur_jam"] is not None and harian[t]["tidur_jam"] < 5),
        "malam_tidur_total_tercatat": sum(1 for t in tanggal if harian[t]["tidur_jam"] is not None),
        "malam_tidur_7_jam_atau_lebih": sum(1 for t in tanggal
                                            if harian[t]["tidur_jam"] is not None and harian[t]["tidur_jam"] >= 7),
    }

    # Langkah hari pertama & terakhir (kejujuran soal hari parsial)
    hasil["catatan_hari_tepi"] = {
        "2026-10-01": {"langkah": harian["2026-10-01"]["steps"], "tidur_jam": harian["2026-10-01"]["tidur_jam"]},
        "2026-12-01": {"langkah": harian["2026-12-01"]["steps"], "tidur_jam": harian["2026-12-01"]["tidur_jam"]},
    }

    OUT.write_text(json.dumps(hasil, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(hasil, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
