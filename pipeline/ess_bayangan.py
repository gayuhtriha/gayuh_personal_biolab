#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-32 tahap bayangan (D150-G) — Ukuran sampel efektif (ESS)
pada gerbang pola, MODE BAYANGAN.

LATAR (riset peningkatan wawasan 2026-12-03, Celah 1;
Cliff dkk. [W1], Medrano dkk. [W2]): gerbang pola proyek
menghitung selang kepercayaan dan nilai-p seolah pasangan
hari saling bebas, padahal deret harian kesehatan
berkorelasi-diri (HRV/stres/tidur hari ini mirip kemarin).
Koreksi yang benar adalah menurunkan jumlah pengamatan
menjadi ukuran sampel efektif — berapa hari yang
"sungguh-sungguh bebas".

TAHAP INI BAYANGAN PENUH (persis pola CUSUM SI-25):
- Modul ini HANYA menghitung + mencatat ke substrat belajar
  (docs/learning/ESS_BAYANGAN.json). Ia TIDAK menulis
  snapshot, TIDAK mengubah vonis gerbang/terbit pola apa pun,
  dan TIDAK dipanggil jalur sinkron.
- Penerapan ESS ke gerbang resmi adalah tahap terpisah
  PERLU KEPUTUSAN (ambang/mekanika gerbang) — tidak dikerjakan
  di sini.

METODE (rekomendasi head-to-head riset Bagian 4.1: rumus
lag-1 transparan sebagai angka resmi + bootstrap blok
sebagai pemeriksa silang; penaksir parametrik Medrano
disimpan sebagai cadangan):
- rho dan selang gerbang diambil dari hitung gerbang live
  yang sama dengan jalur terbit (periksa_pola) — bukan
  dihitung ulang dengan cara lain.
- Korelasi-diri lag-1 (Pearson) dihitung atas seri prediktor
  (x) dan seri hasil (y) pasangan itu dalam urutan tanggal;
  rhoPakai = maks(rho1x, rho1y) dibatasi ke [0 ; 0,95]
  (korelasi-diri negatif tidak menaikkan ESS di atas n —
  arah konservatif; seri tetap/tak terhitung -> 0).
- nEfektif = n x (1 - rhoPakai) / (1 + rhoPakai).
- Selang bayangan ESS: selang Fisher-z atas rho gerbang
  dengan galat baku 1/sqrt(nEfektif - 3) — pendekatan yang
  dinyatakan terbuka di keluaran (bukan selang pingouin).
- Pemeriksa silang: selang bootstrap blok bergerak atas
  pasangan (panjang blok = maks(2, bulat(n^(1/3))), 1.000
  ulangan, benih tetap 20261203) di venv statistik; bila
  venv tidak tersedia, pemeriksa silang dicatat TIDAK
  TERSEDIA (degradasi jujur D108-G) dan vonis bayangan
  bertumpu pada selang ESS saja — dinyatakan di keluaran.

VONIS BAYANGAN per pola:
- "TETAP LOLOS": lolos gerbang berjalan DAN selang ESS tidak
  menyentuh 0 DAN (bootstrap tidak tersedia ATAU selangnya
  tidak menyentuh 0).
- "GAGAL BAYANGAN": lolos gerbang berjalan tetapi selang
  ESS dan/atau selang bootstrap menyentuh 0 — pola ini yang
  akan berubah vonis BILA ESS diterapkan ke gerbang
  (keputusan user, bukan ronde ini).
- "SUDAH GAGAL GERBANG": tidak lolos gerbang berjalan;
  bayangan tidak mengubah apa pun.
- "TIDAK TERHITUNG": rho gerbang tidak terhitung.

Semua angka dihitung kode dari history.db. Pasangan TIDAK
didefinisikan ulang: keluarga P ditangkap dari perhitungan
penghubung_kejadian sendiri (pembungkus _uji_pasangan,
teknik periksa_pola), keluarga W dari
periksa_pola.pasangan_wawasan.
"""
import json
import math
import sqlite3
import statistics
from datetime import date
from pathlib import Path

import periksa_pola as _pp
import stat_venv

VERSI = 1
RHO_PAKAI_MAKS = 0.95
ULANGAN_BOOTSTRAP = 1000
BENIH = 20261203

SUBSTRAT = (Path(__file__).resolve().parent / "docs" / "learning"
            / "ESS_BAYANGAN.json")

ATURAN_BAYANGAN_TEKS = (
    "Mode bayangan SI-32: ESS dihitung per pola dengan rumus "
    "lag-1 transparan n-efektif = n x (1-rho)/(1+rho) "
    "(rho = korelasi-diri lag-1 terbesar dari seri prediktor "
    "dan seri hasil, dibatasi [0; 0,95]) dan diperiksa silang "
    "dengan selang bootstrap blok. Hasil ini TIDAK mengubah "
    "vonis gerbang atau terbit pola apa pun; penerapan ESS ke "
    "gerbang resmi adalah keputusan user terpisah.")


def _r2(x):
    return None if x is None else round(float(x), 2)


def _r4(x):
    return None if x is None else round(float(x), 4)


# ------------------------------------------------- pasangan

def pasangan_bertanggal_penghubung(conn):
    """Tangkap pasangan bertanggal ke-16 pola penghubung
    kejadian dari perhitungan modulnya sendiri (pembungkus
    sementara atas _uji_pasangan, dipulihkan sesudahnya —
    teknik periksa_pola.pasangan_penghubung, di sini tanggal
    prediktor ikut disimpan). Mengembalikan
    {id: [(tanggal, x, y), ...]} terurut tanggal."""
    import penghubung_kejadian as pk
    tangkapan = {}
    asli = pk._uji_pasangan

    def pembungkus(pid, judul, pred_label, hasil_label,
                   metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                   kalimat_tpl):
        tangkapan[pid] = [
            (p[0], p[1], p[2]) for p in pairs
            if p[1] is not None and p[2] is not None]
        return asli(pid, judul, pred_label, hasil_label,
                    metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                    kalimat_tpl)

    pk._uji_pasangan = pembungkus
    try:
        pk.hitung_semua(conn)
    finally:
        pk._uji_pasangan = asli
    for pid in tangkapan:
        tangkapan[pid].sort(key=lambda p: p[0])
    return tangkapan


# ------------------------------------------------- statistik

def _korelasi(a, b):
    """Pearson murni; None bila tak terhitung (n<3 / seri
    tetap)."""
    if len(a) != len(b) or len(a) < 3:
        return None
    ma, mb = statistics.fmean(a), statistics.fmean(b)
    sa = math.sqrt(sum((v - ma) ** 2 for v in a))
    sb = math.sqrt(sum((v - mb) ** 2 for v in b))
    if sa == 0 or sb == 0:
        return None
    return (sum((x - ma) * (y - mb) for x, y in zip(a, b))
            / (sa * sb))


def _rho_lag1(seri):
    """Korelasi-diri lag-1 (Pearson seri vs geserannya satu
    langkah dalam urutan pasangan). None bila tak terhitung."""
    if len(seri) < 4:
        return None
    return _korelasi(seri[:-1], seri[1:])


def _selang_fisher(rho, n_efektif):
    """Selang 95% Fisher-z atas rho dengan n efektif.
    None bila rho tak terhitung atau nEfektif <= 3."""
    if rho is None or n_efektif is None or n_efektif <= 3:
        return None
    if abs(rho) >= 1.0:
        return [rho, rho]
    z = math.atanh(rho)
    se = 1.0 / math.sqrt(n_efektif - 3.0)
    return [math.tanh(z - 1.96 * se), math.tanh(z + 1.96 * se)]


def _menyentuh_nol(selang):
    if selang is None:
        return None
    return selang[0] <= 0.0 <= selang[1]


# ------------------------------------------------- bootstrap

_KODE_BOOTSTRAP = r"""
import json, sys
import numpy as np

with open(sys.argv[1], encoding="utf-8") as f:
    muatan = json.load(f)
rng = np.random.default_rng(20261203)

def peringkat(v):
    v = np.asarray(v, dtype=float)
    urut = np.argsort(v, kind="mergesort")
    r = np.empty(len(v), dtype=float)
    r[urut] = np.arange(1, len(v) + 1, dtype=float)
    # peringkat rata-rata untuk nilai kembar
    _, inv, cnt = np.unique(v, return_inverse=True,
                            return_counts=True)
    jumlah = np.zeros(len(cnt))
    np.add.at(jumlah, inv, r)
    return (jumlah / cnt)[inv]

def spearman(x, y):
    rx, ry = peringkat(x), peringkat(y)
    if rx.std() == 0 or ry.std() == 0:
        return None
    return float(np.corrcoef(rx, ry)[0, 1])

per = {}
for pid in sorted(muatan["pasangan"]):
    pasangan = muatan["pasangan"][pid]
    n = len(pasangan)
    entri = {"n": n, "panjangBlok": None, "sk95": None}
    if n >= 10:
        L = max(2, int(round(n ** (1.0 / 3.0))))
        entri["panjangBlok"] = L
        xs = np.array([p[0] for p in pasangan], dtype=float)
        ys = np.array([p[1] for p in pasangan], dtype=float)
        nblok = int(np.ceil(n / L))
        hasil = []
        for _ in range(1000):
            awal = rng.integers(0, n, size=nblok)
            idx = np.concatenate(
                [(a + np.arange(L)) % n for a in awal])[:n]
            r = spearman(xs[idx], ys[idx])
            if r is not None:
                hasil.append(r)
        if len(hasil) >= 900:
            lo, hi = np.percentile(hasil, [2.5, 97.5])
            entri["sk95"] = [float(lo), float(hi)]
    per[pid] = entri
print(json.dumps({"perPola": per}))
"""


def _bootstrap_blok(keluarga_xy):
    """Selang bootstrap blok untuk {id: [(x, y), ...]}.
    Mengembalikan (tersedia, alasan, {id: entri})."""
    muatan = {"pasangan": {
        pid: [[float(x), float(y)] for x, y in pasangan]
        for pid, pasangan in keluarga_xy.items()}}
    try:
        mentah = stat_venv.jalankan(_KODE_BOOTSTRAP, muatan)
    except stat_venv.VenvTidakTersedia as e:
        return False, str(e), {}
    return True, None, (mentah.get("perPola") or {})


# ------------------------------------------------- inti

def _nilai_pola(pid, keluarga, pasangan_xy, ge, terbit,
                boot_entri, catatan_khusus=None):
    """Satu baris penilaian bayangan ESS untuk satu pola.
    ge: entri gerbang periksa_pola {rho, sk95, lolosGerbang}.
    terbit: status terbit kini (bool)."""
    n = len(pasangan_xy)
    xs = [p[0] for p in pasangan_xy]
    ys = [p[1] for p in pasangan_xy]
    rho = (ge or {}).get("rho")
    lolos = bool((ge or {}).get("lolosGerbang"))
    r1x, r1y = _rho_lag1(xs), _rho_lag1(ys)
    kandidat = [v for v in (r1x, r1y) if v is not None]
    rho_pakai = (min(RHO_PAKAI_MAKS, max(0.0, max(kandidat)))
                 if kandidat else 0.0)
    n_eff = (n * (1.0 - rho_pakai) / (1.0 + rho_pakai)
             if n else None)
    sk_ess = _selang_fisher(rho, n_eff)
    boot_sk = (boot_entri or {}).get("sk95")
    ess_gagal = _menyentuh_nol(sk_ess) is True
    boot_gagal = _menyentuh_nol(boot_sk) is True
    if rho is None:
        vonis = "TIDAK TERHITUNG"
    elif not lolos:
        vonis = "SUDAH GAGAL GERBANG"
    elif ess_gagal or boot_gagal:
        vonis = "GAGAL BAYANGAN"
    else:
        vonis = "TETAP LOLOS"
    return {
        "keluarga": keluarga,
        "id": pid,
        "n": n,
        "rho": _r2(rho),
        "sk95Gerbang": (ge or {}).get("sk95"),
        "lolosGerbang": lolos,
        "terbitKini": bool(terbit),
        "rhoLag1Prediktor": _r4(r1x),
        "rhoLag1Hasil": _r4(r1y),
        "rhoPakai": _r4(rho_pakai),
        "nEfektif": (round(n_eff, 1) if n_eff is not None
                     else None),
        "rasioEss": (_r4(n_eff / n)
                     if (n_eff is not None and n) else None),
        "sk95Ess": ([_r2(sk_ess[0]), _r2(sk_ess[1])]
                    if sk_ess else None),
        "panjangBlokBootstrap": (boot_entri or {}).get(
            "panjangBlok"),
        "sk95Bootstrap": ([_r2(boot_sk[0]), _r2(boot_sk[1])]
                          if boot_sk else None),
        "vonisBayangan": vonis,
        "berubahVonis": bool(lolos and vonis == "GAGAL BAYANGAN"),
        "essSelangTerhitung": sk_ess is not None,
        "pijakanVonis": (
            "selang ESS tak terbentuk (n efektif <= 3) — vonis "
            "bayangan bertumpu pada bootstrap blok saja"
            if (vonis == "TETAP LOLOS" and sk_ess is None)
            else None),
        "catatanKhusus": catatan_khusus,
    }


def hitung_bayangan(conn):
    """Hitung bayangan ESS atas kedua keluarga pola dari
    history.db. Murni baca — tidak menulis apa pun, tidak
    mengubah vonis/terbit apa pun."""
    # --- keluarga P: pasangan bertanggal + gerbang live ---
    tgl_p = pasangan_bertanggal_penghubung(conn)
    g_p = _pp.gerbang_penghubung(conn)
    ge_p = {p["id"]: p for p in g_p.get("pola") or []}
    terbit_p = {p["id"] for p in g_p.get("pola") or []
                if p.get("statusAkhir") == "TERBIT"}
    # --- keluarga W: pasangan + gerbang + penegakan live ---
    pas_w = _pp.pasangan_wawasan(conn)
    g_w = _pp.gerbang_wawasan(conn)
    ge_w = {p["id"]: p for p in g_w.get("pola") or []}
    import pola_wawasan as _pw
    verdicts = [{
        "id": p.get("id"), "rho": p.get("rho"),
        "n": p.get("jumlahPasangan"),
        "lolosGerbang": p.get("lolosGerbang"),
        "alasanDitahanGerbang": p.get("alasanDitahanGerbang") or []}
        for p in g_w.get("pola") or []]
    kep_w = _pw.terapkan_penegakan_wawasan(
        verdicts, bool(g_w.get("tersedia")), g_w.get("alasan"),
        _pw.terbit_sebelumnya_dari_snapshot())
    terbit_w = {pid for pid, k in kep_w.items()
                if k.get("statusAkhir") == "TERBIT"}
    # --- bootstrap blok (pemeriksa silang) ---
    xy_semua = {}
    for pid, daftar in tgl_p.items():
        xy_semua[f"P:{pid}"] = [(x, y) for _t, x, y in daftar]
    for pid, daftar in pas_w.items():
        xy_semua[f"W:{pid}"] = list(daftar)
    boot_ok, boot_alasan, boot = _bootstrap_blok(xy_semua)
    def _catatan(pid, pasangan):
        if pid.startswith("W17:"):
            return ("prediktor indeks waktu (tren) — korelasi-"
                    "diri lag-1 prediktor struktural; koreksi "
                    "ESS kasar untuk kelas uji ini")
        if pasangan and {p[0] for p in pasangan} <= {0.0, 1.0}:
            return ("uji kelompok — prediktor indikator 0/1; "
                    "korelasi-diri lag-1 seri indikator "
                    "struktural, koreksi ESS pendekatan kasar")
        return None

    baris = []
    for pid in sorted(tgl_p):
        xy = [(x, y) for _t, x, y in tgl_p[pid]]
        baris.append(_nilai_pola(
            pid, "penghubungKejadian", xy,
            ge_p.get(pid), pid in terbit_p,
            boot.get(f"P:{pid}"), _catatan(pid, xy)))
    for pid in sorted(pas_w):
        baris.append(_nilai_pola(
            pid, "wawasanPertama", list(pas_w[pid]),
            ge_w.get(pid), pid in terbit_w,
            boot.get(f"W:{pid}"), _catatan(pid, pas_w[pid])))
    berubah = [b for b in baris if b["berubahVonis"]]
    terbit_berubah = [b for b in berubah if b["terbitKini"]]
    try:
        r = conn.execute(
            "SELECT MIN(date), MAX(date), COUNT(*) FROM daily"
        ).fetchone()
        rentang = {"dari": r[0], "sampai": r[1],
                   "jumlahHari": r[2]}
    except Exception:
        rentang = {"dari": None, "sampai": None, "jumlahHari": 0}
    menyusut = sorted(
        (b for b in baris if b["rasioEss"] is not None),
        key=lambda b: b["rasioEss"])[:8]
    return {
        "versi": VERSI,
        "mode": "bayangan",
        "tampilKeUser": False,
        "usulan": "SI-32 tahap bayangan (D150-G)",
        "rentangData": rentang,
        "aturan": ATURAN_BAYANGAN_TEKS,
        "metode": {
            "rumusEss": "nEfektif = n x (1-rhoPakai)/(1+rhoPakai)",
            "rhoPakai": ("maks(korelasi-diri lag-1 seri "
                         "prediktor, seri hasil), dibatasi "
                         "[0; 0,95]"),
            "selangEss": ("Fisher-z atas rho gerbang dengan "
                          "galat baku 1/sqrt(nEfektif-3) — "
                          "pendekatan terbuka, bukan selang "
                          "pingouin gerbang"),
            "bootstrap": ("blok bergerak, panjang blok "
                          "maks(2, bulat(n^(1/3))), "
                          f"{ULANGAN_BOOTSTRAP} ulangan, benih "
                          f"{BENIH}"),
            "bootstrapTersedia": boot_ok,
            "alasanBootstrapTidakTersedia": boot_alasan,
        },
        "ringkasan": {
            "jumlahPola": len(baris),
            "jumlahLolosGerbang": sum(
                1 for b in baris if b["lolosGerbang"]),
            "jumlahTerbitKini": sum(
                1 for b in baris if b["terbitKini"]),
            "jumlahBerubahVonis": len(berubah),
            "jumlahEssSelangTakTerbentuk": sum(
                1 for b in baris if not b["essSelangTerhitung"]),
            "idBerubahVonis": [f"{b['keluarga']}:{b['id']}"
                               for b in berubah],
            "idTerbitBerubahVonis": [
                f"{b['keluarga']}:{b['id']}"
                for b in terbit_berubah],
            "rasioEssTerkecil": [
                {"id": f"{b['keluarga']}:{b['id']}",
                 "rasioEss": b["rasioEss"],
                 "n": b["n"], "nEfektif": b["nEfektif"]}
                for b in menyusut],
        },
        "perPola": baris,
        "catatan": ("Mode bayangan: hasil ini bahan penilaian "
                    "siklus berikutnya. Tidak ada vonis "
                    "gerbang/terbit yang berubah; penerapan ESS "
                    "ke gerbang resmi = keputusan user "
                    "terpisah (SI-32 tahap penerapan)."),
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
    _r = _h["ringkasan"]
    print(f"ESS bayangan: {_r['jumlahPola']} pola; lolos "
          f"gerbang {_r['jumlahLolosGerbang']}; berubah vonis "
          f"pada bayangan {_r['jumlahBerubahVonis']} "
          f"({_r['idBerubahVonis']}); tercatat di {SUBSTRAT}")
