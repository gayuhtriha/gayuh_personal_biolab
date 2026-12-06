#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-38 tahap pengukuran (D150-G) — kalibrasi laju dasar
peringatan Radar Anomali atas data user sendiri.

LATAR (riset peningkatan wawasan 2026-12-03, Celah 8;
Alavi dkk. 2024 [W9], TemPredict [W10]): peringatan deviasi
tanpa kalibrasi laju dasar menyesatkan — pada sistem riset
terbaik pun presisi hanya ±42% pada recall 75%, dan pada
kejadian harian yang langka nilai prediktif positif bisa
sangat kecil. Radar proyek tidak pernah diukur: seberapa
sering status pantau/waspada muncul pada 64 hari data, dan
berapa yang diikuti kejadian tercatat.

TAHAP INI PENGUKURAN SAJA (label LANGSUNG riset): modul ini
menghitung ulang status radar untuk SETIAP tanggal di
history.db memakai fungsi radar sendiri
(radar_anomali.sinyal_untuk_tanggal + ambang status yang
sama dengan blok terbit), lalu menghitung berapa peringatan
yang diikuti kejadian tercatat dalam jendela [D, D+2]:
(a) baris life_events, (b) baris health_records (lab),
(c) aktivitas apa pun, (d) hari aktivitas berat (total
>= 90 menit — ambang kelompok beban proyek yang sama).
Hasil ditulis sebagai dokumen pengukuran + substrat
(docs/research/PENGUKURAN_RADAR_SI38_2026-12-03.md dan
docs/learning/RADAR_KALIBRASI.json).

YANG TIDAK DILAKUKAN tahap ini: label tampil frekuensi di
aplikasi (tahap PERLU KEPUTUSAN SI-38 — janji tampilan);
mengubah ambang/sinyal radar; klaim deteksi penyakit apa
pun (radar tetap deskriptif "di luar kebiasaanmu").
life_events dan health_records user saat ini KOSONG —
pengukuran mencatatnya apa adanya: laju "diikuti kejadian
jurnal/lab" adalah 0 dari basis yang memang belum terisi,
bukan bukti radar salah.
"""
import json
import sqlite3
from datetime import date, timedelta
from pathlib import Path

import radar_anomali as _radar

VERSI = 1
JENDELA_HARI = 2
AMBANG_BERAT_MENIT = 90.0

SUBSTRAT = (Path(__file__).resolve().parent / "docs" / "learning"
            / "RADAR_KALIBRASI.json")


def _geser(tgl, hari):
    y, m, d = (int(p) for p in tgl.split("-"))
    return (date(y, m, d) + timedelta(days=hari)).isoformat()


def _r2(x):
    return None if x is None else round(float(x), 2)


def hitung_kalibrasi(conn, cfg):
    """Ukur laju dasar peringatan radar atas seluruh tanggal
    daily. Murni baca."""
    tanggal = [r[0] for r in conn.execute(
        "SELECT date FROM daily ORDER BY date")]
    if not tanggal:
        return {"versi": VERSI, "rentangData": None}
    awal = date.fromisoformat(tanggal[0]) - timedelta(days=45)
    nadir_map = _radar._semua_nadir(
        conn, awal, date.fromisoformat(tanggal[-1]))
    akt_menit = {}
    for tgl, menit in conn.execute(
            "SELECT substr(start_local,1,10), "
            "SUM(duration_seconds)/60.0 FROM activities "
            "WHERE deleted_in_garmin IS NULL "
            "OR deleted_in_garmin = 0 GROUP BY 1"):
        akt_menit[tgl] = menit or 0.0
    tgl_aktivitas = set(akt_menit)
    tgl_berat = {t for t, m in akt_menit.items()
                 if m >= AMBANG_BERAT_MENIT}
    try:
        tgl_life = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events")}
        n_life = conn.execute(
            "SELECT COUNT(*) FROM life_events").fetchone()[0]
    except sqlite3.Error:
        tgl_life, n_life = set(), 0
    try:
        tgl_lab = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM health_records")}
        n_lab = conn.execute(
            "SELECT COUNT(*) FROM health_records").fetchone()[0]
    except sqlite3.Error:
        tgl_lab, n_lab = set(), 0

    def ada_dalam_jendela(himpunan, t):
        return any(_geser(t, k) in himpunan
                   for k in range(JENDELA_HARI + 1))

    per_tanggal = []
    for t in tanggal:
        hasil_sinyal = _radar.sinyal_untuk_tanggal(
            conn, t, nadir_map)
        # Koreksi D154-G (temuan lintas-butir SI-44):
        # _beban_kemarin mengembalikan tuple (nilai, boolean,
        # label); bool(tuple) selalu True sehingga dulu semua
        # hari dianggap berkonteks berat dan waspada tak
        # pernah tercapai (tercatat 48/16/0). Buka tuple dan
        # pakai elemen boolean-nya — semantik yang sama
        # dengan radar_anomali.compute_block terbit.
        _beban_nilai, berat_kemarin, _sumber_beban = \
            _radar._beban_kemarin(conn, cfg,
                                  date.fromisoformat(t))
        n_aktif = hasil_sinyal["jumlahAktif"]
        status = _radar.status_dari(n_aktif, berat_kemarin)
        per_tanggal.append({
            "tanggal": t, "jumlahSinyal": n_aktif,
            "sinyal": [k for k, v
                       in hasil_sinyal["sinyal"].items() if v],
            "status": status,
            "bebanBeratKemarin": bool(berat_kemarin),
            "diikutiAktivitas": ada_dalam_jendela(
                tgl_aktivitas, t),
            "diikutiAktivitasBerat": ada_dalam_jendela(
                tgl_berat, t),
            "diikutiLifeEvent": ada_dalam_jendela(tgl_life, t),
            "diikutiLab": ada_dalam_jendela(tgl_lab, t),
        })
    n_hari = len(per_tanggal)
    pantau = [p for p in per_tanggal if p["status"] == "pantau"]
    waspada = [p for p in per_tanggal if p["status"] == "waspada"]
    peringatan = pantau + waspada

    def laju(daftar):
        if not daftar:
            return None
        return round(len(daftar) / n_hari * 30, 1)

    def ikuti(daftar, kunci):
        return sum(1 for p in daftar if p[kunci])

    def ringkas_status(daftar, nama):
        return {
            "status": nama, "jumlah": len(daftar),
            "lajuPer30Hari": laju(daftar),
            "diikutiAktivitas": ikuti(daftar, "diikutiAktivitas"),
            "diikutiAktivitasBerat": ikuti(
                daftar, "diikutiAktivitasBerat"),
            "diikutiLifeEvent": ikuti(daftar, "diikutiLifeEvent"),
            "diikutiLab": ikuti(daftar, "diikutiLab"),
            "diikutiKejadianTercatatApaPun": sum(
                1 for p in daftar
                if p["diikutiAktivitas"] or p["diikutiLifeEvent"]
                or p["diikutiLab"]),
        }

    per_bulan = {}
    for p in per_tanggal:
        b = per_bulan.setdefault(p["tanggal"][:7], {
            "hari": 0, "pantau": 0, "waspada": 0})
        b["hari"] += 1
        if p["status"] in ("pantau", "waspada"):
            b[p["status"]] += 1
    # Laju dasar jendela (pembanding wajib, kejujuran
    # pengukuran): berapa persen SEMUA hari dan hari TENANG
    # yang juga "diikuti aktivitas" pada jendela yang sama.
    # Tanpa pembanding ini angka ikutan peringatan tampak
    # berarti padahal jendelanya lebar dan aktivitas sering.
    tenang = [p for p in per_tanggal if p["status"] == "tenang"]

    def persen(daftar, kunci):
        if not daftar:
            return None
        return round(100.0 * sum(1 for p in daftar if p[kunci])
                     / len(daftar), 1)

    laju_dasar = {
        "semuaHariDiikutiAktivitasPersen": persen(
            per_tanggal, "diikutiAktivitas"),
        "hariTenangDiikutiAktivitasPersen": persen(
            tenang, "diikutiAktivitas"),
        "semuaHariDiikutiAktivitasBeratPersen": persen(
            per_tanggal, "diikutiAktivitasBerat"),
        "catatan": ("Pada data ini aktivitas tercatat pada "
                    "hampir separuh hari dan jendela ikutan 3 "
                    "hari, sehingga 'diikuti aktivitas' terjadi "
                    "pada hampir semua hari apa pun statusnya "
                    "— angka ikutan aktivitas TIDAK dapat "
                    "dibaca sebagai bukti radar memprediksi "
                    "apa pun."),
    }
    return {
        "versi": VERSI,
        "mode": "pengukuran",
        "tampilKeUser": False,
        "usulan": "SI-38 tahap pengukuran (D150-G)",
        "rentangData": {"dari": tanggal[0], "sampai": tanggal[-1],
                        "jumlahHari": n_hari},
        "metode": {
            "status": ("dihitung ulang per tanggal dengan "
                       "fungsi sinyal + ambang status radar "
                       "sendiri (radar_anomali); >= 2 sinyal "
                       "tanpa olahraga berat kemarin = waspada; "
                       ">= 1 sinyal = pantau; 0 = tenang"),
            "jendelaIkutan": (f"[D, D+{JENDELA_HARI}] — kejadian "
                              "pada hari peringatan atau dua "
                              "hari sesudahnya"),
            "aktivitasBerat": (f"total aktivitas >= "
                               f"{AMBANG_BERAT_MENIT:g} menit "
                               "dalam sehari (ambang kelompok "
                               "beban proyek)"),
            "sumberKejadian": ("life_events (jurnal konteks), "
                               "health_records (lab), activities "
                               "(aktivitas tercatat)"),
        },
        "basisKejadian": {
            "barisLifeEvents": n_life,
            "barisHealthRecords": n_lab,
            "hariBeraktivitas": len(tgl_aktivitas),
            "hariAktivitasBerat": len(tgl_berat),
        },
        "ringkasan": {
            "hariTenang": sum(1 for p in per_tanggal
                              if p["status"] == "tenang"),
            "pantau": ringkas_status(pantau, "pantau"),
            "waspada": ringkas_status(waspada, "waspada"),
            "peringatanGabungan": ringkas_status(
                peringatan, "pantau+waspada"),
        },
        "perBulan": per_bulan,
        "lajuDasarJendela": laju_dasar,
        "perTanggal": per_tanggal,
        "catatan": ("Pengukuran laju dasar saja — BUKAN label "
                    "tampil (tahap label SI-38 = keputusan "
                    "user) dan BUKAN penilaian medis. "
                    "life_events dan health_records kosong pada "
                    "data ini, jadi laju ikutan jurnal/lab = 0 "
                    "dari basis yang belum terisi."),
    }


def jalankan_dan_catat(conn, cfg, path=SUBSTRAT):
    """Hitung + tulis hasil pengukuran ke substrat belajar."""
    hasil = hitung_kalibrasi(conn, cfg)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    import config_store
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h = jalankan_dan_catat(_conn, config_store.read_config())
    finally:
        _conn.close()
    _r = _h["ringkasan"]["peringatanGabungan"]
    print(f"Kalibrasi radar: {_h['rentangData']['jumlahHari']} "
          f"hari; peringatan {_r['jumlah']} "
          f"({_r['lajuPer30Hari']}/30 hari); diikuti aktivitas "
          f"{_r['diikutiAktivitas']}, jurnal "
          f"{_r['diikutiLifeEvent']}, lab {_r['diikutiLab']}; "
          f"tercatat di {SUBSTRAT}")
