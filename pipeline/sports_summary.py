#!/usr/bin/env python3
"""Ringkasan olahraga 7 hari — blok `sportsSummary7d` (D41,
Step v1.0).

Dihitung dari tabel `activities` history.db (non-tombstone) untuk
7 hari kalender terakhir termasuk tanggal target:

- totalSessions, totalDurationMinutes (jumlah menit per aktivitas
  yang dibulatkan — total & per cabang konsisten), dan
  totalDistanceKm (2 desimal).
- bySport: per kategori config olahraga (sportKey = id kategori,
  label) — count, totalMinutes, dan days = label hari kejadian
  unik terurut Sen..Min.
- activities: terurut terbaru dulu; dateLabel "Sen, 24 Nov";
  timeRange "19:34–23:02" dari start_local + durasi;
  distanceKm null bila jarak 0/absen; avgPace "M:SS/km" hanya
  untuk kategori berbasis jarak (lari_jalan, trail_running,
  jalan_kaki) dengan distance > 0, selain itu null.
- hrZonesPct: persen waktu per zona HR dari seri detail
  aktivitas. Struktur payload raw /details TERLEBIH DULU dibaca
  dari raw tersimpan (bukan tebakan): `metricDescriptors`
  [{metricsIndex, key}] memetakan posisi nilai pada
  `activityDetailMetrics` [{metrics: [...]}]; seri yang dipakai
  `directHeartRate` (bpm) dengan bobot durasi antar-sampel dari
  `directTimestamp` (epoch ms) bila tersedia — sampel terakhir
  memakai interval sebelumnya — dan bobot sama bila timestamp
  tidak ada. Zona berbasis % hrMaks config: Z1 < 60, Z2 60–<70,
  Z3 70–<80, Z4 80–<90, Z5 >= 90. Persen integer diselaraskan
  metode sisa-terbesar agar berjumlah tepat 100 bila ada sampel
  sah; null bila detail/sampel tidak tersedia. Sampel HR
  None/<= 0 dibuang (bukan bacaan sah).
- aiInsight: 1–2 kalimat deterministik menghubungkan volume &
  jadwal latihan 7 hari dengan acwr + kuadran hari target dari
  blok physicalStrainNeuralRecovery (dihitung lebih dulu oleh
  build_snapshot).

Semua angka dihitung kode di sini; Space hanya merender.
"""
import json
from datetime import date, datetime, timedelta
from pathlib import Path

WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul",
                "Agu", "Sep", "Okt", "Nov", "Des"]
PACE_KEYS = ("lari_jalan", "trail_running", "jalan_kaki")
ZONE_KEYS = ("z1", "z2", "z3", "z4", "z5")


def kategori_for(type_key, cfg):
    """Petakan typeKey aktivitas -> (id, label) dari config
    olahraga.kategori (aturan yang sama dengan
    build_snapshot.kategori_for, D28): entri yang daftar types-nya
    memuat type_key menang; fallback entri 'lainnya'."""
    kats = ((cfg or {}).get("olahraga") or {}).get("kategori") or []
    fallback = None
    for k in kats:
        if k.get("id") == "lainnya":
            fallback = k
        if type_key and type_key in (k.get("types") or []):
            return k.get("id"), k.get("label")
    if fallback is not None:
        return fallback.get("id"), fallback.get("label")
    return "lainnya", "Aktivitas Lainnya"


def _fmt_pace(duration_s, distance_m):
    """"M:SS/km" dari durasi & jarak; None bila tak terdefinisi."""
    if not duration_s or not distance_m or distance_m <= 0:
        return None
    total = int(round(duration_s / (distance_m / 1000.0)))
    return f"{total // 60}:{total % 60:02d}/km"


def _zone_of(hr, hr_maks):
    pct = hr / hr_maks * 100.0
    if pct < 60:
        return 0
    if pct < 70:
        return 1
    if pct < 80:
        return 2
    if pct < 90:
        return 3
    return 4


def hr_zones_from_payload(payload, hr_maks):
    """hrZonesPct {z1..z5} integer (jumlah tepat 100) dari satu
    payload raw /details; None bila seri HR tidak tersedia/tidak
    ada sampel sah. Lihat docstring modul untuk struktur payload
    terverifikasi + aturan bobotnya."""
    if not isinstance(payload, dict) or not hr_maks:
        return None
    idx = {}
    for d in payload.get("metricDescriptors") or []:
        if isinstance(d, dict) and d.get("key"):
            idx[d["key"]] = d.get("metricsIndex")
    hi = idx.get("directHeartRate")
    if hi is None:
        return None
    ti = idx.get("directTimestamp")
    rows = payload.get("activityDetailMetrics") or []
    samples = []
    for r in rows:
        m = (r or {}).get("metrics") or []
        hr = m[hi] if hi < len(m) else None
        if hr is None or hr <= 0:
            continue
        ts = m[ti] if ti is not None and ti < len(m) else None
        samples.append((ts, float(hr)))
    if not samples:
        return None
    weights = []
    if all(s[0] is not None for s in samples) and len(samples) > 1:
        diffs = [(samples[i + 1][0] - samples[i][0]) / 1000.0
                 for i in range(len(samples) - 1)]
        diffs = [d if d and d > 0 else None for d in diffs]
        valid = [d for d in diffs if d]
        last = valid[-1] if valid else 1.0
        weights = [d if d else last for d in diffs] + [last]
    else:
        weights = [1.0] * len(samples)
    total = sum(weights)
    if total <= 0:
        return None
    raw = [0.0] * 5
    for (_, hr), w in zip(samples, weights):
        raw[_zone_of(hr, hr_maks)] += w
    pct = [x / total * 100.0 for x in raw]
    # Integer metode sisa-terbesar: jumlah tepat 100.
    out = [int(x) for x in pct]
    sisa = 100 - sum(out)
    urut = sorted(range(5), key=lambda i: pct[i] - out[i],
                  reverse=True)
    for i in urut[:sisa]:
        out[i] += 1
    return {ZONE_KEYS[i]: out[i] for i in range(5)}


def _load_detail_payload(conn, raw_dir, activity_id):
    """Payload raw /details TERBARU satu aktivitas dari tabel
    raw_responses + berkas raw content-addressed; None bila
    belum pernah tersimpan."""
    try:
        row = conn.execute(
            "SELECT file FROM raw_responses WHERE endpoint = ?"
            " AND http_status = 200 ORDER BY id DESC LIMIT 1",
            (f"/activity-service/activity/{activity_id}/details",)
        ).fetchone()
    except Exception:
        return None
    if not row or not row[0]:
        return None
    path = Path(raw_dir) / row[0]
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


# Gelombang 4 (D81-G): padanan awam label status kesiapan
# (Inggris, terkunci di blok strain) untuk teks aiInsight.
PADANAN_STATUS = {
    "Primed": "siap beraktivitas penuh",
    "Mechanical Fatigue": "otot lelah, saraf sudah pulih",
    "Neural Drag": "saraf lelah, otot relatif segar",
    "Redline": "beban dan kelelahan sama-sama tinggi",
}


def _status_teks(quad):
    pad = PADANAN_STATUS.get(quad)
    return f"{quad} ({pad})" if pad else quad


def _ai_insight(total_sessions, total_minutes, n_days, strain):
    """1–2 kalimat: volume + jadwal 7 hari dihubungkan ke acwr &
    kuadran neuralRecovery hari target (blok strain)."""
    if total_sessions == 0:
        return ("Tidak ada sesi olahraga tercatat dalam 7 hari "
                "terakhir, jadi beban latihanmu sedang berada di "
                "titik terendah dan tubuhmu punya ruang pemulihan "
                "yang luas.")
    acwr = (strain or {}).get("acwr")
    today = (strain or {}).get("today") or {}
    quad = _status_teks(today.get("quadrantLabel")
                         or "belum terbaca")
    first = (f"Dalam 7 hari terakhir ada {total_sessions} sesi "
             f"latihan ({total_minutes} menit) tersebar di "
             f"{n_days} hari.")
    if acwr is None:
        second = (f"Status pemulihan saraf hari ini terbaca "
                  f"{quad}; sesuaikan intensitas berikutnya dengan "
                  f"kondisi itu.")
    elif acwr < 0.8:
        second = (f"ACWR {_fmt_acwr(acwr)} menunjukkan beban akut "
                  f"di bawah kebiasaan kronismu dan status "
                  f"pemulihan saraf hari ini {quad}, jadi ada "
                  f"ruang untuk menambah beban secara bertahap.")
    elif acwr <= 1.3:
        second = (f"ACWR {_fmt_acwr(acwr)} berada dalam kisaran "
                  f"kebiasaan kronismu dan status pemulihan saraf "
                  f"hari ini {quad}, jadi ritme latihanmu saat "
                  f"ini terjaga seimbang.")
    else:
        second = (f"ACWR {_fmt_acwr(acwr)} berada di atas "
                  f"kebiasaan kronismu dan status pemulihan "
                  f"saraf hari ini {quad}, jadi waspadai akumulasi "
                  f"kelelahan dalam beberapa hari ke depan.")
    return f"{first} {second}"


def _fmt_acwr(acwr):
    """ACWR untuk narasi: 2 desimal, koma desimal Indonesia."""
    return f"{acwr:.2f}".replace(".", ",")


def compute_block(conn, cfg, target_iso, strain_block=None,
                  raw_dir=None):
    """Blok snapshot `sportsSummary7d` (D41) untuk 7 hari kalender
    terakhir termasuk tanggal target."""
    target = date.fromisoformat(target_iso)
    start = target - timedelta(days=6)
    hr_maks = ((cfg or {}).get("pribadi") or {}).get("hrMaks") or 195
    if raw_dir is None:
        import history_store
        raw_dir = history_store.GARMIN_HOME / "raw"
    try:
        rows = conn.execute(
            "SELECT id, name, type, start_local, duration_seconds,"
            " distance_meters, avg_hr, max_hr FROM activities"
            " WHERE substr(start_local, 1, 10) BETWEEN ? AND ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " AND tombstoned_at IS NULL"
            " ORDER BY start_local DESC",
            (start.isoformat(), target.isoformat())).fetchall()
    except Exception:
        rows = conn.execute(
            "SELECT id, name, type, start_local, duration_seconds,"
            " distance_meters, avg_hr, max_hr FROM activities"
            " WHERE substr(start_local, 1, 10) BETWEEN ? AND ?"
            " AND COALESCE(deleted_in_garmin, 0) = 0"
            " ORDER BY start_local DESC",
            (start.isoformat(), target.isoformat())).fetchall()

    activities = []
    by_sport = {}
    sport_order = []
    total_minutes = 0
    total_distance_m = 0.0
    days_seen = set()
    for (aid, name, typ, start_local, dur_s, dist_m,
         avg_hr, max_hr) in rows:
        kid, klabel = kategori_for(typ, cfg)
        mulai = datetime.fromisoformat(start_local)
        selesai = mulai + timedelta(seconds=dur_s or 0)
        dur_min = int(round((dur_s or 0) / 60.0))
        total_minutes += dur_min
        if dist_m:
            total_distance_m += dist_m
        days_seen.add(mulai.date().isoformat())
        dist_km = (round(dist_m / 1000.0, 2)
                   if dist_m else None)
        activities.append({
            "id": aid, "sportKey": kid, "title": name,
            "dateLabel": (f"{WEEKDAY_LABELS[mulai.weekday()]}, "
                          f"{mulai.day} "
                          f"{MONTH_LABELS[mulai.month - 1]}"),
            "timeRange": (f"{mulai:%H:%M}–{selesai:%H:%M}"),
            "durationMinutes": dur_min,
            "distanceKm": dist_km,
            "avgPace": (_fmt_pace(dur_s, dist_m)
                        if kid in PACE_KEYS else None),
            "avgHr": avg_hr, "maxHr": max_hr,
            "hrZonesPct": hr_zones_from_payload(
                _load_detail_payload(conn, raw_dir, aid), hr_maks),
        })
        if kid not in by_sport:
            by_sport[kid] = {"sportKey": kid, "label": klabel,
                             "count": 0, "totalMinutes": 0,
                             "_days": set()}
            sport_order.append(kid)
        agg = by_sport[kid]
        agg["count"] += 1
        agg["totalMinutes"] += dur_min
        agg["_days"].add(mulai.weekday())
    by_list = []
    for kid in sport_order:
        agg = by_sport[kid]
        by_list.append({
            "sportKey": agg["sportKey"], "label": agg["label"],
            "count": agg["count"],
            "totalMinutes": agg["totalMinutes"],
            "days": [WEEKDAY_LABELS[w] for w in sorted(agg["_days"])],
        })
    return {
        "target": target_iso,
        "totalSessions": len(activities),
        "totalDurationMinutes": total_minutes,
        "totalDistanceKm": round(total_distance_m / 1000.0, 2),
        "bySport": by_list,
        "activities": activities,
        "aiInsight": _ai_insight(len(activities), total_minutes,
                                 len(days_seen), strain_block),
    }
