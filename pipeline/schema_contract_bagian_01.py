# Bagian 01 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.
#!/usr/bin/env python3
"""Cermin Python kontrak skema snapshot.json (D27, Step 0.6b;
diperluas Step 0.7 untuk schemaVersion 2 / D31, Step 0.8 untuk
schemaVersion 3 / D32+D33, Step 0.9 untuk schemaVersion 4 /
D35+D36+D7, Step 0.9b untuk schemaVersion 5 / D37, Step
v1.0 untuk schemaVersion 6 / D39+D40+D41+D42, dan Hotfix
v1.0.1 + Step 0.10 untuk schemaVersion 7 / D46+D47+D48,
WP-3 untuk schemaVersion 8 / D172-G, dan D184-G Bagian 1
untuk schemaVersion 9 / blok `perangkat`).

Validator Space dan cermin ini adalah SATU kontrak: mengubah salah
satu tanpa yang lain adalah cacat. validate_snapshot() memeriksa
field wajib + tipe untuk blok meta (field skalar tingkat atas),
days (tepat 14), activities, atAGlance (termasuk seriesToday.m int,
stress.breakdown, sleep.stages), layers, config, followup, dan —
pada kontrak penuh schemaVersion >= 1 — blok insights.

Kontrak schemaVersion 2 (Step 0.7, D28/D29/D31) menambah: days
hrOutlier bool; activities & activityDetails membawa kategori,
kategoriLabel, tampilan, hrOutlier, hrOutlierPeak; blok olahragaInfo
{unknownTypes: [{type, count}]}; dan kamus endpoints syncLog —
'syncLogEndpoints' (list[str]) di top-level, setiap entri syncLog
(kedua salinan) memakai 'endpointIdx' (list[int], indeks < panjang
kamus) dan TIDAK lagi membawa 'endpoints' mentah. Aturan syncLog
hanya diterapkan bila salinan syncLog hadir di payload (kandidat
staging & payload build belum memilikinya — syncLog disuntik
sync.py saat promosi).

Aturan tipe checks (pelajaran insiden penolakan simpan sync #31,
Step 0.6a): setiap check pada SEMUA hasil tes pipeline wajib punya
expected/actual bertipe str|int|float — BUKAN bool/None/list/dict.
Aturan ini berlaku pada semua versi kontrak.

Kontrak schemaVersion 3 (Step 0.8, D32/D33) menambah: blok
`baselines` wajib {target str, metrik {hrv, rhr, tidur, stres:
{baseline, sdRobust, rentangNormal [bawah, atas], n, nilai, zScore,
posisi, status, satuan}; respirasi: {status}}, harian {tanggal:
{metrik: {zScore, posisi, status}}}} dari tabel derived_daily; dan
`insights.averagesN` wajib (peta jumlah hari valid per metrik,
D33). Seluruh aturan v2 tetap berlaku pada v3.

Kontrak schemaVersion 4 (Step 0.9, D35/D36/D7) menambah: field
semantik pada baselines.metrik & baselines.harian — labelMakna
(str|null), nadaWarna (str|null), posisiPersen (num|null),
rentangTeks (str|null, hanya metrik), dan selisihTarget pada
metrik tidur ({targetJam, selisihMenit, teks} atau null); metrik
respirasi kini boleh berstatus aktif/kalibrasi dengan bentuk
penuh yang sama seperti metrik lain (status tidak_tersedia tetap
ringkas {status}); dan blok `lifeEvents` wajib {events: [{id,
tanggal, tipe, label, nilaiAngka, catatan, kecualikanBaseline,
sumber}], tanggalDikecualikan: [str]}. Seluruh aturan v3 tetap
berlaku pada v4 selain ketentuan respirasi v3 di atas.

Kontrak schemaVersion 5 (Step 0.9b, D37) menambah dua blok wajib:
`physicalStrainNeuralRecovery` {target, acwr (num|null),
sleepDebtHours, trajectoryPattern, trajectoryPatternLabel,
subDiagnosis (str|null), subDiagnosisLabel (str|null),
aiPrescription, days tepat 7 [{date, x, y, quadrant,
quadrantLabel, valid}], today {date, x, y, quadrant,
quadrantLabel, acwr, sleepDebtHours}, info
{aktivitasTanpaHrDilewati}} dan `ambientStrain` {windowDays,
generatedFor, blocks tepat 4 [{id, label, range}], cells tepat
28 [{weekday, weekdayLabel, block, blockLabel, range, deltaBB
(int|null), drainPerHour (num|null), level, workoutsExcluded,
activities, sampleDays} — field stressAvg DILARANG terbit
(penyesuaian resmi pengguna: seri stres intraday tidak tersedia,
intensitas sel dibaca dari deltaBB + drainPerHour)],
topDrainWindows (maks 3, dengan drainPerHour), highLoadDays,
aiInsight}. Seluruh aturan v4 tetap berlaku pada v5.

Kontrak schemaVersion 6 (Step v1.0, D39/D40/D41/D42) mengubah:
field skala pada baselines.metrik & baselines.harian —
scaleMin/scaleMax (num|null), scaleMinTeks/scaleMaxTeks
(str|null), bandStartPct/bandEndPct/medianPct (num|null) —
wajib hadir (metrik ringkas tidak_tersedia tetap dikecualikan);
blok `ambientStrain` berbentuk BARU {weekStart, target, blocks
tepat 4, cells tepat 28 [{date, weekday, weekdayLabel, block,
blockLabel, range, status (future|excluded|no_wear|sensor_gap|
floor_depleted|high_drain|moderate_drain|recharged|neutral),
deltaBB (int|null), drainPerHour (num|null), activities}],
defaultCell ({weekday, block} atau null), aiInsight} — bentuk
v5 (windowDays/generatedFor/topDrainWindows/highLoadDays/level)
tidak lagi sah pada v6; dan blok `sportsSummary7d` wajib
{target, totalSessions, totalDurationMinutes, totalDistanceKm,
bySport [{sportKey, label, count, totalMinutes, days}],
activities [{id, sportKey, title, dateLabel, timeRange,
durationMinutes, distanceKm (num|null), avgPace (str|null),
avgHr (num|null), maxHr (num|null), hrZonesPct ({z1..z5 int}
atau null)}], aiInsight}. Blok physicalStrainNeuralRecovery
tetap berbentuk v5 (sleepDebtHours kini defisit semalam, D39 —
semantik nilai, bukan bentuk). Seluruh aturan v5 lain tetap
berlaku pada v6.

Kontrak schemaVersion 7 (Hotfix v1.0.1 + Step 0.10,
D46/D47/D48) mengubah: sel `ambientStrain` model hibrida —
deltaBB kini num (interpolasi linear, 1 desimal; sebelumnya int
titik batas) dan field baru deltaHR (int|null, elevasi HR
non-olahraga vs RHR); status enum tetap 9 nilai yang sama; dan
tiga blok wajib BARU: `healthRecords` {records (maks 200)
[{id, tanggal, kategori, parameter, nilaiAngka (num|null),
nilaiTeks (str|null), satuan (str|null), rujukanMin/rujukanMaks
(num|null), flag (normal|tinggi|rendah|perhatian|null), catatan
(str|null), sumber (str|null), createdAt}], ringkasanLuarRujukan
[{parameter, tanggal, nilaiAngka, satuan, flag}]},
`monthlyAggregates` (top-level, Lapis 1) [{month, daysValid,
hrvMedian, hrvRange ([num, num]|null), rhrMedian, rhrRange,
sleepMedian, sleepRange, stressMedian, stressRange,
respirasiTidurMedian, totalJarakLariKm, frekuensiOlahraga,
jumlahEventJurnal}], dan `aiGuardrails` {aturan
{minHariPerbandingan, minHariKorelasi}, tanggalSakitDikecualikan
[str], catatanPerancu [{tanggal, tipe, catatan}],
healthRecordsKosong, jumlahHealthRecords, peringatanAktif
[str]}. Seluruh aturan v6 lain tetap berlaku pada v7.

Perluasan Patch v0.10.1 (D50/D51; schemaVersion TETAP 7):
blok `aiGuardrails` wajib memuat lima sub-blok konfigurasi
persona/mode — `persona` {gaya, prinsip},
`eksplorasiEksternal` {diizinkan, prinsip},
`modeLonggarNonMedis` {minHariKecenderungan, berlakuUntuk
[str]}, `deepPathMedis` {kataKunci [str], aturanKetat [str]},
dan `modeUnhinged` {personaFun, eksplorasiEksternalBebas,
longgarSampelNonMedis, suhuDisarankan, suhuNormal,
batasKeras}.

Perluasan Patch v0.10.2 (D52; schemaVersion TETAP 7):
entri `monthlyAggregates` top-level wajib memuat tanggal
ekstrem {hrv,rhr,sleep,stress,sleepScore}{MinDate,MaxDate}
(str ISO|null) dan sleepScoreRange ([num, num]|null); blok
top-level BARU `dailyHistoryCompact` wajib ada: string
indeks harian pipe-delimited yang baris pertamanya persis
"TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT".

Kontrak schemaVersion 8 (WP-3, D172-G) menambah: mode
daftar-izin ketat (strict allowlist) — kunci tingkat atas di luar
ALLOWED_TOP_LEVEL_KEYS (53 kunci lama + 7 kunci blok plugin masa
depan = 60) DITOLAK — dan skema lengkap untuk 16 blok yang
sebelumnya belum tervalidasi (kesiapan, radarAnomali,
bebanLatihan, briefMalam, garminTimeZone, healthspan,
kecerdasanLari, keyInfo, konteksHidup, measurementSystem,
ownerFullName, pelatihTidur, rencanaAdaptif, seriAktivitasInfo,
stresResiliensi, syncGate), diturunkan dari bentuk nyata
snapshot #69. Aturan v8 hanya berlaku pada payload
schemaVersion 8; versi lama tetap divalidasi aturan versinya.

Kontrak schemaVersion 9 (D184-G Bagian 1) menambah: blok
top-level `perangkat` {nama (str|null), device_id (str|null),
firmware (str|null), status ('terisi' |
'menunggu_sinkron_perangkat')} — wajib hadir pada v9, opsional
pada v8 (transisi); daftar-izin ketat kini 61 kunci (60 lama +
`perangkat`). Seluruh aturan v8 tetap berlaku pada v9.

Kontrak schemaVersion 10 (D189-G Bagian 3a) menambah: blok
top-level `petaPanasDetakJam` dari modul resmi
peta_panas_detak.py {lensa30Hari, lensaSeluruhRiwayat,
ambangSkalaBpm [40, 75, 110]}; tiap lensa membawa matriks
medianBpm 7x24 (num|null) + jumlahSampel 7x24 (int) +
ringkasan {totalTitik, slotTenang, slotAktif} — wajib hadir
pada v10, opsional pada v9 (transisi); daftar-izin ketat kini
62 kunci (61 lama + `petaPanasDetakJam`). Seluruh aturan v9
tetap berlaku pada v10.

Mode:
- "full"   : kontrak WP-3 penuh; schemaVersion wajib == 10.
- "legacy" : kontrak 0.6a (tanpa schemaVersion, insights, breakdown,
             stages, dan field m pada seriesToday).
- "auto"   : mengikuti schemaVersion payload itu sendiri — 8 ->
             aturan v8, 7 -> aturan v7, 6 -> aturan v6, 5 ->
             aturan v5, 4 -> aturan v4, 3 -> aturan v3, 2 ->
             aturan v2, 1 -> aturan v1 (0.6b), tanpa field ->
             legacy (untuk snapshot.json lama di disk selama
             transisi, D31).

Fungsi ini murni: mengembalikan daftar pelanggaran (string); daftar
kosong = kontrak terpenuhi. Tidak membaca berkas apa pun.
"""


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_str(v):
    return isinstance(v, str)


def _req(out, obj, key, path, kind, allow_none=False):
    """Periksa satu field wajib. kind: str|int|num|bool|list|dict."""
    if not isinstance(obj, dict) or key not in obj:
        out.append(f"{path}.{key}: field wajib hilang")
        return None
    v = obj[key]
    if v is None and allow_none:
        return None
    ok = {"str": _is_str, "int": _is_int, "num": _is_num,
          "bool": lambda x: isinstance(x, bool),
          "list": lambda x: isinstance(x, list),
          "dict": lambda x: isinstance(x, dict)}[kind](v)
    if not ok:
        out.append(f"{path}.{key}: tipe {type(v).__name__}, "
                   f"seharusnya {kind}")
        return None
    return v


def _check_type_violations(out, results, where):
    """Aturan tipe checks insiden sync #31 untuk satu daftar hasil."""
    for r in results or []:
        if not isinstance(r, dict):
            out.append(f"{where}: hasil tes bukan objek")
            continue
        for c in r.get("checks") or []:
            if not isinstance(c, dict):
                out.append(f"{where}.{r.get('id')}: check bukan objek")
                continue
            for field in ("expected", "actual"):
                v = c.get(field)
                if isinstance(v, bool) or v is None \
                        or isinstance(v, (list, dict)) \
                        or not isinstance(v, (str, int, float)):
                    out.append(
                        f"{where}.{r.get('id')}: check "
                        f"'{c.get('label')}' field {field} bertipe "
                        f"{type(v).__name__} (wajib str|int|float)")


def _validasi_pola_wawasan(out, payload):
    """D138-G: blok polaWawasan — validasi ADITIF-OPSIONAL (hanya
    bila blok ada; snapshot lama tanpa blok tetap sah;
    schemaVersion tetap 7). Bila ada: hitungan konsisten
    (terbit + ditahan = diuji; panjang daftar pola = jumlahTerbit),
    kata wajib persis, SETIAP pola terbit memenuhi ambang bukti
    (|kekuatan| >= 0,30, pasangan >= 20) DAN gerbang statistik
    (selang kepercayaan 95% tidak menyentuh 0, pFdr < 0,05)
    serta membawa kutipan kata wajib + kalimat eksplisit, dan
    daftar id per kategori penegakan konsisten dengan jumlahnya.
    Pola di bawah ambang/gerbang yang lolos ke blok = pelanggaran
    kontrak. Dipanggil validate_snapshot; dapat juga dipanggil
    langsung oleh tes (T114c)."""
    if "polaWawasan" not in payload:
        return
    pw = _req(out, payload, "polaWawasan", "snapshot", "dict")
    if pw is None:
        return
    p = "snapshot.polaWawasan"
    versi = _req(out, pw, "versi", p, "int")
    if versi is not None and versi != 1:
        out.append(f"{p}.versi: {versi}, seharusnya 1 (D138-G)")
    _req(out, pw, "aturanPakai", p, "str")
    kw = _req(out, pw, "kataWajib", p, "str")
    if kw is not None and kw != "pola yang berulang di datamu":
        out.append(
            f"{p}.kataWajib: {kw!r}, seharusnya persis "
            "'pola yang berulang di datamu' (D138-G)")
    n_uji = pw.get("jumlahDiuji")
    n_terbit = pw.get("jumlahTerbit")
    n_tahan = pw.get("jumlahDitahan")
    pola = _req(out, pw, "pola", p, "list")
    if isinstance(n_uji, int) and isinstance(n_terbit, int) \
            and isinstance(n_tahan, int) \
            and n_terbit + n_tahan != n_uji:
        out.append(
            f"{p}: jumlahTerbit + jumlahDitahan "
            f"({n_terbit}+{n_tahan}) != jumlahDiuji "
            f"({n_uji}) (D138-G)")
    pg = _req(out, pw, "penegakanGerbang", p, "dict")
    if pg is not None:
        mode = pg.get("mode")
        if mode != "penegakan-keras":
            out.append(
                f"{p}.penegakanGerbang.mode: {mode!r}, "
                "seharusnya 'penegakan-keras' (D138-G)")
        for kunci_jumlah, kunci_id in (
                ("jumlahDitahanGerbang", "idDitahanGerbang"),
                ("jumlahDitahanAmbangLama", "idDitahanAmbangLama"),
                ("jumlahBelumDiperiksa", "idBelumDiperiksa")):
            jml = pg.get(kunci_jumlah)
            ids = pg.get(kunci_id)
            if isinstance(jml, int) and isinstance(ids, list) \
                    and jml != len(ids):
                out.append(
                    f"{p}.penegakanGerbang.{kunci_jumlah}: {jml} "
                    f"!= panjang {kunci_id} ({len(ids)}) (D138-G)")
        if isinstance(pg.get("idDitahanGerbang"), list) \
                and isinstance(pg.get("idDitahanAmbangLama"), list):
            tumpang = set(pg["idDitahanGerbang"]) & set(
                pg["idDitahanAmbangLama"])
            if tumpang:
                out.append(
                    f"{p}.penegakanGerbang: id {sorted(tumpang)} "
                    "masuk dua kategori penegakan sekaligus "
                    "(D138-G)")
    svb = pw.get("selisihVonisBerkas")
    if svb is not None:
        if not isinstance(svb, list):
            out.append(f"{p}.selisihVonisBerkas: wajib list "
                       "(D138-G)")
        else:
            for i, s in enumerate(svb):
                sp = f"{p}.selisihVonisBerkas[{i}]"
                if not isinstance(s, dict):
                    out.append(f"{sp}: wajib dict")
                    continue
                for k in ("id", "vonisBerkas", "vonisHitungUlang",
                          "catatan"):
                    if k not in s:
                        out.append(f"{sp}.{k}: hilang (D138-G)")
    # WP-6 (D175-G): sub-struktur lensa pola — ADITIF-OPSIONAL:
    # hanya divalidasi bila ada dan tidak None. Bila ada: dict
    # dengan aktif90Hari + sepanjangWaktu (keduanya dict ber-field
    # rentang + hitungan) dan pembagiFdrTerkunci persis 30.
    lensa = pw.get("lensa")
    if lensa is not None:
        if not isinstance(lensa, dict):
            out.append(f"{p}.lensa: wajib dict (WP-6/D175-G)")
        else:
            for kunci_lensa in ("aktif90Hari", "sepanjangWaktu"):
                sub = lensa.get(kunci_lensa)
                if not isinstance(sub, dict):
                    out.append(
                        f"{p}.lensa.{kunci_lensa}: wajib dict"
                        " (WP-6/D175-G)")
                else:
                    for fk in ("dari", "sampai"):
                        if fk not in sub:
                            out.append(
                                f"{p}.lensa.{kunci_lensa}.{fk}:"
                                " hilang (WP-6/D175-G)")
            if lensa.get("pembagiFdrTerkunci") != 30:
                out.append(
                    f"{p}.lensa.pembagiFdrTerkunci:"
                    f" {lensa.get('pembagiFdrTerkunci')!r},"
                    " seharusnya 30 terkunci (WP-4/WP-6)")
    if pola is not None:
        if isinstance(n_terbit, int) and len(pola) != n_terbit:
            out.append(
                f"{p}.pola: {len(pola)} entri != "
                f"jumlahTerbit {n_terbit} (D138-G)")
        for i, pol in enumerate(pola):
            ip = f"{p}.pola[{i}]"
            if not isinstance(pol, dict):
                out.append(f"{ip}: wajib dict")
                continue
            # Id pola dicantumkan di pesan agar pelanggaran
            # langsung tertelusur ke polanya (T114c).
            pid_txt = (f" (id {pol.get('id')})"
                       if pol.get("id") else "")
            for k in ("id", "label", "kalimat", "kalimatEksplisit",
                      "kutipan", "kekuatan", "sk95", "pFdr",
                      "jumlahPasangan", "asal"):
                if k not in pol:
                    out.append(f"{ip}.{k}: hilang (D138-G)")
            kut = pol.get("kutipan")
            if isinstance(kut, str) and \
                    "pola yang berulang di datamu" not in kut:
                out.append(
                    f"{ip}.kutipan: wajib memuat kata wajib "
                    "'pola yang berulang di datamu' (D138-G)"
                    f"{pid_txt}")
            if pol.get("kalimatEksplisit") is not True:
                out.append(
                    f"{ip}.kalimatEksplisit: wajib True — pola "
                    "terbit harus membawa kalimat bahasa awam "
                    f"eksplisit (D138-G){pid_txt}")
            kek = pol.get("kekuatan")
            if isinstance(kek, (int, float)) and abs(kek) < 0.30:
                out.append(
                    f"{ip}.kekuatan: {kek} di bawah ambang 0,30 "
                    f"tetapi terbit (D138-G){pid_txt}")
            n_pas = pol.get("jumlahPasangan")
            if isinstance(n_pas, int) and n_pas < 20:
                out.append(
                    f"{ip}.jumlahPasangan: {n_pas} di bawah "
                    f"ambang 20 tetapi terbit (D138-G){pid_txt}")
            sk = pol.get("sk95")
            if isinstance(sk, list) and len(sk) == 2 \
                    and all(isinstance(x, (int, float))
                            for x in sk):
                if sk[0] <= 0 <= sk[1]:
                    out.append(
                        f"{ip}.sk95: {sk} menyentuh 0 — pola "
                        "terbit wajib lolos gerbang statistik "
                        f"(D138-G){pid_txt}")
            pf = pol.get("pFdr")
            if isinstance(pf, (int, float)) and pf >= 0.05:
                out.append(
                    f"{ip}.pFdr: {pf} >= 0,05 — pola terbit "
                    f"wajib lolos FDR (D138-G){pid_txt}")


def _validasi_pita_hrv(out, payload):
    """D141-G: blok pitaHrv (SI-13) — validasi ADITIF-OPSIONAL
    (hanya bila blok ada; snapshot lama tanpa blok tetap sah;
    schemaVersion tetap 7). Bila ada: versi 1; statusData salah
    satu dari "cukup"/"belum cukup"; hitungan jendela konsisten
    (malamValid tidak melebihi hari jendela); bila "cukup":
    angka wajib hadir, pita terurut (bawah <= atas pada ln dan
    ms), posisi salah satu dari tiga label resmi, dan malamValid
    memenuhi minimum yang dinyatakan blok itu sendiri; bila
    "belum cukup": semua angka wajib None dan alasan terisi —
    blok tidak boleh mengaku cukup tanpa angka, dan tidak boleh
    menyembunyikan angka di balik status belum cukup."""
    if "pitaHrv" not in payload:
        return
    ph = _req(out, payload, "pitaHrv", "snapshot", "dict")
    if ph is None:
        return
    p = "snapshot.pitaHrv"
    versi = _req(out, ph, "versi", p, "int")
    if versi is not None and versi != 1:
        out.append(f"{p}.versi: {versi}, seharusnya 1 (D141-G)")
    status = _req(out, ph, "statusData", p, "str")
    if status is not None and status not in ("cukup",
                                              "belum cukup"):
        out.append(
            f"{p}.statusData: {status!r}, seharusnya 'cukup' "
            "atau 'belum cukup' (D141-G)")
    for nama, sub in (("jendelaGulir", ph.get("jendelaGulir")),
                      ("baseline", ph.get("baseline"))):
        if isinstance(sub, dict):
            hari = sub.get("hari")
            valid = sub.get("malamValid")
            if isinstance(hari, int) and isinstance(valid, int) \
                    and valid > hari:
                out.append(
                    f"{p}.{nama}.malamValid: {valid} melebihi "
                    f"hari jendela {hari} (D141-G)")
    angka = ("lnRmssd7Hari", "rmssdGulirMs", "cv7HariPersen",
             "baselineLn", "sdBaselineLn", "swcLn",
             "pitaBawahLn", "pitaAtasLn", "pitaBawahMs",
             "pitaAtasMs")
    if status == "cukup":
        for k in angka:
            _req(out, ph, k, p, "num")
        _req(out, ph, "label", p, "str")
        bl, al = ph.get("pitaBawahLn"), ph.get("pitaAtasLn")
        if isinstance(bl, (int, float)) \
                and isinstance(al, (int, float)) and bl > al:
            out.append(
                f"{p}: pitaBawahLn {bl} > pitaAtasLn {al} "
                "(D141-G)")
        bm, am = ph.get("pitaBawahMs"), ph.get("pitaAtasMs")
        if isinstance(bm, (int, float)) \
                and isinstance(am, (int, float)) and bm > am:
            out.append(
                f"{p}: pitaBawahMs {bm} > pitaAtasMs {am} "
                "(D141-G)")
        posisi = _req(out, ph, "posisi", p, "str")
        if posisi is not None and posisi not in (
                "di bawah pita normalmu", "dalam pita normalmu",
                "di atas pita normalmu"):
            out.append(
                f"{p}.posisi: {posisi!r} bukan label resmi "
                "(D141-G)")
        for nama, sub in (("jendelaGulir",
                           ph.get("jendelaGulir")),
                          ("baseline", ph.get("baseline"))):
            if isinstance(sub, dict):
                valid = sub.get("malamValid")
                minim = sub.get("malamMinimum")
                if isinstance(valid, int) \
                        and isinstance(minim, int) \
                        and valid < minim:
                    out.append(
                        f"{p}.{nama}: status 'cukup' tetapi "
                        f"malamValid {valid} < malamMinimum "
                        f"{minim} (D141-G)")
    elif status == "belum cukup":
        for k in angka + ("posisi", "label"):
            if ph.get(k) is not None:
                out.append(
                    f"{p}.{k}: wajib None pada status 'belum "
                    f"cukup' (D141-G)")
        if not ph.get("alasan"):
            out.append(
                f"{p}.alasan: wajib terisi pada status 'belum "
                "cukup' (D141-G)")


def _validasi_hr_malam(out, payload):
    """D142-G: blok hrMalam (SI-26) — validasi ADITIF-OPSIONAL
    (hanya bila blok ada; schemaVersion tetap 7). Bila ada:
    versi 1; statusData "cukup"/"belum cukup"; gerbang terisi;
    malamTarget yang lolos gerbang wajib membawa median +
    minimum bergulir + bukti cakupan (nTitik >= minimum blok,
    cakupan >= minimum blok); status "cukup" wajib membawa
    baseline + posisi resmi; status "belum cukup" wajib alasan
    dan posisi/label/selisih None."""
    if "hrMalam" not in payload:
        return
    hm = _req(out, payload, "hrMalam", "snapshot", "dict")
    if hm is None:
        return
    p = "snapshot.hrMalam"
    versi = _req(out, hm, "versi", p, "int")
    if versi is not None and versi != 1:
        out.append(f"{p}.versi: {versi}, seharusnya 1 (D142-G)")
    status = _req(out, hm, "statusData", p, "str")
    if status is not None and status not in ("cukup",
                                              "belum cukup"):
        out.append(
            f"{p}.statusData: {status!r}, seharusnya 'cukup' "
            "atau 'belum cukup' (D142-G)")
    gerbang = hm.get("gerbang")
    malam = hm.get("malamTarget")
    if isinstance(malam, dict) and malam.get("medianBpm") is not None:
        _req(out, malam, "minimumBergulirBpm", f"{p}.malamTarget",
             "num")
        n = malam.get("nTitik")
        cak = malam.get("cakupanPersen")
        if isinstance(gerbang, dict):
            if isinstance(n, int) and isinstance(
                    gerbang.get("minTitik"), int) \
                    and n < gerbang["minTitik"]:
                out.append(
                    f"{p}.malamTarget.nTitik: {n} di bawah "
                    f"gerbang minTitik {gerbang['minTitik']} "
                    "(D142-G)")
            if isinstance(cak, (int, float)) and isinstance(
                    gerbang.get("minCakupanPersen"), (int, float)) \
                    and cak < gerbang["minCakupanPersen"]:
                out.append(
                    f"{p}.malamTarget.cakupanPersen: {cak} di "
                    f"bawah gerbang {gerbang['minCakupanPersen']} "
                    "(D142-G)")
    if status == "cukup":
        base = hm.get("baseline") or {}
        if not isinstance(base.get("medianBpm"), (int, float)):
            out.append(
                f"{p}.baseline.medianBpm: wajib angka pada "
                "status 'cukup' (D142-G)")
        if isinstance(base.get("malamValid"), int) \
                and isinstance(base.get("malamMinimum"), int) \
                and base["malamValid"] < base["malamMinimum"]:
            out.append(
                f"{p}.baseline: status 'cukup' tetapi malamValid "
                f"{base['malamValid']} < malamMinimum "
                f"{base['malamMinimum']} (D142-G)")
        posisi = _req(out, hm, "posisi", p, "str")
        if posisi is not None and posisi not in (
                "di atas kebiasaanmu", "dalam kebiasaanmu",
                "di bawah kebiasaanmu"):
            out.append(
                f"{p}.posisi: {posisi!r} bukan label resmi "
                "(D142-G)")
        _req(out, hm, "label", p, "str")
        _req(out, hm, "selisihMedianBpm", p, "num")
    elif status == "belum cukup":
        for k in ("posisi", "label", "selisihMedianBpm"):
            if hm.get(k) is not None:
                out.append(
                    f"{p}.{k}: wajib None pada status 'belum "
                    "cukup' (D142-G)")
        if not hm.get("alasan"):
            out.append(
                f"{p}.alasan: wajib terisi pada status 'belum "
                "cukup' (D142-G)")
