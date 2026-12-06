# Bagian 02 dari modul kartu_harian - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade kartu_harian.py ke dalam ruang nama modul
# kartu_harian, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _blok_sore(snap, cfg, tanggal, baris):
    """Kandidat D — selalu tersedia: target jam tidur malam ini
    + jam kopi terakhir. Target = nilai tengah jam bangun 14
    malam terakhir (dari days snapshot) dikurangi
    kebutuhanTidurJam config; dimajukan maks 30 menit bila
    hutang model F03 di atas nilai tengah rentang hutang F03
    (rentangHutangJam: (bawah+atas)/2)."""
    kebutuhan = float(((cfg or {}).get("pribadi") or {}).get(
        "kebutuhanTidurJam") or 8)
    days = [d for d in (snap.get("days") or []) if isinstance(d, dict)]
    bangun = [_menit_jam(d.get("sleepEndLocal")) for d in days]
    med_bangun = _median(bangun)
    g1 = snap.get("fiturGelombang1") or {}
    f03 = g1.get("f03HutangTidurPeluruhan") or {}
    hutang = f03.get("hutangJam")
    rentang = f03.get("rentangHutangJam") or {}
    tengah_rentang = None
    if rentang.get("bawahJam") is not None \
            and rentang.get("atasJam") is not None:
        tengah_rentang = round(
            (float(rentang["bawahJam"]) + float(rentang["atasJam"]))
            / 2.0, 2)
    maju = 0
    if hutang is not None and tengah_rentang is not None \
            and hutang > tengah_rentang:
        maju = MAJU_HUTANG_MAKS_MENIT
    if med_bangun is None:
        return {"tersedia": False,
                "alasan": "Jam bangun 14 malam terakhir tidak "
                          "tercatat di blok days snapshot, jadi "
                          "target tidur tidak dihitung.",
                "labelSumber": LABEL_LITERATUR}
    target_menit = med_bangun - kebutuhan * 60 - maju
    kopi_menit = target_menit - JEDA_KOPI_JAM * 60
    target_teks = _format_jam(target_menit)
    kopi_teks = _format_jam(kopi_menit)
    return {
        "tersedia": True,
        "id": "D-target-tidur",
        "targetTidurJam": target_teks,
        "jamKopiTerakhir": kopi_teks,
        "labelSumber": LABEL_LITERATUR,
        "teks": (
            f"Target tidur malam ini pukul {target_teks} supaya "
            f"dapat ±{_fmt(kebutuhan, 0)} jam sebelum jam bangun "
            f"biasamu ({_format_jam(med_bangun)}). Kopi terakhir "
            f"untuk target itu: sekitar pukul {kopi_teks} — dalam "
            "studi terkontrol, kafein 6 jam sebelum tidur pun "
            "masih memangkas tidur lebih dari 1 jam, dan orangnya "
            "tidak menyadarinya."),
        "alasanSatuKalimat": (
            "Item ini selalu tersedia: dihitung dari nilai "
            "tengah jam bangun 14 malam terakhir dikurangi "
            "kebutuhan tidurmu"
            + (f", dan dimajukan {maju} menit karena hutang "
               "tidur model berada di atas nilai tengah "
               "rentangnya." if maju else ".")),
        "angkaKunci": {
            "nilaiTengahJamBangunMenit": med_bangun,
            "nilaiTengahJamBangun": _format_jam(med_bangun),
            "kebutuhanTidurJam": kebutuhan,
            "hutangTidurModelJam": hutang,
            "nilaiTengahRentangHutangJam": tengah_rentang,
            "dimajukanMenit": maju,
            "jedaKopiJam": JEDA_KOPI_JAM,
            "sumber": "days snapshot (jam bangun 14 malam) + "
                      "config pribadi.kebutuhanTidurJam + "
                      "fiturGelombang1.f03HutangTidurPeluruhan"},
    }


def compute_block(snap, config=None, konteks_cuaca=None,
                  kartu_sebelumnya=None):
    """Blok `kartuHarian` dari snapshot yang sedang dibangun.

    konteks_cuaca: dict konteksCuaca siap terbit (hasil Bagian
    A gelombang ini, dibangun pemanggil dari dataset cuaca +
    hasil uji); None -> konteksCuaca diterbitkan sebagai status
    tidak tersedia yang jujur.
    kartu_sebelumnya: blok kartuHarian terbit sebelumnya (untuk
    aturan frekuensi); None -> semua hitungan mulai dari 1.
    """
    snap = snap or {}
    cfg = config or {}
    kandidat, tanggal, baris, tidur = _kandidat_pagi(snap, cfg)
    final, ditekan = _terapkan_frekuensi(kandidat, kartu_sebelumnya,
                                         tanggal)
    pagi = []
    for k in final[:MAKS_PAGI]:
        pagi.append({
            "id": k["id"], "teks": k["teks"],
            "labelSumber": k["labelSumber"],
            "alasanSatuKalimat": k["alasanSatuKalimat"],
            "angkaKunci": k["angkaKunci"],
            "hariBerurutan": k.get("hariBerurutan", 1)})
    pagi_kosong = False
    alasan_kosong = None
    if not pagi:
        if tidur is not None:
            # Baris netral terhitung (kartu tidak mengarang
            # pemicu yang tidak ada).
            f01 = (snap.get("fiturGelombang1") or {}).get(
                "f01DeviasiMultiSinyal") or {}
            pagi.append({
                "id": "netral", "labelSumber": LABEL_DARI_DATA,
                "teks": (
                    f"Pemulihanmu semalam dalam kebiasaanmu "
                    f"(tidur {_fmt_flex(tidur)} jam, "
                    f"{f01.get('jumlahSinyalBuruk') or 0} sinyal "
                    "menyimpang searah-buruk). Tidak ada "
                    "penyesuaian khusus yang terpicu hari ini."),
                "alasanSatuKalimat": (
                    "Tidak ada pemicu A, B, C, atau E yang "
                    "terpenuhi dari angka semalam."),
                "angkaKunci": {
                    "tidurSemalamJam": tidur,
                    "jumlahSinyalBurukF01": f01.get(
                        "jumlahSinyalBuruk"),
                    "sumber": "days snapshot + fiturGelombang1."
                              "f01DeviasiMultiSinyal"},
                "hariBerurutan": 1})
        else:
            pagi_kosong = True
            alasan_kosong = (
                "Data tidur malam terakhir tidak ada di blok "
                "days snapshot, jadi tidak ada baris pagi yang "
                "bisa dihitung dengan jujur.")
    sore = _blok_sore(snap, cfg, tanggal, baris)
    if konteks_cuaca is None:
        konteks_cuaca = {
            "status": "tidak-tersedia",
            "teks": "Konteks cuaca belum tersedia pada snapshot "
                    "ini.",
            "atribusi": "Cuaca luar: Open-Meteo ERA5 "
                        "(https://open-meteo.com), lisensi "
                        "CC BY 4.0."}
    return {
        "versi": 1,
        "tanggal": tanggal,
        "judul": "Hari ini sebaiknya bagaimana",
        "sumber": ("blok snapshot terhitung: fiturGelombang1, "
                   "days, dailyHistoryCompact, "
                   "analisisPascaOlahraga, penghubungKejadian"),
        "pagi": pagi,
        "pagiKosong": pagi_kosong,
        "alasanPagiKosong": alasan_kosong,
        "ditekanFrekuensi": ditekan,
        "maksPagi": MAKS_PAGI,
        "sore": sore,
        "konteksCuaca": konteks_cuaca,
        "catatan": ("Baris kartu adalah saran umum gaya hidup "
                    "yang dipicu angka terhitung, bukan vonis "
                    "dan bukan saran medis. Label 'dari datamu' "
                    "hanya untuk pola/angka dari data user "
                    "sendiri; angka studi populasi selalu "
                    "berlabel 'berlaku umum dari literatur'."),
    }
