# Uji Pertanyaan Chat AI — Gayuh BioLab Graph

**Tanggal:** 2 Desember 2026 (WIB)
**Pelaksana:** verification-gate (uji pertanyaan, Pipeline Pertanyaan AI)
**Objek uji:** jalur chat "Tanya AI" Space salinan gayuh-biolab-graph sebagaimana
benar-benar tersedia hari ini — bukan sebagaimana digambarkan dokumen ideal.
**Data uji:** snapshot terbit per 1 Des 2026 pukul 21:29 WIB; riwayat penuh
62 hari (1 Okt – 1 Des 2026), 31 aktivitas (terakhir 27 Nov 2026).
**Cara uji:** setiap pertanyaan dinilai di tiga lapis — (a) apakah penangkap
otomatis pertanyaan riwayat (router) menangkapnya, (b) apakah bahan yang
benar-benar dikirim ke model hari ini cukup untuk menjawab benar tanpa
mengarang, (c) apakah alat tanya riwayat (`query_history.py`) sanggup
menjawabnya bila jembatannya dipulihkan. Semua angka kebenaran dasar dihitung
dari basis data salinan dengan perintah nyata; buktinya di Lampiran.
Produksi tidak disentuh; semua akses baca-saja.

---

## Ringkasan untuk pembaca awam

Dari 10 pertanyaan wajar yang mungkin ditanyakan pemilik data ke chat-nya
sendiri:

- **3 lulus** — dua di antaranya hanya lulus karena pertanyaan itu menyebut
  tanggal lengkap di luar 14 hari terakhir, sehingga sistem memang menjalankan
  pencarian ke riwayat penuh. Satu lulus karena ringkasan bulanan kebetulan
  sudah memuat jawabannya.
- **6 sebagian** — jawabannya *bisa* benar, tetapi jalannya rapuh: model harus
  memindai sendiri tabel ringkas 62 baris dengan mata, memilih sendiri tanggal
  atau nilai tengah yang seharusnya dihitung kode, atau pertanyaan tertangkap
  tetapi dijawab dengan data yang salah lingkup.
- **1 gagal total** — pertanyaan sebab-akibat antarhari ("apakah tidur pendek
  menaikkan detak istirahat besoknya?"). Tidak ada alat apa pun, di lapis mana
  pun, yang menghitung pasangan antarhari itu. Lebih berbahaya lagi, jawaban
  yang benar dari data justru **berlawanan** dengan dugaan umum — jadi model
  yang menebak dari tampang tabel hampir pasti menjawab salah dengan percaya
  diri.

Pola besarnya sederhana: **chat hari ini kuat untuk pertanyaan "berapa nilai
pada tanggal X" dan lemah untuk semua pertanyaan yang berbunyi "bandingkan",
"kapan terakhir", "apa yang terjadi setelah", dan "apakah X memengaruhi Y".**
Padahal justru pertanyaan-pertanyaan kedua itulah yang paling alami ditanyakan
ke data kesehatan pribadi.

Satu koreksi penting atas gambaran lama (temuan A-29): jembatan ke riwayat
penuh **tidak hilang seluruhnya**. Di Space salinan ini masih ada penangkap
otomatis yang, untuk pertanyaan bertanggal lengkap di luar 14 hari, memesan
pencarian nyata ke basis data penuh dan menjawab dari hasilnya. Yang hilang
adalah jembatan untuk semua bentuk pertanyaan lain — dan perintah di dalam
prompt chat sendiri memang sudah diganti indeks ringkas (tercatat di kode
sebagai keputusan yang dibuktikan tes AG35). Jadi vonis di bawah ini menilai
kode yang benar-benar berjalan, bukan dokumennya.

---

## Tabel vonis

| No | Pertanyaan (ringkas) | Vonis | Inti alasan |
|----|----------------------|-------|-------------|
| Q1 | Kapan terakhir HRV serendah ini? | **SEBAGIAN** | Premis pertanyaan terbalik (HRV 95 itu tinggi, bukan rendah); data lengkap ada di tabel ringkas, tetapi pencarian "terakhir kali pada/di bawah nilai ini" tidak dihitung kode di lapis mana pun. |
| Q2 | Tren tidur sejak Oktober? | **LULUS** | Nilai tengah tidur per bulan sudah termuat (Okt 4,3 jam; Nov 4,7 jam) dan cocok dengan hitung ulang dari seri penuh. |
| Q3 | Apa yang terjadi setelah pertandingan raket terberat? | **SEBAGIAN** | Tabel ringkas memuat durasi raket (terlama 248 menit, 27 Okt) dan baris besoknya yang dramatis; tetapi Body Battery besoknya, langkah, dan rincian pertandingan tidak ada di bahan model. |
| Q4 | Body Battery pada 20 Okt 2026? | **LULUS** (bersyarat) | Tertangkap persis dan dicari ke riwayat penuh: maks 78, terakhir 7. Syaratnya: agen pengeksekusi pencarian benar-benar berjalan; tanpa pencarian itu bahan model buta total soal Body Battery lama. |
| Q5 | Langkah pada 20 Okt 2026? | **LULUS** (bersyarat) | Jalur sama dengan Q4; hasil pencarian: 9.286 langkah. Kolom langkah tidak ada di tabel ringkas, jadi pencarian adalah satu-satunya jalan. |
| Q6 | Tidur pendek menaikkan detak istirahat besoknya? | **GAGAL** | Tidak ada alat pasangan antarhari di lapis mana pun. Jawaban benar dari data: tidak terbukti — malah berlawanan arah (lihat penjelasan). |
| Q7 | Bandingkan stres sebelum/sesudah 15 Nov 2026 | **SEBAGIAN** | Tertangkap, tetapi yang dijalankan pencarian satu hari (15 Nov saja), bukan perbandingan. Alat perbandingan yang persis benar ada, tetapi tidak pernah dipanggil dan bahkan tidak tersedia lewat perintah teks. |
| Q8 | Kapan terakhir berlari? + total lari November? | **SEBAGIAN** | Bagian pertama lulus (27 Nov 2026). Total jarak November ada persis (32,94 km), tetapi angka itu termasuk lari lintas alam; jumlah sesi dan durasi per jenis lari tidak ada di bahan model. |
| Q9 | Napas saat tidur bulan lalu? | **SEBAGIAN** | Frasa "bulan lalu" tidak dikenali penangkap mana pun. Bahan model hanya punya nilai tengah bulanan (Nov 16,0/menit — benar tapi kasar); sebaran harian 14–19 tidak terlihat. |
| Q10 | Rekor tidur terpanjang sepanjang data? | **SEBAGIAN** | Jawaban benar sampai 1 desimal bisa disusun dari tabel ringkas (8,0 jam, 26 Nov), tetapi nilai persis 7,95 jam hanya ada di blok rekor yang ternyata **tidak ikut dikirim** ke model; kata "terpanjang" juga lolos dari pendeteksi kata ekstrem. |

Skor: **LULUS 3 · SEBAGIAN 6 · GAGAL 1.**

---

## Penjelasan per pertanyaan (bahasa awam)

### Q1 — "Kapan terakhir kali HRV saya serendah ini?" → SEBAGIAN

HRV hari terakhir (1 Des) adalah 95. Itu **bukan** nilai rendah: dari 60 malam
yang tercatat, hanya dua malam yang lebih tinggi — 96 (22 Nov) dan 97 (30 Nov).
Nilai persis 95 tidak pernah muncul sebelumnya. Jadi jawaban yang jujur harus
meluruskan dulu pertanyaannya: "HRV Anda justru sedang termasuk yang tertinggi;
yang lebih tinggi dari ini terakhir terjadi 30 November."

- (a) Penangkap otomatis: **tidak menangkap**. Tidak ada tanggal dan tidak ada
  nama bulan di pertanyaan, dan pola "terakhir kali seperti ini" memang tidak
  dikenal oleh penangkap maupun pendeteksi bukti otomatis (kata "serendah"
  lolos dari daftar kata ekstremnya).
- (b) Bahan model: kolom HRV tabel ringkas lengkap 62 hari, dan nilai hari ini
  (95) ikut terkirim — jadi jawaban benar *mungkin* tercapai, tetapi menuntut
  model membandingkan sendiri 60 angka dan berani meluruskan premis. Tidak ada
  hitungan kode yang menguncinya; salah pilih satu tanggal saja jawabannya
  menjadi karangan yang terdengar meyakinkan.
- (c) Alat riwayat: **tidak ada fungsi persisnya**. Yang tersedia hanya seri
  lengkap HRV (dari seri itu jawaban di atas dihitung untuk laporan ini) dan
  rekor terendah/tertinggi — yang menjawab pertanyaan berbeda.

### Q2 — "Bagaimana tren tidur saya sejak Oktober?" → LULUS

- (a) Penangkap mengenali nama bulan, tetapi sengaja **tidak** menjalankan
  pencarian karena agregat bulan itu sudah termuat di bahan model. Untuk
  pertanyaan tren, itu keputusan yang masuk akal.
- (b) Bahan model memuat nilai tengah tidur per bulan: Oktober 4,3 jam,
  November 4,7 jam, Desember 4,5 jam (baru 1 hari). Ditambah kolom tidur harian
  lengkap di tabel ringkas. Cukup untuk menyatakan tren yang benar: tidur
  membaik dari Oktober ke November, tetap jauh di bawah kebutuhan 8 jam.
- (c) Alat riwayat sanggup: seri tidur penuh terambil, dan nilai tengah hitung
  ulang (Okt 4,31; Nov 4,67) cocok dengan snapshot. **Catatan jebakan
  (temuan lama A-33):** bila pertanyaan ini suatu saat dijawab lewat perintah
  teks `--month`, angkanya adalah *rata-rata* (Okt 4,38; HRV 77,7) yang berbeda
  dari *nilai tengah* resmi snapshot (Okt 4,3; HRV 81,0) — dua jawaban resmi
  untuk pertanyaan yang sama.

### Q3 — "Apa yang terjadi pada tubuh saya setelah pertandingan raket terberat saya?" → SEBAGIAN

Pertandingan raket terlama adalah tenis 27 Okt 2026, 248 menit. Besoknya
(28 Okt) adalah salah satu hari terburuk di seluruh data: tidur hanya 2,0 jam
dengan skor 21 (terendah sepanjang data), detak istirahat 60 (tertinggi
sepanjang data), HRV jatuh ke 55, stres naik ke 38, dan Body Battery hanya
sempat terisi sampai 7.

- (a) Penangkap: **tidak menangkap** (tidak ada tanggal/bulan eksplisit).
- (b) Bahan model: tabel ringkas memuat durasi olahraga per hari — 248 menit
  pada 27 Okt memang yang terbesar untuk raket — dan baris 28 Okt memuat tidur,
  skor, detak istirahat, HRV, dan stres. Jadi *inti* jawaban bisa benar dari
  bahan itu. Tetapi: Body Battery besoknya (maks hanya 7 — justru angka paling
  dramatis) **tidak ada** karena tabel ringkas tidak punya kolom Body Battery;
  langkah dan rincian pertandingan (1.412 kkal, detak maks 174) juga tidak ada,
  karena daftar aktivitas sama sekali tidak dikirim ke model. Ada pula risiko
  salah pilih "terberat": sesi 10 Nov lebih pendek (242 menit) tetapi membakar
  kalori lebih besar (1.545) — definisi "terberat" tidak dikunci kode.
- (c) Alat riwayat sanggup dalam dua langkah manual (`--activities-on` untuk
  hari pertandingan, `--date` untuk besoknya — keduanya terbukti di Lampiran),
  tetapi tidak ada fungsi "aktivitas terberat per jenis": ringkasan per jenis
  hanya memberi total, bukan sesi tunggal terlama.

### Q4 — "Berapa Body Battery saya pada 20 Oktober 2026?" → LULUS (bersyarat)

- (a) Penangkap: **menangkap persis**. Tanggal lengkap 20 Okt 2026 berada di
  luar jendela 14 hari (18 Nov – 1 Des), pertanyaan tidak menyebut aktivitas,
  jadi yang dipesan adalah pencarian satu hari `--date 2026-10-20`, lalu
  jawaban akhir disusun dari hasil pencarian itu dengan aturan sebut angka dan
  tanggal asli lebih dulu.
- (b) Bahan model tanpa pencarian: **tidak cukup sama sekali** — Body Battery
  tidak ada di tabel ringkas dan tidak ada di agregat bulanan nilai-tengah.
  Pertanyaan ini memang *harus* lewat pencarian, dan jalurnya utuh.
- (c) Alat terbukti menjawab: Body Battery maks **78**, terendah **7**,
  terakhir **7** pada 20 Okt 2026.
- Syarat dan catatan: (1) jawaban akhir bergantung pada agen pengeksekusi
  benar-benar menjalankan perintah pencarian dan mengembalikan hasilnya —
  rantai ini asinkron dan tidak bisa diuji langsung dari laporan ini selain
  membaca kodenya; (2) "Body Battery saya" ambigu — maks 78 dan terakhir 7
  adalah dua jawaban yang sangat berbeda, model wajib menyebut yang mana.

### Q5 — "Berapa langkah saya pada 20 Oktober 2026?" → LULUS (bersyarat)

Sama persis dengan Q4 di ketiga lapis. Hasil pencarian: **9.286 langkah**
pada 20 Okt 2026. Kolom langkah tidak ada di tabel ringkas, jadi tanpa
pencarian pertanyaan ini tidak terjawab — dan pencarian memang terpicu.

### Q6 — "Apakah tidur pendek membuat detak istirahat saya naik besoknya?" → GAGAL

Ini pertanyaan paling penting dalam daftar ini, dan satu-satunya yang gagal
di **ketiga** lapis.

Hitungan pasangan antarhari yang benar (59 pasang malam → besoknya, dihitung
untuk laporan ini dari basis data): korelasinya lemah dan **berlawanan arah**
dengan dugaan (r = +0,13). Setelah malam tidur di bawah 5 jam (41 malam),
detak istirahat besoknya bernilai tengah 51; setelah malam tidur 5 jam atau
lebih (18 malam), justru 53. Data pemilik sendiri **tidak mendukung** kalimat
"tidur pendek menaikkan detak istirahat besoknya".

- (a) Penangkap: tidak ada pemicu untuk pertanyaan pola/sebab-akibat — tidak
  menangkap, dan memang tidak ada jenis pencarian untuk ini.
- (b) Bahan model: kedua kolom bahan (tidur dan detak istirahat) memang ada di
  tabel ringkas, tetapi memasangkan 59 pasang antarhari dan menghitung nilai
  tengahnya bukan pekerjaan yang bisa dipercayakan ke mata model. Lebih buruk:
  instruksi sistem mode bawaan hari ini secara eksplisit **melepas** aturan
  kecukupan sampel untuk pertanyaan non-medis, sehingga tidak ada rem yang
  memaksa model berkata "belum bisa disimpulkan". Model yang membaca tabel
  sekilas hampir pasti menjawab mengikuti dugaan umum ("ya, naik") — yaitu
  jawaban yang salah untuk data ini.
- (c) Alat riwayat: **tidak ada fungsi pasangan tertunda atau korelasi sama
  sekali**. Alat yang ada membelah data berdasarkan tanggal, bukan berdasarkan
  kondisi malam sebelumnya. Jembatan dipulihkan sepenuhnya pun, pertanyaan ini
  tetap tidak terjawab tanpa kode baru. **Ini celah alat paling kritis dalam
  uji ini.**

### Q7 — "Bandingkan stres saya sebelum dan sesudah 15 November 2026." → SEBAGIAN

Jawaban yang benar (dihitung alat perbandingan periode): stres sebelum 15 Nov
bernilai tengah **28** (45 hari), sesudahnya **24** (17 hari) — stres cenderung
turun setelah tanggal itu.

- (a) Penangkap: **menangkap tetapi salah alat**. Karena 15 Nov berada di luar
  jendela 14 hari, yang dipesan adalah pencarian satu hari `--date 2026-11-15`.
  Padahal yang diminta adalah perbandingan dua periode.
- (b) Bahan model: jalur jawaban dari hasil pencarian hanya menerima berkas
  satu hari itu (stres 15 Nov = 15) — nilai tengah sebelum/sesudah mustahil
  disusun dari bukti tersebut. Tabel ringkas memang memuat kolom stres 62 hari,
  tetapi jalur perbandingan tidak melewatinya, dan nilai tengah belah-duanya
  tidak dihitung kode.
- (c) Alat riwayat: fungsi `banding_periode` adalah alat yang **persis** dibuat
  untuk pertanyaan ini dan terbukti menjawab benar (Lampiran). Tetapi router
  tidak pernah memanggilnya, dan perintah teks `query_history.py` bahkan tidak
  menyediakannya — ia hanya bisa dipanggil sebagai fungsi Python. Alat benar,
  kunci kontaknya hilang.

### Q8 — "Kapan terakhir saya berlari?" + "Berapa total lari saya bulan November?" → SEBAGIAN

- Bagian pertama **lulus**: lari terakhir 27 Nov 2026 (Lari Jalan, 5,06 km,
  46 menit) — terlihat jelas dari tabel ringkas maupun ringkasan olahraga
  7 hari.
- (a) Penangkap: tidak memicu pencarian untuk keduanya; untuk bagian kedua itu
  karena agregat November dianggap sudah termuat.
- (b) Bahan model: total jarak lari November ada persis di agregat bulanan:
  **32,94 km**. Tetapi angka itu gabungan Lari Jalan (24,64 km, 5 sesi) dan
  Lari Lintas Alam (8,31 km, 1 sesi) — bila pemilik mengira "lari" hanya lari
  jalan, jawaban 32,94 km menyesatkan tanpa penjelasan. Jumlah sesi dan durasi
  per jenis tidak ada di agregat; tabel ringkas memungkinkan hitung manual
  (5 + 1 sesi) tetapi tanpa jarak per sesi.
- (c) Alat riwayat: fungsi `distribusi_aktivitas` menjawab lengkap per jenis
  (jumlah, menit, km — terbukti di Lampiran), tetapi lagi-lagi hanya fungsi
  Python; perintah teks `--month` tidak memuat jarak lari sama sekali.

### Q9 — "Bagaimana napas saya saat tidur bulan lalu?" → SEBAGIAN

"Bulan lalu" dari awal Desember adalah November 2026. Jawaban benar: napas
tidur stabil — nilai tengah 16,0 kali per menit, sama dengan Oktober, dengan
sebaran harian 14–19.

- (a) Penangkap: **tidak menangkap**. Frasa relatif "bulan lalu" tidak
  dikenali — penangkap hanya paham nama bulan dan tanggal lengkap. (Dan bila
  user menulis "November" pun pencarian tidak dijalankan, karena bulan itu
  dianggap sudah termuat.)
- (b) Bahan model: agregat bulanan memang memuat nilai tengah napas tidur
  (Nov 16,0; Okt 16,0), jadi kalimat "stabil di 16 per menit" bisa dijawab
  benar. Tetapi tabel ringkas **tidak punya kolom napas**, sehingga sebaran
  harian, malam tertinggi/terendah, dan arah gerak di dalam bulan tidak
  terlihat sama sekali oleh model.
- (c) Alat riwayat sanggup penuh lewat fungsi seri `tren_metrik`
  (60 dari 62 hari punya data napas; Nov: nilai tengah 16, rentang 14–19).
  Namun perintah teks `--month` tidak memuat napas sama sekali — jadi
  kesanggupan ini pun hanya ada di tingkat fungsi, bukan di jalur yang bisa
  dipicu chat.

### Q10 — "Apa rekor tidur terpanjang saya sepanjang data?" → SEBAGIAN

Rekor sebenarnya: **7,95 jam pada 26 Nov 2026**.

- (a) Penangkap: dokumen menjanjikan pertanyaan rekor memicu pencarian riwayat,
  tetapi kode penangkap hari ini **tidak punya pemicu rekor** — hanya tanggal
  eksplisit dan nama bulan. Komentar kodenya menyatakan rekor dianggap "sudah
  dimuat". Kenyataannya blok rekor (`allTimeRecords`) **tidak termasuk** dalam
  bahan yang dikirim ke model.
- (b) Bahan model: jawaban benar sampai 1 desimal tetap bisa disusun — tabel
  ringkas menunjukkan tidur 8,0 jam pada 26 Nov sebagai yang terpanjang, dan
  agregat bulanan memuat tanggal ekstrem yang sama. Tetapi nilai persis
  7,95 jam tidak tersedia bagi model, dan kata "terpanjang" lolos dari
  pendeteksi bukti otomatis (daftar katanya hanya mengenali
  terendah/tertinggi/terbaik/terburuk dan sejenisnya), jadi tidak ada kartu
  bukti yang mengunci tanggalnya.
- (c) Alat riwayat **persis benar**: `--best sleep` dan `--records` menjawab
  7,95 jam, 26 Nov 2026 (Lampiran). Jalurnya ada; pemicunya yang tidak ada.

---

## Pola kegagalan yang berulang

1. **Penangkap hanya paham kalender, bukan maksud.** Ia mengenali tanggal
   lengkap dan nama bulan — itu saja. Semua bentuk pertanyaan analitis yang
   alami ("kapan terakhir kali…", "bandingkan sebelum/sesudah…", "apakah …
   memengaruhi … besoknya", "bulan lalu", "rekor …") lolos tanpa pencarian,
   atau — kasus Q7 — tertangkap tetapi diterjemahkan ke pencarian yang salah.
2. **Bulan yang sudah termuat mematikan pencarian.** Untuk agregat nilai
   tengah itu aman. Tetapi ia sekaligus menutup akses ke seri harian penuh
   untuk ukuran yang tidak ada di tabel ringkas (napas per hari, Body Battery,
   langkah) — Q9 adalah contohnya.
3. **Isi tabel ringkas menentukan nasib pertanyaan.** Tabel itu hanya memuat
   5 ukuran (HRV, detak istirahat, tidur, skor tidur, stres) ditambah olahraga
   dan kejadian. Ukuran di luar itu buta total tanpa pencarian bertanggal
   eksplisit — Q4 dan Q5 lulus hanya karena tanggalnya lengkap.
4. **"Data ada" disamakan dengan "jawaban terhitung".** Tabel ringkas memberi
   bahan mentah, lalu operasi analitisnya — memindai nilai terbesar, mencari
   terakhir kali, membelah nilai tengah, memasangkan antarhari — diserahkan ke
   mata model. Di Q1, Q3, Q6, dan Q7, tepat di titik itulah jawaban menjadi
   rapuh. Lebih tajam di Q6: rem kecukupan sampel untuk pertanyaan non-medis
   justru dilepas oleh instruksi sistem bawaan, jadi tidak ada yang menahan
   kesimpulan karangan.
5. **Alat yang benar ada, tetapi tidak terjangkau.** Fungsi perbandingan
   periode dan distribusi aktivitas adalah jawaban persis untuk Q7 dan Q8,
   dan seri napas untuk Q9 — semuanya hanya fungsi Python. Penangkap chat
   hanya bisa memesan tiga bentuk perintah teks (satu hari, aktivitas satu
   hari, agregat bulan), dan perintah teksnya sendiri tidak menyediakan
   fungsi-fungsi itu.
6. **Dua konvensi angka menunggu sebagai jebakan (A-33).** Agregat perintah
   teks memakai rata-rata; snapshot resmi memakai nilai tengah. Selama
   jembatan hanya dipakai untuk pencarian satu hari, tabrakan ini tidak
   terlihat. Begitu jembatan diperluas ke pertanyaan bulan/tren, chat akan
   punya dua jawaban resmi yang berbeda untuk pertanyaan yang sama.

## Celah alat paling kritis

**Tidak adanya operasi antarhari (pasangan tertunda) dan pencarian berbasis
kondisi.** Seluruh perangkat hari ini hanya bisa: mengambil satu hari,
mengambil aktivitas satu hari, meringkas satu bulan, membelah periode
berdasarkan tanggal, dan mengambil seri satu ukuran. Tidak ada satu pun yang
bisa:

- memasangkan nilai malam ini dengan nilai besoknya (kebutuhan Q6);
- mencari "terakhir kali nilai memenuhi syarat X" (kebutuhan Q1);
- memilih sesi tunggal ekstrem per jenis lalu membaca hari sesudahnya dalam
  satu alur (kebutuhan Q3).

Dari ketiganya, pasangan tertunda adalah yang paling kritis, karena Q6 adalah
satu-satunya pertanyaan yang gagal di semua lapis **dan** jawaban benarnya
berlawanan dengan dugaan umum — kombinasi yang paling mudah menghasilkan
jawaban salah yang terdengar meyakinkan tentang tubuh pemilik data sendiri.

---

## Rekomendasi agen (format MSG-GBG)

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI201 | REF: -
DARI: verification-gate
KE: ai-chat-guardrails
JENIS: PROBLEM_REPORT
TOPIK: ai:router-salah-param-perbandingan
PRIORITAS: tinggi
ISI: Pertanyaan "bandingkan sebelum/sesudah <tanggal>" diterjemahkan router menjadi pencarian satu hari (--date), sehingga jawaban perbandingan mustahil disusun dari buktinya. Uji Q7: yang benar median stres 28 (n=45) vs 24 (n=17) dari banding_periode; yang diterima model hanya baris 2026-11-15 (stres 15).
BUKTI: audit_ai_02_uji_pertanyaan.md Q7; detectHistoryParams di server Space salinan (hanya --date/--activities-on/--month); keluaran banding_periode di Lampiran C.
TINDAK LANJUT: Usulkan pola router baru untuk perbandingan periode dan paparan banding_periode lewat perintah teks; perubahan pemicu Lapis 3 menyentuh A6 sehingga wajib naik DECISION_NEEDED, bukan diubah langsung.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI202 | REF: -
DARI: verification-gate
KE: ai-chat-guardrails
JENIS: PROBLEM_REPORT
TOPIK: ai:pemicu-dokumen-tidak-ada-di-kode
PRIORITAS: normal
ISI: Pemicu Lapis 3 versi dokumen (klaim tahun ini dan rekor sepanjang data) tidak ada di kode router; blok allTimeRecords juga tidak ikut dikirim ke model, dan kata "terpanjang/terpendek" lolos dari daftar kata ekstrem pendeteksi bukti. Q10 hanya selamat karena tabel ringkas kebetulan bisa dipindai manual sampai 1 desimal (8,0 vs nilai persis 7,95 jam). Frasa relatif "bulan lalu" (Q9) juga tidak dikenali penangkap mana pun.
BUKTI: audit_ai_02_uji_pertanyaan.md Q9 dan Q10; daftar key konteks buildAiChatContext (tanpa allTimeRecords); regex kata ekstrem extractQueryEvidence.
TINDAK LANJUT: Selaraskan dokumen dan kode: tambahkan blok rekor ke konteks atau pulihkan pemicu rekor, dan kenali frasa relatif serta kata terpanjang/terpendek. Bagian pemicu adalah wilayah A6: naikkan sebagai DECISION_NEEDED lewat orchestrator.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI203 | REF: -
DARI: verification-gate
KE: computation
JENIS: RECOMMENDATION
TOPIK: ai:alat-lag-dan-pencarian-kondisi
PRIORITAS: tinggi
ISI: Tambahkan dua operasi deterministik read-only di query_history: (1) pasangan tertunda dua metrik (nilai hari t vs t+1, lengkap dengan n, nilai tengah per kelompok kondisi, dan korelasi) untuk pertanyaan pola antarhari; (2) pencarian "terakhir kali nilai <= / >= / = X sebelum tanggal acuan" untuk pertanyaan "kapan terakhir kali seperti ini". Tanpa keduanya, Q6 dan Q1 tidak terjawab oleh lapis mana pun.
BUKTI: audit_ai_02_uji_pertanyaan.md Q1 dan Q6; hitungan pasangan tertunda n=59, r=+0,13 di Lampiran D (dihitung manual di luar alat resmi karena alatnya tidak ada).
TINDAK LANJUT: Rancang tanda tangan fungsi dan ambang kecukupan sampelnya (selaras aiGuardrails: perbandingan n>=7 per kelompok, korelasi n>=14), lalu ajukan sebagai usulan ke verification-gate untuk dijadikan cek permanen.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI204 | REF: -
DARI: verification-gate
KE: ai-chat-guardrails
JENIS: PROBLEM_REPORT
TOPIK: ai:kolom-tabel-ringkas-buta-tiga-metrik
PRIORITAS: normal
ISI: Tabel ringkas 62 hari yang menjadi tulang punggung chat tidak memuat langkah, Body Battery, dan napas tidur. Akibatnya Q4/Q5 hanya selamat oleh pencarian bertanggal eksplisit, dan Q9 hanya bisa dijawab kasar dari nilai tengah bulanan. Perluasan kolom adalah perubahan kontrak skema (A2) dan ukuran konteks, jadi bukan perbaikan diam-diam.
BUKTI: audit_ai_02_uji_pertanyaan.md Q4, Q5, Q9; header tabel ringkas TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT di snapshot terbit.
TINDAK LANJUT: Nilai biaya konteks per kolom tambahan (estimasi baris saat ini sekitar 39 karakter; tiga kolom menambah kira-kira sepertiga ukuran) dan naikkan sebagai DECISION_NEEDED bersama AI201/AI202 agar diputuskan satu paket.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI205 | REF: -
DARI: verification-gate
KE: diagnostics-supervisor
JENIS: LEARNING_SHARE
TOPIK: ai:pola-kegagalan-uji-pertanyaan
PRIORITAS: normal
ISI: Pola terbukti dari uji 10 pertanyaan: kegagalan chat bukan terutama soal model, melainkan soal operasi yang tidak dihitung kode — dari 10 pertanyaan, 6 sebagian dan 1 gagal, dan semuanya berakar pada operasi analitis (pindai, belah, pasangkan, cari bersyarat) yang diserahkan ke model. Pembelajaran untuk pengawasan antar-run: setiap keluarga pertanyaan baru yang diizinkan dijawab chat wajib punya operasi deterministik pasangannya, atau dinyatakan tidak terjawab dengan jujur.
BUKTI: audit_ai_02_uji_pertanyaan.md, tabel vonis (LULUS 3, SEBAGIAN 6, GAGAL 1) dan bagian Pola kegagalan.
TINDAK LANJUT: Catat sebagai pola pengawasan outer loop; jadikan bahan penilaian bila ada usulan memperluas janji kemampuan chat.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

---

## Lampiran — bukti teknis

### A. Jalur chat sebagaimana berjalan hari ini (dari kode Space salinan)

Sumber: `server/src/actions.ts` Space gayuh-biolab-graph (baca-saja).

1. **Router** `detectHistoryParams(question, rangeStart, rangeEnd, monthlyMonths)`:
   - Tanggal eksplisit (ISO atau "5 oktober 2026") di luar
     `rangeStart..rangeEnd` (snapshot: 2026-11-18 s/d 2026-12-01) →
     `--activities-on <tgl>` bila pertanyaan memuat
     aktivitas/olahraga/lari/tenis, selain itu `--date <tgl>`.
   - Nama bulan yang `YYYY-MM`-nya **tidak** ada di `layers.monthlyAggregates`
     (term termuat: 2026-10, 2026-11, 2026-12) → `--month <YYYY-MM>`.
   - Selain itu `null`. Tidak ada cabang untuk "tahun ini", rekor,
     perbandingan, korelasi, atau frasa relatif.
   - Bila non-null: `askAi` memanggil `spawnHistoryQuery` (tugas agen yang
     menjalankan `python3 ~/workspace/garmin_base_graph/query_history.py
     <params>` lalu `saveHistoryResult`); klien menunggu (polling 3 detik,
     batas 240 detik), lalu `answerFromHistory` menyusun jawaban **hanya**
     dari `question` + JSON hasil query.
2. **Konteks model** `buildAiChatContext` (key objek): `matchedEvidence`
   (bila ada), `asOf`, `generatedForDate`, `hariIni` (hari terakhir penuh,
   termasuk langkah, Body Battery maks/min/terakhir, respirasi),
   `ringkasan7Hari`, `strainRecovery`, `sportsSummary7d`,
   `monthlyAggregates` (versi nilai-tengah tingkat atas snapshot),
   `healthRecords`, `lifeEvents` (14 hari), `dailyHistoryCompact` (utuh),
   `aiGuardrails` (hanya mode non-Unhinged). **Tidak ada** `allTimeRecords`,
   tidak ada daftar aktivitas, tidak ada seri Body Battery/langkah/respirasi
   historis.
3. **Detektor bukti** `extractQueryEvidence`: metrik yang dikenal hanya
   hrv/rhr/tidur/skorTidur/stres (kolom tabel ringkas). Tanggal target hanya
   dari: tanggal eksplisit, angka target persis di teks pertanyaan, atau kata
   ekstrem dengan regex `terendah|terburuk|paling rendah|anjlok|minim` dan
   `tertinggi|terbaik|paling tinggi|maksim`. "serendah" dan "terpanjang"
   tidak cocok dengan regex tersebut (terverifikasi dengan membaca pola dan
   menelusuri teks Q1/Q10).
4. **Instruksi sistem** (`buildAiSystemInstruction`, komentar kode):
   "Tidak ada instruksi pemanggilan skrip historis apa pun di pembangun
   prompt/konteks chat — indeks harian padat menggantikannya (AG35)"; mode
   Default memuat kalimat pagar minimalis yang melepas aturan kecukupan
   sampel untuk pertanyaan performa/harian.
5. Simulasi router untuk 10 pertanyaan (menerapkan logika butir 1 persis):

   | Q | historyParams | Q | historyParams |
   |---|---------------|---|---------------|
   | Q1 | null | Q6 | null |
   | Q2 | null (bulan termuat) | Q7 | `--date 2026-11-15` |
   | Q3 | null | Q8a/Q8b | null (bulan termuat) |
   | Q4 | `--date 2026-10-20` | Q9 | null ("bulan lalu" tak dikenal) |
   | Q5 | `--date 2026-10-20` | Q10 | null |

### B. Isi konteks terbit (snapshot.json salinan)

- `days`: 14 baris, 2026-11-18 s/d 2026-12-01. `activities`: 10 entri
  terakhir (tidak dikirim ke model; lihat A.2).
- `dailyHistoryCompact`: string 2.400 karakter, 62 baris data, header
  `TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT`.
  Baris kunci: `2026-10-27|89|49|5.9|47|23|Raket & Padel 248m|-` dan
  `2026-10-28|55|60|2.0|21|38|-|-`; baris terakhir
  `2026-12-01|95|47|4.5|56|34|-|-`.
- `monthlyAggregates` (tingkat atas, nilai tengah): Okt tidur median 4,3,
  respirasi tidur median 16,0, jarak lari total 31,6 km; Nov tidur median 4,7,
  respirasi 16,0, jarak lari 32,94 km; Des (1 hari) tidur 4,5, respirasi 15,0.
  Tanggal ekstrem tidur: `sleepMaxDate` Okt 2026-10-16, Nov 2026-11-26.
- `layers.allTimeRecords` ada di snapshot (Tidur terpanjang 7,95 jam,
  2026-11-26) tetapi tidak termasuk key konteks chat (A.2).
- `layers.monthlyAggregates` adalah versi rata-rata terpisah
  (Okt avgHrvMs 77,7; avgSleepHours 4,38) — sumber jebakan A-33 bersama
  keluaran `--month` di Lampiran C.

### C. Keluaran perintah nyata — query_history.py (salinan, read-only)

```text
$ python3 query_history.py --date 2026-10-20        # Q4/Q5
"steps": 9286, "bb_max": 78, "bb_min": 7, "bb_latest": 7,
"resting_hr": 56, "stress_avg": 30, "hrv_last_night": 75.0,
"sleep_hours": 6.23, "respirasi_tidur": 16.0

$ python3 query_history.py --date 2026-11-15        # Q7: yang benar-benar dipesan router
"steps": 13154, "resting_hr": 54, "stress_avg": 15, "bb_max": 78, ...
(satu hari saja — bukan perbandingan)

$ python3 query_history.py --activities-on 2026-10-27   # Q3 langkah 1
"Tennis", type tennis_v2, start 2026-10-27 18:49:39,
duration_seconds 14868.9 (= 247,8 menit), calories 1412, avg_hr 115, max_hr 174

$ python3 query_history.py --date 2026-10-28        # Q3 langkah 2 (besoknya)
"steps": 5006, "resting_hr": 60, "stress_avg": 38, "bb_max": 7,
sleep_seconds 7080 (= 1,97 jam), sleep_score 21

$ python3 query_history.py --best sleep             # Q10
{"label": "Tidur terpanjang", "date": "2026-11-26", "value": 7.95, "unit": "jam"}

$ python3 query_history.py --month 2026-11          # perbandingan A-33
{"avgHrvMs": 79.1, "avgSleepHours": 4.59, "avgSteps": 5250, "avgStress": 26.4,
 "avgBodyBatteryMax": 68.9}   # tanpa respirasi, tanpa jarak lari; rata-rata, bukan median
$ python3 query_history.py --month 2026-10
{"avgHrvMs": 77.7, "avgSleepHours": 4.38, ...}      # snapshot resmi: median HRV 81,0; tidur 4,3
```

Fungsi Python (`query_history.py`, diimpor langsung):

```text
banding_periode("stress", "2026-11-15")
-> {"sebelum": {"n": 45, "median": 28.0}, "sesudah": {"n": 17, "median": 24.0}}
   (semantik: sesudah = tanggal >= acuan, hari acuan ikut kelompok sesudah)

distribusi_aktivitas("2026-11-01", "2026-11-30")
-> tennis_v2: 6 sesi, 1101 menit, 4,75 km
   running:   5 sesi,  225 menit, 24,64 km
   trail_running: 1 sesi, 133 menit, 8,31 km
   lap_swimming:  1 sesi,  64 menit, 1,10 km

tren_metrik("hrv", "2026-10-01", "2026-12-01")  -> 60 titik; terakhir 2026-12-01 = 95
   == 95 sebelum 2026-12-01: (tidak ada)
   >= 95 sebelum 2026-12-01: 2026-11-22 = 96; 2026-11-30 = 97
   <= 95 terakhir sebelum 2026-12-01: 2026-11-29 = 92
   maks 97 (2026-11-30); min 44 (2026-11-25)

tren_metrik("sleep_hours", ...) per bulan (hitung ulang):
   Okt n=29 median 4,31 mean 4,38; Nov n=30 median 4,67 mean 4,59; Des n=1: 4,45

tren_metrik("respirasi_tidur", ...) -> 60 dari 62 hari non-null
   Okt n=29 median 16,0 rentang 14–18; Nov n=30 median 16,0 rentang 14–19
```

Catatan jangkauan alat: `banding_periode`, `distribusi_aktivitas`, dan
`tren_metrik` **tidak** terpapar di CLI `query_history.py` (pilihan CLI hanya
`--date/--month/--records/--worst/--best/--activities-on/--range --metric`,
dan `--range` hanya mengembalikan n/rata-rata/min/maks satu metrik).

### D. Hitungan kebenaran dasar via sqlite3 mode=ro (history.db salinan)

```text
Aktivitas raket (tennis_v2) terlama by duration_seconds:
  2026-10-27 18:49:39  247,8 menit  1412 kkal  avg_hr 115  max_hr 174
  2026-11-10 19:09:57  242,0 menit  1545 kkal  avg_hr 124  max_hr 180
  2026-11-24 19:34:01  208,0 menit  1260 kkal
Aktivitas terlama semua jenis: cycling 2026-10-25, 318,9 menit.
Total aktivitas non-tombstone: 31; terakhir 2026-11-27 16:58:24.

Lari terakhir: 2026-11-27 running 5,06 km 45,5 menit;
  sebelumnya 2026-11-22 running 5,07 km; 2026-11-15 trail_running 8,31 km.
Lari November: running+trail = 6 sesi, 32,94 km, 358 menit;
  running saja = 5 sesi, 24,64 km. (32,94 cocok dengan monthlyAggregates.)

Q6 pasangan tertunda tidur(t) -> resting_hr(t+1), n=59 pasang:
  korelasi Pearson r = +0,132
  tidur < 5 jam  (n=41): RHR besok median 51, mean 51,4
  tidur >= 5 jam (n=18): RHR besok median 53, mean 53,1
  tidur < 4 jam  (n=17): RHR besok median 51
  pembanding hari-sama tidur vs RHR: r = -0,257 (n=60)
```

### E. Batas uji

- Rantai pencarian Lapis 3 bersifat asinkron lewat tugas agen
  (`spawnHistoryQuery` → agen menjalankan CLI → `saveHistoryResult`).
  Laporan ini memverifikasi kode jalurnya, pemicunya, dan keluaran CLI-nya
  secara langsung; eksekusi agen pengeksekusi di runtime Space tidak
  dijalankan dari sesi uji ini, sehingga Q4/Q5 berstatus LULUS bersyarat.
- Simulasi router di Lampiran A.5 menerapkan logika `detectHistoryParams`
  persis pada teks pertanyaan dan nilai `rangeStart/rangeEnd/monthlyMonths`
  dari snapshot terbit; bukan menjalankan server Space.
- Vonis lapis (b) menilai kecukupan bahan dan apakah operasi analitisnya
  dihitung kode; ia bukan uji empiris atas jawaban model tertentu, karena
  jawaban model bersifat stokastik dan di luar wewenang baca-saja uji ini.
