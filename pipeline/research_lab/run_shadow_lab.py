#!/usr/bin/env python3
"""Runner laboratorium riset bayangan (WP-3, D172-G, R-DEV-12).

Delapan modul eksperimen bayangan hidup di folder ini, DI LUAR
code_manifest.json produksi salinan — kode belum-terbit tidak
boleh bercampur dengan manifes jalur sinkron. Runner ini:

- mode bawaan: memverifikasi kedelapan modul masih dapat diimpor
  dari lokasi barunya (jalur akar proyek ditambahkan ke sys.path
  agar impor saudara seperti ess_bayangan/periksa_pola/
  konformal_radar/stat_venv tetap terselesaikan dari akar proyek);
- mode ``--jalankan <nama>``: menjalankan fungsi main() modul
  yang diminta (eksperimen bayangan menulis substratnya sendiri
  ke docs/learning/, sama seperti sebelum dipindah).

Pemakaian:
    python3 research_lab/run_shadow_lab.py [--jalankan nama]
"""
import importlib
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parent
AKAR = LAB.parent
for _p in (str(LAB), str(AKAR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

MODUL_BAYANGAN = (
    "moment_bayangan", "tabpfn_bayangan",
    "konformal_geser_bayangan", "cusum_bayangan",
    "ebm_bayangan", "profil_bentuk", "pola_bayangan",
    "refleksi_usulan",
)


def verifikasi_impor():
    """Impor kedelapan modul; kembalikan [(nama, ok, catatan)]."""
    hasil = []
    for nama in MODUL_BAYANGAN:
        try:
            importlib.import_module(nama)
            hasil.append((nama, True, "impor OK"))
        except Exception as e:  # impor gagal = temuan, bukan lolos diam
            hasil.append((nama, False, f"impor GAGAL: {e}"))
    return hasil


def main():
    if "--jalankan" in sys.argv:
        nama = sys.argv[sys.argv.index("--jalankan") + 1]
        if nama not in MODUL_BAYANGAN:
            print(f"modul '{nama}' bukan modul laboratorium "
                  f"(pilihan: {', '.join(MODUL_BAYANGAN)})")
            return 2
        modul = importlib.import_module(nama)
        fn = getattr(modul, "main", None)
        if fn is None:
            print(f"modul '{nama}' tidak punya main()")
            return 2
        fn()
        return 0
    hasil = verifikasi_impor()
    for nama, ok, catatan in hasil:
        print(f"{'OK  ' if ok else 'GAGAL'} {nama}: {catatan}")
    lulus = sum(1 for _, ok, _ in hasil if ok)
    print(f"LABORATORIUM RISET: {lulus}/{len(hasil)} modul terimpor "
          f"dari research_lab/ (di luar code_manifest.json)")
    return 0 if lulus == len(hasil) else 1


if __name__ == "__main__":
    sys.exit(main())
