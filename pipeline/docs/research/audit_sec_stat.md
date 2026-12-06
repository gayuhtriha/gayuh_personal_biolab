# Audit Algoritma — Bagian Statistik & Hitungan (Peran Computation)

Proyek: Gayuh BioLab Graph · Tanggal audit: 2026-12-02 · Sifat: hanya membaca kode dan data, tidak mengubah apa pun di pipeline.

Yang diperiksa: tiga modul hitungan — penghitung "kebiasaan pribadi" Anda, penghitung lima fitur Gelombang 1 (penanda penyimpangan, keteraturan tidur, hutang tidur, penjelasan Body Battery, panel mingguan), dan mesin kartu wawasan di halaman utama.

Cara memeriksa: seluruh hitungan dijalankan ulang di atas 62 hari data nyata Anda (1 Oktober – 1 Desember 2026) memakai skrip `analysis_stat.py` di folder yang sama. Setiap angka di dokumen ini adalah keluaran skrip itu, bukan perkiraan. Istilah teknis sengaja tidak dipakai di bagian utama; semua rumus persis dan istilah dikumpulkan di **Lampiran Teknis** di akhir dokumen.

## Ringkasan untuk orang awam

Mesin hitung intinya sehat: cara menghitung "kebiasaan Anda" tahan terhadap satu hari ekstrem, dan data kosong tidak pernah diam-diam diisi angka nol. Masalahnya bukan di mesin, melainkan di empat hal: (1) ada kartu yang kalimatnya tidak sesuai angka di belakangnya, (2) dua kartu memakai angka "kebiasaan" yang berbeda untuk hari yang sama, (3) beberapa kartu peringatan menyala hampir setiap hari sehingga berhenti terasa seperti peringatan, dan (4) dua kesimpulan penting bertumpu pada data yang jauh lebih sedikit daripada yang terlihat. Rinciannya di bawah, diurutkan dari yang paling perlu diperbaiki.

## Temuan

### S-01 — Kartu "semua normal" pernah bilang nol masalah, padahal sampai 5 tanda sedang memburuk

Kalimat di kartu itu ditulis tetap "0 dari 6 tanda", bukan diambil dari angka hitungan sebenarnya.

- **Keparahan:** Tinggi
- **Bukti angka:** Pada 18 dari 62 hari, kartu terbit dengan kalimat "0 dari 6" padahal hitungan di belakangnya mencatat 1–5 tanda memburuk — termasuk 2 November dan 11 November 2026, masing-masing 5 tanda memburuk. Kartu hanya naik tingkat bila penyimpangan bertahan dua hari berturut-turut; pada hari pertama penyimpangan besar, kalimatnya tetap "tidak ada masalah".
- **Dampak di layar:** Pengguna membaca "tubuh Anda dalam kebiasaan normal" tepat pada hari-hari ketika paling banyak tanda sedang menyimpang. Ini kesalahan fakta di kalimat yang tampil, bukan sekadar pilihan ambang.
- **Perbaikan yang disarankan:** Kalimat kartu selalu memakai jumlah tanda memburuk yang sebenarnya dari hitungan hari itu, dan sediakan tingkat tengah ("sedang dipantau") untuk hari pertama penyimpangan sebelum syarat dua hari terpenuhi.
- **Kelayakan:** BISA SEKARANG — angka yang benar sudah ada di hasil hitungan kartu itu sendiri; yang salah hanya kalimat templatnya.

### S-02 — Dua kartu memakai angka "kebiasaan Anda" yang berbeda untuk hari dan ukuran yang sama

Kartu kebiasaan utama menyaring hari-hari yang datanya tidak lengkap sebelum menghitung kebiasaan; kartu penanda penyimpangan tidak menyaring sama sekali — jadi keduanya menghasilkan "kebiasaan" yang berbeda.

- **Keparahan:** Tinggi
- **Bukti angka:** Untuk 1 Desember 2026, ukuran pemulihan malam (HRV): kartu kebiasaan memakai patokan 84,5 dari 22 hari lolos saringan dan menyimpulkan "di atas kebiasaan, pemulihan optimal"; kartu penyimpangan memakai patokan 86,0 dari 28 hari tanpa saringan dan menyimpulkan "masih biasa". Napas saat tidur lebih jauh lagi: lebar rentang kebiasaannya berbeda dua kali lipat antar kedua kartu (1,48 berbanding 0,74).
- **Dampak di layar:** Di halaman yang sama, pengguna bisa melihat HRV-nya "optimal" di satu kartu dan "biasa saja" di kartu lain, tanpa penjelasan bahwa patokannya berbeda.
- **Perbaikan yang disarankan:** Samakan aturan penyaringan hari di kedua penghitung, atau tampilkan di tiap kartu berapa hari yang dipakai menghitung patokannya. Rumus persis kedua varian ada di Lampiran Teknis.
- **Kelayakan:** BISA SEKARANG — semua data penyaring (kelengkapan hari dan status final) sudah ada di basis data.

### S-03 — Dalam satu layar, angka stres hari ini muncul sebagai dua angka yang berbeda

Angka stres di kartu kebiasaan adalah sisa hitungan lama; angka stres di kartu penjelasan Body Battery diambil langsung dari data terbaru — dan data hari itu ternyata sudah diperbarui Garmin sesudah hitungan lama dibuat.

- **Keparahan:** Tinggi
- **Bukti angka:** Untuk 1 Desember 2026, data harian terbaru mencatat stres 34, tetapi tabel hasil hitungan kebiasaan masih menyimpan 21, dan tangkapan layar yang tampil mewarisi 21 itu. Dihitung ulang dari data terbaru, kesimpulan hari itu berbalik arah penuh: dari "lebih tenang dari biasa" menjadi "di atas kebiasaan". Riwayat proyek juga mencatat angka hari yang sama pernah berubah 11 → 21 dalam revisi intraday sebelumnya.
- **Dampak di layar:** Dua kartu di halaman yang sama tidak sepakat tentang stres hari ini, dan label "lebih tenang" bisa tampil padahal data final berkata sebaliknya.
- **Perbaikan yang disarankan:** Hitung ulang tabel kebiasaan setiap kali data harian berubah (bukan hanya saat sinkron terjadwal), dan beri tanda pada hari yang statusnya belum final agar labelnya tampil lebih hati-hati.
- **Kelayakan:** BISA SEKARANG — pemicu hitung ulang dan status final hari sudah tersedia di pipeline.

### S-04 — Kartu peringatan tidur selalu menyala pada tingkat paling darurat

Batas "darurat" dipatok tetap 2 jam kurang per malam, sementara kekurangan tidur pengguna memang kronis di atas batas itu setiap minggu — kartunya tidak pernah bisa turun tingkat.

- **Keparahan:** Sedang
- **Bukti angka:** Kartu ini terbit 58 kali selama periode yang bisa dinilai, dan 58 dari 58 kali (100%) tingkatnya "prioritas", karena kekurangan rata-rata selalu antara 2,59 dan 4,96 jam per malam — tidak pernah sekalipun di bawah batas 2 jam. Karena kartunya juga selalu mendapat peringkat tampil nomor satu, susunan kartu wawasan praktis tidak pernah berubah di posisi teratas.
- **Dampak di layar:** Peringatan yang selalu darurat berhenti dibaca sebagai peringatan; perubahan nyata dari minggu ke minggu (membaik atau memburuk) tidak terlihat dari tingkat kartu ini.
- **Perbaikan yang disarankan:** Tingkatkan makna tingkatnya dengan membandingkan kekurangan minggu ini terhadap kekurangan biasanya pengguna sendiri (misalnya darurat hanya bila jelas lebih buruk dari kekurangan kronisnya), bukan hanya terhadap satu batas tetap untuk semua orang dan semua minggu.
- **Kelayakan:** BISA SEKARANG — riwayat kekurangan mingguan dapat dihitung dari data tidur yang sudah ada.

### S-05 — Angka "hutang tidur 66,85 jam" sangat tergantung satu angka pilihan di pengaturan

Angka hutang ditampilkan dengan dua angka di belakang koma seolah sangat presisi, padahal besarnya didominasi oleh satu tetapan "kecepatan lupa" yang dipilih tanpa dasar paper.

- **Keparahan:** Tinggi
- **Bukti angka:** Dengan data yang sama persis: tetapan kecepatan lupa 7 hari menghasilkan hutang 35,82 jam; 14 hari (yang dipakai) menghasilkan 66,85 jam; 28 hari menghasilkan 108,79 jam — rentang tiga kali lipat hanya dari satu pilihan tetapan. Menggeser kebutuhan tidur dari 8 ke 7,5 atau 8,5 jam menggeser hasil dari 66,85 menjadi 57,05 atau 76,65 jam. Paper pendukungnya hanya mendukung prinsip "hutang menumpuk dan lambat lunas", tidak memberi nilai tetapan apa pun (lihat Lampiran Teknis).
- **Dampak di layar:** Pengguna melihat "66,85 jam" sebagai fakta terukur, padahal angka itu sebagian besar adalah cerminan pilihan tetapan, bukan pengukuran tubuh.
- **Perbaikan yang disarankan:** Tampilkan hutang sebagai rentang dari dua tetapan wajar (misalnya kecepatan lupa 7 dan 28 hari) atau bulatkan kasar disertai label bahwa ini saldo model dengan tetapan yang dipilih, bukan pengukuran.
- **Kelayakan:** BISA SEKARANG untuk transparansinya — hitungan rentangnya memakai rumus yang sama dan data yang sama.

### S-06 — Kesimpulan "jadwal tidurmu mulai lebih teratur" bertumpu pada angka yang mudah goyah

Kartu keteraturan membandingkan sebaran jam tidur 7 malam terakhir melawan 7 malam sebelumnya; pada ukuran titik tengah tidur, kedua kelompok kecil itu menghasilkan angka yang sangat berbeda kestabilannya.

- **Keparahan:** Tinggi
- **Bukti angka:** Sebaran titik tengah tidur dari seluruh 14 malam yang datanya tercatat adalah 36,5 menit. Tetapi 7 malam pertama saja memberi 47,4 menit dan 7 malam terakhir saja memberi 24,0 menit — selisih 23,5 menit, yaitu 64% dari angka utamanya. Kesimpulan "mulai lebih teratur" yang tampil di kartu wawasan persis memakai selisih itu (−23,4 menit). Mengeluarkan satu malam saja dari hitungan menggeser angka utama antara 27,4 dan 38,0 menit.
- **Dampak di layar:** Sebuah kartu bernada baik ("jadwalmu membaik") bisa muncul atau hilang hanya karena satu-dua malam berpindah kelompok, bukan karena pola perilaku yang kokoh.
- **Perbaikan yang disarankan:** Naikkan syarat jumlah malam minimum per kelompok sebelum kesimpulan perubahan ditampilkan, dan tampilkan kesimpulan perubahan hanya bila selisihnya juga bertahan saat dihitung dengan cara tahan-outlier. Angka rinci sub-kelompok ada di Lampiran Teknis.
- **Kelayakan:** BISA SEKARANG — semua malam yang dibutuhkan sudah tercatat; ini murni aturan tampil.

### S-07 — Jendela "28 hari" untuk keteraturan tidur sebenarnya hanya berisi 14 malam

Jam mulai dan bangun tidur hanya tercatat mulai 18 November 2026; 48 dari 62 hari (77,4%) tidak punya catatan jam sama sekali, jadi separuh pertama jendela selalu kosong.

- **Keparahan:** Sedang
- **Bukti angka:** Jumlah malam yang datanya tercatat pada hitungan terakhir adalah 14 dari jendela kalender 28 hari, dan ke-14 malam itu seluruhnya berasal dari 18 November – 1 Desember. Kekosongannya bukan acak (bukan karena jam lepas sesekali), melainkan satu blok riwayat yang memang belum pernah terekam.
- **Dampak di layar:** Label "28 hari" memberi kesan dasar data sebulan penuh, padahal kesimpulan keteraturan hanya menggambarkan dua minggu terakhir. Kartu sudah jujur menampilkan jumlah malamnya — itu yang menyelamatkannya dari keparahan lebih tinggi — tetapi judul jendelanya belum.
- **Perbaikan yang disarankan:** Tulis jendela apa adanya di kartu ("14 malam tercatat, 18 Nov – 1 Des") sampai riwayat jam tidur benar-benar mencapai 28 malam.
- **Kelayakan:** Pelabelan BISA SEKARANG. Data 28 malam penuh TIDAK BISA dibuat ulang secara jujur — jam tidur sebelum 18 November tidak pernah terekam dan tidak boleh dikarang.

### S-08 — Kartu pemulihan hampir selalu berakhir "perlu perhatian" karena aturan tambahannya terpicu hampir tiap hari

Kartu pemulihan yang awalnya "baik" otomatis diturunkan bila baterai tubuh terakhir sangat rendah atau tidur semalam di bawah 5 jam — dan syarat kedua terpenuhi pada sebagian besar malam pengguna.

- **Keparahan:** Sedang
- **Bukti angka:** Dari 45 hari yang bisa dinilai, kartu ini berakhir "perhatian" 34 kali (75,6%) dan "baik" hanya 11 kali. Pemicu penurunannya terpenuhi pada 46 dari 62 hari (74,2%): tidur semalam di bawah 5 jam terjadi pada 42 dari 60 malam yang tercatat (70,0%), dan baterai tubuh terakhir ≤10 pada 21 hari.
- **Dampak di layar:** Maksud aturan tambahan ini baik — jangan memberi lampu hijau saat energi menipis — tetapi karena tidur pendek adalah pola kronis pengguna, kartu pemulihan praktis kehilangan kemampuan bilang "baik", dan sinyal pemulihan malam yang benar-benar bagus tenggelam.
- **Perbaikan yang disarankan:** Jadikan pemicu penurunan relatif terhadap kebiasaan pengguna (misalnya tidur jauh di bawah kebiasaan malamnya sendiri), bukan batas mutlak 5 jam yang terpicu oleh pola kronisnya.
- **Kelayakan:** BISA SEKARANG — patokan kebiasaan tidur malam pengguna sudah dihitung modul kebiasaan.

### S-09 — Saat data belum cukup untuk menilai, kartu penyimpangan tetap bilang "semua normal"

Pada hari-hari awal, ketika belum ada satu pun tanda yang cukup data untuk dibandingkan, kartu tetap terbit dengan tingkat "baik" dan kalimat meyakinkan — bukan "belum bisa dinilai".

- **Keparahan:** Tinggi
- **Bukti angka:** Selama 14 hari pertama, seluruh 6 tanda masih berstatus belum cukup data, tetapi kartu penyimpangan tetap terbit bernilai "baik" pada ke-14 hari itu. Secara keseluruhan kartu ini bernilai "baik" pada 59 dari 62 hari (95,2%) — gabungan hari tanpa informasi, hari dengan penyimpangan yang kalimatnya salah (S-01), dan hari yang benar-benar normal.
- **Dampak di layar:** "Baik" di sistem ini bisa berarti tiga hal yang sangat berbeda: benar-benar normal, belum bisa dinilai, atau sedang menyimpang tetapi belum dua hari. Pengguna tidak bisa membedakannya.
- **Perbaikan yang disarankan:** Bila belum ada tanda yang cukup data, kartu tidak terbit sama sekali atau terbit dengan tingkat khusus "belum cukup data" tanpa kalimat penilaian.
- **Kelayakan:** BISA SEKARANG — status kecukupan data per tanda sudah tersedia di hasil hitungan.

### S-10 — Label detak jantung istirahat berubah-ubah hanya karena pilihan lama jendela hitung

Patokan kebiasaan dihitung dari jendela hari sebelum hari ini; menggeser panjang jendela dari 21 ke 28 ke 35 hari membalik label pada sebagian besar hari terakhir untuk ukuran ini.

- **Keparahan:** Sedang
- **Bukti angka:** Pada 7 hari terakhir, label detak jantung istirahat membalik sisi batas "biasa vs menyimpang" pada 4 dari 7 hari hanya karena pilihan panjang jendela. Untuk ukuran pemulihan malam, besar penyimpangan yang sama pada hari yang sama bisa berbeda sampai 2,42 poin antar pilihan jendela (rincian per hari di Lampiran Teknis).
- **Dampak di layar:** Label harian terlihat tegas ("stabil" / "lebih tinggi dari biasa"), padahal untuk ukuran ini labelnya berada di wilayah abu-abu yang bergantung pada pilihan teknis yang tidak terlihat pengguna.
- **Perbaikan yang disarankan:** Tampilkan label menyimpang hanya bila dua panjang jendela yang wajar sepakat, atau sertakan penanda keyakinan sederhana pada label yang dekat batas.
- **Kelayakan:** BISA SEKARANG — hitungan multi-jendela memakai data dan rumus yang sama.

### S-11 — Sinyal langkah hampir tidak pernah bisa memburuk, dan langkah rendah sebagian berarti jam sedang tidak dipakai

Langkah diperlakukan sebagai tanda kesehatan yang memburuk bila turun, tetapi langkah harian pengguna terbagi dua gugus yang ekstrem dan sebagian penurunan langkah berasal dari jam yang lepas di malam hari setelah kerja — pola pakai yang sudah dikonfirmasi pengguna sendiri.

- **Keparahan:** Sedang
- **Bukti angka:** Sinyal langkah hanya tercatat memburuk pada 1 dari 62 hari (1,6%). Sebaran langkahnya: 33 dari 62 hari di bawah 4.000 langkah dan 20 dari 62 hari di atas 8.000 langkah, dengan patokan tengah hanya 2.922 langkah; pada hari aktif penuh, penyimpangannya ke arah baik mencapai lebih dari lima kali lebar rentang kebiasaannya. Tidak ada catatan lama pakai jam per hari di data harian untuk memisahkan "sedikit bergerak" dari "jam tidak dipakai".
- **Dampak di layar:** Satu dari enam tanda pada kartu penyimpangan praktis mati ke arah buruk dan sangat bising ke arah baik; ia lebih mengukur pola pakai jam dan jadwal aktivitas daripada kondisi tubuh.
- **Perbaikan yang disarankan:** Keluarkan langkah dari hitungan tanda memburuk dan tampilkan sebagai konteks saja, sampai ada data lama pakai jam harian untuk menormalkannya.
- **Kelayakan:** Penyesuaian tampil BISA SEKARANG. Normalisasi yang sebenarnya BUTUH DATA BARU — lama pakai jam per hari tidak tersedia di tabel harian saat ini.

### S-12 — Malam tanpa data membuat hutang tidur terlihat lebih ringan dari seharusnya

Pada malam yang datanya kosong, hitungan hutang hanya mengurangi saldo sedikit demi sedikit tanpa menambahkan kekurangan malam itu — seolah malam itu netral.

- **Keparahan:** Rendah
- **Bukti angka:** Ada 2 malam tanpa data tidur (1 Oktober dan 13 Oktober 2026). Pada 13 Oktober, saldo bergerak 34,93 → 33,25 jam (turun), padahal bila malam itu dihitung sebagai malam tanpa tidur saldonya akan menjadi sekitar 41,24 jam — selisih sekitar 8 jam per malam kosong. Pengaruhnya ke angka akhir kecil karena kejadiannya di awal periode dan saldonya ikut meluruh sesudahnya.
- **Dampak di layar:** Biasnya searah (selalu meringankan) tetapi kecil pada data saat ini; ia akan tumbuh bila malam kosong makin sering.
- **Perbaikan yang disarankan:** Malam tanpa data membekukan saldo (tidak meluruh, tidak bertambah) dan dihitung terpisah sebagai malam tak ternilai. Rumus persisnya di Lampiran Teknis.
- **Kelayakan:** BISA SEKARANG — perubahan aturan satu cabang pada fungsi saldo yang sudah ada.

### S-13 — Panel mingguan memakai rata-rata biasa, dan untuk satu ukuran arah kesimpulannya berbalik

Seluruh sistem lain memakai cara hitung tahan terhadap hari ekstrem, tetapi panel mingguan memakai rata-rata polos — dan pada data nyata, pilihan itu membalik tanda perubahan pemulihan malam.

- **Keparahan:** Sedang
- **Bukti angka:** Pemulihan malam 7 hari terakhir berbanding 7 hari sebelumnya: dengan rata-rata polos perubahannya −2,57 (turun), dengan nilai tengah tahan-outlier perubahannya +1,00 (naik) — arah berlawanan dari data yang sama, dipengaruhi satu malam ekstrem 44 pada 25 November. Untuk stres, besar perubahan juga berbeda jauh antar cara hitung: +3,71 dengan rata-rata berbanding +5,00 dengan nilai tengah.
- **Dampak di layar:** Panel mingguan bisa menyiratkan pemulihan memburuk pada minggu ketika cara hitung resmi sistem sendiri menyimpulkan sebaliknya.
- **Perbaikan yang disarankan:** Samakan panel mingguan ke nilai tengah tahan-outlier seperti modul lain, atau tampilkan keduanya bila berbeda arah.
- **Kelayakan:** BISA SEKARANG — data mingguan yang sama, tanpa kebutuhan data baru.

### S-14 — Pengukuran napas terlalu kasar sehingga kartunya hampir selalu bilang "stabil"

Napas saat tidur hanya tersimpan sebagai angka bulat (14 sampai 19), sehingga rentang kebiasaannya hanya bisa melebar dengan lompatan kasar dan perubahannya sulit terlihat.

- **Keparahan:** Rendah
- **Bukti angka:** Dari hari yang bisa dinilai, napas berlabel "normal untukmu" pada 84,4% hari — di atas garis 80% yang dipakai audit ini sebagai tanda ambang kurang peka — dan nada kartunya netral pada 45 dari 45 hari. Lebar rentang kebiasaannya pada hitungan terakhir persis satu lompatan kasar (1,48), lebih lebar daripada sebaran sebenarnya datanya sendiri (1,07). Perlu dicatat: nada netral memang pilihan desain yang disengaja untuk napas (penyimpangan dua arah sama-sama hanya dicatat), jadi separuh temuan ini adalah keterbatasan data, bukan kesalahan aturan.
- **Dampak di layar:** Kartu napas hampir tidak pernah memberi informasi baru; kenaikan napas sebesar 1 kali per menit — yang dalam literatur terkait berarti — berada persis di tepi kemampuan deteksi hitungan ini.
- **Perbaikan yang disarankan:** Pertahankan desain netralnya, tetapi tambahkan catatan di kartu bahwa resolusi data napas adalah angka bulat; jangan menurunkan ambang paksa karena itu hanya memindahkan kekasaran, bukan menghilangkannya.
- **Kelayakan:** TIDAK ADA ALTERNATIF JUJUR dengan data saat ini — ketelitian desimal napas tidak disediakan sumber datanya. Status: pertahankan dengan catatan.

### S-15 — Label stres mingguan sering berada persis di tepi batas, padahal angka stres terbukti bisa direvisi

Kartu stres mingguan berganti tingkat pada selisih rata-rata 3 poin; sebagian besar hari, selisih nyata berada sangat dekat dengan angka itu.

- **Keparahan:** Sedang
- **Bukti angka:** Dari 49 hari yang selisih stres mingguannya terhitung, 20 hari (40,8%) berada dalam pita 2 sampai 4 poin — cukup dekat ke batas 3 sehingga revisi data kecil saja membalik tingkat kartu dari "stabil" menjadi "naik" atau sebaliknya. Bahwa revisi seperti itu benar-benar terjadi sudah terbukti pada S-03 (angka satu hari berubah 11 → 21 → 34).
- **Dampak di layar:** Kartu stres bisa berganti nada dari minggu ke minggu bukan karena pola tubuh berubah, melainkan karena angka yang direvisi menggeser selisih melewati batas.
- **Perbaikan yang disarankan:** Beri pita penahan di sekitar batas (misalnya tingkat hanya berubah bila selisih melewati 3 dengan margin, atau bertahan dua minggu berturut-turut).
- **Kelayakan:** BISA SEKARANG — aturan penahan murni logika tampil di atas angka yang sudah ada.

## Yang sudah benar — pertahankan

- **Cara menghitung kebiasaan tahan terhadap satu hari ekstrem.** Uji suntik satu nilai ekstrem 200 ke jendela detak jantung istirahat: patokan tengah tidak bergeser sama sekali (tetap 51,0) dan lebar rentangnya tidak berubah, sementara rata-rata polos bergeser +6,47. Pilihan cara hitung ini tepat dan didukung literatur baseline pribadi (Lampiran Teknis).
- **Data kosong tidak diisi nol.** Di ketiga modul, nilai kosong dikeluarkan dari hitungan per ukuran dan hari target yang kosong menghasilkan "tidak dinilai", bukan angka karangan — kecuali cabang hutang tidur pada S-12. Ini sesuai prinsip null jujur proyek.
- **Syarat dua hari berturut-turut pada kartu penyimpangan bekerja.** Penyimpangan satu hari muncul 11 kali, tetapi yang tampil sebagai peringatan penuh hanya 3 hari (19 Oktober, 3 dan 4 November) — sisanya tertahan sebagai derau satu hari, sesuai dukungan literatur untuk aturan alarm menetap.
- **Penjelasan Body Battery dan stres jujur apa adanya.** Kartu penjelasannya menampilkan angka mentah pendamping dan label keterbatasan yang persis seperti anjuran literatur (skor gabungan Garmin tidak dibuka rumusnya dan belum teruji sebagai skor; skor stres Garmin bukan ukuran stres yang dirasakan). Tidak ada hitungan tambahan yang perlu diaudit di kartu ini.
- **Kasus tepi simpangan nol ditangani eksplisit dan tidak pernah terjadi.** Bila lebar rentang kebiasaan nol, kode memilih jalur perbandingan langsung dan tidak membagi dengan nol; pada 62 hari nyata jalur itu tidak terpakai satu kali pun. Penjepitan posisi batang rentang hanya menyentuh 9 dari 227 tampilan (4,0%).
- **Batas detak jantung ekstrem tidak hilang — ia memang bukan milik ketiga modul ini.** Ketiga modul tidak memakai detak jantung maksimum harian sama sekali (pencarian kode: nol rujukan), sehingga tidak ada jalur bagi lonjakan detak sesaat untuk mengotori patokan kebiasaan; batas 200 itu hidup di jalur aktivitas dan regangan, tempat yang benar. Detak istirahat nyata maksimum 60, jadi tidak ada pencilan ekstrem yang lolos tanpa saringan pada data ini.

## Lampiran Teknis

Lampiran ini satu-satunya tempat istilah teknis dipakai. Penjelasan awam singkat diberikan saat pertama disebut.

### Istilah

- **z-score** (di teks utama disebut "besar penyimpangan"): jarak nilai hari ini dari patokan kebiasaan, diukur dalam satuan lebar rentang kebiasaan. Nilai 1 berarti tepat di tepi rentang biasa.
- **MAD / sd_robust** (di teks utama disebut "lebar rentang kebiasaan"): sebaran tahan-outlier; dihitung dari nilai tengah mutlak penyimpangan, dikali tetapan 1,4826 agar setara simpangan baku pada data normal.
- **nValid / n** (di teks utama disebut "jumlah malam/hari yang datanya tercatat"): banyaknya hari yang benar-benar punya nilai dan ikut dihitung.
- **median**: nilai tengah sesudah diurutkan; dipakai sebagai patokan "kebiasaan".

### Rumus persis per modul

**baselines.py** — fungsi `robust_stats`, `posisi_dan_z`, `makna_dari_z`, `compute_and_store`. Patokan = median jendela; lebar = median(|x − median|) × 1,4826 (tetapan `faktorMad` dari config); rentang normal = patokan ± 1 lebar; besar penyimpangan z = (nilai − patokan) / lebar; posisi dari perbandingan nilai terhadap rentang. Jendela: 28 hari kalender sebelum tanggal target (target tidak ikut), hanya hari `status_siang` ∈ {PENUH, STANDAR} dan `date_finality` = FINAL dan tidak dikecualikan lewat `life_events`; per metrik hanya nilai non-null yang dihitung. Sampel minimum `minSampel` = 14; di bawah itu status "kalibrasi", z NULL. Lebar = 0: z = 0 bila nilai = patokan, selain itu NULL dan posisi dari perbandingan langsung. Label makna: |z| ≤ `ambangMaknaZ` = 1,0 → "Stabil"; polaritas per metrik dari config (hrv/tidur: lebih tinggi baik; rhr/stres: lebih rendah baik; respirasi: netral). Skala batang: patokan ± 2,5 lebar dijepit batas fisiologis per metrik, posisi dijepit 3–97. Metrik: hrv (`hrv_last_night`, ms), rhr (`resting_hr`, bpm), tidur (`sleep_seconds`/3600, jam), stres (`stress_avg`), respirasi (`respirasi_tidur`). Dukungan paper: baseline pribadi median+MAD didukung P02, P11, P22, P23 pada `PAPER_RESEARCH_2026.md`; tetapan 1,4826 adalah tetapan konsistensi statistik baku, bukan dari paper proyek; panjang jendela 28, sampel minimum 14, dan ambang z 1,0 adalah konvensi proyek tanpa sumber paper langsung.

**wave1_features.py F01** — fungsi `penanda_harian`, `_z_dan_buruk`, `hitung_f01`. Per tanggal: jendela 28 hari kalender sebelumnya **tanpa** saringan kelengkapan/finalitas/pengecualian (perbedaan ini akar S-02), per sinyal hanya nilai non-null; z dan lebar memakai `robust_stats` yang sama; sinyal "menyimpang buruk" bila z ≥ +1,0 untuk arah buruk tinggi (rhr, respirasi tidur, respirasi bangun) atau z ≤ −1,0 untuk arah buruk rendah (hrv, langkah, tidur); ambang memakai `ambangMaknaZ` config yang sama. Penanda per-hari aktif bila jumlah sinyal buruk ≥ 2; `hitung_f01.aktif` final mensyaratkan hari ini dan kemarin sama-sama aktif (aturan menetap dua hari, didukung P23; mekanisme deviasi multi-sinyal didukung P11/P22). Sinyal: rhr, hrv, respirasi tidur, respirasi bangun, langkah (`steps`), tidur. Ambang ≥2 sinyal adalah konvensi proyek.

**wave1_features.py F02** — fungsi `hitung_f02`, `_sd_sampel` (= `statistics.stdev`, simpangan baku sampel berbagi n−1), `_geser_referensi` (jam mulai digeser dengan referensi 18:00 = 1080 menit agar tidak terpotong tengah malam; titik tengah = mulai + durasi/2 pada sumbu yang sama). Jendela kalender 28 hari sampai tanggal akhir; hanya malam dengan `sleep_start_local` dan `sleep_end_local` non-null. SD utama tampil bila n ≥ 7; tren membandingkan SD 7 malam valid terakhir melawan 7 malam valid sebelumnya (bukan jendela kalender), masing-masing tampil bila n ≥ 5. Dukungan paper: P04/P06 mendukung keteraturan tidur sebagai metrik perilaku dan proksi simpangan baku jam sebagai pengganti jujur karena SRI persis mustahil tanpa status tidur-bangun kontinu; ambang tren ±10 menit dan SD 45 menit di mesin wawasan adalah konvensi proyek.

**wave1_features.py F03** — fungsi `hutang_tidur_saldo`, `hitung_f03`. Saldo berurutan per hari menaik: saldo ← saldo × 0,5^(1/paruhWaktuHari), paruh waktu = 14 hari dari config blok `gelombang1` (faktor luruh harian 0,9517); lalu bila durasi ada: defisit (kebutuhan 8 jam − durasi, bila positif) ditambahkan, surplus dikurangkan dengan lantai 0. Bila durasi NULL: hanya peluruhan yang berjalan (akar S-12). Tanpa peluruhan total defisit bersih 62 hari = 210,83 jam. Dukungan paper: P05 hanya mendukung prinsip akumulasi dengan peluruhan lambat; nilai paruh waktu 14 dan model defisit linear adalah tetapan proyek tanpa sumber paper.

**wave1_features.py F04** — fungsi `hitung_f04`. Tanpa hitungan turunan: menampilkan nilai Body Battery hari terakhir (maks/min/terakhir/terisi/terkuras) beserta komponen mentah hari yang sama dan label keterbatasan verbatim dari P12 (Body Battery) dan P13 (stres). Status: SUDAH VALID.

**wave1_features.py F05** — fungsi `hitung_f05`, `_rata` (= mean aritmetika nilai non-null; mengembalikan mean dan n; tanpa gerbang n minimum di modul ini). Jendela 7 hari kalender terakhir melawan 7 hari sebelumnya untuk stres (selisih = mean 7 terakhir − mean 7 sebelumnya); metrik lain (tidur, rhr, hrv, respirasi tidur) hanya rata-rata 7 hari terakhir. Dukungan paper: P15 mendukung panel mingguan empat sinyal malam sebagai konteks; pemakaian mean dan ambang selisih stres 3 di mesin wawasan adalah konvensi proyek.

**insight_engine.py** — fungsi `compute_block` dan pembentuk item per kartu; mengurutkan kandidat menurut skor tetap lalu menandai tampil maksimal 5 (`MAKS_TAMPIL`). Ambang persis: tidur-kurang — kekurangan ≥2 jam → prioritas (skor 100), ≥1 → perhatian (60), >0 → perhatian (45), selain itu baik (20); syarat n ≥ 4. Skenario hutang 7 hari — memakai penyalinan persis langkah F03 dari saldo saat ini dengan dua asumsi durasi tetap (sesuai kebutuhan; sesuai rata-rata 7 hari); tingkat prioritas bila saldo skenario pola ≥ saldo kini (skor 95), selain itu perhatian (55). Deviasi — prioritas (90) bila F01 final aktif; selain itu selalu baik (15) dengan kalimat templat berklaim "0 dari N" (akar S-01) dan tanpa pemeriksaan status kalibrasi (akar S-09). Keteraturan — tren titik tengah ≥ +10 menit → perhatian (50); ≤ −10 → baik (25); selain itu SD ≥ 45 → perhatian (50), selain itu baik (25); syarat nValid ≥ 7. Stres — selisih ≥ +3 → perhatian (55); ≤ −3 → baik (18); selain itu baik (18); syarat n ≥ 4. Pemulihan — dari z HRV baseline: z ≥ 1 → baik (22), z ≤ −1 → perhatian (58), di antaranya baik (22); aturan penyeimbang menurunkan baik → perhatian (58) bila Body Battery terakhir ≤ 10 atau tidur semalam < 5 jam. Seluruh ambang dan skor mesin wawasan adalah konvensi tertulis proyek tanpa sumber paper langsung.

### Tabel distribusi (keluaran `analysis_stat.py` bagian 1, 2, 7, 7b)

Baselines, replikasi 62 hari: hrv aktif 45 / kalibrasi 17, posisi normal 29 (64,4%), bawah 10, atas 6 · rhr aktif 46 / kalibrasi 16, normal 28 (60,9%), atas 10, bawah 8 · tidur aktif 45 / kalibrasi 17, normal 32 (71,1%), atas 8, bawah 5 · stres aktif 46 / kalibrasi 16, normal 26 (56,5%), bawah 14, atas 6 · respirasi aktif 45 / kalibrasi 17, normal 38 (84,4%), bawah 5, atas 2, nada netral 45/45. Hari aktif pertama: rhr dan stres 2026-10-17; hrv, tidur, respirasi 2026-10-18 (n jendela = 14). Jendela sebelum 2026-12-01: lolos saringan 22/28 (ditolak: 5 hari PARSIAL, 1 hari STANDAR tetapi SEMENTARA; satu hari lain PARSIAL sekaligus SEMENTARA).

F01: jumlah sinyal buruk per hari {0: 41, 1: 10, 2: 7, 3: 1, 4: 1, 5: 2}; aktif per-hari 11/62 (17,7%); aktif final dua hari hanya 3 hari. Per sinyal memburuk: rhr 10/62 (16,1%), respirasi bangun 9/62 (14,5%), hrv 8/62 (12,9%), respirasi tidur 7/62 (11,3%), tidur 6/62 (9,7%), langkah 1/62 (1,6%).

Mesin wawasan, rekonstruksi historis 62 hari: total item terbit 289 (baik 112, prioritas 119, perhatian 58); yang bertanda tampil 281. Per kartu: tidur-kurang prioritas 58/58 · skenario prioritas 58, perhatian 3 (dari 61) · deviasi baik 59, prioritas 3 (dari 62) · pemulihan perhatian 34, baik 11 (dari 45) · stres perhatian 20, baik 35 (dari 55) · keteraturan perhatian 1, baik 7 (dari 8; kartu baru bisa terbit setelah jumlah malam tercatat ≥ 7).

### Tabel sensitivitas jendela (bagian 3; format median/lebar/z, tersaring)

Target 2026-12-01 — hrv: jendela 21 → 87,00/4,45/+1,80 (n=16); 28 → 84,50/8,15/+1,29 (n=22); 35 → 85,50/6,67/+1,42 (n=28). rhr: 21 → 51,00/4,45/−0,90; 28 → 51,00/4,45/−0,90; 35 → 51,00/3,71/−1,08 (membalik sisi ambang). tidur: 21 → 4,74/0,55/−0,53; 28 → 4,74/0,81/−0,36; 35 → 4,71/0,90/−0,29. stres (dari data harian terbaru, nilai 34): 21 → 25,50/3,71/+2,29; 28 → 25,50/3,71/+2,29; 35 → 25,00/4,45/+2,02 — bandingkan simpanan lama z = −1,21 pada nilai 21 (S-03). respirasi: 21 → 15,50/1,48/−0,34; 28 → 16,00/1,48/−0,67; 35 → 16,00/1,48/−0,67. langkah (tersaring, pembanding tambahan di luar lima metrik baselines): 21 → 2922/1492,98/+5,55; 28 → 2922/1585,64/+5,22; 35 → 3122,50/1882,90/+4,29. Ringkasan 7 hari terakhir: rentang z antar-jendela maksimum hrv 2,42; langkah 1,25; tidur 0,97; stres 0,79; rhr 0,67 dengan pembalikan label 4/7 hari; respirasi 0,34 tanpa pembalikan.

### Tabel F02 sub-sampel (bagian 4; menit)

Titik tengah tidur: SD 14 malam 36,5; 7 pertama 47,4; 7 terakhir 24,0; rentang tinggalkan-satu 27,4–38,0; SD populasi (berbagi n) 35,2. Jam mulai: 56,1; 56,6; 56,9; tinggalkan-satu 50,1–58,4; populasi 54,1. Jam bangun: 42,7; 45,5; 43,1; tinggalkan-satu 36,3–44,4; populasi 41,1. Ke-14 malam valid: 2026-11-18 s.d. 2026-12-01; tren membandingkan blok malam valid 25 Nov–1 Des melawan 18–24 Nov.

### Tabel F03 sensitivitas (bagian 5; jam)

Paruh waktu 7 → 35,82; 14 → 66,85; 28 → 108,79; tanpa peluruhan → 210,83. Kebutuhan (paruh 14): 7,0 → 47,25; 7,5 → 57,05; 8,0 → 66,85; 8,5 → 76,65. Defisit rata-rata malam valid 3,51 jam/malam. Malam NULL: 2026-10-01 (saldo 0 → 0,00; kontrafaktual malam tanpa tidur 8,00) dan 2026-10-13 (34,93 → 33,25; kontrafaktual 41,24).

### Tabel mean melawan median (bagian 6 dan 8)

F05, 7 hari terakhir melawan 7 sebelumnya — tidur: mean 4,60 vs median 4,43; sebelumnya 4,77 vs 4,72; selisih mean −0,17, median −0,28. rhr: 47,86 vs 48,00; sebelumnya 50,57 vs 50,00; selisih −2,71 vs −2,00. hrv: 82,43 vs 90,00; sebelumnya 85,00 vs 89,00; selisih mean −2,57, median +1,00 (berbalik tanda). respirasi: 15,14 vs 15,00; sebelumnya 15,57 vs 15,00; selisih −0,43 vs 0,00. stres: 26,00 vs 27,00; sebelumnya 22,29 vs 22,00; selisih mean +3,71, median +5,00.

Seluruh 62 hari (mean / median / simpangan baku sampel / lebar robust / min / maks): resting_hr 52,00 / 52,00 / 3,27 / 2,97 / 45 / 60 · hrv 78,68 / 82,00 / 13,10 / 11,86 / 44 / 97 (n=60) · tidur 4,49 / 4,62 / 1,35 / 1,08 / 1,39 / 7,95 jam (n=60) · stres 27,66 / 27,00 / 8,10 / 5,93 / 11 / 59 · langkah 5376,56 / 3345,50 / 3621,61 / 2233,54 / 248 / 13154 · respirasi tidur 15,75 / 16,00 / 1,07 / 1,48 / 14 / 19 (n=60; nilai unik hanya {14,15,16,17,18,19}).

Uji pencilan sintetis (bagian 8): jendela rhr tersaring n=22, median 51,00, lebar 4,45, mean 51,09. Tambah satu nilai 120 → median 51,00, lebar 4,45, mean 54,09. Tambah satu nilai 200 → median 51,00, lebar 4,45, mean 57,57. Detak maksimum harian (`max_hr`) di data: min 86, maks 179, nol hari di atas batas pencilan 200; ketiga modul tidak merujuk `max_hr`, `hrMaks`, atau `hrOutlierBatas` sama sekali.

Kelengkapan data (bagian 0): null per kolom dari 62 hari — resting_hr 0, stres 0, steps 0, respirasi bangun 0, Body Battery terakhir 0; hrv 2, tidur 2, respirasi tidur 2 (hari yang sama: 2026-10-01 dan 2026-10-13); jam mulai/bangun tidur 48 (77,4%), hanya hadir sejak 2026-11-18. Status siang: STANDAR 51, PARSIAL 11, PENUH 0. Finalitas: FINAL 59, SEMENTARA 3 (2026-11-29, 11-30, 12-01). Pengecualian baseline lewat catatan hidup: 0 baris.

Rumus perbaikan S-12 (bekukan saldo pada malam NULL): pada `hutang_tidur_saldo`, untuk durasi None ganti langkah menjadi saldo ← saldo (tanpa peluruhan, tanpa defisit) dan catat tanggal sebagai malam tak ternilai; saldo akhir dan riwayat malam valid tidak berubah selain pada dua tanggal itu. Rumus penyamaan S-02: terapkan predikat kelolosan yang sama dengan `baselines.compute_and_store` (siang ∈ {PENUH, STANDAR} ∧ final = FINAL ∧ tidak dikecualikan) di dalam `penanda_harian` saat membangun jendela tiap sinyal; kebutuhan data sudah terpenuhi oleh tabel `completeness`, `date_finality`, dan `life_events` yang ada.

## Rekomendasi peran Computation (format MSG-GBG)

```
ID: MSG-GBG-20261202-AUDIT-STAT-01
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Perbaiki kalimat dan status kartu penyimpangan (S-01, S-09)
BUKTI: Kalimat "0 dari 6" terbit pada 18 hari dengan 1–5 sinyal memburuk (termasuk 5 sinyal pada 2026-11-02 dan 2026-11-11); kartu bernilai "baik" pada 14 hari saat semua sinyal masih kalibrasi; aktif final hanya 3 hari dari 11 hari aktif per-hari (analysis_stat.py bagian 2, 7, 7b).
TINDAK LANJUT: DECISION_NEEDED dari user untuk tingkat tengah "sedang dipantau"; implementasi kalimat dari angkaKunci dan gerbang kalibrasi = BISA SEKARANG.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-02
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Samakan patokan kebiasaan antar modul dan hitung ulang saat data direvisi (S-02, S-03)
BUKTI: 2026-12-01 HRV z +1,29 (baselines, n=22 tersaring) melawan +0,87 (F01, n=28 tanpa saringan); respirasi lebar 1,48 melawan 0,74; stres tersimpan 21 melawan data harian terbaru 34 dengan z berbalik dari −1,21 ke +2,29 (bagian 0, 2b, 3).
TINDAK LANJUT: Terapkan predikat kelolosan baselines di penanda_harian F01 dan picu hitung ulang derived_daily saat baris daily berubah; keduanya BISA SEKARANG.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-03
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Hutang tidur tampil sebagai rentang tetapan, bukan satu angka presisi (S-05, S-12)
BUKTI: Saldo akhir 35,82 / 66,85 / 108,79 jam untuk paruh waktu 7 / 14 / 28 hari dari data yang sama; malam NULL 2026-10-13 meringankan saldo sekitar 8 jam (bagian 5).
TINDAK LANJUT: Tampilkan rentang paruh 7–28 hari atau label tetapan di UI; bekukan saldo pada malam NULL; BISA SEKARANG.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-04
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Keteraturan tidur — label jendela jujur dan syarat malam minimum untuk kesimpulan perubahan (S-06, S-07)
BUKTI: nValid 14 dari jendela 28 hari, seluruhnya 2026-11-18..12-01 (48/62 hari tanpa timestamp); SD titik tengah sub-sampel 47,4 melawan 24,0 menit, rentang 64% dari SD utama 36,5 (bagian 4).
TINDAK LANJUT: Label "14 malam tercatat sejak 18 Nov" sekarang; kesimpulan tren hanya bila tiap kelompok ≥7 malam dan selisih bertahan pada hitungan tahan-outlier; BISA SEKARANG. Riwayat sebelum 18 Nov TIDAK ADA ALTERNATIF JUJUR.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-05
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Ambang absolut yang terpicu kronis diganti relatif terhadap kebiasaan pengguna (S-04, S-08, S-15)
BUKTI: Tidur-kurang prioritas 58/58 terbit (kekurangan 2,59–4,96 jam, selalu ≥2); pemicu penyeimbang pemulihan terpenuhi 46/62 hari dan pemulihan berakhir perhatian 34/45; selisih stres dalam pita rapuh 2–4 poin pada 20/49 hari (bagian 6, 7, 7b).
TINDAK LANJUT: Ambang relatif + pita penahan untuk stres; BISA SEKARANG. Langkah dikeluarkan dari sinyal buruk sampai data lama pakai tersedia (S-11, BUTUH DATA BARU untuk normalisasi penuh).
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-06
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Pertahankan yang sudah valid
BUKTI: Uji pencilan sintetis 200 pada jendela rhr: median dan lebar tidak bergeser (51,00 / 4,45) sementara mean bergeser +6,47; nol pengisian nol pada nilai kosong di ketiga modul; aturan menetap dua hari menahan 11 hari aktif per-hari menjadi 3 peringatan tampil; F04 sesuai P12/P13; lebar nol tidak pernah terjadi pada 62 hari (bagian 1, 2, 8).
TINDAK LANJUT: Jangan ubah mesin median+MAD baselines, prinsip null jujur, aturan dua hari F01, dan label F04. Panel mingguan F05 disamakan ke median (S-13) tanpa mengubah modul lain.
```
