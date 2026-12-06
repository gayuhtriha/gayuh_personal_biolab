#!/usr/bin/env python3
"""M1 — Kesiapan Harian (Readiness) (Blueprint v2.0, Gelombang A).

Menjawab keputusan terbuka F10 dengan rumus blueprint yang transparan
(nama proyek sendiri: "Kesiapan" — bukan skor Garmin/Whoop).

Komponen (masing-masing diskalakan 0–100, terjepit):
  HRV  = 50 + 15 x z(HRV)
  RHR  = 50 - 15 x z(RHR)
  Resp = 50 - 15 x z(respirasi)   [absen -> bobot 0,05 pindah ke HRV]
  Tidur = 100 x min(1, aktual/kebutuhan malam tadi)
          - penalti utang (2 poin per jam utang 7 hari, maks 20)
  Beban = 100 bila ACWR 0,8–1,3; 80 bila < 0,8; turun linear ke 0
          pada ACWR 2,0. ACWR sejak WP-4 (D173-G) adalah rasio
          EWMA tak-terkopel dari beban_trimp: ATL (rata-rata
          bergerak eksponensial 7 hari) / CTL (EWMA 28 hari) —
          menggantikan rasio rata-rata sederhana 7/28 hari yang
          terkopel matematis. Seluruh bobot di bawah dan batas
          maks 33 TIDAK berubah oleh WP-4.
Skor = 0,35 HRV + 0,20 RHR + 0,25 Tidur + 0,15 Beban + 0,05 Resp.
Aturan batas: tidur < 50% kebutuhan DASAR (config
kebutuhanTidurJam, beku 8 jam -> ambang 4,0 jam) ATAU z(HRV)
terjepit < -2 -> skor maks 33. (SI-19, D142-G: batas TIDAK lagi
memakai kebutuhan mengambang yang bisa naik ke 9,0 jam; kebutuhan
mengambang tetap dipakai komponen Tidur saja.) z komponen dijepit
ke -3..+3 sebelum penskoran (SI-19) agar satu malam ekstrem
(z -8,77 terukur) tidak meng-nol-kan komponen; z asli disimpan
sebagai zMentah bila penjepitan mengubahnya. Blok membawa
sebabZona/labelSebabZona: "Merah karena batas tidur" dibedakan
dari "Merah karena skor rendah" (sisi data; label tampilan
menyusul tahap Space).
Zona: Hijau 67–100 · Kuning 34–66 · Merah 0–33.
Tag sakit/cedera aktif di life_events -> saran intensitas tinggi
ditahan (arah dipaksa ke pemulihan).

Kejujuran data: z dari derived_daily (baseline median/MAD 28 hari
mesin baselines.py); bila baris target belum tersimpan, dihitung
langsung dengan saringan yang sama (PENUH/STANDAR + FINAL, eksklusi
life_events) tanpa menulis ke DB. Komponen inti (HRV/RHR/Tidur/Beban)
yang tidak tersedia membuat skor TIDAK diterbitkan (status
"belum cukup data") — tidak ditebak. Semua angka dihitung kode.
"""
from datetime import date, timedelta

import baselines
import beban_trimp
import pelatih_tidur

BOBOT = {"hrv": 0.35, "rhr": 0.20, "tidur": 0.25, "beban": 0.15,
         "respirasi": 0.05}
# Peta metrik -> kolom daily kini dimiliki baselines.METRICS
# (SI-23, D140-G); kesiapan tidak menyalinnya lagi.


def _clamp(v, lo=0.0, hi=100.0):
    return max(lo, min(hi, v))


def _jepit_z(z):
    """SI-19 (D142-G): jepit z komponen ke -3..+3."""
    return max(-3.0, min(3.0, z))


def _komp_z(zdict, arah):
    """Bangun entri komponen dari dict z: skor memakai z terjepit;
    zMentah dicatat hanya bila penjepitan mengubah nilai."""
    z = zdict["z"]
    zc = _jepit_z(z)
    skor = (50 + 15 * zc) if arah > 0 else (50 - 15 * zc)
    entri = {"skor": round(_clamp(skor), 1),
             "z": round(zc, 2),
             "nilai": zdict["nilai"],
             "baseline": zdict["baseline"], "n": zdict["n"]}
    if zc != z:
        entri["zMentah"] = round(z, 2)
    return entri


def _z_dari_derived(conn, target_iso, metric):
    r = conn.execute(
        "SELECT nilai, baseline, sd_robust, z_score, n_valid, status "
        "FROM derived_daily WHERE date = ? AND metric = ?",
        (target_iso, metric)).fetchone()
    if r and r[5] == "aktif" and r[3] is not None:
        return {"nilai": r[0], "baseline": r[1], "sd": r[2], "z": r[3],
                "n": r[4], "sumber": "derived_daily"}
    return None


def _z_hitung_langsung(conn, cfg, target_iso, metric):
    """Hitung z dengan saringan baselines (baca-saja) bila
    derived_daily belum punya baris aktif untuk target.
    SI-23 (D140-G): logika saringan TIDAK lagi disalin di sini —
    delegasi ke baselines.z_hitung_langsung (satu jalur teruji);
    fungsi ini hanya menyesuaikan bentuk dict kesiapan."""
    hasil = baselines.z_hitung_langsung(conn, cfg, target_iso, metric)
    if hasil is None:
        return None
    nilai, base, sd, z, n = hasil
    return {"nilai": nilai, "baseline": base, "sd": sd, "z": z,
            "n": n, "sumber": "hitung langsung"}


def _z(conn, cfg, target_iso, metric):
    return (_z_dari_derived(conn, target_iso, metric)
            or _z_hitung_langsung(conn, cfg, target_iso, metric))


def _episode_aktif(conn, target_iso):
    """life_events sakit/cedera dalam 14 hari terakhir yang ditandai
    mengecualikan baseline dianggap episode yang masih relevan."""
    try:
        r = conn.execute(
            "SELECT tipe_event, tanggal FROM life_events WHERE "
            "tipe_event IN ('sakit', 'cedera', 'donor_darah') AND "
            "tanggal <= ? AND tanggal >= ? ORDER BY tanggal DESC "
            "LIMIT 1",
            (target_iso,
             (date.fromisoformat(target_iso)
              - timedelta(days=13)).isoformat())).fetchone()
        return {"tipe": r[0], "tanggal": r[1]} if r else None
    except Exception:
        return None


def _skor_beban(acwr):
    if acwr is None:
        return None
    if acwr < 0.8:
        return 80.0
    if acwr <= 1.3:
        return 100.0
    if acwr >= 2.0:
        return 0.0
    return 100.0 * (2.0 - acwr) / 0.7


def compute_block(conn, cfg, target_iso):
    target = date.fromisoformat(target_iso)
    kemaren = (target - timedelta(days=1)).isoformat()
    seri_trimp = beban_trimp.daily_trimp(conn, cfg)

    z_hrv = _z(conn, cfg, target_iso, "hrv")
    z_rhr = _z(conn, cfg, target_iso, "rhr")
    z_resp = _z(conn, cfg, target_iso, "respirasi")

    row = conn.execute(
        "SELECT sleep_seconds FROM daily WHERE date = ?",
        (target_iso,)).fetchone()
    aktual = (row[0] / 3600.0) if row and row[0] else None
    keb_tadi = pelatih_tidur.kebutuhan_malam(
        conn, cfg, kemaren, kemaren, seri_trimp)
    kebutuhan = keb_tadi["totalJam"]
    utang = pelatih_tidur.utang_7_hari(conn, cfg, kemaren, seri_trimp)

    beban_blk = beban_trimp.compute_block(conn, cfg, target_iso)
    acwr = beban_blk["acwr"]

    komp = {}
    hilang = []
    if z_hrv:
        komp["hrv"] = _komp_z(z_hrv, +1)
    else:
        hilang.append("hrv")
    if z_rhr:
        komp["rhr"] = _komp_z(z_rhr, -1)
    else:
        hilang.append("rhr")
    if z_resp:
        komp["respirasi"] = _komp_z(z_resp, -1)
    if aktual is not None and kebutuhan > 0:
        penalti = min(20.0, 2.0 * utang["jam"])
        komp["tidur"] = {
            "skor": round(_clamp(
                100.0 * min(1.0, aktual / kebutuhan) - penalti), 1),
            "aktualJam": round(aktual, 2),
            "kebutuhanJam": kebutuhan,
            "penaltiUtangPoin": round(penalti, 1),
            "utang7HariJam": utang["jam"]}
    else:
        hilang.append("tidur")
    skor_beban = _skor_beban(acwr)
    if skor_beban is not None:
        ew = beban_blk.get("acwrEwma") or {}
        komp["beban"] = {
            "skor": round(skor_beban, 1), "acwr": acwr,
            "acwrMetode": "EWMA tak-terkopel ATL/CTL (D173-G)",
            "atlEwma": ew.get("atlEwma7"),
            "ctlEwma": ew.get("ctlEwma28")}
    else:
        hilang.append("beban")

    inti = {"hrv", "rhr", "tidur", "beban"}
    if inti & set(hilang):
        return {
            "tanggal": target_iso, "skor": None, "zona": None,
            "status": "belum cukup data",
            "komponenHilang": sorted(inti & set(hilang)),
            "komponen": komp,
            "catatan": "Skor tidak diterbitkan karena komponen inti "
                       "belum cukup data: " + ", ".join(
                           sorted(inti & set(hilang))) + ".",
        }

    bobot = dict(BOBOT)
    resp_dialihkan = "respirasi" not in komp
    if resp_dialihkan:
        bobot["hrv"] += bobot.pop("respirasi")
    skor = sum(bobot[k] * komp[k]["skor"] for k in bobot if k in komp)
    skor = _clamp(skor)
    skor_sebelum_batas = skor

    # SI-19 (D142-G): batas tidur dihitung terhadap kebutuhan
    # DASAR (config pribadi.kebutuhanTidurJam, beku 8 jam ->
    # ambang 4,0 jam), BUKAN kebutuhan mengambang malam tadi.
    dasar_jam = float(cfg["pribadi"]["kebutuhanTidurJam"])
    ambang_tidur = 0.5 * dasar_jam
    batas = {"aktif": False, "alasan": None, "jenis": None,
             "ambangTidurJam": round(ambang_tidur, 2),
             "kebutuhanDasarJam": dasar_jam}
    if aktual is not None and aktual < ambang_tidur:
        batas = {"aktif": True, "jenis": "tidur",
                 "alasan": "tidur semalam kurang dari separuh "
                           "kebutuhan dasar "
                           f"({dasar_jam:g} jam)",
                 "ambangTidurJam": round(ambang_tidur, 2),
                 "kebutuhanDasarJam": dasar_jam}
    elif z_hrv and _jepit_z(z_hrv["z"]) < -2:
        batas = {"aktif": True, "jenis": "hrv",
                 "alasan": "HRV jauh di bawah normalmu "
                           "(lebih dari 2 simpangan)",
                 "ambangTidurJam": round(ambang_tidur, 2),
                 "kebutuhanDasarJam": dasar_jam}
    if batas["aktif"]:
        skor = min(skor, 33.0)
    skor_bulat = int(round(skor))
    zona = ("Hijau" if skor_bulat >= 67 else
            "Kuning" if skor_bulat >= 34 else "Merah")

    # SI-19 (c) sisi data: sebab zona Merah — karena batas, atau
    # karena skornya sendiri memang rendah (tanpa batas pun Merah).
    sebab_zona = None
    label_sebab_zona = None
    if zona == "Merah":
        if batas["aktif"] and int(round(skor_sebelum_batas)) >= 34:
            if batas["jenis"] == "tidur":
                sebab_zona = "batas_tidur"
                label_sebab_zona = "Merah karena batas tidur"
            else:
                sebab_zona = "batas_hrv"
                label_sebab_zona = ("Merah karena batas HRV jauh "
                                    "di bawah normalmu")
        else:
            sebab_zona = "skor_rendah"
            label_sebab_zona = "Merah karena skor rendah"

    episode = _episode_aktif(conn, target_iso)
    if episode:
        arah = ("Ada catatan " + episode["tipe"] + " baru-baru ini: "
                "tahan intensitas tinggi, fokus pemulihan dulu.")
    elif zona == "Hijau":
        arah = "Boleh berlatih berat sesuai rencana."
    elif zona == "Kuning":
        arah = "Pertahankan intensitas sedang; hindari beban puncak."
    else:
        arah = "Fokus pemulihan: gerak ringan dan tidur lebih awal."

    terlemah = min((k for k in komp if k in bobot or k == "respirasi"),
                   key=lambda k: komp[k]["skor"])
    nama_komp = {"hrv": "HRV", "rhr": "detak jantung istirahat",
                 "tidur": "tidur", "beban": "beban latihan",
                 "respirasi": "respirasi"}[terlemah]
    alasan = f"Penahan utama: {nama_komp} (skor komponen " \
             f"{komp[terlemah]['skor']:.0f})."
    if batas["aktif"]:
        alasan += f" Skor dibatasi karena {batas['alasan']}."

    n_min = min([komp[k]["n"] for k in ("hrv", "rhr") if "n" in komp[k]]
                or [0])
    label = ("pola" if n_min >= 8 else
             "indikasi_awal" if n_min >= 4 else "data_belum_cukup")
    return {
        "tanggal": target_iso,
        "skor": skor_bulat,
        "zona": zona,
        "status": "aktif",
        "komponen": komp,
        "bobotDipakai": bobot,
        "respirasiDialihkanKeHrv": resp_dialihkan,
        "batasMaks": batas,
        "sebabZona": sebab_zona,
        "labelSebabZona": label_sebab_zona,
        "alasan": alasan,
        "arahAktivitas": arah,
        "ditahanSakit": episode,
        "labelKeyakinan": label,
        "catatan": "Skor Kesiapan dihitung terbuka dari HRV, detak "
                   "istirahat, tidur, beban, dan respirasi terhadap "
                   "kebiasaanmu sendiri (baseline 28 hari). Ini "
                   "heuristik pribadi, bukan skor Garmin/Whoop dan "
                   "bukan penilaian medis.",
    }
