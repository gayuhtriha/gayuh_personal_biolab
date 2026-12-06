# LAPORAN STEP — Gelombang 3: Cara Baru "Beban di luar olahraga" Resmi Dipakai

**Kapan:** Rabu, 2 Desember 2026, 02:05–02:13 WIB (di luar jendela larangan D12).
**Di mana:** hanya pipeline salinan `~/workspace/garmin_base_graph/` + cadangan baru. Produksi tidak diubah (dibuktikan di bagian 6). Space tidak disentuh — tampilan kartu mengikuti spek terpisah (`docs/SPEC_UI_GELOMBANG3.md`) pada langkah berikutnya oleh agen utama.
**Dasar:** riset `docs/research/RISET_AMBIENT_STRAIN_2026-12-02.md` (akar masalah terbukti + cara baru yang sudah diuji balik 62 hari) dan mandat user 2026-12-02 untuk mengerjakan sendiri sampai tuntas. Lima persetujuan adopsi dari laporan riset diputuskan: semua YA (dicatat sebagai keputusan D68-G sampai D73-G, ditambah D74-G untuk penyempurnaan penjaga dugaan olahraga, dan D67-G untuk keputusan R3 yang sebelumnya belum tertulis).

## Ringkasan dalam bahasa biasa

Kartu yang dulu hampir selalu merah/kuning dan kadang menulis "tidak dipakai" padahal jam dipakai, sekarang dihitung dengan cara baru:

- Yang dinilai hanya waktu yang benar-benar teramati dari detak jantungmu. Waktu tanpa data diberi tulisan jujur **"tidak diketahui"** dan tidak ikut dinilai — tidak dianggap ringan, tidak dianggap berat.
- Tulisan **"kemungkinan tidak dipakai"** hanya muncul bila buktinya kuat sekaligus: sangat sedikit yang teramati, ada rentang kosong panjang, dan tidak ada tanda jam menyala. Satu tanda jam menyala saja sudah membatalkan tulisan itu.
- Warna sekarang berarti **dibanding kebiasaanmu sendiri** pada bagian hari yang sama: hijau = seperti biasanya, kuning = lebih berat dari biasanya, merah = jauh lebih berat dari biasanya. Bukan lagi patokan umum yang sama untuk semua orang.
- Penilaian utama hanya pukul **06:00–17:30** (Pagi, Siang, Sore). Malam tidak lagi diberi warna beban — malam ditampilkan sebagai keterangan pola pakai, karena memang biasanya jam dilepas setelah pulang kerja sampai menjelang tidur.
- Waktu yang terlihat seperti olahraga tetapi tidak tercatat sebagai aktivitas (misalnya detak tinggi lama di malam hari) dipisahkan sebagai **dugaan olahraga**, tidak dicampur ke beban biasa.
- Penyebab langsung tulisan "tidak dipakai" yang salah sudah diperbaiki akarnya: data detak rinci sekarang **selalu disimpan** setiap sinkron untuk seluruh tanggal yang diambil (dulu hanya tersimpan satu kali, sehingga berhenti di pagi hari), dan riwayat lama sudah **diisi ulang dari simpanan data mentah yang sudah ada** — tanpa mengambil data baru dari Garmin.

Hasilnya pada data nyata: dari bagian-bagian hari yang cukup teramati selama 62 hari, yang berwarna kuning+merah sekarang **31,2%** (cara lama 75,5%). Hari ini (1 Des) terbaca **berat** — dan kali ini alasannya benar: detak malam yang tinggi lama terbukti dugaan olahraga yang tidak tercatat, dan siang-sorenya memang teramati penuh.

## 1. Yang dikerjakan, langkah demi langkah

1. **Cadangan pra-bangun** dibuat dan diverifikasi (bagian 6).
2. **Keputusan dicatat** di DECISIONS salinan: D67-G (keputusan user R3), D68-G (perbaikan simpanan detak + isi ulang), D69-G (cara baru jadi cara resmi), D70-G (penilaian utama 06:00–17:30, Malam jadi keterangan pola pakai), D71-G (nama "Beban di luar olahraga"), D72-G (angka batas cara baru jadi pengaturan resmi), D73-G (cara lama dimatikan & diarsipkan), D74-G (penyempurnaan penjaga dugaan olahraga).
3. **Simpanan data diperbaiki** (agen data): sinkron harian kini menyimpan seri detak untuk seluruh rentang tanggal yang diambil; tanda "jam menyala tapi detak tidak terbaca" disimpan di tabel baru `hr_unreadable`; riwayat diisi ulang dari simpanan mentah lokal.
4. **Cara baru menjadi modul resmi** `ambient_strain_v2.py`; blok snapshot `ambientStrain` kini berisi keluaran cara baru (nama blok dipertahankan). Cara lama dipindahkan utuh ke `arsip/ambient_strain_v1.py` dan tidak lagi dipanggil.
5. **Angka batas menjadi pengaturan resmi** di config salinan (versi 7 → 8 lewat mekanisme config yang sah): bagian teramati minimum untuk boleh dinilai 50%, syarat klaim kemungkinan tidak dipakai (teramati paling banyak 20% + rentang kosong minimal 120 menit + nol tanda jam menyala), tanda dugaan olahraga (detak sesaat 150 ke atas; rentang detak tinggi menyambung 30 menit pada 120 ke atas), batas warna relatif 0,5 dan 1,5. Angka kalibrasi lama yang dibekukan user tidak berubah: detak maksimum 195, batas detak menyimpang 200, standar siang 7,0 jam, kebutuhan tidur 8 jam.
6. **Enam tes pemeriksaan baru** ditambahkan (T59–T64, bagian 3).
7. **Snapshot salinan diregenerasi** dan seluruh suite dijalankan (bagian 4).

## 2. Isi ulang data detak — hasilnya

- Tanggal yang berhasil diisi ulang: **62 dari 63 tanggal** yang tersimpan mentah — tepat seluruh 62 hari data (1 Okt–1 Des). Isinya: **32.740 bacaan detak** dan **223 tanda "jam menyala tapi tak terbaca"** (angka 223 ini sama persis dengan hitungan riset, jadi tidak ada yang hilang di jalan).
- Yang tidak bisa diisi: **1 tanggal, 2026-12-02** — simpanan mentahnya memang kosong (belum ada data hari itu), dan tanggal itu juga belum menjadi hari data resmi. Bukan kegagalan isi ulang.
- Sebelum isi ulang, tabel detak hanya berisi 2 hari (783 bacaan) dan berhenti pukul 09:18 pada hari terakhir — itulah penyebab tulisan "tidak dipakai" yang salah. Sesudah isi ulang: 62 hari penuh.
- Integritas basis data sesudah isi ulang: **ok**.

## 3. Tes baru (T59–T64, semua kelas peringatan)

| ID | Nama | Hasil |
|---|---|---|
| T59 | Bagian teramati 30% = tidak diketahui, tanpa warna | PASS |
| T60 | Aturan majemuk kemungkinan tidak dipakai + penjaga tanda jam menyala | PASS |
| T61 | Penjaga kambuh: hari normal buatan tidak merah di Pagi + hari sungguh berat tetap berat | PASS |
| T62 | Simpanan seri detak lengkap + segar sesudah isi ulang (semua tanggal, tanda tersimpan, hari terakhir sampai akhir Sore) | PASS |
| T63 | Penjaga sebaran warna 28 hari di antara 15–60% (kenyataan: 23,6%) | PASS |
| T64 | Penjaga dugaan olahraga: lari 60 menit detak ±130 terpisah dari beban | PASS |

## 4. Hasil menjalankan semua tes — persis apa adanya

- **Tertanam di snapshot hasil regenerasi: 102 tes — 97 PASS / 0 WARN / 5 FAIL.**
- **Lari mandiri dengan tanggal acuan yang sama: 97 PASS / 5 FAIL** (konsisten).
- Kelima FAIL adalah **satu-satunya temuan penghambat gelombang ini** dan memang disengaja untuk TIDAK diperbaiki diam-diam (bagian 5): T27, T28, T31, T32, T33.
- Kontrak skema snapshot: **0 pelanggaran**. Ukuran snapshot baru 499.166 byte, versi skema tetap 7.
- Semua blok snapshot lain **identik makna** dengan pra-bangun (dibandingkan satu per satu), kecuali: blok `ambientStrain` (memang diganti), blok `config` (versi 7 → 8 + bagian pengaturan baru), dan hasil tes tertanam.
- Catatan jujur regenerasi (pola yang sama seperti Gelombang 1–2): menjalankan pembangun snapshot memicu pengambilan baca-saja ke Garmin oleh helper-nya (+58 baris simpanan mentah; tabel hari dan aktivitas terverifikasi **tidak berubah sama sekali**). `sync.py` tidak dijalankan.

## 5. Temuan penghambat: lima tes lama mengunci cara lama

Tes **T27** (matriks minggu kalender cara lama), **T28** (eksklusi olahraga cara lama), **T31** (status masa depan cara lama), **T32** (interpolasi baterai tubuh cara lama), dan **T33** (klasifikasi campuran cara lama) ditulis untuk mengunci perilaku cara lama yang sekarang **sengaja dimatikan** (D73-G). Karena modul lamanya diarsipkan, kelimanya gagal dengan pesan yang jelas: modul cara lama tidak ditemukan.

Sesuai aturan langkah gelombang ini, tes-tes itu **tidak diubah, tidak dilemahkan, dan tidak dihapus** oleh tim ini. Yang dibutuhkan adalah **keputusan tercatat dari agen utama/user** — pola yang sama seperti keputusan AG21 pada Gelombang 2 (D67-G): perbarui kontrak kelima tes itu menjadi tes cara baru (sebagian sudah tercakup T59–T64), atau pensiunkan dengan catatan keputusan. Sampai keputusan itu diambil, Diagnostik salinan akan menampilkan 5 FAIL ini secara jujur. Ini bukan regresi data: kelimanya gagal karena cara lama sudah tidak ada, bukan karena cara baru salah hitung — keenam tes cara baru lulus dan sebaran warna live cocok dengan uji balik riset.

## 6. Verifikasi akhir

- Cadangan pra-bangun `garmin_base_graph_backup_wave3_pre/`: **925 berkas**, gabungan sidik SHA-256 `a7a1a132…` **IDENTIK** dengan sumber sebelum pekerjaan.
- Produksi tidak berubah, dibuktikan sesudah semua pekerjaan: `garmin_base/history.db` = `a21dc6c0…`, `garmin_base/snapshot.json` = `29bf972f…` (persis sidik sebelum gelombang ini).
- Basis data salinan: integritas **ok**; tabel hari (62) dan aktivitas (31) identik dengan cadangan pra-bangun.
- Sebaran warna live cara baru (62 hari, penilaian utama): ringan 108, sedang 29, berat 20, tidak diketahui 21, kemungkinan tidak dipakai 8 — kuning+merah **31,2%** dari 157 bagian yang terukur. Per hari: 35 ringan, 10 sedang, 8 berat, 9 tidak diketahui. Angka ini **persis sama** dengan uji balik prototipe untuk jendela yang sama.
- Satu selisih angka yang disengaja dan terbukti dari data: menit dugaan olahraga malam 1 Des pada cara resmi = **182 menit** (prototipe 116). Pemeriksaan per potongan membuktikan 170 menit slot malam itu memang berdetak 120 ke atas antara 19:10–22:26 (nilai tengah seluruh slot malam 133) — angka resmi lebih setia pada data; prototipe menghitung lebih rendah karena cara memotong rentangnya. Dicatat di D74-G.
- Berkas baru/berubah: pindaian akhir 0 pola kredensial; tidak ada emoji yang ditambahkan (panah tipografi yang muncul adalah konvensi dokumen proyek yang sudah ada jauh sebelum gelombang ini).
- Manifest kode ditulis ulang: 22 berkas (modul lama keluar, modul baru masuk) + pemeriksaan manifest lulus.

## 7. Langkah uji manual untuk user

1. Buka Diagnostik Space salinan sesudah integrasi UI Gelombang 3: perhatikan 5 FAIL T27/T28/T31/T32/T33 — itu temuan di bagian 5, menunggu keputusan, bukan kerusakan baru.
2. Sesudah UI diperbarui mengikuti spek: kartu bernama **"Beban di luar olahraga"**; hari terakhir harus terbaca berat dengan keterangan "Dinilai dari 10 jam 10 menit yang teramati; 1 jam 20 menit tidak diketahui dan tidak ikut dinilai."
3. Periksa satu hari yang dulu penuh merah/kuning, misalnya 30 Nov: sekarang terbaca ringan dengan 82 menit tidak diketahui — sesuai kenyataan hari kerja biasa.
4. Periksa keterangan malam pada hari terakhir: malam teramati 3 jam 48 menit dan ada dugaan olahraga 182 menit yang disebut sebagai dugaan, bukan fakta.

## 8. Risiko, batas jujur, dan keputusan yang tersisa

- **Keputusan yang tersisa (satu-satunya):** nasib tes T27/T28/T31/T32/T33 (bagian 5) — perlu keputusan tercatat agen utama/user.
- Warna cara baru bersifat **relatif terhadap kebiasaan sendiri**: "berat" berarti jauh lebih berat dari biasanya untukmu, bukan berat menurut standar kesehatan umum. Bila riwayat bertambah, patokan bergeser; keterangan ini wajib tampil di kartu (sudah masuk spek UI).
- Kecocokan cara baru dengan ukuran pembanding pada riset hanya **sedang** (tertinggi 0,38 dari skala 1) — bukti perbaikan arah, bukan ketepatan mutlak. Tidak ada ukuran beban harian "yang sebenarnya" selain pola pakai yang kamu nyatakan dan kategori Garmin sendiri.
- Dugaan olahraga tetap **dugaan** dari pola detak, bukan fakta; tampilannya wajib menyebutnya dugaan.
- Skrip analisis riset lama di `docs/research/` masih menunjuk modul cara lama di lokasi lamanya; bila ingin dijalankan ulang, arahkan ke `arsip/ambient_strain_v1.py`. Dokumen risetnya sendiri tidak berubah dan tetap sah sebagai catatan.
- Tim audit algoritma lain bekerja baca-saja di folder yang sama selama gelombang ini; tidak ada berkas mereka yang disentuh.

---

# Lampiran Teknis

- Modul live: `ambient_strain_v2.py` — `hitung_semua(db_path, cfg)` (per tanggal: blok pagi/siang/sore/malam + ringkasan + malam) dan `analyze_calendar_week(db_path, target, asof, cfg)` untuk blok snapshot. Satuan slot 2 menit; beban blok = Σ 2 × maks(0, (bpm − detak istirahat)/(detak maks config − detak istirahat)) atas slot valid non-dugaan; warna dari penyimpangan robust (median & MAD ×1,4826, mesin yang sama dengan baselines proyek) terhadap distribusi blok yang sama pada hari bercakupan ≥ batas minimum; MAD = 0 → fallback persentil p50/p85 blok itu.
- Blok snapshot `ambientStrain` bentuk baru: `{versi: "cara-baru-1", namaTampilan, weekStart, target, blocks[3], cells[21], defaultCell, ringkasanTarget, malam, kalibrasi, aiInsight}`. Field cara lama pada sel (`deltaBB`, `drainPerHour`, `deltaHR`, `stressAvg`) dilarang terbit oleh kontrak skema (D73-G).
- Patokan kebiasaan terukur dari data live: Pagi nilai tengah 32,3 (dari 53 hari), Siang 20,1 (53 hari), Sore 19,6 (51 hari) — sama dengan prototipe.
- Simpanan: `backfill_history.py` kini memanggil `ambient_strain_v2.ingest_hr_window(conn, lo, hi)` atas seluruh rentang yang diambil; `ingest_bb_window` ikut pindah ke modul baru. Isi ulang: `ambient_strain_v2.backfill_hr_from_raw(conn)` membaca payload terakhir per tanggal dari `raw/index.jsonl`.
- Config: bagian `bebanLuarOlahraga` (8 angka) di `config_store.FACTORY_DEFAULTS` + validasi + `public_config`; config.json salinan versi 8 (sumber: kalibrasi; alasan tercatat D72-G; riwayat config tercatat mekanisme `_commit`).
- Kontrak: bagian ambient pada `schema_contract.py` untuk versi >= 7 ditulis ulang ke bentuk cara baru (pola D27); bagian versi 5/6 tidak disentuh.
- Manifest: `deploy_tools.CODE_FILES` + `harness/run_w_tests.CODE_FILES` mengganti `ambient_strain.py` → `ambient_strain_v2.py`; `code_manifest.json` ditulis ulang (22 berkas) dan lolos pemeriksaan.
- Berkas berubah — baru: `ambient_strain_v2.py`, `arsip/ambient_strain_v1.py` (pindahan utuh modul lama), `docs/LAPORAN_GELOMBANG3.md`, `docs/SPEC_UI_GELOMBANG3.md`. Diubah: `backfill_history.py`, `build_snapshot.py`, `history_store.py` (tabel aditif `hr_unreadable`), `config_store.py`, `config.json` (v8), `schema_contract.py`, `tests_pipeline.py` (hanya tambahan T59–T64 + KELAS + registry), `deploy_tools.py`, `harness/run_w_tests.py`, `code_manifest.json`, `DECISIONS.md` (D67-G..D74-G), `CHANGELOG.md` (Entri 31-G), `agents/computation.md`, `agents/data-ingestion.md`, `graph/graph.yaml` (komentar), `history.db` salinan (isi ulang seri detak + tabel baru + simpanan mentah dari fetch baca-saja), `snapshot.json` salinan (regenerasi).
