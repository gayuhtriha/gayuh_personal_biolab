# Roadmap Fitur — Gayuh BioLab Graph

Tanggal: 2026-12-02. Disusun oleh koordinator dari `docs/research/PAPER_RESEARCH_2026.md` (paper terverifikasi P01–P23) dan audit celah sistem saat ini (`graph/graph.yaml` v1.1, snapshot schemaVersion 7, history.db 62 hari / 31 aktivitas: 11 running, 14 tennis_v2, 2 trail_running, 2 cycling, 1 lap_swimming, 1 walking).

Aturan roadmap: semua cara hitung deterministik oleh kode (bukan model AI); angka dari field nyata; setiap fitur menyebut anchor penjaganya, agen pemilik, dan verifiernya. Urutan berdasarkan nilai vs effort, jalur gratis/termurah dulu — semua fitur SIAP di bawah ini gratis (hitung lokal dari data yang sudah ada, tanpa API/sensor baru). Status: SIAP DIBANGUN / PERLU KEPUTUSAN USER / PERLU DATA TAMBAHAN / DITOLAK-JUJUR.

Ringkasan status: 9 SIAP DIBANGUN, 2 PERLU KEPUTUSAN USER, 1 PERLU DATA TAMBAHAN (bergantung keputusan), 6 DITOLAK-JUJUR.

---

## SIAP DIBANGUN (urut nilai vs effort)

### F01 — Penanda Deviasi Multi-Sinyal Personal
- Dasar paper: P22 (Gaur 2024), P23 (Cacheda 2026), P11 (Mishra 2020, fondasional)
- Data: `resting_hr`, `hrv_last_night`, `respirasi_tidur`, `respirasi_bangun`, `steps`, `sleep_seconds` harian (history.db 62 hari)
- Cara hitung deterministik: per sinyal, skor deviasi robust = (nilai hari ini − median 28 hari) / (MAD × 1,4826), memakai mesin `baselines.py` yang sudah ada. Penanda menonjol hanya bila minimal 2 sinyal menyimpang searah-buruk DAN bertahan 2 hari berurutan (aturan persisten P23, menekan positif palsu P22). Setiap penanda wajib dapat diurai per sinyal penyusunnya. Label UI: "Deviasi dari kebiasaan Anda" — bukan risiko penyakit, bukan probabilitas infeksi.
- Anchor penjaga: A1 (history.db), A3 (tes baru wajib di Diagnostik), A7 (lantai faktual: tanpa klaim diagnosis)
- Pemilik: computation | Verifier: verification-gate (tes deviasi atas data fixture)
- Effort: S (mesin baseline sudah ada; tinggal agregasi + aturan persisten)

### F02 — Keteraturan Tidur (Proksi, Berlabel Jujur)
- Dasar paper: P04 (Windred 2024), P06 (Soltani 2026)
- Data: `sleep_start_local`, `sleep_end_local` (62 malam)
- Cara hitung deterministik: simpangan baku jam mulai tidur, jam bangun, dan titik tengah tidur pada jendela 28 hari, dalam menit; ditampilkan sebagai tiga angka + tren. Dilarang memakai nama "SRI" (SRI persis butuh status tidur/bangun per menit — lihat F13 DITOLAK).
- Anchor penjaga: A7 (tanpa klaim mortalitas/kesehatan mental pribadi), A8 (format jam Indonesia)
- Pemilik: computation | Verifier: verification-gate
- Effort: S

### F03 — Hutang Tidur dengan Peluruhan Lambat
- Dasar paper: P05 (Banks 2024)
- Data: `sleep_seconds` harian; acuan `kebutuhanTidurJam = 8` (config v6, A4)
- Cara hitung deterministik: defisit harian = maks(0, kebutuhan − durasi); hutang = jumlah defisit berbobot menurun eksponensial selama jendela riwayat panjang (usulan awal: paruh waktu 14 hari, parameter di config, bukan hardcoded UI). Satu malam panjang mengurangi hutang hanya sebesar surplus malam itu terhadap kebutuhan — tidak pernah melunasi seluruhnya seketika. Pengganti/penyempurna label "Sleep Debt" yang sudah ada di kartu Physical Strain agar sesuai bukti P05.
- Anchor penjaga: A4 (acuan kebutuhan dari config), A7 (tanpa konversi ke klaim gangguan kognitif)
- Pemilik: computation (strain_recovery) | Verifier: verification-gate
- Effort: S

### F04 — Transparansi Body Battery & Skor Komposit
- Dasar paper: P12 (Doherty 2025), P13 (Siepe 2025)
- Data: `bb_max`, `bb_min`, `bb_latest`, `bb_charged`, `bb_drained` + komponen mentah yang sudah tampil (HRV, RHR, stres, tidur, aktivitas)
- Cara hitung deterministik: tidak ada hitungan baru — perubahan pelabelan & penyajian: Body Battery selalu tampil bersama komponen mentahnya dan label tetap "Skor komposit Garmin; formula tidak dipublikasikan dan belum tervalidasi peer-review sebagai skor (P12)". Skor stres Garmin diberi keterangan "indeks fisiologis Garmin, bukan ukuran stres psikologis yang dirasakan (P13)".
- Anchor penjaga: A7, A8
- Pemilik: frontend-qa-uiux (penyajian Space salinan) + computation (teks label dari snapshot, bukan hardcoded UI) | Verifier: verification-gate (cek label ada di snapshot) + frontend-qa (cek tampil)
- Effort: S

### F05 — Panel Konteks Mingguan Empat Sinyal Malam
- Dasar paper: P15 (Bloomfield 2024), P13 (Siepe 2025)
- Data: rata-rata mingguan `sleep_seconds`, `resting_hr`, `hrv_last_night`, `respirasi_tidur` + tren `stress_avg`
- Cara hitung deterministik: rata-rata aritmetik 7 hari per sinyal (hanya hari dengan data; tampilkan n hari valid), ditampilkan berdampingan sebagai panel konteks di Tren. Tanpa skor prediksi stres subjektif (sisi luaran P15 butuh skala subjektif — lihat F11).
- Anchor penjaga: A6 (panel mingguan = konteks tren, bukan keputusan harian), A7
- Pemilik: computation | Verifier: verification-gate
- Effort: S

### F06 — ACWR Kontekstual Multi-Penanda
- Dasar paper: P07 (Qin 2025), P09 (Ding 2026), diperkuat P03 (Düking 2021)
- Data: `activityTrainingLoad` per aktivitas + tanggal (history.db); pendamping: `hrv_last_night`, `sleep_seconds`, `resting_hr`
- Cara hitung deterministik: beban akut = jumlah activityTrainingLoad 7 hari terakhir; beban kronis = rata-rata mingguan jumlah beban 28 hari terakhir (uncoupled: jendela akut tidak termasuk di kronis — nyatakan metode di UI); ACWR = akut / kronis bila kronis > 0. Hari tanpa aktivitas tercatat dihitung nol hanya bila hari itu tercakup data harian. Pita 0,8–1,3 ditampilkan sebagai "pita asosiasi literatur olahraga tim (P07), bukan ambang aman pribadi". ACWR selalu tampil bersama panel pemulihan (HRV/tidur/RHR) sesuai kerangka P09; dilarang skor prediksi cedera.
- Anchor penjaga: A1, A3, A7 (anti-Goodhart: ACWR bukan target latihan)
- Pemilik: computation (sports_summary) | Verifier: verification-gate + diagnostics-supervisor (pantau penyalahgunaan sebagai target)
- Effort: M (perlu keputusan metode coupled/uncoupled tercatat di DECISIONS salinan saat dibangun)

### F07 — Profil Pemulihan Tenis H+1 / H+2
- Dasar paper: P19 (Tendero-Ortiz 2024)
- Data: sesi `tennis_v2` (14 sesi: avg/max HR, durationSeconds, activityTrainingLoad) + `hrv_last_night` & `resting_hr` pada H+1 dan H+2
- Cara hitung deterministik: untuk tiap sesi tenis, deviasi robust (mesin baseline yang sama seperti F01) HRV dan RHR pada dua malam berikutnya; agregat median deviasi pasca-tenis vs hari biasa ditampilkan di ringkasan olahraga. Tanpa klaim neuromuskular (tidak ada datanya di paper maupun pipeline).
- Anchor penjaga: A1, A7
- Pemilik: computation (sports_summary) | Verifier: verification-gate
- Effort: S–M (paling kaya data relatif terhadap literatur raket yang tipis: 14 sesi nyata)

### F08 — Tren Biomekanik Lari Personal (Intra-Perangkat)
- Dasar paper: P16 (Figueiredo 2025), P17 (Berzosa 2024), P18 (Cabrera-Linares 2025)
- Data: `activityDetails`: avgCadenceSpm, maxCadenceSpm, groundContactTimeMs, strideLengthCm, verticalOscillationCm, verticalRatio, avgPower, normalizedPower (11 running + 2 trail)
- Cara hitung deterministik: per metrik, median personal dan rentang antar-kuartil dari sesi-sesi sebelumnya pada kelompok kecepatan mirip (bucket avgSpeedMps); sesi baru ditandai hanya bila di luar rentang kebiasaan pribadi. Perbandingan hanya intra-perangkat (Forerunner 965 yang sama, P17) dan diberi catatan bias lintas kecepatan (P18). Tanpa target kadens absolut (angka 180 dilarang sebagai target; konteks literatur 150–170 hanya info di Diagnostik, A10).
- Anchor penjaga: A7, A10
- Pemilik: computation | Verifier: verification-gate
- Effort: M

### F09 — Panduan Beban Berbasis Pita HRV (Saran, Bukan Resep)
- Dasar paper: P03 (Düking 2021), P01 (Dial 2025), P02 (Brozat 2025)
- Data: `hrv_last_night` vs `hrv_baseline_low/high` personal; `hrv_status`; beban kemarin `activityTrainingLoad`
- Cara hitung deterministik: aturan pita kode: HRV di dalam pita baseline = "sesuai kebiasaan"; di bawah pita bawah pada 2 malam berurutan = saran teks tetap "pertimbangkan sesi lebih ringan hari ini" (kalimat dari kode, bukan karangan model). Ketidakpastian ukur HRV Garmin (MAPE sekitar 10,5% pada Fenix 6, P01) disebut di keterangan; perubahan satu malam tidak pernah memicu saran. Tanpa norma populasi (P02) dan tanpa klaim peningkatan performa (bukti P03 tidak signifikan untuk performa).
- Anchor penjaga: A6 (keputusan harian = Lapis 1), A7
- Pemilik: computation + ai-chat-guardrails (AI hanya boleh mengutip saran kode ini, tidak membuat saran beban sendiri dari angka mentah) | Verifier: verification-gate + tool-ai-guardrails
- Effort: M

---

## PERLU KEPUTUSAN USER

### F10 — Skor Kesiapan Komposit Transparan Buatan Sendiri
- Dasar paper: P12 (Doherty 2025 — peringatan terhadap skor buram), P03, P22
- Usulan: BILA user ingin pengganti Training Readiness (yang tidak diekspos API), satu-satunya bentuk jujur adalah skor komposit dengan formula terbuka: rata-rata tertimbang skor deviasi F01 (HRV, RHR, tidur, respirasi) dengan bobot tertulis di config dan ditampilkan penuh di UI, diberi nama yang tidak meniru istilah Garmin.
- Mengapa perlu keputusan: membangun skor tunggal berisiko Goodhart (skor jadi target harian) dan tumpang tindih makna dengan F01; alternatifnya cukup F01 + F09 tanpa skor tunggal.
- Pemilik bila disetujui: computation | Verifier: verification-gate | Effort: M
- Status: PERLU KEPUTUSAN USER

### F11 — Input Subjektif di Jurnal: RPE Sesi, Kejadian Sakit, Stres Dirasakan
- Dasar paper: P08 (Wu 2024 — sRPE/EWMA), P10 (Esmaeilpour 2024 — label sakit untuk validasi), P20 (Wang 2025 — PSS-10), P15 (Bloomfield 2024 — sisi luaran subjektif)
- Usulan: tiga field opsional baru di Jurnal Space salinan (RPE 1–10 per sesi, penanda "sakit/gejala" per hari, stres dirasakan 1–5 berkala), disimpan di DB Space salinan lalu diteruskan ke pipeline sebagai life_events terstruktur.
- Mengapa perlu keputusan: menambah beban input harian bagi user dan mengubah skema data (menyentuh wilayah Human Gate: perubahan skema/kontrak). Tanpa ini, F12 di bawah tidak bisa naik kelas.
- Pemilik bila disetujui: frontend-qa-uiux (form Jurnal) + data-ingestion (skema life_events) | Verifier: verification-gate | Effort: M
- Status: PERLU KEPUTUSAN USER

## PERLU DATA TAMBAHAN

### F12 — Metrik Beban Subjektif EWMA/Monotony ala sRPE
- Dasar paper: P08 (Wu 2024)
- Data yang kurang: session-RPE konsisten (bergantung F11 disetujui dan diisi). activityTrainingLoad objektif TIDAK boleh dinamai ulang sebagai sRPE.
- Cara hitung bila data ada: EWMA beban akut/kronis dari sRPE x durasi, rumus tertulis, ditampilkan sebagai indikator konteks seperti F06.
- Pemilik: computation | Verifier: verification-gate | Effort: S setelah F11 berjalan beberapa minggu
- Status: PERLU DATA TAMBAHAN

---

## DITOLAK-JUJUR

### F13 — Sleep Regularity Index (SRI) Persis — DITOLAK-JUJUR
- Dasar: P04/P06 memakai status tidur/bangun kontinu per menit; API hanya memberi jam mulai/akhir tidur harian. Menghitung "SRI" dari data itu adalah fabrikasi metrik. Penggantinya yang jujur sudah ada: F02 (proksi berlabel).

### F14 — Deteksi / Probabilitas Infeksi atau Penyakit — DITOLAK-JUJUR
- Dasar: P10 menunjukkan nilai prediktif positif hanya 4%–10% bahkan dengan label tes terkonfirmasi; P23 mencapai F1 0,784 hanya pada dataset riset berlabel. Pipeline tidak punya label diagnosis, jadi kinerja apa pun yang ditampilkan adalah karangan, dan label penyakit melanggar lantai faktual/medikal (A7). Yang dibangun hanya penanda deviasi netral: F01.

### F15 — Analisis Teknik Servis Tenis / Kinematika Raket — DITOLAK-JUJUR
- Dasar: P21 (Bilic 2025) membutuhkan IMU segmen tubuh, kecepatan dan akurasi servis. Jam tangan hanya memberi HR/durasi/beban sesi. Saran teknik dari data itu berisiko cedera bahu/siku. Beban & pemulihan tenis yang jujur sudah dicakup F07.

### F16 — Menampilkan Training Readiness atau VO2max — DITOLAK-JUJUR
- Dasar: fakta API proyek — `trainingReadiness.available = false` di snapshot dan tidak ada field VO2max. Menampilkan skor pengganti dengan nama itu melanggar A7. Pengganti yang mungkin hanya lewat keputusan eksplisit: F10 (nama dan formula sendiri, terbuka).

### F17 — Prediksi Stres Psikologis / Gejala Kesehatan Mental dari Wearable — DITOLAK-JUJUR
- Dasar: P13 (asosiasi stres Garmin dengan stres dirasakan mendekati nol pada kebanyakan individu), P06 dan P15 (asosiasi kelompok, bukan inferensi individu, dan butuh skala subjektif tervalidasi). Menginferensikan status psikologis user dari skor Garmin adalah klaim tanpa dasar dan berisiko. Panel sinyal jujurnya ada di F05.

### F18 — Penilaian Stres Intraday dengan Detrend Sirkadian — DITOLAK-JUJUR
- Dasar: P14 (Shen 2025) membutuhkan HRV jangka pendek intraday multi-waktu + label; pipeline hanya punya agregat stres harian dan HRV malam. Prinsip paper dicatat sebagai peringatan desain di dokumen riset, metodenya tidak diimplementasikan.

---

## Urutan Eksekusi yang Disarankan (bila user menyetujui gelombang pertama)

1. Gelombang 1 (S, nilai tinggi, tanpa keputusan baru): F01, F02, F03, F04, F05 — semuanya memakai mesin baseline & field yang ada.
2. Gelombang 2 (M): F06, F07, F09, lalu F08.
3. Menunggu keputusan: F10, F11 (dan turunannya F12).
4. Tidak dikerjakan: F13–F18, kecuali data/API berubah nyata di masa depan — pembukaannya kembali wajib lewat DECISION_NEEDED dengan bukti data baru.
