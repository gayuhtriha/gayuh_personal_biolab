// Data multi-agen terbangkitkan (WP-5: dipisah dari graphData.ts agar < 500 baris; isi identik).
export interface MultiAgent { id: string; nama: string; peranGraph: string; jenis: string; wilayahKerja: string; nodeGraph: string[]; catatan?: string }
export const MULTIAGEN_DATA = {
 "versiLayer": "1.2",
 "dokumenSistem": "docs/SISTEM_MULTIAGEN.md",
 "registriAgen": "agents.json",
 "cakupanNode": "10 agen memetakan 23/23 node graph (research-development dan ai-engineer-insight sengaja 0 node produksi; space-server terpetakan sebagai wilayah verifikasi frontend-qa-uiux).",
 "batasJujur": "Sistem multi-agen ini adalah definisi + aturan dokumen + protokol komunikasi: belum ada runtime orkestrasi agen live, belum ada tabel pesan persisten antar agen, dan fan-out hitung masih logis/dokumenter (runtime Python tetap serial di build_snapshot.py). Menghidupkannya adalah fase berikutnya dan membutuhkan keputusan user.",
 "agen": [
  {
   "id": "orchestrator",
   "nama": "Orchestrator",
   "peranGraph": "ROUTER + SUPERVISOR",
   "jenis": "kode deterministik (sync.py dan followup.py) plus peran supervisi run",
   "wilayahKerja": "Staging run, sync_status.json, dan blocked/ di garmin_base_graph; satu-satunya penulis transisi run; penerus DECISION_NEEDED ke human-gate.",
   "nodeGraph": [
    "cron-trigger",
    "sync-orchestrator",
    "followup-decider"
   ]
  },
  {
   "id": "data-ingestion",
   "nama": "Data Ingestion",
   "peranGraph": "EXECUTOR",
   "jenis": "kode deterministik (garmin_helper.py, raw_store.py, history_store.py)",
   "wilayahKerja": "Staging, raw/ terindeks, dan history.db di garmin_base_graph; penulis tunggal tabel daily dan activities.",
   "nodeGraph": [
    "garmin-fetch",
    "raw-store",
    "history-writer"
   ]
  },
  {
   "id": "computation",
   "nama": "Computation",
   "peranGraph": "EXECUTOR + SYNTHESIZER",
   "jenis": "kode deterministik (modul calc dan build_snapshot.py)",
   "wilayahKerja": "Read-only history.db dan config; menulis hanya hasil hitung di staging dan snapshot kandidat di garmin_base_graph.",
   "nodeGraph": [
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
   "nama": "Verification Gate",
   "peranGraph": "ANCHOR + VERIFIER",
   "jenis": "alat deterministik (schema_contract.py, tests_pipeline.py) dan kode gate (deploy_tools.py); konteks bersih",
   "wilayahKerja": "Read-only terhadap kandidat, history.db, dan config; menulis hanya putusan terbit ke snapshot.json atau karantina ke blocked/ di garmin_base_graph.",
   "nodeGraph": [
    "tool-schema-contract",
    "tool-pipeline-tests",
    "deploy-gate"
   ]
  },
  {
   "id": "ai-chat-guardrails",
   "nama": "AI Chat dan Guardrails",
   "peranGraph": "ROUTER + EXECUTOR + ANCHOR + VERIFIER",
   "jenis": "kode deterministik router dan query, agen model untuk chat, kode dan aturan guardrails",
   "wilayahKerja": "Chat dan riwayat hanya di DB Space salinan gayuh-biolab-graph; read-only snapshot terbit dan history.db lewat query deterministik.",
   "nodeGraph": [
    "ai-router-3layer",
    "tool-query-history",
    "ai-chat",
    "tool-ai-guardrails"
   ]
  },
  {
   "id": "diagnostics-supervisor",
   "nama": "Diagnostics Supervisor",
   "peranGraph": "SUPERVISOR / OUTER_LOOP",
   "jenis": "pengawas antar-run bersama tab Diagnostik; di luar run produksi",
   "wilayahKerja": "Laporan pengawasan dan dokumen graph di garmin_base_graph; tidak menulis snapshot atau history.db; pola FAIL 3 kali atau lebih menjadi usulan cek permanen.",
   "nodeGraph": [
    "outer-loop-supervisor"
   ]
  },
  {
   "id": "research-development",
   "nama": "Research and Development",
   "peranGraph": "PENDUKUNG / PENGUSUL (di luar pipeline produksi)",
   "jenis": "agen pendukung riset; tanpa node produksi dan tanpa edge data ke pipeline",
   "wilayahKerja": "Laporan riset dan audit di garmin_base_graph; hanya mengusulkan, tidak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode produksi.",
   "nodeGraph": [],
   "catatan": "Sengaja tanpa node produksi: wilayahnya riset, usulan fitur, dan audit graph. Usulannya masuk pipeline fitur hanya lewat diagnostics-supervisor lalu DECISION_NEEDED ke human-gate."
  },
  {
   "id": "frontend-qa-uiux",
   "nama": "Frontend QA dan UI/UX",
   "peranGraph": "VERIFIER (frontend) + EXECUTOR (perbaikan frontend salinan)",
   "jenis": "agen pendukung QA; node space-server adalah wilayah ujinya, bukan node miliknya",
   "wilayahKerja": "Frontend Space salinan gayuh-biolab-graph saja dan laporan QA di garmin_base_graph; tidak mengubah logika pipeline, skema, rumus, atau Space lama.",
   "nodeGraph": [
    "space-server"
   ],
   "catatan": "space-server dicantumkan sebagai wilayah VERIFIKASI, bukan kepemilikan logika: agen ini menguji Space gayuh-biolab-graph dan boleh memperbaiki frontend salinan, tidak mengubah logika pipeline/skema di balik space-server."
  },
  {
   "id": "human-gate",
   "nama": "Human Gate (user TRI)",
   "peranGraph": "HUMAN_GATE",
   "jenis": "manusia, bukan agen otonom; node keputusan di luar sistem",
   "wilayahKerja": "Di luar sistem: satu-satunya pemegang wewenang mengubah anchor A1-A10, kalibrasi config v6, konfirmasi MCU dan lab, aktivasi cron salinan, dan persetujuan deploy.",
   "nodeGraph": [
    "human-gate"
   ],
   "catatan": "Bukan agen otonom: user TRI, satu-satunya yang boleh mengubah anchor, kalibrasi, skema/kontrak, mengaktifkan cron salinan, dan menyetujui deploy."
  },
  {
   "id": "ai-engineer-insight",
   "nama": "AI Engineer & Insight",
   "peranGraph": "PENDUKUNG / PENGUSUL + PENEMU (di luar pipeline produksi)",
   "jenis": "agen pendukung analisis; tanpa node produksi dan tanpa edge data ke pipeline",
   "wilayahKerja": "Laporan analisis dan wawasan di garmin_base_graph; menganalisis read-only history.db dan snapshot terbit pada siklus pemicu (setiap sinkron manual selesai + peristiwa, D89-G/D90-G); hanya mengusulkan lewat pesan, tidak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode produksi. Modul hitung hasil usulannya adalah wilayah computation.",
   "nodeGraph": [],
   "catatan": "Sengaja tanpa node produksi: wilayahnya analisis data user per siklus pemicu (setiap sinkron manual selesai, D89-G; dan peristiwa taksonomi, D90-G), penemuan pola & keunikan berbasis ambang bukti blok penghubung, dan usulan fitur analisis. Modul hitung hasil usulannya (analisis_pasca_olahraga.py, D92-G) adalah wilayah computation di dalam node yang sudah ada. Node khusus untuk agen ini = perubahan graph, hanya lewat DECISION_NEEDED (usulan terbuka MSG-GBG-20261202-084)."
  }
 ],
 "comms": {
  "amplop": "PESAN AGEN | ID: MSG-GBG-<YYYYMMDD>-<NNN> | REF: <ID pesan yang dijawab, atau -> | DARI: <id agen> | KE: <id agen, atau broadcast khusus LEARNING_SHARE> | JENIS: <7 jenis> | TOPIK: <kebab-case> | PRIORITAS: normal | tinggi | ISI: <ringkas dan spesifik> | BUKTI: <data pendukung, atau belum ada (HIPOTESIS)> | TINDAK LANJUT: <tindakan konkret yang diminta> | BATAS TANGGAPAN: <siklus kerja berikutnya penerima>",
  "jenisPesan": [
   "PROPOSAL",
   "PROBLEM_REPORT",
   "SOLUTION_OFFER",
   "RECOMMENDATION",
   "HELP_REQUEST",
   "LEARNING_SHARE",
   "DECISION_NEEDED"
  ],
  "maksHop": 2,
  "aturan": [
   "Pesan sebaya adalah usulan, bukan perintah; pesan tidak mengubah status run, kontrak, skema, kalibrasi, atau anchor secara langsung.",
   "Penerima wajib menanggapi DITERIMA, DITOLAK beserta alasan, atau DITERUSKAN, paling lambat pada siklus kerja berikutnya; tanggapan adalah pesan baru dengan REF ke ID asal.",
   "Setelah hop ke-2 pesan berhenti sebagai keputusan penerima terakhir atau naik menjadi DECISION_NEEDED ke orchestrator; hal yang menyentuh anchor dan kontrak diteruskan orchestrator ke human-gate.",
   "Klaim pola tanpa data pendukung wajib ditandai HIPOTESIS pada kolom BUKTI.",
   "Konflik antar agen yang buntu setelah satu pertukaran tanggapan diputuskan orchestrator untuk hal operasional dan diteruskan ke human-gate untuk hal anchor, kontrak, dan aturan bisnis.",
   "Tidak ada pesan, log, atau konteks yang boleh memuat kredensial."
  ]
 },
 "pipelines": [
  {
   "nama": "Run Sinkron",
   "alur": "orchestrator -> data-ingestion -> computation (fan-out 7 modul) -> verification-gate -> snapshot terbit/karantina (edge mengikuti graph di atas)"
  },
  {
   "nama": "Pertanyaan AI",
   "alur": "space-server -> ai-chat-guardrails (router 3 lapis -> query-history bersyarat -> ai-chat -> guardrails) -> space-server"
  },
  {
   "nama": "Siklus Fitur",
   "alur": "research-development -> diagnostics-supervisor -> human-gate (DECISION_NEEDED) -> implementasi dev salinan -> verification-gate -> frontend-qa-uiux bila menyentuh Space -> deploy (tanpa jendela D12 — dicabut D169-G)"
  }
 ]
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
