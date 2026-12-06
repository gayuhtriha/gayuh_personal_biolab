# Bagian 01 dari modul chat_context - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade chat_context.py ke dalam ruang nama modul
# chat_context, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Berkas Konteks Chat Padat — modul LIVE (Gelombang 5 Graph,
D85-G).

Menjawab temuan audit chat AI C-01/C-02/C-05 (Audit AI-01):
selama ini setiap pertanyaan chat mengirim ulang bundel konteks
besar yang sama (±11.129 token per pertanyaan pada skenario
paling mungkin; 90% pengulangan dalam percakapan 10 pertanyaan),
dan dua blok raksasa (hasil tes ±51 ribu token, rincian
aktivitas ±63 ribu token) berisiko ikut terkirim.

Modul ini menerbitkan berkas TERPISAH `chat_context.json` di
samping snapshot.json saat build_snapshot berjalan — satu-
satunya bahan yang perlu dikirim Space ke model untuk chat:
- ringkasan hari target + ringkasan 14 hari (rata-rata & ekstrem
  padat),
- indeks harian DIPERLUAS untuk seluruh riwayat (maks 120 hari
  terakhir): menambah LANGKAH, BODY BATTERY MAKS, dan RESPIRASI
  TIDUR ke indeks ringkas lama yang hanya memuat 5 ukuran
  (menutup C-05 — pertanyaan langkah/BB/napas tanggal lama tidak
  lagi buta tanpa query),
- ringkasan aktivitas khusus chat (tanpa seri rute/detak),
- ringkasan fakta analisis pasca-olahraga (usulan agen ke-10
  082, D95-G): baris padat per aktivitas terbaru (beban, label
  intensitas vs sejenis, fakta malam sesudahnya, zona dominan)
  + ringkasan per jenis — agar pertanyaan "bagaimana tenis
  terakhirku dibanding biasanya" dijawab dari fakta terhitung,
  bukan karangan. Ukurannya dibatasi agar anggaran tetap utuh,
- patokan kebiasaan ringkas per ukuran,
- agregat bulanan nilai tengah + blok rekor,
- wawasan terbit ringkas + teks hutang tidur,
- blok penghubung kejadian (hanya pola terbit),
- kontrak jembatan Lapisan 3 + pagar inti,
- peta sitasi topik -> paper dari pustaka terverifikasi
  P01-P23 (docs/research/PAPER_RESEARCH_2026.md). Topik di luar
  peta wajib berlabel "di luar pustaka proyek"; lima item
  Tidak Terverifikasi di dokumen pustaka DILARANG disitasi dan
  tidak dimuat di sini sama sekali.

ANGGARAN: total berkas < ANGGARAN_TOKEN (8.000) token dengan
heuristik terukur audit (1 token ≈ 2,7 karakter JSON padat — rasio konservatif
WP-2 v4 D171-G, menggantikan 3,5 audit AI-01). Dijaga tes T78 — pelanggaran anggaran = tes
GAGAL, bukan kejutan biaya. Sejak F-A1 (D158-G) anggaran
ditegakkan GAGAL-TERTUTUP saat pembangunan: bila susunan
melewatinya, baris indeks harian tertua dibuang satu per satu
sampai patuh dan rentang indeks dinyatakan eksplisit pada
field rentangIndeksHarian (anggaran tidak dinaikkan; tanggal
yang gugur dari indeks tetap terjangkau lewat jembatan
Lapisan 3).

Berkas ini TIDAK memuat pipelineTests dan TIDAK memuat
activityDetails, secara konstruksi (dibangun dari daftar blok
terpilih, bukan menyalin snapshot) dan diverifikasi tes.

Semua angka dihitung kode dari snapshot run yang sama +
history.db. Bahasa teks: Indonesia awam.
"""
import json
import math
import sqlite3

ANGGARAN_TOKEN = 8000
MAKS_HARI_INDEKS = 120
LABEL_LUAR_PUSTAKA = "di luar pustaka proyek"

HEADER_INDEKS = ("TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|"
                 "LANGKAH|BB_MAKS|RESP_TIDUR|OLAHRAGA|EVENT")
HEADER_AKTIVITAS = ("TANGGAL|NAMA|JENIS|MENIT|KM|HR_RATA|"
                    "HR_MAKS|KALORI")
HEADER_ANALISIS = ("TANGGAL|JENIS|BEBAN|LABEL_SEJENIS|"
                   "TENGAH_BEBAN_SEJENIS|N_SEJENIS|"
                   "TIDUR_SESUDAH_JAM|HRV_SESUDAH|ZONA_DOMINAN")
HEADER_ANALISIS_JENIS = "JENIS|JUMLAH|BEBAN_TENGAH|DURASI_TENGAH_MENIT"
# Usulan 082 (D95-G): jumlah baris aktivitas pada ringkasan
# analisis dibatasi agar total konteks tetap di dalam anggaran
# 8.000 token (ruang sisa sesudah Gelombang 5 hanya ±539 token).
# Seluruh riwayat tetap terwakili lewat ringkasan per jenis.
MAKS_ANALISIS_TERBARU = 10


def perkiraan_token(obj):
    """Perkiraan token heuristik: jumlah karakter JSON padat
    (ensure_ascii=False, separators ringkas) dibagi 2,7,
    dibulatkan ke atas (WP-2 v4, D171-G — rasio konservatif
    menggantikan 3,5 audit AI-01 agar anggaran 8.000 token
    tidak terlampaui pada tokenizer model nyata)."""
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return math.ceil(len(s) / 2.7)


# --- SI-40 (D150-G): seleksi wawasan relevan-pertanyaan ---
# Konteks chat jenuh (7.947/8.000 token pada pengukuran SI-24)
# sehingga pengayaan tidak boleh menambah — harus memilih.
# Untuk pertanyaan tertentu: pola yang relevan dengan
# pertanyaan selalu dibawa LENGKAP (kutipan/label + status
# gerbangnya utuh); pola lain turun menjadi indeks satu baris
# (id + kekuatan + jumlah pasangan) agar tetap dapat dirujuk
# keberadaannya tanpa membayar teks penuh. Komposisi internal
# konteks — tidak ada angka, aturan terbit, atau peta sitasi
# yang berubah; anggaran 8.000 token tetap dijaga tes yang
# sama (T78 atas konteks baku; T134 atas konteks terpilih).
STOPKATA_ID = {
    "yang", "dan", "atau", "ini", "itu", "saya", "aku", "kamu",
    "apa", "apakah", "kenapa", "mengapa", "bagaimana", "berapa",
    "kapan", "mana", "dengan", "untuk", "dari", "pada", "ke",
    "di", "ada", "tidak", "bukan", "juga", "sudah", "belum",
    "akan", "bisa", "dapat", "tolong", "coba", "lihat",
    "tunjukkan", "jelaskan", "tentang", "soal", "dong", "ya",
    "sih", "kok", "hari", "malam", "pagi", "kemarin", "besok",
    "tadi", "nanti", "setelah", "sebelum", "saat", "ketika",
    "dalam", "atas", "lagi", "saja", "paling", "lebih",
    "sangat", "cukup", "sering", "jarang", "selalu", "pernah",
    "gimana", "buat", "karena", "kalau", "jadi", "memang",
}
# Perluasan kata kunci pertanyaan -> istilah yang dipakai
# teks pola (kutipan P memakai bahasa awam; label W memakai
# istilah metrik). Kunci dicocokkan sebagai frasa di teks
# pertanyaan (huruf kecil).
PETA_KATA_KUNCI = {
    "tenis": ("tenis", "raket"),
    "lari": ("lari", "aktivitas", "olahraga"),
    "olahraga": ("olahraga", "aktivitas", "beban"),
    "latihan": ("latihan", "aktivitas", "beban", "olahraga"),
    "tidur": ("tidur",),
    "ngantuk": ("tidur",),
    "istirahat": ("istirahat", "tidur", "jantung"),
    "jantung": ("jantung", "detak", "hrv"),
    "hrv": ("hrv",),
    "stres": ("stres", "stress"),
    "stress": ("stres", "stress"),
    "napas": ("napas", "respirasi"),
    "respirasi": ("respirasi", "napas"),
    "langkah": ("langkah", "steps"),
    "baterai": ("battery", "baterai"),
    "battery": ("battery", "baterai"),
    "energi": ("battery", "baterai", "energi"),
    "skor tidur": ("skor", "tidur"),
    "deep": ("deep", "dalam"),
    "tidur dalam": ("deep", "dalam"),
    "terbangun": ("terjaga", "terbangun"),
    "terjaga": ("terjaga", "terbangun"),
    "oksigen": ("spo2", "oksigen"),
    "spo2": ("spo2", "oksigen"),
    "puncak": ("puncak", "maks", "tertinggi"),
    "berat": ("berat", "beban", "aktivitas"),
    # WP-9 (D179-G): perluasan kamus untuk topik plugin —
    # istilah pertanyaan dipetakan ke istilah teks pola.
    "sirkadian": ("keteraturan", "tidur", "sri"),
    "jetlag": ("jetlag", "tidur"),
    "raket": ("raket", "tenis"),
    "cooldown": ("pendinginan", "tidur"),
    "aqi": ("polusi", "udara"),
    "polusi": ("polusi", "udara"),
    "simulasi": ("simulasi", "beban"),
    "skenario": ("simulasi", "beban"),
    "eksperimen": ("eksperimen",),
    "trial": ("eksperimen",),
    "overreaching": ("overreaching", "beban", "hrv"),
    "jenuh": ("jenuh", "beban"),
    "mcu": ("mcu", "lab"),
    "lab": ("lab", "mcu"),
    "darah": ("darah", "lab"),
    "kolesterol": ("kolesterol", "lab"),
}

# WP-9 (D179-G): peta kata kunci pertanyaan -> kunci blok
# plugin snapshot. Pertanyaan yang memuat frasa ini membuka
# blok plugin PENUH terkait pada konteks terpilih (dinamis,
# hanya saat relevan) — konteks baku hanya membawa 1 baris
# status per plugin (statusPlugin, anggaran R-DEV-10).
PETA_PLUGIN_KATA_KUNCI = {
    "keteraturanSirkadian": (
        "sirkadian", "jetlag", "jam tidur", "keteraturan tidur",
        "ritme tidur", "social jetlag", "sri"),
    "kecerdasanIntermiten": (
        "tenis", "raket", "cooldown", "intermiten",
        "pendinginan", "olahraga malam"),
    "efisiensiTermalAqi": (
        "panas", "lembap", "lembab", "polusi", "aqi", "pm2.5",
        "indeks panas", "kelembapan", "kualitas udara"),
    "simulatorKeputusan": (
        "simulasi", "skenario", "simulator", "kalau latihan"),
    "eksperimenMandiri": (
        "eksperimen", "trial", "uji n=1", "n=1", "uji mandiri"),
    "detektorOverreaching": (
        "overreaching", "jenuh", "latihan berlebih",
        "parasimpatik", "kejenuhan"),
    "trajektoriKlinisMcu": (
        "mcu", "lab", "darah", "kolesterol", "hba1c",
        "asam urat", "trigliserida", "tekanan darah",
        "pemeriksaan kesehatan", "hasil lab"),
}

# Urutan & label awam ketujuh blok plugin (FP-01..FP-07).
PLUGIN_KUNCI_URUT = (
    ("keteraturanSirkadian", "FP-01", "Sirkadian"),
    ("kecerdasanIntermiten", "FP-02", "Intermiten"),
    ("efisiensiTermalAqi", "FP-03", "Termal & udara"),
    ("simulatorKeputusan", "FP-04", "Simulator"),
    ("eksperimenMandiri", "FP-05", "Eksperimen N=1"),
    ("detektorOverreaching", "FP-06", "Overreaching"),
    ("trajektoriKlinisMcu", "FP-07", "MCU"),
)


def plugin_untuk_pertanyaan(pertanyaan):
    """Daftar kunci blok plugin yang relevan dengan pertanyaan
    (frasa kata kunci PETA_PLUGIN_KATA_KUNCI, huruf kecil).
    Kosong bila tidak ada frasa yang cocok."""
    rendah = str(pertanyaan or "").lower()
    return [kunci for kunci, frasa in PETA_PLUGIN_KATA_KUNCI.items()
            if any(f in rendah for f in frasa)]


def _kata_pertanyaan(teks):
    """Himpunan istilah pencarian dari teks pertanyaan:
    token kata (huruf kecil, >= 3 huruf, tanpa kata henti)
    ditambah perluasan PETA_KATA_KUNCI."""
    rendah = "".join(
        ch if (ch.isalnum() or ch.isspace()) else " "
        for ch in str(teks or "").lower())
    kata = {w for w in rendah.split()
            if len(w) >= 3 and w not in STOPKATA_ID}
    for kunci, istilah in PETA_KATA_KUNCI.items():
        if kunci in rendah:
            kata.update(istilah)
    return kata


def _skor_relevansi(teks_pola, kata):
    """Jumlah istilah pertanyaan yang muncul di teks pola."""
    rendah = str(teks_pola or "").lower()
    return sum(1 for k in kata if k in rendah)


def pilih_konteks_pertanyaan(konteks, pertanyaan):
    """Kembalikan SALINAN konteks yang pola wawasannya dipilih
    menurut relevansi ke pertanyaan (SI-40). Pola relevan
    dibawa lengkap; sisanya menjadi indeks satu baris.
    pertanyaan kosong -> konteks dikembalikan apa adanya
    (objek yang sama). Peta sitasi dan blok lain tidak
    disentuh."""
    if not pertanyaan or not str(pertanyaan).strip():
        return konteks
    if "pola" in str(pertanyaan).lower():
        # Pertanyaan tentang pola pada umumnya: semua pola
        # relevan — konteks baku apa adanya.
        return konteks
    import copy
    hasil = copy.deepcopy(konteks)
    kata = _kata_pertanyaan(pertanyaan)
    relevan_p, indeks_p = [], []
    blok_p = hasil.get("penghubungKejadian") or {}
    pola_penuh = []
    baris_indeks_p = []
    for p in blok_p.get("pola") or []:
        teks = f"{p.get('id')} {p.get('kutipan') or ''}"
        if _skor_relevansi(teks, kata) >= 1:
            relevan_p.append(p.get("id"))
            pola_penuh.append(p)
        else:
            indeks_p.append(p.get("id"))
            baris_indeks_p.append(
                f"{p.get('id')}·{p.get('kekuatan')}·"
                f"{p.get('jumlahPasangan')}")
    if blok_p and indeks_p:
        blok_p["pola"] = pola_penuh
        blok_p["polaIndeks"] = baris_indeks_p
        blok_p["catatanIndeks"] = (
            "Pola pada polaIndeks dan baris W berlabel INDEKS "
            "hanya indeks keberadaan (tidak relevan dengan "
            "pertanyaan ini) — jangan dikutip; kutip hanya "
            "pola yang dibawa lengkap.")
    relevan_w, indeks_w = [], []
    teks_w = hasil.get("polaWawasanRingkas")
    if teks_w:
        baris = teks_w.splitlines()
        kepala, isi = baris[:2], baris[2:]
        baris_baru = list(kepala)
        for b in isi:
            sel = b.split("|")
            pid = sel[0].strip() if sel else ""
            label = sel[3] if len(sel) > 3 else ""
            if _skor_relevansi(f"{pid} {label}", kata) >= 1:
                relevan_w.append(pid)
                baris_baru.append(b)
            else:
                indeks_w.append(pid)
                if len(sel) >= 4:
                    baris_baru.append(
                        f"{sel[0]}|{sel[1]}|{sel[2]}|"
                        "INDEKS (jangan dikutip)")
                else:
                    baris_baru.append(b)
        if indeks_w:
            hasil["polaWawasanRingkas"] = "\n".join(baris_baru)
    if not indeks_p and not indeks_w:
        # Semua pola relevan: seleksi no-op — konteks baku
        # dikembalikan apa adanya (tanpa beban metadata).
        return konteks
    hasil["pemilihanPola"] = {
        "relevanP": relevan_p, "indeksP": indeks_p,
        "relevanW": relevan_w, "indeksW": indeks_w,
    }
    return hasil


def ukuran_byte(obj):
    return len(json.dumps(obj, ensure_ascii=False,
                           separators=(",", ":")).encode("utf-8"))


def _stabilkan_perkiraan(konteks):
    """Isi perkiraanToken sampai stabil terhadap jumlah
    digitnya sendiri (maks 3 lintasan)."""
    for _ in range(3):
        est = perkiraan_token(konteks)
        if est == konteks.get("perkiraanToken"):
            break
        konteks["perkiraanToken"] = est


def _tegakkan_anggaran_indeks(konteks, target=ANGGARAN_TOKEN):
    """F-A1 (D158-G, keputusan user 2026-12-04 07:34) —
    penegakan anggaran konteks GAGAL-TERTUTUP saat
    pembangunan. Anggaran tetap ANGGARAN_TOKEN (8.000,
    parameter target bawaan). WP-9 (D179-G): pemanggil boleh
    memberi target LEBIH KETAT untuk konteks terpilih per
    pertanyaan — invarian T134 (konteks terpilih selalu lebih
    ramping dari baku) ditegakkan struktural, karena baku
    dapat melompat jauh di bawah anggaran lewat penurunan
    pola berkelompok sedangkan konteks terpilih berhenti
    tepat di bawah anggaran lewat baris indeks yang halus;
    baris status plugin WP-9 memakan ruang bebas itu.
    keputusan desain terkunci D85-G — TIDAK dinaikkan).
    Bila perkiraan token konteks >= anggaran, baris indeks
    harian TERTUA dibuang satu per satu (kepala tabel
    dipertahankan) sampai perkiraan < anggaran. Rentang
    tanggal indeks yang dipertahankan dinyatakan eksplisit
    pada field rentangIndeksHarian (dari/sampai/jumlahBaris/
    barisDibuang) — tidak ada yang hilang diam-diam; tanggal
    yang gugur dari indeks tetap terjangkau lewat blok
    jembatanLapisan3 yang memang ada di konteks untuk
    tanggal di luar jendela. Indeks tidak pernah dibuang
    sampai kosong: minimal 1 baris data dipertahankan."""
    baris = (konteks.get("indeksHarian") or "").splitlines()
    if len(baris) < 2:
        return
    kepala, data = baris[0], list(baris[1:])
    total_awal = len(data)

    def _rentang():
        return {
            "dari": data[0].split("|")[0] if data else None,
            "sampai": data[-1].split("|")[0] if data else None,
            "jumlahBaris": len(data),
            "barisDibuang": total_awal - len(data),
        }

    konteks["rentangIndeksHarian"] = _rentang()
    _stabilkan_perkiraan(konteks)
    while (konteks.get("perkiraanToken") or 0) >= target \
            and len(data) > 1:
        data = data[1:]
        konteks["indeksHarian"] = "\n".join([kepala] + data)
        konteks["rentangIndeksHarian"] = _rentang()
        _stabilkan_perkiraan(konteks)
    # WP-2 v4 (D171-G): estimator token naik dari /3,5 ke /2,7
    # membuat tuas indeks saja TIDAK cukup pada data nyata
    # (terukur: basis konteks tanpa indeks pun ~9.243 token).
    # Penegakan diperluas menjadi KASKADE gagal-tertutup yang
    # semuanya TERCATAT di field penegakanAnggaran — tidak ada
    # yang hilang diam-diam:
    #   tuas 2: baris aktivitasTerakhir TERTUA dibuang satu per
    #     satu (baris terbaru dipertahankan; riwayat penuh tetap
    #     terjangkau lewat ringkasan per jenis analisisOlahraga
    #     + jembatan Lapisan 3);
    #   tuas 3: pola penghubungKejadian (P) dengan |kekuatan|
    #     TERLEMAH diturunkan menjadi polaIndeks satu baris
    #     (mekanisme indeks SI-40 yang sama: keberadaan tercatat,
    #     tidak boleh dikutip) — hanya pada konteks BAKU (tanpa
    #     pemilihanPola per pertanyaan);
    #   tuas 4: baris analisisOlahraga.terbaru tertua dibuang.
    catatan = {"tuas": [], "barisAktivitasDibuang": 0,
               "polaPDiturunkanKeIndeks": [],
               "barisAnalisisDibuang": 0}
    if (konteks.get("perkiraanToken") or 0) >= target:
        baris_a = (konteks.get("aktivitasTerakhir")
                   or "").splitlines()
        if len(baris_a) >= 2:
            kepala_a, data_a = baris_a[0], list(baris_a[1:])
            awal_a = len(data_a)
            while (konteks.get("perkiraanToken") or 0) \
                    >= target and len(data_a) > 1:
                data_a = data_a[:-1]
                konteks["aktivitasTerakhir"] = "\n".join(
                    [kepala_a] + data_a)
                _stabilkan_perkiraan(konteks)
            if len(data_a) < awal_a:
                catatan["tuas"].append("aktivitasTerakhir")
                catatan["barisAktivitasDibuang"] = \
                    awal_a - len(data_a)
    if (konteks.get("perkiraanToken") or 0) >= target:
        blok_p = konteks.get("penghubungKejadian") or {}
        pola = list(blok_p.get("pola") or [])
        if pola:
            # Konteks terpilih (SI-40): pola relevan KUAT
            # (|kekuatan| >= 0,55) dilindungi dari penurunan —
            # pola relevan lemah tetap dapat diturunkan agar
            # konteks terpilih selalu lebih ramping dari baku
            # (invarian T134).
            relevan_kuat = set()
            if "pemilihanPola" in konteks:
                relevan_kuat = {
                    x.get("id") for x in pola
                    if abs(x.get("kekuatan") or 0) >= 0.55}
            urut = sorted(
                (x for x in pola if x.get("id") not in relevan_kuat),
                key=lambda x: abs(x.get("kekuatan") or 0))
            for calon in urut:
                if (konteks.get("perkiraanToken") or 0) \
                        < target:
                    break
                if len(pola) <= 1:
                    break
                pola.remove(calon)
                blok_p.setdefault("polaIndeks", []).append(
                    f"{calon.get('id')}·{calon.get('kekuatan')}·"
                    f"{calon.get('jumlahPasangan')}")
                blok_p["pola"] = pola
                blok_p["catatanIndeks"] = (
                    "Pola pada polaIndeks hanya indeks "
                    "keberadaan (diturunkan penegakan anggaran "
                    "konteks WP-2) — jangan dikutip; kutip "
                    "hanya pola yang dibawa lengkap.")
                catatan["polaPDiturunkanKeIndeks"].append(
                    calon.get("id"))
                _stabilkan_perkiraan(konteks)
            if catatan["polaPDiturunkanKeIndeks"]:
                catatan["tuas"].append("polaPKeIndeks")
    if (konteks.get("perkiraanToken") or 0) >= target:
        ao = konteks.get("analisisOlahraga") or {}
        baris_an = (ao.get("terbaru") or "").splitlines()
        if len(baris_an) >= 2:
            kepala_an, data_an = baris_an[0], list(baris_an[1:])
            awal_an = len(data_an)
            while (konteks.get("perkiraanToken") or 0) \
                    >= target and len(data_an) > 1:
                data_an = data_an[:-1]
                ao["terbaru"] = "\n".join([kepala_an] + data_an)
                _stabilkan_perkiraan(konteks)
            if len(data_an) < awal_an:
                catatan["tuas"].append("analisisOlahraga")
                catatan["barisAnalisisDibuang"] = \
                    awal_an - len(data_an)
    if (konteks.get("perkiraanToken") or 0) >= target:
        # tuas 5: item wawasanTerbit prioritas terbawah (urutan
        # blok = urutan prioritas pipeline) dibuang dari akhir.
        waw = list(konteks.get("wawasanTerbit") or [])
        awal_w = len(waw)
        while (konteks.get("perkiraanToken") or 0) \
                >= target and len(waw) > 1:
            waw = waw[:-1]
            konteks["wawasanTerbit"] = waw
            _stabilkan_perkiraan(konteks)
        if len(waw) < awal_w:
            catatan["tuas"].append("wawasanTerbit")
            catatan["itemWawasanDibuang"] = awal_w - len(waw)
    if catatan["tuas"]:
        konteks["penegakanAnggaran"] = catatan
        _stabilkan_perkiraan(konteks)
        # Catatan penegakan itu sendiri memakan token — lintasan
        # akhir: bila pencatatan membuat konteks kembali melewati
        # anggaran, buang baris aktivitas tertua lagi (lalu item
        # wawasan terbawah) sampai patuh, hitungan catatan
        # diperbarui setiap putaran.
        _jaga = 0
        while (konteks.get("perkiraanToken") or 0) \
                >= target and _jaga < 80:
            _jaga += 1
            ao_f = konteks.get("analisisOlahraga") or {}
            baris_an_f = (ao_f.get("terbaru") or "").splitlines()
            baris_a = (konteks.get("aktivitasTerakhir")
                       or "").splitlines()
            if len(baris_an_f) > 2:
                ao_f["terbaru"] = "\n".join(baris_an_f[:-1])
                catatan["barisAnalisisDibuang"] = \
                    catatan.get("barisAnalisisDibuang", 0) + 1
                if "analisisOlahraga" not in catatan["tuas"]:
                    catatan["tuas"].append("analisisOlahraga")
            elif len(baris_a) > 2:
                konteks["aktivitasTerakhir"] = "\n".join(
                    baris_a[:-1])
                catatan["barisAktivitasDibuang"] = \
                    catatan.get("barisAktivitasDibuang", 0) + 1
            elif len(konteks.get("wawasanTerbit") or []) > 1:
                konteks["wawasanTerbit"] = \
                    (konteks.get("wawasanTerbit") or [])[:-1]
                catatan["itemWawasanDibuang"] = \
                    catatan.get("itemWawasanDibuang", 0) + 1
                if "wawasanTerbit" not in catatan["tuas"]:
                    catatan["tuas"].append("wawasanTerbit")
            else:
                break
            konteks["penegakanAnggaran"] = catatan
            _stabilkan_perkiraan(konteks)


def _ingatan_konteks(conn):
    """SI-72 (D167-G): ingatan chat faktual atas konteks
    tercatat user — lapisan TERHITUNG dari tabel life_events.
    Isinya hanya field terstruktur: tanggal, tipe, label (kata
    user yang diringkas setia oleh pengklasifikasi), nilai
    skala, jam + durasi yang DIHITUNG KODE, status konfirmasi.
    Teks asli (kolom catatan) SENGAJA tidak dibaca ke sini —
    konteks baku tidak membawa teks bebas user (anggaran
    8.000 dijaga penegakan F-A1; baris indeks tertua yang
    gugur lebih dulu bila bagian ini tumbuh). None bila
    simpanan masih kosong — konteks lama tidak berubah."""
    try:
        rows = conn.execute(
            "SELECT tanggal, tipe_event, label, nilai_angka,"
            " jam_mulai, jam_selesai, status_konfirmasi"
            " FROM life_events ORDER BY tanggal DESC, id DESC"
        ).fetchall()
    except sqlite3.Error:
        return None
    if not rows:
        return None
    import life_events as _le
    hitungan, terakhir = {}, {}
    terbaru = []
    for (tgl, tipe, label, nilai, jm, js, status) in rows:
        hitungan[tipe] = hitungan.get(tipe, 0) + 1
        if tipe not in terakhir:
            terakhir[tipe] = tgl
        if len(terbaru) < 12:
            item = {"tanggal": tgl, "tipe": tipe, "label": label,
                    "statusKonfirmasi": status}
            if nilai is not None:
                item["nilaiAngka"] = nilai
            if jm is not None:
                item["jamMulai"] = jm
            if js is not None:
                item["jamSelesai"] = js
            dur = _le.hitung_durasi_menit(jm, js)
            if dur is not None:
                item["durasiMenit"] = dur
            terbaru.append(item)
    return {
        "aturan": ("Jawab pertanyaan riwayat konteks user "
                   "('terakhir kali aku ... kapan', 'berapa "
                   "kali ...') HANYA dari bagian ini — tanggal "
                   "dan label persis seperti tertulis di sini. "
                   "Konteks yang tidak ada di bagian ini "
                   "dinyatakan 'belum tercatat'. Jangan "
                   "menyimpulkan sebab-akibat dari catatan "
                   "konteks; kaitan ke data dihitung pipeline, "
                   "bukan dikarang di chat."),
        "jumlahTotal": len(rows),
        "hitunganPerTipe": hitungan,
        "terakhirPerTipe": terakhir,
        "terbaru": terbaru,
    }


def _fmt(v):
    """Angka padat mesin: bulat -> integer; selain itu 1 desimal
    titik; None -> '-' (pola _fmt_kompak snapshot)."""
    if v is None:
        return "-"
    f = float(v)
    if f == int(f):
        return str(int(f))
    return f"{f:.1f}"
