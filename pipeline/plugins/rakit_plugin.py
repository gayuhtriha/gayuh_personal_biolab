#!/usr/bin/env python3
"""Perakitan blok plugin ke snapshot — jalur resmi WP-7.

Dipakai build_snapshot.py (fase perakitan) dan rumah uji
kandidat. Prinsip isolasi kegagalan: pengecualian di dalam
compute satu plugin TIDAK menggagalkan perakitan — bloknya
diganti blok status jujur berlabel modulnya (bentuk gerbang
R-DEV-05: status kalibrasi_data + data null + catatan galat),
dan plugin lain tetap terbit.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def blok_galat(plugin, galat):
    """Blok status jujur untuk plugin yang compute-nya gagal."""
    syarat = 1
    try:
        req = plugin.min_data_requirements or {}
        for v in req.values():
            if isinstance(v, int):
                syarat = v
                break
    except Exception:
        pass
    return {"status": "kalibrasi_data", "terkumpul": 0,
            "syaratMinimum": syarat, "data": None,
            "moduleId": getattr(plugin, "module_id", "?"),
            "catatanGalat": (f"Plugin {getattr(plugin, 'module_id', '?')} "
                             f"gagal hitung ({type(galat).__name__}: "
                             f"{galat}); blok diterbitkan sebagai "
                             "status jujur, bukan angka tebakan.")}


def terapkan_plugin_ke_snapshot(snap, conn, cfg=None,
                                target_iso=None, plugins=None):
    """Jalankan semua plugin terdaftar atas snapshot dict.

    Mengembalikan {kunci_snapshot: status_ringkas} untuk log.
    conn: koneksi baca history.db (plugin FP-02 menempelkan
    series.db sendiri lewat series_store bila belum ada)."""
    if plugins is None:
        import plugins as _paket
        plugins = _paket.muat_semua()
    target = target_iso or snap.get("generatedForDate")
    hasil = {}
    for plugin in plugins:
        kunci = getattr(plugin, "snapshot_key", None)
        if not kunci:
            continue
        try:
            blok = plugin.compute(conn=conn, cfg=cfg,
                                  target_iso=target)
            if not isinstance(blok, dict):
                raise TypeError("compute tidak mengembalikan dict")
        except Exception as e:  # isolasi kegagalan per plugin
            blok = blok_galat(plugin, e)
            print(f"WARN: plugin {plugin.module_id} gagal, blok "
                  f"jujur diterbitkan: {e}")
        snap[kunci] = blok
        hasil[kunci] = blok.get("status")
    return hasil
