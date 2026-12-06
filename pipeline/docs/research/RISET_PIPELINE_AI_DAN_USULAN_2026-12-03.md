# RISET PIPELINE, AI, DAN USULAN PERBAIKAN SISTEM — 2026-12-03

**Perintah:** user, 2026-12-03 10:32 WIB — "riset data terbaru dan cara kerja pipeline dan ai dari system dan berikan masukan mengenai fitur baru yang memungkinkan dan kesalahan atau kekurangan dari perhitungan data data yang sudah ada atau optimasi system secara keseluruhan agar jadi lebih baik, ringan, dan fungsional setiap harinya".
**Kerangka:** mandat D133-G — riset DIMILIKI agen rancangan; koordinator pelaksana bekerja di bawah piagam mereka; Muse agen induk koordinator akhir. Tercatat sebagai **D139-G / Entri 74-G**.
**Pemilik:** System R&D (pemimpin riset + riset eksternal) · Computation (audit hitung) · AI Engineer & Insight (lapisan AI) · Orchestrator + Data Ingestion (bobot operasi).
**Sifat:** BACA-SAJA terhadap kode/data. Tidak ada kode, kontrak, ambang, anchor, atau kalibrasi yang diubah ronde ini. Produksi tidak disentuh; tidak ada sinkron dijalankan.
**Basis bukti:** kode + dokumen proyek nyata; hitung-ulang independen dari `history.db` (64 hari, 2026-10-01..2026-12-03); pengukuran berkas (`sync_log`, `raw/index.jsonl`, `snapshot.json`); 15 sumber eksternal 2025–2026 yang benar-benar dibuka dan dibaca (daftar [S1]–[S15] di Bagian 2).

---

## Ringkasan eksekutif (bahasa awam)

Sistem sehat di fondasinya: baseline median terbukti lebih benar daripada rata-rata untuk HRV user, TRIMP dan titik perubahan kokoh, gerbang statistik bekerja. Masalahnya terkonsentrasi di empat tempat:

1. **Skor Kesiapan kehilangan daya beda** — batas pengaman 33 memotong 17 dari 47 skor terbit (36%), karena "kebutuhan tidur" yang dipakai rumus mengambang sampai 9,0 jam sedangkan median tidur user 4,62 jam. Zona Hijau hanya muncul 2 dari 47 hari.
2. **Angka ringkasan harian bocor oleh hari berjalan** — rata-rata 14 hari di snapshot (4.297 langkah) memasukkan hari ini yang datanya masih kosong (36 langkah); tanpa hari itu angkanya 4.624. Baseline terlindungi saringan FINAL, blok ringkasan lain tidak.
3. **Sinkron makin berat bukan karena datanya, tetapi karena kebiasaan mengambil ulang** — 133 panggilan mentah per run; ±80% di antaranya bisa dihindari (seri HR untuk tanggal yang sudah final, detail aktivitas yang tidak berubah, bongkahan HRV untuk bulan sebelum data ada). Run #62: 406 detik; potensi turun ke ±250 detik.
4. **Keluarga pola W tidak terlihat oleh chat AI** — blok `polaWawasan` (11 pola terbit, termasuk W08) tidak masuk `chat_context.json` dan tidak terindeks pemeriksa angka; chat hanya boleh mengutip keluarga P. Kelas yang sama dengan E-28, satu lapis lebih ke dalam.

Usulan teratas: paket optimasi operasi (langsung), perbaikan bocor hari berjalan (langsung), keputusan soal batas Kesiapan (perlu keputusan), pita HRV pribadi 7 hari (fitur, perlu keputusan), dan peringatan lonjakan sesi lari (fitur, perlu keputusan). Vonis negatif terpenting: **ACWR sebagai prediktor/zona aman tidak layak** menurut bukti 2025 — dan sistem tidak perlu menambahkannya.

---

## Bagian 1 — Peta cara kerja sistem saat ini (System R&D, dari kode nyata)

### 1.1 Alur sinkron ujung-ke-ujung (`sync.py`)

1. **Kunci & kandidat**: lock JSON {pid, startedAt, syncId} (D24.4); seluruh run bekerja pada salinan kandidat (staging), bukan pada data live.
2. **Fase ambil** (`backfill_history.py`, subproses): bongkahan HRV 90 hari mundur dari hari ini sampai 2 bongkahan kosong beruntun; ringkasan harian, tidur, Body Battery, seri HR intraday (`dailyHeartRate`), daftar aktivitas + detail 10 aktivitas terbaru.
3. **Fase kelengkapan** (`completeness.py`): status siang/malam per hari, finalitas (FINAL/SEMENTARA), deteksi data hilang.
4. **Fase bangun snapshot** (`build_snapshot.py`, subproses): ingest indeks mentah (`raw_store.ingest`) lalu perakitan ±40 blok (lihat 1.2).
5. **Fase tes** (`tests_pipeline.py`, subproses): 145 tes keadaan + gerbang G01 (hitung tidak runtuh), G02 (tanggal), G03 (digest), G04 (jendela 14 hari terbit).
6. **Promosi/karantina**: lulus → snapshot + DB kandidat dipromosikan; gagal blokir → kandidat ke `blocked/` (retensi SI-12: maks 4 + terakhir per kelas + umur 45 hari); klasifikasi kegagalan D22 (deterministik/sesaat/gerbang).
7. **Penutup**: keputusan susulan (`followup.py` — perlu/tidak susulan pagi), penulisan `sync_status.json`, kait substrat belajar SI-11 (`learning_cycle.catat_run_sinkron()` di blok finally).

### 1.2 Lapisan hitung (di dalam `build_snapshot.py` + modul)

- **Inti harian**: `days` (14 tanggal terbit terakhir), `atAGlance`, `baselines` (median + MAD×1,4826, jendela 28 hari, minSampel 14, saringan siang PENUH/STANDAR + FINAL + bukan pengecualian life-events — `baselines.py`), `monthlyAggregates` (median kanonis), `dailyHistoryCompact`, `completenessSummary`.
- **Beban & kesiapan**: `beban_trimp.py` (TRIMP Banister dari seri HR aktivitas, fallback rata-rata; ATL/CTL/TSB + ACWR), `kesiapan.py` (komposit blueprint: HRV 0,35 / RHR 0,20 / tidur 0,25 / beban 0,15 / respirasi 0,05; komponen dari z-baseline; batas maks 33; respirasi absen → bobotnya pindah ke HRV), `strain_recovery.py` (ACWR coupled-rolling versi kedua, berlabel metode), `ambient_strain_v2.py` (beban di luar olahraga dari seri HR intraday + tanda jam dipakai), `stres_resiliensi.py`, `radar_anomali.py` (z dari `derived_daily`), `titik_perubahan.py` (ruptures Pelt, 5 konfigurasi, aturan ≥3/5).
- **Tidur**: `pelatih_tidur.py` (kebutuhan malam = dasar 8 jam + beban + pelunasan utang maks +60 mnt; target jam tidur dari konsistensi bangun), hutang tidur dua model — F03 `wave1_features.hutang_tidur_saldo` (rentang paruh 7/14/28 hari) dan utang 7 hari berbobot pelatih tidur.
- **Pola & wawasan**: `penghubung_kejadian.py` (keluarga P, 17 pasangan antarhari, gerbang ditegakkan keras di dalam `compute_block()` via `periksa_pola.py` — Spearman + CI + FDR pingouin, ambang |rho| ≥ 0,30, n ≥ 20, perancu disaring `ai_guardrails.py`); `pola_wawasan.py` (keluarga W, 30 pola, penegakan yang sama sejak D138-G); `insight_engine.py` (maks 5 item tampil dari kandidat berflag, mewarisi F05); `analisis_pasca_olahraga.py` (narasi templat per aktivitas, tanpa model live).
- **Harian & konteks**: `kartu_harian.py` ("Hari ini sebaiknya bagaimana" — pemicu dua lapis: mutlak tidur <4 jam; relatif terhadap kebiasaan; maks 3 baris pagi + item sore; setiap baris berlabel sumber), `brief_malam.py`, `konteks_hidup.py` (life events exception-based), `healthspan.py`, `rencana_adaptif.py`, `kecerdasan_lari.py`, `cuaca_konteks.py` (konteks literatur saja, terkunci tes).
- **Mesin laporan** (`report_engine.py`): alat MANDIRI dari history.db (bukan bagian sync.py) — 3 format PDF (7 Hari, Sebulan, Ringkasan Dokter), aturan batas hari lengkap terakhir, korelasi Spearman 10 pasangan berlabel "petunjuk awal", retensi maks 7 berkas/format; dibuat sesudah sinkron manual berhasil atau atas permintaan chat.

### 1.3 Lapisan AI

- **Konteks chat** (`chat_context.py` → `chat_context.json`): satu-satunya bahan konteks chat; anggaran keras < 8.000 token (heuristik 1 token ≈ 3,5 karakter; dijaga tes T78). Isi terukur ronde ini: perkiraan **7.816 token (97,7% anggaran; sisa ±184 token)**. Blok: ringkasan 14 hari, indeks harian, aktivitas terakhir, analisis olahraga, patokan kebiasaan, agregat bulanan, rekor, wawasan terbit (6 item insight_engine), fitur ringkas, penghubung kejadian (keluarga P), jembatan Lapisan 3, pagar inti, peta sitasi (4 topik).
- **Pemeriksa klaim** (`cek_angka.py`): fail-closed; mengindeks angka dari snapshot + konteks chat; toleransi dinyatakan; batas versi 1 yang diakui di kepalanya sendiri: klaim tanpa angka tidak diperiksa, angka yang ditulis dengan kata ("lima jam") tidak diperiksa.
- **Pagar** (`ai_guardrails.py`): ambang sampel minimum per jenis klaim (perbandingan 7 hari, korelasi 14 hari, relasi ≥20 pasangan), penyaring perancu (perjalanan, tenis malam), aturan lab/MCU, topik medis/non-medis.
- **Siklus agen ke-10**: penanda `penanda_analisis.json` (aktivitas teranalisis, peristiwa deviasi/pergeseran/rekor/tidur-ekstrem) + penilaian gerbang berkala SI-07 atas pola tertahan.

---

## Bagian 2 — Riset eksternal 2025–2026 (System R&D)

Sumber terverifikasi (dibuka & dibaca ronde ini): [S1] Doherty et al. 2025, *Translational Exercise Biomedicine* (tinjauan 14 skor komposit wearable) · [S2] Qin, Li & Chen 2025, *BMC Sports Sci Med Rehabil* (meta-analisis ACWR) · [S3] Frandsen et al. 2025, *Br J Sports Med* (kohort Garmin-RUNSAFE 5.205 pelari) · [S4] protokol Plews/Buchheit lnRMSSD (The Scientist's Notebook 2026) · [S5] meta-analisis HRV-guided training (8 RCT) · [S6] dokumentasi Garmin Training Readiness/Status · [S7] Nutrients 2025 (SRI & kardiometabolik) · [S8] Coven, Jelic & St-Onge 2026, *ATVB* (fluktuasi durasi/timing tidur) · [S9] dokumentasi actiRhythm (rumus SRI/SJL) · [S10] Dogan et al. 2025, *IEEE JBHI* (HRR wearable) · [S11] Palo Alto Health Labs 2026 (wear-time & data hilang) · [S12] P247 2026 (kritik ACWR) · [S13] Foster monotony/strain (OpiCalc 2026) · [S14] Guzzetti & Banks 2023 via Sleep Arithmetic 2026 (pemulihan hutang tidur) · [S15] VITALS-WATCH 2026 (BOCPD, validasi sintetis).

### 2.1 Kandidat yang LAYAK (detail + syarat di dokumen agen: arsip riset R&D ronde ini)

| # | Metode | Data ada? | Manfaat harian | Upaya |
|---|---|---|---|---|
| 1A | Pita HRV pribadi: lnRMSSD rata-rata gulir 7 hari + pita SWC + CV 7 hari [S4][S1] | Ya (HRV malam) | Membedakan tren HRV nyata dari derau semalam; CV naik = kelelahan menumpuk, mudah dijelaskan | Kecil |
| 2A | Lonjakan sesi tunggal lari: sesi >10% dari lari terpanjang 30 hari (HRR 1,64–2,28) [S3] | Ya, khusus lari | Peringatan konkret sesudah lari jauh tak biasa; deskriptif, bukan ramalan | Kecil |
| 3B | Keteraturan proksi: SD onset/offset/titik-tengah + social jetlag [S8][S9] | Ya (onset/offset) | Memisahkan "kurang lama" dari "jam bergeser" — sarannya berbeda | Kecil |
| 3C | Revisi kejujuran hutang tidur: pemulihan lintas malam, bukan saklar lunas [S14] | Ya | Menghentikan pesan "satu malam panjang = lunas" | Kecil–sedang |
| 5A | Validitas proksi per-metrik untuk hari sebagian [S11] | Ya (proksi seri HR/HRV/tidur) | Fondasi: hari parsial tidak mencemari baseline & rata-rata; malam valid tidak terbuang | Sedang |
| 6A | HR malam: median + minimum HR jendela tidur dari seri intraday | Ya (seri HR + onset/offset) | Pasangan HRV yang transparan, terhitung sendiri, bisa di-baseline-kan | Kecil |
| 2D | Monotony & Strain Foster versi pribadi (persentil historis sendiri, TANPA ambang 2,0/6000) [S13] | Ya (TRIMP harian) | Memberi nama pola "minggu datar tanpa hari ringan" | Kecil–sedang |
| 4B | CUSUM/EWMA pada residu baseline (pergeseran kecil menetap) | Ya (residu baseline 28 hari) | Menangkap "pelan-pelan bergeser" yang lolos ruptures & radar harian | Kecil (bersyarat kalibrasi) |
| 6B | HRR pasca-aktivitas, hanya aktivitas yang lolos gerbang kelayakan seri | Sebagian | Tren kebugaran otonom vs riwayat sendiri (lari saja) | Sedang, prioritas rendah |

### 2.2 Vonis TIDAK layak (dilaporkan dengan alasan yang sama jelasnya)

- **ACWR sebagai prediktor cedera / zona aman 0,8–1,3, termasuk versi EWMA** — meta-analisis 2025 menyimpulkan "dengan hati-hati" (heterogenitas + bias publikasi) [S2]; pada kohort pelari Garmin 2025 dose-response-nya justru negatif [S3]; kritik coupling & kausalitas tak terjawab [S12]. Memoles rasio (EWMA) tidak menyembuhkan fondasinya.
- **SRI bernama "SRI"** — rumus aslinya butuh matriks epoch tidur/bangun 24 jam [S8][S9] yang tidak dimiliki API; menghitungnya dari onset/offset lalu menyebutnya SRI = salah label. Bentuk jujurnya adalah 3B dengan nama proksi.
- **BOCPD** — implementasi wearable 2026 validasinya hanya data sintetis 14 hari [S15]; sistem ini batch (sinkron manual), bukan streaming; ruptures yang ada sudah cukup.
- **Non-wear Choi/Troiano/GGIR** — butuh counts akselerometer mentah [S11]; API hanya memberi agregat + seri HR. Gunakan 5A dan sebut apa adanya.
- **Imputasi hari hilang** — melanggar prinsip proyek (angka dari data, bukan tebakan model); hari hilang tetap ditandai, bukan ditambal [S11].
- **Preskripsi latihan otomatis terpandu-HRV** — keunggulan atas rencana tetap tidak konsisten pada meta-analisis RCT [S5]; juga mendekati ramalan.
- **Decoupling Pa:HR / "fitness" dari seri HR saja** — butuh seri kecepatan/jarak per segmen yang belum terverifikasi ada; jangan tebak format data.
- **Model peramal/ML apa pun** (skor besok, risiko cedera) — menabrak aturan no-forecast secara langsung.
- **Meniru bobot komposit Garmin/WHOOP** — tinjauan 2025: skor komposit produsen "sedikit sampai tidak ada" validasi peer-review; yang tervalidasi adalah sinyal masukannya [S1]. Skor Kesiapan proyek dipertahankan sebagai ringkasan awam bersama faktor pendorongnya, bukan ditambah klaim.

---

## Bagian 3 — Audit perhitungan (Computation; semua angka hitung-ulang independen dari history.db)

### 3.1 Baseline — SEHAT, dengan harga tersembunyi pada z HRV

`baselines.py` memakai **median + MAD×1,4826** (bukan mean), jendela 28 hari, saringan siang PENUH/STANDAR + FINAL + bukan pengecualian. Reproduksi hitung-ulang persis sama dengan `derived_daily` tersimpan. Pilihan ini terbukti tepat untuk HRV: pada jendela target 2026-12-02 (n=21), HRV median 87,0 ms vs mean 79,9 ms (−8,2%); RHR dan tidur selisih ≤1%. Harganya: sd_robust HRV hanya **4,45 ms**, sehingga malam HRV 48 ms (2026-12-02) menghasilkan **z = −8,77** (mean±SD populasi akan memberi −2,18). Tidak ada penjepit z di hilir — z sebesar itu menjepit komponen HRV Kesiapan ke 0 dan menyalakan jalur batas 33. Biaya saringan juga terukur: hanya 20–21 dari 28 hari jendela lolos (25–29% terbuang sebagai PARSIAL/non-FINAL) — masih di atas minSampel 14 tetapi marginnya tipis.

### 3.2 Median kanonis belum ditegakkan di 3 tempat (keputusan Gelombang 4 belum selesai dilaksanakan)

Agregat bulanan sudah median (terverifikasi cocok hitung-ulang). Yang masih mean untuk besaran yang sama:

| Blok | Dampak terukur (hitung-ulang) |
|---|---|
| `build_insights`/atAGlance 14 hari (`avg1()` = sum/len) | Langkah mean 4.504 vs median 2.602 (**+73%**); HRV 81,8 vs 89,0; BB maks 72,6 vs 83,5 (−10,9) |
| Panel mingguan F05 (`wave1_features._rata()`) — temuan lama A-13 **belum tertutup di kode** | HRV 7 hari mean 83,0 vs median 90,0 (**−7,0 ms**); F05 dikonsumsi insight_engine → wawasan mingguan mewarisi bias ini |
| Narasi `report_engine` (mingguan & bulanan) | Langkah Nov mean 5.250 vs median 2.922 (**+80%**); BB 68,9 vs 75,0 — di dokumen yang sama pergeseran paruh memakai median: satu laporan, dua statistik |

Pemakaian mean yang SAH dan tidak boleh disapu: `pelatih_tidur` (waktu jam adalah data sirkular-terbatas) dan ACWR (definisi bebannya memang rata-rata). `healthspan.py` dan `kartu_harian.py` sudah median di semua titik yang diperiksa.

### 3.3 TRIMP — SEHAT; HRmaks 195 tidak perlu diubah

Hitung-ulang penuh target 2026-12-02: HRmaks 190 → ATL/CTL/TSB +7,9–8,0%; 200 → −6,9–7,0%; **ACWR praktis tidak bergerak (0,912–0,913)** karena rasio saling meniadakan. HR maksimum yang benar-benar teramati: **193 bpm** (aktivitas tenis; 0 titik seri >195; seri harian maks 179). HRmaks beku 195 berada 2 bpm di atas maksimum teramati — wajar sebagai plafon; menurunkannya ke 190 justru membuat titik 193 menghasilkan HRr >1 yang tidak dijepit rumus di sisi atas. **Tidak ada dasar data untuk mengubah kalibrasi beku.**

### 3.4 Kesiapan — KEKURANGAN METODIS (temuan perhitungan terpenting ronde ini)

Menjalankan `kesiapan.compute_block` atas seluruh 64 tanggal: skor terbit 47 hari (17 hari awal jujur "belum cukup data"). **Batas maks 33 aktif pada 23/47 hari (49%) dan benar-benar memotong 17/47 (36%)** — potongan terbesar 2026-12-01: skor mentah **63,7 → 33**; 2026-11-30: 60,4 → 33. Semua 17 pemotongan beralasan sama: "tidur semalam kurang dari separuh kebutuhan". Sebabnya terukur: kebutuhan malam mengambang (dasar 8 + pelunasan utang maks 60 mnt) mencapai **9,0 jam** pada 2026-12-02, sehingga ambang batas = tidur <4,5 jam — sedangkan median tidur user **4,62 jam** dan 18 dari 62 malam <4,0 jam. Batas yang dirancang sebagai pengaman ekstrem berfungsi sebagai penentu zona utama: distribusi akhir **Merah 24, Kuning 21, Hijau hanya 2** dari 47. Pada 2026-12-02 tiga mekanisme menumpuk di malam yang sama (z HRV −8,77 → komponen 0; komponen tidur 0; batas) menghasilkan skor 23.

Respirasi: hilang 2/64 hari (1 & 13 Okt — tanggal yang sama dengan tidur & HRV hilang). Perilaku kode jujur (komponen absen → bobot 0,05 dialihkan ke HRV, tercatat di `bobotDipakai`), tetapi pada dua tanggal itu skor tidak terbit (masa kalibrasi), jadi **jalur pengalihan bobot belum pernah teruji oleh keluaran terbit** — dan pengalihan itu memperbesar bobot komponen yang z-nya paling tidak stabil (§3.1).

### 3.5 Hutang tidur — hitungnya benar, penyajiannya berhenti informatif

Hitung-ulang F03 cocok dengan snapshot terbit (saldo model 69,8 jam; rentang **38,2–113,1 jam**, lebar 74,9 jam, rasio 2,96×). Variasi wajar kedua asumsi sekaligus melebar ke **32,9–129,1 jam (rasio 3,92×)**. Fakta penentu: **ke-62 malam tercatat semuanya di bawah 8 jam** (terpanjang 7,95; median 4,62) — model tidak pernah menerima malam surplus; saldo hanya bergerak oleh defisit baru + peluruhan yang diasumsikan. Defisit kotor 7 malam terakhir yang terukur langsung (tanpa asumsi luruh): **27,33 jam**. Angka "113 jam" setara ±24 malam tidur median user — di luar skala yang bisa diverifikasi pembaca. Vonis: kekurangan penyajian, bukan kesalahan hitung.

### 3.6 Titik perubahan — SEHAT

Satu-satunya temuan resmi (RHR 2026-11-19, median 52,5 → 48,0, dukungan 5/5) **tidak bergeser satu hari pun** pada uji sensitivitas penalti l2 3–12 dan rbf 1–3 di luar konfigurasi resmi; hilang hanya pada penalti ekstrem (sebagaimana wajar). Kandidat lain (HRV/tidur awal Okt) muncul-hilang tak beraturan antar penalti — aturan ≥3/5 menahan tepat kandidat yang tidak stabil. Catatan pantau: pada rbf@1 muncul kandidat HRV 2026-11-20, sepekan dengan titik RHR — untuk siklus berikut, bukan laporan sekarang.

### 3.7 P5 vs W08 — terpecahkan: bukan dikotomisasi, prediktornya berbeda

Hitung-ulang atas pasangan yang sama persis (hari D → tidur malam D+1, n=62 untuk keduanya):

- P5 memakai **stres rata-rata harian** (`stress_avg`): Spearman kontinu −0,134 (pFdr 0,363 → ditahan); versi kelompok ≥30 vs <30: selisih median tidur **+0,03 jam** — runtuh di semua ambang 25–40.
- W08 memakai **stres puncak** (`stress_max`): rho **−0,34**, lolos gerbang.
- Kedua prediktor hanya berkorelasi **0,45** satu sama lain — keduanya bukan pengukuran yang sama.

Jadi ketegangannya bukan "uji kelompok vs kontinu" melainkan "rata-rata hari vs puncak hari": yang berkaitan dengan tidur malam sesudahnya adalah **puncaknya**, bukan rata-ratanya. W08 lebih dapat dipertahankan secara metodis; P5 bukan "belum terbukti" melainkan **terbantahkan pada datanya sendiri** — mempertahankannya sebagai kandidat abadi mengaburkan registri pola.

### 3.8 Hari berjalan bocor ke rata-rata blok ringkasan

`averages` snapshot terbit = **4.297 langkah** — persis mean 14 hari **termasuk 3 Des** (36 langkah, status KOSONG/SEMENTARA). Tanpa hari berjalan: **4.624**. Baseline terlindungi saringan FINAL (§3.1); blok ringkasan (atAGlance/averages, F05) tidak punya saringan yang setara. Ini kesalahan kebenaran angka yang dibaca user dan AI setiap hari, bukan sekadar gaya statistik.

### 3.9 Duplikasi hitung — satu besaran, beberapa kebenaran

- **TRIMP dihitung 3 cara**: `beban_trimp` (seri HR) ATL **58,8** vs `report_engine` (rata-rata aktivitas saja) ATL **38,6** untuk hari yang sama — PDF dan aplikasi bisa mengutip beban yang berbeda tanpa label yang membedakan.
- **Hutang tidur 2 model**: F03 saldo 69,8 jam vs utang 7 hari berbobot pelatih tidur 18,04 jam — keduanya tampil tanpa jembatan penjelasan.
- **ACWR 2 versi** (strain_recovery coupled vs beban_trimp blueprint) — sudah berlabel metode masing-masing (rekonsiliasi tercatat), sehat selama label tidak hilang di UI.
- **Kode z-baseline ditulis dua kali** di dalam `kesiapan.py` (`_z_dari_derived` + `_z_hitung_langsung`) — risiko divergensi senyap bila satu diubah.

---

## Bagian 4 — Lapisan AI (AI Engineer & Insight)

1. **Anggaran konteks jenuh.** `chat_context.json` terukur 7.816 dari 8.000 token (97,7%). Setiap penambahan blok baru (mis. pola W, Bagian 4.2) wajib dibayar dengan peringkasan blok lain — kandidat terbesar: `petaSitasi` (5.271 byte ≈ 1.500 token) dan `fiturRingkas`. Anggaran kerasnya sendiri sehat (dijaga T78, fail-closed), tetapi ruang tumbuhnya nol.
2. **Keluarga W buta bagi chat (kekurangan terpenting lapisan AI).** `chat_context.py` tidak memuat `polaWawasan` sama sekali (0 rujukan), dan `cek_angka.py` tidak mengindeks blok itu — jadi 11 pola terbit keluarga W (termasuk W08 yang baru dibangunkan kartunya oleh keputusan user) tidak bisa dikutip chat secara sah, dan klaim angka tentangnya tidak bisa diverifikasi pemeriksa. Aturan pakai konteks memang hanya mengizinkan kutipan pola dari `penghubungKejadian`. Ini kelas kegagalan yang sama dengan E-28 (blok terbit tanpa jalur ke konsumen), satu lapis lebih ke dalam.
3. **Cakupan pemeriksa angka.** `cek_angka` kokoh untuk klaim berangka-tertulis, tetapi batas versi 1-nya nyata: klaim kualitatif tanpa angka ("tidurmu membaik") tidak diperiksa sama sekali, dan angka yang ditulis dengan kata lolos. Untuk chat kesehatan, klaim kualitatif adalah jalur utama kesan palsu — celah ini layak ditutup sebagian (penanda klaim tren tanpa angka → wajib merujuk blok sumber).
4. **Mesin wawasan mewarisi bias hulu.** `insight_engine` tidak menghitung statistik mentah; item-itemnya mewarisi F05 (mean, §3.2) dan batas tampil 5 — bila F05 diperbaiki ke median, wawasan ikut membaik tanpa perubahan di modul ini.
5. **Pemicu kartu harian sehat tetapi sempit.** Dua lapis pemicu (mutlak <4 jam; relatif) + penekanan pengulangan 2 hari bekerja; namun pemicu hanya dari tidur & hutang — sinyal kuat lain yang sudah terhitung (pita HRV turun beberapa hari, titik perubahan baru, lonjakan sesi) belum menjadi pemicu kartu. Peluang, bukan kekurangan.
6. **Siklus penilaian pola berjalan** (SI-07 menilai ulang pola tertahan saat n tumbuh; penanda analisis tercatat per sinkron) — yang belum ada: penilaian ulang juga untuk pola TERBIT (apakah pola lama masih lolos gerbang dengan data terbaru; W17:resting_hr adalah contoh penarikan yang terjadi manual).

---

## Bagian 5 — Bobot operasi harian (Orchestrator + Data Ingestion; terukur dari berkas)

### 5.1 Pengukuran kunci

| Besaran | Nilai terukur | Sumber |
|---|---|---|
| Durasi sinkron #62 | **406 dtk** (median era 2–3 Des 459 dtk; terlama #56 882 dtk; era 28 Nov ±109 dtk) | `sync_log` (62 run: 60 sukses, 2 gagal — satu simulasi sengaja) |
| Panggilan mentah per run | **133** (angka "33 endpoint" adalah endpoint unik) | `raw/index.jsonl` |
| Fase ambil data | ±337 dtk = **83% durasi run**; di dalamnya seri `dailyHeartRate` ±85 panggilan ≈ 186 dtk | cap waktu `raw/index.jsonl` |
| Detail aktivitas | 20 panggilan (10 ringkasan + 10 `/details`) untuk 10 aktivitas yang sama tiap run ≈ 64 dtk | `raw/index.jsonl` |
| Bongkahan HRV pra-data | 2 bongkahan selalu 0 byte (±18 panggilan) ≈ 28 dtk | `raw/index.jsonl` + `sync_log.endpoints` |
| Suite tes di dalam run | **52,8 dtk (13%)** pada #62; 106,3 dtk pada #57 | `snapshot.pipelineTests` / payload kandidat |
| Snapshot | **751.698 byte**; `pipelineTests` 296.773 (39,5%), `activityDetails` 253.925 (33,8%; 86,5%-nya seri), `analisisPascaOlahraga` 101.341 (13,5%); versi gzip 116.378 byte (−84,5%) | pengukuran per kunci |
| Duplikasi di dalam snapshot | blok tes menyalin `syncLog` + `completenessSummary` + `monthlyAggregates` yang sudah ada di tingkat atas (±13,5 KB) | perbandingan objek |
| Penyimpanan | history.db 4,6 MB (±0,2 MB/hari kini); `raw/` 27 MB (penyimpanan ter-dedup hash bekerja: 5.830 pengambilan → 1.105 SHA unik); **`blocked/` 95 MB / 4 kandidat — ±79 MB (83%) adalah salinan `raw/`** | `du`, `raw/index.jsonl` |
| Laporan PDF | bukan bagian sync.py (alat mandiri); satu set 3 format <±2 dtk dari materai berkas | `docs/laporan_contoh/` |

### 5.2 Titik gagal harian yang tersisa

- Gerbang **peringatan** adalah gangguan dominan: 15/62 run (terkonsentrasi #52–#59); #60–#62 kembali lulus bersih. Alasan peringatan per tes tidak tersimpan di `sync_log` (hanya di payload kandidat) — atribusi harus direkonstruksi.
- **E-24 masih relevan**: batas sweep Space 10 menit dihitung dari pembuatan run, sementara durasi sinkron sendiri kini 406–882 dtk — jendela sinkron menyaingi batas pengawasnya (perbaikan D132-G meredakan, bukan menghapus, ketegangan ini).
- Tidak ada catatan durasi per fase di `sync_log`/`sync_status` — setiap riset operasi harus merekonstruksi dari cap waktu indeks mentah seperti ronde ini.

### 5.3 Usulan optimasi (dirinci sebagai SI-28/SI-29/SI-30 di Bagian 7)

Potensi gabungan terukur + perkiraan jujur: **durasi run 406 → ±250 dtk** (batasi jendela seri HR/BB ke tanggal belum final + 14 hari; hentikan bongkahan di lantai data 1 Okt; cache `/details` aktivitas tak berubah), **snapshot 751.698 → ±454.900 byte** (keluarkan `pipelineTests` ke berkas diagnostik pendamping), **`blocked/` 95 → ±16 MB** (karantina tanpa salinan `raw/` utuh).

---

## Bagian 6 — Usulan FITUR BARU yang memungkinkan (dihimpun System R&D dari semua pemilik)

Setiap usulan: dasar data dibuktikan ada, manfaat harian, kelas upaya, klasifikasi keputusan. Semua bersifat deskriptif terhadap data yang sudah terjadi + baseline pribadi (aturan no-forecast dipatuhi).

| Kode | Fitur | Dasar data (terbukti) | Manfaat harian | Upaya | Klasifikasi |
|---|---|---|---|---|---|
| F-1 (SI-13) | **Pita HRV pribadi**: lnRMSSD gulir 7 hari + pita normal pribadi (SWC) + CV 7 hari, sebagai blok + baris kartu | HRV malam 64 hari; baseline 28 hari sudah ada | Kartu pagi berhenti berayun oleh satu malam; "HRV tidak stabil beberapa hari" terbaca sekilas | Kecil | PERLU KEPUTUSAN (blok + tampilan baru) |
| F-2 (SI-14) | **Penanda lonjakan sesi lari**: sesi >10% dari lari terpanjang 30 hari ditandai di analisis pasca-olahraga + kartu | Record aktivitas lari (jarak/durasi) — kohort Garmin BJSM 2025 [S3] | Peringatan konkret sesudah lari jauh tak biasa, bahasa deskriptif (bukan ramalan cedera) | Kecil | PERLU KEPUTUSAN (fitur + bahasa risiko baru) |
| F-3 (SI-15) | **Keteraturan tidur proksi**: SD onset/offset/titik-tengah + social jetlag (hari kerja vs bebas) | Onset/offset tidur utama tiap malam [S8][S9] | Memisahkan masalah "kurang lama" vs "jam bergeser" — saran paginya berbeda | Kecil | PERLU KEPUTUSAN (metrik tampil baru) |
| F-4 (SI-26) | **HR malam**: median + minimum HR jendela tidur dari seri intraday, di-baseline-kan 28 hari | Seri HR per menit + onset/offset (gerbang kelayakan per malam) | Pasangan HRV yang transparan; pola "HR malam naik + HRV turun" mudah dibaca awam | Kecil | PERLU KEPUTUSAN (metrik + blok baru) |
| F-5 (SI-27) | **Kerataan minggu (monotony versi pribadi)**: monotony TRIMP 7 hari ditafsirkan ke persentil historis sendiri | TRIMP harian [S13] | Memberi nama pola "seminggu datar tanpa hari ringan" yang tak terlihat TSB | Kecil–sedang | PERLU KEPUTUSAN (metrik baru; syarat: tanpa ambang Foster) |
| F-6 (SI-24) | **Chat bisa menjawab pola keluarga W**: jembatan `polaWawasan` ringkas ke konteks chat + indeks pemeriksa angka | Blok polaWawasan sudah terbit (11 pola) | Pertanyaan "pola apa yang terbukti di dataku" terjawab lengkap, bukan hanya keluarga P | Kecil–sedang | LANGSUNG (aditif konteks; anggaran dijaga tes yang ada) |
| F-7 (SI-25) | **Penjaga pergeseran kecil menetap (CUSUM/EWMA residu)** — bayangan dulu, tampil hanya sesudah lolos kalibrasi alarm-palsu pada 64 hari | Residu baseline 28 hari (HRV/RHR/respirasi) | Menangkap "pelan-pelan bergeser" menjelang sakit/kurang tidur menumpuk | Kecil | LANGSUNG untuk bayangan + kalibrasi; tampil = keputusan lanjutan |
| F-8 (SI-31) | **HRR pasca-aktivitas bersyarat**: hanya aktivitas yang seri HR-nya berlanjut ≥2 mnt sesudah selesai; tren pribadi lari saja | Seri HR aktivitas (kelayakan per aktivitas wajib dibuktikan per record) [S6][S10] | Penanda kebugaran otonom vs riwayat sendiri | Sedang | PERLU KEPUTUSAN (prioritas rendah; ambang klinis dilarang ikut) |

---

## Bagian 7 — Daftar usulan terklasifikasi (teregistrasi sebagai SI-13 s.d. SI-31 di IMPROVEMENT_PROPOSALS)

### PERLU KEPUTUSAN user (D113-G: kontrak/janji tampilan/ambang/kalibrasi/pola terbit)

- **SI-13** Pita HRV pribadi lnRMSSD 7 hari + SWC + CV (F-1). Kecil.
- **SI-14** Penanda lonjakan sesi tunggal lari (F-2). Kecil.
- **SI-15** Keteraturan tidur proksi + social jetlag (F-3). Kecil.
- **SI-16** Penyajian ulang hutang tidur: jangkar defisit 7 malam terukur (27,33 jam) di depan, rentang model menjadi pita kualitatif di belakang + label kejujuran pemulihan [S14] (§3.5). Kecil–sedang.
- **SI-18** Kerangka validitas proksi per-metrik untuk hari sebagian di semua blok konsumen (fondasi 5A) (§3.8 lanjutan). Sedang.
- **SI-19** Kesiapan: perlakuan batas 33 + z terjepit — pilihan (a) batas terhadap kebutuhan dasar 8 jam, (b) tampilkan skor mentah di samping skor terbatas, (c) label zona membedakan "Merah karena batas tidur" (§3.1 + §3.4). Menyentuh rumus blueprint.
- **SI-21** Pensiunkan P5 dari daftar pola yang diuji keluarga P (terbantahkan pada datanya sendiri; W08 dipertahankan) (§3.7). Kecil.
- **SI-22** Konsolidasi TRIMP laporan ke sumber seri `beban_trimp` (angka PDF berubah 38,6 → sebanding 58,8) + jembatan penjelasan dua model hutang (§3.9). Sedang.
- **SI-26** HR malam dari seri intraday (F-4). Kecil.
- **SI-27** Monotony versi pribadi (F-5). Kecil–sedang.
- **SI-29** Keluarkan `pipelineTests` dari snapshot terbit ke berkas diagnostik pendamping (snapshot −39,5%) (§5.3). Sedang.
- **SI-30** Ringkas `activityDetails.series` (resolusi/berkas per-aktivitas) (§5.1). Sedang–besar.
- **SI-31** HRR pasca-aktivitas bersyarat (F-8). Sedang, prioritas rendah.

### LANGSUNG (sesuai skema; bukan keputusan penting)

- **SI-17** Saringan hari berjalan untuk blok ringkasan: averages/atAGlance/F05 mengecualikan hari KOSONG/SEMENTARA (menyamai saringan FINAL baseline) — perbaikan kebenaran angka (4.297 → 4.624 untuk langkah) (§3.8). Kecil.
- **SI-20** Tegakkan median kanonis yang SUDAH diputuskan: F05 + narasi report_engine ke median, atau nama eksplisit "rata-rata" + median di sampingnya; atAGlance menampilkan median 14 hari di samping mean berlabel (§3.2). Sedang.
- **SI-23** Kebersihan hitung tanpa ubah angka: hapus duplikasi kode z di `kesiapan.py`; tambahkan tes jalur respirasi-hilang (pengalihan bobot) yang belum pernah teruji data terbit; catat sensitivitas HRmaks (±5 bpm ≈ ∓7–8%) di catatan blok beban; tampilkan n_valid + hari tersaring di blok baselines (§3.1/§3.3/§3.4). Kecil.
- **SI-24** Jembatan pola W ke konteks chat + indeks cek_angka, dibayar peringkasan `petaSitasi`/`fiturRingkas` agar anggaran 8.000 token utuh (F-6). Kecil–sedang.
- **SI-25** CUSUM/EWMA residu dalam mode bayangan + kalibrasi alarm-palsu retrospektif (F-7). Kecil.
- **SI-28** Paket optimasi operasi (semua terukur di Bagian 5): (a) hentikan bongkahan mundur di lantai data 1 Okt 2026 (−±18 panggilan, −±28 dtk/run); (b) cache `/details` aktivitas tak berubah (−±58 dtk pada run tanpa aktivitas baru); (c) batasi jendela ingest seri HR/BB ke tanggal belum final + 14 hari (run 406 → ±250 dtk, perkiraan jujur; mitigasi sapuan penuh mingguan); (d) karantina `blocked/` tanpa salinan `raw/` utuh (95 → ±16 MB); (e) hentikan duplikasi `syncLog`/`completenessSummary`/`monthlyAggregates` di dalam blok tes (−±13,5 KB); (f) catat durasi per fase di `sync_log`/`sync_status`.

### Permintaan skill (SKILL_REQUESTS)

**Tidak ada permintaan skill baru ronde ini.** Penilaian R&D: celah yang ditemukan adalah kode/metode internal (penegakan median, saringan finalitas, konsolidasi modul, kalibrasi CUSUM dengan perangkat statistik yang sudah terpasang via `stat_venv` — pingouin/statsmodels/ruptures), bukan kekurangan kemampuan skill agen. Registri SR tetap berisi SR-01 sebagai satu-satunya entri; statusnya tidak berubah ronde ini.

---

## Bagian 8 — Arsip pesan antar-agen ronde ini (protokol MSG-GBG)

### MSG-GBG-20261203-024 · LEARNING_SHARE · research-development → semua agen
Riset eksternal 2025–2026 selesai: 15 sumber terverifikasi. Kandidat layak teratas: pita lnRMSSD 7 hari + CV [S4], lonjakan sesi tunggal lari [S3], keteraturan proksi + social jetlag [S8]. Vonis negatif yang mengikat semua agen: ACWR (termasuk EWMA) tidak boleh diusulkan lagi sebagai prediktor/zona aman [S2][S3][S12]; tidak ada angka bernama "SRI" tanpa epoch 24 jam [S8][S9]; tidak ada imputasi hari hilang; tidak ada model peramal. Skor komposit produsen tidak tervalidasi — yang tervalidasi adalah sinyal masukannya [S1].

### MSG-GBG-20261203-025 · PROBLEM_REPORT · computation → verification-gate, orchestrator
Tiga temuan hitung berangka: (1) batas Kesiapan 33 memotong 17/47 skor terbit (36%) karena kebutuhan mengambang 9,0 jam vs median tidur 4,62 jam — daya beda skor runtuh (Hijau 2/47); (2) averages snapshot memasukkan hari berjalan KOSONG (4.297 vs 4.624 langkah); (3) TRIMP dikutip dua angka berbeda (ATL 58,8 seri vs 38,6 rata-rata di laporan). Baseline, TRIMP, dan titik perubahan terverifikasi SEHAT — jangan dibuka kembali tanpa bukti baru. P5 terbantahkan pada datanya sendiri (prediktor rata-rata, bukan puncak); usulan pensiun terpisah.

### MSG-GBG-20261203-026 · RECOMMENDATION · ai-engineer-insight → ai-chat-guardrails, orchestrator
Keluarga W buta bagi chat: `polaWawasan` tidak ada di konteks chat maupun indeks pemeriksa angka — kelas E-28 satu lapis lebih dalam. Konteks chat jenuh (7.816/8.000 token); jembatan W wajib dibayar peringkasan peta sitasi. Usulan SI-24 (langsung) + SI-25 (CUSUM bayangan). Siklus penilaian pola perlu diperluas ke pola TERBIT, bukan hanya tertahan (pelajaran W17).

### MSG-GBG-20261203-027 · RECOMMENDATION · orchestrator + data-ingestion → semua agen
Beban sinkron terukur: 133 panggilan mentah/run, 83% waktu di fase ambil; ±80% panggilan dapat dihindari tanpa mengubah satu pun angka hasil (lantai bongkahan, cache detail, jendela finalitas). Snapshot dapat turun 39,5% dengan memindah blok tes ke berkas diagnostik pendamping (keputusan user). `blocked/` 95 MB yang 83%-nya salinan raw ter-dedup — perbaiki daftar salin, bukan aturan retensi. Paket di SI-28/SI-29/SI-30.

### MSG-GBG-20261203-028 · DECISION_NEEDED · orchestrator (atas nama semua pemilik) → human-gate/user
Bundel keputusan riset menyeluruh 2026-12-03: SI-13, SI-14, SI-15, SI-16, SI-18, SI-19, SI-21, SI-22, SI-26, SI-27, SI-29, SI-30, SI-31 (rinci di Bagian 6–7 dokumen ini). Yang LANGSUNG (SI-17, SI-20, SI-23, SI-24, SI-25, SI-28) berjalan sesuai skema tanpa menunggu. Tidak ada ambang/kalibrasi/anchor yang diubah ronde riset ini.

---

*Dokumen ini adalah hasil riset; tidak ada usulan di dalamnya yang sudah dilaksanakan. Status tiap usulan hidup di `docs/learning/IMPROVEMENT_PROPOSALS.md` (SI-13 s.d. SI-31).*
