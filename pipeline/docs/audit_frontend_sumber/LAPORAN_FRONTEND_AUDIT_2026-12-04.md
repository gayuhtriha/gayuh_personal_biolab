MSG-GBG-20261204-030
DARI: frontend-qa-uiux (agen penjamin mutu tampilan) + ai-chat-guardrails (agen pagar keamanan chat) + verification-gate (agen gerbang verifikasi)
KE: user (lewat laporan agen induk)
JENIS: LEARNING_SHARE — laporan front end lengkap + salinan berkas sumber front end Space v41 untuk audit eksternal selesai disusun & terverifikasi; pencatatan pulang ronde (tanpa keputusan baru)
TOPIK: laporan-frontend-audit-salinan-sumber
PRIORITAS: normal
BUKTI: dokumen ini (docs/LAPORAN_FRONTEND_AUDIT_2026-12-04.md; 14 bagian + glosarium); inventaris sumber hidup ~/workspace/ts-spaces/gayuh-biolab-graph/ dari bukti berkas (bangun terakhir 2026-12-04T06:12:23Z menurut .space-build/manifest.json; bundel client/dist terbukti SHA-256 identik dengan .space-build); salinan docs/audit_frontend_sumber/ = 49 berkas / 9.087.353 byte dengan SHA-256 49/49 identik terhadap sumber + INVENTARIS_BERKAS.md; arsip docs/audit_frontend_sumber.zip; pemindaian rahasia atas seluruh salinan BERSIH dari nilai kredensial sungguhan (satu-satunya temuan mirip-kunci adalah literal boneka uji TEST-KEY-123 di kode tes AG); app.db TIDAK dibaca dan TIDAK disalin; DECISIONS.md terakhir D168-G dan CHANGELOG.md terakhir Entri 104-G pada pembacaan ulang tepat sebelum pencatatan.
TINDAK LANJUT: paket siap diaudit pihak luar; pencatatan pulang ronde ini = pesan ini + entri RUN_LOG laporan-frontend-audit-20261204 + Entri 105-G di CHANGELOG.md; TIDAK ada keputusan baru — DECISIONS.md tidak ditambah dan D168-G tetap terakhir; substrat diregenerasi lewat learning_cycle.py (indeks-pesan + all) sehingga buku besar menjadi 148 pesan dan RUN_LOG menjadi 89 run sesudah ronde.
BATAS TANGGAPAN: tidak ada — ronde tertutup

# Laporan Front End untuk Audit Eksternal — Space Gayuh BioLab Graph

**Tanggal keadaan yang didokumentasikan:** 4 Desember 2026
**Objek:** front end (tampilan web) Space **Gayuh BioLab Graph** — slug `gayuh-biolab-graph`, dalam catatan proyek disebut **Space v41** (versi bangun terakhir; lihat Bagian 2 soal penomoran versi)
**Sumber yang didokumentasikan:** pohon sumber hidup di `~/workspace/ts-spaces/gayuh-biolab-graph/`, bangun terakhir tercatat **2026-12-04T06:12:23Z** (13:12 WIB) menurut `.space-build/manifest.json`
**Dokumen pendamping:** `DOKUMENTASI_AUDIT_EKSTERNAL_SISTEM_2026-12-04.md` (dokumentasi seluruh sistem; laporan ini adalah pendalaman sisi front end-nya) dan `audit_frontend_sumber/INVENTARIS_BERKAS.md` (daftar berkas salinan beserta sidik SHA-256-nya)

> **Cara membaca laporan ini.** Laporan ini ditulis untuk auditor luar yang tidak memiliki konteks proyek sama sekali. Setiap istilah internal — kode keputusan (mis. D167-G), kode usulan (mis. SI-72), nama blok data, nama agen — dijelaskan maknanya dalam bahasa awam saat pertama kali muncul, dan diringkas kembali di Glosarium di akhir dokumen. Setiap klaim keadaan menyebut berkas sumbernya (jalur + nama berkas, kadang nomor baris) agar auditor dapat memeriksa ulang langsung ke salinan sumber yang disertakan dalam paket audit. Laporan ini merangkum dan menunjuk; ia tidak menyalin isi berkas secara utuh.

> **Satu peringatan isi paket.** Paket salinan sumber yang menyertai laporan ini memuat satu berkas yang berisi data kesehatan pribadi pengguna: `server/src/seedData.ts` (lihat Bagian 12.3). Perlakukan seluruh paket sebagai bahan pribadi.

---

## Daftar Isi

1. Ringkasan eksekutif
2. Tumpukan teknologi & cara bangun–kirim
3. Inventaris & peta berkas
4. Arsitektur klien–server
5. Struktur tab & komponen
6. Aliran data sisi klien & panel sinkron
7. Implementasi chat (Tanya AI)
8. Permukaan Logger Konteks
9. Desain visual & responsivitas
10. Temuan Lintasan Mode Pengguna yang tercatat
11. Suite tes Space (tes AG)
12. Keamanan sisi front end
13. Batas & kekurangan yang diketahui
14. Paket salinan & hasil verifikasinya
- Glosarium

---

## 1. Ringkasan eksekutif

Space Gayuh BioLab Graph adalah aplikasi web satu halaman (SPA, *single-page application*) berbahasa Indonesia yang menampilkan data kesehatan pribadi pengguna dari jam Garmin (langkah, tidur, detak jantung, HRV — variabilitas detak jantung, stres, Body Battery, aktivitas olahraga), hasil hitungan pipeline (program Python di luar Space yang menarik data Garmin dan menghitung semua angka), serta chat AI yang menjawab pertanyaan tentang data itu dengan pagar pemeriksa angka. Space ini adalah **salinan** dari aplikasi produksi Gayuh BioLab; seluruh pengembangan baru diuji di salinan ini.

Fakta bentuk yang paling penting untuk auditor:

- Hampir seluruh logika klien hidup di **satu berkas raksasa** `client/src/App.tsx` (752.311 byte, 13.095 baris) dan hampir seluruh logika server Space di **satu berkas raksasa** `server/src/actions.ts` (1.581.270 byte, 24.093 baris). Ini disengaja secara historis (fitur ditambah gelombang demi gelombang ke berkas yang sama) dan merupakan risiko keterpeliharaan yang dinyatakan terbuka di Bagian 13.
- Klien **tidak pernah menghitung angka kesehatan**. Klien hanya membaca snapshot (salinan data terhitung yang diterbitkan pipeline) lewat action server, lalu memformat & menampilkannya. Fungsi-fungsi `*View` di `App.tsx` adalah fungsi pemformat tampilan (view-model), bukan penghitung statistik.
- Ada **dua jalur chat**: jalur bawaan terkelola (pertanyaan dijawab AI bawaan platform lewat action server `askAi`) dan jalur **Direct Gemini** (peramban pengguna mengirim konteks yang sama langsung ke Google Gemini memakai kunci API milik pengguna sendiri yang disimpan di localStorage peramban). Keduanya memakai instruksi sistem dan bundel konteks yang sama dari server; jawaban dari kedua jalur melewati pagar yang sama sebatas yang ditegakkan server (Bagian 7).
- Fitur terbaru yang terdokumentasi di sini adalah **Logger Konteks Persepsi** (usulan SI-72, keputusan pengguna D167-G): pengguna bercerita konteks hari (mis. "radang tenggorokan", "perjalanan darat 6 jam") di chat; AI menyaring & mengklasifikasikannya menjadi catatan terstruktur yang disimpan sebagai **permintaan** di Space dan dieksekusi agen pada sinkron berikutnya ke tabel `life_events` pipeline. Front end-nya berupa dua kartu di tab chat + baris ketuk-cepat di tab Jurnal (Bagian 8).

## 2. Tumpukan teknologi & cara bangun–kirim

### 2.1 Tumpukan (dari `package.json` sumber)

| Lapisan | Teknologi | Versi / keterangan |
|---|---|---|
| Bahasa | TypeScript | 5.6.3 (`tsconfig.base.json`, mode ketat; `verbatimModuleSyntax` aktif) |
| Runtime & pengelola paket | Bun | `bun@1.3.10` (`packageManager` di `package.json`) |
| Kerangka UI | React + React DOM | 19.2.5 |
| Ambil-data klien | @tanstack/react-query | 5.100.10, memakai QueryClient bersama dari SDK |
| Grafik | Recharts | 2.15.3 |
| Ikon | lucide-react | ^1.84.0 |
| Validasi skema | Zod | 4.4.3 (semua request/response action divalidasi skema Zod) |
| ORM / basis data Space | drizzle-orm | 0.45.2 di atas SQLite (berkas `app.db` milik Space) |
| CSS | Tailwind CSS | 4.1.13 + `tailwindcss-safe-area` 1.3.0 (penjaga area aman layar berponi) |
| SDK platform | `@hatch/space-sdk` | berkas lokal `file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz` — bukan dari registry publik |
| Huruf | Barlow + Barlow Condensed | dimuat dari Google Fonts lewat `@import` di `client/src/theme.css` (ketergantungan jaringan luar; lihat Bagian 13) |

### 2.2 Konfigurasi Space (`space.json`)

- `entry`: `client/dist/index.html` — titik masuk yang dilayani platform adalah hasil bangun klien, bukan sumber mentah.
- `runtime`: `typescript`; `platformVersion`: 31 — **ini versi platform Space, bukan versi aplikasi**. Sebutan "v41" berasal dari penomoran bangun artifact di catatan proyek (ronde bangun Logger, keputusan D167-G, mencatat "Space v41"); angka 41 **tidak** muncul sebagai konstanta di dalam sumber (lihat Bagian 13).
- `targets`: `mobile`, `desktop`, `widget`.
- `widgets`: satu widget bernama **"Garmin Hari Ini"** (id `default`, `refreshMinutes` 60) — dirender oleh `client/src/Widget.tsx` bila host membuka tampilan widget (`#hatch_view=widget`).
- `managedCronJobs`: kosong — Space ini tidak menjalankan jadwal otomatis apa pun; sinkron data hanya dipicu manual (Bagian 6).

### 2.3 Cara bangun & kirim

- Pembangunan & pengiriman Space **hanya** lewat perkakas artifact platform (ditegaskan di `AGENTS.md` di akar pohon sumber: dilarang mengedit bundel hasil bangun dengan tangan dan dilarang menjalankan `bun run build` untuk menerbitkan — keduanya tidak menerbitkan apa pun).
- Skrip bangun di `package.json` (`build:server` membundel `server/src/actions.ts` dengan `bun build --target=bun`; `build:client` menjalankan `client/build.mjs` yang menyerahkan pembundelan ke SDK lewat `buildClient()`) adalah jalur yang dipakai perkakas artifact, bukan jalur penerbitan manual.
- Bukti identitas bundel: berkas hasil bangun di `client/dist/assets/` (JS 1.173.208 byte; CSS 44.863 byte) memiliki **SHA-256 identik** dengan bundel di area penyiapan bangun `.space-build/assets/` (diperiksa ronde ini) — jadi `client/dist/` yang disalin dalam paket audit adalah persis bundel yang disiapkan untuk dilayani. Manifes bangun `.space-build/manifest.json` mencatat `built_at` 2026-12-04T06:12:23Z dan `content_sha256` `50dc6be2…` untuk keseluruhan paket bangun.
- Ada pula hasil bangun varian satu-berkas `client/dist-cvm/index.html` (1.759.794 byte, waktu bangun sama). Peran varian "cvm" ini **tidak dijelaskan** di berkas sumber yang dibaca ronde ini — dinyatakan sebagai celah dokumentasi di Bagian 13.

## 3. Inventaris & peta berkas

Salinan audit memuat **49 berkas** (total 9.087.353 byte) — daftar lengkap beserta ukuran & SHA-256 per berkas ada di `INVENTARIS_BERKAS.md` dalam paket yang sama. Peta perannya:

### 3.1 Berkas akar

| Berkas | Ukuran | Peran |
|---|---:|---|
| `space.json` | 358 | Konfigurasi Space (slug, entry, target, widget) — Bagian 2.2 |
| `package.json` | 983 | Dependensi & skrip bangun — Bagian 2.1 |
| `bun.lock` | 19.511 | Kunci versi dependensi Bun (agar `node_modules` dapat dibangun ulang persis) |
| `bunfig.toml` | 497 | Konfigurasi Bun |
| `tsconfig.base.json` | 635 | Konfigurasi TypeScript bersama klien & server |
| `AGENTS.md` | 1.068 | Aturan kerja di dalam pohon sumber (hanya lewat perkakas artifact; data Space di `app.db`) |
| `DATA-PLAN.md` | 194.022 | Dokumen hidup desain & QA front end: catatan per gelombang fitur, keputusan tampilan, bukti uji — termasuk bagian Logger (baris 498) dan rekonsiliasi tes AG |
| `icon.webp` | 28.654 | Ikon Space |
| `.xmds-icon` | 9 | Penanda ikon platform |

### 3.2 Klien (`client/`)

| Berkas | Ukuran | Peran |
|---|---:|---|
| `src/App.tsx` | 752.311 | **Seluruh aplikasi**: 5 tab, ±150 fungsi view-model pemformat tampilan, semua komponen kartu, panel sinkron, chat, logger, jurnal, pengaturan, diagnostik (13.095 baris) |
| `src/Widget.tsx` | 4.543 | Tampilan widget "Garmin Hari Ini" (varian kecil & sedang; hanya-baca dari action `getDashboard`) |
| `src/graphData.ts` | 48.439 | Salinan statis data Graph Engineering (graph versi 1.1: node, edge, jangkar) yang dikonversi dari `graph.yaml` + `agents.json` pipeline untuk tampilan graph di dalam aplikasi; kepala berkas melarang edit manual — dibuat ulang dari sumbernya bila graph berubah |
| `src/theme.css` | 10.380 | Sistem desain Glass/OLED (Bagian 9): token warna, tangga huruf, latar pendar, gerak |
| `src/api.ts` | 935 | Klien RPC bertipe: proxy `createActionClient` dari SDK yang POST `{action, args}` ke `./actions`; tipe diimpor **type-only** dari `server/src/actions.ts` sehingga bundel klien tidak pernah menarik runtime server |
| `src/main.tsx` | 1.466 | Titik masuk: memasang QueryClientProvider SDK, memilih render `App` atau `Widget` menurut fragmen URL |
| `src/spaceTarget.ts` | 2.955 | Membaca fragmen URL host (`hatch_target`, `hatch_view`, `hatch_widget`, `hatch_size`) dan mencapnya ke atribut `data-*` elemen `<html>` untuk CSS |
| `src/globals.d.ts` | 24 | Deklarasi tipe global sebaris |
| `index.html` | 648 | Kerangka HTML: `lang="en"`, meta viewport `viewport-fit=cover`, `color-scheme: dark`, judul "Gayuh BioLab Graph" |
| `build.mjs` | 361 | Penyerahan pembundelan klien ke SDK |
| `tsconfig.json` | 430 | Konfigurasi TypeScript klien |
| `dist/index.html` + `dist/assets/*` | 742 + 1.173.208 + 44.863 | Hasil bangun klien yang dilayani platform (identik dengan `.space-build/`) |
| `dist-cvm/index.html` | 1.759.794 | Hasil bangun varian satu-berkas (peran tidak terdokumentasi di sumber; Bagian 13) |

### 3.3 Server Space (`server/`)

Server Space adalah bagian dari front end dalam arti luas: ia adalah satu-satunya jalan klien membaca data & meminta tindakan. Ia berjalan di sandbox platform; akses berkas workspace hanya lewat fungsi *privileged* (berizin khusus) yang berjalan di host.

| Berkas | Ukuran | Peran |
|---|---:|---|
| `src/actions.ts` | 1.581.270 | **Seluruh logika server**: 42 action RPC (Bagian 4.2), pembangun konteks chat, pemeriksa jawaban chat, protokol logger, mesin sweep run sinkron, dan definisi suite tes AG (Bagian 11) — 24.093 baris |
| `src/privileged.ts` | 9.202 | Empat kontrak fungsi privileged berdaftar-putih (Bagian 4.3) |
| `src/schema.ts` | 7.092 | Skema basis data Space: 10 tabel SQLite (Bagian 4.4) |
| `src/seedData.ts` | 766.819 | Snapshot terverifikasi pipeline bertanggal 2026-12-02 yang ditanam sebagai data awal Space (16 baris; hampir seluruhnya satu literal string raksasa) — **memuat data kesehatan pribadi** (Bagian 12.3) |
| `.generated/privileged.contract.ts` | 2.730 | Kontrak privileged hasil bangun (digenerasi dari `privileged.ts`) |
| `tsconfig.json` | 343 | Konfigurasi TypeScript server |
| `dist/*` (6 berkas) | 2.666.122 total | Hasil bangun server: `actions.js` (2.257.903), `privileged.js` (174.628), `privileged-contracts.js` (170.026) + tiga berkas meta JSON |

### 3.4 Migrasi basis data (`drizzle/`)

12 berkas migrasi SQL (`0001_initial.sql` s.d. `0012_add_chat_jejak_column.sql`) + `meta/_journal.json` — riwayat evolusi skema `app.db` dari tabel awal sampai kolom jejak chat. Migrasi adalah catatan sejarah skema; skema berlaku dibaca dari `server/src/schema.ts`.

### 3.5 Yang tidak disalin

`app.db` (basis data Space — data pengguna; **tidak dibaca dan tidak disalin** ronde ini), `blobs/` (gumpalan data Space), `node_modules/` (pustaka pihak ketiga, dapat dibangun ulang dari `bun.lock`), `audits/` + `.harness/` + `.bun-cache/` (artefak kerja alat bangun/audit — `audits/` saja 118 MB riwayat run audit), `.space-build*` (area penyiapan bangun; bundelnya terbukti identik dengan `client/dist/`), dan dua berkas `.tsbuildinfo` (cache kompilator). Alasan per kelompok juga tertulis di `INVENTARIS_BERKAS.md`.

---

## 4. Arsitektur klien–server

### 4.1 Pola umum

Klien React berbicara ke server Space hanya lewat **RPC bertipe** (panggilan prosedur jarak jauh): `client/src/api.ts` membuat proxy dari SDK (`createActionClient<typeof Actions>()`) yang mengirim POST `{action, args}` ke endpoint `./actions`; server mengeksekusi action yang diminta, memvalidasi request & response dengan skema Zod, dan mengembalikan JSON. Tipe TypeScript klien diimpor dari berkas server yang sama (`import type { Actions }`) — tanpa codegen — dan karena impornya type-only, bundel klien terbukti tidak membawa runtime server (komentar di `api.ts`; ditegakkan oleh `verbatimModuleSyntax`).

Konsekuensi audit yang penting: **tidak ada URL berkas bebas dan tidak ada query basis data dari klien.** Setiap hal yang dapat dilakukan UI adalah salah satu dari 42 action bernama di bawah; setiap bacaan berkas workspace oleh server harus melewati fungsi privileged berdaftar-putih (Bagian 4.3).

### 4.2 Ke-42 action (dari registri `Actions` di `server/src/actions.ts`, baris 21842 dst.)

Dikelompokkan menurut fungsi (nama action persis seperti di sumber):

- **Baca data utama:** `getDashboard` (satu-satunya pintu data tampilan: meta snapshot, 14 hari terakhir, aktivitas, dan semua blok terhitung pipeline — baselines, pola, konteks hidup, lifeEvents, healthRecords, aiGuardrails, keadaan gerbang terakhir, status permintaan yang menunggu), `getSyncStatus` (membaca `sync_status.json` pipeline **langsung** lewat privileged untuk panel sinkron live), `getActivitySeries` (seri grafik per aktivitas, diverifikasi SHA-256 terhadap referensi snapshot), `getLaporanPdfUnduhan` (tiga PDF laporan pipeline sebagai unduhan nyata), `getDiagnostics` (keadaan Diagnostik + hasil tes tersimpan), `getChatHistory`, `getHistoryResult`.
- **Simpan snapshot dari pipeline (jalur referensi):** `saveSnapshotByRef` (menyimpan snapshot **dari referensi berkas**, bukan dari isi yang dikirim pemanggil — Bagian 6.2), `savePipelineTestsByRef`, `saveBlockedRunTests`, `savePipelineTests`, `seedInitialSnapshot` (penanaman awal dari `seedData.ts`).
- **Jalankan sinkron (meminta agen):** `refreshFromGarmin` (tombol Perbarui), `resyncRecentDays` (sinkron ulang N hari), `muatHasilSinkron` (memuat hasil sinkron yang sudah terbit tetapi belum termuat), `finishRun` (menutup catatan run). Action-action ini **tidak menjalankan apa pun sendiri** — ia mencatat run dan meminta agen (Muse) menjalankannya; lihat Bagian 6.3.
- **Konfirmasi kelengkapan & kalibrasi (meminta agen):** `answerConfirmation`, `undoConfirmation`, `applyCalibration`, `rejectCalibration`, `rollbackCalibration`, `acceptRecordDrop`.
- **Pengaturan:** `saveFreshnessSettings`, `saveSettings`, `resetSettings`, `markSettingsRequest` (perubahan pengaturan dicatat sebagai permintaan; agen menerapkannya ke config pipeline lewat CLI resmi pada sinkron berikutnya — agen tidak pernah mengedit `config.json` langsung), `setKeyExpiryDate`.
- **Jurnal / Logger (pola permintaan):** `markLifeEventRequest` (mencatat permintaan tambah/ubah/hapus catatan konteks), `resolveLifeEventRequest` (menandai hasil eksekusi agen), `markHealthRecordRequest`, `resolveHealthRecordRequest`, `draftLabRecords` (draf catatan lab dari chat, wajib konfirmasi).
- **Chat:** `askAi` (jalur bawaan), `getGeminiChatBundle` (menyiapkan bundel untuk jalur Direct), `saveDirectChatExchange` (menyimpan pertukaran jalur Direct ke riwayat), `clearChat` (menghapus riwayat chat), `queryHistory`, `answerFromHistory` (jawaban dari hasil kueri riwayat tersimpan — jembatan Lapisan 3, Bagian 7.4).
- **Tes:** `runSpaceTests` (menjalankan suite AG), `rerunPipelineTests` (meminta agen menjalankan ulang tes pipeline), `reportClientError` (klien melaporkan galat tampil ke Diagnostik).

### 4.3 Fungsi privileged (host) — `server/src/privileged.ts`

Action biasa berjalan di sandbox tanpa akses berkas. Empat kontrak privileged berjalan di host lewat `ctx.executePrivileged`, semuanya **berdaftar-putih** (tidak ada jalur berkas bebas dari pemanggil):

| Kontrak | Isi | Pengaman |
|---|---|---|
| `readGarminFile` | Membaca satu dari 5 berkas pipeline: `snapshot.json`, `sync_status.json`, `chat_context.json`, `tests_payload.json`, `tanda_terima_muat.json` | Pemanggil hanya mengirim enum nama logis; jalur fisik dikunci di handler; mengembalikan isi + byte + SHA-256 |
| `readActivitySeries` | Membaca `seri_aktivitas/<id>.json` di rumah pipeline | ID divalidasi regex digit saja (`^\d{1,20}$`) — tidak ada traversal jalur |
| `readReportPdf` | Membaca satu dari 3 PDF laporan contoh pipeline sebagai base64 | Enum format (`mingguan`/`bulanan`/`dokter`) menunjuk berkas tetap bertanggal 2026-12-03 |
| `writeLoadReceipt` | Menulis `tanda_terima_muat.json` ke rumah pipeline | Isi kontrak dikunci handler: `{syncId, snapshotSha256, dimuatPada, sumber: "saveSnapshotByRef"}` — pemanggil tidak dapat mengarang asal tanda terima; penulisan atomik (berkas sementara + rename) |

Komentar di kepala `privileged.ts` menegaskan: tidak ada kredensial apa pun yang melewati jalur ini (snapshot & status sinkron tidak memuat kunci/token — ditegakkan tes pipeline K01 di sisi pipeline).

### 4.4 Skema basis data Space (`server/src/schema.ts`)

10 tabel SQLite di `app.db`: `daily_health` (baris harian), `at_a_glance` (ringkasan sekilas), `activities` + `activity_details` (aktivitas & detailnya), `snapshot_meta` (meta snapshot tersimpan), `insights` (blok wawasan), `layers` (blok lapisan konteks chat), `history_queries` (hasil kueri riwayat Lapisan 3), `diagnostics` (catatan run, gerbang, saveRecords, hasil tes), `chat_messages` (riwayat chat, termasuk kolom asal & jejak dari migrasi 0011–0012). Permintaan Jurnal/Logger/Pengaturan/Catatan Medis disimpan sebagai catatan di tabel yang ada (status permintaannya terbaca lewat `getDashboard`/`getDiagnostics`), bukan tabel terpisah per jenis.

## 5. Struktur tab & komponen

Navigasi bawah aplikasi mempunyai **5 tab** (definisi di `client/src/App.tsx` baris 2486–2490):

| Tab | Isi utama (dari sumber) |
|---|---|
| **Dashboard** | Kartu hari ini/terakhir, grid metrik sekilas (detak, tidur, HRV, stres, Body Battery, langkah), kartu-kartu blok terhitung pipeline (kesiapan, beban latihan, pelatih tidur, brief malam, pola wawasan, pita HRV, utang tidur, radar anomali, strain, dsb. — masing-masing satu fungsi view-model `*View` + komponen kartu), baris saran Konteks Hidup (Bagian 8.3), panel laporan sinkron + tombol Perbarui + tombol "Muat hasil", kartu unduh Laporan PDF |
| **Tren & Aktivitas** | Grafik tren (Recharts) dengan jendela waktu, daftar aktivitas, halaman detail aktivitas (seri detak/pace/elevasi dari `getActivitySeries`, analisis pasca-olahraga), penanda Jurnal per tanggal pada tooltip grafik |
| **Tanya AI** | Chat AI (Bagian 7) dengan **Card Penjelas Logger** dan **Card Memori Logger** di atas panel chat (Bagian 8), lencana jalur jawaban, tombol catat lab |
| **Jurnal** | Formulir & daftar Jurnal kejadian hidup (`life_events`): baris ketuk-cepat 13 preset + pemilih perasaan pagi 1–5 (Bagian 8.3), panel Catatan Medis (rekam MCU/lab, pola permintaan dengan konfirmasi wajib) |
| **Lainnya** | Rekor (terbaik/terburuk), Pengaturan (ambang kesegaran, pengaturan chat Direct Gemini, tanggal kedaluwarsa kunci), **Diagnostik** (bagian "Diagnostik dan tes regresi": keadaan gerbang, catatan run, saveRecords, hasil tes pipeline & tes AG dengan tombol jalankan), dan bagian "Arti istilah" (glosarium di dalam aplikasi) + tampilan data Graph dari `graphData.ts` |

Ciri struktur yang perlu diketahui auditor: komponen dan view-model **tidak** dipisah per berkas — semuanya berada di `App.tsx`. Pola yang konsisten di seluruh berkas: untuk setiap blok data pipeline ada sepasang fungsi — `xxxView(block)` (fungsi murni pengubah blok JSON snapshot menjadi model tampilan berbahasa awam, termasuk label, nada warna, dan teks penjelasan) dan komponen React penampilnya. Karena fungsi view murni dan terpisah dari render, sebagian besar logika tampilan dapat diuji tanpa peramban — dan memang diuji sebagian oleh tes AG (Bagian 11).

Aturan tampilan yang ditegakkan di lapisan view (terbaca dari nama & isi fungsi): format angka Indonesia (`id-ID`), tanggal Indonesia, label status diterjemahkan ke bahasa awam (mis. `hrvStatusLabel`, `bahasaAwamTeks` — penjelasan istilah teknis), dan kartu tidak dirender sama sekali bila blok datanya belum ada di snapshot (pola "null → kartu disembunyikan", mis. blok pola wawasan pada snapshot lama).

## 6. Aliran data sisi klien & panel sinkron

### 6.1 Baca: dari snapshot ke layar

1. Pipeline Python (di luar Space) menerbitkan `snapshot.json` + `sync_status.json` + berkas pendamping di `~/workspace/garmin_base_graph/`.
2. Snapshot **dimuat** ke Space lewat jalur referensi (Bagian 6.2) dan disimpan terurai ke tabel-tabel `app.db`.
3. Klien memanggil `getDashboard` (React Query, queryKey `dashboard`) dan menerima satu muatan besar berisi meta + 14 hari + semua blok terhitung + keadaan gerbang + status permintaan. Tab lain memakai action khusus (`getActivitySeries`, `getSyncStatus`, `getChatHistory`, dst.).
4. Semua angka yang tampil adalah angka snapshot apa adanya; klien hanya memformat (satuan, desimal Indonesia, label awam).

### 6.2 Muat & tanda terima (jalur referensi)

`saveSnapshotByRef` adalah jantung kepercayaan muat, dan rancangannya tidak biasa — sengaja dibuat agar agen perantara tidak dapat menyelipkan isi:

- Pemanggil (agen) **hanya mengirim `syncId`** (+ `runId` opsional). Tidak ada hash/ukuran/isi dari pemanggil.
- Action membaca **sendiri** ekspektasi resmi (syncId acuan, `snapshotSha256`, `snapshotBytes`) dari `sync_status.json` lewat `readGarminFile`, memverifikasi syncId pemanggil sama dengan acuan (beda → **ditolak**, snapshot lama utuh, penolakan dicatat), lalu membaca `snapshot.json`, menghitung SHA-256 atas byte-nya, dan hanya menyimpan bila hash **dan** ukuran cocok persis.
- Simpan juga memangkas baris basi di luar jendela snapshot dalam satu batch transaksional dan memverifikasi himpunan kunci tersimpan == muatan; gagal → ditolak dengan data lama utuh.
- Bila `runId` diberikan, berlaku *fencing* (pagar run, keputusan D24.3): run harus ada, masih berjalan, dan tidak ditandai gagal oleh sweep; selain itu ditolak.
- Simpan yang **berhasil** menulis **tanda terima muat** `tanda_terima_muat.json` ke rumah pipeline lewat `writeLoadReceipt` (Bagian 4.3) — bukti termuat yang dibaca cek-substrat pipeline; simpan yang ditolak tidak pernah menulis tanda terima. Inilah mekanisme yang menutup insiden muat #63 (E-21 di registri kesalahan proyek): sejak saat itu, "terbit tetapi belum termuat" adalah keadaan yang terdeteksi otomatis, bukan dugaan.

### 6.3 Sinkron: Space meminta, agen menjalankan

Space tidak dapat menjalankan program sendiri. Tombol **Perbarui** memanggil `refreshFromGarmin`, yang mencatat satu *run* sinkron (single-flight: bila sudah ada run berjalan, run itu yang dipakai) dan meminta agen menjalankannya. Agen menjalankan `sync.py` pipeline, lalu memuat hasilnya lewat `saveSnapshotByRef` dengan fencing run. Membuka aplikasi menjalankan *sweep* (pembersihan run basi) di `getDashboard` — sweep itu juga **memuat otomatis** hasil sinkron yang sudah terbit tetapi belum termuat (pemulih insiden #63), tetapi **tidak pernah memulai sinkron baru**: kedua pemicu sinkron otomatis saat aplikasi dibuka (data basi & susulan pagi) **dimatikan** atas keputusan pengguna 2026-12-03 07:12 (keputusan proyek D131-G) lewat flag di kode; mekanismenya dipertahankan utuh (keputusan murninya tetap dihitung) agar dapat dihidupkan lagi hanya lewat keputusan pengguna baru.

### 6.4 Panel status sinkron & banner blokir

Panel di Dashboard dirender dari view-model `syncHeaderStatusView` (`App.tsx` ±baris 3022–3316) yang menggabungkan dua sumber: catatan gerbang tersimpan (`lastGate` dari `getDashboard`) dan status live (`getSyncStatus` membaca `sync_status.json` langsung). Tiga kata hasil yang mungkin tampil persis: **BERHASIL** / **LULUS DENGAN PERINGATAN** / **GAGAL — TERBLOKIR**, dilengkapi waktu selesai, nomor sinkron, hitungan hari baru/berubah, durasi, dan — pada keadaan blokir — alasan tingkat atas dari gerbang (contoh nyata yang dilihat pengguna 2026-12-04 16:28: "Kode produksi berubah di luar deploy (manifest D24): sync.py berubah di luar deploy; tests_pipeline.py berubah di luar deploy"). Selama data yang tampil adalah snapshot lama karena sinkron tertahan, banner menyatakan itu terus terang ("Data di bawah adalah snapshot terakhir yang lulus gerbang"). Bila sinkron terbit belum termuat, panel menawarkan tombol **"Muat hasil sinkron #N"** (action `muatHasilSinkron`).

## 7. Implementasi chat (Tanya AI)

### 7.1 Dua jalur, satu bundel konteks

| | Jalur bawaan (terkelola) | Jalur Direct Gemini |
|---|---|---|
| Action | `askAi` | `getGeminiChatBundle` → klien memanggil Google → `saveDirectChatExchange` |
| Siapa menjawab | AI bawaan platform Muse, dipanggil server Space | Model Gemini yang dipilih pengguna, dipanggil **langsung dari peramban** (streaming kata demi kata, `streamGenerateContent?alt=sse`) |
| Kunci API | Tidak ada kunci pengguna | Kunci Gemini **milik pengguna sendiri**, hanya di localStorage peramban (Bagian 12.1) |
| Konteks & instruksi | Dirakit server: `buildAiChatContext` + instruksi sistem `aiGuardrails` | Bundel yang **sama** disiapkan server, dikirim klien ke Google |
| Penanda di UI | Lencana jalur "via jalur bawaan" | Lencana jalur "via Direct Gemini" (+ model & tingkat berpikir) |
| Kegagalan | — | Otomatis jatuh ke jalur bawaan **dengan pemberitahuan** dan penanda jawaban berubah |

Pilihan model Direct yang ditawarkan UI (konstanta di `App.tsx` ±baris 7392–7400): `gemini-4-hydrogen` (bawaan), `gemini-4-neon`, `gemini-4-carbon`, `gemini-4-argon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, plus isian model kustom bebas. Tingkat berpikir: low/medium/high (untuk seri gemini-4 dikirim sebagai `thinkingLevel`; seri gemini-3 sebagai `thinkingBudget` 512/2048/8192). Ada pula saklar pencarian web Google adaptif untuk jalur Direct. Auditor perlu tahu: **id model adalah string yang diteruskan apa adanya ke Google** — aplikasi tidak memvalidasi keberadaan model; id yang salah akan gagal di sisi Google dan memicu jatuh ke jalur bawaan.

Pengaman host jalur Direct (temuan audit 2026-12-02, dikunci di kode `App.tsx` ±baris 7490–7502): URL dasar Direct adalah isian bebas di Pengaturan, tetapi sebelum mengirim, klien memeriksa `geminiDirectHostAllowed` — host **harus persis** `generativelanguage.googleapis.com`; bila bukan, jalur Direct tidak mengirim apa pun ke sana dan jatuh ke jalur bawaan dengan pemberitahuan. Kunci pengguna dan konteks kesehatan tidak pernah boleh pergi ke host selain Google resmi.

### 7.2 Konteks yang dikirim ke model

`buildAiChatContext` (fungsi murni di `server/src/actions.ts` ±baris 6263) merakit konteks dari snapshot tersimpan + baris basis data: ringkasan hari terakhir, agregat 7 hari yang **dihitung dari baris harian di server** (tidak ada seri intraday yang ikut tersalin), blok-blok terhitung, dan — argumen opsional `userPrompt` menjalankan `extractQueryEvidence` — bukti yang cocok dengan pertanyaan menjadi kunci pertama objek konteks (pemilihan konteks per pertanyaan; di sisi pipeline ini berpasangan dengan anggaran konteks ±8.000 token dan penegakan gagal-tertutup yang didokumentasikan di dokumen audit sistem). Lapisan ingatan konteks Logger (Bagian 8.4) ikut dalam rakitan ini dalam bentuk **terstruktur saja**.

### 7.3 Pagar jawaban

Instruksi sistem chat berasal dari blok `aiGuardrails` snapshot (aturan lantai fakta proyek: angka hanya dari konteks terhitung, "belum tercatat" bila data kosong, tanpa diagnosis medis). Di server ada pemeriksa jawaban chat — konstanta versinya di sumber Space tertulis `CEK_VERSI_PEMERIKSA = "cek-angka v1"` (`server/src/actions.ts` baris 11610). **Catatan auditor:** penamaan versi ini berbeda dari penamaan pemeriksa di sisi pipeline yang dalam catatan proyek disebut cek-angka v3 (dengan registri sitasi terverifikasi); apakah label "v1" di Space menunjuk generasi pemeriksa yang sama atau port yang lebih lama adalah pertanyaan audit yang sah — dinyatakan terbuka di sini, bukan dijawab dengan tebakan. Riwayat chat disimpan di tabel `chat_messages` (dengan kolom asal — bawaan/Direct — dan kolom jejak), dibaca lewat `getChatHistory`.

### 7.4 Reset chat & jembatan riwayat

Tombol reset chat memanggil `clearChat`, yang menghapus **riwayat percakapan saja** (tabel `chat_messages`). Ia tidak menyentuh simpanan Logger, Jurnal, atau data snapshot — pemisahan ini dibuktikan ujung-ke-ujung pada skenario penerimaan (b) ronde bangun Logger: sesudah reset, riwayat chat kosong total sedangkan entri logger terverifikasi tetap utuh di simpanannya. Untuk pertanyaan tentang tanggal di luar jendela 14 hari, chat memakai jembatan Lapisan 3: `queryHistory` meminta kueri ke basis data riwayat pipeline (lewat agen), hasilnya disimpan (`saveHistoryResult`) dan dijawab dari hasil tersimpan itu (`answerFromHistory`, `getHistoryResult`) — angka lama tetap berasal dari hitungan kode, bukan ingatan model.

## 8. Permukaan Logger Konteks

Logger Konteks Persepsi (SI-72, keputusan pengguna D167-G, dibangun 2026-12-04; rancangan riset & bukti pengukuran mutu ekstraksinya ada di dokumen proyek `docs/research/RISET_LOGGER_KONTEKS_CHAT_2026-12-04.md` dan ronde SI-73) adalah fitur di mana pengguna **bercerita** konteks hari dalam bahasa sehari-hari di chat, dan sistem menyimpannya sebagai catatan terstruktur. Peran AI di sini persis satu: **penyaring & penterjemah pendamping** — mengklasifikasikan cerita ke kelas konteks yang tepat untuk mesin. AI tidak menghitung pengaruh, tidak menyatakan sebab, dan tidak memutuskan apa pun; pengaruh konteks ke data dihitung kode dan dihakimi gerbang statistik pipeline.

### 8.1 Alur & jenjang konfirmasi (sisi front end)

1. Pengguna bercerita di chat (jalur bawaan — lihat 8.5). Server mengklasifikasikan cerita memakai pemetaan kelas→preset yang **dicerminkan** di klien (`LOGGER_KELAS_KE_PRESET`, `App.tsx` baris 3443; salinan dari taksonomi pipeline `logger_konteks.py`) ke 13 preset `life_events` config v9.
2. **Jenjang 1 — konfirmasi eksplisit selalu:** kelas gejala badan & obat/suplemen. Usulan tampil sebagai kartu konfirmasi; pengguna menyetujui atau membatalkan. Sumber sahnya tercatat sebagai `chat_logger_terkonfirmasi`. Bila dibatalkan, **tidak ada yang tersimpan** (penolakan tercatat sebagai bahan kalibrasi).
3. **Jenjang 2 — terima langsung:** kelas deskriptif (perjalanan, kerja larut, dst.). Catatan langsung tercatat dengan struk yang selalu terlihat; sumber `chat_logger_terima_langsung`.
4. Teks samar memicu **maksimal satu pertanyaan** klarifikasi; tidak ada yang disimpan sebelum jelas.
5. Durasi **dihitung kode** dari jam mulai/selesai yang disebut pengguna (`hitungDurasiMenitLogger` di klien; fungsi padanannya di pipeline yang berwenang), intensitas disimpan persis dengan kata pengguna (tidak pernah diangkakan model), teks asli disimpan utuh di sisi pipeline.

Server menegakkan himpunan sumber sah (`LOGGER_SUMBER_SAH` di `actions.ts` baris 8033: `jurnal-space`, `chat_logger_terkonfirmasi`, `chat_logger_terima_langsung`, `ketuk_satu`) — permintaan dari sumber di luar himpunan itu tidak sah.

### 8.2 Dua kartu di tab Tanya AI

Dirender di atas panel chat (varian halaman; `App.tsx` baris 8255–8256):

- **Card Penjelas Logger** (`LoggerPenjelasCard`, baris 7768): kartu ramping sesuai aturan tampilan proyek — judul + satu baris ringkas + 3 poin kunci, rincian di expander. Isinya menjelaskan chat ini juga berperan sebagai pencatat aktivitas, cara kerjanya, kalimat jendela koreksi (persis: "Kamu bisa mengubah atau menghapus catatan dalam 2 hari pertama, atau sebelum catatan itu ikut terbaca pada sinkron berikutnya. Sesudah itu tetap bisa diubah atau dihapus, tetapi perubahannya berlaku mulai sinkron berikutnya."), dan kalimat privasi (teks cerita tidak keluar mesin).
- **Card Memori Logger** (`LoggerMemoriCard`, baris 7799): ingatan singkat catatan yang **sudah tercatat & terverifikasi** — paling banyak 8 entri terbaru (`loggerMemoriView`, baris 3540), hanya medan terstruktur (tanggal, label, jam, durasi terhitung, penanda jendela). Per entri ada tombol **Ubah** (formulir label/jam mulai/jam selesai) dan **Hapus** — keduanya berjalan lewat `markLifeEventRequest`, jalur yang sama dengan chat. Entri yang sudah terbaca sinkron membawa penanda persis "sudah terbaca sinkron — perubahan berlaku sinkron berikutnya". Keadaan kosong ditampilkan jujur ("Belum ada catatan konteks") — dengan catatan UX di Bagian 10.

### 8.3 Pintu ketuk-cepat (SI-39, label konteks satu-ketuk)

- **Tab Jurnal:** baris ketuk-cepat 13 preset + pemilih perasaan pagi skala 1–5. Satu ketukan mencatat permintaan bersumber `ketuk_satu` (terkonfirmasi secara rancangan) dengan struk "Tercatat: … — menunggu dieksekusi agen pada sinkron berikutnya."
- **Dashboard:** baris saran Konteks Hidup (`KonteksHidupBaris`, baris ±4990) memetakan label saran bebas dari pipeline ke preset hanya bila petanya persis satu (di sumber: "Kurang fit"→sakit, "Kerjaan padat"→kerja_larut, "Makan kemalaman"→makan_larut, "Begadang"→catatan_bebas); label lain tetap teks biasa, tidak menjadi tombol.

### 8.4 Siklus hidup permintaan & pemisahan keadaan

Semua permukaan logger (chat, kartu memori, ketuk-cepat, formulir Jurnal) menulis ke **pola permintaan yang sama**: permintaan tercatat di Space → agen mengeksekusinya ke tabel `life_events` pipeline pada sinkron berikutnya → hasil eksekusi ditandai lewat `resolveLifeEventRequest` → snapshot berikutnya membawa blok lifeEvents terbaru yang dibaca kartu. Konsekuensi yang harus dipahami auditor:

- **Keadaan chat ≠ simpanan logger.** Riwayat chat hidup di `chat_messages` Space; simpanan logger yang berwenang adalah `life_events` di basis data riwayat pipeline. Reset chat tidak menyentuh logger (Bagian 7.4); entri yang baru dicatat tampil di kartu sebagai "baru kamu catat" (permintaan menunggu) sebelum benar-benar tersimpan di pipeline — perbedaan dua keadaan ini persis yang menimbulkan temuan UX (ii) di Bagian 10.
- **Ingatan chat atas konteks** dibaca dari lapisan terhitung: server hanya memasukkan medan terstruktur entri (kelas, tanggal, label, nilai) ke konteks model (`actions.ts` ±baris 5907, 6344 — komentar kode menegaskan catatan/teks asli **sengaja tidak** disertakan), sehingga chat dapat menjawab faktual "terakhir kali kamu radang tenggorokan…" tanpa teks asli pengguna ikut ke konteks baku dan tanpa masuk laporan PDF.

### 8.5 Mengapa logger hanya di jalur bawaan

Draf awal ronde bangun sempat menyamakan protokol logger ke jalur Direct Gemini — yang berarti teks cerita pengguna akan dikirim ke Google. Temuan audit keamanan ronde yang sama menutupnya mengikuti vonis riset proyek: **protokol logger hanya hidup di jalur bawaan terkelola**; teks cerita tidak keluar mesin. Jalur Direct tetap tersedia untuk tanya-jawab data biasa (dengan kunci pengguna sendiri dan penanda jalur yang jujur), tetapi klasifikasi & pencatatan logger tidak berjalan di sana.

---

## 9. Desain visual & responsivitas

Sistem desain resmi proyek adalah **Glassmorphism + Dark Mode (OLED)** (dokumen `garmin_base_graph/docs/DESAIN_GLASS_OLED.md`; diterapkan di `client/src/theme.css`):

- **Selalu gelap.** `color-scheme: dark` dan token `:root` yang sama untuk semua keadaan `prefers-color-scheme` — tidak ada mode terang. Dasar halaman hitam murni `#000000` (hemat daya OLED), permukaan kartu kaca tembus `rgba(15, 23, 42, 0.55)`, garis tepi `rgba(255,255,255,0.26)`, teks `#f8fafc`, teks redup `#94a3b8`, aksen hijau `#22c55e` + keluarga warna semantik (sky/lime/amber/rose) untuk kategori metrik.
- **Latar pendar hidup.** Kelas `.latar-glow` membawa delapan pendar radial kalem (keluarga biru→indigo→ungu→langit→teal→hijau + amber & rose redup) di pseudo-element fixed di belakang isi: drift aurora 90 detik + napas glow 18 detik, **hanya** berjalan di bawah `prefers-reduced-motion: no-preference` — pengguna yang mengurangi gerak mendapat lapisan diam. Kontras semua teks **dibuktikan ≥4,5:1** melawan titik paling terang gradien (termasuk semua fase gerak) lewat skrip sampel geometri, dan dikunci tes AG55.
- **Tangga huruf tertulis.** Skala ukuran teks lengkap didefinisikan sebagai token (`--text-micro` 10px … `--text-5xl` 48px) dengan dua keluarga huruf: Barlow (isi) dan Barlow Condensed (tampilan/angka besar, kelas `.font-display`). Nilai liar di luar tangga dirapikan ke anak tangga terdekat (penerapan skill unslop, keputusan proyek D120-G).
- **Responsivitas.** `theme.css` tidak memuat kueri media berbasis lebar sama sekali (hanya `prefers-reduced-motion`); responsivitas sepenuhnya hidup di kelas-kelas Tailwind di `App.tsx` (tumpukan satu kolom di HP, grid melebar di desktop) + penjaga area aman dari SDK (`hatch-space-root` + `tailwindcss-safe-area`) dan target host dari `spaceTarget.ts` (termasuk target TV & widget). Lintasan Mode Pengguna menguji lebar **390 piksel** secara eksplisit (Bagian 10) dan audit tata letak mobile ronde logger lolos **0 piksel meluap**.

## 10. Temuan Lintasan Mode Pengguna yang tercatat

Setiap ronde QA proyek wajib menjalankan **Lintasan Mode Pengguna**: penelusuran aplikasi sebagai pengguna sungguhan (bukan daftar elemen statis) di desktop **dan** lebar HP 390 piksel, dengan keluaran bertingkat *Mengganggu / Membingungkan / Sekadar kurang enak*. Temuan terakhir yang tercatat untuk permukaan yang didokumentasikan di sini berasal dari ronde bangun Logger (dokumen proyek `docs/research/BANGUN_LOGGER_KONTEKS_SI72_SI39_2026-12-04.md`):

- *Mengganggu* — **tidak ada**.
- *Membingungkan (ringan)* — (i) dua kartu logger selalu tampil penuh di atas panel chat sehingga kotak mengetik jauh di bawah pada layar HP; usulan struktural tercatat: kartu penjelas bisa diciutkan menetap sesudah dibaca dan kartu memori dipindah ke bawah panel chat. (ii) Card Memori menulis "Belum ada catatan konteks" tepat di atas daftar "Baru kamu catat" — akurat secara teknis (belum tersimpan ≠ sudah tercatat) tetapi terasa bertentangan pada pandangan pertama; usulan: bila ada yang menunggu, kalimat kosong menyebut "yang tersimpan".
- *Sekadar kurang enak* — chip ketuk-cepat berukuran **40 piksel**, sedikit di bawah sasaran sentuh ideal 44 piksel (masih di atas chip formulir lama 36 piksel).

Status ketiganya: **usulan struktural untuk ronde berikutnya — belum dikerjakan** (di luar mandat ronde bangun). Temuan-temuan QA lama per gelombang fitur tercatat di `DATA-PLAN.md` Space (194 KB, ikut disalin) dan dokumen-dokumen ronde proyek; laporan ini tidak menyalin ulang seluruhnya.

## 11. Suite tes Space (tes AG)

### 11.1 Bentuk & tempat

Suite Space adalah kumpulan tes regresi ber-ID **AG** yang **terdefinisi di dalam `server/src/actions.ts` itu sendiri** dan dijalankan lewat action `runSpaceTests`; hasilnya tampil di tab Lainnya → Diagnostik bersama hasil tes pipeline. Di sumber saat ini ditemukan **87 ID unik** dalam rentang AG01–AG92 (dengan celah AG04–AG08 yang tidak pernah dipakai) pada 88 baris definisi `id: "AG…"`. Hasil suite terakhir yang tercatat di catatan proyek (sesudah rekonsiliasi AG pada keputusan D161-G dan penambahan tes logger pada D167-G) adalah **120 entri hasil: 119 PASS / 1 WARN / 0 FAIL** — satu-satunya non-PASS adalah **S04** (garis dasar sandbox, memang begitu rancangannya). Auditor perlu mencatat bahwa jumlah entri hasil (120) lebih besar daripada jumlah definisi ber-ID yang ditemukan di sumber (87): sebagian entri hasil dibangkitkan runner dari definisi yang berparameter; pemetaan satu-satu definisi→entri tidak didokumentasikan terpisah di sumber.

### 11.2 Yang dicakup (contoh berbukti di sumber)

- **Invarian Diagnostik & kontrak:** AG86 (invarian uji-diri Diagnostik — hasil tes yang ditampilkan harus konsisten dengan simpanan), AG87 (fikstur kontrak snapshot berversi v1: skema 7 + daftar blok — perubahan kontrak yang tidak disengaja akan menembak tes ini).
- **Muat & tanda terima:** AG84 (penulis tanda terima muat), AG85 (perbaikan akar insiden panel: keadaan gerbang tampilan diturunkan dari gerbang tersimpan, bukan dibandingkan ke gerbang kosong).
- **Logger (baru, ronde SI-72):** AG88–AG92 — penyiapan permintaan logger dari ketiga sumber sah, penolakan simpan Jenjang 1 tanpa konfirmasi, pemetaan kelas→preset, jendela koreksi (di dalam/di luar), dan kebersihan daftar permintaan sesudah tes (AG92 memverifikasi daftar permintaan kembali persis seperti sebelum tes).
- **Chat & konteks:** AG29–AG35 (pembangun konteks & bukti per pertanyaan), AG55 (kontras desain Bagian 9), AG71 (kelayakan susulan pagi), AG77–AG81 (tahap Space bundel keputusan statistik), tes kunci Gemini boneka (memakai literal uji `TEST-KEY-123` untuk membuktikan kunci tersimpan tepat di localStorage dan **muatan server tetap bersih dari kunci** — lihat Bagian 14.3).
- **Konversi invarian:** AG47/AG51/AG79 pernah berupa asersi angka beku yang umurnya satu sinkron; pada rekonsiliasi D161-G ketiganya diubah menjadi bentuk invarian/turunan-dari-keadaan — bukan penggantian angka — agar kegagalan suite sungguhan tidak tertutup kegagalan basi.

### 11.3 Yang tidak dicakup

- **Tidak ada tes render peramban ujung-ke-ujung** di sumber: tes AG berjalan sebagai action server terhadap simpanan Space dan fungsi-fungsi murni; kualitas pengalaman visual dinilai lewat Lintasan Mode Pengguna manual (Bagian 10), bukan otomasi tangkapan layar.
- Tes AG tidak menilai kebenaran statistik angka pipeline (itu wilayah suite pipeline 182 tes di sisi Python) dan tidak menilai mutu bahasa jawaban model secara langsung (itu wilayah perkakas rubrik naratif SI-70 di sisi proyek).

## 12. Keamanan sisi front end

### 12.1 Yang disimpan di klien (peramban pengguna)

Persis tujuh kunci penyimpanan `biolab.*` (terbaca di sumber dan terkonfirmasi di bundel hasil bangun):

| Kunci | Isi | Tempat |
|---|---|---|
| `biolab.geminiApiKey` | Kunci API Gemini **milik pengguna sendiri** untuk jalur Direct | localStorage |
| `biolab.geminiModel`, `biolab.geminiCustomModel` | Pilihan model Direct | localStorage |
| `biolab.geminiBaseUrl` | URL dasar Direct (tetap digerbang daftar-host, Bagian 7.1) | localStorage |
| `biolab.enableDirectWebSearch` | Saklar pencarian web Direct | localStorage |
| `biolab.geminiThinkingLevel` | Tingkat berpikir Direct | localStorage |
| `biolab.chatCache.v1` | Cache jawaban chat | penyimpanan peramban (komentar kode: sessionStorage) |

Tidak ada kunci lain. Khususnya: **tidak ada kredensial Garmin di mana pun di Space** — kunci/token API Garmin hidup hanya di sisi pipeline (Secure Vault/konektor), tidak pernah masuk UI, snapshot, log, atau konteks chat (aturan proyek; komentar `privileged.ts` mencatat penegakannya oleh tes pipeline K01).

### 12.2 Batas kepercayaan

- Kunci Gemini tidak pernah dikirim ke action Space, basis data, snapshot, atau log — dibuktikan tes AG berkunci boneka (Bagian 11.2) yang memeriksa muatan server sesudah penyimpanan kunci dan memastikan kunci tidak muncul.
- Satu-satunya jalan server menyentuh berkas workspace adalah empat kontrak privileged berdaftar-putih (Bagian 4.3); tidak ada jalur berkas dari pemanggil.
- Simpan snapshot hanya dari referensi + verifikasi hash server-sendiri (Bagian 6.2): agen perantara yang terkompromikan pun tidak dapat menyuntikkan snapshot karangan lewat jalur resmi.
- Teks cerita Logger tidak keluar mesin (Bagian 8.5); teks asli entri tidak masuk konteks chat baku maupun laporan PDF (Bagian 8.4).

### 12.3 Pengecualian yang wajib diketahui: `seedData.ts`

`server/src/seedData.ts` menanam **snapshot Garmin terverifikasi milik pengguna sendiri** (per 2026-12-02T21:42:53+07:00; berkas pipeline 737.973 byte, SHA-256 `ef79f1b3…` sebagaimana tertulis di kepala berkasnya) sebagai literal string untuk penanaman awal Space (`seedInitialSnapshot`). Akibatnya: (a) paket salinan audit ini **memuat data kesehatan pribadi** di berkas itu (dan, dalam bentuk terbundel, di `server/dist/actions.js`); (b) isinya adalah potret 2 Desember — bukan data berjalan; data berjalan hidup di `app.db` yang **tidak** disalin. Auditor harus memperlakukan paket ini sebagai bahan pribadi dan tidak menyebarkannya. Tidak ada kredensial di dalam berkas itu (hasil pemindaian Bagian 14.3 mencakupnya).

## 13. Batas & kekurangan yang diketahui

Dinyatakan jujur, tanpa urutan kepentingan:

1. **Dua berkas monolit.** `App.tsx` 13.095 baris dan `actions.ts` 24.093 baris memuat hampir segalanya; risiko keterpeliharaan & tinjauan nyata. Pemisahan per fitur belum pernah diputuskan.
2. **Penomoran versi aplikasi tidak ada di sumber.** "v41" adalah nomor bangun artifact di catatan proyek; `space.json` hanya memuat `platformVersion` 31 (versi platform). Identitas bangun yang dapat diverifikasi dari sumber adalah `content_sha256` + `built_at` di `.space-build/manifest.json`.
3. **Varian `dist-cvm` tidak terdokumentasi.** Ada hasil bangun satu-berkas 1,76 MB yang perannya tidak dijelaskan di berkas sumber mana pun yang dibaca ronde ini.
4. **Label versi pemeriksa chat.** Konstanta di sumber Space berbunyi "cek-angka v1" sedangkan catatan proyek menyebut pemeriksa pipeline "cek-angka v3" — potensi drift penamaan/generasi yang layak diperiksa auditor (Bagian 7.3).
5. **`graphData.ts` adalah salinan statis.** Data graph di dalam aplikasi dikonversi 2026-12-02 (versi 1.1); bila graph berubah, berkas ini harus dibuat ulang lewat keputusan pengguna — sampai saat itu ia dapat tertinggal dari `graph.yaml` yang berlaku.
6. **Ketergantungan huruf luar.** Barlow dimuat dari Google Fonts; tanpa jaringan, aplikasi jatuh ke huruf cadangan sistem (tampilan berubah, fungsi tidak).
7. **Model Direct adalah string bebas.** ID model kustom diteruskan apa adanya ke Google; aplikasi tidak memvalidasi katalog model (Bagian 7.1).
8. **Dua keadaan yang mudah tertukar.** Perbedaan "permintaan menunggu dieksekusi agen" vs "sudah tersimpan di pipeline" adalah sumber kebingungan UX yang tercatat (Bagian 10) dan konsekuensi rancangan pola permintaan itu sendiri (Bagian 8.4).
9. **Tiga temuan Mode Pengguna ronde logger belum dikerjakan** (kartu memenuhi panel HP, kalimat kosong Card Memori, chip 40 piksel) — tercatat sebagai usulan struktural (Bagian 10).
10. **Tidak ada mode terang & tidak ada tes render otomatis** — keduanya keputusan/keadaan yang disadari (Bagian 9, 11.3), dinyatakan agar auditor tidak perlu menebak.

## 14. Paket salinan & hasil verifikasinya

### 14.1 Isi paket

Folder `docs/audit_frontend_sumber/` di proyek pipeline (dan arsip `docs/audit_frontend_sumber.zip` di sampingnya) berisi: **49 berkas salinan sumber** (total 9.087.353 byte) + laporan ini + `INVENTARIS_BERKAS.md`. Cakupan salinan dan pengecualiannya dirinci di Bagian 3.5 dan di berkas inventaris.

### 14.2 Verifikasi kelengkapan

- Jumlah berkas salinan == jumlah berkas pada daftar cakupan sumber: **49 == 49**.
- SHA-256 **setiap** berkas salinan dihitung ulang dan dibandingkan dengan berkas sumbernya: **49/49 identik** (bukan sampel).
- Bundel yang dilayani (`client/dist/`) terbukti identik dengan bundel area bangun (`.space-build/`) lewat pasangan SHA-256 yang sama.
- Isi `app.db` tidak dibaca, tidak disalin, dan tidak dipakai dalam bentuk apa pun pada ronde ini.

### 14.3 Pemindaian rahasia (sebelum pembungkusan)

Seluruh 49 berkas salinan dipindai dengan pola: kunci Google (`AIza…`), kunci `sk-…`, token GitHub (`ghp_…`), token Slack (`xox…`), blok `PRIVATE KEY`, literal `Bearer …`, penugasan nilai rahasia (`api_key`/`secret`/`password`/`token` diikuti nilai literal), serta pola kredensial Garmin (`client_secret`, `consumer_key`, `oauth_token`). **Hasil: tidak ditemukan satu pun nilai kredensial sungguhan.** Satu-satunya temuan mirip-kunci adalah literal `TEST-KEY-123` (12 kemunculan di `server/src/actions.ts`, terbundel juga di `server/dist/actions.js`) — nilai boneka yang sengaja dipakai tes AG untuk membuktikan penyimpanan kunci Gemini bekerja dan muatan server tetap bersih; bukan kredensial. Yang memang ada dan dinyatakan terbuka: data kesehatan pribadi pengguna di `seedData.ts` (Bagian 12.3) — itu data, bukan rahasia akses, dan kehadirannya adalah rancangan penanaman awal yang tercatat.

---

## Glosarium

- **Action** — fungsi RPC bernama di server Space yang dapat dipanggil klien (42 buah, Bagian 4.2).
- **Agen** — dalam dokumen ini: Muse (asisten AI) yang menjalankan pekerjaan atas nama pengguna lewat pola permintaan; bukan program yang berjalan sendiri di Space.
- **app.db** — basis data SQLite milik Space tempat snapshot termuat & keadaan aplikasi disimpan.
- **D167-G, D161-G, dst.** — nomor keputusan tercatat proyek (D = decision) di `DECISIONS.md` pipeline; akhiran -G menandai seri salinan Graph.
- **Fencing** — pagar run: simpan snapshot hanya diterima bila run pemicunya masih sah (tidak basi/tidak ditandai gagal).
- **Gerbang (gate)** — pemeriksaan otomatis pipeline sebelum snapshot boleh terbit/tampil; hasil: lulus / lulus dengan peringatan / gagal-terblokir.
- **HRV** — variabilitas detak jantung (heart rate variability), diukur milidetik.
- **life_events** — tabel jurnal konteks harian di basis data riwayat pipeline; simpanan berwenang bagi catatan Logger & Jurnal.
- **Privileged** — fungsi host berizin khusus di luar sandbox, satu-satunya jalan server menyentuh berkas workspace; selalu berdaftar-putih.
- **Run** — satu catatan pelaksanaan sinkron/permintaan di Diagnostik, dari dibuat sampai ditutup (`finishRun`).
- **SI-72 / SI-39 / SI-70** — nomor usulan perbaikan tercatat proyek (SI = improvement proposal) di registri usulan pipeline.
- **Snapshot** — salinan data terhitung pipeline pada satu waktu (`snapshot.json`), satu-satunya sumber angka yang ditampilkan Space.
- **Space** — aplikasi web artifact di platform Muse (di dokumen ini: Gayuh BioLab Graph).
- **Sweep** — pembersihan otomatis catatan run basi setiap dashboard dibuka; juga memuat hasil sinkron yang tertahan.
- **Tanda terima muat** — berkas `tanda_terima_muat.json` yang ditulis server Space ke rumah pipeline sesudah simpan snapshot berhasil, sebagai bukti termuat.
- **Tes AG** — suite tes regresi Space (Bagian 11); **tes pipeline** — suite 182 tes di sisi Python (di luar cakupan laporan ini, lihat dokumen audit sistem).
- **View-model** — fungsi murni pengubah blok data mentah menjadi model tampilan berbahasa awam (pola `xxxView` di `App.tsx`).
