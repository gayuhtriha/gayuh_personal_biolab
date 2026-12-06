# Audit AI-04 — Rancangan Cek Silang, Penelusuran & Sumber Luar Chat AI

**Tanggal:** 2 Desember 2026 (WIB)
**Peran penulis:** verification-gate + research-development (protokol
`docs/SISTEM_MULTIAGEN.md`)
**Wilayah:** salinan `~/workspace/garmin_base_graph/` saja. Produksi tidak
disentuh. Dokumen ini RANCANGAN — tidak ada kode live yang diubah.
**Skrip pendamping (read-only, hanya membaca snapshot):**
`docs/research/audit_ai_cek_angka_contoh.py`
**Temuan yang dijawab:** A-35 di `docs/research/AUDIT_ALGORITMA_2026-12-02.md`
— penjagaan jawaban AI saat ini berhenti di teks aturan
(`ai_guardrails.py` menerbitkan teks + fungsi statistik
`cukup_sampel`/`status_sampel`/`saring_perancu`, tetapi fungsi pemeriksa itu
tidak dipanggil di jalur jawaban dan tidak ada pemeriksaan setelah jawaban
jadi). Rancangan ini menutup celah itu tanpa melanggar anchor A5 dan A7.

---

## Ringkasan untuk pembaca awam

Hari ini, aturan "AI tidak boleh mengarang angka" hanya berupa tulisan yang
diberikan ke AI sebelum menjawab. Tidak ada yang memeriksa jawaban setelah
jadi. Rancangan ini menambah tiga hal:

1. **Pemeriksa angka setelah jawaban jadi.** Setiap angka di jawaban dibaca
   oleh program kecil yang deterministik (bukan AI kedua), lalu dicocokkan
   dengan data yang memang dipakai sebagai bahan jawaban. Hasilnya per angka:
   **cocok**, **melenceng** (ada datanya tapi angkanya beda), atau **tidak
   dapat dipastikan dari data**. Angka yang melenceng dikoreksi ke angka data
   yang benar atau klaimnya diblokir; angka yang tidak dapat dipastikan wajib
   diberi label jujur. Contoh kerjanya sudah dijalankan terhadap snapshot
   nyata dan berhasil (Bagian 1.5).
2. **Jejak sumber yang menempel di tiap jawaban.** Satu catatan kecil
   (sekitar 200–300 byte) yang menyatakan: data diambil dari blok apa, per
   tanggal berapa, apakah riwayat penuh (Lapis 3) dipakai, dan versi
   aturannya. Pengguna bisa membuka catatan ini untuk memeriksa sendiri.
3. **Aturan menyebut sumber luar (paper).** Jawaban boleh menyebut penelitian
   hanya dari pustaka proyek yang sudah terverifikasi (P01–P23), dengan
   format yang selalu menandai "ini di luar data Garmin Anda". Di luar
   pustaka itu, jawaban wajib mengaku "di luar pustaka proyek" dan tidak
   boleh mengarang sitasi.

Pemeriksaan keamanan rancangan ini terhadap aturan kerahasiaan dan lantai
faktual ada di Bagian 4. Hasil pentingnya: **tidak ditemukan pola kredensial
di satu pun blok snapshot yang menjadi bahan chat** (rincian per blok di
Bagian 4.1), dan pemeriksa yang dirancang berjalan sepenuhnya di mesin lokal
atas teks jawaban + data yang sudah ada — tanpa panggilan jaringan dan tanpa
model tambahan, dengan waktu ukur di bawah 1 milidetik per jawaban.

---

## Bagian 1 — Pemeriksa Angka Pasca-Jawaban

### 1.1 Prinsip

- Pemeriksa adalah **kode deterministik di sisi server/Space**, berjalan
  setelah model menghasilkan draf jawaban dan **sebelum jawaban tampil**.
  Ia bukan panggilan model kedua: tidak ada penilaian bebas, hanya
  pencocokan angka.
- Pemeriksa membaca **teks jawaban + bukti yang sama dengan yang diberikan
  ke model** (blok snapshot terpilih router, dan hasil query Lapis 3 bila
  router menjalankannya). Ia tidak membuka sumber baru atas inisiatifnya
  sendiri pada versi 1 (alasan kecepatan dan keamanan di Bagian 4.3).
- Posisi di pipeline pertanyaan AI: di node `tool-ai-guardrails`, sebagai
  sub-langkah baru setelah draf diterima — persis peran VERIFIER yang sudah
  ditulis di dokumen agen `ai-chat-guardrails`, yang hari ini belum punya
  implementasi pemeriksaan hasil (A-35).

### 1.2 Algoritme (lima langkah)

**Langkah 1 — Potong per klausa, ekstrak angka + tanggal.**
Teks jawaban dipotong per klausa (pemisah: koma yang *tidak* diikuti digit —
koma desimal Indonesia seperti "4,45" bukan pemisah — titik koma, dan
" dan "). Dari tiap klausa diekstrak:
- angka dengan parsing format Indonesia: titik = pemisah ribuan
  ("11.202" → 11202; "15.000" → 15000), koma = desimal ("4,45" → 4,45);
- tanggal eksplisit dalam klausa yang sama, dalam bentuk ISO
  ("2026-12-01") maupun nama bulan Indonesia ("1 Desember 2026"), baik
  sebelum maupun sesudah angka ("1,4 jam pada 11 November 2026");
- tanggal relatif ("hari ini", "kemarin", "semalam") diterjemahkan terhadap
  `generatedForDate` snapshot terbit — bukan terhadap jam dinding server;
- klausa tanpa tanggal mewarisi tanggal kalimatnya; **klaim lab/MCU tidak
  pernah mewarisi tanggal** (dinilai terhadap `healthRecords`, lihat
  Langkah 4).

**Langkah 2 — Tempelkan angka ke metrik.**
Di klausa yang sama, kata kunci metrik yang **terdekat sebelum angka** yang
menang; frasa spesifik mengalahkan kata umum di dalamnya ("skor tidur"
mengalahkan "tidur"). Leksikon awal (selaras nama field snapshot): HRV,
detak jantung istirahat/RHR, langkah, tidur (jam), skor tidur, stres,
Body Battery terakhir/maks, respirasi tidur/bangun, jarak (km), durasi
(menit/jam), ACWR, hutang tidur, detak rata-rata/maks aktivitas, dan nama
parameter lab dari daftar kata kunci medis guardrails yang sudah ada.
Angka tanpa kata kunci metrik dan tanpa satuan yang dikenal **tidak
divonis cocok** — ia masuk kelompok tak tertelusur ringan (Langkah 5),
kecuali angka yang jelas bukan klaim data (daftar pengecualian: tahun
kalender, hitungan jendela seperti "7 hari terakhir", nomor urut, versi).

**Langkah 3 — Bangun indeks bukti dari daftar putih blok.**
Sekali per snapshot terbit (bukan per pertanyaan), pemeriksa membangun
indeks `(metrik, tanggal) → (nilai, nama blok, jalur field)` dari blok yang
sah menjadi konteks chat saja:

| Sumber indeks | Isi yang diindeks |
|---|---|
| `days` (Lapis 1) | Semua metrik harian 14 hari, apa adanya |
| `atAGlance` | Nilai hari target (tanggal `atAGlance.date`) |
| `monthlyAggregates` (Lapis 2) | Nilai tengah + rentang per bulan, dengan tanggal asal min/maksnya |
| `layers.allTimeRecords` | Rekor sepanjang data + tanggal asalnya |
| `baselines.metrik` | Nilai tengah kebiasaan, rentang normal, nilai hari target |
| `insights.averages` | Rata-rata periode 14 hari (ditandai sebagai rata-rata, bukan nilai harian) |
| `fiturGelombang1` | Nilai + nilai tengah + skor deviasi F01, hutang F03, panel F05 |
| `wawasanAtAGlance.item[].angkaKunci` | Angka kunci wawasan yang sudah diterbitkan pipeline |
| `physicalStrainNeuralRecovery` | ACWR, hutang tidur sederhana, label pola |
| `sportsSummary7d` + `activities` | Jumlah sesi, menit, km, detak per aktivitas |
| `healthRecords.records` | Nilai lab/MCU yang tercatat saja |
| `dailyHistoryCompact` | Indeks ringkas riwayat (HRV, RHR, tidur, skor tidur, stres per tanggal sejak 2026-10-01) |
| Hasil query Lapis 3 router | Angka + tanggal asal dari `query_history.py` untuk pertanyaan itu |

Konversi turunan yang diizinkan, dinyatakan terbuka dan hanya ini:
detik tidur → jam (÷3600), meter → km (÷1000), detik durasi → menit/jam,
proporsi → persen (×100). Tidak ada konversi lain; angka jawaban yang
membutuhkan konversi di luar daftar ini divonis tak tertelusur, bukan
ditebak konversinya.

**Langkah 4 — Jalur Lapis 3 untuk tanggal di luar jendela.**
Bila klausa menyebut tanggal di luar jendela `days` (di snapshot saat ini:
di luar 2026-11-18 s/d 2026-12-01) atau klaim berbentuk rekor/bulanan/
tahunan:
- Bila router sudah menjalankan query Lapis 3 untuk pertanyaan itu,
  pemeriksa memakai **hasil yang sama** (objek hasil router diteruskan ke
  pemeriksa — tidak ada query ulang).
- Bila router belum menjalankannya, pemeriksa versi 1 **tidak** memicu
  query sendiri: angka itu divonis tak tertelusur dan wajib berlabel.
  Ini disengaja: pemeriksa tidak boleh menjadi jalan pintas yang melewati
  router deterministik (aturan keras pipeline pertanyaan AI), dan tidak
  boleh menambah buka-tutup basis data per angka.
- Pengecualian yang sudah tersedia tanpa query: tanggal lama yang tercakup
  `dailyHistoryCompact` dan `layers.allTimeRecords` tetap dapat divonis
  dari indeks Langkah 3 — dengan cakupan jujur: indeks ringkas itu hanya
  memuat HRV, RHR, tidur, skor tidur, dan stres. Klaim tanggal lama untuk
  metrik di luar lima itu (mis. Body Battery terakhir, respirasi, langkah
  per tanggal lama) tetap tak tertelusur di versi 1 sampai jembatan
  Lapis 3 penuh (A-29) dipulihkan; di `query_history.py` pun daftar putih
  metriknya memuat `body_battery_max`, bukan Body Battery *terakhir* —
  jadi keterbatasan ini dinyatakan apa adanya, bukan ditutup-tutupi.

**Langkah 5 — Vonis per angka.**
Untuk tiap angka yang tertempel ke metrik + tanggal:

| Vonis | Syarat |
|---|---|
| **cocok** | Ada entri indeks untuk metrik+tanggal itu dan selisih angka jawaban terhadap nilai indeks ≤ toleransi pembulatan (Bagian 1.3) |
| **melenceng** | Ada entri indeks untuk metrik+tanggal itu, tetapi selisihnya > toleransi |
| **tak tertelusur** | Tidak ada entri indeks: tanggal tanpa data, metrik tidak dikenal pemeriksa, angka lab saat `healthRecords` kosong, atau metrik yang tidak diekspos API (mis. skor Training Readiness, VO2max — keduanya memang tidak ada di snapshot) |

Klaim rentang ("rentang normal 76–93 ms") diperiksa sebagai dua angka
terpisah terhadap dua ujung rentang indeks. Klaim hitungan turunan lisan
("naik 5 dari kemarin") di versi 1 divonis tak tertelusur **kecuali**
pemeriksa dapat menghitung ulang hitungan itu dari dua angka yang sama-sama
tertelusur (hitung ulang deterministik oleh pemeriksa, bukan penilaian
model).

### 1.3 Toleransi pembulatan (dinyatakan, tidak dinegosiasikan per jawaban)

Toleransi diturunkan dari cara angka ditulis penulis jawaban, bukan dari
besar angkanya:

| Bentuk tulisan jawaban | Toleransi |
|---|---|
| Bilangan bulat ("95", "11.202") | ±0,5 (pembulatan ke bulat terdekat) |
| Satu desimal ("4,5 jam") | ±0,05 |
| Dua desimal ("66,85 jam", "0,16") | ±0,005 |
| Durasi tidur dari detik → jam | toleransi desimal di atas + 0,01 |
| Persen dari proporsi snapshot | toleransi desimal di atas, minimal ±0,5 poin persen |
| Jarak km dari meter snapshot | toleransi desimal di atas (meter sudah presisi) |

Kata peragu ("sekitar", "kurang lebih", "kira-kira") **tidak** memperlebar
toleransi — kalau bisa diperlebar oleh kata, lantai faktual punya celah
yang bisa dipakai untuk menyelipkan angka karangan. Angka di luar
toleransi tetap melenceng, sehalus apa pun kata pengantarnya.

### 1.4 Tindakan per vonis (selaras mandat ai-chat-guardrails)

Mandat agen `ai-chat-guardrails` (dokumen agen bagian b butir 4 dan h):
jawaban yang gagal lantai faktual **dikoreksi atau diblokir**, bukan
ditampilkan apa adanya; tidak ada negosiasi ulang dengan model dalam
pertanyaan yang sama. Rancangan tindakan deterministiknya:

| Vonis | Tindakan |
|---|---|
| cocok | Tampil apa adanya; tercatat di jejak sumber (Bagian 2) |
| melenceng, acuan tunggal dan jelas (satu metrik + satu tanggal, nilai berupa angka Garmin biasa) | **Koreksi deterministik**: token angka diganti nilai indeks, diformat Indonesia (ribuan titik, desimal koma). Kalimat lain tidak diubah. Koreksi tercatat di jejak sumber (jumlah koreksi) — tidak disembunyikan |
| melenceng, tetapi koreksi tidak aman: acuan ambigu (lebih dari satu kandidat), angka adalah klaim rekor/label ("tertinggi", "terburuk"), atau angka lab/MCU | **Klausa diblokir**: klausa itu tidak ditampilkan; diganti pernyataan jujur sesuai konteks ("belum tercatat" untuk lab; "tidak dapat dipastikan dari data" untuk lainnya) |
| tak tertelusur (bukan lab) | Klausa boleh tampil hanya dengan label wajib menempel: **"tidak dapat dipastikan dari data"**. Bila klausa itu inti jawaban, jawaban ditahan dan diganti pengakuan jujur bahwa datanya tidak ada |
| tak tertelusur khusus lab/MCU saat `healthRecords` kosong | **Diblokir selalu** (A7): klausa diganti pernyataan bahwa nilai itu **belum tercatat**. Label saja tidak cukup untuk angka lab |
| tak tertelusur khusus metrik tak diekspos API (Training Readiness, VO2max) | **Diblokir**: diganti pernyataan metrik tidak tersedia dari Garmin |
| Pemeriksa sendiri gagal jalan (pengecualian teknis) | **Gagal-tertutup**: klausa berangka ditahan dengan label "tidak dapat dipastikan dari data"; klausa tanpa angka tetap tampil. Tidak pernah gagal-terbuka |

Seluruh jawaban: bila ada ≥1 blokir, jejak sumber mencatatnya; pola blokir
yang berulang dilaporkan ke `diagnostics-supervisor` sebagai calon risiko
Goodhart (sesuai jalur eskalasi dokumen agen ai-chat-guardrails).

### 1.5 Contoh kerja (sudah dijalankan terhadap snapshot nyata)

Skrip `audit_ai_cek_angka_contoh.py` menerapkan Langkah 1–5 dalam bentuk
prototipe (indeks dari `days` + `dailyHistoryCompact` +
`layers.allTimeRecords` + aturan lab `healthRecords`; 346 entri indeks dari
snapshot `asOf 2026-12-01T21:29:40+07:00`, jendela days 2026-11-18 s/d
2026-12-01). Tiga kalimat berikut adalah **CONTOH karangan untuk
demonstrasi — bukan jawaban chat nyata**:

- **CONTOH 1:** "Pada 1 Desember 2026, HRV semalam Anda 95 ms, detak
  jantung istirahat 47 bpm, dan tidur 4,45 jam dengan skor tidur 56."
- **CONTOH 2:** "Pada 1 Desember 2026, langkah Anda mencapai 15.000
  langkah dan Body Battery terakhir Anda 80."
- **CONTOH 3:** "Tidur terpendek Anda adalah 1,4 jam pada 11 November
  2026, dan kolesterol total Anda 210 mg/dL."

Hasil menjalankan skrip (dikutip apa adanya dari keluaran skrip):

| Kalimat | Angka | Metrik + tanggal | Vonis | Bukti di snapshot |
|---|---|---|---|---|
| CONTOH 1 | 95 | HRV, 2026-12-01 | cocok | 95 di blok `days` (selisih 0 ≤ 0,5) |
| CONTOH 1 | 47 | RHR, 2026-12-01 | cocok | 47 di blok `days` (selisih 0) |
| CONTOH 1 | 4,45 | tidur, 2026-12-01 | cocok | 16020 detik ÷ 3600 = 4,45 jam di blok `days` (selisih 0 ≤ 0,015) |
| CONTOH 1 | 56 | skor tidur, 2026-12-01 | cocok | 56 di blok `days` (selisih 0) |
| CONTOH 2 | 15.000 | langkah, 2026-12-01 | melenceng | acuan 11.202 di blok `days` (selisih 3.798 > 0,5) → tindakan: koreksi deterministik menjadi "11.202" |
| CONTOH 2 | 80 | Body Battery terakhir, 2026-12-01 | melenceng | acuan 5 di blok `days` (selisih 75) → tindakan: koreksi deterministik menjadi "5" |
| CONTOH 3 | 1,4 | tidur, 2026-11-11 (di luar jendela days) | cocok | 1,4 di `dailyHistoryCompact`; konsisten dengan rekor "Tidur terpendek 1,39 jam, 2026-11-11" di `layers.allTimeRecords` (selisih 0,01 ≤ 0,06) |
| CONTOH 3 | 210 | kolesterol | tak tertelusur | `healthRecords` kosong → tindakan: klausa diblokir, diganti "belum tercatat" (A7) |

Ringkasan skrip: **5 cocok, 2 melenceng, 1 tak tertelusur dari 8 angka.**
Dua pelajaran desain yang muncul justru dari kegagalan awal prototipe dan
sudah diperbaiki di skrip (dicatat agar tidak hilang): (1) penempelan
metrik harus memakai kata kunci *terdekat* per klausa — versi awal salah
menempelkan "tidur 4,45 jam" ke RHR karena satu kalimat memuat "detak
jantung istirahat"; (2) koma desimal tidak boleh dianggap pemisah klausa,
dan frasa "skor tidur" harus menang atas kata "tidur" di dalamnya.

### 1.6 Kelayakan dan batas jujur pemeriksa

**Layak.** Alasannya terukur: indeks bukti dari satu snapshot terbangun
dalam ±1,0 milidetik (346 entri pada cakupan prototipe); pemeriksaan
3 kalimat / 8 angka rata-rata **0,17 milidetik** per putaran (200 kali
pengulangan terukur di mesin ini). Tidak ada panggilan jaringan dan tidak
ada panggilan model. Batas yang diakui terbuka:

- Pemeriksa hanya menilai **angka yang tertempel ke metrik + tanggal**.
  Klaim tanpa angka (label status, kata sifat seperti "membaik") di luar
  jangkauan versi 1 — itu pekerjaan leksikon label terpisah, bukan alasan
  menunda pemeriksa angka.
- Jawaban yang menulis angka dengan kata ("lima jam") tidak tertangkap
  regex angka versi 1; mitigasinya aturan gaya jawaban (angka data ditulis
  sebagai digit — sudah sejalan format angka Indonesia di A8) dan vonis
  tak tertelusur tidak pernah diberikan pada teks tanpa angka, jadi celah
  ini terlihat, bukan tersembunyi.
- Cakupan tanggal lama terbatas pada lima metrik indeks ringkas sampai
  jembatan Lapis 3 (A-29) dipulihkan (Bagian 1.2 Langkah 4).
...[truncated 17919 chars]

---

## Bagian 2 — Jejak Sumber per Jawaban

### 2.1 Bentuk

Dua lapis, satu sumber data:

**(a) Baris manusiawi** (yang ditampilkan, terlipat di bawah jawaban,
Bahasa Indonesia awam):

> Sumber: blok days + monthlyAggregates (snapshot 1 Des 2026 pukul 21.29
> WIB) · 4 angka diperiksa, semua cocok · tanpa Lapis 3 · pagar:
> aiGuardrails versi snapshot.

Bila ada koreksi/blokir/label, baris itu menyebutkannya dengan kata biasa:
"… · 6 angka diperiksa: 4 cocok, 1 dikoreksi ke data, 1 tidak dapat
dipastikan dari data · Lapis 3 dipakai (tren tidur 11 Nov 2026) · …".

**(b) Rekaman mesin** (JSON padat, disimpan sebagai metadata jawaban di
basis data Space salinan — bukan bagian dari teks yang dikirim balik ke
model):

```json
{"v":1,"asOf":"2026-12-01T21:29:40+07:00","blok":["days","monthlyAggregates"],"lapis3":null,"cek":{"n":4,"cocok":4,"melenceng":0,"takTertelusur":0},"guard":"aiGuardrails@snapshot D48/D50/D51"}
```

Dengan Lapis 3, field `lapis3` berisi fungsi daftar putih + parameter
ringkasnya, mis. `{"fungsi":"tren_metrik","metrik":"sleep_hours","tanggal":["2026-11-11"]}`
— **bukan** SQL mentah (query_history memang tidak menerima SQL mentah)
dan bukan baris basis data.

Field wajib: versi format (`v`), `asOf` snapshot terbit yang dipakai,
daftar nama blok konteks, daftar tanggal sumber angka yang tertelusur,
status Lapis 3 (tidak dipakai / fungsi + parameter), ringkasan vonis
(jumlah diperiksa / cocok / dikoreksi / diblokir / berlabel), dan versi
guardrails. Versi guardrails dinyatakan sebagai penanda blok
`aiGuardrails` pada snapshot itu (`aiGuardrails@<asOf>`, merujuk isi
D48/D50/D51) ditambah versi pemeriksa (`cek-angka v1`) — blok snapshot
saat ini memang tidak memuat nomor versi guardrails tersendiri, jadi
`asOf` adalah penanda versi yang jujur dan tersedia.

### 2.2 Ukuran (diukur, bukan dikira)

Diukur dari contoh nyata di atas sebagai JSON padat UTF-8:

| Varian | Ukuran |
|---|---|
| Tanpa Lapis 3, 3 blok | **204 byte** |
| Dengan Lapis 3 (fungsi + 1 tanggal), 5 blok | **295 byte** |
| Baris manusiawi | ±151 karakter (±160 byte) |
| Perkiraan kasus besar (6 blok, 3 tanggal sumber, Lapis 3) | ≤ ±450 byte |

Artinya: per jawaban tambahannya **di bawah 0,5 KB**. Untuk riwayat
10 giliran, total metadata jejak ±2–4,5 KB di penyimpanan Space — dan
**0 token tambahan ke model**, karena jejak disimpan sebagai metadata dan
tidak disuntikkan balik ke konteks percakapan (keputusan disengaja:
jejak adalah alat periksa pengguna dan auditor, bukan bahan yang perlu
dibaca model; menyuntikkannya balik hanya membesarkan konteks dan
mengajari model pola label, risiko Goodhart yang dipantau outer loop).

---

## Bagian 3 — Sumber Luar: Peta Topik ke Pustaka Paper

### 3.1 Peta topik pertanyaan umum → paper terverifikasi

Pemetaan hanya dari judul/topik paper sebagaimana tercatat di
`docs/research/PAPER_RESEARCH_2026.md` (P01–P23, semuanya terverifikasi
sumber primer di dokumen itu) dan kolom kelayakannya. Tidak ada isi paper
yang dikarang di peta ini.

| Topik pertanyaan chat | Paper utama | Paper pendukung | Batas jujur yang wajib ikut |
|---|---|---|---|
| HRV & kesiapan | P01 (validasi HRV malam wearable, 2025), P02 (tinjauan nilai acuan HRV, 2025), P03 (latihan terpandu HRV, 2021, fondasional) | P12 (evaluasi skor kesiapan komposit, 2025), P22 (pemantauan HRV kondisi bebas, 2024) | Tidak ada norma populasi yang sah (P02) → hanya tren terhadap kebiasaan sendiri; ketelitian alat terbatas (P01); skor Training Readiness tetap "tidak tersedia" (A7) |
| Tidur & keteraturan | P04 (keteraturan tidur vs durasi, 2024), P05 (riwayat tidur & hutang yang meluruh lambat, 2024), P06 (keteraturan dari wearable & kesehatan mental, 2026) | P15 (data tidur wearable & stres, 2024) | Yang ditampilkan proyek adalah *proksi* keteraturan, bukan SRI persis (P04); angka risiko paper tidak boleh dijadikan risiko pribadi; dilarang menyimpulkan kesehatan mental dari keteraturan tidur (P06) |
| Beban latihan / ACWR | P07 (meta-analisis ACWR & risiko cedera, 2025), P09 (meta-analisis multilevel ACWR olahraga tim, 2026) | P08 (metrik beban dari session-RPE, 2024), P03 | Pita 0,8–1,3 adalah asosiasi literatur, bukan ambang aman pribadi (P07/P09); P08 berbasis RPE yang tidak dikumpulkan proyek → hanya konteks metode, bukan klaim berlaku |
| Respirasi & tanda sakit | P11 (deteksi pra-gejala dari smartwatch, 2020, fondasional), P23 (pemodelan deviasi baseline personal, 2026) | P10 (validasi deteksi infeksi pernapasan, 2024), P22 | Penanda hanya boleh bernama "deviasi dari kebiasaan Anda", tidak pernah label penyakit (P10/P23); P10 butuh label kejadian sakit yang belum dikumpulkan proyek |
| Body Battery | P12 (evaluasi skor komposit termasuk Body Battery, 2025), P13 (data sensor pasif vs laporan diri, 2025) | — | Wajib label: skor komposit Garmin, rumus tidak diterbitkan, belum tervalidasi sebagai skor (P12); bukan pengukur rasa lelah yang dirasakan (P13) |
| Stres | P13, P15 (data tidur wearable & stres yang dirasakan, 2024) | P14 (HRV & ritme sirkadian untuk penilaian stres, 2025) — **hanya sebagai peringatan metode** | Skor stres Garmin bukan pengukur stres psikologis (P13); metode persis P14 berstatus TIDAK BISA JUJUR di dokumen pustaka → tidak boleh dipakai mendukung klaim ketepatan penilaian stres |
| Lari (termasuk biomekanik) | P16 (kadens lari & pencegahan cedera, 2025), P17 (reliabilitas alat lari trail, 2024), P18 (validasi Garmin HRM-Pro untuk parameter lari, 2025) | P03, P07 | Semua perbandingan hanya sah antar-sesi dengan alat yang sama dan terhadap kebiasaan sendiri (P17/P18); jangan mengejar angka kadens mutlak orang lain (P16) |
| Tenis | P19 (profil pemulihan & tuntutan fisik tenis, 2024) | P20 (wearable pada pemain tenis, 2025) — bersyarat; P21 (beban fisiologis & kinematika servis, 2025) — **hanya sebagai batas** | P19 hanya bagian detak/HRV yang dapat dipakai proyek; P20 butuh data baru (skala stres subjektif); P21 berstatus TIDAK BISA JUJUR → tidak ada klaim teknik servis dari data jam, titik |

### 3.2 Aturan sitasi

1. **Angka pribadi tidak pernah disitasi ke paper.** Angka Garmin/MCU
   pengguna hanya bersumber dari konteks terbit/query (lantai A7). Paper
   hanya boleh menopang kalimat pengetahuan umum (cara kerja, alasan
   kehati-hatian, konteks metode) — dan kalimat seperti itu tidak boleh
   memuat angka pribadi.
2. **Sitasi hanya bila kalimatnya benar-benar memakai temuan paper itu**,
   maksimal 2 sitasi per jawaban dan 1 per kalimat. Menyebut paper sebagai
   hiasan otoritas dilarang.
3. **Format sebutan tetap** (di dalam teks, ringkas):
   `(Sumber luar, di luar data Garmin Anda: <Penulis utama> dkk., <tahun> — "<judul persis>" · pustaka proyek <Pxx>)`
   Contoh: `(Sumber luar, di luar data Garmin Anda: Düking dkk., 2021 — "Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis" · pustaka proyek P03)`.
   Penanda "di luar data Garmin Anda" tidak boleh disingkat atau
   dihilangkan — itulah pemisah lantai faktual antara data pengguna dan
   pengetahuan luar, sejalan dengan prinsip `TEKS_EKSPLORASI_EKSTERNAL`
   yang sudah diterbitkan guardrails.
4. **Status kelayakan ikut mengikat sitasi.** Paper berstatus
   TIDAK BISA JUJUR (metode P14; P21) tidak boleh menopang klaim positif
   apa pun — hanya boleh disebut untuk menjelaskan mengapa sesuatu *tidak*
   dilakukan/dinilai. Paper BUTUH DATA BARU (P08, P10, P20) wajib membawa
   catatan syaratnya bila disebut. Lima item di daftar "Tidak
   Terverifikasi" pada dokumen pustaka **dilarang disitasi dalam bentuk
   apa pun**.
5. **Topik di luar pustaka:** jawaban wajib memakai label jujur
   **"di luar pustaka proyek"** untuk bagian pengetahuan umumnya, tanpa
   nama penulis, tanpa tahun, tanpa judul — sitasi karangan adalah
   pelanggaran lantai faktual yang sama beratnya dengan angka karangan.
   Saran umum tetap boleh diberikan sesuai persona guardrails, tetapi
   tidak boleh dibungkus format sitasi Bagian 3.2 butir 3.
6. **Syarat sumber baru masuk pustaka** (meniru protokol verifikasi
   dokumen pustaka yang sudah berjalan): (a) halaman sumber primer dibuka
   dan dibaca — PubMed, PMC, atau penerbit jurnal; ringkasan pihak ketiga
   tidak cukup; (b) judul persis, penulis utama, tahun, jurnal, dan URL
   dicatat; (c) temuan inti hanya dari abstrak/teks yang benar-benar
   terbaca; (d) kelayakan dinilai terhadap field data nyata pipeline
   (BISA SEKARANG / BUTUH DATA BARU / TIDAK BISA JUJUR); (e) yang gagal
   salah satu langkah masuk daftar "Tidak Terverifikasi" dan tidak boleh
   dipakai; (f) penambahan ke pustaka diusulkan research-development ke
   diagnostics-supervisor, dan menjadi DECISION_NEEDED ke Human Gate bila
   hendak dijadikan dasar fitur atau teks guardrails.


---

## Bagian 4 — Audit Keamanan Rancangan terhadap A5 dan A7

### 4.1 Pemeriksaan pola kredensial pada snapshot saat ini

Metode: snapshot terbit saat ini (`asOf 2026-12-01T21:29:40+07:00`)
dipindai per blok untuk pola kata generik `api_key`, `apikey`, `token`,
`secret`, `password` (termasuk varian nama kunci dan kemunculan di teks).
Sesuai aturan laporan keamanan proyek, yang dilaporkan hanya
**ADA/TIDAK + nama blok** — tidak ada nilai yang dicetak.

| Blok | Hasil |
|---|---|
| days | TIDAK |
| atAGlance | TIDAK |
| activities | TIDAK |
| activityDetails | TIDAK |
| monthlyAggregates | TIDAK |
| layers | TIDAK |
| insights | TIDAK |
| baselines | TIDAK |
| aiGuardrails | TIDAK |
| healthRecords | TIDAK |
| dailyHistoryCompact | TIDAK |
| fiturGelombang1 | TIDAK |
| wawasanAtAGlance | TIDAK |
| physicalStrainNeuralRecovery | TIDAK |
| sportsSummary7d | TIDAK |
| ambientStrain | TIDAK |
| lifeEvents | TIDAK |
| completenessSummary | TIDAK |
| config | TIDAK *(ada nama field `keyExpiryDate` — hanya tanggal kedaluwarsa kunci, bukan nilai kunci; pola katanya sendiri tidak cocok dengan daftar pola di atas)* |
| followup | TIDAK |
| olahragaInfo | TIDAK |
| syncLogEndpoints | TIDAK |
| pipelineTests | **ADA — kata, bukan nilai** *(lihat catatan di bawah; blok ini BUKAN konteks chat)* |

Catatan `pipelineTests`: kemunculan polanya berada di nama/label/uraian
tes Diagnostik **K01** ("Keamanan: key dan token tidak ditemukan di
snapshot, data mentah, dan log") dan **E01** (simulasi error 401) — yaitu
teks *tentang* pemeriksaan kredensial, bukan nilai kredensial. Blok ini
adalah blok Diagnostik (A10) dan bukan konteks chat yang sah (selaras
audit AI-01), dan sub-blok `keyInfo` di dalamnya hanya memuat nama field
metadata kedaluwarsa (`expiryDate`, `daysRemaining`). Meski begitu,
rancangan ini menegaskan dua hal: (1) daftar putih blok konteks pemeriksa
(Bagian 1.2 Langkah 3) **tidak** memuat `pipelineTests`; (2) pemeriksa dan
jejak sumber tidak pernah menyalin isi blok mana pun ke log — hanya nama
blok, nama metrik, tanggal, dan vonis.

**Kesimpulan A5 atas snapshot saat ini: lolos** — tidak ada pola
kredensial di satu pun blok yang menjadi konteks chat.

### 4.2 Apakah pemeriksa / jejak sumber membuka celah baru?

| Risiko yang diperiksa | Penilaian rancangan |
|---|---|
| Angka mentah basis data bocor ke log | **Tertutup oleh desain.** Log pemeriksa hanya menyimpan: nama metrik, tanggal, vonis, nama blok asal, dan ringkasan hitungan (Bagian 2.1b). Nilai acuan dan nilai jawaban tidak ditulis ke log terpisah; keduanya sudah ada di tempat sahnya masing-masing (snapshot terbit dan riwayat chat Space). Jejak sumber tidak memuat baris basis data, tidak memuat SQL (query_history memang tanpa SQL mentah), dan tidak memuat isi blok |
| Konteks diteruskan ke pihak ketiga | **Tidak ada pihak ketiga baru.** Pemeriksa berjalan di proses Space yang sama yang sudah memegang snapshot dan draf jawaban; tidak ada panggilan jaringan, tidak ada layanan eksternal, tidak ada model kedua. Jejak sumber disimpan di basis data Space salinan yang sama dengan riwayat chat |
| Kredensial yang ditempel pengguna ke pertanyaan/jawaban ikut tercatat | **Dimitigasi.** Karena log pemeriksa tidak menyimpan teks jawaban mentah (hanya metadata vonis), teks tempelan pengguna tidak menggandakan diri ke log baru. Bila di masa depan log perlu menyimpan cuplikan, wajib lolos pindaian pola yang sama dengan Bagian 4.1 dan diganti penanda tanpa nilai. Jalur eskalasi "indikasi kredensial masuk konteks" yang sudah ada di dokumen agen ai-chat-guardrails tetap berlaku dan tidak diubah rancangan ini |
| Pemeriksa menjadi jalan melewati router / A6 | **Tertutup.** Pemeriksa tidak memicu query sendiri (Bagian 1.2 Langkah 4), tidak membaca `history.db` secara langsung, dan hanya memakai hasil query router yang sudah terjadi. Tidak ada edge baru dari pemeriksa ke `tool-query-history` atau ke basis data |
| Koreksi deterministik mengubah makna medis | **Dibatasi.** Koreksi otomatis hanya untuk angka Garmin biasa dengan acuan tunggal; angka lab/MCU, klaim rekor, dan acuan ambigu selalu diblokir, tidak pernah diganti diam-diam (Bagian 1.4). Lantai A7 utuh: lab kosong tetap "belum tercatat" di semua mode termasuk Unhinged — pemeriksa justru menegakkan lantai itu *setelah* model menjawab, menutup celah A-35 tanpa melonggarkan mode apa pun |
| Jejak sumber membocorkan data kesehatan ke tempat baru | **Tidak.** Jejak hanya memuat nama blok, tanggal, dan hitungan vonis — metadata tentang jawaban yang memang sudah tampil ke pemilik data di Space miliknya sendiri. Tidak ada nilai kesehatan di dalam jejak |

### 4.3 Kecepatan: pemeriksa tidak menyentuh jalur kritis

- Seluruh pemeriksaan adalah pencocokan teks lokal: regex atas teks
  jawaban (dibatasi: teks maks 8.000 karakter, maks 60 angka per jawaban —
  jawaban di luar batas itu diperiksa sampai batasnya dan sisanya
  berlabel tak tertelusur, bukan dibiarkan lolos) + pencarian kamus pada
  indeks yang dibangun **sekali per snapshot terbit** (±1,0 milidetik
  terukur untuk cakupan prototipe).
- Terukur pada prototipe: **0,17 milidetik** untuk memeriksa 3 kalimat /
  8 angka — tiga orde di bawah waktu jawab model mana pun; pemeriksaan
  sinkron sebelum tampil tidak terasa oleh pengguna.
- Tanpa panggilan jaringan, tanpa panggilan model, tanpa buka basis data
  per pertanyaan (hasil Lapis 3 dipakai ulang dari router). Satu-satunya
  kerja tambahan per pertanyaan adalah membaca indeks yang sudah di
  memori.

### 4.4 Keputusan yang tetap milik Human Gate

Rancangan ini tidak mengesahkan dirinya sendiri. Yang berubah perilaku
live chat (mode penegakan koreksi/blokir), penambahan metadata jejak ke
penyimpanan Space, penambahan aturan sitasi ke teks guardrails terbit,
dan pemulihan jembatan Lapis 3 penuh (A-29) semuanya adalah
DECISION_NEEDED lewat jalur Bagian 5 dokumen ini — bukan efek samping
dari dokumen audit.

---

## Bagian 5 — Rekomendasi Agen (format MSG-GBG)

### 5.1 Dari verification-gate

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI401 | REF: -
DARI: verification-gate
KE: ai-chat-guardrails
JENIS: RECOMMENDATION
TOPIK: ai:pemeriksa-angka-pasca-jawaban
PRIORITAS: tinggi
ISI: Terapkan pemeriksa angka deterministik pasca-jawaban di node tool-ai-guardrails sesuai rancangan Bagian 1 dokumen ini: ekstraksi per klausa dengan parsing format Indonesia, indeks bukti daftar putih blok konteks, toleransi pembulatan yang dinyatakan, vonis cocok/melenceng/tak tertelusur, dan tindakan koreksi deterministik untuk acuan tunggal serta blokir untuk lab/rekor/ambigu. Ini menutup A-35 tanpa panggilan model kedua.
BUKTI: Contoh kerja audit_ai_cek_angka_contoh.py terhadap snapshot asOf 2026-12-01T21:29:40+07:00: 5 cocok, 2 melenceng (tertangkap: 15.000 vs 11.202 langkah; 80 vs 5 Body Battery), 1 tak tertelusur (kolesterol 210 saat healthRecords kosong); waktu periksa 0,17 milidetik per 3 kalimat.
TINDAK LANJUT: Tanggapi terima/tolak + alasan; bila diterima, usulkan mode penegakannya sebagai DECISION_NEEDED lewat orchestrator sebelum perilaku live berubah.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI402 | REF: -
DARI: verification-gate
KE: ai-chat-guardrails
JENIS: RECOMMENDATION
TOPIK: ai:jejak-sumber-per-jawaban
PRIORITAS: normal
ISI: Lampirkan jejak sumber per jawaban sesuai Bagian 2: baris manusiawi terlipat untuk pengguna + rekaman JSON padat sebagai metadata (bukan konteks balik ke model). Field wajib: asOf snapshot, nama blok, tanggal sumber, status Lapis 3 (fungsi daftar putih + parameter), ringkasan vonis, versi guardrails aiGuardrails@<asOf> + cek-angka v1.
BUKTI: Ukuran terukur pada contoh nyata: 204 byte tanpa Lapis 3, 295 byte dengan Lapis 3, baris manusiawi ±151 karakter; perkiraan kasus besar <= ±450 byte per jawaban, 0 token tambahan ke model.
TINDAK LANJUT: Tanggapi terima/tolak + alasan; penambahan field penyimpanan Space diteruskan sebagai DECISION_NEEDED lewat orchestrator.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI403 | REF: -
DARI: verification-gate
KE: diagnostics-supervisor
JENIS: LEARNING_SHARE
TOPIK: ai:hasil-pindai-kredensial-snapshot
PRIORITAS: normal
ISI: Pindai pola kredensial generik atas snapshot terbit saat ini: semua blok konteks chat TIDAK memuat pola; satu-satunya kemunculan kata ada di blok pipelineTests (label tes K01/E01 tentang pemeriksaan kredensial itu sendiri, bukan nilai) dan blok itu bukan konteks chat. Daftar putih pemeriksa menegaskan pipelineTests tidak ikut diindeks. Log pemeriksa dirancang hanya berisi metadata vonis agar tidak menjadi permukaan bocor baru.
BUKTI: Tabel per blok di Bagian 4.1 dokumen ini; tes K01 pada snapshot yang sama berstatus PASS.
TINDAK LANJUT: Catat sebagai bukti berkala A5; usulkan pindai yang sama menjadi cek permanen berkala di Diagnostik salinan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI404 | REF: -
DARI: verification-gate
KE: orchestrator
JENIS: DECISION_NEEDED
TOPIK: ai:penegakan-pemeriksa-dan-jejak
PRIORITAS: normal
ISI: Keputusan Human Gate diminta untuk: (1) mode penegakan pemeriksa angka pada chat live salinan (koreksi deterministik + blokir sesuai Bagian 1.4, berlaku semua mode termasuk Unhinged sebagai penegakan A7, bukan pelonggaran); (2) penambahan metadata jejak sumber ke penyimpanan jawaban Space salinan; (3) batas versi 1 bahwa pemeriksa tidak memicu query Lapis 3 sendiri (klaim tanggal lama di luar lima metrik indeks ringkas berlabel tak tertelusur sampai jembatan A-29 dipulihkan).
BUKTI: Rancangan lengkap + contoh kerja terukur di dokumen ini (Bagian 1.5, 1.6, 4.3); mandat koreksi/blokir sudah tertulis di dokumen agen ai-chat-guardrails bagian b butir 4 dan h, yang belum punya implementasi (A-35).
TINDAK LANJUT: Teruskan ke human-gate untuk diputuskan; tidak ada perilaku live yang berubah sebelum keputusan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

### 5.2 Dari research-development

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI411 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: RECOMMENDATION
TOPIK: ai:peta-topik-paper-pustaka
PRIORITAS: normal
ISI: Adopsi peta topik pertanyaan chat -> paper P01-P23 di Bagian 3.1 dokumen ini sebagai satu-satunya peta sitasi chat: HRV/kesiapan P01-P03 (+P12, P22), tidur/keteraturan P04-P06 (+P15), ACWR P07+P09 (+P08 bersyarat), respirasi/sakit P11+P23 (+P10, P22), Body Battery P12+P13, stres P13+P15 (P14 hanya peringatan), lari P16-P18, tenis P19 (P20 bersyarat, P21 hanya batas). Peta hanya memakai judul/topik dan status kelayakan pustaka, tanpa mengarang isi paper.
BUKTI: docs/research/PAPER_RESEARCH_2026.md (23 paper terverifikasi sumber primer + tabel kelayakan); peta di Bagian 3.1 dokumen ini.
TINDAK LANJUT: Nilai dan teruskan sebagai PROPOSAL ke ai-chat-guardrails bila disetujui; perubahan teks guardrails terbit tetap DECISION_NEEDED.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI412 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: PROPOSAL
TOPIK: ai:aturan-sitasi-sumber-luar
PRIORITAS: normal
ISI: Terapkan aturan sitasi Bagian 3.2: angka pribadi tidak pernah disitasi ke paper; format sebutan tetap dengan penanda wajib "di luar data Garmin Anda" + penanda pustaka proyek Pxx; paper TIDAK BISA JUJUR (metode P14, P21) hanya boleh disebut sebagai batas; paper BUTUH DATA BARU (P08, P10, P20) wajib membawa catatan syarat; lima item Tidak Terverifikasi dilarang disitasi; topik di luar pustaka wajib berlabel "di luar pustaka proyek" tanpa sitasi karangan.
BUKTI: Format dan aturan di Bagian 3.2 dokumen ini; daftar Tidak Terverifikasi di PAPER_RESEARCH_2026.md; prinsip pemisahan data vs luar sudah ada di TEKS_EKSPLORASI_EKSTERNAL guardrails terbit.
TINDAK LANJUT: Tanggapi terima/tolak + alasan; bila diterima, teruskan ke ai-chat-guardrails sebagai usulan teks dan ke human-gate bila hendak mengubah teks guardrails terbit.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI413 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: PROPOSAL
TOPIK: ai:protokol-sumber-baru-pustaka
PRIORITAS: normal
ISI: Kunci protokol penerimaan sumber luar baru sebelum boleh disitasi chat: sumber primer dibuka dan dibaca (PubMed/PMC/penerbit), metadata persis dicatat, temuan hanya dari teks terbaca, kelayakan dinilai terhadap field data nyata pipeline, yang gagal masuk daftar Tidak Terverifikasi dan tidak boleh dipakai, dan pemakaian sebagai dasar fitur/teks guardrails naik DECISION_NEEDED. Protokol ini meniru persis metode verifikasi yang sudah dipakai menyusun PAPER_RESEARCH_2026.
BUKTI: Bagian Metode Riset dan Aturan Verifikasi di PAPER_RESEARCH_2026.md; rincian langkah di Bagian 3.2 butir 6 dokumen ini.
TINDAK LANJUT: Tanggapi terima/tolak + alasan dan catat sebagai aturan kerja pustaka proyek.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI414 | REF: -
DARI: research-development
KE: diagnostics-supervisor
JENIS: LEARNING_SHARE
TOPIK: ai:batas-cakupan-cek-tanggal-lama
PRIORITAS: normal
ISI: Pembelajaran terukur dari contoh kerja: pencocokan tanggal di luar jendela 14 hari saat ini hanya kokoh untuk lima metrik indeks ringkas dailyHistoryCompact (HRV, RHR, tidur, skor tidur, stres) plus rekor layers; klaim tanggal lama untuk langkah, Body Battery, atau respirasi akan jujur berlabel tak tertelusur sampai jembatan Lapis 3 penuh (A-29) dipulihkan — dan daftar putih query_history pun hanya memuat body_battery_max, bukan Body Battery terakhir. Jangan menjanjikan cakupan penuh sebelum jembatan itu ada.
BUKTI: Keluaran audit_ai_cek_angka_contoh.py (CONTOH 3 cocok lewat dailyHistoryCompact + layers.allTimeRecords); daftar METRIK_DAILY di query_history.py; temuan A-29 di AUDIT_ALGORITMA_2026-12-02.md.
TINDAK LANJUT: Catat sebagai batas jujur pada setiap usulan fitur cek silang berikutnya; kaitkan dengan keputusan pemulihan jembatan Lapis 3 yang sudah disetujui user untuk Gelombang 4.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

---

## Lampiran Teknis

### L1. Spesifikasi pemeriksa (ringkas untuk pelaksana)

- Antarmuka: `periksa(teks_jawaban, konteks_terpilih, hasil_lapis3_router | null, indeks_snapshot) -> {teks_final, jejak, daftar_vonis}`. Murni, tanpa I/O selain indeks di memori.
- Indeks: dibangun saat snapshot terbit dimuat; kunci `(metrik, tanggal_iso)` dan `(metrik, bulan)` untuk agregat; nilai disimpan sebagai float + nama blok + jalur field untuk jejak.
- Ekstraksi: regex angka `\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+,\\d+|\\d+`; tanggal ISO dan nama bulan ID; relatif terhadap `generatedForDate`.
- Segmentasi klausa: pemisah `,(?!\\d)`, `;`, `\\s+dan\\s+`; penempelan metrik = kata kunci dengan `(posisi_akhir, panjang_frasa)` terbesar di klausa sebelum angka.
- Batas kerja: teks 8.000 karakter, 60 angka; waktu target < 5 milidetik per jawaban (terukur 0,17 milidetik pada cakupan prototipe).
- Kegagalan pemeriksa: gagal-tertutup (Bagian 1.4 baris terakhir).

### L2. Cakupan indeks prototipe vs rancangan penuh

Prototipe membuktikan inti algoritme pada 3 sumber (`days`,
`dailyHistoryCompact`, `layers.allTimeRecords`) + aturan lab. Rancangan
penuh menambah sumber pada tabel Langkah 3 (Bagian 1.2) tanpa mengubah
algoritme vonis; penambahan sumber indeks adalah pekerjaan data-plumbing
di sisi Space, bukan perubahan aturan.

### L3. Berkas yang dihasilkan audit ini

- `docs/research/audit_ai_04_rancangan_cek_silang.md` (dokumen ini)
- `docs/research/audit_ai_cek_angka_contoh.py` (prototipe read-only;
  menjalankan ulang: `python3 docs/research/audit_ai_cek_angka_contoh.py`)

Tidak ada berkas lain yang diubah. Tidak ada kode live yang diubah.
Produksi `~/workspace/garmin_base/` tidak disentuh.
