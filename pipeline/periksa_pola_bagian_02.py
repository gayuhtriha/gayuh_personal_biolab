# Bagian 02 dari modul periksa_pola - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade periksa_pola.py ke dalam ruang nama modul
# periksa_pola, persis seperti sebelum penguraian. Jangan diimpor langsung.


def terapkan_penegakan(hasil, gerbang, terbit_sebelumnya,
                       stabilitas=None, peta_q=None):
    """Keputusan penegakan keras (D109-G) per pola.

    hasil: keluaran penghubung_kejadian.hitung_semua (status
    lama dari ambang proyek). gerbang: keluaran
    gerbang_dari_pasangan atas keluarga yang sama.
    terbit_sebelumnya: himpunan id yang terbit di snapshot
    sebelumnya. stabilitas: state registri evaluasi pola
    (D173-G) atau None (aturan stabilitas tidak diterapkan —
    jalur uji murni). peta_q: {id: nilai-q (pFdr)} untuk jalur
    cepat stabilitas. Mengembalikan {id: {statusAkhir,
    alasanPenegakan, catatanPenegakan}} untuk SETIAP pola.

    statusAkhir:
    - "TERBIT": lolos ambang lama DAN lolos gerbang — atau
      gerbang tidak tersedia tetapi pola sudah terbit
      sebelumnya (tidak dicabut; catatanPenegakan menjelaskannya).
    - "DITAHAN AMBANG LAMA": tidak lolos ambang lama proyek
      (gerbang tidak mengubah status ini).
    - "DITAHAN GERBANG STATISTIK": lolos ambang lama tetapi
      gagal gerbang; alasanPenegakan = alasan gerbang dengan
      angkanya (selang menyentuh 0 / gagal FDR / keduanya).
    - "DITAHAN STABILITAS SEKUENSIAL": lolos ambang + gerbang
      tetapi promosi PERTAMA pola baru belum memenuhi syarat
      stabilitas D173-G (>= 2 evaluasi berjarak >= 7 hari atau
      q <= 0,025). Hanya berlaku bila stabilitas diberikan,
      pola belum pernah terbit (tidak ada di terbit_sebelumnya
      dan registri tidak mencatat pernahTerbit).
    - "BELUM DIPERIKSA": gerbang tidak tersedia dan pola
      belum pernah terbit — ditahan dari terbit dengan alasan
      eksplisit sampai gerbang tersedia."""
    prev = set(terbit_sebelumnya or [])
    per = (gerbang or {}).get("hasil") or {}
    tersedia = bool((gerbang or {}).get("tersedia"))
    alasan_gerbang = (gerbang or {}).get("alasan")
    keputusan = {}
    for h in hasil:
        pid = h["id"]
        entri = {"statusAkhir": None, "alasanPenegakan": [],
                 "catatanPenegakan": None}
        if h.get("status") != "TERBIT":
            entri["statusAkhir"] = "DITAHAN AMBANG LAMA"
        elif not tersedia:
            if pid in prev:
                entri["statusAkhir"] = "TERBIT"
                entri["catatanPenegakan"] = (
                    "gerbang statistik tidak tersedia — pola "
                    "yang sudah terbit sebelumnya tidak dicabut "
                    "oleh ketiadaan gerbang (D109-G)")
            else:
                entri["statusAkhir"] = "BELUM DIPERIKSA"
                entri["alasanPenegakan"] = [
                    "gerbang statistik tidak tersedia "
                    f"({alasan_gerbang}); pola baru belum "
                    "diperiksa gerbang sehingga ditahan dari "
                    "terbit sampai gerbang tersedia "
                    "(penegakan keras D109-G)"]
        else:
            ge = per.get(pid) or {}
            if ge.get("lolosGerbang"):
                entri["statusAkhir"] = "TERBIT"
                if stabilitas is not None and pid not in prev:
                    e_stab = (stabilitas.get(
                        f"penghubungKejadian:{pid}") or {})
                    if not e_stab.get("pernahTerbit"):
                        q = (peta_q or {}).get(pid, ge.get("pFdr"))
                        lolos_s, alasan_s = _lolos_stabilitas(
                            pid, "penghubungKejadian", stabilitas, q)
                        if lolos_s:
                            entri["catatanPenegakan"] = (
                                "promosi pertama lolos stabilitas "
                                f"sekuensial: {alasan_s}")
                        else:
                            entri["statusAkhir"] = (
                                "DITAHAN STABILITAS SEKUENSIAL")
                            entri["alasanPenegakan"] = [
                                "tertahan stabilitas sekuensial "
                                f"(D173-G): {alasan_s}"]
            else:
                entri["statusAkhir"] = "DITAHAN GERBANG STATISTIK"
                entri["alasanPenegakan"] = list(
                    ge.get("alasanDitahan")
                    or ["gerbang statistik tidak lolos"])
        keputusan[pid] = entri
    return keputusan


def ringkasan_penegakan(keputusan):
    """Hitungan siklus dari keputusan penegakan (D109-G):
    jumlahDiuji (semua pola keluarga), jumlahLolos (terbit
    sesudah penegakan), jumlahDitahan (semua yang tidak
    terbit sesudah penegakan — ambang lama + gerbang + belum
    diperiksa), jumlahBelumDiperiksa (subset ditahan karena
    gerbang tidak tersedia) + daftar id per kategori
    penegakan. jumlahLolos + jumlahDitahan = jumlahDiuji."""
    per_status = {}
    for pid, k in keputusan.items():
        per_status.setdefault(k["statusAkhir"], []).append(pid)
    return {
        "jumlahDiuji": len(keputusan),
        "jumlahLolos": len(per_status.get("TERBIT", [])),
        "jumlahDitahan": len(keputusan)
        - len(per_status.get("TERBIT", [])),
        "jumlahBelumDiperiksa": len(
            per_status.get("BELUM DIPERIKSA", [])),
        "jumlahDitahanStabilitas": len(
            per_status.get("DITAHAN STABILITAS SEKUENSIAL", [])),
        "idDitahanGerbang": sorted(
            per_status.get("DITAHAN GERBANG STATISTIK", [])),
        "idBelumDiperiksa": sorted(
            per_status.get("BELUM DIPERIKSA", [])),
        "idDitahanStabilitas": sorted(
            per_status.get("DITAHAN STABILITAS SEKUENSIAL", [])),
        "idDipertahankanTanpaGerbang": sorted(
            pid for pid, k in keputusan.items()
            if k["statusAkhir"] == "TERBIT"
            and k.get("catatanPenegakan")
            and "tidak dicabut" in str(k.get("catatanPenegakan"))),
    }


# ------------------------------------------------- penghubung

def pasangan_penghubung(conn):
    """Tangkap pasangan mentah ke-17 pola penghubung kejadian
    dari perhitungan modulnya sendiri + hasil hitung_semua().
    Mengembalikan (pasangan, hasil, meta)."""
    import penghubung_kejadian as pk
    tangkapan = {}
    asli = pk._uji_pasangan

    def pembungkus(pid, judul, pred_label, hasil_label,
                   metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                   kalimat_tpl):
        tangkapan[pid] = [
            (p[1], p[2]) for p in pairs
            if p[1] is not None and p[2] is not None]
        return asli(pid, judul, pred_label, hasil_label,
                    metrik_hasil, pairs, grup_a, grup_b, grup_fn,
                    kalimat_tpl)

    pk._uji_pasangan = pembungkus
    try:
        hasil, meta = pk.hitung_semua(conn)
    finally:
        pk._uji_pasangan = asli
    return tangkapan, hasil, meta


def gerbang_penghubung(conn, terbit_sebelumnya=None,
                       catat_evaluasi=False, path_registri=None):
    """Gerbang statistik atas keluarga penghubung kejadian
    (17 pola pra-registrasi; 16 diuji sejak P5 pensiun) untuk
    keluaran siklus. Per pola: status lama dari ambang proyek
    + putusan gerbang (ESS + FDR pembagi terkunci M_P = 17,
    D173-G) + status AKHIR penegakan keras (D109-G) +
    stabilitas sekuensial untuk promosi pertama pola baru.
    terbit_sebelumnya: himpunan id terbit di snapshot
    sebelumnya; None -> dibaca dari snapshot terbit terakhir
    (terbit_sebelumnya_dari_snapshot). catat_evaluasi: True
    (jalur resmi) -> evaluasi bertanggal tanggal data terakhir
    dicatat ke registri evaluasi pola (gagal-lunak)."""
    pasangan, hasil, meta = pasangan_penghubung(conn)
    g = gerbang_dari_pasangan(pasangan, m_fdr=M_P_TERKUNCI)
    prev = (terbit_sebelumnya if terbit_sebelumnya is not None
            else terbit_sebelumnya_dari_snapshot())
    tanggal_data = (meta.get("rentangData") or {}).get("sampai")
    state = baca_registri_evaluasi(path_registri)
    if tanggal_data:
        state = state_evaluasi_termasuk(
            state, [("penghubungKejadian", h["id"]) for h in hasil],
            tanggal_data)
    peta_q = {pid: (ge or {}).get("pFdr")
              for pid, ge in (g.get("hasil") or {}).items()}
    keputusan = terapkan_penegakan(hasil, g, prev,
                                   stabilitas=state, peta_q=peta_q)
    if catat_evaluasi:
        try:
            for pid, kep in keputusan.items():
                if kep.get("statusAkhir") == "TERBIT":
                    e = state.get(f"penghubungKejadian:{pid}")
                    if e is not None:
                        e["pernahTerbit"] = True
            simpan_registri_evaluasi(state, path_registri)
        except Exception:
            pass
    ringkasan = ringkasan_penegakan(keputusan)
    pola = []
    for h in hasil:
        pid = h["id"]
        ge = (g.get("hasil") or {}).get(pid) or {}
        kep = keputusan.get(pid) or {}
        pola.append({
            "id": pid,
            "judul": h.get("judul_awam"),
            "statusLama": h.get("status"),
            "kekuatanLama": h.get("spearman"),
            "jumlahPasangan": h.get("n"),
            "nEfektif": ge.get("nEfektif"),
            "rLag1X": ge.get("rLag1X"),
            "rLag1Y": ge.get("rLag1Y"),
            "rho": ge.get("rho"),
            "sk95": ge.get("sk95"),
            "pFdr": ge.get("pFdr"),
            "lolosGerbang": ge.get("lolosGerbang"),
            "alasanDitahanGerbang": ge.get("alasanDitahan") or [],
            "statusAkhir": kep.get("statusAkhir"),
            "alasanPenegakan": kep.get("alasanPenegakan") or [],
            "catatanPenegakan": kep.get("catatanPenegakan"),
        })
    terbit_gugur = [p["id"] for p in pola
                    if p["statusLama"] == "TERBIT"
                    and g.get("tersedia")
                    and p["lolosGerbang"] is False]
    return {
        "tersedia": g.get("tersedia", False),
        "alasan": g.get("alasan"),
        "paket": g.get("paket"),
        "keluarga": "penghubungKejadian",
        "aturan": ATURAN_TEKS,
        "mode": MODE_PENEGAKAN,
        "aturanPenegakan": ATURAN_PENEGAKAN_TEKS,
        "ringkasanSiklus": {
            "jumlahDiuji": ringkasan["jumlahDiuji"],
            "jumlahLolos": ringkasan["jumlahLolos"],
            "jumlahDitahan": ringkasan["jumlahDitahan"],
            "jumlahBelumDiperiksa":
                ringkasan["jumlahBelumDiperiksa"],
            "jumlahDitahanStabilitas":
                ringkasan["jumlahDitahanStabilitas"]},
        "penegakan": {
            "idDitahanGerbang": ringkasan["idDitahanGerbang"],
            "idBelumDiperiksa": ringkasan["idBelumDiperiksa"],
            "idDitahanStabilitas": ringkasan["idDitahanStabilitas"],
            "idDipertahankanTanpaGerbang":
                ringkasan["idDipertahankanTanpaGerbang"]},
        "jumlahDiuji": len(pola),
        "jumlahLolosGerbang": sum(
            1 for p in pola if p["lolosGerbang"]),
        "polaTerbitGugurGerbang": terbit_gugur,
        "pola": pola,
    }


# --------------------------------------------------- wawasan

# 12 pola TERBIT Laporan Wawasan Pertama (dokumen riset itu
# sendiri; tidak hidup di snapshot).
WAWASAN_TERBIT = {
    "W03", "W15b", "W17:resting_hr", "W05a", "W05b", "W07b",
    "W09", "W10", "W11", "W14", "W18", "W21",
}

WAWASAN_JUDUL = {
    "W01:tidur_jam": "W01 durasi tidur: hari kerja vs akhir pekan",
    "W01:steps": "W01 langkah: hari kerja vs akhir pekan",
    "W01:stress_avg": "W01 stres rata-rata: hari kerja vs akhir pekan",
    "W03": "W03 durasi tidur berakhir Rabu pagi vs hari lain",
    "W04": "W04 olahraga pagi vs sore/malam -> durasi tidur malam sesudahnya",
    "W04b": "W04b olahraga pagi vs sore/malam -> skor tidur malam sesudahnya",
    "W15": "W15 durasi olahraga: sesudah hari istirahat vs sesudah hari latihan",
    "W15b": "W15b detak rata-rata olahraga: sesudah hari istirahat vs sesudah hari latihan",
    "W17:hrv_last_night": "W17 tren waktu hrv_last_night",
    "W17:resting_hr": "W17 tren waktu resting_hr",
    "W17:tidur_jam": "W17 tren waktu tidur_jam",
    "W17:steps": "W17 tren waktu steps",
    "W17:stress_avg": "W17 tren waktu stress_avg",
    "W17:respirasi_tidur": "W17 tren waktu respirasi_tidur",
    "W17:sleep_score": "W17 tren waktu sleep_score",
    "W05a": "W05a respirasi tidur -> detak istirahat pagi yang sama",
    "W05b": "W05b respirasi tidur -> HRV malam yang sama",
    "W06a": "W06a proporsi tidur dalam -> skor tidur malam yang sama",
    "W06b": "W06b proporsi tidur dalam -> HRV malam yang sama",
    "W07a": "W07a menit terjaga saat tidur -> stres hari itu",
    "W07b": "W07b menit terjaga saat tidur -> skor tidur",
    "W08": "W08 stres puncak hari ini -> durasi tidur malam sesudahnya",
    "W09": "W09 langkah hari ini -> durasi tidur malam sesudahnya",
    "W10": "W10 menit intensitas -> Body Battery terkuras hari yang sama",
    "W11": "W11 skor tidur -> stres hari itu",
    "W12": "W12 durasi tidur -> langkah keesokan harinya (varian lag P1c)",
    "W13": "W13 detak rata-rata hari berolahraga -> HRV malam sesudahnya",
    "W14": "W14 beban olahraga 2 hari bertumpuk -> HRV malam sesudahnya",
    "W18": "W18 oksigen darah saat tidur -> HRV malam yang sama",
    "W21": "W21 durasi tidur -> Body Battery terendah hari itu (varian P6)",
}


def pasangan_wawasan(conn, sejak=None):
    """Rekonstruksi pasangan SELURUH 30 uji statistik Laporan
    Wawasan Pertama, persis definisi skrip analisis aslinya
    (docs/research/wawasan_pertama_analisis.py) atas data kini.
    Uji kelompok direpresentasikan sebagai pasangan indikator
    (0 = kelompok A, 1 = kelompok B) vs nilai hasil — sama
    seperti spearman_indikator pada skrip aslinya. Mengembalikan
    {id: [(x, y), ...]}.

    WP-6 (D175-G): `sejak` (YYYY-MM-DD, opsional) membatasi
    pasangan ke tanggal >= sejak — lensa "Pola Aktif" 90 hari.
    None (bawaan) = seluruh riwayat, perilaku lama persis."""
    harian = {}
    cur = conn.execute("SELECT * FROM daily ORDER BY date")
    cols = [d[0] for d in cur.description]
    for row in cur.fetchall():
        d = dict(zip(cols, row))
        d["tidur_jam"] = (d["sleep_seconds"] / 3600.0
                          if d["sleep_seconds"] else None)
        d["deep_pct"] = d["terjaga_mnt"] = None
        if d["sleep_seconds"]:
            total = d["sleep_seconds"]
            d["deep_pct"] = (d["sleep_deep_seconds"] / total * 100
                             if d["sleep_deep_seconds"] is not None
                             else None)
            d["terjaga_mnt"] = (d["sleep_awake_seconds"] or 0) / 60.0
        harian[d["date"]] = d
    if sejak:
        # Lensa jendela (WP-6): hari di luar jendela dibuang dari
        # peta SEBELUM pasangan dibentuk, sehingga pasangan lag
        # (besok/kemarin) juga hanya memakai hari di dalam jendela.
        harian = {t: v for t, v in harian.items() if t >= sejak}
    tanggal = sorted(harian)
    tgl_obj = {t: date.fromisoformat(t) for t in tanggal}

    def besok(t):
        return (tgl_obj[t] + timedelta(days=1)).isoformat()

    def kemarin(t):
        return (tgl_obj[t] - timedelta(days=1)).isoformat()

    akt_hari = {}
    try:
        cur = conn.execute(
            "SELECT * FROM activities ORDER BY start_local")
        acols = [d[0] for d in cur.description]
        for row in cur.fetchall():
            a = dict(zip(acols, row))
            t = str(a["start_local"])[:10]
            entri = akt_hari.setdefault(
                t, {"menit": 0.0, "hr_tertimbang": 0.0,
                    "sesi_detail": []})
            menit = (a["duration_seconds"] or 0) / 60.0
            entri["menit"] += menit
            if a.get("avg_hr"):
                entri["hr_tertimbang"] += a["avg_hr"] * menit
            entri["sesi_detail"].append(
                {"jam": int(str(a["start_local"])[11:13]),
                 "menit": menit})
    except sqlite3.Error:
        pass
    for e in akt_hari.values():
        e["avg_hr_hari"] = (e["hr_tertimbang"] / e["menit"]
                            if e["menit"] else None)

    def ambil(pred, hasil_, lag=0):
        ps = []
        for t in tanggal:
            th = (tgl_obj[t] + timedelta(days=lag)).isoformat()
            if th not in harian:
                continue
            x, y = pred(t), harian[th].get(hasil_)
            if x is not None and y is not None:
                ps.append((x, y))
        return ps

    def kelompok(a_vals, b_vals):
        return ([(0.0, v) for v in a_vals]
                + [(1.0, v) for v in b_vals])

    K = {}
    # W01: hari kerja (A) vs akhir pekan (B)
    for metrik in ("tidur_jam", "steps", "stress_avg"):
        a = [harian[t][metrik] for t in tanggal
             if tgl_obj[t].weekday() < 5
             and harian[t][metrik] is not None]
        b = [harian[t][metrik] for t in tanggal
             if tgl_obj[t].weekday() >= 5
             and harian[t][metrik] is not None]
        K[f"W01:{metrik}"] = kelompok(a, b)
    # W03: berakhir hari lain (A) vs Rabu pagi (B)
    a = [harian[t]["tidur_jam"] for t in tanggal
         if tgl_obj[t].weekday() != 2
         and harian[t]["tidur_jam"] is not None]
    b = [harian[t]["tidur_jam"] for t in tanggal
         if tgl_obj[t].weekday() == 2
         and harian[t]["tidur_jam"] is not None]
    K["W03"] = kelompok(a, b)
    # W04/W04b: sesi utama pagi (A) vs sore/malam (B)
    pagi_t, malam_t, pagi_s, malam_s = [], [], [], []
    for t in tanggal:
        if t not in akt_hari or besok(t) not in harian:
            continue
        utama = max(akt_hari[t]["sesi_detail"],
                    key=lambda s: s["menit"])
        tb = harian[besok(t)]["tidur_jam"]
        sb = harian[besok(t)]["sleep_score"]
        if utama["jam"] < 12:
            if tb is not None:
                pagi_t.append(tb)
            if sb is not None:
                pagi_s.append(sb)
        elif utama["jam"] >= 17:
            if tb is not None:
                malam_t.append(tb)
            if sb is not None:
                malam_s.append(sb)
    K["W04"] = kelompok(pagi_t, malam_t)
    K["W04b"] = kelompok(pagi_s, malam_s)
    # W15/W15b: sesudah istirahat (A) vs sesudah latihan (B)
    m_ist, m_lat, h_ist, h_lat = [], [], [], []
    for t in tanggal:
        if t not in akt_hari:
            continue
        if kemarin(t) in akt_hari:
            m_lat.append(akt_hari[t]["menit"])
            if akt_hari[t]["avg_hr_hari"]:
                h_lat.append(akt_hari[t]["avg_hr_hari"])
        elif kemarin(t) in harian:
            m_ist.append(akt_hari[t]["menit"])
            if akt_hari[t]["avg_hr_hari"]:
                h_ist.append(akt_hari[t]["avg_hr_hari"])
    K["W15"] = kelompok(m_ist, m_lat)
    K["W15b"] = kelompok(h_ist, h_lat)
    # W17: tren waktu (indeks hari vs metrik)
    for metrik in ("hrv_last_night", "resting_hr", "tidur_jam",
                   "steps", "stress_avg", "respirasi_tidur",
                   "sleep_score"):
        K[f"W17:{metrik}"] = [
            (float(i), harian[t][metrik])
            for i, t in enumerate(tanggal)
            if harian[t].get(metrik) is not None]
    # Hubungan pasangan baru
    K["W05a"] = ambil(lambda t: harian[t]["respirasi_tidur"],
                      "resting_hr")
    K["W05b"] = ambil(lambda t: harian[t]["respirasi_tidur"],
                      "hrv_last_night")
    K["W06a"] = ambil(lambda t: harian[t]["deep_pct"], "sleep_score")
    K["W06b"] = ambil(lambda t: harian[t]["deep_pct"],
                      "hrv_last_night")
    K["W07a"] = ambil(lambda t: harian[t]["terjaga_mnt"], "stress_avg")
    K["W07b"] = ambil(lambda t: harian[t]["terjaga_mnt"], "sleep_score")
    K["W08"] = ambil(lambda t: harian[t]["stress_max"], "tidur_jam", 1)
    K["W09"] = ambil(lambda t: harian[t]["steps"], "tidur_jam", 1)
    K["W10"] = ambil(lambda t: harian[t]["intensity_total"],
                     "bb_drained")
    K["W11"] = ambil(lambda t: harian[t]["sleep_score"], "stress_avg")
    K["W12"] = ambil(lambda t: harian[t]["tidur_jam"], "steps", 1)
    ps = []
    for t in tanggal:
        if (t in akt_hari and akt_hari[t]["avg_hr_hari"]
                and besok(t) in harian
                and harian[besok(t)]["hrv_last_night"] is not None):
            ps.append((akt_hari[t]["avg_hr_hari"],
                       harian[besok(t)]["hrv_last_night"]))
    K["W13"] = ps
    ps = []
    for t in tanggal:
        if (besok(t) not in harian
                or harian[besok(t)]["hrv_last_night"] is None):
            continue
        beban = (akt_hari.get(t, {}).get("menit", 0.0)
                 + akt_hari.get(kemarin(t), {}).get("menit", 0.0))
        ps.append((beban, harian[besok(t)]["hrv_last_night"]))
    K["W14"] = ps
    K["W18"] = ambil(lambda t: harian[t]["sleep_avg_spo2"],
                     "hrv_last_night")
    K["W21"] = ambil(lambda t: harian[t]["tidur_jam"], "bb_min")
    return K


def gerbang_wawasan(conn, sejak=None):
    """Gerbang statistik retroaktif atas keluarga Laporan
    Wawasan Pertama (30 uji; ESS + koreksi FDR dengan pembagi
    terkunci M_W = 30, D173-G). Status lama = status terbit
    pada dokumen riset aslinya. `sejak` meneruskan batas lensa
    jendela ke pasangan_wawasan (WP-6); pembagi FDR tetap
    terkunci sama untuk kedua lensa."""
    pasangan = pasangan_wawasan(conn, sejak=sejak)
    g = gerbang_dari_pasangan(pasangan, m_fdr=M_W_TERKUNCI)
    pola = []
    for pid in sorted(pasangan):
        ge = (g.get("hasil") or {}).get(pid) or {}
        pola.append({
            "id": pid,
            "judul": WAWASAN_JUDUL.get(pid),
            "statusLama": ("TERBIT" if pid in WAWASAN_TERBIT
                           else "DITAHAN"),
            "jumlahPasangan": len(pasangan[pid]),
            "nEfektif": ge.get("nEfektif"),
            "rLag1X": ge.get("rLag1X"),
            "rLag1Y": ge.get("rLag1Y"),
            "rho": ge.get("rho"),
            "sk95": ge.get("sk95"),
            "pFdr": ge.get("pFdr"),
            "lolosGerbang": ge.get("lolosGerbang"),
            "alasanDitahanGerbang": ge.get("alasanDitahan") or [],
        })
    terbit_gugur = [p["id"] for p in pola
                    if p["statusLama"] == "TERBIT"
                    and g.get("tersedia")
                    and p["lolosGerbang"] is False]
    return {
        "tersedia": g.get("tersedia", False),
        "alasan": g.get("alasan"),
        "paket": g.get("paket"),
        "keluarga": "wawasanPertama",
        "aturan": ATURAN_TEKS,
        "jumlahDiuji": len(pola),
        "jumlahLolosGerbang": sum(
            1 for p in pola if p["lolosGerbang"]),
        "polaTerbitGugurGerbang": terbit_gugur,
        "pola": pola,
    }
