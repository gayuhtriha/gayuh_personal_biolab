# Bagian 04 dari modul report_engine - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade report_engine.py ke dalam ruang nama modul
# report_engine, persis seperti sebelum penguraian. Jangan diimpor langsung.


def ambil_health_records(con):
    try:
        return [dict(r) for r in con.execute(
            "SELECT * FROM health_records ORDER BY tanggal, parameter")]
    except sqlite3.Error:
        return []


def ambil_derived(con, tanggal_iso):
    """Baris derived_daily satu tanggal -> {metric: row}."""
    try:
        return {r["metric"]: dict(r) for r in con.execute(
            "SELECT * FROM derived_daily WHERE date = ?"
            " AND metric NOT LIKE 'mat:%'",
            (tanggal_iso,))}
    except sqlite3.Error:
        return {}


NAMA_METRIK_DERIVED = {
    "hrv": "HRV malam", "rhr": "Detak jantung istirahat",
    "tidur": "Durasi tidur", "stres": "Stres rata-rata",
    "respirasi": "Napas saat tidur",
}

NAMA_TIPE_AKTIVITAS = {
    "running": "Lari", "trail_running": "Lari lintas alam",
    "tennis_v2": "Tenis", "tennis": "Tenis", "cycling": "Bersepeda",
    "lap_swimming": "Renang", "walking": "Jalan kaki",
    "hiking": "Mendaki", "strength_training": "Latihan kekuatan",
}


# ------------------------------------------------------------------
# Potongan bersama
# ------------------------------------------------------------------

def _kaki(kanvas, dok, jenis_label):
    kanvas.saveState()
    kanvas.setFont("Helvetica", 7.5)
    kanvas.setFillColor(WARNA["redup"])
    kanvas.drawString(15 * mm, 10 * mm,
                      "Gayuh BioLab Graph - laporan dibuat otomatis "
                      "dari data jam Garmin milikmu sendiri. "
                      "Bukan diagnosis medis.")
    kanvas.drawRightString(A4[0] - 15 * mm, 10 * mm,
                           f"{jenis_label} - halaman {dok.page}")
    kanvas.restoreState()


def _dokumen(jalur, jenis_label, meta, klinis=False):
    """Dokumen A4; kaki halaman (identitas + dua cap waktu +
    Halaman X dari Y) dicap KanvasBernomor saat berkas disimpan.
    klinis=True: kaki halaman memakai kalimat netral dokumen
    klinis (D185-G Bagian 3b)."""
    doc = SimpleDocTemplate(
        str(jalur), pagesize=A4,
        leftMargin=15 * mm, rightMargin=15 * mm,
        topMargin=14 * mm, bottomMargin=16 * mm,
        title=f"Gayuh BioLab Graph - {jenis_label}",
        author="Gayuh BioLab Graph (report_engine.py, M13)")
    return doc, pabrik_kanvas(meta, jenis_label, klinis=klinis)


def _blok_kelengkapan(con, awal, akhir):
    k = kelengkapan_rentang(con, awal, akhir)
    return (f"Dari {k['total']} hari pada rentang ini: "
            f"{k['penuh']} hari datanya penuh, {k['parsial']} hari "
            f"datanya sebagian (parsial), dan {k['tanpa_catatan']} "
            "hari tanpa catatan kelengkapan. Hari penuh berarti "
            "catatan malam lengkap dan catatan siang memenuhi "
            "standar jam pakai; hari sebagian tetap dipakai dengan "
            "hati-hati."), k


# ------------------------------------------------------------------
# 1) Laporan Mingguan
# ------------------------------------------------------------------

def hitung_mingguan(con, tanggal, hr_maks, kebutuhan):
    """Seluruh angka Laporan Mingguan, dihitung dari DB."""
    akhir = tanggal
    awal = tanggal - timedelta(days=6)
    dasar_awal = awal - timedelta(days=28)
    dasar_akhir = awal - timedelta(days=1)
    harian = ambil_harian(con, dasar_awal, akhir)
    pekan = [harian.get(d.isoformat(), {"_date": d})
              for d in daftar_hari(awal, akhir)]
    dasar = [harian[d.isoformat()] for d in daftar_hari(dasar_awal,
                                                        dasar_akhir)
             if d.isoformat() in harian]

    def seri(baris, kunci):
        return [b.get(kunci) for b in baris]

    kunci4 = [
        ("Detak jantung istirahat", "resting_hr", "bpm", False, 0),
        ("HRV malam (ketahanan tubuh)", "hrv_last_night", "ms", True, 0),
        ("Durasi tidur", "tidur_jam", "jam", True, 1),
        ("Langkah per hari", "steps", "langkah", True, 0),
    ]
    angka_kunci = []
    for label, kunci, satuan, baik_naik, des in kunci4:
        # SI-20 (D140-G): nilai pekan kini nilai tengah (median),
        # sejajar nilai dasar yang memang median — perbandingan
        # kanonis D75-G apel-ke-apel (sebelumnya mean vs median).
        nilai_pekan = median_atau_none(seri(pekan, kunci))
        nilai_dasar = median_atau_none(seri(dasar, kunci))
        selisih = (nilai_pekan - nilai_dasar
                   if nilai_pekan is not None
                   and nilai_dasar is not None else None)
        angka_kunci.append({
            "label": label, "kunci": kunci, "satuan": satuan,
            "pekan": nilai_pekan, "dasar": nilai_dasar,
            "selisih": selisih,
            "arah": arah_teks(selisih, baik_naik),
            "desimal": des})
    # D184-G Bagian 2a: kartu ringkasan atas dari 4 menjadi 6
    # metrik inti. (1) Baterai Tubuh Tertinggi: nilai tengah
    # pekan vs nilai tengah 28 hari sebelum pekan (metode median
    # yang sama dengan keempat kartu lain — blok baselines
    # proyek tidak menerbitkan Baterai Tubuh, jadi pembandingnya
    # memakai median 28 hari dari tabel daily, bukan tebakan).
    # (2) Skor Kesiapan Pekan Ini: nilai tengah skor kesiapan
    # 7 hari dari modul resmi kesiapan + rincian jumlah hari
    # Hijau/Kuning/Merah; daftar per hari disimpan untuk
    # dipakai ulang tabel harian (d) & sorotan (e) agar modul
    # kesiapan tidak dihitung dua kali.
    nilai_bb_pekan = median_atau_none(seri(pekan, "bb_max"))
    nilai_bb_dasar = median_atau_none(seri(dasar, "bb_max"))
    selisih_bb = (nilai_bb_pekan - nilai_bb_dasar
                  if nilai_bb_pekan is not None
                  and nilai_bb_dasar is not None else None)
    angka_kunci.append({
        "label": "Baterai Tubuh Tertinggi", "kunci": "bb_max",
        "satuan": "", "pekan": nilai_bb_pekan,
        "dasar": nilai_bb_dasar, "selisih": selisih_bb,
        "arah": arah_teks(selisih_bb, True), "desimal": 0})
    kes_7hari = ringkasan_kesiapan_7hari(con, tanggal)
    skor_kes = [k["skor"] for k in kes_7hari
                if k.get("skor") is not None]
    tengah_kes = median_atau_none(skor_kes)
    zona_kes = {"hijau": 0, "kuning": 0, "merah": 0}
    for k in kes_7hari:
        z = (k.get("zona") or "").strip().lower()
        if z in zona_kes:
            zona_kes[z] += 1
    angka_kunci.append({
        "label": "Skor Kesiapan Pekan Ini", "kunci": "kesiapan",
        "satuan": "dari 100", "pekan": tengah_kes, "dasar": None,
        "selisih": None,
        "arah": ("nilai tengah pekan ini" if tengah_kes is not None
                 else "belum ada skor pekan ini"),
        "desimal": 0,
        "keterangan_kpi": (f"Hijau {zona_kes['hijau']} hari · Kuning "
                    f"{zona_kes['kuning']} hari · Merah "
                    f"{zona_kes['merah']} hari"
                    if kes_7hari else
                    "belum ada skor kesiapan pekan ini")})
    # SI-22 (D142-G): peta TRIMP dari sumber kanonis beban_trimp
    # (bukan lagi hitungan rata-rata sesi milik laporan sendiri).
    _seri_kan, _cfg_kan = seri_trimp_kanonis(con)
    _awal_kan = awal - timedelta(days=27)
    trimp_peta = {d.isoformat(): _seri_kan.get(d.isoformat(), 0.0)
                  for d in daftar_hari(_awal_kan, akhir)}
    trimp_tanpa = hitung_tanpa_trimp(con, _cfg_kan, _awal_kan, akhir)
    aktivitas_pekan = ambil_aktivitas(con, _awal_kan, akhir)
    trimp_pekan = [trimp_peta[d.isoformat()]
                   for d in daftar_hari(awal, akhir)]
    # ACWR resmi (WP-4, D173-G; Poin 3a D180-G): EWMA tak-terkopel
    # dari beban_trimp — ATL (EWMA tau 7 hari) / CTL (EWMA tau
    # 28 hari) atas seri TRIMP harian kanonis yang sama (_seri_kan,
    # seluruh riwayat, bukan hanya jendela 28 hari laporan).
    # Laporan TIDAK lagi menghitung rata-rata 7/28 hari sendiri
    # (R-DEV-01: satu otoritas hitung Python, satu sumber angka).
    # Rasio None bila riwayat < 14 hari atau CTL EWMA <= 0
    # (aturan kejujuran yang sama di beban_trimp.acwr_ewma).
    import beban_trimp as _bt_acwr
    acwr = _bt_acwr.acwr_ewma(_seri_kan, akhir.isoformat())["rasio"]
    # Utang tidur pekan: kekurangan terhadap kebutuhan per malam.
    utang_per_malam = []
    for b in pekan:
        tj = b.get("tidur_jam")
        utang_per_malam.append(
            max(0.0, kebutuhan - tj) if tj is not None else None)
    utang_total = sum(u for u in utang_per_malam if u is not None)
    # Pemisahan stres: hari beraktivitas vs tanpa aktivitas.
    tanggal_aktivitas = {a["_date"] for a in aktivitas_pekan
                          if awal <= a["_date"] <= akhir}
    stres_olahraga = [b["stress_avg"] for b in pekan
                      if b["_date"] in tanggal_aktivitas
                      and b.get("stress_avg") is not None]
    stres_tanpa = [b["stress_avg"] for b in pekan
                   if b["_date"] not in tanggal_aktivitas
                   and b.get("stress_avg") is not None]
    langkah_olahraga = [b["steps"] for b in pekan
                        if b["_date"] in tanggal_aktivitas
                        and b.get("steps") is not None]
    langkah_tanpa = [b["steps"] for b in pekan
                     if b["_date"] not in tanggal_aktivitas
                     and b.get("steps") is not None]
    return {
        "awal": awal, "akhir": akhir, "pekan": pekan,
        "dasar_awal": dasar_awal, "dasar_akhir": dasar_akhir,
        "angka_kunci": angka_kunci,
        "kesiapan_7hari": kes_7hari,
        "trimp_harian": trimp_pekan, "trimp_tanpa_hr": trimp_tanpa,
        "aktivitas": [a for a in aktivitas_pekan
                      if awal <= a["_date"] <= akhir],
        "acwr": acwr, "utang_total": utang_total,
        "utang_per_malam": utang_per_malam,
        "stres": {
            "n_olahraga": len(stres_olahraga),
            "rata_olahraga": rata_atau_none(stres_olahraga),
            "rata_tanpa": rata_atau_none(stres_tanpa),
            "n_tanpa": len(stres_tanpa),
            "langkah_olahraga": rata_atau_none(langkah_olahraga),
            "langkah_tanpa": rata_atau_none(langkah_tanpa),
        },
        "rata_tidur_jam": rata_atau_none(seri(pekan, "tidur_jam")),
        "rata_hrv": rata_atau_none(seri(pekan, "hrv_last_night")),
        "rata_rhr": rata_atau_none(seri(pekan, "resting_hr")),
        "rata_stres": rata_atau_none(seri(pekan, "stress_avg")),
        "rata_langkah": rata_atau_none(seri(pekan, "steps")),
        "rata_bb": rata_atau_none(seri(pekan, "bb_max")),
        # SI-20 (D140-G): nilai tengah kanonis pendamping rata_*;
        # narasi & fokus membaca tengah_*.
        "tengah_tidur_jam": median_atau_none(seri(pekan, "tidur_jam")),
        "tengah_hrv": median_atau_none(seri(pekan, "hrv_last_night")),
        "tengah_rhr": median_atau_none(seri(pekan, "resting_hr")),
        "tengah_stres": median_atau_none(seri(pekan, "stress_avg")),
        "tengah_langkah": median_atau_none(seri(pekan, "steps")),
        "tengah_bb": median_atau_none(seri(pekan, "bb_max")),
        "hari_tidur_terpendek": min(
            (b for b in pekan if b.get("tidur_jam") is not None),
            key=lambda b: b["tidur_jam"], default=None),
    }


def narasi_mingguan(h, kebutuhan):
    """Narasi ringkas deterministik (templat dari angka terhitung).

    SI-20 (D140-G): kalimat ringkasan tidur memakai nilai tengah
    (tengah_tidur_jam) dan menyebutnya "nilai tengah" — rata-rata
    tetap tersedia di field rata_* untuk tabel yang berlabel
    eksplisit."""
    kalimat = []
    rt = h["tengah_tidur_jam"]
    if rt is not None:
        if rt < kebutuhan - 1.5:
            kalimat.append(
                f"Minggu ini nilai tengah tidurmu "
                f"{fmt_jam_desimal(rt)} per malam, jauh di bawah "
                f"kebutuhan {fmt_jam_desimal(kebutuhan, 0)} yang "
                f"dipakai laporan ini. Total kekurangan tidur "
                f"minggu ini sekitar "
                f"{fmt_jam_desimal(h['utang_total'])}.")
        elif rt < kebutuhan:
            kalimat.append(
                f"Minggu ini nilai tengah tidurmu "
                f"{fmt_jam_desimal(rt)} per malam, masih di bawah "
                f"kebutuhan {fmt_jam_desimal(kebutuhan, 0)}. Total "
                f"kekurangan tidur minggu ini sekitar "
                f"{fmt_jam_desimal(h['utang_total'])}.")
        else:
            kalimat.append(
                f"Minggu ini nilai tengah tidurmu "
                f"{fmt_jam_desimal(rt)} per malam, sudah memenuhi "
                f"kebutuhan {fmt_jam_desimal(kebutuhan, 0)}.")
    kunci = {a["kunci"]: a for a in h["angka_kunci"]}
    hrv, rhr = kunci["hrv_last_night"], kunci["resting_hr"]
    if hrv["selisih"] is not None and rhr["selisih"] is not None:
        kalimat.append(
            f"Dibandingkan kebiasaan 28 hari sebelumnya, HRV "
            f"malam {hrv['arah']} dan detak jantung istirahat "
            f"{rhr['arah']}. HRV adalah variasi jarak antar detak "
            f"jantung saat tidur; umumnya HRV yang lebih tinggi "
            f"dan detak istirahat yang lebih rendah menandakan "
            f"pemulihan yang lebih baik.")
    s = h["stres"]
    if s["rata_olahraga"] is not None and s["rata_tanpa"] is not None:
        kalimat.append(
            f"Stres rata-rata pada {s['n_olahraga']} hari "
            f"berolahraga adalah {fmt_angka(s['rata_olahraga'], 0)}"
            f", sedangkan pada {s['n_tanpa']} hari tanpa olahraga "
            f"{fmt_angka(s['rata_tanpa'], 0)}. Ini perbandingan "
            f"kasar satu minggu, bukan kesimpulan sebab-akibat.")
    if h["acwr"] is not None:
        if h["acwr"] > 1.3:
            tafsir = ("beban minggu ini naik cukup tajam dibanding "
                      "kebiasaan sebulanmu")
        elif h["acwr"] < 0.8:
            tafsir = ("beban minggu ini lebih ringan dari "
                      "kebiasaan sebulanmu")
        else:
            tafsir = ("beban minggu ini berada dalam kisaran yang "
                      "umum dianjurkan (0,8 sampai 1,3)")
        kalimat.append(
            f"Perbandingan beban latihan terkini terhadap "
            f"kebiasaan jangka panjangmu (disebut ACWR, dihitung "
            f"dengan rata-rata bergerak eksponensial resmi) "
            f"adalah {fmt_angka(h['acwr'], 2)}: {tafsir}.")
    return " ".join(kalimat)


# Ambang "utang tidur tinggi" D183-G Bagian 2b: berakar pada
# ambang defisit semalam proyek 1,5 jam (aturan NEURAL_DRAG D39,
# dipakai kartu harian & tests_pipeline) x 7 malam = 10,5 jam
# akumulasi sepekan terhadap kebutuhan.
AMBANG_UTANG_TINGGI_JAM = 7 * 1.5


def fokus_mingguan(h, kebutuhan, sinyal_waspada=False):
    """Tiga fokus minggu depan: aturan templat dari angka, diurut
    menurut besarnya masalah yang terukur minggu ini.

    D183-G Bagian 2b: kalimat pasif 'Pertahankan ritme / ulangi
    pola tidur apa adanya' DILARANG terbit bila (a) nilai tengah
    tidur jendela < 6,5 jam, ATAU (b) utang tidur tinggi
    (>= AMBANG_UTANG_TINGGI_JAM), ATAU (c) ada sinyal berstatus
    pantau/waspada pada jendela (sinyal_waspada dari snapshot:
    attentionLevel plugin / sinyal aktif). Bila terlarang dan
    kandidat korektif kurang dari 3, fokus pengganti korektif
    berbasis angka ditambahkan - tidak boleh ada dua saran yang
    saling bertentangan dalam satu daftar."""
    kandidat = []
    if h["utang_total"] > 0:
        terburuk = h["hari_tidur_terpendek"]
        label_hari = (fmt_tanggal(terburuk["_date"])
                      if terburuk else "-")
        kandidat.append((h["utang_total"], (
            f"Tidur lebih awal: kekurangan tidur minggu ini "
            f"mencapai {fmt_jam_desimal(h['utang_total'])}; "
            f"malam tersingkat adalah {label_hari}. Majukan jam "
            f"tidur 30 menit pada malam-malam kerja minggu depan.")))
    if h["acwr"] is not None and h["acwr"] > 1.3:
        kandidat.append((10.0 * (h["acwr"] - 1.3), (
            f"Rem beban latihan: ACWR {fmt_angka(h['acwr'], 2)} "
            f"sudah di atas 1,3. Turunkan total beban minggu depan "
            f"sekitar 10-20% dan sisipkan satu hari istirahat "
            f"penuh.")))
    elif h["acwr"] is not None and h["acwr"] < 0.8:
        kandidat.append((2.0, (
            f"Naikkan gerak bertahap: ACWR "
            f"{fmt_angka(h['acwr'], 2)} di bawah 0,8, artinya "
            f"beban minggu ini jauh lebih ringan dari biasanya. "
            f"Tambah satu sesi ringan-sedang, jangan langsung "
            f"melonjak.")))
    if h["tengah_langkah"] is not None and h["tengah_langkah"] < 6000:
        kandidat.append((3.0, (
            f"Tambah langkah harian: nilai tengah minggu ini "
            f"{fmt_bulat(h['tengah_langkah'])} langkah per hari. "
            f"Sisipkan jalan 10 menit sesudah makan untuk "
            f"menambah gerak tanpa sesi khusus.")))
    if h["tengah_stres"] is not None and h["tengah_stres"] >= 35:
        kandidat.append((4.0, (
            f"Kelola stres: nilai tengah stres minggu ini "
            f"{fmt_angka(h['tengah_stres'], 0)}, termasuk tinggi "
            f"untukmu. Jadwalkan jeda singkat tanpa layar di "
            f"tengah hari kerja.")))
    if h["tengah_bb"] is not None and h["tengah_bb"] < 70:
        kandidat.append((2.5, (
            f"Pulihkan baterai tubuh: Body Battery tertinggi "
            f"nilai tengahnya hanya {fmt_angka(h['tengah_bb'], 0)} "
            f"minggu ini. Kombinasi tidur lebih awal dan beban "
            f"lebih ringan biasanya paling membantu.")))
    kandidat.sort(key=lambda k: -k[0])
    fokus = [teks for _, teks in kandidat[:3]]
    tengah_tidur = h.get("tengah_tidur_jam")
    ritme_terlarang = (
        (tengah_tidur is not None and tengah_tidur < 6.5)
        or (h.get("utang_total") or 0) >= AMBANG_UTANG_TINGGI_JAM
        or bool(sinyal_waspada))
    if ritme_terlarang:
        # Fokus pengganti korektif, konsisten dengan angka; hanya
        # ditambahkan bila belum ada fokus tidur di daftar.
        ada_fokus_tidur = any("tidur" in f.lower() for f in fokus)
        pengganti = []
        if not ada_fokus_tidur and tengah_tidur is not None:
            pengganti.append(
                f"Perbaiki tidur dulu: nilai tengah tidur minggu "
                f"ini {fmt_jam_desimal(tengah_tidur)} per malam, "
                f"di bawah 6,5 jam. Majukan jam tidur 30 menit "
                f"dan jaga jam bangun tetap selama sepekan, lalu "
                f"nilai lagi minggu depan.")
        if sinyal_waspada and not any(
                "pantau" in f.lower() or "waspada" in f.lower()
                for f in fokus):
            pengganti.append(
                "Hormati sinyal pantau/waspada minggu ini: "
                "kurangi beban puncak, prioritaskan tidur dan "
                "pemulihan sampai sinyalnya mereda, dan jangan "
                "menambah target baru dulu.")
        for teks_baru in pengganti:
            if len(fokus) >= 3:
                break
            fokus.append(teks_baru)
        while len(fokus) < 3:
            fokus.append(
                "Konsisten pada perbaikan: ulangi fokus di atas "
                "selama sepekan penuh sebelum menilai hasilnya; "
                "satu perubahan kecil yang terjaga lebih baik "
                "daripada banyak perubahan sekaligus.")
    else:
        while len(fokus) < 3:
            fokus.append(
                "Pertahankan ritme: tidak ada angka minggu ini "
                "yang menyimpang jauh dari kebiasaanmu. Ulangi "
                "pola tidur dan latihan minggu ini apa adanya.")
    return fokus[:3]
