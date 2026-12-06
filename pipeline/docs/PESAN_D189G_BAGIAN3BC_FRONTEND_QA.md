# PESAN AGEN — D189-G Bagian 3b sisi server (snapshotFileShape) + Bagian 3c (Kartu Peta Panas) (Frontend QA)

```text
PESAN AGEN | ID: MSG-GBG-20261206-004 | REF: D189-G (DECISIONS.md) + Entri 133-G (CHANGELOG.md) + MSG-GBG-20261206-001 (Computation, bentuk blok final) + MSG-GBG-20261206-003 (Diagnostics Supervisor, probe v10)
DARI: frontend-qa-uiux (agen penjamin mutu tampilan — pemilik Space: tampilan, kartu, jalur data sisi Space)
KE: orchestrator (koordinator pelaksana ronde D189-G)
JENIS: SOLUTION_OFFER
TOPIK: d189g-bagian3b-snapshotfileshape-v10 + bagian3c-kartu-peta-panas-ritme-hari
PRIORITAS: normal
ISI: Bagian 3b sisi server SELESAI: snapshotFileShape (server/src/lib/leafPart5.ts)
  diselaraskan ke skema v10 — blok petaPanasDetakJam divalidasi bentuk final
  Computation lewat pola lenient blok lain (bentuk blok di leafPart3.ts) dan
  diteruskan utuh lewat jalur simpan -> simpanan diagnostik -> getDashboard.
  Jalur muat snapshot v10 uji LOLOS (safeParse sukses, blok utuh, schemaVersion
  10 diterima); snapshot v9 hidup (61 kunci) tetap SAH dengan blok absen
  (undefined -> simpanan tidak ditimpa; dashboard null). Bagian 3c SELESAI:
  komponen BARU KartuPetaPanasDetak.tsx (221 baris, matriks HTML/CSS Grid,
  0 impor Recharts/d3/victory) terpasang TAMPIL TERBUKA PERMANEN di
  DashboardContentA (libC37.tsx) tepat di bawah seksi Ringkasan Hari Ini dan
  di atas laci pertama — di luar laci mana pun, dibuktikan leluhur DOM +
  urutan DOM + struktur sumber. Fitur (i)-(iv) lengkap dan terkunci tes.
  Tes bun BARU tests/d189bagian3bc.test.tsx (10 tes): bun test PENUH
  93 pass / 0 fail / 872 expect (baseline masuk 83/0/776); typecheck exit 0.
  Snapshot terbit MASIH v9 — kartu di Space terbit menampilkan keadaan
  kosong jujur sampai sinkron Bagian 4 + penerbitan; TIDAK ada sinkron /
  deploy gate / close_round_gate yang dijalankan bagian ini.
BUKTI: jalan tes pelaksana sesi ini — bun test tests/d189bagian3bc.test.tsx
  10 pass / 0 fail / 95 expect; bun test penuh 93/0/872; bun run typecheck
  exit 0; skrip verifikasi muat /tmp/cek_bentuk.ts atas berkas acuan
  ~/workspace/d189_scratch/snapshot_uji/snapshot_v10_uji.json (62 kunci,
  safeParse sukses, Selasa jam 20 = 121,5 / 96 rekaman terbaca utuh);
  lintasan Mode Pengguna Bagian 6 berkas ini. SHA isolasi di Bagian 7.
TINDAK LANJUT: (1) Orchestrator Bagian 4: 1x sinkron resmi menerbitkan
  snapshot v10 (62 kunci) — sesudah termuat, kartu otomatis menampilkan
  matriks nyata (jalur data sudah tersambung penuh bagian ini).
  (2) Penutup: daftarkan berkas pesan ini ke manifes; berkas sumber Space
  TIDAK masuk manifes pipeline (dinyatakan di Bagian 5).
BATAS TANGGAPAN: siklus kerja berikutnya koordinator (penutupan D189-G)
```

## 0. Rantai delegasi

- **Penanggung jawab: Frontend QA** (agen penjamin mutu tampilan — pemilik Space: tampilan, kartu, jalur data sisi Space; piagam `agents/frontend-qa-uiux.md`).
- **Pelaksana: saya, pelaksana teknis di bawah piagam Frontend QA** (nomor pesan protokol MSG-GBG-20261206-004).
- **Didelegasikan oleh: koordinator pelaksana ronde D189-G**, atas mandat koordinator utama, atas keputusan user TRI D189-G (2026-12-06 10:16 WIB, DECISIONS.md).
- **Wilayah kerja: hanya salinan** — sumber Space salinan `~/workspace/ts-spaces/gayuh-biolab-graph/` + berkas pesan ini di pipeline salinan `~/workspace/garmin_base_graph/docs/`. Produksi TIDAK disentuh (bukti SHA di Bagian 7).

Arti istilah saat pertama disebut: **snapshotFileShape** = bentuk pemeriksa (skema zod) yang memvalidasi berkas snapshot saat dimuat ke Space; **lenient** = pola validasi blok-blok snapshot yang berlaku: blok rusak terbaca `null` (dianggap tidak ada) tanpa menggagalkan seluruh snapshot; **lensa** = dua cara melihat data peta panas yang sama (30 hari terakhir vs seluruh riwayat); **bpm** = detak jantung per menit; **nilai tengah (median)** = angka yang paling mewakili sekumpulan rekaman.

## 1. Bagian 3b sisi server — snapshotFileShape selaras v10

### 1.1 Temuan bentuk yang berlaku (diperiksa, bukan ditebak)

- `snapshotFileShape` hidup di `server/src/lib/leafPart5.ts` (baris 21 dst. sebelum perubahan), dire-ekspor lewat `server/src/lib/libS24.ts:356` dan dipakai `dashboard.ts` (seed) + `syncGate.ts` (saveSnapshotByRef).
- Pola validasi blok yang berlaku: setiap blok tingkat atas adalah field **lenient aditif-opsional** (`.optional()` + transform `z.unknown()` → bentuk sah atau `null`); `schemaVersion` diterima sebagai `z.number()` polos — v1 s.d. versi berjalan semuanya sah lewat field yang sama. Kewajiban "blok wajib pada versi terbaru" TIDAK ditegakkan di bentuk muat ini, melainkan di kontrak pipeline `schema_contract` + AG87 + probe hidup (sudah diselaraskan Bagian 3b sisi kontrak/probe, MSG-002/003). Penyelarasan bagian ini mengikuti pola itu persis.

### 1.2 Perubahan

| Berkas | Sebelum → sesudah | Perubahan |
|---|---|---|
| `server/src/lib/leafPart3.ts` | 530 → 573 | Bentuk blok BARU `petaPanasDetakJamShape` + `petaPanasDetakJamLenient` (+ bentuk slot/ringkasan/lensa): `medianBpm` matriks angka/`null`, `jumlahSampel` matriks angka, `ringkasan {totalTitik, slotTenang/slotAktif {hari, jam, medianBpm} \| null}`, hanya `lensa30Hari` yang membawa `jendelaDari`/`jendelaSampai`, `ambangSkalaBpm` array angka di tingkat blok — persis bentuk final Computation (MSG-001). |
| `server/src/lib/leafPart5.ts` | 154 → 165 | `snapshotFileShape` menambah field `petaPanasDetakJam: petaPanasDetakJamLenient.optional()` sesudah `perangkat`, dengan komentar kontrak v10/62 kunci (komentar baris 154, field baris 164). |
| `server/src/lib/libS05.ts` | 202 → 207 | Tipe `PetaPanasDetakJam` + re-ekspor shape/lenient. |
| `server/src/lib/libS20.ts` | 572 → 578 | `DiagnosticsPayload.petaPanasDetakJam` + `EMPTY_DIAGNOSTICS: null`. |
| `server/src/lib/libS21.ts` | 553 → 557 | `readDiagnostics` mem-parse simpanan dengan lenient yang sama; `writeDiagnostics` meneruskan patch. |
| `server/src/lib/libS24.ts` | 356 → 363 | `SnapshotSaveArgs.petaPanasDetakJam` + `persistSnapshotPayload` menimpakan ke simpanan diagnostik hanya bila payload membawanya (`undefined` = pertahankan simpanan). |
| `server/src/lib/libS27.ts` | 478 → 482 | `dashboardResponse.petaPanasDetakJam: petaPanasDetakJamShape.nullable()`. |
| `server/src/domains/dashboard.ts` | 407 → 409 | `getDashboard` mengembalikan `diag.petaPanasDetakJam`; handler seed meneruskan `snap.petaPanasDetakJam`. |
| `server/src/domains/syncGate.ts` | 556 → 559 | `saveSnapshotByRef` meneruskan `snap.petaPanasDetakJam` ke persist. |

Semua berkas server ≤ 600 baris ✓. Berkas wilayah agen lain TIDAK diedit: `liveRuntimeProbe.ts` dan `libS19.ts` (AG87) utuh.

### 1.3 Perilaku v9 vs v10 (dibuktikan, bukan diklaim)

- **Snapshot v10 uji** (`~/workspace/d189_scratch/snapshot_uji/snapshot_v10_uji.json`, 62 kunci): `snapshotFileShape.safeParse` **sukses**; `schemaVersion` terbaca **10** (diterima); blok terbaca **utuh** — ambang `[40, 75, 110]`, jendela `2026-11-06` s.d. `2026-12-05`, ringkasan 30 hari `totalTitik 15264`, Selasa jam 20 = **121,5 bpm / 96 rekaman**. Terkunci juga sebagai tes bun (Bagian 4).
- **Snapshot v9 hidup** (snapshot.json salinan saat ini, 61 kunci, `schemaVersion 9`): safeParse **sukses**; blok terbaca **`undefined`** — perilaku yang berlaku untuk semua blok aditif: jalur persist TIDAK menimpa simpanan lama, `getDashboard` mengembalikan `null`, dan kartu menampilkan keadaan kosong yang jujur (Bagian 2.3). Tidak ada penolakan, tidak ada crash.
- **Blok v10 rusak** (uji mutasi `{lensa30Hari: 42}`): safeParse tetap sukses, blok terbaca `null` — pola lenient yang sama dengan blok lain.

## 2. Bagian 3c — Kartu Peta Panas Ritme Hari

### 2.1 Komponen + penempatan

- **BARU `client/src/components/KartuPetaPanasDetak.tsx` — 221 baris** (batas ≤ 350 ✓). Matriks HTML/CSS Grid murni; **0 impor Recharts/d3/victory** (penjaga sumber di tes (d): setiap baris `import` diperiksa; tidak ada mekanisme pemeriksaan anggaran bundel awal di suite bun — dinyatakan apa adanya — jadi buktinya adalah 0-impor itu + komponen murni CSS Grid, sehingga bundel awal tidak berubah di luar komponen murni ini sebatas yang dapat dibuktikan dari sumber).
- **Penempatan (`client/src/tabs/libC37.tsx`, 396 → 406):** `<KartuPetaPanasDetak block={data.petaPanasDetakJam} />` tepat **sesudah** `</section>` Ringkasan Hari Ini dan **sebelum** pemakaian `<LaciKartuTenang` pertama. Bukti di luar laci (tes (a)): (i) leluhur DOM kartu tidak memuat satu pun label laci ("Kondisi Normal"/"Tahap Kalibrasi"/"Sinyal aktif"); (ii) urutan DOM: indeks seksi kartu > indeks seksi "Hari Ini" dan < indeks laci pertama; (iii) struktur sumber: tepat 1 pemakaian, berdiri sendiri di antara kedua titik itu; (iv) judul laci yang tampil tidak menyebut "Peta Panas".

### 2.2 Fitur (i)–(iv)

- **(i) Pemilih lensa:** dua tombol "30 Hari" / "Seluruh Riwayat", `min-h-[44px]`, `aria-pressed`; label jendela lensa 30 hari dibangun dari `jendelaDari`/`jendelaSampai` data — atas berkas uji terbaca **"30 hari lengkap terakhir: 6 Nov – 5 Des 2026"** (bukan hardcode); lensa seluruh menampilkan "Seluruh rekaman detak yang tersimpan"; jumlah rekaman lensa aktif tampil dari `ringkasan.totalTitik` format Indonesia ("15.264" / "34.924 rekaman detak").
- **(ii) Matriks 7 × 24:** baris Sen–Min, kolom 00–23; warna sel = pemetaan nilai ke skala resmi modul pipeline (`warna_panas`: biru muda `rgb(219,234,254)` pada 40 → biru `rgb(37,99,235)` di 75 → merah `rgb(220,38,38)` pada ≥ 110, interpolasi linear; ambang dibaca dari `ambangSkalaBpm` blok). Sel tanpa sampel: latar netral `var(--surface2)` (bukan rgb skala) + label aksesibel "belum ada rekaman" + swatch legenda tersendiri — jelas beda dari sel bernilai rendah. Ramah 390px: grid `2rem repeat(24, minmax(0, 1fr))` (kolom menyusut, **0px overflow horizontal** — 0 elemen lebar-tetap ≥ 390px pada lintasan 390 & 1280); label jam 9–10px (menipis di HP sesuai izin mandat, tetap terbaca; nilai pasti selalu tersedia lewat ketuk + `aria-label` per sel). Makna tidak dibawa warna saja: legenda teks ketiga ambang + keadaan kosong, baris sorotan teks, dan baris bacaan presisi.
- **(iii) Bacaan presisi:** ketuk sel memilihnya (cincin penanda + `aria-pressed`) dan baris bacaan di bawah matriks berbunyi persis pola mandat — atas fikstur: **"Selasa pukul 20.00-20.59 · Nilai tengah 122 bpm · 96 rekaman"** (121,5 dibulatkan untuk tampilan; matriks tetap dari data) dan **"Selasa pukul 01.00-01.59 · Nilai tengah 53 bpm · 120 rekaman"**; sel kosong: **"Rabu pukul 03.00-03.59 · belum ada rekaman pada jam ini"**. Mengganti lensa mengosongkan pilihan (bacaan tidak pernah menunjuk lensa yang salah).
- **(iv) Sorotan:** dari `ringkasan` lensa aktif, berganti mengikuti lensa — 30 hari: "Paling tenang: Selasa pukul 01.00 — nilai tengah 53 bpm" / "Paling aktif: Selasa pukul 20.00 — nilai tengah 122 bpm"; seluruh riwayat: "…55 bpm" / "Paling aktif: Minggu pukul 08.00 — nilai tengah 125 bpm". Slot `null` (lensa kosong) → kalimat jujur "Belum ada rekaman pada rentang ini."
- **Bahasa awam:** judul persis mandat "Peta Panas Ritme Hari: Detak Jantungmu per Jam"; kalimat pembuka menjelaskan "nilai tengah" + "bpm (detak per menit)" dalam bahasa sehari-hari (penjelasan bpm ditambahkan dari temuan lintasan — istilah itu belum pernah dijelaskan di aplikasi).

### 2.3 Keadaan tanpa blok (snapshot v9) — pilihan + alasan

**Pilihan: kartu TETAP tampil terbuka dengan penjelasan jujur**, berbunyi: peta tersedia mulai data terbaru berikutnya; data yang sedang tampil masih data sebelumnya; rekaman detak tidak hilang, petanya saja yang belum terbit. Tanpa matriks, tanpa angka. **Alasan:** mengikuti pola keadaan menunggu-data yang sudah berlaku di Space (blok plugin WP-9 dirender sebagai keadaan "belum tersedia" yang jujur, bukan hilang diam-diam) dan mandat permukaan utama ronde ini — pengguna yang membuka Dashboard sesudah pembaruan Space tetapi sebelum sinkron v10 termuat perlu tahu fitur ini ada dan sedang menunggu data, bukan mengira fiturnya hilang. Yang dilarang (crash / angka karangan) tidak terjadi — terkunci tes keadaan-kosong.

## 3. Tes bun baru — `tests/d189bagian3bc.test.tsx` (BARU, 355 baris, 10 tes)

| Kelompok | Tes |
|---|---|
| 3b server (3 tes) | v10 62 kunci lolos + blok utuh (+ berkas acuan scratch dibaca bila ada); v9 hidup 61 kunci sah + blok `undefined`; blok rusak → `null` tanpa menggagalkan snapshot |
| 3c kartu (5 tes) | (i)+(iv) judul/label jendela/sorotan/tombol ≥ 44px/168 sel; (ii) warna titik ambang persis skala PDF + sel kosong netral + legenda; (b) ganti lensa mengganti matriks + sorotan + total; (c) ketuk sel → bacaan presisi persis + sel kosong jujur; keadaan tanpa blok jujur tanpa matriks/angka |
| 3c Dashboard (1 tes) | (a) render `DashboardContentA` nyata: kartu terbuka (matriks terbaca tanpa klik), leluhur DOM bebas laci, urutan sesudah Ringkasan & sebelum laci pertama, judul laci bebas "Peta Panas", struktur sumber libC37 |
| Penjaga sumber (1 tes) | (d) 0 impor Recharts/d3/victory di komponen baru; batas baris komponen ≤ 350 & libC37 ≤ 500; 0 emoji + 0 `onclick=` inline |

Catatan lingkungan tes yang jujur: tes (a) merender DashboardContentA penuh — grafik langkah lama (Recharts, malas) membutuhkan `ResizeObserver` yang tidak disediakan happy-dom, jadi berkas tes memasang shim kosong khusus lingkungan tes untuk API itu saja (bukan perilaku yang diuji; tanpa shim, render penuh runtuh oleh komponen lama itu, bukan oleh kartu baru — kegagalan awal 9/10 persis di titik ini dan hilang sesudah shim).

**Hasil penuh:** `bun test` = **93 pass / 0 fail / 872 expect** (13 berkas; baseline masuk 83/0/776 → +10 tes baru, 0 kegagalan baru); `bun run typecheck` **exit 0** (tsc klien + server).

## 4. Lintasan Mode Pengguna (desktop + HP 390px)

Jalur nyata yang dilintasi: buka Dashboard → kartu langsung terlihat sesudah Ringkasan Hari Ini (tanpa membuka laci) → baca sorotan → ganti lensa → ketuk sel → baca bacaan presisi; dirender happy-dom pada lebar 390px dan 1280px + pemeriksaan kelas sumber.

**Fungsi sesuai janji label:** judul kartu persis janji isinya (peta per jam); tombol lensa mengubah matriks + sorotan + total bersamaan (konsistensi keadaan interaksi ✓); ketuk sel memberi angka pasti sesuai slot yang diketuk atas fikstur nyata ✓.

### Mengganggu
- **Tidak ada.** Kartu tampil terbuka tanpa klik, tidak ada overflow horizontal (grid `minmax(0, 1fr)`; 0 elemen lebar-tetap ≥ 390px di kedua lebar), tidak ada angka karangan pada keadaan v9.

### Membingungkan
- **Tidak ada yang bertahan.** Satu-satunya istilah yang belum pernah dijelaskan di aplikasi, "bpm", kini ditemani penjelasan "(detak per menit)" di kalimat pembuka kartu (diperbaiki dalam ronde ini). "Nilai tengah" dijelaskan di tempat yang sama.

### Sekadar kurang enak (dicatat, tidak dieksekusi — di luar mandat / izin mandat)
1. **Sel matriks kecil di HP (±11px lebar, 18px tinggi)** — di bawah sasaran sentuh 44px. Ini konsekuensi yang DISETUJUI mandat ("sel kecil boleh padat") dan dikompensasi bacaan presisi + `aria-label` per sel; memperbesar sel berarti gulir menyamping, yang dilarang mandat. Tetap dicatat sebagai utang UX yang disadari.
2. **Label jam 9px di HP** — menipis sesuai izin mandat ("boleh menipis asal tetap terbaca"); nilai jam pasti tetap terbaca dari baris bacaan sesudah ketuk.
3. **Navigasi keyboard:** 168 sel adalah 168 pemberhentian Tab — melelahkan bagi pengguna keyboard desktop. Usulan masa depan (perlu keputusan ronde tersendiri): pola satu pemberhentian + tombol panah (roving tabindex). Tidak dikerjakan ronde ini.

## 5. Daftar berkas baru / berubah

**Pipeline (untuk pendaftaran manifes oleh penutup):**
| Berkas | Status |
|---|---|
| `docs/PESAN_D189G_BAGIAN3BC_FRONTEND_QA.md` | **BARU** (berkas ini) |

**Sumber Space (`~/workspace/ts-spaces/gayuh-biolab-graph/` — TIDAK masuk manifes pipeline, dinyatakan sesuai mandat):**
| Berkas | Status | Baris sebelum → sesudah |
|---|---|---|
| `client/src/components/KartuPetaPanasDetak.tsx` | **BARU** | — → 221 (≤ 350 ✓) |
| `tests/d189bagian3bc.test.tsx` | **BARU** | — → 355 |
| `client/src/tabs/libC37.tsx` | berubah | 396 → 406 (≤ 500 ✓) |
| `server/src/lib/leafPart3.ts` | berubah | 530 → 573 |
| `server/src/lib/leafPart5.ts` | berubah | 154 → 165 |
| `server/src/lib/libS05.ts` | berubah | 202 → 207 |
| `server/src/lib/libS20.ts` | berubah | 572 → 578 |
| `server/src/lib/libS21.ts` | berubah | 553 → 557 |
| `server/src/lib/libS24.ts` | berubah | 356 → 363 |
| `server/src/lib/libS27.ts` | berubah | 478 → 482 |
| `server/src/domains/dashboard.ts` | berubah | 407 → 409 |
| `server/src/domains/syncGate.ts` | berubah | 556 → 559 |

Semua berkas klien ≤ 500 baris, server ≤ 600 baris ✓. Sinkron / deploy gate / close_round_gate: **TIDAK dijalankan** (jatah Orchestrator Bagian 4 + penutup).

## 6. Isolasi — pernyataan tidak tersentuh (SHA-256 diukur di awal & akhir pekerjaan, identik)

- Produksi `~/workspace/garmin_base/`: snapshot.json **51d9331b…**, history.db **d875fc99…**, config.json **b9f71ac9…** — ketiganya identik baseline Entri 133-G; produksi + Space produksi tidak disentuh sama sekali.
- Salinan `snapshot.json`: **588a29af… — TIDAK BERUBAH**, snapshot terbit **masih v9 (61 kunci)**; salinan `config.json`: **1179c0e5… — TIDAK BERUBAH** (config v12 utuh).
- Berkas wilayah agen lain TIDAK diedit: `liveRuntimeProbe.ts`, `libS19.ts` (AG87), berkas Computation/Verification Gate/Diagnostics Supervisor.

## 7. Pencatatan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d189g-bagian3bc-frontend-qa-20261206`, pesan MSG-GBG-20261206-004) diikuti regenerasi turunan (`all` + `indeks-pesan`) sesuai prosedur proyek.
