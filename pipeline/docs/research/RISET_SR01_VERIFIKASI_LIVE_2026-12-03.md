# RISET SR-01 — Verifikasi Space Live vs Sandbox (E-11)

- **Pemilik riset:** System R&D (agen #9).
- **Peminta:** Frontend QA UI/UX + Verification Gate (SR-01,
  registri `docs/learning/SKILL_REQUESTS.md`).
- **Tanggal:** 2026-12-03. **Putusan:** DITOLAK untuk pemasangan
  skill/alat luar — celahnya adalah *metode*, bukan skill yang
  bisa dipasang. Metode internal tiga lapis direkomendasikan
  (di bawah) dan adopsi teknisnya adalah pekerjaan ronde Space
  biasa (PERBAIKI-LANGSUNG, W-02/W-08), bukan pemasangan.

## Pertanyaan riset

Pola/skill apa yang memungkinkan agen rancangan memverifikasi
perilaku Space terhadap store LIVE-nya — bukan sandbox yang
keadaannya menyimpang (E-11; ekspektasi AG46/AG51 menyimpang
tiga ronde berturut-turut; jalur muat-hasil D132-G baru terbukti
pada fungsi keputusan murni)?

## Fakta pembatas (terbukti, bukan asumsi)

1. **Space tidak disajikan lewat HTTP di mesin ini** — garis
   dasar Playwright/axe atas artefak live mustahil dijalankan
   (E-11, pengawal parsial). Ini fakta platform, bukan celah
   skill: Playwright 1.65.3 + axe-core 4.10.2 sudah terpasang
   dan teruji (venv proyek), dan entri katalog resmi
   `playwright` pun sudah berstatus SUDAH TERCAKUP.
2. **Artefak punya jalur aksi resmi** (inspect/actions) yang
   membaca store live — jalur inilah yang dipakai memuat
   snapshot #57/#59/#61 dan memverifikasinya byte-per-byte.
3. **Suite Diagnostik di dalam artefak sudah membaca store-nya
   sendiri** (AG71/AG72 mengunci perilaku dari dalam) — pola
   uji-diri-dalam-artefak terbukti bekerja di sistem ini.
4. Pola industri yang mapan untuk masalah kelas ini bernama
   *continuous verification*: pemeriksaan invarian sintetis
   yang berjalan di lingkungan nyatanya + tes kontrak antar
   batas komponen (sumber: mortitech.com "Change Safety:
   Testing Systems You Cannot Fully Stage"; devopsboys.com
   "Continuous Verification"; pklavc.com "Backend Testing
   Pyramid for API Integrations" — lapisan: unit ≫ kontrak ≫
   sandbox ≫ *production probe* baca-saja yang sempit).

## Kandidat yang dinilai (sumber netral, head-to-head)

| Kandidat | Jenis | Penilaian |
|---|---|---|
| Playwright (katalog resmi / Microsoft) | alat e2e browser | Sudah terpasang sebagai alat; TETAP terblokir fakta platform #1. Bukan putusan skill. |
| code-review / pr-review-toolkit (terpasang) | skill review kode | Domainnya review kode statis — di luar bidang pertanyaan (aturan peruntukan skill). Tidak dinilai lebih jauh. |
| Skill "verifikasi live" di katalog resmi/GitHub | skill | Tidak ditemukan kandidat yang bidangnya verifikasi store-live artefak non-HTTP; yang ada adalah konfigurasi MCP browser (kembali ke #1). |
| Metode internal: probe aksi-live + invarian uji-diri + fikstur kontrak berversi | metode | **MENANG** — satu-satunya yang cocok dengan ketiga fakta pembatas; seluruh bahannya sudah ada di sistem. |

## Metode yang direkomendasikan (tiga lapis)

**Lapis 1 — Probe store-live lewat aksi artefak (production
probe, baca-saja).** Daftar periksa tetap yang dijalankan agen
induk lewat inspect/actions artefak live sesudah setiap
pembangunan Space / pemuatan snapshot: syncId tersimpan =
syncId sync_status pipeline; hitungan tes tersimpan = hasil
pipelineTests snapshot terbit; byte/sha snapshot tersimpan =
yang diterbitkan pipeline; label pemicu terbaca benar di
Diagnostik. Memformalkan yang selama ini ad hoc (#57–#61).
Menutup tugas lampiran verifikasi #2, #3, #4.

**Lapis 2 — Invarian uji-diri di Diagnostik (bukan nilai
beku).** Perluas suite AG dengan tes yang menegaskan RELASI
invarian atas store live artefak sendiri — mis. "syncId
tersimpan tidak lebih tua dari sync_status yang dibaca view-
model status", "hitungan PASS/FAIL ringkasan = hitungan dari
daftar hasil tersimpan" — menggantikan ekspektasi yang terikat
syncId/angka tertentu. Kelas kegagalan AG46/AG51 (ekspektasi
menyimpang dari keadaan tersimpan yang sah) mati di akarnya:
penyimpangan menjadi FAIL bernama, bukan kejutan.

**Lapis 3 — Fikstur kontrak berversi.** Bekukan ekspor bentuk
(shape: kunci + tipe) snapshot.json dan blok status dari store
live sebagai fikstur berversi di direktori pipeline; tes
sandbox memvalidasi terhadap versi fikstur; ekspor-ulang
fikstur menjadi butir daftar periksa wajib sesudah ronde yang
menyentuh skema. Penyimpangan sandbox↔live berubah dari diam
menjadi skew versi yang eksplisit.

**Yang TIDAK berubah:** Playwright/axe tetap jalur garis dasar
visual bila platform kelak menyajikan Space lewat HTTP
(kunjungi lagi saat itu — bukan keputusan sekarang); tugas
lampiran #1 (uji ujung-ke-ujung muat-hasil) tetap pekerjaan
verifikasi Space lewat agen induk, kini dengan Lapis 1–2
sebagai rangkanya; tugas #5 (garis dasar visual) tetap
menunggu ronde UI.

## Kenapa bukan pemasangan

Memasang skill untuk celah metode melanggar dua aturan proyek:
peruntukan skill (tidak ada skill yang bidangnya ini) dan
bukti-nilai (tidak ada yang bisa diuji head-to-head melawan
metode internal yang bahannya sudah dimiliki). Sesuai piagam
R&D: rekomendasi tanpa uji langsung dilarang — dan di sini uji
langsungnya justru membuktikan alat luar tidak dapat berjalan
(fakta #1). Putusan registri: **DITOLAK (pemasangan)**,
rekomendasi metode dicatat sebagai tindak lanjut pemiliknya
(Frontend QA + Verification Gate).
