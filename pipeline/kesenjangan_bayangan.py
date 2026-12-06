#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-75 tahap bayangan (D164-G) — Indeks kesenjangan
persepsi-vs-terukur, deskriptif, MODE BAYANGAN PENUH.

LATAR (riset Logger Konteks Chat 2026-12-04, dokumen
docs/research/RISET_LOGGER_KONTEKS_CHAT_2026-12-04.md
Bagian 5.2): persepsi dan ukuran adalah dua saluran yang
sah dan sering TIDAK sepakat — tinjauan 56 studi [L8]
menunjukkan ukuran subjektif umumnya tidak berkorelasi
dengan objektif tetapi lebih peka terhadap perubahan
beban; disosiasi dua arah terdokumentasi (merasa pulih
padahal HRV (variabilitas detak jantung) tertekan [L9];
merasa tidur buruk pada tidur objektif yang setara [L10]).
Kesenjangannya sendiri dapat dihitung kode dan menjadi
kelas wawasan deskriptif yang tidak dapat diberikan data
Garmin mana pun.

RUMUS (dinyatakan sebelum hitung):
- z persepsi hari t: nilai `perasaan_pagi` (preset skala
  1–5 di tabel life_events — jurnal konteks harian) hari
  itu, distandarkan terhadap rata-rata & simpangan baku
  seluruh hari perasaan user sendiri.
- z terukur pagi hari t: gabungan tiga komponen pagi yang
  distandarkan terhadap kebiasaan user sendiri —
  z(HRV malam) + z(−detak istirahat) + z(skor tidur) —
  dirata-rata atas komponen yang tersedia hari itu
  (minimal 2 komponen). Tanda diselaraskan: makin tinggi
  = makin baik.
- Indeks kesenjangan hari t = z persepsi − z terukur.
  Klasifikasi deskriptif: <= −1 "persepsi jauh lebih buruk
  dari data"; >= +1 "persepsi jauh lebih baik dari data";
  di antaranya "sejalan". TANPA klaim sebab, TANPA bahasa
  diagnosis — selisih dua saluran, bukan vonis atas
  salah satunya.

BATAS KERAS (pola bayangan proyek):
- HANYA membaca history.db (read-only) dan menulis
  docs/learning/KESENJANGAN_BAYANGAN.json. Tidak menulis
  snapshot, tidak dipanggil jalur sinkron, tidak tampil
  di aplikasi — tahap tampil adalah PERLU KEPUTUSAN.
- Ambang data persepsi: indeks hanya dihitung bila ada
  >= MIN_HARI_PERSEPSI hari perasaan_pagi (distribusi
  rujukan z butuh tumpukan minimal). Di bawah itu status
  dinyatakan apa adanya.

KEADAAN DATA SAAT MODUL DIBANGUN (2026-12-04):
life_events = 0 baris → 0 hari perasaan_pagi. Hasil sah
atas data nyata: "sisi terukur siap & terhitung, sisi
persepsi belum ada — indeks menunggu data persepsi
pertama". Kebenaran jalur hitung dibuktikan lewat UJI
SINTETIS berlabel jelas di basis data sementara (pola
tanam: 10 hari persepsi jauh lebih buruk dari data di
antara 40 hari buatan) — tidak menyentuh history.db.
"""
import json
import math
import sqlite3
import statistics
from datetime import date, timedelta
from pathlib import Path

VERSI = 1
MIN_HARI_PERSEPSI = 8
MIN_KOMPONEN_TERUKUR = 2
BATAS_JAUH = 1.0

AKAR = Path(__file__).resolve().parent
SUBSTRAT = AKAR / "docs" / "learning" / "KESENJANGAN_BAYANGAN.json"

# Komponen terukur pagi: (kolom daily, tanda) — tanda +1
# berarti nilai besar = baik; -1 dibalik.
KOMPONEN = (("hrv_last_night", 1.0), ("resting_hr", -1.0),
            ("sleep_score", 1.0))


def _r2(x):
    return None if x is None else round(float(x), 2)


def _zseri(peta):
    """{tanggal: nilai} -> {tanggal: z} terhadap rata-rata
    & simpangan baku populasi tanggal bernilai. None bila
    < 2 titik atau simpangan 0."""
    vals = [v for v in peta.values() if v is not None]
    if len(vals) < 2:
        return {}
    mu = statistics.fmean(vals)
    sd = statistics.pstdev(vals)
    if sd == 0:
        return {}
    return {t: (v - mu) / sd for t, v in peta.items()
            if v is not None}


def z_terukur(seri):
    """{tanggal: z gabungan pagi} dari seri harian
    {tanggal: {kolom: nilai}}."""
    per_komponen = []
    for kolom, tanda in KOMPONEN:
        peta = {t: (d.get(kolom) if d.get(kolom) is None
                    else tanda * d[kolom])
                for t, d in seri.items()}
        per_komponen.append(_zseri(peta))
    tanggal = set()
    for z in per_komponen:
        tanggal |= set(z)
    out = {}
    for t in tanggal:
        ada = [z[t] for z in per_komponen if t in z]
        if len(ada) >= MIN_KOMPONEN_TERUKUR:
            out[t] = statistics.fmean(ada)
    return out


def seri_harian(conn):
    kolom = [k for k, _ in KOMPONEN]
    sql = "SELECT date, " + ", ".join(kolom) + " FROM daily"
    out = {}
    for baris in conn.execute(sql):
        d = dict(baris)
        out[d.pop("date")] = d
    return out


def perasaan_pagi(conn):
    """{tanggal: nilai perasaan_pagi} dari life_events."""
    try:
        baris = conn.execute(
            "SELECT tanggal, nilai_angka FROM life_events"
            " WHERE tipe_event = 'perasaan_pagi'"
            " AND nilai_angka IS NOT NULL").fetchall()
    except sqlite3.Error:
        return {}
    return {dict(b)["tanggal"]: dict(b)["nilai_angka"]
            for b in baris}


def hitung(conn):
    """Indeks kesenjangan atas koneksi basis data (nyata
    atau sintetis — pemanggil yang melabeli)."""
    seri = seri_harian(conn)
    zt = z_terukur(seri)
    persepsi = perasaan_pagi(conn)
    zp = _zseri(persepsi) if len(persepsi) >= 2 else {}
    tumpang = sorted(set(zp) & set(zt))
    hasil = {
        "n_hari_daily": len(seri),
        "n_hari_terukur_terhitung": len(zt),
        "n_hari_perasaan_pagi": len(persepsi),
        "ambang_hari_perasaan_min": MIN_HARI_PERSEPSI,
    }
    if len(persepsi) < MIN_HARI_PERSEPSI:
        hasil.update({
            "status": "BELUM_ADA_DATA_PERSEPSI_CUKUP",
            "penjelasan": (
                "sisi terukur siap; indeks menunggu hari "
                "perasaan_pagi mencapai ambang minimal "
                f"({len(persepsi)}/{MIN_HARI_PERSEPSI}) — "
                "data persepsi lahir dari pencatatan user "
                "(SI-72/SI-39, keputusan user)"),
            "indeks_per_hari": {},
        })
        return hasil
    per_hari = {}
    for t in tumpang:
        gap = zp[t] - zt[t]
        arah = ("sejalan" if abs(gap) < BATAS_JAUH else
                "persepsi_lebih_buruk" if gap < 0
                else "persepsi_lebih_baik")
        per_hari[t] = {"z_persepsi": _r2(zp[t]),
                       "z_terukur": _r2(zt[t]),
                       "kesenjangan": _r2(gap), "arah": arah}
    gaps = [abs(v["kesenjangan"]) for v in per_hari.values()]
    hasil.update({
        "status": "TERHITUNG_DESKRIPTIF",
        "n_hari_tumpang_tindih": len(per_hari),
        "median_kesenjangan_mutlak": _r2(
            statistics.median(gaps)) if gaps else None,
        "hitungan_arah": {
            a: sum(1 for v in per_hari.values()
                   if v["arah"] == a)
            for a in ("sejalan", "persepsi_lebih_buruk",
                      "persepsi_lebih_baik")},
        "indeks_per_hari": per_hari,
        "catatan_bahasa": "deskriptif bayangan — selisih dua "
                          "saluran yang sah; tanpa klaim "
                          "sebab, tanpa bahasa diagnosis",
    })
    return hasil


# ------------------------------------------------ uji sintetis

def _db_sintetis():
    """Basis data sementara SINTETIS berlabel jelas: 40
    hari buatan; perasaan_pagi ditanam RENDAH (1) pada 10
    hari yang data terukurnya NORMAL-BAIK, dan selaras
    (4–5) pada 30 hari lain. Indeks wajib menandai 10 hari
    tanam itu sebagai persepsi_lebih_buruk."""
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute(
        "CREATE TABLE daily (date TEXT, hrv_last_night REAL,"
        " resting_hr REAL, sleep_score REAL)")
    conn.execute(
        "CREATE TABLE life_events (id INTEGER PRIMARY KEY,"
        " tanggal TEXT, tipe_event TEXT, label TEXT,"
        " nilai_angka REAL, catatan TEXT,"
        " kecualikan_baseline INTEGER, sumber TEXT,"
        " created_at TEXT)")
    awal = date(2026, 1, 1)
    hari_tanam = {2, 6, 10, 14, 18, 22, 26, 30, 34, 38}
    for i in range(40):
        t = (awal + timedelta(days=i)).isoformat()
        # terukur dibuat bervariasi ringan & sehat di semua
        # hari (termasuk hari tanam)
        hrv = 82.0 + (i % 5)
        rhr = 51.0 + (i % 3)
        skor = 84.0 + (i % 4)
        conn.execute("INSERT INTO daily VALUES (?,?,?,?)",
                     (t, hrv, rhr, skor))
        nilai = 1.0 if i in hari_tanam else (4.0 + (i % 2))
        conn.execute(
            "INSERT INTO life_events (tanggal, tipe_event,"
            " label, nilai_angka, catatan,"
            " kecualikan_baseline, sumber, created_at)"
            " VALUES (?,?,?,?,?,?,?,?)",
            (t, "perasaan_pagi", "Perasaan pagi", nilai,
             "SINTETIS — uji jalur hitung SI-75", 0,
             "uji_sintetis", "2026-01-01T00:00:00+07:00"))
    conn.commit()
    return conn, hari_tanam, awal


def uji_sintetis():
    conn, hari_tanam, awal = _db_sintetis()
    try:
        hasil = hitung(conn)
    finally:
        conn.close()
    tertandai = 0
    for i in hari_tanam:
        t = (awal + timedelta(days=i)).isoformat()
        if hasil.get("indeks_per_hari", {}).get(t, {}).get(
                "arah") == "persepsi_lebih_buruk":
            tertandai += 1
    lolos = (hasil.get("status") == "TERHITUNG_DESKRIPTIF"
             and tertandai >= 8)
    return {
        "label": "SINTETIS — data buatan berpola tanam, "
                 "BUKAN data user",
        "pola_tanam": "10 dari 40 hari buatan: perasaan "
                      "pagi rendah (1) padahal data terukur "
                      "normal-baik",
        "hari_tanam_tertandai_persepsi_lebih_buruk":
            tertandai,
        "dari_hari_tanam": len(hari_tanam),
        "hitungan_arah": hasil.get("hitungan_arah"),
        "jalur_hitung_terbukti": bool(lolos),
    }


def main():
    db = AKAR / "history.db"
    conn = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        nyata = hitung(conn)
    finally:
        conn.close()
    substrat = {
        "versi": VERSI,
        "si": "SI-75",
        "mode": "BAYANGAN PENUH — deskriptif, tidak tampil; "
                "tahap tampil PERLU KEPUTUSAN",
        "rumus": "indeks = z(perasaan_pagi) − z gabungan "
                 "pagi terukur (HRV, −detak istirahat, skor "
                 "tidur); jauh bila |indeks| >= 1",
        "data_nyata": nyata,
        "uji_sintetis": uji_sintetis(),
    }
    SUBSTRAT.write_text(
        json.dumps(substrat, indent=2, ensure_ascii=False)
        + "\n", encoding="utf-8")
    print(json.dumps({
        "substrat": str(SUBSTRAT),
        "status_data_nyata": nyata["status"],
        "n_hari_terukur_terhitung":
            nyata["n_hari_terukur_terhitung"],
        "n_hari_perasaan_pagi": nyata["n_hari_perasaan_pagi"],
        "uji_sintetis_lolos": substrat["uji_sintetis"]
        ["jalur_hitung_terbukti"],
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
