#!/usr/bin/env python3
"""FP-03 — efisiensi termal & kualitas udara (panas/polusi).

Pemilik: Data Ingestion (konteks cuaca), Computation (rumus).
Keputusan: D177-G (WP-7). Kunci snapshot: efisiensiTermalAqi.

Sesi luar ruang = olahraga aerobik di udara terbuka menurut
jenis Garmin: lari, lari lintas alam, bersepeda, jalan, hiking
(renang & tenis tidak masuk: renang bukan aerobik darat untuk
rumus ini dan tenis dihitung FP-02 sebagai olahraga intermiten).

Cuaca per jam mulai sesi diambil lewat cuaca_konteks.py
(WP-7): cache SQLite lokal cuaca_cache.db -> tarik arsip
Open-Meteo (cuaca + kualitas udara) -> dataset lokal lama.
Aturan keluar R-DEV-11 ditegakkan di cuaca_konteks: hanya
koordinat dibulatkan 2 desimal + tanggal/jam; kegagalan
jaringan gagal-lunak (sesi itu tidak tercakup, bukan galat).

Hitungan:
- Heat Index (indeks panas Steadman/Rothfusz): dari suhu &
  kelembapan relatif jam sesi, dalam derajat Celsius.
- EF (Efficiency Factor, faktor efisiensi) = kecepatan
  rata-rata (m/detik) dibagi detak jantung rata-rata (bpm).
- Koreksi cuaca atas EF:
  * sampel koreksi (sesi aerobik tercakup cuaca berkecepatan
    rata-rata >= 1,0 m/detik) < 8 -> KURVA REFERENSI berstatus
    "kalibrasi_personal": penalti 1% EF per derajat Heat Index
    di atas 27 C, ditambah 3% bila PM2.5 > 35,4 ug/m3.
  * sampel >= 8 -> REGRESI ROBUST THEIL-SEN PERSONAL: (1)
    kemiringan EF terhadap waktu = tren kebugaran; (2) EF yang
    sudah dilepas tren waktunya diregresikan terhadap Heat
    Index = penalti panas per derajat; (3) penalti polusi =
    selisih median sisa EF kelompok PM2.5 > 35,4 vs <= 35,4
    (hanya bila kedua kelompok >= 3 sesi, selain itu 0 dan
    dicatat belum terbukti).

Aturan perhatian (tertulis, bagian implementasi D177-G):
penalti relatif sesi terakhir = (EF terkoreksi - EF mentah) /
EF terkoreksi. "tinggi" bila penalti relatif > 15% atau Heat
Index >= 41 C; "pantau" bila penalti relatif >= 5% atau Heat
Index >= 35 C atau PM2.5 > 35,4 ug/m3; selain itu "tenang".

Gerbang jujur R-DEV-05: tidak ada sesi luar ruang tercakup
cuaca sama sekali -> objek persis {"status": "kalibrasi_data",
"terkumpul": 0, "syaratMinimum": 1, "data": null}.
"""
import math
import statistics
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402

MODULE_ID = "FP-03-termal-aqi"
FORMULA_VERSION = "termal-aqi-v1"
SNAPSHOT_KEY = "efisiensiTermalAqi"
SYARAT_MINIMUM = 1
SYARAT_KOREKSI_PERSONAL = 8
JENIS_LUAR_RUANG = {"running", "street_running", "trail_running",
                    "cycling", "walking", "hiking",
                    "mountain_biking", "road_biking"}
KECEPATAN_MIN_SAMPEL = 1.0
AMBANG_PM25 = 35.4
HI_REFERENSI_C = 27.0
# Ambang perhatian (implementasi D177-G, dicatat di CHANGELOG).
PANTAU_PENALTI_RELATIF = 0.05
TINGGI_PENALTI_RELATIF = 0.15
PANTAU_HI_C = 35.0
TINGGI_HI_C = 41.0


def heat_index_c(suhu_c, kelembapan_persen):
    """Heat Index Steadman/Rothfusz dalam Celsius. None bila
    masukan tidak lengkap. Di bawah 80 F dipakai pendekatan
    sederhana Steadman; di atasnya regresi Rothfusz (rumus
    standar NOAA) dalam Fahrenheit lalu dikembalikan."""
    if suhu_c is None or kelembapan_persen is None:
        return None
    t_f = float(suhu_c) * 9.0 / 5.0 + 32.0
    r = float(kelembapan_persen)
    if t_f < 80.0:
        hi_f = 0.5 * (t_f + 61.0 + (t_f - 68.0) * 1.2 + r * 0.094)
        hi_f = (hi_f + t_f) / 2.0
        return round((hi_f - 32.0) * 5.0 / 9.0, 1)
    hi_f = (-42.379 + 2.04901523 * t_f + 10.14333127 * r
            - 0.22475541 * t_f * r - 0.00683783 * t_f ** 2
            - 0.05481717 * r ** 2 + 0.00122874 * t_f ** 2 * r
            + 0.00085282 * t_f * r ** 2
            - 0.00000199 * t_f ** 2 * r ** 2)
    if r < 13 and 80 <= t_f <= 112:
        hi_f -= ((13 - r) / 4.0) * math.sqrt(
            (17 - abs(t_f - 95.0)) / 17.0)
    elif r > 85 and 80 <= t_f <= 87:
        hi_f += ((r - 85) / 10.0) * ((87 - t_f) / 5.0)
    return round((hi_f - 32.0) * 5.0 / 9.0, 1)


def efisiensi_faktor(kecepatan_mps, hr_rata):
    """EF = kecepatan / detak rata-rata; None bila tak sah."""
    if not kecepatan_mps or not hr_rata:
        return None
    return round(float(kecepatan_mps) / float(hr_rata), 6)


def theil_sen(xs, ys):
    """Regresi robust Theil-Sen: (kemiringan, titik potong) =
    median kemiringan semua pasangan titik; potong = median
    (y - slope*x). (None, None) bila titik berbeda-x < 2."""
    pts = [(float(x), float(y)) for x, y in zip(xs, ys)
           if x is not None and y is not None]
    lereng = []
    for i in range(len(pts)):
        for j in range(i + 1, len(pts)):
            dx = pts[j][0] - pts[i][0]
            if dx != 0:
                lereng.append((pts[j][1] - pts[i][1]) / dx)
    if not lereng:
        return None, None
    slope = statistics.median(lereng)
    intersep = statistics.median([y - slope * x for x, y in pts])
    return slope, intersep


def penalti_referensi(heat_index, pm25):
    """Kurva koreksi referensi (status kalibrasi_personal):
    fraksi penalti EF — 1% per derajat HI di atas 27 C +
    3% bila PM2.5 di atas ambang 35,4."""
    fraksi = 0.0
    if heat_index is not None and heat_index > HI_REFERENSI_C:
        fraksi += 0.01 * (heat_index - HI_REFERENSI_C)
    if pm25 is not None and pm25 > AMBANG_PM25:
        fraksi += 0.03
    return fraksi


def _penyedia_bawaan(jam_iso):
    import cuaca_konteks
    return cuaca_konteks.cuaca_pada_jam(jam_iso)


class PluginTermalAqi(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "sesiLuarRuangTercakupCuacaMinimum": SYARAT_MINIMUM,
        "sesiSampelKoreksiPersonal": SYARAT_KOREKSI_PERSONAL,
        "sumber": "activities luar ruang + cuaca_konteks "
                  "(cache SQLite / Open-Meteo)"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["statusKoreksi", "sesiTerakhir",
                      "jumlahSesiTercakupCuaca"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Termal & udara: pengaruh panas dan "
                         "polusi terhadap efisiensi sesi luar "
                         "ruang dihitung dari cuaca jam sesi.")
    chat_keywords = ["panas", "lembap", "polusi", "aqi", "pm2.5",
                     "cuaca", "heat index", "indeks panas",
                     "efisiensi", "udara"]
    hermetic_tests = ["H28", "H29", "H30", "H31", "H32", "H33",
                      "H34", "H35"]

    def compute(self, conn=None, cfg=None, target_iso=None,
                penyedia_cuaca=None, **kw):
        if conn is None:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        penyedia = penyedia_cuaca or _penyedia_bawaan
        try:
            rows = conn.execute(
                "SELECT id, name, type, start_local,"
                " duration_seconds, distance_meters, avg_hr,"
                " avg_speed_mps FROM activities WHERE"
                " COALESCE(deleted_in_garmin, 0) = 0 ORDER BY"
                " start_local").fetchall()
        except Exception:
            rows = []
        sesi = []
        for aid, nama, tipe, mulai_raw, durasi, jarak, avg_hr, \
                avg_speed in rows:
            if str(tipe) not in JENIS_LUAR_RUANG or not mulai_raw:
                continue
            try:
                mulai = datetime.fromisoformat(
                    str(mulai_raw).replace(" ", "T"))
            except ValueError:
                continue
            jam_iso = mulai.strftime("%Y-%m-%dT%H:00")
            try:
                cuaca = penyedia(jam_iso)
            except Exception:
                cuaca = None  # gagal-lunak R-DEV-11
            ef = efisiensi_faktor(avg_speed, avg_hr)
            entri = {
                "aktivitasId": aid, "nama": nama, "jenis": tipe,
                "mulaiLokal": mulai.isoformat(),
                "tanggal": mulai.date().isoformat(),
                "kecepatanRataMps": avg_speed, "hrRata": avg_hr,
                "ef": ef, "cuaca": None, "heatIndexC": None}
            if cuaca and cuaca.get("suhuC") is not None:
                entri["cuaca"] = {
                    "suhuC": cuaca.get("suhuC"),
                    "kelembapanPersen": cuaca.get(
                        "kelembapanPersen"),
                    "titikEmbunC": cuaca.get("titikEmbunC"),
                    "pm25": cuaca.get("pm25"),
                    "sumber": cuaca.get("sumber")}
                entri["heatIndexC"] = heat_index_c(
                    cuaca.get("suhuC"),
                    cuaca.get("kelembapanPersen"))
            sesi.append(entri)
        tercakup = [s for s in sesi if s["cuaca"] is not None
                    and s["ef"] is not None]
        if not tercakup:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        sampel = [s for s in tercakup
                  if (s["kecepatanRataMps"] or 0)
                  >= KECEPATAN_MIN_SAMPEL]
        terakhir = tercakup[-1]
        model = None
        if len(sampel) >= SYARAT_KOREKSI_PERSONAL:
            status_koreksi = "aktif_personal"
            t0 = date.fromisoformat(sampel[0]["tanggal"])
            hari = [(date.fromisoformat(s["tanggal"]) - t0).days
                    for s in sampel]
            slope_waktu, _ = theil_sen(
                hari, [s["ef"] for s in sampel])
            slope_waktu = slope_waktu or 0.0
            lepas_tren = [s["ef"] - slope_waktu * h
                          for s, h in zip(sampel, hari)]
            slope_panas, _ = theil_sen(
                [s["heatIndexC"] for s in sampel], lepas_tren)
            sisa = []
            for s, lt in zip(sampel, lepas_tren):
                koreksi_panas = 0.0
                if slope_panas is not None and slope_panas < 0:
                    koreksi_panas = -slope_panas * max(
                        0.0, (s["heatIndexC"] or 0) - HI_REFERENSI_C)
                sisa.append(lt + koreksi_panas)
            grup_tinggi = [v for s, v in zip(sampel, sisa)
                           if (s["cuaca"].get("pm25") or 0)
                           > AMBANG_PM25]
            grup_rendah = [v for s, v in zip(sampel, sisa)
                           if s["cuaca"].get("pm25") is not None
                           and s["cuaca"]["pm25"] <= AMBANG_PM25]
            penalti_polusi = 0.0
            polusi_terbukti = False
            if len(grup_tinggi) >= 3 and len(grup_rendah) >= 3:
                selisih = (statistics.median(grup_rendah)
                           - statistics.median(grup_tinggi))
                if selisih > 0:
                    penalti_polusi = selisih
                    polusi_terbukti = True
            penalti_panas_terakhir = 0.0
            if slope_panas is not None and slope_panas < 0:
                penalti_panas_terakhir = -slope_panas * max(
                    0.0, (terakhir["heatIndexC"] or 0)
                    - HI_REFERENSI_C)
            penalti_pm_terakhir = (
                penalti_polusi
                if (terakhir["cuaca"].get("pm25") or 0) > AMBANG_PM25
                else 0.0)
            ef_koreksi = (terakhir["ef"] + penalti_panas_terakhir
                          + penalti_pm_terakhir)
            model = {
                "jenis": "theil_sen_personal",
                "trenKebugaranEfPer30Hari": round(
                    slope_waktu * 30, 6),
                "penaltiPanasEfPerDerajat": (
                    round(-slope_panas, 6)
                    if slope_panas is not None and slope_panas < 0
                    else 0.0),
                "penaltiPolusiEf": round(penalti_polusi, 6),
                "polusiTerbukti": polusi_terbukti,
                "jumlahGrupPmTinggi": len(grup_tinggi),
                "jumlahGrupPmRendah": len(grup_rendah)}
            penalti_panas_out = penalti_panas_terakhir
            penalti_pm_out = penalti_pm_terakhir
        else:
            status_koreksi = "kalibrasi_personal"
            fraksi = penalti_referensi(terakhir["heatIndexC"],
                                       terakhir["cuaca"].get("pm25"))
            ef_koreksi = terakhir["ef"] * (1.0 + fraksi)
            penalti_panas_out = terakhir["ef"] * fraksi
            penalti_pm_out = 0.0
            model = {"jenis": "kurva_referensi",
                     "aturan": "1% EF per derajat HI di atas "
                               "27 C + 3% bila PM2.5 > 35,4",
                     "fraksiPenaltiTerakhir": round(fraksi, 4)}
        ef_koreksi = round(ef_koreksi, 6)
        penalti_relatif = (
            (ef_koreksi - terakhir["ef"]) / ef_koreksi
            if ef_koreksi > 0 else 0.0)
        hi_t = terakhir["heatIndexC"] or 0
        pm_t = terakhir["cuaca"].get("pm25")
        if (penalti_relatif > TINGGI_PENALTI_RELATIF
                or hi_t >= TINGGI_HI_C):
            self.attention_level = "tinggi"
        elif (penalti_relatif >= PANTAU_PENALTI_RELATIF
              or hi_t >= PANTAU_HI_C
              or (pm_t is not None and pm_t > AMBANG_PM25)):
            self.attention_level = "pantau"
        else:
            self.attention_level = "tenang"
        terakhir_out = dict(terakhir)
        terakhir_out["efTerkoreksiCuaca"] = ef_koreksi
        terakhir_out["penaltiPanasEf"] = round(penalti_panas_out, 6)
        terakhir_out["penaltiPolusiEf"] = round(penalti_pm_out, 6)
        terakhir_out["penaltiRelatifPersen"] = round(
            penalti_relatif * 100, 1)
        digest = (
            f"Termal & udara: sesi luar ruang terakhir "
            f"{terakhir['tanggal']} indeks panas "
            f"{terakhir['heatIndexC']} C, EF (faktor efisiensi) "
            f"{terakhir['ef']} -> terkoreksi {ef_koreksi} "
            f"(koreksi {status_koreksi}).")
        self.chat_digest_1line = digest
        data = {
            "statusKoreksi": status_koreksi,
            "jumlahSesiLuarRuang": len(sesi),
            "jumlahSesiTercakupCuaca": len(tercakup),
            "jumlahSampelKoreksi": len(sampel),
            "syaratKoreksiPersonal": SYARAT_KOREKSI_PERSONAL,
            "sesiTerakhir": terakhir_out,
            "modelKoreksi": model,
            "daftarSesiTercakup": [
                {k: s[k] for k in ("aktivitasId", "jenis",
                                   "tanggal", "ef", "heatIndexC")}
                | {"pm25": s["cuaca"].get("pm25"),
                   "suhuC": s["cuaca"].get("suhuC")}
                for s in tercakup[-10:]],
            "tanggalTarget": target_iso,
            "metode": ("EF = kecepatan rata-rata / detak "
                       "rata-rata; Heat Index Steadman/Rothfusz; "
                       "koreksi personal Theil-Sen (tren waktu = "
                       "kebugaran, kemiringan vs Heat Index = "
                       "penalti panas, selisih median kelompok "
                       "PM2.5 = penalti polusi) bila sampel >= 8, "
                       "selain itu kurva referensi."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginTermalAqi()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None, **kw):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso, **kw)
