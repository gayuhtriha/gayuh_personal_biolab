#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-74 tahap bayangan (D164-G) — Konteks terkonfirmasi sebagai
peubah penjelas (besaran yang diuji hubungannya) di mesin pola,
MODE BAYANGAN PENUH.

LATAR (riset Logger Konteks Chat 2026-12-04, dokumen
docs/research/RISET_LOGGER_KONTEKS_CHAT_2026-12-04.md Bagian 4):
konteks harian user yang tersimpan di tabel `life_events`
(jurnal konteks harian di basis data riwayat) dapat menjadi
kandidat peubah penjelas: hari berlabel kelas X membentuk dua
tumpukan — hari-dengan-X dan hari-tanpa-X — dan kode menghitung
perbedaan luaran (tidur malam sesudahnya, HRV (variabilitas
detak jantung), detak istirahat, Body Battery (skor energi
tubuh Garmin), langkah, stres) antar-tumpukan dengan bentuk
uji kelompok yang sama seperti pola keluarga W.

BATAS KERAS (pola bayangan proyek — CUSUM/ESS/POLA_BAYANGAN):
- Modul ini HANYA membaca history.db (dibuka read-only) dan
  menulis docs/learning/KONTEKS_BAYANGAN.json. Tidak menulis
  snapshot, tidak mengubah vonis/terbit pola apa pun, tidak
  dipanggil jalur sinkron.
- TIDAK ADA vonis gerbang di sini: keluaran murni deskriptif
  (jumlah hari, median dua tumpukan, selisih median, rho
  Spearman indikator) untuk kelas yang mencapai ambang data.
  Penerbitan korelasi konteks adalah PERLU KEPUTUSAN dan
  WAJIB menunggu SI-36 (anggaran uji berganda gabungan lintas
  keluarga) diputuskan + koreksi SI-32 (ukuran sampel efektif)
  diterapkan — dinyatakan eksplisit di keluaran.
- Bahasa hasil selalu "berkaitan", tidak pernah
  "menyebabkan" (disiplin bahasa kausal proyek).
- Penilaian awal model ("bobot pengaruh") TIDAK dipakai di
  sini selain urutan pemrosesan kelas; ia tidak disimpan dan
  tidak ditampilkan sebagai angka (vonis riset Bagian 4.1).

AMBANG DATA (riset Bagian 4.3, dinyatakan sebelum hitung):
satu kelas layak dihitung deskriptifnya bila punya
>= AMBANG_KEJADIAN hari kejadian dan >= AMBANG_PEMBANDING
hari pembanding pada luaran itu. Di bawah ambang: status
BELUM_CUKUP_DATA dengan hitungan apa adanya — tidak ada
angka perbedaan yang ditampilkan, dalam label selembut
apa pun (vonis negatif riset butir 5).

KEADAAN DATA SAAT MODUL DIBANGUN (2026-12-04): life_events
= 0 baris. Hasil sah atas data nyata karenanya adalah
"substrat siap, belum dapat dihitung — menunggu data
konteks pertama". Kebenaran jalur hitung dibuktikan lewat
UJI SINTETIS berlabel jelas (basis data sementara berisi
data buatan berpola tanam; tidak menyentuh history.db).

PEMETAAN preset life_events -> kelas taksonomi riset:
  sakit -> gejala_badan; perjalanan -> perjalanan;
  kerja_larut -> beban_kerja; kafein_sore + makan_larut ->
  konsumsi; tidur_siang + tenis_malam -> perilaku_tidur;
  catatan_bebas -> lainnya. perasaan_pagi BUKAN kelas
  konteks (ia saluran persepsi — dipakai SI-75).
  SI-72 (D167-G, keputusan user 2026-12-04): empat kelas
  yang semula tanpa preset (peristiwa_emosi, obat_suplemen,
  lingkungan, sosial) kini punya preset berjalan (config
  v9) dan ikut terpetakan di sini — KELAS_TANPA_PRESET
  kosong sejak logger hidup.
"""
import json
import math
import sqlite3
import statistics
import tempfile
from datetime import date, timedelta
from pathlib import Path

VERSI = 1
AMBANG_KEJADIAN = 8
AMBANG_PEMBANDING = 20

AKAR = Path(__file__).resolve().parent
SUBSTRAT = AKAR / "docs" / "learning" / "KONTEKS_BAYANGAN.json"

PETA_PRESET_KELAS = {
    "sakit": "gejala_badan",
    "perjalanan": "perjalanan",
    "kerja_larut": "beban_kerja",
    "kafein_sore": "konsumsi",
    "makan_larut": "konsumsi",
    "tidur_siang": "perilaku_tidur",
    "tenis_malam": "perilaku_tidur",
    "peristiwa_emosi": "peristiwa_emosi",
    "obat_suplemen": "obat_suplemen",
    "lingkungan": "lingkungan",
    "sosial": "sosial",
    "catatan_bebas": "lainnya",
}
# SI-72 (D167-G): keempat kelas ini kini PUNYA preset berjalan
# (config v9) — daftar tanpa-preset kosong sejak logger hidup.
KELAS_TANPA_PRESET = ()

# Luaran: (kunci, label awam, kolom daily, geser hari dari
# tanggal kejadian, satuan, pembagi)
LUARAN = (
    ("tidur_malam_sesudah_jam", "Tidur malam sesudahnya (jam)",
     "sleep_seconds", 1, "jam", 3600.0),
    ("hrv_malam_sesudah", "HRV malam sesudahnya (ms)",
     "hrv_last_night", 1, "ms", 1.0),
    ("rhr_esok", "Detak istirahat esok (bpm)",
     "resting_hr", 1, "bpm", 1.0),
    ("bb_puncak_esok", "Body Battery puncak esok",
     "bb_max", 1, "poin", 1.0),
    ("langkah_esok", "Langkah esok",
     "steps", 1, "langkah", 1.0),
    ("stres_hari_itu", "Stres rata-rata hari itu",
     "stress_avg", 0, "poin", 1.0),
    ("langkah_hari_itu", "Langkah hari itu",
     "steps", 0, "langkah", 1.0),
)


def _r2(x):
    return None if x is None else round(float(x), 2)


def _geser(tgl, hari):
    y, m, d = (int(p) for p in tgl.split("-"))
    return (date(y, m, d) + timedelta(days=hari)).isoformat()


def _spearman(xs, ys):
    """Spearman murni pustaka standar (bentuk yang sama
    dengan penghubung_kejadian._spearman). None bila tak
    terhitung (n < 3 atau seri tetap)."""
    pasangan = [(x, y) for x, y in zip(xs, ys)
                if x is not None and y is not None]
    if len(pasangan) < 3:
        return None

    def ranks(vals):
        urut = sorted(range(len(vals)), key=lambda i: vals[i])
        r = [0.0] * len(vals)
        i = 0
        while i < len(urut):
            j = i
            while j + 1 < len(urut) \
                    and vals[urut[j + 1]] == vals[urut[i]]:
                j += 1
            rata = (i + j) / 2.0 + 1.0
            for k in range(i, j + 1):
                r[urut[k]] = rata
            i = j + 1
        return r

    rx = ranks([p[0] for p in pasangan])
    ry = ranks([p[1] for p in pasangan])
    mx = statistics.fmean(rx)
    my = statistics.fmean(ry)
    pembilang = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    penyebut = math.sqrt(
        sum((a - mx) ** 2 for a in rx)
        * sum((b - my) ** 2 for b in ry))
    if penyebut == 0:
        return None
    return pembilang / penyebut


def seri_harian(conn):
    """{tanggal: {kolom: nilai}} dari tabel daily."""
    kolom = {l[2] for l in LUARAN} | {"steps"}
    sql = "SELECT date, " + ", ".join(sorted(kolom)) + " FROM daily"
    out = {}
    for baris in conn.execute(sql):
        d = dict(baris)
        out[d.pop("date")] = d
    return out


def tanggal_kelas(conn):
    """{kelas: set(tanggal)} dari life_events menurut peta
    preset berjalan. Mengembalikan juga hitungan mentah."""
    hasil = {}
    mentah = {}
    try:
        baris = conn.execute(
            "SELECT tanggal, tipe_event FROM life_events"
        ).fetchall()
    except sqlite3.Error:
        baris = []
    for b in baris:
        d = dict(b)
        mentah[d["tipe_event"]] = mentah.get(d["tipe_event"], 0) + 1
        kelas = PETA_PRESET_KELAS.get(d["tipe_event"])
        if kelas:
            hasil.setdefault(kelas, set()).add(d["tanggal"])
    return hasil, mentah


def hitung_kelas(tgl_kelas, seri):
    """Hitungan bayangan satu kelas atas seri harian.
    tgl_kelas: set tanggal kejadian. Mengembalikan dict
    deskriptif per luaran + status ambang."""
    semua_tanggal = sorted(seri)
    per_luaran = {}
    layak_semua = True
    for kunci, label, kolom, geser, satuan, bagi in LUARAN:
        nilai_kejadian, nilai_banding = [], []
        indikator, nilai_s = [], []
        for t in semua_tanggal:
            target = _geser(t, geser)
            v = seri.get(target, {}).get(kolom)
            if v is None:
                continue
            v = v / bagi
            if t in tgl_kelas:
                nilai_kejadian.append(v)
                indikator.append(1.0)
            else:
                nilai_banding.append(v)
                indikator.append(0.0)
            nilai_s.append(v)
        nk, nb = len(nilai_kejadian), len(nilai_banding)
        layak = nk >= AMBANG_KEJADIAN and nb >= AMBANG_PEMBANDING
        entri = {
            "label": label, "satuan": satuan,
            "n_kejadian": nk, "n_pembanding": nb,
            "layak_hitung": layak,
        }
        if layak:
            med_k = statistics.median(nilai_kejadian)
            med_b = statistics.median(nilai_banding)
            entri.update({
                "median_kejadian": _r2(med_k),
                "median_pembanding": _r2(med_b),
                "selisih_median": _r2(med_k - med_b),
                "spearman_indikator": _r2(
                    _spearman(indikator, nilai_s)),
                "catatan_bahasa": (
                    "deskriptif bayangan — berkaitan, bukan "
                    "menyebabkan; bukan vonis gerbang"),
            })
        else:
            layak_semua = False
        per_luaran[kunci] = entri
    return {
        "n_hari_kejadian_unik": len(tgl_kelas),
        "status": ("LAYAK_DIHITUNG_DESKRIPTIF" if layak_semua
                   else "BELUM_CUKUP_DATA"),
        "luaran": per_luaran,
    }


def hitung_semua(conn):
    """Hitungan bayangan atas koneksi basis data (nyata
    atau sintetis — pemanggil yang melabeli)."""
    seri = seri_harian(conn)
    per_kelas, mentah = tanggal_kelas(conn)
    kelas = {}
    for nama in sorted(set(PETA_PRESET_KELAS.values())):
        kelas[nama] = hitung_kelas(per_kelas.get(nama, set()), seri)
    return {
        "n_hari_daily": len(seri),
        "n_entri_life_events": sum(mentah.values()),
        "entri_per_preset": mentah,
        "kelas": kelas,
        "kelas_tanpa_preset_berjalan": {
            k: "TANPA_PRESET_BERJALAN — menunggu SI-72"
            for k in KELAS_TANPA_PRESET},
    }


# ------------------------------------------------ uji sintetis

def _db_sintetis():
    """Basis data sementara SINTETIS berlabel jelas: 60 hari
    harian buatan; kelas gejala_badan (preset sakit) ditanam
    pada 10 hari dengan tidur malam sesudahnya tepat 1,2 jam
    lebih pendek. Membuktikan jalur hitung SI-74 bekerja
    TANPA menyentuh history.db nyata."""
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute(
        "CREATE TABLE daily (date TEXT, sleep_seconds REAL,"
        " hrv_last_night REAL, resting_hr REAL, bb_max REAL,"
        " steps REAL, stress_avg REAL)")
    conn.execute(
        "CREATE TABLE life_events (id INTEGER PRIMARY KEY,"
        " tanggal TEXT, tipe_event TEXT, label TEXT,"
        " nilai_angka REAL, catatan TEXT,"
        " kecualikan_baseline INTEGER, sumber TEXT,"
        " created_at TEXT)")
    awal = date(2026, 1, 1)
    hari_sakit = {5, 12, 19, 26, 33, 40, 47, 52, 55, 58}
    for i in range(60):
        t = awal + timedelta(days=i)
        # tidur malam yang TERCATAT pada tanggal t adalah
        # luaran "malam sesudahnya" bagi kejadian tanggal t-1
        tidur = 7.5 * 3600
        if (i - 1) in hari_sakit:
            tidur -= 1.2 * 3600
        conn.execute(
            "INSERT INTO daily VALUES (?,?,?,?,?,?,?)",
            (t.isoformat(), tidur, 80.0, 52.0, 85.0, 8000.0,
             25.0))
        if i in hari_sakit:
            conn.execute(
                "INSERT INTO life_events (tanggal, tipe_event,"
                " label, catatan, kecualikan_baseline, sumber,"
                " created_at) VALUES (?,?,?,?,?,?,?)",
                (t.isoformat(), "sakit", "Sakit",
                 "SINTETIS — uji jalur hitung SI-74", 1,
                 "uji_sintetis", "2026-01-01T00:00:00+07:00"))
    conn.commit()
    return conn


def uji_sintetis():
    """Jalankan hitung_semua atas data sintetis dan periksa
    efek tanam terbaca. Mengembalikan dict hasil uji."""
    conn = _db_sintetis()
    try:
        hasil = hitung_semua(conn)
    finally:
        conn.close()
    g = hasil["kelas"]["gejala_badan"]
    tidur = g["luaran"]["tidur_malam_sesudah_jam"]
    lolos = (
        g["status"] == "LAYAK_DIHITUNG_DESKRIPTIF"
        and tidur["n_kejadian"] == 10
        and tidur["selisih_median"] is not None
        and abs(tidur["selisih_median"] - (-1.2)) <= 0.35)
    return {
        "label": "SINTETIS — data buatan berpola tanam, "
                 "BUKAN data user",
        "efek_tanam": "tidur malam sesudah hari sakit "
                      "1,2 jam lebih pendek pada 10 dari "
                      "60 hari buatan",
        "status_kelas_gejala": g["status"],
        "tidur_malam_sesudah": tidur,
        "jalur_hitung_terbukti": bool(lolos),
    }


def main():
    db = AKAR / "history.db"
    conn = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        nyata = hitung_semua(conn)
    finally:
        conn.close()
    ada_kelas_layak = any(
        k["status"] == "LAYAK_DIHITUNG_DESKRIPTIF"
        for k in nyata["kelas"].values())
    substrat = {
        "versi": VERSI,
        "si": "SI-74",
        "mode": "BAYANGAN PENUH — tidak terbit, tidak masuk "
                "gerbang resmi; penerbitan menunggu SI-36 "
                "(anggaran uji gabungan) + SI-32 (koreksi ESS) "
                "dan keputusan user",
        "ambang": {"kejadian_min": AMBANG_KEJADIAN,
                   "pembanding_min": AMBANG_PEMBANDING},
        "data_nyata": nyata,
        "status_data_nyata": (
            "ADA_KELAS_LAYAK" if ada_kelas_layak else
            "SUBSTRAT_SIAP_BELUM_DAPAT_DIHITUNG — life_events "
            "belum berisi entri konteks terkonfirmasi; "
            "menunggu data konteks pertama (lewat SI-72/SI-39 "
            "bila diputuskan user)"),
        "uji_sintetis": uji_sintetis(),
    }
    SUBSTRAT.write_text(
        json.dumps(substrat, indent=2, ensure_ascii=False)
        + "\n", encoding="utf-8")
    print(json.dumps({
        "substrat": str(SUBSTRAT),
        "status_data_nyata": substrat["status_data_nyata"],
        "n_entri_life_events": nyata["n_entri_life_events"],
        "uji_sintetis_lolos": substrat["uji_sintetis"]
        ["jalur_hitung_terbukti"],
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
