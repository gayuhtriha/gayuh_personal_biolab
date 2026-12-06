#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Blok snapshot `kerataanMinggu` — SI-27 Kerataan minggu latihan
(monotony versi pribadi) (keputusan user 2026-12-03 11:49 WIB;
D142-G; pemilik System R&D).

RUMUSAN YANG DILAKSANAKAN (registri SI-27, riset menyeluruh
2026-12-03 butir 2D): monotony Foster = rata-rata beban harian
7 hari terakhir / simpangan bakunya, dari TRIMP harian
beban_trimp (satu-satunya sumber TRIMP, SI-22). Angka ini
memberi nama pola "seminggu latihan datar tanpa hari ringan".

TAFSIR HANYA PRIBADI (syarat keras registri): nilai ditafsirkan
HANYA terhadap riwayat user sendiri — persentil nilai minggu
ini di antara nilai-nilai minggu sebelumnya milik user yang
sama. Ambang klasik literatur untuk monotony dan strain
DILARANG tampil di blok maupun label: angka-angka itu berasal
dari satuan beban olahraga tim/perenang (sRPE) dan tidak dapat
dipindah ke satuan TRIMP user. Blok ini juga tidak memuat
angka strain turunan apa pun.

KEJUJURAN DATA: SD jendela 0 (beban sama setiap hari, termasuk
semua nol) -> monotony tak terdefinisi -> statusData
"belum cukup" + alasan, tanpa angka tebakan. Persentil
pribadi butuh >= 8 jendela minggu sebelumnya; belum cukup ->
persentil None dengan catatan, nilai monotony-nya sendiri
tetap terbit karena terukur. Deterministik; murni baca.
"""
import statistics
from datetime import date, timedelta

import beban_trimp

JENDELA_HARI = 7
MIN_MINGGU_RIWAYAT = 8


def _monotony(vals):
    """mean/SD sampel (ddof=1); None bila SD tak terdefinisi
    atau 0."""
    if len(vals) < 2:
        return None
    sd = statistics.stdev(vals)
    if sd == 0:
        return None
    return statistics.mean(vals) / sd


def compute_block(conn, cfg, target_iso):
    """Blok snapshot `kerataanMinggu` untuk tanggal target ISO."""
    target = date.fromisoformat(target_iso)
    seri = beban_trimp.daily_trimp(conn, cfg)
    blok = {
        "versi": 1,
        "target": target_iso,
        "statusData": "belum cukup",
        "alasan": None,
        "jendela": {
            "mulai": (target - timedelta(days=JENDELA_HARI - 1)
                      ).isoformat(),
            "selesai": target_iso, "hari": JENDELA_HARI},
        "rataRataTrimpHarian": None,
        "sdTrimpHarian": None,
        "kerataan": None,
        "persentilPribadi": None,
        "nMingguRiwayat": 0,
        "label": None,
        "catatan": ("Kerataan dibaca hanya terhadap riwayatmu "
                    "sendiri: tidak ada ambang umum yang "
                    "ditempelkan ke angka ini, karena ambang "
                    "dari literatur olahraga tim tidak berlaku "
                    "untuk satuan bebanmu."),
        "metode": ("Kerataan = rata-rata TRIMP harian 7 hari "
                   "terakhir / simpangan baku sampelnya "
                   "(monotony Foster), dari seri TRIMP harian "
                   "beban_trimp. Persentil pribadi = kedudukan "
                   "nilai minggu ini di antara nilai jendela 7 "
                   "hari semua tanggal sebelumnya milik user "
                   "yang sama."),
    }
    tanggal = sorted(seri)
    if target_iso not in seri:
        blok["alasan"] = "tanggal target tidak ada di seri beban"
        return blok
    idx = tanggal.index(target_iso)
    if idx < JENDELA_HARI - 1:
        blok["alasan"] = ("riwayat beban belum mencapai 7 hari "
                          "pada tanggal target")
        return blok
    jendela_vals = [seri[tanggal[idx - JENDELA_HARI + 1 + i]]
                    for i in range(JENDELA_HARI)]
    mono = _monotony(jendela_vals)
    if mono is None:
        blok["alasan"] = ("beban 7 hari terakhir sama setiap "
                          "hari (simpangan baku 0) — kerataan "
                          "tidak terdefinisi")
        return blok
    riwayat = []
    for j in range(JENDELA_HARI - 1, idx):
        vals_j = [seri[tanggal[j - JENDELA_HARI + 1 + i]]
                  for i in range(JENDELA_HARI)]
        m_j = _monotony(vals_j)
        if m_j is not None:
            riwayat.append(m_j)
    blok["nMingguRiwayat"] = len(riwayat)
    persentil = None
    if len(riwayat) >= MIN_MINGGU_RIWAYAT:
        bawah = sum(1 for v in riwayat if v <= mono)
        persentil = round(bawah / len(riwayat) * 100.0, 1)
    blok.update({
        "statusData": "cukup",
        "rataRataTrimpHarian": round(statistics.mean(jendela_vals), 1),
        "sdTrimpHarian": round(statistics.stdev(jendela_vals), 1),
        "kerataan": round(mono, 2),
        "persentilPribadi": persentil,
    })
    if persentil is None:
        blok["label"] = (
            f"Kerataan beban minggu ini {mono:.2f} — riwayat "
            f"minggumu sendiri baru {len(riwayat)} minggu, belum "
            f"cukup untuk dibandingkan (butuh "
            f">= {MIN_MINGGU_RIWAYAT}).")
    elif persentil >= 75:
        blok["label"] = (
            f"Minggu ini termasuk yang paling rata dibanding "
            f"minggumu sendiri (di atas {persentil:.0f}% minggu "
            f"sebelumnya) — beban harianmu jarang berganti "
            f"antara berat dan ringan.")
    elif persentil <= 25:
        blok["label"] = (
            f"Minggu ini termasuk yang paling bervariasi "
            f"dibanding minggumu sendiri (di bawah "
            f"{100 - persentil:.0f}% minggu sebelumnya) — ada "
            f"hari berat dan hari ringan yang jelas berbeda.")
    else:
        blok["label"] = (
            f"Kerataan minggu ini di tengah kebiasaanmu sendiri "
            f"(persentil {persentil:.0f} dari minggumu "
            f"sebelumnya).")
    return blok
