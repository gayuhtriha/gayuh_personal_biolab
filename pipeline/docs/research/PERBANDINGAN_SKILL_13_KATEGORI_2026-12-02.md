# Perbandingan Skill 13 Kategori Relevan — Anthropic vs GitHub Open-Source (2026-12-02)

Mandat: perintah user 2026-12-02 22:51 WIB — untuk 13 skill berlabel RELEVAN di
`KATALOG_SKILL_RESMI.md`, riset kompetitor sejenis di GitHub, bandingkan
head-to-head menurut **Aturan Seleksi Netral (D122-G)** — peringkat murni
kualitas (isi/metode, pemeliharaan repo, lisensi, kesesuaian aturan proyek,
bukti uji); asal sumber tidak berpengaruh — lalu pasang pemenangnya lewat
jalur aman proyek (dokumen saja; skrip/hook/server = data mati).

Metode: kandidat Anthropic dibaca dari isi aslinya di arsip lokal
(`~/workspace/skill_review/cpo/`), bukan dari deskripsi katalog. Kompetitor
diverifikasi dengan membuka halaman repo/README-nya (bintang, commit, lisensi
= keadaan saat dibaca, 2026-12-02). Agent Reach dipakai sebagian (sempat
terbatas; sisa verifikasi lewat halaman GitHub langsung, tanpa memaksa).

## Ringkasan putusan

| # | Kategori | Putusan | Pemenang / yang mencakup |
|---|---|---|---|
| 1 | agent-sdk-dev | TIDAK DIPASANG | — (proyek tidak memakai Agent SDK) |
| 2 | claude-code-setup | TIDAK DIPASANG | — (fungsi sudah dijalankan R&D + D119-G) |
| 3 | claude-md-management | SUDAH TERCAKUP | egm-drift-report + disiplin DECISIONS/CHANGELOG/LEARNING_DIGEST |
| 4 | code-review | PASANG GITHUB | mattpocock/skills `code-review` |
| 5 | code-simplifier | PASANG GITHUB | addyosmani/agent-skills `code-simplification` |
| 6 | feature-dev | SUDAH TERCAKUP | Alur langkah proyek + EGM + Human Gate + Verification Gate |
| 7 | frontend-design | SUDAH TERCAKUP | unslop + ui-ux-pro-max (terpasang) |
| 8 | mcp-server-dev | PASANG ANTHROPIC | mcp-server-dev (3 skill) |
| 9 | plugin-dev | PASANG ANTHROPIC | plugin-dev (7 skill) |
| 10 | pr-review-toolkit | PASANG ANTHROPIC (sebagian) | Hanya `silent-failure-hunter` + `pr-test-analyzer` |
| 11 | skill-creator | PASANG ANTHROPIC | skill-creator |
| 12 | playwright | SUDAH TERCAKUP | Venv Playwright 1.65.3 + axe-core 4.10.2 (teruji di proyek) |
| 13 | security-guidance | PASANG ANTHROPIC (dokumen saja) | `patterns.py` sebagai daftar periksa; hook tidak aktif |

Hasil hitungan: **7 terpasang** (3 Anthropic penuh, 1 Anthropic sebagian,
1 Anthropic dokumen-saja, 2 GitHub), **4 sudah tercakup**, **2 tidak dipasang**
(7 + 4 + 2 = 13). Tidak ada putusan yang ditentukan asal sumber: kandidat
Anthropic menang di 5 kategori dan kalah di 8 (2 oleh GitHub, 4 oleh cakupan
yang sudah terpasang, 2 karena tidak ada kebutuhan nyata di proyek).

---

## 1. agent-sdk-dev — TIDAK DIPASANG

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic agent-sdk-dev (v1.0.1, Apache-2.0) | Perintah `/new-sdk-app` (tanya-jawab → buat proyek → pasang SDK → cek tipe) + 2 agen pemeriksa SDK (termasuk keamanan kunci API), laporan LULUS/PERINGATAN/GAGAL. Isi tipis sebagai dokumen mandiri — kekuatannya di alur, bergantung dokumen web saat jalan. | Proyek TIDAK memakai Claude Agent SDK sama sekali (pipeline Python + agen berpiagam dokumen). Tidak ada objek kerja. |
| GitHub | Tidak ditemukan kompetitor independen sejenis yang terverifikasi (hasil didominasi plugin itu sendiri, salinannya, dan claude-agent-sdk-demos = bahan contoh, bukan alat). | — |

**Alasan penentu:** isinya bagus, tetapi tidak ada satu pun aplikasi Agent SDK di proyek yang bisa dibuat/diperiksa skill ini; memasang = beban tanpa tugas yang terbantu.

## 2. claude-code-setup — TIDAK DIPASANG

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic claude-automation-recommender (v1.0.0, Apache-2.0) | Hanya membaca; memindai proyek lalu menyarankan maks 1–2 otomasi per jenis (MCP, skill, hook, subagen, perintah) + 5 referensi cukup dalam (pola hook 226 baris, MCP 276, skill 408, subagen 181). | Seluruh sarannya penyiapan **Claude Code** generik; tidak mengenal sistem agen berpiagam proyek. |
| affaan-m/ECC (GitHub) | 315.058 bintang, 46.189 fork, 5.174 commit, aktif 2026-12-01, MIT. Paket raksasa sekaligus (72 agen, 328 skill, 99 perintah) lewat pemasang skrip `npx`. | Bertabrakan aturan proyek: pemasangan massal lewat skrip yang dijalankan; menimpa piagam/anchor terkunci. |
| envoydev/alfred-code, Moamen-R/claude-bench | Masing-masing 1 bintang, berbentuk pemasang skrip — dibuang. | — |

**Alasan penentu:** fungsi "analisis sistem → sarankan otomasi/skill yang kurang" sudah dijalankan Agen R&D lewat Mekanisme Permintaan Skill (D119-G) dengan tata kelola lebih ketat (bukti kelemahan wajib, head-to-head netral, jalur pasang aman). Keduanya kalah oleh mekanisme proyek sendiri.

## 3. claude-md-management — SUDAH TERCAKUP

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic claude-md-improver + /revise-claude-md (v1.0.0, Apache-2.0) | Audit berkas CLAUDE.md terhadap kode nyata dengan rubrik 100 poin terukur (perintah 20, arsitektur 20, pola tak-jelas 15, keringkasan 15, kemutakhiran 15, bisa-dijalankan 15); usul berupa diff, menulis hanya setelah disetujui. Metode jujur dan terukur. | Proyek tidak memakai berkas CLAUDE.md (memori hidup di piagam 10 agen + DECISIONS/CHANGELOG). |
| felixgeelhaar/cclint (GitHub) | 12 bintang, 200 commit, aktif 2026-11-15, MIT. Pemeriksa deterministik 20+ aturan. | Program TypeScript yang harus dijalankan — gugur oleh aturan pasang-sebagai-dokumen. |
| **Yang sudah terpasang** | `egm-drift-report` (D121-G): audit dokumen-vs-kenyataan (piagam/graph/dokumen vs kode/data). Fungsi tangkap-pelajaran: disiplin CHANGELOG + DECISIONS ronde yang sama + `LEARNING_DIGEST.md`. | Sudah berjalan; rubrik 100 poin Anthropic akan menduplikasinya. |

**Alasan penentu:** pemenang = egm-drift-report + disiplin pencatatan proyek; alat khusus CLAUDE.md tidak punya objek kerja di sini.

## 4. code-review — PASANG GITHUB (mattpocock/skills)

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic /code-review (v1.0.1, Apache-2.0) | 4 agen paralel (2 kepatuhan CLAUDE.md, 2 pemburu bug) + validasi ulang tiap temuan; daftar "jangan laporkan" yang kuat menahan laporan palsu. README menyebut skor ≥80, berkas perintah memakai validasi ulang — inkonsistensi kecil internal. | Seluruhnya bertumpu PR GitHub (`gh pr diff/view/comment`, tautan blob wajib). Proyek tanpa PR → tidak bisa jalan apa adanya. |
| **mattpocock/skills `code-review` (GitHub)** | **337.681 bintang, MIT, 575 commit, commit `fe3b143`** (dibaca 2026-12-02). Tinjau `git diff <titik>...HEAD` dua sumbu terpisah oleh agen konteks-segar: *Standards* (aturan tertulis repo menang atas daftar baku 12 bau kode Fowler) dan *Spec* (sesuai spesifikasi/isu atau tidak: kurang/lebih/salah-tampak-jadi); hasil tidak digabung agar satu sumbu tak menutupi yang lain. Murni dokumen, tanpa skrip. | Jalan di atas selisih lokal tanpa PR. Sumbu *Spec* persis celah proyek: tes bisa hijau walau kode keluar dari brief; egm-review hanya meninjau dokumen. |
| The-PR-Agent/pr-agent (GitHub) | 16.822 bintang, MIT, 6.759 commit, commit `e34269a`. Alat peninjau PR tertua/terbukti. | Program yang dijalankan + kunci API + berpusat URL PR — gugur sebagai dokumen. |
| cryskai/crysk | Mesin tinjau PR multi-agen adversarial; muda, sempit, menumpang CLI berbayar — dibuang. | — |

**Alasan penentu:** satu-satunya kandidat yang menutup celah tinjau-kode-sesuai-brief tanpa PR. Adaptasi lokal tercatat di LOCAL_NOTES: sumber "spesifikasi" = brief langkah user + DECISIONS; isi skill tidak diubah. **Terpasang:** `~/workspace/custom-skills/code-review/` → Verification Gate.

## 5. code-simplifier — PASANG GITHUB (addyosmani/agent-skills)

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic code-simplifier (v1.0.0, Apache-2.0) | 1 agen ±60 baris, 5 prinsip benar arahnya. | Standar proyek di dalamnya JavaScript/React (ES modules, komponen React, Props) — menyesatkan untuk pipeline Python; tanpa langkah kerja, tanpa kewajiban tes. |
| **addyosmani/agent-skills `code-simplification` (GitHub)** | **122.012 bintang, MIT, 905 commit, 20 rilis, commit `e997ac5`**. Turunan kandidat Anthropic yang dikembangkan jauh: Pagar Chesterton; tabel pola sinyal→perbaikan; satu perubahan sekali jalan + tes setiap perubahan; "Aturan 500"; batalkan bila lebih sulit dipahami; bagian khusus **Python** (guard clause); tanda bahaya selaras aturan proyek (mengubah tes agar lulus, membuang penanganan error). | Pas untuk pipeline Python + gerbang Diagnostik. Isi mandiri satu SKILL.md. |
| DietrichGebert/ponytail | Filosofi mencegah kode berlebih *sebelum* ditulis; bintang tak konsisten antar sumber (25 rb vs 155 rb); klaim hemat menyusut pada pengukuran ulangnya sendiri (80–94% → ±4%). | Jenis berbeda (alat selalu-aktif menulis kode baru), risiko memangkas validasi — kalah jenis. |

**Alasan penentu:** versi GitHub memperbaiki cacat penentu versi Anthropic (bias JS/React) dan satu-satunya yang punya panduan Python + disiplin tes-tiap-perubahan. **Terpasang:** `~/workspace/custom-skills/code-simplification/` → Computation.

## 6. feature-dev — SUDAH TERCAKUP

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic /feature-dev (v1.0.1, Apache-2.0) | Alur 7 tahap rapi: penemuan → eksplorasi paralel → klarifikasi wajib → 2–3 rancangan arsitektur → implementasi hanya setelah persetujuan eksplisit → tinjau mutu 3 agen → ringkasan. Wataknya paling cocok dengan proyek. | Umum/generik; tanpa artefak spesifikasi persisten, tanpa penegakan TDD/konvergensi. Seluruh isinya sudah dijalankan kombinasi proyek (lihat pemenang). |
| github/spec-kit (GitHub) | 153.452 bintang, MIT, 2.562 commit, 250 rilis, commit `e43b531`; alur constitution→specify→plan→tasks→implement→**converge**; artefak Markdown persisten. Secara isi murni lebih kuat. | Metodologi + CLI pemilik proses (`specify init`, kerangka `.specify/`) — bertabrakan proses beku proyek; dipasang sebagai dokumen, nilai utamanya (CLI) hilang. |
| obra/superpowers (GitHub) | 331.149 bintang, MIT, 687 commit, commit `22f0b46`; TDD dipaksakan, tinjau dua tahap per tugas, subagent-driven. Secara mutu di atas kandidat Anthropic. | Metodologi penuh pemilik proses bertumpu cabang/worktree/PR; aturan "hapus kode sebelum tes" bertabrakan aturan proyek; brainstorming/planning tumpang tindih egm-brainstorm/egm-draft. |
| **Yang sudah terpasang** | Alur langkah proyek sendiri (hanya langkah yang dikirim; LAPORAN STEP) + egm-brainstorm + egm-draft + egm-review (Implementation Readiness) + Human Gate + Verification Gate. | Lebih ketat daripada alur generik mana pun. |

**Alasan penentu:** memasang salah satu = prosedur ganda / dua pemilik proses. Dua ide yang layak dipinjam suatu hari lewat keputusan tersendiri (bukan sekarang): pemeriksaan *converge* spec-kit dan tinjau dua tahap superpowers (yang kedua sebagian tertutup oleh pemasangan code-review Matt Pocock).

## 7. frontend-design — SUDAH TERCAKUP

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic frontend-design (v1.1.1, Apache-2.0) | Satu SKILL.md 71 baris: nasihat desain bagus tapi ringkas (hindari 5 pola generik AI yang spesifik, rencana token → periksa ulang → bangun, panduan teks antarmuka). Tanpa daftar periksa terukur / cek kontras. | Substansinya sudah dimiliki dua skill terpasang dalam bentuk lebih dalam. |
| pbakaus/impeccable (GitHub) | 120.769 bintang, Apache-2.0, 4.228 commit, 136 rilis; tumbuh dari skill Anthropic ini menjadi sistem 24 perintah + detektor slop deterministik 62 aturan; menang uji head-to-head pihak ketiga (30 Nov 2026). | Nilai pembedanya justru eksekutabel (mesin detektor, hook pemindai, mode live) — dilarang aturan pasang-dokumen; sebagai dokumen murni bertabrakan dengan unslop. |
| **Yang sudah terpasang** | **unslop** (audit tanda slop 78 tanda + 9 tahap perbaikan berurutan, CC BY 4.0, D120-G) + **ui-ux-pro-max** (basis data terukur: 80 gaya, 194 palet, 74 pasangan font, 141 pedoman; aksesibilitas/kontras 4,5:1 + sentuh 44px peringkat teratas, D104-G). | Sudah teruji di proyek lewat audit penerapan pertama unslop. |

**Alasan penentu:** kandidat Anthropic hanya 71 baris nasihat umum; Impeccable kuat sebagai alat, lemah sebagai dokumen. Pemenang tetap pasangan terpasang.

## 8. mcp-server-dev — PASANG ANTHROPIC

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| **Anthropic mcp-server-dev (Apache-2.0)** | 3 skill ±810 baris + 17 referensi: `build-mcp-server` (tanya kebutuhan dulu → satu model penyebaran: HTTP jarak jauh bawaan, MCPB/stdio bila harus menyentuh mesin user; OAuth CIMD/DCR; elicitation; desain alat), `build-mcp-app` (iframe sandbox, perlindungan penyalahgunaan, anggaran payload, daftar periksa direktori), `build-mcpb` (manifest + keamanan lokal). Sebagian isi sengaja penunjuk ke dokumen terbaru. | Proyek memelihara konektor kustom + jalur MCP data Garmin; pilihan bentuk penyebaran + autentikasi adalah penentu benar/salah yang paling sering. |
| anthropics/skills → mcp-builder (GitHub) | Repo ±194–203 rb bintang, commit terakhir Nov 2026; alur 4 tahap dengan tahap evaluasi kuat (10 pertanyaan berkunci jawaban). | Lebih sempit: tanpa jenjang penyebaran, OAuth, elicitation, aplikasi MCP, MCPB; skrip evaluasinya butuh kunci API berbayar. |
| modelcontextprotocol/typescript-sdk & python-sdk | Pustaka kode resmi. | Bukan skill panduan — bukan kandidat sejenis. |

**Alasan penentu:** cakupan penyebaran + autentikasi hanya ada di kandidat Anthropic; tahap evaluasi mcp-builder bisa ditiru manual tanpa memasangnya. **Terpasang:** `~/workspace/custom-skills/mcp-server-dev/` → R&D.

## 9. plugin-dev — PASANG ANTHROPIC

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| **Anthropic plugin-dev (v0.1.2, Apache-2.0)** | 7 skill ±4.090 baris + referensi/contoh: plugin-structure, skill-development (637), agent-development (401), command-development (884), hook-development (712), mcp-integration (554), plugin-settings (544); + agen agent-creator/plugin-validator/skill-reviewer. | Persis pekerjaan proyek yang terus berulang: membuat/merevisi skill, agen, piagam lewat D119-G. |
| wshobson/agents (GitHub) | 43.138 bintang, MIT, 651 commit, aktif akhir Nov 2026; katalog 93 plugin/199 agen/185 skill/103 perintah. | Jenis berbeda: katalog komponen jadi, bukan pengajaran membangun; memasang = ratusan komponen asing ke sistem yang sudah punya sistem agennya. |
| obra/superpowers, mattpocock/skills | Metode alur kerja pengembangan. | Bersebelahan, bukan sejenis "cara membuat plugin" — dibuang sebagai bukan kompetitor. |

**Alasan penentu:** tidak ada kompetitor GitHub yang benar-benar sejenis, dan kedalaman pengajarannya tidak dimiliki dokumen proyek saat ini. Skrip `scripts/*.sh` + agen validator = data mati. **Terpasang:** `~/workspace/custom-skills/plugin-dev/` → R&D.

## 10. pr-review-toolkit — PASANG ANTHROPIC (SEBAGIAN)

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| **Anthropic pr-review-toolkit (v1.0.1, Apache-2.0)** | 6 agen. Dua kuat: `silent-failure-hunter` (aturan keras kegagalan diam: tangkap error spesifik, fallback eksplisit disadari user, log berkonteks, sebut error tak terduga yang ikut tertelan) dan `pr-test-analyzer` (cakupan tes sisi perilaku, jalur error/kasus tepi, mutu DAMP, kepentingan 1–10). Empat lain: code-reviewer (duplikat keluarga code-review), code-simplifier (salinan kata-per-kata plugin kategori 5, termasuk bias React), comment-analyzer (rapi, nilai tambah kecil), type-design-analyzer (skor tipe 1–10). | Walau bernama "PR", perintahnya bekerja dari `git diff` lokal — bisa dipakai tanpa PR. Dua agen kuat menutup celah: Verification Gate *menjalankan* tes, belum ada yang *menilai* kecukupan tes / kegagalan diam — risiko paling berbahaya bagi janji "kekosongan data dikatakan jujur". |
| GitHub | Hanya turunan plugin itu sendiri (TylerAngelier/pr-review-toolkit — lisensi "Other", dari commit hulu yang sama; salinan AGENTOS; fork vexjoy) — mewarisi isi sama, tak bisa menang atas aslinya. pr-agent tanpa lensa kegagalan diam/celah tes perilaku + alat yang dijalankan. | — |

**Alasan penentu:** pasang hanya 2 agen kuat; 4 agen lain tidak dipasang (tertutup pemenang kategori lain / tidak relevan / nilai tambah kecil). **Terpasang:** `~/workspace/custom-skills/pr-review-toolkit/agents/` → Diagnostics Supervisor (pr-test-analyzer) + Verification Gate (silent-failure-hunter). Contoh `logError`/`constants/errorIds.ts`/Sentry di berkas hunter dicatat di LOCAL_NOTES sebagai padanan konteks Python — isi berkas tidak diubah.

## 11. skill-creator — PASANG ANTHROPIC

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| **Anthropic skill-creator (Apache-2.0)** | Alur utuh: tangkap maksud → wawancara kasus tepi → tulis SKILL.md (anatomi, pengungkapan bertahap 3 lapis, ±500 baris) → 2–3 prompt uji → banding dengan-vs-tanpa skill → assertions terukur + penilai manusia → iterasi → optimalkan pemicu (20 kueri uji, pisah latih/uji). Agen pendukung grader 223 baris, comparator 202, analyzer 274; skema JSON. Repo saudara anthropics/skills 203.541 bintang, aktif 2026-12-01. | Menambal celah nyata: D119-G mengatur siapa meminta/menilai/jalur aman, tetapi belum menyediakan cara menulis + menguji skill dengan bukti. Sebagian alur (optimalisasi pemicu via `claude` CLI, benchmark subagen) hanya bisa dipakai sebagai metode dokumen di lingkungan proyek — dicatat jujur di LOCAL_NOTES. |
| FrancyJGLisboa/agent-skill-creator (agent-skills-platform) (GitHub) | 2.419 bintang, 265 fork, 214 commit, aktif 2026-09-15, MIT, v6.1.0. Siklus hidup skill lewat marketplace internal (persetujuan, rilis, rollback, karantina) 17 platform. | Nilai tambahnya di bagian yang tidak dibutuhkan (marketplace tim, desktop, 17 platform) dan bergantung skrip platform (`install.sh`, registry) — di luar pola pasang-dokumen. Salinan skill-creator di repo kumpulan lain dibuang (hanya menyalin versi Anthropic). |

**Alasan penentu:** satu-satunya kategori yang menambal celah metode nyata proyek, dari sumber paling terawat. Skrip + eval-viewer = data mati. **Terpasang:** `~/workspace/custom-skills/skill-creator/` → R&D.

## 12. playwright — SUDAH TERCAKUP

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| Anthropic "playwright" | Di `plugins/` TIDAK ada; di `external_plugins/playwright/` hanya `plugin.json` + `.mcp.json` berisi konfigurasi menjalankan `npx @playwright/mcp@latest`. Bukan skill — tanpa SKILL.md/metode/daftar periksa; versi `@latest` tak dikunci (risiko rantai pasok). | Bertabrakan aturan proyek (server eksekutabel tidak dijalankan; pemasangan = dokumen). |
| microsoft/playwright (GitHub) | 101.548 bintang, Apache-2.0, Microsoft, sangat aktif. | Perkakas ujinya sendiri. |
| microsoft/playwright-mcp (GitHub) | 40.434 bintang, Apache-2.0, 639 commit, 76 rilis, aktif ±30 Nov–1 Des 2026; bekerja via potret pohon aksesibilitas. | Repo yang sama dengan yang ditunjuk `.mcp.json` Anthropic — kandidat Anthropic tak menambah apa pun di atas sumbernya. |
| **Yang sudah terpasang** | Venv uji Playwright Python 1.65.3 + Chromium resmi + axe-core 4.10.2 — terbukti jalan di mesin ini (`LAPORAN_UJI_COBA_3_TERATAS_2026-12-02.md`): Chromium meluncur, axe menangkap 7 pelanggaran tertanam. | Hambatan tersisa = jalur penyajian Space untuk garis dasar 5 tab (akses platform), bukan perkakas — plugin MCP pun tak menyelesaikannya. |

**Alasan penentu:** kandidat Anthropic tidak berisi pengetahuan untuk dipasang; kebutuhan uji sudah dimenangkan perkakas teruji proyek. Bila jalur MCP QA diinginkan suatu hari: keputusan aktivasi server terpisah dengan versi terkunci.

## 13. security-guidance — PASANG ANTHROPIC (dokumen saja)

| Kandidat | Bukti kualitas | Kecocokan proyek |
|---|---|---|
| **Anthropic security-guidance (v2.0.21, Apache-2.0)** | Bukan skill dokumen: mayoritas hook Python eksekutabel (SessionStart/UserPromptSubmit/PostToolUse/Stop, bootstrap Agent SDK, review diff berbasis model) — mati dalam pemasangan dokumen. Nilai dokumennya: **`hooks/patterns.py` 409 baris, 25 pola bernama** (regex + filter jalur + pesan awam + pengganti aman): injeksi perintah, XSS, deserialisasi berbahaya (pickle/yaml.load/marshal/shelve/torch.load), kripto lemah, TLS mati, XML tak aman, eval, SRI, GitHub Actions. Terawat: ±80 berkas tes termasuk tes false-positive khusus. | Polanya pas persis tumpukan proyek (Python pipeline + TypeScript Space) dan aturan keras kredensial/injeksi. |
| trailofbits/skills (GitHub) | 8.604 bintang, 237 commit, dibuat Jan 2026, aktif. Audit profesional: differential-review, insecure-defaults, static-analysis, supply-chain-risk-auditor, fp-check. | Lisensi **CC-BY-SA-4.0** (share-alike — gesekan nyata); fokus miring kontrak pintar/C/C++/Rust/malware; mengandaikan alat luar (CodeQL/Semgrep/fuzzer). Bahan bacaan selektif masa depan, bukan pasang sekarang. |
| semgrep/semgrep (GitHub) | 17.558 bintang, LGPL-2.1, 10.441 commit, rilis sangat sering. | Mesin pindai, bukan skill — pemasangannya = keputusan aktivasi alat terpisah; aturan registri komunitas berlisensi terpisah. |
| RobustaStudio/semsec | 98 bintang, 12 commit — dibuang (terlalu kecil untuk menantang). | — |

**Alasan penentu:** `patterns.py` satu-satunya daftar periksa siap pakai yang pas bahasa proyek + lisensi bersih + terbukti terawat. **Terpasang:** `~/workspace/custom-skills/security-guidance/` → Verification Gate + Diagnostics Supervisor, **hanya** sebagai dokumen daftar periksa; seluruh hook (`hooks.json`, `security_reminder_hook.py`, `llm.py`, `ensure_agent_sdk.py`) data mati — aktivasi = keputusan user tersendiri.

---

## Yang terpasang ronde ini (7)

| Folder | Isi aktif | Pemilik |
|---|---|---|
| `custom-skills/skill-creator/` | SKILL.md + agents/ + references/ (scripts/ + eval-viewer/ data mati) | R&D |
| `custom-skills/mcp-server-dev/` | 3 skill + 17 referensi | R&D |
| `custom-skills/plugin-dev/` | 7 skill + agen pendamping (skrip .sh data mati) | R&D |
| `custom-skills/code-review/` | SKILL.md mattpocock/skills (MIT, commit fe3b143) | Verification Gate |
| `custom-skills/code-simplification/` | SKILL.md addyosmani/agent-skills (MIT, commit e997ac5) | Computation |
| `custom-skills/pr-review-toolkit/` | Hanya agents/silent-failure-hunter.md + pr-test-analyzer.md | Diagnostics Supervisor + Verification Gate |
| `custom-skills/security-guidance/` | README + hooks/patterns.py sebagai daftar periksa (hook data mati) | Verification Gate + Diagnostics Supervisor |

Setiap folder berisi `LOCAL_NOTES.md` (asal, lisensi, alasan menang, aturan subordinasi, bagian tidak aktif) + `skill.yaml`. Pencatatan: D123-G + Entri 58-G. Katalog diperbarui dengan status akhir tiap kategori.
