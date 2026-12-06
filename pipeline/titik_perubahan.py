#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pemindai Titik Perubahan — ruptures masuk siklus agen AI
Engineer & Insight (Adopsi D108-G, persetujuan user 2026-12-02
13:28 WIB; uji bayangan D107-G).

MAKSUD AWAM: mencari tanggal ketika pola harian user berubah
tingkat secara menetap — bukan naik-turun harian biasa, melainkan
"sejak tanggal ini keadaannya beda dan bertahan" (mis. detak
jantung istirahat turun tingkat mulai akhir November 2026).

METODE (persis uji D107-G, tidak diubah): algoritma Pelt pada 6
seri harian dari history.db — langkah, detak jantung istirahat,
HRV malam, durasi tidur, stres rata-rata, Body Battery tertinggi.
Seri distandardkan; nilai kosong di tengah rentang diisi
interpolasi lurus HANYA sebagai masukan deteksi (nilai tengah
segmen selalu dari nilai tercatat asli). Lima konfigurasi:
utama l2 penalti 8, sensitivitas l2 penalti 5 & 12, pemeriksaan
silang rbf penalti 2 & 3; ukuran segmen minimum 5 hari.

ATURAN KEKOKOHAN (dikunci D108-G — keluaran mentah alat TIDAK
boleh ditelan mentah):
(a) Sebuah titik hanya boleh dilaporkan sebagai temuan bila
    bertahan di >= 3 dari 5 konfigurasi di atas (tanggal titik
    sama persis antar-konfigurasi).
(b) Titik di dalam 7 hari pertama data otomatis dicurigai
    artefak awal perekaman dan TIDAK boleh dilaporkan sebagai
    temuan, berapa pun dukungannya.
(c) Segmen baru berusia < 21 hari berstatus "sedang dipantau";
    >= 21 hari berstatus "mantap".
(d) Titik yang gugur aturan (a)/(b) tetap tercatat terbuka di
    daftar kandidatDitahan beserta alasannya — tidak hilang
    diam-diam.

Paket ruptures tinggal di venv statistik (stat_venv.py). Bila
venv/paket tidak tersedia, pindai() mengembalikan status tidak
tersedia + alasan; pemanggil mencatat langkah ini sebagai lewat
dan siklus TIDAK gagal karenanya.
"""

import statistics
from datetime import date, timedelta

import stat_venv

# Seri yang dipindai: kunci -> (kolom SQL, label awam, satuan,
# desimal nilai tengah). Urutan = urutan laporan.
SERI = {
    "langkah": ("steps", "Langkah harian", "langkah", 0),
    "detak_istirahat": ("resting_hr", "Detak jantung istirahat",
                        "kali/menit", 1),
    "hrv": ("hrv_last_night", "HRV malam", "ms", 1),
    "durasi_tidur_jam": ("sleep_seconds/3600.0", "Durasi tidur",
                         "jam", 2),
    "stres": ("stress_avg", "Stres rata-rata", "poin", 1),
    "body_battery_maks": ("bb_max", "Body Battery tertinggi",
                          "poin", 1),
}

KONFIGURASI = (("l2", 5), ("l2", 8), ("l2", 12),
               ("rbf", 2), ("rbf", 3))
MIN_KONFIG_PENDUKUNG = 3
HARI_ARTEFAK_AWAL = 7
MIN_USIA_SEGMEN_MANTAP = 21
MIN_TITIK_SERI = 15  # titik tercatat minimum agar seri dipindai

ATURAN_TEKS = (
    "Titik hanya dilaporkan bila bertahan di >= 3 dari 5 "
    "konfigurasi (Pelt l2 penalti 8 utama; l2 5/12 + rbf 2/3 "
    "sebagai pemeriksa); titik dalam 7 hari pertama data "
    "dicurigai artefak awal perekaman; segmen baru < 21 hari "
    "berstatus 'sedang dipantau'.")

# Kode yang dijalankan di interpreter venv statistik. Menerima
# path berkas JSON muatan sebagai sys.argv[1]; mencetak JSON:
# {versi, perSeri: {nama: {konfigurasi: {label: [tanggal]}}}}.
_KODE_VENV = r"""
import json, sys
try:
    import numpy as np
    import ruptures as rpt
except Exception as e:
    print(json.dumps({"_galat": f"paket ruptures tidak terimpor: {e}"}))
    sys.exit(0)

with open(sys.argv[1], encoding="utf-8") as f:
    muatan = json.load(f)
tanggal_semua = muatan["tanggalSemua"]
pos = {d: i for i, d in enumerate(tanggal_semua)}
KONFIG = (("l2", 5), ("l2", 8), ("l2", 12), ("rbf", 2), ("rbf", 3))
per_seri = {}
for nama, s in muatan["seri"].items():
    tgl = s["tanggal"]
    nilai = np.array(s["nilai"], dtype=float)
    xs = np.array([pos[d] for d in tgl], dtype=float)
    xall = np.arange(xs[0], xs[-1] + 1)
    nilai_interp = np.interp(xall, xs, nilai)
    tgl_interp = [tanggal_semua[int(round(x))] for x in xall]
    mu, sd = nilai_interp.mean(), nilai_interp.std()
    z = (nilai_interp - mu) / sd if sd else nilai_interp * 0.0
    konfig = {}
    for model, pen in KONFIG:
        algo = rpt.Pelt(model=model, min_size=5).fit(z)
        bkps = algo.predict(pen=pen)
        konfig[f"{model}@{pen}"] = [tgl_interp[b - 1]
                                    for b in bkps if b < len(z)]
    per_seri[nama] = {"konfigurasi": konfig}
print(json.dumps({"versi": rpt.__version__, "perSeri": per_seri}))
"""


def _median(vals, des):
    if not vals:
        return None
    return round(float(statistics.median(vals)), des)


def _konteks_provenans(conn):
    """WP-6 (D175-G): konteks provenans perangkat untuk pembaca
    titik perubahan — perangkat (device_id) yang tercatat per
    rentang tanggal + epoch kalibrasi yang berlaku. None bila
    kolom/tabel provenans belum ada (basis data lama). Firmware
    tidak pernah tercatat pada payload mentah tersimpan, jadi
    tidak dikarang: field-nya dilaporkan apa adanya (selalu
    kosong saat ini)."""
    try:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(daily)")}
        if "device_id" not in cols:
            return None
        rows = conn.execute(
            "SELECT device_id, MIN(date), MAX(date), COUNT(*)"
            " FROM daily WHERE device_id IS NOT NULL"
            " GROUP BY device_id ORDER BY MIN(date)").fetchall()
        perangkat = [{"deviceId": r[0], "dari": r[1],
                      "sampai": r[2], "jumlahHari": r[3]}
                     for r in rows]
        fw = conn.execute(
            "SELECT COUNT(*) FROM daily"
            " WHERE firmware_version IS NOT NULL").fetchone()[0]
        return {
            "perangkat": perangkat,
            "firmwareTercatat": int(fw),
            "catatan": (
                "Pergantian perangkat/firmware adalah konteks"
                " kandidat titik perubahan: titik yang berimpit"
                " dengan pergantian perangkat wajib dicurigai"
                " sebagai artefak alat, bukan perubahan tubuh."),
        }
    except Exception:
        return None


def pindai(conn):
    """Pindai titik perubahan pada 6 seri harian dari koneksi
    history.db (pemanggil menjamin read-only/fixture). Tidak
    pernah melempar keluar: kegagalan venv menjadi status
    tersedia=False + alasan (aturan degradasi D108-G)."""
    kosong = {"temuan": [], "kandidatDitahan": []}
    try:
        rows = conn.execute(
            "SELECT date, steps, resting_hr, hrv_last_night,"
            " sleep_seconds/3600.0, stress_avg, bb_max"
            " FROM daily ORDER BY date").fetchall()
    except Exception as e:
        return {"tersedia": False,
                "alasan": f"data harian tidak terbaca: {e}",
                **kosong}
    if not rows:
        return {"tersedia": False,
                "alasan": "tabel harian kosong", **kosong}
    tanggal_semua = [r[0] for r in rows]
    idx = {nama: i + 1 for i, nama in enumerate(SERI)}
    muatan_seri = {}
    tercatat = {}
    for nama in SERI:
        pasangan = [(r[0], r[idx[nama]]) for r in rows
                    if r[idx[nama]] is not None]
        tercatat[nama] = pasangan
        if len(pasangan) >= MIN_TITIK_SERI:
            muatan_seri[nama] = {
                "tanggal": [d for d, _ in pasangan],
                "nilai": [float(v) for _, v in pasangan]}
    hasil = {
        "rentangData": {"dari": tanggal_semua[0],
                        "sampai": tanggal_semua[-1],
                        "jumlahHari": len(tanggal_semua)},
        "aturan": ATURAN_TEKS,
        "catatanSeri": {},
        **kosong,
    }
    for nama in SERI:
        if nama not in muatan_seri:
            hasil["catatanSeri"][nama] = (
                f"hanya {len(tercatat[nama])} titik tercatat "
                f"(< {MIN_TITIK_SERI}) — seri terlalu pendek "
                "untuk dipindai")
    if not muatan_seri:
        hasil["tersedia"] = True
        hasil["catatan"] = ("semua seri terlalu pendek untuk "
                            "dipindai ronde ini")
        return hasil
    try:
        mentah = stat_venv.jalankan(
            _KODE_VENV, {"tanggalSemua": tanggal_semua,
                         "seri": muatan_seri})
    except stat_venv.VenvTidakTersedia as e:
        return {"tersedia": False, "alasan": str(e), **kosong,
                "rentangData": hasil["rentangData"],
                "aturan": ATURAN_TEKS}
    hasil["tersedia"] = True
    hasil["paket"] = {"ruptures": mentah.get("versi")}
    tgl_awal = date.fromisoformat(tanggal_semua[0])
    tgl_akhir = date.fromisoformat(tanggal_semua[-1])
    batas_artefak = tgl_awal + timedelta(days=HARI_ARTEFAK_AWAL - 1)
    for nama, (_kolom, label, satuan, des) in SERI.items():
        if nama not in muatan_seri:
            continue
        konfig = (mentah.get("perSeri") or {}).get(nama, {}) \
            .get("konfigurasi") or {}
        dukungan = {}
        for label_konfig, daftar in konfig.items():
            for t in daftar:
                dukungan.setdefault(t, []).append(label_konfig)
        nilai_per_tgl = dict(tercatat[nama])
        temuan_seri = []
        for t in sorted(dukungan):
            pendukung = sorted(dukungan[t])
            if len(pendukung) < MIN_KONFIG_PENDUKUNG:
                hasil["kandidatDitahan"].append({
                    "seri": nama, "labelSeri": label,
                    "tanggalTitik": t,
                    "konfigurasiPendukung": len(pendukung),
                    "alasan": [
                        f"hanya didukung {len(pendukung)} dari "
                        f"{len(KONFIGURASI)} konfigurasi "
                        f"(ambang >= {MIN_KONFIG_PENDUKUNG})"]})
                continue
            if date.fromisoformat(t) <= batas_artefak:
                hasil["kandidatDitahan"].append({
                    "seri": nama, "labelSeri": label,
                    "tanggalTitik": t,
                    "konfigurasiPendukung": len(pendukung),
                    "alasan": [
                        "titik berada di dalam 7 hari pertama "
                        "data — dicurigai artefak awal perekaman "
                        "(aturan kekokohan D108-G)"]})
                continue
            temuan_seri.append((t, pendukung))
        # Nilai tengah segmen dari nilai TERCATAT asli, dibatasi
        # titik temuan tetangga pada seri yang sama.
        for i, (t, pendukung) in enumerate(temuan_seri):
            dari = temuan_seri[i - 1][0] if i else None
            sampai = (temuan_seri[i + 1][0]
                      if i + 1 < len(temuan_seri) else None)
            sebelum = [v for d, v in tercatat[nama]
                       if (dari is None or d > dari) and d <= t]
            sesudah = [v for d, v in tercatat[nama]
                       if d > t and (sampai is None or d <= sampai)]
            usia = (tgl_akhir - date.fromisoformat(t)).days
            hasil["temuan"].append({
                "seri": nama, "labelSeri": label, "satuan": satuan,
                "tanggalTitik": t,
                "segmenBaruMulai": (
                    date.fromisoformat(t) + timedelta(days=1)
                ).isoformat(),
                "nilaiTengahSebelum": _median(sebelum, des),
                "nilaiTengahSesudah": _median(sesudah, des),
                "jumlahHariSegmenBaru": usia,
                "konfigurasiPendukung": len(pendukung),
                "konfigurasiTotal": len(KONFIGURASI),
                "status": ("sedang dipantau"
                           if usia < MIN_USIA_SEGMEN_MANTAP
                           else "mantap")})
    hasil["temuan"].sort(key=lambda x: (x["tanggalTitik"], x["seri"]))
    hasil["kandidatDitahan"].sort(
        key=lambda x: (x["tanggalTitik"], x["seri"]))
    # WP-6: provenans perangkat sebagai konteks temuan (bila ada).
    _prov = _konteks_provenans(conn)
    if _prov is not None:
        hasil["konteksProvenans"] = _prov
    return hasil


def pindai_db(db_path):
    """pindai() dari path berkas — koneksi HANYA-BACA."""
    import sqlite3
    uri = "file:" + str(db_path) + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    try:
        return pindai(conn)
    finally:
        conn.close()
