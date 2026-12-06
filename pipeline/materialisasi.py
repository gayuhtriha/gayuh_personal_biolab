#!/usr/bin/env python3
"""materialisasi.py — materialisasi inkremental derived_daily
(WP-6, R-DEV-08, D175-G).

Maksud awam: hasil hitung per hari yang sudah FINAL (tidak akan
berubah lagi menurut aturan finalitas D21) disimpan sekali sebagai
muatan jadi (payload — bongkahan data hasil hitung) di tabel
`derived_daily` — tabel yang sama dengan baseline M0 (D32), kini
dengan kolom module_id / formula_version / payload_json dari
migrasi WP-6. Hari FINAL dibaca dari muatan tersimpan itu; hanya
hari SEMENTARA yang dihitung ulang, lalu muatannya disimpan saat
hari itu menjadi final atau isinya berubah.

Modul materialisasi (module_id):
- "harian"     : baris daily tanggal itu apa adanya (angka kunci
                 harian: langkah, detak istirahat, HRV, tidur,
                 stres, Body Battery, respirasi, provenans).
- "baselines"  : baris baseline M0 tanggal itu dari derived_daily
                 (metric hrv/rhr/tidur/stres/respirasi: nilai,
                 patokan, simpangan kokoh, skor-z, posisi, status).
- "kelengkapan": baris status kelengkapan tanggal itu (status
                 malam/siang + besaran pemakaian jam).

FORMULA_VERSION menandai versi bentuk muatan; muatan tersimpan
dengan versi berbeda dianggap basi dan dihitung ulang.

Fungsi kunci:
- hitung_payload(conn, tanggal)  -> {module_id: payload} dihitung
  segar dari tabel sumber (jalur hitung penuh).
- materialisasi_hari_final(conn) -> upsert muatan untuk semua
  tanggal FINAL; mengembalikan hitungan {hari, modul, ditulis}.
- baca_hari_final(conn, tanggal) -> muatan tersimpan tanggal FINAL
  (None bila tanggal bukan FINAL / belum termaterialisasi).
- verifikasi_kesetaraan(conn, tanggal_list) -> bandingkan muatan
  tersimpan vs hitung segar per modul; {dibandingkan, beda, rincian}.
"""
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

FORMULA_VERSION = "wp6-v1"
MODULES = ("harian", "baselines", "kelengkapan")
JKT = ZoneInfo("Asia/Jakarta")

# Metrik baseline M0 yang menjadi isi modul "baselines".
_METRIK_BASELINE = ("hrv", "rhr", "tidur", "stres", "respirasi")


def _now_iso():
    return datetime.now(JKT).isoformat()


def _baris_dict(cur):
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def hitung_payload(conn, tanggal):
    """Hitung segar muatan ketiga modul untuk satu tanggal dari
    tabel sumber. Modul yang datanya tidak ada -> None."""
    out = {}
    cur = conn.execute("SELECT * FROM daily WHERE date = ?",
                       (tanggal,))
    rows = _baris_dict(cur)
    out["harian"] = rows[0] if rows else None
    cur = conn.execute(
        "SELECT metric, baseline, sd_robust, rentang_bawah,"
        " rentang_atas, n_valid, nilai, z_score, posisi, status"
        " FROM derived_daily WHERE date = ? AND metric IN"
        " ('hrv', 'rhr', 'tidur', 'stres', 'respirasi')"
        " ORDER BY metric", (tanggal,))
    brow = _baris_dict(cur)
    out["baselines"] = brow if brow else None
    cur = conn.execute("SELECT * FROM completeness WHERE date = ?",
                       (tanggal,))
    rows = _baris_dict(cur)
    out["kelengkapan"] = rows[0] if rows else None
    return out


def _upsert_modul(conn, tanggal, module_id, payload, now_iso):
    conn.execute(
        "INSERT INTO derived_daily (date, metric, module_id,"
        " formula_version, payload_json, computed_at) VALUES"
        " (?, ?, ?, ?, ?, ?)"
        " ON CONFLICT(date, metric) DO UPDATE SET"
        " module_id = excluded.module_id,"
        " formula_version = excluded.formula_version,"
        " payload_json = excluded.payload_json,"
        " computed_at = excluded.computed_at",
        (tanggal, f"mat:{module_id}", module_id, FORMULA_VERSION,
         json.dumps(payload, ensure_ascii=False, sort_keys=True,
                    default=str) if payload is not None else None,
         now_iso))


def _pastikan_kolom_derived(conn):
    """Tambahkan kolom materialisasi ke derived_daily bila
    belum ada (DDL sama persis dengan migrasi WP-6 di
    db_migrations) — tabel yang dibuat baselines pada basis
    data baru belum memuatnya, dan migrasi hanya menyentuh
    tabel yang sudah ada saat ia dijalankan."""
    dcols = {r[1] for r in conn.execute(
        "PRAGMA table_info(derived_daily)")}
    if not dcols:
        return
    for kolom in ("module_id", "formula_version", "payload_json"):
        if kolom not in dcols:
            conn.execute(
                f"ALTER TABLE derived_daily ADD COLUMN {kolom} TEXT")


def materialisasi_hari_final(conn, now_iso=None):
    """Upsert muatan semua tanggal berstatus FINAL. Tanggal
    SEMENTARA tidak disentuh (mereka dihitung ulang jalur biasa).
    Mengembalikan {hari, modul, ditulis} — 'ditulis' menghitung
    baris yang isi/version-nya benar-benar berubah."""
    now_iso = now_iso or _now_iso()
    _pastikan_kolom_derived(conn)
    finals = [r[0] for r in conn.execute(
        "SELECT date FROM date_finality WHERE status = 'FINAL'"
        " ORDER BY date")]
    ditulis = 0
    for tanggal in finals:
        payloads = hitung_payload(conn, tanggal)
        for module_id in MODULES:
            metric = f"mat:{module_id}"
            lama = conn.execute(
                "SELECT payload_json, formula_version FROM"
                " derived_daily WHERE date = ? AND metric = ?",
                (tanggal, metric)).fetchone()
            baru_json = (
                json.dumps(payloads[module_id], ensure_ascii=False,
                           sort_keys=True, default=str)
                if payloads[module_id] is not None else None)
            if (lama is None or lama[0] != baru_json
                    or lama[1] != FORMULA_VERSION):
                _upsert_modul(conn, tanggal, module_id,
                              payloads[module_id], now_iso)
                ditulis += 1
    conn.commit()
    return {"hari": len(finals), "modul": len(MODULES),
            "ditulis": ditulis}


def baca_hari_final(conn, tanggal):
    """Muatan termaterialisasi satu tanggal FINAL; None bila
    tanggal itu bukan FINAL atau belum termaterialisasi / versi
    muatannya basi."""
    st = conn.execute(
        "SELECT status FROM date_finality WHERE date = ?",
        (tanggal,)).fetchone()
    if not st or st[0] != "FINAL":
        return None
    out = {}
    for module_id in MODULES:
        row = conn.execute(
            "SELECT payload_json, formula_version FROM derived_daily"
            " WHERE date = ? AND metric = ?",
            (tanggal, f"mat:{module_id}")).fetchone()
        if row is None or row[1] != FORMULA_VERSION:
            return None
        out[module_id] = (json.loads(row[0])
                          if row[0] is not None else None)
    return out


def verifikasi_kesetaraan(conn, tanggal_list=None):
    """Bukti kesetaraan jalur materialisasi: untuk tiap tanggal
    FINAL pada sampel, muatan tersimpan dibandingkan persis dengan
    hitung segar per modul. Mengembalikan {hari, modulDibandingkan,
    beda, rincianBeda}."""
    if tanggal_list is None:
        tanggal_list = [r[0] for r in conn.execute(
            "SELECT date FROM date_finality WHERE status = 'FINAL'"
            " ORDER BY date")]
    beda = []
    n_modul = 0
    for tanggal in tanggal_list:
        tersimpan = baca_hari_final(conn, tanggal)
        segar = hitung_payload(conn, tanggal)
        for module_id in MODULES:
            n_modul += 1
            a = tersimpan.get(module_id) if tersimpan else None
            b = segar.get(module_id)
            if json.dumps(a, sort_keys=True, default=str) != \
                    json.dumps(b, sort_keys=True, default=str):
                beda.append({"tanggal": tanggal,
                             "module_id": module_id})
    return {"hari": len(tanggal_list), "modulDibandingkan": n_modul,
            "beda": len(beda), "rincianBeda": beda[:20]}


if __name__ == "__main__":
    import history_store
    conn = history_store.connect()
    if "--verifikasi" in sys.argv:
        print(json.dumps(verifikasi_kesetaraan(conn),
                         ensure_ascii=False, indent=1))
    else:
        print(json.dumps(materialisasi_hari_final(conn),
                         ensure_ascii=False, indent=1))
    conn.close()
