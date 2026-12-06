#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pembantu gambar vektor kecil mesin laporan (D185-G Bagian 2a).

Modul mandiri (tidak dimuat facade report_engine.py): diimpor
malas dari report_engine_bagian_09.py. Berisi bentuk vektor yang
wajib digambar sebagai jalur kanvas, BUKAN karakter teks Unicode
— glif ◆ (U+25C6) terbukti TIDAK ADA di Liberation Sans (cmap
font + render PDF sync #82 menampilkan kotak kosong pada
legenda grafik ritme tidur), sementara panah → dan ≥ ada.
"""


def belah_ketupat(c, xm, ym, r, warna):
    """Belah ketupat terisi pada kanvas reportlab `c`, pusat
    (xm, ym), setengah diagonal `r` (satuan kanvas), warna
    `warna` (objek warna reportlab)."""
    c.setFillColor(warna)
    c.setStrokeColor(warna)
    p = c.beginPath()
    p.moveTo(xm, ym + r)
    p.lineTo(xm + r, ym)
    p.lineTo(xm, ym - r)
    p.lineTo(xm - r, ym)
    p.close()
    c.drawPath(p, stroke=0, fill=1)
