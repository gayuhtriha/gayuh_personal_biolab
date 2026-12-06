# Bagian 01 dari modul periksa_pola - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade periksa_pola.py ke dalam ruang nama modul
# periksa_pola, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pemeriksa Pola — gerbang statistik pingouin untuk pola yang
akan diterbitkan (Adopsi D108-G, persetujuan user 2026-12-02
13:28 WIB; uji bayangan D107-G).

MAKSUD AWAM: sebelum sebuah pola hubungan antarhari boleh
diterbitkan aplikasi, pola itu kini wajib melewati SATU gerbang
tambahan yang lebih ketat daripada ambang lama: kekuatan
hubungannya dihitung ulang dengan selang kepercayaan 95%
(rentang nilai yang masuk akal untuk kekuatan sebenarnya) dan
nilai-p yang dikoreksi untuk uji berganda (FDR — karena banyak
pola diuji sekaligus dalam satu siklus, ambang buktinya
diperketat agar tidak ada pola yang lolos karena kebetulan).

ATURAN LULUS GERBANG (dikunci D108-G; di SAMPING ambang lama
proyek yang tetap berlaku — n total >= 20, n per kelompok
>= 8, |Spearman| >= 0,30, beda nilai tengah >= ambang praktis):
- selang kepercayaan 95% korelasi TIDAK menyentuh 0, DAN
- nilai-p sesudah koreksi FDR (Benjamini–Hochberg) dalam
  kelompok uji siklus itu < 0,05.
Pola yang gagal: status "ditahan gerbang statistik" dengan
alasan eksplisit (selang menyentuh 0 / gagal FDR / korelasi
tidak terhitung), tercatat di keluaran siklus — tidak hilang
diam-diam.

PENEGAKAN KERAS (D109-G, persetujuan user 2026-12-02 13:51
WIB): sejak keputusan ini gerbang MENEGAKKAN, bukan hanya
mencatat. terapkan_penegakan() memutuskan status akhir setiap
pola: pola yang gagal gerbang OTOMATIS TERTAHAN dari blok
terbit penghubung kejadian (tidak masuk daftar pola terbit
di snapshot maupun konteks chat); pola yang lolos terbit
seperti biasa. Bila gerbang TIDAK TERSEDIA (venv statistik
absen/error), semantiknya dibedakan tajam: pola BARU
berstatus "BELUM DIPERIKSA" dan tertahan dari terbit dengan
alasan eksplisit itu, sedangkan pola yang SUDAH terbit di
snapshot sebelumnya TIDAK dicabut oleh ketiadaan gerbang.
Siklus dan sinkron tetap berhasil — gagal-lunak untuk jalur
data, keras untuk penerbitan baru.

Pasangan data TIDAK didefinisikan ulang di sini: untuk keluarga
penghubung kejadian, pasangan ditangkap dari perhitungan
penghubung_kejadian.hitung_semua() itu sendiri (pembungkus
sementara atas _uji_pasangan, dipulihkan sesudahnya) sehingga
definisinya persis modul penerbitnya. Untuk keluarga Laporan
Wawasan Pertama (uji retroaktif D108-G), pasangan direkonstruksi
persis definisi skrip analisis aslinya
(docs/research/wawasan_pertama_analisis.py).

Paket pingouin tinggal di venv statistik (stat_venv.py). Bila
venv/paket tidak tersedia, gerbang mengembalikan status tidak
tersedia + alasan; pemanggil mencatatnya dan siklus TIDAK
gagal karenanya.

PEMBENAHAN WP-4 (D173-G, keputusan user pra-setuju Mandat
Human Gate v3.0, 2026-12-04):
- ESS (ukuran sampel efektif — koreksi autokorelasi deret
  waktu): untuk setiap pasangan deret dihitung autokorelasi
  lag-1 kedua deret (r1 dan r1'), lalu
  n_efektif = n x (1 - r1.r1') / (1 + r1.r1'). Syarat sampel
  minimum kini memakai n_efektif >= 20 (bukan n mentah), dan
  lebar selang kepercayaan 95% dihitung ulang dengan
  n_efektif (Fisher-z, galat baku 1/sqrt(n_efektif - 3)).
  Nilai n, n_efektif, r1, r1' tercatat di keluaran pola agar
  dapat diaudit.
- FDR (pengendali proporsi temuan palsu antar-banyak-pola):
  pembagi keluarga Benjamini-Hochberg DIKUNCI pada ukuran
  pra-daftar dan tidak pernah menyusut saat pola pensiun:
  M_W = 30 (keluarga W), M_P = 17 (keluarga P), gabungan
  lintas keluarga M_total = 47. Koreksi BH kini dihitung kode
  modul ini dengan pembagi terkunci itu (bukan lagi jumlah
  pola yang kebetulan terhitung pada siklus berjalan).
- Stabilitas sekuensial (anti intip-berulang): pola BARU
  hanya boleh terbit pertama kali bila (a) lulus evaluasi
  pada >= 2 evaluasi berjarak >= 7 hari, atau (b) nilai-q
  (pFdr) <= 0,025 pada evaluasi pertama. Riwayat evaluasi
  per pola dicatat di registri evaluasi pola
  (docs/learning/REGISTRI_EVALUASI_POLA.json — mekanisme
  berkas penanda yang sama seperti penanda_analisis.json;
  berkas vonis PENILAIAN_GERBANG.json tidak dapat menampung
  pelacakan per-evaluasi karena ia hanya menyimpan vonis
  terakhir siklus penilaian SI-07 — keterbatasan ini dicatat
  terbuka di CHANGELOG Entri 110-G). Pola yang sudah terbit
  sebelum WP-4 tidak dicabut oleh aturan ini.
"""

import json
import math
import sqlite3
import statistics
from datetime import date, timedelta
from pathlib import Path

import stat_venv

ALPHA_FDR = 0.05

# --- Konstanta terkunci WP-4 (D173-G) ---
# Pembagi keluarga FDR (pengendali proporsi temuan palsu)
# pra-registrasi: DIKUNCI, tidak pernah menyusut saat pola
# pensiun (mis. P5 pensiun SI-21 tidak menurunkan M_P).
M_W_TERKUNCI = 30   # keluarga W (Laporan Wawasan Pertama)
M_P_TERKUNCI = 17   # keluarga P (penghubung kejadian)
M_TOTAL_TERKUNCI = 47  # gabungan lintas keluarga (30 + 17)
# Syarat sampel minimum kini atas ukuran sampel efektif.
N_EFEKTIF_MIN = 20
# Jalur cepat stabilitas sekuensial: q <= 0,025 pada evaluasi
# pertama boleh terbit tanpa menunggu evaluasi kedua.
Q_STABILITAS_CEPAT = 0.025
# Registri evaluasi pola untuk stabilitas sekuensial
# (mekanisme berkas penanda, seperti penanda_analisis.json).
REGISTRI_EVALUASI_DEFAULT = (Path(__file__).resolve().parent
                             / "docs" / "learning"
                             / "REGISTRI_EVALUASI_POLA.json")

# Penanda mode gerbang sejak D109-G: gerbang menegakkan
# (memblokir terbit), bukan mode catat D108-G.
MODE_PENEGAKAN = "penegakan-keras"

ATURAN_PENEGAKAN_TEKS = (
    "Penegakan keras (D109-G): pola yang gagal gerbang "
    "statistik otomatis ditahan dari blok terbit penghubung "
    "kejadian. Bila gerbang tidak tersedia, pola baru "
    "berstatus 'belum diperiksa' dan ditahan dari terbit, "
    "sedangkan pola yang sudah terbit sebelumnya tidak "
    "dicabut oleh ketiadaan gerbang.")

ATURAN_TEKS = (
    "Pola hanya lolos gerbang statistik bila ukuran sampel "
    "efektifnya (ESS — koreksi autokorelasi lag-1, D173-G) "
    ">= 20, selang kepercayaan 95% yang dihitung dengan ukuran "
    "sampel efektif itu tidak menyentuh 0, DAN nilai-p sesudah "
    "koreksi FDR dengan pembagi keluarga terkunci "
    "pra-registrasi (W=30, P=17, gabungan 47) < 0,05; gerbang "
    "ini di samping ambang lama proyek (per kelompok>=8, "
    "|Spearman|>=0,30, beda nilai tengah praktis) yang tetap "
    "berlaku. Pola baru juga wajib lolos stabilitas sekuensial "
    "(>= 2 evaluasi berjarak >= 7 hari atau nilai-q <= 0,025) "
    "sebelum promosi pertamanya.")

# Kode yang dijalankan di interpreter venv statistik. Muatan:
# {"pasangan": {id: [[x, y], ...]}}; keluaran: {versi,
# perPola: {id: {n, rho, pMentah}}}. Selang kepercayaan dan
# koreksi FDR TIDAK lagi dihitung di sini (WP-4, D173-G):
# selang dihitung ulang modul ini dengan n efektif (ESS),
# dan koreksi Benjamini-Hochberg dihitung modul ini dengan
# pembagi terkunci pra-registrasi.
_KODE_VENV = r"""
import json, sys
try:
    import pingouin as pg
except Exception as e:
    print(json.dumps({"_galat": f"paket pingouin tidak terimpor: {e}"}))
    sys.exit(0)

with open(sys.argv[1], encoding="utf-8") as f:
    muatan = json.load(f)
per = {}
for pid, pasangan in muatan["pasangan"].items():
    xs = [p[0] for p in pasangan]
    ys = [p[1] for p in pasangan]
    entri = {"n": len(pasangan), "rho": None, "pMentah": None}
    if len(pasangan) >= 3 and len(set(xs)) > 1 and len(set(ys)) > 1:
        try:
            c = pg.corr(xs, ys, method="spearman").iloc[0]
            entri["n"] = int(c["n"])
            entri["rho"] = float(c["r"])
            entri["pMentah"] = float(c["p_val"])
        except Exception:
            pass
    per[pid] = entri
print(json.dumps({"versi": pg.__version__, "perPola": per}))
"""


# ------------------------------------------------- ESS (D173-G)

def _pearson(a, b):
    """Korelasi Pearson murni; None bila tak terhitung
    (n < 3 atau salah satu seri tetap)."""
    if len(a) != len(b) or len(a) < 3:
        return None
    ma, mb = statistics.fmean(a), statistics.fmean(b)
    sa = math.sqrt(sum((v - ma) ** 2 for v in a))
    sb = math.sqrt(sum((v - mb) ** 2 for v in b))
    if sa == 0 or sb == 0:
        return None
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (sa * sb)


def _lag1(seri):
    """Autokorelasi lag-1 (Pearson seri vs geserannya satu
    langkah, urutan pasangan = urutan tanggal). None bila tak
    terhitung."""
    if len(seri) < 4:
        return None
    return _pearson(seri[:-1], seri[1:])


def hitung_ess(pasangan):
    """ESS (ukuran sampel efektif) satu pasangan deret
    (D173-G): n_efektif = n x (1 - r1.r1') / (1 + r1.r1'),
    dengan r1 autokorelasi lag-1 deret prediktor dan r1'
    deret hasil. Autokorelasi yang tak terhitung (seri
    terlalu pendek/tetap) diperlakukan 0 pada hasil kali —
    arah netral yang dinyatakan terbuka di keluaran (r
    tercatat None). Mengembalikan {n, nEfektif, rLag1X,
    rLag1Y} (nEfektif float penuh; pembulatan di pemanggil)."""
    xs = [float(p[0]) for p in pasangan]
    ys = [float(p[1]) for p in pasangan]
    n = len(pasangan)
    r1 = _lag1(xs)
    r1p = _lag1(ys)
    hasil_kali = (r1 or 0.0) * (r1p or 0.0)
    # Pengaman numerik: |hasil kali| < 1 menurut konstruksi
    # korelasi; jepit menjauh dari singularitas +-1.
    hasil_kali = max(-0.999, min(0.999, hasil_kali))
    n_eff = n * (1.0 - hasil_kali) / (1.0 + hasil_kali) if n else 0.0
    return {"n": n, "nEfektif": n_eff, "rLag1X": r1, "rLag1Y": r1p}


def _selang_fisher_ess(rho, n_efektif):
    """Selang kepercayaan 95% Fisher-z atas rho dengan galat
    baku dari n efektif: 1/sqrt(n_efektif - 3). None bila rho
    tak terhitung atau n_efektif <= 3 (selang tak terbentuk —
    gerbang menahan pola dengan alasan itu)."""
    if rho is None or n_efektif is None or n_efektif <= 3:
        return None
    if abs(rho) >= 1.0:
        return [rho, rho]
    z = math.atanh(rho)
    se = 1.0 / math.sqrt(n_efektif - 3.0)
    return [math.tanh(z - 1.96 * se), math.tanh(z + 1.96 * se)]


def koreksi_bh(peta_p, m):
    """Benjamini-Hochberg dengan pembagi m YANG DIBERIKAN
    pemanggil (terkunci pra-registrasi, D173-G) — bukan
    jumlah nilai-p yang kebetulan ada. peta_p: {id: p mentah
    atau None}. Mengembalikan {id: p sesudah koreksi atau
    None}. Rumus baku langkah-naik dengan monotonisasi dari
    peringkat terbesar."""
    item = sorted(((p, k) for k, p in peta_p.items()
                   if p is not None), key=lambda x: x[0])
    out = {k: None for k in peta_p}
    adj = [0.0] * len(item)
    berjalan = 1.0
    for i in range(len(item) - 1, -1, -1):
        p, _k = item[i]
        berjalan = min(berjalan, p * m / (i + 1))
        adj[i] = min(1.0, berjalan)
    for (p, k), a in zip(item, adj):
        out[k] = a
    return out


def _r2(x):
    return None if x is None else round(float(x), 2)


def _r4(x):
    return None if x is None else round(float(x), 4)


def gerbang_dari_pasangan(keluarga, m_fdr=None):
    """Terapkan gerbang pada satu keluarga uji.
    keluarga: {id: [(x, y), ...]} — SEMUA pola yang diuji dalam
    siklus/keluarga itu (bukan hanya yang terbit), karena koreksi
    FDR berlaku atas seluruh kelompok uji. m_fdr: pembagi
    Benjamini-Hochberg; None -> jumlah pola keluarga ini.
    Pemanggil keluarga resmi WAJIB memberi pembagi terkunci
    pra-registrasi (M_W_TERKUNCI / M_P_TERKUNCI, D173-G) agar
    pembagi tidak menyusut saat pola pensiun. Mengembalikan
    dict {tersedia, ...} — tidak pernah melempar keluar.

    Gerbang WP-4 (D173-G): pola lolos bila (1) ukuran sampel
    efektif (ESS, koreksi autokorelasi lag-1) >= 20, (2) selang
    kepercayaan 95% yang dihitung dengan n efektif TIDAK
    menyentuh 0, dan (3) nilai-p sesudah koreksi FDR dengan
    pembagi terkunci < 0,05."""
    muatan = {"pasangan": {
        pid: [[float(x), float(y)] for x, y in pasangan]
        for pid, pasangan in keluarga.items()}}
    try:
        mentah = stat_venv.jalankan(_KODE_VENV, muatan)
    except stat_venv.VenvTidakTersedia as e:
        return {"tersedia": False, "alasan": str(e), "hasil": {}}
    per = mentah.get("perPola") or {}
    m_pakai = int(m_fdr) if m_fdr else len(keluarga)
    p_fdr = koreksi_bh(
        {pid: (per.get(pid) or {}).get("pMentah") for pid in keluarga},
        m_pakai)
    hasil = {}
    for pid, pasangan in keluarga.items():
        e = per.get(pid) or {}
        ess = hitung_ess(pasangan)
        n_eff = ess["nEfektif"]
        rho = e.get("rho")
        sk = _selang_fisher_ess(rho, n_eff)
        pf = p_fdr.get(pid)
        alasan = []
        if rho is None or pf is None:
            alasan.append(
                "korelasi tidak terhitung (pasangan terlalu "
                "sedikit atau seri tetap)")
        else:
            if n_eff < N_EFEKTIF_MIN:
                alasan.append(
                    "ukuran sampel efektif (ESS, koreksi "
                    f"autokorelasi) {n_eff:.1f} < {N_EFEKTIF_MIN} "
                    f"(n mentah {ess['n']})")
            if sk is None:
                alasan.append(
                    "selang kepercayaan 95% (ESS) tidak terbentuk "
                    f"karena ukuran sampel efektif {n_eff:.1f} "
                    "<= 3")
            elif sk[0] <= 0.0 <= sk[1]:
                alasan.append(
                    "selang kepercayaan 95% menyentuh 0 "
                    f"({_r2(sk[0])} s.d. {_r2(sk[1])})")
            if pf >= ALPHA_FDR:
                alasan.append(
                    "nilai-p sesudah koreksi FDR "
                    f"{pf:.3g} >= {ALPHA_FDR}")
        hasil[pid] = {
            "n": ess["n"],
            "nEfektif": round(n_eff, 1),
            "rLag1X": _r4(ess["rLag1X"]),
            "rLag1Y": _r4(ess["rLag1Y"]),
            "rho": _r2(rho),
            "sk95": [_r2(sk[0]), _r2(sk[1])] if sk else None,
            "pMentah": e.get("pMentah"),
            "pFdr": pf,
            "lolosGerbang": not alasan,
            "alasanDitahan": alasan,
        }
    return {"tersedia": True, "paket": {"pingouin": mentah.get("versi")},
            "alphaFdr": ALPHA_FDR, "mFdr": m_pakai,
            "pembagiFdrTerkunci": bool(m_fdr),
            "hasil": hasil}


def gerbang_gabungan(conn):
    """Koreksi FDR gabungan lintas keluarga (D173-G): nilai-p
    mentah kedua keluarga (W 30 uji + P 17 uji) dikoreksi
    Benjamini-Hochberg BERSAMA dengan pembagi terkunci
    M_TOTAL_TERKUNCI = 47. Mengembalikan {tersedia, mTotal,
    perKeluarga: {keluarga: {id: pFdrGabungan}}}. Fungsi ini
    bahan audit gabungan; vonis terbit per keluarga tetap
    memakai pembagi keluarganya yang terkunci (30/17) lewat
    gerbang_wawasan / gerbang_penghubung."""
    pasangan_w = pasangan_wawasan(conn)
    pasangan_p, _hasil_p, _meta_p = pasangan_penghubung(conn)
    semua = {}
    for pid, ps in pasangan_w.items():
        semua[f"W:{pid}"] = ps
    for pid, ps in pasangan_p.items():
        semua[f"P:{pid}"] = ps
    muatan = {"pasangan": {
        pid: [[float(x), float(y)] for x, y in ps]
        for pid, ps in semua.items()}}
    try:
        mentah = stat_venv.jalankan(_KODE_VENV, muatan)
    except stat_venv.VenvTidakTersedia as e:
        return {"tersedia": False, "alasan": str(e),
                "mTotal": M_TOTAL_TERKUNCI, "perKeluarga": {}}
    per = mentah.get("perPola") or {}
    adj = koreksi_bh(
        {pid: (per.get(pid) or {}).get("pMentah") for pid in semua},
        M_TOTAL_TERKUNCI)
    per_keluarga = {"wawasanPertama": {}, "penghubungKejadian": {}}
    for kunci, nilai in adj.items():
        kel, pid = kunci.split(":", 1)
        nama = ("wawasanPertama" if kel == "W"
                else "penghubungKejadian")
        per_keluarga[nama][pid] = nilai
    return {"tersedia": True, "mTotal": M_TOTAL_TERKUNCI,
            "mW": M_W_TERKUNCI, "mP": M_P_TERKUNCI,
            "perKeluarga": per_keluarga}


# --------------------------------------- stabilitas sekuensial

def baca_registri_evaluasi(path=None):
    """Baca registri evaluasi pola (stabilitas sekuensial,
    D173-G). Mengembalikan {id: {keluarga, jumlahEvaluasi,
    evaluasiPertama, evaluasiTerakhir, pernahTerbit}}; berkas
    hilang/rusak -> {} (semua pola diperlakukan belum pernah
    dievaluasi — arah aman untuk pola baru, dan pola lama
    dilindungi pengecualian terbit_sebelumnya)."""
    p = Path(path) if path is not None else REGISTRI_EVALUASI_DEFAULT
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        per = data.get("perPola")
        return per if isinstance(per, dict) else {}
    except Exception:
        return {}


def state_evaluasi_termasuk(state, entri, tanggal_iso):
    """Terapkan SATU evaluasi bertanggal tanggal_iso ke salinan
    state registri (di memori): untuk setiap (keluarga, id) di
    entri, bila tanggal_iso lebih baru dari evaluasiTerakhir
    tercatat, jumlahEvaluasi bertambah 1 dan tanggal terakhir
    maju; evaluasi pada tanggal yang sama TIDAK dihitung dua
    kali (satu evaluasi per tanggal data). Mengembalikan state
    baru (masukan tidak diubah)."""
    baru = {k: dict(v) for k, v in (state or {}).items()}
    for keluarga, pid in entri:
        kunci = f"{keluarga}:{pid}"
        e = baru.setdefault(kunci, {
            "keluarga": keluarga, "jumlahEvaluasi": 0,
            "evaluasiPertama": None, "evaluasiTerakhir": None,
            "pernahTerbit": False})
        if e.get("evaluasiTerakhir") is None:
            e["jumlahEvaluasi"] = 1
            e["evaluasiPertama"] = tanggal_iso
            e["evaluasiTerakhir"] = tanggal_iso
        elif tanggal_iso and tanggal_iso > e["evaluasiTerakhir"]:
            e["jumlahEvaluasi"] = int(e.get("jumlahEvaluasi") or 0) + 1
            e["evaluasiTerakhir"] = tanggal_iso
    return baru


def simpan_registri_evaluasi(state, path=None):
    """Tulis registri evaluasi pola. Mengembalikan True bila
    tertulis. Pemanggil jalur resmi membungkusnya gagal-lunak:
    kegagalan catat tidak pernah menggagalkan pembangunan
    blok/siklus."""
    p = Path(path) if path is not None else REGISTRI_EVALUASI_DEFAULT
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(
        {"versi": 1, "usulan": "stabilitas sekuensial WP-4 (D173-G)",
         "perPola": state}, ensure_ascii=False, indent=1),
        encoding="utf-8")
    return True


def _lolos_stabilitas(pid, keluarga, state, q):
    """Putusan stabilitas sekuensial untuk pola yang akan
    terbit PERTAMA kali. Mengembalikan (lolos, alasan).
    Lolos bila (a) tercatat >= 2 evaluasi dengan jarak
    evaluasi pertama-terakhir >= 7 hari, atau (b) q <= 0,025.
    State kosong/tak dikenal -> tidak lolos jalur (a)."""
    e = (state or {}).get(f"{keluarga}:{pid}") or {}
    if q is not None and q <= Q_STABILITAS_CEPAT:
        return True, (f"nilai-q {q:.3g} <= {Q_STABILITAS_CEPAT} "
                      "pada evaluasi pertama (jalur cepat "
                      "stabilitas, D173-G)")
    pertama, terakhir = e.get("evaluasiPertama"), e.get("evaluasiTerakhir")
    jumlah = int(e.get("jumlahEvaluasi") or 0)
    if jumlah >= 2 and pertama and terakhir:
        try:
            jarak = (date.fromisoformat(terakhir)
                     - date.fromisoformat(pertama)).days
        except ValueError:
            jarak = 0
        if jarak >= 7:
            return True, (f"lulus {jumlah} evaluasi berjarak "
                          f"{jarak} hari ({pertama} s.d. "
                          f"{terakhir})")
    return False, (
        f"baru tercatat {jumlah} evaluasi "
        f"({pertama or '-'} s.d. {terakhir or '-'}); promosi "
        "pertama butuh >= 2 evaluasi berjarak >= 7 hari atau "
        f"nilai-q <= {Q_STABILITAS_CEPAT} (D173-G)")


# ------------------------------------------------- penegakan

def terbit_sebelumnya_dari_snapshot():
    """Id pola penghubung yang terbit di snapshot terbit
    terakhir (GARMIN_HOME/snapshot.json — pada jalur sync,
    salinan staging dari snapshot terbit; pada build mandiri,
    berkas itu sendiri sebelum ditimpa build ini). Dipakai
    HANYA untuk semantik gerbang-tidak-tersedia D109-G: pola
    yang sudah terbit tidak dicabut oleh ketiadaan gerbang.
    Kegagalan baca apa pun -> himpunan kosong (semua pola
    diperlakukan sebagai baru — arah yang aman)."""
    import json
    from pathlib import Path
    try:
        from history_store import GARMIN_HOME
        data = json.loads(
            (Path(GARMIN_HOME) / "snapshot.json").read_text(
                encoding="utf-8"))
        return {p.get("id") for p in
                ((data.get("penghubungKejadian") or {}).get("pola")
                 or [])
                if isinstance(p, dict) and p.get("id")}
    except Exception:
        return set()
