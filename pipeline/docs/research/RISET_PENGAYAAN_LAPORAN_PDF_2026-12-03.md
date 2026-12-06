# Riset Pengayaan Laporan PDF (M13 v2) — 2026-12-03

Dokumen riset pendamping pembangunan ulang `report_engine.py` menjadi
v2, atas perintah user 2026-12-03 00:39 WIB (pengayaan isi + grafis +
timestamp + visual), koreksi user 00:40 WIB, aturan berkas user
00:40 WIB, dan tambahan kesegaran user 00:44 WIB. Bahasa dokumen ini
teknis; isi PDF-nya sendiri tetap bahasa awam.

## 0. Koreksi mandat (tercatat agar tidak salah tafsir di masa depan)

- User menyebut "laporan harian, bulanan dan dokter", lalu
  MENGOREKSI pada 00:40 WIB: yang dimaksud adalah laporan **7 hari,
  sebulan, dan dokter**. **TIDAK ada format "Laporan Harian"** —
  format keempat itu tidak pernah diminta dan tidak dibangun.
- Tiga format tetap: `mingguan` (7 hari), `bulanan` (sebulan =
  periode 30 hari bergulir, diberi label jujur), `klinis`
  (Ringkasan Dokter).
- Nama tampilan di dalam PDF memakai sebutan periode yang jelas
  sesuai kata user: **"Laporan 7 Hari"**, **"Laporan Sebulan"**,
  **"Ringkasan Dokter"**. Nama berkas TIDAK diubah
  (`Laporan_Mingguan_<tanggal>.pdf`, `Laporan_Bulanan_<tanggal>.pdf`,
  `Doctor_Brief_<tanggal>.pdf`) karena kartu Space membaca berkas
  lewat daftar putih nama yang ketat; mengubah pola nama akan
  memutus jalur sajian. Penamaan kartu di Space diselaraskan pada
  kesempatan edit Space berikutnya (di luar ronde ini).

## 1. Aturan berkas laporan (resmi, dari user 00:40 + 00:44 WIB)

1. **Alur resmi**: PDF TIDAK dibuat saat tombol diklik. Laporan
   dibuat pipeline lebih dulu — `report_engine` berjalan sesudah
   sinkron manual berhasil dan bila diminta eksplisit di chat.
   Aplikasi hanya menyajikan berkas jadi terbaru; klik unduh =
   mengambil berkas yang sudah ada, tanpa menunggu pembuatan.
2. **Penyimpanan & retensi**: berkas sajian hidup di
   `docs/laporan_contoh/` dengan pola nama `Format_Tanggal`. Yang
   disajikan selalu yang terbaru per format. Arsip dibatasi:
   **maksimal 7 berkas terakhir per format**; sisanya dipangkas
   otomatis oleh langkah pembuatan (di v2: `report_engine`
   memangkas folder keluaran untuk format yang baru dibuat, sesudah
   berkas baru tertulis). Ukuran per berkas kecil (±6–13 KB di v1;
   v2 lebih besar karena lebih kaya, tetap puluhan KB) tetapi
   aturan tetap ditulis dan dijalankan.
3. **Sisi aplikasi**: salinan blob di Space per format DIGANTI
   (bukan ditumpuk) setiap berkas baru masuk — Space menyimpan
   maksimal satu salinan per format. (Aturan sisi Space; ronde ini
   tidak mengedit Space.)
4. **Kesegaran — dua cap waktu wajib di setiap PDF**:
   (1) **"Data sampai: <tanggal data terakhir di basis data>"** dan
   (2) **"Dibuat: <timestamp pembuatan, WIB>"**, tampil di sampul
   dan kaki halaman. Prinsipnya: laporan hanya bisa berisi data
   sampai sinkron terakhir (data Garmin hanya masuk lewat sinkron),
   jadi pembuatan sesudah sinkron berhasil adalah bentuk paling
   segar yang mungkin; pembuatan ulang tanpa sinkron baru hanya
   mengganti cap waktu, bukan isi. Acuan sinkron terakhir (nomor +
   jam selesai + hasil gerbang dari tabel `sync_log`) ikut
   dicantumkan di sampul.
5. **Titik masuk mandiri**: `report_engine.py` dapat dipanggil
   langsung (`--jenis --tanggal --keluaran [--db] [--snapshot]`),
   sehingga pembuatan atas permintaan di chat cukup menjalankan
   satu perintah. Pengaitan otomatis ke langkah pasca-sinkron
   dicatat sebagai aturan yang DIHUBUNGKAN saat ronde sinkron
   mendarat — ronde ini tidak menyentuh `sync.py`.

## 2. Inventaris data internal (diperiksa dari salinan history.db + snapshot, 3 Des 2026)

Keadaan data: `daily` 63 hari (1 Okt – 2 Des 2026), `activities` 32
sesi, `activity_series` 11 sesi berseri, `hr_series` 33.269 titik /
63 hari, `bb_series` 63 hari, `derived_daily` 5 metrik s/d 3 Des,
`completeness` 63 hari, `life_events` 0 baris, `health_records`
0 baris. Snapshot memuat blok blueprint lengkap (kesiapan,
bebanLatihan, pelatihTidur, penghubungKejadian 10 pola terbit /
7 ditahan, wawasanAtAGlance 5 item, healthspan, pergeseranPola,
kartuHarian, ambientStrain).

### 2a. Laporan 7 Hari (mingguan)

| Data | Status | Sumber |
|---|---|---|
| 4 angka kunci vs median 28 hari (RHR, HRV, tidur, langkah) | WAJIB (sudah ada v1) | daily |
| Kartu KPI ringkas (nilai + arah vs kebiasaan) | BARU v2 | turunan angka kunci |
| Beban TRIMP harian + ACWR Banister | WAJIB (sudah ada) | activities + daily |
| ATL / CTL / TSB (EWMA Banister τ7/τ42 dari seri TRIMP penuh) | BARU v2 | dihitung mesin laporan |
| Grafik kombinasi batang TRIMP + garis tidur + HRV 7 hari | WAJIB (sudah ada) | daily + TRIMP |
| Pita ritme tidur 7 malam (mulai–bangun di sumbu 18.00–12.00) | BARU v2 (grafik M13 "Sleep Rhythm band") | daily.sleep_start/end |
| Komposisi tahap tidur (dalam/ringan/REM/terbangun, nilai tengah %) | BARU v2 | daily sleep_*_seconds (61 malam terisi) |
| Konsistensi tidur 14 malam (SD mulai/bangun/titik tengah) | BARU v2 | daily sleep_start/end |
| Pelatih tidur: kebutuhan malam ini, target jam tidur, utang 7 hari | BARU v2 (dikutip apa adanya) | snapshot.pelatihTidur (dihitung pipeline) |
| Laju isi ulang Body Battery (poin/jam tidur, nilai tengah) | BARU v2 | daily bb_charged ÷ tidur_jam |
| Stres hari olahraga vs tanpa olahraga | WAJIB (sudah ada) | daily + activities |
| Narasi deterministik + 3 fokus minggu depan | WAJIB (sudah ada) | templat dari angka |
| Penanda derived hari tercatat terakhir (z/posisi vs baseline) | WAJIB (sudah ada, digeser ke hari tercatat terakhir dalam pekan) | derived_daily |
| Pola terbit gerbang statistik (3 terkuat) | BARU v2 — bagian "Wawasan yang berpengaruh" | snapshot.penghubungKejadian |
| Item wawasan mesin insight (maks 3) | BARU v2 — item "skenario-hutang-7hari" DIKECUALIKAN (kartu proyeksi itu dihapus user dari aplikasi; tidak dihidupkan lagi lewat PDF) | snapshot.wawasanAtAGlance |
| Rincian harian 7 hari + kelengkapan rentang | WAJIB (sudah ada) | daily + completeness |
| Skor kesiapan M1 dihitung ulang di mesin laporan | TIDAK — risiko menyimpang dari kesiapan.py; snapshot per salinan ini bahkan kosong komponennya, jadi tidak dikutip juga | — |

### 2b. Laporan Sebulan (bulanan, 30 hari)

| Data | Status | Sumber |
|---|---|---|
| Sorotan utama + pergeseran paruh awal vs akhir | WAJIB (sudah ada) | daily |
| Garis waktu Beban vs Pemulihan 30 hari (batang TRIMP + garis Body Battery maks) | BARU v2 (grafik M13 "Load vs Recovery timeline") | TRIMP + daily |
| Peta panas tidur sebulan | WAJIB (sudah ada) | daily |
| Hari kerja vs akhir pekan | WAJIB (sudah ada) | daily |
| Peta tebing tidur (kelompok durasi → HRV malam berikut & RHR esok, per kelompok: n + label keyakinan) | BARU v2 | dihitung mesin laporan dari daily |
| Tabel korelasi Spearman 8 pasangan + label Confidence Guardrail | DIPERLUAS v2 (v1: 5 pasangan Pearson) — lihat Bagian 3 | daily |
| Grafik sebar kuadran: napas tidur vs HRV (pasangan terkuat) | BARU v2 (v1: tidur vs HRV) | daily |
| Peta panas ritme hari (hari × jam, nilai tengah detak dari hr_series) | BARU v2 (grafik M13 "Day-Rhythm Heatmap") | hr_series (33 rb titik) |
| Komposisi multi-olahraga: batang mendatar + tabel | DIPERLUAS v2 (v1: tabel saja) | activities |
| Wawasan yang berpengaruh: 5 pola terbit terkuat + catatan pergeseran pola RHR (19 Nov, 52,5 → 48,0, status "sedang dipantau", 5/5 konfigurasi) | BARU v2 | snapshot.penghubungKejadian + analisisPascaOlahraga.pergeseranPola |
| Catatan kejadian hidup + MCU | WAJIB (sudah ada; keduanya 0 baris → tampil kosong berlabel persis) | life_events + health_records |
| Arah bulan depan + batas data | WAJIB (sudah ada) | templat |
| Konteks cuaca personal | TIDAK — uji cuaca proyek: tidak ada pola personal yang lolos ambang; cuaca hanya sah sebagai konteks literatur umum di kartu harian aplikasi, bukan di PDF | — |
| Beban di luar olahraga (ambient) | TIDAK untuk ronde ini — blok snapshot-nya sedang menjadi subjek ronde perbaikan sinkron/ambient yang berjalan paralel; menghindari menerbitkan angka yang sedang diperkarakan | — |

### 2c. Ringkasan Dokter (klinis)

| Data | Status | Sumber |
|---|---|---|
| Tabel tren fisiologi per bulan (RHR, HRV, tidur, BB, stres, SpO2) | WAJIB (sudah ada) | daily |
| Grafik tren HRV + RHR seluruh periode | WAJIB (sudah ada) | daily |
| Tabel rekor & ekstrem (nilai + tanggal: HRV tertinggi, RHR terendah, tidur terpanjang/tersingkat, langkah terbanyak, stres tertinggi) | BARU v2 | daily |
| Arsitektur tidur ringkas (bagian tahap tidur + napas tidur + SpO2 rata-rata) | BARU v2 (satu baris padat klinis) | daily |
| Pola terbit gerbang statistik (3 terkuat, satu baris per pola, bahasa non-diagnostik) | BARU v2 | snapshot.penghubungKejadian |
| Linimasa kejadian hidup + tabel MCU berlabel rujukan | WAJIB (sudah ada; 0 baris → kosong berlabel persis — frasa terkunci T102 dipertahankan) | life_events + health_records |
| Lembar pertanyaan untuk dokter (2–3 soal templat dari angka) | WAJIB (sudah ada) | templat |
| Diagnosis / vonis / "usia biologis" | TIDAK — dilarang blueprint & etika laporan; bahasa tetap non-diagnostik | — |

## 3. Korelasi: yang sah, yang baru, yang ditolak

Pagar proyek yang berlaku: klaim pola resmi hanya dari
`penghubungKejadian` yang LULUS gerbang statistik penegak
(pingouin: KI 95% tidak menyentuh 0 + lolos FDR). Korelasi yang
dihitung sendiri mesin laporan berstatus EKSPLORATORI: wajib tampil
dengan N + label Confidence Guardrail (N<4 data belum cukup;
4–7 indikasi awal; ≥8 pola) DAN keterangan bahwa ini korelasi
sederhana, bukan pola gerbang. v2 memakai **Spearman** (konsisten
dengan mesin pola proyek) menggantikan Pearson v1.

Angka nyata (dihitung dari salinan DB 3 Des 2026; jendela 30 hari
berakhir 2 Des 2026 untuk tabel Bulanan):

| Pasangan | N (30h) | rho Spearman | Dipakai |
|---|---|---|---|
| Napas saat tidur → HRV malam yang sama | 30 | **−0,84** | Tabel + grafik sebar Bulanan |
| Menit intensitas → HRV malam berikutnya | 29 | **−0,83** | Tabel Bulanan |
| Skor tidur → HRV malam yang sama | 30 | +0,62 | Tabel Bulanan |
| Skor tidur → stres hari yang sama | 30 | −0,61 | Tabel Bulanan |
| Tidur → Body Battery tertinggi | 30 | +0,58 | Tabel Bulanan |
| Tidur → HRV malam yang sama | 30 | +0,40 | Tabel Bulanan |
| Tidur → Body Battery terisi | 30 | +0,43 | Tabel Bulanan |
| Stres → HRV malam berikutnya | 29 | −0,26 | Tabel Bulanan (lemah, ditandai) |
| Tidur → detak istirahat esok | 29 | +0,07 | DITOLAK dari tabel — hampir nol; cukup dicatat di sini sebagai contoh jujur (sejalan temuan audit chat AI: hubungan ini sangat lemah) |
| Langkah → tidur malam yang sama | 30 | +0,03 | DITOLAK — hampir nol |
| Napas tidur → detak istirahat esok | 29 | +0,07 | DITOLAK pada jendela 30 hari (pada 63 hari pun hanya +0,11) |

Pola terbit gerbang (untuk bagian "Wawasan yang berpengaruh",
dikutip utuh dengan kekuatan + jumlah pasangan + nilai tengah
kedua kelompok): terkuat P3a olahraga berat → HRV malam berikut
(−0,73; 61 pasangan; nilai tengah 60 vs 87 ms), disusul keluarga
tenis (P3d/P3e/P3f), tidur <5 jam → HRV/BB/stres (P2a/P6a/P6b/P1b),
dan P3b/P3c. Keselarasan silang: rho eksploratori napas→HRV 63 hari
= −0,81 persis temuan gerbang −0,81; intensitas→HRV berikut −0,74
vs pola gerbang −0,73 — dua jalur hitung independen memberi angka
yang sama, memperkuat kepercayaan pada tabel eksploratori.

## 4. Referensi luar (desain laporan kesehatan sejenis)

Sumber: riset web bawaan 3 Des 2026 (perbandingan WHOOP/Oura/Garmin
dari dailystoke.com, welltory.com, athleterx.com, joincentury.app).

DIADOPSI:
- **Satu angka utama + pita warna + daftar kontributor** (WHOOP
  Recovery hijau/kuning/merah; Oura Readiness dengan kontributor):
  diwujudkan sebagai kartu KPI (nilai besar + arah vs kebiasaan
  sendiri) — BUKAN skor gabungan baru; angka-angkanya tetap metrik
  asli yang transparan.
- **Kebutuhan tidur yang menyesuaikan** (WHOOP Sleep Need; di
  proyek ini sudah ada Pelatih Tidur blueprint): dikutip di
  Laporan 7 Hari.
- **Komposisi tahap tidur sebagai visual** (Oura/Garmin sleep
  stages): batang tahap tidur bertumpuk satu baris.
- **Penekanan keteraturan jadwal tidur** (Oura timing/regularity):
  konsistensi 14 malam (SD mulai/bangun/titik tengah).
- **Konteks baseline pribadi di semua perbandingan** (Garmin HRV
  Status vs baseline 3 pekan): sudah menjadi prinsip proyek
  (median 28 hari), dipertahankan dan ditegaskan di teks.
- **Ringkasan klinis padat satu halaman yang bisa dipindai 1–2
  menit** (target blueprint M13): tabel tren + ekstrem + pola
  ringkas, tanpa narasi panjang.

DITOLAK:
- Skor kepemilikan kotak-hitam (Recovery/Strain/Readiness sebagai
  angka tunggal tanpa rumus terbuka) — proyek hanya memakai rumus
  transparan blueprint.
- "WHOOP Age / usia biologis" dan sejenisnya — blueprint M9
  melarang mengarang usia biologis yang tidak tervalidasi.
- Bahasa gamifikasi/langganan (target strain untuk dikejar,
  banner promosi) — laporan ini dokumen data pribadi, bukan
  produk engagement.
- Menghubungkan titik data yang hilang (grafik yang menyambung
  celah) — pagar skill scientific-visualization: celah tampil
  sebagai celah.

## 5. Perburuan skill pendukung (Aturan Seleksi Netral)

Kandidat dibandingkan head-to-head (kualitas isi/metode,
pemeliharaan, lisensi/kesesuaian, bukti):

| Kandidat | Isi | Vonis |
|---|---|---|
| **Incumbent: reportlab (venv proyek) + skill scientific-visualization + scientific-writing (sudah terpasang)** | Mesin vektor deterministik yang sudah teruji T102; skill visualisasi memberi pagar kejujuran grafik (jangan menyambung data hilang, jangan melebihkan sumbu, warna redundan) | **MENANG — dipertahankan.** Nol dependensi runtime baru; keluaran vektor layak cetak; seluruh angka tetap dihitung kode proyek |
| pro-report-builder (thatrebeccarae/claude-marketing, skillzs.dev) | Laporan konsultasi HTML → PDF via Chrome headless; sistem desain (sampul gelap, kartu KPI, kotak callout) | TIDAK dipasang — mengganti mesin berarti membuang jalur teruji + menambah dependensi peramban; **elemen desainnya diadopsi** (sampul, kartu KPI, kotak rekomendasi) ke reportlab |
| pdf-design (mcpmarket, 41 bintang GitHub) | Desain PDF dari HTML + pratinjau interaktif + unggah Drive | TIDAK — orientasi proposal/nonprofit, alur interaktif tidak cocok untuk pipeline deterministik |
| report-generator (guia-matthieu) | Laporan pemasaran dari templat + weasyprint | TIDAK — domain pemasaran, tumpang tindih tanpa keunggulan untuk data kesehatan |
| agent-skills "typst it" (awesomeskills.dev) | Penulisan laporan teknis Typst bergaya LaTeX | TIDAK — mengganti seluruh mesin ke Typst untuk gaya jurnal; tidak sebanding dengan biaya migrasi + uji ulang |

Kesimpulan: **tidak ada skill baru yang dipasang ronde ini** —
incumbent menang secara objektif pada kesesuaian (sudah terintegrasi
dan teruji), dan kebutuhan desain dipenuhi dengan mengadopsi elemen
desain terbaik kandidat ke mesin yang ada. Ini hasil yang sah
menurut aturan seleksi netral (sumber tidak memberi poin; kualitas
+ kesesuaian yang menentukan).

## 6. Rancangan v2 (yang dibangun)

Bersama di semua format: pita sampul (judul periode + periode data
+ dua cap waktu + acuan sinkron terakhir), kartu KPI, kepala bagian
beraksen, kaki halaman bernomor "Halaman X dari Y" + cap waktu
pembuatan, palet layak-cetak (slate + hijau aksen aplikasi, latar
putih — tema gelas gelap aplikasi TIDAK disalin ke kertas).

- **Laporan 7 Hari** (anggaran 2–3 hlm): sampul+KPI → angka kunci vs
  kebiasaan → grafik kombinasi 7 hari → pita ritme tidur + tahap
  tidur + konsistensi → pelatih tidur (kutipan snapshot) → stres
  olahraga vs biasa + narasi + penanda derived → wawasan yang
  berpengaruh (pola gerbang + item insight) → fokus minggu depan →
  rincian harian + kelengkapan.
- **Laporan Sebulan** (anggaran 4–5 hlm): sampul+sorotan+KPI →
  pergeseran paruh + garis waktu beban vs pemulihan → peta tidur +
  hari kerja/akhir pekan + peta tebing → korelasi Spearman + sebar
  kuadran + peta panas ritme hari → komposisi olahraga (batang +
  tabel) + wawasan berpengaruh + kejadian hidup + MCU → arah bulan
  depan + batas data + metode & cap waktu.
- **Ringkasan Dokter** (anggaran 1 hlm + lembar pertanyaan): sampul
  ringkas → cakupan → tren per bulan → grafik tren → rekor &
  ekstrem → arsitektur tidur satu baris → pola terbit ringkas →
  linimasa hidup → MCU → (lembar 2) pertanyaan + catatan bahasa +
  sumber & cap waktu.

Kontrak lama yang DIPERTAHANKAN (dikunci T102 tests_pipeline):
rentang halaman (2–3 / 4–5 / 1–2), kalimat rata-rata tidur pekan,
frasa persis "belum ada data MCU tercatat" dan "Belum ada catatan
kejadian hidup" pada Ringkasan Dokter, keluaran `--info` satu baris
JSON, dan seluruh definisi jendela/metode v1.

## 7. Batas jujur

- Snapshot yang dibaca adalah snapshot terakhir saat pembuatan;
  bila snapshot lebih tua dari basis data, bagian kutipan snapshot
  (pola, wawasan, pelatih tidur) menyatakan tanggal snapshot-nya.
  Mesin tetap utuh berjalan tanpa snapshot (bagian itu dilewati
  dengan catatan).
- Korelasi eksploratori BUKAN pola resmi; pola resmi hanya dari
  gerbang statistik. Keduanya diberi label berbeda di dalam PDF.
- life_events & health_records masih 0 baris — bagian terkait
  tampil kosong berlabel, tidak dikarang.
- Data cuaca tidak masuk PDF (tidak ada pola personal yang lolos).
- Blok ambient (Beban di luar olahraga) sengaja belum masuk PDF
  ronde ini karena sedang ditangani ronde paralel.

## 8. Aturan pembatas data (user, 2026-12-03 00:45 WIB)

- **Data hari berjalan TIDAK PERNAH masuk laporan** — hari ini
  belum selesai dan datanya masih sebagian. Batas data setiap
  laporan = **hari lengkap terakhir (kemarin, Asia/Jakarta)**
  relatif terhadap tanggal pembuatan: jendela 7 hari dan sebulan
  berakhir pada hari lengkap terakhir itu.
- Baris hari berjalan yang mungkin sudah ada di basis data (hasil
  sinkron pagi) dikeluarkan dari SEMUA rata-rata, korelasi, dan
  grafik laporan. Di mesin: tanggal data efektif = tanggal
  pembuatan − 1 hari; cap "Data sampai:" selalu menyebut hari
  lengkap terakhir yang benar-benar dipakai (tanggal data
  terakhir di basis data yang tidak melewati batas itu).
- Konsekuensi tercatat untuk pemilik tests_pipeline.py: T102
  lama mengoper mesin dengan `--tanggal` = tanggal data terakhir
  dan memeriksa jendela berakhir pada tanggal itu; dengan aturan
  baru, `--tanggal` adalah tanggal PEMBUATAN dan jendelanya
  berakhir sehari sebelumnya — ekspektasi T102 perlu disesuaikan
  pemiliknya. Ronde ini tidak menyentuh tests_pipeline.py sesuai
  catatan koordinasi.
- Dikunci oleh tes di tests_report.py: pembuatan bertanggal X
  hanya memakai data ≤ X−1, dibuktikan dengan baris hari X
  berekstrem yang tidak mengubah angka laporan.

## 9. Hasil bangun (terverifikasi 2026-12-03 ±01:00 WIB)

- Mesin v2 terpasang sebagai report_engine.py proyek (dibangun di
  atas v1; seluruh bagian v1 dipertahankan). Contoh resmi
  bertanggal pembuatan 2026-12-03, data sampai 2 Des 2026:
  Laporan_Mingguan_2026-12-03.pdf (3 hlm, 13.796 byte),
  Laporan_Bulanan_2026-12-03.pdf (5 hlm, 22.968 byte),
  Doctor_Brief_2026-12-03.pdf (2 hlm, 8.378 byte) — kesepuluh
  halaman dirender ke gambar dan dinilai visual: bersih.
- Korelasi Spearman terukur (jendela 30 hari): napas tidur→HRV
  −0,84 (N=30); menit gerak aktif→HRV malam berikut −0,83 (N=29);
  skor tidur→stres −0,61 (N=30); tidur→Baterai terisi ulang +0,43
  (N=30); stres→HRV berikut −0,26 (N=29). ATL/CTL/TSB per 2 Des:
  55,2 / 40,6 / −15,2.
- Kutipan pola dari snapshot memakai bentuk singkat yang mematuhi
  aturan pakai blok penghubung kejadian (frasa wajib + jumlah
  pasangan + contoh tanggal), bukan mengulang kutipan penuh.
- tests_report.py: 15/15 PASS (R01–R09). Catatan koordinasi:
  ekspektasi jendela T102 di tests_pipeline.py perlu digeser satu
  hari oleh pemiliknya mengikuti aturan batas hari lengkap
  terakhir (D129-G butir g).
- Pengungkapan proses: /tmp terhapus oleh mulai-ulang layanan di
  tengah ronde; berkas kerja dibangun ulang dari salinan v1 di
  ~/workspace/report_work (dipertahankan sebagai bukti kerja).
