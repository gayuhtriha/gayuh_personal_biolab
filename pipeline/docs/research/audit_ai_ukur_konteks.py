#!/usr/bin/env python3
"""Audit AI-01: ukur ukuran konteks Chat "Tanya AI" Gayuh BioLab Graph.

READ-ONLY terhadap snapshot.json. Skrip ini hanya membaca snapshot
terbit salinan (~/workspace/garmin_base_graph/snapshot.json) dan
menghitung ukuran byte + perkiraan token untuk beberapa skenario
komposisi konteks yang masuk akal dan terdokumentasi di
agents/ai-chat-guardrails.md dan docs/SISTEM_MULTIAGEN.md Bagian 2.2:

  - Lapis 1 (14 hari) + Lapis 2 (agregat bulanan) selalu dikirim.
  - Blok aiGuardrails adalah instruksi sistem yang diterbitkan
    pipeline (build_snapshot.py -> ai_guardrails.bangun_blok).
  - dailyHistoryCompact adalah indeks ringkas riwayat penuh (D52)
    yang saat ini menggantikan jembatan Lapis 3 di jalur chat (A-29).
  - activityDetails hanya relevan bila pertanyaan menyangkut satu
    aktivitas tertentu; pipelineTests TIDAK pernah menjadi konteks
    chat yang sah (ia blok Diagnostik) — dimasukkan hanya sebagai
    pembanding "bila terkirim tidak sengaja".

Metode ukuran:
  Setiap blok diukur sebagai JSON padat UTF-8:
  json.dumps(bl, ensure_ascii=False, separators=(",", ":")).
  Ini mendekati bentuk kirim ke model (tanpa spasi indentasi berkas
  di disk). Ukuran berkas di disk dicatat terpisah sebagai stempel.

Heuristik token (dinyatakan terbuka, bukan angka pasti):
  Teks campuran Bahasa Indonesia + JSON + angka pada tokenizer model
  bahasa modern umumnya 3,0-4,0 karakter per token. Nilai tengah
  dipakai 3,5 karakter/token; laporan wajib membaca rentang
  (karakter/4,0 .. karakter/3,0), bukan nilai tengah saja.

Asumsi riwayat chat (dinyatakan terbuka):
  - Pertanyaan pengguna rata-rata 80 karakter.
  - Jawaban asisten tipikal 900 karakter (3-5 kalimat padat +
    angka; jawaban panjang 1.500 karakter dipakai sebagai uji
    sensitivitas di laporan, bukan di skrip ini).
  - Sepasang giliran = 980 karakter ~= 280 token (nilai tengah).
  - Batas riwayat yang didokumentasikan: hingga 10 giliran.
  - Tidak ada cache konteks di sisi pipeline: pada pertanyaan ke-k,
    seluruh konteks statis dikirim lagi ditambah riwayat (k-1)
    giliran. Total token masuk untuk N pertanyaan:
        N * C + T * N*(N-1)/2
    dengan C = token konteks statis, T = token sepasang giliran.

Pemeriksaan pola kredensial: skrip hanya MENGHITUNG pola token/JWT/
Bearer nyata (regex ketat) dan tidak pernah mencetak nilainya.

Jalankan: python3 audit_ai_ukur_konteks.py [path_snapshot]
"""
import hashlib
import json
import re
import sys
from pathlib import Path

SNAPSHOT = Path(sys.argv[1]) if len(sys.argv) > 1 else (
    Path(__file__).resolve().parents[2] / "snapshot.json")

KAR_PER_TOKEN_TENGAH = 3.5
KAR_PER_TOKEN_RENTANG = (4.0, 3.0)  # (optimistis, pesimistis)
KAR_PERTANYAAN = 80
KAR_JAWABAN = 900


def dumps_padat(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def ukur(obj):
    """(byte_utf8, karakter, token_tengah, token_rentang)."""
    s = dumps_padat(obj)
    b = len(s.encode("utf-8"))
    n = len(s)
    tok = n / KAR_PER_TOKEN_TENGAH
    lo = n / KAR_PER_TOKEN_RENTANG[0]
    hi = n / KAR_PER_TOKEN_RENTANG[1]
    return b, n, tok, (lo, hi)


def gabung(snap, kunci_list):
    return {k: snap[k] for k in kunci_list if k in snap}


def main():
    raw = SNAPSHOT.read_bytes()
    snap = json.loads(raw.decode("utf-8"))
    print("=" * 72)
    print("STEMPEL SNAPSHOT YANG DIUKUR")
    print(f"  berkas        : {SNAPSHOT}")
    print(f"  ukuran di disk: {len(raw):,} byte")
    print(f"  sha256        : {hashlib.sha256(raw).hexdigest()}")
    print(f"  asOf          : {snap.get('asOf')}")
    print(f"  schemaVersion : {snap.get('schemaVersion')}")
    print(f"  generatedForDate: {snap.get('generatedForDate')}")
    print(f"  rentang data  : {snap.get('rangeStart')} .. "
          f"{snap.get('rangeEnd')}")

    print()
    print("UKURAN PER BLOK (JSON padat UTF-8; token = karakter/3,5, "
          "rentang /4,0../3,0)")
    print(f"  {'blok':28s} {'byte':>9s} {'karakter':>9s} "
          f"{'token':>8s} {'rentang token':>17s}")
    for k in sorted(snap.keys()):
        b, n, tok, (lo, hi) = ukur(snap[k])
        print(f"  {k:28s} {b:9,} {n:9,} {tok:8,.0f} "
              f"{lo:7,.0f}..{hi:,.0f}")

    det = snap.get("activityDetails") or {}
    if isinstance(det, dict) and det:
        ukuran_det = sorted(ukur(v)[0] for v in det.values())
        rata_det = sum(ukuran_det) / len(ukuran_det)
        print()
        print(f"activityDetails: {len(det)} aktivitas; per detail "
              f"min {ukuran_det[0]:,} / rata-rata {rata_det:,.0f} / "
              f"maks {ukuran_det[-1]:,} byte; total "
              f"{sum(ukuran_det):,} byte")

    inti = ["atAGlance", "days", "monthlyAggregates",
            "aiGuardrails", "dailyHistoryCompact"]
    skenario = {
        "A inti terdokumentasi (Lapis 1+2 + pagar + indeks ringkas)":
            inti,
        "B = A + baselines (patokan kebiasaan)":
            inti + ["baselines"],
        "C = A + activities + 1 activityDetails (rata-rata)":
            None,  # dirakit khusus di bawah
        "D seluruh snapshot TANPA pipelineTests":
            [k for k in snap if k != "pipelineTests"],
        "E seluruh snapshot PENUH (pembanding terburuk)":
            list(snap.keys()),
    }
    print()
    print("SKENARIO KOMPOSISI KONTEKS")
    hasil = {}
    for nama, kunci in skenario.items():
        if kunci is None:
            obj = gabung(snap, inti + ["activities"])
            if det:
                satu = next(iter(det.values()))
                # pakai detail berukuran paling dekat ke rata-rata
                rata = sum(ukur(v)[0] for v in det.values()) / len(det)
                satu = min(det.values(),
                           key=lambda v: abs(ukur(v)[0] - rata))
                obj = dict(obj)
                obj["activityDetails"] = {"<satu>": satu}
            b, n, tok, (lo, hi) = ukur(obj)
        else:
            b, n, tok, (lo, hi) = ukur(gabung(snap, kunci))
        hasil[nama] = (b, n, tok)
        print(f"  {nama}")
        print(f"    byte {b:,} | karakter {n:,} | token tengah "
              f"{tok:,.0f} | rentang {lo:,.0f}..{hi:,.0f}")

    pasangan_kar = KAR_PERTANYAAN + KAR_JAWABAN
    pasangan_tok = pasangan_kar / KAR_PER_TOKEN_TENGAH
    print()
    print("RIWAYAT CHAT & PENGIRIMAN ULANG KONTEKS")
    print(f"  Asumsi: pertanyaan {KAR_PERTANYAAN} kar + jawaban "
          f"{KAR_JAWABAN} kar = {pasangan_kar} kar/giliran "
          f"~= {pasangan_tok:,.0f} token/giliran (tengah).")
    print(f"  Riwayat penuh 10 giliran = {10 * pasangan_kar:,} kar "
          f"~= {10 * pasangan_tok:,.0f} token, dikirim pada "
          f"pertanyaan ke-11 (di luar batas) / terbawa penuh sejak "
          f"pertanyaan ke-11; pada pertanyaan ke-10 terbawa 9 "
          f"giliran ~= {9 * pasangan_tok:,.0f} token.")
    print(f"  {'skenario':58s} {'5 tanya':>12s} {'10 tanya':>12s}")
    for nama, (b, n, tok) in hasil.items():
        baris = []
        for jumlah in (5, 10):
            total = jumlah * tok + pasangan_tok * jumlah * (
                jumlah - 1) / 2
            baris.append(total)
        print(f"  {nama[:58]:58s} {baris[0]:12,.0f} "
              f"{baris[1]:12,.0f}")
    print("  (token masuk kumulatif, nilai tengah; konteks statis "
          "dihitung ulang penuh di setiap pertanyaan — tanpa cache)")

    print()
    print("PEMERIKSAAN POLA KREDENSIAL (hanya hitungan, tanpa nilai)")
    teks = raw.decode("utf-8", errors="replace")
    pola = {
        "JWT (eyJ...tiga segmen)":
            r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.",
        "Bearer + token panjang":
            r"Bearer\s+[A-Za-z0-9\-_\.]{20,}",
        "ApiKey/apikey + nilai panjang":
            r"[Aa]pi[_-]?[Kk]ey\s*[:=]\s*[\"'][^\"']{16,}",
    }
    for nama, p in pola.items():
        print(f"  {nama}: {len(re.findall(p, teks))} temuan")

    print()
    print("CATATAN: pipelineTests dan activityDetails penuh adalah "
          "blok terbesar snapshot; keduanya bukan konteks chat "
          "rutin yang sah menurut dokumen agen.")


if __name__ == "__main__":
    main()
