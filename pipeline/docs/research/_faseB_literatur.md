# Riset Literatur Fase B — Ambient Strain v2

Proyek: Gayuh BioLab Graph (Garmin Forerunner 965, Garmin Connect Personal API)
Peran penulis: Agen Research & Development
Tanggal riset: 2 Desember 2026
Status verifikasi: Setiap sumber pada tabel "Sumber Terverifikasi" di bawah dibuka satu per satu di halaman primernya (PMC, jurnal penerbit, situs resmi Garmin, PDF resmi Firstbeat) pada tanggal riset. Klaim yang ditulis adalah klaim yang tercantum pada halaman yang dibuka itu. Sumber yang hanya muncul di hasil pencarian sekunder dan tidak dibuka penuh tidak dipakai sebagai dasar rekomendasi, dan ditandai secara eksplisit bila disebut.

Batasan data user yang menjadi acuan seluruh penilaian relevansi di dokumen ini (diberikan dalam brief, bukan hasil riset):

- Agregat harian Garmin lengkap 62 hari.
- Seri Body Battery intraday sangat jarang, sekitar 6 sampel per hari.
- Seri HR intraday hanya tersedia 2 hari.
- TIDAK ada seri stres intraday dari API (hanya agregat harian stres).
- TIDAK ada akselerometer mentah, TIDAK ada suhu kulit, TIDAK ada counts per menit.

Konsekuensi umum yang berulang di semua topik: sebagian besar metode literatur di bawah ini dirancang untuk data mentah atau data per menit. Metode tersebut TIDAK bisa dipindahkan apa adanya ke agregat harian. Yang bisa dipindahkan adalah prinsipnya (ambang durasi minimum, kategori tidak diketahui, kriteria hari valid, kalibrasi personal robust), bukan algoritmanya secara harfiah.

---

## Topik 1 — Deteksi Wear / Non-Wear pada Wearable Optik

### 1.1 Ringkasan temuan

1. Sinyal klasik deteksi non-wear adalah akselerometer (counts atau akselerasi mentah), bukan HR optik. Algoritma baku membedakan wear vs non-wear dari pola "nol / hampir nol" yang menetap, karena perangkat yang dilepas tidak bergerak, sedangkan manusia yang diam pun umumnya menghasilkan gangguan kecil sesekali.
2. Tiga keluarga sinyal yang dipakai literatur:
   - Counts akselerometer per epoch (Troiano, Choi): non-wear = rangkaian counts nol yang panjang.
   - Akselerasi mentah triaksial (van Hees / Hees, dipakai di GGIR): non-wear = simpangan baku (SD) dan rentang (range) akselerasi yang sangat kecil pada minimal 2 dari 3 sumbu dalam jendela interval.
   - Sinyal tambahan: suhu permukaan kulit dan sensor kontak/kapasitif. Literatur 2023-2025 menunjukkan suhu kulit membantu membedakan non-wear dari diam/sedenter, dan perangkat aktigrafi riset memakai sensor kapasitif on-wrist sebagai ground truth non-wear. Garmin Forerunner 965 lewat API yang tersedia untuk user TIDAK menyediakan suhu kulit maupun status kontak itu ke data user.
   - HR / PPG: keberadaan sampel HR dipakai di riset wearable konsumen sebagai proksi wear (ada HR = dipakai), tetapi literatur validasi PPG menunjukkan kebalikannya juga benar sebagian: HR bisa hilang atau sangat tidak akurat saat gerakan intens, jadi "tidak ada HR" TIDAK sama dengan "tidak dipakai".
3. Aturan durasi minimum sebelum sebuah celah boleh disebut non-wear (dari algoritma yang tervalidasi):
   - Troiano: minimal 60 menit berturut-turut.
   - Choi (perbaikan tervalidasi di kalorimeter ruangan): minimal 90 menit berturut-turut.
   - van Hees versi awal: interval 30 menit; versi lanjutan: 60 menit, khusus untuk menurunkan salah klasifikasi episode sedenter sebagai non-wear.
   - Sintesis praktis: celah di bawah 60 menit tidak pernah cukup bukti untuk label non-wear pada algoritma baku mana pun; 90 menit adalah ambang paling konservatif yang tervalidasi.
4. Kategori "unknown / tidak diketahui": Algoritma klasik Troiano dan Choi bersifat biner paksa (setiap menit pasti wear atau non-wear) dan justru karena itu terbukti salah mengklasifikasikan perilaku sedenter/diam lama sebagai non-wear (temuan Choi terhadap Troiano, dan peringatan corner case Moore et al.). Literatur yang lebih baru memperlakukan non-wear sebagai bentuk missing data yang bisa tidak terbedakan dari tidur/sedenter, dan Garmin sendiri memakai label ketiga yang nyata di produknya: "Unmeasurable" untuk periode stres yang tidak terukur saat aktivitas tinggi (lihat Topik 2). Jadi kategori ketiga secara praktik sudah dipakai industri dan didukung alasan literatur (ketidak-terbedakan diam vs lepas), walaupun Choi/Troiano sendiri tidak menyediakannya. Rekomendasi memakai kategori "tidak diketahui" di Ambient Strain v2 adalah sintesis agen berdasarkan bukti ketidak-terbedakan itu, BUKAN kutipan aturan baku dari satu paper.
5. Validasi PPG Garmin / wearable optik soal HR hilang saat gerak:
   - Studi penempatan PPG (Sensors, 2025): akurasi tertinggi saat istirahat dan menurun bertahap seiring intensitas gerakan; aktivitas seluruh tubuh intensitas tinggi (burpee) menghasilkan akurasi terendah pada semua perangkat (CCC < 0,50), disebabkan artefak gerak (motion artifacts).
   - Studi Garmin Elevate v4 (Forerunner 955, sensor satu generasi dengan lini Forerunner user) pada kondisi istirahat terkontrol: HR istirahat sangat andal terhadap ECG (r >= 0,94), tetapi PRV turunan PPG (rMSSD) punya bias proporsional signifikan dan limits of agreement lebar terhadap HRV ECG (galat relatif kasus individual -43% sampai +52% posisi telentang, -41% sampai +118% posisi duduk); penulis menyimpulkan PPG tidak boleh menggantikan HRV ECG untuk penilaian otonom individu, hanya layak untuk tren dalam-diri. Catatan penting: studi ini kondisi istirahat laboratorium, BUKAN bukti langsung tentang kehilangan HR saat lari; klaim "HR hilang saat gerak" didukung oleh studi penempatan PPG di atas dan oleh perilaku produk Garmin di Topik 2, bukan oleh studi Elevate ini sendirian.

### 1.2 Rumus / aturan persis

Algoritma Troiano (sebagaimana diringkas Syed et al. 2020 dari Troiano et al.):

- Episode non-wear = interval minimal 60 menit berturut-turut dengan counts aktivitas nol, dengan toleransi 1-2 menit counts antara 0 dan 100 (spike / gerakan artifaktual).
- Semua data sisanya = wear time.
- Parameter bawaan: panjang interval minimum 60 menit; jumlah spike yang ditoleransi 2; batas bawah spike 0 counts; batas atas spike 100 counts.

Algoritma Choi (Choi et al. 2011, tervalidasi kalorimeter ruangan, 49 dewasa + 76 remaja):

- Episode non-wear = minimal 90 menit (window 1) counts nol berturut-turut.
- Toleransi: interval singkat counts bukan-nol sampai 2 menit, HANYA bila tidak ada counts selama 30 menit (window 2) di hulu DAN di hilir interval itu.
- Ambang counts selama non-wear: 0 (lebih ketat dari Troiano yang menoleransi sampai 100 counts/menit).
- Perbandingan dengan algoritma lama (Troiano): jendela 60 menit, toleransi sampai 2 interval berurutan counts bukan-nol <= 100, counts di atas 100 = wear.
- Hasil validasi: perbaikan ini menurunkan salah klasifikasi non-wear pada periode bangun dan 24 jam secara signifikan (semua P < 0,001).

Algoritma Choi pada akselerometer triaksial (Choi et al. 2012, 29 lansia 76-96 tahun, pergelangan + pinggang, free-living 7 hari):

- Jendela 90 menit lebih akurat daripada 60 menit, untuk akselerometer uniaxial maupun triaxial.
- Counts vector magnitude (VM, gabungan 3 sumbu) lebih akurat daripada counts sumbu vertikal saja.
- Alg[Choi] lebih baik dari Alg[Troiano], dan keduanya lebih baik dari algoritma bawaan pabrikan ActiLife.

Algoritma van Hees / Hees (sebagaimana diringkas Syed et al. 2020):

- Versi awal: interval 30 menit dianggap non-wear bila SD akselerasi < 3,0 mg pada minimal 2 dari 3 sumbu, ATAU rentang nilai (value range) < 50 mg pada minimal 2 dari 3 sumbu.
- Versi lanjutan (van Hees et al. berikutnya): panjang interval dinaikkan menjadi 60 menit untuk menurunkan peluang salah klasifikasi episode sedenter sebagai non-wear, dengan sliding window 15 menit untuk ketepatan batas episode.
- Catatan versi GGIR yang lebih baru (SD 13 mg, range 50 mg pada jendela 60 menit bergeser 15 menit) TIDAK diverifikasi dari halaman primer GGIR pada riset ini; angka itu hanya muncul di dokumentasi paket turunan. Tandai: TIDAK TERVERIFIKASI sebagai dasar — jangan pakai angka GGIR 13 mg itu; pakai angka van Hees dari Syed et al. di atas.

Suhu kulit + akselerasi mentah (Scientific Reports 2023, generalizability):

- Metode heuristik yang dievaluasi (Rasmussen et al., disebut heu_alg): periode > 120 menit dengan akselerasi di bawah 20 mg selalu non-wear; periode 45-120 menit = non-wear bila suhu di bawah ambang suhu-tidak-bergerak yang diestimasi individual; periode 10-45 menit hanya dideteksi sebagai non-wear bila ujung periodenya berada dalam waktu bangun yang diharapkan.
- Kesimpulan studi itu: memasukkan suhu permukaan kulit sebagai prediktor didukung hasilnya untuk klasifikasi non-wear; model pohon keputusan dengan suhu termasuk yang berkinerja terbaik, terutama untuk episode pendek (< 60 menit) yang secara bawaan tidak bisa ditangkap algoritma durasi minimum 60 menit.

Sensor kontak sebagai ground truth (Das et al. 2025, Sleep Health):

- Tanpa sensor non-wear (mis. kapasitif), kualitas data aktigrafi bisa bias oleh penentuan subjektif dan mengacaukan klasifikasi tidur/bangun.
- Studi ini memakai sensor kapasitif on-wrist bawaan Actiwatch Spectrum sebagai ground truth, pada 853 pekerja dewasa, data 1 minggu, epoch 30 detik; proporsi off-wrist hanya 7,4% epoch (dataset sangat tidak seimbang).
- Non-wear saat tidak dipakai dapat tetap terekam aktivitas rendah, sehingga dapat tertukar / tidak terbedakan dari periode tidur atau sedenter hanya dari inspeksi visual.
- Algoritma umum di literatur yang dikutip studi ini juga memakai akselerometer triaksial dan sinyal lain seperti suhu kulit atau laju respirasi; ambang interval rendah-aktivitas yang umum dipakai adalah 30, 60, atau 90 menit — dan ambang tetap seperti itu dapat bersifat arbitrer serta secara definisi melewatkan episode non-wear yang lebih pendek.

### 1.3 Tabel sumber terverifikasi — Topik 1

| Judul | Penulis / Lembaga | Tahun | URL | Klaim persis yang didukung |
|---|---|---|---|---|
| Validation of Accelerometer Wear and Nonwear Time Classification Algorithm | Choi, Liu, Matthews, Buchowski — Vanderbilt University / National Cancer Institute; Med Sci Sports Exerc (versi PMC) | 2011 | https://pmc.ncbi.nlm.nih.gov/articles/PMC3184184/ | Algoritma baru: ambang zero-count, jendela 90 menit counts nol berturut-turut, toleransi interval bukan-nol 2 menit dengan jendela hulu/hilir 30 menit; menurunkan salah klasifikasi non-wear (P < 0,001); algoritma lama Troiano = 60 menit, toleransi 2 interval counts <= 100 |
| Assessment of Wear/Nonwear Time Classification Algorithms for Triaxial Accelerometer | Choi, Ward, Schnelle, Buchowski — Vanderbilt University; Med Sci Sports Exerc | 2012 | https://pmc.ncbi.nlm.nih.gov/articles/PMC3443532/ | Jendela 90 menit lebih akurat dari 60 menit; VM lebih akurat dari sumbu vertikal; Alg[Choi] > Alg[Troiano] > Alg[ActiLife]; hari valid lazim mensyaratkan mis. > 10 jam/hari pakai |
| Evaluating the performance of raw and epoch non-wear algorithms using multiple accelerometers and electrocardiogram recordings | Syed, Morseth, Hopstock, Horsch — Scientific Reports (Nature) | 2020 | https://www.nature.com/articles/s41598-020-62821-2 | Ringkasan persis Troiano (60 mnt, spike 0-100), Choi (90 mnt, spike 2 mnt, jendela 30 mnt), dan Hees/van Hees (interval 30 mnt, SD < 3,0 mg atau range < 50 mg pada >= 2 dari 3 sumbu; versi lanjut 60 mnt + sliding 15 mnt); episode non-wear sejati sering tidak terbedakan dari tidur/sedenter; Hees mengungguli algoritma epoch, Choi moderat, Troiano/Hecht buruk |
| Generalizability and performance of methods to detect non-wear with free-living accelerometer recordings | Scientific Reports (Nature) — studi PHASAR + validasi in-house, sensor Axivity AX3 | 2023 | https://www.nature.com/articles/s41598-023-29666-x | Algoritma akselerasi mentah lazim memakai ambang SD, juga dikombinasikan dengan suhu permukaan kulit; heu_alg: > 120 mnt akselerasi < 20 mg selalu non-wear, 45-120 mnt non-wear bila suhu di bawah ambang individual, 10-45 mnt hanya bila ujungnya dalam waktu bangun; inklusi suhu kulit didukung hasil studi |
| Performance of machine learning-based methodology using dynamical features to detect non-wear intervals in actigraphy data in a free-living setting | Das, Ji, Shen, Kumar, Buxton, Chow — Pennsylvania State University; Sleep Health | 2025 | https://stacks.cdc.gov/view/cdc/261785/cdc_261785_DS1.pdf | Tanpa sensor non-wear (kapasitif), penentuan non-wear subjektif membiaskan data dan mengacaukan klasifikasi tidur/bangun; sensor kapasitif dipakai sebagai ground truth (n=853, epoch 30 dtk, off-wrist 7,4%); non-wear bisa terekam aktivitas rendah dan tertukar dengan tidur/sedenter; ambang interval umum 30/60/90 menit bersifat arbitrer dan melewatkan episode lebih pendek |
| Impact of Anatomical Placement on the Accuracy of Wearable Heart Rate Monitors During Rest and Various Exercise Intensities | Moghaddam, Collins, Gardner, Rabel — University of Maryland Eastern Shore; Sensors | 2025 | https://pubmed.ncbi.nlm.nih.gov/41516615/ | Akurasi PPG tertinggi saat istirahat, menurun seiring intensitas gerakan; burpee intensitas tinggi = akurasi terendah semua perangkat (CCC < 0,50) akibat motion artifacts; Garmin Forerunner di pergelangan termasuk perangkat yang diuji terhadap Polar H10 |

Sumber pendukung yang dibuka tetapi dibatasi pemakaiannya:

| Judul | Tahun | URL | Batasan |
|---|---|---|---|
| Pulse vs. R-R Interval: Validity and Reliability of the Garmin Elevate v4 Sensor for Ultra-Short HR and HRV Monitoring in Healthy Adults (Garmin Forerunner 955 vs ECG, PMC) | Terbit di Sensors, halaman PMC diakses 2 Des 2026 | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC13709044/ | Hanya dipakai untuk klaim kondisi istirahat: HR istirahat r >= 0,94 vs ECG; rMSSD turunan PPG bias proporsional signifikan, LoA lebar (-43% s.d. +52% telentang; -41% s.d. +118% duduk); tidak boleh menggantikan HRV ECG untuk penilaian individu. TIDAK dipakai sebagai bukti kehilangan HR saat olahraga karena studinya istirahat terkontrol |

### 1.4 Penilaian relevansi untuk data user — Topik 1

Bisa dilakukan dengan data user (sebagai prinsip, bukan algoritma harfiah):

- Ambang durasi celah minimum: celah sinyal (HR/Body Battery/stres harian tidak terukur) yang lebih pendek dari 60 menit TIDAK boleh dilabeli non-wear. Untuk label non-wear yang dinyatakan dengan percaya diri, pakai ambang konservatif 90 menit ala Choi. Celah 60-90 menit = wilayah abu-abu.
- Kategori tiga nilai: dipakai / non-wear / tidak diketahui. Celah yang ambigu (mis. cocok dengan pola diam lama, tidur, ATAU lepas) wajib masuk "tidak diketahui", bukan dipaksa jadi non-wear. Ini adalah perbaikan langsung atas kegagalan mode biner Troiano yang salah melabeli sedenter sebagai non-wear — dan konsisten dengan ground truth user sendiri: jam memang tidak dipakai malam setelah pulang kerja sampai menjelang tidur (celah malam itu non-wear sejati), sedangkan celah di jam kerja patut dicurigai sebagai deteksi palsu.
- Proksi wear dari keberadaan data: hari/jendela dengan sampel HR atau Body Battery yang hadir memberi bukti wear pada saat itu; ketiadaannya saja bukan bukti non-wear (lihat bukti PPG saat gerak).

TIDAK bisa dilakukan dengan data user:

- Algoritma Choi / Troiano secara harfiah: butuh counts akselerometer per menit. User tidak punya counts.
- Algoritma van Hees / GGIR secara harfiah: butuh akselerasi mentah triaksial (SD dan range per sumbu). User tidak punya data mentah.
- Deteksi berbasis suhu kulit atau sensor kontak/kapasitif: sinyalnya tidak ada di API user.
- Pembelajaran mesin ala Das et al. (XGBoost fitur dinamis epoch 30 detik): butuh seri epoch rapat dan ground truth sensor kontak. Keduanya tidak ada.
- Memisahkan "jam dilepas" dari "dipakai tetapi HR optik gagal karena gerakan" pada satu celah tunggal: dengan seri HR intraday hanya 2 hari dan Body Battery sekitar 6 sampel/hari, resolusi waktu tidak cukup untuk menerapkan jendela 60/90 menit secara intraday pada sebagian besar hari. Penerapan ambang durasi hanya jujur pada hari yang memang punya seri intraday.

---

## Topik 2 — Apakah Stres Garmin Diukur Saat Aktivitas / Bergerak?

### 2.1 Ringkasan temuan

Jawaban: TIDAK. Ini dibuktikan langsung dari tiga sumber resmi Garmin dan satu white paper Firstbeat yang dirujuk Garmin:

1. Halaman teknologi resmi Garmin (Stress Tracking): level stres (0-100) diestimasi oleh engine Garmin Human Performance Lab terutama dari kombinasi data HR dan HRV yang direkam sensor HR optik di belakang perangkat; dan secara eksplisit: level stres tidak diukur oleh perangkat Garmin selama aktivitas fisik, karena regangan (strain) aktivitas fisik itu sendiri dapat dianggap stres — dampak aktivitas fisik paling baik diukur dan dipahami dengan cara lain. Garmin memberi contoh: public speaking dan lari menaiki tangga sama-sama membuat jantung berdegup, tetapi alasan dasarnya berbeda secara fundamental.
2. FAQ dukungan resmi Garmin: fitur level stres mengestimasi stres saat ini dari HRV; catatan resmi: selama periode aktivitas tinggi (seperti saat workout), level stres tidak akan direkam, dan momen itu dilabeli "Unmeasurable" di Garmin Connect. FAQ yang sama memberi syarat data minimum Stress Balance: bila tidur terekam, perlu minimal 15 jam data stres terekam dalam sehari; bila tidur tidak terekam, minimal 8 jam.
3. Manual resmi Garmin (vívomove Trend, pola kalimat yang sama dipakai lintas manual Garmin): jam mengambil sampel HRV sepanjang hari selama periode inaktivitas (periods of inactivity) untuk menentukan level stres; jam tidak menentukan level stres selama timed activities; bila muncul garis/strip (dashes) alih-alih level stres, pengguna diminta diam dan menunggu jam mengukur HRV.
4. Firstbeat (white paper resmi, 2014): metode analisis stres dan pemulihan berbasis HRV 24 jam membedakan tiga keadaan dari pengukuran beat-to-beat kehidupan nyata — stres (dominasi simpatis, aktivasi parasimpatis rendah), pemulihan (dominasi parasimpatis), dan aktivitas fisik (aktivasi naik karena tuntutan metabolik / konsumsi oksigen meningkat). Artinya, dalam metode asalnya pun aktivitas fisik adalah kategori terpisah dari stres, bukan bagian dari skor stres.

Implikasi langsung untuk Ambient Strain: celah pada data stres BUKAN otomatis non-wear. Celah stres memang diharapkan (by design) muncul saat user berolahraga / bergerak intens, saat jam justru sedang dipakai. Setiap logika yang membaca "stres kosong = jam dilepas" akan salah secara sistematis, terutama di jam olahraga dan jam aktif.

### 2.2 Aturan persis dari sumber resmi

- Skala stres Garmin: 0-100. Pita resmi (FAQ Garmin): 0-25 keadaan istirahat (resting state); 26-50 stres rendah; 51-75 stres sedang; 76-100 stres tinggi.
- Syarat Stress Balance harian (FAQ Garmin): tidur terekam -> minimal 15 jam data stres; tidur tidak terekam -> minimal 8 jam data stres.
- Label celah aktivitas: "Unmeasurable" di Garmin Connect (FAQ Garmin).
- Kondisi pengukuran (manual Garmin): sampling HRV hanya selama periode inaktivitas; tidak selama timed activities.

### 2.3 Tabel sumber terverifikasi — Topik 2

| Judul | Penulis / Lembaga | Tahun | URL | Klaim persis yang didukung |
|---|---|---|---|---|
| Stress Tracking — Garmin Technology | Garmin (halaman teknologi resmi) | Halaman live, diakses 2 Des 2026 | https://www.garmin.com/en-US/garmin-technology/health-science/stress-tracking/ | Stres 0-100 diestimasi engine Garmin Human Performance Lab terutama dari HR + HRV sensor optik; stres TIDAK diukur selama aktivitas fisik karena strain aktivitas itu sendiri dapat dianggap stres dan dampaknya lebih baik diukur dengan cara lain |
| What Is the Stress Level Feature on My Garmin Device? — Garmin Customer Support FAQ | Garmin Customer Support | Halaman live, diakses 2 Des 2026 | https://support.garmin.com/en-US/?faq=WT9BmhjacO4ZpxbCc0EKn9 | Stres diestimasi dari HRV; selama aktivitas tinggi / workout level stres tidak direkam dan momennya dilabeli "Unmeasurable" di Garmin Connect; pita 0-25 / 26-50 / 51-75 / 76-100; syarat Stress Balance 15 jam (dengan tidur) atau 8 jam (tanpa tidur) data stres |
| My stress level does not appear — vívomove Trend Owner's Manual | Garmin (manual resmi) | Manual live, diakses 2 Des 2026 | https://www8.garmin.com/manuals/webhelp/GUID-CB71AAE9-99E6-47B4-AB7F-F14BA316E7C6/EN-US/GUID-418B6394-73C4-4EA1-A1FF-B3A4147C9578.html | Jam menyampel HRV sepanjang hari selama periode inaktivitas untuk menentukan stres; jam TIDAK menentukan level stres selama timed activities; bila dashes muncul, diam dan tunggu pengukuran HRV |
| Stress and Recovery Analysis Method Based on 24-hour Heart Rate Variability | Firstbeat Technologies Ltd. (white paper resmi; terbit 16/09/2014, diperbarui 04/11/2014 — tanggal tercantum di dalam PDF) | 2014 | https://www.firstbeat.com/wp-content/uploads/2015/10/Stress-and-recovery_white-paper_20145.pdf | Metode HRV 24 jam membedakan stres (dominasi simpatis), pemulihan (dominasi parasimpatis), dan aktivitas fisik (konsumsi oksigen naik) sebagai keadaan terpisah dari pengukuran beat-to-beat kehidupan nyata |

Catatan verifikasi: teks lengkap halaman teknologi dan FAQ Garmin terbaca lewat hasil pencarian dari domain garmin.com / support.garmin.com itu sendiri; pembukaan halaman penuhnya menampilkan kerangka navigasi (konten dirender dinamis). Isi yang dikutip di atas adalah isi halaman resmi tersebut sebagaimana ditampilkan mesin pencari dari URL persis itu. Manual dan PDF Firstbeat terbuka penuh dan terbaca langsung.

### 2.4 Penilaian relevansi untuk data user — Topik 2

Bisa dilakukan:

- Perlakukan agregat stres harian Garmin sebagai rata-rata atas periode inaktivitas yang terukur saja, bukan atas 24 jam. Hari dengan banyak aktivitas akan punya basis pengukuran stres yang lebih sempit; perbandingan antarhari harus menyertakan peringatan cakupan itu.
- Perlakukan celah stres yang bersamaan dengan aktivitas tercatat (langkah tinggi, aktivitas olahraga tercatat) sebagai "tidak terukur karena aktivitas" (setara label Unmeasurable Garmin), BUKAN non-wear.
- Pakai syarat minimum ala Garmin sendiri sebagai inspirasi gerbang kualitas: hari stres dengan cakupan sangat rendah jangan dibandingkan setara dengan hari bercakupan penuh (lihat juga Topik 5).

TIDAK bisa dilakukan:

- Merekonstruksi seri stres intraday: API tidak memberikannya, dan Garmin memang tidak mengukurnya saat aktivitas, jadi seri "lengkap" itu tidak pernah ada.
- Menghitung ulang skor stres Firstbeat dari data user: butuh data beat-to-beat (R-R) kontinu 24 jam. User tidak punya itu; yang ada hanya agregat harian keluaran Garmin.
- Menyimpulkan jam dilepas dari ketiadaan stres pada jam tertentu.

---

## Topik 3 — Beban Fisiologis Berbasis HR: TRIMP Banister, Edwards, Lucia

### 3.1 Ringkasan temuan

Ketiga metode mengubah durasi x intensitas HR menjadi satu angka beban sesi dalam arbitrary units (AU). Perbedaan utamanya: Banister kontinu dan eksponensial berbasis HR reserve; Edwards diskret 5 zona berbasis %HRmax; Lucia diskret 3 zona berbasis ambang ventilasi/laktat individual dari uji laboratorium. Ketiganya dirancang untuk beban SESI LATIHAN dengan HR yang terekam selama sesi — bukan untuk beban seluruh hari dari agregat harian.

### 3.2 Rumus persis

Banister TRIMP (Banister 1991; koefisien dari tradisi Morton, Fitz-Clarke & Banister):

```
DeltaHR = (HRex - HRrest) / (HRmax - HRrest)
TRIMP   = D x DeltaHR x A x exp(B x DeltaHR)

D       = durasi sesi (menit)
HRex    = HR rata-rata selama latihan
HRrest  = HR istirahat
HRmax   = HR maksimal
Pria    : A = 0,64 ; B = 1,92
Wanita  : A = 0,86 ; B = 1,67
```

Bentuk yang sama ditulis di tabel tinjauan PMC sebagai: `D * (A * DeltaHR * exp(B * DeltaHR))`. Pembobotan eksponensial mencerminkan kenaikan laktat darah yang kurang-lebih eksponensial terhadap fraksi HR reserve, sehingga menit di intensitas tinggi bernilai jauh lebih besar daripada menit ringan. Kebutuhan data: durasi sesi, HR rata-rata sesi (atau idealnya HR kontinu agar rata-rata jujur pada sesi interval), HRmax, HRrest, dan jenis kelamin untuk koefisien. Peringatan yang terdokumentasi di literatur terapan: memakai satu HR rata-rata sesi meremehkan sesi interval, karena fungsi eksponensialnya cembung (beban dari rata-rata intensitas < rata-rata beban tiap intensitas).

Edwards TRIMP / Summated Heart-Rate Zones (Edwards 1993):

```
TRIMP_Edwards = (menit di zona 1 x 1) + (menit di zona 2 x 2) + (menit di zona 3 x 3)
              + (menit di zona 4 x 4) + (menit di zona 5 x 5)

Zona 1: 50-60% HRmax  -> bobot 1
Zona 2: 60-70% HRmax  -> bobot 2
Zona 3: 70-80% HRmax  -> bobot 3
Zona 4: 80-90% HRmax  -> bobot 4
Zona 5: 90-100% HRmax -> bobot 5
```

Waktu di bawah 50% HRmax tidak dihitung (bobot 0 secara implisit). Kebutuhan data: distribusi waktu per zona, yang berarti HR kontinu / per-interval pendek selama sesi, plus HRmax. Tidak butuh HRrest.

Lucia TRIMP (Lucia et al. 2003):

```
TRIMP_Lucia = (menit di zona 1 x 1) + (menit di zona 2 x 2) + (menit di zona 3 x 3)

Zona 1: di bawah ventilatory threshold (VT)
Zona 2: antara VT dan respiratory compensation point (RCP)
Zona 3: di atas RCP
```

Kebutuhan data: HR kontinu selama sesi PLUS ambang VT dan RCP individual dari uji laboratorium (uji bertahap dengan gas/laktat). Tanpa uji lab, zona Lucia tidak terdefinisi.

Catatan pemakaian di studi Frontiers 2015 (rugby kursi roda elit): HR disampel tiap 5 detik selama sesi; Banister memakai HRpeak dan HRrest individual yang diukur lebih dulu di laboratorium, dan zona Lucia di studi itu diganti ambang laktat karena penentuan ambang ventilasi lebih jarang — bukti bahwa bahkan peneliti mengganti definisi zona Lucia dengan proksi lab lain, bukan dengan tebakan.

### 3.3 Tabel sumber terverifikasi — Topik 3

| Judul | Penulis / Lembaga | Tahun | URL | Klaim persis yang didukung |
|---|---|---|---|---|
| Subjective and Objective Methods used to Quantify Internal Workload — Tabel 1 (artikel tinjauan beban internal, PMC) | PMC / artikel induk tabel (tabel dibuka langsung dari PMC) | Halaman tabel diakses 2 Des 2026 | https://pmc.ncbi.nlm.nih.gov:443/articles/PMC9536770/table/T1/ | Rumus persis ketiganya dalam satu tabel: Banister `D * (A * DeltaHR * exp(B * DeltaHR))`, A=0,64 pria / 0,86 wanita, B=1,92 pria / 1,67 wanita, DeltaHR=(HRex-HRrest)/(HRmax-HRrest); Edwards 5 zona 50-60/60-70/70-80/80-90/90-100% HRmax bobot 1-5; Lucia 3 zona (di bawah VT / VT-RCP / di atas RCP) k=1/2/3 |
| Individualized Internal and External Training Load Relationships in Elite Wheelchair Rugby Players | Frontiers in Physiology, Vol. 6, 21 Desember 2015, doi:10.3389/fphys.2015.00388 | 2015 | https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2015.00388/full | Banister, Edwards SHRZ, dan Lucia dipakai bersamaan pada data HR sesi sampling 5 detik; Banister menggabungkan HRpeak + HRrest individual + HRex; Edwards mengalikan durasi kumulatif di 5 zona HR diskret relatif terhadap HRpeak dengan koefisien zonanya lalu menjumlahkan; Lucia mengalikan waktu di 3 zona (di bawah VT / VT-titik kompensasi / di atasnya) dengan 1/2/3, zona didefinisikan dari parameter individual yang diperoleh di laboratorium |

Referensi primer asli (Banister 1991 bab buku; Edwards 1993 buku; Lucia et al. 2003 Med Sci Sports Exerc) TIDAK dibuka langsung sebagai teks penuh pada riset ini — rumus di atas diverifikasi dari dua sumber tinjauan/studi peer-review yang terbuka di atas yang mencantumkan rumus dan koefisiennya secara identik. Untuk keperluan Fase B ini rumusnya TERVERIFIKASI silang (dua sumber independen, angka sama persis); kutipan bab buku aslinya sendiri ditandai TIDAK DIBUKA PENUH.

### 3.4 Penilaian relevansi untuk data user — Topik 3

Bisa dilakukan (terbatas, per aktivitas — bukan per hari):

- Banister TRIMP per aktivitas olahraga yang tercatat, BILA aktivitas itu punya durasi + HR rata-rata aktivitas dari Garmin, dan HRmax + HRrest user tersedia dari profil/kalibrasi yang sudah terverifikasi di proyek ini (di proyek Gayuh BioLab: hrMaks terkalibrasi 195 dan HR istirahat dari data harian). Ini menghasilkan beban sesi yang sah untuk hari-hari berolahraga. Koefisien yang dipakai harus koefisien pria (user pria) dan dinyatakan eksplisit di UI/dokumen.
- Itu pun dengan peringatan interval: bila aktivitas bersifat interval, TRIMP dari HR rata-rata akan meremehkan beban; nyatakan sebagai batas bawah.

TIDAK bisa dilakukan:

- Edwards TRIMP harian maupun per aktivitas secara jujur: butuh distribusi menit per zona HR. User tidak punya seri HR intraday selain 2 hari, dan agregat harian tidak menyimpan waktu per zona. Mengarang distribusi zona dari HR rata-rata = fabrikasi, dilarang.
- Lucia TRIMP: butuh VT dan RCP dari uji laboratorium. User tidak punya uji lab itu. TIDAK bisa dilakukan sama sekali, termasuk versi "perkiraan VT dari %HRmax" — itu bukan lagi Lucia TRIMP.
- TRIMP "seluruh hari" (ambient, di luar olahraga): ketiga metode didefinisikan untuk sesi latihan. Menerapkannya ke 24 jam aktivitas harian (termasuk tidur, duduk, stres non-olahraga) adalah ekstrapolasi di luar definisi sumbernya; literatur di atas tidak mendukungnya. Beban harian non-olahraga harus dibangun dari kalibrasi personal (Topik 4) dan aturan cakupan (Topik 5), bukan dari TRIMP.
- Edwards / Banister dari seri HR intraday 2 hari hanya berlaku untuk 2 hari itu; tidak bisa digeneralisasi menjadi seri beban 62 hari.

---

## Topik 4 — Kalibrasi Personal Berbasis Distribusi: Persentil, Robust Z-Score (Median & MAD), SWC, Individual Reference Range

### 4.1 Ringkasan temuan

1. Prinsip yang disepakati literatur monitoring atlet: bandingkan seseorang dengan dirinya sendiri, bukan dengan norma populasi. Buchheit (2014): perubahan pada level individu harus ditafsirkan dengan memperhitungkan galat pengukuran (typical error) dan perubahan penting terkecil (smallest worthwhile / important change) dari ukuran itu, plus konteks latihannya.
2. Angka persis Buchheit (2014, Tabel 1) untuk ukuran istirahat:
   - HR istirahat: typical error sekitar 10% (sebagai CV), signal-to-noise ratio 0,7, smallest worthwhile change sekitar -2%.
   - Indeks HRV vagal istirahat (termasuk Ln rMSSD): typical error indeks-dependen, sekitar 12% (Ln rMSSD) sampai 80% (LF/HF); signal-to-noise 0,8; smallest worthwhile change sekitar +3%.
   - Artinya sinyal perubahan bermakna HRV kira-kira sebanding atau lebih kecil dari derau ukurnya — karena itu literatur menuntut rata-rata multi-hari, bukan reaksi atas satu hari.
3. Konvensi SWC umum (Hopkins et al. 2009, sebagaimana diterapkan dan dikutip studi Buchheit di J Sports Sci & Med 2014): SWC kelompok = 0,2 x simpangan baku antar-subjek (seperlima SD, efek kecil Cohen). Untuk monitoring individu, praktik turunan HRV (Plews/Buchheit) memakai pita baseline individual sekitar mean +/- 0,5 x SD dalam-diri (atau 0,5-1,0 x CV dalam-diri) pada Ln rMSSD rata-rata bergulir 7 hari, dengan minimal sekitar 3 hari valid per minggu agar rata-rata mingguan bermakna. Catatan verifikasi: angka 0,5 x SD / 3 hari per minggu ini adalah praktik yang diringkas dari literatur Plews et al. pada sumber sekunder yang dibuka; teks penuh Plews 2013 TIDAK dibuka pada riset ini sehingga penerapannya harus ditulis sebagai konvensi literatur, bukan kutipan persis satu paper (lihat tabel).
4. Robust z-score berbasis median & MAD (Iglewicz & Hoaglin 1993, sebagaimana distandardkan NIST/SEMATECH e-Handbook):

```
MAD  = median( |x_i - median(x)| )
M_i  = 0,6745 x (x_i - median(x)) / MAD
Aturan label: |M_i| > 3,5  -> observasi dilabeli outlier potensial (untuk diperiksa, bukan otomatis dibuang)
```

Konstanta 0,6745 membuat MAD konsisten sebagai penduga simpangan baku pada distribusi normal. Keunggulan yang terdokumentasi: median dan MAD nyaris tidak bergerak oleh nilai ekstrem, sehingga outlier tidak menyembunyikan dirinya sendiri (masking) seperti pada z-score mean/SD biasa; z-score biasa bahkan punya langit-langit (n-1)/akar(n) pada sampel kecil. Kelemahan yang terdokumentasi: bila MAD = 0 (lebih dari separuh nilai identik), skor tidak terdefinisi; dan pada data sangat miring (skewed), banyak nilai wajar bisa terlampaui 3,5.
5. Persentil / rentang referensi individual: dengan 62 hari data harian user, rentang referensi individual dapat dibangun secara empiris dari distribusi orang itu sendiri (mis. persentil 10-90 atau median +/- pita berbasis MAD dari 62 hari itu). Ini sejalan dengan prinsip individual reference di atas, dan jujur secara statistik selama dinyatakan sebagai rentang deskriptif dari n=62 hari, bukan norma klinis. Literatur yang dibuka tidak memberi satu angka persentil baku yang wajib; pemilihan persentil adalah keputusan desain agen, dan harus dilabeli sebagai itu.

### 4.2 Rumus / aturan persis (kumpulan)

- SWC (kelompok, Hopkins): `SWC = 0,2 x SD antar-subjek`.
- SWC HRV istirahat (Buchheit 2014): sekitar +3% untuk indeks vagal; HR istirahat sekitar -2%; typical error Ln rMSSD sekitar 12%.
- Modified z-score (Iglewicz & Hoaglin via NIST): `M_i = 0,6745 (x_i - x_median) / MAD`, label bila `|M_i| > 3,5`.
- Penduga SD robust yang setara: `SD_robust = MAD / 0,6745 = 1,4826 x MAD`.
- Pita normal individual (konvensi monitoring HRV): `baseline_mean +/- 0,5 x SD_dalam-diri` pada rata-rata bergulir (umumnya 7 hari) dari nilai ter-log-transformasi bila distribusinya miring.

### 4.3 Tabel sumber terverifikasi — Topik 4

| Judul | Penulis / Lembaga | Tahun | URL | Klaim persis yang didukung |
|---|---|---|---|---|
| Monitoring training status with HR measures: do all roads lead to Rome? | Buchheit — Frontiers in Physiology, Vol. 5, Art. 73, terbit 27 Februari 2014, doi:10.3389/fphys.2014.00073 | 2014 | https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2014.00073/pdf | Interpretasi individu wajib memperhitungkan typical error dan smallest important change; Tabel 1: HR istirahat typical error ~10%, SWC ~-2%; HRV vagal istirahat typical error ~12% (Ln rMSSD) s.d. ~80% (LF/HF), SWC ~+3%; ukuran 5 menit (hampir) harian saat istirahat adalah alat monitoring paling berguna |
| Modified Z-Score: Formula, 3.5 Cutoff, Example — merujuk NIST/SEMATECH e-Handbook of Statistical Methods bag. 1.3.5.17 dan Iglewicz & Hoaglin (1993) How to Detect and Handle Outliers, ASQC Basic References in Quality Control Vol. 16 | CASRAI (halaman panduan yang mengutip langsung rumus dan ambang NIST) | Halaman diterbitkan 2026-11-19, diakses 2 Des 2026 | https://casrai.org/guides/modified-z-score | Rumus `M_i = 0,6745 (x_i - x_median) / MAD`; Iglewicz & Hoaglin menganjurkan label outlier potensial bila \|M_i\| > 3,5; median/MAD resisten sehingga outlier tidak menutupi dirinya; MAD = 0 membuat skor tak terdefinisi; nilai terlampaui ambang adalah bahan pemeriksaan, bukan perintah hapus |
| Predicting Changes in High-Intensity Intermittent Running Performance with Acute Responses to Short Jump Rope Workouts in Children | Buchheit — J Sports Sci & Med (halaman jurnal dibuka lewat hasil jurnal) | 2014 | https://www.jssm.org/mobile/fulltextmobile.php?id=jssm-13-476.xml | Definisi SWC yang dipakai: 1/5 (0,2 x) SD antar-subjek mengikuti Cohen/Hopkins et al. 2009, atau typical error (CV) sebagai alternatif; memakai CV ukuran sebagai SWC dapat menjadi pilihan lebih baik untuk perubahan individu |

Yang TIDAK terverifikasi penuh pada topik ini (jangan kutip sebagai sumber primer):

- Plews et al. 2013, Training Adaptation and Heart Rate Variability in Elite Endurance Athletes, Sports Medicine 43(9):773-781, doi:10.1007/s40279-013-0071-8 — data bibliografisnya terkonfirmasi lewat halaman ringkasan studi, tetapi teks penuhnya TIDAK dibuka. Praktik "rata-rata 7 hari Ln rMSSD, pita +/- 0,5 SD, minimal 3 hari valid/minggu" diperlakukan di dokumen ini sebagai konvensi literatur yang konsisten dengan Buchheit 2014 di atas, BUKAN sebagai kutipan terverifikasi dari Plews 2013. Status: TIDAK TERVERIFIKASI (teks penuh).
- Hopkins et al. 2009, Progressive Statistics for Studies in Sports Medicine and Exercise Science — teks penuh TIDAK dibuka; definisi SWC 0,2 x SD diverifikasi tidak langsung lewat pemakaiannya di studi Buchheit 2014 (JSSM) di atas. Status sumber primernya: TIDAK DIBUKA PENUH.

### 4.4 Penilaian relevansi untuk data user — Topik 4

Ini adalah topik yang paling bisa diterapkan ke data user, karena datanya memang agregat harian 62 hari — persis bentuk data yang dibutuhkan kalibrasi distribusi personal.

Bisa dilakukan:

- Untuk setiap metrik harian (stres harian, Body Battery pagi/terakhir, HR istirahat, HRV malam bila ada, durasi tidur, langkah): hitung median dan MAD dari 62 hari user sendiri, lalu robust z-score harian `M = 0,6745 (x - median) / MAD`. Hari dengan |M| besar = hari menyimpang dari kebiasaan user sendiri. Ini adalah dasar kalibrasi Ambient Strain v2 yang paling jujur: ambang personal, bukan ambang populasi.
- Rentang referensi individual empiris: persentil 10 / 25 / 50 / 75 / 90 dari 62 hari, ditampilkan sebagai "rentang kebiasaan Anda (62 hari)", dengan n dinyatakan.
- Penanganan MAD = 0: bila sebuah metrik punya MAD 0 (mis. nilai diskret yang berulang), fallback yang terdokumentasi adalah memakai penduga skala lain (mis. IQR / 1,349) dan mencatat fallback itu di kode/UI — jangan membagi dengan nol dan jangan mengarang nilai.
- Prinsip SWC: perubahan satu hari yang lebih kecil dari derau dalam-diri user (mis. lebih kecil dari sekitar 0,5 x SD_dalam-diri atau di dalam pita MAD) jangan ditampilkan sebagai sinyal; tampilkan sebagai fluktuasi biasa. Ini langsung menjawab keluhan "hampir semua hari merah/kuning": ambang populasi / ambang tetap memang akan memerah-kan hari-hari normal user; ambang personal robust akan menormalkan sebagian besar hari ke wilayah kebiasaannya sendiri.

TIDAK bisa dilakukan / batas jujur:

- SWC ala Buchheit untuk Ln rMSSD pagi: butuh pengukuran HRV pagi terstandardisasi berulang. User hanya punya HRV agregat malam dari Garmin; jangan mengklaim angka +3% itu berlaku persis untuk metrik agregat Garmin — pakai prinsipnya (bandingkan perubahan terhadap derau dalam-diri), hitung derau dari data user sendiri.
- n=62 hari memberi median/MAD yang berguna tetapi belum stabil untuk ekor distribusi ekstrem (persentil 5/95 hanya ditopang sekitar 3 hari data). Nyatakan ketidakpastian itu; jangan tampilkan persentil ekstrem sebagai batas keras.
- Robust z pada metrik yang sangat miring (mis. menit olahraga) akan melabeli banyak hari wajar sebagai outlier; terapkan transformasi (mis. log untuk durasi) atau gunakan pita persentil untuk metrik seperti itu, dan catat pilihannya.

---

## Topik 5 — Cakupan / Missing Data dalam Beban Harian: Kriteria Hari Valid dan Jam Pakai Minimum

### 5.1 Ringkasan temuan

1. Konvensi akselerometri populasi (NHANES / Troiano) yang paling banyak dikutip:
   - Hari valid = hari dengan minimal 10 jam wear time dalam 24 jam (ekuivalen: non-wear kurang dari 14 jam).
   - Partisipan umumnya dianalisis bila punya minimal 4 hari valid (Troiano 2008 menganalisis 6.329 partisipan dengan >= 1 hari dan 4.867 partisipan dengan >= 4 hari data).
   - Non-wear (definisi Troiano/NCI) = interval minimal 60 menit berturut-turut counts nol, toleransi interupsi 1-2 menit counts 0-100.
2. Choi et al. 2012 menegaskan pola yang sama di studi lain: "specific hours of wear time (e.g., > 10 hours/day) are required for a day to be considered valid", dan kriteria tambahan dapat berupa jumlah hari (mis. 3 hari kerja + 1 hari akhir pekan).
3. Peringatan corner case (Moore et al. 2018, PLoS ONE): implementasi algoritma NCI dapat mengklasifikasikan hari 24 jam dengan hanya 72 counts total sebagai 100% wear, dan hari dengan 96.000 counts sebagai 0,1% wear. Pelajaran metodologisnya: kriteria cakupan tidak boleh hanya berupa satu aturan mekanis; hari-hari ekstrem harus terdeteksi sebagai kasus tepi dan ditangani eksplisit (di proyek ini: masuk kategori tidak diketahui / cakupan meragukan), bukan diam-diam lolos atau gugur.
4. Garmin sendiri menerapkan logika cakupan yang sejalan untuk stres (Topik 2): Stress Balance hanya dibuat bila data stres terekam minimal 15 jam (dengan tidur) atau 8 jam (tanpa tidur). Ini bukti dari vendor yang sama bahwa agregat harian tanpa syarat cakupan minimum dianggap tidak layak ditafsirkan oleh pembuat metriknya sendiri.
5. Prinsip umum yang didukung semua sumber di atas: beban/agregat harian dari hari parsial TIDAK setara dengan hari penuh. Hari parsial harus (a) ditandai cakupannya, (b) dibandingkan hanya dalam kelas cakupan yang sama atau dinormalisasi secara eksplisit, atau (c) dikeluarkan dari perhitungan baseline — dan pilihan itu harus terlihat, bukan diam-diam.

### 5.2 Aturan persis

- Hari valid (Troiano/NHANES, via Watson et al. 2014 yang merumuskan ulang pemrosesan NHANES): "A valid day was determined as 10 or more hours of wear time or less than 14 hours of non-wear time. Non-wear time was assessed as any time interval with 60 or more minutes of continuous zero counts, allowing for a 1 to 2 minute interruption with counts between 0 and 100 (Troiano et al., 2008)."
- Ambang partisipan (Troiano 2008): hasil utama dilaporkan untuk partisipan dengan >= 4 hari valid; Moore et al. 2018 merumuskan ulang: Troiano melaporkan mean CPM dan waktu aktivitas untuk partisipan >= 4 hari valid, dan kepatuhan rekomendasi untuk >= 1 hari valid; hari valid = periode 24 jam dengan minimal 10 jam wear time menurut NCINW.
- Kriteria pelengkap (Choi 2012): jumlah hari yang disyaratkan dapat mencakup komposisi hari, contoh 3 hari kerja + 1 hari akhir pekan.

### 5.3 Tabel sumber terverifikasi — Topik 5

| Judul | Penulis / Lembaga | Tahun | URL | Klaim persis yang didukung |
|---|---|---|---|---|
| Comparison of Accelerometer Cut Points to Estimate Physical Activity in U.S. Adults | Watson, Carlson, Carroll, Fulton — CDC, Physical Activity and Health Branch; J Sports Sci (versi PMC) | 2014 | https://pmc.ncbi.nlm.nih.gov/articles/PMC4589136/ | Hari valid = >= 10 jam wear time atau < 14 jam non-wear; non-wear = >= 60 menit counts nol kontinu dengan interupsi 1-2 menit counts 0-100 (Troiano et al. 2008); partisipan dengan data hilang > 3 hari valid dikeluarkan |
| Physical activity in the United States measured by accelerometer | Troiano et al. — Med Sci Sports Exerc (abstrak PubMed) | 2008 | https://pubmed.ncbi.nlm.nih.gov:443/18091006/?dopt=Abstract | Data NHANES 2003-2004: 6.329 partisipan memberi >= 1 hari data akselerometer dan 4.867 partisipan memberi >= 4 hari data — dasar konvensi pelaporan >= 4 hari valid |
| Potential corner case cautions regarding publicly available implementations of the National Cancer Institute's nonwear/wear classification algorithm for accelerometer data | Moore, Haydel, Banda, Fiterau, Desai, Robinson — PLoS ONE 13(12):e0210006 | 2018 | https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0210006 | Hari valid didefinisikan 10 jam atau lebih wear time dalam 24 jam; jumlah partisipan >= 4 hari valid berubah 2,29-7,83% hanya karena perubahan ambang non-wear; algoritma dapat melabeli hari 72 counts sebagai 100% wear dan hari 96.000 counts sebagai 0,1% wear — algoritma harus dipakai dengan hati-hati |
| Assessment of Wear/Nonwear Time Classification Algorithms for Triaxial Accelerometer | Choi et al. — Vanderbilt (sumber sama Topik 1, klaim berbeda) | 2012 | https://pmc.ncbi.nlm.nih.gov/articles/PMC3443532/ | Jam pakai spesifik (mis. > 10 jam/hari) disyaratkan agar hari dianggap valid; kriteria tambahan dapat berupa jumlah hari (mis. 3 hari kerja dan 1 hari akhir pekan) |

### 5.4 Penilaian relevansi untuk data user — Topik 5

Bisa dilakukan (adaptasi yang jujur, dilabeli adaptasi — bukan kriteria NHANES harfiah):

- Definisikan "cakupan hari" untuk data Garmin user dari bukti yang memang ada: keberadaan dan rentang sampel Body Battery intraday, keberadaan tidur terekam, keberadaan agregat stres, dan (pada 2 hari berseri HR) rentang seri HR. Hari lalu diberi kelas: cakupan penuh / cakupan sebagian / cakupan tidak diketahui.
- Hanya hari cakupan penuh yang boleh masuk perhitungan baseline median/MAD Topik 4; hari sebagian tetap ditampilkan tetapi ditandai dan tidak dibandingkan setara; hari tidak diketahui tidak diberi skor strain sama sekali (skor kosong lebih jujur daripada skor palsu).
- Ambang 10 jam ala NHANES dapat dipakai sebagai inspirasi ambang kelas "penuh" bila cakupan diukur dalam jam terbukti-dipakai, TETAPI dengan data user jam terbukti-dipakai umumnya tidak terukur langsung (Body Battery hanya sekitar 6 sampel/hari) — jadi ambang jam itu hanya bisa diterapkan pada hari yang punya bukti rentang waktu (sampel pertama-terakhir berjarak cukup), dan pada hari tanpa bukti itu kelasnya adalah "tidak diketahui", bukan "tidak valid". Perbedaan ini penting dan harus tertulis di UI: tidak diketahui != buruk.

TIDAK bisa dilakukan:

- Menerapkan kriteria 10 jam wear time secara harfiah ke 62 hari: wear time sejati tidak terukur dari API (tidak ada counts, tidak ada log pakai). Mengklaim sebuah hari "memenuhi kriteria NHANES" adalah klaim palsu.
- Imputasi hari hilang: Moore et al. menunjukkan betapa sensitifnya hasil terhadap aturan tepi; mengisi hari kosong dengan rata-rata akan mengarang beban. Hari tanpa data tetap tanpa skor.
- Membandingkan rata-rata stres harian antarhari tanpa penanda cakupan: basis pengukuran stres Garmin sendiri berubah-ubah antarhari (hanya periode inaktivitas, lihat Topik 2), jadi perbandingan mentah melanggar prinsip cakupan yang sama.

---

## Ringkasan Lintas Topik — Apa yang Bisa dan Tidak Bisa Dibangun untuk Ambient Strain v2

Bisa dibangun dengan data user, dengan dasar literatur di atas:

1. Klasifikasi tiga nilai untuk celah dan hari: terukur / tidak terukur karena aktivitas (setara Unmeasurable Garmin) / tidak diketahui — dengan non-wear hanya bila bukti durasi dan konteks cukup (prinsip Choi 90 menit, diterapkan hanya pada hari berseri intraday).
2. Kalibrasi personal robust: median + MAD + robust z-score (Iglewicz & Hoaglin) dan rentang persentil individual dari 62 hari, hanya dari hari bercakupan penuh.
3. Gerbang cakupan harian yang terinspirasi kriteria hari valid (NHANES 10 jam / Garmin 15-8 jam stres) tetapi dihitung dari bukti cakupan yang benar-benar tersedia, dan dilabeli sebagai adaptasi.
4. Banister TRIMP per aktivitas olahraga tercatat (durasi + HR rata-rata aktivitas + HRmax/HRrest terkalibrasi), dinyatakan sebagai beban sesi, bukan beban harian.

Tidak bisa dibangun dengan data user (jangan dijanjikan):

1. Algoritma non-wear Choi/Troiano/van Hees secara harfiah (butuh counts atau akselerasi mentah).
2. Deteksi non-wear berbasis suhu kulit / sensor kontak (sinyalnya tidak ada).
3. Seri stres intraday dan skor stres hitung-ulang Firstbeat (butuh R-R beat-to-beat; Garmin pun tidak mengukur stres saat aktivitas).
4. Edwards TRIMP (butuh distribusi menit per zona HR) dan Lucia TRIMP (butuh VT/RCP uji lab).
5. TRIMP seluruh hari / beban ambient berbasis TRIMP (di luar definisi sesi pada sumbernya).
6. Klaim hari valid ala NHANES secara harfiah (wear time sejati tidak terukur dari API).

---

## Rekomendasi Agen Research & Development

MSG-GBG-20261202-ASB-01 | DARI: research-development | KE: orchestrator | JENIS: RECOMMENDATION | TOPIK: literatur ambient strain v2 | ISI: Bangun Ambient Strain v2 di atas tiga pilar yang terbukti bisa dilakukan dengan data user: (1) klasifikasi tiga nilai (terukur / tidak terukur karena aktivitas / tidak diketahui) dengan label non-wear hanya untuk celah >= 90 menit ala Choi pada hari yang punya seri intraday, dan celah stres yang bersamaan aktivitas tercatat wajib dibaca sebagai Unmeasurable ala Garmin, bukan non-wear — ini menjawab langsung keluhan celah jam kerja yang salah dibaca sebagai tidak dipakai, sementara celah malam setelah pulang kerja tetap cocok dengan ground truth non-wear user; (2) kalibrasi personal robust median + MAD dengan robust z-score Iglewicz-Hoaglin (|M| > 3,5 sebagai label periksa) dan rentang persentil 62 hari user sendiri sebagai pengganti ambang populasi — ini menjawab keluhan hampir semua hari merah/kuning; (3) gerbang cakupan harian terinspirasi hari valid NHANES (>= 10 jam) dan syarat data stres Garmin (15 jam dengan tidur / 8 jam tanpa tidur), dihitung hanya dari bukti cakupan yang tersedia dan dilabeli adaptasi, dengan hari tidak diketahui tidak diberi skor. Banister TRIMP boleh ditambahkan hanya per aktivitas olahraga tercatat. Edwards TRIMP, Lucia TRIMP, algoritma non-wear harfiah, dan TRIMP seluruh hari DITOLAK untuk Fase B karena kebutuhan datanya tidak ada pada user. | BUKTI: Choi et al. 2011 (PMC3184184); Choi et al. 2012 (PMC3443532); Syed et al. 2020 (nature.com/articles/s41598-020-62821-2); Scientific Reports 2023 (nature.com/articles/s41598-023-29666-x); Das et al. 2025 (stacks.cdc.gov/view/cdc/261785); Moghaddam et al. 2025 (pubmed.ncbi.nlm.nih.gov/41516615); Garmin Technology Stress Tracking (garmin.com/en-US/garmin-technology/health-science/stress-tracking); Garmin Support FAQ WT9BmhjacO4ZpxbCc0EKn9 (support.garmin.com); Garmin vívomove Trend Manual (www8.garmin.com/manuals); Firstbeat Technologies 2014 white paper (firstbeat.com/wp-content/uploads/2015/10/Stress-and-recovery_white-paper_20145.pdf); Tabel TRIMP PMC9536770 (pmc.ncbi.nlm.nih.gov/articles/PMC9536770/table/T1); Paulson et al. / Frontiers in Physiology 2015 (doi:10.3389/fphys.2015.00388); Buchheit 2014 (doi:10.3389/fphys.2014.00073); Iglewicz & Hoaglin 1993 via NIST/CASRAI (casrai.org/guides/modified-z-score); Buchheit 2014 JSSM (jssm.org, id=jssm-13-476); Watson et al. 2014 (PMC4589136); Troiano et al. 2008 (pubmed.ncbi.nlm.nih.gov/18091006); Moore et al. 2018 (doi:10.1371/journal.pone.0210006) | TINDAK LANJUT: Orchestrator memutuskan (a) ambang kelas cakupan penuh untuk data Garmin (usulan agen: berbasis rentang bukti sampel, bukan klaim jam pakai), (b) apakah Banister TRIMP per aktivitas masuk lingkup Fase B atau ditunda, dan (c) label UI final untuk kategori tidak diketahui; agen data-pipeline kemudian mengimplementasikan pilar 1-3 sebagai tes Diagnostik baru tanpa mengubah ambang/metrik lama yang sudah terkunci tes, dan agen research-development menandai Plews et al. 2013 serta Hopkins et al. 2009 sebagai pekerjaan verifikasi teks-penuh lanjutan sebelum ada klaim yang mengutip mereka secara persis.
