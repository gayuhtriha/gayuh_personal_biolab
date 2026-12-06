#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Blok snapshot `pitaHrv` — SI-13 Pita HRV pribadi (keputusan user
2026-12-03 10:49 WIB "Setujui fitur SI-13 + SI-14"; D141-G).

RUMUSAN YANG DILAKSANAKAN (registri SI-13, riset menyeluruh
2026-12-03 butir 1A/F-1, sumber [S4] protokol Plews/Buchheit):
logaritma HRV malam (lnRMSSD) dirata-rata bergulir 7 hari,
dibandingkan ke pita normal pribadi (baseline ± SWC), plus CV
7 hari sebagai penanda kestabilan; nilai harian tunggal secara
eksplisit TIDAK ditafsirkan. Blok ini TIDAK menambah bobot apa
pun ke skor Kesiapan.

KONVENSI HITUNG (dinyatakan terbuka; konvensi literatur
sebagaimana diringkas arsip riset proyek
docs/research/_faseB_literatur.md Topik 4 — ditulis sebagai
konvensi literatur, BUKAN kutipan persis satu paper):
- HRV malam = kolom daily.hrv_last_night (RMSSD malam Garmin,
  ms); malam valid bila nilai ada dan > 0. lnRMSSD = ln(nilai).
- Rata-rata gulir: mean lnRMSSD atas jendela kalender 7 hari
  berakhir pada tanggal target (inklusif); butuh >= 3 malam
  valid (konvensi literatur: minimal sekitar 3 hari valid per
  minggu agar rata-rata mingguan bermakna).
- Baseline pribadi: jendela kalender tepat SEBELUM jendela
  gulir, panjangnya mengikuti konfigurasi baseline proyek
  (jendelaHari, baku 28 hari), butuh >= minSampel malam valid
  (baku 14, konfigurasi baseline proyek yang sama).
- Pita normal pribadi = mean baseline lnRMSSD ± SWC, dengan
  SWC = 0,5 × SD dalam-diri (simpangan baku sampel lnRMSSD
  baseline) — praktik turunan Plews/Buchheit untuk monitoring
  individu. Batas pita juga dinyatakan dalam ms (exp).
- CV 7 hari = SD sampel / mean × 100% atas nilai RMSSD mentah
  malam-malam valid pada jendela gulir; dilaporkan sebagai
  angka deskriptif kestabilan (semakin besar, HRV malam makin
  berayun dari malam ke malam) — tanpa kategori vonis buatan.

KEJUJURAN DATA: bila malam valid jendela gulir < 3 atau malam
valid baseline < minSampel, blok terbit dengan
statusData "belum cukup" dan semua angka None + alasan —
tidak ada angka tebakan. Deterministik dari isi history.db;
murni baca.
"""
import math
from datetime import date, timedelta

JENDELA_GULIR_HARI = 7
MIN_MALAM_GULIR = 3
FAKTOR_SWC = 0.5

LABEL_BAWAH = "di bawah pita normalmu"
LABEL_DALAM = "dalam pita normalmu"
LABEL_ATAS = "di atas pita normalmu"


def _mean(vals):
    return sum(vals) / len(vals) if vals else None


def _sd_sampel(vals):
    """Simpangan baku sampel (ddof=1); None bila < 2 nilai."""
    if len(vals) < 2:
        return None
    m = _mean(vals)
    return math.sqrt(
        sum((v - m) ** 2 for v in vals) / (len(vals) - 1))


def _cfg_baseline(cfg):
    """(jendelaHari, minSampel) efektif dari konfigurasi
    baseline proyek (satu sumber: config_store.FACTORY_DEFAULTS
    dilengkapi config aktif), sama seperti baselines.py."""
    import config_store
    baku = config_store.FACTORY_DEFAULTS["baseline"]
    aktif = (cfg or {}).get("baseline") or {}
    jendela = aktif.get("jendelaHari", baku["jendelaHari"])
    min_sampel = aktif.get("minSampel", baku["minSampel"])
    return int(jendela), int(min_sampel)


def _kalimat(posisi, cv_persen):
    dasar = {
        LABEL_DALAM: ("Rata-rata HRV 7 hari terakhir berada "
                      "dalam pita normalmu."),
        LABEL_BAWAH: ("Rata-rata HRV 7 hari terakhir berada "
                      "di bawah pita normalmu."),
        LABEL_ATAS: ("Rata-rata HRV 7 hari terakhir berada "
                     "di atas pita normalmu."),
    }[posisi]
    return (dasar + f" HRV malam berayun dengan CV {cv_persen}% "
            "dalam 7 hari ini — semakin besar CV, semakin "
            "tidak stabil dari malam ke malam. Nilai satu malam "
            "saja tidak ditafsirkan.")


def compute_block(conn, cfg, target_iso):
    """Blok snapshot `pitaHrv` untuk tanggal target ISO."""
    target = date.fromisoformat(target_iso)
    jendela_baseline, min_baseline = _cfg_baseline(cfg)
    gulir_mulai = target - timedelta(days=JENDELA_GULIR_HARI - 1)
    base_mulai = gulir_mulai - timedelta(days=jendela_baseline)
    base_selesai = gulir_mulai - timedelta(days=1)

    try:
        rows = conn.execute(
            "SELECT date, hrv_last_night FROM daily"
            " WHERE date <= ? AND hrv_last_night IS NOT NULL"
            " AND hrv_last_night > 0 ORDER BY date",
            (target_iso,)).fetchall()
    except Exception:
        rows = []
    nilai = {}
    for dstr, hrv in rows:
        try:
            nilai[date.fromisoformat(str(dstr)[:10])] = float(hrv)
        except (ValueError, TypeError):
            continue

    gulir = [(d, nilai[d]) for d in
             (gulir_mulai + timedelta(days=i)
              for i in range(JENDELA_GULIR_HARI)) if d in nilai]
    basis = [(d, nilai[d]) for d in
             (base_mulai + timedelta(days=i)
              for i in range(jendela_baseline)) if d in nilai]
    malam_terakhir = None
    if nilai:
        d_akhir = max(nilai)
        malam_terakhir = {"tanggal": d_akhir.isoformat(),
                          "hrvMs": round(nilai[d_akhir], 1)}

    blok = {
        "versi": 1,
        "target": target_iso,
        "statusData": "belum cukup",
        "alasan": None,
        "jendelaGulir": {
            "mulai": gulir_mulai.isoformat(),
            "selesai": target_iso,
            "hari": JENDELA_GULIR_HARI,
            "malamValid": len(gulir),
            "malamMinimum": MIN_MALAM_GULIR},
        "baseline": {
            "mulai": base_mulai.isoformat(),
            "selesai": base_selesai.isoformat(),
            "hari": jendela_baseline,
            "malamValid": len(basis),
            "malamMinimum": min_baseline},
        "lnRmssd7Hari": None,
        "rmssdGulirMs": None,
        "cv7HariPersen": None,
        "baselineLn": None,
        "sdBaselineLn": None,
        "swcLn": None,
        "pitaBawahLn": None,
        "pitaAtasLn": None,
        "pitaBawahMs": None,
        "pitaAtasMs": None,
        "posisi": None,
        "label": None,
        "hrvMalamTerakhir": malam_terakhir,
        "catatan": ("Nilai HRV satu malam tidak ditafsirkan "
                    "sendiri; yang dibaca adalah rata-rata "
                    "bergulir 7 hari terhadap pita normal "
                    "pribadimu."),
        "metode": ("lnRMSSD = ln(HRV malam Garmin). Rata-rata "
                   "gulir = mean lnRMSSD 7 hari kalender "
                   f"(>= {MIN_MALAM_GULIR} malam valid). Pita "
                   "normal pribadi = mean lnRMSSD baseline "
                   f"{jendela_baseline} hari sebelumnya "
                   f"(>= {min_baseline} malam valid) ± SWC; "
                   "SWC = 0,5 × SD sampel lnRMSSD baseline "
                   "(konvensi literatur monitoring individu "
                   "Plews/Buchheit sebagaimana diringkas arsip "
                   "riset proyek — konvensi literatur, bukan "
                   "kutipan persis satu paper). CV 7 hari = SD "
                   "sampel / mean × 100% atas RMSSD mentah "
                   "jendela gulir."),
    }
    if len(gulir) < MIN_MALAM_GULIR:
        blok["alasan"] = (
            f"malam HRV valid pada jendela gulir hanya "
            f"{len(gulir)} (butuh >= {MIN_MALAM_GULIR})")
        return blok
    if len(basis) < min_baseline:
        blok["alasan"] = (
            f"malam HRV valid pada jendela baseline hanya "
            f"{len(basis)} (butuh >= {min_baseline})")
        return blok

    ln_gulir = [math.log(v) for _, v in gulir]
    ln_basis = [math.log(v) for _, v in basis]
    rata_gulir = _mean(ln_gulir)
    rata_basis = _mean(ln_basis)
    sd_basis = _sd_sampel(ln_basis)
    swc = FAKTOR_SWC * sd_basis
    bawah_ln = rata_basis - swc
    atas_ln = rata_basis + swc
    mentah_gulir = [v for _, v in gulir]
    cv = _sd_sampel(mentah_gulir) / _mean(mentah_gulir) * 100.0
    if rata_gulir < bawah_ln:
        posisi = LABEL_BAWAH
    elif rata_gulir > atas_ln:
        posisi = LABEL_ATAS
    else:
        posisi = LABEL_DALAM
    cv_r = round(cv, 1)
    blok.update({
        "statusData": "cukup",
        "lnRmssd7Hari": round(rata_gulir, 3),
        "rmssdGulirMs": round(math.exp(rata_gulir), 1),
        "cv7HariPersen": cv_r,
        "baselineLn": round(rata_basis, 3),
        "sdBaselineLn": round(sd_basis, 3),
        "swcLn": round(swc, 3),
        "pitaBawahLn": round(bawah_ln, 3),
        "pitaAtasLn": round(atas_ln, 3),
        "pitaBawahMs": round(math.exp(bawah_ln), 1),
        "pitaAtasMs": round(math.exp(atas_ln), 1),
        "posisi": posisi,
        "label": _kalimat(posisi, cv_r),
    })
    return blok
