#!/usr/bin/env python3
"""Pecah keluaran monolitik export_shared_contracts.py ke pola pecahan
WP-5 (klien graphDataPart1/2/Multi + server sharedContractsPart1..6).

Dipakai D185-G untuk regenerasi kontrak sesudah pembaruan jangkar A2:
generator resmi TIDAK diubah (pembekuan WP-5) dan tidak menulis
langsung ke berkas pecahan — skrip ini hanya memecah keluaran
generator menurut batas pecahan yang sudah ada, tanpa mengubah isi.
Verifikasi: jalankan dengan keluaran lama -> diff terhadap berkas
pecahan saat ini harus KOSONG (klien identik byte-per-byte; server
hanya dibangkitkanPada yang memang cap waktu).

Diresmikan penutup D185-G sebagai perkakas proyek
(~/workspace/garmin_base_graph/pecah_kontrak.py, terdaftar manifes)
dengan satu perbaikan keamanan E-33: pecah_klien TIDAK PERNAH
menulis graphDataMulti.ts (berkas itu memuat isi bukan-generator:
batasJujur + RESEARCH_DATA + ROADMAP_DATA) — versi scratch masih
menulisnya dan akan menghapus isi tersebut.
"""
import json
import sys
from pathlib import Path


def _ambil_objek_json(teks, penanda_awal):
    i = teks.index(penanda_awal)
    j = teks.index("= {", i) + 2  # lewati anotasi tipe TS bila ada
    kedalaman = 0
    dalam_str = False
    lolos = False
    k = j
    while k < len(teks):
        c = teks[k]
        if dalam_str:
            if lolos:
                lolos = False
            elif c == "\\":
                lolos = True
            elif c == '"':
                dalam_str = False
        else:
            if c == '"':
                dalam_str = True
            elif c == "{":
                kedalaman += 1
            elif c == "}":
                kedalaman -= 1
                if kedalaman == 0:
                    mentah = teks[j:k + 1]
                    return json.loads(mentah), mentah
        k += 1
    raise ValueError("objek tidak tertutup")


def _dump_bagian(nama_const, kunci, sumber, akhir="} as const;\n",
                 kepala=None):
    sub = {k: sumber[k] for k in kunci}
    isi = json.dumps(sub, ensure_ascii=False, indent=1)
    baris = isi.splitlines()
    assert baris[0] == "{" and baris[-1] == "}"
    badan = "\n".join(baris[1:-1])
    return ((kepala or "") + f"export const {nama_const} = {{\n"
            + badan + "\n" + akhir)


def pecah_klien(mono: Path, keluar: Path):
    teks = mono.read_text(encoding="utf-8")
    graph, _ = _ambil_objek_json(teks, "export const GRAPH_DATA")
    multi, _ = _ambil_objek_json(teks, "export const MULTIAGEN_DATA")
    kunci_graph = list(graph.keys())
    pisah = kunci_graph.index("edges")
    p1 = _dump_bagian("GRAPH_DATA_PART1", kunci_graph[:pisah], graph,
                      kepala="// Potongan graph terbangkitkan (WP-5:"
                            " dipecah agar < 500 baris; isi identik).\n")
    p2 = _dump_bagian("GRAPH_DATA_PART2", kunci_graph[pisah:], graph,
                      kepala="// Potongan graph terbangkitkan (WP-5:"
                            " dipecah agar < 500 baris; isi identik).\n")
    # E-33 (penutup D185-G): graphDataMulti.ts TIDAK PERNAH ditulis
    # ulang di sini — berkas itu memuat isi BUKAN-generator yang
    # akan hilang bila ditimpa (kunci batasJujur pada
    # MULTIAGEN_DATA + RESEARCH_DATA + ROADMAP_DATA, dipulihkan
    # dari cadangan pra-v3). Skrip scratch D185-G Bagian 1 masih
    # menulisnya; promosi ini memperbaiki celah itu. Bila kunci
    # MULTIAGEN_DATA generator berubah, panggil _peringatan_multi
    # lewat stderr agar penggabungan manual dilakukan manusia.
    multi_lama = None
    jalur_multi = keluar / "graphDataMulti.ts"
    if jalur_multi.exists():
        multi_lama, _ = _ambil_objek_json(
            jalur_multi.read_text(encoding="utf-8"),
            "export const MULTIAGEN_DATA")
    if multi_lama is not None and list(multi_lama.keys()) != list(multi.keys()):
        print("PERINGATAN E-33: kunci MULTIAGEN_DATA generator "
              "berubah — graphDataMulti.ts TIDAK ditimpa; gabungkan "
              "manual (batasJujur + RESEARCH_DATA + ROADMAP_DATA "
              "wajib dipertahankan).", file=sys.stderr)
    (keluar / "graphDataPart1.ts").write_text(p1, encoding="utf-8")
    (keluar / "graphDataPart2.ts").write_text(p2, encoding="utf-8")
    return {"graph_keys": kunci_graph, "multi_keys": list(multi.keys()),
            "multi_ditulis": False}


def _kunci_berkas_bagian(path: Path):
    teks = path.read_text(encoding="utf-8")
    obj, _ = _ambil_objek_json(teks, "export const")
    return obj


def pecah_server(mono: Path, keluar: Path, pola: dict):
    teks = mono.read_text(encoding="utf-8")
    kontrak, _ = _ambil_objek_json(teks, "export const SHARED_CONTRACTS")
    kepala = ("// Potongan kontrak bersama terbangkitkan (WP-5:"
              " dipecah agar < 600 baris; isi identik).\n")
    for nama, (const, kunci) in pola.items():
        if "CEKANGKA" in const:
            sumber = kontrak["cekAngka"]
        elif "GRAPH" in const:
            sumber = kontrak["graph"]
        else:
            sumber = kontrak
        (keluar / nama).write_text(
            _dump_bagian(const, kunci, sumber, kepala=kepala),
            encoding="utf-8")
    return {"kontrak_keys": list(kontrak.keys())}


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "klien":
        print(json.dumps(pecah_klien(Path(sys.argv[2]), Path(sys.argv[3])),
                         ensure_ascii=False))
    elif mode == "server":
        ruang = Path(sys.argv[3])
        pola = {}
        for nama in ["sharedContractsPart1.ts", "sharedContractsPart2.ts",
                     "sharedContractsPart3.ts", "sharedContractsPart4.ts",
                     "sharedContractsPart5.ts", "sharedContractsPart6.ts"]:
            obj = _kunci_berkas_bagian(ruang / nama)
            teks = (ruang / nama).read_text(encoding="utf-8")
            const = teks.split("export const ")[1].split(" = ")[0]
            pola[nama] = (const, list(obj.keys()))
        print(json.dumps(pecah_server(Path(sys.argv[2]), ruang, pola),
                         ensure_ascii=False))
