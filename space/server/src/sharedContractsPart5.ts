// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_GRAPH_B = {
 "edges": [
  {
   "dari": "cron-trigger",
   "ke": "sync-orchestrator",
   "jenis": "DATA",
   "mengangkut": "penugasan run (bukan data kesehatan)"
  },
  {
   "dari": "sync-orchestrator",
   "ke": "garmin-fetch",
   "jenis": "DATA",
   "mengangkut": "jendela tanggal run di staging"
  },
  {
   "dari": "garmin-fetch",
   "ke": "raw-store",
   "jenis": "DATA",
   "mengangkut": "respons mentah Garmin"
  },
  {
   "dari": "raw-store",
   "ke": "history-writer",
   "jenis": "DATA",
   "mengangkut": "raw terindeks untuk dinormalisasi"
  },
  {
   "dari": "history-writer",
   "ke": "calc-completeness",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "calc-baselines",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "calc-strain-recovery",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "calc-ambient-strain",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "calc-sports-summary",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "calc-health-life",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": "history-writer",
   "ke": "followup-decider",
   "jenis": "FAN_OUT",
   "mengangkut": "history.db terbarui (read-only)"
  },
  {
   "dari": [
    "calc-completeness",
    "calc-baselines",
    "calc-strain-recovery",
    "calc-ambient-strain",
    "calc-sports-summary",
    "calc-health-life",
    "followup-decider"
   ],
   "ke": "snapshot-synthesizer",
   "jenis": "FAN_IN",
   "mengangkut": "semua blok hitung wajib; snapshot hanya dirakit bila semua selesai"
  },
  {
   "dari": "snapshot-synthesizer",
   "ke": "tool-schema-contract",
   "jenis": "DATA",
   "mengangkut": "snapshot kandidat untuk validasi A2"
  },
  {
   "dari": "snapshot-synthesizer",
   "ke": "tool-pipeline-tests",
   "jenis": "DATA",
   "mengangkut": "snapshot kandidat + history.db untuk suite A3"
  },
  {
   "dari": "tool-schema-contract",
   "ke": "deploy-gate",
   "jenis": "GATE",
   "mengangkut": "LULUS schema = syarat terbit; GAGAL = karantina"
  },
  {
   "dari": "tool-pipeline-tests",
   "ke": "deploy-gate",
   "jenis": "GATE",
   "mengangkut": "tidak ada FAIL = syarat terbit; FAIL = karantina"
  },
  {
   "dari": "deploy-gate",
   "ke": "space-server",
   "jenis": "DATA",
   "mengangkut": "snapshot.json TERBIT saja; kandidat terblokir tidak pernah dibaca Space"
  },
  {
   "dari": "deploy-gate",
   "ke": "sync-orchestrator",
   "jenis": "FEEDBACK",
   "mengangkut": "putusan BLOKIR + alasan -> kandidat ke blocked/, snapshot baik terakhir tetap terbit",
   "maks_putaran": 0
  },
  {
   "dari": "followup-decider",
   "ke": "sync-orchestrator",
   "jenis": "FEEDBACK",
   "mengangkut": "keputusan susulan (perlu/berhenti/ditahan)",
   "maks_putaran": 4
  },
  {
   "dari": "space-server",
   "ke": "ai-router-3layer",
   "jenis": "DATA",
   "mengangkut": "pertanyaan user dari Tanya AI"
  },
  {
   "dari": "ai-router-3layer",
   "ke": "tool-query-history",
   "jenis": "GATE",
   "mengangkut": "hanya bila pemicu Lapis 3 terpenuhi (tanggal luar jendela / bulan / tahun ini / rekor)"
  },
  {
   "dari": "tool-query-history",
   "ke": "ai-router-3layer",
   "jenis": "DATA",
   "mengangkut": "angka Lapis 3 + tanggal asal"
  },
  {
   "dari": "ai-router-3layer",
   "ke": "ai-chat",
   "jenis": "DATA",
   "mengangkut": "konteks terpilih (Lapis 1+2 selalu; Lapis 3 hanya hasil query)"
  },
  {
   "dari": "ai-chat",
   "ke": "tool-ai-guardrails",
   "jenis": "DATA",
   "mengangkut": "draf jawaban + bukti konteks"
  },
  {
   "dari": "tool-ai-guardrails",
   "ke": "space-server",
   "jenis": "GATE",
   "mengangkut": "jawaban LULUS lantai faktual saja yang ditampilkan"
  },
  {
   "dari": "human-gate",
   "ke": "calc-baselines",
   "jenis": "DATA",
   "mengangkut": "perubahan kalibrasi A4 lewat Pengaturan (berlaku run berikutnya, tercatat di config_history)"
  },
  {
   "dari": "outer-loop-supervisor",
   "ke": "human-gate",
   "jenis": "DATA",
   "mengangkut": "DECISION_NEEDED: usulan perubahan anchor/kontrak/graph"
  }
 ],
 "tanpa_edge": [
  "calc-* antar sesama TIDAK ada edge: completeness tidak membaca baselines, ambient tidak membaca strain-recovery, sports tidak membaca completeness — semuanya hanya membaca history.db (paralel logis penuh)",
  "garmin-fetch TIDAK ada edge ke calc-*: tidak ada hitungan dari data mentah langsung, semua lewat history.db (A1)",
  "space-server TIDAK ada edge tulis ke history-writer / snapshot-synthesizer: Space tidak menghitung ulang dan tidak menulis pipeline (D1)",
  "ai-chat TIDAK ada edge langsung ke tool-query-history: query Lapis 3 selalu lewat router deterministik, model tidak mengarang SQL/angka (A6/A7)",
  "tool-pipeline-tests TIDAK ada edge ke calc-*: tes menilai artefak akhir (snapshot kandidat), bukan mengarahkan hitungan di tengah run",
  "cron-trigger TIDAK ada edge data ke node mana pun selain penugasan ke orchestrator",
  "outer-loop-supervisor TIDAK ada edge ke produksi di dalam run: pengawasannya antar-run"
 ],
 "rencana_gabung": {
  "konflik": "Gate vs executor tidak setuju -> anchor & gate menang untuk fakta teruji (schema/tes/manifest); sengketa penilaian naik ke Human Gate",
  "sumber_kebenaran": "history.db salinan ini; untuk Space: snapshot.json TERBIT terakhir yang lulus gate",
  "isolasi": "Salinan Graph memakai GARMIN_HOME-nya sendiri (~/workspace/garmin_base_graph/) dan DB Space-nya sendiri; tidak berbagi file tulis dengan produksi garmin_base / Space lama"
 },
 "temuan_kesesuaian_ringkas": [
  "GB-G01: build_snapshot.py menjalankan calc-* secara serial padahal tidak saling bergantung — fan-out logis kini eksplisit; paralel runtime = fase berikutnya",
  "GB-G02: deploy-gate & executor masih satu proses (sync.py) — mitigasi saat ini: gate hanya membaca artefak + anchor deterministik, bukan penalaran executor",
  "GB-G03: guardrails AI sebagian berupa aturan untuk model yang sama — risiko Goodhart dipantau outer loop; lantai faktual kode (A7) tidak boleh digeser ke prompt saja",
  "GB-G04: followup adalah satu-satunya feedback loop di dalam hari yang sama; loop perbaikan kualitas adalah antar-run lewat Diagnostik (outer loop)",
  "GB-G05: Human Gate sebelumnya tersembunyi (Pengaturan, konfirmasi MCU/lab, persetujuan deploy) — kini satu node eksplisit"
 ],
 "layer_multiagen": {
  "versi_layer": "1.2",
  "dokumen_sistem": "docs/SISTEM_MULTIAGEN.md",
  "registri_agen": "agents.json",
  "agen": [
   {
    "id": "orchestrator",
    "peran": "ROUTER + SUPERVISOR (run)",
    "file": "agents/orchestrator.md",
    "node_graph": [
     "cron-trigger",
     "sync-orchestrator",
     "followup-decider"
    ]
   },
   {
    "id": "data-ingestion",
    "peran": "EXECUTOR",
    "file": "agents/data-ingestion.md",
    "node_graph": [
     "garmin-fetch",
     "raw-store",
     "history-writer"
    ]
   },
   {
    "id": "computation",
    "peran": "EXECUTOR + SYNTHESIZER",
    "file": "agents/computation.md",
    "node_graph": [
     "calc-completeness",
     "calc-baselines",
     "calc-strain-recovery",
     "calc-ambient-strain",
     "calc-sports-summary",
     "calc-health-life",
     "snapshot-synthesizer"
    ]
   },
   {
    "id": "verification-gate",
    "peran": "ANCHOR + VERIFIER",
    "file": "agents/verification-gate.md",
    "node_graph": [
     "tool-schema-contract",
     "tool-pipeline-tests",
     "deploy-gate"
    ]
   },
   {
    "id": "ai-chat-guardrails",
    "peran": "ROUTER + EXECUTOR + VERIFIER",
    "file": "agents/ai-chat-guardrails.md",
    "node_graph": [
     "ai-router-3layer",
     "tool-query-history",
     "ai-chat",
     "tool-ai-guardrails"
    ]
   },
   {
    "id": "diagnostics-supervisor",
    "peran": "SUPERVISOR / OUTER_LOOP",
    "file": "agents/diagnostics-supervisor.md",
    "node_graph": [
     "outer-loop-supervisor"
    ]
   },
   {
    "id": "research-development",
    "peran": "pendukung (di luar pipeline produksi)",
    "file": "agents/research-development.md",
    "node_graph": [],
    "catatan": "Sengaja tanpa node produksi: wilayahnya riset, usulan fitur, dan audit graph. Usulannya masuk pipeline fitur hanya lewat diagnostics-supervisor lalu DECISION_NEEDED ke human-gate."
   },
   {
    "id": "ai-engineer-insight",
    "peran": "pendukung (di luar pipeline produksi) — PENGUSUL + PENEMU",
    "file": "agents/ai-engineer-insight.md",
    "node_graph": [],
    "catatan": "Sengaja tanpa node produksi: wilayahnya analisis data user per siklus pemicu (setiap sinkron manual selesai, D89-G; dan peristiwa taksonomi, D90-G), penemuan pola & keunikan berbasis ambang bukti blok penghubung, dan usulan fitur analisis. Modul hitung hasil usulannya (analisis_pasca_olahraga.py, D92-G) adalah wilayah computation di dalam node yang sudah ada. Node khusus untuk agen ini = perubahan graph, hanya lewat DECISION_NEEDED (usulan terbuka MSG-GBG-20261202-084)."
   },
   {
    "id": "frontend-qa-uiux",
    "peran": "VERIFIER (frontend Space salinan)",
    "file": "agents/frontend-qa-uiux.md",
    "node_graph": [
     "space-server"
    ],
    "catatan": "space-server dicantumkan sebagai wilayah VERIFIKASI, bukan kepemilikan logika: agen ini menguji Space gayuh-biolab-graph dan boleh memperbaiki frontend salinan, tidak mengubah logika pipeline/skema di balik space-server."
   },
   {
    "id": "human-gate",
    "peran": "HUMAN_GATE",
    "file": "agents/human-gate.md",
    "node_graph": [
     "human-gate"
    ],
    "catatan": "Bukan agen otonom: user TRI, satu-satunya yang boleh mengubah anchor, kalibrasi, skema/kontrak, mengaktifkan cron salinan, dan menyetujui deploy."
   }
  ],
  "cakupan_node": "10 agen memetakan 23/23 node graph (research-development dan ai-engineer-insight sengaja 0 node produksi; space-server terpetakan sebagai wilayah verifikasi frontend-qa-uiux).",
  "protokol_komunikasi": {
   "amplop": "MSG-GBG-YYYYMMDD-NNN (DARI/KE/JENIS/TOPIK/PRIORITAS/BUKTI/TINDAK LANJUT/BATAS TANGGAPAN) — TIDAK lagi wajib untuk koordinasi internal rutin dalam satu sesi (R-DEV-12/D169-G); tetap dipakai untuk usulan lintas-ronde, DECISION_NEEDED, dan catatan belajar",
   "jenis_pesan": [
    "PROPOSAL",
    "PROBLEM_REPORT",
    "SOLUTION_OFFER",
    "RECOMMENDATION",
    "HELP_REQUEST",
    "LEARNING_SHARE",
    "DECISION_NEEDED"
   ],
   "maks_hop": 2,
   "aturan": "Pesan sebaya adalah usulan, bukan perintah; konflik operasional diputuskan orchestrator, konflik kontrak/anchor/skema diputuskan human-gate. Detail: docs/SISTEM_MULTIAGEN.md Bagian 4."
  },
  "pipeline_multiagen": [
   "Run Sinkron: orchestrator -> data-ingestion -> computation (fan-out 7 modul) -> verification-gate -> snapshot terbit/karantina (edge mengikuti graph di atas)",
   "Pertanyaan AI: space-server -> ai-chat-guardrails (router 3 lapis -> query-history bersyarat -> ai-chat -> guardrails) -> space-server",
   "Siklus Fitur: research-development -> diagnostics-supervisor -> human-gate (DECISION_NEEDED) -> implementasi dev salinan -> verification-gate -> frontend-qa-uiux bila menyentuh Space -> deploy (tanpa jendela D12 — dicabut D169-G)"
  ]
 }
} as const;
