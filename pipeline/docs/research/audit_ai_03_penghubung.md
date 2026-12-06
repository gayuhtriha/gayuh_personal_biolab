# Audit AI-03 — Pola yang Berulang di Datamu

Laporan prototipe Mesin Penghubung Kejadian, agen computation, Gayuh BioLab Graph (salinan). Semua angka dihitung skrip `audit_ai_penghubung_kejadian.py` dari `history.db` (2026-10-01 sampai 2026-12-01, 62 hari), basis data dibuka hanya-baca. Ini pola yang berulang di datamu sendiri — bukan klaim sebab-akibat dan bukan nasihat medis.

Dari **17 hubungan yang diuji, 10 lolos ambang terbit dan 7 ditahan** (angkanya tetap ditampilkan di lampiran, tidak disembunyikan).

Catatan penting sebelum membaca: catatan kejadian hidup (sakit, perjalanan, obat) masih kosong, jadi tidak ada hari yang dikecualikan dari hitungan. Dan tidurmu pada periode ini umumnya pendek — nilai tengahnya hanya sekitar 4,6 jam, dan hanya 3 dari 60 malam yang mencapai 7 jam. Karena itu kelompok perbandingan tidur di laporan ini adalah "kurang dari 5 jam" melawan "5 jam atau lebih" — kelompok kedua itu artinya "lebih panjang dari biasanya", bukan "cukup".

## Pola yang lolos ambang (TERBIT)

### P1b — Setelah malam yang pendek, stres hari itu cenderung lebih tinggi

- Perbandingan: median hasil pada kelompok "Tidur < 5 jam" = 28 (dari 42 hari), melawan "Tidur >= 5 jam" = 26 (dari 18 hari). Selisihnya 2.
- Kekuatan pola (korelasi peringkat Spearman): -0,43 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-10-12 (prediktor 3,73, hasil 59); 2026-11-02 (prediktor 1,88, hasil 55); 2026-11-03 (prediktor 4,88, hasil 39).

### P2a — Malam tidur yang lebih panjang cenderung sejalan dengan HRV malam itu yang lebih tinggi

- Perbandingan: median hasil pada kelompok "Tidur < 5 jam" = 78,5 (dari 42 hari), melawan "Tidur >= 5 jam" = 86 (dari 18 hari). Selisihnya -7,5.
- Kekuatan pola (korelasi peringkat Spearman): 0,38 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-11-25 (prediktor 2,15, hasil 44); 2026-10-14 (prediktor 2,05, hasil 50); 2026-11-04 (prediktor 4,63, hasil 50).

### P3a — Hari berolahraga berat cenderung diikuti HRV malam berikutnya yang berubah

- Perbandingan: median hasil pada kelompok "Aktivitas >= 90 menit" = 61,5 (dari 14 hari), melawan "Tanpa aktivitas" = 87 (dari 33 hari). Selisihnya -25,5.
- Kekuatan pola (korelasi peringkat Spearman): -0,72 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-11-24 (prediktor 208, hasil 44); 2026-10-13 (prediktor 117,28, hasil 50); 2026-11-03 (prediktor 195,5, hasil 50).

### P3b — Hari berolahraga berat cenderung diikuti tidur malam berikutnya yang berbeda panjang

- Perbandingan: median hasil pada kelompok "Aktivitas >= 90 menit" = 3,93 (dari 14 hari), melawan "Tanpa aktivitas" = 4,88 (dari 33 hari). Selisihnya -0,95.
- Kekuatan pola (korelasi peringkat Spearman): -0,58 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-11-10 (prediktor 241,97, hasil 1,39); 2026-10-27 (prediktor 247,82, hasil 1,97); 2026-10-13 (prediktor 117,28, hasil 2,05).

### P3c — Hari berolahraga berat cenderung diikuti detak jantung istirahat keesokan hari yang berubah

- Perbandingan: median hasil pada kelompok "Aktivitas >= 90 menit" = 53,5 (dari 14 hari), melawan "Tanpa aktivitas" = 50 (dari 33 hari). Selisihnya 3,5.
- Kekuatan pola (korelasi peringkat Spearman): 0,37 dari 61 pasangan hari.
- Contoh tanggal pendukung: 2026-10-27 (prediktor 247,82, hasil 60); 2026-10-13 (prediktor 117,28, hasil 58); 2026-11-10 (prediktor 241,97, hasil 57).

### P3d — Hari bermain tenis cenderung diikuti HRV malam berikutnya yang berubah

- Perbandingan: median hasil pada kelompok "Hari tenis" = 59,5 (dari 12 hari), melawan "Hari tanpa aktivitas" = 87 (dari 33 hari). Selisihnya -27,5.
- Kekuatan pola (korelasi peringkat Spearman): -0,69 dari 45 pasangan hari.
- Contoh tanggal pendukung: 2026-11-24 (prediktor 208, hasil 44); 2026-10-13 (prediktor 117,28, hasil 50); 2026-11-03 (prediktor 195,5, hasil 50).

### P3e — Hari bermain tenis cenderung diikuti tidur malam berikutnya yang berbeda panjang

- Perbandingan: median hasil pada kelompok "Hari tenis" = 3,81 (dari 12 hari), melawan "Hari tanpa aktivitas" = 4,88 (dari 33 hari). Selisihnya -1,07.
- Kekuatan pola (korelasi peringkat Spearman): -0,56 dari 45 pasangan hari.
- Contoh tanggal pendukung: 2026-11-10 (prediktor 241,97, hasil 1,39); 2026-10-27 (prediktor 247,82, hasil 1,97); 2026-10-13 (prediktor 117,28, hasil 2,05).

### P3f — Hari bermain tenis cenderung diikuti detak jantung istirahat keesokan hari yang berubah

- Perbandingan: median hasil pada kelompok "Hari tenis" = 53,5 (dari 12 hari), melawan "Hari tanpa aktivitas" = 50 (dari 33 hari). Selisihnya 3,5.
- Kekuatan pola (korelasi peringkat Spearman): 0,33 dari 45 pasangan hari.
- Contoh tanggal pendukung: 2026-10-27 (prediktor 247,82, hasil 60); 2026-10-13 (prediktor 117,28, hasil 58); 2026-11-10 (prediktor 241,97, hasil 57).

### P6a — Setelah malam yang lebih panjang, Body Battery tertinggi hari itu cenderung lebih tinggi

- Perbandingan: median hasil pada kelompok "Tidur < 5 jam" = 63 (dari 42 hari), melawan "Tidur >= 5 jam" = 82 (dari 18 hari). Selisihnya -19.
- Kekuatan pola (korelasi peringkat Spearman): 0,63 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-10-07 (prediktor 3,78, hasil 5); 2026-10-28 (prediktor 1,97, hasil 7); 2026-11-11 (prediktor 1,39, hasil 7).

### P6b — Malam yang lebih panjang cenderung sejalan dengan pengisian Body Battery yang lebih besar

- Perbandingan: median hasil pada kelompok "Tidur < 5 jam" = 55,5 (dari 42 hari), melawan "Tidur >= 5 jam" = 64 (dari 18 hari). Selisihnya -8,5.
- Kekuatan pola (korelasi peringkat Spearman): 0,5 dari 60 pasangan hari.
- Contoh tanggal pendukung: 2026-10-07 (prediktor 3,78, hasil 0); 2026-10-28 (prediktor 1,97, hasil 2); 2026-11-11 (prediktor 1,39, hasil 2).

## Pola yang ditahan (DITAHAN)

Hubungan berikut dihitung penuh tetapi belum memenuhi ambang terbit. Alasan penahanannya ditulis apa adanya:

- **P1a — Setelah malam yang lebih panjang, detak jantung istirahat paginya cenderung lebih rendah**: Spearman -0,16, selisih median 1,5, n=60 (kelompok 42/18). Ditahan karena: |Spearman| -0.16 < 0.3.
- **P1c — Setelah malam yang pendek, langkah hari itu cenderung lebih sedikit**: Spearman 0,05, selisih median -4.466, n=60 (kelompok 42/18). Ditahan karena: |Spearman| 0.05 < 0.3.
- **P1d — Malam yang pendek cenderung diikuti detak jantung istirahat yang masih lebih tinggi keesokan harinya**: Spearman 0,23, selisih median -2, n=59 (kelompok 41/18). Ditahan karena: |Spearman| 0.23 < 0.3.
- **P2b — Malam yang lebih panjang cenderung diikuti HRV malam berikutnya yang lebih tinggi**: Spearman -0,28, selisih median 11,5, n=58 (kelompok 40/18). Ditahan karena: |Spearman| -0.28 < 0.3.
- **P4a — Malam yang dimulai lewat tengah malam cenderung diikuti langkah hari itu yang lebih sedikit**: Spearman -0,01, selisih median -2.405, n=14 (kelompok 12/2). Ditahan karena: n total 14 < 20; n kelompok 12/2 ada yang < 8; |Spearman| -0.01 < 0.3.
- **P4b — Malam yang dimulai lewat tengah malam cenderung diikuti detak jantung istirahat yang lebih tinggi**: Spearman -0,07, selisih median -1,5, n=14 (kelompok 12/2). Ditahan karena: n total 14 < 20; n kelompok 12/2 ada yang < 8; |Spearman| -0.07 < 0.3.
- **P5 — Hari dengan stres tinggi cenderung diikuti tidur malam berikutnya yang lebih pendek**: Spearman -0,13, selisih median 0,03, n=60 (kelompok 19/41). Ditahan karena: |Spearman| -0.13 < 0.3; |selisih median| 0.03 < ambang praktis 0.3 (tidur_jam).

Dua keterbatasan data yang paling terasa: (1) jam mulai tidur hanya tercatat untuk 14 hari terakhir (sejak 18 November), jadi pola soal tidur larut (P4) belum bisa dinilai adil; (2) hari bermain tenis memang ada 12, tetapi sesudah dipasangkan dengan data keesokan hari dan pembanding tanpa aktivitas, sebagian pasangan P3 khusus raket tetap tipis.

---

## Lampiran Teknis

### Semantik tanggal

- Baris `daily` tanggal D memuat tidur yang berakhir pagi hari D: `sleep_seconds(D)` dan `hrv_last_night(D)` adalah malam yang sama.
- `resting_hr(D)`, `stress_avg(D)`, `steps(D)`, `bb_*(D)` adalah ukuran hari D; aktivitas tanggal D terjadi siang hari D.
- Tidur tercatat D+1 adalah malam setelah hari D. Maka: prediktor tidur(D) dipasangkan dengan hasil hari D (dan sisa efek ke D+1 pada P1d/P2b); prediktor aktivitas(D) dan stres(D) dipasangkan dengan hasil D+1.
- P2 utama memakai `hrv_last_night(D)` (malam yang sama dengan durasi tidur prediktor); P2b adalah varian tertunda ke D+1.
- Raket di data ini adalah tipe aktivitas `tennis_v2` (tidak ada tipe padel terpisah pada periode ini).
- Pasangan dibuang bila prediktor atau hasil kosong (NULL), atau bila tanggal D+1 tidak ada (1 Desember adalah hari terakhir).

### Metode dan ambang

- Banding kelompok: median hasil per kelompok, selisih median (A dikurangi B), n per kelompok.
- Spearman dihitung atas semua pasangan valid, termasuk hari aktivitas ringan (1-89 menit) yang tidak masuk kelompok "berat" maupun "tanpa aktivitas" pada banding kelompok P3.
- Spearman: korelasi peringkat manual (peringkat rata-rata untuk nilai kembar) atas semua pasangan valid; statistik murni Python (`statistics`), tanpa pandas/scipy.
- Ambang terbit (semua wajib): n total >= 20; n per kelompok >= 8; |Spearman| >= 0,3; |selisih median| >= ambang praktis metrik hasil (detak istirahat 1 bpm, HRV 3 ms, tidur 0,3 jam, stres 2 poin, Body Battery 3 poin, langkah 500).
- Contoh tanggal pendukung dipilih deterministik: dari kelompok A, tanggal dengan hasil paling ekstrem searah tanda selisih median, maksimal 3.
- Perancu: `life_events` berisi 0 baris (diverifikasi skrip), sehingga `saring_perancu` tidak mengecualikan hari apa pun.

### Tabel lengkap semua hubungan

| ID | Prediktor -> Hasil | n | n A/B | Median A | Median B | Selisih | Spearman | Status |
|----|--------------------|---|-------|----------|----------|---------|----------|--------|
| P1a | Durasi tidur malam yang berakhir pagi hari D (jam) -> Detak jantung istirahat hari D (bpm) | 60 | 42/18 | 52 | 50,5 | 1,5 | -0,16 | DITAHAN |
| P1b | Durasi tidur malam yang berakhir pagi hari D (jam) -> Rata-rata stres hari D (poin) | 60 | 42/18 | 28 | 26 | 2 | -0,43 | TERBIT |
| P1c | Durasi tidur malam yang berakhir pagi hari D (jam) -> Langkah hari D | 60 | 42/18 | 3.208 | 7.674 | -4.466 | 0,05 | DITAHAN |
| P1d | Durasi tidur malam yang berakhir pagi hari D (jam) -> Detak jantung istirahat hari D+1 (bpm) | 59 | 41/18 | 51 | 53 | -2 | 0,23 | DITAHAN |
| P2a | Durasi tidur malam yang berakhir pagi hari D (jam) -> HRV malam tidur yang sama, tercatat hari D (ms) | 60 | 42/18 | 78,5 | 86 | -7,5 | 0,38 | TERBIT |
| P2b | Durasi tidur malam yang berakhir pagi hari D (jam) -> HRV malam berikutnya, tercatat hari D+1 (ms) | 58 | 40/18 | 86,5 | 75 | 11,5 | -0,28 | DITAHAN |
| P3a | Total durasi aktivitas hari D (menit) -> HRV malam setelah hari D, tercatat hari D+1 (ms) | 60 | 14/33 | 61,5 | 87 | -25,5 | -0,72 | TERBIT |
| P3b | Total durasi aktivitas hari D (menit) -> Durasi tidur malam setelah hari D, tercatat hari D+1 (jam) | 60 | 14/33 | 3,93 | 4,88 | -0,95 | -0,58 | TERBIT |
| P3c | Total durasi aktivitas hari D (menit) -> Detak jantung istirahat hari D+1 (bpm) | 61 | 14/33 | 53,5 | 50 | 3,5 | 0,37 | TERBIT |
| P3d | Durasi tenis hari D (menit) -> HRV malam setelah hari D, tercatat hari D+1 (ms) | 45 | 12/33 | 59,5 | 87 | -27,5 | -0,69 | TERBIT |
| P3e | Durasi tenis hari D (menit) -> Durasi tidur malam setelah hari D, tercatat hari D+1 (jam) | 45 | 12/33 | 3,81 | 4,88 | -1,07 | -0,56 | TERBIT |
| P3f | Durasi tenis hari D (menit) -> Detak jantung istirahat hari D+1 (bpm) | 45 | 12/33 | 53,5 | 50 | 3,5 | 0,33 | TERBIT |
| P4a | Jam mulai tidur malam yang berakhir pagi hari D (>= 00:00 = larut) -> Langkah hari D | 14 | 12/2 | 2.812 | 5.217 | -2.405 | -0,01 | DITAHAN |
| P4b | Jam mulai tidur malam yang berakhir pagi hari D (>= 00:00 = larut) -> Detak jantung istirahat hari D (bpm) | 14 | 12/2 | 48 | 49,5 | -1,5 | -0,07 | DITAHAN |
| P5 | Rata-rata stres hari D (poin) -> Durasi tidur malam setelah hari D, tercatat hari D+1 (jam) | 60 | 19/41 | 4,63 | 4,6 | 0,03 | -0,13 | DITAHAN |
| P6a | Durasi tidur malam yang berakhir pagi hari D (jam) -> Body Battery tertinggi hari D (poin) | 60 | 42/18 | 63 | 82 | -19 | 0,63 | TERBIT |
| P6b | Durasi tidur malam yang berakhir pagi hari D (jam) -> Body Battery terisi (charged) hari D (poin) | 60 | 42/18 | 55,5 | 64 | -8,5 | 0,5 | TERBIT |

Detail per hubungan (termasuk contoh tanggal dan alasan ditahan) ada di `audit_ai_03_hubungan.json`.
