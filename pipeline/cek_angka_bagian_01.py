# Bagian 01 dari modul cek_angka - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade cek_angka.py ke dalam ruang nama modul
# cek_angka, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pemeriksa Angka Pasca-Jawaban + Jejak Sumber — modul LIVE
(Gelombang 5 Graph, D87-G).

Implementasi rancangan audit chat AI AI-04
(docs/research/audit_ai_04_rancangan_cek_silang.md) yang
prototipenya (docs/research/audit_ai_cek_angka_contoh.py) sudah
terbukti pada snapshot nyata: dari 8 angka contoh, 5 cocok,
2 tertangkap melenceng, 1 tak tertelusur (lab saat rekam medis
kosong). Modul ini menutup temuan A-35: penjagaan jawaban tidak
lagi berhenti di teks aturan — jawaban DIPERIKSA sesudah dibuat.

SIFAT: fungsi murni & deterministik. Tanpa panggilan model,
tanpa jaringan, tanpa membuka basis data. Pemanggil (Space,
pada integrasi UI berikutnya) memberikan teks jawaban +
snapshot yang sama dengan yang menjadi bahan jawaban.

ANTARMUKA:
    periksa_jawaban(teks, snapshot, hasil_lapis3=None,
                    indeks_tambahan=None) -> dict
      teks            : teks jawaban AI (str)
      snapshot        : dict snapshot terbit (bahan jawaban)
      hasil_lapis3    : dict ringkas hasil query router untuk
                        pertanyaan ini, mis. {"fungsi":
                        "tren_metrik", "metrik": "sleep_hours",
                        "tanggal": ["2026-11-11"]} — hanya
                        dicatat di jejak, tidak di-query ulang.
      indeks_tambahan : dict {(metrik, tanggal_iso):
                        (nilai, asal_blok)} tambahan dari
                        pemanggil (mis. indeks harian konteks
                        chat via indeks_dari_konteks_chat()).
    Keluaran: {
      "teksFinal": teks sesudah koreksi/blokir/label,
      "vonis": [ {token, nilai, metrik, tanggal, vonis,
                  acuan, asalBlok, tindakan, catatan} ],
      "ringkasan": {"diperiksa", "cocok", "dikoreksi",
                    "diblokir", "takTertelusur"},
      "jejak": {...}, "jejakJson": str, "jejakBaris": str}

VONIS & TINDAKAN (persis rancangan Bagian 1.4):
- cocok         -> tampil apa adanya.
- melenceng dengan acuan tunggal yang jelas (angka Garmin
  biasa) -> DIKOREKSI deterministik ke nilai data, diformat
  Indonesia. Koreksi tercatat di jejak — tidak disembunyikan.
- melenceng untuk klaim rekor / angka lab -> klausa DIBLOKIR,
  diganti pernyataan jujur.
- tak tertelusur, angka lab saat healthRecords kosong ->
  DIBLOKIR selalu, diganti "belum tercatat" (lantai A7).
- tak tertelusur, metrik yang memang tidak diekspos Garmin
  (Training Readiness, VO2max) -> DIBLOKIR, diganti pernyataan
  tidak tersedia.
- tak tertelusur lainnya -> klausa tampil dengan label wajib
  "(tidak dapat dipastikan dari data)".
- pemeriksa gagal jalan -> gagal-tertutup ditangani pemanggil;
  fungsi ini sendiri tidak menelan pengecualian diam-diam.

TOLERANSI (dinyatakan, tidak dinegosiasikan per jawaban):
0,5 x 10^(-desimal yang ditampilkan penulis); durasi tidur
+0,01 (konversi detik -> jam). Kata peragu ("sekitar" dll.)
TIDAK memperlebar toleransi.

BATAS VERSI 1 (jujur, dari rancangan): klaim tanpa angka tidak
diperiksa; angka yang ditulis dengan kata ("lima jam") tidak
tertangkap; cakupan tanggal lama dari snapshot kokoh untuk
metrik indeks ringkas — tanggal lama untuk langkah/Body
Battery/respirasi perlu indeks_tambahan dari konteks chat
atau hasil Lapisan 3 pemanggil.

SI-24 (D140-G): klaim pola keluarga W (blok polaWawasan /
tabel polaWawasanRingkas konteks chat) kini terindeks per id
pola — kekuatan korelasi + jumlah pasangan. Batas jujur:
tokenizer tidak membaca tanda minus, jadi yang diverifikasi
adalah BESARAN korelasi (|rho|); arah hubungan dinyatakan
label/kalimat pola dan tidak dinilai pemeriksa. Klaim korelasi
tanpa id pola W (mis. keluarga P) tetap di luar cakupan.

SI-34 (D150-G): pemeriksa diperluas dari angka ke PROPOSISI.
Setiap klaim yang dinilai kini juga dicatat sebagai proposisi
terstruktur pada keluaran "proposisi" (jenis: angka /
perbandingan / arah; beserta jendela resolusinya — tanggal,
bulan, atau kunci pola), diringkas di "ringkasanProposisi".
Dan arah hubungan pola W kini DINILAI: indeks menyimpan
kekuatan pola BERTANDA ("kekuatan_pola_tanda"); untuk kalimat
yang menyebut id pola W, frasa arah pembanding yang
membedakan kalimat arah-positif dan arah-negatif resmi pola
itu (pola_wawasan.W_TEKS) dibandingkan dengan tanda rho
terhitung. Arah terbalik = klaim melenceng: SELURUH kalimat
ditahan dan diganti pernyataan jujur (gagal-tertutup, sama
seperti klaim rekor/lab) — satu klaim gagal menahan kalimat
itu. Batas jujur yang tersisa: arah hanya dinilai bila
kalimat memuat frasa pembanding yang membedakan dari teks
resmi pola (frasa yang sama di kedua arah, atau tanpa frasa
pembanding sama sekali, = arah tak terbaca dan tidak
dinilai); arah pola keluarga P belum dinilai (label resminya
bukan pasangan kalimat dua arah); klaim tanpa angka DAN
tanpa id pola tetap di luar cakupan.

SI-49 (D154-G): lapisan SITASI. Setiap klaim literatur dalam
jawaban wajib membawa sitasi kurung siku ke pustaka proyek
yang tersimpan lokal — paper terverifikasi P01–P23
(docs/research/PAPER_RESEARCH_2026.md; daftar "Tidak
Terverifikasi" di dokumen itu TIDAK masuk registri) plus
registri sumber [W..] dan [A..] dari dua dokumen riset
2026-12-03. Pemeriksa memverifikasi tiap sitasi: (1) id-nya
ADA di registri; (2) klaimnya DIDUKUNG sumber itu — dihitung
kode sebagai irisan konsep khas (leksikon dwibahasa
Indonesia–Inggris di KONSEP_SITASI) antara kalimat klaim dan
teks sumber tersimpan; bukan dinilai model. Sitasi karangan,
sitasi yang tidak mendukung, dan klaim literatur (kalimat
berpenanda literatur) tanpa sitasi → SELURUH kalimat ditahan
gagal-tertutup, diganti pernyataan jujur — pola yang sama
dengan arah terbalik SI-34. Registri dibangun dari berkas
dokumen lokal pada pemakaian pertama; berkas hilang →
registri kosong → semua sitasi ditahan (gagal-tertutup).
Batas jujur: dukungan dinilai pada taraf konsep, bukan
kalimat-per-kalimat; klaim yang konsepnya tak terbaca
leksikon dinyatakan tidak didukung (ditahan), bukan lolos.

WP-2 / cek-angka v4 (D171-G): (a) tokenizer angka kini membaca
tanda negatif "-" DAN minus unicode (U+2212): token bertanda
dinilai terhadap kekuatan pola BERTANDA, token tanpa tanda
tetap dinilai sebagai besaran — korelasi negatif tidak lagi
terbaca positif. (b) Arah klaim proposisional keluarga P
(penghubungKejadian) kini dinilai melengkapi keluarga W:
kalimat resmi pola P (turunan selisih nilai tengah terhitung)
menentukan frasa arah yang sah; frasa lawan-arah pada kalimat
yang menyebut id pola P menahan SELURUH kalimat
gagal-tertutup. (c) Detektor kata negasi dwibahasa pada
pemeriksa sitasi: kalimat bersitasi yang memuat kata negasi
(tidak/bukan/tanpa/gagal/belum terbukti/no/not/without/
failed/null/insignificant) ditahan gagal-tertutup, karena
irisan konsep saja tidak dapat membedakan klaim yang
berlawanan kesimpulan sumbernya.
"""
import json
import os
import re
from datetime import date, timedelta

VERSI_PEMERIKSA = "cek-angka v4"
MAKS_KARAKTER = 8000
MAKS_ANGKA = 60

BULAN_ID = {
    "januari": 1, "februari": 2, "maret": 3, "april": 4, "mei": 5,
    "juni": 6, "juli": 7, "agustus": 8, "september": 9,
    "oktober": 10, "november": 11, "desember": 12,
}
BULAN_SINGKAT = {1: "Jan", 2: "Feb", 3: "Mar", 4: "Apr", 5: "Mei",
                 6: "Jun", 7: "Jul", 8: "Agu", 9: "Sep", 10: "Okt",
                 11: "Nov", 12: "Des"}

# Leksikon metrik: pola kata kunci -> nama metrik kanonis.
# Penempelan memakai kata kunci TERDEKAT sebelum angka di klausa
# yang sama; frasa spesifik mengalahkan kata umum di dalamnya.
LEKSIKON = [
    (r"skor tidur", "skor_tidur"),
    (r"hutang tidur", "hutang_tidur"),
    (r"body battery terakhir|baterai tubuh terakhir", "bb_terakhir"),
    (r"body battery tertinggi|body battery maks|baterai tubuh "
     r"tertinggi|baterai tubuh maks", "bb_maks"),
    (r"body battery terisi|baterai tubuh terisi", "bb_terisi"),
    (r"body battery|baterai tubuh", "bb_terakhir"),
    (r"detak jantung istirahat|resting heart rate|\brhr\b", "rhr"),
    (r"\bhrv\b|variabilitas detak jantung", "hrv"),
    (r"skor kesiapan|training readiness", "tidak_tersedia"),
    (r"vo2\s?max", "tidak_tersedia"),
    (r"respirasi tidur|napas saat tidur|pernapasan tidur",
     "respirasi_tidur"),
    (r"respirasi|pernapasan|\bnapas\b", "respirasi_tidur"),
    (r"kolesterol total|kolesterol", "lab:kolesterol"),
    (r"\bldl\b", "lab:ldl"),
    (r"\bhdl\b", "lab:hdl"),
    (r"trigliserida", "lab:trigliserida"),
    (r"gula darah", "lab:gula_darah"),
    (r"hba1c", "lab:hba1c"),
    (r"asam urat", "lab:asam_urat"),
    (r"\bapob\b|apolipoprotein b", "lab:apob"),
    (r"hs-crp|\bcrp\b", "lab:hs-crp"),
    # WP-9 (D179-G): metrik blok plugin FP-01/FP-02/FP-03 —
    # angka-angkanya didaftarkan bangun_indeks dari blok
    # snapshot plugin (sumber terverifikasi yang sama).
    (r"\bsri\b|indeks keteraturan tidur", "sri"),
    (r"jeda pendinginan|lag pendinginan|cooldown lag",
     "lag_pendinginan"),
    (r"pemulihan detak|\bhrr\b", "hrr"),
    (r"indeks panas|heat index", "indeks_panas"),
    (r"\bpm2\.5\b", "pm25"),
    (r"hemoglobin", "lab:hemoglobin"),
    (r"kreatinin", "lab:kreatinin"),
    (r"korelasi|kekuatan hubungan|spearman|\brho\b",
     "kekuatan_pola"),
    (r"pasangan hari|pasangan pengamatan", "pasangan_pola"),
    (r"langkah", "langkah"),
    (r"stres rata-rata|\bstres\b", "stres"),
    (r"beban aktivitas|beban sesi|beban olahraga",
     "beban_aktivitas"),
    (r"\bacwr\b|rasio beban", "acwr"),
    (r"jarak", "jarak_km"),
    (r"kalori", "kalori"),
    (r"tidur", "tidur_jam"),
]
KATA_REKOR = ("tertinggi", "terendah", "terbaik", "terburuk",
              "rekor", "terpanjang", "terpendek", "terbanyak",
              "tersedikit", "paling tinggi", "paling rendah",
              "paling banyak", "paling sedikit", "paling lama",
              "paling singkat")

POLA_TANGGAL = re.compile(
    r"(\d{1,2})\s+(" + "|".join(BULAN_ID) + r")\s+(\d{4})",
    re.IGNORECASE)
POLA_BULAN = re.compile(
    r"\b(" + "|".join(BULAN_ID) + r")\s+(\d{4})", re.IGNORECASE)
POLA_ISO = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
# Id pola keluarga W (SI-24, D140-G): W08, W05b, W07b, ...
POLA_ID_W = re.compile(r"\b(W\d{2}[a-z]?)\b")
# Id pola keluarga P (WP-2 v4): P1a, P3e, ... — WAJIB berakhiran
# huruf agar tidak bertabrakan dengan id paper P01-P23.
POLA_ID_P = re.compile(r"\b(P\d[a-z])\b")
POLA_ID_ANY = re.compile(r"\b(?:W\d{2}[a-z]?|P\d[a-z])\b")
# Pasangan frasa arah lawan (besar, kecil) untuk keluarga P.
PASANGAN_ARAH_P = (
    ("lebih tinggi", "lebih rendah"),
    ("lebih panjang", "lebih pendek"),
    ("lebih banyak", "lebih sedikit"),
    ("lebih besar", "lebih kecil"),
    ("lebih lama", "lebih singkat"),
    ("lebih cepat", "lebih lambat"),
)
# Kata negasi dwibahasa (WP-2 v4) untuk pemeriksa sitasi.
KATA_NEGASI_SITASI = (
    "belum terbukti", "tidak", "bukan", "tanpa", "gagal",
    "no", "not", "without", "failed", "null", "insignificant",
)


def _negasi_sitasi(teks):
    """Daftar kata negasi yang terbaca di teks (dwibahasa)."""
    rendah = str(teks or "").lower()
    return [k for k in KATA_NEGASI_SITASI
            if re.search(r"\b" + re.escape(k) + r"\b", rendah)]


def _arah_p_dari_kalimat(kalimat):
    """(kode_pasangan, tanda) arah resmi pola P dari kalimat
    resminya: kode = indeks PASANGAN_ARAH_P, tanda +1 bila
    frasa 'besar' yang dipakai, -1 bila frasa 'kecil'.
    None bila kalimat tak memuat frasa pasangan mana pun."""
    rendah = str(kalimat or "").lower()
    for kode, (besar, kecil) in enumerate(PASANGAN_ARAH_P):
        if besar in rendah:
            return (kode, 1)
        if kecil in rendah:
            return (kode, -1)
    return None
# Angka format Indonesia: ribuan bertitik dan/atau desimal berkoma.
POLA_ANGKA = re.compile(
    r"[-+\u2212]?\d{1,3}(?:\.\d{3})+(?:,\d+)?"
    r"|[-+\u2212]?\d+,\d+|[-+\u2212]?\d+")
# --- SI-34 (D150-G): penilaian arah + proposisi ---
# Kandidat frasa pembanding arah. Penanda arah sebuah pola
# BUKAN daftar ini mentah-mentah: penanda = frasa kandidat yang
# muncul di kalimat arah-positif resmi pola itu tetapi TIDAK
# di kalimat arah-negatifnya (atau sebaliknya) — frasa yang
# sama di kedua arah tidak membedakan dan tidak dipakai.
KANDIDAT_ARAH = (
    "lebih tinggi", "lebih rendah", "lebih panjang",
    "lebih pendek", "lebih banyak", "lebih sedikit",
    "lebih cepat", "lebih lambat", "lebih besar",
    "lebih kecil", "lebih lama", "lebih singkat",
    "meningkat", "menurun", "bertambah", "berkurang",
    "naik", "turun")
KATA_PERBANDINGAN = (
    "lebih ", "dibanding", "daripada", "tertinggi",
    "terendah", "melebihi", "kurang dari", "naik", "turun",
    "meningkat", "menurun")
TEKS_ARAH_MELENCENG = ("Arah hubungan pola itu tidak sesuai "
                       "data terhitung.")

_cache_penanda_arah = {}


def _penanda_arah_pola(pid):
    """(frasa_arah_positif, frasa_arah_negatif) yang MEMBEDAKAN
    dua kalimat arah resmi pola W (pola_wawasan.W_TEKS);
    None bila pola tak dikenal / teksnya tak terdaftar.
    Diimpor malas agar pemeriksa tetap ringan dan murni untuk
    jawaban tanpa klaim pola."""
    if pid in _cache_penanda_arah:
        return _cache_penanda_arah[pid]
    hasil = None
    try:
        import pola_wawasan as _pw
        teks = (_pw.W_TEKS.get(pid) or {})
        pos = (teks.get("kalimat_pos") or "").lower()
        neg = (teks.get("kalimat_neg") or "").lower()
        if pos and neg:
            fp = {k for k in KANDIDAT_ARAH if k in pos}
            fn = {k for k in KANDIDAT_ARAH if k in neg}
            hasil = (fp - fn, fn - fp)
    except Exception:
        hasil = None
    _cache_penanda_arah[pid] = hasil
    return hasil


def _periksa_arah_kalimat(kalimat, idx):
    """Nilai klaim ARAH hubungan pola W dalam satu kalimat.
    Mengembalikan (daftar_entri_vonis_arah, blokir_kalimat).
    Arah hanya dinilai bila kalimat memuat frasa pembanding
    yang membedakan dari teks resmi pola itu; frasa dari dua
    arah sekaligus / tanpa frasa = tak terbaca, tidak dinilai
    (batas jujur SI-34)."""
    entri_list = []
    blokir = False
    rendah = kalimat.lower()
    for m in POLA_ID_W.finditer(kalimat):
        pid = m.group(1)
        penanda = _penanda_arah_pola(pid)
        if penanda is None:
            continue
        frasa_pos, frasa_neg = penanda
        ada_pos = any(f in rendah for f in frasa_pos)
        ada_neg = any(f in rendah for f in frasa_neg)
        if ada_pos == ada_neg:
            continue  # tak terbaca / campuran — tidak dinilai
        klaim = "pos" if ada_pos else "neg"
        entri = {"token": None, "nilai": None,
                 "metrik": "arah_pola", "tanggal": None,
                 "vonis": None, "acuan": None, "asalBlok": None,
                 "tindakan": None, "catatan": "",
                 "jenisKlaim": "arah", "kunci": f"pola:{pid}",
                 "klausa": kalimat.strip()[:160]}
        bukti = idx.get(("kekuatan_pola_tanda", f"pola:{pid}"))
        if bukti is None:
            entri["vonis"] = "tak tertelusur"
            entri["tindakan"] = "berlabel"
            entri["catatan"] = ("pola tidak ada di indeks "
                                "terbit; arah tidak dapat "
                                "diverifikasi")
            entri_list.append(entri)
            continue
        rho_tanda, asal = bukti
        entri["acuan"] = rho_tanda
        entri["asalBlok"] = asal
        if rho_tanda == 0:
            continue
        seharusnya = "pos" if rho_tanda > 0 else "neg"
        if klaim == seharusnya:
            entri["vonis"] = "cocok"
            entri["tindakan"] = "tampil"
            entri["catatan"] = (
                f"arah klaim ({klaim}) cocok dengan tanda rho "
                f"terhitung ({rho_tanda:+.2f})")
        else:
            entri["vonis"] = "melenceng"
            entri["tindakan"] = "diblokir"
            entri["catatan"] = (
                f"arah klaim ({klaim}) TERBALIK dari tanda rho "
                f"terhitung ({rho_tanda:+.2f}); kalimat ditahan "
                "gagal-tertutup")
            blokir = True
        entri_list.append(entri)
    return entri_list, blokir


def _periksa_tanda_kata_kalimat(kalimat, idx):
    """Kata tanda eksplisit 'positif'/'negatif' untuk korelasi
    pola W/P (WP-2 v4): kata yang berlawanan tanda rho
    terhitung menahan kalimat gagal-tertutup; kata yang cocok
    dicatat cocok. Tanpa kata tanda = tidak dinilai di sini."""
    entri_list = []
    blokir = False
    rendah = kalimat.lower()
    ada_pos = "positif" in rendah
    ada_neg = "negatif" in rendah
    if ada_pos == ada_neg:
        return entri_list, blokir
    klaim = "pos" if ada_pos else "neg"
    for m in POLA_ID_ANY.finditer(kalimat):
        pid = m.group(0)
        bukti = idx.get(("kekuatan_pola_tanda", f"pola:{pid}"))
        if bukti is None:
            continue
        rho_tanda, asal = bukti
        if rho_tanda == 0:
            continue
        seharusnya = "pos" if rho_tanda > 0 else "neg"
        entri = {"token": None, "nilai": None,
                 "metrik": "arah_pola", "tanggal": None,
                 "vonis": None, "acuan": rho_tanda,
                 "asalBlok": asal, "tindakan": None,
                 "catatan": "", "jenisKlaim": "arah",
                 "kunci": f"pola:{pid}",
                 "klausa": kalimat.strip()[:160]}
        if klaim == seharusnya:
            entri["vonis"] = "cocok"
            entri["tindakan"] = "tampil"
            entri["catatan"] = (
                f"kata tanda klaim ({klaim}) cocok dengan "
                f"tanda rho terhitung ({rho_tanda:+.2f})")
        else:
            entri["vonis"] = "melenceng"
            entri["tindakan"] = "diblokir"
            entri["catatan"] = (
                f"kata tanda klaim ({klaim}) TERBALIK dari "
                f"tanda rho terhitung ({rho_tanda:+.2f}); "
                "kalimat ditahan gagal-tertutup")
            blokir = True
        entri_list.append(entri)
    return entri_list, blokir


def _periksa_arah_p_kalimat(kalimat, idx):
    """Nilai klaim ARAH hubungan pola P dalam satu kalimat
    (WP-2 v4, melengkapi _periksa_arah_kalimat keluarga W).
    Bukti arah resmi pola disimpan indeks sebagai
    ("arah_pola_p_kode"/"arah_pola_p_tanda", "pola:<ID>"):
    kode pasangan frasa + tanda arah kalimat resmi terhitung.
    Frasa lawan-arah yang hadir tanpa frasa resmi = melenceng
    (kalimat ditahan gagal-tertutup); frasa resmi = cocok;
    tanpa keduanya / keduanya = tak terbaca, tidak dinilai."""
    entri_list = []
    blokir = False
    rendah = kalimat.lower()
    for m in POLA_ID_P.finditer(kalimat):
        pid = m.group(1)
        bukti_kode = idx.get(("arah_pola_p_kode", f"pola:{pid}"))
        bukti_tanda = idx.get(("arah_pola_p_tanda", f"pola:{pid}"))
        if bukti_kode is None or bukti_tanda is None:
            continue
        kode = int(bukti_kode[0])
        tanda = 1 if bukti_tanda[0] > 0 else -1
        besar, kecil = PASANGAN_ARAH_P[kode]
        frasa_resmi = besar if tanda > 0 else kecil
        frasa_lawan = kecil if tanda > 0 else besar
        ada_resmi = frasa_resmi in rendah
        ada_lawan = frasa_lawan in rendah
        if ada_resmi == ada_lawan:
            continue
        entri = {"token": None, "nilai": None,
                 "metrik": "arah_pola", "tanggal": None,
                 "vonis": None, "acuan": None, "asalBlok": None,
                 "tindakan": None, "catatan": "",
                 "jenisKlaim": "arah", "kunci": f"pola:{pid}",
                 "klausa": kalimat.strip()[:160]}
        entri["acuan"] = tanda
        entri["asalBlok"] = bukti_tanda[1]
        if ada_resmi:
            entri["vonis"] = "cocok"
            entri["tindakan"] = "tampil"
            entri["catatan"] = (
                f"arah klaim pola P ({frasa_resmi}) cocok "
                f"dengan kalimat resmi terhitung pola {pid}")
        else:
            entri["vonis"] = "melenceng"
            entri["tindakan"] = "diblokir"
            entri["catatan"] = (
                f"arah klaim pola P ({frasa_lawan}) TERBALIK "
                f"dari kalimat resmi terhitung pola {pid} "
                f"({frasa_resmi}); kalimat ditahan "
                "gagal-tertutup")
            blokir = True
        entri_list.append(entri)
    return entri_list, blokir


# ----------------------------------------------------------------
# SI-49 (D154-G): verifikasi sitasi literatur. Lihat docstring
# modul. Registri dibangun dari dokumen lokal proyek; dukungan
# dihitung sebagai irisan konsep khas dwibahasa.
TEKS_SITASI_DITAHAN = ("Klaim literatur itu ditahan karena "
                       "sitasinya tidak terverifikasi dari "
                       "pustaka proyek.")
POLA_SITASI_KURUNG = re.compile(r"\[(P\d{2}|W\d{1,2}|A\d{1,2})\]")
PENANDA_KLAIM_LITERATUR = (
    "studi menunjukkan", "studi menemukan", "menurut studi",
    "penelitian menunjukkan", "penelitian menemukan",
    "menurut penelitian", "menurut riset", "riset menunjukkan",
    "kajian menunjukkan", "menurut kajian", "meta-analisis",
    "tinjauan sistematis", "menurut literatur", "para peneliti",
    "sebuah paper", "paper menunjukkan", "bukti ilmiah",
)
