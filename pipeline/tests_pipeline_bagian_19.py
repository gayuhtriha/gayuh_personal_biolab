# Bagian 19 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


def test_t89(conn):
    """T89 (Gelombang Cuaca Graph) — Dataset cuaca konteks:
    (a) provenance lengkap (sumber Open-Meteo ERA5, koordinat
    Banyumas, jendela malam 20:00-06:00, lisensi CC BY 4.0,
    waktu tarik); (b) agregat malam tanggal sampel cocok dengan
    hitungan ulang INDEPENDEN dari seri per jam mentah yang
    tersimpan di berkas dataset yang sama (jendela [20:00
    tanggal-1, 06:00 tanggal) diterapkan ulang di tes ini,
    bukan memanggil fungsi agregat modul); (c) fungsi agregat
    modul pada fixture per jam sintetis menghasilkan nilai
    yang dihitung tangan di tes ini. Dataset tidak ada di
    lingkungan uji (mis. home harness) -> sub-cek (a)/(b)
    menilai fixture sintetis yang dibangun modul itu sendiri,
    sehingga tes tetap bisa FAIL di mana pun."""
    t = time.time()
    import cuaca_konteks as ck
    checks = []
    folder = Path(__file__).resolve().parent
    berkas = folder / "cuaca_konteks.json"
    ds = None
    if berkas.exists():
        try:
            ds = json.loads(berkas.read_text(encoding="utf-8"))
        except Exception:
            ds = None
    if ds is not None:
        prov = ds.get("provenance") or {}
        checks.append({
            "label": "provenance dataset: sumber ERA5, koordinat, "
                     "jendela malam, lisensi, waktu tarik",
            "expected": "Open-Meteo ERA5; -7.43/109.24; 20:00-06:00; "
                        "CC BY 4.0; waktuTarik ada",
            "actual": (f"{prov.get('sumber')}; "
                       f"{(prov.get('koordinat') or {}).get('latitude')}/"
                       f"{(prov.get('koordinat') or {}).get('longitude')}; "
                       f"{(prov.get('jendelaMalam') or {}).get('mulai')}-"
                       f"{(prov.get('jendelaMalam') or {}).get('selesai')}; "
                       f"{prov.get('lisensi')}; "
                       f"{'ada' if prov.get('waktuTarik') else 'tidak'}"),
            "ok": "ERA5" in str(prov.get("sumber"))
            and (prov.get("koordinat") or {}).get("latitude") == -7.43
            and (prov.get("koordinat") or {}).get("longitude") == 109.24
            and "20:00" in str((prov.get("jendelaMalam") or {}).get("mulai"))
            and "06:00" in str((prov.get("jendelaMalam") or {}).get("selesai"))
            and "CC BY 4.0" in str(prov.get("lisensi"))
            and bool(prov.get("waktuTarik"))
            and "Open-Meteo" in str(prov.get("atribusi"))})
        # Hitungan ulang independen untuk satu tanggal sampel
        # dengan malam lengkap (nJam == 10) dari seri mentah.
        per_tanggal = ds.get("perTanggal") or {}
        mentah = ds.get("mentahPerJam") or []
        sampel = next((d for d in sorted(per_tanggal)
                       if (per_tanggal[d] or {}).get("nJam") == 10),
                      None)
        if sampel is not None:
            from datetime import date as _date, timedelta as _td
            d0 = _date.fromisoformat(sampel)
            jendela = {}
            tt = datetime(d0.year, d0.month, d0.day, 6) - _td(hours=10)
            while tt < datetime(d0.year, d0.month, d0.day, 6):
                jendela[tt.strftime("%Y-%m-%dT%H:%M")] = None
                tt += _td(hours=1)
            titik = [m for m in mentah if m["waktu"] in jendela]
            suhu = [p["suhuC"] for p in titik if p["suhuC"] is not None]
            lembap = [p["kelembapanPersen"] for p in titik
                      if p["kelembapanPersen"] is not None]
            hujan = [p["hujanMm"] for p in titik
                     if p["hujanMm"] is not None]
            agg = per_tanggal[sampel]
            cocok = (
                len(titik) == 10
                and agg["suhuMinMalamC"] == round(min(suhu), 2)
                and agg["suhuRataMalamC"] == round(
                    sum(suhu) / len(suhu), 2)
                and agg["kelembapanRataMalamPersen"] == round(
                    sum(lembap) / len(lembap), 2)
                and agg["hujanTotalMalamMm"] == round(sum(hujan), 2))
            checks.append({
                "label": f"agregat malam {sampel}: cocok hitungan "
                         "ulang independen dari seri per jam mentah",
                "expected": "min/rata-rata suhu, rata-rata lembap, "
                            "total hujan sama persis",
                "actual": (f"nJam berkas {agg.get('nJam')}, titik "
                           f"jendela {len(titik)}, suhuMin "
                           f"{agg.get('suhuMinMalamC')} vs "
                           f"{round(min(suhu), 2) if suhu else None}"),
                "ok": cocok})
        else:
            checks.append({
                "label": "tanggal sampel malam lengkap (nJam=10) "
                         "tersedia di dataset",
                "expected": "ada", "actual": "tidak ada", "ok": False})
    # (c) fixture sintetis dengan nilai hitung-tangan: malam
    # tanggal tidur 2026-01-02 = titik 2026-01-01 20:00..2026-01-02
    # 05:00; suhu 25,24,24,23,23,22,22,23,24,25 -> min 22,
    # rata-rata 23,5; lembap tetap 80; hujan 0,1 x 10 = 1,0.
    fixture = []
    suhu_fx = [25, 24, 24, 23, 23, 22, 22, 23, 24, 25]
    jam_fx = ["2026-01-01T20:00", "2026-01-01T21:00",
              "2026-01-01T22:00", "2026-01-01T23:00",
              "2026-01-02T00:00", "2026-01-02T01:00",
              "2026-01-02T02:00", "2026-01-02T03:00",
              "2026-01-02T04:00", "2026-01-02T05:00"]
    for w, s in zip(jam_fx, suhu_fx):
        fixture.append({"waktu": w, "suhuC": float(s),
                        "kelembapanPersen": 80.0, "hujanMm": 0.1})
    agg_fx = ck.agregat_malam_dari_per_jam(fixture).get("2026-01-02") or {}
    checks.append({
        "label": "fixture agregat modul: min 22, rata-rata 23,5, "
                 "lembap 80, hujan 1,0, nJam 10",
        "expected": "22 / 23.5 / 80 / 1.0 / 10",
        "actual": (f"{agg_fx.get('suhuMinMalamC')} / "
                   f"{agg_fx.get('suhuRataMalamC')} / "
                   f"{agg_fx.get('kelembapanRataMalamPersen')} / "
                   f"{agg_fx.get('hujanTotalMalamMm')} / "
                   f"{agg_fx.get('nJam')}"),
        "ok": agg_fx.get("suhuMinMalamC") == 22
        and agg_fx.get("suhuRataMalamC") == 23.5
        and agg_fx.get("kelembapanRataMalamPersen") == 80
        and agg_fx.get("hujanTotalMalamMm") == 1.0
        and agg_fx.get("nJam") == 10})
    return _result("T89", "Dataset cuaca: provenance + agregat "
                   "malam terverifikasi independen (Gelombang "
                   "Cuaca)", "Data", checks, t)


def test_t90(conn):
    """T90 (Gelombang Cuaca Graph) — Ambang uji cuaca pada
    fixture statistik murni (tanpa API live): (a) pola kuat
    buatan (suhuMin naik -> durasi turun konsisten, 30 pasangan)
    lolos semua ambang nilai_uji; (b) pola lemah buatan
    (hubungan dibalik separuh pasangan sehingga rho mendekati
    nol) ditahan; (c) Mann-Whitney fixture dua kelompok terpisah
    jelas memberi U di sisi yang benar dan p kecil."""
    t = time.time()
    import cuaca_uji as cu
    checks = []
    # (a) kuat: prediktor 20..34,5 (30 nilai), hasil turun linier
    # dengan sedikit pola tetap (bukan acak): durasi = 8 - 0,18*p
    # + pola kecil berulang [0, 0,05, -0,05] -> rho sangat negatif,
    # selisih median kelompok sepertiga jauh di atas 0,3 jam.
    pasangan_kuat = []
    for i in range(30):
        p = 20.0 + i * 0.5
        pola = [0.0, 0.05, -0.05][i % 3]
        pasangan_kuat.append((f"2026-01-{(i % 28) + 1:02d}", p,
                              round(8.0 - 0.18 * p + pola, 3)))
    kuat = cu.nilai_uji(pasangan_kuat, "durasiTidurJam")
    checks.append({
        "label": "fixture pola kuat: lolos semua ambang",
        "expected": "lolosAmbang True; |rho| >= 0,30; selisih "
                    "median >= 0,3 jam",
        "actual": (f"lolos {kuat['lolosAmbang']}; rho {kuat['rho']}; "
                   f"selisih {kuat['selisihNilaiTengah']}; alasan "
                   f"{kuat['alasanDitahan']}"),
        "ok": kuat["lolosAmbang"] is True
        and abs(kuat["rho"]) >= 0.30
        and abs(kuat["selisihNilaiTengah"]) >= 0.3
        and kuat["kelompokRendah"]["n"] >= 8})
    # (b) lemah: hasil bergantian tinggi/rendah tanpa kaitan
    # prediktor -> rho dekat nol -> ditahan.
    pasangan_lemah = []
    for i in range(30):
        p = 20.0 + i * 0.5
        hasil = 5.0 if i % 2 == 0 else 4.0
        pasangan_lemah.append((f"2026-01-{(i % 28) + 1:02d}", p, hasil))
    lemah = cu.nilai_uji(pasangan_lemah, "durasiTidurJam")
    checks.append({
        "label": "fixture pola lemah: ditahan",
        "expected": "lolosAmbang False dengan alasan tertulis",
        "actual": (f"lolos {lemah['lolosAmbang']}; rho {lemah['rho']}; "
                   f"alasan {lemah['alasanDitahan']}"),
        "ok": lemah["lolosAmbang"] is False
        and len(lemah["alasanDitahan"]) >= 1})
    mw = cu.mann_whitney([10, 11, 12, 13, 14], [1, 2, 3, 4, 5])
    checks.append({
        "label": "Mann-Whitney fixture terpisah: U kelompok "
                 "pertama maksimum (25) dan p < 0,05",
        "expected": "U 25; p < 0.05",
        "actual": f"U {mw['U'] if mw else None}; p "
                  f"{mw['pDuaSisi'] if mw else None}",
        "ok": mw is not None and mw["U"] == 25
        and mw["pDuaSisi"] < 0.05})
    return _result("T90", "Uji cuaca: ambang statistik pada "
                   "fixture kuat/lemah (Gelombang Cuaca)",
                   "Perhitungan", checks, t)


def _fixture_kartu(tidur_jam, sinyal_buruk, skor, terjaga_mnt,
                   beban_kemarin=None, tanggal="2026-12-03"):
    """Fixture snapshot minimal untuk kartu_harian (T91):
    3 hari days (dua pembanding + malam terakhir), F01/F03,
    analisis kemarin opsional. Tanggal fixture Kamis (bukan
    Selasa) agar konteks Selasa tidak ikut."""
    def hari(dstr, tidur, skor_h, terjaga, bangun="06:30"):
        return {"date": dstr,
                "sleepSeconds": None if tidur is None
                else int(tidur * 3600),
                "sleepScore": skor_h,
                "sleepAwakeSeconds": int(terjaga * 60),
                "sleepEndLocal": f"{dstr}T{bangun}:00+07:00"}
    days = [hari("2026-12-01", 6.0, 60, 30),
            hari("2026-12-02", 6.0, 60, 30),
            hari(tanggal, tidur_jam, skor, terjaga_mnt)]
    snap = {
        "generatedForDate": tanggal, "days": days,
        "dailyHistoryCompact": (
            "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|"
            "OLAHRAGA|EVENT"),
        "fiturGelombang1": {
            "f01DeviasiMultiSinyal": {
                "jumlahSinyalBuruk": sinyal_buruk, "aktif": False},
            "f03HutangTidurPeluruhan": {
                "hutangJam": 50.0,
                "rentangHutangJam": {"bawahJam": 30.0,
                                     "atasJam": 70.0,
                                     "perParuhWaktuHari": {}},
                "riwayat7Hari": [
                    {"tanggal": "2026-11-27", "hutangJam": 40.0},
                    {"tanggal": "2026-11-28", "hutangJam": 45.0},
                    {"tanggal": "2026-11-29", "hutangJam": 50.0}],
                "kebutuhanTidurJam": 8.0}},
        "penghubungKejadian": {"pola": []},
        "analisisPascaOlahraga": {"perAktivitas": {}},
        "wawasanAtAGlance": {"item": []}}
    if beban_kemarin is not None:
        snap["analisisPascaOlahraga"]["perAktivitas"] = {"1": {
            "tanggal": "2026-12-02", "nama": "Tenis Uji",
            "fakta": {"ringkasan": {"beban": beban_kemarin,
                                    "durasiMenit": 120.0},
                      "intensitas": {"nilaiTengahSemua": 40.0,
                                     "labelSemua": "lebih berat"}}}}
    return snap


def test_t91(conn):
    """T91 (Gelombang Cuaca Graph) — Mesin kartu harian pada
    fixture: (a) tidur < 4 jam -> baris A muncul pertama,
    labelSumber sah, tanpa kata vonis terlarang; (b) pagi maks
    3 baris dan urutan prioritas A,B,C; (c) item sore selalu
    ada bila jam bangun tercatat dan jam kopi = target - 6 jam
    persis; (d) keadaan tanpa pemicu -> pagi hanya baris
    netral jujur; (e) aturan frekuensi: baris yang sama pada
    hari ke-3 berurutan tanpa pemicu menguat ditekan."""
    t = time.time()
    import kartu_harian as kh
    checks = []
    cfg = {"pribadi": {"kebutuhanTidurJam": 8}}
    # (a)+(b)+(c): tidur 3,5 jam, 3 sinyal buruk, beban kemarin
    # tinggi -> A, B, C semua terpicu.
    snap_a = _fixture_kartu(3.5, 3, 30, 80, beban_kemarin=120.0)
    blok_a = kh.compute_block(snap_a, cfg)
    pagi_a = blok_a["pagi"]
    checks.append({
        "label": "fixture tidur <4 jam: baris A pertama, maks 3 "
                 "baris pagi, urutan A,B,C",
        "expected": "ids [A-berkendara, B-beban-pikir, "
                    "C-gerak-ringan]",
        "actual": f"{[b['id'] for b in pagi_a]}",
        "ok": [b["id"] for b in pagi_a] == [
            "A-berkendara", "B-beban-pikir", "C-gerak-ringan"]})
    teks_a = pagi_a[0]["teks"].lower() if pagi_a else ""
    checks.append({
        "label": "baris A: labelSumber sah + tanpa kata vonis "
                 "terlarang + memuat konteks literatur Tefft",
        "expected": "label 'berlaku umum dari literatur'; tanpa "
                    "vonis; menyebut risiko kecelakaan populasi",
        "actual": (f"label {pagi_a[0]['labelSumber'] if pagi_a else None}; "
                   f"terlarang "
                   f"{[k for k in kh.KATA_TERLARANG_KARTU if k in teks_a]}"),
        "ok": bool(pagi_a)
        and pagi_a[0]["labelSumber"] in kh.LABEL_SUMBER_SAH
        and not [k for k in kh.KATA_TERLARANG_KARTU if k in teks_a]
        and "kecelakaan" in teks_a
        and all(b["labelSumber"] in kh.LABEL_SUMBER_SAH
                and b["alasanSatuKalimat"] and b["angkaKunci"]
                for b in pagi_a)})
    sore = blok_a["sore"]
    def _ke_menit(jam_teks):
        return int(jam_teks[:2]) * 60 + int(jam_teks[3:5])
    selisih_kopi = None
    if sore.get("tersedia"):
        selisih_kopi = (_ke_menit(sore["targetTidurJam"])
                        - _ke_menit(sore["jamKopiTerakhir"])) % 1440
    checks.append({
        "label": "item sore: selalu ada + jam kopi = target - 6 jam",
        "expected": "tersedia True; selisih 360 menit; label literatur",
        "actual": (f"tersedia {sore.get('tersedia')}; target "
                   f"{sore.get('targetTidurJam')}; kopi "
                   f"{sore.get('jamKopiTerakhir')}; selisih "
                   f"{selisih_kopi}"),
        "ok": sore.get("tersedia") is True and selisih_kopi == 360
        and sore.get("labelSumber") == "berlaku umum dari literatur"})
    # (d) tanpa pemicu: tidur 6,5 jam, 0 sinyal buruk, skor &
    # terjaga sama dengan pembanding, beban kemarin tinggi
    # (menonaktifkan C sesi-lebih-berat; C gerak-ringan butuh
    # tidur <5) -> hanya baris netral.
    snap_n = _fixture_kartu(6.5, 0, 60, 30, beban_kemarin=120.0)
    blok_n = kh.compute_block(snap_n, cfg)
    checks.append({
        "label": "fixture tanpa pemicu: pagi hanya baris netral",
        "expected": "ids [netral]; pagiKosong False",
        "actual": (f"{[b['id'] for b in blok_n['pagi']]}; "
                   f"kosong {blok_n['pagiKosong']}"),
        "ok": [b["id"] for b in blok_n["pagi"]] == ["netral"]
        and blok_n["pagiKosong"] is False})
    # (e) frekuensi: kartu sebelumnya dua hari berurutan memuat
    # A dengan tidur 3,5 jam; hari ini tidur sama (tidak menguat)
    # -> A ditekan pada hari ke-3.
    prev = {"tanggal": "2026-12-02", "pagi": [
        {"id": "A-berkendara", "hariBerurutan": 2,
         "angkaKunci": {"tidurSemalamJam": 3.5}}]}
    blok_f = kh.compute_block(snap_a, cfg, kartu_sebelumnya=prev)
    checks.append({
        "label": "aturan frekuensi: A hari ke-3 tanpa penguat "
                 "ditekan dan tercatat di ditekanFrekuensi",
        "expected": "A tidak ada di pagi; ditekanFrekuensi "
                    "memuat A-berkendara",
        "actual": (f"pagi {[b['id'] for b in blok_f['pagi']]}; "
                   f"ditekan "
                   f"{[d['id'] for d in blok_f['ditekanFrekuensi']]}"),
        "ok": "A-berkendara" not in [b["id"] for b in blok_f["pagi"]]
        and "A-berkendara" in [d["id"]
                               for d in blok_f["ditekanFrekuensi"]]})
    return _result("T91", "Kartu harian: pemicu A/B/C, sore, "
                   "netral, frekuensi (Gelombang Cuaca)",
                   "Perhitungan", checks, t)


def test_t92(conn):
    """T92 (Gelombang Cuaca Graph) — Integrasi kartu harian:
    blok kartuHarian ada di snapshot run ini, konteksCuaca ada
    dengan atribusi Open-Meteo, dan kontrak skema melaporkan
    0 pelanggaran untuk blok kartuHarian."""
    t = time.time()
    import schema_contract
    checks = []
    snap, _asal = _snapshot_for_tests()
    if snap is None:
        checks.append({"label": "snapshot tersedia",
                       "expected": "ada", "actual": "tidak ada",
                       "ok": False})
        return _result("T92", "Integrasi kartu harian di "
                       "snapshot (Gelombang Cuaca)", "Data",
                       checks, t)
    blok = snap.get("kartuHarian")
    checks.append({
        "label": "blok kartuHarian ada di snapshot",
        "expected": "dict dengan pagi/sore/konteksCuaca",
        "actual": (f"{type(blok).__name__}; kunci "
                   f"{sorted(blok.keys()) if isinstance(blok, dict) else '-'}"),
        "ok": isinstance(blok, dict)
        and "pagi" in blok and "sore" in blok
        and "konteksCuaca" in blok})
    if isinstance(blok, dict):
        kc = blok.get("konteksCuaca") or {}
        checks.append({
            "label": "konteksCuaca: status sah + atribusi "
                     "Open-Meteo + ringkasan uji",
            "expected": "status pola-personal/konteks-literatur; "
                        "atribusi memuat Open-Meteo",
            "actual": (f"status {kc.get('status')}; atribusi "
                       f"{str(kc.get('atribusi'))[:40]}"),
            "ok": kc.get("status") in ("pola-personal",
                                       "konteks-literatur")
            and "Open-Meteo" in str(kc.get("atribusi"))})
        viol = [v for v in schema_contract.validate_snapshot(
            snap, mode="auto") if "kartuHarian" in v]
        checks.append({
            "label": "kontrak skema: 0 pelanggaran kartuHarian",
            "expected": "0", "actual": f"{len(viol)} {viol[:2]}",
            "ok": not viol})
    return _result("T92", "Integrasi kartu harian di snapshot "
                   "+ kontrak (Gelombang Cuaca)", "Data",
                   checks, t)


def _t93_bandingkan(blok, segar):
    """Pembanding invarian dinamis T93 (D182-G): blok
    pergeseranPola snapshot vs hasil pindai() segar atas data
    yang sama. Mengembalikan daftar masalah (kosong = selaras):
    himpunan titik temuan & kandidat ditahan harus sama, dan
    untuk tiap titik, jumlah konfigurasi pendukung, nilai
    tengah sebelum/sesudah, usia segmen, dan status harus sama
    persis. Angka historis TIDAK dipatok di sini — yang diuji
    adalah keselarasan dua hitungan atas data yang sama."""
    masalah = []
    if blok is None:
        return ["blok pergeseranPola tidak ada di snapshot"]
    if blok.get("tersedia") != segar.get("tersedia"):
        masalah.append(
            f"status tersedia blok {blok.get('tersedia')} != "
            f"segar {segar.get('tersedia')}")
    bt = {(x["seri"], x["tanggalTitik"]): x
          for x in blok.get("temuan") or []}
    st = {(x["seri"], x["tanggalTitik"]): x
          for x in segar.get("temuan") or []}
    if set(bt) != set(st):
        masalah.append(
            "himpunan temuan berbeda: hanya di blok "
            f"{sorted(set(bt) - set(st))}, hanya di segar "
            f"{sorted(set(st) - set(bt))}")
    for k in sorted(set(bt) & set(st)):
        for medan in ("konfigurasiPendukung",
                      "nilaiTengahSebelum", "nilaiTengahSesudah",
                      "jumlahHariSegmenBaru", "status"):
            if bt[k].get(medan) != st[k].get(medan):
                masalah.append(
                    f"temuan {k}: {medan} blok "
                    f"{bt[k].get(medan)} != segar "
                    f"{st[k].get(medan)}")
    bd = {(x["seri"], x["tanggalTitik"]): x
          for x in blok.get("kandidatDitahan") or []}
    sd = {(x["seri"], x["tanggalTitik"]): x
          for x in segar.get("kandidatDitahan") or []}
    if set(bd) != set(sd):
        masalah.append(
            "himpunan kandidat ditahan berbeda: hanya di blok "
            f"{sorted(set(bd) - set(sd))}, hanya di segar "
            f"{sorted(set(sd) - set(bd))}")
    for k in sorted(set(bd) & set(sd)):
        if (bd[k].get("konfigurasiPendukung")
                != sd[k].get("konfigurasiPendukung")):
            masalah.append(
                f"kandidat {k}: pendukung blok "
                f"{bd[k].get('konfigurasiPendukung')} != segar "
                f"{sd[k].get('konfigurasiPendukung')}")
    return masalah


def _t93_masalah_aturan(segar):
    """Invarian struktural aturan kekokohan D108-G atas hasil
    pindai() segar — maksud yang sama seperti asersi lama,
    tanpa angka historis: tiap temuan didukung >= ambang
    konfigurasi, tidak ada temuan di 7 hari pertama data,
    status segmen konsisten dengan usianya, dan tiap kandidat
    ditahan memang gugur oleh salah satu aturan (pendukung
    di bawah ambang ATAU titik di 7 hari pertama)."""
    import titik_perubahan as _tp
    masalah = []
    rentang = segar.get("rentangData") or {}
    batas_artefak = None
    if rentang.get("dari"):
        batas_artefak = (
            date.fromisoformat(rentang["dari"])
            + timedelta(days=_tp.HARI_ARTEFAK_AWAL - 1)
        ).isoformat()
    for x in segar.get("temuan") or []:
        k = (x["seri"], x["tanggalTitik"])
        if (x.get("konfigurasiPendukung") or 0) \
                < _tp.MIN_KONFIG_PENDUKUNG:
            masalah.append(
                f"temuan {k}: pendukung "
                f"{x.get('konfigurasiPendukung')} < ambang "
                f"{_tp.MIN_KONFIG_PENDUKUNG}")
        if batas_artefak and x["tanggalTitik"] <= batas_artefak:
            masalah.append(
                f"temuan {k}: titik di 7 hari pertama data "
                "lolos sebagai temuan")
        harap = ("sedang dipantau"
                 if (x.get("jumlahHariSegmenBaru") or 0)
                 < _tp.MIN_USIA_SEGMEN_MANTAP else "mantap")
        if x.get("status") != harap:
            masalah.append(
                f"temuan {k}: status {x.get('status')} != "
                f"{harap} untuk usia segmen "
                f"{x.get('jumlahHariSegmenBaru')} hari")
    for x in segar.get("kandidatDitahan") or []:
        k = (x["seri"], x["tanggalTitik"])
        gugur_dukungan = (x.get("konfigurasiPendukung") or 0) \
            < _tp.MIN_KONFIG_PENDUKUNG
        gugur_artefak = bool(
            batas_artefak and x["tanggalTitik"] <= batas_artefak)
        if not (gugur_dukungan or gugur_artefak):
            masalah.append(
                f"kandidat {k}: ditahan tanpa alasan aturan "
                f"(pendukung {x.get('konfigurasiPendukung')}, "
                "di luar jendela artefak)")
    return masalah


def test_t93(conn):
    """T93 (Adopsi D108-G) — Pemindai titik perubahan ruptures:
    aturan kekokohan yang dikunci — titik hanya terbit bila
    bertahan di >= 3 dari 5 konfigurasi; titik dalam 7 hari
    pertama ditahan sebagai dugaan artefak; segmen baru < 21
    hari berstatus 'sedang dipantau', >= 21 hari 'mantap'.

    D182-G (keputusan user 2026-12-05; preseden kontrak tes
    D145-G): bentuk tes diubah dari ekspektasi-beku menjadi
    invarian dinamis. Aseri angka tetap atas fixture sintetis
    (pendukung persis, nilai tengah & usia segmen persis,
    kasus ambang pendukung 2 ditahan vs >= 3 terbit) PINDAH
    ke lapisan hermetik H05 — kembaran fixture tes ini.
    Bagian data nyata di sini tidak lagi memaku angka
    historis yang sah bergeser (insiden sesudah sinkron #77:
    nilai tengah detak istirahat sesudah 19 Nov bergeser dan
    titik Body Battery 19 Nov naik menjadi temuan): yang
    diuji adalah (1) blok pergeseranPola snapshot selaras
    persis dengan pindai() segar atas basis data yang sama
    (pola kesepakatan blok-vs-hitung-ulang F-B1/D158-G), dan
    (2) invarian struktural aturan D108-G atas hasil segar."""
    t = time.time()
    import titik_perubahan as _tp
    checks = []
    segar = _tp.pindai(conn)
    checks.append({
        "label": "pemindai tersedia pada data nyata",
        "expected": "tersedia True (venv statistik hidup)",
        "actual": f"{segar.get('tersedia')} / "
                  f"{segar.get('alasan')}",
        "ok": segar.get("tersedia") is True})
    payload, src = _snapshot_for_tests()
    blok = ((payload or {}).get("analisisPascaOlahraga") or {}
            ).get("pergeseranPola")
    masalah = _t93_bandingkan(blok, segar)
    checks.append({
        "label": "blok pergeseranPola snapshot selaras "
                 "dengan pindai() segar atas data yang sama "
                 "(himpunan temuan & kandidat, pendukung, "
                 "nilai tengah, usia segmen, status)",
        "expected": "0 selisih",
        "actual": (f"sumber snapshot: {src}; "
                   + ("; ".join(masalah[:4])
                      if masalah else "selaras")),
        "ok": not masalah})
    masalah_aturan = _t93_masalah_aturan(segar)
    checks.append({
        "label": "invarian aturan D108-G atas hasil segar: "
                 "temuan berpendukung >= ambang, tak ada "
                 "temuan di 7 hari pertama, status konsisten "
                 "usia segmen, kandidat ditahan selalu "
                 "beralasan aturan",
        "expected": "0 pelanggaran",
        "actual": ("; ".join(masalah_aturan[:4])
                   if masalah_aturan else "0 pelanggaran"),
        "ok": not masalah_aturan})
    return _result("T93", "Pemindai titik perubahan: blok "
                   "snapshot selaras hitung segar + invarian "
                   "aturan D108-G (invarian dinamis D182-G; "
                   "angka tetap di hermetik H05)",
                   "Perhitungan", checks, t)
