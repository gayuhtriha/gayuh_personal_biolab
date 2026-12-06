#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tes mandiri mesin laporan PDF v2 (report_engine.py).

Berdiri sendiri (tidak masuk tests_pipeline.py — berkas itu milik
ronde lain). Berjalan dari python sistem MAUPUN venv laporan
(W-10, D135-G): pembangunan PDF memang selalu lewat interpreter
venv (report_engine membutuhkannya), dan pembacaan PDF di tes
ini memakai pypdf lokal bila ada, selain itu jembatan
report_venv.py — pola yang sama dengan stat_venv:

    python3 tests_report.py
    ~/workspace/tools/report-venv/bin/python tests_report.py

Yang dikunci:
  R01  dua cap waktu di tiap PDF ("Data sampai" = hari lengkap
       terakhir + "Dibuat ... WIB") di sampul dan kaki halaman
  R02  jumlah halaman dalam harapan yang DIHITUNG DARI ISI yang
       benar-benar dirender (bukan angka beku; lihat komentar R02)
       + byte --info cocok dengan berkas + halaman pypdf cocok
       dengan --info
  R03  ATURAN USER 2026-12-03 00:45: pembuatan bertanggal X
       hanya memakai data <= X-1 — dibuktikan dengan baris hari
       X berekstrem yang TIDAK mengubah angka laporan
  R04  korelasi tampil dengan rho hasil hitung ulang Spearman
       independen + jumlah data (N) + label keyakinan guardrail
  R05  cek silang angka kunci per format vs hitungan mentah DB
  R06  bagian kosong (MCU, kejadian hidup) berlabel jujur
  R07  retensi folder sajian: maks 7 berkas per format sesudah
       pembuatan; format lain tidak disentuh
  R08  laporan tetap terbangun rapi tanpa snapshot (snapshot=None)
  R09  nama tampilan periode benar; tidak ada "Laporan Harian"
"""

import json
import math
import shutil
import sqlite3
import statistics
import subprocess
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

AKAR = Path(__file__).resolve().parent
ENGINE = AKAR / "report_engine.py"
VENV_PY = Path.home() / "workspace" / "tools" / "report-venv" / "bin" / "python"
PY = str(VENV_PY) if VENV_PY.exists() else sys.executable

BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul",
                 "Agu", "Sep", "Okt", "Nov", "Des"]
BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei",
                 "Juni", "Juli", "Agustus", "September", "Oktober",
                 "November", "Desember"]
HARI_PANJANG = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat",
                "Sabtu", "Minggu"]

HASIL = []


def catat(kode, label, ok, rincian=""):
    HASIL.append((kode, label, bool(ok), rincian))
    print(f"[{'PASS' if ok else 'FAIL'}] {kode} {label}"
          + (f" — {rincian}" if rincian else ""))


def fmt_bulat(v):
    return f"{int(round(float(v))):,}".replace(",", ".")


def fmt_angka(v, desimal=1):
    s = f"{float(v):,.{desimal}f}"
    return s.replace(",", "#").replace(".", ",").replace("#", ".")


def tanggal_panjang(d):
    return (f"{HARI_PANJANG[d.weekday()]}, {d.day} "
            f"{BULAN_PANJANG[d.month - 1]} {d.year}")


def tanggal_singkat(d):
    return f"{d.day} {BULAN_SINGKAT[d.month - 1]} {d.year}"


def bangun(jenis, tanggal_buat, db, keluaran, snapshot=None):
    perintah = [PY, str(ENGINE), "--jenis", jenis, "--tanggal",
                tanggal_buat.isoformat(), "--db", str(db),
                "--keluaran", str(keluaran), "--info"]
    if snapshot:
        perintah += ["--snapshot", str(snapshot)]
    proc = subprocess.run(perintah, capture_output=True, text=True,
                          timeout=300)
    if proc.returncode != 0:
        raise RuntimeError(f"bangun {jenis} gagal: {proc.stderr[-400:]}")
    return json.loads(proc.stdout.strip().splitlines()[-1])


_KODE_R08 = """
import json, sys
from datetime import date
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod
con = re_mod.buka_db(m["db"])
meta = re_mod.ambil_meta(con, date.fromisoformat(m["tanggal"]))
re_mod.bangun_klinis(con, meta["data_sampai"], m["keluar"], 195,
                     8.0, meta, None)
con.close()
print(json.dumps({
    "pola_kosong": re_mod.pola_terbit(None, 3) == [],
    "wawasan_kosong": re_mod.wawasan_terpilih(None, 3) == []}))
"""

_KODE_R16 = """
import json, sys
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod
baris = re_mod._baris_life_event({
    "tanggal": "2026-11-30",
    "label": "perjalanan darat keluar kota",
    "tipe_event": "perjalanan",
    "catatan": m["penanda"],
    "jam_mulai": "05:00", "jam_selesai": "11:00"})
baris2 = re_mod._baris_life_event({
    "tanggal": "2026-11-30", "label": "Sakit",
    "tipe_event": "sakit", "catatan": m["penanda"]})
print(json.dumps({"baris": baris, "baris2": baris2}))
"""


_KODE_HARAPAN_HALAMAN = """
import json, math, sys
from datetime import date
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod
from reportlab.lib.units import mm as _MM
from reportlab.platypus import KeepTogether, PageBreak

# Tangkap story tiap format TANPA menulis PDF: build() diganti
# penangkap story; _info_pdf di hilir lalu gagal membaca berkas
# keluaran (FileNotFoundError) — ditangkap dan diabaikan karena
# story-nya sudah di tangan.
_tangkap = {}
def _build_palsu(self, story, **kw):
    _tangkap["story"] = story
re_mod.SimpleDocTemplate.build = _build_palsu

con = re_mod.buka_db(m["db"])
meta = re_mod.ambil_meta(con, date.fromisoformat(m["tanggal"]))
snapshot = re_mod.muat_snapshot(m.get("snapshot") or None, m["db"])
hr_maks, kebutuhan = re_mod.muat_kalibrasi()
doc, _kanvas = re_mod._dokumen(m["keluar"], "Ukur", meta)
lebar = doc.pagesize[0] - doc.leftMargin - doc.rightMargin
tinggi_bingkai = (doc.pagesize[1] - doc.topMargin
                  - doc.bottomMargin)

def _tinggi(flow):
    # (tinggi render blok ini, tinggi blok-utuh di dalamnya)
    if isinstance(flow, KeepTogether):
        total = 0.0
        for anak in flow._content:
            _w, t = anak.wrap(lebar, tinggi_bingkai)
            total += t + anak.getSpaceBefore() + anak.getSpaceAfter()
        return total, total
    _w, t = flow.wrap(lebar, tinggi_bingkai)
    return t + flow.getSpaceBefore() + flow.getSpaceAfter(), 0.0

hasil = {}
for jenis in ("mingguan", "bulanan", "klinis"):
    _tangkap.clear()
    try:
        re_mod.PEMBANGUN[jenis](con, meta["data_sampai"], m["keluar"],
                                hr_maks, kebutuhan, meta, snapshot)
    except FileNotFoundError:
        pass
    segmen = [[]]
    for flow in _tangkap.get("story") or []:
        if isinstance(flow, PageBreak):
            segmen.append([])
        else:
            segmen[-1].append(flow)
    bawah = atas = 0
    rincian = []
    for seg in segmen:
        if not seg:
            continue
        total = 0.0
        kt_terbesar = 0.0
        for flow in seg:
            t, kt = _tinggi(flow)
            total += t
            kt_terbesar = max(kt_terbesar, kt)
        bawah += math.ceil(total / tinggi_bingkai)
        atas += math.ceil((total + kt_terbesar) / tinggi_bingkai)
        rincian.append({"mm": round(total / _MM, 1),
                        "kt_mm": round(kt_terbesar / _MM, 1)})
    hasil[jenis] = {"bawah": bawah, "atas": atas, "segmen": rincian}
con.close()
print(json.dumps({"bingkai_mm": round(tinggi_bingkai / _MM, 1),
                  "jenis": hasil}))
"""


def harapan_halaman(db, tanggal_buat, snapshot):
    """Harapan jumlah halaman per format, dihitung dari isi yang
    benar-benar dipilih mesin laporan untuk jendela + snapshot
    ini (dijalankan di venv laporan lewat jembatan report_venv,
    pola yang sama dengan R08). Mengembalikan dict hasil
    _KODE_HARAPAN_HALAMAN; melempar VenvTidakTersedia bila
    jembatan gagal — pemanggil mencatatnya sebagai FAIL jujur,
    BUKAN jatuh kembali ke angka beku."""
    import report_venv
    return report_venv.jalankan(_KODE_HARAPAN_HALAMAN, {
        "akar": str(AKAR), "db": str(db),
        "tanggal": tanggal_buat.isoformat(),
        "snapshot": str(snapshot) if snapshot else None,
        "keluar": str(Path(db).parent / "_ukur_harapan.pdf")})


_KODE_BACA_PDF = """
import json, sys
from pypdf import PdfReader
muatan = json.load(open(sys.argv[1], encoding="utf-8"))
r = PdfReader(muatan["jalur"])
teks = "\\n".join((p.extract_text() or "") for p in r.pages)
print(json.dumps({"teks": teks, "halaman": len(r.pages)},
                 ensure_ascii=False))
"""


def teks_pdf(jalur):
    try:
        from pypdf import PdfReader
        r = PdfReader(str(jalur))
        mentah = "\n".join((p.extract_text() or "") for p in r.pages)
        halaman = len(r.pages)
    except ImportError:
        # W-10 (D135-G): pypdf tidak ada di interpreter pemanggil
        # (mis. python sistem) — baca lewat jembatan venv laporan,
        # pola yang sama dengan stat_venv. Bila venv juga tidak
        # tersedia, VenvTidakTersedia melempar dengan alasan awam.
        import report_venv
        hasil = report_venv.jalankan(_KODE_BACA_PDF,
                                     {"jalur": str(jalur)})
        mentah = hasil["teks"]
        halaman = hasil["halaman"]
    # Normalkan baris-baris yang terpotong layout PDF menjadi
    # spasi tunggal agar pemeriksaan frasa tidak rapuh.
    bersih = " ".join(mentah.split())
    return bersih, halaman


def spearman_independen(pasangan):
    """Spearman versi tes (peringkat rata-rata + Pearson manual)."""
    bersih = [(x, y) for x, y in pasangan if x is not None and y is not None]
    n = len(bersih)
    if n < 3:
        return None, n

    def peringkat(nilai):
        urut = sorted(range(len(nilai)), key=lambda i: nilai[i])
        hasil = [0.0] * len(nilai)
        i = 0
        while i < len(urut):
            j = i
            while j + 1 < len(urut) and nilai[urut[j + 1]] == nilai[urut[i]]:
                j += 1
            r = (i + j) / 2.0 + 1.0
            for k in range(i, j + 1):
                hasil[urut[k]] = r
            i = j + 1
        return hasil

    rx = peringkat([x for x, _ in bersih])
    ry = peringkat([y for _, y in bersih])
    mx, my = sum(rx) / n, sum(ry) / n
    sxy = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    sxx = sum((a - mx) ** 2 for a in rx)
    syy = sum((b - my) ** 2 for b in ry)
    if sxx <= 0 or syy <= 0:
        return None, n
    return sxy / math.sqrt(sxx * syy), n


def main():
    tmp = Path(tempfile.mkdtemp(prefix="tests-report-"))
    db_asli = AKAR / "history.db"
    if not db_asli.exists():
        print("history.db proyek tidak ditemukan; tes dibatalkan.")
        return 1
    db = tmp / "history.db"
    shutil.copy(db_asli, db)
    snap = AKAR / "snapshot.json"
    if snap.exists():
        shutil.copy(snap, tmp / "snapshot.json")

    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    maks_iso = con.execute("SELECT MAX(date) FROM daily").fetchone()[0]
    maks = date.fromisoformat(maks_iso)
    tanggal_buat = maks + timedelta(days=1)  # pembuatan "besoknya"
    folder = tmp / "sajian"
    folder.mkdir()

    info, teks = {}, {}
    for jenis in ("mingguan", "bulanan", "klinis"):
        keluaran = folder / f"{jenis}.pdf"
        info[jenis] = bangun(jenis, tanggal_buat, db, keluaran)
        teks[jenis] = teks_pdf(keluaran)

    # ---------------- R01: dua cap waktu ----------------
    for jenis in ("mingguan", "bulanan", "klinis"):
        t, _ = teks[jenis]
        ok = (f"Data sampai: {tanggal_panjang(maks)}" in t
              and f"Data sampai: {tanggal_singkat(maks)}" in t
              and "Dibuat:" in t and "WIB" in t
              and info[jenis]["data_sampai"] == maks_iso)
        catat("R01", f"{jenis}: cap 'Data sampai' (hari lengkap "
                     "terakhir) + 'Dibuat ... WIB' tampil", ok)

    # ---------------- R02: halaman & byte ----------------
    # PERBAIKAN R02 (diagnosis T102/R02, 2026-12-04): rentang
    # halaman BEKU warisan blueprint v1 — {"mingguan": (2, 3),
    # "bulanan": (4, 5), "klinis": (1, 2)} — DIGANTI harapan yang
    # diturunkan dari isi, karena diagnosis membuktikan angka 4
    # halaman mingguan adalah PERTUMBUHAN ISI YANG SAH, bukan
    # kemunduran tata letak:
    #   * Mesin v2 (D129-G, 2026-12-03) menambah blok yang memang
    #     tercatat ditambahkan ke laporan mingguan: pita ritme
    #     tidur 46,1 mm + tahap tidur 21,7 mm + keteraturan
    #     9,2 mm + kurva detak tidur (blok utuh) 46,5 mm, dan
    #     kutipan snapshot: pola terbukti + wawasan 75,7 mm dan
    #     rencana Pelatih Tidur 33,8 mm — total ±250 mm (±0,9
    #     halaman). Bukti silang: snapshot dikosongkan -> isi
    #     alir menyusut 109,5 mm dan mingguan kembali 3 halaman.
    #   * Tata letak SEHAT: halaman 1-3 terisi penuh (isi alir
    #     494,1 mm pada bingkai 267 mm), tidak ada spasi/padding/
    #     huruf yang membengkak; halaman 4 hanya menampung
    #     paragraf penutup cap waktu 8,1 mm (3% halaman) yang
    #     terdorong karena blok utuh kurva tidur (46,5 mm) tidak
    #     muat di sisa halaman 2 — perilaku KeepTogether yang
    #     memang dirancang, bukan kebocoran tata letak.
    # RUMUS HARAPAN (dihitung harapan_halaman() dari story yang
    # dibangun fungsi pembangun report_engine SENDIRI untuk
    # jendela + snapshot yang sama dengan PDF yang diuji, jadi
    # blok yang tidak aktif — snapshot kosong, kurva tanpa data —
    # otomatis tidak terhitung):
    #   story dipecah pada PageBreak eksplisit; tiap segmen mulai
    #   di halaman baru. Tinggi segmen = jumlah tinggi render
    #   tiap blok (wrap reportlab pada lebar bingkai dokumen,
    #   termasuk spasi sebelum/sesudah gayanya).
    #   batas bawah segmen = ceil(tinggi segmen / tinggi bingkai)
    #     — isi tidak bisa dimampatkan di bawah volumenya;
    #   batas atas segmen = ceil((tinggi segmen + blok utuh
    #     terbesar segmen itu) / tinggi bingkai)
    #     — satu-satunya sumber halaman ekstra di dalam segmen
    #     adalah blok yang tidak boleh terbelah (KeepTogether)
    #     terdorong utuh ke halaman berikut, menyisakan ruang
    #     kosong paling besar sebesar blok itu sendiri.
    #   harapan format = jumlah batas bawah/atas semua segmen.
    # Pada data live 2026-12-04 rumus ini memberi mingguan [3, 4]
    # (aktual 4), bulanan [5, 5] (aktual 5), klinis [2, 2]
    # (aktual 2) — untuk bulanan & klinis harapan terhitung
    # berada DI DALAM rentang beku lama, jadi tidak ada
    # pelonggaran untuk kedua format itu; yang berubah hanya
    # mingguan, sesuai bukti diagnosisnya.
    snap_tmp = tmp / "snapshot.json"
    try:
        harapan = harapan_halaman(db, tanggal_buat,
                                  snap_tmp if snap_tmp.exists()
                                  else None)
        galat_harapan = None
    except Exception as e:
        harapan, galat_harapan = None, f"{type(e).__name__}: {e}"
    for jenis in ("mingguan", "bulanan", "klinis"):
        _, hal_independen = teks[jenis]
        jalur = folder / f"{jenis}.pdf"
        if galat_harapan:
            catat("R02", f"{jenis}: harapan halaman dari isi "
                         "tidak terhitung", False, galat_harapan)
            continue
        lo = harapan["jenis"][jenis]["bawah"]
        hi = harapan["jenis"][jenis]["atas"]
        ok = (lo <= info[jenis]["halaman"] <= hi
              and hal_independen == info[jenis]["halaman"]
              and info[jenis]["byte"] == jalur.stat().st_size
              and info[jenis]["byte"] > 0)
        seg = "; ".join(
            f"segmen {i + 1}: {s['mm']} mm"
            + (f" + blok utuh {s['kt_mm']} mm" if s["kt_mm"] else "")
            for i, s in enumerate(harapan["jenis"][jenis]["segmen"]))
        catat("R02", f"{jenis}: halaman {info[jenis]['halaman']} "
                     f"dalam harapan dari isi {lo}-{hi}, byte cocok",
              ok, seg)

    # ---------------- R03: batas hari berjalan ----------------
    # Nilai tengah tidur jendela 7 hari TANPA hari berjalan.
    # SI-20 (D140-G): kalimat ringkasan mingguan kini nilai tengah
    # kanonis; R03 mempertahankan tujuan aslinya (batas hari
    # berjalan) dengan statistik baru itu. Pembedaan tanpa/dengan
    # memakai median langkah (median tidur 1 desimal tidak cukup
    # tajam untuk membedakan satu baris ekstrem: 4,4 vs 4,4).
    import statistics as _st
    awal7 = maks - timedelta(days=6)
    detik = [r[0] for r in con.execute(
        "SELECT sleep_seconds FROM daily WHERE date BETWEEN ? AND ? "
        "AND sleep_seconds IS NOT NULL",
        (awal7.isoformat(), maks_iso))]
    jam_tidur = [d / 3600.0 for d in detik]
    tengah_tanpa = _st.median(jam_tidur)
    label_tengah = f"{fmt_angka(tengah_tanpa, 1)} jam"
    langkah = [r[0] for r in con.execute(
        "SELECT steps FROM daily WHERE date BETWEEN ? AND ? "
        "AND steps IS NOT NULL", (awal7.isoformat(), maks_iso))]
    label_langkah_tanpa = fmt_bulat(_st.median(langkah))
    # PEMILIH ANGKA PENANDA DINAMIS (D181-G Poin 2a, 2026-12-05):
    # angka penanda lama yang tetap (99.999) terbukti bisa gagal
    # jujur — bukan karena batas kemarin bocor, melainkan karena
    # label pembedanya bertabrakan dengan angka nyata: nilai
    # tengah langkah BILA baris hari X ikut terhitung waktu itu
    # adalah "2.288", padahal 2.288 adalah jumlah langkah NYATA
    # Senin 2026-11-30 yang sah tampil di tabel rincian harian
    # PDF (diagnosis Entri 117-G). Sebab matematisnya: bila
    # jumlah hari berjendela genap, nilai tengah sesudah satu
    # baris ekstrem disisipkan selalu berupa salah satu nilai
    # nyata itu sendiri, jadi angka ekstrem sebesar apa pun
    # tidak bisa menjamin label pembeda unik. Pemilih di bawah
    # ini menjamin keunikan itu secara dinamis:
    #   1. kumpulkan himpunan SEMUA nilai langkah nyata di
    #      basis data yang dipakai tes ini;
    #   2. teks bersih = isi PDF mingguan yang dibangun dari
    #      data TANPA baris palsu (teks["mingguan"] di atas) —
    #      angka yang sudah muncul di sana memang sah tampil,
    #      jadi tidak boleh dipakai sebagai pembeda;
    #   3. calon pertama tetap angka ekstrem lama 99.999;
    #      calon diterima HANYA bila calon itu sendiri DAN
    #      label nilai tengah bila-ikutnya sama-sama di luar
    #      himpunan nyata dan tidak muncul di teks bersih;
    #   4. bila calon ekstrem gugur (kasus genap di atas),
    #      sapu calon 1..99.999 secara berurutan/deterministik
    #      dan pakai calon pertama yang lolos syarat yang sama
    #      — pada kasus genap calon seperti itu terletak di
    #      celah dua nilai tengah nyata, sehingga nilai tengah
    #      bila-ikutnya adalah calon itu sendiri yang unik.
    # Yang berubah HANYA pemilih ini; asersi batas kemarin di
    # bawah tidak berubah cakupan, ambang, maupun kekuatannya
    # (cek "angka penanda tidak muncul" kini memakai label
    # calon terpilih, menggantikan label tetap "99.999").
    himpunan_langkah_nyata = {int(r[0]) for r in con.execute(
        "SELECT steps FROM daily WHERE steps IS NOT NULL")}
    teks_bersih = teks["mingguan"][0]

    def _label_dengan_aman(kandidat):
        if kandidat in himpunan_langkah_nyata:
            return None
        if fmt_bulat(kandidat) in teks_bersih:
            return None
        tengah_dengan = _st.median(langkah + [kandidat])
        label_dengan = fmt_bulat(tengah_dengan)
        if label_dengan == label_langkah_tanpa:
            return None
        if int(round(float(tengah_dengan))) in himpunan_langkah_nyata:
            return None
        if label_dengan in teks_bersih:
            return None
        return label_dengan

    penanda = None
    label_langkah_dengan = None
    _label_calon = _label_dengan_aman(99999)
    if _label_calon is not None:
        penanda, label_langkah_dengan = 99999, _label_calon
    else:
        for _kandidat in range(1, 100000):
            _label_calon = _label_dengan_aman(_kandidat)
            if _label_calon is not None:
                penanda = _kandidat
                label_langkah_dengan = _label_calon
                break
    db_palsu = tmp / "history_palsu.db"
    shutil.copy(db, db_palsu)
    if penanda is not None:
        conw = sqlite3.connect(db_palsu)
        conw.execute(
            "INSERT OR REPLACE INTO daily (date, steps, "
            "sleep_seconds, sleep_score, resting_hr, "
            "hrv_last_night, stress_avg, bb_max, bb_charged) "
            "VALUES (?, ?, 36000, 100, 30, 999, 1, 100, 100)",
            (tanggal_buat.isoformat(), penanda))
        conw.commit()
        conw.close()
    keluar_palsu = tmp / "mingguan_palsu.pdf"
    info_palsu = bangun("mingguan", tanggal_buat, db_palsu, keluar_palsu)
    teks_palsu, _ = teks_pdf(keluar_palsu)
    ok = (penanda is not None
          and info_palsu["data_sampai"] == maks_iso
          and label_langkah_tanpa != label_langkah_dengan
          and f"Nilai tengah tidur minggu ini: {label_tengah} "
              f"per malam." in teks_palsu
          and label_langkah_tanpa in teks_palsu
          and label_langkah_dengan not in teks_palsu
          and fmt_bulat(penanda) not in teks_palsu)
    catat("R03", "pembuatan bertanggal X hanya memakai data <= X-1 "
                 "(baris ekstrem hari X tidak mengubah angka)",
          ok, f"tidur tengah tanpa hari X: {label_tengah}; langkah "
              f"tengah tanpa {label_langkah_tanpa}, bila ikut "
              f"{label_langkah_dengan}; penanda "
              f"{fmt_bulat(penanda) if penanda is not None else '-'}")

    # ---------------- R04: korelasi berlabel ----------------
    awal30 = maks - timedelta(days=29)
    pasangan = con.execute(
        "SELECT respirasi_tidur, hrv_last_night FROM daily WHERE "
        "date BETWEEN ? AND ?", (awal30.isoformat(), maks_iso)).fetchall()
    rho, n = spearman_independen(pasangan)
    label_rho = fmt_angka(rho, 2)
    t_bulanan = teks["bulanan"][0]
    ok = ("Napas saat tidur dan HRV malam yang sama" in t_bulanan
          and label_rho in t_bulanan
          and "pola (data cukup banyak)" in t_bulanan
          and "petunjuk awal" in t_bulanan)
    catat("R04", "korelasi napas->HRV tampil dengan rho hitung "
                 "ulang independen + label guardrail", ok,
          f"rho {label_rho}, N {n}")

    # ---------------- R05: cek silang angka kunci ----------------
    label_tengah_r = f"{fmt_angka(tengah_tanpa, 1)} jam"
    ok_m = (f"Nilai tengah tidur minggu ini: {label_tengah_r} "
            f"per malam." in teks["mingguan"][0])
    catat("R05a", "mingguan: nilai tengah tidur cocok hitungan "
                  "mentah DB (SI-20, D140-G)", ok_m, label_tengah_r)
    total_langkah = con.execute(
        "SELECT SUM(steps) FROM daily WHERE date BETWEEN ? AND ?",
        (awal30.isoformat(), maks_iso)).fetchone()[0]
    ok_b = fmt_bulat(total_langkah) in t_bulanan
    catat("R05b", "bulanan: total langkah 30 hari cocok hitungan "
                  "mentah DB", ok_b, fmt_bulat(total_langkah))
    bulan_lalu = (maks.replace(day=1) - timedelta(days=1))
    awal_bl = bulan_lalu.replace(day=1)
    rhr_bl = con.execute(
        "SELECT AVG(resting_hr) FROM daily WHERE date BETWEEN ? "
        "AND ?", (awal_bl.isoformat(), bulan_lalu.isoformat())
        ).fetchone()[0]
    label_bl = (f"{BULAN_PANJANG[bulan_lalu.month - 1]} "
                f"{bulan_lalu.year}")
    ok_k = (label_bl in teks["klinis"][0]
            and f"{fmt_angka(rhr_bl, 0)} bpm" in teks["klinis"][0])
    catat("R05c", "klinis: rata-rata detak istirahat bulan penuh "
                  "terakhir cocok hitungan mentah DB", ok_k,
          f"{label_bl}: {fmt_angka(rhr_bl, 0)} bpm")

    # ---------------- R06: kejujuran bagian kosong ----------------
    n_mcu = con.execute("SELECT COUNT(*) FROM health_records").fetchone()[0]
    n_life = con.execute("SELECT COUNT(*) FROM life_events").fetchone()[0]
    if n_mcu == 0 and n_life == 0:
        ok = ("belum ada data MCU tercatat" in teks["klinis"][0]
              and "Belum ada catatan kejadian hidup" in teks["klinis"][0])
        catat("R06", "klinis: MCU & kejadian hidup kosong berlabel "
                     "jujur", ok)
    else:
        catat("R06", "klinis: label kosong dilewati (tabel sudah "
                     "terisi)", True, f"mcu {n_mcu}, life {n_life}")

    # ---------------- R07: retensi ----------------
    folder_r = tmp / "retensi"
    folder_r.mkdir()
    for i in range(1, 10):
        (folder_r / f"Laporan_Mingguan_2026-11-0{i}.pdf").write_bytes(b"%PDF")
    (folder_r / "Doctor_Brief_2026-11-01.pdf").write_bytes(b"%PDF")
    keluar_r = folder_r / f"Laporan_Mingguan_{tanggal_buat.isoformat()}.pdf"
    bangun("mingguan", tanggal_buat, db, keluar_r)
    sisa = sorted(p.name for p in folder_r.glob("Laporan_Mingguan_*.pdf"))
    ok = (len(sisa) <= 7 and keluar_r.exists()
          and (folder_r / "Doctor_Brief_2026-11-01.pdf").exists())
    catat("R07", "retensi: maks 7 berkas per format sesudah "
                 "pembuatan; format lain utuh", ok,
          f"sisa mingguan: {len(sisa)}")

    # ---------------- R08: tanpa snapshot ----------------
    # W-10 (D135-G): impor dalam-proses report_engine hanya aman
    # bila reportlab terimpor di interpreter ini — report_engine
    # menjalankan-ulang dirinya ke venv saat reportlab absen
    # (_pastikan_reportlab), yang di tengah impor berarti
    # SystemExit. Bila reportlab absen, pemeriksaan yang sama
    # dijalankan di dalam venv lewat jembatan report_venv;
    # asersi tidak berubah sedikit pun.
    keluar8 = tmp / "klinis_tanpa_snapshot.pdf"
    import importlib.util
    if importlib.util.find_spec("reportlab") is not None:
        sys.path.insert(0, str(AKAR))
        import report_engine as re_mod
        con2 = re_mod.buka_db(db)
        meta2 = re_mod.ambil_meta(con2, tanggal_buat)
        re_mod.bangun_klinis(con2, meta2["data_sampai"], keluar8,
                             195, 8.0, meta2, None)
        con2.close()
        pola_kosong = re_mod.pola_terbit(None, 3) == []
        wawasan_kosong = re_mod.wawasan_terpilih(None, 3) == []
    else:
        import report_venv
        hasil8 = report_venv.jalankan(_KODE_R08, {
            "akar": str(AKAR), "db": str(db),
            "tanggal": tanggal_buat.isoformat(),
            "keluar": str(keluar8)})
        pola_kosong = bool(hasil8["pola_kosong"])
        wawasan_kosong = bool(hasil8["wawasan_kosong"])
    _, hal8 = teks_pdf(keluar8)
    ok = 1 <= hal8 <= 2 and pola_kosong and wawasan_kosong
    catat("R08", "klinis terbangun rapi tanpa snapshot "
                 "(bagian snapshot kosong jujur)", ok,
          f"{hal8} halaman")

    # ---------------- R16: linimasa hidup tanpa teks asli ----
    # SI-72 (D167-G): baris kejadian hidup pada PDF hanya
    # label terstruktur + jam/durasi yang dihitung kode —
    # teks asli user (kolom catatan) tidak pernah dirender.
    import report_venv
    hasil16 = report_venv.jalankan(_KODE_R16, {
        "akar": str(AKAR), "penanda": "PENANDA-RAHASIA-R16"})
    ok16 = ("PENANDA-RAHASIA-R16" not in hasil16["baris"]
            and "PENANDA-RAHASIA-R16" not in hasil16["baris2"]
            and "perjalanan darat keluar kota" in hasil16["baris"]
            and "360 menit" in hasil16["baris"]
            and "05:00" in hasil16["baris"]
            and "Sakit" in hasil16["baris2"])
    catat("R16", "baris kejadian hidup PDF: label + jam/durasi "
                 "terhitung; teks asli tidak dirender (SI-72)",
          ok16, hasil16["baris"])

    # ---------------- R09: nama tampilan ----------------
    nama = {"mingguan": "Laporan 7 Hari", "bulanan": "Laporan Sebulan",
            "klinis": "Ringkasan Dokter"}
    ok = all(nama[j] in teks[j][0] for j in nama) and all(
        "Laporan Harian" not in teks[j][0] for j in nama)
    catat("R09", "nama tampilan periode benar di ketiga PDF; "
                 "tidak ada 'Laporan Harian'", ok)

    con.close()
    gagal = [h for h in HASIL if not h[2]]
    print(f"\n{len(HASIL) - len(gagal)}/{len(HASIL)} PASS"
          + (f"; GAGAL: {[g[0] for g in gagal]}" if gagal else ""))
    return 1 if gagal else 0


if __name__ == "__main__":
    raise SystemExit(main())
