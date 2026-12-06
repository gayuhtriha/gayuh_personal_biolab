#!/usr/bin/env python3
"""Facade tipis modul report_engine (penguraian batas baris R-DEV-02, WP-5).

Isi modul ini tersebar pada berkas-berkas bagian report_engine_bagian_NN.py
dan dimuat berurutan ke dalam ruang nama modul ini, sehingga seluruh
nama publik dan perilaku modul sama persis seperti sebelum
penguraian. Dokstring asli modul dipasang kembali dari bagian
pertama sesudah pemuatan.
"""
import ast as _wp5_ast
from pathlib import Path as _wp5_Path

_wp5_bagian = ['report_engine_bagian_01.py', 'report_engine_bagian_02.py', 'report_engine_bagian_03.py', 'report_engine_bagian_04.py', 'report_engine_bagian_05.py', 'report_engine_bagian_06.py', 'report_engine_bagian_07.py', 'report_engine_bagian_08.py', 'report_engine_bagian_09.py', 'report_engine_bagian_10.py', 'report_engine_bagian_11.py']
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

# D183-G: titik masuk CLI dipindah ke sini dari bagian_07 agar
# main() hanya berjalan SESUDAH seluruh bagian (01-10) dimuat.
if __name__ == "__main__":
    main()
