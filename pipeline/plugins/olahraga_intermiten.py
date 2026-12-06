#!/usr/bin/env python3
"""FP-02 — kecerdasan olahraga intermiten (raket/permainan/malam).

Pemilik: Computation (utama), Data Ingestion (seri).
Keputusan: D177-G (WP-7). Kunci snapshot: kecerdasanIntermiten.

Sumber seri: series.db pendamping history.db — di antara ketiga
plugin Gelombang A, HANYA modul ini yang menempelkan (ATTACH)
series.db, lewat series_store.attach_series (pola WP-6).

Sesi sasaran: jenis raket/permainan/intermiten (tenis, bulu
tangkis, squash, basket, sepak bola, futsal, dsb.) ATAU sesi apa
pun yang BERAKHIR pukul >= 17:00 waktu lokal.

Per sesi relevan dihitung:
- Lonjakan anaerobik: jumlah EPISODE (rentetan berurutan) titik
  seri detak di atas 85% hrMaks yang berlaku pada tanggal sesi
  (parameter_epochs; cadangan kalibrasi config bila epoch absen),
  plus jumlah titik di atas ambang.
- HRR (Heart Rate Recovery, pemulihan detak jantung): detak
  puncak seri dikurangi detak pada titik terdekat 60 detik
  sesudah puncak. Jarak antar titik seri ditaksir dari durasi
  sesi dibagi jumlah titik (seri rincian tidak membawa stempel
  waktu per titik) — taksiran ini dinyatakan terbuka di blok.
- Autonomic Cooldown Lag (jeda pendinginan otonom): jam dari
  akhir sesi sampai seri detak malam PERTAMA bertahan >= 20
  menit berurutan di bawah ambang baseline_hr_malam + 1 x
  sd_robust. Baseline malam = median dari median detak selama
  tidur utama malam-malam 28 hari sebelum malam sesudah sesi;
  sd_robust = MAD (simpangan mutlak median) x 1,4826.

Perhatian: "pantau" bila sesi relevan terakhir baru (berakhir
pada tanggal target atau sehari sebelumnya) atau jeda
pendinginan terakhir > 3,5 jam; selain itu "tenang".

Catatan awam pendinginan (D180-G poin 3b): bila jeda
pendinginan sesi terakhir > 12 jam, blok memuat medan teks
data.catatanCooldown yang menjelaskan dengan bahasa awam
bahwa malam pertama sesudah sesi belum mencapai ambang
tenang dan pemulihan baru tuntas di tidur malam berikutnya.
Teks dibangkitkan di sini (Python) dari angka lag itu
sendiri; bila lag <= 12 jam atau tidak ada data, medan itu
None (kosong — tidak ada teks yang ditampilkan).

Gerbang jujur R-DEV-05: tidak ada sesi relevan sama sekali ->
objek persis {"status": "kalibrasi_data", "terkumpul": 0,
"syaratMinimum": 1, "data": null}.
"""
import json
import statistics
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402

MODULE_ID = "FP-02-olahraga-intermiten"
FORMULA_VERSION = "intermiten-v1"
SNAPSHOT_KEY = "kecerdasanIntermiten"
SYARAT_MINIMUM = 1
JENIS_INTERMITEN = {
    "tennis_v2", "tennis", "badminton", "squash", "racquetball",
    "basketball", "soccer", "futsal", "football", "volleyball",
    "table_tennis", "padel", "pickleball", "hockey",
    "martial_arts", "boxing", "crossfit", "hiit"}
AMBANG_LONJAKAN_PERSEN = 85.0
LAG_PANTAU_JAM = 3.5
LAG_CATATAN_JAM = 12.0
JENDELA_RINGKASAN_HARI = 28


def hitung_lonjakan(hrs, ambang_bpm):
    """(jumlah_episode, jumlah_titik) di atas ambang."""
    episode = 0
    titik = 0
    di_atas = False
    for v in hrs or []:
        if v is None:
            continue
        if v > ambang_bpm:
            titik += 1
            if not di_atas:
                episode += 1
                di_atas = True
        else:
            di_atas = False
    return episode, titik


def hitung_hrr(hrs, durasi_detik):
    """HRR sesudah puncak: {puncakBpm, hrr60DetikBpm,
    jedaTitikDetik}. None bila seri/durasi tidak memadai."""
    bersih = [float(v) for v in (hrs or []) if v is not None]
    if len(bersih) < 2 or not durasi_detik:
        return None
    jeda = float(durasi_detik) / max(1, len(bersih) - 1)
    puncak = max(bersih)
    i_puncak = bersih.index(puncak)
    langkah = max(1, int(round(60.0 / jeda))) if jeda > 0 else 1
    i_sesudah = i_puncak + langkah
    if i_sesudah >= len(bersih):
        return {"puncakBpm": puncak, "hrr60DetikBpm": None,
                "jedaTitikDetik": round(jeda, 1),
                "catatan": "puncak terjadi di akhir seri — tidak "
                           "ada titik 60 detik sesudahnya"}
    return {"puncakBpm": puncak,
            "hrr60DetikBpm": round(puncak - bersih[i_sesudah], 1),
            "jedaTitikDetik": round(jeda, 1)}


def _fmt_jam_id(lag):
    """Angka jam format Indonesia, dibulatkan 1 desimal
    (26,52 -> '26,5'; 13,0 -> '13')."""
    nilai = round(float(lag), 1)
    if nilai == int(nilai):
        return str(int(nilai))
    return f"{nilai:.1f}".replace(".", ",")


def catatan_cooldown(lag):
    """Keterangan awam D180-G poin 3b: teks bila lag > 12 jam,
    None bila lag <= 12 jam atau tidak ada data (lag None)."""
    if lag is None or float(lag) <= LAG_CATATAN_JAM:
        return None
    return (
        f"Jeda pendinginan mencapai {_fmt_jam_id(lag)} jam. "
        "Malam pertama sesudah sesi ini belum mencapai ambang "
        "tenang, dan pemulihan baru tuntas di tidur malam "
        "berikutnya.")


def baseline_dari_median_malam(medians):
    """(median, sd_robust) dari daftar median detak malam."""
    bersih = [float(v) for v in (medians or []) if v is not None]
    if not bersih:
        return None, None
    base = statistics.median(bersih)
    mad = statistics.median([abs(v - base) for v in bersih])
    return base, mad * 1.4826


def cari_lag_pendinginan(titik, akhir_ms, ambang_bpm,
                         min_menit=20.0, cakupan_jam=48.0):
    """Lag jam pertama seri bertahan >= min_menit di bawah
    ambang. titik: [(epoch_ms, bpm)] terurut. None bila tidak
    ditemukan dalam cakupan. Sebuah rentang sah bila titik
    pertama s.d. titik terakhirnya mencakup >= min_menit penuh
    (toleransi 1 detik untuk stempel seri) dan SEMUA titiknya
    di bawah ambang."""
    batas = akhir_ms + cakupan_jam * 3600000.0
    pts = [(t, b) for t, b in (titik or [])
           if akhir_ms <= t <= batas]
    butuh_ms = min_menit * 60000.0 - 1000.0
    jendela_ms = min_menit * 60000.0
    for i in range(len(pts)):
        t0 = pts[i][0]
        rentang = [p for p in pts[i:] if p[0] <= t0 + jendela_ms]
        if (rentang and rentang[-1][0] - t0 >= butuh_ms
                and all(b < ambang_bpm for _, b in rentang)):
            return round((t0 - akhir_ms) / 3600000.0, 2)
    return None


def _parse_lokal(teks):
    """Parse jam lokal proyek. String tanpa zona (format tabel
    activities 'YYYY-MM-DD HH:MM:SS') adalah jam dinding
    Asia/Jakarta — WAJIB ditempeli zona itu sebelum diubah ke
    epoch, karena zona mesin tidak bisa diandalkan."""
    if not teks:
        return None
    try:
        dt = datetime.fromisoformat(str(teks).replace(" ", "T"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        from zoneinfo import ZoneInfo
        dt = dt.replace(tzinfo=ZoneInfo("Asia/Jakarta"))
    return dt


class PluginIntermiten(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "sesiRelevanMinimum": SYARAT_MINIMUM,
        "sumber": "activities + series.db:activity_series & "
                  "hr_series"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["sesiTerakhir", "ringkasanJendela",
                      "baselineHrMalam", "catatanCooldown"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": "int",
                            "syaratMinimum": SYARAT_MINIMUM,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Intermiten: lonjakan anaerobik, "
                         "pemulihan detak, dan jeda pendinginan "
                         "sesudah sesi raket/malam dihitung.")
    chat_keywords = ["tenis", "raket", "intermiten", "cooldown",
                     "pendinginan", "lonjakan", "anaerobik",
                     "pemulihan detak", "hrr", "bulu tangkis"]
    hermetic_tests = ["H20", "H21", "H22", "H23", "H24", "H25",
                      "H26", "H27"]

    # -- pembacaan data --
    def _pastikan_seri(self, conn):
        try:
            conn.execute("SELECT 1 FROM hr_series LIMIT 1")
            return True
        except Exception:
            pass
        try:
            import series_store
            return bool(series_store.attach_series(conn))
        except Exception:
            return False

    def _hr_maks_pada(self, conn, tanggal_iso, cfg):
        try:
            import parameter_epochs
            nilai = parameter_epochs.hr_maks_pada(
                conn, tanggal_iso, None)
            if nilai:
                return float(nilai)
        except Exception:
            pass
        pribadi = (cfg or {}).get("pribadi") or {}
        return float(pribadi.get("hrMaks") or 195)

    def _baseline_malam(self, conn, tanggal_sesi):
        """Baseline detak malam dari jendela tidur 28 hari
        sebelum tanggal sesi (malam bertanggal <= tanggal sesi).
        (baseline, sd, jumlah_malam) — (None, None, n) bila
        malam valid < 5."""
        medians = []
        try:
            rows = conn.execute(
                "SELECT date, sleep_start_local, sleep_end_local"
                " FROM daily WHERE date <= ? AND date >= ?"
                " AND sleep_start_local IS NOT NULL"
                " AND sleep_end_local IS NOT NULL ORDER BY date",
                (tanggal_sesi,
                 (date.fromisoformat(tanggal_sesi)
                  - timedelta(days=28)).isoformat())).fetchall()
        except Exception:
            rows = []
        for tgl, m_raw, s_raw in rows:
            m, s = _parse_lokal(m_raw), _parse_lokal(s_raw)
            if m is None or s is None:
                continue
            ms0 = int(m.timestamp() * 1000)
            ms1 = int(s.timestamp() * 1000)
            try:
                pts = conn.execute(
                    "SELECT bpm FROM hr_series WHERE epoch_ms"
                    " BETWEEN ? AND ?", (ms0, ms1)).fetchall()
            except Exception:
                pts = []
            if len(pts) >= 30:
                medians.append(statistics.median(
                    [float(p[0]) for p in pts]))
        if len(medians) < 5:
            return None, None, len(medians)
        base, sd = baseline_dari_median_malam(medians)
        return base, sd, len(medians)

    def _lag_sesi(self, conn, akhir_dt, tanggal_sesi):
        base, sd, n_malam = self._baseline_malam(conn, tanggal_sesi)
        if base is None or sd is None:
            return None, {"medianBpm": base,
                          "sdRobustBpm": (round(sd, 2)
                                          if sd is not None
                                          else None),
                          "ambangBpm": None,
                          "jumlahMalam": n_malam}
        ambang = base + sd
        akhir_ms = int(akhir_dt.timestamp() * 1000)
        try:
            titik = conn.execute(
                "SELECT epoch_ms, bpm FROM hr_series WHERE"
                " epoch_ms >= ? AND epoch_ms <= ? ORDER BY"
                " epoch_ms",
                (akhir_ms, akhir_ms + 48 * 3600000)).fetchall()
        except Exception:
            titik = []
        lag = cari_lag_pendinginan(
            [(int(t), float(b)) for t, b in titik], akhir_ms,
            ambang)
        return lag, {"medianBpm": round(base, 1),
                     "sdRobustBpm": round(sd, 2),
                     "ambangBpm": round(ambang, 1),
                     "jumlahMalam": n_malam}

    def compute(self, conn=None, cfg=None, target_iso=None, **kw):
        if conn is None:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        self._pastikan_seri(conn)
        try:
            rows = conn.execute(
                "SELECT id, name, type, start_local,"
                " duration_seconds, avg_hr, max_hr FROM"
                " activities WHERE COALESCE(deleted_in_garmin, 0)"
                " = 0 ORDER BY start_local").fetchall()
        except Exception:
            rows = []
        sesi = []
        for aid, nama, tipe, mulai_raw, durasi, avg_hr, max_hr \
                in rows:
            mulai = _parse_lokal(mulai_raw)
            if mulai is None or durasi is None:
                continue
            akhir = mulai + timedelta(seconds=float(durasi))
            relevan = (str(tipe) in JENIS_INTERMITEN
                       or akhir.hour * 60 + akhir.minute >= 17 * 60)
            if not relevan:
                continue
            sesi.append({
                "id": aid, "nama": nama, "jenis": tipe,
                "mulai": mulai, "akhir": akhir,
                "durasiDetik": float(durasi),
                "hrRata": avg_hr, "hrMaksTabel": max_hr})
        if not sesi:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_MINIMUM, "data": None}
        for s in sesi:
            hr_maks = self._hr_maks_pada(
                conn, s["mulai"].date().isoformat(), cfg)
            s["hrMaksEpoch"] = hr_maks
            s["ambangLonjakanBpm"] = round(
                hr_maks * AMBANG_LONJAKAN_PERSEN / 100.0, 1)
            hrs = None
            try:
                r = conn.execute(
                    "SELECT series_json FROM activity_series"
                    " WHERE activity_id = ?", (s["id"],)).fetchone()
                if r:
                    hrs = [p.get("hr") for p in json.loads(r[0])]
            except Exception:
                hrs = None
            if hrs:
                ep, tk = hitung_lonjakan(hrs, s["ambangLonjakanBpm"])
                s["lonjakanEpisode"] = ep
                s["lonjakanTitik"] = tk
                s["hrr"] = hitung_hrr(hrs, s["durasiDetik"])
            else:
                s["lonjakanEpisode"] = None
                s["lonjakanTitik"] = None
                s["hrr"] = None
            lag, base_info = self._lag_sesi(
                conn, s["akhir"], s["mulai"].date().isoformat())
            s["lagPendinginanJam"] = lag
            s["baselineMalam"] = base_info
        terakhir = sesi[-1]
        target = None
        if target_iso:
            try:
                target = date.fromisoformat(target_iso)
            except ValueError:
                target = None
        if target is None:
            try:
                r = conn.execute(
                    "SELECT MAX(date) FROM daily").fetchone()
                target = (date.fromisoformat(r[0]) if r and r[0]
                          else terakhir["akhir"].date())
            except Exception:
                target = terakhir["akhir"].date()
        awal_jendela = target - timedelta(
            days=JENDELA_RINGKASAN_HARI - 1)
        dalam = [s for s in sesi
                 if awal_jendela <= s["akhir"].date() <= target]
        lag_dalam = [s["lagPendinginanJam"] for s in dalam
                     if s["lagPendinginanJam"] is not None]

        def ringkas(s):
            return {
                "aktivitasId": s["id"], "nama": s["nama"],
                "jenis": s["jenis"],
                "mulaiLokal": s["mulai"].isoformat(),
                "selesaiLokal": s["akhir"].isoformat(),
                "hrMaksEpoch": s["hrMaksEpoch"],
                "ambangLonjakanBpm": s["ambangLonjakanBpm"],
                "lonjakanEpisode": s["lonjakanEpisode"],
                "lonjakanTitikDiAtasAmbang": s["lonjakanTitik"],
                "hrr": s["hrr"],
                "lagPendinginanJam": s["lagPendinginanJam"],
                "baselineHrMalam": s["baselineMalam"]}

        sesi_baru = (target - terakhir["akhir"].date()).days <= 1
        lag_terakhir = terakhir["lagPendinginanJam"]
        pantau = sesi_baru or (lag_terakhir is not None
                               and lag_terakhir > LAG_PANTAU_JAM)
        self.attention_level = "pantau" if pantau else "tenang"
        digest = (
            f"Intermiten: sesi terakhir {terakhir['jenis']} "
            f"{terakhir['mulai'].date().isoformat()} — lonjakan "
            f"anaerobik {terakhir['lonjakanEpisode']}, jeda "
            f"pendinginan {lag_terakhir} jam.")
        self.chat_digest_1line = digest
        data = {
            "sesiTerakhir": ringkas(terakhir),
            "ringkasanJendela": {
                "hari": JENDELA_RINGKASAN_HARI,
                "jumlahSesiRelevan": len(dalam),
                "jumlahSemuaSesiRelevan": len(sesi),
                "medianLagPendinginanJam": (
                    round(statistics.median(lag_dalam), 2)
                    if lag_dalam else None),
                "daftarSesi": [ringkas(s) for s in dalam[-10:]]},
            "baselineHrMalam": terakhir["baselineMalam"],
            "catatanCooldown": catatan_cooldown(lag_terakhir),
            "tanggalTarget": target.isoformat(),
            "metode": ("Lonjakan = episode titik seri di atas "
                       "85% hrMaks epoch tanggal sesi; HRR = "
                       "puncak seri - detak titik terdekat 60 "
                       "detik sesudah puncak (jeda titik ditaksir "
                       "durasi/jumlah titik); lag pendinginan = "
                       "jam akhir sesi s.d. seri malam pertama "
                       "bertahan 20 menit di bawah baseline malam "
                       "+ 1 sd robust."),
        }
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginIntermiten()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)
