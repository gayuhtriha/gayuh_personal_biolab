# Bagian 02 dari modul chat_context - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade chat_context.py ke dalam ruang nama modul
# chat_context, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _aktivitas_gabungan(conn, snap):
    """Daftar aktivitas untuk konteks chat: tabel activities
    history.db DITAMBAH aktivitas di blok `activities` snapshot
    yang belum tersimpan di DB (dedup by ID aktivitas — ID
    selaras antara API dan DB). Ini menutup celah nyata:
    aktivitas terbaru yang baru diambil API pada build terakhir
    (mis. tenis 1 Des malam) belum masuk tabel sampai sinkron
    berikutnya, tetapi sudah tampil di snapshot. Mengembalikan
    list dict {id, tanggal, nama, type, durationSeconds,
    distanceMeters, avgHeartRate, maxHeartRate, calories,
    startLocal}."""
    out = {}
    for r in conn.execute(
            "SELECT id, substr(start_local, 1, 10) AS d, name,"
            " type, duration_seconds, distance_meters, avg_hr,"
            " max_hr, calories, start_local FROM activities"
            " WHERE COALESCE(deleted_in_garmin, 0) = 0"):
        out[r[0]] = {
            "id": r[0], "tanggal": r[1], "nama": r[2], "type": r[3],
            "durationSeconds": r[4], "distanceMeters": r[5],
            "avgHeartRate": r[6], "maxHeartRate": r[7],
            "calories": r[8], "startLocal": r[9]}
    for a in (snap or {}).get("activities") or []:
        aid = a.get("id")
        if aid is None or aid in out:
            continue
        out[aid] = {
            "id": aid,
            "tanggal": str(a.get("startLocal") or "")[:10],
            "nama": a.get("name"), "type": a.get("type"),
            "durationSeconds": a.get("durationSeconds"),
            "distanceMeters": a.get("distanceMeters"),
            "avgHeartRate": a.get("avgHeartRate"),
            "maxHeartRate": a.get("maxHeartRate"),
            "calories": a.get("calories"),
            "startLocal": a.get("startLocal")}
    return list(out.values())


def _indeks_harian(conn, cfg, maks_hari, snap=None):
    """Indeks harian diperluas dari history.db: satu baris per
    tanggal, kronologis menaik, `maks_hari` tanggal terakhir.
    Kolom sesuai HEADER_INDEKS. Olahraga diringkas per cabang
    (label kategori config, pola dailyHistoryCompact) dari
    daftar aktivitas gabungan DB + snapshot."""
    from build_snapshot import kategori_for
    rows = conn.execute(
        "SELECT date, hrv_last_night, resting_hr, sleep_seconds,"
        " sleep_score, stress_avg, steps, bb_max, respirasi_tidur"
        " FROM daily ORDER BY date").fetchall()
    rows = rows[-maks_hari:]
    per_hari = {}
    for a in _aktivitas_gabungan(conn, snap):
        _kid, label, _t = kategori_for(a["type"], cfg)
        key = (a["tanggal"], label)
        per_hari[key] = per_hari.get(key, 0.0) \
            + (a["durationSeconds"] or 0)
    olahraga = {}
    for (d, label), detik in per_hari.items():
        olahraga.setdefault(d, []).append(
            (label, int(round(detik / 60.0))))
    for d in olahraga:
        olahraga[d].sort(key=lambda x: (-x[1], x[0]))
    events = {}
    try:
        for tgl, tipe_ev in conn.execute(
                "SELECT tanggal, tipe_event FROM life_events"
                " ORDER BY tanggal, created_at, id"):
            events.setdefault(tgl, []).append(tipe_ev)
    except sqlite3.Error:
        events = {}
    lines = [HEADER_INDEKS]
    for r in rows:
        (d, hrv, rhr, tidur_detik, skor, stres, langkah, bb_maks,
         resp) = r
        tidur = ("-" if tidur_detik is None
                 else f"{tidur_detik / 3600.0:.1f}")
        olah = "; ".join(f"{label} {mnt}m"
                         for label, mnt in olahraga.get(d, [])) or "-"
        ev = ",".join(events.get(d, [])) or "-"
        lines.append("|".join([
            d, _fmt(hrv), _fmt(rhr), tidur, _fmt(skor),
            _fmt(stres), _fmt(langkah), _fmt(bb_maks), _fmt(resp),
            olah, ev]))
    return "\n".join(lines)


def _aktivitas_ringkas(conn, snap=None, maks=31):
    """Ringkasan aktivitas khusus chat (terbaru dulu) dari
    daftar gabungan DB + snapshot: tanpa seri rute/detak —
    hanya yang dipakai jawaban."""
    acts = _aktivitas_gabungan(conn, snap)
    acts.sort(key=lambda a: str(a.get("startLocal") or ""),
              reverse=True)
    lines = [HEADER_AKTIVITAS]
    for a in acts[:maks]:
        detik = a["durationSeconds"]
        meter = a["distanceMeters"]
        menit = "-" if detik is None else str(int(round(detik / 60.0)))
        km = "-" if meter is None else f"{meter / 1000.0:.2f}" \
            .replace(".", ",")
        nama_bersih = str(a["nama"] or "-").replace("|", " ")[:40]
        lines.append("|".join([
            a["tanggal"], nama_bersih, str(a["type"] or "-"),
            menit, km, _fmt(a["avgHeartRate"]),
            _fmt(a["maxHeartRate"]), _fmt(a["calories"])]))
    return "\n".join(lines)


def _median_kompak(vals):
    v = sorted(x for x in vals if x is not None)
    if not v:
        return None
    n = len(v)
    if n % 2:
        return float(v[n // 2])
    return (v[n // 2 - 1] + v[n // 2]) / 2.0


def _analisis_olahraga_ringkas(snap):
    """Ringkasan fakta Analisis Pasca-Olahraga untuk chat
    (usulan 082, D95-G) dari blok analisisPascaOlahraga snapshot
    run yang sama — HANYA fakta terhitung blok itu, diringkas:
    baris padat untuk MAKS_ANALISIS_TERBARU aktivitas terbaru +
    satu baris per jenis olahraga untuk seluruh riwayat. Label
    intensitas adalah perbandingan dengan kebiasaan user
    sendiri (nilai tengah beban aktivitas sejenis sebelumnya).
    Blok analisis belum ada -> None (konteks tetap sah)."""
    blok = (snap or {}).get("analisisPascaOlahraga") or {}
    entri = [e for e in (blok.get("perAktivitas") or {}).values()
             if isinstance(e, dict) and e.get("tanggal")]
    if not entri:
        return None
    entri.sort(key=lambda e: str(e.get("tanggal")), reverse=True)
    baris = [HEADER_ANALISIS]
    for e in entri[:MAKS_ANALISIS_TERBARU]:
        f = e.get("fakta") or {}
        ringk = f.get("ringkasan") or {}
        inten = f.get("intensitas") or {}
        banding = f.get("perbandinganSejenis") or {}
        malam = f.get("malamBerikut") or {}
        zona = f.get("zonaDetak") or {}
        label = str(inten.get("labelSejenis") or "-").replace(
            "|", " ")
        baris.append("|".join([
            str(e.get("tanggal")), str(e.get("jenis") or "-"),
            _fmt(ringk.get("beban")), label,
            _fmt(inten.get("nilaiTengahSejenis")),
            _fmt(banding.get("jumlahSebelumnya")),
            _fmt(malam.get("tidurJam")), _fmt(malam.get("hrv")),
            str(zona.get("zonaDominan") or "-")]))
    per_jenis = {}
    for e in entri:
        kunci = e.get("kategoriLabel") or e.get("jenis") or "-"
        f = e.get("fakta") or {}
        ringk = f.get("ringkasan") or {}
        slot = per_jenis.setdefault(kunci, {"beban": [],
                                            "durasi": []})
        slot["beban"].append(ringk.get("beban"))
        slot["durasi"].append(ringk.get("durasiMenit"))
    baris_jenis = [HEADER_ANALISIS_JENIS]
    for kunci in sorted(per_jenis):
        slot = per_jenis[kunci]
        baris_jenis.append("|".join([
            str(kunci), str(len(slot["beban"])),
            _fmt(_median_kompak(slot["beban"])),
            _fmt(_median_kompak(slot["durasi"]))]))
    return {
        "aturan": ("Fakta terhitung kode dari Analisis "
                   "Pasca-Olahraga. Untuk pertanyaan berat-"
                   "ringannya satu olahraga, kutip hanya angka "
                   "dari tabel ini dan sebut bebannya dengan "
                   "frasa 'beban aktivitas'. Label adalah "
                   "perbandingan dengan kebiasaan user sendiri."),
        "terbaru": "\n".join(baris),
        "ringkasanJenis": "\n".join(baris_jenis),
    }


# ---------------------------------------------------------------
# Peta sitasi: metadata paper PERSIS dari dokumen pustaka
# terverifikasi (judul & penulis utama & tahun sesuai
# docs/research/PAPER_RESEARCH_2026.md). Paper pendukung/
# bersyarat/hanya-batas disebut nomornya di peta topik; rincian
# lengkapnya ada di dokumen pustaka. Lima item Tidak
# Terverifikasi TIDAK dimuat — dilarang disitasi (aturan pustaka).
# ---------------------------------------------------------------
PAPER = {
    "P01": {"penulis": "Dial dkk.", "tahun": 2025,
            "judul": "Validation of nocturnal resting heart rate "
                     "and heart rate variability in consumer "
                     "wearables"},
    "P02": {"penulis": "Brozat dkk.", "tahun": 2025,
            "judul": "Systematic Review on HRV Reference Values"},
    "P03": {"penulis": "Düking dkk.", "tahun": 2021,
            "judul": "Monitoring and adapting endurance training "
                     "on the basis of heart rate variability "
                     "monitored by wearable technologies: A "
                     "systematic review with meta-analysis"},
    "P04": {"penulis": "Windred dkk.", "tahun": 2024,
            "judul": "Sleep regularity is a stronger predictor of "
                     "mortality risk than sleep duration: A "
                     "prospective cohort study"},
    "P05": {"penulis": "Banks dkk.", "tahun": 2024,
            "judul": "Long-term influence of sleep/wake history "
                     "on the dynamic neurobehavioural response to "
                     "sustained sleep restriction"},
    "P06": {"penulis": "Soltani dkk.", "tahun": 2026,
            "judul": "Associations between sleep regularity "
                     "indexed from wearable device data and mental "
                     "health symptoms in the TemPredict "
                     "longitudinal cohort study"},
    "P07": {"penulis": "Qin dkk.", "tahun": 2025,
            "judul": "Acute to chronic workload ratio (ACWR) for "
                     "predicting sports injury risk: a systematic "
                     "review and meta-analysis"},
    "P09": {"penulis": "Ding dkk.", "tahun": 2026,
            "judul": "Acute:chronic workload ratio and load "
                     "management for team sports: a multilevel "
                     "meta-analysis"},
    "P11": {"penulis": "Mishra dkk.", "tahun": 2020,
            "judul": "Pre-symptomatic detection of COVID-19 from "
                     "smartwatch data"},
    "P12": {"penulis": "Doherty dkk.", "tahun": 2025,
            "judul": "Readiness, recovery, and strain: an "
                     "evaluation of composite health scores in "
                     "consumer wearables"},
    "P13": {"penulis": "Siepe dkk.", "tahun": 2025,
            "judul": "Associations between ecological momentary "
                     "assessment and passive sensor data in a large "
                     "student sample"},
    "P15": {"penulis": "Bloomfield dkk.", "tahun": 2024,
            "judul": "Predicting stress in first-year college "
                     "students using sleep data from wearable "
                     "devices"},
    "P16": {"penulis": "Figueiredo dkk.", "tahun": 2025,
            "judul": "The Influence of Running Cadence on "
                     "Biomechanics and Injury Prevention: A "
                     "Systematic Review"},
    "P17": {"penulis": "Berzosa dkk.", "tahun": 2024,
            "judul": "Assessing Trail Running Biomechanics: A "
                     "Comparative Analysis of the Reliability of "
                     "StrydTM and GARMINRP Wearable Devices"},
    "P18": {"penulis": "Cabrera-Linares dkk.", "tahun": 2025,
            "judul": "Validation of Garmin HRM-Pro for Assessment "
                     "of Spatiotemporal Parameters During Treadmill "
                     "Running: Agreement with Three Motion Analysis "
                     "Systems"},
    "P19": {"penulis": "Tendero-Ortiz dkk.", "tahun": 2024,
            "judul": "Tournament recovery profiles and physical "
                     "demands in a collegiate women's tennis team"},
    "P23": {"penulis": "Cacheda dkk.", "tahun": 2026,
            "judul": "Early detection of infectious diseases "
                     "using wearable sensor data through "
                     "personalized baseline deviation modelling"},
}

# Peta topik -> paper (audit AI-04 Bagian 3.1). "pendukung" dan
# "bersyarat"/"hanyaBatas" disebut nomor pustakanya; sitasi
# lengkap (penulis, tahun, judul) hanya dari PAPER di atas.
PETA_TOPIK = [
    {"topik": "HRV dan kesiapan",
     "utama": ["P01", "P02", "P03"], "pendukung": ["P12", "P22"],
     "batas": "Tidak ada patokan HRV yang berlaku untuk semua "
              "orang; bandingkan hanya dengan kebiasaan sendiri. "
              "Skor Training Readiness tetap tidak tersedia."},
    {"topik": "Tidur dan keteraturan",
     "utama": ["P04", "P05", "P06"], "pendukung": ["P15"],
     "batas": "Yang ditampilkan proyek adalah perkiraan "
              "keteraturan, bukan ukuran persis paper; jangan "
              "menyimpulkan kesehatan mental dari keteraturan "
              "tidur."},
    {"topik": "Beban latihan",
     "utama": ["P07", "P09"], "pendukung": ["P03"],
     "bersyarat": ["P08 (butuh data rasa usaha/RPE yang belum "
                   "dikumpulkan)"],
     "batas": "Rentang beban di paper adalah kaitan umum di "
              "literatur, bukan batas aman pribadi."},
    {"topik": "Napas dan tanda sakit",
     "utama": ["P11", "P23"], "pendukung": ["P22"],
     "bersyarat": ["P10 (butuh catatan kejadian sakit yang "
                   "belum dikumpulkan)"],
     "batas": "Penanda hanya boleh disebut perkiraan yang "
              "bergeser dari kebiasaan, tidak pernah label "
              "penyakit."},
    {"topik": "Body Battery",
     "utama": ["P12", "P13"], "pendukung": [],
     "batas": "Skor gabungan Garmin; rumusnya tidak diterbitkan "
              "dan belum tervalidasi sebagai skor; bukan pengukur "
              "rasa lelah yang dirasakan."},
    {"topik": "Stres",
     "utama": ["P13", "P15"], "pendukung": [],
     "hanyaBatas": ["P14 (metode persisnya tidak bisa dipakai "
                    "dengan jujur; hanya disebut sebagai batas)"],
     "batas": "Skor stres Garmin bukan ukuran stres psikologis "
              "yang dirasakan."},
    {"topik": "Lari",
     "utama": ["P16", "P17", "P18"], "pendukung": ["P03", "P07"],
     "batas": "Perbandingan hanya sah antar sesi dengan alat "
              "yang sama dan terhadap kebiasaan sendiri."},
    {"topik": "Tenis",
     "utama": ["P19"], "pendukung": [],
     "bersyarat": ["P20 (butuh data baru)"],
     "hanyaBatas": ["P21 (hanya sebagai batas: tidak ada klaim "
                    "teknik servis dari data jam)"],
     "batas": "Dari P19 hanya bagian detak jantung dan HRV yang "
              "dapat dipakai proyek."},
]

ATURAN_PAKAI = (
    "Berkas ini satu-satunya bahan konteks chat. Semua angka "
    "hanya dari berkas ini atau dari hasil jembatan Lapisan 3; "
    "dilarang mengarang angka. Pola antarhari hanya boleh "
    "dikutip dari blok penghubungKejadian atau tabel "
    "polaWawasanRingkas, masing-masing dengan kata wajibnya. "
    "Pengetahuan umum dari luar hanya boleh disitasi dari "
    "petaSitasi; topik di luar peta wajib berlabel 'di luar "
    "pustaka proyek' tanpa sitasi karangan. Nilai lab/MCU yang "
    "tidak tercatat dinyatakan 'belum tercatat'.")


def _ringkas_hari_ini(snap):
    ag = snap.get("atAGlance") or {}
    ss = ag.get("sleepScore") or {}
    dur = ss.get("durationSeconds")
    return {
        "tanggal": ag.get("date"),
        "detakIstirahat": (ag.get("heartRate") or {}).get("resting"),
        "detakIstirahatRata7Hari": (ag.get("heartRate") or {})
        .get("avg7dResting"),
        "langkah": (ag.get("steps") or {}).get("total"),
        "targetLangkah": (ag.get("steps") or {}).get("goal"),
        "stresRata": (ag.get("stress") or {}).get("avg"),
        "stresMaks": (ag.get("stress") or {}).get("max"),
        "bodyBatteryTerakhir": (ag.get("bodyBattery") or {})
        .get("current"),
        "bodyBatteryTertinggi": (ag.get("bodyBattery") or {})
        .get("highest"),
        "bodyBatteryTerendah": (ag.get("bodyBattery") or {})
        .get("lowest"),
        "bodyBatteryTerisi": (ag.get("bodyBattery") or {})
        .get("charged"),
        "bodyBatteryTerkuras": (ag.get("bodyBattery") or {})
        .get("drained"),
        "skorTidur": ss.get("score"),
        "tidurJam": (round(dur / 3600.0, 2)
                     if dur is not None else None),
        "hrvSemalam": (ag.get("hrvStatus") or {}).get("lastNightAvg"),
        "hrvRataMingguan": (ag.get("hrvStatus") or {})
        .get("weeklyAvg"),
        "menitIntensitasMinggu": (ag.get("intensityMinutes") or {})
        .get("weekTotal"),
        "kaloriTotal": (ag.get("calories") or {}).get("total"),
    }


def _ringkas_patokan(snap):
    peta_nama = {"hrv": "hrv", "rhr": "detakIstirahat",
                 "tidur": "tidur", "stres": "stres",
                 "respirasi": "respirasi"}
    out = {}
    for nama, m in ((snap.get("baselines") or {}).get("metrik")
                    or {}).items():
        if not isinstance(m, dict):
            continue
        out[peta_nama.get(nama, nama)] = {
            "nilaiTengah": m.get("baseline"),
            "rentangNormal": m.get("rentangNormal"),
            "jumlahHari": m.get("n"),
            "nilaiTerakhir": m.get("nilai"),
            "satuan": m.get("satuan"),
        }
    return out


def _panel_ringkas(panel):
    """Salinan ringkas panel F05 untuk konteks chat (SI-24,
    D140-G): hanya nilai tengah kanonis + n per metrik; blok
    stres membawa nilai tengah kedua jendela + selisihnya."""
    out = {}
    for k, v in panel.items():
        if k == "catatan":
            continue
        if isinstance(v, dict) and "nilaiTengah" in v:
            out[k] = {"nilaiTengah": v.get("nilaiTengah"),
                      "n": v.get("n")}
        elif k == "stres" and isinstance(v, dict):
            out[k] = {
                "nilaiTengah7Hari": v.get("nilaiTengah7Hari"),
                "nilaiTengah7HariSebelumnya":
                    v.get("nilaiTengah7HariSebelumnya"),
                "selisihNilaiTengah": v.get("selisihNilaiTengah"),
                "n": v.get("n"), "nSebelumnya": v.get("nSebelumnya")}
        else:
            out[k] = v
    return out
