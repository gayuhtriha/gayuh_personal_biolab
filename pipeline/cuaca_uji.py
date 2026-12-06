#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Uji Cuaca Malam — hubungan cuaca luar malam dengan tidur user
(Gelombang Cuaca Graph, mengikuti docs/research/
RISET_KAUSALITAS_FAKTOR_LUAR.md Kandidat 1 + standar uji proyek).

Gabungan data:
- Agregat malam per tanggal tidur dari cuaca_konteks
  (suhuMinMalamC, kelembapanRataMalamPersen, ...).
- Baris `daily` tanggal yang sama: durasi tidur
  (sleep_seconds/3600), skor tidur, HRV malam sama
  (hrv_last_night — malam yang sama dengan durasi itu, semantik
  penghubung_kejadian), dan detak jantung istirahat HARI
  BERIKUTNYA (resting_hr tanggal D+1) sebagai "detak pagi
  sesudah malam itu" mengikuti instruksi gelombang ini —
  pergeseran tanggal dinyatakan eksplisit di setiap hasil uji
  RHR (field `geserTanggalHasil`).

Uji per hubungan:
- Spearman peringkat (implementasi peringkat rata-rata sendiri,
  pola penghubung_kejadian — tanpa ketergantungan scipy).
- Perbandingan kelompok sepertiga terpanas vs sepertiga
  terdingin menurut prediktor: n per kelompok, nilai tengah
  (median) hasil per kelompok, selisih median, dan uji
  peringkat Mann-Whitney (statistik U + pendekatan normal
  untuk nilai p dua sisi sebagai pelaporan; arah U wajib
  searah dengan selisih median dan tanda rho).

AMBANG TERBIT (semua wajib; konstanta bernama):
- pasangan n >= MIN_PASANGAN (20)
- |rho| >= MIN_RHO (0,30)
- n per kelompok sepertiga >= MIN_PER_KELOMPOK (8)
- |selisih median kelompok| >= ambang praktis per hasil
  (AMBANG_PRAKTIS: tidur 0,3 jam; HRV 3 ms; RHR 1 bpm;
  skor tidur 5 poin — dari rancangan riset)
- arah kelompok searah rho & selisih median.

CEK PERANCU WAJIB (hasilnya dilaporkan, dan pola hanya disebut
"tahan perancu" bila tetap lolos ambang yang sama pada kedua
pemeriksaan):
(a) tanpa malam tenis Selasa — malam yang dikeluarkan adalah
    malam tanggal tidur D di mana hari sebelumnya (D-1, hari
    Selasa) ada aktivitas tenis di tabel activities (malam
    sesudah hari tenis Selasa);
(b) hanya bulan November 2026 (bulan terlengkap) — pasangan
    dengan tanggal tidur di bulan itu saja.

Hari berjalan / malam tanpa nilai tidur/HRV: hanya pasangan
dengan kedua nilai non-null yang masuk; n persis dilaporkan
per uji. Tidak ada pasangan yang diisi tebakan.
"""
import math
import statistics
from datetime import date, timedelta

MIN_PASANGAN = 20
MIN_RHO = 0.30
MIN_PER_KELOMPOK = 8
AMBANG_PRAKTIS = {
    "durasiTidurJam": 0.3,
    "hrvMalam": 3.0,
    "skorTidur": 5.0,
    "rhrPagiBerikut": 1.0,
}
SATUAN_HASIL = {
    "durasiTidurJam": "jam", "hrvMalam": "ms",
    "skorTidur": "poin", "rhrPagiBerikut": "bpm",
}

# Definisi uji: (id, prediktor di agregat malam, hasil, label)
DEFINISI_UJI = [
    ("suhuMin-vs-durasiTidur", "suhuMinMalamC", "durasiTidurJam",
     "Suhu minimum malam (luar) vs durasi tidur malam itu"),
    ("suhuMin-vs-hrvMalam", "suhuMinMalamC", "hrvMalam",
     "Suhu minimum malam (luar) vs HRV malam yang sama"),
    ("suhuMin-vs-skorTidur", "suhuMinMalamC", "skorTidur",
     "Suhu minimum malam (luar) vs skor tidur malam itu"),
    ("kelembapan-vs-durasiTidur", "kelembapanRataMalamPersen",
     "durasiTidurJam",
     "Kelembapan rata-rata malam (luar) vs durasi tidur malam itu"),
    ("kelembapan-vs-hrvMalam", "kelembapanRataMalamPersen", "hrvMalam",
     "Kelembapan rata-rata malam (luar) vs HRV malam yang sama"),
    ("suhuMin-vs-rhrPagiBerikut", "suhuMinMalamC", "rhrPagiBerikut",
     "Suhu minimum malam (luar) vs detak jantung istirahat hari "
     "berikutnya"),
]


def _r2(x):
    return None if x is None else round(float(x), 2)


def spearman(xs, ys):
    """Korelasi peringkat Spearman (peringkat rata-rata untuk
    nilai kembar) — implementasi sendiri, pola
    penghubung_kejadian._spearman."""
    n = len(xs)
    if n < 3:
        return None

    def ranks(vals):
        order = sorted(range(n), key=lambda i: vals[i])
        r = [0.0] * n
        i = 0
        while i < n:
            j = i
            while j + 1 < n and vals[order[j + 1]] == vals[order[i]]:
                j += 1
            avg = (i + j) / 2.0 + 1.0
            for k in range(i, j + 1):
                r[order[k]] = avg
            i = j + 1
        return r

    rx, ry = ranks(xs), ranks(ys)
    mx, my = statistics.fmean(rx), statistics.fmean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx)
                    * sum((b - my) ** 2 for b in ry))
    if den == 0:
        return None
    return num / den


def mann_whitney(a, b):
    """Uji peringkat Mann-Whitney dua kelompok.
    Mengembalikan {U, UMin, z, pDuaSisi}: U untuk kelompok a
    (jumlah peringkat a dikurangi n_a(n_a+1)/2, peringkat
    rata-rata untuk kembar), z pendekatan normal tanpa koreksi
    kembar (pelaporan), p dua sisi dari z. (None bila salah satu
    kelompok kosong.)"""
    if not a or not b:
        return None
    gabungan = [(v, 0) for v in a] + [(v, 1) for v in b]
    gabungan.sort(key=lambda x: x[0])
    peringkat = [0.0] * len(gabungan)
    i = 0
    while i < len(gabungan):
        j = i
        while j + 1 < len(gabungan) \
                and gabungan[j + 1][0] == gabungan[i][0]:
            j += 1
        avg = (i + j) / 2.0 + 1.0
        for k in range(i, j + 1):
            peringkat[k] = avg
        i = j + 1
    na, nb = len(a), len(b)
    jumlah_a = sum(p for p, (_, g) in zip(peringkat, gabungan)
                   if g == 0)
    u_a = jumlah_a - na * (na + 1) / 2.0
    u_b = na * nb - u_a
    mean_u = na * nb / 2.0
    sd_u = math.sqrt(na * nb * (na + nb + 1) / 12.0)
    z = (u_a - mean_u) / sd_u if sd_u > 0 else 0.0
    # p dua sisi dari z (fungsi error komplementer).
    p = math.erfc(abs(z) / math.sqrt(2.0))
    return {"U": _r2(u_a), "UkelompokLain": _r2(u_b),
            "z": _r2(z), "pDuaSisi": round(p, 4)}


def _kelompok_sepertiga(pasangan):
    """(kelompok rendah, kelompok tinggi) menurut prediktor:
    sepertiga terbawah vs sepertiga teratas dari pasangan yang
    SUDAH terurut prediktor menaik. Ukuran kelompok =
    floor(n/3); sisa tengah tidak dipakai."""
    terurut = sorted(pasangan, key=lambda p: p[1])
    k = len(terurut) // 3
    if k == 0:
        return [], []
    return terurut[:k], terurut[-k:]


def nilai_uji(pasangan, metrik_hasil):
    """Nilai lengkap satu hubungan dari daftar pasangan
    (tanggal, prediktor, hasil) — pasangan None sudah disaring
    pemanggil. Mengembalikan dict hasil uji (tanpa id/label)."""
    pasangan = [p for p in pasangan if p[1] is not None
                and p[2] is not None]
    n = len(pasangan)
    rho = spearman([p[1] for p in pasangan],
                   [p[2] for p in pasangan]) if n >= 3 else None
    rendah, tinggi = _kelompok_sepertiga(pasangan)
    hasil_rendah = [p[2] for p in rendah]
    hasil_tinggi = [p[2] for p in tinggi]
    med_rendah = statistics.median(hasil_rendah) if hasil_rendah else None
    med_tinggi = statistics.median(hasil_tinggi) if hasil_tinggi else None
    selisih = (med_tinggi - med_rendah) if (
        med_rendah is not None and med_tinggi is not None) else None
    mw = mann_whitney(hasil_tinggi, hasil_rendah)
    ambang = AMBANG_PRAKTIS[metrik_hasil]
    # Arah kelompok searah: tanda selisih median == tanda rho,
    # dan U kelompok tinggi berada di sisi yang sama (U > n1*n2/2
    # bila selisih > 0).
    searah = False
    if rho is not None and selisih is not None and mw is not None \
            and selisih != 0 and rho != 0:
        sisi_u = mw["U"] - len(hasil_tinggi) * len(hasil_rendah) / 2.0
        searah = ((selisih > 0) == (rho > 0)
                  and (selisih > 0) == (sisi_u > 0))
    alasan = []
    if n < MIN_PASANGAN:
        alasan.append(f"n {n} < {MIN_PASANGAN}")
    if rho is None or abs(rho) < MIN_RHO:
        alasan.append(f"|rho| {_r2(rho)} < {MIN_RHO}")
    if len(rendah) < MIN_PER_KELOMPOK or len(tinggi) < MIN_PER_KELOMPOK:
        alasan.append(
            f"n kelompok {len(rendah)}/{len(tinggi)} ada yang "
            f"< {MIN_PER_KELOMPOK}")
    if selisih is None or abs(selisih) < ambang:
        alasan.append(
            f"|selisih median| {_r2(selisih)} < ambang praktis "
            f"{ambang} ({metrik_hasil})")
    if not searah:
        alasan.append("arah kelompok tidak searah rho/selisih median")
    contoh = [p[0] for p in sorted(pasangan, key=lambda p: p[1])[:3]]
    return {
        "n": n,
        "rho": _r2(rho),
        "kelompokRendah": {"n": len(rendah),
                           "nilaiTengahHasil": _r2(med_rendah)},
        "kelompokTinggi": {"n": len(tinggi),
                           "nilaiTengahHasil": _r2(med_tinggi)},
        "selisihNilaiTengah": _r2(selisih),
        "ambangPraktis": ambang,
        "satuanHasil": SATUAN_HASIL[metrik_hasil],
        "mannWhitney": mw,
        "arahSearah": searah,
        "lolosAmbang": not alasan,
        "alasanDitahan": alasan,
        "contohTanggalPrediktorRendah": contoh,
    }


def bangun_pasangan(conn, per_tanggal):
    """Pasangan per tanggal tidur dari daily + agregat malam.
    Mengembalikan (baris, tanggal_tenis_selasa_malam) — baris:
    {tanggal, suhuMin, kelembapan, durasiTidurJam, hrvMalam,
    skorTidur, rhrPagiBerikut}; tanggal tenis Selasa malam =
    himpunan tanggal tidur D yang malamnya mengikuti hari
    Selasa beraktivitas tenis (aktivitas tanggal D-1)."""
    daily = {}
    cur = conn.execute(
        "SELECT date, sleep_seconds, sleep_score, hrv_last_night,"
        " resting_hr FROM daily ORDER BY date")
    cols = [d[0] for d in cur.description]
    for row in cur.fetchall():
        daily[row[0]] = dict(zip(cols, row))
    tenis_tanggal = set()
    try:
        for (tgl,) in conn.execute(
                "SELECT DISTINCT substr(start_local, 1, 10)"
                " FROM activities WHERE type IN ('tennis',"
                " 'tennis_v2') AND COALESCE(deleted_in_garmin, 0)"
                " = 0"):
            tenis_tanggal.add(tgl)
    except Exception:
        tenis_tanggal = set()
    baris = []
    malam_tenis_selasa = set()
    malam_tidak_lengkap = []
    for dstr in sorted(daily):
        agg = per_tanggal.get(dstr)
        if agg is None:
            continue
        if agg.get("nJam") is not None and agg["nJam"] < 10:
            # Malam dengan titik jendela tidak lengkap (hari
            # yang gagal ditarik dari arsip) TIDAK masuk uji:
            # agregat parsial akan bias. Dicatat terbuka.
            malam_tidak_lengkap.append(
                {"tanggal": dstr, "nJam": agg["nJam"]})
            continue
        d = daily[dstr]
        besok = (date.fromisoformat(dstr)
                 + timedelta(days=1)).isoformat()
        rhr_besok = (daily.get(besok) or {}).get("resting_hr")
        kemarin = (date.fromisoformat(dstr)
                   - timedelta(days=1))
        if kemarin.weekday() == 1 \
                and kemarin.isoformat() in tenis_tanggal:
            malam_tenis_selasa.add(dstr)
        baris.append({
            "tanggal": dstr,
            "suhuMinMalamC": agg.get("suhuMinMalamC"),
            "kelembapanRataMalamPersen": agg.get(
                "kelembapanRataMalamPersen"),
            "durasiTidurJam": (None if d["sleep_seconds"] is None
                               else d["sleep_seconds"] / 3600.0),
            "hrvMalam": d["hrv_last_night"],
            "skorTidur": (None if d["sleep_score"] is None
                          else float(d["sleep_score"])),
            "rhrPagiBerikut": (None if rhr_besok is None
                               else float(rhr_besok)),
        })
    return baris, malam_tenis_selasa, malam_tidak_lengkap


def uji_semua(conn, per_tanggal):
    """Hasil uji lengkap: per hubungan nilai utama + dua cek
    perancu + putusan akhir (lolos semua ambang & tahan perancu).
    Mengembalikan dict siap terbit (hasil file / blok snapshot).
    """
    baris, malam_tenis, malam_tidak_lengkap = bangun_pasangan(
        conn, per_tanggal)

    def pasangan_dari(rows, kunci_pred, kunci_hasil):
        return [(r["tanggal"], r.get(kunci_pred), r.get(kunci_hasil))
                for r in rows]

    tanpa_tenis = [r for r in baris
                   if r["tanggal"] not in malam_tenis]
    november = [r for r in baris
                if r["tanggal"].startswith("2026-11")]
    hasil = []
    for uid, kunci_pred, kunci_hasil, label in DEFINISI_UJI:
        utama = nilai_uji(pasangan_dari(baris, kunci_pred, kunci_hasil),
                          kunci_hasil)
        cek_tenis = nilai_uji(
            pasangan_dari(tanpa_tenis, kunci_pred, kunci_hasil),
            kunci_hasil)
        cek_nov = nilai_uji(
            pasangan_dari(november, kunci_pred, kunci_hasil),
            kunci_hasil)
        tahan = bool(utama["lolosAmbang"] and cek_tenis["lolosAmbang"]
                     and cek_nov["lolosAmbang"])
        hasil.append({
            "id": uid, "label": label,
            "prediktor": kunci_pred, "hasilMetrik": kunci_hasil,
            "geserTanggalHasil": (
                "resting_hr tanggal D+1" if kunci_hasil
                == "rhrPagiBerikut" else "tanggal D yang sama"),
            "utama": utama,
            "cekPerancuTanpaMalamTenisSelasa": {
                "jumlahMalamDikeluarkan": len(malam_tenis),
                "tanggalDikeluarkan": sorted(malam_tenis),
                **cek_tenis},
            "cekPerancuDalamBulanNovember": cek_nov,
            "lolosSemua": bool(utama["lolosAmbang"]),
            "tahanPerancu": tahan,
            "terbit": tahan,
        })
    terbit = [h for h in hasil if h["terbit"]]
    return {
        "versi": 1,
        "ambang": {"minPasangan": MIN_PASANGAN, "minRho": MIN_RHO,
                   "minPerKelompok": MIN_PER_KELOMPOK,
                   "ambangPraktis": dict(AMBANG_PRAKTIS)},
        "jumlahMalamBerdatanCuaca": len(baris),
        "malamDikeluarkanTidakLengkap": malam_tidak_lengkap,
        "jumlahMalamTenisSelasa": len(malam_tenis),
        "tanggalMalamTenisSelasa": sorted(malam_tenis),
        "jumlahDiuji": len(hasil),
        "jumlahTerbit": len(terbit),
        "hasil": hasil,
    }


KATA_WAJIB_CUACA = "pola yang berulang di datamu"
TEKS_KONTEKS_LITERATUR = (
    "Dalam studi populasi sangat besar (lebih dari 7 juta "
    "malam dari puluhan ribu pemakai gelang di banyak negara), "
    "malam luar yang lebih panas berkaitan dengan tidur yang "
    "lebih pendek, terutama karena waktu mulai tidur tertunda. "
    "Itu berlaku umum dari literatur — bukan pola personalmu.")


def blok_konteks_dari_hasil(hasil_uji, provenance=None):
    """Blok `konteksCuaca` untuk kartuHarian dari hasil uji +
    provenance dataset. Dua status jujur:
    - 'pola-personal' bila ada hubungan terbit (lolos semua
      ambang + tahan kedua cek perancu): pola ditulis dengan
      kata wajib + n + contoh tanggal;
    - 'konteks-literatur' bila tidak ada yang terbit: hanya
      konteks umum berlabel literatur + ringkasan angka uji
      yang ditahan. Atribusi Open-Meteo selalu ada."""
    prov = provenance or {}
    ringkasan = []
    for h in (hasil_uji or {}).get("hasil") or []:
        u = h.get("utama") or {}
        ringkasan.append({
            "id": h.get("id"), "label": h.get("label"),
            "rho": u.get("rho"), "n": u.get("n"),
            "selisihNilaiTengah": u.get("selisihNilaiTengah"),
            "satuanHasil": u.get("satuanHasil"),
            "lolosAmbangUtama": bool(u.get("lolosAmbang")),
            "tahanPerancu": bool(h.get("tahanPerancu")),
            "terbit": bool(h.get("terbit"))})
    pola = []
    for h in (hasil_uji or {}).get("hasil") or []:
        if not h.get("terbit"):
            continue
        u = h["utama"]
        contoh = ", ".join(u.get("contohTanggalPrediktorRendah")
                           or [])
        pola.append({
            "id": h["id"],
            "teks": (
                f"Ini {KATA_WAJIB_CUACA}: {h['label']} — "
                f"kekuatan peringkat {_r2(u.get('rho'))}, selisih "
                f"nilai tengah kelompok sepertiga "
                f"{_r2(u.get('selisihNilaiTengah'))} "
                f"{u.get('satuanHasil')} (dari {u.get('n')} "
                f"pasangan malam; contoh tanggal: {contoh})."),
            "rho": u.get("rho"), "n": u.get("n"),
            "selisihNilaiTengah": u.get("selisihNilaiTengah"),
            "satuanHasil": u.get("satuanHasil"),
            "contohTanggal": u.get("contohTanggalPrediktorRendah")
            or []})
    blok = {
        "atribusi": prov.get("atribusi") or (
            "Cuaca luar: Open-Meteo ERA5 "
            "(https://open-meteo.com), lisensi CC BY 4.0."),
        "sumber": {
            "nama": prov.get("sumber"),
            "koordinat": prov.get("koordinat"),
            "jendelaMalam": prov.get("jendelaMalam"),
            "waktuTarik": prov.get("waktuTarik"),
            "lisensi": prov.get("lisensi"),
            "catatanProksi": prov.get("catatanProksi")},
        "ringkasanUji": ringkasan,
    }
    if pola:
        blok["status"] = "pola-personal"
        blok["pola"] = pola
        blok["teks"] = (
            "Ada pola cuaca yang terbukti di datamu sendiri "
            "pada ambang proyek dan tahan cek perancu.")
    else:
        blok["status"] = "konteks-literatur"
        blok["pola"] = []
        blok["teks"] = (
            TEKS_KONTEKS_LITERATUR + " Pada data tidurmu "
            "sendiri, belum ada hubungan cuaca malam yang lolos "
            "semua ambang proyek dan cek perancu, jadi tidak ada "
            "klaim pola personal yang dibuat.")
        blok["labelSumber"] = "berlaku umum dari literatur"
    return blok
