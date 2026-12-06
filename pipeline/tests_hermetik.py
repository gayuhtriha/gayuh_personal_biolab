#!/usr/bin/env python3
"""Facade tipis modul tests_hermetik (penguraian batas baris R-DEV-02, WP-5).

Isi modul ini tersebar pada berkas-berkas bagian tests_hermetik_bagian_NN.py
dan dimuat berurutan ke dalam ruang nama modul ini, sehingga seluruh
nama publik dan perilaku modul sama persis seperti sebelum
penguraian. Dokstring asli modul dipasang kembali dari bagian
pertama sesudah pemuatan.
"""
import ast as _wp5_ast
from pathlib import Path as _wp5_Path

_wp5_bagian = ['tests_hermetik_bagian_01.py', 'tests_hermetik_bagian_02.py', 'tests_hermetik_bagian_03.py', 'tests_hermetik_bagian_04.py', 'tests_hermetik_bagian_05.py', 'tests_hermetik_bagian_06.py', 'tests_hermetik_bagian_07.py', 'tests_hermetik_bagian_08.py', 'tests_hermetik_bagian_09.py', 'tests_hermetik_bagian_10.py', 'tests_hermetik_bagian_11.py']
_wp5_sini = _wp5_Path(__file__).resolve().parent
for _wp5_nama in _wp5_bagian:
    _wp5_berkas = _wp5_sini / _wp5_nama
    _wp5_teks = _wp5_berkas.read_text(encoding="utf-8")
    exec(compile(_wp5_teks, str(_wp5_berkas), "exec"), globals())
    if _wp5_nama == _wp5_bagian[0]:
        _wp5_modul = _wp5_ast.parse(_wp5_teks)
        __doc__ = (_wp5_modul.body[0].value.value
                   if _wp5_modul.body
                   and isinstance(_wp5_modul.body[0], _wp5_ast.Expr)
                   and isinstance(_wp5_modul.body[0].value,
                                  _wp5_ast.Constant)
                   and isinstance(_wp5_modul.body[0].value.value, str)
                   else None)
del _wp5_ast, _wp5_Path, _wp5_bagian, _wp5_sini
del _wp5_nama, _wp5_berkas, _wp5_teks, _wp5_modul
