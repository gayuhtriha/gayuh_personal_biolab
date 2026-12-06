#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Konteks Cuaca Malam — dataset cuaca luar yang dapat direproduksi
(Gelombang Cuaca Graph, mengikuti docs/research/
RISET_KAUSALITAS_FAKTOR_LUAR.md Kandidat 1).

Sumber: arsip per jam Open-Meteo ERA5
(https://archive-api.open-meteo.com/v1/archive), gratis tanpa
kunci, lisensi CC BY 4.0 (tingkat gratis non-komersial — proyek
pribadi ini sesuai; atribusi wajib dan diterbitkan di dataset
maupun blok snapshot yang memakainya).

Yang disimpan (cuaca_konteks.json, di folder modul ini):
- `provenance`: sumber, URL dasar, koordinat, variabel, zona
  waktu permintaan, rentang tarik, jendela malam, waktu tarik,
  lisensi + atribusi.
- `mentahPerJam`: seri per jam persis seperti diterima API
  (waktu lokal Asia/Jakarta, suhu 2m, kelembapan relatif 2m,
  hujan) — agar agregat malam bisa dihitung ulang secara
  independen dari berkas ini (dijaga tes).
- `perTanggal`: agregat malam per TANGGAL TIDUR.
- `cuacaAktivitas` (bonus konteks, tanpa klaim): suhu +
  kelembapan pada jam mulai setiap aktivitas di history.db,
  bila basis data tersedia saat dataset dibangun.

KONVENSI TANGGAL TIDUR (terverifikasi dari data): baris `daily`
tanggal D memuat tidur yang BERAKHIR pagi hari D
(sleep_end_local selalu bertanggal D pada baris yang jam
bangunnya tercatat; pola yang sama dipakai penghubung_kejadian).
Jadi agregat malam untuk tanggal tidur D memakai jendela malam
sebelumnya: pukul 20:00 tanggal D-1 sampai sebelum pukul 06:00
tanggal D.

JENDELA MALAM (konstanta bernama, sesuai rancangan riset
Kandidat 1): JENDELA_MALAM_MULAI_JAM = 20 (tanggal D-1),
JENDELA_MALAM_SELESAI_JAM = 6 (tanggal D, eksklusif) — 10 titik
per jam per malam: 20,21,22,23,00,01,02,03,04,05.

CATATAN KEJUJURAN: suhu/kelembapan di sini adalah suhu LUAR dari
grid ERA5 (resolusi kasar), proksi suhu kamar tidur — bukan suhu
kamar (AC/kipas tidak terukur). Setiap tampilan wajib menyebut
"suhu luar".

Skrip idempoten: bila cuaca_konteks.json sudah ada, berkas itu
dipakai sebagai cache dan API TIDAK dipanggil lagi, kecuali
--refresh diberikan secara eksplisit.
"""
import json
import sys
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

LATITUDE = -7.43
LONGITUDE = 109.24
LOKASI_LABEL = "Banyumas"
TANGGAL_AWAL_TARIK = "2026-09-30"  # satu hari ekstra di awal:
# jendela malam tanggal tidur 2026-10-01 mulai 2026-09-30 20:00.
TANGGAL_AKHIR_TARIK = "2026-12-02"
API_URL = "https://archive-api.open-meteo.com/v1/archive"
VARIABEL_PER_JAM = ("temperature_2m", "relative_humidity_2m",
                    "precipitation")
ZONA_WAKTU = "Asia/Jakarta"
LISENSI = "CC BY 4.0 (tingkat gratis non-komersial)"
ATRIBUSI = ("Cuaca luar: Open-Meteo ERA5 — data cuaca dari "
            "Open-Meteo (https://open-meteo.com), lisensi "
            "CC BY 4.0.")

JENDELA_MALAM_MULAI_JAM = 20   # pukul 20:00 tanggal D-1
JENDELA_MALAM_SELESAI_JAM = 6  # sampai SEBELUM pukul 06:00 tanggal D

BERKAS_DATASET = Path(__file__).resolve().parent / "cuaca_konteks.json"


def _fmt(v, dec=2):
    return None if v is None else round(float(v), dec)


def agregat_malam_dari_per_jam(mentah_per_jam):
    """Agregat malam per tanggal tidur dari seri per jam.

    mentah_per_jam: daftar {waktu: ISO lokal, suhuC, kelembapanPersen,
    hujanMm}. Mengembalikan {tanggalTidur: {suhuMinMalamC,
    suhuRataMalamC, kelembapanRataMalamPersen, hujanTotalMalamMm,
    nJam}}. Malam tanpa satu pun titik di jendela tidak diterbitkan.
    Fungsi murni — dipakai juga oleh hitungan ulang independen.
    """
    by_time = {}
    for titik in mentah_per_jam or []:
        by_time[titik["waktu"]] = titik
    tanggal = sorted({t["waktu"][:10] for t in mentah_per_jam or []})
    hasil = {}
    for dstr in tanggal:
        d = date.fromisoformat(dstr)
        # Calon tanggal tidur: malam yang BERAKHIR pagi dstr adalah
        # milik tanggal tidur dstr; malam yang MULAI malam dstr
        # adalah milik tanggal tidur dstr+1. Kumpulkan keduanya
        # lewat iterasi jendela di bawah ini untuk setiap tanggal
        # tidur yang jendelanya punya data.
        for tgl_tidur in (d, d + timedelta(days=1)):
            kunci = tgl_tidur.isoformat()
            if kunci in hasil:
                continue
            mulai = datetime(tgl_tidur.year, tgl_tidur.month,
                             tgl_tidur.day, JENDELA_MALAM_SELESAI_JAM)
            mulai = mulai - timedelta(hours=24 - JENDELA_MALAM_MULAI_JAM
                                      + JENDELA_MALAM_SELESAI_JAM)
            # mulai = (D-1) pukul 20:00; selesai eksklusif D 06:00.
            titik_jendela = []
            t = mulai
            selesai = datetime(tgl_tidur.year, tgl_tidur.month,
                               tgl_tidur.day, JENDELA_MALAM_SELESAI_JAM)
            while t < selesai:
                titik = by_time.get(t.strftime("%Y-%m-%dT%H:%M"))
                if titik is not None:
                    titik_jendela.append(titik)
                t += timedelta(hours=1)
            if not titik_jendela:
                continue
            suhu = [p["suhuC"] for p in titik_jendela
                    if p.get("suhuC") is not None]
            lembap = [p["kelembapanPersen"] for p in titik_jendela
                      if p.get("kelembapanPersen") is not None]
            hujan = [p["hujanMm"] for p in titik_jendela
                     if p.get("hujanMm") is not None]
            hasil[kunci] = {
                "suhuMinMalamC": _fmt(min(suhu)) if suhu else None,
                "suhuRataMalamC": (_fmt(sum(suhu) / len(suhu))
                                   if suhu else None),
                "kelembapanRataMalamPersen": (
                    _fmt(sum(lembap) / len(lembap)) if lembap else None),
                "hujanTotalMalamMm": (_fmt(sum(hujan)) if hujan else None),
                "nJam": len(titik_jendela),
            }
    return hasil


def _tarik_rentang(tanggal_awal, tanggal_akhir, timeout=120):
    """Satu panggilan arsip untuk satu rentang; mengembalikan
    payload JSON mentah API. Melempar pada HTTP error / isi
    bukan JSON / penanda error di badan respons (API kadang
    mengirim teks 'Unexpected error...' dengan status 200)."""
    params = (
        f"latitude={LATITUDE}&longitude={LONGITUDE}"
        f"&start_date={tanggal_awal}"
        f"&end_date={tanggal_akhir}"
        f"&hourly={','.join(VARIABEL_PER_JAM)}"
        f"&timezone=Asia%2FJakarta")
    url = f"{API_URL}?{params}"
    req = urllib.request.Request(url, headers={
        "User-Agent": "GayuhBioLabGraph cuaca_konteks (proyek pribadi)"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        teks = resp.read().decode("utf-8")
    payload = json.loads(teks)
    if not isinstance(payload, dict) or payload.get("error"):
        raise RuntimeError(f"API cuaca menolak: {teks[:200]}")
    return payload


def tarik_dari_api(timeout=120, percobaan=3, jeda_detik=3):
    """Tarik arsip Open-Meteo ERA5 untuk seluruh rentang tarik.
    Mengembalikan (mentah_per_jam, meta_api). Tanpa kunci API.
    Tidak ada data kesehatan yang dikirim — hanya koordinat dan
    tanggal.

    Ketahanan (teramati saat gelombang ini dibangun): API arsip
    kadang menjawab 500 / error streaming untuk tanggal terbaru,
    lalu berhasil pada percobaan berikutnya. Karena itu tarikan
    dilakukan per potongan 14 hari dengan coba ulang; potongan
    yang tetap gagal dipecah per hari dengan coba ulang lagi.
    Hari yang tetap gagal sesudah semua percobaan dicatat di
    meta_api['hariGagalTarik'] — tidak pernah diisi tebakan."""
    import time as _time
    awal = date.fromisoformat(TANGGAL_AWAL_TARIK)
    akhir = date.fromisoformat(TANGGAL_AKHIR_TARIK)
    payloads = []
    hari_gagal = []

    def ambil(a, b):
        galat = None
        for _i in range(percobaan):
            try:
                return _tarik_rentang(a, b, timeout=timeout)
            except Exception as e:  # coba ulang sesaat wajar di sini
                galat = e
                _time.sleep(jeda_detik)
        raise galat

    t = awal
    while t <= akhir:
        potong_akhir = min(t + timedelta(days=13), akhir)
        try:
            payloads.append(ambil(t.isoformat(),
                                  potong_akhir.isoformat()))
        except Exception:
            d = t
            while d <= potong_akhir:
                try:
                    payloads.append(ambil(d.isoformat(),
                                          d.isoformat()))
                except Exception:
                    hari_gagal.append(d.isoformat())
                d += timedelta(days=1)
        t = potong_akhir + timedelta(days=1)
    mentah_semua = {}
    meta_api = {}
    for payload in payloads:
        if not meta_api:
            meta_api = {
                "urlDasar": API_URL,
                "latitudeApi": payload.get("latitude"),
                "longitudeApi": payload.get("longitude"),
                "zonaWaktuApi": payload.get("timezone"),
                "satuan": payload.get("hourly_units") or {}}
        hourly = payload.get("hourly") or {}
        waktu = hourly.get("time") or []
        suhu = hourly.get("temperature_2m") or []
        lembap = hourly.get("relative_humidity_2m") or []
        hujan = hourly.get("precipitation") or []
        for i, w in enumerate(waktu):
            mentah_semua[w] = {
                "waktu": w,
                "suhuC": suhu[i] if i < len(suhu) else None,
                "kelembapanPersen": (lembap[i] if i < len(lembap)
                                     else None),
                "hujanMm": hujan[i] if i < len(hujan) else None}
    mentah = [mentah_semua[w] for w in sorted(mentah_semua)]
    meta_api["hariGagalTarik"] = hari_gagal
    meta_api["jumlahPotonganBerhasil"] = len(payloads)
    return mentah, meta_api


def _cuaca_aktivitas(mentah_per_jam):
    """Bonus konteks (tanpa klaim): suhu + kelembapan pada jam
    mulai tiap aktivitas dari history.db di folder yang sama.
    Basis data tidak tersedia -> daftar kosong, bukan error."""
    import sqlite3
    db_path = Path(__file__).resolve().parent / "history.db"
    if not db_path.exists():
        return []
    by_hour = {p["waktu"][:13]: p for p in mentah_per_jam or []}
    out = []
    conn = sqlite3.connect(db_path)
    try:
        try:
            rows = conn.execute(
                "SELECT id, start_local, type FROM activities"
                " WHERE COALESCE(deleted_in_garmin, 0) = 0"
                " ORDER BY start_local").fetchall()
        except sqlite3.Error:
            return []
    finally:
        conn.close()
    for aid, start_local, tipe in rows:
        if not start_local:
            continue
        kunci_jam = start_local[:13].replace(" ", "T")
        titik = by_hour.get(kunci_jam)
        if titik is None:
            continue
        out.append({
            "aktivitasId": aid, "jenis": tipe,
            "mulaiLokal": start_local,
            "suhuC": titik.get("suhuC"),
            "kelembapanPersen": titik.get("kelembapanPersen")})
    return out


def bangun_dataset(mentah_per_jam, meta_api=None, waktu_tarik=None):
    """Dataset lengkap dari seri per jam (fungsi murni selain
    bonus konteks aktivitas yang membaca history.db lokal)."""
    waktu_tarik = waktu_tarik or datetime.now(
        ZoneInfo(ZONA_WAKTU)).isoformat()
    return {
        "provenance": {
            "sumber": "Open-Meteo ERA5 (arsip reanalisis per jam)",
            "urlDasar": API_URL,
            "koordinat": {"latitude": LATITUDE, "longitude": LONGITUDE,
                          "label": LOKASI_LABEL},
            "variabel": list(VARIABEL_PER_JAM),
            "zonaWaktuPermintaan": ZONA_WAKTU,
            "rentangTarik": {"dari": TANGGAL_AWAL_TARIK,
                             "sampai": TANGGAL_AKHIR_TARIK},
            "jendelaMalam": {
                "mulai": f"{JENDELA_MALAM_MULAI_JAM:02d}:00 tanggal "
                         "tidur-1",
                "selesai": f"{JENDELA_MALAM_SELESAI_JAM:02d}:00 tanggal "
                           "tidur (eksklusif)",
                "keterangan": "10 titik per jam: 20.00-05.00"},
            "konvensiTanggalTidur": (
                "Tanggal tidur = tanggal baris daily = tanggal "
                "bangun (sleep_end_local bertanggal sama dengan "
                "baris daily; terverifikasi dari data)."),
            "waktuTarik": waktu_tarik,
            "lisensi": LISENSI,
            "atribusi": ATRIBUSI,
            "catatanProksi": (
                "Suhu/kelembapan adalah suhu LUAR dari grid ERA5, "
                "proksi suhu kamar tidur — bukan suhu kamar."),
            "apiMeta": meta_api or {},
        },
        "mentahPerJam": mentah_per_jam,
        "perTanggal": agregat_malam_dari_per_jam(mentah_per_jam),
        "malamTidakLengkap": {
            tgl: agg["nJam"]
            for tgl, agg in agregat_malam_dari_per_jam(
                mentah_per_jam).items() if agg["nJam"] < 10},
        "cuacaAktivitas": _cuaca_aktivitas(mentah_per_jam),
    }


def muat_dataset(path=None, refresh=False):
    """Muat dataset dari cache berkas; tarik dari API hanya bila
    berkas belum ada atau refresh=True. Mengembalikan
    (dataset, sumber) dengan sumber 'cache' atau 'api'."""
    path = Path(path) if path else BERKAS_DATASET
    if path.exists() and not refresh:
        return json.loads(path.read_text(encoding="utf-8")), "cache"
    mentah, meta = tarik_dari_api()
    dataset = bangun_dataset(mentah, meta)
    path.write_text(json.dumps(dataset, ensure_ascii=False,
                               separators=(",", ":")),
                    encoding="utf-8")
    return dataset, "api"


def hari_kurang(mentah_per_jam):
    """Tanggal dalam rentang tarik yang titik per jamnya tidak
    lengkap (kurang dari 24 titik) — target mode lengkapi."""
    hitung = {}
    for p in mentah_per_jam or []:
        hitung[p["waktu"][:10]] = hitung.get(p["waktu"][:10], 0) + 1
    kurang = []
    d = date.fromisoformat(TANGGAL_AWAL_TARIK)
    akhir = date.fromisoformat(TANGGAL_AKHIR_TARIK)
    while d <= akhir:
        if hitung.get(d.isoformat(), 0) < 24:
            kurang.append(d.isoformat())
        d += timedelta(days=1)
    return kurang


def lengkapi_dataset(path=None, percobaan=6, timeout=180):
    """Mode --lengkapi: tarik HANYA hari yang titik per jamnya
    kurang dari dataset cache yang ada (API arsip kadang gagal
    sesaat untuk tanggal tertentu), gabungkan, bangun ulang
    agregat, dan simpan. Hari yang tetap gagal sesudah semua
    percobaan tetap tercatat di provenance sebagai
    hariGagalTarik — tidak diisi tebakan. Mengembalikan
    (dataset, hari_masih_gagal)."""
    import time as _t
    path = Path(path) if path else BERKAS_DATASET
    lama = json.loads(path.read_text(encoding="utf-8"))
    mentah_lama = lama.get("mentahPerJam") or []
    kurang = hari_kurang(mentah_lama)
    gabung = {p["waktu"]: p for p in mentah_lama}
    masih_gagal = []
    for tgl in kurang:
        payload = None
        for _i in range(percobaan):
            try:
                payload = _tarik_rentang(tgl, tgl, timeout=timeout)
                break
            except Exception:
                payload = None
                _t.sleep(5)
        if payload is None:
            masih_gagal.append(tgl)
            continue
        hourly = payload.get("hourly") or {}
        waktu = hourly.get("time") or []
        suhu = hourly.get("temperature_2m") or []
        lembap = hourly.get("relative_humidity_2m") or []
        hujan = hourly.get("precipitation") or []
        for i, w in enumerate(waktu):
            gabung[w] = {
                "waktu": w,
                "suhuC": suhu[i] if i < len(suhu) else None,
                "kelembapanPersen": (lembap[i] if i < len(lembap)
                                     else None),
                "hujanMm": hujan[i] if i < len(hujan) else None}
    mentah = [gabung[w] for w in sorted(gabung)]
    meta = dict((lama.get("provenance") or {}).get("apiMeta") or {})
    meta["hariGagalTarik"] = masih_gagal
    meta["dilengkapiPada"] = datetime.now(
        ZoneInfo(ZONA_WAKTU)).isoformat()
    dataset = bangun_dataset(mentah, meta)
    path.write_text(json.dumps(dataset, ensure_ascii=False,
                               separators=(",", ":")),
                    encoding="utf-8")
    return dataset, masih_gagal


# ---------- WP-7 (D177-G, FP-03): cache SQLite per jam ----------
# Cache lokal untuk jam olahraga luar ruang: suhu, kelembapan,
# titik embun, dan PM2.5. Aturan keluar R-DEV-11: permintaan ke
# API hanya membawa koordinat yang DIBULATKAN 2 desimal (sekitar
# 1,1 km) + tanggal/jam — tanpa identitas dan tanpa data
# kesehatan apa pun. Kegagalan jaringan selalu gagal-lunak
# (None), tidak pernah melempar ke pemanggil plugin.
API_AQ_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
VARIABEL_TAMBAHAN = ("dew_point_2m",)
BERKAS_CACHE_CUACA = (Path(__file__).resolve().parent
                      / "cuaca_cache.db")


def koordinat_keluar():
    """Koordinat satu-satunya yang boleh keluar (R-DEV-11):
    dibulatkan 2 desimal dari konstanta lokasi proyek."""
    return (round(float(LATITUDE), 2), round(float(LONGITUDE), 2))


def bangun_url_arsip(tanggal):
    """URL arsip cuaca satu tanggal — hanya koordinat bulat +
    tanggal + variabel cuaca (dipakai juga tes hermetik)."""
    lat, lon = koordinat_keluar()
    var = ",".join(VARIABEL_PER_JAM + VARIABEL_TAMBAHAN)
    return (f"{API_URL}?latitude={lat}&longitude={lon}"
            f"&start_date={tanggal}&end_date={tanggal}"
            f"&hourly={var}&timezone=Asia%2FJakarta")


def bangun_url_aq(tanggal):
    """URL arsip kualitas udara satu tanggal (PM2.5 saja)."""
    lat, lon = koordinat_keluar()
    return (f"{API_AQ_URL}?latitude={lat}&longitude={lon}"
            f"&start_date={tanggal}&end_date={tanggal}"
            f"&hourly=pm2_5&timezone=Asia%2FJakarta")


def _buka_cache(path=None):
    import sqlite3
    p = Path(path) if path else BERKAS_CACHE_CUACA
    conn = sqlite3.connect(p)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS cuaca_jam ("
        " waktu TEXT PRIMARY KEY, suhu_c REAL,"
        " kelembapan_persen REAL, titik_embun_c REAL,"
        " pm25 REAL, sumber TEXT, diambil_pada TEXT)")
    return conn


def _simpan_cache(conn, titik):
    conn.execute(
        "INSERT OR REPLACE INTO cuaca_jam VALUES"
        " (?, ?, ?, ?, ?, ?, ?)",
        (titik["waktu"], titik.get("suhuC"),
         titik.get("kelembapanPersen"), titik.get("titikEmbunC"),
         titik.get("pm25"), titik.get("sumber") or "api",
         datetime.now(ZoneInfo(ZONA_WAKTU)).isoformat()))
    conn.commit()


def _dari_cache(waktu_jam, path=None):
    try:
        conn = _buka_cache(path)
        try:
            r = conn.execute(
                "SELECT suhu_c, kelembapan_persen, titik_embun_c,"
                " pm25 FROM cuaca_jam WHERE waktu = ?",
                (waktu_jam,)).fetchone()
        finally:
            conn.close()
    except Exception:
        return None
    if r is None:
        return None
    return {"waktu": waktu_jam, "suhuC": r[0],
            "kelembapanPersen": r[1], "titikEmbunC": r[2],
            "pm25": r[3], "sumber": "cache_sqlite"}


def _tarik_satu_tanggal(tanggal, timeout=20):
    """Tarik 24 titik satu tanggal (cuaca + PM2.5) ke cache.
    Mengembalikan jumlah titik tersimpan; 0 bila gagal total
    (gagal-lunak — pemanggil memutuskan jatuh ke sumber lain)."""
    titik = {}
    try:
        req = urllib.request.Request(
            bangun_url_arsip(tanggal), headers={
                "User-Agent": "GayuhBioLabGraph cuaca (pribadi)"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        h = payload.get("hourly") or {}
        for i, w in enumerate(h.get("time") or []):
            titik[w] = {
                "waktu": w,
                "suhuC": (h["temperature_2m"][i]
                          if i < len(h.get("temperature_2m") or [])
                          else None),
                "kelembapanPersen": (
                    h["relative_humidity_2m"][i]
                    if i < len(h.get("relative_humidity_2m") or [])
                    else None),
                "titikEmbunC": (h["dew_point_2m"][i]
                                if i < len(h.get("dew_point_2m")
                                           or []) else None),
                "pm25": None, "sumber": "open-meteo-arsip"}
    except Exception:
        pass
    try:
        req = urllib.request.Request(
            bangun_url_aq(tanggal), headers={
                "User-Agent": "GayuhBioLabGraph cuaca (pribadi)"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        h = payload.get("hourly") or {}
        for i, w in enumerate(h.get("time") or []):
            pm = (h["pm2_5"][i]
                  if i < len(h.get("pm2_5") or []) else None)
            if w in titik:
                titik[w]["pm25"] = pm
            else:
                titik[w] = {"waktu": w, "suhuC": None,
                            "kelembapanPersen": None,
                            "titikEmbunC": None, "pm25": pm,
                            "sumber": "open-meteo-aq"}
    except Exception:
        pass
    if not titik:
        return 0
    try:
        conn = _buka_cache()
        try:
            for t in titik.values():
                _simpan_cache(conn, t)
        finally:
            conn.close()
    except Exception:
        return 0
    return len(titik)


def cuaca_pada_jam(waktu_jam, izinkan_jaringan=True, path_cache=None,
                   timeout=20):
    """Cuaca satu jam 'YYYY-MM-DDTHH:00' untuk FP-03.

    Urutan sumber: (1) cache SQLite lokal; (2) tarik API bila
    diizinkan (hanya koordinat bulat + tanggal); (3) dataset
    berkas cuaca_konteks.json yang sudah ada (suhu + kelembapan
    saja; titik embun & PM2.5 jujur None). Tidak ada sumber ->
    None (gagal-lunak), tidak pernah melempar."""
    waktu_jam = str(waktu_jam)[:13] + ":00"
    ada = _dari_cache(waktu_jam, path_cache)
    if ada is not None and ada.get("suhuC") is not None:
        return ada
    if izinkan_jaringan:
        if _tarik_satu_tanggal(waktu_jam[:10], timeout=timeout):
            ada = _dari_cache(waktu_jam, path_cache)
            if ada is not None:
                return ada
    try:
        if BERKAS_DATASET.exists():
            ds = json.loads(BERKAS_DATASET.read_text(
                encoding="utf-8"))
            for p in ds.get("mentahPerJam") or []:
                if p.get("waktu") == waktu_jam:
                    return {"waktu": waktu_jam,
                            "suhuC": p.get("suhuC"),
                            "kelembapanPersen":
                                p.get("kelembapanPersen"),
                            "titikEmbunC": None, "pm25": None,
                            "sumber": "dataset_lokal"}
    except Exception:
        pass
    return ada


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    refresh = "--refresh" in argv
    if "--lengkapi" in argv:
        dataset, gagal = lengkapi_dataset()
        print(f"lengkapi: hari masih gagal: {gagal}")
        print(f"titik per jam: {len(dataset['mentahPerJam'])}; "
              f"tanggal agregat: {len(dataset['perTanggal'])}; "
              f"cuaca aktivitas: {len(dataset['cuacaAktivitas'])}")
        return 0
    dataset, sumber = muat_dataset(refresh=refresh)
    prov = dataset["provenance"]
    print(f"sumber dataset: {sumber}")
    print(f"rentang tarik: {prov['rentangTarik']['dari']}.."
          f"{prov['rentangTarik']['sampai']}; "
          f"titik per jam: {len(dataset['mentahPerJam'])}; "
          f"tanggal agregat: {len(dataset['perTanggal'])}; "
          f"cuaca aktivitas: {len(dataset['cuacaAktivitas'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
