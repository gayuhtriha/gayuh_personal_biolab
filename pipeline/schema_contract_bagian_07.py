# Bagian 07 dari modul schema_contract - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade schema_contract.py ke dalam ruang nama modul
# schema_contract, persis seperti sebelum penguraian. Jangan diimpor langsung.


def validate_snapshot(payload, tests_results=None, mode="auto"):
    """Validasi payload snapshot terhadap kontrak. Mengembalikan
    daftar pelanggaran; kosong = lulus."""
    out = []
    if not isinstance(payload, dict):
        return ["payload snapshot bukan objek JSON"]
    # Versi kontrak efektif: 0 = legacy (0.6a), 1 = 0.6b, 2 = 0.7,
    # 3 = 0.8, 4 = 0.9, 5 = 0.9b, 6 = v1.0, 7 = v1.0.1 + 0.10,
    # 8 = WP-3 (D172-G), 9 = D184-G Bagian 1 (blok `perangkat`),
    # 10 = D189-G Bagian 3a (blok `petaPanasDetakJam`).
    if mode == "auto":
        sv_raw = payload.get("schemaVersion")
        ver = sv_raw if sv_raw in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10) \
            else 0
    elif mode == "legacy":
        ver = 0
    else:  # "full" = kontrak terbaru (WP-3; D184-G; D189-G)
        ver = 10
    full = ver >= 1
    _wp5_h01 = _bantuan_validate_snapshot_01(full, out, payload, ver)
    if _wp5_h01[0] is not _BANTUAN_TIDAK_TERIKAT:
        pt = _wp5_h01[0]
    _bantuan_validate_snapshot_02(ver, out, payload)
    _bantuan_validate_snapshot_03(ver, out, payload)
    _bantuan_validate_snapshot_04(ver, out, payload)
    _bantuan_validate_snapshot_05(payload, out)
    _bantuan_validate_snapshot_06(payload, out, tests_results, ver)
    return out
