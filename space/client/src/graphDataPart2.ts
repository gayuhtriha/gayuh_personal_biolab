// Potongan graph terbangkitkan (WP-5: dipecah agar < 500 baris; isi identik).
export const GRAPH_DATA_PART2 = {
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
 "tanpaEdge": [
  "calc-* antar sesama TIDAK ada edge: completeness tidak membaca baselines, ambient tidak membaca strain-recovery, sports tidak membaca completeness — semuanya hanya membaca history.db (paralel logis penuh)",
  "garmin-fetch TIDAK ada edge ke calc-*: tidak ada hitungan dari data mentah langsung, semua lewat history.db (A1)",
  "space-server TIDAK ada edge tulis ke history-writer / snapshot-synthesizer: Space tidak menghitung ulang dan tidak menulis pipeline (D1)",
  "ai-chat TIDAK ada edge langsung ke tool-query-history: query Lapis 3 selalu lewat router deterministik, model tidak mengarang SQL/angka (A6/A7)",
  "tool-pipeline-tests TIDAK ada edge ke calc-*: tes menilai artefak akhir (snapshot kandidat), bukan mengarahkan hitungan di tengah run",
  "cron-trigger TIDAK ada edge data ke node mana pun selain penugasan ke orchestrator",
  "outer-loop-supervisor TIDAK ada edge ke produksi di dalam run: pengawasannya antar-run"
 ],
 "rencanaGabung": {
  "konflik": "Gate vs executor tidak setuju -> anchor & gate menang untuk fakta teruji (schema/tes/manifest); sengketa penilaian naik ke Human Gate",
  "sumber_kebenaran": "history.db salinan ini; untuk Space: snapshot.json TERBIT terakhir yang lulus gate",
  "isolasi": "Salinan Graph memakai GARMIN_HOME-nya sendiri (~/workspace/garmin_base_graph/) dan DB Space-nya sendiri; tidak berbagi file tulis dengan produksi garmin_base / Space lama"
 },
 "temuan": [
  "GB-G01: build_snapshot.py menjalankan calc-* secara serial padahal tidak saling bergantung — fan-out logis kini eksplisit; paralel runtime = fase berikutnya",
  "GB-G02: deploy-gate & executor masih satu proses (sync.py) — mitigasi saat ini: gate hanya membaca artefak + anchor deterministik, bukan penalaran executor",
  "GB-G03: guardrails AI sebagian berupa aturan untuk model yang sama — risiko Goodhart dipantau outer loop; lantai faktual kode (A7) tidak boleh digeser ke prompt saja",
  "GB-G04: followup adalah satu-satunya feedback loop di dalam hari yang sama; loop perbaikan kualitas adalah antar-run lewat Diagnostik (outer loop)",
  "GB-G05: Human Gate sebelumnya tersembunyi (Pengaturan, konfirmasi MCU/lab, persetujuan deploy) — kini satu node eksplisit"
 ]
} as const;
