# Bagian 22 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


# ---------------- T107 — M11 Rencana Adaptif ----------------



def test_t107(conn):
    t = time.time()
    import rencana_adaptif as _ra
    cfg = _cfg_be()
    target = _last_date_be(conn)
    blok = _ra.compute_block(conn, cfg, target, snap=None)
    checks = []
    hari = blok["hari"]
    mulai = (date.fromisoformat(target)
             + timedelta(days=1)).isoformat()
    berurutan = all(
        hari[i]["tanggal"] == (date.fromisoformat(mulai)
                               + timedelta(days=i)).isoformat()
        for i in range(len(hari)))
    checks.append({
        "label": "Rencana tepat 7 hari berurutan mulai besok, "
                 "semua entri lengkap (fokus, batas, alasan)",
        "expected": "7 entri; mulaiTanggal = target+1; tanggal "
                    "berurutan; field lengkap",
        "actual": (f"{len(hari)} entri; mulai "
                   f"{blok['mulaiTanggal']}; berurutan {berurutan}"),
        "ok": len(hari) == 7 and blok["mulaiTanggal"] == mulai
        and berurutan and all(
            h["fokus"] and h["batasIntensitas"] and h["alasan"]
            and h["namaHari"] for h in hari)})
    n_istirahat = sum(1 for h in hari
                      if h["fokus"] == "Hari istirahat")
    checks.append(_check("Tepat satu hari istirahat penuh per "
                         "pekan", 1, n_istirahat))
    selasa = [h for h in hari if h["namaHari"] == "Selasa"]
    checks.append({
        "label": "Selasa (pola tenis mingguan) tampil sebagai "
                 "hari olahraga utama pada rencana data nyata",
        "expected": "fokus Selasa memuat 'Olahraga utama'",
        "actual": (f"{selasa[0]['fokus']}" if selasa
                   else "Selasa tidak ada di jendela"),
        "ok": bool(selasa)
        and "Olahraga utama" in selasa[0]["fokus"]})
    checks.append(_check(
        "Catatan API pull-only persis",
        "Rencana tampil di aplikasi untuk dibuat manual di "
        "Garmin Connect (API pull-only)", blok["catatan"]))
    # Aturan geser: target Senin 30 Nov 2026 -> besok Selasa
    # (hari utama); kesiapan Merah + TSB -25 menggeser hari
    # pertama menjadi Pemulihan aktif dan batas hari utama lain
    # menjadi ringan.
    snap_buruk = {"kesiapan": {"skor": 20, "zona": "Merah"},
                  "bebanLatihan": {"tsb": -25}}
    b2 = _ra.compute_block(conn, cfg, "2026-11-30", snap=snap_buruk)
    utama_lain = [h for h in b2["hari"][1:]
                  if "Olahraga utama" in h["fokus"]]
    checks.append({
        "label": "Aturan geser hari pertama: kesiapan Merah + "
                 "TSB -25 -> besok (Selasa, hari utama) menjadi "
                 "Pemulihan aktif; hari utama lain terbatas "
                 "ringan",
        "expected": "hari[0] fokus 'Pemulihan aktif'; hari utama "
                    "lain batas 'ringan'",
        "actual": (f"hari[0] {b2['hari'][0]['fokus']} / "
                   f"{b2['hari'][0]['batasIntensitas']}; utama "
                   f"lain {[(h['namaHari'], h['batasIntensitas']) for h in utama_lain]}"),
        "ok": b2["hari"][0]["fokus"] == "Pemulihan aktif"
        and bool(utama_lain)
        and all(h["batasIntensitas"] == "ringan"
                for h in utama_lain)})
    snap_hijau = {"kesiapan": {"skor": 85, "zona": "Hijau"},
                  "bebanLatihan": {"tsb": 5}}
    b3 = _ra.compute_block(conn, cfg, "2026-11-30", snap=snap_hijau)
    checks.append({
        "label": "Kesiapan Hijau: hari utama pertama tidak "
                 "digeser dan boleh berat",
        "expected": "hari[0] fokus memuat 'Olahraga utama'; "
                    "batas 'boleh berat'",
        "actual": (f"hari[0] {b3['hari'][0]['fokus']} / "
                   f"{b3['hari'][0]['batasIntensitas']}"),
        "ok": "Olahraga utama" in b3["hari"][0]["fokus"]
        and b3["hari"][0]["batasIntensitas"] == "boleh berat"})
    checks.append({
        "label": "aturanAktif terisi dan menyebut hari utama "
                 "serta hari istirahat",
        "expected": ">= 3 aturan; memuat 'olahraga utama' dan "
                    "'istirahat'",
        "actual": f"{len(blok['aturanAktif'])} aturan",
        "ok": len(blok["aturanAktif"]) >= 3
        and any("olahraga utama" in a.lower()
                for a in blok["aturanAktif"])
        and any("istirahat" in a.lower()
                for a in blok["aturanAktif"])})
    return _result("T107", "Rencana Adaptif M11: 7 hari berurutan, "
                   "satu istirahat, pola Selasa, aturan geser "
                   "kesiapan Merah/TSB negatif", "Perhitungan",
                   checks, t)


# ---------------- T108 — Ketahanan ingest seri detak (D124-G) ----


def test_t108(_conn):
    """T108 (Audit sinkron & ambient hari berjalan, D124-G) —
    ingest_hr_window menyimpan PER TANGGAL dengan hari ujung
    rentang didahulukan dan awal rentang dijepit ke tanggal daily
    pertama: (a) kegagalan helper di satu tanggal tengah tetap
    menaikkan pengecualian ke pemanggil (perilaku soft-fail
    pemanggil tidak berubah) TETAPI tanggal yang sudah diambil —
    termasuk hari berjalan — sudah tersimpan; (b) tidak ada
    panggilan helper untuk tanggal sebelum record daily pertama;
    (c) jalur sukses menyimpan semua tanggal + laporan benar."""
    t = time.time()
    import ambient_strain_v2 as v2
    import history_store as hs
    from datetime import date as _date
    checks = []

    def _db_baru():
        c = sqlite3.connect(":memory:")
        hs.ensure_integrity_schema(c)
        c.execute("CREATE TABLE IF NOT EXISTS daily "
                  "(date TEXT PRIMARY KEY, resting_hr INTEGER)")
        for d in ("2026-11-28", "2026-11-29", "2026-11-30",
                  "2026-12-01", "2026-12-02"):
            c.execute("INSERT INTO daily (date) VALUES (?)", (d,))
        c.commit()
        return c

    def _payload(d):
        dd = _date.fromisoformat(d)
        base = int(datetime(dd.year, dd.month, dd.day, 8, 0,
                            tzinfo=JKT).timestamp() * 1000)
        return {"calendarDate": d,
                "heartRateValues": [[base, 62],
                                    [base + 120000, None],
                                    [base + 240000, 65]]}

    asli = v2._helper_raw
    try:
        # (a)+(b): helper gagal di 2026-11-30
        conn = _db_baru()
        panggilan = []

        def _gagal(endpoint, params):
            d = dict(params)["date"]
            panggilan.append(d)
            if d == "2026-11-30":
                raise RuntimeError("simulasi gagal helper")
            return _payload(d)

        v2._helper_raw = _gagal
        naik = False
        try:
            v2.ingest_hr_window(conn, _date(2026, 11, 1),
                                _date(2026, 12, 2))
        except RuntimeError:
            naik = True
        tersimpan = [r[0] for r in conn.execute(
            "SELECT DISTINCT date FROM hr_series ORDER BY date")]
        checks.append({
            "label": "kegagalan tengah: pengecualian tetap naik ke "
                     "pemanggil",
            "expected": "RuntimeError naik",
            "actual": "naik" if naik else "tidak naik",
            "ok": naik})
        checks.append({
            "label": "kegagalan tengah: hari berjalan + tanggal "
                     "sebelum gagal sudah tersimpan",
            "expected": "2026-11-28, 2026-11-29, 2026-12-02",
            "actual": ", ".join(tersimpan),
            "ok": tersimpan == ["2026-11-28", "2026-11-29",
                                "2026-12-02"]})
        checks.append({
            "label": "urutan: hari berjalan dipanggil pertama; "
                     "tidak ada panggilan sebelum daily pertama",
            "expected": "pertama 2026-12-02; min >= 2026-11-28",
            "actual": f"pertama {panggilan[0] if panggilan else '-'}"
                      f"; min {min(panggilan) if panggilan else '-'}",
            "ok": bool(panggilan) and panggilan[0] == "2026-12-02"
            and min(panggilan) >= "2026-11-28"})
        conn.close()

        # (c): jalur sukses penuh
        conn = _db_baru()
        v2._helper_raw = lambda ep, params: _payload(
            dict(params)["date"])
        lap = v2.ingest_hr_window(conn, _date(2026, 11, 1),
                                  _date(2026, 12, 2))
        n = conn.execute("SELECT COUNT(DISTINCT date) FROM "
                         "hr_series").fetchone()[0]
        checks.append({
            "label": "jalur sukses: semua tanggal tersimpan + "
                     "laporan benar",
            "expected": "5 tanggal; terisi 5; 2026-11-28..2026-12-02",
            "actual": f"{n} tanggal; terisi {lap['tanggal_terisi']}"
                      f"; {lap['dari']}..{lap['sampai']}",
            "ok": n == 5 and lap["tanggal_terisi"] == 5
            and lap["dari"] == "2026-11-28"
            and lap["sampai"] == "2026-12-02"})
        conn.close()
    finally:
        v2._helper_raw = asli
    return _result("T108", "Ingest seri detak: simpan per tanggal, "
                   "hari berjalan didahulukan, jepit ke daily "
                   "pertama (D124-G)", "Data", checks, t)


def test_t109(_conn):
    """T109 (D127-G) — Pelabelan jujur hari berjalan pada blok
    Beban di luar olahraga: bagian hari yang datanya BELUM
    TERBIT di Garmin diberi label 'belum terbit' (dengan menit
    sisanya) dan TIDAK dinilai 'kemungkinan tidak dipakai';
    malam hari berjalan yang belum selesai/belum terbit penuh
    juga tidak dinyatakan tidak dipakai. Kontrol hari lampau:
    inferensi historis utuh (malam kosong tetap
    'kemungkinan_tidak_dipakai', tanpa label terbit)."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    # Hari berjalan: seri s.d. 16:48 saja (jeda terbit Garmin),
    # malam kosong. Tanpa penjaga, Sore dinilai dari data
    # sebagian tanpa catatan dan Malam dinyatakan kemungkinan
    # tidak dipakai padahal malamnya belum selesai berjalan.
    target = {"date": "2026-01-26", "rhr": 50,
              "isi": [("06:00", "11:00", 66), ("11:00", "14:00", 66),
                      ("14:00", "16:48", 66)]}
    hari.append(target)
    db = _fx_blo_db(hari)
    asof_ini = datetime(2026, 1, 26, 19, 0, tzinfo=JKT)
    blok = v2.analyze_calendar_week(db, "2026-01-26", asof_ini, {})
    sel = {(c["date"], c["block"]): c for c in blok["cells"]}
    sore = sel[("2026-01-26", "sore")]
    pagi = sel[("2026-01-26", "pagi")]
    checks.append({
        "label": "Sore hari berjalan: label belum terbit 44 "
                 "menit (sampel terakhir 16:46 -> 17:30)",
        "expected": "belumTerbitMenit 44 + catatan 'belum terbit'",
        "actual": f"belumTerbitMenit {sore.get('belumTerbitMenit')}"
                  f"; catatan: {sore.get('catatanTerbit')}",
        "ok": sore.get("belumTerbitMenit") == 44
        and "belum terbit" in (sore.get("catatanTerbit") or "")})
    checks.append({
        "label": "Pagi hari berjalan (terbit penuh): tanpa "
                 "label terbit",
        "expected": "belumTerbitMenit tidak ada",
        "actual": f"belumTerbitMenit {pagi.get('belumTerbitMenit')}",
        "ok": pagi.get("belumTerbitMenit") is None})
    checks.append({
        "label": "Malam hari berjalan belum selesai: TIDAK "
                 "dinyatakan kemungkinan tidak dipakai",
        "expected": "status tidak_diketahui + teks 'belum terbit'",
        "actual": f"{blok['malam']['status']}; "
                  f"{blok['malam']['teks'][:60]}",
        "ok": blok["malam"]["status"] == "tidak_diketahui"
        and "belum terbit" in blok["malam"]["teks"]})
    checks.append({
        "label": "Ringkasan hari berjalan memuat catatan "
                 "terbit agregat",
        "expected": "catatanTerbit ada",
        "actual": str(blok["ringkasanTarget"].get("catatanTerbit"))[:60],
        "ok": "belum terbit" in (
            blok["ringkasanTarget"].get("catatanTerbit") or "")})
    # Kontrol: tanggal yang sama dinilai dari asOf KEESOKAN hari
    # (hari sudah selesai) -> inferensi historis utuh.
    blok2 = v2.analyze_calendar_week(
        db, "2026-01-26", datetime(2026, 1, 27, 8, 0, tzinfo=JKT),
        {})
    sel2 = {(c["date"], c["block"]): c for c in blok2["cells"]}
    checks.append({
        "label": "Kontrol hari selesai: malam kosong tetap "
                 "kemungkinan_tidak_dipakai (inferensi historis "
                 "utuh)",
        "expected": "kemungkinan_tidak_dipakai",
        "actual": blok2["malam"]["status"],
        "ok": blok2["malam"]["status"]
        == "kemungkinan_tidak_dipakai"})
    checks.append({
        "label": "Kontrol hari selesai: Sore tanpa label "
                 "terbit",
        "expected": "belumTerbitMenit tidak ada",
        "actual": f"belumTerbitMenit "
                  f"{sel2[('2026-01-26', 'sore')].get('belumTerbitMenit')}",
        "ok": sel2[("2026-01-26", "sore")].get("belumTerbitMenit")
        is None})
    return _result("T109", "Beban luar olahraga: label jujur "
                   "'belum terbit' untuk hari berjalan; yang "
                   "belum terbit tidak dinilai tidak dipakai "
                   "(D127-G)", "Data", checks, t)


def test_t110(_conn):
    """T110 (audit total 2026-12-03) — Keselarasan tanggal pada
    blok Beban di luar olahraga: bila tanggal target belum
    berdata, ringkasan + malam + sel bawaan menilai hari
    terakhir berdata DALAM MINGGU YANG SAMA, pergeserannya
    dinyatakan terbuka, dan hari tanpa data yang sudah lewat
    seluruhnya berstatus tidak_diketahui (tidak pernah
    berwarna). Menjaga kontradiksi tangkapan layar 2026-12-03:
    ringkasan menilai 3 Des (kosong) sementara kisi/sel menilai
    tanggal lain tanpa penjelasan."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = _fx_blo_20_normal()
    for tgl in ("2026-01-26", "2026-01-27", "2026-01-28",
                "2026-01-30"):
        hari.append(_fx_blo_hari_normal(tgl))
    # 2026-01-29 (Kam) SENGAJA tanpa baris daily = tanggal
    # target yang belum berdata; 2026-01-30 (Jum) berdata
    # tetapi SESUDAH target — tidak boleh menjadi pengganti.
    db = _fx_blo_db(hari)
    blok = v2.analyze_calendar_week(
        db, "2026-01-29", datetime(2026, 1, 30, 12, 0,
                                   tzinfo=JKT), {})
    rt = blok["ringkasanTarget"]
    checks.append({
        "label": "ringkasan menilai hari berdata terakhir "
                 "dalam minggu yang sama (Rab 28 Jan)",
        "expected": "date 2026-01-28, weekStart 2026-01-26",
        "actual": f"date {rt['date']}, weekStart "
                  f"{blok['weekStart']}",
        "ok": rt["date"] == "2026-01-28"
        and blok["weekStart"] == "2026-01-26"})
    checks.append({
        "label": "pergeseran dinyatakan terbuka",
        "expected": "targetDiminta 2026-01-29, digeserKarena "
                    "target_belum_berdata, catatan menyebut "
                    "kedua tanggal",
        "actual": f"{rt.get('targetDiminta')}, "
                  f"{rt.get('digeserKarena')}, "
                  f"{(rt.get('catatanTarget') or '')[:70]}",
        "ok": rt.get("targetDiminta") == "2026-01-29"
        and rt.get("digeserKarena") == "target_belum_berdata"
        and "29 Jan 2026" in (rt.get("catatanTarget") or "")
        and "Rab, 28 Jan 2026" in (rt.get("catatanTarget")
                                   or "")})
    dc = blok["defaultCell"] or {}
    sel_dc = [c for c in blok["cells"]
              if c["date"] == dc.get("date")
              and c["block"] == dc.get("block")]
    checks.append({
        "label": "sel bawaan pada tanggal yang dinilai "
                 "(28 Jan), bukan sel terberat minggu",
        "expected": "defaultCell.date 2026-01-28 dan selnya "
                    "terukur",
        "actual": f"defaultCell {dc}; status sel "
                  f"{sel_dc[0]['status'] if sel_dc else '-'}",
        "ok": dc.get("date") == "2026-01-28"
        and dc.get("weekday") == 2
        and bool(sel_dc)
        and sel_dc[0]["status"] in ("ringan", "sedang",
                                    "berat")})
    sel29 = [c for c in blok["cells"]
             if c["date"] == "2026-01-29"]
    checks.append({
        "label": "hari tanpa data yang sudah lewat: semua sel "
                 "tidak_diketahui, tanpa nilai beban",
        "expected": "3 sel tidak_diketahui, beban None",
        "actual": f"{[(c['block'], c['status'], c['beban']) for c in sel29]}",
        "ok": len(sel29) == 3
        and all(c["status"] == "tidak_diketahui"
                and c["beban"] is None for c in sel29)})
    checks.append({
        "label": "keterangan malam menilai tanggal yang sama "
                 "dan menyebut tanggalnya (bukan 'Malam ini')",
        "expected": "malam.date 2026-01-28, teks mulai "
                    "'Malam Rab (28 Jan 2026)'",
        "actual": f"{blok['malam']['date']}; "
                  f"{blok['malam']['teks'][:40]}",
        "ok": blok["malam"]["date"] == "2026-01-28"
        and blok["malam"]["teks"].startswith(
            "Malam Rab (28 Jan 2026)")})
    checks.append({
        "label": "aiInsight menyebut target yang belum "
                 "berdata + tanggal yang dinilai",
        "expected": "memuat 'Kam, 29 Jan 2026' dan "
                    "'Rab, 28 Jan 2026'",
        "actual": blok["aiInsight"][:130],
        "ok": "Kam, 29 Jan 2026" in blok["aiInsight"]
        and "Rab, 28 Jan 2026" in blok["aiInsight"]})
    # Kontrol: target berdata -> tanpa pergeseran sama sekali.
    blok2 = v2.analyze_calendar_week(
        db, "2026-01-28", datetime(2026, 1, 28, 23, 0,
                                   tzinfo=JKT), {})
    rt2 = blok2["ringkasanTarget"]
    checks.append({
        "label": "kontrol target berdata: tidak bergeser",
        "expected": "date 2026-01-28, digeserKarena None, "
                    "defaultCell.date 2026-01-28",
        "actual": f"{rt2['date']}, {rt2.get('digeserKarena')}, "
                  f"{(blok2['defaultCell'] or {}).get('date')}",
        "ok": rt2["date"] == "2026-01-28"
        and rt2.get("digeserKarena") is None
        and rt2.get("catatanTarget") is None
        and (blok2["defaultCell"] or {}).get("date")
        == "2026-01-28"})
    return _result("T110", "Beban luar olahraga: ringkasan, "
                   "malam, dan sel bawaan menilai satu tanggal "
                   "yang sama; target belum berdata bergeser "
                   "terbuka ke hari berdata terakhir minggu itu",
                   "Data", checks, t)


def test_t111(_conn):
    """T111 (audit total 2026-12-03) — Penjaga bukti seri
    detak: (1) blok pada tanggal PERTAMA simpanan yang mulai
    sebelum sampel pertama tersimpan tidak boleh dituduh
    kemungkinan_tidak_dipakai (kasus nyata 2026-10-01: seri
    mulai 18:34, tetapi Pagi/Siang/Sore dituduh tidak
    dipakai); (2) tanggal dengan baris daily tetapi TANPA
    satu pun baris seri detak = tidak_diketahui di semua
    blok. Kontrol: malam kosong pada hari normal tetap
    kemungkinan_tidak_dipakai (penjaga tidak melampaui
    batas)."""
    t = time.time()
    import ambient_strain_v2 as v2
    checks = []
    hari = [{"date": "2026-01-04", "rhr": 50,
             "isi": [("18:36", "22:30", 66)]}]
    hari += _fx_blo_20_normal()
    hari.append({"date": "2026-01-26", "rhr": 50, "isi": []})
    hasil = v2.hitung_semua(_fx_blo_db(hari), {})["hari"]
    tepi = hasil["2026-01-04"]
    checks.append({
        "label": "tepi awal riwayat: Pagi/Siang/Sore 4 Jan "
                 "tidak_diketahui (bukan tuduhan tidak "
                 "dipakai)",
        "expected": "tidak_diketahui x3",
        "actual": f"{[tepi['blok'][b]['status'] for b in ('pagi', 'siang', 'sore')]}",
        "ok": all(tepi["blok"][b]["status"]
                  == "tidak_diketahui"
                  for b in ("pagi", "siang", "sore"))})
    checks.append({
        "label": "tepi awal riwayat: malam 4 Jan (teramati "
                 "dari 18:36) tetap teramati",
        "expected": "teramati",
        "actual": tepi["malam"]["status"],
        "ok": tepi["malam"]["status"] == "teramati"})
    kosong = hasil["2026-01-26"]
    checks.append({
        "label": "tanggal tanpa bukti seri sama sekali: "
                 "semua blok + ringkasan + malam "
                 "tidak_diketahui",
        "expected": "tidak_diketahui di mana-mana",
        "actual": f"blok {[kosong['blok'][b]['status'] for b in ('pagi', 'siang', 'sore', 'malam')]}, "
                  f"ringkasan {kosong['ringkasan']['status']}, "
                  f"malam {kosong['malam']['status']}",
        "ok": all(kosong["blok"][b]["status"]
                  == "tidak_diketahui"
                  for b in ("pagi", "siang", "sore", "malam"))
        and kosong["ringkasan"]["status"] == "tidak_diketahui"
        and kosong["malam"]["status"] == "tidak_diketahui"})
    checks.append({
        "label": "kontrol: malam kosong hari normal tetap "
                 "kemungkinan_tidak_dipakai",
        "expected": "kemungkinan_tidak_dipakai",
        "actual": hasil["2026-01-05"]["malam"]["status"],
        "ok": hasil["2026-01-05"]["malam"]["status"]
        == "kemungkinan_tidak_dipakai"})
    return _result("T111", "Beban luar olahraga: penjaga "
                   "bukti — tepi awal riwayat dan tanggal "
                   "tanpa seri tidak dituduh tidak dipakai",
                   "Perhitungan", checks, t)
