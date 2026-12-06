# Bagian 01 dari modul analisis_pasca_olahraga - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade analisis_pasca_olahraga.py ke dalam ruang nama modul
# analisis_pasca_olahraga, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Analisis AI Pasca-Olahraga + siklus analisis Agen AI Engineer &
Insight (Gelombang agen ke-10, D89-G..D92-G) — salinan Graph.

MEKANISME, dinyatakan apa adanya (SPEC_ANALISIS_AI_PASCA_OLAHRAGA
Bagian 7): modul ini DETERMINISTIK. Semua fakta dihitung kode dari
history.db dan blok snapshot run yang sama; narasi DISUSUN DARI
TEMPLAT berbasis fakta itu. TIDAK ada panggilan model bahasa live
di dalam pipeline, dan tidak ada angka yang berasal dari model.

Isi modul:
1. Analisis per aktivitas (fakta ringkasan, intensitas dibanding
   kebiasaan sendiri, perbandingan sejenis, zona detak dari seri
   rincian bila ada, fakta malam berikut & esok hari dengan
   semantik D+1 yang sama seperti penghubung_kejadian.py, rujukan
   pola antarhari HANYA dari pola terbit blok penghubungKejadian).
2. Status kecukupan data yang jujur per aktivitas:
   lengkap / sebagian / belumCukup + alasannya.
3. Taksonomi peristiwa D90-G (aktivitas-baru, jurnal-baru,
   lab-baru, rekor-baru, deviasi-aktif, tidur-ekstrem, pola-baru)
   dengan kunci stabil terhitung dari isi data.
4. Penanda analisis deterministik (D89-G): "sudah dianalisis
   sampai mana" dihitung dari isi data — bukan ingatan model.
   Fungsi murni target_baru() menghitung target siklus berikut;
   jalan ulang tanpa data baru menghasilkan target kosong.
5. Langkah siklus Adopsi D108-G (persetujuan user 2026-12-02):
   pemindaian titik perubahan ruptures (titik_perubahan.py)
   yang temuannya menjadi jenis peristiwa ke-8 "pergeseran-pola",
   dan gerbang statistik pingouin (periksa_pola.py) yang wajib
   dilewati pola penghubung kejadian. Kedua langkah berjalan di
   venv statistik dan gagal-lunak: venv/paket absen tercatat
   sebagai lewat di blok — siklus dan sinkron TIDAK gagal
   karenanya. PENEGAKAN KERAS (D109-G, persetujuan user
   2026-12-02 13:51 WIB): gerbang kini MENEGAKKAN — penegakan
   berjalan di penghubung_kejadian.compute_block (pola gagal
   gerbang otomatis tertahan dari blok terbit; gerbang tidak
   tersedia -> pola baru tertahan sebagai "belum diperiksa",
   pola terbit lama tidak dicabut), dan langkah gerbang di
   modul ini menerbitkan putusan lengkapnya di blok
   `gerbangPola` (mode "penegakan-keras" + ringkasanSiklus +
   statusAkhir per pola).

Pemicu (D89-G + D90-G): setiap sinkron manual selesai + peristiwa.
Salinan ini TANPA cron; peristiwa di luar sinkron dianalisis pada
siklus berikutnya yang tersedia. Analisis adalah bagian dari
snapshot kandidat: gagal gerbang = analisis tidak tampil.
"""

import json
import sqlite3
from datetime import date, timedelta

# Ambang tertulis (dokumen agen ai-engineer-insight, D90-G).
AMBANG_TIDUR_EKSTREM_JAM = 4.0
MIN_TITIK_ZONA = 30
MIN_SEJENIS_INTENSITAS = 3
MENIT_HARI_BERAT = 90.0

# Ambang rasio beban terhadap nilai tengah pembanding -> label
# relatif intensitas (SPEC Bagian 3 butir 2).
BATAS_LABEL_INTENSITAS = (
    (0.50, "jauh lebih ringan dari biasanya"),
    (0.85, "lebih ringan dari biasanya"),
    (1.15, "seperti biasanya"),
    (1.60, "lebih berat dari biasanya"),
    (None, "jauh lebih berat dari biasanya"),
)

# Zona detak: (batas atas fraksi detak maks, label awam).
ZONA_DETAK = (
    (0.60, "sangat ringan"),
    (0.70, "ringan"),
    (0.80, "sedang"),
    (0.90, "berat"),
    (None, "sangat berat"),
)

KATA_TERLARANG_NARASI = (
    "diagnosis", "diagnosa", "penyakit", "mengobati",
    "pengobatan", "terapi", "gejala", "komplikasi", "klinis",
    "menyebabkan", "mengakibatkan",
)

NAMA_BULAN = ("Januari", "Februari", "Maret", "April", "Mei",
              "Juni", "Juli", "Agustus", "September", "Oktober",
              "November", "Desember")


# ------------------------------------------------------------ pembantu

def _median(vals):
    v = sorted(x for x in vals if x is not None)
    if not v:
        return None
    n = len(v)
    if n % 2:
        return float(v[n // 2])
    return (v[n // 2 - 1] + v[n // 2]) / 2.0


def _r1(x):
    return None if x is None else round(float(x), 1)


def _r2(x):
    return None if x is None else round(float(x), 2)


def _fmt(x, des=1):
    """Format angka Indonesia: ribuan titik, desimal koma."""
    if x is None:
        return "-"
    s = f"{float(x):,.{des}f}"
    return s.replace(",", " ").replace(".", ",").replace(" ", ".")


def _tanggal_indo(iso):
    if not iso:
        return "-"
    d = date.fromisoformat(str(iso)[:10])
    return f"{d.day} {NAMA_BULAN[d.month - 1]} {d.year}"


def _label_intensitas(rasio):
    if rasio is None:
        return None
    for batas, label in BATAS_LABEL_INTENSITAS:
        if batas is None or rasio < batas:
            return label
    return BATAS_LABEL_INTENSITAS[-1][1]


def _next_date(ds):
    return (date.fromisoformat(ds) + timedelta(days=1)).isoformat()


# ------------------------------------------------------------ pemuatan

def _muat_harian(conn):
    daily = {}
    cur = conn.execute("SELECT * FROM daily ORDER BY date")
    cols = [d[0] for d in cur.description]
    for row in cur.fetchall():
        d = dict(zip(cols, row))
        daily[d["date"]] = d
    return daily


def _muat_aktivitas(conn, snap):
    """Aktivitas dari tabel activities + aktivitas yang hanya ada
    di blok snapshot (belum tersimpan di basis data; kasus tenis
    1 Des 2026) — mengikuti cara chat_context menutup celah sama."""
    acts = []
    seen = set()
    cur = conn.execute(
        "SELECT * FROM activities"
        " WHERE deleted_in_garmin IS NULL OR deleted_in_garmin = 0"
        " ORDER BY start_local")
    cols = [d[0] for d in cur.description]
    for row in cur.fetchall():
        a = dict(zip(cols, row))
        a["_sumber"] = "basis data"
        acts.append(a)
        seen.add(a["id"])
    for s in (snap or {}).get("activities") or []:
        if s.get("id") in seen:
            continue
        acts.append({
            "id": s.get("id"), "name": s.get("name"),
            "type": s.get("type"), "start_local": s.get("startLocal"),
            "location": s.get("location"),
            "distance_meters": s.get("distanceMeters"),
            "duration_seconds": s.get("durationSeconds"),
            "calories": s.get("calories"),
            "avg_hr": s.get("avgHeartRate"),
            "max_hr": s.get("maxHeartRate"),
            "avg_speed_mps": s.get("avgSpeedMps"),
            "elevation_gain": s.get("elevationGain"),
            "elevation_loss": s.get("elevationLoss"),
            "_sumber": "blok snapshot (belum tersimpan di basis data)",
        })
        seen.add(s.get("id"))
    acts.sort(key=lambda a: str(a.get("start_local") or ""))
    return acts


def _beban_aktivitas(a, hr_maks, hr_outlier):
    import strain_recovery
    return strain_recovery.activity_load(
        a.get("duration_seconds"), a.get("avg_hr"), a.get("max_hr"),
        hr_maks, hr_outlier)


# ------------------------------------------------------------ penanda

def penanda_kosong():
    return {"versi": 1, "asOf": None, "aktivitasIds": [],
            "hariTerpindaiSampai": None, "peristiwaKunci": []}


def muat_penanda(path):
    """Baca berkas penanda; tidak ada/rusak = penanda kosong
    (siklus pertama: seluruh riwayat dianggap baru, dinyatakan
    jujur di laporan siklus itu)."""
    try:
        data = json.loads(open(path, encoding="utf-8").read())
        if not isinstance(data, dict):
            return penanda_kosong()
        out = penanda_kosong()
        out["asOf"] = data.get("asOf")
        out["aktivitasIds"] = sorted(
            int(x) for x in data.get("aktivitasIds") or [])
        out["hariTerpindaiSampai"] = data.get("hariTerpindaiSampai")
        out["peristiwaKunci"] = sorted(
            str(x) for x in data.get("peristiwaKunci") or [])
        return out
    except (OSError, ValueError, TypeError):
        return penanda_kosong()


def penanda_monoton(lama, kini):
    """Penanda hanya boleh maju: semua isi lama termuat di kini."""
    if not set(lama.get("aktivitasIds") or []) <= set(
            kini.get("aktivitasIds") or []):
        return False
    if not set(lama.get("peristiwaKunci") or []) <= set(
            kini.get("peristiwaKunci") or []):
        return False
    hl, hk = lama.get("hariTerpindaiSampai"), kini.get(
        "hariTerpindaiSampai")
    if hl is not None and (hk is None or hk < hl):
        return False
    return True


def target_baru(lama, kini):
    """Target analisis siklus ini = isi penanda kini yang belum
    ada di penanda lama. Jalan ulang tanpa data baru menghasilkan
    target kosong (tidak ada analisis duplikat)."""
    return {
        "aktivitasBaru": sorted(
            set(kini.get("aktivitasIds") or [])
            - set(lama.get("aktivitasIds") or [])),
        "peristiwaBaru": sorted(
            set(kini.get("peristiwaKunci") or [])
            - set(lama.get("peristiwaKunci") or [])),
        "adaHariBaru": (
            kini.get("hariTerpindaiSampai") is not None
            and kini.get("hariTerpindaiSampai")
            != lama.get("hariTerpindaiSampai")),
        "hariTerpindaiSampai": kini.get("hariTerpindaiSampai"),
    }


def tulis_penanda(path, penanda):
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(penanda, ensure_ascii=False,
                           separators=(",", ":")))


# ------------------------------------------------------------ peristiwa

def _konteks_hari(daily, tgl):
    d = daily.get(tgl)
    if d is None:
        return None
    return {
        "tidurJam": _r1(d["sleep_seconds"] / 3600.0)
        if d.get("sleep_seconds") else None,
        "hrv": _r1(d.get("hrv_last_night")),
        "detakIstirahat": d.get("resting_hr"),
        "stresRata": d.get("stress_avg"),
        "bbTertinggi": d.get("bb_max"),
    }


def _rata_kontek(daily, tanggal_list):
    """Nilai tengah per ukuran dari konteks hari pada tanggal2."""
    out = {}
    for kunci in ("tidurJam", "hrv", "detakIstirahat", "stresRata"):
        vals = []
        for t in tanggal_list:
            k = _konteks_hari(daily, t)
            if k and k.get(kunci) is not None:
                vals.append(k[kunci])
        out[kunci] = _r1(_median(vals)) if vals else None
    return out


def deteksi_peristiwa(conn, snap, daily, cfg_bl=None):
    """Taksonomi peristiwa D90-G. Mengembalikan daftar peristiwa
    {kunci, jenis, tanggal, fakta} terurut (jenis, tanggal, kunci).
    Kunci stabil dari isi data: peristiwa sama = kunci sama."""
    peristiwa = []

    # jurnal-baru: baris life_events.
    try:
        rows = conn.execute(
            "SELECT id, tanggal, tipe_event, label FROM life_events"
            " ORDER BY id").fetchall()
    except sqlite3.Error:
        rows = []
    for rid, tgl, tipe, label in rows:
        d0 = date.fromisoformat(tgl)
        sebelum = [(d0 - timedelta(days=i)).isoformat()
                   for i in (3, 2, 1)]
        sesudah = [(d0 + timedelta(days=i)).isoformat()
                   for i in (1, 2, 3)]
        peristiwa.append({
            "kunci": f"jurnal:{rid}", "jenis": "jurnal-baru",
            "tanggal": tgl,
            "fakta": {
                "tipe": tipe, "label": label,
                "hariItu": _konteks_hari(daily, tgl),
                "rata3HariSebelum": _rata_kontek(daily, sebelum),
                "rata3HariSesudah": _rata_kontek(daily, sesudah)}})

    # lab-baru: baris health_records; selisih vs catatan sebelumnya
    # untuk parameter yang sama.
    try:
        rows = conn.execute(
            "SELECT id, tanggal, kategori, parameter, nilai_angka,"
            " satuan, rujukan_min, rujukan_maks FROM health_records"
            " ORDER BY id").fetchall()
    except sqlite3.Error:
        rows = []
    sebelumnya = {}
    for rid, tgl, kat, par, nilai, satuan, rmin, rmax in rows:
        lama = sebelumnya.get(par)
        peristiwa.append({
            "kunci": f"lab:{rid}", "jenis": "lab-baru",
            "tanggal": tgl,
            "fakta": {
                "kategori": kat, "parameter": par,
                "nilai": nilai, "satuan": satuan,
                "nilaiSebelumnya": lama,
                "selisih": _r2(nilai - lama)
                if (nilai is not None and lama is not None) else None,
                "rujukanMin": rmin, "rujukanMaks": rmax}})
        if nilai is not None:
            sebelumnya[par] = nilai

    # rekor-baru: entri layers.allTimeRecords pada snapshot run ini.
    for r in ((snap or {}).get("layers") or {}).get(
            "allTimeRecords") or []:
        peristiwa.append({
            "kunci": f"rekor:{r.get('label')}:{r.get('date')}",
            "jenis": "rekor-baru", "tanggal": r.get("date"),
            "fakta": {"label": r.get("label"),
                      "nilai": r.get("value"),
                      "satuan": r.get("unit")}})

    # deviasi-aktif: penanda F01 aktif per tanggal, dihitung mesin
    # wave1_features sendiri dengan saringan kelayakan yang sama.
    try:
        import wave1_features as _w1
        end_date = max(daily) if daily else None
        if end_date:
            rows_h = _w1._rows(conn, end_date)
            lolos = _w1._tanggal_lolos(conn, end_date)
            for p in _w1.penanda_harian(rows_h, cfg_bl or {},
                                        lolos=lolos):
                if not p.get("aktif"):
                    continue
                buruk = [s.get("label") for s in
                         (p.get("sinyal") or {}).values()
                         if s.get("menyimpangBuruk")]
                peristiwa.append({
                    "kunci": f"deviasi:{p['tanggal']}",
                    "jenis": "deviasi-aktif",
                    "tanggal": p["tanggal"],
                    "fakta": {
                        "jumlahSinyalBuruk":
                            p.get("jumlahSinyalBuruk"),
                        "sinyalBuruk": buruk}})
    except Exception:
        pass

    # tidur-ekstrem: malam tercatat < ambang; malam kosong tidak
    # dihitung (sleep_seconds NULL bukan 0).
    for tgl in sorted(daily):
        d = daily[tgl]
        if d.get("sleep_seconds") and \
                d["sleep_seconds"] < AMBANG_TIDUR_EKSTREM_JAM * 3600:
            esok = _konteks_hari(daily, _next_date(tgl))
            peristiwa.append({
                "kunci": f"tidur-ekstrem:{tgl}",
                "jenis": "tidur-ekstrem", "tanggal": tgl,
                "fakta": {
                    "tidurJam": _r1(d["sleep_seconds"] / 3600.0),
                    "hrv": _r1(d.get("hrv_last_night")),
                    "esokHari": {
                        "detakIstirahat":
                            esok["detakIstirahat"] if esok else None,
                        "bbTertinggi":
                            esok["bbTertinggi"] if esok else None}}})

    # pola-baru: pola terbit blok penghubung kejadian run ini.
    for p in ((snap or {}).get("penghubungKejadian") or {}).get(
            "pola") or []:
        peristiwa.append({
            "kunci": f"pola:{p.get('id')}", "jenis": "pola-baru",
            "tanggal": None,
            "fakta": {"id": p.get("id"),
                      "kekuatan": p.get("kekuatan"),
                      "jumlahPasangan": p.get("jumlahPasangan"),
                      "kutipan": p.get("kutipan")}})

    peristiwa.sort(key=lambda e: (e["jenis"], str(e["tanggal"] or ""),
                                  e["kunci"]))
    return peristiwa


# ------------------------------------------------------------ analisis

def _zona_detak(detail, hr_maks):
    """Bagian catatan detak per zona dari seri rincian aktivitas.
    Dinyatakan sebagai bagian titik catatan, bukan menit pasti."""
    series = (detail or {}).get("series") or []
    hrs = [p.get("hr") for p in series
           if isinstance(p, dict) and p.get("hr")]
    if len(hrs) < MIN_TITIK_ZONA or not hr_maks:
        return None
    hitung = [0] * len(ZONA_DETAK)
    for hr in hrs:
        fraksi = hr / float(hr_maks)
        for i, (batas, _label) in enumerate(ZONA_DETAK):
            if batas is None or fraksi < batas:
                hitung[i] += 1
                break
    zona = [{"label": ZONA_DETAK[i][1],
             "persen": _r1(100.0 * c / len(hrs))}
            for i, c in enumerate(hitung)]
    dominan = max(zona, key=lambda z: z["persen"])
    return {"jumlahTitik": len(hrs), "zona": zona,
            "zonaDominan": dominan["label"],
            "persenDominan": dominan["persen"]}
