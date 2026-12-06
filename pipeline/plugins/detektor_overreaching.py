#!/usr/bin/env python3
"""FP-06 — detektor overreaching (latihan berlebih) senyap.

Pemilik: Computation (utama), AI Engineer & Insight (makna).
Keputusan: D178-G (WP-8). Kunci snapshot: detektorOverreaching.

Yang dihitung:
- CV HRV (koefisien variasi variabilitas detak jantung)
  bergulir 7 hari yang ROBUST: atas deret ln(HRV malam),
  CV = simpangan robust (MAD x 1,4826, fungsi resmi
  baselines.robust_stats) dibagi median jendela itu. Jendela
  7 hari kalender sah bila memuat >= 5 nilai.
- z_CV: CV 7 hari terakhir dibandingkan distribusi CV 7 hari
  pada 28 hari SEBELUM jendela berjalan (median & simpangan
  robust yang sama) -> z = (CV kini - median dasar) / sd dasar.
- z_HRV hari target: skor-z HRV resmi baselines (median/MAD
  28 hari, saringan yang sama dengan kesiapan).
- ACWR EWMA (rasio beban akut:kronis versi WP-4): fungsi resmi
  beban_trimp.acwr_ewma atas TRIMP harian resmi.

Sinyal Parasympathetic Saturation / Silent Overreaching
(kejenuhan parasimpatik diam-diam) menyala bila KETIGA syarat
objektif terpenuhi bersamaan:
  (1) beban akut tinggi:        ACWR EWMA > 1,15
  (2) HRV harian tampak normal/tinggi: z_HRV > -0,3
  (3) CV HRV 7 hari menyempit tajam:   z_CV < -1,5
Pola ini berbahaya justru karena HRV terlihat baik: variasi
halus antar-malam yang hilang menandakan sistem saraf otonom
jenuh, bukan pulih.

Sinyal persepsi (perasaan_pagi, catatan rasa pagi skala 1-5
dari life_events) digabungkan HANYA bila catatan persepsi
sudah >= 10 hari: rata-rata 3 catatan terakhir <= 2,5
menandakan rasa pagi yang buruk dan dicatat sebagai penguat.
Sebelum 10 hari tercapai, blok berstatus persis
"aktif_objektif_kalibrasi_persepsi" dengan penghitung X/10
yang jujur — sinyal objektif tetap dinilai, persepsi belum
dipakai sama sekali.

Aturan perhatian (tertulis): "tinggi" bila sinyal menyala;
"pantau" bila tepat dua dari tiga syarat objektif terpenuhi;
selain itu "tenang".

Gerbang jujur R-DEV-05: nilai HRV dalam 35 hari terakhir
< 28 hari -> objek persis {"status": "kalibrasi_data",
"terkumpul": X, "syaratMinimum": 28, "data": null}.
"""
import math
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402
import baselines  # noqa: E402
import beban_trimp  # noqa: E402

MODULE_ID = "FP-06-detektor-overreaching"
FORMULA_VERSION = "overreaching-v1"
SNAPSHOT_KEY = "detektorOverreaching"
SYARAT_MINIMUM = 28       # hari bernilai HRV dalam 35 hari
SYARAT_PERSEPSI = 10     # hari catatan perasaan_pagi
STATUS_KALIBRASI_PERSEPSI = "aktif_objektif_kalibrasi_persepsi"
AMBANG_ACWR = 1.15
AMBANG_Z_HRV = -0.3
AMBANG_Z_CV = -1.5
AMBANG_PERASAAN_3 = 2.5
FAKTOR_MAD = 1.4826


def cv_hrv_robust(ln_nilai):
    """CV robust satu jendela ln(HRV): simpangan robust
    (MAD x 1,4826 via baselines.robust_stats) / median.
    None bila < 5 nilai atau median <= 0."""
    vals = [float(v) for v in ln_nilai if v is not None]
    if len(vals) < 5:
        return None
    median, sd = baselines.robust_stats(vals, FAKTOR_MAD)
    if median <= 0:
        return None
    return sd / median


def seri_cv_hrv(seri_hrv):
    """{tanggal_iso: CV 7 hari berakhir tanggal itu} untuk
    semua tanggal dengan jendela 7 hari kalender yang sah
    (>= 5 nilai ln(HRV) di dalam jendela)."""
    tanggal = sorted(seri_hrv)
    if not tanggal:
        return {}
    ln = {d: math.log(float(seri_hrv[d])) for d in tanggal
          if seri_hrv[d] and float(seri_hrv[d]) > 0}
    keluar = {}
    d0 = date.fromisoformat(tanggal[0])
    d1 = date.fromisoformat(tanggal[-1])
    d = d0
    while d <= d1:
        jendela = [ln[(d - timedelta(days=i)).isoformat()]
                   for i in range(6, -1, -1)
                   if (d - timedelta(days=i)).isoformat() in ln]
        cv = cv_hrv_robust(jendela)
        if cv is not None:
            keluar[d.isoformat()] = cv
        d += timedelta(days=1)
    return keluar


def z_dari_distribusi(nilai, distribusi):
    """(z, median, sd_robust) nilai terhadap distribusi acuan
    memakai baselines.robust_stats resmi. z None bila sd = 0
    dan nilai != median, atau distribusi < 5."""
    vals = [float(v) for v in distribusi if v is not None]
    if nilai is None or len(vals) < 5:
        return None, None, None
    median, sd = baselines.robust_stats(vals, FAKTOR_MAD)
    if sd == 0:
        return (0.0 if float(nilai) == median else None), median, sd
    return (float(nilai) - median) / sd, median, sd


class PluginOverreaching(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "hariHrvDalam35Hari": SYARAT_MINIMUM,
        "sumber": "daily.hrv_last_night + beban_trimp + "
                  "life_events perasaan_pagi"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif / " + STATUS_KALIBRASI_PERSEPSI,
        "medanData": ["sinyalSaturasiParasimpatik", "syarat",
                      "persepsi"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Overreaching: triangulasi beban, HRV, "
                         "dan keragaman HRV untuk kejenuhan "
                         "parasimpatik diam-diam.")
    chat_keywords = ["overreaching", "jenuh", "latihan berlebih",
                     "parasimpatik", "saturasi", "kelelahan diam"]
    hermetic_tests = ["H52", "H53", "H54", "H55", "H56", "H57",
                      "H58", "H59"]

    def compute(self, conn=None, cfg=None, target_iso=None,
                seri_hrv=None, seri_trimp=None,
                catatan_perasaan=None, **kw):
        """Hitung blok detektorOverreaching.

        Mode fixture: seri_hrv {tanggal: hrv}, seri_trimp
        {tanggal: trimp}, catatan_perasaan {tanggal: nilai 1-5}
        disuntikkan; tanpa suntikan dibaca dari conn."""
        cfg = cfg or {}
        suntik_hrv = seri_hrv is not None
        if seri_hrv is None:
            if conn is None:
                return {"status": "kalibrasi_data", "terkumpul": 0,
                        "syaratMinimum": SYARAT_MINIMUM,
                        "data": None}
            seri_hrv = {r[0]: float(r[1]) for r in conn.execute(
                "SELECT date, hrv_last_night FROM daily"
                " WHERE hrv_last_night IS NOT NULL")}
        tanggal = sorted(seri_hrv)
        if not tanggal:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        target = target_iso or tanggal[-1]
        t_obj = date.fromisoformat(target)
        dalam35 = [d for d in tanggal
                   if t_obj - timedelta(days=34) <=
                   date.fromisoformat(d) <= t_obj]
        if len(dalam35) < SYARAT_MINIMUM:
            return {"status": "kalibrasi_data",
                    "terkumpul": len(dalam35),
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        # --- CV 7 hari + z_CV terhadap 28 hari sebelumnya ---
        cv_seri = seri_cv_hrv(seri_hrv)
        cv_kini = cv_seri.get(target)
        dasar_cv = [cv_seri[(t_obj - timedelta(days=i)).isoformat()]
                    for i in range(7, 35)
                    if (t_obj - timedelta(days=i)).isoformat()
                    in cv_seri]
        z_cv, med_cv, sd_cv = z_dari_distribusi(cv_kini, dasar_cv)
        # --- z_HRV resmi ---
        z_hrv = None
        if conn is not None and not suntik_hrv:
            hasil = baselines.z_hitung_langsung(
                conn, cfg, target, "hrv")
            if hasil is not None:
                z_hrv = hasil[3]
        if z_hrv is None:
            sebelum = [float(seri_hrv[d]) for d in tanggal
                       if date.fromisoformat(d) < t_obj][-28:]
            if target in seri_hrv and len(sebelum) >= 14:
                z_hrv, _m, _s = z_dari_distribusi(
                    float(seri_hrv[target]), sebelum)
        # --- ACWR EWMA resmi ---
        if seri_trimp is None:
            if conn is None:
                acwr = None
            else:
                try:
                    conn.execute(
                        "SELECT 1 FROM activity_series LIMIT 1")
                except Exception:
                    try:
                        import series_store
                        series_store.attach_series(conn)
                    except Exception:
                        pass
                seri_trimp = beban_trimp.daily_trimp(conn, cfg)
                acwr = beban_trimp.acwr_ewma(
                    seri_trimp, target)["rasio"]
        else:
            acwr = beban_trimp.acwr_ewma(
                {d: float(v) for d, v in seri_trimp.items()},
                target)["rasio"]
        # --- persepsi perasaan_pagi ---
        if catatan_perasaan is None:
            catatan_perasaan = {}
            if conn is not None:
                try:
                    for tgl, nilai in conn.execute(
                            "SELECT tanggal, nilai_angka FROM"
                            " life_events WHERE tipe_event ="
                            " 'perasaan_pagi' AND nilai_angka"
                            " IS NOT NULL AND tanggal <= ?"
                            " ORDER BY tanggal", (target,)):
                        catatan_perasaan[str(tgl)] = float(nilai)
                except Exception:
                    catatan_perasaan = {}
        hari_persepsi = len([d for d in catatan_perasaan
                             if d <= target])
        terakhir3 = [catatan_perasaan[d]
                     for d in sorted(catatan_perasaan)
                     if d <= target][-3:]
        rata3 = (round(statistics.mean(terakhir3), 2)
                 if len(terakhir3) == 3 else None)
        persepsi_siap = hari_persepsi >= SYARAT_PERSEPSI
        persepsi_menguatkan = bool(
            persepsi_siap and rata3 is not None
            and rata3 <= AMBANG_PERASAAN_3)
        # --- triangulasi tiga syarat objektif ---
        syarat = {
            "bebanAkutTinggi": {
                "terpenuhi": (acwr is not None
                              and acwr > AMBANG_ACWR),
                "acwrEwma": acwr, "ambang": AMBANG_ACWR},
            "hrvTampakNormal": {
                "terpenuhi": (z_hrv is not None
                              and z_hrv > AMBANG_Z_HRV),
                "zHrv": (round(z_hrv, 2)
                         if z_hrv is not None else None),
                "ambang": AMBANG_Z_HRV},
            "cvMenyempitTajam": {
                "terpenuhi": (z_cv is not None
                              and z_cv < AMBANG_Z_CV),
                "cvHrv7Hari": (round(cv_kini, 4)
                               if cv_kini is not None else None),
                "zCv": (round(z_cv, 2)
                        if z_cv is not None else None),
                "ambang": AMBANG_Z_CV,
                "medianCvDasar28Hari": (
                    round(med_cv, 4) if med_cv is not None
                    else None)},
        }
        terpenuhi = sum(1 for s in syarat.values()
                        if s["terpenuhi"])
        sinyal = terpenuhi == 3
        if sinyal:
            self.attention_level = "tinggi"
        elif terpenuhi == 2:
            self.attention_level = "pantau"
        else:
            self.attention_level = "tenang"
        status = ("aktif" if persepsi_siap
                  else STATUS_KALIBRASI_PERSEPSI)
        digest = (
            f"Overreaching senyap: "
            f"{'SINYAL MENYALA' if sinyal else 'tidak menyala'} "
            f"({terpenuhi}/3 syarat objektif); persepsi "
            f"{hari_persepsi}/{SYARAT_PERSEPSI} hari.")
        self.chat_digest_1line = digest
        data = {
            "tanggalTarget": target,
            "sinyalSaturasiParasimpatik": sinyal,
            "labelSinyal": ("Parasympathetic Saturation / Silent "
                            "Overreaching (kejenuhan parasimpatik "
                            "diam-diam)"),
            "jumlahSyaratTerpenuhi": terpenuhi,
            "syarat": syarat,
            "persepsi": {
                "hariTercatat": hari_persepsi,
                "syaratHari": SYARAT_PERSEPSI,
                "penghitungTeks": (f"{hari_persepsi}/"
                                   f"{SYARAT_PERSEPSI}"),
                "siapDigabungkan": persepsi_siap,
                "rataRata3CatatanTerakhir": rata3,
                "ambangRataRata": AMBANG_PERASAAN_3,
                "menguatkanSinyal": persepsi_menguatkan},
            "metode": (
                "CV HRV 7 hari robust (simpangan MAD atas "
                "ln(HRV) / median) diz-kan terhadap CV 28 hari "
                "sebelumnya; sinyal = ACWR EWMA > 1,15 DAN "
                "z HRV > -0,3 DAN z CV < -1,5; perasaan_pagi "
                "digabungkan hanya sesudah >= 10 hari catatan."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": status,
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginOverreaching()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)
