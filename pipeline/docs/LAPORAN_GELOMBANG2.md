# LAPORAN STEP — Gelombang 2 Gayuh BioLab Graph (Ronde Rekomendasi Agen + Blok Wawasan At a Glance)

- **Tanggal/jam:** Rabu, 2 Desember 2026, mulai 01:33 WIB,
  selesai 01:47 WIB (di luar jendela larangan D12; tidak ada
  cron pada salinan Graph).
- **Wilayah:** hanya `~/workspace/garmin_base_graph/` + cadangan
  baru `~/workspace/garmin_base_graph_backup_wave2_pre/`.
  Produksi `garmin_base/` dan Space `gayuh-biolab-graph` TIDAK
  disentuh (integrasi UI adalah langkah builder berikutnya
  memakai `docs/SPEC_UI_GELOMBANG2.md`).
- **Mandat:** user, 2 Des 2026 01:32 WIB — semua agen boleh
  memberi rekomendasi sesuai fungsinya; khusus sekali ini
  Frontend QA berkoordinasi dengan agen lain; hasilnya bahasa
  data yang SIAP TAMPIL di At a Glance, bukan data mentah; UI
  boleh diubah, direduksi, dipercantik demi sistem aplikasi
  yang lebih baik.
- **Keputusan:** D63-G..D66-G (DECISIONS.md salinan).
- **Cadangan pra-bangun:** `garmin_base_graph_backup_wave2_pre/`
  — 902 berkas, combined SHA-256 (di luar `__pycache__`)
  `a229edc2fcd3333818f3063a518f92810103e048d3c984a32e4e02278694760d`
  IDENTIK dengan sumber; history.db salinan `65004020…`,
  snapshot salinan `0d2ebb7c…` pada saat pencadangan.

## (1) Ringkasan perubahan

Dua hasil besar:

1. **Ronde rekomendasi agen** (protokol MSG-GBG): 8 agen
   pemberi rekomendasi, **24 pesan RECOMMENDATION** berbasis
   angka nyata snapshot 1 Des, human-gate tercatat sebagai
   pemberi mandat, **8 konflik diselesaikan Orchestrator**
   (K1–K8) — lengkap di
   `docs/REKOMENDASI_AGEN_GELOMBANG2.md`. Frontend QA bertindak
   sebagai koordinator UI ronde ini dan mengoreksi dua fakta UI
   dari kode Space (grid glance tepat 7 kartu; Training
   Readiness sudah tidak ada sejak Step 0.6b).
2. **Blok wawasan terhitung** `wawasanAtAGlance` (schemaVersion
   tetap 7): modul baru `insight_engine.py` menurunkan item
   wawasan berbahasa MAKNA dari blok snapshot yang sudah
   terhitung (fiturGelombang1, baselines, atAGlance) — bukan
   data mentah, bukan hitungan UI. Enam kelompok item: tidur,
   skenario n+7, deviasi, keteraturan, stres mingguan,
   pemulihan. Maksimal 5 tampil (urutan skor aturan tertulis);
   item ke-6 tetap di blok dengan `tampil=false`. Item skenario
   memakai rumus saldo F03 yang sama persis dari saldo berjalan
   F03, dua skenario tertulis (tidur sesuai kebutuhan 8 jam vs
   pola rata-rata 7 hari terakhir 4,6 jam berlanjut), berlabel
   persis "Skenario hitungan, bukan ramalan".

## (2) Kode/komponen yang berubah

- BARU `insight_engine.py` — pemilik computation: pembangun 6
  kelompok item + `proyeksi_saldo` + `teks_bersih` (pengecualian
  disclaimer F01 pada pemindai kata terlarang) + aturan
  penyeimbang multi-sinyal.
- `build_snapshot.py` — blok `wawasanAtAGlance` ditanam sesudah
  `fiturGelombang1`, sebelum penanaman pipelineTests (pola
  try/except WARN yang sama).
- `schema_contract.py` — validasi ADITIF-OPSIONAL blok (bila
  ada: bentuk item lengkap, tingkat hanya
  baik/perhatian/prioritas, tampil <= maksTampil = 5, label
  skenario persis, kata terlarang A7 dengan pengecualian
  disclaimer F01; bila tidak ada: snapshot lama tetap sah).
- `deploy_tools.py` + `harness/run_w_tests.py` —
  `insight_engine.py` masuk CODE_FILES; `code_manifest.json`
  ditulis ulang (21 -> 22 berkas).
- `tests_pipeline.py` — tes baru T53–T58 + kelas peringatan +
  registry (sebelum SC01). Tes lama tidak diubah sama sekali.
- `DECISIONS.md` (D63-G..D66-G), `CHANGELOG.md` (Entri 30-G),
  `agents/computation.md` + `agents/frontend-qa-uiux.md`
  (catatan Gelombang 2 + LEARNING_SHARE tertulis),
  `graph/graph.yaml` (komentar catatan saja; node/edge/anchor
  tidak berubah).
- BARU `docs/REKOMENDASI_AGEN_GELOMBANG2.md`,
  `docs/SPEC_UI_GELOMBANG2.md`, laporan ini.
- `history.db` + `snapshot.json` salinan — regenerasi (lihat
  (4) dan (6)).

## (3) Tes baru (Diagnostik pipeline salinan)

| ID | Nama |
|---|---|
| T53 | Wawasan tidur: ambang tingkat + angka kunci blok asal (D64-G) |
| T54 | Skenario hutang tidur n+7: rumus F03 + label bukan ramalan (D65-G) |
| T55 | Blok wawasan: urutan prioritas + batas tampil 5 (D64-G) |
| T56 | Bahasa aman wawasan + aturan penyeimbang multi-sinyal (D66-G) |
| T57 | Blok wawasan live: angka kunci == blok asal (D64-G) |
| T58 | Blok wawasanAtAGlance utuh + kontrak aditif (D63-G..D66-G) |

Cakupan: fixture skenario terhitung tangan (paruh waktu 1
hari: saldo 20 -> skenario kebutuhan 0,16; skenario pola 6,11)
+ ekivalensi rumus dengan `hutang_tidur_saldo` F03 dari saldo
0 (5,95) + lantai surplus 0; ambang tingkat item tidur
(prioritas/perhatian/baik + item tidak dibuat bila n < 4);
urutan prioritas & tepat 5 tampil; 0 kata terlarang (disclaimer
F01 dikecualikan); penyeimbang HRV baik + BB 5 -> perhatian,
kontrol BB 40 -> baik; konsistensi angka kunci live vs blok
asal; kontrak aditif + tiga bukti FAIL (label skenario diubah,
kata terlarang disisipkan, semua item tampil).

## (4) Hasil "Jalankan semua tes"

- **Tertanam di snapshot hasil regenerasi (tanggal acuan
  2026-12-01): 96 tes — 96 PASS / 0 WARN / 0 FAIL.** Ke-90 tes
  sebelumnya tetap PASS; T53–T58 PASS.
- Lari mandiri terpatok SYNC_ASOF yang sama:
  **96 PASS / 0 WARN / 0 FAIL** (konsisten dengan tertanam).
- Snapshot regenerasi: lolos schema_contract mode penuh **0
  pelanggaran**, schemaVersion 7, 503.165 byte (sebelumnya
  490.199), asOf tetap dipatok SYNC_ASOF
  2026-12-01T21:29:40+07:00 (sync.py TIDAK dijalankan).
- Perbandingan blok lama vs snapshot pra-bangun: SATU-SATUNYA
  perbedaan adalah blok baru `wawasanAtAGlance` (+ hasil tes
  tertanam); `atAGlance` dan `fiturGelombang1` identik persis.

**Item wawasan yang benar-benar terbit dari data nyata
(2026-12-01) — inilah yang akan tampil di At a Glance:**

| Urutan | Tingkat | Tampil | Judul | Angka kunci |
|---|---|---|---|---|
| 1 | prioritas | ya | Tidurmu jauh di bawah kebutuhan minggu ini | rata-rata 4,6 jam vs kebutuhan 8 jam; kurang 3,4 jam/malam (n 7) |
| 2 | prioritas | ya | Saldo hutang tidurmu 7 hari ke depan dalam dua skenario | saldo model 66,85 -> 47,27 jam (tidur 8 jam/malam) atau 67,89 jam (pola 4,6 jam berlanjut); label "Skenario hitungan, bukan ramalan" |
| 3 | perhatian | ya | Pemulihan semalam baik, tapi energi dan tidurmu tertinggal | HRV 95 ms (z +1,29) diturunkan penyeimbang: BB terakhir 5, tidur semalam 4,45 jam |
| 4 | perhatian | ya | Beban fisiologis mingguanmu sedang naik | stres 26 vs 22,29 (selisih +3,71) |
| 5 | baik | ya | Jadwal tidurmu mulai lebih teratur | SD titik tengah 36,5 menit, tren -23,4 menit, nValid 14 |
| 6 | baik | tidak | Tubuhmu berada dalam kebiasaan normalmu | F01 tidak aktif, 0 dari 6 sinyal buruk |

## (5) Langkah uji manual untuk user

1. Buka Space Gayuh BioLab Graph — tampilan TIDAK berubah pada
   langkah ini; blok baru baru tampil setelah builder
   menerapkan `docs/SPEC_UI_GELOMBANG2.md` (langkah berikutnya
   agen utama).
2. Periksa `snapshot.json` salinan: kunci `wawasanAtAGlance`
   berisi 6 item di atas; Diagnostik salinan kini 96 tes.
3. Baca `docs/REKOMENDASI_AGEN_GELOMBANG2.md` untuk melihat
   isi rekomendasi tiap agen dan putusan konfliknya.

## (6) Risiko, keterbatasan, keputusan tersisa

- **Regenerasi memicu fetch baca-saja lagi (jujur, pola sama
  seperti Gelombang 1):** build_snapshot memanggil garmin_helper
  yang mengambil data dari API Garmin (GET baca-saja);
  `raw/index.jsonl` salinan bertambah 29 baris dan tabel
  `raw_responses` DB salinan 3.618 -> 3.647 baris. Tabel `daily`
  dan `activities` DB salinan terverifikasi IDENTIK dengan
  cadangan pra-bangun (62 hari, 31 aktivitas, tanpa satu pun
  nilai berubah); karena itu seluruh blok lama snapshot tidak
  bergeser. sync.py tidak dijalankan; produksi tidak
  terpengaruh (hash produksi dibuktikan tetap di verifikasi
  akhir laporan tim).
- **Item yang ditunda/ditolak ronde ini (dengan alasan
  tertulis):** item langkah/ACWR (kalah oleh aturan label
  kesiapan), item baterai tersendiri (Body Battery komposit
  proprietary P12; substansi masuk lewat penyeimbang), item
  kurasan Senin pagi berbasis data siang (kelengkapan siang
  PENUH 0 — syarat penanda kelengkapan berlaku untuk gelombang
  berikut), skenario metrik selain hutang tidur (rumus tidak
  jelas dari data — tidak dikarang).
- **Dua malam belum terkonfirmasi (25 & 26 Nov):** tidak
  dipakai sebagai dasar klaim wawasan; konfirmasi tetap
  antrean manual user di produk.
- **Spek UI bergantung pada verifikasi builder:** penghapusan
  segmen "Sleep Debt" dari metadata strain (R3) dan
  `aria-label` bagian dapat menyentuh tes Space yang ada;
  konflik tes naik sebagai DECISION_NEEDED, tes tidak
  dilemahkan (tertulis di spek).
- **Belum dibangun (di luar mandat langkah ini):** integrasi
  UI Space (spek siap), konteks AI untuk blok wawasan +
  eval grounding dua-hutang/skenario (rekomendasi 042), cron
  salinan (tetap tanpa cron), runtime multi-agen live.
- **Keputusan tersisa untuk user:** tidak ada yang menghalangi
  langkah builder berikutnya; item baterai eksplisit dan item
  berbasis data siang dapat diminta kapan pun dengan syarat
  yang sudah tertulis.
