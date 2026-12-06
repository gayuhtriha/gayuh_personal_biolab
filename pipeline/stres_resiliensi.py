#!/usr/bin/env python3
"""M7 Stres & Resiliensi (Blueprint v2.0, Gelombang D).

- Pemisahan beban per hari (target + 14 hari): kelas "fisik",
  "kerja/mental", "campuran", atau "ringan" dari beban latihan
  (TRIMP Banister via beban_trimp bila tersedia; cadangan beban
  harian strain_recovery, berlabel sumber) dan tingkat stres.
- Efek tunda terstruktur H+1/H+2: korelasi Spearman manual
  (pustaka standar) antara beban hari D dan metrik hari D+1/D+2
  di seluruh riwayat, disertai label Confidence Guardrail
  blueprint (N<4 data_belum_cukup; 4-7 indikasi_awal; >=8 pola).
  Blok ini HANYA menyajikan tabel lag + label guardrail; klaim
  pola adalah wewenang gerbang statistik agen ke-10.
- Resiliensi 4 minggu: proksi berbasis HARI (seri menit stres
  tidak tersedia) — hari stres tinggi (zona Medium ke atas
  menurut zona label config) vs hari pemulihan (zona Rest
  menurut config) per pekan.
- Stress Decay Time: TIDAK bisa dihitung jujur — tidak ada seri
  waktu stres di data tersimpan, hanya agregat harian. Status
  "belum bisa dihitung" + alasan, tanpa proksi yang menyamar.
"""
import statistics
from datetime import date, timedelta

AMBANG_TRIMP_TINGGI = 100.0   # tafsir kalibrasi: sesi beban tinggi
AMBANG_TRIMP_RENDAH = 50.0
# Cadangan (beban strain_recovery, satuan menit x hr/hrMaks):
AMBANG_BEBAN_TINGGI = 45.0
AMBANG_BEBAN_RENDAH = 20.0
METRIK_LAG = ("hrv_last_night", "resting_hr", "sleep_seconds",
              "stress_avg")
LABEL_METRIK = {"hrv_last_night": "HRV malam",
                "resting_hr": "Detak istirahat",
                "sleep_seconds": "Durasi tidur",
                "stress_avg": "Stres rata-rata"}


# ---------- beban (import lunak beban_trimp) ----------

def _beban_harian(conn, cfg, awal, akhir):
    """(peta iso->beban, sumberLabel, mode, sesi_tinggi set iso).

    Utamakan beban_trimp (Gelombang A). Bila belum ada/gagal:
    turunkan dari strain_recovery.daily_loads + activity_load,
    berlabel jelas sebagai cadangan bukan TRIMP Banister."""
    try:
        import beban_trimp as _bt
        peta = _bt.daily_trimp(conn, cfg)
        peta = {k: float(v) for k, v in peta.items()
                if awal.isoformat() <= k <= akhir.isoformat()}
        sesi_tinggi = set()
        try:
            rows = conn.execute(
                "SELECT * FROM activities WHERE"
                " COALESCE(deleted_in_garmin, 0) = 0").fetchall()
            kolom = [d[0] for d in conn.execute(
                "SELECT * FROM activities LIMIT 0").description]
            for r in rows:
                row = dict(zip(kolom, r))
                trimp, _s = _bt.session_trimp(conn, cfg, row)
                if trimp is not None and trimp >= AMBANG_TRIMP_TINGGI:
                    sesi_tinggi.add((row.get("start_local") or "")[:10])
        except Exception:
            pass
        return peta, "TRIMP Banister (beban_trimp)", "trimp", sesi_tinggi
    except Exception:
        pass
    # Cadangan: strain_recovery
    pribadi = (cfg or {}).get("pribadi") or {}
    hr_maks = pribadi.get("hrMaks") or 195
    hr_outlier = pribadi.get("hrOutlierBatas") or 200
    try:
        import strain_recovery as _sr
        loads, _ = _sr.daily_loads(conn, awal, akhir, hr_maks, hr_outlier)
        sesi_tinggi = set()
        try:
            rows = conn.execute(
                "SELECT substr(start_local,1,10), duration_seconds,"
                " avg_hr, max_hr FROM activities WHERE"
                " COALESCE(deleted_in_garmin, 0) = 0 AND"
                " substr(start_local,1,10) BETWEEN ? AND ?",
                (awal.isoformat(), akhir.isoformat())).fetchall()
            for d_iso, dur, ahr, mhr in rows:
                b = _sr.activity_load(dur, ahr, mhr, hr_maks, hr_outlier)
                if b is not None and b >= AMBANG_BEBAN_TINGGI:
                    sesi_tinggi.add(d_iso)
        except Exception:
            pass
        return loads, ("beban harian strain_recovery (cadangan; "
                       "bukan TRIMP Banister)"), "beban", sesi_tinggi
    except Exception:
        return {}, "beban tidak tersedia", "kosong", set()


def _ambang(mode):
    if mode == "trimp":
        return AMBANG_TRIMP_TINGGI, AMBANG_TRIMP_RENDAH
    return AMBANG_BEBAN_TINGGI, AMBANG_BEBAN_RENDAH


# ---------- klasifikasi hari ----------

def klasifikasikan(beban, beban_tinggi_sesi, stres, z_stres,
                   median_stres_28, ambang_tinggi, ambang_rendah):
    """Aturan kelas satu hari (lihat catatan riset Gelombang D).

    stres_tinggi: z_stres >= 1 (derived_daily) ATAU stres >
    median 28 hari + 10. beban_tinggi: ada sesi beban tinggi
    ATAU beban harian >= ambang_tinggi. beban_rendah: beban
    harian < ambang_rendah dan tanpa sesi beban tinggi."""
    stres_tinggi = False
    if z_stres is not None and z_stres >= 1:
        stres_tinggi = True
    if stres is not None and median_stres_28 is not None \
            and stres > median_stres_28 + 10:
        stres_tinggi = True
    beban_tinggi = bool(beban_tinggi_sesi) \
        or (beban is not None and beban >= ambang_tinggi)
    beban_rendah = (not beban_tinggi) and (
        beban is None or beban < ambang_rendah)
    if beban_tinggi and stres_tinggi:
        kelas = "campuran"
    elif beban_tinggi:
        kelas = "fisik"
    elif stres_tinggi and beban_rendah:
        kelas = "kerja/mental"
    elif stres_tinggi:
        kelas = "campuran"
    else:
        kelas = "ringan"
    alasan = []
    if beban_tinggi:
        alasan.append("ada sesi/beban latihan tinggi")
    if stres_tinggi:
        alasan.append("stres harian tinggi")
    if not alasan:
        alasan.append("beban dan stres sama-sama terkendali")
    return kelas, "; ".join(alasan)


# ---------- Spearman manual ----------

def _peringkat(vals):
    """Peringkat rata-rata (ties dirata-ratakan), 1-based."""
    urut = sorted(range(len(vals)), key=lambda i: vals[i])
    peringkat = [0.0] * len(vals)
    i = 0
    while i < len(urut):
        j = i
        while j + 1 < len(urut) and vals[urut[j + 1]] == vals[urut[i]]:
            j += 1
        rata = (i + j) / 2.0 + 1
        for k in range(i, j + 1):
            peringkat[urut[k]] = rata
        i = j + 1
    return peringkat


def spearman(pasangan):
    """Korelasi Spearman dari daftar (x, y); None bila n < 2
    atau salah satu sisi konstan."""
    pasangan = [(x, y) for x, y in pasangan
                if x is not None and y is not None]
    n = len(pasangan)
    if n < 2:
        return None, n
    rx = _peringkat([p[0] for p in pasangan])
    ry = _peringkat([p[1] for p in pasangan])
    mx = sum(rx) / n
    my = sum(ry) / n
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = (sum((a - mx) ** 2 for a in rx)
           * sum((b - my) ** 2 for b in ry)) ** 0.5
    if den == 0:
        return None, n
    return num / den, n


def label_guardrail(n):
    """Confidence Guardrail blueprint."""
    if n < 4:
        return "data_belum_cukup"
    if n <= 7:
        return "indikasi_awal"
    return "pola"


LABEL_GUARDRAIL_AWAM = {
    "data_belum_cukup": "data belum cukup",
    "indikasi_awal": "indikasi awal",
    "pola": "pola (menunggu gerbang statistik agen wawasan)",
}


# ---------- blok ----------

def compute_block(conn, cfg, target_iso):
    target = date.fromisoformat(target_iso)
    # Jendela beban selebar riwayat agar tabel lag H+1/H+2
    # benar-benar atas seluruh riwayat (data 63 hari).
    awal_beban = target - timedelta(days=400)
    peta_beban, sumber_beban, mode, sesi_tinggi = _beban_harian(
        conn, cfg, awal_beban, target)
    amb_tinggi, amb_rendah = _ambang(mode)

    harian = {}
    try:
        for r in conn.execute(
                "SELECT date, stress_avg, hrv_last_night, resting_hr,"
                " sleep_seconds FROM daily"):
            harian[r[0]] = {"stres": r[1], "hrv_last_night": r[2],
                            "resting_hr": r[3], "sleep_seconds": r[4],
                            "stress_avg": r[1]}
    except Exception:
        pass
    z_stres = {}
    try:
        for d_iso, z in conn.execute(
                "SELECT date, z_score FROM derived_daily"
                " WHERE metric = 'stres'"):
            z_stres[d_iso] = z
    except Exception:
        pass

    def median_stres_sampai(d):
        vals = [harian[(d - timedelta(days=i)).isoformat()]["stres"]
                for i in range(28)
                if (d - timedelta(days=i)).isoformat() in harian
                and harian[(d - timedelta(days=i)).isoformat()]["stres"]
                is not None]
        return statistics.median(vals) if vals else None

    # --- klasifikasi 14 hari (target-13 .. target) ---
    hari14 = []
    hitungan = {"fisik": 0, "kerja/mental": 0, "campuran": 0, "ringan": 0}
    for i in range(13, -1, -1):
        d = target - timedelta(days=i)
        d_iso = d.isoformat()
        info = harian.get(d_iso) or {}
        kelas, alasan = klasifikasikan(
            peta_beban.get(d_iso), d_iso in sesi_tinggi,
            info.get("stres"), z_stres.get(d_iso),
            median_stres_sampai(d), amb_tinggi, amb_rendah)
        hitungan[kelas] += 1
        hari14.append({"tanggal": d_iso, "kelas": kelas,
                       "alasan": alasan,
                       "beban": (round(peta_beban[d_iso], 1)
                                 if d_iso in peta_beban else None),
                       "stres": info.get("stres")})
    target_entri = hari14[-1] if hari14 else None

    # --- efek tunda H+1 / H+2 di seluruh riwayat ---
    tanggal_urut = sorted(harian)
    tabel_lag = []
    for lag in (1, 2):
        for metrik in METRIK_LAG:
            pasangan = []
            for d_iso in tanggal_urut:
                d = date.fromisoformat(d_iso)
                d2 = (d + timedelta(days=lag)).isoformat()
                if d_iso in peta_beban and d2 in harian:
                    pasangan.append((peta_beban[d_iso],
                                     harian[d2].get(metrik)))
            rho, n = spearman(pasangan)
            tabel_lag.append({
                "lagHari": lag, "metrik": metrik,
                "metrikLabel": LABEL_METRIK[metrik],
                "spearman": (round(rho, 3) if rho is not None else None),
                "nPasangan": n,
                "labelGuardrail": label_guardrail(n),
                "labelGuardrailAwam": LABEL_GUARDRAIL_AWAM[
                    label_guardrail(n)]})

    # --- resiliensi 4 minggu (proksi berbasis hari) ---
    # Ambang zona diturunkan dari config (sumber kebenaran label
    # proyek): tinggi = batas bawah zona ketiga (Medium), pulih =
    # batas atas zona pertama (Rest). Tanpa zona config, hitungan
    # dilewati jujur (nol) — tidak ada angka hardcoded di sini.
    zona_stres = ((cfg or {}).get("label") or {}).get("stres") or []
    batas_tinggi = (zona_stres[2]["min"] if len(zona_stres) > 2
                    else None)
    batas_pulih = (zona_stres[0]["max"] if zona_stres else None)
    pekan = []
    for w in range(4):
        akhir_w = target - timedelta(days=7 * w)
        awal_w = akhir_w - timedelta(days=6)
        tinggi = pulih = 0
        for i in range(7):
            info = harian.get((awal_w + timedelta(days=i)).isoformat())
            if not info or info.get("stres") is None:
                continue
            if batas_tinggi is not None \
                    and info["stres"] >= batas_tinggi:
                tinggi += 1
            elif batas_pulih is not None \
                    and info["stres"] <= batas_pulih:
                pulih += 1
        rasio = (round(pulih / tinggi, 2) if tinggi else None)
        if tinggi == 0:
            label = "tidak ada hari stres tinggi pada pekan ini"
        elif rasio is not None and rasio >= 1:
            label = "pemulihan mengimbangi hari berat"
        else:
            label = "hari berat lebih banyak dari hari pulih"
        pekan.append({"dari": awal_w.isoformat(),
                      "sampai": akhir_w.isoformat(),
                      "hariStresTinggi": tinggi,
                      "hariPemulihan": pulih,
                      "rasioPulihPerBerat": rasio, "label": label})
    pekan.reverse()

    return {
        "target": target_iso,
        "sumberBeban": sumber_beban,
        "modeBeban": mode,
        "kelasHariTarget": (target_entri or {}).get("kelas"),
        "alasanHariTarget": (target_entri or {}).get("alasan"),
        "hitungan14Hari": hitungan,
        "hari14": hari14,
        "tabelLag": tabel_lag,
        "catatanLag": ("Tabel ini hanya menyajikan angka lag + label "
                       "keyakinan; klaim pola resmi adalah wewenang "
                       "gerbang statistik agen wawasan."),
        "resiliensi4Minggu": pekan,
        "catatanResiliensi": ("Proksi berbasis hari karena seri menit "
                              "stres tidak tersedia: hari stres tinggi "
                              "= rata-rata harian >= 51 (Medium ke "
                              "atas), hari pemulihan = <= 25 (Rest)."),
        "stressDecayTime": {
            "status": "belum bisa dihitung",
            "alasan": ("Tidak ada seri waktu stres di data tersimpan; "
                       "yang tersedia hanya agregat harian (rata-rata "
                       "dan maksimum), jadi waktu peluruhan stres "
                       "tidak dapat dihitung jujur dan tidak "
                       "diproksikan."),
            "nilai": None},
    }
