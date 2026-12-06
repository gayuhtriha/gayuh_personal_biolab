// GENERATED — JANGAN EDIT MANUAL.
// Dibangkitkan oleh garmin_base_graph/export_shared_contracts.py
// dari shared_contracts.json. Bangkitkan ulang dengan:
//   python3 export_shared_contracts.py --space-server <path ini>
// WP-5 (D174-G): berkas dipecah ke sharedContractsPart1..6 agar setiap
// berkas < 600 baris (R-DEV-02); isi kontrak identik, rakitan di sini.
import { SHARED_CONTRACTS_PART1 } from "./sharedContractsPart1";
import { SHARED_CONTRACTS_CEKANGKA_A } from "./sharedContractsPart2";
import { SHARED_CONTRACTS_CEKANGKA_B } from "./sharedContractsPart3";
import { SHARED_CONTRACTS_GRAPH_A } from "./sharedContractsPart4";
import { SHARED_CONTRACTS_GRAPH_B } from "./sharedContractsPart5";
import { SHARED_CONTRACTS_PART6 } from "./sharedContractsPart6";

export const SHARED_CONTRACTS = {
  ...SHARED_CONTRACTS_PART1,
  cekAngka: { ...SHARED_CONTRACTS_CEKANGKA_A, ...SHARED_CONTRACTS_CEKANGKA_B },
  graph: { ...SHARED_CONTRACTS_GRAPH_A, ...SHARED_CONTRACTS_GRAPH_B },
  ...SHARED_CONTRACTS_PART6,
} as const;
