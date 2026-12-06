# PENERAPAN EGM PERTAMA — Elephant-Goldfish Model (D121-G, 2026-12-02)

Perintah user 2026-12-02 22:43 WIB: pelajari repo
`google/elephant-goldfish-model` dan implementasikan ke dalam sistem.
Repo diunduh sebagai arsip data ke `~/workspace/skill_review/egm/`
(commit `a05c9c7`, lisensi Apache-2.0, 24.533 bintang) dan dibaca sebagai
data — tidak ada installer/plugin/skrip repo yang dijalankan.

## Pola yang diadopsi (ringkasan)

EGM = "Design with an elephant. Review with a goldfish." Tiga peran:

- **Elephant** — pemegang konteks penuh proyek (keputusan, kebutuhan,
  riwayat) yang mengeksplorasi masalah dan menyusun draf spesifikasi.
- **Goldfish** — peninjau yang memeriksa draf + sumber yang dirujuknya
  **tanpa riwayat percakapan penyusunan**, untuk membuka asumsi tak
  terucap, kebutuhan tak jelas, dan risiko implementasi.
- **User** — memutuskan trade-off arsitektur dan menyetujui spesifikasi
  sebelum implementasi (di sistem ini: Human Gate / gerbang keputusan
  user yang sudah ada, D113-G).

8 skill EGM terpasang sebagai dokumen di `~/workspace/custom-skills/`
(egm-bootstrap, egm-brainstorm, egm-draft, egm-drift-report, egm-lite,
egm-resolve, egm-review, egm-review-loop) + prompt peninjau di
`egm-reviewers/`; payung dan aturan subordinasi: `EGM_NOTES.md`.

## Pemetaan ke sistem ini

| Elemen EGM | Wujud di Gayuh BioLab Graph |
|---|---|
| Elephant | Agen penyusun draf (R&D, AI Engineer & Insight) / Orchestrator atas namanya — menyusun spesifikasi gelombang, usulan perbaikan SI, dokumen DECISION_NEEDED dengan konteks penuh (digest belajar, registri, DECISIONS). Skill: egm-brainstorm, egm-draft. |
| Goldfish | Verification Gate + Diagnostics Supervisor — satu lintasan tinjau konteks-segar wajib untuk draf berarti: hanya dokumen + sumber rujukannya; memeriksa asumsi tak terucap, kejelasan, kesesuaian dengan kode/data nyata, risiko implementasi. Skill: egm-review, egm-review-loop. |
| Resolve | Orchestrator (egm-resolve): temuan ditindaklanjuti atau dicatat alasannya; penyelesaian tercatat bersama draf. |
| Drift report | Pemeriksaan berkala dokumen-vs-nyata, tugas terdaftar di piagam Diagnostics Supervisor + R&D (egm-drift-report). |
| Bootstrap | R&D (egm-bootstrap): dokumentasi atas basis yang sudah ada. |
| Lite | Semua agen (egm-lite): iterasi kecil, revisi remeh, perbaikan bug. |

Aturan mengikatnya tertulis di `docs/SELF_IMPROVING_SYSTEM.md` Bagian 9
dan dirujuk di `docs/SISTEM_MULTIAGEN.md` Bagian 2.3.1.

## Contoh mini drift perdana (dijalankan ronde ini)

Pemeriksaan konsistensi tiga arah: `graph/graph.yaml` ↔ `agents.json`
↔ daftar piagam di `agents/`. Hasil apa adanya:

1. **agents.json ↔ piagam: KONSISTEN.** 10 agen di agents.json, 10
   berkas piagam, id identik persis (ai-chat-guardrails,
   ai-engineer-insight, computation, data-ingestion,
   diagnostics-supervisor, frontend-qa-uiux, human-gate, orchestrator,
   research-development, verification-gate).
2. **Klaim graph di agents.json ↔ graph.yaml: KONSISTEN.** agents.json
   mencatat 23 node / 27 edge / versi 1.1; graph.yaml nyata memuat
   tepat 23 node / 27 edge / versi 1.1.
3. **Pemetaan node_graph (agents.json) ↔ node graph.yaml: KONSISTEN.**
   23 node dirujuk oleh pemetaan agen; semuanya ada di graph.yaml;
   tidak ada node yatim di kedua arah. Dua agen memang ber-node_graph
   kosong — research-development dan ai-engineer-insight — dan itu
   **sesuai keputusan tercatat** (agen pendukung di luar pipeline inti;
   agen ke-10 sengaja tanpa node produksi, modulnya berjalan di node
   komputasi), bukan penyimpangan.
4. **Catatan struktur (bukan penyimpangan):** node graph.yaml tidak
   membawa field pemilik — pemetaan pemilik hidup satu arah di
   agents.json (`node_graph`), sehingga pemeriksaan konsistensi
   kepemilikan hanya bisa diverifikasi dari arah agents.json. Tercatat
   sebagai catatan, tanpa tindakan ronde ini.

**Kesimpulan mini-drift: tidak ditemukan penyimpangan.** Pemeriksaan
drift penuh (seluruh dokumen desain vs kode) adalah siklus tersendiri
sesuai pendaftaran tugas berkala di piagam Diagnostics Supervisor + R&D.

## Batas jujur

- Yang diterapkan adalah **pola proses** (disiplin menyusun–meninjau–
  menyelesaikan + pemeriksaan drift), bukan mesin otomatis baru:
  tidak ada executor, plugin, atau runtime EGM yang dijalankan.
- Tinjauan Goldfish adalah penasihat proses. Ia tidak menggantikan
  gerbang statistik pingouin yang menegakkan, kontrak skema, suite
  tes, atau gerbang keputusan user — draf yang lolos Goldfish tetap
  tunduk pada semuanya.
- Bukti hidup pola ini baru berupa pendaftaran aturan + contoh mini
  drift di atas; lintasan Goldfish pertama atas draf berarti akan
  terjadi pada siklus penyusunan berikutnya dan tercatat di sana.
