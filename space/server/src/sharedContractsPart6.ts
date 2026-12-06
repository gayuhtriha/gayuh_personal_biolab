// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_PART6 = {
 "agenRegistri": {
  "agents": [
   {
    "file": "agents/orchestrator.md",
    "id": "orchestrator",
    "jenis": "kode deterministik (sync.py dan followup.py) plus peran supervisi run",
    "nama": "Orchestrator",
    "node_graph": [
     "cron-trigger",
     "sync-orchestrator",
     "followup-decider"
    ],
    "peran_graph": "ROUTER + SUPERVISOR",
    "wilayah_kerja": "Staging run, sync_status.json, dan blocked/ di garmin_base_graph; satu-satunya penulis transisi run; penerus DECISION_NEEDED ke human-gate."
   },
   {
    "file": "agents/data-ingestion.md",
    "id": "data-ingestion",
    "jenis": "kode deterministik (garmin_helper.py, raw_store.py, history_store.py)",
    "nama": "Data Ingestion",
    "node_graph": [
     "garmin-fetch",
     "raw-store",
     "history-writer"
    ],
    "peran_graph": "EXECUTOR",
    "wilayah_kerja": "Staging, raw/ terindeks, dan history.db di garmin_base_graph; penulis tunggal tabel daily dan activities."
   },
   {
    "file": "agents/computation.md",
    "id": "computation",
    "jenis": "kode deterministik (modul calc dan build_snapshot.py)",
    "nama": "Computation",
    "node_graph": [
     "calc-completeness",
     "calc-baselines",
     "calc-strain-recovery",
     "calc-ambient-strain",
     "calc-sports-summary",
     "calc-health-life",
     "snapshot-synthesizer"
    ],
    "peran_graph": "EXECUTOR + SYNTHESIZER",
    "wilayah_kerja": "Read-only history.db dan config; menulis hanya hasil hitung di staging dan snapshot kandidat di garmin_base_graph."
   },
   {
    "file": "agents/verification-gate.md",
    "id": "verification-gate",
    "jenis": "alat deterministik (schema_contract.py, tests_pipeline.py) dan kode gate (deploy_tools.py); konteks bersih",
    "nama": "Verification Gate",
    "node_graph": [
     "tool-schema-contract",
     "tool-pipeline-tests",
     "deploy-gate"
    ],
    "peran_graph": "ANCHOR + VERIFIER",
    "wilayah_kerja": "Read-only terhadap kandidat, history.db, dan config; menulis hanya putusan terbit ke snapshot.json atau karantina ke blocked/ di garmin_base_graph."
   },
   {
    "file": "agents/ai-chat-guardrails.md",
    "id": "ai-chat-guardrails",
    "jenis": "kode deterministik router dan query, agen model untuk chat, kode dan aturan guardrails",
    "nama": "AI Chat dan Guardrails",
    "node_graph": [
     "ai-router-3layer",
     "tool-query-history",
     "ai-chat",
     "tool-ai-guardrails"
    ],
    "peran_graph": "ROUTER + EXECUTOR + ANCHOR + VERIFIER",
    "wilayah_kerja": "Chat dan riwayat hanya di DB Space salinan gayuh-biolab-graph; read-only snapshot terbit dan history.db lewat query deterministik."
   },
   {
    "file": "agents/diagnostics-supervisor.md",
    "id": "diagnostics-supervisor",
    "jenis": "pengawas antar-run bersama tab Diagnostik; di luar run produksi",
    "nama": "Diagnostics Supervisor",
    "node_graph": [
     "outer-loop-supervisor"
    ],
    "peran_graph": "SUPERVISOR / OUTER_LOOP",
    "wilayah_kerja": "Laporan pengawasan dan dokumen graph di garmin_base_graph; tidak menulis snapshot atau history.db; pola FAIL 3 kali atau lebih menjadi usulan cek permanen."
   },
   {
    "file": "agents/research-development.md",
    "id": "research-development",
    "jenis": "agen pendukung riset; tanpa node produksi dan tanpa edge data ke pipeline",
    "nama": "Research and Development",
    "node_graph": [],
    "peran_graph": "PENDUKUNG / PENGUSUL (di luar pipeline produksi)",
    "wilayah_kerja": "Laporan riset dan audit di garmin_base_graph; hanya mengusulkan, tidak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode produksi."
   },
   {
    "file": "agents/frontend-qa-uiux.md",
    "id": "frontend-qa-uiux",
    "jenis": "agen pendukung QA; node space-server adalah wilayah ujinya, bukan node miliknya",
    "nama": "Frontend QA dan UI/UX",
    "node_graph": [
     "space-server"
    ],
    "peran_graph": "VERIFIER (frontend) + EXECUTOR (perbaikan frontend salinan)",
    "wilayah_kerja": "Frontend Space salinan gayuh-biolab-graph saja dan laporan QA di garmin_base_graph; tidak mengubah logika pipeline, skema, rumus, atau Space lama."
   },
   {
    "file": "agents/human-gate.md",
    "id": "human-gate",
    "jenis": "manusia, bukan agen otonom; node keputusan di luar sistem",
    "nama": "Human Gate (user TRI)",
    "node_graph": [
     "human-gate"
    ],
    "peran_graph": "HUMAN_GATE",
    "wilayah_kerja": "Di luar sistem: satu-satunya pemegang wewenang mengubah anchor A1-A10, kalibrasi config v6, konfirmasi MCU dan lab, aktivasi cron salinan, dan persetujuan deploy."
   },
   {
    "file": "agents/ai-engineer-insight.md",
    "id": "ai-engineer-insight",
    "jenis": "agen pendukung analisis; tanpa node produksi dan tanpa edge data ke pipeline",
    "nama": "AI Engineer & Insight",
    "node_graph": [],
    "peran_graph": "PENDUKUNG / PENGUSUL + PENEMU (di luar pipeline produksi)",
    "wilayah_kerja": "Laporan analisis dan wawasan di garmin_base_graph; menganalisis read-only history.db dan snapshot terbit pada siklus pemicu (setiap sinkron manual selesai + peristiwa, D89-G/D90-G); hanya mengusulkan lewat pesan, tidak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode produksi. Modul hitung hasil usulannya adalah wilayah computation."
   }
  ],
  "bahasa": "id",
  "comms": {
   "amplop": "PESAN AGEN | ID: MSG-GBG-<YYYYMMDD>-<NNN> | REF: <ID pesan yang dijawab, atau -> | DARI: <id agen> | KE: <id agen, atau broadcast khusus LEARNING_SHARE> | JENIS: <7 jenis> | TOPIK: <kebab-case> | PRIORITAS: normal | tinggi | ISI: <ringkas dan spesifik> | BUKTI: <data pendukung, atau belum ada (HIPOTESIS)> | TINDAK LANJUT: <tindakan konkret yang diminta> | BATAS TANGGAPAN: <siklus kerja berikutnya penerima>",
   "aturan": [
    "Pesan sebaya adalah usulan, bukan perintah; pesan tidak mengubah status run, kontrak, skema, kalibrasi, atau anchor secara langsung.",
    "Penerima wajib menanggapi DITERIMA, DITOLAK beserta alasan, atau DITERUSKAN, paling lambat pada siklus kerja berikutnya; tanggapan adalah pesan baru dengan REF ke ID asal.",
    "Setelah hop ke-2 pesan berhenti sebagai keputusan penerima terakhir atau naik menjadi DECISION_NEEDED ke orchestrator; hal yang menyentuh anchor dan kontrak diteruskan orchestrator ke human-gate.",
    "Klaim pola tanpa data pendukung wajib ditandai HIPOTESIS pada kolom BUKTI.",
    "Konflik antar agen yang buntu setelah satu pertukaran tanggapan diputuskan orchestrator untuk hal operasional dan diteruskan ke human-gate untuk hal anchor, kontrak, dan aturan bisnis.",
    "Tidak ada pesan, log, atau konteks yang boleh memuat kredensial."
   ],
   "jenis_pesan": [
    "PROPOSAL",
    "PROBLEM_REPORT",
    "SOLUTION_OFFER",
    "RECOMMENDATION",
    "HELP_REQUEST",
    "LEARNING_SHARE",
    "DECISION_NEEDED"
   ],
   "maks_hop": 2
  },
  "graph": {
   "anchors_dirujuk": [
    {
     "id": "A1",
     "nama": "Satu sumber kebenaran: history.db",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A2",
     "nama": "Kontrak skema snapshot",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A3",
     "nama": "Suite tes pipeline",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A4",
     "nama": "Kalibrasi produksi config v6",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A5",
     "nama": "Kerahasiaan kredensial",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A6",
     "nama": "Prinsip data 3 lapis",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A7",
     "nama": "Lantai faktual AI semua mode",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A8",
     "nama": "Aturan tampilan",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A9",
     "nama": "Gerbang deploy, manifest, dan D12",
     "sumber": "graph/graph.yaml"
    },
    {
     "id": "A10",
     "nama": "Nilai Fakta Acuan hanya di Diagnostik",
     "sumber": "graph/graph.yaml"
    }
   ],
   "catatan_anchor": "Anchor hanya dirujuk di sini; isi lengkapnya hidup di graph/graph.yaml dan tidak boleh diubah oleh agen mana pun. Perubahan anchor hanya lewat DECISION_NEEDED ke human-gate.",
   "definisi": "graph/graph.yaml",
   "id": "gayuh-biolab-graph",
   "isolasi": "Salinan ini hanya bekerja di garmin_base_graph dan Space salinan gayuh-biolab-graph. Produksi lama garmin_base dan Space lama tidak boleh disentuh.",
   "jendela_larangan_deploy_d12": "15 menit sebelum sampai 15 menit sesudah cron 06:30, 12:30, 21:30 WIB",
   "jumlah_edge": 27,
   "jumlah_node": 23,
   "versi": "1.2"
  },
  "project": "gayuh-biolab-graph",
  "zona_waktu": "Asia/Jakarta"
 },
 "plugins": {
  "jumlah": 7,
  "daftar": [
   {
    "module_id": "FP-01-sirkadian-sri",
    "formula_version": "sri-v1",
    "min_data_requirements": {
     "hariBerjendelaTidurDalam28Hari": 14,
     "sumber": "daily.sleep_start/end_local + life_events tidur_siang"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Sirkadian: keteraturan jam tidur dihitung dari jendela tidur tercatat.",
    "chat_keywords": [
     "sirkadian",
     "jetlag",
     "jam tidur",
     "keteraturan tidur",
     "ritme tidur",
     "tidur teratur",
     "social jetlag"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "keteraturanSirkadian"
   },
   {
    "module_id": "FP-02-olahraga-intermiten",
    "formula_version": "intermiten-v1",
    "min_data_requirements": {
     "sesiRelevanMinimum": 1,
     "sumber": "activities + series.db:activity_series & hr_series"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Intermiten: lonjakan anaerobik, pemulihan detak, dan jeda pendinginan sesudah sesi raket/malam dihitung.",
    "chat_keywords": [
     "tenis",
     "raket",
     "intermiten",
     "cooldown",
     "pendinginan",
     "lonjakan",
     "anaerobik",
     "pemulihan detak",
     "hrr",
     "bulu tangkis"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "kecerdasanIntermiten"
   },
   {
    "module_id": "FP-03-termal-aqi",
    "formula_version": "termal-aqi-v1",
    "min_data_requirements": {
     "sesiLuarRuangTercakupCuacaMinimum": 1,
     "sesiSampelKoreksiPersonal": 8,
     "sumber": "activities luar ruang + cuaca_konteks (cache SQLite / Open-Meteo)"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Termal & udara: pengaruh panas dan polusi terhadap efisiensi sesi luar ruang dihitung dari cuaca jam sesi.",
    "chat_keywords": [
     "panas",
     "lembap",
     "polusi",
     "aqi",
     "pm2.5",
     "cuaca",
     "heat index",
     "indeks panas",
     "efisiensi",
     "udara"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "efisiensiTermalAqi"
   },
   {
    "module_id": "FP-04-simulator-skenario",
    "formula_version": "simulator-v1",
    "min_data_requirements": {
     "hariRiwayatTrimpMinimum": 14,
     "sumber": "beban_trimp.daily_trimp + kesiapan hari ini"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Simulator: matriks beban x tidur deterministik untuk keputusan besok.",
    "chat_keywords": [
     "simulasi",
     "skenario",
     "simulator",
     "kalau latihan",
     "besok",
     "keputusan beban"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "simulatorKeputusan"
   },
   {
    "module_id": "FP-05-eksperimen-n1",
    "formula_version": "n1-v1",
    "min_data_requirements": {
     "ujiAktifMinimum": 1,
     "sumber": "n1_trials + n1_adherence (migrasi v5)"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Eksperimen N=1: belum ada uji aktif; uji mandiri terstruktur ABBA/BAAB.",
    "chat_keywords": [
     "eksperimen",
     "trial",
     "uji n=1",
     "n=1",
     "uji mandiri",
     "kafein",
     "percobaan"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "eksperimenMandiri"
   },
   {
    "module_id": "FP-06-detektor-overreaching",
    "formula_version": "overreaching-v1",
    "min_data_requirements": {
     "hariHrvDalam35Hari": 28,
     "sumber": "daily.hrv_last_night + beban_trimp + life_events perasaan_pagi"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Overreaching: triangulasi beban, HRV, dan keragaman HRV untuk kejenuhan parasimpatik diam-diam.",
    "chat_keywords": [
     "overreaching",
     "jenuh",
     "latihan berlebih",
     "parasimpatik",
     "saturasi",
     "kelelahan diam"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "detektorOverreaching"
   },
   {
    "module_id": "FP-07-trajektori-klinis-mcu",
    "formula_version": "mcu-v1",
    "min_data_requirements": {
     "pemeriksaanMcuMinimum": 2,
     "sumber": "health_records tervalidasi + daily + beban_trimp + FP-01 sirkadian_sri"
    },
    "attention_level": "tenang",
    "chat_digest_1line": "Trajektori klinis MCU: hasil pemeriksaan dibaca bersama kebiasaan wearable 30/90 hari sebelumnya.",
    "chat_keywords": [
     "mcu",
     "lab",
     "darah",
     "kolesterol",
     "pemeriksaan",
     "hba1c",
     "ldl",
     "asam urat",
     "trigliserida",
     "tekanan darah",
     "klinis"
    ],
    "jumlah_hermetic_tests": 8,
    "schema_keys": [
     "kunciSnapshot",
     "medanData",
     "statusAktif",
     "statusKalibrasi"
    ],
    "kunciSnapshot": "trajektoriKlinisMcu"
   }
  ]
 }
} as const;
