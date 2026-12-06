# Audit Mendalam Algoritma — Gayuh BioLab Graph

**Tanggal:** 2 Desember 2026 · **Sifat:** hanya membaca dan menguji — tidak ada
kode, data, atau pengaturan yang diubah pada ronde ini.
**Data yang diuji:** seluruh riwayat 62 hari (1 Oktober – 1 Desember 2026) dan
31 aktivitas, dihitung ulang dengan skrip yang tersimpan dan bisa dijalankan
ulang (`analysis_stat.py`, `analysis_strain.py`, `analysis_platform.py`,
`algo_fix_shadow.py` — semua di folder `docs/research/`).
**Di luar cakupan:** algoritma Ambient Strain sedang diteliti tim lain secara
terpisah; audit ini hanya mencatat titik temu antarmukanya (lihat A-16).

---

## Ringkasan — apa yang ditemukan

Mesin hitung aplikasi ini **fondasinya sehat**: cara menghitung "kebiasaan
Anda" terbukti tahan terhadap angka ekstrem, data kosong tidak pernah diisi
angka karangan, dan beberapa aturan penting sesuai dengan dukungan riset.
Tidak ditemukan flaw kritis.

Yang ditemukan adalah **37 temuan** yang perlu diperbaiki — 14 ber tingkat
berat, 19 sedang, 4 ringan. Pola terbesarnya bukan rumus yang salah hitung,
melainkan **kalimat dan label yang tampil lebih yakin daripada buktinya**:

1. **Kartu "semua normal" pernah berbohong kecil.** Pada 18 dari 62 hari,
   kartu itu menulis "0 dari 6 tanda memburuk" padahal hitungan di
   belakangnya mencatat 1–5 tanda sedang memburuk — termasuk 5 tanda pada
   2 November dan 11 November. (A-01)
2. **Angka "hutang tidur 66,85 jam" sebagian besar adalah pilihan
   pengaturan, bukan pengukuran.** Dengan data yang sama persis, pilihan
   tetapan lain yang sama wajarnya menghasilkan 35,82 jam atau 108,79 jam.
   Angka tunggal dua desimal itu terlihat jauh lebih pasti daripada
   kenyataannya. (A-05)
3. **Sebelas hari pertama, nilai beban latihan adalah angka pengganti yang
   menyamar sebagai hasil ukur.** Karena data belum cukup, program mengisi
   nilai "1,0 = seimbang sempurna" — sehingga 11 hari tampak terukur padahal
   belum. Ini menggelembungkan kesan "seimbang" dari 45,1% menjadi 54,8%
   hari. (A-17)

Ketiga flaw teratas itu sudah diuji perbaikannya lewat prototipe bayangan
(dihitung berdampingan tanpa mengubah aplikasi) dan **terbukti lebih baik**
— hasilnya di bagian "Uji bayangan" di bawah.

Ada juga kabar baik yang tegas: daftar "Sudah benar — pertahankan" di bawah
sama pentingnya. Beberapa bagian yang diaudit ternyata valid dan **tidak
boleh diubah**.

---

## Inventaris — apa saja yang dihitung aplikasi ini

| Bagian | Apa yang dihitung | Dasarnya |
|---|---|---|
| Kebiasaan personal | Patokan "biasanya Anda" untuk detak istirahat, pemulihan malam, tidur, stres, napas, langkah — dari 28 hari terakhir | Metode statistik tahan-angka-ekstrem; didukung riset (P01/P02/P22/P23) |
| Penanda penyimpangan (F01) | Hari ketika ≥2 tanda memburuk bersamaan dua hari berturut-turut | Didukung riset (P22/P23/P11) |
| Keteraturan tidur (F02) | Sebaran jam mulai/bangun/titik tengah tidur | Proksi yang diakui riset (P04/P06); bukan skor SRI resmi |
| Hutang tidur model (F03) | Saldo kekurangan tidur yang meluruh perlahan | Prinsip didukung riset (P05); **nilai tetapannya tidak dari riset** → A-05 |
| Transparansi Body Battery (F04) | Menampilkan angka Garmin apa adanya + label kejujuran | Sesuai riset (P12/P13) — valid |
| Panel mingguan (F05) | Rata-rata 4 tanda malam selama 7 hari + arah stres | Kerangka riset (P15/P13); cara merata-ratakannya bermasalah → A-13 |
| Kelengkapan data | Nilai seberapa lengkap data malam & siang tiap hari | Aturan proyek sendiri (tersimpan per hari, bisa diaudit) |
| Beban & kesiapan | Beban latihan harian, perbandingan beban minggu ini vs 4 minggu (rasio beban), label kesiapan | Rasio beban: konvensi literatur (P07) dengan catatan; label kesiapan: rumus buatan proyek, belum divalidasi riset |
| Ringkasan olahraga | Volume, zona detak, jadwal 7 hari per jenis olahraga | Hitungan langsung dari aktivitas |
| Mesin wawasan | Kartu-kartu "Wawasan Hari Ini" beserta tingkatnya (baik / perhatian / prioritas) | Aturan ambang buatan proyek di atas angka modul lain |
| Ringkasan bulanan | Angka khas per bulan untuk bahan tren & jawaban AI | Dua cara hitung hidup berdampingan → A-27 |
| Jalur tanya-jawab AI | Aturan kapan AI wajib membuka riwayat penuh | Deterministik di pipeline (valid); jembatan di layar chat terputus → A-29 |
| Mesin susulan | Aturan mencoba lagi mengambil data yang terlambat | Ambang buatan proyek, belum pernah diuji → A-30 |
| Catatan kesehatan & peristiwa | MCU/lab dan jurnal — **tidak ada skor turunan** (tidak ada "usia kesehatan" karangan) | Valid — memang tidak mengarang skor |

---

## Daftar temuan

Format tiap temuan: **judul awam** — penjelasan satu kalimat · tingkat ·
bukti angka kunci · bisa diperbaiki sekarang / butuh data baru / tidak ada
perbaikan jujur. Kode di kurung (S/T/P) adalah nomor temuan di laporan bagian
tim, tempat bukti lengkapnya tersimpan.

### A. Kartu wawasan & penanda penyimpangan

**A-01 — Kartu "semua normal" bilang nol masalah padahal sampai 5 tanda
memburuk** (S-01) · **Berat** · Kalimat kartunya ditulis tetap, bukan dari
hitungan sebenarnya: 18/62 hari kalimatnya salah fakta, termasuk 2 hari
dengan 5 tanda memburuk. · *Bisa sekarang* — prototipe FIX-1.

**A-02 — Dua kartu memakai angka "kebiasaan Anda" yang berbeda untuk hari
yang sama** (S-02) · **Berat** · Satu kartu menyaring hari tak lengkap sebelum
menghitung kebiasaan, kartu lain tidak: pemulihan malam 1 Des dinilai
"optimal" oleh satu kartu dan "biasa" oleh kartu lain; lebar rentang napas
berbeda dua kali lipat (1,48 vs 0,74). · *Bisa sekarang.*

**A-03 — Angka stres hari ini muncul sebagai dua angka berbeda dalam satu
layar** (S-03) · **Berat** · Hitungan kebiasaan memakai sisa angka lama (21)
sementara data terbaru hari itu sudah 34; kesimpulan berbalik dari "lebih
tenang" menjadi "di atas kebiasaan". · *Bisa sekarang.*

**A-04 — Kartu peringatan tidur selalu menyala pada tingkat paling
darurat** (S-04) · Sedang · Tingkat "prioritas" terbit 58 dari 58 kali
(100%) karena kekurangan tidur memang selalu di atas batas tetap 2 jam —
peringatan yang selalu darurat berhenti dibaca, dan perubahan membaik/
memburuk tak terlihat. · *Bisa sekarang* (ambang dibandingkan dengan
kekurangan biasanya pengguna sendiri).

**A-05 — Angka "hutang tidur 66,85 jam" sangat tergantung satu angka
pilihan di pengaturan** (S-05) · **Berat** · Tetapan "kecepatan lupa" 7/14/28
hari menghasilkan 35,82 / 66,85 / 108,79 jam dari data yang sama; riset
hanya mendukung prinsipnya, bukan nilai tetapannya. · *Bisa sekarang*
(tampilkan sebagai rentang) — prototipe FIX-2.

**A-06 — Kesimpulan "jadwal tidurmu mulai lebih teratur" bertumpu pada
angka yang mudah goyah** (S-06) · **Berat** · Kesimpulan diambil dari
membandingkan 7 malam melawan 7 malam; kedua kelompok kecil itu kestabilan
angkanya berbeda jauh (sebaran 47,4 vs 24,0 menit) dan selisihnya sebesar
64% dari angka utama yang ditampilkan. · *Bisa sekarang* (syarat jumlah
malam minimum + hitungan tahan-angka-ekstrem untuk kesimpulan perubahan).

**A-07 — Jendela "28 hari" keteraturan tidur sebenarnya hanya berisi 14
malam** (S-07) · Sedang · Jam tidur kosong pada 48/62 hari (77,4%) — hanya
tercatat sejak 18 November; label jendelanya menyiratkan data lebih banyak
daripada yang ada. · *Pelabelan bisa sekarang; riwayat lama tidak bisa
dibuat ulang secara jujur.*

**A-08 — Kartu pemulihan hampir selalu berakhir "perlu perhatian"**
(S-08) · Sedang · Aturan penurun tingkatnya terpicu oleh pola yang memang
kronis pada pengguna (tidur <5 jam pada 70% malam), sehingga 34/45 hari
(75,6%) berakhir "perhatian" — sinyalnya jenuh. · *Bisa sekarang.*

**A-09 — Saat data belum cukup untuk menilai, kartu tetap bilang
"baik"** (S-09) · **Berat** · Pada 14 hari pertama semua tanda masih masa
penyesuaian, tetapi kartu tetap terbit bernilai "baik"; total "baik"
59/62 hari (95,2%). · *Bisa sekarang* (kartu ditahan / berlabel "data
belum cukup" selama masa penyesuaian).

**A-10 — Label detak jantung istirahat berubah-ubah hanya karena pilihan
lama jendela hitung** (S-10) · Sedang · Memakai jendela 21 vs 28 vs 35 hari
membalik label pada 4 dari 7 hari terakhir; rentang nilai pemulihan antar
jendela sampai 2,42. · *Bisa sekarang* (satu jendela kanonis + penanda
ketidakpastian).

**A-11 — Sinyal langkah hampir tidak pernah bisa memburuk, dan langkah
rendah sebagian berarti jam sedang tidak dipakai** (S-11) · Sedang ·
Langkah dinilai memburuk hanya 1/62 hari (1,6%); 33/62 hari di bawah 4.000
langkah, dan tanpa catatan lama pakai, "sedikit bergerak" tak bisa
dipisahkan dari "jam dilepas". · *Tampilan bisa sekarang; pemisahan
penyebab butuh data baru (lama pakai jam).*

**A-12 — Malam tanpa data membuat hutang tidur terlihat lebih ringan**
(S-12) · Ringan · Malam kosong tetap meluruhkan saldo (±8 jam pada contoh
13 Oktober) seolah malam itu netral, padahal tidak diketahui. Hanya 2 malam
yang terkena. · *Bisa sekarang* (bekukan saldo pada malam tanpa data).

**A-13 — Panel mingguan memakai rata-rata biasa, dan untuk satu ukuran
arah kesimpulannya berbalik** (S-13) · Sedang · Perubahan pemulihan
mingguan −2,57 dengan rata-rata biasa vs +1,00 dengan nilai tengah —
kesimpulan "turun" atau "naik" bergantung cara merata-ratakan; selisih
stres +3,71 vs +5,00. · *Bisa sekarang* (samakan ke nilai tengah seperti
modul lain).

**A-14 — Pengukuran napas terlalu kasar sehingga kartunya hampir selalu
bilang "stabil"** (S-14) · Ringan · Nilai napas hanya bilangan bulat
14–19; label "normal" 84,4% hari. Ini batas alat ukur, bukan kesalahan
rumus. · *Tidak ada alternatif jujur — pertahankan dengan catatan.*

**A-15 — Label stres mingguan sering berada persis di tepi batas**
(S-15) · Sedang · 20/49 hari (40,8%) berada dalam pita selisih 2–4 poin di
sekitar batas label, padahal angka stres terbukti bisa direvisi Garmin
(A-03) — label bisa berbalik hanya karena revisi data. · *Bisa sekarang*
(pita penahan di sekitar batas).

### B. Kelengkapan data, beban latihan & label kesiapan

**A-16 — Nilai kelengkapan tertinggi tidak pernah bisa dicapai**
(T-01 + P-11) · **Berat** · Kelas "penuh" tercapai 0/62 hari; cakupan
tertinggi nyata 0,896 melawan syarat 0,90 — pola nyata pengguna (jam
dilepas ±4–5 jam tiap malam setelah kerja) membuat kelas itu praktis
mustahil, sehingga semua hari tampak "tidak pernah lengkap". *Catatan
antarmuka: kelas kelengkapan siang ini juga menjadi konteks bagi algoritma
Ambient Strain yang diteliti tim lain.* · *Bisa sekarang* (kalibrasi
ambang dari pola pakai nyata).

**A-17 — Sebelas hari pertama, nilai beban latihan adalah angka pengganti
yang menyamar sebagai pengukuran** (T-02) · **Berat** · Bila data 28 hari
belum cukup, program mengisi 1,0 ("seimbang sempurna"): 11/62 hari
(1–11 Oktober) bukan hasil ukur, dan zona "seimbang" terkatrol dari 45,1%
menjadi 54,8%. Metode hitungnya juga tidak dilabeli di tampilan. ·
*Bisa sekarang* — prototipe FIX-3.

**A-18 — Nilai beban latihan terlalu mudah melonjak pada pengguna yang
jarang berolahraga** (T-03) · **Berat** · Beban harian nilai tengahnya 0
dan 34/62 hari tanpa beban sama sekali; satu sesi setelah lama kosong
membuat rasio beban menembus zona "berat" pada 39,2% hari terukur (maks
2,694) — narasi "waspadai kelelahan" berisiko sering berbunyi tanpa sebab
yang sebanding. · *Bisa sekarang* (konteks kepadatan wajib menyertai
narasi; ambang tidak diubah diam-diam).

**A-19 — Beban aktivitas dihitung lurus dari durasi × detak rata-rata,
mengabaikan lonjakan intensitas** (T-04) · Sedang · Rumus lurus memberi
bobot sama pada menit santai dan menit berat; cara hitung beban yang
memperhitungkan lonjakan detak secara tidak lurus (dari literatur beban
latihan) sebenarnya bisa dihitung dari kolom yang sudah ada. · *Bisa
sekarang, tetapi mengganti basis beban adalah keputusan metode — lihat
daftar keputusan.*

**A-20 — Aturan penempelan label kesiapan membalik label melawan tanda
terkuatnya sendiri** (T-05) · **Berat** · Aturan "label kemarin menempel
bila salah satu sumbu dekat" membalik 2 dari 15 hari berlabel: hari yang
tandanya jelas "lelah mekanis" tampil sebagai "siap prima" hanya karena
sumbu lain bergeser 0,011 dari tengah; kategori "lelah mekanis" terhapus
seluruhnya (1 → 0) sehingga pola tertentu hampir mustahil terbit. ·
*Bisa sekarang* (syarat dua sumbu).

**A-21 — Batas detak tidak wajar (200) tertulis di pengaturan tetapi
tidak ditegakkan di jalur beban** (T-06) · Sedang (laten) · Data saat ini
bersih (detak aktivitas tertinggi 193, nol bacaan >200), jadi belum ada
dampak — tetapi satu bacaan rusak di masa depan akan masuk hitungan beban
tanpa saringan. · *Bisa sekarang.*

**A-22 — Dua definisi "hutang tidur" hidup berdampingan** (T-07) ·
**Berat — temuan tertulis saja pada ronde ini** · Malam 1 Desember
dihitung 2,5 jam oleh definisi lama (target 7,0 jam, satu malam) dan
66,85 jam oleh model baru (target 8,0 jam, saldo meluruh 14 hari), dengan
defisit semalam model baru 3,55 jam — tiga angka untuk satu frasa. Ambang
sub-label lama terpenuhi 57/62 hari sehingga cabang penjelasan alternatif
tidak pernah terbit; 2 hari tanpa data dipetakan ke hutang 0,0. Sesuai
mandat ronde ini, **tidak ada usulan perubahan kode di sini** — tim UI
sedang mengeksekusi keputusan terkait; temuan ini menunggu sebagai bahan
keputusan tersendiri sesudahnya.

**A-23 — Hari data sebagian dihitung sebagai hari istirahat penuh pada
rasio beban** (T-09) · Sedang · 11 hari berkategori sebagian masuk hitungan
beban sebagai 0 tanpa penanda, sehingga rasio beban hari-hari sesudahnya
ikut bergeser. · *Bisa sekarang* (penanda kelengkapan di blok beban).

**A-24 — Hitungan kelengkapan memperlakukan malam tanpa data tidur
sebagai "tidur 0 jam"** (T-10) · Sedang · Pada 1 Oktober cakupan dihitung
dari jam tidur 0,0 / jam bangun 24, bertabrakan dengan status malam
"kosong" yang diberikan modul yang sama. · *Bisa sekarang.*

**A-25 — Statistik beban 48 jam memakai cara hitung yang gampang
terganggu angka ekstrem, tidak seperti modul lain** (T-11) · Sedang ·
Modul lain memakai nilai tengah tahan-ekstrem; bagian ini memakai
rata-rata biasa pada data yang sangat miring, dan nilai akhirnya menyentuh
batas jepit pada 4/15 hari berlabel (26,7%). · *Bisa sekarang* (samakan ke
statistik tahan-ekstrem).

**A-26 — Label kesiapan hanya ada untuk 15 dari 62 hari, tanpa penanda
keterbatasan** (T-12) · Sedang · Titik kesiapan tersimpan hanya
17 November – 1 Desember; 47 hari tanpa label sama sekali, dan blok yang
tampil tidak menyebut keterbatasan cakupan itu. · *Bisa sekarang*
(penanda cakupan; mengisi ulang riwayat lama bergantung data turunan yang
tersimpan — terbatas).

### C. Ringkasan bulanan, jalur AI & penjagaan

**A-27 — Dua ringkasan bulanan bernama sama memakai cara hitung berbeda,
dan kesimpulannya bisa berlawanan** (P-01) · **Berat** · Pemulihan Oktober:
77,7 (rata-rata) di satu blok vs 81,0 (nilai tengah) di blok lain; tren
langkah Okt→Nov terbaca "datar" (−61) dengan rata-rata tetapi "turun
jelas" (−647) dengan nilai tengah. AI dan layar bisa bercerita berbeda
tentang bulan yang sama. · *Bisa sekarang sesudah keputusan konvensi*
(lihat daftar keputusan).

**A-28 — Ringkasan bulanan utama tidak memuat langkah sama sekali**
(P-02) · **Berat** · Blok nilai-tengah tidak punya field langkah; nilai
tengah langkah (Okt 3.569 / Nov 2.922, jauh di bawah rata-rata
5.311/5.250) tidak terbit di mana pun untuk AI. · *Bisa sekarang.*

**A-29 — Jalur tanya-jawab AI di layar chat kehilangan jembatan wajib ke
riwayat penuh** (P-03) · **Berat** · Aturan deterministiknya sendiri valid,
tetapi instruksi memanggilnya dicabut dari jalur chat dan diganti indeks
ringkas 5 ukuran; pertanyaan tentang Body Battery, napas, perbandingan
periode, atau korelasi tidak punya jalur paksa ke data penuh. ·
*Sebagian bisa sekarang (terbitkan agregat tambahan); jembatan penuh
butuh keputusan.*

**A-30 — Mesin susulan datanya tidak pernah diuji dan ambangnya tidak
bersumber** (P-04) · Sedang · Ambang pukul 10:00 / 30 menit / maks 4 kali
adalah angka proyek tanpa dasar tercatat; dari 51 kali sinkron tercatat
hanya 1 pemicuan susulan; dan modul ini satu-satunya modul hitung dengan
**nol tes** di seluruh rangkaian 96 tes. · *Bisa sekarang* (tes matriks
cabang diusulkan: P-T01).

**A-31 — Dua "rentang normal" pemulihan malam tampil bersamaan tanpa
label asal** (P-05) · Sedang · Rentang Garmin [71, 100] dan rentang
personal proyek [76,35–92,65] tampil berdampingan; pengguna (dan AI) bisa
memakai yang salah sebagai patokan. Rata-rata mingguan Garmin juga
konsisten 2,0–2,6 di bawah hitungan proyek. · *Bisa sekarang* (labeli
asal tiap rentang).

**A-32 — Pengambilan nilai cadangan bisa menimpa nilai sah 0**
(P-06) · Sedang · Pola kode "ambil ini, kalau kosong ambil cadangan"
memperlakukan angka 0 yang sah sebagai kosong — hari dengan stres atau
langkah tercatat 0 akan tertimpa nilai cadangan. Belum terbukti terjadi
pada data saat ini; cacatnya laten di kode. · *Bisa sekarang.*

**A-33 — Alat tanya riwayat lewat perintah teks memakai rata-rata,
menyimpang dari kebiasaan nilai tengah** (P-07) · Sedang · Untuk Oktober,
alat itu menjawab pemulihan 77,72 sementara snapshot resmi 81,0 — dua
jawaban resmi untuk pertanyaan yang sama. · *Bisa sekarang.*

**A-34 — Angka "hari valid" bulanan menghitung baris, bukan hari yang
datanya benar-benar ada** (P-08) · Sedang · Oktober diklaim 31 hari valid
padahal pemulihan dan tidur hanya ada 29 hari — klaim cakupan lebih besar
dari kenyataan. · *Bisa sekarang* (terbitkan jumlah valid per ukuran).

**A-35 — Penjagaan jawaban AI berhenti di instruksi teks; tidak ada
pemeriksaan hasil** (P-09) · Sedang · Penjaga hanya menerbitkan teks
aturan; fungsi pemeriksa kecukupan sampel tidak dipanggil di jalur
jawaban, dan ambang klaim tren non-medis sangat longgar (cukup 2 titik).
· *Sebagian butuh keputusan (ambang); pemeriksaan pasca-jawaban tidak ada
alternatif jujur di pipeline saat ini.*

**A-36 — Selisih zona waktu dikunci mati, benar hanya karena kebetulan
sama** (P-10) · Ringan · Program mengunci selisih +07:00 dan tidak
menurunkannya dari zona waktu akun Garmin (Asia/Bangkok); saat ini
Bangkok = Jakarta sehingga **tidak ada angka yang bergeser** — risiko
laten bila zona akun berubah. · *Bisa sekarang.*

**A-37 — Skor tidur dirata-ratakan lintas blok tanpa dasar yang
tercatat** (P-12) · Ringan · Skor tidur adalah skor komposit Garmin;
rata-ratanya muncul sebagai 54,3 di satu blok dan 46,2/51,0 di blok lain
tanpa catatan bahwa merata-ratakan skor komposit hanya bersifat
deskriptif. · *Bisa sekarang* (tambah nilai tengah + catatan).

---

## Uji sensitivitas — angka kunci yang goyah dan yang kokoh

- **Jendela kebiasaan digeser (21/28/35 hari):** patokan detak istirahat
  bergeser kecil, tetapi labelnya membalik pada 4/7 hari terakhir; nilai
  pemulihan bergerak dalam rentang sampai 2,42 antar jendela (A-10).
- **Keteraturan tidur dipotong dua:** sebaran titik tengah tidur 7 malam
  pertama 47,4 menit vs 7 malam terakhir 24,0 menit — kesimpulan perubahan
  dari sampel sekecil ini memang rapuh (A-06).
- **Hutang tidur digeser tetapannya:** 35,82 / 66,85 / 108,79 jam (paruh
  7/14/28 hari); menggeser kebutuhan tidur 8 → 7,5/8,5 jam menggeser hasil
  ke 57,05 / 76,65 jam (A-05).
- **Rasio beban dihitung dengan metode lawan:** selisih nilai tengah hanya
  0,044 (maks 0,068) pada 14 hari terakhir dan kesimpulan hari target tidak
  berubah — metode yang dipakai sekarang (akut termasuk dalam rata-rata
  kronis) **dipertahankan**; metode lawan justru meledak (maks 15,247)
  pada data 62 hari penuh.
- **Rata-rata bulanan tiga cara:** rata-rata-termasuk-nol hanya berbeda
  pada pemulihan & tidur Oktober (72,71 / 4,10 jam) dan tidak dipakai jalur
  mana pun saat ini; perbedaan yang hidup adalah rata-rata vs nilai
  tengah (A-27).
- **Yang kokoh:** mesin patokan nilai-tengah tahan-ekstrem — disuntik
  angka rusak 200, patokan dan lebar rentang bergeser 0,00, sementara
  rata-rata biasa bergeser +6,47.

## Uji bayangan — 3 perbaikan terbesar, sebelum vs sesudah

Prototipe `algo_fix_shadow.py` menghitung versi perbaikan di atas data
yang sama persis, tanpa menulis apa pun ke aplikasi. Perbaikan tanpa bukti
uji balik yang lebih baik tidak direkomendasikan — ketiganya lolos uji ini.

| Perbaikan | Sebelum | Sesudah (bayangan) |
|---|---|---|
| **FIX-1** Kalimat kartu penyimpangan memakai hitungan sebenarnya (A-01) | 18/62 hari kalimatnya salah fakta ("0 dari 6" padahal 1–5 memburuk); 41 hari benar; 3 hari peringatan tampil | **0 hari salah fakta**; 18 hari itu menjadi kalimat jujur "X dari 6 sinyal memburuk, belum dua hari berturut-turut — sedang dipantau" |
| **FIX-2** Hutang tidur tampil sebagai rentang (A-05) | Satu angka "66,85 jam" berpresisi dua desimal | Rentang "sekitar 36–109 jam menurut model"; rasio lebar rentang selama 62 hari: nilai tengah 2,18×, maks 3,06× — sebesar itulah ketidakpastian yang selama ini disembunyikan angka tunggal |
| **FIX-3** Nilai pengganti beban tidak menyamar (A-17) | 11 hari (1–11 Okt) bernilai 1,0 persis; zona "seimbang" 34 hari (54,8%) | 11 hari itu berlabel "belum cukup data"; zona "seimbang" 23 hari (37,1% dari 62 hari; 45,1% dari 51 hari yang benar-benar terukur) |

## Sudah benar — pertahankan (jangan diubah)

- **Mesin patokan kebiasaan (nilai tengah + lebar tahan-ekstrem):** terbukti
  tidak bergeser oleh angka rusak; sesuai riset intra-individu.
- **Prinsip data kosong = kosong:** tidak ada pengisian nol/karangan di
  modul statistik, wawasan, maupun agregat yang diaudit (pengecualian
  tercatat hanya A-12, A-22, A-24 — dan ketiganya justru dilaporkan sebagai
  temuan).
- **Aturan dua hari berturut-turut** sebelum peringatan penyimpangan tampil:
  menahan 11 hari aktif per-hari menjadi hanya 3 peringatan — sesuai riset
  (P23), mencegah alarm harian.
- **Label transparansi Body Battery & stres (F04):** kata-katanya persis
  batas yang didukung riset (P12/P13).
- **Penilaian kelengkapan dari kehadiran data** dan penilaian proksi yang
  dibandingkan terhadap penyimpangan pribadi pengguna (bukan angka mutlak):
  terverifikasi benar pada data nyata.
- **Ringkasan olahraga:** tidak menghitung rasio beban sendiri — memakai
  satu-satunya definisi dari modul beban, sehingga tidak ada definisi
  ganda; total durasi dan zona detak konsisten, persen zona berjumlah
  tepat 100.
- **Alat tanya riwayat (pipeline):** deterministik dan hanya-membaca secara
  konstruksi; angka rata-rata 14 hari terverifikasi cocok persis dengan
  hitung ulang (langkah 4.981, detak istirahat 49,2, pemulihan 83,7, stres
  24,1 — semua dari 14 hari).
- **Catatan kesehatan & peristiwa hidup:** tidak memiliki skor turunan apa
  pun — tidak ada "usia kesehatan" atau "skor hidup" karangan.

---

## Rekomendasi agen (format MSG-GBG)

```
ID: MSG-GBG-20261202-AUDIT-STAT-01
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Perbaiki kalimat dan status kartu penyimpangan (A-01, A-09)
BUKTI: Kalimat "0 dari 6" terbit pada 18 hari dengan 1–5 sinyal memburuk
  (termasuk 5 sinyal pada 2026-11-02 dan 2026-11-11); kartu bernilai "baik"
  pada 14 hari saat semua sinyal masih masa penyesuaian; peringatan tampil
  hanya 3 hari dari 11 hari aktif per-hari.
TINDAK LANJUT: Tingkat tengah "sedang dipantau" = DECISION_NEEDED dari
  user; kalimat dari hitungan sebenarnya + gerbang masa penyesuaian =
  BISA SEKARANG (teruji di FIX-1).
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-02
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Samakan patokan kebiasaan antar modul dan hitung ulang saat data
  direvisi (A-02, A-03)
BUKTI: 1 Des pemulihan +1,29 "optimal" (patokan tersaring, 22 hari)
  melawan +0,87 "biasa" (tanpa saringan, 28 hari); lebar napas 1,48 vs
  0,74; stres tersimpan 21 vs data terbaru 34, kesimpulan berbalik dari
  −1,21 ke +2,29.
TINDAK LANJUT: Terapkan saringan hari yang sama di kedua penghitung dan
  picu hitung ulang tabel kebiasaan setiap kali data harian berubah;
  BISA SEKARANG.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-03
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Hutang tidur tampil sebagai rentang tetapan, bukan satu angka
  presisi (A-05, A-12)
BUKTI: Saldo akhir 35,82 / 66,85 / 108,79 jam untuk tetapan 7/14/28 hari
  dari data yang sama (teruji di FIX-2); malam tanpa data 13 Okt
  meringankan saldo ±8 jam.
TINDAK LANJUT: Tampilkan rentang 7–28 hari atau label tetapan di UI;
  bekukan saldo pada malam tanpa data; BISA SEKARANG.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-04
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Keteraturan tidur — label jendela jujur dan syarat malam minimum
  untuk kesimpulan perubahan (A-06, A-07)
BUKTI: Hanya 14 malam tercatat dari jendela 28 hari, seluruhnya sejak
  18 Nov (48/62 hari tanpa jam tidur); sebaran sub-sampel 47,4 vs 24,0
  menit, rentang 64% dari angka utama 36,5 menit.
TINDAK LANJUT: Label "14 malam tercatat sejak 18 Nov" sekarang;
  kesimpulan tren hanya bila tiap kelompok ≥7 malam dan bertahan pada
  hitungan tahan-ekstrem; BISA SEKARANG. Riwayat sebelum 18 Nov TIDAK
  ADA ALTERNATIF JUJUR.
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-05
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Ambang tetap yang terpicu terus-menerus diganti pembanding
  kebiasaan pengguna sendiri (A-04, A-08, A-15)
BUKTI: Peringatan tidur "prioritas" 58/58 terbit (kekurangan selalu
  2,59–4,96 jam vs batas tetap 2 jam); penurun tingkat pemulihan terpicu
  46/62 hari dan pemulihan berakhir "perhatian" 34/45 hari; label stres
  mingguan dalam pita rapuh 2–4 poin pada 20/49 hari.
TINDAK LANJUT: Ambang relatif + pita penahan stres; BISA SEKARANG.
  Sinyal langkah dikeluarkan dari tanda memburuk sampai data lama pakai
  tersedia (A-11; normalisasi penuh BUTUH DATA BARU).
```

```
ID: MSG-GBG-20261202-AUDIT-STAT-06
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Pertahankan yang sudah valid
BUKTI: Suntikan angka rusak 200 pada jendela detak istirahat: patokan
  dan lebar bergeser 0,00 sementara rata-rata bergeser +6,47; nol
  pengisian angka pada data kosong di ketiga modul statistik; aturan
  dua hari menahan 11 hari aktif menjadi 3 peringatan; label F04 sesuai
  riset; kasus lebar-nol tidak pernah terjadi pada 62 hari.
TINDAK LANJUT: Jangan ubah mesin patokan tahan-ekstrem, prinsip data
  kosong, aturan dua hari, dan label F04. Panel mingguan disamakan ke
  nilai tengah (A-13) tanpa mengubah modul lain.
```

```
ID: MSG-GBG-AUDITSTRAIN-DI-01
DARI: data-ingestion
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Kelengkapan siang, nilai pengganti beban, dan penanda cakupan
BUKTI: Kelas "penuh" 0/62 hari, cakupan maks 0,896 vs syarat 0,90 (A-16);
  11/62 hari nilai beban adalah pengganti 1,0 tanpa penanda (A-17);
  label kesiapan tersimpan hanya 15/62 tanggal (A-26); 2 hari tanpa data
  tidur dihitung 0 jam pada aritmetika kelengkapan (A-24).
TINDAK LANJUT: (1) Kalibrasi ambang "penuh" memakai pola celah jam-dilepas
  malam yang sudah terkumpul di data seri detak (BISA SEKARANG, tanpa data
  baru). (2) Setujui penanda "nilai pengganti" + penanda cakupan di blok
  tampilan pada ronde berikutnya (teruji di FIX-3). (3) PERTAHANKAN:
  penilaian status dari kehadiran data, penilaian proksi relatif terhadap
  penyimpangan pribadi, dan penyimpanan ambang + versi aturan per baris —
  terverifikasi benar pada data nyata.
```

```
ID: MSG-GBG-AUDITSTRAIN-CO-01
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Metode rasio beban dipertahankan; perbaiki penempelan label,
  konteks narasi, dan statistik 48 jam
BUKTI: Metode sekarang (akut termasuk kronis) terbukti dari kode;
  hitung ulang metode lawan pada 14 hari terakhir berselisih nilai tengah
  hanya 0,044 dan tidak mengubah kesimpulan hari target (0,161 vs 0,125),
  sedangkan metode lawan pada 62 hari meledak ke 15,247. Penempelan label
  membalik 2/15 label dan menghapus satu-satunya "lelah mekanis" (A-20).
  Zona "berat" menempati 39,2% hari terukur pada beban nilai-tengah 0
  (A-18). Batas detak 200 tidak ditegakkan di jalur beban (A-21, laten).
TINDAK LANJUT: (1) PERTAHANKAN metode rasio beban + basis beban saat ini
  sampai keputusan basis beban (A-19) diambil; labeli metodenya di
  tampilan. (2) Prioritaskan perbaikan penempelan label (syarat dua
  sumbu) dan konteks kepadatan narasi. (3) A-22 (dua definisi hutang
  tidur) SENGAJA tidak membawa usulan kode pada ronde ini sesuai mandat —
  dibawa sebagai keputusan tersendiri setelah ronde UI terkait selesai.
```

```
ID: MSG-GBG-AUDIT-PLATFORM-01
DARI: verification-gate
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Satukan kebiasaan ringkasan bulanan & kembalikan langkah ke blok
  utama
BUKTI: A-27/A-28 — pemulihan Okt 77,7 (rata-rata) vs 81,0 (nilai tengah);
  tren langkah −61 (datar) vs −647 (turun jelas); blok utama tanpa
  langkah sama sekali.
TINDAK LANJUT: DECISION_NEEDED ke user: tetapkan nilai tengah sebagai
  satu-satunya ringkasan bulanan untuk AI; tambah langkah (nilai tengah +
  rentang); blok rata-rata diganti nama eksplisit "warisan". BISA
  SEKARANG sesudah keputusan.
```

```
ID: MSG-GBG-AUDIT-PLATFORM-02
DARI: verification-gate + diagnostics-supervisor
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Tutup celah jalur AI & beri mesin susulan tes
BUKTI: A-29 (instruksi jalur riwayat penuh dicabut dari chat; indeks
  ringkas hanya 5 ukuran) + A-30 (mesin susulan 0 tes, 1 pemicuan dari
  51 kali sinkron).
TINDAK LANJUT: (a) Terbitkan agregat bulanan Body Battery/respirasi ke
  snapshot sebagai penutup celah termurah (BISA SEKARANG); jembatan penuh
  = keputusan. (b) Adopsi 7 tes nilai usulan P-T01..P-T07 (matriks susulan,
  median bulanan lengkap, perbandingan periode, konsistensi alat perintah,
  zona detak berbobot waktu, nilai cadangan 0, penurunan tingkat
  pemulihan) ke rangkaian tes.
```

```
ID: MSG-GBG-20261202-AUDIT-RND-01
DARI: research-development
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: Batas dukungan riset untuk tetapan dan label
BUKTI: Matriks riset terverifikasi proyek (P01–P23): P05 mendukung
  prinsip hutang tidur meluruh-lambat tetapi tidak memberi nilai tetapan
  apa pun (dasar A-05); P07 menempatkan rasio beban sebagai indikator
  konteks berpita 0,8–1,3 berlabel "asosiasi literatur, bukan ambang aman
  pribadi" (dasar A-17/A-18); P04 hanya mendukung proksi keteraturan,
  bukan skor resmi (dasar A-06/A-07); P23 mendukung syarat menetap dua
  hari (sudah diterapkan, valid); P08 (beban berbasis rasa upaya) dan
  P10 (label kejadian sakit) tetap BUTUH DATA BARU.
TINDAK LANJUT: Setiap adopsi yang mengubah tetapan/label WAJIB mengutip
  baris matriks risetnya; tetapan tanpa baris pendukung (paruh waktu
  hutang, ambang 2 jam, ambang susulan) diperlakukan sebagai pilihan
  produk yang harus dilabeli sebagai pilihan, bukan sebagai temuan
  ilmiah.
```

## Adopsi — mana yang butuh keputusan user, mana yang aman langsung

**Butuh keputusan user dulu (DECISION_NEEDED):**

1. **Konvensi ringkasan bulanan kanonis** (A-27, A-28, A-33) — menetapkan
   nilai tengah sebagai satu-satunya agregat untuk AI dan mengganti nama
   blok rata-rata menjadi "warisan" mengubah angka yang dikutip AI; ini
   keputusan definisi.
2. **Basis beban latihan** (A-19) — mempertahankan rumus lurus sekarang
   atau beralih ke cara hitung literatur yang menghukum lonjakan detak;
   mengubah seluruh riwayat angka beban dan rasio.
3. **Tingkat tengah "sedang dipantau"** untuk kartu penyimpangan (A-01,
   A-09) — menambah tingkat tampilan baru adalah keputusan produk/UI
   (perbaikan kalimatnya sendiri aman langsung, lihat bawah).
4. **Cara menampilkan hutang tidur** (A-05) — rentang vs angka tunggal
   berlabel tetapan: keduanya jujur, pilihannya menyangkut kebiasaan
   membaca pengguna. (A-22 menunggu ronde UI terkait selesai, lalu dibawa
   sebagai keputusan tersendiri sesuai mandat.)
5. **Jembatan penuh jalur AI ke riwayat** (A-29) dan **ambang klaim tren
   AI** (A-35) — menyangkut permukaan chat dan seberapa berani AI boleh
   menyimpulkan.

**Aman dieksekusi agen utama langsung (tanpa keputusan baru):**

1. FIX-1 kalimat kartu penyimpangan dari hitungan sebenarnya (A-01) —
   memperbaiki kesalahan fakta kalimat; teruji di bayangan.
2. FIX-3 penanda "belum cukup data" untuk nilai pengganti beban (A-17) —
   menghilangkan penyamaran; teruji di bayangan. (FIX-2 menunggu pilihan
   tampilan pada keputusan 4 di atas.)
3. Hitung ulang tabel kebiasaan saat data harian berubah + saringan hari
   yang sama antar penghitung (A-02, A-03).
4. Bekukan saldo hutang pada malam tanpa data (A-12); tidur kosong tidak
   lagi dihitung 0 jam pada kelengkapan (A-24).
5. Penempelan label kesiapan dengan syarat dua sumbu (A-20); statistik
   beban 48 jam disamakan ke cara tahan-ekstrem (A-25); panel mingguan
   disamakan ke nilai tengah (A-13).
6. Penanda cakupan & kelengkapan: label jendela keteraturan yang jujur
   (A-07), penanda cakupan label kesiapan (A-26), penanda hari sebagian di
   blok beban (A-23), jumlah valid per ukuran di ringkasan bulanan (A-34),
   label asal dua rentang pemulihan (A-31), catatan deskriptif skor tidur
   (A-37).
7. Perbaikan laten di kode: pengambilan nilai cadangan tidak menimpa 0
   (A-32); batas detak 200 ditegakkan di jalur beban (A-21); selisih zona
   waktu diturunkan dari akun (A-36); samakan nilai bawaan kode
   kelengkapan dengan pengaturan (bagian dari A-16).
8. Gerbang masa penyesuaian untuk kartu wawasan (A-09) dan pita penahan
   label stres (A-15); kalibrasi ambang kelengkapan "penuh" dari pola
   pakai nyata (A-16).
9. Tes nilai baru P-T01..P-T07 untuk celah tes terpetakan (termasuk mesin
   susulan yang kini 0 tes, A-30) — menambah tes tidak mengubah perilaku.

## Batas jujur — yang tidak bisa diperbaiki dengan data saat ini

- **Riwayat jam tidur sebelum 18 November tidak ada** (48/62 hari kosong)
  dan tidak bisa dibuat ulang; keteraturan tidur hanya akan menguat
  seiring malam baru tercatat (A-07).
- **Lama pakai jam tidak terekam**, sehingga langkah rendah tidak bisa
  dipisahkan antara "sedikit bergerak" dan "jam dilepas" (A-11); pola
  pakai malam dari pernyataan user hanya konteks, bukan data ukur.
- **Beban berbasis rasa upaya dan pelabelan hari sakit** (dasar riset
  P08/P10) membutuhkan masukan baru dari user secara konsisten — bukan
  sesuatu yang bisa diturunkan dari data jam saat ini.
- **Pemeriksaan jawaban AI sesudah dijawab** tidak punya alternatif jujur
  di pipeline saat ini (A-35); penjagaan tetap di tingkat instruksi +
  konteks deterministik.
- **Resolusi napas** adalah batas perangkat (A-14); tidak ada rumus yang
  membuatnya lebih tajam secara jujur.
- **Label kesiapan** (prima/dll) adalah rumus buatan proyek tanpa validasi
  riset langsung; audit ini memperbaikinya konsistensinya (A-20, A-25,
  A-26) tetapi tidak bisa memberinya validitas ilmiah yang tidak ada.

---

## Lampiran Teknis

Detail lengkap — rumus persis per modul, tabel distribusi, tabel
sensitivitas, dan bukti per temuan — tersimpan di laporan bagian tim dan
skripnya; dokumen ini adalah sintesisnya:

| Berkas | Isi |
|---|---|
| `docs/research/audit_sec_stat.md` + `analysis_stat.py` | Temuan S-01..S-15 (kebiasaan, F01–F05, mesin wawasan): rumus persis, distribusi label 62 hari, sensitivitas jendela 21/28/35, sub-sampel F02, sensitivitas F03 |
| `docs/research/audit_sec_strain.md` + `analysis_strain.py` | Temuan T-01..T-13 (kelengkapan, beban, ACWR coupled vs uncoupled-21, label kesiapan, Sleep Debt lama tertulis): rumus persis, distribusi zona, uji metode lawan |
| `docs/research/audit_sec_platform.md` + `analysis_platform.py` | Temuan P-01..P-14 (agregat bulanan, Layer 3, susulan, guardrails, zona waktu) + peta kesenjangan tes 96 tes (35 nilai kuat / 9 campuran / 5 keberadaan / 1 modul tanpa tes) dan usulan tes P-T01..P-T07 |
| `docs/research/algo_fix_shadow.py` | Prototipe bayangan FIX-1/FIX-2/FIX-3 — dapat dijalankan ulang, read-only, tanpa penulisan |

Pemetaan nomor: A-01..A-15 = S-01..S-15 · A-16 = T-01+P-11 ·
A-17..A-21 = T-02..T-06 · A-22 = T-07 · A-23..A-26 = T-09..T-12 ·
A-27..A-37 = P-01..P-10, P-12 (P-13/P-14 dan T-08/T-13 adalah verifikasi
valid — masuk bagian "Sudah benar — pertahankan").

Istilah yang dipakai di lampiran bagian: *z-score* = seberapa jauh nilai
hari ini dari kebiasaan, dalam satuan lebar sebaran kebiasaan itu sendiri;
*MAD* = cara mengukur lebar sebaran yang tahan angka ekstrem; *nValid* =
jumlah hari/malam yang datanya benar-benar tercatat; *coupled/uncoupled* =
apakah minggu ini ikut dihitung dalam rata-rata 4 minggu pembandingnya
atau tidak; *TRIMP* = cara literatur menghitung beban dari detak per menit
dengan bobot naik tidak lurus; *ACWR* = rasio beban minggu ini terhadap
rata-rata 4 minggu.

— Selesai. Tidak ada kode live, data, pengaturan, DECISIONS, CHANGELOG,
atau tes yang diubah oleh audit ini; seluruh keluaran adalah dokumen dan
skrip analisis di `docs/research/`.
