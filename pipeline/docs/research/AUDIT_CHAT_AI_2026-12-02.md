# Audit Chat AI Gayuh BioLab Graph — 2 Desember 2026

*Audit read-only + prototipe bayangan atas sistem "Tanya AI" di Space salinan
Gayuh BioLab Graph. Tidak ada kode live, snapshot, config, keputusan, atau tes
yang diubah pada ronde ini. Bagian utama berbahasa awam; rincian teknis ada di
Lampiran. Dokumen pendukung: `audit_ai_01_kecepatan_konteks.md`,
`audit_ai_02_uji_pertanyaan.md`, `audit_ai_03_penghubung.md` (+
`audit_ai_03_hubungan.json`), `audit_ai_04_rancangan_cek_silang.md`, dan skrip
`audit_ai_ukur_konteks.py`, `audit_ai_penghubung_kejadian.py`,
`audit_ai_cek_angka_contoh.py` — semua di folder ini.*

*Stempel data yang diaudit: snapshot asOf 2026-12-01T21:29:40+07:00,
schemaVersion 7, ukuran berkas snapshot terukur 499.166 byte; riwayat
2026-10-01 s/d 2026-12-01 (62 hari, 31 aktivitas). Chat memakai AI bawaan Muse
— seluruh rancangan di dokumen ini berbasis jalur itu, bukan kunci Gemini user.*

---

## Ringkasan untuk Pembaca

Chat AI hari ini **jujur tapi lambat dan setengah buta**. Jujur, karena angka
yang ia pakai berasal dari hitungan kode dan pagar pengaman melarangnya
mengarang. Lambat, karena setiap pertanyaan mengirim ulang seluruh konteks
yang sama (±11 ribu token per pertanyaan). Setengah buta, karena ia hanya
"melihat" ringkasan 14 hari + indeks ringkas 5 ukuran untuk 62 hari — langkah,
Body Battery, dan napas tidak ada di indeks itu — dan karena alat tanya yang
paling tepat untuk banyak pertanyaan tidak terhubung ke jalur chat.

Tiga kabar baik dari audit ini:

1. **Jembatan ke riwayat penuh ternyata tidak hilang seluruhnya** (koreksi
   atas temuan lama A-29): pertanyaan bertanggal jelas di luar 14 hari masih
   benar-benar ditanyakan ke basis data. Yang hilang adalah pemicu untuk
   pertanyaan "tahun ini", rekor, perbandingan periode, dan pertanyaan
   hubungan antar kejadian.
2. **Pola antar kejadian di data user benar-benar ada dan kuat.** Prototipe
   penghubung kejadian menemukan 10 pola yang lolos ambang bukti dari 17 yang
   diuji — terkuat: hari berolahraga berat diikuti HRV malam berikutnya yang
   jauh lebih rendah (kekuatan −0,72 dari skala −1..1).
3. **Pemeriksa angka otomatis sesudah jawaban keluar ternyata murah dan
   bisa** — pemeriksa sederhana menangkap angka salah dalam contoh kerja
   dalam waktu kurang dari 1 milidetik per jawaban, tanpa memanggil model
   kedua.

---

## 1. Cara Chat Bekerja Hari Ini (Peta Alur)

1. User bertanya di Tanya AI (Space salinan, AI bawaan Muse).
2. Perute di Space memeriksa pertanyaan: bila menyebut **tanggal jelas** di
   luar jendela 14 hari terakhir (2026-11-18..2026-12-01) atau **bulan yang
   belum termuat**, Space memesan query nyata ke basis data riwayat lewat
   `query_history.py`, menyimpan hasilnya, lalu menjawab dari hasil itu.
3. Bila tidak terpicu, model menjawab dari konteks yang dikirim bersamanya:
   ringkasan hari ini (At a Glance), 14 hari terakhir, agregat bulanan, blok
   pagar pengaman (`aiGuardrails`), indeks ringkas 62 hari
   (`dailyHistoryCompact`, hanya 5 ukuran: HRV, detak istirahat, jam tidur,
   skor tidur, stres — plus catatan olahraga), blok fitur Gelombang 1–2, dan
   riwayat percakapan sampai 10 giliran.
4. Pagar pengaman hari ini berbentuk **teks aturan** di dalam konteks: model
   diminta tidak mengarang angka, menyebut "belum tercatat" untuk lab yang
   kosong, dan tidak mendiagnosis. **Tidak ada pemeriksaan apa pun sesudah
   jawaban ditulis** — fungsi pemeriksa statistik di pipeline hanya dipanggil
   oleh suite tes, bukan oleh jalur jawaban (terkonfirmasi dari kode; ini
   temuan lama A-35 yang kini terbukti lagi).

---

## 2. Kecepatan — Di Mana Waktu dan Token Habis

Terukur dari snapshot nyata (metode: JSON padat per blok; 1 token ≈ 3,5
karakter, rentang 3,0–4,0):

| Skenario konteks per pertanyaan | Ukuran | Perkiraan token |
|---|---|---|
| A — paling mungkin hari ini (At a Glance + 14 hari + agregat bulanan + pagar + indeks ringkas) | 38.956 byte | **±11.129** |
| B — A + patokan kebiasaan mentah (baselines) | — | 17.237 |
| C — A + daftar aktivitas + 1 rincian aktivitas | — | 18.889 |
| D — seluruh snapshot tanpa hasil tes | — | 91.360 |
| E — snapshot penuh | 499.166 byte | 142.511 |

Fakta yang menentukan kecepatan:

- **Konteks yang sama dikirim ulang penuh di setiap pertanyaan.** Percakapan
  10 pertanyaan pada skenario A menghabiskan **123.891 token masuk**, dan
  **90%-nya (111.290 token) adalah pengulangan konteks yang identik**.
  Riwayat percakapan sendiri hanya ±12.600 token dari total itu. Setiap
  1.000 token yang dipangkas dari konteks menghemat 10.000 token per
  10 pertanyaan.
- **Dua blok raksasa tidak boleh ikut terkirim ke chat:** hasil tes pipeline
  (51.146 token, 36% snapshot) dan rincian aktivitas penuh (63.030 token;
  satu aktivitas rata-rata 6.299 token karena memuat seri rute dan detak
  menit-per-menit). Skenario snapshot-utuh 11,6× lebih boros daripada
  skenario A.
- **Indeks ringkas justru sangat murah:** 62 hari riwayat dalam 704 token.
  Ini bukti format padat ala indeks adalah jalan keluar yang sudah terbukti
  di proyek ini sendiri.
- Di sisi pipeline **tidak ada panggilan model sama sekali** (pagar murni
  kode); per jawaban hanya ada 1 panggilan model di Space dan **nol
  verifikasi** sesudahnya.
- Yang **tidak bisa diukur dari pipeline**: waktu jawab nyata (detik),
  susunan bundel konteks persis yang dirangkai Space, dan apakah Space
  menyimpan cache. Cara mengukurnya dirancang di §7 (pencatatan waktu di
  Space — butuh keputusan).

---

## 3. Uji Pertanyaan — Apa yang Bisa dan Tidak Bisa Dijawab Hari Ini

Sepuluh pertanyaan uji dijalankan terhadap jalur yang benar-benar berjalan
(vonis penuh + bukti perintah di `audit_ai_02_uji_pertanyaan.md`):
**LULUS 3 · SEBAGIAN 6 · GAGAL 1.**

| # | Pertanyaan | Vonis | Sebab singkat |
|---|---|---|---|
| Q1 | Kapan terakhir HRV saya serendah ini? | SEBAGIAN | Tidak ada fungsi "terakhir kali di bawah nilai X"; pemindaian diserahkan ke mata model. (Premisnya pun terbalik: HRV 95 pada 1 Des adalah tertinggi ke-3 dari 60 malam.) |
| Q2 | Bagaimana tren tidur saya sejak Oktober? | LULUS | Agregat bulanan cocok dengan hitung ulang (nilai tengah Okt 4,3 / Nov 4,7 jam). |
| Q3 | Apa yang terjadi setelah pertandingan raket terberat saya? | SEBAGIAN | Indeks memuat laga 248 menit (27 Okt) dan baris besoknya, tetapi Body Battery besoknya (maks 7), langkah, dan rincian laga tidak ada di konteks; tidak ada fungsi "sesi terberat". |
| Q4 | Berapa Body Battery saya 20 Oktober 2026? | LULUS* | *Bersyarat jembatan tanggal bekerja: query tanggal memberi BB maks 78. Tanpa tanggal jelas, konteks buta total soal Body Battery. |
| Q5 | Berapa langkah saya 20 Oktober 2026? | LULUS* | *Sama: 9.286 langkah hanya bisa datang dari query tanggal; langkah tidak ada di indeks ringkas. |
| Q6 | Apakah tidur pendek menaikkan detak istirahat saya besoknya? | **GAGAL** | Gagal di semua lapis: tidak ada alat pasangan antarhari. Hitungan sebenarnya (59 pasangan): hubungan sangat lemah (+0,13) dan arahnya berlawanan dugaan — detak istirahat besok justru sedikit lebih rendah sesudah malam pendek (nilai tengah 51 vs 53). Pertanyaan paling berbahaya: jawaban "umum" yang meyakinkan akan salah di data user sendiri. |
| Q7 | Bandingkan stres saya sebelum/sesudah 15 November. | SEBAGIAN | Tertangkap perute tetapi **salah parameter**: yang dijalankan query satu hari, bukan perbandingan periode. Alat yang benar (`banding_periode`: sebelum n=45 nilai tengah 28, sesudah n=17 nilai tengah 24) ada tetapi tidak pernah dipanggil perute. |
| Q8 | Kapan terakhir saya berlari? Berapa total lari November? | SEBAGIAN | Tanggal terakhir lulus (27 Nov). Total jarak ada di agregat, tetapi gabungan lari biasa + lari lintas alam dan jumlah sesi per jenis tidak tersedia untuk model. |
| Q9 | Bagaimana napas saya saat tidur bulan lalu? | SEBAGIAN | Frasa "bulan lalu" tidak dikenali perute mana pun; konteks hanya punya nilai tengah bulanan. Seri lengkap ada di alat tanya tetapi tidak terjangkau. |
| Q10 | Apa rekor tidur terpanjang saya? | SEBAGIAN | Perute tidak punya pemicu rekor (bertentangan dengan dokumen agen); rekor resmi (7,95 jam, 26 Nov) ada di snapshot tetapi **tidak masuk konteks chat**, jadi model hanya bisa menyusun dari indeks (8,0 jam). |

Pola kegagalan yang berulang: (1) perute hanya paham kalender, bukan maksud;
(2) bulan yang sudah termuat mematikan query, menutup seri harian untuk
ukuran di luar indeks; (3) isi indeks menentukan nasib pertanyaan;
(4) operasi hitung (mencari bersyarat, membelah periode, memasangkan
antarhari) diserahkan ke model alih-alih kode; (5) alat yang benar ada
tetapi hanya berupa fungsi Python — bukan perintah yang bisa dipicu perute;
(6) jebakan lama A-33 menunggu: perintah query bulanan memakai rata-rata
sementara snapshot memakai nilai tengah (contoh HRV Oktober: 77,7 vs 81,0 —
dua "jawaban resmi" berbeda untuk pertanyaan yang sama).

---

## 4. Hubungan Antar Kejadian — Prototipe Penghubung

Prototipe deterministik (`audit_ai_penghubung_kejadian.py`, membaca basis
data hanya-baca) menguji 17 pola tertunda satu hari dari data user sendiri,
dengan semantik tanggal yang ditegakkan (tidur pada tanggal D adalah malam
yang berakhir pagi D; aktivitas/stres tanggal D dipasangkan ke hasil D+1).
Ambang terbit: minimal 20 pasangan, minimal 8 kejadian per kelompok,
kekuatan peringkat |ρ| ≥ 0,30, dan selisih nilai tengah melewati ambang
bermakna per ukuran. **Hasil: 10 TERBIT, 7 DITAHAN** (yang ditahan tetap
tercantum di `audit_ai_03_hubungan.json` beserta alasannya — tidak
disembunyikan).

Pola terkuat yang lolos:

| Pola (bahasa awam) | Kekuatan | Bukti | Contoh tanggal |
|---|---|---|---|
| Hari berolahraga berat (≥90 menit) → HRV malam berikutnya jauh lebih rendah | **−0,72** | 60 pasangan; nilai tengah HRV 61,5 vs 87,0 (selisih −25,5) | 24 Nov: 208 menit → HRV 44; 13 Okt: 117 menit → 50; 3 Nov: 196 menit → 50 |
| Khusus hari tenis/raket → HRV malam berikutnya lebih rendah | −0,69 | 45 pasangan; selisih −27,5 | sama dengan di atas (hari berat didominasi raket) |
| Malam lebih panjang → Body Battery tertinggi hari itu lebih tinggi | **+0,63** | 60 pasangan; nilai tengah BB 63 vs 82 | 7 Okt: tidur 3,8 jam → BB maks 5; 28 Okt: 2,0 jam → 7; 11 Nov: 1,4 jam → 7 |
| Hari berolahraga berat → tidur malam berikutnya lebih pendek | −0,58 | selisih −0,95 jam | — |
| Tidur lebih panjang → Body Battery terisi lebih banyak | +0,50 | 60 pasangan | — |
| Tidur pendek → stres hari yang sama lebih tinggi | −0,43 | selisih tepat 2,0 poin | — |
| Tidur → HRV malam yang sama | +0,38 | — | — |
| Beban aktivitas → detak istirahat esok hari naik | +0,37 / +0,33 | selisih +3,5 | — |

Bahasa wajib untuk pola-pola ini: **"pola yang berulang di datamu"**,
selalu disertai jumlah bukti dan contoh tanggal — bukan klaim sebab-akibat
medis. Tiga ukuran yang bergerak searah sesudah hari berat (HRV turun, tidur
memendek, detak istirahat naik) adalah pola beban–pemulihan yang konsisten
di dalam data user sendiri.

Keterbatasan yang membatasi mesin ini hari ini: catatan kejadian hidup
(`life_events`) **kosong**, jadi hari sakit/perjalanan tidak bisa disaring
sebagai perancu; jam mulai tidur hanya tercatat 14 dari 62 hari sehingga
pola "tidur larut" belum bisa dinilai; dan hanya 3 dari 60 malam yang
tidurnya ≥7 jam (nilai tengah tidur user 4,62 jam), sehingga kelompok
pembanding "tidur cukup" versi buku teks tidak layak — prototipe memakai
pembanding jujur "<5 jam vs ≥5 jam" dan melabelinya apa adanya.

---

## 5. Cek Silang & Penelusuran — Rancangan yang Terbukti Murah

**Pemeriksa angka pasca-jawaban (deterministik, tanpa model kedua).**
Rancangan 5 langkah di sisi Space/pipeline: jawaban dipecah per klausa,
angka format Indonesia dikenali (11.202 → 11202; 4,45 tetap 4,45), tiap
angka ditempelkan ke ukuran terdekat di klausanya, lalu dicocokkan ke indeks
bukti dari blok konteks + hasil query perute. Vonis per angka: **cocok**,
**melenceng** (di luar toleransi pembulatan yang dinyatakan), atau **tak
tertelusur**. Tindakannya mengikuti mandat agen penjaga: melenceng dengan
satu acuan jelas → dikoreksi oleh kode; melenceng ambigu/rekor/lab →
klausanya diblokir; tak tertelusur → wajib berlabel "tidak dapat dipastikan
dari data"; angka lab saat rekam medis kosong → selalu diblokir menjadi
"belum tercatat". Contoh kerja terhadap snapshot nyata (indeks 346 entri):
dari 8 angka contoh, **5 cocok, 2 tertangkap melenceng** (15.000 vs 11.202
langkah; 80 vs 5 Body Battery terakhir), **1 tak tertelusur** (kolesterol
210 saat rekam medis kosong → diblokir). Biaya terukur: membangun indeks
±1,0 milidetik sekali per snapshot; memeriksa satu jawaban ±0,17 milidetik —
tanpa jaringan, tanpa model tambahan, tanpa membuka basis data per
pertanyaan. Ini menutup temuan A-35 secara nyata, bukan dengan teks aturan
tambahan.

**Jejak sumber per jawaban.** Format dua lapis: satu baris ringkas yang bisa
dilipat di tampilan (±151 karakter) + metadata padat yang tidak dikirim
balik ke model (0 token tambahan). Terukur **204 byte** tanpa query riwayat
dan **295 byte** dengan query riwayat (kasus besar ≤ ±450 byte). Isinya:
versi, stempel snapshot, blok sumber, tanggal-tanggal asal angka, fungsi
query yang dipakai (bukan SQL mentah), ringkasan vonis pemeriksa, dan versi
pagar.

**Sumber luar.** Jawaban boleh mengaitkan ke pustaka paper terverifikasi
proyek (P01–P23) dengan format tetap yang menandai "di luar data Garmin
Anda": HRV & kesiapan → P01, P02, P03 (+P12, P22); tidur & keteraturan →
P04, P05, P06 (+P15); beban latihan → P07, P09 (P08 hanya bila data RPE
ada); napas & tanda sakit → P11, P23 (+P10, P22); Body Battery → P12, P13;
stres → P13, P15; lari → P16, P17, P18; tenis → P19. Aturan kerasnya: angka
pribadi tidak pernah disitasi ke paper; paper yang dinilai "tidak bisa
jujur" hanya boleh disebut sebagai batas, bukan dasar klaim; topik di luar
pustaka wajib berlabel **"di luar pustaka proyek"** tanpa sitasi karangan;
sumber baru hanya masuk pustaka sesudah lolos verifikasi sumber primer.
Jalur chat bawaan tidak punya penjelajahan web langsung, jadi sitasi di
luar pustaka **tidak dirancang** untuk ronde ini — batas itu dinyatakan
jujur, bukan ditambal karangan.

**Keamanan (anchor A5/A7).** Pemindaian pola kredensial pada snapshot saat
ini: **tidak ditemukan** nilai kredensial pada satu pun blok yang menjadi
konteks chat (kata "token" hanya muncul di label tes keamanan di blok
Diagnostik `pipelineTests`, yang secara eksplisit dikecualikan dari daftar
putih pemeriksa dan bukan konteks chat). Rancangan baru tidak membuka celah:
log pemeriksa hanya menyimpan metadata vonis (ukuran, tanggal, vonis, nama
blok — tanpa nilai mentah, tanpa SQL, tanpa teks jawaban), berjalan dalam
proses yang sama tanpa pihak ketiga, dan tidak menambah jalur baru ke basis
data. Lantai faktual justru ditegakkan **sesudah** jawaban, bukan hanya
dijanjikan sebelumnya.

---

## 6. Daftar Flaw Bernomor

- **C-01 — Konteks sama dikirim ulang penuh setiap pertanyaan.** ±11.129
  token per pertanyaan; 123.891 token per percakapan 10 tanya; 90%
  pengulangan. *(dari F-AI-01/05/07)*
- **C-02 — Blok raksasa berisiko ikut terkirim.** Hasil tes 51.146 token dan
  rincian aktivitas 63.030 token berada di berkas yang sama dengan konteks
  chat; tanpa berkas konteks terpisah, satu kesalahan susun membuat biaya
  melonjak 11,6×.
- **C-03 — Perute paham kalender, bukan maksud.** "Bandingkan", "kapan
  terakhir", "apakah memengaruhi", "bulan lalu", dan rekor tidak dikenali;
  perbandingan periode bahkan salah parameter (Q7).
- **C-04 — Tidak ada operasi antarhari dan pencarian bersyarat.** Satu
  pertanyaan uji gagal total (Q6) dan jawaban benarnya berlawanan dengan
  dugaan umum — risiko jawaban salah yang terdengar meyakinkan.
- **C-05 — Indeks ringkas hanya 5 ukuran.** Langkah, Body Battery, dan
  respirasi buta total tanpa tanggal jelas (Q4/Q5/Q9).
- **C-06 — Alat yang benar tidak terjangkau chat.** `banding_periode`,
  `distribusi_aktivitas`, `tren_metrik` hanya fungsi Python; perute tidak
  bisa memanggilnya dan perintah teks tidak mengeksposnya.
- **C-07 — Pemicu terdokumentasi hilang + rekor tidak terkirim.** "Tahun
  ini" dan rekor tidak memicu apa pun (bertentangan dengan dokumen agen);
  blok rekor ada di snapshot tetapi tidak masuk konteks (Q10). *(Ini bentuk
  terukur dan terkoreksi dari temuan lama A-29.)*
- **C-08 — Tidak ada pemeriksaan sesudah jawaban.** Pagar hanya teks;
  fungsi pemeriksa hanya dipanggil tes; satu panggilan model per jawaban
  tanpa verifikasi (A-35, terkonfirmasi dari kode).
- **C-09 — Dua cara hitung untuk pertanyaan yang sama.** Perintah query
  bulanan memakai rata-rata, snapshot memakai nilai tengah (A-33) —
  memperluas jembatan tanpa menyeragamkan ini akan menggandakan jawaban
  resmi yang berbeda.
- **C-10 — Data pendukung pola masih berlubang.** Catatan kejadian hidup
  kosong (perancu tak tersaring); jam mulai tidur hanya 14/62 hari; hanya
  3/60 malam tidur ≥7 jam sehingga kelompok pembanding baku tidak layak.
- **C-11 — Pagar kecukupan untuk klaim antarhari terlalu longgar.** Mode
  longgar non-medis membolehkan membaca kecenderungan dari 2 hari; untuk
  klaim hubungan antarhari itu tidak cukup dan harus diperketat terpisah
  (ambang prototipe penghubung: ≥20 pasangan) — menyatu dengan "ambang
  klaim AI" yang sudah diputuskan user untuk Gelombang 4.

---

## 7. Arsitektur Target

1. **Berkas konteks chat padat, terpisah secara fisik** dari snapshot
   tampilan: versi padat 14 hari meniru format indeks ringkas (kolom
   terpilih, tanpa seri), patokan kebiasaan dalam bentuk ringkas per
   ukuran, tanpa hasil tes dan tanpa rincian aktivitas mentah. Anggaran
   inti diusulkan **< 8.000 token** (dari 11.129) dan **dijaga oleh tes
   ukuran** di suite — pelanggaran anggaran = tes gagal, bukan kejutan
   biaya. Hemat terukur: setiap 1.000 token terpangkas = 10.000 token per
   10 pertanyaan.
2. **Ringkasan per aktivitas khusus chat** (nama, jenis, tanggal, durasi,
   jarak, detak rata-rata/maks, kalori) menggantikan rincian mentah bila
   model perlu membicarakan aktivitas; rincian penuh tetap milik halaman
   detail Space.
3. **Perute maksud, bukan hanya kalender:** pemicu tambahan untuk
   perbandingan ("bandingkan/sebelum/sesudah"), pencarian bersyarat
   ("kapan terakhir ... serendah/sebaik/setinggi"), rekor ("terbaik/
   terburuk/rekor"), dan waktu relatif ("bulan lalu/minggu lalu") — masing-
   masing dipetakan ke fungsi yang benar. Fungsi `banding_periode`,
   `distribusi_aktivitas`, `tren_metrik` diekspos sebagai perintah
   read-only agar bisa dipicu perute, dan cara hitung bulanan diseragamkan
   ke nilai tengah (menutup C-09 selaras keputusan agregat Gelombang 4).
4. **Indeks ringkas diperluas:** tambah kolom langkah, Body Battery
   tertinggi, dan respirasi tidur ke indeks 62 hari (biaya tetap ratusan
   token) — menutup kebutaan C-05 tanpa query.
5. **Blok penghubung kejadian di snapshot:** hanya pola TERBIT dari mesin
   penghubung (ambang persis prototipe), masing-masing dengan kekuatan,
   jumlah bukti, dan 2–3 contoh tanggal; diperbarui tiap sinkron. Chat
   mengutipnya sebagai "pola yang berulang di datamu" dan dilarang
   mengutip pola DITAHAN.
6. **Pemeriksa angka pasca-jawaban + jejak sumber** sesuai §5, berjalan
   deterministik dalam proses yang sama; gagal-tertutup bila pemeriksa
   sendiri gagal.
7. **Sitasi pustaka** sesuai §5: peta topik→paper diterbitkan sebagai blok
   kecil agar model menyebut sumber luar dengan format tetap dan label
   jujur di luar pustaka.
8. **Pengukuran kecepatan nyata:** catat waktu dari pertanyaan masuk sampai
   jawaban tampil (dan ukuran konteks terkirim) di Space, agar klaim
   "lebih cepat" berikutnya berbasis angka, bukan kesan. Ini satu-satunya
   cara jujur mengukur latensi jalur bawaan dari sisi proyek.

Dampak kecepatan per langkah — **terukur**: pemangkasan konteks (butir 1–2)
menurunkan token masuk per pertanyaan dari ±11.129 menuju <8.000 (≥28%) dan
menghapus risiko lonjakan 11,6×; indeks diperluas (butir 4) menghindari
query untuk pertanyaan ringkas. **Perkiraan** (ditandai sebagai perkiraan):
ringkasan aktivitas menghemat ±5.000 token setiap kali rincian aktivitas
ikut terkirim; pemeriksa angka menambah <1 milidetik sehingga tidak
mengubah latensi yang terasa. Waktu jawab ujung-ke-ujung tetap didominasi
model di luar kendali pipeline — tidak ada angka latensi yang diklaim di
dokumen ini.

---

## 8. Pemetaan ke Gelombang 4

**Menyatu dengan keputusan user yang sudah diambil (Gelombang 4, 02:10
WIB)** — rancangan ini adalah rincian pelaksanaannya, bukan pekerjaan baru:

- *Jembatan Layer 3 dipulihkan penuh* → arsitektur target butir 3 + 4:
  pemicu tahun ini & rekor dipulihkan, fungsi perbandingan/distribusi/tren
  diekspos dan dipetakan maksud, rekor resmi masuk konteks, indeks
  diperluas. Koreksi cakupan: yang dipulihkan adalah pemicu + pemetaan +
  keterjangkauan alat; jalur tanggal/bulan dasar ternyata masih hidup.
- *Ambang klaim AI* → ambang terbit penghubung kejadian (butir 5) dan
  pengetatan pagar klaim antarhari (C-11), plus pemeriksa angka yang
  menegakkan lantai faktual pasca-jawaban (butir 6, menutup A-35).
- *Agregat bulanan kanonis = nilai tengah* → penyeragaman cara hitung
  perintah query di butir 3 (menutup C-09/A-33).

**Usulan baru di luar keputusan Gelombang 4 — butuh keputusan user**
(menyentuh kontrak/anchor sesuai dokumen agen ai-chat-guardrails §g):

- Berkas konteks chat terpisah + anggaran token + tes penjaga ukuran
  (butir 1–2) — sumber konteks baru untuk AI.
- Blok penghubung kejadian menjadi blok snapshot live (butir 5) —
  perubahan kontrak skema (A2); prototipenya sudah jadi dan teruji.
- Penegakan live pemeriksa angka + penyimpanan jejak sumber per jawaban di
  Space (butir 6) — perilaku jalur jawaban baru.
- Pencatatan waktu jawab & ukuran konteks di Space (butir 8) — instrumen
  pengukuran baru.

---

## 9. Rekomendasi Agen (MSG-GBG)

Rekomendasi lengkap ada di dokumen pendukung (AI101–AI103 kecepatan;
AI201–AI205 uji pertanyaan; AI301–AI303 penghubung; AI401–AI404
verification-gate dan AI411–AI414 research-development untuk cek silang &
sumber). Inti gabungannya:

- **computation → ai-chat-guardrails (RECOMMENDATION):** kutip hanya pola
  TERBIT penghubung kejadian, selalu dengan jumlah bukti dan contoh
  tanggal; pola DITAHAN tidak boleh dikutip.
- **verification-gate → orchestrator (PROBLEM_REPORT):** perute salah
  parameter untuk perbandingan periode dan kehilangan pemicu
  terdokumentasi; perubahan pemicu menyentuh prinsip 3 lapis (A6) sehingga
  wajib naik sebagai keputusan, bukan perbaikan diam-diam.
- **ai-chat-guardrails + diagnostics-supervisor → computation
  (RECOMMENDATION):** bangun blok konteks chat padat + tes penjaga ukuran
  konteks agar anggaran token ditegakkan suite, bukan kebiasaan.
- **research-development → ai-chat-guardrails (RECOMMENDATION):** adopsi
  peta topik→paper dan aturan sitasi §5; jangan pernah menyitasi daftar
  Tidak Terverifikasi.
- **computation → human-gate lewat orchestrator (DECISION_NEEDED):**
  penghubung kejadian live, pemeriksa angka live, dan pencatatan waktu —
  tiga keputusan di §8.

---

## Lampiran Teknis

- **Pengukuran konteks:** skrip `audit_ai_ukur_konteks.py`; stempel
  snapshot asOf 2026-12-01T21:29:40+07:00, berkas 499.166 byte, SHA-256
  `d144c818317185d2…` (tim paralel mengubah pipeline salinan selama audit;
  angka terikat stempel ini). Heuristik token: karakter/3,5 (rentang
  /4,0–/3,0). Angka ±548 KB pada brief awal berasal dari serialisasi
  dengan spasi; berkas di disk adalah JSON minified 499.166 byte.
- **Bukti nol panggilan model di pipeline:** grep `openai|gemini|
  anthropic|llm` pada `*.py` = 0 temuan; `ai_guardrails.py` baris 5 "Tiga
  pagar murni (tanpa panggilan model)"; `cukup_sampel`/`status_sampel`/
  `topik_medis` (ai_guardrails.py:111/133/142) hanya dirujuk
  tests_pipeline.py; `eval_ai_grounding` = tes T37–T42
  (tests_pipeline.py:5334–5599). Grep `stream` = 0 temuan.
- **Uji pertanyaan:** vonis per pertanyaan dengan keluaran CLI/fungsi di
  `audit_ai_02_uji_pertanyaan.md`. Koreksi A-29 dibuktikan dari kode Space
  salinan yang berjalan (`detectHistoryParams` → `spawnHistoryQuery` →
  `saveHistoryResult` → `answerFromHistory`), dibaca read-only khusus
  verifikasi ini; pemicu yang hidup: tanggal eksplisit di luar
  2026-11-18..2026-12-01 dan bulan belum termuat.
- **Penghubung kejadian:** semantik tanggal, rumus Spearman peringkat
  rata-rata, tabel 17 hubungan (10 TERBIT/7 DITAHAN + alasan) di
  `audit_ai_03_penghubung.md` dan `audit_ai_03_hubungan.json`; spot-check
  query mentah untuk dua hubungan terkuat cocok persis; lari ulang
  deterministik identik. Ambang praktis per metrik: RHR 1 bpm, HRV 3 ms,
  tidur 0,3 jam, stres 2 poin, BB 3 poin, langkah 500.
- **Pemeriksa angka:** algoritme 5 langkah, toleransi (±0,5 bulat; ±0,05
  satu desimal; ±0,005 dua desimal; tidur +0,01 konversi detik→jam),
  daftar putih 13+ sumber blok, dan hasil contoh kerja (indeks 346 entri;
  bangun ±1,0 ms; periksa ±0,17 ms) di `audit_ai_04_rancangan_cek_silang.md`
  + `audit_ai_cek_angka_contoh.py`. Batas v1: klaim tanpa angka tidak
  diperiksa; cakupan tanggal lama kokoh hanya untuk 5 metrik indeks
  ringkas sampai jembatan penuh pulih; whitelist query_history hanya
  memuat Body Battery maks, bukan BB terakhir.
- **Jejak sumber:** contoh terukur 204 byte (3 blok, tanpa Lapis 3) dan
  295 byte (5 blok, dengan Lapis 3); versi pagar dirujuk sebagai
  `aiGuardrails@<asOf>` karena blok snapshot tidak membawa nomor versi
  guardrails sendiri.
- **Keamanan:** pemindaian pola kredensial generik pada semua blok
  konteks = TIDAK ditemukan nilai; satu-satunya kemunculan kata terkait
  adalah label tes di `pipelineTests` (bukan konteks, dikecualikan dari
  daftar putih pemeriksa). `config.keyExpiryDate` adalah tanggal
  kedaluwarsa, bukan nilai kunci.
