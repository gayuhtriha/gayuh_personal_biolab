#!/usr/bin/env python3
"""Facade tipis modul tests_report (penguraian batas baris R-DEV-02, D181-G).

Isi modul ini tersebar pada berkas-berkas bagian tests_report_bagian_NN.py
dan dimuat berurutan ke dalam ruang nama modul ini, sehingga seluruh
nama publik dan perilaku modul sama persis seperti sebelum
penguraian. Dokstring asli modul dipasang kembali dari bagian
pertama sesudah pemuatan. Penguraian ini murni mekanis (teks kata
per kata, irisan pada batas pernyataan tingkat atas) — tidak ada
isi, asersi, atau ambang tes yang berubah; dilakukan pada ronde
penutupan D181-G karena perbaikan R03 (pemilih angka penanda
dinamis) membuat berkas asal melewati batas 600 baris R-DEV-02.
"""
import ast as _d181_ast
from pathlib import Path as _d181_Path

_d181_bagian = ['tests_report_bagian_01.py', 'tests_report_bagian_02.py']
_d181_sini = _d181_Path(__file__).resolve().parent
for _d181_nama in _d181_bagian:
    _d181_berkas = _d181_sini / _d181_nama
    _d181_teks = _d181_berkas.read_text(encoding="utf-8")
    exec(compile(_d181_teks, str(_d181_berkas), "exec"), globals())
    if _d181_nama == _d181_bagian[0]:
        _d181_modul = _d181_ast.parse(_d181_teks)
        __doc__ = (_d181_modul.body[0].value.value
                   if _d181_modul.body
                   and isinstance(_d181_modul.body[0], _d181_ast.Expr)
                   and isinstance(_d181_modul.body[0].value,
                                  _d181_ast.Constant)
                   and isinstance(_d181_modul.body[0].value.value, str)
                   else None)
del _d181_ast, _d181_Path, _d181_bagian, _d181_sini
del _d181_nama, _d181_berkas, _d181_teks, _d181_modul
