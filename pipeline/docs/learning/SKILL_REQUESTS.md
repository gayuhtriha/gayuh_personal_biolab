# REGISTRI PERMINTAAN SKILL OLEH AGEN — Lapis S

Mekanisme (ditetapkan user, 2026-12-02 22:14 — D119-G; dokumen induk:
`docs/SELF_IMPROVING_SYSTEM.md` Bagian 8): setiap agen BOLEH meminta
skill ke Agen R&D (atau pemegang peran riset) ketika menemukan
kelemahan pada dirinya atau pada sistem, untuk menambal celah itu /
menaikkan kualitas pekerjaannya. Setiap permintaan dicatat di registri
ini DAN dikirim sebagai pesan protokol jenis HELP_REQUEST topik
"skill" sesuai `docs/SISTEM_MULTIAGEN.md`. Sumber kandidat R&D bersifat
**netral** (ditetapkan user, 2026-12-02 22:46 — D122-G): katalog resmi
Anthropic (`docs/research/KATALOG_SKILL_RESMI.md`) dan GitHub open-source
setara, tanpa prioritas asal; kandidat yang mirip dibandingkan head-to-head
dan yang terpasang adalah yang terbaik secara objektif berdasarkan kualitas.

Format baku entri: **ID · judul · agen peminta · tanggal · kelemahan/
celah yang ditemukan (dengan bukti: kasus/run yang gagal atau
terbatas) · kemampuan yang dibutuhkan · tugas yang terdampak ·
urgensi · status**. ID berurutan: SR-01, SR-02, …

Status alur yang sah: DIAJUKAN → DIRISET → DIUJI → DIADOPSI/DITOLAK
→ TERPASANG. (DIADOPSI = putusan R&D beralasan bukti selesai;
TERPASANG = skill terpasang jalur-aman sebagai dokumen. DITOLAK =
putusan akhir beralasan bukti, alur berhenti.)

Tugas Agen R&D per permintaan: cari kandidat (GitHub lewat Agent
Reach sesuai aturan pelengkap + alat web bawaan), verifikasi repo
(lisensi, pemeliharaan, isi dibaca), uji coba terukur
(bayangan/terisolasi, pola uji ruptures/pingouin & adopsi K-Dense),
lalu putusan ADOPSI/TOLAK beralasan bukti — dilaporkan di Laporan
Swabelajar siklus berikutnya.

Kelas delegasi (D113-G): permintaan + riset + pemasangan dokumen
jalur-aman = keputusan tidak penting (jalan lewat Orchestrator,
dilaporkan). Yang naik ke user dulu: paket yang memicu penandaan
keamanan sistem, kebutuhan kredensial/login, aktivasi skrip eksekusi,
dan perubahan kontrak/ambang.

---

## TEMPLAT — (contoh format kosong, bukan permintaan nyata)

- ID: SR-XX · Judul: <kemampuan yang dicari>
- Agen peminta: <nama agen> · Tanggal: <YYYY-MM-DD>
- Kelemahan/celah yang ditemukan: <uraian + bukti: kasus/run yang
  gagal atau terbatas>
- Kemampuan yang dibutuhkan: <kemampuan/skill yang dicari>
- Tugas yang terdampak: <tugas/pekerjaan agen yang terbatas>
- Urgensi: <rendah/sedang/tinggi + alasan>
- Status: DIAJUKAN

---

## SR-01 · Verifikasi keadaan live artefak dari dalam (harness uji-diri Space)

- ID: SR-01 · Judul: Metode/harness verifikasi perilaku Space pada store live dari dalam artefak
- Agen peminta: Frontend QA UI/UX + Verification Gate · Tanggal: 2026-12-03
- Kelemahan/celah yang ditemukan: seluruh verifikasi Space berjalan di sandbox agen pembangun yang keadaan tersimpannya BERBEDA dari store live user — terbukti berulang: ekspektasi AG46/AG51 tiga kali bergeser mengikuti snapshot mana yang kebetulan mendarat di sandbox (ronde D127-G/D132-G), dan garis dasar visual Playwright tidak bisa dibuat sama sekali dari luar platform (registri E-11, pengawal parsial sejak 2026-12-02). Akibatnya tidak ada bukti persisten bahwa perilaku yang teruji di sandbox sama dengan yang dialami user di aplikasi live; jalur muat-hasil D132-G pun sampai hari ini hanya terbukti pada fungsi keputusan murni, bukan ujung-ke-ujung di artefak live (audit ulang sistem W-02/W-08).
- Kemampuan yang dibutuhkan: metode/skill untuk verifikasi dari dalam artefak — mis. endpoint uji-diri terjadwal/atas-permintaan di dalam Space yang menjalankan cek kunci terhadap store live-nya sendiri dan melaporkan hasilnya sebagai data (bukan tangkapan sandbox), pola pengujian kontrak sandbox↔live, atau pendekatan sederajat yang membuat bukti verifikasi menempel pada keadaan yang benar-benar dialami user.
- Tugas yang terdampak: QA Mode Pengguna Frontend QA, gerbang rilis Verification Gate, diagnosis insiden status sinkron.
- Urgensi: sedang — sistem berfungsi, tetapi kepercayaan verifikasi adalah fondasi semua ronde Space berikutnya.
- Status: DIAJUKAN (2026-12-03, ronde audit ulang sistem D134-G; diteruskan ke Agen R&D sebagai pesan MSG-GBG-20261203-004 HELP_REQUEST)
- Status: DIRISET (2026-12-03, program perbaikan langsung D135-G; riset: `docs/research/RISET_SR01_VERIFIKASI_LIVE_2026-12-03.md`)
- Status: DITOLAK untuk pemasangan skill/alat luar (2026-12-03, D135-G) — putusan R&D beralasan bukti: celahnya adalah METODE, bukan skill yang bisa dipasang. Fakta pembatas: Space tidak disajikan lewat HTTP di mesin ini (E-11), sehingga seluruh kandidat browser (Playwright — sudah terpasang sebagai alat, status katalog SUDAH TERCAKUP) terblokir oleh platform, bukan oleh ketiadaan skill; tidak ada kandidat katalog/GitHub yang bidangnya verifikasi store-live artefak non-HTTP. Sebagai gantinya R&D merekomendasikan METODE INTERNAL TIGA LAPIS (probe store-live baca-saja lewat aksi artefak; invarian uji-diri di Diagnostik menggantikan ekspektasi nilai-beku; fikstur kontrak berversi) — adopsi teknisnya adalah pekerjaan ronde Space biasa milik Frontend QA + Verification Gate (PERBAIKI-LANGSUNG W-02/W-08), bukan pemasangan. Tidak ada yang dipasang; tidak ada kredensial/aktivasi skrip yang terlibat.


---

## Sapuan Kebutuhan Skill Perdana (SI-65, D159-G — 2026-12-04)

Sapuan pertama sejak mekanisme sapuan berkala ditetapkan (dokumen
induk `docs/SELF_IMPROVING_SYSTEM.md` Bagian 8 butir 6). Pemilik
sapuan: System R&D + Orchestrator. Setiap agen pemilik bidang
ditanya celah kemampuannya berdasarkan bukti pekerjaan dua hari
terakhir; hasil per agen:

| Agen | Hasil sapuan |
|---|---|
| System R&D | **Celah dirasakan → SR-02** (pencarian literatur terprogram OpenAlex/pyalex belum pernah teruji; uji cobanya menunggu kunci API gratis lewat jalur kredensial aman). |
| Orchestrator | Tidak ada celah yang dirasakan — mesin indeks pesan & buku besar tanggapan (SI-63) terbukti dapat dibangun internal pada ronde ini. |
| Data Ingestion | Tidak ada celah yang dirasakan — jalur ambil/tulis data berjalan; celah yang pernah muncul (pemuat snapshot) adalah celah metode sisi Space, bukan skill. |
| Computation | Tidak ada celah skill baru — kebutuhan cek asumsi sudah tercatat sebagai usulan SI-05/SI-06 (aktivasi skrip K-Dense = keputusan user per butir, bukan permintaan skill baru). |
| Verification Gate | Tidak ada celah yang dirasakan — perluasan penjaga kelas E-22 terbukti dapat dibangun internal pada ronde ini (bentuk patokan hitungan blok di T142). |
| Diagnostics Supervisor | Tidak ada celah yang dirasakan — perkakas substrat (indeks pesan, peringatan bernama, field kepenulisan registri) terbukti dapat dibangun internal pada ronde ini. |
| Frontend QA | Tidak ada celah skill baru — celah metode verifikasi live-nya adalah SR-01, yang tindak lanjutnya sedang dieksekusi sebagai SI-64 pada ronde ini juga; sesudah SI-64 celahnya tertutup oleh metode internal, bukan skill terpasang. |
| AI Engineer & Insight | Tidak ada celah yang dirasakan — uji bayangan model (MOMENT/EBM) berjalan dengan perkakas yang ada; vonis gagalnya adalah vonis metode, bukan kekurangan skill. |
| AI Chat Guardrails | Tidak ada celah yang dirasakan — pemeriksa cek-angka v3 + registri sitasi terverifikasi dibangun internal dan terbukti menangkap klaim keliru. |

Kesimpulan sapuan perdana: satu celah nyata tercatat (SR-02);
delapan agen menyatakan tidak ada celah yang dirasakan beserta
alasannya. Sapuan berikutnya wajib pada setiap siklus
belajar/riset sesuai Bagian 8 butir 6.

---

## SR-02 · Pencarian literatur terprogram (OpenAlex lewat pyalex)

- ID: SR-02 · Judul: Kemampuan pencarian bibliografi terprogram untuk riset agen (OpenAlex/pyalex)
- Agen peminta: System R&D · Tanggal: 2026-12-04
- Kelemahan/celah yang ditemukan: riset literatur agen selama ini bertumpu pada pencarian web umum + Agent Reach; jalur pencarian bibliografi terprogram (OpenAlex) belum pernah diuji sama sekali — uji coba pustaka pyalex tercatat "belum dijalankan" sejak ronde inventaris perkakas 2026-12-02 karena OpenAlex kini mewajibkan kunci API (gratis) dan kunci itu belum pernah diserahkan lewat jalur kredensial aman proyek. Akibatnya klaim literatur sesekali hanya dapat diverifikasi manual per judul, lambat dan tidak terprogram.
- Kemampuan yang dibutuhkan: pencarian + pengambilan metadata literatur terprogram (judul, penulis, tahun, DOI, sitasi) lewat API OpenAlex (pustaka pyalex atau sederajat), terisolasi di venv perkakas, untuk memperkuat verifikasi sitasi registri P01–P23 dan riset berkala enam dimensi (D156-G).
- Tugas yang terdampak: riset System R&D (verifikasi sitasi, agenda riset berkelanjutan), penilaian literatur AI Engineer & Insight.
- Urgensi: rendah — riset berjalan tanpa jalur ini; nilainya kecepatan + keterprograman verifikasi, bukan penambal kegagalan.
- Status: DIAJUKAN — riset kandidat dapat berjalan; uji coba live-nya TERGANTUNG kunci API OpenAlex gratis yang diserahkan user lewat jalur aman (Secure Vault/konektor) — kebutuhan kredensial = naik ke user sesuai kelas delegasi, tidak diminta lewat chat.
- **Pembaruan status 2026-12-04 (uji coba live, D162-G): DIUJI → DIADOPSI.** Kunci API OpenAlex diserahkan user lewat jalur kredensial aman (koneksi custom.openalex, penempatan parameter kueri `api_key`, nilai tidak pernah dibaca/ditulis/ditampilkan). Bukti uji (dokumen penuh: docs/research/UJI_SR02_OPENALEX_2026-12-04.md; pesan MSG-GBG-20261204-017): panggilan nyata pertama helper konektor HTTP 200 dan rekaman DOI 10.1093/sleep/zsad253 cocok penuh dengan registri P04 (jumlah sitasi 339; tahun OpenAlex 2023 = terbit daring pertama vs 2024 edisi jurnal → toleransi ±1 tahun). Kelengkapan metadata 10 teratas pada 3 topik uji: DOI 90–100%, abstrak 70–80%, sitasi/tahun/penulis 100%; kolam batas laju kunci 10.000 kredit/hari, 1 pencarian = 10 kredit, 12/12 panggilan cepat berhasil, sisa 9.832 kredit sesudah seluruh uji. **Bentuk adopsi menurut bukti:** jalur baku = helper konektor `~/workspace/custom-connectors/custom.openalex/bin/openalex.py` (tanpa dependensi pihak ketiga); **pyalex LAYAK TERBATAS** — transport Bearer bawaannya bertabrakan dengan penempatan kueri terdaftar sehingga hanya berjalan dengan shim transport terdokumentasi di venv terisolasi (pyalex 0.21 terkunci di ~/workspace/tools/openalex-venv), ditambah jebakan konfigurasi dict yang diam-diam mengabaikan kunci dan kebocoran URL permintaan (berisi surrogate) ke teks error yang wajib disanitasi. Aturan pakai lengkap tertulis di CONNECTOR.md konektor + Bagian 7 dokumen uji. TERPASANG sebagai dokumen konektor + helper (bukan skill); penilaian ulang pyalex hanya bila rilis barunya mendukung kunci parameter kueri secara bawaan.
