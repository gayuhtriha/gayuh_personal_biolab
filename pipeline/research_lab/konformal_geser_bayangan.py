#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-67 + SI-68 tahap bayangan — pengukuran cakupan konformal
(jaminan cakupan prediksi) atas skor radar proyek sendiri.

PENANGGUNG JAWAB: Computation (agen perhitungan) +
Verification Gate (agen gerbang verifikasi), Gayuh BioLab
Graph (SALINAN). Perintah user 2026-12-04 11:38 WIB:
jalankan tahap LANGSUNG SI-67 dan tahap bayangan LANGSUNG
SI-68. Modul ini BAYANGAN/PENGUKURAN SAJA: prosedur
kalibrasi resmi tidak berubah, ambang tidak berubah,
snapshot tidak diterbitkan ulang.

GLOS ISTILAH (bahasa awam):
- "konformal" = cara membungkus sebuah skor dengan jaminan
  cakupan: dari sekumpulan hari pembanding (set kalibrasi)
  dihitung batas atas (kuantil konformal) sedemikian rupa
  sehingga, bila hari-hari dapat dipertukarkan, sekitar
  90% hari baru skornya berada di bawah batas itu.
- "skor" = skor ketidakwajaran radar proyek (definisi
  konformal_radar.py: simpangan arah-anomali terbesar di
  antara sinyal radar hari itu). GARIS MERAH SI-68
  terpenuhi: skor hanya dari baseline deskriptif
  deterministik proyek sendiri — fungsi yang sama persis
  dengan substrat SI-44 (konformal_radar.kumpulkan_skor).
- "tertutup" = skor hari evaluasi berada di bawah atau
  sama dengan batas kuantil set kalibrasinya.
- "cakupan empiris" = fraksi hari evaluasi yang tertutup.
  Target nominal 90% (q = 0,10).

JENIS HARI (kovariat; definisi proyek, dinyatakan sebelum
jalan):
- kerja vs akhir pekan: Senin–Jumat = kerja, Sabtu–Minggu
  = akhir pekan (pola yang sama dengan completeness.py dan
  wave1_features.py proyek).
- latihan vs istirahat: latihan = ada aktivitas tercatat
  pada tanggal itu sendiri di tabel activities (baris yang
  tidak dihapus di Garmin); selain itu istirahat.
- malam lengkap vs tidak: lengkap = status_malam pada
  tabel completeness bernilai LENGKAP; selain itu tidak
  (pada data ini hanya 2026-10-01 dan 2026-10-13 yang
  tidak lengkap — keduanya di luar jendela evaluasi SI-67,
  jadi perincian cakupan "malam tidak lengkap" ber-n 0 dan
  dinyatakan apa adanya).
Kombinasi ketiganya memberi 8 kombo jenis hari.

KUANTIL KONFORMAL (tak berbobot): skor kalibrasi diurutkan
naik s(1) <= ... <= s(n); batas = s(k) dengan
k = ceil((n+1) x 0,90); bila k > n batas = tak hingga
(hari selalu tertutup). Ini koreksi sampel-berhingga baku
metode konformal belah (split conformal).

KUANTIL KONFORMAL TERBOBOT (SI-68 varian ii): skor
diurutkan naik beserta bobotnya; batas = skor terkecil
yang jumlah bobot kumulatifnya mencapai
0,90 x (total bobot kalibrasi + bobot uji), dengan bobot
uji = 1,0 (bobot maksimum yang bisa dimiliki satu hari:
paling mirip + paling baru). Bila tak tercapai, batas =
tak hingga. Bobot satu hari kalibrasi c untuk hari
evaluasi t: w = ((1 + jumlah dimensi jenis yang cocok
antara c dan t) / 4) x 0,97^(umur c dalam hari sebelum t).
Suku pertama adalah kemiripan kovariat (0,25 bila tak ada
yang cocok s.d. 1,0 bila ketiganya cocok); suku kedua
adalah peluruhan kebaruan (hari kemarin berbobot penuh
nyaris, hari 30 hari lalu berbobot 0,97^30 = 0,40).
Catatan kejujuran: ini operasionalisasi "pembobotan
kemiripan kovariat" sesuai rumusan tahap bayangan pada
perintah; ia BUKAN implementasi harfiah jarak optimal
transport [C11] — yang diukur di sini adalah apakah
pembobotan kemiripan+kebaruan memperbaiki cakupan pada
jendela bergeser data proyek, apa adanya.

KRITERIA VONIS — DINYATAKAN DI SINI, SEBELUM JALAN:
- SI-67: cara BERAGAM dinyatakan LEBIH BAIK hanya bila
  |cakupan beragam - 90%| lebih kecil dari
  |cakupan kronologis - 90%| dengan selisih >= 2,0 poin
  persen. Selain itu vonisnya "tidak terbukti lebih
  baik". Keduanya hasil sah.
- SI-68: tidak ada vonis menang/kalah yang dijanjikan;
  yang dilaporkan adalah cakupan terukur tiap varian pada
  tiap jendela yang dinyatakan sebelum jalan (blok bulan
  Oktober/November/Desember pada evaluasi asal-bergulir,
  dan evaluasi lintas-rezim: hari Desember dinilai dengan
  kalibrasi Oktober+November saja). Jaminan cakupan di
  luar yang terukur TIDAK dijanjikan.

PARAMETER TETAP (dinyatakan sebelum jalan):
- SI-67: hari evaluasi = hari berskor dengan >= 20 hari
  berskor sebelumnya; ukuran set kalibrasi TETAP 20 dari
  hari-hari sebelumnya saja; cara ACAK diundi berbenih
  20261204 sebanyak 500 pengulangan per hari evaluasi
  (syarat perintah: >= 200).
- SI-68 asal-bergulir: hari evaluasi = hari berskor
  dengan >= 14 hari berskor sebelumnya (lantai yang sama
  dengan varian berurutan SI-44); ketiga varian dinilai
  pada himpunan hari evaluasi yang sama persis.
- SI-68 lintas-rezim: set kalibrasi beku = semua hari
  berskor sebelum 2026-12-01 (Oktober+November); varian
  JENDELA PENDEK memakai 14 hari terakhir dari set beku
  itu (2026-11-17..2026-11-30); hari evaluasi = semua
  hari berskor Desember (2026-12-01..2026-12-04).

YANG TIDAK DILAKUKAN: mengubah modul pipeline apa pun,
prosedur kalibrasi resmi, ambang, atau snapshot. Modul
ini hanya membaca history.db dan menulis dua substrat
pengukuran bayangan.
"""
import json
import math
import random
import sqlite3
from datetime import date
from pathlib import Path

import konformal_radar as _kr

VERSI = 1
ALPHA = 0.10
TARGET = 0.90

# --- Parameter SI-67 (dinyatakan sebelum jalan) ---
SI67_UKURAN_SET = 20
SI67_MIN_SEBELUMNYA = 20
SI67_REP_ACAK = 500
SI67_BENIH = 20261204
SI67_SELISIH_MIN_POIN = 2.0

# --- Parameter SI-68 (dinyatakan sebelum jalan) ---
SI68_MIN_SEBELUMNYA = 14
SI68_JENDELA_PENDEK = 14
SI68_PELURUHAN = 0.97
SI68_BOBOT_UJI = 1.0
SI68_BATAS_REZIM = "2026-12-01"

DASAR_DIR = Path(__file__).resolve().parent.parent  # WP-3: akar proyek
SUBSTRAT_SI67 = (DASAR_DIR / "docs" / "learning"
                 / "KONFORMAL_KERAGAMAN_BAYANGAN.json")
SUBSTRAT_SI68 = (DASAR_DIR / "docs" / "learning"
                 / "KONFORMAL_GESER_BAYANGAN.json")


# ----------------------------------------------------------------
# Jenis hari
# ----------------------------------------------------------------
def kumpulkan_jenis_hari(conn):
    """Jenis hari per tanggal daily: kerja/akhir pekan,
    latihan/istirahat, malam lengkap/tidak + kombo."""
    tgl_aktivitas = {r[0] for r in conn.execute(
        "SELECT DISTINCT substr(start_local,1,10) FROM activities "
        "WHERE deleted_in_garmin IS NULL OR deleted_in_garmin = 0")}
    status_malam = {}
    try:
        status_malam = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status_malam FROM completeness")}
    except sqlite3.Error:
        status_malam = {}
    hasil = {}
    for (t,) in conn.execute("SELECT date FROM daily ORDER BY date"):
        d = date.fromisoformat(t)
        kerja = d.weekday() < 5
        latihan = t in tgl_aktivitas
        lengkap = status_malam.get(t) == "LENGKAP"
        hasil[t] = {
            "kerja": kerja,
            "latihan": latihan,
            "malamLengkap": lengkap,
            "kombo": "{}|{}|{}".format(
                "kerja" if kerja else "pekan",
                "latihan" if latihan else "istirahat",
                "lengkap" if lengkap else "tidak"),
        }
    return hasil


def kumpulkan_hari(conn, cfg):
    """Skor radar (fungsi SI-44 yang sama) + jenis hari,
    hanya hari berskor, kronologis."""
    baris = _kr.kumpulkan_skor(conn, cfg)
    jenis = kumpulkan_jenis_hari(conn)
    hari = []
    for b in baris:
        if b["skor"] is None:
            continue
        h = {"tanggal": b["tanggal"], "skor": b["skor"],
             "statusRadar": b["statusRadar"]}
        h.update(jenis[b["tanggal"]])
        hari.append(h)
    return hari, baris


# ----------------------------------------------------------------
# Kuantil konformal
# ----------------------------------------------------------------
def kuantil_konformal(skor_kalibrasi, alpha=ALPHA):
    """Batas kuantil konformal tak berbobot (lihat docstring
    modul). Mengembalikan float atau math.inf."""
    s = sorted(skor_kalibrasi)
    n = len(s)
    if n == 0:
        return math.inf
    k = math.ceil((n + 1) * (1.0 - alpha))
    if k > n:
        return math.inf
    return float(s[k - 1])


def _bobot_kemiripan(hari_kal, hari_eval):
    """Bobot kemiripan kovariat + peluruhan kebaruan
    (rumus dinyatakan di docstring modul)."""
    cocok = sum(1 for kunci in ("kerja", "latihan", "malamLengkap")
                if hari_kal[kunci] == hari_eval[kunci])
    umur = (date.fromisoformat(hari_eval["tanggal"])
            - date.fromisoformat(hari_kal["tanggal"])).days
    return ((1.0 + cocok) / 4.0) * (SI68_PELURUHAN ** umur)


def kuantil_terbobot(pasangan, alpha=ALPHA, bobot_uji=SI68_BOBOT_UJI):
    """pasangan: list (skor, bobot). Batas kuantil konformal
    terbobot (lihat docstring modul)."""
    if not pasangan:
        return math.inf
    urut = sorted(pasangan, key=lambda x: x[0])
    total = sum(w for _s, w in urut)
    ambang_massa = (1.0 - alpha) * (total + bobot_uji)
    kumulatif = 0.0
    for skor, w in urut:
        kumulatif += w
        if kumulatif >= ambang_massa:
            return float(skor)
    return math.inf


def _tertutup(skor, batas):
    return skor <= batas


def _r4(x):
    return None if x is None else round(float(x), 4)


def _r2(x):
    return None if x is None else round(float(x), 2)


def _batas_json(batas):
    """Batas untuk substrat: angka, atau teks 'tak hingga'."""
    return "tak hingga" if math.isinf(batas) else round(float(batas), 3)


# ----------------------------------------------------------------
# SI-67 — pemilihan set kalibrasi
# ----------------------------------------------------------------
def pilih_kronologis(pool, ukuran=SI67_UKURAN_SET):
    """(a) KRONOLOGIS: ukuran hari terakhir sebelum t."""
    return list(pool[-ukuran:])


def pilih_beragam(pool, ukuran=SI67_UKURAN_SET):
    """(b) BERAGAM: pemilihan rakus (greedy) — selama masih
    ada kombo jenis hari di pool yang belum terwakili di
    pilihan, ambil dari kombo yang belum terwakili itu
    (pilihan pertama: kombo paling langka di pool; sesudah
    itu: skor paling jauh dari skor-skor yang sudah
    terpilih); bila semua kombo pool sudah terwakili, isi
    sisa slot dengan titik-terjauh atas skor (jarak
    minimum ke pilihan terbesar). Seri selalu dipatahkan
    oleh tanggal paling awal. Deterministik."""
    sisa = list(pool)
    terpilih = []
    hitung_kombo_pool = {}
    for h in pool:
        hitung_kombo_pool[h["kombo"]] = \
            hitung_kombo_pool.get(h["kombo"], 0) + 1
    while len(terpilih) < ukuran and sisa:
        kombo_terwakili = {h["kombo"] for h in terpilih}
        belum = [h for h in sisa
                 if h["kombo"] not in kombo_terwakili]
        kandidat = belum if belum else list(sisa)
        if not terpilih:
            pick = min(kandidat,
                       key=lambda h: (hitung_kombo_pool[h["kombo"]],
                                      h["tanggal"]))
        else:
            def jarak_min(h):
                return min(abs(h["skor"] - p["skor"])
                           for p in terpilih)
            pick = min(kandidat,
                       key=lambda h: (-jarak_min(h), h["tanggal"]))
        terpilih.append(pick)
        sisa.remove(pick)
    return terpilih


def _ringkas_cakupan(rekaman, kunci_tertutup="tertutup"):
    """rekaman: list dict berisi kunci_tertutup (bool) dan
    'batas'. Mengembalikan n, tertutup, cakupan persen."""
    n = len(rekaman)
    t = sum(1 for r in rekaman if r[kunci_tertutup])
    hingga = [r["batas"] for r in rekaman
              if not math.isinf(r["batas"])]
    return {
        "hariEvaluasi": n,
        "tertutup": t,
        "cakupanPersen": (None if n == 0 else _r2(100.0 * t / n)),
        "kuantilRataRata": (
            None if not hingga
            else _r4(sum(hingga) / len(hingga))),
        "kuantilTakHingga": n - len(hingga),
    }


def _cakupan_per_jenis(rekaman):
    """Cakupan per dimensi jenis hari EVALUASI."""
    dimensi = [("kerja", True, "hari kerja"),
               ("kerja", False, "akhir pekan"),
               ("latihan", True, "hari latihan"),
               ("latihan", False, "hari istirahat"),
               ("malamLengkap", True, "malam lengkap"),
               ("malamLengkap", False, "malam tidak lengkap")]
    hasil = {}
    for kunci, nilai, label in dimensi:
        sub = [r for r in rekaman if r["jenis"][kunci] == nilai]
        n = len(sub)
        t = sum(1 for r in sub if r["tertutup"])
        hasil[label] = {
            "hariEvaluasi": n, "tertutup": t,
            "cakupanPersen": (None if n == 0
                              else _r2(100.0 * t / n))}
    return hasil


def hitung_si67(hari):
    """Evaluasi asal-bergulir SI-67 atas hari berskor."""
    per_tanggal = []
    rek_krono, rek_beragam = [], []
    # ACAK: akumulasi per hari evaluasi + per kelompok jenis.
    acak_per_hari = []
    rng = random.Random(SI67_BENIH)
    for idx, ev in enumerate(hari):
        if idx < SI67_MIN_SEBELUMNYA:
            continue
        pool = hari[:idx]
        set_krono = pilih_kronologis(pool)
        set_beragam = pilih_beragam(pool)
        batas_k = kuantil_konformal([h["skor"] for h in set_krono])
        batas_b = kuantil_konformal([h["skor"] for h in set_beragam])
        tertutup_k = _tertutup(ev["skor"], batas_k)
        tertutup_b = _tertutup(ev["skor"], batas_b)
        # ACAK: REP pengulangan undian berbenih.
        batas_rep, tertutup_rep = [], 0
        for _ in range(SI67_REP_ACAK):
            contoh = rng.sample(pool, SI67_UKURAN_SET)
            b = kuantil_konformal([h["skor"] for h in contoh])
            batas_rep.append(b)
            tertutup_rep += 1 if _tertutup(ev["skor"], b) else 0
        frac_acak = tertutup_rep / SI67_REP_ACAK
        batas_acak_rata = sum(batas_rep) / len(batas_rep)
        jenis_ev = {k: ev[k] for k in
                    ("kerja", "latihan", "malamLengkap")}
        rek_krono.append({"jenis": jenis_ev, "tertutup": tertutup_k,
                          "batas": batas_k})
        rek_beragam.append({"jenis": jenis_ev,
                            "tertutup": tertutup_b, "batas": batas_b})
        acak_per_hari.append({"jenis": jenis_ev,
                              "fraksiTertutup": frac_acak,
                              "batasRataRata": batas_acak_rata})
        per_tanggal.append({
            "tanggal": ev["tanggal"], "skor": ev["skor"],
            "kombo": ev["kombo"],
            "komboKalibrasiKronologis": sorted(
                {h["kombo"] for h in set_krono}),
            "jumlahKomboKronologis": len(
                {h["kombo"] for h in set_krono}),
            "komboKalibrasiBeragam": sorted(
                {h["kombo"] for h in set_beragam}),
            "jumlahKomboBeragam": len(
                {h["kombo"] for h in set_beragam}),
            "kuantilKronologis": _batas_json(batas_k),
            "tertutupKronologis": tertutup_k,
            "kuantilBeragam": _batas_json(batas_b),
            "tertutupBeragam": tertutup_b,
            "acakFraksiTertutup": _r4(frac_acak),
            "acakKuantilRataRata": _r4(batas_acak_rata),
        })
    ring_k = _ringkas_cakupan(rek_krono)
    ring_b = _ringkas_cakupan(rek_beragam)
    n_ev = len(acak_per_hari)
    cak_acak = (None if n_ev == 0 else _r2(
        100.0 * sum(a["fraksiTertutup"] for a in acak_per_hari) / n_ev))
    ring_a = {
        "hariEvaluasi": n_ev,
        "pengulanganPerHari": SI67_REP_ACAK,
        "benih": SI67_BENIH,
        "cakupanPersenRataRata": cak_acak,
        "kuantilRataRata": (None if n_ev == 0 else _r4(
            sum(a["batasRataRata"] for a in acak_per_hari) / n_ev)),
    }

    def per_jenis_acak():
        dimensi = [("kerja", True, "hari kerja"),
                   ("kerja", False, "akhir pekan"),
                   ("latihan", True, "hari latihan"),
                   ("latihan", False, "hari istirahat"),
                   ("malamLengkap", True, "malam lengkap"),
                   ("malamLengkap", False, "malam tidak lengkap")]
        hasil = {}
        for kunci, nilai, label in dimensi:
            sub = [a for a in acak_per_hari
                   if a["jenis"][kunci] == nilai]
            hasil[label] = {
                "hariEvaluasi": len(sub),
                "cakupanPersenRataRata": (
                    None if not sub else _r2(
                        100.0 * sum(a["fraksiTertutup"]
                                    for a in sub) / len(sub)))}
        return hasil

    jarak_k = abs(ring_k["cakupanPersen"] - TARGET * 100.0)
    jarak_b = abs(ring_b["cakupanPersen"] - TARGET * 100.0)
    selisih = _r2(jarak_k - jarak_b)
    lebih_baik = (ring_b["cakupanPersen"] is not None
                  and jarak_b < jarak_k
                  and selisih >= SI67_SELISIH_MIN_POIN)
    vonis = ("LEBIH BAIK" if lebih_baik
             else "tidak terbukti lebih baik")
    return {
        "versi": VERSI,
        "mode": "pengukuran bayangan",
        "tampilKeUser": False,
        "usulan": "SI-67 tahap ukur LANGSUNG",
        "targetCakupanPersen": TARGET * 100.0,
        "kriteriaDinyatakanSebelumJalan": (
            "Cara BERAGAM dinyatakan LEBIH BAIK hanya bila "
            "|cakupan beragam - 90%| lebih kecil dari "
            "|cakupan kronologis - 90%| dengan selisih "
            ">= 2,0 poin persen; selain itu vonisnya "
            "'tidak terbukti lebih baik'."),
        "parameter": {
            "ukuranSetKalibrasi": SI67_UKURAN_SET,
            "minimumHariSebelumnya": SI67_MIN_SEBELUMNYA,
            "pengulanganAcakPerHari": SI67_REP_ACAK,
            "benihAcak": SI67_BENIH,
            "kuantil": ("k = ceil((n+1) x 0,90) pada skor "
                        "kalibrasi terurut naik; tertutup = "
                        "skor evaluasi <= batas"),
        },
        "rentangEvaluasi": {
            "dari": per_tanggal[0]["tanggal"] if per_tanggal else None,
            "sampai": (per_tanggal[-1]["tanggal"]
                       if per_tanggal else None),
            "hariEvaluasi": n_ev,
        },
        "ringkasan": {
            "kronologis": ring_k,
            "beragam": ring_b,
            "acak": ring_a,
            "komboKalibrasiRataRata": {
                "kronologis": (None if not per_tanggal else _r2(
                    sum(p["jumlahKomboKronologis"]
                        for p in per_tanggal) / len(per_tanggal))),
                "beragam": (None if not per_tanggal else _r2(
                    sum(p["jumlahKomboBeragam"]
                        for p in per_tanggal) / len(per_tanggal))),
            },
        },
        "cakupanPerJenisHariEvaluasi": {
            "kronologis": _cakupan_per_jenis(rek_krono),
            "beragam": _cakupan_per_jenis(rek_beragam),
            "acak": per_jenis_acak(),
        },
        "vonis": {
            "jarakKronologisKeTargetPoin": _r2(jarak_k),
            "jarakBeragamKeTargetPoin": _r2(jarak_b),
            "selisihJarakPoin": selisih,
            "ambangSelisihPoin": SI67_SELISIH_MIN_POIN,
            "kesimpulan": vonis,
        },
        "perTanggal": per_tanggal,
        "catatan": (
            "Satu hari evaluasi bernilai 100/44 = 2,27 poin "
            "persen cakupan, jadi ambang vonis 2,0 poin lebih "
            "halus daripada butir data terkecil — vonis "
            "dibaca dengan kehati-hatian itu. Hari evaluasi "
            "2026-12-04 adalah hari berjalan (data hari itu "
            "belum final pada saat pengukuran). Skor dihitung "
            "ulang dari history.db saat modul dijalankan "
            "dengan fungsi SI-44 yang sama; skor 2026-12-02 "
            "dapat berbeda dari substrat SI-44 beku karena "
            "baseline turunan di basis data telah disegarkan "
            "sinkron sesudahnya."),
    }


# ----------------------------------------------------------------
# SI-68 — varian tahan-geser
# ----------------------------------------------------------------
def _batas_varian(pool, ev):
    """Tiga batas varian SI-68 untuk satu hari evaluasi."""
    batas_dasar = kuantil_konformal([h["skor"] for h in pool])
    batas_bobot = kuantil_terbobot(
        [(h["skor"], _bobot_kemiripan(h, ev)) for h in pool])
    batas_pendek = kuantil_konformal(
        [h["skor"] for h in pool[-SI68_JENDELA_PENDEK:]])
    return {"dasar": batas_dasar, "bobotKemiripan": batas_bobot,
            "jendelaPendek": batas_pendek}


def _ringkas_varian(rekaman):
    """rekaman: list dict {varian: bool tertutup, batas per
    varian di kunci 'batas'}. Ringkasan per varian."""
    hasil = {}
    for varian in ("dasar", "bobotKemiripan", "jendelaPendek"):
        n = len(rekaman)
        t = sum(1 for r in rekaman if r[varian])
        batas = [r["batas"][varian] for r in rekaman]
        hingga = [b for b in batas if not math.isinf(b)]
        hasil[varian] = {
            "hariEvaluasi": n, "tertutup": t,
            "cakupanPersen": (None if n == 0
                              else _r2(100.0 * t / n)),
            "kuantilRataRata": (
                None if not hingga
                else _r4(sum(hingga) / len(hingga))),
            "kuantilTakHingga": n - len(hingga),
        }
    return hasil


def hitung_si68(hari):
    """Evaluasi asal-bergulir + lintas-rezim SI-68."""
    per_tanggal = []
    rekaman = []
    for idx, ev in enumerate(hari):
        if idx < SI68_MIN_SEBELUMNYA:
            continue
        pool = hari[:idx]
        batas = _batas_varian(pool, ev)
        baris = {"tanggal": ev["tanggal"], "skor": ev["skor"],
                 "kombo": ev["kombo"], "bulan": ev["tanggal"][:7],
                 "ukuranKalibrasiDasar": len(pool),
                 "batas": batas}
        for varian, b in batas.items():
            baris[varian] = _tertutup(ev["skor"], b)
        rekaman.append(baris)
        per_tanggal.append({
            "tanggal": ev["tanggal"], "skor": ev["skor"],
            "kombo": ev["kombo"],
            "ukuranKalibrasiDasar": len(pool),
            "kuantilDasar": _batas_json(batas["dasar"]),
            "tertutupDasar": baris["dasar"],
            "kuantilBobotKemiripan": _batas_json(
                batas["bobotKemiripan"]),
            "tertutupBobotKemiripan": baris["bobotKemiripan"],
            "kuantilJendelaPendek": _batas_json(
                batas["jendelaPendek"]),
            "tertutupJendelaPendek": baris["jendelaPendek"],
        })
    per_bulan = {}
    for bulan in sorted({r["bulan"] for r in rekaman}):
        per_bulan[bulan] = _ringkas_varian(
            [r for r in rekaman if r["bulan"] == bulan])

    # Lintas-rezim: kalibrasi beku Okt+Nov, evaluasi Desember.
    pool_rezim = [h for h in hari if h["tanggal"] < SI68_BATAS_REZIM]
    eval_rezim = [h for h in hari if h["tanggal"] >= SI68_BATAS_REZIM]
    rek_rezim, per_tanggal_rezim = [], []
    for ev in eval_rezim:
        batas = _batas_varian(pool_rezim, ev)
        baris = {"batas": batas}
        for varian, b in batas.items():
            baris[varian] = _tertutup(ev["skor"], b)
        rek_rezim.append(baris)
        per_tanggal_rezim.append({
            "tanggal": ev["tanggal"], "skor": ev["skor"],
            "kombo": ev["kombo"],
            "kuantilDasar": _batas_json(batas["dasar"]),
            "tertutupDasar": baris["dasar"],
            "kuantilBobotKemiripan": _batas_json(
                batas["bobotKemiripan"]),
            "tertutupBobotKemiripan": baris["bobotKemiripan"],
            "kuantilJendelaPendek": _batas_json(
                batas["jendelaPendek"]),
            "tertutupJendelaPendek": baris["jendelaPendek"],
        })
    return {
        "versi": VERSI,
        "mode": "pengukuran bayangan",
        "tampilKeUser": False,
        "usulan": "SI-68 tahap bayangan LANGSUNG",
        "targetCakupanPersen": TARGET * 100.0,
        "garisMerah": (
            "Skor yang dibungkus kerangka konformal hanya "
            "dari baseline deskriptif deterministik proyek "
            "sendiri (skor radar SI-44) — terpenuhi; tidak "
            "ada skor sisa ramalan model apa pun."),
        "jendelaDinyatakanSebelumJalan": (
            "Blok bulan Oktober/November/Desember pada "
            "evaluasi asal-bergulir (hari evaluasi yang sama "
            "untuk ketiga varian), dan evaluasi lintas-rezim "
            "(hari Desember dinilai dengan kalibrasi "
            "Oktober+November saja). Tidak ada jaminan "
            "cakupan yang dijanjikan di luar yang terukur "
            "pada jendela-jendela ini."),
        "parameter": {
            "minimumHariSebelumnyaBergulir": SI68_MIN_SEBELUMNYA,
            "ukuranJendelaPendek": SI68_JENDELA_PENDEK,
            "bobot": ("w = ((1 + dimensi jenis cocok) / 4) "
                      "x 0,97^umur hari; kuantil terbobot "
                      "dengan bobot uji 1,0"),
            "varian": {
                "dasar": "semua hari sebelumnya, tanpa bobot",
                "bobotKemiripan": ("semua hari sebelumnya, "
                                   "dibobot kemiripan kovariat "
                                   "+ peluruhan kebaruan"),
                "jendelaPendek": ("14 hari terakhir saja, "
                                  "tanpa bobot"),
            },
        },
        "bergulir": {
            "rentangEvaluasi": {
                "dari": (per_tanggal[0]["tanggal"]
                         if per_tanggal else None),
                "sampai": (per_tanggal[-1]["tanggal"]
                           if per_tanggal else None),
                "hariEvaluasi": len(rekaman),
            },
            "keseluruhan": _ringkas_varian(rekaman),
            "perBulan": per_bulan,
            "perTanggal": per_tanggal,
        },
        "lintasRezim": {
            "kalibrasi": {
                "dari": pool_rezim[0]["tanggal"] if pool_rezim else None,
                "sampai": (pool_rezim[-1]["tanggal"]
                           if pool_rezim else None),
                "jumlahHari": len(pool_rezim),
                "jendelaPendekDari": (
                    pool_rezim[-SI68_JENDELA_PENDEK]["tanggal"]
                    if len(pool_rezim) >= SI68_JENDELA_PENDEK
                    else None),
                "jendelaPendekSampai": (
                    pool_rezim[-1]["tanggal"] if pool_rezim else None),
            },
            "hariEvaluasi": len(rek_rezim),
            "ringkasan": _ringkas_varian(rek_rezim),
            "perTanggal": per_tanggal_rezim,
        },
        "catatan": (
            "Blok Desember hanya berisi 4 hari evaluasi dan "
            "lintas-rezim juga 4 hari — satu hari bernilai "
            "25 poin persen, jadi angka Desember dibaca "
            "sebagai petunjuk kasar, bukan bukti. Blok "
            "Oktober pada evaluasi bergulir hanya memuat "
            "hari-hari sesudah lantai 14 hari sebelumnya "
            "terpenuhi (mulai 2026-10-16). Hari 2026-12-04 "
            "adalah hari berjalan (belum final). Kuantil "
            "terbobot dapat bernilai tak hingga pada pool "
            "awal yang kecil: bila total bobot kalibrasi "
            "kurang dari 9 kali bobot uji, massa 90% tak "
            "tercapai dan hari selalu tertutup — perilaku "
            "konservatif yang benar dari rumus terbobot, "
            "dihitung terbuka lewat kolom kuantilTakHingga "
            "(rata-rata kuantil dihitung atas batas yang "
            "hingga saja)."),
    }


# ----------------------------------------------------------------
# Jalan + catat
# ----------------------------------------------------------------
def jalankan_dan_catat(conn, cfg, path67=SUBSTRAT_SI67,
                       path68=SUBSTRAT_SI68):
    """Hitung SI-67 + SI-68 dan tulis kedua substrat
    bayangan. Mengembalikan (hasil67, hasil68, meta)."""
    hari, baris_semua = kumpulkan_hari(conn, cfg)
    meta = {
        "rentangData": {
            "dari": baris_semua[0]["tanggal"] if baris_semua else None,
            "sampai": (baris_semua[-1]["tanggal"]
                       if baris_semua else None),
            "jumlahHari": len(baris_semua),
            "hariDinilai": len(hari),
            "hariTanpaSkor": len(baris_semua) - len(hari),
        },
        "skor": ("skor ketidakwajaran radar proyek — fungsi "
                 "yang sama dengan konformal_radar.py "
                 "(substrat SI-44), dihitung ulang dari "
                 "history.db saat jalan"),
        "jenisHari": ("kerja = Senin-Jumat; latihan = ada "
                      "aktivitas tercatat pada tanggal itu; "
                      "malam lengkap = status_malam "
                      "completeness LENGKAP"),
        "distribusiJenisHari": {},
    }
    for label, kunci, nilai in (
            ("hari kerja", "kerja", True),
            ("akhir pekan", "kerja", False),
            ("hari latihan", "latihan", True),
            ("hari istirahat", "latihan", False),
            ("malam lengkap", "malamLengkap", True),
            ("malam tidak lengkap", "malamLengkap", False)):
        meta["distribusiJenisHari"][label] = sum(
            1 for h in hari if h[kunci] == nilai)
    hasil67 = hitung_si67(hari)
    hasil67["basisData"] = meta
    hasil68 = hitung_si68(hari)
    hasil68["basisData"] = meta
    for hasil, path in ((hasil67, path67), (hasil68, path68)):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(hasil, ensure_ascii=False,
                                   indent=1), encoding="utf-8")
    return hasil67, hasil68, meta


if __name__ == "__main__":
    import config_store
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h67, _h68, _meta = jalankan_dan_catat(
            _conn, config_store.read_config())
    finally:
        _conn.close()
    _r = _h67["ringkasan"]
    print(f"SI-67: {_h67['rentangEvaluasi']['hariEvaluasi']} hari "
          f"evaluasi; cakupan kronologis "
          f"{_r['kronologis']['cakupanPersen']}%, beragam "
          f"{_r['beragam']['cakupanPersen']}%, acak (rata-rata) "
          f"{_r['acak']['cakupanPersenRataRata']}%; vonis: "
          f"{_h67['vonis']['kesimpulan']}")
    _g = _h68["bergulir"]["keseluruhan"]
    _x = _h68["lintasRezim"]["ringkasan"]
    print(f"SI-68 bergulir: dasar {_g['dasar']['cakupanPersen']}%, "
          f"bobot {_g['bobotKemiripan']['cakupanPersen']}%, pendek "
          f"{_g['jendelaPendek']['cakupanPersen']}%; lintas-rezim: "
          f"dasar {_x['dasar']['cakupanPersen']}%, bobot "
          f"{_x['bobotKemiripan']['cakupanPersen']}%, pendek "
          f"{_x['jendelaPendek']['cakupanPersen']}%")
    print(f"Substrat: {SUBSTRAT_SI67} + {SUBSTRAT_SI68}")
