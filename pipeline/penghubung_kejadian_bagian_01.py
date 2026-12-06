# Bagian 01 dari modul penghubung_kejadian - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade penghubung_kejadian.py ke dalam ruang nama modul
# penghubung_kejadian, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Mesin Penghubung Kejadian — modul LIVE (Gelombang 5 Graph, D86-G).

Diangkat dari prototipe bayangan audit chat AI
(docs/research/audit_ai_penghubung_kejadian.py, Audit AI-03) yang
sudah teruji pada data salinan: 17 hubungan tertunda satu hari
diuji, 10 lolos ambang terbit pada data 62 hari. Ambang, semantik
tanggal, dan metode di modul ini PERSIS prototipe — tidak
diubah, tidak dilonggarkan.

Yang dilakukan modul ini:
- Membaca history.db HANYA-BACA (koneksi diteruskan pemanggil
  atau dibuka read-only dari path) dan menghitung 17 hubungan
  pasangan antarhari dari data user sendiri.
- Menerbitkan blok snapshot `penghubungKejadian` yang HANYA
  memuat pola LOLOS ambang. Pola yang ditahan TIDAK masuk
  snapshot; daftarnya dicatat terbuka di laporan gelombang
  (docs/LAPORAN_GELOMBANG5.md) dari keluaran hitung_semua().
- PENEGAKAN KERAS GERBANG STATISTIK (D109-G, persetujuan user
  2026-12-02 13:51 WIB): sejak keputusan ini, lolos ambang
  lama saja TIDAK cukup — compute_block juga menjalankan
  gerbang statistik pingouin (periksa_pola.py) atas pasangan
  yang sama dan hanya menerbitkan pola yang status akhirnya
  TERBIT menurut terapkan_penegakan(): pola gagal gerbang
  otomatis tertahan; bila gerbang tidak tersedia, pola baru
  tertahan sebagai "belum diperiksa" dan pola yang sudah
  terbit sebelumnya tidak dicabut. Ringkasan penegakan
  tercatat di kunci `penegakanGerbang` blok ini; perincian
  per pola di blok `gerbangPola` siklus analisis.
- Setiap pola terbit membawa kata wajib "pola yang berulang
  di datamu", jumlah pasangan, dan contoh tanggal — dan aturan
  pakai yang melarang bahasa sebab-akibat medis.

SEMANTIK TANGGAL (persis prototipe, wajib):
- Baris daily tanggal D memuat tidur yang BERAKHIR pagi hari D:
  sleep_seconds(D) dan hrv_last_night(D) adalah malam yang sama.
- resting_hr(D), stress_avg(D), steps(D), bb_*(D) adalah ukuran
  hari D; aktivitas tanggal D terjadi siang hari D.
- Tidur tercatat D+1 adalah malam SETELAH hari D.

PERANCU: tanggal sakit yang dikecualikan baseline
(ai_guardrails.saring_perancu) dikeluarkan dari pasangan
sebagai tanggal prediktor. Pada data saat ini life_events
KOSONG (0 baris), jadi tidak ada hari yang dikeluarkan —
hasil identik prototipe.

AMBANG TERBIT (semua wajib terpenuhi):
- n efektif pasangan >= 20 (ESS — ukuran sampel efektif
  sesudah koreksi autokorelasi lag-1, WP-4/D173-G; sebelum
  WP-4 syarat ini atas n mentah)
- n per kelompok >= 8
- |Spearman| >= 0,30
- |selisih median kelompok| >= ambang praktis per metrik hasil:
  detak istirahat 1 bpm; HRV 3 ms; tidur 0,3 jam; stres 2 poin;
  Body Battery 3 poin; langkah 500.

Statistik murni Python (statistics + Spearman peringkat manual),
tanpa pandas/scipy. Deterministik: keluaran yang sama untuk
data yang sama.

REGISTRI POLA DIPENSIUNKAN (SI-21, D142-G; keputusan user
2026-12-03 11:49 WIB): pola yang terbantahkan pada datanya
sendiri dikeluarkan dari daftar uji — tidak lagi dihitung,
tidak lagi dinilai siklus penilaian berkala, dan tidak masuk
blok. Catatan metodisnya dipertahankan di POLA_DIPENSIUNKAN
agar pensiunnya terdokumentasi dan tidak dihidupkan kembali
tanpa keputusan baru.
"""

# SI-21 (D142-G): pola yang dipensiunkan dari daftar uji
# keluarga P, beserta catatan metodisnya.
POLA_DIPENSIUNKAN = {
    "P5": {
        "judul": "Hari dengan stres tinggi cenderung diikuti "
                 "tidur malam berikutnya yang lebih pendek",
        "prediktor": "rata-rata stres harian (stress_avg)",
        "dipensiunkan": "2026-12-03",
        "keputusan": "SI-21 / D142-G (persetujuan user "
                     "2026-12-03 11:49 WIB atas rekomendasi "
                     "Computation + AI Engineer & Insight)",
        "catatanMetodis": "Terbantahkan pada datanya sendiri: "
                          "hitung-ulang pasangan yang sama "
                          "(n=62) memberi rho -0,134 (pFdr "
                          "0,363) dan versi kelompoknya runtuh "
                          "di semua ambang (selisih median "
                          "tidur +0,03 jam). Pengukur stres yang "
                          "sah untuk hubungan ini adalah stres "
                          "PUNCAK (W08, rho -0,34, lolos "
                          "gerbang) — kedua pengukur hanya "
                          "berkorelasi 0,45. W08 dipertahankan "
                          "dan TIDAK disentuh oleh pensiun ini.",
    },
}
import math
import sqlite3
import statistics
from datetime import date, timedelta

# --- Konstanta FDR terkunci WP-4 (D173-G) ---
# Pembagi keluarga untuk koreksi Benjamini-Hochberg
# (pengendali proporsi temuan palsu antar-banyak-pola)
# DIKUNCI pada ukuran pra-registrasi dan TIDAK PERNAH
# menyusut saat pola pensiun: keluarga P = 17 (pola P5 yang
# pensiun SI-21/D142-G tetap dihitung di pembagi), keluarga
# W = 30, gabungan lintas keluarga = 47. Konstanta kanonis
# hidup di periksa_pola.py; salinan di sini kunci rujukan
# modul ini (tes hermetik membuktikan keduanya sama).
M_P_TERKUNCI = 17
M_W_TERKUNCI = 30
M_TOTAL_TERKUNCI = 47

# --- Ambang terbit (persis prototipe audit AI-03) ---
# WP-4 (D173-G): syarat n minimum kini atas ukuran sampel
# efektif (ESS — koreksi autokorelasi lag-1 kedua deret,
# dihitung periksa_pola.hitung_ess), BUKAN n mentah. Nilai
# ambangnya tetap 20; yang berubah adalah besaran yang
# dibandingkan (n efektif), sesuai mandat D173-G.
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
SATUAN_HASIL = {
    "resting_hr": "bpm", "hrv": "ms", "tidur_jam": "jam",
    "stres": "poin", "bb": "poin", "langkah": "langkah",
}
KATA_WAJIB = "pola yang berulang di datamu"
ATURAN_PAKAI = (
    "Kutip pola di blok ini hanya dengan kata 'pola yang "
    "berulang di datamu', selalu disertai jumlah pasangan hari "
    "dan contoh tanggalnya. Ini pola dari data Garmin user "
    "sendiri, bukan sebab-akibat dan bukan nasihat medis: "
    "dilarang memakai kata 'menyebabkan', 'karena itu', atau "
    "klaim kesehatan apa pun. Pola yang tidak ada di blok ini "
    "belum lolos ambang bukti dan tidak boleh dikutip.")


# ---------------------------------------------------------------- util
def _spearman(xs, ys):
    """Korelasi peringkat Spearman manual (peringkat rata-rata
    untuk nilai kembar) — persis prototipe."""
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
    den = math.sqrt(sum((a - mx) ** 2 for a in rx)
                    * sum((b - my) ** 2 for b in ry))
    if den == 0:
        return None
    return num / den


def _median(vals):
    return statistics.median(vals) if vals else None


def _r2(x):
    return None if x is None else round(float(x), 2)


def _r4(x):
    return None if x is None else round(float(x), 4)


def _next_date(ds):
    y, m, dd = (int(p) for p in ds.split("-"))
    return (date(y, m, dd) + timedelta(days=1)).isoformat()


def _start_lateness_hours(ts):
    """Jam mulai tidur -> angka 'keterlambatan' monoton:
    mulai 23:xx -> -0,xx ; mulai 00:xx/01:xx/02:xx -> +jam.
    Makin besar makin larut. None bila tidak ada data."""
    if not ts:
        return None
    hh = int(ts[11:13]) + int(ts[14:16]) / 60.0
    return hh - 24.0 if hh >= 12 else hh


# ---------------------------------------------------------------- data
def _load(conn):
    """Baca daily + beban aktivitas per tanggal dari koneksi
    (pemanggil menjamin read-only / fixture). Mengembalikan
    (daily, act_total, act_raket, n_life, tanggal_dikecualikan)."""
    daily = {}
    cur = conn.execute(
        "SELECT date, sleep_seconds, hrv_last_night, resting_hr,"
        " stress_avg, steps, bb_max, bb_charged, sleep_start_local"
        " FROM daily ORDER BY date")
    cols = [d[0] for d in cur.description]
    for row in cur.fetchall():
        d = dict(zip(cols, row))
        d["_sleep_h"] = (d["sleep_seconds"] / 3600.0) \
            if d["sleep_seconds"] else None
        daily[d["date"]] = d
    act_total, act_raket = {}, {}
    for tgl, tipe, menit in conn.execute(
            "SELECT substr(start_local,1,10) AS tgl, type,"
            " SUM(duration_seconds)/60.0 AS menit FROM activities"
            " WHERE deleted_in_garmin IS NULL OR deleted_in_garmin = 0"
            " GROUP BY tgl, type"):
        act_total[tgl] = act_total.get(tgl, 0.0) + menit
        if tipe == "tennis_v2":
            act_raket[tgl] = menit
    try:
        n_life = conn.execute(
            "SELECT COUNT(*) FROM life_events").fetchone()[0]
    except sqlite3.Error:
        n_life = 0
    # Tanggal sakit yang dikecualikan baseline (perancu) —
    # dikeluarkan dari pasangan sebagai tanggal prediktor.
    dikecualikan = set()
    try:
        import ai_guardrails as _ag
        _bersih, sakit, _cat = _ag.saring_perancu(
            conn, sorted(daily.keys()))
        dikecualikan = set(sakit)
    except Exception:
        dikecualikan = set()
    return daily, act_total, act_raket, n_life, dikecualikan


# ---------------------------------------------------------------- inti
def _uji_pasangan(pid, judul, pred_label, hasil_label, metrik_hasil,
                  pairs, grup_a_nama, grup_b_nama, grup_fn,
                  kalimat_tpl):
    """pairs: list of (tanggal_prediktor, nilai_prediktor,
    nilai_hasil). grup_fn(pred) -> 'A' | 'B' | None. Contoh
    pendukung: tanggal dari kelompok A dengan hasil paling
    ekstrem searah selisih median. kalimat_tpl: dict berisi
    kondisiA/kondisiB/hasil (bahasa awam) untuk kalimat pola."""
    pairs = [p for p in pairs if p[1] is not None and p[2] is not None]
    n = len(pairs)
    # ESS (ukuran sampel efektif, D173-G): koreksi autokorelasi
    # lag-1 kedua deret lewat periksa_pola.hitung_ess — syarat
    # sampel minimum di bawah memakai n efektif, bukan n mentah.
    import periksa_pola as _pp_ess
    ess = _pp_ess.hitung_ess([(p[1], p[2]) for p in pairs])
    n_eff = ess["nEfektif"]
    ga = [p for p in pairs if grup_fn(p[1]) == "A"]
    gb = [p for p in pairs if grup_fn(p[1]) == "B"]
    med_a = _median([p[2] for p in ga])
    med_b = _median([p[2] for p in gb])
    selisih = (med_a - med_b) \
        if (med_a is not None and med_b is not None) else None
    rho = _spearman([p[1] for p in pairs], [p[2] for p in pairs]) \
        if n >= 3 else None

    alasan = []
    if n_eff < N_MIN_TOTAL:
        alasan.append(
            f"n efektif {n_eff:.1f} < {N_MIN_TOTAL} "
            f"(ESS koreksi autokorelasi, D173-G; n mentah {n})")
    if len(ga) < N_MIN_KELOMPOK or len(gb) < N_MIN_KELOMPOK:
        alasan.append(
            f"n kelompok {len(ga)}/{len(gb)} ada yang "
            f"< {N_MIN_KELOMPOK}")
    if rho is None or abs(rho) < SPEARMAN_MIN:
        alasan.append(f"|Spearman| {_r2(rho)} < {SPEARMAN_MIN}")
    amb = AMBANG_PRAKTIS[metrik_hasil]
    if selisih is None or abs(selisih) < amb:
        alasan.append(
            f"|selisih median| {_r2(selisih)} < ambang praktis "
            f"{amb} ({metrik_hasil})")
    status = "TERBIT" if not alasan else "DITAHAN"

    contoh = []
    if ga and selisih is not None:
        terurut = sorted(ga, key=lambda p: p[2],
                         reverse=(selisih > 0))
        for tgl, pred, hasil in terurut[:3]:
            contoh.append({"tanggal": tgl, "prediktor": _r2(pred),
                           "hasil": _r2(hasil)})

    out = {
        "id": pid,
        "judul_awam": judul,
        "prediktor": pred_label,
        "hasil": hasil_label,
        "metrik_hasil": metrik_hasil,
        "n": n,
        "nEfektif": round(n_eff, 1),
        "rLag1Prediktor": _r4(ess["rLag1X"]),
        "rLag1Hasil": _r4(ess["rLag1Y"]),
        "kelompok": {
            "A": {"nama": grup_a_nama, "n": len(ga),
                  "median_hasil": _r2(med_a)},
            "B": {"nama": grup_b_nama, "n": len(gb),
                  "median_hasil": _r2(med_b)},
        },
        "selisih_median": _r2(selisih),
        "ambang_praktis": amb,
        "spearman": _r2(rho),
        "contoh_tanggal": contoh,
        "status": status,
        "alasan_ditahan": alasan if status == "DITAHAN" else [],
    }
    if status == "TERBIT":
        out["kalimat"] = _kalimat_pola(kalimat_tpl, selisih,
                                       metrik_hasil)
        tgl_contoh = ", ".join(
            c["tanggal"] for c in contoh[:3])
        out["kutipan"] = (
            f"Ini {KATA_WAJIB}: {out['kalimat']} "
            f"(dari {n} pasangan hari; contoh tanggal: "
            f"{tgl_contoh}).")
    return out


def _kalimat_pola(tpl, selisih, metrik_hasil):
    """Kalimat awam satu pola terbit. Arah diturunkan dari tanda
    selisih median (kelompok A dibanding kelompok B) — bukan
    karangan: selisih > 0 berarti hasil kelompok A lebih besar."""
    if metrik_hasil == "tidur_jam":
        arah = "lebih panjang" if selisih > 0 else "lebih pendek"
    else:
        arah = "lebih tinggi" if selisih > 0 else "lebih rendah"
    kondisi_a = tpl["kondisiA"]
    return (f"{kondisi_a[0].upper() + kondisi_a[1:]}, "
            f"{tpl['hasil']} cenderung {arah} dibanding "
            f"{tpl['kondisiB']}.")
