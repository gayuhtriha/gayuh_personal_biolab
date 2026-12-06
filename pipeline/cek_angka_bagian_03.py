# Bagian 03 dari modul cek_angka - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade cek_angka.py ke dalam ruang nama modul
# cek_angka, persis seperti sebelum penguraian. Jangan diimpor langsung.


def indeks_dari_konteks_chat(konteks):
    """Indeks tambahan dari berkas konteks chat (chat_context):
    kolom indeksHarian diperluas (langkah, Body Battery maks,
    respirasi untuk semua tanggal) -> {(metrik, tanggal):
    (nilai, 'konteksChat.indeksHarian')}. Menutup batas cakupan
    tanggal lama pemeriksa versi 1 untuk metrik-metrik itu.
    Usulan 082 (D95-G): baris analisisOlahraga.terbaru ikut
    diindeks untuk metrik beban_aktivitas per tanggal aktivitas
    -> (nilai, 'konteksChat.analisisOlahraga'); fakta malam
    sesudahnya pada baris yang sama TIDAK diindeks ulang di
    sini karena nilai tidur/HRV tanggal berikutnya sudah
    tertelusur lewat indeksHarian dari sumber harian yang sama."""
    idx = {}
    teks = (konteks or {}).get("indeksHarian") or ""
    kolom = ["hrv", "rhr", "tidur_jam", "skor_tidur", "stres",
             "langkah", "bb_maks", "respirasi_tidur"]
    for baris in teks.splitlines()[1:]:
        sel = baris.split("|")
        if len(sel) < 9:
            continue
        tgl = sel[0].strip()
        for i, metrik in enumerate(kolom, start=1):
            mentah = sel[i].strip()
            if mentah in ("", "-"):
                continue
            try:
                idx[(metrik, tgl)] = (
                    float(mentah.replace(",", ".")),
                    "konteksChat.indeksHarian")
            except ValueError:
                continue
    ao = (konteks or {}).get("analisisOlahraga") or {}
    for baris in (ao.get("terbaru") or "").splitlines()[1:]:
        sel = baris.split("|")
        if len(sel) < 3:
            continue
        mentah = sel[2].strip()
        if mentah in ("", "-"):
            continue
        try:
            idx[("beban_aktivitas", sel[0].strip())] = (
                float(mentah.replace(",", ".")),
                "konteksChat.analisisOlahraga")
        except ValueError:
            continue
    # WP-2 v4: pola keluarga P dari blok penghubungKejadian
    # konteks chat (dict pola: id/kutipan/kekuatan/jumlahPasangan)
    # -> indeks yang sama dengan bangun_indeks dari snapshot.
    blok_p_ctx = (konteks or {}).get("penghubungKejadian") or {}
    for p in blok_p_ctx.get("pola") or []:
        if not isinstance(p, dict):
            continue
        pid = p.get("id")
        if not pid:
            continue
        if p.get("kekuatan") is not None:
            try:
                _rho_p = float(p["kekuatan"])
                idx[("kekuatan_pola", f"pola:{pid}")] = (
                    abs(_rho_p), "konteksChat.penghubungKejadian")
                idx[("kekuatan_pola_tanda", f"pola:{pid}")] = (
                    _rho_p, "konteksChat.penghubungKejadian")
            except (TypeError, ValueError):
                pass
        if p.get("jumlahPasangan") is not None:
            try:
                idx[("pasangan_pola", f"pola:{pid}")] = (
                    float(p["jumlahPasangan"]),
                    "konteksChat.penghubungKejadian")
            except (TypeError, ValueError):
                pass
        arah = _arah_p_dari_kalimat(p.get("kutipan") or "")
        if arah is not None:
            idx[("arah_pola_p_kode", f"pola:{pid}")] = (
                float(arah[0]), "konteksChat.penghubungKejadian")
            idx[("arah_pola_p_tanda", f"pola:{pid}")] = (
                float(arah[1]), "konteksChat.penghubungKejadian")
    # SI-24 (D140-G): tabel polaWawasanRingkas konteks chat
    # (baris ID|RHO|N|LABEL sesudah dua baris kepala) -> indeks
    # pola yang sama dengan bangun_indeks dari blok snapshot.
    teks_w = (konteks or {}).get("polaWawasanRingkas") or ""
    for baris in teks_w.splitlines()[2:]:
        sel = baris.split("|")
        if len(sel) < 4:
            continue
        pid = sel[0].strip()
        try:
            _rho_w = float(sel[1].strip().replace("\u2212", "-").replace(",", "."))
            idx[("kekuatan_pola", f"pola:{pid}")] = (
                abs(_rho_w), "konteksChat.polaWawasanRingkas")
            # SI-34 (D150-G): nilai bertanda untuk arah.
            idx[("kekuatan_pola_tanda", f"pola:{pid}")] = (
                _rho_w, "konteksChat.polaWawasanRingkas")
        except ValueError:
            pass
        try:
            idx[("pasangan_pola", f"pola:{pid}")] = (
                float(sel[2].strip()),
                "konteksChat.polaWawasanRingkas")
        except ValueError:
            pass
    # WP-9 (D179-G): baris statusPlugin membawa angka headline
    # FP-01 (SRI) & FP-02 (jeda pendinginan) — daftarkan
    # sebagai sumber terverifikasi konteks, berkunci tanggal
    # terbit konteks (generatedForDate) & 'kebiasaan'.
    tgl_ctx = (konteks or {}).get("generatedForDate")
    for baris in (konteks or {}).get("statusPlugin") or []:
        teks_b = str(baris)
        m_sri = re.search(r"\bSRI\s+([\d.,]+)", teks_b)
        if m_sri and tgl_ctx:
            try:
                _v = float(m_sri.group(1).replace(",", "."))
                idx[("sri", tgl_ctx)] = (
                    _v, "konteksChat.statusPlugin")
                idx[("sri", "kebiasaan")] = (
                    _v, "konteksChat.statusPlugin")
            except ValueError:
                pass
        m_lag = re.search(
            r"jeda pendinginan terakhir\s+([\d.,]+)", teks_b)
        if m_lag:
            try:
                idx[("lag_pendinginan", "kebiasaan")] = (
                    float(m_lag.group(1).replace(",", ".")),
                    "konteksChat.statusPlugin")
            except ValueError:
                pass
    return idx


def _lab_tercatat(snap, metrik_lab):
    """Nilai lab dari healthRecords bila parameternya tercatat;
    None bila tidak ada. healthRecords kosong -> selalu None.
    WP-9: tanda hubung dinormalisasi ke spasi di kedua sisi
    agar 'hs-crp' (catatan) bertemu 'hs crp' (kunci leksikon)."""
    kunci = metrik_lab.split(":", 1)[1].replace("_", " ") \
        .replace("-", " ")
    for r in (snap.get("healthRecords") or {}).get("records") or []:
        param = str(r.get("parameter") or "").lower().replace(
            "-", " ")
        if kunci in param or param in kunci:
            nilai = r.get("nilai")
            if nilai is None:
                nilai = r.get("value")
            try:
                return float(nilai)
            except (TypeError, ValueError):
                return None
    return None


# ---------------------------------------------------------------- inti
def _resolusi_kunci(klausa, kalimat, tanggal_acuan):
    """Tentukan kunci indeks untuk klausa: tanggal ISO, atau
    'bulan:YYYY-MM', atau 'kebiasaan', atau None. Tanggal
    eksplisit di klausa menang; lalu tanggal kalimat; lalu kata
    relatif terhadap tanggal terbit snapshot; lalu bulan; lalu
    kata kebiasaan."""
    m = POLA_TANGGAL.search(klausa) or POLA_TANGGAL.search(kalimat)
    if m:
        return _iso_dari(m), ("tanggal", m)
    m = POLA_ISO.search(klausa) or POLA_ISO.search(kalimat)
    if m:
        return m.group(0), ("iso", m)
    rendah_k = klausa.lower()
    rendah_s = kalimat.lower()
    gab = rendah_k + " " + rendah_s
    if tanggal_acuan is not None:
        if "kemarin" in gab:
            return (tanggal_acuan - timedelta(days=1)).isoformat(), \
                ("relatif", None)
        if "besok" in gab:
            return (tanggal_acuan + timedelta(days=1)).isoformat(), \
                ("relatif", None)
        if ("hari ini" in gab or "semalam" in gab
                or "tadi malam" in gab or "malam ini" in gab):
            return tanggal_acuan.isoformat(), ("relatif", None)
    mb = POLA_BULAN.search(klausa) or POLA_BULAN.search(kalimat)
    if mb:
        return (f"bulan:{int(mb.group(2)):04d}-"
                f"{BULAN_ID[mb.group(1).lower()]:02d}"), ("bulan", mb)
    if ("biasanya" in gab or "kebiasaan" in gab
            or "pada umumnya" in gab):
        return "kebiasaan", ("kebiasaan", None)
    return None, (None, None)


def _rentang_tanggal(teks):
    """Rentang karakter yang merupakan bagian tanggal (agar
    angka di dalamnya tidak diperiksa sebagai klaim)."""
    rentang = []
    for pola in (POLA_TANGGAL, POLA_ISO):
        for m in pola.finditer(teks):
            rentang.append((m.start(), m.end()))
    return rentang


def _di_dalam(pos, rentang):
    return any(a <= pos < b for a, b in rentang)
