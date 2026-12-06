# Bagian 02 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _validasi_kerataan_minggu(out, payload):
    """D142-G: blok kerataanMinggu (SI-27) — validasi
    ADITIF-OPSIONAL (hanya bila blok ada; schemaVersion tetap
    7). Bila ada: versi 1; statusData "cukup"/"belum cukup";
    status "cukup" wajib kerataan + rata-rata + SD angka dan
    label terisi; status "belum cukup" wajib alasan dan
    kerataan None. SYARAT KERAS SI-27: ambang klasik literatur
    (monotony 2,0 / strain 6000) DILARANG muncul di blok —
    serialisasi blok diperiksa dari angka/ teks ambang itu."""
    if "kerataanMinggu" not in payload:
        return
    km = _req(out, payload, "kerataanMinggu", "snapshot", "dict")
    if km is None:
        return
    p = "snapshot.kerataanMinggu"
    versi = _req(out, km, "versi", p, "int")
    if versi is not None and versi != 1:
        out.append(f"{p}.versi: {versi}, seharusnya 1 (D142-G)")
    status = _req(out, km, "statusData", p, "str")
    if status is not None and status not in ("cukup",
                                              "belum cukup"):
        out.append(
            f"{p}.statusData: {status!r}, seharusnya 'cukup' "
            "atau 'belum cukup' (D142-G)")
    if status == "cukup":
        for k in ("kerataan", "rataRataTrimpHarian",
                  "sdTrimpHarian"):
            _req(out, km, k, p, "num")
        _req(out, km, "label", p, "str")
        per = km.get("persentilPribadi")
        if per is not None and not (0 <= per <= 100):
            out.append(
                f"{p}.persentilPribadi: {per} di luar 0-100 "
                "(D142-G)")
    elif status == "belum cukup":
        if km.get("kerataan") is not None:
            out.append(
                f"{p}.kerataan: wajib None pada status 'belum "
                "cukup' (D142-G)")
        if not km.get("alasan"):
            out.append(
                f"{p}.alasan: wajib terisi pada status 'belum "
                "cukup' (D142-G)")
    import json as _json
    serial = _json.dumps(km, ensure_ascii=False)
    if "6000" in serial or "strain" in serial.lower():
        out.append(
            f"{p}: memuat ambang/istilah terlarang SI-27 "
            "(strain/6000) (D142-G)")
    for kunci in km:
        if "ambang" in kunci.lower() or "threshold" in kunci.lower():
            out.append(
                f"{p}.{kunci}: kunci ambang dilarang pada blok "
                "kerataan pribadi (D142-G)")


# ---------- WP-3 (D172-G): kontrak v8 — strict allowlist ----------
#
# ALLOWED_TOP_LEVEL_KEYS: 53 kunci lama (persis kunci snapshot #69)
# + 7 kunci blok plugin masa depan (FeaturePlugin FP-01..FP-07,
# diterbitkan WP-7 s.d. WP-9) + 1 kunci D184-G (`perangkat`)
# + 1 kunci D189-G (`petaPanasDetakJam`) = 62 kunci.
# Pada schemaVersion 8/9/10, kunci tingkat atas di luar daftar ini
# DITOLAK (daftar-izin ketat / strict allowlist, R-DEV-04) dan
# ke-16 blok yang sebelumnya belum tervalidasi kini punya skema
# lengkap di _validasi_blok_v8 — bentuknya diturunkan dari
# snapshot nyata #69, bukan karangan.
SCHEMA_VERSION_TERKINI = 10

BLOK_PLUGIN_MASA_DEPAN = (
    "keteraturanSirkadian", "kecerdasanIntermiten",
    "efisiensiTermalAqi", "simulatorKeputusan",
    "eksperimenMandiri", "detektorOverreaching",
    "trajektoriKlinisMcu")

ALLOWED_TOP_LEVEL_KEYS = frozenset((
    "activities", "activityDetails", "aiGuardrails", "ambientStrain",
    "analisisPascaOlahraga", "asOf", "atAGlance", "baselines",
    "bebanLatihan", "briefMalam", "completenessSummary", "config",
    "dailyHistoryCompact", "days", "fiturGelombang1", "followup",
    "garminTimeZone", "generatedForDate", "healthRecords",
    "healthspan", "hrMalam", "insights", "kartuHarian",
    "kecerdasanLari", "kerataanMinggu", "kesiapan", "keyInfo",
    "konteksChat", "konteksHidup", "layers", "lifeEvents",
    "measurementSystem", "monthlyAggregates", "olahragaInfo",
    "ownerFullName", "pelatihTidur", "penghubungKejadian",
    "physicalStrainNeuralRecovery", "pipelineTests", "pitaHrv",
    "polaWawasan", "radarAnomali", "rangeEnd", "rangeStart",
    "rencanaAdaptif", "schemaVersion", "seriAktivitasInfo",
    "sportsSummary7d", "stresResiliensi", "syncGate", "syncLog",
    "syncLogEndpoints", "wawasanAtAGlance",
    # D184-G Bagian 1: blok identitas perangkat (kunci ke-61).
    "perangkat",
    # D189-G Bagian 3a: peta panas detak per jam (kunci ke-62).
    "petaPanasDetakJam",
) + BLOK_PLUGIN_MASA_DEPAN)


def _validasi_blok_v8(out, payload):
    """Skema lengkap 16 blok (WP-3, D172-G) — hanya schemaVersion 8.

    Bentuk diturunkan dari snapshot nyata #69 (syncId 69): field
    wajib + tipe per blok; nilai yang sah berubah menurut keadaan
    data (mis. status 'belum cukup data') diperiksa longgar lewat
    allow_none / cabang status, bukan dipaku ke satu keadaan."""
    p0 = "snapshot"
    # --- tiga blok skalar tingkat atas ---
    _req(out, payload, "ownerFullName", p0, "str")
    _req(out, payload, "measurementSystem", p0, "str")
    _req(out, payload, "garminTimeZone", p0, "str")

    # --- keyInfo {expiryDate str, daysRemaining int} ---
    # keyInfo & syncGate disuntik sync.py dari payload tes SAAT
    # PROMOSI (kandidat Fase 3 belum memuatnya), jadi keduanya
    # divalidasi bila hadir — pola aditif yang sama dengan blok
    # opsional lain di kontrak ini; snapshot TERBIT wajib memuat
    # keduanya (terbukti pada snapshot #69).
    ki = payload.get("keyInfo")
    if ki is not None:
        if not isinstance(ki, dict):
            out.append("snapshot.keyInfo: harus objek")
            ki = None
    if ki is not None:
        _req(out, ki, "expiryDate", "snapshot.keyInfo", "str")
        _req(out, ki, "daysRemaining", "snapshot.keyInfo", "int")

    # --- syncGate (disuntik sync.py saat promosi) ---
    sg = payload.get("syncGate")
    if sg is not None and not isinstance(sg, dict):
        out.append("snapshot.syncGate: harus objek")
        sg = None
    if sg is not None:
        p = "snapshot.syncGate"
        _req(out, sg, "status", p, "str")
        _req(out, sg, "peringatan", p, "list")
        _req(out, sg, "blokirGagal", p, "list")
        _req(out, sg, "syncId", p, "int", allow_none=True)
        _req(out, sg, "trigger", p, "str", allow_none=True)

    # --- seriAktivitasInfo (SI-30) ---
    si = _req(out, payload, "seriAktivitasInfo", p0, "dict")
    if si is not None:
        p = "snapshot.seriAktivitasInfo"
        _req(out, si, "folder", p, "str")
        _req(out, si, "jumlahBerkas", p, "int")
        _req(out, si, "totalByteSeri", p, "int")
        _req(out, si, "kontrak", p, "str")

    # --- kesiapan (M1): aktif penuh atau 'belum cukup data' ---
    ks = _req(out, payload, "kesiapan", p0, "dict")
    if ks is not None:
        p = "snapshot.kesiapan"
        _req(out, ks, "tanggal", p, "str")
        _req(out, ks, "status", p, "str")
        _req(out, ks, "komponen", p, "dict")
        _req(out, ks, "catatan", p, "str")
        _req(out, ks, "skor", p, "num", allow_none=True)
        _req(out, ks, "zona", p, "str", allow_none=True)
        if ks.get("status") == "aktif":
            for k in ("bobotDipakai", "batasMaks"):
                _req(out, ks, k, p, "dict")
            _req(out, ks, "alasan", p, "str")
            _req(out, ks, "arahAktivitas", p, "str")
            _req(out, ks, "labelKeyakinan", p, "str")
            _req(out, ks, "respirasiDialihkanKeHrv", p, "bool")

    # --- radarAnomali (M8) ---
    ra = _req(out, payload, "radarAnomali", p0, "dict")
    if ra is not None:
        p = "snapshot.radarAnomali"
        _req(out, ra, "target", p, "str")
        _req(out, ra, "status", p, "str")
        _req(out, ra, "statusLabel", p, "str")
        _req(out, ra, "jumlahSinyalAktif", p, "int")
        _req(out, ra, "sinyal", p, "dict")
        _req(out, ra, "zSkor", p, "dict")
        _req(out, ra, "metodeZ", p, "str")
        _req(out, ra, "konteks", p, "dict")
        rw = _req(out, ra, "riwayat28Hari", p, "dict")
        if rw is not None:
            _req(out, rw, "totalPeringatan", f"{p}.riwayat28Hari",
                 "int")
            _req(out, rw, "daftar", f"{p}.riwayat28Hari", "list")
        for k in ("spo2", "nadirMenitSejak1800", "ambangNadirMenit"):
            _req(out, ra, k, p, "num", allow_none=True)
        # WP-4 (D173-G): sub-blok konformal (ambang kuantil
        # terkalibrasi + penjaga resolusi + laju dasar 30
        # hari) — divalidasi BILA HADIR (snapshot lama tanpa
        # sub-blok tetap sah). Bentuk tercatat: status
        # "aktif" wajib membawa ambangSkor angka; status
        # "kalibrasi_data" wajib ambangSkor None (tidak ada
        # ambang karangan saat resolusi belum terpenuhi).
        if "konformal" in ra:
            kf = _req(out, ra, "konformal", p, "dict")
            if kf is not None:
                kp = f"{p}.konformal"
                _req(out, kf, "status", kp, "str")
                _req(out, kf, "alpha", kp, "num")
                _req(out, kf, "nKalibrasi", kp, "int",
                     allow_none=True)
                _req(out, kf, "ambangSkor", kp, "num",
                     allow_none=True)
                _req(out, kf, "skorHariIni", kp, "num",
                     allow_none=True)
                _req(out, kf, "catatan", kp, "str")
                if kf.get("status") == "aktif" \
                        and kf.get("ambangSkor") is None:
                    out.append(
                        f"{kp}: status aktif tetapi ambangSkor "
                        "kosong (D173-G)")
                if kf.get("status") == "kalibrasi_data" \
                        and kf.get("ambangSkor") is not None:
                    out.append(
                        f"{kp}: status kalibrasi_data tetapi "
                        "ambangSkor terbit — ambang karangan "
                        "dilarang (D173-G)")
                ld = _req(out, kf, "lajuDasar30Hari", kp, "dict")
                if ld is not None:
                    for k in ("jendelaHari", "hariDinilai",
                              "hariAnomali"):
                        _req(out, ld, k, f"{kp}.lajuDasar30Hari",
                             "int")

    # --- bebanLatihan (M2: TRIMP/ATL/CTL/TSB/ACWR) ---
    bl = _req(out, payload, "bebanLatihan", p0, "dict")
    if bl is not None:
        p = "snapshot.bebanLatihan"
        _req(out, bl, "tanggal", p, "str")
        for k in ("trimpHariIni", "atl", "ctl", "tsb", "acwr"):
            _req(out, bl, k, p, "num", allow_none=True)
        _req(out, bl, "acwrMetode", p, "str")
        _req(out, bl, "acwrLabel", p, "str")
        seri = _req(out, bl, "seri28Hari", p, "list")
        if seri is not None:
            for i, e in enumerate(seri):
                if not isinstance(e, dict):
                    out.append(f"{p}.seri28Hari[{i}]: bukan objek")
                    continue
                _req(out, e, "tanggal", f"{p}.seri28Hari[{i}]",
                     "str")
                _req(out, e, "trimp", f"{p}.seri28Hari[{i}]",
                     "num", allow_none=True)
        _req(out, bl, "fokusBeban4Minggu", p, "dict")
        _req(out, bl, "nHariRiwayat", p, "int")
        _req(out, bl, "catatan", p, "str")

    # --- briefMalam (M10) ---
    bm = _req(out, payload, "briefMalam", p0, "dict")
    if bm is not None:
        p = "snapshot.briefMalam"
        _req(out, bm, "versi", p, "int")
        _req(out, bm, "tanggal", p, "str")
        _req(out, bm, "judul", p, "str")
        baris = _req(out, bm, "baris", p, "list")
        if baris is not None:
            for i, b in enumerate(baris):
                if not isinstance(b, dict):
                    out.append(f"{p}.baris[{i}]: bukan objek")
                    continue
                _req(out, b, "teks", f"{p}.baris[{i}]", "str")
                _req(out, b, "sumber", f"{p}.baris[{i}]", "str")
        _req(out, bm, "targetTidur", p, "dict")
        _req(out, bm, "persiapanBesok", p, "dict")
        _req(out, bm, "catatan", p, "str")

    # --- healthspan (M9) ---
    hs = _req(out, payload, "healthspan", p0, "dict")
    if hs is not None:
        p = "snapshot.healthspan"
        _req(out, hs, "versi", p, "int")
        _req(out, hs, "tanggal", p, "str")
        _req(out, hs, "judul", p, "str")
        _req(out, hs, "petaTebingTidur", p, "dict")
        _req(out, hs, "petaTebingBeban", p, "dict")
        _req(out, hs, "tahunKeTahun", p, "dict")
        _req(out, hs, "ringkasanBulanan", p, "dict")
        _req(out, hs, "catatan", p, "str")

    # --- kecerdasanLari (M4) ---
    kl = _req(out, payload, "kecerdasanLari", p0, "dict")
    if kl is not None:
        p = "snapshot.kecerdasanLari"
        _req(out, kl, "target", p, "str")
        _req(out, kl, "sesiLari", p, "list")
        _req(out, kl, "trenEF", p, "list")
        for k in ("jumlahSesi", "jumlahLonjakanSesi",
                  "jumlahSesiBerseri"):
            _req(out, kl, k, p, "int")
        _req(out, kl, "prediksiRiegel10km", p, "dict",
             allow_none=True)
        _req(out, kl, "metode", p, "str")
        _req(out, kl, "catatanCuaca", p, "str")

    # --- konteksHidup (M6) ---
    kh = _req(out, payload, "konteksHidup", p0, "dict")
    if kh is not None:
        p = "snapshot.konteksHidup"
        _req(out, kh, "versi", p, "int")
        _req(out, kh, "tanggal", p, "str")
        _req(out, kh, "judul", p, "str")
        _req(out, kh, "pemicuException", p, "dict")
        _req(out, kh, "frekuensiPemicu", p, "dict")
        _req(out, kh, "jumlahCatatanHidup", p, "int")
        _req(out, kh, "catatan", p, "str")

    # --- pelatihTidur (M3) ---
    pt = _req(out, payload, "pelatihTidur", p0, "dict")
    if pt is not None:
        p = "snapshot.pelatihTidur"
        _req(out, pt, "tanggal", p, "str")
        _req(out, pt, "kebutuhanMalamIni", p, "dict")
        _req(out, pt, "utang7Hari", p, "dict")
        _req(out, pt, "konsistensi", p, "dict")
        _req(out, pt, "midpoint", p, "dict")
        _req(out, pt, "rechargeRate", p, "dict")
        _req(out, pt, "penandaSesiMalam", p, "list")
        _req(out, pt, "labelKeyakinan", p, "str")
        _req(out, pt, "catatan", p, "str")
        for k in ("jamTidurTarget", "jamTidurBertahap",
                  "jamBangunRencana"):
            _req(out, pt, k, p, "str", allow_none=True)

    # --- rencanaAdaptif (M11) ---
    rad = _req(out, payload, "rencanaAdaptif", p0, "dict")
    if rad is not None:
        p = "snapshot.rencanaAdaptif"
        _req(out, rad, "versi", p, "int")
        _req(out, rad, "tanggalAcuan", p, "str")
        _req(out, rad, "mulaiTanggal", p, "str")
        hari = _req(out, rad, "hari", p, "list")
        if hari is not None:
            for i, h in enumerate(hari):
                if not isinstance(h, dict):
                    out.append(f"{p}.hari[{i}]: bukan objek")
                    continue
                for k in ("tanggal", "namaHari", "fokus",
                          "batasIntensitas", "alasan"):
                    _req(out, h, k, f"{p}.hari[{i}]", "str")
        _req(out, rad, "aturanAktif", p, "list")
        _req(out, rad, "polaHari", p, "dict")
        _req(out, rad, "masukan", p, "dict")
        _req(out, rad, "catatan", p, "str")

    # --- stresResiliensi (M7) ---
    sr = _req(out, payload, "stresResiliensi", p0, "dict")
    if sr is not None:
        p = "snapshot.stresResiliensi"
        _req(out, sr, "target", p, "str")
        _req(out, sr, "sumberBeban", p, "str")
        _req(out, sr, "modeBeban", p, "str")
        _req(out, sr, "kelasHariTarget", p, "str")
        _req(out, sr, "hitungan14Hari", p, "dict")
        _req(out, sr, "hari14", p, "list")
        _req(out, sr, "tabelLag", p, "list")
        _req(out, sr, "resiliensi4Minggu", p, "list")
        _req(out, sr, "stressDecayTime", p, "dict")

    # --- perangkat (D184-G Bagian 1; wajib pada schemaVersion 9) ---
    # {nama str|null, device_id str|null, firmware str|null,
    # status 'terisi' | 'menunggu_sinkron_perangkat'}. Nilai null
    # jujur bila sumbernya tidak memuat nama/firmware (pindaian
    # raw/ + endpoint perangkat 404); status 'terisi' hanya bila
    # ketiganya hadir. Payload v8 (sebelum D184-G) tanpa blok ini
    # tetap sah — kewajiban hanya pada v9.
    pk = payload.get("perangkat")
    if payload.get("schemaVersion") == 9:
        pk = _req(out, payload, "perangkat", p0, "dict")
    if pk is not None:
        p = "snapshot.perangkat"
        _req(out, pk, "nama", p, "str", allow_none=True)
        _req(out, pk, "device_id", p, "str", allow_none=True)
        _req(out, pk, "firmware", p, "str", allow_none=True)
        _st = _req(out, pk, "status", p, "str")
        if _st is not None and _st not in (
                "terisi", "menunggu_sinkron_perangkat"):
            out.append(f"{p}.status: '{_st}' di luar enum "
                       "('terisi' | 'menunggu_sinkron_perangkat')")

    # --- petaPanasDetakJam (D189-G Bagian 3a; wajib pada v10) ---
    # Blok dari modul resmi peta_panas_detak.py: dua lensa, tiap
    # lensa matriks medianBpm 7x24 (num|null) + jumlahSampel
    # 7x24 (int >= 0) + ringkasan {totalTitik int, slotTenang &
    # slotAktif {hari label Indonesia, jam 0-23, medianBpm num}
    # atau null}; ambangSkalaBpm wajib persis [40, 75, 110].
    # Payload v9 (sebelum D189-G) tanpa blok ini tetap sah —
    # kewajiban hanya pada v10.
    ppd = payload.get("petaPanasDetakJam")
    if payload.get("schemaVersion") == 10:
        ppd = _req(out, payload, "petaPanasDetakJam", p0, "dict")
    if ppd is not None:
        p = "snapshot.petaPanasDetakJam"
        amb = _req(out, ppd, "ambangSkalaBpm", p, "list")
        if amb is not None and amb != [40, 75, 110]:
            out.append(f"{p}.ambangSkalaBpm: {amb}, seharusnya "
                       "[40, 75, 110] (D189-G)")
        for nama_lensa in ("lensa30Hari", "lensaSeluruhRiwayat"):
            lensa = _req(out, ppd, nama_lensa, p, "dict")
            if lensa is None:
                continue
            lp = f"{p}.{nama_lensa}"
            for kunci_mat, jenis in (("medianBpm", "num"),
                                     ("jumlahSampel", "int")):
                mat = _req(out, lensa, kunci_mat, lp, "list")
                if mat is None:
                    continue
                if len(mat) != 7:
                    out.append(f"{lp}.{kunci_mat}: {len(mat)} "
                               "baris, seharusnya 7 (D189-G)")
                for i, baris_m in enumerate(mat):
                    if not isinstance(baris_m, list) \
                            or len(baris_m) != 24:
                        out.append(f"{lp}.{kunci_mat}[{i}]: wajib "
                                   "list 24 kolom (D189-G)")
                        continue
                    for v in baris_m:
                        if jenis == "num":
                            if v is not None and not _is_num(v):
                                out.append(
                                    f"{lp}.{kunci_mat}[{i}]: "
                                    "isi wajib num|null (D189-G)")
                                break
                        elif not _is_int(v) or v < 0:
                            out.append(
                                f"{lp}.{kunci_mat}[{i}]: isi "
                                "wajib int >= 0 (D189-G)")
                            break
            ring = _req(out, lensa, "ringkasan", lp, "dict")
            if ring is not None:
                rp = f"{lp}.ringkasan"
                _req(out, ring, "totalTitik", rp, "int")
                for kunci_slot in ("slotTenang", "slotAktif"):
                    slot = ring.get(kunci_slot)
                    if kunci_slot not in ring:
                        out.append(f"{rp}.{kunci_slot}: field "
                                   "wajib hilang")
                    elif slot is not None:
                        if not isinstance(slot, dict):
                            out.append(f"{rp}.{kunci_slot}: wajib "
                                       "objek|null (D189-G)")
                            continue
                        sp = f"{rp}.{kunci_slot}"
                        hari_s = _req(out, slot, "hari", sp, "str")
                        if hari_s is not None and hari_s not in (
                                "Senin", "Selasa", "Rabu", "Kamis",
                                "Jumat", "Sabtu", "Minggu"):
                            out.append(f"{sp}.hari: {hari_s!r} "
                                       "bukan label hari Indonesia "
                                       "(D189-G)")
                        jam_s = _req(out, slot, "jam", sp, "int")
                        if jam_s is not None \
                                and not (0 <= jam_s <= 23):
                            out.append(f"{sp}.jam: {jam_s} di luar "
                                       "0-23 (D189-G)")
                        _req(out, slot, "medianBpm", sp, "num")


_BANTUAN_TIDAK_TERIKAT = object()
