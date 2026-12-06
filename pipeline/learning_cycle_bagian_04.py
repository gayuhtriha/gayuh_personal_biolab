# Bagian 04 dari modul learning_cycle - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade learning_cycle.py ke dalam ruang nama modul
# learning_cycle, persis seperti sebelum penguraian. Jangan diimpor langsung.


def cmd_indeks_pesan():
    pesan = _parse_amplop()
    korpus = _korpus_rujukan()
    tanggapan = _turunkan_tanggapan(pesan, korpus)
    terlambat = _pesan_terlambat(pesan, tanggapan)
    n_tanggap = sum(1 for s, _ in tanggapan.values()
                    if s == "ditanggapi")
    lines = [
        "# INDEKS PESAN & BUKU BESAR TANGGAPAN — Lapis S (SI-63)",
        "",
        "Dihasilkan kode oleh `learning_cycle.py indeks-pesan` "
        "dari amplop pesan MSG-GBG di dokumen-dokumen ronde "
        "(docs/ + docs/research/). Status tanggapan DITURUNKAN "
        "dari rujukan tertulis (REF eksplisit, sitasi ID di "
        "berkas lain / di luar blok amplopnya, atau cakupan "
        "sitasi rentang) — bukan diklaim. **'Belum tercatat' "
        "berarti rujukan tertulisnya tidak ditemukan penurunan "
        "ini, BUKAN bukti pesan tidak ditanggapi**; tanggapan "
        "yang terwujud sebagai pekerjaan ronde tanpa menyitir "
        "ID pesan memang tidak tertangkap penurunan ini — batas "
        "itu dinyatakan terbuka (sisa jujur SI-63). Ronde sisi "
        "Space tercatat sebagai entri keputusan yang sama "
        "menurut disiplin proyek; ronde yang hanya hidup di "
        "DATA-PLAN Space tanpa entri keputusan berada di luar "
        "jangkauan indeks rumah pipeline ini.",
        "",
        f"Ringkasan: {len(pesan)} pesan terindeks; "
        f"{n_tanggap} dengan tanggapan tercatat; "
        f"{len(pesan) - n_tanggap} belum tercatat; "
        f"{len(terlambat)} di antaranya teralamat meminta-"
        f"tindakan dan sudah melewati satu siklus kerja "
        f"(peringatan PESAN-BELUM-DITANGGAPI di cek-substrat).",
        "",
        "| ID | Dari | Ke | Jenis | Topik | Status tanggapan | "
        "Rujukan |",
        "|---|---|---|---|---|---|---|",
    ]
    for pid in sorted(pesan):
        env = pesan[pid]
        status, ket = tanggapan[pid]

        def bersih(s):
            return (s or "—").replace("|", "/")[:70]
        lines.append(
            f"| {pid} | {bersih(env['dari'])} | "
            f"{bersih(env['ke'])} | {bersih(env['jenis'])} | "
            f"{bersih(env['topik'])} | {status} | "
            f"{bersih(ket)} |")
    disebut = set()
    for teks in korpus.values():
        disebut |= set(_regex_pesan().findall(teks))
    disebut_id = {f"MSG-GBG-{a}-{b}" for a, b in disebut}
    tak_terindeks = sorted(disebut_id - set(pesan))
    lines += [
        "",
        f"Catatan cakupan: korpus menyebut "
        f"{len(disebut_id)} ID pesan unik; {len(pesan)} "
        f"di antaranya mempunyai amplop terstruktur dan "
        f"terindeks di atas. ID yang disebut tanpa amplop "
        f"terstruktur (hanya sitasi prosa/rentang, tidak bisa "
        f"diindeks bermedan penuh): "
        + (", ".join(tak_terindeks) if tak_terindeks
           else "tidak ada") + ".",
    ]
    lines += ["", "## Pesan meminta-tindakan yang terlambat "
              "tanpa tanggapan tercatat", ""]
    if terlambat:
        for pid in terlambat:
            lines.append(f"- {pid} — KE: "
                         f"{pesan[pid].get('ke') or '—'}; "
                         f"JENIS: {pesan[pid].get('jenis') or '—'}"
                         f"; sumber: {pesan[pid]['sumber']}")
    else:
        lines.append("- Tidak ada.")
    lines.append("")
    INDEKS_PESAN.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK INDEKS PESAN: {len(pesan)} pesan, "
          f"{n_tanggap} ditanggapi, {len(terlambat)} terlambat")
    return 0


def _cek_pesan_ronde_registri():
    """Peringatan bernama SI-63 + field penulis registri untuk
    cek_substrat. Mengembalikan (info, peringatan)."""
    import re
    info, peringatan = [], []
    try:
        pesan = _parse_amplop()
        tanggapan = _turunkan_tanggapan(pesan, _korpus_rujukan())
        terlambat = _pesan_terlambat(pesan, tanggapan)
        info.append(f"Indeks pesan (SI-63): {len(pesan)} pesan "
                    f"terindeks, {len(terlambat)} teralamat "
                    f"meminta-tindakan tanpa tanggapan tercatat.")
        if terlambat:
            tampil = ", ".join(terlambat[:8])
            lebih = (f" (+{len(terlambat) - 8} lagi)"
                     if len(terlambat) > 8 else "")
            peringatan.append(
                f"PERINGATAN PESAN-BELUM-DITANGGAPI (SI-63): "
                f"{len(terlambat)} pesan teralamat meminta-"
                f"tindakan melewati satu siklus kerja tanpa "
                f"tanggapan tercatat di buku besar: {tampil}"
                f"{lebih} — tanggapi atau catat alasannya; "
                f"rincian di INDEKS_PESAN.md.")
        try:
            mtime_indeks = INDEKS_PESAN.stat().st_mtime
        except Exception:
            mtime_indeks = None
        if mtime_indeks is None:
            peringatan.append(
                "PERINGATAN INDEKS-PESAN-BASI (SI-63): "
                "INDEKS_PESAN.md tidak ditemukan — jalankan "
                "learning_cycle.py indeks-pesan.")
        else:
            terbaru = 0.0
            for b in _berkas_sumber_pesan():
                try:
                    terbaru = max(terbaru, b.stat().st_mtime)
                except Exception:
                    pass
            if terbaru - mtime_indeks > 120:
                peringatan.append(
                    "PERINGATAN INDEKS-PESAN-BASI (SI-63): "
                    "INDEKS_PESAN.md lebih tua dari dokumen "
                    "ronde terbaru — regenerasi tertinggal.")
    except Exception as e:
        peringatan.append(
            f"PERINGATAN INDEKS-PESAN (SI-63): penurunan indeks "
            f"gagal: {e}")
    try:
        teks_dec = (HERE / "DECISIONS.md").read_text(
            encoding="utf-8")
        nomor = [int(x) for x in re.findall(
            r"^## D(\d+)-G", teks_dec, re.M)]
        teks_run = RUN_LOG.read_text(encoding="utf-8") \
            if RUN_LOG.exists() else ""
        hilang = [n for n in nomor
                  if n >= 135 and f"D{n}-G" not in teks_run]
        if hilang:
            peringatan.append(
                "PERINGATAN RONDE-TANPA-ENTRI (SI-63): "
                "keputusan tercatat tanpa entri RUN_LOG yang "
                "menyebut nomornya: "
                + ", ".join(f"D{n}-G" for n in hilang)
                + " — tambahkan entri run-nya (putaran sisi "
                "Space tercatat sebagai entri keputusan yang "
                "sama, jadi penjaga ini menjangkaunya juga).")
        else:
            info.append("Penjaga ronde-tanpa-entri (SI-63): "
                        "semua keputusan sejak D135-G mempunyai "
                        "entri RUN_LOG.")
    except Exception as e:
        peringatan.append(
            f"PERINGATAN RONDE-TANPA-ENTRI (SI-63): "
            f"pemeriksaan gagal: {e}")
    try:
        tanpa_penulis = [e["id"] for e in _load_registry()
                         if "dicatat_oleh" not in e]
        if tanpa_penulis:
            peringatan.append(
                "PERINGATAN REGISTRI-TANPA-PENULIS (D159-G): "
                "entri registri kesalahan tanpa field "
                "dicatat_oleh: " + ", ".join(tanpa_penulis)
                + " — field itu wajib untuk entri baru.")
    except Exception:
        pass
    return info, peringatan


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    cmd = argv[1]
    if cmd == "append":
        if "--json" not in argv:
            print("append butuh --json '<objek>'")
            return 2
        return cmd_append(argv[argv.index("--json") + 1])
    if cmd == "check":
        return cmd_check()
    if cmd == "cek-nomor":
        return cek_nomor()
    if cmd == "cek-substrat":
        cek_substrat()
        return 0
    if cmd == "catat-sinkron":
        catat_run_sinkron()
        return 0
    if cmd == "catat-penjemputan":
        if "--json" not in argv:
            print("catat-penjemputan butuh --json '<objek>'")
            return 2
        return catat_penjemputan(argv[argv.index("--json") + 1])
    if cmd == "indeks-pesan":
        return cmd_indeks_pesan()
    if cmd == "scoreboard":
        return cmd_scoreboard()
    if cmd == "registry":
        return cmd_registry()
    if cmd == "digest":
        return cmd_digest()
    if cmd == "all":
        cmd_check()
        cmd_registry()
        cmd_scoreboard()
        cmd_digest()
        cmd_indeks_pesan()
        return 0
    print(f"perintah tak dikenal: {cmd}")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
