#!/usr/bin/env python3
"""Uji coba bayangan ruptures + pingouin (D107-G, 2026-12-02).

Baca-saja terhadap history.db SALINAN. Tidak menulis apa pun ke
basis data / snapshot / Space. Keluaran: JSON hasil ke stdout.

- ruptures: deteksi titik perubahan pada 6 seri harian.
- pingouin: hitung ulang 3 pola terbit (P3a penghubung kejadian,
  W05b laporan wawasan pertama, P6a penghubung kejadian) dengan
  selang kepercayaan 95% + koreksi FDR atas ketiganya.
Definisi pasangan meniru persis kode proyek (penghubung_kejadian
._load untuk (a) dan (c); baris daily langsung untuk (b) seperti
wawasan_pertama_analisis.ambil).
"""
import json
import sqlite3
import sys
from datetime import date, timedelta

sys.path.insert(0, "/home/hatch/workspace/garmin_base_graph")

import numpy as np
import pingouin as pg
import ruptures as rpt

DB = "/home/hatch/workspace/garmin_base_graph/history.db"


def conn_ro():
    return sqlite3.connect(f"file:{DB}?mode=ro", uri=True)


def next_date(ds):
    y, m, d = (int(x) for x in ds.split("-"))
    return (date(y, m, d) + timedelta(days=1)).isoformat()


# ============================================================ ruptures
def bagian_ruptures():
    con = conn_ro()
    rows = con.execute(
        "SELECT date, steps, resting_hr, hrv_last_night,"
        " sleep_seconds/3600.0 AS tidur_jam, stress_avg, bb_max"
        " FROM daily ORDER BY date").fetchall()
    con.close()
    seri_def = {
        "langkah": 1, "detak_istirahat": 2, "hrv": 3,
        "durasi_tidur_jam": 4, "stres": 5, "body_battery_maks": 6,
    }
    dates = [r[0] for r in rows]
    hasil = {}
    for nama, idx in seri_def.items():
        mentah = [(r[0], r[idx]) for r in rows]
        terisi = [(d, v) for d, v in mentah if v is not None]
        n_kosong = len(mentah) - len(terisi)
        # Interpolasi linier hanya untuk masukan deteksi bila ada
        # nilai kosong di tengah rentang; median segmen dihitung
        # dari nilai tercatat asli.
        semua_tgl = [d for d, _ in terisi]
        nilai = np.array([v for _, v in terisi], dtype=float)
        if n_kosong:
            pos = {d: i for i, d in enumerate(dates)}
            xs = np.array([pos[d] for d in semua_tgl], dtype=float)
            xall = np.arange(xs[0], xs[-1] + 1)
            nilai_interp = np.interp(xall, xs, nilai)
            tgl_interp = [dates[int(round(x))] for x in xall]
        else:
            nilai_interp, tgl_interp = nilai, semua_tgl
        mu, sd = nilai_interp.mean(), nilai_interp.std()
        z = (nilai_interp - mu) / sd if sd else nilai_interp * 0.0

        def deteksi(model, pen):
            algo = rpt.Pelt(model=model, min_size=5).fit(z)
            bkps = algo.predict(pen=pen)
            return [b for b in bkps if b < len(z)]

        # Konfigurasi utama: Pelt model "l2" (pergeseran rata-rata),
        # pen=8 pada seri terstandardisasi. Sensitivitas: pen 5 & 12
        # (l2) + pemeriksaan silang model "rbf" pen 2 & 3. Penalti
        # rbf 5/8/12 pada uji awal tidak menemukan titik apa pun di
        # seri mana pun (terlalu konservatif untuk data harian
        # seberisik ini) — dicatat di laporan.
        per_konfig = {}
        for model, pens in (("l2", (5, 8, 12)), ("rbf", (2, 3))):
            for pen in pens:
                bk = deteksi(model, pen)
                per_konfig[f"{model}@{pen}"] = \
                    [tgl_interp[b - 1] for b in bk]
        utama = deteksi("l2", 8)

        def segmen_dari(bkps):
            segmen = []
            batas = [0] + bkps + [len(z)]
            for i in range(len(batas) - 1):
                a, b = batas[i], batas[i + 1]
                tgl_a, tgl_b = tgl_interp[a], tgl_interp[b - 1]
                asli = [v for d, v in terisi if tgl_a <= d <= tgl_b]
                segmen.append({
                    "dari": tgl_a, "sampai": tgl_b, "n_hari": b - a,
                    "median_asli": float(np.median(asli))
                    if asli else None,
                    "rata2_asli": float(np.mean(asli))
                    if asli else None,
                })
            return segmen

        hasil[nama] = {
            "n_titik": len(terisi), "n_kosong_dilewati": n_kosong,
            "titik_perubahan_utama_l2_pen8": per_konfig["l2@8"],
            "titik_perubahan_semua_konfig": per_konfig,
            "segmen_utama_l2_pen8": segmen_dari(utama),
            # Segmen untuk titik yang muncul di konfig lebih longgar
            # (untuk tafsir; ditandai asal konfigurasinya).
            "segmen_l2_pen5": segmen_dari(deteksi("l2", 5)),
        }
    return hasil


# ============================================================ pingouin
def pasangan_pola():
    """Rekonstruksi pasangan persis seperti kode proyek."""
    import penghubung_kejadian as pk
    con = conn_ro()
    daily, act_total, _raket, _nlife, dikecualikan = pk._load(con)
    dates = [d for d in sorted(daily.keys()) if d not in dikecualikan]

    # (a) P3a: total menit aktivitas hari D -> HRV malam D+1
    pairs_a = []
    for d in dates:
        nd = next_date(d)
        hasil = daily[nd]["hrv_last_night"] if nd in daily else None
        b = act_total.get(d, 0.0)
        if b is not None and hasil is not None:
            pairs_a.append((d, b, hasil))
    # (c) P6a: jam tidur malam berakhir pagi D -> bb_max hari D
    pairs_c = []
    for d in dates:
        s = daily[d]["_sleep_h"]
        bb = daily[d]["bb_max"]
        if s is not None and bb is not None:
            pairs_c.append((d, s, bb))
    con.close()

    # (b) W05b: respirasi tidur -> HRV malam yang sama (semua tanggal)
    con = conn_ro()
    pairs_b = [(r[0], r[1], r[2]) for r in con.execute(
        "SELECT date, respirasi_tidur, hrv_last_night FROM daily"
        " ORDER BY date") if r[1] is not None and r[2] is not None]
    con.close()
    return pairs_a, pairs_b, pairs_c, sorted(dikecualikan)


def uji_pingouin(nama, pairs, klaim_r, grup_fn=None):
    xs = np.array([p[1] for p in pairs], dtype=float)
    ys = np.array([p[2] for p in pairs], dtype=float)
    c = pg.corr(xs, ys, method="spearman").iloc[0]
    out = {
        "pola": nama,
        "n": int(c["n"]),
        "klaim_terbit_r": klaim_r,
        "r_baru": float(c["r"]),
        "ci95": [float(c["CI95"][0]), float(c["CI95"][1])],
        "p_mentah": float(c["p_val"]),
    }
    if grup_fn is not None:
        ga = [p[2] for p in pairs if grup_fn(p[1]) == "A"]
        gb = [p[2] for p in pairs if grup_fn(p[1]) == "B"]
        out["kelompok"] = {
            "A": {"n": len(ga),
                  "median": float(np.median(ga)) if ga else None},
            "B": {"n": len(gb),
                  "median": float(np.median(gb)) if gb else None},
        }
    return out


def bagian_pingouin():
    pairs_a, pairs_b, pairs_c, dikec = pasangan_pola()

    def grup_beban(v):
        if v >= 90.0:
            return "A"
        if v == 0.0:
            return "B"
        return None

    def grup_tidur(v):
        # Konvensi modul proyek: A = tidur < 5 jam, B = >= 5 jam
        return "A" if v < 5.0 else "B"

    hasil = [
        uji_pingouin("a_beban_ke_hrv", pairs_a, -0.72, grup_beban),
        uji_pingouin("b_respirasi_ke_hrv", pairs_b, -0.80),
        uji_pingouin("c_tidur_ke_bb", pairs_c, 0.63, grup_tidur),
    ]
    pvals = [h["p_mentah"] for h in hasil]
    rej, p_corr = pg.multicomp(pvals, method="fdr_bh")
    for h, r_, pc in zip(hasil, rej, p_corr):
        h["p_fdr"] = float(pc)
        h["lolos_fdr_005"] = bool(r_)
    return {"pola": hasil, "tanggal_dikecualikan_perancu": dikec}


if __name__ == "__main__":
    print(json.dumps({
        "ruptures": bagian_ruptures(),
        "pingouin": bagian_pingouin(),
    }, indent=1, ensure_ascii=False))
