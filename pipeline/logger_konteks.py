#!/usr/bin/env python3
"""logger_konteks — Logger Konteks Persepsi (SI-72, D167-G).

Pintu masuk teks bebas chat AI ke simpanan konteks SATU-satunya
proyek, tabel `life_events` di history.db (lihat life_events.py).
User bercerita konteks hari ini dalam bahasa sehari-hari; AI chat
menyaring & mengklasifikasikan; modul ini adalah jalur tulis
tervalidasi di belakangnya — ia TIDAK mengklasifikasi sendiri
(klasifikasi adalah pekerjaan AI chat di bawah protokol
SI-72/SI-73), ia menegakkan kontraknya:

- Taksonomi 10 kelas riset Logger Konteks (dokumen
  RISET_LOGGER_KONTEKS_CHAT_2026-12-04.md) memetakan ke preset
  `life_events` semaksimal mungkin; pasangan (kelas, preset)
  di luar peta DITOLAK.
- Disiplin konfirmasi berjenjang menurut konsekuensi:
  Jenjang 1 (gejala_badan, obat_suplemen) — entri hanya boleh
  tersimpan dengan status "terkonfirmasi" (konfirmasi eksplisit
  user). Bukti SI-73: precision ekstraksi gejala_badan 0,78
  (tidak lulus ambang 90%) sehingga jenjang ini WAJIB, dan
  obat_suplemen tetap Jenjang 1 walau lulus ambang 90% pada
  korpus SI-73 — perubahan jenjang obat adalah keputusan
  tercatat tersendiri, tidak diubah diam-diam (catatan registri
  SI-72 ronde D167-G).
  Jenjang 2 (kelas deskriptif + perasaan_pagi) — simpan
  langsung dengan status "terima_langsung" + struk yang selalu
  terlihat di chat; koreksi satu kata mengubah entri yang sama.
  Jenjang 3 (teks samar) adalah perilaku percakapan (bertanya,
  maksimal satu pertanyaan), bukan properti simpanan.
- Waktu mulai/selesai hanya bila dinyatakan user; durasi
  DIHITUNG KODE (life_events.hitung_durasi_menit). Bila user
  menyebut durasi DAN memberi jam, dan hitungan kode berbeda
  > 15 menit dari yang disebut, penulisan DITOLAK dengan
  KonflikDurasi — selisih ditanyakan, tidak dipilih diam-diam.
  Durasi yang disebut tanpa jam hidup di teks asli + label
  (kata user), tidak menjadi angka terstruktur.
- Intensitas selalu kata user (di `label`), tidak pernah
  diangkakan modul ini; teks asli utuh di `catatan`.
- "Bobot pengaruh" AI tidak dikenal modul ini: tidak ada field
  bobot, tidak ada angka versi model yang disimpan sebagai
  fakta. Prior AI hanya mengatur antrean hitung di substrat
  bayangan (SI-74), di luar modul ini.
- Usulan yang DITOLAK user dicatat ke
  docs/learning/LOGGER_USULAN_DITOLAK.jsonl (di luar
  life_events) sebagai bahan kalibrasi pengusul (aturan SI-48
  yang terserap SI-72).

KOREKSI DALAM SELANG WAKTU (tambahan skop user 2026-12-04
12:48, D167-G): user dapat mengedit & menghapus entri logger.
Jendela koreksi BEBAS = entri berumur < JENDELA_BEBAS_JAM
(48 jam) sejak dibuat DAN belum terkonsumsi sinkron (belum
masuk snapshot terbitan mana pun). Di luar jendela bebas,
edit/hapus TETAP BOLEH (hak hapus user tidak dikunci) tetapi
peristiwa koreksinya ditandai fase "sesudah_jendela" dan —
bila sudah terkonsumsi — perubahan hanya berlaku mulai
sinkron berikutnya, karena snapshot/baseline yang sudah
terbit tidak ditulis ulang. Setiap edit/hapus tercatat di
tabel `logger_koreksi` (kapan, entri mana, jenis perubahan);
untuk hapus, log TIDAK menyalin isi entri (label/catatan
tidak dipertahankan) — yang tercatat hanya metadata
(entri_id, tanggal, tipe) + fase. Entri terhapus hilang dari
simpanan aktif sehingga tidak dikonsumsi hitungan berikutnya
(baseline, SI-74, SI-75 membaca life_events apa adanya).

CLI (dipakai agen untuk jalur permintaan Space, pola yang
sama seperti life_events.py):
    python3 logger_konteks.py simpan --kelas perjalanan \
        --tanggal 2026-12-04 --label "perjalanan darat" \
        --jam-mulai 05:00 --jam-selesai 11:00 \
        --catatan "teks asli user" --status terima_langsung
    python3 logger_konteks.py tolak --kelas gejala_badan \
        --tanggal 2026-12-04 --teks "..." --alasan "dibatalkan user"
    python3 logger_konteks.py koreksi-edit 12 --label "..."
    python3 logger_konteks.py koreksi-hapus 12
    python3 logger_konteks.py jendela 12
"""
import argparse
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import life_events

JKT = ZoneInfo("Asia/Jakarta")
AKAR = Path(__file__).resolve().parent
BERKAS_TOLAK = AKAR / "docs" / "learning" / "LOGGER_USULAN_DITOLAK.jsonl"

JENDELA_BEBAS_JAM = 48

# Taksonomi riset -> preset life_events yang sah untuk kelas itu.
# Urutan pertama = preset bawaan bila pemanggil tidak menyebut
# tipe eksplisit (hanya aman untuk kelas berpreset tunggal).
KELAS_KE_PRESET = {
    "gejala_badan": ("sakit",),
    "perjalanan": ("perjalanan",),
    "beban_kerja": ("kerja_larut",),
    "peristiwa_emosi": ("peristiwa_emosi",),
    "konsumsi": ("kafein_sore", "makan_larut"),
    "obat_suplemen": ("obat_suplemen",),
    "lingkungan": ("lingkungan",),
    "sosial": ("sosial",),
    "perilaku_tidur": ("tidur_siang", "tenis_malam"),
    "lainnya": ("catatan_bebas",),
    # perasaan_pagi bukan kelas konteks — ia saluran persepsi
    # (bahan SI-75); logger menerimanya sebagai entri berskala
    # yang user sebut sendiri angkanya.
    "perasaan_pagi": ("perasaan_pagi",),
}
JENJANG_KELAS = {
    "gejala_badan": 1,
    "obat_suplemen": 1,
}
ASAL_PEMICU_SAH = ("spontan", "ditanya_deviasi", "ditanya_biasa",
                   "ketuk_satu", "uji")
SUMBER_JENJANG = {1: "chat_logger_terkonfirmasi",
                  2: "chat_logger_terima_langsung"}


class KonflikDurasi(ValueError):
    """Durasi disebut user != hitungan kode dari jamnya."""

    def __init__(self, disebut_menit, hitung_menit):
        super().__init__(
            f"durasi disebut {disebut_menit} menit != hitungan "
            f"dari jam {hitung_menit} menit — tanyakan ke user")
        self.disebut_menit = disebut_menit
        self.hitung_menit = hitung_menit


def jenjang_kelas(kelas):
    return JENJANG_KELAS.get(kelas, 2)


def preset_untuk(kelas, tipe_diminta=None):
    """Preset sah untuk (kelas, tipe_diminta). ValueError bila
    kelas tak dikenal atau tipe di luar peta kelas itu."""
    preset_sah = KELAS_KE_PRESET.get(kelas)
    if preset_sah is None:
        raise ValueError(
            f"kelas tidak dikenal: {kelas!r} "
            f"(sah: {', '.join(sorted(KELAS_KE_PRESET))})")
    if tipe_diminta is None:
        if len(preset_sah) > 1:
            raise ValueError(
                f"kelas {kelas} punya {len(preset_sah)} preset "
                f"({', '.join(preset_sah)}) — tipe wajib disebut")
        return preset_sah[0]
    if tipe_diminta not in preset_sah:
        raise ValueError(
            f"tipe {tipe_diminta!r} bukan preset kelas {kelas} "
            f"(sah: {', '.join(preset_sah)})")
    return tipe_diminta


def simpan_usulan(conn, cfg, usulan):
    """Tulis satu usulan entri logger yang sudah terklasifikasi
    (oleh AI chat) lewat jalur tervalidasi life_events.tambah.

    usulan: {kelas, tanggal, tipe_event (opsional), label,
    nilai_angka, catatan (teks asli, WAJIB), jam_mulai,
    jam_selesai, durasi_disebut_menit, status_konfirmasi,
    asal_pemicu, kecualikan_baseline}.
    Mengembalikan dict entri + durasiMenit terhitung.
    ValueError/KonflikDurasi — tidak ada yang ditulis."""
    kelas = usulan.get("kelas")
    tipe = preset_untuk(kelas, usulan.get("tipe_event"))
    jenjang = jenjang_kelas(kelas)
    status = usulan.get("status_konfirmasi")
    if jenjang == 1 and status != "terkonfirmasi":
        raise ValueError(
            f"kelas {kelas} Jenjang 1: wajib konfirmasi eksplisit "
            "user sebelum tersimpan (status harus terkonfirmasi)")
    if status is None:
        status = "terkonfirmasi" if jenjang == 1 \
            else "terima_langsung"
    asal = usulan.get("asal_pemicu") or "spontan"
    if asal not in ASAL_PEMICU_SAH:
        raise ValueError(
            f"asal_pemicu tidak dikenal: {asal!r} "
            f"(sah: {', '.join(ASAL_PEMICU_SAH)})")
    catatan = usulan.get("catatan")
    if not catatan or not str(catatan).strip():
        raise ValueError(
            "catatan (teks asli user) wajib ada — entri logger "
            "tidak pernah masuk tanpa teks aslinya")
    jam_mulai = usulan.get("jam_mulai")
    jam_selesai = usulan.get("jam_selesai")
    durasi_hitung = life_events.hitung_durasi_menit(
        jam_mulai, jam_selesai) \
        if jam_mulai and jam_selesai else None
    disebut = usulan.get("durasi_disebut_menit")
    if disebut is not None and durasi_hitung is not None \
            and abs(int(disebut) - durasi_hitung) > 15:
        raise KonflikDurasi(int(disebut), durasi_hitung)
    entri = life_events.tambah(
        conn, cfg, usulan.get("tanggal"), tipe,
        label=usulan.get("label"),
        nilai_angka=usulan.get("nilai_angka"),
        catatan=catatan,
        kecualikan_baseline=usulan.get("kecualikan_baseline"),
        sumber=usulan.get("sumber") or SUMBER_JENJANG[jenjang],
        jam_mulai=jam_mulai, jam_selesai=jam_selesai,
        status_konfirmasi=status, asal_pemicu=asal)
    entri["kelas"] = kelas
    entri["jenjang"] = jenjang
    entri["durasiMenit"] = durasi_hitung
    return entri


def catat_penolakan(usulan, alasan, now_iso=None, berkas=None):
    """Catat usulan yang ditolak/dibatalkan user ke berkas
    kalibrasi pengusul (JSONL, di luar life_events)."""
    baris = {
        "waktu": now_iso or datetime.now(JKT).isoformat(),
        "kelas": usulan.get("kelas"),
        "tipe_event": usulan.get("tipe_event"),
        "tanggal": usulan.get("tanggal"),
        "teks_asli": usulan.get("catatan") or usulan.get("teks"),
        "alasan": alasan,
    }
    tujuan = Path(berkas) if berkas else BERKAS_TOLAK
    tujuan.parent.mkdir(parents=True, exist_ok=True)
    with tujuan.open("a", encoding="utf-8") as f:
        f.write(json.dumps(baris, ensure_ascii=False) + "\n")
    return baris


# ---------------- jendela koreksi ----------------

def _baca_snapshot_meta():
    """(asOf, generatedForDate) snapshot terbitan tersimpan;
    (None, None) bila belum ada snapshot."""
    path = AKAR / "snapshot.json"
    try:
        snap = json.loads(path.read_text(encoding="utf-8"))
        return snap.get("asOf"), snap.get("generatedForDate")
    except Exception:
        return None, None


def status_jendela(entri, now=None, snap_meta=None):
    """Keadaan jendela koreksi satu entri.
    sudah_terkonsumsi: snapshot terbitan dibangun SESUDAH entri
    dibuat dan mencakup tanggal entrinya (definisi operasional
    konsumsi pertama oleh sinkron).
    dalam_jendela_bebas: umur < JENDELA_BEBAS_JAM dan belum
    terkonsumsi."""
    now = now or datetime.now(JKT)
    dibuat = datetime.fromisoformat(entri["created_at"])
    if dibuat.tzinfo is None:
        dibuat = dibuat.replace(tzinfo=JKT)
    umur_jam = (now - dibuat).total_seconds() / 3600.0
    as_of, gen_date = snap_meta if snap_meta is not None \
        else _baca_snapshot_meta()
    terkonsumsi = bool(
        as_of and entri["created_at"] < as_of
        and (gen_date is None or entri["tanggal"] <= gen_date))
    return {
        "umurJam": round(umur_jam, 2),
        "sudahTerkonsumsi": terkonsumsi,
        "dalamJendelaBebas": bool(
            umur_jam < JENDELA_BEBAS_JAM and not terkonsumsi),
        "fase": "dalam_jendela" if (
            umur_jam < JENDELA_BEBAS_JAM and not terkonsumsi)
            else "sesudah_jendela",
    }


def _ensure_tabel_koreksi(conn):
    conn.execute(
        """CREATE TABLE IF NOT EXISTS logger_koreksi (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            entri_id INTEGER NOT NULL, tanggal TEXT,
            tipe_event TEXT, aksi TEXT NOT NULL,
            fase TEXT NOT NULL, sudah_terkonsumsi INTEGER NOT NULL,
            ringkasan TEXT, created_at TEXT NOT NULL)""")
    conn.commit()


def _catat_koreksi(conn, entri, aksi, jendela, ringkasan, now_iso):
    _ensure_tabel_koreksi(conn)
    conn.execute(
        "INSERT INTO logger_koreksi (entri_id, tanggal,"
        " tipe_event, aksi, fase, sudah_terkonsumsi, ringkasan,"
        " created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (entri["id"], entri["tanggal"], entri["tipe_event"], aksi,
         jendela["fase"], 1 if jendela["sudahTerkonsumsi"] else 0,
         json.dumps(ringkasan, ensure_ascii=False)
         if ringkasan is not None else None,
         now_iso or datetime.now(JKT).isoformat()))
    conn.commit()


_FIELD_STRUKTUR = ("tanggal", "tipe_event", "nilai_angka",
                   "jam_mulai", "jam_selesai", "kecualikan_baseline")
_FIELD_TEKS = ("label", "catatan")


def koreksi_edit(conn, cfg, entri_id, fields, now_iso=None):
    """Edit entri yang sama (id dipertahankan) + catat peristiwa
    koreksinya. Ringkasan log: field terstruktur dicatat
    lama->baru; field teks hanya ditandai 'diubah' (isinya tidak
    disalin ke log). Mengembalikan {entri, jendela}."""
    life_events.ensure_table(conn)
    row = conn.execute(
        "SELECT * FROM life_events WHERE id = ?",
        (entri_id,)).fetchone()
    if row is None:
        raise ValueError(f"life_event id {entri_id} tidak ditemukan")
    lama = life_events._row_to_dict(row)
    jendela = status_jendela(lama)
    baru = life_events.edit(conn, cfg, entri_id, **fields)
    ringkasan = {}
    for k in _FIELD_STRUKTUR:
        if k in fields:
            ringkasan[k] = [lama.get(k), baru.get(k)]
    for k in _FIELD_TEKS:
        if k in fields:
            ringkasan[k] = "diubah"
    _catat_koreksi(conn, lama, "edit", jendela, ringkasan, now_iso)
    return {"entri": baru, "jendela": jendela}


def koreksi_hapus(conn, entri_id, now_iso=None):
    """Hapus entri dari simpanan aktif + catat peristiwa
    koreksinya TANPA menyalin isi entri ke log (hanya metadata
    entri_id/tanggal/tipe + fase). Mengembalikan
    {terhapus, jendela}."""
    life_events.ensure_table(conn)
    row = conn.execute(
        "SELECT * FROM life_events WHERE id = ?",
        (entri_id,)).fetchone()
    if row is None:
        raise ValueError(f"life_event id {entri_id} tidak ditemukan")
    lama = life_events._row_to_dict(row)
    jendela = status_jendela(lama)
    terhapus = life_events.hapus(conn, entri_id)
    _catat_koreksi(conn, lama, "hapus", jendela, None, now_iso)
    return {"terhapus": terhapus, "jendela": jendela}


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
        description="CLI Logger Konteks Persepsi (SI-72, D167-G)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_s = sub.add_parser("simpan", help="simpan usulan terklasifikasi")
    p_s.add_argument("--kelas", required=True)
    p_s.add_argument("--tipe")
    p_s.add_argument("--tanggal", required=True)
    p_s.add_argument("--label")
    p_s.add_argument("--nilai", type=float)
    p_s.add_argument("--catatan", required=True)
    p_s.add_argument("--jam-mulai")
    p_s.add_argument("--jam-selesai")
    p_s.add_argument("--durasi-disebut-menit", type=int)
    p_s.add_argument("--status",
                     choices=life_events.STATUS_KONFIRMASI_SAH)
    p_s.add_argument("--asal", choices=ASAL_PEMICU_SAH)
    p_s.add_argument("--sumber")
    p_s.add_argument("--kecualikan-baseline", choices=("ya", "tidak"))

    p_t = sub.add_parser("tolak", help="catat usulan ditolak user")
    p_t.add_argument("--kelas", required=True)
    p_t.add_argument("--tipe")
    p_t.add_argument("--tanggal", required=True)
    p_t.add_argument("--teks", required=True)
    p_t.add_argument("--alasan", required=True)

    p_e = sub.add_parser("koreksi-edit", help="edit entri + catat koreksi")
    p_e.add_argument("id", type=int)
    p_e.add_argument("--tanggal")
    p_e.add_argument("--tipe")
    p_e.add_argument("--label")
    p_e.add_argument("--nilai", type=float)
    p_e.add_argument("--catatan")
    p_e.add_argument("--jam-mulai")
    p_e.add_argument("--jam-selesai")
    p_e.add_argument("--kecualikan-baseline", choices=("ya", "tidak"))

    p_h = sub.add_parser("koreksi-hapus", help="hapus entri + catat koreksi")
    p_h.add_argument("id", type=int)

    p_j = sub.add_parser("jendela", help="status jendela koreksi entri")
    p_j.add_argument("id", type=int)

    args = ap.parse_args(argv)
    conn = _connect()
    try:
        if args.cmd == "simpan":
            out = simpan_usulan(conn, _load_cfg(), {
                "kelas": args.kelas, "tipe_event": args.tipe,
                "tanggal": args.tanggal, "label": args.label,
                "nilai_angka": args.nilai, "catatan": args.catatan,
                "jam_mulai": args.jam_mulai,
                "jam_selesai": args.jam_selesai,
                "durasi_disebut_menit": args.durasi_disebut_menit,
                "status_konfirmasi": args.status,
                "asal_pemicu": args.asal, "sumber": args.sumber,
                "kecualikan_baseline": _parse_kecualikan(
                    args.kecualikan_baseline)})
        elif args.cmd == "tolak":
            out = catat_penolakan(
                {"kelas": args.kelas, "tipe_event": args.tipe,
                 "tanggal": args.tanggal, "catatan": args.teks},
                args.alasan)
        elif args.cmd == "koreksi-edit":
            fields = {}
            for kunci, nilai in (
                    ("tanggal", args.tanggal),
                    ("tipe_event", args.tipe),
                    ("label", args.label),
                    ("nilai_angka", args.nilai),
                    ("catatan", args.catatan),
                    ("jam_mulai", args.jam_mulai),
                    ("jam_selesai", args.jam_selesai)):
                if nilai is not None:
                    fields[kunci] = nilai
            if args.kecualikan_baseline is not None:
                fields["kecualikan_baseline"] = _parse_kecualikan(
                    args.kecualikan_baseline)
            out = koreksi_edit(conn, _load_cfg(), args.id, fields)
        elif args.cmd == "koreksi-hapus":
            out = koreksi_hapus(conn, args.id)
        else:  # jendela
            row = conn.execute(
                "SELECT * FROM life_events WHERE id = ?",
                (args.id,)).fetchone()
            if row is None:
                raise ValueError(
                    f"life_event id {args.id} tidak ditemukan")
            out = status_jendela(life_events._row_to_dict(row))
    except KonflikDurasi as e:
        print(json.dumps(
            {"ok": False, "konflikDurasi": True, "error": str(e),
             "disebutMenit": e.disebut_menit,
             "hitungMenit": e.hitung_menit}, ensure_ascii=False))
        return 2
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
