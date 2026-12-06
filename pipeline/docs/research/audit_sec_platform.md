# Audit Algoritma Mendalam — Bagian Platform (Agregasi, Layer 3, Followup, Tes)

Peran: Verification-Gate + Diagnostics-Supervisor. Wilayah: `build_snapshot.py`,
`history_store.py` (agregat), `query_history.py`, `followup.py`,
`health_records.py`, `life_events.py`, `ai_guardrails.py` (antarmuka saja),
dan kesenjangan tes `tests_pipeline.py`. Semua angka di bawah adalah output
`docs/research/analysis_platform.py` atas `history.db` read-only (62 hari,
2026-10-01 s.d. 2026-12-01) dan `snapshot.json` asOf 2026-12-01T21:29:40+07:00.
Kasus dua hutang tidur (D39 vs F03) sengaja TIDAK diulang di sini.

## 1. Rumus agregasi persis dari kode

**Layer 2 versi A — `history_store.monthly_aggregates()`** (diterbitkan di
`snapshot.layers.monthlyAggregates`, konsumen R03): SQL `AVG(kolom)` per bulan
kalender. SQL AVG mengabaikan NULL, jadi ini **mean hari-valid**; hari null
dibuang dari penyebut, tidak dihitung 0. `daysWithData = COUNT(*)` = jumlah
BARIS bulan itu (termasuk baris yang metriknya null) — labelnya menyesatkan
untuk metrik berkomponen null. Pembulatan: RHR/HRV/skor/steps/stres/BB 1
desimal (steps bulat), tidur 2 desimal. Justifikasi: tidak ada di kode selain
komentar "monthly averages only".

**Layer 2 versi B — `build_snapshot.build_monthly_aggregates_block()`**
(diterbitkan top-level `snapshot.monthlyAggregates`, D47 "Lapis 1" konteks AI):
**median + [min, maks]** per bulan dari nilai non-null saja
(`_median_rentang`, `statistics.median`, 1 desimal), plus tanggal ekstrem
(seri → tanggal paling awal, `_ekstrem_tanggal`), total jarak lari (kategori
config `lari_jalan`+`trail_running`), frekuensi olahraga, jumlah event jurnal.
`daysValid = len(rows)` — lagi-lagi jumlah baris, bukan hari valid per metrik.
**Blok ini TIDAK memuat steps sama sekali.**

**Rata-rata 14 hari — `build_snapshot.build_insights()`**: jendela
`START = END − 13 hari` s.d. `END` (14 hari kalender inklusif, dari tanggal
asOf run). Aturan D33: penyebut per metrik = jumlah hari dengan nilai HADIR
untuk metrik itu; null dikeluarkan, tidak dihitung 0; `averagesN` diterbitkan.
Steps dibulatkan int, metrik lain 1 desimal. Ini definisi yang BENAR dan
terdokumentasi — dan terbukti cocok hitung-ulang (lihat §2).

**atAGlance**: nilai hari ini diambil dari payload `today` Garmin
(`daily_summary`) dengan pola `ds.get(X) or today_day.get(X)` — fallback
dengan operator `or`, bukan uji `is not None`. Konsekuensi: nilai sah 0
(stres 0, langkah 0, BB charged 0) akan tertimpa nilai cadangan. `avg7dResting`
= `lastSevenDaysAvgRestingHeartRate` bawaan Garmin (definisi Garmin, bukan
hitungan proyek). Skor tidur dari `today_day` (baris 14-hari), durasi dari
`today.sleep` dengan fallback yang sama.

## 2. Bukti data: mean vs median vs mean-termasuk-nol (Okt & Nov 2026)

| Metrik | Bulan | n valid | mean hari-valid (= layers) | mean termasuk-nol | median (= top-level) |
|---|---|---|---|---|---|
| resting_hr | Okt | 31/31 | 52,61 | 52,61 | 52,0 |
| resting_hr | Nov | 30/30 | 51,53 | 51,53 | 51,0 |
| HRV | Okt | 29/31 | 77,72 | **72,71** | **81,0** |
| HRV | Nov | 30/30 | 79,07 | 79,07 | **84,5** |
| tidur (jam) | Okt | 29/31 | 4,38 | 4,10 | 4,31 |
| tidur (jam) | Nov | 30/30 | 4,59 | 4,59 | 4,67 |
| stres | Okt | 31/31 | 28,71 | 28,71 | 28,0 |
| stres | Nov | 30/30 | 26,37 | 26,37 | 25,5 |
| steps | Okt | 31/31 | 5.311 | 5.311 | **3.569** |
| steps | Nov | 30/30 | 5.250 | 5.250 | **2.922** |

Snapshot cocok persis dengan hitung-ulang pada kedua definisinya
(layers Okt HRV 77,7; top-level Okt HRV 81,0; dst.) — tidak ada bug hitung.
Yang material untuk narasi tren:

- **HRV**: rentang antar-definisi di Okt = 72,71–81,0 (**8,3 ms**). Tren
  Okt→Nov: mean +1,35 ms vs median +3,5 ms — arah sama, besar beda 2,6×.
- **Steps**: mean vs median berbeda **1.742 langkah (Okt)** dan **2.328
  (Nov)**; tren mean −61 (nyaris datar) vs median −647 (turun jelas).
  Distribusi langkah sangat miring (hari lari vs hari diam), sehingga
  pilihan statistik MENGUBAH kesimpulan. Dan blok median tidak memuat
  steps, jadi AI yang membaca top-level tidak punya angka langkah bulanan
  sama sekali; AI yang membaca layers mendapat mean.
- Tidur/stres/RHR: selisih antar-definisi ≤0,3 satuan — tidak material.
- Mean-termasuk-nol hanya berbeda bila ada null (HRV & tidur Okt, 2 hari
  null): tidak ada jalur kode yang memakainya saat ini (D33 menutupnya
  untuk insights; SQL AVG juga hari-valid) — dicatat sebagai risiko laten,
  bukan temuan aktif.

Rata-rata 14 hari terverifikasi: hitung-ulang steps 4.981,21 (snapshot
4.981), RHR 49,21 (49,2), HRV 83,71 (83,7), stres 24,14 (24,1), semua
n=14/14 — jendela 18 Nov–1 Des penuh tanpa null.

## 3. Zona waktu & batas hari

- `build_snapshot.LOCAL = timezone(timedelta(hours=7))` — offset TETAP +07:00;
  `ms_to_local_iso()` mengonversi `sleepStartTimestampGMT` dengan offset itu.
  `snapshot.garminTimeZone = "Asia/Bangkok"`; Bangkok dan Jakarta sama-sama
  UTC+7 tanpa DST, jadi **saat ini tidak ada pergeseran numerik** — terbukti
  seluruh `sleep_start_local` tersimpan ber-offset `+07:00` (14/14 baris
  non-null). Risiko bersifat laten: offset dikunci mati, bukan diturunkan
  dari `settings.timeZone`; bila zona Garmin berubah (perjalanan), label
  "+07:00" tetap dipaksakan dan tanggal bisa bergeser tanpa ada yang sadar.
- Atribusi tanggal tidur mengikuti `calendarDate` Garmin (tanggal bangun):
  contoh nyata 2026-11-18 mulai tidur `2026-11-17T23:19:21+07:00` — mulai di
  hari sebelumnya adalah perilaku Garmin yang benar, tetapi konsumen F02
  (keteraturan) membaca jam mulai apa adanya; terdokumentasi di D60-G.
- `activities.start_local`: 31/31 baris TANPA offset dan tanpa pemisah `T`
  (format `YYYY-MM-DD HH:MM:SS`, string naif apa adanya dari Garmin
  `startTimeLocal`). Semua pengelompokan bulanan/harian memakai
  `substr(start_local,1,7|10)` — konsisten selama string Garmin konsisten,
  tetapi tidak ada validasi format di pipeline.
- `sleep_start_local` NULL pada **48/62 hari** (hanya 14 malam terakhir
  punya timestamp; backfill lama tidak menyimpannya). Dampak langsung:
  F02 keteraturan tidur hanya punya nValid 14 dari jendela 28 malam.

## 4. query_history.py & jalur Layer 3 AI

Di sisi pipeline, `query_history.py` **sepenuhnya deterministik**: koneksi
`mode=ro`, hanya 4 fungsi whitelist terparameter (`tren_metrik`,
`banding_periode`, `distribusi_aktivitas`, `cari_health_records`), whitelist
metrik literal, batas 90 baris, timeout 5 detik, tanggal tanpa data →
`{"found": false}` jujur. Tidak ada SQL dari pemanggil. Ini SUDAH VALID.

Celahnya ada di jalur CHAT, dan buktinya tertulis di DECISIONS salinan ini
sendiri (entri konteks chat v2 / D53–D54): *"instruksi pemanggilan skrip
query_history.py DIHAPUS dari jalur chat UI (indeks harian padat
menggantikan perannya di chat; modul pipeline tetap ada untuk agen)"*.
Artinya untuk pertanyaan pengguna di Space:

1. Router deterministik yang tersisa di chat adalah `extractQueryEvidence`
   (JavaScript di Space, di luar repo ini — tidak dapat diverifikasi dari
   kode pipeline) + `dailyHistoryCompact` (maks 365 hari, hanya kolom
   HRV/RHR/tidur/skor/stres/olahraga/event).
2. Pertanyaan Layer 3 yang butuh kolom di luar indeks padat — tren Body
   Battery, respirasi, korelasi dua metrik, perbandingan sebelum/sesudah
   tanggal acuan (`banding_periode`), distribusi aktivitas lintas bulan —
   **tidak punya jalur deterministik di chat**. Model hanya punya Layer 1
   (14 hari) + agregat bulanan + indeks padat; bila kolomnya tidak ada di
   sana, tidak ada mekanisme yang memaksa jawaban "data tidak tersedia di
   konteks" selain instruksi prompt dan `aiGuardrails` (teks, lihat §7).
3. CLI `--range` pada `query_history.main()` menghitung **AVG** (mean),
   menyimpang dari konvensi median blok top-level: HRV Okt via `--range`
   = 77,72 vs median 81,0. Agen yang memakai CLI dan AI yang membaca
   snapshot akan menyebut dua angka "rata-rata HRV Oktober" yang berbeda.

## 5. followup.py — ambang & distribusi nyata

Aturan `decide_followup` murni dan terurut jelas (blokir D22 → tidur+HRV
ada → lastSync lewat batas pagi → maks percobaan / jendela berakhir →
interval → perlu). Tetapi ketiga ambangnya **ad hoc tanpa sumber**:
`batasJamPagi 10:00`, `intervalMenit 30`, `maksPercobaan 4` dari config blok
`susulan` — tidak ada sitasi paper, kalibrasi data, atau catatan keputusan
tentang asal angka selain D26b yang menetapkannya. Distribusi nyata dari
`sync_log` (51 run): manual 40, otomatis 10, **otomatis-susulan hanya 1**
(2026-12-01) — mesin ini praktis belum pernah terpicu dalam 62 hari,
sehingga ambangnya belum pernah divalidasi oleh pengalaman. Blok snapshot
terkini: berhenti karena "tidur dan HRV hari ini sudah tersedia",
percobaanHariIni=1. **Tidak ada satu pun tes untuk followup di
tests_pipeline.py** (grep `decide_followup`/`followup` = 0 hasil di suite
96 tes; docstring modul menyebut harness jam palsu F09–F13, dan harness W
hanya memanggil keputusan sekali atas keadaan home — bukan matriks cabang).

## 6. health_records.py & life_events.py — adakah skor turunan?

**Tidak ada.** Diverifikasi dari kode penuh kedua modul: tidak ada "usia
kesehatan", "life score", atau skor komposit turunan apa pun.
`health_records.turunkan_flag()` hanya menurunkan flag kategorik
(rendah/normal/tinggi) dari nilai terhadap rentang rujukan record itu
sendiri; `ringkasan()` hanya menghitung jumlah record + daftar di luar
rujukan. `life_events` hanya validasi skala preset (mis. perasaan_pagi
1–5 dari config) dan flag `kecualikan_baseline` yang dibaca baselines.
Kedua tabel saat ini KOSONG (0 baris) — jadi tidak ada pula skor turunan
yang berjalan diam-diam atas data nyata. Status: SUDAH VALID (kejujuran
desain terjaga).

## 7. ai_guardrails.py — antarmuka penjagaan klaim (hanya antarmuka)

Yang deterministik: deteksi topik medis `topik_medis()` (regex daftar kata
kunci), ambang `cukup_sampel` (medis: perbandingan n≥7, korelasi n≥14;
non-medis: n≥2), saringan perancu `saring_perancu()`, dan blok snapshot
`aiGuardrails`. Yang TIDAK deterministik: penegakannya. Pipeline hanya
MENERBITKAN blok + teks aturan ke instruksi sistem Space; tidak ada kode
pipeline yang memanggil `cukup_sampel()` terhadap jawaban model atau
menolak klaim. Penjagaan klaim lintas-periode di chat sepenuhnya bergantung
pada kepatuhan model terhadap prompt (plus `extractQueryEvidence` di sisi
Space). Ambang non-medis n≥2 sangat longgar: "kecenderungan" boleh diklaim
dari 2 hari — ini keputusan D50 yang eksplisit, tetapi perlu dicatat
sebagai permukaan risiko narasi, bukan bug.

## 8. Duplikasi definisi antar modul (di luar kasus hutang tidur)

1. **Dua `monthlyAggregates` bernama sama, statistik berbeda** — mean
   (`history_store`, di `layers` + payload pipelineTests untuk R03) vs
   median (top-level `build_snapshot`). Nama field pun berbeda
   (`avgHrvMs` vs `hrvMedian`) sehingga tabrakan diam-diam tidak terjadi,
   tetapi dua konsumen sah membaca dua "agregat bulanan" yang berbeda
   untuk metrik yang sama (HRV Okt 77,7 vs 81,0).
2. **Dua rentang normal HRV tampil bersamaan** — Garmin: baseline
   [71, 100] (kolom `hrv_baseline_low/high`, diterbitkan di
   `atAGlance.hrvStatus`) vs proyek: [76,35 ; 92,65] (median 84,5 ±
   sd_robust 8,15, n=22, `derived_daily` 2026-12-01). Nilai HRV 95 pada
   1 Des "di dalam" rentang Garmin tetapi "di atas" rentang proyek —
   dua jawaban sah yang bertentangan untuk pertanyaan yang sama.
3. **HRV mingguan Garmin ≠ rata-rata 7 hari proyek** — `hrv_weekly_avg`
   Garmin vs mean 7 hari `hrv_last_night` hitung-ulang: selisih konsisten
   −2,0 s.d. −2,6 ms pada 5 hari terakhir (Garmin selalu lebih rendah;
   jendela/definisi Garmin tidak dipublikasikan). `atAGlance.hrvStatus.
   weeklyAvg` menerbitkan angka Garmin tanpa label asal.
4. **RHR punya tiga rata-rata berjalan** — Garmin `avg7dResting`
   (atAGlance), mean 14 hari insights (49,2), mean 7 hari F05 — tiga
   jendela/definisi untuk metrik yang sama, hanya insights yang
   menerbitkan n.
5. **Skor tidur diperlakukan sebagai angka interval** — skor komposit
   Garmin (formula tidak dipublikasikan) di-mean-kan di insights
   (54,3), di-mean-kan di layers bulanan (46,2/51,0), dan di-range-kan
   di top-level. Rata-rata skor ordinal-komposit tidak punya justifikasi
   di kode selain konsistensi.
6. **Ambang completeness ganda** — `completeness.THRESHOLD_DEFAULTS`
   `siang_standar_jam = 8,0` di kode vs config aktif 7,0. Selama config
   terbaca, config menang; bila baca config gagal, ambang diam-diam
   berubah 7→8 dan status STANDAR/PARSIAL bergeser tanpa jejak.
   Terkait: kategori PENUH (cakupan ≥0,90) **tidak pernah terjadi** di
   data nyata (STANDAR 51, PARSIAL 11, PENUH 0 dari 62 hari) — saringan
   baseline `SIANG_LOLOS = (PENUH, STANDAR)` secara efektif hanya
   STANDAR yang bekerja.

## 9. Temuan berkode

| Kode | Keparahan | Temuan | Bukti kunci | Perbaikan + kelayakan |
|---|---|---|---|---|
| P-01 | TINGGI | Dua definisi agregat bulanan bernama sama (mean vs median) hidup berdampingan untuk konsumen berbeda | HRV Okt 77,7 (layers) vs 81,0 (top-level); steps tren −61 (mean) vs −647 (median) | Satukan konvensi: median sebagai satu-satunya agregat bulanan AI + mean dipertahankan hanya untuk R03 dengan nama eksplisit `monthlyAveragesLegacy`. BISA SEKARANG |
| P-02 | TINGGI | Blok median top-level tidak memuat steps; tren langkah bulanan tidak tersedia bagi AI dari blok itu | `build_monthly_aggregates_block` tanpa field steps; median steps Okt 3.569 / Nov 2.922 tidak terbit di mana pun | Tambah `stepsMedian`+`stepsRange` (dan tanggal ekstrem) ke blok top-level. BISA SEKARANG |
| P-03 | TINGGI | Jalur Layer 3 deterministik dicabut dari chat; pertanyaan di luar kolom indeks padat tidak punya router paksa | DECISIONS: instruksi query_history dihapus dari jalur chat; indeks padat hanya 5 metrik | Kembalikan jembatan deterministik terbatas di Space (panggil fungsi whitelist untuk metrik di luar indeks) ATAU terbitkan blok agregat tambahan (BB/respirasi bulanan) ke snapshot. BISA SEKARANG (opsi blok) / BUTUH KEPUTUSAN (opsi jembatan) |
| P-04 | SEDANG | followup: ambang ad hoc tak bersumber + 0 tes di suite + hanya 1 pemicuan nyata dari 51 run | config susulan 10:00/30/4; sync_log susulan=1; grep tes=0 | Tambah tes matriks cabang (usulan P-T04) + catat dasar ambang di DECISIONS atau kalibrasi dari distribusi lastSync nyata. BISA SEKARANG |
| P-05 | SEDANG | Dua rentang normal HRV (Garmin [71,100] vs proyek [76,3–92,7]) tampil tanpa label pembeda asal | derived_daily 1 Des vs atAGlance.hrvStatus | Labeli eksplisit "rentang Garmin" vs "rentang personal proyek" di blok/UI; AI diarahkan memakai rentang proyek. BISA SEKARANG |
| P-06 | SEDANG | Fallback atAGlance memakai `or` — nilai sah 0 tertimpa fallback | pola `ds.get(...) or today_day.get(...)` untuk resting/stress/steps | Ganti ke uji `is not None`. BISA SEKARANG |
| P-07 | SEDANG | CLI query_history `--range` memakai AVG, menyimpang dari konvensi median | HRV Okt 77,72 (CLI) vs 81,0 (snapshot) | Samakan ke median + terbitkan n; atau ganti nama output `avg`→ eksplisit dan dokumentasikan. BISA SEKARANG |
| P-08 | SEDANG | `daysValid`/`daysWithData` menghitung baris, bukan hari valid per metrik | Okt: daysValid=31 padahal HRV & tidur hanya 29 hari valid | Terbitkan n valid per metrik (pola averagesN D33) di kedua blok bulanan. BISA SEKARANG |
| P-09 | SEDANG | Penegakan ai_guardrails berhenti di prompt; tidak ada verifikasi klaim deterministik pasca-jawaban; ambang non-medis n≥2 | bangun_blok hanya menerbitkan teks; cukup_sampel tidak dipanggil jalur jawaban | Minimal: uji eval deterministik atas konteks (sudah ada T37–T45 sebagian) + turunkan klaim tren non-medis ke n≥4. BUTUH KEPUTUSAN untuk ambang; verifikasi pasca-jawaban TIDAK ADA ALTERNATIF JUJUR di pipeline saat ini |
| P-10 | RENDAH | Offset zona dikunci +07:00, tidak diturunkan dari timeZone Garmin; benar hanya karena Bangkok=Jakarta | LOCAL tetap; garminTimeZone Asia/Bangkok; semua offset tersimpan +07:00 | Turunkan offset dari settings/timeZone saat build. BISA SEKARANG |
| P-11 | RENDAH | Kategori PENUH completeness mati di data nyata (0/62) + default kode 8,0 vs config 7,0 | status_siang: STANDAR 51, PARSIAL 11, PENUH 0 | Kalibrasi ulang ambang cakupan dari distribusi nyata atau terima PENUH sebagai kategori aspiratif terdokumentasi; samakan default kode ke config. BISA SEKARANG |
| P-12 | RENDAH | Skor tidur di-mean-kan lintas blok tanpa justifikasi interval | insights 54,3; layers 46,2/51,0 | Tambah median skor di top-level (sudah ada range) dan catatan bahwa mean skor bersifat deskriptif. BISA SEKARANG |
| P-13 | INFO | health_records & life_events: TIDAK ada skor turunan (usia kesehatan/life score) | baca kode penuh; kedua tabel 0 baris | Tidak perlu perbaikan. SUDAH VALID |
| P-14 | INFO | query_history pipeline deterministik & read-only secara konstruksi; insights D33 terverifikasi angka persis | §2 & §4 | Pertahankan. SUDAH VALID |

## 10. Analisis kesenjangan tes (tests_pipeline.py, 7.317 baris, 96 tes)

Klasifikasi per modul hitung utama — NILAI = fixture angka pasti /
hitung-ulang independen yang akan FAIL bila rumus berubah; KEBERADAAN =
field/tipe/label saja; CAMPURAN/KONSISTENSI = sebagian nilai, sebagian
cocok-diri (live vs live):

| Modul | Tes | Nilai | Keberadaan/campuran |
|---|---|---|---|
| baselines | T12, T13, T14, T17, T20, T30 (+R03 sebagian) | 6 nilai penuh | — (terkuat) |
| strain_recovery | T22–T26 | 5 nilai penuh | — (terkuat) |
| completeness | C01–C07, V01–V08, AD01–AD05 (19) | 15 nilai | 4 campuran (C01, C03, C07, V05) |
| wave1_features | T48–T52 | 3 nilai (T48–T50) | T51 label/keberadaan, T52 campuran |
| insight_engine | T53–T58 | 2 nilai (T53, T54) | T55 campuran, T56 bahasa, T57 konsistensi-live, T58 keberadaan |
| build_snapshot agregasi | R03, T05, T06, T15, T35, T46, T47 | T05 & T35 hitung-ulang penuh; T15 nilai; T06 nilai-teks | R03 acuan beku (rentan basi — lihat bawah), T47 nilai-sebagian, T46 campuran |
| sports_summary | T29 | nilai-sebagian saja | zona HR berbobot waktu, pace, dan cabang narasi ACWR di `_ai_insight` tidak diuji nilai per cabang |
| query_history | T36 | nilai-sebagian | `banding_periode`, `distribusi_aktivitas`, `cari_health_records`, dan CLI `--range` tidak diuji |
| followup | — | **0 tes** | seluruh matriks cabang D26b tanpa tes di suite |

Distribusi ringkas pada cakupan audit (50 unit tes terpetakan):
**±35 nilai penuh/sebagian-kuat, ±9 campuran/konsistensi, ±5
keberadaan/label/bahasa, 1 modul tanpa tes sama sekali (followup).**

Cabang rumus penting TANPA tes nilai (konkret):

1. `followup.decide_followup` — semua 6 cabang (blokir, lengkap,
   lastSync>batas, maks percobaan, jendela berakhir, interval, perlu):
   tanpa tes. ID terdekat: tidak ada (F09–F13 hanya disebut docstring).
2. `build_snapshot.build_monthly_aggregates_block` untuk **steps** —
   field tidak ada, jadi tidak ada yang bisa dites (celah P-02); T35
   hanya memeriksa hrvMedian/daysValid/jarak/frekuensi, BUKAN
   rhrMedian/sleepMedian/stressMedian/respirasiMedian per bulan
   (helper `_agregat_independen` menghitungnya tetapi asersi T35 tidak
   membandingkannya).
3. `history_store.monthly_aggregates` — R03 memakai acuan BEKU per
   27 Nov (Nov parsial 1–27: avgSteps acuan 5.588 vs nilai penuh Nov
   saat ini 5.250) dengan jendela bounded; pergeseran definisi AVG→lain
   pada data di luar jendela acuan tidak tertangkap.
4. `query_history.banding_periode` (median sebelum/sesudah + n untuk
   guardrail) dan `--range` CLI (AVG) — tanpa tes; T36 hanya tren/ro/
   whitelist.
5. `sports_summary.hr_zones_from_payload` — aturan bobot durasi
   antar-sampel & penjepit largest-remainder persen zona: T29 memeriksa
   total/blok, bukan fixture seri HR dengan persen zona pasti.
6. `insight_engine._item_pemulihan` — aturan penurunan tingkat bila BB
   terakhir rendah walau sinyal lain baik: T53–T55 tidak memfixture
   cabang penurunan ini dengan angka pasti.
7. `build_snapshot` atAGlance fallback `or` (P-06) — tidak ada tes yang
   memberi nilai 0 pada payload today untuk membuktikan fallback tidak
   menimpa.

## 11. Rekomendasi peran (format MSG-GBG)

```
MSG-GBG-AUDIT-PLATFORM-01
DARI: Verification-Gate + Diagnostics-Supervisor (agen audit platform)
KE: Orchestrator
JENIS: RECOMMENDATION
TOPIK: Satukan konvensi agregat bulanan & kembalikan steps ke blok median
BUKTI: P-01/P-02 — HRV Okt mean 77,7 vs median 81,0; tren steps mean −61
  vs median −647; blok top-level tanpa steps (analysis_platform.py §1)
TINDAK LANJUT: DECISION_NEEDED ke user: tetapkan median sebagai agregat
  bulanan kanonis AI; tambah stepsMedian/Range; rename blok mean menjadi
  legacy eksplisit. BISA SEKARANG sesudah keputusan.
```

```
MSG-GBG-AUDIT-PLATFORM-02
DARI: Verification-Gate + Diagnostics-Supervisor (agen audit platform)
KE: Orchestrator
JENIS: RECOMMENDATION
TOPIK: Tutup celah Layer 3 chat & beri followup tes matriks cabang
BUKTI: P-03 (instruksi query_history dihapus dari chat per DECISIONS;
  indeks padat hanya 5 metrik) + P-04 (followup 0 tes, 1 pemicuan/51 run)
TINDAK LANJUT: (a) terbitkan blok agregat BB/respirasi bulanan ke snapshot
  sebagai penutup celah termurah; (b) adopsi tes usulan P-T01..P-T07 di
  bawah ke suite. BISA SEKARANG.
```

Tes nilai baru yang diusulkan (ID usulan + nama + fixture):

| ID usulan | Nama | Fixture |
|---|---|---|
| P-T01 | Followup matriks cabang D26b | 7 keadaan db_state sintetis (blocked; sleep+hrv ada; lastSync 10:01 vs batas 10:00; attempts 4/4; asOf 10:00 tepat; last followup 29 vs 30 menit; perlu) → keputusan + alasan persis |
| P-T02 | monthlyAggregates median lengkap per metrik | DB fixture 4 hari: HRV [80, 90, null, 100] → median 90, nValidMetrik 3, daysValid(bulan) 4; steps [0, 3000, 9000, null] → stepsMedian 3000 |
| P-T03 | query_history banding_periode median + n | daily fixture 6 hari sebelum (HRV 70..75) & 6 sesudah tanggal acuan (80..85) → median sebelum 72,5 n=6, sesudah 82,5 n=6 |
| P-T04 | CLI --range konsisten median | rentang fixture sama dengan P-T02 → avg diganti median 90 (atau FAIL terdokumentasi bila AVG dipertahankan bernama) |
| P-T05 | Zona HR sports_summary berbobot waktu | payload seri HR: sampel (t=0,100bpm),(t=60,190bpm),(t=180,100bpm), hrMaks 195 → persen Z5/Z1 pasti mengikuti bobot interval-sebelumnya |
| P-T06 | atAGlance fallback nilai 0 | payload today stress avg=0 & steps=0 dengan today_day stress=25/steps=5000 → atAGlance WAJIB 0, bukan 25/5000 |
| P-T07 | Penurunan tingkat _item_pemulihan | snapshot fixture: HRV z baik + tidur 4,45 jam + BB terakhir 5 → item pemulihan tingkat "perhatian" (bukan "baik"), skor persis modul |

— Selesai. Skrip bukti: `docs/research/analysis_platform.py` (dapat
dijalankan ulang, read-only).
