#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Peta Panas Ritme Hari — detak jantung per jam (D189-G Bagian 3a).

Maksud awam: modul ini adalah SATU-SATUNYA tempat yang menghitung
peta panas detak jantung per jam untuk proyek ini. Ia membaca
tabel `hr_series` (rekaman detak jantung tiap beberapa menit) di
berkas pendamping `series.db`, lalu mengelompokkan setiap titik
rekaman menurut hari dalam sepekan (Senin sampai Minggu) dan jam
dalam sehari (00 sampai 23). Untuk tiap kotak hari+jam dihitung
nilai tengah (median) detak dalam bpm (denyut per menit) dan
jumlah titik rekaman di kotak itu.

Hasilnya dipakai bersama oleh dua tempat, supaya angkanya tidak
pernah berbeda sumber:
  1. heatmap "Peta panas ritme hari" di PDF Laporan Sebulan
     (report_engine memanggil modul ini, bukan menghitung ulang);
  2. blok snapshot `petaPanasDetakJam` yang dirender kartu
     "Peta Panas Ritme Hari" di halaman pertama aplikasi.

Dua lensa (sudut pandang jendela data) dihitung sekaligus:
  - lensa30Hari: 30 hari lengkap terakhir. Hari lengkap terakhir
    adalah tanggal data terakhir di series.db DIKURANGI satu
    hari (kaidah batas data proyek: hari berjalan yang datanya
    belum lengkap tidak pernah dipakai). Jendela persisnya
    diterbitkan sebagai `jendelaDari`/`jendelaSampai` di blok.
  - lensaSeluruhRiwayat: seluruh rekaman jam yang ada.

Koneksi basis data BACA-SAJA resmi: sqlite URI `mode=ro`. Modul
ini tidak menulis apa pun — tidak ke basis data, tidak ke berkas.

Ambang skala warna resmi: [40, 75, 110] bpm (biru muda pada 40
atau di bawahnya, biru di sekitar 75, merah pada 110 atau di
atasnya) — skala yang sama dipakai PDF dan kartu aplikasi.

Cara panggil mandiri (mencetak ringkasan + blok JSON):
  python3 peta_panas_detak.py [--series series.db]
"""
import sqlite3
import statistics
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ZONA = ZoneInfo("Asia/Jakarta")
HARI_LABEL = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat",
              "Sabtu", "Minggu"]
AMBANG_SKALA_BPM = [40, 75, 110]
JENDELA_30_HARI = 30


def buka_series_baca_saja(jalur_series):
    """Buka series.db lewat koneksi baca-saja resmi (mode=ro)."""
    jalur = Path(jalur_series)
    return sqlite3.connect(f"file:{jalur}?mode=ro", uri=True)


def _kumpulkan(con, awal_iso=None, akhir_iso=None):
    """Kumpulkan titik hr_series menjadi {(hari, jam): [bpm]}.

    Hari (Senin=0 .. Minggu=6) dan jam (0..23) diturunkan dari
    epoch_ms dalam zona Asia/Jakarta. Kolom `date` di hr_series
    terverifikasi selalu sama dengan tanggal Asia/Jakarta dari
    epoch_ms-nya (34.924/34.924 baris pada data nyata 2026-12-06),
    jadi penyaringan jendela memakai kolom `date` dan
    pengelompokan memakai waktu lokal dari epoch_ms — keduanya
    konsisten. Mengembalikan (sel, total_titik)."""
    sql = "SELECT date, epoch_ms, bpm FROM hr_series"
    params = []
    if awal_iso is not None and akhir_iso is not None:
        sql += " WHERE date BETWEEN ? AND ?"
        params = [awal_iso, akhir_iso]
    elif akhir_iso is not None:
        sql += " WHERE date <= ?"
        params = [akhir_iso]
    sel = {}
    total = 0
    for _tgl, ms, bpm in con.execute(sql, params):
        dt = datetime.fromtimestamp(ms / 1000, ZONA)
        sel.setdefault((dt.weekday(), dt.hour), []).append(float(bpm))
        total += 1
    return sel, total


def _lensa_dari_sel(sel, total):
    """Matriks 7x24 + ringkasan dari peta sel terkumpul."""
    median_bpm = []
    jumlah_sampel = []
    slot_tenang = None
    slot_aktif = None
    for wd in range(7):
        baris_median = []
        baris_jumlah = []
        for jam in range(24):
            nilai = sel.get((wd, jam), [])
            baris_jumlah.append(len(nilai))
            if nilai:
                tengah = round(float(statistics.median(nilai)), 1)
                baris_median.append(tengah)
                calon = {"hari": HARI_LABEL[wd], "jam": jam,
                         "medianBpm": tengah}
                # Seri (seri) pada nilai yang sama: slot yang lebih
                # dulu dalam urutan Senin..Minggu, jam 00..23 yang
                # dipertahankan — deterministik.
                if slot_tenang is None \
                        or tengah < slot_tenang["medianBpm"]:
                    slot_tenang = calon
                if slot_aktif is None \
                        or tengah > slot_aktif["medianBpm"]:
                    slot_aktif = calon
            else:
                baris_median.append(None)
        median_bpm.append(baris_median)
        jumlah_sampel.append(baris_jumlah)
    return {
        "medianBpm": median_bpm,
        "jumlahSampel": jumlah_sampel,
        "ringkasan": {
            "totalTitik": total,
            "slotTenang": slot_tenang,
            "slotAktif": slot_aktif,
        },
    }


def hitung_lensa(con, awal_iso=None, akhir_iso=None):
    """Satu lensa dari koneksi yang sudah terbuka (baca-saja)."""
    sel, total = _kumpulkan(con, awal_iso, akhir_iso)
    return _lensa_dari_sel(sel, total)


def matriks_dari_koneksi(con, tanggal_data):
    """Untuk PDF Laporan Sebulan: (matriks median 7x24, total
    titik) atas seluruh riwayat sampai `tanggal_data` (batas data
    laporan). Memakai inti hitung yang sama persis dengan blok
    snapshot — tidak ada hitung duplikat di report_engine."""
    lensa = hitung_lensa(con, akhir_iso=tanggal_data.isoformat())
    return lensa["medianBpm"], lensa["ringkasan"]["totalTitik"]


def bangun_blok(jalur_series):
    """Bangun blok snapshot `petaPanasDetakJam` dari series.db.

    Bentuk blok (persis; konsisten camelCase snapshot):
      {
        "lensa30Hari": {
          "jendelaDari": "YYYY-MM-DD" | None,
          "jendelaSampai": "YYYY-MM-DD" | None,
          "medianBpm": [[num|None x24] x7],
          "jumlahSampel": [[int x24] x7],
          "ringkasan": {"totalTitik": int,
                        "slotTenang": {"hari": str, "jam": int,
                                       "medianBpm": num} | None,
                        "slotAktif": {...} | None}
        },
        "lensaSeluruhRiwayat": { sama, tanpa jendela },
        "ambangSkalaBpm": [40, 75, 110]
      }
    `jendelaDari`/`jendelaSampai` adalah tambahan kecil yang
    didokumentasikan (D189-G): kartu aplikasi membutuhkannya
    untuk memberi label jendela secara jujur. Lensa seluruh
    riwayat tidak membawa jendela karena jendelanya adalah
    seluruh rekaman yang ada."""
    con = buka_series_baca_saja(jalur_series)
    try:
        baris = con.execute(
            "SELECT MAX(date) FROM hr_series").fetchone()
        tanggal_terakhir = baris[0] if baris else None
        if not tanggal_terakhir:
            kosong = _lensa_dari_sel({}, 0)
            return {
                "lensa30Hari": {
                    "jendelaDari": None, "jendelaSampai": None,
                    **kosong},
                "lensaSeluruhRiwayat": _lensa_dari_sel({}, 0),
                "ambangSkalaBpm": list(AMBANG_SKALA_BPM),
            }
        # Kaidah batas data proyek: hari lengkap terakhir =
        # tanggal data terakhir - 1 hari (hari berjalan parsial
        # tidak dipakai).
        batas = date.fromisoformat(tanggal_terakhir) \
            - timedelta(days=1)
        awal30 = batas - timedelta(days=JENDELA_30_HARI - 1)
        lensa30 = hitung_lensa(con, awal30.isoformat(),
                               batas.isoformat())
        lensa30 = {
            "jendelaDari": awal30.isoformat(),
            "jendelaSampai": batas.isoformat(),
            **lensa30,
        }
        seluruh = hitung_lensa(con)
        return {
            "lensa30Hari": lensa30,
            "lensaSeluruhRiwayat": seluruh,
            "ambangSkalaBpm": list(AMBANG_SKALA_BPM),
        }
    finally:
        con.close()


def warna_panas(bpm):
    """Warna skala resmi sebagai (r, g, b) 0-255: biru muda
    (219,234,254) pada <= 40 bpm -> biru (37,99,235) di 75 bpm
    -> merah (220,38,38) pada >= 110 bpm; None = tanpa rekaman
    (pemanggil memakai abu terang). Interpolasi linear memakai
    ambang resmi AMBANG_SKALA_BPM."""
    if bpm is None:
        return None
    lo, tengah, hi = AMBANG_SKALA_BPM
    v = float(bpm)

    def campur(a, b, k):
        return tuple(round(a[i] + (b[i] - a[i]) * k)
                     for i in range(3))

    muda, biru, merah = (219, 234, 254), (37, 99, 235), (220, 38, 38)
    if v <= tengah:
        k = min(max((v - lo) / (tengah - lo), 0.0), 1.0)
        return campur(muda, biru, k)
    k = min(max((v - tengah) / (hi - tengah), 0.0), 1.0)
    return campur(biru, merah, k)


def _ringkasan_teks(nama, lensa):
    r = lensa["ringkasan"]
    t, a = r["slotTenang"], r["slotAktif"]
    teks_t = (f"{t['hari']} jam {t['jam']:02d} "
              f"({t['medianBpm']} bpm)") if t else "-"
    teks_a = (f"{a['hari']} jam {a['jam']:02d} "
              f"({a['medianBpm']} bpm)") if a else "-"
    return (f"{nama}: {r['totalTitik']} titik; paling tenang "
            f"{teks_t}; paling aktif {teks_a}")


def main(argv=None):
    import argparse
    import json
    ap = argparse.ArgumentParser(
        description="Peta panas detak per jam dari series.db "
                    "(baca-saja).")
    ap.add_argument("--series", default=str(
        Path(__file__).resolve().parent / "series.db"),
        help="jalur series.db (bawaan: di folder skrip ini)")
    args = ap.parse_args(argv)
    blok = bangun_blok(args.series)
    print(_ringkasan_teks("30 hari", blok["lensa30Hari"]))
    print(_ringkasan_teks("seluruh riwayat",
                          blok["lensaSeluruhRiwayat"]))
    print(json.dumps(blok, ensure_ascii=False))
    return blok


if __name__ == "__main__":
    main()
