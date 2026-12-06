# Bagian 01 dari modul config_store - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade config_store.py ke dalam ruang nama modul
# config_store, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Penulis & pembaca config.json TERPUSAT dan BERVERSI (D26a, Step 0.6a).

config.json adalah satu-satunya sumber kebenaran ambang + kamus label
(D5 v2). Semua penulisan (Pengaturan Space, kalibrasi, rollback, migrasi)
WAJIB lewat modul ini:

- update_config(): validasi expected_version (tolak bila basi),
  validasi batas nilai, naikkan config_version, catat source + reason,
  dan simpan riwayat lengkap ke tabel config_history di history.db.
- read_config(): membaca skema bersarang; bentuk datar lama (pra-0.6a)
  dimigrasikan otomatis saat dibaca — semua nilai lama dipertahankan
  persis (termasuk siang_standar_jam = 7,0 kalibrasi #1) — dan migrasi
  itu sendiri tercatat sebagai penulisan versi 1 (source "default").
- reset_defaults(): memulihkan nilai bawaan pabrik, TETAPI blok
  kelengkapan (hasil kalibrasi) DIPERTAHANKAN kecuali force=True, dan
  keyExpiryDate selalu dipertahankan (data akun, bukan ambang).
  Tanpa pengaman ini, reset akan mengembalikan siang_standar_jam ke
  default kode lama 8,0 secara diam-diam — persis kejadian yang dilarang.

CLI (dipakai agen untuk jalur Pengaturan Space):
    python3 config_store.py get
    python3 config_store.py set --expected-version N --source S \
        --reason R --set kelengkapan.siang_standar_jam=7.5 [--set ...]
    python3 config_store.py reset-defaults --expected-version N \
        --source rollback --reason R [--force]

Kode keluar: 0 sukses; 2 konflik versi; 3 validasi gagal; 1 lain-lain.
"""
import argparse
import copy
import json
import os
import sqlite3
import sys
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from history_store import GARMIN_HOME  # noqa: E402

JKT = ZoneInfo("Asia/Jakarta")
CONFIG_PATH = GARMIN_HOME / "config.json"
DB_PATH = GARMIN_HOME / "history.db"

SOURCES = ("default", "pengaturan", "kalibrasi", "rollback")

# Step 0.7 (D28): delapan kategori olahraga baku. Struktur setiap
# entri: {id, label, types (typeKey Garmin), tampilan (field yang
# dirender Space per aktivitas kategori itu)}. "lainnya" adalah
# fallback generik untuk activityType di luar daftar — types-nya
# sengaja kosong. Nilai ini adalah DEFAULT pabrik; config aktif
# dikelola lewat update_config/CLI seperti bagian lain.
# Step 0.8 (D34): field "elevasi" SENGAJA tidak ada pada tampilan
# raket_padel, strength_workout, dan renang (fluktuasi barometrik
# 1–3 m bukan elevasi lintasan); elevasi hanya pada kategori rute
# lari_jalan, trail_running, dan bersepeda.
_OLAHRAGA_DEFAULT = {
    "kategori": [
        {"id": "lari_jalan", "label": "Lari Jalan",
         "types": ["running", "street_running", "treadmill_running"],
         "tampilan": ["jarak", "pace", "durasi", "hrRata", "hrMaks",
                      "elevasi", "kadens", "power"]},
        {"id": "trail_running", "label": "Trail Running",
         "types": ["trail_running"],
         "tampilan": ["jarak", "pace", "durasi", "hrRata", "hrMaks",
                      "elevasi", "kadens", "power"]},
        {"id": "jalan_kaki", "label": "Jalan Kaki",
         "types": ["walking", "hiking", "casual_walking"],
         "tampilan": ["jarak", "pace", "durasi", "hrRata", "hrMaks",
                      "kalori"]},
        {"id": "bersepeda", "label": "Bersepeda",
         "types": ["cycling", "road_biking", "mountain_biking",
                   "gravel_cycling", "indoor_cycling"],
         "tampilan": ["jarak", "kecepatan", "durasi", "hrRata",
                      "hrMaks", "elevasi", "kadens", "power"]},
        {"id": "renang", "label": "Renang",
         "types": ["lap_swimming", "open_water_swimming"],
         "tampilan": ["jarak", "durasi", "hrRata", "hrMaks", "kalori"]},
        {"id": "raket_padel", "label": "Raket & Padel",
         "types": ["tennis", "padel", "badminton", "pickleball",
                   "squash", "racquet_sports"],
         "tampilan": ["durasi", "hrRata", "hrMaks", "zonaHR", "kalori",
                      "jamMulai", "jamSelesai"]},
        {"id": "strength_workout", "label": "Strength & Workout",
         "types": ["strength_training", "cardio_training", "hiit",
                   "yoga", "pilates", "fitness_equipment"],
         "tampilan": ["durasi", "hrRata", "hrMaks", "zonaHR", "kalori",
                      "jamMulai", "jamSelesai"]},
        {"id": "lainnya", "label": "Aktivitas Lainnya",
         "types": [],
         "tampilan": ["durasi", "hrRata", "hrMaks", "kalori",
                      "jamMulai"]},
    ],
}

# Step 0.8 (D32): parameter mesin baseline pribadi 28 hari (M0).
# Jendela 28 hari kalender, sampel minimum 14 hari, faktor MAD
# 1,4826 (konsistensi estimator simpangan baku untuk distribusi
# normal), dan label posisi relatif terhadap rentang normal pribadi.
# Nilai ini adalah DEFAULT pabrik; config aktif dikelola lewat
# update_config/CLI seperti bagian lain.
_BASELINE_DEFAULT = {
    "jendelaHari": 28,
    "minSampel": 14,
    "faktorMad": 1.4826,
    "labelPosisi": {
        "diBawah": "di bawah normal",
        "normal": "normal untukmu",
        "diAtas": "di atas normal",
        "kalibrasi": "kalibrasi",
        "tidakTersedia": "tidak tersedia",
    },
    # Step 0.9 (D35): polaritas makna per metrik — arah z yang
    # "baik" untuk pengguna. Respirasi netral: penyimpangan ke
    # dua sisi sama-sama hanya dicatat sebagai berbeda.
    "polaritas": {
        "hrv": "lebih_tinggi_baik",
        "tidur": "lebih_tinggi_baik",
        "rhr": "lebih_rendah_baik",
        "stres": "lebih_rendah_baik",
        "respirasi": "netral",
    },
    # Step 0.9 (D35): ambang |z| untuk label makna; |z| <= ambang
    # berarti "Stabil".
    "ambangMaknaZ": 1.0,
    # Step 0.9 (D35): label makna per metrik untuk sisi tinggi /
    # rendah / stabil. Stres memakai "Lebih tenang dari biasa"
    # untuk sisi rendahnya (sisi baik menurut polaritasnya).
    "labelMakna": {
        "hrv": {"tinggi": "Lebih tinggi dari biasa",
                "rendah": "Lebih rendah dari biasa",
                "stabil": "Stabil"},
        "rhr": {"tinggi": "Lebih tinggi dari biasa",
                "rendah": "Lebih rendah dari biasa",
                "stabil": "Stabil"},
        "stres": {"tinggi": "Lebih tinggi dari biasa",
                  "rendah": "Lebih tenang dari biasa",
                  "stabil": "Stabil"},
        "tidur": {"tinggi": "Lebih lama dari biasa",
                  "rendah": "Lebih singkat dari biasa",
                  "stabil": "Stabil"},
        "respirasi": {"tinggi": "Berbeda dari biasa",
                      "rendah": "Berbeda dari biasa",
                      "stabil": "Stabil"},
    },
}

# Step 0.9 (D36): preset tag life_events — konteks harian yang
# tidak dimiliki Garmin. `kecualikanDefault` adalah nilai awal
# flag kecualikan_baseline saat entri dibuat tanpa menyebut flag
# secara eksplisit; hanya "sakit" yang default-nya true agar
# episode sakit tidak merusak patokan baseline pribadi.
_LIFE_EVENTS_DEFAULT = {
    "preset": [
        {"id": "sakit", "label": "Sakit", "kecualikanDefault": True},
        {"id": "perjalanan", "label": "Perjalanan",
         "kecualikanDefault": False},
        {"id": "tenis_malam", "label": "Tenis malam",
         "kecualikanDefault": False},
        {"id": "kafein_sore", "label": "Kafein sore",
         "kecualikanDefault": False},
        {"id": "makan_larut", "label": "Makan larut",
         "kecualikanDefault": False},
        {"id": "kerja_larut", "label": "Kerja larut",
         "kecualikanDefault": False},
        {"id": "tidur_siang", "label": "Tidur siang",
         "kecualikanDefault": False},
        {"id": "perasaan_pagi", "label": "Perasaan pagi",
         "kecualikanDefault": False, "skalaMin": 1, "skalaMaks": 5},
        # SI-72 (D167-G): empat preset kelas taksonomi logger
        # konteks persepsi yang sebelumnya tanpa preset berjalan.
        {"id": "peristiwa_emosi", "label": "Peristiwa emosi",
         "kecualikanDefault": False},
        {"id": "obat_suplemen", "label": "Obat/suplemen",
         "kecualikanDefault": False},
        {"id": "lingkungan", "label": "Lingkungan",
         "kecualikanDefault": False},
        {"id": "sosial", "label": "Kegiatan sosial",
         "kecualikanDefault": False},
        {"id": "catatan_bebas", "label": "Catatan bebas",
         "kecualikanDefault": False},
    ],
}

# Nilai bawaan pabrik (D5 v2 + defaults kode lama). PERHATIAN:
# kelengkapan.siang_standar_jam bawaan = 8,0 (default kode pra-kalibrasi);
# nilai AKTIF produksi adalah 7,0 dari kalibrasi #1 — reset_defaults
# mempertahankannya kecuali --force (lihat docstring modul).
FACTORY_DEFAULTS = {
    "meta": {"config_version": 1, "updatedAt": None,
             "source": "default", "reason": "nilai bawaan pabrik"},
    "label": {
        "stres": [
            {"min": 0, "max": 25, "label": "Rest"},
            {"min": 26, "max": 50, "label": "Low"},
            {"min": 51, "max": 75, "label": "Medium"},
            {"min": 76, "max": 100, "label": "High"},
        ],
        "hrv": ["Balanced", "Unbalanced", "Low", "Poor"],
        "faseTidur": ["Deep", "Light", "REM", "Awake"],
    },
    "kelengkapan": {
        "siang_penuh_cakupan": 0.90,
        "siang_standar_jam": 8.0,
        "siang_parsial_jam": 2.0,
        "konfirmasi_tidur_jam": 3.0,
        "deviasi_pola_jam": 3.0,
        "toleransi_proksi_menit": 60.0,
        "jendela_profil_hari": 28,
    },
    "kesegaran": {"hijauJam": 6, "kuningJam": 24, "durasiWarnMenit": 8},
    # Pembaruan D6 (Step 0.6b): default hrMaks = 195 bpm (sebelumnya
    # null). Null tetap sah lewat validasi — user boleh mengosongkan
    # lagi di Pengaturan; default 195 hanya berlaku untuk config baru /
    # reset / bagian yang hilang saat baca toleran.
    # Step 0.7 (D29): hrOutlierBatas = 200 bpm (hrMaks 195 + 5) —
    # puncak HR di atas ini ditandai outlier oleh pipeline; null =
    # deteksi nonaktif.
    "pribadi": {"hrMaks": 195, "kebutuhanTidurJam": 8, "zonaHR": None,
                "hrOutlierBatas": 200},
    # Step 0.7 (D28): kategori olahraga baku (lihat _OLAHRAGA_DEFAULT).
    "olahraga": _OLAHRAGA_DEFAULT,
    # Step 0.8 (D32): mesin baseline pribadi (lihat _BASELINE_DEFAULT).
    "baseline": _BASELINE_DEFAULT,
    # Step 0.9 (D36): preset tag life_events (lihat _LIFE_EVENTS_DEFAULT).
    "lifeEvents": _LIFE_EVENTS_DEFAULT,
    "keyExpiryDate": "2027-11-27",
    # Gelombang 1 Graph (D61-G): parameter hutang tidur peluruhan
    # lambat F03 — paruh waktu (hari) bobot eksponensial saldo.
    "gelombang1": {"hutangTidurParuhWaktuHari": 14.0},
    # Gelombang 3 Graph (D72-G): angka batas cara baru "Beban di
    # luar olahraga" (ambient_strain_v2) — disahkan sebagai
    # parameter resmi salinan, bukan konstanta tersembunyi di kode.
    "bebanLuarOlahraga": {
        "cakupanMinTerukur": 0.5,
        "cakupanMaksNonwear": 0.2,
        "celahNonwearMenit": 120,
        "dugaanAktivitasBpm": 150,
        "dugaanBerlanjutMenit": 30,
        "dugaanBerlanjutMedianBpm": 120,
        "batasSedang": 0.5,
        "batasBerat": 1.5,
    },
    "susulan": {"batasJamPagi": "10:00", "intervalMenit": 30,
                "maksPercobaan": 4},
    # D185-G Bagian 3a: profil perangkat yang DICATAT PENGGUNA
    # (bukan hasil sinkron): tipe jam & versi firmware dari menu
    # About jam. Default null/kosong — TIDAK PERNAH diisi tebakan
    # (nama "Forerunner 965" dari memori proyek bukan fakta
    # perangkat). Dipakai mesin laporan (teks_perangkat) + form
    # Pengaturan Space; nilai tampil berlabel "(dicatat pengguna)".
    "profil_perangkat": {"nama_perangkat": None,
                         "versi_firmware": None},
    "format": {"desimal": ",", "ribuan": ".", "zonaWaktu": "Asia/Jakarta"},
}

_KELENGKAPAN_KEYS = tuple(FACTORY_DEFAULTS["kelengkapan"].keys())
_SECTIONS = ("meta", "label", "kelengkapan", "kesegaran", "pribadi",
             "keyExpiryDate", "susulan", "format", "olahraga", "baseline",
             "lifeEvents", "gelombang1", "bebanLuarOlahraga",
             "profil_perangkat")


class ConfigVersionError(RuntimeError):
    """expected_version tidak cocok dengan config_version saat ini."""


class ConfigValidationError(RuntimeError):
    """Nilai config melanggar batas / struktur tidak sah."""


# ---------------- validasi ----------------

def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def validate_config(cfg):
    """Lempar ConfigValidationError pada pelanggaran pertama."""
    for sec in _SECTIONS:
        if sec not in cfg:
            raise ConfigValidationError(f"bagian config hilang: {sec}")
    extra = set(cfg) - set(_SECTIONS)
    if extra:
        raise ConfigValidationError(
            f"kunci config tidak dikenal: {sorted(extra)}")
    k = cfg["kelengkapan"]
    if set(k) != set(_KELENGKAPAN_KEYS):
        raise ConfigValidationError(
            "kunci kelengkapan harus tepat: " + ", ".join(_KELENGKAPAN_KEYS))
    if not _num(k["siang_penuh_cakupan"]) \
            or not (0.80 <= k["siang_penuh_cakupan"] <= 0.95):
        raise ConfigValidationError(
            "siang_penuh_cakupan harus dalam 0,80–0,95")
    for key in ("siang_standar_jam", "siang_parsial_jam",
                "konfirmasi_tidur_jam", "deviasi_pola_jam"):
        if not _num(k[key]) or not (0 < k[key] <= 24):
            raise ConfigValidationError(f"{key} harus > 0 dan <= 24 jam")
    if not _num(k["toleransi_proksi_menit"]) \
            or not (0 < k["toleransi_proksi_menit"] <= 1440):
        raise ConfigValidationError("toleransi_proksi_menit harus > 0")
    if not isinstance(k["jendela_profil_hari"], int) \
            or not (1 <= k["jendela_profil_hari"] <= 366):
        raise ConfigValidationError("jendela_profil_hari harus 1–366")
    f = cfg["kesegaran"]
    if not _num(f["hijauJam"]) or not (0 <= f["hijauJam"] <= 168):
        raise ConfigValidationError("kesegaran.hijauJam harus 0–168")
    if not _num(f["kuningJam"]) or not (f["hijauJam"] < f["kuningJam"] <= 336):
        raise ConfigValidationError(
            "kesegaran.kuningJam harus > hijauJam dan <= 336")
    if not _num(f["durasiWarnMenit"]) or not (0 < f["durasiWarnMenit"] <= 1440):
        raise ConfigValidationError("kesegaran.durasiWarnMenit harus > 0")
    p = cfg["pribadi"]
    if p["hrMaks"] is not None and (
            not isinstance(p["hrMaks"], int) or not (30 <= p["hrMaks"] <= 250)):
        raise ConfigValidationError("pribadi.hrMaks harus null atau 30–250")
    if not _num(p["kebutuhanTidurJam"]) \
            or not (0 < p["kebutuhanTidurJam"] <= 24):
        raise ConfigValidationError("pribadi.kebutuhanTidurJam harus > 0, <= 24")
    if p["zonaHR"] is not None and not isinstance(p["zonaHR"], list):
        raise ConfigValidationError("pribadi.zonaHR harus null atau daftar")
    # Step 0.7 (D29): ambang outlier HR — int 100–250 atau null.
    ob = p.get("hrOutlierBatas")
    if ob is not None and (not isinstance(ob, int)
                           or isinstance(ob, bool)
                           or not (100 <= ob <= 250)):
        raise ConfigValidationError(
            "pribadi.hrOutlierBatas harus null atau int 100–250")
    # Step 0.7 (D28): blok kategori olahraga baku.
    ol = cfg["olahraga"]
    if not isinstance(ol, dict) \
            or not isinstance(ol.get("kategori"), list) \
            or not ol["kategori"]:
        raise ConfigValidationError(
            "olahraga.kategori harus daftar tak kosong")
    seen_ids = set()
    for item in ol["kategori"]:
        if not isinstance(item, dict) \
                or not isinstance(item.get("id"), str) \
                or not item["id"].strip() \
                or not isinstance(item.get("label"), str) \
                or not item["label"].strip() \
                or not isinstance(item.get("types"), list) \
                or not all(isinstance(x, str) for x in item["types"]) \
                or not isinstance(item.get("tampilan"), list) \
                or not all(isinstance(x, str)
                           for x in item["tampilan"]):
            raise ConfigValidationError(
                "olahraga.kategori: setiap entri wajib {id str, label "
                "str, types list[str], tampilan list[str]}; "
                f"bermasalah: {item}")
        if item["id"] in seen_ids:
            raise ConfigValidationError(
                f"olahraga.kategori: id duplikat {item['id']}")
        seen_ids.add(item["id"])
    # Step 0.8 (D32): blok mesin baseline pribadi.
    bl = cfg["baseline"]
    if not isinstance(bl, dict):
        raise ConfigValidationError("baseline harus objek")
    if not isinstance(bl.get("jendelaHari"), int) \
            or isinstance(bl.get("jendelaHari"), bool) \
            or not (7 <= bl["jendelaHari"] <= 366):
        raise ConfigValidationError(
            "baseline.jendelaHari harus int 7–366")
    if not isinstance(bl.get("minSampel"), int) \
            or isinstance(bl.get("minSampel"), bool) \
            or not (1 <= bl["minSampel"] <= bl["jendelaHari"]):
        raise ConfigValidationError(
            "baseline.minSampel harus int 1–jendelaHari")
    if not _num(bl.get("faktorMad")) or not (0 < bl["faktorMad"] <= 10):
        raise ConfigValidationError(
            "baseline.faktorMad harus angka > 0 dan <= 10")
    lp = bl.get("labelPosisi")
    if not isinstance(lp, dict) or set(lp) != {
            "diBawah", "normal", "diAtas", "kalibrasi", "tidakTersedia"} \
            or not all(isinstance(v, str) and v.strip()
                       for v in lp.values()):
        raise ConfigValidationError(
            "baseline.labelPosisi harus tepat berisi diBawah, normal, "
            "diAtas, kalibrasi, tidakTersedia (string tak kosong)")
    # Step 0.9 (D35): polaritas makna, ambang makna, label makna.
    _METRIK_BASELINE = {"hrv", "rhr", "tidur", "stres", "respirasi"}
    pol = bl.get("polaritas")
    if not isinstance(pol, dict) or set(pol) != _METRIK_BASELINE \
            or not all(v in ("lebih_tinggi_baik", "lebih_rendah_baik",
                             "netral") for v in pol.values()):
        raise ConfigValidationError(
            "baseline.polaritas harus tepat berisi hrv, rhr, tidur, "
            "stres, respirasi dengan nilai lebih_tinggi_baik / "
            "lebih_rendah_baik / netral")
    if not _num(bl.get("ambangMaknaZ")) \
            or not (0 < bl["ambangMaknaZ"] <= 10):
        raise ConfigValidationError(
            "baseline.ambangMaknaZ harus angka > 0 dan <= 10")
    lm = bl.get("labelMakna")
    if not isinstance(lm, dict) or set(lm) != _METRIK_BASELINE \
            or not all(isinstance(v, dict)
                       and set(v) == {"tinggi", "rendah", "stabil"}
                       and all(isinstance(x, str) and x.strip()
                               for x in v.values())
                       for v in lm.values()):
        raise ConfigValidationError(
            "baseline.labelMakna harus tepat berisi hrv, rhr, tidur, "
            "stres, respirasi; setiap metrik {tinggi, rendah, stabil} "
            "string tak kosong")
    # Step 0.9 (D36): preset tag life_events.
    le = cfg["lifeEvents"]
    if not isinstance(le, dict) or not isinstance(le.get("preset"), list) \
            or not le["preset"]:
        raise ConfigValidationError(
            "lifeEvents.preset harus daftar tak kosong")
    seen_preset = set()
    for item in le["preset"]:
        if not isinstance(item, dict) \
                or not isinstance(item.get("id"), str) \
                or not item["id"].strip() \
                or not isinstance(item.get("label"), str) \
                or not item["label"].strip() \
                or not isinstance(item.get("kecualikanDefault"), bool):
            raise ConfigValidationError(
                "lifeEvents.preset: setiap entri wajib {id str, label "
                "str, kecualikanDefault bool}; "
                f"bermasalah: {item}")
        if item["id"] in seen_preset:
            raise ConfigValidationError(
                f"lifeEvents.preset: id duplikat {item['id']}")
        seen_preset.add(item["id"])
        for sk in ("skalaMin", "skalaMaks"):
            if sk in item and (not isinstance(item[sk], int)
                               or isinstance(item[sk], bool)):
                raise ConfigValidationError(
                    f"lifeEvents.preset {item['id']}: {sk} harus int")
        if ("skalaMin" in item) != ("skalaMaks" in item) \
                or ("skalaMin" in item
                    and not item["skalaMin"] < item["skalaMaks"]):
            raise ConfigValidationError(
                f"lifeEvents.preset {item['id']}: skalaMin/skalaMaks "
                "wajib berpasangan dan skalaMin < skalaMaks")
    # Gelombang 1 Graph (D61-G): parameter F03 hutang tidur.
    g1 = cfg.get("gelombang1")
    if not isinstance(g1, dict) \
            or set(g1) != {"hutangTidurParuhWaktuHari"} \
            or not _num(g1.get("hutangTidurParuhWaktuHari")) \
            or not (1 <= g1["hutangTidurParuhWaktuHari"] <= 90):
        raise ConfigValidationError(
            "gelombang1 harus tepat berisi hutangTidurParuhWaktuHari "
            "angka 1–90 (hari)")
    # Gelombang 3 Graph (D72-G): angka batas Beban di luar olahraga.
    blo = cfg.get("bebanLuarOlahraga")
    _BLO_KEYS = {"cakupanMinTerukur", "cakupanMaksNonwear",
                 "celahNonwearMenit", "dugaanAktivitasBpm",
                 "dugaanBerlanjutMenit", "dugaanBerlanjutMedianBpm",
                 "batasSedang", "batasBerat"}
    if not isinstance(blo, dict) or set(blo) != _BLO_KEYS \
            or not all(_num(blo[k]) for k in _BLO_KEYS) \
            or not (0 < blo["cakupanMaksNonwear"]
                    < blo["cakupanMinTerukur"] <= 1) \
            or not (30 <= blo["celahNonwearMenit"] <= 720) \
            or not (100 <= blo["dugaanAktivitasBpm"] <= 220) \
            or not (10 <= blo["dugaanBerlanjutMenit"] <= 240) \
            or not (80 <= blo["dugaanBerlanjutMedianBpm"] <= 200) \
            or not (0 < blo["batasSedang"] < blo["batasBerat"] <= 5):
        raise ConfigValidationError(
            "bebanLuarOlahraga harus tepat berisi 8 angka batas sah "
            "(D72-G): cakupan 0<maks<min<=1, celah 30-720 menit, "
            "dugaan aktivitas 100-220 bpm, berlanjut 10-240 menit "
            "dengan median 80-200 bpm, batas warna 0<sedang<berat<=5")
    s = cfg["susulan"]
    try:
        hh, mm = str(s["batasJamPagi"]).split(":")
        assert 0 <= int(hh) <= 23 and 0 <= int(mm) <= 59 and len(mm) == 2
    except Exception:
        raise ConfigValidationError(
            "susulan.batasJamPagi harus format HH:MM yang sah")
    if not isinstance(s["intervalMenit"], int) \
            or not (1 <= s["intervalMenit"] <= 1440):
        raise ConfigValidationError("susulan.intervalMenit harus 1–1440")
    if not isinstance(s["maksPercobaan"], int) \
            or not (0 <= s["maksPercobaan"] <= 100):
        raise ConfigValidationError("susulan.maksPercobaan harus 0–100")
    stres = cfg["label"]["stres"]
    if not isinstance(stres, list) or not stres:
        raise ConfigValidationError("label.stres harus daftar tak kosong")
    expect_min = 0
    for item in sorted(stres, key=lambda x: x.get("min", -1)):
        if item.get("min") != expect_min \
                or not isinstance(item.get("max"), int) \
                or item["max"] < item["min"] \
                or not str(item.get("label") or "").strip():
            raise ConfigValidationError(
                "label.stres harus menutupi 0–100 tanpa celah/tumpang "
                f"tidih; bermasalah pada {item}")
        expect_min = item["max"] + 1
    if expect_min != 101:
        raise ConfigValidationError(
            "label.stres harus berakhir tepat di 100")
    for key in ("hrv", "faseTidur"):
        v = cfg["label"][key]
        if not isinstance(v, list) or not v \
                or not all(isinstance(x, str) and x.strip() for x in v):
            raise ConfigValidationError(
                f"label.{key} harus daftar string tak kosong")
    try:
        date.fromisoformat(str(cfg["keyExpiryDate"]))
    except Exception:
        raise ConfigValidationError(
            "keyExpiryDate harus tanggal YYYY-MM-DD yang sah")
    fm = cfg["format"]
    if len(str(fm["desimal"])) != 1 or len(str(fm["ribuan"])) != 1 \
            or not str(fm["zonaWaktu"]).strip():
        raise ConfigValidationError(
            "format.desimal/ribuan harus satu karakter; zonaWaktu terisi")
    # D185-G Bagian 3a: profil perangkat dicatat pengguna —
    # tepat dua kunci, masing-masing null atau string tak kosong
    # (nama tipe jam / versi firmware dari menu About jam).
    _pp = cfg.get("profil_perangkat")
    if not isinstance(_pp, dict) \
            or set(_pp) != {"nama_perangkat", "versi_firmware"} \
            or not all(v is None or (isinstance(v, str) and v.strip())
                       for v in _pp.values()):
        raise ConfigValidationError(
            "profil_perangkat harus tepat berisi nama_perangkat + "
            "versi_firmware, masing-masing null atau string tak kosong")


# ---------------- riwayat ----------------

def _db_for(config_path):
    return Path(config_path).resolve().parent / "history.db"
