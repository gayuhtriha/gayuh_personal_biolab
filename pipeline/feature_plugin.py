#!/usr/bin/env python3
"""Kontrak standar FeaturePlugin + registri pusat (WP-3, D172-G,
R-DEV-04/R-DEV-05).

Setiap modul fitur (plugin = modul fitur mandiri yang menerbitkan
satu blok snapshot) wajib memenuhi kontrak ini sebelum boleh
terdaftar:

- ``module_id``           : identitas modul (str, unik, tidak kosong)
- ``formula_version``     : versi rumus modul (str, tidak kosong)
- ``min_data_requirements``: syarat data minimum (dict; dipakai
  gerbang kecukupan data jujur R-DEV-05 — fitur yang syaratnya
  belum terpenuhi menerbitkan status "kalibrasi_data", bukan
  angka tebakan)
- ``compute``             : fungsi hitung modul (callable)
- ``schema_spec``         : spesifikasi skema blok terbitan (dict)
- ``attention_level``     : tingkat perhatian UI — salah satu dari
  "tenang" | "pantau" | "tinggi" | "kalibrasi_data" (R-DEV-10)
- ``chat_digest_1line``   : ringkasan tepat 1 baris untuk konteks
  chat baku (str, tidak kosong, tanpa newline)
- ``chat_keywords``       : kata kunci pemilih konteks dinamis
  (list[str], tidak kosong)
- ``hermetic_tests``      : daftar tes hermetik modul (list, boleh
  berisi callable atau id tes str; tidak boleh kosong)

Registri pusat (`REGISTRI_PLUGIN`) dapat didaftar (`daftar`) dan
ditanya (`ambil`/`daftar_semua`/`ada`) oleh modul lain. Modul yang
tidak memenuhi kontrak DITOLAK saat registrasi dengan pesan jelas
yang menyebut setiap kekurangan (gagal-tertutup, bukan lolos diam).

Modul ini murni kontrak + registri: tidak membaca basis data,
tidak menghitung fisiologi apa pun, dan tidak mengubah kalibrasi.
"""
import copy

ATTENTION_LEVELS = ("tenang", "pantau", "tinggi", "kalibrasi_data")

# Medan wajib kontrak, urut untuk pesan penolakan yang stabil.
MEDAN_WAJIB = (
    "module_id", "formula_version", "min_data_requirements",
    "compute", "schema_spec", "attention_level",
    "chat_digest_1line", "chat_keywords", "hermetic_tests",
)


class KontrakPluginError(ValueError):
    """Modul ditolak registri karena tidak memenuhi kontrak."""


def _periksa_kontrak(modul):
    """Kembalikan daftar kekurangan kontrak (kosong = sah).

    `modul` boleh berupa objek kelas/instans apa pun yang membawa
    atribut-atribut kontrak (duck-typing disengaja agar modul lama
    dapat beradaptasi tanpa warisan kelas yang kaku)."""
    kurang = []
    for medan in MEDAN_WAJIB:
        if not hasattr(modul, medan):
            kurang.append(f"atribut wajib '{medan}' tidak ada")
    if kurang:
        return kurang
    mid = getattr(modul, "module_id")
    if not isinstance(mid, str) or not mid.strip():
        kurang.append("module_id harus string tidak kosong")
    fv = getattr(modul, "formula_version")
    if not isinstance(fv, str) or not fv.strip():
        kurang.append("formula_version harus string tidak kosong")
    if not isinstance(getattr(modul, "min_data_requirements"), dict):
        kurang.append("min_data_requirements harus dict "
                      "(syarat data minimum gerbang R-DEV-05)")
    if not callable(getattr(modul, "compute")):
        kurang.append("compute harus callable (fungsi hitung modul)")
    if not isinstance(getattr(modul, "schema_spec"), dict) \
            or not getattr(modul, "schema_spec"):
        kurang.append("schema_spec harus dict tidak kosong "
                      "(spesifikasi skema blok terbitan)")
    if getattr(modul, "attention_level") not in ATTENTION_LEVELS:
        kurang.append(
            "attention_level harus salah satu dari "
            + "/".join(ATTENTION_LEVELS))
    digest = getattr(modul, "chat_digest_1line")
    if not isinstance(digest, str) or not digest.strip() \
            or "\n" in digest:
        kurang.append("chat_digest_1line harus string 1 baris "
                      "tidak kosong (ringkasan konteks chat)")
    kw = getattr(modul, "chat_keywords")
    if not isinstance(kw, (list, tuple)) or not kw \
            or not all(isinstance(k, str) and k.strip() for k in kw):
        kurang.append("chat_keywords harus list string tidak kosong")
    ht = getattr(modul, "hermetic_tests")
    if not isinstance(ht, (list, tuple)) or not ht:
        kurang.append("hermetic_tests harus list tidak kosong "
                      "(tes hermetik atas fixture sintetis)")
    return kurang


class FeaturePlugin:
    """Kelas kontrak dasar modul fitur.

    Modul fitur boleh mewarisi kelas ini (cara yang disarankan)
    atau menyediakan atribut yang sama pada objeknya sendiri —
    registri memeriksa kontrak, bukan garis keturunan."""

    module_id = None
    formula_version = None
    min_data_requirements = {}
    schema_spec = {}
    attention_level = "tenang"
    chat_digest_1line = ""
    chat_keywords = []
    hermetic_tests = []

    def compute(self, *args, **kwargs):  # pragma: no cover - kontrak
        raise NotImplementedError(
            "modul fitur wajib menerapkan compute() sendiri")

    def ringkasan_registri(self):
        """Metadata aman-JSON modul untuk daftar registri."""
        return {
            "module_id": self.module_id,
            "formula_version": self.formula_version,
            "min_data_requirements": copy.deepcopy(
                self.min_data_requirements),
            "attention_level": self.attention_level,
            "chat_digest_1line": self.chat_digest_1line,
            "chat_keywords": list(self.chat_keywords),
            "jumlah_hermetic_tests": len(self.hermetic_tests),
            "schema_keys": sorted((self.schema_spec or {}).keys()),
        }


class RegistriPlugin:
    """Registri pusat: daftar & tanya modul fitur berkontrak."""

    def __init__(self):
        self._modul = {}

    def daftar(self, modul):
        """Daftarkan modul; tolak dengan pesan jelas bila kontrak
        tidak terpenuhi atau module_id sudah terdaftar."""
        kurang = _periksa_kontrak(modul)
        if kurang:
            mid = getattr(modul, "module_id", "?")
            raise KontrakPluginError(
                f"modul '{mid}' ditolak dari registri FeaturePlugin: "
                + "; ".join(kurang))
        mid = modul.module_id
        if mid in self._modul:
            raise KontrakPluginError(
                f"module_id '{mid}' sudah terdaftar di registri "
                "FeaturePlugin (duplikat ditolak)")
        self._modul[mid] = modul
        return modul

    def ambil(self, module_id):
        """Ambil modul terdaftar; KeyError jelas bila tidak ada."""
        if module_id not in self._modul:
            raise KeyError(
                f"module_id '{module_id}' tidak terdaftar di "
                f"registri FeaturePlugin (terdaftar: "
                f"{sorted(self._modul)})")
        return self._modul[module_id]

    def ada(self, module_id):
        return module_id in self._modul

    def daftar_semua(self):
        """Seluruh metadata modul terdaftar, urut module_id."""
        return [self._modul[mid].ringkasan_registri()
                if hasattr(self._modul[mid], "ringkasan_registri")
                else {"module_id": mid}
                for mid in sorted(self._modul)]

    def ids(self):
        return sorted(self._modul)

    def __len__(self):
        return len(self._modul)


# Registri pusat tunggal yang ditanya modul lain.
REGISTRI_PLUGIN = RegistriPlugin()


def daftar_plugin(modul):
    """Jalan pintas pendaftaran ke registri pusat."""
    return REGISTRI_PLUGIN.daftar(modul)


def ambil_plugin(module_id):
    return REGISTRI_PLUGIN.ambil(module_id)
