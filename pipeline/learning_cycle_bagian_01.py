# Bagian 01 dari modul learning_cycle - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade learning_cycle.py ke dalam ruang nama modul
# learning_cycle, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Mesin siklus belajar Lapis S — Self-Improving (D112-G).

Mengelola substrat belajar proyek salinan:
- docs/learning/RUN_LOG.jsonl      : log pengalaman per run/siklus.
- docs/learning/ERROR_REGISTRY.json: registri kesalahan + pengawal permanen.
- docs/learning/SCOREBOARD.md      : papan skor tren run-ke-run (dihitung).
- docs/learning/LEARNING_DIGEST.md : digest pelajaran untuk awal siklus agen.
- docs/learning/ERROR_REGISTRY.md  : tampilan registri (dihasilkan).

Perintah:
  append     --json '<objek run>'   tambahkan satu entri run ke RUN_LOG.
  check                             periksa run terhadap registri:
                                    kegagalan sekelas entri lama tanpa
                                    rujukan pengawal = RISIKO BERULANG.
  scoreboard                        bangun ulang SCOREBOARD.md.
  digest                            bangun ulang LEARNING_DIGEST.md.
  registry                          bangun ulang ERROR_REGISTRY.md.
  all                               check + registry + scoreboard + digest.
  catat-sinkron                     (SI-11, D135-G) catat run sinkron
                                    terakhir dari sync_status.json ke
                                    RUN_LOG (idempoten) + regenerasi
                                    turunan + cek kelengkapan. Dipanggil
                                    sync.py di akhir run resmi.
  cek-substrat                      (SI-11) periksa kelengkapan substrat;
                                    kekurangan dilaporkan sebagai
                                    PERINGATAN BERNAMA, tidak diam.
  catat-penjemputan --json '<obj>'  (W-05) catat jeda penjemputan tugas
                                    agen (run dibuat -> sync.py mulai).
  cek-nomor                         (W-04) periksa keunikan nomor
                                    keputusan D...-G dan Entri ...-G.
  indeks-pesan                      (SI-63, D159-G) bangun ulang
                                    INDEKS_PESAN.md: indeks pesan
                                    MSG-GBG + buku besar tanggapan
                                    yang diturunkan kode dari dokumen
                                    ronde (bukan disiplin manual).

Aturan keras yang ditegakkan alat ini (docs/SELF_IMPROVING_SYSTEM.md):
kesalahan yang sama tidak boleh terulang dua kali tanpa pengawal; klaim
"membaik" hanya dari angka papan skor. Alat ini tidak mengubah anchor,
kalibrasi, ambang gerbang, atau kontrak tes — ia hanya mencatat, memeriksa,
dan merangkum.
"""
import json
import sys
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
LEARN = HERE / "docs" / "learning"
RUN_LOG = LEARN / "RUN_LOG.jsonl"
REGISTRY = LEARN / "ERROR_REGISTRY.json"
SCOREBOARD = LEARN / "SCOREBOARD.md"
DIGEST = LEARN / "LEARNING_DIGEST.md"
REGISTRY_MD = LEARN / "ERROR_REGISTRY.md"
JKT = ZoneInfo("Asia/Jakarta")

METRIK = [
    ("tes_pass", "Tes pipeline PASS"),
    ("tes_fail", "Tes pipeline FAIL"),
    ("pola_terbit", "Pola terbit (siklus)"),
    ("pola_ditahan", "Pola ditahan (siklus)"),
    ("token_konteks_chat", "Token konteks per pertanyaan chat"),
    ("koreksi_user", "Koreksi user pada run"),
    ("kesalahan_berulang", "Kesalahan berulang (target 0)"),
]


def _load_runs():
    if not RUN_LOG.exists():
        return []
    out = []
    for line in RUN_LOG.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            out.append(json.loads(line))
    return out


def _load_registry():
    if not REGISTRY.exists():
        return []
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def cmd_append(payload):
    run = json.loads(payload)
    run.setdefault("dicatat_pada",
                   datetime.now(JKT).isoformat(timespec="seconds"))
    LEARN.mkdir(parents=True, exist_ok=True)
    with RUN_LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(run, ensure_ascii=False) + "\n")
    print(f"OK run tercatat: {run.get('run_id')}")
    return 0


def cmd_check():
    runs = _load_runs()
    reg = _load_registry()
    by_id = {e["id"]: e for e in reg}
    kelas_known = {}
    for e in reg:
        kelas_known.setdefault(e["klasifikasi"], []).append(e["id"])
    risiko, kelas_baru, ok = [], [], 0
    for run in runs:
        for keg in run.get("kegagalan") or []:
            rid = keg.get("registri_id")
            if rid and rid in by_id:
                ok += 1
            elif keg.get("klasifikasi") in kelas_known:
                risiko.append({
                    "run": run.get("run_id"),
                    "klasifikasi": keg.get("klasifikasi"),
                    "cocok_entri": kelas_known[keg["klasifikasi"]],
                    "ringkasan": keg.get("ringkasan", ""),
                })
            else:
                kelas_baru.append({
                    "run": run.get("run_id"),
                    "klasifikasi": keg.get("klasifikasi"),
                    "ringkasan": keg.get("ringkasan", ""),
                })
    report = {
        "run_diperiksa": len(runs),
        "kegagalan_tertaut_pengawal": ok,
        "risiko_berulang": risiko,
        "kelas_baru_belum_teregistri": kelas_baru,
        "entri_registri_tanpa_pengawal_aktif": [
            e["id"] for e in reg
            if e.get("status_pengawal") in ("terbuka", "parsial")],
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


def _fmt(v):
    if v is None:
        return "—"
    if isinstance(v, bool):
        return "ya" if v else "tidak"
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    return str(v)


def cmd_scoreboard():
    runs = _load_runs()
    lines = [
        "# PAPAN SKOR PERBAIKAN — Lapis S (dihitung kode dari RUN_LOG)",
        "",
        "Diperbarui oleh `learning_cycle.py`. Angka kosong (—) berarti "
        "tidak terdokumentasi untuk run itu — tidak dikarang.",
        "",
        "| Run | Tanggal | Jenis | Tes PASS | Tes FAIL | Pola terbit | "
        "Pola ditahan | Sinkron sukses | Token konteks | Koreksi user | "
        "Kesalahan berulang |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for r in runs:
        lines.append(
            "| {rid} | {tgl} | {jenis} | {tp} | {tf} | {pt} | {pd} | {ss} "
            "| {tk} | {ku} | {kb} |".format(
                rid=r.get("run_id", "?"), tgl=r.get("tanggal", "?"),
                jenis=r.get("jenis", "?"), tp=_fmt(r.get("tes_pass")),
                tf=_fmt(r.get("tes_fail")), pt=_fmt(r.get("pola_terbit")),
                pd=_fmt(r.get("pola_ditahan")),
                ss=_fmt(r.get("sinkron_sukses")),
                tk=_fmt(r.get("token_konteks_chat")),
                ku=_fmt(r.get("koreksi_user")),
                kb=_fmt(r.get("kesalahan_berulang"))))
    lines += ["", "## Tren (run pertama berangka → run terakhir berangka)", ""]
    for key, label in METRIK:
        vals = [(r.get("run_id"), r.get(key)) for r in runs
                if r.get(key) is not None]
        if len(vals) >= 2:
            lines.append(f"- **{label}**: {vals[0][0]} = {vals[0][1]} → "
                         f"{vals[-1][0]} = {vals[-1][1]} "
                         f"({len(vals)} run berangka)")
        elif len(vals) == 1:
            lines.append(f"- **{label}**: baru 1 run berangka "
                         f"({vals[0][0]} = {vals[0][1]})")
        else:
            lines.append(f"- **{label}**: belum ada run berangka")
    gagal = [r for r in runs if r.get("sinkron_sukses") is False]
    sukses = [r for r in runs if r.get("sinkron_sukses") is True]
    if sukses or gagal:
        lines.append(f"- **Sinkron tercatat**: {len(sukses)} sukses, "
                     f"{len(gagal)} terblokir/gagal (gerbang bekerja "
                     f"pada yang terblokir — kandidat dikarantina, data "
                     f"lama utuh)")
    lines.append("")
    SCOREBOARD.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK SCOREBOARD: {len(runs)} run")
    return 0


def cmd_registry():
    reg = _load_registry()
    lines = [
        "# REGISTRI KESALAHAN & PENGAWAL PERMANEN — Lapis S",
        "",
        "Dihasilkan kode dari ERROR_REGISTRY.json oleh "
        "`learning_cycle.py registry`. Aturan keras: kesalahan yang sama "
        "tidak boleh terulang dua kali tanpa pengawal permanen.",
        "",
        "| ID | Tanggal | Klasifikasi | Kejadian | Akar sebab | Pengawal "
        "permanen | Status pengawal | Dicatat oleh |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for e in reg:
        lines.append(
            "| {id} | {tgl} | {kls} | {jdl} | {akar} | {pgw} | {sts} | "
            "{oleh} |"
            .format(id=e["id"], tgl=e.get("tanggal", "?"),
                    kls=e.get("klasifikasi", "?"), jdl=e.get("judul", ""),
                    akar=e.get("akar_sebab", ""),
                    pgw=e.get("pengawal", ""),
                    sts=e.get("status_pengawal", "?"),
                    oleh=e.get("dicatat_oleh", "?")))
    lines.append("")
    REGISTRY_MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK REGISTRY MD: {len(reg)} entri")
    return 0


def cmd_digest():
    reg = _load_registry()
    runs = _load_runs()
    lines = [
        "# DIGEST BELAJAR ANTAR-AGEN — Lapis S",
        "",
        "Dihasilkan kode oleh `learning_cycle.py digest`. **Langkah awal "
        "resmi setiap siklus agen: baca digest ini sebelum bekerja** "
        "(D112-G). Isi: pelajaran terbaru dari registri kesalahan + "
        "pengawal aktif + sorotan papan skor + usulan perbaikan terbuka.",
        "",
        "## Pengawal permanen yang wajib diingat (dari kesalahan nyata)",
        "",
    ]
    for e in reg:
        lines.append(f"- **{e['id']} — {e['judul']}** "
                     f"[{e.get('status_pengawal', '?')}]: {e.get('pengawal', '')}")
    bernama = [e for e in reg
               if e.get("dicatat_oleh")
               and not str(e["dicatat_oleh"]).startswith("tidak terlacak")]
    lines += [
        "",
        f"Kepenulisan registri (field `dicatat_oleh`, wajib untuk "
        f"entri baru sejak D159-G): {len(bernama)} dari {len(reg)} "
        f"entri bernama pencatat; sisanya bertanda jujur 'tidak "
        f"terlacak (entri pra-D159-G)'.",
    ]
    lines += ["", "## Sorotan papan skor", ""]
    for key, label in METRIK:
        vals = [(r.get("run_id"), r.get(key)) for r in runs
                if r.get(key) is not None]
        if len(vals) >= 2:
            lines.append(f"- {label}: {vals[0][1]} ({vals[0][0]}) → "
                         f"{vals[-1][1]} ({vals[-1][0]})")
        elif vals:
            lines.append(f"- {label}: {vals[0][1]} ({vals[0][0]})")
    terbuka = [e for e in reg
               if e.get("status_pengawal") in ("terbuka", "parsial")]
    lines += ["", "## Pengawal yang belum penuh (perhatian khusus)", ""]
    if terbuka:
        for e in terbuka:
            lines.append(f"- {e['id']} ({e.get('status_pengawal')}): "
                         f"{e['judul']} — {e.get('pengawal', '')}")
    else:
        lines.append("- Tidak ada.")
    exp, sisa = _sisa_hari_kredensial()
    lines += ["", "## Pemantau waktu", ""]
    if exp and sisa is not None:
        lines.append(f"- **Kedaluwarsa kunci API Garmin: {exp}** "
                     f"(sisa {sisa} hari, W-13). Bila terlewat, "
                     f"kegagalan ambil data tampil sebagai kegagalan "
                     f"generik — perbarui kunci sebelum tanggal itu.")
    elif exp:
        lines.append(f"- **Kedaluwarsa kunci API Garmin: {exp}** "
                     f"(W-13; sisa hari tidak terhitung).")
    else:
        lines.append("- Tanggal kedaluwarsa kunci API tidak tercatat "
                     "di config.json (W-13).")
    lines += [
        "",
        "## Aturan main yang tidak berubah oleh pembelajaran",
        "",
        "- Anchor beku A1–A10, kalibrasi beku, ambang gerbang statistik, "
        "dan kontrak tes tidak diubah sistem sendiri — wajib keputusan "
        "user tercatat.",
        "- Tidak ada pembelajaran yang melemahkan gerbang.",
        "- Usulan perbaikan diri: format DECISION_NEEDED → nilai bayangan "
        "→ gerbang manusia bila kontraktual → adopsi tercatat + bukti "
        "skor → cabut kembali bila skor tak membaik.",
        "",
    ]
    DIGEST.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK DIGEST: {len(reg)} pelajaran, {len(runs)} run")
    return 0


# ---------------------------------------------------------------
# Perluasan substrat (D135-G — program perbaikan langsung audit
# ulang sistem 2026-12-03):
# - SI-11: catat_run_sinkron() dipanggil sync.py di akhir run
#   resmi; cek_substrat() memeriksa kelengkapan substrat dan
#   melapor sebagai PERINGATAN BERNAMA (tidak pernah diam).
# - W-05: catat_penjemputan() mencatat jeda penjemputan tugas
#   agen (run dibuat -> sync.py mulai) ke PENJEMPUTAN.jsonl.
# - W-13: sisa hari kedaluwarsa kredensial tampil di digest
#   (bagian "Pemantau waktu") + cek_substrat.
# - SI-07: cek_substrat mengingatkan penilaian ulang gerbang
#   bila data bertambah >= AMBANG_PENILAIAN_HARI sejak
#   penilaian terakhir (PENILAIAN_GERBANG.json).
# - W-04: cek_nomor() memeriksa keunikan nomor keputusan/entri.
# - D144-G (diagnosis muat #63, MSG-GBG-20261203-044): cek_substrat
#   juga membandingkan terbitan terakhir (sync_status.json) dengan
#   tanda terima muat Space (tanda_terima_muat.json) dan
#   memperingatkan TERBIT-BELUM-TERMUAT (E-21) bila terbitan lebih
#   baru daripada tanda terima terakhir.
# Semua fungsi di bagian ini GAGAL-LUNAK: tidak ada yang boleh
# menggagalkan run sinkron atau perintah lain.
# ---------------------------------------------------------------

STATUS_SINKRON = HERE / "sync_status.json"
SNAPSHOT = HERE / "snapshot.json"
PENDAMPING_TES = HERE / "tests_payload.json"
# Tanda terima muat (rekomendasi (4) diagnosis MSG-GBG-20261203-044,
# D144-G): sesudah saveSnapshotByRef berhasil, Space menulis berkas
# kecil ini di rumah pipeline agar substrat bisa membaca keadaan
# muat tanpa membuka store Space. Kontrak berkas (JSON):
#   {"syncId": <int>, "snapshotSha256": "<sha256 snapshot termuat>",
#    "dimuatPada": "<ISO 8601>", "sumber": "saveSnapshotByRef"}
# cek_substrat membandingkannya dengan terbitan terakhir di
# sync_status.json: terbitan lebih baru daripada tanda terima ->
# PERINGATAN TERBIT-BELUM-TERMUAT (E-21). Sisi penulisnya adalah
# ronde Space; sisi pipeline di sini hanya pembaca + peringatannya.
TANDA_TERIMA_MUAT = HERE / "tanda_terima_muat.json"
CONFIG = HERE / "config.json"
HISTORY_DB = HERE / "history.db"
PENJEMPUTAN = LEARN / "PENJEMPUTAN.jsonl"
PENILAIAN_GERBANG = LEARN / "PENILAIAN_GERBANG.json"
AMBANG_PENJEMPUTAN_DETIK = 180
AMBANG_KREDENSIAL_HARI = 180
AMBANG_PENILAIAN_HARI = 7


def _baca_json(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:
        return None


def _parse_iso(teks):
    try:
        dt = datetime.fromisoformat(teks)
        return dt if dt.tzinfo else dt.replace(tzinfo=JKT)
    except Exception:
        return None


def _sisa_hari_kredensial():
    cfg = _baca_json(CONFIG) or {}
    exp = cfg.get("keyExpiryDate")
    if not exp:
        return None, None
    try:
        sisa = (date.fromisoformat(exp)
                - datetime.now(JKT).date()).days
        return exp, sisa
    except Exception:
        return exp, None


def cek_nomor():
    """W-04: nomor keputusan (D...-G) dan nomor entri
    (Entri ...-G) masing-masing wajib tertulis tepat satu kali
    sebagai judul. Mengembalikan 0 bila bersih, 1 bila ada ganda."""
    import re
    from collections import Counter
    hasil = {}
    for kunci, path, pola in (
            ("keputusan", HERE / "DECISIONS.md", r"^## D(\d+)-G"),
            ("entri", HERE / "CHANGELOG.md", r"^## Entri (\d+)-G")):
        nomor = []
        try:
            for line in Path(path).read_text(
                    encoding="utf-8").splitlines():
                m = re.match(pola, line)
                if m:
                    nomor.append(int(m.group(1)))
        except Exception:
            pass
        ganda = sorted(n for n, c in Counter(nomor).items() if c > 1)
        hasil[kunci] = {
            "judul_terbaca": len(nomor),
            "terakhir": max(nomor) if nomor else None,
            "ganda": ganda,
        }
    bersih = all(not v["ganda"] for v in hasil.values())
    print(json.dumps(
        {"cek_nomor": "BERSIH" if bersih else "ADA GANDA", **hasil},
        ensure_ascii=False, indent=2))
    return 0 if bersih else 1
