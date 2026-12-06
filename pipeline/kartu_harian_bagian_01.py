# Bagian 01 dari modul kartu_harian - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade kartu_harian.py ke dalam ruang nama modul
# kartu_harian, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kartu Harian "Hari ini sebaiknya bagaimana" — sisi pipeline
(Gelombang Cuaca Graph; rancangan docs/research/
RISET_KAUSALITAS_FAKTOR_LUAR.md Bagian 2: Kandidat A-E, aturan
kejujuran §2.3, ranah terlarang §2.4).

Modul ini TIDAK menghitung ulang metrik dari history.db. Ia
membaca blok snapshot yang SUDAH terhitung:
- fiturGelombang1: F01 penanda deviasi (jumlah sinyal memburuk)
  dan F03 hutang tidur (nilai model + rentang + riwayat 7 hari);
- days: malam terakhir (durasi tidur, skor tidur, menit
  terjaga dari sleepAwakeSeconds, jam bangun sleepEndLocal)
  dan seri 14 hari untuk nilai tengah personal skor/terjaga
  serta nilai tengah jam bangun 14 malam terakhir;
- dailyHistoryCompact: verifikasi pola malam tenis Selasa
  (hanya dipakai pada hari Selasa);
- analisisPascaOlahraga: beban aktivitas kemarin (fakta beban +
  nilai tengah beban semua aktivitas di fakta yang sama);
- penghubungKejadian: hanya dibaca keberadaannya sebagai blok
  pola terbit (tidak dipakai sebagai pemicu langsung di sini).

Setiap baris pagi: {id, teks, labelSumber, alasanSatuKalimat,
angkaKunci, hariBerurutan}. labelSumber persis salah satu dari
LABEL_DARI_DATA / LABEL_LITERATUR. Urutan prioritas tetap:
A keselamatan > B beban pikir > C gerak > E sosial; MAKS_PAGI
= 3. Hari tanpa pemicu: satu baris netral terhitung bila data
malam terakhir ada; selain itu pagi kosong + flag jujur.

Aturan frekuensi (§2.3 butir 6) — versi deterministik sederhana:
kartu sebelumnya (dari snapshot terbit sebelumnya, diteruskan
pemanggil) membawa hariBerurutan per id. Bila kartu sebelumnya
bertanggal tepat kemarin, hitungan diteruskan (+1); bila
bertanggal sama (bangun ulang hari yang sama), hitungan
dipertahankan; selain itu mulai dari 1. Baris yang hitungannya
akan melewati 2 hari berurutan DITEKAN, kecuali pemicunya
menguat dibanding kemarin (untuk A: tidur lebih singkat dari
angkaKunci kemarin; untuk B: sinyal memburuk lebih banyak;
untuk C/E: tidak ada ukuran penguat yang jujur -> ditekan).
Baris yang ditekan dicatat terbuka di `ditekanFrekuensi`.

KATA TERLARANG untuk klaim personal (pola schema_contract +
§2.4): vonis keselamatan ("tidak aman menyetir", "aman
menyetir"), penilaian kesehatan mental, dosis obat/suplemen,
persen produktivitas personal, ramalan cedera/sakit. Daftar
KATA_TERLARANG_KARTU ditegakkan schema_contract dan tes.
"""
import statistics
from datetime import date, timedelta

LABEL_DARI_DATA = "dari datamu"
LABEL_LITERATUR = "berlaku umum dari literatur"
LABEL_SUMBER_SAH = (LABEL_DARI_DATA, LABEL_LITERATUR)
MAKS_PAGI = 3
MAKS_SORE = 1

# Ambang pemicu (rancangan riset §2.2, dinyatakan sebagai
# konstanta bernama).
AMBANG_A_TIDUR_EKSTREM_JAM = 4.0
AMBANG_TIDUR_PENDEK_JAM = 5.0
AMBANG_B_SINYAL_BURUK = 2
JEDA_KOPI_JAM = 6          # Drake 2013 (K9): kafein 6 jam sebelum
# tidur pun memangkas total tidur > 1 jam (angka populasi).
MAJU_HUTANG_MAKS_MENIT = 30

KATA_TERLARANG_KARTU = (
    "tidak aman menyetir", "aman menyetir", "tidak aman berkendara",
    "aman berkendara", "kamu depresi", "kamu cemas", "gangguan",
    "diagnosis", "diagnosa", "obat", "suplemen", "dosis",
    "melatonin", "% kurang produktif", "persen kurang produktif",
    "akan cedera", "akan sakit", "pasti celaka", "pasti kecelakaan",
)


def _fmt(v, dec=1):
    """Format angka Indonesia: ribuan titik, desimal koma."""
    if v is None:
        return None
    s = f"{float(v):,.{dec}f}"
    return s.replace(",", " ").replace(".", ",").replace(" ", ".")


def _fmt_flex(v):
    if v is None:
        return None
    s = _fmt(v, 2)
    if "," in s:
        s = s.rstrip("0").rstrip(",")
    return s


def _menit_jam(teks_iso):
    """Menit sejak 00:00 dari timestamp ISO lokal (atau None)."""
    if not teks_iso or len(teks_iso) < 16:
        return None
    try:
        return int(teks_iso[11:13]) * 60 + int(teks_iso[14:16])
    except ValueError:
        return None


def _format_jam(menit_float):
    """Menit (float, boleh negatif/melewati 1440) -> 'HH:MM'
    dengan pembulatan ke menit terdekat (floor(x+0,5))."""
    total = int(float(menit_float) % 1440 + 0.5) % 1440
    return f"{total // 60:02d}:{total % 60:02d}"


def _median(vals):
    vals = [v for v in vals if v is not None]
    return statistics.median(vals) if vals else None


def _malam_terakhir(snap):
    """Baris days terakhir yang punya data (tanggal target =
    generatedForDate bila barisnya ada, selain itu baris days
    terakhir). Mengembalikan (tanggal, baris|None)."""
    days = [d for d in (snap.get("days") or []) if isinstance(d, dict)]
    target = snap.get("generatedForDate")
    for d in reversed(days):
        if d.get("date") == target:
            return target, d
    if days:
        return days[-1].get("date"), days[-1]
    return target, None


def _tidur_jam(baris):
    if not baris or baris.get("sleepSeconds") is None:
        return None
    return round(baris["sleepSeconds"] / 3600.0, 2)


def _verifikasi_tenis_selasa(snap):
    """Verifikasi pola malam tenis Selasa dari blok
    dailyHistoryCompact snapshot (bukan karangan): untuk setiap
    tanggal Selasa dengan olahraga Raket tercatat, tidur malam
    berikutnya (baris tanggal+1) dicatat. Mengembalikan
    {n, semuaDiBawah5Jam, nilaiTengahJam, contohTanggal} bila
    minimal 5 malam terverifikasi dan SEMUANYA < 5 jam; selain
    itu None (baris Selasa tidak boleh ditulis)."""
    teks = snap.get("dailyHistoryCompact") or ""
    baris = {}
    for line in teks.splitlines()[1:]:
        sel = line.split("|")
        if len(sel) >= 7:
            try:
                baris[sel[0]] = {
                    "tidurJam": (None if sel[3] == "-"
                                 else float(sel[3])),
                    "olahraga": sel[6]}
            except ValueError:
                continue
    malam = []
    for dstr, info in sorted(baris.items()):
        try:
            d = date.fromisoformat(dstr)
        except ValueError:
            continue
        if d.weekday() != 1:  # Selasa
            continue
        if "Raket" not in (info["olahraga"] or ""):
            continue
        besok = (d + timedelta(days=1)).isoformat()
        tidur_besok = (baris.get(besok) or {}).get("tidurJam")
        if tidur_besok is None:
            continue
        malam.append((besok, tidur_besok))
    if len(malam) < 5 or not all(t < 5.0 for _, t in malam):
        return None
    return {"n": len(malam),
            "semuaDiBawah5Jam": True,
            "nilaiTengahJam": round(
                statistics.median([t for _, t in malam]), 2),
            "contohTanggal": [t for t, _ in malam[:3]],
            "sumber": "dailyHistoryCompact snapshot"}


def _kandidat_pagi(snap, cfg):
    """Daftar kandidat baris pagi terurut prioritas A,B,C,E —
    sebelum aturan frekuensi & batas MAKS_PAGI. Setiap kandidat
    membawa `_penguat` (angka yang dibandingkan untuk aturan
    frekuensi; None = tidak ada ukuran penguat)."""
    g1 = snap.get("fiturGelombang1") or {}
    f01 = g1.get("f01DeviasiMultiSinyal") or {}
    f03 = g1.get("f03HutangTidurPeluruhan") or {}
    tanggal, baris = _malam_terakhir(snap)
    tidur = _tidur_jam(baris)
    days = [d for d in (snap.get("days") or []) if isinstance(d, dict)]
    kandidat = []
    if tidur is None:
        return kandidat, tanggal, baris, tidur

    hutang = f03.get("hutangJam")
    # Ambang sepertiga tertinggi hutang: dari seri riwayat7Hari
    # blok F03 bila tersedia (dinyatakan terbuka: seri blok F03
    # hanya memuat 7 hari terakhir, bukan riwayat penuh); selain
    # itu dari rentang model rentangHutangJam (nilai tengah
    # rentang dipakai di jalur sore; untuk A jalur ini tidak
    # dipakai bila seri tidak ada -> pemicu kedua A tidak
    # dinilai, dicatat di angkaKunci).
    riwayat_hutang = [r.get("hutangJam") for r in
                      (f03.get("riwayat7Hari") or [])
                      if r.get("hutangJam") is not None]
    ambang_sepertiga = None
    sumber_ambang_hutang = None
    if len(riwayat_hutang) >= 3:
        terurut = sorted(riwayat_hutang)
        ambang_sepertiga = terurut[
            max(0, int(len(terurut) * 2 / 3) - 1)]
        sumber_ambang_hutang = (
            "sepertiga tertinggi seri riwayat7Hari blok F03 "
            f"({len(riwayat_hutang)} hari terakhir di blok; "
            "bukan riwayat penuh)")
    hutang_tinggi = (hutang is not None and ambang_sepertiga is not None
                     and hutang >= ambang_sepertiga)

    # ---- Kandidat A — kehati-hatian berkendara (prioritas 1)
    picu_a = tidur < AMBANG_A_TIDUR_EKSTREM_JAM or (
        tidur < AMBANG_TIDUR_PENDEK_JAM and hutang_tinggi)
    if picu_a:
        kandidat.append({
            "id": "A-berkendara", "_prioritas": 1, "_penguat": -tidur,
            "teks": (
                f"Semalam kamu tidur {_fmt_flex(tidur)} jam. Dalam "
                "studi kecelakaan populasi besar, tidur di bawah "
                "4 jam berhubungan dengan risiko menjadi penyebab "
                "kecelakaan belasan kali lebih tinggi. Bila harus "
                "berkendara jauh hari ini, pertimbangkan berangkat "
                "setelah tidur siang singkat, bergantian menyetir, "
                "atau menunda perjalanan yang tidak mendesak."),
            "labelSumber": LABEL_LITERATUR,
            "alasanSatuKalimat": (
                f"Baris ini muncul karena tidur semalam "
                f"{_fmt_flex(tidur)} jam"
                + (f" dan hutang tidur model {_fmt_flex(hutang)} "
                   "jam berada di sepertiga tertinggi riwayat "
                   "7 hari di blok datamu."
                   if tidur >= AMBANG_A_TIDUR_EKSTREM_JAM else
                   " — di bawah ambang 4 jam.")),
            "angkaKunci": {
                "tidurSemalamJam": tidur,
                "ambangEkstremJam": AMBANG_A_TIDUR_EKSTREM_JAM,
                "hutangTidurModelJam": hutang,
                "ambangSepertigaHutangJam": ambang_sepertiga,
                "sumberAmbangHutang": sumber_ambang_hutang,
                "sumber": "days snapshot (malam terakhir) + "
                          "fiturGelombang1.f03HutangTidurPeluruhan"},
        })

    # ---- Kandidat B — beban pikir (prioritas 2)
    n_buruk = f01.get("jumlahSinyalBuruk") or 0
    if tidur < AMBANG_TIDUR_PENDEK_JAM or n_buruk >= AMBANG_B_SINYAL_BURUK:
        kandidat.append({
            "id": "B-beban-pikir", "_prioritas": 2,
            "_penguat": float(n_buruk),
            "teks": (
                "Pemulihanmu semalam di bawah kebiasaanmu sendiri. "
                "Yang paling terpengaruh pada hari seperti ini "
                "adalah perhatian yang bertahan lama dan "
                "ketelitian — bukan kemampuanmu berpikir. Taruh "
                "pekerjaan yang paling menuntut fokus di awal "
                "hari, beri jeda lebih sering, dan bila ada "
                "keputusan besar yang tidak mendesak, menundanya "
                "ke besok adalah pilihan yang didukung bukti. "
                "Kopi akan membantu rasa kantuk, tetapi studi "
                "menunjukkan kualitas keputusan tetap menurun "
                "meski rasa kantuk hilang."),
            "labelSumber": LABEL_LITERATUR,
            "alasanSatuKalimat": (
                f"Baris ini muncul karena tidur semalam "
                f"{_fmt_flex(tidur)} jam dan {n_buruk} sinyal "
                "tubuhmu menyimpang searah-buruk hari ini."),
            "angkaKunci": {
                "tidurSemalamJam": tidur,
                "jumlahSinyalBurukF01": n_buruk,
                "sumber": "days snapshot + fiturGelombang1."
                          "f01DeviasiMultiSinyal"},
        })

    # ---- Kandidat C — gerak (prioritas 3)
    # Beban kemarin: entri analisisPascaOlahraga bertanggal
    # target-1; "tinggi" = beban di atas nilai tengah beban
    # semua aktivitas pada fakta entri yang sama (ambang dari
    # blok itu sendiri, dinyatakan di angkaKunci).
    beban_kemarin = None
    if tanggal:
        kemarin = (date.fromisoformat(tanggal)
                   - timedelta(days=1)).isoformat()
        for entri in ((snap.get("analisisPascaOlahraga") or {})
                      .get("perAktivitas") or {}).values():
            if entri.get("tanggal") == kemarin:
                fakta = (entri.get("fakta") or {})
                beban_kemarin = {
                    "tanggal": kemarin, "nama": entri.get("nama"),
                    "beban": (fakta.get("ringkasan") or {}).get("beban"),
                    "durasiMenit": (fakta.get("ringkasan") or {}).get(
                        "durasiMenit"),
                    "nilaiTengahSemua": (fakta.get("intensitas")
                                         or {}).get("nilaiTengahSemua"),
                    "labelSemua": (fakta.get("intensitas") or {}).get(
                        "labelSemua")}
                break
    beban_tinggi = (beban_kemarin is not None
                    and beban_kemarin["beban"] is not None
                    and beban_kemarin["nilaiTengahSemua"] is not None
                    and beban_kemarin["beban"]
                    > beban_kemarin["nilaiTengahSemua"])
    if tidur < AMBANG_TIDUR_PENDEK_JAM and beban_tinggi:
        kandidat.append({
            "id": "C-gerak-ringan", "_prioritas": 3, "_penguat": None,
            "teks": (
                f"Setelah malam {_fmt_flex(tidur)} jam dan sesi "
                f"berat kemarin ({beban_kemarin['nama']}, "
                f"{_fmt_flex(beban_kemarin['durasiMenit'])} menit), "
                "hari ini lebih cocok untuk gerak ringan — jalan "
                "santai atau peregangan."),
            "labelSumber": LABEL_DARI_DATA,
            "alasanSatuKalimat": (
                f"Baris ini muncul karena tidur semalam di bawah "
                f"5 jam dan beban sesi kemarin "
                f"{_fmt_flex(beban_kemarin['beban'])} berada di "
                f"atas nilai tengah beban semua aktivitasmu "
                f"{_fmt_flex(beban_kemarin['nilaiTengahSemua'])}."),
            "angkaKunci": {
                "tidurSemalamJam": tidur,
                "bebanKemarin": beban_kemarin["beban"],
                "nilaiTengahBebanSemua": beban_kemarin[
                    "nilaiTengahSemua"],
                "aktivitasKemarin": beban_kemarin["nama"],
                "tanggalKemarin": beban_kemarin["tanggal"],
                "sumber": "analisisPascaOlahraga snapshot (fakta "
                          "aktivitas kemarin)"},
        })
    elif n_buruk == 0 and tidur >= AMBANG_TIDUR_PENDEK_JAM \
            and not beban_tinggi:
        kandidat.append({
            "id": "C-sesi-lebih-berat", "_prioritas": 3,
            "_penguat": None,
            "teks": (
                "Pemulihanmu semalam dalam kebiasaanmu dan beban "
                "kemarin tidak tinggi — hari ini cocok untuk sesi "
                "yang lebih berat bila kamu memang berencana "
                "berolahraga."),
            "labelSumber": LABEL_DARI_DATA,
            "alasanSatuKalimat": (
                f"Baris ini muncul karena tidur semalam "
                f"{_fmt_flex(tidur)} jam, tidak ada sinyal tubuh "
                "yang menyimpang searah-buruk, dan beban kemarin "
                "tidak di atas nilai tengah bebanmu."),
            "angkaKunci": {
                "tidurSemalamJam": tidur,
                "jumlahSinyalBurukF01": n_buruk,
                "bebanKemarin": (beban_kemarin or {}).get("beban"),
                "sumber": "fiturGelombang1.f01DeviasiMultiSinyal "
                          "+ analisisPascaOlahraga snapshot"},
        })
    # Konteks Selasa (label dari datamu) — hanya pada hari
    # Selasa dan hanya bila terverifikasi dari blok snapshot.
    if tanggal and date.fromisoformat(tanggal).weekday() == 1:
        ver = _verifikasi_tenis_selasa(snap)
        if ver is not None:
            kandidat.append({
                "id": "C-tenis-selasa", "_prioritas": 3,
                "_penguat": None,
                "teks": (
                    "Hari ini Selasa — hari tenismu. Dalam "
                    f"datamu, malam sesudah tenis Selasa tidak "
                    f"pernah mencapai 5 jam ({ver['n']} dari "
                    f"{ver['n']} kali, nilai tengah "
                    f"{_fmt_flex(ver['nilaiTengahJam'])} jam). "
                    "Bila jadwal memungkinkan, selesai lebih awal "
                    "memberi malam ini peluang lebih baik."),
                "labelSumber": LABEL_DARI_DATA,
                "alasanSatuKalimat": (
                    "Baris ini muncul karena hari ini Selasa dan "
                    "pola malam sesudah tenis Selasa terverifikasi "
                    "dari indeks harian snapshot."),
                "angkaKunci": {
                    "nMalamTenisSelasa": ver["n"],
                    "nilaiTengahTidurBerikutJam": ver[
                        "nilaiTengahJam"],
                    "contohTanggal": ver["contohTanggal"],
                    "sumber": ver["sumber"]},
            })

    # ---- Kandidat E — sosial (prioritas 5, terendah)
    skor = baris.get("sleepScore")
    terjaga_mnt = (None if baris.get("sleepAwakeSeconds") is None
                   else baris["sleepAwakeSeconds"] / 60.0)
    skor_semua = [d.get("sleepScore") for d in days]
    terjaga_semua = [d["sleepAwakeSeconds"] / 60.0 for d in days
                     if d.get("sleepAwakeSeconds") is not None]
    med_skor = _median(skor_semua)
    med_terjaga = _median(terjaga_semua)
    if skor is not None and terjaga_mnt is not None \
            and med_skor is not None and med_terjaga is not None \
            and skor < med_skor and terjaga_mnt > med_terjaga:
        kandidat.append({
            "id": "E-sosial", "_prioritas": 5, "_penguat": None,
            "teks": (
                "Tidurmu semalam terputus-putus. Studi "
                "menunjukkan sesudah malam seperti itu orang "
                "cenderung lebih mudah tersinggung dan menjaga "
                "jarak tanpa sadar. Bila ada pembicaraan sulit "
                "dengan keluarga atau rekan hari ini, memilih "
                "waktu yang lebih tenang — atau menundanya — "
                "bisa membantu. Ini bukan tentang kamu; ini efek "
                "malam yang buruk pada hampir semua orang."),
            "labelSumber": LABEL_LITERATUR,
            "alasanSatuKalimat": (
                f"Baris ini muncul karena skor tidur semalam "
                f"{skor} di bawah nilai tengah personalmu "
                f"{_fmt_flex(med_skor)} dan waktu terjaga "
                f"{_fmt_flex(terjaga_mnt)} menit di atas nilai "
                f"tengah personalmu {_fmt_flex(med_terjaga)} "
                "menit."),
            "angkaKunci": {
                "skorTidurSemalam": skor,
                "nilaiTengahSkorTidur": med_skor,
                "menitTerjagaSemalam": round(terjaga_mnt, 1),
                "nilaiTengahMenitTerjaga": (
                    None if med_terjaga is None
                    else round(med_terjaga, 1)),
                "sumber": "days snapshot (14 hari terakhir)"},
        })
    kandidat.sort(key=lambda k: (k["_prioritas"], k["id"]))
    return kandidat, tanggal, baris, tidur


def _terapkan_frekuensi(kandidat, kartu_sebelumnya, tanggal):
    """Aturan frekuensi §2.3 butir 6 (lihat docstring modul).
    Mengembalikan (baris_final_mentah, ditekan) — baris_final
    belum dibatasi MAKS_PAGI."""
    prev_by_id = {}
    prev_tanggal = None
    if isinstance(kartu_sebelumnya, dict):
        prev_tanggal = kartu_sebelumnya.get("tanggal")
        for b in kartu_sebelumnya.get("pagi") or []:
            if isinstance(b, dict) and b.get("id"):
                prev_by_id[b["id"]] = b
    kemarin = None
    if tanggal:
        kemarin = (date.fromisoformat(tanggal)
                   - timedelta(days=1)).isoformat()
    final, ditekan = [], []
    for k in kandidat:
        hitungan = 1
        prev = prev_by_id.get(k["id"])
        if prev is not None and prev_tanggal == tanggal:
            hitungan = int(prev.get("hariBerurutan") or 1)
        elif prev is not None and prev_tanggal == kemarin:
            hitungan = int(prev.get("hariBerurutan") or 1) + 1
        if hitungan > 2:
            # Boleh lanjut hanya bila pemicu MENGUAT dibanding
            # kemarin (ukuran _penguat lebih besar; untuk A
            # _penguat = -tidur sehingga tidur lebih singkat =
            # penguat lebih besar).
            penguat_prev = None
            if prev is not None:
                ak_prev = prev.get("angkaKunci") or {}
                if k["id"] == "A-berkendara" \
                        and ak_prev.get("tidurSemalamJam") is not None:
                    penguat_prev = -float(ak_prev["tidurSemalamJam"])
                elif k["id"] == "B-beban-pikir" \
                        and ak_prev.get("jumlahSinyalBurukF01") \
                        is not None:
                    penguat_prev = float(ak_prev["jumlahSinyalBurukF01"])
            menguat = (k.get("_penguat") is not None
                       and penguat_prev is not None
                       and k["_penguat"] > penguat_prev)
            if not menguat:
                ditekan.append({
                    "id": k["id"], "hariBerurutanAkanMenjadi": hitungan,
                    "alasan": "Baris yang sama sudah tampil 2 hari "
                              "berurutan tanpa pemicu yang menguat "
                              "(aturan frekuensi riset 2.3 butir 6)."})
                continue
        k["hariBerurutan"] = hitungan
        final.append(k)
    return final, ditekan
