# REVISI EKSPETASI TES T80/T84/T121/T126 — 2026-12-03

**Sumber perintah:** persetujuan user 2026-12-03 13:44 WIB
("Setujui keduanya: (1) + (2)") atas rekomendasi Diagnostics
Supervisor (MSG-GBG-20261203-044, butir PERLU KEPUTUSAN 2).
**Pemilik:** Computation + Verification Gate. **Pelaksana:**
koordinator pelaksana di bawah piagam mereka; **koordinator
akhir:** Muse agen induk (D133-G). Tercatat **D145-G /
Entri 80-G** (reservasi nomor terpusat, cek-nomor BERSIH).
Cadangan pra-ronde: `garmin_base_graph_backup_tesrevisi_pre/`
(1.389 berkas, SHA-256 terverifikasi). Produksi tidak
disentuh; tanpa sinkron; snapshot tersimpan tidak dibangun
ulang; **kode produksi tidak diubah — hanya
`tests_pipeline.py` + pencatatan.**

Mengubah apa yang diasertikan tes = perubahan kontrak tes;
dasar sahnya adalah keputusan user di atas. Diagnosis 044
membuktikan keempat FAIL ini bukan cacat mekanisme: blok
nyata identik (shim delta basi) dan nilai beku kalah oleh
data yang bergerak sah (mekanisme benar di semua aktual).

---

## Bentuk lama → bentuk baru per tes

### T80 — shim delta pensiun dicabut
- **Lama:** blok payload dan hitung-ulang dinormalisasi
  (dua penghitung dibuang dari perbandingan) dan diasertikan
  selisih penghitung == jumlah pola pensiun (1). Pada data
  kini kedua blok **identik persis** (selisih 0) → FAIL semu.
- **Baru:** identitas penuh `blok == ulang` tanpa
  normalisasi, plus asersi keadaan akhir langsung: P5 absen
  dari himpunan uji (`penghubung_kejadian.hitung_semua`),
  jumlah pola diuji == 16 (modul dan kedua blok), entri
  `POLA_DIPENSIUNKAN["P5"]` tercatat berisi judul +
  catatanMetodis, dan W08 tetap terbit di blok `polaWawasan`
  snapshot.
- **Hasil:** PASS — identik; diuji 16; catatan metodis 375
  karakter; W08 di antara 11 pola W terbit.

### T84 — shim gerbangPola dicabut
- **Lama:** sub-blok `gerbangPola` dikeluarkan dari
  perbandingan identitas dan diasertikan selisih id ==
  {P5} dengan himpunan TERBIT sama. Blok nyata identik
  penuh → FAIL semu.
- **Baru:** identitas penuh `blok == ulang` termasuk
  gerbangPola, plus asersi langsung: gerbangPola menilai
  16 pola, P5 absen, himpunan TERBIT hitung-ulang ==
  tersimpan.
- **Hasil:** PASS — identik penuh.

### T121 — titik beku diganti kasus dinamis + acuan terhitung ulang
- **Lama (b):** titik periksa beku hari verifikasi D142-G —
  1 Des skor 64/Kuning, 2 Des zMentah −8,77 → z −3,0,
  23 Okt sebab batas_tidur. Data bergerak sah (1 Des 60;
  zMentah −5,26) → FAIL semu; asersi mekanisme (a) sendiri
  selalu benar.
- **Baru (b):** kasus dipilih dari data berjalan saat tes
  berjalan, angka pembanding dihitung ulang independen:
  (i) kasus batas tidur memotong — tidur malam dari tabel
  `daily` mentah < ambang dasar (0,5 × kebutuhanTidurJam
  config), skor akhir == 33, zona Merah, sebabZona
  `batas_tidur`, label "Merah karena batas tidur";
  (ii) kasus batas HRV memotong — skor 33, sebab/label
  batas HRV, z HRV terbit ≤ −2; (iii) kasus Merah tanpa
  batas memotong — sebabZona `skor_rendah`, label "Merah
  karena skor rendah"; (iv) kasus z terjepit — zMentah
  dibandingkan ke z hitung-ulang `baselines.z_hitung_langsung`
  (toleransi 0,02) dan z terbit == jepit(z acuan) dibulatkan.
  Syarat minimal: ≥ 1 kasus batas tidur, ≥ 1 skor rendah,
  ≥ 1 z terjepit (himpunan kosong = FAIL, D18). Di (a)
  ditambah arah balik pemicu: tidur < ambang dasar WAJIB
  menyalakan batas jenis tidur.
- **Hasil:** PASS — (a) 48 terbit, 12 batas aktif, 6
  terpotong, zona 15/31/2, 0 pelanggaran; (b) 5 kasus batas
  tidur, 1 batas HRV, 9 skor rendah, 2 z terjepit
  (25 Nov −3,5; 2 Des −5,26 — keduanya → −3,0), 0 salah;
  (c) kalibrasi beku 8 utuh.

### T126 — jumlah beku diganti acuan independen tiga arah
- **Lama (b):** hitungan `lolos_metrik` dibandingkan ke
  literal beku 25/20. Satu hari lagi menjadi FINAL menggeser
  keduanya secara sah (26/21) → FAIL semu.
- **Baru (b):** aturan SI-18 ditulis ulang di dalam tes
  dari tabel mentah TANPA memanggil `lolos_metrik` (FINAL +
  tidak dikecualikan + syarat metrik + nilai metrik hadir,
  definisi n_valid D32), lalu tiga arah wajib sepakat:
  acuan independen == `lolos_metrik` (+ nilai hadir) ==
  `n_valid` hasil `compute_and_store` pada salinan DB
  untuk tanggal target.
- **Hasil:** PASS — hrv 26/26/26, stres 21/21/21 (dari 28
  hari jendela); (a) fixture dan (c) kesetaraan jalur utuh.

## Bukti mutasi (gigi wajib, D18)

Harness mutasi (monkeypatch modul produksi, lalu pulih)
membuktikan setiap tes revisi tetap bisa FAIL:

| Tes | Mutasi | Hasil |
|---|---|---|
| T80 | registri `POLA_DIPENSIUNKAN` dikosongkan | FAIL (check keadaan akhir) |
| T80 | W08 dihapus dari blok polaWawasan snapshot | FAIL (check W08) |
| T84 | P5 disuntikkan kembali ke `gerbangPola` hitung-ulang | FAIL (identitas penuh) |
| T121 | z tidak dijepit (z := zMentah) | FAIL di (a) dan (b) |
| T121 | batas dipaksa dari kebutuhan mengambang (aktif pada 17 Okt, tidur 4,65 jam ≥ 4,0) | FAIL di (a) dan (b) |
| T121 | sebabZona batas_tidur ditukar ke skor_rendah | FAIL di (a) dan (b) |
| T126 | `lolos_metrik` diganti aturan lama (malam juga menuntut siang PENUH/STANDAR) | FAIL di (a) dan (b) — acuan independen menangkapnya walau kedua jalur modul bergerak bersama |

## Verifikasi ronde

- Suite keadaan penuh: **162 PASS / 0 FAIL / 0 WARN** —
  tepatnya: jalan penuh pertama 161 PASS / 1 FAIL dengan
  satu-satunya FAIL **K01** yang canary-nya gagal *berjalan*
  karena HTTP 504 server Garmin saat meminta token (bukan
  kegagalan asersi; dua check K01 lain lulus); K01 dijalankan
  ulang segera sesudahnya pada data yang sama → **PASS**
  (0 temuan pola, canary 0 temuan dari 1.140 sumber). Empat
  tes revisi PASS di kedua jalan. Sebelum revisi: 158 PASS /
  4 FAIL (D144-G) dengan keempat FAIL persis butir ini.
- Hermetik **6/6 PASS**; laporan **15/15 PASS**; py_compile
  bersih.
- Manifes kode ditulis ulang dan check OK (53 berkas) —
  sinkron berikutnya tidak terblokir "kode berubah di luar
  deploy".
- cek-nomor **BERSIH** (keputusan terakhir 145, entri
  terakhir 80, tanpa ganda); cek-substrat tanpa peringatan
  baru di luar keadaan yang sudah tercatat (TERBIT-BELUM-
  TERMUAT #63 warisan E-21 tetap ada — bukan temuan ronde
  ini; penutupannya menunggu butir (1) pemicu penyelamat).
- Tidak diubah: kode produksi apa pun, anchor beku
  A1–A10, kalibrasi beku, ambang gerbang, schemaVersion 7,
  sakelar D131-G; produksi tidak disentuh. E-21 tetap AKTIF.

---

### MSG-GBG-20261203-047
- DARI: Computation + Verification Gate · KE: Orchestrator, Diagnostics Supervisor · JENIS: LEARNING_SHARE
- TOPIK: Ekspektasi T80/T84/T121/T126 direvisi ke keadaan akhir + acuan terhitung ulang (D145-G, keputusan kontrak tes user 13:44)
- ISI: Shim delta pensiun P5 dicabut dari T80/T84 — kedua tes kini mengasertikan identitas penuh blok == hitung-ulang dan keadaan akhir langsung (P5 absen dari himpunan uji, 16 pola diuji, entri pensiun + catatan metodis tercatat, W08 tetap terbit, gerbangPola 16 pola tanpa P5). Titik beku T121 (1 Des 64; zMentah −8,77) diganti kasus dinamis dari data berjalan dengan acuan independen (tidur mentah daily; z dari baselines.z_hitung_langsung): 5 kasus batas tidur, 1 batas HRV, 9 skor rendah, 2 z terjepit — 0 salah; arah balik pemicu batas ditambahkan ke (a). Jumlah beku T126 (25/20) diganti acuan aturan SI-18 yang ditulis ulang di tes: tiga arah sepakat 26/26/26 (hrv) dan 21/21/21 (stres). Gigi terbukti lewat 7 mutasi terarah — semuanya FAIL, termasuk aturan lama SI-18 yang ditangkap acuan independen walau kedua jalur modul bergerak bersama. Suite keadaan 162/162 PASS (K01 sempat gagal-jalan karena HTTP 504 Garmin, PASS pada jalan ulang di data yang sama); hermetik 6/6; laporan 15/15; manifes 53 berkas check OK. Tidak ada kode produksi yang berubah; tidak ada cacat mekanisme nyata yang ditemukan tes revisi.
