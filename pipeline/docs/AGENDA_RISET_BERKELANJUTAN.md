# AGENDA RISET & OPTIMASI BERKELANJUTAN — Gayuh BioLab Graph

Dokumen mandat + agenda kerja berkelanjutan. Ditetapkan oleh user
2026-12-04 00:38 WIB; tercatat sebagai keputusan **D156-G** dan
Entri **91-G**; pesan pengarsip **MSG-GBG-20261204-002** (di akhir
dokumen ini). Penanggung jawab mandat: Orchestrator (pemegang tata
kelola) bersama System R&D (pemimpin riset sistem); Muse agen induk
koordinator akhir (aturan D133-G/D146-G/D147-G: semua pekerjaan lewat
agen rancangan yang piagamnya memiliki jenis perintah itu).

## 1. Bunyi mandat (perintah user, 2026-12-04 00:38 WIB)

User menegaskan tetap memakai sistem seperti sekarang, dan
memerintahkan Muse + agen-agen untuk **terus riset dan belajar
mengoptimalkan sistem ini dari semua sisi — UI/UX (tampilan &
pengalaman pengguna), data, statistik, komputasi, AI (kecerdasan
buatan), dan machine learning (pembelajaran mesin)** — agar proyek
aplikasi ini terus berkembang: berkualitas, valid, dapat dipercaya,
dan memperoleh fitur baru yang valid, berguna, dan berkelas.

Mandat ini adalah mandat KERJA BERKELANJUTAN (riset + belajar +
usulan + perbaikan yang lolos skema), **bukan** persetujuan atas
butir tertahan mana pun: status butir-butir yang sudah tercatat
(SI-50 s.d. SI-62 sebagai IDE/PERLU KEPUTUSAN, SI-42, SI-48, dan
seluruh tahap pakai/terbit/tampilan) tidak berubah oleh mandat ini.
Mandat ini juga **tidak** membuat jadwal otomatis (cron) apa pun;
irama di Bagian 5 adalah usulan irama kerja, bukan janji jadwal
otomatis.

## 2. Enam dimensi dan pemiliknya

1. **UI/UX — tampilan & pengalaman pengguna.** Pemilik: Frontend QA
   & UI/UX. Cakupan: lintasan Mode Pengguna wajib tiap ronde QA
   (alur nyata pengguna, desktop + lebar HP 390px), bahasa awam di
   UI (istilah teknis selalu ditemani penjelasan; kartu ramping:
   judul + satu baris + angka kunci, detail di expander), sistem
   desain Glass/OLED yang terkunci tes kontras, konsistensi seluruh
   tampilan yang bergantung pada satu kontrol, aksesibilitas.
2. **Data.** Pemilik: Data Ingestion (agen pipa data). Cakupan:
   efisiensi & keandalan penjemputan dari Garmin, kelengkapan dan
   finalitas harian, integritas raw store + history.db, penutupan
   celah data (backfill), penemuan field baru dari API, kualitas
   data (data hilang dinyatakan jujur, tidak ditebak).
3. **Statistik.** Pemilik: AI Engineer & Insight (agen penemu pola
   & wawasan) bersama Computation (agen perhitungan); penilaian
   gerbang oleh Verification Gate (agen gerbang verifikasi).
   Cakupan: metode gerbang statistik (selang kepercayaan, koreksi
   uji berganda FDR, ukuran sampel efektif), keluarga pola P
   (penghubung kejadian) dan W (pola wawasan), siklus penilaian
   ulang berkala, audit asumsi (hari tidak bebas, hipotesis lahir
   sesudah melihat data), disiplin ukuran sampel (penggaris Riley),
   program bayangan statistik.
4. **Komputasi.** Pemilik: Computation. Cakupan: kinerja & durasi
   sinkron, ukuran snapshot dan jalur muat, kebenaran serta
   kesederhanaan modul hitung, arsitektur tes dua lapis (hermetik
   vs keadaan), efisiensi pemanggilan API, utang teknis pipa.
5. **AI — kecerdasan buatan.** Pemilik: AI Chat Guardrails (agen
   pagar keamanan & perilaku chat) bersama AI Engineer & Insight.
   Cakupan: mutu konteks chat terhitung (3 lapis, <8.000 token),
   pemeriksa angka/arah/sitasi (cek-angka), sitasi terverifikasi
   dari pustaka proyek, pagar fakta (lantai faktual di semua mode),
   saringan refleksi usulan, peran model bahasa di dalam harness —
   model mengusulkan/menyusun, kode menghitung, gerbang memutuskan.
6. **ML — pembelajaran mesin.** Pemilik: Computation bersama AI
   Engineer & Insight; riset dipimpin System R&D. Cakupan: uji
   bayangan model (model kaca EBM, model fondasi deret waktu,
   baseline ruang-keadaan, pengawas pergeseran) — selalu
   bayangan-dulu, head-to-head melawan pembanding sederhana proyek,
   syarat keras ukuran sampel, doktrin pembaruan hemat + uji
   tertutup; model yang tidak mengalahkan pembanding dinyatakan
   gugur, apa adanya.

Riset lintas dimensi dan audit sistem dipimpin System R&D;
diagnosis insiden dan pola lintas-run oleh Diagnostics Supervisor
(agen pengawas diagnostik); orkestrasi dan pencatatan oleh
Orchestrator. Jenis perintah tanpa pemilik dinyatakan terbuka dan
dipetakan dulu lewat Orchestrator — tidak dikerjakan generik.

## 3. Standar bukti (aturan proyek yang sudah berlaku, ditegaskan)

- Semua angka dihitung kode, tidak pernah ditaksir model.
- Perbaikan/pendekatan baru dibanding **head-to-head** melawan yang
  berjalan, dengan **ukur sebelum–sesudah**; yang tidak terbukti
  positif **dibalik atau ditandai** — tidak dipertahankan karena
  sudah terlanjur dibuat.
- Vonis negatif adalah hasil yang sah dan dicatat dengan buktinya
  (preseden: SI-47 gugur pada 0,4968 melawan ambang 0,50, tidak
  dibulatkan ke atas; pasangan beban→HRV pada SI-46 gugur melawan
  pembanding linier sederhana).
- Klaim literatur hanya dari sumber terverifikasi; yang tidak
  terverifikasi dinyatakan tidak terverifikasi.
- Skill hanya dipakai untuk bidangnya sendiri; kebutuhan skill
  baru diajukan agen ke System R&D lewat registri permintaan skill
  dan dipasang lewat jalur aman proyek.
- Kesalahan dicatat di registri kesalahan + digest pelajaran pada
  ronde yang sama; klaim "membaik" hanya dari angka papan skor.

## 4. Aturan pelaporan & delegasi (ditetapkan user, ditegaskan)

- Ringkasan setiap usulan agen, proses belajar, dan perbaikan
  **wajib dilaporkan ke user di chat dengan isinya** (bukan hanya
  disimpan di dokumen) — aturan 2026-12-02 21:31 (D113-G).
- Setiap laporan menyebut penanggung jawab, pelaksana, dan rantai
  delegasinya (aturan atribusi 2026-12-03 08:10).
- Setiap kode dalam laporan (SI-xx, D-xx-G, E-xx, T-xx, MSG-...,
  ID pola) **wajib disertai glos makna awam** pada penyebutan
  pertama — aturan user 2026-12-03 23:44.
- Keputusan yang BUKAN penting dijalankan sesuai skema lewat
  Muse + Orchestrator tanpa menunggu user.
- Keputusan PENTING selalu naik ke user: kontrak/skema, ambang
  gerbang, kalibrasi/anchor beku, penghapusan fitur/pola terbit,
  perubahan berarti pada janji tampilan, kredensial & data keluar
  ke pihak luar, penyalaan autopilot/publikasi. Bila ragu, anggap
  penting.

## 5. Irama kerja yang diusulkan (usulan — bukan jadwal otomatis)

- **Pemicu peristiwa** (sudah berjalan, diteruskan): sesudah
  setiap sinkron manual selesai (siklus wawasan D89-G/D90-G);
  saat penilaian ulang gerbang jatuh tempo (data bertambah
  ≥7 hari); saat insiden (diagnosis Diagnostics Supervisor);
  atas permintaan user kapan pun.
- **Siklus riset berkala per dimensi**: satu pendalaman dimensi
  per siklus secara bergiliran di antara enam dimensi, diakhiri
  laporan ke user di chat + usulan terdaftar berlabel
  LANGSUNG / PERLU KEPUTUSAN + pencatatan pada ronde yang sama.
- **Riset perkembangan AI & kompetitor industri kesehatan —
  2x sebulan** (ditetapkan user 2026-12-04 10:55 WIB): di samping
  riset literatur, memantau (a) perkembangan model AI terbaru,
  (b) perkembangan AI di industri kesehatan/wearable termasuk
  kompetitor (Coros, Polar, Suunto, Whoop, Oura, Garmin sebagai
  pembanding kandang sendiri), (c) fitur terbaru kompetitor, dan
  (d) potensi implementasinya untuk sistem ini — hasilnya menjadi
  referensi fitur tambahan lanjutan, algoritma & pipeline
  tambahan, dan fungsi lain untuk perbaikan berkelanjutan.
  Pemilik: System R&D (pemimpin) bersama AI Engineer & Insight
  dan Computation. **Pelaksanaan perdana: 2026-12-04** (keputusan
  D160-G; dokumen docs/research/RISET_PERKEMBANGAN_AI_
  KOMPETITOR_2026-12-04.md; usulan SI-66 s.d. SI-71). Siklus
  berikutnya menilai delta sejak dokumen terakhir (yang baru
  saja), bukan mengulang peta penuh. Irama ini irama kerja
  tercatat, bukan jadwal otomatis.
- **Tinjau lintas dimensi berkala**: audit ulang sistem menyeluruh
  (pola preseden audit D134-G) pada irama yang lebih jarang dari
  siklus per dimensi.
- **Titik kalender pertumbuhan data** (dari riset AI belajar
  mandiri, D152-G): penilaian ulang kelas model yang tertunda
  ambang data pada 90 hari (29 Des 2026), 180 hari (29 Mar 2027),
  235 hari (23 Mei 2027 — lantai validasi Riley terlewati), dan
  365 hari (30 Sep 2027 — penilaian ulang total).
- Setiap siklus yang menyentuh kode mengikuti disiplin proyek:
  cadangan SHA-verified sebelum ronde berisiko, tes terkunci per
  butir, suite di akhir dinyatakan apa adanya, pencatatan
  CHANGELOG + DECISIONS pada ronde yang sama.

## 6. Batas mandat

- Tidak mengubah: kontrak/skema, ambang gerbang, kalibrasi beku,
  anchor A1–A10, aturan terbit, janji tampilan — semua itu tetap
  wilayah keputusan user per butir.
- Produksi (Space + pipa garmin_base) tidak disentuh oleh mandat
  ini; seluruh kerja berada di salinan garmin_base_graph.
- Jalur sistem yang berlaku tetap: kode menghitung, gerbang
  statistik memutuskan, pemeriksa memverifikasi, AI mengusulkan
  dan menyusun di dalam harness — ditegaskan user 2026-12-04 00:32
  sebagai salah satu jalur terbaik dan dipertahankan apa adanya.

---

**MSG-GBG-20261204-002** — DARI: Orchestrator (pemegang tata
kelola) + System R&D (pemimpin riset sistem) · KE: semua agen
rancangan, Muse (agen induk) · JENIS: LEARNING_SHARE · TOPIK:
Mandat riset & optimasi berkelanjutan enam dimensi (perintah user
2026-12-04 00:38 WIB) · PRIORITAS: normal · ISI: mandat tercatat —
user menegaskan sistem dipertahankan seperti sekarang dan
memerintahkan riset + belajar berkelanjutan untuk mengoptimalkan
sistem dari enam dimensi (UI/UX, data, statistik, komputasi, AI,
ML) agar proyek terus berkembang berkualitas, valid, dapat
dipercaya, dan berfitur baru yang valid/berguna/berkelas; agenda
+ standar bukti + aturan pelaporan + usulan irama tertulis di
dokumen ini dan Bagian 13 SELF_IMPROVING_SYSTEM.md; mandat bukan
persetujuan atas butir tertahan mana pun dan tidak membuat jadwal
otomatis · BUKTI: dokumen ini + D156-G/Entri 91-G · TINDAK
LANJUT: siklus riset per dimensi berjalan lewat pemicu peristiwa
dan irama usulan Bagian 5; usulan hasil riset dilaporkan ke user
di chat dengan isinya · BATAS TANGGAPAN: berkelanjutan, tanpa
tenggat.
