#!/usr/bin/env python3
"""payload_drift_detector.py — pemantau perubahan bentuk payload
mentah Garmin (WP-6, D175-G).

Maksud awam: API Garmin bisa diam-diam menambah/menghapus field
(kolom data) pada responsnya. Detektor ini membandingkan himpunan
field (nama kolom JSON, diratakan dengan titik untuk objek
bersarang) per endpoint antara pengambilan terbaru dan pengambilan
sebelumnya untuk tanggal data yang sama / rentang terdekat, lalu
melaporkan field yang MUNCUL atau HILANG sebagai catatan informatif
di sync_status.json (kunci `catatan`, jalur yang sama dengan
catatan T136(f)) — TIDAK PERNAH menggagalkan sinkron.

Sumber data: raw/index.jsonl + berkas raw/ (content-addressed).
Per endpoint dipilih dua pengambilan berbeda-terbaru untuk tanggal
data yang tumpang-tindih; bila tidak ada pasangan yang sebanding,
endpoint itu dilewati dengan jujur.

CLI:
  python3 payload_drift_detector.py           -> laporan JSON
  python3 payload_drift_detector.py --catat   -> + tulis catatan
                                                 ke sync_status.json
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))


def ratakan_field(obj, awalan="", kedalaman=0):
    """Himpunan nama field JSON yang diratakan (objek bersarang
    digabung dengan titik; isi larik diambil dari elemen pertamanya
    yang berupa objek)."""
    out = set()
    if kedalaman > 4:
        return out
    if isinstance(obj, dict):
        for k, v in obj.items():
            nama = f"{awalan}.{k}" if awalan else k
            out.add(nama)
            out |= ratakan_field(v, nama, kedalaman + 1)
    elif isinstance(obj, list):
        for v in obj:
            if isinstance(v, (dict, list)):
                out |= ratakan_field(v, awalan, kedalaman + 1)
                break
    return out


def _muat_indeks(raw_dir):
    idx = Path(raw_dir) / "index.jsonl"
    entri = []
    if not idx.exists():
        return entri
    for line in idx.read_text(encoding="utf-8").splitlines():
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("file") and e.get("endpoint"):
            entri.append(e)
    return entri


def bandingkan_payload(baru, lama):
    """(muncul, hilang) antara dua payload JSON mentah."""
    f_baru = ratakan_field(baru)
    f_lama = ratakan_field(lama)
    return sorted(f_baru - f_lama), sorted(f_lama - f_baru)


def deteksi(raw_dir):
    """Deteksi drift per endpoint dari simpanan raw. Mengembalikan
    {endpoint: {muncul, hilang, dari, sampai}} hanya untuk endpoint
    yang berubah; endpoint tanpa pasangan sebanding dilewati."""
    entri = _muat_indeks(raw_dir)
    per_endpoint = {}
    for e in entri:
        per_endpoint.setdefault(e["endpoint"], []).append(e)
    temuan = {}
    for ep, daftar in per_endpoint.items():
        # urutkan menurut waktu ambil; ambil dua berkas berbeda
        # paling baru dengan data_start yang sama bila bisa.
        daftar = sorted(daftar, key=lambda x: x.get("fetched_at", ""))
        kandidat = []
        seen_files = set()
        for e in reversed(daftar):
            if e["file"] in seen_files:
                continue
            seen_files.add(e["file"])
            kandidat.append(e)
            if len(kandidat) >= 6:
                break
        pasangan = None
        for i in range(len(kandidat)):
            for j in range(i + 1, len(kandidat)):
                if (kandidat[i].get("data_start")
                        == kandidat[j].get("data_start")):
                    pasangan = (kandidat[i], kandidat[j])
                    break
            if pasangan:
                break
        if pasangan is None and len(kandidat) >= 2:
            pasangan = (kandidat[0], kandidat[1])
        if pasangan is None:
            continue
        e_baru, e_lama = pasangan
        try:
            baru = json.loads(
                (Path(raw_dir) / e_baru["file"]).read_text(
                    encoding="utf-8"))
            lama = json.loads(
                (Path(raw_dir) / e_lama["file"]).read_text(
                    encoding="utf-8"))
        except (OSError, ValueError):
            continue
        muncul, hilang = bandingkan_payload(baru, lama)
        if muncul or hilang:
            temuan[ep] = {
                "muncul": muncul, "hilang": hilang,
                "dibandingkan": {
                    "baru": e_baru.get("fetched_at"),
                    "lama": e_lama.get("fetched_at"),
                    "data_start": e_baru.get("data_start")}}
    return temuan


def teks_catatan(temuan):
    """Satu baris catatan informatif per endpoint berubah."""
    baris = []
    for ep in sorted(temuan):
        t = temuan[ep]
        bagian = []
        if t["muncul"]:
            bagian.append("muncul: " + ", ".join(t["muncul"][:8]))
        if t["hilang"]:
            bagian.append("hilang: " + ", ".join(t["hilang"][:8]))
        baris.append(
            f"Drift payload {ep} — " + "; ".join(bagian)
            + " (informatif, tidak memengaruhi gerbang)")
    return baris


def catat_ke_sync_status(temuan, status_path):
    """Tambahkan catatan drift ke kunci `catatan` sync_status.json
    (jalur informatif T136(f)); tidak menyentuh kunci lain dan
    tidak pernah melempar keluar (gagal-lunak)."""
    try:
        p = Path(status_path)
        data = json.loads(p.read_text(encoding="utf-8"))
        catatan = data.get("catatan")
        if not isinstance(catatan, list):
            catatan = []
        for b in teks_catatan(temuan):
            if b not in catatan:
                catatan.append(b)
        data["catatan"] = catatan
        p.write_text(json.dumps(data, ensure_ascii=False, indent=1),
                     encoding="utf-8")
        return True
    except Exception:
        return False


if __name__ == "__main__":
    import history_store
    raw_dir = history_store.GARMIN_HOME / "raw"
    temuan = deteksi(raw_dir)
    print(json.dumps(temuan, ensure_ascii=False, indent=1))
    if "--catat" in sys.argv:
        ok = catat_ke_sync_status(
            temuan, history_store.GARMIN_HOME / "sync_status.json")
        print(f"catatan sync_status: {'tertulis' if ok else 'gagal-lunak'}")
