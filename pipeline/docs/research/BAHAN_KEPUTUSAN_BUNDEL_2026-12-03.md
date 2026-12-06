# BAHAN BAHASAN BUNDEL KEPUTUSAN — 2026-12-03

**Perintah:** user, 2026-12-03 11:35 WIB — "Bahas semua" (seluruh sisa bundel
keputusan riset dibahas).
**Sifat:** BAHAN BAHASAN saja. Tidak ada kode, kontrak, ambang, anchor, atau
kalibrasi yang diubah ronde ini; tidak ada status persetujuan yang berubah.
**Penghimpun:** System R&D, bersama agen pemilik tiap butir (Computation ·
AI Engineer & Insight · Orchestrator + Data Ingestion). Koordinator pelaksana
bekerja di bawah piagam mereka; Muse agen induk koordinator akhir.
**Sumber rumusan (tidak dikarang ulang):**
`docs/research/RISET_PIPELINE_AI_DAN_USULAN_2026-12-03.md` (D139-G) ·
`docs/learning/IMPROVEMENT_PROPOSALS.md` (SI-13 s.d. SI-31) ·
`docs/research/PROGRAM_PERBAIKAN_SI17-28_2026-12-03.md` (D140-G, untuk
SI-28e) · bundel DECISION_NEEDED MSG-GBG-20261203-028 + MSG-GBG-20261203-034.

**Cara memakai dokumen ini:** tiap butir bisa diputuskan sendiri-sendiri —
setuju, tolak, atau tunda — kecuali pasangan yang ditandai berkaitan
(SI-28e ↔ SI-29; SI-22 jembatan hutang ↔ SI-16; SI-26 menunggu SI-18).
Butir dikelompokkan: **(A)** memengaruhi angka/tampilan yang user lihat tiap
hari · **(B)** fitur/kemampuan baru · **(C)** teknis internal.

---

## KELOMPOK A — Angka & tampilan yang user lihat tiap hari

### SI-19 — Skor Kesiapan: batas pengaman 33 terlalu sering menjadi penentu
*Pemilik: Computation.*

- **Ini tentang apa:** Skor Kesiapan pagimu punya "batas pengaman": bila tidur
  semalam kurang dari separuh kebutuhan tidurmu, skor dipotong paksa ke
  maksimal 33 (zona Merah), apa pun kata komponen lain.
- **Kenapa diusulkan:** batas itu ternyata bukan pengaman sesekali, melainkan
  penentu utama. Terukur dari 47 hari skor terbit: batas **aktif 23 hari dan
  benar-benar memotong 17 skor (36%)** — potongan terburuk **63,7 → 33**
  (2026-12-01). Sebabnya: "kebutuhan tidur" yang dipakai rumus mengambang
  sampai **9,0 jam** (dasar 8 jam + pelunasan utang), sedangkan median
  tidurmu **4,62 jam** — jadi ambang potongnya 4,5 jam, dan separuh malammu
  berada di bawahnya. Hasil akhirnya: zona **Merah 24 hari, Kuning 21, Hijau
  hanya 2** dari 47 — skor hampir tidak bisa membedakan hari baik dan hari
  buruk. Ikut menumpuk: nilai z HRV tidak terjepit (simpangan kokoh HRV hanya
  4,45 ms sehingga satu malam HRV rendah menghasilkan z −8,77 dan langsung
  meng-nol-kan komponen HRV).
- **Pilihan (persis rumusan registri):**
  - **(a)** Batas dihitung terhadap kebutuhan DASAR 8 jam (ambang 4,0 jam),
    bukan kebutuhan mengambang. → Batas kembali menjadi pengaman ekstrem;
    lebih banyak hari dinilai oleh komponennya sendiri. Mengubah rumus.
  - **(b)** Tampilkan skor mentah di samping skor terbatas agar potongan
    terlihat. → Rumus tidak berubah; kamu melihat dua angka ("63,7 →
    ditampilkan 33 karena batas tidur").
  - **(c)** Label zona membedakan "Merah karena batas tidur" dari "Merah
    karena skor rendah". → Rumus dan angka tidak berubah; alasan warna
    selalu terbaca.
  - **Plus, bisa digabung dengan pilihan mana pun:** jepit z komponen di
    −3..+3, supaya satu malam ekstrem tidak meng-nol-kan komponen.
- **Rekomendasi Computation:** gabungkan **(a) + penjepit z** sebagai
  perbaikan akarnya (batas berhenti menjadi penentu zona; z −8,77 adalah
  artefak cara ukur, bukan keadaan tubuh), ditambah **(c)** agar alasan zona
  tetap terbaca sesudahnya. (b) hanya bila kamu juga ingin melihat angka
  mentahnya.
- **Upaya:** registri tidak mencantumkan kelas upaya untuk butir ini;
  perkiraan dari sifat pekerjaannya: (b)/(c) kecil; (a) + penjepit z
  kecil–sedang. **Menyentuh:** rumus blueprint + kalibrasi gabungan (karena
  itu gerbang manusia).
- **Bila ditunda/ditolak:** tidak apa-apa secara teknis — skor tetap tampil
  seperti sekarang; konsekuensinya skor Kesiapan tetap kebanyakan Merah dan
  daya bedanya tetap rendah.

### SI-16 — Hutang tidur: tampilkan defisit yang terukur, bukan rentang model raksasa
*Pemilik: Computation (+ riset eksternal System R&D).*

- **Ini tentang apa:** Cara angka "hutang tidur" ditampilkan. Sekarang yang
  tampil adalah rentang hasil model (perkiraan dengan asumsi peluruhan).
- **Kenapa diusulkan:** rentangnya sudah melebar sampai berhenti informatif:
  **38,2–113,1 jam** (lebar 74,9 jam, rasio 2,96×; bila dua asumsi wajar
  digabung, 32,9–129,1 jam). Sebabnya terukur: **ke-62 malammu tercatat di
  bawah 8 jam** (terpanjang 7,95 jam; median 4,62 jam) — model tidak pernah
  menerima malam surplus, jadi saldonya hanya digerakkan defisit baru +
  peluruhan yang diasumsikan. Sementara itu ada angka yang terukur langsung
  tanpa asumsi: **defisit kotor 7 malam terakhir = 27,33 jam**.
- **Pilihan:** ya/tidak atas rumusan registri — tampilkan **defisit 7 malam
  terukur (27,33 jam) di depan**; rentang model turun menjadi pita kualitatif
  di belakang berlabel skenario asumsi; tambah label kejujuran: hutang kronis
  **tidak lunas dalam 1–2 malam panjang** (pemulihan berjalan lintas malam).
  Tanpa tanggal lunas presisi.
- **Rekomendasi Computation:** setujui — angka depan menjadi besaran yang
  bisa diverifikasi pembaca, dan pesan "satu malam panjang = lunas" yang
  keliru berhenti tersirat.
- **Upaya:** kecil–sedang. **Menyentuh:** penyajian metrik yang sudah terbit
  (janji tampilan).
- **Bila ditunda/ditolak:** tampilan sekarang tetap berjalan; rentang model
  tetap menjadi angka utama dengan segala ketidakpastiannya.

### SI-22 — Satu sumber angka beban (TRIMP) + jembatan dua model hutang tidur
*Pemilik: Computation.*

- **Ini tentang apa:** Beban latihan (TRIMP) saat ini dihitung dengan 3 cara
  di tempat berbeda, dan laporan PDF mengutip cara yang berbeda dari
  aplikasi. Hutang tidur juga punya 2 model yang tampil berdampingan tanpa
  penjelasan.
- **Kenapa diusulkan:** terukur untuk hari yang sama: ATL versi laporan
  (rata-rata aktivitas saja) **38,6** vs ATL versi aplikasi (dari seri detak
  jantung) **58,8** — PDF dan aplikasi bisa mengutip beban berbeda tanpa
  label yang membedakan. Hutang tidur: model F03 **69,8 jam** vs model
  pelatih tidur **18,04 jam**, keduanya tampil tanpa jembatan penjelasan.
- **Pilihan:** ya/tidak atas rumusan registri — jadikan `beban_trimp` (seri
  detak) **satu-satunya sumber TRIMP** (laporan ikut seri; angka ATL di PDF
  berubah dari keluarga 38,6 ke keluarga 58,8); dua model hutang diberi
  **jembatan penjelasan eksplisit** di tampilan/laporan, atau presentasinya
  disatukan lewat SI-16.
- **Rekomendasi Computation:** setujui, dan kerjakan jembatan hutangnya
  bersama SI-16 bila SI-16 juga disetujui — satu ronde, satu cerita angka.
- **Upaya:** sedang. **Menyentuh:** angka terbit di PDF berubah (karena itu
  gerbang manusia).
- **Bila ditunda/ditolak:** PDF dan aplikasi tetap bisa berbeda angka beban
  untuk hari yang sama; dua angka hutang tetap tampil tanpa penjelasan.

---

## KELOMPOK B — Fitur / kemampuan baru

### SI-15 — Keteraturan tidur: seberapa bergeser jam tidurmu
*Pemilik: Computation + System R&D.*

- **Ini tentang apa:** Metrik baru yang memisahkan dua masalah tidur yang
  berbeda: "tidurnya kurang lama" vs "jam tidurnya bergeser-geser". Ukurannya:
  sebaran (SD) jam mulai tidur, jam bangun, dan titik-tengah tidur, plus
  *social jetlag* — selisih titik-tengah tidur hari kerja vs hari bebas.
- **Kenapa diusulkan:** data jam mulai/bangun tidur utama tersedia tiap malam;
  saran paginya berbeda untuk dua masalah itu (tambah durasi vs rapikan jam).
  Ini bentuk jujur pengganti indeks SRI — **dilarang menamai angka ini
  "SRI"**, karena rumus SRI asli butuh data per-epoch 24 jam yang tidak
  dimiliki API Garmin.
- **Pilihan:** ya/tidak — bangun metrik + tampilkan sebagai metrik baru.
- **Rekomendasi pemilik (Computation + R&D):** setujui — datanya ada,
  upayanya kecil, dan manfaatnya konkret untuk membaca pola tidurmu sendiri.
- **Upaya:** kecil. **Menyentuh:** metrik tampil baru (janji tampilan baru).
- **Bila ditunda/ditolak:** tidak ada yang berubah; tidur tetap dibaca dari
  durasi + skor saja.

### SI-26 — Detak jantung malam dari seri per menit
*Pemilik: System R&D.*

- **Ini tentang apa:** Metrik baru "HR malam": detak median selama jendela
  tidur utama + detak minimum malam, dihitung sendiri dari seri detak per
  menit yang sudah tersimpan, lalu dibandingkan ke kebiasaan 28 harimu —
  pasangan transparan bagi HRV, melengkapi detak istirahat versi Garmin yang
  definisinya milik vendor.
- **Kenapa diusulkan:** seri detak per menit + jam tidur sudah ada; pola
  gabungan "HR malam naik + HRV turun" adalah sinyal yang mudah dibaca awam.
  Syarat kerasnya: nilai satu malam hanya ada bila seri detak benar-benar
  menutupi jendela tidur malam itu (gerbang kelayakan per malam) — dan
  gerbang itu dibangun di SI-18, jadi butir ini **menunggu SI-18**.
- **Pilihan:** ya/tidak — bangun metrik + blok baru, sesudah SI-18.
- **Rekomendasi System R&D:** setujui, dengan urutan SI-18 dulu.
- **Upaya:** kecil. **Menyentuh:** metrik + blok baru.
- **Bila ditunda/ditolak:** tidak ada yang berubah; malam tetap dibaca dari
  HRV + detak istirahat Garmin.

### SI-27 — Kerataan minggu latihan (monotony versi pribadi)
*Pemilik: System R&D.*

- **Ini tentang apa:** Angka yang memberi nama pola "seminggu latihan datar
  tanpa hari ringan": rata-rata beban harian 7 hari dibagi sebarannya
  (monotony Foster), ditafsirkan **hanya** terhadap riwayatmu sendiri
  ("kerataan minggu ini dibanding minggumu sendiri").
- **Kenapa diusulkan:** beban harian (TRIMP) sudah terhitung; pola minggu
  datar tidak terlihat dari angka beban segar/lelah (TSB) yang ada. Syarat
  keras: ambang klasik literatur (2,0 dan strain 6000) **dilarang tampil** —
  angka itu berasal dari satuan beban olahraga tim/perenang dan tidak bisa
  dipindah ke satuan TRIMP-mu.
- **Pilihan:** ya/tidak — bangun metrik dengan tafsir persentil pribadi saja.
- **Rekomendasi System R&D:** setujui dengan syarat keras itu; prioritasnya
  di bawah SI-15/SI-26.
- **Upaya:** kecil–sedang. **Menyentuh:** metrik tampil baru.
- **Bila ditunda/ditolak:** tidak ada yang berubah.

### SI-31 — Kecepatan detak pulih sesudah olahraga (HRR) — bersyarat ketat
*Pemilik: System R&D.*

- **Ini tentang apa:** HRR = detak di akhir aktivitas dikurangi detak 2 menit
  sesudahnya; trennya dipakai sebagai penanda kebugaran yang dibandingkan ke
  riwayatmu sendiri (khusus lari).
- **Kenapa diusulkan — dengan pagar paling ketat di bundel ini:** HRR hanya
  boleh diturunkan untuk aktivitas yang seri detaknya **terbukti berlanjut
  ≥2 menit sesudah aktivitas selesai** dan detak akhirnya cukup tinggi;
  kelayakan dibuktikan per record. Ambang klinis literatur (12/28 bpm dari
  protokol treadmill terkontrol) **dilarang** tampil di UI. Tanpa gerbang
  kelayakan per record, usulan ini gugur dengan sendirinya.
- **Pilihan:** ya/tidak — bangun dengan gerbang kelayakan itu, prioritas
  rendah.
- **Rekomendasi System R&D:** **tunda dulu** — manfaatnya paling kecil di
  bundel ini dan syarat buktinya paling berat; tidak ada kerugian menunda
  sampai data seri sesudah-aktivitas terbukti cukup banyak yang lolos
  gerbang.
- **Upaya:** sedang. **Menyentuh:** metrik baru.
- **Bila ditunda/ditolak:** tidak ada yang berubah sama sekali.

---

## KELOMPOK C — Teknis internal

### SI-18 — Aturan "hari sebagian" per metrik (fondasi)
*Pemilik: System R&D + Computation.*

- **Ini tentang apa:** Aturan kelengkapan data diganti dari per-hari-kalender
  menjadi **per metrik**. Malam dihitung valid bila ada tidur utama + HRV
  malam; hari langkah/stres valid bila jendela seri detak & sampel stres
  menutupi sebagian besar jam bangun; hari yang sebagian datanya hilang hanya
  dikeluarkan dari rata-rata/baseline metrik yang hilang itu saja — bukan
  dibuang seluruhnya, bukan pula dianggap lengkap.
- **Kenapa diusulkan:** cocok dengan pola nyatamu — jam dilepas malam hari
  sepulang kerja adalah celah benar, bukan hari rusak; aturan per-hari
  sekarang membuang malam yang sebenarnya valid (terukur di audit: hanya
  20–21 dari 28 hari jendela baseline yang lolos saringan, margin di atas
  syarat minimum 14 sampel itu tipis). Butir ini prasyarat SI-26 dan penjaga
  agar metrik baru tidak dibangun di atas hari parsial.
- **Pilihan:** ya/tidak — terapkan kerangka validitas per metrik ke blok-blok
  konsumen.
- **Rekomendasi pemilik (R&D + Computation):** setujui sebagai fondasi,
  sebelum SI-26.
- **Upaya:** sedang. **Menyentuh:** definisi kelengkapan yang dipakai banyak
  blok (bukan angka tampil langsung, tetapi angka-angka turunan bisa bergeser
  karena hari yang tadinya terbuang menjadi terpakai secara sah).
- **Bila ditunda/ditolak:** aturan sekarang tetap berjalan (sudah sehat,
  hanya boros membuang hari); SI-26 sebaiknya ikut ditunda.

### SI-21 — Pensiunkan pola P5 dari daftar pola yang diuji
*Pemilik: Computation + AI Engineer & Insight.*

- **Ini tentang apa:** P5 adalah pola lama "hari stres tinggi → tidur malam
  sesudahnya lebih pendek" versi stres **rata-rata** harian. Usulannya: P5
  dikeluarkan dari daftar pola yang diuji keluarga P, dengan catatan metodis
  di registri pola.
- **Kenapa diusulkan:** hitung-ulang atas pasangan hari yang sama persis
  (n=62): P5 rho −0,134 (pFdr 0,363, ditahan) dan versi kelompoknya runtuh di
  semua ambang (selisih median tidur +0,03 jam); sedangkan W08 — pola yang
  sama tetapi memakai stres **puncak** — rho −0,34 dan lolos gerbang. Kedua
  pengukur stres itu hanya berkorelasi 0,45: yang berkaitan dengan tidur
  malam sesudahnya adalah puncaknya, bukan rata-ratanya. Jadi P5 bukan
  "belum terbukti", melainkan **terbantahkan pada datanya sendiri**;
  mempertahankannya membuat registri pola selamanya memuat kandidat mati.
- **Pilihan:** ya/tidak — pensiunkan P5 (W08 dipertahankan sebagai pola
  stres→tidur yang sah).
- **Rekomendasi pemilik (Computation + AI Engineer & Insight):** setujui —
  daftar pola yang diuji menjadi bersih dan jujur.
- **Upaya:** kecil. **Menyentuh:** daftar pola yang diuji/diterbitkan.
- **Bila ditunda/ditolak:** tidak ada tampilan yang berubah (P5 memang sedang
  ditahan dan tidak tampil); P5 tetap dinilai ulang tiap siklus dan tetap
  gagal dengan cara yang sama.

### SI-29 — Keluarkan hasil tes dari snapshot ke berkas pendamping Diagnostik
*Pemilik: Orchestrator + Data Ingestion.*

- **Ini tentang apa:** Blok hasil tes pipeline (`pipelineTests`) saat ini
  ikut di dalam snapshot utama yang dimuat aplikasi setiap kali dibuka,
  padahal konsumennya hanya tab Diagnostik. Usulannya: blok itu diterbitkan
  sebagai berkas pendamping terpisah; Diagnostik membacanya dari sana dengan
  pesan jujur bila berkas gagal terbit.
- **Kenapa diusulkan:** blok tes = **296.773 byte = 39,5% snapshot**.
  Mengeluarkannya memangkas snapshot **751.698 → ±454.900 byte** — muatan
  aplikasi lebih ringan setiap sinkron dan setiap buka, tanpa satu pun angka
  kesehatan berubah.
- **Pilihan:** ya/tidak — pindahkan blok tes ke berkas pendamping.
- **Rekomendasi Orchestrator + Data Ingestion:** setujui — ini pemangkasan
  terbesar yang tersedia, dan sekaligus jalan keluar yang disarankan untuk
  SI-28e (lihat di bawah).
- **Upaya:** sedang. **Menyentuh:** kontrak sajian Diagnostik Space (tab
  Diagnostik membaca dari tempat baru; tampilannya tidak berubah).
- **Bila ditunda/ditolak:** snapshot tetap ±752 KB; tidak ada yang rusak.

### SI-28(e) — Hapus duplikat di dalam blok tes (berpasangan dengan SI-29)
*Pemilik: Orchestrator (atas nama Data Ingestion). Berhenti pada ronde
D140-G; bundel MSG-GBG-20261203-034.*

- **Ini tentang apa:** Sisa satu sub-butir paket optimasi: di dalam blok tes
  ada salinan `syncLog` + `completenessSummary` + `monthlyAggregates` yang
  sebenarnya sudah ada di tingkat atas snapshot (duplikat ±13,6 KB).
- **Kenapa naik ke user:** sesudah ditelusuri, server Space **membaca**
  `pipelineTests.syncLog` pada jalur muat-hasil sinkron dan
  `pipelineTests.completenessSummary` sebagai sumber cadangan Diagnostik —
  menghapusnya dari pipeline saja akan memutus jalur itu. Jadi ini bukan lagi
  urusan pipeline murni. Penghematannya pun kecil: **±13,6 KB (1,8%
  snapshot)** — tidak mendesak.
- **Pilihan (persis rumusan MSG-GBG-20261203-034):**
  - **(i)** Batalkan (e) dan tangani ukuran blok tes lewat SI-29 sekalian.
  - **(ii)** Setujui perubahan kontrak sajian dengan ronde Space pendamping
    oleh Frontend QA.
- **Rekomendasi pemilik:** **(i)** — SI-29 menyelesaikan akar masalahnya
  (seluruh blok tes keluar dari snapshot), jadi penghapusan duplikat 13,6 KB
  tidak perlu ronde tersendiri.
- **Upaya:** (e) sendiri kecil; pasangan SI-29 sedang. **Menyentuh:** kontrak
  sajian Space bila memilih (ii).
- **Bila ditunda:** duplikat 13,6 KB tetap ada; tidak ada dampak fungsi.

### SI-30 — Ringkas seri grafik detail aktivitas
*Pemilik: Orchestrator + Data Ingestion.*

- **Ini tentang apa:** Blok detail aktivitas adalah potongan snapshot kedua
  terbesar: **253.925 byte, dan 86,5%-nya (219.722 byte) adalah seri titik
  grafik** per aktivitas.
- **Kenapa diusulkan:** dua jalan memangkasnya: turunkan resolusi seri (mis.
  1 titik per 5 detik), atau pindah seri penuh ke berkas per-aktivitas yang
  dimuat hanya saat halaman detail dibuka — blok turun ke ±60–100 ribu byte
  (perkiraan jujur). Catatan terukur pendamping yang penting: snapshot yang
  sama bila dikompresi gzip hanya **116.378 byte (−84,5%)** — bila jalur
  sajian mendukung kompresi, itu jalan yang jauh lebih murah daripada
  mengubah resolusi grafik.
- **Pilihan:** ya/tidak, dan bila ya: kompresi dulu / berkas per-aktivitas /
  turun resolusi.
- **Rekomendasi Orchestrator + Data Ingestion:** putuskan **kompresi dulu**
  (paling murah, nol perubahan tampilan); bila jalur sajian ternyata tidak
  mendukung, pilih berkas per-aktivitas (kesetiaan grafik utuh) daripada
  menurunkan resolusi.
- **Upaya:** sedang–besar. **Menyentuh:** janji tampilan grafik detail —
  khusus pada pilihan turun-resolusi (karena itu gerbang manusia).
- **Bila ditunda/ditolak:** snapshot tetap membawa seri penuh; grafik detail
  tetap sehalus sekarang.

---

## Peta keterkaitan

| Pasangan | Hubungan |
|---|---|
| SI-28(e) ↔ SI-29 | Satu masalah (ukuran blok tes). Rekomendasi: putuskan bersama — SI-29 disetujui membuat SI-28(e) gugur lewat pilihan (i). |
| SI-19 ↔ blok Kesiapan | SI-19 mengubah rumus/label blok Kesiapan yang tampil tiap pagi; penjepit z-nya menyentuh komponen yang dihitung dari baseline (blok baselines tidak berubah). |
| SI-16 ↔ SI-22 | Jembatan dua model hutang di SI-22 bisa disatukan presentasinya lewat SI-16; mengerjakan keduanya satu ronde memberi satu cerita angka hutang. |
| SI-18 → SI-26 | SI-26 bergantung pada gerbang kelayakan per malam dari SI-18. SI-18 ditunda → SI-26 ikut tertunda. |
| SI-29 ↔ SI-30 | Sama-sama memangkas snapshot (39,5% + seri detail); independen, tetapi bila keduanya disetujui, urutan SI-29 dulu (lebih besar, tanpa menyentuh tampilan). |

---

## Arsip pesan protokol ronde ini

### MSG-GBG-20261203-036 · DECISION_NEEDED · research-development (penghimpun, atas nama computation, ai-engineer-insight, orchestrator, data-ingestion) → human-gate/user
Bahan bahasan seluruh sisa bundel keputusan selesai disusun:
`docs/research/BAHAN_KEPUTUSAN_BUNDEL_2026-12-03.md` — memuat SI-15, SI-16,
SI-18, SI-19 (tiga pilihan + penjepit z dieja persis dari registri), SI-21,
SI-22, SI-26, SI-27, SI-28(e), SI-29, SI-30, SI-31, masing-masing dengan
masalah berangka, pilihan, rekomendasi pemilik, kelas upaya, dan konsekuensi
penundaan; dikelompokkan (A) angka/tampilan harian, (B) fitur baru,
(C) teknis internal; keterkaitan SI-28e↔SI-29, SI-16↔SI-22, SI-18→SI-26
ditandai. Pesan ini menautkan bahan tersebut ke bundel DECISION_NEEDED
MSG-GBG-20261203-028 (riset menyeluruh D139-G) dan MSG-GBG-20261203-034
(SI-28e, D140-G). Tidak ada status persetujuan yang berubah; keputusan tetap
di tangan user per butir.
