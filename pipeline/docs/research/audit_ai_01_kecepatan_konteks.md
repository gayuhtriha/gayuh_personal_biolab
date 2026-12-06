# Audit AI-01 — Kecepatan dan Ukuran Konteks Chat "Tanya AI"

**Peran auditor:** ai-chat-guardrails + diagnostics-supervisor
**Tanggal audit:** 2 Desember 2026 (WIB)
**Lingkup:** salinan pipeline `~/workspace/garmin_base_graph/` saja.
Produksi `~/workspace/garmin_base/` tidak disentuh. Audit ini
baca-saja terhadap kode, snapshot, dan basis data; satu-satunya
berkas yang ditulis adalah skrip pengukuran dan laporan ini.

**Stempel snapshot yang diukur (semua angka di laporan ini merujuk
ke stempel ini):**

| Butir | Nilai terukur |
|---|---|
| asOf | 2026-12-01T21:29:40+07:00 |
| schemaVersion | 7 |
| generatedForDate | 2026-12-01 |
| Rentang data utama | 2026-11-18 .. 2026-12-01 (14 hari) |
| Ukuran berkas di disk | 499.166 byte |
| SHA-256 berkas | d144c818317185d219f399a381007fe38c665d1b0237dfa7e1bfb038662d9e30 |

Catatan kejujuran stempel: brief audit menyebut ukuran snapshot
"kurang lebih 548 KB". Yang terukur pada stempel di atas adalah
499.166 byte. Selisih ini mungkin berasal dari pengukuran pada
salinan/stempel lain atau cara ukur yang berbeda (tim lain memang
sedang mengubah pipeline salinan secara paralel). Karena itu semua
angka di bawah ini hanya sah untuk stempel di atas, dan skrip
pengukuran mencetak stempelnya sendiri setiap kali dijalankan
ulang.

Skrip pengukuran: `docs/research/audit_ai_ukur_konteks.py`
(jalankan: `python3 audit_ai_ukur_konteks.py` di folder itu).

---

## Ringkasan untuk pembaca awam

Bayangkan setiap kali Anda mengetik satu pertanyaan di "Tanya AI",
sistem menyerahkan satu bundel dokumen ke model AI, lalu model
membaca bundel itu dari awal sebelum menjawab. Bundel itu tidak
pernah berubah selama data belum diperbarui, tetapi tetap diserahkan
utuh pada setiap pertanyaan. Karena itu kecepatan jawab ditentukan
oleh tiga hal: seberapa besar bundelnya, berapa kali bundel yang sama
diserahkan ulang, dan apakah ada pemeriksaan kedua setelah jawaban
dibuat.

Hasil ukur audit ini, dengan kata sederhana:

1. **Bundel inti yang paling masuk akal besarnya sekitar 39 ribu
   huruf, atau sekitar 11 ribu "kata mesin" (token).** Itu belum
   termasuk patokan kebiasaan lengkap dan belum termasuk rincian
   satu aktivitas. Bila keduanya ikut, bundel membengkak menjadi
   sekitar 17-19 ribu token per pertanyaan.
2. **Dalam percakapan 10 pertanyaan, bundel yang sama diserahkan
   10 kali.** Total yang dibaca model hanya untuk percakapan itu
   sekitar **124 ribu token** pada skenario inti — dan sekitar
   90 persennya adalah bundel yang sama persis, dibaca berulang.
   Riwayat percakapan sendiri hanya menyumbang sekitar 10 persen.
   Jadi biang lambat dan borosnya bukan riwayat chat, melainkan
   bundel konteks yang diulang.
3. **Tidak ada pemeriksaan kedua oleh model.** Setelah model
   menjawab, tidak ada model lain yang memeriksa jawabannya di
   jalur nyata. Penjagaan yang ada berbentuk tulisan aturan yang
   dikirim bersama bundel ("jangan mengarang angka"), ditambah
   rangkaian tes yang berjalan saat data diperbarui — bukan saat
   Anda bertanya. Ini membenarkan temuan audit sebelumnya (A-35)
   langsung dari kode.
4. **Dua balok terbesar di snapshot hampir pasti tidak boleh ikut
   terkirim:** hasil tes Diagnostik (sekitar 51 ribu token, 36
   persen snapshot) dan rincian semua aktivitas (sekitar 63 ribu
   token). Keduanya bukan bahan jawaban chat rutin. Satu rincian
   aktivitas saja rata-rata 22 ribu byte — lebih besar dari
   separuh bundel inti.
5. **Jawaban bertahap (huruf muncul sedikit demi sedikit) tidak
   diatur oleh pipeline sama sekali.** Itu urusan jalur bawaan
   Muse di Space. Dari sisi pipeline, yang bisa diperbaiki hanya
   ukuran bundel dan kesiapan bahan ringkasnya — bukan cara huruf
   ditampilkan.

Cara membaca angka token di laporan ini: token adalah satuan
potongan teks yang dibaca model; untuk campuran Bahasa Indonesia,
angka, dan format data seperti di snapshot, satu token kira-kira
3 sampai 4 huruf. Laporan memakai nilai tengah 3,5 huruf per token
dan selalu memberi rentang, supaya tidak ada angka yang terlihat
lebih pasti dari kenyataannya.

---

## 1. Ukuran konteks per skenario

Skenario di bawah adalah susunan bundel yang masuk akal menurut
dokumen agen (`agents/ai-chat-guardrails.md` dan
`docs/SISTEM_MULTIAGEN.md` Bagian 2.2): bahan 14 hari terakhir dan
agregat bulanan selalu ada, aturan penjaga selalu ada, indeks
ringkas riwayat penuh ada sebagai pengganti jembatan riwayat
(temuan A-29), patokan kebiasaan dan rincian aktivitas hanya ada
bila pertanyaannya memang menyangkut hal itu.

| Skenario | Isi bundel | Byte | Perkiraan token (tengah) | Rentang token |
|---|---|---:|---:|---:|
| A — Inti terdokumentasi | Ringkasan hari ini + 14 hari + agregat bulanan + aturan penjaga + indeks ringkas riwayat | 38.956 | 11.129 | 9.738 .. 12.984 |
| B — A + patokan kebiasaan | A ditambah blok baselines lengkap | 60.342 | 17.237 | 15.082 .. 20.109 |
| C — A + daftar aktivitas + 1 rincian aktivitas | A ditambah daftar aktivitas dan satu rincian aktivitas ukuran rata-rata | 66.115 | 18.889 | 16.528 .. 22.037 |
| D — Seluruh snapshot tanpa hasil tes | Semua blok kecuali pipelineTests | 319.864 | 91.360 | 79.940 .. 106.587 |
| E — Seluruh snapshot penuh (pembanding terburuk) | Semua blok termasuk pipelineTests | 499.166 | 142.511 | 124.697 .. 166.262 |

Skenario yang paling mungkin terjadi di pemakaian nyata adalah
**A untuk pertanyaan harian biasa**, bergerak ke **B atau C** bila
pertanyaan menyangkut kebiasaan jangka menengah atau satu
aktivitas tertentu. Skenario D dan E bukan susunan yang sah menurut
dokumen agen; keduanya dihitung sebagai pembanding untuk
menunjukkan kerugian bila suatu saat bundel disusun secara malas
dengan mengambil snapshot utuh.

Balok penyusun yang paling menentukan (ukuran JSON padat):

| Blok | Byte | Token (tengah) | Catatan awam |
|---|---:|---:|---|
| pipelineTests (hasil tes Diagnostik) | 179.285 | 51.146 | Terbesar di snapshot; bukan bahan chat |
| activityDetails (rincian 10 aktivitas) | 220.604 | 63.030 | Per aktivitas 17.635 .. 28.831 byte, rata-rata 22.045 byte (sekitar 6.299 token) |
| baselines (patokan kebiasaan) | 21.373 | 6.104 | Mahal bila dikirim mentah utuh |
| days (14 hari) | 18.773 | 5.364 | Penyumbang terbesar di skenario A |
| atAGlance (ringkasan hari ini) | 12.984 | 3.710 | Wajar untuk isinya |
| aiGuardrails (aturan penjaga) | 2.859 | 816 | Murah; bukan masalah |
| dailyHistoryCompact (indeks ringkas 62 hari) | 2.464 | 704 | Paling hemat: 62 hari riwayat hanya 704 token |
| monthlyAggregates (agregat bulanan) | 1.794 | 513 | Murah dan memang dirancang ringkas |

Satu perbandingan yang menjelaskan banyak hal: indeks ringkas
riwayat 62 hari (`dailyHistoryCompact`) hanya berukuran 704 token,
sementara rincian 10 aktivitas berukuran 63.030 token — 90 kali
lipatnya. Pola penulisan padat seperti indeks ringkas itu terbukti
mungkin dilakukan di sistem ini; blok lain belum semuanya memakai
pola yang sama.

---

## 2. Berapa kali konteks yang sama dikirim ulang

Di sisi pipeline tidak ada mekanisme simpan-sementara (cache):
setiap pertanyaan baru mengirim ulang seluruh bundel dari awal,
ditambah riwayat percakapan yang terus tumbuh (dokumen agen
menyebut riwayat hingga 10 giliran terbawa).

Asumsi riwayat yang dipakai (dinyatakan terbuka): satu pertanyaan
pengguna rata-rata 80 huruf dan satu jawaban rata-rata 900 huruf,
sehingga sepasang tanya-jawab sekitar 980 huruf atau 280 token.
Riwayat penuh 10 giliran berarti sekitar 2.800 token — kecil
dibanding bundel konteksnya.

Total token masuk kumulatif (nilai tengah) untuk satu percakapan:

| Skenario | 5 pertanyaan | 10 pertanyaan |
|---|---:|---:|
| A — Inti | 58.446 | **123.891** |
| B — A + patokan | 88.983 | 184.966 |
| C — A + 1 rincian aktivitas | 97.244 | 201.489 |
| D — Tanpa hasil tes | 459.600 | 926.200 |
| E — Snapshot penuh | 715.353 | 1.437.706 |

Pembacaan awam untuk skenario A, 10 pertanyaan: dari 123.891 token
yang dibaca model, 111.290 token (sekitar 90 persen) adalah bundel
yang sama diserahkan 10 kali, dan hanya 12.600 token (sekitar
10 persen) yang berasal dari riwayat percakapan yang tumbuh.
Uji kepekaan: bila jawaban rata-rata jauh lebih panjang (1.500
huruf), sumbangan riwayat pada 10 pertanyaan naik menjadi sekitar
20.300 token — kesimpulan tidak berubah: pengulangan bundel tetap
penyumbang terbesar, jauh di atas riwayat.

Konsekuensi praktisnya sederhana: **setiap 1.000 token yang
dipangkas dari bundel menghemat 10.000 token pada percakapan
10 pertanyaan.** Memangkas bundel adalah tuas terbesar yang
dimiliki sisi pipeline; mengutak-atik riwayat hampir tidak
berpengaruh.

---

## 3. Berapa kali model dipanggil untuk satu jawaban

Jawaban singkatnya: **di sisi pipeline, nol kali.** Pipeline salinan
ini sama sekali tidak memanggil model bahasa — tidak ada kode
pemanggil model di seluruh berkas Python pipeline (bukti di
Lampiran B). Yang dilakukan pipeline hanyalah:

1. Menerbitkan blok aturan penjaga (`aiGuardrails`) ke dalam
   snapshot saat data diperbarui. Blok ini isinya tulisan aturan
   dan daftar tanggal/peringatan — untuk dibaca model sebagai
   instruksi, bukan untuk memeriksa jawaban.
2. Menyediakan fungsi hitung kecukupan data (`cukup_sampel`,
   `status_sampel`, `topik_medis` di `ai_guardrails.py`). Fungsi
   ini murni hitungan angka dan kata kunci, dan — ini penting —
   **hanya dipanggil oleh rangkaian tes**, tidak oleh jalur
   jawaban mana pun yang ada di pipeline.
3. Menjalankan rangkaian penilaian jawaban contoh
   (`eval_ai_grounding`, tes T37 sampai T42) sebagai bagian dari
   suite tes saat sinkronisasi/gate, bukan setiap ada pertanyaan.

Jawaban chat yang sebenarnya dibuat oleh AI bawaan Muse di sisi
Space — di luar pipeline dan di luar kendali audit ini. Jadi untuk
satu jawaban yang diterima pengguna, susunan yang dapat dibuktikan
dari sisi pipeline adalah: **satu panggilan model (di Space) +
nol panggilan model pemeriksa + nol pemeriksaan kode atas draf
jawaban.** Penjagaan per jawaban berhenti di instruksi teks. Ini
persis temuan A-35 audit algoritma 2026-12-02, kini terkonfirmasi
langsung dari penelusuran kode (Lampiran B), dan konsisten dengan
A-29: jembatan wajib ke riwayat penuh pun berada di luar jalur
chat saat ini, digantikan indeks ringkas `dailyHistoryCompact`
(62 hari; kolom tanggal, HRV, detak istirahat, jam dan skor
tidur, stres, olahraga, dan peristiwa jurnal).

Artinya untuk kecepatan: tidak ada "biaya panggilan kedua" yang
bisa dipangkas — memang tidak ada panggilan kedua. Waktu jawab
ditentukan oleh satu panggilan itu saja, dan oleh besar bundel
yang harus dibacanya lebih dulu.

---

## 4. Jawaban bertahap (streaming): apa yang bisa dan tidak bisa

Penelusuran kata "stream" di seluruh kode Python dan dokumen
pipeline salinan menghasilkan **nol temuan**. Pipeline tidak
mengatur, tidak mencatat, dan tidak bisa memengaruhi apakah
jawaban tampil huruf demi huruf atau sekaligus — itu perilaku
jalur bawaan Muse di Space.

Yang **tidak bisa** dioptimalkan dari sisi pipeline:

- Cara jawaban ditampilkan bertahap atau sekaligus.
- Kecepatan model menghasilkan huruf pertama dan huruf berikutnya.
- Antrean atau beban layanan model di sisi Space.

Yang **bisa** dioptimalkan dari sisi pipeline:

- **Ukuran bundel konteks** (Bagian 1 dan 2): semakin kecil bundel,
  semakin sedikit yang harus dibaca model sebelum mulai menjawab.
- **Bahan ringkas yang dihitung lebih dulu oleh kode** (pra-hitung):
  ringkasan patokan dan ringkasan per aktivitas yang sudah jadi,
  sehingga model tidak perlu membaca data mentah yang besar.
- **Indeks yang tepat guna**: pola indeks padat seperti
  `dailyHistoryCompact` diperluas ke bahan lain yang sering
  ditanyakan.

---

## 5. Temuan dan usulan optimasi (format F-AI)

### F-AI-01 — Bundel inti masih memuat 14 hari dalam bentuk lengkap

- **Bukti angka:** blok `days` berukuran 18.773 byte / 5.364 token
  — 48 persen dari seluruh skenario A (11.129 token).
- **Dampak:** hampir separuh waktu baca awal model pada pertanyaan
  harian biasa dihabiskan untuk satu blok ini, dan ia diserahkan
  ulang di setiap pertanyaan (lihat F-AI-03).
- **Usulan sisi pipeline:** terbitkan versi padat khusus chat untuk
  14 hari dengan pola yang sama seperti `dailyHistoryCompact`
  (satu baris ringkas per hari, hanya kolom yang dipakai jawaban),
  berdampingan dengan blok lengkap untuk tampilan. Blok lengkap
  tetap utuh untuk Space; yang berubah hanya bahan kirim ke model.

### F-AI-02 — Satu rincian aktivitas lebih besar dari separuh bundel inti

- **Bukti angka:** satu `activityDetails` rata-rata 22.045 byte /
  sekitar 6.299 token; yang terbesar 28.831 byte. Kesepuluh rincian
  berjumlah 220.604 byte / 63.030 token.
- **Dampak:** satu pertanyaan tentang satu lari tertentu dapat
  menggandakan bundel (skenario C: 18.889 token) hanya karena
  rincian mentahnya ikut terkirim.
- **Usulan sisi pipeline:** pra-hitung ringkasan per aktivitas
  khusus chat (jarak, durasi, detak rata-rata/maks, zona, potongan
  per kilometer ringkas, tanpa seri rute dan seri detak mentah)
  dan kirim hanya ringkasan aktivitas yang ditanyakan. Rincian
  mentah tetap tersimpan untuk halaman detail di Space.

### F-AI-03 — Pengulangan bundel adalah biaya terbesar, bukan riwayat

- **Bukti angka:** percakapan 10 pertanyaan skenario A = 123.891
  token masuk; 111.290 token (90 persen) adalah bundel yang sama
  diulang 10 kali; riwayat hanya 12.600 token.
- **Dampak:** semua pemangkasan bundel berlipat ganda manfaatnya
  sebanyak jumlah pertanyaan; sebaliknya membatasi riwayat hampir
  tidak menolong.
- **Usulan sisi pipeline:** tetapkan anggaran ukuran untuk bundel
  chat (misalnya inti di bawah 8.000 token) dan jadikan F-AI-01,
  F-AI-02, dan F-AI-04 sebagai cara mencapainya. Cache di sisi
  pipeline tidak ada dan tidak bisa ditambahkan dari sini — jalur
  kirim berada di Space — jadi pengecilan bundel adalah satu-satunya
  tuas yang nyata.

### F-AI-04 — Dua balok raksasa harus dipastikan tidak pernah ikut terkirim

- **Bukti angka:** `pipelineTests` 179.285 byte / 51.146 token
  (36 persen snapshot) dan `activityDetails` penuh 63.030 token.
  Bila snapshot utuh terkirim (skenario E), satu percakapan
  10 pertanyaan menelan 1.437.706 token — 11,6 kali skenario A.
- **Dampak:** risiko terbesar bukan pada susunan yang dirancang,
  melainkan pada susunan yang suatu saat disederhanakan secara
  keliru menjadi "kirim snapshot saja".
- **Usulan sisi pipeline:** terbitkan berkas konteks chat terpisah
  yang secara fisik tidak memuat `pipelineTests` dan tidak memuat
  rincian aktivitas mentah, dan tambahkan tes penjaga yang gagal
  bila kedua blok itu muncul di berkas konteks chat atau bila
  ukuran berkas konteks melewati anggaran F-AI-03.

### F-AI-05 — Patokan kebiasaan dikirim mentah padahal yang dibutuhkan ringkasannya

- **Bukti angka:** blok `baselines` 21.373 byte / 6.104 token —
  menambah 55 persen di atas skenario A setiap kali ikut
  (skenario B: 17.237 token; selisihnya 61.040 token dalam
  percakapan 10 pertanyaan).
- **Dampak:** pertanyaan tren yang sebenarnya hanya butuh nilai
  tengah dan rentang per ukuran harus membayar harga blok lengkap.
- **Usulan sisi pipeline:** pra-hitung blok patokan ringkas khusus
  chat (per ukuran: nilai tengah, rentang, jumlah hari terbaca,
  tanggal jendela) dengan pola padat, dan kirim blok lengkap hanya
  bila pertanyaan memang menuntut rincian jendela.

### F-AI-06 — Penjagaan jawaban berhenti di tulisan aturan (pengesahan A-35)

- **Bukti angka/kode:** fungsi pemeriksa kecukupan data hanya
  dipanggil dari suite tes (Lampiran B); tidak ada panggilan model
  kedua dan tidak ada pemeriksaan kode atas draf jawaban di jalur
  mana pun di pipeline.
- **Dampak:** kecepatan tidak terbebani pemeriksaan kedua — tetapi
  kebenaran jawaban per pertanyaan bergantung penuh pada kepatuhan
  model terhadap instruksi teks. Ini temuan mutu, bukan temuan
  kecepatan; dicatat di sini karena audit diminta membuktikannya.
- **Usulan:** dari sisi pipeline, yang bisa disiapkan adalah
  "paket bukti kecil" per jenis pertanyaan (angka yang boleh
  dikutip beserta tanggal asalnya, dihitung kode) agar instruksi
  lebih mudah dipatuhi. Pemeriksaan sesudah jawaban dibuat
  memerlukan perubahan di jalur Space dan karena itu naik sebagai
  DECISION_NEEDED (lihat pesan MSG-GBG-20261202-AI103), bukan
  pekerjaan pipeline sepihak.

### F-AI-07 — Pola indeks padat terbukti berhasil dan layak ditiru

- **Bukti angka:** `dailyHistoryCompact` memuat 62 hari riwayat
  dalam 2.464 byte / 704 token (sekitar 40 byte per hari), dan
  `monthlyAggregates` memuat 3 bulan dalam 513 token.
- **Dampak:** membuktikan pengecilan besar dimungkinkan tanpa
  mengorbankan cakupan waktu — yang dikorbankan hanya rincian
  yang memang jarang dipakai jawaban.
- **Usulan sisi pipeline:** jadikan pola padat ini standar untuk
  semua blok yang ditujukan ke chat (dipakai F-AI-01 dan F-AI-05),
  dengan aturan: blok chat dihitung dan diterbitkan pipeline,
  bukan dipotong di sisi Space.

---

## 6. Yang TIDAK bisa diukur dari sini, dan cara mengukurnya nanti

| Hal yang tidak terukur dari pipeline | Mengapa | Cara mengukur nanti |
|---|---|---|
| Waktu nyata dari pertanyaan terkirim sampai jawaban mulai tampil dan sampai selesai | Pipeline tidak mencatat waktu tanya-jawab; jalur kirim ada di Space | Catat stempel waktu di Space: saat pertanyaan dikirim, saat huruf pertama tampil, saat jawaban selesai; simpan per pertanyaan tanpa isi kredensial apa pun |
| Susunan bundel persis yang benar-benar dikirim Space ke model pada tiap pertanyaan | Kode Space tidak berada di folder pipeline salinan; audit ini hanya bisa menghitung skenario yang masuk akal dari dokumen agen | Minta catatan susunan blok per pertanyaan dari sisi Space (daftar nama blok + ukuran), atau uji langsung di Space dengan pertanyaan contoh |
| Jumlah token persis menurut penghitung model yang dipakai Space | Token di laporan ini perkiraan dari hitungan huruf dengan rentang 3,0-4,0 huruf per token | Baca penghitung resmi dari log Space/model bila tersedia, lalu bandingkan dengan rentang laporan ini |
| Apakah ada simpan-sementara (cache) di sisi Space | Berada di luar pipeline | Periksa perilaku/log Space: bandingkan waktu jawab pertanyaan pertama dan pertanyaan lanjutan dalam satu percakapan |
| Pengaruh mode percakapan (misalnya mode Unhinged, suhu lebih tinggi) terhadap kecepatan | Pengaturan mode diterbitkan pipeline sebagai teks konfigurasi, tetapi pemakaiannya di Space | Ukur waktu jawab per mode dari catatan waktu Space pada butir pertama |
| Mutu kepatuhan jawaban nyata terhadap aturan penjaga | Memerlukan contoh jawaban nyata; suite `eval_ai_grounding` menilai konteks dan fungsi, bukan jawaban live | Ambil sampel jawaban live secara berkala dan nilai terhadap paket bukti (usulan F-AI-06) |

---

## 7. Rekomendasi agen (format MSG-GBG)

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI101 | REF: -
DARI: ai-chat-guardrails
KE: computation
JENIS: RECOMMENDATION
TOPIK: ai:blok-konteks-chat-ringkas
PRIORITAS: normal
ISI: Terbitkan blok konteks khusus chat yang dipadatkan oleh kode:
versi padat 14 hari (pola dailyHistoryCompact), patokan ringkas
per ukuran, dan ringkasan per aktivitas tanpa seri mentah.
Bundel inti terukur saat ini 11.129 token per pertanyaan dan
diulang penuh di setiap pertanyaan.
BUKTI: audit_ai_01_kecepatan_konteks.md Bagian 1, 2, 5
(F-AI-01, F-AI-02, F-AI-05, F-AI-07); stempel snapshot asOf
2026-12-01T21:29:40+07:00, SHA-256 d144c818317185d2.
TINDAK LANJUT: Menanggapi terima/tolak + alasan; bila diterima,
usulkan rancangan blok dan anggaran ukurannya ke
diagnostics-supervisor sebelum implementasi.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI102 | REF: -
DARI: diagnostics-supervisor
KE: verification-gate
JENIS: RECOMMENDATION
TOPIK: ai:penjaga-ukuran-konteks
PRIORITAS: normal
ISI: Tambahkan tes penjaga konteks chat: berkas/komposisi konteks
chat tidak boleh memuat pipelineTests (51.146 token) atau rincian
aktivitas mentah penuh (63.030 token), dan ukuran bundel inti
tidak boleh melewati anggaran yang disepakati (usulan awal
8.000 token). Skenario snapshot-utuh terukur 11,6 kali lebih
boros dari skenario inti pada percakapan 10 pertanyaan.
BUKTI: audit_ai_01_kecepatan_konteks.md Bagian 1, 2, 5
(F-AI-03, F-AI-04); skrip audit_ai_ukur_konteks.py.
TINDAK LANJUT: Menanggapi terima/tolak + alasan; bila diterima,
daftarkan ID tes baru pada suite Diagnostik salinan.
BATAS TANGGAPAN: siklus kerja berikutnya penerima
```

```text
PESAN AGEN | ID: MSG-GBG-20261202-AI103 | REF: -
DARI: ai-chat-guardrails
KE: human-gate
JENIS: DECISION_NEEDED
TOPIK: ai:pemeriksaan-jawaban-dan-catatan-waktu-di-space
PRIORITAS: normal
ISI: Dua hal berada di luar wewenang pipeline dan memerlukan
keputusan user: (1) pemeriksaan jawaban sesudah dibuat model
(saat ini penjagaan per jawaban hanya instruksi teks; fungsi
pemeriksa kecukupan data hanya hidup di suite tes — pengesahan
A-35 dari kode), dan (2) pencatatan waktu tanya-jawab di Space
agar kecepatan dapat diukur dari data nyata, bukan perkiraan.
Opsi: setujui keduanya, setujui pencatatan waktu saja, atau
tunda keduanya dengan risiko yang tercatat di laporan.
BUKTI: audit_ai_01_kecepatan_konteks.md Bagian 3, 4, 6 dan
Lampiran B (bukti file:baris jumlah panggilan model).
TINDAK LANJUT: Keputusan user; orchestrator meneruskan jadwal
pelaksanaan bila disetujui.
BATAS TANGGAPAN: -
```

---

## Lampiran A — Metode ukur (teknis)

- Serialisasi: setiap blok diukur sebagai
  `json.dumps(obj, ensure_ascii=False, separators=(",", ":"))`,
  dihitung byte UTF-8 dan jumlah karakter. Snapshot di disk
  ternyata sudah tersimpan dalam bentuk padat yang sama, sehingga
  jumlah byte skenario E sama persis dengan ukuran berkas
  (499.166 byte).
- Heuristik token: token tengah = karakter / 3,5; rentang =
  karakter / 4,0 (optimistis) sampai karakter / 3,0 (pesimistis).
  Heuristik ini untuk teks campuran Bahasa Indonesia + JSON +
  angka; bukan penghitung resmi model mana pun.
- Skenario C memakai satu `activityDetails` yang ukurannya paling
  dekat ke rata-rata (22.045 byte); rentang nyata per aktivitas
  17.635 .. 28.831 byte.
- Rumus pengiriman ulang: untuk N pertanyaan dengan konteks statis
  C token dan riwayat T token per giliran, total token masuk =
  `N*C + T * N*(N-1)/2`, dengan T = 280 (asumsi 80 + 900 karakter
  per giliran). Pada pertanyaan ke-k, riwayat yang terbawa adalah
  (k-1) giliran; batas riwayat terdokumentasi 10 giliran.
- Selisih dengan angka brief: brief menyebut ukuran blok dengan
  serialisasi berbeda (mis. `activityDetails` 253.925 byte dan
  `pipelineTests` 186.516 byte pada brief vs 220.604 dan 179.285
  byte terukur padat di sini) dan total berkas "kurang lebih
  548 KB" vs 499.166 byte terukur. Peringkat dan kesimpulan tidak
  berubah oleh perbedaan cara ukur ini; angka laporan mengikuti
  stempel dan metode di atas.

## Lampiran B — Bukti jumlah panggilan model (file:baris)

- `ai_guardrails.py:5` — docstring modul: "Tiga pagar murni
  (tanpa panggilan model)". Seluruh modul hanya berisi teks aturan
  dan fungsi deterministik.
- `ai_guardrails.py:111` `topik_medis()`, `:133` `cukup_sampel()`,
  `:142` `status_sampel()`, `:229` `bangun_blok()` — tidak ada
  impor atau pemanggilan SDK model di berkas ini.
- Pencarian `openai|gemini|anthropic|llm|chat completion` di
  seluruh `*.py` pipeline salinan: **nol temuan** pemanggilan
  model. (Kata "Gemini" hanya muncul sebagai teks di berkas tes
  dan dokumen, bukan sebagai pemanggilan.)
- Pemanggil `cukup_sampel` / `status_sampel` / `topik_medis` di
  luar definisinya: hanya `tests_pipeline.py` (antara lain
  baris 5381-5418 untuk T38 dan 5696-5716 untuk matriks topik) —
  tidak ada pemanggil di jalur pembangunan jawaban.
- `build_snapshot.py:832-847` — `build_ai_guardrails_block()`
  hanya membungkus `ai_guardrails.bangun_blok()`;
  `build_snapshot.py:1587` — blok disuntikkan ke snapshot sebagai
  `aiGuardrails`; komentar `build_snapshot.py:1585` menyebutnya
  "untuk instruksi sistem Tanya AI" (sisi Space).
- `eval_ai_grounding` hidup sebagai tes T37-T42:
  definisi di `tests_pipeline.py:5334` (T37), `:5370` (T38),
  `:5432` (T39), `:5471` (T40), `:5507` (T41), `:5550` (T42);
  terdaftar di runner `tests_pipeline.py:7460-7465`. Ia berjalan
  pada suite gate/sinkron, bukan per pertanyaan.
- Pencarian `stream` di `*.py` dan `docs/*.md` pipeline salinan:
  nol temuan (di luar kata turunan tak terkait di dokumen riset).

## Lampiran C — Pemeriksaan pola kredensial pada snapshot

Skrip pengukuran memeriksa pola ketat kredensial nyata pada isi
snapshot (JWT tiga segmen, "Bearer" diikuti token panjang, dan
kunci API diikuti nilai panjang). Hasil: **0 temuan untuk ketiga
pola.** Kata "token" memang muncul di dalam teks hasil tes
`pipelineTests` (judul dan uraian cek keamanan itu sendiri, yang
justru melaporkan 0 temuan pola kunci/token), bukan sebagai nilai
kredensial. Tidak ada nilai kredensial yang dibaca atau dicetak
dalam audit ini.

## Lampiran D — Tabel ukuran semua blok (JSON padat, stempel laporan)

Lihat keluaran skrip `audit_ai_ukur_konteks.py` — tabel per blok
dicetak lengkap setiap skrip dijalankan terhadap snapshot yang
sedang terbit, lengkap dengan stempel asOf dan SHA-256 berkasnya,
sehingga angka lampiran ini dapat diverifikasi ulang kapan pun.
