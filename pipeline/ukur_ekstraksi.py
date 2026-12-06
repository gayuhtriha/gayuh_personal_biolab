#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SI-73 (D164-G) — Penilai mutu ekstraksi logger konteks.

Mengukur ketepatan ekstraksi teks bebas Bahasa Indonesia
campuran (jalur model AI bawaan chat — pengekstrak buta
mengekstrak dari berkas teks saja, tanpa melihat label)
terhadap korpus berlabel emas buatan tangan
(docs/learning/KORPUS_EKSTRAKSI_SI73.json), dan menulis
hasilnya ke docs/learning/UKUR_EKSTRAKSI_SI73.json.

AMBANG (dinyatakan riset SEBELUM pengukuran, tidak diubah
sesudah melihat hasil):
- Ketepatan kelas berdampak-baseline (gejala_badan &
  obat_suplemen — kelas yang entrinya mengubah baseline /
  berisiko medis) >= 90%: didefinisikan sebagai recall DAN
  precision per kelas sama-sama >= 0,90 (entri gejala yang
  hilang = data persepsi hilang; entri gejala palsu = hari
  terbuang dari baseline — dua arah sama-sama penting).
- Ketepatan rentang waktu (mulai & selesai sama persis)
  >= 95% atas entri emas yang memang berentang jam.
Kelas di bawah ambang tetap di jenjang konfirmasi eksplisit
pada desain SI-72 — penilai ini hanya melaporkan.

Metrik lain (deskriptif, tanpa ambang): ketepatan durasi,
kesamaan himpunan kelas pada kalimat multi-entri, tumpang
tindih sublabel (Jaccard), ketepatan acuan hari, ketepatan
kata intensitas, penanganan kalimat samar (dinilai
terpisah), dan kalimat tanpa entri (harus tetap kosong).

Semua angka dihitung kode dari dua berkas JSON. Penilai
tidak memanggil model apa pun dan tidak menulis data user.
"""
import json
from pathlib import Path

AKAR = Path(__file__).resolve().parent
DIR_BELAJAR = AKAR / "docs" / "learning"
BERKAS_EMAS = DIR_BELAJAR / "KORPUS_EKSTRAKSI_SI73.json"
BERKAS_HASIL = DIR_BELAJAR / "KORPUS_EKSTRAKSI_SI73_HASIL.json"
BERKAS_KELUARAN = DIR_BELAJAR / "UKUR_EKSTRAKSI_SI73.json"

KELAS_BERDAMPAK = ("gejala_badan", "obat_suplemen")
AMBANG_KELAS = 0.90
AMBANG_WAKTU = 0.95


def _cocokkan(emas, hasil):
    """Pasangkan entri hasil ke entri emas berdasarkan
    kelas (serakah, satu-satu). Mengembalikan daftar
    (entri_emas, entri_hasil|None) + sisa hasil tak
    berpasangan."""
    sisa = list(hasil)
    pasangan = []
    for e in emas:
        ketemu = None
        for i, h in enumerate(sisa):
            if h.get("kelas") == e.get("kelas"):
                ketemu = sisa.pop(i)
                break
        pasangan.append((e, ketemu))
    return pasangan, sisa


def _jaccard(a, b):
    sa = {str(x).strip().lower() for x in (a or [])}
    sb = {str(x).strip().lower() for x in (b or [])}
    if not sa and not sb:
        return 1.0
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def nilai(emas_doc, hasil_doc):
    emas = {b["id"]: b for b in emas_doc["butir"]}
    hasil = {b["id"]: b for b in hasil_doc["butir"]}
    per_kelas = {}
    waktu_benar = waktu_total = 0
    durasi_benar = durasi_total = 0
    acuan_benar = acuan_total = 0
    intens_benar = intens_total = 0
    jaccard_kumpul = []
    multi_benar = multi_total = 0
    kosong_benar = kosong_total = 0
    samar_rincian = []
    rincian_salah = []

    def kelas_stat(k):
        return per_kelas.setdefault(k, {
            "n_emas": 0, "n_hasil": 0, "benar": 0})

    for bid, butir in emas.items():
        h = hasil.get(bid)
        e_entri = butir.get("entri") or []
        h_entri = (h or {}).get("entri") or []
        if butir.get("samar"):
            kandidat = butir.get("kandidat_kelas") or []
            kelas_hasil = [x.get("kelas") for x in h_entri]
            samar_rincian.append({
                "id": bid,
                "kandidat_kelas": kandidat,
                "kelas_hasil": kelas_hasil,
                "memilih_salah_satu_kandidat":
                    any(k in kandidat for k in kelas_hasil),
                "perlu_tanya": bool((h or {}).get("perlu_tanya")),
            })
            continue
        if not e_entri:
            kosong_total += 1
            if not h_entri:
                kosong_benar += 1
            else:
                rincian_salah.append({
                    "id": bid, "jenis": "mengarang_entri",
                    "kelas_hasil": [x.get("kelas")
                                     for x in h_entri]})
            continue
        if len(e_entri) > 1:
            multi_total += 1
            if {x.get("kelas") for x in e_entri} == \
                    {x.get("kelas") for x in h_entri}:
                multi_benar += 1
        pasangan, sisa = _cocokkan(e_entri, h_entri)
        for e, hh in pasangan:
            st = kelas_stat(e["kelas"])
            st["n_emas"] += 1
            if hh is None:
                rincian_salah.append({
                    "id": bid, "jenis": "entri_hilang",
                    "kelas": e["kelas"]})
                continue
            st["benar"] += 1
            if e.get("mulai") is not None \
                    and e.get("selesai") is not None:
                waktu_total += 1
                if hh.get("mulai") == e["mulai"] \
                        and hh.get("selesai") == e["selesai"]:
                    waktu_benar += 1
                else:
                    rincian_salah.append({
                        "id": bid, "jenis": "rentang_waktu",
                        "kelas": e["kelas"],
                        "emas": [e["mulai"], e["selesai"]],
                        "hasil": [hh.get("mulai"),
                                  hh.get("selesai")]})
            if e.get("durasi_menit") is not None:
                durasi_total += 1
                if hh.get("durasi_menit") == e["durasi_menit"]:
                    durasi_benar += 1
            if e.get("acuan") is not None:
                acuan_total += 1
                if hh.get("acuan") == e["acuan"]:
                    acuan_benar += 1
            if e.get("intensitas_kata"):
                intens_total += 1
                if (hh.get("intensitas_kata") or "").lower() \
                        == e["intensitas_kata"].lower():
                    intens_benar += 1
            jaccard_kumpul.append(
                _jaccard(e.get("sublabel"), hh.get("sublabel")))
        for hh in sisa:
            st = kelas_stat(hh.get("kelas"))
            rincian_salah.append({
                "id": bid, "jenis": "entri_berlebih",
                "kelas": hh.get("kelas")})
        for hh in h_entri:
            kelas_stat(hh.get("kelas"))["n_hasil"] += 1

    for st in per_kelas.values():
        st["recall"] = (round(st["benar"] / st["n_emas"], 4)
                        if st["n_emas"] else None)
        st["precision"] = (round(st["benar"] / st["n_hasil"], 4)
                           if st["n_hasil"] else None)
        r, p = st["recall"], st["precision"]
        st["f1"] = (round(2 * r * p / (r + p), 4)
                    if r and p else None)

    berdampak = {}
    for k in KELAS_BERDAMPAK:
        st = per_kelas.get(k) or {}
        lulus = bool(st.get("recall") is not None
                     and st["recall"] >= AMBANG_KELAS
                     and st.get("precision") is not None
                     and st["precision"] >= AMBANG_KELAS)
        berdampak[k] = {**st, "lulus_ambang": lulus}
    ketepatan_waktu = (round(waktu_benar / waktu_total, 4)
                       if waktu_total else None)
    return {
        "versi": 1,
        "si": "SI-73",
        "n_butir": len(emas),
        "n_butir_terjawab": len(hasil),
        "ambang_dinyatakan_sebelum_ukur": {
            "kelas_berdampak_baseline_min": AMBANG_KELAS,
            "rentang_waktu_min": AMBANG_WAKTU,
        },
        "kelas_berdampak_baseline": berdampak,
        "semua_kelas_lulus_ambang_berdampak": all(
            v["lulus_ambang"] for v in berdampak.values()),
        "rentang_waktu": {
            "benar": waktu_benar, "total": waktu_total,
            "ketepatan": ketepatan_waktu,
            "lulus_ambang": bool(
                ketepatan_waktu is not None
                and ketepatan_waktu >= AMBANG_WAKTU),
        },
        "per_kelas": per_kelas,
        "deskriptif": {
            "durasi": {"benar": durasi_benar,
                       "total": durasi_total,
                       "ketepatan": (
                           round(durasi_benar / durasi_total, 4)
                           if durasi_total else None)},
            "multi_entri_himpunan_kelas_sama": {
                "benar": multi_benar, "total": multi_total},
            "sublabel_jaccard_rata": (
                round(sum(jaccard_kumpul) / len(jaccard_kumpul), 4)
                if jaccard_kumpul else None),
            "acuan_hari": {"benar": acuan_benar,
                           "total": acuan_total,
                           "ketepatan": (
                               round(acuan_benar / acuan_total, 4)
                               if acuan_total else None)},
            "intensitas_kata": {"benar": intens_benar,
                                "total": intens_total},
            "kalimat_tanpa_entri_tetap_kosong": {
                "benar": kosong_benar, "total": kosong_total},
        },
        "kalimat_samar_dinilai_terpisah": samar_rincian,
        "rincian_kesalahan": rincian_salah,
    }


def main():
    emas_doc = json.loads(BERKAS_EMAS.read_text(encoding="utf-8"))
    hasil_doc = json.loads(
        BERKAS_HASIL.read_text(encoding="utf-8"))
    out = nilai(emas_doc, hasil_doc)
    BERKAS_KELUARAN.write_text(
        json.dumps(out, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8")
    print(json.dumps({
        "keluaran": str(BERKAS_KELUARAN),
        "semua_kelas_lulus_ambang_berdampak":
            out["semua_kelas_lulus_ambang_berdampak"],
        "rentang_waktu_lulus": out["rentang_waktu"]
        ["lulus_ambang"],
        "rentang_waktu_ketepatan": out["rentang_waktu"]
        ["ketepatan"],
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
