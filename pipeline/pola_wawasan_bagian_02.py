# Bagian 02 dari modul pola_wawasan - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade pola_wawasan.py ke dalam ruang nama modul
# pola_wawasan, persis seperti sebelum penguraian. Jangan diimpor langsung.


def rekam_selisih_ke_registri(selisih, path_registri=None):
    """Catat selisih vonis berkas vs hitung-ulang live sebagai
    temuan ke registri kesalahan (ERROR_REGISTRY.json) + regenerasi
    tampilan MD-nya. Satu entri per pola yang berselisih; entri
    TERBUKA yang sama (id pola + vonis hitung-ulang yang sama)
    tidak digandakan. Mengembalikan daftar id entri yang ditulis
    (kosong bila tidak ada yang baru). Gagal-lunak: pengecualian
    apa pun mengembalikan [] — pemanggil tidak boleh gagal
    karenanya."""
    if not selisih:
        return []
    try:
        p = (Path(path_registri) if path_registri is not None
             else REGISTRI_DEFAULT)
        entri_lama = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(entri_lama, list):
            entri_lama = []
        nomor = 0
        for e in entri_lama:
            try:
                nomor = max(nomor, int(str(e.get("id", "E-0"))
                                       .lstrip("E-")))
            except (TypeError, ValueError):
                pass
        from datetime import date as _date
        hari_ini = _date.today().isoformat()
        ditulis = []
        for s in selisih:
            pid = s.get("id")
            judul = (f"Selisih vonis berkas gerbang vs hitung-ulang "
                     f"live keluarga W ({pid}): berkas "
                     f"{s.get('vonisBerkas')}, hitung-ulang "
                     f"{s.get('vonisHitungUlang')}")
            sudah = any(
                isinstance(e, dict)
                and e.get("status_pengawal") == "aktif"
                and pid in str(e.get("judul", ""))
                and "Selisih vonis berkas gerbang" in
                str(e.get("judul", ""))
                for e in entri_lama)
            if sudah:
                continue
            nomor += 1
            entri_lama.append({
                "id": f"E-{nomor:02d}",
                "tanggal": hari_ini,
                "klasifikasi": "penegakan-gerbang",
                "judul": judul,
                "akar_sebab": (
                    "Vonis berkas PENILAIAN_GERBANG.json (status "
                    "penilaian SI-07) berselisih dengan "
                    "hitung-ulang live dari history.db pada saat "
                    "pembangunan snapshot — data bertambah sesudah "
                    "penilaian, atau berkas disunting; hitung-ulang "
                    "live yang menang di blok polaWawasan."),
                "pengawal": (
                    "Hitung-ulang live menang (D138-G); selisih "
                    "tercantum terbuka di blok polaWawasan "
                    "selisihVonisBerkas; penilaian ulang SI-07 "
                    "berikutnya menyelaraskan berkas vonis."),
                "rujukan": "D138-G",
                "status_pengawal": "aktif"})
            ditulis.append(f"E-{nomor:02d}")
        if ditulis:
            p.write_text(json.dumps(entri_lama, indent=1,
                                    ensure_ascii=False) + "\n",
                         encoding="utf-8")
            try:
                import learning_cycle as _lc
                _lc.cmd_registry()
            except Exception:
                pass
        return ditulis
    except Exception:
        return []


# ------------------------------------------------- blok

def compute_block(conn, terbit_sebelumnya=None, berkas_vonis=None,
                  rekam_selisih=False, catat_stabilitas=False,
                  path_registri=None):
    """Blok snapshot `polaWawasan` (D138-G): HANYA pola W yang
    lolos ambang lama DAN penegakan gerbang live. Pola ditahan
    tidak diterbitkan — hanya jumlahnya + daftar id per kategori
    penegakan di kunci penegakanGerbang. Deterministik dari isi
    history.db + putusan gerbang atas data yang sama.
    terbit_sebelumnya: himpunan id terbit di snapshot sebelumnya
    (semantik gerbang-tidak-tersedia); None -> dibaca dari
    snapshot terbit terakhir. berkas_vonis: jalur berkas vonis
    pembanding (None -> bawaan); False -> lewati pembandingan.
    rekam_selisih: True -> selisih vonis dicatat ke registri
    (gagal-lunak; dipakai jalur build_snapshot resmi)."""
    g = _pp.gerbang_wawasan(conn)
    prev = (terbit_sebelumnya if terbit_sebelumnya is not None
            else terbit_sebelumnya_dari_snapshot())
    verdicts = []
    for p in g.get("pola") or []:
        verdicts.append({
            "id": p.get("id"),
            "rho": p.get("rho"),
            "n": p.get("jumlahPasangan"),
            "nEfektif": p.get("nEfektif"),
            "pFdr": p.get("pFdr"),
            "lolosGerbang": p.get("lolosGerbang"),
            "alasanDitahanGerbang":
                p.get("alasanDitahanGerbang") or []})
    # Stabilitas sekuensial (D173-G): state registri evaluasi
    # pola + evaluasi berjalan (bertanggal tanggal data
    # terakhir); pencatatan persisten hanya bila
    # catat_stabilitas (jalur resmi), gagal-lunak.
    try:
        tanggal_data = conn.execute(
            "SELECT MAX(date) FROM daily").fetchone()[0]
    except Exception:
        tanggal_data = None
    state_stab = _pp.baca_registri_evaluasi(path_registri)
    if tanggal_data:
        state_stab = _pp.state_evaluasi_termasuk(
            state_stab,
            [("wawasanPertama", v["id"]) for v in verdicts],
            tanggal_data)
    keputusan = terapkan_penegakan_wawasan(
        verdicts, bool(g.get("tersedia")), g.get("alasan"), prev,
        stabilitas=state_stab)
    if catat_stabilitas:
        try:
            for pid, kep in keputusan.items():
                if kep.get("statusAkhir") == "TERBIT":
                    e_stab = state_stab.get(f"wawasanPertama:{pid}")
                    if e_stab is not None:
                        e_stab["pernahTerbit"] = True
            _pp.simpan_registri_evaluasi(state_stab, path_registri)
        except Exception:
            pass
    # --- pembanding vonis berkas (bukan instruksi) ---
    selisih = []
    if berkas_vonis is not False:
        vb = vonis_berkas(berkas_vonis)
        for v in verdicts:
            pid = v["id"]
            if pid not in vb:
                continue
            berkas_terbit = vb[pid] == "TERBIT"
            live_terbit = (keputusan[pid]["statusAkhir"] == "TERBIT")
            if berkas_terbit != live_terbit:
                selisih.append({
                    "id": pid,
                    "vonisBerkas": vb[pid],
                    "vonisHitungUlang":
                        keputusan[pid]["statusAkhir"],
                    "catatan": ("hitung-ulang live menang; berkas "
                                "vonis perlu diselaraskan penilaian "
                                "ulang SI-07 berikutnya")})
    if rekam_selisih and selisih:
        try:
            rekam_selisih_ke_registri(selisih)
        except Exception:
            pass
    # --- rentang data ---
    try:
        r = conn.execute(
            "SELECT MIN(date), MAX(date), COUNT(*) FROM daily"
            ).fetchone()
        rentang = {"dari": r[0], "sampai": r[1],
                   "jumlahHari": r[2]}
    except Exception:
        rentang = {"dari": None, "sampai": None, "jumlahHari": 0}
    per_status = {}
    for pid, k in keputusan.items():
        per_status.setdefault(k["statusAkhir"], []).append(pid)
    pola = []
    for p in g.get("pola") or []:
        pid = p.get("id")
        if keputusan[pid]["statusAkhir"] != "TERBIT":
            continue
        rho = p.get("rho")
        kalimat, eksplisit = kalimat_untuk(pid, rho)
        teks = W_TEKS.get(pid) or {}
        pola.append({
            "id": pid,
            "label": teks.get("label") or p.get("judul"),
            "kalimat": kalimat,
            "kalimatEksplisit": eksplisit,
            "kutipan": (
                f"Ini {KATA_WAJIB}: {kalimat} "
                f"(dari {p.get('jumlahPasangan')} pasangan hari)."),
            "kekuatan": _r2(rho),
            "sk95": ([_r2(p["sk95"][0]), _r2(p["sk95"][1])]
                     if p.get("sk95") else None),
            "pFdr": _r4(p.get("pFdr")),
            "jumlahPasangan": p.get("jumlahPasangan"),
            "jumlahPasanganEfektif": p.get("nEfektif"),
            "rLag1X": p.get("rLag1X"),
            "rLag1Y": p.get("rLag1Y"),
            "asal": teks.get("asal")
                    or "Laporan Wawasan Pertama",
        })
    pola.sort(key=lambda x: -abs(x["kekuatan"] or 0))
    # WP-6 (D175-G): dua lensa pola dari fungsi gerbang yang sama.
    # "sepanjangWaktu" = blok utama di atas (seluruh riwayat,
    # kunci lama tidak berubah). "aktif90Hari" = gerbang yang sama
    # atas jendela bergulir 90 hari terakhir, pembagi FDR tetap
    # terkunci M_W = 30 / gabungan 47 (WP-4) — hanya ringkasan
    # per pola yang lolos gerbang jendela yang diterbitkan di
    # sub-struktur ini; keputusan terbit blok utama tidak berubah.
    lensa = None
    try:
        from datetime import date as _dt, timedelta as _td
        _sampai = rentang.get("sampai")
        if _sampai:
            _sejak90 = (_dt.fromisoformat(_sampai)
                        - _td(days=89)).isoformat()
            _g90 = _pp.gerbang_wawasan(conn, sejak=_sejak90)
            _pola90 = [{
                "id": p.get("id"),
                "kekuatan": _r2(p.get("rho")),
                "sk95": p.get("sk95"),
                "pFdr": _r4(p.get("pFdr")),
                "jumlahPasangan": p.get("jumlahPasangan"),
                "jumlahPasanganEfektif": p.get("nEfektif"),
            } for p in (_g90.get("pola") or [])
                if p.get("lolosGerbang")]
            _pola90.sort(key=lambda x: -abs(x["kekuatan"] or 0))
            lensa = {
                "aktif90Hari": {
                    "dari": _sejak90, "sampai": _sampai,
                    "jumlahDiuji": _g90.get("jumlahDiuji"),
                    "jumlahLolosGerbang":
                        _g90.get("jumlahLolosGerbang"),
                    "pola": _pola90},
                "sepanjangWaktu": {
                    "dari": rentang.get("dari"),
                    "sampai": _sampai,
                    "jumlahDiuji": len(verdicts),
                    "jumlahTerbit": len(pola),
                    "idTerbit": sorted(p["id"] for p in pola)},
                "pembagiFdrTerkunci": M_W_TERKUNCI,
                "catatan": (
                    "Kedua lensa dihitung dari fungsi gerbang"
                    " bersama yang sama; lensa aktif memakai"
                    " jendela bergulir 90 hari, lensa sepanjang"
                    " waktu memakai seluruh riwayat."),
            }
    except Exception:
        lensa = None
    return {
        "versi": 1,
        "lensa": lensa,
        "sumber": ("Dihitung kode dari data Garmin user sendiri "
                   "di history.db; hanya pola keluarga W (Laporan "
                   "Wawasan Pertama) yang lolos ambang bukti dan "
                   "gerbang statistik yang terbit di sini."),
        "rentangData": rentang,
        "aturan": ATURAN_TERBIT_TEKS,
        "aturanPenegakan": _pp.ATURAN_PENEGAKAN_TEKS,
        "kataWajib": KATA_WAJIB,
        "aturanPakai": ATURAN_PAKAI,
        "jumlahDiuji": len(verdicts),
        "jumlahTerbit": len(pola),
        "jumlahDitahan": len(verdicts) - len(pola),
        "penegakanGerbang": {
            "mode": _pp.MODE_PENEGAKAN,
            "gerbangTersedia": bool(g.get("tersedia")),
            "alasanGerbangTidakTersedia": g.get("alasan"),
            "jumlahDitahanGerbang": len(
                per_status.get("DITAHAN GERBANG STATISTIK", [])),
            "jumlahDitahanAmbangLama": len(
                per_status.get("DITAHAN AMBANG LAMA", [])),
            "jumlahBelumDiperiksa": len(
                per_status.get("BELUM DIPERIKSA", [])),
            "jumlahDitahanStabilitas": len(
                per_status.get("DITAHAN STABILITAS SEKUENSIAL", [])),
            "idDitahanGerbang": sorted(
                per_status.get("DITAHAN GERBANG STATISTIK", [])),
            "idDitahanAmbangLama": sorted(
                per_status.get("DITAHAN AMBANG LAMA", [])),
            "idBelumDiperiksa": sorted(
                per_status.get("BELUM DIPERIKSA", [])),
            "idDitahanStabilitas": sorted(
                per_status.get("DITAHAN STABILITAS SEKUENSIAL", [])),
            "idDipertahankanTanpaGerbang": sorted(
                pid for pid, k in keputusan.items()
                if k["statusAkhir"] == "TERBIT"
                and k.get("catatanPenegakan")
                and "tidak dicabut" in str(k.get("catatanPenegakan"))),
            "pembagiFdrTerkunci": M_W_TERKUNCI,
            "aturan": _pp.ATURAN_PENEGAKAN_TEKS},
        "selisihVonisBerkas": selisih,
        "pola": pola,
    }


def compute_block_db(db_path, terbit_sebelumnya=None,
                     berkas_vonis=None, rekam_selisih=False,
                     catat_stabilitas=False, path_registri=None):
    """compute_block dari path berkas — koneksi dibuka
    HANYA-BACA (URI mode=ro)."""
    uri = "file:" + str(db_path) + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    try:
        return compute_block(conn, terbit_sebelumnya, berkas_vonis,
                             rekam_selisih, catat_stabilitas,
                             path_registri)
    finally:
        conn.close()
