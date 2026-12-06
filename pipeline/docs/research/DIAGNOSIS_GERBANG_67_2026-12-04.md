# DIAGNOSIS GERBANG #67 — 10 TES FAIL, DUA SEBAB, TANPA CACAT ISI

```
MSG-GBG-20261204-003
DARI: Verification Gate (agen gerbang verifikasi — vonis & kontrak tes) +
      Diagnostics Supervisor (agen pengawas diagnostik — pola lintas-run),
      dibantu Computation (agen perhitungan) + AI Chat Guardrails (agen pagar chat)
KE: Orchestrator; salinan AI Engineer & Insight (pemilik pola W08)
JENIS: PROBLEM_REPORT + RECOMMENDATION
TOPIK: Diagnosis 10 FAIL gerbang sinkron #67 (2026-12-04) + formulasi perbaikan
PRIORITAS: Sedang — gerbang kelas peringatan, tidak memblokir; tetapi kebisingan
           gerbang yang dibiarkan mengikis nilai sinyalnya
BUKTI: sync_status.json run #67; tests_payload.json (174 hasil tes);
       chat_context.json #67 vs cadangan #66; snapshot.json blok polaWawasan;
       tests_pipeline.py (lokasi literal beku); learning_cycle.py cek-substrat
TINDAK LANJUT: dua paket PERLU KEPUTUSAN dirumuskan persis di Bagian 4 dan 6;
       tidak ada perubahan kode/tes/ambang/kontrak pada ronde diagnosis ini
BATAS TANGGAPAN: keputusan user atas dua paket; eksekusi ronde terpisah
```

Penanggung jawab diagnosis: Verification Gate (vonis gerbang & kontrak tes)
bersama Diagnostics Supervisor (pola lintas-run); Muse agen induk koordinator
akhir. Ronde ini diagnosis + formulasi SAJA.

## 1. Vonis ringkas

Kesepuluh FAIL pada gerbang sinkron #67 (run sinkron manual 2026-12-04
06:46:23–06:50:17 WIB, durasi 233.918 ms, keluar 0, gerbang kelas
"peringatan", daftar blokir kosong) berasal dari **persis dua sebab mekanis**
dan **tidak satu pun menandakan cacat isi snapshot, cacat hitungan, atau cacat
data**:

- **Sebab 1 — anggaran konteks chat terlampaui 12 token** (perkiraan 8.012 vs
  anggaran 8.000): menjatuhkan 6 tes murni (T52, T58, T78, T80, T87, SC01)
  dan 1 sub-pemeriksaan T134. Kelasnya struktural: anggaran tetap melawan isi
  yang sah tumbuh.
- **Sebab 2 — angka contoh beku pola W08 di dalam 4 tes**: menjatuhkan 3 tes
  murni (T113, T116, T131) dan 1 sub-pemeriksaan T134. Kelas ekspektasi beku
  yang sama dengan instans T114 (ditangani D148-G); pemeriksa angka/arah
  terbukti bekerja benar — ia mengoreksi klaim contoh ke angka live.

Pemetaan: 6 murni sebab 1 + 3 murni sebab 2 + 1 campuran (T134) = 10.
WARN pendamping: **tidak ada** — suite keadaan 164 PASS / 10 FAIL / 0 WARN;
`learning_cycle.py cek-substrat` bersih (tanda terima #67 ada, substrat
lengkap). Rantai muat sehat: tanda terima `tanda_terima_muat.json` tertulis
06:50:24, ±7 detik sesudah run selesai, SHA cocok dengan terbitan.

## 2. Bukti keadaan run #67 (angka persis)

- Hitungan perubahan: 1 baru / 1 berubah / 95 sama; finalitas 65 hari
  (62 FINAL / 3 SEMENTARA; 2026-12-01 baru menjadi FINAL).
- Snapshot terbit 307.446 byte, SHA-256 d401822c…; termuat dengan tanda terima.
- Blok polaWawasan snapshot: 30 diuji / 11 terbit / 19 ditahan — himpunan
  terbit dan keanggotaan ditahan **persis sama** dengan vonis gerbang live.

## 3. Sebab 1 — anggaran konteks: verifikasi dari bukti

Perkiraan token konteks = karakter JSON padat / 3,5 (heuristik audit AI-01,
dinyatakan di dalam berkas konteks). Perbandingan berkas konteks #66
(cadangan 2026-12-03 22:04, 64 hari data) vs #67 (65 hari data):

| Besaran | #66 | #67 | Selisih |
|---|---|---|---|
| Karakter JSON padat | 27.823 | 28.040 | **+217** |
| Perkiraan token | 7.950 | 8.012 | **+62** |
| Sisa ruang di bawah anggaran 8.000 | 50 | **−12** | — |

Rincian selisih +217 karakter per blok (hanya blok yang berubah):

| Blok | Selisih karakter | Penjelasan terverifikasi |
|---|---|---|
| wawasanTerbit (blok wawasan terbit) | **+171** | satu butir wawasan baru terbit ("Pemulihan semalam baik, tapi energi dan tidurmu tertinggal" — wawasan pita HRV) + angka hutang tidur yang bergerak |
| indeksHarian (indeks harian) | +42 | baris hari baru 2026-12-04 (40 karakter) + baris 2026-12-03 yang diperbarui datanya |
| agregatBulanan (agregat bulanan) | +7 | pertumbuhan wajar pergantian bulan |
| fiturRingkas (fitur ringkas) | +4 | pertumbuhan wajar |
| hariIni, patokanKebiasaan, penghubungKejadian | −7 gabungan | menyusut |

**Koreksi atas pemetaan pagi** (verifikasi Orchestrator + Data Ingestion
menyebut indeks harian 65 baris sebagai sebab): baris indeks baru hanya
menyumbang +42 karakter (±12 token) dari +62 token pertumbuhan; penyumbang
terbesar justru blok wawasan terbit (+171 karakter, ±49 token). Kesimpulan
kelasnya tidak berubah — malah lebih luas: **bukan satu blok, melainkan isi
konteks secara keseluruhan yang sah tumbuh melawan anggaran tetap.**

### Penilaian struktural (Diagnostics Supervisor)

- Indeks harian bertambah 1 baris per hari (±41 karakter ≈ 12 token/hari)
  sampai topi 120 hari (MAKS_HARI_INDEKS di chat_context.py): dari sisa ruang
  50 token pada #66, indeks **sendirian** akan menembus anggaran dalam ±4
  hari; potensi pertumbuhan indeks sampai topi ≈ +644 token.
- Blok wawasan terbit tumbuh berjenjang tiap ada wawasan baru yang lolos
  terbit — tidak terikat kalender, tidak bisa diramal tanggalnya.
- Jadi pelanggaran ini **pasti kambuh dan membesar** pada sinkron-sinkron
  berikutnya; memangkas 12 token hari ini saja akan gagal lagi dalam hitungan
  hari. Perbaikannya harus mekanis (menegakkan anggaran saat pembangunan),
  bukan tambal sekali.
- Pelanggaran hanya pada konteks **baku** (utuh). Konteks terpilih per
  pertanyaan tetap patuh: pada T134 sub (b), konteks terpilih untuk pertanyaan
  stres→tidur berukuran 7.924 token ≤ 8.000. Fungsi chat tidak rusak; yang
  dilanggar adalah kontrak anggaran konteks baku.

## 4. Formulasi perbaikan Sebab 1

Tidak ada formulasi LANGSUNG yang jujur: setiap tuas tahan-lama menyentuh
salah satu dari (i) isi indeks harian yang diasertakan persis oleh T78 (tes
anggaran konteks — jumlah baris = min(hari DB, 120) dan sel langkah tanggal
20 Okt cocok DB), (ii) anggaran 8.000 yang merupakan keputusan desain
terkunci (D85-G), atau (iii) isi blok lain yang diasertakan tes lain. Karena
itu ketiga opsi berlabel PERLU KEPUTUSAN:

- **F-A1 (PERLU KEPUTUSAN — DIANJURKAN) Penegakan anggaran gagal-tertutup saat
  pembangunan + asersi cakupan T78 mengikuti rentang yang dinyatakan.**
  Mekanisme: sesudah konteks tersusun, bila perkiraan ≥ anggaran, baris indeks
  harian **tertua** dibuang satu per satu (kepala tabel dipertahankan) sampai
  perkiraan < 8.000, dan konteks menyatakan rentang tanggal indeksnya secara
  eksplisit di dalam berkas (tidak ada yang hilang diam-diam). Kebutuhan hari
  ini: membuang 2 baris tertua (±82 karakter ≈ 23 token) → perkiraan ±7.989.
  Anggaran tetap 8.000; semua blok lain utuh; tanggal tertua yang gugur dari
  indeks tetap terjangkau lewat blok jembatan Lapisan 3 yang memang sudah ada
  di konteks untuk tanggal di luar jendela. Perubahan tes yang diminta hanya
  pada asersi cakupan indeks T78: jumlah baris mengikuti rentang yang
  dinyatakan konteks (dibaca tes dari berkas itu sendiri), dan sel contoh
  diperiksa pada baris tertua yang **dipertahankan** (diturunkan live), bukan
  tanggal 20 Okt yang dipatok. Asersi anggaran T78/T87/SC01/T52/T58/T80 tidak
  berubah bunyinya.
- **F-A2 (PERLU KEPUTUSAN) Ringkasan bergulir untuk hari lama.** Baris penuh
  hanya untuk jendela hari terakhir (mis. 28 hari), hari lebih lama menjadi
  baris ringkasan mingguan. Mengubah semantik yang bisa dikutip chat secara
  langsung — perubahan kontrak konteks yang lebih besar daripada F-A1.
- **F-A3 (PERLU KEPUTUSAN — TIDAK DIANJURKAN) Menaikkan anggaran di atas
  8.000.** Anggaran adalah keputusan desain terkunci (D85-G) yang menjaga
  mutu konteks; perkiraannya sendiri heuristik (karakter/3,5, rentang wajar
  3,0–4,0), sehingga menaikkan angka mengencerkan makna jagaannya. Dicantumkan
  demi kelengkapan pilihan. (Varian menyamarkan pelanggaran lewat mengubah
  pembagi heuristik ditolak dengan alasan yang sama.)

**Bunyi persis yang akan dimintakan ke user (F-A1):**
"Setujui penegakan anggaran konteks chat secara gagal-tertutup: anggaran tetap
8.000 token tidak berubah; bila susunan konteks melewatinya, baris indeks
harian tertua dibuang satu per satu sampai patuh, dengan rentang tanggal
indeks dinyatakan eksplisit di dalam berkas konteks; asersi cakupan indeks
pada tes T78 disesuaikan mengikuti rentang yang dinyatakan itu (jumlah baris
dan sel contoh diturunkan dari berkas live), sedangkan seluruh asersi anggaran
pada T52/T58/T78/T80/T87/SC01 dipertahankan persis."

## 5. Sebab 2 — angka W08 bergerak, contoh tes beku: verifikasi dari bukti

Pola W08 (pola stres puncak → tidur malam sesudahnya lebih pendek), angka live
pada snapshot #67 (blok polaWawasan, terverifikasi terhadap hitungan gerbang):

| Besaran | Patokan beku di tes | Live #67 |
|---|---|---|
| Jumlah pasangan hari | 62 | **63** |
| Kekuatan korelasi (rho) | −0,34 | **−0,33** |
| Selang kepercayaan 95% | [−0,54, −0,10] | **[−0,54, −0,09]** |
| Nilai-p terkoreksi (pFdr) | 0,0215 | **0,023** |

Gerakan ini **wajar dan sah**: satu hari data baru menambah satu pasangan
(62→63) dan menggeser statistiknya sedikit. Keempat kaki gerbang W08 tetap
lolos semua (selang tidak menyentuh 0; pFdr 0,023 < 0,05; |rho| 0,33 ≥ ambang
lama 0,30; n 63 ≥ 20) — W08 tetap terbit secara sah, himpunan terbit tetap 11
pola, W15b dan W17:resting_hr tetap ditahan (keduanya ada di daftar ditahan
gerbang live). **Tidak ada cacat pola, tidak ada cacat gerbang.**

Yang beku adalah contoh di dalam tes (lokasi persis di tests_pipeline.py):

- **T113** (tes gerbang pola W) baris 11002–11023 dan 11110–11116: string
  harapan "n 62; rho -0,34; SK [-0,54, -0,10]; pFdr 0,0215", asersi
  `jumlahPasangan == 62`, `kekuatan == -0.34`, `pFdr == 0.0215`,
  "(dari 62 pasangan hari)" pada kutipan, plus asersi yang sama atas snapshot
  tersimpan. Semua sub-pemeriksaan lain T113 LULUS (bentuk blok, himpunan
  terbit 11, keanggotaan ditahan).
- **T116** (tes jembatan pola W ke chat) baris 11481–11510: baris tabel
  literal "W08|-0,34|62|" (live: "W08|-0,33|63|" → terbaca HILANG), klaim
  "benar" berangka lama dikoreksi pemeriksa (cocok 0, dikoreksi 2), klaim
  "salah" diharapkan terkoreksi ke "0,34 / 62" padahal pemeriksa mengoreksi
  ke angka live 0,33 / 63 — **pemeriksa bekerja benar di kedua arah**.
- **T131** (tes pemeriksa arah + proposisi) baris 13191, sub (a): klaim angka
  "benar" yang sama berangka lama → dikoreksi, bukan lolos utuh. Sub (b)
  arah benar LULUS, sub (c) arah terbalik tanpa angka tertangkap + kalimat
  ditahan LULUS, sub (d) W05b LULUS — lapisan arah/proposisi sehat penuh.
- **T134** (tes seleksi konteks) baris 13517, sub (d): klaim dibangun dari
  string beku "0,34 dari 62 pasangan" → dikoreksi 2 dari konteks terpilih.
  Ironisnya tes ini sendiri sudah memarse baris W08 secara live (baris
  ±13484); hanya string klaimnya yang beku. Sub (a) T134 gugur oleh Sebab 1;
  sub (b)/(c)/(e) LULUS.

Sapuan menyeluruh berkas tes: literal statistik pola yang dipatok beku di
seluruh suite keadaan **hanya** gugus W08 ini (selain fixture sintetis sah
rho ±1,0/n 4 pada tes satuan hermetik-gaya). Tidak ada instans beku lain yang
bersembunyi.

### Apakah formulasi D148-G berlaku?

**Ya, penuh, untuk semua sub-pemeriksaan berangka** pada keempat tes.
Formulasi D148-G (keputusan perbaikan T114): tes membaca keadaan live-nya
sendiri dan menurunkan angka harapannya dari keadaan itu, dengan seluruh
asersi substantif lain dipertahankan. Di sini keadaannya bahkan lebih kuat
daripada instans T114: ada tiga sumber live yang bisa saling memeriksa —
hitungan ulang pola_wawasan dari basis data, blok polaWawasan tersimpan, dan
berkas penilaian gerbang — sehingga tes bisa menuntut **kesepakatan tiga
arah**, bukan sekadar konsistensi internal.

**Yang harus TETAP beku demi makna kontraknya** (tidak ikut dicairkan):

- Kalimat baku W08 "Hari dengan stres puncak cenderung diikuti tidur malam
  sesudahnya yang lebih pendek." — kontrak kata dari Laporan Wawasan
  Pertama, bukan statistik.
- Semantik arah: frasa perbandingan resmi pola dan tanda hubungannya
  (T131 sub (b)/(c) sudah menurunkannya dari frasa resmi, bukan angka —
  terbukti LULUS dan tidak diubah).
- Syarat konsistensi himpunan: himpunan terbit/ditahan pada blok wajib sama
  dengan vonis gerbang live. Catatan: nama T113 saat ini menjanjikan hasil
  beku ("W15b & W17:resting_hr tetap ditahan") — di bawah formulasi ini tes
  menuntut kesamaan dengan gerbang live apa pun vonisnya; bila penilaian
  ulang berkala kelak menerbitkan W15b secara sah, tes mengikuti gerbang,
  bukan gagal palsu. Nama tes disesuaikan pada ronde eksekusi agar tidak
  menjanjikan hasil beku.
- Cakupan pemeriksa pada T116 sub (d) (klaim tanpa id pola tidak dinilai) —
  kontrak cakupan, tidak berubah.

**Gigi mutasi wajib** (mengikuti preseden D148-G, 2/2 FAIL saat itu): pada
ronde eksekusi harus dibuktikan bahwa (1) pemeriksa yang berhenti mengoreksi
membuat T116/T131/T134 FAIL, dan (2) blok yang angka W08-nya menyimpang dari
berkas gerbang membuat T113 FAIL. Tanpa bukti mutasi, perbaikan tidak dihitung
selesai.

**Catatan pengamatan untuk pemilik pola** (AI Engineer & Insight, tanpa
tindakan ronde ini): margin |rho| W08 terhadap ambang lama 0,30 menyempit
0,34 → 0,33. Bukan masalah gerbang hari ini; cukup tercatat agar tidak kaget
bila suatu hari W08 turun kelas secara sah oleh datanya sendiri.

## 6. Formulasi perbaikan Sebab 2

- **F-B1 (PERLU KEPUTUSAN — kontrak tes) Revisi ekspektasi T113, T116,
  T131 sub (a), T134 sub (d) mengikuti pola D148-G**, sebagaimana dirinci di
  Bagian 5: angka contoh W08 diturunkan tes dari keadaan live (kesepakatan
  tiga arah blok tersimpan ↔ hitungan ulang ↔ berkas gerbang), klaim "benar"
  dibangun dari angka live dan wajib lolos utuh, klaim "salah" (angka
  digeser sengaja) wajib terkoreksi **ke** angka live, kalimat baku + semantik
  arah + syarat konsistensi himpunan tetap beku, nama T113 disesuaikan, bukti
  mutasi 2/2 wajib.
- **F-B2 (PERLU KEPUTUSAN — kontrak tes, satu paket dengan F-B1) Penjaga
  kelas**: tes/lint baru yang menandai literal statistik pola (rho/pFdr/n
  pasangan berkode pola P/W) yang dipatok beku di berkas tes di luar daftar
  putih fixture sintetis — agar instans berikutnya tertangkap saat tes
  ditulis, bukan saat gerbang berbunyi. Inilah celah pengawal E-22 yang
  tersisa (Bagian 7).

**Bunyi persis yang akan dimintakan ke user (F-B1 + F-B2):**
"Setujui revisi ekspektasi beku pola W08 pada tes T113, T116, T131, dan T134
mengikuti pola D148-G: angka contoh W08 (jumlah pasangan, kekuatan korelasi,
selang kepercayaan, nilai-p terkoreksi) tidak lagi dipatok di dalam tes,
melainkan diturunkan tes dari keadaan live saat tes berjalan dengan
kesepakatan tiga arah (blok tersimpan, hitungan ulang, berkas penilaian
gerbang); kalimat baku W08, semantik arah, dan syarat kesamaan himpunan
terbit/ditahan dengan vonis gerbang live tetap beku sebagai kontrak; ditambah
bukti mutasi bahwa pemeriksa yang berhenti mengoreksi dan blok yang
menyimpang dari gerbang tetap membuat tes FAIL; serta penjaga kelas baru yang
menandai angka statistik pola yang dipatok beku di berkas tes."

## 7. Penilaian di luar dua sebab + status E-22

**Tidak ada sebab ketiga.** Seluruh sub-pemeriksaan lain pada kesepuluh tes
yang FAIL dinyatakan LULUS oleh catatan "actual" tes itu sendiri: nilai F05
pada T52 cocok dengan hitungan independen basis data; probe pelanggaran
kontrak pada T58 dan SC01 (kata terlarang, label skenario, kelebihan item,
field hilang, tipe salah) tetap ditolak kontrak dengan benar; identitas blok
keluarga P pada T80 identik dengan hitungan ulang; lapisan arah/proposisi/
sitasi pemeriksa sehat (T131 sub (b)–(d), T139 tidak termasuk yang FAIL).
Isi snapshot #67 benar; yang berbunyi adalah dua kontrak di sekelilingnya.

**E-22** (entri registri kelas ekspektasi beku — tes menilai keadaan
tersimpan yang sah berubah): instans W08 run #67 **ditambahkan** ke rujukan
E-22 ronde ini. Penilaian status jaga: **tetap PARSIAL**, dengan alasan yang
kini lebih tajam — tes-tes instans ini ditulis 2026-12-03 (D138-G/D140-G/
D150-G), yaitu **sesudah** pola penyembuhan D145-G ada dan seera dengan
D148-G, namun tetap ditulis dengan angka beku. Penyembuhan per-tes terbukti
tidak mencegah instans baru; celah pengawal yang tersisa persis adalah
ketiadaan penjaga kelas — yang dirumuskan sebagai F-B2. Status tidak
diturunkan ke AKTIF-penuh karena mekanisme rekonsiliasi terdokumentasi tetap
bekerja (kedua sebab terpetakan dari catatan tes sendiri dalam verifikasi
pagi yang sama), dan tidak dinaikkan ke PENUH karena kelasnya baru saja
kambuh.

## 8. Pencatatan ronde ini

- Dokumen ini + amplop pesan MSG-GBG-20261204-003 (di kepala dokumen).
- Entri RUN_LOG (log semua run tercatat) `diagnosis-gerbang-67-20261204`.
- Rujukan E-22 ditambah instans W08 run #67; status pengawal tetap "parsial".
- Substrat diregenerasi (learning_cycle.py all); cek-nomor BERSIH.
- Tidak berubah: kode produksi, berkas tes, ambang gerbang, anggaran konteks
  8.000, kalibrasi beku, anchor, kontrak/skema, PENILAIAN_GERBANG; produksi
  tidak disentuh; tanpa sinkron.
