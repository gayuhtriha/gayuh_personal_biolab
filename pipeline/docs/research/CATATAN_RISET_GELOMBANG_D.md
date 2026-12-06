# CATATAN RISET GELOMBANG D — M4 Kecerdasan Lari, M7 Stres & Resiliensi, M8 Radar Anomali

Blueprint v2.0, Gelombang D (salinan Gayuh BioLab Graph). Berkas baru:
`kecerdasan_lari.py`, `stres_resiliensi.py`, `radar_anomali.py`,
`tests_frag_waveD.py` (T103/T104/T105). Pustaka standar saja.
Rujukan metode: skill K-Dense `statistical-analysis` (korelasi
peringkat & kehati-hatian tafsir) dan `exploratory-data-analysis`
(pemeriksaan sebaran & nilai hilang sebelum hitung) — dipakai
sebagai panduan metode, bukan pustaka yang dijalankan.

## M4 — pilihan metode

- **EF & decoupling dari seri**: rata-rata sederhana speed dan hr
  atas titik valid (hr & speed tidak kosong), sesuai spesifikasi;
  paruh decoupling dibagi berdasarkan JUMLAH titik, bukan jarak
  atau waktu, karena seri tidak punya cap waktu.
- **Cadence lock dua kandidat**: nilai cadence titik lari contoh
  ~83 pada kecepatan rendah menunjukkan cadence tersimpan adalah
  langkah per menit SATU KAKI (setengah dari total ~166–170).
  Karena itu hr dibandingkan dengan cadence DAN 2×cadence;
  kandidat berfraksi terbesar yang dilaporkan, beserta fraksinya,
  agar pembaca bisa menilai sendiri. Ambang flag 0,5.
- **Hasil nyata**: tidak ada sesi dengan kemungkinan cadence lock
  (fraksi terbesar 0,134 pada 22 Nov). Decoupling trail 15 Nov
  sangat negatif (−93%): paruh kedua jauh lebih cepat — pada trail,
  decoupling mentah sangat dipengaruhi medan (turunan di paruh
  akhir) dan titik berhenti; angka ditampilkan apa adanya dengan
  konteks ini, bukan "dibersihkan".
- **Riegel**: sesi dasar tercepat 4,5–5,5 km dalam 28 hari
  (durasi terpendek). Batas: rumus mengandaikan kondisi & medan
  mirip; konteks cuaca sesi belum tersedia (Fase 2 blueprint).

## M7 — aturan klasifikasi (persis seperti dikodekan)

Per hari, dengan beban dari `beban_trimp` bila ada (mode "trimp";
cadangan: `strain_recovery.daily_loads`, ambang disetarakan kasar
45/20 dan sumbernya dilabeli di blok):

- stres tinggi = z stres (derived_daily) ≥ 1 ATAU stress_avg >
  median stress_avg 28 hari sampai hari itu + 10.
- beban tinggi = ada sesi TRIMP ≥ 100 ATAU TRIMP harian ≥ 100.
- beban rendah = tanpa beban tinggi DAN TRIMP harian < 50.
- kelas: beban tinggi + stres tinggi → **campuran**; beban tinggi
  saja → **fisik**; stres tinggi + beban rendah → **kerja/mental**;
  stres tinggi + beban menengah → **campuran**; selain itu →
  **ringan**.

- **Spearman manual**: peringkat rata-rata untuk nilai kembar,
  lalu korelasi Pearson atas peringkat — implementasi pustaka
  standar, diverifikasi tes pada pasangan searah/berlawanan
  sempurna (rho ±1,0). Tabel lag hanya menyajikan angka + label
  Confidence Guardrail blueprint; klaim pola resmi tetap wewenang
  gerbang statistik (pingouin) agen wawasan — selaras panduan
  `statistical-analysis` bahwa korelasi eksploratori bukan bukti.
- **Resiliensi**: proksi berbasis hari (stres tinggi ≥ 51 vs
  pemulihan ≤ 25) karena seri menit stres tidak ada; dilabeli
  eksplisit sebagai proksi di blok.
- **Stress Decay Time**: tidak dihitung dan tidak diproksikan —
  tidak ada seri waktu stres di data tersimpan.

## M8 — pilihan metode

- **z**: dari derived_daily bila baris target ada; bila tidak,
  dihitung dari 28 hari sebelumnya (median, MAD × 1,4826, minimal
  7 sampel; sebaran nol → z kosong, bukan ditebak). Metode yang
  dipakai tercatat di blok (`metodeZ`).
- **Nadir**: titik bpm minimum hr_series di jendela tidur
  (sleep_start/end_local), dinyatakan sebagai menit sejak 18:00
  pada malam mulai tidur agar perbandingan lintas tengah malam
  konsisten; sinyal aktif bila lewat rata-rata + 1,5 × SD
  (populasi) 14 malam sebelumnya, minimal 7 malam pembanding.
  Resolusi hr_series ±2 menit dinyatakan apa adanya.
- **Konteks**: status "waspada" mensyaratkan ≥ 2 sinyal DAN
  kemarin tanpa olahraga berat (TRIMP kemarin < 100 dan tanpa
  sesi beban tinggi); bila kemarin berat, status maksimal
  "pantau" dengan catatan konteks.
- **Batas jujur**: derived_daily hanya mencakup 16 tanggal
  terakhir, jadi riwayat 28 hari memakai campuran derived +
  hitungan jendela sendiri; nadir tidak terhitung pada malam
  tanpa titik hr_series di jendela tidur (sinyal kosong, bukan
  negatif palsu). Sidik jari pra-sakit menunggu ≥ 2 episode
  sakit tercatat di life_events (saat ini 0).

## Hasil tes fragmen

T103, T104, T105 semuanya PASS pada data nyata 2 Des 2026
(termasuk rekaan hitung tangan: EF/decoupling 6,25%, Spearman
±1,0, radar rekaan 2 sinyal → waspada). Integrasi ke
tests_pipeline.py adalah tugas koordinator.
