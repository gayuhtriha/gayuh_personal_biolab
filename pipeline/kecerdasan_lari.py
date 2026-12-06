#!/usr/bin/env python3
"""M4 Kecerdasan Lari (Blueprint v2.0, Gelombang D).

Menghitung untuk sesi lari/trail dari history.db:
- EF (Efficiency Factor) sesi = kecepatan rata-rata (m/mnt) /
  detak jantung rata-rata. Untuk sesi berseri: dari titik
  activity_series (rata-rata sederhana speed & hr titik valid).
  Untuk sesi tanpa seri: dari activities (avg_speed_mps*60/avg_hr),
  decoupling null berlabel "seri tidak tersedia".
- Decoupling aerobik: titik dibagi dua paruh berdasarkan JUMLAH
  titik; decoupling% = (EF1-EF2)/EF1*100. < 5% berlabel
  "basis aerobik baik".
- Deteksi cadence lock: fraksi titik dengan |hr - kandidat| <= 2
  dan cadence > 0, untuk dua kandidat (cadence dan 2*cadence);
  dilaporkan kandidat berfraksi terbesar; flag "kemungkinan
  cadence lock" bila fraksi >= 0,5.
- Prediksi Riegel 10 km: dari sesi lari tercepat berjarak
  4,5-5,5 km dalam 28 hari terakhir: T2 = T1*(D2/D1)^1,06.
- Penanda lonjakan sesi tunggal (SI-14, D141-G; keputusan user
  2026-12-03 10:49 WIB; kohort Garmin-RUNSAFE, Frandsen et al.
  2025, Br J Sports Med [S3]): sesi yang jaraknya > 10% dari
  lari terpanjang 30 hari sebelumnya (sesi-sesi lari/trail
  berurutan waktu, jendela 30 hari kalender sebelum sesi ini)
  ditandai di entri sesinya (kunci `lonjakanSesi`) dengan
  bahasa DESKRIPTIF riwayat ("jauh lebih panjang dari biasanya
  bulan ini") — BUKAN bahasa ramalan cedera. Tanpa sesi
  pembanding pada jendela (atau jarak sesi kosong): tidak ada
  penanda (terdeteksi False, dasar None) — jujur, bukan
  tebakan. Khusus lari/trail; olahraga lain tidak dipaksakan
  padanan jaraknya.

Konteks cuaca sesi BELUM tersedia (Fase 2 blueprint; data cuaca
sesi tidak tersimpan) — dinyatakan eksplisit di blok.
Semua angka dihitung kode; null jujur bila data tak cukup.
"""
import json
from datetime import date, timedelta

TIPE_LARI = ("running", "trail_running")
AMBANG_DECOUPLING_BAIK = 5.0
AMBANG_CADENCE_LOCK = 0.5
JENDELA_LONJAKAN_HARI = 30
RASIO_LONJAKAN = 1.10
LABEL_LONJAKAN = "jauh lebih panjang dari biasanya bulan ini"


def _titik_valid(titik):
    """Titik seri yang bisa dipakai EF: hr & speed ada dan > 0
    untuk speed boleh 0? speed 0 = berhenti; tetap dihitung apa
    adanya sesuai spesifikasi (rata-rata sederhana semua titik
    dengan hr dan speed tidak null)."""
    return [p for p in titik
            if p.get("hr") is not None and p.get("speed") is not None]


def ef_dari_titik(titik):
    """EF dari daftar titik: mean(speed)*60 / mean(hr).
    None bila tidak ada titik valid atau hr rata-rata 0."""
    v = _titik_valid(titik)
    if not v:
        return None
    hr_rata = sum(float(p["hr"]) for p in v) / len(v)
    if hr_rata == 0:
        return None
    kec_rata = sum(float(p["speed"]) for p in v) / len(v)
    return (kec_rata * 60.0) / hr_rata


def decoupling_dari_titik(titik):
    """(EF paruh 1, EF paruh 2, decoupling %) — paruh dibagi
    berdasarkan jumlah titik valid. None bila salah satu paruh
    kosong atau EF1 0/null."""
    v = _titik_valid(titik)
    if len(v) < 2:
        return None, None, None
    tengah = len(v) // 2
    ef1 = ef_dari_titik(v[:tengah])
    ef2 = ef_dari_titik(v[tengah:])
    if ef1 is None or ef2 is None or ef1 == 0:
        return ef1, ef2, None
    return ef1, ef2, (ef1 - ef2) / ef1 * 100.0


def deteksi_cadence_lock(titik):
    """Bandingkan hr titik dengan cadence dan 2*cadence.

    Mengembalikan dict {fraksi, kandidat, kemungkinanLock} —
    fraksi dihitung atas titik dengan cadence > 0 dan hr ada;
    kandidat = 'cadence' atau '2x cadence' yang fraksinya
    terbesar. Bila tidak ada titik bercadence: fraksi None."""
    layak = [p for p in titik
             if p.get("hr") is not None
             and p.get("cadence") not in (None, 0)]
    if not layak:
        return {"fraksi": None, "kandidat": None,
                "kemungkinanLock": False}
    n = len(layak)
    f1 = sum(1 for p in layak
             if abs(float(p["hr"]) - float(p["cadence"])) <= 2) / n
    f2 = sum(1 for p in layak
             if abs(float(p["hr"]) - 2 * float(p["cadence"])) <= 2) / n
    if f2 >= f1:
        fraksi, kandidat = f2, "2x cadence"
    else:
        fraksi, kandidat = f1, "cadence"
    return {"fraksi": round(fraksi, 3), "kandidat": kandidat,
            "kemungkinanLock": fraksi >= AMBANG_CADENCE_LOCK}


def prediksi_riegel(sesi, target):
    """sesi: daftar dict {tanggal(date), jarakM, durasiDetik}.
    Ambil sesi berjarak 4,5-5,5 km dalam 28 hari terakhir
    (tercepat = durasi terpendek); T2 = T1*(10000/D1)^1,06."""
    batas = target - timedelta(days=28)
    kandidat = [s for s in sesi
                if 4500 <= (s.get("jarakM") or 0) <= 5500
                and s.get("durasiDetik")
                and batas <= s["tanggal"] <= target]
    if not kandidat:
        return None
    dasar = min(kandidat, key=lambda s: s["durasiDetik"])
    t2 = dasar["durasiDetik"] * (10000.0 / dasar["jarakM"]) ** 1.06
    return {
        "jarakTargetKm": 10,
        "perkiraanDetik": round(t2, 1),
        "perkiraanMenit": round(t2 / 60.0, 1),
        "label": "perkiraan rumus Riegel",
        "dasarTanggal": dasar["tanggal"].isoformat(),
        "dasarJarakM": round(dasar["jarakM"], 1),
        "dasarDurasiDetik": round(dasar["durasiDetik"], 1),
    }


def compute_block(conn, cfg, target_iso):
    """Blok snapshot `kecerdasanLari` untuk tanggal target ISO."""
    target = date.fromisoformat(target_iso)
    try:
        rows = conn.execute(
            "SELECT id, type, start_local, distance_meters,"
            " duration_seconds, avg_hr, avg_speed_mps FROM activities"
            " WHERE type IN ('running', 'trail_running')"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " AND substr(start_local, 1, 10) <= ?"
            " ORDER BY start_local", (target_iso,)).fetchall()
    except Exception:
        rows = []
    seri_map = {}
    try:
        for aid, sjson in conn.execute(
                "SELECT activity_id, series_json FROM activity_series"):
            seri_map[aid] = sjson
    except Exception:
        pass

    sesi_out = []
    sesi_riegel = []
    sesi_sebelum = []  # (tanggal, jarakM) sesi terdahulu, urut waktu
    for aid, tipe, start_local, jarak, durasi, avg_hr, avg_speed in rows:
        tanggal_iso = (start_local or "")[:10]
        try:
            tanggal = date.fromisoformat(tanggal_iso)
        except ValueError:
            continue
        sesi_riegel.append({"tanggal": tanggal, "jarakM": jarak,
                            "durasiDetik": durasi})
        # SI-14 (D141-G): penanda lonjakan terhadap lari
        # terpanjang 30 hari sebelumnya (sesi terdahulu dalam
        # jendela kalender 30 hari; sesi ini belum termasuk).
        pembanding = [j for (t, j) in sesi_sebelum
                      if j and 0 <= (tanggal - t).days
                      <= JENDELA_LONJAKAN_HARI]
        terpanjang = max(pembanding) if pembanding else None
        if terpanjang and jarak:
            rasio = jarak / terpanjang
            terdeteksi = jarak > terpanjang * RASIO_LONJAKAN
        else:
            rasio = None
            terdeteksi = False
        lonjakan = {
            "terdeteksi": terdeteksi,
            "label": LABEL_LONJAKAN if terdeteksi else None,
            "rasioDariTerpanjang": (
                round(rasio, 2) if rasio is not None else None),
            "terpanjang30HariM": (
                round(terpanjang, 1) if terpanjang else None),
            "jendelaHari": JENDELA_LONJAKAN_HARI}
        sesi_sebelum.append((tanggal, jarak))
        entri = {"tanggal": tanggal_iso, "activityId": aid,
                 "tipe": tipe,
                 "jarakM": (round(jarak, 1) if jarak else None),
                 "ef": None, "decouplingPersen": None,
                 "decouplingLabel": None, "cadenceLock": None,
                 "lonjakanSesi": lonjakan,
                 "sumberSeri": False}
        if aid in seri_map:
            try:
                titik = json.loads(seri_map[aid])
            except Exception:
                titik = []
            ef = ef_dari_titik(titik)
            _, _, dec = decoupling_dari_titik(titik)
            lock = deteksi_cadence_lock(titik)
            entri["sumberSeri"] = True
            entri["ef"] = round(ef, 4) if ef is not None else None
            entri["decouplingPersen"] = (
                round(dec, 2) if dec is not None else None)
            if dec is not None:
                entri["decouplingLabel"] = (
                    "basis aerobik baik" if dec < AMBANG_DECOUPLING_BAIK
                    else "basis aerobik masih berkembang")
            entri["cadenceLock"] = {
                "kemungkinan": lock["kemungkinanLock"],
                "label": ("kemungkinan cadence lock"
                          if lock["kemungkinanLock"] else None),
                "fraksi": lock["fraksi"],
                "kandidat": lock["kandidat"]}
        else:
            if avg_speed and avg_hr:
                entri["ef"] = round(avg_speed * 60.0 / avg_hr, 4)
            entri["decouplingLabel"] = "seri tidak tersedia"
            entri["cadenceLock"] = {
                "kemungkinan": False, "label": "seri tidak tersedia",
                "fraksi": None, "kandidat": None}
        sesi_out.append(entri)

    riegel = prediksi_riegel(sesi_riegel, target)
    return {
        "target": target_iso,
        "sesiLari": sesi_out,
        "trenEF": sesi_out,
        "jumlahSesi": len(sesi_out),
        "jumlahLonjakanSesi": sum(
            1 for s in sesi_out
            if (s.get("lonjakanSesi") or {}).get("terdeteksi")),
        "jumlahSesiBerseri": sum(1 for s in sesi_out if s["sumberSeri"]),
        "prediksiRiegel10km": riegel,
        "prediksiRiegelLabel": (
            None if riegel
            else "belum ada sesi lari 4,5–5,5 km dalam 28 hari terakhir"),
        "catatanCuaca": ("Konteks cuaca sesi BELUM diperhitungkan: "
                         "data cuaca per sesi tidak tersimpan "
                         "(Fase 2 blueprint), jadi perbandingan EF "
                         "antar sesi belum disesuaikan cuaca."),
        "metode": ("EF sesi berseri = rata-rata kecepatan titik "
                   "(m/detik) x 60 / rata-rata detak titik; decoupling "
                   "dari dua paruh jumlah titik; cadence lock = fraksi "
                   "titik |hr - kandidat| <= 2, kandidat cadence atau "
                   "2x cadence (yang terbesar dilaporkan). Lonjakan "
                   "sesi (SI-14) = jarak sesi > 1,10 x jarak lari "
                   "terpanjang pada 30 hari sebelumnya; labelnya "
                   "deskriptif riwayat, bukan ramalan cedera."),
    }
