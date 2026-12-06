# Bagian 03 dari modul learning_cycle - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade learning_cycle.py ke dalam ruang nama modul
# learning_cycle, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _parse_amplop():
    """Kumpulkan amplop pesan dari dokumen ronde. Mengembalikan
    dict id -> {dari, ke, jenis, topik, batas, sumber,
    rentang_baris (indeks baris amplop di berkas sumber)}."""
    import re
    rx = _regex_pesan()
    hasil = {}

    def catat(pid, env):
        if pid not in hasil:
            hasil[pid] = env

    for berkas in _berkas_sumber_pesan():
        try:
            baris = berkas.read_text(
                encoding="utf-8").splitlines()
        except Exception:
            continue
        rel = str(berkas.relative_to(HERE))
        i = 0
        while i < len(baris):
            ln = baris[i]
            env = None
            # Bentuk A: baris ID sendiri + medan sesudahnya
            m = re.fullmatch(
                r"MSG-GBG-(\d{8})-(\d{3}|[A-Z][A-Z0-9]*-?\d+)",
                ln.strip())
            if m:
                pid = f"MSG-GBG-{m.group(1)}-{m.group(2)}"
                env = {"dari": "", "ke": "", "jenis": "",
                       "topik": "", "batas": "", "ref": "",
                       "sumber": rel, "baris": (i, i)}
                j = i + 1
                while j < min(i + 10, len(baris)):
                    mm = re.match(
                        r"(DARI|KE|JENIS|TOPIK|PRIORITAS|"
                        r"BATAS TANGGAPAN|REF):\s*(.*)", baris[j])
                    if mm:
                        kunci = {"DARI": "dari", "KE": "ke",
                                 "JENIS": "jenis", "TOPIK": "topik",
                                 "BATAS TANGGAPAN": "batas",
                                 "REF": "ref"}.get(mm.group(1))
                        if kunci:
                            env[kunci] = mm.group(2).strip()
                        env["baris"] = (i, j)
                    j += 1
                if not env["dari"]:
                    env = None
            # Bentuk B: PESAN AGEN | ID: ... | REF: ...
            if env is None:
                m2 = re.search(
                    r"PESAN AGEN \| ID: (MSG-GBG-[0-9A-Z\-]+)"
                    r"(?: \| REF: (\S+))?", ln)
                if m2 and rx.fullmatch(m2.group(1)):
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "",
                           "ref": (m2.group(2) or "").rstrip("|"),
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 10, len(baris)):
                        mm = re.match(
                            r"(DARI|KE|JENIS|TOPIK|PRIORITAS|"
                            r"BATAS TANGGAPAN):\s*(.*)", baris[j])
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "JENIS": "jenis",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci:
                                env[kunci] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        j += 1
            # Bentuk C: satu baris pipa
            if env is None:
                m3 = re.search(
                    r"(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*-?\d+))"
                    r" \| DARI: ([^|]+) \| KE: ([^|]+) \| JENIS: "
                    r"([^|]+) \| TOPIK: ([^|]+)", ln)
                if m3:
                    env = {"dari": m3.group(2).strip(),
                           "ke": m3.group(3).strip(),
                           "jenis": m3.group(4).strip(),
                           "topik": m3.group(5).strip(),
                           "batas": "", "ref": "", "sumber": rel,
                           "baris": (i, i)}
            # Bentuk E: baris ringkas "**ID** · DARI: ... ·
            # KE: ... · JENIS: ... · TOPIK: ..."
            if env is None:
                m5 = re.search(
                    r"\*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+))\*\* · (DARI: .*)", ln)
                if m5:
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    for seg in m5.group(2).split(" · "):
                        mm = re.match(
                            r"(DARI|KE|JENIS|TOPIK|PRIORITAS|"
                            r"BATAS TANGGAPAN):\s*(.*)", seg)
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "JENIS": "jenis",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci:
                                env[kunci] = mm.group(2).strip()
            # Bentuk F: buletin ringkas multi-baris
            # "- **ID** · DARI x · KE y · JENIS z · TOPIK w ..."
            if env is None:
                m6 = re.match(
                    r"- \*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+))\*\* · (.*)", ln)
                if m6:
                    gabung = m6.group(2)
                    j = i + 1
                    while j < len(baris) and baris[j].startswith(
                            "  ") and baris[j].strip():
                        gabung += " " + baris[j].strip()
                        j += 1
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, j - 1)}
                    for seg in gabung.split(" · "):
                        mm = re.match(
                            r"(DARI|KE|JENIS|TOPIK|BATAS "
                            r"TANGGAPAN):?\s+(.*)", seg)
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "JENIS": "jenis",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci and not env[kunci]:
                                env[kunci] = mm.group(2).strip()
            # Bentuk G: judul "**ID — JENIS**" + buletin medan
            if env is None:
                m7 = re.match(
                    r"\*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) — ([A-Z_ +]+)\*\*", ln)
                if m7:
                    env = {"dari": "", "ke": "",
                           "jenis": m7.group(2).strip(),
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 10, len(baris)):
                        mm = re.match(
                            r"- (DARI|KE|TOPIK|BATAS "
                            r"TANGGAPAN):\s*(.*)", baris[j])
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci:
                                env[kunci] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        j += 1
            # Bentuk I: judul "### MSG-GBG-..." + buletin medan
            if env is None:
                m8 = re.fullmatch(
                    r"#{2,4} (MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+))", ln.strip())
                if m8:
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 12, len(baris)):
                        if j > i and re.match(
                                r"#{2,4} MSG-GBG-", baris[j]):
                            break
                        for seg in baris[j].split(" · "):
                            mm = re.match(
                                r"-?\s*(DARI|KE|JENIS|TOPIK|"
                                r"BATAS TANGGAPAN):\s*(.*)", seg)
                            if mm:
                                kunci = {
                                    "DARI": "dari", "KE": "ke",
                                    "JENIS": "jenis",
                                    "TOPIK": "topik",
                                    "BATAS TANGGAPAN":
                                    "batas"}.get(mm.group(1))
                                if kunci and not env[kunci]:
                                    env[kunci] = mm.group(
                                        2).strip()
                                env["baris"] = (i, j)
                        j += 1
            # Bentuk H: "- MSG-GBG-... — DARI x KE y, JENIS z,
            # TOPIK w ..." (membungkus beberapa baris)
            if env is None:
                m9 = re.match(
                    r"- (MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) — DARI (.*)", ln)
                if m9:
                    gabung = m9.group(2)
                    j = i + 1
                    while j < len(baris) and baris[j].startswith(
                            "  ") and baris[j].strip():
                        gabung += " " + baris[j].strip()
                        j += 1
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, j - 1)}
                    mm = re.match(
                        r"(.*?) KE ([^,]+),\s*JENIS ([^,]+),?\s*"
                        r"TOPIK ([^:]+):", gabung)
                    if mm:
                        env["dari"] = mm.group(1).strip()
                        env["ke"] = mm.group(2).strip()
                        env["jenis"] = mm.group(3).strip()
                        env["topik"] = mm.group(4).strip()
                    else:
                        env["dari"] = gabung[:60]
            # Bentuk J: judul "### ID — Dari → Ke (topik)"
            if env is None:
                m10 = re.fullmatch(
                    r"#{2,4} (MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) — (.+?) → ([^(]+?)(?: \((.*)\))?",
                    ln.strip())
                if m10:
                    env = {"dari": m10.group(2).strip(),
                           "ke": m10.group(3).strip(),
                           "jenis": "", "topik":
                           (m10.group(4) or "").strip(),
                           "batas": "", "ref": "", "sumber": rel,
                           "baris": (i, i)}
            # Bentuk K: judul "### ID · JENIS · dari → ke"
            if env is None:
                m11 = re.fullmatch(
                    r"#{2,4} (MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) · ([A-Z_ +]+) · (.+?) → (.+)",
                    ln.strip())
                if m11:
                    env = {"dari": m11.group(3).strip(),
                           "ke": m11.group(4).strip(),
                           "jenis": m11.group(2).strip(),
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
            # Bentuk M: baris "**ID**" sendiri + buletin medan
            if env is None:
                m12 = re.fullmatch(
                    r"\*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+))\*\*", ln.strip())
                if m12:
                    env = {"dari": "", "ke": "", "jenis": "",
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 12, len(baris)):
                        mm = re.match(
                            r"- (DARI|KE|JENIS|TOPIK|BATAS "
                            r"TANGGAPAN):\s*(.*)", baris[j])
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "JENIS": "jenis",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci and not env[kunci]:
                                env[kunci] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        j += 1
            # Bentuk N: "**ID — Dari → Ke**" + baris "**Jenis:**"
            if env is None:
                m13 = re.fullmatch(
                    r"\*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) — (.+?) → (.+?)\*\*", ln.strip())
                if m13:
                    env = {"dari": m13.group(2).strip(),
                           "ke": m13.group(3).strip(),
                           "jenis": "", "topik": "", "batas": "",
                           "ref": "", "sumber": rel,
                           "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 8, len(baris)):
                        mm = re.match(
                            r"\*\*(Jenis|Topik):\*\*\s*(.*)",
                            baris[j])
                        if mm:
                            env["jenis" if mm.group(1) == "Jenis"
                                else "topik"] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        j += 1
            # Bentuk L: judul polos "## ID — JENIS" + buletin
            if env is None:
                m14 = re.fullmatch(
                    r"#{2,4} (MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+)) — ([A-Z_ +/]+)", ln.strip())
                if m14:
                    env = {"dari": "", "ke": "",
                           "jenis": m14.group(2).strip(),
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 10, len(baris)):
                        mm = re.match(
                            r"- (DARI|KE|TOPIK|BATAS "
                            r"TANGGAPAN):\s*(.*)", baris[j])
                        if mm:
                            kunci = {"DARI": "dari", "KE": "ke",
                                     "TOPIK": "topik",
                                     "BATAS TANGGAPAN":
                                     "batas"}.get(mm.group(1))
                            if kunci and not env[kunci]:
                                env[kunci] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        j += 1
            # Bentuk D: header dokumen ronde "**ID** · Jenis: ..."
            if env is None:
                m4 = re.search(
                    r"\*\*(MSG-GBG-\d{8}-(?:\d{3}|[A-Z][A-Z0-9]*"
                    r"-?\d+))\*\* · Jenis: ([^|\n]+)", ln)
                if m4:
                    env = {"dari": "", "ke": "",
                           "jenis": m4.group(2).strip(),
                           "topik": "", "batas": "", "ref": "",
                           "sumber": rel, "baris": (i, i)}
                    j = i + 1
                    while j < min(i + 6, len(baris)):
                        mm = re.match(r"(Dari|Ke):\s*(.*)", baris[j])
                        if mm:
                            env["dari" if mm.group(1) == "Dari"
                                else "ke"] = mm.group(2).strip()
                            env["baris"] = (i, j)
                        if baris[j].startswith("Perintah:"):
                            env["topik"] = baris[j][
                                len("Perintah:"):].strip()[:80]
                        j += 1
            if env is not None:
                pid = rx.search(ln)
                kunci_id = env.get("id") or (
                    f"MSG-GBG-{m.group(1)}-{m.group(2)}" if m else
                    None)
                # ID kanonis diambil dari baris pemicu
                mm_id = rx.search(ln)
                if mm_id:
                    catat(mm_id.group(0), env)
                i = env["baris"][1] + 1
                continue
            i += 1
    return hasil


def _turunkan_tanggapan(pesan, korpus):
    """Turunkan status tanggapan tiap pesan dari rujukan
    korpus. Mengembalikan dict id -> (status, keterangan)."""
    import re
    rentang = []
    for teks in korpus.values():
        for m in re.finditer(
                r"MSG-GBG-(\d{8})-(\d{3})\s*(?:\.\.|s\.d\.)\s*"
                r"(\d{3})", teks):
            rentang.append((m.group(1), int(m.group(2)),
                            int(m.group(3))))
    refs = {}
    for pid, env in pesan.items():
        r = (env.get("ref") or "").strip()
        if r and r != "-":
            refs.setdefault(r, []).append(pid)
    # teks per berkas dengan blok amplop sendiri disamarkan
    tersamar = {}
    for nama, teks in korpus.items():
        tersamar[nama] = teks
    for pid, env in pesan.items():
        sumber = env["sumber"]
        if sumber in tersamar:
            baris = tersamar[sumber].splitlines()
            a, b = env["baris"]
            for k in range(max(0, a), min(len(baris), b + 1)):
                baris[k] = baris[k].replace(pid, "«ID-INI»")
            tersamar[sumber] = "\n".join(baris)
    hasil = {}
    for pid, env in pesan.items():
        if pid in refs:
            hasil[pid] = ("ditanggapi",
                          f"REF eksplisit dari {refs[pid][0]}")
            continue
        ketemu = [nama for nama, teks in tersamar.items()
                  if pid in teks]
        if ketemu:
            hasil[pid] = ("ditanggapi",
                          "disitir di " + ", ".join(
                              sorted(ketemu)[:3]))
            continue
        m = _regex_pesan().fullmatch(pid)
        tercakup = False
        if m and m.group(2).isdigit():
            n = int(m.group(2))
            tercakup = any(
                tgl == m.group(1) and lo <= n <= hi
                for tgl, lo, hi in rentang)
        if tercakup:
            hasil[pid] = ("ditanggapi",
                          "tercakup sitasi rentang di korpus")
        else:
            hasil[pid] = ("belum tercatat",
                          "tidak ditemukan rujukan tanggapan")
    return hasil


def _pesan_terlambat(pesan, tanggapan):
    """Pesan teralamat berjenis meminta-tindakan yang melewati
    satu siklus kerja (ada run/pesan bertanggal lebih baru)
    tanpa tanggapan tercatat."""
    runs = _load_runs()
    tanggal_run = [r.get("tanggal") for r in runs
                   if r.get("tanggal")]
    tanggal_pesan = []
    for pid in pesan:
        m = _regex_pesan().fullmatch(pid)
        if m:
            d = m.group(1)
            tanggal_pesan.append(
                f"{d[:4]}-{d[4:6]}-{d[6:8]}")
    semua_tanggal = tanggal_run + tanggal_pesan
    terlambat = []
    for pid, env in sorted(pesan.items()):
        if tanggapan.get(pid, ("",))[0] != "belum tercatat":
            continue
        ke = (env.get("ke") or "").strip()
        if not ke or ke.lower().startswith("broadcast") \
                or ke.lower().startswith("semua agen"):
            continue
        jenis = (env.get("jenis") or "").upper()
        if not any(j in jenis for j in (
                "PROPOSAL", "PROBLEM_REPORT", "HELP_REQUEST",
                "DECISION_NEEDED")):
            continue
        m = _regex_pesan().fullmatch(pid)
        if not m:
            continue
        d = m.group(1)
        tgl = f"{d[:4]}-{d[4:6]}-{d[6:8]}"
        if any(t > tgl for t in semua_tanggal):
            terlambat.append(pid)
    return terlambat
