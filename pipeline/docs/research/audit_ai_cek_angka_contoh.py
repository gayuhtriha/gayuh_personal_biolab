#!/usr/bin/env python3
"""Audit AI-04 (contoh kerja): prototipe pemeriksa angka pasca-jawaban.

READ-ONLY terhadap snapshot.json salinan. Skrip ini adalah CONTOH
KERJA dari rancangan di audit_ai_04_rancangan_cek_silang.md — bukan
kode live dan tidak dipanggil jalur chat mana pun.

Yang didemonstrasikan, persis seperti rancangan:
1. Ekstraksi angka + satuan dari teks jawaban, dengan parsing format
   Indonesia (11.202 = sebelas ribu dua ratus dua; 4,45 = empat koma
   empat lima) dan resolusi tanggal eksplisit ("1 Desember 2026").
2. Pengaitan angka ke metrik lewat kata kunci di sekitar angka
   (jendela konteks kalimat yang sama).
3. Pencocokan ke indeks bukti yang dibangun HANYA dari blok snapshot
   yang sah menjadi konteks chat (daftar putih BLOK_KONTEKS):
   - tanggal di dalam jendela `days` (Lapis 1) -> blok days;
   - tanggal di luar jendela -> dailyHistoryCompact (indeks riwayat
     yang saat ini tersedia di snapshot) dan layers.allTimeRecords
     (Lapis 2/3 terbit). Pada rancangan penuh, jalur ini diganti /
     dilengkapi query_history.py read-only (whitelist, mode=ro) —
     prototipe ini sengaja TIDAK membuka history.db agar batas
     "hanya membaca snapshot" pada tugas audit ini tidak dilanggar.
4. Vonis per angka dengan toleransi pembulatan yang DINYATAKAN:
   toleransi = 0,5 x 10^(-jumlah desimal yang ditampilkan penulis)
   (angka bulat -> 0,5; satu desimal -> 0,05; dua desimal -> 0,005),
   ditambah 0,01 khusus durasi tidur karena nilai snapshot berasal
   dari detik yang dikonversi ke jam.
   - cocok          : selisih <= toleransi;
   - melenceng      : metrik+tanggal ditemukan, selisih > toleransi;
   - tak tertelusur : metrik/tanggal tidak ada di indeks bukti
                      (termasuk angka lab saat healthRecords kosong).

Tiga kalimat uji di bawah berlabel CONTOH — kalimat karangan untuk
demonstrasi, BUKAN jawaban chat nyata.

Jalankan: python3 audit_ai_cek_angka_contoh.py [path_snapshot]
"""
import json
import re
import sys
from pathlib import Path

SNAPSHOT = Path(sys.argv[1]) if len(sys.argv) > 1 else (
    Path(__file__).resolve().parents[2] / "snapshot.json")

# Daftar putih blok konteks chat (selaras audit AI-01: pipelineTests
# TIDAK pernah menjadi konteks chat yang sah — blok Diagnostik).
BLOK_KONTEKS = [
    "days", "atAGlance", "activities", "monthlyAggregates", "layers",
    "insights", "baselines", "aiGuardrails", "healthRecords",
    "dailyHistoryCompact", "fiturGelombang1", "wawasanAtAGlance",
    "physicalStrainNeuralRecovery", "sportsSummary7d", "ambientStrain",
    "lifeEvents",
]

BULAN_ID = {
    "januari": 1, "februari": 2, "maret": 3, "april": 4, "mei": 5,
    "juni": 6, "juli": 7, "agustus": 8, "september": 9,
    "oktober": 10, "november": 11, "desember": 12,
}

# Leksikon metrik: pola kata kunci -> (nama metrik kanonis, satuan).
# Urutan penting: frasa yang lebih spesifik diuji lebih dulu.
LEKSIKON = [
    (r"skor tidur", "skor_tidur", "skor"),
    (r"body battery terakhir|baterai tubuh terakhir",
     "body_battery_terakhir", "poin"),
    (r"body battery maks|baterai tubuh maks",
     "body_battery_maks", "poin"),
    (r"detak jantung istirahat|resting heart rate|\brhr\b",
     "rhr", "bpm"),
    (r"\bhrv\b|variabilitas detak", "hrv", "ms"),
    (r"kolesterol", "kolesterol", "mg/dL"),
    (r"langkah", "langkah", "langkah"),
    (r"stres rata-rata|\bstres\b", "stres", "poin"),
    (r"tidur", "tidur_jam", "jam"),
]

KALIMAT_CONTOH = [
    ("CONTOH 1 (diharapkan: semua cocok)",
     "Pada 1 Desember 2026, HRV semalam Anda 95 ms, detak jantung "
     "istirahat 47 bpm, dan tidur 4,45 jam dengan skor tidur 56."),
    ("CONTOH 2 (diharapkan: semua melenceng)",
     "Pada 1 Desember 2026, langkah Anda mencapai 15.000 langkah "
     "dan Body Battery terakhir Anda 80."),
    ("CONTOH 3 (diharapkan: cocok Lapis 3 + lab tak tertelusur)",
     "Tidur terpendek Anda adalah 1,4 jam pada 11 November 2026, "
     "dan kolesterol total Anda 210 mg/dL."),
]

POLA_TANGGAL = re.compile(
    r"(\d{1,2})\s+(" + "|".join(BULAN_ID) + r")\s+(\d{4})",
    re.IGNORECASE)
# Angka format Indonesia: ribuan bertitik dan/atau desimal berkoma.
POLA_ANGKA = re.compile(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+|\d+")


def parse_angka_id(token):
    """'11.202' -> 11202.0 ; '4,45' -> 4.45 ; '15.000' -> 15000.0."""
    t = token.replace(".", "").replace(",", ".")
    return float(t)


def desimal_ditampilkan(token):
    return len(token.split(",")[1]) if "," in token else 0


def bangun_indeks(snap):
    """Indeks bukti: {(metrik, tanggal_iso): (nilai, asal_blok)}.

    Hanya dari blok daftar putih. Konversi turunan yang diizinkan
    (dinyatakan): sleepSeconds -> jam (dibagi 3600)."""
    idx = {}
    for d in snap.get("days") or []:
        tgl = d["date"]
        pasang = [
            ("hrv", d.get("hrvLastNightAvg")),
            ("rhr", d.get("restingHeartRate")),
            ("langkah", d.get("steps")),
            ("stres", d.get("stressAvg")),
            ("skor_tidur", d.get("sleepScore")),
            ("body_battery_terakhir", d.get("bodyBatteryLatest")),
            ("body_battery_maks", d.get("bodyBatteryMax")),
            ("tidur_jam", (d["sleepSeconds"] / 3600.0
                           if d.get("sleepSeconds") is not None
                           else None)),
        ]
        for metrik, nilai in pasang:
            if nilai is not None:
                idx[(metrik, tgl)] = (float(nilai), "days")
    # Indeks riwayat ringkas untuk tanggal di luar jendela days.
    kompak = snap.get("dailyHistoryCompact") or ""
    for baris in kompak.splitlines()[1:]:
        sel = baris.split("|")
        if len(sel) < 6:
            continue
        tgl = sel[0].strip()
        kolom = {"hrv": sel[1], "rhr": sel[2], "tidur_jam": sel[3],
                 "skor_tidur": sel[4], "stres": sel[5]}
        for metrik, mentah in kolom.items():
            mentah = mentah.strip()
            if mentah in ("", "-"):
                continue
            kunci = (metrik, tgl)
            if kunci not in idx:  # days (Lapis 1) menang atas indeks
                idx[kunci] = (float(mentah.replace(",", ".")),
                              "dailyHistoryCompact")
    # Rekor sepanjang data (Lapis 2/3 terbit di blok layers).
    peta_rekor = {"Tidur terpendek": "tidur_jam",
                  "Tidur terpanjang": "tidur_jam"}
    for r in (snap.get("layers") or {}).get("allTimeRecords") or []:
        metrik = peta_rekor.get(r.get("label"))
        if metrik and r.get("date") and r.get("value") is not None:
            kunci = (metrik, r["date"])
            if kunci not in idx:
                idx[kunci] = (float(r["value"]),
                              "layers.allTimeRecords")
    return idx


def _iso(m_tgl):
    return "%04d-%02d-%02d" % (
        int(m_tgl.group(3)), BULAN_ID[m_tgl.group(2).lower()],
        int(m_tgl.group(1)))


def periksa_kalimat(teks, idx, snap):
    """Kembalikan daftar hasil per angka: dict berisi angka mentah,
    nilai, metrik, tanggal, vonis, dan bukti.

    Segmentasi per KLAUSA (pisah pada koma / titik koma / ' dan '):
    kata kunci metrik dicari di klausa yang sama dengan angka dan
    yang MENANG adalah kata kunci TERDEKAT sebelum angka (bukan yang
    pertama di leksikon) — tanpa ini, 'tidur 4,45 jam' yang se-kalimat
    dengan 'detak jantung istirahat' salah tertempel ke RHR.
    Tanggal dicari di klausa yang sama (sebelum ATAU sesudah angka,
    mis. '1,4 jam pada 11 November 2026'); klausa tanpa tanggal
    mewarisi tanggal kalimat. Klaim lab tidak pernah mewarisi
    tanggal: ia dinilai terhadap healthRecords, bukan per tanggal."""
    m_kal = POLA_TANGGAL.search(teks)
    tanggal_kalimat = _iso(m_kal) if m_kal else None
    # Klausa beserta posisi awalnya di teks.
    klausa = []
    awal = 0
    # Koma desimal Indonesia ('4,45') BUKAN pemisah klausa: hanya
    # koma yang tidak diikuti digit yang memisahkan klausa.
    for m in re.finditer(r",(?!\d)|;|\s+dan\s+", teks):
        klausa.append((awal, teks[awal:m.start()]))
        awal = m.end()
    klausa.append((awal, teks[awal:]))
    hasil = []
    for awal_k, isi_k in klausa:
        m_tgl_k = POLA_TANGGAL.search(isi_k)
        tanggal_klausa = _iso(m_tgl_k) if m_tgl_k else None
        for m in POLA_ANGKA.finditer(isi_k):
            # Lewati angka yang merupakan bagian dari tanggal klausa.
            if m_tgl_k and m_tgl_k.start() <= m.start() \
                    and m.end() <= m_tgl_k.end():
                continue
            token = m.group(0)
            nilai = parse_angka_id(token)
            konteks = isi_k[:m.start()].lower()
            # Kata kunci terdekat sebelum angka yang menang.
            # Kunci banding (posisi akhir, panjang frasa): frasa
            # spesifik 'skor tidur' harus menang atas kata 'tidur'
            # di dalamnya yang berakhir di titik yang sama.
            metrik = satuan = None
            kunci_terbaik = (-1, -1)
            for pola, nama, sat in LEKSIKON:
                for mm in re.finditer(pola, konteks):
                    kunci = (mm.end(), len(mm.group(0)))
                    if kunci > kunci_terbaik:
                        kunci_terbaik = kunci
                        metrik, satuan = nama, sat
            tanggal = tanggal_klausa or tanggal_kalimat
            if metrik and metrik.startswith("kolesterol"):
                tanggal = None  # klaim lab dinilai per healthRecords
            hasil.append((token, nilai, metrik, satuan, tanggal, m))
    keluar = []
    for token, nilai, metrik, satuan, tanggal, m in hasil:
        tol = 0.5 * (10 ** (-desimal_ditampilkan(token)))
        if metrik == "tidur_jam":
            tol += 0.01  # konversi detik -> jam di snapshot
        bukti = idx.get((metrik, tanggal)) if metrik and tanggal \
            else None
        if metrik is None:
            vonis, asal, acuan = "tak tertelusur", None, None
            catatan = "tidak ada kata kunci metrik di dekat angka"
        elif metrik == "kolesterol" and not (
                (snap.get("healthRecords") or {}).get("records")):
            vonis, asal, acuan = "tak tertelusur", "healthRecords", None
            catatan = ("healthRecords kosong -> angka lab wajib "
                       "dinyatakan 'belum tercatat' (A7)")
        elif bukti is None:
            vonis, asal, acuan = "tak tertelusur", None, None
            catatan = "metrik+tanggal tidak ada di indeks bukti"
        else:
            acuan, asal = bukti
            selisih = abs(nilai - acuan)
            vonis = "cocok" if selisih <= tol else "melenceng"
            catatan = (f"selisih {selisih:g} vs toleransi {tol:g}")
        keluar.append({
            "token": token, "nilai": nilai, "metrik": metrik,
            "satuan": satuan, "tanggal": tanggal, "vonis": vonis,
            "acuan": acuan, "asal_blok": asal, "catatan": catatan})
    return keluar


def main():
    snap = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    print(f"Snapshot: {SNAPSHOT.name} | asOf {snap.get('asOf')} | "
          f"schemaVersion {snap.get('schemaVersion')} | "
          f"jendela days {snap.get('rangeStart')} s/d "
          f"{snap.get('rangeEnd')}")
    print(f"Blok konteks yang diindeks (daftar putih): "
          f"{', '.join(b for b in BLOK_KONTEKS if b in snap)}")
    idx = bangun_indeks(snap)
    print(f"Ukuran indeks bukti (metrik x tanggal): {len(idx)} entri")
    print("Toleransi pembulatan: 0,5 x 10^(-desimal ditampilkan); "
          "tidur +0,01 (konversi detik->jam)")
    print("=" * 72)
    ringkasan = {"cocok": 0, "melenceng": 0, "tak tertelusur": 0}
    for label, teks in KALIMAT_CONTOH:
        print(f"\n{label}\n  \"{teks}\"")
        for h in periksa_kalimat(teks, idx, snap):
            ringkasan[h["vonis"]] += 1
            acuan = ("-" if h["acuan"] is None else
                     f"{h['acuan']:g} dari blok {h['asal_blok']}")
            print(f"  - angka {h['token']!r} -> nilai {h['nilai']:g} "
                  f"| metrik {h['metrik']} | tanggal {h['tanggal']} "
                  f"| VONIS: {h['vonis'].upper()} | acuan: {acuan} "
                  f"| {h['catatan']}")
    print("\n" + "=" * 72)
    print(f"Ringkasan 3 kalimat CONTOH: {ringkasan['cocok']} cocok, "
          f"{ringkasan['melenceng']} melenceng, "
          f"{ringkasan['tak tertelusur']} tak tertelusur "
          f"(total {sum(ringkasan.values())} angka diperiksa)")


if __name__ == "__main__":
    main()
