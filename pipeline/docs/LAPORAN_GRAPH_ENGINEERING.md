# LAPORAN — Cadangan, Salinan & Graph Engineering untuk Gayuh BioLab

**Tanggal:** 2 Desember 2026 (WIB)
**Permintaan user:** "Cadangkan dan buat salinan space dan semua data untuk dibuat baru untuk project gayuh bio lab yang sama dengan menggunakan system graph engineering"
**Sumber konsep Graph Engineering:** `GRAPH_ENGINEERING_Execution_Guide_for_LLM.md` (diperlakukan sebagai referensi konsep — jenis node/edge, Uji Edge, anchor beku, verifikasi konteks bersih, isolasi sebelum paralel, keep/discard, Hukum Goodhart — disesuaikan ke sistem Gayuh BioLab yang sudah berjalan, sama seperti penerapan sebelumnya di WA Content Factory).

---

## 1. Kondisi asal yang diaudit (produksi, tidak diubah)

| Item | Fakta terverifikasi |
|---|---|
| Space asal | **Gayuh BioLab**, slug `gayuh-garmin-health-base`, space_id `54c0a7fd-afb2-46d7-95b9-94754a84d430` |
| Pipeline asal | `~/workspace/garmin_base/` (34 MB), portable via `GARMIN_HOME = folder file itu sendiri` |
| Database | `history.db` 1.863.680 byte, integrity **ok**, daily **62 hari (2026-10-01 s.d. 2026-12-01)**, activities **31** |
| Snapshot terbit | `snapshot.json` 485.942 byte, **schemaVersion 7**, asOf **2026-12-01T21:29:40+07:00**, SHA-256 `29bf972f…` |
| Config | versi **6**; kalibrasi beku: hrMaks **195**, hrOutlierBatas **200**, siang_standar_jam **7,0**, kebutuhanTidurJam **8** |
| Cron asal | Gayuh base: **06:30 / 12:30 / 21:30 WIB**; Garmin Health asli terpisah: 07:16 WIB |
| Aturan dibaca dulu | `DECISIONS.md` + `CHANGELOG.md` garmin_base (s.d. D57 / Entri 28, patch v0.10.2d CLOSED, tes pipeline 85/85) |
| Jendela aman | Pengerjaan 00:48–01:00 WIB — jauh dari jendela larangan D12 (±15 mnt dari cron) |

## 2. Cadangan (SELESAI, terverifikasi)

1. **Cadangan pipeline:** `~/workspace/garmin_base_backup_graph_pre/`
   - 867 file (di luar `__pycache__/*.pyc`, sesuai aturan DECISIONS)
   - Combined SHA-256: **`d7efc525cce622547462b4f2b1fa0f279a301ca62ee4a643e422180317631afa`** — sumber dan cadangan **IDENTIK**
   - `history.db` cadangan: SHA-256 `a21dc6c0…`, integrity ok, 62 hari, 31 aktivitas (sama persis dengan sumber)
   - `snapshot.json` cadangan: SHA-256 sama persis dengan sumber
2. **Bundel lengkap:** `~/workspace/gayuh_biolab_graph_backup_20261202/` + `MANIFEST.json`
   - Isi: backend (salinan pipeline di atas) + frontend (sumber Space: client/src, server/src, drizzle, space.json, package.json; tanpa node_modules/audits/.space-build/.harness-socket)
   - `app.db` Space disalin sebagai **file biner utuh** (757.760 byte, SHA-256 `c09d7349…`) **tanpa dibuka/di-query** — sesuai AGENTS.md Space
   - Dikecualikan jujur: node_modules (ter-regenerasi), folder audits Space, socket runtime .harness
3. **ZIP bundel:** `~/workspace/gayuh_biolab_graph_backup_20261202.zip`
   - **22.363.711 byte**, **10.877 file**, SHA-256 **`f3050408204f861850acd8dd1b900418306a486497d1ee53fd19bdab76267dec`**

Produksi **tidak ditulis sama sekali** selama pencadangan (baca-salin saja).

## 3. Salinan pipeline baru (SELESAI, terverifikasi)

- Folder baru: **`~/workspace/garmin_base_graph/`** — salinan penuh dari cadangan terverifikasi di atas
- `history.db` & `snapshot.json` di salinan: SHA-256 **identik** dengan produksi saat penyalinan; integrity ok; 62 hari
- `sync.lock` basi dari produksi **dihapus** di salinan (agar run pertamanya tidak terkunci palsu)
- Isolasi: pipeline menentukan `GARMIN_HOME` dari foldernya sendiri, jadi salinan ini membaca/menulis **hanya** foldernya sendiri. Tidak ada file tulis yang dibagi dengan produksi.
- DECISIONS/CHANGELOG di dalam salinan adalah salinan dokumen produksi s.d. D57/Entri 28; keputusan graph dicatat sebagai entri baru **khusus salinan** (lihat graph.yaml & laporan ini), produksi tidak ditambahi.

## 4. Graph Engineering yang diterapkan

File resmi: **`graph/graph.yaml`** di dalam `garmin_base_graph` (valid, terstruktur).

- **23 node:** cron-trigger & sync.py sebagai Router/Supervisor, garmin-fetch + raw-store + history-writer sebagai Executor berurutan, **7 modul hitung fan-out** (completeness, baselines, strain-recovery, ambient-strain, sports-summary, health/life, followup) yang terbukti hanya membaca history.db, build_snapshot sebagai **Synthesizer fan-in**, schema_contract & tests_pipeline sebagai **Anchor**, deploy-gate sebagai **Verifier**, Space + router AI 3-lapis + ai-chat + guardrails, **Human Gate** eksplisit, dan **Outer-Loop Supervisor** (Diagnostik + Muse antar-run).
- **27 edge:** data, gate (schema & tes menahan terbit), fan-out (history → 7 hitung), fan-in (7 hitung → snapshot), feedback terbatas (followup maks 4×; gate blokir maks 0 putaran — kandidat gagal dikarantina, bukan di-loop sampai lulus).
- **10 anchor beku (A1–A10):** history.db sumber tunggal (D1), kontrak schemaVersion 7, suite tes 85 + aturan T47/D57, kalibrasi config v6, kerahasiaan kredensial, prinsip 3 lapis, lantai faktual AI di semua mode, aturan tampilan (Indonesia/Asia-Jakarta/0 emoji), gerbang deploy + manifest + D12, Nilai Fakta Acuan hanya di Diagnostik.
- **7 keputusan tanpa-edge eksplisit**, termasuk: antar-modul hitung tidak ada edge; Space tidak menulis pipeline; AI tidak query history langsung (selalu lewat router deterministik).
- **5 temuan kesesuaian (GB-G01 s.d. GB-G05)** dicatat jujur di graph.yaml — terpenting: fan-out saat ini masih **logis/dokumenter** (runtime Python tetap serial di build_snapshot.py), dan gate masih satu proses dengan executor (mitigasi: gate hanya membaca artefak + anchor deterministik).

**Batas jujur:** graph ini adalah definisi + aturan yang mengikat salinan baru. Ia tidak mengklaim eksekusi paralel runtime — itu fase berikutnya dan butuh keputusan user, sama seperti batas jujur pada penerapan WA Content Factory.

## 5. Salinan Space baru — status

Space baru **belum dibangun** pada laporan tahap ini, menunggu **satu keputusan user** (nama & kebijakan cron mengikat hasil build dan tidak bisa ditebak):

- Usulan nama: **Gayuh BioLab Graph**, slug `gayuh-biolab-graph`
- Usulan isi: sama persis dengan Gayuh BioLab saat ini (dashboard, At a Glance, aktivitas detail, Tren, Jurnal, MCU/Lab, Tanya AI 3-lapis + guardrails, Diagnostik, Pengaturan), datanya diumpan dari pipeline salinan `garmin_base_graph` (snapshot yang sama), **ditambah** panel/tampilan graph di Diagnostik yang membaca `graph/graph.yaml` (node, edge, anchor, status gate)
- Usulan cron: **belum ada cron aktif** untuk salinan pada awalnya (manual/sync-on-open dulu), supaya tidak ada tarikan ganda ke Garmin API pada jam yang sama dengan produksi. Cron salinan (mis. digeser +20 menit: 06:50 / 12:50 / 21:50) baru diaktifkan atas persetujuan user.

Begitu user menyetujui (atau memilih varian lain), Space dibangun, lalu diverifikasi: angka dashboard salinan = snapshot asal (asOf yang sama), klik aktivitas, Diagnostik, dan Tanya AI — dan laporan ini diperbarui dengan hasil verifikasi itu.

## 6. Risiko & catatan

- Dua pipeline yang sama-sama aktif menarik API Garmin = risiko beban/kuota ganda dan dua snapshot yang bisa divergen. Karena itu cron salinan tidak diaktifkan diam-diam.
- Salinan mewarisi seluruh riwayat & kalibrasi produksi per 1 Des 21:30 WIB; data sesudah itu hanya masuk salinan bila sinkron salinan dijalankan.
- ZIP cadangan 22 MB memuat raw responses Garmin (data kesehatan pribadi user sendiri) — simpan sebagai berkas pribadi, jangan dibagikan publik.
