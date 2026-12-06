# Bagian 04 dari modul tests_pipeline - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_pipeline.py ke dalam ruang nama modul
# tests_pipeline, persis seperti sebelum penguraian. Jangan diimpor langsung.


# ---------- Fixture sintetis (V01–V06, AD02–AD05) ----------















def test_v05(conn):
    t = time.time()
    checks = []
    for d, exp_m, exp_s in (("2026-11-27", "LENGKAP", "STANDAR"),
                            ("2026-11-22", "LENGKAP", "PARSIAL")):
        row = conn.execute(
            "SELECT status_malam, status_siang, jam_pakai_bangun,"
            " cakupan_bangun, tidur_tersedia, hrv_tersedia, bb_tersedia,"
            " resp_tersedia FROM completeness WHERE date = ?", (d,)).fetchone()
        if row is None:
            checks.append(_check(f"{d} ada", True, False))
            continue
        checks.append(_check(f"{d} MALAM", exp_m, row[0]))
        checks.append(_check(f"{d} SIANG", exp_s, row[1]))
        detail = (f"pakai {row[2]} j, cakupan {row[3]}, "
                  f"avail T/H/B/R {row[4]}/{row[5]}/{row[6]}/{row[7]}")
        checks.append(_check(f"{d} angka mentah", detail, detail))
    return _result("V05", "Hari nyata: 27 Nov (Jumat) LENGKAP+STANDAR; 22 Nov (Minggu) LENGKAP+PARSIAL",
                   "Kelengkapan", checks, t)




def test_ad01(conn):
    t = time.time()
    import completeness
    completeness.ensure_tables(conn)
    n = conn.execute("SELECT COUNT(*) FROM completeness").fetchone()[0]
    n_ok = conn.execute(
        "SELECT COUNT(*) FROM completeness WHERE rule_version IS NOT NULL"
        " AND thresholds_json IS NOT NULL").fetchone()[0]
    checks = [
        # Syarat data minimal (D18): 0 = 0 pada tabel kosong dulu lolos
        # vakum; kini himpunan kosong = FAIL.
        {"label": "Baris status kelengkapan", "expected": ">= 1",
         "actual": str(n), "ok": n >= 1},
        _check("Baris ber-rule_version + ambang tercatat", n, n_ok),
    ]
    return _result("AD01", "Setiap status menyimpan rule_version dan nilai ambang yang dipakai",
                   "Kelengkapan", checks, t)












def test_ad04(_conn):
    t = time.time()
    import completeness
    from datetime import date, timedelta
    conn = _fixture_conn()
    # Di bawah aturan relatif (D14): 20 hari dasar selisih +2,0 j membentuk
    # offset; 5 hari terakhir menyimpang 45 mnt dari offset — lolos pada
    # toleransi berjalan 60, berpenanda pada toleransi kandidat 30,
    # sehingga pengaman 2 (konsistensi proksi) memburuk.
    base = date(2026, 11, 1)
    for k in range(20):
        d = (base + timedelta(days=k)).isoformat()
        _fixture_day(conn, d, sleep_h=7, awake_h=10, proksi1_h=12)
    for k in range(20, 25):
        d = (base + timedelta(days=k)).isoformat()
        _fixture_day(conn, d, sleep_h=7, awake_h=10, proksi1_h=12.75)
    completeness.recompute(conn, fetch=False, today_str="2026-11-28")
    cand = dict(completeness.THRESHOLD_DEFAULTS)
    cand["toleransi_proksi_menit"] = 30.0
    conn.execute(
        "INSERT INTO calibration (dibuat_at, jenis, thresholds_lama,"
        " thresholds_kandidat, status, shadow_mulai, shadow_selesai)"
        " VALUES ('2026-11-13', 'otomatis', ?, ?, 'shadow', '2026-11-13',"
        " '2026-11-27')",
        (json.dumps(completeness.THRESHOLD_DEFAULTS), json.dumps(cand)))
    conn.commit()
    cfg, log = _tmp_config(dict(completeness.THRESHOLD_DEFAULTS))
    completeness.advance_calibration(conn, "2026-11-28", cfg, log)
    st = conn.execute("SELECT status, alasan FROM calibration"
                      " WHERE jenis = 'otomatis' AND id = (SELECT MAX(id)"
                      " FROM calibration)").fetchone()
    ver = completeness.load_rule_version(conn)
    checks = [
        _check("Kandidat dibatalkan otomatis", "dibatalkan", st[0]),
        _check("Alasan: pengaman gagal", "pengaman shadow gagal", st[1]),
        _check("Versi aturan tetap", "v2.3", ver),
    ]
    conn.close()
    return _result("AD04", "Simulasi: pengaman gagal selama shadow -> kandidat dibatalkan, versi lama berlaku",
                   "Kelengkapan", checks, t)








def completeness_digest(conn, days=14):
    try:
        import completeness
        return completeness.digest(conn, days)
    except Exception:
        return {}


def completeness_summary(conn):
    try:
        import completeness
        return completeness.summary_payload(
            conn, today_str=_asof_date().isoformat())
    except Exception:
        return None


# Registry eksplisit (Step 0.5b): (id, fungsi, koneksi, kategori bila
# fungsi crash). Urutan = urutan tampil bersejarah di Diagnostik.
# ---------- Step 0.6a: config tunggal berversi + label (D5 v2/D26) ----------



def test_t11(conn):
    """T11 — pengaman config berversi (D26a) pada salinan sementara:
    update menaikkan versi + config_history mencatat source; versi basi
    ditolak; satu kunci berubah tanpa menimpa kunci lain (standar 7,0);
    nilai di luar batas ditolak; reset tanpa --force mempertahankan
    ambang kalibrasi."""
    t = time.time()
    import copy as _copy
    import tempfile
    import config_store
    checks = []
    with tempfile.TemporaryDirectory() as td:
        cpath = Path(td) / "config.json"
        fixture = _copy.deepcopy(config_store.FACTORY_DEFAULTS)
        fixture["kelengkapan"]["siang_standar_jam"] = 7.0
        cpath.write_text(json.dumps(fixture, indent=2), encoding="utf-8")
        new = config_store.update_config(
            {"pribadi.kebutuhanTidurJam": 7.5}, expected_version=1,
            source="pengaturan", reason="uji T11", path=cpath)
        checks.append({
            "label": "update menaikkan config_version 1 -> 2",
            "expected": 2, "actual": new["meta"]["config_version"],
            "ok": new["meta"]["config_version"] == 2})
        checks.append({
            "label": "kunci lain utuh: standar tetap 7,0",
            "expected": 7.0,
            "actual": new["kelengkapan"]["siang_standar_jam"],
            "ok": new["kelengkapan"]["siang_standar_jam"] == 7.0})
        hconn = sqlite3.connect(Path(td) / "history.db")
        try:
            hrow = hconn.execute(
                "SELECT version, source FROM config_history"
                " ORDER BY id DESC LIMIT 1").fetchone()
        finally:
            hconn.close()
        checks.append({
            "label": "config_history mencatat versi + source",
            "expected": "(2, 'pengaturan')", "actual": str(hrow),
            "ok": hrow == (2, "pengaturan")})
        try:
            config_store.update_config(
                {"pribadi.kebutuhanTidurJam": 9}, expected_version=1,
                source="pengaturan", reason="uji T11 basi", path=cpath)
            stale_ok, stale_msg = False, "tidak ditolak"
        except config_store.ConfigVersionError as e:
            stale_ok, stale_msg = True, str(e)[:60]
        checks.append({
            "label": "expected_version basi ditolak",
            "expected": "ConfigVersionError", "actual": stale_msg,
            "ok": stale_ok})
        try:
            config_store.update_config(
                {"kelengkapan.siang_penuh_cakupan": 0.5},
                expected_version=2, source="pengaturan",
                reason="uji T11 batas", path=cpath)
            bound_ok = False
        except config_store.ConfigValidationError:
            bound_ok = True
        checks.append({
            "label": "cakupan 0,5 (di luar 0,80–0,95) ditolak",
            "expected": "ConfigValidationError",
            "actual": "ditolak" if bound_ok else "lolos",
            "ok": bound_ok})
        rst = config_store.reset_defaults(
            expected_version=2, source="rollback", reason="uji T11",
            path=cpath)
        checks.append({
            "label": "reset tanpa --force: standar tetap 7,0",
            "expected": 7.0,
            "actual": rst["kelengkapan"]["siang_standar_jam"],
            "ok": rst["kelengkapan"]["siang_standar_jam"] == 7.0})
        checks.append({
            "label": "reset memulihkan kunci non-kalibrasi ke bawaan",
            "expected": 8, "actual": rst["pribadi"]["kebutuhanTidurJam"],
            "ok": rst["pribadi"]["kebutuhanTidurJam"] == 8})
    return _result("T11", "Pengaman config berversi (gerbang versi + "
                   "riwayat + reset aman)", "Konfigurasi", checks, t)


def test_t03(conn):
    """T03 (pipeline) — tidak ada ambang/label stres hardcoded di berkas
    pipeline: label kategori Indonesia lama dan literal batas 25/50/75
    hanya sah di config_store.py (defaults pabrik) dan di tes ini.
    Temuan dicantumkan apa adanya pada rincian tes.
    Pengecualian D185-G (keputusan user, preseden D145-G/D182-G):
    kata Sedang sebagai kekuatan korelasi pada kolom Arti Hubungan
    (frasa runtime Sedang searah / Sedang berlawanan arah, mandat
    D184-G Bagian 3c) BUKAN label stres. Di sumber ia ditulis
    sebagai kata tunggal di dalam ternari kekuatan Kuat / Sedang /
    Lemah pada arti_hubungan() dan cermin tes R23-nya — arah
    dirangkai saat runtime — sehingga satu temuan kata itu
    dikecualikan HANYA bila kedua kata lain ternari tersebut
    muncul sebagai string berpetik pada baris itu atau satu
    baris di sekitarnya. Hardcode label stres tunggal tanpa
    ternari di sekitarnya tetap tertangkap (dibuktikan mutasi).
    Pengecualian D190-G (keputusan user, preseden yang sama):
    potongan tuple rentang pada baris fikstur H71 (tes hermetik
    modul peta panas detak) di tests_hermetik_bagian_09.py —
    pasangan menit/detak untuk satu sel matriks, BUKAN rentang
    stres — dikecualikan HANYA bila seluruh konteks baris itu
    persis fikstur tersebut: berkas itu, nilai awal 0 dan akhir
    50 pada pasangan pertama, disertai dua pasangan lanjutannya
    dan variabel putaran menit/detaknya. Tuple yang sama di
    berkas lain, atau tanpa konteks lengkap itu, tetap
    tertangkap (dibuktikan mutasi dua arah D190-G)."""
    t = time.time()
    import re as _re
    home = Path(__file__).resolve().parent
    excluded = {"config_store.py", "tests_pipeline.py"}
    label_pat = _re.compile(
        r"""["'](Rendah|Seimbang|Sedang|Tinggi|Terjaga|Istirahat)\b""")
    range_pat = _re.compile(r"\(\s*(0|26|51|76)\s*,\s*(25|50|75|100)\s*\)")
    bound_pat = _re.compile(r"(<=|>=|<|>)\s*(25|26|50|51|75|76)\b")
    # Kata korelasi ditulis terurai agar berkas penjaga ini tidak
    # memicu polanya sendiri (string berpetik yang memuat kata itu
    # akan terbaca sebagai temuan oleh pemindaian di bawah).
    _kata_korelasi = "Sed" "ang"
    findings = []
    for py in sorted(home.glob("*.py")):
        if py.name in excluded:
            continue
        # Berkas bagian hasil penguraian R-DEV-02 mengikuti status
        # berkas asalnya (facade) pada daftar kecuali ini.
        if "_bagian_" in py.name and (
                py.name.split("_bagian_")[0] + ".py") in excluded:
            continue
        baris = py.read_text(encoding="utf-8",
                             errors="replace").splitlines()
        for i, line in enumerate(baris, 1):
            jendela = "\n".join(baris[max(0, i - 2):i + 1])
            ternari_korelasi = (
                ('"Kuat"' in jendela or "'Kuat'" in jendela)
                and ('"Lemah"' in jendela or "'Lemah'" in jendela))
            for m in label_pat.finditer(line):
                if (m.group(1) == _kata_korelasi
                        and ternari_korelasi):
                    continue
                findings.append(f"{py.name}:{i} label hardcoded: "
                                f"{line.strip()[:80]}")
            m_range = range_pat.search(line)
            if m_range:
                # Konteks fikstur H71 ditulis tanpa literal tuple
                # awalnya agar berkas penjaga tidak memicu pola
                # rentangnya sendiri di pemindaian lain.
                konteks_h71 = (
                    py.name == "tests_hermetik_bagian_09.py"
                    and m_range.group(1) == "0"
                    and m_range.group(2) == "50"
                    and "(2, 60)" in line and "(4, 70)" in line
                    and "for mnt, bpm in" in line)
                if not konteks_h71:
                    findings.append(
                        f"{py.name}:{i} tuple rentang stres: "
                        f"{line.strip()[:80]}")
            low = line.lower()
            if ("stres" in low or "stress" in low) \
                    and bound_pat.search(line):
                findings.append(f"{py.name}:{i} perbandingan batas stres: "
                                f"{line.strip()[:80]}")
    checks = [{
        "label": "berkas pipeline bebas label/ambang stres hardcoded",
        "expected": "0 temuan",
        "actual": f"{len(findings)} temuan"
                  + (": " + "; ".join(findings[:5]) if findings else ""),
        "ok": not findings}]
    return _result("T03", "Tidak ada label/ambang stres hardcoded di "
                   "pipeline", "Konfigurasi", checks, t)


# ---------- Step 0.6b: T05 (insights), T06 (footer), SC01 (skema) ---

def _insights_diff(exp, act):
    """Selisih dua blok insights pada field terhitung (averages,
    counts, stress, extremes, periode). Kosong = sama persis. Dipakai
    T05 untuk data nyata, fixture, dan bukti-FAIL (masukan yang
    dirusak WAJIB menghasilkan selisih)."""
    diffs = []
    if not isinstance(act, dict):
        return ["blok insights bukan objek / hilang"]
    for k in ("periodStart", "periodEnd", "days", "hariDikecualikan"):
        if exp.get(k) != act.get(k):
            diffs.append(f"{k}: harapan {exp.get(k)}, "
                         f"aktual {act.get(k)}")
    for grup in ("averages", "medians", "counts", "averagesN"):
        for k, v in (exp.get(grup) or {}).items():
            a = (act.get(grup) or {}).get(k)
            if a != v:
                diffs.append(f"{grup}.{k}: harapan {v}, aktual {a}")
    es, acs = exp.get("stress") or {}, act.get("stress") or {}
    for k in ("avg", "label"):
        if es.get(k) != acs.get(k):
            diffs.append(f"stress.{k}: harapan {es.get(k)}, "
                         f"aktual {acs.get(k)}")
    if es.get("zoneDays") != acs.get("zoneDays"):
        diffs.append(f"stress.zoneDays: harapan {es.get('zoneDays')}, "
                     f"aktual {acs.get('zoneDays')}")
    for k, v in (exp.get("extremes") or {}).items():
        a = (act.get("extremes") or {}).get(k)
        if a != v:
            diffs.append(f"extremes.{k}: harapan {v}, aktual {a}")
    return diffs


def _expected_insights(rows, cfg, berjalan=None):
    """Hitung-ulang insights SECARA INDEPENDEN di dalam tes (aritmetika
    sendiri dari baris harian camelCase; TIDAK memanggil
    build_insights) memakai aturan D33 (Step 0.8): SETIAP rata-rata
    memakai penyebut = jumlah hari dengan nilai hadir (null
    dikeluarkan, tidak dihitung 0 — aturan lama khusus steps dari
    Step 0.6b ditutup oleh D33); averagesN = penyebut per metrik;
    steps bulat, rata-rata lain 1 desimal, jam ekstrem 2 desimal;
    malam pendek < 6 jam; label & zona dari rentang config (dihitung
    di sini, mengikuti konvensi klasifikasi D136-G: batas bawah
    terbesar yang <= nilai).
    SI-17/SI-20 (D140-G): tanggal di himpunan `berjalan` (hari
    berjalan dari tabel completeness) dikeluarkan dari semua
    agregat — periode tetap jendela penuh; `medians` = nilai tengah
    per metrik atas himpunan yang sama (steps bulat, lain 1
    desimal)."""
    import statistics as _st
    semua = sorted(rows, key=lambda d: d["date"])
    kec = set(berjalan or ())
    days = [d for d in semua if d["date"] not in kec]
    n = len(semua)

    def present(key):
        return [d[key] for d in days if d.get(key) is not None]

    def avg1(vals):
        return round(sum(vals) / len(vals), 1) if vals else None

    steps_vals = present("steps")
    steps_total = sum(steps_vals)
    sleep_vals = [d["sleepSeconds"] / 3600 for d in days
                  if d.get("sleepSeconds") is not None]
    averagesN = {
        "steps": len(steps_vals),
        "sleepHours": len(sleep_vals),
        "sleepScore": len(present("sleepScore")),
        "hrvMs": len(present("hrvLastNightAvg")),
        "restingHr": len(present("restingHeartRate")),
        "stressAvg": len(present("stressAvg")),
        "bodyBatteryMax": len(present("bodyBatteryMax")),
    }
    averages = {
        "steps": int(round(steps_total / len(steps_vals)))
                 if steps_vals else None,
        "sleepHours": avg1(sleep_vals),
        "sleepScore": avg1(present("sleepScore")),
        "hrvMs": avg1(present("hrvLastNightAvg")),
        "restingHr": avg1(present("restingHeartRate")),
        "stressAvg": avg1(present("stressAvg")),
        "bodyBatteryMax": avg1(present("bodyBatteryMax")),
    }
    ranges = (cfg or {}).get("label", {}).get("stres", [])

    def _label_konvensi(v):
        # Hitung-ulang independen atas konvensi klasifikasi D136-G
        # (persetujuan user 2026-12-03, sisa E-16): pita dengan batas
        # bawah terbesar yang <= nilai. Diimplementasikan di sini
        # dengan aritmetika sendiri — TIDAK memanggil
        # config_store.stress_category — agar pembanding tetap
        # independen; yang diselaraskan adalah ATURAN yang disetujui
        # user, bukan kodenya.
        k = [r for r in ranges if r["min"] <= v]
        return max(k, key=lambda r: r["min"])["label"] if k else None

    label_avg = (_label_konvensi(averages["stressAvg"])
                 if averages["stressAvg"] is not None else None)
    zone_days = [{"label": r["label"],
                  "count": sum(1 for d in days
                               if d.get("stressAvg") is not None
                               and _label_konvensi(d["stressAvg"])
                               == r["label"])}
                 for r in ranges]

    def ext(key, best):
        cand = [d for d in days if d.get(key) is not None]
        if not cand:
            return None
        d = (max if best else min)(cand, key=lambda x: x[key])
        return {"date": d["date"], "value": d[key]}

    def ext_sleep(best):
        cand = [d for d in days if d.get("sleepSeconds") is not None]
        if not cand:
            return None
        d = (max if best else min)(cand, key=lambda x: x["sleepSeconds"])
        return {"date": d["date"],
                "hours": round(d["sleepSeconds"] / 3600, 2)}

    def med1(vals):
        return round(_st.median(vals), 1) if vals else None

    medians = {
        "steps": int(round(_st.median(steps_vals)))
                 if steps_vals else None,
        "sleepHours": med1(sleep_vals),
        "sleepScore": med1(present("sleepScore")),
        "hrvMs": med1(present("hrvLastNightAvg")),
        "restingHr": med1(present("restingHeartRate")),
        "stressAvg": med1(present("stressAvg")),
        "bodyBatteryMax": med1(present("bodyBatteryMax")),
    }
    return {
        "periodStart": semua[0]["date"] if semua else None,
        "periodEnd": semua[-1]["date"] if semua else None,
        "days": n,
        "averages": averages,
        "medians": medians,
        "hariDikecualikan": sorted(kec & {d["date"] for d in semua}),
        "averagesN": averagesN,
        "counts": {
            "daysWithSteps": sum(1 for d in days
                                 if d.get("steps") is not None),
            "shortNights": sum(1 for d in days
                               if d.get("sleepSeconds") is not None
                               and d["sleepSeconds"] < 6 * 3600),
        },
        "stress": {"avg": averages["stressAvg"], "label": label_avg,
                   "zoneDays": zone_days},
        "extremes": {"stepsBest": ext("steps", True),
                     "stepsWorst": ext("steps", False),
                     "sleepLongest": ext_sleep(True),
                     "sleepShortest": ext_sleep(False)},
    }
