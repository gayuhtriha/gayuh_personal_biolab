# Bagian 11 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang
# nama modul report_engine, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# Isi bagian ini (D184-G Bagian 2 + 3, 2026-12-05):
#   * status_awam() / jenis_episode_awam(): penerjemah
#     status & jenis episode berkode mesin (snake_case) dari
#     blok snapshot resmi menjadi bahasa awam — TIDAK ADA lagi
#     token kode mentah yang tercetak ke PDF (R22).
#   * teks_perangkat(): baris identitas perangkat kepala PDF
#     dari blok snapshot `perangkat` (Bagian 1); bila blok belum
#     ada / firmware belum tersedia, label jujur "menunggu
#     sinkron perangkat" tanpa mengarang angka.
#   * arti_hubungan(): kolom "Arti Hubungan" tabel korelasi
#     Spearman (kuat/sedang/lemah searah/berlawanan arah).
#   * Blok baru Laporan 7 Hari: rincian sesi olahraga & gerak
#     aktif pekan ini, keseimbangan beban & kesiapan esok hari,
#     tabel harian pekan yang diperkaya (7 baris utuh), dan
#     catatan konteks & sorotan kejadian pekan ini. Semua angka
#     dari modul/plugin resmi pipeline (beban_trimp, kesiapan,
#     FP-02/FP-04/FP-06 dari snapshot) atau hitungan median/jumlah
#     langsung dari tabel daily — laporan tidak menghitung ulang
#     rumus plugin (R-DEV-01).

# ------------------------------------------------------------------
# Bahasa awam: status & jenis berkode mesin -> kata sehari-hari
# ------------------------------------------------------------------

STATUS_AWAM = {
    "aktif_personal": "aktif (kalibrasi pribadi)",
    "aktif_objektif_kalibrasi_persepsi":
        "aktif (objektif + kalibrasi persepsi)",
    "aktif_objektif": "aktif (objektif)",
    "kalibrasi_data": "kalibrasi data (masih mengumpulkan data)",
    "kalibrasi": "kalibrasi (masih mengumpulkan data)",
    "aktif": "aktif",
    "tenang": "tenang",
    "pantau": "pantau",
    "waspada": "waspada",
    "tidak_tersedia": "belum tersedia",
    "belum_cukup_data": "belum cukup data",
}


def status_awam(status):
    """Status blok snapshot -> bahasa awam. Kode yang belum
    dikenal tidak dicetak mentah: garis bawah diganti spasi
    agar tidak ada token snake_case yang lolos ke PDF."""
    if not status:
        return "-"
    teks = str(status)
    if teks in STATUS_AWAM:
        return STATUS_AWAM[teks]
    return teks.replace("_", " ")


JENIS_EPISODE_AWAM = {
    "tidur_pendek": "tidur pendek",
    "tidur_panjang": "tidur panjang",
    "stres_tinggi": "stres tinggi",
    "hrv_rendah": "HRV rendah",
    "beban_tinggi": "beban tinggi",
    "sakit": "sakit",
    "perjalanan": "perjalanan",
}


def jenis_episode_awam(jenis):
    """Jenis episode (modul episodes) -> bahasa awam."""
    if not jenis:
        return "-"
    teks = str(jenis)
    if teks in JENIS_EPISODE_AWAM:
        return JENIS_EPISODE_AWAM[teks]
    return teks.replace("_", " ")


def arti_hubungan(rho):
    """Arti awam korelasi Spearman (rho) untuk kolom "Arti
    Hubungan": kuat >= 0,7; sedang 0,4-0,7; lemah 0,1-0,4;
    di bawah 0,1 hampir tak berkaitan. Arah: searah /
    berlawanan arah."""
    if rho is None:
        return "-"
    a = abs(float(rho))
    if a < 0.1:
        return "Hampir tak berkaitan"
    kuat = ("Kuat" if a >= 0.7 else "Sedang" if a >= 0.4
            else "Lemah")
    arah = "searah" if rho > 0 else "berlawanan arah"
    return f"{kuat} {arah}"


# ------------------------------------------------------------------
# Jaring pengaman token kode (D184-G Bagian 3c): tidak ada nama
# kode mentah yang boleh tercetak ke PDF, dari jalur mana pun.
# sanitasi_teks() didefinisikan ulang di sini (pola yang sama
# dengan definisi ulang D183-G di bagian_08): ganti token yang
# dikenal dengan bahasa awam, lalu ubah sisa token snake_case
# apa pun menjadi kata berspasi — baru jalankan sanitasi LaTeX
# aslinya. Sumber-sumber kebocoran tetap diperbaiki di
# tempatnya masing-masing; jaring ini hanya penahan terakhir.
# ------------------------------------------------------------------

TOKEN_KODE_AWAM = {
    "tidur_pendek": "tidur pendek",
    "aktif_personal": "aktif (kalibrasi pribadi)",
    "aktif_objektif_kalibrasi_persepsi":
        "aktif (objektif + kalibrasi persepsi)",
    "aktif_objektif": "aktif (objektif)",
    "kalibrasi_data": "kalibrasi data",
    "Theil-Sen plugin": "metode tren nilai tengah",
    "CV_HRV": "variasi HRV",
    "compute_block": "modul hitung",
    "beban_trimp": "mesin beban resmi",
}

import re as _re_token

_sanitasi_teks_asli = sanitasi_teks


def sanitasi_teks(teks):  # noqa: F811 - jaring pengaman D184-G
    if isinstance(teks, str):
        s = teks
        for token, ganti in TOKEN_KODE_AWAM.items():
            s = s.replace(token, ganti)
        s = _re_token.sub(
            r"\b[a-z]{2,}(?:_[a-z0-9]+)+\b",
            lambda m: m.group(0).replace("_", " "), s)
        teks = s
    return _sanitasi_teks_asli(teks)


# ------------------------------------------------------------------
# Identitas perangkat (Bagian 1): pembaca blok `perangkat`
# ------------------------------------------------------------------

def teks_perangkat(snapshot):
    """Baris identitas perangkat untuk kotak header ketiga PDF.
    Kontrak Bagian 1: snapshot['perangkat'] = {nama, device_id,
    firmware, status} dengan status "terisi" atau
    "menunggu_sinkron_perangkat". D185-G Bagian 3a: ID perangkat
    dari data mentah SELALU ditampilkan bila ada (bukan hanya
    label menunggu); nama/firmware yang belum tersinkron tetap
    berlabel jujur "menunggu sinkron perangkat". Nama/firmware
    boleh juga berasal dari profil_perangkat di config.json yang
    DICATAT PENGGUNA dari menu About jam — nilai itu tampil
    dengan akhiran "(dicatat pengguna)" dan tidak pernah diisi
    tebakan (default null). Toleran terhadap varian nama medan
    (nama/model/productName, device_id/deviceId,
    firmware/firmwareVersion)."""
    blok = (snapshot or {}).get("perangkat") \
        if isinstance(snapshot, dict) else None
    if not isinstance(blok, dict):
        blok = {}
    try:
        profil = (_cfg_penuh().get("profil_perangkat") or {})
    except Exception:
        profil = {}
    if not isinstance(profil, dict):
        profil = {}
    nama = (blok.get("nama") or blok.get("model")
            or blok.get("productName")
            or blok.get("productDisplayName"))
    nama_dicatat = False
    if not nama:
        nama = (profil.get("nama_perangkat") or None)
        nama_dicatat = bool(nama)
    perangkat_id = (blok.get("device_id") or blok.get("deviceId")
                    or blok.get("id"))
    firmware = (blok.get("firmware") or blok.get("firmwareVersion")
                or blok.get("softwareVersion"))
    firmware_dicatat = False
    if not firmware:
        firmware = (profil.get("versi_firmware") or None)
        firmware_dicatat = bool(firmware)
    if not nama and not perangkat_id and not firmware:
        return "menunggu sinkron perangkat"
    bagian = []
    if perangkat_id:
        bagian.append(f"ID Perangkat: {perangkat_id}")
    else:
        bagian.append("ID Perangkat: menunggu sinkron perangkat")
    if nama:
        bagian.append(str(nama)
                      + (" (dicatat pengguna)" if nama_dicatat else ""))
    else:
        bagian.append("nama menunggu sinkron perangkat")
    if firmware:
        bagian.append("Firmware: " + str(firmware)
                      + (" (dicatat pengguna)" if firmware_dicatat
                         else ""))
    else:
        bagian.append("firmware menunggu sinkron perangkat")
    return " | ".join(bagian)


# ------------------------------------------------------------------
# Bagian 2 (b): sesi olahraga & gerak aktif pekan ini
# ------------------------------------------------------------------

def _peta_sesi_fp02(snapshot):
    """Sesi FP-02 (kecerdasanIntermiten) per aktivitasId:
    gabungan daftarSesi jendela + sesiTerakhir. -> {id: sesi}."""
    peta = {}
    blok = _blok_plugin(snapshot, "kecerdasanIntermiten")
    if not blok:
        return peta
    d = blok.get("data") or {}
    ringkas = d.get("ringkasanJendela") or {}
    for sesi in (ringkas.get("daftarSesi") or []):
        if isinstance(sesi, dict) and sesi.get("aktivitasId") is not None:
            peta[sesi["aktivitasId"]] = sesi
    terakhir = d.get("sesiTerakhir") or {}
    if terakhir.get("aktivitasId") is not None:
        peta[terakhir["aktivitasId"]] = terakhir
    return peta


def _jam_selesai(mulai_iso, durasi_detik):
    """(teks mulai, teks selesai) 'HH.MM' dari start_local +
    durasi; '-' bila tak terurai."""
    try:
        mulai = datetime.fromisoformat(mulai_iso)
        if mulai.tzinfo is None:
            mulai = mulai.replace(tzinfo=ZONA)
        selesai = mulai + timedelta(seconds=float(durasi_detik or 0))
        return fmt_jam_waktu(mulai), fmt_jam_waktu(selesai)
    except Exception:
        return "-", "-"


def blok_sesi_olahraga(con, h, snapshot):
    """Flowable blok "Rincian Sesi Olahraga & Gerak Aktif Pekan
    Ini": satu baris per sesi pekan ini (tanggal, jam
    mulai-selesai, cabang, durasi, detak rata-rata & puncak,
    beban TRIMP kanonis, lonjakan detak tinggi FP-02, waktu
    pendinginan malamnya FP-02) + ringkasan total menit aktif,
    total langkah 7 hari, kalori aktif. Bila 0 sesi: tabel
    gerak harian & langkah per hari agar blok tetap berisi data
    nyata, bukan kosong."""
    out = [P("Rincian Sesi Olahraga & Gerak Aktif Pekan Ini",
             "h2_padat")]
    aktivitas = h.get("aktivitas") or []
    pekan = h.get("pekan") or []
    total_langkah = sum(b.get("steps") or 0 for b in pekan)
    total_kalori = sum(b.get("calories_active") or 0 for b in pekan)
    total_menit_aktif = sum(b.get("intensity_total") or 0
                            for b in pekan)
    ringkasan = (f"Total gerak pekan ini: "
                 f"{fmt_bulat(total_menit_aktif)} menit aktif, "
                 f"{fmt_bulat(total_langkah)} langkah dalam 7 hari, "
                 f"dan {fmt_bulat(total_kalori)} kalori aktif. "
                 f"Menit aktif adalah menit bergerak intensitas "
                 f"sedang-berat yang dicatat jam.")
    if not aktivitas:
        out.append(P(
            "Tidak ada sesi olahraga tercatat pada pekan ini — "
            "di bawah ini ringkasan gerak harianmu agar pekan ini "
            "tetap terbaca dari data nyata."))
        baris = [[kepala_tabel("Tanggal"),
                  kepala_tabel("Langkah"),
                  kepala_tabel("Menit aktif"),
                  kepala_tabel("Kalori aktif")]]
        for b in pekan:
            baris.append([
                P(f"{HARI_SINGKAT_ID[b['_date'].weekday()]} "
                  f"{fmt_tanggal(b['_date'])}", "sel_kecil"),
                P(fmt_bulat(b.get("steps")), "sel_kecil"),
                P(fmt_menit(b.get("intensity_total")), "sel_kecil"),
                P(fmt_bulat(b.get("calories_active")), "sel_kecil")])
        out.append(tabel(baris, [52 * mm, 42 * mm, 42 * mm, 44 * mm]))
        out.append(P(ringkasan, "kecil"))
        return out
    try:
        import beban_trimp as _bt_sesi
        cfg_sesi = _cfg_penuh()
    except Exception:
        _bt_sesi = None
        cfg_sesi = None
    peta_fp02 = _peta_sesi_fp02(snapshot)
    baris = [[kepala_tabel("Tanggal & jam"),
              kepala_tabel("Cabang"),
              kepala_tabel("Durasi"),
              kepala_tabel("Detak rata-rata / puncak"),
              kepala_tabel("Beban (TRIMP)"),
              kepala_tabel("Lonjakan detak tinggi"),
              kepala_tabel("Waktu pendinginan malamnya")]]
    for a in aktivitas:
        mulai_t, selesai_t = _jam_selesai(
            a.get("start_local"), a.get("duration_seconds"))
        trimp = None
        if _bt_sesi is not None:
            try:
                trimp, _s = _bt_sesi.session_trimp(con, cfg_sesi, a)
            except Exception:
                trimp = None
        sesi02 = peta_fp02.get(a.get("id")) or {}
        lonjakan = sesi02.get("lonjakanEpisode")
        lag = sesi02.get("lagPendinginanJam")
        baris.append([
            P(f"{HARI_SINGKAT_ID[a['_date'].weekday()]} "
              f"{fmt_tanggal(a['_date'])}<br/>{mulai_t}–{selesai_t}",
              "sel_kecil"),
            P(NAMA_TIPE_AKTIVITAS.get(a.get("type"), a.get("type")
                                      or "-"), "sel_kecil"),
            P(fmt_menit((a.get("duration_seconds") or 0) / 60.0),
              "sel_kecil"),
            P(f"{fmt_angka(a.get('avg_hr'), 0)} / "
              f"{fmt_angka(a.get('max_hr'), 0)} bpm", "sel_kecil"),
            P(fmt_angka(trimp, 0) if trimp is not None else "-",
              "sel_kecil"),
            P((f"{fmt_bulat(lonjakan)} episode")
              if lonjakan is not None else "-", "sel_kecil"),
            P((fmt_jam_desimal(lag) if lag is not None else "-"),
              "sel_kecil")])
    out.append(tabel(baris, [30 * mm, 22 * mm, 18 * mm, 32 * mm,
                             20 * mm, 28 * mm, 30 * mm]))
    out.append(P(
        "Beban (TRIMP) dihitung mesin beban resmi proyek dari "
        "detak tiap sesi — sesi tanpa data detak lengkap "
        "ditandai '-', bukan nol. Lonjakan detak tinggi adalah "
        "jumlah episode detak di atas 85% detak maksmu (FP-02). "
        "Waktu pendinginan adalah berapa lama sesudah sesi "
        "sampai detak malammu kembali ke kisaran normalmu "
        "(FP-02); makin pendek, makin cepat pulih. Bila sesi "
        "tidak tercakup FP-02, kolomnya tampil '-' dengan "
        "jujur.", "kecil"))
    out.append(P(ringkasan))
    return out


# ------------------------------------------------------------------
# Bagian 2 (c): keseimbangan beban & kesiapan esok hari
# ------------------------------------------------------------------

def blok_keseimbangan_beban(con, tanggal, snapshot):
    """Flowable blok "Keseimbangan Beban & Kesiapan Esok Hari":
    Beban Sepekan (ATL), Fondasi 6 Minggu (CTL), Cadangan Segar
    Tubuh (TSB), Rasio Beban Aman (ACWR EWMA resmi) + status
    pemulihan saraf FP-06 + ringkasan proyeksi Simulator
    Skenario FP-04. Istilah teknis selalu disertai terjemahan
    awamnya."""
    out = [P("Keseimbangan Beban & Kesiapan Esok Hari", "h2_padat")]
    beban = atl_ctl_tsb(con, tanggal)
    if beban:
        acwr = beban.get("acwr")
        baris = [[kepala_tabel("Ukuran beban"),
                  kepala_tabel("Nilai"),
                  kepala_tabel("Artinya buatmu")]]
        baris.append([
            P("Beban Sepekan (ATL)", "sel"),
            P(fmt_angka(beban.get("atl"), 1), "sel"),
            P("Rata-rata beban 7 hari terakhir — seberapa berat "
              "latihanmu minggu ini.", "sel")])
        baris.append([
            P("Fondasi 6 Minggu (CTL)", "sel"),
            P(fmt_angka(beban.get("ctl"), 1), "sel"),
            P("Rata-rata beban 6 minggu terakhir — fondasi "
              "kebugaran yang sudah terbangun.", "sel")])
        baris.append([
            P("Cadangan Segar Tubuh (TSB)", "sel"),
            P(fmt_angka(beban.get("tsb"), 1), "sel"),
            P("Selisih fondasi dikurangi beban sepekan: positif "
              "berarti tubuh relatif segar, negatif berarti "
              "kelelahan sedang terbawa.", "sel")])
        baris.append([
            P("Rasio Beban Aman (ACWR)", "sel"),
            P(fmt_angka(acwr, 2) if acwr is not None else "-", "sel"),
            P("Beban sepekan dibanding fondasi 6 minggu "
              "(rata-rata bergerak eksponensial resmi). Kisaran "
              "yang umum dianjurkan 0,8–1,3: di bawah itu beban "
              "ringan, di atas itu lonjakan.", "sel")])
        out.append(tabel(baris, [46 * mm, 22 * mm, 112 * mm]))
        out.append(P(narasi_tsb(beban.get("tsb"), acwr)))
    else:
        out.append(P(
            "Ukuran beban (ATL/CTL/TSB/ACWR) belum bisa dihitung "
            "pada pekan ini — riwayat beban belum cukup panjang. "
            "Bagian ini tidak diisi tebakan."))
    for _fl in baris_plugin(
            snapshot, "detektorOverreaching",
            "Status pemulihan saraf (FP-06)"):
        out.append(_fl)
    _fp06 = _blok_plugin(snapshot, "detektorOverreaching") or {}
    _syarat06 = ((_fp06.get("data") or {}).get("syarat") or {})
    _cv06 = (_syarat06.get("cvMenyempitTajam") or {})
    if _cv06.get("cvHrv7Hari") is not None:
        out.append(P(
            f"Variasi HRV 7 hari (seberapa menyebar detakmu dari "
            f"malam ke malam): "
            f"{fmt_angka(_cv06['cvHrv7Hari'] * 100, 2)} %; nilai "
            f"tengah variasi dasar 28 hari "
            f"{fmt_angka((_cv06.get('medianCvDasar28Hari') or 0) * 100, 2)} "
            f"%. Variasi yang menyempit tajam bersama beban akut "
            f"tinggi adalah salah satu tanda tubuh menahan "
            f"kelelahan diam-diam — syarat ini "
            f"{'terpenuhi' if _cv06.get('terpenuhi') else 'belum terpenuhi'} "
            f"pekan ini."))
    for _fl in baris_plugin(
            snapshot, "simulatorKeputusan",
            "Proyeksi simulator skenario (FP-04)"):
        out.append(_fl)
    out.append(P(
        "Simulator di atas adalah persamaan deterministik dari "
        "angkamu sendiri, bukan ramalan: ia menunjukkan batas "
        "kesiapan besok untuk tiap pilihan beban, supaya "
        "keputusan besok bisa ditimbang sebelum berolahraga.",
        "kecil"))
    return out


# ------------------------------------------------------------------
# Bagian 2 (d): tabel harian pekan yang diperkaya (7 baris utuh)
# ------------------------------------------------------------------

def tabel_harian_pekan(h, kes):
    """SATU tabel 7 baris: tanggal, tidur, HRV, detak istirahat,
    Baterai Tubuh (puncak -> terendah), oksigen/napas tidur, skor
    kesiapan (zona), langkah, beban TRIMP. Pemanggil membungkus
    judul + tabel ini dalam KeepTogether agar tidak terbelah."""
    skor_zona = {k["tanggal"]: k for k in (kes or [])}
    baris = [[kepala_tabel("Tanggal"), kepala_tabel("Tidur"),
              kepala_tabel("HRV"),
              kepala_tabel("Detak istirahat"),
              kepala_tabel("Baterai Tubuh (puncak ke terendah)"),
              kepala_tabel("Oksigen / napas tidur"),
              kepala_tabel("Skor kesiapan (zona)"),
              kepala_tabel("Langkah"), kepala_tabel("Beban")]]
    for i, b in enumerate(h["pekan"]):
        k = skor_zona.get(b["_date"]) or {}
        bb = "-"
        if b.get("bb_max") is not None:
            # D185-G Bagian 2a: pemisah kata "ke" (bukan panah
            # Unicode) agar angka puncak & terendah tidak menyatu
            # saat glif panah hilang di font laporan.
            bb = (f"{fmt_angka(b['bb_max'], 0)} ke "
                  f"{fmt_angka(b.get('bb_min'), 0)}")
        oksigen = "-"
        if b.get("sleep_avg_spo2") is not None \
                or b.get("respirasi_tidur") is not None:
            oksigen = (f"{fmt_angka(b.get('sleep_avg_spo2'), 1)}% "
                       f"· {fmt_angka(b.get('respirasi_tidur'), 0)}"
                       f"/mnt")
        kesiapan = "-"
        if k.get("skor") is not None:
            kesiapan = (f"{fmt_angka(k['skor'], 0)} "
                        f"({k.get('zona') or '-'})")
        baris.append([
            P(f"{HARI_SINGKAT_ID[b['_date'].weekday()]} "
              f"{fmt_tanggal(b['_date'])}", "sel_kecil"),
            P(fmt_jam_dari_detik(b.get("sleep_seconds")), "sel_kecil"),
            P(fmt_angka(b.get("hrv_last_night"), 0), "sel_kecil"),
            P(fmt_angka(b.get("resting_hr"), 0), "sel_kecil"),
            P(bb, "sel_kecil"),
            P(oksigen, "sel_kecil"),
            P(kesiapan, "sel_kecil"),
            P(fmt_bulat(b.get("steps")), "sel_kecil"),
            P(fmt_bulat(h["trimp_harian"][i]), "sel_kecil")])
    # D184-G: padding sel dipadatkan khusus tabel lebar ini
    # (9 kolom) agar kepala "Langkah" tidak terpotong baris.
    tab = tabel(baris, [28 * mm, 18 * mm, 13 * mm, 20 * mm, 26 * mm,
                        24 * mm, 21 * mm, 16 * mm, 14 * mm])
    tab.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3)]))
    return tab


# ------------------------------------------------------------------
# Bagian 2 (e): catatan konteks & sorotan kejadian pekan ini
# ------------------------------------------------------------------

def _pergeseran_jam_tidur_terbesar(pekan):
    """Pergeseran jam mulai tidur terbesar antar malam
    berurutan (menit, melingkar 24 jam) -> (menit, d1, d2)
    atau None bila < 2 malam tercatat."""
    mulai = []
    for b in pekan:
        try:
            mulai.append((b["_date"],
                          datetime.fromisoformat(
                              b["sleep_start_local"])))
        except Exception:
            continue
    terbaik = None
    for (d1, t1), (d2, t2) in zip(mulai, mulai[1:]):
        selisih = abs((t2 - t1).total_seconds()) / 60.0
        selisih = min(selisih, 1440.0 - selisih)
        if terbaik is None or selisih > terbaik[0]:
            terbaik = (selisih, d1, d2)
    return terbaik


def blok_catatan_konteks(con, h, snapshot, kes):
    """Flowable blok "Catatan Konteks & Sorotan Kejadian Pekan
    Ini": bila ada catatan Jurnal manual, tampilkan; bila belum
    ada, isi otomatis dari kejadian penting yang terdeteksi jam
    (hari beban puncak, malam tidur sangat pendek < 4 jam, hari
    Kesiapan zona Merah, pergeseran jam tidur terbesar) + 1
    kalimat pengingat tab Jurnal."""
    out = [P("Catatan Konteks & Sorotan Kejadian Pekan Ini",
             "h2_padat")]
    life_pekan = ambil_life_events(con, h["awal"], h["akhir"])
    if life_pekan:
        for e in life_pekan:
            out.append(P(_baris_life_event(e)))
    else:
        sorotan = []
        trimp = h.get("trimp_harian") or []
        if trimp and max(trimp or [0]) > 0:
            i_puncak = max(range(len(trimp)),
                           key=lambda i: trimp[i] or 0)
            sorotan.append(
                f"Beban tertinggi pekan ini: "
                f"{HARI_SINGKAT_ID[h['pekan'][i_puncak]['_date'].weekday()]} "
                f"{fmt_tanggal(h['pekan'][i_puncak]['_date'])} "
                f"({fmt_bulat(trimp[i_puncak])} TRIMP).")
        pendek = [b for b in h.get("pekan") or []
                  if b.get("tidur_jam") is not None
                  and b["tidur_jam"] < 4.0]
        for b in pendek:
            sorotan.append(
                f"Malam tidur sangat pendek: "
                f"{HARI_SINGKAT_ID[b['_date'].weekday()]} "
                f"{fmt_tanggal(b['_date'])} hanya "
                f"{fmt_jam_desimal(b['tidur_jam'])}.")
        merah = [k for k in (kes or [])
                 if (k.get("zona") or "").strip().lower() == "merah"]
        for k in merah:
            sorotan.append(
                f"Kesiapan zona Merah: "
                f"{HARI_SINGKAT_ID[k['tanggal'].weekday()]} "
                f"{fmt_tanggal(k['tanggal'])} (skor "
                f"{fmt_angka(k['skor'], 0)} dari 100).")
        geser = _pergeseran_jam_tidur_terbesar(h.get("pekan") or [])
        if geser and geser[0] >= 60:
            sorotan.append(
                f"Pergeseran jam tidur terbesar: "
                f"{fmt_bulat(geser[0])} menit antara "
                f"{fmt_tanggal(geser[1])} dan "
                f"{fmt_tanggal(geser[2])}.")
        if sorotan:
            for s in sorotan:
                out.append(P(f"• {s}"))
        else:
            out.append(P(
                "Tidak ada kejadian penting yang terdeteksi jam "
                "pada pekan ini — tidak ada malam tidur sangat "
                "pendek, hari Kesiapan zona Merah, atau beban "
                "puncak yang menonjol."))
    out.append(P(
        "Catatan subjektifmu (mis. sakit, perjalanan, atau "
        "perasaan pagi) dapat ditambahkan di tab Jurnal aplikasi "
        "— catatan itu membantu menjelaskan angka-angka di atas.",
        "kecil"))
    return out
