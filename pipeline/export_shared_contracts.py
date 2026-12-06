#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generator Kontrak Bersama Python <-> Space — WP-2 (D171-G).

Satu-satunya sumber kebenaran untuk aturan yang dipakai BERSAMA
oleh pipeline Python dan Space Gayuh BioLab Graph kini diekspor
otomatis ke `shared_contracts.json`:

(a) peta LOGGER_KELAS_KE_PRESET (dari logger_konteks.py — modul
    pemilik taksonomi Logger) + daftar 13 preset lifeEvents
    (dari config.json, dibaca lewat berkas config mentah agar
    ekspor ini tidak menulis apa pun);
(b) aturan / leksikon / registri 54 sitasi pemeriksa
    "cek-angka v4" (dari cek_angka.py — modul pemilik pemeriksa);
(c) struktur graph/graph.yaml terbaru (diparse YAML, bukan
    disalin tangan) untuk menggantikan graphData.ts manual
    di client Space.

Space TIDAK memelihara salinan manual aturan-aturan ini:
server membaca kontrak ini lewat readGarminFile
("sharedContracts") dan client menerima graphData.ts yang
DIBANGKITKAN dari berkas ini (kepala "GENERATED").

Jalankan: python3 export_shared_contracts.py [--output PATH]
Deterministik kecuali cap waktu `dibangkitkanPada`.
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

AKAR = Path(__file__).resolve().parent
sys.path.insert(0, str(AKAR))

JKT = ZoneInfo("Asia/Jakarta")



def _ekspor_plugin():
    """Registri FeaturePlugin FP-01..FP-07 (WP-10, D169-G/D179-G):
    impor paket plugins mendaftarkan ketujuh plugin; ekspor
    metadata registri + kunci snapshot masing-masing."""
    import plugins as paket_plugin  # noqa: F401  (efek daftar)
    from feature_plugin import REGISTRI_PLUGIN
    kunci = {m.module_id: getattr(m, "snapshot_key", None)
             for m in paket_plugin.muat_semua()}
    daftar = []
    for entri in REGISTRI_PLUGIN.daftar_semua():
        e = dict(entri)
        e["kunciSnapshot"] = kunci.get(e.get("module_id"))
        daftar.append(e)
    return {"jumlah": len(daftar), "daftar": daftar}


def bangun_kontrak():
    import cek_angka as ca
    import logger_konteks as lk

    cfg = json.loads((AKAR / "config.json").read_text(encoding="utf-8"))
    preset = (cfg.get("lifeEvents") or {}).get("preset") or []

    try:
        import yaml
        graph_doc = yaml.safe_load(
            (AKAR / "graph" / "graph.yaml").read_text(encoding="utf-8"))
        graph = graph_doc.get("graph") or {}
    except Exception as e:  # gagal-tertutup: ekspor tanpa graph = galat
        raise RuntimeError(f"graph/graph.yaml tidak terparse: {e}") from e

    registri = ca.bangun_registri_sitasi()
    agen_reg = json.loads((AKAR / "agents.json").read_text(
        encoding="utf-8"))
    kontrak = {
        "versiKontrak": 1,
        "dibangkitkanPada": datetime.now(JKT).isoformat(),
        "sumber": {
            "petaLogger": "logger_konteks.py KELAS_KE_PRESET",
            "preset": "config.json lifeEvents.preset",
            "cekAngka": "cek_angka.py (cek-angka v4)",
            "graph": "graph/graph.yaml",
        },
        "logger": {
            "kelasKePreset": {
                k: list(v) for k, v in lk.KELAS_KE_PRESET.items()},
            "jenjangKelas": dict(lk.JENJANG_KELAS),
            "preset": preset,
            "jumlahPreset": len(preset),
        },
        "cekAngka": {
            "versi": ca.VERSI_PEMERIKSA,
            "maksKarakter": ca.MAKS_KARAKTER,
            "maksAngka": ca.MAKS_ANGKA,
            "leksikon": [[pola, nama] for pola, nama in ca.LEKSIKON],
            "kataRekor": list(ca.KATA_REKOR),
            "kandidatArah": list(ca.KANDIDAT_ARAH),
            "kataPerbandingan": list(ca.KATA_PERBANDINGAN),
            "pasanganArahP": [list(x) for x in ca.PASANGAN_ARAH_P],
            "kataNegasiSitasi": list(ca.KATA_NEGASI_SITASI),
            "penandaKlaimLiteratur": list(ca.PENANDA_KLAIM_LITERATUR),
            "konsepSitasi": dict(ca.KONSEP_SITASI),
            "teksArahMelenceng": ca.TEKS_ARAH_MELENCENG,
            "teksSitasiDitahan": ca.TEKS_SITASI_DITAHAN,
            "registriSitasi": registri,
            "jumlahSitasi": len(registri),
        },
        "graph": graph,
        "plugins": _ekspor_plugin(),
        # Registri agen (agents.json) — sumber MULTIAGEN_DATA
        # klien; tambahan di luar tiga isi mandat WP-2 agar
        # graphData.ts dapat dibangkitkan utuh dari kontrak ini.
        "agenRegistri": agen_reg,
    }
    return kontrak


# ---------- Pembangkit TS dari kontrak (WP-2) ----------

def _ts_json(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1)


def bangun_graph_data_ts(kontrak):
    """client/src/graphData.ts DIBANGKITKAN dari kontrak ini:
    GRAPH_DATA dari graph/graph.yaml, MULTIAGEN_DATA dari
    layer_multiagen graph.yaml + registri agents.json.
    RESEARCH_DATA & ROADMAP_DATA TIDAK lagi di berkas ini —
    keduanya bukan isi kontrak bersama (dipindah apa adanya ke
    client/src/researchRoadmapData.ts oleh WP-2)."""
    g = kontrak["graph"] or {}
    lm = g.get("layer_multiagen") or {}
    reg = kontrak.get("agenRegistri") or {}
    graph_data = {
        "id": g.get("id"), "versi": g.get("versi"),
        "tanggal": g.get("tanggal"),
        "riwayatVersi": g.get("riwayat_versi"),
        "sumberSalinan": g.get("sumber_salinan") or {},
        "tujuan": g.get("tujuan"), "mode": g.get("mode"),
        "batas": g.get("batas") or {},
        "anchors": g.get("anchors") or [],
        "nodes": g.get("nodes") or [],
        "edges": g.get("edges") or [],
        "tanpaEdge": g.get("tanpa_edge") or [],
        "rencanaGabung": g.get("rencana_gabung") or {},
        "temuan": g.get("temuan_kesesuaian_ringkas") or [],
    }
    agen = []
    catatan_agen = {a.get("id"): a.get("catatan")
                    for a in (lm.get("agen") or [])}
    for a in reg.get("agents") or []:
        entri = {
            "id": a.get("id"), "nama": a.get("nama"),
            "peranGraph": a.get("peran_graph"),
            "jenis": a.get("jenis"),
            "wilayahKerja": a.get("wilayah_kerja"),
            "nodeGraph": a.get("node_graph") or [],
        }
        if catatan_agen.get(a.get("id")):
            entri["catatan"] = catatan_agen[a.get("id")]
        agen.append(entri)
    comms_reg = reg.get("comms") or {}
    pipelines = []
    for baris in lm.get("pipeline_multiagen") or []:
        nama, _, alur = str(baris).partition(": ")
        pipelines.append({"nama": nama, "alur": alur})
    multi = {
        "versiLayer": lm.get("versi_layer"),
        "dokumenSistem": lm.get("dokumen_sistem"),
        "registriAgen": lm.get("registri_agen"),
        "cakupanNode": lm.get("cakupan_node"),
        "agen": agen,
        "comms": {
            "amplop": comms_reg.get("amplop"),
            "jenisPesan": comms_reg.get("jenis_pesan") or [],
            "maksHop": comms_reg.get("maks_hop"),
            "aturan": comms_reg.get("aturan") or [],
        },
        "pipelines": pipelines,
    }
    header = (
        "// GENERATED — JANGAN EDIT MANUAL.\n"
        "// Dibangkitkan oleh garmin_base_graph/export_shared_contracts.py\n"
        "// dari shared_contracts.json (sumber: graph/graph.yaml +\n"
        "// agents.json pipeline). Bangkitkan ulang dengan:\n"
        "//   python3 export_shared_contracts.py --space-client <path ini>\n"
        "// RESEARCH_DATA & ROADMAP_DATA hidup di\n"
        "// ./researchRoadmapData.ts (bukan isi kontrak bersama).\n")
    return (
        header
        + "export interface GraphNode { id: string; peran: string;"
          " peran_tambahan?: string[]; jenis: string; tugas: string;"
          " input?: string; output?: string; wilayah_kerja?: string;"
          " catatan?: string }\n"
        + "export interface GraphEdge { dari: string | string[];"
          " ke: string; jenis: string; mengangkut: string;"
          " maks_putaran?: number }\n"
        + "export interface GraphAnchor { id: string; nama: string;"
          " isi: string; dapat_diubah_oleh_agen: boolean }\n"
        + "export const GRAPH_DATA: {\n"
          "  id: string; versi: string; tanggal: string;"
          " riwayatVersi: string;\n"
          "  sumberSalinan: Record<string, string>;\n"
          "  tujuan: string; mode: string;\n"
          "  batas: Record<string, unknown>;\n"
          "  anchors: GraphAnchor[]; nodes: GraphNode[];"
          " edges: GraphEdge[];\n"
          "  tanpaEdge: string[]; rencanaGabung: Record<string, string>;"
          " temuan: string[];\n"
          "} = " + _ts_json(graph_data) + ";\n\n"
        + "export interface MultiAgent { id: string; nama: string;"
          " peranGraph: string; jenis: string; wilayahKerja: string;"
          " nodeGraph: string[]; catatan?: string }\n"
        + "export const MULTIAGEN_DATA: {\n"
          "  versiLayer: string; dokumenSistem: string;"
          " registriAgen: string; cakupanNode: string;"
          " batasJujur?: string;\n"
          "  agen: MultiAgent[];\n"
          "  comms: { amplop: string; jenisPesan: string[];"
          " maksHop: number; aturan: string[] };\n"
          "  pipelines: { nama: string; alur: string }[];\n"
          "} = " + _ts_json(multi) + ";\n")


def bangun_shared_contracts_ts(kontrak):
    """server/src/sharedContracts.ts DIBANGKITKAN dari kontrak
    ini — pemeriksa server Space mengonsumsi aturan cek-angka
    v4 dari ekspor ini, bukan salinan manual."""
    header = (
        "// GENERATED — JANGAN EDIT MANUAL.\n"
        "// Dibangkitkan oleh garmin_base_graph/export_shared_contracts.py\n"
        "// dari shared_contracts.json. Bangkitkan ulang dengan:\n"
        "//   python3 export_shared_contracts.py --space-server <path ini>\n")
    return (header
            + "export const SHARED_CONTRACTS = "
            + _ts_json(kontrak) + " as const;\n")

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output", default=str(AKAR / "shared_contracts.json"))
    ap.add_argument("--space-client", default=None,
                    help="tulis graphData.ts terbangkitkan ke path ini")
    ap.add_argument("--space-server", default=None,
                    help="tulis sharedContracts.ts terbangkitkan ke path ini")
    args = ap.parse_args(argv)
    kontrak = bangun_kontrak()
    out = Path(args.output)
    out.write_text(json.dumps(kontrak, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    if args.space_client:
        Path(args.space_client).write_text(
            bangun_graph_data_ts(kontrak), encoding="utf-8")
    if args.space_server:
        Path(args.space_server).write_text(
            bangun_shared_contracts_ts(kontrak), encoding="utf-8")
    print(json.dumps({
        "ok": True, "berkas": str(out),
        "versiPemeriksa": kontrak["cekAngka"]["versi"],
        "jumlahPreset": kontrak["logger"]["jumlahPreset"],
        "jumlahKelas": len(kontrak["logger"]["kelasKePreset"]),
        "jumlahSitasi": kontrak["cekAngka"]["jumlahSitasi"],
        "graphVersi": (kontrak["graph"] or {}).get("versi"),
        "graphNode": len((kontrak["graph"] or {}).get("nodes") or []),
        "graphEdge": len((kontrak["graph"] or {}).get("edges") or []),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
