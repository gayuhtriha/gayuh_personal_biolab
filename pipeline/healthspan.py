#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Peta jangka panjang / Healthspan (M9, Gelombang E Blueprint v2.0).

Dua peta "tebing" dari history.db — titik di mana angka esok
berubah paling tajam antar kelompok:

1. Peta tebing tidur: malam dikelompokkan menurut lama tidur
   (<4, 4-5, 5-6, 6-7, >=7 jam). Untuk tiap kelompok dihitung
   nilai tengah daya pulih (HRV) malam berikutnya dan nilai
   tengah detak jantung istirahat esok hari. Tiap kelompok
   berlabel keyakinan Confidence Guardrail dari jumlah malam
   berpasangannya (n < 4 data belum cukup; 4-7 indikasi awal;
   >= 8 pola).

2. Peta tebing beban mingguan: beban harian memakai beban
   linear proyek dari strain_recovery.daily_loads — dinyatakan
   eksplisit sebagai proksi, BUKAN TRIMP Banister. Minggu
   kalender (Senin-Minggu) dijumlahkan, dikelompokkan ke
   kuartil beban, dan untuk tiap kuartil dihitung nilai tengah
   HRV minggu berikutnya (nilai per minggu = nilai tengah HRV
   malam hari-hari minggu berikutnya).

Ambang tebing terdeteksi = pasangan kelompok bersebelahan
dengan selisih nilai tengah HRV terbesar, hanya di antara
kelompok yang labelnya minimal indikasi awal. Bila tidak ada
pasangan yang memenuhi, ambang = null beralasan (jujur).

Perbandingan tahun-ke-tahun: belum bisa — data baru mulai
1 Okt 2026. Ringkasan bulanan TIDAK dihitung ulang di sini;
dirujuk dari blok monthlyAggregates snapshot bila diberikan.
"""
import statistics
from datetime import date, timedelta

METODE_BEBAN = "beban linear proyek (proksi, bukan TRIMP)"

BIN_TIDUR = [
    ("<4", "<4 jam", 0.0, 4.0),
    ("4-5", "4–5 jam", 4.0, 5.0),
    ("5-6", "5–6 jam", 5.0, 6.0),
    ("6-7", "6–7 jam", 6.0, 7.0),
    (">=7", "≥7 jam", 7.0, None),
]


def label_keyakinan(n):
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
PERINGKAT_LABEL = {"data_belum_cukup": 0, "indikasi_awal": 1,
                   "pola": 2}


def _median(vals):
    vals = [v for v in vals if v is not None]
    return round(statistics.median(vals), 2) if vals else None


def _daily(conn, target_iso):
    try:
        cur = conn.execute(
            "SELECT date, sleep_seconds, hrv_last_night, resting_hr"
            " FROM daily WHERE date <= ? ORDER BY date",
            (target_iso,))
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    except Exception:
        return []


def _bin_tidur(jam):
    for kunci, label, lo, hi in BIN_TIDUR:
        if jam >= lo and (hi is None or jam < hi):
            return kunci
    return None


def _peta_tidur(rows):
    by_date = {r["date"]: r for r in rows}
    kumpul = {k: {"hrvBerikut": [], "rhrEsok": []}
              for k, _l, _lo, _hi in BIN_TIDUR}
    for r in rows:
        if r.get("sleep_seconds") is None:
            continue
        jam = r["sleep_seconds"] / 3600.0
        kunci = _bin_tidur(jam)
        besok = (date.fromisoformat(r["date"])
                 + timedelta(days=1)).isoformat()
        rb = by_date.get(besok)
        if rb is None:
            continue
        if rb.get("hrv_last_night") is not None:
            kumpul[kunci]["hrvBerikut"].append(
                float(rb["hrv_last_night"]))
        if rb.get("resting_hr") is not None:
            kumpul[kunci]["rhrEsok"].append(float(rb["resting_hr"]))
    bins = []
    for kunci, label, _lo, _hi in BIN_TIDUR:
        hrv = kumpul[kunci]["hrvBerikut"]
        rhr = kumpul[kunci]["rhrEsok"]
        lk = label_keyakinan(len(hrv))
        bins.append({
            "bin": kunci, "label": label,
            "n": len(hrv), "nRhrEsok": len(rhr),
            "medianHrvMalamBerikutnya": _median(hrv),
            "medianRhrEsok": _median(rhr),
            "labelKeyakinan": lk,
            "labelKeyakinanTeks": LABEL_KEYAKINAN_TEKS[lk]})
    return bins


def _ambang_tebing(bins, kunci_median):
    """Pasangan bin bersebelahan (keduanya minimal indikasi
    awal) dengan selisih median terbesar. None + alasan bila
    tidak ada pasangan yang memenuhi."""
    terbaik = None
    selisih_terbaik = None
    for a, b in zip(bins, bins[1:]):
        if PERINGKAT_LABEL[a["labelKeyakinan"]] < 1 \
                or PERINGKAT_LABEL[b["labelKeyakinan"]] < 1:
            continue
        ma, mb = a.get(kunci_median), b.get(kunci_median)
        if ma is None or mb is None:
            continue
        selisih = round(abs(mb - ma), 2)
        if selisih_terbaik is None or selisih > selisih_terbaik:
            selisih_terbaik = selisih
            terbaik = {
                "antaraBin": [a["bin"], b["bin"]],
                "labelBin": [a["label"], b["label"]],
                "selisihMedianHrvMs": selisih,
                "medianDari": ma, "medianKe": mb,
                "arah": ("naik" if mb > ma else
                         "turun" if mb < ma else "datar"),
                "labelKeyakinan": (
                    a["labelKeyakinan"]
                    if PERINGKAT_LABEL[a["labelKeyakinan"]]
                    <= PERINGKAT_LABEL[b["labelKeyakinan"]]
                    else b["labelKeyakinan"])}
    return terbaik


def _peta_beban(conn, cfg, rows, target_iso):
    kosong = {"metode": METODE_BEBAN, "bins": [],
              "ambang": None,
              "alasanAmbang": "Beban mingguan belum bisa dihitung."}
    if not rows:
        kosong["alasanAmbang"] = "Belum ada data harian."
        return kosong
    try:
        import strain_recovery as _sr
        pribadi = (cfg or {}).get("pribadi") or {}
        hr_maks = pribadi.get("hrMaks") or 195
        hr_out = pribadi.get("hrOutlierBatas") or 200
        awal = date.fromisoformat(rows[0]["date"])
        akhir = date.fromisoformat(target_iso)
        loads, dilewati = _sr.daily_loads(conn, awal, akhir,
                                          hr_maks, hr_out)
    except Exception as e:
        kosong["alasanAmbang"] = f"Beban mingguan gagal dihitung: {e}"
        return kosong
    hrv_by_date = {r["date"]: r.get("hrv_last_night") for r in rows}
    # Minggu kalender Senin-Minggu; hanya minggu PENUH di dalam
    # rentang data yang dinilai, dan hanya bila minggu berikutnya
    # punya minimal 4 malam HRV.
    senin_awal = awal - timedelta(days=awal.weekday())
    minggu = []
    senin = senin_awal
    while senin <= akhir:
        hari = [(senin + timedelta(days=i)).isoformat()
                for i in range(7)]
        if hari[0] < rows[0]["date"] or hari[-1] > target_iso:
            senin += timedelta(days=7)
            continue
        beban = sum(loads.get(h, 0.0) for h in hari)
        hrv_berikut = []
        for i in range(7, 14):
            v = hrv_by_date.get(
                (senin + timedelta(days=i)).isoformat())
            if v is not None:
                hrv_berikut.append(float(v))
        if len(hrv_berikut) >= 4:
            minggu.append({
                "senin": senin.isoformat(),
                "beban": round(beban, 1),
                "medianHrvBerikut": round(
                    statistics.median(hrv_berikut), 2),
                "nHrvBerikut": len(hrv_berikut)})
        senin += timedelta(days=7)
    if len(minggu) < 4:
        return {"metode": METODE_BEBAN, "bins": [],
                "nMingguDinilai": len(minggu),
                "ambang": None,
                "alasanAmbang": (
                    f"Baru {len(minggu)} minggu penuh berpasangan "
                    f"yang bisa dinilai (perlu minimal 4 untuk "
                    f"membentuk kuartil), jadi peta tebing beban "
                    f"belum diterbitkan.")}
    beban_sorted = sorted(m["beban"] for m in minggu)
    try:
        q1, q2, q3 = statistics.quantiles(beban_sorted, n=4,
                                          method="inclusive")
    except statistics.StatisticsError:
        q1 = q2 = q3 = beban_sorted[len(beban_sorted) // 2]

    def kuartil(b):
        if b <= q1:
            return "Q1"
        if b <= q2:
            return "Q2"
        if b <= q3:
            return "Q3"
        return "Q4"

    kumpul = {q: [] for q in ("Q1", "Q2", "Q3", "Q4")}
    for m in minggu:
        kumpul[kuartil(m["beban"])].append(m)
    label_q = {"Q1": "beban mingguan paling ringan (seperempat "
                     "bawah)",
               "Q2": "beban mingguan ringan-sedang",
               "Q3": "beban mingguan sedang-berat",
               "Q4": "beban mingguan paling berat (seperempat atas)"}
    bins = []
    for q in ("Q1", "Q2", "Q3", "Q4"):
        ms = kumpul[q]
        lk = label_keyakinan(len(ms))
        bins.append({
            "bin": q, "label": label_q[q], "n": len(ms),
            "rentangBeban": (
                [min(m["beban"] for m in ms),
                 max(m["beban"] for m in ms)] if ms else None),
            "medianHrvMingguBerikutnya": _median(
                [m["medianHrvBerikut"] for m in ms]),
            "labelKeyakinan": lk,
            "labelKeyakinanTeks": LABEL_KEYAKINAN_TEKS[lk]})
    ambang = _ambang_tebing(bins, "medianHrvMingguBerikutnya")
    return {"metode": METODE_BEBAN,
            "satuanBeban": "satuan beban linear proyek per minggu",
            "batasKuartil": [round(q1, 1), round(q2, 1),
                             round(q3, 1)],
            "nMingguDinilai": len(minggu),
            "minggu": minggu,
            "bins": bins,
            "ambang": ambang,
            "alasanAmbang": (
                None if ambang else
                "Tidak ada pasangan kuartil bersebelahan yang "
                "kedua kelompoknya mencapai label minimal "
                "indikasi awal (n >= 4 minggu), jadi ambang "
                "tebing beban belum dinyatakan.")}


def _ringkasan_bulanan(snap):
    ma = (snap or {}).get("monthlyAggregates")
    if not ma:
        return None, ("Blok ringkasan bulanan tidak diberikan "
                      "pada snapshot ini; modul ini tidak "
                      "menghitung ulang agregat bulanan.")
    bulan = []
    for b in ma:
        if not isinstance(b, dict):
            continue
        bulan.append({
            "bulan": b.get("month"),
            "hrvMedian": b.get("hrvMedian"),
            "rhrMedian": b.get("rhrMedian"),
            "tidurMedianJam": b.get("sleepMedian"),
            "stresMedian": b.get("stressMedian"),
            "langkahMedian": b.get("stepsMedian"),
            "hariBerlaku": b.get("daysValid")})
    return {"sumber": "blok monthlyAggregates snapshot (nilai "
                      "tengah bulanan resmi proyek)",
            "bulan": bulan}, None


def compute_block(conn, cfg, target_iso, snap=None):
    """Blok `healthspan` (M9) untuk tanggal target ISO."""
    cfg = cfg or {}
    rows = _daily(conn, target_iso)
    bins_tidur = _peta_tidur(rows)
    ambang_tidur = _ambang_tebing(bins_tidur,
                                  "medianHrvMalamBerikutnya")
    peta_beban = _peta_beban(conn, cfg, rows, target_iso)
    ringkasan, alasan_ringkasan = _ringkasan_bulanan(snap)
    return {
        "versi": 1,
        "tanggal": target_iso,
        "judul": "Peta jangka panjang",
        "petaTebingTidur": {
            "bins": bins_tidur,
            "ambangTebing": ambang_tidur,
            "alasanAmbang": (
                None if ambang_tidur else
                "Tidak ada pasangan kelompok tidur bersebelahan "
                "yang kedua kelompoknya mencapai label minimal "
                "indikasi awal (n >= 4 malam berpasangan), jadi "
                "ambang tebing tidur belum dinyatakan."),
            "catatanBin": ("n = jumlah malam dalam kelompok yang "
                           "punya catatan esok harinya; nilai "
                           "tengah daya pulih memakai HRV malam "
                           "berikutnya, detak istirahat memakai "
                           "nilai esok hari.")},
        "petaTebingBeban": peta_beban,
        "tahunKeTahun": {
            "status": "belum bisa",
            "alasan": "data baru sejak 1 Okt 2026; perbandingan "
                      "tahun-ke-tahun pertama mungkin pada "
                      "Okt 2027"},
        "ringkasanBulanan": ringkasan,
        "alasanRingkasanBulanan": alasan_ringkasan,
        "catatan": ("Peta tebing membaca pola dari datamu sendiri, "
                    "bukan sebab-akibat: kelompok dengan contoh "
                    "sedikit berlabel 'data belum cukup' dan tidak "
                    "dipakai menyatakan ambang. Beban mingguan "
                    "memakai " + METODE_BEBAN + "."),
    }
