#!/usr/bin/env python3
"""life_events — jurnal konteks harian (D36, Step 0.9).

Tabel `life_events` di history.db adalah fondasi pencatatan konteks
harian yang tidak dimiliki Garmin: sakit, perjalanan, kafein sore,
perasaan pagi (skala 1–5), dan seterusnya. Penulisan HANYA lewat
modul ini (CLI tervalidasi di bawah); Space meminta agen menjalankan
CLI ini (pola permintaan agen yang sama seperti Pengaturan).

Validasi (semua dari config blok `lifeEvents`, satu sumber
kebenaran — tanpa daftar preset hardcoded):
- tanggal: format YYYY-MM-DD dan tanggal kalender nyata.
- tipe_event: id preset di config (preset mana pun, termasuk
  catatan_bebas).
- perasaan_pagi (dan preset berskala lain): nilai_angka WAJIB dan
  harus di dalam [skalaMin, skalaMaks] config. Tipe lain:
  nilai_angka opsional (bila diberikan harus angka).
- kecualikan_baseline: default dari preset (kecualikanDefault)
  bila tidak disebut eksplisit.
- label: default label preset, boleh dioverride.
- sumber: default "cli".

Mesin baseline (baselines.py) mengecualikan tanggal ber-entri
kecualikan_baseline = 1 dari jendela 28 hari.
"""
import argparse
import json
import sqlite3
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")

COLUMNS = ("id", "tanggal", "tipe_event", "label", "nilai_angka",
           "catatan", "kecualikan_baseline", "sumber", "jam_mulai",
           "jam_selesai", "status_konfirmasi", "asal_pemicu",
           "created_at")
_EDITABLE = ("tanggal", "tipe_event", "label", "nilai_angka",
             "catatan", "kecualikan_baseline", "sumber", "jam_mulai",
             "jam_selesai", "status_konfirmasi", "asal_pemicu")

# SI-72 (D167-G): kolom tambahan logger konteks persepsi —
# waktu mulai/selesai hanya bila dinyatakan user, status
# konfirmasi berjenjang, dan asal pemicu pencatatan.
_KOLOM_TAMBAHAN = ("jam_mulai", "jam_selesai", "status_konfirmasi",
                   "asal_pemicu")
STATUS_KONFIRMASI_SAH = ("terkonfirmasi", "terima_langsung")


def ensure_table(conn):
    """Buat tabel life_events bila belum ada (DDL yang sama dengan
    yang dipasang ensure_integrity_schema di history_store) dan
    migrasikan kolom tambahan SI-72 pada tabel lama (ALTER TABLE
    ADD COLUMN untuk kolom yang belum ada — aditif, tidak
    mengubah baris yang sudah ada)."""
    if conn.row_factory is None:
        conn.row_factory = sqlite3.Row
    conn.execute(
        """CREATE TABLE IF NOT EXISTS life_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tanggal TEXT NOT NULL, tipe_event TEXT NOT NULL,
            label TEXT, nilai_angka REAL, catatan TEXT,
            kecualikan_baseline INTEGER NOT NULL DEFAULT 0,
            sumber TEXT, jam_mulai TEXT, jam_selesai TEXT,
            status_konfirmasi TEXT, asal_pemicu TEXT,
            created_at TEXT NOT NULL)""")
    ada = {r[1] for r in conn.execute(
        "PRAGMA table_info(life_events)")}
    for kolom in _KOLOM_TAMBAHAN:
        if kolom not in ada:
            conn.execute(
                f"ALTER TABLE life_events ADD COLUMN {kolom} TEXT")
    conn.commit()


def _validasi_jam(nama, jam):
    """Jam 'HH:MM' 24 jam atau None. ValueError selain itu."""
    if jam is None:
        return None
    if not isinstance(jam, str):
        raise ValueError(f"{nama} wajib string format HH:MM")
    bagian = jam.split(":")
    if len(bagian) != 2 or len(bagian[0]) != 2 \
            or len(bagian[1]) != 2 \
            or not bagian[0].isdigit() or not bagian[1].isdigit():
        raise ValueError(f"{nama} tidak sah (format HH:MM): {jam!r}")
    jj, mm = int(bagian[0]), int(bagian[1])
    if not (0 <= jj <= 23 and 0 <= mm <= 59):
        raise ValueError(f"{nama} di luar rentang 24 jam: {jam!r}")
    return jam


def _validasi_status_konfirmasi(status):
    if status is None:
        return None
    if status not in STATUS_KONFIRMASI_SAH:
        raise ValueError(
            f"status_konfirmasi tidak dikenal: {status!r} "
            f"(sah: {', '.join(STATUS_KONFIRMASI_SAH)})")
    return status


def _validasi_asal_pemicu(asal):
    if asal is None:
        return None
    if not isinstance(asal, str) or not asal.strip() \
            or len(asal) > 40:
        raise ValueError(
            "asal_pemicu wajib string pendek (maks 40 karakter)")
    return asal


def hitung_durasi_menit(jam_mulai, jam_selesai):
    """Durasi (menit) dihitung KODE dari jam mulai–selesai.
    None bila salah satu jam tidak ada. Selesai <= mulai dibaca
    melewati tengah malam (+24 jam) — kejadian semalam suntuk
    (lembur 21:00–01:00) memang begitu bentuknya."""
    if jam_mulai is None or jam_selesai is None:
        return None
    a = int(jam_mulai[:2]) * 60 + int(jam_mulai[3:])
    b = int(jam_selesai[:2]) * 60 + int(jam_selesai[3:])
    if b <= a:
        b += 24 * 60
    return b - a


def _presets(cfg):
    """Peta id -> preset dari config blok lifeEvents."""
    le = (cfg or {}).get("lifeEvents") or {}
    return {p["id"]: p for p in le.get("preset") or []
            if isinstance(p, dict) and p.get("id")}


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


def _validasi_nilai(preset, nilai_angka):
    """Kembalikan nilai_angka sebagai float/None atau lempar
    ValueError. Preset berskala (skalaMin/skalaMaks di config):
    nilai WAJIB dan di dalam rentang. Preset lain: opsional."""
    if nilai_angka is not None:
        if isinstance(nilai_angka, bool) \
                or not isinstance(nilai_angka, (int, float)):
            raise ValueError("nilai_angka harus angka")
        nilai_angka = float(nilai_angka)
    if "skalaMin" in preset and "skalaMaks" in preset:
        lo, hi = preset["skalaMin"], preset["skalaMaks"]
        if nilai_angka is None:
            raise ValueError(
                f"tipe {preset['id']} wajib nilai_angka "
                f"dalam skala {lo}–{hi}")
        if not (lo <= nilai_angka <= hi):
            raise ValueError(
                f"nilai_angka {nilai_angka} di luar skala "
                f"{lo}–{hi} untuk tipe {preset['id']}")
    return nilai_angka


def _row_to_dict(row):
    if row is None:
        return None
    d = {c: row[c] for c in COLUMNS}
    d["kecualikan_baseline"] = bool(d["kecualikan_baseline"])
    return d


def _get(conn, event_id):
    try:
        row = conn.execute(
            "SELECT * FROM life_events WHERE id = ?",
            (event_id,)).fetchone()
    except sqlite3.Error:
        return None
    return row


def tambah(conn, cfg, tanggal, tipe_event, label=None, nilai_angka=None,
           catatan=None, kecualikan_baseline=None, sumber=None,
           jam_mulai=None, jam_selesai=None, status_konfirmasi=None,
           asal_pemicu=None, now_iso=None):
    """Tambah satu entri tervalidasi. Mengembalikan dict entri baru
    (termasuk id). ValueError pada masukan tidak sah — tidak ada
    yang ditulis."""
    ensure_table(conn)
    presets = _presets(cfg)
    _validasi_tanggal(tanggal)
    preset = presets.get(tipe_event)
    if preset is None:
        raise ValueError(
            f"tipe_event tidak dikenal: {tipe_event!r} "
            f"(preset sah: {', '.join(sorted(presets))})")
    nilai_angka = _validasi_nilai(preset, nilai_angka)
    jam_mulai = _validasi_jam("jam_mulai", jam_mulai)
    jam_selesai = _validasi_jam("jam_selesai", jam_selesai)
    status_konfirmasi = _validasi_status_konfirmasi(status_konfirmasi)
    asal_pemicu = _validasi_asal_pemicu(asal_pemicu)
    if label is None:
        label = preset.get("label")
    if kecualikan_baseline is None:
        kecualikan_baseline = bool(preset.get("kecualikanDefault"))
    created_at = now_iso or datetime.now(JKT).isoformat()
    cur = conn.execute(
        "INSERT INTO life_events (tanggal, tipe_event, label,"
        " nilai_angka, catatan, kecualikan_baseline, sumber,"
        " jam_mulai, jam_selesai, status_konfirmasi, asal_pemicu,"
        " created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (tanggal, tipe_event, label, nilai_angka, catatan,
         1 if kecualikan_baseline else 0, sumber or "cli",
         jam_mulai, jam_selesai, status_konfirmasi, asal_pemicu,
         created_at))
    conn.commit()
    return _row_to_dict(_get(conn, cur.lastrowid))


def edit(conn, cfg, event_id, **fields):
    """Ubah hanya field yang diberikan pada entri `event_id`;
    baris hasil edit divalidasi utuh (mis. mengganti tipe menjadi
    perasaan_pagi tanpa nilai skala yang sah ditolak).
    Mengembalikan dict entri sesudah edit; ValueError bila id tidak
    ada, field tidak dikenal, atau hasil edit tidak sah."""
    ensure_table(conn)
    row = _get(conn, event_id)
    if row is None:
        raise ValueError(f"life_event id {event_id} tidak ditemukan")
    asing = set(fields) - set(_EDITABLE)
    if asing:
        raise ValueError(f"field tidak bisa diedit: {sorted(asing)}")
    if not fields:
        raise ValueError("tidak ada field yang diubah")
    merged = {c: row[c] for c in COLUMNS}
    merged.update(fields)
    presets = _presets(cfg)
    _validasi_tanggal(merged["tanggal"])
    preset = presets.get(merged["tipe_event"])
    if preset is None:
        raise ValueError(
            f"tipe_event tidak dikenal: {merged['tipe_event']!r}")
    merged["nilai_angka"] = _validasi_nilai(preset, merged["nilai_angka"])
    merged["jam_mulai"] = _validasi_jam("jam_mulai",
                                         merged.get("jam_mulai"))
    merged["jam_selesai"] = _validasi_jam("jam_selesai",
                                           merged.get("jam_selesai"))
    merged["status_konfirmasi"] = _validasi_status_konfirmasi(
        merged.get("status_konfirmasi"))
    merged["asal_pemicu"] = _validasi_asal_pemicu(
        merged.get("asal_pemicu"))
    sets = ", ".join(f"{k} = ?" for k in fields)
    vals = []
    for k in fields:
        v = merged[k]
        if k == "kecualikan_baseline":
            v = 1 if v else 0
        vals.append(v)
    conn.execute(f"UPDATE life_events SET {sets} WHERE id = ?",
                 (*vals, event_id))
    conn.commit()
    return _row_to_dict(_get(conn, event_id))


def hapus(conn, event_id):
    """Hapus entri by id. True bila ada yang terhapus."""
    ensure_table(conn)
    cur = conn.execute("DELETE FROM life_events WHERE id = ?",
                       (event_id,))
    conn.commit()
    return cur.rowcount > 0


def daftar(conn, dari=None, sampai=None):
    """Daftar entri, urut tanggal lalu id. Filter rentang tanggal
    inklusif (dari/sampai boleh None = tanpa batas)."""
    ensure_table(conn)
    if dari is not None:
        _validasi_tanggal(dari)
    if sampai is not None:
        _validasi_tanggal(sampai)
    sql = "SELECT * FROM life_events"
    cond, params = [], []
    if dari is not None:
        cond.append("tanggal >= ?")
        params.append(dari)
    if sampai is not None:
        cond.append("tanggal <= ?")
        params.append(sampai)
    if cond:
        sql += " WHERE " + " AND ".join(cond)
    sql += " ORDER BY tanggal, id"
    return [_row_to_dict(r) for r in conn.execute(sql, params)]


def tanggal_dikecualikan(conn, dari, sampai):
    """Tanggal unik terurut dalam [dari, sampai] yang punya entri
    kecualikan_baseline = 1. Toleran: tabel belum ada -> []."""
    try:
        rows = conn.execute(
            "SELECT DISTINCT tanggal FROM life_events"
            " WHERE kecualikan_baseline = 1"
            " AND tanggal >= ? AND tanggal <= ? ORDER BY tanggal",
            (dari, sampai)).fetchall()
    except sqlite3.Error:
        return []
    return [r[0] for r in rows]


# ---------------- CLI ----------------

def _load_cfg():
    import config_store
    return config_store.read_config()


def _connect():
    import history_store
    conn = history_store.connect()
    conn.row_factory = sqlite3.Row
    return conn


def _parse_kecualikan(raw):
    if raw is None:
        return None
    return raw == "ya"


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CLI life_events tervalidasi (D36, Step 0.9)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_t = sub.add_parser("tambah", help="tambah entri baru")
    p_t.add_argument("--tanggal", required=True)
    p_t.add_argument("--tipe", required=True)
    p_t.add_argument("--label")
    p_t.add_argument("--nilai", type=float)
    p_t.add_argument("--catatan")
    p_t.add_argument("--kecualikan-baseline", choices=("ya", "tidak"))
    p_t.add_argument("--sumber")
    p_t.add_argument("--jam-mulai")
    p_t.add_argument("--jam-selesai")
    p_t.add_argument("--status-konfirmasi",
                     choices=STATUS_KONFIRMASI_SAH)
    p_t.add_argument("--asal-pemicu")

    p_e = sub.add_parser("edit", help="ubah field entri yang ada")
    p_e.add_argument("id", type=int)
    p_e.add_argument("--tanggal")
    p_e.add_argument("--tipe")
    p_e.add_argument("--label")
    p_e.add_argument("--nilai", type=float)
    p_e.add_argument("--catatan")
    p_e.add_argument("--kecualikan-baseline", choices=("ya", "tidak"))
    p_e.add_argument("--sumber")
    p_e.add_argument("--jam-mulai")
    p_e.add_argument("--jam-selesai")
    p_e.add_argument("--status-konfirmasi",
                     choices=STATUS_KONFIRMASI_SAH)
    p_e.add_argument("--asal-pemicu")

    p_h = sub.add_parser("hapus", help="hapus entri by id")
    p_h.add_argument("id", type=int)

    p_d = sub.add_parser("daftar", help="daftar entri per rentang")
    p_d.add_argument("--dari")
    p_d.add_argument("--sampai")

    args = ap.parse_args(argv)
    conn = _connect()
    try:
        if args.cmd == "tambah":
            out = tambah(
                conn, _load_cfg(), args.tanggal, args.tipe,
                label=args.label, nilai_angka=args.nilai,
                catatan=args.catatan,
                kecualikan_baseline=_parse_kecualikan(
                    args.kecualikan_baseline),
                sumber=args.sumber,
                jam_mulai=args.jam_mulai, jam_selesai=args.jam_selesai,
                status_konfirmasi=args.status_konfirmasi,
                asal_pemicu=args.asal_pemicu)
        elif args.cmd == "edit":
            fields = {}
            if args.tanggal is not None:
                fields["tanggal"] = args.tanggal
            if args.tipe is not None:
                fields["tipe_event"] = args.tipe
            if args.label is not None:
                fields["label"] = args.label
            if args.nilai is not None:
                fields["nilai_angka"] = args.nilai
            if args.catatan is not None:
                fields["catatan"] = args.catatan
            if args.kecualikan_baseline is not None:
                fields["kecualikan_baseline"] = _parse_kecualikan(
                    args.kecualikan_baseline)
            if args.sumber is not None:
                fields["sumber"] = args.sumber
            if args.jam_mulai is not None:
                fields["jam_mulai"] = args.jam_mulai
            if args.jam_selesai is not None:
                fields["jam_selesai"] = args.jam_selesai
            if args.status_konfirmasi is not None:
                fields["status_konfirmasi"] = args.status_konfirmasi
            if args.asal_pemicu is not None:
                fields["asal_pemicu"] = args.asal_pemicu
            out = edit(conn, _load_cfg(), args.id, **fields)
        elif args.cmd == "hapus":
            out = {"id": args.id, "terhapus": hapus(conn, args.id)}
        else:  # daftar
            out = daftar(conn, dari=args.dari, sampai=args.sampai)
    except ValueError as e:
        print(json.dumps({"ok": False, "error": str(e)},
                         ensure_ascii=False))
        return 1
    finally:
        conn.close()
    print(json.dumps({"ok": True, "hasil": out}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
