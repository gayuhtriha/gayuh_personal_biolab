// Data graph resmi Gayuh BioLab Graph — dikonversi TANPA perubahan isi dari
// ~/workspace/garmin_base_graph/graph/graph.yaml (Graph Engineering v1.1, 2026-12-02,
// termasuk layer multi-agen), agents.json, docs/research/PAPER_RESEARCH_2026.md, dan
// docs/FEATURE_ROADMAP.md di garmin_base_graph. Dokumen pendamping:
// garmin_base_graph/docs/LAPORAN_GRAPH_ENGINEERING.md dan LAPORAN_MULTIAGEN_DAN_RISET.md.
// Jangan edit manual: perubahan graph hanya lewat keputusan user (Human Gate), lalu
// file ini dibuat ulang dari sumbernya.
export interface GraphNode { id: string; peran: string; peran_tambahan?: string[]; jenis: string; tugas: string; input?: string; output?: string; wilayah_kerja?: string; catatan?: string }
export interface GraphEdge { dari: string | string[]; ke: string; jenis: string; mengangkut: string; maks_putaran?: number }
export interface GraphAnchor { id: string; nama: string; isi: string; dapat_diubah_oleh_agen: boolean }
export const GRAPH_DATA: {
  id: string; versi: string; tanggal: string; riwayatVersi: string;
  sumberSalinan: Record<string, string>;
  tujuan: string; mode: string;
  batas: Record<string, unknown>;
  anchors: GraphAnchor[]; nodes: GraphNode[]; edges: GraphEdge[];
  tanpaEdge: string[]; rencanaGabung: Record<string, string>; temuan: string[];
} = {
 "id": "gayuh-biolab-graph",
 "versi": "1.1",
 "tanggal": "2026-12-02",
 "riwayatVersi": "1.0 definisi graph awal (23 node, 27 edge, anchor A1-A10). 1.1 menambahkan layer multi-agen (bagian layer_multiagen) atas permintaan user untuk sistem multi-agen lengkap; node, edge, dan 10 anchor TIDAK berubah dari 1.0.",
 "sumberSalinan": {
  "space_asal": "gayuh-garmin-health-base (Gayuh BioLab, space_id 54c0a7fd-afb2-46d7-95b9-94754a84d430)",
  "pipeline_asal": "~/workspace/garmin_base/ (config v6, schemaVersion 7, snapshot asOf 2026-12-01T21:29:40+07:00)",
  "cadangan": "~/workspace/garmin_base_backup_graph_pre/ (combined SHA-256 excl. __pycache__: d7efc525cce622547462b4f2b1fa0f279a301ca62ee4a643e422180317631afa, 867 file, IDENTIK)",
  "bundel_zip": "~/workspace/gayuh_biolab_graph_backup_20261202.zip (22.363.711 byte, SHA-256 f3050408204f861850acd8dd1b900418306a486497d1ee53fd19bdab76267dec)"
 },
 "tujuan": "Menjalankan pipeline kesehatan personal yang sama dengan Gayuh BioLab produksi — tarik data Garmin Personal API, simpan ke history.db sebagai satu-satunya sumber kebenaran, hitung semua angka dengan kode, terbitkan snapshot.json yang lolos gerbang, tampilkan di Space, dan jawab Tanya AI dengan prinsip 3 lapis — tetapi digambar dan diatur sebagai GRAPH: executor yang independen berjalan fan-out, hasil penting hanya mengalir lewat verifier/anchor, dan Space hanya menerima snapshot yang LULUS gate.",
 "mode": "DEFINISI + ATURAN DOKUMEN (Fase awal salinan). Runtime saat ini tetap Python serial di dalam build_snapshot.py / sync.py — fan-out di graph ini adalah dependensi NYATA yang terbukti dari bacaan kode (semua modul fan-out hanya membaca history.db, tidak saling membaca), bukan klaim paralelisme runtime. Eksekusi paralel sejati adalah pekerjaan fase berikutnya, hanya lewat keputusan user.",
 "batas": {
  "maks_putaran_feedback": {
   "followup_susulan_per_hari": 4,
   "gate_karantina": 0
  },
  "berhenti_jika": "snapshot kandidat LULUS semua anchor + gate lalu diterbitkan, ATAU gate GAGAL dan kandidat masuk blocked/ (produksi lama tidak tertimpa), ATAU followup memutuskan berhenti (tidur+HRV hari ini sudah ada / maks percobaan tercapai)",
  "jendela_larangan_deploy": "15 menit sebelum s.d. 15 menit sesudah cron 06:30 / 12:30 / 21:30 WIB (D12) — berlaku juga untuk salinan ini",
  "konkurensi_awal": "1 run sinkron pada satu waktu (sync.lock). Fan-out hitung bersifat logis/dokumenter dulu; jangan lebarkan ke paralel runtime sebelum perilaku & hasil identik teramati pada run serial."
 },
 "anchors": [
  {
   "id": "A1",
   "nama": "Satu sumber kebenaran — history.db (D1)",
   "isi": "Semua perhitungan (agregat, rekor, insight, label, baseline) dihitung pipeline Python dari history.db. Space hanya menampilkan & memformat.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A2",
   "nama": "Kontrak skema snapshot — schema_contract.py (SC01)",
   "isi": "snapshot.json wajib schemaVersion 7 dan lolos validate_snapshot. Blok wajib termasuk dailyHistoryCompact, monthlyAggregates, baselines, ambientStrain, physicalStrainNeuralRecovery, sportsSummary7d, healthRecords, lifeEvents, aiGuardrails.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A3",
   "nama": "Suite tes pipeline — tests_pipeline.py (gerbang Diagnostik)",
   "isi": "85/85 PASS pada v0.10.2d (termasuk T47 dengan aturan D57: perbandingan regresi monthlyAggregates hanya untuk bulan SELESAI, wajib ada bulan pembanding). Tes tidak boleh dilemahkan / nilai acuan tidak boleh diubah agar lulus.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A4",
   "nama": "Kalibrasi produksi — config.json v6 via config_store.py",
   "isi": "hrMaks 195 bpm, hrOutlierBatas 200 bpm, siang_standar_jam 7.0, kebutuhanTidurJam 8. Hanya berubah lewat Pengaturan oleh user / keputusan eksplisit, tercatat di config_history.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A5",
   "nama": "Kerahasiaan kredensial",
   "isi": "API key/token Garmin & Gemini tidak pernah muncul di UI, console, log, data mentah tersimpan, snapshot, atau konteks AI chat. Gemini key hanya di localStorage browser user.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A6",
   "nama": "Prinsip data 3 lapis untuk jawaban & AI",
   "isi": "Lapis 1: 14 hari terakhir untuk keputusan harian saja. Lapis 2: agregat bulanan untuk tren. Lapis 3: query deterministik ke history.db penuh (sejak 2026-10-01) untuk tanggal di luar jendela / bulan / 'tahun ini' / rekor — sebut angka + tanggal asal; bila tidak ada data, katakan jujur.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A7",
   "nama": "Lantai faktual AI (berlaku di semua mode, termasuk Unhinged)",
   "isi": "Semua angka dihitung kode, tidak pernah diestimasi model. Metrik yang tidak diekspos API (mis. Training Readiness) = tidak tersedia. Lab/MCU yang belum tercatat = 'belum tercatat'. Simpan MCU/lab hanya lewat preview + konfirmasi eksplisit user.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A8",
   "nama": "Aturan tampilan",
   "isi": "UI Bahasa Indonesia, format angka Indonesia, zona waktu Asia/Jakarta, 0 emoji, ikon lucide strokeWidth 1.75.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A9",
   "nama": "Gerbang deploy & manifest kode — deploy_tools.py + code_manifest.json + D12",
   "isi": "Deploy/sinkron hanya bila manifest cocok dan tidak ada deploy in-progress; snapshot disimpan hanya jika sync.py exit 0; kandidat gagal masuk blocked/, bukan menimpa snapshot baik terakhir.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A10",
   "nama": "Nilai Fakta Acuan hanya di Diagnostik",
   "isi": "Nilai acuan referensi dipakai hanya di tes Diagnostik, tidak pernah di-hardcode di UI.",
   "dapat_diubah_oleh_agen": false
  }
 ],
 "nodes": [
  {
   "id": "cron-trigger",
   "peran": "ROUTER",
   "jenis": "jadwal (06:30 / 12:30 / 21:30 WIB untuk produksi; salinan Graph BELUM punya cron aktif — menunggu keputusan user)",
   "tugas": "Memicu run sinkron; bukan mata rantai data",
   "input": "waktu",
   "output": "penugasan run ke sync-orchestrator",
   "wilayah_kerja": "jadwal saja"
  },
  {
   "id": "sync-orchestrator",
   "peran": "ROUTER",
   "peran_tambahan": [
    "SUPERVISOR"
   ],
   "jenis": "kode deterministik — sync.py",
   "tugas": "Lock (sync.lock), cek manifest & deploy in-progress, staging, pemanggilan fetch & build, keputusan gate, karantina blocked/, tulis sync_status.json & followup",
   "input": "penugasan run, sync_status sebelumnya",
   "output": "run terkoordinasi, status akhir, keputusan followup",
   "wilayah_kerja": "staging + status + blocked/ (satu-satunya penulis transisi run)"
  },
  {
   "id": "garmin-fetch",
   "peran": "EXECUTOR",
   "jenis": "kode — garmin_helper.py (salinan lokal, D8) via Garmin Personal API",
   "tugas": "Tarik data wellness & aktivitas Garmin untuk jendela sinkron",
   "input": "jendela tanggal dari orchestrator (kredensial dari vault konektor, tidak pernah dicatat)",
   "output": "respons mentah untuk raw-store",
   "wilayah_kerja": "staging saja selama run"
  },
  {
   "id": "raw-store",
   "peran": "EXECUTOR",
   "jenis": "kode — raw_store.py",
   "tugas": "Simpan respons mentah ter-hash ke raw/ + index.jsonl (tanpa kredensial)",
   "input": "respons mentah fetch",
   "output": "file raw/ terindeks",
   "wilayah_kerja": "raw/ di GARMIN_HOME salinan ini"
  },
  {
   "id": "history-writer",
   "peran": "EXECUTOR",
   "jenis": "kode — history_store.py",
   "tugas": "Tulis/normalisasi daily & activities ke history.db (A1)",
   "input": "raw terindeks + history.db saat ini",
   "output": "history.db terbarui (62 hari, 2026-10-01..2026-12-01 pada saat salinan dibuat)",
   "wilayah_kerja": "history.db salinan ini (penulis tunggal tabel daily/activities)"
  },
  {
   "id": "calc-completeness",
   "peran": "EXECUTOR",
   "jenis": "kode — completeness.py (spesifikasi Step 0.5 v2.3)",
   "tugas": "Skor kelengkapan harian dua dimensi MALAM & SIANG per metrik",
   "input": "history.db",
   "output": "blok completeness untuk snapshot",
   "wilayah_kerja": "read-only history.db; hasil di memori staging snapshot"
  },
  {
   "id": "calc-baselines",
   "peran": "EXECUTOR",
   "jenis": "kode — baselines.py",
   "tugas": "Baseline 28 hari (min 14 sampel, MAD) untuk HRV/RHR/tidur/stres/respirasi",
   "input": "history.db + config baseline (A4)",
   "output": "blok baselines",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "calc-strain-recovery",
   "peran": "EXECUTOR",
   "jenis": "kode — strain_recovery.py",
   "tugas": "Physical Strain & Neural Recovery",
   "input": "history.db",
   "output": "blok physicalStrainNeuralRecovery",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "calc-ambient-strain",
   "peran": "EXECUTOR",
   "jenis": "kode — ambient_strain.py (hybrid)",
   "tugas": "Ambient Strain",
   "input": "history.db",
   "output": "blok ambientStrain",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "calc-sports-summary",
   "peran": "EXECUTOR",
   "jenis": "kode — sports_summary.py",
   "tugas": "Ringkasan olahraga 7 hari per kategori config olahraga",
   "input": "history.db (activities) + config kategori",
   "output": "blok sportsSummary7d + olahragaInfo",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "calc-health-life",
   "peran": "EXECUTOR",
   "jenis": "kode — health_records.py + life_events.py",
   "tugas": "Gabungkan catatan MCU/lab terkonfirmasi & life events ke konteks snapshot",
   "input": "history.db (health_records, life_events)",
   "output": "blok healthRecords + lifeEvents",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "tool-schema-contract",
   "peran": "ANCHOR",
   "jenis": "alat deterministik — schema_contract.py (A2)",
   "tugas": "Validasi snapshot kandidat terhadap kontrak schemaVersion 7",
   "input": "snapshot kandidat",
   "output": "LULUS / GAGAL + pelanggaran",
   "wilayah_kerja": "read-only terhadap kandidat"
  },
  {
   "id": "tool-pipeline-tests",
   "peran": "ANCHOR",
   "jenis": "alat deterministik — tests_pipeline.py (A3)",
   "tugas": "Suite tes pipeline & Diagnostik, termasuk eval grounding AI dan T47/D57",
   "input": "snapshot kandidat + history.db + config",
   "output": "PASS/WARN/FAIL per tes + ringkasan untuk blok pipelineTests/Diagnostik",
   "wilayah_kerja": "read-only; tidak menulis snapshot"
  },
  {
   "id": "deploy-gate",
   "peran": "VERIFIER",
   "jenis": "kode deterministik di sync.py + deploy_tools.py (di atas A9)",
   "tugas": "Putuskan terbit / karantina: manifest cocok, schema LULUS, tes tidak FAIL, exit code 0",
   "input": "snapshot kandidat + hasil A2 + hasil A3 + manifest",
   "output": "TERBIT ke snapshot.json | BLOKIR ke blocked/",
   "wilayah_kerja": "snapshot.json & blocked/ salinan ini",
   "catatan": "Konteks bersih relatif: gate membaca artefak + hasil anchor, bukan penalaran executor."
  },
  {
   "id": "snapshot-synthesizer",
   "peran": "SYNTHESIZER",
   "jenis": "kode — build_snapshot.py",
   "tugas": "Rakit SATU snapshot.json hanya dari blok-blok hasil hitung yang selesai (fan-in)",
   "input": "history.db + semua blok calc-* + completeness + followup decision",
   "output": "snapshot kandidat -> (lewat deploy-gate) snapshot.json terbit",
   "wilayah_kerja": "snapshot kandidat di staging, lalu snapshot.json",
   "catatan": "Blok yang gagal hitung tidak 'dirapikan' masuk; kegagalan menahan kandidat di gate."
  },
  {
   "id": "followup-decider",
   "peran": "EXECUTOR",
   "jenis": "kode — followup.py",
   "tugas": "Putuskan susulan pagi: perlu/tidak, berhenti, ditahan (tidur/HRV belum ada?) maks 4x, interval 30 mnt, batas 10:00",
   "input": "history.db hari ini + config susulan",
   "output": "blok followup di snapshot + sinyal ke orchestrator",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "space-server",
   "peran": "EXECUTOR",
   "jenis": "Space — server actions (salinan Space baru)",
   "tugas": "Sajikan dashboard, At a Glance, aktivitas, tren, jurnal, Diagnostik, Pengaturan dari snapshot terbit; simpan chat/jurnal/catatan di DB Space-nya sendiri",
   "input": "snapshot.json terbit (GARMIN graph pipeline) + DB Space salinan",
   "output": "tampilan UI (A8) + pesan chat tersimpan",
   "wilayah_kerja": "DB Space salinan ini saja; TIDAK menulis history.db / snapshot"
  },
  {
   "id": "ai-router-3layer",
   "peran": "ROUTER",
   "jenis": "kode deterministik di Space (sebelum model dipanggil)",
   "tugas": "Rutekan pertanyaan: Lapis 1 / Lapis 2 / Lapis 3 (query_history.py) sesuai pemicu tanggal/bulan/rekor (A6)",
   "input": "pertanyaan user + snapshot",
   "output": "konteks AI ramping terpilih + bukti Lapis 3 bila dipicu",
   "wilayah_kerja": "read-only snapshot + history.db (query)"
  },
  {
   "id": "tool-query-history",
   "peran": "ANCHOR",
   "jenis": "alat deterministik — query_history.py",
   "tugas": "Query SQL persis ke history.db penuh untuk klaim di luar 14 hari",
   "input": "parameter tanggal/metrik dari router",
   "output": "angka + tanggal asal (fakta, bukan penalaran)",
   "wilayah_kerja": "read-only history.db"
  },
  {
   "id": "ai-chat",
   "peran": "EXECUTOR",
   "jenis": "agen LLM di Space — Tanya AI tentang data saya",
   "tugas": "Jawab dari konteks terpilih saja; saran gaya hidup/latihan umum, bukan diagnosis medis",
   "input": "konteks router + guardrails (A7) + maks riwayat chat yang berlaku",
   "output": "jawaban chat",
   "wilayah_kerja": "chat Space salinan ini"
  },
  {
   "id": "tool-ai-guardrails",
   "peran": "VERIFIER",
   "jenis": "kode + aturan — ai_guardrails.py + eval_ai_grounding di tests_pipeline",
   "tugas": "Periksa jawaban/klaim AI terhadap lantai faktual (A7): angka harus cocok bukti, lab absen = belum tercatat, Deep-Path medis/MCU ketat",
   "input": "draf jawaban AI + bukti konteks (TANPA penalaran internal ai-chat)",
   "output": "LULUS / koreksi / blokir klaim tak berdasar",
   "wilayah_kerja": "read-only terhadap draf + bukti"
  },
  {
   "id": "human-gate",
   "peran": "HUMAN_GATE",
   "jenis": "manusia (user TRI)",
   "tugas": "Ubah kalibrasi di Pengaturan, konfirmasi simpan MCU/lab (preview dulu), keputusan perubahan anchor/kontrak/skema, persetujuan deploy & aktivasi cron salinan",
   "input": "preview / proposal DECISION_NEEDED / laporan gate",
   "output": "keputusan mengikat semua node",
   "wilayah_kerja": "di luar sistem"
  },
  {
   "id": "outer-loop-supervisor",
   "peran": "SUPERVISOR",
   "peran_tambahan": [
    "OUTER_LOOP"
   ],
   "jenis": "Muse + tab Diagnostik (di luar run produksi)",
   "tugas": "Awasi graph itu sendiri: pola FAIL >=3x jadi cek permanen, edge palsu/hilang, risiko Goodhart (skor/strain jadi target), usulan perbaikan — perubahan anchor hanya DECISION_NEEDED",
   "input": "sync_status, hasil Diagnostik historis, CHANGELOG/DECISIONS salinan ini",
   "output": "usulan / DECISION_NEEDED ke human-gate; pembelajaran tertulis di docs salinan ini",
   "wilayah_kerja": "dokumen graph & laporan — TIDAK menulis snapshot/history.db produksi maupun salinan saat run berjalan"
  }
 ],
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
};


// ---------- Layer Multi-Agen (graph v1.1) ----------
// Dikonversi dari garmin_base_graph/agents.json + bagian layer_multiagen
// graph.yaml v1.1 + docs/SISTEM_MULTIAGEN.md. 9 agen memetakan 23/23 node.
export interface MultiAgent { id: string; nama: string; peranGraph: string; jenis: string; wilayahKerja: string; nodeGraph: string[]; catatan?: string }
export const MULTIAGEN_DATA: {
  versiLayer: string; dokumenSistem: string; registriAgen: string; cakupanNode: string; batasJujur: string;
  agen: MultiAgent[];
  comms: { amplop: string; jenisPesan: string[]; maksHop: number; aturan: string[] };
  pipelines: { nama: string; alur: string }[];
} = {
  versiLayer: "1.1",
  dokumenSistem: "docs/SISTEM_MULTIAGEN.md",
  registriAgen: "agents.json",
  cakupanNode: "9 agen memetakan 23/23 node graph (research-development sengaja 0 node produksi; space-server terpetakan sebagai wilayah verifikasi frontend-qa-uiux).",
  batasJujur: "Sistem multi-agen ini adalah definisi + aturan dokumen + protokol komunikasi: belum ada runtime orkestrasi agen live, belum ada tabel pesan persisten antar agen, dan fan-out hitung masih logis/dokumenter (runtime Python tetap serial di build_snapshot.py). Menghidupkannya adalah fase berikutnya dan membutuhkan keputusan user.",
  agen: [
    { id: "orchestrator", nama: "Orchestrator", peranGraph: "ROUTER + SUPERVISOR", jenis: "kode deterministik (sync.py dan followup.py) plus peran supervisi run", wilayahKerja: "Staging run, sync_status.json, dan blocked/ di garmin_base_graph; satu-satunya penulis transisi run; penerus DECISION_NEEDED ke human-gate.", nodeGraph: ["cron-trigger", "sync-orchestrator", "followup-decider"] },
    { id: "data-ingestion", nama: "Data Ingestion", peranGraph: "EXECUTOR", jenis: "kode deterministik (garmin_helper.py, raw_store.py, history_store.py)", wilayahKerja: "Staging, raw/ terindeks, dan history.db di garmin_base_graph; penulis tunggal tabel daily dan activities.", nodeGraph: ["garmin-fetch", "raw-store", "history-writer"] },
    { id: "computation", nama: "Computation", peranGraph: "EXECUTOR + SYNTHESIZER", jenis: "kode deterministik (modul calc dan build_snapshot.py)", wilayahKerja: "Read-only history.db dan config; menulis hanya hasil hitung di staging dan snapshot kandidat di garmin_base_graph.", nodeGraph: ["calc-completeness", "calc-baselines", "calc-strain-recovery", "calc-ambient-strain", "calc-sports-summary", "calc-health-life", "snapshot-synthesizer"] },
    { id: "verification-gate", nama: "Verification Gate", peranGraph: "ANCHOR + VERIFIER", jenis: "alat deterministik (schema_contract.py, tests_pipeline.py) dan kode gate (deploy_tools.py); konteks bersih", wilayahKerja: "Read-only terhadap kandidat, history.db, dan config; menulis hanya putusan terbit ke snapshot.json atau karantina ke blocked/ di garmin_base_graph.", nodeGraph: ["tool-schema-contract", "tool-pipeline-tests", "deploy-gate"] },
    { id: "ai-chat-guardrails", nama: "AI Chat dan Guardrails", peranGraph: "ROUTER + EXECUTOR + ANCHOR + VERIFIER", jenis: "kode deterministik router dan query, agen model untuk chat, kode dan aturan guardrails", wilayahKerja: "Chat dan riwayat hanya di DB Space salinan gayuh-biolab-graph; read-only snapshot terbit dan history.db lewat query deterministik.", nodeGraph: ["ai-router-3layer", "tool-query-history", "ai-chat", "tool-ai-guardrails"] },
    { id: "diagnostics-supervisor", nama: "Diagnostics Supervisor", peranGraph: "SUPERVISOR / OUTER_LOOP", jenis: "pengawas antar-run bersama tab Diagnostik; di luar run produksi", wilayahKerja: "Laporan pengawasan dan dokumen graph di garmin_base_graph; tidak menulis snapshot atau history.db; pola FAIL 3 kali atau lebih menjadi usulan cek permanen.", nodeGraph: ["outer-loop-supervisor"] },
    { id: "research-development", nama: "Research and Development", peranGraph: "PENDUKUNG / PENGUSUL (di luar pipeline produksi)", jenis: "agen pendukung riset; tanpa node produksi dan tanpa edge data ke pipeline", wilayahKerja: "Laporan riset dan audit di garmin_base_graph; hanya mengusulkan, tidak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode produksi.", nodeGraph: [], catatan: "Sengaja tanpa node produksi: wilayahnya riset, usulan fitur, dan audit graph. Usulannya masuk pipeline fitur hanya lewat diagnostics-supervisor lalu DECISION_NEEDED ke human-gate." },
    { id: "frontend-qa-uiux", nama: "Frontend QA dan UI/UX", peranGraph: "VERIFIER (frontend) + EXECUTOR (perbaikan frontend salinan)", jenis: "agen pendukung QA; node space-server adalah wilayah ujinya, bukan node miliknya", wilayahKerja: "Frontend Space salinan gayuh-biolab-graph saja dan laporan QA di garmin_base_graph; tidak mengubah logika pipeline, skema, rumus, atau Space lama.", nodeGraph: ["space-server"] },
    { id: "human-gate", nama: "Human Gate (user TRI)", peranGraph: "HUMAN_GATE", jenis: "manusia, bukan agen otonom; node keputusan di luar sistem", wilayahKerja: "Di luar sistem: satu-satunya pemegang wewenang mengubah anchor A1-A10, kalibrasi config v6, konfirmasi MCU dan lab, aktivasi cron salinan, dan persetujuan deploy.", nodeGraph: ["human-gate"], catatan: "Bukan agen otonom: user TRI, satu-satunya yang boleh mengubah anchor, kalibrasi, skema/kontrak, mengaktifkan cron salinan, dan menyetujui deploy." },
  ],
  comms: {
    amplop: "MSG-GBG-YYYYMMDD-NNN — DARI / KE / JENIS / TOPIK / PRIORITAS / BUKTI / TINDAK LANJUT / BATAS TANGGAPAN",
    jenisPesan: ["PROPOSAL", "PROBLEM_REPORT", "SOLUTION_OFFER", "RECOMMENDATION", "HELP_REQUEST", "LEARNING_SHARE", "DECISION_NEEDED"],
    maksHop: 2,
    aturan: [
      "Pesan sebaya adalah usulan, bukan perintah; pesan tidak mengubah status run, kontrak, skema, kalibrasi, atau anchor secara langsung.",
      "Penerima wajib menanggapi DITERIMA, DITOLAK beserta alasan, atau DITERUSKAN, paling lambat pada siklus kerja berikutnya; tanggapan adalah pesan baru dengan REF ke ID asal.",
      "Setelah hop ke-2 pesan berhenti sebagai keputusan penerima terakhir atau naik menjadi DECISION_NEEDED ke orchestrator; hal yang menyentuh anchor dan kontrak diteruskan orchestrator ke human-gate.",
      "Klaim pola tanpa data pendukung wajib ditandai HIPOTESIS pada kolom BUKTI.",
      "Konflik antar agen yang buntu setelah satu pertukaran tanggapan diputuskan orchestrator untuk hal operasional dan diteruskan ke human-gate untuk hal anchor, kontrak, dan aturan bisnis.",
      "Tidak ada pesan, log, atau konteks yang boleh memuat kredensial.",
    ],
  },
  pipelines: [
    { nama: "Run Sinkron", alur: "orchestrator -> data-ingestion -> computation (fan-out 7 modul) -> verification-gate -> snapshot terbit/karantina (edge mengikuti graph)" },
    { nama: "Pertanyaan AI", alur: "space-server -> ai-chat-guardrails (router 3 lapis -> query-history bersyarat -> ai-chat -> guardrails) -> space-server" },
    { nama: "Siklus Fitur", alur: "research-development -> diagnostics-supervisor -> human-gate (DECISION_NEEDED) -> implementasi dev salinan -> verification-gate -> frontend-qa-uiux bila menyentuh Space -> deploy di luar jendela D12" },
  ],
};

// ---------- Riset Paper (docs/research/PAPER_RESEARCH_2026.md) ----------
// 23 paper terverifikasi satu per satu di sumber primer (PubMed/PMC/penerbit),
// prioritas 2024-2026; P03, P11 fondasional ditandai. Kelayakan dinilai terhadap
// data nyata pipeline (62 hari, 31 aktivitas). 5 sitasi TIDAK TERVERIFIKASI
// dicantumkan terpisah di dokumen riset dan dilarang jadi dasar fitur.
export interface ResearchPaper { id: string; topik: string; judul: string; penulisTahun: string; kelayakan: string }
export const RESEARCH_DATA: {
  dokumen: string; ringkasan: string; bisaSekarang: number; butuhDataBaru: number; tidakBisaJujur: number; tidakTerverifikasi: number;
  papers: ResearchPaper[];
} = {
  dokumen: "garmin_base_graph/docs/research/PAPER_RESEARCH_2026.md",
  ringkasan: "23 paper terverifikasi di sumber primer, dinilai kelayakannya terhadap data nyata pipeline salinan (62 hari history.db, 31 aktivitas: 11 running, 14 tennis_v2, 2 trail_running, 2 cycling, 1 lap_swimming, 1 walking; baseline personal MAD 28 hari sudah berjalan; Training Readiness tidak diekspos API dan VO2max tidak ada di snapshot).",
  bisaSekarang: 17,
  butuhDataBaru: 3,
  tidakBisaJujur: 2,
  tidakTerverifikasi: 5,
  papers: [
    { id: "P01", topik: "1 · HRV & Kesiapan", judul: "Validation of nocturnal resting heart rate and heart rate variability in consumer wearables", penulisTahun: "Dial dkk., 2025", kelayakan: "BISA SEKARANG (tren intra-individu; validasi ECG: BUTUH DATA BARU)" },
    { id: "P02", topik: "1 · HRV & Kesiapan", judul: "Systematic Review on HRV Reference Values", penulisTahun: "Brozat dkk., 2025", kelayakan: "BISA SEKARANG" },
    { id: "P03", topik: "1 · HRV & Kesiapan", judul: "Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis", penulisTahun: "Düking dkk., 2021 (fondasional)", kelayakan: "BISA SEKARANG (saran, bukan resep otomatis)" },
    { id: "P04", topik: "2 · Tidur & Regularitas", judul: "Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study", penulisTahun: "Windred dkk., 2024", kelayakan: "BISA SEKARANG (proksi; SRI persis: TIDAK BISA JUJUR)" },
    { id: "P05", topik: "2 · Tidur & Regularitas", judul: "Long-term influence of sleep/wake history on the dynamic neurobehavioural response to sustained sleep restriction", penulisTahun: "Banks dkk., 2024", kelayakan: "BISA SEKARANG" },
    { id: "P06", topik: "2 · Tidur & Regularitas", judul: "Associations between sleep regularity indexed from wearable device data and mental health symptoms in the TemPredict longitudinal cohort study", penulisTahun: "Soltani dkk., 2026", kelayakan: "BISA SEKARANG (metrik perilaku saja)" },
    { id: "P07", topik: "3 · Training Load", judul: "Acute to chronic workload ratio (ACWR) for predicting sports injury risk: a systematic review and meta-analysis", penulisTahun: "Qin dkk., 2025", kelayakan: "BISA SEKARANG (indikator konteks)" },
    { id: "P08", topik: "3 · Training Load", judul: "Analyzing activity and injury risk in elite curling athletes: seven workload monitoring metrics from session-RPE", penulisTahun: "Wu dkk., 2024", kelayakan: "BUTUH DATA BARU (input RPE)" },
    { id: "P09", topik: "3 · Training Load", judul: "Acute:chronic workload ratio and load management for team sports: a multilevel meta-analysis", penulisTahun: "Ding dkk., 2026", kelayakan: "BISA SEKARANG (kerangka multi-penanda)" },
    { id: "P10", topik: "4 · Respirasi & Sakit Dini", judul: "Detection of Common Respiratory Infections, Including COVID-19, Using Consumer Wearable Devices in Health Care Workers: Prospective Model Validation Study", penulisTahun: "Esmaeilpour dkk., 2024", kelayakan: "BUTUH DATA BARU (label kejadian sakit)" },
    { id: "P11", topik: "4 · Respirasi & Sakit Dini", judul: "Pre-symptomatic detection of COVID-19 from smartwatch data", penulisTahun: "Mishra dkk., 2020 (fondasional)", kelayakan: "BISA SEKARANG (penanda deviasi)" },
    { id: "P12", topik: "5 · Body Battery & Skor Komposit", judul: "Readiness, recovery, and strain: an evaluation of composite health scores in consumer wearables", penulisTahun: "Doherty dkk., 2025", kelayakan: "BISA SEKARANG (aturan pelabelan/desain)" },
    { id: "P13", topik: "5 · Body Battery & Skor Komposit", judul: "Associations between ecological momentary assessment and passive sensor data in a large student sample", penulisTahun: "Siepe dkk., 2025", kelayakan: "BISA SEKARANG (aturan penafsiran)" },
    { id: "P14", topik: "6 · Stres & Circadian", judul: "Heart rate variability with circadian rhythm removed achieved high accuracy for stress assessment across all times throughout the day", penulisTahun: "Shen dkk., 2025", kelayakan: "TIDAK BISA JUJUR (metode persis)" },
    { id: "P15", topik: "6 · Stres & Circadian", judul: "Predicting stress in first-year college students using sleep data from wearable devices", penulisTahun: "Bloomfield dkk., 2024", kelayakan: "BISA SEKARANG (panel sinyal; prediksi stres subjektif: BUTUH DATA BARU)" },
    { id: "P16", topik: "7 · Biomekanik Lari", judul: "The Influence of Running Cadence on Biomechanics and Injury Prevention: A Systematic Review", penulisTahun: "Figueiredo dkk., 2025", kelayakan: "BISA SEKARANG (tren kadens personal)" },
    { id: "P17", topik: "7 · Biomekanik Lari", judul: "Assessing Trail Running Biomechanics: A Comparative Analysis of the Reliability of StrydTM and GARMINRP Wearable Devices", penulisTahun: "Berzosa dkk., 2024", kelayakan: "BISA SEKARANG (aturan intra-perangkat)" },
    { id: "P18", topik: "7 · Biomekanik Lari", judul: "Validation of Garmin HRM-Pro for Assessment of Spatiotemporal Parameters During Treadmill Running: Agreement with Three Motion Analysis Systems", penulisTahun: "Cabrera-Linares dkk., 2025", kelayakan: "BISA SEKARANG (tren personal, catatan bias)" },
    { id: "P19", topik: "8 · Tenis & Raket", judul: "Tournament recovery profiles and physical demands in a collegiate women's tennis team", penulisTahun: "Tendero-Ortiz dkk., 2024", kelayakan: "BISA SEKARANG (bagian HR/HRV saja)" },
    { id: "P20", topik: "8 · Tenis & Raket", judul: "Integration of wearable technologies in monitoring physical performance and psychological stress in tennis players", penulisTahun: "Wang, 2025", kelayakan: "BUTUH DATA BARU (untuk replikasi desain)" },
    { id: "P21", topik: "8 · Tenis & Raket", judul: "Effects of Physiological Load on Kinematic Variables Related to Tennis Serve Performance", penulisTahun: "Bilic dkk., 2025", kelayakan: "TIDAK BISA JUJUR (kinematika servis)" },
    { id: "P22", topik: "9 · Anomali Baseline Personal", judul: "Continuous Monitoring of Heart Rate Variability in Free-Living Conditions Using Wearable Sensors: Exploratory Observational Study", penulisTahun: "Gaur dkk., 2024", kelayakan: "BISA SEKARANG (versi agregat harian)" },
    { id: "P23", topik: "9 · Anomali Baseline Personal", judul: "Early detection of infectious diseases using wearable sensor data through personalized baseline deviation modelling", penulisTahun: "Cacheda dkk., 2026", kelayakan: "BISA SEKARANG (mekanisme deviasi; klaim deteksi: TIDAK BISA JUJUR)" },
  ],
};

// ---------- Roadmap Fitur (docs/FEATURE_ROADMAP.md) ----------
// 18 fitur: 9 SIAP DIBANGUN, 2 PERLU KEPUTUSAN USER, 1 PERLU DATA TAMBAHAN,
// 6 DITOLAK-JUJUR. Semua cara hitung deterministik oleh kode; angka dari field
// nyata. Belum ada fitur roadmap yang dibangun — ini rencana berdasar paper.
export interface RoadmapFeature { id: string; nama: string; status: "SIAP DIBANGUN" | "PERLU KEPUTUSAN USER" | "PERLU DATA TAMBAHAN" | "DITOLAK-JUJUR"; paper: string; effort?: string; ringkasan: string; pemilik?: string; verifier?: string }
export const ROADMAP_DATA: {
  dokumen: string; urutanEksekusi: string[];
  fitur: RoadmapFeature[];
  perluKeputusan: string[];
} = {
  dokumen: "garmin_base_graph/docs/FEATURE_ROADMAP.md",
  urutanEksekusi: [
    "Gelombang 1 (effort S, nilai tinggi, tanpa keputusan baru): F01, F02, F03, F04, F05 — semuanya memakai mesin baseline & field yang ada.",
    "Gelombang 2 (effort M): F06, F07, F09, lalu F08.",
    "Menunggu keputusan: F10, F11 (dan turunannya F12).",
    "Tidak dikerjakan: F13–F18, kecuali data/API berubah nyata di masa depan — pembukaannya kembali wajib lewat DECISION_NEEDED dengan bukti data baru.",
  ],
  fitur: [
    { id: "F01", nama: "Penanda Deviasi Multi-Sinyal Personal", status: "SIAP DIBANGUN", paper: "P22, P23, P11", effort: "S", ringkasan: "Per sinyal, skor deviasi robust = (nilai hari ini − median 28 hari) / (MAD × 1,4826) untuk RHR, HRV, respirasi tidur/bangun, langkah, dan tidur, memakai mesin baselines.py yang sudah ada. Penanda menonjol hanya bila minimal 2 sinyal menyimpang searah-buruk DAN bertahan 2 hari berurutan; setiap penanda dapat diurai per sinyal penyusunnya. Label UI: 'Deviasi dari kebiasaan Anda' — bukan risiko penyakit, bukan probabilitas infeksi.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F02", nama: "Keteraturan Tidur (Proksi, Berlabel Jujur)", status: "SIAP DIBANGUN", paper: "P04, P06", effort: "S", ringkasan: "Simpangan baku jam mulai tidur, jam bangun, dan titik tengah tidur pada jendela 28 hari, dalam menit; ditampilkan sebagai tiga angka + tren. Dilarang memakai nama 'SRI' — SRI persis butuh status tidur/bangun per menit (lihat F13).", pemilik: "computation", verifier: "verification-gate" },
    { id: "F03", nama: "Hutang Tidur dengan Peluruhan Lambat", status: "SIAP DIBANGUN", paper: "P05", effort: "S", ringkasan: "Defisit harian = maks(0, kebutuhan 8 jam dari config − durasi); hutang = jumlah defisit berbobot menurun eksponensial (usulan awal paruh waktu 14 hari, parameter di config). Satu malam panjang mengurangi hutang hanya sebesar surplus malam itu — tidak pernah melunasi seluruhnya seketika.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F04", nama: "Transparansi Body Battery & Skor Komposit", status: "SIAP DIBANGUN", paper: "P12, P13", effort: "S", ringkasan: "Tidak ada hitungan baru — perubahan pelabelan & penyajian: Body Battery selalu tampil bersama komponen mentahnya dan label tetap 'Skor komposit Garmin; formula tidak dipublikasikan dan belum tervalidasi peer-review sebagai skor'. Skor stres Garmin diberi keterangan 'indeks fisiologis Garmin, bukan ukuran stres psikologis yang dirasakan'.", pemilik: "frontend-qa-uiux + computation", verifier: "verification-gate + frontend-qa-uiux" },
    { id: "F05", nama: "Panel Konteks Mingguan Empat Sinyal Malam", status: "SIAP DIBANGUN", paper: "P15, P13", effort: "S", ringkasan: "Rata-rata aritmetik 7 hari untuk tidur, RHR, HRV malam, dan respirasi tidur (hanya hari dengan data; tampilkan n hari valid) ditampilkan berdampingan dengan tren stres sebagai panel konteks di Tren. Tanpa skor prediksi stres subjektif.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F06", nama: "ACWR Kontekstual Multi-Penanda", status: "SIAP DIBANGUN", paper: "P07, P09, P03", effort: "M", ringkasan: "Beban akut = jumlah activityTrainingLoad 7 hari terakhir; beban kronis = rata-rata mingguan jumlah beban 28 hari terakhir (uncoupled: jendela akut tidak termasuk di kronis — metode dinyatakan di UI); ACWR = akut / kronis bila kronis > 0. Pita 0,8–1,3 ditampilkan sebagai 'pita asosiasi literatur olahraga tim, bukan ambang aman pribadi'. ACWR selalu tampil bersama panel pemulihan (HRV/tidur/RHR); dilarang skor prediksi cedera.", pemilik: "computation", verifier: "verification-gate + diagnostics-supervisor" },
    { id: "F07", nama: "Profil Pemulihan Tenis H+1 / H+2", status: "SIAP DIBANGUN", paper: "P19", effort: "S–M", ringkasan: "Untuk tiap sesi tennis_v2 (14 sesi nyata), deviasi robust HRV dan RHR pada dua malam berikutnya; agregat median deviasi pasca-tenis vs hari biasa ditampilkan di ringkasan olahraga. Tanpa klaim neuromuskular — tidak ada datanya.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F08", nama: "Tren Biomekanik Lari Personal (Intra-Perangkat)", status: "SIAP DIBANGUN", paper: "P16, P17, P18", effort: "M", ringkasan: "Per metrik (kadens, GCT, stride length, osilasi vertikal, power), median personal dan rentang antar-kuartil dari sesi sebelumnya pada kelompok kecepatan mirip; sesi baru ditandai hanya bila di luar rentang kebiasaan pribadi. Perbandingan hanya intra-perangkat (Forerunner 965 yang sama). Tanpa target kadens absolut — angka 180 dilarang sebagai target.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F09", nama: "Panduan Beban Berbasis Pita HRV (Saran, Bukan Resep)", status: "SIAP DIBANGUN", paper: "P03, P01, P02", effort: "M", ringkasan: "Aturan pita kode: HRV di dalam pita baseline = 'sesuai kebiasaan'; di bawah pita bawah pada 2 malam berurutan = saran teks tetap 'pertimbangkan sesi lebih ringan hari ini' (kalimat dari kode, bukan karangan model). Perubahan satu malam tidak pernah memicu saran. Tanpa norma populasi dan tanpa klaim peningkatan performa.", pemilik: "computation + ai-chat-guardrails", verifier: "verification-gate + tool-ai-guardrails" },
    { id: "F10", nama: "Skor Kesiapan Komposit Transparan Buatan Sendiri", status: "PERLU KEPUTUSAN USER", paper: "P12, P03, P22", effort: "M", ringkasan: "Bila user ingin pengganti Training Readiness (yang tidak diekspos API), satu-satunya bentuk jujur adalah skor komposit dengan formula terbuka: rata-rata tertimbang skor deviasi F01 dengan bobot tertulis di config dan ditampilkan penuh di UI, diberi nama yang tidak meniru istilah Garmin. Perlu keputusan karena membangun skor tunggal berisiko Goodhart (skor jadi target harian) dan tumpang tindih makna dengan F01; alternatifnya cukup F01 + F09 tanpa skor tunggal.", pemilik: "computation (bila disetujui)", verifier: "verification-gate" },
    { id: "F11", nama: "Input Subjektif di Jurnal: RPE Sesi, Kejadian Sakit, Stres Dirasakan", status: "PERLU KEPUTUSAN USER", paper: "P08, P10, P20, P15", effort: "M", ringkasan: "Tiga field opsional baru di Jurnal Space salinan (RPE 1–10 per sesi, penanda 'sakit/gejala' per hari, stres dirasakan 1–5 berkala), disimpan di DB Space salinan lalu diteruskan ke pipeline sebagai life_events terstruktur. Perlu keputusan karena menambah beban input harian dan mengubah skema data (wilayah Human Gate). Tanpa ini, F12 tidak bisa naik kelas.", pemilik: "frontend-qa-uiux + data-ingestion (bila disetujui)", verifier: "verification-gate" },
    { id: "F12", nama: "Metrik Beban Subjektif EWMA/Monotony ala sRPE", status: "PERLU DATA TAMBAHAN", paper: "P08", effort: "S setelah F11 berjalan beberapa minggu", ringkasan: "Data yang kurang: session-RPE konsisten (bergantung F11 disetujui dan diisi). activityTrainingLoad objektif TIDAK boleh dinamai ulang sebagai sRPE. Bila data ada: EWMA beban akut/kronis dari sRPE × durasi, rumus tertulis, ditampilkan sebagai indikator konteks seperti F06.", pemilik: "computation", verifier: "verification-gate" },
    { id: "F13", nama: "Sleep Regularity Index (SRI) Persis", status: "DITOLAK-JUJUR", paper: "P04, P06", ringkasan: "P04/P06 memakai status tidur/bangun kontinu per menit; API hanya memberi jam mulai/akhir tidur harian. Menghitung 'SRI' dari data itu adalah fabrikasi metrik. Penggantinya yang jujur sudah ada: F02 (proksi berlabel)." },
    { id: "F14", nama: "Deteksi / Probabilitas Infeksi atau Penyakit", status: "DITOLAK-JUJUR", paper: "P10, P23", ringkasan: "P10 menunjukkan nilai prediktif positif hanya 4%–10% bahkan dengan label tes terkonfirmasi; P23 mencapai F1 0,784 hanya pada dataset riset berlabel. Pipeline tidak punya label diagnosis, jadi kinerja apa pun yang ditampilkan adalah karangan, dan label penyakit melanggar lantai faktual/medikal (A7). Yang dibangun hanya penanda deviasi netral: F01." },
    { id: "F15", nama: "Analisis Teknik Servis Tenis / Kinematika Raket", status: "DITOLAK-JUJUR", paper: "P21", ringkasan: "P21 membutuhkan IMU segmen tubuh, kecepatan dan akurasi servis. Jam tangan hanya memberi HR/durasi/beban sesi. Saran teknik dari data itu berisiko cedera bahu/siku. Beban & pemulihan tenis yang jujur sudah dicakup F07." },
    { id: "F16", nama: "Menampilkan Training Readiness atau VO2max", status: "DITOLAK-JUJUR", paper: "fakta API proyek", ringkasan: "trainingReadiness.available = false di snapshot dan tidak ada field VO2max. Menampilkan skor pengganti dengan nama itu melanggar A7. Pengganti yang mungkin hanya lewat keputusan eksplisit: F10 (nama dan formula sendiri, terbuka)." },
    { id: "F17", nama: "Prediksi Stres Psikologis / Gejala Kesehatan Mental dari Wearable", status: "DITOLAK-JUJUR", paper: "P13, P06, P15", ringkasan: "P13: asosiasi stres Garmin dengan stres dirasakan mendekati nol pada kebanyakan individu; P06 dan P15 adalah asosiasi kelompok, bukan inferensi individu, dan butuh skala subjektif tervalidasi. Menginferensikan status psikologis user dari skor Garmin adalah klaim tanpa dasar dan berisiko. Panel sinyal jujurnya ada di F05." },
    { id: "F18", nama: "Penilaian Stres Intraday dengan Detrend Sirkadian", status: "DITOLAK-JUJUR", paper: "P14", ringkasan: "P14 membutuhkan HRV jangka pendek intraday multi-waktu + label; pipeline hanya punya agregat stres harian dan HRV malam. Prinsip paper dicatat sebagai peringatan desain di dokumen riset, metodenya tidak diimplementasikan." },
  ],
  perluKeputusan: [
    "Gelombang fitur: setujui Gelombang 1 (F01–F05, semua effort S) untuk dibangun sebagai step berikutnya di salinan Graph, atau pilih subset.",
    "F10 Skor kesiapan komposit transparan buatan sendiri: bangun (formula terbuka di config, nama sendiri) atau cukup F01+F09 tanpa skor tunggal.",
    "F11 Input subjektif di Jurnal (RPE sesi, penanda sakit, stres dirasakan): setujui penambahan field + perubahan skema life_events, atau tunda — tanpa ini F12 (EWMA sRPE) tetap PERLU DATA TAMBAHAN.",
    "Metode ACWR F06: coupled vs uncoupled (usulan koordinator: uncoupled, dinyatakan di UI) — dicatat sebagai keputusan di DECISIONS salinan saat F06 dibangun.",
    "Fase runtime multi-agen live (orkestrasi paralel + tabel pesan persisten): jadikan fase berikutnya setelah Space salinan selesai, atau tetap mode dokumen dulu.",
    "Cron salinan Graph: tetap tanpa cron (keputusan saat ini) sampai user memutuskan aktivasi/jadwal geser.",
  ],
};
