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
  R16  baris kejadian hidup tanpa teks asli user (SI-72)
  (R10-R15 memang tidak ada secara historis.)
  R17  tidak ada karakter "$" pada teks ketiga PDF (D183-G)
  R18  peta tebing tidur lengkap 3 kelompok pada PDF Bulanan +
       kelompok 0 malam tampil berlabel "0 malam" (data rekaan
       lewat jembatan venv, BUKAN data hidup) (D183-G)
  R19  konsistensi rekomendasi tidur: fokus_mingguan tidur
       tengah < 6,5 jam tanpa kalimat pasif + fokus korektif;
       kontrol tidur cukup tetap boleh pasif (D183-G)
  R20  kesegaran H-1: penunjuk laporan_terbaru.json hidup cocok
       tanggal terakhir <= kemarin + sinkron lulus terakhir,
       dan laporan_kesegaran.py exit 0 ok=true (D183-G)
  R21  metadata sampul Mingguan: "Sinkron acuan: #<sync_id
       penunjuk>" + rincian hari final/sementara cocok dengan
       hitungan independen tabel date_finality (D183-G)
  R22  nol token kode mentah di teks ketiga PDF: enam token
       mandat D184-G + compute_block/beban_trimp + sapuan
       regex token snake_case lain apa pun (D184-G)
  R23  header perangkat + lencana rentang tanggal nyata (tanpa
       "Periode: Laporan/Ringkasan") di ketiga PDF + 6 kartu
       KPI mingguan + kolom "Arti Hubungan" bulanan +
       finalitas klinis SELURUH rentang klinis (D184-G);
       dua cabang perangkat D188-G Bagian 2 (fikstur profil
       kosong vs baris config persis + "(dicatat pengguna)")
  R24  glif & kata ganti (D185-G Bagian 2+3): Baterai Tubuh
       kata "ke" ber-spasi (pasangan diturunkan dari daily)
       tanpa panah Unicode / angka menyatu "668"/"925"; legenda
       ritme tidur tanpa ◆; tanda ≥ tampil; label grafik
       rentang vital + "poin"; baris perangkat dua cabang
       D188-G; kata ganti klinis; keepWithNext + KeepTogether
       Penanda; halaman tahan-waktu D189-G Bagian 1a (rentang
       Mingguan 4-6 / Bulanan 5-7 / Dokter 3-4 + cocok persis
       penunjuk laporan_terbaru.json + seksi wajib 100%)
  R26  pengunci pembeda visual Peta tidur sebulan (D189-G
       Bagian 2): sel aktif memuat satuan "j" + label bulan
       sel pertama & tiap tanggal 1 + kalimat penjelas baru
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

_KODE_R18 = """
import json, shutil, sqlite3, sys
from datetime import date, timedelta
from pathlib import Path
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod
shutil.copy(m["db"], m["db_rekaan"])
conw = sqlite3.connect(m["db_rekaan"])
conw.execute("DELETE FROM daily WHERE sleep_seconds IS NOT NULL "
             "AND sleep_seconds < 16200")
conw.commit()
conw.close()
con = re_mod.buka_db(m["db_rekaan"])
maks = con.execute("SELECT MAX(date) FROM daily").fetchone()[0]
tanggal = date.fromisoformat(maks)
kelompok = re_mod.tebing_tidur(con, tanggal)
meta = re_mod.ambil_meta(con, tanggal + timedelta(days=1))
hr_maks, kebutuhan = re_mod.muat_kalibrasi()
re_mod.bangun_bulanan(con, meta["data_sampai"], m["keluar_r18"],
                      hr_maks, kebutuhan, meta, None)
con.close()
from pypdf import PdfReader
r = PdfReader(m["keluar_r18"])
teks = " ".join("\\n".join((p.extract_text() or "")
                           for p in r.pages).split())
print(json.dumps({
    "kelompok": kelompok,
    "teks_0_malam": "0 malam" in teks,
    "teks_tebing": "Peta tebing tidur" in teks},
    ensure_ascii=False))
"""

_KODE_R19 = """
import json, sys
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod

def _h(tengah_tidur):
    return {"utang_total": 0, "hari_tidur_terpendek": None,
            "acwr": None, "tengah_langkah": 8000,
            "tengah_stres": 20, "tengah_bb": 90,
            "tengah_tidur_jam": tengah_tidur}

kurang = re_mod.fokus_mingguan(_h(5.8), 8.0, False)
cukup = re_mod.fokus_mingguan(_h(7.5), 8.0, False)
print(json.dumps({"kurang": kurang, "cukup": cukup},
                 ensure_ascii=False))
"""

_KODE_R23_FIKSTUR = """
import json, sys
m = json.load(open(sys.argv[1], encoding="utf-8"))
sys.path.insert(0, m["akar"])
import report_engine as re_mod
asli = re_mod._cfg_penuh
snap = {"perangkat": {"nama": None, "device_id": m["device_id"],
                      "firmware": None,
                      "status": "menunggu_sinkron_perangkat"}}
re_mod._cfg_penuh = lambda: {"profil_perangkat": None}
kosong = re_mod.teks_perangkat(snap)
re_mod._cfg_penuh = lambda: {"profil_perangkat": {
    "nama_perangkat": m["nama"], "versi_firmware": m["firmware"]}}
terisi = re_mod.teks_perangkat(snap)
re_mod._cfg_penuh = asli
print(json.dumps({"kosong": kosong, "terisi": terisi,
                  "sintetis": m["sintetis"]}, ensure_ascii=False))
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
# penangkap story; FileNotFoundError _info_pdf diabaikan.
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
    """Harapan jumlah halaman per format dari isi yang benar-
    benar dipilih mesin laporan untuk jendela + snapshot ini
    (jembatan report_venv, pola R08); melempar
    VenvTidakTersedia bila jembatan gagal (FAIL jujur)."""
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
        # W-10 (D135-G): pypdf absen di interpreter pemanggil —
        # baca lewat jembatan venv laporan (pola stat_venv).
        import report_venv
        hasil = report_venv.jalankan(_KODE_BACA_PDF,
                                     {"jalur": str(jalur)})
        mentah = hasil["teks"]
        halaman = hasil["halaman"]
    # Normalkan baris-baris yang terpotong layout PDF menjadi
    # spasi tunggal agar pemeriksaan frasa tidak rapuh.
    bersih = " ".join(mentah.split())
    return bersih, halaman


def uji_r24_d185g(teks, info, con, maks_iso):
    """R24 (D185-G Bagian 2+3): glif & kata ganti laporan.

    teks/info: dict {jenis: (teks_ternormalisasi, halaman)} /
    {jenis: info --info} dari main(); con + maks_iso: pasangan
    "X ke Y" Baterai Tubuh DITURUNKAN dari tabel daily untuk
    jendela pekan PDF yang diuji (bukan angka beku — jendela
    memakai maks daily, bukan data_sampai laporan terbit).
    Yang dikunci dari teks hasil ekstraksi (pypdf):
      * Baterai Tubuh memakai kata "ke" ber-spasi, tanpa panah
        Unicode dan tanpa angka menyatu "668"/"925";
      * legenda ritme tidur tanpa karakter ◆ (belah ketupat kini
        elemen vektor) tetapi kalimat legendanya tetap ada;
      * tanda ≥ tetap tampil (glif ada di Liberation Sans);
      * label grafik rentang vital lengkap + satuan "poin";
      * baris perangkat "ID Perangkat: 3474922726"; D188-G
        Bagian 2 (dua cabang): profil config terisi -> nama +
        firmware persis config + "(dicatat pengguna)"; profil
        kosong -> "menunggu sinkron perangkat" tanpa
        "Forerunner"; kedua cabang tanpa hardcode "jam Garmin
        (Forerunner)" / "(Forerunner)" apa pun (nama dari
        config adalah data pengguna yang sah);
      * kata ganti klinis: "80% hari berada" + "pola yang
        berulang pada data ini", tanpa "harimu"/"di datamu"/
        "milikmu" di Ringkasan Dokter; Bulanan memakai "atas data
        jam milikmu sendiri" (bukan "pasien sendiri");
      * keepWithNext pada gaya judul + tabel Penanda dikunci
        KeepTogether (cek sumber, pola yang sama dengan T148);
      * halaman tahan-waktu (D189-G Bagian 1a, menggantikan
        pin "Bulanan tetap 6 halaman"): (a) halaman bangun-uji
        dalam rentang struktural; (b) PDF terbit cocok persis
        byte + SHA-256 penunjuk laporan_terbaru.json (penunjuk
        tidak memuat field halaman) + halaman dalam rentang;
        (c) seluruh judul seksi wajib hadir di teks bangun-uji.
    """
    t_ming, t_bul, t_kli = (teks["mingguan"][0], teks["bulanan"][0],
                           teks["klinis"][0])
    semua = (t_ming, t_bul, t_kli)
    akhir = date.fromisoformat(maks_iso)
    awal = akhir - timedelta(days=6)
    pasangan = con.execute(
        "SELECT bb_max, bb_min FROM daily WHERE date BETWEEN ? "
        "AND ? AND bb_max IS NOT NULL ORDER BY date",
        (awal.isoformat(), akhir.isoformat())).fetchall()
    diharap = [f"{fmt_angka(r[0], 0)} ke {fmt_angka(r[1], 0)}"
               for r in pasangan]
    catat("R24", "Baterai Tubuh memakai kata 'ke' ber-spasi, "
                 "tanpa panah",
          bool(diharap) and all(p in t_ming for p in diharap)
          and "→" not in t_ming
          and "668" not in t_ming and "925" not in t_ming,
          f"pasangan jendela {awal.isoformat()}..{maks_iso}: "
          f"{diharap}; panah di mingguan: {'→' in t_ming}")
    catat("R24", "tanpa panah Unicode di ketiga PDF",
          all("→" not in t for t in semua))
    catat("R24", "legenda tidur tanpa ◆, kalimat legenda tetap ada",
          all("◆" not in t for t in semua)
          and "oranye = selesai olahraga sore/malam" in t_ming)
    catat("R24", "tanda ≥ tetap tampil (Bulanan, peta tebing tidur)",
          "≥" in t_bul)
    catat("R24", "label grafik rentang vital lengkap + satuan poin",
          all(k in t_kli for k in
              ("Detak istirahat", "HRV malam", "Durasi tidur",
               "Oksigen tidur", "Napas tidur",
               "Body Battery tertinggi", "poin")))
    catat("R24", "baris perangkat: ID 3474922726 di ketiga PDF",
          all("ID Perangkat: 3474922726" in t for t in semua))
    # D188-G Bagian 2: dua cabang perangkat (pengesahan user
    # D188-G; preseden D145-G/D182-G/T148/D184-G/D185-G).
    # Nilai nama/firmware dibaca dari config hidup, bukan
    # hardcode tes — tes hanya mengunci BENTUK tampilannya.
    _cfg24 = json.loads((AKAR / "config.json").read_text(
        encoding="utf-8")) if (AKAR / "config.json").exists() else {}
    _profil24 = _cfg24.get("profil_perangkat") or {}
    _nama24 = _profil24.get("nama_perangkat")
    _fw24 = _profil24.get("versi_firmware")
    if _nama24 and _fw24:
        _ok_cab24 = (all(f"{_nama24} (dicatat pengguna)" in t
                         for t in semua)
                     and all(f"Firmware: {_fw24} (dicatat pengguna)"
                             in t for t in semua))
        _rin24 = f"profil: {_nama24} / {_fw24}"
    else:
        _ok_cab24 = (all("menunggu sinkron perangkat" in t
                         for t in semua)
                     and all("Forerunner" not in t for t in semua))
        _rin24 = "profil kosong"
    catat("R24", "cabang perangkat D188-G: profil terisi -> nama + "
                 "firmware '(dicatat pengguna)' di ketiga PDF, "
                 "profil kosong -> 'menunggu sinkron perangkat' "
                 "tanpa 'Forerunner'; tanpa hardcode 'jam Garmin "
                 "(Forerunner)'",
          _ok_cab24
          and all("jam Garmin (Forerunner)" not in t for t in semua)
          and all("(Forerunner)" not in t for t in semua),
          _rin24)
    catat("R24", "kata ganti klinis: '80% hari berada' + 'pada "
                 "data ini', tanpa harimu/di datamu/milikmu",
          "80% hari berada" in t_kli
          and "pola yang berulang pada data ini" in t_kli
          and "80% harimu" not in t_kli
          and "di datamu" not in t_kli
          and "milikmu" not in t_kli,
          "harimu: " + str("80% harimu" in t_kli)
          + "; datamu: " + str("di datamu" in t_kli)
          + "; milikmu: " + str("milikmu" in t_kli))
    catat("R24", "Bulanan: 'atas data jam milikmu sendiri'",
          "atas data jam milikmu sendiri" in t_bul
          and "atas data jam pasien sendiri" not in t_bul)
    sumber_gaya = (AKAR / "report_engine_bagian_01.py").read_text(
        encoding="utf-8")
    catat("R24", "keepWithNext=True pada 5 gaya judul/subjudul",
          sumber_gaya.count("keepWithNext=True") >= 5,
          f"ditemukan {sumber_gaya.count('keepWithNext=True')}")
    sumber_penanda = (AKAR / "report_engine_bagian_05.py").read_text(
        encoding="utf-8")
    catat("R24", "tabel 'Penanda hari terakhir pekan' dalam "
                 "KeepTogether",
          "KeepTogether(_penanda)" in sumber_penanda)
    # D189-G Bagian 1a: pin tunggal DIGANTI gabungan tahan-data
    # (R-DEV-07; preseden D145-G/D182-G/T148/D184-G/D185-G/
    # D188-G). Diagnosis (MSG-GBG-20261206-002): Bulanan 5 hlm
    # pada #85 = reflow murni, seluruh seksi wajib hadir.
    _rentang_hal = {"mingguan": (4, 6), "bulanan": (5, 7),
                    "klinis": (3, 4)}
    catat("R24", "halaman bangun-uji dalam rentang struktural "
                 "(Mingguan 4-6, Bulanan 5-7, Dokter 3-4)",
          all(_rentang_hal[j][0] <= info[j]["halaman"]
              <= _rentang_hal[j][1] for j in _rentang_hal),
          "; ".join(f"{j} {info[j]['halaman']}"
                    for j in _rentang_hal))
    import hashlib as _hl24
    _folder24 = AKAR / "docs" / "laporan_contoh"
    try:
        _pen24 = json.loads((_folder24 / "laporan_terbaru.json")
                            .read_text(encoding="utf-8"))
        _ok_pen24, _rin_pen24 = True, []
        for _j24 in ("mingguan", "bulanan", "klinis"):
            _ent24 = _pen24[_j24]
            _berkas24 = _folder24 / _ent24["berkas"]
            _cocok24 = (
                _berkas24.stat().st_size == _ent24["byte"]
                and _hl24.sha256(_berkas24.read_bytes()).hexdigest()
                == _ent24["sha256"])
            _hal24 = teks_pdf(_berkas24)[1]
            _ok_ini24 = (_cocok24 and _rentang_hal[_j24][0]
                         <= _hal24 <= _rentang_hal[_j24][1])
            _ok_pen24 = _ok_pen24 and _ok_ini24
            _rin_pen24.append(f"{_j24} {_hal24} hlm, angka "
                              f"penunjuk cocok: {_ok_ini24}")
    except Exception as _e24:  # penunjuk/berkas hilang = FAIL jujur
        _ok_pen24, _rin_pen24 = False, [f"galat: {_e24}"]
    catat("R24", "PDF terbit cocok persis byte+SHA-256 penunjuk "
                 "laporan_terbaru.json + halaman dalam rentang",
          _ok_pen24, "; ".join(_rin_pen24))
    _seksi24 = {
        "mingguan": ("Kelengkapan data", "Cerita minggu ini", "Ritme tidur pekan ini",
                     "Wawasan yang berpengaruh", "Tiga fokus minggu depan",
                     "Rincian harian pekan ini"),
        "bulanan": ("Sorotan utama", "Pergeseran dari awal ke akhir periode",
                    "Peta tidur sebulan", "Hari kerja vs akhir pekan",
                    "Hubungan antar angka (dengan label keyakinan)",
                    "Komposisi olahraga periode ini", "Catatan kejadian hidup",
                    "Data pemeriksaan kesehatan (MCU)", "Wawasan yang berpengaruh",
                    "Arah bulan depan (dari angka periode ini)",
                    "Batas data periode ini"),
        "klinis": ("Tren fisiologi per bulan", "Panel klinis multi-sinyal",
                   "Rentang tanda vital", "Catatan ekstrem 30 hari terakhir",
                   "Linimasa kejadian hidup", "Hasil pemeriksaan tercatat (MCU / lab)",
                   "Lembar Pertanyaan untuk Dokter", "Catatan bahasa")}
    _hilang24 = [f"{j}: {s}" for j, _d in _seksi24.items()
                 for s in _d if s not in teks[j][0]]
    catat("R24", "seluruh judul seksi wajib hadir 100% di "
                 "ketiga PDF bangun-uji", not _hilang24,
          f"hilang: {_hilang24}" if _hilang24 else "0 hilang")


def uji_r26_d189g(teks, info, con, maks_iso):
    """R26 (D189-G Bagian 2): pengunci pembeda visual "Peta
    tidur sebulan" pada irisan teks kalender Bulanan bangun-uji
    (judul "Peta tidur sebulan" s.d. "Hari kerja vs akhir
    pekan"): (a) pola "<angka koma> j" >= hari tidur jendela
    30 hari dari DB (diturunkan dari data, bukan angka beku);
    (b) label bulan sel pertama + setiap tanggal 1; (c)
    kalimat penjelas baru hadir."""
    import re as _re26
    t_bul = teks["bulanan"][0]
    _i0 = t_bul.find("Peta tidur sebulan")
    _i1 = t_bul.find("Hari kerja vs akhir pekan")
    irisan = t_bul[_i0:_i1] if 0 <= _i0 < _i1 else ""
    akhir = date.fromisoformat(maks_iso)
    awal = akhir - timedelta(days=29)
    n_tidur = con.execute(
        "SELECT COUNT(*) FROM daily WHERE date BETWEEN ? AND ? "
        "AND sleep_seconds IS NOT NULL",
        (awal.isoformat(), maks_iso)).fetchone()[0]
    n_pola = len(_re26.findall(r"\d+,\d+ j\b", irisan))
    catat("R26", "Peta tidur sebulan: sel aktif memuat satuan 'j'",
          bool(irisan) and n_tidur > 0 and n_pola >= n_tidur,
          f"pola 'X,X j' {n_pola}, hari tidur {n_tidur} "
          f"({awal.isoformat()}..{maks_iso})")
    label_awal = f"{awal.day} {BULAN_SINGKAT[awal.month - 1]}"
    label_satu, _d = [], awal
    while _d <= akhir:
        if _d.day == 1:
            label_satu.append(f"1 {BULAN_SINGKAT[_d.month - 1]}")
        _d += timedelta(days=1)
    catat("R26", "label bulan sel pertama + tiap tanggal 1; "
                 "kalimat penjelas baru hadir",
          label_awal in irisan and all(lbl in irisan for lbl in label_satu)
          and "Angka kecil di pojok kiri atas adalah tanggal" in t_bul,
          f"awal '{label_awal}'; tanggal 1: {label_satu}")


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


