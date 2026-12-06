// GENERATED — JANGAN EDIT MANUAL.
// Dibangkitkan oleh garmin_base_graph/export_shared_contracts.py
// dari shared_contracts.json (sumber: graph/graph.yaml +
// agents.json pipeline). Bangkitkan ulang dengan:
//   python3 export_shared_contracts.py --space-client <path ini>
// RESEARCH_DATA & ROADMAP_DATA hidup di
// ./researchRoadmapData.ts (bukan isi kontrak bersama).
export interface GraphNode { id: string; peran: string; peran_tambahan?: string[]; jenis: string; tugas: string; input?: string; output?: string; wilayah_kerja?: string; catatan?: string }
export interface GraphEdge { dari: string | string[]; ke: string; jenis: string; mengangkut: string; maks_putaran?: number }
export interface GraphAnchor { id: string; nama: string; isi: string; dapat_diubah_oleh_agen: boolean }
import { GRAPH_DATA_PART1 } from "./graphDataPart1";
import { GRAPH_DATA_PART2 } from "./graphDataPart2";

export const GRAPH_DATA: {
  id: string; versi: string; tanggal: string; riwayatVersi: string;
  sumberSalinan: Record<string, string>;
  tujuan: string; mode: string;
  batas: Record<string, unknown>;
  anchors: GraphAnchor[]; nodes: GraphNode[]; edges: GraphEdge[];
  tanpaEdge: string[]; rencanaGabung: Record<string, string>; temuan: string[];
} = { ...GRAPH_DATA_PART1, ...GRAPH_DATA_PART2 } as never;

export { MULTIAGEN_DATA } from "./graphDataMulti";
export type { MultiAgent } from "./graphDataMulti";
