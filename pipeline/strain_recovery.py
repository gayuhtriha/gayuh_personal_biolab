#!/usr/bin/env python3
"""Physical Strain and Neural Recovery (D37, Step 0.9b).

Menghitung peta kuadran 7 hari dari history.db + derived_daily
(mesin baseline M0, Step 0.8):

- Beban aktivitas = (durasi_detik/60) x (avg_hr / pribadi.hrMaks);
  fallback max_hr/hrMaks; aktivitas tanpa HR dilewati dari beban
  (tercatat di blok sebagai info). Aktivitas tombstone (D23)
  diabaikan.
- acwr per hari = rata-rata beban harian 7 hari terakhir / rata-rata
  beban harian 28 hari terakhir (rata-rata atas hari kalender,
  termasuk hari tanpa beban); fallback 1,0 bila hari berbeban di
  jendela kronis < 7 atau rata-rata kronis 0.
- trimp_48h_z per hari = z-score (mean/SD populasi) jumlah beban
  48 jam (hari itu + hari sebelumnya) terhadap distribusi jumlah
  bergulir 48 jam selama 28 hari; SD 0 -> z 0.
- hrv_z/sleep_z/stress_z = z_score derived_daily metrik
  hrv/tidur/stres pada tanggal itu.
- sleepDebtHours (D39, Step v1.0 — menggantikan definisi
  kumulatif D37): defisit tidur SEMALAM (tanggal target) saja
  terhadap target tetap 7,0 jam: round(max(0, 7,0 - jam tidur
  target), 1); nilai tidur dari derived_daily metrik tidur,
  cadangan daily.sleep_seconds; data absen -> 0,0 (tidak ada
  klaim defisit tanpa data).

Koordinat (D37, clamp akhir 0,08-0,92):
  x = clamp(0,5 + 0,35 x ((acwr - 1)/0,4)
            + 0,15 x clamp(trimp_48h_z, -2, 2))
  y = clamp(0,5 + 0,20 x (0,50 x clamp(hrv_z, -2,5, 2,5)
            + 0,30 x clamp(sleep_z, -2,5, 2,5)
            - 0,20 x clamp(stress_z, -2,5, 2,5)))
Bila hrv_z null: bobot y menjadi sleep 0,55 dan -stres 0,45.
Bila sleep_z atau stress_z null: hari itu TANPA titik (tidak ada
titik palsu). Hysteresis: |x-0,5| < 0,04 atau |y-0,5| < 0,04 ->
kuadran hari valid sebelumnya dipertahankan (koordinat tetap).

Sub-diagnosa hari terakhir + trajectoryPattern + aiPrescription
mengikuti urutan prioritas deterministik D37 persis. Semua angka
dihitung kode di sini; Space hanya merender blok hasilnya.
"""
import math  # noqa: F401  (dipakai modul turunan/riset)
import statistics
from datetime import date, timedelta

CLAMP_LO = 0.08
CLAMP_HI = 0.92
HYSTERESIS = 0.04

QUADRANT_LABELS = {
    "PRIMED": "Primed",
    "MECHANICAL_FATIGUE": "Mechanical Fatigue",
    "NEURAL_DRAG": "Neural Drag",
    "REDLINE": "Redline",
}

SUB_DIAGNOSIS_LABELS = {
    "SLEEP_DEBT_DOMINANT": "Didominasi utang tidur",
    "SYMPATHETIC_STRESS_DOMINANT": "Didominasi stres simpatis",
    "PERIPHERAL_LOAD": "Beban perifer",
    "SYSTEMIC_OVERREACH": "Overreach sistemik",
    "OPTIMAL_READINESS": "Kesiapan optimal",
}

PATTERN_LABELS = {
    "PROLONGED_OVERREACH": "Overreach berkepanjangan",
    "IDEAL_SUPERCOMPENSATION": "Superkompensasi ideal",
    "RECOVERING_MUSCLE_LAGGING_NERVE": "Otot pulih, saraf tertinggal",
    "NON_TRAINING_STRESS_DROP": "Penurunan akibat stres non-latihan",
    "STEADY_STATE": "Pola stabil",
}


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


def _fmt_jam(x):
    """Angka jam untuk narasi: 1 desimal, koma desimal Indonesia."""
    s = f"{x:.1f}".replace(".", ",")
    return s[:-2] if s.endswith(",0") else s


# ---------- beban latihan ----------

def activity_load(duration_seconds, avg_hr, max_hr, hr_maks,
                  hr_outlier=200):
    """Beban satu aktivitas; None bila tidak ada HR sama sekali.

    Gelombang 4 (D80-G; audit A-21): batas detak pencilan
    (hrOutlierBatas config, 200) ditegakkan di jalur beban —
    detak di atas batas dijepit ke batas, sama seperti jalur
    tampilan, agar satu aktivitas rusak tidak menggelembungkan
    beban."""
    if not duration_seconds or not hr_maks:
        return None
    hr = avg_hr if avg_hr else (max_hr if max_hr else None)
    if not hr:
        return None
    if hr_outlier:
        hr = min(float(hr), float(hr_outlier))
    return (duration_seconds / 60.0) * (hr / hr_maks)


def daily_loads(conn, start, end, hr_maks, hr_outlier=200):
    """Peta tanggal ISO -> beban harian + hitungan aktivitas tanpa
    HR yang dilewati, untuk rentang [start, end] inklusif."""
    loads = {}
    skipped = 0
    d = start
    while d <= end:
        loads[d.isoformat()] = 0.0
        d += timedelta(days=1)
    try:
        rows = conn.execute(
            "SELECT start_local, duration_seconds, avg_hr, max_hr"
            " FROM activities"
            " WHERE substr(start_local, 1, 10) BETWEEN ? AND ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0",
            (start.isoformat(), end.isoformat())).fetchall()
    except Exception:
        rows = []
    for r in rows:
        day = (r[0] or "")[:10]
        if day not in loads:
            continue
        beban = activity_load(r[1], r[2], r[3], hr_maks,
                              hr_outlier)
        if beban is None:
            skipped += 1
        else:
            loads[day] += beban
    return loads, skipped


def compute_acwr(loads, day):
    """ACWR hari `day` (date) dari peta beban harian, metode
    coupled-rolling (keputusan user Gelombang 4: basis beban
    tetap). Mengembalikan None bila data BELUM CUKUP (hari
    berbeban di jendela kronis 28 hari < 7 atau rata-rata kronis
    0) — Gelombang 4 (D80-G; audit A-17, FIX-3): versi lama
    mengembalikan angka pengganti 1,0 yang tampil seolah terukur
    ("seimbang sempurna") pada 11 dari 62 hari pertama."""
    def _mean(d0, d1):
        vals = [loads.get((d0 + timedelta(days=i)).isoformat(), 0.0)
                for i in range((d1 - d0).days + 1)]
        return sum(vals) / len(vals) if vals else 0.0

    chronic_days = [day - timedelta(days=i) for i in range(28)]
    loaded = sum(1 for d in chronic_days
                 if loads.get(d.isoformat(), 0.0) > 0)
    chronic = _mean(day - timedelta(days=27), day)
    if loaded < 7 or chronic == 0:
        return None
    acute = _mean(day - timedelta(days=6), day)
    return acute / chronic


def trimp_48h_z(loads, day):
    """Skor penyimpangan jumlah beban 48 jam hari `day` terhadap
    distribusi jumlah bergulir 48 jam dalam jendela 28 hari (hari
    day-27..day, masing-masing dijumlah dengan hari sebelumnya).

    Gelombang 4 (D80-G; audit A-25): statistik TAHAN DATA EKSTREM
    — nilai tengah (median) + sebaran MAD x 1,4826, bukan rata-rata
    + SD populasi yang bisa digeser satu hari ekstrem. Sebaran
    nol: nilai tepat di tengah -> 0; nilai di luar -> None (skala
    sebaran tidak terdefinisi, tanpa label paksa — pola yang sama
    dengan baselines)."""
    def _sum2(d):
        return (loads.get(d.isoformat(), 0.0)
                + loads.get((d - timedelta(days=1)).isoformat(), 0.0))

    dist = [_sum2(day - timedelta(days=i)) for i in range(27, -1, -1)]
    x = _sum2(day)
    tengah = statistics.median(dist)
    mad = statistics.median([abs(v - tengah) for v in dist])
    if mad == 0:
        return 0.0 if x == tengah else None
    return (x - tengah) / (mad * 1.4826)


# ---------- titik kuadran ----------

def quadrant_of(x, y):
    if x < 0.5 and y >= 0.5:
        return "PRIMED"
    if x >= 0.5 and y >= 0.5:
        return "MECHANICAL_FATIGUE"
    if x < 0.5 and y < 0.5:
        return "NEURAL_DRAG"
    return "REDLINE"


def day_point(day_iso, acwr, trimp48z, hrv_z, sleep_z, stress_z):
    """Satu titik hari dari input mentahnya. Mengembalikan dict
    {date, x, y, quadrant (mentah, sebelum hysteresis), valid}."""
    if sleep_z is None or stress_z is None:
        return {"date": day_iso, "x": None, "y": None,
                "quadrant": None, "quadrantLabel": None,
                "valid": False}
    # Gelombang 4 (D80-G): acwr None (belum cukup data, FIX-3)
    # atau z48 None (sebaran nol) -> komponen itu tidak ikut
    # menggeser x, bukan diganti angka karangan.
    x = 0.5
    if acwr is not None:
        x += 0.35 * ((acwr - 1.0) / 0.4)
    if trimp48z is not None:
        x += 0.15 * _clamp(trimp48z, -2.0, 2.0)
    x = _clamp(x, CLAMP_LO, CLAMP_HI)
    if hrv_z is not None:
        inner = (0.50 * _clamp(hrv_z, -2.5, 2.5)
                 + 0.30 * _clamp(sleep_z, -2.5, 2.5)
                 - 0.20 * _clamp(stress_z, -2.5, 2.5))
    else:
        # Fallback D37: HRV malam kosong -> bobot tidur 0,55 dan
        # -stres 0,45.
        inner = (0.55 * _clamp(sleep_z, -2.5, 2.5)
                 - 0.45 * _clamp(stress_z, -2.5, 2.5))
    y = _clamp(0.5 + 0.20 * inner, CLAMP_LO, CLAMP_HI)
    q = quadrant_of(x, y)
    return {"date": day_iso, "x": round(x, 4), "y": round(y, 4),
            "quadrant": q, "quadrantLabel": QUADRANT_LABELS[q],
            "valid": True}


def apply_hysteresis(points):
    """Terapkan guardrail hysteresis secara kronologis atas
    daftar titik (yang valid maupun tidak). Koordinat tidak
    berubah.

    Gelombang 4 (D80-G; audit A-20): penempelan label kini DUA
    SUMBU — titik hanya mewarisi kuadran hari valid sebelumnya
    bila dekat sumbu pada KEDUA sumbu (jarak sumbu terdekat
    < 0,04 DAN jarak sumbu terjauh < 0,15). Aturan lama (cukup
    dekat SATU sumbu) menempelkan label yang salah pada titik
    yang sumbu lainnya jauh — terbukti membalik 2 dari 15 label
    pada data nyata dan menghapus label kelelahan mekanis."""
    prev = None
    for p in points:
        if not p["valid"]:
            continue
        dx = abs(p["x"] - 0.5)
        dy = abs(p["y"] - 0.5)
        if prev is not None and min(dx, dy) < HYSTERESIS \
                and max(dx, dy) < 0.15:
            p["quadrant"] = prev
            p["quadrantLabel"] = QUADRANT_LABELS[prev]
        prev = p["quadrant"]
    return points


# ---------- sub-diagnosa, pola, resep ----------

SLEEP_DEBT_THRESHOLD = 1.5   # D39: ambang defisit semalam (jam)
SLEEP_TARGET_HOURS = 7.0     # D39: target tidur tetap sleepDebt


def sub_diagnosis(quadrant, sleep_debt_hours):
    if quadrant == "NEURAL_DRAG":
        return ("SLEEP_DEBT_DOMINANT"
                if sleep_debt_hours >= SLEEP_DEBT_THRESHOLD
                else "SYMPATHETIC_STRESS_DOMINANT")
    if quadrant == "MECHANICAL_FATIGUE":
        return "PERIPHERAL_LOAD"
    if quadrant == "REDLINE":
        return "SYSTEMIC_OVERREACH"
    if quadrant == "PRIMED":
        return "OPTIMAL_READINESS"
    return None


def trajectory_pattern(quadrants):
    """Pola dari urutan kuadran hari valid (kronologis), prioritas
    deterministik D37: PROLONGED_OVERREACH > IDEAL_SUPERCOMPENSATION
    > RECOVERING_MUSCLE_LAGGING_NERVE > NON_TRAINING_STRESS_DROP
    > STEADY_STATE."""
    qs = [q for q in quadrants if q]
    run = 0
    prolonged = False
    for q in qs:
        run = run + 1 if q == "REDLINE" else 0
        if run >= 3:
            prolonged = True
    if prolonged:
        return "PROLONGED_OVERREACH"
    for i in range(len(qs) - 2):
        if qs[i] == "PRIMED" and qs[i + 1] == "MECHANICAL_FATIGUE" \
                and qs[i + 2] == "PRIMED":
            return "IDEAL_SUPERCOMPENSATION"
    if qs and qs[-1] == "NEURAL_DRAG":
        if "REDLINE" in qs[:-1]:
            return "RECOVERING_MUSCLE_LAGGING_NERVE"
        last_primed = max((i for i, q in enumerate(qs[:-1])
                           if q == "PRIMED"), default=None)
        if last_primed is not None \
                and "REDLINE" not in qs[last_primed + 1:]:
            return "NON_TRAINING_STRESS_DROP"
    return "STEADY_STATE"


_PATTERN_SENTENCE = {
    "PROLONGED_OVERREACH":
        "Pola beberapa hari terakhir menunjukkan overreach yang "
        "berkepanjangan, jadi turunkan beban secara bertahap mulai "
        "hari ini",
    "IDEAL_SUPERCOMPENSATION":
        "Lintasan mingguanmu membentuk pola superkompensasi yang "
        "ideal, pertahankan ritme ini",
    "RECOVERING_MUSCLE_LAGGING_NERVE":
        "Ototmu terlihat mulai pulih, tetapi sistem sarafmu masih "
        "tertinggal, jadi beri waktu sebelum menambah beban lagi",
    "NON_TRAINING_STRESS_DROP":
        "Penurunan hari ini tampaknya dipicu stres di luar latihan, "
        "bukan oleh beban fisikmu",
    "STEADY_STATE":
        "Pola tujuh hari terakhir relatif stabil tanpa perubahan "
        "arah yang berarti",
}


def ai_prescription(sub, pattern, sleep_debt_hours):
    """Resep deterministik maks 2 kalimat Bahasa Indonesia: kalimat
    1 per sub-diagnosa, kalimat 2 arah trajectoryPattern. Cabang
    SLEEP_DEBT_DOMINANT TIDAK mengandung saran berlari sama sekali
    (dikunci tes T25)."""
    if sub == "SLEEP_DEBT_DOMINANT":
        first = (f"Tidur semalam kurang "
                 f"{_fmt_jam(sleep_debt_hours)} jam dari target 7 "
                 f"jam dan sistem sarafmu memikulnya paling berat, "
                 f"jadi prioritaskan tidur lebih awal malam ini, "
                 f"power nap 20 menit, atau sesi NSDR")
    elif sub == "SYMPATHETIC_STRESS_DOMINANT":
        first = ("Beban fisikmu terkendali tetapi sistem sarafmu "
                 "masih tegang, jadi lari santai Zone 2 selama "
                 "25–30 menit dapat membantu meredakan stres "
                 "simpatis itu")
    elif sub == "PERIPHERAL_LOAD":
        first = ("Ototmu menanggung beban mekanis yang tinggi "
                 "sementara sistem sarafmu masih segar, jadi pilih "
                 "mobilitas ringan, latihan upper-body, atau kerja "
                 "fokus hari ini")
    elif sub == "SYSTEMIC_OVERREACH":
        first = ("Beban fisik dan kelelahan sarafmu sama-sama "
                 "tinggi, jadi istirahat total dan hidrasi yang "
                 "cukup adalah pilihan paling bijak hari ini")
    elif sub == "OPTIMAL_READINESS":
        first = ("Kondisi fisik dan pemulihan sarafmu selaras di "
                 "zona optimal, jadi ini lampu hijau untuk sesi "
                 "kunci atau intensitas tinggi")
    else:
        first = ("Data hari ini belum cukup untuk membaca pola "
                 "strain dan pemulihanmu secara utuh")
    second = _PATTERN_SENTENCE.get(
        pattern, _PATTERN_SENTENCE["STEADY_STATE"])
    return f"{first}. {second}."


# ---------- perakitan blok ----------

def _derived_z(conn, day_iso):
    """(hrv_z, sleep_z, stress_z, sleep_hours) dari derived_daily
    untuk satu tanggal; elemen None bila baris/nilainya absen."""
    out = {"hrv": None, "tidur": None, "stres": None}
    jam_tidur = None
    try:
        rows = conn.execute(
            "SELECT metric, z_score, nilai FROM derived_daily"
            " WHERE date = ?", (day_iso,)).fetchall()
    except Exception:
        rows = []
    for metric, z, nilai in rows:
        if metric in out:
            out[metric] = z
        if metric == "tidur":
            jam_tidur = nilai
    return out["hrv"], out["tidur"], out["stres"], jam_tidur


def compute_block(conn, target_iso, cfg):
    """Blok snapshot `physicalStrainNeuralRecovery` untuk tanggal
    target (ISO) — 7 hari terakhir termasuk target."""
    target = date.fromisoformat(target_iso)
    pribadi = (cfg or {}).get("pribadi") or {}
    hr_maks = pribadi.get("hrMaks") or 195
    hr_outlier = pribadi.get("hrOutlierBatas") or 200

    first_needed = target - timedelta(days=34)
    loads, skipped = daily_loads(conn, first_needed, target,
                                 hr_maks, hr_outlier)

    # Defisit tidur SEMALAM (D39): hanya tanggal target, terhadap
    # target tetap 7,0 jam (bukan config, bukan kumulatif). Nilai
    # dari derived_daily metrik tidur; cadangan daily.sleep_seconds
    # bila baris derived belum ada; absen -> 0,0.
    _, _, _, jam_target = _derived_z(conn, target_iso)
    if jam_target is None:
        try:
            row = conn.execute(
                "SELECT sleep_seconds FROM daily WHERE date = ?",
                (target_iso,)).fetchone()
            if row and row[0]:
                jam_target = row[0] / 3600.0
        except Exception:
            jam_target = None
    debt = (round(max(0.0, SLEEP_TARGET_HOURS - jam_target), 1)
            if jam_target is not None else 0.0)

    points = []
    acwr_today = None
    n_acwr_kosong = 0
    n_z48_kosong = 0
    for i in range(6, -1, -1):
        d = target - timedelta(days=i)
        acwr = compute_acwr(loads, d)
        z48 = trimp_48h_z(loads, d)
        if acwr is None:
            n_acwr_kosong += 1
        if z48 is None:
            n_z48_kosong += 1
        hrv_z, sleep_z, stress_z, _ = _derived_z(conn, d.isoformat())
        p = day_point(d.isoformat(), acwr, z48,
                      hrv_z, sleep_z, stress_z)
        points.append(p)
        if i == 0:
            acwr_today = acwr
    apply_hysteresis(points)

    days_out = [{"date": p["date"], "x": p["x"], "y": p["y"],
                 "quadrant": p["quadrant"],
                 "quadrantLabel": p["quadrantLabel"],
                 "valid": p["valid"]} for p in points]
    today_p = points[-1]
    today = {"date": today_p["date"], "x": today_p["x"],
             "y": today_p["y"], "quadrant": today_p["quadrant"],
             "quadrantLabel": today_p["quadrantLabel"],
             "acwr": (round(acwr_today, 3)
                      if acwr_today is not None else None),
             "sleepDebtHours": debt}
    pattern = trajectory_pattern([p["quadrant"] for p in points])
    sub = sub_diagnosis(today_p["quadrant"], debt) \
        if today_p["valid"] else None
    # Gelombang 4 (D80-G; audit A-23/A-26): penanda cakupan jujur —
    # berapa hari jendela kronis yang data siangnya tidak lengkap,
    # dan rentang tanggal yang benar-benar punya label kesiapan.
    hari_parsial = None
    try:
        awal_kronis = (target - timedelta(days=27)).isoformat()
        hari_parsial = conn.execute(
            "SELECT COUNT(*) FROM completeness WHERE date"
            " BETWEEN ? AND ? AND status_siang IN"
            " ('PARSIAL', 'KOSONG')",
            (awal_kronis, target_iso)).fetchone()[0]
    except Exception:
        hari_parsial = None
    cakupan = None
    try:
        r = conn.execute(
            "SELECT MIN(date), MAX(date), COUNT(DISTINCT date)"
            " FROM derived_daily").fetchone()
        if r and r[0] is not None:
            cakupan = {"dari": r[0], "sampai": r[1],
                       "nHariValid": r[2]}
    except Exception:
        cakupan = None
    return {
        "target": target_iso,
        "acwr": today["acwr"],
        # Gelombang 4 (D80-G; audit A-17, FIX-3): label jujur saat
        # rasio beban belum bisa dihitung — bukan angka pengganti.
        "acwrFallback": acwr_today is None,
        "acwrMetode": "coupled-rolling",
        "acwrLabel": ("belum cukup data" if acwr_today is None
                      else None),
        "cakupanLabel": cakupan,
        "sleepDebtHours": debt,
        "trajectoryPattern": pattern,
        "trajectoryPatternLabel": PATTERN_LABELS[pattern],
        "subDiagnosis": sub,
        "subDiagnosisLabel": SUB_DIAGNOSIS_LABELS.get(sub),
        "aiPrescription": ai_prescription(sub, pattern, debt),
        "days": days_out,
        "today": today,
        "info": {"aktivitasTanpaHrDilewati": skipped,
                 "hariParsialKronis": hari_parsial,
                 "hariAcwrBelumCukup": n_acwr_kosong,
                 "hariZ48TidakTerdefinisi": n_z48_kosong},
    }
