#!/usr/bin/env python3
"""Pagar statistik deterministik untuk konteks AI (D48,
Step 0.10; diperluas Patch v0.10.1 — D49/D50/D51).

Tiga pagar murni (tanpa panggilan model):

1) Kecukupan sampel per TOPIK (D50) — fungsi cukup_sampel /
   status_sampel menerima parameter `topik`:
   - "medis" (deep-path): ambang ketat lama — perbandingan
     n >= 7 per kelompok, korelasi n >= 14. Di bawah itu
     status "insufficient_sample".
   - "non_medis" (bawaan baru): pagar longgar masa awal —
     kecenderungan boleh dibaca dari n >= MIN_HARI_NONMEDIS
     (2) hari untuk perbandingan maupun korelasi.
   Topik/jenis tak dikenal -> ValueError.

2) Filter variabel perancu (life_events) — tanggal bertanda
   `sakit` dengan kecualikan_baseline dikeluarkan dari
   perbandingan metrik (lonjakan RHR / penurunan HRV akibat
   sakit bukan kegagalan program latihan); `perjalanan` dan
   `tenis_malam` dicatat sebagai konteks perancu. Berlaku di
   semua mode (lantai faktual, D51).

3) Anti-halusinasi rekam medis — bila health_records kosong,
   AI dilarang mengarang angka lab dan wajib mengarahkan
   pengguna mengunggah / memasukkan hasil MCU terlebih dahulu.

Patch v0.10.1 (D50/D51) menambahkan konfigurasi persona yang
diterbitkan pipeline agar Space dan tes memakai sumber yang
sama: persona natural percakapan, izin eksplorasi eksternal,
mode longgar non-medis, deep-path khusus medis (deteksi
deterministik topik_medis() dari DAFTAR_KATA_KUNCI_MEDIS),
dan mode Unhinged (fun, bebas eksternal, suhu lebih tinggi)
— dengan TEKS_BATAS_KERAS yang TIDAK ikut dilepas di mode
apa pun: AI tidak boleh mengarang angka Garmin/MCU/lab.

Blok snapshot `aiGuardrails` dibangun bangun_blok() dan
disuntikkan build_snapshot ke snapshot.json + instruksi sistem
Tanya AI (sisi Space).
"""
import re
import sqlite3
from datetime import date, timedelta

MIN_HARI_PERBANDINGAN = 7
MIN_HARI_KORELASI = 14
# Gelombang 4 (D84-G; audit chat AI C-11): klaim HUBUNGAN
# ANTARHARI (satu metrik memengaruhi metrik lain di hari lain)
# adalah kategori tersendiri yang lebih ketat — minimal 20
# pasangan hari, lintas topik. Ambang kecenderungan biasa
# (D50) tidak berubah.
MIN_PASANGAN_RELASI = 20

TEKS_ATURAN_JEMBATAN = (
    "Klaim tentang 'tahun ini', 'sepanjang waktu', rekor, "
    "terbaik/terburuk, perbandingan antarperiode, dan 'kapan "
    "terakhir' WAJIB didukung hasil jembatan Lapisan 3 "
    "(query_history) atau blok rekor pada konteks. Tanpa hasil "
    "itu, jawaban wajib menyatakan belum bisa memeriksa data "
    "riwayat penuh; dilarang mengarang atau memperkirakan "
    "angka. Klaim hubungan antarhari wajib memakai minimal "
    "20 pasangan hari (jenis 'relasi').")
# D50: pagar longgar masa awal untuk topik non-medis —
# kecenderungan boleh dibaca dari >= 2 hari data.
MIN_HARI_NONMEDIS = 2
TOPIK_VALID = ("medis", "non_medis")
TIPE_PERANCU_KONTEKS = ("perjalanan", "tenis_malam")
TEKS_LARANGAN_LAB = (
    "health_records kosong: AI dilarang menyebut atau "
    "mengarang angka lab/MCU apa pun; arahkan pengguna "
    "mengunggah atau memasukkan hasil MCU terlebih dahulu.")
TEKS_KECUKUPAN_BIOMARKER = (
    "Klaim perubahan biomarker/MCU lintas periode hanya "
    "boleh ditarik bila data pembanding cukup (deep-path "
    "medis: perbandingan n >= 7 per kelompok, korelasi "
    "n >= 14); di bawah itu nyatakan data belum cukup untuk "
    "menyimpulkan perubahan.")
TEKS_WAJIB_KONFIRMASI_MCU = (
    "Catatan MCU/lab baru hanya boleh disimpan lewat kartu "
    "pratinjau yang dapat disunting dan konfirmasi eksplisit "
    "pengguna di panel Catatan Medis — tidak pernah langsung "
    "dari percakapan.")
TEKS_PERSONA_NATURAL = (
    "Berbicaralah seperti partner performa / pelatih pribadi "
    "yang cerdas, lugas, dan hangat. Jawab inti pertanyaan "
    "di kalimat pertama. Jangan membuka jawaban dengan "
    "disclaimer kaku, larangan birokratis, atau istilah "
    "statistik teknis (mis. 'n < 7' atau "
    "'insufficient_sample') kecuali pengguna memintanya. "
    "Baca kecenderungan dari data yang ada dan beri saran "
    "praktis yang bisa langsung dijalankan.")
TEKS_EKSPLORASI_EKSTERNAL = (
    "AI boleh memadukan data biometrik personal pengguna "
    "dengan pengetahuan eksternal (literatur fisiologi "
    "olahraga, prinsip periodisasi lari/tenis, protokol "
    "pemulihan, nutrisi, dan pencarian web bila tersedia di "
    "runtime). Saat memadukan, bedakan secara natural dalam "
    "kalimat mana angka yang berasal dari data Garmin/MCU "
    "pengguna dan mana wawasan atau referensi dari luar.")
TEKS_BATAS_KERAS = (
    "Batas keras di SEMUA mode (termasuk Unhinged): AI "
    "tidak boleh mengarang angka Garmin (langkah, HRV, RHR, "
    "tidur, stres, Body Battery, aktivitas) maupun angka "
    "lab/MCU — semua angka hanya dari konteks data yang "
    "diberikan. Nilai lab yang tidak ada di healthRecords "
    "dinyatakan belum tercatat, bukan ditebak. Catatan MCU "
    "baru hanya tersimpan lewat pratinjau + konfirmasi "
    "eksplisit pengguna di panel Catatan Medis.")

# D50: daftar kata kunci deterministik untuk deteksi topik
# medis/MCU/lab (deep-path). Pencocokan kata/frasa utuh huruf
# kecil lewat batas kata — murni, tanpa model.
DAFTAR_KATA_KUNCI_MEDIS = [
    "lab", "mcu", "kolesterol", "gula darah", "hba1c",
    "trigliserida", "ldl", "hdl", "asam urat", "hemoglobin",
    "hematokrit", "trombosit", "leukosit", "eritrosit",
    "kreatinin", "ureum", "sgot", "sgpt", "bilirubin",
    "albumin", "tekanan darah", "tensi", "gejala", "demam",
    "diagnosa", "diagnosis", "obat", "dosis", "terapi",
    "dokter", "rumah sakit", "darah",
]
_POLAMEDIS = re.compile(
    r"\b(?:" + "|".join(
        re.escape(k) for k in DAFTAR_KATA_KUNCI_MEDIS) + r")\b")


def topik_medis(teks):
    """True bila `teks` menyentuh topik medis/MCU/lab
    (deep-path D50): pencocokan deterministik kata/frasa dari
    DAFTAR_KATA_KUNCI_MEDIS pada teks huruf kecil. Murni."""
    if not teks:
        return False
    return bool(_POLAMEDIS.search(str(teks).lower()))


def _ambang(jenis, topik):
    """Ambang minimum n untuk (jenis, topik). Kombinasi tak
    dikenal -> ValueError. Jenis 'relasi' (Gelombang 4, D84-G):
    klaim hubungan antarhari — selalu MIN_PASANGAN_RELASI,
    lintas topik."""
    if topik not in TOPIK_VALID:
        raise ValueError(f"topik tidak dikenal: {topik!r}")
    if jenis not in ("perbandingan", "korelasi", "relasi"):
        raise ValueError(f"jenis tidak dikenal: {jenis!r}")
    if jenis == "relasi":
        return MIN_PASANGAN_RELASI
    if topik == "non_medis":
        return MIN_HARI_NONMEDIS
    return MIN_HARI_PERBANDINGAN if jenis == "perbandingan" \
        else MIN_HARI_KORELASI


def cukup_sampel(n, jenis, topik="non_medis"):
    """True bila n memenuhi syarat kecukupan untuk `jenis`
    ('perbandingan'/'korelasi') pada `topik` (D50):
    'medis' ketat (>= 7 / >= 14), 'non_medis' longgar
    (>= MIN_HARI_NONMEDIS = 2). Bawaan 'non_medis'.
    Topik/jenis tak dikenal -> ValueError."""
    return (n or 0) >= _ambang(jenis, topik)


def status_sampel(n, jenis, topik="non_medis"):
    """'ok' bila cukup, selain itu 'insufficient_sample'
    (semantik per topik sama seperti cukup_sampel)."""
    return "ok" if cukup_sampel(n, jenis, topik) \
        else "insufficient_sample"


def saring_perancu(conn, tanggal_list):
    """Saring daftar tanggal dari variabel perancu life_events.

    Mengembalikan (tanggal_bersih, tanggal_sakit_dikecualikan,
    catatan_perancu):
    - tanggal sakit (tipe_event 'sakit' DAN kecualikan_baseline)
      dikeluarkan dari daftar bersih dan dilaporkan;
    - tanggal perjalanan / tenis_malam TETAP di daftar bersih
      tetapi dicatat sebagai konteks perancu deterministik.
    Tabel life_events tak ada -> daftar apa adanya."""
    tanggal_list = list(tanggal_list or [])
    if not tanggal_list:
        return [], [], []
    try:
        rows = conn.execute(
            "SELECT tanggal, tipe_event, kecualikan_baseline"
            " FROM life_events WHERE tanggal IN (%s)"
            % ",".join("?" * len(tanggal_list)),
            tanggal_list).fetchall()
    except sqlite3.Error:
        return tanggal_list, [], []
    sakit = sorted({r[0] for r in rows
                    if r[1] == "sakit" and r[2]})
    catatan = [{
        "tanggal": r[0], "tipe": r[1],
        "catatan": (f"Tanggal {r[0]} bertanda {r[1]} — metrik "
                    "hari itu dibaca sebagai konteks perancu, "
                    "bukan kegagalan program latihan.")}
        for r in sorted(rows, key=lambda r: r[0])
        if r[1] in TIPE_PERANCU_KONTEKS]
    bersih = [t for t in tanggal_list if t not in set(sakit)]
    return bersih, sakit, catatan


def konteks_health_records(records):
    """Fakta deterministik tentang rekam medis untuk konteks AI.
    `records`: daftar dict health_records (bentuk DB atau
    snapshot). Kosong -> larangan mengarang aktif."""
    records = list(records or [])
    luar = [r for r in records
            if r.get("flag") not in (None, "normal")]
    return {
        "kosong": len(records) == 0,
        "jumlah": len(records),
        "laranganMengarang": TEKS_LARANGAN_LAB
        if not records else None,
        "parameterTercatat": sorted(
            {r.get("parameter") for r in records
             if r.get("parameter")}),
        "jumlahLuarRujukan": len(luar),
    }


def _tanggal_sakit_semua(conn):
    try:
        return sorted(r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events"
            " WHERE tipe_event = 'sakit'"
            " AND kecualikan_baseline = 1 ORDER BY tanggal"))
    except sqlite3.Error:
        return []


def _catatan_perancu_rentang(conn, dari, sampai):
    try:
        rows = conn.execute(
            "SELECT tanggal, tipe_event FROM life_events"
            " WHERE tanggal BETWEEN ? AND ?"
            " AND tipe_event IN ('perjalanan', 'tenis_malam')"
            " ORDER BY tanggal", (dari, sampai)).fetchall()
    except sqlite3.Error:
        return []
    return [{
        "tanggal": r[0], "tipe": r[1],
        "catatan": (f"Tanggal {r[0]} bertanda {r[1]} — metrik "
                    "hari itu dibaca sebagai konteks perancu, "
                    "bukan kegagalan program latihan.")}
        for r in rows]


def bangun_blok(conn, target):
    """Blok snapshot `aiGuardrails` (D48) untuk tanggal target
    (ISO str/date). Deterministik murni dari history.db."""
    if isinstance(target, str):
        target_d = date.fromisoformat(target)
    else:
        target_d = target
    sakit_semua = _tanggal_sakit_semua(conn)
    dari90 = (target_d - timedelta(days=89)).isoformat()
    dari28 = (target_d - timedelta(days=27)).isoformat()
    target_iso = target_d.isoformat()
    catatan90 = _catatan_perancu_rentang(conn, dari90, target_iso)
    try:
        n_hr = conn.execute(
            "SELECT COUNT(*) FROM health_records").fetchone()[0]
    except sqlite3.Error:
        n_hr = 0
    peringatan = []
    if n_hr == 0:
        peringatan.append(TEKS_LARANGAN_LAB)
    sakit28 = [t for t in sakit_semua if dari28 <= t <= target_iso]
    if sakit28:
        peringatan.append(
            f"{len(sakit28)} tanggal sakit dalam 28 hari "
            "terakhir dikecualikan dari perbandingan metrik "
            "(variabel perancu).")
    perancu28 = [c for c in catatan90
                 if c["tanggal"] >= dari28]
    if perancu28:
        peringatan.append(
            f"{len(perancu28)} tanggal perjalanan/tenis malam "
            "dalam 28 hari terakhir tercatat sebagai konteks "
            "perancu.")
    return {
        "aturan": {
            "minHariPerbandingan": MIN_HARI_PERBANDINGAN,
            "minHariKorelasi": MIN_HARI_KORELASI},
        "tanggalSakitDikecualikan": sakit_semua,
        "catatanPerancu": catatan90,
        "healthRecordsKosong": n_hr == 0,
        "jumlahHealthRecords": n_hr,
        "peringatanAktif": peringatan,
        # Patch v0.10.1 (D50/D51): konfigurasi persona &
        # mode yang diterbitkan pipeline — kunci D48 di atas
        # utuh; Space dan tes memakai blok ini sebagai sumber
        # tunggal perilaku Tanya AI per mode.
        "persona": {
            "gaya": "natural_percakapan",
            "prinsip": TEKS_PERSONA_NATURAL},
        "eksplorasiEksternal": {
            "diizinkan": True,
            "prinsip": TEKS_EKSPLORASI_EKSTERNAL},
        "modeLonggarNonMedis": {
            "minHariKecenderungan": MIN_HARI_NONMEDIS,
            "berlakuUntuk": [
                "performa", "lari", "tenis", "pemulihan",
                "ambient_strain", "tidur", "hrv", "rhr",
                "beban_latihan"]},
        "deepPathMedis": {
            "kataKunci": list(DAFTAR_KATA_KUNCI_MEDIS),
            "aturanKetat": [
                TEKS_LARANGAN_LAB,
                TEKS_KECUKUPAN_BIOMARKER,
                TEKS_WAJIB_KONFIRMASI_MCU]},
        "modeUnhinged": {
            "personaFun": True,
            "eksplorasiEksternalBebas": True,
            "longgarSampelNonMedis": True,
            "suhuDisarankan": 0.9,
            "suhuNormal": 0.45,
            "batasKeras": TEKS_BATAS_KERAS},
        # Gelombang 4 (D84-G; keputusan user 5 + audit A-29
        # terkoreksi C-07): kontrak jembatan Lapisan 3 untuk
        # chat — pemicu yang wajib dirutekan ke query_history,
        # perintah read-only yang tersedia (termasuk tren/
        # banding/distribusi yang dulu tidak terjangkau), blok
        # rekor sebagai bagian konteks, dan aturan klaim
        # tertulis. Pengawatan sisi Space mengikuti
        # docs/SPEC_UI_GELOMBANG4.md.
        "jembatanLapisan3": {
            "perintahTersedia": [
                {"perintah": "--date YYYY-MM-DD",
                 "untuk": "satu tanggal di luar jendela 14 hari"},
                {"perintah": "--month YYYY-MM",
                 "untuk": "ringkasan satu bulan (nilai tengah, "
                          "definisi sama dengan snapshot)"},
                {"perintah": "--range DARI SAMPAI",
                 "untuk": "nilai tengah satu metrik pada rentang "
                          "tanggal"},
                {"perintah": "--tren METRIK DARI SAMPAI",
                 "untuk": "deret satu metrik antar tanggal "
                          "(tren, bandingkan, bulan lalu)"},
                {"perintah": "--banding METRIK TANGGAL",
                 "untuk": "bandingkan sebelum/sesudah tanggal"},
                {"perintah": "--distribusi DARI SAMPAI",
                 "untuk": "sebaran aktivitas per tipe"},
                {"perintah": "--records",
                 "untuk": "rekor sepanjang data"},
                {"perintah": "--worst METRIK / --best METRIK",
                 "untuk": "hari terburuk/terbaik satu metrik"}],
            "pemicuWajib": [
                "tahun ini", "sepanjang waktu", "rekor",
                "terbaik", "terburuk", "bandingkan",
                "kapan terakhir", "bulan lalu",
                "di luar jendela 14 hari"],
            "aturanKlaim": TEKS_ATURAN_JEMBATAN,
            "blokRekorKonteks": "layers.allTimeRecords",
            "minPasanganRelasiAntarHari": MIN_PASANGAN_RELASI},
    }
