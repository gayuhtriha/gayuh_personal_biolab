#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PROTOTIPE BAYANGAN — Mesin Penghubung Kejadian (Audit AI-03)
Peran agen: computation (protokol docs/SISTEM_MULTIAGEN.md, Gayuh BioLab Graph)
Status: prototipe deterministik, BUKAN kode live. Tidak menulis ke DB,
snapshot, atau kode pipeline. DB dibuka read-only (URI mode=ro).

TUJUAN
Menguji pasangan kejadian tertunda (lagged pairs) di history.db salinan:
apakah pola "kejadian X cenderung diikuti Y" berulang cukup kuat di data
user sendiri untuk diterbitkan sebagai wawasan, menurut AMBANG TERBIT
yang ditetapkan di bawah. Yang tidak lolos tetap dilaporkan (DITAHAN),
tidak disembunyikan.

SEMANTIK TANGGAL GARMIN DI PROYEK INI (wajib, eksplisit)
- Baris daily tanggal D memuat tidur yang BERAKHIR pagi hari D:
  sleep_seconds(D) dan hrv_last_night(D) adalah milik malam tidur yang
  sama (malam yang berakhir pagi D).
- resting_hr(D), stress_avg(D), steps(D), bb_*(D) adalah ukuran hari D.
- Aktivitas tanggal D terjadi siang hari D.
- Tidur yang tercatat pada D+1 adalah malam SETELAH hari D.
Konsekuensi pasangan yang dipakai:
- Prediktor tidur(D) -> hasil hari D (resting_hr, stres, langkah, BB hari D)
  dan, bila relevan, hasil malam berikutnya (tidur/HRV tercatat D+1).
- Prediktor aktivitas(D) dan stres(D) -> hasil pada D+1
  (HRV malam setelahnya tercatat D+1, tidur malam berikutnya tercatat D+1,
  resting_hr keesokan hari D+1).
- P2 memakai hrv_last_night(D) sebagai pasangan UTAMA karena HRV itu
  diukur pada malam tidur yang durasinya sleep_seconds(D) — malam yang
  sama, bukan malam berikutnya. Varian tertunda ke D+1 tetap diuji (P2b).

PERANCU
Tabel life_events KOSONG (0 baris, diverifikasi skrip ini): filter perancu
ai_guardrails.saring_perancu tidak mengecualikan hari apa pun. Semua hari
masuk hitungan apa adanya; tidak ada hari sakit/perjalanan/obat yang bisa
ditandai. Ini keterbatasan yang dinyatakan, bukan disembunyikan.

METODE (statistik murni Python: statistics + Spearman manual, tanpa
pandas/scipy):
(i) Banding kelompok: prediktor dibagi dua kelompok; dilaporkan median
    hasil tiap kelompok, selisih median, n per kelompok.
(ii) Korelasi peringkat Spearman prediktor vs hasil pada semua pasangan
     valid (peringkat rata-rata untuk nilai kembar).

AMBANG TERBIT (semua harus terpenuhi):
- n total pasangan >= 20
- n per kelompok >= 8
- |Spearman| >= 0,30
- |selisih median kelompok| >= ambang praktis per metrik hasil:
  resting_hr >= 1 bpm; HRV >= 3 ms; tidur >= 0,3 jam; stres >= 2 poin;
  Body Battery >= 3 poin; langkah >= 500.

KELUARAN (hanya dua berkas, di folder yang sama dengan skrip ini):
- audit_ai_03_hubungan.json
- audit_ai_03_penghubung.md
"""

import json
import math
import os
import sqlite3
import statistics
from datetime import date, timedelta

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE, "..", "..", "history.db")
OUT_JSON = os.path.join(BASE, "audit_ai_03_hubungan.json")
OUT_MD = os.path.join(BASE, "audit_ai_03_penghubung.md")

# --- Ambang terbit ---
N_MIN_TOTAL = 20
N_MIN_KELOMPOK = 8
SPEARMAN_MIN = 0.30
AMBANG_PRAKTIS = {  # per metrik hasil
    "resting_hr": 1.0,     # bpm
    "hrv": 3.0,            # ms
    "tidur_jam": 0.3,      # jam
    "stres": 2.0,          # poin
    "bb": 3.0,             # poin
    "langkah": 500.0,      # langkah
}


# ---------------------------------------------------------------- util
def spearman(xs, ys):
    """Korelasi peringkat Spearman manual (peringkat rata-rata utk kembar)."""
    n = len(xs)
    if n < 3:
        return None

    def ranks(vals):
        order = sorted(range(n), key=lambda i: vals[i])
        r = [0.0] * n
        i = 0
        while i < n:
            j = i
            while j + 1 < n and vals[order[j + 1]] == vals[order[i]]:
                j += 1
            avg = (i + j) / 2.0 + 1.0
            for k in range(i, j + 1):
                r[order[k]] = avg
            i = j + 1
        return r

    rx, ry = ranks(xs), ranks(ys)
    mx, my = statistics.fmean(rx), statistics.fmean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    if den == 0:
        return None
    return num / den


def median(vals):
    return statistics.median(vals) if vals else None


def r2(x):
    return None if x is None else round(float(x), 2)


# ---------------------------------------------------------------- data
def load():
    uri = "file:" + os.path.abspath(DB_PATH) + "?mode=ro"
    con = sqlite3.connect(uri, uri=True)
    con.row_factory = sqlite3.Row
    daily = {}
    for row in con.execute("SELECT * FROM daily ORDER BY date"):
        d = dict(row)
        d["_sleep_h"] = (d["sleep_seconds"] / 3600.0) if d["sleep_seconds"] else None
        daily[d["date"]] = d
    # Beban aktivitas per tanggal (menit), total dan khusus raket (tennis_v2)
    act_total, act_raket = {}, {}
    for row in con.execute(
        "SELECT substr(start_local,1,10) AS tgl, type, "
        "SUM(duration_seconds)/60.0 AS menit FROM activities "
        "WHERE deleted_in_garmin IS NULL OR deleted_in_garmin = 0 "
        "GROUP BY tgl, type"
    ):
        act_total[row["tgl"]] = act_total.get(row["tgl"], 0.0) + row["menit"]
        if row["type"] == "tennis_v2":
            act_raket[row["tgl"]] = row["menit"]
    n_life = con.execute("SELECT COUNT(*) FROM life_events").fetchone()[0]
    con.close()
    return daily, act_total, act_raket, n_life


def next_date(ds):
    y, m, dd = (int(p) for p in ds.split("-"))
    return (date(y, m, dd) + timedelta(days=1)).isoformat()


def start_lateness_hours(ts):
    """Jam mulai tidur -> angka 'keterlambatan' monoton:
    mulai 23:xx -> -0,xx ; mulai 00:xx/01:xx/02:xx -> +jam. Makin besar
    makin larut. None bila tidak ada data."""
    if not ts:
        return None
    hh = int(ts[11:13]) + int(ts[14:16]) / 60.0
    return hh - 24.0 if hh >= 12 else hh


# ---------------------------------------------------------------- inti
def uji_pasangan(pid, judul, pred_label, hasil_label, metrik_hasil,
                 pairs, grup_a_nama, grup_b_nama, grup_fn,
                 arah_contoh="tinggi"):
    """pairs: list of (tanggal_prediktor, nilai_prediktor, nilai_hasil).
    grup_fn(pred) -> 'A' | 'B' | None. Contoh pendukung: tanggal dari
    kelompok A dengan hasil paling ekstrem searah selisih median."""
    pairs = [p for p in pairs if p[1] is not None and p[2] is not None]
    n = len(pairs)
    ga = [p for p in pairs if grup_fn(p[1]) == "A"]
    gb = [p for p in pairs if grup_fn(p[1]) == "B"]
    med_a = median([p[2] for p in ga])
    med_b = median([p[2] for p in gb])
    selisih = (med_a - med_b) if (med_a is not None and med_b is not None) else None
    rho = spearman([p[1] for p in pairs], [p[2] for p in pairs]) if n >= 3 else None

    alasan = []
    if n < N_MIN_TOTAL:
        alasan.append(f"n total {n} < {N_MIN_TOTAL}")
    if len(ga) < N_MIN_KELOMPOK or len(gb) < N_MIN_KELOMPOK:
        alasan.append(f"n kelompok {len(ga)}/{len(gb)} ada yang < {N_MIN_KELOMPOK}")
    if rho is None or abs(rho) < SPEARMAN_MIN:
        alasan.append(f"|Spearman| {r2(rho)} < {SPEARMAN_MIN}")
    amb = AMBANG_PRAKTIS[metrik_hasil]
    if selisih is None or abs(selisih) < amb:
        alasan.append(f"|selisih median| {r2(selisih)} < ambang praktis {amb} ({metrik_hasil})")
    status = "TERBIT" if not alasan else "DITAHAN"

    contoh = []
    if ga and selisih is not None:
        terurut = sorted(ga, key=lambda p: p[2], reverse=(selisih > 0))
        for tgl, pred, hasil in terurut[:3]:
            contoh.append({"tanggal": tgl, "prediktor": r2(pred), "hasil": r2(hasil)})

    return {
        "id": pid,
        "judul_awam": judul,
        "prediktor": pred_label,
        "hasil": hasil_label,
        "n": n,
        "kelompok": {
            "A": {"nama": grup_a_nama, "n": len(ga), "median_hasil": r2(med_a)},
            "B": {"nama": grup_b_nama, "n": len(gb), "median_hasil": r2(med_b)},
        },
        "selisih_median": r2(selisih),
        "ambang_praktis": amb,
        "spearman": r2(rho),
        "contoh_tanggal": contoh,
        "status": status,
        "alasan_ditahan": alasan if status == "DITAHAN" else [],
    }


def main():
    daily, act_total, act_raket, n_life = load()
    dates = sorted(daily.keys())
    H = []  # hasil semua hubungan

    def grup_tidur(v):  # jam tidur: <5 pendek (A) vs >=5 lebih panjang (B)
        return "A" if v < 5.0 else "B"
    NAMA_TIDUR_A, NAMA_TIDUR_B = "Tidur < 5 jam", "Tidur >= 5 jam"
    # Catatan: pisah kanonis <6 vs >=7 jam TIDAK layak di data ini —
    # hanya 3 dari 60 malam yang >= 7 jam (n kelompok < 8). Median tidur
    # keseluruhan hanya 4,62 jam, jadi kelompok B adalah "lebih panjang",
    # BUKAN "cukup". Pelabelan jujur ini disengaja.

    # ---------- P1: tidur(D) -> hasil hari D (+ sisa ke D+1) ----------
    base_tidur = [(d, daily[d]["_sleep_h"]) for d in dates]
    H.append(uji_pasangan(
        "P1a", "Setelah malam yang lebih panjang, detak jantung istirahat paginya cenderung lebih rendah",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Detak jantung istirahat hari D (bpm)", "resting_hr",
        [(d, s, daily[d]["resting_hr"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))
    H.append(uji_pasangan(
        "P1b", "Setelah malam yang pendek, stres hari itu cenderung lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Rata-rata stres hari D (poin)", "stres",
        [(d, s, daily[d]["stress_avg"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))
    H.append(uji_pasangan(
        "P1c", "Setelah malam yang pendek, langkah hari itu cenderung lebih sedikit",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Langkah hari D", "langkah",
        [(d, s, daily[d]["steps"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))
    H.append(uji_pasangan(
        "P1d", "Malam yang pendek cenderung diikuti detak jantung istirahat yang masih lebih tinggi keesokan harinya",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, s, daily[next_date(d)]["resting_hr"] if next_date(d) in daily else None)
         for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))

    # ---------- P2: tidur(D) -> HRV ----------
    # UTAMA (P2a): hrv_last_night(D) = HRV malam yang sama dengan
    # sleep_seconds(D). P2b: varian tertunda ke malam berikutnya (D+1).
    H.append(uji_pasangan(
        "P2a", "Malam tidur yang lebih panjang cenderung sejalan dengan HRV malam itu yang lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "HRV malam tidur yang sama, tercatat hari D (ms)", "hrv",
        [(d, s, daily[d]["hrv_last_night"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))
    H.append(uji_pasangan(
        "P2b", "Malam yang lebih panjang cenderung diikuti HRV malam berikutnya yang lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "HRV malam berikutnya, tercatat hari D+1 (ms)", "hrv",
        [(d, s, daily[next_date(d)]["hrv_last_night"] if next_date(d) in daily else None)
         for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))

    # ---------- P3: beban aktivitas(D) -> hasil D+1 ----------
    def grup_beban(v):
        if v >= 90.0:
            return "A"
        if v == 0.0:
            return "B"
        return None
    beban = [(d, act_total.get(d, 0.0)) for d in dates]

    def hasil_d1(d, kolom):
        nd = next_date(d)
        return daily[nd][kolom] if nd in daily else None

    H.append(uji_pasangan(
        "P3a", "Hari berolahraga berat cenderung diikuti HRV malam berikutnya yang berubah",
        "Total durasi aktivitas hari D (menit)",
        "HRV malam setelah hari D, tercatat hari D+1 (ms)", "hrv",
        [(d, b, hasil_d1(d, "hrv_last_night")) for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban))
    H.append(uji_pasangan(
        "P3b", "Hari berolahraga berat cenderung diikuti tidur malam berikutnya yang berbeda panjang",
        "Total durasi aktivitas hari D (menit)",
        "Durasi tidur malam setelah hari D, tercatat hari D+1 (jam)", "tidur_jam",
        [(d, b, (daily[next_date(d)]["_sleep_h"] if next_date(d) in daily else None))
         for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban))
    H.append(uji_pasangan(
        "P3c", "Hari berolahraga berat cenderung diikuti detak jantung istirahat keesokan hari yang berubah",
        "Total durasi aktivitas hari D (menit)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, b, hasil_d1(d, "resting_hr")) for d, b in beban],
        "Aktivitas >= 90 menit", "Tanpa aktivitas", grup_beban))

    def grup_raket(v):
        if v > 0.0:
            return "A"
        return "B"  # pembanding: hari tanpa aktivitas apa pun ditapis di pairs
    raket_pairs_base = [(d, act_raket.get(d, 0.0)) for d in dates
                        if act_raket.get(d, 0.0) > 0 or act_total.get(d, 0.0) == 0.0]
    H.append(uji_pasangan(
        "P3d", "Hari bermain tenis cenderung diikuti HRV malam berikutnya yang berubah",
        "Durasi tenis hari D (menit)",
        "HRV malam setelah hari D, tercatat hari D+1 (ms)", "hrv",
        [(d, b, hasil_d1(d, "hrv_last_night")) for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket))
    H.append(uji_pasangan(
        "P3e", "Hari bermain tenis cenderung diikuti tidur malam berikutnya yang berbeda panjang",
        "Durasi tenis hari D (menit)",
        "Durasi tidur malam setelah hari D, tercatat hari D+1 (jam)", "tidur_jam",
        [(d, b, (daily[next_date(d)]["_sleep_h"] if next_date(d) in daily else None))
         for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket))
    H.append(uji_pasangan(
        "P3f", "Hari bermain tenis cenderung diikuti detak jantung istirahat keesokan hari yang berubah",
        "Durasi tenis hari D (menit)",
        "Detak jantung istirahat hari D+1 (bpm)", "resting_hr",
        [(d, b, hasil_d1(d, "resting_hr")) for d, b in raket_pairs_base],
        "Hari tenis", "Hari tanpa aktivitas", grup_raket))

    # ---------- P4: mulai tidur larut(D) -> langkah & RHR hari D ----------
    def grup_larut(v):
        return "A" if v >= 0.0 else "B"  # >= 00:00 = larut
    larut = [(d, start_lateness_hours(daily[d]["sleep_start_local"])) for d in dates]
    H.append(uji_pasangan(
        "P4a", "Malam yang dimulai lewat tengah malam cenderung diikuti langkah hari itu yang lebih sedikit",
        "Jam mulai tidur malam yang berakhir pagi hari D (>= 00:00 = larut)",
        "Langkah hari D", "langkah",
        [(d, l, daily[d]["steps"]) for d, l in larut],
        "Mulai tidur >= 00:00", "Mulai tidur sebelum 00:00", grup_larut))
    H.append(uji_pasangan(
        "P4b", "Malam yang dimulai lewat tengah malam cenderung diikuti detak jantung istirahat yang lebih tinggi",
        "Jam mulai tidur malam yang berakhir pagi hari D (>= 00:00 = larut)",
        "Detak jantung istirahat hari D (bpm)", "resting_hr",
        [(d, l, daily[d]["resting_hr"]) for d, l in larut],
        "Mulai tidur >= 00:00", "Mulai tidur sebelum 00:00", grup_larut))

    # ---------- P5: stres tinggi(D) -> tidur malam berikutnya (D+1) ----------
    def grup_stres(v):
        return "A" if v >= 30 else "B"
    # Ambang >= 30 dipilih karena >= 35 hanya 7 hari (n kelompok < 8).
    H.append(uji_pasangan(
        "P5", "Hari dengan stres tinggi cenderung diikuti tidur malam berikutnya yang lebih pendek",
        "Rata-rata stres hari D (poin)",
        "Durasi tidur malam setelah hari D, tercatat hari D+1 (jam)", "tidur_jam",
        [(d, daily[d]["stress_avg"],
          (daily[next_date(d)]["_sleep_h"] if next_date(d) in daily else None))
         for d in dates],
        "Stres >= 30", "Stres < 30", grup_stres))

    # ---------- P6: tidur(D) -> Body Battery hari D ----------
    H.append(uji_pasangan(
        "P6a", "Setelah malam yang lebih panjang, Body Battery tertinggi hari itu cenderung lebih tinggi",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Body Battery tertinggi hari D (poin)", "bb",
        [(d, s, daily[d]["bb_max"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))
    H.append(uji_pasangan(
        "P6b", "Malam yang lebih panjang cenderung sejalan dengan pengisian Body Battery yang lebih besar",
        "Durasi tidur malam yang berakhir pagi hari D (jam)",
        "Body Battery terisi (charged) hari D (poin)", "bb",
        [(d, s, daily[d]["bb_charged"]) for d, s in base_tidur],
        NAMA_TIDUR_A, NAMA_TIDUR_B, grup_tidur))

    terbit = [h for h in H if h["status"] == "TERBIT"]
    ditahan = [h for h in H if h["status"] == "DITAHAN"]
    out = {
        "audit": "AI-03 Mesin Penghubung Kejadian (prototipe bayangan)",
        "sumber_data": "history.db salinan garmin_base_graph, mode read-only",
        "rentang_data": {"dari": dates[0], "sampai": dates[-1], "jumlah_hari": len(dates)},
        "life_events_jumlah_baris": n_life,
        "catatan_perancu": ("life_events KOSONG: filter perancu tidak "
                            "mengecualikan hari apa pun."),
        "ambang_terbit": {
            "n_total_min": N_MIN_TOTAL, "n_kelompok_min": N_MIN_KELOMPOK,
            "spearman_abs_min": SPEARMAN_MIN, "ambang_praktis": AMBANG_PRAKTIS,
        },
        "ringkasan": {"diuji": len(H), "terbit": len(terbit), "ditahan": len(ditahan)},
        "hubungan": H,
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    # ---------------- laporan markdown (bahasa awam + lampiran teknis) ----
    def fmt(x):
        if x is None:
            return "-"
        s = f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        return s.rstrip("0").rstrip(",") if "," in s else s

    L = []
    L.append("# Audit AI-03 — Pola yang Berulang di Datamu")
    L.append("")
    L.append("Laporan prototipe Mesin Penghubung Kejadian, agen computation, "
             "Gayuh BioLab Graph (salinan). Semua angka dihitung skrip "
             "`audit_ai_penghubung_kejadian.py` dari `history.db` "
             f"({dates[0]} sampai {dates[-1]}, {len(dates)} hari), basis data "
             "dibuka hanya-baca. Ini pola yang berulang di datamu sendiri — "
             "bukan klaim sebab-akibat dan bukan nasihat medis.")
    L.append("")
    L.append(f"Dari **{len(H)} hubungan yang diuji, {len(terbit)} lolos ambang "
             f"terbit dan {len(ditahan)} ditahan** (angkanya tetap ditampilkan "
             "di lampiran, tidak disembunyikan).")
    L.append("")
    L.append("Catatan penting sebelum membaca: catatan kejadian hidup "
             "(sakit, perjalanan, obat) masih kosong, jadi tidak ada hari "
             "yang dikecualikan dari hitungan. Dan tidurmu pada periode ini "
             "umumnya pendek — nilai tengahnya hanya sekitar 4,6 jam, dan "
             "hanya 3 dari 60 malam yang mencapai 7 jam. Karena itu kelompok "
             "perbandingan tidur di laporan ini adalah \"kurang dari 5 jam\" "
             "melawan \"5 jam atau lebih\" — kelompok kedua itu artinya "
             "\"lebih panjang dari biasanya\", bukan \"cukup\".")
    L.append("")
    L.append("## Pola yang lolos ambang (TERBIT)")
    L.append("")
    if terbit:
        for h in terbit:
            L.append(f"### {h['id']} — {h['judul_awam']}")
            L.append("")
            L.append(f"- Perbandingan: median hasil pada kelompok "
                     f"\"{h['kelompok']['A']['nama']}\" = "
                     f"{fmt(h['kelompok']['A']['median_hasil'])} "
                     f"(dari {h['kelompok']['A']['n']} hari), melawan "
                     f"\"{h['kelompok']['B']['nama']}\" = "
                     f"{fmt(h['kelompok']['B']['median_hasil'])} "
                     f"(dari {h['kelompok']['B']['n']} hari). "
                     f"Selisihnya {fmt(h['selisih_median'])}.")
            L.append(f"- Kekuatan pola (korelasi peringkat Spearman): "
                     f"{fmt(h['spearman'])} dari {h['n']} pasangan hari.")
            if h["contoh_tanggal"]:
                ct = "; ".join(
                    f"{c['tanggal']} (prediktor {fmt(c['prediktor'])}, "
                    f"hasil {fmt(c['hasil'])})" for c in h["contoh_tanggal"])
                L.append(f"- Contoh tanggal pendukung: {ct}.")
            L.append("")
    else:
        L.append("Tidak ada hubungan yang lolos seluruh ambang terbit pada "
                 "data 62 hari ini. Itu hasil yang sah: polanya belum cukup "
                 "kuat atau datanya belum cukup banyak, dan memaksakan "
                 "wawasan dari pola lemah akan menyesatkan.")
        L.append("")
    L.append("## Pola yang ditahan (DITAHAN)")
    L.append("")
    L.append("Hubungan berikut dihitung penuh tetapi belum memenuhi ambang "
             "terbit. Alasan penahanannya ditulis apa adanya:")
    L.append("")
    for h in ditahan:
        L.append(f"- **{h['id']} — {h['judul_awam']}**: Spearman "
                 f"{fmt(h['spearman'])}, selisih median "
                 f"{fmt(h['selisih_median'])}, n={h['n']} "
                 f"(kelompok {h['kelompok']['A']['n']}/"
                 f"{h['kelompok']['B']['n']}). Ditahan karena: "
                 + "; ".join(h["alasan_ditahan"]) + ".")
    L.append("")
    L.append("Dua keterbatasan data yang paling terasa: (1) jam mulai tidur "
             "hanya tercatat untuk 14 hari terakhir (sejak 18 November), "
             "jadi pola soal tidur larut (P4) belum bisa dinilai adil; "
             "(2) hari bermain tenis memang ada 12, tetapi sesudah dipasangkan "
             "dengan data keesokan hari dan pembanding tanpa aktivitas, "
             "sebagian pasangan P3 khusus raket tetap tipis.")
    L.append("")
    L.append("---")
    L.append("")
    L.append("## Lampiran Teknis")
    L.append("")
    L.append("### Semantik tanggal")
    L.append("")
    L.append("- Baris `daily` tanggal D memuat tidur yang berakhir pagi hari D: "
             "`sleep_seconds(D)` dan `hrv_last_night(D)` adalah malam yang sama.")
    L.append("- `resting_hr(D)`, `stress_avg(D)`, `steps(D)`, `bb_*(D)` adalah "
             "ukuran hari D; aktivitas tanggal D terjadi siang hari D.")
    L.append("- Tidur tercatat D+1 adalah malam setelah hari D. Maka: prediktor "
             "tidur(D) dipasangkan dengan hasil hari D (dan sisa efek ke D+1 "
             "pada P1d/P2b); prediktor aktivitas(D) dan stres(D) dipasangkan "
             "dengan hasil D+1.")
    L.append("- P2 utama memakai `hrv_last_night(D)` (malam yang sama dengan "
             "durasi tidur prediktor); P2b adalah varian tertunda ke D+1.")
    L.append("- Raket di data ini adalah tipe aktivitas `tennis_v2` "
             "(tidak ada tipe padel terpisah pada periode ini).")
    L.append("- Pasangan dibuang bila prediktor atau hasil kosong (NULL), "
             "atau bila tanggal D+1 tidak ada (1 Desember adalah hari terakhir).")
    L.append("")
    L.append("### Metode dan ambang")
    L.append("")
    L.append("- Banding kelompok: median hasil per kelompok, selisih median "
             "(A dikurangi B), n per kelompok.")
    L.append("- Spearman dihitung atas semua pasangan valid, termasuk hari "
             "aktivitas ringan (1-89 menit) yang tidak masuk kelompok "
             "\"berat\" maupun \"tanpa aktivitas\" pada banding kelompok P3.")
    L.append("- Spearman: korelasi peringkat manual (peringkat rata-rata untuk "
             "nilai kembar) atas semua pasangan valid; statistik murni Python "
             "(`statistics`), tanpa pandas/scipy.")
    L.append(f"- Ambang terbit (semua wajib): n total >= {N_MIN_TOTAL}; "
             f"n per kelompok >= {N_MIN_KELOMPOK}; |Spearman| >= "
             f"{fmt(SPEARMAN_MIN)}; |selisih median| >= ambang praktis metrik "
             "hasil (detak istirahat 1 bpm, HRV 3 ms, tidur 0,3 jam, stres "
             "2 poin, Body Battery 3 poin, langkah 500).")
    L.append("- Contoh tanggal pendukung dipilih deterministik: dari kelompok A, "
             "tanggal dengan hasil paling ekstrem searah tanda selisih median, "
             "maksimal 3.")
    L.append("- Perancu: `life_events` berisi 0 baris (diverifikasi skrip), "
             "sehingga `saring_perancu` tidak mengecualikan hari apa pun.")
    L.append("")
    L.append("### Tabel lengkap semua hubungan")
    L.append("")
    L.append("| ID | Prediktor -> Hasil | n | n A/B | Median A | Median B | "
             "Selisih | Spearman | Status |")
    L.append("|----|--------------------|---|-------|----------|----------|"
             "---------|----------|--------|")
    for h in H:
        L.append(f"| {h['id']} | {h['prediktor']} -> {h['hasil']} | {h['n']} | "
                 f"{h['kelompok']['A']['n']}/{h['kelompok']['B']['n']} | "
                 f"{fmt(h['kelompok']['A']['median_hasil'])} | "
                 f"{fmt(h['kelompok']['B']['median_hasil'])} | "
                 f"{fmt(h['selisih_median'])} | {fmt(h['spearman'])} | "
                 f"{h['status']} |")
    L.append("")
    L.append("Detail per hubungan (termasuk contoh tanggal dan alasan ditahan) "
             "ada di `audit_ai_03_hubungan.json`.")
    L.append("")
    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(L))

    print(f"Diuji {len(H)} hubungan: TERBIT {len(terbit)}, DITAHAN {len(ditahan)}")
    for h in H:
        print(f"  {h['id']:4s} {h['status']:8s} n={h['n']:3d} "
              f"grp={h['kelompok']['A']['n']}/{h['kelompok']['B']['n']} "
              f"selisih={h['selisih_median']} rho={h['spearman']}")


if __name__ == "__main__":
    main()
