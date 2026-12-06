# Bagian 02 dari modul cek_angka - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade cek_angka.py ke dalam ruang nama modul
# cek_angka, persis seperti sebelum penguraian. Jangan diimpor langsung.
KONSEP_SITASI = {
    "tidur": r"tidur|sleep",
    "hrv": r"\bhrv\b|heart rate variability|variabilitas detak",
    "detak_istirahat": (r"resting heart rate|detak jantung "
                        r"istirahat|detak istirahat"),
    "stres": r"stres|stress",
    "mortalitas": r"mortalit|kematian|mortality",
    "keteraturan": r"regularit|keteraturan|jadwal tidur",
    "latihan": r"latihan|training|exercise|olahraga",
    "kesiapan": r"readiness|kesiapan",
    "baterai_tubuh": r"body battery|baterai tubuh",
    "napas": r"respir|napas|pernapasan|breathing",
    "oksigen": r"spo2|oksigen|oxygen|saturasi",
    "aktivitas": (r"aktivitas fisik|physical activity|langkah|"
                  r"\bsteps\b|aktivitas esok|aktivitas harian"),
    "agen_ai": (r"\bagen\b|agent|llm|model bahasa|kecerdasan "
                r"buatan|chatbot"),
    "kelengkapan_data": (r"ketersediaan data|data hilang|"
                         r"missing data|kelengkapan|imputasi|"
                         r"incomplete"),
    "anomali": r"anomal|pencilan|outlier|deviasi",
    "konformal": r"konformal|conformal",
    "ukuran_sampel": (r"ukuran sampel|sample size|sampel "
                      r"efektif|effective sample"),
    "sitasi_bukti": (r"sitasi|citation|dukungan bukti|evidence "
                     r"support|halusinasi|hallucination|"
                     r"pemeriksa fakta|fact-check"),
    "ekstraksi": (r"ekstraksi|extraction|teks bebas|free-text|"
                  r"jurnal teks|catatan teks"),
    "peramalan": r"peramalan|forecast|prediksi masa|predict",
    "kembaran_digital": r"kembaran digital|digital twin",
    "skor_komposit": r"skor komposit|composite score",
    "kausal": r"kausal|causal",
    "glukosa": r"glukosa|glucose|diabetes",
    "model_fondasi": (r"model fondasi|foundation model|"
                      r"embedding|sensorlm|moment"),
    "profil_bentuk": (r"matrix profile|profil matriks|profil "
                      r"bentuk|subsekuens|subsequence"),
    "model_kaca": (r"model kaca|explainable|aditif|additive|"
                   r"interpret|ebm"),
    "deteksi": r"deteksi|detection|diagnos",
    "konteks_hidup": (r"konteks hidup|label konteks|life "
                      r"event|peristiwa hidup|konteks"),
    "deret_waktu": (r"autokorelasi|korelasi-diri|autocorrelat|"
                    r"deret waktu|time series"),
    "uji_berganda": (r"uji berganda|multiple testing|\bfdr\b|"
                     r"positif palsu|false discovery"),
    "refleksi": (r"refleksi|reflection|konsensus|consensus|"
                 r"multi-trajektori|peringkat"),
}
_KONSEP_SITASI_RE = {nama: re.compile(pola, re.IGNORECASE)
                     for nama, pola in KONSEP_SITASI.items()}
_cache_registri_sitasi = None


def _konsep_sitasi(teks):
    """Himpunan konsep khas yang terbaca leksikon dari teks."""
    teks = str(teks or "")
    return {nama for nama, rx in _KONSEP_SITASI_RE.items()
            if rx.search(teks)}


def bangun_registri_sitasi():
    """Registri sitasi terverifikasi dari dokumen lokal proyek:
    {id: {"judul": str, "teks": str, "konsep": [str]}} untuk
    paper P01–P23 (di luar daftar Tidak Terverifikasi) + sumber
    [W..] dan [A..]. Di-cache; berkas yang hilang dilewati
    (registri menyusut = sitasi terkait ditahan, gagal-tertutup).
    """
    global _cache_registri_sitasi
    if _cache_registri_sitasi is not None:
        return _cache_registri_sitasi
    registri = {}
    dasar = os.path.join(os.path.dirname(
        os.path.abspath(__file__)), "docs", "research")

    def _baca(nama):
        try:
            with open(os.path.join(dasar, nama),
                      encoding="utf-8") as f:
                return f.read()
        except OSError:
            return ""

    dok_paper = _baca("PAPER_RESEARCH_2026.md")
    potong = dok_paper.find("## Daftar Tidak Terverifikasi")
    if potong >= 0:
        dok_paper = dok_paper[:potong]
    kepala = list(re.finditer(
        r"^### (P\d{2})\s*[—–-]\s*(.+)$", dok_paper, re.M))
    for i, m in enumerate(kepala):
        akhir = (kepala[i + 1].start() if i + 1 < len(kepala)
                 else len(dok_paper))
        badan = dok_paper[m.end():akhir]
        j = badan.find("Temuan inti")
        segmen = badan[j:j + 900] if j >= 0 else badan[:900]
        teks = (m.group(2).strip() + " " + segmen).strip()
        registri[m.group(1)] = {
            "judul": m.group(2).strip(), "teks": teks,
            "konsep": sorted(_konsep_sitasi(teks))}
    for nama_dok, awalan in (
            ("RISET_PENINGKATAN_WAWASAN_2026-12-03.md", "W"),
            ("RISET_TEKNOLOGI_AI_UNTUK_WAWASAN_2026-12-03.md",
             "A")):
        dok = _baca(nama_dok)
        for m in re.finditer(
                r"^- \*\*\[(" + awalan + r"\d{1,2})\]\*\*\s*(.+)$",
                dok, re.M):
            teks = m.group(2).strip()
            jm = re.search(r"\*([^*]{8,160})\*", teks)
            judul = (jm.group(1).strip() if jm
                     else teks[:120])
            registri[m.group(1)] = {
                "judul": judul, "teks": teks,
                "konsep": sorted(_konsep_sitasi(teks))}
    _cache_registri_sitasi = registri
    return registri


def _periksa_sitasi_kalimat(kalimat):
    """Nilai sitasi literatur dalam satu kalimat. Mengembalikan
    (daftar_entri_vonis_sitasi, blokir_kalimat). Aturan SI-49:
    sitasi kurung siku wajib ADA di registri dan klaimnya
    DIDUKUNG (irisan konsep ≥ 1); klaim berpenanda literatur
    tanpa sitasi juga ditahan. Tanpa sitasi & tanpa penanda =
    tidak dinilai."""
    entri_list = []
    blokir = False
    registri = bangun_registri_sitasi()
    sitasis = POLA_SITASI_KURUNG.findall(kalimat)
    konsep_klaim = _konsep_sitasi(
        POLA_SITASI_KURUNG.sub(" ", kalimat))

    def _entri(kunci):
        return {"token": None, "nilai": None,
                "metrik": "sitasi", "tanggal": None,
                "vonis": None, "acuan": None, "asalBlok": None,
                "tindakan": None, "catatan": "",
                "jenisKlaim": "sitasi", "kunci": kunci,
                "klausa": kalimat.strip()[:160]}

    for sid in sitasis:
        entri = _entri(f"sitasi:{sid}")
        sumber = registri.get(sid)
        if sumber is None:
            entri["vonis"] = "karangan"
            entri["tindakan"] = "diblokir"
            entri["catatan"] = (
                f"sitasi [{sid}] tidak ada di pustaka "
                "terverifikasi proyek; kalimat ditahan "
                "gagal-tertutup")
            blokir = True
        else:
            irisan = sorted(konsep_klaim
                            & set(sumber["konsep"]))
            entri["acuan"] = sumber["judul"][:120]
            entri["asalBlok"] = "pustaka proyek"
            negasi = _negasi_sitasi(
                POLA_SITASI_KURUNG.sub(" ", kalimat))
            if irisan and negasi:
                # WP-2 v4: irisan konsep tidak dapat menilai
                # arah kesimpulan — klaim bersitasi bernegasi
                # ditahan gagal-tertutup sebagai berpotensi
                # berlawanan kesimpulan sumbernya.
                entri["vonis"] = "berlawanan (negasi)"
                entri["tindakan"] = "diblokir"
                entri["catatan"] = (
                    f"sitasi [{sid}] mendukung konsepnya, "
                    f"tetapi klaim memuat kata negasi "
                    f"({', '.join(negasi)}) yang dapat membalik "
                    "kesimpulan sumber; kalimat ditahan "
                    "gagal-tertutup (cek-angka v4)")
                blokir = True
            elif irisan:
                entri["vonis"] = "cocok"
                entri["tindakan"] = "tampil"
                entri["catatan"] = (
                    f"sitasi [{sid}] ada di pustaka dan "
                    f"mendukung klaim (konsep bersama: "
                    f"{', '.join(irisan)})")
            else:
                entri["vonis"] = "tidak didukung"
                entri["tindakan"] = "diblokir"
                entri["catatan"] = (
                    f"sitasi [{sid}] ada di pustaka tetapi "
                    "konsep klaim tidak beririsan dengan isi "
                    "sumbernya; kalimat ditahan gagal-tertutup")
                blokir = True
        entri_list.append(entri)
    if not sitasis:
        rendah = kalimat.lower()
        penanda = [p for p in PENANDA_KLAIM_LITERATUR
                   if p in rendah]
        if penanda:
            entri = _entri("sitasi:tanpa")
            entri["vonis"] = "tanpa sitasi"
            entri["tindakan"] = "diblokir"
            entri["catatan"] = (
                f"klaim literatur (penanda: {penanda[0]}) "
                "tanpa sitasi kurung siku ke pustaka proyek; "
                "kalimat ditahan gagal-tertutup")
            blokir = True
            entri_list.append(entri)
    return entri_list, blokir


POLA_PISAH_KLAUSA = re.compile(r",(?!\d)|;|\s+dan\s+")
POLA_PISAH_KALIMAT = re.compile(r"(?<=[.!?])\s+")


# ---------------------------------------------------------------- util
def _parse_angka_id(token):
    """'11.202' -> 11202.0 ; '4,45' -> 4.45 ; '-0,34' / '−0,34'
    (minus ASCII / U+2212) -> -0.34 (WP-2 v4)."""
    t = str(token).strip()
    negatif = t[:1] in ("-", "\u2212")
    if t[:1] in ("-", "\u2212", "+"):
        t = t[1:]
    nilai = float(t.replace(".", "").replace(",", "."))
    return -nilai if negatif else nilai


def _desimal_ditampilkan(token):
    t = str(token).lstrip("-\u2212+")
    return len(t.split(",")[1]) if "," in t else 0


def _fmt_id(v, desimal=0):
    """Format angka Indonesia: ribuan titik, desimal koma."""
    s = f"{v:,.{desimal}f}"
    return s.replace(",", "\0").replace(".", ",").replace("\0", ".")


def _iso_dari(m):
    return "%04d-%02d-%02d" % (
        int(m.group(3)), BULAN_ID[m.group(2).lower()],
        int(m.group(1)))


def _tanggal_dari_asof(asof):
    try:
        return date.fromisoformat(str(asof)[:10])
    except Exception:
        return None


# ---------------------------------------------------------------- indeks
_PETA_REKOR = {
    "Tidur terpendek": "tidur_jam", "Tidur terpanjang": "tidur_jam",
    "Skor tidur terendah": "skor_tidur",
    "Skor tidur tertinggi": "skor_tidur",
    "HRV malam terendah": "hrv", "HRV malam tertinggi": "hrv",
    "Langkah terbanyak sehari": "langkah",
    "Langkah tersedikit sehari": "langkah",
    "Detak jantung istirahat terendah": "rhr",
    "Detak jantung istirahat tertinggi": "rhr",
    "Body Battery maks terendah": "bb_maks",
    "Body Battery maks tertinggi": "bb_maks",
    "Stres rata-rata tertinggi": "stres",
}
_PETA_BULANAN = {
    "hrvMedian": "hrv", "rhrMedian": "rhr",
    "sleepMedian": "tidur_jam", "sleepScoreMedian": "skor_tidur",
    "stressMedian": "stres", "stepsMedian": "langkah",
    "respirasiTidurMedian": "respirasi_tidur",
}
_PETA_BASELINE = {"hrv": "hrv", "rhr": "rhr", "tidur": "tidur_jam",
                  "stres": "stres", "respirasi": "respirasi_tidur"}


def bangun_indeks(snap):
    """Indeks bukti dari daftar putih blok snapshot:
    {(metrik, tanggal_iso|'bulan:YYYY-MM'|'kebiasaan'):
     (nilai, asal_blok)}. Sumber: days, atAGlance,
    dailyHistoryCompact, layers.allTimeRecords,
    monthlyAggregates, baselines, fiturGelombang1 (hutang),
    physicalStrainNeuralRecovery (ACWR), polaWawasan (SI-24:
    kekuatan_pola/pasangan_pola berkunci 'pola:<ID>'). Konversi
    turunan yang diizinkan (dinyatakan): detik tidur -> jam,
    meter -> km."""
    idx = {}

    def pasang(metrik, kunci, nilai, blok):
        if nilai is None or (metrik, kunci) in idx:
            return
        try:
            idx[(metrik, kunci)] = (float(nilai), blok)
        except (TypeError, ValueError):
            pass

    for d in snap.get("days") or []:
        tgl = d.get("date")
        if not tgl:
            continue
        pasang("hrv", tgl, d.get("hrvLastNightAvg"), "days")
        pasang("rhr", tgl, d.get("restingHeartRate"), "days")
        pasang("langkah", tgl, d.get("steps"), "days")
        pasang("stres", tgl, d.get("stressAvg"), "days")
        pasang("skor_tidur", tgl, d.get("sleepScore"), "days")
        pasang("bb_terakhir", tgl, d.get("bodyBatteryLatest"), "days")
        pasang("bb_maks", tgl, d.get("bodyBatteryMax"), "days")
        pasang("bb_terisi", tgl, d.get("bodyBatteryCharged"), "days")
        pasang("respirasi_tidur", tgl, d.get("respirasiTidur"), "days")
        if d.get("sleepSeconds") is not None:
            pasang("tidur_jam", tgl, d["sleepSeconds"] / 3600.0, "days")
        if d.get("distanceMeters") is not None:
            pasang("jarak_km", tgl, d["distanceMeters"] / 1000.0,
                   "days")
        pasang("kalori", tgl, d.get("caloriesTotal"), "days")

    ag = snap.get("atAGlance") or {}
    tgl_ag = ag.get("date")
    if tgl_ag:
        pasang("rhr", tgl_ag, (ag.get("heartRate") or {}).get("resting"),
               "atAGlance")
        bb = ag.get("bodyBattery") or {}
        pasang("bb_terakhir", tgl_ag, bb.get("current"), "atAGlance")
        pasang("bb_maks", tgl_ag, bb.get("highest"), "atAGlance")
        pasang("langkah", tgl_ag, (ag.get("steps") or {}).get("total"),
               "atAGlance")
        pasang("stres", tgl_ag, (ag.get("stress") or {}).get("avg"),
               "atAGlance")
        ss = ag.get("sleepScore") or {}
        pasang("skor_tidur", tgl_ag, ss.get("score"), "atAGlance")
        if ss.get("durationSeconds") is not None:
            pasang("tidur_jam", tgl_ag,
                   ss["durationSeconds"] / 3600.0, "atAGlance")
        pasang("hrv", tgl_ag,
               (ag.get("hrvStatus") or {}).get("lastNightAvg"),
               "atAGlance")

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
            try:
                pasang(metrik, tgl, float(mentah.replace(",", ".")),
                       "dailyHistoryCompact")
            except ValueError:
                continue

    for r in (snap.get("layers") or {}).get("allTimeRecords") or []:
        metrik = _PETA_REKOR.get(r.get("label"))
        if metrik and r.get("date") and r.get("value") is not None:
            pasang(metrik, r["date"], r["value"],
                   "layers.allTimeRecords")

    for m in snap.get("monthlyAggregates") or []:
        bulan = m.get("month")
        if not bulan:
            continue
        for field, metrik in _PETA_BULANAN.items():
            pasang(metrik, f"bulan:{bulan}", m.get(field),
                   "monthlyAggregates")

    for nama, m in ((snap.get("baselines") or {}).get("metrik")
                    or {}).items():
        metrik = _PETA_BASELINE.get(nama)
        if metrik and isinstance(m, dict):
            pasang(metrik, "kebiasaan", m.get("baseline"),
                   "baselines")

    f03 = ((snap.get("fiturGelombang1") or {})
           .get("f03HutangTidurPeluruhan") or {})
    if f03.get("tanggal"):
        pasang("hutang_tidur", f03["tanggal"], f03.get("hutangJam"),
               "fiturGelombang1")
    strain = snap.get("physicalStrainNeuralRecovery") or {}
    if strain.get("target"):
        pasang("acwr", strain["target"], strain.get("acwr"),
               "physicalStrainNeuralRecovery")
    # SI-24 (D140-G): pola keluarga W yang terbit (blok
    # polaWawasan) — kekuatan korelasi + jumlah pasangan per id
    # pola, kunci "pola:<ID>". Kekuatan disimpan sebagai BESARAN
    # (|rho|): tokenizer pemeriksa tidak membaca tanda minus,
    # jadi yang diverifikasi adalah besar korelasinya; arah
    # (positif/negatif) dinyatakan label pola dan tidak dinilai
    # pemeriksa (batas jujur, dicatat di docstring modul).
    for p in (snap.get("polaWawasan") or {}).get("pola") or []:
        pid = p.get("id")
        if not pid:
            continue
        if p.get("kekuatan") is not None:
            pasang("kekuatan_pola", f"pola:{pid}",
                   abs(p["kekuatan"]), "polaWawasan")
            # SI-34 (D150-G): kekuatan BERTANDA untuk penilaian
            # arah hubungan (metrik terpisah; entri besaran di
            # atas tidak berubah).
            pasang("kekuatan_pola_tanda", f"pola:{pid}",
                   p["kekuatan"], "polaWawasan")
        pasang("pasangan_pola", f"pola:{pid}",
               p.get("jumlahPasangan"), "polaWawasan")
    # WP-2 v4: pola keluarga P yang terbit (blok
    # penghubungKejadian snapshot) — kekuatan bertanda +
    # pasangan + arah resmi dari kalimat terhitung pola.
    for p in (snap.get("penghubungKejadian") or {}).get("pola") or []:
        pid = p.get("id")
        if not pid:
            continue
        if p.get("kekuatan") is not None:
            pasang("kekuatan_pola", f"pola:{pid}",
                   abs(p["kekuatan"]), "penghubungKejadian")
            pasang("kekuatan_pola_tanda", f"pola:{pid}",
                   p["kekuatan"], "penghubungKejadian")
        pasang("pasangan_pola", f"pola:{pid}",
               p.get("jumlahPasangan"), "penghubungKejadian")
        arah = _arah_p_dari_kalimat(p.get("kalimat") or "")
        if arah is not None:
            pasang("arah_pola_p_kode", f"pola:{pid}",
                   arah[0], "penghubungKejadian")
            pasang("arah_pola_p_tanda", f"pola:{pid}",
                   arah[1], "penghubungKejadian")
    # WP-9 (D179-G): angka blok plugin FP-01..FP-07 sebagai
    # sumber terverifikasi (registri cek-angka v4). Blok absen
    # atau berstatus kalibrasi_data tidak mendaftarkan angka
    # apa pun — klaim angka plugin tanpa blok terbit tetap
    # tak tertelusur. FP-04 (matriks simulator) tidak
    # didaftarkan per sel: frasa "skor kesiapan" tetap
    # tidak_tersedia menurut leksikon (batas atas simulasi
    # bukan skor kesiapan terukur); FP-05/FP-07 angka
    # utamanya adalah hitungan & nilai lab — nilai lab MCU
    # dinilai lewat jalur lab: (healthRecords) yang sudah ada.
    tgl_snap = snap.get("generatedForDate")
    fp01 = snap.get("keteraturanSirkadian") or {}
    if fp01.get("status") == "aktif" and tgl_snap:
        d1 = fp01.get("data") or {}
        pasang("sri", tgl_snap, d1.get("sri14Hari"),
               "keteraturanSirkadian")
        pasang("sri", "kebiasaan", d1.get("sri28Hari"),
               "keteraturanSirkadian")
    fp02 = snap.get("kecerdasanIntermiten") or {}
    if fp02.get("status") == "aktif":
        d2 = fp02.get("data") or {}
        st2 = d2.get("sesiTerakhir") or {}
        tgl_sesi = str(st2.get("mulaiLokal") or "")[:10] \
            or tgl_snap
        if tgl_sesi:
            pasang("lag_pendinginan", tgl_sesi,
                   st2.get("lagPendinginanJam"),
                   "kecerdasanIntermiten")
            pasang("hrr", tgl_sesi, st2.get("hrr"),
                   "kecerdasanIntermiten")
    fp03 = snap.get("efisiensiTermalAqi") or {}
    if fp03.get("status") == "aktif":
        d3 = fp03.get("data") or {}
        st3 = d3.get("sesiTerakhir") or {}
        tgl3 = st3.get("tanggal") or tgl_snap
        if tgl3:
            pasang("indeks_panas", tgl3, st3.get("heatIndexC"),
                   "efisiensiTermalAqi")
            cuaca3 = st3.get("cuaca") or {}
            pasang("pm25", tgl3,
                   cuaca3.get("pm25", st3.get("pm25")),
                   "efisiensiTermalAqi")
    fp06 = snap.get("detektorOverreaching") or {}
    if fp06.get("data"):
        d6 = fp06.get("data") or {}
        acwr6 = ((d6.get("syarat") or {})
                 .get("bebanAkutTinggi") or {}).get("acwrEwma")
        if d6.get("tanggalTarget"):
            pasang("acwr", d6["tanggalTarget"], acwr6,
                   "detektorOverreaching")
    return idx
