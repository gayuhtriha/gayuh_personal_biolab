#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rencana Adaptif 7 hari (M11, Gelombang E Blueprint v2.0).

Rencana mingguan v1 BERBASIS ATURAN, deterministik, tanpa janji
medis. Masukan:

- pola hari olahraga dari tabel activities 42 hari terakhir:
  hari-pekan dengan frekuensi aktivitas >= 40% dari kemunculan
  hari itu di jendela (42 hari = 6 kali tiap hari-pekan) dan
  minimal 3 kejadian menjadi hari olahraga utama;
- kesiapan hari target dan keseimbangan segar-lelah (TSB) dari
  blok snapshot Gelombang A bila diberikan (snap["kesiapan"],
  snap["bebanLatihan"]); tanpa snap, batas intensitas diambil
  "sedang" sebagai pilihan aman dan alasannya dinyatakan;
- jurnal konteks hidup: catatan sakit/cedera/donor dalam 14
  hari terakhir menurunkan seluruh rencana ke gerak ringan.

Aturan susunan 7 hari mulai besok (lengkap di
docs/research/CATATAN_RISET_GELOMBANG_BE.md):
hari utama -> olahraga utama dengan batas intensitas dari
kesiapan/TSB; hari pertama rencana yang jatuh pada hari utama
digeser menjadi "Pemulihan aktif" bila kesiapan Merah atau
TSB < -20; satu hari istirahat penuh = hari-pekan dengan
frekuensi aktivitas historis terendah; hari lain bergantian
"Gerak ringan / jalan" dan "Mobilitas & kekuatan ringan".
"""
from datetime import date, timedelta

NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu",
             "Minggu"]
CATATAN_API = ("Rencana tampil di aplikasi untuk dibuat manual "
               "di Garmin Connect (API pull-only)")
TIPE_TURUNKAN = ("sakit", "cedera", "donor", "donor_darah")
JENDELA_POLA_HARI = 42
AMBANG_FREKUENSI_UTAMA = 0.40
MIN_KEJADIAN_UTAMA = 3


def _pola_hari(conn, target_iso):
    t = date.fromisoformat(target_iso)
    awal = t - timedelta(days=JENDELA_POLA_HARI - 1)
    hitung = {i: 0 for i in range(7)}
    total = 0
    try:
        rows = conn.execute(
            "SELECT substr(start_local, 1, 10) FROM activities"
            " WHERE substr(start_local, 1, 10) >= ?"
            " AND substr(start_local, 1, 10) <= ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0",
            (awal.isoformat(), target_iso)).fetchall()
    except Exception:
        rows = []
    for (dstr,) in rows:
        try:
            hitung[date.fromisoformat(dstr).weekday()] += 1
            total += 1
        except ValueError:
            continue
    kemunculan = JENDELA_POLA_HARI // 7  # 6 kali tiap hari-pekan
    per_hari = []
    for i in range(7):
        frek = (hitung[i] / kemunculan) if kemunculan else 0.0
        per_hari.append({
            "namaHari": NAMA_HARI[i], "indeksHari": i,
            "jumlahAktivitas": hitung[i],
            "frekuensi": round(frek, 2),
            "utama": frek >= AMBANG_FREKUENSI_UTAMA
            and hitung[i] >= MIN_KEJADIAN_UTAMA})
    return {"jendelaHari": JENDELA_POLA_HARI,
            "dariTanggal": awal.isoformat(),
            "sampaiTanggal": target_iso,
            "totalAktivitas": total, "perHari": per_hari}


def _penurun_jurnal(conn, target_iso):
    t = date.fromisoformat(target_iso)
    awal = (t - timedelta(days=13)).isoformat()
    try:
        rows = conn.execute(
            "SELECT tanggal, tipe_event FROM life_events"
            " WHERE tanggal >= ? AND tanggal <= ?"
            " ORDER BY tanggal", (awal, target_iso)).fetchall()
    except Exception:
        rows = []
    cocok = [{"tanggal": r[0], "tipe": r[1]} for r in rows
             if (r[1] or "").strip().lower() in TIPE_TURUNKAN]
    return cocok


def _batas_dasar(zona, tsb):
    """Batas intensitas dasar hari utama dari kesiapan/TSB."""
    z = (zona or "").strip().lower()
    if z == "merah" or (tsb is not None and tsb < -20):
        return "ringan"
    if z == "kuning" or (tsb is not None and tsb < 0):
        return "sedang"
    if z == "hijau":
        return "boleh berat"
    return "sedang"


def compute_block(conn, cfg, target_iso, snap=None):
    """Blok `rencanaAdaptif` (M11): 7 hari mulai besok dari
    tanggal target ISO."""
    snap = snap or {}
    pola = _pola_hari(conn, target_iso)
    per_hari = {p["indeksHari"]: p for p in pola["perHari"]}
    utama = [p for p in pola["perHari"] if p["utama"]]
    # Hari istirahat: frekuensi historis terendah; seri dipecah
    # oleh jumlah terkecil lalu indeks hari terkecil (Senin dulu)
    # agar deterministik. Hari utama tidak dipilih jadi istirahat
    # kecuali semua hari utama (tidak terjadi pada data nyata).
    kandidat_istirahat = sorted(
        pola["perHari"],
        key=lambda p: (p["jumlahAktivitas"], p["indeksHari"]))
    istirahat = next(
        (p for p in kandidat_istirahat if not p["utama"]),
        kandidat_istirahat[0])

    kes = snap.get("kesiapan") or {}
    bl = snap.get("bebanLatihan") or {}
    zona = kes.get("zona")
    skor = kes.get("skor")
    tsb = bl.get("tsb")
    sumber_masukan = ("snapshot (kesiapan + beban latihan)"
                      if (zona is not None or tsb is not None)
                      else "tidak ada blok kesiapan/beban di "
                           "snapshot — batas diambil sedang "
                           "sebagai pilihan aman")
    batas_dasar = _batas_dasar(zona, tsb)
    penurun = _penurun_jurnal(conn, target_iso)

    aturan = []
    if utama:
        aturan.append(
            "Hari olahraga utama dari pola 42 hari terakhir: "
            + ", ".join(
                f"{p['namaHari']} ({p['jumlahAktivitas']} dari 6 "
                f"kali, {int(round(p['frekuensi'] * 100))}%)"
                for p in utama) + ".")
    else:
        aturan.append(
            "Tidak ada hari yang mencapai pola olahraga utama "
            "(frekuensi >= 40% dan minimal 3 kejadian dalam 42 "
            "hari), jadi tidak ada hari olahraga utama minggu ini.")
    aturan.append(
        f"Hari istirahat penuh: {istirahat['namaHari']} — hari "
        f"dengan aktivitas historis paling jarang "
        f"({istirahat['jumlahAktivitas']} kali dalam 42 hari).")
    if zona is not None or tsb is not None:
        aturan.append(
            f"Batas intensitas hari utama dari kesiapan hari ini "
            f"(zona {zona if zona is not None else 'tidak ada'}"
            + (f", skor {skor}" if skor is not None else "")
            + (f"; keseimbangan segar-lelah {tsb}" if tsb is not None
               else "")
            + f") -> batas dasar '{batas_dasar}'.")
    else:
        aturan.append(
            "Blok kesiapan/beban belum tersedia, jadi batas "
            "intensitas hari utama diambil 'sedang' sebagai "
            "pilihan aman.")
    geser_aktif = (zona or "").strip().lower() == "merah" \
        or (tsb is not None and tsb < -20)
    if geser_aktif:
        aturan.append(
            "Kesiapan Merah atau keseimbangan segar-lelah di "
            "bawah -20: bila hari pertama rencana adalah hari "
            "olahraga utama, hari itu digeser menjadi pemulihan "
            "aktif.")
    if penurun:
        aturan.append(
            "Ada catatan "
            + ", ".join(f"{p['tipe']} ({p['tanggal']})"
                        for p in penurun)
            + " dalam 14 hari terakhir: seluruh rencana "
              "diturunkan ke gerak ringan/pemulihan.")
    aturan.append(
        "Hari bukan utama dan bukan istirahat bergantian antara "
        "gerak ringan/jalan dan mobilitas & kekuatan ringan.")

    t = date.fromisoformat(target_iso)
    hari = []
    giliran_ringan = 0
    for i in range(7):
        d = t + timedelta(days=i + 1)
        idx = d.weekday()
        p = per_hari[idx]
        pertama = (i == 0)
        if penurun:
            if idx == istirahat["indeksHari"]:
                fokus, batas = "Hari istirahat", "istirahat"
                alasan = ("Hari istirahatmu dan ada catatan "
                          "kesehatan baru-baru ini.")
            else:
                fokus, batas = "Gerak ringan / jalan", "ringan"
                alasan = ("Ditahan ringan karena ada catatan "
                          "sakit/cedera/donor dalam 14 hari "
                          "terakhir.")
        elif idx == istirahat["indeksHari"]:
            fokus, batas = "Hari istirahat", "istirahat"
            alasan = (f"{p['namaHari']} adalah hari paling jarang "
                      f"beraktivitas dalam pola 42 harimu "
                      f"({p['jumlahAktivitas']} kali), jadi "
                      f"dijadikan hari istirahat penuh.")
        elif p["utama"]:
            if pertama and geser_aktif:
                fokus, batas = "Pemulihan aktif", "ringan"
                alasan = ("Besok sebenarnya hari olahraga utamamu "
                          f"({p['namaHari']}), tetapi kesiapan/"
                          "keseimbangan segar-lelah sedang buruk, "
                          "jadi digeser menjadi pemulihan aktif.")
            else:
                fokus = (f"Olahraga utama (pola harimu: "
                         f"{p['namaHari']})")
                batas = batas_dasar
                alasan = (f"Dalam 42 hari terakhir kamu "
                          f"beraktivitas {p['jumlahAktivitas']} "
                          f"dari 6 hari {p['namaHari']} "
                          f"({int(round(p['frekuensi'] * 100))}%). "
                          f"Batas '{batas}' mengikuti kesiapan "
                          f"hari ini.")
        else:
            if giliran_ringan % 2 == 0:
                fokus = "Gerak ringan / jalan"
            else:
                fokus = "Mobilitas & kekuatan ringan"
            giliran_ringan += 1
            batas = "ringan"
            alasan = ("Hari pengisi di antara hari olahraga "
                      "utama, bergantian gerak ringan dan "
                      "mobilitas.")
        hari.append({"tanggal": d.isoformat(),
                     "namaHari": NAMA_HARI[idx], "fokus": fokus,
                     "batasIntensitas": batas, "alasan": alasan})
    return {
        "versi": 1,
        "tanggalAcuan": target_iso,
        "mulaiTanggal": hari[0]["tanggal"],
        "hari": hari,
        "aturanAktif": aturan,
        "polaHari": pola,
        "masukan": {"kesiapanZona": zona, "kesiapanSkor": skor,
                    "tsb": tsb, "sumber": sumber_masukan,
                    "catatanJurnalPenurun": penurun},
        "catatan": CATATAN_API,
        "catatanBahasa": ("Rencana ini susunan mingguan dari pola "
                          "harimu sendiri dan angka kesiapan hari "
                          "ini — bukan program latihan medis dan "
                          "bukan janji hasil."),
    }
