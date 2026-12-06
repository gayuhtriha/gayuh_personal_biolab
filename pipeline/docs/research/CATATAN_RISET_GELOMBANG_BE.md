# CATATAN RISET GELOMBANG B+E — Blueprint v2.0 (M10, M6, M9, M11)

Ditulis 2026-12-02 bersama pembangunan `brief_malam.py`,
`konteks_hidup.py`, `healthspan.py`, `rencana_adaptif.py` dan
`tests_frag_waveBE.py` (T100, T101, T106, T107). Semua aturan di
bawah ini deterministik, dihitung kode, dan dinyatakan terbuka
di blok keluarannya — mengikuti prinsip desain eksperimen
K-Dense (`experimental-design`: definisi operasional ditulis
sebelum hasil dilihat; `hypothesis-generation`: pola binned
adalah kandidat penjelasan, bukan bukti sebab-akibat — karena
itu setiap klaim kelompok wajib membawa label Confidence
Guardrail dan bahasa blok selalu "pola dari datamu", bukan
vonis).

## 1. Klasifikasi sesi beban tinggi (dipakai M6 + sorotan M10)

Satu aktivitas disebut sesi beban tinggi bila memenuhi SALAH
SATU dari:

- durasi >= 120 menit; atau
- durasi >= 60 menit DAN detak jantung rata-rata >= 140 bpm; atau
- beban linear proyek >= 100, dengan beban linear =
  durasi (menit) x detak rata-rata / detak maks pribadi (195).

Alasan: TRIMP Banister modul Gelombang A belum tentu tersedia
saat modul ini berjalan, jadi ambang tidak boleh bergantung
padanya. Tiga jalur di atas hanya memakai kolom activities yang
selalu ada (durasi, detak rata-rata). Jalur 120 menit menangkap
sesi panjang berdetak sedang (tenis 3-4 jam, bersepeda panjang);
jalur 60 menit + 140 bpm menangkap sesi sedang yang benar-benar
keras; jalur beban >= 100 menyelaraskan dengan skala beban
harian proyek yang sudah dikenal (strain_recovery). Pada data
nyata, klasifikasi ini menandai 13 hari beban tinggi sebelum
1 Des 2026 — cukup untuk sorotan M10 berlabel "pola" (n >= 8).

Konsekuensi yang disadari: lari 45 menit berdetak 155 TIDAK
termasuk beban tinggi (beban linearnya ±36). Itu disengaja —
pemicu M6 mencari hari yang menyimpang TANPA penjelasan
olahraga besar; sesi lari biasa memang bukan penjelasan yang
dicari blueprint untuk syarat "tanpa olahraga berat".

## 2. Episode terbuka & kandidat pulih (M6)

- Episode mulai: entri life_events bertipe `sakit` atau
  `cedera` (dua tipe mulai yang diakui kode).
- Episode tutup: entri sesudahnya bertipe `pulih`, `sembuh`,
  `pulih_sakit`, `pulih_cedera`, atau `selesai_pulih`.
- Preset config saat ini BELUM mempunyai tipe tutup, jadi
  episode yang tercatat akan tetap terbuka sampai tipe tutup
  ditambahkan ke config / entri ditandai pulih. Ini dinyatakan
  di docstring modul dan di blok, bukan disembunyikan. Entri
  mulai kedua saat episode terbuka memperpanjang episode yang
  sama (sejak = entri pertama).
- "Kembali normal" dibaca dari derived_daily: posisi
  "normal untukmu" (atau "normal") ATAU |z| <= 1, untuk KEDUA
  metrik (RHR dan HRV) pada KEDUA hari terakhir berturut-turut
  (kemarin dan tanggal target). Satu hari/metrik tanpa penilaian
  = belum bisa dipastikan, bukan dianggap normal.
- Batas data jujur: derived_daily saat ini baru terisi sejak
  17 Nov 2026, jadi kandidat hanya bisa dinilai pada jendela
  itu.

## 3. Pemicu pengecualian (M6) dan frekuensi historisnya

Aktif bila (z HRV <= -2 ATAU z stres >= +2 pada tanggal itu)
DAN tidak ada sesi beban tinggi hari itu. Ambang ±2 dipilih
karena blueprint meminta pertanyaan konteks hanya pada hari
yang "jauh" menyimpang (exception-based, menggantikan ceklis
harian F11) — ambang ±1 akan menyala terlalu sering untuk
disebut pengecualian.

Hasil pada data nyata (target 2 Des 2026): pemicu AKTIF pada
2 Des (z HRV -4,99; z stres +4,72; tidak ada sesi hari itu).
Frekuensi historis: 3 dari 16 hari yang punya penilaian
penyimpangan = 18,8% (tanggal aktif: 19 Nov, 25 Nov, 2 Des
2026). Terhadap seluruh 63 hari data, angkanya 4,8% — tetapi
penyebut yang jujur adalah 16 hari yang dinilai, karena 47 hari
awal belum punya derived_daily. Kisaran acuan blueprint
10-15% hari: angka teramati 18,8% sedikit di atas kisaran itu,
dengan n kecil (16 hari) — dicatat apa adanya; ambang TIDAK
diubah diam-diam untuk mengejar kisaran, karena mengubah
ambang demi target frekuensi adalah penyesuaian sesudah melihat
hasil. Bila cakupan derived_daily meluas, frekuensi ini layak
dinilai ulang lewat keputusan tercatat.

## 4. Pilihan kelompok (bin) peta tebing (M9)

- Tidur: bin tetap <4, 4-5, 5-6, 6-7, >=7 jam (sesuai
  spesifikasi gelombang). Hasil malam D dipasangkan dengan
  HRV malam berikutnya (hrv_last_night baris D+1) dan RHR esok
  (resting_hr baris D+1); n bin = jumlah pasangan lengkap itu.
  Bin tetap (bukan kuartil) dipilih karena ambang jam tidur
  bermakna awam dan bisa dibandingkan antar waktu.
- Beban mingguan: minggu kalender Senin-Minggu yang PENUH di
  dalam rentang data, dan minggu berikutnya punya >= 4 malam
  HRV. Nilai minggu = jumlah beban linear proyek (dinyatakan
  eksplisit "beban linear proyek (proksi, bukan TRIMP)").
  Pengelompokan kuartil (batas dari statistics.quantiles
  method="inclusive") karena skala beban tidak punya ambang
  awam yang mapan. Hasil nyata: 7 minggu dinilai, kuartil
  berisi 1-2 minggu -> semua berlabel "data belum cukup" dan
  ambang tebing beban TIDAK dinyatakan. Itu keluaran yang
  benar untuk 63 hari data, bukan kegagalan.
- Ambang tebing hanya dinyatakan dari pasangan bin
  bersebelahan yang KEDUANYA minimal "indikasi awal" (n >= 4).
  Hasil tidur nyata: ambang antara bin <4 jam dan 4-5 jam,
  selisih nilai tengah HRV malam berikutnya 6,5 ms (87,5 ->
  81,0 ms, arah turun). Arah ini berlawanan dengan intuisi
  "tidur lebih lama = pulih lebih baik"; blok menyajikannya
  sebagai pola asosiasi dari data (bukan sebab-akibat), dan
  bin 6-7 jam serta >=7 jam masih "data belum cukup" (n = 3),
  jadi peta belum bisa bercerita tentang ujung tidur panjang.

## 5. Aturan rencana adaptif lengkap (M11)

1. Jendela pola: 42 hari terakhir sampai tanggal target.
   Kemunculan tiap hari-pekan = 6 kali.
2. Hari olahraga utama: frekuensi >= 40% DAN jumlah aktivitas
   >= 3 pada hari-pekan itu. Data nyata: Selasa 6/6 (100%),
   Minggu 5/6 (83%), Jumat 3/6 (50%).
3. Hari istirahat penuh: hari-pekan dengan jumlah aktivitas
   historis terkecil yang bukan hari utama (seri: jumlah
   terkecil, lalu indeks hari terkecil mulai Senin). Data
   nyata: Senin (0 kali).
4. Batas dasar hari utama dari kesiapan/TSB snapshot:
   zona Merah ATAU TSB < -20 -> "ringan"; zona Kuning ATAU
   TSB < 0 -> "sedang"; zona Hijau -> "boleh berat"; tanpa
   snapshot -> "sedang" (pilihan aman, dinyatakan di aturan).
5. Geser hari pertama: bila hari pertama rencana (besok)
   adalah hari utama DAN (zona Merah ATAU TSB < -20), fokusnya
   menjadi "Pemulihan aktif" berbatas "ringan".
6. Penurun jurnal: catatan sakit/cedera/donor dalam 14 hari
   terakhir -> semua hari non-istirahat menjadi "Gerak ringan
   / jalan" berbatas "ringan"; hari istirahat tetap istirahat.
7. Hari pengisi (bukan utama, bukan istirahat) bergantian
   "Gerak ringan / jalan" dan "Mobilitas & kekuatan ringan",
   dihitung dari hari pengisi pertama.
8. Rencana selalu tepat 7 hari mulai besok; setiap hari
   membawa alasan satu kalimat yang menyebut angka polanya.

## 6. Batas jujur gelombang ini

- Blok Gelombang A (pelatihTidur/kesiapan/bebanLatihan) belum
  ada di snapshot saat modul ini dibangun; semua jalur snapshot
  diuji dengan snap rekaan di tes, dan jalur cadangan DB diuji
  pada data nyata. Saat Gelombang A terbit, tidak ada perubahan
  kode yang diperlukan — modul membaca snap bila diberikan.
- Brief malam memakai baris harian tanggal target apa adanya;
  pada hari berjalan yang datanya masih parsial (mis. 2 Des:
  tidur 1,15 jam tercatat), angka tampil apa adanya sesuai
  prinsip proyek (hari berjalan memang belum final).
- Kandidat pulih dan penurun jurnal belum bisa terpicu pada
  data nyata karena life_events masih 0 baris; logikanya
  dikunci oleh fixture DB rekaan di T101.
