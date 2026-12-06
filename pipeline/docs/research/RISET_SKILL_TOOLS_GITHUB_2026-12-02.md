# Riset Skill & Perkakas GitHub untuk Gayuh BioLab Graph (Salinan)

Tanggal riset: **2 Desember 2026**. Ruang lingkup: hanya proyek SALINAN Gayuh BioLab Graph — produksi Garmin tidak disentuh, dan **tidak ada satu pun kandidat yang dipasang atau dijalankan** dalam ronde ini. Pemasangan selalu keputusan user tersendiri.

## Cara riset ini dikerjakan (jujur, termasuk yang gagal)

- Rencana awal: memakai Agent Reach kanal GitHub (alat riset yang baru terpasang) untuk mencari dan membaca repo. **Kanal GitHub Agent Reach kena batas kuota (rate limit) sejak percobaan pertama** — 4 kali dicoba selama ronde ini (kueri: `python hrv analysis sleep`, `changepoint detection python`, pembacaan repo, dan `changepoint detection ruptures python`), semuanya dijawab `RATE_LIMITED` dengan sisa tunggu ±55–59 menit. Sesuai aturan pakainya, kanal tidak dipaksa dan tidak diganti-ganti jalurnya; riset dilanjutkan dengan alat pencarian web bawaan, dan **setiap angka bintang/aktivitas di bawah ini dibaca dari halaman repo GitHub itu sendiri** (tanggal pembacaan dicantumkan), bukan dari cuplikan hasil pencarian. Angka yang hanya bisa didapat dari sumber sekunder ditandai sumbernya; yang tidak bisa diverifikasi ditulis apa adanya "tidak terverifikasi".
- Satu hasil pencarian web selama riset ini ditandai sistem keamanan sebagai mencurigakan (pola sisipan perintah). Isi hasil itu **tidak dipakai sama sekali** — kandidat yang tadinya muncul dari sana (perkakas pencari kertas berbasis MCP) dibuang dari daftar dan tidak dinilai.
- Konteks proyek yang dibaca sebelum berburu: DECISIONS.md (s.d. D106-G), daftar 10 agen + perannya, FEATURE_ROADMAP.md, dan dokumen riset yang sudah ada — supaya kandidat menyasar celah nyata: (a) agen AI Engineer & Insight menguji pola dengan statistik buatan sendiri; (b) QA Mode Pengguna masih memeriksa tampilan lewat predikat DOM (kehadiran elemen), bukan tangkapan layar browser sungguhan; (c) cek aksesibilitas masih manual (hitung kontras dengan skrip sendiri); (d) pustaka kertas ilmiah diverifikasi satu per satu secara manual.

Istilah yang dipakai berulang: **bintang (stars)** = jumlah pengguna GitHub yang menandai repo sebagai favorit, ukuran kasar popularitas. **Lisensi** = izin hukum memakai kode. **HRV** = variabilitas detak jantung (jeda antar detak; makin tinggi umumnya makin pulih). **Titik perubahan (change point)** = momen ketika pola data bergeser menetap, mis. HRV turun bertahan sesudah periode berat.

---

## Kelompok 1 — Sains & Analitik Kesehatan

Ringkasan: celah nyata kita ada dua — mendeteksi *pergeseran pola yang menetap* (bukan sekadar korelasi dua seri) dan memperkuat *disiplin statistik* saat menerbitkan pola (selang kepercayaan, ukuran efek, koreksi uji berganda). Dua kandidat menutup persis celah itu (ruptures + pingouin). NeuroKit2 kuat tetapi bekerja pada data mentah sinyal detak, sedangkan pipeline kita kebanyakan menyimpan ringkasan malam dari Garmin — manfaatnya selektif. YASA dirancang untuk data EEG laboratorium tidur; data tahap tidur Garmin terlalu ringkas untuk sebagian besar fungsinya.

### 1.1 ruptures — deteksi titik perubahan pada deret waktu
- Repo: https://github.com/deepcharles/ruptures — **2.128 bintang**, 13 rilis (terakhir 1.1.10, Sep 2025), halaman repo dibaca 2026-12-02. Lisensi: **BSD-2-Clause** (longgar, aman dipakai).
- Membantu apa: menemukan momen pergeseran pola pada seri HRV, detak istirahat, dan durasi tidur — mis. "sejak kapan HRV menetap lebih rendah?" Untuk agen **AI Engineer & Insight** dan **R&D** saat menguji hipotesis pola baru; melengkapi blok penghubung kejadian yang sekarang hanya berpasangan hari-ke-hari.
- Biaya integrasi: **ringan** — pustaka Python murni, satu fungsi atas seri yang sudah ada di basis data kita; tidak mengubah skema.
- Risiko: rendah. Ketergantungan pihak ketiga kecil dan stabil (paper Truong et al. 2020). Pemasangan lewat pip standar, bukan pola ambil-lalu-jalankan.
- **Putusan: UJI COBA** (kandidat terkuat kelompok ini) — uji luring pada seri salinan: apakah ia menemukan pergeseran yang sudah kita kenal, mis. tren langkah/HRV Oktober→November.

### 1.2 pingouin — statistik korelasi yang lebih jujur
- Repo: https://github.com/raphaelvallat/pingouin — **1.950 bintang**, 43 rilis, halaman repo dibaca 2026-12-02. Lisensi: **GPL-3.0** (lisensi "copyleft": kode turunan yang *disebarluaskan* wajib dibuka juga; proyek ini pribadi dan tidak disebar, jadi dampak praktisnya kecil — tetap dicatat).
- Membantu apa: korelasi lengkap dengan selang kepercayaan 95%, ukuran efek, dan koreksi uji berganda (FDR — penyaring agar pola "lolos" bukan kebetulan karena banyak diuji). Untuk **AI Engineer & Insight** + **Verification Gate**: memperkuat ambang terbit pola yang sekarang bertumpu pada koefisien + jumlah data saja.
- Biaya integrasi: **ringan–sedang** — mengganti/menambah perhitungan pada skrip wawasan; ambang terbit proyek tetap yang memerintah, pingouin hanya memberi angka yang lebih lengkap.
- Risiko: lisensi GPL-3.0 di atas; selain itu rendah.
- **Putusan: UJI COBA** — hitung ulang 3 pola yang sudah terbit dan bandingkan kesimpulannya.

### 1.3 NeuroKit2 — kotak peralatan sinyal tubuh
- Repo: https://github.com/neuropsychology/NeuroKit — **2.446 bintang**, 32 rilis, 6.388 commit, halaman repo dibaca 2026-12-02. Lisensi: **MIT** (paling longgar).
- Membantu apa: perhitungan HRV lengkap (RMSSD, SDNN, rasio frekuensi, Poincaré, entropi) dan variabilitas napas dari seri detak mentah. Untuk **Computation**/**AI Engineer & Insight** *bila* analisis seri mentah diperluas (kita memang menyimpan ±32.740 bacaan detak hasil isi ulang Gelombang 3).
- Biaya integrasi: **sedang** — butuh seri puncak detak/RR yang rapi; sebagian besar pipa kita bekerja pada agregat malam Garmin, jadi hanya titik tertentu yang diuntungkan.
- Risiko: rendah; proyek akademik aktif (Makowski et al. 2021).
- **Putusan: UJI COBA terbatas** — hanya untuk analisis seri mentah tertentu, bukan pengganti perhitungan agregat yang sudah terkalibrasi.

### 1.4 YASA — analisis tidur tingkat laboratorium
- Repo: https://github.com/raphaelvallat/yasa — **603 bintang**, 25 rilis (v0.8.0, Okt 2026), halaman repo dibaca 2026-12-02. Lisensi: **BSD-3-Clause**.
- Membantu apa: statistik hipnogram (grafik tahap tidur semalam: transisi antar tahap, efisiensi) dan kerangka menilai alat pakai vs PSG (alat ukur tidur klinis) menurut Menghini et al. 2021. Untuk **R&D** sebagai rujukan metode menilai kualitas tahap tidur Garmin.
- Biaya integrasi: **sedang–berat** — dirancang untuk EEG/PSG; data tahap Garmin kita ringkasan, jadi sebagian besar fungsi tidak terpakai.
- Risiko: rendah sebagai rujukan; manfaat langsung kecil.
- **Putusan: PANTAU** — simpan sebagai rujukan metode; nilai lagi bila suatu hari ada ekspor seri tahap tidur per epoch.

Catatan kelompok: perkakas HRV baru bernama fast_hrv (repo dibuat Jan 2026, klaim kecepatan besar) sengaja **dilewati** — terlalu muda, belum teruji komunitas.

---

## Kelompok 2 — Data Garmin & Format Aktivitas

Ringkasan: jalur resmi kita (API Personal Garmin) sudah jalan dan terkalibrasi; kelompok ini dinilai ketat — nilai tambah harus jelas. Hasilnya: satu parser FIT yang sehat sebagai alat bantu luring, dan dua kandidat yang justru **bertubrukan dengan aturan proyek** (kredensial tersimpan teks polos; jalur tidak resmi) sehingga dilewati sebagai alat.

### 2.1 fitdecode — pembaca berkas FIT secara luring
- Repo: https://github.com/polyvertex/fitdecode — **±220 bintang** (daftar awesome-garmin yang diperbarui otomatis dari API GitHub, dibaca ±Nov 2026), rilis terakhir 0.11.0 (6 Agu 2025). Lisensi: **MIT**.
- Membantu apa: membaca berkas `.FIT` (format rekaman asli jam Garmin) tanpa internet — berguna *hanya bila* suatu hari kita menambang ekspor akun Garmin (unduhan ZIP berisi FIT semua aktivitas) untuk rincian lama yang tidak tersimpan, mis. 21 aktivitas lama tanpa zona detak. Untuk agen **Data Ingestion**.
- Biaya integrasi: **ringan** — pustaka Python murni, penerus terawat dari fitparse yang sudah dorman sejak 2020 (fitparse sendiri tidak dipilih).
- Risiko: rendah; tidak menyentuh kredensial sama sekali karena bekerja pada berkas lokal.
- **Putusan: UJI COBA bersyarat** — hanya dipakai bila keputusan ambil-ulang rincian lama/esekusi ekspor akun disetujui; bukan kebutuhan hari ini.

### 2.2 GarminDB — pengunduh Garmin ke SQLite pihak ketiga
- Repo: https://github.com/tcgoetz/GarminDB — **3.368 bintang**, 54 rilis, halaman repo dibaca 2026-12-02. Lisensi: **GPL-2.0**.
- Membantu apa (di atas kertas): mengunduh data Garmin Connect dan menyusun SQLite + ringkasan harian/mingguan/bulanan.
- Mengapa tidak: (1) README-nya sendiri memerintahkan menyimpan **nama pengguna + kata sandi Garmin dalam berkas JSON teks polos** (`~/.GarminDb/GarminConnectConfig.json`) — melanggar aturan proyek bahwa kredensial tidak boleh tersimpan seperti itu; (2) jalurnya mengikis halaman Garmin Connect (tidak resmi), sedangkan kita sudah memakai API resmi; (3) akan menduplikasi basis data yang sudah terkalibrasi.
- **Putusan: LEWATI** sebagai alat. Boleh sesekali dibaca sebagai rujukan ide skema tabel ringkasan, tanpa memasang.

### 2.3 python-garminconnect — pembungkus API Garmin tidak resmi
- Repo: https://github.com/cyberjunky/python-garminconnect — **3.249 bintang** (daftar awesome-garmin dari API GitHub, ±Nov 2026). Lisensi: **tidak terverifikasi** pada ronde ini.
- Membantu apa (di atas kertas): akses baca/tulis Garmin Connect lewat API web tidak resmi.
- Mengapa tidak: jalur tidak resmi + penanganan token/kredensial di luar pola resmi proyek; API Personal resmi kita sudah mencakup kebutuhan dan terverifikasi. Menambah jalur kedua hanya menambah permukaan risiko akun.
- **Putusan: LEWATI** sebagai alat; **PANTAU** sebagai rujukan darurat bila API resmi suatu hari berubah.

---

## Kelompok 3 — Visualisasi & UI

Ringkasan: tumpukan Space kita HTML/Tailwind dengan grafik gambar sendiri; overhaul Glass/OLED baru selesai dengan bukti kontras terhitung skrip. Celah yang tersisa: cek aksesibilitas masih setengah manual, dan grafik belum butuh pustaka baru. Jadi kelompok ini satu adopsi ringan (axe-core) dan satu pantau (uPlot).

### 3.1 axe-core — mesin uji aksesibilitas otomatis
- Repo: https://github.com/dequelabs/axe-core — **7.948 bintang**, 105 rilis, halaman repo dibaca 2026-12-02. Lisensi: **MPL-2.0** (boleh dipakai sebagai pustaka; kewajiban lisensi hanya bila mengubah berkasnya).
- Membantu apa: memindai halaman dan melaporkan pelanggaran aturan aksesibilitas WCAG (panduan resmi web untuk pengguna berkebutuhan khusus) — menurut README-nya sendiri rata-rata **±57% masalah WCAG tertangkap otomatis**. Untuk agen **Frontend QA UI/UX**: melengkapi hitung kontras manual kita dengan cek label, peran ARIA, dan struktur yang terlewat mata.
- Biaya integrasi: **ringan** — satu berkas JavaScript yang dijalankan pada halaman saat lintasan QA; tidak mengubah Space.
- Risiko: rendah; dipelihara Deque Systems (vendor aksesibilitas), rilis minor tiap 3–5 bulan.
- **Putusan: ADOPSI** — kandidat termurah-manfaat di kelompok ini; tetap pasangan Mode Pengguna manusiawi, bukan pengganti (43% sisanya memang tidak bisa otomatis).

### 3.2 uPlot — pustaka grafik deret waktu kecil & cepat
- Repo: https://github.com/leeoniya/uPlot — bintang **tidak terverifikasi** pada ronde ini; lisensi **MIT** dan aktivitas terakhir 26 Nov 2026 menurut indeks ecosyste.ms; rilis terakhir 1.6.32 berumur >1 tahun.
- Membantu apa: menggambar grafik garis deret waktu (HRV, langkah) sangat cepat dengan ukuran berkas kecil. Untuk pembangunan Space *bila* grafik gambar-sendiri mulai terasa berat.
- Biaya integrasi: **sedang** — mengganti perender grafik berarti menyentuh banyak kartu dan kontrak tes tampilan.
- Risiko: catatan keamanan pada indeks paket (kerentanan *prototype pollution* — celah polusi prototipe JavaScript — pada paket npm-nya) dan irama rilis lambat.
- **Putusan: PANTAU** — belum ada kebutuhan yang memaksa; grafik sekarang lulus QA.

---

## Kelompok 4 — Orkestrasi & Memori Agen

Ringkasan: sistem 10 agen kita berjalan sebagai piagam + dokumen + protokol pesan di atas Muse, dengan graph.yaml sebagai definisi. Kerangka orkestrasi kode (LangGraph) dan lapisan memori (Mem0) adalah *cermin konsep* yang bagus untuk dipelajari, tetapi memindahkan runtime ke sana berarti membangun ulang mesin yang sudah bekerja — biaya berat, manfaat belum terbukti untuk skala proyek ini. Keduanya dipantau, bukan diadopsi.

### 4.1 LangGraph — kerangka agen berbasis graf dari LangChain
- Repo: https://github.com/langchain-ai/langgraph — **45.683 bintang**, 611 rilis, halaman repo dibaca 2026-12-02. Lisensi: **MIT**.
- Membantu apa: menjalankan alur agen sebagai graf berstatus dengan jeda manusia-di-tengah (human-in-the-loop — persis pola Human Gate kita) dan eksekusi tahan gagal. Untuk **Orchestrator** sebagai *rujukan desain* Fase runtime berikutnya.
- Biaya integrasi: **berat** — runtime Python baru, model & kunci API sendiri, dan migrasi 10 piagam agen; bertabrakan dengan keputusan proyek bahwa chat tetap pada AI bawaan Muse.
- Risiko: ketergantungan ekosistem besar yang bergerak cepat.
- **Putusan: PANTAU** — pelajari polanya (status graf, gerbang manusia) untuk memperkaya graph.yaml kita; jangan migrasikan runtime.

### 4.2 Mem0 — lapisan memori untuk agen
- Repo: https://github.com/mem0ai/mem0 — **69.908 bintang**, 416 rilis, halaman repo dibaca 2026-12-02. Lisensi: **Apache-2.0**.
- Membantu apa: menyimpan & memanggil kembali ingatan lintas sesi untuk agen. Untuk konteks kita: sistem ingatan Muse yang sekarang sudah menjalankan peran itu, dan data kesehatan user sensitif untuk diserahkan ke layanan memori awan (Mem0 menawarkan awan + kunci API; mode mandiri ada tetapi berat dirawat).
- Biaya integrasi: **sedang–berat**; risiko: data keluar mesin bila memakai awannya — tidak sejalan dengan kehati-hatian proyek.
- **Putusan: PANTAU** — konsep penarikan ingatan bertanggalnya menarik untuk ditiru secara lokal suatu hari; bukan untuk dipasang sekarang.

---

## Kelompok 5 — QA & Pengujian

Ringkasan: ini celah paling nyata. Panel QA Space kita memeriksa *kehadiran elemen* dan menjalankan klik lewat delegasi yang sama, tetapi tidak pernah membandingkan *gambar hasil render* antar versi — persis pekerjaan Playwright. BackstopJS yang dulu populer ternyata sudah tidur sejak 2024, jadi Playwright (yang juga punya uji tangkapan layar bawaan) adalah satu-satunya rekomendasi kelompok ini — dan rekomendasi teratas seluruh riset.

### 5.1 Playwright — uji browser sungguhan + regresi tangkapan layar
- Repo: https://github.com/microsoft/playwright — **101.548 bintang**, 171 rilis, halaman repo dibaca 2026-12-02. Lisensi: **Apache-2.0**. Dipelihara Microsoft, sangat aktif.
- Membantu apa: (1) *regresi visual* — membandingkan tangkapan layar Dashboard/tab lain sebelum vs sesudah perubahan UI (seperti overhaul Glass kemarin) piksel demi piksel dengan ambang & penutup area dinamis; (2) *uji interaksi nyata* di browser sungguhan — klik saklar Tren 7/14 hari, buka detail aktivitas, kirim chat uji — pada lebar desktop dan HP 390px. Untuk agen **Frontend QA UI/UX** (Mandat Mode Pengguna) dan gerbang sebelum Space dimuat ulang.
- Biaya integrasi: **sedang** — perlu memasang Node + peramban Chromium (unduhan besar tetapi jalur pemasangan paket standar npm, bukan pola ambil-berkas-lalu-jalankan); skrip uji ditulis sekali lalu dipakai tiap ronde.
- Risiko: rendah–sedang: ukuran unduhan peramban dan kebutuhan membekukan animasi gradien saat memotret (dokumentasinya sendiri menyediakan opsi mematikan animasi agar potret tidak goyang/flaky).
- **Putusan: ADOPSI** — dampak paling langsung ke kualitas: mengubah "Mode Pengguna" dari cerita lintasan menjadi bukti gambar yang bisa dibandingkan tiap perubahan.

### 5.2 BackstopJS — uji regresi visual generasi lama
- Repo: https://github.com/garris/BackstopJS — **7.177 bintang**; menurut katalog riset pihak ketiga yang membaca API GitHub (diamati 2026-08-27), **tidak ada dorongan kode sejak 2024-09-07** — efektif tidak terawat. Lisensi: tidak terverifikasi pada ronde ini.
- **Putusan: LEWATI** — fungsinya sudah tercakup Playwright yang hidup; memasang alat tidur menambah risiko keamanan rantai pasok.

---

## Kelompok 6 — Riset & Literatur

Ringkasan: Agent Reach sudah menutup YouTube/GitHub/V2EX tanpa login; celah yang belum tertutup adalah *pencarian & verifikasi kertas ilmiah terprogram* (pustaka kertas kita, 23 kertas terverifikasi, selama ini dicek manual). OpenAlex lewat pyalex menutup celah itu. Satu kandidat lain dari kelompok ini dibuang di tengah jalan karena hasil pencariannya ditandai sistem keamanan (lihat catatan metode) — tidak dinilai, tidak dipakai.

### 6.1 pyalex — klien Python untuk OpenAlex
- Repo: https://github.com/J535D165/pyalex — **433 bintang**, diperbarui 5 Okt 2026 (indeks GitHub/shadowgraph, dibaca 2026-12-02); katalog skill tinjauan literatur (metadata disegarkan dari API GitHub 2026-10-19) mencatat lisensi **MIT**.
- Membantu apa: mencari & memeriksa metadata ratusan juta kertas di OpenAlex (basis data ilmiah terbuka) dari skrip — memverifikasi sitasi, mencari kertas HRV/tidur/olahraga baru, dan memeriksa klaim "kertas ini ada" secara terprogram. Untuk agen **R&D** dan pemeliharaan PAPER_RESEARCH_2026.md (aturan proyek: sitasi tak terverifikasi dilarang jadi dasar fitur — alat ini membuat verifikasi jauh lebih cepat).
- Biaya integrasi: **ringan** — pustaka tipis di atas API resmi OpenAlex. Catatan: sejak Feb 2026 OpenAlex mewajibkan kunci API (gratis) — kunci disimpan lewat jalur kredensial aman proyek, bukan di kode/log.
- Risiko: rendah; bergantung pada layanan OpenAlex (gratis, akademik).
- **Putusan: UJI COBA** — mulai dari memverifikasi ulang 23 kertas pustaka kita secara otomatis.

### 6.2 lit-review-agent-tools — katalog perkakas tinjauan literatur untuk agen
- Repo: https://github.com/brycewang-stanford/lit-review-agent-tools — bintang **tidak terverifikasi** pada ronde ini; katalognya disegarkan otomatis mingguan dari API GitHub (metadata terakhir terlihat 2026-10-19).
- Membantu apa: peta jalan — daftar berkomentar perkakas literatur untuk agen (termasuk pyalex di atas) saat kebutuhan riset literatur membesar.
- **Putusan: PANTAU** — dibaca sebagai katalog rujukan saja; tidak ada yang dipasang dari sini tanpa penilaian tersendiri per perkakas.

---

## Kelompok 7 — Skill Siap Pakai (format SKILL.md)

Ringkasan: dua gudang skill besar yang sah dan terawat. Keduanya memakai pola pemasangan "jalankan perintah pengunduh dari internet" (`npx skills add …`) — **pola yang sama yang membuat Agent Reach ditandai berlapis kemarin**. Karena itu putusannya bukan "pasang lewat pengunduh", melainkan **baca berkas SKILL.md-nya satu per satu, nilai, lalu salin manual** skill yang lolos ke folder custom-skills kita — persis perlakuan yang sudah terbukti aman pada UI/UX Pro Max dan Agent Reach.

### 7.1 anthropics/skills — gudang skill resmi Anthropic
- Repo: https://github.com/anthropics/skills — **±197.294 bintang** (API GitHub per 2026-11-19, dikutip artikel DEV Community yang membaca API-nya); banyak skill berlisensi **Apache-2.0** (lisensi tingkat repo tidak dilaporkan — periksa per folder skill).
- Membantu apa: contoh resmi format SKILL.md + skill yang langsung relevan: **webapp-testing** (kotak peralatan menguji aplikasi web lokal dengan Playwright — pasangan alami rekomendasi 5.1) dan skill dokumen. Untuk **Frontend QA UI/UX** dan penulis piagam agen.
- Biaya integrasi: **ringan** bila disalin manual per skill sesudah dibaca; berat bila dipasang membabi buta sebagai paket.
- Risiko: rendah dari sisi sumber (resmi), tetapi tetap: skill dapat membundel skrip yang akan dijalankan agen — wajib dibaca dulu per berkas, sesuai peringatan Anthropic sendiri.
- **Putusan: ADOPSI selektif** — mulai dari membaca & mengadaptasi pola webapp-testing ke piagam QA kita.

### 7.2 K-Dense-AI/scientific-agent-skills — 177 skill sains siap pakai
- Repo: https://github.com/K-Dense-AI/scientific-agent-skills — **59.222 bintang**, 109 rilis (terbaru v2.72.0), dibuat 2025-10-19, halaman repo dibaca 2026-12-02. Lisensi: **MIT**. Pemelihara menjalankan pemindaian keamanan LLM mingguan atas skill-skillnya (klaim repo, dicatat sebagai nilai tambah, bukan jaminan).
- Membantu apa: skill yang menyasar pekerjaan agen kita: **research-lookup** (menyusun paket bukti ilmiah terkumpul — untuk **R&D**), **systematic literature review** (tinjauan literatur sistematis lintas basis data), skill analisis statistik & deret waktu, dan skill basis data ilmiah. Sebagian besar katalognya (bioinformatika, kimia obat) tidak relevan untuk proyek ini — ambil yang relevan saja.
- Biaya integrasi: **ringan–sedang** — per skill berupa folder SKILL.md + kadang skrip; wajib audit per berkas sebelum disalin (skrip pendamping tidak otomatis ikut).
- Risiko: **pola pemasangan bakunya `npx skills add …` = mengunduh lalu menjalankan kode dari internet — DITANDAI JELAS sebagai pola berisiko** (pelajaran Agent Reach). Jalur aman: unduh sebagai arsip baca-saja, baca isinya, salin manual yang lolos. Risiko isi: skill pihak ketiga bisa menyisipkan perintah yang tidak sejalan dengan aturan proyek (mis. menyuruh memakai kunci API dengan cara yang dilarang) — aturan proyek selalu menang.
- **Putusan: UJI COBA selektif** — baca 2–3 skill paling relevan (research-lookup, systematic literature review, statistik) dan nilai terhadap piagam agen R&D kita sebelum menyalin apa pun.

---

## Tabel ringkas semua kandidat

| # | Kandidat | Kelompok | Bintang (tanggal data) | Lisensi | Biaya | Putusan |
|---|----------|----------|------------------------|---------|-------|---------|
| 1 | Playwright | QA | 101.548 (repo, 2026-12-02) | Apache-2.0 | Sedang | **ADOPSI** |
| 2 | axe-core | UI | 7.948 (repo, 2026-12-02) | MPL-2.0 | Ringan | **ADOPSI** |
| 3 | anthropics/skills | Skill | ±197.294 (API, 2026-11-19) | Apache-2.0 per skill | Ringan | **ADOPSI selektif** |
| 4 | ruptures | Sains | 2.128 (repo, 2026-12-02) | BSD-2 | Ringan | UJI COBA |
| 5 | pingouin | Sains | 1.950 (repo, 2026-12-02) | GPL-3.0 | Ringan–sedang | UJI COBA |
| 6 | pyalex | Literatur | 433 (indeks, 2026-10-05) | MIT | Ringan | UJI COBA |
| 7 | K-Dense scientific-agent-skills | Skill | 59.222 (repo, 2026-12-02) | MIT | Ringan–sedang | UJI COBA selektif ⚠️ pola pasang unduh-jalankan |
| 8 | NeuroKit2 | Sains | 2.446 (repo, 2026-12-02) | MIT | Sedang | UJI COBA terbatas |
| 9 | fitdecode | Garmin | ±220 (daftar API, ±Nov 2026) | MIT | Ringan | UJI COBA bersyarat |
| 10 | LangGraph | Orkestrasi | 45.683 (repo, 2026-12-02) | MIT | Berat | PANTAU |
| 11 | Mem0 | Orkestrasi | 69.908 (repo, 2026-12-02) | Apache-2.0 | Sedang–berat | PANTAU |
| 12 | YASA | Sains | 603 (repo, 2026-12-02) | BSD-3 | Sedang–berat | PANTAU |
| 13 | uPlot | UI | tidak terverifikasi | MIT | Sedang | PANTAU ⚠️ catatan keamanan paket |
| 14 | lit-review-agent-tools | Literatur | tidak terverifikasi | — | — | PANTAU (katalog saja) |
| 15 | GarminDB | Garmin | 3.368 (repo, 2026-12-02) | GPL-2.0 | — | **LEWATI** ⚠️ kata sandi teks polos |
| 16 | python-garminconnect | Garmin | 3.249 (daftar API, ±Nov 2026) | tidak terverifikasi | — | **LEWATI** (jalur tidak resmi) |
| 17 | BackstopJS | QA | 7.177 (katalog API, 2026-08-27) | tidak terverifikasi | — | **LEWATI** (dorman sejak 2024) |

Total 17 kandidat — disaring dari ±30 repo yang sempat terlihat selama perburuan; yang gugur di saringan awal (terlalu muda, duplikat fungsi, atau sumbernya tidak bersih) tidak dimasukkan tabel.

---

## Tiga rekomendasi teratas + urutan langkah uji coba

1. **Playwright (QA & Pengujian)** — menutup celah terbesar yang nyata: QA Mode Pengguna akhirnya punya bukti gambar & klik browser sungguhan, bukan hanya predikat elemen. Setiap overhaul UI berikutnya (pasti ada) langsung teruji regresinya.
2. **ruptures (Sains)** — kemampuan baru yang belum dimiliki agen mana pun: menemukan *kapan* pola kesehatan bergeser menetap. Murah, luring, dan langsung menyambung ke pekerjaan AI Engineer & Insight yang sedang berjalan.
3. **pingouin (Sains)** — memperkuat kejujuran statistik pola yang diterbitkan (selang kepercayaan + koreksi uji berganda), sejalan dengan prinsip proyek "angka terhitung kode, klaim boleh ditahan". Berpasangan alami dengan ruptures sebagai paket analitik.

Urutan langkah uji coba yang diusulkan (masing-masing tetap menunggu keputusan user sebelum pemasangan apa pun):
1. **ruptures** — uji luring pada salinan seri HRV/detak istirahat/tidur; lolos bila menemukan pergeseran yang konsisten dengan temuan manual kita.
2. **pingouin** — hitung ulang 3 pola terbit dengan selang kepercayaan & koreksi FDR; laporkan apakah ada kesimpulan yang berubah.
3. **Playwright** — pasang di lingkungan uji, bekukan animasi, buat garis dasar tangkapan layar 5 tab × (desktop + HP 390px) + satu skrip klik saklar Tren 7/14 hari.
4. **axe-core** — jalankan bersamaan dengan langkah 3 sebagai pemindaian aksesibilitas pada halaman yang sama.
5. **pyalex + pembacaan skill K-Dense/anthropics** — verifikasi otomatis 23 kertas pustaka; baca manual research-lookup & webapp-testing untuk diadaptasi ke piagam agen (tanpa pengunduh otomatis).

## Catatan pemakaian Agent Reach pada riset ini (eksplisit, sesuai perintah)

- Kanal: **github**. Percobaan: 4× — `github search "python hrv analysis sleep"`, `github read` (repo kandidat), `github search "changepoint detection python"`, `github search "changepoint detection ruptures python"`. **Keempatnya RATE_LIMITED** (sisa tunggu ±3.340–3.533 detik); kanal tidak dipaksa, sesuai aturan di LOCAL_NOTES.md.
- Akibatnya seluruh verifikasi repo pada dokumen ini dikerjakan dengan alat pencarian web bawaan (pembacaan langsung halaman repo GitHub). Kanal GitHub Agent Reach sendiri sudah terbukti hidup pada ronde pemasangannya (Entri 40-G); batas kuota ini batas pemakaian, bukan kerusakan.
- Kanal lain Agent Reach tidak dipakai pada riset ini.
