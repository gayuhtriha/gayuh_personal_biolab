# Bagian 01 dari modul baselines - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade baselines.py ke dalam ruang nama modul
# baselines, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Mesin baseline pribadi 28 hari — M0 (D32, Step 0.8).

Menghitung baseline statistik personal yang tahan outlier untuk
metrik malam/harian inti, menyimpannya ke tabel `derived_daily` di
history.db, dan membiarkan build_snapshot.py hanya MEMBACA hasilnya
(mengikuti pola completeness.py: hitung di fase sinkron, snapshot
menampilkan — D1).

Definisi (D32, semua parameter dari config blok `baseline`):
- Jendela: `jendelaHari` hari kalender SEBELUM tanggal target
  (tanggal target sendiri tidak termasuk).
- Saringan hari jendela (ketat, anti-bias): hanya hari dengan status
  SIANG PENUH atau STANDAR (tabel completeness.status_siang) DAN
  berstatus FINAL (tabel date_finality.status = 'FINAL', D21) yang
  disertakan. Di dalam hari lolos, ketersediaan per metrik mengikuti
  D13: nilai dipakai bila metrik itu sendiri hadir (non-null);
  n per metrik = jumlah hari lolos dengan nilai hadir.
- Statistik tahan outlier: baseline = median; MAD = median(|x -
  baseline|); sd_robust = MAD x faktorMad (1,4826); rentang normal =
  [baseline - sd_robust, baseline + sd_robust]; z = (nilai target -
  baseline) / sd_robust.
- Sampel minimum: n < minSampel -> status "kalibrasi" (belum cukup
  data), z_score NULL, posisi = label kalibrasi dari config. Tidak
  ada peringatan penyimpangan pada status ini.
- sd_robust == 0: rentang menyempit ke [baseline, baseline];
  z = 0 bila nilai target == baseline, selain itu NULL; posisi dari
  perbandingan langsung terhadap baseline.
- Nilai target null (metrik hari target tidak tersedia): z dan
  posisi NULL; status tetap mengikuti kecukupan sampel jendela.
- Respirasi (Step 0.9, aktivasi D7): kolom daily.respirasi_tidur
  (dari averageRespirationValue ringkasan tidur) kini tersimpan —
  respirasi adalah metrik baseline ke-5 yang aktif, satuan "/mnt".
  DB lama yang belum termigrasi (kolom tidak ada) tetap ditoleransi:
  metrik ditulis berstatus "tidak_tersedia".

Step 0.9 (D36): tanggal yang punya entri life_events dengan
kecualikan_baseline = 1 (mis. hari sakit) dikecualikan dari jendela,
di luar saringan PENUH/STANDAR + FINAL — episode sakit tidak boleh
merusak patokan normal pribadi. Tabel life_events belum ada ->
tidak ada pengecualian (perilaku lama persis).

Step 0.9 (D35): modul ini juga menyediakan fungsi murni semantik
tampilan — makna_dari_z (labelMakna + nadaWarna dari z & polaritas
config), posisi_persen, rentang_teks (format ramah baca per
metrik), dan selisih_target_tidur (teks selisih terhadap target
tidur config) — dipakai build_snapshot saat menerbitkan blok
`baselines`. Step v1.0 (D42): posisi_persen DIDEFINISIKAN ULANG
sebagai posisi nilai pada skala lebar baseline ± 2,5 sd terjepit
fisiologis (skala_rentang/skala_fields), terjepit 3–97.

Nilai di derived_daily disimpan presisi penuh; pembulatan 2 desimal
dilakukan build_snapshot saat menerbitkan blok `baselines`.

SI-18 (D142-G, keputusan user 2026-12-03): saringan jendela kini
PER METRIK, menggantikan gerbang per-hari-kalender. Semua metrik
tetap wajib FINAL + tidak dikecualikan life_events. Metrik MALAM
(hrv, rhr, tidur, respirasi): hari lolos bila malamnya valid —
tidur utama tercatat (sleep_seconds hadir) — status siang TIDAK
lagi menggerbang metrik malam (pola nyata user: jam dilepas malam
sepulang kerja membuat siang PARSIAL padahal malam terekam utuh;
saringan lama hanya meloloskan 20–21 dari 28 hari). Metrik SIANG
(stres): tetap wajib siang PENUH/STANDAR, karena cakupan siang
memang bukti kelayakan metrik itu. Hari yang sebagian datanya
hilang kini hanya keluar dari metrik yang hilang itu saja.
"""
import sqlite3
import statistics
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")

# Metrik -> (kolom daily, satuan, pembagi nilai). Respirasi memakai
# respirasi_tidur (metrik malam, D13) sejak Step 0.9 (aktivasi D7).
METRICS = {
    "hrv": ("hrv_last_night", "ms", 1.0),
    "rhr": ("resting_hr", "bpm", 1.0),
    "tidur": ("sleep_seconds", "jam", 3600.0),
    "stres": ("stress_avg", "poin", 1.0),
    "respirasi": ("respirasi_tidur", "/mnt", 1.0),
}

STATUS_AKTIF = "aktif"
STATUS_KALIBRASI = "kalibrasi"
STATUS_TIDAK_TERSEDIA = "tidak_tersedia"

# Status SIANG yang lolos saringan baseline (D32). Sejak SI-18
# (D142-G) status siang hanya menggerbang metrik siang (stres).
SIANG_LOLOS = ("PENUH", "STANDAR")

# Metrik malam (SI-18): kelayakannya dibuktikan catatan tidur
# utama malam itu, bukan status siang hari kalendernya.
METRIK_MALAM = ("hrv", "rhr", "tidur", "respirasi")


def lolos_metrik(metric, dstr, siang, final, dikecualikan,
                 malam_hadir):
    """SI-18 (D142-G): apakah hari `dstr` lolos jendela baseline
    untuk `metric`. siang/final/dikecualikan: dict/str->status;
    malam_hadir: set tanggal dengan tidur utama tercatat."""
    if final.get(dstr) != "FINAL" or dstr in dikecualikan:
        return False
    if metric in METRIK_MALAM:
        return dstr in malam_hadir
    return siang.get(dstr) in SIANG_LOLOS


def ensure_table(conn):
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS derived_daily (
            date TEXT, metric TEXT, baseline REAL, sd_robust REAL,
            rentang_bawah REAL, rentang_atas REAL, n_valid INTEGER,
            nilai REAL, z_score REAL, posisi TEXT, status TEXT,
            computed_at TEXT, PRIMARY KEY (date, metric)
        )
        """
    )
    conn.commit()


def _baseline_cfg(config):
    """Blok baseline efektif: FACTORY_DEFAULTS dilengkapi nilai dari
    config aktif (satu sumber kebenaran: config_store)."""
    import copy

    import config_store
    bl = copy.deepcopy(config_store.FACTORY_DEFAULTS["baseline"])
    aktif = (config or {}).get("baseline") or {}
    for k, v in aktif.items():
        if k == "labelPosisi" and isinstance(v, dict):
            bl["labelPosisi"] = {**bl["labelPosisi"], **v}
        elif k == "polaritas" and isinstance(v, dict):
            bl["polaritas"] = {**bl["polaritas"], **v}
        elif k == "labelMakna" and isinstance(v, dict):
            # Gabung per metrik agar config parsial tidak menghapus
            # label metrik lain.
            for mk, mv in v.items():
                if isinstance(mv, dict) and isinstance(
                        bl["labelMakna"].get(mk), dict):
                    bl["labelMakna"][mk] = {**bl["labelMakna"][mk], **mv}
                else:
                    bl["labelMakna"][mk] = mv
        else:
            bl[k] = v
    return bl


# ---------- Step 0.9 (D35): semantik tampilan baseline ----------

def makna_dari_z(z, polaritas, labels_makna, ambang):
    """(labelMakna, nadaWarna) untuk satu z-score.

    - z None -> (None, None): tidak ada makna tanpa z.
    - netral: nada selalu "netral"; label stabil bila |z| <= ambang,
      selain itu label sisi z (tinggi/rendah — untuk respirasi
      keduanya "Berbeda dari biasa" dari config).
    - lebih_tinggi_baik: z > ambang -> (tinggi, positif);
      z < -ambang -> (rendah, perhatian); selain itu (stabil, netral).
    - lebih_rendah_baik: z < -ambang -> (rendah, positif);
      z > ambang -> (tinggi, perhatian); selain itu (stabil, netral).
    """
    if z is None:
        return None, None
    if polaritas == "netral":
        if abs(z) <= ambang:
            return labels_makna["stabil"], "netral"
        sisi = "tinggi" if z > 0 else "rendah"
        return labels_makna[sisi], "netral"
    if polaritas == "lebih_tinggi_baik":
        if z > ambang:
            return labels_makna["tinggi"], "positif"
        if z < -ambang:
            return labels_makna["rendah"], "perhatian"
        return labels_makna["stabil"], "netral"
    # lebih_rendah_baik
    if z < -ambang:
        return labels_makna["rendah"], "positif"
    if z > ambang:
        return labels_makna["tinggi"], "perhatian"
    return labels_makna["stabil"], "netral"


# ---------- Step v1.0 (D42): skala batang rentang baseline ------
# Lintasan luar realistis untuk <BaselineRangeBar /> Space:
# scaleMin/scaleMax = baseline -/+ 2,5 x sd_robust dijepit batas
# fisiologis per metrik; pita kebiasaan (baseline ± 1 sd) jatuh di
# 30%–70% dan median di 50% bila tak terpotong penjepit.
SKALA_FISIO = {
    "hrv": (10.0, None),
    "rhr": (30.0, None),
    "tidur": (0.5, None),
    "stres": (0.0, 100.0),
    "respirasi": (8.0, 35.0),
}
SKALA_SD = 2.5
POSISI_JEPIT = (3.0, 97.0)


def skala_rentang(metric, baseline, sd_robust):
    """(scaleMin, scaleMax) lintasan luar D42: baseline -/+ 2,5 sd
    dijepit batas fisiologis metrik. Bila penjepit ekstrem membuat
    scaleMax <= scaleMin, rentang dilebarkan minimal simetris
    (±0,5 satuan) di sekitar baseline terjepit agar skala selalu
    sah. Masukan None -> (None, None)."""
    if baseline is None or sd_robust is None:
        return None, None
    lo = baseline - SKALA_SD * sd_robust
    hi = baseline + SKALA_SD * sd_robust
    flo, fhi = SKALA_FISIO.get(metric, (None, None))
    if flo is not None:
        lo = max(lo, flo)
    if fhi is not None:
        hi = min(hi, fhi)
    if hi <= lo:
        c = baseline
        if flo is not None:
            c = max(c, flo)
        if fhi is not None:
            c = min(c, fhi)
        lo, hi = c - 0.5, c + 0.5
    return lo, hi


def _posisi_pada_skala(v, lo, hi):
    """Posisi nilai v pada skala [lo, hi] sebagai persen 1 desimal
    TANPA penjepit titik (untuk bandStart/bandEnd/median)."""
    if v is None or lo is None or hi is None or hi <= lo:
        return None
    return round((v - lo) / (hi - lo) * 100, 1)


def posisi_persen(metric, nilai, baseline, sd_robust):
    """Posisi nilai pada skala lebar D42 sebagai persen terjepit
    3–97 (titik <BaselineRangeBar />): nilai |z| > 1 tampil di luar
    pita kebiasaan tanpa mentok ujung. Masukan None -> None.
    (Definisi ulang Step v1.0 — sebelumnya pemetaan pita ±1 SD
    terjepit 0–100, D35.)"""
    if nilai is None or baseline is None or sd_robust is None:
        return None
    lo, hi = skala_rentang(metric, baseline, sd_robust)
    pct = _posisi_pada_skala(nilai, lo, hi)
    if pct is None:
        return None
    return max(POSISI_JEPIT[0], min(POSISI_JEPIT[1], pct))


def nilai_teks(metric, v):
    """Teks satu nilai bersatuan per metrik (untuk scaleMinTeks/
    scaleMaxTeks D42) — aturan format yang sama dengan
    rentang_teks: bulat untuk HRV/RHR/Stres, jam-menit untuk
    Tidur, hingga 1 desimal koma Indonesia untuk Respirasi.
    None -> None."""
    if v is None:
        return None
    if metric == "tidur":
        return _fmt_jam_menit(v)
    if metric == "respirasi":
        if float(v).is_integer():
            return f"{int(round(v))} /mnt"
        return f"{_fmt_desimal_id(v)} /mnt"
    satuan = {"hrv": " ms", "rhr": " bpm", "stres": ""}.get(metric, "")
    return f"{int(round(v))}{satuan}"


def skala_fields(metric, nilai, baseline, sd_robust):
    """Paket field skala D42 untuk satu baris baseline: scaleMin/
    scaleMax (2 desimal), teksnya, bandStartPct/bandEndPct (posisi
    baseline -/+ 1 sd pada skala), medianPct (posisi baseline),
    dan posisiPersen definisi baru. Komponen absen -> semua None
    kecuali posisiPersen mengikuti aturannya sendiri."""
    lo, hi = skala_rentang(metric, baseline, sd_robust)
    if lo is None:
        return {"scaleMin": None, "scaleMax": None,
                "scaleMinTeks": None, "scaleMaxTeks": None,
                "bandStartPct": None, "bandEndPct": None,
                "medianPct": None,
                "posisiPersen": posisi_persen(
                    metric, nilai, baseline, sd_robust)}
    return {
        "scaleMin": round(lo, 2), "scaleMax": round(hi, 2),
        "scaleMinTeks": nilai_teks(metric, lo),
        "scaleMaxTeks": nilai_teks(metric, hi),
        "bandStartPct": _posisi_pada_skala(
            baseline - sd_robust, lo, hi),
        "bandEndPct": _posisi_pada_skala(
            baseline + sd_robust, lo, hi),
        "medianPct": _posisi_pada_skala(baseline, lo, hi),
        "posisiPersen": posisi_persen(
            metric, nilai, baseline, sd_robust)}


def _fmt_desimal_id(v, desimal=1):
    """Format angka gaya Indonesia: koma sebagai pemisah desimal."""
    s = f"{v:.{desimal}f}"
    return s.replace(".", ",")


def _fmt_jam_menit(jam):
    """Float jam -> 'Xj Ym' (total menit dibulatkan)."""
    total = int(round(jam * 60))
    return f"{total // 60}j {total % 60}m"


def rentang_teks(metric, bawah, atas):
    """Teks rentang ramah baca per metrik (D35). None bila salah
    satu batas None.

    - hrv: bilangan bulat + ' ms' ("75–93 ms")
    - rhr: bilangan bulat + ' bpm' ("47–55 bpm")
    - stres: bilangan bulat tanpa satuan ("23–29")
    - tidur: jam-menit ("3j 42m – 5j 44m")
    - respirasi: hingga 1 desimal koma Indonesia + ' /mnt'; bila
      KEDUA batas bulat, tampil tanpa desimal ("13–15 /mnt"),
      selain itu selalu 1 desimal ("13,0–15,0 /mnt") — satu aturan
      konsisten per rentang, tidak dicampur dalam satu teks.
    """
    if bawah is None or atas is None:
        return None
    if metric == "tidur":
        return f"{_fmt_jam_menit(bawah)} – {_fmt_jam_menit(atas)}"
    if metric == "respirasi":
        if float(bawah).is_integer() and float(atas).is_integer():
            return f"{int(round(bawah))}–{int(round(atas))} /mnt"
        return (f"{_fmt_desimal_id(bawah)}–{_fmt_desimal_id(atas)}"
                " /mnt")
    satuan = {"hrv": " ms", "rhr": " bpm", "stres": ""}.get(metric, "")
    return f"{int(round(bawah))}–{int(round(atas))}{satuan}"


def _fmt_jam_target(target):
    """Jam target untuk teks: tanpa desimal bila bulat ('8'),
    selain itu 1 desimal koma Indonesia ('7,5')."""
    if float(target).is_integer():
        return str(int(target))
    return _fmt_desimal_id(float(target))


def selisih_target_tidur(nilai_jam, target_jam):
    """Selisih durasi tidur terhadap target config (D35).

    Mengembalikan {targetJam, selisihMenit, teks} atau None bila
    nilai/target tidak tersedia. selisihMenit bertanda (nilai -
    target, dalam menit, dibulatkan). Teks kurang: 'Kurang Xj Ym
    dari target Nj' dengan komponen nol dihilangkan ('Kurang 2j
    dari target 8j', 'Kurang 45m dari target 8j'); tercapai:
    'Target Nj tercapai'.
    """
    if nilai_jam is None or target_jam is None:
        return None
    selisih = int(round((nilai_jam - float(target_jam)) * 60))
    n = _fmt_jam_target(target_jam)
    if selisih >= 0:
        teks = f"Target {n}j tercapai"
    else:
        kurang = -selisih
        bagian = []
        if kurang // 60:
            bagian.append(f"{kurang // 60}j")
        if kurang % 60:
            bagian.append(f"{kurang % 60}m")
        teks = f"Kurang {' '.join(bagian)} dari target {n}j"
    return {"targetJam": target_jam, "selisihMenit": selisih,
            "teks": teks}


def robust_stats(values, faktor_mad):
    """(baseline median, sd_robust) untuk daftar nilai valid.
    MAD = median deviasi absolut terhadap median; sd_robust =
    MAD x faktor (1,4826 dari config)."""
    med = statistics.median(values)
    mad = statistics.median([abs(v - med) for v in values])
    return med, mad * faktor_mad


def posisi_dan_z(nilai, baseline, sd_robust, labels):
    """(z_score, posisi) satu nilai target terhadap baseline.

    - nilai None -> (None, None).
    - sd_robust == 0: z = 0 bila nilai == baseline selain itu None;
      posisi dari perbandingan langsung.
    - selain itu: z = (nilai - baseline) / sd_robust; posisi dari
      perbandingan terhadap rentang [baseline - sd, baseline + sd].
    """
    if nilai is None:
        return None, None
    if sd_robust == 0:
        if nilai == baseline:
            return 0.0, labels["normal"]
        return None, (labels["diBawah"] if nilai < baseline
                      else labels["diAtas"])
    z = (nilai - baseline) / sd_robust
    if nilai < baseline - sd_robust:
        return z, labels["diBawah"]
    if nilai > baseline + sd_robust:
        return z, labels["diAtas"]
    return z, labels["normal"]


def z_hitung_langsung(conn, config, target_iso, metric):
    """(nilai, baseline, sd_robust, z, n) satu metrik pada
    target_iso, dihitung langsung dari `daily` dengan saringan
    yang sama persis dengan compute_and_store: jendela
    jendelaHari hari sebelum target; kelolosan PER METRIK
    (SI-18, D142-G — lihat lolos_metrik). None bila
    nilai target hilang, sampel < minSampel, atau z tak
    terdefinisi (sd_robust 0 dan nilai != baseline).

    SI-23 (D140-G): inilah SATU-SATUNYA jalur hitung-langsung z;
    kesiapan.py dulu menyalin logika saringan ini sendiri
    (_z_hitung_langsung) — duplikasi dihapus, kesiapan kini
    mendelegasikan ke sini."""
    bl = _baseline_cfg(config)
    jendela = int(bl["jendelaHari"])
    min_sampel = int(bl["minSampel"])
    faktor = float(bl["faktorMad"])
    kolom, _satuan, pembagi = METRICS[metric]
    target = date.fromisoformat(target_iso)
    awal = (target - timedelta(days=jendela)).isoformat()
    try:
        siang = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status_siang FROM completeness "
            "WHERE date < ? AND date >= ?", (target_iso, awal))}
        final = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status FROM date_finality")}
    except Exception:
        siang, final = {}, {}
    try:
        dikecualikan = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events WHERE "
            "kecualikan_baseline = 1")}
    except Exception:
        dikecualikan = set()

    def _nilai(dstr):
        r = conn.execute(
            f"SELECT {kolom} FROM daily WHERE date = ?",
            (dstr,)).fetchone()
        if not r or r[0] is None:
            return None
        v = float(r[0])
        return v / pembagi if pembagi != 1.0 else v

    try:
        malam_hadir = {r[0] for r in conn.execute(
            "SELECT date FROM daily WHERE sleep_seconds IS NOT NULL "
            "AND date < ? AND date >= ?", (target_iso, awal))}
    except Exception:
        malam_hadir = set()

    vals = []
    for i in range(1, jendela + 1):
        d = (target - timedelta(days=i)).isoformat()
        if not lolos_metrik(metric, d, siang, final, dikecualikan,
                            malam_hadir):
            continue
        v = _nilai(d)
        if v is not None:
            vals.append(v)
    nilai = _nilai(target_iso)
    if nilai is None or len(vals) < min_sampel:
        return None
    base, sd = robust_stats(vals, faktor)
    if sd == 0:
        return (nilai, base, sd, 0.0, len(vals)) if nilai == base \
            else None
    return nilai, base, sd, (nilai - base) / sd, len(vals)
