#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-35 + SI-41 tahap bayangan (D150-G) — dua pertanyaan riset
atas pasangan pola yang ADA, dihitung berdampingan dengan
bentuk mentahnya, MODE BAYANGAN PENUH.

SI-35 (Celah 4 riset; Leota dkk. PNAS 2025 [W7]): pola proyek
selama ini hanya diuji pada NILAI MENTAH. Bingkai kedua —
"menyimpang dari kebiasaan sendiri": nilai hari itu dikurangi
median pribadi 28 hari sebelumnya (jejak ketat: hanya hari
SEBELUM tanggal pasangan, minimum 7 sampel) — tidak pernah
diuji, padahal untuk sistem satu orang bingkai inilah yang
sahih, dan arah hubungan dapat BERBALIK di antara dua
bingkai. Tahap ini menghitung varian deviasi untuk pasangan
pola yang ada (prediktor dan hasil sama-sama dideviasikan;
pola uji-kelompok: prediktor indikator tetap, hasil saja
yang dideviasikan) lalu menilai dengan gerbang statistik
yang sama (periksa_pola.gerbang_dari_pasangan per keluarga
bayangan) TANPA menerbitkan apa pun.

SI-41 (Celah 6 riset): pola proyek distandarkan pada jarak
0/1 hari. Tahap ini menghitung profil kekuatan (rho + selang
Fisher) pada jarak 0, 1, 2, 3 hari untuk pasangan pola utama
— kohort hari prediktor yang SAMA dengan pasangan basis pola
itu, hasil digeser — sebagai lampiran bayangan, agar puncak
efek terlihat. PENERBITAN pola jarak MENUNGGU SI-36
(anggaran uji gabungan; keluarga uji membesar 4x) — dinyatakan
eksplisit di keluaran dan tidak dikerjakan ronde ini.

BATAS KERAS keduanya: bayangan penuh mengikuti pola
CUSUM_BAYANGAN / ESS_BAYANGAN — modul ini HANYA membaca
history.db dan menulis docs/learning/POLA_BAYANGAN.json.
Tidak menulis snapshot, tidak mengubah vonis/terbit, tidak
dipanggil jalur sinkron. Penerbitan varian bingkai (SI-35)
dan pola jarak (SI-41) adalah PERLU KEPUTUSAN.

PASANGAN TIDAK DIDEFINISIKAN ULANG:
- Keluarga P: ditangkap bertanggal dari perhitungan
  penghubung_kejadian sendiri (pembungkus _uji_pasangan).
- Keluarga W: direkonstruksi bertanggal persis konstruksi
  periksa_pola.pasangan_wawasan (termasuk konvensi kelompok
  0,0 = kelompok A / 1,0 = kelompok B dan rata-rata HR
  aktivitas tertimbang durasi) — kesetaraan himpunan pasangan
  per pola dibuktikan tes (T132).
"""
import json
import math
import sqlite3
import statistics
from datetime import date, timedelta
from pathlib import Path

import ess_bayangan as _ess
import periksa_pola as _pp

VERSI = 1
JENDELA_MEDIAN_HARI = 28
MIN_SAMPEL_MEDIAN = 7
LAG_PROFIL = (0, 1, 2, 3)
AMBANG_BERBALIK = 0.20
BEDA_KLASIFIKASI = 0.10

SUBSTRAT = (Path(__file__).resolve().parent.parent / "docs" / "learning"  # WP-3: akar proyek
            / "POLA_BAYANGAN.json")


def _r2(x):
    return None if x is None else round(float(x), 2)


def _geser(tgl, hari):
    y, m, d = (int(p) for p in tgl.split("-"))
    return (date(y, m, d) + timedelta(days=hari)).isoformat()


# ------------------------------------------------ seri dasar

def seri_harian(conn):
    """{tanggal: {kolom harian + turunan}} — derivasi PERSIS
    periksa_pola.pasangan_wawasan: tidur_jam dari
    sleep_seconds; deep_pct = sleep_deep_seconds/sleep_seconds
    dan terjaga_mnt = sleep_awake_seconds/60, keduanya hanya
    bila sleep_seconds terisi."""
    harian = {}
    cur = conn.execute("SELECT * FROM daily ORDER BY date")
    kolom = [c[0] for c in cur.description]
    for baris in cur.fetchall():
        d = dict(zip(kolom, baris))
        d["tidur_jam"] = (d["sleep_seconds"] / 3600.0
                          if d.get("sleep_seconds") else None)
        d["deep_pct"] = d["terjaga_mnt"] = None
        if d.get("sleep_seconds"):
            total = d["sleep_seconds"]
            d["deep_pct"] = (
                d["sleep_deep_seconds"] / total * 100
                if d.get("sleep_deep_seconds") is not None
                else None)
            d["terjaga_mnt"] = (d.get("sleep_awake_seconds")
                                or 0) / 60.0
        harian[d["date"]] = d
    return harian


def seri_aktivitas(conn):
    """{tanggal: {menit, avg_hr_hari, sesi_detail}} — PERSIS
    periksa_pola.pasangan_wawasan: semua baris activities,
    avg_hr_hari tertimbang durasi, sesi_detail per sesi
    {jam, menit}."""
    akt = {}
    try:
        cur = conn.execute(
            "SELECT * FROM activities ORDER BY start_local")
        acols = [c[0] for c in cur.description]
        for baris in cur.fetchall():
            a = dict(zip(acols, baris))
            t = str(a["start_local"])[:10]
            entri = akt.setdefault(
                t, {"menit": 0.0, "hr_tertimbang": 0.0,
                    "sesi_detail": []})
            menit = (a["duration_seconds"] or 0) / 60.0
            entri["menit"] += menit
            if a.get("avg_hr"):
                entri["hr_tertimbang"] += a["avg_hr"] * menit
            entri["sesi_detail"].append(
                {"jam": int(str(a["start_local"])[11:13]),
                 "menit": menit})
    except sqlite3.Error:
        pass
    for e in akt.values():
        e["avg_hr_hari"] = (e["hr_tertimbang"] / e["menit"]
                            if e["menit"] else None)
    return akt


def bangun_seri(conn):
    """Semua seri bernama untuk bingkai deviasi + profil lag:
    {nama_seri: {tanggal: nilai|None}}. menit_aktivitas hanya
    terisi pada hari beraktivitas (None selain itu);
    beban2hari memakai menit 0,0 untuk hari tanpa aktivitas,
    persis konstruksi W14 resmi."""
    import penghubung_kejadian as pk
    harian = seri_harian(conn)
    akt = seri_aktivitas(conn)
    daily_pk, act_total, act_raket, _n, _dik = pk._load(conn)
    tanggal = sorted(harian)
    seri = {}
    kolom = ("resting_hr", "hrv_last_night", "sleep_score",
             "stress_avg", "stress_max", "steps", "bb_drained",
             "bb_min", "bb_max", "bb_charged", "tidur_jam",
             "deep_pct", "terjaga_mnt", "respirasi_tidur",
             "sleep_avg_spo2", "intensity_total")
    for k in kolom:
        seri[k] = {t: harian[t].get(k) for t in tanggal}
    seri["act_total"] = {t: float(act_total.get(t, 0.0))
                         for t in tanggal}
    seri["act_raket"] = {t: float(act_raket.get(t, 0.0))
                         for t in tanggal}
    seri["larut"] = {
        t: pk._start_lateness_hours(
            daily_pk[t]["sleep_start_local"])
        for t in tanggal}
    seri["menit_aktivitas"] = {
        t: (akt[t]["menit"] if t in akt else None)
        for t in tanggal}
    seri["avg_hr_hari"] = {
        t: (akt[t]["avg_hr_hari"] if t in akt else None)
        for t in tanggal}
    menit0 = {t: (akt[t]["menit"] if t in akt else 0.0)
              for t in tanggal}
    seri["beban2hari"] = {
        t: menit0[t] + menit0.get(_geser(t, -1), 0.0)
        for t in tanggal}
    return seri, harian, akt


# --------------------------------------- pasangan W bertanggal

def pasangan_bertanggal_wawasan(conn):
    """Rekonstruksi bertanggal pasangan ke-30 uji W — konstruksi
    PERSIS periksa_pola.pasangan_wawasan, tanggal prediktor
    ditambahkan. Mengembalikan {id: [(tanggal, x, y), ...]}.
    Konvensi kelompok resmi: x = 0,0 kelompok A, 1,0 kelompok
    B."""
    harian = seri_harian(conn)
    akt = seri_aktivitas(conn)
    tanggal = sorted(harian)
    tgl_obj = {t: date.fromisoformat(t) for t in tanggal}
    hasil = {}

    def besok(t):
        return (tgl_obj[t] + timedelta(days=1)).isoformat()

    def kemarin(t):
        return (tgl_obj[t] - timedelta(days=1)).isoformat()

    def ambil(pid, fn_pred, kolom_hasil, lag=0):
        ps = []
        for t in tanggal:
            th = (tgl_obj[t] + timedelta(days=lag)).isoformat()
            if th not in harian:
                continue
            x, y = fn_pred(t), harian[th].get(kolom_hasil)
            if x is not None and y is not None:
                ps.append((t, x, y))
        hasil[pid] = ps

    def kelompok(pid, anggota):
        """anggota: [(tanggal, grup 0/1, nilai)] -> pasangan
        bertanggal apa adanya (urutan tanggal; himpunan
        pasangan sama dengan konstruksi resmi)."""
        hasil[pid] = sorted(anggota, key=lambda p: p[0])

    # W01: hari kerja (A=0) vs akhir pekan (B=1)
    for metrik in ("tidur_jam", "steps", "stress_avg"):
        kelompok(f"W01:{metrik}", [
            (t, 0.0 if tgl_obj[t].weekday() < 5 else 1.0,
             harian[t][metrik])
            for t in tanggal if harian[t][metrik] is not None])
    # W03: berakhir hari lain (A=0) vs Rabu pagi (B=1)
    kelompok("W03", [
        (t, 0.0 if tgl_obj[t].weekday() != 2 else 1.0,
         harian[t]["tidur_jam"])
        for t in tanggal if harian[t]["tidur_jam"] is not None])
    # W04/W04b: sesi utama pagi (A=0) vs sore/malam (B=1) ->
    # tidur malam berikutnya
    for pid, kol in (("W04", "tidur_jam"),
                     ("W04b", "sleep_score")):
        anggota = []
        for t in tanggal:
            if t not in akt or besok(t) not in harian:
                continue
            utama = max(akt[t]["sesi_detail"],
                        key=lambda s: s["menit"])
            y = harian[besok(t)][kol]
            if y is None:
                continue
            if utama["jam"] < 12:
                anggota.append((t, 0.0, y))
            elif utama["jam"] >= 17:
                anggota.append((t, 1.0, y))
        kelompok(pid, anggota)
    # W15/W15b: sesudah istirahat (A=0) vs sesudah latihan (B=1)
    for pid, kol in (("W15", "menit"), ("W15b", "avg_hr_hari")):
        anggota = []
        for t in tanggal:
            if t not in akt:
                continue
            y = akt[t][kol]
            if kol == "avg_hr_hari" and not y:
                continue
            if kemarin(t) in akt:
                anggota.append((t, 1.0, y))
            elif kemarin(t) in harian:
                anggota.append((t, 0.0, y))
        kelompok(pid, anggota)
    # W17: tren waktu
    for metrik in ("hrv_last_night", "resting_hr", "tidur_jam",
                   "steps", "stress_avg", "respirasi_tidur",
                   "sleep_score"):
        hasil[f"W17:{metrik}"] = [
            (t, float(i), harian[t][metrik])
            for i, t in enumerate(tanggal)
            if harian[t].get(metrik) is not None]
    # Hubungan pasangan
    ambil("W05a", lambda t: harian[t]["respirasi_tidur"],
          "resting_hr")
    ambil("W05b", lambda t: harian[t]["respirasi_tidur"],
          "hrv_last_night")
    ambil("W06a", lambda t: harian[t]["deep_pct"], "sleep_score")
    ambil("W06b", lambda t: harian[t]["deep_pct"],
          "hrv_last_night")
    ambil("W07a", lambda t: harian[t]["terjaga_mnt"],
          "stress_avg")
    ambil("W07b", lambda t: harian[t]["terjaga_mnt"],
          "sleep_score")
    ambil("W08", lambda t: harian[t]["stress_max"], "tidur_jam", 1)
    ambil("W09", lambda t: harian[t]["steps"], "tidur_jam", 1)
    ambil("W10", lambda t: harian[t]["intensity_total"],
          "bb_drained")
    ambil("W11", lambda t: harian[t]["sleep_score"], "stress_avg")
    ambil("W12", lambda t: harian[t]["tidur_jam"], "steps", 1)
    # W13: rata-rata HR aktivitas hari D -> HRV malam D+1
    ps = []
    for t in tanggal:
        if (t in akt and akt[t]["avg_hr_hari"]
                and besok(t) in harian
                and harian[besok(t)]["hrv_last_night"]
                is not None):
            ps.append((t, akt[t]["avg_hr_hari"],
                       harian[besok(t)]["hrv_last_night"]))
    hasil["W13"] = ps
    # W14: beban 2 hari (D-1 + D) -> HRV malam D+1
    ps = []
    for t in tanggal:
        if (besok(t) not in harian
                or harian[besok(t)]["hrv_last_night"] is None):
            continue
        beban = (akt.get(t, {}).get("menit", 0.0)
                 + akt.get(kemarin(t), {}).get("menit", 0.0))
        ps.append((t, beban, harian[besok(t)]["hrv_last_night"]))
    hasil["W14"] = ps
    ambil("W18", lambda t: harian[t]["sleep_avg_spo2"],
          "hrv_last_night")
    ambil("W21", lambda t: harian[t]["tidur_jam"], "bb_min")
    return hasil


# --------------------------------------- spesifikasi pola
# pid -> (seri_prediktor, seri_hasil, lag_basis, jenis)
# jenis: "kontinu" (prediktor + hasil dideviasikan) |
#        "kelompok" (indikator tetap, hasil dideviasikan) |
#        "tren" (prediktor indeks waktu — bingkai deviasi dan
#        profil lag tidak berlaku, dicatat alasannya)
SPESIFIKASI_W = {
    "W01:tidur_jam": (None, "tidur_jam", 0, "kelompok"),
    "W01:steps": (None, "steps", 0, "kelompok"),
    "W01:stress_avg": (None, "stress_avg", 0, "kelompok"),
    "W03": (None, "tidur_jam", 0, "kelompok"),
    "W04": (None, "tidur_jam", 1, "kelompok"),
    "W04b": (None, "sleep_score", 1, "kelompok"),
    "W05a": ("respirasi_tidur", "resting_hr", 0, "kontinu"),
    "W05b": ("respirasi_tidur", "hrv_last_night", 0, "kontinu"),
    "W06a": ("deep_pct", "sleep_score", 0, "kontinu"),
    "W06b": ("deep_pct", "hrv_last_night", 0, "kontinu"),
    "W07a": ("terjaga_mnt", "stress_avg", 0, "kontinu"),
    "W07b": ("terjaga_mnt", "sleep_score", 0, "kontinu"),
    "W08": ("stress_max", "tidur_jam", 1, "kontinu"),
    "W09": ("steps", "tidur_jam", 1, "kontinu"),
    "W10": ("intensity_total", "bb_drained", 0, "kontinu"),
    "W11": ("sleep_score", "stress_avg", 0, "kontinu"),
    "W12": ("tidur_jam", "steps", 1, "kontinu"),
    "W13": ("avg_hr_hari", "hrv_last_night", 1, "kontinu"),
    "W14": ("beban2hari", "hrv_last_night", 1, "kontinu"),
    "W15": (None, "menit_aktivitas", 0, "kelompok"),
    "W15b": (None, "avg_hr_hari", 0, "kelompok"),
    "W18": ("sleep_avg_spo2", "hrv_last_night", 0, "kontinu"),
    "W21": ("tidur_jam", "bb_min", 0, "kontinu"),
}
for _kol in ("hrv_last_night", "resting_hr", "tidur_jam",
             "steps", "stress_avg", "respirasi_tidur",
             "sleep_score"):
    SPESIFIKASI_W[f"W17:{_kol}"] = (None, _kol, 0, "tren")

SPESIFIKASI_P = {
    "P1a": ("tidur_jam", "resting_hr", "kontinu"),
    "P1b": ("tidur_jam", "stress_avg", "kontinu"),
    "P1c": ("tidur_jam", "steps", "kontinu"),
    "P1d": ("tidur_jam", "resting_hr", "kontinu"),
    "P2a": ("tidur_jam", "hrv_last_night", "kontinu"),
    "P2b": ("tidur_jam", "hrv_last_night", "kontinu"),
    "P3a": ("act_total", "hrv_last_night", "kontinu"),
    "P3b": ("act_total", "tidur_jam", "kontinu"),
    "P3c": ("act_total", "resting_hr", "kontinu"),
    "P3d": ("act_raket", "hrv_last_night", "kontinu"),
    "P3e": ("act_raket", "tidur_jam", "kontinu"),
    "P3f": ("act_raket", "resting_hr", "kontinu"),
    "P4a": ("larut", "steps", "kontinu"),
    "P4b": ("larut", "resting_hr", "kontinu"),
    "P6a": ("tidur_jam", "bb_max", "kontinu"),
    "P6b": ("tidur_jam", "bb_charged", "kontinu"),
}


def _lag_basis_p(pid, pasangan, seri_hasil):
    """Turunkan lag basis pola P dari pasangan tertangkapnya
    sendiri: lag L (0/1) yang membuat nilai hasil seri pada
    tanggal prediktor+L sama dengan nilai hasil pasangan untuk
    SEMUA pasangan. None bila tak ada yang cocok penuh."""
    for lag in (0, 1):
        cocok = True
        for t, _x, y in pasangan:
            v = seri_hasil.get(_geser(t, lag))
            if v is None or abs(v - y) > 1e-6:
                cocok = False
                break
        if cocok and pasangan:
            return lag
    return None


def _median_jejak(seri, tanggal):
    """Median nilai seri pada jendela (tanggal-28 hari,
    tanggal) — ketat sebelum tanggal, minimum MIN_SAMPEL_MEDIAN
    sampel bukan-None. None bila sampel kurang."""
    nilai = []
    for k in range(1, JENDELA_MEDIAN_HARI + 1):
        v = seri.get(_geser(tanggal, -k))
        if v is not None:
            nilai.append(v)
    if len(nilai) < MIN_SAMPEL_MEDIAN:
        return None
    return statistics.median(nilai)


def _selang_fisher(rho, n):
    if rho is None or n is None or n <= 3:
        return None
    if abs(rho) >= 1.0:
        return [rho, rho]
    z = math.atanh(rho)
    se = 1.0 / math.sqrt(n - 3.0)
    return [round(math.tanh(z - 1.96 * se), 2),
            round(math.tanh(z + 1.96 * se), 2)]


def _vonis_terbit(conn):
    """Status terbit kini kedua keluarga (sumber yang sama
    dengan jalur snapshot): P dari gerbang penghubung, W dari
    penegakan pola_wawasan atas gerbang live."""
    g_p = _pp.gerbang_penghubung(conn)
    terbit_p = {p["id"] for p in g_p.get("pola") or []
                if p.get("statusAkhir") == "TERBIT"}
    ge_p = {p["id"]: p for p in g_p.get("pola") or []}
    g_w = _pp.gerbang_wawasan(conn)
    ge_w = {p["id"]: p for p in g_w.get("pola") or []}
    import pola_wawasan as _pw
    verdicts = [{
        "id": p.get("id"), "rho": p.get("rho"),
        "n": p.get("jumlahPasangan"),
        "lolosGerbang": p.get("lolosGerbang"),
        "alasanDitahanGerbang": p.get("alasanDitahanGerbang")
        or []} for p in g_w.get("pola") or []]
    kep_w = _pw.terapkan_penegakan_wawasan(
        verdicts, bool(g_w.get("tersedia")), g_w.get("alasan"),
        _pw.terbit_sebelumnya_dari_snapshot())
    terbit_w = {pid for pid, k in kep_w.items()
                if k.get("statusAkhir") == "TERBIT"}
    return terbit_p, ge_p, terbit_w, ge_w


# ------------------------------------------------ SI-35

def hitung_deviasi(conn):
    """SI-35 tahap bayangan: varian deviasi-dari-kebiasaan
    untuk pasangan pola yang ada. Murni baca."""
    seri, _harian, _akt = bangun_seri(conn)
    tgl_p = _ess.pasangan_bertanggal_penghubung(conn)
    tgl_w = pasangan_bertanggal_wawasan(conn)
    terbit_p, ge_p, terbit_w, ge_w = _vonis_terbit(conn)
    lag_p = {pid: _lag_basis_p(pid, ps, seri[
        SPESIFIKASI_P[pid][1]]) for pid, ps in tgl_p.items()}

    def buat_deviasi(pasangan, pred_key, hasil_key, lag,
                     jenis):
        dev, gugur = [], 0
        for t, x, y in pasangan:
            if jenis == "kelompok":
                dx = x
            else:
                med = _median_jejak(seri[pred_key], t)
                if med is None:
                    gugur += 1
                    continue
                dx = x - med
            med_y = _median_jejak(seri[hasil_key],
                                  _geser(t, lag))
            if med_y is None:
                gugur += 1
                continue
            dev.append((dx, y - med_y))
        return dev, gugur

    dev_p, dev_w, meta = {}, {}, {}
    for pid, ps in sorted(tgl_p.items()):
        pred_k, hasil_k, jenis = SPESIFIKASI_P[pid]
        lag = lag_p[pid]
        if lag is None:
            meta[f"P:{pid}"] = ("lag basis tak terturunkan "
                                "dari pasangan — dilewati")
            continue
        dev, gugur = buat_deviasi(ps, pred_k, hasil_k, lag,
                                  jenis)
        dev_p[pid] = dev
        meta[f"P:{pid}"] = {"lagBasis": lag, "gugurDeviasi":
                            gugur}
    for pid, ps in sorted(tgl_w.items()):
        pred_k, hasil_k, lag, jenis = SPESIFIKASI_W[pid]
        if jenis == "tren":
            meta[f"W:{pid}"] = ("prediktor indeks waktu — "
                                "bingkai deviasi tidak berlaku")
            continue
        dev, gugur = buat_deviasi(ps, pred_k, hasil_k, lag,
                                  jenis)
        dev_w[pid] = dev
        meta[f"W:{pid}"] = {"lagBasis": lag, "gugurDeviasi":
                            gugur}
    gerbang_dev_p = ((_pp.gerbang_dari_pasangan(dev_p)
                      .get("hasil") or {}) if dev_p else {})
    gerbang_dev_w = ((_pp.gerbang_dari_pasangan(dev_w)
                      .get("hasil") or {}) if dev_w else {})

    def baris(keluarga, pid, ge_mentah, ge_dev, terbit):
        rho_m = (ge_mentah or {}).get("rho")
        rho_d = (ge_dev or {}).get("rho")
        lolos_d = bool(
            (ge_dev or {}).get("lolosGerbang")
            and rho_d is not None and abs(rho_d) >= 0.30
            and (ge_dev or {}).get("n", 0) >= 20)
        if rho_m is None or rho_d is None:
            kelas = "tak terhitung"
        elif (rho_m * rho_d < 0 and abs(rho_d) >= AMBANG_BERBALIK
              and abs(rho_m) >= AMBANG_BERBALIK):
            kelas = "BERBALIK ARAH"
        elif abs(rho_d) - abs(rho_m) >= BEDA_KLASIFIKASI:
            kelas = "menguat"
        elif abs(rho_d) - abs(rho_m) <= -BEDA_KLASIFIKASI:
            kelas = "melemah"
        else:
            kelas = "searah stabil"
        awalan = ("P" if keluarga == "penghubungKejadian"
                  else "W")
        return {
            "keluarga": keluarga, "id": pid,
            "nMentah": (ge_mentah or {}).get(
                "n", (ge_mentah or {}).get("jumlahPasangan")),
            "rhoMentah": _r2(rho_m),
            "lolosGerbangMentah": bool(
                (ge_mentah or {}).get("lolosGerbang")),
            "terbitKini": bool(terbit),
            "nDeviasi": (ge_dev or {}).get("n"),
            "rhoDeviasi": _r2(rho_d),
            "sk95Deviasi": (ge_dev or {}).get("sk95"),
            "pFdrDeviasi": (ge_dev or {}).get("pFdr"),
            "lolosBayanganDeviasi": lolos_d,
            "klasifikasi": kelas,
            "meta": meta.get(f"{awalan}:{pid}"),
        }

    daftar = []
    for pid in sorted(tgl_p):
        daftar.append(baris("penghubungKejadian", pid,
                            ge_p.get(pid), gerbang_dev_p.get(pid),
                            pid in terbit_p))
    for pid in sorted(tgl_w):
        daftar.append(baris("wawasanPertama", pid,
                            ge_w.get(pid), gerbang_dev_w.get(pid),
                            pid in terbit_w))
    berbalik = [b for b in daftar
                if b["klasifikasi"] == "BERBALIK ARAH"]
    return {
        "metode": {
            "bingkai": ("deviasi = nilai hari itu - median "
                        "pribadi 28 hari SEBELUMnya (jejak "
                        "ketat), minimum 7 sampel; prediktor "
                        "dan hasil sama-sama dideviasikan; pola "
                        "kelompok: indikator tetap, hasil saja; "
                        "pola tren waktu dilewati dengan alasan"),
            "gerbangBayangan": ("gerbang statistik yang sama "
                                "(CI 95% + FDR per keluarga "
                                "bayangan) + ambang terbit lama "
                                "|rho| >= 0,30 dan n >= 20 — "
                                "hanya untuk label bayangan, "
                                "bukan penerbitan"),
            "klasifikasi": ("BERBALIK ARAH bila tanda rho "
                            "berbeda dan kedua |rho| >= 0,20; "
                            "menguat/melemah bila selisih "
                            "|rho| >= 0,10; selain itu searah "
                            "stabil"),
        },
        "ringkasan": {
            "jumlahPola": len(daftar),
            "jumlahTerhitung": sum(
                1 for b in daftar
                if b["klasifikasi"] != "tak terhitung"),
            "jumlahBerbalikArah": len(berbalik),
            "idBerbalikArah": [f"{b['keluarga']}:{b['id']}"
                               for b in berbalik],
            "jumlahMenguat": sum(
                1 for b in daftar
                if b["klasifikasi"] == "menguat"),
            "jumlahMelemah": sum(
                1 for b in daftar
                if b["klasifikasi"] == "melemah"),
            "jumlahLolosBayanganDeviasi": sum(
                1 for b in daftar if b["lolosBayanganDeviasi"]),
        },
        "perPola": daftar,
    }


# ------------------------------------------------ SI-41

def hitung_profil_lag(conn):
    """SI-41 tahap bayangan: profil kekuatan jarak 0–3 hari
    untuk pasangan pola utama (prediktor kontinu). Kohort hari
    prediktor sama dengan pasangan basis; hasil digeser.
    Murni baca."""
    import penghubung_kejadian as pk
    seri, _harian, _akt = bangun_seri(conn)
    tgl_p = _ess.pasangan_bertanggal_penghubung(conn)
    tgl_w = pasangan_bertanggal_wawasan(conn)
    _tp, ge_p, _tw, ge_w = _vonis_terbit(conn)
    lag_p = {pid: _lag_basis_p(pid, ps, seri[
        SPESIFIKASI_P[pid][1]]) for pid, ps in tgl_p.items()}

    def profil(pasangan, hasil_key):
        per_lag = {}
        for lag in LAG_PROFIL:
            ps = []
            for t, x, _y in pasangan:
                v = seri[hasil_key].get(_geser(t, lag))
                if v is not None:
                    ps.append((x, v))
            rho = pk._spearman([p[0] for p in ps],
                               [p[1] for p in ps]) \
                if len(ps) >= 3 else None
            per_lag[str(lag)] = {
                "n": len(ps), "rho": _r2(rho),
                "sk95": _selang_fisher(rho, len(ps))}
        terhitung = {int(k): abs(v["rho"]) for k, v
                     in per_lag.items() if v["rho"] is not None}
        puncak = (min(terhitung, key=lambda k: (-terhitung[k], k))
                  if terhitung else None)
        return per_lag, puncak

    daftar, dilewati = [], []
    for pid, ps in sorted(tgl_p.items()):
        _pk, hasil_k, _j = SPESIFIKASI_P[pid]
        lag_b = lag_p[pid]
        if lag_b is None:
            dilewati.append({
                "id": f"penghubungKejadian:{pid}",
                "alasan": "lag basis tak terturunkan dari "
                          "pasangan tertangkap"})
            continue
        per_lag, puncak = profil(ps, hasil_k)
        daftar.append({
            "keluarga": "penghubungKejadian", "id": pid,
            "lagBasis": lag_b, "perLag": per_lag,
            "rhoGerbang": _r2((ge_p.get(pid) or {}).get("rho")),
            "lagPuncak": puncak,
            "puncakDiBasis": puncak == lag_b})
    for pid, ps in sorted(tgl_w.items()):
        pred_k, hasil_k, lag_b, jenis = SPESIFIKASI_W[pid]
        if jenis != "kontinu":
            dilewati.append({
                "id": f"wawasanPertama:{pid}",
                "alasan": ("prediktor kelompok (indikator) — "
                           "profil jarak prediktor kontinu "
                           "tidak berlaku"
                           if jenis == "kelompok" else
                           "prediktor indeks waktu (tren)")})
            continue
        per_lag, puncak = profil(ps, hasil_k)
        daftar.append({
            "keluarga": "wawasanPertama", "id": pid,
            "lagBasis": lag_b, "perLag": per_lag,
            "rhoGerbang": _r2((ge_w.get(pid) or {}).get("rho")),
            "lagPuncak": puncak,
            "puncakDiBasis": puncak == lag_b})
    return {
        "metode": {
            "profil": ("rho Spearman + selang Fisher pada "
                       "jarak 0, 1, 2, 3 hari; kohort hari "
                       "prediktor identik dengan pasangan basis "
                       "pola; hasil dibaca dari seri harian pada "
                       "tanggal prediktor + jarak"),
            "lagPuncak": ("jarak dengan |rho| terbesar; seri "
                          "menang -> jarak terkecil"),
        },
        "pernyataanMenungguSI36": (
            "Profil ini lampiran bayangan. Penerbitan pola "
            "jarak (pola baru pada jarak selain basis) TIDAK "
            "dilakukan dan MENUNGGU SI-36 (anggaran uji "
            "gabungan lintas keluarga) — keluarga uji "
            "membesar 4x bila semua jarak diterbitkan."),
        "ringkasan": {
            "jumlahDiprofilkan": len(daftar),
            "jumlahPuncakDiBasis": sum(
                1 for b in daftar if b["puncakDiBasis"]),
            "jumlahPuncakBukanBasis": sum(
                1 for b in daftar if b["lagPuncak"] is not None
                and not b["puncakDiBasis"]),
            "idPuncakBukanBasis": [
                f"{b['keluarga']}:{b['id']} (basis "
                f"{b['lagBasis']} -> puncak {b['lagPuncak']})"
                for b in daftar
                if b["lagPuncak"] is not None
                and not b["puncakDiBasis"]],
            "jumlahDilewati": len(dilewati),
        },
        "perPola": daftar,
        "dilewati": dilewati,
    }


# ------------------------------------------------ gabungan

def hitung_bayangan(conn):
    """Hitung kedua tahap bayangan (SI-35 + SI-41). Murni
    baca — tidak menulis apa pun."""
    try:
        r = conn.execute(
            "SELECT MIN(date), MAX(date), COUNT(*) FROM daily"
        ).fetchone()
        rentang = {"dari": r[0], "sampai": r[1],
                   "jumlahHari": r[2]}
    except Exception:
        rentang = {"dari": None, "sampai": None, "jumlahHari": 0}
    return {
        "versi": VERSI,
        "mode": "bayangan",
        "tampilKeUser": False,
        "usulan": "SI-35 + SI-41 tahap bayangan (D150-G)",
        "rentangData": rentang,
        "deviasiBingkai": hitung_deviasi(conn),
        "profilLag": hitung_profil_lag(conn),
        "catatan": ("Mode bayangan penuh: tidak ada pola "
                    "varian bingkai atau pola jarak yang "
                    "diterbitkan/ditampilkan. Penerbitan "
                    "SI-35 = keputusan user; penerbitan SI-41 "
                    "menunggu SI-36 lalu keputusan user."),
    }


def jalankan_dan_catat(conn, path=SUBSTRAT):
    """Hitung + tulis catatan bayangan ke substrat belajar."""
    hasil = hitung_bayangan(conn)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h = jalankan_dan_catat(_conn)
    finally:
        _conn.close()
    _d = _h["deviasiBingkai"]["ringkasan"]
    _l = _h["profilLag"]["ringkasan"]
    print(f"Deviasi bingkai: {_d['jumlahPola']} pola; berbalik "
          f"arah {_d['jumlahBerbalikArah']} {_d['idBerbalikArah']}; "
          f"menguat {_d['jumlahMenguat']}; melemah "
          f"{_d['jumlahMelemah']}")
    print(f"Profil lag: {_l['jumlahDiprofilkan']} diprofilkan; "
          f"puncak bukan di basis {_l['jumlahPuncakBukanBasis']} "
          f"{_l['idPuncakBukanBasis']}; tercatat di {SUBSTRAT}")
