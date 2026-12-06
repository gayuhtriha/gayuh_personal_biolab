#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Radar anomali konformal BARU (WP-4, D173-G; SI-44 + SI-38
tahap pakai) — ambang kuantil terkalibrasi + penjaga resolusi
+ e-values konformal sekuensial.

YANG DIHAPUS (D173-G): desain lama penggabungan nilai-p
konformal tinggalkan-satu-keluar (LOO) + koreksi
Benjamini-Hochberg retroaktif atas 49 hari. Desain itu buntu
secara matematis pada data proyek: nilai-p konformal
terkecil yang mungkin adalah 1/(n+1), sehingga BH pada taraf
lazim tidak dapat menflag satu hari pun sebelum n kalibrasi
mencapai ±245 — jaminannya terpenuhi secara vakum (0 flag =
0 alarm palsu, tetapi juga 0 deteksi bersertifikat).

DESAIN BARU:
(i) Ambang kuantil terkalibrasi: ambang = kuantil empiris
    skor ketidakwajaran pada jendela kalibrasi (hari-hari
    SEBELUM hari yang dinilai), pada peringkat konformal
    ceil((n_cal + 1)(1 - alpha)) / n_cal. Hari dinilai
    anomali bila skornya MELEBIHI ambang itu — setara nilai-p
    konformal sekuensial <= alpha.
(ii) PENJAGA RESOLUSI: prosedur hanya aktif bila syarat
    resolusi 1/(n_cal + 1) <= alpha terpenuhi untuk alpha
    yang dipakai. Bila tidak terpenuhi, keluaran berstatus
    jujur "kalibrasi_data" (radar konformal nonaktif) dengan
    angka n_cal dan syaratnya — TIDAK ada ambang karangan.
(iii) E-values konformal sekuensial untuk pemantauan
    berjalan: e_t = 0,5 x p_t^(-1/2) dengan p_t nilai-p
    konformal terhadap kalibrasi masa lalu. Bentuk pangkat
    ini e-value yang SAH — harapannya tepat 1 bila p
    berdistribusi seragam (hipotesis nol); bentuk naif 1/p
    harapannya tak terbatas sehingga kekayaannya meledak
    tanpa makna, dan TIDAK dipakai. Kekayaan bukti
    W_t = hasil kali e (dijaga dalam log) hanya tumbuh
    berkelanjutan bila anomali beruntun benar-benar tak
    biasa; ambang bukti kuat 1/alpha (aturan Ville: peluang
    W mencapai 1/alpha karena kebetulan <= alpha).

SKOR ketidakwajaran TIDAK berubah dari lapisan ukur SI-44:
simpangan arah-anomali terbesar di antara sinyal radar
sendiri (radar_anomali.sinyal_untuk_tanggal) — definisinya
di fungsi skor_ketidakwajaran di bawah, dipakai juga blok
radarAnomali terbit untuk status konformal hari berjalan +
laju dasar 30 hari yang jujur.

Modul ini membaca history.db; jalankan_dan_catat menulis
substrat pengukuran docs/learning/KONFORMAL_RADAR.json.
"""
import json
import math
import sqlite3
import statistics
from datetime import date, timedelta
from pathlib import Path

import radar_anomali as _radar

VERSI = 2
ALPHA_KONFORMAL = 0.10
MIN_KALIBRASI_BERURUTAN = 14

SUBSTRAT = (Path(__file__).resolve().parent / "docs" / "learning"
            / "KONFORMAL_RADAR.json")


def skor_ketidakwajaran(rincian):
    """Skor ketidakwajaran satu tanggal dari rincian sinyal
    radar_anomali.sinyal_untuk_tanggal. None bila tak ada
    komponen terukur. (Definisi sama seperti lapisan ukur
    SI-44 — tidak diubah WP-4.)"""
    kandidat = []
    z = rincian.get("z") or {}
    if z.get("rhr") is not None:
        kandidat.append(float(z["rhr"]))
    if z.get("hrv") is not None:
        kandidat.append(-float(z["hrv"]))
    if z.get("respirasi") is not None:
        kandidat.append(float(z["respirasi"]))
    spo2 = rincian.get("spo2")
    if spo2 is not None:
        if spo2 < _radar.AMBANG_SPO2:
            kandidat.append(1.5 + (90.0 - float(spo2)) * 0.5)
        else:
            kandidat.append((90.0 - float(spo2)) * 0.5)
    return max(kandidat) if kandidat else None


def _skor_nadir(rincian, nadir_map, tanggal_iso):
    """Komponen nadir: kelebihan pergeseran dalam satuan SD
    14 malam sebelumnya; None bila tak terukur."""
    d = date.fromisoformat(tanggal_iso)
    ini = nadir_map.get(tanggal_iso)
    prev = [nadir_map.get((d - timedelta(days=i)).isoformat())
            for i in range(1, 15)]
    prev = [v for v in prev if v is not None]
    if ini is None or len(prev) < 7:
        return None
    sd = statistics.pstdev(prev) if len(prev) > 1 else 0.0
    if sd <= 0:
        return None
    return (ini - statistics.mean(prev)) / sd


def kumpulkan_skor(conn, cfg):
    """Skor + status radar resmi untuk setiap tanggal daily,
    kronologis. Mengembalikan list dict."""
    tanggal = [r[0] for r in conn.execute(
        "SELECT date FROM daily ORDER BY date")]
    if not tanggal:
        return []
    awal = date.fromisoformat(tanggal[0]) - timedelta(days=45)
    nadir_map = _radar._semua_nadir(conn, awal,
                                    date.fromisoformat(tanggal[-1]))
    baris = []
    for t in tanggal:
        rinc = _radar.sinyal_untuk_tanggal(conn, t, nadir_map)
        skor = skor_ketidakwajaran(rinc)
        dev_nadir = _skor_nadir(rinc, nadir_map, t)
        if dev_nadir is not None:
            skor = dev_nadir if skor is None else max(skor, dev_nadir)
        _beban, berat, _s = _radar._beban_kemarin(
            conn, cfg, date.fromisoformat(t))
        status = _radar.status_dari(rinc["jumlahAktif"], berat)
        baris.append({"tanggal": t,
                      "skor": (None if skor is None
                               else round(float(skor), 3)),
                      "jumlahSinyalAktif": rinc["jumlahAktif"],
                      "statusRadar": status})
    return baris


# ------------------------------------------------- inti konformal baru

def syarat_resolusi_terpenuhi(n_kalibrasi, alpha=ALPHA_KONFORMAL):
    """Penjaga resolusi (D173-G): prosedur konformal hanya
    boleh aktif bila 1/(n_cal + 1) <= alpha."""
    return (1.0 / (n_kalibrasi + 1)) <= alpha


def ambang_konformal(skor_kalibrasi, alpha=ALPHA_KONFORMAL):
    """Ambang kuantil terkalibrasi atas skor kalibrasi.

    Mengembalikan dict:
    - aktif True: {aktif, status: "aktif", nKalibrasi, alpha,
      resolusi, ambang} dengan ambang = nilai urut ke-
      ceil((n+1)(1-alpha)) (peringkat konformal, 1-based,
      dijepit ke [1, n]) dari skor kalibrasi terurut naik.
    - aktif False (penjaga resolusi gagal): {aktif: False,
      status: "kalibrasi_data", nKalibrasi, alpha, resolusi,
      ambang: None, alasan} — status jujur, tanpa ambang
      karangan."""
    kal = sorted(float(s) for s in skor_kalibrasi if s is not None)
    n = len(kal)
    resolusi = (1.0 / (n + 1)) if n >= 0 else None
    if n == 0 or not syarat_resolusi_terpenuhi(n, alpha):
        return {
            "aktif": False, "status": "kalibrasi_data",
            "nKalibrasi": n, "alpha": alpha,
            "resolusi": resolusi, "ambang": None,
            "alasan": (
                f"syarat resolusi konformal tidak terpenuhi: "
                f"1/(nKalibrasi+1) = 1/{n + 1} = "
                f"{resolusi:.4f} > alpha {alpha}; radar "
                "konformal nonaktif (kalibrasi_data) — tidak "
                "ada ambang yang diterbitkan")}
    k = math.ceil((n + 1) * (1.0 - alpha))
    k = max(1, min(n, k))
    return {
        "aktif": True, "status": "aktif",
        "nKalibrasi": n, "alpha": alpha,
        "resolusi": resolusi, "ambang": kal[k - 1],
        "peringkatKuantil": k}


def nilai_p_sekuensial(skor, skor_kalibrasi):
    """Nilai-p konformal sekuensial: p = (1 + #{c >= skor}) /
    (n_cal + 1), kalibrasi = skor hari-hari sebelumnya saja."""
    if skor is None or not skor_kalibrasi:
        return None
    n_lebih = sum(1 for c in skor_kalibrasi if c >= skor)
    return (1 + n_lebih) / (len(skor_kalibrasi) + 1)


def e_value_dari_p(p):
    """E-value sah dari nilai-p konformal: e = 0,5 x p^(-1/2)
    (harapan tepat 1 di bawah p seragam). None bila p None."""
    if p is None or p <= 0:
        return None
    return 0.5 * (p ** -0.5)


def evaluasi_sekuensial(baris, alpha=ALPHA_KONFORMAL):
    """Nilai setiap hari terhadap kalibrasi hari-hari
    SEBELUMNYA (ekspansif). Mengembalikan list dict per hari
    berurutan sama seperti masukan, masing-masing ditambah:
    nKalibrasi, statusKalibrasi ("aktif"/"kalibrasi_data"/
    "belum_dinilai"), ambang (atau None), anomali (bool atau
    None), pKonformal (atau None), eValue (atau None), dan
    logKekayaan (log hasil kali e-values sampai hari itu;
    hanya hari berstatus aktif yang menyumbang). Hari dengan
    kalibrasi < MIN_KALIBRASI_BERURUTAN berstatus
    "belum_dinilai" (belum cukup masa lalu untuk menilai)."""
    keluar = []
    kalibrasi = []
    log_kekayaan = 0.0
    for b in baris:
        entri = dict(b)
        skor = b.get("skor")
        if len(kalibrasi) < MIN_KALIBRASI_BERURUTAN:
            entri.update({
                "nKalibrasi": len(kalibrasi),
                "statusKalibrasi": "belum_dinilai",
                "ambang": None, "anomali": None,
                "pKonformal": None, "eValue": None,
                "logKekayaan": round(log_kekayaan, 3)})
        else:
            amb = ambang_konformal(kalibrasi, alpha)
            p = nilai_p_sekuensial(skor, kalibrasi)
            e = e_value_dari_p(p)
            if amb["aktif"] and e is not None:
                log_kekayaan += math.log(e)
            entri.update({
                "nKalibrasi": len(kalibrasi),
                "statusKalibrasi": amb["status"],
                "ambang": (None if amb["ambang"] is None
                           else round(amb["ambang"], 3)),
                "anomali": (None if (not amb["aktif"] or skor is None)
                            else bool(skor > amb["ambang"])),
                "pKonformal": (None if p is None else round(p, 4)),
                "eValue": (None if e is None else round(e, 3)),
                "logKekayaan": round(log_kekayaan, 3)})
        keluar.append(entri)
        if skor is not None:
            kalibrasi.append(float(skor))
    return keluar


def laju_dasar_30_hari(evaluasi, target_iso=None):
    """Laju dasar jujur 30 hari terakhir (D173-G): dari hasil
    evaluasi_sekuensial, hitung hari anomali menurut ambang
    terkalibrasi di antara 30 hari terakhir (sampai
    target_iso bila diberikan). Hari berstatus bukan "aktif"
    tidak dihitung sebagai anomali maupun penyebut — jumlah
    hari yang benar-benar dinilai dinyatakan terbuka."""
    hari = [e for e in evaluasi
            if target_iso is None or e["tanggal"] <= target_iso]
    jendela = hari[-30:]
    dinilai = [e for e in jendela if e.get("statusKalibrasi") == "aktif"
               and e.get("anomali") is not None]
    return {
        "jendelaHari": len(jendela),
        "hariDinilai": len(dinilai),
        "hariAnomali": sum(1 for e in dinilai if e["anomali"]),
        "dariTanggal": jendela[0]["tanggal"] if jendela else None,
        "sampaiTanggal": jendela[-1]["tanggal"] if jendela else None,
    }


def ringkasan_untuk_blok(conn, cfg, target_iso):
    """Ringkasan konformal untuk blok radarAnomali snapshot
    pada tanggal target: status hari berjalan + laju dasar
    30 hari. Bila penjaga resolusi gagal pada kalibrasi hari
    target, status jujur "kalibrasi_data" dengan angka
    nKalibrasi + syaratnya — tanpa ambang."""
    baris = [b for b in kumpulkan_skor(conn, cfg)
             if b["tanggal"] <= target_iso]
    evaluasi = evaluasi_sekuensial(baris)
    hari_ini = next((e for e in reversed(evaluasi)
                     if e["tanggal"] == target_iso), None)
    laju = laju_dasar_30_hari(evaluasi, target_iso)
    if hari_ini is None:
        return {
            "status": "kalibrasi_data", "alpha": ALPHA_KONFORMAL,
            "nKalibrasi": 0, "ambangSkor": None,
            "skorHariIni": None, "hariIniAnomali": None,
            "eValueHariIni": None,
            "lajuDasar30Hari": laju,
            "catatan": ("belum ada skor radar untuk tanggal "
                        "target; radar konformal berstatus "
                        "kalibrasi_data")}
    aktif = hari_ini.get("statusKalibrasi") == "aktif"
    return {
        "status": ("aktif" if aktif else "kalibrasi_data"),
        "alpha": ALPHA_KONFORMAL,
        "nKalibrasi": hari_ini.get("nKalibrasi"),
        "ambangSkor": hari_ini.get("ambang"),
        "skorHariIni": hari_ini.get("skor"),
        "hariIniAnomali": hari_ini.get("anomali"),
        "eValueHariIni": hari_ini.get("eValue"),
        "logKekayaanBukti": hari_ini.get("logKekayaan"),
        "lajuDasar30Hari": laju,
        "catatan": (
            "Ambang dari kuantil skor masa lalu terkalibrasi "
            f"(alpha {ALPHA_KONFORMAL}); laju dasar = hari "
            "anomali menurut ambang itu dalam 30 hari terakhir."
            if aktif else
            "Syarat resolusi 1/(nKalibrasi+1) <= alpha belum "
            "terpenuhi pada kalibrasi hari ini; radar konformal "
            "nonaktif (kalibrasi_data) dan tidak menerbitkan "
            "ambang.")}


def hitung_konformal(conn, cfg):
    """Hitung penuh desain baru atas seluruh riwayat (untuk
    substrat pengukuran). Murni baca."""
    baris = kumpulkan_skor(conn, cfg)
    evaluasi = evaluasi_sekuensial(baris)
    dinilai = [e for e in evaluasi
               if e.get("statusKalibrasi") == "aktif"]
    anomali = [e for e in dinilai if e.get("anomali")]
    terakhir = evaluasi[-1] if evaluasi else None
    laju = laju_dasar_30_hari(evaluasi)
    return {
        "versi": VERSI,
        "mode": "terkalibrasi",
        "tampilKeUser": True,
        "usulan": "SI-44 + SI-38 tahap pakai (WP-4, D173-G)",
        "rentangData": {
            "dari": baris[0]["tanggal"] if baris else None,
            "sampai": baris[-1]["tanggal"] if baris else None,
            "jumlahHari": len(baris),
            "hariDinilai": len(dinilai),
            "hariTanpaSkor": sum(1 for b in baris
                                 if b["skor"] is None),
        },
        "metode": {
            "skor": ("simpangan arah-anomali terbesar di antara "
                     "sinyal radar (z detak istirahat, -z HRV, "
                     "z napas, deviasi nadir dalam SD, penalti "
                     "SpO2) — definisi lapisan ukur SI-44, "
                     "tidak berubah"),
            "ambang": ("kuantil empiris skor kalibrasi (hari-"
                       "hari sebelumnya) pada peringkat "
                       "ceil((n+1)(1-alpha)); hari anomali bila "
                       "skor > ambang"),
            "penjagaResolusi": ("prosedur hanya aktif bila "
                                "1/(nKalibrasi+1) <= alpha; "
                                "selain itu status jujur "
                                "kalibrasi_data tanpa ambang"),
            "eValues": ("e_t = 0,5 x p_t^(-1/2) dari nilai-p "
                        "konformal sekuensial (e-value sah, "
                        "harapan 1 di bawah nol); kekayaan bukti "
                        "= hasil kali e (log disimpan); ambang "
                        "bukti kuat 1/alpha (aturan Ville)"),
            "alpha": ALPHA_KONFORMAL,
            "minKalibrasiBerurutan": MIN_KALIBRASI_BERURUTAN,
            "desainLamaDihapus": ("penggabungan nilai-p LOO + "
                                  "BH retroaktif 49 hari "
                                  "(D173-G): mustahil lolos "
                                  "untuk n kalibrasi < 245"),
        },
        "ringkasan": {
            "statusKalibrasiTerakhir": (
                terakhir.get("statusKalibrasi") if terakhir else None),
            "nKalibrasiTerakhir": (
                terakhir.get("nKalibrasi") if terakhir else None),
            "ambangTerakhir": (
                terakhir.get("ambang") if terakhir else None),
            "jumlahAnomaliAktif": len(anomali),
            "tanggalAnomali": [e["tanggal"] for e in anomali],
            "logKekayaanAkhir": (
                terakhir.get("logKekayaan") if terakhir else None),
            "kekayaanAkhir": (
                round(math.exp(terakhir["logKekayaan"]), 3)
                if terakhir and terakhir.get("logKekayaan") is not None
                else None),
            "ambangBuktiKuat": 1.0 / ALPHA_KONFORMAL,
            "lajuDasar30Hari": laju,
        },
        "perTanggal": evaluasi,
        "catatan": (
            "Desain WP-4 (D173-G) menggantikan pengukuran "
            "LOO+BH SI-44: ambang kuantil terkalibrasi dengan "
            "penjaga resolusi + e-values sekuensial. Laju "
            "dasar 30 hari di blok radarAnomali snapshot "
            "dihitung dari prosedur yang sama "
            "(ringkasan_untuk_blok)."),
    }


def jalankan_dan_catat(conn, cfg, path=SUBSTRAT):
    """Hitung + tulis hasil ke substrat belajar."""
    hasil = hitung_konformal(conn, cfg)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    import config_store
    from history_store import GARMIN_HOME
    _conn = sqlite3.connect(GARMIN_HOME / "history.db")
    try:
        _h = jalankan_dan_catat(_conn, config_store.read_config())
    finally:
        _conn.close()
    _r = _h["ringkasan"]
    print(f"Konformal radar v{VERSI}: {_h['rentangData']['hariDinilai']} "
          f"hari dinilai aktif; anomali {_r['jumlahAnomaliAktif']}; "
          f"laju dasar 30 hari {_r['lajuDasar30Hari']}; "
          f"tercatat di {SUBSTRAT}")
