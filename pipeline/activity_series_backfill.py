#!/usr/bin/env python3
"""Backfill seri rincian aktivitas ke tabel activity_series
(Usulan agen ke-10 081, D94-G).

LATAR: analisis zona detak pasca-olahraga hanya bisa dihitung
bila seri rincian aktivitas (titik detak selama aktivitas)
tersedia. Selama ini seri hanya hidup di blok activityDetails
snapshot, dan build hanya mengambil rincian untuk 10 aktivitas
terbaru — aktivitas yang keluar dari jendela itu kehilangan
serinya walaupun payload rincian mentahnya sebenarnya pernah
diambil dan masih tersimpan lokal.

Skrip ini mengisi tabel activity_series (history_store) dari
dua sumber LOKAL saja, tanpa memanggil API sama sekali:
1. Blok activityDetails snapshot.json terbit saat ini
   (sumber "snapshot") — seri persis yang sudah dibulatkan D31
   dan sudah diterbitkan, jadi zona yang sudah terbit tidak
   berubah nilainya.
2. Payload mentah lokal raw_responses + raw/files untuk
   endpoint /activity-service/activity/{id}/details, fetch
   TERAKHIR per aktivitas (sumber "raw-lokal"), diurai dengan
   logika descriptor yang sama seperti build_snapshot dan
   dibulatkan dengan aturan D31 yang sama.

Semantik pengisian: ISI-ONLY per aktivitas. Aktivitas yang
sudah punya baris di activity_series TIDAK ditimpa (sumber
yang lebih dulu masuk menang; build berikutnya menyegarkan
lewat jalurnya sendiri dengan sumber "build"). Aktivitas yang
payload rinciannya memang tidak pernah tersimpan lokal TIDAK
diisi — ketiadaannya dinyatakan apa adanya di laporan, bukan
dikarang. Skrip idempoten: jalan kedua menghasilkan 0 isian
baru.

Pemakaian: `python3 activity_series_backfill.py` -> laporan
JSON {terisi per sumber, daftar id terisi, cakupan akhir,
daftar aktivitas basis data yang tetap tanpa seri}.
"""
import json
import re
import sqlite3
import sys
from pathlib import Path

GARMIN_HOME = Path(__file__).resolve().parent

_POLA_EP = re.compile(r"^/activity-service/activity/(\d+)/details$")


def urai_payload_details(det):
    """Urai payload /details mentah menjadi seri titik persis
    bentuk blok activityDetails snapshot — logika descriptor
    yang sama seperti build_snapshot (pick per metricDescriptors)
    lalu pembulatan D31 yang sama. Mengembalikan list titik."""
    from build_snapshot import round_activity_details
    desc = {d["key"]: d["metricsIndex"]
            for d in det.get("metricDescriptors", [])}

    def pick(row, *keys):
        for k in keys:
            if k in desc and row[desc[k]] is not None:
                return row[desc[k]]
        return None

    pts = []
    for row in det.get("activityDetailMetrics", []) or []:
        m = row.get("metrics", [])
        if not m:
            continue
        pts.append({
            "dist": pick(m, "sumDistance"),
            "hr": pick(m, "directHeartRate"),
            "speed": pick(m, "directSpeed"),
            "elev": pick(m, "directElevation"),
            "cadence": pick(m, "directRunCadence",
                             "directDoubleCadence"),
            "power": pick(m, "directPower"),
        })
    wadah = {"x": {"series": pts}}
    round_activity_details(wadah)
    return wadah["x"]["series"]


def seri_dari_snapshot(snap):
    """{str(activity_id): series} dari blok activityDetails
    snapshot — hanya entri sehat yang punya seri."""
    out = {}
    for aid, det in (snap.get("activityDetails") or {}).items():
        if isinstance(det, dict) and det.get("series"):
            out[str(aid)] = det["series"]
    return out


def seri_dari_raw(conn, raw_dir):
    """{str(activity_id): series} dari payload mentah lokal:
    baris raw_responses TERAKHIR (fetched_at terbesar) per
    endpoint /details, berkasnya dibaca dari raw_dir. Berkas
    hilang/rusak -> aktivitas dilewati (dicatat pemanggil lewat
    selisih daftar), tidak dikarang."""
    out = {}
    try:
        rows = conn.execute(
            "SELECT endpoint, file, fetched_at FROM raw_responses"
            " WHERE endpoint LIKE"
            " '/activity-service/activity/%/details'"
            " ORDER BY fetched_at").fetchall()
    except sqlite3.Error:
        return out
    terakhir = {}
    for ep, berkas, _fa in rows:
        m = _POLA_EP.match(ep or "")
        if m:
            terakhir[m.group(1)] = berkas
    for aid, berkas in terakhir.items():
        path = raw_dir / (berkas or "")
        try:
            det = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        pts = urai_payload_details(det)
        if pts:
            out[str(aid)] = pts
    return out


def apply_backfill(conn, snap, raw_dir, diperbarui_pada):
    """Isi activity_series dari snapshot lalu raw lokal
    (ISI-ONLY). Mengembalikan laporan hitungan + daftar id."""
    import history_store as hs
    sudah = set(hs.muat_activity_series(conn).keys())
    laporan = {"dariSnapshot": [], "dariRaw": []}
    for aid, pts in seri_dari_snapshot(snap).items():
        if aid in sudah:
            continue
        if hs.upsert_activity_series(conn, aid, pts, "snapshot",
                                     diperbarui_pada):
            laporan["dariSnapshot"].append(aid)
            sudah.add(aid)
    for aid, pts in seri_dari_raw(conn, raw_dir).items():
        if aid in sudah:
            continue
        if hs.upsert_activity_series(conn, aid, pts, "raw-lokal",
                                     diperbarui_pada):
            laporan["dariRaw"].append(aid)
            sudah.add(aid)
    conn.commit()
    return laporan


def main():
    import history_store as hs
    snap_path = GARMIN_HOME / "snapshot.json"
    snap = json.loads(snap_path.read_text(encoding="utf-8"))
    conn = hs.connect()
    try:
        laporan = apply_backfill(conn, snap, GARMIN_HOME / "raw",
                                 snap.get("asOf"))
        tersimpan = hs.muat_activity_series(conn)
        semua_id = [str(r[0]) for r in conn.execute(
            "SELECT id FROM activities"
            " WHERE COALESCE(deleted_in_garmin, 0) = 0")]
        # Aktivitas yang hanya ada di blok snapshot (belum
        # tersimpan di basis data) ikut dihitung cakupannya.
        for a in snap.get("activities") or []:
            if a.get("id") is not None \
                    and str(a["id"]) not in semua_id:
                semua_id.append(str(a["id"]))
        tanpa = sorted(set(semua_id) - set(tersimpan.keys()),
                       key=lambda x: int(x))
        print(json.dumps({
            "terisiDariSnapshot": sorted(laporan["dariSnapshot"],
                                         key=lambda x: int(x)),
            "terisiDariRaw": sorted(laporan["dariRaw"],
                                    key=lambda x: int(x)),
            "cakupanAkhir": {
                "aktivitasDikenal": len(semua_id),
                "punyaSeriTersimpan": len(tersimpan)},
            "tetapTanpaSeri": tanpa,
        }, ensure_ascii=False, indent=2))
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
