#!/usr/bin/env python3
"""M8 Radar Anomali (Blueprint v2.0, Gelombang D).

Sinyal untuk tanggal target (masing-masing dari derived_daily
bila barisnya ada; bila tidak, z dihitung sendiri dari jendela
28 hari sebelumnya dengan nilai tengah + MAD x 1,4826):
- detak istirahat menyimpang naik (z > +1,5)
- HRV malam menyimpang turun (z < -1,5)
- napas tidur menyimpang naik (z > +1,5)
- oksigen tidur rendah (SpO2 rata-rata < 90)
- jam detak terendah (nadir) bergeser larut: jam nadir dari
  hr_series pada jendela tidur malam itu lewat rata-rata +
  1,5 x SD jam nadir 14 malam sebelumnya (sumbu menit sejak
  18:00 agar aman lintas tengah malam).

Status: >= 2 sinyal aktif DAN tanpa olahraga berat kemarin ->
"waspada"; 1 sinyal (atau >= 2 tetapi kemarin olahraga berat,
status maksimal "pantau") -> "pantau"; 0 -> "tenang".
Bahasa non-diagnostik: blok selalu memuat catatan bahwa ini
bukan diagnosis.

Riwayat 28 hari: tanggal dengan >= 1 sinyal (evaluasi false
alarm). Sidik jari pra-sakit: menunggu >= 2 episode sakit di
life_events; saat ini kosong -> null + catatan jujur.

WP-4 (D173-G): blok kini juga memuat sub-blok `konformal` —
status konformal hari berjalan (ambang kuantil skor masa lalu
terkalibrasi + penjaga resolusi + e-value sekuensial, dari
konformal_radar.py desain baru) beserta LAJU DASAR 30 hari
yang jujur: berapa hari anomali dari 30 hari terakhir menurut
ambang terkalibrasi itu. Bila syarat resolusi belum
terpenuhi, sub-blok berstatus "kalibrasi_data" tanpa ambang
karangan. Kegagalan hitung konformal tidak menggagalkan blok
radar (gagal-lunak: sub-blok berstatus kalibrasi_data dengan
alasannya).
"""
import statistics
from datetime import date, datetime, time, timedelta

AMBANG_Z = 1.5
AMBANG_SPO2 = 90.0

CATATAN_NON_DIAGNOSTIK = (
    "Ini bukan diagnosis; bila merasa tidak fit, konsultasikan "
    "ke tenaga kesehatan.")


def _beban_kemarin(conn, cfg, target):
    """(bebanKemarin, adaSesiBeratKemarin, sumberLabel)."""
    kemarin = target - timedelta(days=1)
    try:
        from stres_resiliensi import _beban_harian, _ambang
        peta, sumber, mode, sesi_tinggi = _beban_harian(
            conn, cfg, kemarin - timedelta(days=1), target)
        amb_tinggi, _ = _ambang(mode)
        beban = peta.get(kemarin.isoformat())
        berat = (kemarin.isoformat() in sesi_tinggi) or (
            beban is not None and beban >= amb_tinggi)
        return beban, berat, sumber
    except Exception:
        return None, False, "beban tidak tersedia"


def _z_derived(conn, tanggal_iso):
    """Peta metrik derived_daily -> z_score untuk satu tanggal."""
    out = {}
    try:
        for metrik, z in conn.execute(
                "SELECT metric, z_score FROM derived_daily"
                " WHERE date = ? AND metric NOT LIKE 'mat:%'",
                (tanggal_iso,)):
            out[metrik] = z
    except Exception:
        pass
    return out


def _z_jendela(conn, tanggal_iso, kolom, hari_ini):
    """z cadangan: (nilai - median 28 hari sebelumnya) /
    (MAD x 1,4826). None bila nilai/sampel/sebaran tak cukup."""
    if hari_ini is None:
        return None
    d = date.fromisoformat(tanggal_iso)
    awal = (d - timedelta(days=28)).isoformat()
    try:
        vals = [r[0] for r in conn.execute(
            f"SELECT {kolom} FROM daily WHERE date >= ? AND date < ?"
            f" AND {kolom} IS NOT NULL", (awal, tanggal_iso))]
    except Exception:
        vals = []
    if len(vals) < 7:
        return None
    tengah = statistics.median(vals)
    mad = statistics.median([abs(v - tengah) for v in vals])
    if mad == 0:
        return None
    return (hari_ini - tengah) / (mad * 1.4826)


def _nadir_menit(conn, baris_tidur):
    """Menit nadir sejak 18:00 (jangkar malam tidur itu) dari
    hr_series pada jendela tidur; None bila data tak cukup."""
    if not baris_tidur:
        return None
    mulai_s, selesai_s = baris_tidur
    if not mulai_s or not selesai_s:
        return None
    try:
        mulai = datetime.fromisoformat(mulai_s)
        selesai = datetime.fromisoformat(selesai_s)
    except ValueError:
        return None
    ms0 = int(mulai.timestamp() * 1000)
    ms1 = int(selesai.timestamp() * 1000)
    try:
        row = conn.execute(
            "SELECT epoch_ms, bpm FROM hr_series WHERE epoch_ms"
            " BETWEEN ? AND ? ORDER BY bpm ASC, epoch_ms ASC"
            " LIMIT 1", (ms0, ms1)).fetchone()
    except Exception:
        row = None
    if not row:
        return None
    nadir_dt = datetime.fromtimestamp(row[0] / 1000.0,
                                      tz=mulai.tzinfo)
    jangkar_tgl = mulai.date() if mulai.hour >= 12 \
        else mulai.date() - timedelta(days=1)
    jangkar = datetime.combine(jangkar_tgl, time(18, 0),
                               tzinfo=mulai.tzinfo)
    return (nadir_dt - jangkar).total_seconds() / 60.0


def _semua_nadir(conn, awal, akhir):
    """Peta tanggal daily -> menit nadir malam itu."""
    out = {}
    try:
        rows = conn.execute(
            "SELECT date, sleep_start_local, sleep_end_local"
            " FROM daily WHERE date BETWEEN ? AND ?",
            (awal.isoformat(), akhir.isoformat())).fetchall()
    except Exception:
        rows = []
    for d_iso, s, e in rows:
        out[d_iso] = _nadir_menit(conn, (s, e))
    return out


def sinyal_untuk_tanggal(conn, tanggal_iso, nadir_map):
    """Hitung sinyal satu tanggal. Mengembalikan dict berisi
    rincian per sinyal + jumlah aktif."""
    harian = None
    try:
        harian = conn.execute(
            "SELECT resting_hr, hrv_last_night, respirasi_tidur,"
            " sleep_avg_spo2 FROM daily WHERE date = ?",
            (tanggal_iso,)).fetchone()
    except Exception:
        pass
    rhr, hrv, resp, spo2 = harian if harian else (None,) * 4
    zd = _z_derived(conn, tanggal_iso)
    metode = "derived_daily" if zd else "jendela 28 hari (median/MAD)"

    def z_untuk(metrik, kolom, nilai):
        if metrik in zd and zd[metrik] is not None:
            return zd[metrik]
        return _z_jendela(conn, tanggal_iso, kolom, nilai)

    z_rhr = z_untuk("rhr", "resting_hr", rhr)
    z_hrv = z_untuk("hrv", "hrv_last_night", hrv)
    z_resp = z_untuk("respirasi", "respirasi_tidur", resp)

    # Nadir: bandingkan dengan 14 malam sebelumnya
    sinyal_nadir = None
    nadir_ini = nadir_map.get(tanggal_iso)
    d = date.fromisoformat(tanggal_iso)
    sebelumnya = [nadir_map.get((d - timedelta(days=i)).isoformat())
                  for i in range(1, 15)]
    sebelumnya = [v for v in sebelumnya if v is not None]
    ambang_nadir = None
    if nadir_ini is not None and len(sebelumnya) >= 7:
        rata = statistics.mean(sebelumnya)
        sd = statistics.pstdev(sebelumnya) if len(sebelumnya) > 1 else 0.0
        ambang_nadir = rata + 1.5 * sd
        sinyal_nadir = nadir_ini > ambang_nadir

    sinyal = {
        "detakIstirahatNaik": (z_rhr > AMBANG_Z) if z_rhr is not None
        else None,
        "hrvTurun": (z_hrv < -AMBANG_Z) if z_hrv is not None else None,
        "napasNaik": (z_resp > AMBANG_Z) if z_resp is not None else None,
        "spo2Rendah": (spo2 < AMBANG_SPO2) if spo2 is not None else None,
        "nadirBergeserLarut": sinyal_nadir,
    }
    aktif = sum(1 for v in sinyal.values() if v)
    return {"sinyal": sinyal, "jumlahAktif": aktif,
            "z": {"rhr": (round(z_rhr, 2) if z_rhr is not None else None),
                  "hrv": (round(z_hrv, 2) if z_hrv is not None else None),
                  "respirasi": (round(z_resp, 2)
                                if z_resp is not None else None)},
            "spo2": spo2,
            "nadirMenitSejak1800": (round(nadir_ini, 1)
                                    if nadir_ini is not None else None),
            "ambangNadirMenit": (round(ambang_nadir, 1)
                                 if ambang_nadir is not None else None),
            "metodeZ": metode}


def status_dari(jumlah_aktif, ada_olahraga_berat_kemarin):
    """>= 2 sinyal + konteks bersih -> waspada; 1 sinyal (atau
    konteks berat) -> pantau; 0 -> tenang."""
    if jumlah_aktif >= 2 and not ada_olahraga_berat_kemarin:
        return "waspada"
    if jumlah_aktif >= 1:
        return "pantau"
    return "tenang"


def compute_block(conn, cfg, target_iso):
    target = date.fromisoformat(target_iso)
    nadir_map = _semua_nadir(conn, target - timedelta(days=45), target)
    hari_ini = sinyal_untuk_tanggal(conn, target_iso, nadir_map)
    beban_kemarin, berat_kemarin, sumber_beban = _beban_kemarin(
        conn, cfg, target)
    status = status_dari(hari_ini["jumlahAktif"], berat_kemarin)
    catatan_konteks = None
    if berat_kemarin and hari_ini["jumlahAktif"] >= 2:
        catatan_konteks = ("Kemarin ada olahraga berat, jadi sinyal "
                            "hari ini dibaca sebagai pantauan, bukan "
                            "peringatan — sebagian sinyal bisa berasal "
                            "dari pemulihan latihan.")
    elif berat_kemarin:
        catatan_konteks = "Kemarin ada olahraga berat (konteks pemulihan)."

    # Riwayat 28 hari untuk evaluasi false alarm
    daftar = []
    for i in range(27, -1, -1):
        d_iso = (target - timedelta(days=i)).isoformat()
        s = sinyal_untuk_tanggal(conn, d_iso, nadir_map)
        if s["jumlahAktif"] >= 1:
            daftar.append({"tanggal": d_iso,
                           "jumlahSinyal": s["jumlahAktif"],
                           "sinyal": s["sinyal"]})

    # Sidik jari pra-sakit dari life_events
    n_sakit = 0
    try:
        n_sakit = conn.execute(
            "SELECT COUNT(*) FROM life_events WHERE tipe_event = 'sakit'"
        ).fetchone()[0]
    except Exception:
        n_sakit = 0
    if n_sakit >= 2:
        sidik_jari = {"jumlahEpisodeSakit": n_sakit,
                      "status": "terbentuk awal",
                      "catatan": ("Sidik jari awal dari episode sakit "
                                  "tercatat; rincian pola pra-sakit "
                                  "diperdalam siklus agen wawasan.")}
    else:
        sidik_jari = None

    # WP-4 (D173-G): lapisan konformal baru atas skor radar —
    # ambang kuantil terkalibrasi + penjaga resolusi + e-value
    # sekuensial + laju dasar 30 hari. Gagal-lunak mutlak.
    try:
        import konformal_radar as _kr
        konformal = _kr.ringkasan_untuk_blok(conn, cfg, target_iso)
    except Exception as e:
        konformal = {
            "status": "kalibrasi_data",
            "alpha": 0.10, "nKalibrasi": None,
            "ambangSkor": None, "skorHariIni": None,
            "hariIniAnomali": None, "eValueHariIni": None,
            "logKekayaanBukti": None,
            "lajuDasar30Hari": {"jendelaHari": 0, "hariDinilai": 0,
                                "hariAnomali": 0, "dariTanggal": None,
                                "sampaiTanggal": None},
            "catatan": f"lapisan konformal tidak terhitung: {e}"}

    return {
        "target": target_iso,
        "status": status,
        "statusLabel": {"waspada": "Waspada", "pantau": "Pantau",
                        "tenang": "Tenang"}[status],
        "jumlahSinyalAktif": hari_ini["jumlahAktif"],
        "sinyal": hari_ini["sinyal"],
        "zSkor": hari_ini["z"],
        "spo2": hari_ini["spo2"],
        "nadirMenitSejak1800": hari_ini["nadirMenitSejak1800"],
        "ambangNadirMenit": hari_ini["ambangNadirMenit"],
        "metodeZ": hari_ini["metodeZ"],
        "konteks": {
            "adaOlahragaBeratKemarin": berat_kemarin,
            "bebanKemarin": (round(beban_kemarin, 1)
                             if beban_kemarin is not None else None),
            "sumberBeban": sumber_beban,
            "catatan": catatan_konteks},
        "konformal": konformal,
        "riwayat28Hari": {"totalPeringatan": len(daftar),
                          "daftar": daftar},
        "sidikJariPraSakit": sidik_jari,
        "catatanSidikJari": (
            None if sidik_jari else
            "belum ada episode sakit tercatat; sidik jari terbentuk "
            "setelah >= 2 episode tercatat"),
        "catatan": CATATAN_NON_DIAGNOSTIK,
    }
