#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Konteks Hidup (M6, Gelombang B Blueprint v2.0).

Dua hal yang dihitung kode dari history.db:

1. Kandidat pulih — episode sakit/cedera di jurnal konteks
   hidup (tabel life_events) yang masih TERBUKA dan dua hari
   terakhir berturut-turut detak jantung istirahat (RHR) dan
   daya pulih semalam (HRV) sudah kembali ke rentang kebiasaan
   (posisi "normal untukmu" di derived_daily, atau penyimpangan
   |z| <= 1). Episode terbuka = entri mulai (tipe sakit/cedera)
   tanpa entri tutup sesudahnya. Tipe tutup yang diakui:
   pulih, sembuh, pulih_sakit, pulih_cedera, selesai_pulih —
   preset config saat ini belum punya tipe tutup, jadi episode
   yang tercatat tetap terbuka sampai entri tutup ditambahkan;
   itu dinyatakan terbuka di blok, bukan disembunyikan.

2. Pemicu catatan pengecualian (exception-based, pengganti
   ceklis harian F11): aktif bila pada tanggal target HRV jauh
   di bawah kebiasaan (z <= -2) ATAU stres jauh di atas
   kebiasaan (z >= +2) di derived_daily, DAN tidak ada sesi
   beban tinggi hari itu — supaya hari berat karena olahraga
   tidak ikut memicu pertanyaan "ada apa".

Definisi sesi beban tinggi (sama di semua modul gelombang ini,
dicatat di docs/research/CATATAN_RISET_GELOMBANG_BE.md):
durasi >= 120 menit, ATAU durasi >= 60 menit dengan detak
rata-rata >= 140 bpm, ATAU beban linear proyek (durasi menit x
detak rata-rata / detak maks pribadi) >= 100.

Semua keluaran null jujur beralasan; tidak ada tebakan.
"""
from datetime import date, timedelta

TIPE_MULAI = ("sakit", "cedera")
TIPE_TUTUP = ("pulih", "sembuh", "pulih_sakit", "pulih_cedera",
              "selesai_pulih")
SARAN_TAG = ["Kerjaan padat", "Begadang", "Makan kemalaman",
             "Kurang fit"]

DURASI_BEBAN_TINGGI_MENIT = 120
DURASI_SEDANG_MENIT = 60
HR_SEDANG_BPM = 140
BEBAN_LINEAR_TINGGI = 100.0
AMBANG_Z_HRV = -2.0
AMBANG_Z_STRES = 2.0


def _events(conn):
    try:
        cur = conn.execute(
            "SELECT id, tanggal, tipe_event, label, nilai_angka,"
            " catatan, kecualikan_baseline, sumber FROM life_events"
            " ORDER BY tanggal, id")
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    except Exception:
        return []


def _derived(conn, tanggal):
    """Peta metrik -> {z, posisi, nilai} dari derived_daily."""
    out = {}
    try:
        for metric, z, posisi, nilai in conn.execute(
                "SELECT metric, z_score, posisi, nilai"
                " FROM derived_daily WHERE date = ?"
                " AND metric NOT LIKE 'mat:%'", (tanggal,)):
            out[metric] = {"z": z, "posisi": posisi, "nilai": nilai}
    except Exception:
        pass
    return out


def _normal(entri):
    """True bila entri derived menunjukkan rentang normal:
    posisi normal, atau |z| <= 1. None bila data tidak ada."""
    if entri is None:
        return None
    posisi = (entri.get("posisi") or "").strip().lower()
    if posisi in ("normal", "normal untukmu"):
        return True
    z = entri.get("z")
    if z is not None:
        return abs(float(z)) <= 1.0
    return None


def episode_terbuka(events):
    """Episode sakit/cedera yang masih terbuka dari daftar entri
    terurut. Mengembalikan dict episode atau None. Entri mulai
    kedua saat episode terbuka memperpanjang episode yang sama
    (sejak = entri pertama)."""
    terbuka = None
    for e in events:
        tipe = (e.get("tipe_event") or "").strip().lower()
        if tipe in TIPE_MULAI:
            if terbuka is None:
                terbuka = {"eventId": e["id"], "tipe": tipe,
                           "sejak": e["tanggal"],
                           "label": e.get("label"),
                           "jumlahEntriMulai": 1}
            else:
                terbuka["jumlahEntriMulai"] += 1
        elif tipe in TIPE_TUTUP and terbuka is not None:
            terbuka = None
    return terbuka


def _aktivitas_hari(conn, tanggal):
    try:
        rows = conn.execute(
            "SELECT name, duration_seconds, avg_hr FROM activities"
            " WHERE substr(start_local, 1, 10) = ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0",
            (tanggal,)).fetchall()
    except Exception:
        rows = []
    return [{"nama": r[0],
             "durasiMenit": (None if r[1] is None
                             else round(r[1] / 60.0, 1)),
             "hrRata": r[2]} for r in rows]


def sesi_beban_tinggi(aktivitas, hr_maks=195):
    dur = aktivitas.get("durasiMenit")
    hr = aktivitas.get("hrRata")
    if dur is None:
        return False
    if dur >= DURASI_BEBAN_TINGGI_MENIT:
        return True
    if dur >= DURASI_SEDANG_MENIT and hr is not None \
            and hr >= HR_SEDANG_BPM:
        return True
    if hr is not None and hr_maks:
        return dur * (float(hr) / float(hr_maks)) >= BEBAN_LINEAR_TINGGI
    return False


def ada_sesi_beban_tinggi(conn, cfg, tanggal):
    pribadi = (cfg or {}).get("pribadi") or {}
    hr_maks = pribadi.get("hrMaks") or 195
    sesi = [a for a in _aktivitas_hari(conn, tanggal)
            if sesi_beban_tinggi(a, hr_maks)]
    return sesi


def pemicu_untuk_tanggal(conn, cfg, tanggal):
    """Penilaian pemicu pengecualian untuk satu tanggal."""
    der = _derived(conn, tanggal)
    z_hrv = (der.get("hrv") or {}).get("z")
    z_stres = (der.get("stres") or {}).get("z")
    sinyal = []
    if z_hrv is not None and float(z_hrv) <= AMBANG_Z_HRV:
        sinyal.append(
            f"Daya pulih semalam jauh di bawah kebiasaanmu "
            f"(penyimpangan {float(z_hrv):.2f} kali sebaran wajar, "
            f"ambang -2)".replace(".", ","))
    if z_stres is not None and float(z_stres) >= AMBANG_Z_STRES:
        sinyal.append(
            f"Stres hari ini jauh di atas kebiasaanmu "
            f"(penyimpangan {float(z_stres):.2f} kali sebaran "
            f"wajar, ambang +2)".replace(".", ","))
    if not sinyal:
        if z_hrv is None and z_stres is None:
            alasan = ("Belum ada penilaian penyimpangan untuk "
                      "tanggal ini, jadi pemicu tidak dinilai.")
        else:
            alasan = ("Penyimpangan daya pulih dan stres hari ini "
                      "belum melewati ambang jauh (daya pulih "
                      "di bawah -2 atau stres di atas +2).")
        return {"aktif": False, "alasan": alasan, "sinyal": [],
                "zHrv": z_hrv, "zStres": z_stres,
                "sesiBebanTinggi": []}
    sesi = ada_sesi_beban_tinggi(conn, cfg, tanggal)
    if sesi:
        nama = ", ".join(
            f"{s['nama']} ({s['durasiMenit']} menit)" for s in sesi)
        return {"aktif": False,
                "alasan": (f"Sinyal jauh memang ada, tetapi hari "
                           f"ini ada sesi beban tinggi ({nama}) "
                           f"yang bisa menjelaskannya, jadi pemicu "
                           f"tidak dinyalakan."),
                "sinyal": sinyal, "zHrv": z_hrv, "zStres": z_stres,
                "sesiBebanTinggi": sesi}
    return {"aktif": True, "sinyal": sinyal,
            "saranTag": list(SARAN_TAG),
            "zHrv": z_hrv, "zStres": z_stres,
            "sesiBebanTinggi": []}


def _kandidat_pulih(conn, events, target_iso):
    if not events:
        return None, ("tidak ada episode terbuka — jurnal "
                      "konteks hidup masih kosong, belum ada "
                      "catatan sakit atau cedera")
    ep = episode_terbuka(events)
    if ep is None:
        return None, ("tidak ada episode sakit/cedera yang masih "
                      "terbuka — semua episode sudah ditutup "
                      "catatan pulih")
    t = date.fromisoformat(target_iso)
    dua_hari = [(t - timedelta(days=1)).isoformat(), target_iso]
    rincian = []
    semua_normal = True
    ada_data = True
    for tgl in dua_hari:
        der = _derived(conn, tgl)
        for metrik, label in (("rhr", "detak jantung istirahat"),
                              ("hrv", "daya pulih semalam")):
            n = _normal(der.get(metrik))
            rincian.append({"tanggal": tgl, "metrik": metrik,
                            "label": label, "normal": n,
                            "z": (der.get(metrik) or {}).get("z"),
                            "posisi": (der.get(metrik) or {}).get(
                                "posisi")})
            if n is None:
                ada_data = False
                semua_normal = False
            elif not n:
                semua_normal = False
    if semua_normal and ada_data:
        return {
            "eventId": ep["eventId"], "tipe": ep["tipe"],
            "sejak": ep["sejak"], "label": ep.get("label"),
            "hariNormalBerturut": 2,
            "saran": "tandai sudah pulih",
            "rincianDuaHari": rincian}, None
    if not ada_data:
        alasan = ("episode masih terbuka, tetapi penilaian "
                  "penyimpangan dua hari terakhir belum lengkap, "
                  "jadi kandidat pulih belum bisa dipastikan")
    else:
        alasan = ("episode masih terbuka dan dua hari terakhir "
                  "belum seluruhnya kembali ke rentang kebiasaanmu "
                  "(detak jantung istirahat dan daya pulih semalam)")
    return None, alasan


def _frekuensi_historis(conn, cfg, target_iso):
    try:
        tanggal_data = [r[0] for r in conn.execute(
            "SELECT date FROM daily WHERE date <= ? ORDER BY date",
            (target_iso,))]
    except Exception:
        tanggal_data = []
    n_aktif = 0
    n_dinilai = 0
    contoh_aktif = []
    for tgl in tanggal_data:
        der = _derived(conn, tgl)
        if (der.get("hrv") or {}).get("z") is None \
                and (der.get("stres") or {}).get("z") is None:
            continue
        n_dinilai += 1
        if pemicu_untuk_tanggal(conn, cfg, tgl)["aktif"]:
            n_aktif += 1
            contoh_aktif.append(tgl)
    total = len(tanggal_data)
    return {
        "nAktif": n_aktif,
        "nHariDinilai": n_dinilai,
        "totalHariData": total,
        "persenDariHariDinilai": (
            None if n_dinilai == 0 else
            round(100.0 * n_aktif / n_dinilai, 1)),
        "persenDariSemuaHari": (
            None if total == 0 else round(100.0 * n_aktif / total, 1)),
        "tanggalAktif": contoh_aktif,
        "catatan": ("Hari yang dinilai hanya hari yang punya "
                    "penilaian penyimpangan (daya pulih/stres) di "
                    "data turunan; hari tanpa penilaian tidak ikut "
                    "dihitung, bukan dianggap tidak aktif.")}


def compute_block(conn, cfg, target_iso, snap=None):
    """Blok `konteksHidup` (M6) untuk tanggal target ISO.
    `snap` diterima agar tanda tangan seragam; blok ini murni
    dari history.db."""
    cfg = cfg or {}
    events = _events(conn)
    kandidat, alasan_kandidat = _kandidat_pulih(conn, events,
                                                target_iso)
    pemicu = pemicu_untuk_tanggal(conn, cfg, target_iso)
    blok_pemicu = {"aktif": pemicu["aktif"]}
    if pemicu["aktif"]:
        blok_pemicu.update({
            "sinyal": pemicu["sinyal"],
            "saranTag": pemicu["saranTag"]})
    else:
        blok_pemicu["alasan"] = pemicu["alasan"]
    blok_pemicu["zHrv"] = pemicu["zHrv"]
    blok_pemicu["zStres"] = pemicu["zStres"]
    blok_pemicu["sesiBebanTinggi"] = pemicu["sesiBebanTinggi"]
    return {
        "versi": 1,
        "tanggal": target_iso,
        "judul": "Konteks hidup",
        "kandidatPulih": kandidat,
        "alasanKandidatPulih": alasan_kandidat,
        "pemicuException": blok_pemicu,
        "frekuensiPemicu": _frekuensi_historis(conn, cfg, target_iso),
        "jumlahCatatanHidup": len(events),
        "definisiSesiBebanTinggi": (
            "durasi >= 120 menit, atau durasi >= 60 menit dengan "
            "detak rata-rata >= 140 bpm, atau beban linear proyek "
            ">= 100"),
        "catatan": ("Kandidat pulih hanya saran untuk menandai "
                    "catatan jurnalmu sudah pulih — bukan penilaian "
                    "medis. Pemicu pengecualian menggantikan isian "
                    "harian: pertanyaan konteks hanya muncul pada "
                    "hari yang angkanya jauh menyimpang tanpa sesi "
                    "berat yang menjelaskannya."),
    }
