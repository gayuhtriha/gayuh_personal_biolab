#!/usr/bin/env python3
"""CLI rekam medis MCU / hasil lab tervalidasi (D47, Step 0.10).

Satu-satunya jalur tulis ke tabel `health_records` di history.db
(pola D36): Space TIDAK menulis langsung — ia mengirim permintaan
lewat aksi markHealthRecordRequest dengan payload
{records: [...], confirmed: true} SESUDAH pratinjau yang dapat
disunting dan konfirmasi eksplisit pengguna; agen menerapkan
permintaan itu saat run sinkron lewat modul ini.

Validasi ketat:
- tanggal: tanggal kalender sah format YYYY-MM-DD;
- kategori/parameter: teks wajib, panjang wajar;
- nilai_angka: numerik (int/float, bukan bool/string) bila
  diberikan; minimal satu dari nilai_angka / nilai_teks wajib;
- rujukan_min <= rujukan_maks bila keduanya diberikan;
- flag ∈ {normal, tinggi, rendah, perhatian}; bila tidak
  diberikan, diturunkan dari nilai_angka terhadap rujukan:
  < min -> rendah, > maks -> tinggi, di dalam -> normal; tanpa
  nilai atau tanpa rujukan -> None (tidak dinilai).

Perintah: tambah / edit / hapus / daftar / ringkasan. Keluaran
JSON {ok, hasil} atau {ok: false, error} (pola life_events.py).
"""
import argparse
import json
import sqlite3
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")
COLUMNS = ["id", "tanggal", "kategori", "parameter", "nilai_angka",
           "nilai_teks", "satuan", "rujukan_min", "rujukan_maks",
           "flag", "catatan", "sumber", "created_at"]
FLAGS = ("normal", "tinggi", "rendah", "perhatian")
_BATAS = {"kategori": 60, "parameter": 80, "nilai_teks": 200,
          "satuan": 24, "catatan": 500, "sumber": 60}


def ensure_table(conn):
    import history_store
    history_store.ensure_integrity_schema(conn)


def _validasi_tanggal(tanggal):
    if not isinstance(tanggal, str):
        raise ValueError("tanggal wajib string format YYYY-MM-DD")
    try:
        d = date.fromisoformat(tanggal)
    except ValueError:
        raise ValueError(
            f"tanggal tidak sah (format YYYY-MM-DD): {tanggal!r}")
    if d.isoformat() != tanggal:
        raise ValueError(
            f"tanggal tidak sah (format YYYY-MM-DD): {tanggal!r}")
    return tanggal


def _validasi_teks(nama, nilai, wajib=False):
    if nilai is None:
        if wajib:
            raise ValueError(f"{nama} wajib diisi")
        return None
    if not isinstance(nilai, str):
        raise ValueError(f"{nama} harus teks")
    nilai = nilai.strip()
    if wajib and not nilai:
        raise ValueError(f"{nama} wajib diisi")
    if len(nilai) > _BATAS[nama]:
        raise ValueError(
            f"{nama} terlalu panjang (maks {_BATAS[nama]} karakter)")
    return nilai or None


def _validasi_angka(nama, nilai):
    if nilai is None:
        return None
    if isinstance(nilai, bool) \
            or not isinstance(nilai, (int, float)):
        raise ValueError(f"{nama} harus angka")
    return float(nilai)


def turunkan_flag(nilai_angka, rujukan_min, rujukan_maks):
    """Flag turunan dari nilai terhadap rentang rujukan. None
    bila tidak dapat dinilai (tanpa nilai, atau nilai ada tetapi
    kedua rujukan kosong)."""
    if nilai_angka is None:
        return None
    if rujukan_min is None and rujukan_maks is None:
        return None
    if rujukan_min is not None and nilai_angka < rujukan_min:
        return "rendah"
    if rujukan_maks is not None and nilai_angka > rujukan_maks:
        return "tinggi"
    return "normal"


def _validasi_flag(flag):
    if flag is None:
        return None
    if flag not in FLAGS:
        raise ValueError(
            f"flag tidak sah: {flag!r} (pilihan: "
            f"{', '.join(FLAGS)})")
    return flag


def validasi_record(data):
    """Validasi + bersihkan satu dict record (tanpa id/created_at).
    Mengembalikan dict bersih; ValueError pada masukan tidak sah.
    Dipakai tambah/edit DAN validator payload permohonan Space."""
    if not isinstance(data, dict):
        raise ValueError("record harus objek")
    out = {
        "tanggal": _validasi_tanggal(data.get("tanggal")),
        "kategori": _validasi_teks(
            "kategori", data.get("kategori"), wajib=True),
        "parameter": _validasi_teks(
            "parameter", data.get("parameter"), wajib=True),
        "nilai_angka": _validasi_angka(
            "nilai_angka", data.get("nilai_angka")),
        "nilai_teks": _validasi_teks(
            "nilai_teks", data.get("nilai_teks")),
        "satuan": _validasi_teks("satuan", data.get("satuan")),
        "rujukan_min": _validasi_angka(
            "rujukan_min", data.get("rujukan_min")),
        "rujukan_maks": _validasi_angka(
            "rujukan_maks", data.get("rujukan_maks")),
        "flag": _validasi_flag(data.get("flag")),
        "catatan": _validasi_teks("catatan", data.get("catatan")),
        "sumber": _validasi_teks("sumber", data.get("sumber")),
    }
    if out["nilai_angka"] is None and out["nilai_teks"] is None:
        raise ValueError(
            "record wajib memiliki nilai_angka atau nilai_teks")
    if out["rujukan_min"] is not None \
            and out["rujukan_maks"] is not None \
            and out["rujukan_min"] > out["rujukan_maks"]:
        raise ValueError("rujukan_min tidak boleh > rujukan_maks")
    if out["flag"] is None:
        out["flag"] = turunkan_flag(
            out["nilai_angka"], out["rujukan_min"],
            out["rujukan_maks"])
    return out


def validasi_payload_permohonan(payload):
    """Validator kontrak markHealthRecordRequest (D47): payload
    WAJIB {records: [record, ...], confirmed: true}. Tanpa
    konfirmasi eksplisit pengguna sesudah pratinjau, permohonan
    DITOLAK. Mengembalikan daftar record bersih."""
    if not isinstance(payload, dict):
        raise ValueError("payload permohonan harus objek")
    if payload.get("confirmed") is not True:
        raise ValueError(
            "permohonan ditolak: konfirmasi eksplisit pengguna "
            "(confirmed: true) wajib sesudah pratinjau")
    records = payload.get("records")
    if not isinstance(records, list) or not records:
        raise ValueError(
            "permohonan ditolak: records kosong — tidak ada yang "
            "disimpan")
    return [validasi_record(r) for r in records]


def _row_to_dict(row):
    if row is None:
        return None
    return {c: row[c] for c in COLUMNS}


def _get(conn, record_id):
    try:
        return conn.execute(
            "SELECT * FROM health_records WHERE id = ?",
            (record_id,)).fetchone()
    except sqlite3.Error:
        return None


def tambah(conn, tanggal, kategori, parameter, nilai_angka=None,
           nilai_teks=None, satuan=None, rujukan_min=None,
           rujukan_maks=None, flag=None, catatan=None, sumber=None,
           now_iso=None):
    """Tambah satu record tervalidasi. Mengembalikan dict record
    baru (termasuk id). ValueError pada masukan tidak sah — tidak
    ada yang ditulis."""
    ensure_table(conn)
    bersih = validasi_record({
        "tanggal": tanggal, "kategori": kategori,
        "parameter": parameter, "nilai_angka": nilai_angka,
        "nilai_teks": nilai_teks, "satuan": satuan,
        "rujukan_min": rujukan_min, "rujukan_maks": rujukan_maks,
        "flag": flag, "catatan": catatan, "sumber": sumber})
    created = now_iso or datetime.now(JKT).isoformat()
    cur = conn.execute(
        "INSERT INTO health_records (tanggal, kategori, parameter,"
        " nilai_angka, nilai_teks, satuan, rujukan_min,"
        " rujukan_maks, flag, catatan, sumber, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (bersih["tanggal"], bersih["kategori"], bersih["parameter"],
         bersih["nilai_angka"], bersih["nilai_teks"],
         bersih["satuan"], bersih["rujukan_min"],
         bersih["rujukan_maks"], bersih["flag"], bersih["catatan"],
         bersih["sumber"], created))
    conn.commit()
    return _row_to_dict(_get(conn, cur.lastrowid))


def edit(conn, record_id, **fields):
    """Ubah field record yang ada (validasi atas gabungan lama +
    baru). Flag diturunkan ulang bila nilai/rujukan berubah dan
    flag tidak diberikan eksplisit. ValueError bila id tidak ada
    atau masukan tidak sah."""
    ensure_table(conn)
    lama = _get(conn, record_id)
    if lama is None:
        raise ValueError(f"record id {record_id} tidak ditemukan")
    gabung = _row_to_dict(lama)
    for k, v in fields.items():
        if k in ("id", "created_at"):
            raise ValueError(f"field {k} tidak dapat diubah")
        if k not in gabung:
            raise ValueError(f"field tidak dikenal: {k}")
        gabung[k] = v
    if "flag" not in fields:
        gabung["flag"] = None  # turunkan ulang dari gabungan
    bersih = validasi_record(gabung)
    conn.execute(
        "UPDATE health_records SET tanggal = ?, kategori = ?,"
        " parameter = ?, nilai_angka = ?, nilai_teks = ?,"
        " satuan = ?, rujukan_min = ?, rujukan_maks = ?,"
        " flag = ?, catatan = ?, sumber = ? WHERE id = ?",
        (bersih["tanggal"], bersih["kategori"], bersih["parameter"],
         bersih["nilai_angka"], bersih["nilai_teks"],
         bersih["satuan"], bersih["rujukan_min"],
         bersih["rujukan_maks"], bersih["flag"], bersih["catatan"],
         bersih["sumber"], record_id))
    conn.commit()
    return _row_to_dict(_get(conn, record_id))


def hapus(conn, record_id):
    ensure_table(conn)
    cur = conn.execute(
        "DELETE FROM health_records WHERE id = ?", (record_id,))
    conn.commit()
    return cur.rowcount > 0


def daftar(conn, dari=None, sampai=None, parameter=None,
           maks=200):
    """Daftar record terurut terbaru dulu (tanggal desc, id
    desc), dibatasi `maks` baris."""
    ensure_table(conn)
    sql = "SELECT * FROM health_records WHERE 1 = 1"
    params = []
    if dari is not None:
        _validasi_tanggal(dari)
        sql += " AND tanggal >= ?"
        params.append(dari)
    if sampai is not None:
        _validasi_tanggal(sampai)
        sql += " AND tanggal <= ?"
        params.append(sampai)
    if parameter is not None:
        sql += " AND parameter LIKE ?"
        params.append(f"%{parameter}%")
    sql += " ORDER BY tanggal DESC, id DESC LIMIT ?"
    params.append(int(maks))
    return [_row_to_dict(r) for r in conn.execute(sql, params)]


def ringkasan(conn):
    """Ringkasan: jumlah record, daftar di luar rentang rujukan
    (flag != normal & bukan None), dan parameter yang tercatat."""
    rows = daftar(conn, maks=100000)
    luar = [{
        "parameter": r["parameter"], "tanggal": r["tanggal"],
        "nilaiAngka": r["nilai_angka"], "satuan": r["satuan"],
        "flag": r["flag"]}
        for r in rows
        if r["flag"] is not None and r["flag"] != "normal"]
    return {
        "jumlah": len(rows),
        "luarRujukan": luar,
        "parameterTercatat": sorted({r["parameter"] for r in rows}),
    }


def ringkasan_trajektori(conn, cfg=None):
    """WP-9 (D179-G): trajektori klinis MCU — setiap tanggal
    pemeriksaan diikat ke ringkasan wearable 30 & 90 hari
    SEBELUM tanggal lab (median detak istirahat, median HRV,
    median SRI, rata-rata jam tidur, rata-rata TRIMP mingguan,
    CTL akhir), dan delta longitudinal biomarker vs kebiasaan
    wearable bila pemeriksaan >= 2. Hitungan sepenuhnya milik
    FP-07 (plugins/trajektori_klinis_mcu.py) — modul ini hanya
    mendelegasikan agar jendela pra-MCU menjadi bagian resmi
    jalur rekam medis; tidak ada rumus yang disalin ke sini."""
    from plugins import trajektori_klinis_mcu as _fp07
    return _fp07.compute_block(conn, cfg=cfg)


def _connect():
    import history_store
    conn = history_store.connect()
    conn.row_factory = sqlite3.Row
    return conn


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CLI health_records tervalidasi (D47, "
                    "Step 0.10)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_t = sub.add_parser("tambah", help="tambah record baru")
    p_t.add_argument("--tanggal", required=True)
    p_t.add_argument("--kategori", required=True)
    p_t.add_argument("--parameter", required=True)
    p_t.add_argument("--nilai", type=float)
    p_t.add_argument("--nilai-teks")
    p_t.add_argument("--satuan")
    p_t.add_argument("--rujukan-min", type=float)
    p_t.add_argument("--rujukan-maks", type=float)
    p_t.add_argument("--flag", choices=FLAGS)
    p_t.add_argument("--catatan")
    p_t.add_argument("--sumber")

    p_e = sub.add_parser("edit", help="ubah field record yang ada")
    p_e.add_argument("id", type=int)
    p_e.add_argument("--tanggal")
    p_e.add_argument("--kategori")
    p_e.add_argument("--parameter")
    p_e.add_argument("--nilai", type=float)
    p_e.add_argument("--nilai-teks")
    p_e.add_argument("--satuan")
    p_e.add_argument("--rujukan-min", type=float)
    p_e.add_argument("--rujukan-maks", type=float)
    p_e.add_argument("--flag", choices=FLAGS)
    p_e.add_argument("--catatan")
    p_e.add_argument("--sumber")

    p_h = sub.add_parser("hapus", help="hapus record by id")
    p_h.add_argument("id", type=int)

    p_d = sub.add_parser("daftar", help="daftar record")
    p_d.add_argument("--dari")
    p_d.add_argument("--sampai")
    p_d.add_argument("--parameter")

    sub.add_parser("ringkasan", help="ringkasan rekam medis")

    sub.add_parser(
        "trajektori",
        help="trajektori klinis MCU (FP-07): jendela wearable "
             "30/90 hari pra-pemeriksaan + delta longitudinal")

    args = ap.parse_args(argv)
    conn = _connect()
    try:
        if args.cmd == "tambah":
            out = tambah(
                conn, args.tanggal, args.kategori, args.parameter,
                nilai_angka=args.nilai, nilai_teks=args.nilai_teks,
                satuan=args.satuan, rujukan_min=args.rujukan_min,
                rujukan_maks=args.rujukan_maks, flag=args.flag,
                catatan=args.catatan, sumber=args.sumber)
        elif args.cmd == "edit":
            fields = {}
            for attr, kunci in (
                    ("tanggal", "tanggal"), ("kategori", "kategori"),
                    ("parameter", "parameter"),
                    ("nilai", "nilai_angka"),
                    ("nilai_teks", "nilai_teks"),
                    ("satuan", "satuan"),
                    ("rujukan_min", "rujukan_min"),
                    ("rujukan_maks", "rujukan_maks"),
                    ("flag", "flag"), ("catatan", "catatan"),
                    ("sumber", "sumber")):
                v = getattr(args, attr)
                if v is not None:
                    fields[kunci] = v
            out = edit(conn, args.id, **fields)
        elif args.cmd == "hapus":
            out = {"id": args.id, "terhapus": hapus(conn, args.id)}
        elif args.cmd == "daftar":
            out = daftar(conn, dari=args.dari, sampai=args.sampai,
                         parameter=args.parameter)
        elif args.cmd == "trajektori":
            out = ringkasan_trajektori(conn)
        else:  # ringkasan
            out = ringkasan(conn)
    except ValueError as e:
        print(json.dumps({"ok": False, "error": str(e)},
                         ensure_ascii=False))
        return 1
    finally:
        conn.close()
    print(json.dumps({"ok": True, "hasil": out},
                     ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
