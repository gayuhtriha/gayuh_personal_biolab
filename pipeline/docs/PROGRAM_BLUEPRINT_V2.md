# PROGRAM BLUEPRINT V2 — Penerapan Blueprint Produk Garmin Health AI v2.0 (30 Nov 2026)

Dokumen hidup program. Sumber kebenaran spesifikasi: PDF unggahan user
`~/workspace/user/files/Blueprint_Produk_Garmin_Health_AI___Versi_2.0__30_Nov_2026.pdf`
(22 halaman, dibaca penuh 2026-12-02). Mandat: perintah otonom penuh user
2026-12-02 21:18 WIB — "jalankan penuh". Semua kerja di SALINAN
(`garmin_base_graph` + Space `gayuh-biolab-graph`); produksi tidak disentuh.

Cadangan pra-program: `~/workspace/garmin_base_graph_backup_blueprint_pre`
(SHA gabungan manifes `8b3218ea…`, 1.992 berkas, identik dengan sumber).

## Fakta kelayakan data (diverifikasi dari history.db salinan, 2 Des 2026)

- `daily`: 63 hari (1 Okt–2 Des 2026) — tidur (mulai/selesai lokal, fase, skor,
  SpO2 rata-rata, HR rata-rata tidur), HRV malam, RHR, respirasi tidur/bangun,
  BB charged/drained/maks, stres rata-rata/maks. Lengkap untuk M1/M2/M3/M8/M9.
- `hr_series`: 32.934 titik (epoch_ms, bpm), sampling ±2 menit, 63 hari —
  **HR nadir selama tidur BISA dihitung** (titik minimum + jamnya di jendela
  tidur). Bukan data FIT per detik; resolusi 2 menit dinyatakan apa adanya.
- `activity_series`: 11 dari 32 aktivitas punya seri titik
  `{dist, hr, speed, elev, cadence, power}` (tanpa cap waktu; Δt diturunkan
  dari Δdist/speed atau durasi/jumlah titik). Cukup untuk TRIMP per titik pada
  11 sesi itu + EF/decoupling pada 4 sesi lari/trail; 21 aktivitas lain memakai
  TRIMP sesi dari HR rata-rata (diberi label sumbernya).
- `bb_series`: 388 titik saja (±6/hari) — terlalu jarang untuk kurva; dipakai
  hanya sebagai konteks, bukan dasar metrik baru.
- **Seri waktu stres TIDAK tersedia**: tidak ada `stressValuesArray` di raw
  store (0 berkas) — API jalur kita hanya memberi agregat harian stres.
  Konsekuensi: *Stress Decay Time* (M7) **belum bisa dihitung jujur**; dicatat
  sebagai batas, tidak dikarang dari proksi.
- `life_events`: skema ada, **0 baris** (belum ada episode sakit/cedera/donor
  tercatat). `health_records`: skema + modul ada, **0 baris** (belum ada MCU
  dimasukkan). Modul yang bergantung padanya dibangun logikanya + diuji dengan
  data rekaan terkunci di tes, dan tampil jujur "belum ada data" di UI.
- Baseline: `baselines.py` (median/MAD 28 hari, jendela PENUH/STANDAR + FINAL,
  minSampel 14) → `derived_daily` (5 metrik: hrv, rhr, tidur, stres,
  respirasi). Semua z-score modul blueprint membaca dari sini.
- Kalibrasi beku (tidak berubah): hrMaks 195, hrOutlierBatas 200,
  siang_standar_jam 7,0, kebutuhanTidurJam 8. Config v8.

## Pemetaan M0–M13 (status jujur per 2 Des 2026)

| Modul | Status | Bukti yang ada | Celah terhadap blueprint | Gelombang |
|---|---|---|---|---|
| M0 Fondasi | ADA | sync.py, completeness, baselines, schema_contract (SC01), field-drought, cadangan | — (di luar program ini) | — |
| M1 Kesiapan | **ADA — Gelombang A (D114-G)** | Penanda deviasi + "sedang dipantau" (bukan skor) | Skor 0–100 rumus blueprint + zona + batas maks 33 + rincian komponen | **A** |
| M2 Beban TRIMP | **ADA — Gelombang A (D114-G)** | strain_recovery.py: beban linear + ACWR coupled-rolling | TRIMP Banister, ATL/CTL/TSB EWMA, ACWR rata-rata TRIMP, fokus beban zona, label tanpa-HR | **A** |
| M3 Pelatih Tidur | **ADA — Gelombang A (D114-G)** | wave1 F02 keteraturan (SD), F03 utang peluruhan-lambat (rentang), kartu target tidur sore (kartuHarian) | Kebutuhan blueprint (dasar+beban+⅓ utang), utang 7 hari berbobot, konsistensi rumus blueprint, jam tidur bertahap, HR nadir, variabilitas midpoint, recharge rate, penanda sesi malam | **A** |
| M4 Kecerdasan Lari | **ADA — Gelombang D (D117-G)** | activity_series (4 sesi lari/trail berseri) | EF, decoupling, Riegel, deteksi cadence lock | **D** |
| M5 Kartu Multi-Olahraga | ≈ ADA | config 8 kategori + sports_summary + kartu adaptif | — | — |
| M6 Konteks Hidup | **ADA — Gelombang B (D115-G)** | life_events.py + blok lifeEvents + Jurnal UI | kandidat_pulih (2 hari normal), pemicu exception-based | **B** |
| M7 Stres & Resiliensi | **ADA — Gelombang D (D117-G)** (Stress Decay Time tetap batas data) | ambient_strain_v2 (pemisahan beban), penghubung kejadian (lag sebagian) | Efek tunda H+1/H+2 terstruktur; resiliensi 4 minggu (proksi hari, berlabel); Stress Decay Time = BATAS DATA | **D** |
| M8 Radar Anomali | **ADA — Gelombang D (D117-G)** (sidik jari menunggu episode) | Penanda deviasi per metrik (derived_daily) | Radar ≥2 sinyal bersamaan + syarat tanpa olahraga berat; sidik jari pra-sakit (menunggu episode di life_events); evaluasi false alarm (struktur data + hitungan) | **D** |
| M9 Healthspan | **ADA — Gelombang E (D118-G)** (YoY tetap jujur belum bisa) | monthlyAggregates (median kanonis) | Peta tebing (bin + label keyakinan); YoY = jujur BELUM BISA (data mulai Okt 2026) | **E** |
| M10 AI Coach & Brief | **ADA — Gelombang B (D115-G)** | Chat 2 lapis + pemeriksa angka + kartuHarian (pagi) | Brief Malam pasif (blok + kartu) | **B** |
| M11 Rencana Adaptif | **ADA — Gelombang E (D118-G)** | — | Rencana mingguan v1 berbasis aturan (Kesiapan + TSB + pola hari olahraga) | **E** |
| M12 UI | BERJALAN | Glass/OLED/densitas, glosarium 30 istilah | Kartu-kartu modul baru mengikuti standar yang sama | semua |
| M13 MCU & PDF | **ADA — Gelombang C (D116-G)** (mesin PDF; data MCU tetap 0 baris) | health_records.py + blok healthRecords (0 data) | report_engine.py: PDF Mingguan, Bulanan, Doctor Brief + lembar pertanyaan, grafik SVG beranotasi, dari history.db | **C** |

## Rumus terkunci blueprint (spesifikasi, dikutip)

- **M1 Kesiapan**: komponen 0–100: HRV = 50 + 15·z(HRV); RHR = 50 − 15·z(RHR);
  Resp = 50 − 15·z(resp) (absen → bobot 0,05 pindah ke HRV);
  Tidur = 100 × min(1, aktual/kebutuhan) − penalti utang (maks 20);
  Beban = 100 bila ACWR 0,8–1,3; turun linear ke 0 pada ACWR 2,0; 80 bila < 0,8.
  Skor = 0,35·HRV + 0,20·RHR + 0,25·Tidur + 0,15·Beban + 0,05·Resp.
  **Batas: tidur < 50% kebutuhan ATAU HRV < baseline − 2 SD → skor maks 33.**
  Zona: Hijau 67–100, Kuning 34–66, Merah 0–33. Tag sakit → tahan saran
  intensitas tinggi.
- **M2 TRIMP Banister**: HRr = (HR − HR istirahat)/(195 − HR istirahat);
  TRIMP = Σ menit × HRr × 0,64 × e^(1,92·HRr). ATL = EWMA τ7, CTL = EWMA τ42,
  TSB = CTL − ATL. ACWR blueprint = rata-rata TRIMP 7 hari / 28 hari.
- **M3 Pelatih Tidur**: Kebutuhan = 8 j + penyesuaian beban (+5 mnt per 10%
  beban di atas rata-rata 28 hari, maks +45 mnt) + pelunasan (⅓ utang 7 hari,
  maks +60 mnt). Utang 7 hari = Σ(kebutuhan − aktual) 7 malam terakhir, malam
  terbaru berbobot lebih besar. Konsistensi = 100 − 0,8 × rata-rata(SD jam
  mulai, SD jam bangun) 14 hari (menit). Jam tidur target = jam bangun −
  kebutuhan − 15 mnt latensi. Recharge Rate = BB charged / jam tidur.
- **M4**: EF = kecepatan (m/mnt) / HR rata-rata; Decoupling =
  (EF paruh 1 − EF paruh 2)/EF paruh 1 (< 5% basis baik); Riegel
  T2 = T1 × (D2/D1)^1,06.
- **M8**: waspada bila ≥ 2 sinyal bersamaan tanpa olahraga berat sebelumnya:
  RHR > baseline + 1,5 SD; HRV < baseline − 1,5 SD; HR nadir bergeser larut;
  SpO2 di bawah rentang; respirasi > baseline + 1,5 SD.
- **Confidence Guardrail** (semua modul): N < 4 = data_belum_cukup;
  4–7 = indikasi_awal; ≥ 8 = pola. Label ini wajib menyertai klaim binned/
  korelatif baru. Korelasi baru juga wajib lolos gerbang statistik penegak
  (SK95 tak menyentuh 0 + FDR, D109-G).

## Tafsir kalibrasi v1 (blueprint membiarkan koefisien terbuka — dicatat, bukan disembunyikan)

1. Bobot utang 7 hari: malam ke-i (0 = terbaru) berbobot (7−i)/7.
   Kebutuhan per malam untuk utang = dasar 8 j + penyesuaian beban malam itu
   (tanpa komponen pelunasan, agar tidak melingkar).
2. Penalti utang pada komponen Tidur M1: 2 poin per jam utang 7 hari
   berbobot, terjepit maks 20 (angka "maks 20" dari blueprint).
3. "Sesi beban tinggi" (penanda M3 + syarat M8): TRIMP sesi ≥ 100.
4. Ambang SpO2 M8: sleep_avg_spo2 < 90 (di bawah rentang normal tidur).
5. Pergeseran nadir M8: jam nadir > rata-rata 14 hari + 1,5 × SD jam nadir.
6. Skor komponen M1 terjepit 0–100; komponen hilang (baseline kalibrasi)
   → skor keseluruhan tidak diterbitkan (status belum cukup data), bukan
   ditebak. Pengecualian: respirasi hilang → bobot pindah ke HRV (blueprint).
7. Δt titik activity_series: dari Δdist/speed bila speed > 0, selain itu
   durasi sesi / jumlah titik (seragam). Dinyatakan di blok sebagai metode.

## Rekonsiliasi konflik (tercatat, tidak ditimpa diam-diam)

- **(a) Utang tidur**: kartu utang yang tampil ke user TETAP rentang jujur
  hasil keputusan Gelombang 4 (peluruhan lambat 7/14/28 hari). Rumus utang
  7 hari blueprint hidup di dalam Pelatih Tidur + Kesiapan dan berlabel
  "utang 7 hari (rumus pelatih tidur)" bila tampil berdampingan.
- **(b) F11** (isian jurnal subjektif harian): DIGANTIKAN M6 blueprint —
  exception-based + life_events, tanpa ceklis harian. Keputusan terbuka F11
  tertutup oleh mandat blueprint ini.
- **(c) F10** (skor kesiapan gabungan): TERSELESAIKAN — dibangun sebagai M1
  persis rumus blueprint, nama "Kesiapan".
- **(d) Dua ACWR**: strain_recovery (coupled-rolling, untuk blok Strain &
  Pemulihan) dan M2 (rata-rata TRIMP blueprint) hidup berdampingan, masing-
  masing berlabel metodenya di UI; tidak ada yang dinamai ulang diam-diam.
- **(e) Stress Decay Time**: batas data (tidak ada seri stres) — M7
  menyampaikan sisanya + label batas; tidak ada proksi yang menyamar.

## Gelombang & status pengerjaan

STATUS per 2026-12-02 malam: **pipeline kelima gelombang SELESAI**
(modul + blok snapshot + tes T97–T107 terintegrasi; integrasi UI
Space = satu ronde edit terpadu, lihat docs/SPEC_UI_BLUEPRINT_V2.md).

- **A (P1): M1 + M2 + M3** — modul `pelatih_tidur.py`, `beban_trimp.py`,
  `kesiapan.py`; blok snapshot `pelatihTidur`, `bebanLatihan`, `kesiapan`.
  **SELESAI (D114-G, Entri 49-G; tes T97–T99).**
- **B (P1): M10 Brief Malam + M6** — `brief_malam.py`, `konteks_hidup.py`;
  blok `briefMalam`, `konteksHidup`.
  **SELESAI (D115-G, Entri 50-G; tes T100–T101).**
- **C (P1): M13 report_engine** — `report_engine.py` (mandiri dari
  history.db; 3 format PDF + grafik vektor beranotasi; tidak menyentuh snapshot).
  **SELESAI (D116-G, Entri 51-G; tes T102; contoh di docs/laporan_contoh/).**
- **D (P2): M4 + M7 + M8** — `kecerdasan_lari.py`, `stres_resiliensi.py`,
  `radar_anomali.py`; blok `kecerdasanLari`, `stresResiliensi`, `radarAnomali`.
  **SELESAI (D117-G, Entri 52-G; tes T103–T105).**
- **E (P3): M9 + M11** — `healthspan.py`, `rencana_adaptif.py`;
  blok `healthspan`, `rencanaAdaptif`.
  **SELESAI (D118-G, Entri 53-G; tes T106–T107).**

Tiap gelombang: tes pipeline baru mengunci rumus dengan contoh hitung yang
bisa diverifikasi tangan; integrasi UI Space (kartu ramping bahasa awam,
glosarium bertambah, QA Mode Pengguna desktop + 390px, kontras ≥ 4,5:1);
keputusan D + entri CHANGELOG per gelombang.

## Lapis S — Sistem Agen yang Memperbaiki Diri (lintas gelombang, D112-G)

Mandat tambahan user 2026-12-02 21:23 WIB: sistem secara keseluruhan
menjadi self-improving — setiap run lebih baik dari run sebelumnya, agen
terus belajar, saling berkomunikasi, dan belajar dari kesalahan.
Desain: `docs/SELF_IMPROVING_SYSTEM.md`. Substrat yang dibangun:

- `learning_cycle.py` — mesin siklus (append/check/scoreboard/digest).
- `docs/learning/RUN_LOG.jsonl` — log pengalaman per run (perdana: 18 run
  historis terdokumentasi).
- `docs/learning/ERROR_REGISTRY.json` (+ `.md` hasil) — registri kesalahan
  & pengawal permanen (perdana: 15 entri nyata E-01…E-15; 13 pengawal
  aktif, E-11 parsial, E-15 terbuka menunggu keputusan user).
- `docs/learning/SCOREBOARD.md` — papan skor tren run-ke-run (dihitung).
- `docs/learning/LEARNING_DIGEST.md` — digest yang wajib dibaca di awal
  setiap siklus agen (tercatat di 10 piagam agen).
- `docs/learning/IMPROVEMENT_PROPOSALS.md` — registri usulan perbaikan
  diri (perdana: SI-01…SI-07) dengan kelas gerbang + nilai bayangan.

Aturan mainnya berlaku di semua gelombang A–E: muat digest di awal,
catat run + klasifikasikan kegagalan di akhir, papan skor diperbarui.
Aturan pelaporan & delegasi (user, 2026-12-02 21:31, D113-G, terkunci
di SELF_IMPROVING_SYSTEM.md Bagian 7): setiap laporan memuat "Laporan
Swabelajar" sebagai informasi; keputusan tidak penting dijalankan
langsung lewat Orchestrator; keputusan penting (kontrak/skema, ambang
gerbang, kalibrasi/anchor beku, hapus fitur/pola terbit, janji
tampilan) tetap DECISION_NEEDED; ragu = naikkan.
Batas keselamatan: sistem tidak mengubah sendiri anchor A1–A10,
kalibrasi beku, ambang gerbang statistik, atau kontrak tes; tidak ada
pembelajaran yang melemahkan gerbang; perubahan diri yang kontraktual
wajib keputusan user tercatat; adopsi yang skornya tak membaik dicabut.

*Status per gelombang diperbarui di dokumen ini setiap gelombang selesai.*
