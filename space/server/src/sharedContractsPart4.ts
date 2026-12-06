// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_GRAPH_A = {
 "id": "gayuh-biolab-graph",
 "versi": "1.2",
 "tanggal": "2026-12-05",
 "riwayat_versi": "1.0 definisi graph awal (23 node, 27 edge, anchor A1-A10). 1.1 menambahkan layer multi-agen (bagian layer_multiagen di bawah) atas permintaan user untuk sistem multi-agen lengkap; node, edge, dan 10 anchor TIDAK berubah dari 1.0. 1.2 (D169-G, Transformasi v3.0 WP-10): mencatat arsitektur akhir — basis data pendamping series.db di samping history.db, kontrak istimewa execPipelineTool (operasi tanpa-shell berdaftar-putih), arsitektur FeaturePlugin FP-01..FP-07 + registri pusat feature_plugin.py, tabel materialisasi derived_daily, tabel kalibrasi bertanggal parameter_epochs; teks usang Jangkar A3 dan A4 diperbaiki ke keadaan saat ini; aturan jendela cron D12 DICABUT dari salinan ini (salinan tanpa cron, sesuai D169-G); amplop MSG-GBG tidak lagi wajib untuk koordinasi internal rutin (R-DEV-12).",
 "sumber_salinan": {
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
  "jendela_larangan_deploy": "TIDAK ADA — D12 dicabut dari salinan ini oleh D169-G (salinan pengembangan tanpa cron otomatis; aturan jendela cron hanya berlaku untuk produksi)",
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
   "isi": "snapshot.json wajib schemaVersion 10 (daftar-putih ketat, 62 kunci tingkat atas termasuk blok perangkat, blok petaPanasDetakJam dan 7 blok plugin) dan lolos validate_snapshot. Blok wajib termasuk dailyHistoryCompact, monthlyAggregates, baselines, ambientStrain, physicalStrainNeuralRecovery, sportsSummary7d, healthRecords, lifeEvents, aiGuardrails, petaPanasDetakJam.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A3",
   "nama": "Suite tes pipeline — tests_pipeline.py (gerbang Diagnostik)",
   "isi": "Suite pipeline tests_pipeline.py (162 tes: invarian live + penuh) dan suite hermetik tests_hermetik.py atas fikstur sintetis wajib 0 FAIL pada gerbang master; tes tidak boleh dilemahkan / nilai acuan tidak boleh diubah agar lulus — penyelarasan ekspektasi hanya sah bila perilaku resmi berubah oleh keputusan tercatat, dengan alasan tertulis per tes.",
   "dapat_diubah_oleh_agen": false
  },
  {
   "id": "A4",
   "nama": "Kalibrasi salinan — config.json v9 via config_store.py",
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
   "nama": "Gerbang deploy & manifest kode — deploy_tools.py + code_manifest.json + close_round_gate.py",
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
   "tugas": "Validasi snapshot kandidat terhadap kontrak schemaVersion 10",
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
 ]
} as const;
