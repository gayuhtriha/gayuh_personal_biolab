# CATATAN RISET GELOMBANG A — M1 Kesiapan, M2 TRIMP, M3 Pelatih Tidur

Program Blueprint v2.0, Gelombang A (D114-G). Rumus mengikuti blueprint
persis; catatan ini mempertahankan pilihan metode pada titik yang
blueprint biarkan terbuka (tafsir kalibrasi v1, juga tercatat di
docs/PROGRAM_BLUEPRINT_V2.md).

## M2 — TRIMP Banister (beban_trimp.py)

- Koefisien 0,64 × e^(1,92·HRr) adalah koefisien Banister untuk pria —
  persis seperti tertulis di blueprint; HR maks 195 beku.
- Jalur "seri": activity_series tidak punya cap waktu. Δt per titik
  diturunkan dari Δdist/speed titik itu (fisik: jarak ÷ kecepatan
  sesaat), dengan cadangan durasi/jumlah titik; sesudahnya total Δt
  dinormalkan ke durasi sesi tercatat agar kesalahan sampling tidak
  menggelembungkan TRIMP. Jalur "rata-rata" memakai HRr dari HR
  rata-rata sesi (pendekatan ringkasan Banister yang baku). Keduanya
  selalu berlabel sumber di blok; sesi tanpa HR = "tanpa-hr" (bukan 0),
  sesuai perintah blueprint.
- ATL/CTL: EWMA konstanta waktu 7/42 hari dimulai dari 0 pada hari
  pertama data dan berjalan atas SEMUA hari kalender (hari tanpa
  aktivitas = TRIMP 0). Dengan 63 hari data, CTL sudah melewati satu
  konstanta waktu penuh (42 hari) — cukup untuk v1; nilai awal yang
  masih "memanas" dinyatakan lewat nHariRiwayat di blok.
- Fokus beban: zona persen HR maks (<76% / 76–89% / ≥90%) — pemetaan
  v1 yang sederhana dan dinyatakan di blok; Garmin sendiri memakai 5
  zona, blueprint hanya meminta 3 kelompok (aerobik rendah/tinggi/
  anaerobik).
- Verifikasi contoh blueprint: TRIMP tenis 24 Nov = 188,2 vs lari
  22 Nov = 83,8 dan 27 Nov = 61,7 → rasio 2,2–3,0×, cocok dengan
  klaim blueprint "sekitar 2–3 kali lipat". Dikunci tes T97.

## M3 — Pelatih Tidur (pelatih_tidur.py)

- Bobot utang: blueprint hanya berkata "malam terbaru berbobot lebih
  besar". Dipilih bobot linear (7−i)/7 — paling sederhana yang
  memenuhi bunyi itu dan bisa diverifikasi tangan (dikunci T98:
  7 malam defisit 2 jam → utang tepat 8,0 jam).
- Kebutuhan dasar per malam untuk utang memakai penyesuaian beban
  malam itu saja (tanpa pelunasan) agar definisi tidak melingkar.
- Jam bangun rencana = rata-rata jam bangun 7 malam terakhir (bukan
  target yang diketik user) — pelatih bekerja nol-input sesuai
  prinsip blueprint.
- Konsistensi: memakai SD populasi atas 14 malam terakhir pada sumbu
  18:00. Catatan jujur: angka SD jam mulai kami (80,3 mnt) lebih besar
  dari F02 Gelombang 1 (56,1 mnt) karena jendela kami memasukkan
  malam-malam terfragmentasi terbaru (mis. tidur 2 Des yang mulai
  05:06) dan definisi jendelanya berbeda; keduanya dihitung dari data
  yang sama dengan definisi masing-masing yang terdokumentasi.
  Skor konsistensi blueprint (53,8) adalah angka pelatih; F02 tetap
  menjadi blok keteraturan yang tampil terpisah.
- HR nadir dari hr_series sampling ±2 menit: resolusi waktu nadir
  ±2 menit, dinyatakan lewat jumlahTitik di blok.
- Recharge rate memakai bb_charged harian Garmin (akumulasi tercatat
  pada baris tanggal bangun) dibagi durasi tidur baris yang sama.

## M1 — Kesiapan (kesiapan.py)

- Penalti utang komponen Tidur: blueprint mengunci "maks 20" tanpa
  koefisien. Dipilih 2 poin/jam utang 7 hari berbobot — utang kronis
  user (±14–18 jam) selalu menyentuh plafon 20, yang memang
  mencerminkan keadaan defisit menetapnya; koefisien ini kandidat
  kalibrasi ulang berbasis data (usulan swabelajar, bukan perubahan
  diam-diam).
- Skor komponen terjepit 0–100 sebelum dibobot (konversi 50 ± 15z
  bisa keluar rentang pada z ekstrem seperti HRV −4,99).
- z dibaca dari derived_daily; cadangan hitung langsung memakai
  saringan baselines yang sama persis (PENUH/STANDAR + FINAL +
  eksklusi life_events) agar build mandiri di luar urutan sinkron
  tetap menghasilkan angka yang sama.
- Verifikasi contoh blueprint: 25 Nov 2026 (tidur 2 j 9 mnt, HRV
  44) → skor 28, zona Merah, batas maks 33 aktif. Persis seperti
  yang blueprint ramalkan. Dikunci T99.
- Hari terakhir (2 Des): skor 21 Merah — HRV 48 (z −4,99), RHR 60
  (z +2,02), tidur 1,15 jam; kedua aturan batas aktif.

## Rujukan skill

Pilihan metode ditimbang dengan daftar periksa statistical-analysis
(K-Dense, D110-G): setiap angka blok membawa n/sumbernya; tidak ada
klaim korelasi baru di gelombang ini (semua rumus deterministik
blueprint), jadi gerbang statistik tidak terpicu.
