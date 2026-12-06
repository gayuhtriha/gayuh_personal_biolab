#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-43 — Refleksi multi-trajektori + peringkat konsensus
untuk daftar pendek hipotesis pola.

LATAR (riset teknologi AI 2026-12-03, Bidang 1; agen
analisis Finch pada Robin [A2]; agen Refleksi AI
Co-Scientist [A3]): sebelum daftar usulan pola masuk
antrean penilaian gerbang, setiap usulan dilewatkan 2–3
lintasan penilaian INDEPENDEN dari sudut pandang berbeda,
lalu diambil konsensus + peringkatnya. Meniru konsensus
multi-trajektori Finch dan refleksi Co-Scientist pada
skala satu pengguna — tanpa turnamen penuh, yang
berlebihan untuk volume usulan proyek.

Tiga lintasan di sini adalah penilaian terprogram
(deterministik, angka dihitung kode — bukan penilaian
model bahasa):
- Lintasan A "kekuatan statistik": besar |rho|, jarak
  selang kepercayaan dari 0, nilai-p terkoreksi FDR,
  jumlah pasangan.
- Lintasan B "ketahanan konteks": rasio ukuran sampel
  efektif (substrat SI-32), konsistensi bingkai deviasi
  (substrat SI-35), kestabilan profil jarak (substrat
  SI-41) — seberapa rapuh usulan terhadap perancu dan
  pilihan bingkai.
- Lintasan C "kebaruan vs registri": apakah usulan
  pertanyaan yang sungguh baru, atau varian/duplikat
  usulan lain (akar soal yang sama, kemiripan judul
  lintas keluarga).

Konsensus: usulan LOLOS SARINGAN bila >= 2 dari 3
lintasan berskor >= 50; peringkat dari rerata ketiga
lintasan. MURNI PENYARINGAN INTERNAL: vonis gerbang
tetap satu-satunya penentu terbit — modul ini tidak
mengubah status pola apa pun, hanya mencatat perilaku
saringannya atas himpunan usulan tercatat (penilaian
gerbang terakhir: 47 usulan, 17 P + 30 W; termasuk P5
yang sesudah penilaian itu dipensiunkan D142-G —
kehadirannya di himpunan dicatat apa adanya).
"""
import json
import re
from pathlib import Path

VERSI = 1
AMBANG_LINTASAN = 50.0

_DASAR = Path(__file__).resolve().parent.parent / "docs" / "learning"  # WP-3: akar proyek
SUBSTRAT = _DASAR / "REFLEKSI_USULAN.json"
BERKAS_GERBANG = _DASAR / "PENILAIAN_GERBANG.json"
BERKAS_ESS = _DASAR / "ESS_BAYANGAN.json"
BERKAS_POLA = _DASAR / "POLA_BAYANGAN.json"

_STOP = {"yang", "hari", "malam", "hari-hari", "vs", "dan",
         "ke", "di", "dari", "sesudah", "setelah", "sebelum",
         "lebih", "cenderung", "pada", "ini", "itu", "w01",
         "w02", "rata-rata"}


def _akar(pid):
    """Akar soal: W01:steps -> W01; W05a -> W05; P1a -> P1."""
    dasar = pid.split(":")[0]
    m = re.match(r"^([PW]\d+)", dasar)
    return m.group(1) if m else dasar


def _token(judul):
    kata = re.findall(r"[a-z]+", judul.lower())
    return {k for k in kata if k not in _STOP and len(k) > 2}


def _skor_a(u):
    rho = abs(u.get("rho") or 0.0)
    s = 40.0 * min(rho, 0.8) / 0.8
    sk = u.get("sk95") or [None, None]
    if sk[0] is not None and sk[1] is not None:
        if sk[1] < 0 or sk[0] > 0:
            dekat = min(abs(sk[0]), abs(sk[1]))
            s += 30.0 * min(1.0, dekat / 0.15)
    p = u.get("pFdr")
    if p is not None:
        if p < 0.05:
            s += 20.0
        else:
            s += 20.0 * max(0.0, (0.5 - p) / 0.5)
    n = u.get("n") or 0
    s += 10.0 * min(n, 64) / 64
    return round(s, 1)


def _skor_b(u, ess, dev, lag):
    s = 0.0
    bendera = []
    e = ess.get((u["_keluarga"], u["id"]))
    if e is not None and e.get("rasioEss") is not None:
        s += 50.0 * max(0.0, min(1.0, e["rasioEss"]))
    else:
        s += 25.0
        bendera.append("tanpa ukuran sampel efektif")
    dv = dev.get((u["_keluarga"], u["id"]))
    if dv is not None:
        klas = (dv.get("klasifikasi") or "").lower()
        if "berbalik" in klas:
            s += 0.0
        elif "stabil" in klas or "menguat" in klas:
            s += 30.0
        elif "melemah" in klas:
            s += 15.0
        else:
            s += 15.0
            bendera.append(f"klasifikasi deviasi: {klas}")
    else:
        s += 15.0
        bendera.append("bingkai deviasi tak terhitung")
    lg = lag.get((u["_keluarga"], u["id"]))
    if lg is not None:
        berbalik = False
        for _j, entri in (lg.get("perLag") or {}).items():
            r = entri.get("rho")
            if (r is not None and u.get("rho")
                    and abs(r) >= 0.30
                    and (r > 0) != (u["rho"] > 0)):
                berbalik = True
        if berbalik:
            s += 0.0
        elif lg.get("puncakDiBasis"):
            s += 20.0
        else:
            s += 10.0
    else:
        s += 10.0
        bendera.append("profil jarak tak terhitung")
    return round(s, 1), bendera


def _skor_c(usulan):
    """Kebaruan: dalam satu akar soal, hanya usulan
    terkuat yang 'baru'; kemiripan judul lintas keluarga
    membatasi usulan yang lebih lemah."""
    skor = {}
    per_akar = {}
    for u in usulan:
        per_akar.setdefault(_akar(u["id"]), []).append(u)
    for _akar_id, grup in per_akar.items():
        terkuat = max(grup, key=lambda x: abs(x.get("rho") or 0))
        for u in grup:
            skor[u["id"]] = 100.0 if u is terkuat else 45.0
    pasangan_mirip = []
    for i, a in enumerate(usulan):
        for b in usulan[i + 1:]:
            if a["_keluarga"] == b["_keluarga"]:
                continue
            ta, tb = _token(a["judul"]), _token(b["judul"])
            if not ta or not tb:
                continue
            j = len(ta & tb) / len(ta | tb)
            if j >= 0.45:
                lemah = (a if abs(a.get("rho") or 0)
                         <= abs(b.get("rho") or 0) else b)
                skor[lemah["id"]] = min(skor[lemah["id"]], 40.0)
                pasangan_mirip.append(
                    {"a": a["id"], "b": b["id"],
                     "jaccard": round(j, 2),
                     "dibatasi": lemah["id"]})
    return skor, pasangan_mirip


def _muat_json(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:
        return None


def hitung_refleksi():
    gerbang = _muat_json(BERKAS_GERBANG) or {}
    usulan = []
    for entri in gerbang.get("penghubung") or []:
        e = dict(entri)
        e["_keluarga"] = "penghubungKejadian"
        usulan.append(e)
    for entri in gerbang.get("wawasan") or []:
        e = dict(entri)
        e["_keluarga"] = "wawasanPertama"
        usulan.append(e)

    ess_dok = _muat_json(BERKAS_ESS) or {}
    ess = {(e["keluarga"], e["id"]): e
           for e in ess_dok.get("perPola") or []}
    pola_dok = _muat_json(BERKAS_POLA) or {}
    dev = {(e["keluarga"], e["id"]): e
           for e in (pola_dok.get("deviasiBingkai") or {})
           .get("perPola") or []}
    lag = {(e["keluarga"], e["id"]): e
           for e in (pola_dok.get("profilLag") or {})
           .get("perPola") or []}

    skor_c, pasangan_mirip = _skor_c(usulan)
    hasil = []
    for u in usulan:
        sa = _skor_a(u)
        sb, bendera = _skor_b(u, ess, dev, lag)
        sc = skor_c[u["id"]]
        lolos = sum(1 for s in (sa, sb, sc)
                    if s >= AMBANG_LINTASAN) >= 2
        hasil.append({
            "id": u["id"], "keluarga": u["_keluarga"],
            "judul": u.get("judul"),
            "statusGerbang": u.get("statusAkhir"),
            "lolosGerbangStatistik": u.get("lolosGerbang"),
            "skorKekuatanStatistik": sa,
            "skorKetahananKonteks": sb,
            "skorKebaruan": sc,
            "rerata": round((sa + sb + sc) / 3, 1),
            "lolosSaringan": lolos,
            "lintasanDiBawahAmbang": [
                nama for nama, s in
                (("kekuatan statistik", sa),
                 ("ketahanan konteks", sb),
                 ("kebaruan", sc)) if s < AMBANG_LINTASAN],
            "benderaData": bendera,
        })
    hasil.sort(key=lambda h: -h["rerata"])

    def _terbit(h):
        return (h["statusGerbang"] or "").startswith("TERBIT")

    silang = {
        "terbitDanLolosSaringan": sum(
            1 for h in hasil if _terbit(h) and h["lolosSaringan"]),
        "terbitDanGugurSaringan": [
            h["id"] for h in hasil
            if _terbit(h) and not h["lolosSaringan"]],
        "ditahanDanLolosSaringan": [
            h["id"] for h in hasil
            if not _terbit(h) and h["lolosSaringan"]],
        "ditahanDanGugurSaringan": sum(
            1 for h in hasil
            if not _terbit(h) and not h["lolosSaringan"]),
    }
    return {
        "versi": VERSI,
        "mode": "penyaringan internal",
        "tampilKeUser": False,
        "usulan": "SI-43",
        "sumberUsulan": ("PENILAIAN_GERBANG.json (penilaian "
                         "berkala SI-07): 17 penghubung + "
                         "30 wawasan; P5 termasuk sebagai "
                         "usulan tercatat (dipensiunkan "
                         "sesudah penilaian, D142-G)"),
        "aturanKonsensus": (f"lolos saringan bila >= 2 dari "
                            f"3 lintasan >= {AMBANG_LINTASAN:.0f}; "
                            "peringkat dari rerata tiga lintasan"),
        "jumlahUsulan": len(hasil),
        "jumlahLolosSaringan": sum(1 for h in hasil
                                   if h["lolosSaringan"]),
        "tabSilangGerbang": silang,
        "pasanganMiripLintasKeluarga": pasangan_mirip,
        "peringkat": hasil,
        "catatan": (
            "Saringan ini TIDAK mengubah vonis gerbang atau "
            "status pola apa pun — ia menunjukkan perilaku "
            "penyaringan hulu: usulan terbit yang gugur "
            "saringan adalah daftar perhatian (bukan "
            "penarikan), dan usulan tertahan yang lolos "
            "saringan adalah kandidat antrean penilaian "
            "berikutnya (bukan promosi)."),
    }


def jalankan_dan_catat(path=SUBSTRAT):
    hasil = hitung_refleksi()
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hasil, ensure_ascii=False,
                               indent=1), encoding="utf-8")
    return hasil


if __name__ == "__main__":
    _h = jalankan_dan_catat()
    _tg = _h["tabSilangGerbang"]["terbitDanGugurSaringan"]
    print(f"Refleksi usulan: {_h['jumlahUsulan']} usulan, "
          f"{_h['jumlahLolosSaringan']} lolos saringan; "
          f"terbit-gugur {_tg}; tercatat di {SUBSTRAT}")
