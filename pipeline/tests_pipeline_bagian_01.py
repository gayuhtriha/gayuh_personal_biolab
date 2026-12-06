# Bagian 01 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Regression tests for the Garmin pipeline — Step 0.2, layer (a).

Reads history.db (the single source of truth) through the SAME functions
the pipeline itself uses: history_store.connect, monthly_aggregates,
all_time_records, history_range. It never recomputes aggregates or records
with its own formulas.

Runs:
- automatically at the end of every refresh (build_snapshot.py imports
  run_all() and embeds the result into snapshot.json), and
- standalone:  python3 tests_pipeline.py [--write-snapshot]

The reference values below are the frozen facts as of 2026-11-27 (Nilai
Fakta Acuan). They live ONLY in this test file — never in the UI — and
record current behaviour on purpose, including known audit findings that
later steps will fix. Monthly aggregates and all-time records are checked
against a range-bounded copy of the database (data up to 2026-11-27) so
the references stay stable as new days arrive.

LAPISAN KEADAAN (SI-10, D136-G): suite ini adalah lapisan KEADAAN —
ia menilai data tersimpan (history.db + snapshot terbaru) sebagaimana
adanya dan tetap dijalankan gerbang sinkron persis seperti sebelumnya.
Hasilnya adalah pemeriksaan keadaan dan dilaporkan sebagai keadaan,
bukan sebagai regresi kode. Lapisan HERMETIK (perilaku kode atas
fixture beku dari raw store, berjalan kapan pun tanpa data live)
hidup terpisah di tests_hermetik.py. Lihat docs/SELF_IMPROVING_SYSTEM.md
Bagian 12.
"""
import json
import os
import sqlite3
import statistics
import subprocess
import sys
import tempfile
import threading
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from history_store import (ACTIVITY_COLUMNS, DAILY_COLUMNS, GARMIN_HOME,
                           all_time_records, connect, ensure_pipeline_tables,
                           final_dates_or_all, history_range,
                           monthly_aggregates, recent_sync_logs)

REF_LAST_DATE = "2026-11-27"  # reference facts are frozen at this date
SNAPSHOT_PATH = GARMIN_HOME / "snapshot.json"
HELPER = str(Path(__file__).resolve().parent / "garmin_helper.py")  # Base's own helper copy (Step 0.3 closing, D8)
# Rumah kode: berkas .py tinggal di folder file ini. GARMIN_HOME bisa
# folder staging (.staging, hanya berisi data) saat suite berjalan di
# dalam gerbang sinkron — berkas KODE wajib dibaca dari sini, berkas
# DATA dari GARMIN_HOME (diagnosis MSG-GBG-20261203-044, D144-G).
KODE_HOME = Path(__file__).resolve().parent


def _sumber_logis(nama):
    """Teks sumber logis satu modul pipeline: berkas facade ditambah
    seluruh berkas bagian hasil penguraian batas baris R-DEV-02
    (WP-5), digabung berurutan. Pemindaian sumber memakai ini agar
    cakupannya sama seperti sebelum penguraian."""
    home = Path(__file__).resolve().parent
    teks = (home / nama).read_text(encoding="utf-8")
    stem = nama[:-3] if nama.endswith(".py") else nama
    for bagian in sorted(home.glob(stem + "_bagian_*.py")):
        teks += "\n" + bagian.read_text(encoding="utf-8")
    return teks
# WP-3 (D172-G): modul eksperimen bayangan pindah ke research_lab/
# (di luar manifes kode produksi). Tes yang menilai substrat
# bayangan (cusum_bayangan, pola_bayangan) memuatnya dari sana;
# modul akar proyek tetap terselesaikan dari KODE_HOME.
_LAB_DIR = KODE_HOME / "research_lab"
if _LAB_DIR.exists() and str(_LAB_DIR) not in sys.path:
    sys.path.insert(0, str(_LAB_DIR))
JKT = ZoneInfo("Asia/Jakarta")

# Test classes per D9 + koreksi D17 (Step 0.5b, lihat AUDIT_0.5b.md §E):
# SETIAP tes wajib punya kelas eksplisit di peta ini — run_all() GAGAL
# (RuntimeError) bila ada tes tanpa kelas. Aturan: tes data (isi
# history.db/snapshot) = BLOKIR atau PERINGATAN; tes mekanisme/simulasi
# minimal PERINGATAN saat run (E01, E02, S05, F08, L01, S06); predikat
# gerbang G01–G04 tetap BLOKIR karena menguji langsung fungsi pemblokir;
# INFO hanya untuk tes murni informatif (K02, punya WARN sendiri).
# Perilaku gerbang seragam: SETIAP tes PERINGATAN yang WARN/FAIL membuat
# gate "lulus_dengan_peringatan" dan masuk daftar peringatan sync.
KELAS = {"R01": "peringatan", "R02": "peringatan", "R03": "peringatan",
         "R04": "peringatan", "R05": "peringatan",
         "K01": "blokir", "S01": "blokir", "S02": "peringatan", "S03": "peringatan",
         "E01": "peringatan", "F08": "peringatan", "L01": "peringatan",
         # Step 0.5 v2.3: completeness tests are PERINGATAN, except C01
         # which became BLOKIR at the Step 0.5 closing (D15).
         "C01": "blokir",
         "C02": "peringatan", "C03": "peringatan",
         "C05": "peringatan", "C06": "peringatan", "C07": "peringatan",
         "V05": "peringatan", "AD01": "peringatan", "AD04": "peringatan", # Step 0.6a (D26a/D5 v2): tes config & label = PERINGATAN.
         "T11": "peringatan", "T03": "peringatan",
         # Step 0.6b (T05/T06 relokasi insight & footer ke Python;
         # SC01 kontrak skema D27): semua PERINGATAN.
         "T05": "peringatan", "T06": "peringatan", "SC01": "peringatan",
         # Step 0.7 (D28 kategori olahraga, D29 outlier HR, D30
         # field-drought): semua PERINGATAN — WARN drought bersifat
         # informatif dan tidak memblokir snapshot (D30).
         "T07": "peringatan", "T08": "peringatan", "T09": "peringatan",
         # Step 0.8 (D32 baseline pribadi, D33 rata-rata abaikan
         # null, D34 elevasi kategori non-rute): semua PERINGATAN.
         "T12": "peringatan", "T13": "peringatan", "T14": "peringatan",
         "T15": "peringatan", "T16": "peringatan",
         # Step 0.9 (D35 semantik baseline, D7 respirasi, D36
         # life_events & pengecualian baseline): semua PERINGATAN.
         "T17": "peringatan", "T18": "peringatan", "T19": "peringatan",
         "T20": "peringatan", "T21": "peringatan",
         # Step 0.9b (D37 strain x recovery + ambient strain):
         # semua PERINGATAN.
         "T22": "peringatan", "T23": "peringatan", "T24": "peringatan",
         "T25": "peringatan", "T26": "peringatan",
         # Step v1.0 (D39 utang semalam di T22/T25, D40 matriks
         # D41 sportsSummary
         # T29, D42 skala di T17/T30): semua PERINGATAN.
         "T29": "peringatan", "T30": "peringatan",
         # Hotfix v1.0.1 + Step 0.10 (D47 health_records T34 +
         # monthlyAggregates T35, D48 query_history T36 + suite
         # eval_ai_grounding T37-T42): semua PERINGATAN.
         "T34": "peringatan", "T35": "peringatan",
         "T36": "peringatan", "T37": "peringatan", "T38": "peringatan",
         "T39": "peringatan", "T40": "peringatan", "T41": "peringatan",
         "T42": "peringatan",
         # Patch v0.10.1 (D50/D51 persona natural, deep-path
         # medis, mode longgar non-medis, Unhinged): semua
         # PERINGATAN.
         "T43": "peringatan", "T44": "peringatan",
         "T45": "peringatan",
         # Patch v0.10.2 (D52): indeks harian padat +
         # tanggal ekstrem bulanan — semua PERINGATAN.
         "T46": "peringatan", "T47": "peringatan",
         # Gelombang 1 Graph (D58-G..D62-G): fitur F01-F05
         # wave1_features — semua PERINGATAN.
         "T48": "peringatan", "T49": "peringatan",
         "T50": "peringatan", "T51": "peringatan",
         "T52": "peringatan",
         # Gelombang 2 Graph (D63-G..D66-G): blok wawasan
         # insight_engine — semua PERINGATAN.
         "T53": "peringatan", "T54": "peringatan",
         "T55": "peringatan", "T56": "peringatan",
         "T57": "peringatan", "T58": "peringatan",
         # Gelombang 3 Graph (D68-G..D73-G): Beban di luar
         # olahraga cara baru — semua PERINGATAN.
         "T59": "peringatan", "T60": "peringatan",
         "T61": "peringatan", "T62": "peringatan",
         "T63": "peringatan", "T64": "peringatan",
         # Gelombang 4 Graph (D75-G..D84-G): pensiun cara lama,
         # FIX-1/2/3, perbaikan audit + tes nilai P-T01..P-T07 —
         # semua PERINGATAN.
         "T65": "peringatan", "T66": "peringatan",
         "T67": "peringatan", "T68": "peringatan",
         "T69": "peringatan", "T70": "peringatan",
         "T71": "peringatan", "T72": "peringatan",
         "T73": "peringatan", "T74": "peringatan",
         "T75": "peringatan", "T76": "peringatan",
         # Gelombang 5 Graph (D85-G..D88-G): konteks chat
         # padat, penghubung kejadian, pemeriksa angka —
         # semua PERINGATAN.
         "T77": "peringatan", "T78": "peringatan",
         "T79": "peringatan", "T80": "peringatan",
         # Agen ke-10 Graph (D89-G..D92-G): penanda analisis,
         # analisis pasca-olahraga, taksonomi peristiwa —
         # semua PERINGATAN.
         "T81": "peringatan", "T82": "peringatan",
         "T83": "peringatan", "T84": "peringatan",
         # Usulan agen ke-10 081+082 (D93-G..D95-G): seri
         # rincian persisten + backfill lokal + ringkasan
         # fakta olahraga di konteks chat — semua PERINGATAN.
         "T85": "peringatan", "T86": "peringatan",
         "T87": "peringatan", "T88": "peringatan",
         # Gelombang Cuaca Graph: dataset + uji cuaca malam,
         # mesin kartu harian, integrasi snapshot — semua
         # PERINGATAN.
         "T89": "peringatan", "T90": "peringatan",
         "T91": "peringatan", "T92": "peringatan",
         # Adopsi D108-G: pemindai titik perubahan (ruptures),
         # gerbang statistik pola (pingouin), degradasi jujur
         # venv statistik — semua PERINGATAN.
         "T93": "peringatan", "T94": "peringatan",
         "T95": "peringatan",
         # Penegakan keras gerbang (D109-G): pola gagal gerbang
         # tertahan dari blok terbit; gerbang absen -> pola
         # baru "belum diperiksa", pola lama tidak dicabut —
         # PERINGATAN.
         "T96": "peringatan",
         # Program Blueprint v2.0 Gelombang A (D114-G): TRIMP
         # Banister + ATL/CTL/TSB (M2), Pelatih Tidur (M3),
         # Kesiapan (M1) — semua PERINGATAN.
         "T97": "peringatan", "T98": "peringatan",
         "T99": "peringatan",
         # Gelombang B (D115-G), C (D116-G), D
         # (D117-G), E (D118-G).
         "T100": "peringatan", "T101": "peringatan",
         "T102": "peringatan", "T103": "peringatan",
         "T104": "peringatan", "T105": "peringatan",
         "T106": "peringatan", "T107": "peringatan",
         # Audit sinkron & ambient hari berjalan (D124-G).
         "T108": "peringatan",
         # Pelabelan jujur hari berjalan (D127-G).
         "T109": "peringatan",
         # Audit total Beban di luar olahraga (D130-G):
         # keselarasan tanggal dinilai + penjaga bukti.
         "T110": "peringatan", "T111": "peringatan",
         "T112": "peringatan",
         # Blok polaWawasan keluarga W (D138-G): penegakan
         # gerbang live + fixture vonis berkas salah +
         # gerbang absen + validator kontrak — semua PERINGATAN.
         "T113": "peringatan", "T114": "peringatan",
         # Program perbaikan langsung riset 2026-12-03 (D140-G):
         # SI-23 jalur pengalihan bobot respirasi + hitung
         # langsung z — PERINGATAN.
         "T115": "peringatan",
         # SI-24 jembatan pola W ke chat (D140-G) — PERINGATAN.
         "T116": "peringatan",
         # SI-25 CUSUM bayangan (D140-G) — PERINGATAN.
         "T117": "peringatan",
         # SI-28 paket optimasi operasi (D140-G) — PERINGATAN.
         "T118": "peringatan",
         # Fitur SI-13 pita HRV pribadi + SI-14 penanda
         # lonjakan sesi lari (D141-G) — PERINGATAN.
         "T119": "peringatan", "T120": "peringatan",
         # Program pelaksanaan bundel keputusan (D142-G):
         # SI-19/16/22/26/27/18/15/21/29/30 — PERINGATAN.
         "T121": "peringatan", "T122": "peringatan",
         "T123": "peringatan", "T124": "peringatan",
         "T125": "peringatan", "T126": "peringatan",
         "T127": "peringatan", "T128": "peringatan",
         # Tindak lanjut SI-29 (D143-G) — PERINGATAN.
         "T129": "peringatan", "T130": "peringatan",
         "T131": "peringatan", "T132": "peringatan",
         "T133": "peringatan", "T134": "peringatan",
         "T135": "peringatan",
         # Program LANGSUNG riset AI (D154-G) — PERINGATAN.
         "T136": "peringatan", "T137": "peringatan",
         "T138": "peringatan", "T139": "peringatan",
         "T140": "peringatan", "T141": "peringatan",
         "T142": "peringatan",
         # SI-72 (D167-G): Logger Konteks Persepsi — PERINGATAN.
         "T143": "peringatan", "T144": "peringatan",
         "T145": "peringatan", "T146": "peringatan",
         "T147": "peringatan", "T148": "peringatan",
         "T149": "peringatan",
         # Penutup D185-G: pengawal E-34 (T150) — PERINGATAN.
         "T150": "peringatan"}




# ---------- konteks run untuk tes pemeriksa snapshot (Step 0.6b) ----

# run_all() mengisi konteks ini sebelum putaran tes: payload snapshot
# persis yang sedang dibangun build_snapshot (bila diteruskan) dan
# daftar hasil yang sedang terkumpul (SC01 memvalidasi tipe checks
# SEMUA hasil lain karena ia berjalan paling akhir di registry).
_RUN_CTX = {"snapshot_payload": None, "results": None}


def _snapshot_for_tests():
    """Payload snapshot untuk T05/T06/SC01 + asal-usulnya.

    Urutan: (1) payload run ini dari build_snapshot; (2) berkas
    kandidat staging snapshot.candidate.json (jalur sync.py — di
    staging, snapshot.json adalah salinan LAMA, kandidat yang baru);
    (3) snapshot.json di GARMIN_HOME. (None, None) bila tidak ada."""
    if _RUN_CTX.get("snapshot_payload") is not None:
        return _RUN_CTX["snapshot_payload"], "payload run ini"
    for name in ("snapshot.candidate.json", "snapshot.json"):
        p = GARMIN_HOME / name
        if p.exists():
            try:
                return json.loads(p.read_text(encoding="utf-8")), name
            except Exception:
                continue
    return None, None


# ---------- angka pola W08 dari keadaan live (F-B1, D158-G) ----

def _fmt_rho_id(rho, absolut=False):
    """Format rho gaya Indonesia (koma desimal, 2 angka) —
    bentuk yang sama dengan tabel polaWawasanRingkas konteks
    chat dan koreksi pemeriksa angka."""
    v = abs(float(rho)) if absolut else float(rho)
    return ("%.2f" % v).replace(".", ",")


def _w08_live(blok_ulang, blok_simpan=None):
    """Angka contoh W08 diturunkan dari keadaan live dengan
    KESEPAKATAN TIGA ARAH (F-B1, D158-G — pola D148-G;
    keputusan user 2026-12-04 07:34):
    (1) hitungan ulang pola_wawasan.compute_block dari DB
        (blok_ulang) memuat W08 terbit;
    (2) blok polaWawasan tersimpan (blok_simpan, bila
        diteruskan) memuat entri W08 yang IDENTIK dengan
        hitungan ulang;
    (3) berkas penilaian gerbang PENILAIAN_GERBANG.json
        (pembanding) memberi vonis TERBIT untuk W08 — kaki
        ini menyepakati VONIS; angka pada berkas berasal dari
        tanggal penilaiannya (penilaian ulang berkala SI-07)
        dan tidak dituntut sama dengan angka live.
    Mengembalikan (entri_w08, sepakat, rincian). Angka contoh
    TIDAK PERNAH dipatok di tes: n/rho/SK/pFdr selalu dibaca
    dari entri hasil kesepakatan ini."""
    import pola_wawasan as _pwm
    masalah = []
    w08 = next((p for p in (blok_ulang or {}).get("pola") or []
                if p.get("id") == "W08"), None)
    if w08 is None:
        masalah.append("W08 tidak terbit pada hitungan ulang")
    if blok_simpan is not None:
        w08s = next((p for p in (blok_simpan.get("pola") or [])
                     if p.get("id") == "W08"), None)
        if w08s is None:
            masalah.append("W08 tidak ada di blok tersimpan")
        elif w08 is not None and w08s != w08:
            masalah.append("entri W08 tersimpan != hitungan "
                           "ulang")
    vonis = _pwm.vonis_berkas().get("W08")
    if vonis != "TERBIT":
        masalah.append(f"vonis berkas gerbang W08 = {vonis}")
    rincian = ("tiga arah sepakat (hitung-ulang == tersimpan; "
               "vonis berkas TERBIT)"
               if not masalah else "; ".join(masalah))
    return w08, not masalah, rincian


def _klaim_w08_benar(w08):
    """Kalimat klaim angka W08 yang BENAR, dibangun dari
    angka live (F-B1): besaran rho tanpa tanda + jumlah
    pasangan dari entri hasil kesepakatan tiga arah."""
    return ("Ini pola yang berulang di datamu: pada pola W08, "
            "kekuatan korelasinya "
            f"{_fmt_rho_id(w08['kekuatan'], absolut=True)} dari "
            f"{w08['jumlahPasangan']} pasangan hari.")


# ---------- penjaga kelas ekspektasi beku (F-B2, D158-G) ----

# Daftar putih penjaga kelas: literal statistik pola yang
# SENGAJA beku (fixture sintetis) wajib membawa penanda ini
# pada barisnya atau baris tepat di atasnya, beserta alasan.
# Tanpa penanda, literal statistik pola berkode P/W yang
# dipatok beku membuat T142 FAIL — instans kelas E-22
# tertangkap saat tes ditulis, bukan saat gerbang berbunyi.
PENANDA_IZIN_BEKU = "IZIN-BEKU-SINTETIS"

import re as _re_beku

_BENTUK_BEKU = (
    ("baris tabel pola ID|rho|n",
     _re_beku.compile(
         r"\b[PW]\d{1,2}[a-z]?(?::[a-z_]+)?\|-?\d+,\d+\|\d+\|")),
    ("frasa '(dari N pasangan hari)' beku",
     _re_beku.compile(r"\(dari \d+ pasangan hari\)")),
    ("ringkasan 'n N; rho R; SK [' beku",
     _re_beku.compile(r"\bn \d+; rho -?\d+,\d+; SK \[")),
    ("klaim 'korelasinya R dari N pasangan' beku",
     _re_beku.compile(r"korelasinya \d+,\d+ dari \d+ pasangan")),
    # Perluasan butir 6 (D159-G): patokan hitungan blok snapshot
    # tersimpan di luar statistik pola (jumlah terbit/ditahan/
    # diuji/lolos/belum-diperiksa yang dipatok angka) — kelas
    # sisa E-22. Hitungan wajib diturunkan dari sumber live
    # (hitung ulang / berkas vonis / himpunan yang dihitung tes
    # itu sendiri) atau berpenanda izin untuk fixture sintetis.
    ("patokan hitungan blok 'jumlahX == N' beku",
     _re_beku.compile(
         r"(?:\[|\.get\()\s*\"jumlah(?:DitahanGerbang|"
         r"DitahanAmbangLama|Terbit|Ditahan|Diuji|Lolos|"
         r"BelumDiperiksa)\"\s*(?:\]|\))\s*==\s*\d+")),
)


def _pindai_literal_beku(teks):
    """Pindai teks berkas tes untuk literal statistik pola
    yang dipatok beku (F-B2). Mengembalikan daftar temuan
    {baris, bentuk, cuplikan}. Dikecualikan: baris di dalam
    fungsi penjaga sendiri (_pindai_literal_beku, test_t142)
    dan baris berpenanda IZIN-BEKU-SINTETIS (pada baris itu
    sendiri atau baris tepat di atasnya)."""
    baris_baris = teks.splitlines()
    lewati = set()
    mulai = None
    for i, b in enumerate(baris_baris):
        m = _re_beku.match(r"def (\w+)\(", b)
        if m:
            if mulai is not None:
                lewati.update(range(mulai, i))
                mulai = None
            if m.group(1) in ("_pindai_literal_beku", "test_t142"):
                mulai = i
    if mulai is not None:
        lewati.update(range(mulai, len(baris_baris)))
    temuan = []
    for i, b in enumerate(baris_baris):
        if i in lewati:
            continue
        if PENANDA_IZIN_BEKU in b or (
                i > 0 and PENANDA_IZIN_BEKU in baris_baris[i - 1]):
            continue
        for nama_bentuk, rx in _BENTUK_BEKU:
            if rx.search(b):
                temuan.append({
                    "baris": i + 1, "bentuk": nama_bentuk,
                    "cuplikan": b.strip()[:110]})
                break
    return temuan


# ---------- formatting helpers (Indonesian) ----------

def fmt_id(n):
    """9959 -> '9.959' (dot thousands)."""
    return f"{int(round(n)):,}".replace(",", ".")


def fmt_jam_menit(seconds):
    m = int(round(seconds / 60))
    return f"{m // 60} j {m % 60} mnt"


def fmt_durasi(seconds):
    s = int(round(seconds))
    if s >= 3600:
        return f"{s // 3600} j {(s % 3600) // 60} mnt"
    return f"{s // 60}:{s % 60:02d}"


def fmt_km(meters):
    return f"{meters / 1000:.2f}".replace(".", ",")


# ---------- bounded copy (same schema, data up to the reference date) ----------

def bounded_conn(src):
    mem = sqlite3.connect(":memory:")
    mem.row_factory = sqlite3.Row
    mem.execute(f"CREATE TABLE daily ({', '.join(DAILY_COLUMNS)})")
    mem.execute(f"CREATE TABLE activities ({', '.join(ACTIVITY_COLUMNS)})")
    ph_d = ",".join("?" * len(DAILY_COLUMNS))
    ph_a = ",".join("?" * len(ACTIVITY_COLUMNS))
    for row in src.execute("SELECT * FROM daily WHERE date <= ?", (REF_LAST_DATE,)):
        mem.execute(f"INSERT INTO daily VALUES ({ph_d})", [row[c] for c in DAILY_COLUMNS])
    for row in src.execute("SELECT * FROM activities WHERE start_local < '2026-11-28'"):
        mem.execute(f"INSERT INTO activities VALUES ({ph_a})", [row[c] for c in ACTIVITY_COLUMNS])
    return mem


# ---------- individual tests ----------

def _result(tid, name, category, checks, started, warn=False):
    bad = [c for c in checks if not c["ok"]]
    if bad and warn:
        status = "WARN"
    elif bad:
        status = "FAIL"
    else:
        status = "PASS"
    return {
        "id": tid,
        "name": name,
        "category": category,
        "kelas": KELAS.get(tid, "info"),
        "status": status,
        "expected": "; ".join(f"{c['label']} = {c['expected']}" for c in checks),
        "actual": "; ".join(f"{c['label']} = {c['actual']}" for c in checks),
        "durationMs": int((time.time() - started) * 1000),
        "checks": checks,
    }


# WP-3: helper bersama — dipakai tes invarian & suite penuh di
# berkas ini; salinan terisolasi yang sama hidup di
# tests_hermetik.py untuk 20 tes logika-murni yang pindah.
def _check(label, expected, actual):
    return {"label": label, "expected": str(expected), "actual": str(actual),
            "ok": str(expected) == str(actual)}


# ---------- kalibrasi jujur hari berjalan (D180-G) ----------
# Keputusan Human Gate D180-G (user TRI, 2026-12-05; preseden
# kontrak tes D145-G): lima tes yang peka kelengkapan hari
# berjalan — T50, T62, T99, T124, T136(d) — memperlakukan baris
# HARI INI yang belum punya tidur utama secara jujur sebagai
# KALIBRASI HARI BERJALAN, bukan FAIL palsu (dini hari: tidur
# malam ini memang belum terjadi/terekam) dan bukan PASS paksa.
# Mekanisme status yang dipakai = WARN, satu-satunya status
# "tertahan jujur" yang dikenal kerangka suite ini (_result:
# PASS/WARN/FAIL; tidak ada status SKIP di suite) — sekelas
# FP-04 yang berstatus kalibrasi jujur pada hari berjalan.
# Penurunan ke WARN lewat _hasil_kalibrasi_hari_berjalan HANYA
# berlaku bila SEMUA cek yang gagal adalah cek penanda
# kalibrasi; satu saja cek lain yang gagal -> FAIL tetap FAIL
# (cakupan hari lengkap tidak dilonggarkan satu bit pun).

PENANDA_KALIBRASI_HB = "KALIBRASI HARI BERJALAN (D180-G)"


def _hari_berjalan_tanpa_tidur_utama(conn, tanggal):
    """True bila `tanggal` adalah hari ini menurut jam acuan run
    (_asof_date: SYNC_ASOF/Asia/Jakarta, D19) DAN rekaman tidur
    utama untuk malam tadi belum ada (baris tidak ada, atau
    durasi/jam mulai/jam selesai tidur masih kosong)."""
    try:
        if not tanggal or tanggal != _asof_date().isoformat():
            return False
        row = conn.execute(
            "SELECT sleep_seconds, sleep_start_local, "
            "sleep_end_local FROM daily WHERE date = ?",
            (tanggal,)).fetchone()
    except Exception:
        return False
    if row is None:
        return True
    return row[0] is None or row[1] is None or row[2] is None


def _tanggal_lengkap_terakhir(conn, sebelum):
    """Tanggal lengkap terakhir SEBELUM `sebelum` yang tidur
    utamanya terekam penuh (durasi + jam mulai + jam selesai
    terisi), atau None. Pada keadaan ini sub-cek live kelima tes
    D180-G dinilai — dengan invarian yang sama persis — agar
    cakupan hari lengkap tetap teruji pada run dini hari."""
    try:
        row = conn.execute(
            "SELECT MAX(date) FROM daily WHERE date < ? AND "
            "sleep_seconds IS NOT NULL AND sleep_start_local "
            "IS NOT NULL AND sleep_end_local IS NOT NULL",
            (sebelum,)).fetchone()
        return row[0] if row else None
    except Exception:
        return None


def _cek_kalibrasi_hari_berjalan(sub, tanggal, detail):
    """Cek penanda kalibrasi: sengaja ok=False agar status tes
    menjadi WARN lewat _hasil_kalibrasi_hari_berjalan (atau
    warn=True bawaan tesnya) — tercatat apa adanya, tidak
    diluluskan paksa. Pesan wajib menyebut alasannya."""
    return {
        "label": (f"{PENANDA_KALIBRASI_HB} {sub}: tanggal "
                  f"{tanggal} adalah hari ini (Asia/Jakarta) "
                  "dan tidur utama malam tadi belum terekam — "
                  "bagian live yang bergantung pada kelengkapan "
                  "hari ini ditangguhkan secara jujur sebagai "
                  "kalibrasi hari berjalan"),
        "expected": ("WARN kalibrasi hari berjalan (D180-G) — "
                     "bukan PASS, bukan FAIL"),
        "actual": (f"hari berjalan {tanggal} belum lengkap: "
                   f"{detail}"),
        "ok": False}


def _hasil_kalibrasi_hari_berjalan(tid, name, category, checks,
                                   started):
    """_result dengan penurunan jujur D180-G: FAIL hanya
    diturunkan menjadi WARN bila setiap cek yang gagal adalah
    cek penanda kalibrasi hari berjalan; kegagalan lain apa pun
    (fixture, hitung tangan, hari lengkap) tetap FAIL."""
    hasil = _result(tid, name, category, checks, started)
    gagal = [c for c in checks if not c["ok"]]
    if gagal and all(PENANDA_KALIBRASI_HB in c.get("label", "")
                     for c in gagal):
        hasil["status"] = "WARN"
    return hasil
