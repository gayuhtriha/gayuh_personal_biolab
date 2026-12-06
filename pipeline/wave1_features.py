"""Gelombang 1 Gayuh BioLab Graph (D58-G..D62-G, 2026-12-02) — modul
hitung fitur F01–F05 untuk blok snapshot `fiturGelombang1`.

Pemilik: agen computation. Semua angka dihitung kode deterministik
dari history.db; tidak ada estimasi model. Hari/sinyal tanpa data =
null jujur (bukan 0 palsu). Statistik robust memakai ulang
`baselines.robust_stats` (median + MAD x faktorMad) — tidak ada
logika statistik duplikat yang berbeda.

F01 Penanda Deviasi Multi-Sinyal Personal (P22/P23/P11, D59-G)
F02 Keteraturan Tidur Proksi (P04/P06, D60-G) — nama "SRI" dilarang
F03 Hutang Tidur Peluruhan Lambat (P05, D61-G)
F04 Transparansi Body Battery & stres Garmin (P12/P13, D62-G)
F05 Panel Konteks Mingguan Empat Sinyal Malam (P15/P13, D62-G)
"""
import statistics
from datetime import date, datetime, timedelta

import baselines as _bl

LABEL_F01 = "Deviasi dari kebiasaan Anda"
CATATAN_F01 = ("Penanda ini menunjukkan deviasi dari kebiasaan "
               "personal Anda. Ini bukan risiko penyakit, bukan "
               "probabilitas infeksi, dan bukan diagnosis.")
LABEL_BB = ("Body Battery adalah skor komposit Garmin; formula "
            "tidak dipublikasikan dan belum tervalidasi peer-review "
            "sebagai skor (P12). Nilai ini selalu ditampilkan "
            "bersama komponen mentahnya.")
LABEL_STRES = ("Skor stres Garmin adalah indeks fisiologis Garmin, "
               "bukan ukuran stres psikologis yang dirasakan (P13).")

# kunci, kolom daily, label, satuan tampil, arah buruk, pembagi tampil
SINYAL_F01 = [
    ("rhr", "resting_hr", "Detak jantung istirahat", "bpm",
     "tinggi", 1.0),
    ("hrv", "hrv_last_night", "HRV semalam", "ms", "rendah", 1.0),
    ("respirasiTidur", "respirasi_tidur", "Respirasi tidur", "/mnt",
     "tinggi", 1.0),
    ("respirasiBangun", "respirasi_bangun", "Respirasi bangun", "/mnt",
     "tinggi", 1.0),
    ("langkah", "steps", "Langkah", "langkah", "rendah", 1.0),
    ("tidur", "sleep_seconds", "Durasi tidur", "jam", "rendah", 3600.0),
]

KOLOM_DAILY = ("date, resting_hr, hrv_last_night, respirasi_tidur,"
               " respirasi_bangun, steps, sleep_seconds,"
               " sleep_start_local, sleep_end_local, stress_avg,"
               " bb_max, bb_min, bb_latest, bb_charged, bb_drained")


def _rows(conn, end_date):
    """Semua baris daily sampai end_date, menaik tanggal, sebagai dict."""
    cur = conn.execute(
        f"SELECT {KOLOM_DAILY} FROM daily WHERE date <= ?"
        " ORDER BY date ASC", (end_date,))
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def _z_dan_buruk(nilai, jendela, faktor_mad, ambang, arah_buruk):
    """(z, median, sd_robust, menyimpang_buruk) satu nilai vs jendela.

    jendela: daftar nilai valid (tanpa None). Bila sampel kurang dari
    min_sampel pemanggil menyaring sebelumnya; fungsi ini murni.
    sd_robust == 0 -> z None; buruk bila nilai berbeda dari median
    pada arah buruk (D59-G)."""
    if nilai is None or not jendela:
        return None, None, None, False
    median, sd = _bl.robust_stats([float(v) for v in jendela],
                                  faktor_mad)
    if sd == 0:
        buruk = (nilai > median) if arah_buruk == "tinggi" \
            else (nilai < median)
        return None, median, sd, bool(buruk)
    z = (float(nilai) - median) / sd
    buruk = z >= ambang if arah_buruk == "tinggi" else z <= -ambang
    return z, median, sd, bool(buruk)


def penanda_harian(rows, cfg_bl, jendela_hari=28, lolos=None):
    """Daftar penanda per tanggal (untuk semua tanggal yang jendela
    sebelumnya punya cukup sampel): {tanggal, jumlahSinyalBuruk,
    aktif, sinyal:{kunci: {...}}}.

    cfg_bl: blok config baseline (faktorMad, ambangMaknaZ, minSampel).
    Baseline per tanggal T memakai nilai valid pada (T-jendela, T)
    — 28 hari sebelum T, T sendiri tidak ikut (D59-G).

    Gelombang 4 (D79-G; audit A-02): bila `lolos` diberikan (himpunan
    tanggal yang lolos saringan yang sama dengan baselines —
    siang PENUH/STANDAR, tanggal FINAL, tidak dikecualikan user),
    jendela hanya memakai tanggal lolos, supaya patokan kebiasaan
    F01 sama dengan patokan kartu baseline untuk hari yang sama.
    `lolos=None` (DB fixture tanpa tabel konteks) = tanpa saringan,
    perilaku lama persis."""
    faktor = float(cfg_bl.get("faktorMad") or 1.4826)
    ambang = float(cfg_bl.get("ambangMaknaZ") or 1.0)
    min_sampel = int(cfg_bl.get("minSampel") or 14)
    by_date = {r["date"]: r for r in rows}
    dates = sorted(by_date)
    out = []
    for dstr in dates:
        t = date.fromisoformat(dstr)
        awal = (t - timedelta(days=jendela_hari)).isoformat()
        sinyal = {}
        n_buruk = 0
        for kunci, kolom, label, satuan, arah, pembagi in SINYAL_F01:
            jendela = [by_date[d][kolom] for d in dates
                       if awal <= d < dstr
                       and (lolos is None or d in lolos)
                       and by_date[d].get(kolom) is not None]
            nilai = by_date[dstr].get(kolom)
            if len(jendela) < min_sampel or nilai is None:
                sinyal[kunci] = {
                    "label": label, "satuan": satuan,
                    "nilai": (None if nilai is None else
                              round(float(nilai) / pembagi, 2)),
                    "median28": None, "sdRobust": None, "z": None,
                    "nJendela": len(jendela),
                    "menyimpangBuruk": False, "kalibrasi": True}
                continue
            z, median, sd, buruk = _z_dan_buruk(
                float(nilai), jendela, faktor, ambang, arah)
            if buruk:
                n_buruk += 1
            sinyal[kunci] = {
                "label": label, "satuan": satuan,
                "nilai": round(float(nilai) / pembagi, 2),
                "median28": round(median / pembagi, 2),
                "sdRobust": round(sd / pembagi, 2),
                "z": (None if z is None else round(z, 2)),
                "nJendela": len(jendela),
                "menyimpangBuruk": buruk, "kalibrasi": False}
        out.append({"tanggal": dstr, "jumlahSinyalBuruk": n_buruk,
                    "aktif": n_buruk >= 2, "sinyal": sinyal})
    return out


def hitung_f01(rows, cfg_bl, lolos=None):
    penanda = penanda_harian(rows, cfg_bl, lolos=lolos)
    if not penanda:
        return {"label": LABEL_F01, "tanggal": None, "aktif": False,
                "hariBerurutan": 0, "jumlahSinyalBuruk": 0,
                "sinyal": {}, "kemarin": None, "riwayat7Hari": [],
                "catatan": CATATAN_F01}
    terakhir = penanda[-1]
    kemarin = penanda[-2] if len(penanda) >= 2 else None
    berurutan = 0
    for p in reversed(penanda):
        if p["aktif"]:
            berurutan += 1
        else:
            break
    return {
        "label": LABEL_F01,
        "tanggal": terakhir["tanggal"],
        "aktif": bool(terakhir["aktif"] and kemarin
                      and kemarin["aktif"]),
        "hariBerurutan": berurutan,
        "jumlahSinyalBuruk": terakhir["jumlahSinyalBuruk"],
        "sinyal": terakhir["sinyal"],
        "kemarin": (None if kemarin is None else {
            "tanggal": kemarin["tanggal"],
            "jumlahSinyalBuruk": kemarin["jumlahSinyalBuruk"],
            "aktif": kemarin["aktif"]}),
        "riwayat7Hari": [
            {"tanggal": p["tanggal"],
             "jumlahSinyalBuruk": p["jumlahSinyalBuruk"],
             "aktif": p["aktif"]} for p in penanda[-7:]],
        "catatan": CATATAN_F01}


def _menit_dari_awal_hari(iso_ts):
    """Menit (float) sejak 00:00 waktu lokal dari timestamp ISO."""
    dt = datetime.fromisoformat(iso_ts)
    return dt.hour * 60 + dt.minute + dt.second / 60.0


def _geser_referensi(menit, referensi):
    """Geser menit jam ke sumbu yang tidak memotong tengah malam:
    ((menit - referensi) mod 1440). Untuk jam mulai tidur referensi
    18:00 (1080) — 23:19 -> 319, 01:45 -> 465 (D60-G)."""
    return (menit - referensi) % 1440


def _sd_sampel(values):
    if len(values) < 2:
        return None
    return statistics.stdev(values)


def _sd_atau_none(values, min_n):
    if len(values) < min_n:
        return None
    sd = _sd_sampel(values)
    return None if sd is None else round(sd, 1)


def hitung_f02(rows, end_date, jendela_hari=28):
    """rows: semua baris menaik. Jendela = jendela_hari kalender
    terakhir sampai end_date; memakai malam valid yang ada."""
    t = date.fromisoformat(end_date)
    awal = (t - timedelta(days=jendela_hari - 1)).isoformat()
    malam = []
    for r in rows:
        if not (awal <= r["date"] <= end_date):
            continue
        s, e = r.get("sleep_start_local"), r.get("sleep_end_local")
        if not s or not e:
            continue
        mulai = _geser_referensi(_menit_dari_awal_hari(s), 1080)
        bangun = _menit_dari_awal_hari(e)
        durasi_mnt = (datetime.fromisoformat(e)
                      - datetime.fromisoformat(s)).total_seconds() / 60.0
        tengah = _geser_referensi(
            (_menit_dari_awal_hari(s) + durasi_mnt / 2.0) % 1440, 1080)
        malam.append({"tanggal": r["date"], "mulai": mulai,
                      "bangun": bangun, "tengah": tengah})
    hasil = {"jendelaHari": jendela_hari, "nValid": len(malam),
             "tanggalAkhir": end_date,
             # Gelombang 4 (D79-G; audit A-07): penanda jendela
             # jujur — malam valid pertama & terakhir yang benar-
             # benar tercatat, agar "28 hari" tidak dibaca sebagai
             # 28 malam teramati.
             "malamTercatatDari": (malam[0]["tanggal"] if malam
                                   else None),
             "malamTercatatSampai": (malam[-1]["tanggal"] if malam
                                     else None)}
    for kunci, label in (("mulai", "jamMulaiTidur"),
                         ("bangun", "jamBangun"),
                         ("tengah", "titikTengahTidur")):
        vals = [m[kunci] for m in malam]
        sd = _sd_atau_none(vals, 7)
        terakhir7 = [m[kunci] for m in malam[-7:]]
        sebelum7 = [m[kunci] for m in malam[-14:-7]]
        sd_t = _sd_atau_none(terakhir7, 5)
        sd_s = _sd_atau_none(sebelum7, 5)
        hasil[label] = {
            "sdMenit": sd,
            "trenSd7Vs7Menit": {
                "sd7Terakhir": sd_t, "sd7Sebelumnya": sd_s,
                "selisihMenit": (None if sd_t is None or sd_s is None
                                 else round(sd_t - sd_s, 1))}}
    # SI-15 (D142-G): social jetlag — selisih titik-tengah tidur
    # hari bebas (Sabtu–Minggu) vs hari kerja (Senin–Jumat,
    # menurut tanggal catatan malam), pada sumbu jangkar 18:00
    # yang sama dengan titik-tengah di atas. Butuh >= 3 malam per
    # kelompok; selain itu None jujur. Bentuk jujur pengganti SRI
    # — angka ini TIDAK dinamai/diindeks "SRI" (rumus SRI asli
    # butuh epoch 24 jam yang tidak dimiliki API).
    kerja = [m["tengah"] for m in malam
             if date.fromisoformat(m["tanggal"]).weekday() < 5]
    bebas = [m["tengah"] for m in malam
             if date.fromisoformat(m["tanggal"]).weekday() >= 5]

    def _jam_sumbu(menit):
        total = int(round((1080 + menit) % 1440))
        return f"{total // 60:02d}:{total % 60:02d}"

    if len(kerja) >= 3 and len(bebas) >= 3:
        t_kerja = sum(kerja) / len(kerja)
        t_bebas = sum(bebas) / len(bebas)
        selisih = t_bebas - t_kerja
        social_jetlag = {
            "selisihMenit": round(abs(selisih), 1),
            "titikTengahHariKerja": _jam_sumbu(t_kerja),
            "titikTengahHariBebas": _jam_sumbu(t_bebas),
            "nHariKerja": len(kerja), "nHariBebas": len(bebas),
            "arah": ("titik tengah tidur lebih larut di hari "
                     "bebas" if selisih > 5 else
                     "titik tengah tidur lebih awal di hari "
                     "bebas" if selisih < -5 else
                     "titik tengah tidur hampir sama antara hari "
                     "kerja dan hari bebas"),
            "label": "social jetlag — geser jam tidur hari bebas "
                     "vs hari kerja"}
    else:
        social_jetlag = {
            "selisihMenit": None,
            "titikTengahHariKerja": None,
            "titikTengahHariBebas": None,
            "nHariKerja": len(kerja), "nHariBebas": len(bebas),
            "arah": None,
            "label": "social jetlag — geser jam tidur hari bebas "
                     "vs hari kerja",
            "catatan": "Belum cukup malam per kelompok (butuh "
                       ">= 3 malam hari kerja dan >= 3 malam hari "
                       "bebas dalam jendela)."}
    hasil["socialJetlag"] = social_jetlag
    hasil["catatan"] = (
        "Keteraturan dihitung dari sebaran jam tidur pada malam "
        "yang tercatat. Dalam jendela 28 hari ini, jam mulai dan "
        f"bangun tidur tercatat untuk {len(malam)} malam"
        + (f" (dari {malam[0]['tanggal']} sampai {end_date})"
           if malam else "")
        + "; malam lain tidak punya catatan jam tidur sehingga "
          "tidak ikut dinilai. Ini ukuran keteraturan sederhana, "
          "bukan indeks keteraturan tidur (SRI).")
    return hasil


def hutang_tidur_saldo(seri, kebutuhan_jam, paruh_waktu_hari):
    """Saldo hutang tidur (jam) untuk seri menaik [(tanggal,
    durasi_jam|None)] — model saldo D61-G. Mengembalikan
    (saldo_akhir, riwayat [{tanggal, hutangJam}])."""
    if paruh_waktu_hari and paruh_waktu_hari > 0:
        luruh = 0.5 ** (1.0 / float(paruh_waktu_hari))
    else:
        luruh = 1.0
    saldo = 0.0
    riwayat = []
    for tanggal, durasi in seri:
        if durasi is None:
            # Gelombang 4 (D77-G; audit A-12): malam TANPA data —
            # saldo BEKU (tidak luruh, tidak berubah). Versi lama
            # meluruhkan saldo pada malam kosong, seolah-olah
            # hutang berkurang tanpa ada tidur yang tercatat.
            riwayat.append({"tanggal": tanggal,
                            "hutangJam": round(saldo, 2),
                            "tanpaData": True})
            continue
        saldo *= luruh
        net = float(durasi) - float(kebutuhan_jam)
        if net < 0:
            saldo += -net
        else:
            saldo = max(0.0, saldo - net)
        riwayat.append({"tanggal": tanggal,
                        "hutangJam": round(saldo, 2)})
    return round(saldo, 2), riwayat


def hitung_f03(rows, kebutuhan_jam, paruh_waktu_hari):
    seri = [(r["date"], (None if r.get("sleep_seconds") is None
                         else r["sleep_seconds"] / 3600.0))
            for r in rows]
    saldo, riwayat = hutang_tidur_saldo(
        seri, kebutuhan_jam, paruh_waktu_hari)
    terakhir = rows[-1] if rows else {}
    durasi_terakhir = (None if terakhir.get("sleep_seconds") is None
                       else terakhir["sleep_seconds"] / 3600.0)
    defisit_semalam = (None if durasi_terakhir is None else
                       round(max(0.0, float(kebutuhan_jam)
                                 - durasi_terakhir), 2))
    # Gelombang 4 (D77-G; audit A-05, FIX-2): saldo sangat peka pada
    # tetapan paruh waktu yang tidak punya dasar paper — terbitkan
    # RENTANG jujur dari tiga paruh waktu (7/14/28 hari) di samping
    # nilai model terpilih config, agar ketidakpastian terlihat.
    per_paruh = {}
    for paruh_x in (7, 14, 28):
        saldo_x, _riw = hutang_tidur_saldo(
            seri, kebutuhan_jam, paruh_x)
        per_paruh[str(paruh_x)] = saldo_x
    bawah = min(per_paruh.values())
    atas = max(per_paruh.values())
    rentang = {"bawahJam": bawah, "atasJam": atas,
               "perParuhWaktuHari": per_paruh}
    # SI-16 (D142-G): defisit TERUKUR 7 malam terakhir — defisit
    # kotor terhadap kebutuhan dasar, dihitung langsung dari
    # catatan tidur (TANPA peluruhan, TANPA bobot, TANPA asumsi
    # model) — menjadi angka depan blok ini. Rentang model turun
    # menjadi pita kualitatif berlabel skenario asumsi.
    terukur = [(tg, du) for tg, du in seri if du is not None][-7:]
    def_rincian = []
    def_total = 0.0
    for tg, du in terukur:
        d_t = max(0.0, float(kebutuhan_jam) - float(du))
        def_total += d_t
        def_rincian.append({"tanggal": tg,
                            "durasiJam": round(float(du), 2),
                            "defisitJam": round(d_t, 2)})
    defisit_terukur = round(def_total, 2)

    def _koma(x):
        return f"{x:.2f}".rstrip("0").rstrip(".").replace(".", ",")

    teks_terukur = (
        f"Dalam 7 malam terakhir, tidurmu kurang "
        f"{_koma(defisit_terukur)} jam dari kebutuhan "
        f"{_koma(float(kebutuhan_jam))} jam per malam — dihitung "
        f"langsung dari catatan tidurmu, tanpa model.")
    teks_rentang = (
        teks_terukur
        + f" Perkiraan model jangka panjangnya sekitar "
          f"{round(bawah)}–{round(atas)} jam, tetapi angka itu "
          f"berupa rentang perkiraan yang sangat bergantung pada "
          f"asumsi seberapa cepat hutang dianggap luruh (nilai "
          f"model yang dipakai aplikasi: "
          f"{f'{saldo:.1f}'.replace('.', ',')} jam) — bukan angka "
          f"terukur.")
    label_kejujuran = (
        "Hutang tidur yang menumpuk lama tidak lunas hanya dengan "
        "1–2 malam tidur panjang; pemulihannya berjalan lintas "
        "malam, sedikit demi sedikit.")
    jembatan = (
        "Tiga angka hutang di sistem ini berbeda tugas dan tidak "
        "harus sama: (1) defisit 7 malam TERUKUR di blok ini — "
        "kekurangan tidur sepekan terakhir dihitung langsung "
        "tanpa bobot dan tanpa asumsi; (2) 'utang 7 hari' Pelatih "
        "Tidur — defisit BERBOBOT (malam terbaru berbobot "
        "terbesar) yang dipakai menghitung kebutuhan tidur malam "
        "ini; (3) saldo model peluruhan di blok ini — perkiraan "
        "jangka panjang yang bergantung pada asumsi kecepatan "
        "luruh.")
    return {"tanggal": terakhir.get("date"),
            "defisit7MalamTerukurJam": defisit_terukur,
            "defisit7MalamRincian": def_rincian,
            "defisit7MalamTeks": teks_terukur,
            "hutangJam": saldo,
            "rentangHutangJam": rentang,
            "pitaModelKualitatif": {
                "label": "perkiraan model — skenario asumsi "
                         "peluruhan (paruh waktu 7/14/28 hari)",
                "hutangModelJam": saldo,
                "rentangJam": rentang,
                "catatan": "Bukan angka terukur; lebar rentangnya "
                           "menunjukkan ketidakpastian asumsinya."},
            "labelKejujuran": label_kejujuran,
            "jembatanModelHutang": jembatan,
            "hutangTeks": teks_rentang,
            "defisitSemalamJam": defisit_semalam,
            "kebutuhanTidurJam": kebutuhan_jam,
            "paruhWaktuHari": paruh_waktu_hari,
            "riwayat7Hari": riwayat[-7:],
            "catatan": ("Angka depan blok ini adalah defisit 7 "
                        "malam terukur; saldo model di bawahnya "
                        "meluruh perlahan (paruh waktu sesuai "
                        "config) dan hanya berkurang sebesar "
                        "surplus tidur malam berikutnya. "
                        + label_kejujuran + " Malam tanpa catatan "
                        "tidur tidak mengubah saldo model. Karena "
                        "kecepatan luruh tidak punya dasar "
                        "pengukuran yang pasti, saldo model "
                        "disajikan sebagai pita kualitatif "
                        "(rentang dari tiga kecepatan luruh: "
                        "paruh waktu 7, 14, dan 28 hari), bukan "
                        "angka utama.")}


def hitung_f04(rows):
    r = rows[-1] if rows else {}
    tidur_jam = (None if r.get("sleep_seconds") is None
                 else round(r["sleep_seconds"] / 3600.0, 2))
    return {
        "tanggal": r.get("date"),
        "bodyBattery": {
            "nilai": {"maks": r.get("bb_max"), "min": r.get("bb_min"),
                      "terakhir": r.get("bb_latest"),
                      "terisi": r.get("bb_charged"),
                      "terkuras": r.get("bb_drained")},
            "komponenMentah": {
                "hrvMs": r.get("hrv_last_night"),
                "rhrBpm": r.get("resting_hr"),
                "stresRataRata": r.get("stress_avg"),
                "tidurJam": tidur_jam,
                "langkah": r.get("steps")},
            "label": LABEL_BB},
        "stres": {"nilai": r.get("stress_avg"), "label": LABEL_STRES}}


def _rata(values):
    vals = [float(v) for v in values if v is not None]
    if not vals:
        return None, 0
    return round(sum(vals) / len(vals), 2), len(vals)


def _tengah(values):
    """Nilai tengah (median) kanonis D75-G; (None, 0) bila kosong."""
    import statistics
    vals = [float(v) for v in values if v is not None]
    if not vals:
        return None, 0
    return round(statistics.median(vals), 2), len(vals)


def hitung_f05(rows, end_date, kecualikan=None):
    """Panel mingguan F05. SI-17 (D140-G): tanggal di `kecualikan`
    (hari berjalan) dikeluarkan dari kedua jendela — sama seperti
    blok insights. SI-20 (D140-G): setiap blok metrik menerbitkan
    `nilaiTengah` (median kanonis) di samping `rataRata` yang
    berlabel eksplisit; blok stres juga nilai tengah kedua jendela
    + selisihnya. Konsumen narasi (insight_engine) membaca nilai
    tengah."""
    t = date.fromisoformat(end_date)
    awal7 = (t - timedelta(days=6)).isoformat()
    awal14 = (t - timedelta(days=13)).isoformat()
    kec = set(kecualikan or ())
    j7 = [r for r in rows if awal7 <= r["date"] <= end_date
          and r["date"] not in kec]
    j7s = [r for r in rows if awal14 <= r["date"] < awal7
           and r["date"] not in kec]

    def blok(jendela, kolom, pembagi=1.0):
        nilai = [None if r.get(kolom) is None
                 else r[kolom] / pembagi for r in jendela]
        rata, n = _rata(nilai)
        tengah, _ = _tengah(nilai)
        return {"rataRata": rata, "nilaiTengah": tengah, "n": n}

    stres7 = blok(j7, "stress_avg")
    stres7s = blok(j7s, "stress_avg")
    selisih = (None if stres7["rataRata"] is None
               or stres7s["rataRata"] is None else
               round(stres7["rataRata"] - stres7s["rataRata"], 2))
    selisih_tengah = (None if stres7["nilaiTengah"] is None
                      or stres7s["nilaiTengah"] is None else
                      round(stres7["nilaiTengah"]
                            - stres7s["nilaiTengah"], 2))
    return {
        "tanggalAkhir": end_date, "jendelaHari": 7,
        "tidurJam": blok(j7, "sleep_seconds", 3600.0),
        "rhrBpm": blok(j7, "resting_hr"),
        "hrvMs": blok(j7, "hrv_last_night"),
        "respirasiTidur": blok(j7, "respirasi_tidur"),
        "stres": {"rataRata7Hari": stres7["rataRata"],
                  "nilaiTengah7Hari": stres7["nilaiTengah"],
                  "n": stres7["n"],
                  "rataRata7HariSebelumnya": stres7s["rataRata"],
                  "nilaiTengah7HariSebelumnya":
                      stres7s["nilaiTengah"],
                  "nSebelumnya": stres7s["n"],
                  "selisih": selisih,
                  "selisihNilaiTengah": selisih_tengah},
        "catatan": ("Panel konteks mingguan untuk membaca tren "
                    "(prinsip 3 lapis), bukan skor prediksi dan "
                    "bukan keputusan harian.")}


def _tanggal_lolos(conn, end_date):
    """Himpunan tanggal lolos saringan baseline (siang PENUH/
    STANDAR + FINAL + tidak dikecualikan user) sampai end_date —
    predikat yang sama dengan baselines.compute_and_store
    (Gelombang 4, D79-G; audit A-02). Mengembalikan None bila
    tabel konteks tidak ada (DB fixture/lama): pemanggil lalu
    memakai perilaku tanpa saringan."""
    try:
        siang = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status_siang FROM completeness"
            " WHERE date <= ?", (end_date,))}
        if not siang:
            return None
        final = {r[0]: r[1] for r in conn.execute(
            "SELECT date, status FROM date_finality"
            " WHERE date <= ?", (end_date,))}
        dikec = {r[0] for r in conn.execute(
            "SELECT DISTINCT tanggal FROM life_events"
            " WHERE kecualikan_baseline = 1 AND tanggal <= ?",
            (end_date,))}
    except Exception:
        return None
    return {d for d, s in siang.items()
            if s in ("PENUH", "STANDAR")
            and final.get(d) == "FINAL" and d not in dikec}


def _tanggal_berjalan(conn, end_date):
    """Himpunan tanggal berstatus hari berjalan (completeness.
    berjalan) sampai end_date — saringan SI-17 (D140-G) untuk F05.
    None bila tabel tidak ada (DB fixture/lama): tanpa saringan."""
    try:
        return {r[0] for r in conn.execute(
            "SELECT date FROM completeness WHERE berjalan = 1"
            " AND date <= ?", (end_date,))}
    except Exception:
        return None


def compute_block(conn, config, end_date):
    """Blok `fiturGelombang1` lengkap dari history.db (koneksi
    terbuka) untuk tanggal terakhir end_date (string ISO)."""
    rows = _rows(conn, end_date)
    cfg = config or {}
    cfg_bl = cfg.get("baseline") or {}
    kebutuhan = float((cfg.get("pribadi") or {}).get(
        "kebutuhanTidurJam") or 8)
    paruh = float((cfg.get("gelombang1") or {}).get(
        "hutangTidurParuhWaktuHari") or 14)
    return {
        "versi": 1,
        "sumber": "history.db",
        "tanggalTerakhir": end_date,
        "f01DeviasiMultiSinyal": hitung_f01(
            rows, cfg_bl, lolos=_tanggal_lolos(conn, end_date)),
        "f02KeteraturanTidur": hitung_f02(rows, end_date),
        "f03HutangTidurPeluruhan": hitung_f03(rows, kebutuhan, paruh),
        "f04TransparansiBodyBattery": hitung_f04(rows),
        "f05PanelMingguan": hitung_f05(
            rows, end_date, kecualikan=_tanggal_berjalan(
                conn, end_date))}
