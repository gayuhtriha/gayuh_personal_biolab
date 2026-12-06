#!/usr/bin/env python3
"""FP-01 — keteraturan sirkadian (ritme tidur-bangun harian).

Pemilik: Computation (utama), AI Engineer & Insight (makna).
Keputusan: D177-G (WP-7). Kunci snapshot: keteraturanSirkadian.

Yang dihitung dari jendela tidur tercatat (tidur utama dari
tabel daily + entri tidur_siang dari life_events):
- SRI (Sleep Regularity Index, indeks keteraturan tidur) dalam
  rentang [-100, 100] untuk jendela 14 hari dan 28 hari. Cara
  hitung: setiap tanggal tidur dibuat kisi 288 kotak 5 menit
  selama 24 jam (jangkar siang-ke-siang: 12:00 tanggal-1 sampai
  12:00 tanggal tidur, supaya tidur malam utuh di tengah kisi).
  Kotak bernilai tidur bila tengah kotaknya masuk interval
  tidur mana pun. SRI = 200 x (proporsi kotak yang keadaannya
  SAMA antara dua hari kalender berurutan) - 100, dirata-rata
  atas semua pasangan hari berurutan yang keduanya tercatat.
- Mid-Sleep Point (titik tengah tidur): jam tengah antara mulai
  dan selesai tidur utama; yang diterbitkan adalah nilai tengah
  (median) seluruh jendela 28 hari, dalam menit dari tengah
  malam dan teks jam.
- Social Jetlag (selisih jam biologis akhir pekan): selisih
  mutlak median titik tengah tidur tanggal akhir pekan (Sabtu/
  Minggu, menurut tanggal bangun) vs hari kerja, dalam menit
  (jarak melingkar 24 jam).

Gerbang jujur R-DEV-05: kurang dari 14 hari berjendela tidur
dalam 28 hari terakhir -> objek persis
{"status": "kalibrasi_data", "terkumpul": X,
 "syaratMinimum": 14, "data": null}. Tidak ada angka tebakan.
"""
import statistics
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402

MODULE_ID = "FP-01-sirkadian-sri"
FORMULA_VERSION = "sri-v1"
SNAPSHOT_KEY = "keteraturanSirkadian"
SYARAT_MINIMUM = 14
KOTAK_PER_HARI = 288  # 24 jam x 12 kotak 5 menit


def _parse_dt(teks):
    if not teks:
        return None
    try:
        return datetime.fromisoformat(str(teks))
    except ValueError:
        return None


def buat_kisi_tidur(tanggal, interval):
    """Kisi biner 288 kotak 5 menit untuk satu tanggal tidur.

    Jangkar: 12:00 tanggal-1 s.d. 12:00 tanggal (eksklusif).
    interval: daftar (mulai_dt, selesai_dt) naif/berzona campur
    diterima — perbandingan memakai stempel dinding (zona
    dibuang) karena semua data proyek berzona Asia/Jakarta."""
    jangkar = datetime(tanggal.year, tanggal.month, tanggal.day,
                       12, 0) - timedelta(days=1)
    bersih = []
    for m, s in interval or []:
        if m is None or s is None or s <= m:
            continue
        bersih.append((m.replace(tzinfo=None),
                       s.replace(tzinfo=None)))
    kisi = []
    for i in range(KOTAK_PER_HARI):
        tengah = jangkar + timedelta(minutes=5 * i + 2.5)
        kisi.append(any(m <= tengah < s for m, s in bersih))
    return tuple(kisi)


def hitung_sri(kisi_per_tanggal, tanggal_dalam_jendela):
    """SRI atas pasangan hari kalender berurutan yang keduanya
    punya kisi. Mengembalikan (sri_atau_None, jumlah_pasangan)."""
    proporsi = []
    for tgl in tanggal_dalam_jendela:
        berikut = tgl + timedelta(days=1)
        if tgl in kisi_per_tanggal and berikut in kisi_per_tanggal:
            a = kisi_per_tanggal[tgl]
            b = kisi_per_tanggal[berikut]
            sama = sum(1 for x, y in zip(a, b) if x == y)
            proporsi.append(sama / len(a))
    if not proporsi:
        return None, 0
    return round(200.0 * (sum(proporsi) / len(proporsi)) - 100.0,
                 1), len(proporsi)


def titik_tengah_menit(mulai, selesai):
    """Menit-dari-tengah-malam jam dinding titik tengah tidur."""
    tengah = mulai + (selesai - mulai) / 2
    return tengah.hour * 60 + tengah.minute + tengah.second / 60.0


def _jarak_melingkar_menit(a, b):
    d = abs(a - b) % 1440.0
    return min(d, 1440.0 - d)


def _fmt_jam(menit):
    if menit is None:
        return None
    m = int(round(menit)) % 1440
    return f"{m // 60:02d}:{m % 60:02d}"


def _baca_jendela_dari_db(conn):
    """(jendela, siang) dari history.db lewat koneksi apa pun.

    jendela: {tanggal_str: (mulai_dt, selesai_dt)} tidur utama.
    siang: daftar interval tidur siang dari life_events
    (tipe tidur_siang berjendela jam_mulai-jam_selesai)."""
    jendela = {}
    try:
        rows = conn.execute(
            "SELECT date, sleep_start_local, sleep_end_local"
            " FROM daily WHERE sleep_start_local IS NOT NULL"
            " AND sleep_end_local IS NOT NULL ORDER BY date"
        ).fetchall()
    except Exception:
        rows = []
    for r in rows:
        m, s = _parse_dt(r[1]), _parse_dt(r[2])
        if m is not None and s is not None and s > m:
            jendela[str(r[0])] = (m, s)
    siang = []
    try:
        rows = conn.execute(
            "SELECT tanggal, jam_mulai, jam_selesai FROM"
            " life_events WHERE tipe_event = 'tidur_siang'"
            " AND jam_mulai IS NOT NULL"
            " AND jam_selesai IS NOT NULL").fetchall()
    except Exception:
        rows = []
    for tgl, jm, js in rows:
        try:
            m = datetime.fromisoformat(f"{tgl}T{jm}:00")
            s = datetime.fromisoformat(f"{tgl}T{js}:00")
        except ValueError:
            continue
        if s <= m:
            s += timedelta(days=1)
        siang.append((m, s))
    return jendela, siang


class PluginSirkadian(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "hariBerjendelaTidurDalam28Hari": SYARAT_MINIMUM,
        "sumber": "daily.sleep_start/end_local + life_events "
                  "tidur_siang"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["sri14Hari", "sri28Hari",
                      "titikTengahTidurMedianMenit",
                      "socialJetlagMenit"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Sirkadian: keteraturan jam tidur "
                         "dihitung dari jendela tidur tercatat.")
    chat_keywords = ["sirkadian", "jetlag", "jam tidur",
                     "keteraturan tidur", "ritme tidur",
                     "tidur teratur", "social jetlag"]
    hermetic_tests = ["H12", "H13", "H14", "H15", "H16", "H17",
                      "H18", "H19"]

    def compute(self, conn=None, cfg=None, target_iso=None,
                jendela_tidur=None, tidur_siang=None, **kw):
        """Hitung blok keteraturanSirkadian.

        jendela_tidur (mode fixture): {tanggal_str: (mulai_iso,
        selesai_iso)}; tidur_siang: [(mulai_iso, selesai_iso)].
        Tanpa keduanya, dibaca dari conn (history.db)."""
        if jendela_tidur is not None:
            jendela = {}
            for tgl, (m, s) in jendela_tidur.items():
                md, sd = _parse_dt(m), _parse_dt(s)
                if md is not None and sd is not None and sd > md:
                    jendela[str(tgl)] = (md, sd)
            siang = [(_parse_dt(m), _parse_dt(s))
                     for m, s in (tidur_siang or [])]
            siang = [(m, s) for m, s in siang
                     if m is not None and s is not None and s > m]
        elif conn is not None:
            jendela, siang = _baca_jendela_dari_db(conn)
        else:
            jendela, siang = {}, []
        tanggal_ada = sorted(date.fromisoformat(t)
                             for t in jendela)
        if not tanggal_ada:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        target = (date.fromisoformat(target_iso) if target_iso
                  else tanggal_ada[-1])
        dalam28 = [t for t in tanggal_ada
                   if target - timedelta(days=27) <= t <= target]
        terkumpul = len(dalam28)
        if terkumpul < SYARAT_MINIMUM:
            return {"status": "kalibrasi_data",
                    "terkumpul": terkumpul,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        interval_semua = list(jendela.values()) + siang
        kisi = {t: buat_kisi_tidur(t, interval_semua)
                for t in dalam28}
        dalam14 = [t for t in dalam28
                   if t >= target - timedelta(days=13)]
        sri14, pasang14 = hitung_sri(kisi, dalam14)
        sri28, pasang28 = hitung_sri(kisi, dalam28)
        tengah = {t: titik_tengah_menit(*jendela[t.isoformat()])
                  for t in dalam28}
        median_tengah = statistics.median(tengah.values())
        akhir_pekan = [v for t, v in tengah.items()
                       if t.weekday() >= 5]
        hari_kerja = [v for t, v in tengah.items()
                      if t.weekday() < 5]
        if akhir_pekan and hari_kerja:
            med_ap = statistics.median(akhir_pekan)
            med_hk = statistics.median(hari_kerja)
            jetlag = round(_jarak_melingkar_menit(med_ap, med_hk),
                           1)
        else:
            med_ap = med_hk = jetlag = None
        pantau = ((sri14 is not None and sri14 < 70)
                  or (jetlag is not None and jetlag > 90))
        self.attention_level = "pantau" if pantau else "tenang"
        digest = (
            f"Sirkadian: SRI (indeks keteraturan tidur) 14 hari "
            f"{sri14 if sri14 is not None else '—'}, titik tengah "
            f"tidur {_fmt_jam(median_tengah)}, jetlag sosial "
            f"{jetlag if jetlag is not None else '—'} menit.")
        self.chat_digest_1line = digest
        data = {
            "sri14Hari": sri14, "sri28Hari": sri28,
            "jumlahHari14": len(dalam14),
            "jumlahPasangan14": pasang14,
            "jumlahHari28": len(dalam28),
            "jumlahPasangan28": pasang28,
            "titikTengahTidurMedianMenit": round(median_tengah, 1),
            "titikTengahTidurTeks": _fmt_jam(median_tengah),
            "titikTengahAkhirPekanMenit": (
                round(med_ap, 1) if med_ap is not None else None),
            "titikTengahHariKerjaMenit": (
                round(med_hk, 1) if med_hk is not None else None),
            "socialJetlagMenit": jetlag,
            "jumlahEntriTidurSiang": len(siang),
            "tanggalTarget": target.isoformat(),
            "metode": ("Kisi 5 menit siang-ke-siang; SRI = 200 x "
                       "proporsi kotak sama-keadaan antarhari "
                       "berurutan - 100; jetlag = selisih melingkar "
                       "median titik tengah akhir pekan vs hari "
                       "kerja (menit)."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginSirkadian()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)
