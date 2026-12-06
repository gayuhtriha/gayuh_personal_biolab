# Bagian 02 dari modul learning_cycle - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade learning_cycle.py ke dalam ruang nama modul
# learning_cycle, persis seperti sebelum penguraian. Jangan diimpor langsung.


def cek_substrat(cetak=True):
    """Cek kelengkapan substrat belajar (SI-11). Mengembalikan
    daftar peringatan bernama; kekurangan tidak pernah diam."""
    peringatan = []
    info = []
    st = _baca_json(STATUS_SINKRON)
    runs = _load_runs()
    if st and st.get("syncId") is not None:
        run_id = f"sinkron-{st['syncId']}"
        if any(r.get("run_id") == run_id for r in runs):
            info.append(f"RUN_LOG memuat {run_id} (sinkron terakhir).")
        else:
            peringatan.append(
                f"PERINGATAN SUBSTRAT-BASI (SI-11): RUN_LOG belum "
                f"memuat entri {run_id} — sinkron terakhir di "
                f"sync_status.json belum tercatat di substrat.")
    if st and st.get("syncId") is not None \
            and st.get("status") == "sukses":
        terima = _baca_json(TANDA_TERIMA_MUAT) or {}
        cocok = (terima.get("syncId") == st.get("syncId")
                 and terima.get("snapshotSha256")
                 == st.get("snapshotSha256"))
        if cocok:
            info.append(
                f"Tanda terima muat: sinkron #{st['syncId']} "
                f"termuat di aplikasi "
                f"({terima.get('dimuatPada') or 'waktu tak tercatat'}).")
        else:
            peringatan.append(
                f"PERINGATAN TERBIT-BELUM-TERMUAT (E-21): "
                f"snapshot sinkron #{st.get('syncId')} terbit "
                f"{st.get('finishedAt') or '?'} (SHA "
                f"{(st.get('snapshotSha256') or '?')[:12]}...) "
                f"belum mempunyai tanda terima muat yang cocok "
                f"(tanda terima terakhir: syncId "
                f"{terima.get('syncId')}, dimuat "
                f"{terima.get('dimuatPada') or 'belum pernah ada'}) "
                f"— hasil sinkron belum tentu tampil di aplikasi; "
                f"periksa jalur muat Space "
                f"(tanda_terima_muat.json).")
    dicatat = [_parse_iso(r.get("dicatat_pada"))
               for r in runs if r.get("dicatat_pada")]
    dicatat = [d for d in dicatat if d]
    if dicatat:
        terakhir = max(dicatat)
        for path, label in ((DIGEST, "LEARNING_DIGEST.md"),
                            (SCOREBOARD, "SCOREBOARD.md")):
            try:
                mtime = datetime.fromtimestamp(
                    Path(path).stat().st_mtime, JKT)
            except Exception:
                mtime = None
            if mtime is None:
                peringatan.append(
                    f"PERINGATAN SUBSTRAT-BASI (SI-11): {label} "
                    f"tidak ditemukan.")
            elif (terakhir - mtime).total_seconds() > 120:
                peringatan.append(
                    f"PERINGATAN SUBSTRAT-BASI (SI-11): {label} "
                    f"lebih tua dari entri run terakhir di RUN_LOG "
                    f"— regenerasi tertinggal.")
    try:
        if (Path(DIGEST).stat().st_mtime
                < Path(REGISTRY).stat().st_mtime):
            peringatan.append(
                "PERINGATAN SUBSTRAT-BASI (SI-11): LEARNING_DIGEST.md "
                "lebih tua dari ERROR_REGISTRY.json — regenerasi "
                "digest tertinggal dari registri.")
    except Exception:
        pass
    exp, sisa = _sisa_hari_kredensial()
    if exp:
        if sisa is not None:
            info.append(f"Kredensial API Garmin: kedaluwarsa {exp} "
                        f"(sisa {sisa} hari).")
            if sisa < AMBANG_KREDENSIAL_HARI:
                peringatan.append(
                    f"PERINGATAN KREDENSIAL-GARMIN (W-13): kunci API "
                    f"kedaluwarsa {exp} — sisa {sisa} hari "
                    f"(< {AMBANG_KREDENSIAL_HARI}); jadwalkan "
                    f"pembaruan kunci.")
        else:
            info.append(f"Kredensial API Garmin: kedaluwarsa {exp} "
                        f"(sisa hari tidak terhitung).")
    try:
        baris = [json.loads(x) for x in
                 PENJEMPUTAN.read_text(encoding="utf-8").splitlines()
                 if x.strip()]
        if baris:
            t = baris[-1]
            info.append(f"Penjemputan terakhir: run "
                        f"{t.get('run_id')} jeda "
                        f"{t.get('jeda_detik')} detik.")
            if (t.get("jeda_detik") or 0) > AMBANG_PENJEMPUTAN_DETIK:
                peringatan.append(
                    f"PERINGATAN PENJEMPUTAN-LAMBAT (W-05): jeda "
                    f"penjemputan run {t.get('run_id')} = "
                    f"{t.get('jeda_detik')} detik melewati ambang "
                    f"{AMBANG_PENJEMPUTAN_DETIK} detik.")
    except Exception:
        pass
    pg = _baca_json(PENILAIAN_GERBANG)
    if pg and pg.get("data_sampai"):
        maks = None
        try:
            import sqlite3
            conn = sqlite3.connect(
                f"file:{HISTORY_DB}?mode=ro", uri=True)
            try:
                maks = conn.execute(
                    "SELECT MAX(date) FROM daily").fetchone()[0]
            finally:
                conn.close()
        except Exception:
            maks = None
        if maks:
            try:
                selisih = (date.fromisoformat(maks)
                           - date.fromisoformat(
                               pg["data_sampai"])).days
                if selisih >= AMBANG_PENILAIAN_HARI:
                    peringatan.append(
                        f"PERINGATAN PENILAIAN-POLA (SI-07/SI-24): "
                        f"data bertambah {selisih} hari sejak "
                        f"penilaian gerbang terakhir "
                        f"({pg['data_sampai']}) — jadwalkan "
                        f"penilaian ulang pola TERBIT + tertahan "
                        f"(pola terbit juga bisa gugur pada data "
                        f"baru; pelajaran penarikan W17).")
                else:
                    info.append(
                        f"Penilaian gerbang: data_sampai "
                        f"{pg['data_sampai']}, data kini {maks} "
                        f"(+{selisih} hari; ambang nilai-ulang "
                        f"{AMBANG_PENILAIAN_HARI} hari).")
            except Exception:
                pass
    try:
        info63, peringatan63 = _cek_pesan_ronde_registri()
        info.extend(info63)
        peringatan.extend(peringatan63)
    except Exception as e:
        peringatan.append(
            f"PERINGATAN SI-63: pemeriksaan pesan/ronde gagal: "
            f"{e}")
    if cetak:
        for i in info:
            print(f"cek-substrat: {i}")
        for p in peringatan:
            print(p)
        if not peringatan:
            print("cek-substrat: TIDAK ADA PERINGATAN — substrat "
                  "lengkap.")
    return peringatan


def _hasil_tes_untuk_log():
    """Daftar hasil tes untuk hitungan RUN_LOG. SI-29 tindak
    lanjut (D143-G): sumber utama = berkas pendamping
    tests_payload.json (satu-satunya sumber hasil tes sejak
    blok pipelineTests keluar dari snapshot); fallback = blok
    pipelineTests snapshot warisan (snapshot lama pra-D143-G).
    Mengembalikan [] bila keduanya tidak tersedia."""
    pendamping = _baca_json(PENDAMPING_TES) or {}
    hasil = pendamping.get("results")
    if isinstance(hasil, list) and hasil:
        return hasil
    snap = _baca_json(SNAPSHOT) or {}
    return ((snap.get("pipelineTests") or {}).get("results") or [])


def catat_run_sinkron():
    """SI-11: dipanggil sync.py di akhir run resmi. Menambahkan
    entri RUN_LOG untuk syncId terakhir (idempoten per run_id),
    meregenerasi turunan (registry MD, scoreboard, digest), lalu
    menjalankan cek kelengkapan. Mengembalikan daftar peringatan
    bernama. Tidak pernah melempar."""
    peringatan = []
    try:
        st = _baca_json(STATUS_SINKRON)
        if not st or st.get("syncId") is None:
            print("catat-sinkron: sync_status.json tanpa syncId; "
                  "tidak ada yang dicatat.")
            return peringatan
        run_id = f"sinkron-{st['syncId']}"
        if any(r.get("run_id") == run_id for r in _load_runs()):
            print(f"catat-sinkron: {run_id} sudah tercatat; lewati "
                  f"append (idempoten).")
        else:
            tes_pass = tes_fail = None
            hasil = _hasil_tes_untuk_log()
            if hasil:
                tes_pass = sum(1 for h in hasil
                               if h.get("status") == "PASS")
                tes_fail = sum(1 for h in hasil
                               if h.get("status") == "FAIL")
            counts = st.get("counts") or {}
            # Sapuan papan skor (D159-G): sel pola & token kini
            # diturunkan kode dari snapshot + berkas konteks
            # pendamping, agar run baru mengisi SCOREBOARD
            # lengkap; sel historis yang kosong tetap kosong
            # (tidak didokumentasikan ulang secara karangan).
            snap = _baca_json(SNAPSHOT) or {}
            pk = snap.get("penghubungKejadian") or {}
            pw = snap.get("polaWawasan") or {}
            pola_terbit = pola_ditahan = None
            if "jumlahTerbit" in pk and "jumlahTerbit" in pw:
                pola_terbit = ((pk.get("jumlahTerbit") or 0)
                               + (pw.get("jumlahTerbit") or 0))
                pola_ditahan = ((pk.get("jumlahDitahan") or 0)
                                + (pw.get("jumlahDitahan") or 0))
            konteks = _baca_json(HERE / "chat_context.json") or {}
            payload = {
                "run_id": run_id,
                "tanggal": (st.get("finishedAt")
                            or st.get("startedAt") or "")[:10],
                "jenis": "sinkron",
                "sinkron_sukses": st.get("status") == "sukses",
                "tes_pass": tes_pass,
                "tes_fail": tes_fail,
                "pola_terbit": pola_terbit,
                "pola_ditahan": pola_ditahan,
                "token_konteks_chat": konteks.get(
                    "perkiraanToken"),
                "catatan": (
                    f"Otomatis dari sync.py (SI-11): pemicu "
                    f"{st.get('trigger')}, gerbang {st.get('gate')}, "
                    f"counts baru={counts.get('new')} "
                    f"berubah={counts.get('changed')} "
                    f"sama={counts.get('same')}, durasi "
                    f"{st.get('durationMs')} ms."),
            }
            cmd_append(json.dumps(payload, ensure_ascii=False))
        cmd_registry()
        cmd_scoreboard()
        cmd_digest()
        try:
            cmd_indeks_pesan()
        except Exception:
            pass
    except Exception as e:
        peringatan.append(
            f"PERINGATAN SUBSTRAT-BELAJAR (SI-11): pencatatan "
            f"otomatis run sinkron gagal: {e}")
    peringatan.extend(cek_substrat(cetak=False))
    for p in peringatan:
        print(p)
    return peringatan


def catat_penjemputan(payload_teks):
    """W-05: catat satu pengukuran jeda penjemputan tugas agen.
    Muatan: {run_id, dibuat_pada (ISO), sync_mulai_pada (ISO)}.
    jeda_detik dihitung kode dari kedua cap waktu, tidak diterima
    mentah dari pemanggil."""
    muatan = json.loads(payload_teks)
    dibuat = _parse_iso(muatan.get("dibuat_pada") or "")
    mulai = _parse_iso(muatan.get("sync_mulai_pada") or "")
    if not dibuat or not mulai:
        print("catat-penjemputan: dibuat_pada/sync_mulai_pada "
              "tidak terbaca sebagai waktu ISO.")
        return 2
    jeda = round((mulai - dibuat).total_seconds())
    entri = {
        "run_id": muatan.get("run_id"),
        "dibuat_pada": muatan.get("dibuat_pada"),
        "sync_mulai_pada": muatan.get("sync_mulai_pada"),
        "jeda_detik": jeda,
        "sumber": muatan.get("sumber", ""),
        "dicatat_pada": datetime.now(JKT).isoformat(timespec="seconds"),
    }
    LEARN.mkdir(parents=True, exist_ok=True)
    with PENJEMPUTAN.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entri, ensure_ascii=False) + "\n")
    print(f"OK penjemputan tercatat: {entri['run_id']} jeda "
          f"{jeda} detik")
    return 0


# ---------------------------------------------------------------
# SI-63 (D159-G): indeks pesan & buku besar tanggapan terpusat
# yang DIHASILKAN KODE dari dokumen ronde — menambal sisa E-26
# (pengarsipan pesan & status tanggapan = disiplin manual).
# Amplop pesan MSG-GBG tersebar di dokumen ronde dalam tujuh
# bentuk arsip yang sah:
#   A) blok pagar: baris ID sendiri, diikuti DARI:/KE:/JENIS:/...
#   B) header "PESAN AGEN | ID: ... | REF: ..." + baris medan
#   C) satu baris pipa: "<ID> | DARI: ... | KE: ... | JENIS: ..."
#   D) header dokumen ronde: "**<ID>** · Jenis: ..." + Dari:/Ke:
#   E) baris ringkas: "**<ID>** · DARI: ... · KE: ... · JENIS:"
#   F) buletin ringkas multi-baris: "- **<ID>** · DARI x · KE y
#      · JENIS z · TOPIK w" (medan tanpa titik dua, membungkus)
#   G) judul "**<ID> — <JENIS>**" + buletin medan "- DARI: ..."
#   H) "- <ID> — DARI x KE y, JENIS z, TOPIK w ..." membungkus
#   I) judul "### <ID>" + buletin medan "- DARI: ... · KE: ..."
#   J) judul "### <ID> — <Dari> → <Ke> (<topik>)"
#   K) judul "### <ID> · <JENIS> · <dari> → <ke>"
#   L) judul polos "## <ID> — <JENIS>" + buletin medan
#   M) baris "**<ID>**" sendiri + buletin medan "- DARI: ..."
#   N) "**<ID> — <Dari> → <Ke>**" + baris "**Jenis:** ..."
# Status tanggapan DITURUNKAN dari rujukan, bukan diklaim:
# pesan dihitung "ditanggapi" bila ada (a) pesan lain yang
# REF-nya menunjuk ID itu, (b) sitasi ID penuh di berkas lain,
# (c) sitasi ID penuh di berkas yang sama di luar blok
# amplopnya, atau (d) cakupan sitasi rentang (NNN..MMM /
# NNN s.d. MMM pada tanggal yang sama) di korpus mana pun,
# termasuk DECISIONS.md / CHANGELOG.md / RUN_LOG. "Belum
# tercatat" TIDAK berarti "tidak ditanggapi" — ia berarti
# rujukan tertulisnya tidak ditemukan penurunan kode ini;
# batas itu dinyatakan terbuka di berkas indeksnya.
# cek_substrat menambah tiga peringatan bernama dari mekanisme
# ini: PESAN-BELUM-DITANGGAPI (pesan teralamat berjenis
# meminta-tindakan yang melewati satu siklus kerja tanpa
# tanggapan tercatat), RONDE-TANPA-ENTRI (keputusan tercatat
# sejak era SI-11, D135-G, tanpa entri RUN_LOG yang menyebut
# nomornya — putaran sisi Space tercatat sebagai entri
# keputusan yang sama menurut disiplin proyek, jadi penjaga
# ini menjangkaunya juga; ronde Space yang hanya hidup di
# DATA-PLAN tanpa entri keputusan berada di luar jangkauan
# rumah pipeline dan dinyatakan sebagai sisa jujur di indeks),
# dan REGISTRI-TANPA-PENULIS (entri registri kesalahan tanpa
# field dicatat_oleh — field itu wajib sejak D159-G).
# ---------------------------------------------------------------

INDEKS_PESAN = LEARN / "INDEKS_PESAN.md"
_ID_PESAN = None  # compiled lazily (re diimpor lokal di fungsi)


def _regex_pesan():
    import re
    return re.compile(
        r"MSG-GBG-(\d{8})-(\d{3}|[A-Z][A-Z0-9]*-?\d+)")


def _berkas_sumber_pesan():
    """Berkas yang boleh memuat amplop pesan (sumber indeks)."""
    docs = HERE / "docs"
    berkas = sorted(docs.glob("*.md")) + sorted(
        (docs / "research").glob("*.md"))
    return [b for b in berkas if b.name != "INDEKS_PESAN.md"]


def _korpus_rujukan():
    """Korpus teks untuk penurunan tanggapan: semua dokumen
    proyek + keputusan + changelog + log run."""
    berkas = _berkas_sumber_pesan()
    berkas += [b for b in sorted(
        (HERE / "docs" / "learning").glob("*.md"))
        if b.name != "INDEKS_PESAN.md"]
    for ekstra in (HERE / "DECISIONS.md", HERE / "CHANGELOG.md",
                   RUN_LOG):
        if ekstra.exists():
            berkas.append(ekstra)
    korpus = {}
    for b in berkas:
        try:
            korpus[str(b.relative_to(HERE))] = b.read_text(
                encoding="utf-8")
        except Exception:
            pass
    return korpus
