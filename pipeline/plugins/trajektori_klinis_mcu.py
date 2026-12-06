#!/usr/bin/env python3
"""FP-07 — trajektori klinis MCU (pemeriksaan kesehatan berkala).

Pemilik: Computation (utama). Keputusan: D179-G (WP-9).
Kunci snapshot: trajektoriKlinisMcu. MCU = Medical Check-Up
(pemeriksaan kesehatan berkala di laboratorium/klinik).

Gagasan awam: setiap hasil pemeriksaan (lab) yang tercatat
tervalidasi di tabel `health_records` dibekukan bersama
ringkasan kebiasaan dari jam (wearable) pada 30 dan 90 hari
SEBELUM tanggal pemeriksaan itu. Dengan begitu, saat
pemeriksaan berikutnya datang, perubahan angka lab dapat
dibaca berdampingan dengan perubahan kebiasaan yang
mendahuluinya — tanpa mengarang sebab-akibat.

Ringkasan wearable per jendela (semua dihitung kode):
- median_rhr   : nilai tengah detak jantung istirahat harian
- median_hrv   : nilai tengah HRV (variabilitas detak jantung)
                 malam
- median_sri   : SRI (Sleep Regularity Index, indeks
                 keteraturan tidur) jendela itu — dihitung
                 dengan fungsi FP-01 (plugins.sirkadian_sri:
                 buat_kisi_tidur + hitung_sri), TIDAK disalin
                 rumusnya ke sini
- rata2_jam_tidur      : rata-rata durasi tidur per malam (jam)
- rata2_trimp_mingguan : rata-rata beban latihan TRIMP
                 (Training Impulse, ukuran beban Banister)
                 per minggu di dalam jendela
- ctl_akhir    : CTL (Chronic Training Load, beban kronis —
                 EWMA/rata-rata bergerak eksponensial 42 hari
                 resmi beban_trimp) pada hari terakhir jendela

Keadaan jujur berjenjang (R-DEV-05, gerbang kecukupan data):
- 0 tanggal pemeriksaan -> objek persis
  {"status": "kalibrasi_data", "terkumpul": 0,
   "syaratMinimum": 2, "data": null}
- 1 tanggal pemeriksaan -> patokan dasar klinis (baseline):
  daftar biomarker pemeriksaan itu + kedua jendela wearable.
- >= 2 tanggal pemeriksaan -> baseline untuk semua
  pemeriksaan + tabel delta longitudinal: untuk setiap
  parameter angka yang muncul pada pemeriksaan PERTAMA dan
  TERAKHIR, delta biomarker (Δ = selisih nilai) berdampingan
  delta kebiasaan wearable jendela 90 hari keduanya. Tabel
  yang sama dirender report_engine.py ke PDF klinis
  (Ringkasan Dokter) — lihat bangun_klinis.

Satu "pemeriksaan" = satu TANGGAL health_records (beberapa
baris parameter pada tanggal yang sama adalah satu kunjungan
MCU). Parameter bernilai teks saja (tanpa nilai_angka) tampil
di baseline tetapi tidak ikut delta angka.
"""
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402
import beban_trimp  # noqa: E402
from plugins import sirkadian_sri as _fp01  # noqa: E402

MODULE_ID = "FP-07-trajektori-klinis-mcu"
FORMULA_VERSION = "mcu-v1"
SNAPSHOT_KEY = "trajektoriKlinisMcu"
SYARAT_MINIMUM = 2  # pemeriksaan (tanggal lab) untuk delta
JENDELA_HARI = (30, 90)


def _median(vals):
    v = [float(x) for x in vals if x is not None]
    return round(statistics.median(v), 2) if v else None


def _rata2(vals, desimal=2):
    v = [float(x) for x in vals if x is not None]
    return round(sum(v) / len(v), desimal) if v else None


def _ringkasan_jendela(tanggal_lab, hari_jendela, seri_harian,
                       jendela_tidur, tidur_siang, seri_trimp):
    """Ringkasan wearable untuk jendela [lab-N, lab-1].

    seri_harian: {tanggal_iso: {"resting_hr":…, "hrv":…,
    "sleep_seconds":…}}; jendela_tidur: {tanggal_iso:
    (mulai_dt, selesai_dt)} untuk kisi FP-01; seri_trimp:
    {tanggal_iso: trimp}."""
    akhir = tanggal_lab - timedelta(days=1)
    awal = tanggal_lab - timedelta(days=hari_jendela)
    tanggal = [awal + timedelta(days=i)
               for i in range(hari_jendela)]
    kunci = [t.isoformat() for t in tanggal]
    baris = [seri_harian[k] for k in kunci if k in seri_harian]
    # SRI jendela: kisi FP-01 atas tanggal berjendela tidur di
    # dalam jendela ini, pasangan hari berurutan di dalamnya.
    kisi = {}
    for t in tanggal:
        if t.isoformat() in jendela_tidur:
            interval = list(jendela_tidur.values()) \
                + list(tidur_siang or [])
            kisi[t] = _fp01.buat_kisi_tidur(t, interval)
    sri, _pasangan = _fp01.hitung_sri(kisi, tanggal)
    trimp_jendela = [float(seri_trimp[k]) for k in kunci
                     if k in seri_trimp]
    ctl = None
    if seri_trimp:
        ewma42 = beban_trimp.ewma_seri(
            {k: float(v) for k, v in seri_trimp.items()}, 42)
        v = ewma42.get(akhir.isoformat())
        ctl = round(v, 2) if v is not None else None
    return {
        "hariJendela": hari_jendela,
        "dariTanggal": awal.isoformat(),
        "sampaiTanggal": akhir.isoformat(),
        "jumlahHariData": len(baris),
        "medianRhr": _median([b.get("resting_hr")
                              for b in baris]),
        "medianHrv": _median([b.get("hrv") for b in baris]),
        "medianSri": sri,
        "rata2JamTidur": _rata2(
            [(b.get("sleep_seconds") or 0) / 3600.0
             if b.get("sleep_seconds") is not None else None
             for b in baris]),
        "rata2TrimpMingguan": (
            round(sum(trimp_jendela) / (hari_jendela / 7.0), 2)
            if trimp_jendela else None),
        "ctlAkhir": ctl,
    }


def _delta(a, b, desimal=2):
    if a is None or b is None:
        return None
    return round(float(b) - float(a), desimal)


_KUNCI_JENDELA = ("medianRhr", "medianHrv", "medianSri",
                  "rata2JamTidur", "rata2TrimpMingguan",
                  "ctlAkhir")


class PluginTrajektoriMcu(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "pemeriksaanMcuMinimum": SYARAT_MINIMUM,
        "sumber": "health_records tervalidasi + daily + "
                  "beban_trimp + FP-01 sirkadian_sri"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["jumlahPemeriksaan", "pemeriksaan",
                      "deltaLongitudinal"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Trajektori klinis MCU: hasil "
                         "pemeriksaan dibaca bersama kebiasaan "
                         "wearable 30/90 hari sebelumnya.")
    chat_keywords = ["mcu", "lab", "darah", "kolesterol",
                     "pemeriksaan", "hba1c", "ldl", "asam urat",
                     "trigliserida", "tekanan darah", "klinis"]
    hermetic_tests = ["H60", "H61", "H62", "H63", "H64", "H65",
                      "H66", "H67"]

    # ---------- pembaca data hidup ----------
    def _baca_dari_db(self, conn, cfg):
        import health_records as _hr
        try:
            records = _hr.daftar(conn, maks=100000)
        except Exception:
            records = []
        seri_harian = {}
        try:
            for r in conn.execute(
                    "SELECT date, resting_hr, hrv_last_night,"
                    " sleep_seconds FROM daily ORDER BY date"):
                seri_harian[str(r[0])] = {
                    "resting_hr": r[1], "hrv": r[2],
                    "sleep_seconds": r[3]}
        except Exception:
            seri_harian = {}
        jendela_tidur, tidur_siang = \
            _fp01._baca_jendela_dari_db(conn)
        seri_trimp = {}
        try:
            try:
                conn.execute(
                    "SELECT 1 FROM activity_series LIMIT 1")
            except Exception:
                try:
                    import series_store
                    series_store.attach_series(conn)
                except Exception:
                    pass
            seri_trimp = beban_trimp.daily_trimp(conn, cfg or {})
        except Exception:
            seri_trimp = {}
        return records, seri_harian, jendela_tidur, tidur_siang, \
            seri_trimp

    def compute(self, conn=None, cfg=None, target_iso=None,
                records=None, seri_harian=None, jendela_tidur=None,
                tidur_siang=None, seri_trimp=None, **kw):
        """Hitung blok trajektoriKlinisMcu.

        Mode fixture: records (list dict ala health_records:
        tanggal/parameter/nilai_angka/nilai_teks/satuan/flag/
        rujukan_min/rujukan_maks), seri_harian, jendela_tidur
        {tanggal: (mulai_iso, selesai_iso)}, seri_trimp dapat
        disuntikkan; tanpa suntikan semua dibaca dari conn."""
        if records is None:
            if conn is None:
                return {"status": "kalibrasi_data", "terkumpul": 0,
                        "syaratMinimum": SYARAT_MINIMUM,
                        "data": None}
            (records, seri_harian, jendela_tidur, tidur_siang,
             seri_trimp) = self._baca_dari_db(conn, cfg)
        seri_harian = seri_harian or {}
        seri_trimp = seri_trimp or {}
        jendela = {}
        for tgl, (m, s) in (jendela_tidur or {}).items():
            md = _fp01._parse_dt(m) if isinstance(m, str) else m
            sd = _fp01._parse_dt(s) if isinstance(s, str) else s
            if md is not None and sd is not None and sd > md:
                jendela[str(tgl)] = (md, sd)
        siang = []
        for m, s in (tidur_siang or []):
            md = _fp01._parse_dt(m) if isinstance(m, str) else m
            sd = _fp01._parse_dt(s) if isinstance(s, str) else s
            if md is not None and sd is not None and sd > md:
                siang.append((md, sd))
        # Kelompokkan per tanggal pemeriksaan (satu kunjungan).
        per_tanggal = {}
        for r in records or []:
            per_tanggal.setdefault(str(r.get("tanggal")), []) \
                .append(r)
        tanggal_pemeriksaan = sorted(per_tanggal)
        terkumpul = len(tanggal_pemeriksaan)
        if terkumpul == 0:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        pemeriksaan = []
        for tgl in tanggal_pemeriksaan:
            t_obj = date.fromisoformat(tgl)
            biomarker = [{
                "parameter": r.get("parameter"),
                "kategori": r.get("kategori"),
                "nilaiAngka": r.get("nilai_angka"),
                "nilaiTeks": r.get("nilai_teks"),
                "satuan": r.get("satuan"),
                "flag": r.get("flag"),
                "rujukanMin": r.get("rujukan_min"),
                "rujukanMaks": r.get("rujukan_maks"),
            } for r in per_tanggal[tgl]]
            pemeriksaan.append({
                "tanggal": tgl,
                "biomarker": biomarker,
                "wearable30Hari": _ringkasan_jendela(
                    t_obj, 30, seri_harian, jendela, siang,
                    seri_trimp),
                "wearable90Hari": _ringkasan_jendela(
                    t_obj, 90, seri_harian, jendela, siang,
                    seri_trimp),
            })
        delta_long = []
        if terkumpul >= 2:
            pertama, terakhir = pemeriksaan[0], pemeriksaan[-1]
            peta_akhir = {b["parameter"]: b
                          for b in terakhir["biomarker"]}
            for b0 in pertama["biomarker"]:
                b1 = peta_akhir.get(b0["parameter"])
                if b1 is None or b0["nilaiAngka"] is None \
                        or b1["nilaiAngka"] is None:
                    continue
                w0 = pertama["wearable90Hari"]
                w1 = terakhir["wearable90Hari"]
                delta_long.append({
                    "parameter": b0["parameter"],
                    "satuan": b1["satuan"] or b0["satuan"],
                    "dariTanggal": pertama["tanggal"],
                    "keTanggal": terakhir["tanggal"],
                    "nilaiDari": b0["nilaiAngka"],
                    "nilaiKe": b1["nilaiAngka"],
                    "deltaBiomarker": _delta(
                        b0["nilaiAngka"], b1["nilaiAngka"]),
                    "jendelaWearableHari": 90,
                    "deltaWearable": {
                        k: _delta(w0.get(k), w1.get(k))
                        for k in _KUNCI_JENDELA},
                })
        terakhir_blok = pemeriksaan[-1]
        flag_akhir = [b["flag"] for b in terakhir_blok["biomarker"]
                      if b.get("flag") not in (None, "normal")]
        self.attention_level = "pantau" if flag_akhir else "tenang"
        if terkumpul >= 2:
            digest = (
                f"Trajektori klinis MCU: {terkumpul} pemeriksaan "
                f"tercatat ({pemeriksaan[0]['tanggal']} s.d. "
                f"{terakhir_blok['tanggal']}); "
                f"{len(delta_long)} parameter punya delta "
                "longitudinal vs kebiasaan wearable 90 hari.")
        else:
            digest = (
                f"Trajektori klinis MCU: 1 pemeriksaan tercatat "
                f"({terakhir_blok['tanggal']}) sebagai patokan "
                "dasar klinis; delta longitudinal menunggu "
                "pemeriksaan ke-2.")
        self.chat_digest_1line = digest
        data = {
            "jumlahPemeriksaan": terkumpul,
            "syaratDeltaPemeriksaan": SYARAT_MINIMUM,
            "pemeriksaan": pemeriksaan,
            "deltaLongitudinal": delta_long,
            "metode": (
                "Satu pemeriksaan = satu tanggal health_records. "
                "Jendela wearable = 30/90 hari kalender SEBELUM "
                "tanggal lab (tanggal lab sendiri tidak ikut). "
                "SRI jendela dihitung fungsi FP-01; CTL = EWMA "
                "42 hari beban_trimp pada hari terakhir jendela; "
                "delta = nilai pemeriksaan terakhir - pertama "
                "untuk parameter angka yang sama."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginTrajektoriMcu()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)
