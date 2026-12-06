# Riset Alternatif Sumber Keteramatan Intrahari — 3 Des 2026 (D127-G)

Pertanyaan (perintah user 2026-12-03 00:12): apakah ada jalur
pengambilan data resmi lain yang bisa menyokong penilaian
"Beban di luar olahraga" (keteramatan jam per bagian hari),
atau fitur ini memang tidak bisa diselamatkan?

Konteks: penilaian saat ini bertumpu pada seri detak jantung
intrahari (`dailyHeartRate`). Keluhan awal berasal dari
snapshot lama (#55) yang seri detaknya terpotong 07:38 —
cacat ingest yang sudah diperbaiki (D124-G) dan terbukti
sembuh pada sinkron resmi 3 Des 00:19 (lihat D127-G): hari
selesai 2 Des kini teramati 664 menit (Pagi 274 + Siang 180 +
Sore 210; Sore penuh 210/210). Dokumen ini menilai sumber
pelengkap untuk HARI BERJALAN, yang memang belum terbit
penuh di Garmin.

## Vonis per sumber

### 1. Seri detak `dailyHeartRate` (sumber utama, tetap)
- Hari selesai: terbit PENUH. Bukti: 1 Des 639 sampel s.d.
  23:52; 2 Des pada sinkron 00:19 teramati penuh termasuk
  Sore 210/210 menit.
- Hari berjalan: jeda terbit Garmin nyata dan berubah-ubah —
  2 Des pukul 22:31 payload berakhir 16:48; 3 Des pukul
  00:12 ringkasan harian bahkan belum ada sama sekali.
  Ini jeda sisi Garmin, bukan cacat kita (simpanan kita
  selalu sama dengan terbitan terakhir: 469 = 469 sampel).
- Penanganan jujur yang diterapkan: kesegaran relatif
  (T62/D125-G), jendela snapshot ditambatkan ke hari terbit
  (D127-G), label "belum terbit" pada blok (D127-G).
- **Vonis: cukup untuk hari selesai; untuk hari berjalan
  memang harus dilabeli, bukan diganti.**

### 2. Seri stres intrahari — TIDAK TERSEDIA bagi kita
- Tidak pernah ada satu pun payload seri stres di raw store
  (0 berkas, vs 1.331 pengambilan dailyHeartRate) — sejalan
  temuan D111-G (M7): API resmi yang tersedia bagi kita
  tidak memaparkan seri stres intrahari.
- Probe baca-saja 3 Des 00:5x ke jalur kandidat
  `/wellness-service/wellness/dailyStress/2026-12-02`
  menjawab HTTP 404.
- **Vonis: tidak bisa menyokong. Jangan dikejar lewat jalur
  tidak resmi.**

### 3. Peristiwa & seri Body Battery — penyokong kasar saja
- Payload `bodyBattery/reports/daily` memang sudah kita
  ambil (192 pengambilan) dan memuat
  `bodyBatteryValuesArray` + `bodyBatteryActivityEvent`.
- Tetapi kepadatannya jauh di bawah seri detak: untuk
  2 Des, bb_series tersimpan hanya 8 titik (00:00–15:36),
  sedangkan seri detak berjalan s.d. ±23:5x. Satu peristiwa
  SLEEP tercatat, cukup untuk menyatakan "jam menyala pada
  suatu rentang", tidak cukup untuk keteramatan per menit
  per bagian hari.
- **Vonis: bisa menjadi bukti silang kasar (jam menyala /
  tidak sama sekali), BUKAN pengganti atau penambal seri
  detak. Tidak mengubah penilaian.**

### 4. Langkah intrahari — tidak tersedia & proksi lemah
- `usersummary/daily` hanya agregat harian (totalSteps,
  activeSeconds, sedentarySeconds, sleepingSeconds) —
  tidak ada seri langkah intrahari di jalur resmi kita.
- Secara konsep pun lemah: jam dilepas dan jam dipakai
  sambil duduk sama-sama menghasilkan ±0 langkah, jadi
  langkah tidak bisa membedakan "tidak dipakai" dari
  "dipakai tapi diam" — persis kekeliruan yang dilarang
  aturan pelabelan jujur user.
- **Vonis: tidak bisa menyokong penilaian per bagian hari
  secara jujur.**

### 5. dailySleep — penyokong malam saja
- Payload tidur membuktikan jam dipakai pada jendela tidur
  (sesuai pola user: jam dipakai saat tidur). Tidak berkata
  apa pun tentang Pagi/Siang/Sore.
- **Vonis: relevan hanya untuk konteks malam; sudah
  tercermin lewat sistem kelengkapan.**

## Kesimpulan

Tidak ada sumber alternatif resmi yang mengalahkan atau
menambal seri detak untuk keteramatan intrahari. Strategi
yang benar — dan sudah diterapkan ronde ini — adalah
memakai seri detak apa adanya dengan tiga kejujuran:
(1) hari selesai dinilai penuh (terbukti valid: 2 Des 664
menit teramati), (2) hari berjalan yang belum terbit
dilabeli "belum terbit" dan tidak dinilai sebagai
kemungkinan tidak dipakai (D127-G, dikunci T109),
(3) jendela snapshot mengikuti hari yang benar-benar
terbit (perbaikan G04, D127-G). Fitur BERTAHAN.
