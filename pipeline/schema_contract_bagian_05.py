# Bagian 05 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _bantuan_validate_snapshot_04(ver, out, payload):

    # --- Gelombang 3 Graph (D69-G/D70-G/D73-G): ambientStrain
    # cara baru "Beban di luar olahraga" — menggantikan validasi
    # model hibrida D46 pada v7. Penilaian utama 06:00-17:30
    # (tepat 3 blok, 21 sel); Malam = keterangan pola pakai.
    # Snapshot v7 dari gelombang sebelumnya (bentuk D46) tidak
    # lagi diterbitkan; kontrak v7 mengikuti bentuk live ini
    # sesuai pola D27 (kontrak diperbarui pada step yang sama).
    if ver >= 7:
        am = _req(out, payload, "ambientStrain", "snapshot", "dict")
        if am is not None:
            p = "ambientStrain"
            vs = _req(out, am, "versi", p, "str")
            if vs is not None and vs != "cara-baru-1":
                out.append(f"{p}.versi: '{vs}' tidak dikenal "
                           "(cara baru D69-G)")
            nm = _req(out, am, "namaTampilan", p, "str")
            if nm is not None and nm != "Beban di luar olahraga":
                out.append(f"{p}.namaTampilan: harus persis "
                           "'Beban di luar olahraga' (D71-G)")
            _req(out, am, "weekStart", p, "str")
            _req(out, am, "target", p, "str")
            bls = _req(out, am, "blocks", p, "list")
            if bls is not None:
                if len(bls) != 3:
                    out.append(f"{p}.blocks: {len(bls)} entri, "
                               "seharusnya tepat 3 (penilaian "
                               "utama 06:00-17:30, D70-G)")
                for i, b in enumerate(bls):
                    bp = f"{p}.blocks[{i}]"
                    if not isinstance(b, dict):
                        out.append(f"{bp}: bukan objek")
                        continue
                    _req(out, b, "id", bp, "str")
                    _req(out, b, "label", bp, "str")
                    _req(out, b, "range", bp, "str")
            cls = _req(out, am, "cells", p, "list")
            if cls is not None:
                if len(cls) != 21:
                    out.append(f"{p}.cells: {len(cls)} sel, "
                               "seharusnya tepat 21")
                for i, c in enumerate(cls):
                    cp = f"{p}.cells[{i}]"
                    if not isinstance(c, dict):
                        out.append(f"{cp}: bukan objek")
                        continue
                    _req(out, c, "date", cp, "str")
                    _req(out, c, "weekday", cp, "int")
                    _req(out, c, "weekdayLabel", cp, "str")
                    _req(out, c, "block", cp, "str")
                    _req(out, c, "blockLabel", cp, "str")
                    _req(out, c, "range", cp, "str")
                    st = _req(out, c, "status", cp, "str")
                    if st is not None and st not in (
                            "future", "excluded", "ringan",
                            "sedang", "berat", "tidak_diketahui",
                            "kemungkinan_tidak_dipakai"):
                        out.append(f"{cp}.status: '{st}' tidak "
                                   "dikenal (cara baru D69-G)")
                    _req(out, c, "statusLabel", cp, "str")
                    for fk in ("deltaBB", "drainPerHour", "deltaHR",
                               "stressAvg"):
                        if fk in c:
                            out.append(f"{cp}.{fk}: field cara "
                                       "lama tidak boleh "
                                       "diterbitkan (D73-G)")
                    _req(out, c, "beban", cp, "num",
                         allow_none=True)
                    _req(out, c, "cakupan", cp, "num",
                         allow_none=True)
                    _req(out, c, "menitTeramati", cp, "int",
                         allow_none=True)
                    _req(out, c, "menitTidakDiketahui", cp, "int",
                         allow_none=True)
                    _req(out, c, "menitDugaanAktivitas", cp, "int",
                         allow_none=True)
                    acts_c = _req(out, c, "activities", cp, "list")
                    if acts_c is not None:
                        for j, nm2 in enumerate(acts_c):
                            if not _is_str(nm2):
                                out.append(
                                    f"{cp}.activities[{j}]: "
                                    "harus string")
            if "defaultCell" not in am:
                out.append(f"{p}.defaultCell: field wajib hilang")
            elif am["defaultCell"] is not None:
                dc = am["defaultCell"]
                if not isinstance(dc, dict):
                    out.append(f"{p}.defaultCell: harus objek "
                               "atau null")
                else:
                    _req(out, dc, "weekday", f"{p}.defaultCell",
                         "int")
                    _req(out, dc, "block", f"{p}.defaultCell",
                         "str")
                    # Audit total 2026-12-03 (D130-G): field
                    # aditif `date` — tanggal sel bawaan (tanggal
                    # yang dinilai atau tanggal berdata lebih
                    # awal dalam minggu yang sama).
                    if "date" in dc and not _is_str(dc["date"]):
                        out.append(f"{p}.defaultCell.date: "
                                   "harus string")
            rt = _req(out, am, "ringkasanTarget", p, "dict")
            if rt is not None:
                rp = f"{p}.ringkasanTarget"
                _req(out, rt, "date", rp, "str")
                rst = _req(out, rt, "status", rp, "str")
                if rst is not None and rst not in (
                        "ringan", "sedang", "berat",
                        "tidak_diketahui"):
                    out.append(f"{rp}.status: '{rst}' tidak "
                               "dikenal (cara baru D69-G)")
                _req(out, rt, "statusLabel", rp, "str")
                _req(out, rt, "beban", rp, "num", allow_none=True)
                _req(out, rt, "cakupan", rp, "num",
                     allow_none=True)
                _req(out, rt, "menitTeramati", rp, "int",
                     allow_none=True)
                _req(out, rt, "menitTidakDiketahui", rp, "int",
                     allow_none=True)
                _req(out, rt, "menitDugaanAktivitas", rp, "int",
                     allow_none=True)
                _req(out, rt, "teksCakupan", rp, "str")
                # Audit total 2026-12-03 (D130-G): field aditif
                # pergeseran tanggal dinilai — date di atas
                # adalah tanggal yang DINILAI; targetDiminta
                # tanggal yang diminta; digeserKarena
                # 'target_belum_berdata' atau null;
                # catatanTarget kalimat penjelas atau null.
                if "targetDiminta" in rt and not _is_str(
                        rt["targetDiminta"]):
                    out.append(f"{rp}.targetDiminta: harus "
                               "string")
                if "digeserKarena" in rt \
                        and rt["digeserKarena"] is not None \
                        and rt["digeserKarena"] != \
                        "target_belum_berdata":
                    out.append(f"{rp}.digeserKarena: "
                               f"'{rt['digeserKarena']}' tidak "
                               "dikenal (D130-G)")
                if "catatanTarget" in rt \
                        and rt["catatanTarget"] is not None \
                        and not _is_str(rt["catatanTarget"]):
                    out.append(f"{rp}.catatanTarget: harus "
                               "string atau null")
            ml = _req(out, am, "malam", p, "dict")
            if ml is not None:
                mp = f"{p}.malam"
                _req(out, ml, "date", mp, "str")
                _req(out, ml, "range", mp, "str")
                mst = _req(out, ml, "status", mp, "str")
                if mst is not None and mst not in (
                        "teramati", "tidak_diketahui",
                        "kemungkinan_tidak_dipakai"):
                    out.append(f"{mp}.status: '{mst}' tidak "
                               "dikenal (keterangan pola pakai "
                               "D70-G)")
                _req(out, ml, "menitTeramati", mp, "int",
                     allow_none=True)
                _req(out, ml, "menitTidakDiketahui", mp, "int",
                     allow_none=True)
                _req(out, ml, "menitDugaanAktivitas", mp, "int",
                     allow_none=True)
                _req(out, ml, "teks", mp, "str")
            kb = _req(out, am, "kalibrasi", p, "dict")
            if kb is not None:
                _req(out, kb, "hariPembandingPerBlok",
                     f"{p}.kalibrasi", "dict")
                _req(out, kb, "catatan", f"{p}.kalibrasi", "str")
            _req(out, am, "aiInsight", p, "str")

        hr = _req(out, payload, "healthRecords", "snapshot",
                  "dict")
        if hr is not None:
            p = "healthRecords"
            recs = _req(out, hr, "records", p, "list")
            if recs is not None:
                if len(recs) > 200:
                    out.append(f"{p}.records: {len(recs)} entri, "
                               "seharusnya maks 200")
                for i, r in enumerate(recs):
                    rp = f"{p}.records[{i}]"
                    if not isinstance(r, dict):
                        out.append(f"{rp}: bukan objek")
                        continue
                    _req(out, r, "id", rp, "int")
                    _req(out, r, "tanggal", rp, "str")
                    _req(out, r, "kategori", rp, "str")
                    _req(out, r, "parameter", rp, "str")
                    _req(out, r, "nilaiAngka", rp, "num",
                         allow_none=True)
                    _req(out, r, "nilaiTeks", rp, "str",
                         allow_none=True)
                    _req(out, r, "satuan", rp, "str",
                         allow_none=True)
                    _req(out, r, "rujukanMin", rp, "num",
                         allow_none=True)
                    _req(out, r, "rujukanMaks", rp, "num",
                         allow_none=True)
                    fl = _req(out, r, "flag", rp, "str",
                              allow_none=True)
                    if fl is not None and fl not in (
                            "normal", "tinggi", "rendah",
                            "perhatian"):
                        out.append(f"{rp}.flag: '{fl}' tidak "
                                   "dikenal (D47)")
                    _req(out, r, "catatan", rp, "str",
                         allow_none=True)
                    _req(out, r, "sumber", rp, "str",
                         allow_none=True)
                    _req(out, r, "createdAt", rp, "str")
            ring = _req(out, hr, "ringkasanLuarRujukan", p, "list")
            if ring is not None:
                for i, r in enumerate(ring):
                    rp = f"{p}.ringkasanLuarRujukan[{i}]"
                    if not isinstance(r, dict):
                        out.append(f"{rp}: bukan objek")
                        continue
                    _req(out, r, "parameter", rp, "str")
                    _req(out, r, "tanggal", rp, "str")
                    _req(out, r, "nilaiAngka", rp, "num",
                         allow_none=True)
                    _req(out, r, "satuan", rp, "str",
                         allow_none=True)
                    _req(out, r, "flag", rp, "str")

        ma = _req(out, payload, "monthlyAggregates", "snapshot",
                  "list")
        if ma is not None:
            p = "monthlyAggregates"
            for i, m in enumerate(ma):
                mp = f"{p}[{i}]"
                if not isinstance(m, dict):
                    out.append(f"{mp}: bukan objek")
                    continue
                _req(out, m, "month", mp, "str")
                _req(out, m, "daysValid", mp, "int")
                for mk in ("hrv", "rhr", "sleep", "stress",
                           "steps"):
                    _req(out, m, f"{mk}Median", mp, "num",
                         allow_none=True)
                    rv = m.get(f"{mk}Range")
                    if rv is not None and not (
                            isinstance(rv, list) and len(rv) == 2
                            and all(_is_num(x) for x in rv)):
                        out.append(
                            f"{mp}.{mk}Range: harus [num, num] "
                            "atau null")
                _req(out, m, "respirasiTidurMedian", mp, "num",
                     allow_none=True)
                _req(out, m, "totalJarakLariKm", mp, "num")
                _req(out, m, "frekuensiOlahraga", mp, "int")
                _req(out, m, "jumlahEventJurnal", mp, "int")
                # Patch v0.10.2 (D52): tanggal ekstrem per
                # metrik (string ISO atau null) + sleepScoreRange.
                for mk in ("hrv", "rhr", "sleep", "stress",
                           "sleepScore", "steps"):
                    _req(out, m, f"{mk}MinDate", mp, "str",
                         allow_none=True)
                    _req(out, m, f"{mk}MaxDate", mp, "str",
                         allow_none=True)
                if "sleepScoreRange" not in m:
                    out.append(f"{mp}.sleepScoreRange: field "
                               "wajib hilang")
                elif m["sleepScoreRange"] is not None and not (
                        isinstance(m["sleepScoreRange"], list)
                        and len(m["sleepScoreRange"]) == 2
                        and all(_is_num(x)
                                for x in m["sleepScoreRange"])):
                    out.append(
                        f"{mp}.sleepScoreRange: harus "
                        "[num, num] atau null")

        # Patch v0.10.2 (D52): indeks harian padat — string
        # yang baris pertamanya persis header kontrak.
        dhc = _req(out, payload, "dailyHistoryCompact",
                   "snapshot", "str")
        if dhc is not None:
            baris1 = dhc.split("\n", 1)[0]
            if baris1 != ("TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR"
                          "|STRES|OLAHRAGA|EVENT"):
                out.append(
                    "snapshot.dailyHistoryCompact: baris pertama "
                    f"'{baris1[:40]}' bukan header kontrak D52")

        ag = _req(out, payload, "aiGuardrails", "snapshot", "dict")
        if ag is not None:
            p = "aiGuardrails"
            aturan = _req(out, ag, "aturan", p, "dict")
            if aturan is not None:
                _req(out, aturan, "minHariPerbandingan",
                     f"{p}.aturan", "int")
                _req(out, aturan, "minHariKorelasi",
                     f"{p}.aturan", "int")
            ts = _req(out, ag, "tanggalSakitDikecualikan", p,
                      "list")
            if ts is not None:
                for j, v in enumerate(ts):
                    if not _is_str(v):
                        out.append(
                            f"{p}.tanggalSakitDikecualikan[{j}]: "
                            "harus string tanggal")
            cp_list = _req(out, ag, "catatanPerancu", p, "list")
            if cp_list is not None:
                for i, c in enumerate(cp_list):
                    cpp = f"{p}.catatanPerancu[{i}]"
                    if not isinstance(c, dict):
                        out.append(f"{cpp}: bukan objek")
                        continue
                    _req(out, c, "tanggal", cpp, "str")
                    _req(out, c, "tipe", cpp, "str")
                    _req(out, c, "catatan", cpp, "str")
            _req(out, ag, "healthRecordsKosong", p, "bool")
            _req(out, ag, "jumlahHealthRecords", p, "int")
            pa = _req(out, ag, "peringatanAktif", p, "list")
            if pa is not None:
                for j, v in enumerate(pa):
                    if not _is_str(v):
                        out.append(f"{p}.peringatanAktif[{j}]: "
                                   "harus string")
            # Patch v0.10.1 (D50/D51): lima sub-blok konfigurasi
            # persona/mode wajib ada pada kontrak v7 penuh.
            per = _req(out, ag, "persona", p, "dict")
            if per is not None:
                _req(out, per, "gaya", f"{p}.persona", "str")
                _req(out, per, "prinsip", f"{p}.persona", "str")
            eks = _req(out, ag, "eksplorasiEksternal", p, "dict")
            if eks is not None:
                _req(out, eks, "diizinkan",
                     f"{p}.eksplorasiEksternal", "bool")
                _req(out, eks, "prinsip",
                     f"{p}.eksplorasiEksternal", "str")
            mlg = _req(out, ag, "modeLonggarNonMedis", p, "dict")
            if mlg is not None:
                _req(out, mlg, "minHariKecenderungan",
                     f"{p}.modeLonggarNonMedis", "int")
                bu = _req(out, mlg, "berlakuUntuk",
                          f"{p}.modeLonggarNonMedis", "list")
                if bu is not None:
                    for j, v in enumerate(bu):
                        if not _is_str(v):
                            out.append(
                                f"{p}.modeLonggarNonMedis."
                                f"berlakuUntuk[{j}]: harus string")
            dpm = _req(out, ag, "deepPathMedis", p, "dict")
            if dpm is not None:
                for kk in ("kataKunci", "aturanKetat"):
                    lst = _req(out, dpm, kk,
                               f"{p}.deepPathMedis", "list")
                    if lst is not None:
                        for j, v in enumerate(lst):
                            if not _is_str(v):
                                out.append(
                                    f"{p}.deepPathMedis.{kk}[{j}]:"
                                    " harus string")
            muh = _req(out, ag, "modeUnhinged", p, "dict")
            if muh is not None:
                for bk in ("personaFun",
                           "eksplorasiEksternalBebas",
                           "longgarSampelNonMedis"):
                    _req(out, muh, bk, f"{p}.modeUnhinged",
                         "bool")
                _req(out, muh, "suhuDisarankan",
                     f"{p}.modeUnhinged", "num")
                _req(out, muh, "suhuNormal",
                     f"{p}.modeUnhinged", "num")
                _req(out, muh, "batasKeras",
                     f"{p}.modeUnhinged", "str")
