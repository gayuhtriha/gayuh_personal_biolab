# Riset Paper untuk Gayuh BioLab Graph — PAPER_RESEARCH_2026

Tanggal riset: 2026-12-02
Proyek: Gayuh BioLab Graph (salinan pipeline Garmin Health Base dengan Graph Engineering)
Dokumen ini adalah bahan riset internal. Bukan saran medis dan bukan dasar diagnosis.

## Metode Riset dan Aturan Verifikasi

1. Setiap paper dalam daftar utama diverifikasi satu per satu dengan pencarian web dan pembukaan halaman sumber (PubMed, PubMed Central/PMC, atau halaman penerbit jurnal). Yang dicatat dan dicantumkan: judul persis, penulis utama, tahun, jurnal/sumber, dan URL sumber.
2. Temuan inti hanya ditulis dari abstrak atau teks sumber yang benar-benar terbaca saat verifikasi. Tidak ada judul, penulis, angka, atau temuan yang dikarang.
3. Prioritas tahun 2024–2026. Paper 2020–2021 hanya dipakai bila fondasional untuk topiknya, dan ditandai eksplisit sebagai fondasional.
4. Paper atau kajian yang muncul dalam pencarian tetapi tidak berhasil diverifikasi di sumber primer dicantumkan terpisah di bagian "Tidak Terverifikasi" di akhir dokumen, dan dinyatakan tidak boleh dipakai sebagai dasar fitur.
5. Penilaian kelayakan selalu dibandingkan dengan data nyata pipeline yang diverifikasi langsung dari berkas proyek pada 2026-12-02 (lihat bagian berikut), bukan dari asumsi.

## Data Nyata Pipeline (Hasil Verifikasi Langsung, 2026-12-02)

Sumber verifikasi: `snapshot.json` (schemaVersion 7, asOf 2026-12-01T21:29:40+07:00), tabel `daily` dan `activities` di `history.db` (dibuka read-only), `config.json`, dan `baselines.py` di folder `garmin_base_graph`.

- Rentang data: 62 hari, 2026-10-01 sampai 2026-12-01; 31 aktivitas di `history.db`.
- Field harian (`daily` di history.db; padanan camelCase di `days` pada snapshot): steps, step_goal, resting_hr, min_hr, max_hr, stress_avg, stress_max, stress_qualifier, proporsi zona stres di snapshot (stressRestProportion, stressLowProportion, stressMediumProportion, stressHighProportion), body battery (bb_max, bb_min, bb_latest, bb_charged, bb_drained), intensity_moderate, intensity_vigorous, intensity_total, sleep_seconds beserta tahap deep/light/rem/awake, sleep_score, sleep_avg_spo2, sleep_avg_hr, sleep_start_local, sleep_end_local, hrv_last_night, hrv_weekly_avg, hrv_status, hrv_baseline_low, hrv_baseline_high, respirasi_bangun, respirasi_tidur.
- Aktivitas di snapshot (`activities`): distanceMeters, durationSeconds, avgHeartRate, maxHeartRate, avgCadenceSpm, trainingEffectLabel, aerobicTrainingEffect, anaerobicTrainingEffect, activityTrainingLoad, kategori.
- Detail aktivitas di snapshot (`activityDetails`, kamus per ID aktivitas): avgPower, maxPower, normalizedPower, groundContactTimeMs, strideLengthCm, verticalOscillationCm, verticalRatio, avgCadenceSpm, maxCadenceSpm, splits, route, series detak jantung.
- Komposisi 31 aktivitas di history.db: running 11, tennis_v2 14, trail_running 2, cycling 2, lap_swimming 1, walking 1. Snapshot memuat subset 10 aktivitas dan 10 detail aktivitas; snapshot `days` memuat 14 hari terakhir, sedangkan history.db memuat 62 hari penuh.
- Baseline pipeline (`baselines.py` dan `config.json`): jendela 28 hari, minimum 14 sampel, baseline = median, simpangan robust = MAD x 1,4826 (faktorMad), rentang normal dari MAD.
- Konfigurasi pribadi yang relevan: kebutuhanTidurJam 8, hrMaks 195.
- TIDAK tersedia dari Garmin Personal API (fakta proyek, dikonfirmasi di snapshot): skor Training Readiness (di snapshot: `trainingReadiness.available = false`), deret stres intraday mentah (hanya agregat dan proporsi harian), dan VO2max (pencarian teks pada snapshot: tidak ditemukan field VO2max). Juga tidak tersedia: suhu kulit, RPE subjektif, kuesioner wellness, catatan cedera terstruktur, dan data IMU tubuh untuk teknik servis tenis.

Kategori kelayakan yang dipakai di seluruh dokumen:

- BISA SEKARANG: dapat dihitung dari field yang sudah ada, dengan metode yang jujur terhadap keterbatasan data.
- BUTUH DATA BARU: idenya sah, tetapi membutuhkan data yang belum dikumpulkan (label, sensor, atau input subjektif baru).
- TIDAK BISA JUJUR: data atau metode yang dituntut paper tidak dapat dipenuhi pipeline; memaksakannya berarti mengarang.

---

## Topik 1 — HRV dan Kesiapan/Readiness

### P01 — Validation of nocturnal resting heart rate and heart rate variability in consumer wearables

- Penulis/Tahun/Sumber: Michael B. Dial dkk., 2025, Physiological Reports 13(16):e70527. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12367097/
- Temuan inti: Lima wearable (Garmin Fenix 6, Oura Gen 3, Oura Gen 4, Polar Grit X Pro, WHOOP 4.0) dibandingkan dengan referensi ECG pada 13 orang dewasa sehat selama 536 malam. Untuk HRV malam, kesesuaian Garmin Fenix 6 terhadap ECG adalah yang kedua terendah (CCC 0,87; MAPE 10,52%), di bawah Oura dan WHOOP; Garmin bahkan dikeluarkan dari analisis resting heart rate karena inkonsistensi metodologis. Kesimpulan penulis: akurasi antarperangkat berbeda nyata dan perangkat tidak dapat dipertukarkan.
- Data yang dibutuhkan: HRV malam dan resting heart rate dari wearable, dibandingkan terhadap ECG referensi.
- Data tersedia di Gayuh? Ya, sebagian: hrv_last_night, hrv_weekly_avg, resting_hr tersedia harian selama 62 hari. Tidak ada ECG referensi dan perangkat yang divalidasi adalah Fenix 6, bukan Forerunner 965 milik pengguna.
- Kelayakan: BISA SEKARANG — untuk pemakaian tren intra-individu (membandingkan pengguna dengan baseline-nya sendiri di perangkat yang sama). Validasi ulang akurasi absolut terhadap ECG: BUTUH DATA BARU.
- Risiko Goodhart/medikal: Angka HRV absolut tidak boleh dibandingkan antarperangkat atau dijadikan target untuk "dikejar"; kesalahan ukur sekitar 10% berarti perubahan kecil semalam bisa murni derau. Bukan alat diagnosis.

### P02 — Systematic Review on HRV Reference Values

- Penulis/Tahun/Sumber: Maximillian Brozat, Irina Böckelmann, Stefan Sammito, 2025, Journal of Cardiovascular Development and Disease 12(6):214. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12194801/
- Temuan inti: Tinjauan sistematis atas 58 studi (1989–2022, ukuran sampel 20 sampai 84.772 orang) menyimpulkan bahwa sampai saat ini tidak ada nilai normal HRV yang diterima secara umum. Hasil antarstudi tidak dapat digabungkan menjadi meta-analisis karena perbedaan alat, durasi rekam, dan penanganan pengganggu terlalu besar.
- Data yang dibutuhkan: Tidak ada data baru; paper ini adalah rujukan metodologis tentang absennya norma populasi.
- Data tersedia di Gayuh? Relevan langsung: pipeline sudah memakai baseline personal (median 28 hari + MAD) dan field hrv_baseline_low/high dari Garmin, bukan tabel norma populasi.
- Kelayakan: BISA SEKARANG — paper ini adalah pembenaran ilmiah untuk desain yang sudah berjalan: jangan menampilkan "HRV normal menurut umur" dan jangan menilai HRV pengguna terhadap rentang populasi.
- Risiko Goodhart/medikal: Menampilkan tabel norma yang tidak sah akan menciptakan kecemasan dan target palsu. HRV rendah terhadap populasi bukan diagnosis penyakit.

### P03 — Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis (fondasional, 2021)

- Penulis/Tahun/Sumber: Peter Düking dkk., 2021, Journal of Science and Medicine in Sport 24(11):1180–1192. URL: https://pubmed.ncbi.nlm.nih.gov/34489178/
- Temuan inti: Meta-analisis 8 studi (198 peserta) membandingkan latihan yang dipandu HRV harian terhadap rencana latihan tetap. Latihan terpandu HRV memberi efek positif sedang pada parameter fisiologis submaksimal (g = 0,296), tetapi efeknya pada performa dan VO2peak kecil dan tidak signifikan; kelebihannya yang konsisten adalah lebih sedikit non-responder dan sesi intensitas sedang/tinggi yang lebih sedikit.
- Data yang dibutuhkan: HRV pagi/malam harian terhadap baseline bergulir, lalu aturan keputusan menaikkan/menurunkan intensitas sesi berikutnya.
- Data tersedia di Gayuh? Ya: hrv_last_night, hrv_weekly_avg, hrv_status, hrv_baseline_low/high, ditambah activityTrainingLoad dan training effect per aktivitas untuk sisi bebannya.
- Kelayakan: BISA SEKARANG — sebagai saran penyesuaian beban berbasis pita HRV personal (di dalam/di bawah baseline), bukan sebagai resep latihan otomatis yang mengikat.
- Risiko Goodhart/medikal: Bukti performa tidak signifikan; mengklaim panduan HRV "meningkatkan performa" akan melebihi bukti. Risiko perilaku: pengguna menunda semua latihan hanya karena satu malam HRV rendah (derau ukur, lihat P01).

---

## Topik 2 — Tidur, Sleep Debt, dan Sleep Regularity

### P04 — Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study

- Penulis/Tahun/Sumber: Daniel P. Windred dkk., 2024, Sleep 47(1):zsad253. URL: https://www.researchgate.net/publication/374810139_Sleep_regularity_is_a_stronger_predictor_of_mortality_risk_than_sleep_duration_A_prospective_cohort_study
- Temuan inti: Sleep Regularity Index (SRI) dihitung dari lebih dari 10 juta jam data akselerometer 60.977 peserta UK Biobank dengan tindak lanjut mortalitas sampai 7,8 tahun. Empat kuintil SRI teratas memiliki risiko mortalitas semua sebab 20%–48% lebih rendah dan mortalitas kardiometabolik 22%–57% lebih rendah dibanding kuintil paling tidak teratur, dan regularitas adalah prediktor mortalitas yang lebih kuat daripada durasi tidur dalam model bersarang.
- Data yang dibutuhkan: Status tidur/bangun kontinu untuk menghitung SRI persis (probabilitas berada pada status yang sama pada dua titik yang terpisah 24 jam).
- Data tersedia di Gayuh? Sebagian: sleep_start_local dan sleep_end_local tersedia untuk 62 malam, sehingga variabilitas jam mulai tidur, jam bangun, dan titik tengah tidur dapat dihitung persis. Status tidur/bangun per menit selama 24 jam tidak tersedia, jadi SRI persis tidak dapat dihitung.
- Kelayakan: BISA SEKARANG — dalam bentuk proksi yang diberi label jujur (simpangan baku jam mulai/bangun dan titik tengah tidur, jendela 28 hari). SRI persis: TIDAK BISA JUJUR.
- Risiko Goodhart/medikal: Ini studi observasional pada kohort usia rata-rata 62,8 tahun; angka mortalitas tidak boleh ditampilkan sebagai risiko pribadi pengguna. Proksi tidak boleh diberi nama "SRI" agar tidak mengklaim kesetaraan dengan metrik paper.

### P05 — Long-term influence of sleep/wake history on the dynamic neurobehavioural response to sustained sleep restriction

- Penulis/Tahun/Sumber: Siobhan Banks, Christopher W. Jones dkk., 2024, Journal of Sleep Research 33(4):e14117. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC11156797/
- Temuan inti: Studi laboratorium pada 70 orang dewasa sehat dengan dua periode pembatasan tidur 5 hari (4 jam per hari) yang dipisahkan satu malam intervensi dosis 0–12 jam. Gangguan neurobehavioral terakumulasi melintasi kedua periode, dan satu malam tidur panjang di antaranya hanya memberi efek kecil dan singkat; lintasan gangguan pada periode kedua didominasi oleh riwayat tidur-bangun jangka panjang, bukan oleh tidur malam intervensi.
- Data yang dibutuhkan: Riwayat durasi tidur harian selama berminggu-minggu untuk menghitung hutang tidur kumulatif dengan peluruhan lambat, bukan saldo yang lunas oleh satu malam panjang.
- Data tersedia di Gayuh? Ya: sleep_seconds harian 62 hari dan kebutuhan tidur acuan 8 jam di config (kebutuhanTidurJam), sehingga defisit kumulatif terhadap kebutuhan dapat dihitung oleh kode.
- Kelayakan: BISA SEKARANG — model hutang tidur harus memakai jendela riwayat panjang (misalnya bobot menurun selama beberapa minggu) dan tidak boleh menyatakan hutang "lunas" setelah satu malam tidur panjang.
- Risiko Goodhart/medikal: Ini studi laboratorium pembatasan ekstrem (4 jam), bukan populasi pengguna jam tangan; jangan mengonversi hutang tidur menjadi klaim gangguan kognitif terukur pada pengguna. Hindari pesan menakut-nakuti.

### P06 — Associations between sleep regularity indexed from wearable device data and mental health symptoms in the TemPredict longitudinal cohort study

- Penulis/Tahun/Sumber: Severine Soltani dkk., 2026, Scientific Reports 16:36770. URL: https://www.nature.com/articles/s41598-026-77545-y.pdf
- Temuan inti: Pada 22.894 peserta TemPredict dengan rata-rata 154 hari data cincin wearable, SRI yang lebih rendah berasosiasi secara berjenjang dengan gejala depresi, kecemasan, dan kesepian yang lebih berat: SRI rata-rata 74,93 pada kelompok depresi berat berbanding 83,74 pada kelompok dalam batas normal, dan 78,94 pada kecemasan berat berbanding 83,67. Asosiasi dari data berbulan-bulan lebih kuat daripada dari potret satu minggu.
- Data yang dibutuhkan: SRI dari data wearable berbulan-bulan plus skala gejala kesehatan mental yang tervalidasi (untuk sisi luaran).
- Data tersedia di Gayuh? Sisi tidurnya tersedia sebagai proksi (sleep_start_local/sleep_end_local, 62 hari dan terus bertambah). Skala gejala kesehatan mental tidak dikumpulkan pipeline.
- Kelayakan: BISA SEKARANG — hanya untuk menampilkan keteraturan jadwal tidur sebagai metrik perilaku (proksi, seperti P04). Menghubungkannya ke skor depresi/kecemasan pengguna: TIDAK BISA JUJUR.
- Risiko Goodhart/medikal: Desainnya potong lintang; arah sebab tidak diketahui (gejala mengganggu jadwal, atau sebaliknya). Dilarang keras menyimpulkan status kesehatan mental pengguna dari keteraturan tidurnya.

---

## Topik 3 — Training Load: ACWR, TRIMP, Strain/Recovery

### P07 — Acute to chronic workload ratio (ACWR) for predicting sports injury risk: a systematic review and meta-analysis

- Penulis/Tahun/Sumber: Wenlong Qin, Rong Li, Liang Chen, 2025, BMC Sports Science, Medicine and Rehabilitation 17:285. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12487117/
- Temuan inti: Meta-analisis 22 studi kohort satu-lengan (921 peserta, 657 cedera; 17 dari 22 studi adalah sepak bola, dan termasuk 2 studi tenis). Insidensi cedera terendah pada subgrup ACWR 0,8–1,3 (56%, tetapi interval kepercayaan sangat lebar 0,14–0,94), dan penulis menyimpulkan ACWR berasosiasi dengan risiko cedera namun harus dipakai hati-hati karena heterogenitas, perbedaan cara hitung (rata-rata bergulir vs EWMA), dan potensi bias publikasi.
- Data yang dibutuhkan: Beban latihan per sesi yang konsisten (internal seperti sRPE atau eksternal seperti jarak), dijumlahkan akut 7 hari dan kronis 28 hari.
- Data tersedia di Gayuh? Ya: activityTrainingLoad per aktivitas beserta tanggalnya di history.db (31 aktivitas), ditambah durationSeconds dan jarak. Catatan: beban hari tanpa aktivitas tercatat harus diperlakukan sebagai nol hanya bila hari itu memang tercakup pemantauan.
- Kelayakan: BISA SEKARANG — ACWR dari activityTrainingLoad (akut 7 hari / rata-rata mingguan kronis 28 hari), ditampilkan sebagai indikator konteks dengan pita 0,8–1,3 diberi label "asosiasi literatur, bukan ambang aman pribadi".
- Risiko Goodhart/medikal: Pita 0,8–1,3 berasal dari olahraga tim dan interval kepercayaannya sangat lebar; menjadikannya target ("latihlah sampai ACWR tepat 1,0") adalah Goodhart klasik dan dapat mendorong beban berlebih. ACWR bukan prediktor cedera individu dan bukan diagnosis.

### P08 — Analyzing activity and injury risk in elite curling athletes: seven workload monitoring metrics from session-RPE

- Penulis/Tahun/Sumber: Jian Wu, Feng Zhao, Cheng Li, 2024, Frontiers in Public Health 12:1409198. URL: https://www.frontiersin.org/journals/public-health/articles/10.3389/fpubh.2024.1409198/pdf
- Temuan inti: Pada 8 atlet curling elite yang dipantau 211 hari, tujuh metrik turunan session-RPE (ACWR coupled/uncoupled, rasio perubahan mingguan, monotony, simpangan baku perubahan, EWMA, dan REDI) dibandingkan untuk klasifikasi cedera. Model EWMA tanpa jeda waktu memberi performa klasifikasi terbaik (akurasi 90,0%, AUC 0,899), mengungguli ACWR sederhana; penulis menyimpulkan EWMA tanpa jeda adalah indikator yang lebih sensitif.
- Data yang dibutuhkan: Session-RPE (RPE sesi x durasi) harian sebagai basis semua metrik.
- Data tersedia di Gayuh? Tidak untuk basis papernya: pipeline tidak mengumpulkan RPE subjektif. Yang tersedia adalah beban objektif (activityTrainingLoad, durasi, TRIMP dapat didekati dari deret HR pada activityDetails, tetapi bukan sRPE).
- Kelayakan: BUTUH DATA BARU — membutuhkan input RPE sesi dari pengguna secara konsisten. Menghitung "monotony/EWMA ala paper" dari beban objektif dan menamakannya setara sRPE: TIDAK BISA JUJUR.
- Risiko Goodhart/medikal: Sampel sangat kecil (8 atlet, satu cabang); AUC tinggi pada sampel sekecil itu tidak dapat digeneralisasi. Metrik beban tidak boleh disajikan sebagai ramalan cedera personal.

### P09 — Acute:chronic workload ratio and load management for team sports: a multilevel meta-analysis

- Penulis/Tahun/Sumber: Lei Ding dkk., 2026, Frontiers in Public Health 14:1896651. URL: https://www.frontiersin.org/journals/public-health/articles/10.3389/fpubh.2026.1896651/pdf
- Temuan inti: Dari 41 studi yang memenuhi kriteria, 16 studi (797 atlet olahraga tim) masuk meta-analisis multilevel: ACWR yang meningkat berasosiasi kecil-sedang dengan risiko cedera lebih tinggi (g = 0,35; IK 95% 0,16–0,54) dengan heterogenitas sangat besar (I kuadrat 95,8%), dan efek tidak signifikan untuk cedera time-loss. Kesimpulan penulis: bukti saat ini tidak mendukung ACWR sebagai model kausal atau prediktif yang berdiri sendiri; ia harus dibaca sebagai indikator pemantauan kontekstual di dalam sistem multi-penanda yang individual.
- Data yang dibutuhkan: ACWR plus penanda lain secara bersamaan (pemulihan, tidur, HRV), bukan ACWR tunggal.
- Data tersedia di Gayuh? Ya: activityTrainingLoad untuk ACWR, dan penanda pendamping hrv_last_night, sleep_seconds, resting_hr, bb_latest semuanya tersedia harian.
- Kelayakan: BISA SEKARANG — paper ini adalah kerangka penafsiran yang tepat untuk P07: ACWR ditampilkan selalu bersama penanda pemulihan, tanpa skor prediksi cedera.
- Risiko Goodhart/medikal: Heterogenitas 95,8% berarti efek rata-rata hampir tidak informatif untuk individu; semua studi olahraga tim, tidak ada jaminan berlaku untuk lari/tenis rekreasional.

---

## Topik 4 — Respirasi dan Deteksi Sakit Dini dari Wearable

### P10 — Detection of Common Respiratory Infections, Including COVID-19, Using Consumer Wearable Devices in Health Care Workers: Prospective Model Validation Study

- Penulis/Tahun/Sumber: Zeinab Esmaeilpour dkk., 2024, JMIR Formative Research. URL: https://pubmed.ncbi.nlm.nih.gov:443/39018555/
- Temuan inti: Validasi prospektif algoritma deteksi infeksi pernapasan dari smartwatch pada 470 petugas kesehatan yang menyelesaikan studi 16 minggu, memakai resting heart rate, laju respirasi, dan HRV selama tidur. Sistem menghasilkan 512 peringatan yang diikuti tes panel virus: 63 terkonfirmasi infeksi; laju positif palsu per hari diperkirakan 2%, tetapi nilai prediktif positif hanya 4%–10% pada insidensi populasi tersebut. Kuesioner tindak lanjut menunjukkan peristiwa stres fisik/emosional (latihan berat, tidur buruk, alkohol berlebih) juga memicu peringatan positif.
- Data yang dibutuhkan: Sinyal malam (RHR, respirasi, HRV) terhadap baseline personal, plus label hasil tes/gejala terkonfirmasi untuk validasi.
- Data tersedia di Gayuh? Sinyalnya ya: respirasi_tidur, respirasi_bangun, resting_hr, hrv_last_night tersedia harian. Label tes/gejala terkonfirmasi tidak dikumpulkan pipeline secara terstruktur.
- Kelayakan: BUTUH DATA BARU — deteksi deviasi sinyalnya dapat dihitung sekarang (lihat Topik 9), tetapi menyebutnya "deteksi infeksi" tanpa label kejadian sakit yang dicatat pengguna tidak jujur. Dengan catatan kejadian sakit sederhana dari pengguna, kerangka validasi personal menjadi mungkin.
- Risiko Goodhart/medikal: Nilai prediktif positif 4%–10% berarti sebagian besar peringatan bukan infeksi; peringatan harus dibingkai sebagai "pola fisiologis menyimpang, pertimbangkan istirahat dan pantau gejala", tidak pernah sebagai diagnosis atau kecurigaan penyakit tertentu.

### P11 — Pre-symptomatic detection of COVID-19 from smartwatch data (fondasional, 2020)

- Penulis/Tahun/Sumber: Tejaswini Mishra dkk., 2020, Nature Biomedical Engineering 4(12):1208–1220. URL: https://www.nature.com/articles/s41551-020-00640-6
- Temuan inti: Dari kohort hampir 5.300 peserta, 32 orang terinfeksi COVID-19; 26 di antaranya (81%) menunjukkan perubahan detak jantung, langkah harian, atau waktu tidur, dan pada 22 dari 25 kasus yang datanya lengkap perubahan itu terdeteksi sebelum atau saat gejala muncul. Sistem peringatan dua tingkat berbasis kenaikan ekstrem resting heart rate terhadap baseline individu secara retrospektif dapat menandai 63% kasus sebelum onset gejala.
- Data yang dibutuhkan: Resting heart rate harian terhadap baseline personal, langkah, dan waktu tidur, selama berminggu-minggu.
- Data tersedia di Gayuh? Ya, lengkap: resting_hr, steps, sleep_seconds, dan mesin baseline personal MAD 28 hari yang sudah ada adalah padanan langsung dari pendekatan baseline individu paper ini.
- Kelayakan: BISA SEKARANG — penandaan hari dengan deviasi gabungan (RHR naik, langkah turun, tidur berubah) terhadap baseline personal, sebagai penanda konteks pemulihan.
- Risiko Goodhart/medikal: Sampel positifnya kecil (32 kasus) dan konteksnya pandemi; deviasi yang sama disebabkan latihan berat, alkohol, dan stres (konsisten dengan P10). Penanda tidak boleh diberi label penyakit dan tidak boleh memicu anjuran medis.

---

## Topik 5 — Body Battery dan Skor Energi Komposit dari Wearable

Catatan kejujuran topik: literatur peer-review yang khusus memvalidasi Body Battery sebagai skor sangat tipis. Dua entri di bawah adalah yang paling dekat dan terverifikasi: satu evaluasi sistematis atas skor komposit (termasuk Body Battery dan Training Readiness Garmin), dan satu studi lapangan besar yang menguji langsung keluaran Body Battery dan skor stres Garmin terhadap laporan diri. Tidak ditemukan studi peer-review yang memvalidasi Body Battery terhadap luaran fisiologis independen.

### P12 — Readiness, recovery, and strain: an evaluation of composite health scores in consumer wearables

- Penulis/Tahun/Sumber: Cathal Doherty, M. Baldwin, R. Lambe, D. Burke, Marco Altini, 2025, Translational Exercise Biomedicine 2(2):128–144. URL: https://doi.org/10.1515/teb-2025-0001
- Temuan inti: Evaluasi atas 14 skor kesehatan komposit dari 10 produsen (termasuk Garmin Body Battery dan Training Readiness, Oura Readiness, WHOOP Recovery dan Strain). HRV adalah masukan pada 86% skor, resting heart rate 79%, aktivitas fisik dan durasi tidur masing-masing 71%; tidak satu pun produsen mengungkap formula persisnya, dan hanya sedikit yang menyediakan validasi empiris peer-review atas skor jadinya. Kesimpulan: validitas ilmiah, transparansi, dan kegunaan klinis skor-skor ini masih belum jelas.
- Data yang dibutuhkan: Bukan data baru, melainkan keputusan desain: komponen mentah apa saja yang membentuk tampilan energi/pemulihan.
- Data tersedia di Gayuh? Ya: pipeline menerima bb_max, bb_min, bb_latest, bb_charged, bb_drained dari Garmin setiap hari, dan juga memiliki semua komponen mentahnya (HRV, RHR, stres, tidur, aktivitas).
- Kelayakan: BISA SEKARANG — implikasi desain yang dapat langsung diterapkan: tampilkan Body Battery selalu bersama komponen mentahnya dan label "skor komposit proprietary Garmin, formula tidak dipublikasikan, belum tervalidasi peer-review sebagai skor"; jangan membangun skor energi tandingan yang sama buramnya.
- Risiko Goodhart/medikal: Skor tunggal yang buram mudah dijadikan target harian ("harus bangun dengan Body Battery 100") padahal validitas skor jadinya belum terbukti. Jangan pernah memakai Body Battery sebagai dasar keputusan medis.

### P13 — Associations between ecological momentary assessment and passive sensor data in a large student sample

- Penulis/Tahun/Sumber: Björn S. Siepe, Rayyan Tutunji, Carlotta L. Rieble, Ricarda K. K. Proppert, Eiko I. Fried, 2025, Journal of Psychopathology and Clinical Science 134(8):912–925. URL: https://media.eiko-fried.com/publications/2025-siepe-journal-of-psychopathology-and-clinical-science-associations-between-ecological-momentary-assessment-and-passive-sensor-dat.pdf
- Temuan inti: Pada 781 mahasiswa proyek WARN-D yang memakai Garmin VivoSmart 4 selama 3 bulan dengan sampai 352 penilaian momen ekologis (EMA) per orang, ukuran tidur dari wearable berasosiasi kuat dengan laporan diri, tetapi asosiasinya lemah untuk rasa lelah (Body Battery terhadap "saya merasa lelah": beta terstandar -0,082) dan skor stres Garmin hampir tidak tumpang tindih dengan stres yang dirasakan pada kebanyakan individu (beta terstandar 0,026). Penulis menyimpulkan data wearable dan laporan diri untuk konstruk yang sama belum tentu mengukur hal yang sama.
- Data yang dibutuhkan: Keluaran Body Battery dan stres Garmin yang dipasangkan dengan laporan diri momenan (EMA) untuk validasi konstruk.
- Data tersedia di Gayuh? Keluaran Garmin-nya ya (bb_latest, stress_avg harian). EMA/laporan diri momenan tidak dikumpulkan; yang dapat diterapkan sekarang adalah penafsiran hati-hati atas data yang ada, bukan replikasi studinya.
- Kelayakan: BISA SEKARANG — sebagai aturan penafsiran dan pelabelan UI: Body Battery dibaca sebagai indeks beban/pengisian fisiologis kasar, bukan pengukur rasa lelah subjektif; skor stres Garmin bukan pengukur stres psikologis (lihat juga Topik 6).
- Risiko Goodhart/medikal: Perangkat yang dipakai studi adalah VivoSmart 4 (2018) dengan sensor generasi lama, jadi besaran persisnya tidak otomatis berlaku untuk Forerunner 965; arah pelajarannya (asosiasi lemah) yang dipakai, bukan angkanya sebagai kalibrasi. Mengklaim "stres Anda tinggi" dari skor Garmin adalah klaim psikologis tanpa dasar.

---

## Topik 6 — Stres dan Konteks Ambient/Circadian

### P14 — Heart rate variability with circadian rhythm removed achieved high accuracy for stress assessment across all times throughout the day

- Penulis/Tahun/Sumber: Y. Shen, Z. Fang, T. Zhang, F. Yu, Y. Xu, L. Yang, 2025, Frontiers in Physiology 16:1535331. URL: https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2025.1535331/full
- Temuan inti: Dari data interval detak 50 relawan selama 3 hari, semua fitur HRV jangka pendek menunjukkan ritme sirkadian 12 dan 24 jam. Menghapus tren sirkadian dengan Smoothness Priors Approach sebelum melatih pengklasifikasi XGBoost menaikkan akurasi penilaian stres lintas waktu hari sebesar 13,67% pada set latih gabungan pagi/siang/malam. Artinya, HRV mentah pada jam berbeda tidak dapat dibandingkan tanpa koreksi waktu hari.
- Data yang dibutuhkan: HRV jangka pendek intraday pada beberapa waktu hari (pagi, siang, malam) beserta label status stres/istirahat.
- Data tersedia di Gayuh? Tidak untuk metode persisnya: pipeline hanya memiliki agregat stres harian dan proporsinya (stress_avg, stress_max, proporsi zona) serta HRV malam; tidak ada deret HRV intraday dan tidak ada label stres.
- Kelayakan: TIDAK BISA JUJUR — untuk implementasi metode paper. Prinsipnya tetap dicatat sebagai peringatan desain: jangan menafsirkan satu angka stres harian seolah bebas konteks waktu, dan jangan membandingkan stres antarhari tanpa menyadari komponen sirkadiannya.
- Risiko Goodhart/medikal: Pengklasifikasi stres laboratorium (istirahat vs tugas stres terinduksi) tidak sama dengan stres kehidupan nyata; mengimpor klaim akurasinya ke dashboard harian akan menyesatkan.

### P15 — Predicting stress in first-year college students using sleep data from wearable devices

- Penulis/Tahun/Sumber: Laura S. P. Bloomfield dkk., 2024, PLOS Digital Health 3(4):e0000473. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC11008774/
- Temuan inti: Pada 525 mahasiswa tahun pertama (studi LEMURS, cincin Oura, survei mingguan satu semester), rata-rata malam total waktu tidur, resting heart rate, HRV, dan laju respirasi berasosiasi konsisten dengan skor stres yang dirasakan. Setiap tambahan 1 jam tidur menurunkan odds stres sedang-tinggi 38,3%; setiap kenaikan 1 bpm RHR menaikkan odds 3,6%; setiap kenaikan 1 napas/menit laju respirasi menaikkan odds sekitar 23%–25%.
- Data yang dibutuhkan: Panel sinyal malam (durasi tidur, RHR, HRV, respirasi) secara mingguan; untuk sisi luarannya, skala stres subjektif berkala.
- Data tersedia di Gayuh? Panel sinyalnya lengkap: sleep_seconds, resting_hr, hrv_last_night, respirasi_tidur tersedia harian sehingga rata-rata mingguan dapat dihitung. Skala stres subjektif tidak dikumpulkan.
- Kelayakan: BISA SEKARANG — untuk panel konteks mingguan (empat sinyal ditampilkan bersama tren stres Garmin, sebagai korelat fisiologis). Klaim "memprediksi stres yang dirasakan pengguna": BUTUH DATA BARU (input stres subjektif berkala dari pengguna).
- Risiko Goodhart/medikal: Asosiasi tingkat kelompok pada mahasiswa tahun pertama; tidak membenarkan inferensi stres psikologis individu (konsisten dengan P13). Konteks ambient penyebab (panas, kafein, alkohol, sakit) tidak tercatat dan dapat mengacaukan semua sinyal ini.

---

## Topik 7 — Biomekanik Lari: Kadens, Power, Ground Contact Time, Vertical Oscillation

### P16 — The Influence of Running Cadence on Biomechanics and Injury Prevention: A Systematic Review

- Penulis/Tahun/Sumber: Inês Figueiredo, Miguel Reis e Silva, José Eduardo Sousa, 2025, Cureus 17(8):e90322. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12440572/
- Temuan inti: Tinjauan sistematis 18 studi tentang modifikasi kadens pada pelari dewasa. Kenaikan kadens moderat (biasanya 5%–10%) secara konsisten menurunkan gaya reaksi tanah vertikal dan laju pembebanan, memperpendek langkah, dan memperbaiki keselarasan tungkai, dengan bukti pendukung efek pencegahan pada nyeri patellofemoral dan fraktur stres tibia; modifikasi kadens tidak memperburuk biaya metabolik. Penulis menekankan studi prospektif berkualitas tinggi masih dibutuhkan. Sebagai konteks dari teks paper: kadens pelari rekreasional umumnya 150–170 langkah/menit dan ground contact time umumnya 200–300 ms.
- Data yang dibutuhkan: Kadens per sesi lari terhadap kadens kebiasaan individu, idealnya dengan tindak lanjut cedera.
- Data tersedia di Gayuh? Ya: avgCadenceSpm dan maxCadenceSpm per aktivitas lari (11 lari + 2 trail di history.db), ditambah strideLengthCm dan groundContactTimeMs pada activityDetails. Catatan cedera terstruktur tidak tersedia.
- Kelayakan: BISA SEKARANG — pemantauan tren kadens personal per sesi dan perbandingan terhadap median kadens pribadi (bukan terhadap angka elit 180), termasuk penanda sesi yang menyimpang jauh dari kebiasaan.
- Risiko Goodhart/medikal: Sebagian besar bukti adalah luaran biomekanik pengganti (surrogate), bukan angka cedera jangka panjang; menganjurkan menaikkan kadens mengejar angka tertentu tanpa konteks kecepatan dan medan adalah penyalahgunaan. Perubahan kadens yang dipaksakan dapat menggeser beban ke jaringan lain.

### P17 — Assessing Trail Running Biomechanics: A Comparative Analysis of the Reliability of StrydTM and GARMINRP Wearable Devices

- Penulis/Tahun/Sumber: César Berzosa, Cristina Comeras-Chueca, Pablo Jesús Bascuas, Héctor Gutiérrez, Ana Vanessa Bataller-Cervero, 2024, Sensors 24(11):3570. URL: https://www.mdpi.com/1424-8220/24/11/3570
- Temuan inti: Perbandingan dua Stryd dan dua Garmin Running Pod yang dipakai bersamaan pada sesi trail running kondisi nyata. Reliabilitas intra-perangkat tinggi untuk kedua merek, tetapi kesepakatan antarperangkat menyimpang terutama pada power dan ground contact time saat tanjakan serta vertical oscillation saat turunan. Penulis menyimpulkan data harus ditafsirkan hati-hati, selalu dengan perangkat yang sama, dan memperhatikan konteks serta individu.
- Data yang dibutuhkan: Pengukuran berulang dengan perangkat yang sama untuk tren; perangkat kedua bila ingin uji kesepakatan.
- Data tersedia di Gayuh? Ya untuk syarat utamanya: seluruh data berasal dari satu perangkat yang sama (Forerunner 965 pengguna) sehingga tren intra-perangkat sah. Perangkat pembanding tidak ada, dan yang diuji paper adalah pod Garmin, bukan jam pergelangan.
- Kelayakan: BISA SEKARANG — aturan desain: semua perbandingan biomekanik bersifat intra-perangkat dan intra-individu; jangan mencampur atau membandingkan absolut power/GCT/vertical oscillation dengan perangkat atau orang lain.
- Risiko Goodhart/medikal: Power lari adalah estimasi model, bukan pengukuran langsung seperti power meter sepeda; memperlakukannya sebagai watt absolut lintas perangkat akan menghasilkan kesimpulan palsu.

### P18 — Validation of Garmin HRM-Pro for Assessment of Spatiotemporal Parameters During Treadmill Running: Agreement with Three Motion Analysis Systems

- Penulis/Tahun/Sumber: José Carlos Cabrera-Linares, Cristian Martínez Salazar, Juan Antonio Párraga Montilla, Pedro Ángel Latorre Román, 2025, Sensors 25(17):5407. URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12431186/
- Temuan inti: Validasi tali dada Garmin HRM-Pro pada 50 pelari rekreasional (treadmill 9 dan 12 km/jam) terhadap OptoGait, Stryd, dan analisis foto 2D untuk ground contact time, panjang langkah, waktu terbang, kadens, dan vertical oscillation. Reliabilitas relatif Garmin sangat baik pada semua variabel dan plot Bland-Altman menunjukkan batas kesepakatan yang layak; terhadap analisis video, Garmin melebihkan vertical oscillation (p = 0,006), dan pada 12 km/jam terdapat perbedaan signifikan antarperangkat pada semua variabel. Kesimpulan: HRM-Pro dapat dipakai untuk penilaian parameter spatiotemporal lari.
- Data yang dibutuhkan: Parameter spatiotemporal per sesi dari perangkat Garmin, dengan kesadaran bias per variabel dan per kecepatan.
- Data tersedia di Gayuh? Field-nya ya (groundContactTimeMs, strideLengthCm, verticalOscillationCm, avgCadenceSpm pada activityDetails). Perangkat sumbernya berbeda: validasi ini untuk tali dada HRM-Pro, sedangkan data pengguna berasal dari jam pergelangan (dan/atau pod bila dipakai), jadi angka bias persisnya tidak dapat dipindahkan begitu saja.
- Kelayakan: BISA SEKARANG — untuk tren personal parameter yang sama antar sesi pada kecepatan yang mirip; perbandingan absolut lintas kecepatan harus diberi catatan bias.
- Risiko Goodhart/medikal: Validasi treadmill laboratorium tidak otomatis berlaku di jalan/trail; vertical oscillation yang dibaca jam tidak boleh dijadikan vonis teknik lari atau risiko cedera.

---

## Topik 8 — Tenis dan Olahraga Raket

Catatan kejujuran topik: kajian wearable khusus tenis memang ada tetapi jumlahnya kecil dan sampelnya kecil; tidak ditemukan kajian beban HR tenis berskala besar pada populasi rekreasional dewasa. Pipeline pengguna justru kaya data tenis (14 dari 31 aktivitas adalah tennis_v2), tetapi tanpa penanda teknik (kecepatan servis, jumlah pukulan) dan tanpa catatan cedera.

### P19 — Tournament recovery profiles and physical demands in a collegiate women's tennis team

- Penulis/Tahun/Sumber: Elena Tendero-Ortiz, Matthew J. Johnson, Cameron M. Horsfall, Joseph D. Vondrasek, Gregory J. Grosicki, Bryan L. Riemann, Andrew A. Flatt, 2024, Journal of Strength and Conditioning Research 38(10):1786–1792. URL: https://scholars.georgiasouthern.edu/en/publications/tournament-recovery-profiles-and-physical-demands-in-a-collegiate/
- Temuan inti: Pada satu tim tenis putri Divisi 1 (n = 9), penanda pemulihan otonom (resting HR, HRV), neuromuskular, dan perseptual diukur sebelum turnamen serta 1 dan 2 hari sesudahnya, sementara HR dan gerak pertandingan direkam wearable. Tidak ada penanda yang berbeda signifikan dari baseline pada hari ke-1, tetapi penanda perseptual dan sebagian neuromuskular paling membaik pada hari ke-2; HR rata-rata dan puncak lebih tinggi pada pertandingan tunggal daripada ganda. Penulis menyarankan istirahat pasif atau latihan intensitas terbatas pada hari pertama pascaturnamen.
- Data yang dibutuhkan: HR pertandingan per sesi, lalu HRV/RHR harian pada H+1 dan H+2 terhadap baseline personal.
- Data tersedia di Gayuh? Bagian HR/HRV-nya ya: aktivitas tennis_v2 memiliki avgHeartRate, maxHeartRate, durationSeconds, activityTrainingLoad, dan hari-hari berikutnya memiliki hrv_last_night serta resting_hr. Penanda neuromuskular (lompat, genggaman) dan perseptual tidak tersedia; tunggal vs ganda tidak dibedakan di data aktivitas.
- Kelayakan: BISA SEKARANG — untuk profil beban HR per sesi tenis dan jendela pemulihan H+1/H+2 berbasis HRV/RHR personal. Kesimpulan neuromuskular paper: TIDAK BISA JUJUR.
- Risiko Goodhart/medikal: Sampel 9 atlet putri universitas dalam satu turnamen; jangan menggeneralisasi menjadi aturan pemulihan wajib bagi pemain rekreasional. Tidak adanya perubahan HRV bukan bukti ketiadaan kelelahan.

### P20 — Integration of wearable technologies in monitoring physical performance and psychological stress in tennis players

- Penulis/Tahun/Sumber: Zegang Wang, 2025, Acta Psychologica 260:105706. URL: https://pubmed.ncbi.nlm.nih.gov/41061520/
- Temuan inti: Pada 100 pemain tenis profesional Tiongkok (54 putra, 46 putri, usia rata-rata 21,52 tahun), kelompok intervensi yang memakai wearable (jam pintar, gelang biosensor, GPS, EMG) dengan umpan balik pelatih menunjukkan laju pemulihan pasca-latihan lebih tinggi, keseimbangan otonom/HRV lebih baik, stres yang dirasakan (PSS-10) lebih rendah, dan ketahanan stres lebih tinggi dibanding pembanding (semua p < 0,001 seperti dilaporkan abstrak). Abstrak tidak merinci desain alokasi dan besaran efek, sehingga kekuatan kausalnya harus dibaca hati-hati.
- Data yang dibutuhkan: Pemantauan HR/HRV/recovery yang berkesinambungan plus skala stres subjektif (PSS-10) dan intervensi umpan balik terstruktur.
- Data tersedia di Gayuh? Sisi fisiologisnya ya (HR/HRV/recovery harian dan per sesi tenis). PSS-10 dan struktur intervensi pelatih tidak ada.
- Kelayakan: BUTUH DATA BARU — bila ingin meniru desainnya (membutuhkan input stres subjektif berkala dan protokol umpan balik). Sebagai inspirasi bahwa menampilkan tren HRV/pemulihan tenis itu layak: dapat dipakai sekarang tanpa mengklaim efek paper.
- Risiko Goodhart/medikal: Satu studi, satu negara, atlet profesional muda; nilai p tanpa besaran efek di abstrak tidak cukup untuk janji manfaat. Jangan memasarkan fitur dengan klaim "menurunkan stres".

### P21 — Effects of Physiological Load on Kinematic Variables Related to Tennis Serve Performance

- Penulis/Tahun/Sumber: Zlatan Bilic, Mateja Ocic, Vedran Dukaric, Lidija Petrinovic, Petar Barbaros, 2025, Sports 13(7):197. URL: https://pubmed.ncbi.nlm.nih.gov/40711082/
- Temuan inti: Pada 7 pemain tenis profesional, IMU Xsens dipakai untuk mengukur kinematika servis selama set servis yang diselingi latihan pemicu lelah spesifik tenis. Kelelahan mengubah beberapa variabel kinematik secara signifikan, terutama tinggi lompatan dan kecepatan pergelangan, dan kecepatan serta akurasi servis menurun pada set-set akhir seiring kenaikan detak jantung dan kelelahan.
- Data yang dibutuhkan: IMU pada segmen tubuh untuk kinematika servis (tinggi lompatan, kecepatan pelvis/pergelangan/lengan), kecepatan dan akurasi servis, serta HR selama protokol.
- Data tersedia di Gayuh? Tidak untuk kinematikanya: pipeline hanya memiliki HR rata-rata/maksimum, durasi, dan beban per sesi tenis; tidak ada IMU tubuh, kecepatan servis, atau hitungan pukulan.
- Kelayakan: TIDAK BISA JUJUR — untuk segala klaim tentang teknik atau penurunan kualitas servis. Satu-satunya adaptasi yang jujur: memakai HR akhir sesi dan durasi sebagai konteks beban saat membahas kelelahan tenis secara umum, tanpa menyebut servis.
- Risiko Goodhart/medikal: Sampel 7 pemain profesional dengan protokol laboratorium; mengekstrapolasi ke pemain rekreasional atau menyarankan perubahan teknik servis dari data jam tangan berisiko menimbulkan cedera bahu/siku.

---

## Topik 9 — Deteksi Anomali terhadap Baseline Personal dari Wearable

### P22 — Continuous Monitoring of Heart Rate Variability in Free-Living Conditions Using Wearable Sensors: Exploratory Observational Study

- Penulis/Tahun/Sumber: Pooja Gaur dkk., 2024, JMIR Formative Research 8:e53977. URL: https://pubmed.ncbi.nlm.nih.gov:443/39110968/
- Temuan inti: Pipeline pemantauan prospektif pada 59 peserta selama 8 bulan memakai Garmin Fenix 6: skor risiko kesehatan dihitung dari deviasi metrik detak jantung dan HRV terhadap baseline tiap individu yang disesuaikan dengan aktivitas (activity-matched). Dari 29 skor risiko meninggi yang terdeteksi, 12 (41%) yang memiliki data survei pendamping menunjukkan gejala/sakit; dari 21 laporan flu/COVID-19, 9 memiliki data jam yang memadai dan 6 di antaranya (67%) disertai kenaikan skor risiko. Kepatuhan pemakaian median 70% per hari dan kepatuhan survei hanya 46%.
- Data yang dibutuhkan: HR/HRV resolusi tinggi (interval antar-detak) dan langkah, baseline personal yang disesuaikan aktivitas, plus laporan gejala untuk penilaian.
- Data tersedia di Gayuh? Versi agregat hariannya ya: resting_hr, hrv_last_night, steps harian dengan baseline MAD 28 hari yang sudah berjalan; interval antar-detak mentah tidak tersedia dari API, dan laporan gejala terstruktur tidak dikumpulkan. Penyesuaian aktivitas dapat didekati dengan steps dan activityTrainingLoad harian.
- Kelayakan: BISA SEKARANG — dalam bentuk skor deviasi harian agregat (gabungan deviasi RHR, HRV, respirasi, langkah terhadap baseline MAD personal), diberi label "deviasi dari kebiasaan Anda", bukan "risiko penyakit". Angka sensitivitas paper tidak boleh dikutip sebagai kinerja fitur ini.
- Risiko Goodhart/medikal: Kesesuaian gejala hanya 41% pada skor yang meninggi; alarm yang terlalu sensitif akan menimbulkan kelelahan alarm dan kecemasan. Ambang harus konservatif dan selalu dipasangkan konteks (latihan berat kemarin, tidur buruk, alkohol) sebelum menyimpulkan apa pun.

### P23 — Early detection of infectious diseases using wearable sensor data through personalized baseline deviation modelling

- Penulis/Tahun/Sumber: Fidel Cacheda, Víctor Carneiro, Marco A. Álvarez, Manuel F. López-Vizcaíno, 2026, Digital Health 12 (DOI 10.1177/20552076261477919). URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC13487130/
- Temuan inti: Pada data Fitbit Evidation 2019–2020 (435 peserta), fitur deviasi jangka pendek dari baseline sehat tiap individu pada jendela geser jauh mengungguli fitur wearable mentah untuk deteksi episode infeksi sebelum diagnosis. Konfigurasi terbaik mencapai F1 tingkat episode 0,784 dengan keawalan rata-rata 0,555 (sekitar 5,5 hari sebelum diagnosis); kombinasi fitur langkah dan tidur memberi tukar-guna yang baik (F1 0,75), dan aturan alarm persisten dua hari dipakai untuk menekan positif palsu.
- Data yang dibutuhkan: Deret harian wearable (langkah, tidur, HR) dengan baseline sehat personal per individu dan label tanggal diagnosis untuk evaluasi.
- Data tersedia di Gayuh? Fitur masukannya ya: steps, sleep_seconds, resting_hr, hrv_last_night, respirasi_tidur harian 62 hari dengan mesin baseline MAD yang sejalan dengan gagasan deviasi personal paper ini. Label diagnosis tidak ada, sehingga kinerja deteksi tidak dapat dievaluasi pada data pengguna.
- Kelayakan: BISA SEKARANG — untuk mekanisme penanda deviasinya (deviasi multi-sinyal + syarat persisten dua hari sebelum penanda ditampilkan menonjol). Klaim "deteksi dini infeksi": TIDAK BISA JUJUR tanpa label dan evaluasi.
- Risiko Goodhart/medikal: F1 0,784 adalah kinerja pada dataset riset berlabel, bukan janji untuk satu pengguna; menampilkan skor "probabilitas infeksi" dari model yang tidak pernah dievaluasi pada data pengguna adalah fabrikasi kinerja. Penanda deviasi harus selalu dapat dijelaskan per sinyal penyusunnya.

---

## Tabel Ringkasan Kelayakan

| Nomor | Topik | Paper (penulis utama, tahun) | Kelayakan |
|---|---|---|---|
| P01 | 1 HRV/readiness | Dial dkk., 2025 | BISA SEKARANG (tren intra-individu; validasi ECG: BUTUH DATA BARU) |
| P02 | 1 HRV/readiness | Brozat dkk., 2025 | BISA SEKARANG |
| P03 | 1 HRV/readiness | Düking dkk., 2021 (fondasional) | BISA SEKARANG (saran, bukan resep otomatis) |
| P04 | 2 Tidur | Windred dkk., 2024 | BISA SEKARANG (proksi; SRI persis: TIDAK BISA JUJUR) |
| P05 | 2 Tidur | Banks dkk., 2024 | BISA SEKARANG |
| P06 | 2 Tidur | Soltani dkk., 2026 | BISA SEKARANG (metrik perilaku saja) |
| P07 | 3 Training load | Qin dkk., 2025 | BISA SEKARANG (indikator konteks) |
| P08 | 3 Training load | Wu dkk., 2024 | BUTUH DATA BARU (input RPE) |
| P09 | 3 Training load | Ding dkk., 2026 | BISA SEKARANG (kerangka multi-penanda) |
| P10 | 4 Respirasi/sakit dini | Esmaeilpour dkk., 2024 | BUTUH DATA BARU (label kejadian sakit) |
| P11 | 4 Respirasi/sakit dini | Mishra dkk., 2020 (fondasional) | BISA SEKARANG (penanda deviasi) |
| P12 | 5 Body Battery | Doherty dkk., 2025 | BISA SEKARANG (aturan pelabelan/desain) |
| P13 | 5 Body Battery | Siepe dkk., 2025 | BISA SEKARANG (aturan penafsiran) |
| P14 | 6 Stres/circadian | Shen dkk., 2025 | TIDAK BISA JUJUR (metode persis) |
| P15 | 6 Stres/circadian | Bloomfield dkk., 2024 | BISA SEKARANG (panel sinyal; prediksi stres subjektif: BUTUH DATA BARU) |
| P16 | 7 Biomekanik lari | Figueiredo dkk., 2025 | BISA SEKARANG (tren kadens personal) |
| P17 | 7 Biomekanik lari | Berzosa dkk., 2024 | BISA SEKARANG (aturan intra-perangkat) |
| P18 | 7 Biomekanik lari | Cabrera-Linares dkk., 2025 | BISA SEKARANG (tren personal, catatan bias) |
| P19 | 8 Tenis | Tendero-Ortiz dkk., 2024 | BISA SEKARANG (bagian HR/HRV saja) |
| P20 | 8 Tenis | Wang, 2025 | BUTUH DATA BARU (untuk replikasi desain) |
| P21 | 8 Tenis | Bilic dkk., 2025 | TIDAK BISA JUJUR (kinematika servis) |
| P22 | 9 Anomali personal | Gaur dkk., 2024 | BISA SEKARANG (versi agregat harian) |
| P23 | 9 Anomali personal | Cacheda dkk., 2026 | BISA SEKARANG (mekanisme deviasi; klaim deteksi: TIDAK BISA JUJUR) |

Jumlah terverifikasi: 23 paper. Per topik: Topik 1 = 3, Topik 2 = 3, Topik 3 = 3, Topik 4 = 2, Topik 5 = 2, Topik 6 = 2, Topik 7 = 3, Topik 8 = 3, Topik 9 = 2.

## Daftar Tidak Terverifikasi (Tidak Boleh Dipakai sebagai Dasar Fitur)

Item berikut muncul selama pencarian tetapi tidak berhasil diverifikasi judul, penulis, dan sumbernya di halaman primer (PubMed/PMC/penerbit) dalam sesi riset ini. Sesuai aturan verifikasi dokumen ini, item-item ini berstatus TIDAK TERVERIFIKASI dan tidak boleh dipakai sebagai dasar fitur, angka, atau klaim apa pun sampai diverifikasi ulang secara terpisah.

1. "Training Load, Workload Accumulation, and Injury Risk in Distance Runners: A Time-Series Analysis" — muncul sebagai hasil pencarian dari Indonesian Journal of Kinanthropology (IJOK) dengan DOI 10.26740/ijok.v6n1.p37-46 dan angka ACWR > 1,5 (OR 1,58). TIDAK TERVERIFIKASI: halaman primer jurnal tidak dibuka dan abstrak lengkapnya tidak dibaca dalam sesi ini.
2. "The Search for the Holy Grail in Running Biomechanics: Is There an Ideal Movement Profile for Minimizing Mechanical Overload?" (Leporace dkk., Sports Health, DOI 10.1177/19417381251338267) — hanya terlihat melalui agregator PDF pihak ketiga. TIDAK TERVERIFIKASI: tidak dibuka di situs penerbit atau PubMed dalam sesi ini.
3. Studi internal vendor Ultrahuman tentang lima sinyal biometrik di sekitar hari sakit (halaman sains vendor, 211 pemakai cincin) — bukan publikasi peer-review dan tidak ditemukan padanannya di jurnal. TIDAK TERVERIFIKASI sebagai paper; tidak boleh dikutip sebagai bukti ilmiah.
4. "Personalized Baseline Modeling Using Machine Learning to Detect Anomalies in Longitudinal Wearable Sensor Data" (Altwajre dkk., International Journal of Applied Mathematics, 2025) — hanya terlihat sebagai berkas PDF jurnal tanpa pembukaan halaman artikel resmi. TIDAK TERVERIFIKASI dalam sesi ini.
5. Kajian sekunder berbentuk blog/ringkasan media tentang skor readiness, ACWR, dan sleep regularity (antara lain ringkasan tentang Doherty 2025, Qin 2025, dan Windred 2024) — berguna sebagai petunjuk pencarian, tetapi bukan sumber sitasi. Semua klaim dalam dokumen ini diambil dari sumber primer paper-nya, bukan dari ringkasan tersebut.

## Catatan Penutup

- Tiga ketiadaan data menentukan batas jujur proyek ini: tidak ada Training Readiness dari API, tidak ada VO2max di snapshot, dan tidak ada deret stres/HRV intraday mentah. Setiap fitur masa depan yang membutuhkan ketiganya harus ditolak atau dirancang ulang di sekitar agregat harian yang benar-benar ada.
- Kekuatan data yang sudah ada dan paling didukung literatur: baseline personal 28 hari berbasis MAD (P02, P11, P22, P23), panel sinyal malam gabungan (P10, P15), keteraturan dan riwayat tidur (P04, P05, P06), ACWR sebagai konteks multi-penanda (P07, P09), serta tren intra-perangkat untuk biomekanik lari dan beban tenis (P16–P19).
- Semua angka dalam dokumen ini dihitung atau disalin dari sumber terverifikasi pada 2026-12-02; tidak ada angka yang diestimasi oleh penulis dokumen.
