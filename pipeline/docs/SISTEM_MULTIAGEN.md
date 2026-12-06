# SISTEM MULTI-AGEN — Gayuh BioLab Graph

**Tanggal:** 2 Desember 2026 (WIB)
**Status:** Definisi dan aturan dokumen untuk salinan Gayuh BioLab Graph
(`~/workspace/garmin_base_graph/`). Produksi lama tidak diubah oleh dokumen ini.
**Sumber kebenaran graph:** `graph/graph.yaml` versi 1.0 — 23 node, 27 edge, 10 anchor beku (A1 sampai A10).
**Pola komunikasi:** diadaptasi dari pola amplop pesan WA Content Factory
(`docs/SISTEM_KOMUNIKASI_AGEN.md` di proyek tersebut), disesuaikan ke konteks
kesehatan personal Gayuh — bukan salinan mentah: jumlah agen, jenis alur, dan
wewenang keputusan berbeda karena sistem ini berpusat pada satu basis data
kesehatan dan satu gerbang terbit, bukan pada pipeline konten.

Dokumen ini menjawab satu pertanyaan: bila 23 node di graph.yaml dikelompokkan
menjadi agen-agen yang punya peran, wilayah kerja, dan hak bicara yang jelas,
siapa melakukan apa, siapa boleh bicara ke siapa, dan kapan semuanya wajib
berhenti dan naik ke manusia.

---

## Bagian 1: Prinsip dan Peta Graph Multi-Agen

### 1.1 Prinsip dasar

1. **Graph dulu, agen kemudian.** Agen adalah pengelompokan peran atas node
   yang sudah ada di `graph.yaml`. Tidak ada agen yang boleh menciptakan node,
   edge, atau jalur data baru di luar graph tanpa keputusan Human Gate.
2. **Uji Edge.** Edge hanya digambar bila node tujuan benar-benar membaca
   output node sumber. Penjadwalan, pemicuan, dan pengawasan bukan edge data.
   Konsekuensi langsungnya:
   - Router bukan mata rantai data. `cron-trigger` dan `sync-orchestrator`
     mengoordinasikan run, tetapi tidak ada angka kesehatan yang mengalir
     lewat mereka sebagai bahan hitung.
   - `ai-router-3layer` juga Router: ia memilih konteks, bukan menghitung
     angka dan bukan menulis jawaban.
   - Antar modul hitung tidak ada edge: tidak ada modul yang membaca hasil
     modul lain; semuanya hanya membaca `history.db`.
3. **Satu sumber kebenaran.** Semua perhitungan berasal dari `history.db`
   salinan ini (A1). Space hanya menampilkan snapshot yang sudah terbit;
   model AI hanya menjawab dari konteks yang dipilihkan Router.
4. **Hasil penting hanya lewat verifier.** Snapshot kandidat tidak pernah
   langsung menjadi snapshot terbit. Ia wajib melewati anchor kontrak skema
   dan suite tes, lalu keputusan deploy-gate.
5. **Anchor beku selama run.** Tidak ada agen yang boleh mengubah atau
   melonggarkan A1 sampai A10 selama run berjalan. Perubahan anchor selalu
   naik sebagai DECISION_NEEDED ke Human Gate (lihat Bagian 5).
6. **Sebaya untuk belajar, hierarki untuk memutuskan.** Pesan antar agen
   bersifat usulan dan pengetahuan. Keputusan operasional run ada di
   Orchestrator; keputusan kontrak, anchor, dan skema ada di Human Gate.
   Aturan lengkapnya di Bagian 4.

### 1.2 Susunan agen final

Sepuluh agen berikut adalah susunan final yang sudah diputuskan
(agen ke-10 ditambahkan atas mandat user 2026-12-02 07:40 WIB,
D91-G). Delapan di antaranya memetakan ke node produksi atau node
pendukung graph; dua agen pendukung tanpa node produksi; satu
adalah manusia.

| No | Agen | Jenis peran | Node yang dipetakan | Wilayah kerja ringkas |
|----|------|-------------|---------------------|-----------------------|
| 1 | `orchestrator` | ROUTER + SUPERVISOR run | `cron-trigger`, `sync-orchestrator`, `followup-decider` | Penjadwalan dan koordinasi run sinkron, lock, staging, keputusan susulan, status run |
| 2 | `data-ingestion` | EXECUTOR | `garmin-fetch`, `raw-store`, `history-writer` | Tarik data Garmin, simpan raw ter-hash, tulis dan normalisasi ke `history.db` |
| 3 | `computation` | EXECUTOR + SYNTHESIZER | Semua `calc-*` (completeness, baselines, strain-recovery, ambient-strain, sports-summary, health-life) + `snapshot-synthesizer` | Hitung semua blok dari `history.db`, rakit satu snapshot kandidat (fan-in) |
| 4 | `verification-gate` | ANCHOR + VERIFIER | `tool-schema-contract`, `tool-pipeline-tests`, `deploy-gate` | Validasi kontrak, jalankan suite tes, putuskan terbit atau karantina |
| 5 | `ai-chat-guardrails` | ROUTER + EXECUTOR + VERIFIER | `ai-router-3layer`, `tool-query-history`, `ai-chat`, `tool-ai-guardrails` | Rutekan pertanyaan 3 lapis, sediakan bukti query bila dipicu, hasilkan jawaban, periksa lantai faktual |
| 6 | `diagnostics-supervisor` | SUPERVISOR / OUTER_LOOP | `outer-loop-supervisor` | Awasi graph antar-run: pola FAIL berulang, edge palsu atau hilang, risiko Goodhart, usulan perbaikan |
| 7 | `research-development` | Agen pendukung, di luar pipeline produksi | Tidak ada node produksi | Riset alat dan cara kerja, uji banding berbasis bukti dan biaya, usulan perbaikan sistem |
| 8 | `frontend-qa-uiux` | VERIFIER frontend Space salinan | `space-server` dari sisi QA, bukan sebagai pemilik | Uji fungsional dan regresi tampilan Space salinan, kualitas UI/UX sesuai A8 |
| 9 | `human-gate` | HUMAN_GATE | `human-gate` | User TRI — bukan agen otonom; keputusan mengikat semua agen |
| 10 | `ai-engineer-insight` | Agen pendukung PENGAJUAN & PENEMUAN, di luar pipeline produksi | Tidak ada node produksi | Analisis data user per siklus pemicu (sinkron manual + peristiwa), penemuan pola & keunikan berbasis ambang bukti, usulan fitur analisis — fitur unggulan pertama: Analisis AI Pasca-Olahraga (D92-G) |

Catatan kepemilikan yang wajib ditegaskan:

- `frontend-qa-uiux` bukan pemilik `space-server`. Node itu milik runtime
  Space salinan; agen QA hanya memverifikasinya dari sisi pengguna: apakah
  dashboard, At a Glance, detail aktivitas, Diagnostik, dan Pengaturan
  tampil benar dari snapshot terbit.
- `research-development` tidak punya node produksi dan tidak boleh menulis
  ke jalur run. Jalur satu-satunya menuju perubahan adalah usulan yang
  dinilai di Pipeline Siklus Pengembangan Fitur (Bagian 2.3).
- `ai-engineer-insight` juga tidak punya node produksi. Perbedaannya
  dari `research-development` adalah arah pandang: agen ini menganalisis
  data user sendiri dan mengusulkan fitur analisis; modul hitung yang
  lahir dari usulannya (misalnya `analisis_pasca_olahraga.py`) dimiliki
  dan dijalankan `computation` di dalam node yang sudah ada — bukan
  node milik agen ini. Siklus kerjanya diatur Bagian 2.4.
- `human-gate` bukan agen otonom dan tidak menerima penugasan otomatis.
  Ia hanya menerima hal yang memang hanya boleh diputuskan manusia
  (Bagian 5.2).

### 1.3 Diagram peta: 10 agen memetakan ke 23 node

```
                         HUMAN GATE
                    [9] human-gate (TRI)
                              |
              keputusan mengikat: kalibrasi, anchor,
              kontrak/skema, cron, deploy, simpan MCU/lab
                              |
   +--------------------------+---------------------------+
   |                                                      |
   |   PIPELINE RUN (Bagian 2.1)                          |
   |                                                      |
   |  [1] ORCHESTRATOR (Router + Supervisor run)          |
   |      cron-trigger                                    |
   |      sync-orchestrator                               |
   |      followup-decider ---------------+               |
   |        | penugasan run               | feedback      |
   |        v                             | susulan       |
   |  [2] DATA-INGESTION (Executor)       |               |
   |      garmin-fetch -> raw-store -> history-writer     |
   |        |                                               |
   |        v  history.db (A1, sumber tunggal)            |
   |  [3] COMPUTATION (Executor + Synthesizer)            |
   |      calc-completeness        --+                    |
   |      calc-baselines           --+                    |
   |      calc-strain-recovery     --+-- fan-out dari     |
   |      calc-ambient-strain      --+   history.db,      |
   |      calc-sports-summary      --+   tanpa edge       |
   |      calc-health-life         --+   antar modul      |
   |      snapshot-synthesizer  <-- fan-in semua blok     |
   |        | snapshot kandidat                           |
   |        v                                               |
   |  [4] VERIFICATION-GATE (Anchor + Verifier)           |
   |      tool-schema-contract (A2)                       |
   |      tool-pipeline-tests  (A3)                       |
   |      deploy-gate  -> TERBIT snapshot.json            |
   |                   -> BLOKIR ke blocked/              |
   |        | snapshot terbit saja                        |
   +--------|------------------------------------------------+
            v
     SPACE SALINAN (space-server)
            ^  diverifikasi dari sisi QA oleh
            |  [8] FRONTEND-QA-UIUX (Verifier, bukan pemilik)
            |
   +--------|------------------------------------------------+
   |        v                                               |
   |   PIPELINE PERTANYAAN AI (Bagian 2.2)                  |
   |                                                      |
   |  [5] AI-CHAT-GUARDRAILS                              |
   |      (Router + Executor + Verifier)                  |
   |      ai-router-3layer                                |
   |        -> tool-query-history (hanya bila             |
   |           pemicu Lapis 3 terpenuhi)                  |
   |        -> ai-chat (menjawab dari konteks terpilih)   |
   |        -> tool-ai-guardrails (periksa lantai         |
   |           faktual A7 sebelum tampil)                 |
   +--------------------------------------------------------+

   ANTAR-RUN (di luar run yang sedang berjalan):

   [6] DIAGNOSTICS-SUPERVISOR (Outer Loop)
       outer-loop-supervisor
       membaca: status run, hasil Diagnostik historis,
       CHANGELOG dan DECISIONS salinan ini
       menulis: usulan dan DECISION_NEEDED ke human-gate

   [7] RESEARCH-DEVELOPMENT (pendukung, tanpa node produksi)
       mengusulkan ke diagnostics-supervisor;
       tidak pernah menyentuh jalur run secara langsung

   [10] AI-ENGINEER-INSIGHT (pendukung, tanpa node produksi)
       siklus analisis terpicu: sinkron manual selesai (D89-G)
       dan peristiwa taksonomi (D90-G) — BUKAN cron;
       membaca history.db + snapshot terbit (read-only);
       mengusulkan ke orchestrator dan diagnostics-supervisor;
       modul hitung hasil usulannya milik computation
```

Pemetaan di atas mencakup seluruh 23 node: 3 node di `orchestrator`,
3 node di `data-ingestion`, 7 node di `computation` (6 modul `calc-*`
ditambah `snapshot-synthesizer`), 3 node di `verification-gate`,
4 node di `ai-chat-guardrails`, 1 node di `diagnostics-supervisor`,
1 node `space-server` yang diverifikasi `frontend-qa-uiux`,
dan 1 node di `human-gate`. Dua agen pendukung —
`research-development` dan `ai-engineer-insight` — sengaja tidak
memetakan node produksi apa pun.

---

## Bagian 2: Tiga Pipeline sebagai Graph

Sistem ini punya tiga pipeline yang berbeda sifatnya dan tidak boleh
dicampur: run sinkron adalah DAG deterministik, pertanyaan AI adalah alur
tanya-jawab yang dijaga gerbang, dan pengembangan fitur adalah siklus
antar-run yang selalu berhenti di manusia sebelum mengubah apa pun.

### 2.1 Pipeline (a): Run Sinkron

Diagram teks:

```
 cron (jadwal)                catatan: salinan Graph belum punya
      |                       cron aktif — menunggu keputusan user
      v
 [orchestrator] cron-trigger
      | penugasan run (bukan data kesehatan)
      v
 [orchestrator] sync-orchestrator
      | lock, cek manifest, staging, jendela tanggal run
      v
 [data-ingestion] garmin-fetch
      | respons mentah Garmin
      v
 [data-ingestion] raw-store
      | raw terindeks dan ter-hash, tanpa kredensial
      v
 [data-ingestion] history-writer
      | history.db terbarui (62 hari data pada saat salinan dibuat)
      |
      +----------+-----------+-----------+----------+----------+
      |          |           |           |          |          |
      v          v           v           v          v          v
 completeness baselines  strain-   ambient-  sports-   health/
                          recovery   strain   summary   life
      |          |           |           |          |          |
      +----------+-----------+-----------+----------+----------+
                             |
              [orchestrator] followup-decider membaca
              history.db yang sama (fan-out ketujuh):
              keputusan susulan maks 4 kali per hari
                             |
                             v  fan-in: snapshot hanya dirakit
                                bila semua blok selesai
              [computation] snapshot-synthesizer
                             | snapshot kandidat
              +--------------+--------------+
              |                             |
              v                             v
 [verification-gate]              [verification-gate]
 tool-schema-contract (A2)        tool-pipeline-tests (A3)
              |                             |
              +--------------+--------------+
                             v  GATE
              [verification-gate] deploy-gate
                   |                      |
            semua syarat lulus      ada yang gagal
                   |                      |
                   v                      v
          snapshot.json TERBIT     kandidat ke blocked/
          dibaca Space salinan     snapshot baik terakhir
                                   tetap terbit (tidak tertimpa)
```

Tabel edge per pipeline — Run Sinkron (mengikuti 27 edge graph, dibatasi
pada edge yang hidup di pipeline ini):

| Dari (agen / node) | Ke (agen / node) | Jenis edge | Yang diangkut |
|--------------------|------------------|------------|---------------|
| orchestrator / cron-trigger | orchestrator / sync-orchestrator | DATA | Penugasan run (bukan data kesehatan) |
| orchestrator / sync-orchestrator | data-ingestion / garmin-fetch | DATA | Jendela tanggal run di staging |
| data-ingestion / garmin-fetch | data-ingestion / raw-store | DATA | Respons mentah Garmin |
| data-ingestion / raw-store | data-ingestion / history-writer | DATA | Raw terindeks untuk dinormalisasi |
| data-ingestion / history-writer | computation / calc-completeness | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | computation / calc-baselines | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | computation / calc-strain-recovery | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | computation / calc-ambient-strain | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | computation / calc-sports-summary | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | computation / calc-health-life | FAN_OUT | `history.db` terbarui (read-only) |
| data-ingestion / history-writer | orchestrator / followup-decider | FAN_OUT | `history.db` terbarui (read-only) |
| computation / semua calc-* + orchestrator / followup-decider | computation / snapshot-synthesizer | FAN_IN | Semua blok hitung wajib; snapshot hanya dirakit bila semua selesai |
| computation / snapshot-synthesizer | verification-gate / tool-schema-contract | DATA | Snapshot kandidat untuk validasi A2 |
| computation / snapshot-synthesizer | verification-gate / tool-pipeline-tests | DATA | Snapshot kandidat + `history.db` untuk suite A3 |
| verification-gate / tool-schema-contract | verification-gate / deploy-gate | GATE | Lulus skema = syarat terbit; gagal = karantina |
| verification-gate / tool-pipeline-tests | verification-gate / deploy-gate | GATE | Tidak ada FAIL = syarat terbit; FAIL = karantina |
| verification-gate / deploy-gate | Space salinan / space-server | DATA | `snapshot.json` terbit saja; kandidat terblokir tidak pernah dibaca Space |
| verification-gate / deploy-gate | orchestrator / sync-orchestrator | FEEDBACK | Putusan blokir + alasan; kandidat ke `blocked/`; maks 0 putaran |
| orchestrator / followup-decider | orchestrator / sync-orchestrator | FEEDBACK | Keputusan susulan (perlu / berhenti / ditahan); maks 4 kali |

Aturan keras pipeline ini:

- Fan-out bersifat logis: ketujuh pembaca `history.db` tidak saling
  membaca (tanpa edge antar modul hitung). Runtime saat ini tetap serial;
  lihat Batas Jujur di Bagian 6.
- Gate tidak di-loop. Gate gagal berarti karantina dengan maks 0 putaran:
  kandidat masuk `blocked/`, bukan diperbaiki diam-diam lalu diterbitkan
  pada run yang sama, dan bukan menimpa snapshot baik terakhir.
- Satu-satunya feedback di dalam hari yang sama adalah susulan dari
  `followup-decider`, dibatasi maks 4 kali, dan berhenti lebih awal bila
  data yang ditunggu sudah ada (rincian di Bagian 5.1).

**Daftar periksa penutup run (agen pelaksana run sinkron — wajib,
bukan mengandalkan ingatan; D135-G/W-05 + D144-G dari diagnosis
MSG-GBG-20261203-044):**

1. **Catat penjemputan.** Segera sesudah run selesai, catat jeda
   penjemputan (run dibuat → sync.py mulai) dengan
   `python3 learning_cycle.py catat-penjemputan --json
   '{"run_id": "sinkron-N", "dibuat_pada": "<ISO pembuatan run>",
   "sync_mulai_pada": "<ISO startedAt sync_status>"}'`
   — jeda dihitung kode; cap yang tidak terukur dinyatakan tidak
   terukur di field `sumber`, tidak direka. Garis dasar dan ambang
   peringatan (180 detik) hidup di `docs/learning/
   METRIK_PENJEMPUTAN.md`.
2. **Pastikan muatnya, bukan hanya terbitnya.** Run belum selesai
   bagi user sampai snapshot termuat di aplikasi. Sesudah
   `saveSnapshotByRef` berhasil, tulis tanda terima muat
   `tanda_terima_muat.json` di rumah pipeline:
   `{"syncId": N, "snapshotSha256": "<sha snapshot termuat>",
   "dimuatPada": "<ISO>", "sumber": "saveSnapshotByRef"}`.
   `learning_cycle.py cek-substrat` membandingkan tanda terima ini
   dengan terbitan terakhir dan menembakkan **PERINGATAN
   TERBIT-BELUM-TERMUAT (E-21)** bila terbitan lebih baru — keadaan
   #63 (terbit 13:18, run ditutup tanpa muat) adalah contoh yang
   tidak boleh lolos tanpa saksi.
3. **RUN_LOG tercatat otomatis** oleh kait SI-11 di akhir sync.py;
   penutup run memeriksa `cek-substrat` bersih dari peringatan
   SUBSTRAT-BASI sebelum melaporkan run selesai.

### 2.2 Pipeline (b): Pertanyaan AI

Diagram teks:

```
 User di Space salinan
      | pertanyaan lewat Tanya AI
      v
 space-server
      | pertanyaan user
      v
 [ai-chat-guardrails] ai-router-3layer   (Router deterministik,
      |                                    sebelum model dipanggil)
      |
      +-- Lapis 1: konteks 14 hari terakhir dari snapshot terbit
      +-- Lapis 2: agregat bulanan dari snapshot terbit
      |
      +-- [GATE: hanya bila pemicu Lapis 3 terpenuhi —
      |    tanggal di luar jendela, bulan tertentu,
      |    klaim tahun ini, atau rekor sepanjang data]
      |         |
      |         v
      |    tool-query-history
      |    query deterministik ke history.db penuh
      |         |
      |         +--> angka + tanggal asal kembali ke Router
      |
      v konteks terpilih saja (Lapis 1 + Lapis 2 selalu;
        Lapis 3 hanya hasil query di atas)
 [ai-chat-guardrails] ai-chat
      | draf jawaban + bukti konteks
      v
 [ai-chat-guardrails] tool-ai-guardrails   (Verifier, konteks bersih:
      |                                      membaca draf + bukti,
      |                                      bukan penalaran ai-chat)
      +-- LULUS  -> jawaban ditampilkan di Space
      +-- KOREKSI / BLOKIR -> klaim tak berdasar tidak ditampilkan
```

Tabel edge per pipeline — Pertanyaan AI:

| Dari (agen / node) | Ke (agen / node) | Jenis edge | Yang diangkut |
|--------------------|------------------|------------|---------------|
| Space salinan / space-server | ai-chat-guardrails / ai-router-3layer | DATA | Pertanyaan user dari Tanya AI |
| ai-chat-guardrails / ai-router-3layer | ai-chat-guardrails / tool-query-history | GATE | Hanya bila pemicu Lapis 3 terpenuhi (tanggal luar jendela / bulan / tahun ini / rekor) |
| ai-chat-guardrails / tool-query-history | ai-chat-guardrails / ai-router-3layer | DATA | Angka Lapis 3 + tanggal asal |
| ai-chat-guardrails / ai-router-3layer | ai-chat-guardrails / ai-chat | DATA | Konteks terpilih (Lapis 1 + 2 selalu; Lapis 3 hanya hasil query) |
| ai-chat-guardrails / ai-chat | ai-chat-guardrails / tool-ai-guardrails | DATA | Draf jawaban + bukti konteks |
| ai-chat-guardrails / tool-ai-guardrails | Space salinan / space-server | GATE | Jawaban lulus lantai faktual saja yang ditampilkan |

Aturan keras pipeline ini:

- **Model tidak pernah query langsung.** Tidak ada edge dari `ai-chat`
  ke `tool-query-history` dan tidak ada edge dari `ai-chat` ke
  `history.db`. Query Lapis 3 selalu lewat Router deterministik, dan
  hasilnya berupa angka + tanggal asal, bukan penalaran model.
- Lapis 1 hanya untuk keputusan harian, Lapis 2 untuk tren, Lapis 3
  hanya lewat query. Bila tanggal yang ditanya tidak punya data,
  jawabannya adalah pengakuan jujur bahwa data tidak ada — bukan
  perkiraan (A6 dan A7).
- Guardrails memeriksa draf terhadap bukti, bukan terhadap maksud model.
  Angka yang tidak cocok bukti, dan klaim atas metrik yang tidak
  diekspos API, diblokir di semua mode termasuk mode tanpa batasan
  tambahan (lantai faktual A7 berlaku di semua mode).

### 2.3 Pipeline (c): Siklus Pengembangan Fitur

Pipeline ini berjalan antar-run, di salinan pengembangan, dan tidak
pernah di dalam run produksi yang sedang berjalan.

Diagram teks:

```
 [research-development]
   riset + uji banding berbasis bukti
      | PROPOSAL / PROBLEM_REPORT / LEARNING_SHARE
      v
 [diagnostics-supervisor]
   menilai: pola berulang? bukti cukup?
   risiko Goodhart? menyentuh anchor?
      |
      +-- usulan kecil di wilayah penerima sendiri
      |      -> penerima memutuskan terima / tolak + alasan
      |
      +-- menyentuh anchor / kontrak / skema / kalibrasi /
      |   cron / deploy
      |      | DECISION_NEEDED
      |      v
      |   [human-gate] TRI memutuskan
      |      | ditolak -> siklus berhenti, alasan tercatat
      |      | disetujui
      v      v
 Implementasi di dev salinan (garmin_base_graph)
      |
      v
 [verification-gate]
   schema-contract + suite tes atas hasil implementasi
      | gagal -> kembali ke implementasi di dev,
      |          bukan ke produksi
      v lulus
 Menyentuh Space?
      +-- ya -> [frontend-qa-uiux] uji fungsional + regresi
      +-- tidak -> lewati tahap ini
      |
      v
 Deploy — hanya di luar jendela larangan D12
 (tidak dalam 15 menit sebelum sampai 15 menit sesudah
  cron produksi pukul 06:30 / 12:30 / 21:30 WIB)
```

Tabel edge per pipeline — Siklus Pengembangan Fitur. Pipeline ini memakai
kanal komunikasi Bagian 4, bukan edge data graph; satu-satunya edge graph
yang hidup di sini adalah jalur keputusan Human Gate dan jalur usulan
Outer Loop:

| Dari (agen) | Ke (agen) | Jalur | Yang diangkut |
|-------------|-----------|-------|---------------|
| research-development | diagnostics-supervisor | Pesan: PROPOSAL / PROBLEM_REPORT / RECOMMENDATION | Usulan perbaikan + bukti uji banding |
| diagnostics-supervisor | research-development | Pesan: tanggapan terima / tolak + alasan, atau HELP_REQUEST | Penilaian pola dan bukti; permintaan data tambahan bila bukti kurang |
| diagnostics-supervisor | human-gate | Edge graph DATA + pesan DECISION_NEEDED | Usulan perubahan anchor / kontrak / graph untuk diputuskan user |
| human-gate | computation / calc-baselines | Edge graph DATA | Perubahan kalibrasi A4 lewat Pengaturan (berlaku run berikutnya, tercatat di riwayat config) |
| Pelaksana implementasi (di dev salinan) | verification-gate | Artefak hasil implementasi | Kandidat perubahan untuk divalidasi skema dan dites |
| verification-gate | frontend-qa-uiux | Pesan: HELP_REQUEST / PROBLEM_REPORT (bila menyentuh Space) | Permintaan uji frontend atas perubahan yang lulus gate |
| frontend-qa-uiux | Pelaksana implementasi | Pesan: tanggapan + bukti uji | Hasil uji fungsional dan regresi: lulus, atau gagal + bukti |
| orchestrator | human-gate | Pesan: DECISION_NEEDED | Penerusan persetujuan deploy dan aktivasi cron salinan |

Aturan keras pipeline ini:

- Tidak ada implementasi yang dimulai dari pesan sebaya saja bila ia
  menyentuh anchor, kontrak, skema, atau kalibrasi. Jalurnya selalu:
  usulan, penilaian supervisor, DECISION_NEEDED, keputusan manusia,
  baru implementasi.
- Implementasi hanya di dev salinan. Produksi lama haram disentuh
  (Bagian 3).
- Verification-gate menilai artefak hasil implementasi dengan anchor
  yang sama seperti run sinkron; tidak ada standar ganda untuk fitur
  baru.
- Deploy hanya di luar jendela D12, dan aktivasi cron salinan adalah
  keputusan Human Gate tersendiri — bukan efek samping deploy.

### 2.3.1 Pola tinjau Elephant–Goldfish pada pipeline ini (D121-G)

Siklus pengembangan fitur di atas berjalan dengan pola tinjau EGM
(google/elephant-goldfish-model, Apache-2.0; payung
`~/workspace/custom-skills/EGM_NOTES.md`, aturan lengkap di
`docs/SELF_IMPROVING_SYSTEM.md` Bagian 9): agen penyusun draf berperan
**Elephant** (konteks penuh proyek; skill `egm-brainstorm` + `egm-draft`,
pemilik R&D dan AI Engineer & Insight); draf berarti wajib ditinjau satu
lintasan oleh **Goldfish** — peninjau konteks-segar (Verification Gate /
Diagnostics Supervisor; `egm-review` / `egm-review-loop`) yang hanya
menerima dokumen + sumber rujukannya, tanpa riwayat penyusunan, untuk
memeriksa asumsi tak terucap, kejelasan, kesesuaian dengan kode/data,
dan risiko implementasi; Orchestrator menyelesaikan temuan ala
`egm-resolve` (ditindaklanjuti atau dicatat alasannya). Pemeriksaan
penyimpangan dokumen-vs-nyata berkala memakai `egm-drift-report`
(Diagnostics Supervisor + R&D); iterasi kecil cukup `egm-lite`.
Pola ini penasihat proses — gerbang statistik, kontrak skema, suite tes,
dan gerbang keputusan user tetap berlaku penuh di atasnya.

### 2.4 Siklus Analisis Agen AI Engineer & Insight (antar-run)

Siklus keempat, khusus agen ke-10, berjalan antar-run dan tidak
mengubah ketiga pipeline di atas. Ia diatur dua keputusan user
2026-12-02 07:43 WIB: D89-G (pemicu sinkron manual) dan D90-G
(pemicu peristiwa + taksonomi).

```
 Pemicu (salah satu):
   (a) sinkron manual SELESAI di salinan ini, atau
   (b) peristiwa taksonomi terdeteksi saat data dibaca siklus, atau
   (c) sapuan mendalam saat tim berjalan
      |
      v
 Baca penanda analisis terakhir (deterministik, dari data:
 id aktivitas + tanggal terpindai + kunci peristiwa)
      |
      v
 Target baru = selisih penanda kini vs penanda lama
 (tanpa data baru -> target kosong -> siklus berhenti bersih,
  tidak ada analisis duplikat)
      |
      +-- aktivitas baru -> Analisis Pasca-Olahraga (per aktivitas)
      +-- hari data baru -> pemindaian deviasi (F01) & pola
      |                     (blok penghubung; hanya lolos ambang
      |                      yang terbit)
      +-- peristiwa baru -> analisis per jenis taksonomi
      |
      v
 Hasil = bagian dari snapshot kandidat build yang sama
      |
      +-- gerbang GAGAL -> kandidat karantina; analisis TIDAK
      |                    tampil; penanda TIDAK maju
      +-- gerbang LULUS -> snapshot terbit memuat blok
                           analisisPascaOlahraga; penanda maju
                           bersama snapshot terbit
```

Aturan keras siklus ini:

- **Bukan cron.** Pemicu (a) adalah sinkron manual yang memang
  dijalankan manusia/tim; tidak ada jadwal baru yang dibuat
  keputusan ini. Aktivasi cron tetap keputusan Human Gate
  tersendiri (Bagian 5.2).
- **Kejujuran waktu analisis.** Peristiwa yang terjadi di luar
  sinkron (jurnal/catatan lab disimpan di Space) dianalisis pada
  siklus berikutnya yang tersedia — bukan seketika. Tidak ada
  runtime live yang menjanjikan analisis saat peristiwa disimpan.
- **Penanda deterministik.** "Sudah dianalisis sampai mana"
  dihitung kode dari isi data (blok `analisisPascaOlahraga` +
  berkas `penanda_analisis.json` mengikuti lokasi keluaran
  snapshot), bukan ingatan model. Penanda hanya maju dan hanya
  bersama snapshot terbit.
- **Standar bukti sama dengan blok penghubung.** Temuan pola di
  bawah ambang D86-G ditahan sebagai HIPOTESIS; narasi analisis
  adalah templat deterministik berbasis fakta terhitung — tidak
  ada panggilan model live di pipeline (SPEC analisis Bagian 7).
- Taksonomi peristiwa (D90-G): `aktivitas-baru`, `jurnal-baru`,
  `lab-baru`, `rekor-baru`, `deviasi-aktif` (penanda F01 aktif),
  `tidur-ekstrem` (tidur tercatat < 4,0 jam; malam kosong tidak
  dihitung), `pola-baru`. Definisi & analisis per jenis:
  dokumen agen `ai-engineer-insight` dan
  `docs/SPEC_ANALISIS_AI_PASCA_OLAHRAGA.md` Bagian 6.
- Perluasan taksonomi (D108-G): jenis ke-8 `pergeseran-pola` —
  titik perubahan tingkat pada 6 seri harian yang lolos aturan
  kekokohan ruptures (≥3 dari 5 konfigurasi; 7 hari pertama
  dicurigai artefak; segmen baru <21 hari "sedang dipantau"),
  dipindai `titik_perubahan.py` pada setiap siklus agen
  AI Engineer & Insight. Siklus yang sama menjalankan gerbang
  statistik pingouin (`periksa_pola.py`): pola terbit wajib
  lolos selang kepercayaan 95% tidak menyentuh 0 + koreksi FDR
  di samping ambang lama. Kedua langkah gagal-lunak bila venv
  statistik tidak tersedia.

---

## Bagian 3: Rules Global

### 3.1 Sepuluh anchor (ringkasan)

Anchor adalah aturan beku. Ringkasan berikut tidak menggantikan teks
resmi di `graph.yaml`; bila ada perbedaan tafsir, `graph.yaml` yang menang
dan perbedaannya dilaporkan sebagai PROBLEM_REPORT ke
`diagnostics-supervisor`.

| ID | Anchor | Isi ringkas | Pemilik penjaga |
|----|--------|-------------|-----------------|
| A1 | Satu sumber kebenaran: `history.db` | Semua perhitungan dihitung pipeline dari `history.db` salinan ini. Space hanya menampilkan dan memformat. | data-ingestion (penulis) + computation (pembaca) |
| A2 | Kontrak skema snapshot | `snapshot.json` wajib schemaVersion 7 dan lolos validasi kontrak, termasuk semua blok wajib. | verification-gate |
| A3 | Suite tes pipeline | Suite tes pipeline dan Diagnostik wajib dijalankan sebagai gerbang, termasuk aturan regresi T47/D57: perbandingan agregat bulanan hanya untuk bulan yang sudah selesai, dan wajib ada bulan pembanding. | verification-gate |
| A4 | Kalibrasi produksi, config v6 | hrMaks 195, hrOutlierBatas 200, siang_standar_jam 7.0, kebutuhanTidurJam 8. Hanya berubah lewat Pengaturan oleh user atau keputusan eksplisit, tercatat di riwayat config. | human-gate |
| A5 | Kerahasiaan kredensial | Kredensial API tidak pernah muncul di UI, console, log, data mentah tersimpan, snapshot, atau konteks AI chat. | Semua agen |
| A6 | Prinsip data 3 lapis | Lapis 1: 14 hari terakhir untuk keputusan harian saja. Lapis 2: agregat bulanan untuk tren. Lapis 3: query deterministik ke `history.db` penuh (data sejak 1 Oktober 2026; 62 hari pada saat salinan dibuat) untuk tanggal di luar jendela, bulan, klaim tahun ini, atau rekor — sebut angka dan tanggal asal; bila tidak ada data, katakan jujur. | ai-chat-guardrails |
| A7 | Lantai faktual AI di semua mode | Semua angka dihitung kode, tidak pernah diestimasi model. Metrik yang tidak diekspos API dinyatakan tidak tersedia. Catatan lab/MCU yang belum tercatat dinyatakan "belum tercatat". Simpan MCU/lab hanya lewat preview + konfirmasi eksplisit user. | ai-chat-guardrails |
| A8 | Aturan tampilan | UI Bahasa Indonesia, format angka Indonesia, zona waktu Asia/Jakarta, 0 emoji. | frontend-qa-uiux |
| A9 | Gerbang deploy, manifest, dan D12 | Deploy atau sinkron hanya bila manifest cocok dan tidak ada deploy yang sedang berjalan; snapshot disimpan hanya bila run berakhir sukses; kandidat gagal masuk `blocked/`, bukan menimpa snapshot baik terakhir; tidak ada deploy dalam jendela larangan D12. | verification-gate + orchestrator |
| A10 | Nilai Fakta Acuan hanya di Diagnostik | Nilai acuan referensi dipakai hanya di tes Diagnostik, tidak pernah di-hardcode di UI. | verification-gate + frontend-qa-uiux |

### 3.2 Rules keras turunan

Rules berikut adalah turunan langsung anchor dan berlaku untuk semua
agen, semua pipeline, dan semua mode:

1. **Angka oleh kode, tidak pernah oleh model.** Setiap angka yang tampil
   di snapshot, UI, atau jawaban AI harus hasil hitung kode deterministik
   dari `history.db`. Model bahasa tidak boleh mengestimasi, membulatkan
   diam-diam, atau mengarang angka pengganti.
2. **Kredensial rahasia mutlak (A5).** Tidak ada agen yang menulis,
   menampilkan, mencatat, atau meneruskan kredensial dalam bentuk apa
   pun — termasuk di pesan antar agen (Bagian 4) dan di bukti pesan.
3. **Tiga lapis tidak boleh dicampur (A6).** Klaim tren tidak boleh
   bersandar pada Lapis 1; klaim rekor tidak boleh bersandar pada
   Lapis 1 atau Lapis 2; jawaban Lapis 3 wajib menyebut angka dan
   tanggal asalnya.
4. **Lantai faktual tidak punya pengecualian mode (A7).** Mode percakapan
   apa pun, termasuk mode yang paling bebas, tidak melonggarkan lantai
   ini. Yang berubah antar mode adalah gaya dan keluasan saran umum,
   bukan kebebasan mengarang fakta.
5. **0 emoji di UI dan dokumen sistem (A8).** Berlaku juga untuk pesan
   antar agen dan laporan: gunakan teks dan struktur, bukan emoji.
6. **Tes tidak dilemahkan.** Dilarang mengubah nilai acuan, melonggarkan
   ambang, atau menghapus cek agar suite lulus. Bila tes gagal, yang
   dicari adalah akar masalahnya; bila akar masalahnya adalah aturan
   tes itu sendiri (seperti kasus T47/D57), perbaikannya adalah
   keputusan terdokumentasi lewat jalur Bagian 2.3, bukan suntingan
   diam-diam.
7. **Produksi lama haram disentuh.** Folder produksi `garmin_base`,
   Space produksi, dan cron produksi tidak boleh diubah, ditulis, atau
   dijadwal ulang oleh pekerjaan di salinan ini. Salinan membaca
   produksinya hanya pada saat pencadangan yang disetujui.
8. **Salinan tanpa cron aktif sampai user memutuskan.** Pipeline salinan
   berjalan manual atau atas pemicu yang disetujui saja. Tidak ada agen
   yang boleh mengaktifkan, meniru, atau menggeser cron salinan atas
   inisiatif sendiri; aktivasi adalah keputusan Human Gate (Bagian 5.2),
   untuk menghindari tarikan ganda ke API Garmin.
9. **Satu penulis untuk setiap artefak.** `history.db` tabel harian dan
   aktivitas hanya ditulis `history-writer`; transisi run hanya ditulis
   `sync-orchestrator`; snapshot terbit hanya ditulis lewat deploy-gate.
   Agen lain yang butuh perubahan menulis pesan, bukan menulis file.

### 3.3 Pemberdayaan agen rancangan pada permintaan general (D133-G)

Aturan operasi dari mandat user 2026-12-03 08:16 WIB: setiap permintaan
general user (mencari bug, fitur baru, audit, riset, dan sejenisnya)
WAJIB dikerjakan dengan agen rancangan graph yang berkepentingan
sebagai pemilik/penanggung jawab — audit oleh agen pemilik area yang
diaudit bersama `verification-gate` dan/atau `diagnostics-supervisor`;
riset oleh `research-development` dibantu agen bidang terkait; fitur
oleh agen pemilik domainnya. Pelaksana teknis bekerja atas nama dan di
bawah piagam agen pemilik itu, bukan sebagai agen generik lepas; Muse
berperan koordinator/Orchestrator. Hasil dan pembelajaran dicatat lewat
saluran sistem sendiri (amplop pesan Bagian 4, LEARNING_DIGEST,
ERROR_REGISTRY, SCOREBOARD, SKILL_REQUESTS, proposal perbaikan) agar
pengetahuan agen pemilik bertambah, dan laporan ke user menyebut agen
rancangan sebagai penanggung jawab. Teks lengkap aturan ini:
`docs/SELF_IMPROVING_SYSTEM.md` Bagian 10. Aturan ini tidak mengubah
anchor, ambang, kontrak, susunan agen, maupun matriks routing di
dokumen ini.

**Klarifikasi perintah spesifik (instruksi user 2026-12-03 14:24 —
D146-G):** aturan pemberdayaan ini berlaku juga untuk perintah dan
instruksi spesifik, bukan hanya permintaan general. Setiap perintah
dijalankan oleh agen rancangan yang piagamnya memang menugaskan
jenis perintah itu — satu pemilik eksekusi per jenis perintah —
dengan tabel pemetaan baku jenis perintah → agen penanggung jawab
eksekusi. Jenis perintah yang belum punya pemilik piagam dinyatakan
terbuka di laporan dan dipetakan dulu oleh Orchestrator sebelum
dikerjakan; tidak dikerjakan agen generik atau koordinator secara
mandiri. Koordinator juga tidak pernah mengambil peran agen
rancangan sendiri (penegasan user 14:26 WIB, butir 2 klarifikasi
yang sama): perannya hanya memetakan, mendelegasikan,
memverifikasi hasil terhadap bukti, mencatat, dan melaporkan
atas nama agen pemiliknya. Teks lengkap + tabel pemetaan:
`docs/SELF_IMPROVING_SYSTEM.md` Bagian 10, klarifikasi D146-G.

**Perluasan cakupan (instruksi user 2026-12-03 14:28 —
D147-G):** "ingat gunakan agent yang berwenang. semua sekarang
lewat agent". Cakupan aturan di atas diperluas dari perintah
spesifik menjadi SEMUA pekerjaan dalam konteks sistem
pengembangan ini: setiap pekerjaan — general, spesifik,
operasional, pencatatan — dijalankan agen berwenang sesuai
pemetaan baku, dan larangan koordinator mengambil peran sendiri
berlaku tanpa kecuali cakupan. Peran koordinator tetap hanya
memetakan, mendelegasikan, memverifikasi hasil terhadap bukti,
mencatat, dan melaporkan atas nama agen pemiliknya. Teks
lengkap: `docs/SELF_IMPROVING_SYSTEM.md` Bagian 10, perluasan
D147-G pada klarifikasi D146-G.

---

## Bagian 4: Sistem Komunikasi Antar Agen

Bagian ini mengadaptasi pola amplop dari sistem komunikasi agen WA
Content Factory ke konteks Gayuh. Perbedaan pentingnya: di sini tidak
ada rantai produksi konten dan tidak ada agen penerbit; semua komunikasi
bermuara pada tiga hal — menjaga run tetap benar, menjaga jawaban AI
tetap faktual, dan membawa keputusan yang tepat ke manusia.

### 4.1 Amplop pesan standar

Semua komunikasi antar agen memakai satu amplop berikut. Dialek khusus
per agen dilarang lahir lagi.

```
PESAN AGEN | ID: MSG-GBG-<YYYYMMDD>-<NNN> | REF: <ID pesan yang dijawab, atau ->
DARI: <id agen pengirim>
KE: <id agen penerima | broadcast>
JENIS: <salah satu dari 4.2>
TOPIK: <kebab-case singkat, mis. pola-fail-tes | ai:klaim-lapis-3 | frontend:diagnostik-mobile>
PRIORITAS: <normal | tinggi>
ISI: <ringkas dan spesifik: apa yang diusulkan, dilaporkan, atau diminta>
BUKTI: <data pendukung: ID tes dan hasil, tanggal data, blok snapshot, berkas laporan — atau "belum ada (HIPOTESIS)">
TINDAK LANJUT: <tindakan konkret yang diminta dari penerima>
BATAS TANGGAPAN: <siklus kerja berikutnya penerima | tanggal untuk prioritas tinggi>
```

Aturan amplop:

- ID unik dan berurutan per hari dengan awalan `MSG-GBG-`. Tanggapan
  adalah pesan baru dengan REF menunjuk ID yang dijawab, agar rantai
  percakapan dapat ditelusur.
- KE `broadcast` hanya untuk LEARNING_SHARE dan pengumuman perubahan
  aturan yang sudah diputuskan. Penerima broadcast yang diminta tindak
  lanjut secara eksplisit di ISI tetap wajib menanggapi.
- PRIORITAS `tinggi` hanya untuk: risiko snapshot salah terbit, pola
  kegagalan yang sedang aktif pada run berjalan, dan klaim AI tak
  berdasar yang sudah sempat tampil. Penyalahgunaan prioritas tinggi
  dicatat `diagnostics-supervisor` pada tinjauan antar-run.
- BUKTI tidak boleh memuat kredensial dalam bentuk apa pun (A5) dan
  tidak boleh memuat angka yang tidak berasal dari hitung kode atau
  query deterministik.

### 4.2 Tujuh jenis pesan dalam konteks Gayuh

| JENIS | Definisi umum | Definisi dalam konteks Gayuh BioLab Graph |
|-------|---------------|--------------------------------------------|
| PROPOSAL | Usulan perubahan cara kerja atau aturan di wilayah penerima | `research-development` mengusulkan cek permanen baru ke `verification-gate`, atau `diagnostics-supervisor` mengusulkan penajaman aturan susulan ke `orchestrator` |
| PROBLEM_REPORT | Laporan masalah ke pemilik fungsi wilayah masalah itu | `verification-gate` melaporkan pola FAIL tes yang akarnya di modul hitung ke `computation`; `frontend-qa-uiux` melaporkan tampilan Diagnostik yang menyesatkan ke pemilik wilayahnya |
| SOLUTION_OFFER | Tawaran solusi dari pengalaman wilayah pengirim sendiri | `computation` menawarkan pola hitung yang terbukti stabil ke `data-ingestion` untuk kasus data tepi yang berulang |
| RECOMMENDATION | Rekomendasi sesuai spesialisasi pengirim, tanpa klaim masalah | `research-development` merekomendasikan alat uji yang lebih murah dan terbukti setara ke `diagnostics-supervisor` |
| HELP_REQUEST | Minta bantuan, data, atau keahlian penerima | `ai-chat-guardrails` meminta klarifikasi pola klaim yang diblokir ke `diagnostics-supervisor`; `frontend-qa-uiux` meminta reproduksi hasil gate ke `verification-gate` |
| LEARNING_SHARE | Pembelajaran terbukti untuk ditulis balik atau diumumkan | `diagnostics-supervisor` menyiarkan pembelajaran "pola FAIL yang sama berulang karena revisi data intraday" ke agen terkait setelah terbukti dari catatan run |
| DECISION_NEEDED | Hal yang hanya boleh diputuskan Orchestrator (operasional run) atau Human Gate (kontrak, anchor, skema) | Usulan mengubah kalibrasi A4, mengaktifkan cron salinan, mengubah kontrak skema A2, atau menyetujui deploy — selalu ke `orchestrator` untuk diteruskan, atau langsung tercatat untuk `human-gate` sesuai tabel eskalasi Bagian 5.2 |

### 4.3 Matriks routing

Tabel berikut menyatakan jenis pesan apa yang sah dari agen baris ke
agen kolom. Singkatan: PRP = PROPOSAL, PRB = PROBLEM_REPORT,
SOL = SOLUTION_OFFER, REC = RECOMMENDATION, HLP = HELP_REQUEST,
LRN = LEARNING_SHARE, DEC = DECISION_NEEDED, TAN = tanggapan wajib
(terima / tolak + alasan atas pesan yang diterima), — = tidak ada jalur
langsung (lewat `orchestrator` bila perlu).

| DARI \ KE | orchestrator | data-ingestion | computation | verification-gate | ai-chat-guardrails | diagnostics-supervisor | research-development | frontend-qa-uiux | human-gate | ai-engineer-insight |
|-----------|--------------|----------------|-------------|-------------------|--------------------|------------------------|----------------------|------------------|------------|---------------------|
| orchestrator | — | PRB, HLP | PRB, HLP | PRB, HLP, DEC (operasional) | PRB, HLP | PRB, HLP | HLP | PRB, HLP | DEC | PRB, HLP |
| data-ingestion | PRB, DEC (operasional) | — | PRB, HLP | PRB | — | PRB | — | — | — | — |
| computation | PRB, DEC (operasional) | PRB, SOL | — | PRB, HLP | PRB | PRB | — | — | — | PRB, HLP |
| verification-gate | PRB, DEC (operasional) | PRB | PRB | — | PRB | PRB | — | HLP | — | — |
| ai-chat-guardrails | PRB, DEC (operasional) | — | HLP | PRB, HLP | — | PRB, HLP | — | PRB (topik frontend:) | — | HLP |
| diagnostics-supervisor | PRP, PRB, DEC | PRP, LRN | PRP, LRN | PRP, LRN | PRP, LRN | — | REC, HLP | PRP, LRN | DEC | PRP, REC, HLP, LRN |
| research-development | — | — | — | PRP (lewat supervisor) | — | PRP, PRB, REC, HLP, LRN | — | PRP (lewat supervisor) | — | REC, HLP |
| frontend-qa-uiux | PRB, DEC (operasional) | — | — | HLP, PRB | PRB | PRB | HLP | — | — | PRB (topik frontend:) |
| human-gate | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | Keputusan mengikat | — | Keputusan mengikat |
| ai-engineer-insight | PRP, REC, DEC | HLP | PRP, REC, HLP | — | REC, HLP | PRP, PRB, REC, HLP, LRN | REC, HLP | PRP (lewat supervisor) | — | — |

Penjelasan matriks:

- Baris `human-gate` bukan pesan agen: ia adalah keputusan manusia yang
  mengikat semua agen dan tidak tunduk pada batas hop.
- `research-development` sengaja hanya punya jalur langsung ke
  `diagnostics-supervisor`. Usulannya ke agen produksi selalu lewat
  penilaian supervisor dulu (Bagian 2.3) — agen pendukung tidak boleh
  membanjiri executor dengan usulan mentah.
- `ai-engineer-insight` adalah agen pengajuan & penemuan: jalur
  usulannya ke `orchestrator` (pemicu & siklus analisis) dan
  `diagnostics-supervisor` (penilaian pola & bukti), plus
  RECOMMENDATION/HELP_REQUEST ke pemilik wilayah analisis
  (`computation`, `ai-chat-guardrails`, `research-development`,
  `data-ingestion`). Ke `verification-gate` tidak ada jalur
  langsung — kebutuhan cek permanen lewat supervisor, mengikuti
  pola agen pendukung. Ia tidak punya jalur perintah ke siapa pun:
  semua pesannya usulan, dan DECISION_NEEDED-nya diteruskan
  orchestrator ke human-gate.
- Setiap agen yang menerima pesan sah wajib memberi TAN (tanggapan)
  sesuai aturan anti-chaos 4.4 butir 2, walaupun tanggapan tidak
  digambar sebagai kolom tersendiri.
- Jalur di luar matriks bukan pelanggaran bila berupa tanggapan (REF)
  atas pesan yang sah; yang dilarang adalah membuka topik baru di luar
  matriks.

### 4.4 Aturan anti-chaos

1. **Pesan sebaya adalah usulan, bukan perintah.** Tidak ada rantai
   perintah sebaya. PROPOSAL, RECOMMENDATION, dan SOLUTION_OFFER hanya
   menjadi aturan bila penerima menerimanya di wilayah wewenangnya
   sendiri dan mencatatnya. Tidak ada agen yang boleh mengubah status
   run, file, config, atau dokumen agen lain lewat pesan.
2. **Wajib dijawab terima / tolak + alasan, maks siklus berikutnya.**
   Penerima wajib menanggapi setiap pesan yang ditujukan kepadanya —
   DITERIMA (tindak lanjut + kapan), DITOLAK (alasan tertulis), atau
   DITERUSKAN (ke siapa, sesuai batas hop) — paling lambat pada siklus
   kerja berikutnya sejak pesan tercatat; untuk PRIORITAS tinggi, pada
   run atau siklus berikutnya tanpa menunggu siklus penuh. Tanggapan
   adalah pesan baru dengan REF ke ID asal. Pesan yang sudah ditutup
   tidak dibuka lagi kecuali dengan bukti baru.
3. **Maks 2 hop.** Pesan boleh diteruskan paling banyak 2 kali
   (pengirim, penerima, pihak ketiga). Setelah hop ke-2, pesan wajib
   berhenti sebagai keputusan penerima terakhir atau naik menjadi
   DECISION_NEEDED. Dilarang meneruskan pesan yang rantai REF-nya sudah
   memuat id agen sendiri (anti putaran balik).
4. **Konflik diputuskan sesuai wilayahnya.** Bila dua agen tidak sepakat
   setelah satu pertukaran tanggapan, keduanya berhenti berdebat.
   - Konflik operasional run (urutan, susulan, penanganan kegagalan
     run) diputuskan `orchestrator`.
   - Konflik yang menyentuh kontrak, anchor, skema, kalibrasi, atau
     aturan global diputuskan Human Gate lewat DECISION_NEEDED;
     Orchestrator hanya meneruskan, tidak memutuskan.
   - Untuk fakta yang sudah teruji anchor (hasil skema, hasil tes,
     manifest), putusan gate menang atas penilaian executor; sengketa
     penilaiannya yang naik ke Human Gate, bukan faktanya.
5. **Kontrak, anchor, dan skema selalu naik.** Apa pun yang menuntut
   perubahan A1 sampai A10, kontrak skema snapshot, skema basis data,
   atau kalibrasi tidak boleh diselesaikan sebaya — wajib menjadi
   DECISION_NEEDED ke Human Gate.
6. **Bukti atau HIPOTESIS.** Pesan yang mengklaim pola tanpa data
   pendukung wajib menulis `BUKTI: belum ada (HIPOTESIS)`. Hipotesis
   tidak boleh menjadi aturan, cek permanen, atau dasar eskalasi
   sampai terkonfirmasi data.
7. **Kuota kesopanan sistem.** Maksimal 3 pesan usulan aktif (belum
   ditanggapi) dari satu pengirim ke satu penerima pada satu waktu.
   PROBLEM_REPORT berbasis data run atau tes tidak termasuk kuota
   usulan — itu data, bukan usulan. Penerima boleh menolak usulan
   duplikat dengan merujuk ID pesan sebelumnya.

---

## Bagian 5: Kondisi Berhenti dan Eskalasi

### 5.1 Kondisi berhenti

**Per run sinkron:**

- Berhenti sukses: snapshot kandidat lulus validasi skema (A2), lulus
  suite tes tanpa FAIL (A3), manifest cocok (A9), lalu diterbitkan oleh
  deploy-gate. Run selesai; tidak ada pekerjaan lanjutan pada run itu.
- Berhenti karantina: ada syarat gate yang gagal. Kandidat masuk
  `blocked/`, snapshot baik terakhir tetap terbit, alasan blokir
  tercatat, dan run ditutup. Tidak ada putaran perbaikan di dalam run
  yang sama (gate maks 0 putaran).
- Berhenti susulan: `followup-decider` memutuskan berhenti karena data
  yang ditunggu hari itu sudah ada, atau batas maks 4 kali susulan
  tercapai, atau batas waktu susulan pagi terlampaui. Keputusan
  berhenti dicatat di blok followup snapshot.
- Berhenti paksa operasional: lock run lain masih aktif, manifest tidak
  cocok, atau ada deploy yang sedang berjalan. Run tidak memaksa masuk;
  ia berhenti dan melapor lewat status run.

**Per pertanyaan AI:**

- Berhenti tampil: draf jawaban lulus pemeriksaan `tool-ai-guardrails`
  terhadap bukti konteks. Jawaban tampil apa adanya hasil pemeriksaan.
- Berhenti koreksi / blokir: klaim yang tidak cocok bukti dikoreksi atau
  diblokir; bagian jawaban yang berdasar tetap boleh tampil sesuai
  aturan guardrails. Tidak ada negosiasi ulang dengan model di dalam
  pertanyaan yang sama untuk meloloskan klaim yang sama.
- Berhenti jujur: pertanyaan menuntut data yang tidak ada (tanggal
  tanpa data, metrik yang tidak diekspos API, lab yang belum tercatat).
  Jawabannya berhenti pada pengakuan "tidak ada data" atau "belum
  tercatat" — pertanyaan selesai, bukan dilanjutkan dengan perkiraan.

**Per siklus pengembangan fitur:**

- Berhenti ditolak: Human Gate menolak DECISION_NEEDED, atau penerima
  usulan menolak dengan alasan tertulis dan pengusul tidak punya bukti
  baru. Siklus ditutup dan alasannya tercatat.
- Berhenti selesai: implementasi di dev salinan lulus verification-gate,
  lulus uji `frontend-qa-uiux` bila menyentuh Space, dan deploy
  dilakukan di luar jendela D12 (bila deploy memang bagian dari
  keputusan). Pembelajaran siklus ditulis balik oleh
  `diagnostics-supervisor`.
- Berhenti menggantung tidak dikenal: siklus yang menunggu keputusan
  manusia tetap terbuka sebagai DECISION_NEEDED, bukan dianggap
  disetujui karena lama tidak dijawab.

### 5.2 Tabel eskalasi ke Human Gate

Hal-hal berikut tidak boleh diputuskan agen mana pun, termasuk
Orchestrator. Semuanya naik sebagai DECISION_NEEDED dengan bukti dan
opsi, dan berlaku hanya setelah user memutuskan.

| Hal yang dieskalasikan | Yang mengeskalasikan | Bukti wajib menyertai | Akibat bila diputuskan sendiri (dilarang) |
|------------------------|----------------------|-----------------------|--------------------------------------------|
| Perubahan anchor A1 sampai A10 (isi, ambang, atau penafsiran resminya) | diagnostics-supervisor, atau agen mana pun lewat orchestrator | Alasan, dampak ke run dan jawaban AI, alternatif yang dipertimbangkan | Melanggar kebekuan anchor; run kehilangan rujukan bersama |
| Perubahan kalibrasi config (hrMaks, hrOutlierBatas, siang_standar_jam, kebutuhanTidurJam) | human-gate sendiri lewat Pengaturan; agen hanya boleh mengusulkan | Nilai sekarang (config v6), nilai usulan, dasar bukti | Baseline dan label berubah tanpa keputusan pemilik data |
| Aktivasi, perubahan jadwal, atau penonaktifan cron salinan | orchestrator | Rencana jadwal, risiko tarikan ganda ke API, hubungan dengan cron produksi | Tarikan ganda dan dua snapshot yang bisa divergen |
| Simpan catatan MCU / lab baru | ai-chat-guardrails (lewat Space) | Preview catatan persis seperti yang akan disimpan | Data kesehatan tercatat tanpa konfirmasi eksplisit (melanggar A7) |
| Deploy Space salinan atau perubahan pipeline salinan ke pemakaian nyata | orchestrator + verification-gate | Hasil gate terakhir, hasil uji frontend (bila relevan), konfirmasi di luar jendela D12 | Terbit tanpa gerbang dan tanpa keputusan |
| Perubahan skema basis data atau kontrak skema snapshot (termasuk perubahan schemaVersion) | diagnostics-supervisor / verification-gate | Rancangan perubahan, dampak ke A2 dan A3, rencana migrasi salinan | Kontrak pecah diam-diam; snapshot dan Space tidak lagi sepakat |
| Perubahan protokol dokumen ini atau graph.yaml (node, edge, tanpa-edge) | diagnostics-supervisor | Usulan redaksi, alasan berbasis temuan antar-run | Graph dan sistem agen berubah tanpa keputusan |

---

## Bagian 6: Batas Jujur

Dokumen ini harus dibaca dengan batas yang sama jelasnya dengan isinya:

- **Sistem ini adalah definisi + aturan dokumen + protokol.** Ia
  menetapkan siapa berperan apa, edge apa yang sah, pesan apa yang
  boleh dikirim, dan kapan harus berhenti. Ia tidak menciptakan runtime
  baru.
- **Runtime orkestrasi agen live belum ada.** Saat ini run sinkron tetap
  dijalankan kode Python serial di dalam pipeline salinan: fan-out di
  Bagian 2.1 adalah dependensi nyata yang terbukti dari bacaan kode
  (semua modul hanya membaca `history.db`), bukan eksekusi paralel
  sejati. Agen-agen di dokumen ini adalah peran atas kode dan proses
  yang sudah ada, bukan proses otonom yang berjalan sendiri.
- **Siklus analisis agen ke-10 menempel pada build, bukan runtime
  tersendiri.** Yang sudah berjalan nyata: modul
  `analisis_pasca_olahraga.py` menghitung blok
  `analisisPascaOlahraga` + penanda setiap build snapshot (Bagian
  2.4), dijaga tes T81–T84. Yang belum ada: proses yang menyadari
  peristiwa di luar sinkron secara seketika — peristiwa semacam itu
  tertangkap pada siklus berikutnya yang tersedia, persis seperti
  dinyatakan di dokumen agennya.
- **Tabel pesan persisten belum ada.** Amplop Bagian 4 saat ini berlaku
  sebagai format dokumen dan catatan antar pekerjaan. Tabel pesan yang
  bisa diantrekan, ditugaskan, dan diaudit terprogram — beserta
  penegakan batas tanggapan otomatis — adalah pekerjaan fase
  berikutnya.
- **Eksekusi paralel sejati adalah fase berikutnya.** Melebarkan fan-out
  logis menjadi paralel runtime hanya boleh dilakukan setelah perilaku
  dan hasil identik teramati pada run serial, dan hanya atas keputusan
  user.
- Ketiga hal di atas — runtime orkestrasi live, tabel pesan persisten,
  dan paralel sejati — **semuanya menunggu keputusan user**, sejajar
  dengan batas jujur yang sama pada penerapan graph dan sistem
  komunikasi agen di WA Content Factory: yang diterapkan pada fase
  dokumen adalah definisi dan aturannya; yang menyentuh runtime dan
  skema adalah keputusan fase berikutnya, bukan klaim yang sudah
  berjalan.

---

*Dokumen ini adalah sumber kebenaran sistem multi-agen Gayuh BioLab
Graph. Perubahan atas dokumen ini sendiri adalah perubahan aturan
sistem: hanya lewat DECISION_NEEDED ke Human Gate (user TRI).*
