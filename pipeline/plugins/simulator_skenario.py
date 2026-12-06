#!/usr/bin/env python3
"""FP-04 — simulator skenario keputusan (matriks beban x tidur).

Pemilik: Computation (utama), AI Engineer & Insight (makna).
Keputusan: D178-G (WP-8). Kunci snapshot: simulatorKeputusan.

Yang dihitung: matriks deterministik 3 x 3 yang menyilangkan
pilihan beban HARI INI (tanggal target):
- "istirahat": TRIMP (ukuran beban latihan Banister) = 0
- "ringan":    TRIMP pada persentil ke-25 distribusi TRIMP
               harian pribadi (seluruh riwayat di tabel daily)
- "berat":     TRIMP pada persentil ke-80 distribusi yang sama
dengan skenario durasi tidur MALAM INI (6,0 / 7,5 / 8,5 jam).

Setiap sel menerbitkan proyeksi BESOK (target + 1 hari):
- TSB (Training Stress Balance, keseimbangan beban = kebugaran
  CTL dikurangi kelelahan ATL) besok pagi: seri TRIMP diperpanjang
  dengan pilihan hari ini dan 0 untuk besok (belum ada beban
  besok pagi), lalu ATL/CTL dihitung dengan fungsi EWMA
  (rata-rata bergerak eksponensial) resmi beban_trimp.
- ACWR EWMA (rasio beban akut:kronis versi WP-4, ATL EWMA 7 hari
  dibagi CTL EWMA 28 hari) besok: beban_trimp.acwr_ewma resmi
  atas seri perpanjangan yang sama.
- Batas atas skor kesiapan besok: komponen tidur & beban
  dihitung persis dari skenario; komponen HRV (variabilitas
  detak jantung), detak istirahat, dan respirasi dianggap sama
  baiknya dengan hari ini (karena itu hasilnya BATAS ATAS, bukan
  ramalan). Perakitan memakai BOBOT, _skor_beban, dan _clamp
  resmi kesiapan.py; kebutuhan tidur & utang memakai fungsi
  resmi pelatih_tidur.py. TIDAK ada rumus yang disalin.
- Rentang pemulihan konformal besok untuk HRV & Body Battery
  (baterai tubuh Garmin): HANYA bila hari berstatus FINAL
  (tuntas, D21) >= 60. Pusat = median 28 hari terakhir;
  setengah-lebar = kuantil konformal (konformal_radar.
  ambang_konformal, alpha 0,10) atas sisa mutlak terhadap
  median 28 hari sebelumnya. Penjaga resolusi konformal resmi
  berlaku: kalibrasi kurang -> rentang tidak diterbitkan.

Label wajib yang tampil persis di blok:
"Simulasi persamaan deterministik, bukan ramalan".

Aturan perhatian (tertulis, R-DEV-10): "pantau" bila ada sel
REALISTIS yang menembus zona risiko, dengan definisi:
(a) sel tidur wajar (7,5 atau 8,5 jam) yang ACWR EWMA besoknya
    > 1,3 (di atas zona aman komponen beban kesiapan), ATAU
(b) bahkan sel terbaik (istirahat + tidur 8,5 jam) batas atas
    kesiapannya < 34 (zona Merah).
Selain itu "tenang".

Gerbang jujur R-DEV-05: riwayat TRIMP < 14 hari atau skor
kesiapan hari ini tidak aktif -> objek persis
{"status": "kalibrasi_data", "terkumpul": X,
 "syaratMinimum": Y, "data": null}.
"""
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402
import beban_trimp  # noqa: E402
import kesiapan  # noqa: E402
import konformal_radar  # noqa: E402
import pelatih_tidur  # noqa: E402

MODULE_ID = "FP-04-simulator-skenario"
FORMULA_VERSION = "simulator-v1"
SNAPSHOT_KEY = "simulatorKeputusan"
SYARAT_MINIMUM = 14  # hari riwayat TRIMP (syarat ACWR EWMA resmi)
LABEL_WAJIB = "Simulasi persamaan deterministik, bukan ramalan"
SKENARIO_TIDUR_JAM = (6.0, 7.5, 8.5)
SYARAT_KONFORMAL_HARI_FINAL = 60
ALPHA_KONFORMAL = 0.10


def persentil(nilai_urut, q):
    """Persentil interpolasi linear atas daftar yang SUDAH
    terurut naik; q dalam 0..100. None bila daftar kosong."""
    if not nilai_urut:
        return None
    if len(nilai_urut) == 1:
        return float(nilai_urut[0])
    pos = (len(nilai_urut) - 1) * (q / 100.0)
    bawah = int(pos)
    atas = min(bawah + 1, len(nilai_urut) - 1)
    frac = pos - bawah
    return float(nilai_urut[bawah]) * (1 - frac) \
        + float(nilai_urut[atas]) * frac


def rentang_konformal_pemulihan(seri, target_iso, jumlah_final,
                                cap_atas=None):
    """Rentang konformal satu metrik pemulihan untuk besok.

    seri: {tanggal_iso: nilai}. Mengembalikan dict
    {aktif, pusat, bawah, atas, nKalibrasi, alasan} — aktif
    False (rentang None) bila hari FINAL < 60 atau penjaga
    resolusi konformal resmi tidak terpenuhi."""
    dasar = {"aktif": False, "pusat": None, "bawah": None,
             "atas": None, "nKalibrasi": 0, "alasan": None}
    if jumlah_final is None or jumlah_final < SYARAT_KONFORMAL_HARI_FINAL:
        dasar["alasan"] = (
            f"hari FINAL {jumlah_final} < syarat "
            f"{SYARAT_KONFORMAL_HARI_FINAL} — rentang konformal "
            "belum diterbitkan")
        return dasar
    tanggal = sorted(d for d in seri if d <= target_iso)
    sisa = []
    for i, d in enumerate(tanggal):
        sebelum = [seri[t] for t in tanggal[max(0, i - 28):i]]
        if len(sebelum) < 14:
            continue
        sisa.append(abs(float(seri[d])
                        - statistics.median(sebelum)))
    amb = konformal_radar.ambang_konformal(sisa, ALPHA_KONFORMAL)
    if not amb["aktif"]:
        dasar["nKalibrasi"] = amb["nKalibrasi"]
        dasar["alasan"] = amb["alasan"]
        return dasar
    jendela = [float(seri[t]) for t in tanggal[-28:]]
    pusat = statistics.median(jendela)
    setengah = float(amb["ambang"])
    atas = pusat + setengah
    if cap_atas is not None:
        atas = min(atas, float(cap_atas))
    return {"aktif": True, "pusat": round(pusat, 1),
            "bawah": round(max(0.0, pusat - setengah), 1),
            "atas": round(atas, 1),
            "nKalibrasi": amb["nKalibrasi"], "alasan": None}


def _pastikan_seri(conn):
    """Tempelkan series.db (WP-6) bila koneksi belum memuat
    tabel seri — pola yang sama dengan FP-02. beban_trimp
    membaca activity_series dari pendamping itu."""
    try:
        conn.execute("SELECT 1 FROM activity_series LIMIT 1")
        return True
    except Exception:
        pass
    try:
        import series_store
        return bool(series_store.attach_series(conn))
    except Exception:
        return False


def _batas_kesiapan_besok(blok_ini, skor_tidur, skor_beban,
                          aktual_tidur, cfg):
    """Rakit batas atas skor kesiapan besok dari komponen resmi.

    blok_ini: blok kesiapan.compute_block hari ini (status
    aktif). Komponen HRV/RHR/respirasi diambil dari blok itu
    (dianggap sama baiknya besok -> batas atas); tidur & beban
    dari skenario. Bobot & batas maks 33 memakai kesiapan.py."""
    komp = blok_ini["komponen"]
    bobot = dict(kesiapan.BOBOT)
    if "respirasi" not in komp:
        bobot["hrv"] += bobot.pop("respirasi")
    bagian = {}
    for k in ("hrv", "rhr", "respirasi"):
        if k in komp and k in bobot:
            bagian[k] = komp[k]["skor"]
    bagian["tidur"] = skor_tidur
    bagian["beban"] = skor_beban
    skor = sum(bobot[k] * bagian[k] for k in bagian if k in bobot)
    skor = kesiapan._clamp(skor)
    dasar_jam = float(cfg["pribadi"]["kebutuhanTidurJam"])
    z_hrv = None
    if "hrv" in komp:
        z_hrv = komp["hrv"].get("zMentah", komp["hrv"].get("z"))
    if aktual_tidur < 0.5 * dasar_jam:
        skor = min(skor, 33.0)
    elif z_hrv is not None and kesiapan._jepit_z(z_hrv) < -2:
        skor = min(skor, 33.0)
    return int(round(skor))


class PluginSimulator(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "hariRiwayatTrimpMinimum": SYARAT_MINIMUM,
        "sumber": "beban_trimp.daily_trimp + kesiapan hari ini"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["labelWajib", "matriks", "rentangKonformal"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Simulator: matriks beban x tidur "
                         "deterministik untuk keputusan besok.")
    chat_keywords = ["simulasi", "skenario", "simulator",
                     "kalau latihan", "besok", "keputusan beban"]
    hermetic_tests = ["H36", "H37", "H38", "H39", "H40", "H41",
                      "H42", "H43"]

    def compute(self, conn=None, cfg=None, target_iso=None,
                seri_trimp=None, blok_kesiapan=None,
                jumlah_hari_final=None, seri_hrv=None,
                seri_bb=None, **kw):
        """Hitung blok simulatorKeputusan.

        Mode fixture: seri_trimp {tanggal: trimp}, blok_kesiapan
        (blok kesiapan resmi hari target), jumlah_hari_final,
        seri_hrv/seri_bb dapat disuntikkan; tanpa suntikan semua
        dibaca dari conn (history.db) lewat modul resmi."""
        cfg = cfg or {}
        if seri_trimp is None:
            if conn is None:
                return {"status": "kalibrasi_data", "terkumpul": 0,
                        "syaratMinimum": SYARAT_MINIMUM, "data": None}
            _pastikan_seri(conn)
            seri_trimp = beban_trimp.daily_trimp(conn, cfg)
        tanggal = sorted(seri_trimp)
        if not tanggal:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        target = target_iso or tanggal[-1]
        n_hari = len([d for d in tanggal if d <= target])
        if n_hari < SYARAT_MINIMUM:
            return {"status": "kalibrasi_data",
                    "terkumpul": n_hari,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        if blok_kesiapan is None:
            if conn is None:
                return {"status": "kalibrasi_data", "terkumpul": 0,
                        "syaratMinimum": 4, "data": None}
            blok_kesiapan = kesiapan.compute_block(conn, cfg, target)
        if blok_kesiapan.get("status") != "aktif":
            inti = ("hrv", "rhr", "tidur", "beban")
            ada = len([k for k in inti
                       if k in blok_kesiapan.get("komponen", {})])
            return {"status": "kalibrasi_data", "terkumpul": ada,
                    "syaratMinimum": 4, "data": None}
        besok = (date.fromisoformat(target)
                 + timedelta(days=1)).isoformat()
        nilai_trimp = sorted(float(seri_trimp[d])
                             for d in tanggal if d <= target)
        p25 = persentil(nilai_trimp, 25)
        p80 = persentil(nilai_trimp, 80)
        pilihan = [("istirahat", "Istirahat penuh", 0.0),
                   ("ringan", "Beban ringan", round(p25, 1)),
                   ("berat", "Beban berat", round(p80, 1))]
        # Kebutuhan & utang resmi per pilihan beban (kebutuhan
        # malam ini bergantung beban hari ini lewat seri skenario).
        matriks = []
        for kunci_b, label_b, trimp_p in pilihan:
            seri_p = {d: float(seri_trimp[d]) for d in tanggal}
            seri_p[target] = float(trimp_p)
            seri_p[besok] = 0.0
            atl7 = beban_trimp.ewma_seri(seri_p, 7)
            ctl42 = beban_trimp.ewma_seri(seri_p, 42)
            tsb = None
            if besok in atl7 and besok in ctl42:
                tsb = round(ctl42[besok] - atl7[besok], 1)
            acwr = beban_trimp.acwr_ewma(seri_p, besok)["rasio"]
            skor_beban = kesiapan._skor_beban(acwr)
            if conn is not None:
                keb = pelatih_tidur.kebutuhan_malam(
                    conn, cfg, target, target, seri_p)
                kebutuhan = keb["totalJam"]
                utang = pelatih_tidur.utang_7_hari(
                    conn, cfg, target, seri_p)["jam"]
            else:
                kebutuhan = float(
                    cfg["pribadi"]["kebutuhanTidurJam"])
                utang = 0.0
            for tidur_jam in SKENARIO_TIDUR_JAM:
                penalti = min(20.0, 2.0 * utang)
                skor_tidur = kesiapan._clamp(
                    100.0 * min(1.0, tidur_jam / kebutuhan)
                    - penalti)
                batas = _batas_kesiapan_besok(
                    blok_kesiapan, round(skor_tidur, 1),
                    round(skor_beban, 1) if skor_beban is not None
                    else 0.0, tidur_jam, cfg)
                matriks.append({
                    "beban": kunci_b, "bebanLabel": label_b,
                    "trimpHariIni": float(trimp_p),
                    "tidurMalamIniJam": tidur_jam,
                    "tsbBesok": tsb,
                    "acwrEwmaBesok": acwr,
                    "batasKesiapanBesok": batas,
                    "zonaKesiapanBesok": (
                        "Hijau" if batas >= 67 else
                        "Kuning" if batas >= 34 else "Merah")})
        # Rentang konformal pemulihan (aktif bila FINAL >= 60).
        if jumlah_hari_final is None and conn is not None:
            try:
                jumlah_hari_final = conn.execute(
                    "SELECT COUNT(*) FROM date_finality"
                    " WHERE status = 'FINAL'").fetchone()[0]
            except Exception:
                jumlah_hari_final = 0
        if seri_hrv is None and conn is not None:
            seri_hrv = {r[0]: float(r[1]) for r in conn.execute(
                "SELECT date, hrv_last_night FROM daily"
                " WHERE hrv_last_night IS NOT NULL")}
        if seri_bb is None and conn is not None:
            seri_bb = {r[0]: float(r[1]) for r in conn.execute(
                "SELECT date, bb_max FROM daily"
                " WHERE bb_max IS NOT NULL")}
        rk = {
            "syaratHariFinal": SYARAT_KONFORMAL_HARI_FINAL,
            "jumlahHariFinal": jumlah_hari_final,
            "hrv": rentang_konformal_pemulihan(
                seri_hrv or {}, target, jumlah_hari_final),
            "bodyBattery": rentang_konformal_pemulihan(
                seri_bb or {}, target, jumlah_hari_final,
                cap_atas=100.0)}
        rk["aktif"] = bool(rk["hrv"]["aktif"]
                           and rk["bodyBattery"]["aktif"])
        # Aturan perhatian tertulis (lihat docstring modul).
        risiko_acwr = any(
            s["tidurMalamIniJam"] >= 7.5
            and s["acwrEwmaBesok"] is not None
            and s["acwrEwmaBesok"] > 1.3 for s in matriks)
        sel_terbaik = next(
            s for s in matriks if s["beban"] == "istirahat"
            and s["tidurMalamIniJam"] == 8.5)
        risiko_batas = sel_terbaik["batasKesiapanBesok"] < 34
        pantau = risiko_acwr or risiko_batas
        self.attention_level = "pantau" if pantau else "tenang"
        digest = (
            f"Simulator: beban berat hari ini + tidur 7,5 jam -> "
            f"batas kesiapan besok "
            f"{next(s['batasKesiapanBesok'] for s in matriks if s['beban'] == 'berat' and s['tidurMalamIniJam'] == 7.5)}"
            f"; {LABEL_WAJIB}.")
        self.chat_digest_1line = digest
        data = {
            "labelWajib": LABEL_WAJIB,
            "tanggalTarget": target, "tanggalBesok": besok,
            "pilihanBeban": [
                {"kunci": k, "label": l, "trimp": float(v),
                 "dasar": ("TRIMP 0" if k == "istirahat" else
                           "persentil ke-25 TRIMP harian pribadi"
                           if k == "ringan" else
                           "persentil ke-80 TRIMP harian pribadi")}
                for k, l, v in pilihan],
            "skenarioTidurJam": list(SKENARIO_TIDUR_JAM),
            "matriks": matriks,
            "rentangKonformal": rk,
            "aturanPerhatian": (
                "pantau bila sel tidur wajar (7,5/8,5 jam) "
                "ber-ACWR EWMA besok > 1,3, atau sel terbaik "
                "(istirahat + 8,5 jam) berbatas kesiapan < 34; "
                "selain itu tenang"),
            "metode": (
                "Seri TRIMP resmi diperpanjang (hari ini = pilihan"
                ", besok = 0); TSB = CTL EWMA 42 - ATL EWMA 7 dan"
                " ACWR = ATL EWMA 7 / CTL EWMA 28 dari "
                "beban_trimp; batas kesiapan dirakit dengan BOBOT"
                " kesiapan resmi, komponen tidur dari kebutuhan &"
                " utang pelatih_tidur resmi pada skenario, "
                "komponen HRV/detak istirahat/respirasi dianggap"
                " sama baiknya dengan hari ini (batas atas)."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginSimulator()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)
