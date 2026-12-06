# Bagian 03 dari modul ambient_strain_v2 - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade ambient_strain_v2.py ke dalam ruang nama modul
# ambient_strain_v2, persis seperti sebelum penguraian. Jangan diimpor langsung.


def analyze_calendar_week(db_path, target, asof, cfg=None):
    """Blok snapshot `ambientStrain` cara baru (D69-G) untuk
    minggu kalender tanggal `target`, dievaluasi per `asof`.
    Penilaian utama hanya Pagi/Siang/Sore (D70-G); Malam menjadi
    keterangan pola pakai pada tanggal target.

    Kontrak tanggal (audit total 2026-12-03): ringkasan,
    keterangan malam, dan sel bawaan menilai SATU tanggal yang
    sama — tanggal target bila ia berdata, selain itu hari
    terakhir berdata dalam minggu yang sama (field
    ringkasanTarget.date = tanggal yang dinilai;
    targetDiminta/digeserKarena/catatanTarget menyatakan
    pergeserannya). Sel berstatus "future" hanya bila bloknya
    belum mulai pada `asof`; hari lampau tanpa catatan selalu
    tidak_diketahui dan tidak pernah berwarna."""
    if isinstance(target, str):
        target_d = date.fromisoformat(target)
    else:
        target_d = target
    if isinstance(asof, str):
        asof_dt = datetime.fromisoformat(asof)
    else:
        asof_dt = asof
    if asof_dt.tzinfo is None:
        asof_dt = asof_dt.replace(tzinfo=JKT)
    monday = target_d - timedelta(days=target_d.weekday())
    week_dates = [monday + timedelta(days=i) for i in range(7)]
    t_iso = target_d.isoformat()

    # D127-G (pelabelan jujur hari berjalan): untuk tanggal
    # target yang SAMA dengan tanggal asOf, hitung bukti cakupan
    # terbitan — sampel tersimpan terakhir vs sampel terbitan
    # Garmin terakhir pada payload mentah terbaru. Bagian hari
    # yang melampaui bukti ini BELUM TERBIT: diberi label
    # "belum terbit" dan TIDAK boleh dinilai "kemungkinan tidak
    # dipakai" (ketidakhadiran data terbitan bukan bukti jam
    # dilepas). Hari lampau tidak disentuh: inferensi historis
    # berjalan seperti sebelumnya.
    hari_berjalan = target_d == asof_dt.date()
    terbit_dt = None
    if hari_berjalan:
        _ms = _terbitan_terakhir_ms(
            Path(db_path).parent / "raw", t_iso)
        _simpan = None
        try:
            _c0 = sqlite3.connect(
                f"file:{db_path}?mode=ro", uri=True)
            try:
                _r0 = _c0.execute(
                    "SELECT MAX(epoch_ms) FROM ("
                    " SELECT epoch_ms FROM hr_series"
                    " WHERE date = ? UNION ALL"
                    " SELECT epoch_ms FROM hr_unreadable"
                    " WHERE date = ?)", (t_iso, t_iso)).fetchone()
                _simpan = _r0[0] if _r0 else None
            finally:
                _c0.close()
        except Exception:
            _simpan = None
        _best = max([x for x in (_ms, _simpan) if x is not None],
                    default=None)
        if _best is not None:
            terbit_dt = datetime.fromtimestamp(_best / 1000, JKT)

    full = hitung_semua(db_path, cfg)
    semua, kal = full["hari"], full["kalibrasi"]

    # TANGGAL YANG DINILAI (audit total 2026-12-03): ringkasan
    # + keterangan malam + sel bawaan menilai SATU tanggal yang
    # sama dengan kisi. Bila tanggal target belum mempunyai
    # catatan (keadaan rutin run dini hari: Garmin belum
    # menerbitkan ringkasan tanggal berjalan), yang dinilai
    # adalah hari terakhir DALAM MINGGU YANG SAMA yang berdata,
    # dan pergeserannya dinyatakan terbuka lewat field
    # targetDiminta/digeserKarena/catatanTarget — ringkasan
    # tidak lagi menilai tanggal kosong sementara kisi dan sel
    # bawaan menilai tanggal lain.
    dinilai_iso = t_iso if t_iso in semua else None
    if dinilai_iso is None:
        for d in reversed(week_dates):
            if d <= target_d and d.isoformat() in semua:
                dinilai_iso = d.isoformat()
                break
    digeser = dinilai_iso is not None and dinilai_iso != t_iso

    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        acts = {}
        for r in conn.execute(
                "SELECT name, start_local, duration_seconds"
                " FROM activities"
                " WHERE COALESCE(deleted_in_garmin, 0) = 0"):
            if r[1]:
                acts.setdefault(r[1][:10], []).append(
                    (r[0], r[1], r[2]))
    finally:
        conn.close()
    excl = _exclusion_ranges(
        [a for rows in acts.values() for a in rows])

    cells = []
    for d in week_dates:
        iso = d.isoformat()
        ranges = excl.get(iso, [])
        rec = semua.get(iso)
        for blk in BLOCKS_UTAMA:
            b_start = datetime.combine(d, blk["start"], JKT)
            b_end = datetime.combine(d, blk["end"], JKT)
            names = []
            for s, e, nm in ranges:
                if s < b_end and e > b_start and nm \
                        and nm not in names:
                    names.append(nm)
            # "Belum berjalan" hanya bila bloknya sendiri
            # belum mulai pada saat penilaian (asof) — BUKAN
            # karena tanggalnya sesudah target (audit total
            # 2026-12-03: aturan lama membuat tanggal target
            # tanpa data berstatus ganda — sel "future"
            # sementara ringkasan "belum ada data"). Hari yang
            # sudah lewat tanpa catatan = tidak_diketahui,
            # tidak pernah berwarna.
            if b_start >= asof_dt:
                status = "future"
                m = None
            elif rec is None:
                status = "tidak_diketahui"
                m = None
            else:
                m = rec["blok"][blk["id"]]
                status = m["status"]
            cell = {
                "date": iso, "weekday": d.weekday(),
                "weekdayLabel": WEEKDAY_LABELS[d.weekday()],
                "block": blk["id"], "blockLabel": blk["label"],
                "range": blk["range"], "status": status,
                "statusLabel": STATUS_LABEL.get(status, status),
                "beban": (m or {}).get("beban"),
                "cakupan": (m or {}).get("cakupan"),
                "menitTeramati": (m or {}).get("menitTeramati"),
                "menitTidakDiketahui": (m or {}).get(
                    "menitTidakDiketahui"),
                "menitDugaanAktivitas": (m or {}).get(
                    "menitDugaanAktivitas"),
                "activities": names}
            # D127-G: label "belum terbit" untuk sel hari
            # berjalan yang jendelanya melampaui bukti terbitan.
            if (hari_berjalan and iso == t_iso
                    and status != "future"
                    and terbit_dt is not None
                    and b_end > terbit_dt):
                _belum = int((b_end - max(b_start, terbit_dt)
                              ).total_seconds() // 60)
                if _belum > 0:
                    if status == "kemungkinan_tidak_dipakai":
                        status = "tidak_diketahui"
                        cell["status"] = status
                        cell["statusLabel"] = STATUS_LABEL[status]
                    cell["belumTerbitMenit"] = _belum
                    cell["catatanTerbit"] = (
                        "Data Garmin untuk bagian ini baru "
                        f"terbit sampai {terbit_dt:%H.%M}; "
                        "sisanya belum terbit dan belum "
                        "dinilai — bukan berarti jam tidak "
                        "dipakai.")
            cells.append(cell)

    # Sel bawaan (audit total 2026-12-03): selalu sel pada
    # TANGGAL YANG DINILAI — blok paling menonjol pada tanggal
    # itu; bila tanggal dinilai tidak mempunyai blok terukur,
    # mundur ke tanggal berdata lebih awal dalam minggu yang
    # sama. Aturan lama (sel terberat seluruh minggu) membuat
    # panel rincian menilai hari lain daripada ringkasan —
    # salah satu akar kontradiksi tampilan. Field `date`
    # diterbitkan agar pemilih di sisi tampilan tidak perlu
    # menebak tanggal dari nomor hari.
    berat = {"berat": 0, "sedang": 1, "ringan": 2}
    urutan_blok = [b["id"] for b in BLOCKS_UTAMA]
    default_cell = None
    kandidat_tgl = []
    if dinilai_iso is not None:
        kandidat_tgl.append(dinilai_iso)
    for d in reversed(week_dates):
        iso2 = d.isoformat()
        if iso2 not in kandidat_tgl \
                and (dinilai_iso is None or iso2 <= dinilai_iso):
            kandidat_tgl.append(iso2)
    for tgl in kandidat_tgl:
        terukur_tgl = [c for c in cells
                       if c["date"] == tgl
                       and c["status"] in berat]
        if terukur_tgl:
            best = min(terukur_tgl, key=lambda c: (
                berat[c["status"]], -(c["beban"] or 0),
                urutan_blok.index(c["block"])))
            default_cell = {"date": tgl,
                            "weekday": best["weekday"],
                            "block": best["block"]}
            break

    drec = semua.get(dinilai_iso) if dinilai_iso else None
    if drec is not None:
        r = drec["ringkasan"]
        ringkasan = {
            "date": dinilai_iso, "status": r["status"],
            "statusLabel": STATUS_LABEL.get(r["status"],
                                            r["status"]),
            "beban": r["beban"], "cakupan": r["cakupan"],
            "menitTeramati": r["menitTeramati"],
            "menitTidakDiketahui": r["menitTidakDiketahui"],
            "menitDugaanAktivitas": r["menitDugaanAktivitas"],
            "teksCakupan": (
                f"Dinilai dari {_fmt_jam(r['menitTeramati'])} "
                f"yang teramati; {_fmt_jam(r['menitTidakDiketahui'])}"
                " tidak diketahui dan tidak ikut dinilai."),
            # Pergeseran tanggal dinilai dinyatakan terbuka
            # (audit total 2026-12-03): sisi tampilan wajib
            # menunjukkan catatanTarget bila digeserKarena
            # terisi, supaya pembaca tahu tanggal yang diminta
            # belum berdata dan tanggal mana yang ditampilkan.
            "targetDiminta": t_iso,
            "digeserKarena": ("target_belum_berdata"
                              if digeser else None),
            "catatanTarget": (
                f"Tanggal {_fmt_tanggal(t_iso)} belum mempunyai "
                "data yang diterbitkan Garmin, jadi yang dinilai "
                "adalah hari terakhir yang berdata dalam minggu "
                f"yang sama: {_fmt_tanggal_lengkap(dinilai_iso)}."
                if digeser else None),
        }
        # D127-G: catatan terbit agregat untuk ringkasan hari
        # berjalan (aditif; teksCakupan lama tidak diubah).
        if any(c["date"] == t_iso and c.get("belumTerbitMenit")
               for c in cells):
            ringkasan["catatanTerbit"] = (
                "Sebagian data hari ini belum terbit di "
                f"Garmin (baru sampai {terbit_dt:%H.%M}); "
                "bagian yang belum terbit tidak dinilai "
                "sebagai jam tidak dipakai.")
        mm = drec["malam"]
        # Frasa malam menyebut tanggal yang dinilai: "Malam
        # ini" hanya bila tanggal dinilai adalah tanggal asof;
        # selain itu nama hari + tanggalnya (audit 2026-12-03 —
        # teks lama selalu "Malam ini" walau menilai malam
        # tanggal lain).
        if dinilai_iso == asof_dt.date().isoformat():
            frasa_malam = "Malam ini"
        else:
            _ddn = date.fromisoformat(dinilai_iso)
            frasa_malam = (
                f"Malam {WEEKDAY_LABELS[_ddn.weekday()]} "
                f"({_fmt_tanggal(dinilai_iso)})")
        if mm["status"] == "kemungkinan_tidak_dipakai":
            teks_malam = (
                f"{frasa_malam} jam kemungkinan tidak dipakai — "
                f"hanya {_fmt_jam(mm['menitTeramati'])} yang "
                "teramati dan sisanya kosong tanpa tanda jam "
                "menyala. Ini sesuai pola biasanya: jam dilepas "
                "setelah pulang kerja sampai menjelang tidur.")
        elif mm["status"] == "teramati":
            teks_malam = (
                f"{frasa_malam} jam teramati "
                f"{_fmt_jam(mm['menitTeramati'])}. Bagian malam "
                "tidak diberi nilai beban — penilaian utama hanya "
                "sampai pukul 17:30.")
        else:
            teks_malam = (
                f"{frasa_malam} sebagian besar tidak diketahui "
                f"— hanya {_fmt_jam(mm['menitTeramati'])} yang "
                "teramati. Sesuai pola biasanya, jam sering "
                "dilepas setelah pulang kerja sampai menjelang "
                "tidur, jadi malam tidak ikut penilaian beban.")
        malam = {"date": dinilai_iso,
                 "range": BLOCK_MALAM["range"],
                 "status": mm["status"],
                 "menitTeramati": mm["menitTeramati"],
                 "menitTidakDiketahui": mm["menitTidakDiketahui"],
                 "menitDugaanAktivitas":
                     mm["menitDugaanAktivitas"],
                 "teks": teks_malam}
        # D127-G: malam hari berjalan tidak boleh dinyatakan
        # "kemungkinan tidak dipakai" sebelum malamnya selesai
        # berjalan DAN datanya terbit melewati akhir jendela —
        # sebelum itu ketidakhadiran data bukan bukti jam
        # dilepas. Berlaku bila tanggal yang dinilai adalah
        # tanggal berjalan itu sendiri.
        dinilai_berjalan = (
            dinilai_iso == asof_dt.date().isoformat())
        if (dinilai_berjalan
                and malam["status"] == "kemungkinan_tidak_dipakai"):
            _d_dinilai = date.fromisoformat(dinilai_iso)
            _m_start = datetime.combine(
                _d_dinilai, BLOCK_MALAM["start"], JKT)
            _m_end = datetime.combine(
                _d_dinilai, BLOCK_MALAM["end"], JKT)
            if asof_dt < _m_end or (
                    terbit_dt is not None and terbit_dt < _m_end):
                malam["status"] = "tidak_diketahui"
                malam["belumTerbit"] = True
                if asof_dt < _m_start:
                    malam["teks"] = (
                        "Malam ini belum berjalan — belum "
                        "bisa dinilai.")
                else:
                    malam["teks"] = (
                        "Malam ini belum bisa dinilai: data "
                        "Garmin belum terbit penuh"
                        + (f" (baru sampai {terbit_dt:%H.%M})"
                           if terbit_dt is not None else "")
                        + ". Bagian yang belum terbit tidak "
                        "dinilai sebagai jam tidak dipakai.")
    else:
        ringkasan = {"date": t_iso, "status": "tidak_diketahui",
                     "statusLabel": STATUS_LABEL["tidak_diketahui"],
                     "beban": None, "cakupan": None,
                     "menitTeramati": None,
                     "menitTidakDiketahui": None,
                     "menitDugaanAktivitas": None,
                     "teksCakupan": "Belum ada data untuk tanggal "
                                    "ini.",
                     "targetDiminta": t_iso,
                     "digeserKarena": "target_belum_berdata",
                     "catatanTarget": (
                         f"Tanggal {_fmt_tanggal(t_iso)} dan "
                         "hari-hari sebelumnya dalam minggu ini "
                         "belum mempunyai data yang diterbitkan "
                         "Garmin.")}
        malam = {"date": t_iso, "range": BLOCK_MALAM["range"],
                 "status": "tidak_diketahui",
                 "menitTeramati": None, "menitTidakDiketahui": None,
                 "menitDugaanAktivitas": None,
                 "teks": "Belum ada data malam untuk tanggal ini."}

    insight = _ai_insight(
        cells, ringkasan, malam,
        target_label=_fmt_tanggal_lengkap(t_iso),
        dinilai_label=(_fmt_tanggal_lengkap(dinilai_iso)
                       if dinilai_iso else None),
        digeser=digeser,
        target_hari_ini=(target_d == asof_dt.date()))
    return {
        "versi": "cara-baru-1",
        "namaTampilan": "Beban di luar olahraga",
        "weekStart": monday.isoformat(),
        "target": t_iso,
        "blocks": [{"id": b["id"], "label": b["label"],
                    "range": b["range"]} for b in BLOCKS_UTAMA],
        "cells": cells,
        "defaultCell": default_cell,
        "ringkasanTarget": ringkasan,
        "malam": malam,
        "kalibrasi": {
            "hariPembandingPerBlok": {
                b["id"]: kal.get(b["id"], {}).get("n", 0)
                for b in BLOCKS_UTAMA},
            "catatan": "Warna dibandingkan dengan kebiasaanmu "
                       "sendiri pada bagian hari yang sama, dari "
                       "hari-hari yang cukup teramati.",
        },
        "aiInsight": insight,
    }


def _ai_insight(cells, ringkasan, malam, target_label=None,
                dinilai_label=None, digeser=False,
                target_hari_ini=True):
    """Ringkasan kata-kata biasa 2-3 kalimat dari keluaran cara
    baru: keadaan tanggal yang dinilai + bagian terberat
    minggu ini + keterangan malam. Tanpa istilah teknis.
    Kalimat pertama selalu menyebut tanggal yang benar-benar
    dinilai (audit total 2026-12-03): bila tanggal target
    bergeser, kalimatnya menyatakan target belum berdata dan
    menyebut tanggal penggantinya — tidak lagi mencampur
    "hari ini belum ada data" dengan penilaian tanggal lain."""
    parts = []
    st = ringkasan["status"]
    if digeser:
        parts.append(
            f"Beban di luar olahraga untuk {target_label} belum "
            "bisa dinilai — tanggal itu belum mempunyai data "
            "yang diterbitkan Garmin. Hari terakhir yang bisa "
            f"dinilai dalam minggu ini adalah {dinilai_label}: "
            + ("bebannya belum bisa dinilai juga karena "
               "terlalu sedikit waktu yang teramati. "
               if st == "tidak_diketahui" else
               f"bebannya tergolong {st} dibanding kebiasaanmu "
               "sendiri. ")
            + ringkasan["teksCakupan"])
    elif st == "tidak_diketahui":
        parts.append(
            "Beban di luar olahraga "
            + ("hari ini" if target_hari_ini
               else f"pada {target_label}")
            + " belum bisa dinilai karena terlalu sedikit "
              "waktu yang teramati. "
            + ringkasan["teksCakupan"])
    else:
        parts.append(
            "Beban di luar olahraga "
            + ("hari ini" if target_hari_ini
               else f"pada {target_label}")
            + f" tergolong {st} dibanding kebiasaanmu sendiri. "
            + ringkasan["teksCakupan"])
    berat = {"berat": 0, "sedang": 1}
    past = [c for c in cells if c["status"] in berat]
    if past:
        best = min(past, key=lambda c: (
            berat[c["status"]], -(c["beban"] or 0), c["date"]))
        parts.append(
            f"Bagian terberat minggu ini: {best['weekdayLabel']} "
            f"{best['blockLabel']} ({best['range']}), tergolong "
            f"{best['status']} dibanding kebiasaanmu pada bagian "
            "hari itu.")
    if ringkasan.get("menitDugaanAktivitas"):
        parts.append(
            f"Ada {ringkasan['menitDugaanAktivitas']} menit yang "
            "terlihat seperti olahraga tetapi tidak tercatat "
            "sebagai aktivitas — menit itu tidak dihitung sebagai "
            "beban biasa.")
    parts.append(malam["teks"])
    return " ".join(parts)


def main():
    import argparse
    ap = argparse.ArgumentParser(
        description="Simpan seri Body Battery / detak + isi "
                    "ulang detak dari simpanan mentah (D68-G)")
    ap.add_argument("--days", type=int, default=None,
                    help="simpan seri BB N hari terakhir")
    ap.add_argument("--hr", action="store_true",
                    help="simpan seri detak minggu berjalan")
    ap.add_argument("--raw", action="store_true",
                    help="isi ulang seri detak dari simpanan "
                         "mentah lokal (tanpa ambil baru)")
    args = ap.parse_args()
    import history_store
    out = {}
    conn = history_store.connect()
    try:
        if args.raw:
            out["raw"] = backfill_hr_from_raw(conn)
        if args.hr:
            out["hr"] = ingest_hr_week(
                conn, datetime.now(JKT).date())
        if args.days is not None or not (args.hr or args.raw):
            end = datetime.now(JKT).date()
            out["bb"] = ingest_bb_window(
                conn, end - timedelta(days=(args.days or 14) - 1),
                end)
    finally:
        conn.close()
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
