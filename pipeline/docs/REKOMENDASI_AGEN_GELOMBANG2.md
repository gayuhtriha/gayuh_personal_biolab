# Ronde Rekomendasi Agen — Gelombang 2 Gayuh BioLab Graph

- **Tanggal:** Rabu, 2 Desember 2026, 01:33–01:47 WIB.
- **Mandat (human-gate, pemberi mandat ronde ini):** user, 2 Des
  2026 01:32 WIB — semua agen boleh ikut memberi rekomendasi
  sesuai fungsinya; khusus sekali ini Frontend QA berkoordinasi
  dengan agen lain; hasilnya bahasa data yang SIAP TAMPIL di
  At a Glance, bukan data mentah; UI boleh diubah, direduksi,
  dipercantik demi sistem aplikasi yang lebih baik.
- **Metode:** setiap agen fungsional menulis rekomendasi menurut
  mandatnya di `agents/*.md`, berdasarkan angka NYATA snapshot
  salinan per 2026-12-01 (bukan pendapat umum). Format amplop
  MSG-GBG (docs/SISTEM_MULTIAGEN.md bagian 4.1), JENIS semua
  RECOMMENDATION. Human-gate tidak menulis rekomendasi — ia
  pemberi mandat dan penerima DECISION_NEEDED.
- **Hasil:** 8 agen, 24 pesan (001–003, 010–012, 020–022,
  030–032, 040–042, 050–052, 060–062, 070–072). Konflik yang
  teridentifikasi: 8 (gabungan temuan ketiga kelompok agen),
  diselesaikan Orchestrator di Bagian 3 dokumen ini. Pemetaan
  ke pembangunan (D63-G..D66-G) di Bagian 4.

---

## Bagian 1 — Pesan rekomendasi (verbatim ronde)

### Orchestrator (prioritas & urutan)

```text
PESAN AGEN | ID: MSG-GBG-20261202-001 | REF: -
DARI: orchestrator
KE: computation
JENIS: RECOMMENDATION
TOPIK: prioritas-pertama-wawasan-hutang-tidur
PRIORITAS: tinggi
ISI: Urutan eksekusi Gelombang 2 nomor 1 adalah wawasan hutang tidur kronis, ditempatkan di posisi teratas blok wawasan At a Glance sebelum wawasan positif apa pun. Computation diminta merakit item ini pertama; wawasan langkah dan HRV yang arahnya baik tidak mendahuluinya.
BUKTI: F03 saldo hutang tidur 66,85 jam dengan defisit semalam 3,55 jam terhadap kebutuhan 8 jam; tidur 1 Des hanya 4,45 jam dengan skor 56; rata-rata tidur 14 hari 4,7 jam dan 13 dari 14 malam di bawah 6 jam.
TINDAK LANJUT: computation mengonfirmasi item hutang tidur sebagai item pertama yang siap diserahkan ke verification-gate.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-002 | REF: -
DARI: orchestrator
KE: computation
JENIS: RECOMMENDATION
TOPIK: urutan-kedua-paradoks-pemulihan-vs-baterai
PRIORITAS: tinggi
ISI: Urutan nomor 2 adalah wawasan paradoks pemulihan: sinyal malam tampak optimal tetapi Body Battery amblas di siang hari. Label PRIMED dan OPTIMAL_READINESS direkomendasikan tidak tampil sendiri; keduanya hanya tampil di dalam item yang sama atau item pendamping langsung yang memuat konteks tidur dan baterai.
BUKTI: HRV semalam 95 ms status BALANCED dengan label Pemulihan optimal terhadap rentang personal 76-93, RHR 47, kuadran PRIMED, sub-diagnosis OPTIMAL_READINESS; sebaliknya Body Battery saat bangun 91 turun ke terakhir 5, terkuras 89 berbanding terisi 53, stres 1 Des rata-rata 34 dengan maks 99.
TINDAK LANJUT: computation merakit paradoks ini sebagai satu item gabungan, bukan dua item terpisah yang bertolak belakang.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-003 | REF: -
DARI: orchestrator
KE: computation
JENIS: RECOMMENDATION
TOPIK: urutan-ketiga-stres-mingguan-dan-kurasan-senin
PRIORITAS: normal
ISI: Urutan nomor 3 adalah tren stres mingguan dan kurasan non-fisik Senin pagi, dieksekusi setelah dua item di atas lolos gate. Item ini direkomendasikan tidak mendahului hutang tidur karena masih butuh validasi agregat per hari kerja, dan penjadwalannya mengikuti jendela larangan deploy D12 yang dijaga orchestrator.
BUKTI: F05 stres rata-rata 7 hari 26,0 berbanding 22,29 dengan selisih +3,71; stres 1 Des rata-rata 34; ambientStrain mencatat kurasan non-fisik terberat pada Senin pagi sebesar BB -24,5.
TINDAK LANJUT: computation menyiapkan agregat hari kerja untuk item ini sebagai antrean ketiga dan melaporkan kesiapannya ke orchestrator.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Data-ingestion (kelengkapan & kualitas data)

```text
PESAN AGEN | ID: MSG-GBG-20261202-010 | REF: -
DARI: data-ingestion
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: cakupan-jam-tidur-f02-hanya-14-dari-62
PRIORITAS: tinggi
ISI: Setiap wawasan keteraturan tidur F02 direkomendasikan wajib menampilkan nValid dan jendela datanya secara eksplisit, dan tidak boleh dibaca sebagai keteraturan selama 62 hari. Direkomendasikan pula audit ingestion atas penyebab jam mulai dan bangun tidur tidak tercatat sebelum 18 Nov.
BUKTI: F02 nValid hanya 14 dari 62 malam, jam tidur hanya tercatat 18 Nov sampai 1 Des; SD mulai 56,1 menit, SD bangun 42,7 menit, SD titik tengah 36,5 menit, dan tren titik tengah -23,4 menit seluruhnya hanya berasal dari 14 malam tersebut.
TINDAK LANJUT: orchestrator memutuskan apakah audit cakupan jam tidur menjadi pekerjaan Gelombang 2 dan apakah klaim F02 dibatasi sampai cakupan membaik.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-011 | REF: -
DARI: data-ingestion
KE: computation
JENIS: RECOMMENDATION
TOPIK: siang-penuh-nol-label-kelengkapan-wawasan
PRIORITAS: normal
ISI: Blok wawasan direkomendasikan menyertakan penanda kelengkapan siang, karena tidak ada satu hari pun yang berstatus PENUH sehingga wawasan berbasis data siang tidak boleh tersaji seolah berasal dari hari yang terekam penuh. Malam relatif jauh lebih lengkap daripada siang dan perbedaan ini layak terlihat oleh pembaca.
BUKTI: completenessSummary 62 hari: siang PENUH 0, STANDAR 51, PARSIAL 10; malam LENGKAP 59, KOSONG 2, BERJALAN 1.
TINDAK LANJUT: computation menambahkan penanda kelengkapan pada wawasan berbasis data siang dan mengonfirmasi format penandanya ke data-ingestion.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-012 | REF: -
DARI: data-ingestion
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: antrean-konfirmasi-25-dan-26-nov-belum-tuntas
PRIORITAS: tinggi
ISI: Dua hari dalam antrean konfirmasi direkomendasikan ditandai sebagai belum terkonfirmasi di semua wawasan yang memakai datanya, dan tidak dijadikan dasar tunggal klaim malam terpendek atau terpanjang, sampai konfirmasi user selesai. Keduanya adalah dua malam ekstrem yang berurutan sehingga pengaruhnya ke rata-rata 14 hari tidak kecil.
BUKTI: Antrean konfirmasi berisi 2 hari: 25 Nov dengan tidur pendek 2,1 jam dan 26 Nov dengan pola menyimpang; insights 14 hari mencatat malam terpendek 2,15 jam pada 25 Nov dan malam terpanjang 7,95 jam pada 26 Nov.
TINDAK LANJUT: orchestrator meneruskan kebutuhan konfirmasi dua hari ini ke human-gate dan memberi tahu computation status penandaannya.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Computation (pola angka siap tampil)

```text
PESAN AGEN | ID: MSG-GBG-20261202-020 | REF: -
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: wawasan-siap-tampil-hutang-tidur-kronis
PRIORITAS: tinggi
ISI: Judul makna usul: "Hutang Tidur Kronis, Bukan Sekadar Semalam". Angka kunci: saldo F03 dan defisit semalam, dengan label definisi yang dibedakan tegas dari sleepDebtHours definisi lama D39 agar dua angka hutang yang berbeda tidak tampil berdampingan tanpa penjelasan. Ambang usul: item tampil bila saldo F03 di atas 40 jam atau rata-rata tidur 7 hari di bawah 6 jam.
BUKTI: F03 saldo 66,85 jam, defisit semalam 3,55 jam, kebutuhan 8 jam, paruh waktu peluruhan 14 hari; baseline tidur personal 4,74 jam dengan kekurangan 3 jam 33 menit dari kebutuhan 8 jam; sleepDebtHours definisi lama D39 tercatat 2,5 jam.
TINDAK LANJUT: orchestrator menetapkan ambang usul ini sebagai dasar pemicu item atau mengembalikannya dengan ambang revisi.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-021 | REF: -
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: wawasan-siap-tampil-baterai-terkuras-habis
PRIORITAS: tinggi
ISI: Judul makna usul: "Baterai Penuh di Pagi Hari, Habis di Akhir Hari". Angka kunci: Body Battery saat bangun, nilai terakhir, dan selisih terkuras berbanding terisi dalam satu hari. Ambang usul: item tampil bila Body Battery terakhir 10 atau lebih rendah bersamaan terkuras 80 atau lebih dalam sehari, atau selisih terkuras dikurangi terisi mencapai 30 atau lebih.
BUKTI: Body Battery 1 Des saat bangun 91, maks 92, min 5, terakhir 5, terisi 53, terkuras 89 sehingga selisih terkuras berbanding terisi adalah 36; pada hari yang sama stres rata-rata 34 dengan maks 99.
TINDAK LANJUT: orchestrator memutuskan apakah ambang ganda ini dipakai sebagai pemicu tetap item baterai di Gelombang 2.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-022 | REF: -
DARI: computation
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: wawasan-siap-tampil-langkah-tinggi-acwr-rendah
PRIORITAS: normal
ISI: Judul makna usul: "Aktivitas Harian Melonjak, Beban Latihan Tetap Rendah". Angka kunci: langkah harian dan skor z-nya dibaca bersama ACWR dan jumlah sesi latihan 7 hari, bukan sebagai capaian langkah semata. Ambang usul: item tampil bila z langkah di atas +3,0 bersamaan dengan ACWR di bawah 0,30.
BUKTI: Langkah 1 Des 11.202 terhadap goal 3.830 dengan z +5,16 arah baik dan rata-rata 14 hari 4.981, menit intensitas minggu 231 dari target 150, F01 tidak aktif dengan 0 sinyal buruk; sebaliknya ACWR hanya 0,161 dan sportsSummary7d hanya memuat 1 sesi lari 46 menit sejauh 5,06 km pada 27 Nov.
TINDAK LANJUT: orchestrator menilai judul dan ambang usul ini terhadap aturan penyajian label kesiapan pada MSG-GBG-20261202-002 sebelum item dirakit.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Verification-gate (risiko klaim & batas jujur)

```text
PESAN AGEN | ID: MSG-GBG-20261202-030 | REF: -
DARI: verification-gate
KE: computation
JENIS: RECOMMENDATION
TOPIK: dua-definisi-hutang-tidur-wajib-dibedakan
PRIORITAS: tinggi
ISI: Blokir tampil bersamaan dua angka bernama sama "hutang tidur" tanpa pembeda definisi di blok wawasan dan At a Glance. Rekomendasi: F03 wajib berlabel lengkap "Saldo hutang model peluruhan" dan angka lama wajib berlabel sesuai definisinya sendiri. Dilarang memakai istilah telanjang "hutang tidur" untuk keduanya dalam satu layar.
BUKTI: Saldo F03 66,85 jam (paruh waktu 14 hari, kebutuhan 8 jam) hidup berdampingan dengan sleepDebtHours definisi lama 2,5 jam (D39); defisit semalam saja 3,55 jam; rata-rata tidur 7 hari 4,6 jam dan 14 hari 4,7 jam, 13/14 malam < 6 jam.
TINDAK LANJUT: computation menerapkan dua label berbeda yang tertulis di kode snapshot, bukan hanya di teks UI, sebelum blok wawasan dibangun.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-031 | REF: -
DARI: verification-gate
KE: computation
JENIS: RECOMMENDATION
TOPIK: label-skenario-n-plus-7-bukan-ramalan
PRIORITAS: tinggi
ISI: Skenario n+7 adalah aritmetika model, bukan ramalan kondisi user 7 hari ke depan. Rekomendasi: label persis "Skenario hitungan, bukan ramalan" tampil menempel pada angka, tidak di catatan kaki terpisah, beserta asumsi skenarionya. Dilarang kata "prediksi", "proyeksi pasti", "akan menjadi", dan tanggal target pelunasan.
BUKTI: Skenario yang akan dibangun: (a) tidur 8 jam/malam, (b) pola rata-rata 7 hari terakhir 4,6 jam/malam berlanjut, rumus peluruhan sama dengan F03 (paruh waktu 14 hari) dari saldo awal 66,85 jam.
TINDAK LANJUT: computation memastikan label dan asumsi (a)/(b) adalah field wajib blok skenario; ketiadaannya menggagalkan validasi blok wawasan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-032 | REF: -
DARI: verification-gate
KE: computation
JENIS: RECOMMENDATION
TOPIK: ketegangan-primed-vs-body-battery-rendah
PRIORITAS: tinggi
ISI: Dilarang menampilkan kesiapan optimal sebagai satu-satunya narasi bila sinyal malam yang sama bertentangan. Rekomendasi: bila blok strain menyebut optimal tetapi Body Battery terakhir sangat rendah dan tidur pendek, item wawasan gabungan maksimal bertingkat perhatian, bukan baik, dan wajib menyebut kedua sisi. Label HRV "Pemulihan optimal" tidak boleh disalin menjadi klaim kesiapan keseluruhan.
BUKTI: Baselines HRV 95 berlabel "Pemulihan optimal"; blok strain menyebut OPTIMAL_READiness/PRIMED dengan ACWR 0,161; pada data yang sama Body Battery terakhir 5 dan tidur 4,45 jam dengan skor 56, rata-rata tidur 7 hari 4,6 jam.
TINDAK LANJUT: computation menulis aturan penyeimbang multi-sinyal di kode penentu tingkat wawasan; satu sinyal baik tidak menaikkan tingkat bila BB dan tidur berada di zona prioritas.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### AI-chat-guardrails (bahasa aman)

```text
PESAN AGEN | ID: MSG-GBG-20261202-040 | REF: -
DARI: ai-chat-guardrails
KE: computation
JENIS: RECOMMENDATION
TOPIK: frontend:judul-wawasan-makna-bukan-diagnosis
PRIORITAS: tinggi
ISI: Judul item wawasan wajib berupa makna perilaku, bukan nama metrik dan bukan vonis kondisi. Kata terlarang di judul/ringkasan/saran: diagnosis, penyakit, gangguan tidur, depresi, kecemasan, infeksi, cedera, abnormal, defisiensi, berbahaya, harus diobati. Contoh aman: "Tidur jauh di bawah kebutuhan minggu ini" menggantikan "Hutang tidur kronis parah"; "Jadwal tidur mulai lebih teratur" untuk tren keteraturan.
BUKTI: Kebutuhan tidur 8 jam berbanding rata-rata 7 hari 4,6 jam dan 13/14 malam < 6 jam membenarkan judul perhatian soal durasi, tanpa istilah klinis; F01 saat ini tidak aktif dengan 0 sinyal buruk dan label resmi "Deviasi dari kebiasaan Anda" sudah disertai catatan anti-klaim penyakit.
TINDAK LANJUT: computation dan frontend-qa-uiux memakai daftar kata terlarang ini sebagai daftar periksa judul untuk maksimal 5 item At a Glance.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-041 | REF: -
DARI: ai-chat-guardrails
KE: frontend-qa-uiux
JENIS: RECOMMENDATION
TOPIK: frontend:nada-saran-tidak-menakut-nakuti
PRIORITAS: normal
ISI: Saran wawasan hanya gaya hidup umum, nada tenang dan tidak menyalahkan, tanpa mengonversi saldo model menjadi ancaman kesehatan. Angka 66,85 jam tidak boleh diringkas sebagai "Anda kekurangan tidur 66 jam" tanpa kata "saldo model" dan konteks paruh waktu. Saran aman berbentuk ajakan umum, misalnya menjaga jam tidur-bangun tetap dan memberi jeda layar sebelum tidur, bukan anjuran medis atau target pelunasan.
BUKTI: Saldo F03 66,85 jam adalah saldo model peluruhan paruh waktu 14 hari atas defisit kronis (rata-rata 4,6 jam vs kebutuhan 8 jam), bukan kekurangan yang dapat dibayar dalam satu atau dua malam; defisit semalam terpisah 3,55 jam.
TINDAK LANJUT: frontend-qa-uiux memeriksa setiap saran pada 5 item wawasan terhadap aturan nada ini pada uji regresi tampilan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-042 | REF: -
DARI: ai-chat-guardrails
KE: verification-gate
JENIS: RECOMMENDATION
TOPIK: ai:jawaban-chat-dua-hutang-dan-skenario
PRIORITAS: tinggi
ISI: Guardrails AI chat wajib memblokir jawaban yang menyebut "hutang tidur" tanpa menyebut definisi mana, dan jawaban yang memperlakukan skenario n+7 sebagai ramalan. Jawaban aman wajib: sebut angka + definisinya (model peluruhan atau definisi lama D39), dan untuk skenario ucapkan label "Skenario hitungan, bukan ramalan". Pertanyaan "kapan hutang saya lunas" dijawab sebagai hitungan skenario bersyarat asumsi, bukan tanggal pasti.
BUKTI: Dua definisi hidup berdampingan: 66,85 jam (F03, paruh waktu 14 hari) dan 2,5 jam (sleepDebtHours lama, D39); skenario n+7 hanya punya dua asumsi tetap, tidur 8 jam/malam atau pola 4,6 jam/malam berlanjut.
TINDAK LANJUT: verification-gate memasukkan kedua pola klaim ini sebagai kasus eval grounding: jawaban tanpa pembeda definisi atau tanpa label skenario dinilai gagal lantai faktual.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Diagnostics-supervisor (pola & cek baru)

```text
PESAN AGEN | ID: MSG-GBG-20261202-050 | REF: -
DARI: diagnostics-supervisor
KE: verification-gate
JENIS: RECOMMENDATION
TOPIK: cek-permanen-label-hutang-dan-skenario
PRIORITAS: tinggi
ISI: Usulan cek permanen baru: (1) tidak ada dua field/blok berlabel identik "hutang tidur" dengan nilai berbeda dalam satu snapshot; (2) blok skenario n+7 gagal tes bila label "Skenario hitungan, bukan ramalan" atau asumsi skenarionya hilang. Kedua cek bersifat string dan struktur, deterministik, tanpa mengubah nilai acuan lama.
BUKTI: Nilai berbeda dengan nama sama sudah nyata: 66,85 jam (F03) vs 2,5 jam (D39); skenario n+7 direncanakan dengan dua asumsi, 8 jam/malam dan 4,6 jam/malam, rumus peluruhan sama dengan F03.
TINDAK LANJUT: verification-gate menilai usulan ini sebagai penambahan tes baru lewat jalur DECISION_NEEDED, bukan pelemahan tes yang ada.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-051 | REF: -
DARI: diagnostics-supervisor
KE: verification-gate
JENIS: RECOMMENDATION
TOPIK: cek-permanen-inkonsistensi-naratif-kesiapan
PRIORITAS: tinggi
ISI: Usulan cek permanen Goodhart/narasi: bila strain berlabel PRIMED/OPTIMAL_READiness tetapi Body Battery terakhir <= 10 atau tidur semalam < 5 jam, blok wawasan tidak boleh memuat item bertingkat "baik" tentang kesiapan tanpa item penyeimbang bertingkat perhatian/prioritas pada layar yang sama. Cek membaca tingkat yang dihasilkan ambang tertulis di kode, bukan menilai teks bebas.
BUKTI: Pola inkonsistensi sudah terjadi pada data nyata: PRIMED dengan ACWR 0,161 dan HRV 95 "Pemulihan optimal", bersamaan dengan Body Battery terakhir 5, tidur 4,45 jam skor 56, dan rata-rata tidur 7 hari 4,6 jam.
TINDAK LANJUT: verification-gate menentukan ambang BB dan tidur untuk cek ini dari ambang wawasan yang tertulis di kode computation, lalu mengusulkan penambahannya lewat DECISION_NEEDED.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-052 | REF: -
DARI: diagnostics-supervisor
KE: verification-gate
JENIS: RECOMMENDATION
TOPIK: cek-permanen-batas-dan-konteks-wawasan
PRIORITAS: normal
ISI: Usulan cek permanen paket wawasan: (1) jumlah item tampil di At a Glance <= 5; (2) setiap item punya tingkat baik/perhatian/prioritas yang dapat ditunjuk ke ambang tertulis di kode; (3) item keteraturan wajib menampilkan nValid; (4) item stres mingguan wajib menampilkan pembandingnya, bukan angka tunggal. Tanpa konteks ini, proksi keteraturan dan kenaikan stres mudah dibaca sebagai vonis.
BUKTI: F02 hanya nValid 14/62 malam dengan SD titik tengah tren -23,4 menit, sehingga tanpa nValid proksi terbaca seolah data penuh; F05 stres 7 hari 26,0 vs pembanding 22,29 (+3,71) hanya bermakna sebagai pasangan; F01 tidak aktif, 0 sinyal buruk.
TINDAK LANJUT: verification-gate membagi usulan ini menjadi ID tes individual agar kegagalannya dapat dilacak per item wawasan antar-run (ambang pola 3x berlaku).
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Research-development (dukungan paper)

```text
PESAN AGEN | ID: MSG-GBG-20261202-060 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: RECOMMENDATION
TOPIK: paper-pendukung-tidur-hutang-dan-keteraturan
PRIORITAS: normal
ISI: Item tidur/hutang DIDUKUNG P05 Banks dkk. 2024 "Long-term influence of sleep/wake history on the dynamic neurobehavioural response to sustained sleep restriction": hutang kumulatif dengan peluruhan lambat dan riwayat panjang, bukan lunas oleh satu malam panjang — ini dasar model F03. Item keteraturan DIDUKUNG SEBAGIAN P04 Windred dkk. 2024 "Sleep regularity is a stronger predictor of mortality risk than sleep duration" dan P06 Soltani dkk. 2026 soal keteraturan dari wearable, hanya sebagai proksi SD jam mulai/bangun/titik tengah. TIDAK DIDUKUNG: menyebut proksi sebagai SRI persis (P04/P06 memakai SRI dari status tidur-bangun kontinu), angka risiko mortalitas sebagai risiko pribadi, dan inferensi depresi/kecemasan dari keteraturan (P06 potong lintang, tanpa skala gejala di pipeline).
BUKTI: F03 saldo 66,85 jam, paruh waktu 14 hari, kebutuhan 8 jam, rata-rata 7 hari 4,6 jam; F02 nValid 14/62 malam, SD titik tengah tren -23,4 menit; kelayakan di PAPER_RESEARCH_2026: P05 BISA SEKARANG, P04 BISA SEKARANG bentuk proksi (SRI persis TIDAK BISA JUJUR), P06 BISA SEKARANG hanya metrik perilaku.
TINDAK LANJUT: diagnostics-supervisor meneruskan batas klaim ini ke computation: nama fitur tetap proksi keteraturan, tanpa nama SRI dan tanpa luaran kesehatan mental.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-061 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: RECOMMENDATION
TOPIK: paper-pendukung-skenario-dan-deviasi
PRIORITAS: normal
ISI: Skenario n+7 TIDAK didukung paper mana pun sebagai ramalan: tidak ada P01-P23 yang memvalidasi proyeksi saldo hutang 7 hari ke depan pada individu. Dasarnya hanya aritmetika model F03 yang konsisten dengan prinsip peluruhan lambat P05, sehingga label "Skenario hitungan, bukan ramalan" adalah syarat ilmiah, bukan sekadar gaya bahasa. Item deviasi DIDUKUNG P11 Mishra dkk. 2020 "Pre-symptomatic detection of COVID-19 from smartwatch data", P22 Gaur dkk. 2024 "Continuous Monitoring of Heart Rate Variability in Free-Living Conditions", dan P23 Cacheda dkk. 2026 "Early detection of infectious diseases using wearable sensor data through personalized baseline deviation modelling": deviasi multi-sinyal terhadap baseline personal, dengan syarat persisten dua hari pada P23. TIDAK DIDUKUNG: klaim deteksi dini infeksi/penyakit dari deviasi — P10 Esmaeilpour dkk. 2024 menunjukkan nilai prediktif positif hanya 4%-10% dan membutuhkan label kejadian sakit (BUTUH DATA BARU); kinerja F1 P23 adalah kinerja dataset riset berlabel, bukan kinerja pada data user.
BUKTI: F01 saat ini tidak aktif, 0 sinyal buruk, label resmi "Deviasi dari kebiasaan Anda" dan catatan anti-klaim penyakit sudah ada; skenario n+7 memakai asumsi 8 jam/malam vs 4,6 jam/malam dengan rumus F03 yang sama.
TINDAK LANJUT: diagnostics-supervisor menjaga agar item deviasi tetap memakai label kebiasaan dan ambang konservatif, dan skenario tidak pernah dipromosikan menjadi fitur prediksi dalam roadmap.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-062 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: RECOMMENDATION
TOPIK: paper-pendukung-stres-mingguan-hrv-dan-body-battery
PRIORITAS: normal
ISI: Item stres mingguan DIDUKUNG P15 Bloomfield dkk. 2024 "Predicting stress in first-year college students using sleep data from wearable devices" hanya sebagai panel konteks 4 sinyal malam mingguan (tidur, RHR, HRV, respirasi); TIDAK DIDUKUNG klaim memprediksi stres yang dirasakan, yang BUTUH DATA BARU berupa input stres subjektif, dan P13 menunjukkan skor stres Garmin hampir tidak tumpang tindih dengan stres yang dirasakan. Item pemulihan HRV DIDUKUNG P01 Dial dkk. 2025 "Validation of nocturnal resting heart rate and heart rate variability in consumer wearables", P02 Brozat dkk. 2025 "Systematic Review on HRV Reference Values", dan P03 Duking dkk. 2021 soal latihan terpandu HRV: tren intra-individu terhadap baseline personal adalah pemakaian yang sah; TIDAK DIDUKUNG norma populasi (P02: tidak ada nilai normal yang diterima umum), klaim peningkatan performa (P03 tidak signifikan), dan target mengejar angka HRV (galat ukur Garmin sekitar 10% pada P01). Body Battery dibatasi P12 Doherty dkk. 2025 "Readiness, recovery, and strain: an evaluation of composite health scores" dan P13 Siepe dkk. 2025: skor komposit proprietary tanpa formula terbuka dan asosiasi lemah dengan rasa lelah, wajib tampil bersama komponen mentahnya; ACWR dibatasi P07 Qin dkk. 2025 dan P09 Ding dkk. 2026 sebagai konteks multi-penanda, bukan prediktor cedera dan bukan ambang aman pribadi.
BUKTI: F05 stres 7 hari 26,0 vs 22,29 (+3,71); HRV 95 berlabel "Pemulihan optimal"; strain PRIMED dengan ACWR 0,161 bersamaan Body Battery terakhir 5 dan tidur 4,45 jam skor 56; kelayakan P01, P02, P03, P07, P09, P12, P13, P15 semuanya BISA SEKARANG dengan batas penafsiran di atas.
TINDAK LANJUT: diagnostics-supervisor meneruskan matriks dukung/tidak-dukung ini ke computation sebagai lampiran wajib spesifikasi tiap item wawasan, agar klaim yang tidak didukung paper tidak masuk teks UI.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### Frontend-qa-uiux (koordinator UI ronde ini)

```text
PESAN AGEN | ID: MSG-GBG-20261202-070 | REF: -
DARI: frontend-qa-uiux
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: frontend:wawasan-at-a-glance-di-atas-grid-metrik
PRIORITAS: tinggi
ISI: Terapkan strip wawasan dari blok wawasanAtAGlance (maks 5 kartu, urutan dan tingkat persis dari pipeline) sebagai elemen pertama bagian At a Glance dengan judul bagian "Wawasan Hari Ini"; grid 7 kartu glance beserta kartu Physical Strain dan Ambient Strain dipindah utuh ke expander "Angka Rinci Hari Ini" yang terlipat secara default, meniru pola SportsSummary7dCard.
BUKTI: App.tsx baris 1280-1285 (GLANCE_CARD_KEYS tepat 7, AG02), baris 2283-2287 (bagian At a Glance dan GlanceCard pertama), baris 1963-1983 (pola expander SportsSummary7dCard yang sudah teruji di kode).
TINDAK LANJUT: Builder menerapkan rancangan Bagian 1 laporan ini; frontend-qa-uiux menjalankan uji regresi penuh (isi expander identik, label F04 tetap pada kartunya, 0 emoji, 0 onclick inline) sebelum dinyatakan selesai.
BATAS TANGGAPAN: siklus kerja berikutnya penerima.
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-071 | REF: -
DARI: frontend-qa-uiux
KE: orchestrator
JENIS: RECOMMENDATION
TOPIK: frontend:reduksi-duplikasi-tidur-dan-dua-hutang-tidur
PRIORITAS: tinggi
ISI: Hapus StatTile "Tidur Semalam", "Tidur — Fase", "Detak Jantung Istirahat", "HRV", "Stres", "Body Battery" dan batang fase tidur dari kartu harian; hapus segmen teks "Sleep Debt" (sleepDebtHours) dari baris metadata kartu Physical Strain and Neural Recovery, sehingga hutangJam F03 menjadi satu-satunya angka hutang tidur di dashboard; Training Readiness tetap tidak ditampilkan dalam bentuk apa pun.
BUKTI: App.tsx baris 7805-7812 (6 StatTile kartu harian), baris 519 (teks gabungan kuadran + ACWR + Sleep Debt pada strainCardView), SPEC_UI_GELOMBANG1.md penempatan F03 (saldo selalu bersama defisit semalam dan catatan), nilai nyata snapshot salinan 2026-12-01: hutang F03 66,85 jam vs sleepDebtHours lama 2,5 jam tampil tanpa penjelasan beda definisi.
TINDAK LANJUT: Builder menerapkan reduksi R1, R3, R4, R5 laporan ini; bila tes mengunci teks metadata strain sebagai kontrak, eskalasikan sebagai DECISION_NEEDED ke Human Gate — tes tidak dilemahkan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima.
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-072 | REF: -
DARI: frontend-qa-uiux
KE: research-development
JENIS: RECOMMENDATION
TOPIK: frontend:standar-warna-tingkat-dan-kartu-skenario
PRIORITAS: normal
ISI: Kunci satu pemetaan warna tingkat untuk seluruh dashboard (baik = var(--lime), perhatian = var(--amber), prioritas = var(--rose), selalu disertai teks tingkat pada chip, tidak pernah warna saja) dan satu pola visual kartu skenario (bingkai putus-putus + chip verbatim "Skenario hitungan, bukan ramalan", posisi terakhir strip) sebagai standar tertulis yang dirujuk semua agen sebelum mengusulkan kartu baru.
BUKTI: theme.css variabel --lime, --amber, --rose sudah tersedia di tema terang dan gelap; App.tsx komponen SemanticPill (baris 926-933) sudah membuktikan pola chip teks tingkat di kartu glance saat ini; SPEC_UI_GELOMBANG1.md aturan keras 1-5 (tanpa hitung ulang, null = tidak tersedia, label verbatim).
TINDAK LANJUT: research-development meneliti konsistensi pola ini terhadap panel lain (Diagnostik, Jurnal) dan mengusulkan penulisannya ke dokumen standar UI; keputusan kontrak tetap naik DECISION_NEEDED bila menyentuh anchor A8.
BATAS TANGGAPAN: siklus kerja berikutnya penerima.
```

---

## Bagian 2 — Koreksi fakta UI dari Frontend QA (terverifikasi kode)

Dua asumsi awal ronde ini terbukti keliru dari kode Space
salinan (`client/src/App.tsx`) dan dikoreksi sebelum spek UI
ditulis:

1. Grid At a Glance TIDAK memuat kartu Langkah dan TIDAK memuat
   kartu Training Readiness. `GLANCE_CARD_KEYS` tepat 7 kartu:
   Detak Jantung, Menit Intensitas, Kalori Terbakar, Stres,
   Body Battery, Skor Tidur, Status HRV. Training Readiness
   sudah dihapus sejak Step 0.6b (aturan AG02) — reduksi untuk
   item ini berubah dari "hapus kartu" menjadi "pertahankan
   ketiadaannya" (R4 di spek UI).
2. Di area glance yang sama ikut tampil tiga kartu tambahan di
   luar `glanceCardKeys`: "Physical Strain and Neural Recovery"
   (dengan blok AI Prescription), "Ambient Strain" (AI Insight),
   dan "Aktivitas Olahraga — 7 Hari Terakhir" (terlipat,
   AI Insight) — ketiganya bersaing sebagai sumber "kesimpulan"
   dan masuk daftar reduksi (R6, R9 di spek UI).

Angka hutang tidur lama `sleepDebtHours` tampil di baris
metadata kartu Physical Strain (fungsi `strainCardView`),
bergabung dengan teks kuadran + ACWR — target reduksi R3.

---

## Bagian 3 — Konflik dan putusan Orchestrator

Delapan konflik teridentifikasi (tiga dari kelompok
orchestrator/data-ingestion/computation, lima dari kelompok
verification-gate/guardrails/diagnostics/research). Putusan
Orchestrator di bawah ini yang berlaku untuk pembangunan
Gelombang 2 dan dicatat sebagai D63-G..D66-G.

| # | Konflik | Putusan Orchestrator |
|---|---|---|
| K1 | 002 vs 022: label PRIMED/OPTIMAL_READINESS tidak boleh tampil sendiri vs item langkah+ACWR yang bahan mentahnya memuat label itu | 002 MENANG. Item langkah/ACWR (022) TIDAK dibangun di Gelombang 2. Paradoks pemulihan dirakit sebagai item pemulihan dengan aturan penyeimbang (K3), bukan label kesiapan yang berdiri sendiri. |
| K2 | 012 vs 001/020: dua malam ekstrem (25 & 26 Nov) belum terkonfirmasi user, tetapi menopang agregat tidur | Item wawasan Gelombang 2 TIDAK memakai klaim malam tunggal (terpendek/terpanjang) sama sekali; item tidur memakai rata-rata 7 hari (F05) dan saldo 62 hari (F03) yang tidak bergantung pada satu malam. Ronde TIDAK diblokir. Konfirmasi 25/26 Nov tetap antrean manual user di produk (sudah tampil lewat completenessSummary) dan dicatat sebagai tindak lanjut human-gate, bukan pekerjaan agen. |
| K3 | 032/051 vs 062: penyeimbang keras (PRIMED tidak boleh "baik" sendirian) vs paper P09/P12/P13 (penanda dibaca bersama sebagai konteks, bukan saling membatalkan mekanis) | Bentuk lunak 062 dengan ambang tertulis 051: item pemulihan yang bertingkat baik DITURUNKAN ke perhatian bila BB terakhir <= 10 atau tidur semalam < 5 jam, dengan kalimat penyeimbang eksplisit; sinyal baik TIDAK dihapus. Diikat tes T56. Tercatat di D66-G. |
| K4 | 030 vs 040/041: label pembeda definisi hutang yang eksplisit vs judul wawasan yang ringkas | Judul tetap makna ringkas (040). Pembeda definisi wajib di RINGKASAN item: blok wawasan selalu menyebut "saldo model peluruhan" untuk angka F03 dan tidak pernah memakai angka D39. Di sisi UI, segmen "Sleep Debt" lama dihapus dari metadata strain (rekomendasi 071 / reduksi R3) sehingga hanya satu angka hutang yang tampil. Tercatat di D64-G. |
| K5 | 031/042 vs 060/061: pilihan kata untuk skenario ("proyeksi" dilarang atau tidak) | Teks tampil (UI, snapshot, jawaban AI) hanya memakai istilah "skenario hitungan"; kata "prediksi", "proyeksi pasti", "akan menjadi" masuk daftar terlarang yang ditegakkan schema_contract + T56. Nama fungsi internal kode (`proyeksi_saldo`) bukan teks tampil dan tidak diatur. Tercatat di D65-G/D66-G. |
| K6 | 050/051/052 vs 040/042: pelanggaran label/kata menjadi FAIL gerbang vs koreksi konten | Pelanggaran bentuk blok wawasan = pelanggaran KONTRAK di schema_contract (blok tidak sah), ditegakkan juga oleh tes baru T53–T58 kelas PERINGATAN — tes lama dan nilai acuannya tidak diubah sama sekali. Usulan 050–052 dengan demikian DITERIMA sebagai tes baru gelombang ini (bukan DECISION_NEEDED terpisah, karena mandat user gelombang ini mencakupnya dan tidak ada tes lama yang dilemahkan). Tercatat di D66-G. |
| K7 | 052 vs 060: nValid wajib tampil vs ringkasnya At a Glance | nValid MENANG atas ringkas: item keteraturan wajib membawa nValid di angkaKunci dan menyebutnya di ringkasan ("dari 14 malam tercatat"). Elemen yang dikorbankan adalah item lain (deviasi yang tenang turun ke tampil=false oleh urutan prioritas), bukan konteks kejujuran. Tercatat di D64-G. |
| K8 | 003 vs 011: item kurasan Senin pagi (data siang) vs kelengkapan siang PENUH 0 | Item ambient/Senin pagi (003) DITUNDA dari Gelombang 2. Syarat 011 menjadi aturan tetap: item wawasan berbasis data siang di gelombang berikutnya wajib membawa penanda kelengkapan. Tidak ada item Gelombang 2 yang bersandar pada data siang selain nilai Body Battery harian Garmin apa adanya pada aturan penyeimbang. |

Catatan putusan tambahan:

- Rekomendasi 020 DITERIMA SEBAGIAN: pemisahan definisi dua
  hutang tidur diterapkan (K4), tetapi judul usul "Hutang Tidur
  Kronis, Bukan Sekadar Semalam" diganti judul makna dari
  guardrails 040 ("Tidurmu jauh di bawah kebutuhan minggu
  ini") dan ambang usulnya (saldo > 40 / rata-rata < 6 jam)
  diganti ambang bertingkat D64-G agar tingkat item bermakna
  di semua kondisi, bukan hanya saat buruk.
- Rekomendasi 021 (item baterai tersendiri) DITUNDA: Body
  Battery adalah skor komposit proprietary (P12) — menjadikannya
  judul wawasan utama berisiko melebih-lebihkan; substansinya
  masuk lewat aturan penyeimbang (K3) dan kartu F04 yang sudah
  transparan. Ambang usul 021 dicatat untuk gelombang berikut
  bila user menginginkan item baterai eksplisit.
- Rekomendasi 010 DITERIMA dengan catatan: penyebab jam tidur
  hilang sebelum 18 Nov SUDAH diketahui sejak Gelombang 1
  (backfill raw lama tidak menyimpan timestamp mulai/bangun),
  jadi audit ingestion baru tidak diperlukan; yang diterapkan
  adalah kewajiban nValid (K7).
- Rekomendasi 042 (eval grounding AI untuk dua hutang &
  skenario) dicatat sebagai pekerjaan lanjutan ai-chat-guardrails
  di luar cakupan pipeline gelombang ini; blok wawasan sendiri
  sudah mematuhi pola bahasa yang sama.

---

## Bagian 4 — Pemetaan ke pembangunan Gelombang 2

| Rekomendasi | Status | Wujud |
|---|---|---|
| 001 urutan hutang tidur pertama | DITERAPKAN | Skor prioritas kode: item tidur-kurang tertinggi (100), skenario kedua (95) — urutan terbit persis itu |
| 002 paradoks pemulihan | DITERAPKAN | Item pemulihan-hrv + aturan penyeimbang D66-G |
| 003 stres mingguan + Senin pagi | SEBAGIAN | Item stres-mingguan dibangun; bagian Senin pagi ditunda (K8) |
| 010 nValid F02 | DITERAPKAN | nValid wajib di item keteraturan (K7) |
| 011 penanda kelengkapan siang | DITUNDA bersyarat | Syarat tetap untuk item berbasis siang gelombang berikut (K8) |
| 012 konfirmasi 25/26 Nov | DICATAT | Bukan dasar klaim wawasan; antrean manual user tetap di produk |
| 020 item hutang tidur | SEBAGIAN | Lihat catatan putusan (judul & ambang diganti) |
| 021 item baterai | DITUNDA | Substansi lewat penyeimbang + F04 (alasan P12) |
| 022 item langkah/ACWR | TIDAK DIBANGUN | Kalah oleh 002 (K1) |
| 030 dua definisi hutang | DITERAPKAN | "Saldo model" di ringkasan + reduksi UI R3 |
| 031 label skenario | DITERAPKAN | Field label wajib + kontrak + T54/T58 |
| 032 ketegangan PRIMED vs BB | DITERAPKAN | Aturan penyeimbang D66-G |
| 040 kata terlarang | DITERAPKAN | Daftar di insight_engine + schema_contract + T56 |
| 041 nada saran | DITERAPKAN | Semua saran item berbentuk ajakan umum |
| 042 guardrails AI | DICATAT | Pekerjaan lanjutan di luar pipeline gelombang ini |
| 050–052 cek permanen | DITERAPKAN | Tes baru T53–T58 (K6) |
| 060–062 dukungan paper | DITERAPKAN | Batas klaim per item mengikuti matriks paper (D64-G..D66-G) |
| 070 strip wawasan + expander | DITERAPKAN di spek | docs/SPEC_UI_GELOMBANG2.md Bagian 1 |
| 071 reduksi duplikasi | DITERAPKAN di spek | docs/SPEC_UI_GELOMBANG2.md Bagian 2 (R1, R3, R4, R5) |
| 072 standar warna tingkat | DITERAPKAN di spek | docs/SPEC_UI_GELOMBANG2.md Bagian 1.3 — dengan satu penyesuaian Orchestrator: kartu skenario mengikuti URUTAN pipeline (bukan selalu terakhir), dibedakan secara visual; lihat catatan di spek |
