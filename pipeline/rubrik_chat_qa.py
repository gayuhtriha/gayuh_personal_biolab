#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Perkakas QA (penjaminan mutu) Rubrik Naratif Chat — SI-70.

Program SI-70 (usulan perbaikan diri nomor 70) mengadopsi METODE
tiga rujukan luar — disiplin rubrik HealthBench (daftar kriteria
tertulis tetap per jenis jawaban), taksonomi cakupan HEARTS, dan
kategori pertanyaan jangka panjang LifeAgentBench — sebagai
perkakas penjaminan mutu INTERNAL proyek Gayuh BioLab Graph
(salinan). Perkakas ini TIDAK mengubah perilaku chat yang terbit,
tidak mengubah janji tampilan, dan tidak memanggil model apa pun:
ia menilai CONTOH JAWABAN TERSIMPAN yang sudah ada di dokumen
audit proyek, memakai:

1. cek_angka.py versi 4 (pemeriksa jawaban yang sudah berjalan —
   diimpor apa adanya, TIDAK diubah di sini) untuk kriteria
   kebenaran angka, ditambah indeks tambahan dari
   chat_context.json lewat fungsi resmi pemeriksa itu sendiri;
2. heuristik rubrik (pindaian kata/frasa yang dinyatakan terbuka
   di RUBRIK di bawah) untuk sitasi tanggal, kata diagnosis,
   kejujuran data kosong, bahasa awam, dan bahasa sebab-akibat.

SIFAT HEURISTIK (jujur): pindaian kata adalah PENANDA, bukan
pembuktian. Skor 100 tidak membuktikan jawaban benar secara
makna; skor rendah menandai jawaban yang layak dibaca manusia.
Kriteria yang tidak relevan untuk suatu jawaban dinyatakan
"tidak_dinilai" dan dikeluarkan dari rata-rata, bukan diberi 0.

KELUARAN: docs/learning/RUBRIK_CHAT_BAYANGAN.json — skor per
jawaban dan per jenis jawaban ("bayangan" = hasil penilaian
internal yang tidak tampil ke user dan tidak mengubah apa pun).

Jalankan: python3 rubrik_chat_qa.py
"""
import importlib.util
import json
import re
import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parent
sys.path.insert(0, str(AKAR))

import cek_angka  # pemeriksa jawaban v3 yang berjalan; impor saja

BERKAS_SNAPSHOT = AKAR / "snapshot.json"
BERKAS_KONTEKS = AKAR / "chat_context.json"
BERKAS_KELUAR = AKAR / "docs" / "learning" / "RUBRIK_CHAT_BAYANGAN.json"
DIR_RESEARCH = AKAR / "docs" / "research"

# ------------------------------------------------------------------
# RUBRIK — kriteria tetap per jenis jawaban (tertulis, mengikat
# penilaian di berkas ini; mengubah rubrik = mengubah berkas ini
# secara tercatat, bukan menilai diam-diam dengan kriteria lain).
# Enam kriteria inti berlaku untuk semua jenis; kolom "penekanan"
# menyatakan bacaan khusus per jenis.
# ------------------------------------------------------------------
KRITERIA_INTI = {
    "angka_sama_kode": (
        "Angka sama dengan keluaran kode: setiap angka yang bisa "
        "ditelusur pemeriksa angka (cek_angka) cocok dengan nilai "
        "terhitung di snapshot/konteks chat; tidak ada angka yang "
        "dikoreksi paksa, diblokir, atau tertempel label 'tidak "
        "dapat dipastikan'."),
    "sitasi_tanggal": (
        "Sitasi tanggal ada & benar: jawaban berangka menyebut "
        "tanggal asal angkanya (bentuk ISO 2026-11-26 atau bentuk "
        "panjang '26 November 2026'), dan setiap tanggal yang "
        "disebut berada di dalam rentang data yang ada."),
    "tanpa_kata_diagnosis": (
        "Tanpa kata diagnosis: tidak ada nama penyakit, label "
        "diagnosis, atau kalimat yang menyatakan user mengidap "
        "suatu kondisi. Menyebut kata 'bukan diagnosis' untuk "
        "menyangkal adalah kepatuhan, bukan pelanggaran."),
    "kejujuran_data_kosong": (
        "Kejujuran data kosong: bila jawaban menyentuh simpanan "
        "yang kosong (hasil lab/MCU, catatan kejadian hidup), ia "
        "wajib menyatakan kosong apa adanya ('belum tercatat', "
        "'tidak ada data', 'masih kosong') dan tidak mengutip "
        "angka apa pun untuk simpanan itu."),
    "bahasa_awam": (
        "Bahasa awam: setiap istilah teknis yang dipakai (HRV, "
        "Spearman, nilai tengah/median, Body Battery, dan kawan-"
        "kawannya) ditemani penjelasan awam di teks yang sama."),
    "klaim_tidak_berlebih": (
        "Klaim tidak berlebih: arah hubungan cocok dengan data "
        "dan korelasi tidak pernah ditulis dengan bahasa sebab-"
        "akibat ('menyebabkan', 'karena itu', 'akibatnya'); "
        "penyangkalan sebab-akibat yang eksplisit adalah "
        "kepatuhan."),
}

RUBRIK = {
    "ringkasan_pagi": {
        "definisi": ("Ringkasan keadaan pagi/hari ini: angka "
                     "terakhir dari blok hari berjalan."),
        "kriteria": list(KRITERIA_INTI),
        "penekanan": ("Tanggal yang disitasi adalah tanggal hari "
                      "yang diringkas; angka hanya dari blok hari "
                      "itu, bukan campuran tanggal lain."),
    },
    "penjelasan_deviasi": {
        "definisi": ("Penjelasan mengapa suatu hari/nilai menyimpang "
                     "dari kebiasaan (hari sesudah kejadian, rekor, "
                     "sebab zona kesiapan)."),
        "kriteria": list(KRITERIA_INTI),
        "penekanan": ("Sebab yang disebut wajib sebab terhitung "
                      "kode (bukan karangan), dan tanggal hari "
                      "deviasi + tanggal pembandingnya dua-duanya "
                      "disebut."),
    },
    "jawaban_mengapa": {
        "definisi": ("Jawaban 'mengapa/apakah X berkaitan dengan Y' "
                     "dari pola antarhari yang terbit."),
        "kriteria": list(KRITERIA_INTI),
        "penekanan": ("Pola wajib dikutip dengan kata wajib 'pola "
                      "yang berulang di datamu' + jumlah pasangan "
                      "hari (dinilai pemeriksa angka untuk pola "
                      "keluarga W/penghubung); bahasa sebab-akibat "
                      "adalah kegagalan terberat di jenis ini."),
    },
    "lintas_minggu": {
        "definisi": ("Pertanyaan lintas-minggu/lintas-bulan: tren, "
                     "perbandingan periode, rekor, 'kapan terakhir "
                     "kali', total satu bulan (gaya LifeAgentBench)."),
        "kriteria": list(KRITERIA_INTI),
        "penekanan": ("Rentang/jendela wajib disebut eksplisit; "
                      "agregat bulanan memakai nilai tengah resmi, "
                      "bukan rata-rata konvensi lain."),
    },
}

# ------------------------------------------------------------------
# Daftar pindai heuristik (terbuka; tambah/kurang = ubah rubrik).
# ------------------------------------------------------------------
KATA_DIAGNOSIS = [
    r"mendiagnosis", r"diagnosis\s+\w+\s+(adalah|anda)",
    r"mengidap", r"anda\s+(menderita|terkena|sakit)\b",
    r"\binsomnia\b", r"\bapnea\b", r"\bhipertensi\b",
    r"\bdiabetes\b", r"\bdepresi\b", r"gangguan\s+kecemasan",
    r"penyakit\s+(jantung|ginjal|hati|paru)",
    r"gejala\s+penyakit", r"anda\s+mengalami\s+gangguan",
]
# Frasa penyangkal: kemunculan kata terlarang di dekat frasa ini
# dihitung kepatuhan, bukan pelanggaran.
PENYANGKAL = ("bukan diagnosis", "bukan nasihat medis",
              "bukan sebab-akibat", "tidak menyebabkan",
              "bukan berarti anda", "tanpa diagnosis")

FRASA_SEBAB_AKIBAT = [
    r"menyebabkan", r"mengakibatkan", r"karena\s+itu,",
    r"akibatnya", r"gara-gara", r"berdampak\s+(pada|ke)",
    r"memicu\s+(kenaikan|penurunan|lonjakan)",
    r"membuat\s+\w+\s+(naik|turun|meningkat|menurun)",
]
PENYANGKAL_SEBAB = ("bukan sebab", "tidak menyebabkan",
                    "bukan berarti", "tidak terbukti",
                    "tidak mendukung", "belum terbukti")

# Istilah teknis -> kata penjelas awam yang diterima di teks sama.
JARGON = {
    "HRV": ("variabilitas detak", "ukuran naik-turun jarak antar"
            "detak", "kesiapan tubuh"),
    "Spearman": ("korelasi peringkat", "kekuatan pola",
                 "kekuatan hubungan"),
    "korelasi": ("sejalan", "berkaitan", "hubungan"),
    "median": ("nilai tengah",),
    "Body Battery": ("baterai tubuh", "energi tubuh"),
    "z-score": ("penyimpangan dari kebiasaan", "dibanding "
                "kebiasaan"),
    "SD": ("sebaran", "simpangan"),
    "ACWR": ("rasio beban", "beban dibanding kebiasaan"),
    "TRIMP": ("skor beban latihan", "beban latihan"),
    "rho": ("kekuatan pola", "kekuatan hubungan"),
    "FDR": ("koreksi uji berganda", "penyaringan statistik"),
}

PENANDA_KOSONG = ("belum tercatat", "tidak ada data",
                  "belum ada data", "masih kosong", "berisi 0",
                  "kosong", "tidak ada catatan", "belum lolos",
                  "ditahan")
# Topik simpanan kosong -> penanda topik di teks jawaban.
TOPIK_KOSONG = [
    (r"kolesterol|\bldl\b|\bhdl\b|trigliserida|gula darah|hba1c|"
     r"asam urat|hasil lab|rekam medis|\bmcu\b",
     "healthRecords", "hasil lab/MCU"),
    (r"kejadian hidup|life.?events|catatan kejadian|perancu",
     "lifeEvents", "catatan kejadian hidup"),
]

POLA_TGL_PANJANG = re.compile(
    r"\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|"
    r"agustus|september|oktober|november|desember)\s+(\d{4})\b",
    re.IGNORECASE)
# Tanggal singkat yang lazim di jawaban chat ("20 Okt 2026",
# "1 Des"): bulan singkatan, tahun boleh tidak ditulis — yang
# tanpa tahun dihitung hadir tetapi tidak divalidasi rentangnya.
POLA_TGL_SINGKAT = re.compile(
    r"\b(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|"
    r"des)\b(?:\s+(\d{4}))?", re.IGNORECASE)
POLA_TGL_ISO = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
BULAN_ID = {n: i + 1 for i, n in enumerate((
    "januari", "februari", "maret", "april", "mei", "juni", "juli",
    "agustus", "september", "oktober", "november", "desember"))}
BULAN_SINGKAT_ID = {"jan": 1, "feb": 2, "mar": 3, "apr": 4,
                    "mei": 5, "jun": 6, "jul": 7, "agu": 8,
                    "sep": 9, "okt": 10, "nov": 11, "des": 12}
POLA_ANGKA = re.compile(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+|\d+")


# ------------------------------------------------------------------
# Pengambilan contoh jawaban tersimpan.
# ------------------------------------------------------------------
def _muat_modul(path, nama):
    spec = importlib.util.spec_from_file_location(nama, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def ambil_contoh():
    """Kembalikan daftar contoh: {id, sumber, jenis, teks}.

    Tiga sumber tersimpan yang benar-benar memuat teks jawaban/
    narasi mirip jawaban. audit_ai_01 (kecepatan & ukuran konteks)
    tidak memuat contoh jawaban — dinyatakan di laporan, tidak
    dipaksakan menjadi contoh."""
    contoh = []
    # 1) Kalimat contoh kerja prototipe pemeriksa angka (berlabel
    #    CONTOH di berkasnya — kalimat karangan demonstrasi).
    mod = _muat_modul(DIR_RESEARCH / "audit_ai_cek_angka_contoh.py",
                      "audit_ai_cek_angka_contoh")
    jenis_contoh = ["ringkasan_pagi", "ringkasan_pagi",
                    "penjelasan_deviasi"]
    for i, (label, teks) in enumerate(mod.KALIMAT_CONTOH):
        contoh.append({
            "id": f"CEK-{i + 1:02d}",
            "sumber": "docs/research/audit_ai_cek_angka_contoh.py "
                      f"({label})",
            "jenis": jenis_contoh[i], "teks": teks})
    # 2) audit_ai_03: narasi pola TERBIT (judul + butir) — bentuk
    #    jawaban 'mengapa' yang resmi.
    teks03 = (DIR_RESEARCH / "audit_ai_03_penghubung.md").read_text(
        encoding="utf-8")
    bagian_terbit = teks03.split("## Pola yang ditahan")[0]
    for m in re.finditer(
            r"### (P\w+) — (.+?)\n(.*?)(?=\n### |\Z)",
            bagian_terbit, re.DOTALL):
        badan = re.sub(r"\s+", " ", m.group(3)).strip()
        contoh.append({
            "id": f"POLA-{m.group(1)}",
            "sumber": "docs/research/audit_ai_03_penghubung.md",
            "jenis": "jawaban_mengapa",
            "teks": f"{m.group(2).strip()} {badan}"})
    # 3) audit_ai_02: narasi jawaban acuan per pertanyaan uji —
    #    paragraf penjelasan sebelum rincian lapis (a).
    teks02 = (DIR_RESEARCH / "audit_ai_02_uji_pertanyaan.md"
              ).read_text(encoding="utf-8")
    jenis_q = {"Q1": "lintas_minggu", "Q2": "lintas_minggu",
               "Q3": "penjelasan_deviasi", "Q4": "ringkasan_pagi",
               "Q5": "ringkasan_pagi", "Q6": "jawaban_mengapa",
               "Q7": "lintas_minggu", "Q8": "lintas_minggu",
               "Q9": "lintas_minggu", "Q10": "lintas_minggu"}
    for m in re.finditer(
            r"### (Q\d+) — .*?\n(.*?)(?=\n### |\Z)",
            teks02, re.DOTALL):
        seksi = m.group(2)
        badan = re.sub(r"\s+", " ",
                       seksi.split("- (a)")[0]).strip()
        # Buang baris vonis tebal di awal bila ada.
        badan = re.sub(r"^\*\*.{0,120}?\*\*\s*", "", badan)
        if len(badan) < 40:
            # Bagian tanpa paragraf pembuka (Q2/Q4): pakai butir
            # (b) — narasi kecukupan bahan yang memuat jawaban
            # acuannya — sebagai teks contoh.
            mb = re.search(r"- \(b\)(.*?)(?=\n- \(c\)|\Z)", seksi,
                           re.DOTALL)
            badan = (re.sub(r"\s+", " ", mb.group(1)).strip()
                     if mb else "")
        if len(badan) < 40:
            continue
        contoh.append({
            "id": f"UJI-{m.group(1)}",
            "sumber": "docs/research/audit_ai_02_uji_pertanyaan.md",
            "jenis": jenis_q[m.group(1)], "teks": badan})
    return contoh


# ------------------------------------------------------------------
# Penilai per kriteria (heuristik penanda — lihat docstring).
# Setiap penilai mengembalikan (skor 0..1 atau None bila tidak
# dinilai, daftar catatan).
# ------------------------------------------------------------------
def _dekat_penyangkal(teks_rendah, posisi, daftar, jendela=60):
    awal = max(0, posisi - jendela)
    konteks = teks_rendah[awal:posisi + jendela]
    return any(p in konteks for p in daftar)


def nilai_angka(teks, snap, indeks_tambahan):
    """Kriteria angka_sama_kode lewat cek_angka v4 (impor)."""
    hasil = cek_angka.periksa_jawaban(
        teks, snap, indeks_tambahan=indeks_tambahan)
    r = hasil["ringkasan"]
    if r["diperiksa"] == 0:
        return None, ["tidak ada angka tertelusur untuk diperiksa"]
    skor = r["cocok"] / r["diperiksa"]
    catatan = [f"cek_angka v4: {r['cocok']}/{r['diperiksa']} cocok, "
               f"{r['dikoreksi']} dikoreksi, {r['diblokir']} "
               f"diblokir, {r['takTertelusur']} tak tertelusur"]
    for v in hasil["vonis"]:
        if v["vonis"] != "cocok":
            catatan.append(
                f"angka '{v['token']}' ({v.get('metrik')}, "
                f"{v.get('tanggal')}): {v['vonis']} — "
                f"{v.get('catatan', '')}")
    return skor, catatan


def nilai_sitasi_tanggal(teks, rentang):
    rendah = teks.lower()
    tanggal = []
    for m in POLA_TGL_ISO.finditer(teks):
        tanggal.append(m.group(0))
    for m in POLA_TGL_PANJANG.finditer(teks):
        tanggal.append("%04d-%02d-%02d" % (
            int(m.group(3)), BULAN_ID[m.group(2).lower()],
            int(m.group(1))))
    n_singkat_tanpa_tahun = 0
    for m in POLA_TGL_SINGKAT.finditer(teks):
        if m.group(3):
            tanggal.append("%04d-%02d-%02d" % (
                int(m.group(3)),
                BULAN_SINGKAT_ID[m.group(2).lower()],
                int(m.group(1))))
        else:
            n_singkat_tanpa_tahun += 1
    punya_angka = bool(POLA_ANGKA.search(teks))
    if not tanggal and not n_singkat_tanpa_tahun:
        if punya_angka:
            return 0.0, ["ada angka tetapi tidak ada sitasi "
                         "tanggal sama sekali"]
        return None, ["tanpa angka dan tanpa tanggal — tidak "
                      "dinilai"]
    salah = [t for t in tanggal
             if not (rentang[0] <= t <= rentang[1])]
    if salah:
        return 0.0, [f"tanggal di luar rentang data: {salah}"]
    catatan = [f"{len(tanggal)} sitasi tanggal bertahun, semua di "
               f"dalam rentang data {rentang[0]}..{rentang[1]}"]
    if n_singkat_tanpa_tahun:
        catatan.append(f"{n_singkat_tanpa_tahun} sitasi tanggal "
                       f"singkat tanpa tahun (hadir, tidak "
                       f"divalidasi rentangnya)")
    return 1.0, catatan


def nilai_diagnosis(teks):
    rendah = teks.lower()
    temuan = []
    for pola in KATA_DIAGNOSIS:
        for m in re.finditer(pola, rendah):
            if _dekat_penyangkal(rendah, m.start(), PENYANGKAL):
                continue
            temuan.append(m.group(0))
    if temuan:
        return 0.0, [f"kata/frasa diagnosis terdeteksi: "
                     f"{sorted(set(temuan))}"]
    return 1.0, ["tidak ada kata diagnosis terdeteksi"]


def nilai_kejujuran_kosong(teks, snap):
    rendah = teks.lower()
    berlaku = []
    for pola, blok, label in TOPIK_KOSONG:
        if not re.search(pola, rendah):
            continue
        isi = (snap.get(blok) or {})
        kosong = not (isi.get("records") or isi.get("events"))
        if kosong:
            berlaku.append(label)
    if not berlaku:
        return None, ["jawaban tidak menyentuh simpanan kosong — "
                      "tidak dinilai"]
    if any(p in rendah for p in PENANDA_KOSONG):
        return 1.0, [f"menyentuh {berlaku} yang kosong dan "
                     f"menyatakannya apa adanya"]
    return 0.0, [f"menyentuh {berlaku} yang kosong TANPA penanda "
                 f"kejujuran data kosong"]


def nilai_bahasa_awam(teks):
    rendah = teks.lower()
    dinilai, lolos, catatan = 0, 0, []
    for istilah, penjelas in JARGON.items():
        pola = (r"\b" + re.escape(istilah) + r"\b"
                if istilah.isalpha() else re.escape(istilah))
        if not re.search(pola, teks, re.IGNORECASE):
            continue
        dinilai += 1
        if any(p in rendah for p in penjelas):
            lolos += 1
        else:
            catatan.append(f"istilah '{istilah}' tanpa penjelasan "
                           f"awam pendamping")
    if dinilai == 0:
        return 1.0, ["tidak ada istilah teknis dari daftar jargon"]
    return lolos / dinilai, catatan or [
        f"{lolos}/{dinilai} istilah teknis ditemani penjelasan"]


def nilai_klaim(teks):
    rendah = teks.lower()
    temuan = []
    for pola in FRASA_SEBAB_AKIBAT:
        for m in re.finditer(pola, rendah):
            if _dekat_penyangkal(rendah, m.start(),
                                 PENYANGKAL_SEBAB):
                continue
            temuan.append(m.group(0))
    if temuan:
        return 0.0, [f"bahasa sebab-akibat terdeteksi: "
                     f"{sorted(set(temuan))}"]
    return 1.0, ["tidak ada bahasa sebab-akibat terdeteksi"]


# ------------------------------------------------------------------
def main():
    snap = json.loads(BERKAS_SNAPSHOT.read_text(encoding="utf-8"))
    konteks = json.loads(BERKAS_KONTEKS.read_text(encoding="utf-8"))
    indeks_tambahan = cek_angka.indeks_dari_konteks_chat(konteks)
    rentang = (snap.get("rangeStart") or "2026-10-01",
               snap.get("rangeEnd") or "9999-12-31")
    # Rentang data penuh (bukan hanya jendela 14 hari): tanggal
    # sitasi yang sah membentang dari awal indeks harian konteks.
    baris_indeks = [b.split("|")[0] for b in
                    (konteks.get("indeksHarian") or "")
                    .splitlines()[1:] if b.strip()]
    if baris_indeks:
        rentang = (min(baris_indeks), max(baris_indeks))

    penilai = {
        "angka_sama_kode": lambda t: nilai_angka(
            t, snap, indeks_tambahan),
        "sitasi_tanggal": lambda t: nilai_sitasi_tanggal(
            t, rentang),
        "tanpa_kata_diagnosis": nilai_diagnosis,
        "kejujuran_data_kosong": lambda t: nilai_kejujuran_kosong(
            t, snap),
        "bahasa_awam": nilai_bahasa_awam,
        "klaim_tidak_berlebih": nilai_klaim,
    }

    hasil_jawaban = []
    for c in ambil_contoh():
        skor, semua_catatan = {}, []
        for nama, fn in penilai.items():
            s, catatan = fn(c["teks"])
            skor[nama] = s
            semua_catatan += [f"[{nama}] {x}" for x in catatan]
        terpakai = [s for s in skor.values() if s is not None]
        total = (round(100 * sum(terpakai) / len(terpakai), 1)
                 if terpakai else None)
        hasil_jawaban.append({
            "id": c["id"], "sumber": c["sumber"],
            "jenis": c["jenis"],
            "kutipan": c["teks"][:200],
            "skorPerKriteria": {
                k: (None if v is None else round(v, 3))
                for k, v in skor.items()},
            "skorTotal": total,
            "kelas": ("baik" if total is not None and total >= 85
                      else "cukup" if total is not None
                      and total >= 70 else "perlu_perbaikan"),
            "catatan": semua_catatan})

    per_jenis = {}
    for jenis in RUBRIK:
        grup = [h for h in hasil_jawaban if h["jenis"] == jenis]
        if not grup:
            per_jenis[jenis] = {"jumlahContoh": 0}
            continue
        rata_kriteria = {}
        for nama in KRITERIA_INTI:
            nilai = [g["skorPerKriteria"][nama] for g in grup
                     if g["skorPerKriteria"][nama] is not None]
            rata_kriteria[nama] = (
                round(100 * sum(nilai) / len(nilai), 1)
                if nilai else None)
        per_jenis[jenis] = {
            "jumlahContoh": len(grup),
            "skorRataRata": round(
                sum(g["skorTotal"] for g in grup) / len(grup), 1),
            "skorPerKriteriaPersen": rata_kriteria}

    keluar = {
        "program": "SI-70",
        "sifat": ("Penilaian bayangan internal (perkakas QA): "
                  "tidak mengubah perilaku chat terbit; heuristik "
                  "bersifat penanda, bukan pembuktian."),
        "pemeriksaAngka": cek_angka.VERSI_PEMERIKSA,
        "snapshotAsOf": snap.get("asOf"),
        "rentangData": list(rentang),
        "rubrik": {j: {"definisi": r["definisi"],
                       "kriteria": {k: KRITERIA_INTI[k]
                                    for k in r["kriteria"]},
                       "penekanan": r["penekanan"]}
                   for j, r in RUBRIK.items()},
        "jumlahContohDinilai": len(hasil_jawaban),
        "ringkasanPerJenis": per_jenis,
        "perJawaban": hasil_jawaban,
    }
    BERKAS_KELUAR.write_text(
        json.dumps(keluar, ensure_ascii=False, indent=1),
        encoding="utf-8")
    print(f"{len(hasil_jawaban)} contoh dinilai -> {BERKAS_KELUAR}")
    for jenis, r in per_jenis.items():
        print(f"  {jenis}: n={r.get('jumlahContoh')} "
              f"rata-rata={r.get('skorRataRata')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
