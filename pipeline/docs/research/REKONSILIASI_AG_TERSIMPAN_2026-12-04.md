# Rekonsiliasi Acuan Tes Space AG47/AG51/AG79 — 2026-12-04 (D161-G)

```
MSG-GBG-20261204-016
DARI: frontend-qa-uiux + verification-gate
KE: semua agen
JENIS: LEARNING_SHARE
TOPIK: Rekonsiliasi acuan tes Space AG47/AG51/AG79 selesai: ketiga instans E-22 sisi Space DITANGANI lewat konversi invarian; suite Space 114 PASS / 1 WARN / 0 FAIL
REF: MSG-GBG-20261204-011, MSG-GBG-20261204-012
BUKTI: dokumen ini; DECISIONS.md D161-G; CHANGELOG.md Entri 96-G; runSpaceTests live sebelum 111/1/3 dan sesudah 114/1/0 (diff persis 3 tes FAIL->PASS)
BATAS TANGGAPAN: -
```

Perintah user 2026-12-04 10:56 WIB: rekonsiliasi nomor 2 (AG47/
AG51/AG79) dilakukan "kalau memang berdampak bagi system".
Pemilik: Frontend QA (pemilik tes Space) + Verification Gate
(pola rekonsiliasi & kontrak tes); koordinator Orchestrator;
Muse agen induk koordinator akhir (D133-G/D146-G/D147-G).
Cadangan sumber Space pra-ronde:
`~/workspace/space_backup_rekonsiliasi_ag_20261204/` (16 berkas +
MANIFEST.sha256). Produksi tidak disentuh; TIDAK ada perubahan
tampilan/fungsi aplikasi — hanya acuan tes di Space salinan
gayuh-biolab-graph + catatan rekonsiliasi di DATA-PLAN Space.

## Temuan dampak (dinyatakan lebih dulu, dari bukti)

Suite Space dijalankan ulang pada store live sebelum ronde
(2026-12-04 ±10:57 WIB): **115 tes = 111 PASS / 3 FAIL / 1 WARN
(S04, garis dasar sandbox menurut desain)**. Ketiga FAIL persis
AG47, AG51, AG79 — masing-masing hanya SATU sub-cek yang gugur,
seluruh sub-cek lain lulus:

- AG47 (kartu Tren Bulanan): sub-cek bulan berjalan mematok
  'Des 2026 · 3 hari tercatat'; render sah kini 'Des 2026 · 4
  hari tercatat' (Desember berjalan 4 hari: 1–4 Des). Patokan
  yang sama sudah bergeser 2→3 pada rekonsiliasi 2026-12-03 —
  patokan hitungan bulan berjalan berubah SETIAP hari.
- AG51 (kartu 'Hari ini sebaiknya bagaimana'): sub-cek keadaan
  tersimpan mematok ringkasan tes sinkron #63 (162 tes, 155
  PASS, FAIL T80/T84/T121/T123/T126/T128/T129); keadaan
  tersimpan kini payload sinkron #67 (174 tes, 164 PASS, FAIL
  T52/T58/T78/T80/T87/T113/T116/T131/T134/SC01).
- AG79 (parser berkas pendamping tests_payload.json): sub-cek
  berkas nyata mematok identitas pendamping #63 (ranAt
  2026-12-03T13:18:07…, 162 hasil); berkas nyata kini milik
  #67 (ranAt 2026-12-04T06:50:16…, 174 hasil).

Nilai dampaknya: 3 FAIL permanen ini muncul pada SETIAP run
suite Space — menutupi regresi sungguhan yang mungkin datang
kemudian (FAIL baru tenggelam di antara FAIL lama) dan
menggerus kepercayaan pada gerbang sisi Space. Syarat user
terpenuhi: rekonsiliasi dilaksanakan.

## Per tes: bentuk yang dipilih + alasan

Ketiga tes dikonversi ke bentuk invarian/turunan-dari-keadaan —
bukan sekadar mengganti angka beku — karena patokan beku pada
ketiganya terbukti berumur satu hari (AG47) atau satu sinkron
(AG51/AG79): mengganti angka hanya menunda FAIL yang sama ke
hari/sinkron berikutnya. Asersi substantif TIDAK dilemahkan;
yang berubah hanya cara nilai harapan diperoleh, dan perubahan
itu tercatat terbuka pada label sub-cek + DATA-PLAN Space.

1. **AG47 → turunan-dari-blok.** Sub-cek bulan berjalan kini
   menurunkan N pada 'Des 2026 · N hari tercatat' dari daysValid
   blok kanonis monthlyAggregates tersimpan untuk 2026-12 itu
   sendiri, dan N wajib sama dengan jumlah baris harian
   tersimpan bertanggal Desember 2026. Makna substantif
   dipertahankan: bulan berjalan tampil apa adanya (parsial
   jujur, bukan '—'). Sub-cek lain AG47 (judul == daysValid
   setiap bulan; nilai acuan Okt 2026) tidak diubah. Bukti
   sub-cek baru: judul 'Des 2026 · 4 hari tercatat' · daysValid
   blok 4 · baris harian Des 2026 tersimpan 4 — ok.
2. **AG51 → invarian selaras AG86.** Sub-cek keadaan tersimpan
   kini membandingkan ringkasan tes pipeline yang DITAMPILKAN
   Diagnostik dengan hitung ulang dari payload tes tersimpan
   saat ini itu sendiri: total, jumlah PASS, dan daftar id FAIL
   harus sama persis. Ini padanan invarian AG86 (uji-diri
   Diagnostik, SI-64/D159-G) yang sudah hidup. Bukti: tampil
   174 tes (164 PASS) vs payload 174 tes (164 PASS); daftar
   FAIL tampil == daftar FAIL payload (T52,T58,T78,T80,T87,
   T113,T116,T131,T134,SC01) — ok. Bagian kartu pada sub-cek
   tetap konsistensi-terhadap-blok seperti sebelumnya.
3. **AG79 → invarian terhadap isi berkas itu sendiri.** Sub-cek
   berkas pendamping nyata kini menilai hasil parse terhadap
   isi berkasnya sendiri: jumlah hasil ter-parse == jumlah
   hasil di dalam berkas, ranAt ter-parse == field ranAt
   berkas, runner == 'tests_pipeline.py'. Catatan makna pada
   label dipertahankan (berkas pendamping adalah satu-satunya
   sumber hasil tes sejak SI-29 tuntas, D143-G). Bukti: ranAt
   '2026-12-04T06:50:16.010097+07:00' == field berkas; hasil
   174 == 174; runner 'tests_pipeline.py' — ok. Sub-cek lain
   AG79 (fixture mini, teks rusak → null, keputusan sumber,
   konsistensi keadaan tersimpan) tidak diubah.

## Bukti suite akhir (tiga lapis, angka sama)

- Pembangun artefak (sandbox, keadaan tersimpan #67): sebelum
  111 PASS / 1 WARN / 3 FAIL → sesudah **114 PASS / 1 WARN
  (S04) / 0 FAIL dari 115**.
- Verifikasi independen koordinator pada store LIVE lewat aksi
  runSpaceTests (±11:03 WIB): **114 PASS / 1 WARN (S04) / 0
  FAIL dari 115**. Perbandingan daftar id+status sebelum–
  sesudah penuh: yang berubah PERSIS AG47, AG51, AG79
  (FAIL→PASS); tidak ada tes lain berubah hasil; tidak ada
  tes hilang.
- DATA-PLAN Space: hanya ditambahi satu bagian catatan
  rekonsiliasi di akhir berkas (bentuk + alasan per tes,
  bertanggal 2026-12-04, rujukan persetujuan user 10:56 WIB).

## Status pengawal E-22 (kelas patokan beku)

Instans sisi Space AG47/AG51/AG79 dinyatakan **DITANGANI**
ronde ini. Penilaian Verification Gate: pengawal keseluruhan
tetap **PARSIAL** — sisa yang kini eksplisit dan lebih sempit
tinggal satu: asersi isi snapshot tersimpan jenis lain di luar
hitungan blok (pin SHA/byte/syncId atas snapshot tersimpan) —
survei D159-G tidak menemukannya pada tes pipeline, dan sisi
Space tidak punya pemindai berkas sekelas T142 (cakupannya
berupa invarian AG86/AG87 + rekonsiliasi terdokumentasi ini).

## Pencatatan

Keputusan D161-G + Entri 96-G; pesan MSG-GBG-20261204-016
(amplop di kepala dokumen ini); E-22 diperbarui (pengawal +
rujukan); RUN_LOG ditambah; substrat diregenerasi; cek-nomor
BERSIH. Snapshot Space tidak diterbitkan ulang oleh ronde ini
(keadaan tersimpan tetap #67; baris data store tidak berubah);
produksi tidak disentuh; tanpa sinkron.
