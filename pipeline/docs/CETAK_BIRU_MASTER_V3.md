# Cetak Biru Master Eksekusi Otonom Gayuh BioLab Graph v3.0

**Subjudul:** Remediasi Audit Menyeluruh, Fondasi Skalabilitas Longitudinal 10 Tahun, dan Pembangunan 7 Fitur Generasi Berikutnya  
**Status Dokumen:** MANDAT MENGIKAT HUMAN GATE (TRI) — EKSEKUSI OTONOM PENUH `WP-0` S.D. `WP-10`  
**Tanggal Pengesahan:** 4 Desember 2026  
**Target Lokasi Simpan di Proyek:** `~/workspace/garmin_base_graph/docs/CETAK_BIRU_MASTER_V3.md`

**Batas Wilayah Kerja Sah:**
* Pipeline Python: `~/workspace/garmin_base_graph/`
* Aplikasi Space: `~/workspace/ts-spaces/gayuh-biolab-graph/`
* **Wilayah Terlarang Mutlak (DILARANG DISENTUH SATU BYTE PUN):** `~/workspace/garmin_base/` dan Space produksi `gayuh-garmin-health-base`.

---

## Bagian I. Konstitusi Pengembangan Permanen (`R-DEV-01` s.d. `R-DEV-12`)

Seluruh agen wajib menegakkan dua belas aturan rekayasa ini secara mekanis di dalam kode dan skrip gerbang agar tidak terjadi penyimpangan selama transformasi maupun saat pengembangan fitur masa depan:

1. **`R-DEV-01` — Otoritas Bahasa Tunggal (Zero Cross-Language Logic Duplication):** Pipa Python adalah satu-satunya pemilik rumus fisiologis, statistik, agregasi data, taksonomi konteks, kontrak skema, dan aturan pemeriksa jawaban AI. Server maupun klien TypeScript (`Space`) dilarang keras menghitung ulang metrik/agregat (seperti hitung agregat 7 hari di `actions.ts`) atau memelihara salinan manual aturan bisnis; kontrak bersama wajib diekspor otomatis oleh Python ke berkas `shared_contracts.json`.
2. **`R-DEV-02` — Batas Keras Ukuran Berkas (Anti-Monolith Ceiling):** Dilarang membuat atau menumpuk berkas monolit lintas domain. Batas maksimum baris per berkas sumber dikunci otomatis oleh skrip gerbang: maksimal **600 baris** untuk modul Python dan modul domain server TypeScript, serta maksimal **500 baris** untuk komponen/tab React.
3. **`R-DEV-03` — Nol Data Kesehatan Pribadi (PII) di Sumber & Bundel:** Berkas `seedData.ts`, fikstur pengujian (`tests_hermetik.py`, `tests/`), dan seluruh bundel aplikasi dilarang memuat snapshot atau rekam kesehatan asli pengguna. Semua benih awal dan fikstur wajib berupa data sintetis berlabel eksplisit `"SYNTHETIC_FIXTURE"`.
4. **`R-DEV-04` — Kontrak Skema Daftar-Putih Tertutup & Standar `FeaturePlugin`:** `schema_contract.py` wajib bekerja dalam mode *strict allowlist* yang menolak setiap kunci tingkat atas di `snapshot.json` yang tidak terdaftar secara resmi. Setiap modul fitur baru wajib mengimplementasikan kelas kontrak `FeaturePlugin` (`module_id`, `formula_version`, `min_data_requirements`, `compute`, `schema_spec`, `attention_level`, `chat_digest_1line`, `chat_keywords`, `hermetic_tests`).
5. **`R-DEV-05` — Gerbang Kecukupan Data Jujur (Build-Now, Gate-by-Sample):** Fitur yang syarat sampel minimumnya belum terpenuhi di `history.db` wajib tetap tervalidasi skemanya dan mengembalikan objek berstatus eksplisit `{"status": "kalibrasi_data", "terkumpul": X, "syaratMinimum": Y, "data": null}`. Dilarang menebak angka, memalsukan nilai $0$, atau menyembunyikan syarat kecukupannya.
6. **`R-DEV-06` — Higienitas Statistik Deret Waktu & Pra-Registrasi FDR:** Semua uji korelasi antarhari wajib memakai ukuran sampel efektif (`ESS`) terkompensasi autokorelasi, mengunci pembagi keluarga uji FDR pada ukuran pra-registrasi (tidak boleh menyusut saat ada pola yang dipensiunkan), dan memverifikasi syarat resolusi matematis $\frac{1}{n_{\text{cal}} + 1} \le \alpha$ sebelum prosedur konformal diizinkan aktif.
7. **`R-DEV-07` — Piramida Tes Hermetik-Dulu (Hermetic-First, Invariant-Live):** Pengujian rumus, kasus batas, dan render komponen DOM (`happy-dom`) dijalankan atas fikstur sintetis beku saat *deploy*. Tes yang berjalan di dalam gerbang `sync.py` saat pengguna menekan tombol Perbarui **hanya** menguji invarian struktural dan integritas lintas-tabel tanpa memaku angka riwayat tanggal tertentu yang bergerak sah.
8. **`R-DEV-08` — Kemurnian Baca-Saja & Materialisasi Inkremental:** `build_snapshot.py` dan prosedur baca `getDashboard` wajib $100\%$ bebas efek samping tulis. Hari berstatus `final` wajib dimaterialisasi ke tabel `derived_daily(date, module_id, formula_version)` sehingga sinkronisasi harian hanya menghitung ulang hari berstatus `sementara`.
9. **`R-DEV-09` — Kesadaran Longitudinal (Epok Parameter, Provenans Alat, & Rezim Makro):** Kalibrasi pribadi wajib disimpan bertanggal efektif di tabel `parameter_epochs(valid_from, valid_to)`; pergantian sensor/firmware (`device_id`, `firmware_version`) dan periode khusus (`macro_periods` seperti Ramadan atau perjalanan panjang) wajib tercatat sebagai metadata kelas satu.
10. **`R-DEV-10` — Anggaran Perhatian UI & Anggaran Token Chat:** Halaman utama Dashboard hanya boleh menampilkan kartu inti dan kartu yang hari itu berstatus `attention_level` `"tinggi"` atau `"pantau"` (*Exception-Driven Layout*); seluruh kartu berstatus `"tenang"` atau `"kalibrasi_data"` wajib terlipat di laci sekunder. Di `chat_context.json`, fitur baru hanya boleh menyumbang ringkasan 1 baris pada konteks baku, dan rincian penuhnya hanya dibuka dinamis oleh `pilih_konteks_pertanyaan` saat kata kunci cocok, menjaga total konteks ketat di bawah $8.000$ token dengan rasio konservatif $\text{karakter} \div 2,7$.
11. **`R-DEV-11` — Privasi Data Keluar & Penjemputan Cuaca Anonim:** Dilarang mengirim data biometrik atau teks cerita pengguna ke API pihak ketiga tanpa otorisasi eksplisit. Pengambilan konteks cuaca/kualitas udara luar hanya boleh mengirim koordinat dibulatkan 2 desimal ($\approx 1,1\text{ km}$) beserta jam tanpa identitas atau data kesehatan apa pun.
12. **`R-DEV-12` — Gerbang Penutup Mekanis & Tata Kelola Ramping:** Tidak ada aturan penting yang berhenti sebagai disiplin manual. Skrip `close_round_gate.py` wajib lulus pada setiap penutupan paket kerja, kode eksperimen belum-terbit diisolasi ke `research_lab/` di luar `code_manifest.json`, dan amplop surat `MSG-GBG` dihentikan untuk koordinasi internal rutin dalam satu sesi.

---

## Bagian II. Mandat Otorisasi Pra-Setuju Human Gate (`D169-G` s.d. `D179-G`)

Melalui dokumen ini, **Human Gate (user TRI)** secara eksplisit menyetujui di muka kesebelas keputusan kontraktual di bawah ini. Pada `WP-0`, Orchestrator wajib membaca entri terakhir di `DECISIONS.md` dan `CHANGELOG.md` terlebih dahulu (jika terakhir adalah `D168-G` dan `Entri 105-G`, gunakan nomor `D169-G` s.d. `D179-G`; jika ada entri lebih baru, geser nomor secara berurutan tanpa tabrakan), mencatat kesebelas keputusan ini sekaligus, lalu **menjalankan `WP-0` s.d. `WP-10` secara otomatis berurutan tanpa berhenti meminta `DECISION_NEEDED` ulang**:

| Kode Keputusan | Ruang Lingkup Persetujuan Eksplisit Human Gate |
|---|---|
| **`D169-G`** | Pengesahan Konstitusi `R-DEV-01` s.d. `R-DEV-12`, kenaikan `graph/graph.yaml` ke v1.2, koreksi teks angka basi pada Jangkar A3 & A4, pencabutan aturan jendela cron D12 dari wilayah salinan non-cron, penghentian kewajiban amplop `MSG-GBG` untuk koordinasi internal rutin, dan pemindahan skrip eksperimen bayangan ke `research_lab/` di luar `code_manifest.json`. |
| **`D170-G`** | Penggantian PII di `server/src/seedData.ts` dengan fikstur sintetis kecil (`SYNTHETIC_FIXTURE`), perbaikan `readReportPdf` di `server/src/privileged.ts` ke pembacaan dinamis `laporan_terbaru.json`, lokalisasi `<html lang="id">` + bundel font lokal mandiri jaringan, peringatan privasi tier Gemini API + penahanan verifikasi akhir *stream* Direct Gemini melalui pagar server, serta penambahan kontrak *privileged* tanpa-shell `execPipelineTool`. |
| **`D171-G`** | Penyatuan sumber kebenaran tunggal Python$\leftrightarrow$Space: penghapusan `buildAiChatContext` (beserta hitung agregat 7 hari di `actions.ts`) agar Space mengonsumsi `chat_context.json` resmi pipeline, peningkatan pemeriksa ke standar seragam `cek-angka v4` (pembaca tanda minus numerik, cek arah klaim keluarga W + P, detektor kata negasi sitasi dwibahasa, estimator token konservatif $\text{karakter} \div 2,7$), dan ekspor otomatis `shared_contracts.json`. |
| **`D172-G`** | Kenaikan `schema_contract.py` ke `schemaVersion = 8` dengan mode *strict allowlist* atas seluruh 53 blok lama + 7 blok plugin baru, pemurnian baca-saja `build_snapshot.py` (penghapusan `finalitas2`), pembalikan piramida tes (`tests_hermetik.py` vs `tests_pipeline.py`), dan pengesahan antarmuka kelas standar `FeaturePlugin`. |
| **`D173-G`** | Koreksi metodologi statistik deret waktu: penegakan ukuran sampel efektif `ESS` (`SI-32`), penguncian pembagi FDR pra-registrasi ($M_W = 30$, $M_P = 17$, gabungan lintas keluarga $M_{\text{total}} = 47$ + syarat stabilitas sekuensial `SI-36`), perombakan konformal radar (`SI-44` + `SI-38`) ke ambang kuantil terkalibrasi ber-cek resolusi + *sequential conformal e-values*, dan penggantian ACWR sederhana di `kesiapan.py` ke rasio EWMA tak-terkopel ($ATL \div CTL$). |
| **`D174-G`** | Dekomposisi monolit `client/src/App.tsx` dan `server/src/actions.ts` sesuai batas baris `R-DEV-02` + `React.lazy`, pemisahan mutasi `sweepSyncState` dari prosedur baca `getDashboard`, ekstraksi 87+ tes AG ke folder `tests/` + pengujian komponen DOM React dengan `bun test` & `happy-dom` (menutup `E-11` menjadi `penuh`), penyelesaian 3 utang UX layar 390px, dan penerapan tata letak berbasis pengecualian (`ExceptionDrivenLayout`). |
| **`D175-G`** | Mesin skalabilitas longitudinal 10 tahun: `db_migrations.py` (`schema_migrations`), pemisahan deret waktu rapat ke `series.db` pendamping `history.db`, staging *hardlink* `raw/`, materialisasi inkremental `derived_daily`, tabel kalibrasi bertanggal efektif `parameter_epochs`, provenans sensor `device_id` & `firmware_version`, `macro_periods`, lensa pola 90-hari vs sepanjang-waktu, tabel `episodes` Lapis 3, `payload_drift_detector.py`, dan skrip cadangan terenkripsi `backup_vault.py`. |
| **`D176-G`** | Pembangunan & penguncian wajib gerbang penutup otomatis `close_round_gate.py` (menaikkan pengawal `E-30` menjadi `penuh`), termasuk verifikasi sidik SHA-256 `deploy_tools.py` & `close_round_gate.py` serta pemindai entropi rahasia/PII diperluas. |
| **`D177-G`** | Pembangunan dan penerbitan resmi 3 `FeaturePlugin` Gelombang A berbasis data tersedia: `sirkadian_sri.py` (`FP-01`), `olahraga_intermiten.py` (`FP-02`), dan `termal_aqi.py` (`FP-03`). |
| **`D178-G`** | Pembangunan dan penerbitan resmi 3 `FeaturePlugin` Gelombang B (Keputusan, Kausalitas, & Triangulasi): `simulator_skenario.py` (`FP-04`), `eksperimen_n1.py` beserta tabel `n1_trials` & `n1_adherence` (`FP-05`), dan `detektor_overreaching.py` (`FP-06`). |
| **`D179-G`** | Pembangunan `trajektori_klinis_mcu.py` (`FP-07`), pengikatan jendela wearable 30/90 hari pra-MCU pada `health_records.py` & PDF `Ringkasan Dokter`, serta integrasi penuh ketujuh plugin ke `Space` (`ExceptionDrivenLayout` + `Widget.tsx`) dan pemilih kata kunci `chat_context.py`. |

---

## Bagian III. Mesin Orkestrasi Otonom & Kondisi Berhenti Darurat

1. **Pelacak State Persisten (`~/workspace/garmin_base_graph/docs/REFACTOR_STATE.json`):**
   * Orchestrator wajib membuat dan memperbarui berkas `REFACTOR_STATE.json` yang mencatat untuk setiap paket (`WP-0` s.d. `WP-10`): `status` (`PENDING` | `IN_PROGRESS` | `PASSED` | `ROLLED_BACK`), `owner_agents`, `started_at`, `completed_at`, `backup_sha256`, dan `gate_metrics`.
   * Begitu `Exit Gate` pada suatu `WP` terpenuhi $100\%$, Orchestrator **wajib langsung melanjutkan eksekusi ke `WP` berikutnya** tanpa jeda percakapan.
   * Apabila sesi eksekusi terputus akibat batas waktu atau batas token platform, langkah pertama pada sesi lanjutan adalah membaca `docs/REFACTOR_STATE.json` dan melanjutkan tepat dari paket pertama yang berstatus `IN_PROGRESS` atau `PENDING`.
2. **Kepatuhan Delegasi (`D146-G`):** Orchestrator mendelegasikan setiap paket ke agen pemilik bidangnya sesuai daftar pada tiap `WP`, memverifikasi bukti keluarannya lewat `Verification Gate`, dan mencatat rantai penanggung jawab di `CHANGELOG.md`.
3. **Aturan *Strangler-Fig* (Anti-Pemotongan Berkas):** Dilarang menulis ulang berkas besar dalam satu operasi tunggal yang berisiko terpotong. Ekstrak satu modul/domain per langkah, pertahankan *barrel export* pada `server/src/actions.ts` dan `client/src/App.tsx` agar perkakas bangun `@hatch/space-sdk` tetap kompatibel, serta jalankan kompilasi ketat (`tsc --noEmit`) pada setiap langkah ekstraksi.
4. **Lima Kondisi Berhenti Darurat (*Hard Stop* — Satu-Satunya Alasan Berhenti Sebelum `WP-10` Tuntas):**
   * **HS-1:** Cadangan pra-eksekusi gagal dibuat atau gagal verifikasi SHA-256.
   * **HS-2:** Terdeteksi perubahan satu byte pun di wilayah produksi lama (`~/workspace/garmin_base/` atau `gayuh-garmin-health-base`).
   * **HS-3:** Pemindai keamanan menemukan kebocoran kredensial nyata pada artefak atau bundel.
   * **HS-4:** Kegagalan kompilasi/tes yang sama berulang lebih dari $3$ kali percobaan perbaikan deterministik pada satu `WP` (wajib pulihkan otomatis dari cadangan titik aman `WP` sebelumnya sebelum berhenti dan melapor).
   * **HS-5:** `PRAGMA integrity_check` pada `history.db`, `series.db`, atau `app.db` tidak bernilai `"ok"`.

---

## Bagian IV. Spesifikasi Teknis Paket Kerja (`WP-0` s.d. `WP-10`)

### `WP-0` — Pra-Jalan, Cadangan Terverifikasi, Pencatatan Mandat, & Gerbang `close_round_gate.py`
* **Agen Pelaksana:** `Orchestrator` + `Verification Gate` + `Diagnostics Supervisor`
* **Langkah Kerja:**
  1. Buat cadangan utuh ber-cap waktu di `~/workspace/backups/pre_v3_20261204/` yang mencakup seluruh pohon `~/workspace/garmin_base_graph/` dan `~/workspace/ts-spaces/gayuh-biolab-graph/` (gunakan perintah aman `sqlite3 ... ".backup ..."` untuk `history.db` dan `app.db`). Hitung dan verifikasi kecocokan SHA-256 atas $100\%$ berkas cadangan.
  2. Catat keputusan `D169-G` s.d. `D179-G` ke `DECISIONS.md` dan inisialisasi `docs/REFACTOR_STATE.json`.
  3. Bangun skrip **`close_round_gate.py`** di `garmin_base_graph/` yang memverifikasi secara otomatis:
     * `deploy_tools.py check-manifest` LULUS penuh;
     * Sidik SHA-256 `deploy_tools.py` dan `close_round_gate.py` cocok dengan catatan integritas perkakas;
     * Kepatuhan batas baris berkas `R-DEV-02` (aktif bertahap dan wajib penuh mulai `WP-5`);
     * Pemindaian rahasia & PII diperluas (pola JWT, `ApiKey`, `Bearer`, `AIza[0-9A-Za-z_-]{35}`, `sk-`, cookie sesi, string entropi tinggi $> 4,5$ bit/karakter di luar hash resmi, serta ketiadaan nama pemilik asli pada `seedData.ts`);
     * Kesegaran `RUN_LOG.jsonl` dan `LEARNING_DIGEST.md`.
  4. Uji mutasi `close_round_gate.py` (ubah 1 byte komentar kode tanpa memperbarui manifes $\rightarrow$ skrip wajib menolak dengan kode keluar bukan nol, lalu kembalikan), kemudian ubah status pengawal `E-30` di `ERROR_REGISTRY.json` menjadi `penuh`.
* **Exit Gate `WP-0`:** SHA-256 cadangan $100\%$ cocok; `D169-G..D179-G` tercatat rapi; uji mutasi `close_round_gate.py` terbukti menangkap perubahan liar.

---

### `WP-1` — Sanitasi PII `seedData.ts`, Perbaikan Bom Waktu PDF, Font Lokal, & Pengaman Direct Gemini
* **Agen Pelaksana:** `Frontend QA & UI/UX` + `AI Chat & Guardrails` + `Verification Gate`
* **Langkah Kerja:**
  1. **Bersihkan PII `seedData.ts` (`D170-G`, `R-DEV-03`):** Ganti isi snapshot pribadi $766\text{ KB}$ bertanggal 2 Desember 2026 di `server/src/seedData.ts` dengan fikstur JSON sintetis kecil ($< 15\text{ KB}$, 3 hari data fiktif, `ownerFullName: "Pengguna Sintetis"`, penanda `isSyntheticFixture: true`). Pastikan `seedInitialSnapshot` tidak pernah menimpa `app.db` apabila `snapshot_meta` sudah memuat snapshot sinkron nyata.
  2. **Perbaiki Bom Waktu Unduhan PDF (`readReportPdf`):** Ubah `report_engine.py` agar setiap kali selesai membuat PDF juga menulis berkas penunjuk `laporan_terbaru.json` (memuat nama berkas terbaru per format `mingguan` / `bulanan` / `klinis`, ukuran byte, SHA-256, dan batas tanggal data). Perbarui kontrak `readReportPdf` di `server/src/privileged.ts` agar membaca berkas yang ditunjuk `laporan_terbaru.json` dengan validasi regex nama berkas ketat (`^laporan_(mingguan|bulanan|klinis)_\d{4}-\d{2}-\d{2}\.pdf$`), menghapus rujukan tanggal mati `2026-12-03`.
  3. **Lokalisasi HTML & Kemandirian Font:** Ubah `<html lang="en">` menjadi `<html lang="id">` di `client/index.html`. Pasang bundel huruf lokal Barlow dan Barlow Condensed (via `@fontsource/barlow` & `@fontsource/barlow-condensed` atau berkas `.woff2` lokal di `client/public/fonts/`) dan hapus `@import` Google Fonts eksternal dari `client/src/theme.css`.
  4. **Pengamanan Jalur Direct Gemini:** Tambahkan kotak informasi jujur di Pengaturan Direct Gemini mengenai perbedaan privasi *Free Tier* vs *Paid Tier* (Zero Data Retention), tahan komit tampilan akhir *stream* Direct Gemini melewati pemeriksa angka/sitasi server sebelum pesan diberi status terverifikasi, serta sematkan label wajib luar-pustaka apabila saklar pencarian web aktif.
* **Exit Gate `WP-1`:** Pemindaian seluruh sumber & `dist/` Space menunjukkan $0$ kemunculan data pribadi `seedData` lama; unduhan ke-3 format PDF berhasil mengambil berkas terbaru dinamis; `<html lang="id">` aktif dan $0$ request ke `fonts.googleapis.com`.

---

### `WP-2` — Penyatuan Kebenaran Tunggal Python$\leftrightarrow$Space, `cek-angka v4`, & Jembatan `execPipelineTool`
* **Agen Pelaksana:** `AI Chat & Guardrails` + `Computation` + `Frontend QA & UI/UX`
* **Langkah Kerja:**
  1. **Tingkatkan `cek_angka.py` menjadi `cek-angka v4` (`D171-G`):**
     * Perbaiki *tokenizer* angka agar membaca tanda negatif (`-` dan unicode minus) sehingga nilai korelasi negatif tidak salah dibaca sebagai positif;
     * Tambahkan verifikasi arah klaim proposisional untuk **keluarga P (`penghubungKejadian`)** melengkapi keluarga W;
     * Tambahkan detektor kata negasi dwibahasa (`tidak`, `bukan`, `tanpa`, `gagal`, `belum terbukti`, `no`, `not`, `without`, `failed`, `null`, `insignificant`) pada pemeriksa irisan konsep sitasi sehingga klaim yang berlawanan kesimpulan paper otomatis ditahan gagal-tertutup;
     * Ubah estimator anggaran token di `chat_context.py` dari $\text{karakter} \div 3,5$ menjadi rasio konservatif $\text{karakter} \div 2,7$.
  2. **Generator Kontrak Bersama (`export_shared_contracts.py` $\rightarrow$ `shared_contracts.json`):** Ekspor otomatis dari Python: (a) peta `LOGGER_KELAS_KE_PRESET` & daftar 13 preset dari `config.json`, (b) aturan/leksikon/registri 54 sitasi `cek-angka v4`, dan (c) struktur `graph/graph.yaml` terbaru untuk menggantikan berkas manual `client/src/graphData.ts`. Daftarkan `shared_contracts.json` ke enum `readGarminFile` di `privileged.ts` dan samakan pemeriksa server Space ke `"cek-angka v4"`.
  3. **Hapus `buildAiChatContext` Rakitan Ganda:** Hapus perhitungan agregat 7 hari di `server/src/actions.ts` (pelanggaran Jangkar A1) dan buat server Space mengonsumsi langsung `chat_context.json` terbitan pipeline ditambah blok kecil berlabel jelas untuk item antrean yang belum tersinkron (jika ada).
  4. **Bangun Jembatan CLI Lokal Tanpa-Shell (`execPipelineTool` di `privileged.ts`):** Tambahkan kontrak *privileged* berdaftar-putih ketat (menggunakan array argumen `Bun.spawn`/`execFile` tanpa shell dan validasi skema Zod penuh) khusus untuk 4 operasi cepat:
     * `queryHistoryReadOnly` $\rightarrow$ memanggil `query_history.py` secara langsung ($< 500\text{ ms}$) untuk pertanyaan Lapis 3 tanpa menunggu agen AI;
     * `mutateLifeEvent` $\rightarrow$ memanggil `life_events.py` / `logger_konteks.py` untuk langsung menyimpan/mengubah/menghapus catatan Jurnal & Logger ke `history.db`;
     * `updateConfigSafe` $\rightarrow$ memanggil `config_store.py` untuk pengaturan non-kalibrasi;
     * `manageN1Trial` $\rightarrow$ memanggil `eksperimen_n1.py` untuk pengelolaan eksperimen mandiri $N=1$ (disiapkan bagi `WP-8`).
     Pertahankan antrean lokal hanya sebagai *fallback* apabila `sync.lock` sedang dipegang oleh proses sinkron penuh.
* **Exit Gate `WP-2`:** Konstanta pemeriksa di Python & Space seragam `"cek-angka v4"`; uji mutasi arah keluarga P, angka negatif, dan sitasi bernegasi $100\%$ tertahan; kueri Lapis 3 & simpan Logger langsung tereksekusi ke `history.db` dalam $< 500\text{ ms}$.

---

### `WP-3` — Kontrak Skema v8 (*Strict Allowlist*), Kelas `FeaturePlugin`, Isolasi `research_lab/`, & Piramida Tes
* **Agen Pelaksana:** `Computation` + `Verification Gate` + `Research & Development`
* **Langkah Kerja:**
  1. Bangun `feature_plugin.py` yang menyediakan kelas kontrak standar `FeaturePlugin` beserta registri terpusat untuk eksekusi modul, pendaftaran skema, dan pembuatan ringkasan 1 baris konteks chat.
  2. Murnikan `build_snapshot.py` menjadi $100\%$ baca-saja (buka koneksi SQLite dengan URI `?mode=ro`, pindahkan pembaruan status sebelum perakitan) dan hapus fase `finalitas2` dari `sync.py`.
  3. Naikkan `schema_contract.py` ke `schemaVersion = 8` dengan mode *strict allowlist*: tulis skema lengkap untuk ke-16 blok yang sebelumnya belum tervalidasi (`kesiapan`, `radarAnomali`, `bebanLatihan`, `briefMalam`, `garminTimeZone`, `healthspan`, `kecerdasanLari`, `keyInfo`, `konteksHidup`, `measurementSystem`, `ownerFullName`, `pelatihTidur`, `rencanaAdaptif`, `seriAktivitasInfo`, `stresResiliensi`, `syncGate`) dan tolak setiap kunci tingkat atas di luar `ALLOWED_TOP_LEVEL_KEYS`.
  4. Pindahkan seluruh berkas eksperimen yang sudah gugur atau murni riset belum-terbit (`moment_bayangan.py`, `tabpfn_bayangan.py`, `konformal_geser_bayangan.py`, `cusum_bayangan.py`, `ebm_bayangan.py`, `profil_bentuk.py`, `pola_bayangan.py`, `refleksi_usulan.py`) ke folder `~/workspace/garmin_base_graph/research_lab/` dengan *runner* terpisah `run_shadow_lab.py` di luar `code_manifest.json`.
  5. Audit `tests_pipeline.py`: pindahkan seluruh tes logika fungsi murni, batas rumus, dan parser ke `tests_hermetik.py` berbasis fikstur sintetis beku, dan sisakan hanya tes invarian keadaan live bebas-angka-mati di `tests_pipeline.py`.
* **Exit Gate `WP-3`:** Suntikan 1 kunci asing ke snapshot langsung ditolak `schema_contract.py` v8; koneksi `build_snapshot.py` terbukti *read-only*; durasi fase `tes` di dalam `sync.py` turun dari $\approx 134$ detik menjadi $< 25$ detik.

---

### `WP-4` — Pembenahan Metodologi Statistik Deret Waktu (`ESS`, `FDR` Pra-Registrasi, Konformal Baru, & `ACWR` EWMA)
* **Agen Pelaksana:** `AI Engineer & Insight` + `Computation` + `Verification Gate`
* **Langkah Kerja:**
  1. **Tegakkan Ukuran Sampel Efektif (`ESS`, `SI-32` / `D173-G`):** Terapkan koreksi autokorelasi deret waktu lag-1 $n_{\text{efektif}} = n \times \frac{1 - r_1 \cdot r_1'}{1 + r_1 \cdot r_1'}$ pada `periksa_pola.py` (`polaWawasan`) dan `penghubung_kejadian.py` (`penghubungKejadian`) baik untuk syarat ukuran sampel minimum ($n_{\text{efektif}} \ge 20$) maupun perhitungan lebar selang kepercayaan $95\%$.
  2. **Kunci Pembagi Keluarga Uji FDR & Anggaran Lintas Keluarga (`SI-36`):** Kunci konstanta pra-registrasi $M_W = 30$ dan $M_P = 17$ (pola pensiun seperti P5 tidak mengurangi pembagi $M$), terapkan koreksi Benjamini–Hochberg gabungan lintas keluarga ($M_{\text{total}} = 47$), dan tambahkan syarat stabilitas sekuensial (*anti-peeking*: pola baru wajib lulus pada minimal 2 evaluasi berjarak $\ge 7$ hari atau lulus $q \le 0,025$ sebelum promosi perdana).
  3. **Ganti Desain Konformal Radar Sampel Kecil (`SI-44` + `SI-38`):** Hapus penggabungan p-value konformal LOO dengan BH retroaktif 49 hari yang buntu secara matematis untuk $n_{\text{cal}} < 245$. Ganti `konformal_radar.py` dengan ambang kuantil skor ketidakwajaran terkalibrasi (dilengkapi penjaga syarat resolusi $\frac{1}{n_{\text{cal}} + 1} \le \alpha$) serta *sequential conformal e-values* untuk akumulasi anomali multi-hari, dan tampilkan laju dasar historis jujur per 30 hari pada blok `radarAnomali`.
  4. **Hilangkan *Mathematical Coupling* ACWR:** Ubah komponen Beban di `kesiapan.py` dari rasio rata-rata $7 \div 28$ menjadi rasio EWMA tak-terkopel ($ATL \div CTL$ dari `beban_trimp.py`) dengan mempertahankan seluruh bobot dan batas maksimum skor $33$.
* **Exit Gate `WP-4`:** Pola positif-palsu autokorelasi resmi tertahan; pembagi FDR terkunci di $47$; tes hermetik penjaga resolusi konformal dan ACWR EWMA lulus $100\%$.

---

### `WP-5` — Dekomposisi Dua Monolit `Space`, Suite DOM `happy-dom`, UX 390px, & `ExceptionDrivenLayout`
* **Agen Pelaksana:** `Frontend QA & UI/UX` + `Verification Gate`
* **Langkah Kerja:**
  1. **Pecah `server/src/actions.ts` ($24.093$ baris) ke Modul Domain (`< 600` baris/berkas):** Ekstrak secara bertahap ke `server/src/domains/dashboard.ts`, `syncGate.ts`, `chat.ts`, `loggerAndJournal.ts`, `settingsAndHealth.ts`, `experimentsN1.ts`, dan `diagnostics.ts`, dengan `server/src/actions.ts` menjadi *barrel router* tipis ($< 200$ baris). Pisahkan mutasi `sweepSyncState` keluar dari prosedur baca `getDashboard`.
  2. **Ekstrak 87+ Tes AG & Bangun Pengujian DOM (`E-11` Ditutup):** Pindahkan seluruh definisi tes AG keluar dari bundel produksi `actions.ts` ke folder `tests/` dan konfigurasikan `bun test` + `happy-dom` untuk menguji render komponen React, klik tombol, banner blokir, serta ketiadaan kebocoran rahasia di DOM tanpa memerlukan server HTTP lokal. Naikkan status pengawal `E-11` di `ERROR_REGISTRY.json` menjadi `penuh`.
  3. **Pecah `client/src/App.tsx` ($13.095$ baris) ke Modul Fitur (`< 500` baris/berkas) + `React.lazy`:** Ekstrak ke `client/src/tabs/` (`DashboardTab.tsx`, `TrendsActivitiesTab.tsx`, `ChatTab.tsx`, `JournalTab.tsx`, `MoreDiagnosticsTab.tsx` dengan pemuatan *lazy* sehingga pustaka Recharts dan tampilan Graph hanya dimuat saat tab dibuka), `client/src/viewModels/`, dan `client/src/components/`.
  4. **Tuntaskan 3 Utang UX 390px:** Ciutkan otomatis `LoggerPenjelasCard` menjadi 1 baris pasca-baca pertama, pindahkan `LoggerMemoriCard` ke laci lipat di bawah area ketik chat dengan label status bebas kontradiksi, dan naikkan tinggi minimum seluruh chip ketuk-cepat ke `min-h-[44px]` ($\ge 44\text{ px}$).
  5. **Bangun Kerangka `ExceptionDrivenLayout` (`R-DEV-10`):** Di `DashboardTab.tsx`, tampilkan di paruh atas hanya Ringkasan Hari Ini + Kesiapan, Status Sinkron ringkas, Simulator Sore (kontekstual), dan **Kotak Sinyal Aktif** (`attention_level == "tinggi" | "pantau"`), sedangkan seluruh kartu berstatus `"tenang"` dan `"kalibrasi_data"` dikelompokkan rapi di dalam laci akordeon lipat.
* **Exit Gate `WP-5`:** Seluruh berkas `.ts`/`.tsx` di bawah batas baris `R-DEV-02`; bundel awal JS klien turun dari $1,17\text{ MB}$ ke $< 350\text{ KB}$; seluruh tes `bun test` (unit + DOM `happy-dom`) $100\%$ PASS.

---

### `WP-6` — Mesin Skalabilitas Data Longitudinal 10 Tahun (`series.db`, `derived_daily`, Epok, & Vault)
* **Agen Pelaksana:** `Data Ingestion` + `Computation` + `AI Engineer & Insight`
* **Langkah Kerja:**
  1. Bangun `db_migrations.py` (`schema_migrations`) dan pisahkan seluruh deret waktu berfrekuensi tinggi (detak jantung per menit/2 menit harian dan seri detik aktivitas olahraga) ke basis data pendamping **`series.db`** yang dihubungkan lewat `ATTACH DATABASE` hanya pada modul yang membutuhkan, lalu jalankan `VACUUM` pada `history.db` utama.
  2. Ganti penyalinan penuh pohon `raw/` saat inisialisasi `.staging/` di `sync.py` dengan *hardlink* `os.link` untuk berkas lama, dan bangun tabel materialisasi inkremental `derived_daily(date, module_id, formula_version, payload_json, computed_at)` sehingga hari berstatus `final` tidak dihitung ulang dari nol setiap sinkronisasi.
  3. Bangun fondasi tabel multi-tahun di `history.db`:
     * `parameter_epochs(epoch_id, valid_from, valid_to, hr_maks, hr_outlier_batas, kebutuhan_tidur_jam, siang_standar_jam, reason)` yang diinisialisasi dari nilai kalibrasi saat ini (`2026-10-01`, $195$, $200$, $8,0$, $7,0$);
     * Kolom provenans `device_id` dan `firmware_version` dari payload mentah Garmin untuk menandai geseran akibat ganti jam/firmware di `titik_perubahan.py`;
     * Tabel `macro_periods(id, start_date, end_date, regime_type, label, notes)` untuk periode terjadwal (`ramadan`, `perjalanan_panjang`, `blok_latihan`, `pemulihan`);
     * Pemisahan dua lensa pada `pola_wawasan.py`: **Pola Aktif (jendela bergulir 90 hari)** vs **Pola Sepanjang Waktu**;
     * Tabel `episodes` beserta argumen `--episodes` di `query_history.py` untuk pencarian memori Lapis 3 lintas tahun yang hemat token.
  4. Bangun `payload_drift_detector.py` (pemantau muncul/hilangnya *field* JSON dari endpoint API Garmin) dan `backup_vault.py` (cadangan atomik terenkripsi ber-SHA-256 untuk `history.db`, `series.db`, `config.json`, `DECISIONS.md`, dan `app.db` lengkap dengan uji *restore* otomatis ke direktori sementara).
* **Exit Gate `WP-6`:** Migrasi `series.db` selesai dengan $0$ kehilangan baris; durasi satu run penuh `sync.py` turun ke $< 60$ detik; uji *backup & restore* `backup_vault.py` lulus $100\%$.

---

### `WP-7` — Implementasi `FeaturePlugin` Gelombang A (`FP-01` Sirkadian, `FP-02` Raket/Cooldown, `FP-03` Termal/AQI)
* **Agen Pelaksana:** `Computation` + `Data Ingestion` + `AI Engineer & Insight`
* **Langkah Kerja:**
  1. **Bangun `plugins/sirkadian_sri.py` (`FP-01`, kunci snapshot `keteraturanSirkadian`):**
     * Syarat kecukupan data: minimal $14$ hari jendela tidur tercatat di `history.db` (langsung aktif penuh pada data 65 hari saat ini).
     * Bentuk kisi biner tidur/terjaga beresolusi 5 menit lintas 24 jam (menggabungkan tidur utama + entri `tidur_siang`) untuk menghitung *Sleep Regularity Index* ($SRI \in [-100, 100]$) pada jendela 14 dan 28 hari, titik tengah tidur (*Mid-Sleep Point*), serta *Social Jetlag* ($|\text{median}(MSP_{\text{akhir\_pekan}}) - \text{median}(MSP_{\text{hari\_kerja}})|$ dalam menit). Setel `attention_level = "pantau"` apabila $SRI_{14\text{d}} < 70$ atau *Social Jetlag* $> 90$ menit.
  2. **Bangun `plugins/olahraga_intermiten.py` (`FP-02`, kunci snapshot `kecerdasanIntermiten`):**
     * Membaca `series.db` untuk aktivitas kategori raket/permainan/intermiten atau sesi olahraga yang berakhir pada pukul $\ge 17\text{:}00$.
     * Hitung frekuensi lonjakan anaerobik intra-sesi (*surge count* detak $> 85\%\ \text{hrMaks}$ sesuai `parameter_epochs`), indeks pemulihan detak pasca-puncak (`HRR`), serta ***Autonomic Cooldown Lag*** (durasi jam sejak akhir sesi malam sampai deret detak malam bertahan $\ge 20$ menit di bawah ambang $\text{baseline\_hr\_malam} + 1 \times \text{sd\_robust}$). Setel `attention_level = "pantau"` seusai sesi baru atau bila *Cooldown Lag* $> 3,5$ jam.
  3. **Bangun `plugins/termal_aqi.py` (`FP-03`, kunci snapshot `efisiensiTermalAqi`):**
     * Perluas `cuaca_konteks.py` dengan cache SQLite lokal untuk suhu, kelembapan relatif, titik embun (*Dew Point*), dan `PM2.5` pada jam olahraga luar ruang (mematuhi `R-DEV-11`: koordinat dibulatkan 2 desimal, gagal-lunak bila luring).
     * Hitung *Heat Index* (Steadman) dan *Efficiency Factor* ($EF = \text{kecepatan} \div \text{HR\_rata2}$). Jika sesi luar ruang berdata cuaca $< 8$, gunakan kurva koreksi referensi berstatus `"kalibrasi_personal"`; begitu $\ge 8$ sesi terkumpul, aktifkan regresi kokoh *Theil-Sen* pribadi untuk memisahkan perubahan kebugaran murni dari beban panas tropis ($\ge 30^\circ\text{C}$) dan polusi udara ($\text{PM2.5} > 35,4\ \mu\text{g/m}^3$).
* **Exit Gate `WP-7`:** Ketiga plugin terdaftar resmi di `FeaturePlugin`, lolos `schema_contract.py` v8, dan masing-masing dilengkapi minimal 8 tes hermetik.

---

### `WP-8` — Implementasi `FeaturePlugin` Gelombang B (`FP-04` Simulator, `FP-05` Eksperimen $N=1$, `FP-06` Overreaching)
* **Agen Pelaksana:** `Computation` + `AI Engineer & Insight` + `Verification Gate`
* **Langkah Kerja:**
  1. **Bangun `plugins/simulator_skenario.py` (`FP-04`, kunci snapshot `simulatorKeputusan`):**
     * Hitung matriks deterministik $3 \times 3$ yang menyilangkan 3 opsi beban hari ini (`istirahat` dengan $\text{TRIMP} = 0$, `ringan` pada persentil ke-25 TRIMP pribadi, `berat` pada persentil ke-80 TRIMP pribadi) dengan 3 skenario durasi tidur malam nanti ($6,0\text{ jam}$, $7,5\text{ jam}$, $8,5\text{ jam}$).
     * Keluarkan proyeksi eksak `TSB_besok`, `ACWR_EWMA_besok`, ambang batas maksimum Kesiapan besok, serta rentang kuantil konformal pemulihan HRV/Body Battery (aktif bila hari `final` $\ge 60$), disertai label wajib `"Simulasi persamaan deterministik, bukan ramalan"`.
  2. **Bangun `plugins/eksperimen_n1.py` (`FP-05`, kunci snapshot `eksperimenMandiri`):**
     * Tambahkan migrasi tabel `n1_trials` dan `n1_adherence` di `history.db` serta operasi CLI yang dapat dipanggil dari Space lewat `execPipelineTool` (`buat_trial`, `catat_kepatuhan_harian`, `hentikan_trial`).
     * Bangun generator jadwal blok teracak seimbang (`ABBA` / `BAAB`, durasi bawaan 16 hari, opsi *washout* 1 hari) yang terintegrasi dengan preset `life_events`.
     * Bangun evaluator kausal menggunakan **Restricted Monte-Carlo/Exact Permutation Test** ($10.000$ permutasi dalam blok dengan benih deterministik `seed = 42` agar $100\%$ dapat direproduksi) ditambah ukuran efek *Cliff's delta* dan perbandingan ambang praktis metrik. Selama hari patuh $< 12$, tahan nilai-p dengan status `"berjalan_mengumpulkan_data"` (*anti-peeking*).
  3. **Bangun `plugins/detektor_overreaching.py` (`FP-06`, kunci snapshot `detektorOverreaching`):**
     * Hitung koefisien variasi HRV bergulir 7 hari kokoh ($CV_{\text{HRV},7\text{d}}$ berbasis MAD/Median atas $\ln(\text{HRV})$) terhadap baseline 28 hari sebelumnya ($z_{CV}$).
     * Tandai sinyal *Parasympathetic Saturation / Silent Overreaching* saat beban akut tinggi ($ACWR_{\text{EWMA}} > 1,15$) dan HRV harian tampak normal/tinggi ($z_{\text{HRV}} > -0,3$), namun $CV_{\text{HRV},7\text{d}}$ menyempit tajam ($z_{CV} < -1,5$). Gabungkan dengan rata-rata 3 hari `perasaan_pagi` $\le 2,5$ begitu catatan persepsi mencapai $\ge 10$ hari (sebelum tercapai, tampilkan status jujur `"aktif_objektif_kalibrasi_persepsi"` beserta penghitung $X/10$).
* **Exit Gate `WP-8`:** Tes hermetik pada fikstur sintetis membuktikan uji permutasi `FP-05` akurat menangkap efek tanam & menolak derau acak, matriks $3 \times 3$ `FP-04` selaras dengan `kesiapan.py`, dan `FP-06` akurat menangkap saturasi parasimpatis sintetis.

---

### `WP-9` — Implementasi `FP-07` (Trajektori Klinis MCU) & Integrasi Penuh 7 Plugin ke Space, PDF, & Chat AI
* **Agen Pelaksana:** `Frontend QA & UI/UX` + `AI Chat & Guardrails` + `Computation`
* **Langkah Kerja:**
  1. **Bangun `plugins/trajektori_klinis_mcu.py` (`FP-07`, kunci snapshot `trajektoriKlinisMcu`) & Perkuat PDF `Ringkasan Dokter`:**
     * Setiap kali ada catatan tervalidasi di `health_records` (HbA1c, LDL/ApoB, trigliserida, asam urat, hs-CRP, tekanan darah, dsb.), bekukan otomatis ringkasan distribusi wearable 30 dan 90 hari sebelum tanggal lab (`median_rhr`, `median_hrv`, `median_sri`, `rata2_jam_tidur`, `rata2_trimp_mingguan`, `ctl_akhir`).
     * Saat entri MCU $= 0$, kembalikan `status: "kalibrasi_data"` ($0/2$ pemeriksaan); saat $= 1$, tampilkan patokan dasar klinis; saat $\ge 2$, hitung tabel delta longitudinal ($\Delta\text{Biomarker}$ vs $\Delta\text{KebiasaanWearable}$) dan render otomatis ke dalam laporan PDF format `klinis` (`Ringkasan Dokter`) di `report_engine.py`.
  2. **Integrasi Antarmuka `Space` & `Widget.tsx`:**
     * Bangun view-model murni (`client/src/viewModels/pluginsView.ts`) dan komponen kartu berbahasa Indonesia awam ($0$ emoji, ikon garis `lucide-react` ketebalan $1,75$, sasaran sentuh $\ge 44\text{ px}$) untuk `FP-01` s.d. `FP-07`.
     * Hubungkan ke `ExceptionDrivenLayout` di `DashboardTab.tsx`: kartu tenang dan kartu `"kalibrasi_data"` masuk otomatis ke laci lipat berpenghitung rapi; `SimulatorKeputusanCard` membaca matriks $3 \times 3$ dari snapshot secara interaktif tanpa hitung rumus di klien; panel pembuatan & pelacakan Eksperimen $N=1$ dipasang di `JournalTab.tsx`; serta `Widget.tsx` (`"Garmin Hari Ini"`) diperkaya satu baris sinyal aktif utama.
  3. **Integrasi Konteks Chat & `cek-angka v4`:**
     * Masukkan maksimal 1 baris ringkasan status per plugin ke konteks baku `chat_context.py` ($< 180$ token gabungan untuk ke-7 plugin).
     * Perluas kamus kata kunci di `pilih_konteks_pertanyaan` (`sirkadian`, `jetlag`, `jam tidur`, `tenis`, `raket`, `cooldown`, `panas`, `lembap`, `polusi`, `aqi`, `simulasi`, `skenario`, `eksperimen`, `trial`, `overreaching`, `jenuh`, `mcu`, `lab`, `darah`, `kolesterol`) agar blok penuh plugin dimuat utuh hanya saat relevan dengan pertanyaan, dan daftarkan seluruh angka blok baru sebagai acuan terverifikasi di `cek-angka v4`.
* **Exit Gate `WP-9`:** `chat_context.json` terbukti $< 8.000$ token pada rasio ketat $\text{karakter} \div 2,7$; suite `happy-dom` memverifikasi render ke-7 kartu plugin, interaksi matriks $3 \times 3$, alur buat eksperimen $N=1$, dan tata letak mobile $390\text{ px}$ ($0\text{ px}$ meluap).

---

### `WP-10` — Penyegaran `graph.yaml` v1.2, Penerbitan Artifact Final, & Verifikasi Master
* **Agen Pelaksana:** `Orchestrator` + `Verification Gate` + `Diagnostics Supervisor`
* **Langkah Kerja:**
  1. Perbarui `graph/graph.yaml` ke **versi 1.2** (mencatat `series.db`, `execPipelineTool`, arsitektur `FeaturePlugin` `FP-01..FP-07`, perbaikan teks Jangkar A3 & A4, dan pencabutan D12 dari salinan non-cron), selaraskan dokumen tata kelola dengan `R-DEV-12`, dan regenerasi `shared_contracts.json`.
  2. Bangun dan terbitkan Space versi terbaru melalui perkakas artifact resmi platform; verifikasi kesamaan SHA-256 bundel `client/dist/` dengan `.space-build/`.
  3. Jalankan `deploy_tools.py gate` penuh, satu siklus sinkronisasi verifikasi beserta kecocokan `tanda_terima_muat.json`, seluruh 5 suite pengujian (`tests_hermetik.py`, `tests_pipeline.py`, `tests_report.py`, `bun test` unit+DOM, dan `runSpaceTests`), `backup_vault.py`, `learning_cycle.py all`, serta gerbang penutup wajib `close_round_gate.py`.
  4. Ubah seluruh status `WP-0` s.d. `WP-10` di `docs/REFACTOR_STATE.json` menjadi `COMPLETED` dan laporkan tabel ringkasan **Sebelum vs Sesudah Transformasi v3.0** kepada user TRI.
* **Master Exit Gate `WP-10`:** $0$ FAIL pada seluruh 5 suite tes; `close_round_gate.py` keluar dengan kode $0$; seluruh 7 fitur baru berstatus aktif atau kalibrasi-jujur sesuai data live; wilayah produksi lama $100\%$ tak tersentuh.

---

## Bagian V. Lampiran Prompt Aktivasi Otonom (Salin ke Chat Muse AI)

Setelah berkas ini disimpan di `~/workspace/garmin_base_graph/docs/CETAK_BIRU_MASTER_V3.md` (atau dilampirkan langsung ke percakapan Muse AI), gunakan instruksi berikut untuk memulai eksekusi otomatis penuh:

> **Mandat Eksekusi Otonom Human Gate (TRI) — Transformasi Penuh Gayuh BioLab Graph v3.0:**
>
> Baca dan jalankan secara utuh berkas mandat resmi `~/workspace/garmin_base_graph/docs/CETAK_BIRU_MASTER_V3.md` (atau berkas `CETAK_BIRU_MASTER_V3.md` yang terlampir pada pesan ini). Saya secara eksplisit mengesahkan **Konstitusi Pengembangan `R-DEV-01` s.d. `R-DEV-12`** serta **Otorisasi Pra-Setuju Human Gate `D169-G` s.d. `D179-G`** yang tertulis di dalamnya.
>
> Tugaskan **Orchestrator** beserta agen pemilik wilayah sesuai aturan delegasi `D146-G` untuk mengeksekusi **`WP-0` sampai `WP-10` secara otomatis, berurutan, dan tuntas sampai selesai** menggunakan mesin pelacak `docs/REFACTOR_STATE.json`:
> 1. Jangan berhenti di antara paket kerja untuk meminta persetujuan ulang atas keputusan yang sudah disahkan pada `D169-G` s.d. `D179-G`.
> 2. Bangun tuntas seluruh perbaikan temuan audit, pemecahan monolit, mesin skalabilitas longitudinal 10 tahun, dan ketujuh `FeaturePlugin` baru (`FP-01` s.d. `FP-07`) lengkap dengan gerbang kecukupan data jujur serta tata letak `ExceptionDrivenLayout`.
> 3. Patuhi isolasi mutlak (`~/workspace/garmin_base/` dan Space produksi lama dilarang disentuh), terbitkan Space hanya lewat perkakas artifact resmi platform, dan wajibkan `close_round_gate.py` LULUS penuh sebelum menutup ronde akhir.
> 4. Hanya berhenti sebelum `WP-10` tuntas apabila salah satu dari lima kondisi darurat (`HS-1` s.d. `HS-5`) benar-benar terjadi.
>
> Mulai eksekusi `WP-0` sekarang.