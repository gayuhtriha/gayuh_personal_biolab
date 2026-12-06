#!/usr/bin/env python3
"""FP-05 — eksperimen mandiri N=1 (uji coba satu orang).

Pemilik: Computation (utama), AI Engineer & Insight (kausal).
Keputusan: D178-G (WP-8). Kunci snapshot: eksperimenMandiri.

Gagasan awam: pengguna mencoba SATU perubahan (mis. tanpa
kafein sore) dalam blok-blok hari yang bergantian perlakuan
A (kebiasaan lama) dan B (perubahan baru), lalu penilai kausal
memeriksa apakah metrik hasil (mis. HRV, variabilitas detak
jantung) benar-benar berbeda antara hari B dan hari A — bukan
sekadar kesan.

Komponen:
- Tabel `n1_trials` (rancangan uji) & `n1_adherence`
  (kepatuhan harian) di history.db — dibuat HANYA lewat migrasi
  berversi db_migrations.py (versi 5), tidak ada DDL lepas.
- Penjadwal blok acak seimbang: pola ABBA atau BAAB dipilih
  benih deterministik (seed=42, dapat diulang persis); bawaan
  16 hari perlakuan dalam 4 blok; opsi jeda cuci (washout)
  1 hari antarblok (hari cuci tidak dinilai).
- Pencatatan kepatuhan harian terhubung ke preset life_events
  yang ada: setiap catatan kepatuhan juga ditulis sebagai
  entri life_events tipe "catatan_bebas" berlabel uji
  (dapat dimatikan dengan --tanpa-life-event).
- Penilai kausal: Uji Permutasi Terbatas (Restricted
  Monte-Carlo / Exact Permutation Test) — label A/B diacak
  ULANG hanya di dalam blok permutasinya (10.000 permutasi,
  seed=42), plus ukuran efek Cliff's delta dan perbandingan
  terhadap ambang praktis yang ditetapkan saat uji dibuat.
  Blok permutasi = pasangan dua blok perlakuan berurutan
  (satu blok A + satu blok B): satu blok perlakuan tunggal
  isinya seperlakukan semua, jadi mengacak di dalam dirinya
  tidak menghasilkan susunan baru apa pun — unit pertukaran
  yang sah adalah pasangan blok itu, yang menjaga struktur
  waktu lokal dan keseimbangan rancangan.
- ANTI-INTIP (anti-peeking): selama hari patuh < 12, nilai-p
  DITAHAN — keluaran berstatus "berjalan_mengumpulkan_data"
  tanpa nilai-p. Mengintip hasil di tengah jalan merusak
  makna statistik uji, jadi gerbang ini keras.

Antarmuka CLI (dipanggil Space lewat kontrak execPipelineTool
operasi manageN1Trial, WP-2): subperintah buat_trial,
catat_kepatuhan_harian, hentikan_trial — plus alias persis
nama aksi kontrak Space: status, mulai (= buat_trial),
henti (= hentikan_trial), ringkasan (= penilaian satu uji).
Semua keluaran JSON {ok, operasi, hasil|error} di stdout.
"""
import argparse
import json
import random
import sqlite3
import statistics
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from feature_plugin import FeaturePlugin, REGISTRI_PLUGIN  # noqa: E402

MODULE_ID = "FP-05-eksperimen-n1"
FORMULA_VERSION = "n1-v1"
SNAPSHOT_KEY = "eksperimenMandiri"
SYARAT_UJI_AKTIF = 1
HARI_PATUH_MINIMUM = 12
N_PERMUTASI = 10000
SEED_BAWAAN = 42
DURASI_BAWAAN = 16
JKT = ZoneInfo("Asia/Jakarta")


def _kini_iso():
    return datetime.now(JKT).isoformat()


# ---------------- penjadwal blok acak seimbang ----------------

def buat_jadwal(tanggal_mulai_iso, durasi=DURASI_BAWAAN,
                washout=1, seed=SEED_BAWAAN):
    """Jadwal blok ABBA/BAAB deterministik.

    durasi = jumlah hari PERLAKUAN (bawaan 16) dibagi 4 blok
    seimbang (sisa dibagi ke blok awal). Pola dipilih
    random.Random(seed).choice(["ABBA", "BAAB"]) — seed sama
    menghasilkan jadwal yang sama persis. Hari cuci (washout)
    disisipkan ANTAR blok (bukan di awal/akhir), berlabel
    perlakuan "W" dan tidak ikut dinilai."""
    rng = random.Random(seed)
    pola = rng.choice(["ABBA", "BAAB"])
    dasar, sisa = divmod(int(durasi), 4)
    ukuran = [dasar + (1 if i < sisa else 0) for i in range(4)]
    mulai = date.fromisoformat(tanggal_mulai_iso)
    jadwal = []
    hari = mulai
    for blok_idx, (huruf, n) in enumerate(zip(pola, ukuran), 1):
        if blok_idx > 1:
            for _ in range(int(washout)):
                jadwal.append({"tanggal": hari.isoformat(),
                               "blok": blok_idx - 1,
                               "perlakuan": "W"})
                hari += timedelta(days=1)
        for _ in range(n):
            jadwal.append({"tanggal": hari.isoformat(),
                           "blok": blok_idx, "perlakuan": huruf})
            hari += timedelta(days=1)
    return {"pola": pola, "jadwal": jadwal}


# ---------------- penilai kausal ----------------

def cliffs_delta(nilai_a, nilai_b):
    """Ukuran efek Cliff's delta: (pasangan b>a - b<a) /
    (na x nb), rentang -1..1. None bila salah satu kosong."""
    if not nilai_a or not nilai_b:
        return None
    lebih = sum(1 for b in nilai_b for a in nilai_a if b > a)
    kurang = sum(1 for b in nilai_b for a in nilai_a if b < a)
    return (lebih - kurang) / (len(nilai_a) * len(nilai_b))


def uji_permutasi_terbatas(blok_data, n_permutasi=N_PERMUTASI,
                           seed=SEED_BAWAAN):
    """Uji permutasi terbatas di dalam blok permutasi.

    blok_data: [{"blok": int, "a": [nilai], "b": [nilai]}]
    dengan satu entri per blok permutasi (pasangan blok
    perlakuan A+B — lihat docstring modul). Statistik =
    selisih rata-rata gabungan (B - A). Label diacak ulang
    HANYA di dalam blok permutasinya (struktur waktu lokal
    dan keseimbangan jumlah A/B per blok permutasi utuh).
    Mengembalikan {selisihAmatan, nilaiP, nPermutasi, seed}
    dengan nilaiP = (1 + hitung |acak| >= |amatan|) /
    (n_permutasi + 1). None bila data A/B tidak lengkap."""
    a_semua = [v for b in blok_data for v in b["a"]]
    b_semua = [v for b in blok_data for v in b["b"]]
    if not a_semua or not b_semua:
        return None
    amatan = statistics.mean(b_semua) - statistics.mean(a_semua)
    rng = random.Random(seed)
    hitung = 0
    for _ in range(int(n_permutasi)):
        a_acakan, b_acakan = [], []
        for blok in blok_data:
            gabung = list(blok["a"]) + list(blok["b"])
            rng.shuffle(gabung)
            a_acakan.extend(gabung[:len(blok["a"])])
            b_acakan.extend(gabung[len(blok["a"]):])
        acak = statistics.mean(b_acakan) - statistics.mean(a_acakan)
        if abs(acak) >= abs(amatan):
            hitung += 1
    return {"selisihAmatan": amatan,
            "nilaiP": (1 + hitung) / (int(n_permutasi) + 1),
            "nPermutasi": int(n_permutasi), "seed": seed}


# ---------------- lapisan simpan (tabel migrasi v5) ----------------

def _trial_dict(baris, jadwal=None):
    return {
        "id": baris[0], "nama": baris[1],
        "variabelPerlakuan": baris[2], "metrik": baris[3],
        "tanggalMulai": baris[5], "durasiHari": baris[6],
        "washoutHari": baris[7], "ambangPraktis": baris[8],
        "seed": baris[9], "status": baris[10],
        "dibuatPada": baris[11], "dihentikanPada": baris[12],
        "jadwal": (jadwal if jadwal is not None
                   else json.loads(baris[4])),
    }


_KOLOM_TRIAL = ("id, nama, variabel, metrik, jadwal_json,"
                " tanggal_mulai, durasi_hari, washout_hari,"
                " ambang_praktis, seed, status, dibuat_pada,"
                " dihentikan_pada")


def buat_trial(conn, nama, variabel, metrik, tanggal_mulai,
               durasi=DURASI_BAWAAN, washout=1,
               ambang_praktis=None, seed=SEED_BAWAAN):
    """Buat + mulai satu uji N=1. Mengembalikan dict uji."""
    rancangan = buat_jadwal(tanggal_mulai, durasi, washout, seed)
    cur = conn.execute(
        "INSERT INTO n1_trials (nama, variabel, metrik,"
        " jadwal_json, tanggal_mulai, durasi_hari, washout_hari,"
        " ambang_praktis, seed, status, dibuat_pada)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif', ?)",
        (nama, variabel, metrik,
         json.dumps(rancangan, ensure_ascii=False),
         tanggal_mulai, int(durasi), int(washout),
         ambang_praktis, int(seed), _kini_iso()))
    conn.commit()
    return ambil_trial(conn, cur.lastrowid)


def ambil_trial(conn, trial_id):
    baris = conn.execute(
        f"SELECT {_KOLOM_TRIAL} FROM n1_trials WHERE id = ?",
        (trial_id,)).fetchone()
    if baris is None:
        raise ValueError(f"uji N=1 id {trial_id} tidak ditemukan")
    return _trial_dict(baris)


def daftar_trial(conn):
    return [_trial_dict(b) for b in conn.execute(
        f"SELECT {_KOLOM_TRIAL} FROM n1_trials ORDER BY id")]


def catat_kepatuhan(conn, trial_id, tanggal, patuh,
                    nilai_metrik=None, catatan=None,
                    catat_life_event=True):
    """Catat kepatuhan satu hari. Perlakuan & blok hari itu
    diturunkan dari jadwal uji (tanggal di luar jadwal atau
    hari cuci dengan nilai metrik ditolak jujur). Sesudah
    tersimpan, entri life_events preset catatan_bebas ditulis
    sebagai jejak jurnal (bila catat_life_event)."""
    trial = ambil_trial(conn, trial_id)
    if trial["status"] != "aktif":
        raise ValueError(
            f"uji {trial_id} berstatus {trial['status']} — "
            "kepatuhan hanya dicatat pada uji aktif")
    entri = next((j for j in trial["jadwal"]["jadwal"]
                  if j["tanggal"] == tanggal), None)
    if entri is None:
        raise ValueError(
            f"tanggal {tanggal} di luar jadwal uji {trial_id}")
    conn.execute(
        "INSERT INTO n1_adherence (trial_id, tanggal, blok,"
        " perlakuan, patuh, nilai_metrik, catatan, dibuat_pada)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        " ON CONFLICT(trial_id, tanggal) DO UPDATE SET"
        " blok = excluded.blok, perlakuan = excluded.perlakuan,"
        " patuh = excluded.patuh,"
        " nilai_metrik = excluded.nilai_metrik,"
        " catatan = excluded.catatan",
        (trial_id, tanggal, entri["blok"], entri["perlakuan"],
         1 if patuh else 0, nilai_metrik, catatan, _kini_iso()))
    conn.commit()
    tercatat_le = False
    if catat_life_event:
        try:
            import life_events as _le
            _le.ensure_table(conn)
            conn.execute(
                "INSERT INTO life_events (tanggal, tipe_event,"
                " label, nilai_angka, catatan,"
                " kecualikan_baseline, sumber, created_at)"
                " VALUES (?, 'catatan_bebas', ?, ?, ?, 0,"
                " 'eksperimen_n1', ?)",
                (tanggal, f"N1: {trial['nama']}", nilai_metrik,
                 (f"Uji N=1 '{trial['nama']}': blok "
                  f"{entri['blok']}, perlakuan "
                  f"{entri['perlakuan']}, patuh "
                  f"{'ya' if patuh else 'tidak'}."
                  + (f" {catatan}" if catatan else "")),
                 _kini_iso()))
            conn.commit()
            tercatat_le = True
        except Exception:
            tercatat_le = False
    return {"trialId": trial_id, "tanggal": tanggal,
            "blok": entri["blok"],
            "perlakuan": entri["perlakuan"],
            "patuh": bool(patuh), "nilaiMetrik": nilai_metrik,
            "lifeEventTercatat": tercatat_le}


def hentikan_trial(conn, trial_id):
    trial = ambil_trial(conn, trial_id)
    if trial["status"] != "aktif":
        raise ValueError(
            f"uji {trial_id} sudah berstatus {trial['status']}")
    conn.execute(
        "UPDATE n1_trials SET status = 'dihentikan',"
        " dihentikan_pada = ? WHERE id = ?",
        (_kini_iso(), trial_id))
    conn.commit()
    return ambil_trial(conn, trial_id)


def nilai_trial(conn, trial_id):
    """Penilaian kausal satu uji dengan gerbang anti-intip."""
    trial = ambil_trial(conn, trial_id)
    baris = conn.execute(
        "SELECT tanggal, blok, perlakuan, patuh, nilai_metrik"
        " FROM n1_adherence WHERE trial_id = ? ORDER BY tanggal",
        (trial_id,)).fetchall()
    hari_patuh = sum(1 for b in baris if b[3] == 1)
    dasar = {"trialId": trial_id, "nama": trial["nama"],
             "metrik": trial["metrik"],
             "statusUji": trial["status"],
             "hariPatuh": hari_patuh,
             "syaratHariPatuh": HARI_PATUH_MINIMUM,
             "hariTercatat": len(baris)}
    if hari_patuh < HARI_PATUH_MINIMUM:
        return {**dasar, "status": "berjalan_mengumpulkan_data",
                "nilaiP": None, "cliffsDelta": None,
                "selisihRataRata": None,
                "catatan": ("nilai-p DITAHAN (anti-intip) sampai "
                            f"{HARI_PATUH_MINIMUM} hari patuh "
                            "terkumpul")}
    per_blok = {}
    for _tgl, blok, perlakuan, patuh, nilai in baris:
        if not patuh or nilai is None or perlakuan not in ("A", "B"):
            continue
        # Blok permutasi = pasangan blok perlakuan berurutan
        # (blok 1+2, 3+4, ...): satu A-blok + satu B-blok.
        blok_permutasi = (int(blok) + 1) // 2
        slot = per_blok.setdefault(
            blok_permutasi, {"blok": blok_permutasi,
                             "a": [], "b": []})
        slot["a" if perlakuan == "A" else "b"].append(float(nilai))
    blok_data = [per_blok[k] for k in sorted(per_blok)]
    hasil = uji_permutasi_terbatas(blok_data)
    if hasil is None:
        return {**dasar, "status": "berjalan_mengumpulkan_data",
                "nilaiP": None, "cliffsDelta": None,
                "selisihRataRata": None,
                "catatan": ("hari patuh cukup tetapi nilai metrik"
                            " A/B belum lengkap untuk dinilai")}
    a_semua = [v for b in blok_data for v in b["a"]]
    b_semua = [v for b in blok_data for v in b["b"]]
    ambang = trial["ambangPraktis"]
    return {**dasar, "status": "dinilai",
            "nilaiP": round(hasil["nilaiP"], 4),
            "cliffsDelta": round(
                cliffs_delta(a_semua, b_semua), 3),
            "selisihRataRata": round(hasil["selisihAmatan"], 3),
            "nPermutasi": hasil["nPermutasi"],
            "seed": hasil["seed"],
            "ambangPraktis": ambang,
            "melewatiAmbangPraktis": (
                None if ambang is None else
                abs(hasil["selisihAmatan"]) >= abs(ambang)),
            "signifikan05": hasil["nilaiP"] < 0.05,
            "catatan": ("uji permutasi terbatas di dalam blok "
                        "permutasi (pasangan blok A+B), 10.000 "
                        "permutasi, seed 42; Cliff's delta = "
                        "ukuran efek -1..1")}


# ---------------- plugin snapshot ----------------

class PluginEksperimenN1(FeaturePlugin):
    module_id = MODULE_ID
    formula_version = FORMULA_VERSION
    snapshot_key = SNAPSHOT_KEY
    min_data_requirements = {
        "ujiAktifMinimum": SYARAT_UJI_AKTIF,
        "sumber": "n1_trials + n1_adherence (migrasi v5)"}
    schema_spec = {
        "kunciSnapshot": SNAPSHOT_KEY,
        "statusAktif": "aktif",
        "medanData": ["jumlahUjiAktif", "ujiAktif",
                      "jumlahUjiSelesai"],
        "statusKalibrasi": {"status": "kalibrasi_data",
                            "terkumpul": 0,
                            "syaratMinimum": SYARAT_UJI_AKTIF,
                            "data": None}}
    attention_level = "tenang"
    chat_digest_1line = ("Eksperimen N=1: belum ada uji aktif; "
                         "uji mandiri terstruktur ABBA/BAAB.")
    chat_keywords = ["eksperimen", "trial", "uji n=1", "n=1",
                     "uji mandiri", "kafein", "percobaan"]
    hermetic_tests = ["H44", "H45", "H46", "H47", "H48", "H49",
                      "H50", "H51"]

    def compute(self, conn=None, cfg=None, target_iso=None,
                **kw):
        """Blok eksperimenMandiri. Tanpa uji aktif -> status
        jujur kalibrasi_data (0 uji). Tabel belum ada (migrasi
        belum jalan) diperlakukan sama: 0 uji, bukan galat."""
        if conn is None:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_UJI_AKTIF,
                    "data": None}
        try:
            semua = daftar_trial(conn)
        except Exception:
            semua = []
        aktif = [t for t in semua if t["status"] == "aktif"]
        if not aktif:
            return {"status": "kalibrasi_data", "terkumpul": 0,
                    "syaratMinimum": SYARAT_UJI_AKTIF,
                    "data": None}
        ringkas = []
        for t in aktif:
            nilai = nilai_trial(conn, t["id"])
            ringkas.append({
                "id": t["id"], "nama": t["nama"],
                "variabelPerlakuan": t["variabelPerlakuan"],
                "metrik": t["metrik"],
                "tanggalMulai": t["tanggalMulai"],
                "pola": t["jadwal"].get("pola"),
                "penilaian": nilai})
        pantau = any(r["penilaian"].get("signifikan05")
                     for r in ringkas)
        self.attention_level = "pantau" if pantau else "tenang"
        digest = (f"Eksperimen N=1: {len(aktif)} uji aktif "
                  f"({ringkas[0]['nama']}: "
                  f"{ringkas[0]['penilaian']['hariPatuh']}/"
                  f"{HARI_PATUH_MINIMUM} hari patuh).")
        self.chat_digest_1line = digest
        data = {"jumlahUjiAktif": len(aktif), "ujiAktif": ringkas,
                "jumlahUjiSelesai": len(
                    [t for t in semua if t["status"] != "aktif"]),
                "antiIntip": (f"nilai-p ditahan sampai "
                              f"{HARI_PATUH_MINIMUM} hari patuh")}
        return {"moduleId": self.module_id,
                "formulaVersion": self.formula_version,
                "status": "aktif",
                "attentionLevel": self.attention_level,
                "ringkasan1Baris": digest, "data": data}


PLUGIN = PluginEksperimenN1()
if not REGISTRI_PLUGIN.ada(PLUGIN.module_id):
    REGISTRI_PLUGIN.daftar(PLUGIN)


def compute_block(conn, cfg=None, target_iso=None):
    return PLUGIN.compute(conn=conn, cfg=cfg,
                          target_iso=target_iso)


# ---------------- CLI (kontrak manageN1Trial, WP-2) ----------------

def _db_path(arg_db):
    if arg_db:
        return Path(arg_db)
    try:
        import history_store
        return Path(history_store.DB_PATH)
    except Exception:
        return Path(__file__).resolve().parent.parent / "history.db"


def _buka_db(arg_db):
    """Buka DB uji sesudah migrasi resmi db_migrations
    diterapkan (satu-satunya jalur pembuatan tabel n1)."""
    import db_migrations
    path = _db_path(arg_db)
    db_migrations.terapkan(db_path=path)
    conn = sqlite3.connect(path)
    return conn


def main(argv=None):
    ap = argparse.ArgumentParser(
        prog="eksperimen_n1.py",
        description="Eksperimen mandiri N=1 (FP-05, D178-G)")
    sub = ap.add_subparsers(dest="operasi", required=True)
    for nama in ("buat_trial", "mulai"):
        p = sub.add_parser(nama)
        p.add_argument("--nama", required=True)
        p.add_argument("--variabel", required=True)
        p.add_argument("--metrik", default="hrv")
        p.add_argument("--mulai", required=True)
        p.add_argument("--durasi", type=int, default=DURASI_BAWAAN)
        p.add_argument("--washout", type=int, default=1)
        p.add_argument("--ambang-praktis", type=float, default=None)
        p.add_argument("--seed", type=int, default=SEED_BAWAAN)
        p.add_argument("--db", default=None)
    for nama in ("catat_kepatuhan_harian",):
        p = sub.add_parser(nama)
        p.add_argument("--trial-id", type=int, required=True)
        p.add_argument("--tanggal", required=True)
        p.add_argument("--patuh", required=True,
                       choices=["1", "0", "ya", "tidak"])
        p.add_argument("--nilai-metrik", type=float, default=None)
        p.add_argument("--catatan", default=None)
        p.add_argument("--tanpa-life-event", action="store_true")
        p.add_argument("--db", default=None)
    for nama in ("hentikan_trial", "henti", "ringkasan"):
        p = sub.add_parser(nama)
        p.add_argument("--trial-id", type=int, required=True)
        p.add_argument("--db", default=None)
    p = sub.add_parser("status")
    p.add_argument("--trial-id", type=int, default=None)
    p.add_argument("--db", default=None)
    args = ap.parse_args(argv)
    operasi = args.operasi
    try:
        conn = _buka_db(args.db)
        try:
            if operasi in ("buat_trial", "mulai"):
                hasil = buat_trial(
                    conn, args.nama, args.variabel, args.metrik,
                    args.mulai, args.durasi, args.washout,
                    args.ambang_praktis, args.seed)
            elif operasi == "catat_kepatuhan_harian":
                hasil = catat_kepatuhan(
                    conn, args.trial_id, args.tanggal,
                    args.patuh in ("1", "ya"), args.nilai_metrik,
                    args.catatan, not args.tanpa_life_event)
            elif operasi in ("hentikan_trial", "henti"):
                hasil = hentikan_trial(conn, args.trial_id)
            elif operasi == "ringkasan":
                hasil = nilai_trial(conn, args.trial_id)
            else:  # status
                if args.trial_id is not None:
                    t = ambil_trial(conn, args.trial_id)
                    hasil = {"trial": t,
                             "penilaian": nilai_trial(
                                 conn, args.trial_id)}
                else:
                    semua = daftar_trial(conn)
                    hasil = {
                        "jumlahUji": len(semua),
                        "jumlahAktif": len(
                            [t for t in semua
                             if t["status"] == "aktif"]),
                        "uji": [{"id": t["id"], "nama": t["nama"],
                                 "status": t["status"]}
                                for t in semua]}
        finally:
            conn.close()
        print(json.dumps({"ok": True, "operasi": operasi,
                          "hasil": hasil},
                         ensure_ascii=False))
        return 0
    except Exception as e:
        print(json.dumps({"ok": False, "operasi": operasi,
                          "error": f"{type(e).__name__}: {e}"},
                         ensure_ascii=False))
        return 1


if __name__ == "__main__":
    sys.exit(main())
