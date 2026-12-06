# LAPORAN STEP — Gelombang 1 Gayuh BioLab Graph (F01–F05)

- **Tanggal/jam:** Rabu, 2 Desember 2026, mulai 01:11 WIB, selesai
  01:22 WIB (di luar jendela larangan D12; tidak ada cron pada
  salinan Graph).
- **Wilayah:** hanya `~/workspace/garmin_base_graph/` + cadangan
  baru `~/workspace/garmin_base_graph_backup_wave1_pre/`. Produksi
  `garmin_base/` dan Space `gayuh-biolab-graph` TIDAK disentuh.
- **Persetujuan:** user, 2 Des 2026 01:10 WIB — "Setujui Gelombang 1
  F01–F05, bangun sekarang".
- **Keputusan:** D58-G..D62-G (DECISIONS.md salinan).

## (1) Ringkasan perubahan

Lima fitur roadmap Gelombang 1 dibangun sebagai SATU blok snapshot
baru `fiturGelombang1` (schemaVersion tetap 7), dihitung modul baru
`wave1_features.py` dari history.db salinan (62 hari) dan ditanam
oleh `build_snapshot.py`. Config salinan naik v6 -> v7 hanya untuk
parameter sah F03 (`gelombang1.hutangTidurParuhWaktuHari = 14`);
kalibrasi beku utuh (hrMaks 195, hrOutlierBatas 200,
siang_standar_jam 7,0, kebutuhanTidurJam 8). Field lama
`sleepDebtHours` (D39) tidak diubah/dihapus.

- **F01 Penanda Deviasi Multi-Sinyal** — deviasi robust (median +
  MAD x faktorMad, memakai ulang `baselines.robust_stats`) per
  sinyal vs 28 hari sebelumnya; penanda aktif hanya bila >= 2 sinyal
  menyimpang searah-buruk DAN bertahan 2 hari berurutan; label
  persis "Deviasi dari kebiasaan Anda"; uraian per sinyal lengkap.
- **F02 Keteraturan Tidur Proksi** — SD (menit) jam mulai, jam
  bangun, titik tengah tidur + tren SD 7 vs 7 malam; nama SRI tidak
  dipakai. Jendela 28 hari memakai malam valid yang ADA (14 malam —
  lihat risiko).
- **F03 Hutang Tidur Peluruhan Lambat** — model saldo: luruh
  eksponensial paruh waktu 14 hari (config), defisit ditambah,
  surplus hanya memotong sebesar surplus malam itu (lantai 0).
- **F04 Transparansi Body Battery** — tanpa hitungan baru: nilai BB
  + komponen mentah + teks label dari snapshot (P12/P13).
- **F05 Panel Mingguan 4 Sinyal Malam** — rata-rata 7 hari tidur,
  RHR, HRV, respirasi tidur + n per sinyal + tren stres 7 vs 7 hari.

## (2) Kode/komponen yang berubah

- BARU `wave1_features.py` — pemilik computation; fungsi murni
  terpisah (`hutang_tidur_saldo`, `penanda_harian`, `hitung_f01..f05`)
  + `compute_block(conn, config, end_date)`.
- `build_snapshot.py` — blok `fiturGelombang1` ditanam sesudah
  `dailyHistoryCompact`, SEBELUM penanaman pipelineTests (pola
  try/except WARN yang sama).
- `schema_contract.py` — validasi ADITIF-OPSIONAL blok (bila ada:
  5 sub-blok wajib objek, label F01 persis, label F04 wajib frasa
  kunci; bila tidak ada: snapshot lama tetap sah). Terbukti dari
  kode + uji empiris: kontrak lama memang tidak menolak kunci
  top-level tambahan (payload v7 + blok contoh = 0 pelanggaran
  sebelum perubahan), jadi schemaVersion TIDAK dinaikkan.
- `config_store.py` — section `gelombang1` di FACTORY_DEFAULTS,
  `_SECTIONS`, validasi (angka 1–90 hari), dan `public_config`;
  config salinan diterapkan lewat `update_config` (v7, tercatat di
  config_history DB salinan).
- `deploy_tools.py` + `harness/run_w_tests.py` — `wave1_features.py`
  masuk CODE_FILES; `code_manifest.json` ditulis ulang (21 berkas).
- `tests_pipeline.py` — tes baru T48–T52 + kelas peringatan +
  registry (sebelum T05/SC01). Tes lama tidak diubah sama sekali.
- `DECISIONS.md` (D58-G..D62-G), `CHANGELOG.md` (Entri 29-G),
  `agents/computation.md`, `graph/graph.yaml` (catatan saja),
  `docs/SPEC_UI_GELOMBANG1.md`, laporan ini.
- `history.db` + `snapshot.json` salinan — regenerasi (lihat (4)
  dan risiko).

## (3) Tes baru (Diagnostik pipeline salinan)

| ID | Nama |
|---|---|
| T48 | F01 Penanda Deviasi Multi-Sinyal Personal (D59-G) |
| T49 | F02 Keteraturan Tidur Proksi (D60-G) |
| T50 | F03 Hutang Tidur Peluruhan Lambat (D61-G) |
| T51 | F04 Transparansi Body Battery & stres (D62-G) |
| T52 | Blok fiturGelombang1 utuh + F05 Panel Mingguan (D58-G/D62-G) |

Cakupan: fixture F01 persisten vs 1-hari (aturan 2 hari), fixture
F02 SD terhitung tangan (63,2 menit; seragam = 0), fixture F03 saldo
terhitung tangan ([2, 3, 0, 4] dan [8, 12, 4]), label F04 verbatim
pada blok + payload, F05 dicocokkan hitung independen dari DB, blok
lolos schema_contract aditif.

## (4) Hasil "Jalankan semua tes"

- **Tertanam di snapshot hasil regenerasi (tanggal acuan
  2026-12-01): 90 tes — 90 PASS / 0 WARN / 0 FAIL.** Ke-85 tes
  warisan tetap PASS; T48–T52 PASS.
- Lari mandiri (`tests_pipeline.py`, sesudah tengah malam WIB,
  tanggal acuan = hari berjalan 2026-12-02): 88 PASS / 0 WARN /
  2 FAIL — **S02 dan C03**. Keduanya artefak batas tanggal (baris
  kelengkapan 2026-12-02 belum ada karena data berakhir 1 Des),
  BUKAN regresi: suite cadangan pra-bangun (kode asli 85 tes, belum
  diubah) menunjukkan 2 FAIL yang sama persis (83 PASS / 2 FAIL),
  dan keduanya PASS pada run tertanam di atas.
- Snapshot regenerasi: lolos schema_contract **0 pelanggaran**,
  schemaVersion 7, 490.199 byte, asOf dipatok SYNC_ASOF
  2026-12-01T21:29:40+07:00 (mekanisme sah D19; sync.py TIDAK
  dijalankan — tetapi lihat catatan jujur di (6): build_snapshot
  secara desain memanggil garmin_helper yang membaca API).
- Nilai Gelombang 1 nyata (1 Des 2026, hasil kode): F01 tidak aktif
  (0 sinyal buruk; langkah z +5,16 = arah baik); F02 nValid 14,
  SD mulai 56,1 / bangun 42,7 / titik tengah 36,5 menit, tren titik
  tengah -23,4 menit (lebih teratur); F03 hutang 66,85 jam, defisit
  semalam 3,55 jam; F04 BB maks 92 / min 5 / terakhir 5 / terisi 53
  / terkuras 89, komponen HRV 95 ms, RHR 47, stres 34, tidur 4,45
  jam, langkah 11.202; F05 tidur 4,6 jam (n 7), RHR 47,86 (n 7),
  HRV 82,43 (n 7), respirasi tidur 15,14 (n 7), stres 26,0 vs 22,29
  (selisih +3,71).

## (5) Langkah uji manual untuk user

1. Buka Space Gayuh BioLab Graph — data & Diagnostik TIDAK berubah
   pada langkah ini (UI belum menampilkan blok baru; itu langkah
   integrasi berikutnya oleh agen utama memakai
   `docs/SPEC_UI_GELOMBANG1.md`).
2. (Opsional, teknis) Di folder salinan: jalankan
   `python3 tests_pipeline.py` dengan `GARMIN_HOME` = folder
   salinan — sesudah tengah malam S02/C03 FAIL karena batas tanggal
   (sudah terbukti pra-ada); hasil otoritatif adalah tes tertanam
   di snapshot (90/90 PASS).
3. Periksa `snapshot.json` salinan: kunci `fiturGelombang1` berisi
   nilai F01–F05 di atas.

## (6) Risiko, keterbatasan, keputusan tersisa

- **F02 data terbatas (jujur):** jam mulai/bangun tidur hanya
  tercatat 14 dari 62 malam (18 Nov–1 Des; backfill raw lama tidak
  menyimpan timestamp-nya). SD dihitung dari 14 malam itu dan
  `nValid` selalu ditampilkan; tren memakai 7 vs 7 malam yang ada.
  Bila malam tercatat bertambah, angka makin kokoh tanpa ubah kode.
- **F03 saldo besar (66,85 jam):** konsekuensi matematis model
  roadmap pada defisit kronis ~3,5 jam/hari (kebutuhan 8 jam vs
  tidur nyata ~4,5 jam) dengan paruh waktu 14 hari — ekuilibrium
  model, bukan bug (fixture terhitung tangan lolos T50). UI wajib
  menampilkannya dengan konteks defisit semalam agar tidak dibaca
  sebagai utang yang harus "dilunasi" sekaligus (lihat spek UI).
- **Regenerasi mengubah 1 baris DB salinan:** `build_snapshot.py`
  memang meng-upsert jendela snapshot ke `daily` (baris 1333–1338,
  perilaku desain pipeline). Tepat 1 baris berubah (2026-12-01, 16
  kolom): nilai parsial pukul 21:29 menjadi nilai sehari penuh
  terbaru (langkah 634 -> 11.202, stres 21 -> 34, BB terakhir
  68 -> 5). Blok lama snapshot yang bergantung pada baris itu
  (days/atAGlance/insights/agregat Des) ikut bergeser untuk 1 Des
  saja; 17 blok top-level lain identik persis dengan snapshot
  cadangan. Produksi tidak terpengaruh sama sekali.
- **CATATAN JUJUR — build_snapshot tidak murni offline:** subprocess
  garmin_helper di dalamnya mengambil data jendela 14 hari dari API
  Garmin (GET baca-saja; 58 baris fetch baru tercatat di
  raw/index.jsonl salinan pukul 01:17–01:19 WIB, termasuk jendela
  19 Nov–2 Des pada run pertama sebelum SYNC_ASOF dipatok).
  Instruksi "jangan jalankan sync.py" dipatuhi (gerbang/staging/
  lock tidak pernah berjalan, tidak ada penulisan ke Garmin);
  dampaknya terbatas pada kesegaran data salinan — nilai 1 Des di
  atas adalah nilai API terbaru, yang juga menjelaskan selisihnya
  dari snapshot cadangan pukul 21:29.
- **F01 sengaja longgar pada kelengkapan:** memakai semua hari valid
  di `daily` (bukan hanya hari final) agar sinyal respirasi bangun
  & langkah ikut; `nJendela` dicantumkan per sinyal. Hari parsial
  berjalan bisa ikut menilai — sesuai desain D59-G; penanda utama
  tetap dilindungi aturan persisten 2 hari.
- **Belum dibangun (di luar persetujuan):** integrasi UI Space
  (spek siap), konteks AI untuk blok baru, cron salinan (tetap
  tanpa cron), runtime multi-agen live.
- **Keputusan tersisa:** tidak ada yang menghalangi; parameter
  paruh waktu F03 (14 hari) dapat diubah user lewat Pengaturan
  config salinan bila diinginkan.
