#!/usr/bin/env python3
"""laporan_pasca_sinkron.py — regenerasi otomatis laporan PDF
sesudah promosi snapshot (D183-G Bagian 1(c)).

Maksud awam: setiap kali sinkron LULUS dan snapshot baru sudah
terbit, tiga laporan PDF resmi (Laporan 7 Hari, Laporan Sebulan,
Ringkasan Dokter) dibuat ulang dari data terbaru, supaya berkas
yang disajikan aplikasi selalu sesegar sinkron terakhir — tanpa
ada yang perlu memintanya secara terpisah.

Kontrak gagal-lunak MURNI:
- Fungsi utama modul ini TIDAK PERNAH melempar pengecualian ke
  pemanggil dan TIDAK PERNAH mengubah status/gate/exitCode run
  sinkron. Kegagalan regenerasi hanya tercatat sebagai sub-objek
  bernama "laporan" di sync_status.json (ditulis pemanggil dari
  dict yang dikembalikan fungsi ini).
- Tiap format dicoba sendiri-sendiri: satu format gagal tidak
  membatalkan format lain.

Cara kerja: report_engine.py dijalankan sebagai subprocess
(tanpa shell) satu panggilan per format:
    python report_engine.py --jenis {mingguan,bulanan,klinis}
        --tanggal <hari ini Asia/Jakarta>
        --keluaran docs/laporan_contoh/<Awalan>_<tanggal>.pdf
--tanggal adalah tanggal PEMBUATAN; batas data (hari lengkap
terakhir = kemarin) dihitung report_engine sendiri, dan penunjuk
docs/laporan_contoh/laporan_terbaru.json diperbarui oleh
report_engine sendiri sesudah tiap PDF jadi. Modul ini hanya
membaca penunjuk itu sesudah semua format jalan untuk mengambil
data_sampai (dan sync_id bila penunjuk sudah memuatnya).

CLI mandiri (uji manual):
  python3 laporan_pasca_sinkron.py   -> cetak dict ringkasan JSON
"""
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
MESIN_LAPORAN = HERE / "report_engine.py"
FOLDER_KELUARAN = HERE / "docs" / "laporan_contoh"
ZONA = ZoneInfo("Asia/Jakarta")
# Batas waktu per format: pembuatan satu PDF normalnya hitungan
# detik; 300 detik memberi ruang mesin lambat tanpa menggantung
# run sinkron tanpa batas.
BATAS_WAKTU_DETIK = 300

# jenis -> awalan nama berkas (konvensi yang sama dengan
# AWALAN_BERKAS di report_engine: <Awalan>_<tgl-buat>.pdf).
FORMAT_LAPORAN = {
    "mingguan": "Laporan_Mingguan",
    "bulanan": "Laporan_Bulanan",
    "klinis": "Doctor_Brief",
}


def _alasan_ringkas(proc):
    """Alasan gagal ringkas dari proses yang selesai non-nol:
    potongan akhir keluaran (stderr didahulukan), maks 300 char."""
    teks = ((proc.stderr or "") or (proc.stdout or "")).strip()
    if teks:
        return teks[-300:]
    return f"report_engine keluar dengan kode {proc.returncode}"


def _jalankan_satu_format(jenis, awalan, tanggal, folder):
    """Jalankan report_engine untuk satu format. Mengembalikan
    dict {sukses, berkas, byte, alasan}; tidak pernah melempar."""
    keluaran = folder / f"{awalan}_{tanggal}.pdf"
    argv = [sys.executable, str(MESIN_LAPORAN),
            "--jenis", jenis, "--tanggal", tanggal,
            "--keluaran", str(keluaran)]
    try:
        proc = subprocess.run(argv, capture_output=True, text=True,
                              timeout=BATAS_WAKTU_DETIK,
                              cwd=str(HERE))
    except subprocess.TimeoutExpired:
        return {"sukses": False, "berkas": keluaran.name,
                "byte": None,
                "alasan": (f"batas waktu {BATAS_WAKTU_DETIK} detik "
                           "terlampaui")}
    except Exception as e:  # mis. berkas mesin tidak ditemukan
        return {"sukses": False, "berkas": keluaran.name,
                "byte": None,
                "alasan": f"{type(e).__name__}: {e}"[:300]}
    if proc.returncode == 0 and keluaran.exists():
        try:
            ukuran = keluaran.stat().st_size
        except OSError:
            ukuran = None
        return {"sukses": True, "berkas": keluaran.name,
                "byte": ukuran, "alasan": None}
    return {"sukses": False, "berkas": keluaran.name, "byte": None,
            "alasan": _alasan_ringkas(proc)}


def _baca_penunjuk(folder):
    """(data_sampai, sync_id) dari laporan_terbaru.json sesudah
    regenerasi; (None, None) bila penunjuk tak terbaca. Ketiga
    format memakai batas data yang sama, jadi nilai pertama yang
    ditemukan dipakai; sync_id dibaca bila penunjuk sudah
    memuatnya (medan itu ditambahkan bertahap di report_engine)."""
    try:
        data = json.loads(
            (folder / "laporan_terbaru.json").read_text(
                encoding="utf-8"))
    except Exception:
        return None, None
    if not isinstance(data, dict):
        return None, None
    data_sampai = None
    sync_id = None
    for jenis in FORMAT_LAPORAN:
        entri = data.get(jenis)
        if isinstance(entri, dict):
            if data_sampai is None and entri.get("data_sampai"):
                data_sampai = entri["data_sampai"]
            if sync_id is None and entri.get("sync_id") is not None:
                sync_id = entri["sync_id"]
    return data_sampai, sync_id


def regenerasi_laporan_pasca_promosi(tanggal=None, folder_keluaran=None):
    """Regenerasi tiga laporan PDF resmi untuk tanggal pembuatan
    `tanggal` (YYYY-MM-DD; bawaan: hari ini Asia/Jakarta) ke
    `folder_keluaran` (bawaan: docs/laporan_contoh/).

    Mengembalikan dict ringkasan untuk dicatat pemanggil sebagai
    sub-objek "laporan" di sync_status.json:
        {dicoba: True, sukses: bool, tanggal: str,
         per_format: {jenis: {sukses, berkas, byte, alasan}},
         data_sampai: str|None, sync_id: <dari penunjuk>|None}
    sukses=True hanya bila ketiga format berhasil. Fungsi ini
    TIDAK PERNAH melempar: pengecualian apa pun ditelan dan
    dilaporkan lewat dict (gagal-lunak murni)."""
    try:
        tgl = tanggal or datetime.now(ZONA).date().isoformat()
        folder = (Path(folder_keluaran) if folder_keluaran
                  else FOLDER_KELUARAN)
        folder.mkdir(parents=True, exist_ok=True)
        per_format = {}
        for jenis, awalan in FORMAT_LAPORAN.items():
            per_format[jenis] = _jalankan_satu_format(
                jenis, awalan, tgl, folder)
        data_sampai, sync_id = _baca_penunjuk(folder)
        return {
            "dicoba": True,
            "sukses": all(v["sukses"] for v in per_format.values()),
            "tanggal": tgl,
            "per_format": per_format,
            "data_sampai": data_sampai,
            "sync_id": sync_id,
        }
    except Exception as e:
        return {"dicoba": True, "sukses": False, "tanggal": tanggal,
                "per_format": {}, "data_sampai": None, "sync_id": None,
                "alasan": f"{type(e).__name__}: {e}"[:300]}


if __name__ == "__main__":
    print(json.dumps(regenerasi_laporan_pasca_promosi(),
                     ensure_ascii=False, indent=2))
