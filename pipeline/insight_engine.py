"""Gelombang 2 Gayuh BioLab Graph (D63-G..D66-G, 2026-12-02) —
mesin wawasan siap tampil untuk blok snapshot `wawasanAtAGlance`.

Pemilik: agen computation. Modul ini TIDAK menghitung ulang metrik
dari history.db: ia menurunkan item wawasan berbahasa makna dari
blok snapshot yang SUDAH terhitung (fiturGelombang1, baselines,
atAGlance). Setiap item membawa angka kunci hasil hitungan kode,
dasar (blok asal), tingkat dari ambang tertulis di modul ini, dan
saran gaya hidup umum yang aman — bukan diagnosis, bukan saran
medis spesifik (lantai faktual A7; daftar kata terlarang dari
ai-chat-guardrails MSG-GBG-20261202-040 ditegakkan tes T56).

Item skenario n+7 memakai rumus saldo F03
(`wave1_features.hutang_tidur_saldo`) dengan paruh waktu config
yang sama persis, dan wajib berlabel LABEL_SKENARIO
(MSG-GBG-20261202-031 verification-gate; P05 hanya mendukung
prinsip model, bukan ramalan — MSG-GBG-20261202-061).

Aturan penyeimbang (MSG-GBG-20261202-032/051): satu sinyal baik
tidak menaikkan tingkat keseluruhan bila Body Battery terakhir
sangat rendah atau tidur semalam sangat pendek.
"""
import wave1_features as _w1

LABEL_SKENARIO = "Skenario hitungan, bukan ramalan"
MAKS_TAMPIL = 5

KATA_TERLARANG = ("diagnosis", "penyakit", "gangguan tidur",
                  "depresi", "kecemasan", "infeksi", "cedera",
                  "abnormal", "defisiensi", "berbahaya",
                  "harus diobati", "prediksi", "ramalan pasti",
                  "akan menjadi")


def teks_bersih(teks):
    """Teks untuk pemeriksaan kata terlarang: kalimat disclaimer
    anti-klaim resmi F01 (wave1_features.CATATAN_F01) dikecualikan
    karena ia MENYEBUT kata-kata itu dalam bentuk negasi resmi
    ("bukan ... penyakit ... bukan diagnosis")."""
    return (teks or "").replace(_w1.CATATAN_F01, "")


def _fmt(v, dec=1):
    """Format angka Indonesia: ribuan titik, desimal koma."""
    if v is None:
        return None
    s = f"{float(v):,.{dec}f}"
    return s.replace(",", " ").replace(".", ",").replace(" ", ".")


def _fmt_flex(v):
    """Format Indonesia maks 2 desimal, nol ekor dibuang:
    26,0 -> '26', 22,29 -> '22,29', 4,45 -> '4,45'."""
    if v is None:
        return None
    s = _fmt(v, 2)
    if "," in s:
        s = s.rstrip("0").rstrip(",")
    return s


def _item(id_, kategori, judul, ringkasan, tingkat, dasar,
          angka_kunci, saran, skor, label=None):
    it = {"id": id_, "kategori": kategori, "judul": judul,
          "ringkasan": ringkasan, "tingkat": tingkat,
          "dasar": dasar, "angkaKunci": angka_kunci,
          "saran": saran, "tampil": False, "_skor": skor}
    if label is not None:
        it["label"] = label
    return it


def proyeksi_saldo(saldo_awal, durasi_harian, kebutuhan_jam,
                   paruh_waktu_hari, hari=7):
    """Saldo hutang tidur sesudah `hari` malam dengan durasi tetap,
    dimulai dari saldo_awal. Langkah per malam MENYALIN persis
    langkah `wave1_features.hutang_tidur_saldo` (F03): saldo
    diluruhkan faktor 0,5^(1/paruhWaktu), lalu defisit ditambah
    atau surplus dikurangkan dengan lantai 0. hutang_tidur_saldo
    sendiri selalu mulai dari 0 sehingga tidak bisa menerima saldo
    awal; ekivalensinya diikat tes T54: proyeksi dari saldo 0 atas
    seri durasi tetap WAJIB sama dengan hutang_tidur_saldo atas
    seri yang sama. Mengembalikan saldo akhir (jam, 2 desimal)."""
    if paruh_waktu_hari and paruh_waktu_hari > 0:
        luruh = 0.5 ** (1.0 / float(paruh_waktu_hari))
    else:
        luruh = 1.0
    saldo = float(saldo_awal)
    for _i in range(hari):
        saldo *= luruh
        net = float(durasi_harian) - float(kebutuhan_jam)
        if net < 0:
            saldo += -net
        else:
            saldo = max(0.0, saldo - net)
    return round(saldo, 2)


def _tengah_f05(blok):
    """Nilai tengah kanonis F05 (SI-20, D140-G): `nilaiTengah`
    bila ada; blok lama/fixture tanpa nilai tengah memakai
    `rataRata` sebagai cadangan agar narasi tetap terbit."""
    tengah = blok.get("nilaiTengah")
    return tengah if tengah is not None else blok.get("rataRata")


def _item_tidur_kurang(g1):
    f05 = g1.get("f05PanelMingguan") or {}
    f03 = g1.get("f03HutangTidurPeluruhan") or {}
    blok = f05.get("tidurJam") or {}
    rata, n = _tengah_f05(blok), blok.get("n") or 0
    kebutuhan = f03.get("kebutuhanTidurJam")
    if rata is None or kebutuhan is None or n < 4:
        return None
    kurang = round(float(kebutuhan) - float(rata), 2)
    dasar = ("fiturGelombang1.f05PanelMingguan.tidurJam + "
             "fiturGelombang1.f03HutangTidurPeluruhan."
             "kebutuhanTidurJam")
    angka = {"rataTidur7HariJam": rata, "kebutuhanJam": kebutuhan,
             "kurangPerMalamJam": kurang, "n": n}
    if kurang >= 2:
        return _item(
            "tidur-kurang", "tidur",
            "Tidurmu jauh di bawah kebutuhan minggu ini",
            f"Nilai tengah tidur 7 hari terakhir {_fmt(rata)} jam dari "
            f"kebutuhan {_fmt(kebutuhan, 0)} jam — kurang sekitar "
            f"{_fmt(kurang)} jam per malam (dari {n} malam "
            f"tercatat).",
            "prioritas", dasar, angka,
            "Coba majukan jam tidur 30–60 menit lebih awal minggu "
            "ini dan jaga jam bangun tetap; perubahan kecil yang "
            "konsisten lebih mudah dijaga daripada mengejar satu "
            "malam panjang.", 100)
    if kurang >= 1:
        return _item(
            "tidur-kurang", "tidur",
            "Tidurmu di bawah kebutuhan minggu ini",
            f"Nilai tengah tidur 7 hari terakhir {_fmt(rata)} jam dari "
            f"kebutuhan {_fmt(kebutuhan, 0)} jam — kurang sekitar "
            f"{_fmt(kurang)} jam per malam (dari {n} malam "
            f"tercatat).",
            "perhatian", dasar, angka,
            "Jaga jam tidur dan jam bangun yang kurang lebih sama "
            "setiap hari, dan beri jeda layar sebelum tidur.", 60)
    if kurang > 0:
        return _item(
            "tidur-kurang", "tidur",
            "Tidurmu sedikit di bawah kebutuhan minggu ini",
            f"Nilai tengah tidur 7 hari terakhir {_fmt(rata)} jam, "
            f"sedikit di bawah kebutuhan {_fmt(kebutuhan, 0)} jam "
            f"(dari {n} malam tercatat).",
            "perhatian", dasar, angka,
            "Jaga jam tidur dan jam bangun yang kurang lebih sama "
            "setiap hari, dan beri jeda layar sebelum tidur.", 45)
    return _item(
        "tidur-kurang", "tidur",
        "Tidurmu memenuhi kebutuhan minggu ini",
        f"Nilai tengah tidur 7 hari terakhir {_fmt(rata)} jam, "
        f"memenuhi kebutuhan {_fmt(kebutuhan, 0)} jam (dari {n} "
        f"malam tercatat).",
        "baik", dasar, angka,
        "Pertahankan pola tidur minggu ini; konsistensi jam tidur "
        "sama pentingnya dengan durasinya.", 20)


def _item_skenario(g1):
    f03 = g1.get("f03HutangTidurPeluruhan") or {}
    f05 = g1.get("f05PanelMingguan") or {}
    saldo = f03.get("hutangJam")
    paruh = f03.get("paruhWaktuHari")
    kebutuhan = f03.get("kebutuhanTidurJam")
    rata = _tengah_f05(f05.get("tidurJam") or {})
    if saldo is None or paruh is None or kebutuhan is None \
            or rata is None:
        return None
    sk_kebutuhan = proyeksi_saldo(saldo, kebutuhan, kebutuhan, paruh)
    sk_pola = proyeksi_saldo(saldo, rata, kebutuhan, paruh)
    memburuk = sk_pola >= saldo
    tingkat = "prioritas" if memburuk else "perhatian"
    # Gelombang 4 (D77-G; audit A-05/FIX-2): sertakan rentang
    # jujur F03 sebagai konteks — skenario sendiri tetap memakai
    # nilai model config (konsistensi dengan hitungan F03).
    rentang = f03.get("rentangHutangJam") or {}
    konteks_rentang = ""
    if rentang.get("bawahJam") is not None:
        konteks_rentang = (
            f" Sebagai konteks, saldo yang sama diperkirakan "
            f"berada di kisaran {round(rentang['bawahJam'])}–"
            f"{round(rentang['atasJam'])} jam, tergantung "
            f"seberapa cepat hutang dianggap luruh.")
    return _item(
        "skenario-hutang-7hari", "skenario",
        "Saldo hutang tidurmu 7 hari ke depan dalam dua skenario",
        f"Saldo model peluruhan saat ini {_fmt_flex(saldo)} jam. "
        f"Bila tidur {_fmt(kebutuhan, 0)} jam tiap malam, saldo "
        f"model menjadi {_fmt_flex(sk_kebutuhan)} jam dalam 7 hari; "
        f"bila pola nilai tengah {_fmt(rata)} jam per malam "
        f"berlanjut, saldo model menjadi {_fmt_flex(sk_pola)} jam. "
        f"{LABEL_SKENARIO} — angka ini aritmetika model F03, bukan "
        f"gambaran pasti kondisi tubuhmu.{konteks_rentang}",
        tingkat,
        "fiturGelombang1.f03HutangTidurPeluruhan + "
        "fiturGelombang1.f05PanelMingguan.tidurJam",
        {"saldoSekarangJam": saldo,
         "skenarioKebutuhanJam": sk_kebutuhan,
         "skenarioPolaTerakhirJam": sk_pola,
         "asumsiKebutuhanJam": kebutuhan,
         "asumsiPolaJam": rata, "horizonHari": 7,
         "paruhWaktuHari": paruh,
         "rentangHutangJam": (rentang or None)},
        "Skenario pertama menunjukkan arah perbaikan yang "
        "realistis: tidur sesuai kebutuhan secara konsisten "
        "menurunkan saldo model perlahan, tanpa perlu melunasi "
        "sekaligus.",
        95 if memburuk else 55, label=LABEL_SKENARIO)


def _item_deviasi(g1):
    f01 = g1.get("f01DeviasiMultiSinyal") or {}
    sinyal = f01.get("sinyal") or {}
    if not sinyal:
        return None
    buruk = [s.get("label") for s in sinyal.values()
             if s.get("menyimpangBuruk")]
    dasar = "fiturGelombang1.f01DeviasiMultiSinyal"
    angka = {"aktif": bool(f01.get("aktif")),
             "jumlahSinyalBuruk": f01.get("jumlahSinyalBuruk"),
             "hariBerurutan": f01.get("hariBerurutan"),
             "jumlahSinyal": len(sinyal)}
    if f01.get("aktif"):
        return _item(
            "deviasi-kebiasaan", "deviasi",
            _w1.LABEL_F01,
            f"{f01.get('jumlahSinyalBuruk')} sinyal menyimpang "
            f"searah-buruk selama {f01.get('hariBerurutan')} hari "
            f"berurutan: {', '.join(b for b in buruk if b)}. "
            f"{f01.get('catatan') or ''}".strip(),
            "prioritas", dasar, angka,
            "Perhatikan pola ini beberapa hari ke depan; "
            "utamakan istirahat cukup, dan bila kamu merasa tidak "
            "enak badan, pertimbangkan berkonsultasi dengan "
            "tenaga kesehatan.", 90)
    # Gelombang 4 (D78-G; audit A-01/A-09, FIX-1): kalimat kartu
    # memakai HITUNGAN SEBENARNYA — versi lama selalu menulis
    # "0 dari N" walau 1-5 sinyal sedang memburuk (salah fakta
    # 18 dari 62 hari). Tingkat tengah "sedang dipantau" untuk
    # sinyal memburuk yang belum menetap 2 hari; sinyal yang
    # riwayatnya belum cukup (kalibrasi) tidak boleh menghasilkan
    # kesimpulan "baik".
    n_buruk = f01.get("jumlahSinyalBuruk") or 0
    n_kalibrasi = sum(1 for s in sinyal.values()
                      if s.get("kalibrasi"))
    angka["jumlahSinyalKalibrasi"] = n_kalibrasi
    nama_buruk = ", ".join(b for b in buruk if b)
    if n_kalibrasi:
        return _item(
            "deviasi-kebiasaan", "deviasi",
            "Data kebiasaanmu masih dikumpulkan",
            f"{n_buruk} dari {len(sinyal)} sinyal menunjukkan "
            f"arah memburuk hari ini, tetapi {n_kalibrasi} sinyal "
            f"belum punya cukup riwayat untuk dibandingkan "
            f"dengan wajar; penanda \"{_w1.LABEL_F01}\" belum "
            f"bisa disimpulkan hari ini.",
            "perhatian", dasar, angka,
            "Tidak ada tindakan khusus; penilaian yang lebih "
            "pasti tersedia setelah riwayat sinyal lengkap.", 40)
    if n_buruk >= 1:
        return _item(
            "deviasi-kebiasaan", "deviasi",
            "Sebagian sinyal tubuhmu sedang dipantau",
            f"{n_buruk} dari {len(sinyal)} sinyal menunjukkan "
            f"arah memburuk hari ini ({nama_buruk}), tetapi "
            f"belum menetap selama 2 hari berurutan; penanda "
            f"\"{_w1.LABEL_F01}\" belum aktif.",
            "sedang dipantau", dasar, angka,
            "Tidak ada tindakan khusus; cukup perhatikan apakah "
            "arah ini berlanjut besok.", 45)
    return _item(
        "deviasi-kebiasaan", "deviasi",
        "Tubuhmu berada dalam kebiasaan normalmu",
        f"Tidak ada sinyal yang menyimpang searah-buruk hari ini "
        f"(0 dari {len(sinyal)} sinyal dibanding nilai tengah "
        f"28 hari personalmu); penanda \"{_w1.LABEL_F01}\" tidak "
        f"aktif.",
        "baik", dasar, angka,
        "Tidak ada tindakan khusus; pertahankan pola tidur dan "
        "aktivitas seperti biasa.", 15)


def _item_keteraturan(g1):
    f02 = g1.get("f02KeteraturanTidur") or {}
    n = f02.get("nValid") or 0
    tengah = f02.get("titikTengahTidur") or {}
    sd = tengah.get("sdMenit")
    tren = (tengah.get("trenSd7Vs7Menit") or {}).get("selisihMenit")
    if n < 7 or sd is None:
        return None
    dasar = "fiturGelombang1.f02KeteraturanTidur"
    angka = {"sdTitikTengahMenit": sd, "trenSdMenit": tren,
             "nValid": n}
    saran_tetap = ("Usahakan jam mulai tidur dan jam bangun "
                   "berada di rentang yang sama setiap hari, "
                   "termasuk akhir pekan.")
    if tren is not None and tren >= 10:
        return _item(
            "keteraturan-tidur", "keteraturan",
            "Jadwal tidurmu makin bergeser minggu ini",
            f"Sebaran titik tengah tidur melebar {_fmt(tren)} "
            f"menit dibanding 7 malam sebelumnya (SD {_fmt(sd)} "
            f"menit, dari {n} malam tercatat).",
            "perhatian", dasar, angka, saran_tetap, 50)
    if tren is not None and tren <= -10:
        return _item(
            "keteraturan-tidur", "keteraturan",
            "Jadwal tidurmu mulai lebih teratur",
            f"Sebaran titik tengah tidur menyempit "
            f"{_fmt(abs(tren))} menit dibanding 7 malam "
            f"sebelumnya (SD {_fmt(sd)} menit, dari {n} malam "
            f"tercatat).",
            "baik", dasar, angka,
            "Pertahankan jam tidur-bangun yang konsisten; "
            "keteraturan adalah kebiasaan perilaku yang bisa "
            "dijaga.", 25)
    if sd >= 45:
        return _item(
            "keteraturan-tidur", "keteraturan",
            "Jam tidurmu masih sering bergeser",
            f"Sebaran titik tengah tidur {_fmt(sd)} menit dari "
            f"{n} malam tercatat — jam mulai dan bangun tidurmu "
            f"belum konsisten.",
            "perhatian", dasar, angka, saran_tetap, 50)
    return _item(
        "keteraturan-tidur", "keteraturan",
        "Jadwal tidurmu cukup teratur",
        f"Sebaran titik tengah tidur {_fmt(sd)} menit dari {n} "
        f"malam tercatat.",
        "baik", dasar, angka,
        "Pertahankan jam tidur-bangun yang konsisten; "
        "keteraturan adalah kebiasaan perilaku yang bisa "
        "dijaga.", 25)


def _item_stres(g1):
    f05 = g1.get("f05PanelMingguan") or {}
    st = f05.get("stres") or {}
    # SI-20 (D140-G): tren stres memakai nilai tengah kanonis
    # bila tersedia (selisihNilaiTengah), cadangan rata-rata untuk
    # blok lama. Kunci `angka` tetap bernama rataRata* sebagai
    # metadata asal-usul; nilainya kini nilai tengah.
    selisih = st.get("selisihNilaiTengah")
    rata, prev = st.get("nilaiTengah7Hari"), \
        st.get("nilaiTengah7HariSebelumnya")
    if selisih is None or rata is None or prev is None:
        selisih = st.get("selisih")
        rata, prev = st.get("rataRata7Hari"), \
            st.get("rataRata7HariSebelumnya")
    n = st.get("n") or 0
    if selisih is None or rata is None or prev is None or n < 4:
        return None
    dasar = "fiturGelombang1.f05PanelMingguan.stres"
    angka = {"rataRata7Hari": rata,
             "rataRata7HariSebelumnya": prev,
             "selisih": selisih, "n": n}
    konteks = ("Ini indeks fisiologis Garmin, bukan ukuran stres "
               "psikologis yang dirasakan.")
    if selisih >= 3:
        return _item(
            "stres-mingguan", "stres",
            "Beban fisiologis mingguanmu sedang naik",
            f"Nilai tengah indeks stres Garmin 7 hari terakhir "
            f"{_fmt_flex(rata)} dibanding {_fmt_flex(prev)} pada 7 "
            f"hari sebelumnya (naik {_fmt_flex(selisih)}). {konteks}",
            "perhatian", dasar, angka,
            "Sisipkan jeda singkat dan aktivitas ringan di blok "
            "waktu yang biasanya padat, dan perhatikan jam "
            "tidurmu minggu ini.", 55)
    if selisih <= -3:
        return _item(
            "stres-mingguan", "stres",
            "Beban fisiologis mingguanmu menurun",
            f"Nilai tengah indeks stres Garmin 7 hari terakhir "
            f"{_fmt_flex(rata)} dibanding {_fmt_flex(prev)} pada 7 "
            f"hari sebelumnya (turun {_fmt(abs(selisih), 2)}). "
            f"{konteks}",
            "baik", dasar, angka,
            "Pertahankan ritme minggu ini.", 18)
    return _item(
        "stres-mingguan", "stres",
        "Beban fisiologis mingguanmu stabil",
        f"Nilai tengah indeks stres Garmin 7 hari terakhir "
        f"{_fmt_flex(rata)}, hampir sama dengan {_fmt_flex(prev)} "
        f"pada 7 hari sebelumnya. {konteks}",
        "baik", dasar, angka, "Pertahankan ritme minggu ini.", 18)


def _item_pemulihan(snap, g1):
    metrik = ((snap.get("baselines") or {}).get("metrik") or {})
    hrv = metrik.get("hrv") or {}
    nilai, z = hrv.get("nilai"), hrv.get("zScore")
    if nilai is None or z is None:
        return None
    f04 = (g1.get("f04TransparansiBodyBattery") or {})
    bb_terakhir = ((f04.get("bodyBattery") or {}).get("nilai")
                   or {}).get("terakhir")
    tidur_semalam = ((f04.get("bodyBattery") or {})
                     .get("komponenMentah") or {}).get("tidurJam")
    dasar = "baselines.metrik.hrv"
    angka = {"hrvMs": nilai, "zScore": z,
             "rentangNormal": hrv.get("rentangNormal"),
             "n": hrv.get("n"),
             "bodyBatteryTerakhir": bb_terakhir,
             "tidurSemalamJam": tidur_semalam}
    if z >= 1:
        tingkat, skor = "baik", 22
        judul = "Pemulihanmu semalam di atas kebiasaanmu"
        ringkasan = (f"HRV semalam {_fmt(nilai, 0)} ms, di atas "
                     f"rentang normal personalmu "
                     f"{hrv.get('rentangTeks') or ''} (z "
                     f"{_fmt(z, 2)}).")
        saran = ("Sinyal pemulihan mendukung aktivitas seperti "
                 "biasa; tetap jaga jam tidur malam ini.")
    elif z <= -1:
        tingkat, skor = "perhatian", 58
        judul = "Pemulihanmu semalam di bawah kebiasaanmu"
        ringkasan = (f"HRV semalam {_fmt(nilai, 0)} ms, di bawah "
                     f"rentang normal personalmu "
                     f"{hrv.get('rentangTeks') or ''} (z "
                     f"{_fmt(z, 2)}).")
        saran = ("Beri ruang pemulihan hari ini: aktivitas "
                 "ringan dan tidur lebih awal malam ini.")
    else:
        tingkat, skor = "baik", 22
        judul = "Pemulihanmu semalam dalam kebiasaanmu"
        ringkasan = (f"HRV semalam {_fmt(nilai, 0)} ms, di dalam "
                     f"rentang normal personalmu "
                     f"{hrv.get('rentangTeks') or ''}.")
        saran = ("Pertahankan ritme hari ini dan jaga jam tidur "
                 "malam ini.")
    # Aturan penyeimbang (MSG-GBG-20261202-032/051): sinyal baik
    # tidak berdiri sendiri bila BB terakhir sangat rendah atau
    # tidur semalam sangat pendek pada data yang sama.
    if tingkat == "baik" and ((bb_terakhir is not None
                               and bb_terakhir <= 10)
                              or (tidur_semalam is not None
                                  and tidur_semalam < 5)):
        tingkat, skor = "perhatian", 58
        judul = ("Pemulihan semalam baik, tapi energi dan "
                 "tidurmu tertinggal")
        ringkasan += (
            f" Namun Body Battery terakhir "
            f"{_fmt(bb_terakhir, 0) if bb_terakhir is not None else 'tidak tercatat'}"
            f" dan tidur semalam "
            f"{_fmt_flex(tidur_semalam) if tidur_semalam is not None else 'tidak tercatat'}"
            f" jam — baca sinyal ini bersama gambaran "
            f"keseluruhan, bukan sebagai lampu hijau penuh.")
        saran = ("Utamakan pemulihan hari ini: aktivitas "
                 "ringan dan tidur lebih awal malam ini.")
    return _item("pemulihan-hrv", "pemulihan", judul, ringkasan,
                 tingkat, dasar, angka, saran, skor)


def compute_block(snap, config=None):
    """Blok `wawasanAtAGlance` dari snapshot yang sedang dibangun
    (dict). Item diurutkan prioritas oleh skor aturan tertulis;
    maksimal MAKS_TAMPIL item ber-flag tampil=True, sisanya tetap
    ada di blok dengan tampil=False. Data tak cukup -> item tidak
    dibuat (jujur), bukan diisi tebakan."""
    snap = snap or {}
    g1 = snap.get("fiturGelombang1") or {}
    kandidat = []
    for buat in (_item_tidur_kurang, _item_skenario, _item_deviasi,
                 _item_keteraturan, _item_stres):
        it = buat(g1)
        if it is not None:
            kandidat.append(it)
    it = _item_pemulihan(snap, g1)
    if it is not None:
        kandidat.append(it)
    kandidat.sort(key=lambda x: (-x["_skor"], x["id"]))
    for i, it in enumerate(kandidat):
        it["tampil"] = i < MAKS_TAMPIL
        del it["_skor"]
    return {
        "versi": 1,
        "sumber": ("blok snapshot terhitung: fiturGelombang1, "
                   "baselines, atAGlance"),
        "tanggal": g1.get("tanggalTerakhir")
        or (snap.get("atAGlance") or {}).get("date"),
        "maksTampil": MAKS_TAMPIL,
        "jumlahItem": len(kandidat),
        "jumlahTampil": min(MAKS_TAMPIL, len(kandidat)),
        "item": kandidat,
        "catatan": ("Wawasan adalah parafrase berbahasa makna "
                    "dari angka yang sudah terhitung di blok "
                    "sumbernya; tingkat diturunkan dari ambang "
                    "tertulis di insight_engine.py. Saran bersifat "
                    "gaya hidup umum, bukan diagnosis atau saran "
                    "medis.")}
