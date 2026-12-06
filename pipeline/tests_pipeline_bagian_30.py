# Bagian 30 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _python_engine_c():
    """Interpreter untuk menjalankan report_engine: venv laporan
    bila ada (reportlab tinggal di sana), selain itu interpreter
    ini sendiri (report_engine punya jembatan venv sendiri)."""
    return str(VENV_PYTHON) if VENV_PYTHON.exists() \
        else sys.executable


def _ekstrak_teks_c(pdf):
    """(teks, jumlah_halaman) dari PDF lewat pypdf di venv;
    (None, None) bila tidak bisa."""
    kode = (
        "import sys\n"
        "from pypdf import PdfReader\n"
        "r = PdfReader(sys.argv[1])\n"
        "print(len(r.pages))\n"
        "for p in r.pages:\n"
        "    print(p.extract_text() or '')\n")
    try:
        proc = subprocess.run(
            [_python_engine_c(), "-c", kode, str(pdf)],
            capture_output=True, text=True, timeout=180)
        if proc.returncode != 0:
            return None, None
        baris = proc.stdout.splitlines()
        return "\n".join(baris[1:]), int(baris[0])
    except Exception:
        return None, None


def _fmt_jam_id_c(jam):
    """4.4596 -> '4,5 jam' (format yang sama dengan laporan)."""
    s = f"{jam:.1f}"
    return s.replace(".", ",") + " jam"




_KODE_HARAPAN_HALAMAN_T102 = """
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


def _harapan_halaman_t102(db_path, tanggal):
    """Harapan jumlah halaman per format untuk T102, dihitung
    dari isi dengan rumus yang SAMA PERSIS dengan
    tests_report.harapan_halaman (R02): story dibangun fungsi
    pembangun report_engine sendiri untuk jendela + snapshot
    yang sama dengan PDF yang diuji, diukur lewat jembatan
    report_venv. Melempar pengecualian bila jembatan gagal —
    pemanggil mencatat FAIL jujur, BUKAN jatuh kembali ke
    angka beku. (Penyelarasan T102–R02, D159-G.)"""
    import report_venv
    return report_venv.jalankan(_KODE_HARAPAN_HALAMAN_T102, {
        "akar": str(Path(__file__).resolve().parent),
        "db": str(db_path), "tanggal": tanggal.isoformat(),
        "snapshot": None,
        "keluar": str(Path(db_path).parent
                      / "_ukur_harapan_t102.pdf")})


def test_t102(conn):
    t = time.time()
    checks = []
    tanggal_iso = conn.execute(
        "SELECT MAX(date) FROM daily").fetchone()[0]
    tanggal = date.fromisoformat(tanggal_iso)
    tmp = Path(tempfile.mkdtemp(prefix="wavec-t102-"))
    # Penyelarasan T102 dengan R02 (butir 7, D159-G): rentang
    # halaman BEKU warisan blueprint v1 — {"mingguan": (2, 3),
    # "bulanan": (4, 5), "klinis": (1, 2)} — DIGANTI harapan yang
    # diturunkan dari isi (rumus identik dengan R02; lihat
    # _harapan_halaman_t102). Masukan disamakan dengan pemanggilan
    # mesin di bawah: --tanggal = tanggal data terakhir (mesin
    # menilai jendela berakhir tanggal-1 lewat ambil_meta yang
    # sama) dan snapshot bawaan di sisi DB yang sama.
    db_path = conn.execute("PRAGMA database_list").fetchone()[2]
    try:
        harapan = _harapan_halaman_t102(db_path, tanggal)
        galat_harapan = None
    except Exception as e:
        harapan, galat_harapan = None, f"{type(e).__name__}: {e}"
    hasil = {}
    for jenis in ("mingguan", "bulanan", "klinis"):
        keluaran = tmp / f"{jenis}.pdf"
        try:
            proc = subprocess.run(
                [_python_engine_c(), str(_ENGINE_C), "--jenis", jenis,
                 "--tanggal", tanggal_iso, "--keluaran",
                 str(keluaran), "--info"],
                capture_output=True, text=True, timeout=300)
            info = json.loads(
                proc.stdout.strip().splitlines()[-1]) \
                if proc.returncode == 0 and proc.stdout.strip() \
                else {}
            galat = (proc.stderr or "").strip().splitlines()
            hasil[jenis] = {"info": info, "pdf": keluaran,
                            "rc": proc.returncode,
                            "galat": galat[-1] if galat else ""}
        except Exception as e:  # subprocess gagal total
            hasil[jenis] = {"info": {}, "pdf": keluaran, "rc": -1,
                            "galat": str(e)}
        info = hasil[jenis]["info"]
        halaman = info.get("halaman")
        byte = info.get("byte") or 0
        checks.append({
            "label": f"{jenis}: ter-generate (exit 0 + JSON --info)",
            "expected": "exit 0, info lengkap",
            "actual": (f"exit {hasil[jenis]['rc']}, info {info}"
                       if info else
                       f"exit {hasil[jenis]['rc']}: "
                       f"{hasil[jenis]['galat'][:120]}"),
            "ok": hasil[jenis]["rc"] == 0
            and info.get("jenis") == jenis
            and info.get("tanggal") == tanggal_iso})
        if galat_harapan:
            checks.append({
                "label": f"{jenis}: harapan halaman dari isi "
                         f"tidak terhitung",
                "expected": "harapan terhitung dari isi",
                "actual": galat_harapan, "ok": False})
        else:
            h_j = harapan["jenis"][jenis]
            lo, hi = h_j["bawah"], h_j["atas"]
            seg = "; ".join(
                f"segmen {i + 1}: {s['mm']} mm"
                + (f" + blok utuh {s['kt_mm']} mm"
                   if s["kt_mm"] else "")
                for i, s in enumerate(h_j["segmen"]))
            checks.append({
                "label": f"{jenis}: jumlah halaman dalam "
                         f"harapan dari isi {lo}-{hi}",
                "expected": f"{lo}-{hi} halaman ({seg})",
                "actual": f"{halaman} halaman",
                "ok": isinstance(halaman, int)
                and lo <= halaman <= hi})
        checks.append({
            "label": f"{jenis}: ukuran berkas > 0 byte dan cocok "
                     f"dengan berkas di folder temp",
            "expected": "> 0 byte, sama dengan ukuran berkas",
            "actual": (f"{byte} byte (info) / "
                       f"{keluaran.stat().st_size if keluaran.exists() else 'tidak ada'}"
                       " byte (berkas)"),
            "ok": byte > 0 and keluaran.exists()
            and keluaran.stat().st_size == byte})
        teks, halaman_independen = _ekstrak_teks_c(keluaran) \
            if keluaran.exists() else (None, None)
        hasil[jenis]["teks"] = teks
        checks.append({
            "label": f"{jenis}: halaman menurut pypdf independen "
                     f"sama dengan --info",
            "expected": f"{halaman}",
            "actual": f"{halaman_independen}",
            "ok": halaman_independen is not None
            and halaman_independen == halaman})
    # --- verifikasi silang angka: nilai tengah tidur pekan ---
    # Aturan batas hari lengkap terakhir (D129-G butir f/g):
    # --tanggal adalah tanggal PEMBUATAN dan mesin menilai jendela
    # yang berakhir pada tanggal-1, jadi jendela harapan digeser
    # satu hari; cek silang angkanya tetap persis.
    # SI-20 (D140-G): angka yang dicetak narasi kini NILAI TENGAH
    # kanonis (median D75-G), bukan rata-rata — cek silang
    # mengikuti sumber kanonis yang sama (preseden R05a/T52).
    akhir_pekan = tanggal - timedelta(days=1)
    awal_pekan = akhir_pekan - timedelta(days=6)
    detik = [r[0] for r in conn.execute(
        "SELECT sleep_seconds FROM daily WHERE date BETWEEN ? "
        "AND ? AND sleep_seconds IS NOT NULL",
        (awal_pekan.isoformat(), akhir_pekan.isoformat()))]
    tengah_jam = (statistics.median(detik) / 3600.0) if detik \
        else None
    label_angka = _fmt_jam_id_c(tengah_jam) \
        if tengah_jam is not None else None
    teks_mingguan = hasil.get("mingguan", {}).get("teks") or ""
    checks.append({
        "label": "verifikasi silang: nilai tengah tidur pekan di "
                 "PDF mingguan cocok dengan hitungan ulang dari DB "
                 f"({awal_pekan.isoformat()} s/d "
                 f"{akhir_pekan.isoformat()})",
        "expected": label_angka or "tidak ada data tidur",
        "actual": (f"{label_angka} ditemukan di teks PDF"
                   if label_angka and label_angka in teks_mingguan
                   else "tidak ditemukan di teks PDF"),
        "ok": bool(label_angka) and label_angka in teks_mingguan})
    # --- kejujuran data kosong (hanya diuji bila memang kosong) ---
    n_mcu = conn.execute(
        "SELECT COUNT(*) FROM health_records").fetchone()[0]
    teks_klinis = hasil.get("klinis", {}).get("teks") or ""
    if n_mcu == 0:
        checks.append({
            "label": "kejujuran MCU: health_records 0 baris -> "
                     "Doctor Brief berlabel 'belum ada data MCU "
                     "tercatat'",
            "expected": "label kosong tampil",
            "actual": ("tampil" if "belum ada data MCU tercatat"
                       in teks_klinis else "TIDAK tampil"),
            "ok": "belum ada data MCU tercatat" in teks_klinis})
    else:
        checks.append({
            "label": "kejujuran MCU: health_records sudah terisi, "
                     "cek label kosong dilewati",
            "expected": "dilewati", "actual": f"{n_mcu} baris",
            "ok": True})
    n_life = conn.execute(
        "SELECT COUNT(*) FROM life_events").fetchone()[0]
    if n_life == 0:
        checks.append({
            "label": "kejujuran kejadian hidup: life_events 0 "
                     "baris -> Doctor Brief menyatakan belum ada "
                     "catatan",
            "expected": "label kosong tampil",
            "actual": ("tampil" if "Belum ada catatan kejadian "
                       "hidup" in teks_klinis else "TIDAK tampil"),
            "ok": "Belum ada catatan kejadian hidup" in teks_klinis})
    else:
        checks.append({
            "label": "kejujuran kejadian hidup: life_events sudah "
                     "terisi, cek label kosong dilewati",
            "expected": "dilewati", "actual": f"{n_life} baris",
            "ok": True})
    return _result(
        "T102",
        "Mesin laporan M13 (Gelombang C): 3 format PDF "
        "ter-generate, halaman & byte sah, angka tidur pekan "
        "cocok hitungan ulang DB, label data kosong jujur",
        "Data", checks, t)


def _chk_d(label, expected, actual, ok):
    return {"label": label, "expected": str(expected),
            "actual": str(actual), "ok": bool(ok)}


def _cfg_d(conn):
    import json
    p = Path(__file__).resolve().parent / "config.json"
    try:
        return json.loads(p.read_text())
    except Exception:
        return {"pribadi": {"hrMaks": 195, "hrOutlierBatas": 200}}


def _target_d(conn):
    row = conn.execute("SELECT MAX(date) FROM daily").fetchone()
    return row[0] if row else "2026-12-02"


# ---------- T103: M4 Kecerdasan Lari ----------



def test_t103(conn):
    t = time.time()
    import kecerdasan_lari as kl
    checks = []

    # Rekaan hitung tangan: 4 titik, speed tetap 3,0 m/dtk;
    # paruh 1 hr 150 -> EF1 = 180/150 = 1,2; paruh 2 hr 160 ->
    # EF2 = 180/160 = 1,125; decoupling = 0,075/1,2 = 6,25%.
    titik = [{"hr": 150, "speed": 3.0, "cadence": 0},
             {"hr": 150, "speed": 3.0, "cadence": 0},
             {"hr": 160, "speed": 3.0, "cadence": 0},
             {"hr": 160, "speed": 3.0, "cadence": 0}]
    ef = kl.ef_dari_titik(titik)
    ef1, ef2, dec = kl.decoupling_dari_titik(titik)
    checks.append(_chk_d(
        "rekaan: EF & decoupling hitung tangan",
        "EF 1,15 (rerata); EF1 1,2; EF2 1,125; decoupling 6,25%",
        f"EF {ef}; EF1 {ef1}; EF2 {ef2}; decoupling {dec}",
        ef is not None and abs(ef - 180.0 / 155.0) < 1e-9
        and abs(ef1 - 1.2) < 1e-9 and abs(ef2 - 1.125) < 1e-9
        and abs(dec - 6.25) < 1e-9))

    # Cadence lock rekaan: hr 170, cadence 85 -> kandidat 2x
    # cadence cocok semua titik -> fraksi 1,0 -> flag.
    titik_lock = [{"hr": 170, "speed": 3.0, "cadence": 85}
                  for _ in range(6)]
    lock = kl.deteksi_cadence_lock(titik_lock)
    checks.append(_chk_d(
        "rekaan: cadence lock kandidat 2x cadence",
        "fraksi 1,0; kandidat '2x cadence'; kemungkinanLock True",
        f"{lock}",
        lock["fraksi"] == 1.0 and lock["kandidat"] == "2x cadence"
        and lock["kemungkinanLock"] is True))

    # Data nyata: 4 sesi lari/trail berseri punya EF & decoupling;
    # Riegel berbasis sesi 22 Nov (tercepat 4,5-5,5 km, 28 hari).
    cfg = _cfg_d(conn)
    target = _target_d(conn)
    blok = kl.compute_block(conn, cfg, target)
    berseri = [s for s in blok["sesiLari"] if s["sumberSeri"]]
    checks.append(_chk_d(
        "data nyata: 4 sesi berseri ber-EF & decoupling terhitung",
        "4 sesi berseri; semua EF & decoupling tidak null",
        f"{len(berseri)} sesi; "
        f"{[(s['tanggal'], s['ef'], s['decouplingPersen']) for s in berseri]}",
        len(berseri) == 4
        and all(s["ef"] is not None for s in berseri)
        and all(s["decouplingPersen"] is not None for s in berseri)))
    rig = blok["prediksiRiegel10km"] or {}
    t2_harapan = 2713.125 * (10000.0 / 5065.58984375) ** 1.06
    checks.append(_chk_d(
        "data nyata: Riegel 10 km dari lari 22 Nov (5,07 km, 2713 dtk)",
        f"dasar 2026-11-22; perkiraan {round(t2_harapan, 1)} dtk; "
        "label 'perkiraan rumus Riegel'",
        f"{rig}",
        rig.get("dasarTanggal") == "2026-11-22"
        and rig.get("perkiraanDetik") is not None
        and abs(rig["perkiraanDetik"] - round(t2_harapan, 1)) < 0.2
        and rig.get("label") == "perkiraan rumus Riegel"))
    checks.append(_chk_d(
        "kontrak blok: catatan cuaca eksplisit + tren EF kronologis",
        "catatanCuaca menyebut Fase 2; trenEF urut tanggal naik",
        f"{blok['catatanCuaca'][:40]}...; "
        f"{[s['tanggal'] for s in blok['trenEF']]}",
        "Fase 2" in blok["catatanCuaca"]
        and [s["tanggal"] for s in blok["trenEF"]]
        == sorted(s["tanggal"] for s in blok["trenEF"])))
    return _result("T103", "M4 Kecerdasan Lari: EF, decoupling, "
                   "cadence lock, Riegel (Blueprint v2.0 Gelombang D)",
                   "Perhitungan", checks, t)


# ---------- T104: M7 Stres & Resiliensi ----------



def test_t104(conn):
    t = time.time()
    import stres_resiliensi as sr
    checks = []

    # Spearman rekaan: searah sempurna -> 1,0; berlawanan -> -1,0.
    rho1, n1 = sr.spearman([(10, 1), (20, 2), (30, 3), (40, 4)])
    rho2, n2 = sr.spearman([(10, 4), (20, 3), (30, 2), (40, 1)])
    checks.append(_chk_d(
        "rekaan: Spearman manual searah & berlawanan",
        "rho 1,0 (n 4); rho -1,0 (n 4)",
        f"rho {rho1} (n {n1}); rho {rho2} (n {n2})",
        rho1 == 1.0 and rho2 == -1.0 and n1 == 4 and n2 == 4))
    checks.append(_chk_d(
        "guardrail: ambang label N",
        "N 3 data_belum_cukup; N 5 indikasi_awal; N 9 pola",
        f"{sr.label_guardrail(3)}/{sr.label_guardrail(5)}/"
        f"{sr.label_guardrail(9)}",
        sr.label_guardrail(3) == "data_belum_cukup"
        and sr.label_guardrail(5) == "indikasi_awal"
        and sr.label_guardrail(9) == "pola"))

    # Klasifikasi rekaan: beban tinggi tanpa stres -> fisik;
    # stres tinggi tanpa beban -> kerja/mental.
    k1, _ = sr.klasifikasikan(120.0, False, 30, 0.0, 30.0, 100.0, 50.0)
    k2, _ = sr.klasifikasikan(10.0, False, 60, 1.5, 30.0, 100.0, 50.0)
    k3, _ = sr.klasifikasikan(120.0, False, 60, 1.5, 30.0, 100.0, 50.0)
    checks.append(_chk_d(
        "rekaan: klasifikasi fisik / kerja-mental / campuran",
        "fisik; kerja/mental; campuran",
        f"{k1}; {k2}; {k3}",
        (k1, k2, k3) == ("fisik", "kerja/mental", "campuran")))

    # Data nyata: tabel lag 8 baris (2 lag x 4 metrik), label
    # konsisten dengan n; hitungan 14 hari berjumlah 14; decay jujur.
    cfg = _cfg_d(conn)
    blok = sr.compute_block(conn, cfg, _target_d(conn))
    lag_ok = len(blok["tabelLag"]) == 8 and all(
        e["labelGuardrail"] == sr.label_guardrail(e["nPasangan"])
        for e in blok["tabelLag"])
    checks.append(_chk_d(
        "data nyata: tabel lag H+1/H+2 utuh + label konsisten",
        "8 baris; label == guardrail(n) untuk semua baris",
        f"{len(blok['tabelLag'])} baris; "
        f"{[(e['lagHari'], e['metrik'], e['nPasangan'], e['labelGuardrail']) for e in blok['tabelLag']]}",
        lag_ok))
    checks.append(_chk_d(
        "data nyata: hitungan 14 hari & resiliensi & decay jujur",
        "jumlah hitungan 14; 4 pekan; decay 'belum bisa dihitung'",
        f"{blok['hitungan14Hari']}; "
        f"{len(blok['resiliensi4Minggu'])} pekan; "
        f"{blok['stressDecayTime']}",
        sum(blok["hitungan14Hari"].values()) == 14
        and len(blok["resiliensi4Minggu"]) == 4
        and blok["stressDecayTime"]["status"] == "belum bisa dihitung"
        and blok["stressDecayTime"]["nilai"] is None))
    return _result("T104", "M7 Stres & Resiliensi: klasifikasi beban, "
                   "lag Spearman H+1/H+2, resiliensi 4 minggu "
                   "(Blueprint v2.0 Gelombang D)",
                   "Perhitungan", checks, t)


# ---------- T105: M8 Radar Anomali ----------



def _db_rekaan_radar():
    """DB ingatan: 30 hari stabil + hari target dengan z RHR
    +2,0 dan z HRV -2,0 di derived_daily, tanpa aktivitas."""
    mem = sqlite3.connect(":memory:")
    mem.row_factory = sqlite3.Row
    mem.executescript("""
        CREATE TABLE daily (date TEXT PRIMARY KEY, resting_hr INTEGER,
            hrv_last_night REAL, sleep_seconds INTEGER,
            sleep_avg_spo2 REAL, respirasi_tidur REAL, stress_avg INTEGER,
            sleep_start_local TEXT, sleep_end_local TEXT);
        CREATE TABLE derived_daily (date TEXT, metric TEXT,
            z_score REAL, PRIMARY KEY (date, metric));
        CREATE TABLE hr_series (date TEXT, epoch_ms INTEGER, bpm INTEGER);
        CREATE TABLE activities (id INTEGER PRIMARY KEY,
            start_local TEXT, duration_seconds REAL, avg_hr REAL,
            max_hr REAL, deleted_in_garmin INTEGER DEFAULT 0);
        CREATE TABLE activity_series (activity_id INTEGER PRIMARY KEY,
            series_json TEXT);
        CREATE TABLE life_events (id INTEGER PRIMARY KEY,
            tanggal TEXT, tipe_event TEXT);
    """)
    dasar = date(2026, 11, 3)
    for i in range(30):
        d = (dasar + timedelta(days=i)).isoformat()
        mem.execute("INSERT INTO daily VALUES (?,?,?,?,?,?,?,?,?)",
                    (d, 48, 80.0, 25200, 97.0, 14.0, 30,
                     d + "T23:00:00+07:00", d + "T06:00:00+07:00"))
    target = (dasar + timedelta(days=29)).isoformat()
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "rhr", 2.0))
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "hrv", -2.0))
    mem.execute("INSERT INTO derived_daily VALUES (?,?,?)",
                (target, "respirasi", 0.2))
    mem.commit()
    return mem, target
