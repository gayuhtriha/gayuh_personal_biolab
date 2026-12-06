# Laporan Akhir — Sistem Multi-Agen & Riset Fitur Gayuh BioLab Graph

Tanggal: 2026-12-02 (Asia/Jakarta). Pelaksana: koordinator + 3 sub-agen paralel (wilayah file terpisah), disintesis koordinator. Semua hasil hanya di `~/workspace/garmin_base_graph/`. Produksi `~/workspace/garmin_base/` dan Space lama tidak diubah; Space baru `gayuh-biolab-graph` yang sedang dibangun builder terpisah tidak disentuh.

## 1. Apa yang Dibuat

| Hasil | Lokasi | Isi ringkas |
|---|---|---|
| 9 dokumen agen + registri | `agents/*.md`, `agents.json` | Satu file per agen, masing-masing lengkap 8 bagian: peran graph, mandat, input/output, wilayah & isolasi, rules keras, protokol komunikasi, batas wewenang/DECISION_NEEDED, kondisi berhenti/eskalasi. `agents.json` valid: 9 agen + metadata graph + blok comms |
| Sistem multi-agen | `docs/SISTEM_MULTIAGEN.md` (42.499 byte) | Peta graph multi-agen, 3 pipeline sebagai graph, rules global, komunikasi antar agen, kondisi berhenti, eskalasi, batas jujur |
| Riset paper | `docs/research/PAPER_RESEARCH_2026.md` (48.675 byte) | 23 paper terverifikasi P01–P23 + 5 item TIDAK TERVERIFIKASI yang dilarang jadi dasar fitur |
| Roadmap fitur | `docs/FEATURE_ROADMAP.md` | 18 fitur berstatus: 9 SIAP DIBANGUN, 2 PERLU KEPUTUSAN USER, 1 PERLU DATA TAMBAHAN, 6 DITOLAK-JUJUR |
| Graph v1.1 | `graph/graph.yaml` | Layer multi-agen ditambahkan; 23 node, 27 edge, dan 10 anchor A1–A10 tidak berubah dari v1.0 |

## 2. Daftar Agen + Peran Graph

| Agen | Peran graph | Node yang dimiliki |
|---|---|---|
| orchestrator | ROUTER + SUPERVISOR run | cron-trigger, sync-orchestrator, followup-decider |
| data-ingestion | EXECUTOR (penulis tunggal history.db) | garmin-fetch, raw-store, history-writer |
| computation | EXECUTOR + SYNTHESIZER (fan-in) | 6 calc-* + snapshot-synthesizer |
| verification-gate | ANCHOR + VERIFIER (konteks bersih) | tool-schema-contract, tool-pipeline-tests, deploy-gate |
| ai-chat-guardrails | ROUTER + EXECUTOR + VERIFIER | ai-router-3layer, tool-query-history, ai-chat, tool-ai-guardrails |
| diagnostics-supervisor | SUPERVISOR / OUTER_LOOP (antar-run) | outer-loop-supervisor |
| research-development | Pendukung, di luar pipeline produksi | tanpa node produksi (sengaja) |
| frontend-qa-uiux | VERIFIER frontend Space salinan | space-server (wilayah verifikasi, bukan pemilik logika) |
| human-gate | HUMAN_GATE (user TRI, bukan agen otonom) | human-gate |

Cakupan: 23/23 node terpetakan tepat satu kali. Komunikasi: amplop `MSG-GBG-YYYYMMDD-NNN`, 7 jenis pesan (PROPOSAL, PROBLEM_REPORT, SOLUTION_OFFER, RECOMMENDATION, HELP_REQUEST, LEARNING_SHARE, DECISION_NEEDED), matriks routing 9x9, anti-chaos maks 2 hop, pesan sebaya = usulan, konflik operasional diputuskan Orchestrator, konflik anchor/kontrak/skema diputuskan Human Gate.

Tiga pipeline yang digambar sebagai graph (bukan rantai): (a) Run Sinkron — fan-out 7 modul hitung dari history.db, fan-in synthesizer, gate schema+tes, feedback followup maks 4x, gate karantina 0 putaran; (b) Pertanyaan AI — router 3 lapis deterministik, query Lapis 3 bersyarat, model tidak pernah query langsung, guardrails sebagai gate terakhir; (c) Siklus Fitur — R&D mengusulkan, supervisor menilai, DECISION_NEEDED ke user, implementasi di dev salinan, verification-gate, frontend-qa bila menyentuh Space, deploy di luar jendela D12.

## 3. Ringkasan Riset

- 23 paper terverifikasi satu per satu di sumber primer (PubMed/PMC/penerbit), 2024–2026 diprioritaskan, 3 fondasional (2020–2021) ditandai eksplisit. Per topik: HRV/readiness 3, tidur & regularitas 3, ACWR/TRIMP 3, respirasi & sakit dini 2, Body Battery 2, stres & circadian 2, biomekanik lari 3, tenis/raket 3, anomali baseline personal 2.
- Kelayakan terhadap data nyata pipeline: 17 entri BISA SEKARANG (sebagian dengan batasan eksplisit), 3 BUTUH DATA BARU (RPE sesi, label kejadian sakit, skala stres subjektif), 2 TIDAK BISA JUJUR untuk metode persisnya (detrend sirkadian intraday P14, kinematika servis IMU P21).
- Fakta data yang menentukan batas: 62 hari (2026-10-01..2026-12-01), 31 aktivitas (14 di antaranya tennis_v2), baseline personal MAD 28 hari sudah berjalan, Training Readiness `available = false`, VO2max tidak ada di snapshot, tidak ada deret stres/HRV intraday mentah.
- 5 sitasi TIDAK TERVERIFIKASI dicantumkan terpisah di dokumen riset dan dinyatakan tidak boleh dipakai sebagai dasar fitur.

## 4. Roadmap Ringkas — Top 5 Fitur Siap Bangun

Semua gratis (hitung lokal dari data yang sudah ada), urut nilai vs effort:

1. F01 Penanda Deviasi Multi-Sinyal Personal (P22, P23, P11) — deviasi robust RHR/HRV/respirasi/langkah/tidur vs baseline MAD, syarat persisten 2 hari, label jujur "deviasi dari kebiasaan". Effort S.
2. F02 Keteraturan Tidur Proksi (P04, P06) — simpangan baku jam mulai/bangun/titik tengah tidur 28 hari; bukan SRI. Effort S.
3. F03 Hutang Tidur Peluruhan Lambat (P05) — defisit vs kebutuhan 8 jam dengan paruh waktu, tidak lunas oleh satu malam panjang. Effort S.
4. F04 Transparansi Body Battery & Skor Komposit (P12, P13) — label kejujuran skor proprietary + komponen mentah selalu tampil. Effort S.
5. F05 Panel Konteks Mingguan Empat Sinyal Malam (P15, P13) — rata-rata mingguan tidur/RHR/HRV/respirasi di samping tren stres. Effort S.

Gelombang 2 (effort M): F06 ACWR Kontekstual Multi-Penanda (P07, P09), F07 Profil Pemulihan Tenis H+1/H+2 (P19), F09 Panduan Beban Pita HRV (P03, P01, P02), F08 Tren Biomekanik Lari Personal (P16–P18). DITOLAK-JUJUR (6): SRI persis, deteksi/probabilitas infeksi, teknik servis tenis, menampilkan Training Readiness/VO2max, prediksi stres psikologis/kesehatan mental, stres intraday detrend sirkadian — masing-masing dengan alasan data/metode di roadmap.

## 5. Bukti Verifikasi (dijalankan 2026-12-02, bukan klaim)

- `agents.json`: `json.load` VALID — 9 agen, semua file rujukan eksis, metadata graph v1.1, comms maks_hop 2 + 7 jenis pesan.
- `graph/graph.yaml` v1.1: YAML ter-parse — 23 node, 27 edge, 10 anchor; semua endpoint edge valid (0 invalid); layer multi-agen memetakan 23/23 node, 0 hilang, 0 dobel.
- Kelengkapan dokumen agen: 9/9 file memuat 8 bagian wajib (a)–(h); cakupan node di agents.json 23/23.
- Emoji: 0 temuan di seluruh dokumen baru (agents/, agents.json, SISTEM_MULTIAGEN, riset, roadmap, graph.yaml) — scan rentang Unicode emoji via Python.
- Pola kredensial: 0 temuan pada scan pola kunci/token di seluruh dokumen baru.
- Produksi utuh: SHA-256 `garmin_base/history.db` = `a21dc6c0...` dan `snapshot.json` = `29bf972f...`, identik dengan cadangan terverifikasi; DECISIONS.md/CHANGELOG.md produksi bertanggal 1 Des (tidak tersentuh); folder agents/ dan graph/ tidak ada di produksi. Semua file baru berada di dalam `garmin_base_graph/` saja.

## 6. Batas Jujur

Sistem multi-agen ini adalah definisi + aturan dokumen + protokol komunikasi, persis sejajar batas jujur WA Content Factory Fase 1: belum ada runtime orkestrasi agen live, belum ada tabel pesan persisten antar agen, fan-out hitung masih logis/dokumenter (runtime Python tetap serial di build_snapshot.py), dan belum ada eksekusi paralel sejati. Menghidupkannya adalah fase berikutnya dan membutuhkan keputusan user. Tidak ada cron yang diaktifkan untuk salinan ini (tetap tanpa cron sesuai keputusan user). Tidak ada fitur roadmap yang dibangun dalam tugas ini — roadmap adalah rencana berdasar paper, bukan implementasi.

## 7. Perlu Keputusan (untuk user)

1. Gelombang fitur: setujui Gelombang 1 (F01–F05, semua effort S) untuk dibangun sebagai step berikutnya di salinan Graph, atau pilih subset.
2. F10 Skor kesiapan komposit transparan buatan sendiri: bangun (formula terbuka di config, nama sendiri) atau cukup F01+F09 tanpa skor tunggal.
3. F11 Input subjektif di Jurnal (RPE sesi, penanda sakit, stres dirasakan): setujui penambahan field + perubahan skema life_events, atau tunda — tanpa ini F12 (EWMA sRPE) tetap PERLU DATA TAMBAHAN.
4. Metode ACWR F06: coupled vs uncoupled (usulan koordinator: uncoupled, dinyatakan di UI) — dicatat sebagai keputusan di DECISIONS salinan saat F06 dibangun.
5. Fase runtime multi-agen live (orkestrasi paralel + tabel pesan persisten): jadikan fase berikutnya setelah Space salinan selesai, atau tetap mode dokumen dulu.
6. Cron salinan Graph: tetap tanpa cron (keputusan saat ini) sampai user memutuskan aktivasi/jadwal geser.
