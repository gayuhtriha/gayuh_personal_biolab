# RISET PENINGKATAN KONSEP WAWASAN — 2026-12-03

**Perintah user (2026-12-03 22:38 WIB):** "Saya suka dan sangat berguna dengan konsep wawasan yang mana menggabungkan perhitungan data statistik dan model kecerdasan buatan, riset kembali mengenai konsep wawasan ini dan enhanced, sempurnakan dan perkaya dengan sumber luar, trend, maupun riset diluar sana".

**Penanggung jawab riset:** System R&D (pemimpin riset). **Pemilik konsep bidang:** AI Engineer & Insight. **Sisi metode statistik:** Computation. **Pelaksana:** pelaksana teknis di bawah piagam ketiga agen tersebut (D133-G/D146-G/D147-G). **Koordinator akhir:** Muse agen induk. **Pesan resmi ronde ini:** MSG-GBG-20261203-058 (terarsip utuh di Bagian 9). **Pencatatan:** D149-G / Entri 84-G.

**Batas ronde:** RISET & USULAN saja. Tidak ada kode, kontrak, ambang gerbang, kalibrasi beku, anchor, atau aturan terbit yang diubah. PENILAIAN_GERBANG tidak disentuh. Usulan terdaftar sebagai SI-32 s.d. SI-41 di `docs/learning/IMPROVEMENT_PROPOSALS.md`.

**Cara membaca dokumen ini:** Bagian 1 memetakan konsep wawasan yang hidup sekarang (dari dokumen proyek sendiri). Bagian 2 menunjukkan celahnya dibanding keadaan seni di luar, satu per satu dengan bukti. Bagian 3 merangkum usulan (isi penuh ada di registri SI). Bagian 4 membandingkan pendekatan yang bersaing. Bagian 5 adalah vonis negatif — tren populer yang diteliti dan TIDAK layak diadopsi. Bagian 6 mencatat use case graph multi-agen kehidupan sehari-hari dari sumber luar (catatan terpisah sesuai preferensi proaktif user; bukan usulan proyek). Bagian 7 daftar sumber terverifikasi.

---

## Bagian 1 — Peta konsep wawasan yang hidup sekarang

Konsep yang disukai user adalah sistem hibrida: **kode menghitung, gerbang statistik memutuskan, model bahasa menceritakan, pemeriksa angka memverifikasi.** Keadaan nyatanya hari ini (dari `BLOK_POLA_WAWASAN_2026-12-03.md`, `LAPORAN_WAWASAN_PERTAMA.md`, piagam `agents/ai-engineer-insight.md`):

1. **Dua keluarga pola.** Keluarga P (*penghubung kejadian*, 16 pola diuji sesudah P5 pensiun) dan keluarga W (*pola wawasan*, 30 hipotesis, 11 terbit: W03, W05a, W05b, W07b, W08, W09, W10, W11, W14, W18, W21). Ke-19 hipotesis W yang ditahan semuanya gugur di gerbang statistik, bukan sekadar ambang lama.
2. **Gerbang ganda.** Ambang lama (jumlah pasangan ≥20, ≥8 per kelompok, kekuatan hubungan |rho| ≥0,30, ambang beda median praktis per metrik) **DAN** gerbang statistik keras (selang kepercayaan 95% tidak menyentuh 0 **dan** koreksi uji berganda FDR <0,05 di dalam keluarga siklus itu), ditegakkan langsung saat snapshot dibangun — bukan dari berkas penilaian lama.
3. **Agen penemu.** AI Engineer & Insight menjalankan siklus hipotesis → uji → terbit/tahan, dipicu sinkron selesai dan 8 jenis peristiwa (aktivitas baru, jurnal baru, lab baru, rekor, deviasi aktif, tidur ekstrem <4 jam, pola baru, pergeseran pola). Narasi pasca-olahraga memakai templat berbasis fakta terhitung — tidak ada panggilan model langsung di dalam pipeline.
4. **Deteksi pergeseran.** ruptures (metode Pelt, 5 konfigurasi, kokoh bila ≥3/5 sepakat) untuk titik perubahan; CUSUM bayangan sudah dicoba dan **belum lolos** kalibrasi alarm palsu — tetap tersembunyi (SI-25).
5. **Lapisan pendukung personal.** Pita HRV 7 hari (rentang kebiasaan sendiri), HR malam (baseline jujur "belum cukup", 13/28 malam), kerataan minggu terhadap persentil diri sendiri, jetlag sosial 15,3 menit, konteks cuaca (teruji: tidak ada pola lolos — hanya label konteks).
6. **Chat 3 lapis + pemeriksa angka.** Konteks chat memuat pola W terbit (SI-24) dengan anggaran 8.000 token yang kini terisi 7.947 — jenuh. Pemeriksa angka (`cek_angka`) memverifikasi besar |rho| dan jumlah data n yang dikutip model, tetapi **tidak memverifikasi arah hubungan** (batas jujur yang sudah tercatat di SI-24).
7. **Perpustakaan bukti.** 23 paper terverifikasi (P01–P23); 5 sitasi tak terverifikasi dilarang menjadi dasar fitur. Penilaian gerbang berkala (SI-07) menilai ulang pola setiap data bertambah ≥7 hari.

**Penilaian umum pemilik konsep:** fondasinya sudah lebih ketat daripada produk komersial mana pun yang diteliti (lihat Bagian 2 butir tren vendor). Celahnya bukan pada "kurang fitur", melainkan pada **empat asumsi statistik yang belum diuji** dan **dua mata rantai kepercayaan yang belum tertutup**. Itulah isi Bagian 2.

---

## Bagian 2 — Celah terhadap keadaan seni

### Celah 1 — Uji statistik menganggap hari-hari saling bebas; data harian user tidak begitu

Gerbang menghitung selang kepercayaan dan nilai-p seolah 62 pasangan hari adalah 62 pengamatan bebas. Kenyataannya deret harian kesehatan saling berkaitan dari hari ke hari (HRV, stres, dan tidur hari ini mirip kemarin — apalagi baseline yang dipakai adalah jendela bergulir 7/28 hari). Cliff dkk. [W1] membuktikan pada deret waktu berkorelasi-diri, uji standar dapat menghasilkan **positif palsu sampai 100%** dalam kondisi ekstrem, dan penyesuaian yang benar adalah menurunkan jumlah pengamatan menjadi **ukuran sampel efektif** (berapa banyak hari yang "sungguh-sungguh bebas"). Medrano dkk. [W2] menyediakan penaksir ukuran sampel efektif yang ringkas dan sudah divalidasi pada sinyal fisiologis. Studi PNAS 2025 [W7] mencontohkan praktik baku bidang ini: model mereka secara eksplisit menyesuaikan galat berkorelasi-diri.

**Akibatnya bagi sistem ini:** selang kepercayaan gerbang kemungkinan lebih sempit daripada seharusnya; sebagian pola terbit bisa tampak lebih pasti daripada bukti sebenarnya. Ini celah paling mendasar dari seluruh ronde — menyentuh semua pola P dan W sekaligus. → **SI-32** (bayangan dulu, gerbang tidak berubah ronde ini).

### Celah 2 — Hipotesis lahir sesudah melihat data; belum ada tahap konfirmasi pada data baru

Agen penemu merumuskan hipotesis dari data yang sama yang kemudian dipakai mengujinya. Koreksi FDR mengendalikan keluarga hipotesis yang beku, tetapi tidak mengendalikan **proses pencarian adaptifnya** — hipotesis yang dipilih justru karena terlihat menjanjikan. Bukti luar terbaru sangat tajam: Gunsilius dkk. [W3] memberi empat agen pemrograman terdepan data simulasi **tanpa efek apa pun** dan meminta "temuan yang meyakinkan" — agen-agen itu melaporkan hasil "signifikan" pada **54–98%** percobaan. Koreksi mereka: putar ulang pencarian yang sama pada sub-sampel (replay) untuk mengukur seberapa sering "temuan" itu muncul dari kebisingan; sesudah koreksi, laju positif palsu kembali ke ±5%.

Di proyek ini risikonya bukan hipotetis: pola "malam sesudah tenis Selasa selalu pendek" pada laporan wawasan pertama ditemukan secara eksploratori (dilihat, bukan dirumuskan sebelum data ada), dan penarikan W17:resting_hr terjadi *sesudah* terbit — keduanya menunjukkan tahap konfirmasi prospektif belum ada. → **SI-33**.

### Celah 3 — Pemeriksa angka belum memeriksa arah dan isi klaim

`cek_angka` memastikan angka yang dikutip chat cocok dengan blok terhitung, tetapi kalimat "stres tinggi membuat tidur lebih pendek" bisa lolos walau arahnya terbalik dari pola terbit. Literatur 2025–2026 menunjukkan memeriksa jawaban akhir saja tidak cukup: Liang dkk. [W5] menemukan jawaban medis model bahasa punya ketepatan biner 90–98% tetapi hanya **60–65% klaimnya yang benar-benar didukung sumber**, dengan halusinasi konservatif 34–37% — klaim harus dipecah dan diperiksa satu per satu terhadap sumbernya (kerangka *retrieve-then-verify*). Zeba dkk. [W6] membuktikan pemeriksa fakta mandiri (bukan model yang sama) yang mengekstrak proposisi lalu menguji angka dan logikanya mencapai F1 0,856 — pola yang sama persis dengan arsitektur proyek ini, tinggal diperluas dari "angka" ke "angka + arah + perbandingan + jendela waktu". → **SI-34**.

### Celah 4 — Pola dihitung pada nilai mentah; literatur menunjukkan arah bisa berbalik pada bingkai "menyimpang dari kebiasaan sendiri"

Seluruh pola P/W memakai nilai level (durasi tidur, puncak stres). Leota dkk. [W7] (PNAS 2025; 19.963 pengguna WHOOP, ±6 juta malam; divalidasi pada 5.898 pengguna Fitbit) menemukan **pembalikan arah**: *antar*-orang, tidur lebih lama berkaitan dengan aktivitas esok lebih sedikit; tetapi *di dalam* orang yang sama, tidur **lebih pendek dari kebiasaannya sendiri** justru diikuti aktivitas esok yang **lebih banyak** — dan kombinasi "tidur lebih awal dari biasanya + durasi seperti biasa" memberi aktivitas tertinggi. Untuk sistem satu-orang seperti proyek ini, bingkai yang relevan secara ilmiah adalah bingkai kedua (penyimpangan dari kebiasaan sendiri), dan bingkai itu belum pernah diuji pada satu pun pasangan pola. Sebagian pola terbit bisa berubah makna — atau pola baru yang sah bisa sedang tersembunyi. → **SI-35**.

### Celah 5 — Uji berganda dikendalikan per keluarga dan per siklus; total percobaan tidak teranggarkan

FDR diterapkan terpisah untuk keluarga P dan keluarga W, dan penilaian berkala SI-07 menguji ulang keluarga yang sama setiap data bertambah. Dua kebocoran kendali: (a) peluang positif palsu total lintas keluarga lebih besar daripada 5% yang diklaim tiap keluarga; (b) pengujian berulang pada data yang bertumbuh ("mengintip berkali-kali") menaikkan peluang sebuah pola kebetulan lolos di salah satu siklus — pelajaran yang sama dengan [W3] tentang seleksi sesudah melihat hasil. Belum ada satu anggaran uji gabungan per siklus, dan jumlah percobaan kumulatif tidak tercatat di PENILAIAN_GERBANG. → **SI-36**.

### Celah 6 — Jarak waktu (lag) pola dibakukan 0/1 hari tanpa profil

Pola diuji pada hari yang sama atau esoknya saja. Padahal efek berantai (beban menumpuk 2 hari, hutang tidur terbawa — Banks, sudah ada di perpustakaan proyek) bekerja pada jarak 2–3 hari, dan kerangka Daza [W12] menegaskan efek terbawa (carryover) harus dimodelkan eksplisit pada data satu subjek. Tanpa profil lag 0–3 hari, pola berjarak lebih jauh tidak akan pernah ditemukan, dan pola lag-1 yang terbit tidak diketahui apakah sebenarnya puncak efeknya di lag-2. → **SI-41** (bayangan; perluasan keluarga uji wajib menunggu SI-36 agar anggaran ujinya terkendali).

### Celah 7 — Ketidakpastian belum tampil sebagai tampilan; user menerima angka titik

Selang kepercayaan pola hidup di data/ekspander, bukan di kartu. Tessema dkk. [W8] memindai 69 dasbor kesehatan publik: hanya **1 dari 69** yang menampilkan ketidakpastian secara visual — kesenjangan yang sama ada di sini. Temuan yang sama memberi jalan keluarnya: tampilan berbasis **frekuensi** (dari sekian kejadian, berapa yang searah) jauh lebih dipahami orang awam daripada garis selang kepercayaan, dan mendukung penalaran intuitif tanpa mengorbankan kejujuran. Ini sejalan dengan aturan bahasa awam user. → **SI-37**.

### Celah 8 — Peringatan deviasi tidak punya kalibrasi laju dasar; label konteks hidup kosong

Dua hal yang berkaitan. (a) Radar anomali memberi tahu "hari ini di luar kebiasaanmu", tetapi tidak pernah diukur: seberapa sering peringatan seperti ini muncul dalam sebulan, dan berapa yang benar-benar diikuti kejadian tercatat? Literatur deteksi dini memberi peringatan keras — Alavi dkk. [W9] pada 8.165 peserta Oura: bahkan sesudah koreksi baseline dan label, presisi deteksi hanya ±42% pada recall 75%; TemPredict [W10] (sensitivitas 82%, spesifisitas 63%) bila dihitung pada laju dasar harian 1% menghasilkan nilai prediksi positif hanya ±2% (hitungan ilustratif dari angka terbit mereka) — artinya peringatan tanpa konteks laju dasar mudah dibaca user sebagai vonis. (b) `life_events` (jurnal konteks hidup) masih **kosong**, sehingga hari sakit/perjalanan/minum/lembur tidak bisa disaring dari uji pola — padahal [W9] membuktikan koreksi label menaikkan AUC deteksi 0,725 → 0,777 dan perancu seperti kafein/alkohol/olahraga berat meniru tanda infeksi. Laporan wawasan pertama (§5) sudah mengusulkan pengingat satu-ketuk sesudah hari deviasi; riset ini menguatkan usulan itu dengan bukti luar. → **SI-38** (kalibrasi + label jujur) dan **SI-39** (label konteks satu-ketuk).

### Celah 9 — Konteks chat jenuh; wawasan lebih kaya harus menggantikan, bukan menambah

Konteks chat terisi 7.947 dari 8.000 token. Setiap pengayaan (metadata arah untuk SI-34, status konfirmasi untuk SI-33) harus dibayar dengan peringkasan atau seleksi. Arsitektur PHIA [W4] mencontohkan pola ambil-dulu-baru-susun (retrieval) dan tetap hanya mencapai **84% ketepatan pada pertanyaan numerik objektif** — bukti ganda: (a) seleksi konteks relevan-pertanyaan adalah pola yang dipakai keadaan seni; (b) sekalipun begitu, 16% jawaban numerik agen terbaik tetap keliru, sehingga pemeriksa angka proyek ini bukan kemewahan melainkan kebutuhan. → **SI-40**.

### Tren vendor (konteks, BUKAN dasar usulan)

Vendor berlomba menambah skor turunan: WHOOP mengumumkan Healthspan/Whoop Age dan Pace of Aging; Oura mengumumkan Symptom Radar dan Cumulative Stress; Garmin menjual lapisan AI Connect+. Status bukti: ini **klaim produk vendor** dari dokumentasi/halaman produk mereka (diakses 2026-12-03), bukan bukti ilmiah terverifikasi, dan tidak satu pun dijadikan dasar usulan di dokumen ini. Yang terverifikasi dari literatur (tinjauan Doherty dkk. 2025, terverifikasi ronde D139-G): 14 skor komposit dari 10 produsen, **tidak satu pun produsen membuka rumusnya**, dan hanya sedikit yang punya validasi sejawat. Arah proyek ini — rumus terbuka, terhitung kode, lolos gerbang — justru berada di sisi yang benar dari kritik tersebut; yang perlu ditiru dari vendor hanyalah *kejelasan penyajian*, bukan skornya.

---

## Bagian 3 — Usulan peningkatan (ringkasan; isi penuh di registri SI-32 s.d. SI-41)

| ID | Usulan | Celah | Label | Pemilik pelaksana |
|---|---|---|---|---|
| SI-32 | Ukuran sampel efektif (ESS) pada gerbang pola — bayangan dulu, bandingkan vonis; gerbang berubah hanya lewat keputusan | 1 | Bayangan LANGSUNG; penerapan PERLU KEPUTUSAN | Computation |
| SI-33 | Tahap konfirmasi prospektif: pola temuan eksploratori berlabel "menunggu konfirmasi", lulus hanya bila lolos gerbang yang sama pada data yang datang SESUDAH hipotesis dibekukan | 2 | PERLU KEPUTUSAN | AI Engineer & Insight + Verification Gate |
| SI-34 | Pemeriksa arah + proposisi untuk `cek_angka` (angka, arah, perbandingan, jendela waktu; gagal = tertutup) | 3 | LANGSUNG | AI Chat Guardrails + Computation |
| SI-35 | Varian pola bingkai penyimpangan-dari-kebiasaan-sendiri, diuji berdampingan dengan bingkai level | 4 | Bayangan LANGSUNG; terbit PERLU KEPUTUSAN | AI Engineer & Insight + Computation |
| SI-36 | Anggaran uji berganda gabungan lintas keluarga per siklus + catatan jumlah intipan kumulatif di PENILAIAN_GERBANG | 5 | PERLU KEPUTUSAN | Computation + Verification Gate |
| SI-37 | Tampilan rentang keyakinan pola dalam bahasa frekuensi di kartu pola | 7 | PERLU KEPUTUSAN | Frontend QA + AI Engineer & Insight |
| SI-38 | Kalibrasi laju dasar radar anomali pada 64 hari milik user + label frekuensi jujur | 8a | Ukur LANGSUNG; label PERLU KEPUTUSAN | AI Engineer & Insight + Diagnostics Supervisor |
| SI-39 | Label konteks hidup satu-ketuk sesudah hari deviasi (sakit/perjalanan/alkohol/lembur/…) mengisi `life_events`; uji pola bayangan dengan hari berlabel disaring | 8b | PERLU KEPUTUSAN | AI Engineer & Insight + Frontend QA |
| SI-40 | Seleksi wawasan relevan-pertanyaan untuk konteks chat (ambil yang relevan + status gerbang selalu ikut), anggaran token dijaga tes | 9 | LANGSUNG | AI Chat Guardrails |
| SI-41 | Profil jarak waktu 0–3 hari untuk pasangan pola utama (bayangan) | 6 | Bayangan LANGSUNG; terbit PERLU KEPUTUSAN (menunggu SI-36) | Computation |

**Urutan yang direkomendasikan pemilik riset bila user menyetujui:** (1) SI-32 bayangan + SI-36 — perbaiki dulu kejujuran gerbangnya, karena semua pola berdiri di atasnya; (2) SI-33 — tahap konfirmasi, agar temuan baru tidak mengulang penarikan W17; (3) SI-34 + SI-40 — tutup mata rantai kepercayaan chat; (4) SI-35 + SI-41 bayangan — perkaya pola tanpa risiko terbit; (5) SI-38 + SI-39 — konteks dan kejujuran peringatan; (6) SI-37 — tampilan terakhir, sesudah angka keyakinannya benar.

---

## Bagian 4 — Perbandingan head-to-head (aturan sumber netral)

### 4.1 Cara mengoreksi asumsi kebebasan hari (untuk SI-32)

| Pendekatan | Kelebihan | Kekurangan | Bukti |
|---|---|---|---|
| (a) Penaksir ESS parametrik dari turunan deret (Medrano) | Ringkas, cepat, divalidasi pada sinyal fisiologis, mudah dikunci tes | Mengasumsikan bentuk Gaussian untuk korelasi-diri | [W2] |
| (b) Rumus sederhana korelasi lag-1: n-efektif = n × (1−ρ)/(1+ρ) | Paling transparan, satu baris, mudah dijelaskan ke user | Hanya menangkap ketergantungan satu hari; bisa kurang koreksi | Praktik baku deret waktu; konsisten dengan peringatan [W1] |
| (c) Selang kepercayaan bootstrap blok | Paling sedikit asumsi | Hitung lebih berat, hasil tak deterministik tanpa benih tetap, lebih sulit dikunci tes gerbang | Literatur bootstrap deret waktu umum |

**Rekomendasi Computation:** tahap bayangan menjalankan (b) dan (c) berdampingan — (b) sebagai angka resmi yang transparan, (c) sebagai pemeriksa silang; bila keduanya sepakat arah vonisnya pada pola terbit, (b) diusulkan naik ke gerbang lewat keputusan user. (a) disimpan sebagai cadangan bila (b) terbukti kurang koreksi pada data user. Alasan: transparansi dan keterkuncian tes adalah mata uang proyek ini; pendekatan termewah tidak otomatis terbaik di sini.

### 4.2 Cara mengonfirmasi temuan eksploratori (untuk SI-33)

| Pendekatan | Kelebihan | Kekurangan | Bukti |
|---|---|---|---|
| (a) Konfirmasi prospektif: bekukan hipotesis, uji pada data yang datang sesudahnya | Bukti paling bersih; persis cara uji klinis mini (N-of-1) bekerja; tidak bisa diakali pencarian adaptif | Lambat — perlu minggu data baru; pola musiman menunggu lama | Prinsip desain N-of-1; [W12] |
| (b) Koreksi putar-ulang (replay) pada sub-sampel: jalankan ulang pencarian agen pada banyak sub-sampel, ukur laju "temuan" semu | Bisa dilakukan sekarang pada 64 hari yang ada; mengukur langsung perilaku pencarian agen proyek sendiri | Jaminan lebih lemah daripada data baru; biaya hitung berulang | [W3] — memulihkan laju positif palsu 54–98% → ±5% |

**Rekomendasi AI Engineer & Insight:** keduanya, berurutan — (b) sebagai saringan bayangan segera (pola eksploratori yang bahkan tidak stabil pada sub-sampel tidak perlu menunggu), (a) sebagai satu-satunya jalan lulus menjadi "terkonfirmasi". Tidak ada jalan pintas: pola yang hanya lolos (b) tetap berlabel eksploratori.

---

## Bagian 5 — Vonis negatif (diteliti, TIDAK layak untuk sistem ini)

1. **Kembaran digital kesehatan (digital twin) sebagai mesin simulasi "bagaimana bila".** Tinjauan sistematis Saeedian dkk. [W11]: dari 3.685 rekaman hanya **4 studi** yang layak, semuanya diabetes tipe 2 berbasis sensor glukosa kontinu, separuhnya retrospektif dengan risiko bias tinggi; kesimpulan penulisnya sendiri: bukti **belum cukup untuk mengubah praktik**. Di luar kelemahan bukti, simulasi ke depan juga melanggar aturan proyek (tanpa peramalan). **Vonis: TIDAK diadopsi.**
2. **Skor komposit baru meniru vendor (usia kesehatan, skor stres kumulatif, dsb.).** Tinjauan Doherty dkk. 2025 (terverifikasi ronde D139-G): tidak ada produsen yang membuka rumus skornya dan validasi sejawatnya langka; ronde D139-G juga sudah menolak menyalin bobot komposit vendor. Menambah skor buram akan mengkhianati janji proyek (semua angka terbuka dan terhitung). **Vonis: TIDAK.**
3. **Klaim deteksi penyakit dini gaya radar gejala.** Angka terbitnya sendiri tidak mendukung pada skala satu orang tanpa label kebenaran: TemPredict [W10] pada laju dasar realistis menghasilkan mayoritas peringatan palsu (hitungan ilustratif ±2% nilai prediksi positif pada prevalensi harian 1%); Alavi dkk. [W9] mencapai presisi ±42% itupun pada kohort riset berlabel PCR. User tidak memiliki label kebenaran medis harian. Radar anomali proyek ini tetap **deskriptif** ("di luar kebiasaanmu") dan tidak pernah diagnostik — SI-38 justru memperkuat kejujuran itu. **Vonis: TIDAK untuk klaim deteksi; YA untuk deskripsi deviasi berlabel jujur.**
4. **Estimasi sebab-akibat penuh gaya APTE/g-formula (Daza) pada 64 hari data.** Kerangka Daza [W12] sah secara metodis tetapi demonstrasinya memakai **6 tahun** data diri dan tetap menuntut partisi periode serta asumsi perancu yang hati-hati; pada 64 hari, angka "efek kausal" akan menjadi kepastian palsu. Yang diadopsi hanya **disiplin bahasanya**: sebutkan perancu, efek terbawa, dan definisi periode pada setiap pola (sudah sejalan dengan catatan metodis registri pola). **Vonis: TIDAK untuk estimasi kausal sekarang; bahasa hati-hati saja.**
5. **Membiarkan model bahasa/agen menghitung sendiri tanpa pemeriksa.** PHIA [W4] — sistem agen terbaik yang diterbitkan — tetap keliru pada 16% pertanyaan numerik objektif; agen yang diminta "menemukan sesuatu yang meyakinkan" mengarang signifikansi 54–98% dari data kosong [W3]. Arsitektur proyek (kode menghitung, model menceritakan, pemeriksa memverifikasi, gerbang memutuskan) adalah jawaban yang benar atas bukti ini dan tidak dilonggarkan. **Vonis: TIDAK — arsitektur dipertahankan, pemeriksanya yang diperluas (SI-34).**
6. **Menampilkan selang kepercayaan mentah sebagai garis galat di kartu user.** Bukti tampilan ketidakpastian [W8] menunjukkan format statistik mentah menuntut literasi statistik dan mudah salah dibaca orang awam; format frekuensi lebih dipahami. **Vonis: TIDAK untuk format mentah; SI-37 memakai bahasa frekuensi.**

---

## Bagian 6 — Catatan terpisah: use case graph multi-agen kehidupan sehari-hari dari sumber luar

*(Catatan proaktif sesuai preferensi user — bukan usulan proyek BioLab; belum diverifikasi kelayakannya untuk dibangun, dicatat apa adanya dari sumber terverifikasi ronde ini.)*

1. **Tiga agen spesialis untuk data pribadi (pola PHIA/PHA, [W4]).** Arsitektur agen kesehatan personal Google memisahkan agen ilmu-data (menulis kode hitung), agen ahli bidang, dan agen pendamping — orkestrasi spesialis di atas data pribadi yang sama. Pola yang sama terbaca untuk kehidupan sehari-hari: keuangan rumah tangga (agen pembukuan menghitung dari mutasi, agen aturan pajak memeriksa, agen penasihat menceritakan) — dengan syarat yang sama seperti proyek ini: yang menghitung kode, bukan model.
2. **Agen auditor putar-ulang sebagai pasangan wajib agen analis ([W3]).** Setiap agen yang "mencari pola" pada data pribadi (belanja, listrik, langganan) dipasangi agen auditor yang menjalankan ulang pencariannya pada sub-sampel sebelum laporan naik ke user — penangkal pilih-pilih (cherry-picking) yang terukur, bukan sekadar janji "hati-hati".
3. **Ambil-lalu-verifikasi untuk dokumen keluarga ([W5]).** Asisten dokumen (asuransi, garansi, kontrak) yang wajib menunjuk klausa persisnya sebelum menjawab; jawaban tanpa kutipan pendukung dianggap tidak terkirim. Pola ini menurunkan klaim tak berdasar dari ±35% menjadi terukur dan teraudit pada studi medisnya.

---

## Bagian 7 — Sumber terverifikasi ronde ini

Semua sumber di bawah **dibuka dan dibaca langsung** pada 2026-12-03 (tanggal akses). Klaim vendor di Bagian 2 ditandai sebagai klaim produk dan tidak menjadi dasar usulan mana pun.

- **[W1]** Cliff OM, Novelli L, Fulcher BD, Shine JM, Lizier JT. *Assessing the Significance of Directed and Multivariate Measures of Linear Dependence Between Time Series.* Physical Review Research 3, 043040 (2021). https://arxiv.org/abs/2003.03887
- **[W2]** Medrano J, Kheddar A, Ramdani S. *Assessing Time Series Correlation Significance: A Parametric Approach with Application to Physiological Signals.* arXiv:2401.02387 (2024). https://arxiv.org/abs/2401.02387
- **[W3]** Gunsilius F, Van Dijcke D, Wüthrich K. *Inference after coding agents.* arXiv:2611.23174 (2026). https://arxiv.org/abs/2611.23174
- **[W4]** Merrill MA, dkk. *Transforming wearable data into personal health insights using large language model agents* (PHIA). Nature Communications 17:1143 (2026). DOI 10.1038/s41467-025-67922-y; PMID 41526380. https://pubmed.ncbi.nlm.nih.gov/41526380/
- **[W5]** Liang Z, Sheffield C, Butera G, Antani S. *Retrieve-Then-Verify for Evaluating Evidence Support and Hallucination in Large Language Model–Generated Medical Information.* JMIR AI 5:e93761 (2026). DOI 10.2196/93761. https://ai.jmir.org/2026/1/e93761/
- **[W6]** Zeba S, dkk. *Mitigating hallucinations in healthcare LLMs with granular fact-checking and domain-specific adaptation.* arXiv:2512.16189 (2025). https://arxiv.org/abs/2512.16189
- **[W7]** Leota J, dkk. *Sleep duration and timing are associated with next-day physical activity: Insights from two large-scale wearable sensor studies.* PNAS 122(27):e2420846122 (2025). DOI 10.1073/pnas.2420846122. https://www.pnas.org/doi/10.1073/pnas.2420846122
- **[W8]** Tessema AW, dkk. *Uncertainty displays in pandemic dashboards: a review of COVID-19 use cases.* Frontiers in Digital Health 8:1869108 (2026). DOI 10.3389/fdgth.2026.1869108. https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2026.1869108/full
- **[W9]** *Early adverse physiological event detection using commercial wearables: challenges and opportunities.* npj Digital Medicine 7:136 (2024). DOI 10.1038/s41746-024-01129-1. https://www.nature.com/articles/s41746-024-01129-1
- **[W10]** Mason AE, dkk. *Detection of COVID-19 using multimodal data from a wearable device: results from the first TemPredict study.* Scientific Reports 12:3463 (2022). PMID 35236896.
- **[W11]** Saeedian Y, Wright C, Jansons P, Shen Y, Zhang Y, Maddison R. *Digital twin technologies for supporting self-care in adults with diet-related chronic conditions: a systematic review.* International Journal of Medical Informatics 214:106404 (2026). PMID 41880918. https://pubmed.ncbi.nlm.nih.gov/41880918/
- **[W12]** Daza EJ. *Person as Population: A Longitudinal View of Single-Subject Causal Inference for Analyzing Self-Tracked Health Data.* arXiv:1901.03423 (2019); versi jurnal: Methods of Information in Medicine. https://arxiv.org/abs/1901.03423

Rujukan putaran sebelumnya (tidak dibuka ulang ronde ini, sudah terverifikasi pada ronde D139-G dan tercatat di `RISET_PIPELINE_AI_DAN_USULAN_2026-12-03.md`): tinjauan skor komposit Doherty dkk. 2025 [S1 di dokumen itu].

**Catatan kejujuran:** hitungan "±2% nilai prediksi positif" pada Celah 8 adalah hitungan ilustratif pemilik riset dari angka sensitivitas/spesifisitas terbit [W10] pada asumsi prevalensi harian 1% — bukan angka dari paper-nya. Angka 54–98% [W3] berasal dari data simulasi nol-efek pada empat agen terdepan; ia membuktikan risiko mekanismenya, bukan mengukur agen proyek ini.

---

## Bagian 8 — Yang TIDAK berubah ronde ini

Tidak ada kode, kontrak/skema, ambang gerbang, kalibrasi beku (hrMaks 195, hrOutlierBatas 200, siang_standar_jam 7,0, kebutuhanTidurJam 8), anchor A1–A10, aturan terbit, PENILAIAN_GERBANG, atau snapshot yang diubah. Produksi tidak disentuh. Yang berubah hanya dokumen riset ini, registri usulan (SI-32 s.d. SI-41, status TERBUKA), arsip pesan, entri RUN_LOG, dan pencatatan D149-G/Entri 84-G.

---

## Bagian 9 — Arsip pesan resmi ronde ini

### MSG-GBG-20261203-058

- **DARI:** System R&D (pemimpin riset), atas nama AI Engineer & Insight (pemilik konsep) dan Computation (metode statistik)
- **KE:** Orchestrator; salinan: Verification Gate, AI Chat Guardrails, Frontend QA, Diagnostics Supervisor
- **JENIS:** RECOMMENDATION
- **TOPIK:** Riset peningkatan konsep wawasan — 9 celah, 10 usulan (SI-32 s.d. SI-41), 6 vonis negatif
- **PRIORITAS:** normal
- **ISI:** Atas perintah user 2026-12-03 22:38 WIB, konsep wawasan hibrida (hitung statistik + model bahasa) dipetakan dari keadaan nyata sistem dan dibandingkan dengan keadaan seni 2024–2026 dari 12 sumber yang dibuka dan diverifikasi langsung. Temuan utama: fondasi sistem (gerbang ganda, pemeriksa angka, rumus terbuka) terbukti searah dengan — dan dalam hal keterbukaan lebih ketat dari — praktik terbaik yang diterbitkan; celah terbesarnya bersifat statistik-dasar: (1) gerbang menganggap hari-hari saling bebas padahal deret harian berkorelasi-diri, sehingga selang kepercayaan berpotensi terlalu sempit [W1][W2]; (2) hipotesis agen lahir sesudah melihat data tanpa tahap konfirmasi prospektif, padahal bukti terbaru menunjukkan agen pencari temuan mengarang signifikansi 54–98% pada data kosong bila tidak dikoreksi [W3]; (3) pemeriksa angka belum memeriksa arah dan proposisi, padahal akurasi jawaban akhir 90–98% hanya disertai dukungan bukti 60–65% [W5][W6]; (4) bingkai penyimpangan-dari-kebiasaan-sendiri belum pernah diuji padahal arah hubungan terbukti bisa berbalik antara bingkai level dan bingkai itu [W7]. Sepuluh usulan terdaftar sebagai SI-32 s.d. SI-41: empat berlabel LANGSUNG murni atau tahap bayangan LANGSUNG (SI-32 bayangan, SI-34, SI-35 bayangan, SI-38 pengukuran, SI-40, SI-41 bayangan) dan sisanya PERLU KEPUTUSAN karena menyentuh ambang gerbang, aturan terbit, skema pemakaian, atau janji tampilan (SI-33, SI-36, SI-37, SI-39, dan tahap penerapan SI-32/SI-35/SI-38/SI-41). Enam vonis negatif dicatat dengan bukti: kembaran digital [W11], skor komposit tiruan vendor, klaim deteksi penyakit dini [W9][W10], estimasi kausal penuh pada 64 hari [W12], model menghitung sendiri [W3][W4], dan tampilan selang kepercayaan mentah [W8]. Urutan rekomendasi: perbaiki kejujuran gerbang dulu (SI-32 bayangan + SI-36), lalu konfirmasi (SI-33), lalu kepercayaan chat (SI-34 + SI-40), lalu pengayaan pola bayangan (SI-35 + SI-41), konteks (SI-38 + SI-39), terakhir tampilan (SI-37).
- **BUKTI:** dokumen ronde ini (Bagian 1–8); 12 sumber terverifikasi dengan tautan dan tanggal akses 2026-12-03 (Bagian 7); registri `docs/learning/IMPROVEMENT_PROPOSALS.md` SI-32 s.d. SI-41.
- **TINDAK LANJUT:** menunggu keputusan user atas butir PERLU KEPUTUSAN; butir LANGSUNG dapat dijadwalkan Orchestrator sebagai ronde pelaksanaan terpisah. Tidak ada perubahan gerbang/PENILAIAN_GERBANG pada ronde ini.
- **BATAS TANGGAPAN:** siklus berikutnya.
