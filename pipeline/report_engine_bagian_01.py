# Bagian 01 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Mesin Laporan PDF (M13, Gelombang C program Blueprint v2.0).

Menghasilkan tiga format laporan kesehatan berbahasa Indonesia awam
dari history.db SALINAN Gayuh BioLab Graph, TANPA membaca atau
mengubah snapshot.json dan TANPA mengubah basis data (dibuka
read-only, mode=ro):

  1. mingguan  - Laporan Mingguan: satu pekan (7 hari berakhir
                 pada tanggal laporan). Jumlah halaman mengikuti
                 blok isi yang aktif (anggaran v1: 2-3 halaman;
                 sejak pengayaan v2 umumnya 4 pada data penuh —
                 harapan halaman dihitung dari isi oleh R02 di
                 tests_report.py, bukan angka beku).
  2. bulanan   - Laporan Bulanan (4-5 halaman): periode 30 hari
                 berakhir pada tanggal laporan (bukan bulan
                 kalender; diberi label jujur di dalam PDF).
  3. klinis    - Doctor Brief (1 halaman + lembar pertanyaan
                 opsional): ringkasan medis padat seluruh rentang
                 data yang tersedia (target blueprint 90 hari;
                 data kita 63 hari dan ditampilkan apa adanya).

Semua angka dihitung kode dari tabel daily, activities,
completeness, derived_daily, life_events, dan health_records.
Narasi bersifat DETERMINISTIK berbasis templat dari angka
terhitung - tidak ada panggilan model AI. Grafik digambar dengan
primitives vektor reportlab (garis, batang, titik, teks), bukan
gambar raster.

Cara panggil:

  ~/workspace/tools/report-venv/bin/python report_engine.py \
      --jenis mingguan --tanggal 2026-12-02 \
      --keluaran /jalur/Laporan_Mingguan_2026-12-02.pdf --info

  --info mencetak tepat satu baris JSON ke stdout:
  {"jenis": ..., "tanggal": ..., "halaman": ..., "byte": ...,
   "jalur": ...}

Jembatan venv: reportlab tinggal di venv terisolasi
~/workspace/tools/report-venv (bukan pustaka pipeline). Bila skrip
dipanggil dengan python yang tidak memiliki reportlab, skrip
menjalankan ulang dirinya sendiri lewat interpreter venv itu
(pola yang sama dengan stat_venv.py, D108-G); variabel lingkungan
REPORT_ENGINE_NO_REEXEC=1 mematikan jembatan ini, dan
REPORT_ENGINE_VENV_PYTHON mengganti jalur interpreter venv.

Definisi jendela (terkunci, dinyatakan juga di dalam PDF):
  - Pekan    = 7 hari kalender berakhir pada --tanggal (inklusif).
  - Baseline pekan = nilai tengah (median) 28 hari kalender tepat
    sebelum pekan dimulai, dari tabel daily.
  - Periode bulanan = 30 hari kalender berakhir pada --tanggal.
  - TRIMP: SATU sumber (SI-22, D142-G) = modul beban_trimp
    proyek (TRIMP Banister blueprint M2 dari SERI detak tiap
    sesi; sesi tanpa seri memakai HR rata-rata sesi; sesi tanpa
    HR ditandai, bukan nol) — mesin yang sama dengan aplikasi,
    agar angka beban laporan dan aplikasi tidak pernah berbeda
    sumber. hrMaks dari config.json (kalibrasi beku 195).
  - ACWR (blueprint M2, WP-4 D173-G) = rasio EWMA tak-terkopel
    resmi beban_trimp pada tanggal laporan: ATL (rata-rata
    bergerak eksponensial, tau 7 hari) / CTL (EWMA tau 28 hari)
    atas seri TRIMP harian yang sama — bukan lagi rata-rata
    sederhana 7/28 hari. Ambang tafsir tetap 0,8-1,3 (ambang yang
    sama dipakai blok bebanLatihan resmi dan Kesiapan).
  - Label keyakinan korelasi (Confidence Guardrail blueprint):
    N < 4 = data belum cukup; N 4-7 = indikasi awal; N >= 8 = pola.
    Korelasi tidak pernah ditulis sebagai sebab-akibat.

---------------------------------------------------------------------
CATATAN VERSI 2 (pengayaan 2026-12-03, keputusan tercatat proyek):

  - Nama tampilan laporan memakai sebutan periode yang jelas:
    "Laporan 7 Hari" (mingguan), "Laporan Sebulan" (bulanan),
    "Ringkasan Dokter" (klinis). TIDAK ada format "Laporan Harian"
    — koreksi user 2026-12-03 00:40: yang dimaksud user memang
    hanya tiga format ini. Pola nama berkas TIDAK diubah
    (Laporan_Mingguan_<tgl>.pdf, Laporan_Bulanan_<tgl>.pdf,
    Doctor_Brief_<tgl>.pdf) karena kartu Space membacanya lewat
    daftar putih nama yang ketat.
  - Mesin kini MEMBACA snapshot.json aplikasi (argumen --snapshot;
    bawaan: di samping berkas basis data, lalu di samping skrip
    ini) — khusus mengutip, dengan label sumber: pola penghubung
    kejadian yang LULUS gerbang statistik proyek, item wawasan
    mesin insight (item 'skenario-hutang-7hari' dikecualikan:
    kartunya dihapus user dan tidak dihidupkan lagi), rencana
    Pelatih Tidur, pergeseran pola, dan fokus beban. Berkas tidak
    ada/rusak -> bagian terkait berlabel jujur, laporan tetap
    jalan. Angka hitungan laporan sendiri tetap dari basis data.
  - Isi diperkaya: pita ritme tidur + komposisi tahap tidur +
    keteraturan (sebaran jam mulai/bangun) + kurva detak selama
    tidur malam terakhir (mingguan); beban ATL/CTL/TSB Banister,
    peta tebing tidur, korelasi Spearman 10 pasangan (v1: Pearson
    5 pasangan), diagram sebar napas->HRV, peta panas ritme hari,
    batang komposisi olahraga (bulanan); tabel catatan ekstrem 30
    hari + arsitektur tidur + pola ringkas (klinis).
  - DUA CAP WAKTU di setiap PDF (sampul + kaki halaman): "Data
    sampai: <hari lengkap terakhir yang dipakai>" dan "Dibuat:
    <waktu pembuatan, WIB>", plus acuan sinkron terakhir. Isi
    hanya bisa semutakhir sinkron terakhir (data Garmin hanya
    masuk lewat sinkron); membuat ulang tanpa sinkron baru hanya
    mengganti cap waktu, bukan isi.
  - BATAS DATA (keputusan user 2026-12-03 00:45): data hari
    berjalan TIDAK PERNAH masuk laporan. --tanggal adalah tanggal
    PEMBUATAN; batas data = tanggal pembuatan - 1 hari (hari
    lengkap terakhir, Asia/Jakarta). Semua jendela, rata-rata,
    korelasi, dan grafik berhenti di batas itu, walau baris hari
    berjalan sudah tersimpan di basis data.
  - ALUR BERKAS RESMI (keputusan user 2026-12-03): PDF TIDAK
    dibuat saat tombol unduh diklik. Laporan dibuat pipeline
    lebih dulu — sesudah sinkron manual berhasil, atau bila
    diminta eksplisit di chat lewat mesin ini (titik masuk
    mandiri). Aplikasi hanya menyajikan berkas jadi terbaru;
    salinan blob di Space per format DIGANTI, tidak ditumpuk.
    Retensi folder sajian: maksimal 7 berkas terakhir per format,
    dipangkas otomatis oleh langkah pembuatan (pangkas_retensi).
"""

import argparse
import hashlib
import json
import math
import os
import sqlite3
import statistics
import subprocess
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

# ------------------------------------------------------------------
# Jembatan venv (sebelum impor reportlab)
# ------------------------------------------------------------------

VENV_PYTHON_BAKU = (Path.home() / "workspace" / "tools"
                    / "report-venv" / "bin" / "python")


def _pastikan_reportlab():
    """Bila reportlab tidak terimpor di interpreter ini, jalankan
    ulang proses lewat interpreter venv laporan (satu kali)."""
    try:
        import reportlab  # noqa: F401
        return
    except ImportError:
        pass
    if os.environ.get("REPORT_ENGINE_NO_REEXEC"):
        raise SystemExit(
            "reportlab tidak tersedia di python ini dan jembatan "
            "venv dimatikan (REPORT_ENGINE_NO_REEXEC=1). Panggil "
            f"lewat {VENV_PYTHON_BAKU}")
    py = Path(os.environ.get("REPORT_ENGINE_VENV_PYTHON")
              or VENV_PYTHON_BAKU)
    if not py.exists() or os.path.abspath(sys.executable) == \
            os.path.abspath(str(py)):
        raise SystemExit(
            "reportlab tidak tersedia dan interpreter venv laporan "
            f"tidak ditemukan di {py}. Buat venv: python3 -m venv "
            "~/workspace/tools/report-venv && "
            "~/workspace/tools/report-venv/bin/pip install "
            "reportlab pypdf")
    env = dict(os.environ, REPORT_ENGINE_NO_REEXEC="1")
    proc = subprocess.run([str(py), str(Path(__file__).resolve()),
                           *sys.argv[1:]], env=env)
    raise SystemExit(proc.returncode)


_pastikan_reportlab()

from reportlab.lib import colors  # noqa: E402
from reportlab.lib.enums import TA_LEFT  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.styles import ParagraphStyle  # noqa: E402
from reportlab.lib.units import mm  # noqa: E402
from reportlab.pdfgen import canvas as pdf_canvas  # noqa: E402
from reportlab.platypus import (Flowable, HRFlowable, KeepTogether,  # noqa: E402
                                PageBreak, Paragraph, SimpleDocTemplate,
                                Spacer, Table, TableStyle)

# ------------------------------------------------------------------
# Konstanta & format Indonesia
# ------------------------------------------------------------------

HOME = Path(__file__).resolve().parent
DB_BAKU = HOME / "history.db"
CONFIG_BAKU = HOME / "config.json"
KEBUTUHAN_TIDUR_JAM_BAKU = 8.0
HR_MAKS_BAKU = 195

BULAN_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu",
            "Sep", "Okt", "Nov", "Des"]
BULAN_PANJANG_ID = ["Januari", "Februari", "Maret", "April", "Mei",
                    "Juni", "Juli", "Agustus", "September", "Oktober",
                    "November", "Desember"]
HARI_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu",
           "Minggu"]
HARI_SINGKAT_ID = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

WARNA = {
    "judul": colors.HexColor("#0F172A"),
    "teks": colors.HexColor("#1E293B"),
    "redup": colors.HexColor("#64748B"),
    "aksen": colors.HexColor("#15803D"),
    "biru": colors.HexColor("#2563EB"),
    "oranye": colors.HexColor("#EA580C"),
    "merah": colors.HexColor("#DC2626"),
    "garis": colors.HexColor("#CBD5E1"),
    "latar_kartu": colors.HexColor("#F1F5F9"),
    "latar_hijau": colors.HexColor("#DCFCE7"),
    "latar_kuning": colors.HexColor("#FEF9C3"),
    "latar_merah": colors.HexColor("#FEE2E2"),
}


def fmt_angka(v, desimal=1):
    """1234.5 -> '1.234,5' (Indonesia: titik ribuan, koma desimal)."""
    if v is None:
        return "-"
    s = f"{float(v):,.{desimal}f}"
    return s.replace(",", "#").replace(".", ",").replace("#", ".")


def fmt_bulat(v):
    if v is None:
        return "-"
    return f"{int(round(float(v))):,}".replace(",", ".")


def fmt_tanggal(d):
    """date -> '2 Des 2026'."""
    return f"{d.day} {BULAN_ID[d.month - 1]} {d.year}"


def fmt_tanggal_panjang(d):
    return (f"{HARI_ID[d.weekday()]}, {d.day} "
            f"{BULAN_PANJANG_ID[d.month - 1]} {d.year}")


def fmt_jam_dari_detik(detik):
    """detik -> '4 j 36 mnt'."""
    if detik is None:
        return "-"
    m = int(round(float(detik) / 60))
    return f"{m // 60} j {m % 60} mnt"


def fmt_jam_desimal(jam, desimal=1):
    return f"{fmt_angka(jam, desimal)} jam"


def fmt_menit(menit):
    if menit is None:
        return "-"
    if menit >= 90:
        return fmt_jam_dari_detik(menit * 60)
    return f"{fmt_bulat(menit)} mnt"


def arah_teks(selisih, baik_bila_naik, ambang=0.0):
    """Label arah awam dari selisih terhadap pembanding."""
    if selisih is None:
        return "belum bisa dibandingkan"
    if abs(selisih) <= ambang:
        return "kurang lebih sama"
    naik = selisih > 0
    if baik_bila_naik is None:
        return "naik" if naik else "turun"
    baik = (naik == baik_bila_naik)
    return ("naik (arah baik)" if naik and baik else
            "turun (arah baik)" if baik else
            "naik (perlu diperhatikan)" if naik else
            "turun (perlu diperhatikan)")


# ------------------------------------------------------------------
# Gaya teks
# ------------------------------------------------------------------

def _gaya():
    dasar = {"fontName": "Helvetica", "textColor": WARNA["teks"],
             "leading": 13.3, "fontSize": 9.5, "alignment": TA_LEFT}
    return {
        "judul": ParagraphStyle("judul", fontName="Helvetica-Bold",
                                fontSize=17, leading=21,
                                textColor=WARNA["judul"],
                                keepWithNext=True),
        "subjudul": ParagraphStyle("subjudul", fontName="Helvetica",
                                   fontSize=10.5, leading=14,
                                   textColor=WARNA["redup"],
                                   keepWithNext=True),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold",
                             fontSize=12, leading=15,
                             textColor=WARNA["judul"],
                             spaceBefore=8, spaceAfter=4,
                             keepWithNext=True),
        "h3": ParagraphStyle("h3", fontName="Helvetica-Bold",
                             fontSize=10.5, leading=13,
                             textColor=WARNA["judul"],
                             spaceBefore=6, spaceAfter=3,
                             keepWithNext=True),
        "isi": ParagraphStyle("isi", **dasar),
        "kecil": ParagraphStyle("kecil", fontName="Helvetica",
                                fontSize=8.5, leading=11.5,
                                textColor=WARNA["redup"]),
        "sel": ParagraphStyle("sel", **dasar),
        "sel_b": ParagraphStyle("sel_b", fontName="Helvetica-Bold",
                                fontSize=9.5, leading=13.3,
                                textColor=WARNA["teks"]),
        "sel_kecil": ParagraphStyle("sel_kecil", fontName="Helvetica",
                                    fontSize=8.5, leading=11,
                                    textColor=WARNA["teks"]),
        "kepala": ParagraphStyle("kepala", fontName="Helvetica-Bold",
                                 fontSize=9, leading=12,
                                 textColor=colors.white),
        "h2_padat": ParagraphStyle(
            "h2_padat", fontName="Helvetica-Bold", fontSize=12,
            leading=15, textColor=WARNA["judul"], spaceBefore=3,
            spaceAfter=3, keepWithNext=True),
        "pita_judul": ParagraphStyle(
            "pita_judul", fontName="Helvetica-Bold", fontSize=16,
            leading=20, textColor=colors.white),
        "pita_sub": ParagraphStyle(
            "pita_sub", fontName="Helvetica", fontSize=9.5,
            leading=13, textColor=colors.HexColor("#CBD5E1")),
        "pita_cap": ParagraphStyle(
            "pita_cap", fontName="Helvetica", fontSize=8.4,
            leading=11.5, textColor=colors.white, alignment=2),
        "kpi_label": ParagraphStyle(
            "kpi_label", fontName="Helvetica", fontSize=7.8,
            leading=9.6, textColor=WARNA["redup"]),
        "kpi_nilai": ParagraphStyle(
            "kpi_nilai", fontName="Helvetica-Bold", fontSize=13.5,
            leading=16, textColor=WARNA["judul"]),
        "kpi_arah": ParagraphStyle(
            "kpi_arah", fontName="Helvetica", fontSize=7.8,
            leading=9.8, textColor=WARNA["redup"]),
    }


GAYA = _gaya()


def P(teks, gaya="isi"):
    return Paragraph(teks, GAYA[gaya])


def tabel(data, lebar, kepala=True, zebra=True, align=None):
    """Tabel standar laporan: kepala biru tua, garis tipis."""
    t = Table(data, colWidths=lebar, repeatRows=1 if kepala else 0,
              hAlign="LEFT")
    perintah = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("GRID", (0, 0), (-1, -1), 0.4, WARNA["garis"]),
    ]
    if kepala:
        perintah += [
            ("BACKGROUND", (0, 0), (-1, 0), WARNA["judul"]),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ]
    if zebra:
        for i in range(1 if kepala else 0, len(data)):
            if i % 2 == (1 if kepala else 0):
                perintah.append(
                    ("BACKGROUND", (0, i), (-1, i),
                     colors.HexColor("#F8FAFC")))
    if align:
        perintah += align
    t.setStyle(TableStyle(perintah))
    return t


def kepala_tabel(teks):
    return Paragraph(teks, GAYA["kepala"])


# ------------------------------------------------------------------
# Grafik vektor (primitives reportlab)
# ------------------------------------------------------------------

class GrafikGarisBatang(Flowable):
    """Grafik kombinasi vektor: batang TRIMP harian + garis tidur
    (jam) + garis HRV (ms), sumbu kiri TRIMP, anotasi nilai puncak
    dan garis target tidur. Semua digambar dari primitives."""

    def __init__(self, hari, lebar=170 * mm, tinggi=62 * mm):
        super().__init__()
        self.hari = hari  # list dict: label, trimp, tidur_jam, hrv
        self.width = lebar
        self.height = tinggi

    def draw(self):
        c = self.canv
        x0, y0 = 30, 16
        x1, y1 = self.width - 8, self.height - 24
        trimp_maks = max([h["trimp"] or 0 for h in self.hari] + [10])
        # bingkai + grid horizontal (skala TRIMP)
        c.setStrokeColor(WARNA["garis"])
        c.setLineWidth(0.5)
        for f in (0, 0.5, 1.0):
            y = y0 + f * (y1 - y0)
            c.line(x0, y, x1, y)
            c.setFont("Helvetica", 6.5)
            c.setFillColor(WARNA["redup"])
            c.drawRightString(x0 - 3, y - 2, fmt_bulat(trimp_maks * f))
        c.setStrokeColor(WARNA["teks"])
        c.line(x0, y0, x1, y0)
        n = len(self.hari)
        langkah = (x1 - x0) / max(n, 1)
        # garis target tidur 8 jam pada skala tidur 0-10 jam
        def y_tidur(jam):
            return y0 + (jam / 10.0) * (y1 - y0)

        def y_hrv(ms):
            return y0 + (ms / 120.0) * (y1 - y0)

        c.setStrokeColor(WARNA["oranye"])
        c.setDash(3, 2)
        c.line(x0, y_tidur(8), x1, y_tidur(8))
        c.setDash()
        c.setFont("Helvetica", 6.5)
        c.setFillColor(WARNA["oranye"])
        c.drawString(x1 - 62, y_tidur(8) + 2, "target tidur 8 jam")
        # batang TRIMP
        for i, h in enumerate(self.hari):
            cx = x0 + langkah * i + langkah / 2
            v = h["trimp"] or 0
            c.setFillColor(colors.HexColor("#93C5FD"))
            c.setStrokeColor(WARNA["biru"])
            c.setLineWidth(0.4)
            bh = (v / trimp_maks) * (y1 - y0) if trimp_maks else 0
            c.rect(cx - langkah * 0.28, y0, langkah * 0.56,
                   max(bh, 0.8), stroke=1, fill=1)
            c.setFillColor(WARNA["teks"])
            c.setFont("Helvetica", 6.5)
            c.drawCentredString(cx, y0 - 9, h["label"])
        # garis tidur + HRV
        for kunci, fungsi_y, warna, pola in (
                ("tidur_jam", y_tidur, WARNA["aksen"], None),
                ("hrv", y_hrv, WARNA["oranye"], None)):
            titik = []
            for i, h in enumerate(self.hari):
                if h.get(kunci) is None:
                    continue
                titik.append((x0 + langkah * i + langkah / 2,
                              fungsi_y(h[kunci])))
            if len(titik) >= 2:
                c.setStrokeColor(warna)
                c.setLineWidth(1.4)
                p = c.beginPath()
                p.moveTo(*titik[0])
                for xy in titik[1:]:
                    p.lineTo(*xy)
                c.drawPath(p, stroke=1, fill=0)
            c.setFillColor(warna)
            for (x, y) in titik:
                c.circle(x, y, 2.1, stroke=0, fill=1)
        # anotasi: hari TRIMP tertinggi
        if self.hari:
            i_maks = max(range(n),
                         key=lambda i: self.hari[i]["trimp"] or 0)
            h = self.hari[i_maks]
            if (h["trimp"] or 0) > 0:
                cx = x0 + langkah * i_maks + langkah / 2
                yv = y0 + ((h["trimp"] / trimp_maks) * (y1 - y0))
                c.setFillColor(WARNA["judul"])
                c.setFont("Helvetica-Bold", 7)
                # Anotasi di DALAM batang tertinggi (di bawah
                # puncaknya) agar tidak bertabrakan dengan legenda
                # dan garis target di atas grafik.
                c.drawCentredString(
                    min(max(cx, x0 + 30), x1 - 30), yv - 10,
                    f"beban tertinggi: {fmt_bulat(h['trimp'])}")
        # legenda
        c.setFont("Helvetica", 7)
        c.setFillColor(WARNA["biru"])
        c.drawString(x0, self.height - 8, "batang biru: beban latihan (TRIMP)")
        c.setFillColor(WARNA["aksen"])
        c.drawString(x0 + 150, self.height - 8, "garis hijau: tidur (jam, skala 0-10)")
        c.setFillColor(WARNA["oranye"])
        c.drawString(x0 + 305, self.height - 8, "garis oranye: HRV (ms, skala 0-120)")
