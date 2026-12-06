# Program Perbaikan Langsung SI-17/20/23/24/25/28 — Hasil Pelaksanaan (D140-G, Entri 75-G)

Ronde pelaksanaan butir LANGSUNG dari riset menyeluruh 2026-12-03 (D139-G), atas mandat
program dari agen induk (Muse, koordinator akhir). Pemilik program: agen pemilik tiap butir;
pelaksana teknis: subagen koordinator yang bekerja ATAS NAMA dan di bawah piagam agen pemilik.
Cadangan pra-ronde: `~/workspace/garmin_base_graph_backup_perbaikan_pre/` (61 berkas, SHA terverifikasi).
Produksi tidak disentuh; tanpa sinkron penuh; snapshot tidak dibangun ulang.

**Hasil akhir:** 5 butir SELESAI penuh (SI-17, SI-20, SI-23, SI-24, SI-25 tahap bayangan),
1 butir SELESAI SEBAGIAN (SI-28: sub-butir (a)(b)(c)(d)(f) selesai; sub-butir (e) BERHENTI →
PERLU KEPUTUSAN, bukti di bawah). Verifikasi akhir: suite pipeline keadaan **151/151 PASS**
(147 + T115/T116/T117/T118), lapisan hermetik **6/6 PASS**, tes laporan **15/15 PASS**,
py_compile semua berkas suntingan OK, manifest kode 50 berkas check OK.

---

## SI-17 [Computation] — Saringan hari berjalan blok ringkasan — SELESAI

- **Penanda kanonis terbukti:** penanda hari berjalan adalah `completeness.berjalan == True`
  (pada data kini hanya 2026-12-03; status siang KOSONG juga hanya tanggal itu). Tanggal
  SEMENTARA yang sudah hari kalender lengkap (1–2 Des) TIDAK dikeluarkan — mengeluarkannya
  menghasilkan 4.272, bukan angka terbukti 4.624. Rumusan registri "KOSONG/SEMENTARA" longgar;
  yang berlaku adalah penanda berjalan (penafsiran ini tercatat di D140-G).
- **Kode:** `build_snapshot.build_insights` — agregat (averages, averagesN, counts, extremes,
  zoneDays) dihitung atas himpunan tersaring; periodStart/periodEnd/days tetap jendela penuh;
  field aditif baru `hariDikecualikan`. `wave1_features.hitung_f05(..., kecualikan=None)` —
  tanggal berjalan dikeluarkan dari kedua jendela 7 hari; `compute_block` memasok himpunan dari
  kueri completeness terjaga (DB fixture tanpa tabel → tanpa saringan).
- **Bukti live:** averages.steps **4.297 → 4.624 persis**; averagesN.steps 13; footer
  "total 60.116 dalam 13 hari". F05 berakhir 2026-12-03: n=6, HRV mean 81,83 / median 88,0.
- **Di luar cakupan (tercatat):** avg7dResting/hrv weeklyAvg atAGlance adalah nilai pasokan
  Garmin berlabel ("Rata-rata 7 hari dari Garmin") — bukan hitungan blok ringkasan.
- **Tes:** T05 diperbarui (hitung-ulang menyaring + membandingkan medians & hariDikecualikan;
  cek fixture hari berjalan ekstrem 99.999 langkah tidak mengubah agregat apa pun); T05/T06/T15 PASS.

## SI-20 [Computation] — Median kanonis ditegakkan — SELESAI (temuan A-13 tertutup di kode)

- **Pendekatan:** median menjadi pendamping kanonis di samping mean BERLABEL eksplisit
  (pola warisan monthlyAggregates); konsumen prosa beralih ke median + kata "nilai tengah".
  Mean berlabel yang DIPERTAHANKAN: tabel split stres laporan (header "Stres rata-rata"),
  tabel kerja-vs-akhir-pekan (catatan "rata-rata sederhana"), field terstruktur `rata_*`,
  jalur klinis R05c (SQL AVG, terpisah), waktu jam pelatih_tidur, definisi ACWR.
- **Kode:** build_insights field baru `medians` (live: langkah 2.517; tidur 4,5; HRV 89,0;
  RHR 48; stres 24; BB maks 84). F05: helper `_tengah()` — setiap blok metrik gains
  `nilaiTengah`, stres gains `nilaiTengah7Hari/Sebelumnya/selisihNilaiTengah`; kunci
  `rataRata*` tidak berubah. insight_engine mengonsumsi median (kata "Nilai tengah …").
  report_engine: angka kunci pekan → median; field `tengah_*` di hitung_mingguan/bulanan;
  narasi mingguan, fokus_mingguan, catatan angka kunci, Sorotan utama bulanan, dan arah
  bulan depan beralih ke median + "nilai tengah".
- **Bukti:** F05 berakhir 2026-12-02: HRV mean 83,0 → median **90,0** (angka riset persis).
- **Tes:** T52 (hitung-ulang median tersaring), T57 (sumber kanonis baru), R03/R05a ditulis
  ulang ke aturan median dengan komentar D140-G, T102 cek silang PDF → nilai tengah
  (mean 4,5 → median 4,4 untuk pekan 26 Nov–2 Des). tests_report 15/15 PASS.

## SI-23 [Computation] — Kebersihan hitung — SELESAI (4/4 sub-butir)

- (a) Dedup z: `baselines.z_hitung_langsung(conn, config, target_iso, metric)` menjadi jalur
  tunggal; `kesiapan._z_hitung_langsung` kini adaptor delegasi tipis. **Bukti kesetaraan:
  blok kesiapan kode lama (salinan cadangan) vs baru identik pada 64 tanggal.**
- (b) Tes baru **T115 PASS**: salinan temp history.db — respirasi 2026-12-02 di-NULL-kan +
  baris derived dihapus → `respirasiDialihkanKeHrv` True, bobot HRV 0,40 (0,35+0,05);
  kontrol data asli = pengalihan mati; jalur langsung z HRV cocok hitung-ulang median/MAD.
- (c) `beban_trimp.compute_block` gains field aditif `sensitivitasHrMaks` (±5 bpm ≈ ∓7–8%
  ATL/CTL/TSB; ACWR praktis tak berubah; HR maks teramati 193). Live: ATL 58,8 / CTL 42,0 /
  TSB −16,8 / ACWR 0,912.
- (d) Blok baselines gains `saringan` {jendelaHari 28, hariLolos 20, hariTersaring 8} —
  konsisten n per-metrik 20 (riset: "20–21 dari 28").

## SI-24 [AI Engineer & Insight] — Jembatan pola W ke chat — SELESAI (tanpa berhenti)

- **Mekanisme pembayaran sesuai rumusan registri sendiri** ("dibayar peringkasan
  petaSitasi/fiturRingkas"): petaSitasi tidak disentuh (ke-17 entri PAPER adalah "utama"
  di ≥1 topik — tak ada yang bisa dipendekkan); pembayaran dari peringkasan fiturRingkas
  saja; tidak ada blok sah yang dihapus.
- **Kode:** chat_context — blok teks padat baru `polaWawasanRingkas` (header + baris
  `ID|RHO|N|LABEL`, rho format Indonesia); fallback hitung langsung via
  `pola_wawasan.compute_block(berkas_vonis=False)` bila snapshot belum membawa blok;
  ATURAN_PAKAI diperluas (kutipan sah dari penghubungKejadian ATAU polaWawasanRingkas);
  ringkasan14Hari gains `nilaiTengah`; peringkasan fiturRingkas (rentangHutangJam tanpa
  perParuhWaktuHari, catatan keteraturan dipadatkan, panelMingguan median-saja).
  cek_angka — leksikon `kekuatan_pola` + `pasangan_pola`; indeks per pola kunci `pola:<ID>`
  menyimpan |kekuatan| (tokenizer tak membaca tanda minus — arah TIDAK terverifikasi,
  batas jujur ini tertulis di docstring modul); klaim ber-ID W terselesaikan dua arah.
  Siklus penilaian: teks pengingat SI-07 di learning_cycle diperluas ke pola TERBIT +
  tertahan (pelajaran W17).
- **Bukti anggaran:** komposisi realistis pasca-perbaikan **7.947 token** (margin 53);
  komposisi snapshot tersimpan 7.914. chat_context.json di disk diregenerasi dari snapshot
  tersimpan dengan kode kini (snapshot.json utuh). Klaim W08 benar → 2 diperiksa/2 cocok;
  klaim salah (0,55/40) → terkoreksi ke 0,34/62. Tes baru **T116 PASS**.

## SI-25 [Computation + Diagnostics Supervisor] — CUSUM bayangan — SELESAI (vonis: BELUM LOLOS)

- **Kode:** modul baru `cusum_bayangan.py` (stdlib murni + jembatan stat_venv; terdaftar di
  manifest, 50 berkas). CUSUM dua sisi (k=0,5, grid h {3,4,5,6}) + ringkasan EWMA atas residu
  harian vs baseline bergulir 28 hari median/MAD (min 14 sampel) untuk hrv/rhr/respirasi
  (residu 48/50/34). BAYANGAN MURNI: hanya menulis `docs/learning/CUSUM_BAYANGAN.json`;
  tes T117 memastikan SHA snapshot tak berubah.
- **Kalibrasi = gerbang proyek (D108-G/D109-G):** alarm terkonfirmasi bila selisih median
  jendela-sesudah (14 hari) vs sebelum (28 hari) CI bootstrap 95% tak memuat 0 DAN
  Mann-Whitney pFdr (BH atas keluarga alarm) < 0,05 DAN arah konsisten.
- **Hasil 64 hari:** CUSUM **sepakat dengan ruptures** — alarm RHR turun **2026-11-27** pada
  h=3 dan h=4 (jeda deteksi 8 hari sesudah titik perubahan resmi 2026-11-19; wajar untuk
  akumulator). Tetapi **vonisKalibrasi = BELUM LOLOS, hTerpilih None**: pada h=3 ada 2 alarm
  dan keduanya tak terkonfirmasi — alarm HRV turun 2026-12-02 (efek tepi data: jendela
  sesudah hanya 2 hari, CI [−41, 6], pFdr 0,36) dan alarm RHR itu sendiri (jendela sebelum
  tercemar pergeseran 19–26 Nov; selisih median −3,5, CI [−6, 1,5], pFdr 0,065–0,13);
  h=5/6 nol alarm (peristiwa acuan terlewat). Metode **TIDAK disetel ulang demi memaksa
  lolos** — sesuai usulan, kalibrasi gagal = tetap tersembunyi, menjadi bahan siklus
  berikutnya. Tes baru **T117 PASS**.

## SI-28 [Orchestrator + Data Ingestion] — Paket optimasi operasi — SELESAI SEBAGIAN

Basis sebelum (terukur ronde riset): run #62 = 406 dtk, 133 panggilan mentah, fase ambil 83%;
blocked/ 91.814.699 byte / 3.150 berkas; raw/ 24.805.179 byte.

- **(a) Lantai bongkahan — SELESAI.** backfill_history: perulangan bongkahan berhenti bila
  ujung bongkahan < MIN(daily.date) yang dibaca dari basis data (bukan tertanam); basis data
  kosong mempertahankan perilaku lama (2 bongkahan kosong). Bongkahan 3 → 1: **−12 panggilan**.
- **(b) Cache rincian aktivitas — SELESAI.** build_snapshot: tabel `activity_details_cache`
  (hash ringkasan aktivitas → rincian terproses); ringkasan tak berubah = 0 panggilan;
  run tanpa aktivitas baru hanya menyegarkan 1 entri tertua (rotasi, 2 panggilan);
  kegagalan segar saat rotasi jatuh ke salinan tersimpan; cache nonaktif (DB tak tersedia)
  = perilaku lama. **20 → 2 panggilan** pada run tanpa aktivitas baru (−18).
- **(c) Jendela seri HR/BB — SELESAI.** `_rentang_target_seri`: tanggal belum FINAL ∪ 14 hari
  terakhir (mitigasi sapuan penuh mingguan lewat meta `sapuan_seri_penuh_terakhir`).
  Pada data kini: 15 tanggal target → **HR 64 → 15 panggilan (−49); BB 10 → 1 bongkahan (−9)**.
- **(d) Karantina tanpa salinan raw — SELESAI.** `sync.gabung_raw_karantina`: berkas
  content-addressed digabung ke raw/ produksi (dedup per hash) sebelum staging dipindah;
  bukti menyimpan index.jsonl + RAW_DIGABUNG.json. Retroaktif pada 4 kandidat lama dengan
  verifikasi SHA-256 per berkas sebelum penghapusan (3.121 berkas terverifikasi, 10 berkas
  unik digabung 599.576 byte, 0 gagal verifikasi): **blocked/ 91.814.699 → 25.685.246 byte
  (−66.129.453; −72%)**. Target registri ±16 MB tidak tercapai penuh — sisa 25,7 MB adalah
  salinan history.db kandidat (bukti karantina, retensinya diatur SI-12), bukan lagi raw;
  duplikasi raw — sasaran sub-butir ini — terhapus tuntas.
- **(e) Duplikasi pipelineTests — BERHENTI → PERLU KEPUTUSAN.** Bukti penghenti: server Space
  membaca `pipelineTests.syncLog` pada jalur muat-hasil sinkron (actions.ts baris 8673,
  10859, 11283 — domain E-21) dan `pipelineTests.completenessSummary` sebagai sumber
  cadangan (baris 9460). Menghapus kunci itu dari snapshot terbit mengubah kontrak sajian
  Diagnostik/muat-hasil Space — di luar rumusan pipeline murni; hanya monthlyAggregates
  (596 byte) yang tampak tak terkonsumsi. Penghematan total pun hanya ±13,6 KB dari
  751.698 byte (1,8%). Rekomendasi: putuskan bersama SI-29 (keluarkan pipelineTests) oleh
  user dengan Frontend QA sebagai pemilik sisi Space.
- **(f) Durasi per fase — SELESAI.** sync.py mencatat `faseDurasiMs` (backfill, finalitas1,
  kelengkapan, respirasi, baseline, build, ingestRaw, finalitas2, tes) ke sync_status.json
  dan kolom aditif baru `sync_log.fase_durasi` (migrasi ALTER terpola, tercatat di D140-G
  sesuai catatan registri). Tes **T118 PASS** mengunci (a)(b)(d)(f) pada helper murninya.

- **Total panggilan terukur (komponen yang ditangani): −88 dari 133** per run penuh.
  Waktu: perkiraan registri per komponen (a) ±28 dtk + (b) ±58 dtk + (c) ±107 dtk (proporsi
  49/85 panggilan seri dari ±186 dtk terukur) ≈ **±195 dtk perkiraan** → run 406 → ±210–250
  dtk **sebagai perkiraan**; bukti ujung-ke-ujung hanya bisa diberikan sinkron resmi
  berikutnya (ronde ini tanpa sinkron, sesuai mandat).

---

## Pesan protokol ronde ini

### MSG-GBG-20261203-029 · LEARNING_SHARE · computation → semua agen
SI-17 SELESAI (D140-G): blok ringkasan kini menyaring hari berjalan dengan penanda kanonis
`completeness.berjalan` — BUKAN status finalitas (tanggal SEMENTARA yang sudah lengkap tetap
bahan agregat). Bukti: averages.steps 4.297 → 4.624 persis; field aditif `hariDikecualikan`;
dikunci T05. Agen konsumen snapshot: bedakan selalu "hari berjalan" dari "hari belum final".

### MSG-GBG-20261203-030 · LEARNING_SHARE · computation → semua agen
SI-20 + SI-23 SELESAI (D140-G): median kanonis ditegakkan di build_insights (`medians`),
F05 (`nilaiTengah*`), insight_engine, dan narasi report_engine — temuan A-13 tertutup di
kode. Mean yang bertahan semuanya BERLABEL eksplisit atau definisi (ACWR, jam pelatih tidur,
tabel laporan berlabel). Jalur z tunggal di baselines.z_hitung_langsung; jalur pengalihan
bobot respirasi terkunci T115; blok beban membawa sensitivitasHrMaks; blok baselines membawa
`saringan`. Tes ekspektasi yang mengikuti perubahan kanonis: T52, T57, T102, R03, R05a.

### MSG-GBG-20261203-031 · LEARNING_SHARE · ai-engineer-insight → ai-chat-guardrails, semua agen
SI-24 SELESAI (D140-G): keluarga W kini bisa dikutip chat secara sah lewat blok padat
`polaWawasanRingkas` dan diverifikasi cek_angka per pola (kunci `pola:<ID>`). Anggaran
konteks 7.947/8.000 token. Batas jujur pemeriksa: besaran |rho| + n terverifikasi, ARAH
hubungan tidak (tokenizer tak membaca tanda minus) — tertulis di docstring cek_angka.
Pengingat siklus penilaian pola kini mencakup pola TERBIT (pelajaran W17).

### MSG-GBG-20261203-032 · PROBLEM_REPORT · computation + diagnostics-supervisor → verification-gate, semua agen
SI-25 tahap bayangan SELESAI, vonis kalibrasi **BELUM LOLOS** (D140-G): CUSUM sepakat dengan
ruptures pada peristiwa RHR (alarm 2026-11-27, h=3/4) tetapi kedua alarm h=3 gugur gerbang
konfirmasi proyek (satu efek tepi data, satu jendela tercemar pergeseran itu sendiri);
h=5/6 melewatkan peristiwa. Metode TIDAK disetel pasca-hoc. CUSUM tetap tersembunyi penuh;
bahan penilaian ulang: siklus berikutnya sesudah jendela data bertambah. Catatan:
`docs/learning/CUSUM_BAYANGAN.json`; modul `cusum_bayangan.py`; dikunci T117.

### MSG-GBG-20261203-033 · LEARNING_SHARE · orchestrator + data-ingestion → semua agen
SI-28 (a)(b)(c)(d)(f) SELESAI (D140-G): −88 panggilan terukur per run penuh (bongkahan
3→1, rincian 20→2, seri HR 64→15, BB 10→1); blocked/ 91,8 MB → 25,7 MB (duplikasi raw
terhapus; sisa = DB bukti); durasi per fase kini tercatat di sync_status + sync_log.
Penghematan waktu ±195 dtk adalah PERKIRAAN per komponen — vonis ujung-ke-ujung menunggu
sinkron resmi berikutnya. Waspada: sapuan penuh mingguan seri (meta
`sapuan_seri_penuh_terakhir`) membuat satu run per minggu lebih panjang secara sah.

### MSG-GBG-20261203-034 · DECISION_NEEDED · orchestrator (atas nama data-ingestion) → human-gate/user
SI-28 sub-butir (e) BERHENTI: menghapus syncLog/completenessSummary dari dalam
pipelineTests snapshot terbit akan memutus jalur muat-hasil + Diagnostik Space yang
membacanya (bukti baris kode di dokumen ronde ini). Diminta keputusan user: (i) batalkan
(e) dan tangani ukuran pipelineTests lewat SI-29 sekalian (rekomendasi pemilik), atau
(ii) setujui perubahan kontrak sajian dengan ronde Space pendamping oleh Frontend QA.
Penghematan yang tertunda hanya ±13,6 KB (1,8% snapshot) — tidak mendesak.
