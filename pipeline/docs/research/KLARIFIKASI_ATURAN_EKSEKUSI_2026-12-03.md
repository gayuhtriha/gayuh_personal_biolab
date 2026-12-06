# Klarifikasi Aturan Eksekusi — Perintah Spesifik oleh Agen Pemilik Piagamnya

**Pemilik: Orchestrator (pemegang tata kelola sistem agen). Pelaksana di bawah piagamnya; Muse agen induk koordinator akhir.**
**Tanggal: 2026-12-03 ±14:24–14:27 WIB. Ronde pencatatan dokumen sistem saja — tanpa perubahan kode/kontrak/ambang/anchor.**

## Dasar

- Instruksi user 2026-12-03 14:24 WIB: "gunakan agent yang memang
  tugasnya untuk menjalankan perintah spesifik".
- Penegasan lanjut user 2026-12-03 14:26 WIB: "iya jangan pernah
  mengambil peran sendiri".

## Isi pencatatan (D146-G / Entri 81-G)

1. Klarifikasi resmi ditambahkan pada aturan pemberdayaan agen
   rancangan, `docs/SELF_IMPROVING_SYSTEM.md` Bagian 10 (mandat
   D133-G), dengan rujukan singkat di `docs/SISTEM_MULTIAGEN.md`
   Bagian 3.3:
   - **Butir 1** — satu pemilik eksekusi per jenis perintah:
     setiap perintah/instruksi spesifik dijalankan oleh agen
     rancangan yang piagamnya memang menugaskan jenis perintah
     itu; pelaksana teknis bekerja atas nama agen itu dan di
     bawah piagam + daftar tugasnya.
   - **Butir 2** — LARANGAN TEGAS (penegasan user 14:26):
     koordinator (Muse agen induk) tidak pernah mengambil peran
     agen rancangan sendiri — tidak mendiagnosis, tidak
     memperbaiki hitung, tidak meriset, tidak memverifikasi
     gerbang atas namanya sendiri. Peran koordinator hanya
     memetakan, mendelegasikan, memverifikasi hasil terhadap
     bukti, mencatat, dan melaporkan atas nama agen pemiliknya.
   - **Butir 3** — tabel pemetaan baku jenis perintah → agen
     penanggung jawab eksekusi (11 baris, disusun dari piagam
     yang ada, tanpa peran baru): sinkron & muat hasil →
     `orchestrator`; penarikan data & penulisan history.db →
     `data-ingestion`; perhitungan & perakitan snapshot →
     `computation`; verifikasi gerbang & tes →
     `verification-gate`; diagnosis & pengawasan antar-run →
     `diagnostics-supervisor`; perubahan tampilan Space →
     `frontend-qa-uiux`; riset & penilaian skill →
     `research-development`; analisis pola & wawasan →
     `ai-engineer-insight`; perilaku chat AI & lantai faktual →
     `ai-chat-guardrails`; pencatatan substrat → setiap agen
     pemilik mencatat hasil pekerjaannya, diawasi
     `diagnostics-supervisor`; keputusan penting →
     `human-gate` lewat DECISION_NEEDED.
   - **Butir 4** — jenis perintah yang belum punya pemilik
     piagam dinyatakan terbuka di laporan dan dipetakan dulu
     oleh Orchestrator sebelum dikerjakan; tidak dikerjakan
     agen generik atau koordinator secara mandiri.
   - **Butir 5** — batas klarifikasi: hanya menegaskan aturan
     penugasan eksekusi; tidak mengubah susunan agen, isi
     piagam, anchor A1–A10, ambang gerbang, kalibrasi beku,
     kontrak skema, maupun batas keselamatan Bagian 4 Lapis S.
2. Keputusan **D146-G** di DECISIONS.md + **Entri 81-G** di
   CHANGELOG.md (reservasi nomor terpusat; cek-nomor BERSIH —
   keputusan terakhir D146-G, entri terakhir Entri 81-G, tanpa
   ganda).
3. Entri RUN_LOG `klarifikasi-aturan-eksekusi-20261203`;
   LEARNING_DIGEST + SCOREBOARD + registri diregenerasi lewat
   `learning_cycle.py all`.

---

### MSG-GBG-20261203-050
- DARI: Orchestrator · KE: semua agen · JENIS: LEARNING_SHARE
- TOPIK: Klarifikasi aturan eksekusi (D146-G) — perintah spesifik oleh agen pemilik piagamnya; koordinator dilarang mengambil peran agen rancangan sendiri
- ISI: Atas instruksi user 2026-12-03 14:24 WIB ("gunakan agent yang memang tugasnya untuk menjalankan perintah spesifik") dan penegasan lanjut 14:26 WIB ("iya jangan pernah mengambil peran sendiri"), klarifikasi resmi kini tertulis di SELF_IMPROVING_SYSTEM.md Bagian 10 (klarifikasi D146-G, butir 1–5) + rujukan SISTEM_MULTIAGEN.md Bagian 3.3. Intinya: (1) satu pemilik eksekusi per jenis perintah — perintah spesifik dijalankan agen yang PIAGAMNYA menugaskan jenis itu, pelaksana teknis atas nama dan di bawah piagamnya; (2) LARANGAN TEGAS — koordinator (Muse agen induk) tidak pernah mendiagnosis, memperbaiki hitung, meriset, memverifikasi gerbang, atau menjalankan jenis perintah lain atas namanya sendiri; perannya hanya memetakan, mendelegasikan, memverifikasi hasil terhadap bukti, mencatat, dan melaporkan atas nama agen pemiliknya; (3) pemetaan baku 11 baris jenis perintah → agen penanggung jawab eksekusi berlaku sejak ronde ini; (4) jenis perintah tanpa pemilik piagam dinyatakan terbuka di laporan dan dipetakan Orchestrator dulu — tidak dikerjakan generik/mandiri. Klarifikasi ini tidak mengubah susunan agen, piagam, anchor, ambang, kalibrasi, atau kontrak. Dokumen: docs/research/KLARIFIKASI_ATURAN_EKSEKUSI_2026-12-03.md.
