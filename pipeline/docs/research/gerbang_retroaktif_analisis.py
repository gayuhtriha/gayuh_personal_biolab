#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Uji Gerbang Retroaktif — Adopsi ruptures + pingouin (D108-G).

Menjalankan gerbang statistik baru (periksa_pola.py: selang
kepercayaan 95% tidak menyentuh 0 + lolos koreksi FDR dalam
keluarga uji) atas SEMUA pola yang saat ini berstatus terbit:
- 10 pola penghubung kejadian (keluarga 17 pola; hidup di
  snapshot blok penghubungKejadian), dan
- 12 pola Laporan Wawasan Pertama (keluarga 30 uji statistik;
  hanya hidup di dokumen riset itu).

Satu lintasan read-only atas history.db salinan (data 63 hari,
1 Okt–2 Des 2026). Keluaran: gerbang_retroaktif_hasil.json di
folder yang sama. Semua angka dihitung kode (pingouin 0.7.0 di
venv statistik); tidak ada angka perkiraan model.
"""
import json
import sqlite3
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(BASE))

import periksa_pola as pp  # noqa: E402

DB = BASE / "history.db"
OUT = Path(__file__).resolve().parent / "gerbang_retroaktif_hasil.json"


def main():
    conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    try:
        g_pk = pp.gerbang_penghubung(conn)
        g_w = pp.gerbang_wawasan(conn)
    finally:
        conn.close()
    hasil = {
        "meta": {
            "keputusan": "D108-G",
            "data": "history.db salinan, 63 hari (2026-10-01..2026-12-02)",
            "aturanGerbang": pp.ATURAN_TEKS,
            "keluargaFdr": {
                "penghubungKejadian": ("17 pola yang diuji "
                                       "penghubung_kejadian.hitung_semua"),
                "wawasanPertama": ("30 uji statistik skrip "
                                   "wawasan_pertama_analisis.py "
                                   "(15 hubungan baru + 7 tren waktu "
                                   "+ 8 uji kelompok)"),
            },
        },
        "penghubungKejadian": g_pk,
        "wawasanPertama": g_w,
    }
    OUT.write_text(json.dumps(hasil, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    for nama, g in (("penghubungKejadian", g_pk),
                    ("wawasanPertama", g_w)):
        terbit = [p for p in g["pola"] if p["statusLama"] == "TERBIT"]
        lolos = [p for p in terbit if p["lolosGerbang"]]
        print(f"{nama}: terbit {len(terbit)}, lolos gerbang "
              f"{len(lolos)}, gugur {g['polaTerbitGugurGerbang']}")
    print(f"tertulis: {OUT}")


if __name__ == "__main__":
    main()
