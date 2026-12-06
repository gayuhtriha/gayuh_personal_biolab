"""Paket plugins — FeaturePlugin Gelombang A (WP-7, D177-G),
Gelombang B (WP-8, D178-G), dan FP-07 (WP-9, D179-G).

Mengimpor paket ini mendaftarkan ketujuh plugin ke registri
pusat feature_plugin.REGISTRI_PLUGIN lewat jalur resmi (setiap
modul plugin mendaftarkan dirinya saat diimpor)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from plugins import sirkadian_sri  # noqa: E402,F401
from plugins import olahraga_intermiten  # noqa: E402,F401
from plugins import termal_aqi  # noqa: E402,F401
from plugins import simulator_skenario  # noqa: E402,F401
from plugins import eksperimen_n1  # noqa: E402,F401
from plugins import detektor_overreaching  # noqa: E402,F401
from plugins import trajektori_klinis_mcu  # noqa: E402,F401

MODUL_PLUGIN = (sirkadian_sri, olahraga_intermiten, termal_aqi,
                simulator_skenario, eksperimen_n1,
                detektor_overreaching, trajektori_klinis_mcu)


def muat_semua():
    """Kembalikan daftar instans plugin Gelombang A + B + FP-07."""
    return [m.PLUGIN for m in MODUL_PLUGIN]
