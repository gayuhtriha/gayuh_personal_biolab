# Riset Kausalitas Faktor Luar & Insight Hidup Sehari-hari — Gayuh BioLab Graph

Tanggal: 2026-12-02. Penyusun: koordinator riset untuk agen Research & Development (salinan Graph). Mandat user 2026-12-02 08:31 WIB: ruang lingkup riset R&D diperluas — (Bagian 1) riset kaitan/kausalitas antara data kesehatan user dan faktor luar yang relevan, sampai berpotensi diterapkan sebagai fitur; (Bagian 2) riset penerjemahan keadaan tubuh terhitung menjadi insight hidup sehari-hari di luar data kesehatan.

Dokumen ini RISET dan RANCANGAN saja. Tidak ada kode, kontrak, skema, atau piagam yang diubah oleh dokumen ini. Usul teks perubahan piagam ada di Bagian 3 dan menunggu keputusan Human Gate lewat jalur biasa.

Rujukan silang yang dipakai: perpustakaan proyek `PAPER_RESEARCH_2026.md` (P01–P23, tidak diulang di sini kecuali sebagai penunjuk), `FEATURE_ROADMAP.md` (F01–F18), `LAPORAN_WAWASAN_PERTAMA.md` (pola data user sendiri, kode W untuk yang ditahan), dan snapshot salinan per 2026-12-01 (62 hari, 1 Okt–1 Des 2026; 31 aktivitas di basis data).

---

## Ringkasan untuk Pembaca

**Bagian 1 — faktor luar.** Dari 11 faktor yang dinilai, satu faktor menonjol jauh di atas yang lain untuk user ini: **cuaca** (suhu malam, kelembapan, hujan). Bukti ilmiahnya termasuk yang terkuat di bidang ini (data planet: lebih dari 7 juta malam dari 47.628 orang), datanya **gratis dan otomatis** untuk 62 hari yang sudah lewat maupun hari-hari berikutnya (API arsip cuaca tanpa kunci), dan relevansinya langsung: user tinggal di Banyumas yang tropis dan tidurnya kronis pendek — malam yang lebih panas adalah salah satu dari sedikit penjelasan luar yang benar-benar bisa diuji di datanya sendiri. Di bawahnya: **alkohol** dan **kafein** — bukti pengaruhnya paling keras dan paling terukur dosisnya, tetapi keduanya butuh satu isian manual ringan dari user (tombol satu ketuk di Jurnal), yang wilayah keputusannya sudah ada sebagai F11. **Kualitas udara (PM2.5)** datanya gratis tetapi buktinya lebih lemah dan variasinya di Banyumas kecil, jadi nilainya sebagai konteks pantau, bukan fitur utama. **Kebisingan malam ditolak** bukan karena buktinya lemah (buktinya kuat), melainkan karena tidak ada cara jujur mendapatkan datanya untuk kamar user.

**Bagian 2 — insight hidup.** Ranah dengan bukti paling kuat bahwa keadaan tidur/pemulihan mengubah hidup sehari-hari adalah: **keselamatan berkendara** (risiko kecelakaan naik berjenjang dan besar setelah tidur sangat pendek), **perhatian/fokus** (ranah kognitif yang paling terpukul menurut meta-analisis), **pengambilan keputusan berisiko** (memburuk, dan kopi/stimulan tidak memulihkannya), lalu **interaksi sosial** dan **risiko cedera olahraga**. Dari situ dirancang satu payung fitur — kartu pagi "Hari ini sebaiknya bagaimana" — berisi kalimat-kalimat awam yang dipicu hitungan kode dari blok yang sudah ada (tidur semalam, deviasi F01, hutang tidur F03, beban, analisis pasca-olahraga), masing-masing berlabel jujur: ini *berlaku umum dari literatur* atau ini *terbukti di datamu sendiri*. Yang secara tegas **tidak** boleh diberi insight: penilaian kesehatan mental, vonis "aman menyetir", dosis obat/suplemen, dan angka produktivitas pribadi — alasannya dirinci di Bagian 2.4.

Satu kalimat kejujuran yang mengikat seluruh dokumen: hampir semua bukti di bawah ini adalah **asosiasi yang konsisten** atau **efek kausal pada eksperimen laboratorium dengan dosis ekstrem** (misalnya tidak tidur semalaman penuh), bukan bukti sebab-akibat pada diri user. Karena itu setiap rancangan fitur di sini mewajibkan uji di data user sendiri dengan ambang proyek sebelum pola apa pun disebut sebagai pola personal.

---

# BAGIAN 1 — Kausalitas Faktor Luar terhadap Data Kesehatan User

## 1.0 Cara membaca bagian ini

Setiap faktor dinilai pada empat hal: (a) kekuatan bukti ilmiah — dibedakan tegas menjadi **kausal terbukti** (eksperimen terkontrol pada manusia), **asosiasi konsisten** (berulang di banyak studi observasional besar, arah dan dosis masuk akal, tetapi sebab-akibat tidak terkunci), atau **dugaan lemah** (sedikit studi, kecil, atau bertentangan); (b) arah dan besar pengaruh yang dilaporkan studi; (c) apakah data faktor itu bisa didapat untuk user ini, dan dengan cara apa; (d) apakah data Garmin user saat ini (62 hari) cukup untuk mengujinya.

Standar uji di data sendiri mengikuti standar proyek yang sudah berjalan (lihat `LAPORAN_WAWASAN_PERTAMA.md`): klaim hubungan mensyaratkan minimal 20 pasangan data, kekuatan peringkat |rho| minimal 0,30, dan selisih nilai tengah melewati ambang praktis metriknya; pola kelompok mensyaratkan minimal 8 per kelompok plus pemeriksaan peringkat. Faktor luar tidak mendapat kelonggaran dari standar ini.

Konteks tempat yang dipakai sepanjang bagian ini: kegiatan user berpusat di sekitar Banyumas, Jawa Tengah (dataran rendah, kurang lebih 200 m di atas laut, iklim tropis basah; periode data Okt–Des adalah awal musim hujan). Angka geografis ini konteks umum, bukan hasil ukur proyek.

## 1.1 Tabel faktor terurut nilai-harap

Nilai-harap = kekuatan bukti × ketersediaan data × relevansi ke pola user yang sudah diketahui (tidur kronis pendek; malam Selasa–Rabu terpendek; napas tidur sebagai sinyal malam; olahraga sore–malam; jam tidak dipakai pada malam selepas kerja sampai menjelang tidur).

| Urut | Faktor | Kekuatan bukti | Data bisa didapat? | Cukup diuji di 62 hari? | Nilai-harap |
|---|---|---|---|---|---|
| 1 | Cuaca: suhu malam, kelembapan, hujan | Asosiasi sangat konsisten (skala planet) + mekanisme kausal jelas | Ya — gratis, otomatis, historis penuh (Open-Meteo ERA5) | Ya — 62 malam lengkap | **Tertinggi** |
| 2 | Alkohol (malam sebelumnya) | Kausal terbukti untuk arsitektur tidur (meta-analisis eksperimen) + asosiasi dosis-respons sangat besar di data wearable nyata | Butuh isian manual 1 ketuk (wilayah keputusan F11) | Belum — life_events kosong; bisa setelah ±4–8 pekan isian | Tinggi, tergantung keputusan isian |
| 3 | Kafein (jam terakhir konsumsi) | Kausal terbukti untuk aturan waktu (eksperimen terkontrol) | Aturan umumnya tidak butuh data; uji personal butuh isian manual | Belum untuk uji personal | Tinggi untuk aturan umum (Bagian 2), sedang untuk uji personal |
| 4 | Kualitas udara PM2.5 / AQI | Asosiasi konsisten untuk HRV akut & apnea jangka panjang; untuk efisiensi tidur hasil besar justru nol | Ya — gratis, otomatis (Open-Meteo CAMS), tetapi resolusi kasar | Meragukan — variasi PM2.5 di Banyumas kecil pada musim hujan | Sedang-rendah: konteks pantau |
| 5 | Cahaya siang & waktu matahari (terbit/terbenam, jetlag sosial) | Asosiasi konsisten untuk jetlag sosial; cahaya pagi bukti pilot kecil | Matahari: gratis otomatis. Jetlag sosial: butuh jam mulai tidur yang baru tercatat 14 dari 62 malam | Belum adil (cakupan jam mulai tidur) | Sedang, tertunda cakupan data |
| 6 | Penyakit / infeksi ringan | Asosiasi konsisten (sudah di pustaka proyek: P10, P11, P22, P23) | Butuh label kejadian dari user (F11) | Belum — tidak ada label | Sedang, tergantung F11; kerangka fitur sudah diputuskan (F01/F14) |
| 7 | Makan malam larut & malam sosial larut | Dugaan lemah–sedang: hasil studi kecil saling bertentangan | Butuh isian manual; sebagian sudah terwakili proksi "malam tenis" di data sendiri | Sebagian — lewat proksi jadwal, bukan isian | Rendah-sedang: dilipat ke isian malam, bukan faktor sendiri |
| 8 | Perjalanan & beda zona waktu | Asosiasi konsisten (tinjauan sistematis atlet) | Hanya bila user mencatat perjalanan; belum ada peristiwanya di data | Tidak — nol peristiwa | Rendah saat ini: pantau saja |
| 9 | Jadwal kerja & beban hari (di luar hari kerja/libur) | Campuran; di data user sendiri perbedaan hari kerja vs akhir pekan **tidak lolos ambang** (W01) | Tidak ada sumber luar untuk beban kerja nyata user | Sudah teruji sebagian dan hasilnya nol untuk jenis hari | Rendah: bukan faktor luar yang menjanjikan |
| 10 | Ketinggian tempat tidur | Mekanisme fisiologis kuat di atas ±2.000 m, tetapi sitasi primer spesifik tidak terverifikasi sesi ini | Hanya relevan saat perjalanan ke dataran tinggi | Tidak — rumah user di dataran rendah | Ditolak untuk sekarang (lihat 1.4) |
| 11 | Kebisingan malam | Asosiasi sangat konsisten (meta-analisis WHO) | **Tidak bisa didapat secara jujur** untuk kamar user | Tidak | Ditolak (lihat 1.4) |

## 1.2 Uraian per faktor

### 1.2.1 Cuaca — suhu malam, kelembapan, hujan (K1, K2, K3)

**(a) Kekuatan bukti: asosiasi sangat konsisten, mekanisme jelas.** Studi terbesar di bidang ini (K1: Minor dkk., *One Earth* 2022) menghubungkan lebih dari 7 juta catatan malam dari 47.628 pemakai gelang di 68 negara dengan data meteorologi lokal: malam yang lebih panas memendekkan tidur terutama dengan menunda waktu mulai tidur, dan penduduk iklim panas kehilangan lebih banyak tidur per derajat kenaikan dibanding penduduk iklim dingin — artinya efeknya justru paling relevan untuk user tropis. Studi pendahulunya (K2: Obradovich dkk., *Science Advances* 2017, ±765.000 responden survei AS) menemukan anomali suhu malam +1 °C sejalan dengan kira-kira 3 malam tidur kurang tambahan per 100 orang per bulan. Untuk sisi olahraga, studi crossover laboratorium (K3, *Experimental Physiology* 2023, 14 peserta terlatih) mengukur detak jantung naik rata-rata 1 denyut per menit per °C pada intensitas tetap, dan performa uji waktu melambat 3,6–6% pada 36 °C dibanding 18 °C, dengan kelembapan tinggi menambah perlambatan 3,4%.

**(b) Arah & besar pengaruh.** Pada malam sangat panas (di atas 30 °C), tidur rata-rata berkurang sedikit di atas 14 menit per malam (K1) — kecil per malam, tetapi mekanismenya (mulai tidur tertunda) persis menyasar titik lemah user yang malamnya sudah sangat pendek. Untuk olahraga siang/sore di Banyumas, arahnya: detak lebih tinggi pada pace yang sama dan rasa berat lebih besar pada hari panas-lembap — ini bisa menjelaskan sebagian variasi detak sesi yang selama ini dibaca sebagai variasi kebugaran.

**(c) Ketersediaan data: terbaik dari semua faktor.** Open-Meteo menyediakan, gratis dan tanpa kunci API: arsip cuaca historis berbasis reanalisis ERA5 (per jam: suhu, kelembapan, hujan, angin) sejak 1940 dengan jeda sekitar 5 hari dari hari ini; prakiraan 16 hari termasuk jam matahari terbit/terbenam; dan arsip kualitas udara (lihat 1.2.4). Satu panggilan per rentang tanggal untuk koordinat Banyumas mengisi seluruh 62 hari yang sudah lewat sekaligus, dan setiap sinkron manual cukup menambah hari baru. Lisensi tingkat gratisnya non-komersial (CC BY 4.0) — cocok untuk proyek pribadi ini; atribusi sumber wajib dicantumkan bila ditampilkan. Catatan kejujuran: suhu luar stasiun/grid ERA5 (resolusi sekitar 9–25 km) adalah **proksi** suhu kamar tidur user — AC, kipas, dan lantai rumah tidak terukur. Karena itu faktor ini diuji sebagai "suhu malam di luar rumah", bukan "suhu kamar".

**(d) Kecukupan data user: cukup.** 62 malam dengan durasi tidur, jam mulai tidur (14 malam), HRV, detak istirahat, napas, dan skor tidur; 31+ sesi olahraga dengan detak dan jam mulai. Uji pertama yang masuk akal: suhu minimum malam & kelembapan malam vs durasi tidur dan HRV malam itu; suhu/kelembapan jam olahraga vs detak rata-rata sesi terkoreksi jenis olahraga. Bila tidak lolos ambang proyek, hasilnya dilaporkan sebagai "tidak terbukti di datamu" — itu pun temuan yang berguna, karena menutup satu penjelasan luar.

### 1.2.2 Alkohol (K10, K11)

**(a) Kekuatan bukti: kausal terbukti untuk arsitektur tidur; asosiasi dosis-respons sangat besar di data nyata.** Meta-analisis 27 studi eksperimen (K11: Gardiner dkk., *Sleep Medicine Reviews* 2025) menemukan alkohol menunda dan mengurangi tidur REM secara dosis-respons mulai dosis rendah (≤0,50 g/kg, kira-kira dua gelas standar), sedangkan efek "lebih cepat tertidur" baru muncul pada dosis tinggi (≥0,85 g/kg, kira-kira lima gelas) — jadi manfaat yang dicari orang muncul hanya pada dosis yang kerusakannya lebih besar. Efeknya pada total jam tidur justru tidak dapat disimpulkan dari meta-analisis itu (ketidakpastian besar) — detail ini penting dan sering hilang di ringkasan populer. Di data wearable dunia nyata terbesar (K10: Pietilä dkk., *JMIR Mental Health* 2018; 4.098 karyawan Finlandia, malam dengan vs tanpa alkohol pada orang yang sama), keadaan pemulihan berbasis HRV pada 3 jam pertama tidur turun rata-rata 9,3 poin persentase (dosis rendah), 24,0 (sedang), dan 39,2 (tinggi). Kebugaran fisik tidak melindungi dari efek ini.

**(b) Arah & besar.** HRV malam turun, detak malam naik, REM berkurang — persis tiga sinyal yang menjadi trio malam user (temuan 1.1–1.2 Laporan Wawasan Pertama: napas, HRV, detak istirahat). Alkohol adalah kandidat penjelasan luar terkuat untuk sebagian malam deviasi ganda user — tetapi saat ini **tidak bisa dibuktikan maupun disangkal** dari data, karena tidak ada satu pun catatan konsumsi.

**(c) Ketersediaan data: hanya manual.** Tidak ada sumber otomatis. Cara termurah: satu isian opsional di Jurnal Space — "alkohol tadi malam: tidak / sedikit / sedang / banyak" — satu ketuk, tanpa angka gelas yang mengintimidasi. Ini persis wilayah keputusan F11 (input subjektif) yang statusnya PERLU KEPUTUSAN USER; riset ini tidak mengubah status itu, hanya menambah alasan buktinya.

**(d) Kecukupan data: belum.** life_events kosong. Dengan isian berjalan, ambang proyek (kelompok minimal 8 malam per kategori untuk pola kelompok) realistis tercapai dalam beberapa pekan bila memang ada malam berkonsumsi; bila user ternyata jarang/tidak mengonsumsi, faktor ini gugur dengan sendirinya dan itu dicatat apa adanya.

### 1.2.3 Kafein — jam terakhir konsumsi (K9)

**(a) Kekuatan bukti: kausal terbukti untuk aturan waktu.** Eksperimen terkontrol acak buta-ganda (K9: Drake dkk., *Journal of Clinical Sleep Medicine* 2013) memberi kafein 400 mg (kira-kira 4 cangkir kopi seduh) pada 0, 3, dan 6 jam sebelum jam tidur biasa: ketiganya mengganggu tidur secara bermakna dibanding plasebo, dan dosis 6 jam sebelum tidur pun memangkas total tidur lebih dari 1 jam pada pengukuran objektif — sementara peserta **tidak menyadari** kehilangan itu pada dosis 6 jam. Sampelnya kecil (12 orang) dan dosisnya besar; arah dan pelajarannya (waktu lebih menentukan daripada rasa) konsisten dengan literatur higiene tidur yang lebih luas.

**(b) Arah & besar.** Kafein sore/ malam → tidur lebih pendek dan lebih terfragmentasi malam itu, tanpa terasa. Relevansi user: malam-malam sangat pendeknya (42 dari 60 malam di bawah 5 jam) membuat setiap penekan tidur tambahan bernilai untuk disingkirkan satu per satu — tetapi lagi-lagi, belum ada data konsumsi user.

**(c) Ketersediaan data.** Dua lapis: (i) aturan umumnya **tidak butuh data sama sekali** — cukup jam target tidur user untuk menghitung "jam kopi terakhir" (dipakai di Bagian 2); (ii) uji personalnya butuh isian jam kopi terakhir, bisa digabung dalam kelompok isian malam yang sama dengan alkohol (satu layar, dua ketukan).

**(d) Kecukupan data: belum untuk uji personal; cukup untuk aturan umum.**

### 1.2.4 Kualitas udara — PM2.5 / AQI (K4, K5)

**(a) Kekuatan bukti: asosiasi konsisten, tetapi tidak searah sekuat kesan umumnya.** Untuk HRV: studi panel paparan personal (K5: Li dkk., *Environmental Health* 2021, 97 dewasa muda, Holter 24 jam) menemukan hubungan jangka sangat pendek PM2.5/karbon hitam dengan indeks HRV, tetapi arahnya berbeda menurut status berat badan dan menurut jam bangun/tidur — bukan cerita sederhana "PM naik, HRV turun" pada semua orang. Untuk tidur: studi kohort besar MESA (K4: Billings dkk., *Annals of the American Thoracic Society* 2019, 1.974 peserta) menemukan paparan tahunan NO2 dan PM2.5 yang lebih tinggi sejalan dengan odds apnea tidur lebih besar (per +5 µg/m³ PM2.5: odds 1,60 dengan interval kepercayaan 0,98–2,62, yaitu menyentuh garis nol), sedangkan **efisiensi tidur tidak berhubungan** dengan polusi pada model yang disesuaikan penuh. Jadi klaim populer "udara buruk membuat tidurmu lebih jelek malam ini" belum didukung bukti sekuat itu untuk orang sehat.

**(b) Arah & besar.** Efek yang terukur kebanyakan kecil per satuan dan jangka panjang (apnea), bukan efek malam-ke-malam yang besar.

**(c) Ketersediaan data.** Gratis otomatis lewat API kualitas udara Open-Meteo (model CAMS: PM2.5, PM10, AQI per jam, historis tersedia). Kelemahan jujurnya: resolusi model sekitar 40 km — untuk Banyumas yang relatif bersih, angka ini lebih mirip latar regional daripada udara yang benar-benar dihirup user, dan variasinya pada musim hujan kecil.

**(d) Kecukupan data: meragukan.** Dengan variasi paparan kecil, 62 hari hampir pasti kurang bertenaga untuk ambang proyek. Rekomendasi: jadikan kolom konteks yang ikut tercatat (murah), uji berkala saat ada episode variasi nyata (misalnya musim kemarau/kabut asap), jangan jadikan fitur berklaim sekarang.

### 1.2.5 Cahaya siang, waktu matahari, dan jetlag sosial (K7, K8)

**(a) Kekuatan bukti: campuran.** Konsep jetlag sosial (K8: Wittmann dkk., *Chronobiology International* 2006) — selisih titik tengah tidur antara hari kerja dan hari bebas — adalah kerangka observasional yang mapan dan berhubungan dengan kualitas tidur serta kesejahteraan dalam kuesioner 501 relawan; ia menjelaskan mengapa jadwal yang bergeser-geser sendiri melelahkan, tanpa perlu perjalanan. Untuk cahaya siang, studi yang paling sering dikutip (K7: Boubekri dkk., *Journal of Clinical Sleep Medicine* 2014) menemukan pekerja berkantor berjendela menerima 173% lebih banyak cahaya putih dan tidur rata-rata 46 menit lebih lama — tetapi ini studi pilot kasus-kontrol 49 orang dengan aktigrafi hanya pada 21 orang; angka 46 menit itu **estimasi rapuh**, bukan angka perencanaan.

**(b) Arah & besar.** Cahaya siang lebih banyak dan waktu tidur lebih teratur → tidur malam lebih baik; pergeseran jadwal kerja vs bebas yang besar → hutang tidur hari kerja.

**(c) Ketersediaan data.** Jam terbit/terbenam matahari gratis dari API prakiraan Open-Meteo (atau hitung astronomis lokal murni — deterministik tanpa API). Tetapi metrik jetlag sosial dan keteraturan waktu tidur butuh jam mulai/akhir tidur yang di data user baru tercatat 14 dari 62 malam (keterbatasan yang sama yang sudah membatasi F02). Cahaya yang benar-benar diterima user tidak terukur oleh jam tangan ini.

**(d) Kecukupan data: belum adil.** Ditunda sampai cakupan jam mulai tidur membaik; sisi tindakannya (cahaya pagi, jadwal stabil) tetap layak sebagai saran umum di Bagian 2 tanpa klaim personal.

### 1.2.6 Penyakit / infeksi ringan (rujuk silang pustaka proyek)

Tidak diriset ulang: pustaka proyek sudah memuat P10, P11, P22, P23 dan roadmap sudah memutuskan bentuk jujurnya — penanda deviasi multi-sinyal netral (F01, sudah dibangun) dan penolakan deteksi/probabilitas penyakit (F14, DITOLAK-JUJUR, karena nilai prediktif positif literatur hanya 4–10% bahkan dengan label terkonfirmasi). Faktor luar ini dicatat di sini hanya untuk kelengkapan peta: yang kurang bukan bukti, melainkan **label kejadian** dari user (wilayah F11). Tanpa label, deviasi tetap dibaca sebagai deviasi — bukan sebagai "tanda sakit".

### 1.2.7 Makan malam larut & malam sosial larut

**(a) Bukti: dugaan lemah–sedang, saling bertentangan.** Uji silang acak Johns Hopkins (K12: Gu dkk., *JCEM* 2020, 20 relawan sehat) menemukan makan malam pukul 22.00 (vs 18.00) menimbulkan intoleransi glukosa malam dan menaikkan kortisol, tetapi **tidak mengubah arsitektur tidur**. Uji silang acak yang lebih baru (Enomoto dkk., *Journal of Physiological Anthropology* 2026, 13 perempuan muda sehat) menemukan makan 1 jam sebelum tidur (vs 5 jam) memendekkan total tidur dan menambah terjaga serta perpindahan tahap pada malam keempat intervensi. Dua studi kecil dengan hasil tidur yang berlawanan arah simpulan — belum cukup untuk klaim.

**(b–d)** Data hanya bisa manual, dan untuk user faktor ini sebagian sudah terwakili oleh proksi yang **sudah terbukti di datanya sendiri**: malam tenis Selasa yang selesai larut (temuan 1.7 Laporan Wawasan Pertama) adalah bentuk nyata "malam larut" user. Rekomendasi: jangan jadikan faktor tersendiri; bila isian malam F11 disetujui, tambahkan satu ketukan "makan besar <2 jam sebelum tidur: ya/tidak" dalam kelompok yang sama, dan uji setelah datanya cukup.

### 1.2.8 Perjalanan & perubahan zona waktu (K13)

**(a) Bukti: asosiasi konsisten.** Tinjauan sistematis naratif 89 studi pada atlet (*Sports* 2026) merangkum perjalanan jauh mengganggu tidur, suasana hati, kognisi, dan performa, dengan perjalanan ke timur umumnya lebih mengganggu; studi terkontrol kecil (K13: Fowler dkk., *Medicine & Science in Sports & Exercise* 2017, 10 pria terlatih, 8 zona waktu) menemukan performa sprint dan lari interval menurun terutama dalam 72 jam sesudah perjalanan ke timur, bersama tidur yang lebih pendek. Jet lag dalam arti ketat umumnya baru berarti pada beda 3 zona waktu atau lebih.

**(b–d)** Untuk user: perjalanan domestik Indonesia kebanyakan beda 1–2 jam (WIB/WITA/WIT), di bawah ambang jet lag ketat, dan pada 62 hari data **tidak ada satu pun peristiwa perjalanan tercatat** (life_events kosong). Nilai-harapnya rendah hari ini; perlakuannya cukup sebagai jenis peristiwa jurnal ("perjalanan") yang bila suatu saat terisi, konteksnya dibaca dengan kerangka K13 — tanpa fitur khusus.

### 1.2.9 Jadwal kerja & beban hari

Faktor ini sebagian **sudah teruji di data user sendiri dan hasilnya nol untuk bentuk kasarnya**: hipotesis akhir pekan vs hari kerja untuk durasi tidur, stres, dan langkah semuanya ditahan pada Laporan Wawasan Pertama (W01a–c) karena tidak melewati ambang — termasuk pelajaran bahwa nilai tengah langkah akhir pekan menipu. Beban kerja yang lebih halus (lembur, hari rapat padat, tenggat) tidak memiliki sumber data luar apa pun untuk user ini; satu-satunya jalan adalah catatan jurnal, yang lagi-lagi wilayah F11. Kesimpulan jujur: jangan dibangun sebagai faktor luar; jenis hari tetap dipakai sebagai kovariat internal saat menguji faktor lain (misalnya cuaca), supaya efek jadwal tidak menyaru sebagai efek cuaca.

## 1.3 Kandidat teratas: rancangan insight/fitur konkret

### Kandidat 1 — Konteks Cuaca Malam & Cuaca Latihan (dari 1.2.1)

- **Yang dihitung (deterministik, kode):** untuk setiap tanggal di history: suhu minimum malam (jendela 20.00–06.00), kelembapan rata-rata malam, hujan malam (mm), dan untuk setiap aktivitas: suhu + kelembapan pada jam mulai aktivitas. Sumber: satu tarikan arsip Open-Meteo ERA5 per rentang, disimpan sebagai tabel konteks lokal bertanggal (bukan di dalam snapshot mentah Garmin), dengan atribusi sumber tercatat.
- **Uji dulu, klaim kemudian:** korelasi peringkat suhu malam vs durasi tidur dan vs HRV malam yang sama; kelembapan malam sebagai pendamping; suhu jam latihan vs detak rata-rata sesi dalam kelompok jenis olahraga yang sama. Ambang persis standar proyek (n ≥ 20, |rho| ≥ 0,30, selisih median melewati ambang praktis; untuk tidur ambang praktis 0,3 jam). Kovariat pengganggu yang wajib ikut diperiksa: jenis hari (kerja/libur) dan malam tenis — supaya "malam panas" tidak menyerap efek "malam Selasa".
- **Tampil di mana:** (i) bila lolos uji: satu baris konteks pada kartu malam/malam-sesudah di Wawasan — contoh bunyi jujur: "Malam itu termasuk 5 malam terpanas dalam datamu (suhu luar minimum 26,1 °C). Pada malam-malam sepanas ini, tidurmu cenderung lebih pendek — pola dari datamu sendiri, bukan ramalan."; (ii) untuk latihan, konteks pada Analisis Pasca-Olahraga: "Sesi ini berjalan pada 31 °C dengan kelembapan 78%. Detakmu lebih tinggi dari biasanyu untuk jenis sesi ini — sebagian selisih itu wajar dijelaskan cuaca panas, bukan penurunan kebugaran." Kalimat kedua ini bernilai besar untuk user: ia mencegah salah baca "kebugaran menurun" pada hari panas.
- **Data baru yang dibutuhkan & cara termurah:** tidak ada isian user. Satu pemanggilan API gratis per sinkron manual untuk hari baru + satu tarikan historis sekali untuk 62 hari. Risiko lisensi/akses dicatat (tingkat gratis non-komersial; cache lokal supaya tidak memanggil berulang).
- **Risiko salah tafsir:** suhu luar ≠ suhu kamar (AC tidak terukur) — wajib disebut "suhu luar" di setiap tampilan; musim hujan membawa suhu dan jadwal berubah bersama (perancu musim) — uji harus menyertakan pemeriksaan dalam-bulan; dan bahasa tampil tidak pernah "cuaca menyebabkan", melainkan "sejalan dengan / cenderung".

### Kandidat 2 — Malam Beralkohol sebagai Penjelas Deviasi (dari 1.2.2; bergantung keputusan isian F11)

- **Yang dihitung:** sesudah isian berjalan, untuk malam berkategori alkohol vs tidak pada orang yang sama: selisih nilai tengah HRV malam, detak istirahat pagi, napas tidur, dan proporsi tidur REM — dibandingkan dengan baseline personal 28 hari (mesin yang sama dengan F01). Terbit sebagai pola personal hanya bila kelompok "beralkohol" mencapai minimal 8 malam dan selisih melewati ambang praktis (HRV 3 ms, detak istirahat 1 bpm) dengan pemeriksaan peringkat searah.
- **Tampil di mana:** pertama sebagai konteks penjelas pada penanda deviasi ("malam ini tercatat beralkohol — pada datamu, malam seperti ini biasanya disertai HRV lebih rendah"), bukan sebagai ceramah. Bila pola personalnya tidak muncul setelah data cukup, hasilnya dilaporkan apa adanya dan faktor ditutup.
- **Data baru:** isian 1 ketuk di Jurnal (kategori, bukan jumlah gelas). Risiko salah tafsir: pelaporan diri tidak sempurna dan malam beralkohol sering juga malam larut — perancu jadwal wajib diperiksa (jam mulai tidur) sebelum pola disebut.

### Kandidat 3 — Jam Kopi Terakhir (dari 1.2.3; aturan umum sekarang, uji personal menyusul)

- Bentuk awalnya bukan uji kausalitas melainkan **aturan terhitung** di Bagian 2 (kartu sore): dari jam target tidur user, hitung mundur minimal 6 jam (K9) untuk kopi berkafein penuh; ditampilkan sebagai pengingat waktu, berlabel "berlaku umum dari literatur".
- Uji personalnya (bila isian jam kopi terakhir disetujui bersama F11): durasi tidur pada malam dengan kopi terakhir ≤6 jam vs >6 jam sebelum tidur, ambang proyek yang sama.

### Kandidat 4 — Konteks Kualitas Udara sebagai Kolom Pantau (dari 1.2.4)

- PM2.5 rata-rata malam + AQI harian ikut disimpan bersama tabel konteks cuaca (satu API yang sama keluarga), **tanpa klaim dan tanpa kartu** pada tahap ini. Nilai gunanya: ketika suatu saat ada episode udara buruk yang nyata, data untuk menguji sudah terkumpul; dan konteks ini menjaga agar deviasi HRV pada hari berasap tidak dibaca sebagai misteri. Ditinjau ulang setelah satu musim kemarau atau 90 hari data konteks, mana yang lebih dulu memberi variasi cukup.

### Kandidat 5 — Keteraturan Waktu & Cahaya (dari 1.2.5; tertunda cakupan)

- Tidak dibangun sekarang. Yang disiapkan: jam terbit/terbenam ikut disimpan di tabel konteks (gratis, satu paket dengan cuaca) supaya kelak, ketika cakupan jam mulai tidur membaik (di atas ±40 malam), metrik keteraturan waktu dan proksi jetlag sosial bisa dihitung tanpa mengulang tarikan data. Sisi tindakannya hidup di Bagian 2 sebagai saran umum (cahaya pagi), tanpa angka personal.

## 1.4 Faktor yang ditolak + alasannya

1. **Kebisingan malam — DITOLAK (data tidak bisa didapat secara jujur).** Buktinya sebenarnya kuat: meta-analisis pembaruan WHO (Smith dkk., *Environmental Health Perspectives* 2022) menemukan odds gangguan tidur berat naik per +10 dB kebisingan malam (jalan raya OR 2,52; pesawat 2,18; kereta 2,97), dan pedoman WHO Eropa 2018 menargetkan kebisingan jalan malam di bawah 45 dB. Tetapi tidak ada sumber data kebisingan kamar user: jam tidak merekam suara, tidak ada peta kebisingan tepercaya untuk lingkungan user, dan mikrofon ponsel bukan bagian pipeline. Mengarang proksi (misalnya jarak ke jalan raya dari alamat) akan melanggar lantai faktual proyek. Ditolak sampai ada sensor nyata.
2. **Ketinggian — DITOLAK untuk sekarang (tidak relevan + sitasi belum terverifikasi).** Mekanisme fisiologisnya (napas periodik dan SpO2 turun saat tidur di ketinggian, umumnya mulai berarti di atas ±2.000 m) adalah pengetahuan mapan, tetapi sitasi primer spesifiknya tidak berhasil diverifikasi pada sesi riset ini, dan rumah serta aktivitas user berada di dataran rendah ±200 m. Hanya dibuka lagi sebagai konteks peristiwa bila user bepergian ke dataran tinggi, dengan verifikasi sitasi tersendiri saat itu.
3. **Deteksi/penjelasan penyakit dari faktor luar — DITOLAK (sudah diputuskan).** Mengikuti F14: tidak ada fitur yang menyebut deviasi sebagai tanda atau probabilitas penyakit, dari faktor luar mana pun.
4. **Beban kerja dari kalender/aplikasi luar — DITOLAK untuk sekarang (di luar jangkauan data yang sah).** Tidak ada integrasi kalender kerja dalam proyek ini, dan bentuk kasarnya (jenis hari) sudah teruji nol di data user (W01). Membuka integrasi kalender adalah keputusan produk tersendiri, bukan temuan riset ini.
5. **Faktor dengan bukti dugaan lemah saja (misalnya fase bulan, geomagnetik, tekanan udara sebagai penjelas tidur) — DITOLAK tanpa pembahasan panjang.** Tidak ada bukti konsisten yang lolos penelusuran sesi ini, dan memasukkannya akan menurunkan standar bukti proyek.

## 1.5 Catatan metode Bagian 1

- Semua sitasi K1–K13 dibaca pada sesi ini dari halaman primer (abstrak penerbit/PubMed/PMC/teks jurnal) kecuali yang dinyatakan lain di Lampiran Teknis, tempat status verifikasi tiap sitasi dicatat satu per satu. Angka pengaruh dikutip apa adanya dari sumbernya dan selalu dibedakan dari angka data user.
- Tidak ada data kesehatan user yang dikirim ke layanan eksternal mana pun dalam riset ini; API cuaca yang diusulkan hanya menerima koordinat dan tanggal, bukan data kesehatan.

---

# BAGIAN 2 — Insight Hidup Sehari-hari dari Keadaan Tubuh Terhitung

## 2.0 Gagasan dan batasnya

Bagian ini menjawab keinginan user: aplikasi tidak berhenti pada angka kesehatan, tetapi menerjemahkan keadaan tubuh yang **sudah terhitung** (tidur semalam, HRV, detak istirahat, stres, Body Battery, beban olahraga, pola-pola yang sudah terbit) menjadi panduan praktis untuk menjalani hari — penyesuaian beban, waktu, dan kehati-hatian. Ini bukan saran medis dan bukan diagnosis; bentuknya adalah **saran umum gaya hidup yang dipicu oleh keadaan terukur**, dengan dua label kejujuran yang tidak boleh dicampur (diatur di 2.3).

Sumber pemicu semuanya sudah ada dan terhitung kode: durasi tidur vs kebutuhan 8 jam (config), hutang tidur peluruhan lambat (F03), penanda deviasi multi-sinyal (F01), pola terbit penghubung kejadian dan wawasan pertama, rasio beban dan strain yang ada, serta analisis pasca-olahraga. Tidak ada pemicu baru yang perlu diciptakan untuk versi pertama; yang baru adalah **lapisan terjemahnya**.

Satu kenyataan data user yang menentukan desain: tidurnya kronis pendek (nilai tengah ±4,5 jam; 42 dari 60 malam di bawah 5 jam; 17 malam di bawah 4 jam). Ambang literatur yang absolut (misalnya "di bawah 7 jam") akan menyala hampir setiap hari dan menjadi bunyi latar yang tidak berguna. Karena itu pemicu dirancang **dua lapis**: ambang absolut hanya untuk tingkat kehati-hatian tertinggi (tidur <4 jam — kategori "tidur ekstrem" yang sudah dikenal taksonomi peristiwa proyek), dan selebihnya memakai **penyimpangan dari kebiasaan user sendiri** (mesin F01) — insight berbicara tentang "hari ini dibanding hari-hari biasamu", bukan menghakimi user terhadap norma populasi setiap pagi.

## 2.1 Peta ranah hidup: bukti, metrik terkait, besar pengaruh

| Ranah | Kekuatan bukti | Studi kunci (verifikasi di Lampiran) | Besar pengaruh yang dilaporkan | Metrik user yang relevan |
|---|---|---|---|---|
| Waktu reaksi & keselamatan berkendara | **Kuat** (data kecelakaan populasi besar + laboratorium) | H2 (Tefft 2018; laporan AAA 2016) | Odds menjadi pihak yang bersalah dalam kecelakaan vs tidur 7–9 jam: tidur 6 jam 1,3×; 5 jam 1,9×; 4 jam 2,9×; <4 jam 15,1× (interval kepercayaan lebar: 4,2–54,4). Estimasi laju kecelakaan laporan AAA: <4 jam 11,5× | Durasi tidur semalam; hutang tidur F03; malam tidur ekstrem (<4 jam) |
| Perhatian & fokus (kognisi inti) | **Kuat** (meta-analisis eksperimen) | H1 (Lim & Dinges 2010) | Kelalaian perhatian sederhana adalah efek terbesar: g = −0,78 (besar). Memori kerja menurun sedang; akurasi penalaran hampir tidak berubah (tidak bermakna) — yang runtuh adalah kewaspadaan berkelanjutan, bukan kemampuan berpikir bila diberi waktu | Tidur semalam; deviasi F01 (HRV/RHR); Body Battery terendah |
| Pengambilan keputusan & kontrol impuls | **Sedang–kuat** (eksperimen laboratorium berulang, sampel kecil–sedang) | H3 (Killgore 2006; Killgore 2012) | Sesudah 49,5 jam tanpa tidur, pilihan pada tugas keputusan berisiko bergeser ke pilihan merugikan (pola mirip pasien lesi prefrontal, lebih ringan). Stimulan (kafein 600 mg, dekstroamfetamin, modafinil) memulihkan rasa kantuk dan kewaspadaan tetapi **tidak** memulihkan kualitas keputusan | Tidur semalam sangat pendek; hutang tidur menumpuk (F03); deviasi ganda |
| Suasana hati & interaksi sosial | **Sedang** (laboratorium kecil + longitudinal daring; arah konsisten) | H4 (Ben Simon & Walker 2018) | Satu malam tanpa tidur: jarak sosial yang dijaga membesar dan rasa kesepian naik; orang lain menilai individu kurang tidur sebagai lebih kesepian dan kurang menarik diajak berinteraksi. Pada data malam-ke-malam (n=138), efisiensi tidur yang lebih buruk sejalan dengan kesepian lebih besar keesokan harinya | Skor tidur & efisiensi tidur semalam; tidur terfragmentasi (menit terjaga); stres Garmin dibaca hati-hati (P13) |
| Belajar & ingatan | **Kuat sebagai mekanisme** (tinjauan otoritatif; efek perilaku konsisten), lemah sebagai ramalan harian personal | H5 (Diekelmann & Born 2010) | Tidur (terutama tidur dalam) mengkonsolidasi ingatan deklaratif dan prosedural yang baru dipelajari; tidur yang terpotong sesudah belajar mengurangi manfaat itu. Tidak ada angka "sekian persen ingatan hilang per jam tidur kurang" yang jujur untuk perorangan | Tidur malam sesudah hari belajar penting (konteks, bukan pemicu otomatis); proporsi tidur dalam |
| Produktivitas kerja | **Sedang di tingkat populasi, lemah untuk perorangan** (pemodelan ekonomi, bukan eksperimen personal) | H6 (Hafner dkk., RAND Europe 2016) | Di tingkat negara: tidur kurang berhubungan dengan hari kerja hilang (absen + hadir-tetapi-tidak-optimal) dalam skala besar (AS ±1,23 juta hari kerja/tahun; kerugian PDB 0,85–2,92% lintas 5 negara). Angka-angka ini **tidak boleh** diterjemahkan menjadi "kamu akan X% kurang produktif hari ini" | Tidur semalam & tren mingguan (F05) — hanya untuk kalimat umum tentang menata beban, tanpa persentase personal |
| Risiko cedera aktivitas & olahraga harian | **Sedang** (kohort prospektif, tetapi pada atlet remaja dan laporan diri) | H7 (Milewski 2014), H8 (von Rosen 2017) | Atlet remaja tidur <8 jam: risiko cedera 1,7× (Milewski, n=112) dan +46% (von Rosen, n=496); tidur ≥8 jam pada hari sekolah berhubungan dengan odds cedera 0,39. Kombinasi tidur menurun + beban naik: HR 2,37 | Tidur semalam; beban akut vs kronis yang sudah ada; analisis pasca-olahraga |
| Performa olahraga hari ini | **Sedang** (intervensi kecil searah + kerangka beban literatur proyek P03/P07/P09) | H9 (Mah 2011) | Perpanjangan tidur ±111 menit/malam selama 5–7 pekan (n=11 pemain basket): sprint 16,2→15,5 detik, akurasi lemparan bebas +9%, tiga angka +9,2%, waktu reaksi lebih cepat, suasana hati membaik. Sampel sangat kecil; arahnya sejalan dengan literatur beban proyek | HRV vs pita baseline (F09), beban kemarin, tidur semalam |

Catatan penting yang menyertai tabel: hampir semua studi kunci memakai **deprivasi ekstrem** (semalam penuh tanpa tidur, atau 49 jam) atau populasi khusus (remaja, atlet kampus, pengemudi AS). Mengutip besar pengaruhnya untuk user yang tidur 4–5 jam adalah ekstrapolasi — karena itu kalimat insight di 2.2 tidak pernah meminjam angka studi sebagai angka personal user; angka studi hanya boleh muncul sebagai konteks umum yang diatribusikan ("dalam studi populasi besar, ..."), dan itupun hemat.

## 2.2 Kandidat teratas: rancangan "Insight Harian"

Payungnya satu kartu pagi di Space — sebut saja **"Hari ini sebaiknya bagaimana"** — diletakkan tepat di bawah strip Wawasan Hari Ini yang sudah ada, dan bahan yang sama tersedia untuk konteks chat (AI hanya boleh mengutip kalimat kode ini, mengikuti pola F09). Kartu berisi **paling banyak 3 baris** per hari, dipilih oleh aturan prioritas kode dari kandidat di bawah; hari biasa yang tidak memicu apa pun menampilkan satu baris netral atau tidak ada kartu sama sekali (kartu yang selalu berisik akan berhenti dibaca). Setiap baris membawa label asal: `[dari literatur]` atau `[dari datamu]`, dirender sebagai teks kecil yang sopan, bukan kode.

### Kandidat A — Kehati-hatian berkendara (prioritas tertinggi)

- **Pemicu terhitung:** tidur semalam <4,0 jam (kategori tidur ekstrem proyek), ATAU tidur <5,0 jam **dan** hutang tidur F03 berada di sepertiga tertinggi riwayat user. Pemicu pertama menyala 17 dari 62 malam pada data saat ini — cukup sering untuk berguna, tidak setiap hari.
- **Contoh bunyi (label: dari literatur):** "Semalam kamu tidur 3,4 jam. Dalam studi kecelakaan populasi besar, tidur di bawah 4 jam berhubungan dengan risiko menjadi penyebab kecelakaan belasan kali lebih tinggi. Bila harus berkendara jauh hari ini, pertimbangkan berangkat setelah tidur siang singkat, bergantian menyetir, atau menunda perjalanan yang tidak mendesak."
- **Yang tidak boleh dikatakan:** "kamu tidak aman menyetir" sebagai vonis, atau "kamu aman" pada hari lain. Aplikasi memberi informasi risiko dan pilihan, bukan izin atau larangan berkendara.
- **Tempat tampil:** kartu pagi; juga disebut ulang oleh chat bila user bertanya soal perjalanan hari itu.

### Kandidat B — Menata beban pikir: fokus, rapat berat, keputusan besar

- **Pemicu terhitung:** malam pendek (<5 jam) atau hari deviasi ganda F01 (minimal 2 sinyal memburuk), dengan prioritas di bawah A.
- **Contoh bunyi (label: dari literatur):** "Pemulihanmu semalam di bawah kebiasaanmu sendiri. Yang paling terpengaruh pada hari seperti ini adalah perhatian yang bertahan lama dan ketelitian — bukan kemampuanmu berpikir. Taruh pekerjaan yang paling menuntut fokus di awal hari, beri jeda lebih sering, dan bila ada keputusan besar yang tidak mendesak, menundanya ke besok adalah pilihan yang didukung bukti. Kopi akan membantu rasa kantuk, tetapi studi menunjukkan kualitas keputusan tetap menurun meski rasa kantuk hilang."
- **Dasar:** H1 (perhatian paling terpukul; penalaran relatif utuh — kalimatnya sengaja meyakinkan, bukan menakut-nakuti), H3 (keputusan berisiko + stimulan tidak memulihkan keputusan).
- **Tempat tampil:** kartu pagi baris kedua.

### Kandidat C — Pilihan gerak hari ini

- **Pemicu terhitung:** gabungan tidur semalam, pita HRV (aturan F09), dan beban: (i) tidur <5 jam dan beban kemarin tinggi → sarankan gerak ringan; (ii) pemulihan baik dan beban rendah → hari ini cocok untuk sesi yang lebih berat (termasuk konteks tenis Selasa dari pola personal 1.7: pada hari Selasa, ingatkan bahwa malamnya historis pendek — rencanakan sesi selesai lebih awal bila bisa).
- **Contoh bunyi (label campuran):** "Setelah malam 4,1 jam dan sesi berat kemarin, hari ini lebih cocok untuk gerak ringan — jalan santai atau peregangan. Dalam studi atlet muda, tidur kurang dari 8 jam berhubungan dengan risiko cedera yang lebih tinggi; untukmu ini kami bacakan sebagai saran kehati-hatian umum, bukan angka risikomu." / Untuk Selasa (label: dari datamu): "Hari ini Selasa — hari tenismu. Dalam datamu, malam sesudah tenis Selasa tidak pernah mencapai 5 jam (8 dari 8 kali). Bila jadwal memungkinkan, selesai lebih awal memberi malam ini peluang lebih baik."
- **Dasar:** H7/H8 (dengan caveat remaja dinyatakan terus terang seperti pada contoh), H9, P03/P07/P09/P19, pola personal 1.7.
- **Tempat tampil:** kartu pagi; versi pasca-olahraga menyambung ke Analisis Pasca-Olahraga yang sudah ada.

### Kandidat D — Jam kopi terakhir & target tidur malam ini (kartu sore)

- **Pemicu terhitung:** selalu tersedia (bukan pemicu keadaan, melainkan penunjuk waktu), dihitung dari target jam tidur malam ini. Target dihitung kode: jam bangun besok yang biasa (nilai tengah jam bangun 14 hari) dikurangi kebutuhan tidur 8 jam (config); bila hutang tidur F03 tinggi, target boleh dimajukan sampai 30 menit, tidak lebih (menghindari janji "balas dendam tidur" yang tidak didukung P05).
- **Contoh bunyi (label: dari literatur):** "Target tidur malam ini pukul 22.10 supaya dapat ±8 jam sebelum jam bangun biasamu. Kopi terakhir yang aman untuk target itu: sekitar pukul 16.00 — dalam studi terkontrol, kafein 6 jam sebelum tidur pun masih memangkas tidur lebih dari 1 jam, dan orangnya tidak menyadarinya."
- **Dasar:** K9 (Drake 2013), P05 (hutang tidur pulih bertahap, bukan semalam).
- **Tempat tampil:** kartu sore terpisah di Space (bukan kartu pagi), dan jawaban chat untuk pertanyaan "kapan sebaiknya saya tidur/kopi terakhir".

### Kandidat E — Kesabaran sosial & keluarga

- **Pemicu terhitung:** skor tidur di bawah nilai tengah personal **dan** menit terjaga di atas nilai tengah personal (malam terfragmentasi), prioritas terendah — tampil hanya bila A–C tidak memenuhi kartu.
- **Contoh bunyi (label: dari literatur):** "Tidurmu semalam terputus-putus. Studi menunjukkan sesudah malam seperti itu orang cenderung lebih mudah tersinggung dan menjaga jarak tanpa sadar. Bila ada pembicaraan sulit dengan keluarga atau rekan hari ini, memilih waktu yang lebih tenang — atau menundanya — bisa membantu. Ini bukan tentang kamu; ini efek malam yang buruk pada hampir semua orang."
- **Dasar:** H4. Kalimatnya wajib tidak menggurui dan tidak mendiagnosis suasana hati user — ia menawarkan penjelasan dan pilihan waktu.
- **Tempat tampil:** kartu pagi baris ketiga, bergiliran dengan baris konteks lain supaya tidak monoton.

### Kandidat F — Malam sesudah belajar (konteks, bukan kartu harian)

- Tidak dipicu otomatis (aplikasi tidak tahu hari belajar user). Bentuknya: baris konteks yang boleh dikutip chat bila user menyebut belajar/ujian/kerja menghafal, dan satu kalimat pada kartu sore D pada hari yang user tandai sendiri di Jurnal: "Malam ini adalah malam konsolidasi untuk yang kamu pelajari hari ini — tidur yang utuh malam ini adalah bagian dari belajarnya." Dasar: H5. Label: dari literatur.

## 2.3 Aturan kejujuran khusus ranah insight hidup

1. **Dua label yang tidak boleh tertukar.** Setiap baris insight wajib termasuk salah satu: (i) **"Berlaku umum dari literatur"** — temuan studi pada orang lain, dikutip dengan atribusi dan tanpa angka personal; atau (ii) **"Terbukti di datamu"** — pola yang lolos ambang proyek pada data user sendiri (misalnya malam tenis Selasa). Baris campuran wajib memecah kedua bagiannya dengan jelas, seperti contoh Kandidat C.
2. **Insight adalah saran, bukan fakta dan bukan vonis.** Kalimat berbentuk anjuran bersyarat ("pertimbangkan", "lebih cocok", "bisa membantu"), tidak pernah berbentuk kepastian tentang hari user ("kamu akan sulit fokus hari ini" dilarang; yang benar: "perhatian biasanya lebih rapuh pada hari seperti ini").
3. **Angka studi tidak menjadi angka personal.** Odds kecelakaan 15,1×, risiko cedera 1,7×, dan angka populasi lain tidak pernah ditempelkan ke user sebagai risikonya. Bila disebut, wajib dalam kalimat konteks umum dengan sumbernya, dan hemat (maksimal satu angka studi per baris, lebih baik tanpa angka untuk ranah sosial).
4. **Pemicu selalu terhitung dan dapat dijelaskan.** Setiap baris yang tampil harus bisa menjawab "mengapa saya melihat ini?" dengan satu kalimat data ("karena tidurmu semalam 3,4 jam dan HRV-mu di bawah pita kebiasaanmu") — mengikuti prinsip keteruraian F01. Tidak ada baris yang dipicu kesan model AI.
5. **Kalimat disusun kode (templat), bukan karangan model.** Mengikuti pola F09: AI chat hanya boleh mengutip kalimat yang diterbitkan pipeline; model tidak menulis insight hidup sendiri dari angka mentah.
6. **Frekuensi dibatasi.** Maksimal 3 baris per hari, prioritas tetap (keselamatan > beban pikir > gerak > sosial), dan baris yang sama tidak tampil lebih dari 2 hari berurutan tanpa pemicu yang menguat — karena keadaan user kronis, tanpa aturan ini kartu menjadi alarm permanen yang kehilangan makna.
7. **Tidak ada janji hasil.** Dilarang menjanjikan performa, keselamatan, atau perbaikan apa pun ("dengan ini kamu pasti fokus"). Yang dijanjikan hanya penyesuaian yang masuk akal menurut bukti.
8. **Nada:** singkat, setara, tidak menggurui, tidak memakai rasa bersalah. Insight yang membuat user merasa dihakimi setiap pagi bertentangan dengan tujuan produk dan dengan bukti bahwa efek-efek ini menimpa hampir semua orang.

## 2.4 Risiko & batas: ranah yang TIDAK diberi insight

1. **Kesehatan mental dan suasana hati sebagai penilaian** — TIDAK. Mengikuti penolakan F17 dan peringatan P13 (asosiasi stres Garmin dengan stres yang dirasakan mendekati nol pada kebanyakan individu): aplikasi tidak boleh menyimpulkan user sedang cemas, depresi, atau "stres berat secara psikologis" dari angka jam, dan tidak boleh memberi saran bernada terapi. Kandidat E hanya berbicara tentang *kesabaran interaksi* sebagai efek umum malam buruk, bukan tentang keadaan mental user.
2. **Vonis keselamatan berkendara** — TIDAK sebagai vonis. Aplikasi boleh menyampaikan informasi risiko populasi dan pilihan (tidur siang, bergantian, menunda), tetapi tidak menyatakan user "aman" atau "tidak aman" menyetir; keputusan akhir dan tanggung jawabnya bukan milik aplikasi kesehatan.
3. **Obat, suplemen, dan dosis apa pun** — TIDAK. Termasuk melatonin, kafein sebagai "dosis yang dianjurkan" (aturan jam terakhir di Kandidat D adalah soal *waktu berhenti*, bukan anjuran mengonsumsi), dan alkohol sebagai "penolong tidur" (bukti K11 justru sebaliknya).
4. **Angka produktivitas atau performa personal** — TIDAK. Pemodelan RAND (H6) adalah tingkat negara; mengubahnya menjadi persentase kinerja user hari ini adalah fabrikasi. Yang boleh: kalimat umum tentang menata beban (Kandidat B) tanpa angka.
5. **Keputusan keuangan, hukum, dan medis spesifik** — TIDAK sebagai nasihat isi. Yang boleh hanya anjuran umum *menunda* keputusan besar yang tidak mendesak pada hari pemulihan sangat rendah (Kandidat B); aplikasi tidak menilai keputusan itu sendiri.
6. **Ramalan cedera atau sakit personal** — TIDAK. Mengikuti F14: tidak ada "risiko cederamu hari ini tinggi" sebagai skor; Kandidat C berbicara dalam kerangka kehati-hatian umum dengan atribusi populasi remaja yang dinyatakan terbuka.
7. **Insight tentang orang lain** (pasangan, anak, rekan) — TIDAK. Data dan persetujuan hanya milik user; aplikasi tidak menyimpulkan keadaan orang lain dari data user.
8. **Kesuburan, kehamilan, dan ranah klinis lain di luar data** — TIDAK, di luar kewenangan dan di luar data proyek sepenuhnya.

Risiko lintas-ranah yang wajib dipantau bila fitur ini dibangun: (i) **kelelahan alarm** — keadaan kronis user membuat pemicu absolut menyala terus; mitigasinya aturan 2.3 butir 6 dan pemicu relatif terhadap baseline personal; (ii) **efek nocebo** — membaca "harimu akan berat" dapat membuat hari terasa berat; mitigasinya nada meyakinkan H1 (penalaran tetap utuh) dan larangan kalimat kepastian (aturan 2.3 butir 2); (iii) **Goodhart** — user mengejar "hari tanpa insight buruk" dengan mengorbankan hal lain; mitigasinya insight tidak pernah diberi skor atau target.

---

# BAGIAN 3 — Usul Teks Perubahan Piagam Agen Research & Development

Teks di bawah ini **usulan siap tempel** untuk `agents/research-development.md`, disusun mengikuti gaya dan penomoran dokumen itu. Ia tidak berlaku sebelum diterima lewat jalur DECISION_NEEDED → Human Gate dan dicatat di DECISIONS/CHANGELOG salinan pada ronde pencatatan berikutnya. Penempatan yang diusulkan: butir baru pada bagian (b) Mandat, dan butir aturan baru pada bagian (e) Rules Keras.

## 3.1 Usulan tambahan pada bagian (b) Mandat (butir 7 dan 8 baru)

> 7. Meneliti kaitan antara data kesehatan user dan faktor di luar data Garmin — termasuk faktor lingkungan dan konteks hidup seperti cuaca, kualitas udara, cahaya dan jadwal, konsumsi (kafein, alkohol, waktu makan), perjalanan, dan kejadian hidup — dengan menilai untuk setiap faktor: kekuatan bukti ilmiahnya, arah dan besar pengaruh yang dilaporkan, ketersediaan datanya bagi user (otomatis, turunan, atau isian manual), dan kecukupan data user saat ini untuk mengujinya. Hasilnya berupa peta faktor terurut nilai-harap dan rancangan insight atau fitur, bukan penerapan langsung.
>
> 8. Meneliti penerjemahan keadaan tubuh yang sudah terhitung (tidur, HRV, detak istirahat, stres, Body Battery, beban, dan pola yang lolos ambang proyek) menjadi insight hidup sehari-hari di luar ranah kesehatan — seperti keselamatan berkendara, penataan beban pikir dan keputusan, pilihan gerak, waktu konsumsi, dan interaksi sosial — lengkap dengan pemicu terhitung yang diusulkan, contoh bunyi kalimat dalam Bahasa Indonesia awam, dan batas ranah yang tidak boleh diberi insight.

## 3.2 Usulan tambahan pada bagian (e) Rules Keras (butir 11–14 baru)

> 11. Setiap klaim kaitan dalam riset faktor luar dan insight hidup wajib diberi kelas bukti yang tegas dan tidak boleh dicampur: (i) kausal terbukti — dari eksperimen terkontrol pada manusia; (ii) asosiasi konsisten — berulang pada studi observasional besar dengan arah dan dosis yang masuk akal; (iii) dugaan lemah — studi sedikit, kecil, atau bertentangan. Kelas (iii) tidak boleh menjadi dasar rekomendasi kuat, dan kelas mana pun tidak boleh ditulis dengan bahasa sebab-akibat personal ("menyebabkan", "membuat kamu") terhadap user.
>
> 12. Pola faktor luar hanya boleh diusulkan sebagai pola personal user bila lolos ambang bukti proyek pada data user sendiri (pasangan dan kelompok minimum, kekuatan peringkat, selisih praktis, dan pemeriksaan perancu yang relevan seperti jenis hari dan jadwal berulang user). Bila belum diuji atau tidak lolos, statusnya wajib ditulis apa adanya: "berlaku umum dari literatur" atau "belum terbukti di data user" — keduanya adalah hasil riset yang sah dan tidak boleh dipercantik.
>
> 13. Insight hidup sehari-hari adalah saran umum gaya hidup yang dipicu keadaan terukur, bukan fakta data, bukan diagnosis, dan bukan vonis (termasuk bukan vonis aman/tidak aman berkendara dan bukan penilaian kesehatan mental). Angka dari studi populasi tidak pernah ditempelkan sebagai risiko atau kinerja personal user. Setiap usulan insight hidup wajib menyebut pemicu terhitungnya, label asal buktinya, dan alasan bila ranah terkait termasuk yang dilarang diberi insight.
>
> 14. Riset faktor luar tidak boleh mengusulkan pengambilan data yang tidak dapat diperoleh secara jujur dan sah untuk user (termasuk proksi yang mengarang paparan, seperti menebak kebisingan atau suhu kamar dari alamat), dan tidak boleh mengusulkan pengiriman data kesehatan user ke layanan eksternal mana pun. Sumber data luar yang diusulkan wajib dicatat nama, lisensi, dan batas resolusinya, dan data konteks luar tidak pernah dicampuradukkan dengan data terukur Garmin dalam satu angka tanpa label asal.

## 3.3 Yang sengaja TIDAK diubah oleh usulan ini

- Wewenang agen tetap mengusulkan; tidak ada butir di atas yang memberi hak mengubah anchor, kontrak, skema, kalibrasi, tes, atau kode (bagian (g) tidak berubah).
- Penolakan yang sudah diputuskan tetap berlaku dan tidak dibuka kembali oleh perluasan ini: F13–F18 (termasuk deteksi penyakit F14 dan inferensi psikologis F17), lantai faktual A7, dan prinsip 3 lapis A6.
- Setiap fitur hasil riset ini yang menyentuh isian user baru (wilayah F11), sumber data baru, atau kontrak/skema tetap naik sebagai DECISION_NEEDED tersendiri per fitur, bukan sekaligus oleh perubahan piagam ini.

---

# Lampiran Teknis

## A. Register sitasi Bagian 1 (K) — status verifikasi sesi ini

Status "TERVERIFIKASI" berarti judul, penulis/jurnal, dan angka yang dikutip dibaca pada sesi ini dari halaman primer (penerbit, PubMed, PMC, atau teks jurnal). "TERVERIFIKASI SEBAGIAN" berarti identitas dan arah temuan terkonfirmasi tetapi sebagian angka berasal dari ringkasan sekunder yang membaca sumber primernya.

| Kode | Sitasi | Bukti kunci yang dipakai | Status |
|---|---|---|---|
| K1 | Minor, Bjerre-Nielsen, Jonasdottir, Lehmann, Obradovich — "Rising temperatures erode human sleep globally", *One Earth* 5:534–549 (2022), DOI 10.1016/j.oneear.2022.04.008 | >7 juta malam, 47.628 orang, 68 negara; malam >30 °C ≈ −14 menit tidur; mekanisme menunda mulai tidur; iklim panas lebih terpukul per derajat | TERVERIFIKASI (abstrak & sorotan penerbit Cell) |
| K2 | Obradovich, Migliorini, Mednick, Fowler — *Science Advances* (2017) | Anomali suhu malam +1 °C ≈ +3 malam tidur kurang per 100 orang per bulan; ±765.000 responden | TERVERIFIKASI SEBAGIAN (angka dibaca lewat ringkasan sekunder yang mengutipnya; identitas & arah terkonfirmasi) |
| K3 | "Delineating the impacts of air temperature and humidity for endurance exercise", *Experimental Physiology* (2023) | Crossover 14 peserta terlatih: detak +1 bpm/°C pada intensitas tetap; uji waktu 3,6–6% lebih lambat pada 36 °C; kelembapan menambah −3,4% | TERVERIFIKASI (abstrak jurnal dibaca; nama penulis tidak dikutip karena tidak terbaca lengkap pada salinan abstrak sesi ini) |
| K4 | Billings dkk. — "The Association of Ambient Air Pollution with Sleep Apnea: The Multi-Ethnic Study of Atherosclerosis", *Annals of the American Thoracic Society* 16(3):363–370 (2019), PMC6394120 | n=1.974; +10 ppb NO2 → OR apnea 1,39 (1,03–1,87); +5 µg/m³ PM2.5 → OR 1,60 (0,98–2,62); efisiensi tidur: nol pada model penuh | TERVERIFIKASI (teks PMC) |
| K5 | Li dkk. — "Effect of short-term exposure to particulate air pollution on heart rate variability in normal-weight and obese adults", *Environmental Health* 20:29 (2021), DOI 10.1186/s12940-021-00707-0 | 97 dewasa muda, paparan personal + Holter; arah hubungan PM2.5/BC–HRV berbeda menurut status berat badan dan jam bangun/tidur | TERVERIFIKASI (teks penerbit) |
| K6 | Smith dkk. — "Environmental Noise and Effects on Sleep: An Update to the WHO Systematic Review and Meta-Analysis", *Environmental Health Perspectives* 130(7):076001 (2022), DOI 10.1289/EHP10197; pedoman WHO Eropa 2018 (target jalan raya malam 45 dB Lnight) | OR gangguan tidur berat per +10 dB Lnight: jalan 2,52; pesawat 2,18; kereta 2,97 | TERVERIFIKASI untuk meta-analisis (abstrak ACS/EHP); angka pedoman WHO dibaca lewat ringkasan sekunder pedoman |
| K7 | Boubekri, Cheung, Reid, Wang, Zee — "Impact of windows and daylight exposure on overall health and sleep quality of office workers", *Journal of Clinical Sleep Medicine* 10(6) (2014), DOI 10.5664/jcsm.3780 | 173% lebih banyak cahaya putih; tidur +46 menit/malam; n=49, aktigrafi pada 21 — pilot kecil | TERVERIFIKASI (rilis universitas + telaah kritis sekunder yang membaca primer) |
| K8 | Wittmann, Dinich, Merrow, Roenneberg — "Social jetlag: misalignment of biological and social time", *Chronobiology International* 23(1-2):497–509 (2006), PMID 16687322 | Definisi jetlag sosial; kuesioner 501 relawan; hubungan dengan kualitas tidur & kesejahteraan | TERVERIFIKASI (abstrak PubMed) |
| K9 | Drake, Roehrs, Shambroom, Roth — "Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed", *Journal of Clinical Sleep Medicine* 9(11):1195–1200 (2013), PMID 24235903, DOI 10.5664/jcsm.3170 | 400 mg pada 0/3/6 jam sebelum tidur semuanya mengganggu; dosis 6 jam memangkas tidur >1 jam (objektif); n=12 | TERVERIFIKASI (abstrak PubMed & penerbit) |
| K10 | Pietilä, Helander, Korhonen, Myllymäki, Kujala, Lindholm — "Acute Effect of Alcohol Intake on Cardiovascular Autonomic Regulation During the First Hours of Sleep in a Large Real-World Sample of Finnish Employees", *JMIR Mental Health* 5(1):e23 (2018), PMID 29549064, DOI 10.2196/mental.9519 | n=4.098; pemulihan berbasis HRV 3 jam pertama tidur: −9,3 / −24,0 / −39,2 poin persentase untuk dosis rendah/sedang/tinggi; kebugaran tidak melindungi | TERVERIFIKASI (teks jurnal JMIR) |
| K11 | Gardiner dkk. — "The effect of alcohol on subsequent sleep in healthy adults: A systematic review and meta-analysis", *Sleep Medicine Reviews* 80:102030 (2025), PMID 39631226, DOI 10.1016/j.smrv.2024.102030 | 27 studi: REM tertunda & berkurang dosis-respons mulai ≤0,50 g/kg; latensi tidur membaik hanya ≥0,85 g/kg; total tidur/efisiensi/WASO tidak dapat disimpulkan | TERVERIFIKASI (abstrak repositori universitas penulis + ringkasan jurnal) |
| K12 | Gu dkk. — "Metabolic Effects of Late Dinner in Healthy Volunteers — A Randomized Crossover Clinical Trial", *Journal of Clinical Endocrinology & Metabolism* 105(8):2789–2802 (2020); dan Enomoto dkk., *Journal of Physiological Anthropology* 45:12 (2026) | Gu: makan 22.00 vs 18.00 → intoleransi glukosa malam, kortisol naik, arsitektur tidur tidak berubah (n=20). Enomoto: makan 1 jam vs 5 jam sebelum tidur → total tidur lebih pendek, WASO & indeks bangun lebih tinggi (n=13 perempuan) | TERVERIFIKASI (abstrak penerbit keduanya) — hasil tidur saling bertentangan, dicatat apa adanya |
| K13 | Fowler dkk. — "Greater Effect of East versus West Travel on Jet Lag, Sleep, and Team Sport Performance", *Medicine & Science in Sports & Exercise* 49(12):2548–2561 (2017), PMID 28719491; konteks: tinjauan sistematis naratif 89 studi, *Sports* 14(3):93 (2026), DOI 10.3390/sports14030093 | 8 zona waktu, 10 pria terlatih: perjalanan timur lebih buruk untuk tidur, kelelahan, motivasi, dan performa sprint/intermiten, terutama ≤72 jam | TERVERIFIKASI (abstrak PubMed & teks PMC tinjauan) |

Sitasi yang **tidak** dipakai sebagai dasar karena tidak terverifikasi sesi ini: angka-angka fisiologi tidur di ketinggian (napas periodik, penurunan tidur dalam per ketinggian tertentu) — mekanismenya pengetahuan mapan tetapi sitasi primer spesifiknya tidak dibuka sesi ini, sehingga faktor ketinggian ditolak/ditunda di 1.4 tanpa angka; ringkasan-ringkasan populer tentang alkohol dan pelacak tidur (agregat vendor, blog) — hanya dipakai sebagai petunjuk pencarian, bukan sitasi, mengikuti preseden daftar tidak-terverifikasi pada PAPER_RESEARCH_2026.

## B. Register sitasi Bagian 2 (H) — status verifikasi sesi ini

| Kode | Sitasi | Bukti kunci yang dipakai | Status |
|---|---|---|---|
| H1 | Lim & Dinges — "A Meta-Analysis of the Impact of Short-Term Sleep Deprivation on Cognitive Variables", *Psychological Bulletin* 136(3):375–389 (2010), PMID 20438143, DOI 10.1037/a0018883 | 70 artikel, 147 tes: kelalaian perhatian sederhana g = −0,776 (besar); akurasi penalaran −0,125 (tidak bermakna); perhatian adalah ranah paling terpukul | TERVERIFIKASI (teks PMC & abstrak PubMed) |
| H2 | Tefft — "Acute sleep deprivation and culpable motor vehicle crash involvement", *Sleep* 41(10) (2018), PMID 30239905, DOI 10.1093/sleep/zsy144; dan Tefft, AAA Foundation (2016), "Acute Sleep Deprivation and Risk of Motor Vehicle Crash Involvement" | 6.845 pengemudi: OR bersalah vs 7–9 jam — 6 jam 1,3; 5 jam 1,9; 4 jam 2,9; <4 jam 15,1 (IK 4,2–54,4). Laporan 2016: laju kecelakaan <4 jam 11,5× | TERVERIFIKASI (abstrak PubMed & dokumen AAA) |
| H3 | Killgore, Balkin, Wesensten — "Impaired decision making following 49 h of sleep deprivation", *Journal of Sleep Research* 15(1):7–13 (2006); Killgore, Grugle, Balkin — "Gambling when sleep deprived: Don't bet on stimulants", *Chronobiology International* 29(1):43–54 (2012), DOI 10.3109/07420528.2011.635230 | 49,5 jam tanpa tidur → pilihan IGT bergeser merugikan (n=34). Stimulan memulihkan kewaspadaan & rasa kantuk, tidak memulihkan keputusan IGT | TERVERIFIKASI (abstrak PsycNET & laman universitas penulis) |
| H4 | Ben Simon & Walker — "Sleep loss causes social withdrawal and loneliness", *Nature Communications* 9:3143 (2018), DOI 10.1038/s41467-018-05377-0 | Lab n=18 (deprivasi total): jarak sosial membesar, dinilai lebih kesepian oleh penilai buta; longitudinal daring n=138: efisiensi tidur malam-ke-malam ↔ kesepian esok hari | TERVERIFIKASI (teks Nature) |
| H5 | Diekelmann & Born — "The memory function of sleep", *Nature Reviews Neuroscience* 11(2):114–126 (2010), PMID 20046194, DOI 10.1038/nrn2762 | Tinjauan otoritatif: tidur dalam mendukung konsolidasi sistem ingatan deklaratif; REM konsolidasi sinaptik; manfaat selektif untuk ingatan relevan | TERVERIFIKASI (abstrak PubMed) |
| H6 | Hafner, Stepanek, Taylor, Troxel, van Stolk — "Why Sleep Matters — The Economic Costs of Insufficient Sleep", RAND Europe RR-1791 (2016) | Pemodelan 5 negara OECD: hari kerja hilang & kerugian PDB (AS ±1,23 juta hari/tahun; PDB 0,85–2,92%) — tingkat populasi, bukan personal | TERVERIFIKASI (dokumen RAND & ringkasannya) |
| H7 | Milewski dkk. — "Chronic Lack of Sleep is Associated with Increased Sports Injuries in Adolescent Athletes", *Journal of Pediatric Orthopedics* 34(2):129–133 (2014) | n=112 atlet remaja: tidur <8 jam → risiko cedera 1,7× | TERVERIFIKASI SEBAGIAN (dibaca lewat dua tinjauan yang mengutip angka primernya secara konsisten) |
| H8 | von Rosen, Frohm, Kottorp, Fridén, Heijne — *Scandinavian Journal of Medicine & Science in Sports* 27(11):1364–1371 (2017) dan studi pendamping 27(12):2059–2069 (2017) | n=496: tidur <8 jam → risiko cedera baru +46%; tidur ≥8 jam hari sekolah → OR cedera 0,39 (n=340); tidur turun + beban naik → HR 2,37 | TERVERIFIKASI SEBAGIAN (dibaca lewat tinjauan JBJS Reviews & PMC yang mengutip angka primernya) |
| H9 | Mah, Mah, Kezirian, Dement — "The Effects of Sleep Extension on the Athletic Performance of Collegiate Basketball Players", *Sleep* 34(7):943–950 (2011), PMID 21731144 | n=11: tidur +110,9 menit/malam selama 5–7 pekan → sprint 16,2→15,5 dtk; lemparan bebas +9%; tiga angka +9,2%; PVT & suasana hati membaik | TERVERIFIKASI (abstrak PubMed) |

## C. Catatan data & keterbatasan riset ini

1. **Kecukupan statistik faktor luar.** Dengan 62 hari, uji korelasi peringkat dua variabel kontinu (misalnya suhu malam vs durasi tidur) memenuhi syarat pasangan minimum proyek, tetapi daya ujinya terbatas untuk efek kecil: efek suhu per malam pada K1 memang kecil per malam (±belasan menit pada malam terpanas), jadi hasil "tidak lolos ambang" adalah keluaran yang sangat mungkin dan harus diterima sebagai jawaban, bukan kegagalan. Faktor berkategori (alkohol) bergantung sepenuhnya pada kepatuhan isian.
2. **Perancu yang sudah dikenal di data user** dan wajib dikendalikan pada uji faktor luar mana pun: malam tenis Selasa (jadwal tetap), jenis hari, musim hujan yang berjalan bersamaan dengan tren membaiknya sinyal pemulihan user (potret Nov vs Okt pada Laporan Wawasan Pertama) — tanpa pengendalian ini, "efek cuaca" mudah menyerap "efek waktu".
3. **Jendela malam tanpa jam.** Jam tidak dipakai pada malam selepas kerja sampai menjelang tidur (pola nyata yang dinyatakan user). Ini tidak menghalangi uji faktor malam (tidur tetap tercatat), tetapi membatasi uji faktor sore (misalnya suhu jam pulang kerja terhadap stres sore) — stres Garmin sore hari memang tidak terukur pada jendela itu, konsisten dengan temuan riset Ambient Strain proyek.
4. **Yang tidak dilakukan riset ini:** tidak ada tarikan API cuaca yang benar-benar dijalankan (kelayakan dinilai dari dokumentasi dan deskripsi layanan yang dibaca sesi ini; uji tarik perdana adalah bagian dari pembangunan, bukan riset dokumen), tidak ada data user yang diolah ulang selain membaca ringkasan terbit, dan tidak ada perubahan berkas selain dokumen ini.
5. **Pemutakhiran yang disarankan:** register K/H ini digabung ke perpustakaan proyek pada ronde pencatatan berikutnya dengan penomoran paper lanjutan (sesudah P23) hanya untuk sitasi berstatus TERVERIFIKASI penuh; sitasi TERVERIFIKASI SEBAGIAN (K2, K7 sebagian, H7, H8) wajib diverifikasi ulang dari primer sebelum dijadikan dasar fitur yang berklaim angka.

---

*Akhir dokumen. Dokumen ini adalah hasil riset agen Research & Development untuk salinan Gayuh BioLab Graph; penerapannya menunggu keputusan Human Gate melalui Orchestrator, dan pencatatannya ke DECISIONS/CHANGELOG dilakukan pada ronde berikutnya agar tidak menabrak gelombang yang sedang berjalan.*
