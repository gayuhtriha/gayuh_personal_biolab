#!/usr/bin/env python3
"""Pembangun fixture hermetik v1 (SI-10, D136-G).

Membekukan payload Garmin NYATA dari raw store pipeline
(``raw/index.jsonl`` + ``raw/files/<sha256>.json``) untuk satu
jendela tanggal menjadi satu berkas fixture
``harness/fixtures/fixture_hermetik_v1.json`` yang dipakai lapisan
tes hermetik (``tests_hermetik.py``). Rekomendasi riset R&D pada
audit ulang sistem 2026-12-03 (W-01): putar-ulang payload tersimpan
dipilih daripada snapshot beku atau perekam HTTP eksternal.

Aturan pembekuan:
- Hanya entri indeks berstatus HTTP 200 yang dibaca.
- Per tanggal, entri dari pengambilan TERAKHIR (fetched_at terbesar)
  yang menang — mencerminkan payload paling segar yang pernah
  diterima pipeline untuk tanggal itu.
- Fixture menyimpan payload apa adanya (tanpa pemetaan ulang);
  pemetaan payload -> baris tetap dilakukan kode produksi
  (``backfill_history.fetch_chunk``) saat tes hermetik berjalan.
- Meta fixture mencatat jendela + sidik (sha256) setiap berkas
  sumber agar asal-usulnya dapat diperiksa ulang.

Pemakaian: python3 harness/bangun_fixture_hermetik.py
           [--mulai 2026-11-16] [--akhir 2026-11-29]
           [--keluaran harness/fixtures/fixture_hermetik_v1.json]
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOME = HERE.parent
RAW = HOME / "raw"

EP_DAILY = "/usersummary-service/v2/dailysummaries"
EP_SLEEP = "/sleep-service/sleep/dailySleepSummariesByDate"
EP_HRV = "/hrv-service/hrv/daily"


def _muat_indeks():
    entri = []
    for baris in (RAW / "index.jsonl").read_text(encoding="utf-8").splitlines():
        if baris.strip():
            entri.append(json.loads(baris))
    return [e for e in entri if e.get("http_status") == 200]


def _ambil_per_tanggal(entri, endpoint, mulai, akhir, kunci_tanggal, wadah):
    """Kumpulkan item payload per tanggal di dalam jendela; pengambilan
    terakhir menang. Mengembalikan {tanggal: item} + daftar sumber."""
    per_tanggal = {}
    sumber = {}
    cocok = [e for e in entri if e.get("endpoint", "").startswith(endpoint)]
    cocok.sort(key=lambda e: e.get("fetched_at") or "")
    for e in cocok:
        berkas = RAW / "files" / f"{e['sha256']}.json"
        if not berkas.exists():
            continue
        try:
            body = json.loads(berkas.read_text(encoding="utf-8"))
        except Exception:
            continue
        item_list = wadah(body)
        if not isinstance(item_list, list):
            continue
        for item in item_list:
            if not isinstance(item, dict):
                continue
            tgl = item.get(kunci_tanggal)
            if tgl and mulai <= tgl <= akhir:
                per_tanggal[tgl] = item
                sumber[tgl] = {"sha256": e["sha256"],
                               "fetched_at": e.get("fetched_at")}
    return per_tanggal, sumber


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--mulai", default="2026-11-16")
    ap.add_argument("--akhir", default="2026-11-29")
    ap.add_argument("--keluaran",
                    default=str(HERE / "fixtures" / "fixture_hermetik_v1.json"))
    a = ap.parse_args()
    entri = _muat_indeks()
    harian, src_h = _ambil_per_tanggal(
        entri, EP_DAILY, a.mulai, a.akhir, "calendarDate",
        lambda b: b.get("data") if isinstance(b, dict) else None)
    tidur, src_t = _ambil_per_tanggal(
        entri, EP_SLEEP, a.mulai, a.akhir, "calendarDate",
        lambda b: b if isinstance(b, list) else None)
    hrv, src_v = _ambil_per_tanggal(
        entri, EP_HRV, a.mulai, a.akhir, "calendarDate",
        lambda b: b.get("hrvSummaries") if isinstance(b, dict) else None)
    tanggal = sorted(harian)
    if not tanggal:
        print("GAGAL: tidak ada payload harian di jendela itu", file=sys.stderr)
        return 1
    fixture = {
        "meta": {
            "versi": 1,
            "dibangun_oleh": "harness/bangun_fixture_hermetik.py (SI-10, D136-G)",
            "sumber": "raw store garmin_base_graph (payload Garmin nyata, HTTP 200; per tanggal diambil dari pengambilan terakhir)",
            "jendela": {"mulai": a.mulai, "akhir": a.akhir},
            "cakupan": {
                "harian": sorted(harian), "tidur": sorted(tidur),
                "hrv": sorted(hrv)},
            "sidik_sumber": {"harian": src_h, "tidur": src_t, "hrv": src_v},
        },
        "daily": {"data": [harian[t] for t in tanggal]},
        "sleeps": [tidur[t] for t in sorted(tidur)],
        "hrv": {"hrvSummaries": [hrv[t] for t in sorted(hrv)]},
    }
    keluaran = Path(a.keluaran)
    keluaran.parent.mkdir(parents=True, exist_ok=True)
    teks = json.dumps(fixture, ensure_ascii=False, indent=1)
    keluaran.write_text(teks, encoding="utf-8")
    print(f"fixture tertulis: {keluaran} ({len(teks)} byte)")
    print(f"jendela {a.mulai}..{a.akhir}: harian {len(harian)} hari, "
          f"tidur {len(tidur)}, hrv {len(hrv)}")
    print("sha256 fixture:",
          hashlib.sha256(teks.encode("utf-8")).hexdigest())
    return 0


if __name__ == "__main__":
    sys.exit(main())
