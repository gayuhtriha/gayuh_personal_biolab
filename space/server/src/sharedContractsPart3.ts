// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_CEKANGKA_B = {
 "registriSitasi": {
  "P01": {
   "judul": "Validation of nocturnal resting heart rate and heart rate variability in consumer wearables",
   "teks": "Validation of nocturnal resting heart rate and heart rate variability in consumer wearables Temuan inti: Lima wearable (Garmin Fenix 6, Oura Gen 3, Oura Gen 4, Polar Grit X Pro, WHOOP 4.0) dibandingkan dengan referensi ECG pada 13 orang dewasa sehat selama 536 malam. Untuk HRV malam, kesesuaian Garmin Fenix 6 terhadap ECG adalah yang kedua terendah (CCC 0,87; MAPE 10,52%), di bawah Oura dan WHOOP; Garmin bahkan dikeluarkan dari analisis resting heart rate karena inkonsistensi metodologis. Kesimpulan penulis: akurasi antarperangkat berbeda nyata dan perangkat tidak dapat dipertukarkan.\n- Data yang dibutuhkan: HRV malam dan resting heart rate dari wearable, dibandingkan terhadap ECG referensi.\n- Data tersedia di Gayuh? Ya, sebagian: hrv_last_night, hrv_weekly_avg, resting_hr tersedia harian selama 62 hari. Tidak ada ECG referensi dan perangkat yang divalidasi adalah Fenix 6, bukan Forerunner 965 milik pengguna.\n- Kelayakan: BISA SEKARANG — untuk pemakaian tren intra-individu (mem",
   "konsep": [
    "detak_istirahat",
    "hrv"
   ]
  },
  "P02": {
   "judul": "Systematic Review on HRV Reference Values",
   "teks": "Systematic Review on HRV Reference Values Temuan inti: Tinjauan sistematis atas 58 studi (1989–2022, ukuran sampel 20 sampai 84.772 orang) menyimpulkan bahwa sampai saat ini tidak ada nilai normal HRV yang diterima secara umum. Hasil antarstudi tidak dapat digabungkan menjadi meta-analisis karena perbedaan alat, durasi rekam, dan penanganan pengganggu terlalu besar.\n- Data yang dibutuhkan: Tidak ada data baru; paper ini adalah rujukan metodologis tentang absennya norma populasi.\n- Data tersedia di Gayuh? Relevan langsung: pipeline sudah memakai baseline personal (median 28 hari + MAD) dan field hrv_baseline_low/high dari Garmin, bukan tabel norma populasi.\n- Kelayakan: BISA SEKARANG — paper ini adalah pembenaran ilmiah untuk desain yang sudah berjalan: jangan menampilkan \"HRV normal menurut umur\" dan jangan menilai HRV pengguna terhadap rentang populasi.\n- Risiko Goodhart/medikal: Menampilkan tabel norma yang tidak sah akan menc",
   "konsep": [
    "hrv",
    "ukuran_sampel"
   ]
  },
  "P03": {
   "judul": "Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis (fondasional, 2021)",
   "teks": "Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis (fondasional, 2021) Temuan inti: Meta-analisis 8 studi (198 peserta) membandingkan latihan yang dipandu HRV harian terhadap rencana latihan tetap. Latihan terpandu HRV memberi efek positif sedang pada parameter fisiologis submaksimal (g = 0,296), tetapi efeknya pada performa dan VO2peak kecil dan tidak signifikan; kelebihannya yang konsisten adalah lebih sedikit non-responder dan sesi intensitas sedang/tinggi yang lebih sedikit.\n- Data yang dibutuhkan: HRV pagi/malam harian terhadap baseline bergulir, lalu aturan keputusan menaikkan/menurunkan intensitas sesi berikutnya.\n- Data tersedia di Gayuh? Ya: hrv_last_night, hrv_weekly_avg, hrv_status, hrv_baseline_low/high, ditambah activityTrainingLoad dan training effect per aktivitas untuk sisi bebannya.\n- Kelayakan: BISA SEKARANG — sebagai saran penyesuaian beban berbasis pita HRV personal (di dalam/di bawah baseline), bukan sebagai resep latihan otomatis yang",
   "konsep": [
    "hrv",
    "latihan"
   ]
  },
  "P04": {
   "judul": "Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study",
   "teks": "Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study Temuan inti: Sleep Regularity Index (SRI) dihitung dari lebih dari 10 juta jam data akselerometer 60.977 peserta UK Biobank dengan tindak lanjut mortalitas sampai 7,8 tahun. Empat kuintil SRI teratas memiliki risiko mortalitas semua sebab 20%–48% lebih rendah dan mortalitas kardiometabolik 22%–57% lebih rendah dibanding kuintil paling tidak teratur, dan regularitas adalah prediktor mortalitas yang lebih kuat daripada durasi tidur dalam model bersarang.\n- Data yang dibutuhkan: Status tidur/bangun kontinu untuk menghitung SRI persis (probabilitas berada pada status yang sama pada dua titik yang terpisah 24 jam).\n- Data tersedia di Gayuh? Sebagian: sleep_start_local dan sleep_end_local tersedia untuk 62 malam, sehingga variabilitas jam mulai tidur, jam bangun, dan titik tengah tidur dapat dihitung persis. Status tidur/bangun per menit selama 24 jam tidak tersedia, jadi SRI persis tidak dapa",
   "konsep": [
    "keteraturan",
    "mortalitas",
    "peramalan",
    "tidur"
   ]
  },
  "P05": {
   "judul": "Long-term influence of sleep/wake history on the dynamic neurobehavioural response to sustained sleep restriction",
   "teks": "Long-term influence of sleep/wake history on the dynamic neurobehavioural response to sustained sleep restriction Temuan inti: Studi laboratorium pada 70 orang dewasa sehat dengan dua periode pembatasan tidur 5 hari (4 jam per hari) yang dipisahkan satu malam intervensi dosis 0–12 jam. Gangguan neurobehavioral terakumulasi melintasi kedua periode, dan satu malam tidur panjang di antaranya hanya memberi efek kecil dan singkat; lintasan gangguan pada periode kedua didominasi oleh riwayat tidur-bangun jangka panjang, bukan oleh tidur malam intervensi.\n- Data yang dibutuhkan: Riwayat durasi tidur harian selama berminggu-minggu untuk menghitung hutang tidur kumulatif dengan peluruhan lambat, bukan saldo yang lunas oleh satu malam panjang.\n- Data tersedia di Gayuh? Ya: sleep_seconds harian 62 hari dan kebutuhan tidur acuan 8 jam di config (kebutuhanTidurJam), sehingga defisit kumulatif terhadap kebutuhan dapat dihitung oleh kode.\n- Kelayakan: BISA SEKARANG — model hutang tidur harus memakai jendela riwaya",
   "konsep": [
    "tidur"
   ]
  },
  "P06": {
   "judul": "Associations between sleep regularity indexed from wearable device data and mental health symptoms in the TemPredict longitudinal cohort study",
   "teks": "Associations between sleep regularity indexed from wearable device data and mental health symptoms in the TemPredict longitudinal cohort study Temuan inti: Pada 22.894 peserta TemPredict dengan rata-rata 154 hari data cincin wearable, SRI yang lebih rendah berasosiasi secara berjenjang dengan gejala depresi, kecemasan, dan kesepian yang lebih berat: SRI rata-rata 74,93 pada kelompok depresi berat berbanding 83,74 pada kelompok dalam batas normal, dan 78,94 pada kecemasan berat berbanding 83,67. Asosiasi dari data berbulan-bulan lebih kuat daripada dari potret satu minggu.\n- Data yang dibutuhkan: SRI dari data wearable berbulan-bulan plus skala gejala kesehatan mental yang tervalidasi (untuk sisi luaran).\n- Data tersedia di Gayuh? Sisi tidurnya tersedia sebagai proksi (sleep_start_local/sleep_end_local, 62 hari dan terus bertambah). Skala gejala kesehatan mental tidak dikumpulkan pipeline.\n- Kelayakan: BISA SEKARANG — hanya untuk menampilkan keteraturan jadwal tidur sebagai metrik perilaku (proksi, seperti P04). Menghubungkannya",
   "konsep": [
    "keteraturan",
    "peramalan",
    "tidur"
   ]
  },
  "P07": {
   "judul": "Acute to chronic workload ratio (ACWR) for predicting sports injury risk: a systematic review and meta-analysis",
   "teks": "Acute to chronic workload ratio (ACWR) for predicting sports injury risk: a systematic review and meta-analysis Temuan inti: Meta-analisis 22 studi kohort satu-lengan (921 peserta, 657 cedera; 17 dari 22 studi adalah sepak bola, dan termasuk 2 studi tenis). Insidensi cedera terendah pada subgrup ACWR 0,8–1,3 (56%, tetapi interval kepercayaan sangat lebar 0,14–0,94), dan penulis menyimpulkan ACWR berasosiasi dengan risiko cedera namun harus dipakai hati-hati karena heterogenitas, perbedaan cara hitung (rata-rata bergulir vs EWMA), dan potensi bias publikasi.\n- Data yang dibutuhkan: Beban latihan per sesi yang konsisten (internal seperti sRPE atau eksternal seperti jarak), dijumlahkan akut 7 hari dan kronis 28 hari.\n- Data tersedia di Gayuh? Ya: activityTrainingLoad per aktivitas beserta tanggalnya di history.db (31 aktivitas), ditambah durationSeconds dan jarak. Catatan: beban hari tanpa aktivitas tercatat harus diperlakukan sebagai nol hanya bila hari itu memang tercakup pemantauan.\n- Kelayakan: B",
   "konsep": [
    "latihan",
    "peramalan"
   ]
  },
  "P08": {
   "judul": "Analyzing activity and injury risk in elite curling athletes: seven workload monitoring metrics from session-RPE",
   "teks": "Analyzing activity and injury risk in elite curling athletes: seven workload monitoring metrics from session-RPE Temuan inti: Pada 8 atlet curling elite yang dipantau 211 hari, tujuh metrik turunan session-RPE (ACWR coupled/uncoupled, rasio perubahan mingguan, monotony, simpangan baku perubahan, EWMA, dan REDI) dibandingkan untuk klasifikasi cedera. Model EWMA tanpa jeda waktu memberi performa klasifikasi terbaik (akurasi 90,0%, AUC 0,899), mengungguli ACWR sederhana; penulis menyimpulkan EWMA tanpa jeda adalah indikator yang lebih sensitif.\n- Data yang dibutuhkan: Session-RPE (RPE sesi x durasi) harian sebagai basis semua metrik.\n- Data tersedia di Gayuh? Tidak untuk basis papernya: pipeline tidak mengumpulkan RPE subjektif. Yang tersedia adalah beban objektif (activityTrainingLoad, durasi, TRIMP dapat didekati dari deret HR pada activityDetails, tetapi bukan sRPE).\n- Kelayakan: BUTUH DATA BARU — membutuhkan input RPE sesi dari pengguna secara konsisten. Menghitung \"monotony/EWMA ala paper\" dari b",
   "konsep": [
    "latihan"
   ]
  },
  "P09": {
   "judul": "Acute:chronic workload ratio and load management for team sports: a multilevel meta-analysis",
   "teks": "Acute:chronic workload ratio and load management for team sports: a multilevel meta-analysis Temuan inti: Dari 41 studi yang memenuhi kriteria, 16 studi (797 atlet olahraga tim) masuk meta-analisis multilevel: ACWR yang meningkat berasosiasi kecil-sedang dengan risiko cedera lebih tinggi (g = 0,35; IK 95% 0,16–0,54) dengan heterogenitas sangat besar (I kuadrat 95,8%), dan efek tidak signifikan untuk cedera time-loss. Kesimpulan penulis: bukti saat ini tidak mendukung ACWR sebagai model kausal atau prediktif yang berdiri sendiri; ia harus dibaca sebagai indikator pemantauan kontekstual di dalam sistem multi-penanda yang individual.\n- Data yang dibutuhkan: ACWR plus penanda lain secara bersamaan (pemulihan, tidur, HRV), bukan ACWR tunggal.\n- Data tersedia di Gayuh? Ya: activityTrainingLoad untuk ACWR, dan penanda pendamping hrv_last_night, sleep_seconds, resting_hr, bb_latest semuanya tersedia harian.\n- Kelayakan: BISA SEKARANG — paper ini adalah kerangka penafsiran yang tepat unt",
   "konsep": [
    "hrv",
    "kausal",
    "konteks_hidup",
    "latihan",
    "tidur"
   ]
  },
  "P10": {
   "judul": "Detection of Common Respiratory Infections, Including COVID-19, Using Consumer Wearable Devices in Health Care Workers: Prospective Model Validation Study",
   "teks": "Detection of Common Respiratory Infections, Including COVID-19, Using Consumer Wearable Devices in Health Care Workers: Prospective Model Validation Study Temuan inti: Validasi prospektif algoritma deteksi infeksi pernapasan dari smartwatch pada 470 petugas kesehatan yang menyelesaikan studi 16 minggu, memakai resting heart rate, laju respirasi, dan HRV selama tidur. Sistem menghasilkan 512 peringatan yang diikuti tes panel virus: 63 terkonfirmasi infeksi; laju positif palsu per hari diperkirakan 2%, tetapi nilai prediktif positif hanya 4%–10% pada insidensi populasi tersebut. Kuesioner tindak lanjut menunjukkan peristiwa stres fisik/emosional (latihan berat, tidur buruk, alkohol berlebih) juga memicu peringatan positif.\n- Data yang dibutuhkan: Sinyal malam (RHR, respirasi, HRV) terhadap baseline personal, plus label hasil tes/gejala terkonfirmasi untuk validasi.\n- Data tersedia di Gayuh? Sinyalnya ya: respirasi_tidur, respirasi_bangun, resting_hr, hrv_last_night tersedia harian. Label tes/gejala terkonfirmasi tidak dikumpulkan pipeline se",
   "konsep": [
    "detak_istirahat",
    "deteksi",
    "hrv",
    "latihan",
    "napas",
    "stres",
    "tidur",
    "uji_berganda"
   ]
  },
  "P11": {
   "judul": "Pre-symptomatic detection of COVID-19 from smartwatch data (fondasional, 2020)",
   "teks": "Pre-symptomatic detection of COVID-19 from smartwatch data (fondasional, 2020) Temuan inti: Dari kohort hampir 5.300 peserta, 32 orang terinfeksi COVID-19; 26 di antaranya (81%) menunjukkan perubahan detak jantung, langkah harian, atau waktu tidur, dan pada 22 dari 25 kasus yang datanya lengkap perubahan itu terdeteksi sebelum atau saat gejala muncul. Sistem peringatan dua tingkat berbasis kenaikan ekstrem resting heart rate terhadap baseline individu secara retrospektif dapat menandai 63% kasus sebelum onset gejala.\n- Data yang dibutuhkan: Resting heart rate harian terhadap baseline personal, langkah, dan waktu tidur, selama berminggu-minggu.\n- Data tersedia di Gayuh? Ya, lengkap: resting_hr, steps, sleep_seconds, dan mesin baseline personal MAD 28 hari yang sudah ada adalah padanan langsung dari pendekatan baseline individu paper ini.\n- Kelayakan: BISA SEKARANG — penandaan hari dengan deviasi gabungan (RHR naik, langkah turun, tidur berubah) terhadap baseline per",
   "konsep": [
    "aktivitas",
    "anomali",
    "detak_istirahat",
    "deteksi",
    "tidur"
   ]
  },
  "P12": {
   "judul": "Readiness, recovery, and strain: an evaluation of composite health scores in consumer wearables",
   "teks": "Readiness, recovery, and strain: an evaluation of composite health scores in consumer wearables Temuan inti: Evaluasi atas 14 skor kesehatan komposit dari 10 produsen (termasuk Garmin Body Battery dan Training Readiness, Oura Readiness, WHOOP Recovery dan Strain). HRV adalah masukan pada 86% skor, resting heart rate 79%, aktivitas fisik dan durasi tidur masing-masing 71%; tidak satu pun produsen mengungkap formula persisnya, dan hanya sedikit yang menyediakan validasi empiris peer-review atas skor jadinya. Kesimpulan: validitas ilmiah, transparansi, dan kegunaan klinis skor-skor ini masih belum jelas.\n- Data yang dibutuhkan: Bukan data baru, melainkan keputusan desain: komponen mentah apa saja yang membentuk tampilan energi/pemulihan.\n- Data tersedia di Gayuh? Ya: pipeline menerima bb_max, bb_min, bb_latest, bb_charged, bb_drained dari Garmin setiap hari, dan juga memiliki semua komponen mentahnya (HRV, RHR, stres, tidur, aktivitas).\n- Kelayakan: BISA SEKARANG — implikasi desain ya",
   "konsep": [
    "aktivitas",
    "baterai_tubuh",
    "detak_istirahat",
    "hrv",
    "kesiapan",
    "latihan",
    "stres",
    "tidur"
   ]
  },
  "P13": {
   "judul": "Associations between ecological momentary assessment and passive sensor data in a large student sample",
   "teks": "Associations between ecological momentary assessment and passive sensor data in a large student sample Temuan inti: Pada 781 mahasiswa proyek WARN-D yang memakai Garmin VivoSmart 4 selama 3 bulan dengan sampai 352 penilaian momen ekologis (EMA) per orang, ukuran tidur dari wearable berasosiasi kuat dengan laporan diri, tetapi asosiasinya lemah untuk rasa lelah (Body Battery terhadap \"saya merasa lelah\": beta terstandar -0,082) dan skor stres Garmin hampir tidak tumpang tindih dengan stres yang dirasakan pada kebanyakan individu (beta terstandar 0,026). Penulis menyimpulkan data wearable dan laporan diri untuk konstruk yang sama belum tentu mengukur hal yang sama.\n- Data yang dibutuhkan: Keluaran Body Battery dan stres Garmin yang dipasangkan dengan laporan diri momenan (EMA) untuk validasi konstruk.\n- Data tersedia di Gayuh? Keluaran Garmin-nya ya (bb_latest, stress_avg harian). EMA/laporan diri momenan tidak dikumpulkan; yang dapat diterapkan sekarang adalah penafsiran hati-hati atas dat",
   "konsep": [
    "baterai_tubuh",
    "model_fondasi",
    "stres",
    "tidur"
   ]
  },
  "P14": {
   "judul": "Heart rate variability with circadian rhythm removed achieved high accuracy for stress assessment across all times throughout the day",
   "teks": "Heart rate variability with circadian rhythm removed achieved high accuracy for stress assessment across all times throughout the day Temuan inti: Dari data interval detak 50 relawan selama 3 hari, semua fitur HRV jangka pendek menunjukkan ritme sirkadian 12 dan 24 jam. Menghapus tren sirkadian dengan Smoothness Priors Approach sebelum melatih pengklasifikasi XGBoost menaikkan akurasi penilaian stres lintas waktu hari sebesar 13,67% pada set latih gabungan pagi/siang/malam. Artinya, HRV mentah pada jam berbeda tidak dapat dibandingkan tanpa koreksi waktu hari.\n- Data yang dibutuhkan: HRV jangka pendek intraday pada beberapa waktu hari (pagi, siang, malam) beserta label status stres/istirahat.\n- Data tersedia di Gayuh? Tidak untuk metode persisnya: pipeline hanya memiliki agregat stres harian dan proporsinya (stress_avg, stress_max, proporsi zona) serta HRV malam; tidak ada deret HRV intraday dan tidak ada label stres.\n- Kelayakan: TIDAK BISA JUJUR — untuk implementasi metode paper. Prinsipnya tetap dicatat sebagai peri",
   "konsep": [
    "hrv",
    "stres"
   ]
  },
  "P15": {
   "judul": "Predicting stress in first-year college students using sleep data from wearable devices",
   "teks": "Predicting stress in first-year college students using sleep data from wearable devices Temuan inti: Pada 525 mahasiswa tahun pertama (studi LEMURS, cincin Oura, survei mingguan satu semester), rata-rata malam total waktu tidur, resting heart rate, HRV, dan laju respirasi berasosiasi konsisten dengan skor stres yang dirasakan. Setiap tambahan 1 jam tidur menurunkan odds stres sedang-tinggi 38,3%; setiap kenaikan 1 bpm RHR menaikkan odds 3,6%; setiap kenaikan 1 napas/menit laju respirasi menaikkan odds sekitar 23%–25%.\n- Data yang dibutuhkan: Panel sinyal malam (durasi tidur, RHR, HRV, respirasi) secara mingguan; untuk sisi luarannya, skala stres subjektif berkala.\n- Data tersedia di Gayuh? Panel sinyalnya lengkap: sleep_seconds, resting_hr, hrv_last_night, respirasi_tidur tersedia harian sehingga rata-rata mingguan dapat dihitung. Skala stres subjektif tidak dikumpulkan.\n- Kelayakan: BISA SEKARANG — untuk panel konteks mingguan (empat sinyal ditampilkan bersama tren stres G",
   "konsep": [
    "detak_istirahat",
    "hrv",
    "konteks_hidup",
    "napas",
    "peramalan",
    "stres",
    "tidur"
   ]
  },
  "P16": {
   "judul": "The Influence of Running Cadence on Biomechanics and Injury Prevention: A Systematic Review",
   "teks": "The Influence of Running Cadence on Biomechanics and Injury Prevention: A Systematic Review Temuan inti: Tinjauan sistematis 18 studi tentang modifikasi kadens pada pelari dewasa. Kenaikan kadens moderat (biasanya 5%–10%) secara konsisten menurunkan gaya reaksi tanah vertikal dan laju pembebanan, memperpendek langkah, dan memperbaiki keselarasan tungkai, dengan bukti pendukung efek pencegahan pada nyeri patellofemoral dan fraktur stres tibia; modifikasi kadens tidak memperburuk biaya metabolik. Penulis menekankan studi prospektif berkualitas tinggi masih dibutuhkan. Sebagai konteks dari teks paper: kadens pelari rekreasional umumnya 150–170 langkah/menit dan ground contact time umumnya 200–300 ms.\n- Data yang dibutuhkan: Kadens per sesi lari terhadap kadens kebiasaan individu, idealnya dengan tindak lanjut cedera.\n- Data tersedia di Gayuh? Ya: avgCadenceSpm dan maxCadenceSpm per aktivitas lari (11 lari + 2 trail di history.db), ditambah strideLengthCm dan groundContactTimeMs pa",
   "konsep": [
    "aktivitas",
    "konteks_hidup",
    "stres"
   ]
  },
  "P17": {
   "judul": "Assessing Trail Running Biomechanics: A Comparative Analysis of the Reliability of StrydTM and GARMINRP Wearable Devices",
   "teks": "Assessing Trail Running Biomechanics: A Comparative Analysis of the Reliability of StrydTM and GARMINRP Wearable Devices Temuan inti: Perbandingan dua Stryd dan dua Garmin Running Pod yang dipakai bersamaan pada sesi trail running kondisi nyata. Reliabilitas intra-perangkat tinggi untuk kedua merek, tetapi kesepakatan antarperangkat menyimpang terutama pada power dan ground contact time saat tanjakan serta vertical oscillation saat turunan. Penulis menyimpulkan data harus ditafsirkan hati-hati, selalu dengan perangkat yang sama, dan memperhatikan konteks serta individu.\n- Data yang dibutuhkan: Pengukuran berulang dengan perangkat yang sama untuk tren; perangkat kedua bila ingin uji kesepakatan.\n- Data tersedia di Gayuh? Ya untuk syarat utamanya: seluruh data berasal dari satu perangkat yang sama (Forerunner 965 pengguna) sehingga tren intra-perangkat sah. Perangkat pembanding tidak ada, dan yang diuji paper adalah pod Garmin, bukan jam pergelangan.\n- Kelayakan: BISA SEKARANG — aturan desain: semua perbandi",
   "konsep": [
    "konteks_hidup"
   ]
  },
  "P18": {
   "judul": "Validation of Garmin HRM-Pro for Assessment of Spatiotemporal Parameters During Treadmill Running: Agreement with Three Motion Analysis Systems",
   "teks": "Validation of Garmin HRM-Pro for Assessment of Spatiotemporal Parameters During Treadmill Running: Agreement with Three Motion Analysis Systems Temuan inti: Validasi tali dada Garmin HRM-Pro pada 50 pelari rekreasional (treadmill 9 dan 12 km/jam) terhadap OptoGait, Stryd, dan analisis foto 2D untuk ground contact time, panjang langkah, waktu terbang, kadens, dan vertical oscillation. Reliabilitas relatif Garmin sangat baik pada semua variabel dan plot Bland-Altman menunjukkan batas kesepakatan yang layak; terhadap analisis video, Garmin melebihkan vertical oscillation (p = 0,006), dan pada 12 km/jam terdapat perbedaan signifikan antarperangkat pada semua variabel. Kesimpulan: HRM-Pro dapat dipakai untuk penilaian parameter spatiotemporal lari.\n- Data yang dibutuhkan: Parameter spatiotemporal per sesi dari perangkat Garmin, dengan kesadaran bias per variabel dan per kecepatan.\n- Data tersedia di Gayuh? Field-nya ya (groundContactTimeMs, strideLengthCm, verticalOscillationCm, avgCadenceSpm pada activityDetails). Perangkat sumberny",
   "konsep": [
    "aktivitas"
   ]
  },
  "P19": {
   "judul": "Tournament recovery profiles and physical demands in a collegiate women's tennis team",
   "teks": "Tournament recovery profiles and physical demands in a collegiate women's tennis team Temuan inti: Pada satu tim tenis putri Divisi 1 (n = 9), penanda pemulihan otonom (resting HR, HRV), neuromuskular, dan perseptual diukur sebelum turnamen serta 1 dan 2 hari sesudahnya, sementara HR dan gerak pertandingan direkam wearable. Tidak ada penanda yang berbeda signifikan dari baseline pada hari ke-1, tetapi penanda perseptual dan sebagian neuromuskular paling membaik pada hari ke-2; HR rata-rata dan puncak lebih tinggi pada pertandingan tunggal daripada ganda. Penulis menyarankan istirahat pasif atau latihan intensitas terbatas pada hari pertama pascaturnamen.\n- Data yang dibutuhkan: HR pertandingan per sesi, lalu HRV/RHR harian pada H+1 dan H+2 terhadap baseline personal.\n- Data tersedia di Gayuh? Bagian HR/HRV-nya ya: aktivitas tennis_v2 memiliki avgHeartRate, maxHeartRate, durationSeconds, activityTrainingLoad, dan hari-hari berikutnya memiliki hrv_last_night serta resting_h",
   "konsep": [
    "hrv",
    "latihan"
   ]
  },
  "P20": {
   "judul": "Integration of wearable technologies in monitoring physical performance and psychological stress in tennis players",
   "teks": "Integration of wearable technologies in monitoring physical performance and psychological stress in tennis players Temuan inti: Pada 100 pemain tenis profesional Tiongkok (54 putra, 46 putri, usia rata-rata 21,52 tahun), kelompok intervensi yang memakai wearable (jam pintar, gelang biosensor, GPS, EMG) dengan umpan balik pelatih menunjukkan laju pemulihan pasca-latihan lebih tinggi, keseimbangan otonom/HRV lebih baik, stres yang dirasakan (PSS-10) lebih rendah, dan ketahanan stres lebih tinggi dibanding pembanding (semua p < 0,001 seperti dilaporkan abstrak). Abstrak tidak merinci desain alokasi dan besaran efek, sehingga kekuatan kausalnya harus dibaca hati-hati.\n- Data yang dibutuhkan: Pemantauan HR/HRV/recovery yang berkesinambungan plus skala stres subjektif (PSS-10) dan intervensi umpan balik terstruktur.\n- Data tersedia di Gayuh? Sisi fisiologisnya ya (HR/HRV/recovery harian dan per sesi tenis). PSS-10 dan struktur intervensi pelatih tidak ada.\n- Kelayakan: BUTUH DATA BARU — bila ingin meniru d",
   "konsep": [
    "hrv",
    "kausal",
    "latihan",
    "stres"
   ]
  },
  "P21": {
   "judul": "Effects of Physiological Load on Kinematic Variables Related to Tennis Serve Performance",
   "teks": "Effects of Physiological Load on Kinematic Variables Related to Tennis Serve Performance Temuan inti: Pada 7 pemain tenis profesional, IMU Xsens dipakai untuk mengukur kinematika servis selama set servis yang diselingi latihan pemicu lelah spesifik tenis. Kelelahan mengubah beberapa variabel kinematik secara signifikan, terutama tinggi lompatan dan kecepatan pergelangan, dan kecepatan serta akurasi servis menurun pada set-set akhir seiring kenaikan detak jantung dan kelelahan.\n- Data yang dibutuhkan: IMU pada segmen tubuh untuk kinematika servis (tinggi lompatan, kecepatan pelvis/pergelangan/lengan), kecepatan dan akurasi servis, serta HR selama protokol.\n- Data tersedia di Gayuh? Tidak untuk kinematikanya: pipeline hanya memiliki HR rata-rata/maksimum, durasi, dan beban per sesi tenis; tidak ada IMU tubuh, kecepatan servis, atau hitungan pukulan.\n- Kelayakan: TIDAK BISA JUJUR — untuk segala klaim tentang teknik atau penurunan kualitas servis. Satu-satunya adaptasi yang juju",
   "konsep": [
    "latihan"
   ]
  },
  "P22": {
   "judul": "Continuous Monitoring of Heart Rate Variability in Free-Living Conditions Using Wearable Sensors: Exploratory Observational Study",
   "teks": "Continuous Monitoring of Heart Rate Variability in Free-Living Conditions Using Wearable Sensors: Exploratory Observational Study Temuan inti: Pipeline pemantauan prospektif pada 59 peserta selama 8 bulan memakai Garmin Fenix 6: skor risiko kesehatan dihitung dari deviasi metrik detak jantung dan HRV terhadap baseline tiap individu yang disesuaikan dengan aktivitas (activity-matched). Dari 29 skor risiko meninggi yang terdeteksi, 12 (41%) yang memiliki data survei pendamping menunjukkan gejala/sakit; dari 21 laporan flu/COVID-19, 9 memiliki data jam yang memadai dan 6 di antaranya (67%) disertai kenaikan skor risiko. Kepatuhan pemakaian median 70% per hari dan kepatuhan survei hanya 46%.\n- Data yang dibutuhkan: HR/HRV resolusi tinggi (interval antar-detak) dan langkah, baseline personal yang disesuaikan aktivitas, plus laporan gejala untuk penilaian.\n- Data tersedia di Gayuh? Versi agregat hariannya ya: resting_hr, hrv_last_night, steps harian dengan baseline MAD 28 hari yang sudah berjalan; interval antar-detak me",
   "konsep": [
    "aktivitas",
    "anomali",
    "deteksi",
    "hrv"
   ]
  },
  "P23": {
   "judul": "Early detection of infectious diseases using wearable sensor data through personalized baseline deviation modelling",
   "teks": "Early detection of infectious diseases using wearable sensor data through personalized baseline deviation modelling Temuan inti: Pada data Fitbit Evidation 2019–2020 (435 peserta), fitur deviasi jangka pendek dari baseline sehat tiap individu pada jendela geser jauh mengungguli fitur wearable mentah untuk deteksi episode infeksi sebelum diagnosis. Konfigurasi terbaik mencapai F1 tingkat episode 0,784 dengan keawalan rata-rata 0,555 (sekitar 5,5 hari sebelum diagnosis); kombinasi fitur langkah dan tidur memberi tukar-guna yang baik (F1 0,75), dan aturan alarm persisten dua hari dipakai untuk menekan positif palsu.\n- Data yang dibutuhkan: Deret harian wearable (langkah, tidur, HR) dengan baseline sehat personal per individu dan label tanggal diagnosis untuk evaluasi.\n- Data tersedia di Gayuh? Fitur masukannya ya: steps, sleep_seconds, resting_hr, hrv_last_night, respirasi_tidur harian 62 hari dengan mesin baseline MAD yang sejalan dengan gagasan deviasi personal paper ini. Label diagnosis tidak ada, seh",
   "konsep": [
    "aktivitas",
    "anomali",
    "deteksi",
    "napas",
    "tidur",
    "uji_berganda"
   ]
  },
  "W1": {
   "judul": "Assessing the Significance of Directed and Multivariate Measures of Linear Dependence Between Time Series.",
   "teks": "Cliff OM, Novelli L, Fulcher BD, Shine JM, Lizier JT. *Assessing the Significance of Directed and Multivariate Measures of Linear Dependence Between Time Series.* Physical Review Research 3, 043040 (2021). https://arxiv.org/abs/2003.03887",
   "konsep": [
    "deret_waktu"
   ]
  },
  "W2": {
   "judul": "Assessing Time Series Correlation Significance: A Parametric Approach with Application to Physiological Signals.",
   "teks": "Medrano J, Kheddar A, Ramdani S. *Assessing Time Series Correlation Significance: A Parametric Approach with Application to Physiological Signals.* arXiv:2401.02387 (2024). https://arxiv.org/abs/2401.02387",
   "konsep": [
    "deret_waktu"
   ]
  },
  "W3": {
   "judul": "Inference after coding agents.",
   "teks": "Gunsilius F, Van Dijcke D, Wüthrich K. *Inference after coding agents.* arXiv:2611.23174 (2026). https://arxiv.org/abs/2611.23174",
   "konsep": [
    "agen_ai"
   ]
  },
  "W4": {
   "judul": "Transforming wearable data into personal health insights using large language model agents",
   "teks": "Merrill MA, dkk. *Transforming wearable data into personal health insights using large language model agents* (PHIA). Nature Communications 17:1143 (2026). DOI 10.1038/s41467-025-67922-y; PMID 41526380. https://pubmed.ncbi.nlm.nih.gov/41526380/",
   "konsep": [
    "agen_ai"
   ]
  },
  "W5": {
   "judul": "Retrieve-Then-Verify for Evaluating Evidence Support and Hallucination in Large Language Model–Generated Medical Information.",
   "teks": "Liang Z, Sheffield C, Butera G, Antani S. *Retrieve-Then-Verify for Evaluating Evidence Support and Hallucination in Large Language Model–Generated Medical Information.* JMIR AI 5:e93761 (2026). DOI 10.2196/93761. https://ai.jmir.org/2026/1/e93761/",
   "konsep": [
    "sitasi_bukti"
   ]
  },
  "W6": {
   "judul": "Mitigating hallucinations in healthcare LLMs with granular fact-checking and domain-specific adaptation.",
   "teks": "Zeba S, dkk. *Mitigating hallucinations in healthcare LLMs with granular fact-checking and domain-specific adaptation.* arXiv:2512.16189 (2025). https://arxiv.org/abs/2512.16189",
   "konsep": [
    "agen_ai",
    "sitasi_bukti"
   ]
  },
  "W7": {
   "judul": "Sleep duration and timing are associated with next-day physical activity: Insights from two large-scale wearable sensor studies.",
   "teks": "Leota J, dkk. *Sleep duration and timing are associated with next-day physical activity: Insights from two large-scale wearable sensor studies.* PNAS 122(27):e2420846122 (2025). DOI 10.1073/pnas.2420846122. https://www.pnas.org/doi/10.1073/pnas.2420846122",
   "konsep": [
    "aktivitas",
    "tidur"
   ]
  },
  "W8": {
   "judul": "Uncertainty displays in pandemic dashboards: a review of COVID-19 use cases.",
   "teks": "Tessema AW, dkk. *Uncertainty displays in pandemic dashboards: a review of COVID-19 use cases.* Frontiers in Digital Health 8:1869108 (2026). DOI 10.3389/fdgth.2026.1869108. https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2026.1869108/full",
   "konsep": []
  },
  "W9": {
   "judul": "Early adverse physiological event detection using commercial wearables: challenges and opportunities.",
   "teks": "*Early adverse physiological event detection using commercial wearables: challenges and opportunities.* npj Digital Medicine 7:136 (2024). DOI 10.1038/s41746-024-01129-1. https://www.nature.com/articles/s41746-024-01129-1",
   "konsep": [
    "deteksi"
   ]
  },
  "W10": {
   "judul": "Detection of COVID-19 using multimodal data from a wearable device: results from the first TemPredict study.",
   "teks": "Mason AE, dkk. *Detection of COVID-19 using multimodal data from a wearable device: results from the first TemPredict study.* Scientific Reports 12:3463 (2022). PMID 35236896.",
   "konsep": [
    "deteksi",
    "peramalan"
   ]
  },
  "W11": {
   "judul": "Digital twin technologies for supporting self-care in adults with diet-related chronic conditions: a systematic review.",
   "teks": "Saeedian Y, Wright C, Jansons P, Shen Y, Zhang Y, Maddison R. *Digital twin technologies for supporting self-care in adults with diet-related chronic conditions: a systematic review.* International Journal of Medical Informatics 214:106404 (2026). PMID 41880918. https://pubmed.ncbi.nlm.nih.gov/41880918/",
   "konsep": [
    "kembaran_digital"
   ]
  },
  "W12": {
   "judul": "Person as Population: A Longitudinal View of Single-Subject Causal Inference for Analyzing Self-Tracked Health Data.",
   "teks": "Daza EJ. *Person as Population: A Longitudinal View of Single-Subject Causal Inference for Analyzing Self-Tracked Health Data.* arXiv:1901.03423 (2019); versi jurnal: Methods of Information in Medicine. https://arxiv.org/abs/1901.03423",
   "konsep": [
    "kausal"
   ]
  },
  "A1": {
   "judul": "Heydari AA, Gu K, Xu XO, dkk. \"The anatomy of a personal health agent.\" *Nature* (terbit daring 21 Okt 2026). DOI 10.103",
   "teks": "Heydari AA, Gu K, Xu XO, dkk. \"The anatomy of a personal health agent.\" *Nature* (terbit daring 21 Okt 2026). DOI 10.1038/s41586-026-11161-8. Tiga agen spesialis + orkestrator; Agen Ilmu Data: rencana 75,6% vs 53,7%, kode 75,5%→79,0%, dimensi ketersediaan data 5,3%→66,5%; evaluasi >7.000 anotasi/1.350 jam/11 benchmark; data WEAR-ME n=1.165; model dasar keluarga Gemini 2.0. Keterbatasan: evaluasi sistem/benchmark, bukan uji luaran klinis.",
   "konsep": [
    "agen_ai",
    "kelengkapan_data"
   ]
  },
  "A2": {
   "judul": "Ghareeb AE, Chang B, Mitchener L, dkk. (FutureHouse). \"A multi-agent system for automating scientific discovery\" (Robin)",
   "teks": "Ghareeb AE, Chang B, Mitchener L, dkk. (FutureHouse). \"A multi-agent system for automating scientific discovery\" (Robin). *Nature* 2026;655(8122):497–505. DOI 10.1038/s41586-026-10652-y (Epub 19 Mei 2026). Agen literatur Crow/Falcon (PaperQA2) + agen analisis Finch (banyak trajektori independen → konsensus); kandidat ripasudil tervalidasi in vitro untuk dAMD.",
   "konsep": [
    "agen_ai",
    "refleksi"
   ]
  },
  "A3": {
   "judul": "Gottweis J, dkk. (Google). \"Towards an AI co-scientist.\" arXiv:2502.18864 (Feb 2025); versi jurnal *Nature* 2026 (DOI 10",
   "teks": "Gottweis J, dkk. (Google). \"Towards an AI co-scientist.\" arXiv:2502.18864 (Feb 2025); versi jurnal *Nature* 2026 (DOI 10.1038/s41586-026-10644-y per catatan lanskap sekunder — nomor DOI versi jurnal ditandai bersumber sekunder; arXiv adalah sumber primer yang diverifikasi). Agen Generation/Reflection/Ranking (turnamen Elo)/Evolution/Proximity/Meta-review di bawah Supervisor; sebagian besar komputasi untuk verifikasi; validasi eksperimental biomedis (repurposing AML, target fibrosis hati, mekanisme AMR).",
   "konsep": [
    "agen_ai",
    "refleksi"
   ]
  },
  "A4": {
   "judul": "Goswami M, dkk. \"MOMENT: A Family of Open Time-series Foundation Models.\" ICML 2024; arXiv:2402.03885. Bobot terbuka (pa",
   "teks": "Goswami M, dkk. \"MOMENT: A Family of Open Time-series Foundation Models.\" ICML 2024; arXiv:2402.03885. Bobot terbuka (paket `momentfm`); ±40 jt (kecil) s.d. ±385 jt parameter; masukan tetap 512, patch 8; multi-tugas: peramalan, klasifikasi, deteksi anomali rekonstruksi, imputasi, embedding. Hasil campur apa adanya: anomali zero-shot peringkat dua; probing linier F1 terbaik 0,628 vs TimesNet 0,537, tetapi kNN unggul VUS-ROC 0,706 vs 0,684; klasifikasi 0,794 di bawah TS2Vec 0,833.",
   "konsep": [
    "anomali",
    "deteksi",
    "kelengkapan_data",
    "model_fondasi",
    "peramalan",
    "refleksi"
   ]
  },
  "A5": {
   "judul": "Google. TimesFM 2.5 (catatan rilis GitHub, 15 Sep 2025): 200 jt parameter (turun dari 500 jt pada 2.0), konteks s.d. 16 ",
   "teks": "Google. TimesFM 2.5 (catatan rilis GitHub, 15 Sep 2025): 200 jt parameter (turun dari 500 jt pada 2.0), konteks s.d. 16 ribu, kepala kuantil kontinu 30 jt opsional, XReg dipulihkan 29 Okt 2025; bobot Apache-2.0 (`google/timesfm-2.5-200m-pytorch`). TimesFM 3.0 diumumkan Agu 2026 (multivariat bawaan) per laman PyPI. Tetap decoder peramalan; tidak ditemukan API embedding/anomali yang didukung pada sumber yang diperiksa.",
   "konsep": [
    "anomali",
    "konteks_hidup",
    "model_fondasi",
    "peramalan"
   ]
  },
  "A6": {
   "judul": "Ansari AF, dkk. (Amazon). \"Chronos-2: From Univariate to Universal Forecasting.\" arXiv:2510.15821 + blog Amazon Science ",
   "teks": "Ansari AF, dkk. (Amazon). \"Chronos-2: From Univariate to Universal Forecasting.\" arXiv:2510.15821 + blog Amazon Science 20 Okt 2025. 120 jt parameter, encoder T5, perhatian grup, 21 kuantil; peramalan univariat/multivariat/kovariat zero-shot; tanpa peran non-peramalan terdokumentasi.",
   "konsep": [
    "peramalan"
   ]
  },
  "A7": {
   "judul": "Erturk E, Kamran F, Abbaspourazad S, dkk. (Apple). \"Beyond Sensor Data: Foundation Models of Behavioral Data from Wearab",
   "teks": "Erturk E, Kamran F, Abbaspourazad S, dkk. (Apple). \"Beyond Sensor Data: Foundation Models of Behavioral Data from Wearables Improve Health Predictions.\" ICML 2025 (PMLR 267). 161.855 peserta, >2,5 miliar jam, 27 besaran perilaku HealthKit teragregasi mingguan, Mamba-2; 57 tugas; mengalahkan model fondasi PPG pada hampir semua tugas (pengecualian diabetes); hibrida WBM+PPG terbaik. Bobot/kode tidak dirilis.",
   "konsep": [
    "glukosa",
    "model_fondasi",
    "peramalan"
   ]
  },
  "A8": {
   "judul": "Narayanswamy G, Liu X, dkk. (Google). \"Scaling Wearable Foundation Models\" (LSM-1). ICLR 2025; arXiv:2410.13638. S.d. 40",
   "teks": "Narayanswamy G, Liu X, dkk. (Google). \"Scaling Wearable Foundation Models\" (LSM-1). ICLR 2025; arXiv:2410.13638. S.d. 40 jt jam data per menit multimodal dari >165 ribu orang; ViT s.d. ±328 jt parameter; pra-latih autoencoder bertopeng; hukum penskalaan (kejenuhan ±10 jt jam/±100 jt parameter per sumber sekunder). Bobot tidak dirilis.",
   "konsep": [
    "model_fondasi"
   ]
  },
  "A9": {
   "judul": "Xu MA, dkk. (Google). \"LSM-2: Learning from Incomplete Wearable Sensor Data.\" arXiv:2506.05321 (5 Jun 2025) + blog Googl",
   "teks": "Xu MA, dkk. (Google). \"LSM-2: Learning from Incomplete Wearable Sensor Data.\" arXiv:2506.05321 (5 Jun 2025) + blog Google Research. AIM: token topeng terpelajar memodelkan ketiadaan nyata + buatan tanpa imputasi; 40 jt jam, >60 ribu peserta (blog); 0% dari 1,6 jt jendela harian lengkap; penurunan AUROC saat PPG dihilangkan 6% vs 11% (LSM-1). Bobot tidak dirilis.",
   "konsep": [
    "kelengkapan_data"
   ]
  },
  "A10": {
   "judul": "Zhang Y, Ayush K, dkk. (Google). \"SensorLM: Learning the Language of Wearable Sensors.\" arXiv:2506.09108 (10 Jun 2025); ",
   "teks": "Zhang Y, Ayush K, dkk. (Google). \"SensorLM: Learning the Language of Wearable Sensors.\" arXiv:2506.09108 (10 Jun 2025); NeurIPS 2025. Keluarga 3 jt–1,27 M parameter; 59,7 jt jam dari 103.643 orang; keterangan hierarkis statistik/struktural/semantik; penyelaras gaya CLIP/CoCa. Bobot tidak dirilis publik.",
   "konsep": [
    "model_fondasi"
   ]
  },
  "A11": {
   "judul": "Li Z, dkk. \"SensorLLM: Aligning Large Language Models with Motion Sensors for Human Activity Recognition.\" EMNLP 2025, h",
   "teks": "Li Z, dkk. \"SensorLLM: Aligning Large Language Models with Motion Sensors for Human Activity Recognition.\" EMNLP 2025, hlm. 354–379. DOI 10.18653/v1/2025.emnlp-main.19. Dua tahap: penyelaras sensor–bahasa (teks tren dibuat otomatis dari analisis statistik + templat) lalu penyetelan sadar-tugas; kode terbuka; membutuhkan akselerometer/giroskop mentah.",
   "konsep": [
    "agen_ai"
   ]
  },
  "A12": {
   "judul": "Annals of Statistics",
   "teks": "Bates S, Candès E, Lei L, Romano Y, Sesia M. \"Testing for outliers with conformal p-values.\" *Annals of Statistics* 51(1):149–178 (2023); arXiv:2104.08279. Nilai-p konformal sah dan bergantung positif → Benjamini–Hochberg memberi pengendalian FDR eksak (arti marginal); varian kondisional memberi nilai-p saling bebas dan jaminan lebih kuat; batas kepercayaan seragam atas laju positif-palsu sembarang algoritma pencilan.",
   "konsep": [
    "anomali",
    "konformal",
    "uji_berganda"
   ]
  },
  "A13": {
   "judul": "Gibbs I, Candès E. \"Adaptive Conformal Inference Under Distribution Shift.\" NeurIPS 2021. Selang prediksi daring dengan ",
   "teks": "Gibbs I, Candès E. \"Adaptive Conformal Inference Under Distribution Shift.\" NeurIPS 2021. Selang prediksi daring dengan jaminan frekuensi cakupan jangka panjang pada sembarang proses pembangkit data; penerus deret waktu: AgACI (Zaffran dkk., arXiv:2202.07282) dan versi langkah adaptif (JMLR 2023, arXiv:2208.08401). Di sistem ini hanya sah sebagai kalibrasi pita/alarm, bukan ramalan.",
   "konsep": [
    "aktivitas",
    "deret_waktu",
    "konformal"
   ]
  },
  "A14": {
   "judul": "Yeh C-CM, dkk. \"Matrix Profile I\" (ICDM 2016) dan Zhu Y, dkk. \"Matrix Profile II/STOMP\" (ICDM 2016); dokumentasi STUMPY ",
   "teks": "Yeh C-CM, dkk. \"Matrix Profile I\" (ICDM 2016) dan Zhu Y, dkk. \"Matrix Profile II/STOMP\" (ICDM 2016); dokumentasi STUMPY 1.14.1. Jarak z-normalisasi ke tetangga terdekat untuk setiap subsekuens; motif = minima, diskord = maksima; algoritma eksak O(n²), deterministik, tanpa pelatihan; implementasi independen terverifikasi vs hitung kasar + STUMPY (selisih <1e-10; motif/anomali tertanam ditemukan pada posisi tertanam).",
   "konsep": [
    "anomali",
    "latihan",
    "profil_bentuk"
   ]
  },
  "A15": {
   "judul": "Nori H, Jenkins S, Koch P, Caruana R. \"InterpretML: A Unified Framework for Machine Learning Interpretability\" (EBM). ar",
   "teks": "Nori H, Jenkins S, Koch P, Caruana R. \"InterpretML: A Unified Framework for Machine Learning Interpretability\" (EBM). arXiv:1909.09223 (2019); Microsoft InterpretML (sumber terbuka). GA²M: fungsi bentuk per fitur + interaksi berpasangan terbatas; boosting siklik + bagging (pita galat per rentang); fungsi bentuk dapat diperiksa dan disunting pakar; tabel benchmark penulis: AUROC EBM setara/di atas XGBoost/hutan acak/logistik (Adult 0,928; Penyakit Jantung 0,898; Churn 0,852; Fraud 0,981).",
   "konsep": [
    "model_kaca"
   ]
  },
  "A16": {
   "judul": "Statistics in Medicine",
   "teks": "Riley RD, dkk. \"Calculating the sample size required for developing a clinical prediction model\" — kriteria: *Statistics in Medicine* 2019 (DOI 10.1002/sim.7992) + ringkasan *BMJ* 2020. Syarat: penyusutan global ≥0,9; selisih R² Nagelkerke semu vs terkoreksi ≤0,05; ketepatan taksiran risiko keseluruhan; contoh kebutuhan 4,8–23 kejadian per parameter; aturan datar 10-per-variabel dinyatakan tidak memadai; paket `pmsampsize` mengimplementasikannya.",
   "konsep": [
    "peramalan",
    "ukuran_sampel"
   ]
  },
  "A17": {
   "judul": "Chan JS, dkk. (OpenAI). \"MLE-bench: Evaluating Machine Learning Agents on Machine Learning Engineering.\" ICLR 2025; arXi",
   "teks": "Chan JS, dkk. (OpenAI). \"MLE-bench: Evaluating Machine Learning Agents on Machine Learning Engineering.\" ICLR 2025; arXiv:2410.07095. 75 kompetisi Kaggle; konfigurasi terbaik (o1-preview + AIDE) meraih ≥perunggu hanya 16,9% pada upaya pertama (34,1% pada 8 upaya).",
   "konsep": [
    "agen_ai"
   ]
  },
  "A18": {
   "judul": "Computers in Biology and Medicine",
   "teks": "Vithanage D, dkk. \"A comprehensive evaluation of large language models for information extraction from free-text nursing notes.\" *Computers in Biology and Medicine* (2025) — angka diringkas dari liputan HIMSS Word of the Day (sumber sekunder untuk angka): 17 LLM; terbaik ±88% ketepatan, F1 0,87 (pengenalan entitas); kekokohan ±4% untuk kedua tugas; penulisnya sendiri membingkainya sebagai fondasi pemakaian aman, bukan alat siap pakai.",
   "konsep": [
    "agen_ai",
    "ekstraksi"
   ]
  },
  "A19": {
   "judul": "\"Deep reflective reasoning in interdependence constrained structured data extraction from clinical notes for digital hea",
   "teks": "\"Deep reflective reasoning in interdependence constrained structured data extraction from clinical notes for digital health.\" Preprint arXiv:2603.20435 (2026). Agen ekstraksi yang mengkritik-merevisi keluarannya sendiri terhadap konsistensi antar-variabel, teks sumber, dan pengetahuan domain: F1 rata-rata 0,828 → 0,911 (pelaporan sinoptik kolorektal, n=217); ketepatan 0,870 → 0,927 (CD99, n=200); pementasan tumor 0,680 → 0,833 (n=100).",
   "konsep": [
    "agen_ai",
    "ekstraksi"
   ]
  }
 },
 "jumlahSitasi": 54
} as const;
