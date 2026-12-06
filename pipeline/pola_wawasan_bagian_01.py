# Bagian 01 dari modul pola_wawasan - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade pola_wawasan.py ke dalam ruang nama modul
# pola_wawasan, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Blok snapshot `polaWawasan` — keluarga W Laporan Wawasan Pertama
(Tahap 1 keputusan user d1, D138-G, 2026-12-03 09:56 WIB).

LATAR: konfirmasi W08 (E-28, D137-G) membuktikan tidak ada jalur
kode yang membaca status TERBIT dari PENILAIAN_GERBANG.json ke
pembangun snapshot — keluarga W hanya hidup di dokumen riset, dan
janji "terbit pada pembangunan snapshot berikutnya" (D135-G)
bertumpu pada asumsi yang salah. Modul ini MEMBANGUN jalur
penegakan itu dengan benar, meniru pola keluarga P
(penghubung_kejadian.compute_block() menegakkan gerbang atas
pasangannya sendiri dari history.db, penegakan-keras D109-G).

ATURAN TERBIT (D138-G — gerbang statistik D108-G/D109-G di
samping ambang lama proyek):
- gerbang tersedia DAN lolos gerbang (selang kepercayaan 95%
  korelasi TIDAK menyentuh 0 DAN nilai-p sesudah koreksi FDR
  dalam keluarga 30 uji < 0,05), DAN
- ambang lama: |Spearman| >= 0,30 DAN n pasangan >= 20
  (preseden P2b: lolos gerbang tetapi |rho| 0,28 tetap ditahan
  ambang lama).
Semantik gerbang-tidak-tersedia (D109-G, sama seperti keluarga
P): pola BARU berstatus "BELUM DIPERIKSA" dan tertahan dari
terbit; pola yang SUDAH terbit di snapshot sebelumnya TIDAK
dicabut oleh ketiadaan gerbang (dicatat di catatanPenegakan).

VONIS BERKAS BUKAN INSTRUKSI: PENILAIAN_GERBANG.json hanya
dibaca sebagai PEMBANDING. Hitung-ulang live dari history.db
yang menang: bila vonis berkas (statusAkhir TERBIT/DITAHAN)
berselisih dengan hitung-ulang live, blok mengikuti
hitung-ulang, selisihnya tercantum terbuka di kunci
`selisihVonisBerkas`, dan — bila diminta (rekam_selisih=True,
dipakai jalur build_snapshot resmi) — dicatat sebagai temuan
ke registri kesalahan (rekam_selisih_ke_registri, dengan
pencegahan ganda untuk entri terbuka yang sama). Perbandingan
kasar TERBIT vs bukan-TERBIT karena berkas hanya mengenal dua
nilai statusAkhir itu.

ISI BLOK: hanya pola yang LOLOS yang diterbitkan, masing-masing
dengan label bahasa awam + kalimat awam (arah kalimat diturunkan
dari tanda rho pada saat pembangunan — bukan karangan) +
angka (rho, selang kepercayaan, pFdr, n) + keterangan asal
(temuan Laporan Wawasan Pertama). Pola yang ditahan TIDAK
menerbitkan klaimnya: hanya jumlahnya + daftar id per kategori
penegakan di kunci penegakanGerbang (tanpa angka dan tanpa
alasan per pola) — pola yang sama seperti blok penghubungKejadian.
Blok W TERPISAH dari penghubungKejadian dan tidak dicampur
dengannya (alasan metodis: P5 — uji banding-kelompok atas
hubungan yang sama dengan W08 — gagal gerbang, sehingga satu
blok akan memuat dua vonis yang berselisih).

Deterministik dari isi history.db + putusan gerbang atas data
yang sama. Murni baca, kecuali pencatatan selisih ke registri
bila rekam_selisih=True (gagal-lunak: kegagalan catat tidak
pernah menggagalkan pembangunan blok).
"""
import json
import sqlite3
from pathlib import Path

import periksa_pola as _pp

SPEARMAN_MIN = 0.30
N_MIN = 20
# Konstanta FDR terkunci WP-4 (D173-G): pembagi keluarga W
# untuk koreksi Benjamini-Hochberg (pengendali proporsi
# temuan palsu) DIKUNCI pada ukuran pra-registrasi 30 —
# tidak menyusut berapa pun pola yang pensiun/ditahan.
# Kanonis di periksa_pola.py (M_W_TERKUNCI); gabungan lintas
# keluarga terkunci 47 (30 W + 17 P).
M_W_TERKUNCI = 30
M_TOTAL_TERKUNCI = 47
KATA_WAJIB = "pola yang berulang di datamu"
ATURAN_PAKAI = (
    "Kutip pola di blok ini hanya dengan kata 'pola yang "
    "berulang di datamu', selalu disertai jumlah pasangan hari. "
    "Ini pola dari data Garmin user sendiri, bukan sebab-akibat "
    "dan bukan nasihat medis: dilarang memakai kata "
    "'menyebabkan', 'karena itu', atau klaim kesehatan apa pun. "
    "Pola yang tidak ada di blok ini belum lolos ambang bukti "
    "dan tidak boleh dikutip.")
ATURAN_TERBIT_TEKS = (
    "Pola W hanya terbit bila lolos gerbang statistik "
    "(ukuran sampel efektif ESS >= 20, selang kepercayaan 95% "
    "yang dihitung dengan ukuran sampel efektif tidak "
    "menyentuh 0, DAN nilai-p sesudah koreksi FDR dengan "
    "pembagi terkunci keluarga 30 uji < 0,05 — WP-4/D173-G) "
    "DAN ambang lama (|Spearman| >= 0,30 dan n pasangan "
    ">= 20). Pola BARU juga wajib lolos stabilitas sekuensial "
    "sebelum promosi pertamanya (>= 2 evaluasi berjarak "
    ">= 7 hari atau nilai-q <= 0,025, D173-G). Bila gerbang "
    "tidak tersedia, pola baru berstatus 'belum diperiksa' "
    "dan ditahan; pola yang sudah terbit sebelumnya tidak "
    "dicabut oleh ketiadaan gerbang (D109-G).")

# Jalur berkas vonis gerbang (relatif terhadap folder modul).
BERKAS_VONIS_DEFAULT = (Path(__file__).resolve().parent
                        / "docs" / "learning"
                        / "PENILAIAN_GERBANG.json")
REGISTRI_DEFAULT = (Path(__file__).resolve().parent
                    / "docs" / "learning" / "ERROR_REGISTRY.json")


def _r2(x):
    return None if x is None else round(float(x), 2)


def _r4(x):
    return None if x is None else round(float(x), 4)


# ------------------------------------------------- label & kalimat
# Setiap pola: label bahasa awam (netral arah) + kalimat untuk
# rho positif / negatif + asal di Laporan Wawasan Pertama.
# Kalimat diambil dari judul temuan laporan itu (1.1–1.13) untuk
# pola yang pernah terbit di sana; untuk pola lain dari definisi
# ujinya sendiri. Arah kalimat SELALU mengikuti tanda rho pada
# saat pembangunan — kalimat yang tertulis di sini tidak pernah
# dibalik maknanya oleh data.
W_TEKS = {
    "W01:tidur_jam": {
        "label": "Durasi tidur: hari kerja vs akhir pekan",
        "kalimat_pos": "Tidur akhir pekan cenderung lebih panjang "
                       "daripada tidur hari kerja.",
        "kalimat_neg": "Tidur akhir pekan cenderung lebih pendek "
                       "daripada tidur hari kerja.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W01:steps": {
        "label": "Langkah: hari kerja vs akhir pekan",
        "kalimat_pos": "Langkah akhir pekan cenderung lebih banyak "
                       "daripada langkah hari kerja.",
        "kalimat_neg": "Langkah akhir pekan cenderung lebih sedikit "
                       "daripada langkah hari kerja.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W01:stress_avg": {
        "label": "Stres rata-rata: hari kerja vs akhir pekan",
        "kalimat_pos": "Stres rata-rata akhir pekan cenderung lebih "
                       "tinggi daripada hari kerja.",
        "kalimat_neg": "Stres rata-rata akhir pekan cenderung lebih "
                       "rendah daripada hari kerja.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W03": {
        "label": "Tidur berakhir Rabu pagi vs hari lain",
        "kalimat_pos": "Tidur yang berakhir Rabu pagi cenderung "
                       "lebih panjang daripada malam lain.",
        "kalimat_neg": "Tidur yang berakhir Rabu pagi cenderung "
                       "lebih pendek daripada malam lain.",
        "asal": "Laporan Wawasan Pertama, temuan 1.7"},
    "W04": {
        "label": "Olahraga pagi vs sore/malam -> durasi tidur "
                 "malam sesudahnya",
        "kalimat_pos": "Tidur malam sesudah olahraga sore atau malam "
                       "cenderung lebih panjang daripada sesudah "
                       "olahraga pagi.",
        "kalimat_neg": "Tidur malam sesudah olahraga sore atau malam "
                       "cenderung lebih pendek daripada sesudah "
                       "olahraga pagi.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W04b": {
        "label": "Olahraga pagi vs sore/malam -> skor tidur malam "
                 "sesudahnya",
        "kalimat_pos": "Skor tidur malam sesudah olahraga sore atau "
                       "malam cenderung lebih tinggi daripada "
                       "sesudah olahraga pagi.",
        "kalimat_neg": "Skor tidur malam sesudah olahraga sore atau "
                       "malam cenderung lebih rendah daripada "
                       "sesudah olahraga pagi.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W05a": {
        "label": "Napas tidur -> detak istirahat pagi yang sama",
        "kalimat_pos": "Napas tidur yang lebih cepat sejalan dengan "
                       "detak istirahat pagi yang lebih tinggi.",
        "kalimat_neg": "Napas tidur yang lebih cepat sejalan dengan "
                       "detak istirahat pagi yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.2"},
    "W05b": {
        "label": "Napas tidur -> HRV malam yang sama",
        "kalimat_pos": "Napas tidur yang lebih cepat sejalan dengan "
                       "HRV malam itu yang lebih tinggi.",
        "kalimat_neg": "Napas tidur yang lebih cepat sejalan dengan "
                       "HRV malam itu yang jauh lebih rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.1"},
    "W06a": {
        "label": "Proporsi tidur dalam -> skor tidur malam yang sama",
        "kalimat_pos": "Proporsi tidur dalam yang lebih besar sejalan "
                       "dengan skor tidur yang lebih tinggi.",
        "kalimat_neg": "Proporsi tidur dalam yang lebih besar sejalan "
                       "dengan skor tidur yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W06b": {
        "label": "Proporsi tidur dalam -> HRV malam yang sama",
        "kalimat_pos": "Proporsi tidur dalam yang lebih besar sejalan "
                       "dengan HRV malam itu yang lebih tinggi.",
        "kalimat_neg": "Proporsi tidur dalam yang lebih besar sejalan "
                       "dengan HRV malam itu yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W07a": {
        "label": "Menit terjaga saat tidur -> stres hari itu",
        "kalimat_pos": "Semakin lama terjaga di tengah tidur, semakin "
                       "tinggi stres hari itu.",
        "kalimat_neg": "Semakin lama terjaga di tengah tidur, semakin "
                       "rendah stres hari itu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W07b": {
        "label": "Menit terjaga saat tidur -> skor tidur",
        "kalimat_pos": "Semakin lama terjaga di tengah tidur, semakin "
                       "tinggi skor tidur malam itu.",
        "kalimat_neg": "Semakin lama terjaga di tengah tidur, semakin "
                       "rendah skor tidur malam itu.",
        "asal": "Laporan Wawasan Pertama, temuan 1.10"},
    "W08": {
        "label": "Stres puncak hari ini -> tidur malam sesudahnya",
        "kalimat_pos": "Hari dengan stres puncak cenderung diikuti "
                       "tidur malam sesudahnya yang lebih panjang.",
        "kalimat_neg": "Hari dengan stres puncak cenderung diikuti "
                       "tidur malam sesudahnya yang lebih pendek.",
        "asal": "Laporan Wawasan Pertama, temuan 1.13"},
    "W09": {
        "label": "Langkah hari ini -> tidur malam sesudahnya",
        "kalimat_pos": "Hari berlangkah banyak cenderung diikuti "
                       "tidur malam yang lebih panjang.",
        "kalimat_neg": "Hari berlangkah banyak cenderung diikuti "
                       "tidur malam yang lebih pendek.",
        "asal": "Laporan Wawasan Pertama, temuan 1.6"},
    "W10": {
        "label": "Menit intensitas -> Body Battery terkuras hari "
                 "yang sama",
        "kalimat_pos": "Semakin banyak menit bergerak aktif, semakin "
                       "besar Body Battery yang terkuras hari itu.",
        "kalimat_neg": "Semakin banyak menit bergerak aktif, semakin "
                       "kecil Body Battery yang terkuras hari itu.",
        "asal": "Laporan Wawasan Pertama, temuan 1.3"},
    "W11": {
        "label": "Skor tidur -> stres hari itu",
        "kalimat_pos": "Skor tidur yang lebih baik sejalan dengan "
                       "stres hari itu yang lebih tinggi.",
        "kalimat_neg": "Skor tidur yang lebih baik sejalan dengan "
                       "stres hari itu yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.4"},
    "W12": {
        "label": "Durasi tidur -> langkah keesokan harinya",
        "kalimat_pos": "Malam yang lebih panjang cenderung diikuti "
                       "langkah keesokan harinya yang lebih banyak.",
        "kalimat_neg": "Malam yang lebih panjang cenderung diikuti "
                       "langkah keesokan harinya yang lebih sedikit.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W13": {
        "label": "Detak rata-rata hari berolahraga -> HRV malam "
                 "sesudahnya",
        "kalimat_pos": "Detak rata-rata hari berolahraga yang lebih "
                       "tinggi sejalan dengan HRV malam sesudahnya "
                       "yang lebih tinggi.",
        "kalimat_neg": "Detak rata-rata hari berolahraga yang lebih "
                       "tinggi sejalan dengan HRV malam sesudahnya "
                       "yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W14": {
        "label": "Beban olahraga 2 hari bertumpuk -> HRV malam "
                 "sesudahnya",
        "kalimat_pos": "Beban olahraga dua hari bertumpuk yang lebih "
                       "besar sejalan dengan HRV malam sesudahnya "
                       "yang lebih tinggi.",
        "kalimat_neg": "Beban olahraga dua hari bertumpuk sejalan "
                       "dengan HRV malam sesudahnya yang lebih "
                       "rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.9"},
    "W15": {
        "label": "Durasi olahraga: sesudah hari istirahat vs "
                 "sesudah hari latihan",
        "kalimat_pos": "Durasi olahraga sesudah hari latihan cenderung "
                       "lebih lama daripada sesudah hari istirahat.",
        "kalimat_neg": "Durasi olahraga sesudah hari istirahat "
                       "cenderung lebih lama daripada sesudah hari "
                       "latihan.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W15b": {
        "label": "Detak rata-rata olahraga: sesudah hari istirahat "
                 "vs sesudah hari latihan",
        "kalimat_pos": "Detak rata-rata olahraga sesudah hari latihan "
                       "cenderung lebih tinggi daripada sesudah hari "
                       "istirahat.",
        "kalimat_neg": "Detak rata-rata olahraga sesudah hari "
                       "istirahat cenderung lebih tinggi daripada "
                       "sesudah hari latihan.",
        "asal": "Laporan Wawasan Pertama, temuan 1.12"},
    "W17:hrv_last_night": {
        "label": "Tren HRV malam dari waktu ke waktu",
        "kalimat_pos": "HRV malam cenderung naik seiring waktu.",
        "kalimat_neg": "HRV malam cenderung turun seiring waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W17:resting_hr": {
        "label": "Tren detak istirahat dari waktu ke waktu",
        "kalimat_pos": "Detak istirahat cenderung naik seiring waktu.",
        "kalimat_neg": "Detak istirahat cenderung turun seiring waktu.",
        "asal": "Laporan Wawasan Pertama, temuan 1.11"},
    "W17:tidur_jam": {
        "label": "Tren durasi tidur dari waktu ke waktu",
        "kalimat_pos": "Durasi tidur cenderung bertambah seiring "
                       "waktu.",
        "kalimat_neg": "Durasi tidur cenderung berkurang seiring "
                       "waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W17:steps": {
        "label": "Tren langkah dari waktu ke waktu",
        "kalimat_pos": "Langkah cenderung bertambah seiring waktu.",
        "kalimat_neg": "Langkah cenderung berkurang seiring waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W17:stress_avg": {
        "label": "Tren stres rata-rata dari waktu ke waktu",
        "kalimat_pos": "Stres rata-rata cenderung naik seiring waktu.",
        "kalimat_neg": "Stres rata-rata cenderung turun seiring waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W17:respirasi_tidur": {
        "label": "Tren napas tidur dari waktu ke waktu",
        "kalimat_pos": "Napas tidur cenderung lebih cepat seiring "
                       "waktu.",
        "kalimat_neg": "Napas tidur cenderung lebih lambat seiring "
                       "waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W17:sleep_score": {
        "label": "Tren skor tidur dari waktu ke waktu",
        "kalimat_pos": "Skor tidur cenderung naik seiring waktu.",
        "kalimat_neg": "Skor tidur cenderung turun seiring waktu.",
        "asal": "Laporan Wawasan Pertama, bagian 3"},
    "W18": {
        "label": "Oksigen darah saat tidur -> HRV malam yang sama",
        "kalimat_pos": "Oksigen darah saat tidur yang lebih tinggi "
                       "sejalan dengan HRV malam itu yang lebih "
                       "tinggi.",
        "kalimat_neg": "Malam dengan oksigen darah terendah sejalan "
                       "dengan HRV yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.8"},
    "W21": {
        "label": "Durasi tidur -> Body Battery terendah hari itu",
        "kalimat_pos": "Tidur yang lebih panjang sejalan dengan titik "
                       "terendah Body Battery yang lebih tinggi.",
        "kalimat_neg": "Tidur yang lebih panjang sejalan dengan titik "
                       "terendah Body Battery yang lebih rendah.",
        "asal": "Laporan Wawasan Pertama, temuan 1.5"},
}


def kalimat_untuk(pid, rho):
    """(kalimat, eksplisit) satu pola: arah kalimat mengikuti
    tanda rho pada saat pembangunan. eksplisit True bila kalimat
    berasal dari tabel W_TEKS; False bila pola belum terdaftar
    (kalimat generik dari judul gerbang — penanda agar ronde
    berikutnya menuliskan kalimat eksplisitnya)."""
    entri = W_TEKS.get(pid)
    if entri is not None:
        kalimat = (entri["kalimat_pos"] if (rho or 0) >= 0
                   else entri["kalimat_neg"])
        return kalimat, True
    judul = (_pp.WAWASAN_JUDUL.get(pid) or pid)
    judul_bersih = judul.split(" ", 1)[1] if " " in judul else judul
    return (f"Pola {pid}: {judul_bersih} "
            f"(kekuatan {rho}, pola yang berulang di datamu)."), False


# ------------------------------------------------- penegakan

def terapkan_penegakan_wawasan(verdicts, gerbang_tersedia,
                               alasan_gerbang, terbit_sebelumnya,
                               stabilitas=None):
    """Keputusan penegakan keras keluarga W per pola (D138-G,
    meniru terapkan_penegakan keluarga P).

    verdicts: [{id, rho, n, lolosGerbang, alasanDitahanGerbang,
    pFdr}]. stabilitas: state registri evaluasi pola (D173-G)
    atau None (aturan stabilitas tidak diterapkan).
    statusAkhir:
    - "TERBIT": lolos gerbang DAN ambang lama (|rho| >= 0,30,
      n >= 20) — atau gerbang tidak tersedia tetapi pola sudah
      terbit sebelumnya (tidak dicabut; catatanPenegakan
      menjelaskannya).
    - "DITAHAN AMBANG LAMA" (bila gerbang tersedia): rho tidak
      terhitung atau n < 20 (data terlalu tipis untuk dinilai
      gerbang), ATAU lolos gerbang tetapi |rho| < 0,30 (preseden
      P2b).
    - "DITAHAN GERBANG STATISTIK": lolos ambang n tetapi gagal
      gerbang; alasanPenegakan = alasan gerbang dengan angkanya.
      Gagal gerbang mendahului ambang |rho| — pola yang gagal
      gerbang dilaporkan dengan alasan gerbangnya sekalipun
      |rho|-nya juga di bawah 0,30.
    - "DITAHAN STABILITAS SEKUENSIAL": lolos gerbang + ambang
      tetapi promosi pertama pola baru belum memenuhi syarat
      stabilitas D173-G.
    - "BELUM DIPERIKSA": gerbang tidak tersedia dan pola belum
      pernah terbit — ditahan dari terbit sampai gerbang tersedia."""
    prev = set(terbit_sebelumnya or [])
    keputusan = {}
    for v in verdicts:
        pid = v["id"]
        rho, n = v.get("rho"), v.get("n")
        entri = {"statusAkhir": None, "alasanPenegakan": [],
                 "catatanPenegakan": None}
        if not gerbang_tersedia:
            # Gerbang tidak tersedia mendahului semua penilaian
            # angka (saat gerbang absen rho pun tidak terhitung):
            # pola baru "BELUM DIPERIKSA", pola lama dipertahankan
            # (D109-G).
            if pid in prev:
                entri["statusAkhir"] = "TERBIT"
                entri["catatanPenegakan"] = (
                    "gerbang statistik tidak tersedia — pola "
                    "yang sudah terbit sebelumnya tidak dicabut "
                    "oleh ketiadaan gerbang (D109-G)")
            else:
                entri["statusAkhir"] = "BELUM DIPERIKSA"
                entri["alasanPenegakan"] = [
                    "gerbang statistik tidak tersedia "
                    f"({alasan_gerbang}); pola baru belum "
                    "diperiksa gerbang sehingga ditahan dari "
                    "terbit sampai gerbang tersedia "
                    "(penegakan keras D109-G)"]
        elif rho is None:
            entri["statusAkhir"] = "DITAHAN AMBANG LAMA"
            entri["alasanPenegakan"] = [
                "korelasi tidak terhitung (pasangan terlalu "
                "sedikit atau seri tetap)"]
        elif n is None or n < N_MIN:
            # Data terlalu tipis untuk dinilai gerbang: ambang
            # lama yang berlaku, bukan gerbang.
            entri["statusAkhir"] = "DITAHAN AMBANG LAMA"
            entri["alasanPenegakan"] = [
                f"n pasangan {n} < {N_MIN}"]
        elif not v.get("lolosGerbang"):
            # Gagal gerbang mendahului ambang lama: pola yang
            # gagal gerbang dilaporkan dengan alasan gerbangnya
            # (mis. W15b — selang menyentuh 0; W17:resting_hr —
            # gugur FDR), sekalipun |rho|-nya juga di bawah 0,30.
            entri["statusAkhir"] = "DITAHAN GERBANG STATISTIK"
            entri["alasanPenegakan"] = list(
                v.get("alasanDitahanGerbang")
                or ["gerbang statistik tidak lolos"])
        elif abs(rho) < SPEARMAN_MIN:
            # Lolos gerbang tetapi terlalu lemah (preseden P2b):
            # ambang lama yang menahan.
            entri["statusAkhir"] = "DITAHAN AMBANG LAMA"
            entri["alasanPenegakan"] = [
                f"|Spearman| {rho} < {SPEARMAN_MIN}"]
        else:
            entri["statusAkhir"] = "TERBIT"
            if stabilitas is not None and pid not in prev:
                e_stab = (stabilitas.get(
                    f"wawasanPertama:{pid}") or {})
                if not e_stab.get("pernahTerbit"):
                    lolos_s, alasan_s = _pp._lolos_stabilitas(
                        pid, "wawasanPertama", stabilitas,
                        v.get("pFdr"))
                    if lolos_s:
                        entri["catatanPenegakan"] = (
                            "promosi pertama lolos stabilitas "
                            f"sekuensial: {alasan_s}")
                    else:
                        entri["statusAkhir"] = (
                            "DITAHAN STABILITAS SEKUENSIAL")
                        entri["alasanPenegakan"] = [
                            "tertahan stabilitas sekuensial "
                            f"(D173-G): {alasan_s}"]
        keputusan[pid] = entri
    return keputusan


def terbit_sebelumnya_dari_snapshot():
    """Id pola W yang terbit di snapshot terbit terakhir
    (GARMIN_HOME/snapshot.json). Dipakai HANYA untuk semantik
    gerbang-tidak-tersedia D109-G. Kegagalan baca apa pun ->
    himpunan kosong (semua pola diperlakukan sebagai baru —
    arah yang aman)."""
    try:
        from history_store import GARMIN_HOME
        data = json.loads(
            (Path(GARMIN_HOME) / "snapshot.json").read_text(
                encoding="utf-8"))
        return {p.get("id") for p in
                ((data.get("polaWawasan") or {}).get("pola") or [])
                if isinstance(p, dict) and p.get("id")}
    except Exception:
        return set()


def vonis_berkas(path=None):
    """Vonis gerbang dari berkas penilaian (PENILAIAN_GERBANG.json)
    sebagai PEMBANDING saja: {id: statusAkhir}. Berkas hilang /
    rusak / tanpa daftar wawasan -> {} (bukan kegagalan)."""
    p = Path(path) if path is not None else BERKAS_VONIS_DEFAULT
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}
    out = {}
    for entri in data.get("wawasan") or []:
        if isinstance(entri, dict) and entri.get("id"):
            out[entri["id"]] = entri.get("statusAkhir")
    return out
