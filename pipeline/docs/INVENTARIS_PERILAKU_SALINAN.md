# INVENTARIS PERILAKU OTOMATIS SALINAN — W-09 (D135-G)

- **Pemilik:** Orchestrator, dengan semua pemilik area.
- **Tanggal:** 2026-12-03. **Latar:** audit ulang sistem W-09/
  E-25 — perilaku warisan yang tidak terinventarisir (pemicu
  saat-dibuka ditemukan user secara kebetulan, 2026-12-03
  01:21). Dokumen ini daftar menyeluruh perilaku salinan
  Gayuh BioLab Graph yang dapat memulai pekerjaan TANPA
  penekanan tombol pada saat itu juga, beserta status sahnya.
- **Aturan:** perilaku yang statusnya tidak jelas DITANDAI
  untuk keputusan — tidak diubah oleh dokumen ini.
- **Ruang lingkup:** salinan (pipeline `garmin_base_graph` +
  Space `gayuh-biolab-graph`). Produksi tidak termasuk dan
  tidak disentuh. Salinan TIDAK memiliki cron apa pun —
  tidak ada pekerjaan terjadwal berbasis waktu di salinan.

## A. Space (artefak gayuh-biolab-graph)

| # | Perilaku | Pemicu & syarat | Sakelar | Keputusan | Status |
|---|---|---|---|---|---|
| A1 | Sinkron karena data basi saat aplikasi dibuka | Buka aplikasi + snapshot basi (trigger "dibuka") | `PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.dataBasi` | Step 0.6a (asal); **D131-G** menonaktifkan | **DINONAKTIFKAN** (mekanisme dipertahankan; hidup lagi hanya lewat keputusan user baru) |
| A2 | Sinkron susulan pagi saat aplikasi dibuka | Buka aplikasi + blok followup snapshot menyatakan susulan masih perlu (trigger "otomatis-susulan") | `PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA.susulanPagi` | Step 0.6a (asal); **D131-G** menonaktifkan | **DINONAKTIFKAN** (idem A1) |
| A3 | Sapuan run basi (sweep) | Jalur baca (getDashboard dll.) menemukan run "berjalan" melewati batas basi 10 menit sejak pembuatan | Tidak ada sakelar; logika Step 0.4 + perbaikan D132-G | Step 0.4; **D132-G** | **AKTIF — DISAHKAN.** Sejak D132-G: membaca status pipeline live dulu; run tidak ditandai gagal selama pipeline terbukti hidup (bukti basi > 30 menit = perlindungan gugur) |
| A4 | Coba ulang satu kali sesudah sweep | Run ditandai gagal oleh sweep dan belum pernah dicoba-ulang | Bendera coba-ulang per run (warisan pemicu asal) | Step 0.4; **D132-G** | **AKTIF — DISAHKAN.** Sejak D132-G bentuknya sadar-hasil: pipeline sukses tapi tak termuat → run MUAT-HASIL (saveSnapshotByRef), bukan sync.py dari nol; pipeline terblokir gerbang → gagal + gateBlocked, tanpa coba ulang |
| A5 | Penandaan gagal-permanen | Coba ulang (A4) juga gagal | `failedAfterRetry` | Step 0.4 | **AKTIF — DIRANCANG** (keadaan tampil jujur di header) |
| A6 | Penjajakan status header saat run berjalan | Run berstatus berjalan → header menjajak status untuk tampilan | — | Step 0.4 | **AKTIF — DIRANCANG** (tampilan saja; tidak memulai pekerjaan) |
| A7 | Baris header "hasil sinkron #N belum termuat di aplikasi" + "Status muatan" | Snapshot tersimpan lebih tua dari hasil terbit pipeline | — | **D132-G** | **AKTIF — DIRANCANG** (tampilan saja) |
| A8 | Tombol Perbarui (sinkron manual) | Penekanan tombol user (trigger "manual") | — | Desain asal salinan | **AKTIF — DIRANCANG** (satu-satunya pemicu sinkron yang hidup; di luar definisi "otomatis" tetapi dicatat demi kelengkapan) |

## B. Pipeline (garmin_base_graph, di dalam satu run sinkron)

| # | Perilaku | Pemicu & syarat | Keputusan | Status |
|---|---|---|---|---|
| B1 | Perhitungan keputusan susulan (followup) | Setiap run nyata selesai (lulus maupun blokir) → blok followup ditulis ke snapshot + sync_status | Step 0.6a (D26b) | **AKTIF sebagai perhitungan.** Konsumennya (A2) DINONAKTIFKAN oleh D131-G — lihat "Ditandai" #2 |
| B2 | Pengambilalihan kunci basi (lock takeover) | sync.lock berumur > 15 menit ATAU pid pemilik mati | D24.4 | **AKTIF — DIRANCANG** (lihat catatan W-12 di `docs/research/CATATAN_W11_W12_2026-12-03.md`) |
| B3 | Karantina kandidat terblokir | Kandidat gagal gerbang → dipindah ke `blocked/<cap>-sync<id>` | Desain gerbang | **AKTIF — DIRANCANG** |
| B4 | Retensi karantina | Di dalam cabang blokir yang sama: simpan maks 4 kandidat + terakhir per kelas kegagalan; umur > 45 hari terpangkas kecuali terakhir-per-kelas; pemangkasan tercatat di summary | **D135-G (SI-12)** | **AKTIF — DIRANCANG** (menggantikan pangkas diam maks-5 sebelumnya) |
| B5 | Sapuan ambil-data di dalam run (ingest per-tanggal, hari berjalan dulu, rentang dijepit) | Bagian dari run yang sedang berjalan — bukan pemicu mandiri | D124-G | **AKTIF — DIRANCANG** (di dalam run, bukan pemicu terpisah) |
| B6 | Kait substrat belajar di akhir run | Setiap run resmi selesai → append RUN_LOG + regenerasi turunan + cek kelengkapan (gagal-lunak, peringatan bernama) | **D135-G (SI-11)** | **AKTIF — DIRANCANG** |
| B7 | Nilai pemicu CLI sync.py: `otomatis`, `dibuka`, `otomatis-susulan` | Diterima argparse; penembak Space-nya adalah A1/A2 | Desain asal | **DITERIMA, PENEMBAK MATI** — nilai dipertahankan sebagai bagian mekanisme D131-G; pemanggilan CLI manual dengan nilai ini tetap mungkin dan tercatat apa adanya di sync_status |

## C. Mesin laporan & substrat

| # | Perilaku | Pemicu | Keputusan | Status |
|---|---|---|---|---|
| C1 | Retensi laporan PDF: maks 7 berkas per format, dipangkas saat pembuatan laporan | Setiap pembangunan laporan | D129-G | **AKTIF — DIRANCANG** |
| C2 | Pemantau substrat (cek-substrat): kebasian RUN_LOG/digest, sisa hari kredensial (W-13), jeda penjemputan terakhir (W-05), pengingat penilaian gerbang (SI-07) | Otomatis di akhir run (lewat B6) + manual `learning_cycle.py cek-substrat` | **D135-G** | **AKTIF — DIRANCANG** (melapor sebagai peringatan bernama, tidak pernah diam; tidak memulai pekerjaan lain) |
| C3 | Penilaian ulang gerbang statistik | Jadwal siklus agen AI Engineer & Insight (pengingat C2; aturan pemicu di PENILAIAN_GERBANG.json) | **D135-G (SI-07)** | **AKTIF — TERJADWAL** (siklus pertama 2026-12-03) |

## Ditandai untuk keputusan (tidak diubah dokumen ini)

1. **Tidak ada perilaku yang status sahnya tidak diketahui.**
   Setiap perilaku di atas tertelusur ke keputusan/desainnya —
   temuan inventaris ini adalah kelengkapan, bukan kejutannya.
2. **Pertanyaan kecil terbuka (B1):** perhitungan keputusan
   susulan tetap berjalan setiap run walau konsumennya mati
   oleh D131-G. Biayanya kecil dan datanya berguna untuk
   diagnosis, tetapi apakah perhitungan ini tetap dipertahankan
   atau ikut dibekukan adalah pilihan user bila kelak ditanya —
   perilaku saat ini: DIPERTAHANKAN (keadaan sesudah D131-G).
3. **Kesenjangan verifikasi, bukan status (A4):** jalur
   muat-hasil belum teruji ujung-ke-ujung di artefak live
   (W-02; tugas lampiran verifikasi Space #1) — perilakunya
   DISAHKAN oleh D132-G, buktinya yang belum lengkap.

## Cara memakai dokumen ini

Setiap perilaku otomatis baru (atau yang dihidupkan kembali)
wajib masuk tabel ini pada ronde yang sama dengan
keputusannya — inventaris yang tidak diperbarui adalah E-25
yang berulang. Pemeriksaan berkala: bandingkan tabel ini
dengan kode pada setiap audit ulang sistem.
