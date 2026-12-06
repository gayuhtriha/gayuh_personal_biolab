# SISTEM AGEN YANG MEMPERBAIKI DIRI — Lapis S (Self-Improving Layer)

Desain putaran belajar Gayuh BioLab Graph (salinan). Mandat user 2026-12-02
21:23 WIB: sistem secara keseluruhan menjadi *self-improving agents* —
memperbaiki diri secara rekursif, mengotomatiskan alur kerja, dan terus
membaik: setiap run lebih baik dari run sebelumnya; agen terus belajar,
saling berkomunikasi, belajar dari kesalahan, dan membaik seiring waktu.
Keputusan: D112-G. Dokumen induk program: PROGRAM_BLUEPRINT_V2.md.

> Catatan WP-10 (2026-12-05, D169-G): graph resmi kini versi 1.2. Sesuai R-DEV-12 (aturan tata kelola ramping), amplop MSG-GBG tidak lagi wajib untuk koordinasi internal rutin dalam satu sesi — protokol pesan tetap hidup untuk usulan lintas-ronde, DECISION_NEEDED, dan pembelajaran bersama. Penyebutan MSG-GBG pada bagian historis dokumen ini adalah catatan keadaan saat ditulis, bukan kewajiban rutin baru.

## Prinsip penuntun

Sistem ini TIDAK membangun mesin belajar baru dari nol. Ia menghidupkan
putaran belajar di atas aset yang sudah ada dan terbukti:

- **Protokol pesan 7 jenis** (docs/SISTEM_MULTIAGEN.md) — termasuk
  LEARNING_SHARE dan DECISION_NEEDED, amplop MSG-GBG, maks 2 hop.
- **Matriks 10 agen** dengan peran graph masing-masing.
- **Gerbang statistik yang menegakkan** (D109-G) — pola lemah tertahan
  otomatis; pelajaran statistik tidak bisa "dilupakan" karena gerbangnya kode.
- **Tes Diagnostik pipeline** (129 tes) + tes Space (AG) — pengawal regresi.
- **Penanda siklus agen ke-10** (D89-G/D90-G, `penanda_analisis.json`) —
  pemicu resmi setiap siklus belajar: sinkron manual selesai + 8 jenis
  peristiwa.
- **DECISIONS.md + CHANGELOG.md** — memori keputusan yang sudah berjalan;
  Lapis S menambahkan lapisan *yang dapat dibaca mesin* di sampingnya.

## Arsitektur putaran belajar

```
        ┌──────────────────── SIKLUS (sinkron manual / gelombang / ronde QA) ───────────────────┐
        │                                                                                       │
        │  1. MUAT DIGEST ──► 2. KERJA ──► 3. GERBANG & TES ──► 4. CATAT RUN ──► 5. KLASIFIKASI  │
        │   (LEARNING_         (modul/       (statistik,          (RUN_LOG.       kegagalan ke    │
        │    DIGEST.md)          agen)         Diagnostik, QA)      jsonl)         REGISTRI ──────┤
        │        ▲                                                              │                 │
        │        │                                                              ▼                 │
        │        │                                                    pengawal permanen baru    │
        │        │                                                    (tes/cek/aturan gerbang)  │
        │        │                                                              │                 │
        │        └──────────── 7. DIGEST BARU ◄── 6. PAPAN SKOR ◄───────────────┘                 │
        │              (SCOREBOARD.md dihitung kode dari RUN_LOG)                                 │
        └───────────────────────────────────────────────────────────────────────────────────────┘
                     USULAN PERBAIKAN (DECISION_NEEDED) ──► nilai BAYANGAN ──►
                     gerbang manusia bila menyentuh kontrak/skema/ambang/
                     kalibrasi/anchor ──► adopsi tercatat + bukti skor ──►
                     cabut kembali (rollback tercatat) bila skor tak membaik
```

### 1. Substrat belajar (kode + data, bukan hanya dokumen)

| Komponen | Berkas | Isi |
|---|---|---|
| Log pengalaman run | `docs/learning/RUN_LOG.jsonl` | Satu baris JSON per siklus/run: jenis, hasil gerbang, angka tes, pola terbit/ditahan, keberhasilan sinkron, koreksi user, token konteks chat, kegagalan (dengan id registri), catatan. Ditulis oleh `learning_cycle.py append` atau manual terstruktur. |
| Registri kesalahan | `docs/learning/ERROR_REGISTRY.json` (+ tampilan `ERROR_REGISTRY.md` yang dihasilkan kode) | Per kejadian: id (E-01…), tanggal, klasifikasi taksonomi, akar sebab, **pengawal permanen** yang lahir darinya (tes/cek/aturan + rujukan keputusan), status pengawal, dan field **`dicatat_oleh`** (agen pencatat; **wajib untuk entri baru sejak D159-G** — entri lama yang penulisnya tak terlacak bertanda jujur `tidak terlacak (entri pra-D159-G)`, tidak dikarang). |
| Indeks pesan & buku besar tanggapan | `docs/learning/INDEKS_PESAN.md` (dihasilkan kode, SI-63) | Indeks semua amplop pesan MSG-GBG dari dokumen ronde + status tanggapan yang **diturunkan dari rujukan** (REF/sitasi/rentang), bukan diklaim; `cek-substrat` memperingatkan secara bernama untuk pesan teralamat meminta-tindakan yang melewati satu siklus tanpa tanggapan tercatat, ronde tercatat (sejak D135-G) tanpa entri RUN_LOG, dan entri registri tanpa field `dicatat_oleh`. |
| Digest belajar | `docs/learning/LEARNING_DIGEST.md` (dihasilkan kode) | Ringkasan pelajaran terbaru + pengawal aktif + sorotan papan skor + usulan terbuka. **Langkah awal resmi setiap siklus agen**: baca digest sebelum bekerja. |
| Papan skor | `docs/learning/SCOREBOARD.md` (dihasilkan kode) | Tren run-ke-run dari RUN_LOG: tingkat lulus gerbang pertama, tes PASS/FAIL, pola terbit vs ditahan, keberhasilan sinkron, koreksi user, token konteks per pertanyaan, kesalahan berulang (target nol). "Lebih baik" harus terbaca dari angka ini, bukan klaim. |
| Mesin siklus | `learning_cycle.py` | `append` (catat run), `check` (periksa run baru terhadap registri: kegagalan sekelas tanpa pengawal = risiko berulang, ditandai), `scoreboard`, `digest`, `indeks-pesan` (SI-63), `all`. |
| Registri usulan | `docs/learning/IMPROVEMENT_PROPOSALS.md` | Usulan perbaikan diri agen/proses berformat baku + status + kelas gerbangnya + rencana nilai bayangan. |

### 2. Taksonomi kegagalan (singkat, terkunci)

`proses-konkurensi` · `integrasi-promosi` · `tes-lingkungan` ·
`konsistensi-tampilan` · `kontrak-data` · `konsistensi-interaksi` ·
`kebenaran-hitung` · `metode-data` · `bukti-statistik` ·
`disiplin-ambang` · `sumber-data-luar` · `alat-luar` ·
`keamanan-rantai-pasok` · `keterbatasan-alat`

### 3. Aturan keras putaran belajar

1. **Kesalahan yang sama tidak boleh terulang dua kali tanpa pengawal.**
   Setiap kegagalan/koreksi masuk registri dengan pengawal permanen
   (tes baru, cek daftar, atau aturan gerbang). `learning_cycle.py check`
   memeriksa run baru: kegagalan yang klasifikasinya cocok dengan entri
   lama tetapi tanpa rujukan pengawal ditandai sebagai RISIKO BERULANG
   dan wajib dilaporkan di laporan siklus itu.
2. **Digest dulu, kerja kemudian.** Setiap siklus agen (terutama siklus
   agen ke-10 pasca-sinkron, ronde QA, dan gelombang pengembangan) mulai
   dengan membaca LEARNING_DIGEST.md. Tercatat di piagam agen.
3. **Papan skor adalah hakimnya.** Klaim "membaik" hanya sah bila angka
   papan skor bergerak (atau dijelaskan kenapa metriknya belum bisa
   bergerak). Perbaikan yang skornya tidak terbukti membaik dalam 2
   siklus penilaian DICABUT kembali (rollback tercatat di DECISIONS).
4. **Usulan perbaikan diri terkendali.** Agen boleh mengusulkan perbaikan
   atas piagam/alur kerjanya sendiri dan atas proses perbaikan itu
   sendiri, berformat DECISION_NEEDED/RECOMMENDATION lewat protokol
   pesan. Penilaian BAYANGAN dulu (bandingkan sebelum/sesudah pada kasus
   lama dari RUN_LOG bila bisa). Kedalaman rekursi: perbaikan atas proses
   perbaikan maksimal **1 tingkat per siklus**.
5. **Tidak ada perubahan diri tanpa jejak.** Setiap adopsi/cabutan
   tercatat di DECISIONS + CHANGELOG beserta bukti skornya.

### 4. Batas keselamatan (tidak dapat ditawar, juga oleh sistem sendiri)

- Sistem TIDAK boleh mengubah sendiri: **anchor beku A1–A10**,
  **kalibrasi beku** (hrMaks 195, hrOutlierBatas 200, siang_standar_jam
  7,0, kebutuhanTidurJam 8), **ambang gerbang statistik** (SK95/FDR +
  ambang proyek), dan **kontrak tes** (tes tidak dilemahkan untuk lulus).
- **Tidak ada pembelajaran yang melemahkan gerbang.** Arah perbaikan
  hanya boleh memperketat bukti atau memperjelas, tidak melonggarkan.
- Yang menyentuh kontrak/skema/ambang/kalibrasi/anchor WAJIB gerbang
  manusia: keputusan user tercatat sebelum berlaku.
- Semua perubahan diri bisa di-rollback dari cadangan terverifikasi.
- Otonomi penuh berlaku DI DALAM putaran belajar; aturan main tetap
  dipegang user. (Selaras prinsip proyek: agen mengusulkan, user
  memutuskan untuk hal kontraktual.)

### 5. Bukti hidup pertama (siklus perdana, 2 Des 2026)

- Registri diisi **14 kejadian nyata terdokumentasi** proyek ini
  (E-01…E-14) — dari penimpaan CHANGELOG saat sinkron #52 sampai pola
  W15b yang gugur gerbang — masing-masing dengan pengawal permanennya
  yang sudah ada (AG46–AG50, T73, T96, D96-G, D108-G, D109-G, dst.) atau
  status terbukanya (E-11 Playwright: pengawal parsial).
- RUN_LOG diisi run-run historis yang angkanya terdokumentasi (siklus
  gelombang, sinkron #52/#53/#54, adopsi statistik, penegakan gerbang)
  — kolom yang tidak terdokumentasi dibiarkan kosong (null), tidak
  dikarang.
- SCOREBOARD + DIGEST perdana dihasilkan kode dari data itu.
- Siklus agen berikutnya (Gelombang A program blueprint) adalah siklus
  pertama yang resmi memuat digest ini di langkah awalnya.

### 6. Hubungan dengan gelombang blueprint

Lapis S adalah lapis LINTAS-GELOMBANG: setiap gelombang A–E program
blueprint (a) memuat digest di awal, (b) mencatat run-nya ke RUN_LOG di
akhir, (c) mengklasifikasikan kegagalannya ke registri, dan (d) papan
skor diperbarui. Dengan begitu program blueprint sendiri menjadi bukti
berjalannya putaran belajar, bukan pekerjaan terpisah.

### 7. Aturan pelaporan & delegasi (ditetapkan user, 2026-12-02 21:31 — D113-G)

- **Laporan Swabelajar wajib** di setiap laporan siklus/gelombang:
  ringkasan (a) usulan-usulan agen pada siklus itu, (b) proses belajar
  yang terjadi (pelajaran baru masuk registri, pengawal permanen yang
  lahir, digest yang dimuat), (c) perbaikan skill/cara kerja agen yang
  diadopsi. Sifatnya **laporan informasi ke user, bukan permintaan
  persetujuan**.
- **Keputusan tidak penting dijalankan langsung** lewat Orchestrator
  sesuai skema, dilaporkan ringkas sesudahnya. Termasuk tidak penting:
  pilihan metode di dalam modul yang sudah disetujui, penambahan
  tes/cek, perbaikan redaksi/dokumentasi, urutan kerja internal,
  adopsi pelajaran ke digest, perbaikan cara kerja agen yang tidak
  mengubah kontrak.
- **Keputusan penting tetap DECISION_NEEDED ke user sebelum
  dijalankan**: perubahan kontrak/skema data, ambang gerbang
  statistik/kualitas, kalibrasi beku, anchor beku, penghapusan
  fitur/pola terbit, dan apa pun yang mengubah janji tampilan ke user
  secara berarti.
- **Bila ragu termasuk penting atau tidak: perlakukan sebagai
  penting** (naikkan), jangan menebak turun.

### 8. Permintaan Skill oleh Agen (ditetapkan user, 2026-12-02 22:14 — D119-G)

User menetapkan mekanisme permintaan skill: setiap agen boleh meminta
skill yang dibutuhkannya untuk menambal kelemahan pada dirinya atau
pada sistem, dan pemasangan skill GitHub yang memang diperlukan dan
relevan diizinkan lewat jalur aman proyek. Isi mekanisme:

1. **Hak meminta.** Setiap agen BOLEH mengajukan permintaan skill ke
   Agen R&D (Research & Development) — atau agen yang memegang peran
   riset — ketika agen menemukan kelemahan pada dirinya atau pada
   sistem dan berusaha menambal celah itu / menaikkan kualitas
   pekerjaannya.
2. **Format permintaan.** Entri registri baru di
   `docs/learning/SKILL_REQUESTS.md` + pesan protokol jenis
   HELP_REQUEST topik "skill" sesuai docs/SISTEM_MULTIAGEN.md. Isi
   wajib: agen peminta, kelemahan/celah yang ditemukan (dengan bukti:
   kasus/run yang gagal atau terbatas), kemampuan yang dibutuhkan,
   tugas yang terdampak, dan urgensi.
3. **Tugas Agen R&D atas permintaan itu.** Cari kandidat (GitHub lewat
   Agent Reach sesuai aturan pelengkap + alat web bawaan), verifikasi
   repo (lisensi, pemeliharaan, isi dibaca), uji coba terukur
   (bayangan/terisolasi, pola uji ruptures/pingouin & adopsi K-Dense),
   lalu putusan ADOPSI/TOLAK beralasan bukti — dilaporkan di Laporan
   Swabelajar siklus berikutnya.
4. **Pemasangan yang diizinkan.** Pemasangan skill GitHub yang
   terbukti perlu + relevan DIIZINKAN user (pernyataan user
   2026-12-02 22:14) DENGAN jalur aman proyek yang sudah terkunci:
   arsip dibaca sebagai data (bukan download-and-run / `npx skills
   add`), pasang terisolasi sebagai dokumen, skrip pendamping = data
   mati sampai aktivasi terpisah terukur, tanpa kredensial/kunci apa
   pun. Bila sebuah paket memicu penandaan keamanan sistem (pola
   kasus Agent Reach) ATAU butuh kredensial/login ATAU aktivasi skrip
   eksekusi — itu naik menjadi keputusan user dulu, tidak dipasang
   langsung.
5. **Kelas delegasi (sesuai D113-G).** Permintaan + riset +
   pemasangan dokumen jalur-aman = keputusan TIDAK penting (jalan
   lewat Orchestrator, dilaporkan). Yang penting tetap naik ke user:
   kredensial, aktivasi skrip, penandaan keamanan, perubahan
   kontrak/ambang.
6. **Sapuan kebutuhan skill berkala (SI-65, D159-G —
   2026-12-04).** Mekanisme butir 1–5 bersifat menunggu agen
   mengajukan; verifikasi skema 2026-12-04 (D157-G) membuktikan
   jalur itu hidup tetapi jarang dipakai (satu permintaan dalam
   dua hari). Karena itu setiap siklus belajar/riset WAJIB memuat
   satu langkah eksplisit **sapuan kebutuhan skill**: Orchestrator
   (bersama System R&D) menanyakan celah kemampuan kepada setiap
   agen pemilik bidang — bukan menunggu pengajuan — dan hasilnya
   dicatat pada siklus yang sama: celah yang dirasakan dicatat
   sebagai entri baru di `docs/learning/SKILL_REQUESTS.md`
   mengikuti format baku, dan agen yang tidak merasakan celah
   dicatat eksplisit sebagai "tidak ada celah yang dirasakan"
   beserta alasan singkatnya, supaya ketiadaan permintaan tidak
   lagi ambigu antara "tidak ada celah" dan "tidak ditanya".
   Sapuan perdana dijalankan pada ronde D159-G (hasilnya di
   SKILL_REQUESTS.md, bagian Sapuan Kebutuhan Skill Perdana).


### 9. Pola Tinjau Elephant–Goldfish (EGM) (perintah user, 2026-12-02 22:43 — D121-G)

Pola kerja dari plugin open-source Google `elephant-goldfish-model`
(Apache-2.0; 8 skill terpasang sebagai dokumen di `~/workspace/custom-skills/`,
payung `EGM_NOTES.md`): **"Design with an elephant. Review with a goldfish."**
Diterapkan sebagai disiplin proses Lapis S, bukan mesin baru:

1. **ELEPHANT — penyusun berk konteks penuh.** Agen penyusun draf (atau
   Orchestrator atas nama agen itu) memegang seluruh konteks proyek —
   keputusan tercatat, digest belajar, registri kesalahan, data nyata —
   dan menyusun drafnya: spesifikasi gelombang, usulan perbaikan (SI),
   dan dokumen DECISION_NEEDED. Skill pendukung: `egm-brainstorm`
   (ide → hipotesis/brief terstruktur) dan `egm-draft` (brief → draf
   per bagian), pemilik R&D dan AI Engineer & Insight.
2. **GOLDFISH — peninjau konteks-segar (wajib untuk draf berarti).**
   Draf di atas perubahan remeh (spesifikasi gelombang, usulan SI yang
   menyentuh cara kerja agen lain, dokumen DECISION_NEEDED, spesifikasi
   fitur) WAJIB melewati satu lintasan tinjau oleh peninjau yang hanya
   menerima **dokumen draf + sumber yang dirujuknya** — TANPA riwayat
   percakapan penyusunannya. Peninjau memeriksa empat hal: asumsi yang
   tak terucap, kejelasan (bisakah pihak tanpa konteks menjalankannya),
   kesesuaian dengan kode/data nyata yang dirujuk, dan risiko
   implementasi. Pemilik peran Goldfish: Verification Gate dan
   Diagnostics Supervisor (skill `egm-review`, `egm-review-loop`; prompt
   peninjau di `~/workspace/custom-skills/egm-reviewers/`).
3. **RESOLVE — temuan harus berakhir jelas.** Orchestrator menyelesaikan
   temuan Goldfish ala `egm-resolve`: setiap temuan ditindaklanjuti pada
   draf, ATAU dicatat alasannya bila tidak ditindaklanjuti — tidak ada
   temuan yang menguap. Penyelesaian tercatat bersama drafnya (di dokumen
   usulan/spesifikasi terkait atau registri SI).
4. **DRIFT — pemeriksaan penyimpangan berkala.** Konsep `egm-drift-report`
   diadopsi sebagai jenis pemeriksaan berkala: membandingkan dokumen
   sistem (graph, piagam, dokumen desain, katalog) dengan kode/data
   nyatanya dan melaporkan penyimpangannya apa adanya. Terdaftar sebagai
   tugas berkala di piagam Diagnostics Supervisor dan R&D; contoh mini
   perdana (graph.yaml ↔ agents.json ↔ piagam) ada di
   `docs/penerapan-egm-pertama.md`. Pemeriksaan penuh = siklus tersendiri.
5. **Batas pola ini.** Tinjauan Goldfish adalah penasihat proses: ia
   TIDAK menggantikan dan TIDAK melemahkan gerbang statistik yang
   menegakkan (D108-G/D109-G), kontrak skema, suite tes, atau gerbang
   keputusan user (D113-G). Draf yang lolos Goldfish tetap tunduk pada
   semua gerbang itu. Untuk iterasi kecil (revisi remeh, perbaikan bug)
   cukup protokol ringkas `egm-lite`, terbuka untuk semua agen.

### 10. Pemberdayaan agen rancangan graph pada permintaan general (mandat user, 2026-12-03 08:16 — D133-G)

Aturan operasi ini ditetapkan user karena pekerjaan general selama ini
terlalu sering dikerjakan pelaksana teknis generik yang dipanggil
langsung, sehingga agen-agen rancangan graph tidak ikut bekerja dan
tidak bertambah pengetahuannya — padahal merekalah pemilik piagam,
peran, pemicu, dan skill pendukung yang dibutuhkan pekerjaan itu.
Berlaku untuk SEMUA permintaan general user: mencari dan memperbaiki
bug, fitur baru, audit, riset, dan sejenisnya.

1. **Setiap pekerjaan general mempunyai pemilik dari agen rancangan.**
   Pemiliknya adalah agen yang bidangnya berkepentingan:
   - audit → agen pemilik area yang diaudit, bersama `verification-gate`
     dan/atau `diagnostics-supervisor` sesuai jenis auditnya;
   - riset — algoritma, pipeline, bug, solusi, alternatif →
     `research-development` (Agen R&D), dibantu agen bidang terkait;
   - fitur baru → agen pemilik domain fitur itu;
   - temuan pola dan wawasan data → `ai-engineer-insight`;
   - pekerjaan jalur sinkron dan data → `orchestrator`,
     `data-ingestion`, dan `computation` sesuai pipeline-nya.
   Tidak ada pekerjaan general yang berjalan tanpa pemilik rancangan.
2. **Pelaksana bekerja atas nama dan di bawah piagam pemilik.**
   Pelaksana teknis — termasuk subagen pelaksana yang dipanggil untuk
   menjalankan pekerjaan — bekerja atas nama agen rancangan pemilik dan
   mengikuti piagamnya: tugas inti, batas wewenang, pemicu, dan skill
   pendukung yang tercatat di piagam itu (termasuk aturan pakai skill
   Bagian 8). Pelaksana BUKAN agen generik lepas. Muse berperan sebagai
   koordinator/Orchestrator: menyusun brief atas nama agen pemilik,
   memeriksa hasil terhadap bukti, mengintegrasikan antar agen, dan
   melaporkan — bukan mengambil alih kepemilikan pekerjaan.
3. **Pembelajaran wajib pulang ke saluran sistem.** Hasil pekerjaan,
   temuan, dan pembelajaran dicatat lewat saluran sistem multi-agen
   yang sudah ada, sesuai jenisnya: pesan protokol MSG-GBG
   (PROBLEM_REPORT / SOLUTION_OFFER / RECOMMENDATION / LEARNING_SHARE /
   DECISION_NEEDED), `LEARNING_DIGEST`, `ERROR_REGISTRY`, `SCOREBOARD`,
   registri `SKILL_REQUESTS`, dan registri proposal perbaikan. Inilah
   mekanisme agen rancangan belajar: pengetahuan yang tidak tercatat di
   saluran ini tidak menempel pada agen pemiliknya, dan pekerjaan yang
   hasilnya hanya berhenti di laporan chat dianggap BELUM SELESAI.
4. **Laporan ke user menyebut pemiliknya.** Setiap laporan hasil atas
   permintaan general menyebut agen rancangan pemilik sebagai
   penanggung jawab pekerjaan dan Muse sebagai koordinator/
   Orchestrator, melengkapi aturan pelaporan Bagian 7 (D113-G) dan
   aturan penyebutan penanggung jawab/pelaksana dari user
   (2026-12-03 08:10).
5. **Batas aturan ini.** Aturan ini mengatur CARA bekerja, bukan isi
   sistem: ia tidak mengubah anchor A1–A10, ambang gerbang, kalibrasi
   beku, kontrak skema, susunan agen, matriks routing, batas wewenang
   antar agen, maupun batas keselamatan Bagian 4. Keputusan penting
   tetap naik ke user sesuai Bagian 7; perubahan kontrak/skema tetap
   DECISION_NEEDED; pekerjaan yang terikat disiplin langkah Fase 0
   tetap tunduk pada aturan langkahnya.

#### Klarifikasi 2026-12-03 14:24 — perintah spesifik dijalankan agen yang piagamnya menugaskannya (D146-G)

Instruksi user 2026-12-03 14:24 WIB: "gunakan agent yang memang
tugasnya untuk menjalankan perintah spesifik", ditegaskan lagi
oleh user 14:26 WIB: "iya jangan pernah mengambil peran sendiri"
(larangannya diatur di butir 2). Klarifikasi ini mempertegas
aturan Bagian 10 ini untuk perintah dan instruksi spesifik —
bukan hanya permintaan general:

1. **Satu pemilik eksekusi per jenis perintah.** Setiap perintah
   atau instruksi spesifik dijalankan oleh agen rancangan yang
   PIAGAMNYA memang menugaskan jenis perintah itu sebagai tugas
   intinya. Pelaksana teknis bekerja atas nama agen tersebut dan
   di bawah piagam + daftar tugasnya — persis pola butir 2 di
   atas, kini ditegaskan berlaku juga untuk perintah spesifik
   dan operasional, bukan hanya pekerjaan general.
2. **Larangan tegas: koordinator tidak pernah mengambil peran
   agen rancangan sendiri.** Penegasan user 2026-12-03 14:26
   WIB: "iya jangan pernah mengambil peran sendiri".
   Koordinator (Muse agen induk) TIDAK PERNAH mendiagnosis,
   memperbaiki hitung, meriset, memverifikasi gerbang, atau
   menjalankan jenis perintah lain apa pun atas namanya
   sendiri. Peran koordinator HANYA: memetakan perintah ke
   agen pemiliknya, mendelegasikan, memverifikasi hasil
   terhadap bukti, mencatat ke saluran sistem, dan melaporkan
   atas nama agen pemiliknya. Hasil yang dihasilkan
   koordinator atas namanya sendiri — bukan atas nama agen
   pemilik di bawah piagamnya — melanggar aturan ini.
3. **Pemetaan baku jenis perintah → agen penanggung jawab
   eksekusi** (disusun dari piagam agen yang ada; klarifikasi ini
   tidak menciptakan peran baru):

   | Jenis perintah | Agen penanggung jawab eksekusi |
   |---|---|
   | Menjalankan sinkron & memuat hasil (run, transisi, terbit/karantina, susulan) | `orchestrator` — dibantu `data-ingestion`, `computation`, dan `verification-gate` pada mata rantainya masing-masing |
   | Penarikan data Garmin, penyimpanan mentah, penulisan history.db | `data-ingestion` |
   | Perhitungan, perbaikan hitung, perakitan snapshot | `computation` |
   | Verifikasi gerbang (validasi skema, suite tes, putusan terbit/blokir) | `verification-gate` |
   | Diagnosis insiden & pola antar-run, pengawasan graph dan substrat | `diagnostics-supervisor` |
   | Perubahan tampilan & perbaikan frontend Space | `frontend-qa-uiux` |
   | Riset (metode, paper, alat, solusi/alternatif), audit graph, permintaan & penilaian skill | `research-development` |
   | Analisis data, penemuan pola & wawasan, usulan fitur analisis | `ai-engineer-insight` — pelaksanaan modul hitungnya oleh `computation` |
   | Perilaku chat AI (konteks 3 lapis, guardrails, lantai faktual) | `ai-chat-guardrails` |
   | Pencatatan substrat belajar (RUN_LOG, registri, digest, scoreboard, penjemputan, penilaian gerbang) | setiap agen pemilik mencatat hasil pekerjaannya lewat saluran substrat; kelengkapan dan kesegarannya diawasi `diagnostics-supervisor` |
   | Keputusan penting (anchor, kontrak, skema, kalibrasi, ambang, susunan agen) | bukan eksekusi agen — `human-gate` (user) lewat DECISION_NEEDED |

4. **Jenis perintah yang belum punya pemilik piagam** dinyatakan
   terbuka di laporan ke user dan dipetakan dulu oleh
   Orchestrator sebelum dikerjakan: Orchestrator menunjuk
   pemilik berdasarkan piagam terdekat, atau — bila pemetaan
   itu menyentuh susunan agen/peran — menaikkannya sebagai
   DECISION_NEEDED ke user. Jenis perintah seperti itu TIDAK
   dikerjakan agen generik atau koordinator secara mandiri.
5. **Batas klarifikasi.** Klarifikasi ini hanya menegaskan
   aturan penugasan eksekusi; ia tidak mengubah susunan agen,
   isi piagam, anchor A1–A10, ambang gerbang, kalibrasi beku,
   kontrak skema, maupun batas keselamatan Bagian 4.

#### Perluasan 2026-12-03 14:28 — semua pekerjaan lewat agen berwenang (D147-G)

Perluasan resmi klarifikasi D146-G di atas, atas instruksi user
2026-12-03 14:28 WIB: "ingat gunakan agent yang berwenang.
semua sekarang lewat agent".

1. **Cakupan diperluas: dari perintah spesifik menjadi SEMUA
   pekerjaan.** Larangan koordinator mengambil peran sendiri
   (butir 2 klarifikasi D146-G) dan aturan satu pemilik eksekusi
   per jenis perintah (butir 1) kini berlaku untuk SEMUA
   pekerjaan dalam konteks sistem pengembangan ini — permintaan
   general, perintah spesifik, maupun pekerjaan operasional dan
   pencatatan — tanpa kecuali berdasarkan ukuran atau jenis
   pekerjaannya. Semua lewat agen berwenang sesuai pemetaan
   baku butir 3 klarifikasi D146-G.
2. **Peran koordinator tidak berubah, kini tanpa celah cakupan.**
   Koordinator (Muse agen induk) hanya memetakan,
   mendelegasikan, memverifikasi hasil terhadap bukti,
   mencatat, dan melaporkan atas nama agen pemiliknya — untuk
   setiap pekerjaan, bukan hanya pekerjaan yang disebut
   perintah.
3. **Batas perluasan.** Perluasan ini hanya memperluas cakupan
   aturan penugasan yang sudah ada; pemetaan baku, susunan
   agen, isi piagam, anchor A1–A10, ambang gerbang, kalibrasi
   beku, kontrak skema, dan batas keselamatan Bagian 4 tidak
   berubah.

### 11. Konvensi reservasi nomor keputusan & entri (W-04, D135-G)

Lahir dari tabrakan nyata 2026-12-03: dua ronde paralel sama-sama
mengambil nomor D129-G/Entri 63-G, dan perbaikan nomornya memakan
satu entri tersendiri (Entri 65-G). Nomor keputusan (D...-G) dan
nomor entri CHANGELOG (Entri ...-G) adalah identitas tunggal —
konvensi ini menguncinya:

1. **Satu ronde, satu pemilik nomor.** Koordinator ronde adalah
   satu-satunya yang mengambil nomor untuk ronde itu; ronde yang
   berjalan paralel WAJIB dikoordinasikan nomornya sebelum
   menulis, bukan sesudah.
2. **Baca ekor → tulis nomor → verifikasi, dalam SATU langkah
   tak terputus.** Agen membaca nomor terakhir di DECISIONS.md
   dan CHANGELOG.md, menulis nomor berikutnya, lalu SEGERA
   memverifikasi nomor itu tertulis tepat satu kali — ketiga
   langkah dalam satu rangkaian kerja yang sama, tanpa jeda
   ronde lain di antaranya.
3. **Nomor yang sama tidak boleh diklaim dua ronde.** Bila
   verifikasi menemukan ganda, ronde yang menulis TERAKHIR yang
   menomori ulang (pola perbaikan D130-G/Entri 65-G), dan
   tabrakannya dicatat sebagai pelajaran.
4. **Uji kepatuhan mekanis:** `python3 learning_cycle.py
   cek-nomor` membaca semua judul `## D...-G` dan
   `## Entri ...-G`, melaporkan nomor terakhir + daftar ganda,
   dan keluar dengan kode 1 bila ada ganda. Keadaan saat
   konvensi ini ditulis (D135-G): BERSIH — keputusan terakhir
   D134-G, entri terakhir Entri 69-G, tanpa ganda.

### 12. Dua lapisan tes: hermetik (perilaku) vs keadaan (data tersimpan) (SI-10, D136-G)

Lahir dari audit ulang sistem 2026-12-03 (W-01/E-22): seluruh suite
pipeline menilai keadaan hidup, sehingga perubahan data yang sah
berulang kali terbaca sebagai FAIL. Atas persetujuan user
2026-12-03 (bundel MSG-GBG-20261203-003 + SI-10), arsitektur tes
resmi dua lapisan:

1. **Lapisan KEADAAN** — `tests_pipeline.py` (145 tes). Menilai data
   tersimpan (history.db + snapshot terbaru) sebagaimana adanya.
   Tetap dijalankan gerbang sinkron persis seperti sebelumnya;
   tidak ada asersi yang dihapus atau dilemahkan oleh pemisahan
   ini. Hasil lapisan ini adalah **pemeriksaan keadaan** dan
   dilaporkan sebagai keadaan — FAIL di sini pertama-tama berarti
   "keadaan berubah", dan baru berarti regresi kode bila lapisan
   hermetik ikut gagal atau perubahan keadaan itu sendiri tidak sah.
2. **Lapisan HERMETIK** — `tests_hermetik.py` (H01..H06). Menilai
   **perilaku** kode atas fixture yang dibekukan dari raw store
   (`harness/fixtures/fixture_hermetik_v1.json` — payload Garmin
   nyata jendela 2026-11-16..2026-11-29, dibekukan oleh
   `harness/bangun_fixture_hermetik.py`; rekomendasi riset R&D:
   putar-ulang payload tersimpan). Berjalan kapan pun dengan
   `python3 tests_hermetik.py`, tanpa membaca DB/snapshot produksi
   (GARMIN_HOME diarahkan ke direktori sementara), tanpa jaringan.
   Kegagalan di lapisan ini adalah regresi perilaku kode.
3. **Aseri berbentuk aturan.** Aseri yang mengunci hitungan sesaat
   dari data nyata dipindahkan ke bentuk aturan yang sebenarnya
   dikontrakkan (preseden pertama: SI-09 pada T93 — pendukung
   >= 3 konfigurasi sesuai aturan terbit D108-G, bukan tepat 5;
   nilai acuan lain di cek yang sama tidak berubah). Aseri atas
   data fixture/sintetis tetap boleh persis — datanya tetap.

### 13. Mandat riset & optimasi berkelanjutan enam dimensi (mandat user, 2026-12-04 00:38 — D156-G)

User menegaskan tetap memakai sistem seperti sekarang (jalur:
kode menghitung, gerbang statistik memutuskan, pemeriksa
memverifikasi, AI mengusulkan/menyusun di dalam harness — disebut
user 2026-12-04 00:32 sebagai salah satu jalur terbaik) dan
memerintahkan Muse + agen-agen untuk TERUS riset dan belajar
mengoptimalkan sistem dari semua sisi — UI/UX (tampilan &
pengalaman pengguna), data, statistik, komputasi, AI (kecerdasan
buatan), dan ML (pembelajaran mesin) — agar proyek terus
berkembang: berkualitas, valid, dapat dipercaya, dan memperoleh
fitur baru yang valid, berguna, dan berkelas.

- Dokumen mandat + agenda lengkap: `docs/AGENDA_RISET_BERKELANJUTAN.md`
  (enam dimensi + pemiliknya, standar bukti, aturan pelaporan,
  usulan irama kerja, batas mandat). Pesan pengarsip:
  MSG-GBG-20261204-002.
- Standar bukti yang mengikat mandat ini adalah standar proyek
  yang sudah berlaku: banding head-to-head, ukur sebelum–sesudah,
  yang tidak terbukti positif dibalik/ditandai; vonis negatif
  dicatat dengan buktinya; angka dihitung kode.
- Aturan pelaporan Bagian 7 berlaku penuh, ditambah aturan glos
  user 2026-12-03 23:44 (setiap kode dalam laporan ke user
  disertai makna awam pada penyebutan pertama).
- Mandat ini BUKAN persetujuan atas butir tertahan mana pun
  (status IDE/PERLU KEPUTUSAN butir-butir tercatat tidak berubah)
  dan TIDAK membuat jadwal otomatis; irama di dokumen agenda
  adalah usulan irama kerja (pemicu peristiwa + siklus berkala
  per dimensi + titik kalender pertumbuhan data).
- Keputusan penting tetap selalu naik ke user (Bagian 7): kini
  ditegaskan termasuk kredensial & data keluar ke pihak luar.

### 14. Penegasan skema komunikasi & belajar antar-agen (mandat user, 2026-12-04 07:39 — D157-G)

User memerintahkan: pastikan skema komunikasi dan belajar
antar-agen TETAP BERJALAN — bila ada kesalahan, bug, atau
ketidaksesuaian, agen dapat saling berkomunikasi dan belajar sesuai
wewenangnya, agar masalah ke depan ditangani dengan lebih banyak
wawasan dan konteks (lebih efisien, efektif, dan pintar menyusun
sistem dan aplikasi ini ke depannya). Pembelajaran dan komunikasi
antar-agen juga dapat mengusulkan fitur baru yang mungkin dan
bermanfaat; skema permintaan skill tetap berlaku bila agen
membutuhkannya.

Verifikasi berbasis bukti pada ronde yang sama (penanggung jawab:
Orchestrator, pemegang protokol komunikasi antar-agen, bersama
Diagnostics Supervisor, pengawas kelengkapan & kesegaran substrat
belajar) menyimpulkan skema ini HIDUP dan dipakai, dengan titik
lemah jujur yang tercatat di bawah:

- **Protokol pesan MSG-GBG hidup.** 107 pesan unik terarsip
  (31 pada 2 Des, 73 pada 3 Des, 3 pada 4 Des sampai ronde ini);
  amplop lengkap (DARI/KE/JENIS/TOPIK/PRIORITAS/BUKTI/TINDAK
  LANJUT/BATAS TANGGAPAN) dipakai nyata — contoh terakhir
  MSG-GBG-20261204-003 (diagnosis gerbang sinkron #67) yang
  batas tanggapannya adalah keputusan user dan sedang dieksekusi
  ronde perbaikan yang berjalan. Kewajiban tanggapan (aturan
  anti-chaos Bagian 4.4 dokumen SISTEM_MULTIAGEN: terima / tolak +
  alasan, maks siklus berikutnya; maks 2 hop; konflik operasional
  diputuskan Orchestrator, konflik kontrak/skema naik sebagai
  DECISION_NEEDED ke Human Gate) berjalan dalam praktik rantai
  ronde — rantai terkaya: rangkaian E-21 (pesan 044 → 045/046 →
  047 → 048 → 049 → 050/051/052 → 053 → 054, termasuk penolakan
  penutupan dan pembukaan kembali atas bukti hidup).
- **Substrat belajar hidup dan segar.** RUN_LOG memuat semua ronde
  3–4 Des termasuk entri otomatis sinkron #67 dari kait SI-11
  (sync.py mencatat run-nya sendiri); SCOREBOARD dan
  LEARNING_DIGEST diregenerasi sampai diagnosis gerbang #67;
  ERROR_REGISTRY 29 entri (E-01 s.d. E-29) dengan status pengawal
  jujur yang terpelihara (E-22 baru ditambah instans W08 oleh
  diagnosis #67); IMPROVEMENT_PROPOSALS sampai SI-62.
- **Jalur usulan fitur oleh agen hidup.** Contoh tercatat
  terakhir: SI-59 s.d. SI-62 lahir dari penilaian agen LLM
  eksternal (System R&D + AI Engineer & Insight + AI Chat
  Guardrails, 4 Des); sebelumnya SI-56 s.d. SI-58 (riset AI
  belajar mandiri) dan SI-50 s.d. SI-55 (penilaian arsitektur) —
  semua lahir dari pembelajaran/penilaian agen dan terdaftar
  dengan pengusul, kelas, dan status.
- **Jalur permintaan skill hidup tetapi jarang dipakai.**
  SKILL_REQUESTS baru memuat satu permintaan yang pernah diproses
  ujung-ke-ujung: SR-01 (3 Des, Frontend QA + Verification Gate)
  — DIRISET lalu DITOLAK untuk pemasangan oleh System R&D
  beralasan bukti (celahnya metode, bukan skill), dengan
  rekomendasi metode internal tiga lapis. Dua titik lemah:
  (i) hanya satu permintaan dalam dua hari ronde yang sangat
  padat — mekanismenya terbukti sekali, belum menjadi kebiasaan;
  (ii) tindak lanjut rekomendasi tiga lapis SR-01 belum
  tereksekusi penuh sebagai ronde Space (probe store-live
  baca-saja terbukti sebagian lewat uji terkendali W-02/D137-G
  di salinan sandbox; invarian uji-diri Diagnostik dan fikstur
  kontrak berversi masih berupa usulan).
- **Titik lemah jujur lain (sisa E-26):** kesegaran status usulan
  SI dan pengarsipan pesan MSG-GBG masih disiplin manual ronde,
  di luar jangkauan penegak kode — tidak ada buku besar tanggapan
  terpusat dan tidak ada pemeriksa yang memverifikasi setiap
  pesan teralamat sudah ditanggapi. Protokol ini adalah tata
  kelola dokumen, bukan runtime mesin (batas jujur yang sudah
  dinyatakan di SISTEM_MULTIAGEN Bagian 6): pesan "terkirim"
  berarti terarsip di dokumen ronde dan dirujuk ronde berikutnya.

Elemen aktif skema yang ditegaskan mandat ini (bunyi tetap):
pesan sebaya adalah usulan, bukan perintah; wajib tanggapan
terima / tolak + alasan maks siklus berikutnya; maks 2 hop;
konflik operasional diputuskan Orchestrator; kontrak/skema/
ambang/kalibrasi/anchor selalu DECISION_NEEDED ke user; agen
boleh mengusulkan fitur baru lewat registri IMPROVEMENT_PROPOSALS;
agen boleh meminta skill ke System R&D lewat registri
SKILL_REQUESTS dan jalur aman proyek; setiap kesalahan/bug/
ketidaksesuaian wajib tercatat di ERROR_REGISTRY dan masuk
LEARNING_DIGEST agar menjadi konteks penanganan berikutnya;
digest adalah langkah awal resmi setiap siklus agen (D112-G).

Tiga usulan perbaikan titik lemah dirumuskan dan terdaftar pada
ronde ini (dirumuskan saja, tidak diterapkan): SI-63 (indeks
pesan & buku besar tanggapan terpusat), SI-64 (eksekusi sisa
rekomendasi metode tiga lapis SR-01), SI-65 (sapuan kebutuhan
skill berkala pada siklus belajar).

Pesan pengarsip ronde ini:

```
MSG-GBG-20261204-004
DARI: Orchestrator (pemegang protokol komunikasi antar-agen) +
      Diagnostics Supervisor (pengawas kelengkapan & kesegaran
      substrat belajar)
KE: semua agen rancangan; salinan Muse (agen induk)
JENIS: LEARNING_SHARE + PROPOSAL
TOPIK: Penegasan user 2026-12-04 07:39 — skema komunikasi &
       belajar antar-agen tetap berjalan (D157-G) + hasil
       verifikasi hidupnya skema
PRIORITAS: normal
BUKTI: hitungan pesan terarsip 31/73/3 per 2/3/4 Des; amplop
       MSG-GBG-20261204-003; ekor RUN_LOG/SCOREBOARD/
       LEARNING_DIGEST sampai diagnosis-gerbang-67;
       ERROR_REGISTRY 29 entri; IMPROVEMENT_PROPOSALS
       SI-01 s.d. SI-62; SKILL_REQUESTS SR-01
TINDAK LANJUT: agen meneruskan elemen aktif skema sesuai
       wewenangnya; SI-63/SI-64/SI-65 menunggu giliran
       pelaksanaan sesuai kelasnya
BATAS TANGGAPAN: siklus kerja berikutnya
```

**Tambahan penegasan (perintah user, 2026-12-04 07:41 — masih
D157-G):** dua penegasan kekal ditambahkan user pada ronde yang
sama dan menjadi bagian bunyi mandat ini:

1. **Penegasan kekal.** Protokol skema komunikasi & belajar ini
   dipakai TERUS-MENERUS ke depan — bukan masa percobaan, bukan
   fase sementara. Ia hanya berubah lewat keputusan user tercatat
   yang baru, sama seperti mandat lain di dokumen ini.
2. **Prinsip memori belajar bersama.** Pada setiap kegiatan,
   BUKAN hanya satu agen yang dapat memberi substrat
   pembelajaran — setiap agen bisa dan boleh menambahkan
   pembelajaran ke MEMORI BELAJAR YANG SAMA untuk semua agen
   (ERROR_REGISTRY, LEARNING_DIGEST, IMPROVEMENT_PROPOSALS,
   RUN_LOG, SKILL_REQUESTS), sesuai wewenangnya. Setiap agen
   berhak dan dianjurkan berkontribusi; kelengkapan dan
   kesegaran substrat bersama diawasi Diagnostics Supervisor.

   Bukti sebaran kontribusi pada verifikasi ronde ini:
   - IMPROVEMENT_PROPOSALS (SI-01 s.d. SI-65): kesembilan agen
     kerja tercatat sebagai pengusul atau rekan pengusul —
     System R&D, Orchestrator, AI Engineer & Insight,
     Computation, Data Ingestion, Verification Gate, Diagnostics
     Supervisor, Frontend QA, AI Chat Guardrails.
   - RUN_LOG (71 run): catatan run menyebut peran kesembilan agen
     (Diagnostics Supervisor 13 run, AI Engineer & Insight 13,
     Computation 12, Orchestrator 10, System R&D 9, Verification
     Gate 8, Data Ingestion 6, AI Chat Guardrails 5, Frontend QA
     2) — tidak didominasi satu-dua agen; dua teratas masing-masing
     hanya ±18% penyebutan.
   - ERROR_REGISTRY (29 entri): asal temuan tersebar lintas
     bidang — pipa sinkron (E-01/E-02/E-10/E-19/E-24), lingkungan
     tes (E-03/E-15/E-16/E-17/E-22), tampilan & QA (E-04/E-05/
     E-06/E-20/E-29), kebenaran hitung (E-07/E-18), statistik
     pola (E-09/E-12/E-28), perkakas luar (E-13/E-14), substrat &
     tata kelola (E-21/E-23/E-25/E-26/E-27). LEARNING_DIGEST
     dihasilkan kode dari registri + papan skor + usulan terbuka,
     jadi pelajaran semua agen masuk digest yang sama yang wajib
     dibaca setiap agen di awal siklusnya (D112-G).
   - Catatan jujur sebaran: kontribusi Frontend QA paling tipis
     di narasi RUN_LOG (2 dari 71) karena ronde-rondenya berjalan
     di sisi Space — pelajarannya mengalir terutama lewat
     ERROR_REGISTRY (pengawal E-04/E-05/E-06) dan usulan (3 SI);
     dan registri kesalahan tidak punya field "dicatat oleh"
     eksplisit — kepenulisan entri terlacak lewat rujukan
     keputusan/pesannya, bukan cap nama (celah kecil yang bisa
     ditambal SI-63 (indeks pesan & buku besar tanggapan) atau
     penambahan field kelak).
