# Riset Ulang Kartu "Ambient Strain": Kenapa Hampir Selalu Merah/Kuning, dan Kenapa Kadang Tertulis "Tidak Dipakai" Padahal Jam Dipakai

Tanggal: 2026-12-02. Pekerjaan ini dikerjakan di salinan sistem (produksi tidak diubah), dan cara hitung yang lama **belum diganti** — dokumen ini adalah hasil riset dan uji coba cara baru di belakang layar, untuk dibaca dan diputuskan dulu.

Tim yang mengerjakan: agen perhitungan, agen data, agen riset, agen pemeriksa, dan agen pengawas tes; perbedaan pendapat di antara mereka diputuskan oleh agen pengatur (bagian 6). Semua angka di dokumen ini dihitung oleh program dari data aslimu sendiri, bukan perkiraan. Detail teknis dan rumus persis dipindah ke **Lampiran Teknis** di akhir dokumen ini agar bagian utama mudah dibaca.

## 1. Jawaban singkat

Keluhanmu benar, dan sekarang terukur. Kami menjalankan ulang cara hitung lama pada data lengkap 62 hari (1 Oktober–1 Desember 2026). Sehari dibagi empat bagian waktu (Pagi, Siang, Sore, Malam), jadi ada 248 kotak penilaian; setelah mengeluarkan kotak yang isinya olahraga tercatat, tersisa 204 kotak yang dinilai. Hasilnya: **154 dari 204 kotak (75,5%) berwarna merah atau kuning.** Dilihat per hari: **61 dari 62 hari punya minimal satu kotak merah/kuning, 33 hari punya tiga atau lebih, dan 12 hari merah/kuning di semua kotaknya.** Lebih buruk lagi, nilai hari dari cara lama ternyata tidak cocok dengan ukuran beban lain yang tidak saling terkait: hari yang disebut berat oleh cara lama tidak terbukti lebih berat menurut catatan stres Garmin sendiri. Jadi bukan harimu yang selalu berat — cara menilainya yang rusak.

Ada lima penyebab yang terbukti, dirinci di bagian 3:

1. Batas "berat" dipatok tetap untuk semua orang dan semua bagian hari, padahal baterai tubuh memang terkuras alami sepanjang hari — bagian Pagi yang panjangnya 5 jam pada hari yang sepenuhnya biasa saja sudah melewati batas "berat".
2. Batas detak jantung juga dipatok tetap, dan angkanya jatuh persis di tengah-tengah hari kerja biasa: detak jantung di siang hari kerja memang wajar naik segitu, jadi hampir semua siang hari otomatis kuning atau merah.
3. Penurunan baterai tubuh per bagian hari dihitung dari data yang terlalu jarang — baterai tubuh hanya tercatat sekitar 6 kali sehari — sehingga angka penurunannya sebagian besar adalah garis tebakan antar dua titik yang berjauhan.
4. Aturannya serba mutlak: satu data detak jantung kecil saja membuat seluruh bagian hari (3–5 jam) dianggap "teramati penuh" dan diwarnai; sebaliknya kalau datanya belum masuk, langsung tertulis "tidak dipakai". Tidak ada pilihan tengah "datanya kurang, belum bisa dinilai".
5. Penyebab langsung tulisan "tidak dipakai" padahal jam dipakai: data detak jantung rinci di server berhenti tersimpan setelah satu kali pengisian pagi — pada 1 Desember data berhenti pukul 09:18, sehingga Siang dan Sore hari itu dikira jam tidak dipakai, padahal kamu sedang bekerja memakai jam.

Cara baru yang kami usulkan dan uji (disebut v2 di dokumen ini) memperbaikinya: yang dinilai hanya menit-menit yang benar-benar teramati; waktu yang tidak teramati diberi label jujur "tidak diketahui" dan tidak ikut dinilai; tulisan "kemungkinan tidak dipakai" hanya muncul bila buktinya kuat; dan warna ditentukan dengan **membandingkan bebanmu hari itu dengan kebiasaanmu sendiri** pada bagian hari yang sama, bukan dengan batas patokan umum. Hasil uji pada 62 hari yang sama: dari 169 kotak yang datanya cukup untuk dinilai, merah+kuning turun menjadi **31,4%**; 79 kotak dinyatakan tidak diketahui atau kemungkinan tidak dipakai secara jujur; dan urutan hari berat–ringan dari cara baru cocok dengan ukuran-ukuran pembanding, sementara cara lama tidak.

## 2. Patokan dari kebiasaanmu sendiri

Kamu menyampaikan (2 Desember 2026): jam **dipakai** siang hari saat kerja dan **saat tidur**, tetapi **biasanya tidak dipakai pada malam hari setelah pulang kerja sampai menjelang tidur**. Kami memakai ini sebagai patokan untuk memeriksa apakah pendeteksi "jam dilepas" bekerja benar: pendeteksi yang benar harus menemukan waktu kosong terkumpul di malam hari, dan waktu kosong besar di jam kerja patut dicurigai sebagai kesalahan.

Hasil pemeriksaannya (dari data 62 hari):

- Waktu tanpa data detak jantung memang terkumpul persis seperti pola yang kamu ceritakan: paling banyak pada pukul 18:00–22:00 (masing-masing jam menyumbang sekitar 2.100–2.700 menit kosong selama 62 hari), jauh lebih banyak daripada jam kerja inti 08:00–15:00 (hanya sekitar 150–600 menit per jam). Rata-rata, lebih dari separuh waktu kosong harian berada di bagian Malam.
- Pada 57 dari 62 hari, data detak jantung terakhir hari itu tercatat pukul 23:58 — jam dipakai lagi menjelang tidur (waktu mulai tidurmu yang tercatat biasanya sekitar pukul 01:03, dan bangun sekitar 06:26). Cocok dengan "dipakai saat tidur".
- Ada pola kedua yang terlihat dari data (ini temuan data, bukan pernyataanmu): waktu kosong juga muncul pukul 06:00–08:00, setelah bangun sampai sekitar pukul 08:00 — masuk akal sebagai rutinitas pagi tanpa jam, misalnya mandi dan bersiap.
- Kesimpulan: **pendeteksi waktu kosongnya sendiri sebagian besar benar arah** — waktu kosong malam memang nyata dan dominan. Yang salah adalah dua hal lain: kesegaran data di server (penyebab 5), dan perlakuan terhadap bagian hari yang datanya hanya sebagian — misalnya bagian Malam yang datanya hanya ada di awal malam (sebelum jam dilepas) tetap diwarnai sebagai beban untuk seluruh 5 jamnya, dan bagian siang pada hari yang datanya kurang tetap diwarnai merah/kuning.

## 3. Lima penyebab yang terbukti

### Penyebab 1 — Batas "berat" dipatok tetap, padahal baterai tubuh memang terkuras sepanjang hari

Cara lama menilai penurunan baterai tubuh (Body Battery) dalam satu bagian hari dengan batas yang sama untuk semua bagian: turun sampai 19 poin atau lebih langsung merah. Masalahnya, baterai tubuh memang terkuras alami dari pagi sampai malam. Penurunan tengah (nilai yang paling umum) pada data 62 harimu: bagian Pagi turun **21,6 poin** — sudah melewati batas merah 19 — padahal itu hari biasa. Bagian Siang turun 10,9 poin dan Sore 10,3 poin (keduanya masuk pita kuning), Malam 5,8 poin. Akibatnya 32 dari 56 kotak Pagi yang dinilai berstatus merah hanya karena paginya panjang dan baterai tubuh terkuras seperti biasa. Cara lama sebenarnya pernah punya penyesuaian per jam, tetapi pada perubahan berikutnya penyesuaian itu dibuang dari penentuan warna dan hanya disimpan sebagai catatan sampingan.

### Penyebab 2 — Batas detak jantung jatuh persis di angka hari kerja biasa

Cara lama juga menilai selisih antara detak jantung tengah suatu bagian hari dan detak jantung istirahatmu hari itu: selisih 13–22 detak per menit berarti kuning, di atas 22 berarti merah. Pada 191 kotak yang terklasifikasi selama 62 hari, selisih yang paling umum adalah **16 detak per menit** — tepat di tengah pita kuning. Hanya 22,2% kotak yang selisihnya 12 atau kurang (di bawah pita kuning). Berjalan kaki, naik tangga, perjalanan ke kantor, dan aktivitas kantor biasa memang menaikkan detak jantung siang hari sebesar itu; itu fisiologi normal, bukan tanda beban berlebih. Dari 154 kotak merah/kuning, 66 kotak digerakkan oleh aturan detak jantung ini sendirian.

### Penyebab 3 — Penurunan baterai tubuh dihitung dari data yang terlalu jarang

Baterai tubuh intraday hanya tercatat sekitar **6 kali sehari** (contoh 16 Oktober: pukul 00:00, 06:45, 08:00, 15:57, 16:00, 23:54). Cara lama menggambar garis lurus di antara titik-titik itu dan membaca "penurunan pada bagian Siang" dari garis tersebut — padahal jarak antara dua titik yang mengapit batas bagian hari umumnya **7,1 jam** (paling jauh 12,3 jam). Jadi "penurunan baterai tubuh bagian Siang" sebenarnya adalah kemiringan garis tebakan antara titik pukul 08:00 dan 16:00. Pada 52 dari 191 kotak (27%), garis itu bahkan tidak bisa digambar, sehingga penilaian diserahkan sepenuhnya ke aturan detak jantung pada Penyebab 2.

### Penyebab 4 — Satu data kecil dianggap mewakili lima jam; tidak ada pilihan "datanya kurang"

Aturan lama bersifat mutlak dua arah. Bila ada **satu saja** data detak jantung di dalam suatu bagian hari (ditambah toleransi 6 menit di tepinya), bagian itu dianggap teramati dan diwarnai berdasarkan data yang ada, berapa pun sedikitnya. Contoh nyata 30 November, bagian Malam: data hanya ada sampai pukul 19:04 (38 data, semuanya awal malam; setelah itu jam dilepas sesuai kebiasaanmu), tetapi seluruh bagian 17:30–22:30 tetap dilabeli kuning. Sebaliknya, bila tidak ada data sama sekali, langsung tertulis "tidak dipakai" — tanpa membedakan "datanya memang tidak ada karena jam dilepas" dari "datanya belum masuk ke server" (Penyebab 5). Tidak ada kategori "teramati sebagian, belum bisa dinilai".

### Penyebab 5 — Data detak jantung di server berhenti di pagi hari (penyebab langsung "tidak dipakai padahal dipakai")

Ini temuan paling konkret. Data detak jantung rinci per menit memang diambil dari Garmin setiap sinkronisasi harian, tetapi **tidak pernah disimpan** ke tabel yang dibaca kartu ini — penyimpanan itu hanya pernah dijalankan satu kali lewat pengisian khusus. Akibatnya tabel tersebut hanya berisi dua hari: 30 November (data sampai pukul 19:04) dan 1 Desember (262 data, **berhenti pukul 09:18**, yaitu jam pengisian pagi itu dijalankan). Pada tangkapan layar yang kamu lihat, 1 Desember: bagian Pagi merah, lalu Siang dan Sore tertulis "tidak dipakai" — padahal data mentah Garmin untuk hari itu (yang tersimpan di tempat lain dan kami periksa) membuktikan jam dipakai dan merekam sepanjang hari kerja, bahkan merekam aktivitas berat di malam harinya. Jadi tulisan "tidak dipakai" hari itu murni karena data di server basi, bukan karena jam dilepas.

### Empat dugaan awal, diperiksa satu per satu

- **Dugaan: stres Garmin tidak diukur saat tubuh bergerak, dan celahnya disalahartikan sebagai jam dilepas.** Untuk sinyal stres, dugaannya **benar secara fakta** (lihat kotak fakta di bawah), tetapi **ditolak sebagai penyebab tulisan "tidak dipakai"** pada kartu ini: kartu ini tidak membaca seri stres sama sekali (seri itu memang tidak tersedia), ia membaca detak jantung — dan detak jantung justru tetap terekam rapat selama aktivitas (kepadatan data di dalam aktivitas tercatat 0,50 data per menit, lebih rapat daripada di luar aktivitas 0,36 per menit). Jadi celah detak jantung bukan disebabkan aktivitas.
- **Dugaan: ada kode khusus pada data mentah yang dibuang sehingga terlihat seperti jam dilepas.** **Ditolak sebagai penyebab utama.** Payload mentah memang memuat tanda "tidak terukur" (nilai kosong), dan pengolah lama membuangnya — tetapi jumlahnya sangat kecil: total 223 tanda selama 62 hari, umumnya hanya 3 per hari. Waktu kosong yang sesungguhnya hampir selalu berbentuk "tidak ada entri sama sekali", bukan kode khusus.
- **Dugaan: batas warna tidak disesuaikan dengan kebiasaan pribadi sehingga hari normal pun merah/kuning.** **Diterima — ini penyebab utama** (Penyebab 1 dan 2). Batas-batas itu adalah angka patokan dari awal proyek (keputusan desain 30 November 2026) dan tidak pernah sekalipun diperiksa terhadap sebaran data pemakainya sendiri.
- **Dugaan: jendela siang dan aturan hari sebagian menggelembungkan beban.** **Diterima.** Blok yang panjangnya berbeda-beda (Pagi 5 jam, Siang 3 jam) dinilai dengan batas penurunan yang sama (Penyebab 1), dan blok yang datanya hanya sebagian tetap dinilai penuh (Penyebab 4).

### Fakta penting dari Garmin sendiri

Dari halaman teknologi resmi Garmin, tanya-jawab dukungan resmi Garmin, buku manual resmi, dan makalah resmi Firstbeat (teknologi di balik stres Garmin) — semuanya kami buka dan periksa satu per satu: **stres tidak diukur selama aktivitas fisik dan olahraga terjadwal**; stres hanya disampel dari detak dan keragaman detak jantung saat tubuh beristirahat/diam; periode yang tidak bisa diukur diberi label oleh Garmin sebagai "tidak terukur" (Unmeasurable), bukan "jam dilepas"; dan Garmin mensyaratkan minimal 15 jam data stres terekam dalam sehari (bila tidur terekam) agar ringkasan keseimbangan stres harian layak ditampilkan. Artinya, celah pada data stres saat kamu bergerak adalah hal yang disengaja oleh desain Garmin — jam sedang dipakai, hanya saja stres memang tidak dihitung pada saat itu. Penjelasan lengkap dan daftar sumbernya ada di berkas pendamping `_faseB_literatur.md`.

### Data apa yang sebenarnya tersedia (dan selama ini tidak dipakai)

- **Seri detak jantung per 2 menit untuk 63 tanggal** tersimpan mentah di server (1 Oktober–2 Desember), tetapi hanya 2 hari yang pernah dimasukkan ke tabel yang dibaca kartu ini. Data inilah yang kami pakai untuk menjalankan ulang penilaian 62 hari dan untuk menguji cara baru — tanpa perlu mengambil data baru dari Garmin.
- **Rincian durasi stres dari Garmin sendiri** untuk semua 62 hari: berapa lama stresmu tergolong istirahat, rendah, sedang, tinggi, saat aktivitas, dan tidak terkategori. Ukuran ini hanya tingkat harian, tetapi jujur dan berguna sebagai pembanding: nilai tengahnya menunjukkan hanya **8,6%** dari waktu terukurmu yang tergolong stres sedang+tinggi menurut Garmin — sangat jauh dari kesan "hampir semua merah/kuning" pada kartu lama. Contoh 1 Desember (hari terberat): 17,9%; 30 November: 5,2%.
- **Lama jam benar-benar terukur saat bangun** menurut Garmin: umumnya 12–19,5 jam per hari — bukti tambahan bahwa jam hampir selalu dipakai pada jam bangun, bertentangan dengan kesan dari kartu lama. Sistem proyek sebenarnya sudah memakai angka ini untuk menilai kelengkapan data siang (hasil 62 hari: 51 hari "standar", 11 hari "sebagian", tidak ada yang "penuh"), tetapi kartu beban ini tidak memakainya sama sekali.
- Yang **tidak** tersedia: seri stres per menit (Garmin tidak menerbitkannya lewat jalur data proyek ini — sudah dibuktikan pada keputusan proyek 30 November 2026), data gerakan mentah dari sensor gerak, dan suhu kulit. Karena itu cara mendeteksi "jam dilepas" yang paling baku di buku-buku penelitian (yang memakai data gerakan mentah) tidak bisa dipakai di sini; cara baru di bagian 5 memakai bukti dari detak jantung yang ada, dengan aturan yang lebih hati-hati.

## 4. Cara-cara lain yang dipertimbangkan

- **Menilai hanya menit yang teramati, dengan bobot kenaikan detak jantung (DIPILIH).** Setiap potong 2 menit yang benar-benar ada datanya dinilai dari seberapa jauh detak jantung naik dari detak istirahatmu menuju detak maksimum terekammu (195): makin tinggi dan makin lama, makin besar bebannya. Hanya menit teramati yang dihitung; menit kosong tidak dianggap istirahat dan tidak dianggap beban. Kelebihan: halus (tidak ada lompatan zona), memakai data yang benar-benar ada. Kelemahan: kenaikan detak karena sebab apa pun ikut tertimbang, jadi perlu penjaga khusus untuk olahraga yang tidak tercatat (lihat bagian 5).
- **Warna dibanding kebiasaan sendiri (DIPILIH, pasangan cara di atas).** Warna suatu bagian hari ditentukan dengan membandingkan bebannya dengan bebanmu yang biasa pada bagian hari yang sama selama 62 hari: di sekitar kebiasaan berarti hijau, jelas di atas kebiasaan berarti kuning, jauh di atas kebiasaan berarti merah. Ini menggantikan batas patokan umum yang menjadi Penyebab 1 dan 2. Konsekuensi yang harus jujur dinyatakan: warna menjadi relatif — "merah" berarti "jauh lebih berat dari biasanya untukmu", bukan "berat menurut standar kesehatan umum".
- **Rumus beban latihan resmi dari penelitian (TRIMP).** Ada rumus terkenal untuk beban satu sesi latihan dari detak jantung. Penilaian kami: rumus itu dirumuskan untuk sesi latihan, bukan untuk beban sehari-hari di luar olahraga — memaksakannya ke seluruh hari menyalahi definisi sumbernya. Satu variannya (berbasis zona detak) juga tidak peka untuk kegiatan ringan karena hampir semua menit harian jatuh di bawah zona terendahnya. Diputuskan: tidak dipakai untuk kartu ini; rumus sesi boleh diusulkan terpisah nanti khusus untuk aktivitas olahraga tercatat.
- **Memakai rincian durasi stres Garmin sebagai angka utama.** Jujur dan sudah tersedia, tetapi itu hitungan kotak hitam Garmin yang tidak bisa kami periksa rumusnya, dan hanya ada tingkat harian (tidak per bagian hari). Dipakai sebagai pembanding pemeriksa, bukan angka utama.
- **Memperbaiki cara lama seminimal mungkin (penurunan baterai tubuh per jam).** Hanya menambal Penyebab 1; Penyebab 3 (data baterai tubuh terlalu jarang) membuat sinyalnya tetap tidak bisa dipercaya per bagian hari. Ditolak sebagai dasar utama.

## 5. Cara baru yang diusulkan (v2) dan hasil ujinya

### 5.1 Aturannya, dalam bahasa biasa

1. Sehari tetap dibagi empat bagian (Pagi, Siang, Sore, Malam), dan setiap bagian dipecah menjadi potongan-potongan 2 menit sesuai irama data Garmin. Waktu olahraga tercatat (ditambah 15 menit sebelum dan 30 menit sesudahnya) dikeluarkan dari penilaian, sama seperti cara lama.
2. Setiap potongan 2 menit digolongkan: **ada data detak**; **jam menyala tapi detak tidak terbaca** (ada tanda kosong dari Garmin — ini bukti jam dipakai, hanya bukan data beban); **tidak ada data sama sekali**; atau **dugaan olahraga yang tidak tercatat** (detak sangat tinggi sesaat, atau detak tinggi bertahan 30 menit atau lebih — pola olahraga yang lupa direkam; tenis tercatatmu sendiri berdetak rata-rata 109–124 per menit, jadi pola seperti itu di malam hari hampir pasti olahraga, bukan beban biasa).
3. Sebuah bagian hari hanya boleh diberi warna bila **minimal separuh** waktunya teramati. Bila yang teramati hanya sedikit (seperlima atau kurang) **dan** ada rentang kosong terus-menerus 2 jam atau lebih **dan** tidak ada satu pun tanda "jam menyala tapi tak terbaca", barulah bagian itu boleh ditulis **"kemungkinan tidak dipakai"**. Di antara keduanya, tulisannya jujur: **"tidak diketahui"** — dan bagian itu tidak ikut dinilai, tidak dianggap ringan, tidak dianggap berat.
4. Beban bagian hari = jumlah bobot kenaikan detak jantung pada menit-menit yang teramati (cara terpilih di bagian 4). Warna = perbandingan dengan kebiasaanmu sendiri pada bagian hari yang sama: hijau "ringan" bila di sekitar kebiasaan, kuning "sedang" bila jelas di atasnya, merah "berat" bila jauh di atasnya.
5. Nilai satu hari = gabungan bagian-bagian yang teramati, dan selalu ditampilkan bersama keterangan seberapa banyak hari itu yang benar-benar teramati dan berapa menit yang tidak diketahui. Hari yang kurang dari separuhnya teramati tidak diberi warna sama sekali.

Sebagai gambaran patokan yang terbentuk dari datamu sendiri: beban tengah bagian Pagi umumnya sekitar 32 (dari 53 hari yang teramati), Siang sekitar 20 (53 hari), Sore sekitar 20 (dari 51 hari), Malam sekitar 17 (hanya dari 12 hari — bagian malam memang jarang teramati, sesuai kebiasaanmu melepas jam di malam hari). Beban satu hari penuh umumnya sekitar 73 (dari 50 hari yang teramati).

### 5.2 Hasil uji pada 62 hari yang sama

| Hasil per bagian hari (248 kotak) | Cara lama | Cara baru |
|---|---|---|
| Merah | 52 | 23 |
| Kuning | 102 (ditambah 5 kotak "baterai habis" berwarna kuning gelap) | 30 |
| Hijau / netral | 32 | 116 |
| Tidak bisa dinilai dengan jujur | 13 tertulis "tidak dipakai" | 56 "tidak diketahui" + 23 "kemungkinan tidak dipakai" |
| **Merah + kuning dari yang dinilai** | **154 dari 204 = 75,5%** | **53 dari 169 = 31,4%** |

Per hari, cara baru menghasilkan: 33 hari ringan, 10 hari sedang, 7 hari berat, dan 12 hari tidak diketahui. Sebarannya sehat dua arah: tidak lagi hampir semua merah/kuning, dan tidak pula jadi semua hijau.

Kami juga menguji kecocokan urutan: apakah hari yang dinilai berat oleh suatu cara juga berat menurut ukuran-ukuran pembanding yang tidak terkait (rata-rata stres harian, menit detak tinggi di luar olahraga, baterai tubuh terkuras, dan rincian stres Garmin). Skala kecocokan: 0 berarti tidak ada kecocokan sama sekali, 1 berarti cocok sempurna, angka minus berarti justru berlawanan. Cara lama: −0,06 terhadap rata-rata stres dan −0,03 terhadap rincian stres Garmin — praktis acak. Cara baru: positif terhadap keempat pembanding, dan yang tertinggi 0,38 terhadap rincian stres Garmin. Jujur saja: 0,38 itu kecocokan sedang, bukan kuat — wajar, karena semua pembanding juga hanya pendekatan. Tetapi arahnya konsisten, dan hari yang menurut data mentah memang berat tetap terbaca berat, hari ringan terbaca ringan.

### 5.3 Hari-hari contoh yang paling berubah

1. **30 November 2026 (hari kerja biasa).** Cara lama: keempat bagian merah/kuning, termasuk Malam yang kuning hanya dari data awal malam sebelum jam dilepas. Cara baru: beban hari 70,5 — persis di sekitar kebiasaanmu — jadi **ringan**, dengan 304 menit dinyatakan tidak diketahui (termasuk malam setelah jam dilepas). Pembanding memihak cara baru: rata-rata stres hari itu rendah (21), rincian stres Garmin hanya 5,2% sedang+tinggi, dan tidak ada satu menit pun detak tinggi di luar olahraga. Inilah persis keluhanmu, dan di cara baru teratasi.
2. **28 November 2026 (hari data kurang).** Cara lama: tetap 4/4 merah/kuning. Cara baru: hanya 41,8% hari teramati, jadi **tidak diketahui** (576 menit tidak teramati). Garmin sendiri hari itu memberi kualifikasi stres "tidak diketahui" dan mencatat waktu terukur saat bangun hanya 6,6 jam. Cara baru menolak menilai hari yang datanya tidak cukup; cara lama tetap mewarnai.
3. **14 November 2026.** Pola yang sama: cara lama 4/4 merah/kuning; cara baru tidak diketahui (502 menit tidak teramati, yang teramati 49,3%).
4. **1 Desember 2026 (hari terberat yang nyata — tetap merah, kini dengan alasan yang benar).** Cara baru: beban 161,7 → **berat**. Penjaga olahraganya memisahkan 116 menit dugaan olahraga tak tercatat (malam hari detakmu bertahan di sekitar 131 per menit selama kurang lebih 3 jam tanpa ada aktivitas yang tercatat; Garmin mencatat 4,4 jam "stres saat aktivitas" hari itu). Rata-rata stresmu hari itu yang tertinggi (34), rincian stres Garmin tertinggi (17,9%), dan baterai tubuh terkuras 89 poin. Bedanya dengan cara lama: di tampilan lama hari ini justru rusak oleh Penyebab 5 (Siang/Sore tertulis "tidak dipakai"), sedangkan cara baru — memakai data mentah yang lengkap — menilainya teramati 84,6% dan berat dengan alasan yang bisa ditunjukkan.
5. **15 dan 22 November 2026 (hari jam jarang dipakai).** Cara baru: yang teramati hanya 6,4% dan 9,1%, jadi tidak diketahui (760 dan 818 menit tidak teramati); lama terukur Garmin memang hanya 5,2 dan 2,0 jam. Cara lama pada 15 November menulis Siang/Sore "tidak dipakai" tetapi tetap mewarnai bagian lain dari sisa data yang sedikit itu.

### 5.4 Soal bagian Malam (permintaanmu untuk mempertimbangkan jam yang tidak dipakai)

Kami menghitung ulang cara baru **tanpa** bagian Malam (penilaian hanya pukul 06:00–17:30). Hasilnya: kotak "tidak diketahui" turun dari 56 menjadi 21 dan "kemungkinan tidak dipakai" dari 23 menjadi 8; hari yang bisa dinilai naik dari 50 menjadi 53 hari; sebaran warna kotak yang dinilai hampir sama (116 → 108 ringan, 30 → 29 sedang, 23 → 20 berat, dari total kotak yang lebih sedikit). Warna hari berubah pada 15 dari 62 hari — kebanyakan pertukaran ringan/sedang karena patokan kebiasaannya ikut bergeser, ditambah 3 hari yang tadinya tidak diketahui menjadi ringan. Kesimpulannya: bagian Malam hampir tidak menyumbang informasi beban (hanya 12 dari 62 malam yang datanya cukup), tetapi menyumbang sebagian besar kotak abu-abu dan menggeser patokan hari. Rekomendasi kami: **penilaian utama dibatasi pukul 06:00–17:30, dan bagian Malam ditampilkan terpisah sebagai keterangan pola pakai** ("malam ini jam dilepas, sesuai kebiasaanmu"), bukan sebagai kotak beban.

## 6. Rekomendasi dari para agen

- **Agen perhitungan:** Pakai cara baru di bagian 5 sebagai rumus pengganti. Berhenti memakai penurunan baterai tubuh per bagian hari sebagai penentu warna (datanya terlalu jarang) dan berhenti memakai batas selisih detak jantung yang tetap (jatuh di tengah hari biasa). Penjaga dugaan olahraga adalah bagian dari rumus, bukan hiasan tampilan. (Bukti dan rumus persis: Lampiran Teknis C.)
- **Agen data:** Pertama, perbaiki penyimpanan data detak jantung: hasil pengambilan harian yang sudah terjadi harus benar-benar disimpan untuk seluruh jendela data, bukan hanya minggu berjalan dan bukan hanya satu kali — tanpa ini, cara baru pun akan mewarisi data basi yang sama. Kedua, tanda "jam menyala tapi detak tidak terbaca" harus disimpan sebagai data tersendiri, tidak dibuang. Ketiga, setiap nilai beban wajib ditampilkan bersama keterangan seberapa banyak yang teramati. Keempat, catat kebiasaan pakai jam darimu (dipakai saat kerja dan tidur; biasanya dilepas malam setelah kerja sampai menjelang tidur) sebagai konteks tetap dalam menilai kelengkapan data: waktu kosong malam pada jam-jam itu adalah pola yang diharapkan, bukan kerusakan data, dan bagian Malam tidak boleh menjadi dasar klaim beban. Pola pagi pukul 06:00–08:00 dicatat sebagai temuan data, belum sebagai kebiasaan resmi.
- **Agen pemeriksa:** Yang boleh tampil di tampilan: tulisan warna yang berbunyi relatif, misalnya "lebih berat dari biasanya"; angka beban yang selalu disertai keterangan cakupan pengamatan dan menit tidak diketahui; status bagian hari yang persis satu dari ringan / sedang / berat / tidak diketahui / kemungkinan tidak dipakai / olahraga. Yang tidak boleh: tulisan "tidak dipakai" sebagai fakta untuk bagian hari yang datanya sebagian; warna apa pun untuk bagian atau hari yang datanya di bawah batas cukup; menyebut beban cara baru sebagai "stres" (ia adalah beban detak jantung di luar olahraga — nama tampilan yang kami usulkan: **"Beban di luar olahraga"**); angka penurunan baterai tubuh per bagian hari; dan memasukkan dugaan olahraga ke dalam beban biasa. Warna cara lama dan cara baru juga tidak boleh ditampilkan berdampingan tanpa penanda versi, karena artinya berbeda (patokan tetap vs dibanding kebiasaan sendiri).
- **Agen pengawas tes:** Bila cara baru dipakai, wajib ada tes pemeriksaan baru (tes lama tidak diubah dan tidak dikurangi): (a) bagian hari yang hanya teramati 30% harus menghasilkan "tidak diketahui" tanpa warna; (b) rentang kosong malam 4 jam dengan bukti kuat menghasilkan "kemungkinan tidak dipakai", tetapi bila ada satu saja tanda "jam menyala tapi tak terbaca", klaim itu tidak boleh muncul; (c) hari normal buatan (baterai tubuh terkuras wajar, detak siang umum +16 dari istirahat) tidak boleh menghasilkan merah di bagian Pagi — ini penjaga langsung agar Penyebab 1 dan 2 tidak kambuh; (d) kesegaran data: tanggal terbaru harus punya data detak sampai minimal akhir bagian Sore, atau kotaknya ditandai tidak diketahui karena data belum masuk — penjaga Penyebab 5; (e) penjaga sebaran: pada jendela 28 hari, kotak terukur yang berwarna sedang+berat harus berada di antara 15–60% (alarm bila sebaran rusak ke salah satu ujung); (f) lari 60 menit dengan detak sekitar 130 tanpa aktivitas tercatat harus terpisah sebagai dugaan olahraga dan tidak masuk beban biasa.
- **Agen riset:** Tiga pilar cara baru didukung sumber yang sudah diperiksa satu per satu: penggolongan tiga nilai (teramati / tidak terukur karena aktivitas / tidak diketahui) dengan syarat ketat sebelum menyebut "tidak dipakai"; warna dibanding kebiasaan sendiri dari riwayat 62 hari; dan syarat kecukupan data harian sebelum sebuah hari boleh dinilai — meniru semangat syarat data minimum Garmin (15 jam) dan syarat hari layak pakai pada penelitian kesehatan masyarakat, dinyatakan terang-terangan sebagai penyesuaian, bukan aturan aslinya. Rumus beban latihan resmi hanya layak untuk sesi olahraga tercatat. Dua sumber yang belum sempat diperiksa teks lengkapnya ditandai belum terverifikasi dan tidak dipakai sebagai dasar klaim (rincian: berkas `_faseB_literatur.md`, 19 sumber terverifikasi).

Dua perbedaan pendapat antar agen, diputuskan oleh agen pengatur:

- **Berapa lama rentang kosong sebelum boleh menyebut "kemungkinan tidak dipakai": 1,5 jam (angka dari penelitian pendeteksi jam lepas) atau 2 jam (yang dipakai uji coba)?** Diputuskan: aturan uji coba dipertahankan — 2 jam **dan** harus dibarengi dua syarat lain (yang teramati hanya seperlima atau kurang, dan tidak ada tanda jam menyala). Alasannya: angka 1,5 jam itu dirancang untuk sensor gerak yang datanya rapat dan pasti; sinyal kita adalah detak jantung optik yang memang berhenti saat gerak intens, jadi klaim "jam dilepas" harus menuntut bukti lebih kuat, bukan lebih lemah. Angka 1,5 jam dicatat sebagai batas bawah dari literatur; menurunkannya adalah keputusan tersendiri nanti.
- **Bagian Malam ikut dinilai atau tidak?** Diputuskan: rekomendasi resmi adalah penilaian utama pukul 06:00–17:30 dan Malam menjadi keterangan pola pakai terpisah, sesuai kebiasaanmu dan hasil uji di 5.4. Uji coba tetap menghitung kedua versi agar perbandingannya tersedia saat keputusan pemakaian diambil.
- **Rumus beban sesi latihan** diputuskan keluar dari lingkup kartu ini; boleh diusulkan terpisah khusus untuk olahraga tercatat.

## 7. Keputusan yang masih perlu persetujuanmu (untuk memakai cara baru)

Riset ini sengaja **tidak** mengganti cara hitung yang berjalan. Untuk memakainya, yang perlu diputuskan:

1. **Perbaiki penyimpanan data detak jantung** agar pengambilan harian benar-benar tersimpan untuk seluruh jendela data (dan tanda "jam menyala tapi tak terbaca" ikut disimpan). Termasuk keputusan apakah data lama diisi ulang dari simpanan mentah yang sudah ada (tersedia 63 tanggal, tanpa pengambilan baru ke Garmin).
2. **Ganti isi kartu** dengan keluaran cara baru: status baru, angka beban, keterangan cakupan pengamatan, menit tidak diketahui, dan menit dugaan olahraga — ini mengubah bentuk data yang dikirim ke tampilan.
3. **Nama dan tulisan di tampilan:** nama usulan "Beban di luar olahraga", tulisan warna yang relatif ("lebih berat dari biasanya"), dan perlakuan bagian Malam sebagai keterangan pola pakai — termasuk apakah bentuk tabel mingguan dipertahankan atau diganti daftar harian.
4. **Sahkan angka-angka batas cara baru sebagai pengaturan resmi:** batas cukup data separuh waktu, syarat ketat "kemungkinan tidak dipakai", dan batas warna dibanding kebiasaan (jelas di atas kebiasaan / jauh di atas kebiasaan).
5. **Nasib cara lama:** usulan kami matikan total begitu cara baru aktif (agar dua arti warna yang berbeda tidak tampil berdampingan), dan tulisan ringkasan otomatis pada kartu ditulis ulang dari keluaran cara baru.

## 8. Batas jujur

1. Penilaian ulang 62 hari oleh cara lama memakai seri detak jantung dari simpanan mentah (data yang seharusnya dimiliki sistem bila penyimpanannya benar), bukan tabel produksi yang hanya berisi 2 hari; angka produksi yang benar-benar kamu lihat minggu ini dilaporkan terpisah pada Penyebab 5. Keduanya disajikan apa adanya agar tidak tercampur.
2. Kecocokan cara baru dengan pembanding hanya sedang (tertinggi 0,38 dari skala 1). Itu bukti perbaikan arah dan urutan, bukan bukti ketepatan mutlak; tidak ada ukuran beban harian "yang sebenarnya" untukmu selain pola pakai yang kamu nyatakan dan kategori stres Garmin (yang rumusnya pun tertutup).
3. Warna cara baru bersifat relatif terhadap 62 hari riwayatmu: "berat" berarti jauh lebih berat dari kebiasaanmu pada bagian hari itu, bukan berat menurut standar medis. Bila riwayat bertambah, patokan bergeser dan warna hari lama bisa berubah bila dihitung ulang — hal ini harus dinyatakan di tampilan.
4. Bagian Malam hanya punya 12 hari yang datanya cukup, jadi patokan kebiasaannya paling tidak stabil — alasan tambahan untuk memisahkannya dari penilaian utama.
5. "Dugaan olahraga tak tercatat" adalah dugaan dari pola detak, bukan fakta: malam 1 Desember sangat mungkin memang olahraga (Garmin mencatat 4,4 jam stres-saat-aktivitas hari itu), tetapi tampilannya hanya boleh menyebutnya dugaan.
6. Ada jalur data seri stres per menit pada layanan web Garmin yang tidak resmi; proyek ini tidak pernah mengambilnya dan belum terverifikasi tersedia pada jalur data resmi proyek. Bila suatu saat diambil, penggolongan waktu kosong pada data stres bisa dipertajam — itu pekerjaan data baru, di luar riset ini.
7. Seluruh pekerjaan ini hanya membaca: tidak ada yang ditulis ke basis data, tangkapan data, atau cara hitung yang berjalan. Artefak barunya hanya dokumen ini, berkas literatur pendamping, program analisis, dan program uji coba cara baru (yang tidak dipakai oleh sistem yang berjalan).

---

# Lampiran Teknis

Lampiran ini memuat seluruh detail teknis yang dipindahkan dari bagian utama: cara kerja persis algoritma lama, angka audit rinci, rumus persis cara baru, tabel uji statistik, tabel 62 hari, dan amplop pesan agen dalam format aslinya. Angka di bagian utama dan lampiran berasal dari keluaran program yang sama.

## A. Cara kerja v1 secara teknis (kode `ambient_strain.py`, keputusan D38/D40/D46)

- Matriks minggu kalender berjalan (Senin–Minggu memuat tanggal target); 4 blok WIB: Pagi 06:00–11:00 (300 mnt), Siang 11:00–14:00 (180 mnt), Sore 14:00–17:30 (210 mnt), Malam 17:30–22:30 (300 mnt).
- Urutan evaluasi status: `future` → `excluded` (blok beririsan rentang olahraga tercatat [mulai −15 mnt, selesai +30 mnt]) → `no_wear` (tidak ada sampel `hr_series` pada blok ±6 menit; konstanta `TOLERANSI_PAKAI`) → klasifikasi hibrida D46: Sinyal A `deltaBB` = interpolasi linear kurva `bb_series` pada batas blok (jangkar `bb_max`/`bb_min` harian; interpolasi tidak menyeberangi rentang olahraga; batas di segmen berbeda → null); Sinyal B `deltaHR` = median HR non-olahraga dalam blok − `daily.resting_hr`. Urutan klasifikasi `klasifikasi_hibrida`: `floor_depleted` (BB_awal ≤ 6 dan BB_akhir ≤ 6 dan deltaBB ≥ −1; konstanta `LANTAI_BB = 6`) → `high_drain` (deltaBB ≤ −19 ATAU deltaHR > 22) → `moderate_drain` (deltaBB −9..−18 ATAU deltaHR 13..22) → `recharged` (deltaBB > 2 dan deltaHR ≤ 10) → `neutral`. `sensor_gap` hanya bila RHR kosong DAN data BB hari itu kosong total. `drainPerHour` diterbitkan hanya sebagai konteks AI, tidak dipakai klasifikasi.
- Pemetaan warna UI (App.tsx Space, `AMBIENT_STATUS_META`): high_drain `#B85D5D` (merah), moderate_drain `#B48327` (amber), floor_depleted `#b45309`, recharged `#10b981` (hijau), neutral/no_wear/sensor_gap/excluded/future `#64748b` (abu).
- Asal ambang: pita deltaBB −9/−19 dari D38 (Step 0.9b, 2026-11-30); D38 memiliki sinyal kedua ternormalisasi (drainPerHour < 2,5 netral; 2,5–4,5 amber; > 4,5 coral; level akhir = terberat dari dua sinyal), yang dibuang D40 dari penentuan status; pita deltaHR 13/22 ditambahkan D46 (Hotfix v1.0.1). Tidak ada catatan kalibrasi terhadap distribusi data user pada D38/D40/D46.
- Kelas kelengkapan siang (`completeness.py`, terpisah dari klasifikasi ambient): `jam_pakai` = `measurableAwakeDuration`/3600 dari usersummary Garmin; `cakupan` = jam_pakai / jam_bangun (jam_bangun = 24 − jam_tidur). PENUH bila cakupan ≥ `siang_penuh_cakupan` (0,90); STANDAR bila jam_pakai ≥ `siang_standar_jam` (7,0 pada config v6; default kode 8,0); PARSIAL bila ≥ `siang_parsial_jam` (2,0); selain itu KOSONG. Distribusi 62 hari: STANDAR 51, PARSIAL 11, PENUH 0. Proksi pembanding di modul yang sama: proksi1 = (durasi stres terukur terkategori + durasi aktivitas − durasi tidur); proksi2 = `hr_awake_samples` × 2 menit.

## B. Angka audit rinci (replikasi v1 atas data raw lengkap, 62 hari × 4 blok = 248 sel)

- Distribusi status replikasi: high_drain 52, moderate_drain 102, neutral 29, recharged 3, floor_depleted 5, no_wear 13, excluded 44. Terevaluasi (non-excluded) 204; merah+kuning 154/204 = 75,5%.
- Per blok — Pagi: high 32, moderate 19, neutral 3, floor 1, no_wear 1, excluded 6. Siang: moderate 39, high 8, neutral 6, floor 4, no_wear 4, excluded 1. Sore: moderate 34, high 5, neutral 6, recharged 1, no_wear 2, excluded 14. Malam: neutral 14, moderate 10, high 7, no_wear 6, recharged 2, excluded 23.
- Penggerak klasifikasi merah/kuning (154 sel): klausul HR saja 66 (moderate 44 + high 22), klausul BB saja 31 (moderate 8 + high 23), kedua klausul 57 (moderate 50 + high 7).
- deltaHR (191 sel terklasifikasi): persentil 10/25/50/75/90 = 10/13/16/20/24 bpm; pangsa ≤ 12 bpm = 22,2%.
- Median deltaBB per blok: Pagi −21,6; Siang −10,9; Sore −10,3; Malam −5,8. deltaBB null pada 52/191 sel terklasifikasi (27,2%).
- Interpolasi BB: titik `bb_series` per hari median 6 (rentang 2–22); jarak titik pengapit pada batas blok: median 7,1 jam, p75 7,8 jam, maks 12,3 jam.
- Sampel HR dalam blok terevaluasi: median 90 sampel; 8,9% blok berisi < 10 sampel.
- Celah ≥ 30 menit dalam jendela 06:00–22:30, total menit per jam mulai (62 hari): 06: 1.610; 07: 1.316; 08: 152; 09: 452; 10: 576; 11: 478; 12: 570; 13: 530; 14: 588; 15: 604; 16: 1.064; 17: 2.090; 18: 2.488; 19: 2.716; 20: 2.552; 21: 2.094; 22: 702. Pangsa celah di blok Malam rata-rata 0,534; jam kerja (Pagi+Siang+Sore) 0,466.
- Sampel terakhir hari: 23:58 pada 57/62 hari. `sleep_start_local` median 01:03; `sleep_end_local` median 06:26 (rentang 04:51–07:16).
- Sampel null (bpm null/≤ 0 pada payload): total 223 dalam 62 hari; median 3/hari; maks 10/hari; tidak ada hari tanpa null. Kepadatan sampel: di dalam aktivitas tercatat 1.588 sampel/3.178 menit = 0,50/mnt; di luar aktivitas 31.152/86.102 = 0,36/mnt.
- `hr_series` produksi: 2026-11-30 = 521 sampel (00:00–19:04); 2026-12-01 = 262 sampel (00:00–09:18). `ingest_hr_week` hanya dirujuk `backfill_history.py:301`; tidak ada rujukan di `sync.py`. Snapshot produksi (asOf 2026-12-01T21:29:40+07:00): 30 Nov pagi high_drain (−24,5; deltaHR 16), siang moderate (−10,9; 16), sore moderate (−12,1; 15), malam moderate (deltaBB null; 19); 1 Des pagi high_drain (deltaBB null; deltaHR 24), siang no_wear, sore no_wear, malam future.
- Replikasi 1 Des dengan data raw lengkap (bandingkan dengan produksi di atas): pagi moderate (deltaHR 21), siang high (24), sore high (29), malam high (deltaHR 86; 114 sampel dalam blok; HR per jam malam itu: 18:00 median 101 (9 sampel), 19:00–22:00 median 131–136,5 (30 sampel/jam), 23:00 median 111). Tidak ada aktivitas tercatat pada 30 Nov–1 Des di tabel `activities` (aktivitas terakhir 27 Nov); total aktivitas 31 baris.
- Sel `no_wear` replikasi (13) beserta konteksnya: 1 Okt pagi/siang/sore (jam_pakai 3,65 jam, PARSIAL — hari pertama, data memang tipis); 10 Okt siang (8,2 jam, STANDAR); 15 Nov siang/sore (5,22 jam, PARSIAL, aktivitas 133 mnt); 22 Nov siang (2,03 jam, PARSIAL); malam: 18 Okt (5,1 jam), 21 Okt (10,7 jam), 1 Nov (4,8 jam), 9 Nov (12,0 jam), 12 Nov (10,43 jam), 25 Nov (11,32 jam).
- Durasi stres usersummary (detik) tiga hari contoh — 28 Nov: averageStressLevel 24; stress 10.800; rest 27.960; activity 4.320; uncategorized 31.620; low 6.900; medium 2.760; high 1.140; total 74.700; measurableAwake 23.760 (6,6 jam); measurableAsleep 19.320; qualifier UNKNOWN. 30 Nov: avg 21; stress 16.560; rest 38.880; activity 5.460; uncategorized 23.820; low 12.180; medium 2.760; high 1.620; total 84.720; measurableAwake 43.560 (12,1 jam); qualifier BALANCED. 1 Des: avg 34; stress 26.160; rest 27.360; activity 15.900 (4,4 jam); uncategorized 16.080; low 10.860; medium 9.000; high 6.300; total 85.500 (23,75 jam); measurableAwake 51.360 (14,3 jam); qualifier BALANCED.
- Pangsa (medium+high)/total durasi stres terukur: median 62 hari 0,086; 30 Nov 0,052; 1 Des 0,179.
- Payload yang tersedia di raw store: dailyHeartRate 63 tanggal unik (449 fetch), usersummary/daily 63 tanggal (459 fetch), bodyBattery reports/daily 131 fetch. Payload BB hari lama memang jarang (contoh payload 16 Okt: 6 titik/hari); payload rentang pra-data (mis. 2026-03-06) berisi entri placeholder bernilai None dengan epoch +1..+6 ms — pola "tidak ada data" dari Garmin.
- Uji hipotesis ringkas: H1 ditolak untuk sinyal HR (kepadatan dalam aktivitas lebih tinggi) dan benar untuk sinyal stres per dokumentasi resmi Garmin (Lampiran F); H2 ditolak sebagai penyebab utama (null hanya 223 dari ±33 ribu entri); H3 diterima (Penyebab 1–2); H4 diterima (Penyebab 1 dan 4).

## C. Rumus persis v2 (prototipe `ambient_strain_v2_shadow.py`)

- Kisi slot 2 menit (`SLOT`) per blok v1; rentang eksklusi olahraga identik v1 ([mulai −15 mnt, selesai +30 mnt] dari `ambient_strain._exclusion_ranges`).
- Keadaan slot: `excl`; `valid` (bpm > 0); `null` (entri payload dengan bpm null/≤ 0 — dipertahankan oleh `load_hr_raw`, berbeda dari `parse_hr_payload` v1 yang membuangnya); `absent`; `dugaan` (dari valid: bpm ≥ `AMBANG_DUGAAN_AKTIVITAS` = 150, atau anggota lari valid berkelanjutan ≥ `DUGAAN_SUSTAINED_MENIT` = 30 menit dengan median bpm ≥ `DUGAAN_SUSTAINED_MEDIAN` = 120).
- Per blok: penyebut = 2 × slot non-excl (menit); bukti pakai = 2 × (valid + null + dugaan); `cakupan` = bukti pakai / penyebut; `celah_absent_terpanjang` = lari absent terpanjang (menit); beban = Σ atas slot valid 2 × maks(0, (bpm − RHR)/(HRmaks − RHR)), HRmaks = `config.pribadi.hrMaks` = 195; `menit_zona_tinggi` = menit valid dengan bpm ≥ 0,7 × HRmaks.
- Status blok: penyebut 0 → `excluded`; cakupan ≤ `CAKUPAN_MAKS_NONWEAR` (0,20) dan celah_absent_terpanjang ≥ `CELAH_NONWEAR_MENIT` (120) dan menit_null = 0 → `kemungkinan_tidak_dipakai`; cakupan < `CAKUPAN_MIN_TERUKUR` (0,50) → `tidak_diketahui`; selain itu warna dari robust z beban terhadap distribusi beban blok yang sama pada hari-hari bercakupan ≥ 0,50: z = (x − median)/(1,4826 × MAD); `ringan` z < 0,5; `sedang` 0,5 ≤ z < 1,5; `berat` z ≥ 1,5 (konstanta `Z_KUNING`, `Z_MERAH`); MAD = 0 → fallback persentil blok itu (sedang > p50, berat > p85). Robust z ini setara bentuk Iglewicz–Hoaglin (M = 0,6745(x − median)/MAD) dengan penskalaan MAD ×1,4826 yang sama seperti `baselines.py` proyek.
- Hari: beban_hari = Σ beban blok berstatus terukur; cakupan_hari = total bukti pakai / total penyebut; warna hari dari robust z beban_hari terhadap hari-hari bercakupan_hari ≥ 0,50 (ambang sama); selain itu `tidak_diketahui`.
- Kalibrasi terfit pada data user (jendela penuh): per blok median/MAD/n terukur — pagi 32,3/4,0/53; siang 20,1/3,5/53; sore 19,6/3,5/51; malam 17,1/5,9/12. Hari: median 72,8; MAD 9,2; n 50. Varian tanpa malam: median hari 70,6; MAD 7,4; n 53.
- Hasil penjaga dugaan pada 1 Des: menit dugaan 0 → 116 setelah aturan lari berkelanjutan aktif; beban hari 202,9 → 161,7 (status tetap berat).
- Distribusi v2 jendela penuh: blok — ringan 116, sedang 30, berat 23, tidak_diketahui 56, kemungkinan_tidak_dipakai 23 (total 248); terukur 169, merah+kuning 53/169 = 31,4%. Hari — ringan 33, sedang 10, berat 7, tidak_diketahui 12. Tanpa malam: blok — ringan 108, sedang 29, berat 20, tidak_diketahui 21, kemungkinan_tidak_dipakai 8 (total 186); hari — ringan 35, sedang 10, berat 8, tidak_diketahui 9; warna hari berubah pada 15/62 hari dibanding jendela penuh.

## D. Tabel uji peringkat Spearman (dihitung `_banding_v1_v2.py`; ranks rata-rata untuk nilai seri, Pearson atas ranks)

| Skor hari | vs stress_avg | vs menit HR ≥ 70% HRmaks non-aktivitas | vs bb_drained | vs pangsa stres sedang+tinggi Garmin |
|---|---|---|---|
| v1 (jumlah sel high+moderate per hari) | −0,062 (n 62) | 0,185 | 0,171 | −0,029 (n 62) |
| v2 (beban_hari) | 0,200 (n 59) | 0,216 | 0,096 | 0,380 (n 59) |

n v2 = 59 karena 3 hari tanpa beban_hari/validator lengkap dikeluarkan berpasangan. Validator menit HR tinggi dihitung dari seri raw di luar rentang aktivitas tercatat (tanpa buffer), ambang 0,7 × 195 = 136,5 bpm.

## E. Tabel perbandingan 62 hari (v1 vs v2)

Kolom v1: jumlah sel per status dalam format T/M/R/F/NW = high_drain/moderate_drain/(neutral+recharged)/floor_depleted/no_wear dari 4 blok (sel excluded tidak dihitung); MK = jumlah sel merah+kuning. Kolom v2 dari prototipe bayangan jendela penuh (dengan Malam): beban = beban_hari (menit tertimbang HRR); cakupan = cakupan_hari.
| Tanggal | v1: T/M/R/F/NW | v1 MK | v2 beban | v2 warna | v2 tak diketahui (mnt) | v2 dugaan akt (mnt) | v2 cakupan |
|---|---|---|---|---|---|---|---|
| 2026-10-01 | 0/0/1/0/3 | 0 | 9.8 | tidak_diketahui | 822 | 0 | 0.17 |
| 2026-10-02 | 1/2/0/0/0 | 3 | 70.6 | ringan | 196 | 0 | 0.776 |
| 2026-10-03 | 3/1/0/0/0 | 4 | 123.5 | berat | 128 | 0 | 0.871 |
| 2026-10-04 | 0/1/0/0/0 | 1 | 53.3 | ringan | 278 | 0 | 0.665 |
| 2026-10-05 | 1/1/0/0/0 | 2 | 97.0 | berat | 286 | 0 | 0.688 |
| 2026-10-06 | 1/2/0/0/0 | 3 | 87.0 | sedang | 104 | 0 | 0.865 |
| 2026-10-07 | 0/1/1/2/0 | 1 | 85.8 | sedang | 180 | 0 | 0.818 |
| 2026-10-08 | 1/0/1/0/0 | 1 | 68.5 | ringan | 280 | 0 | 0.694 |
| 2026-10-09 | 2/2/0/0/0 | 4 | 100.2 | berat | 234 | 0 | 0.764 |
| 2026-10-10 | 1/2/0/0/1 | 3 | 40.1 | tidak_diketahui | 524 | 0 | 0.471 |
| 2026-10-11 | 2/0/0/0/0 | 2 | - | tidak_diketahui | 708 | 0 | 0.21 |
| 2026-10-12 | 2/0/0/0/0 | 2 | 208.0 | berat | 66 | 0 | 0.93 |
| 2026-10-13 | 0/3/0/0/0 | 3 | 76.6 | ringan | 196 | 0 | 0.763 |
| 2026-10-14 | 0/1/2/1/0 | 1 | 58.6 | ringan | 372 | 0 | 0.624 |
| 2026-10-15 | 0/3/1/0/0 | 3 | 68.7 | ringan | 414 | 0 | 0.582 |
| 2026-10-16 | 0/2/0/0/0 | 2 | 81.5 | sedang | 174 | 0 | 0.809 |
| 2026-10-17 | 1/2/1/0/0 | 3 | 63.9 | ringan | 426 | 0 | 0.57 |
| 2026-10-18 | 1/1/0/0/1 | 2 | 16.9 | tidak_diketahui | 638 | 0 | 0.21 |
| 2026-10-19 | 0/4/0/0/0 | 4 | 89.5 | sedang | 216 | 0 | 0.782 |
| 2026-10-20 | 1/0/2/0/0 | 1 | 52.4 | ringan | 144 | 0 | 0.816 |
| 2026-10-21 | 0/1/2/0/1 | 1 | 66.4 | ringan | 374 | 0 | 0.622 |
| 2026-10-22 | 1/1/0/0/0 | 2 | 70.8 | ringan | 230 | 0 | 0.745 |
| 2026-10-23 | 1/2/1/0/0 | 3 | 78.0 | ringan | 400 | 0 | 0.596 |
| 2026-10-24 | 1/2/1/0/0 | 3 | 59.7 | ringan | 354 | 0 | 0.642 |
| 2026-10-25 | 2/0/0/0/0 | 2 | 18.8 | tidak_diketahui | 480 | 0 | 0.233 |
| 2026-10-26 | 0/3/1/0/0 | 3 | 92.1 | sedang | 142 | 0 | 0.857 |
| 2026-10-27 | 1/2/0/0/0 | 3 | 63.3 | ringan | 170 | 0 | 0.775 |
| 2026-10-28 | 0/1/2/1/0 | 1 | 70.9 | ringan | 56 | 0 | 0.943 |
| 2026-10-29 | 1/2/1/0/0 | 3 | 77.5 | ringan | 240 | 0 | 0.758 |
| 2026-10-30 | 1/3/0/0/0 | 4 | 76.8 | ringan | 198 | 0 | 0.8 |
| 2026-10-31 | 0/1/1/0/0 | 1 | 57.3 | ringan | 214 | 0 | 0.724 |
| 2026-11-01 | 1/1/0/0/1 | 2 | 18.8 | tidak_diketahui | 650 | 0 | 0.275 |
| 2026-11-02 | 3/0/1/0/0 | 3 | 112.9 | berat | 424 | 0 | 0.572 |
| 2026-11-03 | 0/3/0/0/0 | 3 | 81.4 | sedang | 178 | 0 | 0.769 |
| 2026-11-04 | 0/2/2/0/0 | 2 | 73.5 | ringan | 302 | 0 | 0.695 |
| 2026-11-05 | 0/3/1/0/0 | 3 | 75.4 | ringan | 310 | 0 | 0.687 |
| 2026-11-06 | 1/1/0/0/0 | 2 | 75.1 | ringan | 238 | 0 | 0.738 |
| 2026-11-07 | 0/2/0/0/0 | 2 | 69.1 | ringan | 214 | 0 | 0.73 |
| 2026-11-08 | 1/1/0/0/0 | 2 | 14.1 | tidak_diketahui | 528 | 0 | 0.401 |
| 2026-11-09 | 1/2/0/0/1 | 3 | 66.7 | ringan | 430 | 0 | 0.566 |
| 2026-11-10 | 1/2/0/0/0 | 3 | 85.7 | sedang | 122 | 0 | 0.843 |
| 2026-11-11 | 0/1/2/1/0 | 1 | 47.0 | ringan | 432 | 0 | 0.564 |
| 2026-11-12 | 0/3/0/0/1 | 3 | 72.0 | ringan | 398 | 0 | 0.598 |
| 2026-11-13 | 1/1/0/0/0 | 2 | 77.2 | ringan | 294 | 0 | 0.672 |
| 2026-11-14 | 1/3/0/0/0 | 4 | 47.8 | tidak_diketahui | 502 | 0 | 0.493 |
| 2026-11-15 | 0/1/0/0/2 | 1 | - | tidak_diketahui | 760 | 0 | 0.064 |
| 2026-11-16 | 1/2/1/0/0 | 3 | 64.5 | ringan | 402 | 0 | 0.594 |
| 2026-11-17 | 1/0/1/0/0 | 1 | 64.2 | ringan | 210 | 0 | 0.741 |
| 2026-11-18 | 0/1/2/0/0 | 1 | 50.4 | ringan | 262 | 0 | 0.677 |
| 2026-11-19 | 0/1/3/0/0 | 1 | 47.8 | ringan | 306 | 0 | 0.691 |
| 2026-11-20 | 1/2/1/0/0 | 3 | 84.4 | sedang | 150 | 0 | 0.848 |
| 2026-11-21 | 1/3/0/0/0 | 4 | 62.5 | ringan | 384 | 0 | 0.612 |
| 2026-11-22 | 0/2/0/0/1 | 2 | - | tidak_diketahui | 818 | 0 | 0.091 |
| 2026-11-23 | 2/2/0/0/0 | 4 | 83.6 | sedang | 310 | 0 | 0.687 |
| 2026-11-24 | 1/2/0/0/0 | 3 | 99.5 | berat | 156 | 0 | 0.805 |
| 2026-11-25 | 0/3/0/0/1 | 3 | 67.0 | ringan | 424 | 0 | 0.572 |
| 2026-11-26 | 0/4/0/0/0 | 4 | 65.9 | ringan | 364 | 0 | 0.632 |
| 2026-11-27 | 2/0/0/0/0 | 2 | 90.0 | sedang | 242 | 0 | 0.731 |
| 2026-11-28 | 1/3/0/0/0 | 4 | 41.6 | tidak_diketahui | 576 | 0 | 0.418 |
| 2026-11-29 | 3/1/0/0/0 | 4 | 47.3 | tidak_diketahui | 766 | 0 | 0.226 |
| 2026-11-30 | 1/3/0/0/0 | 4 | 70.5 | ringan | 304 | 0 | 0.693 |
| 2026-12-01 | 3/1/0/0/0 | 4 | 161.7 | berat | 152 | 116 | 0.846 |
## F. Sumber literatur (ringkasan; tabel terverifikasi lengkap di `_faseB_literatur.md`)

19 sumber dibuka dan diverifikasi satu per satu di sumber primer oleh agen research-development, antara lain: Choi et al. 2011 (PMC3184184) dan Choi et al. 2012 (PMC3443532) — algoritma non-wear akselerometer 90 menit; Troiano et al. 2008 — non-wear 60 menit dan hari valid NHANES ≥ 10 jam; van Hees et al. — kriteria SD/rentang akselerasi; Garmin Technology "Stress Tracking" (garmin.com) — stres tidak diukur selama aktivitas fisik; FAQ dukungan Garmin — label "Unmeasurable" dan syarat Stress Balance 15 jam (tidur terekam) / 8 jam (tanpa tidur); manual resmi Garmin — sampling HRV hanya saat inaktivitas, tidak selama timed activities; Firstbeat Technologies 2014 (white paper) — aktivitas fisik sebagai keadaan tersendiri dari stres; Banister/Edwards/Lucia TRIMP (rumus terverifikasi silang dari tabel PMC9536770 dan Frontiers in Physiology 2015; teks primer Banister 1991/Edwards 1993/Lucia 2003 tidak dibuka penuh); Buchheit 2014 (Frontiers in Physiology, doi:10.3389/fphys.2014.00073) — pemantauan individu, typical error dan smallest worthwhile change; Iglewicz & Hoaglin 1993 via NIST/CASRAI — modified z-score 0,6745(x − median)/MAD, label |M| > 3,5; Watson et al. 2014 dan Moore et al. 2018 — kriteria hari valid dan peringatan kriteria mekanis tunggal. Plews et al. 2013 dan Hopkins et al. 2009 ditandai TIDAK TERVERIFIKASI (teks penuh tidak dibuka) dan tidak dipakai sebagai kutipan persis.

Rumus TRIMP persis: Banister `TRIMP = D × ΔHR × A·exp(B·ΔHR)`, ΔHR = (HRex − HRrest)/(HRmax − HRrest), pria A = 0,64/B = 1,92, wanita A = 0,86/B = 1,67. Edwards: zona 50–60/60–70/70–80/80–90/90–100% HRmaks dengan bobot 1/2/3/4/5, TRIMP = Σ menit zona × bobot. Lucia: 3 zona berbasis ambang ventilasi (VT/RCP) bobot 1/2/3 — tidak dapat dihitung tanpa uji lab.

## G. Amplop pesan agen (format asli MSG-GBG) dan pemetaan kode keputusan

Amplop lengkap tersimpan sebagai berikut (isi rekomendasi yang sama dengan bagian 6, dalam format protokol):

- MSG-GBG-20261202-AS-01 | computation → orchestrator | RECOMMENDATION | alternatif terpilih + rumus final v2 (Lampiran C), penghentian deltaBB per blok dan klausul deltaHR absolut, penjaga dugaan aktivitas sebagai bagian rumus. Bukti: replikasi v1 dan uji balik v2 (Lampiran B–D).
- MSG-GBG-20261202-AS-02 | data-ingestion → orchestrator | RECOMMENDATION | perbaikan ingest hr_series seluruh jendela + retensi sampel null + penerbitan cakupan bersama skor + ground truth pola pakai user sebagai konteks permanen kelengkapan + pola pagi 06:00–08:00 sebagai observasi.
- MSG-GBG-20261202-AS-03 | verification-gate → orchestrator | RECOMMENDATION | daftar klaim boleh/tidak boleh tampil (label relatif, larangan no_wear parsial, larangan menyebut beban sebagai stres, nama usulan "Beban di luar olahraga", larangan warna ganda v1/v2 tanpa penanda versi).
- MSG-GBG-20261202-AS-04 | diagnostics-supervisor → orchestrator | RECOMMENDATION | tes baru T-a s.d. T-f (cakupan 30% → tidak_diketahui; klaim non-wear gugur oleh 1 sampel null; regresi hari normal tidak merah di Pagi; kesegaran ingest sampai akhir Sore; invarian distribusi 15–60% pada 28 hari; fixture dugaan aktivitas 60 menit median 130).
- MSG-GBG-20261202-ASB-01 | research-development → orchestrator | RECOMMENDATION | tiga pilar literatur (teks lengkap di `_faseB_literatur.md`).

Pemetaan kode: keputusan orchestrator K-AS-A = ambang celah non-wear (aturan majemuk 120 menit dipertahankan; 90 menit Choi sebagai lantai literatur); K-AS-B = jendela malam (penilaian utama 06:00–17:30, Malam sebagai konteks pola pakai); K-AS-C = Banister TRIMP per aktivitas ditunda keluar lingkup. Keputusan adopsi untuk user pada bagian 7 bernomor 1–5 berkorespondensi dengan K-AS1 (ingest), K-AS2 (blok snapshot), K-AS3 (label UI), K-AS4 (ambang config), K-AS5 (nasib v1).

## H. Berkas pendukung dan reproduksibilitas

- `_analisis_ambient_v1.py` — replikasi v1 62 hari + agregat Fase A → `_hasil_analisis_ambient.json`.
- `_analisis_ambient_v1b.py` — contoh konkret, uji H1/H2, kekasaran kurva BB, konteks tidur.
- `../../ambient_strain_v2_shadow.py` — prototipe v2 (read-only; `--out` menulis JSON hasil; `--tanpa-malam` untuk varian sensitivitas) → `_hasil_v2_shadow.json`, `_hasil_v2_shadow_tanpa_malam.json`.
- `_banding_v1_v2.py` — perbandingan + Spearman → `_hasil_banding_v1_v2.json`; `_tabel_banding_62.md` — tabel pada Lampiran E.
- `_faseB_literatur.md` — riset literatur Fase B lengkap (367 baris, 19 sumber terverifikasi).
- Seluruh skrip membuka `history.db` dengan URI `mode=ro` dan hanya membaca `raw/`; tidak ada penulisan ke DB/snapshot/kode live pada ronde ini.
